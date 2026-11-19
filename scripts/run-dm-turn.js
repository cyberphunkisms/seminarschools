#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const Journal = require('../data/dominusmundi/turn-journal');

// One request on stdin. Full records stay in the private journal; output is a
// bounded execution receipt, never a fabricated player-facing scene.
try {
  const input = JSON.parse(fs.readFileSync(0,'utf8'));
  if (!input || typeof input.journal_directory !== 'string' || !input.journal_directory.trim()) throw new Error('Supply a private journal directory.');
  let output;
  if (input.mode === 'initialize') output = Journal.initialize(input.journal_directory, input.campaign, input);
  else if (input.mode === 'commit') output = Journal.commit(input.journal_directory, input.request);
  else if (input.mode === 'verify') {
    if (input.audience !== 'referee') throw new Error('The journal is referee-only.');
    const saved = Journal.verify(input.journal_directory);
    output = {status:'replay_verified', campaign_id:saved.snapshot.id, sequence:saved.sequence,
      last_record_sha256:saved.last_record_sha256, execution_scope:Journal.SCOPE};
  } else throw new Error('Choose initialize, commit or verify.');
  process.stdout.write(JSON.stringify(output,null,2)+'\n');
} catch (error) { process.stderr.write(error.message+'\n'); process.exitCode=1; }
