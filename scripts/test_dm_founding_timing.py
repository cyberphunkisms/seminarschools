"""Dusk boundaries and full provisioning regression probes."""
import copy
import json
from pathlib import Path
import unittest

from dm_founding_episode import (
    advance_preview, confirm_dawn, journey_food, parse, preview,
    resolve_staffed_input, revise_dawn,
)


SOURCE = Path(__file__).resolve().parents[1] / 'data/dominusmundi/founding-episode.json'


class FoundingTiming(unittest.TestCase):
    def setUp(self):
        self.contract = json.loads(SOURCE.read_text())
        # Other branch requirements are exercised deliberately in tests below.
        for route in self.contract['dawn']['alternatives'].values():
            route.pop('readiness', None)

    def dusk(self, reply):
        return preview(self.contract, parse(reply), until_dusk=True)

    def test_local_scouting_runs_without_a_dawn_letter(self):
        state = self.dusk('4')
        self.assertEqual(state['status'], 'preview_resolved')
        self.assertIsNone(state['after']['dawn_intention'])
        self.assertEqual(state['player_report']['dawn_plan_status']['status'], 'pending')
        self.assertEqual(state['player_report']['knowledge']['nearby_refuge']['received_at_episode_hour'], 6)
        self.assertEqual(state['accounting']['eaten'], 24)
        self.assertFalse(state['campaign_effects_committed'])

    def test_explicit_staffing_can_keep_dawn_pending_and_later_retain_a_letter(self):
        stated = resolve_staffed_input(
            parse('One person packs; keep the others free.'), [{'task':'3','workers':[1],'start_hour':0}],
            None, 'One worker packs, with dawn left pending.',
        )
        state = preview(self.contract, stated, until_dusk=True)
        self.assertIsNone(state['after']['dawn_intention'])
        self.assertTrue(state['after']['gear']['loads_ready'])
        answered = parse('B', stated)
        self.assertEqual(answered['dawn'], 'B')
        self.assertEqual(answered['work'], ['3'])

    def test_unpacking_blocks_departure_confirmation_but_not_scout_work(self):
        pending = self.dusk('4A')
        self.assertIsNotNone(pending['player_report']['knowledge']['nearby_refuge'])
        self.assertIn('loads_unpacked', {row['id'] for row in pending['player_report']['dawn_plan_status']['blockers']})
        reviewed = confirm_dawn(self.contract, pending)
        self.assertEqual(reviewed['dawn_review']['status'], 'dusk_review')
        self.assertFalse(reviewed['after']['dawn_executed'])

    def test_report_precedes_pending_road_gift_and_no_default_takes_it(self):
        dusk = self.dusk('469C')
        self.assertEqual(dusk['accounting']['ending_food'], 26)
        self.assertEqual(dusk['road_offer_status']['status'], 'pending')
        self.assertFalse(dusk['after']['travellers']['hospitality_memory'])
        kinds = [event['kind'] for event in dusk['events']]
        self.assertLess(kinds.index('received_report'), kinds.index('offer_deferred'))
        check = confirm_dawn(self.contract, dusk)
        self.assertEqual(check['dawn_review']['status'], 'dusk_review')
        self.assertEqual(check['accounting']['ending_food'], 26)
        self.assertIn('Confirm or decline', ' '.join(check['dawn_review']['reasons']))

    def test_blocked_road_offer_keeps_the_other_decision_open(self):
        dusk = self.dusk('469C')
        blocked = confirm_dawn(self.contract, dusk, 'B', road_offer='confirm')
        self.assertEqual(blocked['dawn_review']['status'], 'dusk_review')
        self.assertEqual(blocked['road_offer_status']['status'], 'pending')
        self.assertEqual(blocked['road_offer_status']['last_attempt']['status'], 'blocked')
        self.assertEqual(blocked['accounting']['ending_food'], 26)
        ready = confirm_dawn(self.contract, blocked, 'B', road_offer='decline')
        self.assertEqual(ready['dawn_review']['status'], 'dawn_confirmed')
        self.assertEqual(ready['road_offer_status']['status'], 'declined')
        self.assertFalse(ready['after']['dawn_executed'])
        self.assertEqual(ready['campaign_clock_change'], 0)
        self.assertEqual(ready['after']['episode_hour'], 6)
        with self.assertRaises(ValueError):
            advance_preview(self.contract, ready)

    def test_already_executed_gift_survives_revision_and_combined_shortfall_is_visible(self):
        given = confirm_dawn(self.contract, self.dusk('469C'), road_offer='confirm')
        self.assertEqual(given['dawn_review']['status'], 'dawn_confirmed')
        self.assertEqual(given['road_offer_status']['status'], 'given')
        self.assertEqual(given['accounting']['ending_food'], 24)
        amended = revise_dawn(given, 'B')
        self.assertEqual(amended['accounting']['given'], 2)
        self.assertEqual(amended['player_report']['dawn_food_status']['shortfall'], 2)
        self.assertEqual(journey_food(amended['after'], 'B')['shortfall'], 0)
        self.assertEqual(confirm_dawn(self.contract, amended)['dawn_review']['status'], 'dusk_review')

    def test_prepared_meal_times_and_party_differences_reach_the_forecast(self):
        self.contract['dawn']['alternatives']['A']['meal_needs'] = [
            {'hour':26,'portions':24,'party':'moving'},
        ]
        self.contract['dawn']['alternatives']['B']['meal_needs'] = [
            {'hour':24,'portions':2,'party':'scouts'},
            {'hour':30,'portions':22,'party':'home'},
            {'hour':48,'portions':2,'party':'scouts'},
        ]
        a = self.dusk('13A')['player_report']['dawn_food_status']['meals']
        b = self.dusk('1B')['player_report']['dawn_food_status']['meals']
        self.assertEqual([(r['needed_by_episode_hour'],r['party']) for r in a], [(26,'moving')])
        self.assertEqual([(r['needed_by_episode_hour'],r['party']) for r in b], [(24,'scouts'),(30,'home'),(48,'scouts')])

    def test_disclosed_evidence_can_resolve_a_prepared_unknown(self):
        self.contract['dawn']['alternatives']['B']['readiness'] = [
            {'id':'scouts_have_reported','status':'unknown','observation':'The local party has not reported.',
             'evidence_path':['nearby_refuge','received_at_episode_hour'],'evidence_value':6},
        ]
        self.assertEqual(confirm_dawn(self.contract, self.dusk('1B'))['dawn_review']['status'], 'dusk_review')
        self.assertEqual(confirm_dawn(self.contract, self.dusk('14B'))['dawn_review']['status'], 'dawn_confirmed')

    def test_risk_acceptance_does_not_supply_missing_consent(self):
        self.contract['dawn']['alternatives']['B']['readiness'] = [
            {'id':'access','status':'unknown','observation':'They have not granted access.'},
            {'id':'visibility','status':'unknown','observation':'Visibility on the path is in doubt.',
             'risk_can_be_accepted':True,'fallback':'The scouts can return to the camp if it worsens.'},
        ]
        blocked = confirm_dawn(self.contract, self.dusk('1B'), accept_risks=['access','visibility'])
        self.assertEqual(blocked['dawn_review']['status'], 'dusk_review')
        self.assertTrue(any('granted access' in reason for reason in blocked['dawn_review']['reasons']))
        self.contract['dawn']['alternatives']['B']['readiness'].pop(0)
        ready = confirm_dawn(self.contract, self.dusk('1B'), accept_risks=['visibility'])
        self.assertEqual(ready['dawn_review']['status'], 'dawn_confirmed')
        self.assertEqual(ready['dawn_review']['accepted_risks'], ['visibility'])


if __name__ == '__main__':
    unittest.main()
