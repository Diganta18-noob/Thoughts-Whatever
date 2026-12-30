"""Permanent history in SQLite. Rows are added on every run and never deleted. Unknown values stay NULL."""
import gzip
import json
import os
import shutil
import sqlite3
from pathlib import Path

METRICS = ('views', 'likes', 'comments', 'shares', 'saves', 'reach', 'avg_seconds', 'skip_rate')
SCHEMA = f'''
CREATE TABLE IF NOT EXISTS posts(
    id TEXT PRIMARY KEY,
    title TEXT,
    published REAL,
    duration REAL,
    url TEXT,
    first_seen REAL,
    last_seen REAL
);
CREATE TABLE IF NOT EXISTS readings(
    id TEXT,
    ts REAL,
    {', '.join(m + ' REAL' for m in METRICS)},
    PRIMARY KEY(id, ts)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS audience(
    ts REAL PRIMARY KEY,
    followers INTEGER,
    insights_json TEXT
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS platform_days(
    day TEXT PRIMARY KEY,
    views INTEGER,
    read_at REAL
);
CREATE TABLE IF NOT EXISTS runs(
    ts REAL PRIMARY KEY,
    ok INTEGER,
    note TEXT
);
CREATE TABLE IF NOT EXISTS reports(
    ts REAL PRIMARY KEY,
    report TEXT
);
CREATE TABLE IF NOT EXISTS pulse(
    ts REAL PRIMARY KEY,
    views INTEGER,
    likes INTEGER,
    comments INTEGER,
    videos INTEGER
) WITHOUT ROWID;
'''
TABLES = ('posts', 'readings', 'audience', 'platform_days', 'runs', 'reports', 'pulse')


class History:
    def __init__(self, path):
        self.db = sqlite3.connect(path)
        self.db.row_factory = sqlite3.Row
        self.db.executescript(SCHEMA)

    def save(self, ts, data):
        """Store one complete reading atomically."""
        with self.db:
            for post in data['posts']:
                self.db.execute(
                    'INSERT INTO posts VALUES(:id,:title,:published,:duration,:url,:ts,:ts) '
                    'ON CONFLICT(id) DO UPDATE SET title=:title, published=:published, '
                    'duration=:duration, url=:url, last_seen=:ts',
                    {**post, 'ts': ts},
                )
                self.add_reading(post['id'], ts, post)
            aud_json = json.dumps(data.get('audience_insights'), ensure_ascii=False) if data.get('audience_insights') is not None else None
            self.db.execute('INSERT OR REPLACE INTO audience VALUES(?,?,?)', (ts, data.get('followers'), aud_json))
            for day, views in data.get('days', {}).items():
                self.db.execute('INSERT OR REPLACE INTO platform_days VALUES(?,?,?)', (day, views, ts))
            self.log(ts, True, f'{len(data["posts"])} reels')

    def add_reading(self, post_id, ts, values):
        self.db.execute(
            f'INSERT OR REPLACE INTO readings VALUES(?,?,{",".join("?" * len(METRICS))})',
            (post_id, ts, *(values.get(name) for name in METRICS)),
        )

    def save_pulse(self, ts, totals):
        with self.db:
            self.db.execute(
                'INSERT OR REPLACE INTO pulse VALUES(?,?,?,?,?)',
                (ts, *(totals[k] for k in ('views', 'likes', 'comments', 'videos'))),
            )

    def log(self, ts, ok, note):
        with self.db:
            self.db.execute('INSERT OR REPLACE INTO runs VALUES(?,?,?)', (ts, int(ok), note))

    def query(self, sql, *values):
        return [dict(row) for row in self.db.execute(sql, values)]

    def last_ok(self):
        return self.query('SELECT MAX(ts) ts FROM runs WHERE ok=1')[0]['ts']

    def save_report(self, ts, report):
        with self.db:
            self.db.execute('INSERT OR REPLACE INTO reports VALUES(?,?)', (ts, json.dumps(report, ensure_ascii=False)))

    def reports(self, limit=None):
        rows = self.query('SELECT report FROM reports ORDER BY ts DESC LIMIT ?', -1 if limit is None else limit)
        return [json.loads(row['report']) for row in rows]

    def counts(self):
        return {table: self.query(f'SELECT COUNT(*) n FROM {table}')[0]['n'] for table in TABLES}

    def backup(self, folder, day):
        """Create a verified compressed backup for `day`."""
        folder = Path(folder)
        folder.mkdir(parents=True, exist_ok=True)
        plain = folder / f'.{day}.tmp'
        packed = folder / f'.{day}.gz.tmp'
        final = folder / f'tw-instagram-{day}.sqlite3.gz'
        copy = sqlite3.connect(plain)
        try:
            self.db.backup(copy)
        finally:
            copy.close()
        with plain.open('rb') as source, gzip.open(packed, 'wb') as target:
            shutil.copyfileobj(source, target)
        verify(packed, self.counts())
        os.replace(packed, final)
        plain.unlink()
        months = set()
        copies = sorted(folder.glob('tw-instagram-????-??-??.sqlite3.gz'))
        for old in copies[:-60]:
            month = old.name[13:20]
            if month in months:
                old.unlink()
            months.add(month)
        return final


def restore(archive, target):
    """Unpack a backup to a new file. Refuses to overwrite an existing file."""
    with gzip.open(archive, 'rb') as source, open(target, 'xb') as out:
        shutil.copyfileobj(source, out)
    return target


def verify(archive, expected=None):
    """Test restore: unpack, check integrity, and verify table row counts."""
    trial = Path(str(archive) + '.check')
    trial.unlink(missing_ok=True)
    try:
        restore(archive, trial)
        db = sqlite3.connect(trial)
        try:
            if db.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
                raise RuntimeError('Backup is damaged')
            made = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            found = {table: db.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0] if table in made else 0 for table in TABLES}
        finally:
            db.close()
        if expected is not None and found != expected:
            raise RuntimeError('Backup is incomplete')
        return found
    finally:
        trial.unlink(missing_ok=True)


if __name__ == '__main__':
    import sys
    print('Test restore passed:', json.dumps(verify(Path(sys.argv[1]))))
