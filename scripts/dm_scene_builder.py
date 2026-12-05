"""Build the food continuation from accepted state; no default origin or world turn."""
from pathlib import Path
import copy,json
ROOT=Path(__file__).resolve().parents[1]
def build_food(origin_answer,origin=None,food=None):
    if origin_answer.get('status')!='setup_complete':raise ValueError('Do not skip an unresolved origin response.')
    if origin_answer.get('edition')!='0.3.34':raise ValueError('Use the current residential contract, not retired intention handles.')
    origin=origin or json.loads((ROOT/'data/dominusmundi/templates/origin-presentation-0.3.34.json').read_text())
    result=copy.deepcopy(food or json.loads((ROOT/'data/dominusmundi/food-work-presentation.json').read_text()))
    ids=origin_answer.get('selected_ids',[])
    if len(ids)!=len(set(ids)):raise ValueError('Duplicate authored account.')
    known={x['id'] for x in origin['current_player_scene']['choices']}
    if set(ids)-known:raise ValueError('Custom history needs a referee-reviewed bilingual account, not a guessed menu alias.')
    custom=origin_answer.get('custom_history_by_language')
    if custom and (not origin_answer.get('referee_reviewed') or set(custom)!={'en','zh-Hant'}):raise ValueError('Preserve and review both versions of a custom account.')
    if not ids and not custom and not origin_answer.get('history_unknown'):raise ValueError('No accepted history or explicit unknown state.')
    for loc,sc in result['current_player_scene_translations'].items():
        os=origin['current_player_scene_translations'][loc];lookup={x['id']:x for x in os['choices']}
        sc['accepted_history']=[copy.deepcopy(lookup[x]) for x in ids]
        if custom:account=custom[loc]
        elif ids:account=' '.join(lookup[x]['body'] for x in ids)
        else:account='The beginning has passed beyond memory.' if loc=='en' else '最初的事，已經沒人記得了。'
        sc['scene']=('The great-grandmother tells the stories passed down: “'+account+'”') if loc=='en' else ('曾祖母述說傳下來的故事：「'+account+'」')
        residence=origin_answer.get('residence_letter');r=next((x for x in os['residence_choices'] if x['label']==residence),None)
        sc['residence_context']=r['body'] if r else ('Where the families live remains unsettled.' if loc=='en' else '各家住在哪裡，還未說定。')
    for ident in ids:
        c=next(x for x in origin['current_player_scene']['choices'] if x['id']==ident);e=origin['current_scene_evidence'][c['grounding_id']]
        result['current_scene_evidence'][c['grounding_id']]=copy.deepcopy(e)
        for sid in e['source_ids']:result['sources'][sid]=copy.deepcopy(origin['sources'][sid])
    result['current_player_scene']=copy.deepcopy(result['current_player_scene_translations']['en'])
    result['current_question']['scene']=result['current_player_scene']['scene']
    result['accepted_origin_binding']={'selected_ids':ids,'residence_letter':origin_answer.get('residence_letter'),'history_unknown':origin_answer.get('history_unknown',False),'belief_only':origin_answer.get('belief_only',False),'clock_change':0,'resource_grants':{}}
    if origin_answer.get('residence_letter') in ('A','B'):
        prepared=copy.deepcopy(origin['prepared_world'])
        prepared['selected_variant']=origin_answer['residence_letter']
        prepared['residence']=copy.deepcopy(prepared['residence_variants'][origin_answer['residence_letter']])
        result['prepared_local_world']=prepared
    result['residence_logistics']={'A':'Existing families share a residential camp; work parties may still divide.','B':'Existing families live across camps; account for travel to assemble people or transfer food/tools.','unknown':'Do not assume available co-resident labor.'}.get(origin_answer.get('residence_letter'),'Do not assume available co-resident labor.')
    result['history_leads']=[copy.deepcopy(x['implication']) for x in origin['current_question']['possibilities'] if x['id'] in ids and 'implication' in x]
    return result
