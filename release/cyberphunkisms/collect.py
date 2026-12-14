"""Collect the published writing for Florilegium without changing its sources."""
import calendar
import json
import re
from datetime import date, datetime
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

from bs4 import BeautifulSoup


DIARY = "/polymyth/devilsdiary/"
NOTEBOOK = "/polymyth/devils-notebook/"
SECTIONS = {
    DIARY: "The Devil’s Diary", NOTEBOOK: "The Devil’s Notebook",
    "/marginalia/": "Marginalia", "/nutrition/": "Nutrition", "/agora/": "The Agora",
    "/sabachtan-seminar/": "Sabachtan Seminar", "/ohm-dome/": "Ohm Dome",
}
ORDINALS = ("first second third fourth fifth sixth seventh eighth ninth tenth eleventh "
            "twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth "
            "nineteenth twentieth").split()
ORDINALS += ["twenty-" + word for word in ORDINALS[:9]] + ["thirtieth", "thirty-first"]
FIELDS = "id title date sectionId sectionLabel sectionUrl postUrl excerpt tags".split()
EXCLUDE = {"draft", "drafts", "private", "hidden", "unlisted", "preview", "scheduled"}


def _day(text):
    """Read either a Diary dateline or the publication date in an article listing."""
    text = " ".join(text.lower().split())
    if found := re.search(r"\b\d{4}-\d\d-\d\d(?=\b|t\d)", text):
        return date.fromisoformat(found[0]).isoformat()
    if found := re.search(r"\b([a-z-]+) of ([a-z]+), in the year (\d{4})", text):
        ordinal, month, year = found.groups()
        day = ORDINALS.index(ordinal) + 1
    elif found := re.search(r"\b([a-z]+) (\d{1,2}), (\d{4})", text):
        month, day, year = found.groups()
    else:
        raise ValueError(f"Unrecognised article date {text!r}")
    months = calendar.month_abbr if len(month) == 3 else calendar.month_name
    return date(int(year), list(months).index(month.title()), int(day)).isoformat()


def _url(value, base="/"):
    """Normalize local post paths and absolute Seminar Schools links to a single key."""
    if not isinstance(value, str) or not value or re.search(r"[\s\\%?#\x00-\x1f]", value):
        raise ValueError(f"Invalid article URL {value!r}")
    url = urlsplit(value)
    if url.scheme or value.startswith("//"):
        if url.scheme not in {"https", "http"} or url.netloc.lower() not in {
            "seminarschools.com", "www.seminarschools.com"
        }:
            raise ValueError(f"Expected a Seminar Schools URL, got {value!r}")
    path = url.path or "/"
    if not path.startswith("/"):
        path = base + path
    if "//" in path or any(part in {".", ".."} for part in path.split("/")):
        raise ValueError(f"Invalid article path {value!r}")
    path = path.removesuffix("/index.html").rstrip("/")
    return path if path.endswith(".html") else path.rstrip("/") + "/"


def _public(row):
    if any(str(row.get(flag)).lower() in {"true", "1"} for flag in EXCLUDE):
        return False
    if any(str(row.get(flag)).lower() in {"false", "0"} for flag in ("published", "public")):
        return False
    return (str(row.get("status", "published")).lower() in {"published", "public", "live"}
            and str(row.get("visibility", "public")).lower() == "public")


def _visible(tag):
    return (not tag.has_attr("hidden") and not EXCLUDE.intersection(tag.get("class", []))
            and _public({k[5:]: v or True for k, v in tag.attrs.items() if k.startswith("data-")}))


def _page(public, path):
    file = public / path.lstrip("/")
    if path.endswith("/"):
        file /= "index.html"
    if not file.is_file() or not file.resolve().is_relative_to(public):
        return None
    doc = BeautifulSoup(file.read_text(encoding="utf-8"), "html.parser")
    # Some intentionally published Diary entries ask robots not to index them.
    if not all(_visible(tag) for tag in doc.select("html, body, main")):
        return None
    if len(doc.select("article")) == 1 and not doc.select_one(".article-list, #article-list") and not _visible(doc.article):
        return None
    return doc


def _excerpt(tag):
    if not tag:
        return ""
    for note in tag.select("sup.fn"):
        note.decompose()
    sentences = re.split(r"(?<=[.!?])\s+", " ".join(tag.get_text().split()), maxsplit=2)
    first_two = " ".join(sentences[:2])
    return first_two if len(first_two) <= 220 else sentences[0]


