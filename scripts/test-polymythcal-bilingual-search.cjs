'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../js/polymythcal-discovery-core.js');
const tests=[];const check=(x,l)=>{assert(x,l);tests.push(l)},eq=(a,b,l)=>{assert.deepEqual(a,b,l);tests.push(l)};
const opt={bilingual:true,matchLabels:{translated:'translated term'}};
const record=(title,description='',extra={})=>({title,description,...extra});
const match=(e,q,extra={})=>C.searchMatch(e,q,{...opt,...extra});
const poetry=record('River of Words Poetry and Art Contest');
eq(C.searchMatch(poetry,'poésie').matched,false,'traditional literal API remains unchanged when not enabled');
let m=match(poetry,'poésie');check(m.matched&&m.reason.translated===true&&m.reason.kind==='translated term','French general poetry term finds actual English title with transparent reason');
eq(m.reason.source,'River of Words Poetry and Art Contest','actual original title preserved');
check(match(record('Concours de poésie'),'poetry').reason.translated,'English query finds French original phrase');
eq(match(poetry,'poetry').reason.translated,undefined,'literal match is not mislabeled translated');
eq(match(poetry,'titre:poésie').matched,false,'explicit title search remains literal');
eq(match(poetry,'"poésie"').matched,false,'quoted term remains literal');
eq(match(record('Art','English poetry text'),'description:poésie').matched,false,'explicit description remains literal');
eq(match(record('Poetry'), 'poésie art').matched,false,'translation does not bypass AND');
check(match(poetry,'poésie art').matched&&match(poetry,'poésie art').reason.translated,'AND with one real translated term exposes translated reason');
eq(match(record('Poetryish title'),'poésie').matched,false,'translation does not expand arbitrary prefixes');
eq(match(record('No such theme','',{organizer:'Poetry Foundation'}),'poésie').matched,false,'no translation of organizer names');
eq(match(record('No theme','',{speaker_or_director:'Poet of Poetry'}),'poésie').matched,false,'no translation of personal names');
eq(match(record('No theme','',{city:'Poetry'}),'poésie').matched,false,'no translation of place names');
eq(match(record('Moon','',{search:{aliases:['Poetry']}}),'poésie').matched,false,'no translated invented identity aliases');
const sub=record('Open contest','',{submission:{genres:['poetry'],prompt_status:'themed',prompt:'Write poetry about water'}});
check(match(sub,'genre:poésie').matched&&match(sub,'genre:poésie').reason.translated,'controlled genre translation');
eq(match(sub,'consigne:poésie').matched,false,'prompt text remains literal');
eq(match(sub,'poésie',{scope:'prompt'}).matched,false,'prompt-only mode remains literal');
check(match(sub,'consigne:poetry').matched,'existing exact verified brief still works');
check(match(record('Two poems'),'poème').matched,'translated ordinary plural allowed');
check(match(record('One poem'),'poèmes').matched,'translated ordinary singular allowed');
check(match(record('A photography event'),'photographie').reason.translated,'photography translation');
check(match(record('La philosophie'),'philosophy').reason.translated,'philosophy translation');
check(match(record('Theatre'),'théâtre').matched&&!match(record('Theatre'),'théâtre').reason.translated,'Unicode normalization handles identical words directly');
eq(match(record('Marshall lecture'),'Mars').matched,false,'short-prefix guard preserved');
eq(match(record('Photography exhibition'),'poésie').matched,false,'unrelated concept refused');
const collision=record('No title','',{search:{topics:['History','history','Poetry work']}});
const built=C.buildSearchFields(collision),collisionInput={...collision,search:built.search,_searchDisplay:built.display};
m=match(collisionInput,'poésie');check(m.matched&&m.reason.translated,'normalized duplicates still find translated concept');
eq(m.reason.source,'Poetry work','attribution follows the matching source rather than normalized index');
eq(match(collisionInput,'poetry').reason.source,'Poetry work','literal reason also corrected after duplicate normalization');
const literal=record('Poetry','Poésie');m=match(literal,'poésie');eq(m.reason.translated,undefined,'actual French literal wins over English translated title');
check(match(poetry,'poetry').score>match(poetry,'poésie').score,'literal outranks translated equivalent');
check(match(poetry,'poésie').score>match(record('A contest','Welcomes poetry'),'poésie').score,'translated title ranks ahead of translated description without outranking literal');
// Preserve reviewed standalone grade matching and calendar clock precision.
const gradeClock={title:'Contest for Grade 4 writers',description:'Deadline 11 p.m.'};
check(match(gradeClock,'Grade 4').matched,'grade phrase matches the actual learner grade');
eq(match(gradeClock,'Grade 11').matched,false,'a closing clock is not a grade');
check(match(record('Test','Grades 9–12 students'),'Grade 11').matched,'grade interval includes grade 11');
const labelOnly={title:'Unrelated',aliases_from_taxonomy:true,facets:{kind:['apply']}};
const expanded=C.expandTaxonomyAliases(labelOnly,{axes:{kind:{values:{apply:{en:'Apply',fr:'Postuler'}}}}});
check(expanded.search.aliases.includes('apply')&&expanded.search.aliases.includes('postuler'),'taxonomy aliases expand in both languages without inventing content');
check(C.temporalClock('2027-01-02T10:11:12-05:00',{timezone:'America/Toronto'},'en-CA').text.includes('12'),'exact seconds retained');
const root=path.resolve(__dirname,'..'),oldPath=process.env.OMO_OLD_CORE||process.env.PMD_PREVIOUS_CORE;
const OLD=oldPath?require(path.resolve(oldPath)):null;const report=[];
for(const [kind,key] of [['browse','events'],['watchlist','items']]){
 const rows=JSON.parse(fs.readFileSync(path.join(root,'polymythseminars',kind+'.json')))[key];
 const prepared=rows.map(e=>{let b=C.buildSearchFields(e);return {...e,search:b.search,_searchDisplay:b.display}});
 const ids=rs=>rs.map(x=>x.id);
 for(const q of ['poésie','poetry','poème','poem','photographie','photography','astronomie','astronomy','astrologie','astrology','philosophie','philosophy','littérature','literature','mythologie','mythology','traduction','translation','musique','music','théâtre','theatre','archéologie','archaeology','titre:poésie','"poésie"','consigne:poésie','genre:poésie','Mars','Marshall','January','Toronto','poésie art']){
  const baseline=prepared.filter(e=>(OLD||C).searchMatch(e,q).matched),next=prepared.filter(e=>C.searchMatch(e,q,opt).matched);
  const nextSet=new Set(ids(next));check(baseline.every(e=>nextSet.has(e.id)),kind+' '+q+' preserves all original matches');
  if(q.startsWith('titre:')||q.startsWith('consigne:')||q.startsWith('"')||['Mars','Marshall','January','Toronto'].includes(q))eq(ids(next),ids(baseline),kind+' '+q+' literal or unrelated search exact');
  for(const e of baseline){const old=(OLD||C).searchMatch(e,q),now=C.searchMatch(e,q,opt);eq(now.score,old.score,kind+' original matched score preserved '+q+' '+e.id);if(old.reason?.source!==now.reason?.source)check(Boolean(now.reason?.source),kind+' corrected attribution nonempty');}
  report.push({kind,q,baseline:baseline.length,after:next.length,added:ids(next).filter(id=>!new Set(ids(baseline)).has(id))});
 }
}
console.log(JSON.stringify({assertions:tests.length,controls:tests.slice(0,30),report},null,2));
