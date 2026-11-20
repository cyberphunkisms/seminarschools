import { getLeizuStore } from './lib/_leizu-payment-common.mjs';
import { deliverReceipt } from './lib/_leizu-receipts.mjs';

export default async function(){
  const store = getLeizuStore();
  let attempted = 0;
  const deadline = Date.now() + 20000;
  for await (const page of store.list({prefix:'receipt-pending/', paginate:true})){
    for(const blob of page.blobs){
      if(Date.now() >= deadline) return new Response('Receipt retry batch complete');
      const job = JSON.parse(await store.get(blob.key));
      if(!job || job.state !== 'pending' || job.nextAttemptAt > Date.now()) continue;
      try { await deliverReceipt(blob.key, job); } catch {}
      if(++attempted >= 2) return new Response('Receipt retry batch complete');
    }
  }
  return new Response('Receipt retry batch complete');
}
export const config = {schedule:'*/15 * * * *'};
