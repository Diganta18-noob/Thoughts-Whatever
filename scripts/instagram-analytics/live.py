"""Continuous live reader for @thoughts.whatever: reads reel views every 30s (slowing to 120s at 50% Meta allowance)
and sends signed updates to the website. Views gained are differences between real readings; nothing is estimated."""
import json
import os
import signal
import sqlite3
import sys
import threading
import time
from contextlib import closing
from datetime import datetime
from pathlib import Path

import collect
import sign

EVERY = 30     # Seconds between reads under normal allowance.
BUSY = 50      # Percent Meta usage threshold.
CALM = 120     # Seconds between reads when allowance >= 50%.
SLOWEST = 900  # Max backoff (15 minutes) on repeated failures.
GAP = 600      # Max gap (10 minutes) from window start to trust a reading.
BUCKET = 300   # 5-minute buckets.
BUCKETS = 24   # Last 2 hours of 5-minute buckets.
KEEP = 3 * 86400
LOWER = 20     # Believe a lower view count only after ~10 minutes (20 readings at 30s).


def instagram_live(token):
    account_id, expected_username = collect.INSTAGRAM
    profile = collect.graph(account_id, token, fields='id,username')
    if (str(profile.get('id')), profile.get('username')) != (account_id, expected_username):
        raise collect.Unavailable('The Instagram login is for another account')
    rows = collect.pages(
        account_id + '/media',
        token,
        limit=50,
        fields='id,caption,timestamp,permalink,media_product_type,insights.metric(views)',
    )
    found = []
    for row in rows:
        values = (row.get('insights') or {}).get('data') or [{}]
        if row.get('media_product_type') == 'REELS' and values[0].get('values'):
            found.append(
                collect.post(
                    row['id'],
                    row.get('caption'),
                    row['timestamp'],
                    row.get('permalink', ''),
                    views=values[0]['values'][0]['value'],
                )
            )
    return found


class Store:
    def __init__(self, path):
        self.db = sqlite3.connect(path)
        self.db.row_factory = sqlite3.Row
        self.db.executescript('''
            CREATE TABLE IF NOT EXISTS videos (
                id TEXT PRIMARY KEY,
                title TEXT,
                url TEXT,
                views INTEGER,
                lower INTEGER,
                seen INTEGER
            );
            CREATE TABLE IF NOT EXISTS readings (
                at INTEGER PRIMARY KEY,
                before INTEGER,
                gain INTEGER
            );
            CREATE TABLE IF NOT EXISTS gains (
                id TEXT,
                at INTEGER,
                gain INTEGER
            );
            CREATE INDEX IF NOT EXISTS gains_at ON gains (at);
        ''')

    def last(self):
        return self.db.execute('SELECT max(at) FROM readings').fetchone()[0]

    def save(self, at, rows):
        if not rows:
            raise collect.Unavailable('Instagram returned no reels')
        before = self.last()
        total = 0
        with self.db:
            known = {row['id']: row for row in self.db.execute('SELECT * FROM videos')}
            for row in rows:
                old = known.get(row['id'])
                views = row['views']
                lower = 0
                if old is None:
                    gain = views if before and row['published'] > before - 86400 else 0
                elif views < old['views'] and old['lower'] + 1 < LOWER:
                    views = old['views']
                    lower = old['lower'] + 1
                    gain = 0
                else:
                    gain = views - old['views']
                self.db.execute(
                    'INSERT OR REPLACE INTO videos VALUES (?,?,?,?,?,?)',
                    (row['id'], row['title'], row['url'], views, lower, at),
                )
                if gain:
                    self.db.execute('INSERT INTO gains VALUES (?,?,?)', (row['id'], at, gain))
                total += gain
            self.db.execute('INSERT INTO readings VALUES (?,?,?)', (at, before, total))
            for tbl in ('readings', 'gains'):
                self.db.execute(f'DELETE FROM {tbl} WHERE at < ?', (at - KEEP,))
        return total

    def gained(self, start, end, gap=GAP):
        rows = self.db.execute(
            'SELECT before, gain FROM readings WHERE at>? AND at<=? ORDER BY at',
            (start, end),
        ).fetchall()
        return sum(row['gain'] for row in rows) if rows and rows[0]['before'] and rows[0]['before'] >= start - gap else None

    def status(self, now, failed=False):
        midnight = int(datetime.fromtimestamp(now, collect.IST).replace(hour=0, minute=0, second=0, microsecond=0).timestamp())
        read = self.last()
        if not read:
            return {
                'kind': 'instagram-live',
                'at': now,
                'ok': False,
                'read_at': None,
                'views': None,
                'videos': None,
                'five': None,
                'hour': None,
                'today': None,
                'since': None,
                'buckets': [],
                'rising': [],
            }
        total, videos = self.db.execute('SELECT sum(views), count(*) FROM videos WHERE seen=?', (read,)).fetchone()
        today = self.gained(midnight, now)
        since = midnight
        if today is None:
            first = self.db.execute('SELECT min(at) FROM readings WHERE at>=?', (midnight,)).fetchone()[0]
            if first and first < read:
                since = first
                today = self.gained(first, now)
            else:
                since = None
        fresh = now - read <= GAP
        last = now // BUCKET * BUCKET
        buckets = [
            [start, self.gained(start, start + BUCKET, BUCKET)]
            for start in range(last - BUCKET * (BUCKETS - 1), last + 1, BUCKET)
        ]
        rising = [
            dict(row)
            for row in self.db.execute(
                '''SELECT v.id, v.title, v.url, v.views, sum(g.gain) hour
                   FROM gains g JOIN videos v ON v.id=g.id
                   WHERE g.at>?
                   GROUP BY v.id
                   HAVING hour>0
                   ORDER BY hour DESC, v.views DESC
                   LIMIT 3''',
                (now - 3600,),
            )
        ]
        return {
            'kind': 'instagram-live',
            'at': now,
            'ok': (not failed) and fresh,
            'read_at': read,
            'views': total,
            'videos': videos,
            'five': self.gained(now - 300, now, 300) if fresh else None,
            'hour': self.gained(now - 3600, now) if fresh else None,
            'today': today,
            'since': since,
            'buckets': buckets,
            'rising': rising,
        }


