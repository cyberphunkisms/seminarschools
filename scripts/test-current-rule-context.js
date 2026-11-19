'use strict';
const assert=require('assert'),fs=require('fs');
const {search,renderPack}=require('./build-ai-access-pack');
const {parseSeedWithAddenda}=require('./lib/parse-seed-with-addenda');
const {buildCurrentRuleContext}=require('./lib/current-rule-context');
const entries=parseSeedWithAddenda(fs.readFileSync('polymyth/methodologylist/index.html','utf8'));
const quote='this is how we deal with everyone, we seperate the ironman they contribute from the strawman they were pontificating about.';
const queries=['full charity everyone ironmanning','Apply full charity to Eliade Heidegger and Arendt'];
for(const query of queries){const pack=renderPack(query,search(query,8));assert(pack.markdown.includes(quote));assert(pack.markdown.includes('Apply full charity to everyone.'));for(const e of pack.current_rule_context.owners)assert(pack.markdown.includes(e.body));}
assert.equal(buildCurrentRuleContext('a weather question'),null);
const missing=entries.filter(e=>e.t!=='Ironmanning');assert.throws(()=>buildCurrentRuleContext(queries[0],{entries:missing}),/requires one current owner/);
const duplicate=[...entries,entries.find(e=>e.t==='Ironmanning')];assert.throws(()=>buildCurrentRuleContext(queries[0],{entries:duplicate}),/requires one current owner/);
assert.equal(buildCurrentRuleContext(queries[0]).owners.find(e=>e.title==='Ironmanning').body,entries.find(e=>e.t==='Ironmanning').b);
console.log(JSON.stringify({queries:2,full_current_bodies_verified:true,exact_user_rule_present:true,missing_and_duplicate_rejected:true,unrelated_query_inactive:true,scope:'Current source retrieval only; semantic application and external host invocation untested.'}));
