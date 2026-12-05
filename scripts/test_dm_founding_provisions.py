import json
import unittest
from pathlib import Path

from dm_founding_episode import assess, confirm_dawn, parse, preview, resolve_staffed_input, revise_dawn
from dm_founding_provisions import resolve_provisions_input


CONTRACT = json.loads((Path(__file__).resolve().parents[1] / 'data/dominusmundi/founding-episode.json').read_text())


class FoundingProvisions(unittest.TestCase):
    def run_plan(self, text):
        return preview(CONTRACT, parse(text), until_dusk=True)

    def test_meal_spends_stock_and_records_witnessed_ritual(self):
        baseline = self.run_plan('1C')
        guests = self.run_plan('18C')
        self.assertEqual(guests['accounting']['ending_food'], baseline['accounting']['ending_food'] - 2)
        self.assertEqual(guests['accounting']['given'], 2)
        memory, = guests['after']['travellers']['hospitality_memory']
        self.assertEqual(memory['kind'], 'evening_meal')
        self.assertIn('names the dead', memory['witnessed_practice'])
        self.assertFalse(guests['campaign_effects_committed'])
        self.assertEqual(CONTRACT['world']['travellers']['hospitality_memory'], [])

    def test_road_offer_requires_surplus_and_spends_only_usable_food(self):
        refused = confirm_dawn(CONTRACT, self.run_plan('9C'), road_offer='confirm')
        self.assertEqual(refused['accounting']['ending_food'], 24)
        self.assertEqual(refused['events'][-1]['kind'], 'offer_pending')
        self.assertEqual(refused['after']['travellers']['hospitality_memory'], [])
        accepted = confirm_dawn(CONTRACT, self.run_plan('19C'), road_offer='confirm')
        self.assertEqual(accepted['accounting']['given'], 2)
        gift, = accepted['after']['travellers']['hospitality_memory']
        self.assertEqual(gift['kind'], 'travellers_road_food')
        self.assertTrue(all(batch['kind'] != 'fresh_fish' for batch in gift['shares']))

    def test_two_provision_numbers_share_one_resource_and_preserve_dawn_tradeoff(self):
        marginal = confirm_dawn(CONTRACT, self.run_plan('89C'), road_offer='confirm')
        self.assertEqual(marginal['accounting']['given'], 2)
        self.assertEqual(marginal['events'][-1]['cause'], '9')
        self.assertEqual(marginal['events'][-1]['portions_transferred'], 0)
        surplus = confirm_dawn(CONTRACT, self.run_plan('189B'), road_offer='confirm')
        self.assertEqual(surplus['accounting']['given'], 4)
        self.assertEqual(surplus['after']['travellers']['hospitality_memory'][1]['cause'], '9')
        self.assertEqual(revise_dawn(surplus, 'C')['accounting']['given'], 4)
        self.assertEqual(assess(CONTRACT, parse('123456789C'))['status'], 'overallocated_or_unavailable')

    def test_player_can_state_exact_offer_and_protect_named_food(self):
        raw = 'Let everyone rest. Serve one portion of roots, keep our seed, and stay here at dawn.'
        work = resolve_staffed_input(parse(raw), [], 'C', 'The player is using no prepared workers and wishes to stay.')
        plan = resolve_provisions_input(work, {'8': {'portions': 1, 'food_kind': 'prepared_roots'}}, 'One roots portion from common food; retain the standing protections.', keep={'dry_seed': 12})
        resolved = preview(CONTRACT, plan, until_dusk=True)
        self.assertEqual(resolved['selection']['inputs'], [raw])
        self.assertEqual(resolved['accounting']['given'], 1)
        gift, = resolved['after']['travellers']['hospitality_memory']
        self.assertEqual(gift['shares'][0]['kind'], 'prepared_roots')
        self.assertEqual(sum(b['portions'] for b in resolved['after']['food']['batches'] if b['kind'] == 'dry_seed'), 12)

    def test_new_or_conflicting_intentions_are_retained_and_need_ruling(self):
        initial = parse('18')
        resumed = parse('B', initial)
        self.assertEqual((resumed['work'], resumed['provisions'], resumed['dawn']), (['1'], ['8'], 'B'))
        self.assertEqual(assess(CONTRACT, parse('AC', resumed))['status'], 'conflict')
        self.assertEqual(assess(CONTRACT, parse('Give them the reserve.', resumed))['status'], 'referee_review')
        too_much = resolve_provisions_input(resumed, {'8': 3}, 'Proposed a third portion beyond the known agreement.')
        self.assertEqual(assess(CONTRACT, too_much)['status'], 'provisions_referee_review')


if __name__ == '__main__':
    unittest.main()
