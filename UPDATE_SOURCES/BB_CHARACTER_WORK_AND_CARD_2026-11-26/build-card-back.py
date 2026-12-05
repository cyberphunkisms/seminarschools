"""Make a two-sided match for an existing approved A4 front."""
from pathlib import Path
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

root = Path(__file__).resolve().parents[2]
file = root / "public/bookwormcard/return/card-back.pdf"
pdf = canvas.Canvas(str(file), pagesize=A4, pageCompression=1)
pdf.setTitle("Bookworm Burrows · Character Card Back")
pdf.setAuthor("Seminar Schools")
w, h = A4
x, end = 33, w - 33
ink, gray, rule = map(HexColor, ("#111111", "#ededed", "#9d9d9d"))

def text(left, y, content, size=9, weight="Helvetica"):
    pdf.setFillColor(ink)
    pdf.setFont(weight, size)
    pdf.drawString(left, h-y, content)

def line(left, y, right, thin=.5):
    pdf.setStrokeColor(rule)
    pdf.setLineWidth(thin)
    pdf.line(left,h-y,right,h-y)

def band(y, caption, left=x, right=end):
    pdf.setFillColor(gray)
    pdf.rect(left, h-y-16, right-left,16,stroke=0,fill=1)
    text(left+4,y+11,caption.upper(),8.2,"Helvetica-Bold")

def rules(y, number, left=x, right=end, step=15):
    for row in range(number):
        line(left,y+row*step,right)

pdf.setStrokeColor(ink)
pdf.setLineWidth(1.25)
pdf.roundRect(17,17,w-34,h-34,13,stroke=1,fill=0)
pdf.setStrokeColor(rule)
pdf.setLineWidth(.55)
pdf.roundRect(21,21,w-42,h-42,11,stroke=1,fill=0)
pdf.setFillColor(ink)
for cx in (26,w-26):
    for cy in (26,h-26):
        pdf.circle(cx,cy,1.5,stroke=0,fill=1)
text(x,41,"BOOKWORM BURROWS",9,"Helvetica-Bold")
text(x,77,"My things and my story",25,"Helvetica-Bold")
text(x,98,"NAME OR CARD ID",8,"Helvetica-Bold")
line(x+85,100,end)
line(x,109,end)
band(124,"What I’m carrying")
start_y=140
columns=[x,x+131,x+313,x+420,end]
headers=("Item","What it helps me do","How many or what’s left","Where I keep it")
pdf.setFillColor(HexColor("#f5f5f5"))
pdf.rect(x,h-start_y-20,end-x,20,fill=1,stroke=0)
for i, header in enumerate(headers):
    text(columns[i]+4,start_y+13,header,8.5,"Helvetica-Bold")
for y in [start_y]+[start_y+20+i*24 for i in range(7)]:
    line(x,y,end)
for x_border in columns:
    pdf.setLineWidth(.5)
    pdf.line(x_border,h-start_y,x_border,h-(start_y+20+6*24))
mid = w/2
band(322,"What’s affecting me now",x,mid-5)
band(322,"What I’m trying next",mid+5,end)
rules(355,3,x,mid-5)
rules(355,3,mid+5,end)
band(407,"Play notes")
text(x+4,438,"Write the date, what happened and anything you need to remember for next time.",8.6)
rules(457,7,step=17)
band(581,"How I might grow")
text(x+4,614,"What I want to try",9,"Helvetica-Bold")
text(mid+8,614,"What I did or wrote",9,"Helvetica-Bold")
rules(635,3,x,mid-5)
rules(635,3,mid+5,end)
text(x+4,688,"What my guide agreed changed",9,"Helvetica-Bold")
rules(708,3)
text(x+4,761,"DATE",8,"Helvetica-Bold")
text(mid+8,761,"GUIDE",8,"Helvetica-Bold")
line(x+31,763,mid-5)
line(mid+40,763,end)
line(x,782,end,.7)
text(x,798,"Keep this card with your character’s work.",8,"Helvetica-Bold")
text(end-77,798,"Side 2 · Play record",8)
pdf.showPage()
pdf.save()
