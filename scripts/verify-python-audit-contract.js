#!/usr/bin/env node
'use strict';

/** Keeps portable gates browser-free and current Chromium evidence reproducible. */
const fs = require('fs');
const path = require('path');
const crypto = require('node:crypto');
const digest = text => crypto.createHash('sha256').update(text).digest('hex');

const ROOT = path.resolve(__dirname, '..');
const failures = [];
function read(relative) {
  try {
    return fs.readFileSync(path.join(ROOT, relative), 'utf8');
  } catch {
    failures.push(`${relative} is missing`);
    return '';
  }
}
function check(condition, message) {
  if (!condition) failures.push(message);
}

const requirements = read('requirements-audit.txt');
const auditLock = read('requirements-audit.lock');
const polymythcalValidator = read('scripts/validate-polymythcal.py');
for (const dependency of [
  'beautifulsoup4',
  'icalendar',
  'jsonschema',
  'openpyxl',
  'playwright',
  'python-dateutil',
  'requests',
]) {
  const escaped = dependency.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  check(
    new RegExp(`^${escaped}==[^\\s]+$`, 'm').test(requirements),
    `${dependency} is not pinned in requirements-audit.txt`,
  );
}
const lockedPins = [...auditLock.matchAll(/^([A-Za-z0-9_.-]+)==([^\s\\]+)\s+\\$/gm)];
const lockedHashes = [...auditLock.matchAll(/^\s+--hash=sha256:([a-f0-9]{64})(?:\s+\\)?$/gm)];
// Reviewed source rendering runtime (64f37a11e): fonttools and Pillow
// added 2 pins and 18 hashed artifacts. Keep the complete reviewed lock bound.
check(lockedPins.length === 24, `requirements-audit.lock has ${lockedPins.length} resolved pins, expected 24`);
check(lockedHashes.length === 350, `requirements-audit.lock has ${lockedHashes.length} artifact hashes, expected 350`);
check(digest(auditLock)==='a3b429662f7dc91f687f8d526f319446910bedd0bc94045b10c9ab262a8f96a6','Reviewed audit lock exact bytes changed');
for(const [name,version] of [['fonttools','4.61.1'],['pillow','12.3.0']]) {
 check(lockedPins.some(p=>p[1]===name&&p[2]===version),'Missing reviewed source rendering runtime '+name);
}
const readerLock=read('requirements-readers.lock');
check(digest(readerLock)==='5cfa55df89aa6d4ec30aef70968bb133b82bd602b45048a6e59b6b13b57b532d','Reviewed reader lock exact bytes changed');
const nativeLock=read('requirements-native.lock');
const nativeRows=nativeLock.split('\n').filter(l=>l.trim()&&!l.startsWith('#'));
const nativePinNames=['beautifulsoup4','charset-normalizer','numpy','pillow','pymupdf','pypdf','qrcode','reportlab','soupsieve','typing-extensions','zxing-cpp'];
check(nativeRows.length===nativePinNames.length&&nativeRows.every((l,i)=>new RegExp('^'+nativePinNames[i]+'==[^\\s]+ --hash=sha256:[a-f0-9]{64}$').test(l)),'Native Linux wheel lock has missing, extra, unpinned or unhashed dependency');
check(digest(nativeLock)==='0cf05e90184146992317564cd7b598bef491fc5ad655c08689511e4cd3713e49','Reviewed native wheel lock exact bytes changed');

