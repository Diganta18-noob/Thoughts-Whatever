"""Fixed calculations on stored Instagram history. Nothing here talks to a network or guesses a missing value."""
import json
from datetime import datetime, timedelta, timezone
from statistics import median

IST = timezone(timedelta(hours=5, minutes=30))
WINDOW = 12 * 3600
HOUR = 3600
TRAIL = 45  # Days of history sent to the site for each reel. SQLite keeps all of it.
WEEKDAYS = ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')


def ratio(part, whole):
    return part / whole if part is not None and whole else None


def total(values):
    """Sum of known values, or None when nothing is known."""
    known = [value for value in values if value is not None]
    return sum(known) if known else None


def evidence(n):
    """Evidence strength for reel patterns."""
    return 'weak' if n < 10 else 'medium' if n < 30 else 'strong'


def audience_evidence(full_days):
    """Evidence strength for audience hours."""
    return 'weak' if full_days < 7 else 'medium' if full_days < 21 else 'strong'


def rates(views, likes, comments, shares, saves, followers):
    """Instagram rates per MASTER-PLAN.md: engagement = (likes + comments + shares + saves) / views."""
    all_four = None if None in (likes, comments, shares, saves) else likes + comments + shares + saves
    return {
        'like_rate': ratio(likes, views),
        'engagement_rate': ratio(all_four, views),
        'like_to_audience': ratio(likes, followers),
    }


def day_of(ts):
    return str(datetime.fromtimestamp(ts, IST).date())


def reading_at(history, ts, slack):
    """Stored reading time closest to `ts`, or None when none is near enough."""
    rows = history.query(
        'SELECT ts FROM runs WHERE ok=1 AND ts BETWEEN ? AND ? ORDER BY ABS(ts-?) LIMIT 1',
        ts - slack,
        ts + slack,
        ts,
    )
    return rows[0]['ts'] if rows else None


def videos_at(history, ts):
    return {row['id']: row for row in history.query('SELECT * FROM readings WHERE ts=?', ts)}


def growth(history, end, start):
    """What changed between two readings. Reels published in between count from zero."""
    if start is None or end is None or start >= end:
        return None
    before, after = videos_at(history, start), videos_at(history, end)
    born = {row['id']: row['published'] for row in history.query('SELECT id, published FROM posts')}
    gains = {}
    for name in ('views', 'likes', 'comments', 'shares', 'saves'):
        change = []
        for identity, row in after.items():
            old = before.get(identity)
            if row[name] is None:
                continue
            if old is None:
                if born.get(identity, 0) >= start:
                    change.append(row[name])
            elif old[name] is not None:
                change.append(row[name] - old[name])
        gains[name] = sum(change) if change else None
    base = total(row['views'] for row in before.values())
    people = {
        row['ts']: row['followers']
        for row in history.query('SELECT ts, followers FROM audience WHERE ts IN (?,?)', start, end)
    }
    joined = None if None in (people.get(start), people.get(end)) else people[end] - people[start]
    return {
        **gains,
        'followers': joined,
        'growth': ratio(gains['views'], base),
        'hours': round((end - start) / HOUR, 1),
    }


def window(history, now):
    """Period since the last report (12 hours unless a run was missed)."""
    last = history.query('SELECT MAX(ts) ts FROM reports WHERE ts<?', now - HOUR)[0]['ts']
    return last if last and now - last <= 14 * 86400 else now - WINDOW


