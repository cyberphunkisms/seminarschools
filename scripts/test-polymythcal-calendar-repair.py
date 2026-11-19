"""Parse shipped calendar files and validate temporal/lifecycle invariants."""
import datetime
import json
from pathlib import Path
from icalendar import Calendar

ROOT = Path(__file__).resolve().parents[1]
canonical = json.loads((ROOT/'data/polymyth-seminar-events.json').read_text())['events']
records = {event['id']:event for event in canonical}
count = occurrences = 0
for path in (ROOT/'polymythseminars').rglob('*.ics'):
    raw = path.read_bytes()
    assert all(len(line) <= 75 for line in raw.splitlines()), f'{path}: UTF-8 line folding exceeds 75 octets'
    calendar = Calendar.from_ical(raw)
    count += 1
    items = calendar.walk('VEVENT')
    source = records.get(path.stem) if path.parent.name == 'ics' else None
    if source and source.get('availability_model') == 'rolling':
        assert not items, f'{path}: rolling marker became a fixed event'
    for item in items:
        occurrences += 1
        assert item.get('UID') and item.get('DTSTART'), f'{path}: missing stable identity/start'
        start = item.decoded('DTSTART')
        end = item.decoded('DTEND') if item.get('DTEND') else None
        if end is not None:
            assert end > start, f'{path}: end must follow start; all-day ends are exclusive'
        if source and source.get('lifecycle_status') == 'cancelled':
            assert str(item.get('STATUS')) == 'CANCELLED', f'{path}: cancellation lost'
        if source and source.get('record_kind') == 'opportunity' and source.get('time_precision') != 'exact':
            assert isinstance(start,datetime.date) and not isinstance(start,datetime.datetime), f'{path}: unpublished clock invented'
        if source:
            assert 'Last recorded source check:' in str(item.get('DESCRIPTION')), f'{path}: missing evidence qualification'
            assert str(item.get('URL')).endswith('/'+source['id']+'/'), f'{path}: public identity changed'
print(f'CALENDAR REPAIR PASSED — {count} calendars, {occurrences} events; folding, identifiers, ranges, unknown clocks, rolling and cancellations')

import xml.etree.ElementTree as ET
watches = json.loads((ROOT/'polymythseminars/watchlist.json').read_text())['items']
for watch in watches:
    root = ET.parse(ROOT/'polymythseminars/watches'/(watch['id']+'.xml')).getroot()
    assert root.tag == 'rss' and root.findtext('channel/item/guid'), watch['id']
    assert root.findtext('channel/item/link').endswith('/'+watch['id']+'/'), watch['id']
    assert root.find('channel/item/startDate') is None, watch['id']
print(f'WATCH RSS PASSED — {len(watches)} undated subscriptions; stable identities and safe public projections')
