#!/usr/bin/env python3
"""Check recovered project coverage, source preservation and local dependencies."""
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
from html import unescape
import hashlib, json, re, subprocess, tempfile
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'
AUDIT = ROOT / 'UPDATE_SOURCES/WEBSITE_COMPLETION_2026-11-14'
failures = []
checked = 0
def check(ok, reason):
    global checked
    checked += 1
    if not ok: failures.append(reason)
def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def resolve(url, base='/'):
    link = urlsplit(urljoin('https://seminarschools.com'+base, url))
    if link.scheme not in ('http','https') or link.netloc not in ('seminarschools.com','www.seminarschools.com'):
        return None
    path = PUBLIC / unquote(link.path).lstrip('/')
    return path / 'index.html' if path.is_dir() or link.path.endswith('/') else path

projects = []
for source in sorted((ROOT/'data/project-catalogue').glob('*.json')):
    for item in json.loads(source.read_text()):
        route=item.get('path', '/projects/'+source.stem+'/'+item['id']+'/')
        check(resolve(route).is_file(), 'Missing project destination: '+route)
        for link in item.get('links',[]):
            target=resolve(link['href'])
            if target is not None: check(target.is_file(), 'Missing catalogue link: '+link['href'])
        projects.append({'id':item['id'],'section':source.stem,'title':item['title'],'route':route,'status':item['status']})
check(len(projects)==101, 'Expected the preserved 101-entry catalogue')
check(len({p['id'] for p in projects})==len(projects), 'Duplicate catalogue identity')
routes=json.loads((ROOT/'data/recovered-project-routes.json').read_text())
scripts=0
for route in routes:
    target=resolve(route)
    check(target.is_file(), 'Missing recovered route: '+route)
    if not target.is_file(): continue
    soup=BeautifulSoup(target.read_text(),'html.parser')
    check(bool(soup.title and soup.find('main')), 'Missing title/main: '+route)
    check(bool(soup.find('meta',attrs={'name':'viewport'})), 'Missing viewport: '+route)
    for tag in soup.find_all(['a','link','script','img']):
        url=tag.get('href') if tag.name in ('a','link') else tag.get('src')
        if not url or url.startswith('#'): continue
        dependency=resolve(url,route)
        if dependency is not None:
            check(dependency.is_file(), route+' missing local dependency '+url)
    for tag in soup.find_all('script'):
        if tag.get('type','').lower() not in ('','text/javascript','application/javascript','module'): continue
        if tag.get('src'):
            dependency=resolve(tag['src'],route)
            if dependency is None or not dependency.is_file(): continue
            code=dependency.read_text()
        else: code=tag.get_text()
        if not code.strip(): continue
        with tempfile.NamedTemporaryFile(suffix='.mjs' if tag.get('type')=='module' else '.js', mode='w') as f:
            f.write(code);f.flush()
            result=subprocess.run(['node','--check',f.name],capture_output=True,text=True)
            check(result.returncode==0,route+' JavaScript syntax: '+result.stderr[:300]);scripts+=1

readers=json.loads((AUDIT/'reader-preservation.json').read_text())
for reader in readers:
    check(sha(ROOT/reader['source'])==reader['source_sha256'], 'Reader input changed: '+reader['source'])
    download=PUBLIC/reader['route'].lstrip('/')/'source.md'
    check(download.is_file() and sha(download)==reader['source_sha256'], 'Reader source download differs: '+reader['route'])
check(sum(r.get('entries',0) for r in readers)==348,'Speech inventory differs from 348 numbered entries')
for rel in ['projects/assets/assessment/bookworm-burrows-pedagogical-rubric.pdf','bookwormcard/tablet/Bookworm_Burrows_Pedagogical_Rubric.pdf']:
    check(sha(PUBLIC/rel)=='1c716920ab5042aaed8dc6781cd175ee53ae060d74ff2719e8d4c4df5d2a6d6f','Stale public BB rubric: '+rel)
for row in json.loads((AUDIT/'recovered-payloads.json').read_text()):
    # Integration adds common site metadata to HTML; original HTML stays private.
    if row['destination'].endswith('.html'): continue
    if row['destination']=='rome/assets/style.css':
        original=ROOT/'EDITABLE_MASTERS/WEBSITES/rome/dist/assets/style.css'
        check(sha(original)==row['sha256'],'Original Rome stylesheet was not preserved')
        normalized=re.sub(r'font-size\s*:\s*(?:0?\.(?:5|50|55|56|58|6|60|62|63|64|65)rem|(?:8|9|10)px)\b','font-size:0.72rem',original.read_text(),flags=re.I)
        normalized=re.sub(r'word-break\s*:\s*break-all','overflow-wrap:anywhere;word-break:normal',normalized,flags=re.I)
        check((ROOT/row['destination']).read_text()==normalized,'Rome stylesheet has changes beyond the existing type-floor transform')
    else:
        check(sha(ROOT/row['destination'])==row['sha256'],'Recovered payload differs: '+row['destination'])
check(json.loads((ROOT/'data/dominusmundi/dm-star.json').read_text())['version']=='0.3.23','Concurrent DM edition was lost')
check(sha(PUBLIC/'dominusmundi/dm-star.txt')==sha(ROOT/'dominusmundi/dm-star.txt'),'DM public rules differ')
check(not (PUBLIC/'EDITABLE_MASTERS').exists(),'Private masters exposed')
report={'status':'failed' if failures else 'passed','assertions':checked,'catalogue_entries':len(projects),'recovered_routes':len(routes),'reader_volumes':len(readers),'speech_entries':348,'javascript_syntax_checks':scripts,'projects':projects,'failures':failures,'scope':'Local route, dependency, syntax, byte-preservation and inventory checks; no browser execution or complete conversation inventory claim.'}
(AUDIT/'project-coverage.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items() if k!='projects'},ensure_ascii=False,indent=2))
raise SystemExit(bool(failures))
