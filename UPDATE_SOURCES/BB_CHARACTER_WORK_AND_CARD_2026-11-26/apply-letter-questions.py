"""Install the audited questions and preserve the prompt attached to earlier replies."""
import html
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
INVITE = ROOT / "public/bbinvite"
old = json.loads((HERE / "previous-letter-questions.json").read_text())
edits = json.loads((HERE / "letter-questions.json").read_text())
assert len(edits) == len(old) == 20

current = []
for old_letter, edit in zip(old, edits, strict=True):
    assert len(edit["prompts"]) == len(old_letter["prompts"])
    current.append({**old_letter, "prompts": edit["prompts"], "previousPrompts": old_letter["prompts"]})

(INVITE / "letters.json").write_text(json.dumps(current, ensure_ascii=False, indent=2) + "\n")
for name in ["index.html", "letters/index.html"]:
    file = INVITE / name
    page = file.read_text()
    for old_letter, new_letter in zip(old, current, strict=True):
        for was, now in zip(old_letter["prompts"], new_letter["prompts"], strict=True):
            for quote in [False, True]:
                page = page.replace(html.escape(was, quote=quote), html.escape(now, quote=quote))
            page = page.replace(was, now)
    page, matches = re.subn(
        r'(<script id="letter-data" type="application/json">).*?(</script>)',
        lambda match: match[1] + json.dumps(current, ensure_ascii=False).replace("<", "\\u003c") + match[2], page,
        flags=re.DOTALL,
    )
    assert matches == 1
    file.write_text(page)