check(!/(?:^|\n)(?!\s*#)(?!\s*$)(?![A-Za-z0-9_.-]+==[^\s\\]+\s+\\$)(?!\s+--hash=sha256:[a-f0-9]{64}(?:\s+\\)?$).+/m.test(auditLock), 'requirements-audit.lock contains an unsupported unhashed line');
check(
  /^jsonschema==4\.24\.0$/m.test(requirements),
  'requirements-audit.txt does not pin the jsonschema version required by the Polymythcal validator',
);
check(
  /^jsonschema==4\.24\.0\s+\\$/m.test(auditLock),
  'requirements-audit.lock does not resolve the pinned jsonschema dependency',
);
check(
  /^from jsonschema import Draft202012Validator$/m.test(polymythcalValidator),
  'the Polymythcal validator no longer exposes the jsonschema dependency covered by this contract',
);

const netlify = read('netlify.toml');
const netlifyInstall = 'python3 -m pip install --disable-pip-version-check --no-input --only-binary=:all: --require-hashes --requirement requirements-native.lock --force-reinstall';
const netlifyBuildCommand = netlify.match(/^\s*command\s*=\s*"([^"]+)"\s*$/m)?.[1] || '';
const nativeStages=netlifyBuildCommand.split(' && ');
check(nativeStages.filter(s=>s.includes('-m pip install')).length===1&&nativeStages[3]===netlifyInstall&&nativeStages.indexOf('npm run verify:qr-all')>3,'Netlify must install the exact native wheel lock once before PDF/QR and teaching publishers');
const nativeRunner=read('scripts/run-native-release-build.py');
check(nativeRunner.includes('venv.EnvBuilder(with_pip=True).create(temporary)')&&nativeRunner.includes("env.pop('PYTHONPATH',None)")&&nativeRunner.includes("env['PYTHON_BIN']='python3'"),'Native browser assurance must not inherit the editable audit interpreter or site packages');
const browserWorkflow=read('.github/workflows/browser-assurance.yml');
check((browserWorkflow.match(/cache-dependency-path: requirements-native\.lock/g)||[]).length===3&&!browserWorkflow.includes('requirements-audit.lock')&&!browserWorkflow.includes('requirements-readers.lock')&&!browserWorkflow.includes('-m pip install'),'Browser jobs must cache the native lock and let the exact host build handle its sole isolated install');
const qrWorkflow=read('.github/workflows/verify-pdf-qr.yml');
check(qrWorkflow.includes('run: '+netlifyInstall)&&qrWorkflow.indexOf('run: '+netlifyInstall)<qrWorkflow.indexOf('run: npm run verify:qr-all'),'PDF/QR workflow must use the identical native wheels');

const netlifyEnvironmentMarker = '[build.environment]';
const environmentStart = netlify.indexOf(netlifyEnvironmentMarker);
let netlifyEnvironment = '';
if (environmentStart >= 0) {
  const environmentTail = netlify.slice(environmentStart + netlifyEnvironmentMarker.length);
  const nextSection = environmentTail.search(/^\s*\[/m);
  netlifyEnvironment = nextSection >= 0
    ? environmentTail.slice(0, nextSection)
    : environmentTail;
}
check(
  /^\s*PYTHON_VERSION\s*=\s*"3\.12\.13"\s*$/m.test(netlifyEnvironment),
  'Netlify is not pinned to the repository-tested Python 3.12.13 runtime',
);
check(
  /^\s*PYTHON_BIN\s*=\s*"python3"\s*$/m.test(netlifyEnvironment),
  'Netlify does not couple scripts/run-python.js to the interpreter used for dependency installation',
);

const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));
check(pkg.devDependencies?.playwright === '1.61.1', 'Playwright is not pinned in package.json');
check(
  lock.packages?.['']?.devDependencies?.playwright === '1.61.1',
  'Playwright is not pinned in the package-lock root',
);
check(
  pkg.scripts?.['audit:audit45-browser'] === 'node scripts/audit45-translation-browser.js',
  'Audit 45 browser command is not exposed correctly',
);
check(
  pkg.scripts?.['verify:audit45-current-browser-evidence']
    === 'node scripts/verify-audit45-browser-evidence.js',
  'Audit 45 current evidence verifier is not exposed correctly',
);
check(
  pkg.scripts?.['verify:frozen-audit43'] === 'node scripts/verify-frozen-audit43.js',
  'frozen Audit 43 evidence is not exposed through its read-only verifier',
);
for (const historicalWriter of [
  'apply:audit42-release-stamp',
  'apply:audit43-release-stamp',
  'audit:audit42-inherited-browser',
  'audit:audit42-multimode',
  'audit:audit43-browser',
  'build:audit42-site-inventory',
  'build:audit43-continuity',
  'verify:audit43-current-browser-evidence',
]) {
  check(!pkg.scripts?.[historicalWriter], `historical writer remains exposed: ${historicalWriter}`);
}

const runner = read('scripts/verify-all-runner.js');
check(runner.includes('verify-python-audit-contract.js'), 'verify:all omits this contract');
check(runner.includes('verify-frozen-audit43.js'), 'verify:all omits frozen Audit 43');
check(runner.includes('verify-audit45-browser-evidence.js'), 'verify:all omits Audit 45 evidence');
check(runner.includes('verify-audit48-browser-program.js'), 'verify:all omits Audit 48 browser program gate');
check(runner.includes('verify-polymythcal-calendar-clients.py'), 'verify:all omits Audit 48 calendar clients');
check(runner.includes('verify_audit48_live_harvest.py'), 'verify:all omits Audit 48 live evidence');
check(
  !/audit45-translation-browser\.js|audit48-cross-engine-browser\.js|audit43-approved-browser\.py|run-audit(?:38|39|40|41|42-inherited)-browser/.test(runner),
  'verify:all directly invokes a historical evidence-producing browser program',
);
check(
  runner.includes('verify-visible-geometry-browser.mjs'),
  'verify:all omits the current computed-render geometry gate',
);

