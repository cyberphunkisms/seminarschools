import sys
import unittest
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from harvest_structured_events import supported_exact_end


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


if __name__ == "__main__":
    unittest.main()
