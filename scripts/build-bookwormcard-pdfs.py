#!/usr/bin/env python3
"""Build the starter and optional worksheets from the shared creation prompts."""
from argparse import ArgumentParser
from pathlib import Path
import json, os, re, shutil
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ByteStringObject, NameObject
from card_pdf_accessibility import TaggedCardCanvas, finish_accessibility
from reportlab.lib.colors import HexColor, Color, white
from reportlab.pdfbase.pdfmetrics import stringWidth, registerFont
from reportlab.pdfbase.ttfonts import TTFont
registerFont(TTFont("CardSans", str(Path(__file__).resolve().parents[1]/"bookwormcard/vendor/fonts/DejaVuSans.ttf")))
registerFont(TTFont("CardSans-Bold", str(Path(__file__).resolve().parents[1]/"bookwormcard/vendor/fonts/DejaVuSans-Bold.ttf")))

ROOT=Path(__file__).resolve().parents[1]
DATA=json.loads((ROOT/'bookwormcard/creation-content.json').read_text())
OUT=Path(os.environ.get('BB_PDF_OUTPUT', str(ROOT/'bookwormcard/pdf')))
PRIORITY_PREFERENCES='priorityPreferences'
INK=HexColor('#20352e');GREEN=HexColor('#265e49');MUTED=HexColor('#40594b');LINE=HexColor('#a8bdb0');WASH=HexColor('#f3f7f1')
RAINBOW=['#8a4a32','#c47a2e','#a09030','#3d8a5a','#4070a8','#6850a0','#9050a0','#a84858']
M=44;WIDTH=524;H=792

def lines(text,size=11,width=WIDTH,font='CardSans'):
    result=[]
    for para in text.split('\n'):
        current=''
        for word in para.split():
            trial=(current+' '+word).strip()
            if stringWidth(trial,font,size)<=width:current=trial
            else:
                if current:result.append(current)
                current=word
        result.append(current)
    return result

def text(c,s,x,y,size=11,width=WIDTH,font='CardSans',color=INK,leading=None):
    c.setFillColor(color);c.setFont(font,size);lead=leading or size*1.3
    c.text_role='H1' if size>=19 else 'H2' if font.endswith('-Bold') and size>=12 else 'P'
    for line in lines(s,size,width,font):c.drawString(x,y,line);y-=lead
    return y

def header(c,title,sub):
    for i,color in enumerate(RAINBOW):
        c.setFillColor(HexColor(color));c.rect(M+i*WIDTH/len(RAINBOW),766,WIDTH/len(RAINBOW),4,fill=1,stroke=0)
    text(c,'BOOKWORMBURROWS',M,744,10,font='CardSans-Bold',color=GREEN)
    text(c,title,M,712,25,font='CardSans-Bold',color=INK)
    return text(c,sub,M,689,11.5,color=MUTED)-10

def footer(c,page,total,kind):
    c.artifact_text=True
    c.setStrokeColor(LINE);c.line(M,48,568,48)
    url='https://seminarschools.com/bookwormcard/'
    text(c,url,M,34,8.5,width=480,color=MUTED)
    c.linkURL(url,(M,31,M+stringWidth(url,'CardSans',8.5),44),relative=0)
    text(c,f'{page} / {total}',533,34,8.5,width=50,color=MUTED)
    c.artifact_text=False

def box(c,key,x,y,w,h,tooltip,maxlen=100):
    # Keep the ruling in the printed page, underneath transparent form fields.
    c.saveState()
    c.setFillColor(WASH);c.setStrokeColor(LINE);c.setLineWidth(.75)
    c.rect(x,y,w,h,fill=1,stroke=1)
    c.setLineWidth(.4)
    baseline=h-17
    while baseline>=6:
        c.line(x+7,y+baseline,x+w-7,y+baseline)
        baseline-=16
    c.restoreState()
    c.acroForm.textfield(name='bb_'+key,tooltip=tooltip,x=x,y=y,width=w,height=h,
        fontName='Courier',fontSize=11,borderStyle='solid',borderWidth=.75,
        borderColor=LINE,fillColor=WASH,textColor=INK,forceBorder=False,
        fieldFlags='multiline',value='',maxlen=maxlen)
    c.response('bb_'+key)

