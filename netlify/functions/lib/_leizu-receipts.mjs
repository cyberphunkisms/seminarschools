import { createHash } from 'node:crypto';
import { getLeizuStore } from './_leizu-payment-common.mjs';
import { claimWork, finishWork } from './_leizu-work-claims.mjs';
import { confirmedConditionalSet } from './_confirmed-blob-write.mjs';

export async function deliverReceipt(key, job){
  const store = getLeizuStore();
  if(Date.now() - Date.parse(job.createdAt) > 23 * 3600000){
    await store.set(key.replace('receipt-pending/','receipt-review/'), JSON.stringify({...job, state:'needs_review'}));
    await store.delete(key);
    console.error('Leizu receipt exceeded the automatic retry window', {key});
    return;
  }
  const claimKey = key.replace('receipt-pending/', 'receipt-claim/');
  const claim = await claimWork(store, claimKey);
  if(claim.state === 'done'){ await store.delete(key); return; }
  if(claim.state !== 'claimed') return;
  try {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.RESEND_FROM;
    if(!apiKey || !from) throw new Error('Receipt service is not configured');
    const payload = {from, to:[job.to], subject:job.subject, text:job.text};
    if(process.env.LEIZU_REPLY_TO) payload.reply_to = process.env.LEIZU_REPLY_TO;
    const result = await fetch('https://api.resend.com/emails', {
      method:'POST', signal:AbortSignal.timeout(5000),
      headers:{Authorization:'Bearer ' + apiKey, 'Content-Type':'application/json', 'Idempotency-Key':job.providerIdempotencyKey || key.replaceAll('/','-')},
      body:JSON.stringify(payload)
    });
    if(!result.ok) throw new Error('Receipt provider returned ' + result.status);
    if(!await finishWork(store, claimKey, claim.owner, 'delivered')) throw new Error('Receipt delivery lease changed');
    await store.delete(key);
  } catch(error){
    const attempts = Number(job.attempts || 0) + 1;
    const exhausted = attempts >= 8 || Date.now() - Date.parse(job.createdAt) > 23 * 3600000;
    const target = exhausted ? key.replace('receipt-pending/', 'receipt-review/') : key;
    await store.set(target, JSON.stringify({...job, attempts, state:exhausted?'needs_review':'pending', nextAttemptAt:Date.now() + Math.min(3600000, 60000 * 2 ** attempts)}));
    if(exhausted) await store.delete(key);
    await finishWork(store, claimKey, claim.owner, 'failed');
    console.error('Leizu receipt requires retry', {key, attempts, exhausted});
    throw error;
  }
}

export async function queueReceipt(payload, reference, options = {}){
  const key = 'receipt-pending/' + createHash('sha256').update(reference || JSON.stringify(payload)).digest('hex');
  const store = getLeizuStore();
  const job = {...payload, state:'pending', attempts:0, createdAt:options.createdAt || new Date().toISOString(), nextAttemptAt:0};
  if(options.providerIdempotencyKey) job.providerIdempotencyKey = options.providerIdempotencyKey;
  await confirmedConditionalSet(store, key, JSON.stringify(job), {onlyIfNew:true});
  const existing = JSON.parse(await store.get(key));
  if(!existing || existing.state === 'delivered' || existing.state === 'needs_review') return;
  await deliverReceipt(key, existing);
}
