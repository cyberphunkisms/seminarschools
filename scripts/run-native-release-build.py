#!/usr/bin/env python3
"""Build exactly the deployable Netlify public artifact for browser assurance.

The editable npm rebuild is a distinct authoring/scanner test. Browser tiers
must exercise the actual Netlify command, not silently rebuild a different
calendar or discard reviewed prebuilt public material. No deploy/remote write.
"""
from __future__ import annotations
import argparse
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
        ['npm','run','verify:qr-all'],
        ['node','release/extensions/reader-wrap/publish.cjs','--check'],
        ['node','release/extensions/runtime-fixes/publish.cjs','--check'],
        ['python3','-B','release/extensions/layout-continuity/publish.py','public'],
        ['python3','-B','release/extensions/layout-continuity/publish.py','public','--check'],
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

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--plan',action='store_true',help='Print exact command plan without writing or running a build')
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
    with ReleaseBuildLock(inherited_release_build_root(ROOT)):
        env=dict(os.environ)
        env['COMMIT_REF']=commit
        env.setdefault('PYTHONUTF8','1')
        env.setdefault('PYTHON_BIN','python3')
        env.setdefault('SITE_BUILD_DATE',datetime.now(ZoneInfo('America/Toronto')).date().isoformat())
        print(f'Native browser-assurance build: {commit}; {len(stages)} exact Netlify stages, {digest}',flush=True)
        for i,stage in enumerate(stages,1):
            print(f'[native stage {i}/{len(stages)}] {shlex.join(stage)}',flush=True)
            subprocess.run(stage,cwd=ROOT,env=env,check=True)
if __name__=='__main__':main()
