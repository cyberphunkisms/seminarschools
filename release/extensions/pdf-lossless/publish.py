#!/usr/bin/env python3
"""Apply exact, losslessly optimized final PDFs without changing earlier source owners."""
from __future__ import annotations
import argparse, gzip, hashlib, json, os, tempfile
from pathlib import Path

BASE=Path(__file__).resolve().parent
RECEIPT_SHA='7b09fee1b2dc3981cd4f351344ea8baa0c586d146b361926ff93908997b99e4d'
SCOPE='pdf_lossless_optimization'
SOURCES=('teacherresources/quests/Quest-Worksheets.pdf','teacherresources/quests/Teaching-Cards.pdf')
def sha(b):return hashlib.sha256(b).hexdigest()
def safe(root,relative):
    p=root/relative
    if p.resolve()!=p or not p.is_relative_to(root) or not p.is_file():
        raise ValueError('Missing or unsafe optimization file: '+str(relative))
    return p
def read_receipt():
    raw=safe(BASE,'receipt.json').read_bytes()
    if sha(raw)!=RECEIPT_SHA:raise ValueError('Lossless optimization proof changed')
    receipt=json.loads(raw)
    if receipt['schema']!='seminarschools-lossless-pdf-v1' or tuple(r['path'] for r in receipt['records'])!=SOURCES:
        raise ValueError('Unknown lossless optimization scope')
    return receipt
def payload(row):
    name=Path(row['path']).name
    parts=[]
    for i,r in enumerate(row['parts'],1):
        expect=f'{name}.part{i:03d}'
        if r['path']!=expect or not 0<r['bytes']<=4*1024*1024:raise ValueError('Unknown payload part')
        b=safe(BASE,expect).read_bytes()
        if len(b)!=r['bytes'] or sha(b)!=r['sha256']:raise ValueError('Payload part changed: '+expect)
        parts.append(b)
    data=b''.join(parts)
    if len(data)!=row['optimized_bytes'] or sha(data)!=row['optimized_sha256'] or len(data)>=row['source_bytes']:
        raise ValueError('Lossless successor bytes changed: '+name)
    p=row['qr_proof']
    if p['path']!=name+'.qr-proof.json.gz':raise ValueError('Incorrect QR proof owner')
    raw=safe(BASE,p['path']).read_bytes()
    if sha(raw)!=p['sha256']:raise ValueError('QR proof changed')
    plain=gzip.decompress(raw)
    if sha(plain)!=p['decoded_json_sha256']:raise ValueError('QR proof content changed')
    entries=json.loads(plain)
    if len(entries)!=row['pages'] or p['pages']!=len(entries) or p['scans']!=2*len(entries):
        raise ValueError('QR proof count differs')
    for page,x in enumerate(entries,1):
        if x['page']!=page or not x['expected'].startswith('https://seminarschools.com/') or sorted(v['dpi'] for v in x['scans'])!=[144,288] or any(v['decoded']!=x['expected'] for v in x['scans']):
            raise ValueError('Invalid physical QR proof')
    return data
def marker_record(receipt):
    return {'receipt_sha256':RECEIPT_SHA,'source_release':receipt['source_release'],
            'verified_pages':sum(r['pages'] for r in receipt['records']),
            'verified_print_qr_scans':sum(r['qr_proof']['scans'] for r in receipt['records']),
            'saved_bytes':sum(r['source_bytes']-r['optimized_bytes'] for r in receipt['records']),
            'lineage':{r['path']:{'before':r['source_sha256'],'after':r['optimized_sha256']} for r in receipt['records']}}
def require_scope(marker,receipt):
    if marker.get('release_id')!=receipt['source_release'] or not marker.get('grade4_notebook_revision') or not isinstance(marker.get('asset_digests'),dict):
        raise ValueError('Wrong release or missing notebook source owner')
def validate_final(root,marker=None):
    root=Path(root).resolve(strict=True);receipt=read_receipt()
    if marker is None:marker=json.loads(safe(root,'site-release.json').read_bytes())
    require_scope(marker,receipt)
    if marker.get(SCOPE)!=marker_record(receipt):raise ValueError('Lossless PDF final marker mismatch')
    final={}
    for r in receipt['records']:
        data=payload(r);p=safe(root,r['path'])
        if p.read_bytes()!=data or marker['asset_digests'].get(r['path'])!=r['optimized_sha256']:
            raise ValueError('Lossless PDF final bytes/marker differ: '+r['path'])
        final[r['path']]=r['optimized_sha256']
    return final
def atomic(p,b):
    with tempfile.NamedTemporaryFile(dir=p.parent,delete=False) as f:f.write(b);tmp=Path(f.name)
    try:os.chmod(tmp,p.stat().st_mode&0o777);os.replace(tmp,p)
    finally:tmp.unlink(missing_ok=True)
def run(root,check=False):
    root=Path(root).resolve(strict=True);receipt=read_receipt()
    mp=safe(root,'site-release.json');old_marker=mp.read_bytes();m=json.loads(old_marker)
    require_scope(m,receipt)
    if SCOPE in m:
        validate_final(root,m);print('Lossless PDF gate: unchanged, 1,097 pages and 2,194 exact QR scans');return 0
    if check:raise ValueError('Lossless PDFs not finalized')
    plan=[]
    for r in receipt['records']:
        p=safe(root,r['path']);old=p.read_bytes()
        if len(old)!=r['source_bytes'] or sha(old)!=r['source_sha256'] or m['asset_digests'].get(r['path'])!=r['source_sha256']:
            raise ValueError('Unknown predecessor or marker: '+r['path'])
        new=payload(r);plan.append((p,old,new))
        m['asset_digests'][r['path']]=r['optimized_sha256']
    m[SCOPE]=marker_record(receipt);plan.append((mp,old_marker,(json.dumps(m,ensure_ascii=False,sort_keys=True,indent=2)+'\n').encode()))
    done=[]
    try:
        for p,old,new in plan:
            if p.read_bytes()!=old:raise ValueError('Concurrent mutation: '+str(p))
            atomic(p,new);done.append((p,old))
        validate_final(root)
    except Exception:
        for p,old in reversed(done):atomic(p,old)
        raise
    print('Lossless PDF publisher: 1,097 pages, 2,194 exact QR scans, saved 51,801,102 bytes')
    return len(done)
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('root');ap.add_argument('--check',action='store_true');a=ap.parse_args();run(a.root,a.check)
