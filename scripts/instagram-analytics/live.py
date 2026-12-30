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
    profile = collect.graph(account_id, token, fields='id,username,followers_count')
    if (str(profile.get('id')), profile.get('username')) != (account_id, expected_username):
        raise collect.Unavailable('The Instagram login is for another account')
    rows = collect.pages(
        account_id + '/media',
        token,
        limit=50,
        fields='id,caption,timestamp,permalink,media_product_type,like_count,comments_count,insights.metric(views)',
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
                    likes=row.get('like_count'),
                    comments=row.get('comments_count'),
                )
            )
    return {'followers': profile.get('followers_count'), 'reels': found}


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
                seen INTEGER,
                likes INTEGER,
                comments INTEGER
            );
            CREATE TABLE IF NOT EXISTS readings (
                at INTEGER PRIMARY KEY,
                before INTEGER,
                gain INTEGER,
                likes_gain INTEGER,
                comments_gain INTEGER,
                followers INTEGER,
                followers_gain INTEGER
            );
            CREATE TABLE IF NOT EXISTS gains (
                id TEXT,
                at INTEGER,
                gain INTEGER
            );
            CREATE INDEX IF NOT EXISTS gains_at ON gains (at);
        ''')
        self._migrate()

    def _migrate(self):
        v_cols = {r['name'] for r in self.db.execute('PRAGMA table_info(videos)')}
        for col in ('likes', 'comments'):
            if col not in v_cols:
                self.db.execute(f'ALTER TABLE videos ADD COLUMN {col} INTEGER')
        r_cols = {r['name'] for r in self.db.execute('PRAGMA table_info(readings)')}
        for col in ('likes_gain', 'comments_gain', 'followers', 'followers_gain'):
            if col not in r_cols:
                self.db.execute(f'ALTER TABLE readings ADD COLUMN {col} INTEGER')

    def last(self):
        return self.db.execute('SELECT max(at) FROM readings').fetchone()[0]

    def save(self, at, payload):
        if isinstance(payload, list):
            rows, followers = payload, None
        else:
            rows, followers = payload.get('reels', []), payload.get('followers')
        if not rows:
            raise collect.Unavailable('Instagram returned no reels')
        before = self.last()
        prev_followers = None
        if before is not None:
            row_f = self.db.execute('SELECT followers FROM readings WHERE at=?', (before,)).fetchone()
            prev_followers = row_f['followers'] if row_f else None
        followers_gain = (
            followers - prev_followers
            if followers is not None and prev_followers is not None
            else None
        )

        total = 0
        likes_total = 0
        comments_total = 0
        has_likes = False
        has_comments = False
        with self.db:
            known = {row['id']: row for row in self.db.execute('SELECT * FROM videos')}
            for row in rows:
                old = known.get(row['id'])
                views = row['views']
                likes = row.get('likes')
                comments = row.get('comments')
                lower = 0
                if old is None:
                    gain = views if before and row['published'] > before - 86400 else 0
                    l_gain = likes if before and likes is not None and row['published'] > before - 86400 else 0
                    c_gain = comments if before and comments is not None and row['published'] > before - 86400 else 0
                elif views < old['views'] and old['lower'] + 1 < LOWER:
                    views = old['views']
                    lower = old['lower'] + 1
                    gain = 0
                    l_gain = (likes - old['likes']) if likes is not None and old['likes'] is not None else 0
                    c_gain = (comments - old['comments']) if comments is not None and old['comments'] is not None else 0
                else:
                    gain = views - old['views']
                    l_gain = (likes - old['likes']) if likes is not None and old['likes'] is not None else 0
                    c_gain = (comments - old['comments']) if comments is not None and old['comments'] is not None else 0
                if likes is not None:
                    has_likes = True
                    likes_total += l_gain
                if comments is not None:
                    has_comments = True
                    comments_total += c_gain
                self.db.execute(
                    'INSERT OR REPLACE INTO videos VALUES (?,?,?,?,?,?,?,?)',
                    (row['id'], row['title'], row['url'], views, lower, at, likes, comments),
                )
                if gain:
                    self.db.execute('INSERT INTO gains VALUES (?,?,?)', (row['id'], at, gain))
                total += gain
            self.db.execute(
                'INSERT INTO readings VALUES (?,?,?,?,?,?,?)',
                (
                    at,
                    before,
                    total,
                    likes_total if has_likes else None,
                    comments_total if has_comments else None,
                    followers,
                    followers_gain,
                ),
            )
            for tbl in ('readings', 'gains'):
                self.db.execute(f'DELETE FROM {tbl} WHERE at < ?', (at - KEEP,))
        return total

    def gained(self, start, end, gap=GAP, field='gain'):
        rows = self.db.execute(
            f'SELECT before, {field} AS val FROM readings WHERE at>? AND at<=? ORDER BY at',
            (start, end),
        ).fetchall()
        if not rows or not rows[0]['before'] or rows[0]['before'] < start - gap:
            return None
        vals = [row['val'] for row in rows if row['val'] is not None]
        return sum(vals) if vals else None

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
                'followers': None,
                'followers_hour': None,
                'followers_today': None,
                'follow_rate': None,
                'comments': None,
                'comments_five': None,
                'comments_hour': None,
                'comments_today': None,
                'likes': None,
                'likes_hour': None,
                'likes_today': None,
                'buckets': [],
                'rising': [],
            }
        total, videos, total_likes, total_comments = self.db.execute(
            'SELECT sum(views), count(*), sum(likes), sum(comments) FROM videos WHERE seen=?',
            (read,),
        ).fetchone()
        followers = self.db.execute('SELECT followers FROM readings WHERE at=?', (read,)).fetchone()[0]
        today = self.gained(midnight, now)
        since = midnight
        if today is None:
            first = self.db.execute('SELECT min(at) FROM readings WHERE at>=?', (midnight,)).fetchone()[0]
            if first and first < read:
                since = first
                today = self.gained(first, now)
            else:
                since = None

        f_today = self.gained(since, now, field='followers_gain') if since else None
        c_today = self.gained(since, now, field='comments_gain') if since else None
        l_today = self.gained(since, now, field='likes_gain') if since else None
        follow_rate = (
            f_today / today
            if f_today is not None and today and today > 0
            else (followers / total if followers is not None and total and total > 0 else None)
        )
        comment_rate = (
            c_today / today
            if c_today is not None and today and today > 0
            else (total_comments / total if total_comments is not None and total and total > 0 else None)
        )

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
            'followers': followers,
            'followers_hour': self.gained(now - 3600, now, field='followers_gain') if fresh else None,
            'followers_today': f_today,
            'follow_rate': follow_rate,
            'comments': total_comments,
            'comments_five': self.gained(now - 300, now, 300, field='comments_gain') if fresh else None,
            'comments_hour': self.gained(now - 3600, now, field='comments_gain') if fresh else None,
            'comments_today': c_today,
            'comment_rate': comment_rate,
            'likes': total_likes,
            'likes_hour': self.gained(now - 3600, now, field='likes_gain') if fresh else None,
            'likes_today': l_today,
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
