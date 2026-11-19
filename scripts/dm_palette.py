"""Preserve accepted choice colors without averaging or granting game effects."""
import copy,json,re,sys

def update_palette(previous,event_id,choices,status):
    result=copy.deepcopy(previous)
    if status not in {'accepted','pending','rejected'}:raise ValueError('Unknown choice status')
    if status!='accepted':return result
    if not isinstance(event_id,str) or not event_id.strip():raise ValueError('An accepted event needs a stable identity')
    if not isinstance(choices,list):raise ValueError('Choices must be a list')
    if not choices:return result
    incoming=[]
    for c in choices:
        if any(not isinstance(c.get(k),str) or not c[k].strip() for k in ['choice_id','color','meaning','scope']):raise ValueError('Each color needs its choice, meaning and scope')
        if not re.fullmatch(r'#[0-9A-Fa-f]{6}',c['color']):raise ValueError('Invalid color')
        incoming.append({'event_id':event_id,**{k:c[k] for k in ['choice_id','color','meaning','scope']}})
    if len({c['choice_id'] for c in incoming})!=len(incoming):raise ValueError('Duplicate choice within an event')
    history=result.setdefault('selection_history',[])
    existing=[c for c in history if c['event_id']==event_id]
    if existing:
        if existing!=incoming:raise ValueError('A changed accepted event requires a traceable correction')
        return result
    history.extend(incoming)
    result['aggregate']={'mode':'retained_constituent_palette','colors':list(dict.fromkeys(c['color'] for c in history))}
    result['status']='Palette records accepted choices; colors supply no resources or capabilities.'
    return result

if __name__=='__main__':print(json.dumps(update_palette(**json.load(sys.stdin)),ensure_ascii=False,indent=2))
