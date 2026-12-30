"""Tests for the live Instagram reader. No network, no real tokens."""
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from unittest import mock

import collect
import live

NOW = int(datetime(2026, 12, 30, 15, 0, tzinfo=collect.IST).timestamp())


def reel(identity, views, published=0):
    return {
        'id': identity,
        'title': identity,
        'url': f'https://www.instagram.com/reel/{identity}/',
        'published': published,
        'views': views,
    }


class Base(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.store = live.Store(Path(folder.name, 'live.sqlite3'))
        self.addCleanup(self.store.db.close)

    def fill(self, *readings):
        for ago, *rows in readings:
            self.store.save(NOW - ago, [reel(*row) for row in rows])


class LiveCountingTests(Base):
    def test_first_reading_gives_total_but_no_gains(self):
        self.fill((0, ('a', 100), ('b', 50)))
        status = self.store.status(NOW)
        self.assertEqual((status['views'], status['videos'], status['five'], status['hour'], status['today']), (150, 2, None, None, None))

    def test_today_starts_at_india_midnight(self):
        self.fill((15 * 3600 + 60, ('a', 100)), (15 * 3600 - 60, ('a', 105)), (0, ('a', 150)))
        status = self.store.status(NOW)
        self.assertEqual((status['today'], status['since']), (50, NOW - 15 * 3600))

    def test_flicker_down_is_ignored_and_lasting_fall_is_believed(self):
        self.fill((1000, ('a', 100)), (940, ('a', 97)), (880, ('a', 100)))
        self.assertEqual(self.store.status(NOW - 880)['views'], 100)
        # 20 consecutive lower readings -> believed
        self.fill(*((800 - 30 * i, ('a', 90)) for i in range(20)))
        self.assertEqual(self.store.status(NOW)['views'], 90)

    def test_empty_reading_is_refused(self):
        with self.assertRaises(collect.Unavailable):
            self.store.save(NOW, [])

    def test_old_reading_is_not_marked_live(self):
        self.fill((1300, ('a', 1)), (1200, ('a', 2)))
        status = self.store.status(NOW)
        self.assertEqual((status['ok'], status['five'], status['hour'], status['views']), (False, None, None, 2))

    def test_rising_reels_limited_to_top_three_by_last_hour(self):
        self.fill(
            (4000, ('a', 0), ('b', 0), ('c', 0), ('d', 0)),
            (3700, ('a', 500), ('b', 0), ('c', 10), ('d', 5)),
            (0, ('a', 501), ('b', 20), ('c', 25), ('d', 15)),
        )
        rising = self.store.status(NOW)['rising']
        self.assertEqual([(r['id'], r['hour']) for r in rising], [('b', 20), ('c', 15), ('d', 10)])

    def test_followers_follow_rate_and_comments_are_tracked(self):
        self.store.save(NOW - 300, {'followers': 4100, 'reels': [{**reel('a', 1000), 'comments': 10, 'likes': 50}]})
        self.store.save(NOW, {'followers': 4105, 'reels': [{**reel('a', 1500), 'comments': 14, 'likes': 70}]})
        status = self.store.status(NOW)
        self.assertEqual(status['followers'], 4105)
        self.assertEqual(status['followers_today'], 5)
        self.assertAlmostEqual(status['follow_rate'], 5 / 500)
        self.assertEqual(status['comments'], 14)
        self.assertEqual(status['comments_five'], 4)


class LiveRoundsTests(Base):
    def test_failures_back_off_up_to_15_minutes(self):
        clock, calls = [NOW], []

        def broken():
            calls.append(clock[0])
            raise collect.Unavailable('Meta refused the request')

        reader = live.Reader(self.store, broken, lambda: clock[0])
        with mock.patch('builtins.print'):
            for _ in range(100):
                status = reader.round()
                clock[0] += 30
        self.assertFalse(status['ok'])
        self.assertEqual([b - a for a, b in zip(calls, calls[1:])], [60, 120, 240, 480, 900, 900])

    def test_slows_to_120s_when_meta_allowance_hits_50_percent(self):
        clock, calls = [NOW], []

        def reels():
            calls.append(clock[0])
            return [reel('a', 5)]

        reader = live.Reader(self.store, reels, lambda: clock[0])
        with mock.patch('builtins.print'), mock.patch.dict(collect.USAGE, clear=True):
            for step in range(16):
                if step == 4:
                    collect.note_usage({'X-Business-Use-Case-Usage': '{"1": [{"type": "instagram", "call_count": 55, "total_time": 3, "total_cputime": 2}]}'})
                if step == 12:
                    collect.note_usage({'X-Business-Use-Case-Usage': '{"1": [{"type": "instagram", "call_count": 8}]}'})
                reader.round()
                clock[0] += 30
        self.assertEqual([b - a for a, b in zip(calls, calls[1:])], [30, 30, 30, 30, 120, 120, 30, 30, 30])
