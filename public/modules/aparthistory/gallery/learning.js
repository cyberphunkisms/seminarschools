(() => {
  'use strict';

  const resource = (title, url, use, format = '') => ({title, url, use, format});
  const pdf = (title, url, use) => resource(title, url, use, 'PDF');
  const ap = (year, page, use) => {
    const papers = {
      2016: 'https://cdn.savemyexams.com/uploads/2026/10/656e03ccbe3a1601-row046_ap16_frq_art_history.pdf',
      2018: 'https://cdn.savemyexams.com/uploads/2026/10/bfaeb63b2247f8fb-row035_ap18-frq-art-history.pdf',
      2019: 'https://www.mrframpton.com/uploads/4/7/1/7/4717417/2019_apah_exam.pdf',
      2021: 'https://www.mrframpton.com/uploads/4/7/1/7/4717417/2021_apah_exam.pdf',
      2022: 'https://www.mrframpton.com/uploads/4/7/1/7/4717417/2022_apah_exam.pdf'
    };
    const paper = papers[year] ?? 'https://apcentral.collegeboard.org/media/pdf/ap' + (year - 2000) + '-frq-art-history.pdf';
    return pdf(year + ' College Board question, page ' + page, paper + '#page=' + page, use);
  };
  const sample = (page, use) => pdf('College Board sample, page ' + page,
    'https://secure-media.collegeboard.org/digitalServices/pdf/ap/2013advances/sample-exam-questions.pdf#page=' + page, use);

  const beaker = resource('Louvre beaker record and photographs', 'https://collections.louvre.fr/en/ark:/53355/cl010122742',
    'Inspect the registers and check the recorded findspot.');
  const jar = resource('Cleveland’s Jar with Four Ibex', 'https://www.clevelandart.org/art/2001.1',
    'Inspect the four animals and check the qualified attribution to Quetta.');
  const wave = pdf('The Great Wave Up Close, student page',
    'https://cdn.shopify.com/s/files/1/0035/0715/9129/files/the-great-wave-up-close-year-9.pdf?v=1795600563#page=1',
    'Use the questions on Fuji’s scale and the repeating foam shapes. The sheet works with a gallery image.');
  const wavePrints = pdf('British Museum study of different impressions, page 14',
    'https://www.britishmuseum.org/sites/default/files/2022-03/korenberg_article-for_hokusai%20_edited_volume_final-2020_accessible.pdf#page=14',
    'Compare sky and printing details across surviving examples of Hokusai’s design.');
  const olympia = pdf('2011 College Board comparison with Venus of Urbino, page 14',
    'https://www.mrframpton.com/uploads/4/7/1/7/4717417/apah_2011_exam.pdf#page=14',
    'Explain how Manet transforms Titian’s composition. The two paintings appear on the preceding page.');
  const travel = 'https://aic-web-cms-uploads.s3.us-east-2.amazonaws.com/null5e986097-2faf-40b7-9baf-ff0f3f49e66d/Time_Travelers_JM.pdf';
  const knowledge = 'https://www.coreknowledge.org/wp-content/uploads/2026/02/CKVA_G3_SAB_W1.pdf';
  const artifact = pdf('National Archives artifact worksheet',
    'https://www.archives.gov/files/education/lessons/document-analysis/english/analyze-an-artifact-intermediate.pdf',
    'Optional writing space for recording an observation and testing a claim against the collection evidence.');

  globalThis.AP_ART_HISTORY_LESSONS = {
    5: {
      title: 'Follow a motif around the beaker',
      observe: 'Follow the upper bands and the ibex’s horn. Which motif has to repeat around the vessel, and which shape takes advantage of the wider body?',
      reveal: 'Check the painted registers',
      evidence: 'The Louvre describes narrow registers of birds and dogs above the large ibex. Its photographs help you check where the smaller motifs continue and where the horn changes the balance of the design.',
      sources: [beaker],
      response: 'Explain how the taper changes the space available for one motif. Mark an unseen continuation as a prediction if you include it.',
      check: 'Point to one visible shape and the part of the vessel it fits. A drawing can show the relationship, and a sentence can explain it.',
      practice: [pdf('Amity AP Art History practice question, page 3',
        'https://amityapah.weebly.com/uploads/2/4/2/7/24278116/apahunit1prehistoricpacificstudysheet.pdf#page=3',
        'Answer question 4 after checking where the beaker was found.')]
    },
    13: {
      title: 'What do the two crowns establish?',
      observe: 'Compare the two faces. Point to one change in Narmer’s crown or surroundings and one way his figure dominates the composition.',
      reveal: 'Compare the two faces and a historian’s interpretation',
      evidence: 'The palette presents Narmer in two royal crowns and in scenes of power. A claim about what those images communicate draws on visible evidence. A claim that they document a particular event needs independent historical evidence.',
      views: [{view: 0, label: 'First face'}, {view: 1, label: 'Second face'}],
      sources: [
        pdf('David O’Connor’s illustrated reading, page 145', 'https://isac-idb-static.uchicago.edu/multimedia/88/oimp33.pdf#page=145', 'Use the outline drawings to compare details and test a historical interpretation.')
      ],
      response: 'Make one claim about royal authority using a detail from each face. Name the additional evidence you would want before treating the image as a record of a specific event.',
      check: 'Your claim connects the change of crown or surrounding figures to the image of kingship. Your proposed evidence could distinguish a dated event from a ceremonial image.',
      practice: [pdf('ClickView Narmer Palette worksheet, pages 1–2',
        'https://downloads.clickview.com.au/www/learning-resources/The-Geography-of-Ancient-Egypt/Analysing%20the%20Narmer%20Palette.pdf#page=1',
        'Use the two-sided close-looking questions to locate a detail you missed.')]
    },
    24: {
      title: 'Follow Hunefer through the judgment',
      observe: 'Find the man in the white robe in two different places. Use the figures around him to decide which encounter comes first.',
      reveal: 'Read the scene with the British Museum',
      evidence: 'The repeated Hunefer makes successive encounters visible within one image. The scale, the recording figure and the audience before Osiris help distinguish the episodes.',
      sources: [resource('British Museum illustrated scroll story',
        'https://artsandculture.google.com/story/page-from-the-book-of-the-dead-of-hunefer-the-british-museum/qQUBvF9Fpllr-w?hl=en',
        'Move through the illustrated frames and check where the same person reappears.', 'Interactive')],
      response: 'Explain the order of two episodes using one clue from each. Identify the clue that makes the sequence intelligible to a viewer.',
      check: 'Your two clues identify different parts of the scene and explain the order you give.',
      practice: [pdf('British Museum Hunefer worksheet, page 13',
        'https://www.britishmuseum.org/sites/default/files/2025-08/Life_in_ancient_Egypt_Visit_Resource.pdf#page=13',
        'Locate repeated appearances and check the gods’ attributes against the image.')]
    },
    34: {
      title: 'Find the leg carrying the weight',
      observe: 'Identify the leg that bears the figure’s weight. Trace an imaginary line across the hips and another across the shoulders. How do those slopes change the pose?',
      reveal: 'Compare stance with the Naples sculpture photographs',
      evidence: 'The raised hip above the weight-bearing leg and the responsive tilt of the upper body contribute to contrapposto. The gallery shows a Roman marble copy of a Greek bronze design.',
      sources: [resource('Getty study with the Naples Doryphoros, figure 10.1',
        'https://www.getty.edu/publications/artistryinbronze/the-artist/10-haga-et-al/',
        'Inspect the Naples copy. Compare the stance with the Diomedes in figures 10.6–7.')],
      response: 'Explain how one shift in weight affects at least two parts of the body. Use the term contrapposto once you can point to the effect.',
      check: 'Your account identifies the supporting leg and relates it to a visible tilt or bend elsewhere in the body.',
      practice: [ap(2022, 11, 'Use the Roman copy to explain continuity and change in Greek sculpture.')]
    },
    35: {
      title: 'Read sculpture from its original location',
      observe: 'Compare the shape of the Parthenon pediment figures with the single relief of Nike adjusting her sandal. Predict where a visitor would stand to look at each.',
      openingViews: [{view: 2, label: 'Parthenon east pediment figures'}, {view: 4, label: 'Nike adjusting her sandal'}],
      reveal: 'Locate the pediment and the parapet',
      evidence: 'The pediment sculptures belonged high in a triangular gable. The sandal relief belonged to the parapet around Athena Nike’s bastion. Locate the buildings on the Acropolis, then use the elevations and illustrations to work out how a visitor would encounter each sculpture.',
      views: [{view: 0, label: 'Plan of the Acropolis'}, {view: 3, label: 'Temple of Athena Nike'}],
      sources: [pdf('National Gallery of Art detail of Nike adjusting her sandal, page 36',
          'https://www.nga.gov/sites/default/files/migrate_images/content/dam/ngaweb/education/learning-resources/teaching-packets/pdfs/greek-miracle-tp.pdf#page=36',
          'Use the photograph to inspect the sandal relief closely. Use the gallery’s plan above to check the temple’s position.')],
      response: 'Explain how one placement changes what a visitor could see clearly. Name the building part and make a claim about height, distance or movement.',
      check: 'The explanation places the two objects on the correct buildings and connects a physical position to a viewer’s experience.',
      practice: [
        pdf('British Museum Parthenon sculpture worksheet, pages 13–14',
          'https://www.britishmuseum.org/sites/default/files/2019-09/Visit_Greece_Parthenon_KS2.pdf#page=13',
          'Use the labelled façade and compare how pediment, metope and frieze sculpture fit their spaces.'),
        sample(29, 'Explain how the Parthenon’s sculptural programme serves its religious and political purposes.')
      ]
    },
    52: {
      title: 'Explain what holds up the dome',
      observe: 'In the interior photograph, locate the lit ring below the dome. Where would you expect the weight of the dome to go?',
      openingViews: [{view: 1, label: 'Interior with the dome and its windows'}],
      reveal: 'Check the photograph against the section',
      evidence: 'The pendentives and arches carry loads into supporting piers. The windows below the dome alter how the junction looks from the floor. Use the section to trace support and the interior photograph to explain the visual effect.',
      views: [{view: 2, label: 'Plan'}],
      sources: [pdf('Hagia Sophia longitudinal section, figure 12',
        'https://iconarp.ktun.edu.tr/index.php/iconarp/article/download/181/141#page=11',
        'Locate the central dome and follow its structure toward the piers.')],
      response: 'Give a structural explanation using the section and a visual explanation using the photograph. Identify the part of each view that supports your answer.',
      check: 'The support claim follows a continuous path into the building. The visual claim accounts for how the windows change the viewer’s perception.',
      practice: [pdf('Label the Hagia Sophia diagram', 'https://printablescholar.com/hagia-sophia/hagia-sophia-blank.pdf',
        'Use the drawing to check the terms for the dome, piers and pendentives.')]
    },
    64: {
      title: 'Tell the story and locate the ritual',
      observe: 'Find a panel that depicts an event in the Exodus story and one that shows preparation for a Seder. What clues help you place each scene?',
      reveal: 'Check two facing pages',
      evidence: 'Folio 14v shows scenes of liberation. The Seder preparations on folio 15r include household actions connected to the later practice of telling that story.',
      views: [{view: 1, label: 'Liberation, folio 14v'}, {view: 2, label: 'Preparation for Passover, folio 15r'}],
      sources: [
        resource('Facing pages in the USC scholarly facsimile',
          'https://scalar.usc.edu/works/a-nostalgic-filter/golden-haggadah.89',
          'Find folios 14v and 15r side by side and check which details belong on each.'),
        resource('British Library manuscript catalogue',
          'https://searcharchives.bl.uk/catalog/032-003368798',
          'Check manuscript Add MS 27210 and the description of its illustrations.')
      ],
      response: 'Explain the shift from a story event to a practice commemorating it. Use one recognizable action from each folio.',
      check: 'Both clues come from specific panels. Your explanation links the pages through Passover without putting the household actions into the ancient narrative.',
      practice: [pdf('Seder plate vocabulary activity, page 20',
        'https://dqt7m27rg71w0.cloudfront.net/wp-content/uploads/2018/10/16125751/Passover.pdf#page=20',
        'Related ritual context. Match the foods to their names before returning to the manuscript images.')]
    },
    76: {
      title: 'Trace where Raphael sends the viewer’s eye',
      observe: 'Follow two straight, receding architectural edges. Find where they lead, then see what the figures closest to that point are doing.',
      reveal: 'Inspect the fresco in the room',
      evidence: 'The architecture leads towards Plato and Aristotle. Their gestures and the surrounding groups give the central placement a subject as well as a visual effect. The room views show how philosophy occupies a particular wall within a wider programme.',
      sources: [
        resource('Vatican Museums fresco record',
          'https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/stanze-di-raffaello/stanza-della-segnatura/scuola-di-atene.html',
          'Identify the central pair and inspect the receding architecture.'),
        resource('Vatican Museums virtual tour of the Raphael Rooms',
          'https://www.museivaticani.va/content/museivaticani-mobile/en/collezioni/musei/stanze-di-raffaello/tour-virtuale.html',
          'Enter the Stanza della Segnatura to see how the fresco occupies the room.', 'Virtual tour')
      ],
      response: 'Explain how the architecture and one figure or group work together to direct attention or express a relationship.',
      check: 'Name the architectural cue and show what it does for the figures. The vanishing point is one part of the explanation.',
      practice: [pdf('2013 College Board question, page 18',
        'https://secure-media.collegeboard.org/secure/ap/pdf/art-history/ap-2013-art-history-free-response-questions.pdf#page=18',
        'Develop your visual observation into the longer prompt about the fresco’s subject and composition.')]
    },
    91: {
      title: 'Test two readings of the mirror',
      observe: 'Look at the mirror, the back of the large canvas and two figures’ gazes. Where might the royal couple stand, and which detail makes that possibility plausible?',
      reveal: 'Compare the plausible viewpoints',
      evidence: 'One reading takes the mirror to show the royal couple standing before the scene. Another sees their painted likeness on the unseen surface of the canvas. Both must account for where the mirror is and what the figures appear to look at.',
      sources: [
        resource('Smarthistory analysis of the mirror and viewer on Khan Academy',
          'https://en.khanacademy.org/humanities/renaissance-reformation/baroque-art1/spain/a/diego-velazquez-las-meninas',
          'Find the competing readings of the reflection and test them against the painting.'),
        pdf('Prado illustrated guide to Las Meninas, page 34',
          'https://www.bibliotecaspublicas.es/dam/jcr%3A7e122525-e732-4b56-86a8-1653dde558bc/meninas_en_pictogramas.pdf#page=34',
          'Use the cropped details to inspect light and brushwork. The guide is in Spanish.')
      ],
      response: 'Identify a detail each reading explains. Explain which reading you find stronger and one ambiguity the image leaves open.',
      check: 'The same visual evidence gets tested against both readings. A strong answer says why a detail is persuasive while preserving what remains uncertain.',
      practice: [pdf('Instituto Cervantes close-looking questions, page 20',
        'https://cvc.cervantes.es/ensenanza/biblioteca_ele/aepe/pdf/congreso_34/congreso_34_04.pdf#page=20',
        'Use the Spanish prompts to examine the sources of light, colour and depth.')]
    },
    97: {
      title: 'Read the painting and its label separately',
      observe: 'Set the title and inscription aside for a moment. Describe one garment or gesture and say what a viewer could establish with the words covered.',
      reveal: 'Compare the inscriptions',
      evidence: 'The inscription assigns categories to the people. To test what the words make a viewer assume, compare this scene with a second painting from the attributed series and keep each picture’s inscription attached to that picture.',
      sources: [pdf('Two paintings attributed to Rodríguez Juárez, page 7',
        'https://www.uky.edu/~tmute2/mexico/mexico%202012%20pdfs/mexico-2-2012.pdf#page=7',
        'Compare figures 3.2 and 3.3. Figure 3.2 is the gallery work. Read each inscription beside the corresponding image.')],
      response: 'Write one observation about the scene and one claim the inscription invites. Explain why the wording is evidence for the painting’s classification.',
      check: 'Ground the description in visible details and the claim about classification in the inscription.',
      practice: [pdf('Society for American Archaeology worksheet, page 4',
        'https://saa.org/common/Uploaded%20files/saadocs/TeachingArchaeology/lessonplan_observation.pdf#page=4',
        'Apply the observation and inference exercise to a different casta painting by Miguel Cabrera.')]
    },
    115: {
      title: 'Explain a change Manet makes to Titian’s pose',
      observe: 'Use the reclining pose as your starting point. Find one element Manet retains and a second detail that changes the encounter with the viewer.',
      reveal: 'Compare the paintings and the Salon context',
      evidence: 'The Musée d’Orsay identifies Titian’s painting among Manet’s sources and records the 1865 Salon scandal. Compare the figures’ gazes, the animals, and what happens around the reclining person. Decide which change actually helps explain the challenge to Salon expectations.',
      sources: [
        resource('Uffizi image of Venus of Urbino', 'https://www.uffizi.it/en/artworks/venus-urbino-titian', 'Inspect the pose and the setting in Titian’s painting.'),
        resource('Musée d’Orsay Olympia image and record', 'https://artsandculture.google.com/asset/olympia/7wGlGJJgjoqUZQ',
          'Open the painting at higher resolution and check how the museum explains its reception.')
      ],
      response: 'Explain what one retained feature makes recognizable and what one change does to the painting’s meaning. Support the comparison with details from both works.',
      check: 'The similarity identifies the visual reference. The difference explains a consequential change for a viewer in Manet’s context.',
      practice: [olympia]
    },
    144: {
      title: 'Would you admit Fountain to the exhibition?',
      observe: 'Decide whether you would exhibit this object. Identify the feature or exhibition principle behind your first vote.',
      reveal: 'Read the 1917 evidence',
      evidence: 'The Society of Independent Artists advertised an exhibition without a jury and rejected Fountain. The editorial defends the act of selecting and presenting the object. The gallery photograph shows the 1950 replica of the work submitted in 1917.',
      sources: [
        pdf('The Richard Mutt Case, The Blind Man, 1917',
          'https://sdrc.lib.uiowa.edu/dada/blindman/2/images/blindman_no.2_05.pdf',
          'Find the contemporary defence and test your vote against its argument.'),
        resource('Philadelphia Museum of Art account of the exhibition',
          'https://press.philamuseum.org/marcel-duchamp-and-the-fountain-scandal/',
          'Check the exhibition’s advertised admission policy and what happened to the submission.')
      ],
      response: 'Keep or revise your vote. Explain which source bears on it and whether you are judging the exhibition policy or the artistic act.',
      check: 'Your answer identifies the criterion behind the decision. It uses evidence from 1917 while distinguishing the 1950 version shown in the gallery.',
      practice: [pdf('Philadelphia Museum of Art worksheet, page 7',
        'https://cdn.sanity.io/files/r7hgx2l2/production/34aac73fad15d0fec8c4499d324e6ab4ac68c287.pdf#page=7',
        'Use the paired judgments on page 7 after reading the evidence cards on pages 4–6.')]
    },
    157: {
      title: 'Place the Coyolxauhqui Stone',
      observe: 'Use the reconstruction to predict where a person approaching the temple stairs might encounter the carved stone.',
      reveal: 'Check the archaeological findspot',
      evidence: 'INAH places the stone at the foot of Huitzilopochtli’s stairway on the south side of the double temple. The visitor path on the site map belongs to the modern archaeological zone.',
      views: [{view: 0, label: 'Templo Mayor reconstruction'}, {view: 1, label: 'Coyolxauhqui Stone'}],
      sources: [
        pdf('INAH archaeological site map, page 1',
          'https://lugares.inah.gob.mx/sites/default/files/zonasf/templo_mayor_cdmx.pdf#page=1',
          'Locate the mark for Coyolxauhqui and the two shrines. Use the north arrow to orient the reconstruction.'),
        resource('INAH panorama of the south stair', 'https://lugares.inah.gob.mx/en/pagina-de-elemento/1259',
          'See the copy installed at the documented findspot and check the relationship between the stone and the shrine.')
      ],
      response: 'Describe how the stone’s position connects it to the shrine above. Explain how the effect would change if the stone were at the landing instead.',
      check: 'Distinguish the attested findspot and your hypothetical relocation. Tie the change in visibility or sequence to your claim.',
      practice: [sample(34, 'Compare the Calendar Stone, another part of this AP entry, with the Codex Mendoza.')]
    },
    166: {
      title: 'Explain how two black surfaces separate',
      observe: 'Find one glossy area and one matte detail. Can you follow the same design if near-black areas appear lighter in another photograph?',
      reveal: 'Compare the other photograph and the makers’ process',
      evidence: 'The gallery and the National Museum of Women in the Arts show the pattern under different photographic conditions. The museum describes polishing the surface and painting the design with liquid clay. Those treatments account for different finishes on the same vessel.',
      sources: [resource('National Museum of Women in the Arts jar record',
        'https://nmwa.org/art/collection/martinez-jar/',
        'Match a motif to the gallery photograph, then read how the two artists made and decorated the vessel.')],
      response: 'Identify one motif across the photographs, then explain how its finish makes it stand out from the surrounding surface.',
      check: 'Your reasoning uses the same motif as an anchor and connects the two surface finishes to different kinds of treatment.',
      practice: [ap(2024, 12, 'Use the Martínez vessel to explain technique, continuity and change in Pueblo pottery.')]
    },
    175: {
      title: 'Read the mask as an object and in use',
      observe: 'First describe two features of the carved mask. Then use the contextual photograph to find one feature of the whole performance ensemble that the object view leaves out.',
      reveal: 'Compare the two kinds of evidence',
      evidence: 'The object photograph offers a close view of carving. The contextual photograph shows a mask in relation to the performer and costume. Look at the two images as evidence about different aspects of Sande practice.',
      views: [{view: 0, label: 'Object photograph'}, {view: 1, label: 'A mask of this type in context'}],
      sources: [resource('Oberlin Museum record of a different Sowei mask',
        'https://allenartcollection.oberlin.edu/objects/36164/sande-society-mask-sowei',
        'Read the description of wearing and commissioning this type of mask. Compare it with what the gallery’s contextual photograph shows.')],
      response: 'Write a label that adds one evidenced fact about wearing or displaying a mask. Say which photograph or source supports it.',
      check: 'Your new sentence adds information about use. It connects the claim to the right object, photograph or contextual record.',
      practice: [pdf('Davis Museum worksheet on West African masks, page 2',
        'https://www1.wellesley.edu/sites/default/files/assets/departments/davismuseum/6-12_worksheets.pdf#page=2',
        'For comparison, use the questions about a different Sowei mask and a Yoruba Gelede mask.')]
    },
    191: {
      title: 'Test a theory about the two lamps',
      observe: 'Compare the two lamps relative to the medallion. Estimate their size difference using the same part of the image as a reference.',
      reveal: 'Read the V&A’s two explanations',
      evidence: 'The museum presents a perspective hypothesis and a deliberate asymmetry hypothesis. The difference in size is visible. The relationship between size and the intended viewing position is an interpretation to test.',
      sources: [
        resource('V&A Ardabil Carpet record', 'https://www.vam.ac.uk/articles/the-ardabil-carpet',
          'Read the discussion of the lamps and relate the arguments to the full image.'),
        resource('LACMA record of the companion carpet', 'https://collections.lacma.org/object/15378',
          'Compare the two lamps on a distinct, related carpet. Check the museum’s account of its restoration before drawing conclusions.')
      ],
      response: 'Explain what the measurement establishes and name one piece of evidence that would help choose between the two explanations.',
      check: 'The size comparison stays distinct from a claim about intention. The extra evidence you ask for could actually help distinguish the alternatives.',
      practice: [pdf('V&A carpet design worksheets, pages 2–3',
        'https://vanda-production-assets.s3.amazonaws.com/2016/09/20/10/02/24/ada0dc9d-624b-4515-8cae-61568283446e/Voyage%20master.pdf#page=2',
        'Use the border, medallion and lamps to examine how the carpet combines repetition and variation.')]
    },
    200: {
      title: 'Follow movement around the shrine',
      observe: 'Find the shrine and the outer platform in the plan. Decide which path would let a visitor see figures carved on the outside of the building.',
      openingViews: [{view: 3, label: 'Temple plan'}, {view: 0, label: 'Temple exterior'}],
      reveal: 'Locate the inner and outer routes',
      evidence: 'The plan shows an interior passage around the sanctum. The illustrated walkthrough locates the relief of Ganesha on a south-facing exterior wall, giving you an example to trace on the outside route.',
      sources: [resource('Illustrated walkthrough of Lakshmana Temple',
        'https://www.khanacademy.org/humanities/ap-art-history/south-east-southeast-asia/india-art/a/lakshmana-temple-india',
        'Locate the exterior relief of Ganesha and compare the route past it with the interior passage.')],
      response: 'Trace a route that passes the Ganesha relief. Explain what moving along that route lets a visitor see, using the plan and the located relief.',
      check: 'Both pieces of evidence belong to the route you chose. Your account explains what movement adds to the experience.',
      practice: [sample(19, 'Use question 28 on the following page to compare the two temple forms.')]
    },
    211: {
      title: 'See what happens when Fuji disappears',
      observe: 'Zoom in and drag toward the breaking wave until Fuji or the boats leave the frame. Fit the image again. Which small feature makes the wave feel larger in the full composition?',
      reveal: 'Compare the whole design across prints',
      evidence: 'The boats and distant mountain give the wave scale and place it in a scene. Different impressions preserve the design while showing variations in colour and printing. A zoomed crop is a change in framing of one impression.',
      sources: [
        pdf('Nelson-Atkins Museum Great Wave guide, cover image', 'https://blobcdn.nelson-atkins.org/wpmediablob/2024/10/Resource-Guide-Hokusai.pdf#page=1',
          'Use the museum’s full reproduction to check the direction of the boats and the position of Fuji.'),
        wavePrints
      ],
      response: 'Explain a change caused by your crop. Point to a detail in the full composition that produces the difference.',
      check: 'Identify what disappears from view and what changes in your reading of the wave’s size, distance or force.',
      practice: [wave]
    },
    250: {
      title: 'Explain how the installation changes at two scales',
      observe: 'Start with the installation view. What could you tell about how the seeds were made from this distance? Name one detail you would need to inspect up close.',
      reveal: 'Check the process with the artist and studio',
      evidence: 'The installation is made of individually crafted porcelain seeds. The room-scale view lets you observe accumulation, while a detail and the production record bring the work of making each unit into view.',
      sources: [
        resource('Tate’s interview with Ai Weiwei', 'https://www.youtube.com/watch?v=PueYywpkJW8',
          'Listen for what the artist says about making and sharing the work.', 'Video'),
        resource('Ai Weiwei Studio installation detail',
          'https://artsandculture.google.com/asset/sunflower-seeds-0100/uQFuRiasIG8a_w',
          'Inspect the detail and read the account of the making process in Jingdezhen.')
      ],
      response: 'Write a short gallery caption that connects a visible difference among seeds to the making process and to the effect of seeing them together.',
      check: 'Your caption explains what changes with scale and uses a detail and production evidence to make a claim about the installation.',
      practice: [
        pdf('Northern Clay Center student worksheet, page 2',
          'https://northernclaycenter.org/wp-content/uploads/2020/12/Objects-Experiences-Society-Worksheet.pdf#page=2',
          'Choose Sunflower Seeds in the worksheet and connect the process to its social subject.'),
        ap(2025, 5, 'Choose Sunflower Seeds from the installation prompt and develop the caption into an evidence-based argument.')
      ]
    },
    251: {
      title: 'Test the jade amulet’s attribution',
      observe: 'Look at the shape of the jade. What physical feature would you need to see before claiming it could be suspended or worn?',
      reveal: 'Compare two pieces of carved jade',
      evidence: 'The Smithsonian identifies a piercing in this amulet and compares it with a second pendant. Cleveland’s attribution is qualified as probably Hongshan and draws on excavated comparators. The piercing and the comparisons support different claims.',
      sources: [
        resource('Cleveland Museum of Art amulet 1953.628',
          'https://www.clevelandart.org/art/1953.628',
          'Open the object image and check how the museum explains the attribution.'),
        pdf('Smithsonian comparison with the Cleveland amulet, page 2',
          'https://asia-archive.si.edu/wp-content/uploads/2020/06/O1-F1991.52-Pendant-in-the-form-of-a-mask-FA.pdf#page=2',
          'Compare the amulet and the separate pendant. Distinguish a physical feature such as a piercing from a proposed meaning.')
      ],
      response: 'Make one claim about possible use and a second about attribution. Give the source of each and indicate where your confidence differs.',
      check: 'The evidence for how a pendant could hang is separate from its find context. Give a reason for keeping the museum’s attribution qualified.',
      practice: [artifact]
    },
    259: {
      title: 'Test whether a shared motif links two cultures',
      observe: 'Pick one feature of the jar’s ibexes that you can compare with the Susa beaker. Use the curves, spacing or placement of the animals.',
      reveal: 'Compare the designs and museum records',
      evidence: 'The Louvre places the beaker at Susa. Cleveland attributes the jar to present-day Pakistan, probably Quetta. The records give different date ranges. The shared animal motif is evidence of a resemblance between these objects.',
      views: [{view: 0, label: 'Jar with Four Ibex'}, {work: 5, view: 0, label: 'Beaker with Ibex Motifs'}],
      sources: [jar, beaker],
      response: 'Explain one resemblance and one difference. Name an archaeological find that would strengthen a claim that the makers’ communities were in contact.',
      check: 'A meaningful comparison specifies the location of the design on each vessel. A contact claim would need evidence such as dated intervening examples or a documented connection between findspots.',
      practice: [artifact]
    },
    264: {
      title: 'Read a working boat in a tomb object',
      observe: 'Locate the oars and steering mechanism. Infer a role for one crew member from where their body or equipment sits.',
      reveal: 'Check the object’s use and compare a second boat',
      evidence: 'The Art Institute describes the model as a burial object with fifteen crew members. Its equipment depicts river work. A second model can help distinguish practical features of boats from interpretations of their purpose in tombs.',
      views: [{
        image: 'https://www.artic.edu/iiif/2/783766b1-512c-39e9-c532-456d2e392dd4/full/843,/0/default.jpg',
        label: 'Side view with the steering oar',
        alt: 'The boat model in profile with seated crew and a long steering oar at the right.',
        credit: 'Art Institute of Chicago, 1894.241'
      }],
      sources: [
        resource('Art Institute of Chicago catalogue text, 1894.241',
          'https://api.artic.edu/api/v1/artworks/127874?fields=title,description',
          'Find the museum’s description of the burial context and crew.', 'Collection data'),
        resource('Walters Art Museum rowed boat comparator', 'https://art.thewalters.org/object/vo.1/',
          'Find the same equipment on a different boat model and compare the role it could serve.')
      ],
      response: 'Explain what one part of the model tells you about work on the river and what the tomb context adds to your reading of the miniature.',
      check: 'Use a physical detail for the first inference and the collection record for the function of the model in a burial.',
      practice: [pdf('Mysteries of Egypt, Activity Sheet 27, pages 133–134',
        'https://destinationcinema.com/wp-content/uploads/2019/01/Mysteries_Of_Egypt_Teacher_Guide.pdf#page=133',
        'Related comparison. Locate another model boat among Egyptian burial goods.')]
    },
    362: {
      title: 'Follow the smoke through the mountain',
      observe: 'Look at the container opening. Predict what feature a lid would need to let smoke escape.',
      reveal: 'Inspect the original lid and assembled burner',
      evidence: 'Cleveland holds the matching lid and body from the same burner. The lid’s mountain forms and openings help explain how escaping smoke could make the miniature landscape appear misty.',
      views: [
        {view: 0, label: 'Cleveland burner base'},
        {image: 'https://openaccess-cdn.clevelandart.org/1986.46.b/1986.46.b_web.jpg', label: 'Matching mountain lid',
          alt: 'Bronze lid with pointed mountain ridges and openings between the cast forms.', credit: 'Cleveland Museum of Art, 1986.46.b'},
        {image: 'https://openaccess-cdn.clevelandart.org/1986.46/1986.46_web.jpg', label: 'Assembled Cleveland burner',
          alt: 'The mountain-shaped lid sits above the bronze bowl and its flared foot.', credit: 'Cleveland Museum of Art, 1986.46'}
      ],
      sources: [resource('Cleveland Museum of Art assembled object',
        'https://www.clevelandart.org/art/1986.46',
        'Use the component records and description to test the smoke path you predicted.')],
      response: 'Trace the likely route from the vessel to a visible opening. Explain how the route contributes to the mountain imagery.',
      check: 'Your proposed exit is an opening in the lid. Your explanation connects physical function to an effect the finished design could produce.',
      practice: [pdf('Dallas Museum of Art censer activity and recording sheet, pages 9–11',
        'https://www.cjmccollum.com/museum/FOAWeb/lessons.pdf#page=9',
        'For comparison, record details of a different Chinese hill censer and consider its scale.')]
    },
    702: {
      title: 'Test how the crop changes the group portrait',
      observe: 'In the surviving canvas, identify one figure or group that anchors the composition. Locate it relative to the left edge.',
      reveal: 'Compare the Rijksmuseum reconstruction',
      evidence: 'Strips were removed from the canvas, principally at the left. The Rijksmuseum used a historical copy attributed to Gerrit Lundens to reconstruct the missing areas. Match the same command figures in each view before comparing their position.',
      sources: [
        resource('Rijksmuseum reconstruction of the missing pieces', 'https://www.rijksmuseum.nl/en/story/missing-pieces',
          'Compare the cropped painting with the reconstructed edges.', 'Interactive'),
        resource('National Gallery record of the Lundens copy',
          'https://www.nationalgallery.org.uk/paintings/gerrit-lundens-after-rembrandt-the-company-of-captain-banning-cocq-the-nightwatch',
          'Check which figures or areas extend beyond the edges of the surviving canvas.')
      ],
      response: 'Explain how a specific addition changes the balance of the group or its apparent direction of movement. Identify the detail that changes your reading.',
      check: 'You compare the same landmark in two compositions and distinguish the surviving painting from the reconstruction.',
      practice: [pdf('Rembrandt Remastered worksheet, page 4', 'https://www.expressions.org.nz/assets/EDUCATION/Rembrandt-Remastered-resource.pdf#page=4',
        'Use the first questions about group activity to collect evidence about the figures’ roles.')]
    },
    712: {
      title: 'Check what Vermeer covered or left unfinished',
      observe: 'Find what leads your eye to the pouring hands. Which nearby area would most change your reading if it contained another object?',
      reveal: 'Compare the painting with the infrared recording',
      evidence: 'Rijksmuseum researchers identified a sketched jug holder with jugs and a fire basket below. Their technical record gives you evidence of changes in the painting. The present image lets you assess the effect.',
      sources: [
        resource('Rijksmuseum infrared comparison', 'https://www.rijksmuseum.nl/en/story/secrets-of-the-milkmaid',
          'Move through the infrared views and locate an earlier feature relative to the woman’s hands.', 'Interactive'),
        resource('Rijksmuseum conservation findings',
          'https://www.rijksmuseum.nl/en/press/press-releases/rijksmuseum-reveals-major-discoveries-on-vermeer-s-painting-the-milkmaid',
          'Read how the museum identifies each earlier feature.')
      ],
      response: 'Explain how one earlier feature would change where a viewer looks. Ground your answer in its position in the scan and its surroundings in the visible painting.',
      check: 'Your explanation uses an observed change and states an effect on a viewer. A claim about Vermeer’s intention would require additional evidence.',
      practice: [pdf('Core Knowledge worksheet on light, page 9', knowledge + '#page=9',
        'Use the window-light questions to explain what receives attention in the finished painting.')]
    },
    865: {
      title: 'Predict what the specimen’s shadow will record',
      observe: 'Choose one spot beneath a leaf and one spot beside it. Predict which spot will darken when material on light-sensitive paper blocks part of the light.',
      reveal: 'Check the prediction against early photographs',
      evidence: 'The Art Institute describes Talbot putting the specimens directly on sensitized paper. Areas exposed to more light darkened, leaving pale silhouettes where the plants blocked light.',
      sources: [
        resource('Art Institute of Chicago catalogue text for Two Plant Specimens',
          'https://api.artic.edu/api/v1/artworks/38930?fields=title,description,medium_display',
          'Read the museum’s description of how Talbot made this particular image.', 'Collection data')
      ],
      response: 'Explain how blocking light produces a visible silhouette. Use one boundary in the image to explain how you checked your prediction.',
      check: 'Your answer distinguishes exposed and covered paper and ties the tonal difference to the plant’s edge.',
      practice: [pdf('Museum of Photographic Arts camera-less activity', 'https://sdmart.org/wp-content/uploads/2020/08/Activity-Guide-3.pdf',
        'Related technique. Compare how a cyanotype uses blocked light with the way Talbot’s photogenic drawing records a shape.')]
    },
    14: {
      title: 'Explain what the figures make visible about devotion',
      observe: 'Compare the size of the eyes with the bodies and examine the position of the hands. Which feature makes the figures appear ready to attend or worship?',
      reveal: 'Read the find context',
      evidence: 'The figures were found together in a temple setting. Their frontal gaze and clasped hands furnish visual evidence for an interpretation about devotional presence. The archaeological context supports the interpretation.',
      response: 'Explain how a deliberate change to human proportions could communicate a religious purpose. Use one detail of the figures and one contextual fact.',
      check: 'Your answer links a specific visual choice to a plausible function. The place of discovery supports the claim.',
      practice: [ap(2026, 4, 'Use the figures as the starting point for a comparison of altered human forms.')]
    },
    17: {
      title: 'Explain why one monument belongs where it stands',
      observe: 'Locate the Sphinx in the plan. Follow the connection between one pyramid and a structure at a lower elevation.',
      openingViews: [{view: 1, label: 'Giza site plan'}, {view: 0, label: 'Pyramids and Sphinx'}],
      reveal: 'Check how the structures connect on the plateau',
      evidence: 'The site includes pyramid complexes, associated temples and causeways. The plan shows relationships that merge together in a long-distance photograph.',
      response: 'Explain how a spatial relationship helps a viewer understand the site as a funerary complex.',
      check: 'Name both features and use an orientation or connection visible in the plan.',
      practice: [ap(2023, 7, 'Use the specific spatial relationship in the official layout and function question.')]
    },
    38: {
      title: 'Trace where the battle crosses a boundary',
      observe: 'Find one body or drapery fold that seems to push forward from the frieze. Follow the action from that point to Athena and the giant.',
      openingViews: [{view: 1, label: 'Athena’s part of the east frieze'}],
      reveal: 'Locate Athena’s scene on the altar',
      evidence: 'Deep relief creates projecting forms and strong shadows. Athena’s scene belongs to the east frieze. Visitors encountered multiple sides of the altar, with the broad stair on the opposite side.',
      sources: [pdf('Met Museum catalogue with the annotated east frieze, page 72',
        'https://resources.metmuseum.org/resources/metpublications/pdf/Pergamon_and_the_Hellenistic_Kingdoms_of_the_Ancient_World.pdf#page=72',
        'Locate Athena on the east side and inspect how the bodies project from the ground.')],
      response: 'Explain how the depth and position of one sculpted form would affect a viewer standing near the east frieze.',
      check: 'Your claim specifies a body, fold or direction of movement and its location in relation to the viewer.',
      practice: [ap(2018, 3, 'Compare how two works use a battle scene to communicate cultural values.')]
    },
    43: {
      title: 'Explain the connection between a gesture and an emblem',
      observe: 'Compare Augustus’s raised arm with one detail on his cuirass or at his feet. What different claims about power might these details support?',
      reveal: 'Check what the details represent',
      evidence: 'The gesture suggests public address. The breastplate represents the return of a military standard. Cupid on the dolphin connects Augustus to his family’s claimed descent from Venus.',
      response: 'Choose two signs and explain how they make a single political message more persuasive or complex.',
      check: 'Identify where each sign is visible and explain what the signs communicate together.',
      practice: [ap(2019, 3, 'Compare two works that use iconography to convey the authority of a ruler.')]
    },
    47: {
      title: 'Find order inside the sarcophagus battle',
      observe: 'Trace the crowd around the mounted central commander. What makes him legible when the surrounding figures overlap?',
      reveal: 'Check the relief’s layers',
      evidence: 'Projection, overlap and gesture distribute attention across the densely carved battle. The commander’s placement distinguishes him within that crowd.',
      response: 'Choose one specific feature that clarifies the commander’s position. Explain what impression of authority the contrast with the surrounding fighters creates.',
      check: 'Connect the authority claim to the sculpture’s arrangement or depth. Name the surrounding forms that make the contrast visible.',
      practice: [ap(2025, 10, 'Apply your close reading to an AP question about changes in artistic conventions and their wider context.')]
    },
    58: {
      title: 'Connect a reliquary with how it was approached',
      observe: 'Look at the reliquary’s seated form and jewel-covered surfaces. Decide which part might draw someone’s eye from a distance.',
      openingViews: [{view: 3, label: 'Reliquary of Sainte-Foy'}],
      reveal: 'Check the reliquary’s setting in the church',
      evidence: 'The reliquary held remains associated with Sainte-Foy and presented the saint in human form. Read the historical description of the choir and use the floor plan to see how the ambulatory relates to it.',
      views: [{view: 2, label: 'Church interior'}],
      sources: [
        pdf('Conques education booklet, floor plan on page 4',
          'https://www.educatif.tourisme-conques.fr/files/version-en/the-booklet-the-curious-little.pdf#page=4',
          'Follow the drawing of the church around the choir.'),
        resource('Site history of Sainte-Foy Abbey Church',
          'https://www.tourisme-conques.fr/en/en-accueil/en-conques/discover-conques/guided-tours/site-and-history/st-foy-abbey-church',
          'Find the historical location of the reliquary within the church.')
      ],
      response: 'Explain how one aspect of the object makes sense for a visitor approaching it inside a pilgrimage church.',
      check: 'Tie one material or formal feature to what a visitor can see or do in that setting.',
      practice: [ap(2023, 4, 'Compare the Sainte-Foy reliquary with a work representing a holy figure in another tradition.')]
    },
    59: {
      title: 'Test whose position an embroidered scene advances',
      observe: 'Compare the first meal with the cavalry scene. Which details make one side appear organized, legitimate or ready for battle?',
      openingViews: [{view: 1, label: 'First meal'}, {view: 0, label: 'Cavalry attack'}],
      reveal: 'Check the captions, actions and implied reader',
      evidence: 'Figures, actions and captions are stitched into a long sequence of the events leading to and including the Norman Conquest. What the maker chooses to picture and emphasize shapes the account.',
      response: 'Explain how a specific grouping, action or piece of text shapes the viewer’s judgment of one group. Identify the event separately from the treatment it receives.',
      check: 'The evidence shows a decision made by the makers. Your conclusion goes beyond recounting the order of the events.',
      practice: [ap(2021, 10, 'Use two details from the embroidery to argue for a political point of view.')]
    },
    73: {
      title: 'Explain how Christ stays central within the reactions',
      observe: 'Trace the architectural lines and compare the space immediately around Christ with the closest apostles. Which cue puts him in focus?',
      reveal: 'Test two different ways of creating emphasis',
      evidence: 'The recessive architecture converges near Christ. The people are grouped into clusters with different gestures. The space around Christ and the actions beside him make the geometry meaningful.',
      response: 'Explain how one line of architecture and one aspect of the figures independently direct attention to Christ.',
      check: 'The two pieces of evidence perform different work. Name each feature and how a viewer experiences it.',
      practice: [ap(2019, 6, 'Use the official question to connect the emphasis and depth to Renaissance painting.')]
    },
    83: {
      title: 'Follow the descent into the winter scene',
      observe: 'Start at the hunters and dogs on the left. Follow a diagonal toward one activity farther away. What changes in the scale and detail of the figures?',
      reveal: 'Distinguish the two scales of activity',
      evidence: 'The dark foreground figures descend into a view of frozen ponds. The scale change makes small activities in the landscape easy to overlook and gives their discovery a role in reading the scene.',
      response: 'Explain how the relationship between foreground and distance changes what the winter landscape seems to be about.',
      check: 'Use one detail from the foreground and another from the distant activity. Explain why their relationship matters.',
      practice: [ap(2025, 3, 'Compare a second work in which human activity and the natural landscape inform one another.')]
    },
    94: {
      title: 'Compare what the folding screen presents on each side',
      observe: 'Compare the hunting scene and the siege. Which differences would matter if a viewer approached from the other side of the screen?',
      openingViews: [{view: 0, label: 'Siege face'}, {view: 1, label: 'Hunting face'}],
      reveal: 'Check format and making against the two scenes',
      evidence: 'The folding screen offers different subjects on opposite faces. Its inlaid material, format and imagery give evidence for different kinds of cultural exchange.',
      response: 'Explain one effect of being able to walk around the work. Then use one material or visual feature to make a separate claim about exchange.',
      check: 'Your account explains what the two-sided format lets a viewer do and names the evidence for the historical claim.',
      practice: [ap(2024, 3, 'Compare how two works show exchange through material, format or subject.')]
    },
    116: {
      title: 'Separate the architecture from the steam',
      observe: 'Compare one hard edge of the shed’s iron structure with one area where a locomotive or building dissolves into air. How does the shift change the scene?',
      reveal: 'Connect broken edges to the working railway',
      evidence: 'The station’s industrial structure frames repeated plumes of steam. Blurred boundaries make the atmosphere visible in the same space as the fixed architecture.',
      response: 'Use the hard and obscured edges you identified to explain what the painting conveys about the experience of the working station.',
      check: 'Connect a visible boundary or brushmark to what a viewer perceives about the active railway station.',
      practice: [ap(2016, 8, 'Use the same visual evidence in the question about Monet and changes in modern Paris.')]
    },
    137: {
      title: 'Examine what a photomontage makes a crowd appear to do',
      observe: 'Find where photographs, a numeral and text meet. Where does the layout invite the eye to move between elements?',
      reveal: 'Inspect the joins between the images',
      evidence: 'Varvara Stepanova’s page combines photographic fragments and graphic forms. Their assembly can associate people and the Five-Year Plan within a single reading, even when the fragments came from separate scenes.',
      response: 'Explain how one join between photograph and graphic design directs a reading of the plan or the people it depicts.',
      check: 'Identify two adjacent elements and explain what the layout makes them suggest together.',
      practice: [ap(2023, 9, 'Use the montage’s construction to explain continuity, change and its political function.')]
    },
    139: {
      title: 'Explain what a terrace does at this particular site',
      observe: 'Compare the waterfall side with the plan. Choose a projecting terrace and locate the wall or interior it extends from.',
      openingViews: [{view: 0, label: 'Fallingwater exterior'}, {view: 2, label: 'Site plan'}],
      reveal: 'Match the projection to both views',
      evidence: 'Wright positions horizontal terraces over the stream and uses stone and concrete to articulate the relationship between the house and its rocky site.',
      response: 'Explain how the terrace changes an inhabitant’s experience of the water, rock or view. Base the claim on the location you identified.',
      check: 'Your evidence identifies a site feature and a design choice that makes the experience possible.',
      practice: [ap(2026, 8, 'Use the exterior and interior views to explain the site’s effect on the building’s design.')]
    },
    155: {
      title: 'Read a vision at a doorway',
      observe: 'Find the vision serpent in Lintel 25. Choose a detail that would catch your eye if you could look up at the carving from below.',
      openingViews: [{view: 1, label: 'Structure 23, Lintel 25'}],
      reveal: 'Connect the relief to its architectural position',
      evidence: 'The documented position of Lintel 25 was above the central doorway of Structure 23. Its carving of Lady Xook and a vision serpent was on the underside people could look up at as they passed under it.',
      sources: [pdf('Patrick Carroll’s illustrated study, figure 15',
        'https://sciences.ucf.edu/anthropology/wp-content/uploads/sites/2/2013/09/Carroll_Patrick.pdf#page=84',
        'Compare the carved underside and front edge of Lintel 25. Use that orientation to imagine what was visible from below.')],
      response: 'Explain what a person could learn about the depicted ritual from one visible detail and how viewing it at a threshold could change the encounter.',
      check: 'Name the detail and the placement. Keep inferences about viewers distinct from what is carved in the stone.',
      practice: [ap(2018, 8, 'Use historical and visual evidence to explain the political or religious significance of the depicted ritual.')]
    },
    168: {
      title: 'Use the wall to explain how a mosque is maintained',
      observe: 'Locate the projecting pieces of wood. Pick a cluster and predict how it relates to the earthen surface above and below it.',
      reveal: 'Check the structural detail against its use',
      evidence: 'The wooden beams called toron remain visible in the earthen walls and serve as footholds during replastering. Repeated maintenance is part of the building’s life.',
      response: 'Explain how a repeated visible feature makes a maintenance activity possible. Connect your claim to the building’s material.',
      check: 'Name the beam, the part of the building it serves and the work someone can do because it is there.',
      practice: [ap(2019, 10, 'Connect the specific technique to continuity and regional variation in mosque construction.')]
    },
    190: {
      title: 'Find where the terrain helps show rank',
      observe: 'Locate Gayumars. Follow the arrangement of people and rocks downward to the edges. Which visual cue most clearly sets his position apart?',
      reveal: 'Read the scene as an illustrated story',
      evidence: 'The court gathers around the legendary ruler within a densely detailed landscape. Position, grouping and the terrain together structure the audience’s encounter with the scene.',
      response: 'Explain how one spatial or natural feature represents a relationship between the ruler and the people around him.',
      check: 'Link a specific part of the landscape to what the arrangement communicates about the court.',
      practice: [ap(2018, 6, 'Use the same evidence to explain what an illustrated Shahnama communicates about its subject and audience.')]
    },
    192: {
      title: 'Trace how the gateways affect the approach to the stupa',
      observe: 'Locate the railing and a gateway in the plan. Use the gate photograph to see what someone encounters before entering the path around the mound.',
      openingViews: [{view: 3, label: 'Stupa plan and elevation'}, {view: 2, label: 'North gateway'}],
      reveal: 'Compare plan, enclosure and carved gateway',
      evidence: 'The carved gateways lead through the railing onto the path around the solid mound. The approach and the turn onto that route organize what visitors can see in sequence.',
      response: 'Describe the transition from the gateway to the circular route. Explain how one architectural feature guides action or attention.',
      check: 'Use a feature located in the plan and explain what a visitor encounters there.',
      practice: [ap(2022, 3, 'Compare how two religious sites use architectural and sculptural programmes to support their function.')]
    },
    194: {
      title: 'Test what changes as you move up the funeral banner',
      observe: 'Find Lady Dai, then choose one feature above her and one below. What changes across the three positions?',
      reveal: 'Look at the vertical organization and burial evidence',
      evidence: 'The banner comes from Lady Dai’s burial. Its arrangement relates a central human register to imagery above and below it. The burial context and the depicted details offer distinct kinds of evidence.',
      response: 'Explain how the vertical arrangement supports a reading about the relationship between the deceased and another realm.',
      check: 'Identify the position of both examples and explain how their relationship supports your interpretation.',
      practice: [ap(2024, 8, 'Use the specific location and visual evidence to address Han beliefs and elite status.')]
    },
    201: {
      title: 'Find the travellers before judging the mountain’s scale',
      observe: 'Zoom to the stream and the tiny procession near the bottom, then return to the whole painting. What makes the figures easy to miss?',
      reveal: 'Check the relationship between the scale cues',
      evidence: 'The figures, trees and thin waterfall each provide a scale cue. The long central mountain and its vertical emphases change what a viewer can see from different distances.',
      response: 'Explain how two differently sized details affect the place of humans within the scene.',
      check: 'Relate the figures to more than the mountain’s sheer size. Locate a second visual cue and explain how it contributes.',
      practice: [ap(2016, 3, 'Compare the relation between humans and the natural world in two named works.')]
    },
    204: {
      title: 'Read what the inscription establishes about the vases',
      observe: 'Locate the writing among the decorative bands. What could you claim about the pair by looking at it, and what would you need to read?',
      reveal: 'Check how the inscription records a dedication',
      evidence: 'The painted imagery and porcelain provide visual evidence. Read the museum’s account of the inscription to find who dedicated the vases, the date and what the dedication can tell you about their function.',
      sources: [pdf('British Museum guide to the David Vases, page 3',
        'https://www.britishmuseum.org/sites/default/files/2021-05/large_print_guide_room_95_chinese_ceramics.pdf#page=3',
        'Read the account of the dedication and identify the specific information it supplies.')],
      response: 'Explain how one claim about original function depends on the inscription. Give a separate claim you can support by looking at the vessels.',
      check: 'Distinguish what the words document from what the shape, decoration or pairing suggests.',
      practice: [ap(2019, 7, 'Use documented context and a visible feature to explain function and cross-cultural interaction.')]
    },
    206: {
      title: 'Explain how repeated gates organize an approach',
      observe: 'Choose a gate on the plan and follow the central axis to a hall. Compare the sizes of two spaces you pass through.',
      openingViews: [{view: 4, label: 'Forbidden City plan'}, {view: 2, label: 'Hall of Supreme Harmony'}],
      reveal: 'Match the plan to an actual approach',
      evidence: 'The layout sets a succession of gates, courtyards and raised halls on a central axis. The progression gives physical form to changing distance, access and ceremony.',
      response: 'Explain how one threshold or change in level shapes a visitor’s approach to political authority.',
      check: 'Name a location and describe the approach it creates. Tie that experience to the historical function.',
      practice: [ap(2025, 8, 'Use the plan evidence in the question about how the site’s design relates to political function.')]
    },
    225: {
      title: 'Explain what changes as a visitor descends',
      observe: 'Compare the wall where it meets the ground with a point where it rises beside a visitor. What would you expect to see or feel differently at the second point?',
      openingViews: [{view: 0, label: 'The memorial in the landscape'}, {view: 1, label: 'Detail of the wall'}],
      reveal: 'Connect the path to the reflective surface',
      evidence: 'The walls descend into the ground and reflect people standing before the inscribed names. As a visitor follows the wall, their height relative to it and their position among the names change.',
      response: 'Explain how a physical change along the path affects how a visitor encounters the names.',
      check: 'The explanation identifies where along the path the change occurs and names the specific visual effect.',
      practice: [ap(2022, 8, 'Use the relationship between the physical placement and the names in the memorial’s contextual question.')]
    },
    605: {
      title: 'Compare the helmet’s rigid shell and flexible links',
      observe: 'Find where the solid helmet stops and the flexible links begin. Which areas of the wearer do the links make it possible to cover?',
      reveal: 'Inspect the helmet and its connections',
      evidence: 'The solid metal shell covers the head. Interlinked rings can move and sit close to other parts of the head and neck. Look at how the two elements meet.',
      sources: [resource('Art Institute of Chicago record of the helmet',
        'https://www.artic.edu/artworks/106372', 'Zoom in to find where the rings attach to the solid shell.')],
      response: 'Explain why one area of the helmet benefits from flexible rings while a different area benefits from a rigid shell.',
      check: 'Connect a visible construction detail to a practical function at a specific place on the object.',
      practice: [pdf('Art Institute of Chicago activity, page 4', travel + '#page=4',
        'Use the close-looking prompt about where the chain mail sits.')]
    },
    851: {
      title: 'Distinguish differences between two impressions of The Great Wave',
      observe: 'Locate one boat and an adjacent section of the wave’s outline in the Chicago print. Find the same details in one of the examples in the British Museum study.',
      reveal: 'Check which features vary between impressions',
      evidence: 'Printing impressions of the same design can show differences in strength of line or colour. Comparing the same piece of the outline with a nearby boat keeps the subject fixed while you examine printing differences.',
      sources: [
        resource('Art Institute of Chicago impression', 'https://www.artic.edu/artworks/89503',
          'Use Chicago’s collection image as your starting point.'),
        pdf('British Museum print comparison, figure 15',
          'https://www.britishmuseum.org/sites/default/files/2022-03/korenberg_article-for_hokusai%20_edited_volume_final-2020_accessible.pdf#page=13',
          'Compare how well the wave’s outline and boat detail survive in the examples.')
      ],
      response: 'Identify one line or area that differs between impressions and one element that stays in the same position. Explain why the distinction matters when describing the print.',
      check: 'Your comparison uses the same part of the design in two impressions. Qualify any inference about when the Chicago impression was printed.',
      practice: [wave]
    },
    939: {
      title: 'Check where coloured marks merge',
      observe: 'Zoom into one bright patch of grass or water. Name a pair of neighbouring colours you can distinguish, then fit the painting and look at that patch again.',
      reveal: 'Compare the detail and the full painting',
      evidence: 'A surface that looks continuous at a distance resolves into smaller, distinct marks in close view. The Art Institute offers a high-resolution image for inspecting the same patch.',
      sources: [resource('Art Institute of Chicago image of La Grande Jatte',
        'https://www.artic.edu/artworks/27992', 'Use the image zoom to compare your chosen patch at two scales.')],
      response: 'Explain how the colours you chose contribute to the patch’s appearance from farther away.',
      check: 'Use the same location for both views. Explain what the change in viewing distance lets you perceive.',
      practice: [pdf('Art Institute of Chicago looking activity, page 6', travel + '#page=6',
        'Use the close-looking prompt about dots and dabs of paint as a guide for choosing a patch.')]
    },
    945: {
      title: 'Test Van Gogh’s intended sense of rest',
      observe: 'Find one colour relationship or shape that makes the room feel restful or unsettled to you. Write your first judgment about that detail.',
      reveal: 'Read the letter and compare versions',
      evidence: 'Van Gogh described aiming for a sense of rest in a letter about the first version, painted in 1888. Compare that version with the Chicago painting from 1889 and see whether the evidence for the intended effect carries over.',
      sources: [
        resource('Van Gogh’s 1888 letter about the first Bedroom', 'https://vangoghletters.org/vg/letters/let705/letter.html',
          'Find Van Gogh’s stated aim for the colours and compare it with your first judgment.'),
        resource('Van Gogh Museum image of the first Bedroom', 'https://www.vangoghmuseum.nl/en/collection/s0047V1962',
          'Use the 1888 version to check a difference in colour or composition against the Chicago version.')
      ],
      response: 'Use one visible difference between versions to decide whether the artist’s stated aim changes your first reading.',
      check: 'Distinguish what Van Gogh says he aimed for from the effect you perceive. Specify one visible feature that accounts for your judgment.',
      practice: [pdf('Norton Simon Museum student packet, page 3',
        'https://www.nortonsimon.org/assets/Uploads/8dbbddf08b/Van-Gogh-Bedroom-Curriculum-Packet.pdf#page=3',
        'Read the letter excerpt and answer the question about restfulness using the side-by-side discussion.')]
    },
    953: {
      title: 'Explain why the basin holds the composition together',
      observe: 'Trace an oval around the basin and follow the adult’s arms and the child’s leg. Which lines direct your eye toward the act of washing?',
      reveal: 'Check the viewpoint and pattern',
      evidence: 'The high viewpoint exposes the basin and several competing patterned surfaces. The figures’ overlapping limbs and the basin turn the eye back towards the task.',
      sources: [resource('Art Institute of Chicago image of The Child’s Bath',
        'https://www.artic.edu/artworks/111442', 'Zoom into the basin and compare the nearby patterns and gestures.')],
      response: 'Choose a pattern or directional line and explain how it reinforces or competes with the focus on care.',
      check: 'Locate the feature and say where it draws the eye. Link that movement to what the figures are doing.',
      practice: [pdf('Core Knowledge design worksheet, page 17', knowledge + '#page=17',
        'Choose The Child’s Bath and explain how two visual elements work together.')]
    }
  };
})();
