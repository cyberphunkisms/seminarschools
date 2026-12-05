import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = await realpath(fileURLToPath(new URL('../', import.meta.url)));
const archive = join(site, 'UPDATE_SOURCES', 'MODULE_TIMELINE_R30');
const installer = join(archive, 'scripts', 'prepare-tutoring-site.mjs');
const required = ['MODULES_KEY', 'MODULES_PASSWORD_PREFIX', 'MODULES_TEACHER_PASSWORD'];
const missing = required.filter(name => !process.env[name]?.trim());
const runtime = 'tutoring-modules.mjs';
const encrypted = 'tutoring-modules.enc';

async function prepare() {
  const publicEntries = await readdir(join(site, 'public'));
  if (publicEntries.some(name => ['private-modules', 'modules', 'moduletimeline'].includes(name.toLowerCase()))) {
    throw new Error('The public directory contains a module route outside the protected function.');
  }
  const functions = join(site, 'netlify', 'functions');
  if (await realpath(functions) !== functions) {
    throw new Error('The tutoring functions directory must be inside the website.');
  }
  const target = join(functions, encrypted);
  const manifest = JSON.parse(await readFile(join(site, 'PACKAGE_CONTENTS_SHA256.json'), 'utf8'));
  const handlerPin = manifest.files.find(file => file.path === 'netlify/functions/' + runtime);
  const handler = await readFile(join(functions, runtime));
  if (!(await lstat(join(functions, runtime))).isFile() || !(await lstat(target)).isFile() ||
      !handlerPin || handlerPin.bytes !== handler.length ||
      handlerPin.sha256 !== createHash('sha256').update(handler).digest('hex')) {
    throw new Error('The current protected handler must match the release manifest.');
  }

  // Run the original source verifier and sealer with its own pinned handler.
  // Commit only the sealed lesson data, leaving the current runtime in place.
  const stage = await mkdtemp(join(functions, '.tutoring-release-'));
  try {
    const stagedFunctions = join(stage, 'netlify', 'functions');
    await mkdir(stagedFunctions, { recursive:true });
    await mkdir(join(stage, 'public'));
    await Promise.all([
      copyFile(join(archive, 'netlify', 'functions', runtime), join(stagedFunctions, runtime)),
      copyFile(target, join(stagedFunctions, encrypted)),
      copyFile(join(site, 'netlify.toml'), join(stage, 'netlify.toml')),
    ]);
    execFileSync(process.execPath, [installer, stage], { stdio: 'inherit' });
    await rename(join(stagedFunctions, encrypted), target);
  } finally {
    await rm(stage, { recursive:true, force:true });
  }
}

if (missing.length === required.length && process.env.CONTEXT !== 'production') {
  console.log('No protected lesson settings supplied for this preview. Keeping the packaged encrypted lesson bundle.');
} else if (missing.length) {
  console.error(`The protected lesson update requires these host settings: ${missing.join(', ')}. The packaged bundle is intact.`);
  process.exitCode = 1;
} else {
  await prepare();
}
