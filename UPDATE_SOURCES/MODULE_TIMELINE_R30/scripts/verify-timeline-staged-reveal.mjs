import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const here = new URL('../private-modules/timeline/', import.meta.url);
const atlasScope = {window:{}};
vm.runInNewContext(fs.readFileSync(new URL('atlas-data.js', here), 'utf8'), atlasScope);
const {entries,subjects}=atlasScope.window.MODULE_ATLAS;
const byId=new Map(entries.map(x=>[x.id,x]));
class Node {
  constructor(tag, text) { this.tag=tag; this.text=text??''; this.children=[]; this.style={setProperty(){}}; }
  append(...nodes) { this.children.push(...nodes); }
  prepend(...nodes) { this.children.unshift(...nodes); }
  replaceChildren(...nodes) { this.children=nodes; }
  setAttribute() {}
}
const node=(tag,text)=>new Node(tag,text);
const flatten=(node,open=false)=>[node.text,...(node.tag==='details'&&!open ? node.children.slice(0,1) : node.children).map(n=>flatten(n,open))].join(' ');
const dom={'source-title':node('h1'), 'source-list':node('div')};
const js=fs.readFileSync(process.argv[2]??new URL('timeline.js',here),'utf8');
const functions=js.slice(js.indexOf('  function sourceDialog('),js.indexOf('  function renderTimeline('));
const context={byId,subjects,kinds:new Proxy({},{get:(_,k)=>k}),readiness:{ready:'ready'},$:(id)=>dom[id],
  element:node,anchor:(text)=>node('a',text),button:(text)=>node('button',text),labelDate:(d)=>String(d?.start??'undated'),
  publishHref:(e)=>e.route,dialog:{showModal(){}}};
const {sourceDialog,timelineCard}=vm.runInNewContext(functions+';({sourceDialog,timelineCard})',context);
let anchors=0;
for (const e of entries.filter(x=>x.stagedSources)) {
  sourceDialog(e.id);
  for (const a of e.anchors) {
    assert.ok(!flatten(timelineCard({entry:e,date:a})).includes(a.label), `card leaks: ${e.title} ${a.label}`);
    assert.ok(!flatten(dom['source-list']).includes(a.label), `closed source dialog leaks: ${e.title} ${a.label}`);
    assert.ok(flatten(dom['source-list'],true).includes(a.label), `opened source loses: ${e.title} ${a.label}`);
    anchors++;
  }
}
assert.ok(anchors>0);
const ran=entries.find(x=>x.route==='/modules/english/ran');
assert.ok(ran&&!ran.stagedSources&&ran.anchors.length>0);
assert.ok(flatten(timelineCard({entry:ran,date:ran.anchors[0]})).includes(ran.anchors[0].label));
assert.ok(entries.some(x=>x.route==='/modules/esl/denote'));
console.log(`Verified deferred context for ${anchors} timeline anchors; Ran and Denote retained.`);
