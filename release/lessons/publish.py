"""Publish the student edition after the checked teaching and workbook builds.
Keep legacy URLs, workbook files, question keys and existing student drafts.
"""

from bs4 import BeautifulSoup as B
import json, hashlib, re, html, collections
from pathlib import Path as P


def L(p):
    return json.loads(P(p).read_bytes())


def H(b):
    return hashlib.sha256(b).hexdigest()


def dump(o):
    return json.dumps(o, ensure_ascii=False, indent=2) + "\n"


def txt(el):
    return " ".join(el.stripped_strings).replace("\xa0", " ").strip() if el else ""


def put(el, t):
    assert el is not None, t
    el.clear()
    el.append(t)


def link(h, url, title, new=False):
    a = h.new_tag("a", href=url)
    a.string = title
    if new:
        a["target"] = "_blank"
        a["rel"] = "noopener"
    return a


def after(parent, child):
    parent.insert_after(child)


def newel(h, tag, s, **kw):
    el = h.new_tag(tag, attrs=kw)
    el.string = s
    return el


def fp(route):
    return route.lstrip("/") + ("index.html" if route.endswith("/") else "")


def dirs(r):
    return [fp(r["url"]), fp(r.get("canonical") or "/modules/" + r["alias"] + "/")]


def soup(p):
    return B((base / p).read_text(encoding="utf-8"), "html.parser")


here = P(__file__).resolve().parent
site = here.parents[1]
base = dest = site / "public"
libs = L(site / "data/student-library.json")
d = {
    str(r["n"]) if not r.get("geo") else "CGC1W-%03d" % r["n"]: r
    for r in libs["numbered"] + libs["geography"]
}
ed = {}
prompts = L(here / "predictions.json")
for batch in sorted(here.glob("lessons-*.json")):
    entries = L(batch)
    assert not set(entries).intersection(ed)
    ed.update(entries)
assert len(ed) == 303 and set(ed) == set(d)
assert all(
    len({x[f].casefold() for x in ed.values()}) == 303
    for f in ("lead", "title", "task")
)
geo = {k: x["steps"] for k, x in ed.items() if "steps" in x}
closing = {k: x["closing"] for k, x in ed.items() if "closing" in x}
opening = {k: x["opening"] for k, x in ed.items() if "opening" in x}
assert len(geo) == 78 and sum(map(len, geo.values())) == 290
assert set(opening) == set(closing) and len(closing) == 68
special_links = {
    "5": [
        (
            "https://www.nationalgallery.org.uk/paintings/antonello-da-messina-christ-crucified",
            "View Christ Crucified",
        )
    ],
    "12": [
        (
            "https://www.neh.gov/project/transatlantic-slave-trade-database",
            "Voyage estimates",
        ),
        (
            "https://www.brycchancarey.com/equiano/extract2.htm",
            "Read Equiano’s account",
        ),
    ],
    "45": [("#extended-evidence-1", "Read the later exchange")],
    "158": [
        (
            "https://www.archives.gov/founding-docs/constitution-transcript",
            "Read the Preamble",
        )
    ],
    "159": [
        (
            "https://www.archives.gov/founding-docs/amendments-11-27",
            "Find Amendment XIX",
        )
    ],
    "162": [
        (
            "https://www.nps.gov/knri/learn/historyculture/places.htm",
            "Hidatsa villages along the Knife River",
        )
    ],
    "163": [
        (
            "https://www.archives.gov/founding-docs/declaration-transcript",
            "Read the Declaration",
        )
    ],
    "166": [
        (
            "https://www.archives.gov/electoral-college/about",
            "How the Electoral College works",
        )
    ],
    "169": [
        (
            "https://science.nasa.gov/dwarf-planets/pluto/",
            "Read NASA’s account of Pluto",
        )
    ],
}
side71 = {
    "q1": "1. Which words in the opening make one side sound responsible for ending the relationship?",
    "q2": "2. Could those same words fit a decision that both sides agreed to? Explain what you would need to know.",
    "q3": "3. Which words in Part B tell you who moved the work? What did Don still have the power to decide?",
}


