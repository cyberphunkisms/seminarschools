"""Food orders for one founding episode. The enclosing preview owns the clock."""
from copy import deepcopy


def resolve_provisions_input(selection, amounts, reason, *, keep=None):
    """Attach a read-back of a player's provision orders to a resolved plan.

    Amounts maps 8 or 9 to a number of portions or to a mapping with `portions`
    and optional `food_kind`. Keep specifies stores protected from gifts after
    the camp's own dusk meal. The referee interprets prose and out-of-scope
    proposals; this function cannot silently mark unresolved prose as settled.
    """
    work_resolved = selection.get('status') == 'complete' or (
        selection.get('status') == 'partial' and selection.get('missing') == ['dawn']
    )
    if not work_resolved or selection.get('unresolved_prose') or selection.get('conflicting_letters'):
        raise ValueError('Resolve the requested work and outstanding prose first.')
    if not isinstance(amounts, dict) or not isinstance(reason, str) or not reason.strip():
        raise ValueError('Retain the proposed amounts and reason for the ruling.')
    if keep is not None and not isinstance(keep, dict):
        raise ValueError('Give protected amounts by food kind.')
    result = deepcopy(selection)
    result['provision_ruling'] = {'orders': deepcopy(amounts), 'keep': deepcopy(keep or {}), 'reason': reason}
    return result


def provision_orders(contract, selection):
    requested = selection.get('provisions', [])
    ruling = selection.get('provision_ruling')
    if not requested and ruling is None:
        return [], {}
    configured = contract.get('provisions', {}).get('offers', {})
    if any(handle not in configured for handle in requested):
        raise ValueError('This offer belongs to a different opening or needs a new ruling.')
    orders = {handle: configured[handle]['suggested_portions'] for handle in requested}
    keep = {}
    if ruling is not None:
        if not isinstance(ruling, dict) or not ruling.get('reason') or not isinstance(ruling.get('orders'), dict) or not isinstance(ruling.get('keep'), dict):
            raise ValueError('A different provision plan needs a recorded ruling.')
        orders.update(ruling['orders'])
        keep = ruling['keep']
    world = contract['world']
    known_kinds = {row['kind'] for row in world['food']['batches']}
    known_kinds.update(row['kind'] for row in world['private_prepared_facts']['day_outputs'].values())
    known_kinds.add('smoked_fish')
    for kind, count in keep.items():
        if kind not in known_kinds or type(count) is not int or count < 0:
            raise ValueError('Name a known food and an actual protected quantity.')
    normalized = []
    for handle, offer in configured.items():
        if handle not in orders:
            continue
        order = orders[handle]
        order = order if isinstance(order, dict) else {'portions': order}
        quantity = order.get('portions')
        kind = order.get('food_kind')
        if not set(order) <= {'portions', 'food_kind'} or type(quantity) is not int or not 0 <= quantity <= offer['suggested_portions'] or (kind is not None and kind not in known_kinds):
            raise ValueError('The requested gift or food needs a new local agreement and ruling.')
        if quantity:
            normalized.append((handle, offer, quantity, kind))
    if not set(orders) <= set(configured):
        raise ValueError('A new gift needs its own conditions and timing.')
    return normalized, keep


def _remove(batches, amount, now, usable_through, *, kind=None, keep=None):
    """Remove from a private working copy, using food that keeps long enough."""
    by_kind = {}
    for batch in batches:
        if not batch.get('reserved_by') and batch['ready_at'] <= now <= batch['usable_through']:
            by_kind[batch['kind']] = by_kind.get(batch['kind'], 0) + batch['portions']
    consumed = []
    for batch in sorted(batches, key=lambda item: item['usable_through']):
        food = batch['kind']
        if batch.get('reserved_by') or batch['ready_at'] > now or batch['usable_through'] < usable_through or (kind and kind != food):
            continue
        available = max(0, by_kind[food] - (keep or {}).get(food, 0))
        take = min(amount, batch['portions'], available)
        if take:
            batch['portions'] -= take
            by_kind[food] -= take
            amount -= take
            consumed.append({'batch_id': batch['id'], 'kind': food, 'portions': take})
        if not amount:
            break
    return amount, consumed


_LEGACY_MEALS = {
    'A': [(24, 24, 'moving')],
    'B': [(24, 2, 'scouts'), (30, 22, 'home'), (48, 2, 'scouts')],
    'C': [(30, 24, 'home')],
}


def forecast_provisions(batches, now, dawn, alternatives=None, *, include_home=True):
    """Compare all relevant meals against one shared, unspent ledger."""
    forecast = deepcopy(batches)
    plan = (alternatives or {}).get(dawn, {})
    rows = plan.get('meal_needs')
    if rows is None:
        rows = [dict(hour=hour, portions=portions, party=party)
                for hour, portions, party in _LEGACY_MEALS[dawn]]
    checks = []
    for meal in sorted(rows, key=lambda row: row['hour']):
        if not include_home and meal['party'] == 'home':
            continue
        when, portions = meal['hour'], meal['portions']
        short, _ = _remove(forecast, portions, now, max(now, when))
        checks.append({'needed_by_episode_hour': when, 'required_portions': portions,
                       'shortfall': short, 'party': meal['party']})
    shortfall = sum(row['shortfall'] for row in checks)
    return {'meals': checks, 'shortfall': shortfall, 'effects_reserved': False,
            'status': 'needs_more_provisions' if shortfall else 'provisions_available',
            'includes_home': include_home}


def _own_provisions_fit(batches, now, dawn, alternatives=None):
    return forecast_provisions(batches, now, dawn, alternatives)['shortfall'] == 0


def apply_dusk_provisions(contract, result, *, handles):
    """Execute the specified offers once their actual decision point is reached."""
    if 'provisions' not in contract:
        return {}
    orders, keep = provision_orders(contract, result['selection'])
    world = result['after']
    now = world['episode_hour']
    travellers = world['travellers']
    outcomes = {}
    for handle, offer, quantity, kind in orders:
        if handle not in handles:
            continue
        food = deepcopy(world['food']['batches'])
        shortfall, transferred = _remove(food, quantity, now, offer['usable_through_hour'], kind=kind, keep=keep)
        reason = None
        if not travellers['present']:
            reason = 'The guests have gone.'
        elif result['accounting']['unmet_food'] or shortfall:
            reason = 'Too little usable common food remains after feeding the camp and protecting the stated stores.'
        elif handle == '9' and not _own_provisions_fit(
            food, now, world['dawn_intention'], contract['dawn']['alternatives']
        ):
            reason = 'The households’ condition for a road gift is unmet: their own next meal and any scouts’ food must fit the remaining stores.'
        if reason:
            result['events'].append({'kind': 'offer_pending', 'cause': handle, 'at_hour': now, 'reason': reason, 'portions_transferred': 0})
            outcomes[handle] = {'status': 'blocked', 'reason': reason}
            continue
        world['food']['batches'] = food
        result['accounting']['given'] = result['accounting'].get('given', 0) + quantity
        record = {'kind': offer['kind'], 'cause': handle, 'at_hour': now, 'recipient': 'the visiting travellers', 'shares': transferred, 'portions_transferred': quantity}
        if handle == '8':
            record['witnessed_practice'] = 'The firekeeper names the dead at the shared hearth.'
        result['events'].append(deepcopy(record))
        world['observed_camp_actions'].append(deepcopy(record))
        travellers['hospitality_memory'].append(deepcopy(record))
        outcomes[handle] = {'status': 'given', 'portions': quantity}
    return outcomes
