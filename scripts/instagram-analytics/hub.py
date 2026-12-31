"""12-hour full report and hourly pulse runner for @thoughts.whatever."""
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import collect
import history as storage
import measure
import sign

KEEP_REPORTS = 120
# Both timers fire together at 8 AM and 8 PM IST. Keep this below TimeoutStartSec
# in both services, with room left for the run itself.
LOCK_WAIT_SECONDS = 240


def gather(history, reader, now, covers=None):
    """Run one full collection and store it. Errors never leak tokens."""
    ts = now.timestamp()
    try:
        data = reader()
        if not data['posts']:
            raise collect.Unavailable('Instagram returned no reels')
        history.save(ts, data)
        if covers is not None:
            covers.update({post['id']: post['cover'] for post in data['posts'] if post.get('cover')})
        print('instagram', len(data['posts']), 'reels read', flush=True)
        return False
    except Exception as error:
        msg = str(error) if isinstance(error, collect.Unavailable) else type(error).__name__
        history.log(ts, False, msg)
        print('instagram failed:', msg, flush=True)
        return True


def payload(history, report, rows, hour_rows):
    return {
        'kind': 'instagram-report',
        'sent': int(time.time()),
        **report,
        'reels': rows,
        'daily': measure.daily(history),
        'totals': measure.totals_by_day(history),
        'weeks': measure.by_week(rows),
        'hours': hour_rows,
        'reports': [
            {
                'at': r['at'],
                'from': r['from'],
                'ok': r['account']['ok'],
                'uploads': None if r['account'].get('uploads') is None else len(r['account']['uploads']),
                'window': r['account'].get('window'),
            }
            for r in history.reports(KEEP_REPORTS)
        ],
    }


def pulse(history, reader, now):
    """Hourly platform totals for audience timing."""
    try:
        totals = reader()
        history.save_pulse(now.timestamp(), totals)
        print('instagram', totals['videos'], 'reels counted', flush=True)
        return False
    except Exception as error:
        msg = str(error) if isinstance(error, collect.Unavailable) else type(error).__name__
        print('instagram pulse failed:', msg, flush=True)
        return True


def run(history, reader, now):
    covers = {}
    failed = gather(history, reader, now, covers)
    report, rows, hour_rows = measure.build(history, now.timestamp())
    history.save_report(now.timestamp(), report)
    rows = [{**row, 'cover': covers.get(row['id'])} for row in rows]
    return failed, payload(history, report, rows, hour_rows)


def _acquire_lock(lock_file):
    """Wait for the other run to finish. False if it is still busy after LOCK_WAIT_SECONDS."""
    try:
        import fcntl
    except ImportError:
        return True
    deadline = time.monotonic() + LOCK_WAIT_SECONDS
    while True:
        try:
            fcntl.flock(lock_file, fcntl.LOCK_EX | fcntl.LOCK_NB)
            return True
        except BlockingIOError:
            if time.monotonic() >= deadline:
                return False
            time.sleep(1)


def main():
    state = Path(os.environ['STATE_DIRECTORY'])
    credentials = Path(os.environ['CREDENTIALS_DIRECTORY'])
    site_url = os.environ.get('TW_REPORT_URL', 'https://www.thoughtswhatever.in/api/instagram/report')
    state.mkdir(parents=True, exist_ok=True)
    with (state / 'run.lock').open('w') as lock:
        if not _acquire_lock(lock):
            print('Skipped: another run was still working after', LOCK_WAIT_SECONDS, 'seconds')
            return 1
        now = datetime.now(timezone.utc)
        history = storage.History(state / 'history.sqlite3')
        token = json.loads((credentials / 'instagram.json').read_text())['token']
        if '--pulse' in sys.argv:
            return 1 if pulse(history, lambda: collect.instagram_pulse(token), now) else 0
        known = {row['day'] for row in history.query('SELECT day FROM platform_days')}
        failed, data = run(history, lambda: collect.instagram(token, now, known), now)
        archive = history.backup(state / 'backups', measure.day_of(now.timestamp()))
        print('Backup checked:', archive.name)
        if '--no-site' not in sys.argv:
            body = json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode()
            secret = (credentials / 'signing-key').read_text().strip()
            print('Dashboard updated' if sign.post(site_url, secret, body) else 'Dashboard not updated')
        return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
