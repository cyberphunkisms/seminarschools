#!/usr/bin/env python3
"""Split the public Grammar Logic books and write the page-reader manifest.

    python public_books.py <public-grammar-folder> <output-folder>

The input folder contains catalog.json and its five published PDFs in books/.
The output is pages/<book-id>/<folio>.pdf and pages.json. Each leaf retains
its printed folio, selectable text, QR, and links. Intra-book links open the
corresponding public leaf. The release uses PyMuPDF 1.26.6 (MuPDF 1.26.11).
"""

import argparse
import hashlib
import json
import os
import re
import tempfile
from pathlib import Path

import pymupdf


def source_book_path(directory, relative):
    path = (directory / relative).resolve()
    if not path.is_relative_to(directory) or path.suffix.lower() != ".pdf":
        raise ValueError(f"Invalid public book path: {relative!r}")
    return path


def page_target(link, document, pages_by_xref):
    if link["kind"] == pymupdf.LINK_GOTO:
        return link["page"] + 1
    if link["kind"] == pymupdf.LINK_NAMED:
        # MuPDF exposes a /Fit destination as a named action even when the
        # PDF contains a direct reference to a page object.
        action = document.xref_object(link["xref"])
        match = re.search(r"/(?:Dest|D)\s*\[\s*(\d+)\s+0\s+R", action)
        if match:
            return pages_by_xref[int(match[1])]
        name = link.get("nameddest")
        if name:
            named = document.resolve_names().get(name, {})
            if named.get("page", -1) >= 0:
                return named["page"] + 1
        folio = str(link.get("page", ""))
        if folio.isdecimal():
            return int(folio)
    return None


def export_leaf(document, folio, book_id, title, base_url, digest, pages_by_xref, output):
    page = document[folio - 1]
    with pymupdf.open() as leaf:
        leaf.insert_pdf(document, from_page=folio - 1, to_page=folio - 1, links=False, annots=True)
        local_page = leaf[0]
        for link in page.get_links():
            target = page_target(link, document, pages_by_xref)
            if target is not None and 1 <= target <= len(document):
                url = f"{base_url}pages/{book_id}/{target:03}.pdf"
            elif link["kind"] == pymupdf.LINK_URI:
                url = link["uri"]
            else:
                raise ValueError(f"Unresolved PDF link in {book_id} on page {folio}")
            local_page.insert_link({"kind": pymupdf.LINK_URI, "from": link["from"], "uri": url})

        metadata = document.metadata.copy()
        metadata.pop("format", None)
        metadata.pop("encryption", None)
        metadata["title"] = f"{title} · page {folio}"
        leaf.set_metadata(metadata)

        # PDF trailer IDs normally use the clock. Stable IDs make two builds
        # of the same public edition byte-identical. The first identifies the
        # public folio, the second identifies its source edition.
        identity = f"{base_url}pages/{book_id}/{folio:03}.pdf"
        first = hashlib.sha256(identity.encode()).hexdigest()[:32]
        second = hashlib.sha256(f"{identity}|{digest}".encode()).hexdigest()[:32]
        leaf.xref_set_key(-1, "ID", f"[<{first}><{second}>]")
        leaf.save(output, garbage=4, deflate=True, use_objstms=1, no_new_id=True)


def page_entry(row, book_id, book_audience, instructor_ranges):
    folio = row["page"]
    restricted = (
        book_audience == "instructor"
        or row["role"] == "answer-guide"
        or any(first <= folio <= last for first, last in instructor_ranges)
    )
    declared = row.get("audience")
    if declared is not None and declared not in ("student", "instructor"):
        raise ValueError(f"Unknown page audience in {book_id} on page {folio}: {declared!r}")
    if restricted and declared == "student":
        raise ValueError(f"Conflicting instructor designation in {book_id} on page {folio}")
    entry = {
        "number": folio,
        "title": row["title"],
        "role": row["role"],
        "audience": "instructor" if restricted else declared or "student",
        "href": f"pages/{book_id}/{folio:03}.pdf",
    }
    if row.get("code"):
        entry["code"] = row["code"]
    return entry


def export_book(book, source_dir, stage, base_url):
    book_id = book["id"].lower()
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", book_id):
        raise ValueError(f"Invalid public book ID: {book['id']!r}")
    source = source_book_path(source_dir, book["path"]).read_bytes()
    digest = hashlib.sha256(source).hexdigest()
    if book.get("sha256") and book["sha256"] != digest:
        raise ValueError(f"The catalogue hash does not match {book['path']}")
    ranges = book["instructorOnlyPages"]
    entries = [page_entry(row, book_id, book["audience"], ranges) for row in book["pageIndex"]]
    with pymupdf.open(stream=source, filetype="pdf") as document:
        count = len(document)
        if book["pages"] != count or [entry["number"] for entry in entries] != list(range(1, count + 1)):
            raise ValueError(f"The page index does not match the PDF folios for {book_id}")
        if any(not (1 <= start <= end <= count) for start, end in ranges):
            raise ValueError(f"Invalid instructor-only page range for {book_id}")
        directory = stage / "pages" / book_id
        directory.mkdir(parents=True)
        pages_by_xref = {document.page_xref(i): i + 1 for i in range(count)}
        for entry in entries:
            export_leaf(document, entry["number"], book_id, book["title"], base_url,
                        digest, pages_by_xref, stage / entry["href"])

    audiences = {entry["audience"] for entry in entries}
    return {
        "id": book_id,
        "title": book["title"],
        "file": book["path"],
        "pageCount": count,
        "audience": next(iter(audiences)) if len(audiences) == 1 else "mixed",
        "instructorOnlyPages": ranges,
        "pages": entries,
    }


def build(source_dir, output_dir):
    source_dir = Path(source_dir).resolve()
    output_dir = Path(output_dir).resolve()
    catalog = json.loads((source_dir / "catalog.json").read_text(encoding="utf-8"))
    base_url = catalog["public_route"].rstrip("/") + "/"
    output_dir.mkdir(parents=True, exist_ok=True)

    # Finish every leaf before replacing published files or the reader index.
    # Adjacent HTML reader files in an existing output directory are retained.
    with tempfile.TemporaryDirectory(prefix=".book-pages-", dir=output_dir) as temporary:
        stage = Path(temporary)
        documents = [export_book(book, source_dir, stage, base_url) for book in catalog["books"]]
        manifest = {"documents": documents}
        index = stage / "pages.json"
        index.write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")) + "\n",
                         encoding="utf-8")
        for book in documents:
            (output_dir / "pages" / book["id"]).mkdir(parents=True, exist_ok=True)
            for entry in book["pages"]:
                os.replace(stage / entry["href"], output_dir / entry["href"])
        os.replace(index, output_dir / "pages.json")
    return len(documents), sum(book["pageCount"] for book in documents)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("source", type=Path, help="Public grammar folder containing catalog.json and books/")
    parser.add_argument("output", type=Path, help="Output folder for pages/ and pages.json")
    args = parser.parse_args()
    books, pages = build(args.source, args.output)
    print(f"Generated {pages} individual pages from {books} public books.")
