#!/usr/bin/env python3
"""Bounded DM allocation checks. No clock advancement or automatic outcomes.

Setup weights describe shares of one fixed effort budget. Live reservations
use explicit half-open intervals and caller-supplied, non-overlapping pools.
The referee must verify authority, access, skills, uncertainty and pool identity.
"""
import json
import math
import sys
from fractions import Fraction


def number(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError('Expected a finite nonnegative number')
    if not math.isfinite(value) or value < 0:
        raise ValueError('Expected a finite nonnegative number')
    return Fraction(str(value))


def setup_allocation(choice_ids, weights=None, absolute_shares=None):
    """No selection grants population, skills, stock, access or elapsed time."""
    ids = list(choice_ids)
    if len(set(ids)) != len(ids):
        raise ValueError('Duplicate choice identifier')
    if absolute_shares is not None:
        if weights is not None or set(absolute_shares) - set(ids):
            raise ValueError('Use either relative weights or absolute shares of offered choices')
        shares = {key: number(value) for key, value in absolute_shares.items()}
        total = sum(shares.values(), Fraction())
        if total > 1:
            raise ValueError('Absolute allocation exceeds the shared effort budget')
        return {'status': 'allocated' if total else 'uncommitted', 'budget': 1,
                'allocated': str(total), 'unassigned': str(1-total),
                'shares': {key: str(value) for key, value in shares.items()},
                'resource_grants': {}, 'elapsed_time': 0}
    if weights is None:
        return {'status': 'allocation_needed' if ids else 'uncommitted',
                'selected_ids': ids, 'budget': 1, 'allocated': 0,
                'shares': {}, 'resource_grants': {}, 'elapsed_time': 0}
    if not isinstance(weights, dict) or set(weights) - set(ids):
        raise ValueError('Weights must refer to offered choices')
    values = {key: number(value) for key, value in weights.items()}
    total = sum(values.values(), Fraction())
    shares = {key: value / total for key, value in values.items()} if total else {}
    return {'status': 'allocated' if total else 'uncommitted',
            'budget': 1, 'allocated': 1 if total else 0,
            'shares': {key: str(value) for key, value in shares.items()},
            'weight_sum': str(total), 'resource_grants': {}, 'elapsed_time': 0}


def check_schedule(model):
    """Feasibility only. All amounts, durations and thresholds are scenario inputs."""
    errors = []
    pools = {key: number(value) for key, value in model['capacity'].items()}
    stock = {key: number(value) for key, value in model.get('stock', {}).items()}
    horizon = number(model['horizon'])
    tasks = model.get('reserved', []) + model.get('proposed', [])
    by_id = {}
    reservations = []
    used_stock = {}
    for task in tasks:
        ident = task['id']
        if ident in by_id:
            raise ValueError('Duplicate task identifier')
        start, end = number(task['start']), number(task['end'])
        if end <= start:
            raise ValueError('Work requires a positive duration')
        if end > horizon:
            errors.append({'task': ident, 'reason': 'outside_time_budget'})
        if 'deadline' in task and end > number(task['deadline']):
            errors.append({'task': ident, 'reason': 'missed_deadline'})
        claims = {key: number(value) for key, value in task.get('uses', {}).items()}
        if not claims:
            raise ValueError('Task needs explicit resource claims')
        for key, amount in claims.items():
            if key not in pools:
                errors.append({'task': ident, 'resource': key, 'reason': 'unknown_capacity'})
            reservations.append((key, start, end, amount, ident))
        for key, amount in task.get('minimum', {}).items():
            if not task.get('minimum_basis'):
                raise ValueError('A minimum requires a stated scenario or evidence basis')
            if claims.get(key, 0) < number(amount):
                errors.append({'task': ident, 'resource': key, 'reason': 'below_stated_minimum'})
        for key, amount in task.get('consumes', {}).items():
            used_stock[key] = used_stock.get(key, Fraction()) + number(amount)
        by_id[ident] = (start, end, task)
    for ident, (start, end, task) in by_id.items():
        for prerequisite in task.get('after', []):
            if prerequisite not in by_id or by_id[prerequisite][1] > start:
                errors.append({'task': ident, 'reason': 'prerequisite_not_ready',
                               'prerequisite': prerequisite})
    peaks = {}
    effort = {}
    for key, capacity in pools.items():
        claims = [r for r in reservations if r[0] == key]
        moments = sorted({r[1] for r in claims} | {r[2] for r in claims})
        peak = Fraction()
        effort[key] = str(sum((r[2] - r[1]) * r[3] for r in claims))
        for moment in moments:
            active = [r for r in claims if r[1] <= moment < r[2]]
            amount = sum((r[3] for r in active), Fraction())
            peak = max(peak, amount)
            if amount > capacity:
                errors.append({'resource': key, 'at': str(moment),
                               'reason': 'overbooked', 'tasks': [r[4] for r in active],
                               'requested': str(amount), 'available': str(capacity)})
        peaks[key] = str(peak)
    for key, amount in used_stock.items():
        if key not in stock or amount > stock[key]:
            errors.append({'resource': key, 'reason': 'insufficient_stock',
                           'requested': str(amount), 'available': str(stock.get(key, 0))})
    return {'feasible': not errors, 'errors': errors, 'peak_use': peaks,
            'resource_time': effort, 'consumed': {k: str(v) for k, v in used_stock.items()},
            'scope': 'Reservation feasibility only. No outcome or campaign mutation.'}


def main():
    value = json.load(sys.stdin)
    if value['mode'] == 'setup':
        result = setup_allocation(value['choice_ids'], value.get('weights'), value.get('absolute_shares'))
    elif value['mode'] == 'schedule':
        result = check_schedule(value)
    else:
        raise ValueError('Unknown mode')
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    main()