def account_report(history, now, start):
    end = history.last_ok()
    run = history.query('SELECT ok, note FROM runs ORDER BY ts DESC LIMIT 1')
    state = {'ok': bool(run and run[0]['ok']), 'note': run[0]['note'] if run else 'Never read', 'read_at': end}
    if end is None:
        return state, None
    current = videos_at(history, end)
    posts = {row['id']: row for row in history.query('SELECT * FROM posts WHERE last_seen=?', end)}
    aud_row = history.query('SELECT followers, insights_json FROM audience WHERE ts=?', end)[0]
    followers = aud_row['followers']
    aud_insights = json.loads(aud_row['insights_json']) if aud_row['insights_json'] else None
    sums = {name: total(row[name] for row in current.values()) for name in ('views', 'likes', 'comments', 'shares', 'saves')}
    uploads = history.query(
        'SELECT id, title, published, url FROM posts WHERE published>? AND published<=? ORDER BY published',
        start,
        now,
    )
    fresh = state['ok'] and now - end < HOUR
    gained = growth(history, end, reading_at(history, start, 2 * HOUR)) if fresh else None
    if gained:
        gained.update(rates(gained['views'], gained['likes'], gained['comments'], gained['shares'], gained['saves'], followers))
    periods = {
        name: growth(history, end, reading_at(history, end - days * 86400, 7 * HOUR))
        for name, days in (('half_day', 0.5), ('day', 1), ('week', 7), ('month', 30))
    }
    views = [row['views'] for row in current.values() if row['views'] is not None]

    def published(first, last):
        return [
            current[i]['views']
            for i, p in posts.items()
            if first * 86400 <= end - p['published'] < last * 86400 and current[i]['views'] is not None
        ]

    recent, earlier = published(0, 14), published(14, 28)
    trend = ratio(median(recent), median(earlier)) - 1 if min(len(recent), len(earlier)) >= 5 and median(earlier) else None
    return {
        **state,
        'videos': len(current),
        'followers': followers,
        'totals': {**sums, **rates(sums['views'], sums['likes'], sums['comments'], sums['shares'], sums['saves'], followers)},
        'typical': median(views) if views else None,
        'recent_typical': median(recent) if recent else None,
        'recent_n': len(recent),
        'earlier_typical': median(earlier) if earlier else None,
        'earlier_n': len(earlier),
        'trend': trend,
        'uploads': None if not fresh else uploads,
        'window': gained,
        'periods': periods,
    }, aud_insights


def table(history):
    """Every reel at its latest reading, newest first."""
    end = history.last_ok()
    if end is None:
        return []
    day_ts = reading_at(history, end - 86400, 3 * HOUR)
    day = videos_at(history, day_ts) if day_ts is not None else {}
    current = videos_at(history, end)
    followers = history.query('SELECT followers FROM audience WHERE ts=?', end)[0]['followers']
    trail = {}
    for r in history.query(
        'SELECT id, ts, views FROM readings WHERE ts>=? AND views IS NOT NULL ORDER BY ts',
        end - TRAIL * 86400,
    ):
        trail.setdefault(r['id'], {})[day_of(r['ts'])] = r['views']

    rows = []
    for p in history.query('SELECT * FROM posts WHERE last_seen=?', end):
        m = current[p['id']]
        old = day.get(p['id'])
        gain = (
            m['views'] - old['views']
            if old and None not in (m['views'], old['views'])
            else m['views'] if day_ts is not None and p['published'] >= end - 86400 else None
        )
        rows.append({
            **{k: p[k] for k in ('id', 'title', 'published', 'duration', 'url')},
            **{k: m[k] for k in ('views', 'likes', 'comments', 'shares', 'saves', 'reach', 'avg_seconds', 'skip_rate')},
            'gain24': gain,
            'trail': [[d, v] for d, v in trail.get(p['id'], {}).items()],
            **rates(m['views'], m['likes'], m['comments'], m['shares'], m['saves'], followers),
        })
    return sorted(rows, key=lambda row: -row['published'])


def daily(history):
    """Views gained per IST day."""
    rows = history.query('SELECT day, views FROM platform_days ORDER BY day')
    if rows:
        return [[r['day'], r['views']] for r in rows]
    last = {}
    for r in history.query('SELECT ts, SUM(views) views FROM readings GROUP BY ts ORDER BY ts'):
        last[day_of(r['ts'])] = r['views']
    days = sorted(last)
    return [
        [day, last[day] - last[before]]
        for before, day in zip(days, days[1:])
        if datetime.fromisoformat(day) - datetime.fromisoformat(before) == timedelta(days=1)
    ]


