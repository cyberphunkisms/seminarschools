#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {checkTrial} = require('../data/dominusmundi/play-readiness');
try {
  const trial=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/dominusmundi/playtests/river-people-strategy-v1.json'),'utf8'));
  const result=checkTrial(trial);
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
  if(result.status!=='ready')process.exitCode=2;
} catch(error){process.stderr.write(error.message+'\n');process.exitCode=1;}
