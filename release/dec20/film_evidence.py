"""Preserve the existing film evidence and distinguish the character from the actor."""
from hashlib import sha256
from html import escape
import re

# Exact original V5.5 exercise source key in the immutable V5.6 handoff.
# URLs are inherited research pointers with differing evidence specificity;
# displaying them does not certify a scene claim or validate the instrument.
GROUPS = [{'code': 'M1', 'description': 'Maguire asks to photograph MJ on the class trip.', 'links': [['Spider-Man screenplay, page 14', 'https://assets.scriptslug.com/live/pdf/scripts/spider-man-2002.pdf#page=14']]}, {'code': 'M2', 'description': "The introduction to Octavius, Aunt May's conversation with Peter and the rescue and reactor episodes.", 'links': [['AFI Catalog', 'https://catalog.afi.com/Film/54372-SPIDER-MAN-2']]}, {'code': 'M2b', 'description': 'The elevator encounter with another rider.', 'links': [['Released scene and context', 'https://www.liftsinfilm.com/elevator-scene/spider-man-2-2004']]}, {'code': 'M3', 'description': 'Peter hears from Marko and forgives him.', 'links': [['Film scene', 'https://www.youtube.com/watch?v=SH93SGdsOAE'], ['Raimi interview', 'https://comicbookmovie.com/spider_man/spider_man-3/spider-man-3---qa-with-director-sam-raimi-a3598']]}, {'code': 'G1', 'description': "Garfield's Peter suggests meeting Gwen.", 'links': [['Studio clip', 'https://www.youtube.com/watch?v=Q3LGooLJPPE']]}, {'code': 'G2', 'description': "Investigation of his father's materials, collaboration with Connors, personal disclosures to Gwen and the division of work on the antidote.", 'links': [['Film transcript', 'https://transcripts.foreverdreaming.org/viewtopic.php?t=37724'], ['Film International', 'https://filmint.nu/the-amazing-spider-man-2012/']]}, {'code': 'G3', 'description': 'Spider-Man reassures the boy on the bridge.', 'links': [['Released clip', 'https://www.rottentomatoes.com/m/the_amazing_spider_man/videos/WPOeA6u1TUNE']]}, {'code': 'G4', 'description': 'Harry asks for help and Peter worries about the consequences.', 'links': [['Film scene transcript', 'https://clip.cafe/the-amazing-spider-man-2-2014/there-an-accident-in-the-genomics-lab-theyre-covering-up-s1/']]}, {'code': 'H1', 'description': 'Holland asks Liz to the dance, works with Ned on the suit and follows a lead on his own.', 'links': [['Homecoming transcript', 'https://www.springfieldspringfield.co.uk/movie_script.php?movie=spider-man-homecoming']]}, {'code': 'H2', 'description': 'Spider-Man begins an exchange with Aaron Davis.', 'links': [['Film clip', 'https://www.youtube.com/watch?v=H2jkzFYb8Ow']]}, {'code': 'H3', 'description': 'The plan for MJ, the trip with Ned and the conversation with Happy before the final confrontation.', 'links': [['Far From Home transcript', 'https://www.springfieldspringfield.co.uk/movie_script.php?movie=spider-man-far-from-home']]}, {'code': 'H4', 'description': 'Peter designs his own suit.', 'links': [['Director Jon Watts on the scene', 'https://blog.playstation.com/2019/07/05/spider-man-far-from-homes-jon-watts-shares-secrets-about-the-super-hero-sequel/']]}, {'code': 'H5', 'description': 'Peter chooses to continue his local work.', 'links': [['Homecoming screenwriters on the ending', 'https://comicbook.com/marvel/news/spider-man-homecoming-ending-writers-explain/']]}]

