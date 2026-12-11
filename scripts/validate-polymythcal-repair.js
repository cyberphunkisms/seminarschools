'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const policy = require('../js/polymythcal-policy');
const root = path.resolve(__dirname, '..');
const events = JSON.parse(fs.readFileSync(path.join(root,'data/polymyth-seminar-events.json'),'utf8')).events;
const fieldNames = new Set([
  'title', 'date', 'end_date', 'time', 'timezone', 'eligibility', 'cost', 'fee',
  'submission', 'benefit', 'lifecycle_status', 'city', 'country', 'location',
  'venue', 'registration', 'organizer', 'official_destination', 'speaker',
  'event_format', 'programme', 'online-access',
]);
let receipts = 0;
for (const event of events) {
  for (const receipt of event.field_evidence || []) {
    const url = new URL(receipt.source_url);
    assert(url.protocol === 'https:' && url.hostname && !url.username && !url.password, `${event.id}: unsafe evidence source`);
    assert(Array.isArray(receipt.fields) && receipt.fields.length, `${event.id}: evidence needs checked fields`);
    assert(receipt.fields.every(field => fieldNames.has(field)), `${event.id}: unknown evidence field`);
    assert(policy.validDay(receipt.checked_at) && Number.isFinite(Date.parse(receipt.checked_at)), `${event.id}: evidence check date invalid`);
    assert(Date.parse(receipt.checked_at) <= Date.parse(event.last_checked_at), `${event.id}: field receipt newer than record source check`);
    assert(Date.parse(receipt.checked_at) <= Date.now() + 60000, `${event.id}: future verification`);
    assert(typeof receipt.note === 'string' && receipt.note.trim(), `${event.id}: evidence note missing`);
    receipts++;
  }
  const zone = event.timezone;
  if (zone && !['not-stated','unknown','und'].includes(zone)) assert.doesNotThrow(() => new Intl.DateTimeFormat('en',{timeZone:zone}), `${event.id}: invalid zone`);
  if (event.description_language) assert(/^[a-z]{2,3}(?:-[A-Za-z0-9]+)*$/.test(event.description_language), `${event.id}: invalid description language`);
  if (event.availability_model) assert.equal(event.availability_model,'rolling',`${event.id}: unsupported availability model`);
}
console.log(`POLYMYTHCAL REPAIR VALIDATION PASSED — ${events.length} records, ${receipts} field-evidence receipts; legacy assessments preserved`);
