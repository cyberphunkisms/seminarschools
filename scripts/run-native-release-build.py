#!/usr/bin/env python3
"""Build exactly the deployable Netlify public artifact for browser assurance.

The editable npm rebuild is a distinct authoring/scanner test. Browser tiers
must exercise the actual Netlify command, not silently rebuild a different
calendar or discard reviewed prebuilt public material. No deploy/remote write.
"""
from __future__ import annotations
import argparse
import ast
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import shlex
import subprocess
import sys
import tomllib
import tempfile
import venv
from zoneinfo import ZoneInfo
from build_lock import ReleaseBuildLock, inherited_release_build_root

ROOT=Path(__file__).resolve().parents[1]

def plan():
    cfg=tomllib.loads((ROOT/'netlify.toml').read_text(encoding='utf-8'))
    build=cfg['build']
    if build['publish'] != 'public': raise ValueError('Netlify publish directory is not public')
    command=build['command']
    stages=[shlex.split(s) for s in command.split(' && ')]
    if not stages or any(not s or s[0] not in ('node','python3','npm') for s in stages):
        raise ValueError('Unexpected native build command; review exact Netlify stages')
    ordered=[
        ['node','scripts/restore-upload-source.cjs'],
        ['node','scripts/verify-prebuilt-site.cjs'],
        ['node','scripts/prepare-protected-learning.mjs'],
        ['python3','-B','scripts/run-native-release-build.py','--check-ancestry'],
        ['python3','-m','pip','install','--disable-pip-version-check','--no-input','--only-binary=:all:','--require-hashes','--requirement','requirements-native.lock','--force-reinstall'],
        ['node','scripts/release-teaching.cjs'],
        ['node','scripts/publish-books.cjs','--historical-links'],
        ['node','scripts/verify-home-map.js','--projects-only','--historical-links'],
        ['npm','run','verify:qr-all'],
        ['node','release/extensions/reader-wrap/publish.cjs','--check'],
        ['node','release/extensions/runtime-fixes/publish.cjs','--check'],
        ['python3','-B','release/extensions/layout-continuity/publish.py','public'],
        ['python3','-B','release/extensions/layout-continuity/publish.py','public','--check'],
        ['python3','-B','release/extensions/pdf-lossless/publish.py','public'],
        ['python3','-B','release/extensions/pdf-lossless/publish.py','public','--check'],
        ['node','release/extensions/pilot-fallback/publish.cjs'],
        ['node','release/extensions/pilot-fallback/publish.cjs','--check'],
        ['node','release/extensions/leizu-continuity/publish.cjs'],
        ['node','release/extensions/leizu-continuity/publish.cjs','--check'],
        ['python3','-B','scripts/verify-bb-final-print.py'],
        ['node','release/extensions/calendar-help/publish.cjs'],
        ['node','release/extensions/calendar-help/publish.cjs','--check'],
        ['node','release/extensions/native-sitemap/publish.cjs'],
        ['node','release/extensions/native-sitemap/publish.cjs','--check'],
        ['node','scripts/verify-native-public-sitemap.cjs'],
        ['node','release/extensions/leizu-scholarship/publish.cjs'],
        ['node','release/extensions/leizu-scholarship/publish.cjs','--check'],
        ['node','release/extensions/home-lesson-links/publish.cjs'],
        ['node','release/extensions/home-lesson-links/publish.cjs','--check'],
        ['node','scripts/verify-native-home-links.cjs'],
        ['node','release/extensions/dynamic-link-continuity/publish.cjs'],
        ['node','release/extensions/dynamic-link-continuity/publish.cjs','--check'],
        ['node','release/extensions/ml-rename-links/publish.cjs'],
        ['node','release/extensions/ml-rename-links/publish.cjs','--check'],
        ['node','release/extensions/ml-rename-links/test.cjs'],
        ['node','release/extensions/lesson-navigation-continuity/publish.cjs'],
        ['node','release/extensions/lesson-navigation-continuity/publish.cjs','--check'],
        ['node','release/extensions/lesson-navigation-continuity/test.cjs'],
        ['node','release/extensions/clip-access-continuity/publish.cjs'],
        ['node','release/extensions/clip-access-continuity/publish.cjs','--check'],
        ['node','release/extensions/clip-access-continuity/test.cjs'],
        ['python3','-B','release/extensions/multiverse-hosted-css/publish.py','public'],
        ['python3','-B','release/extensions/multiverse-hosted-css/publish.py','public','--check'],
        ['node','release/ran-prediction/publish.cjs'],
        ['node','release/ran-prediction/publish.cjs','--check'],
        ['node','release/ran-prediction/structure.cjs'],
        ['node','release/ran-prediction/structure.cjs','--check'],
        ['node','release/saul-map-heading/publish.cjs','native'],
        ['node','release/saul-map-heading/publish.cjs','native-check'],
        ['node','release/saul-map-archive-fallback/publish.cjs','native'],
        ['node','release/saul-map-archive-fallback/publish.cjs','native-check'],
        ['node','release/extensions/pet-guest-media/publish.cjs'],
        ['node','release/extensions/pet-guest-media/publish.cjs','--check'],
        ['node','release/extensions/final-route-lineage/test.cjs'],
        ['node','scripts/test-historical-public-projection.js'],
        ['python3','-B','release/extensions/teacher_filter_help.py','public'],
        ['python3','-B','release/extensions/teacher_filter_help.py','public','--check'],
        ['python3','-B','release/extensions/related_footer.py','public','--check-final'],
        ['node','scripts/verify-visible-geometry.js'],
        ['node','scripts/verify-front-facing-boundary.js'],
        ['node','scripts/verify-front-facing-overlap-browser.js','--inventory-only']
    ]
    previous=-1
    for step in ordered:
        idx=[i for i,s in enumerate(stages) if s==step]
        if len(idx)!=1 or idx[0]<=previous:raise ValueError(f'Native build gate missing or misordered: {step}')
        previous=idx[0]
    return stages, hashlib.sha256(command.encode()).hexdigest()

