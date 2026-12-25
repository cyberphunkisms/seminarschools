'use strict';
// Closed, generator-specific structural route classification. Unknown input refuses.
const fs=require('fs'),path=require('path');
function classify(r,s,root){
 if(!root)throw Error('Native route root required');
 const title=(s.match(/<title>([\s\S]*?)<\/title>/i)||[])[1]||'';
 if(/^teacherresources\/quests\/(?:[a-z0-9-]+\/)?index\.html$/.test(r)&&(/Teaching guide ·/.test(title)||title==='Teaching guides | Seminar Schools'))return r==='teacherresources/quests/index.html'?'teacher-rule-library':'teacher-manual';
 if((/^(?:klara|lifeofpi)\/(?:[a-z0-9-]+\/)*index\.html$/.test(r)||/^modules\/(?:novels|novelstudy)\/(?:[a-z0-9-]+\/)*index\.html$/.test(r))&&/<body\b[^>]*data-book=["'][kpf]["']/i.test(s)&&/Novel studies · Seminar Schools/.test(title)&&/studio\.js/.test(s))return 'tool';
 if(/^modules\/novelstudy\/index\.html$/.test(r)&&title==='Novel studies · Seminar Schools'&&s.includes('<base href="/modules/novels/"'))return 'resource-catalog';
 if(/^modules\/(?:\d+|(?:english|esl|media|history|philosophy|art|science|geography|law|politics|economics|sociology|cgc1w|video-lessons)(?:\/[a-z0-9-]+)*)\/index\.html$/.test(r)){
  if(/http-equiv=["']refresh["']/i.test(s)&&/class=["'][^"']*study-page/.test(s)){
   const c=s.match(/https:\/\/seminarschools\.com(\/modules\/\d+\/)["']/);const refresh=s.match(/url=([^"'\s>]+)/i);const href=refresh?new URL(refresh[1],'https://seminarschools.com/'+r).href:'';if(c&&href==='https://seminarschools.com'+c[1]&&fs.existsSync(path.join(root,c[1],'index.html')))return 'redirect';
   throw Error('Unverified numbered alias '+r);
  }

  if(/<body\b[^>]*class=["'][^"']*study-page[^"']*["']/i.test(s)&&/data-module-id=/.test(s)){
   const refresh=s.match(/http-equiv=["']refresh["']/i);
   if(refresh){const canonical=s.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']https:\/\/seminarschools\.com(\/modules\/\d+\/)["']/i)||s.match(/<link\b[^>]*href=["']https:\/\/seminarschools\.com(\/modules\/\d+\/)["'][^>]*rel=["']canonical["']/i);if(!canonical||!fs.existsSync(path.join(root,canonical[1],'index.html'))||!s.includes('url='+canonical[1]))throw Error('Unverified numbered alias '+r);return 'redirect';}
   return 'publication';
  }
  if(/<body\b[^>]*class=["'][^"']*study-page[^"']*study-index[^"']*["']/i.test(s)&&/Seminar Schools/.test(title))return 'resource-catalog';
  // Some numbered aliases lack the module data attribute but have exact canonical fallback.
  if(/http-equiv=["']refresh["']/i.test(s)&&/class=["'][^"']*study-page/.test(s)){
   const c=s.match(/https:\/\/seminarschools\.com(\/modules\/\d+\/)["']/);const refresh=s.match(/url=([^"'\s>]+)/i);const href=refresh?new URL(refresh[1],'https://seminarschools.com/'+r).href:'';if(c&&href==='https://seminarschools.com'+c[1]&&fs.existsSync(path.join(root,c[1],'index.html')))return 'redirect';
  }
 }
 if(/^bb\/scenes\/\d+\/index\.html$/.test(r)&&/Bookworm Burrows/.test(title)&&s.includes('/bb/bridge.js'))return 'game-info';
 if(/^bb\/books\/[a-z0-9-]+\/(?:[a-z0-9-]+\/)*[a-zA-Z0-9.-]+\.html$/.test(r)&&/Bookworm Burrows|workbook|Book Report Package/i.test(title))return /workbook\//.test(r)?'tool':'game-info';
 if(r==='bb/books/index.html'&&/Bookworm Burrows/.test(title))return 'resource-catalog';
 if(/^bb\/play\/[a-zA-Z0-9._/-]+\.html$/.test(r)&&/Bookworm Burrows/i.test(title))return 'game-tool';
 const exact={
 'bb/library/index.html':['resource-catalog','Find an assignment'],
 'bb/play/index.html':['game-tool','BB assignments'],
 'bb/opening/index.html':['game-landing','Bookworm Burrows'],
 'bb/portal/index.html':['game-tool','Characters'],
 'bb/progress/index.html':['redirect','My progress'],
 'bb/study/index.html':['tool','The Field Book'],
 'modules/polymyth-pet/index.html':['game-tool','Polymyth Pet'],
 'modules/catalogue.html':['resource-catalog','Lessons | Seminar Schools'],
 'modules/index.html':['resource-catalog','Module Multiverse'],
 'modules/novels/index.html':['resource-catalog','Novel studies'],
 'modules/practice/index.html':['tool','Learning modules'],
 'modules/print/index.html':['game-print','Return to the page'],
 'projects/teaching/seminar-schools-comprehensive-rubric/read/index.html':['publication','Read the Comprehensive Rubric'],
 'disentangulation/index.html':['project','Disentangulation'],
 'search/index.html':['resource-catalog','Search Seminar Schools'],
 'teaching/index.html':['resource-catalog','Teaching library']
 };
 if(exact[r]&&title.includes(exact[r][1]))return exact[r][0];
 throw Error('No reviewed structural classification: '+r+' ['+title.slice(0,100)+']');
}
module.exports={classify};
