#!/usr/bin/env python3
"""Bounded scheduled GOD MODE preview. Pure functions; no campaign or file writes."""
import argparse,copy,json,re
from pathlib import Path
from dm_founding_provisions import (
    apply_dusk_provisions,
    forecast_provisions,
    provision_orders,
    resolve_provisions_input,
)
ROOT=Path(__file__).resolve().parents[1]

def food_total(world):return sum(b['portions'] for b in world['food']['batches'])
def parse(text,previous=None):
 p=copy.deepcopy(previous or {'work':[],'dawn':None,'inputs':[],'unresolved_prose':[]})
 p.setdefault('inputs',[]).append(text);p.setdefault('unresolved_prose',[])
 if p.get('unparsed') and p['unparsed'] not in p['unresolved_prose']:p['unresolved_prose'].append(p.pop('unparsed'))
 if not re.fullmatch(r'[1-9ABCabc\s,+/]*',text):
  p['unresolved_prose'].append(text);p['status']='referee_review';return p
 chars=re.sub(r'[\s,+/]','',text).upper();letters=list(dict.fromkeys(c for c in chars if c.isalpha()))
 if 'staffed_jobs' in p and any(c.isdigit() for c in chars):
  p['unresolved_prose'].append(text);p['status']='referee_review';return p
 p['work']=list(dict.fromkeys(p.get('work',[])+[c for c in chars if c in '1234567']))
 p['provisions']=list(dict.fromkeys(p.get('provisions',[])+[c for c in chars if c in '89']))
 if p.get('provision_ruling') and any(c in '89' for c in chars):
  p['unresolved_prose'].append(text);p['status']='referee_review';return p
 if len(letters)>1 or (letters and p.get('dawn') and letters[0]!=p['dawn']):
  contenders=p.get('conflicting_letters',[])+([p['dawn']] if p.get('dawn') else [])+letters
  p['conflicting_letters']=list(dict.fromkeys(contenders));p['reason']='State which dawn plan replaces the other, or describe a different split.'
 elif letters and not p.get('conflicting_letters'):p['dawn']=letters[0]
 p['missing']=[]
 if not(p.get('work') or p.get('provisions') or p.get('provision_ruling') or 'staffed_jobs' in p):p['missing'].append('work')
 if not p.get('dawn'):p['missing'].append('dawn')
 p['status']='referee_review' if p['unresolved_prose'] else 'conflict' if p.get('conflicting_letters') else 'partial' if p['missing'] else 'complete'
 return p

def resolve_input(selection,work,dawn,reason):
 """Called only after the referee has explicitly adjudicated the retained input."""
 if not reason:raise ValueError('A semantic ruling is required.')
 if dawn not in (None,'A','B','C'):raise ValueError('Use one dawn intention or defer it.')
 if not work or not set(work)<=set('1234567'):raise ValueError('Resolve work to known tasks or a separately modeled open plan.')
 p=copy.deepcopy(selection);p['ruling']={'reason':reason,'addressed_prose':p.get('unresolved_prose',[])[:],'addressed_conflict':p.get('conflicting_letters',[])[:]}
 if 'staffed_jobs' in p:p['ruling']['previous_staffing']=p.pop('staffed_jobs')
 p.update(work=list(dict.fromkeys(work)),dawn=dawn,unresolved_prose=[],conflicting_letters=[],missing=['dawn'] if dawn is None else [],status='partial' if dawn is None else 'complete');return p

