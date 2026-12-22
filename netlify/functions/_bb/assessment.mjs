// The signed-in guide supplies judgments. The account service reconstructs all derived numbers.
import initial from './initial.cjs'
import tablet from './tablet.cjs'

const check=(ok,msg)=>{ if(!ok) throw Error(msg) }
function text(value,max,required=false){
  check(value==null||typeof value==='string','Use text for each observation.')
  const str=value?.trim()||''
  check(str.length<=max,'Keep each assessment field within its limit of '+max+' characters.')
  check(!required||str.length,'Complete the required assessment fields.')
  return str
}
function refs(ids){
  check(Array.isArray(ids)&&ids.length>0&&ids.length<=44,'Select the evidence for this judgment.')
  return ids.map(item=>text(item,80,true))
}
export function grade(input){
  const raw=input.record
  check(!input.hold&&!input.review_hold&&!raw?.hold&&!raw?.review_hold,'Resolve the review before confirming a sheet.')
  check(raw?.edition===tablet.EDITION&&Array.isArray(raw.stats)&&raw.stats.length===11,'Supply all eleven abilities in BB-RUBRIC-7.2.')
  check(Array.isArray(raw.evidence)&&raw.evidence.length&&raw.evidence.length<=44,'Supply up to 44 source references.')
  const held = row => row?.review_hold || row?.hold
  const evidence=raw.evidence.map(e=>{
    check(!held(e),'Resolve held evidence before confirming a sheet.')
    check(e&&['student_text','reviewed_work','accepted_image','printed_choice','guide_observation'].includes(e.kind),'Identify who supplied this evidence.')
    const item={id:text(e.id,80,true),kind:e.kind,location:text(e.location,400),quote:text(e.quote,1600)}
    check(item.location||item.quote,'Cite each source.')
    return item
  })
  const stats=raw.stats.map(a=>{
    check(!a?.review_hold&&!a?.hold,'Resolve all held decisions before confirming this sheet.')
    const targets=a?.form_record?.targets
    check(Array.isArray(targets)&&targets.length===4,'Review all four writing criteria for every ability.')
    check(!held(a.form_record)&&!held(a.potential_calibration)&&!targets.some(held),'Resolve all held writing and evidence decisions before confirming this sheet.')
    check(a.content_weight==null||a.content_weight===.30,'Keep the 30% content share.')
    check(a.evidence_review_complete===true,'Finish reviewing every source.')
    return {
      attribute:text(a.attribute,3,true),evidence_ids:refs(a.evidence_ids),evidence_review_complete:true,
      source_status:text(a.source_status,40,true),scope:text(a.scope,240,true),
      potential:a.potential,content_rationale:text(a.content_rationale,900,true),content_weight:.30,
      zero_reason:text(a.zero_reason,900),modifier:a.modifier===undefined?0:a.modifier,
      modifier_name:text(a.modifier_name,400),modifier_scope:text(a.modifier_scope,400),
      potential_calibration:{benchmark:text(a.potential_calibration?.benchmark,400),reason:text(a.potential_calibration?.reason,400)},
      form_record:{profile_id:'initial-character',targets:targets.map(r=>({
        code:text(r?.code,2,true),rating:r.rating,rationale:text(r.rationale,600,true),evidence_ids:refs(r.evidence_ids)
      }))}
    }
  })
  const record={edition:tablet.EDITION,stats,evidence}
  const result=initial.validateInitial(record,tablet)
  const abilities=initial.attributes.map(code=>{
    const stat=stats.find(a=>a.attribute===code)
    const {current,exactCurrent}=initial.validateInitialAbility(stat,evidence,tablet)
    const bands=Object.fromEntries(initial.codes.map(c=>[c,stat.form_record.targets.find(t=>t.code===c).rating]))
    check(Number.isFinite(current),'Check the recorded potential and bonus.')
    return {attribute:code,scope:stat.scope,potential:stat.potential,modifier:stat.modifier,bands,
      form:Object.values(bands).reduce((a,b)=>a+b,0)/4,current,exactCurrent,score:result.card[code]}
  })
  check(input.checked===true,'Confirm the sources, writing and comparisons before accepting.')
  const context={conditions:text(input.conditions,900,true),comparison:text(input.comparison,900,true),checked:true}
  return {record,context,profile:{edition:tablet.EDITION,abilities}}
}
