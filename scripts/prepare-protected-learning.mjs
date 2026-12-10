import assertReviewedCgc1w from './lib/verify-public-cgc1w.cjs';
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

async function verifyReleasedResources() {
  const reviewed = assertReviewedCgc1w(site);
  const functions = join(site, 'netlify', 'functions');
  if (await realpath(functions) !== functions) {
    throw new Error('The tutoring functions directory must be inside the website.');
  }
  const manifest = JSON.parse(await readFile(join(site, 'PACKAGE_CONTENTS_SHA256.json'), 'utf8'));
  for (const name of [runtime, encrypted]) {
    const p = join(functions, name);
    const file = await readFile(p);
    const record = name === runtime ? reviewed.routing_handler
      : manifest.files.find(row => row.path === 'netlify/functions/' + name);
    if (!(await lstat(p)).isFile() || record?.bytes !== file.length ||
        record.sha256 !== createHash('sha256').update(file).digest('hex')) {
      throw new Error('Packaged tutoring resources must match the release manifest.');
    }
  }
  const routing = reviewed.routing_handler.routes;
  if (routing) {
    const file = await readFile(join(site, routing.path));
    if (file.length !== routing.bytes || createHash('sha256').update(file).digest('hex') !== routing.sha256) {
      throw new Error('Tutoring route list differs from its build record.');
    }
  }
  return functions;
}

async function prepare(functions) {
  const target = join(functions, encrypted);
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


const functions = await verifyReleasedResources();
if (missing.length) {
  console.log('Publishing reviewed student lessons with the existing encrypted tutoring bundle.');
} else {
  await prepare(functions);
}
