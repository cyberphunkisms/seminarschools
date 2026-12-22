// BB* char-033, 19 December 2026. Browser and account share this exact file.
// This gate is for an initial sheet only. A later task gets its allowed codes
// from the assignment's trusted definition, never from an uploaded profile.
const initialProfile = (() => {
  'use strict'
  const codes = Object.freeze(['D4', 'D6', 'E2', 'E3'])
  const attributes = Object.freeze(['STR','DEX','CON','INT','WIS','CHA','PER','RES','ING','EMP','ATT'])
  const text = v => typeof v === 'string' ? v.trim() : ''
  const nonempty = (v, message) => {
    if (!text(v)) throw Error(message)
    return text(v)
  }
  // Catch copied labels and the four prefixes used in early worksheets.
  // A guide still has to judge the meaning and accuracy of the observations.
  function observation(value) {
    return text(value).normalize('NFKC').toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
      .replace(/^(?:reason for )?(?:d4|d6|e2|e3)\b\s*/, '')
      .replace(/^(?:coherence of authored features and consequences|examinable details and remaining decisions|organization of the relevant written relationships|effect of the chosen words and details|connect the parts coherently|make the idea examinable|organize for meaning|choose expressive details|coherence|examinable detail|detail|organi[sz]ation|expressive choices|expression)\b\s*/, '')
  }
  function sources(evidence) {
    if (!Array.isArray(evidence)) throw Error('Include the evidence reviewed.')
    const byId = new Map()
    for (const source of evidence) {
      const id = nonempty(source?.id, 'Give every source a reference.')
      if (id !== source.id || byId.has(id)) throw Error('Use one unique reference for each source.')
      byId.set(id, source)
    }
    return byId
  }
  function references(ids, byId, needsWriting, prior) {
    if (!Array.isArray(ids) || !ids.length) throw Error('Cite the reviewed evidence.')
    for (const id of ids) {
      const source = byId.get(id)
      if (!source || !(text(source.location) || text(source.quote)))
        throw Error('Cite a source with a quotation or location.')
      if (needsWriting && source.kind !== 'student_text')
        throw Error('Positive writing marks require the player’s own words.')
      if (needsWriting && !prior && !text(source.quote))
        throw Error('Add the player’s exact words to the writing source. A page number alone cannot show what they wrote.')
    }
  }
  function checkAbility(stat, evidence, math, byId, prior) {
    const held = row => row?.review_hold || row?.hold
    if (!prior && (held(stat?.form_record)||held(stat?.potential_calibration)||evidence.some(held))) throw Error('Resolve the held writing or evidence decision before approving this sheet.')
    if (stat?.review_hold || stat?.hold) throw Error('Resolve the held decision before approving this sheet.')
    if (!attributes.includes(stat?.attribute)) throw Error('Choose an existing ability.')
    if (stat.content_weight != null && stat.content_weight !== .30) throw Error('The content share is 30%.')
    const p = stat.potential, b = stat.modifier === undefined ? 0 : stat.modifier
    if (!Number.isFinite(p) || p < 0 || !Number.isFinite(b) || b < 0)
      throw Error('Use a nonnegative numeric potential and bonus.')
    nonempty(stat.scope, 'Describe the action and its limits.')
    nonempty(stat.content_rationale, 'Give the reason for this potential.')
    if (stat.source_status === 'source_based_inference') {
      if (p === 0) throw Error('For zero potential, distinguish missing evidence from an explicit inability.')
    } else if (stat.source_status === 'explicit_inability' || stat.source_status === 'reviewed_no_demonstration') {
      if (p || b) throw Error('This finding requires zero potential and no bonus.')
      if (stat.source_status === 'reviewed_no_demonstration')
        nonempty(stat.zero_reason, 'Explain why this ability was absent after review.')
    } else throw Error('Choose the finding supported by the work.')
    if (b && !(text(stat.modifier_name) && text(stat.modifier_scope)))
      throw Error('Name the bonus and where it applies.')
    if ((p > 10 || (p === 10 && !prior)) && !(text(stat.potential_calibration?.benchmark) && text(stat.potential_calibration?.reason)))
      throw Error('At 10 or above, name a comparable feat, state the limits and explain how the evidence supports this potential.')
    references(stat.evidence_ids, byId, false)
    const targets = stat.form_record?.targets
    if (!Array.isArray(targets) || targets.length !== codes.length ||
        codes.some(code => targets.filter(item => item?.code === code).length !== 1))
      throw Error('The initial sheet requires D4, D6, E2 and E3 exactly once each.')
    const reasons = new Map()
    for (const row of targets) {
      if (!prior && held(row)) throw Error('Resolve the held judgment on ' + row.code + ' before approving this sheet.')
      if (!Number.isInteger(row.rating) || row.rating < 0 || row.rating > 4)
        throw Error('Select a whole band from 0 to 4 for ' + row.code + '.')
      references(row.evidence_ids, byId, row.rating > 0, prior)
      const key = observation(row.rationale)
      if (!/\p{L}/u.test(key)) throw Error('Give an evidence based reason for ' + row.code + '.')
      const seen = reasons.get(key)
      if (seen && (row.rating !== 0 || seen.rating !== 0))
        throw Error('Give distinct observations for ' + seen.code + ' and ' + row.code + '. Only zero bands can share an absence reason.')
      reasons.set(key, row)
    }
    // Never use the applicant's target list as the list of trusted codes.
    return math.scoreAbility(stat, evidence, codes)
  }
  function checkRecord(record, math, prior) {
    if (record?.review_hold || record?.hold) throw Error('This sheet contains a decision on hold.')
    if (record?.edition !== 'BB-RUBRIC-7.2' || !Array.isArray(record.stats) || record.stats.length !== attributes.length)
      throw Error('Open a BB-RUBRIC-7.2 review with all eleven abilities.')
    const byId = sources(record.evidence)
    const card = {}, scopes = {}
    for (const code of attributes) {
      const matches = record.stats.filter(s => s?.attribute === code)
      if (matches.length !== 1) throw Error('Supply exactly one ' + code + ' review.')
      const stat = matches[0]
      try {
        const score = checkAbility(stat, record.evidence, math, byId, prior)
        card[code] = score.cardCurrent
        scopes[code] = text(stat.card_cue) || text(stat.card_scope) || text(stat.scope)
      } catch (error) { throw Error(code + ' needs review. ' + error.message) }
    }
    return {card, scopes}
  }
  // Earlier records keep their original values for display and repair. New and
  // corrected decisions always enter through the strict, non-configurable gates.
  const validateInitialAbility = (a,e,m) => checkAbility(a,e,m,sources(e),false)
  const validateInitial = (r,m) => checkRecord(r,m,false)
  const readPriorAbility = (a,e,m) => checkAbility(a,e,m,sources(e),true)
  const readPrior = (r,m) => checkRecord(r,m,true)
  return Object.freeze({attributes, codes, validateInitialAbility, validateInitial, readPriorAbility, readPrior})
})()
if (typeof module !== 'undefined' && module.exports) module.exports = initialProfile
