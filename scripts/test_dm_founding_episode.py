import copy,itertools,json,unittest
from pathlib import Path
from dm_founding_episode import parse,resolve_input,schedule,assess,preview,advance_preview,advance_external,eligible_work,eligible_dawn,journey_food,revise_dawn,food_total
C=json.loads((Path(__file__).resolve().parents[1]/'data/dominusmundi/founding-episode.json').read_text())
class FoundingEpisode(unittest.TestCase):
 def test_partial_both_orders(self):
  a=parse('135',parse('A'));b=parse('A',parse('135'));self.assertEqual((a['work'],a['dawn']),(b['work'],b['dawn']))
 def test_conflict_retains_work(self):
  p=parse('13AB');self.assertEqual(p['status'],'conflict');self.assertEqual(p['work'],['1','3'])
 def test_free_text_survives_later_handle(self):
  p=parse('A',parse('ask the travellers to wait',parse('3')));self.assertEqual(p['status'],'referee_review');self.assertEqual(p['work'],['3']);self.assertEqual(p['dawn'],'A');self.assertEqual(p['unresolved_prose'],['ask the travellers to wait']);self.assertEqual(assess(C,p)['status'],'referee_review')
 def test_referee_resolution_is_explicit(self):
  p=parse('ask the travellers to wait',parse('3A'));r=resolve_input(p,['3'],'A','The travellers decline to delay. The stated departure plan remains.');self.assertEqual(r['status'],'complete');self.assertEqual(r['ruling']['addressed_prose'],p['unresolved_prose']);self.assertEqual(p['status'],'referee_review')
 def test_unexplained_resolution_rejected(self):
  with self.assertRaises(ValueError):resolve_input(parse('custom'),['3'],'C','')
 def test_duplicate_handles_do_not_multiply(self):self.assertEqual(parse('111C')['work'],['1'])
 def test_all_seven_overbook(self):self.assertEqual(assess(C,parse('1234567C'))['status'],'overallocated_or_unavailable')
 def test_all_subsets_conserve_workers_and_hours(self):
  for n in range(8):
   for subset in itertools.combinations('1234567',n):
    need=sum(t['person_hours'] for t in C['tasks'] if t['label'] in subset)
    if need>48:
     with self.assertRaises(ValueError):schedule(C,list(subset))
     continue
    a=schedule(C,list(subset));self.assertEqual(a['person_hours_used'],need)
    for worker in range(1,9):
     slots=sorted((t['start_hour'],t['end_hour']) for t in a['assignments'] if worker in t['workers']);self.assertTrue(all(slots[i][1]<=slots[i+1][0] for i in range(len(slots)-1)))
 def test_half_days_share_pair_when_needed(self):
  a=schedule(C,list('12346'));self.assertEqual(a['person_hours_used'],48);j={x['task']:x for x in a['assignments']};self.assertEqual(j['3']['workers'],j['6']['workers']);self.assertEqual(j['3']['end_hour'],j['6']['start_hour'])
 def test_fishing_deadline_orders_its_work(self):
  a=schedule(C,list('1237'));j=next(x for x in a['assignments'] if x['task']=='7');self.assertEqual(j['end_hour'],3)
 def test_only_half_day_does_not_skip_to_dusk(self):
  p=preview(C,parse('3C'));self.assertEqual(p['preview_total_hours'],3);self.assertEqual(p['after']['daylight_hours'],3);self.assertEqual(p['accounting']['eaten'],0)
 def test_completion_keeps_unfinished_work(self):
  p=preview(C,parse('135A'));self.assertEqual(p['preview_total_hours'],3);self.assertEqual(p['after']['completed_work'],['3']);self.assertEqual({x['task'] for x in p['after']['ongoing_work']},{'1','5'});self.assertTrue(p['after']['gear']['loads_ready'])
 def test_no_premature_output(self):
  p=preview(C,parse('135A'));self.assertEqual(p['accounting']['produced'],0);self.assertFalse(any(b['kind']=='smoked_fish' for b in p['after']['food']['batches']))
 def test_continuation_finishes_once(self):
  p=advance_preview(C,preview(C,parse('135A')));self.assertEqual(p['preview_total_hours'],6);self.assertEqual(p['accounting']['eaten'],24);self.assertEqual(p['accounting']['produced'],10)
  with self.assertRaises(ValueError):advance_preview(C,p)
 def test_through_dusk_matches_explicit_continuation(self):
  a=advance_preview(C,preview(C,parse('135A')));b=preview(C,parse('135A'),until_dusk=True);self.assertEqual(a['after'],b['after'])
 def test_private_information_stays_private(self):
  p=preview(C,parse('134A'));self.assertIsNone(p['player_report']['knowledge']['nearby_refuge']);self.assertEqual(p['player_report']['knowledge']['spring']['current_condition'],'unknown');self.assertNotIn('private_prepared_facts',p['player_report'])
 def test_scout_news_arrives_at_actual_return(self):
  a=advance_preview(C,preview(C,parse('134A')));b=preview(C,parse('135A'),until_dusk=True);self.assertEqual(a['player_report']['knowledge']['nearby_refuge']['received_at_episode_hour'],6);self.assertIsNone(b['player_report']['knowledge']['nearby_refuge'])
 def test_report_age_tracks_clock(self):self.assertEqual(preview(C,parse('3C'))['player_report']['knowledge']['spring']['age_days'],3.125)
 def test_teaching_returns_practice_without_mastery(self):
  p=preview(C,parse('6C'));self.assertEqual(p['after']['practice'],['one supervised gathering session']);self.assertEqual(p['after']['workers'],8);self.assertEqual(p['preview_total_hours'],3)
 def test_smoking_reserves_fish_not_roots(self):
  p=preview(C,parse('35C'));r=[b for b in p['after']['food']['batches'] if b.get('reserved_by')];self.assertEqual(sum(b['portions'] for b in r),12);self.assertTrue(all(b['kind']=='fresh_fish' for b in r));self.assertEqual(p['after']['gear']['fuel_batches'],0)
 def test_no_retroactive_smoking_of_new_catch(self):
  p=preview(C,parse('57C'),until_dusk=True);b=next(b for b in p['after']['food']['batches'] if b['kind']=='smoked_fish');self.assertEqual(b['portions'],12)
 def test_fish_preservation_conserves_food_unit(self):
  p=preview(C,parse('5C'));self.assertEqual(p['accounting']['produced'],0);self.assertEqual(p['accounting']['ending_food'],24)
 def test_fresh_roots_can_cover_outward_journey(self):
  w=copy.deepcopy(C['world']);w['food']['batches']=[{'id':'roots','kind':'prepared_roots','portions':24,'ready_at':0,'usable_through':42}];self.assertEqual(journey_food(w,'A')['shortfall'],0)
 def test_return_trip_has_separate_food_horizon(self):
  w=copy.deepcopy(C['world']);w['food']['batches']=[{'id':'roots','kind':'prepared_roots','portions':4,'ready_at':0,'usable_through':42}];j=journey_food(w,'B');self.assertEqual([x['shortfall'] for x in j['meals']],[0,2])
 def test_travel_forecast_never_spends_food(self):
  w=copy.deepcopy(C['world']);old=copy.deepcopy(w);journey_food(w,'A');self.assertEqual(w,old)
 def test_fishing_releases_workers_before_roots_return(self):
  a=preview(C,parse('7C'));b=preview(C,parse('2C'));self.assertEqual(a['preview_total_hours'],3);self.assertEqual(b['preview_total_hours'],6);self.assertLess(a['allocation']['person_hours_used'],b['allocation']['person_hours_used'])
 def test_roots_and_seed_have_distinct_quantity_and_lifetime(self):
  a=preview(C,parse('1C'));b=preview(C,parse('2C'));aa=next(x for x in a['after']['food']['batches'] if x['id']=='work-1');bb=next(x for x in b['after']['food']['batches'] if x['id']=='work-2');self.assertLess(aa['portions'],bb['portions']);self.assertGreater(aa['usable_through'],bb['usable_through'])
 def test_changed_conditions_change_options(self):
  w=advance_external(C['world'],3);self.assertNotIn('7',eligible_work(C,w));self.assertIn('3',eligible_work(C,w))
 def test_missing_gear_is_not_free(self):
  w=copy.deepcopy(C['world']);w['gear']['fishing_kit']=0;self.assertNotIn('7',eligible_work(C,w))
 def test_roots_cannot_substitute_for_preservable_fish(self):
  w=copy.deepcopy(C['world']);w['food']['batches']=[b for b in w['food']['batches'] if b['kind']!='fresh_fish'];self.assertNotIn('5',eligible_work(C,w))
 def test_other_actors_leave_independently(self):
  w=advance_external(C['world'],18);self.assertFalse(w['travellers']['present']);self.assertEqual(eligible_dawn(C,w),['C'])
 def test_revised_intention_keeps_costs_and_work(self):
  p=preview(C,parse('135A'));r=revise_dawn(p,'C');self.assertEqual(r['after']['food'],p['after']['food']);self.assertEqual(r['after']['gear'],p['after']['gear']);self.assertEqual(r['allocation'],p['allocation']);self.assertEqual(p['after']['dawn_intention'],'A')
 def test_preview_never_adopts_campaign(self):
  old=copy.deepcopy(C);p=preview(C,parse('135A'));self.assertEqual(old,C);self.assertFalse(p['campaign_effects_committed']);self.assertEqual(p['campaign_clock_change'],0);self.assertFalse(p['after']['dawn_executed'])
 def test_running_jobs_cannot_be_double_allocated(self):
  w=preview(C,parse('135A'))['after']
  with self.assertRaises(ValueError):schedule(C,['6'],w)
if __name__=='__main__':unittest.main()
