from catalogue import HOME, COURSE, page, a, enc, write

THINGS = (
    ('relief', 'Compare two physical regions',
     'Use the legend of the Geological Survey of Canada map to identify the Canadian Shield and Cordillera. Locate one province or territory where each region appears. Compare an elevation or landform pattern and explain which map shows it.',
     'Use two observations from the map. Name one detail you would need before explaining how the landforms developed.',
     'Geological Survey of Canada · Physiographic Regions of Canada',
     'https://open.canada.ca/data/en/dataset/a3dfbaf4-1b20-4061-aa0a-e7a79953f52d',
     'B1.1 · B1.2'),
    ('basin', 'Follow water out of the Great Lakes',
     'Draw Lake Erie, the Niagara River, Lake Ontario and the St. Lawrence River in the order water travels. Add an arrow from a town on the basin map. Describe how runoff from that place could reach another community.',
     'Follow the drainage boundary and distinguish a possible pathway from evidence that a pollutant took it.',
     'Canada Water Agency · Great Lakes drainage basin map',
     'https://www.canada.ca/en/canada-water-agency/freshwater-ecosystem-initiatives/great-lakes/great-lakes-protection/maps/drainage-basin.html',
     'B1.2 · B2.2'),
    ('climate', 'Compare climate normals at two places',
     'Choose precipitation or temperature in the Agriculture and Agri-Food Canada map. Use the same 1991 to 2020 period for a coastal and an inland location. Describe what differs and propose one explanation you could test.',
     'Record the location, variable, units and period for each reading. Say what other evidence would test your explanation.',
     'Agriculture and Agri-Food Canada · Climate normals interactive maps',
     'https://agriculture.canada.ca/atlas/apps/aef/climatenormals/index_en.html?AGRIAPP=20',
     'B1.4 · B2.1'),
    ('red-river', 'Explain how the Red River Floodway changes the route',
     'Read the account of Winnipeg’s floodway and the spring of 1997. Draw a simple diagram of the river and diversion. Compare the risk to a site inside the city with a site upstream or downstream.',
     'Name the place you are judging. Explain what the diversion changes and what evidence you would need to assess the remaining risk.',
     'Health Canada · Emergency preparedness bulletin, page 31',
     'https://www.canada.ca/content/dam/hc-sc/migration/hc-sc/sr-sr/pubs/hpr-rpms/bull/2009-emergency-urgence-eng.pdf#page=31',
     'B2.2 · B2.3'),
    ('dunes', 'Read how Fiona changed the coast at Ross Lane',
     'Use the Parks Canada aerial map and its description to locate an area of shoreline change. Make a sketch with north and one fixed landmark. Explain how the location of an access path could affect a dune.',
     'Point to one observation that documents the storm’s effect and one observation you would make to test your claim about foot traffic.',
     'Parks Canada · Ross Lane shoreline map',
     'https://parks.canada.ca/pn-np/pe/pei-ipe/securite-safety/ross',
     'B1.2 · B2.2 · B2.3'),
    ('shore', 'Compare dune erosion across three beaches',
     'Find Box 8.5 in the federal climate report. Compare the photographs of Brackley, Cavendish and Greenwich before and after Fiona. Use the corresponding viewpoints to describe one difference among the sites.',
     'Explain what would help you compare the amount of erosion. Consider why moving sand affects a boardwalk differently from an open beach.',
     'Environment and Climate Change Canada · Canada’s Changing Climate Report, Chapter 8',
     'https://www.canada.ca/en/environment-climate-change/services/science-technology/changing-climate-report-2026/cccr-chapter-8-en.html',
     'B1.3 · B2.4'),
)
def render():
    path=HOME+'geography/physical-geography/'
    title='Physical geography field studies'
    intro='Use maps, climate records and photographs to explain how Canadian landscapes change and what those changes mean for people.'
    body=f'<h1>{title}</h1><p>{intro}</p><p>{a(COURSE,"Explore Canada course and workbook")}</p>'
    body+='<nav class="study-links" aria-label="Field studies">'+''.join(a('#'+r[0],r[1]) for r in THINGS)+'</nav>'
    for n,(key,heading,task,check,source,url,expectation) in enumerate(THINGS,1):
        response='physical-'+key
        body+=(f'<section id="{key}" class="study-practice"><h2>{enc(heading)}</h2>'
               f'<p>{a(url,source)}</p><p>{enc(task)}</p>'
               f'<label for="{response}">Record your field study response</label>'
               f'<textarea id="{response}" rows="5" data-physical-response></textarea><p role="status" class="study-meta"></p>'
               f'<details><summary>Check your reasoning</summary><p>{enc(check)}</p></details>'
               f'<p class="study-meta">Ontario CGC1W · {enc(expectation)}</p></section>')
    write('geography/physical-geography/index.html',page(path,title,intro,body,'geography','study-reading'))
if __name__=='__main__':render()
