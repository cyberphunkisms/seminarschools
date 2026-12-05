"""Record page and prompt evidence for each predecessor PDF and both online entry points."""
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re

import fitz

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
BASE = ROOT / "public/bookwormcard/pdf"
CURRENT = {"quick-character-sheet.pdf","character-class-workbook.pdf","first-letters-writing-edition.pdf"}

def normalized(question):
    words = re.findall(r"[^\W_]+", question.casefold())
    return " ".join(words)

def question_spans(page):
    out = []
    for block in page.get_text("blocks"):
        if "?" not in block[4]:
            continue
        for match in re.findall(r"[^.!?\n]*(?:\n[^.!?\n]*){0,2}\?",block[4]):
            cleaned = " ".join(match.split())
            if cleaned:
                out.append(cleaned)
    return out

def examine():
    paths = [ROOT/"bookwormcard.pdf", ROOT/"bookwormcard-more.pdf", *sorted(BASE.rglob("*.pdf")),
             HERE/"Bookworm_Burrows_Easy_Kids_Character_Booklet.pdf"]
    documents = []
    seen = {}
    cluster = defaultdict(set)
    for path in paths:
        if path.name in CURRENT:
            continue
        bytes_hash = sha256(path.read_bytes()).hexdigest()
        label = path.relative_to(ROOT).as_posix()
        if bytes_hash in seen:
            seen[bytes_hash]["identical_paths"].append(label)
            continue
        doc = {"path":label,"sha256":bytes_hash,"identical_paths":[],"pages":[]}
        seen[bytes_hash] = doc
        documents.append(doc)
        with fitz.open(path) as pdf:
            for page in pdf:
                fields = {}
                for field in page.widgets() or []:
                    # Option fields are recorded by count and exact catalogue labels, not treated as written questions.
                    fields[field.field_name] = [field.field_type_string,field.field_label or field.field_name]
                prompts = question_spans(page)
                record = {"page":page.number+1,"questions_visible":prompts,"form_fields":fields}
                doc["pages"].append(record)
                for question in prompts:
                    key = normalized(question)
                    if len(key)>12:
                        cluster[key].add((doc["path"],page.number+1))
    online = json.loads((HERE/"previous-letter-questions.json").read_text())
    revised = json.loads((HERE/"letter-questions.json").read_text())
    letters = [dict(id=old["id"], title=old["title"], previous=old["prompts"],
                    current=new["prompts"], change=new["purpose"]) for old,new in zip(online,revised,strict=True)]
    content = json.loads((ROOT/"public/bookwormcard/creation-content.json").read_text())
    structured = {"core":[[x["id"],x["label"],x["help"]] for x in content["core"]],
                  "extras":[[x["id"],x["label"],x["help"]] for x in content["identity"]],
                  "groups":content["groups"],"optional_topics":content.get("questionTopics",[])}
    return {"prior_pdf_editions":documents,
            "matching_question_text":[{"question":k,"locations":sorted(v)} for k,v in sorted(cluster.items()) if len(v)>1],
            "letters":letters,"structured_online":structured}

(HERE/"question-evidence.json").write_text(json.dumps(examine(),ensure_ascii=False,indent=2)+"\n")
