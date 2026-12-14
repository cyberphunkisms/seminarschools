"""Write the public release record after all production transformations."""
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path
import json
import os
import re

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RELEASE = 'seminar-schools-project-circle-2026-12-14'


def make_record(public):
    record = json.loads((public / 'site-release.json').read_bytes())
    checked = json.loads((HERE / 'review.json').read_bytes())
    for name, expected in checked.items():
        if sha256((public / name).read_bytes()).hexdigest() != expected['after']:
            raise ValueError('Unexpected production asset ' + name)
    withdrawn = json.loads((HERE / 'withdraw.json').read_bytes())
    if any((public / Path(path).relative_to('public')).exists() for path in withdrawn):
        raise ValueError('A withdrawn workbook page is still present')

    catalog = json.loads((ROOT / 'data/student-library.json').read_bytes())
    routes = set()
    lessons = catalog['numbered'] + catalog['geography']
    for lesson in lessons:
        code = 'CGC1W-%03d' % lesson['n'] if 'canonical' in lesson else str(lesson['n'])
        for url in (lesson['url'], lesson.get('canonical') or '/modules/' + lesson['alias'] + '/'):
            path = url.lstrip('/') + 'index.html'
            page = (public / path).read_text(encoding='utf-8')
            if path in routes or 'id="workshop"' not in page or f'data-code="{code}"' not in page:
                raise ValueError('Missing or duplicate practice route ' + path)
            routes.add(path)
    if len(lessons) != 303 or len(routes) != 606:
        raise ValueError('Unexpected practice inventory')

    home = (public / 'index.html').read_text(encoding='utf-8')
    circle = re.findall(r'"/(project-circle/[0-9a-f]{12}/project-circle[.](?:css|js))"', home)
    if len(circle) != 2 or len(set(circle)) != 2 or 'id="branch-explorer"' not in home:
        raise ValueError('Homepage tree or circle missing')
    for path in circle:
        if (public / path).read_bytes() != (HERE.parent / 'photos' / Path(path).name).read_bytes():
            raise ValueError('Unexpected homepage asset ' + path)
    names = {'index.html', *circle} | set(record['asset_digests']) | set(checked) | {
        'saul/index.html', 'modules/index.html', 'sitemap.xml',
        'grammarlogic/books/English_Grammar_and_Vocabulary_Workbook.pdf',
        'teacherresources/english-grammar-vocabulary/English_Grammar_and_Vocabulary_Workbook.pdf',
    }
    record['asset_digests'] = {
        name: sha256((public / name).read_bytes()).hexdigest()
        for name in sorted(names) if (public / name).is_file()
    }
    if record['release_id'] != RELEASE:
        record['predecessor_release_id'] = 'seminar-schools-lesson-titles-2026-12-13'
    record['release_id'] = RELEASE
    record['generated_at'] = datetime.now(timezone.utc).isoformat(timespec='seconds')
    record['note'] = 'The homepage flower opens a circle of featured projects. The cave photograph shows its full frame.'
    record['learning_modules'].update(practice_lessons=len(lessons), practice_routes=len(routes))
    record['withdrawn_answer_routes'] = len(withdrawn)
    ref = os.environ.get('COMMIT_REF', '')
    record.pop('commit', None)
    if re.fullmatch(r'[0-9a-f]{40}', ref):
        record['commit'] = ref
    return record


if __name__ == '__main__':
    output = ROOT / 'public' / 'site-release.json'
    final = make_record(output.parent)
    output.write_text(json.dumps(final, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    if json.loads(output.read_bytes()) != final:
        raise ValueError('Incorrect public release record')
    print('Verified public release', RELEASE, 'with', len(final['asset_digests']), 'asset digests.')
