"""Print the actual prompts in the same order as the lesson, without the answer panels."""
from pathlib import Path
from hashlib import sha256
from io import BytesIO
import fitz, qrcode, zxingcpp
from PIL import Image
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
from reportlab.lib.colors import HexColor

def setup(site):
    fonts=site/'bookwormcard/vendor/fonts'
    for f,file in [('Regular','DejaVuSans'),('Heavy','DejaVuSans-Bold')]:
        pdfmetrics.registerFont(TTFont(f,str(fonts/(file+'.ttf'))))

def wrap(text,width,size,font='Regular'):
    out=[]
    for p in text.splitlines():
        line=''
        for w in p.split():
            test=(line+' '+w).strip()
            if pdfmetrics.stringWidth(test,font,size)>width:
                if line:out.append(line)
                line=w
            else:line=test
            assert pdfmetrics.stringWidth(line,font,size)<=width,(line,width)
        if line:out.append(line)
    return out

def make(site,code,row,data):
    url='https://seminarschools.com'+row['url']+'#practice-set'
    path=site/'modules/assets/practice'/(code+'.pdf')
    path.parent.mkdir(parents=True,exist_ok=True)
    c=Canvas(str(path),pagesize=(612,792),pageCompression=1,invariant=1)
    c.setTitle(data['topic']+' | Seminar Schools '+code)
    c.setAuthor('Seminar Schools')
    ink,green,accent,rule='#202b29','#174e43','#963d1b','#afbfbb'
    def say(x,y,text,size=11,font='Regular',colour=ink):
        assert 32<=y<=765 and x+pdfmetrics.stringWidth(text,font,size)<=575,(code,y,text,size)
        c.setFillColor(HexColor(colour));c.setFont(font,size);c.drawString(x,y,text)
    def line(x,y,right=568,colour=rule):
        c.setStrokeColor(HexColor(colour));c.setLineWidth(.6);c.line(x,y,right,y)
    def lines(text,x,y,width,sz,font='Regular',color=ink):
        for s in wrap(text,width,sz,font):
            say(x,y,s,sz,font,color);y-=sz*1.37
        return y
    qr=qrcode.make(url,box_size=6,border=4).convert('RGB')
    tasks=data['tasks']
    cut=(len(tasks)+1)//2
    for sheet,group in enumerate([tasks[:cut],tasks[cut:]],1):
        say(44,749,'SEMINAR SCHOOLS     /     '+code,9,'Heavy',green)
        say(321,749,'Name',9);line(353,748,474)
        c.drawImage(ImageReader(qr),504,682,68,68)
        c.linkURL(url,(504,682,572,750),relative=0)
        y=lines(data['topic'],44,718,449,17,'Heavy',green)
        y=lines(row['title'],44,y-2,449,10.4,'Regular',ink)
        y=min(y-2,681);line(44,y,568,green);y-=20
        if sheet==1:y=lines(data['intro'],44,y,524,10.5)-11
        elif code in ['227','228']:
            script={'227':'Write your name here. Take the door on the right.','228':'The Bears won two to one. Their junior team won too.'}[code]
            y=lines('Reader only, exercise 3. Cover the script until dictation. “'+script+'”',44,y,524,10.5)-10
        elif code=='226':
            y=lines('Reader only. Cover until dictation. For 2, read “a large debt”, “a subtle change”, “comb your hair”, “phone number” and “the plumber called”. For 6, read “one crumb”, “pay by debit”, “my hand feels numb” and “a photo album”.',44,y,524,10.5)-10
        offset=0 if sheet==1 else cut
        for size in [11,10.5,10,9.8]:
            heights=[len(wrap(t,492,11,'Heavy'))*15.07+len(wrap(p,492,size))*size*1.37+10 for t,p,_ in group]
            gap=(y-53-sum(heights))/len(group)
            if gap>=48:break
        assert gap>=32,(code,sheet,gap)
        for i,(t,p,_) in enumerate(group):
            say(44,y,str(i+offset+1).zfill(2),10,'Heavy',accent)
            y=lines(t,76,y,492,11,'Heavy',green)
            if code=='226' and i+offset==1:p=p.replace('Only the reader opens the check.','The reader uses the lines on page 2.')
            if code in ['227','228'] and i+offset==2:p=p.replace('in the check','on page 2')
            if code=='226' and i+offset==5:p=p.replace('in the check','at the top of this page')
            y=lines(p,76,y-3,492,size)-7
            for j in range(1,int((gap-9)/20)+1):line(76,y-j*20)
            y-=gap
        line(44,54,568,green)
        say(44,36,'seminarschools.com'+row['url'],9,'Heavy',green)
        say(348,36,'Practice     /     '+str(sheet)+' of 2',9,'Heavy',green)
        c.linkURL(url,(44,30,326,48),relative=0)
        c.showPage()
    c.save()
    with fitz.open(path) as doc:
        assert len(doc)==2
        for pg in doc:
            pix=pg.get_pixmap(matrix=fitz.Matrix(2,2),clip=fitz.Rect(502,40,574,113),colorspace=fitz.csGRAY)
            result=zxingcpp.read_barcode(Image.frombytes('L',(pix.width,pix.height),pix.samples))
            assert result and result.text==url,(code,pg.number)
            text=pg.get_text()
            assert '�' not in text and '\x00' not in text,(code,pg.number)
            assert all(30<=w[0] and w[2]<579 and w[3]<770 for w in pg.get_text('words')),(code,pg.number)
    return sha256(path.read_bytes()).hexdigest()
