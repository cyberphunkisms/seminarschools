import copy
import json
import unittest
from pathlib import Path

from dm_founding_episode import (
    assess,
    parse,
    preview,
    resolve_staffed_input,
)


CONTRACT = json.loads(
    (Path(__file__).resolve().parents[1] / 'data/dominusmundi/founding-episode.json').read_text()
)


class FoundingStaffing(unittest.TestCase):
    def ruling(self, jobs, dawn='C', text='Allocate these hands for the work.'):
        return resolve_staffed_input(
            parse(text), jobs, dawn, 'Read back this requested allocation of willing, capable people.'
        )

    def test_requested_crews_sequence_and_stock_make_a_real_difference(self):
        raw = 'Two fish, then the same two pack. Three go to the marsh. Send scouts at dawn.'
        jobs = [
            {'task': '7', 'workers': [1, 2], 'start_hour': 0},
            {'task': '3', 'workers': [1, 2], 'start_hour': 3},
            {'task': '2', 'workers': [3, 4, 5], 'start_hour': 0},
        ]
        plan = self.ruling(jobs, 'B', raw)
        mid = preview(CONTRACT, plan)
        end = preview(CONTRACT, plan, until_dusk=True)
        self.assertEqual(mid['preview_total_hours'], 3)
        self.assertEqual(mid['player_report']['completed_work'], ['7'])
        self.assertFalse(mid['player_report']['loads_ready'])
        self.assertEqual(end['selection']['inputs'], [raw])
        self.assertEqual(end['selection']['ruling']['addressed_prose'], [raw])
        self.assertEqual(end['allocation']['person_hours_used'], 30)
        self.assertEqual(end['allocation']['unallocated_person_hours'], 18)
        self.assertEqual(end['accounting']['produced'], 28)
        self.assertEqual(preview(CONTRACT, parse('237B'), until_dusk=True)['accounting']['produced'], 26)
        self.assertTrue(end['player_report']['loads_ready'])
        self.assertFalse(end['campaign_effects_committed'])

    def test_lone_packer_commits_the_same_effort_with_later_completion(self):
        plan = self.ruling([{'task': '3', 'workers': [6], 'start_hour': 0}])
        solo = preview(CONTRACT, plan)
        paired = preview(CONTRACT, parse('3C'))
        self.assertEqual(solo['allocation']['person_hours_used'], paired['allocation']['person_hours_used'])
        self.assertEqual((solo['preview_total_hours'], paired['preview_total_hours']), (6, 3))
        self.assertTrue(solo['player_report']['loads_ready'])

    def test_extra_workers_do_not_create_an_extra_kit_or_an_automatic_yield(self):
        jobs = [{'task': '2', 'workers': [1, 2, 3, 4], 'start_hour': 0}]
        docket = assess(CONTRACT, self.ruling(jobs))
        self.assertEqual(docket['status'], 'staffing_referee_review')
        self.assertFalse(docket['effects_committed'])
        self.assertEqual(docket['selection']['staffed_jobs'], jobs)
        missing_kit = copy.deepcopy(CONTRACT)
        missing_kit['world']['gear']['root_kits'] = 0
        jobs[0]['workers'].pop()
        self.assertEqual(assess(missing_kit, self.ruling(jobs))['status'], 'overallocated_or_unavailable')

    def test_cannot_schedule_same_person_at_two_places_or_fish_late(self):
        jobs = [
            {'task': '7', 'workers': [1, 2], 'start_hour': 0},
            {'task': '3', 'workers': [2, 3], 'start_hour': 0},
        ]
        self.assertEqual(assess(CONTRACT, self.ruling(jobs))['status'], 'overallocated_or_unavailable')
        jobs[0]['start_hour'] = 3
        self.assertIn('deadline', assess(CONTRACT, self.ruling(jobs))['reason'])

    def test_named_tradeoff_for_one_seed_gatherer(self):
        plan = self.ruling([{'task': '1', 'workers': [3], 'start_hour': 0}])
        solo = preview(CONTRACT, plan)
        self.assertEqual(solo['allocation']['person_hours_used'], 6)
        self.assertEqual(solo['accounting']['produced'], 4)

    def test_explicit_reserve_does_not_create_work_but_time_still_costs_food(self):
        plan = self.ruling([], 'C', 'Keep all hands free today.')
        result = preview(CONTRACT, plan)
        self.assertEqual(result['preview_total_hours'], 6)
        self.assertEqual(result['allocation']['unallocated_person_hours'], 48)
        self.assertEqual(result['accounting']['produced'], 0)
        self.assertEqual(result['accounting']['eaten'], 24)

    def test_a_staffing_amendment_stays_pending_and_preserves_the_old_plan(self):
        plan = self.ruling([{'task': '1', 'workers': [3], 'start_hour': 0}])
        edited = parse('2', plan)
        self.assertEqual(edited['status'], 'referee_review')
        self.assertEqual(edited['staffed_jobs'], plan['staffed_jobs'])
        self.assertEqual(edited['unresolved_prose'], ['2'])


if __name__ == '__main__':
    unittest.main()
