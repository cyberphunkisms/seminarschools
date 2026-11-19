"""Reproduce the complete prose/field reading of the immutable V5.1.2 workbook."""
from pathlib import Path
import hashlib,json,xml.etree.ElementTree as ET,zipfile

root=Path(__file__).resolve().parents[1]
relative='polymyth/coherence/Polymyth_Coherence_Assessment_Instrument_V5.1.2.xlsx'
p=root/relative;digest=hashlib.sha256(p.read_bytes()).hexdigest()
assert digest=='0624c76e0ae1351dcfe6a9d2cabf6e4e581820b63a0fc40e5ad755bbd1d93550','Established instrument changed'
N={'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main','r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}
sheets=[];formula_digest=hashlib.sha256();formula_count=0
with zipfile.ZipFile(p) as z:
    shared=[''.join(e.itertext()) for e in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('s:si',N)] if 'xl/sharedStrings.xml' in z.namelist() else []
    rels={e.attrib['Id']:e.attrib['Target'].lstrip('/') for e in ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
    for sh in ET.fromstring(z.read('xl/workbook.xml')).find('s:sheets',N):
        target=rels[sh.attrib['{'+N['r']+'}id']];target=target if target.startswith('xl/') else 'xl/'+target
        cells=[];count=0
        for c in ET.fromstring(z.read(target)).findall('.//s:c',N):
            f=c.find('s:f',N);v=c.find('s:v',N)
            if f is not None:
                count+=1;formula_count+=1;formula_digest.update((sh.attrib['name']+'!'+c.attrib['r']+'\0'+(f.text or '')+'\n').encode());continue
            if c.attrib.get('t')=='s':value=shared[int(v.text)] if v is not None else ''
            elif c.attrib.get('t')=='inlineStr':value=''.join(c.find('s:is',N).itertext())
            else:value=v.text if v is not None else ''
            if value:cells.append({'cell':c.attrib['r'],'value':value})
        sheets.append({'name':sh.attrib['name'],'non_formula_cells':cells,'formula_count':count})
assert len(sheets)==35 and formula_count==85768
record={'schema':'coherence-workbook-reading-v1','source':relative,'source_sha256':digest,'coverage':'Every nonempty non-formula cell in all 35 sheets, including all criteria, protocol, QA, sources, governance, application prompts and column labels. Formula execution remains in the source workbook and is not claimed by this reading export.','formula_count':formula_count,'formula_location_digest':formula_digest.hexdigest(),'sheets':sheets}
out=root/'UPDATE_SOURCES/COHERENCE_UPDATE_2026-10-29/instrument-v5.1.2-reading.json'
raw=(json.dumps(record,ensure_ascii=False,indent=2)+'\n').encode()
catalog=json.loads((root/'data/polymyth-coherence-version-catalog.json').read_text())
expected=next(s for v in catalog['versions'] if v['version']=='5.1.2' for s in v['sources'] if s['role']=='complete-workbook-prose-and-field-reading')
assert hashlib.sha256(raw).hexdigest()==expected['sha256'],'Reading export differs from its registered source'
out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(raw)
print('Coherence reading export reproduced from all 35 sheets; native workbook and formulas unchanged.')
