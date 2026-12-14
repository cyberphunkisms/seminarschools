(() => {
 const here=document.querySelector('#workshop')?.dataset.code;
 const nav=document.querySelector('.lesson-finish');
 if(!here||!nav)return;
 const bar=document.querySelector('.lesson-steps');
 let context=null,hide=false;
 try{context=JSON.parse(sessionStorage.getItem('ss.lesson.route'));hide=localStorage.getItem('ss.hide-strong')==='1'}catch{}
 const valid=x=>typeof x==='string' && /^\/modules\/[a-z0-9/-]*\/$|^\/modules\/$/.test(x);
 const active=context && context.current===here && valid(context.back?.split(/[?#]/)[0]) && Array.isArray(context.rows) && context.rows.every(r=>Array.isArray(r)&&valid(r[1]));
 let seq=active?context.rows.filter(r=>!r[3]||!hide):[];
 const pos=seq.findIndex(r=>r[0]===here);
 if(pos>=0){
   const a=document.createElement('a');
   a.href=context.back;a.textContent='Back to results · '+(pos+1)+' of '+seq.length;bar.prepend(a);
 }
 for(const direction of [-1,1]){
   const link=nav.querySelector(direction<0?'[data-prev]':'[data-next]');
   let dest=pos>=0?seq[pos+direction]:null;
   if(pos<0){
     const source=hide && link.dataset.alt ? link.dataset.alt:link.dataset.target;
     dest=source?JSON.parse(source):null;
   }
   if(!dest||!valid(dest[1])||(hide&&dest[3])){link.hidden=true;continue}
   link.hidden=false;link.href=dest[1];
   const title=(direction<0?'Previous':'Next')+' · '+dest[0]+' · '+dest[2];
   link.textContent=title;link.setAttribute('aria-label',title);
   link.addEventListener('click',()=>{
    try{if(pos>=0){context.current=dest[0];sessionStorage.setItem('ss.lesson.route',JSON.stringify(context))}
    else sessionStorage.removeItem('ss.lesson.route')}catch{}
   });
 }
})();
