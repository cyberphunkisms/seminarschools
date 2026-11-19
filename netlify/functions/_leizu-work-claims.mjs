import { randomUUID } from 'node:crypto';

// A crashed invocation must not permanently acknowledge unfinished work.
export async function claimWork(store, key, leaseMs = 120000){
  const previous = await store.getWithMetadata(key, {type:'text'});
  let record = null;
  try { record = previous ? JSON.parse(previous.data) : null; } catch {}
  if(record?.state === 'processed' || record?.state === 'delivered') return {state:'done'};
  const now = Date.now();
  const until = record?.leaseUntil || Date.parse(record?.createdAt || '') + leaseMs;
  if(record?.state === 'processing' && until > now) return {state:'busy'};
  const owner = randomUUID();
  const value = {state:'processing', owner, createdAt:new Date(now).toISOString(), leaseUntil:now + leaseMs};
  const result = await store.set(key, JSON.stringify(value), previous ? {onlyIfMatch:previous.etag} : {onlyIfNew:true});
  return result.modified ? {state:'claimed', owner} : {state:'busy'};
}

export async function finishWork(store, key, owner, state){
  const current = await store.getWithMetadata(key, {type:'text'});
  if(!current) return false;
  let record;
  try { record = JSON.parse(current.data); } catch { return false; }
  if(record.owner !== owner) return false;
  // Cleanup failures cannot turn a completed operation into retryable work.
  if(record.state === 'processed' || record.state === 'delivered') return record.state === state;
  const next = {...record, state, updatedAt:new Date().toISOString(), leaseUntil:0};
  return (await store.set(key, JSON.stringify(next), {onlyIfMatch:current.etag})).modified;
}
