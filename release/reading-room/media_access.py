"""Move the existing two Mad Men readings to a direct learner entry.
Request English-site captions only on the two specifically audited clips.
"""
from pathlib import Path
from hashlib import sha256
import re

ROUTES = {
  2: ('modules/2/index.html', 'modules/english/mad-men-its-toasted/index.html'),
  38: ('modules/38/index.html', 'modules/media/mad-men-hershey/index.html'),
}
CLIPS = {2:'DyKwzpx-CWo',38:'gxMef0hYIWw'}
SCRIPT = 'modules/pilot-notes.js'
SCRIPT_BEFORE = '938f69fc8428620e084e7153a5cf3713c44d0a31907f3c1e874ccdbb95d2fe2f'
SCRIPT_ANCHOR = "    videoURL.searchParams.set('rel', '0');"
SCRIPT_NEW = SCRIPT_ANCHOR+"\n    if (clip.dataset.captionPolicy === 'on') videoURL.searchParams.set('cc_load_policy', '1');"

PARTS = {
 2: (
  'Don asks how the company makes its cigarettes. The older client describes planting tobacco, growing it, then cutting, curing, toasting and treating it. Don writes the Lucky Strike name and “It’s Toasted” on the board.',
  'The younger client says the other companies toast their tobacco too. Don calls the other cigarettes poisonous and returns to “toasted” for Lucky Strike. Roger smiles. The younger client still wants an explanation. <a href="https://assets.scriptslug.com/live/pdf/scripts/mad-men-101-smoke-gets-in-your-eyes-2007.pdf#page=39">Pilot script, PDF page 39</a>.',
  'Before opening Part B, write what the two-word slogan might suggest to a customer in your own notebook. After reading the objection, mark the words you would change in a fair comparison. This is sales dialogue; it does not establish that any cigarette is safe.'
 ),
 38: (
  'Don tells Hershey executives he once earned a chocolate bar by mowing the lawn and being rewarded by his father. He presents it as a story of affection that the company can use.',
  'After the others start discussing the pitch, he interrupts. He says he grew up in a brothel and sometimes earned a bar by taking money from men’s pockets for a worker there. Eating the bar in private made him feel like an ordinary child. He asks whether they would want that story in an ad.',
  'In your notebook, give the first childhood account a headline before opening Part B. Then write a second headline and underline the detail that changed your advice to the executives. The scene describes childhood hardship and a brothel.'
 )
}
SOURCE_38 = '<p><a href="https://freshairarchive.org/segments/mad-men-creator-matthew-weiner-end-don-drapers-journey">Fresh Air interview with creator Matthew Weiner, May 1, 2014</a>. The interview includes a transcript of a short excerpt and discusses why the two accounts appear in the pitch.</p>'
LINK = '<a class="ss-go" href="#scene-access">Read the scene instead</a>'
ARCHIVE = (
    '<aside aria-labelledby="camels-archive-title" class="work-panel" id="camels-archive">'
    '<h2 id="camels-archive-title">Try another advertisement</h2>'
    '<p>Compare the Lucky Strike slogan with the <a href="https://tobacco.stanford.edu/cigarettes/doctors-smoking/more-doctors-smoke-camels/">Stanford archive of the original Camel doctor advertisements</a>. '
    'In your notebook, record what the advertisement says about doctors’ choices and what a customer might infer about safety. What different evidence would be needed to support the second claim? These historical advertisements are evidence of marketing, not medical advice.</p></aside>'
)

def title_section(n):
 a,b,p=PARTS[n]
 return ('<section class="work-panel" id="scene-access" aria-labelledby="scene-access-title">'
    '<h2 id="scene-access-title">Read the scene instead</h2>'
    '<p>Use this route if captions are unavailable, the clip will not play, or you prefer to read. '
    'If closed captions are available in the video player, you can switch them on or off. '
    'The text below describes the scene; it is not a transcript or new subtitle track.</p>'
    '<details class="disclosure"><summary>Part A · The first pitch</summary><p>'+a+'</p></details>'
    '<p>'+p+'</p>'
    '<details class="disclosure"><summary>Part B · What changes</summary><p>'+b+'</p></details>'
    +(SOURCE_38 if n==38 else '')+
    '<p><a href="#quick-response">Go to your response</a></p></section>')

def transform(s,n,canonical,version):
 section=title_section(n)
 if 'id="scene-access"' in s:
    assert s.count(section)==1 and s.count(LINK)==1
    return s
 vid=CLIPS[n]
 anchor='>Watch the clip</a></div></div><figure class="lesson-visual">'
 assert s.count(anchor)==1 and vid in s,'unexpected clip start '+str(n)
 s=s.replace(anchor,'>Watch the clip</a>'+LINK+'</div></div><figure class="lesson-visual">',1)
 quick='<section aria-labelledby="ss-question" class="ss-response" data-exercise="'+str(n)+'" id="quick-response">'
 assert s.count(quick)==1
 if canonical:
    orig='<details class="disclosure">\n<summary>Read the scene</summary>\n<p>'+PARTS[n][0]+' '+PARTS[n][1]+'</p>\n</details>'
    # The source paragraph comes from the previously reviewed lesson, not a new transcript.
    assert s.count(orig)==1,'reading changed; reconcile '+str(n)
    s=s.replace(orig,'<p><a href="#scene-access">Read the two parts of the scene above</a></p>',1)
    clip='data-pilot-video="'+vid+'"'
    assert s.count(clip)==1
    s=s.replace(clip,clip+' data-caption-policy="on"',1)
    s,count=re.subn(r'(src="(?:[^"]*/)?pilot-notes\.js)(?:\?v=[^"]+)?(")',r'\g<1>?v='+version+r'\2',s)
    assert count==1,'unexpected player script'
 else:
    assert 'data-pilot-video=' not in s and '<summary>Read the scene</summary>' not in s
 s=s.replace(quick,section+quick,1)
 if n==2:
    bottom='<nav aria-label="Lesson progress"'
    assert s.count(bottom)==1
    s=s.replace(bottom,ARCHIVE+bottom,1)
 return s

def apply(root):
 root=Path(root).resolve()
 f=root/SCRIPT
 assert f.is_file() and not f.is_symlink() and f.resolve().is_relative_to(root)
 s=f.read_text(encoding='utf-8')
 if SCRIPT_NEW not in s:
    assert sha256(s.encode()).hexdigest()==SCRIPT_BEFORE,'shared player changed; reconcile'
    assert s.count(SCRIPT_ANCHOR)==1
    js=s.replace(SCRIPT_ANCHOR,SCRIPT_NEW,1)
 else:
    assert s.count(SCRIPT_NEW)==1
    assert sha256(s.replace(SCRIPT_NEW,SCRIPT_ANCHOR,1).encode()).hexdigest()==SCRIPT_BEFORE
    js=s
 version=sha256(js.encode()).hexdigest()[:12]
 outputs={f:js}
 for n,paths in ROUTES.items():
    for i,name in enumerate(paths):
        path=root/name
        assert path.is_file() and not path.is_symlink() and path.resolve().is_relative_to(root)
        outputs[path]=transform(path.read_text(encoding='utf-8'),n,i==0,version)
 changed=[]
 for path,result in outputs.items():
    if path.read_text(encoding='utf-8')!=result:path.write_text(result,encoding='utf-8')
    changed.append(path)
 return changed
