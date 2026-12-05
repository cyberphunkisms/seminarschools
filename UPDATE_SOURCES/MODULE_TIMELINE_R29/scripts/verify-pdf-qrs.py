#!/usr/bin/env python3
"""Fail closed for missing, wrong, obscured or unregistered PDF QR destinations.

Usage: python3 scripts/verify-pdf-qrs.py --root public --report pdf-qr-report.json
Nested ZIP members are checked as separate PDF occurrences. No files are changed.
"""
from pathlib import Path
import argparse,io,json,sys,zipfile,concurrent.futures
import fitz
from urllib.parse import urlsplit,unquote
from pdf_qr import HOME,destination,sha,render_codes,cited_destination

def discover(root):
    def archive(data,label,depth=0):
        if depth>8:
            yield label,None,'archive nesting exceeds eight levels';return
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                for n in z.namelist():
                    if n.lower().endswith('.pdf'):
                        try:yield label+'!'+n,z.read(n),None
                        except Exception as e:yield label+'!'+n,None,str(e)
                    elif n.lower().endswith('.zip'):yield from archive(z.read(n),label+'!'+n,depth+1)
        except Exception as e:yield label,None,str(e)
    for p in sorted(root.rglob('*')):
        if not p.is_file():continue
        if p.suffix.lower()=='.pdf':
            try:yield str(p.relative_to(root)),p.read_bytes(),None
            except Exception as e:yield str(p.relative_to(root)),None,str(e)
        elif p.suffix.lower()=='.zip':yield from archive(p.read_bytes(),str(p.relative_to(root)))

def inspect(args):
    path,data,error,url,dpi=args
    row={'path':path,'expected_destination':url,'status':'failed','errors':[]}
    if error or data is None:return dict(row,status='inaccessible',errors=[error or 'No bytes'])
    row['sha256']=sha(data)
    if not url:row['errors'].append('Unregistered resource category')
    try:
        d=fitz.open(stream=data,filetype='pdf')
        if d.needs_pass:return dict(row,status='inaccessible',errors=['Encrypted PDF requires password'])
        row['pages']=len(d);row['codes']=render_codes(d,dpi);row['render_dpi']=dpi
        if url and not any(c['value']==url for c in row['codes']) and dpi<300:
            row['codes']=render_codes(d,300);row['render_dpi']=300
        if not row['codes']:row['errors'].append('No QR decoded from the rendered PDF')
        if url and not any(c['value']==url for c in row['codes']):row['errors'].append('Required project QR missing or unreadable')
        for c in row['codes']:
            c['role']='project' if c['value']==url else 'source' if cited_destination(d,c['value']) else 'wrong-project'
            if c['role']=='wrong-project':row['errors'].append('Incorrect project destination '+c['value'])
            rect=fitz.Rect(c['rect']);p=d[c['page']-1]
            if not p.rect.contains(rect):row['errors'].append('QR extends outside page')
            if min(rect.width,rect.height)<24:row['errors'].append('QR matrix smaller than 24 PDF points')
            if any(rect.intersects(w.rect) for w in (p.widgets() or [])):row['errors'].append('QR intersects a fillable field')
            if any(rect.intersects(fitz.Rect(w[:4])) for w in p.get_text('words')):row['errors'].append('QR intersects text')
        if not row['errors']:row['status']='verified-digital'
    except Exception as e:row.update(status='inaccessible',errors=[type(e).__name__+': '+str(e)])
    return row

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--root',type=Path,default=Path('public'))
    ap.add_argument('--report',type=Path,default=Path('pdf-qr-report.json'))
    ap.add_argument('--policy',type=Path,help='JSON object mapping exact relative PDF paths to destinations')
    ap.add_argument('--routes-root',type=Path,help='Website public directory; also require each project destination to resolve locally')
    ap.add_argument('--private-root',type=Path,help='Private module source directory for protected /modules/N/ routes')
    ap.add_argument('--dpi',type=int,default=150)
    ap.add_argument('--jobs',type=int,default=2)
    ap.add_argument('--files',nargs='*',help='Optional exact paths; default discovers all PDFs and nested ZIPs')
    a=ap.parse_args();policy=json.loads(a.policy.read_text()) if a.policy else {}
    rows=[];jobs=[];aliases={}
    inputs=discover(a.root) if not a.files else ((name,(a.root/name).read_bytes() if (a.root/name).is_file() else None,None) for name in a.files)
    for path,data,error in inputs:
        if a.files and path not in a.files:continue
        url=policy.get(path,destination(path));key=(sha(data) if data else path,url)
        if key in aliases:aliases[key].append(path)
        else:aliases[key]=[path];jobs.append((path,data,error,url,a.dpi))
    with concurrent.futures.ProcessPoolExecutor(max_workers=max(1,a.jobs)) as pool:
        for row in pool.map(inspect,jobs):
            key=(row.get('sha256',row['path']),row['expected_destination'])
            for name in aliases[key]:rows.append(dict(row,path=name))
            print(row['status'],row['path'],flush=True)
    for name in a.files or []:
        if not any(r['path']==name for r in rows):rows.append({'path':name,'status':'inaccessible','errors':['Requested PDF is missing']})
    if a.routes_root:
        for row in rows:
            url=row.get('expected_destination')
            if not url or row['status']=='inaccessible':continue
            route=unquote(urlsplit(url).path).strip('/')
            target=(a.routes_root/route).resolve()
            if route.startswith('modules/') and a.private_root:
                module=route.removeprefix('modules/')
                handler=a.routes_root.parent/'netlify/functions/tutoring-modules.mjs'
                if module.isdigit() and (a.private_root/module/'index.html').is_file() and handler.is_file() and "'/modules/*'" in handler.read_text():
                    row['destination_route']='verified-protected-handler-and-private-source';continue
            if not target.is_relative_to(a.routes_root.resolve()) or not (target.is_file() or (target/'index.html').is_file()):
                row['errors'].append('Project destination has no local route: '+url)
                row['status']='failed'
            else:row['destination_route']='verified-local'
    # This separate condition prevents a broken discovery command from passing an empty corpus.
    counts={s:sum(r['status']==s for r in rows) for s in ['verified-digital','failed','inaccessible']}
    report={'scope':str(a.root),'pdf_occurrences':len(rows),'distinct_pdf_bytes':len({r.get('sha256') for r in rows if r.get('sha256')}),'render_dpi':a.dpi,'physical_print_scan_verified':False,'counts':counts,'items':rows}
    a.report.parent.mkdir(parents=True,exist_ok=True);a.report.write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(counts));return 0 if rows and not counts['failed'] and not counts['inaccessible'] else 1

if __name__=='__main__':sys.exit(main())
