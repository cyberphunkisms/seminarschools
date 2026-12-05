#!/usr/bin/env python3
"""Emit the reviewed current origin scene only while its exact inputs match.

This verifies review bindings, not semantic truth. It runs only when invoked.
"""
from pathlib import Path
import argparse, hashlib, json, sys, subprocess, re

ROOT = Path(__file__).resolve().parents[1]
INPUTS = {
    'rules': 'data/dominusmundi/dm-star.json',
    'fixture': 'data/dominusmundi/playtests/river-people-strategy-v1.json',
    'ledger': 'data/dominusmundi/option-grounding.json',
    'presentation': 'data/dominusmundi/presentation.json',
}
CHECKS = {'current_rules', 'phase_and_state', 'period_voice', 'audience_separation',
          'player_and_governance', 'citations_and_support', 'distinct_choices',
          'open_responses', 'decision_information', 'causal_resolution', 'color_rationale', 'font_delivery', 'keyboard_relations', 'rule_continuity'}

def require(condition, message):
    if not condition:
        raise ValueError(message)

def digest(data):
    return hashlib.sha256(data).hexdigest()

def review_selection(question, selected):
    """Check recorded identifiers and exclusions, without committing world effects."""
    known = {choice['id'] for choice in question['possibilities']}
    require(len(selected) == len(set(selected)), 'Repeated choice identifier')
    require(set(selected) <= known, 'Unknown choice identifier; referee review required')
    for group in question['exclusive_sets']:
        overlap = set(selected) & set(group['choice_ids'])
        require(len(overlap) <= 1, 'Exclusive accounts conflict: '+group['scope'])
    return {'status':'no_recorded_exclusion', 'selected':selected,
            'requires_referee_review':True, 'effects_committed':False,
            'limit':'Only recorded identifiers and scoped exclusions checked. Meaning, chronology, evidence and other constraints still require referee review.'}

