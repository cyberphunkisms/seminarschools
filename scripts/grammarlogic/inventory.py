"""Record the reviewed public course outputs before committing a curriculum edit."""
import hashlib
import json
from pathlib import Path

HERE=Path(__file__).resolve().parent
COURSE=HERE.parents[1]/'public/grammarlogic'
rows=[]
for p in sorted(COURSE.rglob('*')):
    if p.is_symlink():raise ValueError('Unexpected symbolic link')
    if p.is_file():
        b=p.read_bytes()
        rows.append([p.relative_to(COURSE).as_posix(),len(b),hashlib.sha256(b).hexdigest()])
(HERE/'expected-output.json').write_text(json.dumps({'files':rows},separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
print(len(rows),'reviewed public course files')
