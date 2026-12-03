"""Generate each course page from its shared catalogue and five public reference books."""
import argparse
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
run('clean_books.py', 'materialize-egv', public.parent/'teacherresources/english-grammar-vocabulary/English_Grammar_and_Vocabulary_Workbook.pdf', public/'grammarlogic-qr.png', public/'books/English_Grammar_and_Vocabulary_Workbook.pdf')
run('clean_books.py', 'verify', public/'books')
run('refresh_catalog.py', public)
run('public_issues.py', public, modules)
run('public_books.py', public, books)
shutil.copytree(modules/'modules', public/'modules', dirs_exist_ok=True)
run('build_reader.py', public, modules, books)
run('build_activities.py', '--catalogue', public/'catalog.json', '--output', public)
run('build_games.py', public)
print('Grammar Logic pages generated from the public catalogue.', flush=True)