def totals_by_day(history):
    """Last reading of each IST day: total views, followers, and reel count."""
    people = {r['ts']: r['followers'] for r in history.query('SELECT ts, followers FROM audience')}
    last = {}
    for r in history.query('SELECT ts, SUM(views) views, COUNT(*) videos FROM readings GROUP BY ts ORDER BY ts'):
        last[day_of(r['ts'])] = [r['views'], people.get(r['ts']), r['videos']]
    return [[day, *values] for day, values in sorted(last.items())]


def hours(history, now, days=28):
    """Views, likes, and comments gained in each IST clock hour."""
    rows = history.query(
        'SELECT ts, SUM(views) views, SUM(likes) likes, SUM(comments) comments, COUNT(*) videos FROM readings '
        'WHERE ts>=? GROUP BY ts UNION ALL SELECT ts, views, likes, comments, videos FROM pulse '
        'WHERE ts>=? ORDER BY ts',
        now - days * 86400,
        now - days * 86400,
    )
    found = {}
    for a, b in zip(rows, rows[1:]):
        if not 0 < b['ts'] - a['ts'] <= 100 * 60 or b['videos'] < a['videos']:
            continue
        at = a['ts']
        while at < b['ts']:
            start = at // HOUR * HOUR - 1800 if at % HOUR < 1800 else at // HOUR * HOUR + 1800
            end = min(b['ts'], start + HOUR)
            part = (end - at) / (b['ts'] - a['ts'])
            hour = found.setdefault(start, [0, 0, 0, 0])
            hour[0] += end - at
            for i, name in enumerate(('views', 'likes', 'comments'), 1):
                hour[i] += ((b[name] or 0) - (a[name] or 0)) * part
            at = end
    return [
        [day_of(start), datetime.fromtimestamp(start, IST).hour, *(round(value, 1) for value in values)]
        for start, (covered, *values) in sorted(found.items())
        if covered > HOUR - 1
    ]


def audience_timing(hour_rows, reel_rows):
    """Compute busiest 3 consecutive hours (equal weight per full day) and upload-hour medians."""
    by_day = {}
    for day, hr, views, likes, comments in hour_rows:
        by_day.setdefault(day, {})[hr] = (views, likes, comments)
    full_days = [day for day, hrs in by_day.items() if len(hrs) == 24]
    day_count = len(full_days)

    hourly_avg = []
    for hr in range(24):
        vals = [by_day[d][hr] for d in full_days]
        if vals:
            hourly_avg.append({
                'hour': hr,
                'views': round(sum(v[0] for v in vals) / day_count, 1),
                'likes': round(sum(v[1] for v in vals) / day_count, 1),
                'comments': round(sum(v[2] for v in vals) / day_count, 1),
            })
        else:
            hourly_avg.append({'hour': hr, 'views': None, 'likes': None, 'comments': None})

    busiest = None
    if day_count >= 1:
        best_sum = -1
        for start_hr in range(24):
            window_hrs = [(start_hr + i) % 24 for i in range(3)]
            window_sum = sum(hourly_avg[h]['views'] or 0 for h in window_hrs)
            if window_sum > best_sum:
                best_sum = window_sum
                busiest = {'hours': window_hrs, 'avg_views': round(window_sum, 1)}

    upload_groups = {hr: [] for hr in range(24)}
    for r in reel_rows:
        if r['views'] is not None:
            hr = datetime.fromtimestamp(r['published'], IST).hour
            upload_groups[hr].append(r['views'])
    upload_hours = [
        {'hour': hr, 'typical': median(vals) if vals else None, 'n': len(vals)}
        for hr, vals in upload_groups.items()
    ]
    eligible = [u for u in upload_hours if u['n'] >= 5 and u['typical'] is not None]
    best_upload = max(eligible, key=lambda u: u['typical']) if eligible else None

    return {
        'full_days': day_count,
        'evidence': audience_evidence(day_count),
        'busiest_three': busiest,
        'hourly': hourly_avg,
        'upload_hours': upload_hours,
        'best_upload_hour': best_upload,
    }


