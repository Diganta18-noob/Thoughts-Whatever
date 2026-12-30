"""Read-only collection from the official Meta Graph API for @thoughts.whatever.
Errors never carry tokens, URLs, or response bodies."""
import json
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

GRAPH = 'https://graph.facebook.com/v27.0/'
INSTAGRAM = ('17841443524462260', 'thoughts.whatever')
IST = timezone(timedelta(hours=5, minutes=30))
REEL_METRICS = {
    'views': 'views',
    'reach': 'reach',
    'shares': 'shares',
    'saved': 'saves',
    'ig_reels_avg_watch_time': 'avg_seconds',
    'reels_skip_rate': 'skip_rate',
}


class Unavailable(RuntimeError):
    """Instagram data could not be read. The message is safe to log or display."""


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise Unavailable('Redirect refused')


USAGE = {}  # Highest share (%) of each Meta allowance in use, as Meta last reported it.


def note_usage(headers):
    """Record Meta rate-limit headers. Unreadable headers change nothing."""
    for name in ('X-App-Usage', 'X-Business-Use-Case-Usage'):
        try:
            raw = headers.get(name) if hasattr(headers, 'get') else None
            data = json.loads(raw or 'null')
            if not data:
                continue
            groups = [(name, [data])] if name == 'X-App-Usage' else list(data.items())
            for key, rows in groups:
                for row in rows:
                    USAGE[key, row.get('type')] = max(
                        float(row.get(field, 0)) for field in ('call_count', 'total_time', 'total_cputime')
                    )
        except (ValueError, TypeError, AttributeError):
            continue


def _open(path, token, query):
    url = GRAPH + path + ('?' + urllib.parse.urlencode(query) if query else '')
    call = urllib.request.Request(url, headers={'Authorization': 'Bearer ' + token})
    with urllib.request.build_opener(NoRedirect).open(call, timeout=40) as response:
        note_usage(response.headers)
        return json.loads(response.read(8 * 1024 * 1024))


def graph(path, token, **query):
    for wait in (2, 6, None):
        try:
            return _open(path, token, query)
        except urllib.error.HTTPError as error:
            try:
                code = int(json.loads(error.read(65536))['error'].get('code', 0))
            except (ValueError, KeyError, TypeError):
                code = 0
            if wait is None or not (error.code >= 500 or error.code == 429 or code in (1, 2, 4, 17, 32)):
                raise Unavailable(f'Meta refused the request (HTTP {error.code}, code {code})') from None
        except (urllib.error.URLError, OSError, ValueError):
            if wait is None:
                raise Unavailable('Meta could not be reached') from None
        time.sleep(wait)


def pages(path, token, **query):
    items = []
    for _ in range(60):
        data = graph(path, token, **query)
        items += data.get('data', [])
        after = data.get('paging', {}).get('cursors', {}).get('after')
        if not data.get('paging', {}).get('next') or not after:
            return items
        query['after'] = after
    raise Unavailable('Too many pages from Meta')


def _safe_truncate(text, limit=110):
    """Truncate without splitting a Bengali conjunct (virama) or combining vowel sign."""
    if len(text) <= limit:
        return text
    cut = text[:limit]
    space = cut.rfind(' ')
    if space >= limit // 2:
        return cut[:space].rstrip() + '…'
    idx = limit - 1
    while idx > 0 and (unicodedata.category(text[idx]).startswith('M') or text[idx - 1] == '\u09cd'):
        idx -= 1
    return (text[:idx].rstrip() or text[:limit - 1]) + '…'


def headline(text):
    line = next((ln.strip() for ln in (text or '').splitlines() if ln.strip()), 'Untitled')
    line = re.sub(r'(\s+#\S+)+$', '', line).strip() or line
    return _safe_truncate(line, 110)


def cover(link):
    """Return a Meta CDN image URL or None. These links expire, so they are never stored in history."""
    host = urllib.parse.urlsplit(link or '').hostname or ''
    return link if str(link).startswith('https://') and host.endswith(('.cdninstagram.com', '.fbcdn.net')) and len(link) < 2000 else None


def post(identity, text, published, url, duration=None, **values):
    return {
        'id': str(identity),
        'title': headline(text),
        'published': datetime.fromisoformat(published).timestamp(),
        'duration': duration,
        'url': url,
        **values,
    }


def reel_insights(media_id, token):
    """Fetch per-reel insights. If one metric is refused, fall back to reading each individually."""
    def read(names):
        data = graph(media_id + '/insights', token, metric=','.join(names)).get('data', [])
        return {REEL_METRICS[row['name']]: row['values'][0]['value'] for row in data if row.get('values') and row['name'] in REEL_METRICS}

    try:
        values = read(REEL_METRICS)
    except Unavailable:
        values = {}
        for name in REEL_METRICS:
            try:
                values.update(read([name]))
            except Unavailable:
                pass
    if values.get('avg_seconds') is not None:
        values['avg_seconds'] = round(values['avg_seconds'] / 1000, 2)
    return values


