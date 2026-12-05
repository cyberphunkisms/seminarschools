"""Generate the standalone ENG4U portfolio from the verified predecessor map."""
import csv
import html
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BASELINE = ROOT.parent / "cl-timeline" / "work"
OUT = ROOT / "eng4u-portfolio"
SOURCE = BASELINE / "RESEARCH" / "course-coverage"
STRANDS = {
    "O": "Oral Communication", "R": "Reading and Literature Studies",
    "W": "Writing", "M": "Media Studies",
}


def read_csv(path):
    with path.open(encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file))


def load_data():
    baseline = read_csv(SOURCE / "ENG4U_Question_Coverage.csv")
    locators = json.loads((SOURCE / "ENG4U_Official_Locators.json").read_text())
    official = {(row["strand"], row["code"]): row for row in locators}
    module_map = {
        row["older_route"].strip("/").split("/")[-1]: row
        for row in read_csv(BASELINE / "TIMELINE_DATA" / "Module_Link_Map.csv")
        if row["type"] == "lesson"
    }
    gap_rows = {}
    for number, line in enumerate((ROOT / "activities.txt").read_text().splitlines(), 1):
        code, title, modules, task, evidence, criterion, hint = line.split("|")
        assert code not in gap_rows, (number, code)
        assert all((code, title, modules, task, evidence, criterion, hint)), number
        gap_rows[code] = {
            "title": title,
            "modules": [
                {
                    "id": mid,
                    "title": module_map[mid]["title"],
                    "path": module_map[mid]["older_route"],
                    "subject_route": module_map[mid]["route"],
                }
                for mid in modules.split(",")
            ],
            "task": task,
            "evidence": evidence,
            "success_criterion": criterion,
            "hint": hint,
        }

    joined = []
    for row in baseline:
        strand = row["strand"]
        code = row["specific_expectation"]
        prefix = next(h for h, name in STRANDS.items() if name == strand)
        activity_id = f"{prefix}{code}"
        locator = official[(strand, code)]
        assert locator["url"] == row["official_source"]
        assert locator["printedPage"] == int(row["printed_page"])
        assert locator["group"] == row["overall_goal_group"]
        mapped = row["status"] == "Mapped"
        assert mapped == bool(row["direct_items"] or row["practice_items"])
        assert mapped == (activity_id not in gap_rows)
        joined.append({
            "id": activity_id,
            "strand": strand,
            "group": row["overall_goal_group"],
            "code": code,
            "official_page": locator["printedPage"],
            "official_source": locator["url"],
            "status": "existing_module_link" if mapped else "new_performance_task",
            "direct_items": row["direct_items"].split("; ") if row["direct_items"] else [],
            "practice_items": row["practice_items"].split("; ") if row["practice_items"] else [],
            "activity": gap_rows.get(activity_id),
        })

    assert len(joined) == len({entry["id"] for entry in joined}) == len(official) == 70
    assert set(gap_rows) == {entry["id"] for entry in joined if entry["activity"]}
    assert len(gap_rows) == 54
    assert Counter(row["id"][0] for row in joined if row["activity"]) == {
        "O": 17, "R": 12, "W": 19, "M": 6,
    }
    assert len(module_map) == 54
    crosswalk = json.loads((ROOT / "crosswalk.json").read_text())
    for row in crosswalk:
        assert set(row["activities"]) <= set(gap_rows)
        assert row["official_source"].startswith("https://")
        assert all(row[field] for field in ("focus", "use", "evidence", "scope"))
    return joined, crosswalk


def short_source(row):
    source = html.escape(row["official_source"], quote=True)
    return (
        f'<a href="{source}">Ontario ENG4U expectation {row["code"]}, '
        f'page {row["official_page"]}</a>'
    )


def activity_html(row):
    a = row["activity"]
    esc = html.escape
    linked = ", ".join(
        f'<a href="{esc(module["path"], quote=True)}">{esc(module["title"])}</a>'
        for module in a["modules"]
    )
    return f'''<article id="{row["id"]}">
<h3><span>{row["id"]}</span> {esc(a["title"])}</h3>
<p>{esc(a["task"])}</p>
<p><strong>Keep</strong> {esc(a["evidence"])}</p>
<details><summary>Success criterion</summary><p>{esc(a["success_criterion"])}</p></details>
<details><summary>Optional hint</summary><p>{esc(a["hint"])}</p></details>
<p class="source">Starting modules {linked}. {short_source(row)}.</p>
</article>'''


