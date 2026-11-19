#!/usr/bin/env python3
"""Render the source-bound opening, using bundled fonts and actual-glyph fallback."""
from pathlib import Path
import argparse, json, re, html, base64, io, hashlib
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[1]
ap=argparse.ArgumentParser();ap.add_argument('output');ap.add_argument('--proof-dir');args=ap.parse_args()
contract=json.loads((ROOT/'data/dominusmundi/presentation.json').read_text())
trial=json.loads((ROOT/'data/dominusmundi/playtests/river-people-strategy-v1.json').read_text());q=trial['pregame']['question_pool'][0]
ledger=json.loads((ROOT/'data/dominusmundi/option-grounding.json').read_text());sources={s['id']:s for s in ledger['sources']};rows={s['id']:s for s in ledger['options']}
fonts={};defs={};fontload=[]
for f in contract['font_roles']:
    data=(ROOT/f['path']).read_bytes();assert hashlib.sha256(data).hexdigest()==f['sha256']
    tt=TTFont(io.BytesIO(data));tt.flavor=None;ttf=io.BytesIO();tt.save(ttf)
    fonts[f['role']]={'tt':tt,'glyphs':tt.getGlyphSet(),'map':tt.getBestCmap(),'upm':tt['head'].unitsPerEm,'hmtx':tt['hmtx'].metrics,'ttf':ttf.getvalue()}
    license_name={'reading':'sourceserif4','title':'literata','key':'inter'}[f['role']]+'-OFL.txt'
    fontload.append({'name':'DM'+f['role'].title(),'data':base64.b64encode(data).decode(),'style':f['style'],'weight':str(f['weight']),'license':(ROOT/'data/dominusmundi/fonts'/license_name).read_text()})
def width(text,role,size):
    f=fonts[role];return sum(f['hmtx'][f['map'].get(ord(c),'.notdef')][0] for c in text)*size/f['upm']
def lines(text,role,size,maxwidth):
    out=[];line=''
    for word in text.split():
        candidate=(line+' '+word).strip()
        if line and width(candidate,role,size)>maxwidth:out.append(line);line=word
        else:line=candidate
    if line:out.append(line)
    return out
def glyphline(text,role,size,x,y,ink):
    f=fonts[role];scale=size/f['upm'];uses=[]
    for c in text:
        glyph=f['map'].get(ord(c),'.notdef');gid='dm-'+role+'-'+format(ord(c),'x')
        if gid not in defs:
            pen=SVGPathPen(f['glyphs']);f['glyphs'][glyph].draw(pen);defs[gid]=pen.getCommands()
        if defs[gid]:uses.append(f'<use href="#{gid}" transform="translate({x:.2f} {y:.2f}) scale({scale:.6f} {-scale:.6f})"/>')
        x+=f['hmtx'][glyph][0]*scale
    return '<g fill="'+ink+'">'+''.join(uses)+'</g>'
def svg_text(title,body,label,w):
    x=40 if label else 0;y=25;parts=[]
    if label:parts.append(glyphline(label,'key',17,0,y,'var(--dm-muted)'))
    for line in lines(title,'title',23,w-x):parts.append(glyphline(line,'title',23,x,y,'var(--dm-ink)'));y+=29
    y+=4
    for line in lines(body,'reading',18,w-x):parts.append(glyphline(line,'reading',18,x,y,'var(--dm-fg)'));y+=27
    description=(label+' '+title+' '+body).strip()
    return f'<svg viewBox="0 0 {w} {y+3}" role="img" aria-label="{html.escape(description,quote=True)}">'+''.join(parts)+'</svg>'
def fallback(title,body,label):return '<div class="dm-fallback dm-narrow">'+svg_text(title,body,label,320)+'</div><div class="dm-fallback dm-wide">'+svg_text(title,body,label,680)+'</div>'
def intro_fallback(intro,prompt):
    variants=[]
    for w,kind in [(320,'narrow'),(680,'wide')]:
        y=22;parts=[]
        for line in lines(intro,'reading',18,w):parts.append(glyphline(line,'reading',18,0,y,'var(--dm-fg)'));y+=27
        y+=13
        for line in lines(prompt,'title',23,w):parts.append(glyphline(line,'title',23,0,y,'var(--dm-fg)'));y+=29
        variants.append(f'<div class="dm-fallback dm-{kind}"><svg viewBox="0 0 {w} {y+3}" role="img" aria-label="{html.escape(intro+chr(32)+prompt,quote=True)}">'+''.join(parts)+'</svg></div>')
    return ''.join(variants)
