"""Compile the teaching timeline and semantic paths from reviewed source records."""

import argparse
import csv
from hashlib import sha256
from html import escape
import json
from pathlib import Path
import re
import unicodedata
from urllib.parse import urlsplit

from lxml import html


SUBJECTS = {
    'english': {'label': 'English', 'color': '#84afff'},
    'esl': {'label': 'ESL', 'color': '#5ee6c7'},
    'history': {'label': 'History', 'color': '#f5b96c'},
    'philosophy': {'label': 'Philosophy', 'color': '#c0a6ff'},
    'politics': {'label': 'Politics and Civics', 'color': '#ff8c9b'},
    'law': {'label': 'Law', 'color': '#f1a3d8'},
    'economics': {'label': 'Economics', 'color': '#a2dc75'},
    'sociology': {'label': 'Sociology', 'color': '#78d0f3'},
    'anthropology': {'label': 'Anthropology', 'color': '#e8d48a'},
    'psychology': {'label': 'Psychology', 'color': '#c9d385'},
    'media': {'label': 'Media Studies', 'color': '#ffa589'},
    'art': {'label': 'Visual Art', 'color': '#d6a0f8'},
    'science': {'label': 'Science', 'color': '#91bda4'},
}
PERIODS = [
    {'id': 'ancient', 'label': 'Ancient world', 'caption': 'Before 500 CE', 'from': -100000, 'to': 499},
    {'id': 'medieval', 'label': '500 to 1499', 'caption': '', 'from': 500, 'to': 1499},
    {'id': 'early-modern', 'label': '1500 to 1799', 'caption': '', 'from': 1500, 'to': 1799},
    {'id': 'nineteenth-century', 'label': '1800 to 1899', 'caption': 'Nineteenth century', 'from': 1800, 'to': 1899},
    {'id': 'early-twentieth', 'label': '1900 to 1949', 'caption': 'First half of the twentieth century', 'from': 1900, 'to': 1949},
    {'id': 'late-twentieth', 'label': '1950 to 1999', 'caption': 'Second half of the twentieth century', 'from': 1950, 'to': 1999},
    {'id': 'present', 'label': '2000 onward', 'caption': 'Twenty-first century', 'from': 2000, 'to': 2200},
]
KINDS = {'event', 'setting', 'artifact', 'publication', 'context'}
SLUG = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*\Z')
USP = 'https://teses.usp.br/teses/disponiveis/27/27161/tde-19032024-134746/pt-br.html'
MONTHS = ('january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
          'september', 'october', 'november', 'december')
REVEAL_SOURCES = {5, 37, 43, 46, 52, 53, 54, *range(55, 68)}


def read_json(path):
    return json.loads(path.read_text())


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')


def normalize(text):
    return ''.join(c for c in unicodedata.normalize('NFD', text.lower()) if not unicodedata.combining(c))


def verify_source(source):
    assert source['title'].strip()
    url = urlsplit(source['url'])
    assert (url.scheme == 'https' and url.netloc or
            not url.scheme and not url.netloc and url.path.startswith('/')), source


def timeline_corrections(early):
    by_id = {row['id']: row for row in early}
    voyages = by_id[12]['anchors'][0]
    voyages.update(start=1501, end=1866, label='Voyage estimates for the transatlantic slave trade',
                   source={'title': 'SlaveVoyages estimates, 1501 to 1866',
                           'url': 'https://www.slavevoyages.org/assessment/estimates'})
    voyages.pop('display', None)
    for module, date, label, locator in [
        (18, 'November 1960', 'Story setting of the fictional Kodak pitch', 'p. 197'),
        (20, 'April to May 1965', 'Story setting of the fictional Life Cereal pitch', 'p. 201'),
    ]:
        row = by_id[module]
        if not any(a['label'] == label for a in row['anchors']):
            for item in row['anchors']:
                item['primary'] = False
            row['anchors'].append({
                'start': 1960 if module == 18 else 1965,
                'display': date, 'label': label, 'kind': 'setting', 'primary': True,
                'source': {'title': f'Giancarlo Casellato Gozzi, USP doctoral thesis, Anexo II, {locator}', 'url': USP},
            })
            row['description'] = ('Compare slogans and trace who develops each line in the fictional pitch.' if module == 20
                                  else 'Compare what a projector can demonstrate with what the photos make the buyer imagine.')