def verify_reviewed_parent_history(commit):
    # Two late native publishers enforce historical ancestry. Preflight the same
    # literal source-owned parents before expensive rendering: never substitute
    # a tree hash, a missing shallow ancestor, or a claimed release marker.
    owners = [
        ('release/annotation-notebook/post_publish.py', 'COMMIT'),
        ('release/polymyth-pet-guest/publish.py', 'BASE'),
    ]
    for relative, variable in owners:
        module = ast.parse((ROOT / relative).read_text(encoding='utf-8'))
        values = [stmt.value for stmt in module.body if isinstance(stmt, ast.Assign)
                  and any(isinstance(target, ast.Name) and target.id == variable for target in stmt.targets)]
        if len(values) != 1 or not isinstance(values[0], ast.Constant) or not isinstance(values[0].value, str):
            raise ValueError(f'Unverified reviewed parent declaration: {relative}:{variable}')
        parent = values[0].value
        if not re.fullmatch('[0-9a-f]{40}', parent):
            raise ValueError(f'Invalid reviewed parent declaration: {relative}:{variable}')
        result = subprocess.run(['git','merge-base','--is-ancestor',parent,commit],cwd=ROOT,capture_output=True)
        if result.returncode:
            raise ValueError(f'Reviewed source parent {parent} not verified in {commit}; restore genuine Git ancestry before rendering ({relative})')
    return len(owners)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--plan',action='store_true',help='Print exact command plan without writing or running a build')
    parser.add_argument('--check-ancestry',action='store_true',help='Only verify reviewed source parents; no build writes')
    args=parser.parse_args()
    stages,digest=plan()
    if args.plan:
        print(json.dumps({'stage_count':len(stages),'netlify_command_sha256':digest,'stages':stages},indent=2))
        return
    if os.environ.get('SS_RELEASE_ARTIFACT_PROFILE','native') != 'native':
        raise ValueError('Native host build cannot use the editable source projection profile')
    commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
    if not re.fullmatch('[a-f0-9]{40}',commit):raise ValueError('Invalid checked-out Git commit')
    if os.environ.get('COMMIT_REF',commit)!=commit:raise ValueError('COMMIT_REF does not match the checked-out source')
    count=verify_reviewed_parent_history(commit)
    print(f'Native reviewed source ancestry verified: {count} publishers; {commit}',flush=True)
    # The donor/Tablet publisher owns an exact source contract shared with the
    # localized calendar generator. Check it before rendering any public output,
    # and via the existing stage-4 call on the native host. Keep the late check.
    subprocess.run([sys.executable,'-B','release/extensions/donor-tablet-continuity/publish.py','source-check'],cwd=ROOT,check=True)
    manifest='release/polymythcal-continuity/manifest.json'
    # The public projection is independently pinned to the exact reviewed
    # native outputs. Check the committed calendar manifest is untouched before
    # invoking any render; the private source-owner gate runs before publication.
    manifest_path=ROOT/manifest
    checked_manifest=subprocess.check_output(['git','show',f'{commit}:{manifest}'],cwd=ROOT)
    if not manifest_path.is_file() or manifest_path.read_bytes()!=checked_manifest:
        raise ValueError('Committed calendar manifest changed before rendering')
    geo=json.loads((ROOT/'release/extensions/geometry-continuity/public-route-receipt.json').read_text(encoding='utf-8'))
    if geo.get('schema')!='geometry-reviewed-public-routes-v1' or geo.get('total')!=len(geo.get('publicRoutes',{})):
        raise ValueError('Invalid reviewed public geometry route receipt')
    print(f'Calendar committed manifest and public-route preflight: {geo["total"]} reviewed routes',flush=True)
    subprocess.run(['node','scripts/lib/test-reviewed-public-geometry.cjs'],cwd=ROOT,check=True)
    if args.check_ancestry:return
    with ReleaseBuildLock(inherited_release_build_root(ROOT)), tempfile.TemporaryDirectory(prefix='ss-native-python-') as temporary:
        # Browser jobs execute the exact host command using a fresh native-only
        # interpreter so the editable audit's different package pins cannot leak.
        if sys.platform!='linux' or sys.version_info[:2]!=(3,12) or os.uname().machine!='x86_64':
            raise ValueError('Native build lock requires Linux x86_64 and CPython 3.12')
        venv.EnvBuilder(with_pip=True).create(temporary)
        env=dict(os.environ)
        env.pop('PYTHONPATH',None)
        env['PATH']=str(Path(temporary)/'bin')+os.pathsep+env['PATH']
        env['PYTHON_BIN']='python3'
        env['COMMIT_REF']=commit
        env.setdefault('PYTHONUTF8','1')
        env.setdefault('PYTHON_BIN','python3')
        env.setdefault('SITE_BUILD_DATE',datetime.now(ZoneInfo('America/Toronto')).date().isoformat())
        print(f'Native browser-assurance build: {commit}; {len(stages)} exact Netlify stages, {digest}',flush=True)
        for i,stage in enumerate(stages,1):
            print(f'[native stage {i}/{len(stages)}] {shlex.join(stage)}',flush=True)
            subprocess.run(stage,cwd=ROOT,env=env,check=True)
if __name__=='__main__':main()
