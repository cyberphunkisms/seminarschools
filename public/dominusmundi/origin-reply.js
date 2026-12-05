"use strict";
(function(){const form=document.getElementById('dm-origin-reply');if(!form)return;
const codes=document.getElementById('dm-origin-codes'),account=document.getElementById('dm-origin-account'),output=document.getElementById('dm-origin-output'),status=document.getElementById('dm-origin-status');
const known=new Set(Array.from(document.querySelectorAll('#dm-rational-origin [data-response]'),x=>x.dataset.response));
form.addEventListener('submit',e=>{e.preventDefault();const values=codes.value.toUpperCase().split(/[\s,+]+/).filter(Boolean);let message='';
if(values.some(x=>!known.has(x)))message='Use numbers 1 to 6 and A or B. Put another account in the writing field.';
else if(new Set(values).size!==values.length)message='Each choice only needs to appear once.';
else if(values.includes('A')&&values.includes('B'))message='A and B describe exclusive accounts of the present. Choose one, or explain what remains unknown.';
else if(!values.includes('A')&&!values.includes('B')&&!account.value.trim())message='Choose A or B, or write your own account. Numbers alone only describe possible earlier events.';
if(message){status.textContent=message;output.value='';return;}
output.value=[values.join(' + '),account.value.trim()].filter(Boolean).join('\n\n');status.textContent='Your reply is ready for your referee to review.';});
form.addEventListener('reset',()=>{status.textContent='';output.value='';});})();
