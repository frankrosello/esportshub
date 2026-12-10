'use strict';
(function(){
 const mobile=matchMedia('(max-width:700px)');
 const excluded=d=>d.id==='onboardingDialog'||d.matches('.eh-ios-install-guide,[data-compact-dialog],.eh-confirm-dialog')||/^(confirm|delete|remove|discard|cancel|are you sure)/i.test(d.querySelector('h2,h3')?.textContent?.trim()||'');
 const generated='.eh-mobile-dialog-bar';
 function visible(el,d){
  return el.closest('dialog')===d&&!el.closest(generated)&&!el.closest('[hidden],.hidden,[aria-hidden="true"]')&&getComputedStyle(el).display!=='none'&&getComputedStyle(el).visibility!=='hidden';
 }
 function dismisses(button){
  const label=(button.getAttribute('aria-label')||button.getAttribute('title')||button.textContent||'').trim();
  return button.hasAttribute('data-close')||/^(close)(?:\s|$)/i.test(label)||/^[×✕✖✗]$/.test(label);
 }
 function update(d){
  if(!d.open)return;
  const bar=d.querySelector(':scope>'+generated);
  if(excluded(d)){bar?.remove();d.classList.remove('eh-mobile-fullscreen');return;}
  d.classList.add('eh-mobile-fullscreen');
  const heading=[...d.querySelectorAll('h1,h2,h3,[role="heading"]')].find(el=>visible(el,d));
  const close=[...d.querySelectorAll('button,[role="button"]')].find(el=>visible(el,d)&&dismisses(el));
  // Reuse the dialog's own title and close control; never manufacture another pair.
  // Keep existing handlers, accessibility attributes, and form controls in place.
  if(close){bar?.remove();return;}
  if(bar){
   const label=bar.querySelector('strong');if(heading)label?.remove();
   return;
  }
  const fallback=document.createElement('div');fallback.className='eh-mobile-dialog-bar';
  if(!heading){const label=document.createElement('strong');label.textContent=d.getAttribute('aria-label')||'Details';fallback.append(label);}
  const button=document.createElement('button');button.type='button';button.className='eh-btn tiny';button.textContent='Close';button.setAttribute('aria-label','Close window');button.onclick=()=>d.close();fallback.append(button);
  d.prepend(fallback);
 }
 function refresh(){if(mobile.matches)document.querySelectorAll('dialog[open]').forEach(update);else document.querySelectorAll('dialog.eh-mobile-fullscreen').forEach(d=>{d.classList.remove('eh-mobile-fullscreen');d.querySelector(':scope>'+generated)?.remove();});}
 let queued=false;const schedule=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;refresh();});};
 new MutationObserver(records=>{if(records.some(r=>r.type==='attributes'&&r.target.tagName==='DIALOG'||r.type==='childList'&&(r.target.closest?.('dialog[open]')||Array.from(r.addedNodes).some(n=>n.nodeType===1&&(n.tagName==='DIALOG'||n.querySelector?.('dialog[open]'))))))schedule();}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
 mobile.addEventListener('change',schedule);schedule();
})();
