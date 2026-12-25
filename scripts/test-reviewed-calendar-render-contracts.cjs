'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {exactReviewedHtmlMirror}=require('./lib/exact-reviewed-html-mirror.cjs');
const {retainedUndatedFeeds,exactRetainedUndatedFeed}=require('./lib/retained-undated-calendar-feeds.cjs');
const root=path.resolve(__dirname,'..');
const watch=new Set(require('../data/polymythcal-publication-surfaces.json').watchlist_ids);
const retained=retainedUndatedFeeds(root,watch);
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ss-reviewed-render-'));
function put(rel,data){const f=path.join(temp,rel);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,data);}
try{
 const rel=`polymythseminars/events/${[...watch][0]}/index.html`;
 put(rel,fs.readFileSync(path.join(root,rel)));put('public/'+rel,fs.readFileSync(path.join(root,'public',rel)));
 assert(exactReviewedHtmlMirror(temp,rel));
 put('public/'+rel,Buffer.concat([fs.readFileSync(path.join(temp,'public',rel)),Buffer.from('unexpected')]));
 assert(!exactReviewedHtmlMirror(temp,rel));
 assert(!exactReviewedHtmlMirror(temp,'../escape.html'));
 assert(retained.size>0);
 for(const id of retained){
  const rel=`polymythseminars/ics/${id}.ics`,empty=fs.readFileSync(path.join(root,rel));
  assert(exactRetainedUndatedFeed(root,rel,id,retained));
  assert(exactRetainedUndatedFeed(root,'public/'+rel,id,retained));
  put(rel,empty);assert(exactRetainedUndatedFeed(temp,rel,id,retained));
  put(rel,Buffer.from(empty.toString().replace('END:VCALENDAR','BEGIN:VEVENT\r\nEND:VEVENT\r\nEND:VCALENDAR')));
  assert(!exactRetainedUndatedFeed(temp,rel,id,retained));
  assert(!exactRetainedUndatedFeed(temp,rel,id,new Set()));
 }
 console.log('Reviewed HTML mirror and historical empty-feed mutation controls passed.');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