class Reader:
    def __init__(self, store, source, clock=time.time):
        self.store = store
        self.source = source
        self.clock = clock
        self.due = 0
        self.failures = 0
        self.busy = None
        self.told = 0

    def round(self):
        begun = self.clock()
        if self.due <= begun + 1:
            try:
                self.store.save(int(self.clock()), self.source())
                if self.failures:
                    print('instagram is back', flush=True)
                self.failures = 0
            except Exception as error:
                msg = str(error) if isinstance(error, collect.Unavailable) else type(error).__name__
                self.failures += 1
                print('instagram failed:', msg, flush=True)
            used = max(collect.USAGE.values(), default=0)
            if self.busy != (used >= BUSY) or begun - self.told >= 1800:
                self.busy = used >= BUSY
                self.told = begun
                print(
                    f'Meta allowance in use: {used:.0f}%.',
                    'Reading Meta less often' if self.busy else 'Reading at full speed',
                    flush=True,
                )
            every = CALM if self.busy else EVERY
            self.due = begun + min(every * (2 ** self.failures), SLOWEST)
        return self.store.status(int(self.clock()), failed=self.failures > 0)


def main():
    credentials = Path(os.environ['CREDENTIALS_DIRECTORY'])
    site_url = os.environ.get('TW_LIVE_URL', 'https://www.thoughtswhatever.in/api/instagram/live')
    stop = threading.Event()
    for sig in (signal.SIGTERM, signal.SIGINT):
        signal.signal(sig, lambda *_: stop.set())

    token = json.loads((credentials / 'instagram.json').read_text())['token']
    secret = (credentials / 'signing-key').read_text().strip() if '--no-site' not in sys.argv else None
    limit = time.time() + int(sys.argv[sys.argv.index('--for') + 1]) if '--for' in sys.argv else None
    state = Path(os.environ['STATE_DIRECTORY'])
    state.mkdir(parents=True, exist_ok=True)

    store = Store(state / 'live.sqlite3')
    with closing(store.db):
        reader = Reader(store, lambda: instagram_live(token))
        print('Live counter started', flush=True)
        while not stop.is_set() and (limit is None or time.time() < limit):
            begun = time.time()
            data = reader.round()
            if secret:
                body = json.dumps({**data, 'sent': int(time.time())}, ensure_ascii=False, separators=(',', ':')).encode()
                sign.post(site_url, secret, body)
            else:
                print(json.dumps(data, ensure_ascii=False), flush=True)
            stop.wait(max(5, EVERY - (time.time() - begun)))
    print('Live counter stopped', flush=True)


if __name__ == '__main__':
    main()
