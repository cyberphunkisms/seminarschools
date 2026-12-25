import { getStore } from '@netlify/blobs';
import { createHash } from 'node:crypto';
import { confirmedConditionalSet } from './_confirmed-blob-write.mjs';

async function consume(store, key, limit, windowMs, now){
  const window = Math.floor(now / windowMs);
  for(let attempt=0; attempt<4; attempt++){
    const current = await store.getWithMetadata(key, {type:'json'});
    const used = current?.data?.window === window ? current.data.used : 0;
    if(used >= limit) return false;
    if(await confirmedConditionalSet(store, key, JSON.stringify({window, used:used+1}), current ? {onlyIfMatch:current.etag} : {onlyIfNew:true})) return true;
  }
  return false;
}

export async function reserveAiRequest(ip, now = Date.now()){
  const store = getStore({name:'ai-request-budgets', consistency:'strong'});
  const digest = createHash('sha256').update(ip).digest('hex');
  const configured = Number(process.env.AI_DAILY_REQUEST_LIMIT || 1000);
  const daily = Number.isSafeInteger(configured) && configured > 0 ? configured : 1000;
  const currentGlobal = await store.getWithMetadata('global/daily', {type:'json'});
  if(currentGlobal?.data?.window === Math.floor(now / 86400000) && currentGlobal.data.used >= daily) return false;
  if(!await consume(store, 'ip/' + digest, 60, 3600000, now)) return false;
  return consume(store, 'global/daily', daily, 86400000, now);
}
