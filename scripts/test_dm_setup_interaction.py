import itertools,json
from fractions import Fraction
from dm_setup_interaction import respond
from dm_allocation import check_schedule
groups=0;combinations=0
for n in range(1,8):
 for subset in itertools.combinations('1234567',n):
  for letter in 'AB':
   r=respond(''.join(subset)+letter)
   assert r['status']=='setup_complete' and sum(Fraction(v) for v in r['shares'].values())==1
   assert r['resource_grants']=={} and r['elapsed_time']==0 and r['party_letter']==letter
   assert len(r['selected_ids'])==n;combinations+=1
groups+=1
partial=respond('1256');assert partial['status']=='party_needed' and len(partial['shares'])==4
for letter in 'AB':
 r=respond(letter,pending=partial);assert r['status']=='setup_complete' and r['selected_labels']==list('1256') and not r['repeat_methods_question']
 r=respond('1256',pending=respond(letter));assert r['status']=='setup_complete' and r['party_letter']==letter
groups+=1
assert respond('1')['status']=='party_needed'
assert respond('1B')['status']=='setup_complete'
assert respond('1256AB')['status']=='scoped_conflict'
assert respond('1256C')['status']=='invalid_handle'
assert respond('A',pending=respond('1256A'))['status']=='already_answered'
groups+=1
ids=respond('12A')['selected_ids']
for letter in 'AB':
 r=respond('12'+letter,weights={ids[0]:3,ids[1]:1});assert list(r['shares'].values())==['3/4','1/4']
 r=respond('12'+letter,relative_order=[[ids[0]],[ids[1]]]);assert r['status']=='setup_complete' and r['shares']=={} and r['relative_order']
 assert respond('12'+letter,absolute_shares={ids[0]:.7,ids[1]:.7})['status']=='invalid_allocation'
 assert respond('12'+letter,weights={'unselected':1})['status']=='invalid_allocation'
 r=respond('12'+letter,absolute_shares={ids[0]:.25,ids[1]:.25});assert r['allocation']['unassigned']=='1/2'
groups+=1
assert respond('1256A, more time on fish')['status']=='referee_review'
assert respond('We fish first, then gather')['status']=='referee_review'
r=respond('12',relative_order=[[ids[0]],[ids[1]]]);r=respond('B',pending=r);assert r['shares']=={} and r['status']=='setup_complete'
assert respond('12',party_unknown=True,allocation_unknown=True)['status']=='setup_complete'
try:respond('B',pending={'sharing_letter':'A'})
except ValueError:pass
else:raise AssertionError('Retired meaning silently migrated')
groups+=1
# Authored fixtures, never camp facts or archaeological rates. We compare
# concrete reservations, not a universal numeric advantage assigned to A/B.
base={'capacity':{'people':6,'shared-tool':1},'stock':{},'horizon':5}
def task(ident,start,end,people,tool=0,**kw):return dict(id=ident,start=start,end=end,uses={'people':people,'shared-tool':tool},**kw)
def run(tasks):return check_schedule(dict(base,proposed=tasks))
shared_one=run([task('first',0,2,6,1),task('second',2,4,6,1,after=['first'])])
shared_split=run([task('first',0,2,3,1),task('second',0,2,3,1)])
assert shared_one['feasible'] and not shared_split['feasible']
assert any(x.get('resource')=='shared-tool' and x['reason']=='overbooked' for x in shared_split['errors'])
groups+=1
distributed_one=run([task('near',0,2,6,deadline=2),task('walk',2,3,6,after=['near']),task('far',3,5,6,deadline=2,after=['walk'])])
distributed_split=run([task('near',0,2,3,deadline=2),task('far',0,2,3,deadline=2)])
assert not distributed_one['feasible'] and distributed_split['feasible']
assert any(x['reason']=='missed_deadline' for x in distributed_one['errors'])
groups+=1
haul_one=run([task('haul',0,2,6,minimum={'people':4},minimum_basis='Authored fixture: this load needs four hands-pairs; not a historical rate.')])
haul_split=run([task('haul',0,2,3,minimum={'people':4},minimum_basis='Same authored fixture and load.')])
assert haul_one['feasible'] and not haul_split['feasible'];groups+=1
all_full=run([task('method'+str(i),0,1,6) for i in range(7)])
assert not all_full['feasible'] and all_full['peak_use']['people']=='42'
assert run([])['feasible'] and run([])['resource_time']['people']=='0';groups+=1
print(json.dumps({'status':'passed','test_groups':groups,'food_subsets_and_parties':combinations,'causal_rehearsals':['shared tool favors sequence','two short opportunity windows favor split parties','heavy task needs sufficient hands','all-method full-capacity duplication rejected','empty plan consumes nothing'],'scope':'Input progression and reservation feasibility only. Fixture quantities are not current camp facts; no outcome, fun or campaign balance certified.'}))
