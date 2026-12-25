const fs=require('fs'),crypto=require('crypto'),path=require('path'),assert=require('assert/strict');
const root=path.resolve(process.argv[2]);require(path.join(root,'works.js'));require(path.join(root,'additional-works.js'));
const w=new Map([...AP_ART_HISTORY.works,...AP_ART_HISTORY_EXPANSION.works].map(w=>[w.id,w]));
const ledger=JSON.parse(fs.readFileSync(path.join(__dirname,'view-identity.json'),'utf8'));
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
let count=0;
for(const row of ledger.records){const work=w.get(row.work);assert(work,'lost artwork '+row.work);for(const [n,expected] of row.views.entries()){assert(work.views[n],'lost view '+row.work+':'+(n+1));assert.equal(sha(work.views[n].url),expected.sourceURLSHA256,'image identity changed at existing view '+row.work+':'+(n+1));count++}}
console.log('Preserved',count,'image ordinal identities across',ledger.records.length,'multi-view artworks; catalogue',w.size);
