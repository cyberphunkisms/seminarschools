"""Display labels only. Raw source title, UTC instant, ID and history remain intact."""
from datetime import datetime,timezone
import re
TITLE=re.compile(r"(?:Full Moon|New Moon) — (\d{4}-\d{2}-\d{2})")
UTC=re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|\+00:00)")
MINUTE=re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?:Z|\+00:00)")

def utc_lunar_instant(event, public_record=None):
    title=str(event.get("title") or "")
    match=TITLE.fullmatch(title)
    projected=(public_record or {}).get("temporal") or event.get("temporal") or {}
    raw=str(projected.get("start") or event.get("date") or "")
    # Authoring canonical rows precede projection; their exact source identity
    # and timestamp contract must agree with the known celestial source.
    canonical_swiss=event.get("source_id")=="swiss-ephemeris" and event.get("record_kind")=="event" and event.get("date_precision")=="exact" and event.get("timezone")=="America/Toronto"
    if not match or event.get("time_precision")!="exact" or not UTC.fullmatch(raw):
        return None
    if projected and projected.get("type")!="global-instant":
        return None
    if not projected and not canonical_swiss:
        return None
    try: instant=datetime.fromisoformat(raw.replace("Z","+00:00")).astimezone(timezone.utc)
    except ValueError: return None
    return instant if instant.date().isoformat()==match.group(1) else None

def display_title(event, public_record=None):
    title=str(event.get("title") or "Untitled listing")
    return title+" (UTC)" if utc_lunar_instant(event,public_record) else title

def history_copy(event, lang, public_record=None):
    old=[str(x) for x in event.get("previous_dates") or [] if str(x)]
    instant=utc_lunar_instant(event,public_record)
    if not old: return None
    # Mixed or materially different earlier dates keep original label.
    if instant and len(old)==1 and MINUTE.fullmatch(old[0]):
        try: previous=datetime.fromisoformat(old[0].replace("Z","+00:00")).astimezone(timezone.utc)
        except ValueError: previous=None
        if previous and 0 <= (instant-previous).total_seconds() < 60:
            if lang=="fr":
                return ("Ancien relevé UTC (précision à la minute)",old[0]+". La même minute UTC est désormais indiquée à la seconde.")
            if lang=="both":
                return ("Earlier UTC record (minute precision) · Ancien relevé UTC (précision à la minute)",old[0]+". The same UTC minute is now recorded to the second. · La même minute UTC est désormais indiquée à la seconde.")
            return ("Earlier UTC record (minute precision)",old[0]+". The same UTC minute is now recorded to the second.")
    return ({"fr":"Date précédente","both":"Previous date · Date précédente"}.get(lang,"Previous date")," · ".join(old))
