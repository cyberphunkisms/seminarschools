"""Public evidence presentation shared by both canonical detail generators.

Legacy confirmation flags remain unchanged. Only explicit field-level receipts
become public claims of documented fields. Rebuilding never verifies a source.
"""
import datetime
import html
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

def esc(value):
    return html.escape(str(value or ''), quote=True)

def safe_source(value):
    try:
        url = urlsplit(str(value or ''))
        return str(value) if url.scheme == 'https' and url.hostname and not url.username and not url.password else ''
    except ValueError:
        return ''

def verification_note(event):
    documented = any(receipt.get('source_url') and receipt.get('checked_at') and receipt.get('fields') for receipt in event.get('field_evidence', []))
    label = 'Some fields documented; inspect listing evidence' if documented else 'Field-level evidence receipt pending; earlier assessment retained'
    return label + '. Last recorded source check: ' + str(event.get('last_checked_at') or 'not recorded')[:10] + '.'

def status_label(event, public_record, lang='en'):
    documented = public_record.get('review', {}).get('field_support') == 'documented'
    if lang == 'fr':
        return 'Champs documentés dans les preuves' if documented else 'Preuves par champ à vérifier'
    return 'Fields documented in evidence' if documented else 'Field evidence needs review'

def review_metadata(event, public_record):
    cadence = 14 if public_record.get('temporal', {}).get('type') == 'undated' else 7 if event.get('record_kind') == 'opportunity' else 30
    checked = str(event.get('last_checked_at') or '')[:10]
    try:
        due = (datetime.date.fromisoformat(checked) + datetime.timedelta(days=cadence)).isoformat()
    except ValueError:
        due = ''
    return {'checked_on':checked,'cadence_days':cadence,'due_on':due}

def evidence_html(event, public_record, lang='en'):
    fr = lang == 'fr'
    heading = 'Sources et vérification' if fr else 'Sources and verification'
    receipts = []
    for receipt in event.get('field_evidence', []):
        source = safe_source(receipt.get('source_url'))
        fields = receipt.get('fields')
        checked = str(receipt.get('checked_at') or '')
        if not source or not isinstance(fields, list) or not fields or not checked:
            continue
        field_labels = {'date':'date', 'eligibility':'admissibilité', 'cost':'frais', 'submission':'travail demandé', 'benefit':'avantage', 'lifecycle_status':'état du programme', 'location':'lieu', 'timezone':'fuseau horaire'}
        fields_text = ', '.join(field_labels.get(str(x), str(x).replace('_', ' ')) if fr else str(x).replace('_', ' ') for x in fields)
        note = receipt.get('note_fr') if fr else receipt.get('note')
        note = note or receipt.get('note') or ''
        receipts.append(f'<li><a href="{esc(source)}" target="_blank" rel="noopener noreferrer">{esc(receipt.get("source_name") or source)}</a>'
                        f'<p>{"Champs vérifiés" if fr else "Checked fields"} · {esc(fields_text)}</p>'
                        f'<p>{esc(note)}</p><p>{"Consulté le" if fr else "Retrieved"} <span data-source-retrieved-at="{esc(checked)}">{esc(checked)}</span></p></li>')
    if receipts:
        content = '<ul class="pm-evidence-receipts">' + ''.join(receipts) + '</ul>'
    else:
        text = ('Cette fiche conserve une ancienne évaluation éditoriale. Aucune preuve détaillée par champ n’a encore été consignée. Vérifiez les renseignements décisifs auprès de l’organisateur.' if fr else
                'This listing preserves an earlier editorial assessment. A field-level verification receipt has not yet been recorded. Check decisive details with the organizer.')
        content = f'<p>{text}</p>'
    review = public_record.get('review', {})
    review = review_metadata(event, public_record)
    cadence, due = review['cadence_days'], review['due_on']
    if due and cadence:
        content += f'<p>{"Révision éditoriale visée" if fr else "Editorial review target"} <span data-editorial-review-date="{esc(due)}">{esc(due)}</span> · {esc(cadence)} {"jours entre révisions" if fr else "days between reviews"}.</p>'
    if public_record.get('temporal', {}).get('type') == 'undated':
        sid = str(event.get('id') or '')
        content += f'<p><a type="application/rss+xml" href="/polymythseminars/watches/{esc(sid)}.xml">{"Suivre les mises à jour de cette fiche (RSS)" if fr else "Follow updates to this watch (RSS)"}</a></p>'
        content += f'<p>{"Ajoutez ce lien à un lecteur RSS pour recevoir les modifications publiées. Aucune adresse courriel ni aucun compte Polymythcal n’est requis." if fr else "Add this link to a feed reader to receive published changes. No email address or Polymythcal account is required."}</p>'
    content += f'<p>{"Le suivi repose sur les vérifications effectivement consignées. Enregistrer une fiche ne déclenche aucune notification." if fr else "Monitoring reflects recorded checks. Saving a listing does not send notifications."}</p>'
    content += f'<p><a href="/polymythseminars/{"fr/" if fr else ""}method/">{"Méthode, états et incertitudes" if fr else "Method, statuses and uncertainty"}</a></p>'
    return f'<section class="pm-event-evidence" aria-label="{heading}"><h2>{heading}</h2>{content}</section>'

