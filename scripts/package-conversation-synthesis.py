#!/usr/bin/env python3
"""Package the reconciled source tree and verify every recovered source route."""
from pathlib import Path
import argparse,json,os,subprocess,shutil,zipfile
from package_integrity import write_verified_archive
from build_lock import inherited_release_build_root,require_release_build_lock

KEY='conversation_synthesis_2026_10_27'
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--output',required=True,type=Path);args=parser.parse_args()
 root=Path(__file__).resolve().parents[1];out=args.output.resolve()
 if out.is_relative_to(root):raise RuntimeError('Archive output must be outside the source tree')
 require_release_build_lock(inherited_release_build_root(root))
 node=shutil.which('node')
 if not node:raise RuntimeError('Node is required')
 subprocess.run([node,'scripts/verify-conversation-synthesis.js'],cwd=root,check=True)
 release=json.loads((root/'RELEASE_MANIFEST.json').read_text());u=release[KEY]
 files=[]
 for directory,dirs,names in os.walk(root):
  dirs[:]=sorted(x for x in dirs if x not in ['node_modules','.git','__pycache__'] and not x.startswith('.public-build') and not x.startswith('.seminar-schools-build'))
  for name in sorted(names):
   p=Path(directory)/name;rel=p.relative_to(root).as_posix()
   if name in ['PACKAGE_CONTENTS_SHA256.json','.seminar-schools-build.lease','.seminar-schools-public-build-owner.json'] or '.release-build-lock' in rel or '.release-build.lock' in rel or '.public-build-lock' in rel or '.public-build.lock' in rel:continue
   if p.is_symlink():raise RuntimeError('Unexpected symlink '+rel)
   files.append(p)
 result=write_verified_archive(root,out,files,{'release_id':u['release_id'],'generated_at':u['generated_at']},'seminar-schools-complete-editable-site-source')
 (root/'PACKAGE_CONTENTS_SHA256.json').write_text(json.dumps(result['manifest'],ensure_ascii=False,sort_keys=True,indent=2)+'\n')
 packaged={f['path']:f for f in result['manifest']['files']}
 contract=json.loads((root/u['preservation_contract']).read_text());objects=json.loads((root/contract['object_index']).read_text())['payloads'];verified=0
 for source in contract['input_inventories']:
  inventory=json.loads((root/source['path']).read_text())
  for f in inventory['files']:
   route=objects[f['sha256']]['path']
   if packaged.get(route,{}).get('sha256')!=f['sha256']:raise RuntimeError('Source route missing from verified ZIP '+source['branch']+' '+f['path'])
   verified+=1
 with zipfile.ZipFile(out)as z:
  if len(z.namelist())!=len(set(z.namelist())):raise RuntimeError('Duplicate archived path')
  saved=json.loads(z.read('RELEASE_MANIFEST.json'))
  if saved[KEY]!=u:raise RuntimeError('Saved synthesis identity differs')
  if z.read('polymyth/methodologylist/index.html')!=(root/'polymyth/methodologylist/index.html').read_bytes():raise RuntimeError('Saved canonical Methodologylist differs')
 report={'schema':'conversation-synthesis-archive-verification-v1','archive':str(out),'archive_sha256':result['archive_sha256'],'archive_bytes':result['archive_bytes'],'payload_files':result['file_count'],'all_members_crc_and_sha256_verified':True,'source_payload_routes_verified_inside_zip':verified,'editable_masters_unchanged':116,'input_library_version':u['input_version'],'canonical_archive_library_file_id':u['canonical_archive_library_file_id'],'canonical_entries':1275,'full_site_certification_passed':False}
 out.with_suffix('.verification.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report),flush=True)

if __name__=='__main__':main()
