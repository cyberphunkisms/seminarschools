'use strict';
// Structural support for char-006. No image creation, pixel classifier,
// acceptance authority or campaign mutation is implemented here.
const crypto=require('node:crypto');
const fs=require('node:fs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const text=x=>typeof x==='string' && x.trim().length>0;
function need(ok,code){if(!ok){const e=new Error(code);e.code=code;throw e;}}
// Scope refusals to the redraw, not to a retained detail or a different request.
function declinesContextualRedraw(query){
  const redo=String.raw`(?:do\s+(?:it|that)\s+again|(?:redo|redraw)\s+(?:it|that|this|them|(?:the\s+)?(?:picture|image)))`;
  const target=new RegExp(String.raw`\b${redo}\b`);
  const negative=new RegExp(String.raw`\b(?:(?:do\s+not|don’t|don't|dont|never|should\s+not|shouldn’t|shouldn't|shouldnt|must\s+not|mustn’t|mustn't)\s+(?:please\s+)?|(?:do\s+not|don’t|don't|dont)\s+(?:think|want)\b[^.!?;,:]*?\s+|disagree\s+(?:with\s+(?:the\s+)?(?:claim|idea|suggestion)\s+)?(?:that\s+)?[^.!?;,:]*?\s+|(?:rather|better)\s+not\s+|not\s+(?:to\s+)?)${redo}\b`);
  const contrast=query.split(/\b(?:but|however|instead)\b/);
  let declined=false;
  for(const segment of contrast){
    const clauses=segment.split(/[.!?;\n]+/);
    if(clauses.some(clause=>negative.test(clause))){declined=true;continue;}
    // An explicit instruction after a contrast can reverse an earlier refusal.
    // Mere mention, speculation or a question cannot.
    const explicit=new RegExp(String.raw`(?:^|[,:])\s*(?:(?:ok(?:ay)?|yes|please|now|actually)\s*[,]?\s*)*${redo}\s*[.!]*\s*$`);
    if(declined&&target.test(segment)&&explicit.test(segment)) declined=false;
  }
  return declined;
}
function isBBIllustrationRequest(query,options={}){
  const q=String(query||'').trim().toLowerCase(),prior=String(options.prior_query||'').toLowerCase();
  if (/^[\x22\x27\x60“‘>]/.test(q)) return false;
  const bb=/\b(?:bb\*?|bookworm\s?burrows|rainbow\s+(?:world\s+)?forms?|wormcards?|char[ -]006)\b/;
  const character=/\b(?:party|group|characters?|heroes?|forms?|wormcards?|everyone|everybody|them|their)\b/;
  const drawing=value=>/\b(?:draw|drawing|redraw|illustrat\w*|portrait|depict\w*|render\w*)\b/.test(value)
    || /\b(?:make|create|generate|correct|fix)\b.*\b(?:picture|image)\b/.test(value)
    || /\b(?:rainbow|book.world|in.game)\s+forms?\b/.test(value);
  const known=bb.test(q+' '+prior)||['mc-thank-you-maam','bb-first-letters'].includes(options.module_id);
  const priorPortrait=known&&character.test(prior)&&drawing(prior);
  // A contextual redo retrieves character-illustration references. Generation still
  // requires the current user's authorization and the verified depiction plan.
  if(priorPortrait&&declinesContextualRedraw(q)) return false;
  const retry=priorPortrait && /\bdo (?:it|that) again[.!]*\s*$/.test(q);
  const correction=priorPortrait&&(/\b(?:mixed|mixing|wrong|mistake|realistic|photorealistic|humanized|humanised|original|mask|masks)\b/.test(q)
    || /\b(?:fix|correct|redo|redraw|change)\s+(?:it|that|this|them|the picture|the image)\b/.test(q));
  return known&&(character.test(q)&&drawing(q)||correction||retry);
}
function validForm(f){return f && (f.kind==='rainbow' && !f.world_id || f.kind==='book' && text(f.world_id));}
function sameForm(a,b){return a.kind===b.kind && (a.world_id||null)===(b.world_id||null);}
function assertIllustrationPlan(plan){
  need(plan?.schema==='bb-illustration-plan.v1','BB_IMAGE_SCHEMA');
  need(['explicit-request','accepted-depiction-context','explicit-correction'].includes(plan.selection?.basis)
    && text(plan.selection?.evidence),'BB_IMAGE_FORM_UNRESOLVED');
  need(text(plan.request) && text(plan.background) && text(plan.style),'BB_IMAGE_REQUEST');
  const ids=plan.requested_ids;
  need(Array.isArray(ids)&&ids.length>0&&ids.every(text)&&new Set(ids).size===ids.length,'BB_IMAGE_ROSTER');
  need(Array.isArray(plan.excluded_ids)&&!ids.some(id=>plan.excluded_ids.includes(id)),'BB_IMAGE_EXCLUSION');
  const mixed=plan.form?.kind==='mixed';
  need(mixed ? plan.selection.basis==='explicit-request' || plan.selection.basis==='explicit-correction' : validForm(plan.form),'BB_IMAGE_FORM');
  const chars=plan.characters;
  need(Array.isArray(chars)&&chars.length===ids.length&&new Set(chars.map(c=>c.id)).size===ids.length&&chars.every(c=>ids.includes(c.id)),'BB_IMAGE_ROSTER');
  for(const c of chars){
    need(validForm(c.form)&&(mixed||sameForm(c.form,plan.form)),'BB_IMAGE_CHARACTER_FORM');
    need(Array.isArray(c.traits)&&c.traits.length>0&&c.traits.every(text)&&new Set(c.traits).size===c.traits.length,'BB_IMAGE_TRAITS');
    need(Array.isArray(c.references)&&c.references.length>0,'BB_IMAGE_REFERENCE_MISSING');
    for(const r of c.references){
      need(r.character_id===c.id&&validForm(r.form)&&sameForm(r.form,c.form),'BB_IMAGE_REFERENCE_FORM');
      need(['original-source','accepted'].includes(r.standing),'BB_IMAGE_REFERENCE_STANDING');
      need(text(r.source)&&text(r.authority)&&/^[a-f0-9]{64}$/.test(r.sha256||''),'BB_IMAGE_REFERENCE_IDENTITY');
    }
  }
  need(plan.advances_campaign===false,'BB_IMAGE_PLAY_STATE');
  if(plan.scene_claim==='accepted-revelation')need(text(plan.accepted_event_ref),'BB_IMAGE_REVELATION_EVIDENCE');
  return {ok:true,plan_sha256:hash(JSON.stringify(plan)),scope:'Structured form, roster and reference declarations; host must verify source bytes and actual pixels.'};
}
function assertIllustrationReview(plan,review){
  const bound=assertIllustrationPlan(plan);
  need(review?.plan_sha256===bound.plan_sha256,'BB_IMAGE_REVIEW_BINDING');
  need(/^[a-f0-9]{64}$/.test(review.image_sha256||'')&&text(review.inspector),'BB_IMAGE_REVIEW_IDENTITY');
  need(review.inspected_actual_image===true&&review.background_matches===true,'BB_IMAGE_NOT_INSPECTED');
  need(Array.isArray(review.depicted_ids)&&review.depicted_ids.length===plan.requested_ids.length
    &&new Set(review.depicted_ids).size===plan.requested_ids.length
    &&plan.requested_ids.every(id=>review.depicted_ids.includes(id)),'BB_IMAGE_OUTPUT_ROSTER');
  need(Array.isArray(review.characters)&&review.characters.length===plan.characters.length
    &&new Set(review.characters.map(c=>c.id)).size===plan.characters.length,'BB_IMAGE_REVIEW_ROSTER');
  for(const c of plan.characters){
    const seen=review.characters.find(x=>x.id===c.id);
    need(seen&&Array.isArray(seen.traits)&&seen.traits.length===c.traits.length
      &&new Set(seen.traits.map(t=>t.trait)).size===c.traits.length,'BB_IMAGE_REVIEW_INCOMPLETE');
    for(const trait of c.traits)need(seen.traits.some(t=>t.trait===trait&&t.matches===true&&text(t.observation)),'BB_IMAGE_TRAIT_MISMATCH');
  }
  return {ok:true,standing:'candidate',user_accepted:false,scope:'Recorded visual inspection passed; this check does not inspect pixels or accept the image for the user.'};
}
function assertIllustrationAssets(plan,options={}){
  const checked=assertIllustrationPlan(plan);
  need(text(plan.registry_source)&&/^[a-f0-9]{64}$/.test(plan.registry_sha256||'')&&text(plan.request_id),'BB_IMAGE_REGISTRY_REQUIRED');
  // Load lazily because the session router also imports this module.
  const reader=require('./bb-session-context').sourceReader(options.root||process.cwd());
  const registryBytes=reader.readBytes(plan.registry_source);
  need(hash(registryBytes)===plan.registry_sha256,'BB_IMAGE_REGISTRY_BINDING');
  const registry=JSON.parse(registryBytes),request=registry.request_record;
  need(registry.schema==='bb-private-illustration-reference-registry.v2','BB_IMAGE_REGISTRY_SCHEMA');
  need(request&&request.id===plan.request_id,'BB_IMAGE_REQUEST_BINDING');
  need(JSON.stringify(request.requested_ids)===JSON.stringify(plan.requested_ids)
    &&JSON.stringify(request.excluded_ids)===JSON.stringify(plan.excluded_ids),'BB_IMAGE_REQUEST_ROSTER');
  need(request.selection?.basis===plan.selection.basis&&request.selection?.evidence===plan.selection.evidence,'BB_IMAGE_SELECTION_BINDING');
  need(request.form?.kind===plan.form.kind&&(request.form.world_id||null)===(plan.form.world_id||null),'BB_IMAGE_REQUEST_FORM');
  const verified=[];
  for(const c of plan.characters){
    if(request.form.kind==='mixed')need(validForm(request.character_forms?.[c.id])&&sameForm(request.character_forms[c.id],c.form),'BB_IMAGE_REQUEST_FORM');
    need(Array.isArray(request.character_traits?.[c.id])&&JSON.stringify(request.character_traits[c.id])===JSON.stringify(c.traits),'BB_IMAGE_REQUEST_TRAITS');
    for(const r of c.references){
      const found=(registry.references||[]).filter(item=>item.path===r.source);
      need(found.length===1,'BB_IMAGE_UNREGISTERED_REFERENCE');
      const source=found[0];
      need(['original-source','accepted'].includes(source.standing)&&source.standing===r.standing,'BB_IMAGE_REGISTERED_STANDING');
      need(Array.isArray(source.character_ids)&&source.character_ids.includes(c.id),'BB_IMAGE_REGISTERED_CHARACTER');
      need(validForm(source.form)&&sameForm(source.form,c.form),'BB_IMAGE_REGISTERED_FORM');
      need(source.sha256===r.sha256&&source.authority===r.authority,'BB_IMAGE_REGISTERED_IDENTITY');
      const bytes=reader.readBytes(source.path);
      need(hash(bytes)===r.sha256,'BB_IMAGE_REFERENCE_BYTES');
      verified.push({character_id:c.id,path:source.path,sha256:r.sha256});
    }
  }
  return {...checked,assets_verified:true,registry_sha256:plan.registry_sha256,references:verified,
    scope:'Pinned request, reference standing, form and actual source bytes verified. The host still inspects source content and generated pixels.'};
}
function verifyBBIllustration(plan,options={}){
  const assets=assertIllustrationAssets(plan,options);
  if(!options.review)return assets;
  need(text(options.imagePath)&&fs.existsSync(options.imagePath),'BB_IMAGE_REVIEW_ASSET_REQUIRED');
  const actual=hash(fs.readFileSync(options.imagePath));
  need(actual===options.review.image_sha256,'BB_IMAGE_REVIEW_ASSET_BINDING');
  return {...assertIllustrationReview(plan,options.review),assets_verified:true,image_bytes_verified:true,image_sha256:actual,
    scope:'Recorded inspection is bound to these image bytes and the pinned sources. This does not perform visual inspection or accept the image for the user.'};
}
module.exports={isBBIllustrationRequest,assertIllustrationPlan,assertIllustrationReview,assertIllustrationAssets,verifyBBIllustration};
