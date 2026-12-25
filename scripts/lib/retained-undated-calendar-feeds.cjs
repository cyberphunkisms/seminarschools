'use strict';
// These specific historical subscription URLs must remain reachable without
// inventing a date. The reviewed corrections ledger authorizes an empty feed
// only, never a VEVENT. All other monitoring ICS routes remain disallowed.
const fs=require('node:fs'),path=require('node:path');
const EMPTY=Buffer.from(['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Seminar Schools//Polymythcal//EN','CALSCALE:GREGORIAN','X-WR-CALNAME:Date not yet announced','END:VCALENDAR',''].join('\r\n'));
function retainedUndatedFeeds(root,watchlistIds){
  const selected=new Set();
  for(const file of fs.readdirSync(path.join(root,'data')).filter(x=>/^polymythcal-reviewed-corrections-\d{4}-\d{2}-\d{2}\.json$/.test(x))){
    const record=JSON.parse(fs.readFileSync(path.join(root,'data',file),'utf8'));
    for(const id of record.retained_undated_feeds||[]){
      if(!/^[A-Za-z0-9._~-]+$/.test(id))throw Error('Unsafe retained feed ID');
      if(watchlistIds.has(id))selected.add(id);
    }
  }
  return selected;
}
function exactRetainedUndatedFeed(root,relative,id,allowed){
  if(!allowed.has(id)||![`polymythseminars/ics/${id}.ics`,`public/polymythseminars/ics/${id}.ics`].includes(relative))return false;
  const f=path.join(root,relative);
  return fs.existsSync(f)&&fs.readFileSync(f).equals(EMPTY);
}
module.exports={retainedUndatedFeeds,exactRetainedUndatedFeed};
