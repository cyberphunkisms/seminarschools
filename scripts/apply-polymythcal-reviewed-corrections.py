#!/usr/bin/env python3
"""Apply source-reviewed field and identity corrections after imports.

The dated ledger preserves complete predecessor records and source evidence.
Its fixed review date is never advanced by rebuilding or harvesting.
"""
import argparse
import json
import re
from datetime import datetime
import os
import time
from pathlib import Path
from atomic_json import write_text_atomic

def same_instant(left, right):
    if left == right:
        return True
    try:
        return datetime.fromisoformat(str(left).replace('Z', '+00:00')) == datetime.fromisoformat(str(right).replace('Z', '+00:00'))
    except (TypeError, ValueError):
        return False


ROOT = Path(__file__).resolve().parents[1]


def load_reviews(reviewed_on=None):
    if reviewed_on:
        paths = [ROOT / 'data' / f'polymythcal-reviewed-corrections-{reviewed_on}.json']
    else:
        paths = sorted((ROOT / 'data').glob('polymythcal-reviewed-corrections-????-??-??.json'))
    return [json.loads(path.read_text(encoding='utf-8')) for path in paths]


def apply_reviews(payload, ledgers):
    records = {record['id']: dict(record) for record in payload['events']}
    moved = {old: current for ledger in ledgers for old, current in ledger['identity_migrations'].items()}
    for ledger in ledgers:
        for identifier, fields in ledger['corrections'].items():
            if identifier not in records:
                if moved.get(identifier) in records:
                    # A later reviewed migration already retired this record.
                    continue
                raise ValueError(f'Reviewed record missing: {identifier}')
            record = records[identifier]
            # A later genuinely checked record takes precedence.
            if str(record.get('last_checked_at') or '')[:10] <= ledger['reviewed_on']:
                record.update(fields)
                if isinstance(record.get('previous_dates'), list):
                    record['previous_dates'] = [
                        date for date in record['previous_dates'] if not same_instant(date, record.get('date'))
                    ]
        for old, current in ledger['identity_migrations'].items():
            winner = records[current]
            predecessor = records.pop(old, ledger['pre_correction_records'][old])
            old_aliases = [old, predecessor.get('identity_key') or old]
            winner['legacy_ids'] = sorted(set(winner.get('legacy_ids', []) + old_aliases))
            date = str(predecessor.get('date') or '')
            if date and old not in ledger.get('watch_aliases_without_schedule', []) and not same_instant(date, winner.get('date')):
                winner['previous_dates'] = sorted(set(winner.get('previous_dates', []) + [date]))
            for child in records.values():
                if child.get('parent_id') == old:
                    if child is winner:
                        raise ValueError(f'Reviewed migration would make {current} its own parent')
                    child['parent_id'] = current
    result = {**payload, 'events': list(records.values())}
    for key in ('count', '_total_events'):
        if key in result:
            result[key] = len(records)
    return result


def mark_superseded_seeds(ledgers, payload):
    """Keep the source rows, but do not harvest a reviewed predecessor again."""
    path = ROOT / 'data' / 'manual-events.json'
    manual = json.loads(path.read_text(encoding='utf-8'))
    by_id = {row['id']: row for row in payload['events']}
    moved = {old: new for ledger in ledgers for old, new in ledger['identity_migrations'].items()}
    changed = False
    for row in manual['events']:
        old = row.get('id')
        if old not in moved:
            continue
        new = moved[old]
        if old in by_id or old not in by_id[new].get('legacy_ids', []):
            raise ValueError(f'Unresolved reviewed predecessor: {old}')
        if row.get('superseded_by') and row['superseded_by'] != new:
            raise ValueError(f'Conflicting manual successor for {old}')
        if row.get('superseded_by') != new:
            row['superseded_by'] = new
            changed = True
    if changed:
        write_text_atomic(path, json.dumps(manual, ensure_ascii=False, indent=2) + "\n")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--reviewed-on', help='Apply only this dated ledger to a current release.')
    args = parser.parse_args()
    if args.reviewed_on and not re.fullmatch(r'\d{4}-\d{2}-\d{2}', args.reviewed_on):
        parser.error('--reviewed-on expects YYYY-MM-DD')
    ledgers = load_reviews(args.reviewed_on)
    master = ROOT / 'data/polymyth-seminar-events.json'
    mirror = ROOT / 'polymythseminars/events.json'
    payload = apply_reviews(json.loads(master.read_text(encoding='utf-8')), ledgers)
    mark_superseded_seeds(ledgers, payload)
    text = json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + '\n'
    for target in (master, mirror):
        if target.read_text(encoding='utf-8') != text:
            prior_mtime = target.stat().st_mtime
            write_text_atomic(target, text)
            # Keep an earlier build overlay from replacing corrected source bytes.
            if prior_mtime > time.time() + 60:
                os.utime(target, (prior_mtime + 2, prior_mtime + 2))
    aliases = sum(len(ledger['identity_migrations']) for ledger in ledgers)
    print(f"Reviewed corrections applied from {len(ledgers)} dated ledgers; {len(payload['events'])} distinct records, {aliases} preserved identity aliases.")


if __name__ == '__main__':
    main()