def notes(h, k, x):
    a = x.get("partA")
    if a:
        panel = h.select_one("#scene-notes")
        if not panel:
            panel = h.new_tag("div", id="scene-notes", attrs={"class": "ss-cues"})
            after(h.select_one(".ss-intro"), panel)
        panel.clear()
        panel.append(
            newel(
                h,
                "h2",
                (
                    "Don’s newspaper letter"
                    if k == "71"
                    else "Reading notes" if k in ["44", "45", "56"] else "Scene notes"
                ),
            )
        )
        panel.append(
            newel(h, "h3", "Part A · The opening words" if k == "71" else "Part A")
        )
        panel.append(newel(h, "p", a))
        if k == "71":
            panel.append(
                newel(
                    h,
                    "p",
                    "Who seems to have walked away? Choose the word that gave you that impression, then open Part B.",
                )
            )
        more = h.new_tag("details", id="scene-later")
        more.append(
            newel(
                h,
                "summary",
                (
                    "Part B · What Don says later in the letter"
                    if k == "71"
                    else "Part B · Read after your first impression"
                ),
            )
        )
        more.append(newel(h, "p", x["partB"]))
        if k == "71":
            credit = newel(h, "p", x["sourceCitation"] + " ")
            credit.append(
                link(h, x["reference"], "Read the full letter in INCITE", True)
            )
            more.append(credit)
        panel.append(more)
        if k in closing:
            if not h.select_one('.ss-cta a[href="#scene-notes"]'):
                h.select_one(".ss-cta").append(
                    link(h, "#scene-notes", "Read the scene notes")
                )
            view = h.select_one("#more-practice #watch")
            if view:
                paras = view.find_all("p", recursive=False)
                for p in paras:
                    if not p.get("class"):
                        p.decompose()
                view.append(newel(h, "p", a))
                if k == "71":
                    view.append(
                        newel(
                            h,
                            "p",
                            "The heading of the letter is “Why I’m Quitting Tobacco”.",
                        )
                    )
            later = h.select_one("#part-b > p")
            if later:
                put(later, x["partB"])
        if k in ("44", "45", "52", "56"):
            h.select_one(".ss-cta").append(link(h, "#scene-notes", "Read both parts"))
    if x.get("note"):
        panel = h.new_tag("div", id="quick-note", attrs={"class": "ss-cues"})
        panel.append(newel(h, "h2", "Reading notes"))
        panel.append(newel(h, "p", x["note"]))
        after(h.select_one(".ss-intro"), panel)
    if k in closing:
        short = h.select_one("#short-lesson .study-question")
        if short:
            put(short, opening[k])

            put(
                short.find_next_sibling("p"),
                "Answer Questions 1 and 2 using Part A. Read Part B before you answer Question 3.",
            )
        qs = {
            "q1": "1. Which word, action or image in Part A best supports your answer to the question above? Explain the connection.",
            "q2": "2. Give another possible meaning for that detail. What would help you choose between the two?",
            "q3": "3. Which detail in Part B did you find most revealing? Explain how it changed or confirmed your first answer.",
        }
        if k == "71":
            qs.update(side71)
        if k == "73":
            qs.update(
                q1="1. What is Bernard agreeing to in Part A? Which earlier question might have influenced him?",
                q2="2. Could he have held that view before the interview? How could you find out?",
                q3="3. What does the second “yes” mean? Compare the two final questions before you decide whether his opinion changed.",
            )
        qs["response"] = (
            "6. "
            + closing[k]
            + " Write at least six sentences. Use a detail from each part and answer one objection to your reading."
        )
        if k == "71":
            qs["response"] = (
                "6. "
                + closing[k]
                + " Write at least six sentences. Use the opening sentence and one later detail. Explain how moving a sentence would change the impression Don makes. Respond to another possible interpretation."
            )
        qs.update(q4="4. " + x["q4"], q5="5. " + x["q5"])
        for key, val in qs.items():
            el = h.select_one('#more-practice label[for="' + key + '"]')
            if el:
                put(el, val)
        for key, v in [
            ("#first-questions", "Your first reading"),
            ("#media-heading", "Try a different version"),
        ]:
            if el := h.select_one(key):
                put(el, v)
        for j, hint in [
            (
                1,
                "Find a detail another reader could point to. Then explain what you think it means.",
            ),
            (2, "What could the same detail mean if your first guess were wrong?"),
            (3, "Read your first answer again. Which new detail matters most to it?"),
        ]:
            p = h.select_one(f'[data-answer-fields="q{j}"] details p')
            if p:
                put(p, hint)
        for field, v in {
            "q4": "Change only the feature in the question. Which detail would a viewer or reader lose or gain?",
            "q5": "Name the decision in this example. Which detail would matter most to someone making it?",
        }.items():
            el = h.select_one(f'[data-answer-fields="{field}"] details p')
            if el:
                put(el, v)


