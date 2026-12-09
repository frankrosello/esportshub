/* Collapsible navigation preview. Existing routes, role gates and search stay authoritative. */
(()=>{
 const shell=document.getElementById('dashboardShell'),sidebar=document.getElementById('sidebar');if(!shell||!sidebar)return;
 const navigation=sidebar.querySelector('.eh-sidebar-navigation'),links=new Map([...navigation.querySelectorAll('[data-screen]')].map(link=>[link.dataset.screen,link]));
 navigation.replaceChildren();
 const groups=[['Workspace',['dashboard','teams','schedule','availability','reports']],['Community',['messages','concerns','analysis','invitations']],['Management',['members','matchsync','settings']]].map(([label,pages])=>{const heading=document.createElement('div');heading.className='nav-heading';heading.textContent=label;const nav=document.createElement('nav');nav.className='nav';nav.setAttribute('aria-label',label+' Navigation');pages.forEach(page=>{if(links.has(page))nav.append(links.get(page));});navigation.append(heading,nav);return{heading,nav};});
 function syncGroups(){for(const {heading,nav}of groups)heading.hidden=![...nav.children].some(link=>!link.hidden&&!link.classList.contains('hidden'));for(const link of links.values()){const label=link.querySelector(':scope>span:not(.eh-concern-unread)')?.textContent.trim()||link.dataset.screen;if(link.getAttribute('aria-label')!==label)link.setAttribute('aria-label',label);if(link.classList.contains('active'))link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');}fitNavigation();}
 const groupObserver=new MutationObserver(syncGroups);for(const link of links.values())groupObserver.observe(link,{attributes:true,attributeFilter:['class','hidden'],childList:true,subtree:true,characterData:true});syncGroups();
 function fitNavigation(){const visible=[...links.values()].filter(link=>link.getClientRects().length);if(!visible.length||!navigation.clientHeight)return;const overhead=groups.reduce((sum,{heading})=>{const style=getComputedStyle(heading);return sum+(heading.hidden?0:heading.offsetHeight+(parseFloat(style.marginTop)||0)+(parseFloat(style.marginBottom)||0));},12);const size=Math.max(24,Math.min(42,Math.floor((navigation.clientHeight-overhead)/visible.length)));const value=size+'px';if(sidebar.style.getPropertyValue('--eh-nav-row')!==value)sidebar.style.setProperty('--eh-nav-row',value);sidebar.classList.toggle('eh-sidebar-dense',size<34);}
 new ResizeObserver(fitNavigation).observe(navigation);
 const mobile=matchMedia('(max-width:900px)'),key='eh_sidebar_collapsed',brand=sidebar.querySelector('.brand'),header=document.createElement('div');header.className='eh-sidebar-header';brand.before(header);header.append(brand);
 const mark=document.createElement('span');mark.className='eh-sidebar-mark';mark.setAttribute('aria-hidden','true');brand.append(mark);
 const toggle=document.createElement('button');toggle.type='button';toggle.id='sidebarCollapse';toggle.className='eh-sidebar-collapse';toggle.setAttribute('aria-controls','sidebar');toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="m18.75 4.5-7.5 7.5 7.5 7.5m-6-15L5.25 12l7.5 7.5"/></svg>';header.append(toggle);
 const search=sidebar.ownerDocument.querySelector('.hud-global-search');if(search){search.classList.add('eh-sidebar-search');header.after(search);}
 let collapsed=false;try{collapsed=localStorage.getItem(key)==='1';}catch{}
 const tip=document.createElement('div');tip.id='sidebarTooltip';tip.className='eh-sidebar-tooltip';tip.setAttribute('role','tooltip');tip.setAttribute('popover','manual');document.body.append(tip);let tipTarget;
 function hideTip(){if(tipTarget){tipTarget.removeAttribute('aria-describedby');tipTarget=null;}if(tip.matches(':popover-open'))tip.hidePopover();}
 function sync(){shell.classList.toggle('eh-sidebar-collapsed',collapsed&&!mobile.matches);toggle.setAttribute('aria-expanded',String(!collapsed));toggle.setAttribute('aria-label',collapsed?'Expand Sidebar':'Collapse Sidebar');hideTip();requestAnimationFrame(fitNavigation);}
 function setCollapsed(value){collapsed=value;try{localStorage.setItem(key,value?'1':'0');}catch{}setAccountMenu(false);sync();}
 toggle.onclick=()=>setCollapsed(!collapsed);mobile.addEventListener('change',()=>{sync();setMobileNav(false);});sync();
 const logout=document.getElementById('logout'),accountArea=sidebar.querySelector('.eh-account-area');
 const settingsLink=links.get('settings');settingsLink.querySelector('svg').outerHTML='<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" aria-hidden="true" data-slot="icon">\n  <path stroke-linecap="round" stroke-linejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z"/>\n  <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"/>\n</svg>';
 logout.setAttribute('aria-label','Sign out');logout.title='Sign out';
 // Keep the original icon and authenticated sign-out handler in the shared profile menu.
 const sessionMenu=document.querySelector('#accountDropup .eh-mini-session');
 if(sessionMenu&&logout.parentElement!==sessionMenu)sessionMenu.append(logout);
 logout.classList.remove('eh-btn','eh-settings-signout','eh-desktop-logout');
 // Keep Settings in the scrollable navigation on mobile, and in the footer on desktop.
 const settingsGroup=groups[groups.length-1].nav;
 function placeSettings(){
  settingsLink.classList.toggle('eh-footer-settings',!mobile.matches);
  const target=mobile.matches?settingsGroup:(document.getElementById('sidebarVoiceActions')||accountArea);
  if(settingsLink.parentElement!==target)target.append(settingsLink);
  syncGroups();
 }
 mobile.addEventListener('change',placeSettings);
 placeSettings();
 requestAnimationFrame(fitNavigation);
 function showTip(target){if(mobile.matches||(!collapsed&&target!==toggle))return;const label=target===toggle?toggle.getAttribute('aria-label'):target===search?.querySelector('.hud-search-toggle')?'Search':target.id==='openSelfProfile'?'Your Profile':target.querySelector('span')?.textContent.trim()||target.getAttribute('aria-label');if(!label)return;hideTip();tip.textContent=label;tipTarget=target;target.setAttribute('aria-describedby',tip.id);tip.showPopover();const rect=target.getBoundingClientRect(),height=tip.getBoundingClientRect().height;tip.style.left=(sidebar.getBoundingClientRect().right+10)+'px';tip.style.top=Math.max(8,Math.min(innerHeight-height-8,rect.top+(rect.height-height)/2))+'px';}
 for(const target of [...sidebar.querySelectorAll('.nav-link'),toggle,search?.querySelector('.hud-search-toggle'),document.getElementById('openSelfProfile')].filter(Boolean)){if(target.matches('.nav-link')&&!target.getAttribute('aria-label'))target.setAttribute('aria-label',target.textContent.trim());target.addEventListener('mouseenter',()=>showTip(target));target.addEventListener('focus',()=>showTip(target));target.addEventListener('mouseleave',hideTip);target.addEventListener('blur',hideTip);target.addEventListener('click',hideTip);}
 const actions=document.querySelector('.top-actions'),roles=document.getElementById('roleViewControls'),select=document.getElementById('roleViewSelect');
 const settings=document.querySelector('[data-settings-panel="dashboard"]');if(settings){roles.classList.add('eh-settings-role-control');const help=document.createElement('p');help.className='eh-muted';help.textContent='Choose which assigned role to use throughout EsportsHub.';roles.append(help);roles.querySelector('label').textContent='VIEW AS ROLE';settings.append(roles);}
 let hovered=false;function floatState(){shell.classList.toggle('eh-floating-compact',scrollY>80&&!hovered&&!actions.contains(document.activeElement));select.title='View As: '+(select.selectedOptions[0]?.textContent||'All Roles');}
 actions.addEventListener('mouseenter',()=>{hovered=true;floatState();});actions.addEventListener('mouseleave',()=>{hovered=false;floatState();});actions.addEventListener('focusin',floatState);actions.addEventListener('focusout',()=>requestAnimationFrame(floatState));window.addEventListener('scroll',floatState,{passive:true});select.addEventListener('change',floatState);floatState();
 // Header actions stay in normal layout; floating notifications never move page content.
 const actionSelector=':scope>:is(button,a.eh-btn,.hud-page-actions,.eh-team-picker,.hud-team-header-selector,#reportComposer)';
 function arrangeHeading(heading){if(heading.classList.contains('eh-dashboard-heading'))return;const items=[...heading.querySelectorAll(actionSelector)];if(!items.length)return;let group=heading.querySelector(':scope>.eh-page-heading-actions');if(!group){group=document.createElement('div');group.className='eh-page-heading-actions';heading.append(group);}for(const item of items){item.classList.remove('eh-float-clearance');item.removeAttribute('data-float-clearance');item.style.removeProperty('--eh-float-clearance');group.append(item);}}
 for(const heading of document.querySelectorAll('[data-panel]>.eh-heading')){arrangeHeading(heading);new MutationObserver(()=>arrangeHeading(heading)).observe(heading,{childList:true});}
 sidebar.querySelector('.eh-sidebar-navigation').addEventListener('scroll',hideTip,{passive:true});window.addEventListener('resize',hideTip);document.addEventListener('keydown',event=>{if(event.key==='Escape')hideTip();});
 document.addEventListener('eh-open-sidebar-search',()=>{hideTip();if(mobile.matches)setMobileNav(true);else if(collapsed)setCollapsed(false);});

 // Mobile drawer directional navigation. Search keeps native text editing only when entered.
 const menuButton=document.getElementById('menuButton');
 const searchInput=search?.querySelector('input');
 let dpadSearch=false, wasOpen=false, drawerEntry=false, drawerClosing=false;
 const drawerOpen=()=>mobile.matches&&sidebar.classList.contains('open');
 // Keep an overlay-only history entry above the current route. The portal already
 // handles normal page history, so do not create a second page routing system.
 const originalMobileNav=setMobileNav;
 function closeDrawerFromHistory(){drawerEntry=false;drawerClosing=false;originalMobileNav(false);}
 setMobileNav=function(open){
   if(open&&mobile.matches&&!drawerOpen()){
     if(!history.state?.ehDrawer){history.pushState({...history.state,ehDrawer:true},'',location.href);}
     drawerEntry=true;
   }else if(!open&&drawerEntry&&history.state?.ehDrawer&&!drawerClosing){
     // Explicit close: remove the overlay entry, not the underlying page.
     drawerClosing=true;originalMobileNav(false);history.back();return;
   }
   originalMobileNav(open);
 };
 window.addEventListener('popstate',event=>{
   if(drawerEntry||drawerClosing){
     closeDrawerFromHistory();
     // The hash did not change when backing out of the drawer.
     // Let the site's route restore run only for a genuine page change.
     if((location.hash||'#dashboard').slice(1)===s.currentPage)event.stopImmediatePropagation();
   }else if(event.state?.ehDrawer&&mobile.matches){
     drawerEntry=true;originalMobileNav(true);event.stopImmediatePropagation();
   }
 },true);
 const visible=el=>!!el&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden'&&!el.closest('[hidden],.hidden,[inert]')&&!el.disabled;
 function targets(){
   return [...sidebar.querySelectorAll('button,a[href],input,select,textarea')]
     .filter(el=>visible(el)&&el.tabIndex>=0&&!el.closest('.hud-global-search-results')&&
       (el!==searchInput||!visible(search?.querySelector('.hud-search-toggle'))));
 }
 function focusNav(el){
   if(!el)return;
   dpadSearch=false;
   el.focus({preventScroll:true});
   el.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 function stepNav(delta,from=document.activeElement){
   const list=targets();if(!list.length)return;
   const i=list.indexOf(from);
   focusNav(list[i<0?(delta>0?0:list.length-1):Math.max(0,Math.min(list.length-1,i+delta))]);
 }
 // Route changes use the existing portal go() function. Replace the overlay
 // entry with the destination rather than leaving it between page history entries.
 const originalGo=go;
 go=function(page,options){
   if(drawerEntry&&history.state?.ehDrawer&&!options?.fromHistory){
     drawerEntry=false;drawerClosing=false;
     const push=history.pushState;
     history.replaceState({...history.state,ehDrawer:false},'',location.href);
     history.pushState=function(state,title,url){history.replaceState({...state,ehDrawer:false},title,url);};
     try{return originalGo(page,options);}finally{history.pushState=push;}
   }
   return originalGo(page,options);
 };
 const focusStyle=document.createElement('style');
 focusStyle.textContent='@media(max-width:900px){#sidebar.open :is(a,button,input,select):focus-visible{outline:2px solid currentColor;outline-offset:-2px;}}';
 document.head.append(focusStyle);
 new MutationObserver(()=>{
   const open=drawerOpen();sidebar.inert=mobile.matches&&!open;if(open===wasOpen)return;wasOpen=open;dpadSearch=false;
   if(open){requestAnimationFrame(()=>{if(drawerOpen()&&!sidebar.contains(document.activeElement))focusNav(visible(sidebar.querySelector('.nav-link.active'))?sidebar.querySelector('.nav-link.active'):targets()[0]);});}
   else{if(sidebar.contains(document.activeElement))menuButton?.focus({preventScroll:true});}
 }).observe(sidebar,{attributes:true,attributeFilter:['class']});
 sidebar.inert=mobile.matches&&!drawerOpen();
 mobile.addEventListener('change',()=>{sidebar.inert=mobile.matches&&!drawerOpen();});
 searchInput?.addEventListener('pointerdown',()=>{dpadSearch=true;});
 searchInput?.addEventListener('input',()=>{dpadSearch=true;});
 sidebar.addEventListener('focusout',e=>{if(e.target===searchInput&&e.relatedTarget!==searchInput)dpadSearch=false;});
 // Legacy feature-phone soft keys may arrive as numeric codes or on keyup only.
 const softNames={left:['softleft','soft1','leftsoftkey','lsk','sl','softkeyleft','softkey1','vk_soft_left'],right:['softright','soft2','rightsoftkey','rsk','sr','softkeyright','softkey2','vk_soft_right']};
 function softSide(e){
   const names=[e.key,e.code,e.keyIdentifier].map(v=>String(v||'').toLowerCase());
   if(names.some(v=>softNames.left.includes(v)))return 'left';
   if(names.some(v=>softNames.right.includes(v)))return 'right';
   const numbers=[e.keyCode,e.which];
   if(numbers.some(v=>[112,57345].includes(v))&&(!e.key||['Unidentified','F1'].includes(e.key)))return 'left';
   if(numbers.some(v=>[113,57346].includes(v))&&(!e.key||['Unidentified','F2'].includes(e.key)))return 'right';
   // Common legacy negative soft-key values are candidates, not device-verified.
   if(numbers.includes(-6))return 'left';
   if(numbers.includes(-7))return 'right';
   return null;
 }
 const softPress={left:null,right:null};
 function handleSoft(e){
   if(!mobile.matches||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||document.querySelector('dialog[open]')||!visible(menuButton))return;
   const side=softSide(e);
   if(!side)return;
   const previous=softPress[side],now=Date.now();
   // Do not consume native right/back behavior outside the drawer.
   if(side==='right'&&!drawerOpen()&&!(previous&&previous.handled&&now-previous.at<1000&&e.type!=='keydown'))return;
   if(e.defaultPrevented)return;
   e.preventDefault();e.stopImmediatePropagation();
   if(e.type==='keyup'){
     softPress[side]=null;
     if(previous&&previous.handled&&now-previous.at<10000)return;
   }else if(e.type==='keypress'){
     if(previous&&previous.handled&&now-previous.at<1000)return;
     softPress[side]={at:now,handled:true};
   }else{
     if(e.repeat)return;
     if(previous&&previous.handled&&now-previous.at<120)return;
     softPress[side]={at:now,handled:true};
   }
   if(side==='left'){if(!drawerClosing)setMobileNav(!drawerOpen());}
   else if(dpadSearch&&document.activeElement===searchInput){
     searchInput.blur();focusNav(visible(search?.querySelector('.hud-search-toggle'))?search.querySelector('.hud-search-toggle'):sidebar.querySelector('.nav-link.active')||targets()[0]);
   }else if(drawerOpen()){setMobileNav(false);menuButton.focus();}
 }
 for(const type of ['keydown','keypress','keyup'])window.addEventListener(type,handleSoft,true);
 window.addEventListener('blur',()=>{softPress.left=softPress.right=null;});
 document.addEventListener('keydown',e=>{
   if(!drawerOpen()||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
   const active=document.activeElement, key=e.key, inSearch=active===searchInput;
   if((key==='Escape'||key==='BrowserBack'||key==='GoBack'||key==='Backspace')&&inSearch&&!(key==='Backspace'&&dpadSearch)){
     e.preventDefault();e.stopImmediatePropagation();
     if(dpadSearch){dpadSearch=false;searchInput.blur();focusNav(visible(search?.querySelector('.hud-search-toggle'))?search.querySelector('.hud-search-toggle'):sidebar.querySelector('.nav-link.active')||targets()[0]);}
     else{setMobileNav(false);menuButton?.focus();}
     return;
   }
   if(['Escape','BrowserBack','GoBack','Backspace'].includes(key)&&!active?.matches('input,textarea,[contenteditable=true]')){
     e.preventDefault();e.stopImmediatePropagation();setMobileNav(false);return;
   }
   if(key==='Enter'&&inSearch&&!dpadSearch){e.preventDefault();e.stopImmediatePropagation();dpadSearch=true;searchInput.select();return;}
   if(inSearch&&dpadSearch){
     if(key==='ArrowUp'||key==='ArrowDown'){
       const options=[...search.querySelectorAll('[role=option]')].filter(visible);
       const selected=options.findIndex(el=>el.getAttribute('aria-selected')==='true');
       if(!options.length||(key==='ArrowUp'&&selected<=0)||(key==='ArrowDown'&&selected===options.length-1)){
         e.preventDefault();e.stopImmediatePropagation();const anchor=visible(search?.querySelector('.hud-search-toggle'))?search.querySelector('.hud-search-toggle'):searchInput;searchInput.blur();stepNav(key==='ArrowDown'?1:-1,anchor);
       }
     }
     return;
   }
   if(active?.matches('textarea,select,input:not([type=search]),[contenteditable=true]'))return;
   if(!['ArrowUp','ArrowDown','Home','End','Tab'].includes(key))return;
   e.preventDefault();e.stopImmediatePropagation();
   const list=targets();if(!list.length)return;
   if(key==='Home'||key==='End'){focusNav(list[key==='Home'?0:list.length-1]);return;}
   if(key==='Tab'){const i=list.indexOf(active);focusNav(list[i<0?(e.shiftKey?list.length-1:0):(i+(e.shiftKey?-1:1)+list.length)%list.length]);return;}
   stepNav(key==='ArrowDown'?1:-1,active);
 },true);

})();
