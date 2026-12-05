"""Update permanent page links, stage indexes and code exports from the editable catalogue."""
import csv
import html
import json
import re
import sys
from pathlib import Path

from public_issues import unique_index

out = Path(sys.argv[1])
catalogue = out/'catalog.json'
d = json.loads(catalogue.read_text())
e = html.escape
stages = unique_index(d['progression'], 'id')
issues = unique_index(d['issues'], 'code')
resources = unique_index(d['resources'], 'code')
unique_index(d['activities'], 'id')
listed = [c for s in stages.values() for c in s['issues']]
if len(listed) != len(set(listed)) or set(listed)-set(issues):
    raise ValueError('An issue code occurs twice or has no catalogue entry')
for code in sorted(set(issues)-set(listed)):
    stages[issues[code]['stage']]['issues'].append(code)
d['issues'] = [issues[c] for s in stages.values() for c in s['issues']]
for s in stages.values():
    for index, code in enumerate(s['issues'],1):
        issue=issues[code]
        issue.update(stage=s['id'], position_in_stage=index, reader_url=f'pages/{code}/001.html')
for a in d['activities']:
    if not a['issues'] or set(a['issues'])-set(issues):
        raise ValueError('An activity requires a registered issue')
    a['reader_url']='practice/'+a['id']+'.html'

# Targets are authored on the shared activity or resource. Derive issue indexes
# in catalogue order so each change reaches the web finder and print selection.
for issue in issues.values():
    issue['activities'] = []
    issue['resources'] = []
    issue['packet'] = 'modules/'+issue['code']+'.pdf'
for activity in d['activities']:
    for code in activity['issues']:
        issues[code]['activities'].append(activity['id'])
for resource in resources.values():
    for code in resource.get('targets', []):
        issues[code]['resources'].append(resource['code'])
books = {b['path']:b['id'].lower() for b in d['books']}
def leaf(url):
    stem,_,number=url.partition('#page=')
    if stem in books:return f'pages/{books[stem]}/{int(number or 1):03d}.html'
for b in d['books']:b['reader_url']='pages/'+b['id'].lower()+'/001.html'
for l in d['lessons']:l['reader_url']=leaf(l['sourceUrl'])
for r in resources.values():
    if reader:=leaf(r['url']):r['reader_url']=reader
    if r['type']=='game':r['reader_url']='games/'+r['code']+'.html'
    if 'current_index_url' in r and r.get('targets'):r['current_index_url']='pages/'+r['targets'][0]+'/index.html'
catalogue.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
for fn,header,rows in [
    ('activity-codes.csv',['activity','previous_code','issues','title','action','lessons','page'],[[a['id'],a.get('legacy',''),' | '.join(a['issues']),a['title'],a['action'],' | '.join(a.get('lessons',[])),a['reader_url']] for a in d['activities']]),
    ('catalog.csv',['code','type','title','targets','url','page'],[[r['code'],r['type'],r['title'],' | '.join(r.get('targets',[])),r['url'],r.get('reader_url','')] for r in d['resources']])]:
    with (out/fn).open('w',newline='',encoding='utf-8-sig') as f:
        w=csv.writer(f);w.writerow(header);w.writerows(rows)
homepage=out/'index.html';h=homepage.read_text()
def replace(pattern,replacement):
    global h
    h,count=re.subn(pattern,lambda m:replacement,h,flags=re.S)
    if count!=1:raise ValueError('Missing or repeated navigation template '+pattern)
first=d['issues'][0]['code']
replace(r'<a class="start-page" href="[^"]*">','<a class="start-page" href="pages/'+first+'/001.html">')
replace(r'<ol class="stage-links">.*?</ol>','<ol class="stage-links">'+''.join('<li><a href="#'+s['id']+'"><span>'+e(s['title'])+'</span></a></li>' for s in stages.values())+'</ol>')
replace(r'<select id="stage">.*?</select>','<select id="stage"><option value="">All stages</option>'+''.join('<option value="'+s['id']+'">'+str(n)+'. '+e(s['title'])+'</option>' for n,s in enumerate(stages.values(),1))+'</select>')
start='<!-- static issue index -->';end='<!-- /static issue index -->';a=h.index(start)+len(start);b=h.index(end,a)
issues={v['code']:v for v in d['issues']};res=resources;cards=['<noscript>']
for n,stage in enumerate(d['progression'],1):
 cards.append('<section id="'+stage['id']+'" class="stage-section"><h3>Stage '+str(n)+' · '+e(stage['title'])+'</h3><p>'+e(stage['description'])+'</p>')
 for key in stage['issues']:
  r=issues[key];near=[res[k] for k in r['resources'] if k in res and res[k]['type'] in ['game','lesson','assessment','reference']]
  links=''.join('<li><a href="'+e(x.get('reader_url',x['url']),quote=True)+'">'+e(x['code']+' · '+x['title'])+'</a></li>' for x in near)
  cards.append('<details class="issue" id="'+key+'"><summary>'+e(r['title'])+'</summary><p>'+e(r['when_to_use'])+'</p><p><i>'+e(r['example'])+'</i></p><a href="'+r['reader_url']+'">Read page 1</a> · <a href="pages/'+key+'/index.html">All pages</a><ul>'+links+'</ul></details>')
 cards.append('</section>')
cards.append('</noscript>');h=h[:a]+''.join(cards)+h[b:]
games=[r for r in resources.values() if r['type']=='game']
links=[]
for game in games:
    links.append('<article class="card game" id="'+e(game['code'],quote=True)+'"><h3><a href="'+e(game['reader_url'],quote=True)+'">'+e(game['title'])+'</a></h3><p class="hint">'+e(game['players']+' · '+game['duration'])+'</p></article>')
replace(r'(<h2 id="games">Games</h2>).*?(?=<h2 id="assistant">)','<h2 id="games">Games</h2><div class="game-index">'+''.join(links)+'</div>\n')
homepage.write_text(h,encoding='utf-8',newline='\n')