def exercise(h, k, x):
    w = h.select_one("#workshop")
    put(
        w.select_one("#ws-heading"),
        (
            "Headline practice"
            if k == "71"
            else "Try the idea in another case" if k in geo else "Further practice"
        ),
    )
    put(w.select_one(".orientation"), x["setting"])
    top = w.select_one(".intro .route")
    if k in closing:
        top.clear()
        top.append(
            link(h, "#scene-notes", "Read the letter" if k == "71" else "Read Part A")
        )
        top.append(link(h, "#scene-later", "Open Part B"))
        top.append(link(h, "#ss-question", "Return to your task"))
    if k in special_links:
        for u, s in special_links[k]:
            if k == "45" and not h.find(id="extended-evidence-1"):
                u = "/modules/45/#extended-evidence-1"
            top.insert(0, link(h, u, s, not u.startswith("#")))
    for old in w.select('a[href="#short-lesson"]'):
        put(old, "Open the short activity")
    for old in w.select('a[href="#step-1"]'):
        put(old, "Return to step 1")
    if k in closing:
        for old in w.select('.stage a[href="#short-lesson"]'):
            old["href"] = "#ss-question"
            put(old, "Return to your task")
    prompts = w.select("p.focus-task")
    assert len(prompts) == 3, (k, len(prompts))
    for p, t in zip(prompts, ["question", "check", "transfer"]):
        put(p, x[t])
    stages = w.select("details.stage")
    for st, name, label in zip(
        stages,
        (
            [
                "1   Check the first sentence",
                "2   Check the promise",
                "3   Edit a festival headline",
            ]
            if k == "71"
            else ["1   First answer", "2   Look again", "3   Try a new case"]
        ),
        ["Your answer", "Your second answer", "Your answer to the new case"],
    ):
        put(st.select_one("summary"), name)
        put(st.select_one("label > span"), label)
    for j, t in enumerate(
        ["Go to question 2", "Go to question 3", "Compare with a sample answer"]
    ):
        put(w.select_one(f'button[data-go="{j}"]'), t)
    put(
        w.select_one('[data-draft="reflection"]')
        .find_parent("label")
        .select_one("span"),
        "What would you change after comparing answers? (Optional)",
    )
    put(w.select_one(".solution summary"), "One possible answer")
    put(w.select_one(".solution p"), x["example"])
    sp = stages[0].select_one("[data-hint] p")
    if sp:
        put(sp, x["worked"])
    hint = stages[0].select_one(":scope > small")
    if hint and k != "137":
        put(
            hint,
            (
                "Keep your map, chart or notes beside you."
                if k in geo
                else "You can answer on paper or in the space below."
            ),
        )
    solo = next(
        (s for s in w.select("summary") if txt(s) == "Can I work by myself?"), None
    )
    if solo and not re.search(
        r"partner|classmate|pair up|in a group|another student",
        " ".join(x[v] for v in ["question", "check", "transfer", "task", "start"]),
        re.I,
    ):
        solo.parent["hidden"] = ""
    elif solo:
        put(solo, "Working alone?")
        put(
            solo.find_next_sibling("p"),
            "Write both sides of the conversation. Have the second speaker question one part of your answer. Reply using a detail from the lesson. If your class will discuss this together, bring both parts with you.",
        )
    put(
        w.select_one("[data-feedback]"),
        "Practice answers and lesson notes save separately. On a shared device, save copies and clear your answers before leaving.",
    )
    if k == "71":
        put(w.select_one('a[href="#scene-notes"]'), "Read the opening")


