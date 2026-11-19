#!/usr/bin/env python3
"""Verify or restore every version 32 payload using this self-contained ZIP.

Run from an extracted current package. --output must name a new directory.
This restores predecessor file bytes, not an unverified historical chat.
"""
from pathlib import Path
import argparse,base64,hashlib,json
from bookwormcard_wording_snapshot import read_v35
ROOT=Path(__file__).resolve().parents[1]
CAPSULE='UPDATE_SOURCES/AUDIT_REPAIR_2026-10-29/predecessor-v32.json'
SHA=lambda value:hashlib.sha256(value).hexdigest()
ORIGINAL_INVENTORY_SHA256='7f4a95b8f833e718c56fd8ba2af5412581b0d871553e89d2f5bf001f90d04ae0'
_V33_ROUTES=None
def current_snapshot(relative,seen=None):
 seen=set()if seen is None else seen
 if relative in seen:raise ValueError('Cyclic current snapshot reference')
 seen.add(relative);raw=read_v35(ROOT,relative)
 if b'lossless-payload-'in raw[:200]:
  r=json.loads(raw)
  if r.get('schema')=='lossless-payload-reference-v1':
   raw=current_snapshot(r['target'],seen)
   if len(raw)!=r['bytes']or SHA(raw)!=r['sha256']:raise ValueError('Current snapshot reference mismatch')
  elif r.get('schema')=='lossless-payload-byte-splices-v1':raw=splice(current_snapshot(r['basis'],seen),r)
 return raw
def stage_bytes(relative):
 """Read the exact v33 stage before applying its older v32 recipes."""
 global _V33_ROUTES
 if _V33_ROUTES is None:
  release=json.loads(inside('RELEASE_MANIFEST.json').read_bytes());u=release.get('coherence_update_2026_10_29')
  if not u:_V33_ROUTES={}
  else:
   if u.get('input_version')!=33 or u.get('predecessor_sha256')!='645bb1837cf692f7f395e8c29296d5c0fd0d613f81a8002fa236c3a8f3f9de2f':raise ValueError('Unknown successor stage')
   raw=inside(u['preservation_path']).read_bytes()
   if SHA(raw)!=u['preservation_sha256']:raise ValueError('Successor preservation receipt changed')
   _V33_ROUTES={r['path']:r for r in json.loads(raw)['payloads']}
 row=_V33_ROUTES.get(relative)
 if row is None:return read_v35(ROOT,relative)
 raw=current_snapshot(row['storage_path']) if row.get('storage_encoding')=='lossless-reference-v1' else read_v35(ROOT,row['storage_path'])
 if len(raw)!=row['bytes'] or SHA(raw)!=row['sha256']:raise ValueError('V33 predecessor mismatch '+relative)
 return raw
def inside(relative):
 p=(ROOT/relative).resolve()
 if not p.is_relative_to(ROOT):raise ValueError('Archive reference escapes root')
 return p

def resolve(relative,seen=None):
 seen=set()if seen is None else seen
 if relative in seen:raise ValueError('Cyclic snapshot reference')
 seen.add(relative);raw=stage_bytes(relative)
 if b'lossless-payload-'in raw[:200]:
  r=json.loads(raw)
  if r.get('schema')=='lossless-payload-reference-v1':
   raw=resolve(r['target'],seen)
   if len(raw)!=r['bytes']or SHA(raw)!=r['sha256']:raise ValueError('Snapshot reference mismatch '+relative)
  elif r.get('schema')=='lossless-payload-byte-splices-v1':
   raw=splice(resolve(r['basis'],seen),r)
 return raw

def splice(basis,recipe):
 if SHA(basis)!=recipe['basis_sha256']:raise ValueError('Delta basis mismatch')
 parts=[];cursor=0
 for start,stop,value in recipe['operations']:
  if not isinstance(start,int)or not isinstance(stop,int)or start<cursor or stop<start or stop>len(basis):raise ValueError('Invalid delta interval')
  parts.extend([basis[cursor:start],base64.b64decode(value,validate=True)]);cursor=stop
 parts.append(basis[cursor:]);raw=b''.join(parts)
 if len(raw)!=recipe['bytes']or SHA(raw)!=recipe['sha256']:raise ValueError('Delta reconstruction mismatch')
 return raw

def predecessor_inventory(capsule):
 if capsule['original_inventory_sha256']!=ORIGINAL_INVENTORY_SHA256:raise ValueError('Unknown original inventory hash')
 current=json.loads(stage_bytes('PACKAGE_CONTENTS_SHA256.json'))
 added=set(capsule['added_paths']);overrides=capsule['changed_inventory_rows'];rows=[]
 for row in current['files']:
  rel=row['path']
  if rel not in added:rows.append(overrides.get(rel,row))
 data={**capsule['original_inventory_metadata'],'files':rows}
 if len(rows)!=data['file_count']or sum(r['bytes']for r in rows)!=data['total_uncompressed_bytes']:raise ValueError('Predecessor inventory coverage mismatch')
 raw=(json.dumps(data,ensure_ascii=False,sort_keys=True,indent=2)+'\n').encode()
 if SHA(raw)!=capsule['original_inventory_sha256']:raise ValueError('Original inventory reconstruction mismatch')
 return data,raw

def restore(output=None):
 c=json.loads(stage_bytes(CAPSULE))
 if c['schema']!='self-contained-predecessor-v1'or c['input_version']!=32 or c['source_archive_sha256']!='676bb3ae75b4cc984a89a7e623c267da409f66d1f3b96cc8982dddbef835d742':raise ValueError('Unknown predecessor identity')
 inventory,inventory_raw=predecessor_inventory(c)
 if output is not None:
  output=Path(output).resolve()
  if output.exists():raise ValueError('Choose a new output directory to avoid overwriting work')
  output.mkdir(parents=True)
 masters=0;count=0
 for row in inventory['files']:
  rel=row['path'];recipe=c['recipes'].get(rel)
  if recipe:
   if recipe['encoding']in ['identical-reference-v1','resolved-reference-v1']:raw=resolve(recipe['target'])
   elif recipe['encoding']=='byte-splices-v1':raw=splice(stage_bytes(recipe['basis']),recipe)
   else:raise ValueError('Unknown predecessor encoding')
  else:raw=stage_bytes(rel)
  if len(raw)!=row['bytes']or SHA(raw)!=row['sha256']:raise ValueError('Predecessor payload mismatch '+rel)
  if output is not None:
   p=(output/rel).resolve()
   if not p.is_relative_to(output):raise ValueError('Predecessor path escapes output')
   p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(raw)
  masters+=rel.startswith('EDITABLE_MASTERS/');count+=1
 if output is not None:(output/'PACKAGE_CONTENTS_SHA256.json').write_bytes(inventory_raw)
 result={'passed':True,'version':32,'payloads_restored_or_verified':count,'inventory_restored_or_verified':True,'editable_masters_byte_exact':masters,'changed_payload_recipes':len(c['recipes']),'original_zip_container_recreated':False,'scope':'Every input v32 member payload and its exact original integrity manifest. No unavailable older source version or unseen conversation is asserted.'}
 print(json.dumps(result,indent=2));return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--verify-only',action='store_true');p.add_argument('--output');a=p.parse_args()
 if not a.verify_only and not a.output:p.error('Choose --verify-only or --output NEW_DIRECTORY')
 if a.verify_only and a.output:p.error('Choose one mode')
 restore(a.output)
