#!/usr/bin/env python3
"""Synthetic scenarios, not archaeological rates or accepted camp facts."""
import copy
import itertools
import json
import unittest
from fractions import Fraction
from dm_allocation import setup_allocation, check_schedule


class AllocationTests(unittest.TestCase):
    def test_every_subset_shares_one_budget_without_grants(self):
        ids = ['fish', 'plants', 'gazelle', 'small_game']
        for n in range(5):
            for subset in itertools.combinations(ids, n):
                result = setup_allocation(ids, {key: 1 for key in subset})
                self.assertEqual(sum(map(Fraction, result['shares'].values())), 1 if n else 0)
                self.assertEqual(result['resource_grants'], {})
                self.assertEqual(result['elapsed_time'], 0)

    def test_adding_an_activity_redistributes_effort(self):
        before = setup_allocation(['fish', 'plants'], {'fish': 3})
        after = setup_allocation(['fish', 'plants'], {'fish': 3, 'plants': 1})
        self.assertEqual(before['shares']['fish'], '1')
        self.assertEqual(after['shares'], {'fish': '3/4', 'plants': '1/4'})

    def test_bare_choose_all_does_not_invent_an_allocation(self):
        result = setup_allocation(['1', '2', '3', '4'])
        self.assertEqual(result['status'], 'allocation_needed')
        self.assertEqual(result['allocated'], 0)

    def test_absolute_overallocation_is_not_silently_normalized(self):
        with self.assertRaises(ValueError):
            setup_allocation(['a','b'], absolute_shares={'a':1,'b':1})
        result=setup_allocation(['a','b'], absolute_shares={'a':0.5,'b':0.25})
        self.assertEqual(result['unassigned'],'1/4')

    def test_invalid_weights(self):
        for value in [-1, float('nan'), float('inf'), True, '2']:
            with self.assertRaises(ValueError): setup_allocation(['a'], {'a': value})
        with self.assertRaises(ValueError): setup_allocation(['a'], {'b': 1})

    def base(self):
        return {'capacity': {'people': 6, 'basket': 1}, 'stock': {'food': 4},
                'horizon': 8, 'proposed': []}

    def task(self, ident, start=0, end=4, people=4, **extra):
        return {'id': ident, 'start': start, 'end': end,
                'uses': {'people': people}, **extra}

    def test_simultaneous_full_plans_overbook_people(self):
        m=self.base();m['proposed']=[self.task('fish'),self.task('hunt')]
        self.assertFalse(check_schedule(m)['feasible'])

    def test_dividing_people_can_work(self):
        m=self.base();m['proposed']=[self.task('fish',people=3),self.task('hunt',people=3)]
        self.assertTrue(check_schedule(m)['feasible'])

    def test_time_releases_capacity(self):
        m=self.base();m['proposed']=[self.task('fish'),self.task('hunt',4,8)]
        r=check_schedule(m);self.assertTrue(r['feasible']);self.assertEqual(r['resource_time']['people'],'32')

    def test_sequence_can_miss_an_opportunity(self):
        m=self.base();m['proposed']=[self.task('fish'),self.task('hunt',4,8,deadline=6)]
        self.assertFalse(check_schedule(m)['feasible'])

    def test_tools_and_existing_commitments_count(self):
        m=self.base();a=self.task('carry',people=1);a['uses']['basket']=1
        b=self.task('gather',people=1);b['uses']['basket']=1
        m['reserved']=[a];m['proposed']=[b]
        self.assertFalse(check_schedule(m)['feasible'])

    def test_consumables_do_not_return_when_time_passes(self):
        m=self.base();m['proposed']=[self.task('a',consumes={'food':3}),self.task('b',4,8,consumes={'food':3})]
        self.assertFalse(check_schedule(m)['feasible'])

    def test_prerequisite_and_minimum_are_enforced_when_declared(self):
        m=self.base();m['proposed']=[self.task('make'),self.task('use',0,4,after=['make'])]
        self.assertFalse(check_schedule(m)['feasible'])
        m['proposed']=[self.task('lift',people=1,minimum={'people':2},minimum_basis='Synthetic fixture, not a universal historical minimum')]
        self.assertFalse(check_schedule(m)['feasible'])

    def test_no_input_mutation_and_no_fake_automatic_success(self):
        m=self.base();m['proposed']=[self.task('fish')];old=copy.deepcopy(m)
        result=check_schedule(m);self.assertEqual(m,old);self.assertNotIn('yield',result)

    def test_duplicate_task_and_zero_duration_are_rejected(self):
        m=self.base();m['proposed']=[self.task('a'),self.task('a')]
        with self.assertRaises(ValueError):check_schedule(m)
        m['proposed']=[self.task('a',0,0)]
        with self.assertRaises(ValueError):check_schedule(m)

    def test_outside_horizon_and_unknown_capacity(self):
        m=self.base();m['proposed']=[self.task('a',0,9)]
        self.assertFalse(check_schedule(m)['feasible'])
        m['proposed']=[self.task('a')];m['proposed'][0]['uses']['canoe']=1
        self.assertFalse(check_schedule(m)['feasible'])


if __name__ == '__main__':
    suite=unittest.defaultTestLoader.loadTestsFromTestCase(AllocationTests)
    result=unittest.TextTestRunner(verbosity=2).run(suite)
    print(json.dumps({'tests_run':result.testsRun,'failures':len(result.failures),
                      'errors':len(result.errors),'setup_subsets_checked':16,
                      'scope':'Synthetic allocation and scheduling only; no human turn played'}))
    raise SystemExit(not result.wasSuccessful())