def mainpage(h, k, x, r, sub=False):
    geo_mode = k in geo
    title = x["title"]
    put(h.title, title + " | " + r["source"] + " | Seminar Schools")
    h.select_one('meta[name="description"]')["content"] = x["task"]
    put(h.select_one("main h1"), title)
    if x.get("lead"):
        after(
            h.select_one("main h1"),
            newel(h, "p", x["lead"], **{"class": "seminar-question"}),
        )
        h.select_one('meta[name="description"]')["content"] = x["lead"]
    if h.body.has_attr("data-module-title"):
        h.body["data-module-title"] = title
    if geo_mode:
        put(h.select_one(".objective"), x["task"])
        put(h.select_one("section.study-start p"), x["start"])
        put(h.select_one("section.study-check p"), x["evidence"])
        items = h.select("p.activity")
        assert len(items) == len(x["steps"]), (k, len(items))
        for item, step in zip(items, x["steps"]):
            prefix = item.strong.extract()
            item.clear()
            item.append(prefix)
            item.append(" " + step)
    else:
        put(h.select_one(".ss-brief > p"), x["start"])
        put(h.select_one(".ss-response > p"), x["task"])
        put(h.select_one(".ss-response details p"), x["evidence"])
        put(
            h.select_one(".ss-response details summary"),
            "Check your headlines" if k == "71" else "Check your work",
        )
        if k == "71":
            put(h.select_one("#ss-question"), "Two headlines for the same story")
            put(
                h.select_one('label[for="ss-draft"]'),
                "Two headlines and one sentence explaining your choice",
            )
            put(h.select_one(".ss-cta a"), "Read the opening")
            h.select_one("#ss-draft")[
                "placeholder"
            ] = "Lucky Strike …\nDon Draper …\nI think Don would choose … because …"
        if not sub:
            if h.select_one("#more-practice .study-heading h2"):
                put(h.select_one("#more-practice .study-heading h2"), title)
            notes(h, k, x)
            for label in h.select("#more-practice p.lead"):
                if x.get("q1") and k != "63":
                    put(label, x["lead"])
            if x.get("q1") and h.select_one("#more-practice label[for=q1]"):
                label = h.select_one('#more-practice label[for="q1"]')
                assert label, k
                put(label, ("Question 1. " if k == "63" else "") + x["q1"])
            if k == "63" and h.select_one("[data-answer-fields=q1] ul li"):
                put(
                    h.select_one('[data-answer-fields="q1"] ul li'),
                    "Name a hairstyle and a way of moving. Say whether you saw them or imagined them.",
                )
            if k == "71" and h.select_one("#more-practice .study-source"):
                put(
                    h.select_one("#more-practice .study-source"),
                    "Would you still trust Don if you heard the same facts in a different order?",
                )
            if k.isdigit() and 136 <= int(k) <= 224:
                first = h.select_one('#more-practice label[for="q1"]')
                if first:
                    put(
                        first,
                        txt(first).replace(
                            "Before watching, give a tentative answer to this question. ",
                            "Before you watch, make a prediction. ",
                        ),
                    )
            for a in h.select('.ss-cta a[href^="https"]'):
                a["target"] = "_blank"
                a["rel"] = "noopener"
            if k == "53":
                anchor = (
                    "#lesson-evidence"
                    if h.select_one("#lesson-evidence")
                    else r["url"] + "#lesson-evidence"
                )
                h.select_one(".ss-cta").append(
                    link(h, anchor, "Read the shot descriptions")
                )
            if (
                k in ("5", "12", "35")
                and h.select_one("#lesson-evidence")
                and not h.select_one('.ss-cta a[href="#lesson-evidence"]')
            ):
                h.select_one(".ss-cta").append(
                    link(
                        h,
                        "#lesson-evidence",
                        (
                            "Read the scene description"
                            if k == "35"
                            else "See the lesson sources"
                        ),
                    )
                )
    if not sub:
        exercise(h, k, x)
        if x.get("partA") or x.get("note"):
            w = h.select_one("#workshop")
            context = h.new_tag("div", attrs={"class": "printcontext"})
            for line in [
                x["title"],
                "Don’s letter · “Why I’m Quitting Tobacco”" if k == "71" else "",
                x.get("note"),
                ("Part A · " + x["partA"]) if x.get("partA") else "",
                ("Part B · " + x["partB"]) if x.get("partB") else "",
            ]:
                if line:
                    context.append(newel(h, "p", line, **{"data-include": ""}))
            w.select_one(".orientation").insert_after(context)
        styles = h.new_tag("style")
        styles.string = """#workshop .printcontext{display:none}@media print{body.only-practice #workshop .printcontext{display:block;font-size:10pt;line-height:1.3}body.only-practice #workshop .printcontext p{margin:.3em 0;line-height:1.35;font-size:10pt}body.only-practice #workshop .stage>p.focus-task,body.only-practice #workshop .stage>label{break-after:avoid}body.only-practice #workshop .stage label{display:block;break-inside:avoid}body.only-practice #workshop :is(.snapshot,.stage>small,.stage>details:not([data-hint])){display:none!important}body.only-practice #workshop details.stage{break-inside:avoid}body.only-practice #workshop .stage{padding:10px 0}body.only-practice #workshop .intro{padding:4px 0}body.only-practice #workshop .printdraft{min-height:2.6em}}"""
        styles.string += (here / "lesson.css").read_text(encoding="utf-8")
        h.head.append(styles)
        if h.select_one("#scene-later"):
            scr = h.new_tag("script")
            scr.string = """document.querySelectorAll('a[href="#scene-later"]').forEach(a=>a.addEventListener('click',()=>{document.getElementById('scene-later').open=true}));"""
            h.body.append(scr)