def verify_entry(entry):
    assert entry['subject'] in SUBJECTS and SLUG.fullmatch(entry['slug']), entry
    assert all(key in SUBJECTS for key in entry.get('subjects', [])), entry
    assert entry['title'].strip() and entry['description'].strip(), entry
    anchors = entry['anchors']
    assert not anchors or sum(bool(a.get('primary')) for a in anchors) == 1, entry
    for a in anchors:
        assert a['kind'] in KINDS and a['label'].strip(), a
        start, end = a['start'], a.get('end', a['start'])
        assert isinstance(start, int) and isinstance(end, int) and start != 0 and end != 0 and end >= start, a
        assert PERIODS[0]['from'] <= start <= PERIODS[-1]['to'], a
        verify_source(a['source'])
    if entry.get('source'):
        verify_source(entry['source'])


def add_date_order(date):
    display = date.get('display', '').lower()
    month = re.search(r'\b(' + '|'.join(MONTHS) + r')\b', display)
    if not month:
        return
    date['month'] = MONTHS.index(month.group(1)) + 1
    day = re.search(r'\b([0-3]?\d)\s+$', display[:month.start()]) or re.match(r'\s+([0-3]?\d)(?:\b)', display[month.end():])
    if day and 1 <= int(day.group(1)) <= 31:
        date['day'] = int(day.group(1))


def module_records(modules, input_dir):
    catalogue = html.parse(modules / 'index.html')
    cards = {int(card.get('data-module-id')): card for card in catalogue.xpath('//li[@data-module-id]')}
    early = read_json(input_dir / 'anchors-01-27.json')
    timeline_corrections(early)
    dates = early + [row for path in sorted(input_dir.glob('anchors-*.json'))
                     if path.name != 'anchors-01-27.json' for row in read_json(path)]
    assert set(cards) == {row['id'] for row in dates} and len(cards) == len(dates)
    for entry in dates:
        n = entry['id']
        card = cards[n]
        page = html.parse(modules / str(n) / 'index.html')
        title = entry.get('title') or page.xpath('string(//h1)').strip()
        if n == 5:
            next(date for date in entry['anchors'] if date['primary'])['label'] = 'A late fifteenth-century painting supplies the visual comparison'
        descriptions = card.xpath('./p[not(contains(@class,"module-info"))]')
        description = descriptions[-1].text_content().strip() if descriptions else ''
        yield {
            **entry, 'id': str(n), 'title': title,
            'description': entry.get('description') or description,
            'work': card.get('data-works', '').split('|'),
            'skills': card.get('data-skills', '').split('|'),
            'courses': card.get('data-courses', '').split('|'),
            'type': 'lesson', 'readiness': 'ready',
            'stagedSources': n in REVEAL_SOURCES,
            'legacy': f'/modules/{n}/', 'target': str(n),
        }


def project_records(input_dir):
    for project in read_json(input_dir / 'projects.json'):
        assert SLUG.fullmatch(project['id']) and project['readiness'] in {'ready', 'reference', 'in-development'}
        assert project['existing'].startswith('/') and not project['existing'].startswith('//')
        yield {**project, 'type': 'project', 'target': f'projects/{project["id"]}'}


def project_page(project, target):
    safe = escape
    heading = safe(project['title'])
    description = safe(project['description'])
    instructions = project.get('instructions') or []
    rounds = ''
    if instructions:
        bullets = ''.join(f'<li>{safe(paragraph)}</li>' for paragraph in instructions)
        rounds = f'<section><h2>How to play</h2><ol>{bullets}</ol></section>'
    source = project['source']
    status = {'ready': 'Ready to use', 'reference': 'Teaching resource', 'in-development': 'In development'}[project['readiness']]
    action = ('Open the original game' if project['id'] in {'denote', 'monster-battle'}
              else 'Open the original resource' if project['readiness'] == 'reference' else 'Open the original project')
    page = f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow"><title>{heading} · Seminar Schools</title>
  <link rel="stylesheet" href="/moduletimeline/timeline.css"><link rel="stylesheet" href="/moduletimeline/project.css">
