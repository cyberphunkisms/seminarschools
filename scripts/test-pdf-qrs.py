#!/usr/bin/env python3
"""Regression tests using real rendered PDFs; fixtures are temporary."""
import importlib.util,io,json,subprocess,sys,tempfile,unittest,zipfile
from pathlib import Path
import fitz
from pdf_qr import BB,HOME,qr_png,repair_pdf,verify_preservation,integrity
spec=importlib.util.spec_from_file_location('verify_pdf_qrs',Path(__file__).with_name('verify-pdf-qrs.py'))
v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)

def pdf(url=BB,covered=False,encrypted=False,form=False):
    d=fitz.open();p=d.new_page();p.insert_text((45,50),'Existing resource text')
    if url:p.insert_image(fitz.Rect(400,650,472,722),stream=qr_png(url))
    if covered:p.draw_rect(fitz.Rect(400,650,472,722),fill=(1,1,1),color=None)
    if form:
        w=fitz.Widget();w.field_name='answer';w.field_type=fitz.PDF_WIDGET_TYPE_TEXT;w.field_value='Keep this answer';w.rect=fitz.Rect(40,90,300,160);p.add_widget(w)
    return d.tobytes(encryption=fitz.PDF_ENCRYPT_AES_256,owner_pw='owner',user_pw='secret') if encrypted else d.tobytes()

class QRTests(unittest.TestCase):
    def check(self,data,url=BB):return v.inspect(('bookwormcard/test.pdf',data,None,url,150))
    def test_actual_decoding(self):self.assertEqual(self.check(pdf())['status'],'verified-digital')
    def test_missing(self):self.assertEqual(self.check(pdf(None))['status'],'failed')
    def test_wrong_image_despite_expected_name(self):self.assertEqual(self.check(pdf(HOME))['status'],'failed')
    def test_obscured_embedded_qr(self):self.assertEqual(self.check(pdf(covered=True))['status'],'failed')
    def test_encrypted_is_inaccessible(self):self.assertEqual(self.check(pdf(encrypted=True))['status'],'inaccessible')
    def test_corrupt_is_inaccessible(self):self.assertEqual(self.check(b'bad PDF')['status'],'inaccessible')
    def test_unknown_category(self):self.assertEqual(self.check(pdf(),None)['status'],'failed')
    def test_unexplained_external_code_alongside_valid_code(self):
        d=fitz.open(stream=pdf(),filetype='pdf');d[0].insert_image(fitz.Rect(40,600,112,672),stream=qr_png('https://example.org/wrong'))
        self.assertEqual(self.check(d.tobytes())['status'],'failed')
    def test_missing_file_is_inaccessible(self):self.assertEqual(self.check(None)['status'],'inaccessible')
    def test_release_command_rejects_missing_and_wrong_codes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            public=root/'public'
            project=public/'bookwormcard'
            project.mkdir(parents=True)
            (project/'index.html').write_text('<title>Bookwormcard</title>')
            handout=project/'test.pdf'
            report=root/'qr-report.json'
            command=[sys.executable,str(Path(v.__file__).resolve()),'--root',str(public),
                     '--routes-root',str(public),'--report',str(report)]
            for url,code,message in [
                (BB,0,None),
                (None,1,'No QR decoded from the rendered PDF'),
                (HOME,1,'Incorrect project destination '+HOME),
            ]:
                with self.subTest(url=url):
                    handout.write_bytes(pdf(url))
                    result=subprocess.run(command,capture_output=True,text=True)
                    self.assertEqual(result.returncode,code,result.stdout+result.stderr)
                    rows=json.loads(report.read_text())['items']
                    self.assertEqual(len(rows),1)
                    self.assertEqual(rows[0]['path'],'bookwormcard/test.pdf')
                    if message:
                        self.assertIn(message,rows[0]['errors'])
                    else:
                        self.assertEqual(rows[0]['destination_route'],'verified-local')
    def test_nested_zip_discovery(self):
        with tempfile.TemporaryDirectory() as tmp:
            inner=io.BytesIO()
            with zipfile.ZipFile(inner,'w') as z:z.writestr('bookwormcard/test.pdf',pdf())
            with zipfile.ZipFile(Path(tmp)/'outer.zip','w') as z:z.writestr('inner.zip',inner.getvalue())
            found=list(v.discover(Path(tmp)));self.assertEqual(len(found),1);self.assertEqual(found[0][0],'outer.zip!inner.zip!bookwormcard/test.pdf')
    def test_remove_known_leaf_with_two_qr_codes(self):
        with tempfile.TemporaryDirectory() as tmp:
            a=Path(tmp)/'source.pdf';b=Path(tmp)/'out.pdf'
            d=fitz.open(stream=pdf(None),filetype='pdf');p=d.new_page()
            p.insert_image(fitz.Rect(40,600,112,672),stream=qr_png(HOME))
            p.insert_image(fitz.Rect(400,600,472,672),stream=qr_png(BB));d.save(a)
            change=repair_pdf(a,b,BB,source_pages=1)
            self.assertEqual(len(fitz.open(b)),1);self.assertEqual(verify_preservation(a,b,change),[])
            self.assertEqual(self.check(b.read_bytes())['status'],'verified-digital')
    def test_repair_keeps_filled_field_and_original_page(self):
        with tempfile.TemporaryDirectory() as tmp:
            a=Path(tmp)/'source.pdf';b=Path(tmp)/'out.pdf';a.write_bytes(pdf(HOME,form=True))
            result=repair_pdf(a,b,BB)
            self.assertEqual(integrity(a),integrity(b));self.assertEqual(verify_preservation(a,b,result),[])
            self.assertEqual(self.check(b.read_bytes())['status'],'verified-digital')

if __name__=='__main__':unittest.main()