def audience_insights(account_id, token, followers):
    """Request follower online times and demographics only at 100+ followers."""
    if followers is None or followers < 100:
        return {
            'online_followers': None,
            'demographics': None,
            'reason': 'Fewer than 100 followers (Meta requires at least 100)' if followers is not None else 'Follower count unavailable',
        }

    result = {'online_followers': None, 'demographics': {}, 'reason': None}
    reasons = []
    try:
        data = graph(account_id + '/insights', token, metric='online_followers', period='lifetime').get('data', [])
        if data and data[0].get('values'):
            result['online_followers'] = data[0]['values'][0].get('value')
    except Unavailable as error:
        reasons.append(f'online_followers: {error}')

    for breakdown in ('age,gender', 'city', 'country'):
        try:
            data = graph(
                account_id + '/insights',
                token,
                metric='follower_demographics',
                period='lifetime',
                metric_type='total_value',
                breakdown=breakdown,
            ).get('data', [])
            if data:
                breakdowns = data[0].get('total_value', {}).get('breakdowns', [])
                if breakdowns:
                    result['demographics'][breakdown] = breakdowns[0].get('results', [])
        except Unavailable as error:
            reasons.append(f'{breakdown}: {error}')

    if not result['demographics']:
        result['demographics'] = None
    if reasons:
        result['reason'] = '; '.join(reasons)
    return result


def instagram(token, now, known_days=()):
    """Collect a full snapshot for @thoughts.whatever."""
    account_id, expected_username = INSTAGRAM
    profile = graph(account_id, token, fields='id,username,followers_count,media_count')
    if (str(profile.get('id')), profile.get('username')) != (account_id, expected_username):
        raise Unavailable('The Instagram login is for another account')

    items = [
        item for item in pages(
            account_id + '/media',
            token,
            limit=50,
            fields='id,caption,timestamp,permalink,thumbnail_url,media_product_type,like_count,comments_count',
        )
        if item.get('media_product_type') == 'REELS'
    ]
    with ThreadPoolExecutor(5) as pool:
        details = list(pool.map(lambda item: reel_insights(item['id'], token), items))

    posts = [
        post(
            item['id'],
            item.get('caption'),
            item['timestamp'],
            item.get('permalink', ''),
            likes=item.get('like_count'),
            comments=item.get('comments_count'),
            cover=cover(item.get('thumbnail_url')),
            **values,
        )
        for item, values in zip(items, details)
    ]

    # Account views for each finished IST day (up to 30 days). Re-read the last 3 days since Meta corrects them.
    today = now.astimezone(IST).replace(hour=0, minute=0, second=0, microsecond=0)
    first = min((datetime.fromtimestamp(p['published'], IST) for p in posts), default=today)
    wanted = [day for day in (today - timedelta(days=n) for n in range(1, 31)) if day.date() >= first.date()]
    wanted = [day for i, day in enumerate(wanted) if i < 3 or str(day.date()) not in known_days]

    def day_views(day):
        start = int(day.timestamp())
        try:
            data = graph(
                account_id + '/insights',
                token,
                metric='views',
                period='day',
                metric_type='total_value',
                since=start,
                until=start + 86400,
            ).get('data', [])
            return data[0]['total_value']['value'] if data else None
        except (Unavailable, KeyError, IndexError):
            return None

    with ThreadPoolExecutor(5) as pool:
        days = {str(day.date()): views for day, views in zip(wanted, pool.map(day_views, wanted)) if views is not None}

    followers = profile.get('followers_count')
    aud = audience_insights(account_id, token, followers)
    return {
        'followers': followers,
        'media_count': profile.get('media_count'),
        'posts': posts,
        'days': days,
        'audience_insights': aud,
    }


def add_up(rows):
    """Whole-account totals for the hourly reading. A missing view count spoils the total."""
    if not rows or any(views is None for views, _, _ in rows):
        raise Unavailable('An hourly total was incomplete')
    return {
        'views': sum(r[0] for r in rows),
        'likes': sum(r[1] or 0 for r in rows),
        'comments': sum(r[2] or 0 for r in rows),
        'videos': len(rows),
    }


def instagram_pulse(token):
    """Hourly total views, likes, and comments across all reels."""
    account_id, expected_username = INSTAGRAM
    profile = graph(account_id, token, fields='id,username')
    if (str(profile.get('id')), profile.get('username')) != (account_id, expected_username):
        raise Unavailable('The Instagram login is for another account')

    items = [
        item for item in pages(
            account_id + '/media',
            token,
            limit=50,
            fields='id,media_product_type,like_count,comments_count',
        )
        if item.get('media_product_type') == 'REELS'
    ]

    def views(item):
        data = graph(item['id'] + '/insights', token, metric='views').get('data', [])
        return data[0]['values'][0]['value'] if data and data[0].get('values') else None

    with ThreadPoolExecutor(5) as pool:
        return add_up([
            (seen, item.get('like_count'), item.get('comments_count'))
            for item, seen in zip(items, pool.map(views, items))
        ])
