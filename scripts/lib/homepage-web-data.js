'use strict';

// Navigation structure. Project titles, summaries, routes and status remain owned
// by the project catalogue rather than a second homepage project registry.
const spectrum = ['#8a4a32', '#c47a2e', '#a09030', '#3d8a5a', '#4070a8', '#6850a0', '#9050a0'];
const prototypeIds = new Set(['ohm-dome', 'sabachtan-seminar']);
const statusExceptions = new Set(['medusa-research', 'why-medusa-cannot-be-reclaimed', 'gorgons-first-subject']);

function buildHomeWeb(catalogue, teachingGroups) {
  const nodes = [{id: 'home', label: 'Seminar Schools', kind: 'Project tree', children: []}];
  const byId = new Map(nodes.map(node => [node.id, node]));
  const parents = new Map();
  const add = node => {
    if (byId.has(node.id)) throw new Error(`Duplicate homepage web node: ${node.id}`);
    node.children = [];
    nodes.push(node);byId.set(node.id, node);
    return node;
  };
  const place = (parentId, ids) => {
    const parent = byId.get(parentId);
    if (!parent) throw new Error(`Unknown homepage parent: ${parentId}`);
    for (const id of ids) {
      if (!byId.has(id) || id === 'home' || id === parentId) throw new Error(`Invalid homepage child: ${id}`);
      const old = parents.get(id);
      if (old) byId.get(old).children = byId.get(old).children.filter(child => child !== id);
      parent.children.push(id);parents.set(id, parentId);
    }
  };
  const group = (id, label, description, parent, children, href) => {
    add({id, label, description, kind: 'Category', href});
    place(parent, [id]);place(id, children);
  };
  for (const [index, section] of catalogue.entries()) {
    const id = 'section-' + section.id;
    add({id, label: section.title, description: section.description, href: section.page, kind: 'Category', color: spectrum[index]});
    place('home', [id]);
    for (const entry of section.entries) {
      add({id: entry.id, label: entry.title, description: entry.summary, href: entry.page, kind: entry.typeLabel,
        catalogueId: entry.id, section: section.id, prototype: prototypeIds.has(entry.id),
        access: entry.access,
        comingSoon: entry.status === 'in-development' && !statusExceptions.has(entry.id)});
      place(id, [entry.id]);
    }
  }
  for (const section of catalogue) {
    for (const entry of section.entries) if (entry.parentId) place(entry.parentId, [entry.id]);
  }
  for (const [id, label, ids] of teachingGroups) {
    if (id === 'teacher-planning') continue;
    group('group-' + id, label, 'Choose a resource or course from this teaching area.', 'section-teaching', ids,
      '/projects/teaching/#' + id);
  }
  group('group-classroom-games', 'Classroom games', 'Word games, creative battles and activities for younger players.', 'section-games',
    ['denote', 'monster-battle', 'kingdom-builders', 'word-tennis', 'word-flooding', 'paraphrase-battle', 'value-auction'], '/games/');
  const extra = [
    {id:'bb-first-letters',label:'First Letters',description:'Make a Bookworm character through letters, drawings and replies.',href:'/bbinvite/',kind:'Character creation'},
    {id:'bb-character-workshop',label:'Character workshop',description:'Create, edit and print a Bookworm character card.',href:'/bookwormcard/',kind:'Character creation'},
    {id:'bb-make-belief',label:'Bookworm Burrows Make Belief',description:'Choose a setting and tell a story together. Children describe what their characters try, and a human guide describes what happens.',href:'/games/bbmb/',kind:'Game'},
    {id:'bb-campaigns',label:'Campaigns',description:'Choose a prepared adventure for Bookworm Burrows.',href:'/campaigns/',kind:'Category'},
    {id:'bb-thank-you-maam',label:'Thank You, Ma’am',description:'A Bookworm Burrows campaign built around Langston Hughes’s story.',href:'/campaigns/thank-you-mam/',kind:'Campaign'},
    {id:'bbmb-plane-crash',label:'Plane crash on an island',description:'A Make Belief scenario in which the characters explore and survive after a plane crash.',href:'/games/bbmb/scenarios/plane-crash-island/',kind:'Scenario'},
  ];
  extra.forEach(add);
  place('bookworm-burrows', ['bb-first-letters', 'bb-character-workshop', 'bb-make-belief', 'bb-campaigns']);
  place('bb-campaigns', ['studio-qibla', 'bb-thank-you-maam']);
  place('bb-make-belief', ['bbmb-plane-crash']);
  place('dominus-mundi', ['scramble-for-africa']);
  place('the-agora', ['sabachtan-seminar']);
  place('polymorphousmythology', ['methodologylist','polymyth-concordance','mephistodata-method','polymyth-coherence','integrated-methodological-synthesis','synopsis']);
  place('methodologylist', ['gorgonification','degorgonification','idiomary','polycognate','sabachtan-gnosticism','rainbowsol','contentinternet']);
  place('polymyth-coherence', ['coherence-development']);
  group('group-source-directories', 'Libraries and directories', 'Find source collections and the directories that describe them.', 'section-research',
    ['polymyth-commons','polymythlib'], '/polymythcommons/');
  group('group-investigations', 'Research projects', 'Explore individual investigations, cases, atlases and research notes.', 'section-research',
    ['research-reading-guide','jesus-research','medusa-research','language-and-comparison','human-bottlenecks','historical-research','polymyth-in-the-wild','film-and-case-research','nutrition','critical-research-archives','research-in-development'], '/projects/research/');
  if (byId.has('upcoming-book')) {
    place('public-reading', ['devils-notebook', 'devils-diary', 'florilegium', 'marginalia']);
    group('group-book-projects', 'Books and manuscripts in development', byId.get('carrying-over-the-burdens-of-trace').label + ' and ' + byId.get('upcoming-book').label, 'section-books',
      ['carrying-over-the-burdens-of-trace', 'upcoming-book'], '/projects/books/#books-in-development');
  } else {
    // Preserve the byte-verified R105 predecessor during release restoration.
    place('public-reading', ['devils-notebook','carrying-over-the-burdens-of-trace','devils-diary','florilegium','marginalia']);
    group('group-book-projects', 'Books in development', 'Explore the book projects and their companion studies.', 'section-books',
      ['philosophers-stone','stone-studies','why-medusa-cannot-be-reclaimed','knowledge-without-conditions','hivemindidioms-book','diploma-mill-book','jesters-clowns-comedians','towers','canons','worms-snakes-dragons','rainbows'], '/projects/books/#books-in-development');
    place('philosophers-stone', ['stone-studies']);
    group('group-essays-development', 'Essays and other writing in development', 'Explore ongoing essays and other writing projects.', 'section-books',
      ['gorgons-first-subject','be-kind-while-we-exploit-you','struggle-to-control-ai','canada-wildfire-crisis','carried-across-spoken-forth','writing-in-development'], '/projects/books/#books-in-development');
  }
  const seen = new Set();
  function visit(id, inheritedColor) {
    if (seen.has(id)) throw new Error(`Homepage hierarchy repeats or cycles at ${id}`);
    seen.add(id);
    const node = byId.get(id);
    node.color = node.color || inheritedColor || '#a84858';
    node.children.forEach(child => visit(child, node.color));
  }
  visit('home');
  if (seen.size !== nodes.length) throw new Error('Homepage hierarchy contains unreachable items');
  const related = [
    ['polymyth-commons','polymythlib'],['polymyth-commons','teacher-resources'],['polymyth-commons','polymythcal'],
    ['the-agora','sabachtan-seminar'],['polymorphousmythology','aa'],['leizu-academy','teacher-resources'],
    ['bookworm-burrows','teacher-resources'],['florilegium','marginalia'],
  ];
  return {schema:'seminar-schools-home-web-v3',root:'home',about:'section-about',
    catalogueEntries:catalogue.reduce((n,s)=>n+s.entries.length,0),nodes,related};
}

module.exports = {buildHomeWeb};
