(function(){
'use strict';
var EVENT_KEY='polymythcal.savedEvents.v2';
var LEGACY_EVENT_KEY='polymythcal.savedEvents.v1';
var EVENT_META_KEY='polymythcal.savedEventMeta.v1';
var SEARCH_KEY='polymythcal.savedSearches.v2';
var LEGACY_SEARCH_KEY='polymythcal.savedSearches.v1';
var LANG_KEY='polymythcal.lang.v1';
var ui={};
var feedCache=null;
var currentCatalogue=Object.create(null);
var noticeTimer=null;
function $(s,r){return (r||document).querySelector(s)}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
function readJson(key,fallback){try{var v=JSON.parse(localStorage.getItem(key)||'null');return v===null?fallback:v}catch(e){return fallback}}
function writeJson(key,value){try{var text=JSON.stringify(value);localStorage.setItem(key,text);return localStorage.getItem(key)===text}catch(e){return false}}
function savedMeta(){var value=readJson(EVENT_META_KEY,{});return value&&typeof value==='object'&&!Array.isArray(value)?value:{}}
function storageFailure(){announce(currentLang()==='fr'?"Impossible d’enregistrer dans ce navigateur. Vos éléments précédents sont conservés.":'Could not save in this browser. Your previous items are retained.')}
function writeEvents(list,meta){var prior=readJson(EVENT_META_KEY,{});if(!writeJson(EVENT_META_KEY,meta))return false;if(writeJson(EVENT_KEY,list))return true;writeJson(EVENT_META_KEY,prior);return false}
function writeSearches(searches){if(writeJson(SEARCH_KEY,searches))return true;storageFailure();return false}
function safeText(v){return String(v==null?'':v)}
function safeOfficialHref(value){try{var url=new URL(String(value||''));return /^https?:$/.test(url.protocol)&&url.hostname&&!url.username&&!url.password?url.href:''}catch(e){return''}}
function savedListingHref(value,id){try{var url=new URL(String(value||''),location.origin);if((url.origin===location.origin||url.origin==='https://seminarschools.com')&&/^\/polymythseminars\/(?:fr\/)?events\/[^/]+\/$/.test(url.pathname))return localizeHref(url.pathname+url.search+url.hash)}catch(e){}return localizeHref('/polymythseminars/events/'+encodeURIComponent(id)+'/')}
function pathLang(){var path=location.pathname.replace(/\/index\.html$/,'/');if(/^\/polymythseminars\/fr(?:\/|$)/.test(path)||/^\/(?:writingclub|writingkids|writingjuniors|writingteens|writinggrads|university|philosophy|humanities|cfps|lectures|fellowships)\/fr(?:\/|$)/.test(path))return'fr';if(/^\/polymythseminars\/(?:events\/[^/]+\/|submit\/|correct\/|subscribe\/|thanks\/|research\/|monitoring\/)?$/.test(path)||/^\/(?:writingclub|writingkids|writingjuniors|writingteens|writinggrads|university|philosophy|humanities|cfps|lectures|fellowships)\/$/.test(path))return'en';return''}
function currentLang(){var route=pathLang();if(route)return route;var p=new URLSearchParams(location.search);if(p.get('lang')==='fr')return'fr';try{return localStorage.getItem(LANG_KEY)==='fr'?'fr':'en'}catch(e){return'en'}}
function languagePath(target){
 var path=location.pathname.replace(/\/index\.html$/,'/');
 var event=path.match(/^\/polymythseminars\/(?:fr\/)?events\/([^/]+)\/$/);
 if(event)return target==='fr'?'/polymythseminars/fr/events/'+event[1]+'/':'/polymythseminars/events/'+event[1]+'/';
 var form=path.match(/^\/polymythseminars\/(?:fr\/)?(submit|correct|subscribe|thanks)\/$/);
 if(form)return target==='fr'?'/polymythseminars/fr/'+form[1]+'/':'/polymythseminars/'+form[1]+'/';
 var focus=path.match(/^\/(writingclub|writingkids|writingjuniors|writingteens|writinggrads|university|philosophy|humanities|cfps|lectures|fellowships)(?:\/fr)?\/$/);
 if(focus)return '/'+focus[1]+'/'+(target==='fr'?'fr/':'');
 return target==='fr'?'/polymythseminars/fr/':'/polymythseminars/';
}
function localizeHref(href){
 if(currentLang()!=='fr')return href;
 var u;try{u=new URL(href,location.origin)}catch(e){return href}
 if(u.origin!==location.origin)return href;
 var event=u.pathname.match(/^\/polymythseminars\/events\/([^/]+)\/$/);
 if(event)u.pathname='/polymythseminars/fr/events/'+event[1]+'/';
 else if(/^\/polymythseminars\/(?:submit|correct|subscribe|thanks)\/$/.test(u.pathname))u.pathname=u.pathname.replace('/polymythseminars/','/polymythseminars/fr/');
 else if(u.pathname==='/polymythseminars/')u.pathname='/polymythseminars/fr/';
 u.searchParams.delete('lang');return u.pathname+(u.search||'')+(u.hash||'')
}
var FR={
 'How to use':'Mode d’emploi','Browse by category':'Parcourir par catégorie','Audience and shortcut filters':'Public et raccourcis','Next 12 months':'12 prochains mois','All dates':'Toutes les dates','List':'Liste','Calendar':'Calendrier','Clear':'Effacer','Everything':'Tout','Today':"Aujourd’hui",'This week':'Cette semaine','Learning':'Apprentissage','Arts':'Arts','Civic':'Action civique','Deadlines':'Échéances','Students':'Élèves','University+':'Université+','Toronto':'Toronto','Kingston→Montréal':'Kingston→Montréal','Kingston':'Kingston','Gananoque':'Gananoque','Brockville':'Brockville','Cornwall':'Cornwall','Montréal':'Montréal','Confirmed':'Confirmé','Unconfirmed':'Non confirmé','Online':'En ligne','All':'Tout','Talks':'Conférences','Conference':'Colloques','Workshop':'Ateliers','Reading':'Lectures','Festival':'Festivals','Exhibition':'Expositions','Performance':'Spectacles','Screening':'Projections','Gathering':'Rencontres','Public action':'Action publique','Community':'Communauté','CFP':'Appels','Competitions':'Concours','Other':'Autres','For':'Public','Open to All':'Ouvert à tous','Official source ↗':'Source officielle ↗','Save event':'Enregistrer','Saved':'Enregistré','Remove':'Retirer','Share filters':'Partager les filtres','Save search':'Enregistrer la recherche','Saved items':'Éléments enregistrés','Submit event':'Proposer un événement','Correct listing':'Corriger une fiche','Feeds':'Abonnements','English':'Français','Français':'English','No saved events yet.':'Aucun événement enregistré.','No saved searches yet.':'Aucune recherche enregistrée.','Events':'Événements','Searches':'Recherches','RSS and ICS subscriptions contain the same calendar listings.':'Les abonnements RSS et ICS contiennent les mêmes fiches du calendrier.','Copy link':'Copier le lien','Link copied':'Lien copié','Cancelled':'Annulé','Postponed':'Reporté','Rescheduled':'Reprogrammé','Missing on source':'Absent de la source','Registration closed':'Inscriptions fermées','Sold out':'Complet'
};
function tr(v){return currentLang()==='fr'?(FR[v]||v):v}
function setText(el,value){if(el&&el.textContent!==value)el.textContent=value}
function translateStaticCalendarChrome(){
 if(!document.body||document.body.getAttribute('data-route-type')!=='calendar')return;
 var fr=currentLang()==='fr';
 function txt(selector,en,frText){var el=$(selector);if(el)setText(el,fr?frText:en)}
 function attr(selector,name,en,frText){var el=$(selector);if(el)el.setAttribute(name,fr?frText:en)}
 txt('.skip-link','Skip to main content','Aller au contenu principal');
 txt('.helper-tag','Search by keyword, corridor city, confirmation, or category. Titles open stable Polymythcal pages; each listing keeps its official source.','Recherchez par mot-clé, ville du corridor, confirmation ou catégorie. Les titres ouvrent des pages Polymythcal stables et chaque fiche conserve sa source officielle.');
 txt('label[for="calendarSearch"]','Search events, topics, venues, sources, and leads','Rechercher événements, sujets, lieux, sources et pistes');
 attr('.search-panel','aria-label','Calendar search and quick views','Recherche du calendrier et vues rapides');
 attr('#quickFocusNav','aria-label','Quick views','Vues rapides');
 attr('#academicNav','aria-label','University humanities shortcuts','Raccourcis universitaires en sciences humaines');
 attr('#writingNav','aria-label','Writing competition shortcuts','Raccourcis de concours d’écriture');
 attr('.mode-toggle','aria-label','View mode','Mode d’affichage');
 attr('#pmTools','aria-label','Polymythcal tools','Outils Polymythcal');
 txt('#ageNav .age-label','For','Public');
 txt('#academicNav .age-label','University','Université');
 txt('#writingNav .age-label','Writing','Écriture');
 var academic={'University+':'Université+','Philosophy':'Philosophie','Humanities':'Sciences humaines','CFPs':'Appels','Lectures':'Conférences','Fellowships':'Bourses'};
 $$('#academicNav a').forEach(function(a){var en=a.getAttribute('data-en-label')||a.textContent.trim().replace(/\s+\d+$/,'');if(!a.getAttribute('data-en-label'))a.setAttribute('data-en-label',en);var count=(a.textContent.match(/\s+(\d+)$/)||[])[1];setText(a,(fr?(academic[en]||en):en)+(count?' '+count:''))});
 var writing={'All Writing':'Toute l’écriture','Kids':'Enfants','Juniors':'Juniors','Teens':'Ados','Grades 11 and 12':'11e et 12e années'};
 $$('#writingNav a').forEach(function(a){var en=a.getAttribute('data-en-label')||a.textContent.trim().replace(/\s+\d+$/,'');if(!a.getAttribute('data-en-label'))a.setAttribute('data-en-label',en);var count=(a.textContent.match(/\s+(\d+)$/)||[])[1];setText(a,(fr?(writing[en]||en):en)+(count?' '+count:''))});
 var rss=$('.rss-link');if(rss)rss.title=fr?'S’abonner dans un lecteur RSS':'Subscribe in any RSS reader';
 var hint=$('.keyboard-hint');if(hint)hint.innerHTML=fr?'<span class="route-note-kicker">Clavier du calendrier</span><kbd>/</kbd> rechercher, <kbd>←</kbd>/<kbd>→</kbd> changer de mois ou de panneau horizontal, <kbd>Début</kbd> aujourd’hui.':'<span class="route-note-kicker">Calendar keyboard</span><kbd>/</kbd> search, <kbd>←</kbd>/<kbd>→</kbd> move months or horizontal panels, <kbd>Home</kbd> today.';
 txt('#polymythcalLoadingState','Loading current calendar data. Static listings are already below.','Chargement des données actuelles. Les fiches statiques figurent déjà ci-dessous.');
 txt('#watchlistPanel h2','Leads needing details','Pistes à préciser');
 txt('#watchlistPanel .lead-note','Source-confirmed leads stay here until time and place are confirmed.','Les pistes confirmées par une source restent ici jusqu’à la confirmation de l’heure et du lieu.');
 attr('.ss-fz','aria-label','Adjust text size','Ajuster la taille du texte');
 var down=$('[data-fz="down"]'),up=$('[data-fz="up"]'),reset=$('[data-fz="reset"]');
 if(down)down.title=fr?'Réduire le texte':'Decrease text size';if(up)up.title=fr?'Agrandir le texte':'Increase text size';if(reset)reset.title=fr?'Réinitialiser le texte':'Reset text size';
}
function translateUi(){
 var lang=currentLang();document.documentElement.lang=lang==='fr'?'fr-CA':'en-CA';try{localStorage.setItem(LANG_KEY,lang)}catch(e){}
 translateStaticCalendarChrome();
 setText($('#quickGuideTitle'),lang==='fr'?"Mode d’emploi":'How to use');
 var copy=$('#quickGuideCopy');if(copy)copy.innerHTML=lang==='fr'?'<strong>Choisissez un filtre ou lancez une recherche.</strong> La liste commence près d’aujourd’hui. Ouvrez un titre pour sa page Polymythcal stable, puis utilisez la source officielle pour la page de l’organisateur.':'<strong>Pick a filter or search.</strong> The list starts near today. Open a title for the stable Polymythcal page; use Official source for the organizer page.';
 var note=$('.guide-note');if(note)note.innerHTML=lang==='fr'?'<strong>Les fiches non confirmées</strong> restent visibles et précisent les renseignements manquants. <strong>CFP</strong> = appel à communications.':'<strong>Unconfirmed</strong> listings remain visible and state exactly what is missing. <strong>CFP</strong> = call for papers.';
 var input=$('#calendarSearch');if(input){input.placeholder=lang==='fr'?'Rechercher sujets, titres, lieux, sources et pistes':'Search topics, titles, venues, sources, and leads';input.setAttribute('aria-label',input.placeholder)}
 $$('#quickFocusNav button,#filterNav button,#ageNav button,.view-toggle button,.mode-toggle button').forEach(function(b){var base=b.getAttribute('data-en-label')||b.textContent.trim().replace(/\s+\d+$/,'');if(!b.getAttribute('data-en-label'))b.setAttribute('data-en-label',base);var count=(b.textContent.match(/\s+(\d+)$/)||[])[1];b.textContent=tr(base)+(count?' '+count:'')});
 $$('details.filter-drawer > summary').forEach(function(s){var base=s.getAttribute('data-en-label')||s.textContent.trim();if(!s.getAttribute('data-en-label'))s.setAttribute('data-en-label',base);s.textContent=tr(base)});
 var clear=$('#clearCalendarFilters');if(clear)setText(clear,tr('Clear'));
 $$('.official-source').forEach(function(a){setText(a,tr('Official source ↗'))});
 $$('.truth-chip').forEach(function(x){var base=x.classList.contains('unconfirmed')?'Unconfirmed':'Confirmed';setText(x,tr(base))});
 $$('.pm-lifecycle').forEach(function(x){setText(x,tr(x.getAttribute('data-en-label')||x.textContent.trim()))});
 if(ui.lang)setText(ui.lang,lang==='fr'?'English':'Français');
 if(ui.share)setText(ui.share,tr('Share filters'));if(ui.saveSearch)setText(ui.saveSearch,tr('Save search'));if(ui.savedToggle)setText(ui.savedToggle,tr('Saved items'));
 $$('[data-pm-label]').forEach(function(x){setText(x,tr(x.getAttribute('data-pm-label')))});
 injectSaveButtons();renderSaved();
}
function filterParams(){
 var p=new URLSearchParams();var q=$('#calendarSearch');if(q&&q.value.trim())p.set('q',q.value.trim());
 [['cat','#filterNav [aria-pressed="true"]','cat'],['age','#ageNav [aria-pressed="true"]','age'],['focus','#quickFocusNav [aria-pressed="true"]','focus'],['view','.view-toggle [aria-pressed="true"]','view'],['mode','.mode-toggle [aria-pressed="true"]','mode']].forEach(function(x){var el=$(x[1]);var v=el&&el.dataset[x[2]];if(v&&v!=='all'&&v!=='default'&&v!=='list')p.set(x[0],v)});
 return p
}
function syncUrl(){if(!$('#calendarSearch'))return;var p=filterParams();try{history.replaceState(null,'',languagePath(currentLang())+(p.toString()?'?'+p.toString():'')+location.hash)}catch(e){}}
function clickData(selector,attr,value){if(!value)return;var el=$(selector+'[data-'+attr+'="'+CSS.escape(value)+'"]');if(el&&!el.matches('[aria-pressed="true"]'))el.click()}
function restoreFromUrl(){var p=new URLSearchParams(location.search);var input=$('#calendarSearch');if(input&&p.get('q')){input.value=p.get('q');input.dispatchEvent(new Event('input',{bubbles:true}))}clickData('#filterNav button','cat',p.get('cat'));clickData('#ageNav button','age',p.get('age'));clickData('#quickFocusNav button','focus',p.get('focus'));clickData('.view-toggle button','view',p.get('view'));clickData('.mode-toggle button','mode',p.get('mode'))}
function announce(message){
 var dialog=$('#pmdPreview[open]'),parent=dialog||document.body;
 var el=ui.status||$('#pmStatus');
 if(!el){el=document.createElement('p');el.id='pmStatus';el.setAttribute('role','status');el.setAttribute('aria-live','polite');el.setAttribute('aria-atomic','true')}
 ui.status=el;
 if(el.parentNode!==parent)parent.appendChild(el);
 el.className='pm-status-toast';el.textContent=message;el.hidden=false;
 window.clearTimeout(noticeTimer);noticeTimer=window.setTimeout(function(){el.hidden=true},6500);
}
function copyShare(){syncUrl();var url=location.href;var done=function(){setText(ui.share,tr('Link copied'));announce(tr('Link copied'));setTimeout(function(){setText(ui.share,tr('Share filters'))},1400)};if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(url).then(done).catch(function(){window.prompt(tr('Copy link'),url)});else window.prompt(tr('Copy link'),url)}
function savedSearches(){var current=readJson(SEARCH_KEY,[]);var legacy=readJson(LEGACY_SEARCH_KEY,[]);if(!Array.isArray(current))current=[];if(Array.isArray(legacy)&&legacy.length){legacy.forEach(function(x){if(!x||typeof x!=='object'||typeof x.label!=='string')return;var href=typeof x.href==='string'?x.href:languagePath(currentLang())+(typeof x.query==='string'?x.query:'');if(!current.some(function(item){return item&&item.href===href}))current.push({id:href,href:href,label:x.label,savedAt:x.savedAt||x.created||new Date(0).toISOString()})});if(writeJson(SEARCH_KEY,current)){try{localStorage.removeItem(LEGACY_SEARCH_KEY)}catch(e){}}}return current.filter(function(x){return x&&typeof x.href==='string'&&typeof x.label==='string'})}
function saveSearch(){syncUrl();var searches=savedSearches();var href=location.pathname+location.search;var q=$('#calendarSearch');var label=(q&&q.value.trim())||$('#polymythContext')&&$('#polymythContext').textContent.trim()||'Polymythcal search';var existing=searches.find(function(x){return x.href===href});if(existing)existing.label=label;else searches.unshift({id:href,href:href,label:label,savedAt:new Date().toISOString()});if(!writeSearches(searches))return;renderSaved();announce(currentLang()==='fr'?'Recherche enregistrée':'Search saved')}
function savedEvents(){var current=readJson(EVENT_KEY,[]);var legacy=readJson(LEGACY_EVENT_KEY,[]);if(!Array.isArray(current))current=[];current=current.map(function(x){return typeof x==='string'?x:x&&x.id}).filter(Boolean);if(Array.isArray(legacy)&&legacy.length){var meta=savedMeta();legacy.forEach(function(x){var id=typeof x==='string'?x:x&&x.id;if(!id)return;if(current.indexOf(id)<0)current.push(id);if(x&&typeof x==='object')meta[id]=x});if(writeEvents(current,meta)){try{localStorage.removeItem(LEGACY_EVENT_KEY)}catch(e){}}}return current}
function eventIdFromArticle(article){var a=$('.title a[href*="/polymythseminars/"], h3 a[href*="/events/"]',article);if(article.dataset.eventId)return article.dataset.eventId;if(!a)return null;var m=a.getAttribute('href').match(/\/events\/([^/]+)\//);return m?decodeURIComponent(m[1]):null}
function eventData(article){
 var titleLink=$('.title a[href*="/polymythseminars/"], h3 a[href*="/events/"]',article);
 var a=titleLink||$('.pmd-card-actions a[href*="/events/"]',article);
 var title=titleLink||$('h2,h3',article);var id=eventIdFromArticle(article);
 if(!id||!title)return null;
 var current=currentCatalogue[id]||{};
 if(!a&&!current.href)return null;
 var href=a?a.getAttribute('href'):current.href;
 // Monitoring series have plain headings and an existing Details action.
 // Use that internal destination without saving the action label as a title.
 if(!titleLink){var url=new URL(href,location.origin);if(url.origin!==location.origin)return null;href=url.pathname+url.search+url.hash;}
 var official=$$('h3 a, .official-source, .pmd-card-actions a.primary-link',article).map(function(link){return safeOfficialHref(link.getAttribute('href'))}).find(Boolean)||'';
 return {id:id,title:current.title||title.textContent.trim(),href:localizeHref(href),official_href:safeOfficialHref(current.official_href)||official,date:current.date||article.getAttribute('data-date')||'',place:current.place||'',saved:new Date().toISOString()}
}
function toggleEvent(data){if(!data)return;var list=savedEvents();var i=list.indexOf(data.id);var meta=savedMeta();if(i>=0){list.splice(i,1);delete meta[data.id]}else{list.unshift(data.id);meta[data.id]=data}if(!writeEvents(list,meta)){storageFailure();return}injectSaveButtons();renderSaved();announce(i>=0?(currentLang()==='fr'?'Fiche retirée':'Listing removed'):(currentLang()==='fr'?'Fiche enregistrée':'Listing saved'))}
function injectSaveButtons(){
 var savedList=savedEvents();
 $$('#eventsContainer article.event, #pmdPreview .pmd-preview-record[data-event-id]').forEach(function(article){var data=eventData(article);if(!data)return;var btn=$('.save-event',article);if(!btn){btn=document.createElement('button');btn.type='button';btn.className='save-event';btn.addEventListener('click',function(){toggleEvent(btn._pmEventData)});var body=$('.pmd-card-actions, .body-col',article)||article;body.appendChild(btn)}btn._pmEventData=data;var on=savedList.indexOf(data.id)>=0;btn.setAttribute('aria-pressed',String(on));btn.setAttribute('data-pm-label',on?'Saved':'Save event');setText(btn,tr(on?'Saved':'Save event'))});
 var path=location.pathname.match(/\/polymythseminars\/(?:fr\/)?events\/([^/]+)\//);var detailId=(path&&decodeURIComponent(path[1]))||(document.body&&document.body.getAttribute('data-event-id'));if(detailId&&$('article')){var h=$('h1'),official=$('.pm-event-actions a.primary');var data={id:detailId,title:h?h.textContent.trim():detailId,href:path?location.pathname+location.search:localizeHref('/polymythseminars/events/'+encodeURIComponent(detailId)+'/'),official_href:safeOfficialHref(official&&official.getAttribute('href')),date:$('.pm-event-facts time')?$('.pm-event-facts time').textContent.trim():'',saved:new Date().toISOString()};var b=$('.save-event');if(!b){b=document.createElement('button');b.type='button';b.className='save-event';b.addEventListener('click',function(){toggleEvent(data)});($('.pm-event-actions')||$('article')).appendChild(b)}var on=savedList.indexOf(data.id)>=0;b.setAttribute('aria-pressed',String(on));b.setAttribute('data-pm-label',on?'Saved':'Save event');setText(b,tr(on?'Saved':'Save event'))}
}
function restoreSavedFocus(selector,index){var buttons=$$(selector,ui.savedPanel);var target=buttons[Math.min(index,buttons.length-1)]||ui.savedToggle||$('[aria-controls="pmSavedPanel"]');if(target)target.focus()}
function removeSaved(id){var before=savedEvents(),index=before.indexOf(id),meta=savedMeta();var title=meta[id]&&meta[id].title||id;delete meta[id];if(!writeEvents(before.filter(function(x){return x!==id}),meta)){storageFailure();return}renderSaved();injectSaveButtons();restoreSavedFocus('.pm-saved-list .saved-remove',index);announce((currentLang()==='fr'?'Événement retiré : ':'Event removed: ')+title)}
function removeSearch(id){var before=savedSearches(),index=before.findIndex(function(x){return x.id===id});if(!writeSearches(before.filter(function(x){return x.id!==id})))return;renderSaved();restoreSavedFocus('.pm-search-list .saved-remove',index);announce(currentLang()==='fr'?'Recherche retirée':'Search removed')}
function renderSaved(){
 if(!ui.savedPanel)return;
 var ev=savedEvents(),meta=savedMeta(),ss=savedSearches();var ebox=$('.pm-saved-list',ui.savedPanel),sbox=$('.pm-search-list',ui.savedPanel);ebox.innerHTML='';sbox.innerHTML='';
 if(!ev.length)ebox.innerHTML='<li class="pm-saved-empty">'+tr('No saved events yet.')+'</li>';
 ev.forEach(function(id){
  var x=Object.assign({},meta[id],currentCatalogue[id]);var listing=savedListingHref(meta[id]&&meta[id].href||x.href,id),official=safeOfficialHref(x.official_href);
  var li=document.createElement('li');li.className='pm-saved-row';var a=document.createElement('a');a.className='pm-saved-title';a.href=official||listing;a.textContent=x.title||id;
  if(official){a.setAttribute('target','_blank');a.setAttribute('rel','noopener noreferrer');a.setAttribute('aria-label',(x.title||id)+(currentLang()==='fr'?' — site officiel, nouvel onglet':' — official website, opens in a new tab'))}
  var b=document.createElement('button');b.type='button';b.className='saved-remove';b.textContent=tr('Remove');b.addEventListener('click',function(){removeSaved(id)});var info=document.createElement('div');info.appendChild(a);
  var details=[x.date,x.place].filter(Boolean).join(' · ');if(details){var note=document.createElement('p');note.className='pm-saved-meta';note.textContent=details;info.appendChild(note)}
  if(official){var secondary=document.createElement('p');secondary.className='pm-saved-meta';var detail=document.createElement('a');detail.className='pm-saved-listing';detail.href=listing;detail.textContent=currentLang()==='fr'?'Détails de la fiche':'Listing details';secondary.appendChild(detail);info.appendChild(secondary)}
  li.append(info,b);ebox.appendChild(li)
 });
 if(!ss.length)sbox.innerHTML='<li class="pm-saved-empty">'+tr('No saved searches yet.')+'</li>';ss.forEach(function(x){var li=document.createElement('li');li.className='pm-search-row';var a=document.createElement('a');a.href=localizeHref(x.href);a.textContent=x.label;var b=document.createElement('button');b.type='button';b.className='saved-remove';b.textContent=tr('Remove');b.addEventListener('click',function(){removeSearch(x.id)});li.append(a,b);sbox.appendChild(li)})
}
function loadFeeds(){if(feedCache)return Promise.resolve(feedCache);return fetch('/polymythseminars/feeds/index.json').then(function(r){return r.json()}).then(function(x){feedCache=x;return x}).catch(function(){return {feeds:[]}})}
function renderFeeds(){if(!ui.feedPanel)return;loadFeeds().then(function(data){var list=$('.pm-feed-list',ui.feedPanel);list.innerHTML='';(data.feeds||[]).forEach(function(f){var li=document.createElement('li');li.className='pm-feed-row';var label=document.createElement('span');label.textContent=(currentLang()==='fr'?(f.label_fr||f.label):(f.label_en||f.label))+' ('+f.count+')';var links=document.createElement('span');var rss=document.createElement('a');rss.href=f.rss;rss.textContent='RSS';var ics=document.createElement('a');ics.href=f.ics;ics.type='text/calendar';ics.textContent='ICS';links.append(rss,document.createTextNode(' · '),ics);li.append(label,links);list.appendChild(li)})})}
function injectToolbar(){
 var anchor=$('.search-panel');if(!anchor||$('#pmTools'))return;var tools=document.createElement('div');tools.id='pmTools';tools.className='pm-tools';tools.setAttribute('aria-label','Polymythcal tools');
 function button(label){var b=document.createElement('button');b.type='button';b.setAttribute('data-pm-label',label);b.textContent=tr(label);tools.appendChild(b);return b}
 ui.share=button('Share filters');ui.saveSearch=button('Save search');ui.savedToggle=button('Saved items');ui.savedToggle.setAttribute('aria-expanded','false');ui.savedToggle.setAttribute('aria-controls','pmSavedPanel');var feeds=button('Feeds');feeds.setAttribute('aria-expanded','false');feeds.setAttribute('aria-controls','pmFeedPanel');var spacer=document.createElement('span');spacer.className='pm-tool-spacer';tools.appendChild(spacer);
 var submit=document.createElement('a');submit.href=localizeHref('/polymythseminars/submit/');submit.setAttribute('data-pm-label','Submit event');submit.textContent=tr('Submit event');var correct=document.createElement('a');correct.href=localizeHref('/polymythseminars/correct/');correct.setAttribute('data-pm-label','Correct listing');correct.textContent=tr('Correct listing');ui.lang=button(currentLang()==='fr'?'Français':'English');tools.append(submit,correct);anchor.insertAdjacentElement('afterend',tools);
 ui.savedPanel=document.createElement('section');ui.savedPanel.id='pmSavedPanel';ui.savedPanel.className='pm-saved-panel';ui.savedPanel.hidden=true;ui.savedPanel.innerHTML='<h2 data-pm-label="Saved items">'+tr('Saved items')+'</h2><h3 data-pm-label="Events">'+tr('Events')+'</h3><ul class="pm-saved-list"></ul><h3 data-pm-label="Searches">'+tr('Searches')+'</h3><ul class="pm-search-list"></ul>';tools.insertAdjacentElement('afterend',ui.savedPanel);
 ui.feedPanel=document.createElement('section');ui.feedPanel.id='pmFeedPanel';ui.feedPanel.className='pm-subscriptions';ui.feedPanel.hidden=true;ui.feedPanel.innerHTML='<h2 data-pm-label="Feeds">'+tr('Feeds')+'</h2><p data-pm-label="RSS and ICS subscriptions contain the same calendar listings.">'+tr('RSS and ICS subscriptions contain the same calendar listings.')+'</p><ul class="pm-feed-list"></ul>';ui.savedPanel.insertAdjacentElement('afterend',ui.feedPanel);
 ui.status=document.createElement('div');ui.status.id='pmStatus';ui.status.className='pm-screenreader-status';ui.status.setAttribute('role','status');ui.status.setAttribute('aria-live','polite');document.body.appendChild(ui.status);
 ui.share.addEventListener('click',copyShare);ui.saveSearch.addEventListener('click',saveSearch);ui.savedToggle.addEventListener('click',function(){ui.savedPanel.hidden=!ui.savedPanel.hidden;ui.savedToggle.setAttribute('aria-expanded',String(!ui.savedPanel.hidden));if(!ui.savedPanel.hidden)renderSaved()});feeds.addEventListener('click',function(){ui.feedPanel.hidden=!ui.feedPanel.hidden;feeds.setAttribute('aria-expanded',String(!ui.feedPanel.hidden));if(!ui.feedPanel.hidden)renderFeeds()});ui.lang.addEventListener('click',function(){var next=currentLang()==='fr'?'en':'fr';try{localStorage.setItem(LANG_KEY,next)}catch(e){}var p=new URLSearchParams(location.search);p.delete('lang');location.assign(languagePath(next)+(p.toString()?'?'+p.toString():'')+location.hash)});
}
function addLifecycleChips(){ $$('#eventsContainer article.event').forEach(function(article){if($('.pm-lifecycle',article))return;var link=$('.title a',article);var id=eventIdFromArticle(article);if(!id||typeof ALL_EVENTS==='undefined')return;var e=ALL_EVENTS.find(function(x){return String(x.id||x.identity_key)===id});if(!e||!e.lifecycle_status||e.lifecycle_status==='active')return;var map={'cancelled':'Cancelled','postponed':'Postponed','rescheduled':'Rescheduled','missing-on-source':'Missing on source','registration-closed':'Registration closed','sold-out':'Sold out'};var label=map[e.lifecycle_status]||e.lifecycle_status;var chip=document.createElement('span');chip.className='pm-lifecycle '+e.lifecycle_status;chip.setAttribute('data-en-label',label);chip.textContent=tr(label);var row=$('.truth-row',article)||$('.body-col',article);row.insertBefore(chip,row.firstChild)}) }
function observe(){var target=$('#eventsContainer');if(!target)return;var scheduled=false;new MutationObserver(function(){if(scheduled)return;scheduled=true;requestAnimationFrame(function(){scheduled=false;injectSaveButtons();addLifecycleChips();translateUi()})}).observe(target,{childList:true,subtree:true})}
function bindUrlSync(){document.addEventListener('click',function(e){if(e.target.closest('#filterNav,#ageNav,#quickFocusNav,.view-toggle,.mode-toggle,#clearCalendarFilters'))setTimeout(syncUrl,0)});var input=$('#calendarSearch');if(input)input.addEventListener('input',function(){clearTimeout(input._pmTimer);input._pmTimer=setTimeout(syncUrl,180)})}
function localizeNavigation(){if(currentLang()!=='fr')return;$$('a[href]').forEach(function(a){var next=localizeHref(a.getAttribute('href'));if(next)a.setAttribute('href',next)});$$('form[action]').forEach(function(form){form.setAttribute('action',localizeHref(form.getAttribute('action')))});}

function safeCalendarReturn(value){
 try{var url=new URL(value,location.origin);if(url.origin!==location.origin)return'';
 if(!/^\/(?:polymythseminars\/(?:fr\/)?(?:research\/|monitoring\/)?|(?:writingclub|writingkids|writingjuniors|writingteens|writinggrads|university|philosophy|humanities|cfps|lectures|fellowships)\/(?:fr\/)?)$/.test(url.pathname))return'';
 return url.pathname+url.search+url.hash}catch(e){return''}
}
function restoreCalendarReturn(){
 var from=safeCalendarReturn(new URLSearchParams(location.search).get('from')||'');if(!from)return;
 var back=$('[data-calendar-return]');if(back){back.href=from;back.textContent=currentLang()==='fr'?'← Retour aux résultats':'← Back to results'}
 $$('.pm-event-nav a[hreflang], .pm-event-related a[href*="/events/"]').forEach(function(a){var u=new URL(a.href);u.searchParams.set('from',from);a.href=u.href});
}
function injectCurrentSavedTools(){
 var target=$('#pmdPersonalTools')||$('.pmd-tool-links')||$('.pm-event-nav');if(!target||$('#pmSavedToggle'))return;
 var toggle=document.createElement('button');toggle.id='pmSavedToggle';toggle.type='button';toggle.textContent=tr('Saved items');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','pmSavedPanel');target.appendChild(toggle);
 ui.savedPanel=document.createElement('section');ui.savedPanel.id='pmSavedPanel';ui.savedPanel.className='pm-saved-panel';ui.savedPanel.hidden=true;
 ui.savedPanel.innerHTML='<h2>'+tr('Saved items')+'</h2><p>'+(currentLang()==='fr'?'Enregistrés dans ce navigateur.':'Saved in this browser.')+'</p><h3>'+tr('Events')+'</h3><ul class="pm-saved-list"></ul><h3>'+tr('Searches')+'</h3><ul class="pm-search-list"></ul>';
 ui.savedToggle=toggle;
 var container=$('#pmdPersonalTools')||$('.pmd-tools')||target;container.insertAdjacentElement('afterend',ui.savedPanel);
 toggle.addEventListener('click',function(){ui.savedPanel.hidden=!ui.savedPanel.hidden;toggle.setAttribute('aria-expanded',String(!ui.savedPanel.hidden));renderSaved()});
 if($('#pmdSearch')){var save=document.createElement('button');save.type='button';save.textContent=tr('Save search');target.appendChild(save);save.addEventListener('click',function(){var searches=savedSearches(),href=location.pathname+location.search;var label=$('.pmd-shell').dataset.savedSearchLabel||$('#pmdSearch').value.trim()||document.title;var existing=searches.find(function(x){return x.href===href});if(existing)existing.label=label;else searches.unshift({id:href,href:href,label:label,savedAt:new Date().toISOString()});if(!writeSearches(searches))return;renderSaved();announce(currentLang()==='fr'?'Recherche enregistrée':'Search saved')})}
 renderSaved();
}

function prefillCorrection(){
 var field=$('#listing_url');if(!field)return;
 var raw=new URLSearchParams(location.search).get('event');if(!raw)return;
 try{var url=new URL(raw,location.origin);if(!['https://seminarschools.com',location.origin].includes(url.origin)||!/^\/polymythseminars\/(?:fr\/)?events\/[^/]+\/$/.test(url.pathname))return;
 if(!field.value)field.value='https://seminarschools.com'+url.pathname;
 $$('a[href*="/correct/"]').forEach(function(a){var href=new URL(a.getAttribute('href'),location.origin);if(href.origin===location.origin){href.searchParams.set('event',field.value);a.setAttribute('href',href.pathname+href.search)}});
 }catch(e){}
}
function validateEditorialForm(){
 var form=document.querySelector('form[name="polymythcal-correction"],form[name="polymythcal-event-submission"]');if(!form)return;
 function check(){
  form.querySelectorAll('input[type="url"]').forEach(function(input){
   input.setCustomValidity('');if(!input.value)return;
   try{var url=new URL(input.value);if(!['http:','https:'].includes(url.protocol)||!url.hostname||url.username||url.password)throw new Error('url');}
   catch(e){input.setCustomValidity(currentLang()==='fr'?'Indiquez une adresse publique HTTP ou HTTPS.':'Enter a public HTTP or HTTPS address.');}
  });
  var zone=form.querySelector('[name="timezone"]');if(zone){zone.setCustomValidity('');if(zone.value){try{new Intl.DateTimeFormat('en',{timeZone:zone.value});}catch(e){zone.setCustomValidity(currentLang()==='fr'?'Indiquez un fuseau IANA valide.':'Enter a valid IANA time zone.');}}}
  var start=form.querySelector('[name="start_datetime"]'),end=form.querySelector('[name="end_datetime"]');if(end){end.setCustomValidity('');if(start&&start.value&&end.value&&end.value<start.value)end.setCustomValidity(currentLang()==='fr'?'La fin doit suivre le début.':'The end must follow the start.');}
 }
 form.addEventListener('input',check);form.addEventListener('submit',function(event){check();if(!form.checkValidity()){event.preventDefault();form.reportValidity();}});
}
function init(){prefillCorrection();validateEditorialForm();if($('.pmd-shell')||document.body.hasAttribute('data-event-id')){injectCurrentSavedTools();injectSaveButtons();restoreCalendarReturn();document.addEventListener('polymythcal:results',function(event){if(event.detail&&event.detail.catalogue){currentCatalogue=Object.create(null);event.detail.catalogue.forEach(function(item){currentCatalogue[item.id]=item})}injectSaveButtons();renderSaved()});document.addEventListener('polymythcal:preview',injectSaveButtons);document.addEventListener('polymythcal:notice',function(event){if(event.detail&&event.detail.message)announce(String(event.detail.message))});window.addEventListener('storage',function(){injectSaveButtons();renderSaved()});return;}injectToolbar();restoreFromUrl();bindUrlSync();observe();injectSaveButtons();addLifecycleChips();translateUi();localizeNavigation();syncUrl();renderSaved()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
