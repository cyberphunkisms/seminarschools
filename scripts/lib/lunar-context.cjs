'use strict';
// Display-only qualifier: raw canonical record, route ID, source title, and instant are immutable.
const assert=require('node:assert/strict');
const pattern=/^(?:Full Moon|New Moon) — (\d{4}-\d{2}-\d{2})$/;
function phase(e){
 const t=e.temporal||{},raw=t.start||e.date||'',title=String(e.title||'');
 const m=pattern.exec(title);
 if(!m||t.type!=='global-instant'||e.time_precision!=='exact'||!/(?:Z|\+00:00)$/.test(raw))return null;
 const n=Date.parse(raw);
 if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==m[1])return null;
 return {id:e.id,title,display:title+' (UTC)',raw,n};
}
function replaceUnique(text,old,replacement,label){assert.equal(text.split(old).length,2,'Unexpected '+label);return text.replace(old,replacement);}
function detail(text,p,lang){
 const utc=p.raw,dt=/<time datetime="([^"]+)">/.exec(text);
 assert(dt&&Date.parse(dt[1])===p.n,'Rendered local instant differs '+p.id);
 const ld=/<script type="application\/ld\+json">(.*?)<\/script>/.exec(text);
 if(ld){const data=JSON.parse(ld[1]);assert(data.name===p.title&&Date.parse(data.startDate)===p.n,'Structured title/instant differs '+p.id);}
 const history=/<p class="pm-event-previous"><strong>[^<]+<\/strong> ([^<]+)<\/p>/.exec(text);
 assert(history&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?:Z|\+00:00)$/.test(history[1]),'Earlier UTC minute unsupported '+p.id);
 const earlier=Date.parse(history[1]);assert(Number.isFinite(earlier)&&p.n>=earlier&&p.n-earlier<60000,'Not merely a same-minute precision refinement '+p.id);
 // Replace only date-bearing presentation fields, never hidden IDs, route, source data or time.
 const occurrences=text.split(p.title).length-1;
 assert.equal(occurrences,text.includes('application/ld+json')?6:5,'Unexpected title occurrences '+p.id+': '+occurrences);
 assert(text.includes('<h1 lang="en-CA">'+p.title+'</h1>'));
 let out=text.split(p.title).join(p.display);
 const label=lang==='fr'?'Ancien relevé UTC (précision à la minute)':'Earlier UTC record (minute precision)';
 const note=lang==='fr'?'La même minute UTC est désormais indiquée à la seconde.':'The same UTC minute is now recorded to the second.';
 out=replaceUnique(out,history[0],'<p class="pm-event-previous"><strong>'+label+':</strong> '+history[1]+'. '+note+'</p>','earlier record');
 return out;
}
function ics(text,phases){
 let out=text,changes=0;
 for(const p of phases){
  const old='SUMMARY:'+p.title+'\r\n';
  if(!out.includes(old))continue;
  const matches=out.split('BEGIN:VEVENT\r\n').slice(1).filter(s=>s.includes(old));
  assert.equal(matches.length,1,'Ambiguous iCalendar record '+p.id);
  const dt=new Date(p.n).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  assert(matches[0].includes('DTSTART:'+dt+'\r\n'),'Calendar instant differs '+p.id);
  assert(matches[0].includes('UID:')&&matches[0].includes('URL:https://seminarschools.com/polymythseminars/events/'),'Unbound calendar identity');
  assert(Buffer.byteLength('SUMMARY:'+p.display)<=75,'Calendar summary needs refolding');
  out=replaceUnique(out,old,'SUMMARY:'+p.display+'\r\n','calendar summary');changes++;
 }
 return {out,changes};
}
function rss(text,phases){
 let out=text,changes=0;
 for(const p of phases){
  const old='<title>'+p.title+'</title>';if(!out.includes(old))continue;
  const matches=out.split('<item>').slice(1).filter(s=>s.split('</item>')[0].includes(old));
  assert.equal(matches.length,1,'Ambiguous RSS item '+p.id);
  assert(matches[0].split('</item>')[0].includes('/polymythseminars/events/'+p.id+'/'),'RSS identity differs');
  out=replaceUnique(out,old,'<title>'+p.display+'</title>','RSS title');changes++;
 }
 return {out,changes};
}
module.exports={phase,detail,ics,rss};