def decision_html(event, public_record, lang='en'):
    if event.get('record_kind') != 'opportunity':
        return ''
    fr = lang == 'fr'
    labels = {'eligibility':('Eligibility','Admissibilité'), 'cost':('Entry cost','Frais de participation'),
              'submission':('Required submission','Travail demandé'), 'benefit':('Prize or benefit','Prix ou avantage'),
              'deadline_precision':('Deadline precision','Précision de l’échéance')}
    decision = public_record.get('decision') or event.get('decision_fields') or {}
    rows = []
    for key, pair in labels.items():
        value = decision.get(key + '_fr') if fr else decision.get(key)
        value = value or decision.get(key)
        if not value and key == 'deadline_precision':
            value = ('Heure de clôture non publiée' if fr else 'Closing time unpublished') if event.get('time_precision') != 'exact' else str(event.get('timezone') or 'Time zone unpublished')
        if not value:
            value = 'À vérifier auprès de l’organisateur' if fr else 'Check with the organizer'
        rows.append(f'<div><dt>{pair[1 if fr else 0]}</dt><dd>{esc(value)}</dd></div>')
    return f'<section class="pm-event-decision"><h2>{"Avant de postuler" if fr else "Before applying"}</h2><dl class="pm-event-facts">{"".join(rows)}</dl></section>'

def description_notice(public_record, lang='en'):
    language = str(public_record.get('description_language') or 'und')
    if lang != 'fr' and language != 'und':
        return ''
    if lang == 'fr':
        text = 'Description conservée dans sa langue d’origine. Sa traduction française n’a pas été validée.'
    else:
        text = 'The description is retained as recorded. Its language has not been independently established.'
    return f'<p class="pm-description-language">{text}</p>'

def readable_dates(event, public_record, lang='en'):
    fr = lang == 'fr'
    months = (['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'] if fr else
              ['January','February','March','April','May','June','July','August','September','October','November','December'])
    def label(key):
        value = public_record.get(key)
        if not value:
            return ''
        try:
            moment = datetime.datetime.fromisoformat(str(value).replace('Z','+00:00'))
            if event.get('time_precision') == 'exact' and moment.tzinfo:
                moment = moment.astimezone(ZoneInfo(event.get('timezone') or 'America/Toronto'))
            if event.get('date_precision' if key == 'date' else 'end_date_precision') == 'month':
                return f'{months[moment.month-1]} {moment.year}'
            day = f'{moment.day} {months[moment.month-1]} {moment.year}' if fr else f'{months[moment.month-1]} {moment.day}, {moment.year}'
            return day + (' · ' + moment.strftime('%H:%M %Z') if event.get('time_precision') == 'exact' else '')
        except (ValueError, KeyError):
            return str(value)
    start, end = label('date'), label('end_date')
    return f'{start} {"au" if fr else "to"} {end}' if end and end != start else start
