import csv
import json
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

from build_portfolio import BASELINE, OUT, SOURCE, read_csv


class PortfolioParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = []
        self.hrefs = []
        self.activity_ids = []
        self.headings = Counter()

    def handle_starttag(self, tag, attrs):
        properties = dict(attrs)
        if name := properties.get("id"):
            self.ids.append(name)
            if tag == "article":
                self.activity_ids.append(name)
        if tag == "a":
            self.hrefs.append(properties["href"])
        if tag in {"h1", "h2"}:
            self.headings[tag] += 1


def verify():
    data = json.loads((OUT / "coverage.json").read_text())
    csv_map = read_csv(OUT / "coverage.csv")
    old_map = read_csv(SOURCE / "ENG4U_Question_Coverage.csv")
    assert len(data["rows"]) == len(csv_map) == len(old_map) == 70
    assert len(data["practice_crosswalk"]) == 9
    parser = PortfolioParser()
    parser.feed((OUT / "index.html").read_text())
    assert len(parser.ids) == len(set(parser.ids))
    assert parser.headings == {"h1": 1, "h2": 6}
    assert len(parser.activity_ids) == 54
    module_paths = {
        row["older_route"]: row["route"]
        for row in read_csv(BASELINE / "TIMELINE_DATA" / "Module_Link_Map.csv")
        if row["type"] == "lesson"
    }
    modules = set()
    rewired = Counter()
    for row, prior, flattened in zip(data["rows"], old_map, csv_map, strict=True):
        code = row["id"]
        assert row["code"] == prior["specific_expectation"]
        assert row["strand"] == prior["strand"]
        assert row["official_source"] == prior["official_source"]
        assert row["official_source"].endswith(f'#page={row["official_page"] + 1}')
        assert row["official_source"] in parser.hrefs
        assert flattened["id"] == code and flattened["status"] == row["status"]
        if task := row["activity"]:
            assert prior["status"] == "No item mapped"
            assert code in parser.activity_ids
            assert flattened["task_anchor"] == f"#{code}"
            assert all(task[key] == flattened[key] for key in
                       ("title", "task", "hint", "success_criterion", "evidence"))
            assert len(task["modules"]) >= 1
            for module in task["modules"]:
                assert module["path"] in parser.hrefs
                assert module_paths[module["path"]] == module["subject_route"]
                assert (BASELINE / "private-modules" / module["id"] / "index.html").is_file()
                modules.add(module["path"])
            rewired[row["id"][0]] += 1
        else:
            assert prior["status"] == "Mapped"
            assert flattened["direct_items"] == prior["direct_items"]
            assert flattened["practice_items"] == prior["practice_items"]
    assert rewired == {"O": 17, "R": 12, "W": 19, "M": 6}
    for href in parser.hrefs:
        if href.startswith("#"):
            assert href[1:] in parser.ids, href
        elif href.startswith("./"):
            assert (OUT / href).is_file(), href
        elif href not in {"/moduletimeline/", "/modules/english"} and not urlsplit(href).netloc:
            assert href in module_paths, href
    print(f"Verified 70 expectations, 54 new HTML tasks, 16 preserved prior rows, "
          f"9 crosswalks and {len(modules)} distinct verified module links.")


if __name__ == "__main__":
    verify()
