"""Add a reversible drawing activity to the mental map lesson, without changing its existing steps."""
import html as markup
import re

def adapt(html, slug):
    if slug != 'mental-map' or 'id="geo-revision"' in html:
        return html
    def attr(pattern):
        match = re.search(pattern, html, re.I)
        if not match:
            raise ValueError("Missing reference on mental map page")
        return markup.escape(markup.unescape(match.group(1)), quote=True)
    photo = attr(r'<img\b[^>]*?\bsrc="([^"]*/cgc1w/photos/[^"]+)"')
    ref = attr(r'href="(https://ftp\.geogratis\.gc\.ca/[^"]*can_eng\.pdf)"')
    work = attr(r'href="([^"]*CGC1W_Explore_Canada_Workbook\.pdf#page=4)"')
    panel = f'''<section class="geo-revision" id="geo-revision" aria-labelledby="geo-revision-heading" hidden>
<h2 id="geo-revision-heading">What would you move on your map?</h2>
<p>Draw a coastline or a lake, then add one place nearby. You can also type where the two features sit in relation to each other. Keep the first version before you check the map.</p>
<div class="geo-stage">
<div class="geo-panel">
<h3>Your first map</h3>
<canvas width="800" height="500" data-geo-pad="before" aria-label="First map drawing area. Use the text field below to describe it instead."></canvas>
<div class="geo-controls" data-geo-tools="before"><button type="button" data-geo-undo="before">Undo stroke</button><button type="button" data-geo-clear="before">Clear drawing</button></div>
<label>First locations<textarea data-geo-field="first" rows="2" maxlength="1800" placeholder="I placed … to the north of …"></textarea></label>
<button class="geo-primary" type="button" data-geo-show>Keep this map and compare</button>
</div>
<div class="geo-panel" data-geo-reference hidden>
<h3 tabindex="-1">Check the positions</h3>
<img src="{photo}" loading="lazy" alt="Satellite photograph of the Great Lakes and the surrounding land."/>
<p class="geo-credit">Great Lakes from space. <a href="https://commons.wikimedia.org/wiki/File:Great_Lakes_from_space.jpg">SeaWiFS Project, NASA Goddard and ORBIMAGE</a>.</p>
<a href="{ref}" target="_blank" rel="noopener">Open the labelled map of Canada (PDF)</a>
<p>Use the labels to find your two places. Compare their direction and distance on this map with your first version.</p>
</div>
<div class="geo-panel" data-geo-after hidden>
<h3>Your revised map</h3>
<canvas width="800" height="500" data-geo-pad="after" aria-label="Revised map drawing area. Use the text field below to describe it instead."></canvas>
<div class="geo-controls" data-geo-tools="after"><button type="button" data-geo-move aria-pressed="false">Move a stroke</button><button type="button" data-geo-undo="after">Undo stroke</button><button type="button" data-geo-clear="after">Clear drawing</button></div>
<p class="geo-move-tip" hidden>Drag a line to its new position. Choose Draw to add new lines.</p>\n<label>Revised locations<textarea data-geo-field="second" rows="2" maxlength="1800" placeholder="I moved … closer to …"></textarea></label>
</div>
</div>
<div data-geo-evidence hidden>
<label>What changed, and which detail in the photograph or map convinced you?<textarea rows="3" data-geo-field="proof" maxlength="2400" placeholder="At first I thought … The labelled map shows … so I …"></textarea></label>
<div class="geo-controls"><button type="button" data-geo-print>Print both versions</button><button type="button" data-geo-restart>Start again</button></div>
</div>
<a href="{work}">Use the paper worksheet (PDF, page 4)</a>
<p class="geo-status" aria-live="polite" role="status">Drafts stay in this browser when storage is available.</p>
</section>'''
    marker = '<div class="cgc-layout">'
    if marker not in html:
        raise ValueError('Mental map lesson layout missing')
    return html.replace(marker, panel+marker, 1)