</head>
<body>
  <header class="topbar"><a href="/moduletimeline" class="wordmark">Seminar Schools</a><nav aria-label="Module views"><a href="/moduletimeline">Timeline</a><a href="/moduletimeline?view=links">Link map</a></nav></header>
  <main class="project-shell">
    <p class="project-subject" style="--subject:{SUBJECTS[project['subject']]['color']}">{safe(SUBJECTS[project['subject']]['label'])} · {status}</p>
    <h1>{heading}</h1><p class="project-description">{description}</p>
    <p><a class="project-action" href="{safe(project['existing'], quote=True)}">{action}</a></p>
    {rounds}
    <p class="project-source"><a href="{safe(source['url'], quote=True)}">{safe(source['title'])}</a></p>
  </main>
</body>
</html>
'''
    target.mkdir(parents=True, exist_ok=True)
    (target / 'index.html').write_text(page)


def make_ledger(entries, path):
    with path.open('w', newline='') as output:
        writer = csv.writer(output)
        writer.writerow(['subject', 'title', 'type', 'readiness', 'route', 'older_route', 'main_date', 'kind', 'date_source'])
        for row in sorted(entries, key=lambda e: (e['subject'], next((a['start'] for a in e['anchors'] if a.get('primary')), 2201), e['title'])):
            date = next((a for a in row['anchors'] if a.get('primary')), None)
            writer.writerow([row['subject'], row['title'], row['type'], row['readiness'], row['route'],
                             row.get('legacy') or row.get('existing'),
                             (date.get('display') or date['start']) if date else '',
                             date['kind'] if date else '', date['source']['url'] if date else ''])


def build(root, input_dir):
    modules = root / 'private-modules'
    data_dir = modules / 'timeline'
    entries = [*module_records(modules, input_dir), *project_records(input_dir)]
    unique_ids, aliases = set(), {}
    for entry in entries:
        verify_entry(entry)
        assert entry['id'] not in unique_ids
        unique_ids.add(entry['id'])
        pair = f'{entry["subject"]}/{entry["slug"]}'
        assert pair not in aliases
        entry['route'] = '/modules/' + pair
        aliases[pair] = entry['target']
        for date in entry['anchors']:
            add_date_order(date)
        entry['subjects'] = list(dict.fromkeys([entry['subject'], *entry.get('subjects', [])]))
        entry['search'] = normalize(' '.join([entry['title'], entry['description'], entry['route'],
                                              *(SUBJECTS[key]['label'] for key in entry['subjects']),
                                              *entry.get('work', []), *entry.get('skills', []), *entry.get('courses', []),
                                              *(a['label'] for a in entry['anchors'])]))
        if entry['type'] == 'project':
            project_page(entry, modules / entry['target'])
    assert aliases['english/ran'] == '1' and aliases['esl/denote'] == 'projects/denote'
    assert len(unique_ids) == len(entries) == len(aliases)
    archive_data = {'subjects': SUBJECTS, 'periods': PERIODS, 'entries': entries}
    data_dir.mkdir(exist_ok=True)
    write_json(data_dir / 'route-map.json', aliases)
    write_json(data_dir / 'subjects.json', list(SUBJECTS))
    payload = json.dumps(archive_data, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    (data_dir / 'atlas-data.js').write_text('window.MODULE_ATLAS = ' + payload + ';\n')
    edit_data = root / 'TIMELINE_DATA'
    edit_data.mkdir(exist_ok=True)
    write_json(edit_data / 'Chronology_and_Subjects.json', archive_data)
    make_ledger(entries, edit_data / 'Module_Link_Map.csv')
    dated = sum(bool(e['anchors']) for e in entries)
    anchors = sum(len(e['anchors']) for e in entries)
    ready = sum(e['readiness'] == 'ready' for e in entries)
    report = {'entries': len(entries), 'dated': dated, 'undated': len(entries)-dated, 'anchors': anchors,
              'interactive_lessons': sum(e['type'] == 'lesson' for e in entries),
              'existing_projects': sum(e['type'] == 'project' for e in entries),
              'ready': ready, 'categories': len(SUBJECTS),
              'map_sha256': sha256((data_dir / 'route-map.json').read_bytes()).hexdigest()}
    write_json(edit_data / 'Timeline_Verification.json', report)
    print(json.dumps(report))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, required=True)
    parser.add_argument('--inputs', type=Path, required=True)
    options = parser.parse_args()
    build(options.root, options.inputs)