def _listed(public):
    for section, label in SECTIONS.items():
        index = _page(public, section)
        if not index:
            continue
        selector = "ol.leaves > li" if section == DIARY else ":is(.article-list, #article-list) > :is(li, article, .article-item)"
        for item in index.select(selector):
            link = item.select_one("a.title[href], a.article-title[href]") or item.select_one("a[href]")
            if not link or not all(map(_visible, (item.parent, item, link))):
                continue
            path = _url(link["href"], section)
            if section == DIARY and not re.fullmatch(DIARY + r"\d+/", path):
                continue  # The Replies have their own undated collection.
            page = _page(public, path)
            if not page or path == section or page.select_one(".article-list, ol.leaves, #post-list"):
                continue
            stamp = item.select_one("time[datetime]") or item.select_one(".when, .article-meta, .article-date")
            if not stamp and section != DIARY:
                stamp = page.select_one(".post-date, time[datetime]")
            if not stamp:
                raise ValueError(f"Missing date in the listing for {path}")
            slug = Path(path).stem
            section_id = Path(section).name
            key = f"devils-diary-{slug}" if section == DIARY else slug
            if section not in (DIARY, NOTEBOOK):
                key = f"{section_id}-{slug}"
            snippet = (page.select_one("p.lede, .post-meta-row + p")
                       or item.select_one(".article-excerpt") or page.select_one("article p"))
            yield dict(id=key, title=link.get_text(" ", strip=True),
                       date=_day(stamp.get("datetime") or stamp.get_text(" ", strip=True)),
                       sectionId=section_id, sectionLabel=label, sectionUrl=section,
                       postUrl=path, excerpt=_excerpt(snippet), tags=[])


def _registered(root, public):
    # build_section.py writes to the old root blog manifest. New sections can
    # publish a posts.json of their own anywhere under public/.
    sources = [root / "blog/posts.json", *sorted(public.rglob("posts.json"))]
    for file in sources:
        if not file.is_file() or file.is_symlink():
            continue
        if EXCLUDE.intersection(file.relative_to(root).as_posix().lower().split("/")):
            continue
        manifest = json.loads(file.read_text(encoding="utf-8"))
        if isinstance(manifest, list):
            yield from manifest
        elif _public(manifest):
            # Never use the previous generated feed as input to the next build.
            if not manifest.get("_generated"):
                yield from manifest.get("posts", [])
            yield from manifest.get("manualPosts", [])


def collect(root: Path, personal: list[dict]) -> list[dict]:
    """Return the dated public articles in descending order, one per canonical URL."""
    root = Path(root).resolve()
    public = root / "public"
    today = datetime.now(ZoneInfo("America/Toronto")).date()
    posts = {}
    indexes = {*SECTIONS, "/", "/blog/", "/florilegium/", "/cyberphunkisms/", DIARY + "replies/"}
    for source, rows in (("index", _listed(public)), ("manifest", _registered(root, public)),
                         ("personal", personal)):
        for row in rows:
            if not _public(row):
                continue
            section = _url(row["sectionUrl"])
            url = _url(row["postUrl"], section)
            if url in indexes or url == section or EXCLUDE.intersection(url.lower().split("/")):
                continue
            if source == "manifest":
                page = _page(public, url)
                if not page or page.select_one(".article-list, ol.leaves, #post-list"):
                    continue
            entry = {key: row[key] for key in FIELDS}
            entry.update(sectionUrl=section, postUrl=url)
            if url in posts and url.startswith(DIARY):
                entry.update(date=posts[url]["date"], title=posts[url]["title"])
            day = date.fromisoformat(entry["date"])
            if day.isoformat() != entry["date"]:
                raise ValueError(f"Expected YYYY-MM-DD for {url}")
            if day > today:
                continue
            if not all(isinstance(entry[k], str) and entry[k].strip() for k in FIELDS[:-2]):
                raise ValueError(f"Incomplete article metadata for {url}")
            if (not isinstance(entry["excerpt"], str) or not isinstance(entry["tags"], list)
                    or not all(isinstance(tag, str) for tag in entry["tags"])):
                raise ValueError(f"Invalid excerpt or tags for {url}")
            posts[url] = entry
    if len({post["id"] for post in posts.values()}) != len(posts):
        raise ValueError("Different articles share the same ID")
    return sorted(posts.values(), key=lambda p: p["date"], reverse=True)
