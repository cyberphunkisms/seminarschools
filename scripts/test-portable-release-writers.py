#!/usr/bin/env python3
"""Prove generated UTF-8 bytes satisfy the reviewed controller contract on every OS."""
from __future__ import annotations
import ast
import importlib.util
import json
import os
from pathlib import Path, PureWindowsPath, PurePosixPath
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "build-audit45-localized-routes.py"
# Load the actual writer without running module initialization or rebuilding the site.
node = next(n for n in ast.parse(SCRIPT.read_bytes()).body if isinstance(n, ast.FunctionDef) and n.name == "write")
namespace = {"Path": Path, "os": os, "time": time, "FUTURE_OUTPUT_MTIME": 2051222400.0}
exec(compile(ast.Module(body=[node], type_ignores=[]), str(SCRIPT), "exec"), namespace)
write = namespace["write"]

# Test the actual logical-path helper with Windows and POSIX path objects.
path_node=next(n for n in ast.parse(SCRIPT.read_bytes()).body if isinstance(n,ast.FunctionDef) and n.name=="governance_source_path")
path_namespace={"Path":Path}
exec(compile(ast.Module(body=[path_node],type_ignores=[]),str(SCRIPT),"exec"),path_namespace)
governance_source_path=path_namespace["governance_source_path"]

n = 0

def require(condition, label):
    global n
    if not condition:
        raise AssertionError(label)
    n += 1
    print("PASS", label)

for kind, root in [(PureWindowsPath, "D:/a/seminarschools/seminarschools"),(PurePosixPath,"/site")]:
    path_namespace["ROOT"]=kind(root)
    require(governance_source_path(kind(root)/"polymythseminars"/"index.html")=="polymythseminars/index.html",
            kind.__name__+" logical repository source path has POSIX separators")


# Input is the reviewed public English source; no intake data or payment action.
prepare = """
const fs=require('node:fs'),assert=require('node:assert/strict');
const owner=require('./release/extensions/leizu-continuity/publish.cjs');
const rows=require('./release/extensions/leizu-continuity/reviewed.json').routes;
const original=fs.readFileSync('leizu/intake/index.html','utf8');
const approved=owner.transformScript(original,rows['leizu/intake/index.html']);
process.stdout.write(JSON.stringify({html:approved,locales:Object.keys(rows).filter(p=>p!=='leizu/intake/index.html')}));
"""
fixture=json.loads(subprocess.check_output(["node","-e",prepare],cwd=ROOT))
validate = """
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const owner=require('./release/extensions/leizu-continuity/publish.cjs');
const rows=require('./release/extensions/leizu-continuity/reviewed.json').routes;
const result=owner.transformScript(fs.readFileSync(process.argv[1],'utf8'),rows[process.argv[2]]);
const matches=[...result.matchAll(/<script(?:\\s[^>]*)?>([\\s\\S]*?)<\\/script>/g)].filter(m=>m[1].includes('function showThanks(product)'));
assert.equal(matches.length,1);
assert.equal(crypto.createHash('sha256').update(matches[0][1]).digest('hex'),rows[process.argv[2]].script_after);
"""
with tempfile.TemporaryDirectory() as d:
    target=Path(d)/"generated/index.html"
    text=fixture["html"]
    expected=text.encode("utf-8")
    target.parent.mkdir()
    target.write_text(text,encoding="utf-8",newline="\r\n")
    require(target.read_bytes()!=expected,"explicit Windows text-mode negative control differs in raw bytes")
    require(target.read_text(encoding="utf-8")==text,"universal newline reads conceal the byte defect")
    for route in fixture["locales"]:
        result=subprocess.run(["node","-e",validate,str(target),route],cwd=ROOT,capture_output=True,text=True)
        require(result.returncode!=0 and "Unknown intake controller predecessor" in result.stderr,"approved controller rejects CRLF "+route)
    write(target,text)
    require(target.read_bytes()==expected,"actual generator repaired exact UTF-8 predecessor")
    for route in fixture["locales"]:
        subprocess.run(["node","-e",validate,str(target),route],cwd=ROOT,check=True)
        require(True,"actual owner accepts and produces exact reviewed locale "+route)
    old=target.stat().st_mtime
    write(target,text)
    require(target.stat().st_mtime==old,"repeated exact generation leaves timestamp intact")
    other=Path(d)/"new/atom.json"
    spec=importlib.util.spec_from_file_location("release_atomic_json",ROOT/"scripts"/"atomic_json.py")
    mod=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    content='{"description":"é 中文 فارسی"}\n'
    mod.write_text_atomic(other,content)
    require(other.read_bytes()==content.encode("utf-8"),"atomic helper emits exact Unicode bytes")
    write(target,"mixed\r\nintentional\n")
    require(target.read_bytes()==b"mixed\r\nintentional\n","writer does not silently normalize intentional input")
# Cross-owner composition: the later portable writer is also governed by
# the earlier donor/Tablet source contract. It must remain an exact reviewed
# successor rather than bypassing the native owner's guard.
donor_path=ROOT/"release"/"extensions"/"donor-tablet-continuity"/"publish.py"
donor_spec=importlib.util.spec_from_file_location("donor_source_owner",donor_path)
donor=importlib.util.module_from_spec(donor_spec)
donor_spec.loader.exec_module(donor)
rel="scripts/build-audit45-localized-routes.py"
row=donor.C["source"][rel]
successor=donor.C["source_successors"][rel]
source=(ROOT/rel).read_bytes().decode("utf-8")
require(successor["historical_before"]==row["before"] and successor["historical_after"]==row["after"],
        "historical donor source contract remains pinned")
require(donor.SHA(source.encode())==successor["after"] and donor.strict_source(rel,source,row)==source,
        "portable writer is the exact composed donor-source successor")
require(donor.SHA(donor.change(source,row,True).encode())==successor["before"],
        "donor pair reverse recovers exact composed predecessor")
try:
    donor.strict_source(rel,source+"\n",row)
except (AssertionError, ValueError):
    require(True,"unreviewed composed source still rejected")
else:
    raise AssertionError("unreviewed composed source accepted")
# The supported launcher must override a non-UTF-8 system locale, not just
# pass on a development computer whose default already happens to be UTF-8.
with tempfile.TemporaryDirectory() as d:
    text_path=Path(d)/"unicode.txt"
    text_path.write_bytes("é 中文 فارسی".encode("utf-8"))
    env={**os.environ,"PYTHONUTF8":"0","PYTHON_BIN":sys.executable}
    command=["node",str(ROOT/"scripts"/"run-python.js"),"-c",
             "import sys; from pathlib import Path; assert sys.flags.utf8_mode == 1; assert Path(sys.argv[1]).read_text() == chr(233)+' '+chr(20013)+chr(25991)+' '+''.join(map(chr,[1601,1575,1585,1587,1740]))",str(text_path)]
    result=subprocess.run(command,cwd=ROOT,env=env,capture_output=True)
    require(result.returncode==0,"repository Python launcher selects UTF-8 under non-UTF-8 default")
if os.environ.get("PYTHONUTF8")=="1":
    require(sys.flags.utf8_mode==1,"direct hosted Python checks use configured UTF-8 mode")
print("PORTABLE RELEASE WRITERS:",n,"assertions")
