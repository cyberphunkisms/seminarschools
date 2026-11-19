#!/usr/bin/env python3
"""Expose unresolved source observations in a private, deterministic review queue."""
import json
import os
from zoneinfo import ZoneInfo
from polymythcal_public_evidence import review_metadata
import datetime
from pathlib import Path
from atomic_json import write_json_atomic

ROOT = Path(__file__).resolve().parents[1]
document = json.loads((ROOT / 'data/polymyth-seminar-events.json').read_text())
rows = []
for event in document['events']:
    for observation in event.get('source_observations', []):
        if observation.get('status') != 'pending-source-review':
            continue
        rows.append({
            'event_id': event['id'], 'title': event['title'],
            'reviewed_source_url': event.get('source_url'),
            'observation': observation,
            'next_action': 'Check the publisher evidence; preserve the accepted facts until the observation is adjudicated in a dated correction ledger.',
        })
# Age and missing field receipts now reach the same private editorial queue.
release = json.loads((ROOT / 'RELEASE_MANIFEST.json').read_text())
as_of = os.environ.get('SITE_BUILD_DATE') or datetime.datetime.now(ZoneInfo('America/Toronto')).date().isoformat()
public = {}
for name, key in [('browse.json','events'), ('watchlist.json','items')]:
    for record in json.loads((ROOT / 'polymythseminars' / name).read_text()).get(key, []):
        public[record['id']] = record
for event in document['events']:
    record = public.get(event['id'], {})
    review = {**record.get('review', {}), **review_metadata(event, record)}
    due = review.get('due_on')
    missing_receipt = review.get('field_support') != 'documented'
    if missing_receipt or not due or due < as_of:
        start = str(event.get('date') or '')[:10]
        available_state = event.get('lifecycle_status') not in {'cancelled','paused','sold-out','registration-closed','archived','postponed','superseded','missing-on-source'}
        near_deadline = record.get('temporal',{}).get('type') != 'undated' and available_state and event.get('record_kind') == 'opportunity' and as_of <= start <= (datetime.date.fromisoformat(as_of) + datetime.timedelta(days=30)).isoformat()
        priority = 0 if near_deadline else 1 if record.get('temporal',{}).get('type') == 'undated' else 2 if available_state and start >= as_of else 3
        rows.append({'event_id': event['id'], 'title': event['title'],
                     'reviewed_source_url': event.get('source_url'),
                     'priority': priority, 'checked_on': record.get('checked_on'), 'due_on': due,
                     'cadence_days': review.get('cadence_days'),
                     'issues': (["field-evidence-needed"] if missing_receipt else []) + (["review-overdue"] if not due or due < as_of else []),
                     'next_action': 'Check current organizer evidence and record the exact supported fields. Keep all previous evidence and do not advance the check date without retrieval.'})
rows.sort(key=lambda row: (row.get('priority',0), str(row.get('due_on') or ''), row['event_id'], str(row.get('observation',{}).get('key', ''))))
write_json_atomic(ROOT / 'data/polymythcal-source-review-queue.json', {
    'schema': 'polymythcal-source-review-queue-v1', 'visibility': 'private',
    'as_of': as_of, 'count': len(rows), 'items': rows,
})
print(f'Private source-review queue: {len(rows)} pending observations.')
