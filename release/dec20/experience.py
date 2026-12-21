"""Read a detail paragraph only once. Preserve its full visible contents."""
import re
ROW=re.compile(r'<article\b[^>]*class="cv-ultimate__row"[^>]*>.*?</article>',re.S)
SR=re.compile(r'<span class="cv-ultimate__sr-only">(.*?)</span>',re.S)
DETAIL=re.compile(r'<p class="cv-ultimate__row-detail">(.*?)</p>',re.S)
def render(s):
    def fix(m):
        block=m[0]
        sr=SR.search(block)
        paragraph=DETAIL.search(block)
        if not sr or not paragraph or not paragraph[1]:return block
        tail=' '+paragraph[1]
        if not sr[1].endswith(tail):return block
        i=sr.end(1)
        return block[:i-len(tail)]+block[i:]
    out=ROW.sub(fix,s)
    if SR.sub('',s)!=SR.sub('',out):raise ValueError('Visible work history changed')
    return out
