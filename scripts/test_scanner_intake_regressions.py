import json
import sys
import tempfile
from unittest.mock import patch
import unittest
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from harvest_structured_events import supported_exact_end
import merge_and_finalize as seminars


class ExactEndTests(unittest.TestCase):
    def test_only_explicit_positive_intervals_survive(self):
        start = datetime.fromisoformat("2026-11-30T14:00:00+00:00")
        valid = "2026-11-30T14:15:00Z"
        self.assertEqual(supported_exact_end(valid, start), valid)
        for invalid in (
            "2026-11-30T14:00:00Z", "2026-11-30T09:00:00-05:00",
            "2026-11-30T13:59:00Z", "2026-11-30", "2026-11-30T15:00:00",
            "unverified",
        ):
            with self.subTest(invalid=invalid):
                self.assertIsNone(supported_exact_end(invalid, start))


class ManualIntakePrecisionTests(unittest.TestCase):
    def test_date_only_seeds_do_not_acquire_midnight_or_lose_review_date(self):
        event = {"id": "fixture-date-only", "title": "Writing deadline",
                 "date": "2027-01-31", "end_date": "2027-02-01",
                 "time_precision": "not-applicable",
                 "last_checked_at": "2026-12-05T13:00:00Z", "timezone": ""}
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "manual.json"
            path.write_text(json.dumps({"events": [event]}))
            with patch.object(seminars, "MANUAL_PATH", path):
                actual, = seminars.load_manual()
        for field in ("date", "end_date", "time_precision", "last_checked_at", "timezone"):
            self.assertEqual(actual[field], event[field])

    def test_manual_deadline_keeps_an_explicit_second(self):
        event = {"id": "fixture-contest-window", "title": "Writing deadline",
                 "date": "2027-03-31T23:59:59-07:00",
                 "end_date": "2027-04-01T00:00:01-07:00", "time_precision": "exact"}
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "manual.json"
            path.write_text(json.dumps({"events": [event]}))
            with patch.object(seminars, "MANUAL_PATH", path):
                actual, = seminars.load_manual()
        self.assertEqual(actual["date"], event["date"])
        self.assertEqual(actual["end_date"], event["end_date"])


if __name__ == "__main__":
    unittest.main()
