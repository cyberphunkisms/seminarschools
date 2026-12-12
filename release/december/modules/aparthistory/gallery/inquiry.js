/* Extension for the existing gallery. No changes to the catalogue or the lessons. */
(() => {
  'use strict';
  const at = id => document.getElementById(id);
  const works = [...(globalThis.AP_ART_HISTORY?.works || []), ...(globalThis.AP_ART_HISTORY_EXPANSION?.works || [])];
  const guides = globalThis.AP_ART_HISTORY_STUDY_GUIDES?.records || {};
  const lessons = globalThis.AP_ART_HISTORY_LESSONS || {};
  const byID = new Map(works.map(w => [w.id, w]));
  if (!works.length || !at('study-lesson') || at('inquiry-pair')) return;

  // Each line gives two catalogue IDs, the reason for pairing them and one shared task.
  // Reversing A and B preserves the question. Earlier lines take priority for each work.
  const selected = new Map();
  const choices = `
1 2|An animal on a slab and animals on a cave wall|Trace one outline in each. Where does the rock help you finish the animal’s shape?
3 9|An animal form suggested by a solid shape|Cover the smallest marks. Which curve still suggests a head or back? Where does the likeness break down?
4 165|Movement on rock and hide|Follow one bent limb in each. Which surrounding marks speed it up or slow it down?
5 204|Decoration wrapped around a vessel|Trace a band around each vessel. Where does a change of width alter its rhythm?
6 214|A body reduced to a few stone shapes|Which feature tells you first that this is a body? What happens if you cover it?
7 11|Repeating units on a small surface|Draw the smallest shape you think repeats. How far can you predict the pattern before the evidence runs out?
8 207|Stones placed in relation to open space|Draw only the gaps. Where would your eye or body pass through, and where would it stop?
10 145|A figure that resists a quick reading|Locate the face by tracing its edges. Where does each artist give you more than one possible outline?
12 157|Height and approach to a temple|Follow a possible route upwards in a plan or reconstruction. Where would the next level come into view?
13 16|Rank across rows of figures|Find the largest person in each scene. What does the spacing around them add to the effect of size?
14 15|The gaze of a still figure|Choose one face in each. How do the eyes and the hands work together to suggest attention?
17 209|A long view of a tomb|Trace an outer edge towards the highest point. What in the foreground gives you a sense of scale?
18 22|A royal family arranged in stone|Look at the gaps between bodies. Where does a hand, arm or line of sight connect two people?
19 81|Reading signs beside an image|Where would you begin if you could read none of the signs? Which division of the surface guides you next?
20 30|The rhythm of a columned hall|Count the intervals across one row in each view. What becomes harder to see as your eye moves into the distance?
21 181|Architecture against a rock face|Find the seam between cliff and architecture. Where does a straight edge sharpen or blur that boundary?
23 194|A human presence on a burial object|Find the most prominent figure. Which surrounding shapes help you locate it?
24 50|One story told in stages|Where do you first suspect the same person appears twice? What tells you which moment comes next?
25 31|A figure at the edge of a building|Choose a likely viewing position from the record. Which part of the figure would you see first from there?
26 45|Two plans for a public gathering place|Mark an open space and its edges on each plan. How many ways in can you justify from the plan alone?
27 42|Two ways to shape a face|Compare the mouth and cheeks at the same magnification. What kind of age or expression do those surfaces suggest?
28 69|A standing figure and the outline of clothing|Follow the edges from waist to feet. Which details let you infer the stance?
29 36|Intimacy in a funerary scene|Look at the space between two figures. What can a gesture establish about their relationship? What needs a source?
32 48|Painted rooms associated with burial|Find a corner or ceiling line in each room. How does it divide or join scenes?
33 40|Depth in a crowded scene|Choose two overlapping figures. What tells you which is nearer, and where does that cue fail?
34 43|Balance in a standing figure|Trace the shoulder and hip lines. Which tilt makes the weight seem to shift?
35 159|Monuments within a larger site|Use a plan or site view. How does the route bring one building into relation with another?
37 89|Cloth that makes a body seem to move|Trace the longest fold. Where does it pull your eye towards the figure or away from it?
38 47|Bodies crowded across relief sculpture|Follow a contour until another body interrupts it. How much surrounding space gives the first figure room to move?
39 66|An interior made visible through painting|Choose one threshold. Where does your eye cross it, and what depth cue helps?
41 119|Weight and strain in sculpture|Trace a neck and shoulders. What makes a body seem to carry weight even when it stands still?
44 167|A curving outer wall|Trace the wall across a photograph. Where can you see through it, over it or only along it?
46 52|Light beneath a dome|Locate a bright opening in each interior. Which part of the structure seems lighter as a result?
49 56|Repeated supports in a worship space|Follow one row of supports. Which visible cue directs you forwards or sideways?
51 169|A ruler among attendants|Find the figure that stands out first. How do the figures on either side contribute to that impression?
53 163|Pattern carried on the body|Find a repeating unit. Which parts could still be recognised from a few steps away?
54 71|A child framed by other figures|Trace the gaze of someone beside the child. Where does it place you as a viewer?
55 187|The boundary between writing and ornament|Follow a line that might be read as a letter or a pattern. What helps your eye separate them?
57 188|Small scenes on a curved surface|Choose one enclosed scene. Which border holds it together as the surface turns away?
58 60|Approaching a church entrance|Compare the shapes over a doorway. What would be visible before you were close enough to see individual faces?
59 203|Action along a long horizontal field|Follow one procession or group. Which break in the pattern makes you pause?
61 208|Rank on a manuscript page|Find a seated ruler. Which border, gesture or difference in size turns that figure into the focus?
62 63|Grief around a body|Trace the line between two faces. How close does each composition bring you to the mourners?
64 79|A story divided into parts|Find one visible division. What lets you tell whether you should read across it as a sequence or a contrast?
65 186|A courtyard framed by patterned walls|Find an opening across the courtyard. Which repeated details pull your attention towards or away from it?
67 88|Geometry inside a chapel or church|Sketch the ceiling outline, then a smaller shape below. Where does the larger shape repeat?
68 98|Objects in a room shared by two people|Choose an object between the figures. How does it change your reading of their distance from one another?
70 124|A building seen from the street|Compare the lowest row of openings with the top row. Where does the pattern change, and what catches your eye?
72 80|Two settings for Venus|Follow the outline of the central figure. Where does the setting make that outline stand out?
73 76|A crowd organised by perspective|Extend two lines of the room until they meet. Which person or gap gets your attention there?
74 126|Bodies surrounded by sharp detail|Choose a boundary between body and background. Where does it stay clear, and where does it become hard to follow?
75 82|A painting overhead|Find a painted boundary. Does it seem to open the ceiling, divide it into sections, or do both?
77 78|A body supported by others|Find a hand that touches the central body. Which direction does its gesture take your eye?
83 201|Small people within a large landscape|Trace the route from a person to the most distant landmark. Where does the change in scale become most dramatic?
84 185|A dome as a landmark|Sketch the skyline from an outside view. Which neighbouring forms draw attention to the dome?
85 100|A group linked by light|Follow the brightest patch towards a face or gesture. How does this guide you to the action?
86 91|An image inside an image|Who appears to look at the smaller image? Which part of the main scene changes when you notice it?
87 105|Artists presenting themselves|Locate a hand and a line of sight. What relationship with the viewer does each artist suggest?
90 212|A single figure dominating the frame|Trace the outline against the background. Where is the strongest contrast, and where does the eye travel next?
92 96|A small object that rewards close looking|Find a tiny change in reflected light. What would you lose if you reduced the image to a thumbnail?
93 206|A sequence of spaces at a palace|On each plan, follow a line towards the centre. What makes you pause before reaching it?
94 210|Images spread across folding screens|Look at a panel boundary. Where would a fold interrupt a line, and where might it reinforce it?
95 184|A sacred figure surrounded by adornment|Compare the face and the surface immediately around it. What makes the face easy or hard to isolate?
97 141|People grouped within a social category|Describe a boundary or gesture between people. Which part of the social meaning requires the caption or another record?
99 205|A portrait and the signs of a role|Choose one detail outside the face. What could you infer about the sitter from it? Check the record.
101 244|An artist revisits an earlier swing scene|Trace the arc of the dress. What can the viewer see or move around in one version that changes the other?
102 152|A house seen from the front|Fold each façade in half in your mind. Which feature most strongly confirms or interrupts symmetry?
103 108|Gesture leading a group|Compare the strongest diagonal in each group. Where does it start, and what else lines up with it?
104 171|A leader represented in sculpture|Compare how the head sits above the base. Which visible detail helps distinguish this person from another leader?
106 134|A crowd and an individual in a print|Where does the darkest cluster of marks meet the lightest area? Which figure does that contrast bring forward?
107 80|A reclining figure across a horizontal space|Trace the line from the head to the feet. Where does the body turn towards you or away from you?
109 118|A high viewpoint over a valley|Find something close to the viewer. What changes when you cover it and look again at the distant land?
110 131|Objects arranged indoors|Trace the edge of a tabletop or supporting surface. How certain can you be about the positions of the objects?
111 211|Human scale amid moving water|Find the smallest sign of human presence. Which shape in the water makes it seem especially small?
112 146|A repeated pattern along a tall façade|Follow one vertical line. Where does it stop or change, and how does that affect your sense of height?
113 127|Clothing, bodies and social position|Point to a visible difference in stance or dress. Which assumption about the people would need a source?
114 117|Photography and the problem of motion|What creates the sense of movement in each image? Check how the image itself was made.
115 80|The viewer facing a reclining figure|Where do the eyes seem to meet yours? How does the space behind the figure affect that encounter?
116 125|A view built from strokes of paint|Trace a distant edge. Where does a change of colour do the work of an outline?
120 122|A sky that seems to move|Follow a curve across the sky. What shape below it echoes or resists that movement?
121 231|Pose and the act of looking|Find the turn of the head in relation to the shoulders. From where does each image invite you to look?
123 143|Many figures across a broad field|Choose two neighbouring groups. Which gesture or gap helps you decide what order to read them in?
128 129|One title, two ways of joining bodies|Trace the border between the two people. Where can you still separate them, and where do they read as one shape?
130 226|Marks that can be read as signs|Find one mark you can read and one you can only describe. How does each help you locate the subject?
132 246|Crossing lines in a crowded field|Choose a line near the edge and follow it inward. What makes it seem faster, slower or harder to follow?
133 140|An artist pictured in a strained pose|Compare a hand or arm with the expression on the face. Which offers clearer evidence for your reading?
135 139|A house raised above its site|Trace the lowest horizontal edge you can see. Where does the building seem to touch the ground or float above it?
136 149|A boundary between fields of colour|Trace a colour boundary from end to end. Where does your eye cross it or turn to follow it?
137 238|An image assembled from many parts|Locate a single fragment and then step back. Which larger pattern makes it part of a whole?
138 144|A familiar object made strange|Point to the first detail that makes you recognise an everyday object. What feature makes you question that recognition?
142 247|A figure entangled in pattern|Where is the edge of a body easiest to see? How does the surrounding pattern affect your ability to follow it?
147 236|A face seen more than once|Pick two faces within each work. What changes between them, and what are you tempted to assume stays the same?
148 250|An installation built from many small units|Pick out one unit and then look across the whole field. At what point does a single unit become hard to see?
150 230|An enlarged everyday form in sculpture|Study the silhouette. How do the base and the widest point affect the visual balance?
151 156|A curve drawn on the land|Trace the curve from above. Which part might disappear from view if you stood beside it?
153 155|An image fitted to a building|Use a site view or plan to locate a carved surface. Which details would you encounter first on approach?
154 161|Building on a steep site|Follow an edge of a dwelling or terrace. Where does the slope dictate a change in level?
158 215|Feathers shaping a silhouette|Trace the outer edge and then a colour boundary. How closely does one follow the other?
160 237|Food represented in an unexpected material|What detail first makes the form recognisable? What can the surface tell you about the choice of material?
162 219|Pattern across a broad surface|Find a small repeated unit and a larger division. How far can you predict the next unit?
164 218|A mask extending into space|Use the clearest view of a profile or projecting shape. What would a straight-on view hide?
166 245|A pattern visible in reflected light|Locate two neighbouring patches that catch light differently. How would a change of viewpoint affect your reading?
168 197|A large religious building seen from outside|Compare the roofline to the entrance. Which details give a clue to the scale of the building?
170 196|Precious materials and authority|Compare one repeated decorative form. What can you see about its surface, and what needs a source about its meaning?
172 176|A figure with a strongly marked surface|Which part of the outline is easiest to trace? What detail interrupts it and draws attention to the surface?
173 174|Two masks shaped as faces|Trace the eyes, then the outer contour of the face. Which visible differences would survive a change of distance?
175 178|Masks viewed as part of a performance|Choose a shape above or beside the eyes. What might movement change about the outline?
177 221|An arrangement that carries information|Describe how two marks or pieces are connected. What would you need to learn before you could interpret that link?
179 217|The proportions of a carved figure|Compare head, torso and legs. Which proportion stands out most, and how does it affect your first impression?
180 216|Figures along an upright form|Read the sculpture from bottom to top. Where does a figure break the long vertical outline?
182 195|A carved figure within a rock opening|Compare a figure with its surrounding recess. What evidence helps you judge the relative scale?
183 192|An approach around a sacred structure|Trace an outer boundary on a site view. What can you see about a possible path, and what does the record add?
189 190|A central action within a detailed page|Where does the setting direct you towards one figure? Find a smaller detail that draws your eye away.
191 229|Pattern filling a large field|Pick one unit near the centre and another near a boundary. How does the arrangement change as you move between them?
193 228|A group of related bodies|Find two neighbouring forms. Which difference or gap makes them register as separate individuals?
198 199|A building rising through levels|Sketch the route from the outer edge towards the highest point. Where does the plan suggest a change of direction?
200 202|A sacred figure surrounded by other forms|Compare a figure on the building with the figure in the sculpture. How does the space around each affect the pose?
213 167|Stone courses in an outer wall|Trace one row of stones around an edge. Where do joints or gaps change the pattern?
220 235|A face carrying visible marks|Choose a line across the face. What can you describe from the image, and what requires a source to explain?
222 223|Art seen in a social setting|Check the view label. What can you infer about people’s positions around the work? What evidence is missing?
224 248|A line across a space visitors enter|Sketch a route a visitor might take. Where does the line guide or interrupt that route?
225 248|A line that changes how people move|From the viewpoint of someone approaching, where does the line first become visible? What makes it easy to miss?
227 234|Repeated marks that suggest a place|Pick two marks next to each other. What larger shape appears when you look from farther away?
232 233|A scene bordered or interrupted by other material|Where does your eye leave the main image? How does an object, word or pattern change what you look at next?
239 243|A figure defined by light|Follow one edge of a figure. What might a single photograph leave out about the experience of seeing the work?
240 249|A museum that leads the eye around a bend|Trace a curved or slanting edge towards a possible entrance or passage. What can you predict about the space beyond?
241 242|A body in relation to its surroundings|Look for a point of contact between the figure and its setting. Which marks make contact clear or uncertain?
`.trim().split('\n');
  for (const row of choices) {
    const [ids, reason, ask] = row.split('|');
    const [a,b] = ids.split(' ').map(Number);
    if (!byID.has(a) || !byID.has(b)) continue;
    if (!selected.has(a)) selected.set(a, {peer:b, reason, ask});
    if (!selected.has(b)) selected.set(b, {peer:a, reason, ask});
  }

  // Pair the other studies by a shared feature explicitly named in their looking
  // prompts or catalogue titles. Overlapping uncommon words refine the match.
  const lenses = [
    [/\b(?:chairs?|table|cabinet|sideboard|furniture|bench|piano)\b/i, 'Furniture as a silhouette', 'Trace the outline against the background. Which gap or projecting shape matters most to the silhouette?'],
    [/\b(?:streets?|city|town|buildings?|towers?|bridges?)\b/i, 'Finding a route', 'Trace a possible line of sight through each scene. Where is the first point you would have to stop or turn?'],
    [/\b(?:jewellery|necklaces?|earrings?|pendants?|amulets?|brooch|jewels?|beads?|headdress|diadem|crowns?)\b/i, 'Small details with a large effect', 'Find a small feature near one edge. What visual effect would survive if you stood farther away?'],
    [/\b(?:mirrors?|reflections?|reflects?|reflected)\b/i, 'Reflections', 'Look for a feature that seems to reflect light or an image. Which clues come from the material, and which might come from the way it was photographed?'],
    [/\b(?:coins?|medals?|medallion|solidus)\b/i, 'Images on a small round field', 'Find a mark near the rim in each. Where does a line turn to follow the circle, or cut across it?'],
    [/\b(?:masks?|masking)\b/i, 'The shape of a mask', 'Find the edge nearest an eye. How far does the outline extend beyond it, and what effect does that create?'],
    [/\b(?:dragons?|lions?|tigers?|birds?|horses?|animal|fish|dogs?|cat|elephants?|wings?)\b/i, 'Recognising an animal', 'Pick one contour that gives the animal away. Which part could you cover and still recognise it?'],
    [/\b(?:flowers?|trees?|branches|blossoms?|petals?|stems?|plants?|foliage)\b/i, 'Plant forms', 'Trace one branching or curving form in each. Where does a change in direction hold your attention?'],
    [/\b(?:portrait|self-portrait|sitter)\b/i, 'Portraits and presence', 'Cover everything except the head, then restore the surrounding space. Which clue outside the face matters most?'],
    [/\b(?:mother|virgin|madonna|child|baby|infant)\b/i, 'A figure in relation to others', 'Find a figure named in the label. Where does a gesture or a gap affect your sense of closeness?'],
    [/\b(?:sky|clouds?|snow|landscape|mountain|mountains|hills?|horizon|valley|town|village)\b/i, 'Near and far', 'Pick a nearby shape and a distant one. Is their distance clearer from overlap, size, colour or another clue?'],
    [/\b(?:boat|ships?|sea|harbour|harbor|coast|rivers?|waves?|ocean|waterfall)\b/i, 'Water and movement', 'Pick a line at or near the water. Where does its direction make the scene feel quiet or in motion?'],
    [/\b(?:cups?|urns?|containers?|cauldron|flasks?|jars?|vessels?|vases?|bowls?|rims?|plates?|dishes|dish|amphora|pot|ewer|bottle|pitcher|bottle|jug|krater|hydria)\b/i, 'A container’s profile', 'Draw one side from the top to the bottom. Where does the width change most? How does that affect the balance?'],
    [/\b(?:letters?|lettering|script|inscription|writing|words?|calligraphy|text)\b/i, 'Writing as a visible shape', 'Look at the writing before you try to read it. Where does it lead your eye, and what competes with it?'],
    [/\b(?:weave|woven|textile|brocade|tapestry|velvet|embroidery|carpet|rug|tunic|silk|fabric)\b/i, 'The surface of cloth', 'Trace the clearest change of colour or texture on the cloth. What happens as you look farther from that point?'],
    [/\b(?:hands?|fingers?|gesture|elbows?)\b/i, 'The direction of a gesture', 'Trace one gesture into the surrounding space. Does it connect two things or draw the eye out of the image?'],
    [/\b(?:robes?|folds?|sleeves?|drapery|cloak|dress|clothing|garment)\b/i, 'Clothing and the shape beneath it', 'Follow a fold or hem. Where does the body underneath become easier or harder to imagine?'],
    [/\b(?:feet|stance|strid\w+|standing|legs?|pose|seated|kneeling|shoulders?|torso|posture|bodies)\b/i, 'A body in balance', 'Trace the longest line of the body. Which neighbouring line makes the pose look still or about to move?'],
    [/\b(?:heads?|hair|face|eyes?|forehead|nose|mouth|gaze|cheeks?)\b/i, 'A head seen in close detail', 'Choose one feature of the head. Compare the sharpest edge with the softest one. How does that affect the expression?'],
    [/\b(?:column|columns|building|architecture|palace|arch|tower|arches|doorway|roof|temple|archway|walls?)\b/i, 'Architecture and scale', 'Find a tall or wide form and the nearest smaller one. How do their proportions affect your sense of scale?'],
    [/\b(?:light|shade|shadow|shadows|highlights?|reflection|bright|brightest|shine|shiny|darker|darkest)\b/i, 'Light and dark', 'Trace the boundary of a bright patch. Is the light part of the depicted scene, the display, or hard to tell?'],
    [/\b(?:crowd|people|groups?|figures|procession)\b/i, 'A group of figures', 'Find two people close together. What detail makes it easier or harder to follow one figure on its own?'],
    [/\b(?:patterns?|bands?|repeat\w*|rhythm|spacing|rows?|borders?|rings?|panels?)\b/i, 'Spacing and rhythm', 'Find two neighbouring marks. Where does the space between them encourage you to expect another mark?'],
    [/\b(?:brush\w*|ink|strokes?|wash|painted|paint|pencil|marks?|drawing|drawn|prints?|engraving)\b/i, 'How marks hold together', 'Find one individual mark close up. What larger shape, if any, does it help you read from farther away?'],
    [/\b(?:colou?r\w*|red|blue|gold|golden|black|white|green|pink|yellow|orange|purple|silver)\b/i, 'Colour and attention', 'Where is the strongest colour contrast? What might you miss if both areas were the same shade?'],
    [/\b(?:curves?|curved|rounded|round|circles?|oval|circular|arcs?|spirals?)\b/i, 'Curves and turns', 'Follow a curve with your finger. What does it pull your eye towards, and where does that movement end?'],
    [/\b(?:profiles?|shape|shapes|opening|edges?|outline|gap|boundary|contour|silhouette|lines?)\b/i, 'Outline and space', 'Pick two points on the outline. What happens in the space between them that changes your sense of the whole shape?'],
    [/\b(?:surface|carved|sculpture|relief|texture|stone|bronze|marble|metal|smooth|wood|carving|gold|jade)\b/i, 'Studying a surface', 'Pick one change in texture. Could it be due to the material, the marks on it or the lighting in the photograph?']
  ];
  const observation = id => lessons[id]?.observe || guides[id]?.[2] || '';
  const words = s => new Set((s.toLowerCase().match(/\p{L}{4,}/gu) || [])
    .filter(t => !/^(with|from|where|what|your|that|this|there|each|look|does|into|find|first|would|compare|between|which|trace|when|choose|more|make|part|other|most|might|follow|show|than|both|next|much|think|could|seem|makes|seems|about|centre|middle|evidence|image|collection|picture|view|museum|record)$/.test(t)));
  const profiles = new Map();
  const freq = new Map();
  for (const w of works) {
    const prompt = observation(w.id).replace(/(?:body|head) of (?:the|a) (?:bowl|jar|vessel|urn|cup|container)/gi,'vessel');
    const tokens = words(w.title + ' ' + prompt);
    for (const t of tokens) freq.set(t, (freq.get(t) || 0) + 1);
    profiles.set(w.id, {w, tokens, title:words(w.title), features:lenses.map(([rx]) =>
      (rx.test(prompt) ? 2 : 0) + (rx.test(w.title) ? 1 : 0))});
  }
  const share = (a, b) => {
    let points = 0;
    for (const t of a) if (b.has(t)) points += 1 + Math.log(works.length / freq.get(t));
    return points;
  };
  const overrides = {
    629:[292,'Gold beside turquoise','Where do the two colours meet? Trace the edge of one blue area in each work. What makes it stand out?'],
    796:[807,'The glint of gold','Where is the brightest patch in each photograph? Compare the shapes of the highlights. Which details might change under different light?'],
    365:[7,'A stone silhouette','Trace the outer contour from top to bottom. Where does a second line or mark compete with it?'],
    797:[985,'Two objects for serving drinks','Follow the profile from the top to the base. What makes each silhouette distinctive?'],
    922:[935,'Two musical instruments','Sketch the broadest surface on each. How does a repeating line or pattern divide it?'],
    1050:[1049,'Objects represented on paper','Trace an outer edge. Where does a change of tone suggest depth or a change in texture?']
  };
  function match(w) {
    if (overrides[w.id]) {
      const [peer, reason, ask] = overrides[w.id];
      return {peer, reason, ask, kind:'selected'};
    }
    const link = guides[w.id]?.[6]?.[0];
    if (selected.has(w.id)) return {...selected.get(w.id), kind:'selected'};
    if (link && byID.has(link) && link !== w.id) {
      // Preserve the source pairing, even where its second work is one side of a set.
      return {peer:link, reason:guides[w.id][1], ask:guides[w.id][4], kind:'lesson'};
    }
    const a = profiles.get(w.id);
    let best = -Infinity, result;
    for (const b of profiles.values()) {
      if ([365,1050].includes(b.w.id) || b === a || b.w.views[0].url === w.views[0].url) continue;
      let common = -1, strength = 0;
      for (let k = 0; k < lenses.length; k++) {
        if (!a.features[k] || !b.features[k]) continue;
        const weight = a.features[k] + b.features[k] + (lenses.length-k) / 15;
        if (weight > strength) { strength = weight; common = k; }
      }
      const sameType = w.type && w.type === b.w.type;
      const sameMedium = w.medium === b.w.medium;
      const sameMaker = w.creator === b.w.creator;
      if (common < 0 && !sameType && !sameMedium && !sameMaker) continue;
      const value = strength * 3 + (sameType ? 5 : 0) + (sameMaker ? 7 : 0) + (sameMedium ? 4 : 0)
        + share(a.tokens, b.tokens) + 1.5 * share(a.title, b.title);
      if (value <= best) continue;
      best = value;
      const [,reason, ask] = lenses[common] || [null,
        sameMedium ? 'The same medium in two works' : sameType ? 'Two examples from the “' + w.type + '” category' : 'One maker or culture named in both records',
        'Find a difference in how the two surfaces catch the light. What does the label help you explain?'];
      result = {peer:b.w.id, reason, ask, kind:'matched'};
    }
    return result;
  }

  const create = (tag, cls, txt) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (txt) el.textContent = txt;
    return el;
  };
  const makeLink = (text, url) => {
    const a = create('a','',text);
    if (/^https:\/\//.test(url)) {
      a.href = url; a.rel = 'noopener noreferrer'; a.target = '_blank';
    }
    return a;
  };
  function control(label, action, primary = false) {
    const b = create('button', 'button' + (primary ? ' button-primary' : ''), label);
    b.type = 'button'; b.addEventListener('click',action);
    return b;
  }
  const clean = s => String(s || '').replace(/[\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim();
  const defaultViews = {12:1,20:1,31:2,38:1,39:2,46:1,49:1,51:2,52:1,56:1,58:1,60:2,63:2,65:1,67:1,82:2,88:1,89:2,153:1,155:1,167:1,175:1,178:1,181:1,186:2,200:1,207:1,222:1};
  const sourceFor = w => w.sources?.[0] || {label:'Artwork record for ' + w.title, url:w.imageSource};
  function panel(w, letter) {
    const card = create('article','inquiry-work');
    card.dataset.work = w.id;
    const name = create('h3','',w.title);
    const code = create('span','inquiry-code',letter);
    name.prepend(code);
    const meta = create('p','inquiry-meta',w.creator + ' · ' + w.date);
    const frame = create('div','inquiry-frame');
    const source = sourceFor(w);
    const links = create('p','inquiry-links');
    const imageLink = makeLink('Full image', w.views[0].url);
    links.append(imageLink, makeLink('Source ↗',source.url));
    links.lastElementChild.title = source.label;
    links.lastElementChild.setAttribute('aria-label',letter + ' · ' + source.label);
    const credit = create('p','inquiry-meta');
    const actions = create('div','inquiry-actions');
    actions.append(links);
    const show = i => {
      const v = w.views[i] || w.views[0];
      const img = create('img');
      img.loading = 'lazy'; img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.alt = w.title + ' · ' + clean(v.label);
      img.addEventListener('error', () => {
        img.replaceWith(create('p','', 'Image unavailable. Try the source link online or use a class copy.'));
      });
      imageLink.href = v.url;
      imageLink.setAttribute('aria-label','Full image of ' + w.title + ' · ' + clean(v.label));
      frame.replaceChildren(img);
      credit.textContent = clean(v.credit);
      img.src = v.url;
    };
    const start = defaultViews[w.id] || 0;
    if (w.views.length > 1) {
      const select = create('select');
      select.setAttribute('aria-label', 'Choose view for ' + w.title);
      w.views.forEach((v,i) => select.add(new Option((i + 1) + ' · ' + clean(v.label),i)));
      select.value = String(start);
      select.addEventListener('change', () => show(Number(select.value)));
      actions.prepend(select);
    }
    show(start);
    card.append(name,meta,frame,actions,create('p','inquiry-meta',w.medium),credit);
    return card;
  }

  const drafts = new Map();

  const first = create('div','inquiry-entry');
  const answer = create('div','inquiry-entry');
  const pair = create('section','inquiry-pair');
  pair.id = 'inquiry-pair';
  pair.setAttribute('aria-labelledby','inquiry-title');
  at('lesson-evidence').before(first);
  at('lesson-feedback').before(answer);
  at('study-lesson').append(pair);
  let showing = null;

  function render() {
    const workID = Number(at('art-number').textContent.match(/#(\d+)/)?.[1]);
    const w = byID.get(workID);
    if (showing === w) return;
    showing = w;
    first.replaceChildren(); answer.replaceChildren(); pair.replaceChildren();
    pair.hidden = true;
    if (!w || at('study-lesson').hidden) return;
    const plan = match(w);
    const peer = byID.get(plan?.peer);
    if (!peer) return;
    pair.dataset.kind = plan.kind;
    pair.dataset.peer = String(peer.id);
    pair.dataset.work = String(w.id);
    pair.hidden = false;
    const slot='sem-art.11.'+w.id;
    let restored={};
    try {
      const prior=JSON.parse(sessionStorage.getItem(slot)||'{}');
      for(const k of ['look','answer','contrast','revision']) if(typeof prior[k]==='string')restored[k]=prior[k];
    } catch {}
    const draft=drafts.get(w.id)||restored;
    const boxes = {};
    const message = create('p','inquiry-meta');
    message.setAttribute('role','status');
    const quote = create('blockquote','inquiry-quote');
    function reflect() {
      const hasDraft = !!draft.answer?.trim();
      quote.hidden = !hasDraft;
      quote.textContent = hasDraft ? draft.answer : '';
    }
    const field = (name, label, hint, rows = 3) => {
      const group = create('div','inquiry-field');
      const heading = create('label','',label);
      const el = create('textarea');
      const caption = create('p','inquiry-meta',hint);
      heading.htmlFor = el.id = 'inquiry-' + name;
      caption.id = el.id + '-hint';
      el.setAttribute('aria-describedby',caption.id);
      el.autocomplete = 'off'; el.rows = rows; el.value = draft[name] || '';
      el.addEventListener('input', () => {
        draft[name] = el.value;
        drafts.set(w.id,draft);
        if (name === 'answer') reflect();
        try{
          sessionStorage.setItem(slot,JSON.stringify(draft));
          note.textContent='Saved in this tab. Download a copy before you close it. Clear this study on a shared device.';
        }catch{note.textContent='Your notes are only on this page. Download them before you reload or leave.'}
        message.textContent = '';
      });
      boxes[name] = el;
      group.append(heading,caption,el);
      return group;
    };
    const note = create('p','inquiry-meta',
      'Use paper or write here. Your notes stay on this page as you browse. Download them before you reload or leave.');
    const help = create('details','inquiry-help');
    help.append(create('summary','','What counts as a detail?'),
      create('p','','Try this with an imaginary drawing. “The room feels lonely” is a reading. “One chair sits at the far end of a long, empty table” is a detail someone else could find. The empty space helps explain that feeling. Another viewer might see a table waiting for guests.'));
    first.append(field('look','What did you notice first?', 'Name something you can point to and say where it is.',2),help,note);
    answer.append(field('answer','Your first explanation', 'Try the question above. Say which detail led you to your idea. Then open the check below.'));
    const title = create('h2','', 'Try the idea on a second work');
    title.id = 'inquiry-title';
    const prompt = create('div','inquiry-question');
    prompt.append(create('h3','',plan.reason),create('p','',plan.ask));
    const comparing = create('div','inquiry-works');
    comparing.append(panel(w,'A'),panel(peer,'B'));
    const advice = create('p','inquiry-meta','Images may be shown at different scales. Change the view if you need another angle. If the feature is absent, describe what you see in its place.');
    const more = create('details','inquiry-help');
    more.append(create('summary','','Need a starting point for B?'),
      create('p','',observation(peer.id)),
      create('p','','Treat this as a clue for looking. Return to the same comparison question for both works.'));
    const contrast = field('contrast','What changes from A to B?', 'Use one detail from each work. Explain how the difference or similarity affects what you notice.');
    const revision = create('div','inquiry-revision');
    const check = create('details','inquiry-help');
    check.append(create('summary','','Read the check for A again'), create('p','',at('lesson-check').textContent));
    const improve = field('revision','What would you say now?', 'Keep, change or narrow your first idea. Say what convinced you and what you still cannot tell from the image.',4);
    const tip = create('details','inquiry-help');
    tip.append(create('summary','','How can I test my revision?'),
      create('p','','Cover the titles. Can someone tell which detail belongs to which work? If a claim depends on a date, maker or purpose, name the source that supports it. Try a different explanation for one detail. Which reading fits more of what you see?'));
    revision.append(create('h3','', 'Look back at A'),quote,check,improve,tip);
    reflect();
    const bottom = create('div','inquiry-bottom');
    const output = create('div','inquiry-actions');
    const cite = item => [item.title, item.creator, item.date, item.medium, sourceFor(item).label + ' · ' + sourceFor(item).url].join('\n');
    function transcript() {
      const response = key => boxes[key].value.trim() || '(left blank)';
      return [
        'Seminar Schools · AP Art History', 'A · ' + cite(w),
        at('lesson-observe').textContent, response('look'),
        at('lesson-response').textContent, 'First explanation\n' + response('answer'),
        'Check for A\n' + at('lesson-check').textContent, 'B · ' + cite(peer),
        plan.reason + '\n' + plan.ask, 'Comparison\n' + response('contrast'),
        'Revised explanation\n' + response('revision')
      ].join('\n\n');
    }
    const copy = create('details','inquiry-help');
    const plain = create('textarea');
    plain.rows = 9; plain.readOnly = true;
    plain.setAttribute('aria-label','Text of this study');
    copy.append(create('summary','','View or copy this study as text'),plain);
    copy.addEventListener('toggle',() => { if (copy.open) plain.value = transcript(); });
    for (const el of Object.values(boxes)) el.addEventListener('input',() => { if (copy.open) plain.value = transcript(); });
    const download = control('Download this study', () => {
      try {
        const url = URL.createObjectURL(new Blob([transcript()], {type:'text/plain;charset=utf-8'}));
        const a = create('a'); a.href = url; a.download = 'Art-study-' + w.id + '-and-' + peer.id + '.txt';
        bottom.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url),30000);
        message.textContent = 'If the file did not download, open the text above and copy it.';
      } catch {
        copy.open = true; plain.value = transcript(); plain.select();
        message.textContent = 'Copy the selected text to keep your study.';
      }
    },true);
    const clear = control('Clear this study', () => {
      if (!Object.values(boxes).some(b => b.value)) { message.textContent = 'The response boxes are already empty.'; return; }
      if (!window.confirm('Clear your notes for this work, including the comparison and revision?')) return;
      for (const [k,box] of Object.entries(boxes)) { box.value = ''; delete draft[k]; }
      drafts.delete(w.id); reflect(); copy.open = false; plain.value = '';
      try{sessionStorage.removeItem(slot);message.textContent='Responses for this work cleared.'}
      catch{message.textContent='The page is clear. Close this tab to end the session.'}
      note.textContent='Use paper or write here. Download your study before leaving.';
    });
    output.append(download,clear);
    bottom.append(output,copy,message);
    const writing = create('div','inquiry-writing');
    writing.append(contrast,revision);
    pair.append(title,prompt,comparing,advice,more,writing,bottom);
  }
  new MutationObserver(render).observe(at('art-number'), {childList:true,subtree:true,characterData:true});
  render();
})();
