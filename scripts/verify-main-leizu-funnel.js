'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const main = read('about/index.html');
const netlify = read('netlify.toml');
const tree = read('polymyth/sitemap/index.html');
const graph = read('polymyth/sitemap/graph/index.html');
const receipt = read('netlify/functions/leizu-form-events.mjs');
assert.ok((main.match(/href="\/leizu\/intake\/\?source=portfolio"/g) || []).length >= 2);
assert.doesNotMatch(main, /leizu-application|apply-form|apply-portfolio|\/apply\/success\//);
assert.match(main, /first session is offered at half price/i);
assert.match(receipt, /purpose === 'portfolio'/);
assert.match(receipt, /purpose === 'mulberry'/);
assert.match(receipt, /formName !== 'leizu-intake'/);
assert.equal(fs.existsSync(path.join(root, 'main', 'index.before-leizu-funnel.html')), false);
assert.match(netlify, /from = "\/apply\/success\/"[\s\S]*?to = "\/leizu\/intake\/\?source=portfolio"/);
assert.ok(tree.includes('/leizu/intake/?source=portfolio'));
assert.ok(graph.includes('/leizu/intake/?source=portfolio') && !graph.includes('"/apply/success/"'));

const product = {label:'Fictional test plan', purpose:'question',paymentLink:'https://checkout.example.invalid/plan?fixed=kept'};
const caseId = 'leizu_synthetic_case_01';
const locales = [
  ['', 'en', 'en', 'Your portfolio intake is in.', 'Your Mulberry Fund application is in.', 'Your intake is in.', 'Your message is in.'],
  ['fr/', 'fr', 'fr', 'Votre formulaire de présentation de portfolio a été reçu.', 'Votre demande au Fonds Mulberry a été reçue.', 'Votre formulaire a été reçu.', 'Votre message a été reçu.'],
  ['zh-hant/', 'zh', 'zh-Hant', '已收到您的作品集表單。', '已收到您的 Mulberry 助學基金申請。', '已收到您的表單。', '已收到您的訊息。'],
  ['zh-hans/', 'zhs', 'zh-Hans', '已收到您的作品集表单。', '已收到您的 Mulberry 助学基金申请。', '已收到您的表单。', '已收到您的消息。'],
  ['fa/', 'fa', 'fa', 'فرم نمونه‌کار شما دریافت شد.', 'درخواست شما برای صندوق مالبری دریافت شد.', 'فرم شما دریافت شد.', 'پیام شما دریافت شد.'],
];
function run(rel, search) {
  const html = read(rel);
  const script = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('function showThanks(product)'));
  assert.ok(script, rel);
  function node() {
    const classes=new Set();
    const handlers={};
    return {value:'',textContent:'',style:{},dataset:{},hidden:false,children:[],handlers,
      options:[], appendChild(n){this.children.push(n);},
      replaceChildren(){this.children=[];},
      setAttribute(n,v){this[n]=v;},removeAttribute(n){delete this[n];},
      addEventListener(n,f){handlers[n]=f;},
      focus(){},reportValidity(){return true;},requestSubmit(){this.testNativeRequested=true;},
      classList:{add:n=>classes.add(n),remove:n=>classes.delete(n),contains:n=>classes.has(n),toggle(n){if(classes.delete(n))return false;classes.add(n);return true;}}};
  }
  const ids = new Map();
  const id=k=>{if(!ids.has(k))ids.set(k,node());return ids.get(k);};
  const form = id('intake-form');
  const p = node(); p.options = ['question','portfolio','mulberry'].map(value=>({value,disabled:false}));
  const email = node();
  const subjects = node();
  form.querySelector = q=>q.includes('purpose')?p:q.includes('email')?email:subjects;
  form.querySelectorAll = ()=>[];
  const headings = new Map([['.masthead-en',node()],['.masthead-sub',node()]]);
  const document = {getElementById:id,querySelector:q=>headings.get(q)||null,querySelectorAll:()=>[],createElement:node};
  const storage = new Map();
  const window = {location:{search},LEIZU_PAYMENT_CONFIG:{getProduct:k=>k==='fixture-tier'?product:null},scrollTo(){},setTimeout:fn=>fn()};
  vm.runInNewContext(script,{document,window,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},URL,URLSearchParams,fetch(){assert.fail('No network is allowed in this test');}}, {filename:rel,timeout:1000});
  return {id, p, form, headings};
}
let cases=0;
for(const [prefix, locale, docLang, portfolio, scholarship, paid, inquiry] of locales){
  const rel = 'leizu/' + prefix + 'intake/index.html';
  const extra=prefix?'&lang=en':'';
  assert(require('./lib/exact-reviewed-html-mirror.cjs').exactReviewedHtmlMirror(path.resolve(__dirname,'..'),rel),rel+' source/public reviewed-render mismatch');
  for (const [src, key, title] of [['portfolio','fixture-tier',portfolio],['mulberry','fixture-tier',scholarship],['','fixture-tier',paid],['contact','',inquiry]]) {
    const r=run(rel,'?sent=1&source='+src+'&tier='+key+'&intake_id='+caseId+extra);
    const {id,p}=r;
    assert.equal(id('thanks-title').textContent,title,rel+' '+src);
    assert.equal(id('language').value,locale);
    assert.ok(id('thanks').classList.contains('show'));
    if(src==='portfolio'||src==='mulberry'){
      assert.equal(p.value,src);
      assert.equal(id('selected-tier').value,'');
      assert.equal(id('enrol-bubble').hidden,true);
      assert.equal(id('payment-step').hidden,true);
      assert.equal(id('stripe-link').href,undefined);
      assert.equal(id('offer-note').hidden,false);
      if(src==='mulberry') assert.ok(p.options.every(o=>o.disabled===(o.value!=='mulberry')));
      if(prefix) {
        assert.equal(id('plan-picker-copy').lang,docLang);
        assert.doesNotMatch(id('plan-picker-copy').textContent,/No payment is needed|before the portfolio rate/);
        if(src==='portfolio') assert.equal(r.headings.get('.masthead-en').lang,docLang);
      }
    } else if (key) {
      assert.equal(id('payment-step').hidden,false);
      const u=new URL(id('stripe-link').href);
      assert.equal(u.origin,'https://checkout.example.invalid');
      assert.equal(u.searchParams.get('client_reference_id'),caseId);
      assert.equal(u.searchParams.get('fixed'),'kept');
    } else {
      assert.equal(id('payment-step').hidden,true);
      assert.equal(id('stripe-link').href,undefined);
    }
    cases++;
  }
  const r=run(rel,'?source=portfolio&intake_id='+caseId+extra);
  if(prefix) {
    r.id('native-submit').handlers.click();
    assert.ok(r.form.testNativeRequested);
    const u=new URL(r.form.action,'https://example.invalid');
    assert.equal(u.pathname,'/leizu/'+prefix+'intake/');
    assert.equal(u.searchParams.get('source'),'portfolio');
    assert.equal(u.searchParams.get('lang'),locale);
    assert.equal(u.searchParams.get('sent'),'1');
    cases++;
  }
}
// Regression: the editable generator cannot silently replace the recovered
// reviewed locale scripts or the explicit-language navigation behavior.
const continuity = require('../release/extensions/leizu-continuity/publish.cjs');
const reviewed = require('../release/extensions/leizu-continuity/reviewed.json');
assert.equal(continuity.source(root, true),0);
const intakeController=s=>[...s.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('function showThanks(product)'))[1];
const rebuiltEnglish=intakeController(read('leizu/intake/index.html'));
let controls=0;
for(const [rel,row] of Object.entries(reviewed.routes)){
 const html=read(rel);
 assert.equal(continuity.transformScript(html,row),html);
 assert.throws(()=>continuity.transformScript(html.replace('function showThanks(product){','function showThanks(product){ throw Error("unreviewed mutation");'),row),/Unknown intake controller/);
 controls+=2;
 if(row.rebuilt_english){
  const rebuilt=html.replace(intakeController(html),()=>rebuiltEnglish);
  assert.equal(continuity.transformScript(rebuilt,row),html);
  controls++;
 }
}
const languageScript=read('leizu/language-state.js');
assert.equal(continuity.langScript(languageScript),languageScript);
assert.throws(()=>continuity.langScript(languageScript+'\n// unreviewed mutation'),/Unknown language controller/);
assert.equal(languageScript,read('public/leizu/language-state.js'));
controls+=2;
console.log('Main to Leizu portfolio funnel passed: '+cases+' offline route and receipt cases, '+controls+' exact continuity controls, no submissions.');
