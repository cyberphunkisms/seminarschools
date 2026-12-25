"""Compile the existing Archipelagos companions from their matching saved edition."""
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as etree
import hashlib,json
R=Path(__file__).resolve().parent.parent
S=R/'Archipelagos'
P=S/'Archipelagos_Complete_Game.docx'
raw=(S/'Archipelagos_AI_Briefing.txt').read_bytes()
full=raw.decode('utf-8')
def section(name):
    marker='\n'+name+'\n'
    if full.count(marker)!=1:raise ValueError('Missing or duplicated briefing section '+name)
    return full.split(marker,1)[1].lstrip()
edition=section('GUIDE EDITION').splitlines()[0]
expected_hash=section('GUIDE SHA256').splitlines()[0]
actual_hash=hashlib.sha256(P.read_bytes()).hexdigest()
if expected_hash!=actual_hash:raise ValueError('The guide and its supplied AI briefing do not match. Preserve both files and reconcile the edition before rebuilding.')
current_rules=json.JSONDecoder().raw_decode(section('CURRENT SCENARIO-LED RULES'))[0]
earlier_model=json.JSONDecoder().raw_decode(section('OPTIONAL EARLIER NUMERICAL MODEL'))[0]
instructions=full.split('\nGUIDE EDITION\n',1)[0].rstrip()+'\n'
guide=section('COMPLETE MATCHING GAME GUIDE')
ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main','wp':'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing'}
with ZipFile(P) as z:root=etree.fromstring(z.read('word/document.xml'))
figures=[x.get('descr') for x in root.findall('.//wp:docPr',ns) if x.get('descr')]
pack={
    'schema_version':'1.2','star_file':'arch','game_id':'archipelagos','title':'Archipelagos',
    'guide_edition':edition,'ai_required':False,'role':'optional_scenario_assistant',
    'human_dm_retains_authority':True,'referee_title':'Dominus Mundi','separate_civilization_game':'Dominium Mundi',
    'opening_pages':[1,2,3,4],'current_rules':current_rules,'earlier_numerical_model':earlier_model,
    'guide_sha256':actual_hash,'guide_filename':P.name,
    'guide_url':'https://seminarschools.com/Archipelagos/Archipelagos_Complete_Game.docx',
    'pdf_url':'https://seminarschools.com/Archipelagos/Archipelagos_Complete_Game.pdf',
    'instruction_text':instructions,'guide_full_text':guide,'figure_descriptions':figures,
    'briefing_full_text':full,
    'legacy_editions':{'2026-11-04-archipelagos-11':'editions/2026-11-04-archipelagos-11/archipelagos-star.json'},
}
(S/'archipelagos-star.json').write_text(json.dumps(pack,ensure_ascii=False,indent=2)+'\n', newline="")
(S/'archipelagos-star.txt').write_bytes(raw)
(S/'guide.txt').write_text(guide, newline="")
(S/'ai-instructions.txt').write_text(instructions, newline="")
print(json.dumps({'AI_pack':'built','guide_edition':edition,'guide_characters':len(guide),'figures':len(figures),'guide_sha256':actual_hash,'current_rules_mode':current_rules.get('mode'),'earlier_model_status':earlier_model.get('status')}))