def resolve_staffed_input(selection, jobs, dawn, reason):
    """Read back an intentional staffing plan before assessment or preview.

    Each job gives a task handle, the worker slots involved, and a starting
    episode hour. These slots stand for the willing, capable people identified
    by the referee. An empty list explicitly leaves all hands unallocated.
    The reason records the interpretation of the retained player instruction.
    This does not execute the plan or determine consent from a worker ID.
    """
    if not isinstance(reason, str) or not reason.strip():
        raise ValueError('A staffing and interpretation ruling is required.')
    if dawn not in (None, 'A', 'B', 'C'):
        raise ValueError('Use one dawn intention or defer it.')
    if not isinstance(jobs, list):
        raise ValueError('Supply the staffed jobs as a list.')
    for job in jobs:
        if not isinstance(job, dict) or set(job) != {'task', 'workers', 'start_hour'}:
            raise ValueError('Each staffed job needs a task, workers, and start hour.')
        if not isinstance(job['task'], str) or not job['task'] or not isinstance(job['workers'], list):
            raise ValueError('Use a task handle and a list of worker slots.')
    plan = copy.deepcopy(selection)
    plan['ruling'] = {
        'reason': reason,
        'addressed_prose': copy.deepcopy(plan.get('unresolved_prose', [])),
        'addressed_conflict': copy.deepcopy(plan.get('conflicting_letters', [])),
    }
    if 'staffed_jobs' in plan:
        plan['ruling']['previous_staffing'] = copy.deepcopy(plan['staffed_jobs'])
    plan.update(
        work=[job['task'] for job in jobs],
        staffed_jobs=copy.deepcopy(jobs),
        dawn=dawn,
        unresolved_prose=[],
        conflicting_letters=[],
        missing=['dawn'] if dawn is None else [],
        status='partial' if dawn is None else 'complete',
    )
    return plan

def _work_inputs_available(task, world):
    label = task['label']
    if label in world.get('completed_work', []):
        return False
    if any(world['gear'].get(gear, 0) < count for gear, count in task['gear_requirements'].items()):
        return False
    if label == '5':
        return any(
            batch.get('preservable_fish') and batch['portions'] > 0
            and batch['usable_through'] >= world['episode_hour']
            for batch in world['food']['batches']
        )
    if label == '3':
        return not world['gear']['loads_ready']
    required_observation = {'1': 'seed_patch', '2': 'tuber_marsh', '7': 'fish_seen'}.get(label)
    return not required_observation or world['observations'][required_observation]

def eligible_work(contract,world=None):
 w=world or contract['world'];out=[]
 for t in contract['tasks']:
  if w['workers']<t['crew'] or w['daylight_hours']<t['duration_hours']:continue
  if w['episode_hour']+t['duration_hours']>t.get('finish_by_episode_hour',6):continue
  if not _work_inputs_available(t,w):continue
  out.append(t['label'])
 return out

def eligible_dawn(contract,world=None):
 w=world or contract['world'];return ['A','B','C'] if w['travellers']['present'] and w['episode_hour']<w['travellers']['depart_at_episode_hour'] else ['C']