def validate(blobs, review):
    require(set(review['input_sha256']) == set(INPUTS), 'Incomplete input binding')
    for key in INPUTS:
        require(digest(blobs[key]) == review['input_sha256'][key], 'Stale input: '+key)
    rules, fixture, ledger = (json.loads(blobs[k]) for k in ('rules','fixture','ledger'))
    p = fixture['pregame']; opening = p['opening_text']
    require(rules['version'] == fixture['rules']['version'] == ledger['edition'] == review['rules_version'], 'Edition mismatch')
    require(digest(opening.encode()) == review['opening_sha256'], 'Stale opening')
    require(p['stage'] == p['current_question_id'] == 'origin', 'This prepared scene belongs to origin setup')
    require(p['answers'] == [] and p['established_history'] == {} and p['governance_profile'] is None, 'Setup already answered')
    require(fixture['clock']['day'] == 0 and not fixture['world_advanced'] and fixture['human_turns_completed'] == 0, 'World has advanced')
    require(p['player_position']['perspective'] == 'outside_the_scene' and p['player_position']['fixed_character'] is None, 'Player position changed')
    question = next(q for q in p['question_pool'] if q['id'] == 'origin')
    require(question['status'] == 'unanswered' and question['answer_source'] == 'player_outside_the_scene', 'Question state changed')
    options = {x['id']: x for x in ledger['options']}; sources = {x['id']: x for x in ledger['sources']}
    require(question['selection_mode'] == 'compose_with_scoped_exclusions', 'Wrong interaction mode')
    sections = question['presentation_sections']
    require({section['relationship'] for section in sections} == {'combine_if_coherent','at_most_one'}, 'Missing relationship kind')
    offered_ids = [ident for section in sections for ident in section['choice_ids']]
    require(offered_ids == [choice['id'] for choice in question['possibilities']], 'Missing, repeated or misplaced component')
    cues = {'**'+section['cue']+'**' for section in sections}
    require(all(cue in opening for cue in cues), 'Missing relationship instruction')
    require(not any(re.match(r'^\d+\.\s',line) for line in opening.splitlines()), 'Numbered menu or unreviewed option')
    offered_lines = [line for line in opening.splitlines() if line.startswith('**') and line not in cues]
    require(len(offered_lines) == len(question['possibilities']), 'Extra or missing offered option')
    for number, choice in enumerate(question['possibilities'], 1):
        row = options[choice['grounding_id']]
        require(row['status'] == 'ready_fictional_setup', 'Option evidence is not ready')
        require(row['text'] == choice['text'] and row['text_sha256'] == digest(choice['text'].encode()), 'Stale option evidence')
        line = offered_lines[number-1]
        require(line.startswith(choice['text']+' '), 'Option differs from reviewed text')
        require(bool(row['source_ids']), 'Missing source')
        for ref in row['source_ids']:
            require(ref in sources and ']('+sources[ref]['url']+')' in line, 'Missing linked option citation')
    require(question['open_response'] and question['response_instruction'] in opening, 'Open answer missing')
    require(question['comparison_scope']['subject'] and question['comparison_scope']['time'], 'Choice relationship missing')
    exclusive_sections = [section for section in sections if section['relationship']=='at_most_one']
    require(len(question['exclusive_sets']) == len(exclusive_sections), 'Missing exclusive set')
    for section, group in zip(exclusive_sections, question['exclusive_sets']):
        require(group['id']==section['id'] and group['choice_ids']==section['choice_ids'] and group['scope'] and group['reason'], 'Unscoped or mismatched exclusion')
    review_selection(question, [])
    contract = p['interaction_contract']; media = {row['id']:row for row in contract['media']}
    require(contract['edition']==rules['version'] and bool(contract['mediums_used']), 'Stale or absent medium contract')
    for medium in contract['mediums_used']:
        require(medium in media, 'Unknown medium')
        row = media[medium]
        require(all(row.get(key) is True for key in ['invention_established','local_access_established','capability_established']) and bool(row.get('basis')), 'Unestablished medium: '+medium)
    require('Choose, combine, or give another history.' not in opening, 'Exclusive choices given a blanket combine instruction')
    checks = review['checks']
    require(len(checks) == len(CHECKS) and {c['id'] for c in checks} == CHECKS, 'Incomplete or duplicate review')
    for check in checks:
        require(check['status'] in ('pass', 'not_applicable') and bool(check['reason']), 'Review has unresolved check')
        if check['status'] == 'not_applicable':
            require(check['id'] == 'causal_resolution', 'Applicable rule cannot be skipped')
        else:
            require(bool(check['evidence']), 'Review lacks passage evidence')
            require(all(quote in opening for quote in check['evidence']), 'Review evidence absent from passage')
    from dm_presentation import validate_presentation
    validate_presentation(json.loads(blobs['presentation']), question, ROOT)
    return opening

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--verify', action='store_true')
    parser.add_argument('--preview', action='store_true', help='Inspect the referee draft without starting or resuming play.')
    parser.add_argument('--choices', nargs='*', help='Check parsed candidate identifiers against recorded exclusions; never commits an answer.')
    args = parser.parse_args()
    try:
        blobs = {key: (ROOT/path).read_bytes() for key, path in INPUTS.items()}
        fixture = json.loads(blobs['fixture']); p = fixture['pregame']
        review = json.loads((ROOT/p['scene_review_source']).read_text())
        opening = validate(blobs, review)
        require(opening == (ROOT/p['opening_text_source']).read_text(), 'Opening mirror differs')
        process = subprocess.run(['node', str(ROOT/'scripts/check-dm-play-readiness.js')], capture_output=True, text=True)
        require(process.returncode in (0, 2), 'Readiness check failed: '+process.stderr.strip())
        readiness = json.loads(process.stdout)
        require(readiness['trial_id'] == fixture['id'] and readiness['rules_version'] == fixture['rules']['version'], 'Stale readiness result')
        require(readiness['status'] in ('ready', 'blocked'), 'Invalid readiness result')
        selection = review_selection(next(q for q in p['question_pool'] if q['id']=='origin'), args.choices) if args.choices is not None else None
    except (ValueError, KeyError, OSError, StopIteration) as error:
        print('Scene withheld: '+str(error), file=sys.stderr)
        return 1
    if selection is not None:
        print(json.dumps(selection))
    elif args.verify:
        print(json.dumps({'status':'passed', 'rules_version':review['rules_version'],
                          'opening_sha256':review['opening_sha256'], 'review_checks':len(CHECKS),
                          'play_readiness':readiness['status'],
                          'limit':'Integrity of a recorded referee review; semantic judgment is not independently certified.'}))
    else:
        if fixture.get('conversation_mode') == 'god_mode' and not args.preview:
            print('Scene withheld: GOD-MODE is active. Use --preview for the design trial.', file=sys.stderr)
            return 2
        if readiness['status'] != 'ready' and not args.preview:
            print('Scene withheld: operational play is blocked. Consult the current readiness record.', file=sys.stderr)
            return 2
        print(opening, end='')
    return 0

if __name__ == '__main__':
    current=json.loads((ROOT/INPUTS['rules']).read_text()).get('version')
    if current in ('0.3.37','0.3.38','0.3.39','0.3.40'):
        from dm_founding_opening_gate import main as current_main
        sys.exit(current_main())
    if current=='0.3.34':
        from dm_current_opening_gate import main as current_main
        sys.exit(current_main())
    sys.exit(main())