def existing_html(row):
    def item_links(items):
        return ", ".join(
            f'<a href="/modules/{item.split("/")[0]}/">{html.escape(item)}</a>'
            for item in items
        ) or "None listed"

    return (
        f'<li><strong>{row["id"]}</strong> {html.escape(row["group"])}. '
        f'Direct items {item_links(row["direct_items"])}. '
        f'Practice items {item_links(row["practice_items"])}. '
        f'{short_source(row)}.</li>'
    )


def crosswalk_html(row):
    esc = html.escape
    links = ", ".join(f'<a href="#{item}">{item}</a>' for item in row["activities"])
    source = esc(row["official_source"], quote=True)
    return f'''<article>
<h3>{esc(row["focus"])}</h3>
<p class="source">{esc(row["framework"])} · Task links {links}</p>
<p>{esc(row["use"])}</p>
<p><strong>Evidence</strong> {esc(row["evidence"])}</p>
<p>{esc(row["scope"])} <a href="{source}">Official source</a>.</p>
</article>'''


def write_html(joined, crosswalk):
    parts = []
    for prefix, name in STRANDS.items():
        cards = "\n".join(
            activity_html(row) for row in joined
            if row["id"].startswith(prefix) and row["activity"]
        )
        parts.append(f'<section id="{prefix}"><h2>{name}</h2>{cards}</section>')
    existing = "\n".join(existing_html(row) for row in joined if not row["activity"])
    parallel = "\n".join(crosswalk_html(row) for row in crosswalk)
    stats = "\n".join(
        '<tr>'
        f'<th scope="row"><a href="#{prefix}">{name}</a></th>'
        f'<td>{sum(row["id"].startswith(prefix) and row["status"] == "existing_module_link" for row in joined)}</td>'
        f'<td>{sum(row["id"].startswith(prefix) and row["status"] == "new_performance_task" for row in joined)}</td>'
        '</tr>'
        for prefix, name in STRANDS.items()
    )
    template = (ROOT / "portfolio-template.html").read_text()
    for token, value in {
        "ACTIVITY_SECTIONS": "\n".join(parts),
        "STAT_ROWS": stats,
        "EXISTING_ITEMS": existing,
        "PARALLEL_ITEMS": parallel,
    }.items():
        assert template.count(f"@@{token}@@") == 1, token
        template = template.replace(f"@@{token}@@", value)
    assert "@@" not in template
    (OUT / "index.html").write_text(template, encoding="utf-8")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    joined, crosswalk = load_data()
    (OUT / "coverage.json").write_text(json.dumps({
        "course": "ENG4U",
        "jurisdiction": "Ontario",
        "existing_expectation_links": 16,
        "new_performance_tasks": 54,
        "overall_specific_expectations": 70,
        "coverage_basis": "Opportunities for evidence. Student work and attainment have not been verified.",
        "rows": joined,
        "practice_crosswalk": crosswalk,
    }, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    columns = [
        "id", "strand", "group", "code", "official_page", "official_source", "status",
        "direct_items", "practice_items", "task_anchor", "title", "task", "evidence",
        "success_criterion", "hint", "module_paths",
    ]
    with (OUT / "coverage.csv").open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, columns)
        writer.writeheader()
        for row in joined:
            result = {key: value for key, value in row.items() if key in columns}
            result["direct_items"] = "; ".join(row["direct_items"])
            result["practice_items"] = "; ".join(row["practice_items"])
            if activity := row["activity"]:
                result.update({key: value for key, value in activity.items() if key in columns})
                result["task_anchor"] = f'#{row["id"]}'
                result["module_paths"] = "; ".join(v["path"] for v in activity["modules"])
            writer.writerow(result)
    write_html(joined, crosswalk)


if __name__ == "__main__":
    main()