def schedule(contract,work,world=None):
 w=world or contract['world'];tasks={t['label']:t for t in contract['tasks']};now=w['episode_hour']
 if w.get('ongoing_work'):raise ValueError('Retain active commitments; a new overlapping allocation requires a referee schedule.')
 if len(work)!=len(set(work)):raise ValueError('Repeated work needs an explicit additional crew and means.')
 if not set(work)<=set(eligible_work(contract,w)):raise ValueError('A task lacks current time, people, means, stock or access.')
 cost=sum(tasks[k]['person_hours'] for k in work);budget=w['workers']*w['daylight_hours']
 if cost>budget:raise ValueError(f'Work requires {cost} person-hours; only {budget} are available.')
 pairs=[{'workers':[2*i+1,2*i+2],'free_at':now} for i in range(w['workers']//2)];assignments=[]
 for k in sorted(work,key=lambda k:(tasks[k].get('finish_by_episode_hour',6),-tasks[k]['duration_hours'],k)):
  t=tasks[k];pair=min(pairs,key=lambda x:x['free_at']);start=pair['free_at'];end=start+t['duration_hours']
  if end>min(now+w['daylight_hours'],t.get('finish_by_episode_hour',6)):raise ValueError('The available pairs cannot meet the task deadline.')
  pair['free_at']=end;assignments.append({'task':k,'workers':pair['workers'][:],'start_hour':start,'end_hour':end,'completed':False})
 _check_parallel_capacity(assignments,tasks,w)
 return {'person_hours_used':cost,'person_hours_available':budget,'unallocated_person_hours':budget-cost,'assignments':assignments}

class UnmodeledStaffing(ValueError):
    """A proposed plan needs a prepared referee finding."""

def _check_parallel_capacity(assignments, tasks, world):
    boundaries = {job[key] for job in assignments for key in ('start_hour', 'end_hour')}
    for hour in sorted(boundaries)[:-1]:
        active = [job for job in assignments if job['start_hour'] <= hour < job['end_hour']]
        workers = [worker for job in active for worker in job['workers']]
        if len(workers) != len(set(workers)):
            raise ValueError('The same person is committed to overlapping jobs.')
        for gear, stock in world['gear'].items():
            requested = sum(tasks[job['task']]['gear_requirements'].get(gear, 0) for job in active)
            if requested > stock:
                raise ValueError('Overlapping work duplicates ' + gear)

def schedule_staffed(contract, jobs):
    """Cost an opening plan with explicit crews and timing.

    Each changed crew uses a prepared profile with the same means as the
    listed job. Reach, equipment and staffing limits remain in force. An
    unmodeled variation stays pending for the referee without inferred yields.
    """
    world = contract['world']
    if world['episode_hour'] != 0 or world.get('ongoing_work'):
        raise UnmodeledStaffing('Retain ongoing commitments and review a new allocation for this interval.')
    tasks = {task['label']: task for task in contract['tasks']}
    profiles = contract.get('staffing_profiles', {})
    assignments = []
    used_tasks = set()
    for job in jobs:
        label = job['task']
        if label not in tasks or label in used_tasks:
            raise UnmodeledStaffing('New or repeated work needs its own task scope, costs and result.')
        task = tasks[label]
        used_tasks.add(label)

        workers = job['workers']
        if (
            not workers
            or any(type(worker) is not int or not 1 <= worker <= world['workers'] for worker in workers)
            or len(workers) != len(set(workers))
        ):
            raise ValueError('Each job needs distinct worker slots from the available hands.')
        start = job['start_hour']
        if type(start) is not int or start < world['episode_hour']:
            raise ValueError('Start a job at a whole hour within this interval.')
        if not _work_inputs_available(task, world):
            raise ValueError('This job lacks current means, stock or access.')

        duration = task['duration_hours']
        profile = None
        if len(workers) != task['crew']:
            profile = profiles.get(label, {}).get(str(len(workers)))
            if not profile:
                raise UnmodeledStaffing(
                    f'Job {label} with {len(workers)} people needs a ruling on means, timing and result.'
                )
            duration = profile['duration_hours']
        end = start + duration
        if end > min(world['episode_hour'] + world['daylight_hours'], task.get('finish_by_episode_hour', 6)):
            raise ValueError(f'Job {label} misses its deadline with that crew and starting time.')
        assignment = {
            'task': label,
            'workers': workers[:],
            'start_hour': start,
            'end_hour': end,
            'completed': False,
        }
        if profile:
            assignment['staffing_basis'] = profile['rationale']
            if 'output_portions' in profile:
                assignment['output_portions'] = profile['output_portions']
        assignments.append(assignment)

    _check_parallel_capacity(assignments, tasks, world)
    cost = sum(len(job['workers']) * (job['end_hour'] - job['start_hour']) for job in assignments)
    budget = world['workers'] * world['daylight_hours']
    return {
        'person_hours_used': cost,
        'person_hours_available': budget,
        'unallocated_person_hours': budget - cost,
        'assignments': assignments,
    }

def assess(contract,selection):
 daylight_ready = selection.get('status') == 'complete' or (
  selection.get('status') == 'partial' and selection.get('missing') == ['dawn']
 )
 if not daylight_ready or selection.get('unresolved_prose') or selection.get('conflicting_letters'):
  return {'status':selection.get('status','partial'),'selection':copy.deepcopy(selection),'effects_committed':False}
 try:provision_orders(contract,selection)
 except ValueError as e:return {'status':'provisions_referee_review','reason':str(e),'selection':copy.deepcopy(selection),'effects_committed':False}
 if selection.get('dawn') is not None and selection['dawn'] not in eligible_dawn(contract):
  return {'status':'unavailable','selection':copy.deepcopy(selection),'effects_committed':False}
 try:
  if 'staffed_jobs' in selection:
   if not selection.get('ruling', {}).get('reason') or selection['work']!=[job['task'] for job in selection['staffed_jobs']]:
    raise UnmodeledStaffing('Retain and interpret the staffing plan before preview.')
   a=schedule_staffed(contract,selection['staffed_jobs'])
  else:
   a=schedule(contract,selection['work'])
 except UnmodeledStaffing as e:return {'status':'staffing_referee_review','reason':str(e),'selection':copy.deepcopy(selection),'effects_committed':False}
 except ValueError as e:return {'status':'overallocated_or_unavailable','reason':str(e),'selection':copy.deepcopy(selection),'effects_committed':False}
 return {'status':'ready_preview','selection':copy.deepcopy(selection),'allocation':a,'effects_committed':False}

def advance_external(world,hours):
 if hours<0:raise ValueError('Time cannot reverse.')
 w=copy.deepcopy(world);w['episode_hour']+=hours;w['daylight_hours']=max(0,w['daylight_hours']-hours)
 s=w['knowledge']['spring'];s['age_days']=(w['episode_hour']-s.get('observed_at_episode_hour',-72))/24
 if w['knowledge']['nearby_refuge']:w['knowledge']['nearby_refuge']['observation_age_hours']=w['episode_hour']-w['knowledge']['nearby_refuge']['received_at_episode_hour']
 if w['episode_hour']>=w['travellers']['depart_at_episode_hour']:w['travellers']['present']=False;w['travellers']['departure_reason']='Their own planned return to their families.'
 return w

def journey_food(world, letter, alternatives=None):
    """Legacy journey-only check. Readiness uses the combined ledger below."""
    return forecast_provisions(
        world['food']['batches'], world['episode_hour'], letter, alternatives,
        include_home=False,
    )


def _disclosed_readiness(world, requirement):
    """A prepared unknown can be resolved only by observed evidence in play."""
    state = requirement['status']
    path = requirement.get('evidence_path')
    if state != 'unknown' or not path or 'evidence_value' not in requirement:
        return state
    evidence = world['knowledge']
    for key in path:
        if not isinstance(evidence, dict) or key not in evidence:
            return state
        evidence = evidence[key]
    target = requirement['evidence_value']
    return 'met' if type(evidence) is type(target) and evidence == target else state


def _forecast_dawn(result, accept_risks=()):
    world = result['after']
    letter = world['dawn_intention']
    if letter is None:
        return {
            'status': 'pending', 'letter': None, 'blockers': [],
            'requirements': [], 'food': {'status': 'pending', 'shortfall': None,
                                        'meals': [], 'effects_reserved': False,
                                        'includes_home': True},
        }
    alternatives = result['dawn_alternatives']
    plan = alternatives[letter]
    food = forecast_provisions(world['food']['batches'], world['episode_hour'], letter, alternatives)
    blockers = []
    if letter in ('A', 'B') and (
        not world['travellers']['present']
        or world['episode_hour'] >= world['travellers']['depart_at_episode_hour']
    ):
        blockers.append({'id': 'guides_gone', 'reason': 'The travellers have already left.'})
    if (plan.get('preparation_task') or letter == 'A') and not world['gear']['loads_ready']:
        blockers.append({'id': 'loads_unpacked', 'reason': 'The households’ loads are not packed.'})
    if food['shortfall']:
        blockers.append({'id': 'provisions_short', 'reason': 'The common food cannot cover every planned meal for both those travelling and those at home.'})
    requirements = []
    waivable = set()
    for rule in plan.get('readiness', []):
        state = _disclosed_readiness(world, rule)
        fallback = rule.get('fallback')
        accepts_risk = (
            state == 'unknown' and rule.get('risk_can_be_accepted') is True
            and isinstance(fallback, str) and bool(fallback.strip())
        )
        if accepts_risk:
            waivable.add(rule['id'])
        if accepts_risk and rule['id'] in accept_risks:
            state = 'risk_accepted'
        description = {'id': rule['id'], 'status': state, 'observation': rule['observation']}
        if accepts_risk:
            description['fallback'] = fallback
        requirements.append(description)
        if state not in ('met', 'risk_accepted'):
            blockers.append({'id': rule['id'], 'reason': rule['observation']})
    if set(accept_risks) - waivable:
        blockers.append({'id': 'risk_not_waivable', 'reason': 'An unresolved prerequisite needs evidence or agreement, or the stated risk does not belong to this plan.'})
    return {'status': 'blocked' if blockers else 'provisional', 'letter': letter,
            'blockers': blockers, 'requirements': requirements, 'food': food}


def _report(result):
    world = result['after']
    review = result.get('dawn_review', {})
    forecast = _forecast_dawn(result, review.get('accepted_risks', ()))
    if review.get('status') == 'dawn_confirmed' and forecast['status'] == 'provisional':
        forecast['status'] = 'confirmed'
    world['dawn_food_status'] = copy.deepcopy(forecast['food'])
    result['player_report'] = {
        'food': copy.deepcopy(world['food']),
        'loads_ready': world['gear']['loads_ready'],
        'practice': world['practice'][:],
        'knowledge': copy.deepcopy(world['knowledge']),
        'dawn_intention': world['dawn_intention'],
        'dawn_food_status': copy.deepcopy(forecast['food']),
        'dawn_plan_status': copy.deepcopy(forecast),
        'road_offer_status': copy.deepcopy(result.get('road_offer_status')),
        'travellers_present': world['travellers']['present'],
        'completed_work': world['completed_work'][:],
        'ongoing_work': copy.deepcopy(world['ongoing_work']),
    }
    if 'observed_camp_actions' in world:
        result['player_report']['observed_camp_actions'] = copy.deepcopy(world['observed_camp_actions'])
    if review:
        result['player_report']['dawn_review'] = copy.deepcopy(review)
    if world['episode_hour'] == world['food']['account_at_episode_hour']:
        result['next_intervention'] = 'Dawn confirmation recorded. This preview still ends at dusk.' if review.get('status') == 'dawn_confirmed' else 'Read the dusk findings before settling the dawn intention and any road gift.'
    else:
        result['next_intervention'] = 'Some work has finished. Other scheduled work continues only when the preview resumes.'
    return result


def _balance_food(result):
    accounting = result['accounting']
    accounting['ending_food'] = food_total(result['after'])
    assert accounting['ending_food'] == (
        accounting['initial_food'] + accounting['produced'] - accounting['eaten']
        - accounting['expired'] - accounting.get('given', 0)
    )

def advance_preview(contract,result):
 if result.get('status')!='preview_resolved':raise ValueError('Only a resolved preview can continue.')
 r=copy.deepcopy(result);w=r['after'];now=w['episode_hour']
 if now>=6:raise ValueError('The bounded daylight preview has ended; prepare the next scene before advancing.')
 jobs=r['allocation']['assignments'];target=min([a['end_hour'] for a in jobs if not a['completed']]+[6]);w=advance_external(w,target-now);r['after']=w
 for a in jobs:
  if a['completed'] or a['end_hour']!=target:continue
  k=a['task'];a['completed']=True;w['completed_work'].append(k)
  if k=='5':
   recipe=w['private_prepared_facts']['smoking'];kept=0
   for b in w['food']['batches']:
    if b.get('reserved_by')=='5':kept+=b['portions'];b['portions']=0
   w['food']['batches'].append({'id':'smoked-fish','kind':'smoked_fish','portions':kept,'ready_at':target,'usable_through':target+recipe['keep_hours'],'preservable_fish':False})
   r['events'].append({'cause':'5','at_hour':target,'kind':'preservation','retained_portions':kept,'new_food_created':0})
  delta=w['private_prepared_facts']['day_outputs'].get(k)
  if delta:
   if 'output_portions' in a:delta={**delta,'portions':a['output_portions']}
   w['food']['batches'].append({'id':'work-'+k,'kind':delta['kind'],'portions':delta['portions'],'ready_at':target,'usable_through':target+delta['keep_hours'],'preservable_fish':delta['kind']=='fresh_fish'})
   r['accounting']['produced']+=delta['portions'];r['events'].append({'cause':k,'at_hour':target,'kind':'food_work','output':copy.deepcopy(delta),'status':'authored local result'})
  if k=='3':w['gear']['loads_ready']=True;r['events'].append({'cause':k,'at_hour':target,'kind':'preparation'})
  if k=='6':w['practice'].append('one supervised gathering session');r['events'].append({'cause':k,'at_hour':target,'kind':'learning','mastery_granted':False,'workers_added':0})
  if k=='4':
   w['knowledge']['nearby_refuge']={'report':w['private_prepared_facts']['nearby_refuge'],'source':'returning scouts','received_at_episode_hour':target,'observation_age_hours':0}
   r['events'].append({'cause':k,'at_hour':target,'kind':'received_report'})
 if target==w['food']['account_at_episode_hour'] and not w['food']['accounting_applied']:
  need=w['food']['consumption_per_day']
  for b in sorted(w['food']['batches'],key=lambda x:x['usable_through']):
   if b.get('reserved_by') or b['ready_at']>target or b['usable_through']<target:continue
   eaten=min(need,b['portions']);b['portions']-=eaten;need-=eaten;r['accounting']['eaten']+=eaten
  r['accounting']['unmet_food']=need;w['food']['accounting_applied']=True
  apply_dusk_provisions(contract,r,handles={'8'})
  for handle, _offer, quantity, kind in provision_orders(contract,r['selection'])[0]:
   if handle=='9':
    r['road_offer_status']={'status':'pending','portions':quantity,'food_kind':kind}
    r['events'].append({'kind':'offer_deferred','cause':'9','at_hour':target,'portions_transferred':0,
                        'reason':'Settle the road gift after the dusk report and dawn decision.'})
  r['dawn_review']={'status':'dusk_review','reasons':[]}
 for b in w['food']['batches']:
  if b['usable_through']<=target and not b.get('reserved_by'):
   r['accounting']['expired']+=b['portions'];b['portions']=0
 w['food']['batches']=[b for b in w['food']['batches'] if b['portions']>0]
 w['ongoing_work']=[copy.deepcopy(a) for a in jobs if not a['completed']]
 r['preview_elapsed_hours']=target-now;r['preview_total_hours']=target
 _balance_food(r)
 return _report(r)

def preview(contract,selection,until_dusk=False):
 check=assess(contract,selection)
 if check['status']!='ready_preview':return check
 w=copy.deepcopy(contract['world']);events=[]
 if '5' in selection['work']:
  recipe=w['private_prepared_facts']['smoking'];remaining=recipe['fresh_processed'];reserved=[]
  for b in w['food']['batches']:
   if b.get('preservable_fish') and remaining>0:
    n=min(b['portions'],remaining);b['portions']-=n;remaining-=n;part=copy.deepcopy(b);part.update(id=b['id']+'-smoking',portions=n,reserved_by='5');reserved.append(part)
  w['food']['batches'].extend(reserved);w['gear']['fuel_batches']-=recipe['fuel_used'];events.append({'cause':'5','at_hour':0,'kind':'reservation','fuel_used':recipe['fuel_used'],'fish_reserved':recipe['fresh_processed']-remaining})
 w['dawn_intention']=selection['dawn'];w['dawn_executed']=False;w['ongoing_work']=copy.deepcopy(check['allocation']['assignments'])
 r={'status':'preview_resolved','mode':'god_mode','campaign_effects_committed':False,'campaign_clock_change':0,'before':copy.deepcopy(contract['world']),'after':w,'selection':copy.deepcopy(selection),'allocation':check['allocation'],'events':events,'accounting':{'initial_food':food_total(contract['world']),'produced':0,'eaten':0,'expired':0,'unmet_food':0,'ending_food':food_total(w)},'dawn_alternatives':copy.deepcopy(contract['dawn']['alternatives'])}
 r=advance_preview(contract,r)
 if until_dusk:
  while r['after']['episode_hour']<6:r=advance_preview(contract,r)
 return r

def revise_dawn(result,letter):
    """Change a provisional intention, preserving all events already executed."""
    if letter not in (None, 'A', 'B', 'C'):
        raise ValueError('Unknown dawn plan.')
    revised = copy.deepcopy(result)
    world = revised['after']
    world['dawn_intention'] = letter
    selection = revised['selection']
    selection.update(dawn=letter, missing=['dawn'] if letter is None else [],
                     status='partial' if letter is None else 'complete')
    if world['episode_hour'] == world['food']['account_at_episode_hour']:
        revised['dawn_review'] = {'status': 'dusk_review', 'reasons': []}
    revised['events'].append({'kind':'revised_intention', 'at_hour': world['episode_hour'],
                              'to': letter, 'time_cost': 0})
    return _report(revised)


def confirm_dawn(contract, result, letter=None, *, road_offer=None, accept_risks=()):
    """Settle the dusk decision after reviewing its report. No departure runs."""
    if result.get('status') != 'preview_resolved':
        raise ValueError('Run the first interval before confirming dawn.')
    old_world = result['after']
    if old_world['episode_hour'] != old_world['food']['account_at_episode_hour']:
        raise ValueError('Read the dusk report before confirming dawn.')
    if result.get('dawn_alternatives') != contract['dawn']['alternatives']:
        raise ValueError('The dawn decision belongs to another prepared interval.')
    if road_offer not in (None, 'confirm', 'decline'):
        raise ValueError('Explain whether to confirm or decline the road gift.')
    if isinstance(accept_risks, str):
        raise ValueError('Pass the explicitly accepted risk identifiers as a list.')
    risks = tuple(dict.fromkeys(accept_risks))
    intention = old_world['dawn_intention'] if letter is None else letter
    if intention not in (None, 'A', 'B', 'C'):
        raise ValueError('Unknown dawn plan.')
    existing_review = result.get('dawn_review', {})
    if existing_review.get('status') == 'dawn_confirmed' and intention == old_world['dawn_intention']:
        if road_offer is not None or risks:
            raise ValueError('Revise the recorded intention before changing its decisions.')
        return copy.deepcopy(result)
    reviewed = revise_dawn(result, intention) if intention != old_world['dawn_intention'] else copy.deepcopy(result)
    world = reviewed['after']
    forecast = _forecast_dawn(reviewed, risks)
    reasons = [blocker['reason'] for blocker in forecast['blockers']]
    if intention is None:
        reasons.append('Choose one dawn plan, or leave it pending.')
    pending_road = reviewed.get('road_offer_status', {}).get('status') == 'pending'
    if pending_road and road_offer is None:
        reasons.append('Confirm or decline the proposed road gift.')
    if road_offer is not None and not pending_road:
        raise ValueError('There is no pending road gift to decide.')
    if reasons:
        reviewed['dawn_review'] = {'status': 'dusk_review', 'reasons': reasons}
        return _report(reviewed)

    if pending_road and road_offer == 'confirm':
        outcome = apply_dusk_provisions(contract, reviewed, handles={'9'})['9']
        if outcome['status'] == 'blocked':
            reviewed['road_offer_status']['last_attempt'] = outcome
            reviewed['dawn_review'] = {'status': 'dusk_review', 'reasons': [outcome['reason']]}
            return _report(reviewed)
        reviewed['road_offer_status'] = outcome
    elif pending_road:
        reviewed['road_offer_status'] = {'status': 'declined'}
        reviewed['events'].append({'kind': 'offer_declined', 'cause': '9',
                                   'at_hour': world['episode_hour'], 'portions_transferred': 0})
    reviewed['dawn_review'] = {'status': 'dawn_confirmed', 'letter': intention,
                               'accepted_risks': list(risks), 'reasons': []}
    reviewed['events'].append({'kind': 'dawn_confirmed', 'at_hour': world['episode_hour'],
                               'letter': intention, 'departure_executed': False})
    _balance_food(reviewed)
    return _report(reviewed)

def main():
 p=argparse.ArgumentParser();p.add_argument('--input',required=True);p.add_argument('--simulate',action='store_true');p.add_argument('--until-dusk',action='store_true')
 p.add_argument('--staffing-ruling',type=Path,help='Read a referee-interpreted staffing plan with jobs, dawn and reason.')
 p.add_argument('--confirm-dawn',choices=('A','B','C'),help='Confirm a plan after the dusk findings within the bounded preview.')
 p.add_argument('--road-offer',choices=('confirm','decline'))
 p.add_argument('--accept-risk',action='append',default=[])
 a=p.parse_args()
 c=json.loads((ROOT/'data/dominusmundi/founding-episode.json').read_text());s=parse(a.input)
 if a.staffing_ruling:
  ruling=json.loads(a.staffing_ruling.read_text())
  s=resolve_staffed_input(s,ruling['jobs'],ruling['dawn'],ruling['reason'])
 if a.road_offer and not a.confirm_dawn:
  p.error('--road-offer requires --confirm-dawn')
 result=preview(c,s,until_dusk=a.until_dusk or bool(a.confirm_dawn)) if a.simulate or a.confirm_dawn else assess(c,s)
 if a.confirm_dawn:
  result=confirm_dawn(c,result,a.confirm_dawn,road_offer=a.road_offer,accept_risks=a.accept_risk)
 print(json.dumps(result,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