def preserve_writing_lines(p,reading_order):
    # A widget's opaque default appearance otherwise covers the printed lines.
    # Removing its background also keeps the lines visible after digital filling.
    writer=PdfWriter();writer.clone_document_from_reader(PdfReader(p))
    form=writer.root_object['/AcroForm']
    if '/DA' in form:form[NameObject('/DA')]=ByteStringObject(str(form['/DA']).encode('ascii'))
    for page in writer.pages:
        for ref in page.get('/Annots',[]):
            widget=ref.get_object()
            if widget.get('/Subtype')!='/Widget':continue
            widget.pop(NameObject('/MaxLen'),None)
            if '/DA' in widget:
                # Hex encoding is understood by both the PDF.js importer and
                # pdf-lib's form exporter, including its font-size editor.
                widget[NameObject('/DA')]=ByteStringObject(str(widget['/DA']).encode('ascii'))
            widget['/MK'].pop(NameObject('/BG'),None)
            appearance=widget['/AP']['/N']
            original=appearance.get_data()
            transparent=re.sub(rb'\A[^\n]+ rg\n0 0 [^\n]+ re\nf\n',b'',original,count=1)
            assert transparent!=original,('Unexpected field appearance',widget.get('/T'))
            appearance.set_data(transparent)
    finish_accessibility(writer,reading_order)
    temp=p.with_suffix('.tmp.pdf')
    with temp.open('wb')as stream:writer.write(stream)
    temp.replace(p)

def smallfield(c,key,label,x,y,w):
    text(c,label,x,y+29,10.5,width=w,color=MUTED)
    box(c,key,x,y,w,23,label)

def question(c,n,f,x,top,w,field_bottom,field_height=42):
    c.setFillColor(GREEN);c.circle(x+8,top-1,8,fill=1,stroke=0)
    text(c,str(n),x+4.8,top-4.5,10,width=15,font='CardSans-Bold',color=white)
    y=text(c,f['label'],x+22,top-4,11,width=w-12,font='CardSans-Bold',leading=13)-5
    y=text(c,f['help'],x,y,11,width=w,color=MUTED,leading=12)
    assert y+12-3>=field_bottom+field_height+2,(f['id'],y,field_bottom)
    box(c,f['id'],x,field_bottom,w,field_height,f['label'])

def build_starter(c,total):
    header(c,'Make your character',DATA['intro'])
    text(c,'1  Name and kind of character',M,642,13,font='CardSans-Bold')
    smallfield(c,'characterName','Character name',M,585,250)
    smallfield(c,'concept','Kind, such as a wizard or talking fox',318,585,250)
    question(c,2,DATA['core'][1],M,562,WIDTH,466,66)
    q3=dict(DATA['core'][2])
    q4=dict(DATA['core'][3])
    question(c,3,q3,M,450,250,334,65)
    question(c,4,q4,318,450,250,334,65)
    q5=dict(DATA['core'][4])
    q6=dict(DATA['core'][5])
    question(c,5,q5,M,326,250,176,96)
    question(c,6,q6,318,326,250,176,96)
    text(c,'Show this page to the person leading the game. The remaining pages are optional.',M,141,11.5)
    text(c,'Write, type, draw or ask someone to record your answers.',M,116,11.5)
    footer(c,1,total,'')
    c.showPage()
    header(c,'Optional details','')
    q=dict(DATA['core'][6])
    question(c,7,q,M,642,WIDTH,559,44)
    smallfield(c,'species','Species or kind',M,477,167)
    smallfield(c,'characterClass','Class or role',222,477,167)
    smallfield(c,'background','Background or past',400,477,168)
    smallfield(c,'handle','Your nickname',M,407,250)
    text(c,'Ideas from other characters or stories',M,370,12,font='CardSans-Bold')
    box(c,'creationRoutes',M,270,WIDTH,65,'Ideas from other characters or stories')
    y=text(c,'Dungeons & Dragons (D&D) is a role-playing game. Keep your D&D sheet if you use one. BookwormBurrows uses no dice.',M,242,11.5)-16
    y=text(c,"Your character keeps their goal, fear, important object and values across books. Agree with your guide how their abilities work in each world.",M,y,11.5)-16
    y=text(c,'Keep personal information and private answers off copies you share.',M,y,11.5)-16
    text(c,'For long typed answers, open your saved PDF on the website and choose Preview and print.',M,y,11.5)
    footer(c,2,total,'')
    c.showPage()


