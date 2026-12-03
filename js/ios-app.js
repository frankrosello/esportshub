'use strict';
(function(){
 const standalone=()=>window.navigator.standalone===true||window.matchMedia('(display-mode: standalone)').matches;
 const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const root=document.documentElement;
 const iphone=/iPhone|iPod/i.test(navigator.userAgent);
 if(iphone){root.dataset.iphone='true';const measure=()=>{const header=document.querySelector('#dashboardShell .topbar');if(header&&header.getBoundingClientRect().height>0){const value=Math.ceil(header.getBoundingClientRect().height)+'px';if(root.style.getPropertyValue('--eh-iphone-header-height')!==value)root.style.setProperty('--eh-iphone-header-height',value);}};const watch=()=>{const header=document.querySelector('#dashboardShell .topbar');if(header&&typeof ResizeObserver==='function')new ResizeObserver(measure).observe(header);measure();};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch,{once:true});else watch();window.addEventListener('resize',measure);window.addEventListener('pageshow',measure);document.addEventListener('eh-page-changed',()=>requestAnimationFrame(measure));}
 function mode(){root.dataset.appDisplay=standalone()?'standalone':'browser';}
 mode();
 window.addEventListener('pageshow',mode);
 const query=window.matchMedia('(display-mode: standalone)');
 if(query.addEventListener)query.addEventListener('change',mode);
 function installGuide(){
  if(document.getElementById('ehInstallGuide'))return;
  const dialog=document.createElement('dialog');dialog.id='ehInstallGuide';dialog.className='eh-panel eh-ios-install-guide';dialog.setAttribute('aria-labelledby','ehInstallTitle');
  const header=document.createElement('div');header.className='eh-ios-install-heading';
  const icon=document.createElement('img');icon.src='assets/app-icon-180.png';icon.alt='';icon.width=56;icon.height=56;
  const copy=document.createElement('div'),title=document.createElement('h2');title.id='ehInstallTitle';title.textContent='Install EsportsHub';copy.append(title);
  const note=document.createElement('p');note.className='eh-muted';note.textContent='Open EsportsHub directly from your Home Screen.';copy.append(note);header.append(icon,copy);
  const list=document.createElement('ol');
  for(const step of ['Open EsportsHub in Safari.','Tap Share, then choose Add to Home Screen.','Keep the name EsportsHub. If available, leave Open as Web App enabled, then tap Add.','Launch EsportsHub from its icon and sign in if requested.']){const item=document.createElement('li');item.textContent=step;list.append(item);}
  const done=document.createElement('button');done.className='eh-btn';done.type='button';done.textContent='Done';done.onclick=()=>dialog.close();dialog.append(header,list,done);document.body.append(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
 }
 function addButton(target){if(!target||target.querySelector('[data-eh-install]'))return;const button=document.createElement('button');button.type='button';button.dataset.ehInstall='true';button.className='eh-btn tiny eh-ios-install-button';button.textContent='Add EsportsHub to Home Screen';button.onclick=installGuide;target.append(button);}
 if(!ios||standalone())return;
 function mount(){addButton(document.querySelector('.eh-login-footer'));addButton(document.querySelector('#settings-panel-account')||document.querySelector('[data-settings-panel="account"]'));}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
 document.addEventListener('eh-page-changed',mount);
})();