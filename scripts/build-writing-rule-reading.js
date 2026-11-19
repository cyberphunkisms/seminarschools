'use strict';
const fs=require('fs'),path=require('path');
const {buildWritingContext,renderWritingContext}=require('./lib/writing-rule-context');
const root=path.resolve(__dirname,'..'),context=buildWritingContext({root});
const text=['ML* WRITING RULES','', 'Generated from the current canonical Methodologylist writing owner and its scoped source registry. Edit the owning canonical entries, then regenerate this reading.','',renderWritingContext(context),''].join('\n');
fs.writeFileSync(path.join(root,'polymyth/methodologylist-writing.txt'),text);
fs.writeFileSync(path.join(root,'polymyth/methodologylist-writing.json'),JSON.stringify(context,null,2)+'\n');
const p=path.join(root,'polymyth/methodologylist/index.html');let html=fs.readFileSync(p,'utf8');
const block='<!-- BEGIN CURRENT WRITING READING --><p><a href="/polymyth/methodologylist-writing.txt" style="color:var(--acc,#d69a49)">Complete writing rules</a> <span>Current general rules and scoped source readings for AI use.</span></p><!-- END CURRENT WRITING READING -->';
const marker=/<!-- BEGIN CURRENT WRITING READING -->[\s\S]*?<!-- END CURRENT WRITING READING -->/;
if(marker.test(html))html=html.replace(marker,block);else{const i=html.indexOf('<main');if(i>=0){const j=html.indexOf('>',i);html=html.slice(0,j+1)+'\n'+block+html.slice(j+1);}else{const i=html.indexOf('<body'),j=html.indexOf('>',i);html=html.slice(0,j+1)+'\n'+block+html.slice(j+1);}}
fs.writeFileSync(p,html);
const l=path.join(root,'llms.txt');
if(fs.existsSync(l)){
 let s=fs.readFileSync(l,'utf8');
 const plain='## Complete ML* writing sources\n\nWhen the user asks to follow ML*, load the complete current writing owner and its scoped writing sources before composing.\nhttps://seminarschools.com/polymyth/methodologylist-writing.txt\nhttps://seminarschools.com/polymyth/methodologylist-writing.json\n\nGeneral rules apply to authored ML*-active responses. Conditional article, Diary, long-form and BB narration sources keep their stated scopes.\n';
 const block='<!-- BEGIN CURRENT ML WRITING SOURCES -->\n'+plain+'<!-- END CURRENT ML WRITING SOURCES -->\n';
 const marker=/<!-- BEGIN CURRENT ML WRITING SOURCES -->[\s\S]*?<!-- END CURRENT ML WRITING SOURCES -->\n?/;
 if(marker.test(s))s=s.replace(marker,block);
 else if(s.endsWith(plain))s=s.slice(0,-plain.length)+block;
 else s=s.trimEnd()+'\n\n'+block;
 fs.writeFileSync(l,s);
}
console.log(JSON.stringify({writing_reading_generated:true,current_complete_sources:context.current_sources.length,earlier_provenance_routes:context.provenance_sources.length}));