def build_more(c,total,groups):
    pages=[]
    for g in groups:
        fs=g['fields']
        if len(fs)>5:
            cut=(len(fs)+1)//2
            pages.extend([(g,fs[:cut],False),(g,fs[cut:],True)])
        else:pages.append((g,fs,False))
    for i,(g,fs,continued) in enumerate(pages):
        title=g['title']+(' (continued)' if continued else '')
        if stringWidth(title,'CardSans-Bold',25)>WIDTH:
            title_size=21
        else:title_size=25
        # A separate header accommodates the longer optional-page titles.
        for k,color in enumerate(RAINBOW):c.setFillColor(HexColor(color));c.rect(M+k*WIDTH/len(RAINBOW),766,WIDTH/len(RAINBOW),4,fill=1,stroke=0)
        text(c,'BOOKWORMBURROWS',M,744,10,font='CardSans-Bold',color=GREEN)
        y=text(c,title,M,711,title_size,font='CardSans-Bold')-32
        available=y-62
        height=min(185,available/len(fs))
        for key,label,help in fs:
            top=y
            yy=text(c,label,M,y,12,font='CardSans-Bold')-3
            if key==PRIORITY_PREFERENCES:
                yy=text(c,help,M,yy,10.5,color=MUTED)-3
            yy-=7
            bottom=top-height+24
            bh=yy-bottom
            assert bh>=30,(title,key,bh)
            # Unique names permit all optional answers to coexist in one PDF.
            box(c,key,M,bottom,WIDTH,bh,label)
            y=top-height
        footer(c,i+3,total,'')
        c.showPage()
    for j,topic in enumerate(DATA.get('questionTopics',[])):
        y=header(c,topic['title'],'Number your answers in the box.')-12
        questions=[q for q in DATA['questionBank'] if q['topic']==topic['id']]
        for n,q in enumerate(questions,1):
            y=text(c,str(n)+'. '+q['prompt'],M,y,11.5)-13
        y-=6
        y-=12
        assert y-84>=120,('question-library writing space',topic['id'],y)
        box(c,'questionTopic_'+topic['id'],M,84,WIDTH,y-84,
            'Your answer or drawing for '+topic['title'],maxlen=6000)
        footer(c,len(pages)+j+3,total,'')
        c.showPage()

def main():
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--with-priorities', action='store_true',
        help='Write bookwormcard-with-priorities.pdf as a separate 57-field edition.')
    args=parser.parse_args()

    # The public download contract excludes this one optional widget. The
    # online creator still stores its answer and includes it in saved PDFs.
    groups=DATA['groups'] if args.with_priorities else [
        {**group, 'fields':[field for field in group['fields'] if field[0]!=PRIORITY_PREFERENCES]}
        for group in DATA['groups']
    ]
    filename='bookwormcard-with-priorities.pdf' if args.with_priorities else 'bookwormcard.pdf'
    OUT.mkdir(parents=True,exist_ok=True)
    p=OUT/filename
    extra_pages=sum(2 if len(g['fields'])>5 else 1 for g in groups)
    total=2+extra_pages+len(DATA.get('questionTopics',[]))
    c=TaggedCardCanvas(str(p),pagesize=(612,H),pageCompression=1,invariant=1)
    c.setTitle('Bookwormcard with priorities' if args.with_priorities else 'Bookwormcard')
    c.setAuthor('Seminar Schools');c.setSubject('Character questions with optional detail and a question library.')
    build_starter(c,total);build_more(c,total,groups);c.save()
    preserve_writing_lines(p,c.reading_order)
    from pdf_qr import BB,repair_pdf,verify_preservation
    qr_output=p.with_suffix('.qr.pdf')
    change=repair_pdf(p,qr_output,BB)
    assert not verify_preservation(p,qr_output,change)
    qr_output.replace(p)
    if not args.with_priorities:
        # Earlier download paths remain exact aliases of the standard edition.
        shutil.copyfile(p,OUT/'bookwormcard-more.pdf')
    print(json.dumps({'document':f'bookwormcard/pdf/{filename}','pages':total,'fields':len(PdfReader(p).get_fields()),
        'legacy_path_is_identical_alias':not args.with_priorities}))


if __name__=='__main__':
    main()
