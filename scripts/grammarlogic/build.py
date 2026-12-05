"""Generate each course page from its shared catalogue and five public reference books."""
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('public', type=Path)
parser.add_argument('work', type=Path)
args = parser.parse_args()
public = args.public.resolve()
work = args.work.resolve()

def run(script, *opts):
    subprocess.run([sys.executable, str(HERE / script), *map(str, opts)], check=True)

modules, books = work/'modules', work/'books'
workbook = public/'books/English_Grammar_and_Vocabulary_Workbook.pdf'
if not workbook.exists():
    run('clean_books.py', 'materialize-egv',
        public.parent/'teacherresources/english-grammar-vocabulary/English_Grammar_and_Vocabulary_Workbook.pdf',
        public/'grammarlogic-qr.png', workbook)
run('clean_books.py', 'verify', public/'books')
run('refresh_catalog.py', public)
run('public_issues.py', public, modules)
run('public_books.py', public, books)
shutil.copytree(modules/'modules', public/'modules', dirs_exist_ok=True)
run('build_reader.py', public, modules, books)
run('build_activities.py', '--catalogue', public/'catalog.json', '--output', public)
run('build_games.py', public)
# A shorter revised worksheet can have fewer leaves than its prior edition.
# Remove only previously generated leaves whose contents still match the record.
documents = json.loads((public/'pages/index.json').read_bytes())['documents']
current_pages = {page[key] for doc in documents for page in doc['pages'] for key in ('html', 'pdf')}
for name, _, old_hash in json.loads((HERE/'expected-output.json').read_bytes())['files']:
    if not re.fullmatch(r'pages/[A-Za-z0-9.-]+/\d+\.(?:html|pdf)', name) or name in current_pages:
        continue
    previous = public/name
    if previous.exists():
        if hashlib.sha256(previous.read_bytes()).hexdigest() != old_hash:
            raise ValueError(f'A retired worksheet page contains an independent edit: {name}')
        previous.unlink()
subprocess.run(['node', str(HERE/'finalize-geometry.cjs'), str(public)], check=True)
print('Grammar Logic pages generated from the public catalogue.', flush=True)