def by_week(rows):
    """Typical views per upload by IST week (Monday start)."""
    groups = {}
    for row in rows:
        if row['views'] is not None:
            date = datetime.fromtimestamp(row['published'], IST).date()
            monday = str(date - timedelta(days=date.weekday()))
            groups.setdefault(monday, []).append(row['views'])
    return [[week, median(views), len(views)] for week, views in sorted(groups.items())]


def by_weekday(rows):
    """Typical views per upload by IST weekday."""
    groups = {i: [] for i in range(7)}
    for row in rows:
        if row['views'] is not None:
            wd = datetime.fromtimestamp(row['published'], IST).weekday()
            groups[wd].append(row['views'])
    return [
        {'weekday': WEEKDAYS[i], 'typical': median(vals) if vals else None, 'n': len(vals), 'evidence': evidence(len(vals))}
        for i, vals in groups.items()
    ]


def recommendations(rows, timing):
    """At most 5 suggestions from fixed rules, each with numbers, evidence, and what would prove it wrong."""
    found = []

    def add(title, why, action, n, disprove):
        found.append({'title': title, 'why': why, 'action': action, 'evidence': evidence(n), 'n': n, 'disprove': disprove})

    held = [r for r in rows if None not in (r['skip_rate'], r['views'], r['avg_seconds']) and r['views'] >= 100]
    if len(held) >= 8:
        held.sort(key=lambda r: r['avg_seconds'])
        half = len(held) // 2
        short = median(r['views'] for r in held[:half])
        long = median(r['views'] for r in held[-half:])
        if short and long >= 1.25 * short:
            add(
                'Longer watching goes with more reel views',
                f'The half watched longest has a typical {long:,.0f} views. The half watched least has {short:,.0f}.',
                'Judge new openings by average watch time first, then by skip rate.',
                len(held),
                'If newer reels with high watch time still get below-median views over the next 10 uploads.',
            )

    talk = [r for r in rows if r['comments'] is not None and r['views']]
    comments = sum(r['comments'] for r in talk)
    seen = sum(r['views'] for r in talk)
    if len(talk) >= 20 and seen and comments / seen < 0.001:
        add(
            'Almost nobody comments',
            f'{comments:,.0f} comments from {seen:,.0f} views across {len(talk)} reels.',
            'End each reel with one simple question and pin it as the first comment.',
            len(talk),
            'If pinned-question reels fail to lift comment rate above 0.1% across 10 uploads.',
        )

    saved_rows = [r for r in rows if r['saves'] is not None and r['views'] and r['views'] >= 100]
    if len(saved_rows) >= 10:
        save_rate = sum(r['saves'] for r in saved_rows) / sum(r['views'] for r in saved_rows)
        if save_rate >= 0.015:
            add(
                'Readers save your reels at a high rate',
                f'Average save rate is {save_rate * 100:.1f}% across {len(saved_rows)} reels.',
                'Add a clear cue to read the full Bengali essay on the site.',
                len(saved_rows),
                'If reels with site cues get fewer saves without increasing site clicks.',
            )

    if timing.get('best_upload_hour'):
        best = timing['best_upload_hour']
        others = [u['typical'] for u in timing['upload_hours'] if u['hour'] != best['hour'] and u['typical'] is not None and u['n'] >= 5]
        if others and best['typical'] >= 1.25 * median(others):
            hr = best['hour']
            add(
                f'Uploads around {hr:02d}:00 IST perform better',
                f'{best["n"]} reels posted at {hr:02d}:00 IST have a typical {best["typical"]:,.0f} views vs {median(others):,.0f} at other tested hours.',
                f'Test scheduling your next 5 reels near {hr:02d}:00 IST.',
                best['n'],
                'If 5 comparable reels posted at this hour perform no better than other hours.',
            )

    return found[:5]


def build(history, now):
    start = window(history, now)
    account, aud_insights = account_report(history, now, start)
    rows = table(history)
    hour_rows = hours(history, now)
    timing = audience_timing(hour_rows, rows)
    return {
        'at': int(now),
        'from': int(start),
        'account': account,
        'audience_insights': aud_insights,
        'timing': timing,
        'weekdays': by_weekday(rows),
        'recommendations': recommendations(rows, timing),
    }, rows, hour_rows
