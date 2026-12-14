(() => {
 const show = () => {
  let hide=false;
  try {hide=localStorage.getItem('ss.hide-strong')==='1'}catch{}
  const folder=document.querySelector('.ss-shelf #ismo');
  if(!folder)return;
  for(const li of folder.querySelectorAll('[data-sensitive]'))li.hidden=hide;
  for(const section of folder.querySelectorAll('section'))section.hidden=!section.querySelector('li:not([hidden])');
  folder.querySelector('summary span').textContent=folder.querySelectorAll('li:not([hidden])').length;
 };
 show();addEventListener('pageshow',show);addEventListener('storage',show);document.addEventListener('ss:visibility',show);
})();
