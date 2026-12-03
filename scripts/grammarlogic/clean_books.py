#!/usr/bin/env python3
"""Build the public vocabulary workbook from its issued PDF and verify the five books.

    python clean_books.py materialize-egv ORIGINAL_PDF PROJECT_QR OUTPUT_PDF
    python clean_books.py verify BOOK_DIRECTORY

Uses PyMuPDF 1.26.6 / MuPDF 1.26.11. The reference JSON next to this file
describes the approved public book hashes, printable exercise pages, safe
destinations and geometry of the project mark.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import tempfile
import re
from urllib.parse import urlsplit

import pymupdf as pdf


REFERENCE = Path(__file__).with_name("reference-books.json")
SAFE_DOCUMENT_KEYS = {"Type", "Pages", "Outlines", "PageMode"}
SAFE_PAGE_KEYS = {"Type", "Parent", "Resources", "Contents", "MediaBox", "CropBox", "Rotate", "Annots", "BleedBox", "TrimBox", "ArtBox"}
BLACKLIST = (
    "EmbeddedFile", "EmbeddedFiles", "Filespec", "FileAttachment", "AF", "AFRelationship",
    "JavaScript", "JS", "OpenAction", "AA", "Launch", "SubmitForm", "ImportData", "GoToR",
    "GoToE", "AcroForm", "XFA", "Widget", "RichMedia", "Movie", "Sound", "Collection",
    "OC", "OCG", "OCGs", "OCProperties", "Metadata", "MetadataDate", "PieceInfo", "Thumb",
    "PresSteps", "EmbeddedFDFs", "Requirements", "SpiderInfo", "Trans", "3D", "XObjectMetadata",
)
FORBIDDEN = re.compile(r"/(?:" + "|".join(BLACKLIST) + r")(?=[\s\[<>/()\]]|$)")
DEST = re.compile(r"/(?:Dest|D)\s*\[\s*(\d+)\s+0\s+R\s+/(Fit|XYZ)\b([^\]]*)\]")
NUM = re.compile(r"^(?:null|[-+]?(?:\d+(?:\.\d*)?|\.\d+))$")
SAFE_MARKED_CONTENT = re.compile(
    rb"/Artifact\s+BMC\b|/(?:Standard|H1|H2|Link|Title)\s*<<\s*/MCID\s+\d+\s*>>\s*BDC\b"
)


def hash_bytes(data):
    return hashlib.sha256(data).hexdigest()


def fingerprint(value):
    return hash_bytes(json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode())


def numbers(values):
    return [round(v, 3) for v in values]


def pdf_numbers(values):
    return " ".join(f"{v:.6f}".rstrip("0").rstrip(".") or "0" for v in values)


def safe_uri(url, hosts):
    address = urlsplit(url)
    if address.scheme not in ("https", "http") or address.hostname not in hosts or address.username or address.password:
        raise ValueError("A link is outside the registered public destinations")
    return url


def get_destination(document, xref, by_xref):
    match = DEST.search(document.xref_object(xref))
    if not match:
        raise ValueError("Unregistered PDF destination")
    ref, mode, params = match.groups()
    values = params.split()
    if (mode == "Fit" and values) or (mode == "XYZ" and len(values) != 3) or not all(NUM.fullmatch(v) for v in values):
        raise ValueError("Unexpected PDF destination operands")
    return {"page": by_xref[int(ref)], "view": mode,
            "values": [None if v == "null" else float(v) for v in values]}


def dest_array(doc, destination):
    tail = " ".join("null" if v is None else pdf_numbers([v]) for v in destination["values"])
    return f"[{doc.page_xref(destination['page']-1)} 0 R /{destination['view']} {tail}]"


def navigation(source, hosts):
    by_xref = {source.page_xref(i): i + 1 for i in range(len(source))}
    links = []
    for page in source:
        rows = []
        for link in page.get_links():
            if link["kind"] == pdf.LINK_URI:
                target = {"uri": safe_uri(link["uri"], hosts)}
            elif link["kind"] in (pdf.LINK_GOTO, pdf.LINK_NAMED):
                target = get_destination(source, link["xref"], by_xref)
            else:
                raise ValueError("The source contains a non-reading PDF action")
            rows.append({"rect": list(link["from"]), "target": target})
        links.append(rows)
    outlines = []
    for level, title, _, options in source.get_toc(simple=False):
        target = get_destination(source, options["xref"], by_xref)
        public_options = {k: options[k] for k in ("color", "bold", "italic", "collapse") if k in options}
        count_type,count = source.xref_get_key(options["xref"],"Count")
        if count_type == "int":
            public_options["childCount"] = int(count)
        outlines.append([level,title,target,public_options])
    return links, outlines


def rebuild_navigation(doc, links, outlines):
    # New annotation dictionaries contain only a visible rectangle, zero border
    # and one vetted web or in-book reading destination.
    for page, rows in zip(doc, links):
        refs = []
        for row in rows:
            target = row["target"]
            area = pdf.Rect(row["rect"]) * ~page.transformation_matrix
            if "uri" in target:
                action = "<< /S /URI /URI " + pdf.get_pdf_str(target["uri"]) + " >>"
            else:
                action = "<< /S /GoTo /D " + dest_array(doc,target) + " >>"
            xref = doc.get_new_xref()
            doc.update_object(xref, f"<< /Type /Annot /Subtype /Link /Rect [{pdf_numbers(area)}] /Border [0 0 0] /A {action} >>")
            refs.append(f"{xref} 0 R")
        if refs:
            doc.xref_set_key(page.xref,"Annots","["+" ".join(refs)+"]")
    if outlines:
        toc = []
        for level,title,target,opts in outlines:
            public = {"kind":pdf.LINK_GOTO,"page":target["page"]-1,"to":pdf.Point(0,0),
                      **{k:v for k,v in opts.items() if k!="childCount"}}
            toc.append([level,title,target["page"],public])
        doc.set_toc(toc)
        for result, (_,_,target,opts) in zip(doc.get_toc(simple=False), outlines):
            xref = result[3]["xref"]
            doc.xref_set_key(xref,"A/D",dest_array(doc,target))
            if "childCount" in opts:
                doc.xref_set_key(xref,"Count",str(opts["childCount"]))


def source_text_is_printable(doc):
    if doc.get_ocgs():
        raise ValueError("Optional-content layers require a separate visible-source review")
    for page in doc:
        for span in page.get_texttrace():
            if span["type"] not in (0, 1, 2) or span["opacity"] <= 0 or span.get("layer"):
                raise ValueError("Nonprinting text appeared in the input")
            if not pdf.Rect(span["bbox"]).intersects(page.rect):
                raise ValueError("Off-page text appeared in the input")


def remove_empty_images(doc):
    # Earlier public editions used transparent one-pixel placeholders where a
    # QR was removed. Remove the paint command and let resource cleanup discard
    # those images and masks. No attachment stream is read or copied.
    for page in doc:
        page.clean_contents(sanitize=True)
        blank = set()
        for xref, mask, width, height, _, _, _, name, *_ in page.get_images(full=True):
            if width == height == 1 and mask and not any(pdf.Pixmap(doc,mask).samples):
                blank.add(name)
        if blank:
            assert len(page.get_contents()) == 1
            xref = page.get_contents()[0]
            data = doc.xref_stream(xref)
            expr = rb"/(?:" + b"|".join(re.escape(n.encode()) for n in blank) + rb")\s+Do\b"
            doc.update_stream(xref, re.sub(expr,b"",data))
            page.clean_contents(sanitize=True)


def structure_checks(doc, allowed_hosts, expected_qr, require_qr=True):
    if doc.embfile_count() or doc.get_xml_metadata() or doc.get_ocgs():
        raise ValueError("Unexpected attached, layered or metadata content")
    if set(doc.xref_get_keys(doc.pdf_catalog())) - SAFE_DOCUMENT_KEYS:
        raise ValueError("Unexpected document-catalogue keys")
    if doc.xref_get_key(-1, "Info")[0] != "null":
        raise ValueError("A document metadata dictionary is present")
    for x in range(1,doc.xref_length()):
        obj = doc.xref_object(x)
        if FORBIDDEN.search(obj):
            raise ValueError(f"Unexpected active, attached or hidden object at xref {x}")
        if re.search(r"/S\s*/(?:Rendition|Sound|Movie|Hide|Named|SetOCGState|GoTo3DView|Trans)\b",obj):
            raise ValueError("Unexpected active PDF action")
    source_text_is_printable(doc)
    for page in doc:
        if set(doc.xref_get_keys(page.xref)) - SAFE_PAGE_KEYS:
            raise ValueError(f"Unexpected page dictionary on page {page.number+1}")
        if list(page.annots() or []) or list(page.widgets() or []):
            raise ValueError("Only reading links are permitted")
        # Retain only numeric accessibility markers and standard print artifacts.
        remaining = SAFE_MARKED_CONTENT.sub(b"", page.read_contents())
        if re.search(rb"(?:^|\s)(?:BMC|BDC|DP|MP)(?=\s|$)",remaining):
            raise ValueError("Unregistered marked or alternate content")
        images = page.get_image_info(xrefs=True)
        if require_qr and (len(images)!=1 or images[0]["digest"].hex()!=expected_qr):
            raise ValueError(f"Unexpected QR artwork or additional image on page {page.number+1}")
        for link in page.get_links():
            if link["kind"] == pdf.LINK_URI:
                safe_uri(link["uri"],allowed_hosts)
            elif link["kind"] not in (pdf.LINK_NAMED,pdf.LINK_GOTO):
                raise ValueError("Unexpected public action")


def write_clean(source, output, reference, extra=None, expected_sha=None):
    allowed = set(reference["publicLinkHosts"])
    source_text_is_printable(source)
    links, outlines = navigation(source,allowed)
    with pdf.open() as clean:
        # Graft pages only into a fresh catalogue. No document-level embedded
        # file, name tree, Info, XML metadata, script, annotation or form follows.
        clean.insert_pdf(source,links=False,annots=False,widgets=False)
        for page in clean:
            for key in set(clean.xref_get_keys(page.xref))-SAFE_PAGE_KEYS:
                clean.xref_set_key(page.xref,key,"null")
        remove_empty_images(clean)
        if extra:
            extra(clean,links)
        rebuild_navigation(clean,links,outlines)
        clean.xref_set_key(-1,"Info","null")
        # Do not create a clock-derived trailer ID. Outputs are reproducible.
        payload=clean.tobytes(garbage=4,deflate=True,use_objstms=1,no_new_id=True)
    with pdf.open(stream=payload) as final:
        structure_checks(final,allowed,reference["projectQr"]["pixelDigest"])
    if expected_sha and hash_bytes(payload) != expected_sha:
        raise ValueError("The generated public PDF does not match its registered release hash")
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as stream:
        temporary = Path(stream.name)
        try:
            stream.write(payload)
            stream.close()
            temporary.chmod(0o644)
            os.replace(temporary, output)
        finally:
            temporary.unlink(missing_ok=True)


def materialize_egv(source_path, qr_path, output_path, ref):
    settings=ref["egvOrigin"]
    if source_path.resolve() == output_path.resolve():
        raise ValueError("Use a separate output path to preserve the issued workbook")
    source=source_path.read_bytes()
    qr=qr_path.read_bytes()
    if hash_bytes(source)!=settings["sha256"] or hash_bytes(qr)!=ref["projectQr"]["sha256"]:
        raise ValueError("The input is not the registered public workbook and project QR")
    target=ref["projectQr"]["url"]
    def add_print_marks(doc,links):
        first=doc[0]
        cap=settings["coverCaption"]
        first.insert_text(tuple(cap["origin"]),cap["text"],fontname="helv",fontsize=cap["size"],
                          color=tuple(v/255 for v in cap["rgb"]))
        links[0].append({"rect":cap["linkRect"],"target":{"uri":target}})
        image=0
        for run in settings["qrPlacements"]:
            area=pdf.Rect(run["rect"])
            for n in range(run["first"],run["last"]+1):
                page=doc[n-1]
                image=page.insert_image(area,xref=image,**({} if image else {"stream":qr}))
                links[n-1].append({"rect":run["rect"],"target":{"uri":target}})
    with pdf.open(stream=source) as doc:
        write_clean(doc, output_path, ref, add_print_marks, ref["books"]["egv"]["sha256"])


def visible_facts(doc,hosts):
    links,outlines=navigation(doc,hosts)
    link_rows=[[[numbers(r["rect"]),r["target"]] for r in rows]for rows in links]
    return {"pages":len(doc),"textSha256":fingerprint([p.get_text("text") for p in doc]),
            "links":sum(map(len,links)),"linksSha256":fingerprint(link_rows),
            "outlineEntries":len(outlines),"outlinesSha256":fingerprint(outlines)}


def verify(directory,ref):
    for key,entry in ref["books"].items():
        path=directory/entry["filename"]
        if hash_bytes(path.read_bytes())!=entry["sha256"]:
            raise ValueError(f"Public release hash mismatch: {path.name}")
        with pdf.open(path) as doc:
            structure_checks(doc,set(ref["publicLinkHosts"]),ref["projectQr"]["pixelDigest"])
            facts=visible_facts(doc,set(ref["publicLinkHosts"]))
            if facts!=entry["facts"]:
                raise ValueError(f"Public printable contents or navigation mismatch: {path.name}")
        print(f"{key}: {facts['pages']} pages, {facts['links']} vetted links")


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__.splitlines()[0])
    commands=parser.add_subparsers(dest="command",required=True)
    egv=commands.add_parser("materialize-egv")
    for name in ["original_pdf","project_qr","output_pdf"]:egv.add_argument(name,type=Path)
    check=commands.add_parser("verify");check.add_argument("book_directory",type=Path)
    args=parser.parse_args()
    reference=json.loads(REFERENCE.read_text(encoding="utf-8"))
    if args.command=="materialize-egv":materialize_egv(args.original_pdf,args.project_qr,args.output_pdf,reference)
    else:verify(args.book_directory,reference)
