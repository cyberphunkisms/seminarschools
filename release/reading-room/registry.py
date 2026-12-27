"""Install worksheet links in the two existing public catalogues."""
import json
import re


BOOKS = {"k": "klara-and-the-sun", "p": "life-of-pi"}
EXTRA = tuple(f"p{n}" for n in range(19, 28))
BASE = {f"{b}{n:02}" for b, stop in (("k", 46), ("p", 18)) for n in range(1, stop + 1)}
PROOF = ("task", "proof", "targets", "flagged", "subject")


def compact(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def route(code, close=False):
    b = code[0]
    query = f"b={b}&s={int(code[1:])}" if close else "lesson=" + code
    return f"/modules/novels/{BOOKS[b]}/?{query}"


def reference(unit):
    return re.split("[·•]", unit["anchor"], 1)[0].strip()


def new_task(unit, title, template):
    # Use the same wording in the public list and in the guide's register.
    # Keep the chapter warning and scene details inside the selected worksheet.
    ask = "Choose a question on the worksheet. Cite the passage you used, then explain how it supports your answer."
    row = {k: template[k] for k in PROOF}
    row["task"] = f"Life of Pi · {reference(unit)} · {title} · {ask}"
    return row


def apply(root, room, target, units, frames, *, register_new=True):
    directory = target("modules/directory.json")
    client = target("bb/play/account/assignments.js")
    data = json.loads(directory.read_text(encoding="utf-8"))
    script = client.read_text(encoding="utf-8")
    prefix = script[:script.index("{")]
    if prefix.strip() != "window.BB_DATA=" or room != root / "modules/novels":
        raise ValueError("Unexpected assignment file or reading room")
    bb = json.loads(script[len(prefix):].strip().rstrip(";"))
    tasks = bb["tasks"]
    records = data["items"]
    rows = {r["id"]: r for r in records}
    ids = {"seminar-" + code for code in BASE}
    new_ids = ["seminar-" + code for code in EXTRA]
    if (len(rows) != len(records) or not ids <= rows.keys() or not ids <= tasks.keys()
            or any(k in rows or k in tasks for k in new_ids)):
        raise ValueError("Missing original worksheets or duplicate assignment IDs")

    source = (room / "workshop/seminars.js").read_text(encoding="utf-8")
    library = json.loads(source.split("=", 1)[1].strip().rstrip(";"))
    groups = {}
    pages = {}
    for b in BOOKS:
        sequence = []
        for name, codes in library["books"][b]:
            sequence.extend(codes)
            groups.update(dict.fromkeys(codes, name))
        # Page positions follow the printed contents, independent of legacy IDs.
        for i, code in enumerate(sequence):
            pages[code] = 5+2*i if b=="k" else 4+2*i if i<18 else 56+3*(i-18)
        installed = [r["id"][8:] for r in records if r["id"].startswith("seminar-" + b)]
        if sequence != installed + (list(EXTRA) if b == "p" else []):
            raise ValueError("Worksheet order changed for " + b)
    if set(groups) != BASE.union(EXTRA):
        raise ValueError("Unexpected worksheet set")

    # Preserve existing IDs, order, marks and review requirements. The shared
    # catalogue switches PDF courses by filename. Old page offsets no longer apply.
    new_rows = []
    for code, section in groups.items():
        b = code[0]
        key = "seminar-" + code
        unit = units[code]
        title = frames.get("safe", {}).get(code) or unit["title"]
        anchor = reference(unit)
        if code in EXTRA:
            row = rows[key] = dict(rows["seminar-p18"], id=key, order=int(code[1:]),
                                   plate="p00", skill=unit.get("word") or "Close reading",
                                   assignment=key, related=[])
            new_rows.append(row)
            if register_new:
                task = tasks[key] = dict(tasks["seminar-p18"], code=code.upper())
                task.update(new_task(unit, title, task))
            else:
                for field in ("tablet", "assignment"):
                    row.pop(field, None)
        row = rows[key]
        row.update(title=title, mapTitle=title, summary=anchor, mapLimit=anchor,
                   url=route(code), section=section, pdf=f"/modules/novels/pdf/{b}-ENG4U.pdf#page={pages[code]}")
        if key in tasks:
            task = tasks[key]
            if code in ("k07","k22","k25","k37","k45","p07","p09","p10","p17","p18"):
                task["task"] = f"{row['group']} · {anchor} · {title}. Open the worksheet at the indicated passage. Keep your first answer in your notebook before reading on."
            task.update(title=row["group"] + " · " + title, kind="Novel worksheet",
                        route=row["url"], page=row["url"].lstrip("/"),
                        tags=["Worksheet" if s == "Seminar" else s for s in task["tags"]])

    for b in BOOKS:
        for n in range(1, 13):
            code, key = f"{b}{n:02}", f"novel-{b}-{n:02}"
            row, task = rows[key], tasks[key]
            unit = library.get("legacy", {}).get(code, {})
            title = frames.get("short", {}).get(code) or unit.get("title") or row["title"]
            anchor = reference(unit) if unit.get("anchor") else "Close reading"
            row.update(title=title, mapTitle=title, summary=anchor, mapLimit=anchor,
                       url=route(code, True), pdf=f"/modules/novels/pdf/legacy/{b}-ENG4U.pdf#page={n}")
            task.update(title=row["group"] + " · " + title,
                        route=row["url"], page=row["url"].lstrip("/"))

    def link_to(key):
        return {"id": key, "reason": rows[key]["summary"]}

    parent = BOOKS["p"]
    prev = "seminar-p18"
    for key in new_ids:
        if rows[key]["section"] != rows[prev]["section"]:
            rows[parent]["related"].append(link_to(key))
        rows[prev]["related"].append(link_to(key))
        rows[key]["related"] = [{"id": parent, "reason": "Return to the contents and your reading notebook."},
                               link_to(prev)]
        prev = key
    # Use chapter references for navigation across reading boundaries.
    # Preserve links to other subjects and all unrelated catalogue entries.
    for row in rows.values():
        if row.get("parent") in BOOKS.values() or row["id"] in BOOKS.values():
            for edge in row.get("related", []):
                if edge["id"].startswith(("seminar-k", "seminar-p", "novel-k-", "novel-p-")):
                    edge["reason"] = rows[edge["id"]]["summary"]
    index = records.index(rows["seminar-p18"]) + 1
    records[index:index] = new_rows
    if "order" in data:
        order = data["order"]
        offset = order.index("seminar-p18") + 1
        order[offset:offset] = new_ids
    directory.write_text(compact(data) + "\n", encoding="utf-8")
    client.write_text(prefix + compact(bb) + ";\n", encoding="utf-8")
