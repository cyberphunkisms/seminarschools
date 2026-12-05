#!/usr/bin/env python3
"""Verify the intended dates, access, organizer links and static calendar details in R48."""
import json,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def load(p):return json.loads((ROOT/p).read_text())
canonical=load('polymythseminars/events.json')['events']
browser=load('public/polymythseminars/browse.json')['events']
watch=load('public/polymythseminars/watchlist.json')
ids={e['id']:e for e in canonical}
rows={e['id']:e for e in browser}
assert len(ids)==len(canonical) and len(rows)==len(browser)
assert (len(ids),len(rows),len(watch['events'] if 'events' in watch else watch['items']))==(2182,1973,209)
expected={
 'tpl-making-your-own-card-game-2026-12-09':('20261209T230000Z','20261210T010000Z',True),
 'tpl-ai-digital-rights-hackathon-2026-12-12':('20261212T140000Z','20261212T230000Z',True),
 'york-equity-rahmani-ti-qols-2027':('20270113T193000Z',None,False),
 'york-equity-goulding-emerging-egress-2027':('20270210T193000Z',None,False),
 'york-equity-tirmizey-freire-2027':('20270303T193000Z',None,False),
 'bbfeb4079f54':('20270401T190000Z','20270401T210000Z',False),
 'be3789a06ff4':('20270416T140000Z','20270416T160000Z',False),
 '95b12da5b201':('20270416T190000Z','20270416T210000Z',False),
 'capai-annual-meeting-oshawa-2027':('20270501T123000Z','20270501T203000Z',True),
 'york-marx-conference-2027':('20270803','20270806',False),
}
pub=ROOT/'public/polymythseminars'
feed=(pub/'feeds/all.ics').read_bytes()
for k,(a,b,public) in expected.items():
 e=ids[k]; r=rows[k]
 assert bool('public' in r['facets']['audiences'])==public,k
 assert r['facets']['places']==['toronto-gta'],k
 assert any(x['url']==e['source_url'] for x in r['actions']),k
 assert k in {row['id'] for row in canonical}
 for prefix in ['events','fr/events']:
  f=Path(prefix)/k/'index.html'
  rendered=(pub/f).read_text()
  raw_page=(pub/f).read_bytes()
  # The common publish step adds a cited epigraph after the event is rendered.
  raw_page=re.sub(rb'<!-- page-epigraph:start -->[\s\S]*?<!-- page-epigraph:end -->\n',b'',raw_page,count=1)
  raw_page=raw_page.replace(b'<link rel="stylesheet" href="/css/page-epigraph.css" data-page-epigraph-style>\n',b'',1)
  assert raw_page==(ROOT/'polymythseminars'/f).read_bytes(),(k,f)
  assert e['source_url'] in rendered and '<h1' in rendered and 'data-route-type="calendar-event"' in rendered,(k,f)
  assert 'autres détails à confirmer' not in rendered or prefix.startswith('fr/')
 raw=(pub/'ics'/f'{k}.ics').read_bytes()
 assert b'\n' not in raw.replace(b'\r\n',b''),k
 ics=raw.decode().splitlines()
 dated=';VALUE=DATE:' if len(a)==8 else ':'
 assert ('DTSTART'+dated+a) in ics,k
 assert (not any(l.startswith('DTEND') for l in ics)) if b is None else ('DTEND'+dated+b) in ics,k
 assert re.search(rb'UID:'+e['identity_key'].encode()+rb'@seminarschools\.com\r\n',feed),k
 if k.startswith('york-equity'):assert any(x['scope']=='series' for x in r['actions']),k
 if k=='york-marx-conference-2027':assert e.get('end_date')=='2027-08-05' and not e.get('deadline'),k
 if k.startswith('tpl-'):assert not re.search(r'\b\d+ spots remaining\b',e['description']),k
assert ids['canadian-innovation-creative-writing-2027-watch']['date']=='2027-03-15'
for f in ['index.html','fr/index.html','subscribe/index.html']:
 assert (pub/f).exists() and b'Polymythcal' in (pub/f).read_bytes()
print('10 calendar records verified: identity, official destination, access, location facet, bilingual details, all feed UIDs and calendar times.')