sections=[];proof=[]
intro=q['scene'];prompt='“'+q['prompt']+'”'
sections.append('<div class="dm-intro"><div class="dm-live"><p>'+html.escape(intro)+'</p><p class="dm-spoken">'+html.escape(prompt)+'</p></div>'+intro_fallback(intro,prompt)+'</div>')
for index,(c,v) in enumerate(zip(q['possibilities'],contract['choices'])):
    if index in (0,6):
        cue='Their past may hold several of these.' if index==0 else 'Around this fire now, choose one account.'
        sections.append('<p class="dm-cue">'+cue+'</p>')
    m=re.match(r'\*\*[^.]+\. (.*?)\*\* (.*)',c['text']);assert m,c['text'];title,body=m.groups()
    links=[]
    for n,ref in enumerate(rows[c['grounding_id']]['source_ids'],1):
        s=sources[ref];links.append('<a href="'+html.escape(s['url'],quote=True)+'" target="_blank" rel="noopener noreferrer" aria-label="'+html.escape(s['title'],quote=True)+'">['+str(n)+']</a>')
    # Hue is kept constant for theme-specific text lightness; the exact swatch stays bound to the contract.
    h=v['hsl_hue'];ink=f'light-dark(hsl({h:.6f} 69% 34%), hsl({h:.6f} 82% 77%))'
    live='<div class="dm-live"><div class="dm-heading"><span class="dm-key">'+v['label']+'</span><span class="dm-title">'+html.escape(title)+'</span></div><p class="dm-copy">'+html.escape(body)+'</p></div>'
    sections.append('<article class="dm-choice" data-choice="'+c['id']+'" data-response="'+v['label']+'" style="--dm-ink:'+ink+';--dm-swatch:'+v['color']+'"><span class="dm-color" aria-hidden="true"></span><div>'+live+fallback(title,body,v['label'])+'<span class="dm-sources">'+' '.join(links)+'</span></div></article>')
    proof.append((v['label'],title,body,v['color']))
template=(Path(__file__).with_name('dm-opening-template.html')).read_text()
definitions='<svg class="dm-glyph-defs" aria-hidden="true" width="0" height="0"><defs>'+''.join('<path id="'+gid+'" d="'+d+'"/>' for gid,d in defs.items() if d)+'</defs></svg>'
output=template.replace('<!--DM_DEFINITIONS-->',definitions).replace('<!--DM_CONTENT-->','\n'.join(sections)).replace('/*DM_FONT_DATA*/',json.dumps(fontload,separators=(',',':')))
dest=Path(args.output);dest.write_text(output);assert dest.stat().st_size<1000000, dest.stat().st_size
if args.proof_dir:
    pd=Path(args.proof_dir);pd.mkdir(parents=True,exist_ok=True)
    evidence=[]
    for canvaswidth in [736,360]:
        scale=2;pad=22;w=canvaswidth-pad*2;drawrows=[];height=pad
        for label,title,body,color in proof:
            titlelines=lines(title,'title',23,w-42);bodylines=lines(body,'reading',18,w-42);rh=len(titlelines)*29+len(bodylines)*27+27;drawrows.append((height,label,titlelines,bodylines,color));height+=rh
        image=Image.new('RGB',(canvaswidth*scale,(height+pad)*scale),'#fcfaf5');draw=ImageDraw.Draw(image)
        pf={r:ImageFont.truetype(io.BytesIO(f['ttf']),size=(23 if r=='title' else 17 if r=='key' else 18)*scale) for r,f in fonts.items()}
        assert len({pf[r].getname() for r in pf})==3
        for y,label,tt,bb,color in drawrows:
            draw.rectangle((pad*scale,y*scale,(pad+5)*scale,(y+len(tt)*29+len(bb)*27)*scale),fill=color)
            draw.text(((pad+13)*scale,y*scale),label,font=pf['key'],fill='#59515c');yy=y
            for line in tt:draw.text(((pad+42)*scale,yy*scale),line,font=pf['title'],fill='#312b38');yy+=29
            yy+=4
            for line in bb:draw.text(((pad+42)*scale,yy*scale),line,font=pf['reading'],fill='#312b38');yy+=27
        p=pd/('opening-'+str(canvaswidth)+'.png');image.save(p)
        evidence.append({'width':canvaswidth,'path':str(p),'font_names':{r:pf[r].getname() for r in pf},'rendered_choices':len(proof),'sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
    (pd/'font-render-evidence.json').write_text(json.dumps(evidence,indent=2)+'\n')
print(json.dumps({'output':str(dest),'bytes':dest.stat().st_size,'choices':len(proof),'font_roles':3,'actual_outline_glyphs':len(defs),'source_links':sum(len(rows[c['grounding_id']]['source_ids']) for c in q['possibilities'])}))
