// Roles come from getUser() in the hosted function. Never read roles from a request,
// a form field, a questionnaire profile, or editable user_metadata.
export const hasRole=(user,role)=>Array.isArray(user?.roles)&&user.roles.includes(role)
const younger=user=>hasRole(user,'bb-guardian-approved')
const privileged=user=>hasRole(user,'bb-adult')||hasRole(user,'bb-guide')
// Conflicting child/adult decisions must be reconciled before opening the account.
export const adult=user=>!younger(user)&&privileged(user)
export const approved=user=>younger(user)!==privileged(user)
export const flagged=(id,task)=>task?.flagged===true||/^ss-(?:239|261|262|269|270|271|272|273)-/.test(id)
export const coreId='bb-reflection-30'
export const declaration='I completed all 30 core questions in Polymyth 5.6. Please confirm this assignment once.'
