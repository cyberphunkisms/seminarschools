#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Campaign = require('../data/dominusmundi/campaign');
const Review = require('../data/dominusmundi/review');
const { loadDMRules } = require('./lib/dm-session-context');

function prepare(input) {
  if (!input || typeof input !== 'object') throw new Error('Supply a campaign snapshot and review request.');
  if(input.mode==='check_setup'){
    if(input.audience!=='referee')throw new Error('Select the referee audience for setup checking.');
    if(input.setup!==undefined&&(!input.setup||typeof input.setup!=='object'||Array.isArray(input.setup)))throw new Error('Setup must be a record.');
    const {star}=loadDMRules(path.join(__dirname,'..'));
    return Campaign.checkSetup({...input.setup,rules:{id:star.id,version:star.version}});
  }
  const snapshot = typeof input.snapshot === 'string' ? input.snapshot : JSON.stringify(input.snapshot);
  const campaign = Campaign.resumeCampaign(snapshot,input.campaign_id);
  if (['prepare_drafts','accept_drafts'].includes(input.mode) && input.audience !== 'referee') throw new Error('Select the referee audience for draft report preparation or acceptance.');
  if (input.mode === 'delivered_reports') return Review.projectReports(campaign,input.selection);
  if (input.mode === 'prepare_drafts') return Review.prepareDraftReports(campaign,input.draft_request);
  if (input.mode === 'accept_drafts') {
    const accepted=Review.acceptDraftReports(campaign,input.batch,input.approval);
    return {audience:'referee',campaign_id:campaign.id,snapshot:JSON.parse(Campaign.saveCampaign(accepted.campaign)),result:accepted.result};
  }
  if (input.mode !== undefined && input.mode !== 'review') throw new Error('Unknown preparation mode.');
  return Review.reviewInterval(campaign,input.review);
}

if (require.main === module) {
  try {
    if (process.argv.length !== 3) throw new Error('Usage: node scripts/prepare-dm-review.js input.json');
    const packet = prepare(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));
    process.stdout.write(JSON.stringify(packet,null,2)+'\n');
  } catch (error) {
    process.stderr.write(error.message+'\n');process.exitCode=1;
  }
}

module.exports = { prepare };
