"""Build a coverage view against every ENG4U specific expectation."""

import argparse
import csv
from collections import defaultdict
import json
from pathlib import Path
import re


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'RESEARCH' / 'course-coverage'
PILOTS = ROOT / 'ALIGNED_PILOTS'
SOURCE = 'https://www.edu.gov.on.ca/eng/curriculum/secondary/english1112currb.pdf'
PAGES = {
    'Oral Communication': range(93, 97),
    'Reading and Literature Studies': range(97, 101),
    'Writing': range(101, 106),
    'Media Studies': range(106, 109),
}
GROUPS = {
    'Oral Communication': ['Listening', 'Speaking', 'Reflection'],
    'Reading and Literature Studies': ['Meaning', 'Form and style', 'Fluency', 'Reflection'],
    'Writing': ['Developing content', 'Form and style', 'Conventions and presentation', 'Reflection'],
    'Media Studies': ['Understanding media', 'Media forms and techniques', 'Creating media', 'Reflection'],
}
WORDING = ('The map inventories alignment with the curriculum. It records specific available tasks and '
           'gaps. An activity marked Direct is addressed directly by the prompt. Practice records a '
           'narrower opportunity to rehearse the skill. Neither label measures a student’s attainment.')
FITS = {'direct': 'Direct', 'direct expectation': 'Direct',
        'practice': 'Practice', 'practice toward criterion': 'Practice'}


def load(path):
    return json.loads(path.read_text())


def inventory(text):
    pages = text.split('\f')
    all_codes = set()
    for strand, targets in PAGES.items():
        for page in targets:
            codes = sorted(set(re.findall(r'\b([1-4]\.\d+)\s+[a-zA-Z]', pages[page - 93])))
            if not codes:
                raise ValueError(f'No curriculum codes detected on page {page}')
            for code in codes:
                signature = strand, code
                if signature in all_codes:
                    raise ValueError(f'Duplicate expectation {signature}')
                all_codes.add(signature)
                yield {'strand': strand, 'code': code, 'group': GROUPS[strand][int(code[0]) - 1],
                       'printedPage': page - 1, 'url': f'{SOURCE}#page={page}'}
    if len(all_codes) != 70:
        raise ValueError(f'Expected 70 specific expectations and found {len(all_codes)}')


def canonical_records():
    evidence = load(DATA / 'alignment-evidence.json')
    ran = load(PILOTS / 'ran-alignment.json')
    evidence['1'] = {q['number']: {
        'alignments': [{**ran['sources'][c['source']], 'kind': c['fit'],
                        'identifier': ran['sources'][c['source']]['code'], 'rationale': c['rationale']}
                       for c in q['citations']],
    } for q in ran['questions']}
    evidence['43'] = {q['id']: {'alignments': q['alignments']}
                      for q in load(PILOTS / 'gleaners-alignment.json')['questions']}
    return evidence


def index_expected(records):
    indexes = defaultdict(list)
    for module, fields in sorted(records.items(), key=lambda pair: int(pair[0])):
        for field, evidence in fields.items():
            for row in evidence['alignments']:
                if 'ENG4U' not in row['framework']:
                    continue
                ident = row.get('identifier', row.get('code', ''))
                for strand in PAGES:
                    if not ident.startswith(strand):
                        continue
                    match = re.search(r'\b[1-4]\.\d+\b', ident[len(strand):])
                    fit = FITS.get(row['kind'].casefold())
                    if match and fit:
                        indexes[strand, match.group()].append((int(module), field, fit))
                    break
    return indexes


def write_report(specs, records):
    index = index_expected(records)
    with (DATA / 'ENG4U_Question_Coverage.csv').open('w', newline='', encoding='utf-8') as output:
        writer = csv.writer(output)
        writer.writerow(['strand', 'overall_goal_group', 'specific_expectation', 'printed_page', 'official_source',
                         'direct_items', 'practice_items', 'status'])
        for row in specs:
            matches = index[row['strand'], row['code']]
            by = {kind: '; '.join(f'{module}/{field}' for module, field, fit in matches if fit == kind)
                  for kind in ('Direct', 'Practice')}
            writer.writerow([row['strand'], row['group'], row['code'], row['printedPage'], row['url'],
                             by['Direct'], by['Practice'], 'Mapped' if matches else 'No item mapped'])
    lines = ['# ENG4U question coverage', '', WORDING, '', f'[Ontario course source]({SOURCE}#page=93)', '',
             '| Strand | Specific expectations | With a cited item | With no cited item |', '| --- | ---: | ---: | ---: |']
    for strand in PAGES:
        rows = [row for row in specs if row['strand'] == strand]
        matched = sum(bool(index[row['strand'], row['code']]) for row in rows)
        lines.append(f'| {strand} | {len(rows)} | {matched} | {len(rows) - matched} |')
    lines += ['', 'The complete list and question IDs are in [ENG4U_Question_Coverage.csv](ENG4U_Question_Coverage.csv).',
              'The Oral Communication entries provide listening-analysis practice. Speaking and reflection have no cited items. '
              'The portfolio sheet identifies work that could supply evidence for gaps in production, revision, research and reflection.']
    (DATA / 'ENG4U_Coverage.md').write_text('\n'.join(lines) + '\n')
    print(f'{len(records)} modules, {len(specs)} course expectations, {sum(bool(v) for v in index.values())} mapped expectations.')


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--official-extract', type=Path)
    opts = args.parse_args()
    source_data = DATA / 'ENG4U_Official_Locators.json'
    if opts.official_extract:
        specs = list(inventory(opts.official_extract.read_text()))
        source_data.write_text(json.dumps(specs, ensure_ascii=False, indent=2) + '\n')
    else:
        specs = load(source_data)
    write_report(specs, canonical_records())
