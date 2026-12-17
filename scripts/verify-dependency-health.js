#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = file => JSON.parse(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'));
const pkg = read('package.json');
const lock = read('package-lock.json');
const required = ['@netlify/blobs', '@netlify/identity'];
const exact = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const failures = [];
for (const [name, deps] of [['package.json', pkg.dependencies], ['package-lock.json', lock.packages?.['']?.dependencies]]) {
  if (JSON.stringify(Object.keys(deps || {}).sort()) !== JSON.stringify(required)) {
    failures.push(name + ' must declare exactly ' + required.join(' and '));
  }
}
for (const name of required) {
  const declared = pkg.dependencies?.[name];
  const entry = lock.packages?.['node_modules/' + name];
  if (!exact.test(declared || '')) failures.push(name + ' must use an exact version');
  if (lock.packages?.['']?.dependencies?.[name] !== declared) failures.push(name + ' differs in the lockfile root');
  if (!entry || entry.version !== declared) failures.push(name + ' must match its installed version');
  if (!/^https:\/\/registry\.npmjs\.org\//.test(entry?.resolved || '')) failures.push(name + ' must resolve from the public npm registry');
  if (!/^sha512-[A-Za-z0-9+/]{86}==$/.test(entry?.integrity || '')) failures.push(name + ' must have a SHA-512 integrity digest');
}
if (failures.length) {
  console.error('DEPENDENCY HEALTH CONTRACT FAILED');
  for (const failure of failures) console.error(' - ' + failure);
  process.exit(1);
}
console.log('DEPENDENCY HEALTH CONTRACT PASSED — ' + required.map(k => k + ' ' + pkg.dependencies[k]).join(', '));