const workflow = read('.github/workflows/predeploy.yml');
const portableVerification = 'npm run verify:repository:built';
const lockedInstall = 'npm ci --include=dev --no-audit --no-fund';
const auditInstall='python -m pip install --disable-pip-version-check --require-hashes --requirement requirements-audit.lock --requirement requirements-readers.lock';
check(
  workflow.includes('npm run verify:audit48-calendar-clients'),
  'predeploy omits portable cross-platform Audit 48 calendar verification',
);
const jobNames=['clean-build','tracked-public-regression','full-audit'];
const bodyByName=Object.fromEntries(jobNames.map((name,i)=>{
 const start=workflow.indexOf('  '+name+':\n'),end=i+1<jobNames.length?workflow.indexOf('  '+jobNames[i+1]+':\n'):workflow.length;
 return [name,start>=0&&end>start?workflow.slice(start,end):''];
}));
for(const [name,body] of Object.entries(bodyByName)){
 check(body.split('run: '+lockedInstall).length===2, name+' must install development dependencies exactly once with npm ci');
 check(body.split('run: '+auditInstall).length===2,name+' must install both hash-locked editable Python requirements exactly once');
 check(/cache-dependency-path: \|\n +requirements-audit\.lock\n +requirements-readers\.lock/.test(body),name+' must cache both editable locks');
}
check(bodyByName['full-audit'].indexOf('run: '+lockedInstall)<bodyByName['full-audit'].indexOf(portableVerification)&&bodyByName['full-audit'].indexOf('run: '+auditInstall)<bodyByName['full-audit'].indexOf(portableVerification),'Locked JavaScript and Python dependencies must precede full portable verification');
check(
  !workflow.includes('npm install --no-save --package-lock=false --ignore-scripts playwright@1.61.1'),
  'predeploy retains the redundant second Playwright package install',
);
const chromiumInstall = 'npx playwright install --with-deps chromium';
check(workflow.includes(chromiumInstall), `predeploy omits ${chromiumInstall}`);
check(
  workflow.indexOf(chromiumInstall) < workflow.indexOf(portableVerification),
  `${chromiumInstall} does not run before the full verifier's computed-render geometry gate`,
);
for (const command of [
  'npm run audit:audit45-browser',
  'npm run verify:audit45-current-browser-evidence',
]) {
  check(workflow.includes(command), `predeploy omits ${command}`);
  check(
    workflow.indexOf(command) > workflow.indexOf(portableVerification),
    `${command} runs before portable verification`,
  );
}
check(
  workflow.indexOf('npm run verify:audit45-current-browser-evidence')
    > workflow.indexOf('npm run audit:audit45-browser'),
  'Audit 45 evidence is verified before fresh browser generation',
);
for (const historicalCommand of [
  'python scripts/audit43-approved-browser.py',
  'npm run verify:audit43-current-browser-evidence',
  'python scripts/run-audit42-inherited-browser-all.py',
  'python scripts/audit42-multimode-browser.py',
]) {
  check(!workflow.includes(historicalCommand), `predeploy executes ${historicalCommand}`);
}

const current = read('scripts/audit45-translation-browser.js');
for (const token of [
  'seminar-schools-audit45-translation-browser-v1',
  'Leizu French home desktop',
  'Polymythcal French home desktop',
  'Saul Persian archive mobile',
  'Teacher Resources source-language finder desktop',
  'BB Simplified Chinese Why essay mobile',
  'document has no horizontal overflow',
  'CLS is at or below 0.1',
  'no page exceptions',
  'no failed local responses',
  'source_program_sha256',
  'external_requests',
]) {
  check(current.includes(token), `Audit 45 browser program is missing ${token}`);
}
const evidenceVerifier = read('scripts/verify-audit45-browser-evidence.js');
for (const token of [
  'checks.length >= 110',
  'expectedLabels.length',
  'source_program_sha256',
  'report.generated_at === manifest.generated_at',
  'metric.documentOverflow',
  'metric.visibleH1',
]) {
  check(evidenceVerifier.includes(token), `Audit 45 evidence verifier is missing ${token}`);
}

if (failures.length) {
  console.error(`PYTHON/BROWSER AUDIT CONTRACT CHECK FAILED (${failures.length})`);
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}
console.log(
  'PYTHON/BROWSER AUDIT CONTRACT CHECK PASSED — historical evidence-producing browser programs stay external, '
  + 'lock-pinned Playwright is installed once before the current computed-render geometry gate, Audit 45 owns fresh Chromium evidence, '
  + 'Audit 48 keeps cross-engine execution outside portable gates, and Audit 43 remains immutable.',
);