byurl = {
    u: k
    for k, r in d.items()
    for u in (r["url"], r.get("canonical") or "/modules/" + r["alias"] + "/")
}
tally = collections.Counter()
oldtitles = {
    k: x["title"]
    for p in ["lessons-1-110", "lessons-111-225"]
    for k, x in L(site / "scripts" / (p + ".json")).items()
}


def finish(h, path):
    if path == "modules/english/ran/index.html":
        for el in h.select("[src],[href]"):
            key = "src" if el.has_attr("src") else "href"
            if el[key].endswith("images/ran-at-028.png"):
                el[key] = "/modules/1/images/ran-at-028.png"
            elif el[key] == "lesson-notes.js":
                el[key] = "/modules/1/lesson-notes.js"
            elif el[key].endswith("assets/classroom.js"):
                el[key] = "/modules/assets/classroom.js"
    for a in h.select("a[href]"):
        target = a["href"].split("#", 1)[0]
        if target not in byurl:
            continue
        code = byurl[target]
        r = d[code]
        t = ed[code]["title"]
        if code in geo and r["title"] in txt(a) and a.string:
            put(a, txt(a).replace(r["title"], t))
        elif a.string and (txt(a) == r["title"] or txt(a) == oldtitles.get(code)):
            put(a, t)
        elif a.string and txt(a).endswith(" · " + oldtitles.get(code, "--")):
            put(a, txt(a).rsplit(" · ", 1)[0] + " · " + t)
    out = dest / path
    out.parent.mkdir(exist_ok=True, parents=True)
    out.write_text(str(h), encoding="utf-8")


def one(row):
    k, r = row
    x = ed[k]
    for path in dirs(r):
        h = soup(path)
        legacy = [a.get("id") for a in h.select("textarea,input,canvas")]
        assert txt(h.select_one("main h1")) == oldtitles.get(k, r["title"]), path
        mainpage(h, k, x, r)
        if k in prompts:
            tips = h.select("#step-1 > details > p")
            if tips and h.select_one('#step-1 label[for="q1"]'):
                put(tips[0], prompts[k])
                if len(tips) > 1:
                    put(
                        tips[-1],
                        (
                            "Read your number aloud. Is the 3 in the hundreds place and the 5 in the ones place?"
                            if k == "137"
                            else "After you watch, name one detail that surprised you or supported your prediction."
                        ),
                    )
        if path != dirs(r)[0] and h.select_one("#more-practice > .study-action"):
            node = h.select_one("#more-practice > h2")
            if node:
                put(node, x["title"])
                if node.find_next_sibling("p"):
                    put(node.find_next_sibling("p"), x["lead"])
            for a in h.select('a[href="#more-practice"]'):
                if a.find_parent(class_="ss-cta") or a.find_parent(id="workshop"):
                    a["href"] = r["url"]
                    put(a, "Open the full lesson")
            if k == "71":
                cta = h.select_one(".ss-cta a.ss-go")
                cta["href"] = "#scene-notes"
                put(cta, "Read the opening")
                for more in h.select('.ss-cta a[href="#scene-notes"]')[1:]:
                    more.decompose()
        assert legacy == [a.get("id") for a in h.select("textarea,input,canvas")], k
        assert (
            len(h.select("main h1")) == 1 and txt(h.select_one("main h1")) == x["title"]
        ), k
        assert len(h.select("#workshop textarea[data-draft]")) == 4, k
        assert [txt(p) for p in h.select("#workshop p.focus-task")] == [
            x[t] for t in ["question", "check", "transfer"]
        ], k
        finish(h, path)
    return k


