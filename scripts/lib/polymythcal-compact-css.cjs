'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),postcss=require('postcss'),selectors=require('postcss-selector-parser'),CleanCSS=require('clean-css');
for(const [name,version] of [['postcss','8.5.6'],['postcss-selector-parser','7.1.0'],['clean-css','5.3.3']])if(require(name+'/package.json').version!==version)throw Error('Unexpected calendar CSS compiler dependency: '+name);
const mapping=JSON.parse(fs.readFileSync(path.join(__dirname,'polymythcal-css-aliases.json'),'utf8'));
const aliases=new Map(mapping.classes),reverse=new Map(mapping.classes.map(([a,b])=>[b,a])),varAlias=new Map(mapping.vars),varReverse=new Map(mapping.vars.map(([a,b])=>[b,a])),dead=new Set(mapping.dead);
function clean(s){const m=new CleanCSS({level:1,rebase:false,format:false}).minify(s);if(m.errors.length)throw Error(m.errors.join('; '));return m.styles;}
function compileCss(source){
 const root=postcss.parse(source),removed=[];
 root.walkRules(rule=>{
  if(rule.parent.name==='keyframes')return;
  const ast=selectors().astSync(rule.selector),kept=[];
  for(const branch of ast.nodes){let remove=false;branch.walkClasses(c=>{if(c.parent.type==='selector'&&c.parent.parent===ast&&dead.has(c.value))remove=true});if(remove)removed.push(branch.toString());else kept.push(branch.toString());}
  if(!kept.length)rule.remove();else rule.selector=kept.join(',');
 });
 const pruned=root.clone();
 root.walkRules(rule=>{if(rule.parent.name==='keyframes')return;rule.selector=selectors(a=>a.walkClasses(c=>{if(aliases.has(c.value))c.value=aliases.get(c.value)})).processSync(rule.selector);});
 const defined=new Set();
 root.walkDecls(d=>{if(d.prop.startsWith('--pd')&&!d.prop.startsWith('--pmd-'))throw Error('Alias variable collides: '+d.prop);if(d.prop.startsWith('--pmd-')&&d.parent.selector&&!d.parent.selector.startsWith(':root'))throw Error('Non-root calendar property override');
  if(d.prop.startsWith('--'))return;if(varAlias.has(d.value)){const v=d.value;defined.add(v);d.value='var('+varAlias.get(v)+')';}
 });
 const aliasRule=postcss.rule({selector:':root'});
 for(const [v,k] of varAlias)if(defined.has(v))aliasRule.append(postcss.decl({prop:k,value:v}));
 root.append(aliasRule);
 const compact=clean(root.toString())+'\n';
 if(Buffer.byteLength(compact)>26000)throw Error('Compact calendar stylesheet exceeds original 26 KB raw limit');
 // Compare original (minus unreachable top-level selectors) to the actual emitted CSS after inverse aliasing.
 const inverse=postcss.parse(compact);
 inverse.walkRules(rule=>{if(rule.parent.name==='keyframes')return;rule.selector=selectors(a=>a.walkClasses(c=>{if(reverse.has(c.value))c.value=reverse.get(c.value)})).processSync(rule.selector)});
 inverse.walkDecls(d=>{if(varReverse.has(d.prop)){d.remove();return;}const m=/^var\((--pd[0-9a-z]+)\)$/.exec(d.value);if(m&&varReverse.has(m[1]))d.value=varReverse.get(m[1]);});
 inverse.walkRules(rule=>{if(!rule.nodes.length)rule.remove();});
 assert.equal(clean(inverse.toString()),clean(pruned.toString()),'Compact CSS cannot reconstruct exact retained selectors/declarations/order');
 return {compact,removed,pruned:clean(pruned.toString())};
}
function addTokens(value){
 const set=new Set(value.split(/\s+/));
 for(const token of set)if(reverse.has(token)&&!set.has(reverse.get(token)))throw Error('CSS alias collision '+token);
 return value.replace(/(^|\s)(pmd-[a-z0-9-]+)(?=\s|$|\$\{)/g,(m,a,b)=>aliases.has(b)&&!set.has(aliases.get(b))?a+b+' '+aliases.get(b):m);
}
function aliasMarkup(source){return source.replace(/\bclass="([^"]*)"/g,(_,v)=>'class="'+addTokens(v)+'"').replace(/\bclass='([^']*)'/g,(_,v)=>"class='"+addTokens(v)+"'");}
function aliasApp(source){
 let result=aliasMarkup(source);
 for(const k of ['pmd-preview-dialog','pmd-outside','pmd-today','pmd-purpose-list','pmd-brief-copy','pmd-card-description']){
  const orig="'"+k+"'";
  if(result.split(orig).length!==2)throw Error('Dynamic calendar class source changed: '+k);
  if(aliases.has(k))result=result.replace(orig,"'"+k+" "+aliases.get(k)+"'");
 }
 return result;
}
function assertDeadUnreferenced(sources){
 for(const [label,src] of sources)for(const k of dead)if(new RegExp('(^|[^a-zA-Z0-9_-])'+k+'([^a-zA-Z0-9_-]|$)').test(src))throw Error('Formerly unused calendar class now referenced: '+k+' in '+label);
}
function assertSharedSafe(sources){
 for(const [label,src] of sources){
  if(/--pmd-[a-z-]+\s*:/.test(src)||/--pd[0-9a-z]+\s*:/.test(src))throw Error('Calendar property scope changed in '+label);
  for(const alias of reverse.keys())if(new RegExp('(^|[^a-zA-Z0-9_-])'+alias+'([^a-zA-Z0-9_-]|$)').test(src))throw Error('Calendar class alias collision in '+label+': '+alias);
  const tags=src.match(/class=["'][^"']+["']|className\s*=\s*["'][^"']+["']/g)||[];
  for(const tag of tags)for(const k of aliases.keys())if(new RegExp('(^|[^a-zA-Z0-9_-])'+k+'([^a-zA-Z0-9_-]|$)').test(tag))throw Error('Shared asset creates mapped calendar class outside compiler: '+label+' '+k);
 }
}
// Test actual compiled HTML by class token and its exact CSS alias, never
// by an obsolete single-class attribute string or a substring of a class.
function hasAliasedClass(html,tag,original){
 if(!/^[a-z][a-z0-9-]*$/.test(tag)||!aliases.has(original))throw Error('Unknown mapped class '+original);
 const alias=aliases.get(original);
 const re=new RegExp('<'+tag+'\\b[^>]*\\bclass=["\']([^"\']*)["\'][^>]*>','gi');
 return [...html.matchAll(re)].some(m=>{const tokens=new Set(m[1].split(/\s+/));return tokens.has(original)&&tokens.has(alias)});
}
module.exports={compileCss,aliasMarkup,aliasApp,assertDeadUnreferenced,assertSharedSafe,aliases,reverse,hasAliasedClass};