ACTORS = {'M':'Maguire','G':'Garfield','H':'Holland'}
FILM_LABELS = {'M':'Peter Parker · Tobey Maguire','G':'Peter Parker · Andrew Garfield','H':'Peter Parker · Tom Holland'}
PILOT_BEFORE = '1ea9d418900aec3120a568904090226123f3fe66e29dfc0bc11f38f6cae588ec'
PILOT_AFTER = '73589f7c23894dd9e7f578312349fb772e38c912824e24b5e08147c2cce6595b'
PATCHES = [('function caseStudy() {', 'const filmSceneCodes = new Set(["M1", "M2", "M2b", "M3", "G1", "G2", "G3", "G4", "H1", "H2", "H3", "H4", "H5"]);\nfunction filmReason(reason) {\n  return reason.split(/(\\[[MGH][0-9]+[a-z]?(?:,[MGH][0-9]+[a-z]?)*\\])/g).map(part => {\n    const codes = part.startsWith("[") && part.endsWith("]") ? part.slice(1,-1).split(",") : [];\n    return codes.length && codes.every(code => filmSceneCodes.has(code))\n      ? "[" + codes.map(code => `<a href="../#film-source-${code}" aria-label="Film source ${code}">${code}</a>`).join(",") + "]"\n      : esc(part);\n  }).join("");\n}\nfunction caseStudy() {'), ('<button type="button" data-action="portrayal" data-value="${entry.portrayal}" aria-pressed="${entry.portrayal === portrayal}" class="tone-${entry.color}">\n      ${painting(entry)}<span>${firstName[entry.portrayal]} ${entry.portrayal}</span></button>', '<button type="button" data-action="portrayal" data-value="${entry.portrayal}" aria-pressed="${entry.portrayal === portrayal}" class="tone-${entry.color}" aria-label="Peter Parker, played by ${firstName[entry.portrayal]} ${entry.portrayal}">\n      ${painting(entry)}<span>Peter Parker<br><small>${firstName[entry.portrayal]} ${entry.portrayal}</small></span></button>'), ('name: entry.portrayal, profile: portrayalProfile(entry.portrayal)', 'name: entry.name, profile: portrayalProfile(entry.portrayal)'), ('<h2>${firstName[portrayal]} ${portrayal}</h2>', '<h2>Peter Parker · played by ${firstName[portrayal]} ${portrayal}</h2>'), ('<h2>Decisions in context</h2><p class="hint">These are projected choices based on individual scenes.</p>', '<h2>Decisions in context</h2><p class="hint">These are projected choices about Peter Parker based on individual scenes. The source codes lead to the original film evidence, and the <a href="../evidence/role_trials.csv">42 later scene examples (CSV)</a> retain the choice, context and ratings. Read the <a href="../#film-source-key">film source key</a> for the original references.</p>'), ('${esc(row.reason.replace(/ \\[[^\\]]+\\]/g, ""))}', '${filmReason(row.reason)}')]

def film_landing(s):
    anchor = '42 later scene examples (CSV)</a>.</p></section>'
    assert s.count(anchor) == 1, 'Film evidence paragraph changed; reconcile the source key.'
    parts = ['<section aria-labelledby="film-source-key"><h2 id="film-source-key">Film source key</h2>'
             '<p>These are the original source references for the 42 later analyst-coded scene examples. A source may identify a scene through a screenplay, clip, catalogue, transcript or discussion. The examples project choices made by the fictional Peter Parker in context; they do not type the actors. The source key preserves the earlier research pointers and does not independently verify the scenes or validate the scoring instrument.</p>']
    for prefix in ('M','G','H'):
        parts.append('<h3>'+FILM_LABELS[prefix]+'</h3><ul>')
        for g in GROUPS:
            code = g['code']
            if not code.startswith(prefix):
                continue
            links = ' · '.join('<a href="'+escape(url,quote=True)+'">'+escape(label)+'</a>' for label,url in g['links'])
            parts.append('<li id="film-source-'+code+'"><strong>'+code+'.</strong> '+escape(g['description'])+' '+links+'</li>')
        parts.append('</ul><p><a href="./pilot/#/film/'+ACTORS[prefix]+'">Return to this portrayal on the film compass</a></p>')
    parts.append('</section>')
    block='\n'.join(parts)
    if 'id="film-source-key"' in s:
        assert s.count(block)==1, 'Existing film source key differs; reconcile its evidence.'
        return s
    return s.replace(anchor, anchor+'\n'+block,1)

def film_pilot(s):
    digest = sha256(s.encode()).hexdigest()
    if digest == PILOT_AFTER:
        return s
    if digest != PILOT_BEFORE:
        raise ValueError('Pilot source changed; reconcile film evidence repair with the new instrument.')
    for before,after in PATCHES:
        assert s.count(before)==1
        s=s.replace(before,after,1)
    assert sha256(s.encode()).hexdigest()==PILOT_AFTER
    return s

def film_index(s):
    pattern=r'(?<=src="pilot\.js\?v=)[0-9a-f]{12}(?=")'
    refs=re.findall(pattern,s)
    assert refs in ([PILOT_BEFORE[:12]],[PILOT_AFTER[:12]]), 'Unexpected pilot asset version; reconcile.'
    result,n=re.subn(pattern,PILOT_AFTER[:12],s)
    assert n==1, 'Unexpected pilot asset reference'
    return result
