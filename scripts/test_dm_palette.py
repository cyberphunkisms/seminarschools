import copy,json
from dm_palette import update_palette
empty={'selection_history':[],'aggregate':None,'status':'unselected'}
def choice(id,color):return {'choice_id':id,'color':color,'meaning':id,'scope':'test-only accepted decision'}
red=choice('one','#ff0000');green=choice('two','#00ff00');blue=choice('three','#0000ff')
a=update_palette(empty,'event-1',[red,green],'accepted');b=update_palette(a,'event-2',[blue],'accepted')
assert b['aggregate']['colors']==['#ff0000','#00ff00','#0000ff']
assert a['aggregate']['colors']==['#ff0000','#00ff00'] and empty['aggregate'] is None
assert update_palette(b,'event-2',[blue],'accepted')==b
assert update_palette(b,'pending',[choice('four','#ffaa00')],'pending')==b
assert update_palette(b,'rejected',[choice('five','#ff00ff')],'rejected')==b
assert update_palette(b,'empty',[],'accepted')==b
try:update_palette(b,'event-2',[green],'accepted')
except ValueError:pass
else:raise AssertionError('Changed event silently accepted')
for bad in [choice('bad','brown'),{'choice_id':'bad','color':'#ff0000','meaning':'','scope':'test'}]:
 try:update_palette(b,'bad',[bad],'accepted')
 except ValueError:pass
 else:raise AssertionError('Unrationalized color accepted')
assert set(b)==set(empty) and len(b['selection_history'])==3
print(json.dumps({'status':'passed','behavior':'Constituent colors retained exactly, chronological history, no color averaging, no pending/rejected additions, idempotent accepted events, changed-event rejection, no input mutation or game grants.','scope':'Palette bookkeeping only; no empirical color psychology claim.'}))
