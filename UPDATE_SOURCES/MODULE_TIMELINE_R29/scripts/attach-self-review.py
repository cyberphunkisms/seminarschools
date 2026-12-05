"""Attach the private browser self-check to every numbered lesson."""
from pathlib import Path
import re

root = Path(__file__).resolve().parent.parent / 'private-modules'
checked = 0
for path in root.glob('[0-9]*/index.html'):
    if not path.parent.name.isdecimal():
        continue
    html = path.read_text(encoding='utf-8')
    if 'name="seminar-self-review"' not in html:
        title_end = re.search(r'</head\s*>', html, flags=re.IGNORECASE)
        assert title_end, path
        module_id = path.parent.name
        insert = (
            f'  <meta name="seminar-self-review" content="{module_id}">\n'
            '  <script type="module" src="/modules/assets/self-review.js"></script>\n'
        )
        html = html[:title_end.start()] + insert + html[title_end.start():]
        path.write_text(html, encoding='utf-8')
    assert html.count('name="seminar-self-review"') == 1, path
    assert '../assets/question-support.css' in html or '/modules/assets/question-support.css' in html, path
    checked += html.count('<summary>Check your answer</summary>')
print(f'Self-review available for {checked} prompts.')
