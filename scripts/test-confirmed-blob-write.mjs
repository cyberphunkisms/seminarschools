import assert from 'node:assert/strict';
import {confirmedConditionalSet as commit} from '../netlify/functions/lib/_confirmed-blob-write.mjs';
let tested=0,calls=0;
const fn=receipt=>({set:async()=>{calls++;return receipt}});
for(const guard of [{onlyIfNew:true},{onlyIfMatch:'"prior"'}]){
 assert.equal(await commit(fn({modified:true,etag:'"after"'}),'room','{}',guard),true);tested++;
 assert.equal(await commit(fn({modified:false}),'room','{}',guard),false);tested++;
 for(const r of [{modified:true,etag:''},{modified:true},{modified:true,etag:'*'},{modified:true,etag:' "after" '},{modified:true,etag:'bad\nvalue'},{modified:'true',etag:'"after"'},null]){
  await assert.rejects(commit(fn(r),'room','{}',guard));tested++;
 }
}
await assert.rejects(commit(fn({modified:true,etag:'"prior"'}),'room','{}',{onlyIfMatch:'"prior"'}));tested++;
for(const guard of [null,{}, {onlyIfMatch:''},{onlyIfMatch:'*'},{onlyIfMatch:' * '},{onlyIfMatch:'a\nb'},{onlyIfNew:false},{onlyIfNew:true,onlyIfMatch:'"prior"'}, {onlyIfMatch:42}, {onlyIfNew:true,other:'value'}]){
 const n=calls;await assert.rejects(commit(fn({modified:true,etag:'"after"'}),'room','{}',guard));assert.equal(calls,n);tested++;
}
const error=new Error('503 after data transport failed');await assert.rejects(commit({set:async()=>{throw error}},'room','{}',{onlyIfNew:true}),e=>e===error);tested++;
console.log(`PASS ${tested} exact receipt and invalid-guard cases; no external requests.`);
