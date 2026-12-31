"""Tests for the Thoughts Whatever Instagram collector, history, backup, and formulas. No network or real tokens."""
import json
import os
import sys
import tempfile
import unittest
import urllib.error
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

import collect
import history as storage
import hub
import measure

NOW = datetime(2026, 12, 30, 14, 30, tzinfo=timezone.utc)  # 20:00 IST
T = NOW.timestamp()


def reel(identity, views, likes=1, comments=0, shares=0, saves=0, age=48, **more):
    return {
        'id': identity,
        'title': identity,
        'published': T - age * 3600,
        'duration': None,
        'url': f'https://www.instagram.com/reel/{identity}/',
        'views': views,
        'likes': likes,
        'comments': comments,
        'shares': shares,
        'saves': saves,
        **more,
    }


def snapshot(*posts, followers=4090, audience_insights=None, **more):
    return {
        'followers': followers,
        'posts': list(posts),
        'audience_insights': audience_insights,
        **more,
    }


class Base(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        self.db = storage.History(self.folder / 'h.sqlite3')
        self.addCleanup(self.db.db.close)

    def account(self, now=T):
        report, _, _ = measure.build(self.db, now)
        return report['account']


class CollectorTests(Base):
    def test_wrong_username_is_refused(self):
        with mock.patch('collect.graph', return_value={'id': '17841443524462260', 'username': 'someone.else', 'followers_count': 500}):
            with self.assertRaises(collect.Unavailable):
                collect.instagram('fake-token', NOW)

    def test_refused_single_metric_keeps_other_metrics(self):
        def fake_graph(path, token, **query):
            if path.endswith('/insights'):
                metric = query.get('metric', '')
                if ',' in metric or metric == 'reels_skip_rate':
                    raise collect.Unavailable('Meta refused the request (HTTP 400, code 100)')
                if metric == 'views':
                    return {'data': [{'name': 'views', 'values': [{'value': 250}]}]}
                if metric == 'ig_reels_avg_watch_time':
                    return {'data': [{'name': 'ig_reels_avg_watch_time', 'values': [{'value': 12500}]}]}
            return {'data': []}

        with mock.patch('collect.graph', side_effect=fake_graph):
            values = collect.reel_insights('reel_1', 'fake-token')
        self.assertEqual(values['views'], 250)
        self.assertEqual(values['avg_seconds'], 12.5)
        self.assertNotIn('skip_rate', values)

    def test_audience_insights_skipped_below_100_followers(self):
        with mock.patch('collect.graph') as mocked_graph:
            aud = collect.audience_insights('17841443524462260', 'fake-token', 99)
        mocked_graph.assert_not_called()
        self.assertIsNone(aud['online_followers'])
        self.assertIsNone(aud['demographics'])
        self.assertIn('100', aud['reason'])

    def test_empty_reels_list_logs_failure_and_preserves_history(self):
        self.db.save(T - 43200, snapshot(reel('r1', 100)))
        failed = hub.gather(self.db, lambda: snapshot(), NOW)
        self.assertTrue(failed)
        self.assertFalse(self.account()['ok'])
        self.assertEqual(self.account()['totals']['views'], 100)

    def test_bengali_headline_truncation_never_splits_conjunct(self):
        # 108 chars + conjunct 'ক্ষ্ম' should not cut inside virama or vowel sign
        text = ('ক' * 107) + 'ক্ষ্মী'
        out = collect.headline(text)
        self.assertTrue(out.endswith('…'))
        self.assertFalse(out[:-1].endswith('\u09cd'))


class LockTests(Base):
    """The full report and the hourly pulse start together at 8 AM and 8 PM IST."""

    def start(self, busy_for, *args):
        """Run hub.main() while another run holds the lock for busy_for seconds."""
        clock = [0.0]

        def flock(_file, _flags):
            if clock[0] < busy_for:
                raise BlockingIOError

        def sleep(seconds):
            clock[0] += seconds

        (self.folder / 'instagram.json').write_text('{"token": "test"}')
        fake = SimpleNamespace(LOCK_EX=2, LOCK_NB=4, flock=flock)
        env = {'STATE_DIRECTORY': str(self.folder), 'CREDENTIALS_DIRECTORY': str(self.folder)}
        opened = []
        real = storage.History

        def history(path):
            opened.append(real(path))
            return opened[-1]

        try:
            with mock.patch.dict(sys.modules, fcntl=fake), mock.patch.dict(os.environ, env), \
                    mock.patch.object(sys, 'argv', ['hub.py', *args]), \
                    mock.patch('hub.time', SimpleNamespace(monotonic=lambda: clock[0], sleep=sleep, time=lambda: T)), \
                    mock.patch('hub.storage.History', history), \
                    mock.patch('hub.collect.instagram', return_value=snapshot(reel('a', 10))) as full, \
                    mock.patch('hub.collect.instagram_pulse',
                               return_value={'videos': 1, 'views': 10, 'likes': 1, 'comments': 0}) as pulse:
                code = hub.main()
        finally:
            for db in opened:
                db.db.close()
        return code, full.call_count, pulse.call_count

    def test_full_report_waits_for_the_pulse(self):
        self.assertEqual(self.start(13, '--no-site'), (0, 1, 0))

    def test_pulse_waits_for_the_full_report(self):
        self.assertEqual(self.start(40, '--pulse'), (0, 0, 1))

    def test_a_run_that_never_gets_its_turn_fails(self):
        self.assertEqual(self.start(10_000, '--no-site'), (1, 0, 0))


class FormulaAndHistoryTests(Base):
    def test_engagement_rate_uses_all_four_interactions(self):
        self.db.save(T, snapshot(reel('a', 100, likes=5, comments=1, shares=2, saves=4), reel('b', 300, likes=7, comments=3, shares=2, saves=4), followers=48))
        totals = self.account()['totals']
        self.assertAlmostEqual(totals['like_rate'], 12 / 400)
        self.assertAlmostEqual(totals['engagement_rate'], (12 + 4 + 4 + 8) / 400)
        self.assertAlmostEqual(totals['like_to_audience'], 12 / 48)

    def test_missing_metric_stays_missing_never_zero(self):
        self.db.save(T, snapshot(reel('a', 100, likes=None, comments=None, shares=None, saves=None)))
        totals = self.account()['totals']
        self.assertIsNone(totals['likes'])
        self.assertIsNone(totals['engagement_rate'])
        self.assertIsNone(measure.table(self.db)[0]['skip_rate'])

    def test_first_reading_has_no_growth(self):
        self.db.save(T, snapshot(reel('a', 100)))
        acc = self.account()
        self.assertIsNone(acc['window'])
        self.assertIsNone(acc['periods']['day'])

    def test_window_counts_new_uploads_from_zero_and_ignores_old_discoveries(self):
        self.db.save(T - 43200, snapshot(reel('a', 100, likes=2)))
        self.db.save(T, snapshot(reel('a', 150, likes=4), reel('new', 30, likes=1, age=3), reel('old', 9000, age=900), followers=4100))
        acc = self.account()
        self.assertEqual([u['id'] for u in acc['uploads']], ['new'])
        self.assertEqual(acc['window']['views'], 80)
        self.assertEqual(acc['window']['likes'], 3)
        self.assertEqual(acc['window']['followers'], 10)

    def test_typical_uses_median_not_mean(self):
        self.db.save(T, snapshot(reel('a', 100), reel('b', 200), reel('c', 10000)))
        self.assertEqual(self.account()['typical'], 200)

    def test_best_upload_hour_requires_five_reels(self):
        # 4 reels at 18:00 IST -> not eligible; 5 reels at 20:00 IST -> eligible
        hr18 = datetime(2026, 12, 20, 12, 30, tzinfo=timezone.utc).timestamp()  # 18:00 IST
        hr20 = datetime(2026, 12, 20, 14, 30, tzinfo=timezone.utc).timestamp()  # 20:00 IST
        posts = [reel(f'h18_{i}', 9999, published=hr18) for i in range(4)] + [reel(f'h20_{i}', 500, published=hr20) for i in range(5)]
        self.db.save(T, snapshot(*posts))
        report, _, _ = measure.build(self.db, T)
        self.assertEqual(report['timing']['best_upload_hour']['hour'], 20)
        self.assertEqual(report['timing']['best_upload_hour']['n'], 5)

    def test_audience_hours_and_evidence_strength(self):
        self.assertEqual(measure.evidence(9), 'weak')
        self.assertEqual(measure.evidence(10), 'medium')
        self.assertEqual(measure.evidence(30), 'strong')
        self.assertEqual(measure.audience_evidence(6), 'weak')
        self.assertEqual(measure.audience_evidence(7), 'medium')
        self.assertEqual(measure.audience_evidence(21), 'strong')

    def test_ist_hour_interpolation(self):
        # 2026-12-30 14:30 UTC == 20:00 IST; 15:30 UTC == 21:00 IST
        t0 = datetime(2026, 12, 30, 14, 30, tzinfo=timezone.utc).timestamp()
        self.db.save_pulse(t0, {'views': 1000, 'likes': 10, 'comments': 1, 'videos': 5})
        self.db.save_pulse(t0 + 3600, {'views': 1060, 'likes': 16, 'comments': 2, 'videos': 5})
        hrs = measure.hours(self.db, t0 + 3600)
        self.assertEqual(len(hrs), 1)
        self.assertEqual(hrs[0][:2], ['2026-12-30', 20])
        self.assertEqual(hrs[0][2], 60.0)

    def test_backup_and_restore_verify(self):
        self.db.save(T, snapshot(reel('a', 100, likes=5, shares=2, saves=3)))
        archive = self.db.backup(self.folder / 'backups', '2026-12-30')
        counts = storage.verify(archive, self.db.counts())
        self.assertEqual(counts['posts'], 1)
        self.assertEqual(counts['readings'], 1)
        restored = self.folder / 'restored.sqlite3'
        storage.restore(archive, restored)
        self.assertTrue(restored.exists())
        with self.assertRaises(FileExistsError):
            storage.restore(archive, restored)