def verify_inputs():
    paths = sorted([p for r in d.values() for p in dirs(r)])
    assert len(paths) == len(set(paths)) == 606
    digest = H("".join(H((base / p).read_bytes()) for p in paths).encode())
    if digest != "224b6ddeb927536130f328379b16c813787150f324688db6b78521fe1ec2e456":
        raise ValueError(
            "Review upstream changes to lesson pages before applying this edition."
        )


if __name__ == "__main__":
    import multiprocessing as mp

    verify_inputs()
    with mp.Pool(3) as pool:
        completed = pool.map(one, d.items(), chunksize=5)
        if set(completed) != set(ed):
            raise RuntimeError("An expected lesson did not publish.")
    for k in ["rome", "zulu"]:
        path = "modules/rome-zulu/" + k + ".html"
        h = soup(path)
        mainpage(h, "225", ed["225"][k], dict(source=k.title()), True)
        finish(h, path)
    for path in [
        "modules/index.html",
        "modules/cgc1w/index.html",
        "modules/video-lessons/index.html",
        "modules/cgc1w/lessons/index.html",
        "modules/cgc1w/sustainability-lens/index.html",
        "modules/cgc1w/sources/index.html",
        "teaching/index.html",
        *["modules/" + s + "/index.html" for s in libs["subjects"]],
    ]:
        h = soup(path)
        for li in h.select("li[data-study-entry]"):
            k = (
                li["data-study-entry"]
                if li.get("data-kind") == "numbered"
                else "CGC1W-%03d" % int(li["data-study-entry"])
            )
            r = d[k]
            x = ed[k]
            title = li.select_one("h3 a")
            assert title["href"] == r["url"], (path, k, title)
            put(title, x["title"])
            put(title.find_parent("h3").find_next_sibling("p"), x["lead"])
            li["data-words"] = " ".join(
                [
                    k,
                    r["source"],
                    x["title"],
                    x.get("previousTitle", ""),
                    x["lead"],
                    x["task"],
                    li.get("data-words", ""),
                ]
            )
            tally[path] += 1
        finish(h, path)
    assert tally["modules/index.html"] == 303
    assert tally["modules/video-lessons/index.html"] == 89
    assert tally["modules/cgc1w/lessons/index.html"] == 28
    assert tally["modules/cgc1w/sustainability-lens/index.html"] == 27
    index = L(base / "js/teaching-index.json")
    for row in index:
        if row["kind"] != "Lesson":
            continue
        k = byurl[row["url"]]
        r = d[k]
        x = ed[k]
        row["words"] += " " + row["title"] + " " + k
        row["title"] = (r["source"] + " · " if k not in geo else "") + x["title"]
        row["info"] = x["lead"]
        row["words"] += " " + x["task"] + " " + x.get("previousTitle", "")
    (dest / "js").mkdir(exist_ok=True)
    (dest / "js/teaching-index.json").write_text(dump(index), encoding="utf-8")

    assert sum(r["kind"] == "Lesson" for r in index) == 303
    search = base / "search/index.html"
    token = H((base / "js/teaching-index.json").read_bytes())[:12]
    revised, n = re.subn(
        r"/js/teaching-index.json[?]v=[0-9a-f]+",
        "/js/teaching-index.json?v=" + token,
        search.read_text(encoding="utf-8"),
    )
    assert n == 1
    search.write_text(revised, encoding="utf-8")
    # Keep every teacher resource and its links. Change only lesson labels.
    pairs = {}
    for k, old in oldtitles.items():
        r = d[k]
        prefix = (
            '<a class="" href="' + r["url"] + '">' + html.escape(r["source"] + " · ")
        )
        pairs[prefix + html.escape(old) + "</a>"] = (
            prefix + html.escape(ed[k]["title"]) + "</a>"
        )
    for k in geo:
        r = d[k]
        prefix = '<a class="" href="' + r["url"] + '">'
        pairs[prefix + html.escape(r["title"]) + "</a>"] = (
            prefix + html.escape(ed[k]["title"]) + "</a>"
        )
    links = 0
    for page in (base / "teacherresources").rglob("index.html"):
        original = page.read_text(encoding="utf-8")
        if 'class="ss-linked"' not in original:
            continue
        result = original
        for old, new in pairs.items():
            if old in result:
                links += result.count(old)
                result = result.replace(old, new)
        if original != result:
            page.write_text(result, encoding="utf-8")
    print(
        "Verified 303 lessons, 606 routes,",
        sum(tally.values()),
        "catalogue entries and",
        links,
        "resource links.",
    )
