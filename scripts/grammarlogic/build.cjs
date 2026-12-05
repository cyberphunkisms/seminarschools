'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const windows = process.platform === 'win32';
const python = process.env.PYTHON_BIN || (windows ? 'python' : 'python3');
const options = {stdio:'inherit',env:{...process.env,PYTHONUTF8:'1'}};
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-grammarlogic-'));
try {
  const lock=path.join(__dirname,'requirements.lock');
  const requirements=fs.readFileSync(lock,'utf8').split('\n').filter(line=>/^[a-zA-Z]/.test(line)).map(line=>line.split(' ')[0]);
  const installed="import importlib.metadata as m, sys; sys.exit(any(m.version(r.split('==')[0]) != r.split('==')[1] for r in sys.argv[1:]))";
  let executable=python;
  try {execFileSync(python,['-c',installed,...requirements],{stdio:'ignore'});}
  catch {
    const venv=path.join(directory,'venv');
    execFileSync(python,['-m','venv',venv],options);
    executable=windows ? path.join(venv,'Scripts','python.exe') : path.join(venv,'bin','python');
    execFileSync(executable,['-m','pip','install','--disable-pip-version-check','--require-hashes','--only-binary=:all:','-r',lock],options);
  }
  execFileSync(executable, [path.join(__dirname, '../run-with-build-lock.py'), '--', executable,
    path.join(__dirname, 'build.py'), path.resolve(__dirname, '../../public/grammarlogic'), directory], options);
} finally {fs.rmSync(directory,{recursive:true,force:true});}
