// A compare-and-swap is authoritative only with a valid commit receipt.
// The pinned Blobs 10.1.0 SDK may return {modified:true,etag:''} for a
// transport failure. Always use set with serialized JSON on that SDK;
// its setJSON drops the conditional headers. A thrown/ambiguous write
// must follow the caller's existing retry or fail-closed path.
const validETag=value=>typeof value==='string'&&value.trim().length>0&&value===value.trim()&&value!=='*'&&!/[\r\n]/.test(value);
export async function confirmedConditionalSet(store,key,raw,guard){
  const names=guard&&Object.keys(guard);
  if(!names||names.length!==1||!(
      names[0]==='onlyIfNew'&&guard.onlyIfNew===true||
      names[0]==='onlyIfMatch'&&validETag(guard.onlyIfMatch)))
    throw Error('Missing or invalid conditional write guard');
  const receipt=await store.set(key,raw,guard);
  if(receipt?.modified===false)return false;
  if(receipt?.modified!==true||!validETag(receipt.etag)||receipt.etag===guard.onlyIfMatch)
    throw Error('Conditional write has no verified commit receipt');
  return true;
}
