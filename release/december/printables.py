"""Revise the two printable questions without replacing the existing QR, links or layout."""
import hashlib
import json
from pathlib import Path
import fitz

def update_printables():
    manifest = Path('PDF_QR_RELEASE_MANIFEST.json')
    data = json.loads(manifest.read_bytes())
    rows = {row['path']:row for row in data['direct_pdfs']}
    question = b'How can a colour send a message?'
    for name in ('lesson','worksheet'):
        path = Path('public/modules/209') / (name + '.pdf')
        row = rows[path.as_posix()]
        original = path.read_bytes()
        assert hashlib.sha256(original).hexdigest() == row['output_sha256']
        with fitz.open(stream=original, filetype='pdf') as document:
            assert len(document) == row['output_pages'] == 1
            page = document[0]
            old_links = page.get_links()
            stream, = page.get_contents()
            content = page.read_contents()
            if content.count(question) == 2:
                continue
            content = content.replace(b'When can silence communicate information?', question)
            if name == 'lesson':
                content = content.replace(
                    b'this question. When can silence communicate) Tj T* (information?',
                    b'this question.) Tj T* (' + question)
                content = content.replace(
                    b'Silent evidence. Use four counters and two coloured pencils to model one arrangement from) Tj T* '
                    b'(the film. Each speaker describes only what their assigned person can see. A listener) Tj T* '
                    b'(challenges any claim requiring a hidden view.',
                    b'Spoken clues. Use four counters and two coloured pencils to model one arrangement from) Tj T* '
                    b'(the film. Say one colour using only visible hats and the colours heard on earlier turns.) Tj T* '
                    b'(A listener challenges any claim that depends on seeing a hidden hat.')
            assert content.count(question) == 2 and b'silen' not in content.lower()
            document.update_stream(stream, content)
            output = document.tobytes(no_new_id=True)
        with fitz.open(stream=output, filetype='pdf') as check:
            assert len(check) == 1 and check[0].get_links() == old_links
            assert check[0].get_text().count(question.decode()) == 2
            assert any(link.get('uri') == row['destination'] for link in old_links)
        path.write_bytes(output)
        row['output_sha256'] = hashlib.sha256(output).hexdigest()
        row['status'] = 'revised-question'
        row['preserved_links_forms_text_geometry'] = False
    manifest.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
