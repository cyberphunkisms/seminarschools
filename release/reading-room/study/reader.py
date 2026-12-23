from pathlib import Path as P
import base64,json,hashlib,shutil,re,ast,os,sys
HERE=P(__file__).resolve().parent
os.chdir(HERE)
def text(path):return P(path).read_text()
def dump(v):return json.dumps(v,separators=(',',':'),ensure_ascii=False)
def sha(v):return hashlib.sha256(v).hexdigest()
w=P(sys.argv[1]).resolve()/'workshop'
corrections=json.loads(text('corrections.json'))
applied=set()
for name in ['studio.js','readings.js','seminars.js']:
 f=w/name
 data=f.read_text()
 for src,dst in corrections.items():
  if src in data:
   applied.add(src)
   data=data.replace(src,dst)
 f.write_text(data)
assert len(applied)==len(corrections)-1 and next(iter(set(corrections)-applied)) in corrections
assert all(corrections[a] in text('inquiry.json') for a in set(corrections)-applied)
def data(k):return json.loads((w/k).read_text().split('=',1)[1].strip().rstrip(';'))
s=data('seminars.js');r=data('readings.js')
st=json.JSONDecoder().raw_decode((w/'studio.js').read_text().split('const studies=',1)[1])[0]
over=ast.literal_eval(text('../studies.py').split('bookOnly=',1)[1].split('def prompt',1)[0].strip())
order=json.loads(text('order.json'));inq=json.loads(text('inquiry.json'))
coll={'main':{},'earlier':{}}
for m,books in order.items():
 for n,pairs in books.items():
  mn=m=='main';u=s['units' if mn else 'legacy'][n];d=st[m][n];series=[]
  assert sorted(c for c,a in pairs)==sorted(r['courses'])
  assert sorted(pairs,key=lambda t:t[1])==pairs
  for ix,(c,t) in enumerate(pairs+[['own',7]],1):
   ref=url=''
   if c=='own':prompt=inq[m][n]
   else:
    x=r['standards']['seminar-'+n if mn else 'novel-'+n[0]+'-'+n[1:]][c]
    ref=x['codes'];url=x['url']
    if c in ('ENG3U','ENG4U'):
     ref=d['skill'];url='https://www.edu.gov.on.ca/eng/curriculum/secondary/english1112currb.pdf#page='+('47' if c=='ENG3U' else '97')
     prompt=d['eng'+c[3]]
    else:prompt=u['courses'][c]
    if mn:prompt=over.get(n,{}).get(c,prompt)
   series.append(dict(uid=('s.' if mn else 'c.')+n+'.'+c,ix=ix,rank=t,code=c,label='Open inquiry' if c=='own' else c,ref=ref,url=url,text=prompt))
  coll[m][n]=series
for key in ['uid','text']:assert len({a[key] for v in coll.values() for p in v.values() for a in p})==880

scripts='/*! '+text('pdf-lib-LICENSE.md')+' */\n'+text('qrcode.js')+'\n;\n'+text('pdf-lib.min.js')+'\n;\n'
add=text('collective.js').replace('__COLLECTION__',dump(coll)).replace('pdfURL(!old)','pdfURL(book,!old)')+"\nconst collectiveImage=file=>embedded?paint(file):'../workshop/'+file;\n"+text('custom.js')+'\n'
invites=json.loads(text('invitations.json'))
essay=text('collective.py')
qs=ast.literal_eval(essay.split('essay_questions=',1)[1].split('essay_entries=',1)[0])
es=ast.literal_eval(essay.split('essay_entries=',1)[1].split('essay_steps=',1)[0])
add+=text('invite.js').replace('__ILLUSTRATED_PAGES__',dump(json.loads(text('notebook-pages.json')))).replace('__SUN_TRADITIONS__',dump(json.loads(text('sun.json')))).replace('__INVITATIONS__',dump(invites)).replace('__ESSAYS__',dump({b:dict(questions=qs[b],opening=es[b])for b in 'pk'}))+'\n'
css=text('collective.css')+'\n'+text('invite.css')
def upgrade(js):
 def change(a,b):
  nonlocal js
  assert js.count(a)==1,(a,js.count(a))
  js=js.replace(a,b)
 change('const cleared=new Set();',add+'const cleared=new Set();')
 change('function setRoom(){',"function setRoom(){picked='';")
 change('function nav(b,n=\'\',prior=false,via=\'standard\',c=course){',"function nav(b,n='',prior=false,via='standard',c=course,choice=''){")
 change('history.pushState(null,\'\',bookURL(b,p));',"if(choice)p.set('try',choice);history.pushState(null,'',bookURL(b,p));")
 change("const short=q==='standard'&&!(form.answer&&!form.verdict);","const qrParams=new URLSearchParams(local?location.hash.slice(1):location.search);const short=(q==='standard'&&!(form.answer&&!form.verdict))||qrParams.has('try')||qrParams.get('all')==='1';")
 change('const forms=Object.keys(work).sort(',"const forms=Object.keys(work).filter(k=>Object.keys(work[k]).some(p=>p!=='pdfChoices'&&p!=='touched')).sort(")
 change("!['photo','sound','gauge'].includes(z)","!['photo','sound','gauge','pdfChoices','inquiryReviewed'].includes(z)")
 change("return ({doorEntry:","if(/^(recorded|inquiryDraft)Copy/.test(k))return 'Earlier draft '+k.match(/[0-9]+$/)?.[0];if(/^illustrated[1-4]$/.test(k))return 'Illustrated question '+k.slice(-1);return ({sunDraft:'Sun traditions · First entry',sunReturn:'Sun traditions · Second reading',sunOwnDraft:'Sun traditions · My question',sunOwnReturn:'Sun traditions · Revised question',inquiryAnswer:'My inquiry',inquiryEvidence:'My evidence',inquiryDraft:'First draft',inquiryRevision:'Reconsidering my inquiry',doorEntry:")
 change("return detail(esc(title(b)+' · '+(opening?", """const qs=!opening&&b!=='f'?bundle(x,prior):null, details=qs?.find(t=>t.code===c);
 const showInquiry=qs&&(v.inquiryEvidence||v.inquiryAnswer||v.inquiryDraft);
 const prompt=showInquiry?'<p>'+esc(qs.at(-1).text)+'</p><button type="button" class="plain" data-inquire="'+qs.at(-1).uid+'">Return to my inquiry</button>':'';
 return detail(esc(title(b)+' · '+(opening?""")
 change("+(v.mark?' '+icon('mark'):''),Object.entries(v)", """+(v.mark?' '+icon('mark'):''),prompt+(details&&r==='standard'&&(v.verdict||v.citeLine)?'<p>'+esc(details.text)+'</p>':'')+Object.entries(v)""")
 change('if(el.hasAttribute(\'data-pane\'))',"""if(el.dataset.inquire){const [pr,n]=el.dataset.inquire.split('.');$('#drawer').close();nav(n[0],n,pr==='c','standard',course,'own');return}
 if(el.hasAttribute('data-pane'))""")
 change("$('#contents').scrollIntoView();break;", """if(book!=='f')$('.ledgerHead .tools').insertAdjacentHTML('beforeend',galleryLink(book));mountVolume();$('#contents').scrollIntoView();break;""")
 part="\n}\ndocument.addEventListener('input',e=>{const name=e.target.dataset.field;"
 change(part,'\n mountVolume();'+part)
 change("if(name){put(name,e.target.value);afterClass();","if(name){if(book!=='f'&&id&&e.target.closest('.claim')&&['verdict','citeLine','revisionNote'].includes(name)){keepAnswer(name,e.target.value);return}put(name,e.target.value);afterClass();")
 handlers=js[js.index(" if(m==='seal'){"):js.index(" if(m==='original'||m==='study')")]
 change(handlers," const answerValue=n=>book==='f'?form[n]:readAnswer(n),setAnswer=(n,v)=>book==='f'?put(n,v):keepAnswer(n,v);\n"+handlers.replace('form.verdict',"answerValue('verdict')").replace('form.recorded',"answerValue('recorded')").replace('form[z]','answerValue(z)').replace("put('recorded',","setAnswer('recorded',").replace("put('studyDone',","setAnswer('studyDone',"))
 change("const deepEntry=b=>work[b+'.opening.'+course]?.[frameKey(b)]||'';",'function deepEntry(b){\n const prefix=b+\'.opening.\';\n return Object.entries(work).filter(([k,row])=>k.startsWith(prefix)&&typeof row?.[frameKey(b)]===\'string\'&&row[frameKey(b)].trim()).map(([k,row])=>({course:k.slice(prefix.length),text:row[frameKey(b)]})).sort((a,d)=>a.course.localeCompare(d.course));\n}\nfunction openingEvidence(notes){\n if(notes.length===1)return \'<p>Opening note · \'+esc(notes[0].course)+\'</p><blockquote>\'+shortText(notes[0].text)+\'</blockquote>\';\n return \'<p>Choose an earlier opening note to compare. Each keeps its original course label.</p>\'+notes.map(n=>\'<details name="opening-evidence"><summary>Opening note · \'+esc(n.course)+\'</summary><blockquote>\'+shortText(n.text)+\'</blockquote></details>\').join(\'\');\n}')
 change("(trace?'<blockquote>'+shortText(trace)+'</blockquote>':",'(trace.length?openingEvidence(trace):')
 change("let p=new URLSearchParams(local&&location.hash.startsWith('#b=')?location.hash.slice(1):location.search)","let p=studyParams()")
 change("setRoom();navBar();","setRoom();navBar();if(studyView()==='invite'){renderIntro();return}if(studyView()==='essay'){renderEssay();return}")
 change("if(el.id==='course')nav(book,id,old,q,el.value);","if(el.id==='course'){const view=studyView();if(view)enterStudy(view,el.value);else nav(book,id,old,q,el.value)}")
 change("const n=frameKey(book),v=form[n]||'';", "const n=b.dataset.ownFirst?'ownOpening':frameKey(book),v=form[n]||'';")
 change("if(v.trim()){put(n,v);", "if(v.trim()){if(!form.initialEntry&&n!=='ownOpening')put('initialEntry',v);put(n,v);")
 change("if(/^(recorded|inquiryDraft)Copy/.test(k))","if(/^more(ENG[234][UDCEP]|ESLDO|own)$/.test(k))return 'Further question · '+(k==='moreown'?'Open inquiry':k.slice(4));if(k==='ownOpening')return 'My independent opening';if(k==='preRevision')return 'Looking again';if(/^pre(ENG[234][UDCEP]|ESLDO|own)$/.test(k))return 'Pre-reading · '+(k==='preown'?'Open inquiry':k.slice(3));if(k==='initialEntry')return 'First version';if(k==='preExperiment')return 'Pre-reading experiment';if(k==='essayFocus')return 'My essay question';if(/^(recorded|inquiryDraft)Copy/.test(k))")
 change("<h3>Build your argument</h3><p>'+info[book].essay+'</p>'+detail", "<h3>Build your argument</h3>'+(book==='f'?'<p>'+info[book].essay+'</p>':'')+detail")
 change("field('support','Connect three passages. What changes between them?',5)", "field('support',book==='f'?'Connect three passages. What changes between them?':'Start with two passages that pull your claim in different directions. If a third scene changes your mind, give it a place in the essay. Include the chapter or part and page for each passage.',5)")
 change("field('draft','Write the essay.',14)","field('draft',book==='f'?'Write the essay.':'Write your essay for a reader who knows the novel and disagrees with you.',14)")
 change("if(el.dataset.action==='essayChoice')","if(el.dataset.action==='essay'&&book!=='f'){enterStudy('essay');return}if(el.dataset.action==='essayChoice')")
 change("mountVolume();$('#contents').scrollIntoView()","mountVolume();invitationHome();$('#contents').scrollIntoView()")
 change(" mountVolume();\n}"," mountVolume();invitationHome();\n}")
 change('<section class="customArea">',"""<section><h3>Before you read</h3><div class="flex">'+paperChoices()+'</div></section><section class="customArea">""")
 change("Now try addressing the sun directly. Which word in your description of the morning would have to change first?", "If you turned to address the sun directly, which word in your description of the morning would have to change first?")
 change("Follow the girl’s gaze through the railings in Manet’s painting. By the time you return to the book on the woman’s lap, who has been looking straight at you?", "As you follow the girl’s gaze through the railings in Manet’s painting, how long does it take you to notice who has been looking straight at you?")
 change("Read your caption again, this time as if the girl in the doorway could read it over your shoulder. Where would you pause?", "If the girl in the doorway could read your notebook over your shoulder, where might you pause?")
 return scripts+js
js=upgrade((w/'studio.js').read_text())
(w/'studio.js').write_text(js)
(w/'studio.css').write_text((w/'studio.css').read_text()+'\n'+css)
print('Verified 880 distinct questions for the shared reader.',flush=True)
