'use strict';
'use strict';
// One base URL for every application entry point and authentication destination.
(function () {
  if(window.EsportsHubRoutes)return;
  const here = new URL(window.location.href);
  const root = here.hostname === 'frankrosello.github.io'
    ? new URL('https://frankrosello.github.io/esportshub/')
    : new URL('./', here);
  function home({invite='', auth='', hash=''}={}) {
    const url = new URL(auth?'signin.html':'index.html', root);
    if (invite) url.searchParams.set('invite', invite);
    if (auth) url.searchParams.set('auth', auth);
    if (hash) url.hash = hash;
    return url.href;
  }
  // Canonicalize directory visits without discarding Clerk callback parameters,
  // invitation tokens, authentication mode, or the selected dashboard section.
  if(here.pathname===root.pathname||here.pathname===root.pathname.replace(/\/$/,'')){
    const canonical=new URL('index.html',root);
    canonical.search=here.search;
    canonical.hash=here.hash;
    window.history.replaceState(null,'',canonical.href);
  }
  // Legacy auth links enter the dedicated sign-in page once; Clerk's own hash stays intact.
  if(here.searchParams.has('auth')&&(here.pathname.endsWith('/index.html')||here.pathname===root.pathname||here.pathname===root.pathname.replace(/\/$/,''))){
    const destination=new URL('signin.html',root);destination.search=here.search;destination.hash=here.hash;window.location.replace(destination.href);
  }
  function clerkOptions(returnUrl=home(), invite='') {
    return {
      signInUrl:home({invite,auth:'signin'}),
      signUpUrl:home({invite,auth:'signup'}),
      signInForceRedirectUrl:returnUrl,
      signInFallbackRedirectUrl:returnUrl,
      signUpForceRedirectUrl:returnUrl,
      signUpFallbackRedirectUrl:returnUrl,
      afterSignOutUrl:returnUrl,
      afterMultiSessionSingleSignOutUrl:returnUrl
    };
  }
  window.EsportsHubRoutes=Object.freeze({root:root.href,home,clerkOptions,
    page:name=>new URL(name,root).href});
})();

'use strict';
const $=id=>document.getElementById(id);
const API_ORIGIN='https://esportshub-api.frankierose212005.workers.dev';
try{localStorage.removeItem('eh_live_api');}catch{}
function apiUrl(path){if(typeof path!=='string'||!path.startsWith('/')||path.startsWith('//')||path.includes('\\'))throw Error('Invalid API path');const url=new URL(path,API_ORIGIN);if(url.origin!==API_ORIGIN||url.username||url.password)throw Error('Untrusted API destination');return url.href;}
const s={api:API_ORIGIN,me:null,games:[],teams:[],team:null,slots:new Set(),clerkReady:false,rendering:false};
const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let noticeTimer,appToastState;
function notify(msg,error=false){
 clearTimeout(noticeTimer);if(appToastState){appToastState.animation?.cancel();appToastState=null;}
 const legacy=$('notice');if(legacy){legacy.textContent='';legacy.hidden=true;}if(!msg){const existing=$('appToast');if(existing?.matches(':popover-open'))existing.hidePopover();return;}
 let toast=$('appToast');if(!toast){toast=document.createElement('aside');toast.id='appToast';toast.className='eh-app-toast';toast.setAttribute('popover','manual');toast.setAttribute('aria-label','App Notification');document.body.append(toast);}
 toast.replaceChildren();toast.dataset.kind=error?'error':'info';
 const content=schEl('div','eh-toast-content'),title=schEl('strong','',error?'Action Needed':'EsportsHub'),message=schEl('p','',String(msg));content.setAttribute('role',error?'alert':'status');content.setAttribute('aria-live',error?'assertive':'polite');content.append(title,message);
 const close=decorateIconAction(schEl('button','',''),'Dismiss Notification','close');close.type='button';const progress=schEl('div','eh-toast-countdown');progress.setAttribute('aria-hidden','true');toast.append(content,close,progress);
 const state={remaining:error?8000:5000,started:performance.now(),paused:new Set(),animation:null};appToastState=state;
 const dismiss=()=>{if(appToastState!==state)return;clearTimeout(noticeTimer);state.animation?.cancel();toast.hidePopover();appToastState=null;};close.onclick=dismiss;
 const pause=reason=>{if(appToastState!==state)return;if(!state.paused.size){state.remaining=Math.max(0,state.remaining-(performance.now()-state.started));clearTimeout(noticeTimer);state.animation?.pause();}state.paused.add(reason);};
 const resume=reason=>{if(appToastState!==state)return;state.paused.delete(reason);if(!state.paused.size){state.started=performance.now();state.animation?.play();noticeTimer=setTimeout(dismiss,state.remaining);}};
 toast.onmouseenter=()=>pause('hover');toast.onmouseleave=()=>resume('hover');toast.onfocusin=()=>pause('focus');toast.onfocusout=event=>{if(!toast.contains(event.relatedTarget))resume('focus');};toast.onkeydown=event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dismiss();}};
 toast.showPopover();if(!matchMedia('(prefers-reduced-motion: reduce)').matches)state.animation=progress.animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration:state.remaining,fill:'forwards'});noticeTimer=setTimeout(dismiss,state.remaining);
}

let activeViewRole='';let assignedRoles=[];
const admin=()=>s.me?.roles.some(m=>m.role==='admin');
const managesGame=id=>admin()||s.me?.roles.some(m=>m.role==='game_manager'&&m.game_id===id);
function decorateIconAction(button,label,kind='edit'){const paths={"edit": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10\"/>", "add": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M12 4.5v15m7.5-7.5h-15\"/>", "close": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M6 18 18 6M6 6l12 12\"/>", "trash": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0\"/>", "restricted": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z\"/>"};button.classList.add('eh-icon-action');button.title=label;button.setAttribute('aria-label',label);button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">'+paths[kind]+'</svg>';return button;}
function canEditMapPool(team,roles=s.me?.roles||[]){return !!team&&roles.some(m=>m.role==='admin'||m.role==='game_manager'&&m.game_id!=null&&team.game_id!=null&&String(m.game_id)===String(team.game_id));}
function highestAccountRole(roles){const priority=['admin','game_manager','team_manager','coach','captain','player','guest'];return priority.find(role=>roles.some(m=>m.role===role))||'member';}
function usesPlayerNavigation(roles,activeRole){return activeRole==='player'||roles.some(m=>m.role==='player')&&!roles.some(m=>['admin','game_manager','team_manager','coach','captain'].includes(m.role));}
function assignmentPresentation(m){if(m.role==='sub'||m.role==='player'&&m.roster_status==='sub')return {label:'Substitute',kind:'sub'};if(m.role==='player')return {label:m.team_id&&m.roster_status==='starter'?'Starter':'Player',kind:'starter'};return {label:roleLabel(m.role||'member'),kind:'staff'};}
function createRoleBadge(m){const view=assignmentPresentation(m),badge=schEl('span','eh-roster-role-tag hud-role-chip is-'+view.kind,view.label);badge.dataset.role=m.role;return badge;}
function profileTeamRoles(uid,team,roster,memberships){const rows=roster.filter(m=>String(m.user_id||m.id)===String(uid)).map(m=>({...m,team_id:team?.id||m.team_id})),scope=m=>!team||m.team_id===team.id||!m.team_id&&(!m.game_id||m.game_id===team.game_id);for(const m of memberships.filter(scope))if(!rows.some(row=>row.role===m.role&&row.team_id===m.team_id))rows.push(m);const seen=new Set();return rows.filter(m=>{const key=m.role+'|'+(m.team_id||m.game_id||'');if(seen.has(key))return false;seen.add(key);return true;});}
function paintProfileRankBadge(target,profile={}){
 if(!target)return;target.replaceChildren();target.hidden=true;target.removeAttribute('title');target.removeAttribute('aria-label');target.removeAttribute('role');
 const account=(profile.game_usernames||[]).find(row=>String(row.game_id)===String(profile.main_game_id)),gameName=account?.game_name||(s.games.find(game=>String(game.id)===String(profile.main_game_id))||{}).name;
 if(!account||!window.EsportsHubPlayerGames?.overwatch(gameName))return;const svg=window.EsportsHubPlayerGames.icon(account.rank);if(!svg)return;
 const label=[gameName,account.rank,account.role].filter(Boolean).join(' · ');target.innerHTML=svg;target.title=label;target.setAttribute('aria-label',label);target.setAttribute('role','img');target.hidden=false;
}
function paintProfileRoles(uid,profile={}){const memberships=String(uid)===String(s.me?.user.id)?assignedRoles:(profile.roles||directory.find(user=>String(user.id)===String(uid))?.roles||[]),records=profileTeamRoles(uid,s.team,s.teamMembers||[],memberships);if(records.length)$('pdRole').replaceChildren(...records.map(createRoleBadge));}
function memberAssignmentSelection(role,teamId,gameId,membershipId){if(role==='sub'&&!teamId)throw Error('Choose a team for this substitute.');return {assignment:{membershipId:membershipId?Number(membershipId):null,role:role==='sub'?'player':role,teamId:teamId||null,gameId:gameId||null},lineup:teamId&&(role==='sub'||role==='player')?(role==='sub'?'sub':'starter'):null};}
const managesTeam=t=>managesGame(t.game_id)||s.me?.roles.some(m=>['captain','team_manager','coach'].includes(m.role)&&m.team_id===t.id);
const guestTeam=t=>!!t&&!managesTeam(t)&&!s.me?.roles.some(m=>['player','captain'].includes(m.role)&&m.team_id===t.id);
const canCreateEvents=team=>!!team&&(managesTeam(team)||s.me?.roles.some(m=>m.role==='player'&&m.team_id===team.id));
const canWriteReports=team=>!!team&&(managesTeam(team)||s.me?.roles.some(m=>m.role==='player'&&m.team_id===team.id));
const canEditReport=(report,team)=>canWriteReports(team)&&(managesTeam(team)||report.can_edit===true||report.created_by===s.me?.user.id);
const EASTERN_ZONE='America/New_York';
function easternParts(value){return Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:EASTERN_ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value)).map(p=>[p.type,p.value]));}
function easternDay(value){const p=easternParts(value);return `${p.year}-${p.month}-${p.day}`;}
function easternClock(value){const p=easternParts(value);return `${p.hour}:${p.minute}`;}
function easternWallDate(value){const p=easternParts(value);return new Date(Number(p.year),Number(p.month)-1,Number(p.day),Number(p.hour),Number(p.minute));}
function fromEasternInput(day,time){
 const target=Date.parse(`${day}T${time}:00Z`);if(!Number.isFinite(target))throw Error('Choose a valid Eastern date and time');
 const matches=[];for(const offset of [4,5]){const candidate=new Date(target+offset*3600000);if(easternDay(candidate)===day&&easternClock(candidate)===time)matches.push(candidate);}
 if(!matches.length)throw Error('This Eastern time does not exist because of daylight saving time. Choose another time.');
 if(matches.length>1)throw Error('This Eastern time occurs twice when daylight saving time ends. Choose a time outside the repeated hour.');
 return matches[0];
}
const fmt=date=>{const d=new Date(date);return isNaN(d)?'Date unavailable':d.toLocaleString('en-US',{timeZone:EASTERN_ZONE,month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true,timeZoneName:'short'});};
async function requestApi(path,method='GET',body){const token=await window.Clerk?.session?.getToken();if(!token)throw Error('Sign in with Clerk first');const r=await fetch(apiUrl(path),{method,cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',headers:{Authorization:`Bearer ${token}`,...(activeViewRole&&path!=='/me'?{'X-View-Role':activeViewRole}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});const data=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(Error(data.error||`API request failed (${r.status})`),{status:r.status});return data;}
// Session-only profile cache: instant repeat opens and background revalidation.
const profileReads=new Map();let profileCacheGeneration=0;
const PROFILE_FRESH_MS=60000,PROFILE_MAX_AGE_MS=600000,PROFILE_CACHE_LIMIT=100;
function profileScope(){return [window.Clerk?.user?.id||'',activeViewRole].join('|');}
function clearProfileReads(){profileCacheGeneration++;profileReads.clear();clearProfileImages();}
function profileCacheNotice(path,data,error){document.dispatchEvent(new CustomEvent('eh-profile-cache',{detail:{path,data,error,scope:profileScope()}}));}
function profileCacheFetch(path,key,entry){
 if(entry.pending)return entry.pending;
 const generation=profileCacheGeneration;
 const promise=requestApi(path).then(data=>{
  if(generation===profileCacheGeneration&&profileReads.get(key)===entry){entry.data=data;entry.fetchedAt=Date.now();entry.expires=Date.now()+PROFILE_MAX_AGE_MS;profileCacheNotice(path,data,null);}
  return data;
 },error=>{if(generation===profileCacheGeneration&&profileReads.get(key)===entry){if([401,403,404].includes(error.status)){profileReads.delete(key);clearProfileImages();profileCacheNotice(path,null,error);}else if(!entry.data)profileReads.delete(key);}throw error;}).finally(()=>{if(entry.pending===promise)entry.pending=null;});
 entry.pending=promise;return promise;
}
async function api(path,method='GET',body){
 if(method!=='GET'){const changesProfile=['/me/profile','/me/player-games','/me/banner','/me/bio-gif','/me/onboarding/complete'].includes(path);if(changesProfile)clearProfileReads();try{return await requestApi(path,method,body);}finally{if(changesProfile)clearProfileReads();}}
 if(!/^\/profile\/[^/]+$/.test(path))return requestApi(path,method,body);
 const key=profileScope()+'|'+path,now=Date.now();let entry=profileReads.get(key);
 if(entry){profileReads.delete(key);profileReads.set(key,entry);if(entry.data&&entry.expires>now){if(now-entry.fetchedAt>=PROFILE_FRESH_MS)void profileCacheFetch(path,key,entry).catch(()=>{});return entry.data;}if(entry.pending)return entry.pending;}
 entry={data:null,pending:null,fetchedAt:0,expires:0};profileReads.set(key,entry);
 while(profileReads.size>PROFILE_CACHE_LIMIT)profileReads.delete(profileReads.keys().next().value);
 return profileCacheFetch(path,key,entry);
}

// Synchronous reads let already-authorized profile views paint before any await.
function cachedProfile(uid){const entry=profileReads.get(profileScope()+'|/profile/'+encodeURIComponent(uid));return entry?.data&&entry.expires>Date.now()?entry.data:null;}
function updateCachedProfile(uid,patch){
 const path='/profile/'+encodeURIComponent(uid),key=profileScope()+'|'+path,entry=profileReads.get(key);if(!entry?.data){profileReads.delete(key);return false;}
 const data={...entry.data,...patch,customization:{...entry.data.customization,...patch.customization}};
 // Replace the entry so an older in-flight refresh cannot overwrite the save.
 profileReads.set(key,{data,pending:null,fetchedAt:Date.now(),expires:Date.now()+PROFILE_MAX_AGE_MS});profileCacheNotice(path,data,null);return true;
}
async function warmProfile(uid){if(!uid||!s.me)return;const scope=profileScope();try{const profile=await api('/profile/'+encodeURIComponent(uid));if(scope!==profileScope())return;if(profile.banner==='upload')void bannerBlobUrl(uid).catch(()=>{});if(trustedAvatar(profile.image_url)){const image=new Image();image.referrerPolicy='no-referrer';image.src=profile.image_url;}}catch{/* Opening the profile surfaces any access or network error. */}}
document.addEventListener('pointerover',event=>{const button=event.target.closest('[data-profile],#openSelfProfile');if(button&&!button.contains(event.relatedTarget))void warmProfile(button.dataset.profile||s.me?.user.id);},{passive:true});
document.addEventListener('focusin',event=>{const button=event.target.closest('[data-profile],#openSelfProfile');if(button)void warmProfile(button.dataset.profile||s.me?.user.id);});

function listOptions(el,items,label){el.innerHTML=items.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(label(t))}</option>`).join('');}
function selectedLabel(){return s.team?`${s.team.game_name} / ${s.team.name}`:'Select a team under Teams first';}
function go(page,{fromHistory=false}={}){const screens=['dashboard','teams','schedule','availability','reports','concerns','invitations','members','settings','matchsync','analysis','messages','faceithistory'];if(!screens.includes(page))page='dashboard';if(guestOnly()&&!['dashboard','teams','invitations','settings','messages'].includes(page))page='dashboard';if(guestTeam(s.team)&&['reports','concerns','availability','analysis'].includes(page))page='teams';if(!s.me&&page!=='dashboard')page='dashboard';if(page==='members'&&guestOnly())page='invitations';if(page==='members'&&usesPlayerNavigation(s.me?.roles||[],activeViewRole))page='invitations';if(page==='invitations')configureGuestInvitations();if(page==='availability'&&s.currentPage!=='availability'){storeAvailabilityDraft();s.avEditing=false;renderTeamAvailability();}if(page==='matchsync'&&!canViewOrganization())page='dashboard';if(page==='matchsync'&&document.querySelector('[data-org-tab="sync"]')?.getAttribute('aria-selected')==='true')renderMatchSyncPage();document.querySelectorAll('[data-panel]').forEach(x=>x.classList.toggle('hidden',x.dataset.panel!==page));document.querySelectorAll('[data-screen]').forEach(x=>x.classList.toggle('active',x.dataset.screen===page));$('breadcrumbCurrent').textContent=({dashboard:'Dashboard',teams:'Teams',schedule:'Schedule',availability:'Availability',reports:'Notes',concerns:'Team Concerns',invitations:'Invitations',members:'Members',settings:'Settings',matchsync:'Organization',analysis:'Workshop Analysis',messages:'Messages',faceithistory:'FACEIT Past Seasons'})[page];document.querySelectorAll('.eh-selected').forEach(x=>x.textContent=selectedLabel());const destination=new URL(routes.home());destination.search=new URL(location.href).search;destination.searchParams.delete('auth');destination.hash=page;if(destination.href!==location.href){const state={...(history.state||{}),ehPage:page};if(fromHistory||!s.currentPage)history.replaceState(state,'',destination.href);else history.pushState(state,'',destination.href);}if(page==='reports'||page==='concerns')syncLibraryHeading(page,page==='reports'?s.noteCategory:s.concernFilter);updateTabTitle(page);setMobileNav(false);if(s.currentPage!==page){window.scrollTo({top:0,left:0,behavior:'instant'});document.querySelector('.eh-main')?.scrollTo({top:0,left:0});}s.currentPage=page;if(page==='faceithistory')void renderFaceitPastSeasons();if(page==='concerns')void markVisibleConcern();paintConcernUnread();if($('accountModeration'))$('accountModeration').hidden=!admin();document.dispatchEvent(new CustomEvent('eh-page-changed',{detail:{page}}));}
// Substitutes use the same team tools as players; lineup status never grants staff access.
function normalizeTeamRole(m){if(m.role==='team_manager')return {...m,role:'game_manager',team_id:null,team_name:null};return ['sub','substitute'].includes(m.role)?{...m,role:'player',roster_status:'sub'}:m;}
let historyRestoreQueued=false;
function restoreHistoryPage(){if(historyRestoreQueued)return;historyRestoreQueued=true;requestAnimationFrame(()=>{historyRestoreQueued=false;if(!s.me)return;document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());go((location.hash||'#dashboard').slice(1),{fromHistory:true});});}
window.addEventListener('popstate',restoreHistoryPage);window.addEventListener('hashchange',restoreHistoryPage);
// Team filters are presentation-only; the role-scoped /teams response remains authoritative.
function teamGameKey(team){return String(team.game_id||team.game_name||'');}
function teamGameGroups(teams){const groups=new Map();for(const team of teams){const key=teamGameKey(team);if(!groups.has(key))groups.set(key,team.game_name||'Other');}return [...groups].sort((a,b)=>a[1].localeCompare(b[1]));}
function teamGameControl(teams,value,onChange,label='Filter teams by game'){const games=teamGameGroups(teams);if(games.length<2)return null;const select=document.createElement('select');select.className='eh-team-game-filter';select.setAttribute('aria-label',label);const all=new Option('All games','');select.append(all);for(const [id,name] of games)select.append(new Option(name,id));select.value=games.some(([id])=>id===value)?value:'';select.onchange=()=>onChange(select.value);return select;}
const teamGameFilterState=new Map();
function attachTeamGameFilter(select,teams){
 if(!select)return;
 const previous=select.previousElementSibling;if(previous?.classList.contains('eh-team-game-filter'))previous.remove();
 const key=JSON.stringify([s.me?.user?.id||'',activeViewRole||'',select.id||select.getAttribute('aria-label')||'team']);
 const lookup=new Map(teams.map(t=>[String(t.id),teamGameKey(t)])),games=teamGameGroups(teams);
 const current=lookup.get(select.value),old=teamGameFilterState.get(key)||'';
 const filterValue=games.some(([id])=>id===old)&&(!current||current===old)?old:'';
 function apply(value,interactive=false){
  const selected=select.value;
  for(const option of select.options){const game=lookup.get(option.value);if(!game)continue;option.hidden=!!value&&game!==value;option.disabled=option.hidden;}
  for(const group of select.querySelectorAll('optgroup'))group.hidden=[...group.children].every(o=>o.hidden);
  const chosen=[...select.options].find(o=>o.value===selected&&!o.hidden&&!o.disabled);
  if(!chosen&&interactive){const first=[...select.options].find(o=>lookup.has(o.value)&&!o.hidden&&!o.disabled);if(first){select.value=first.value;select.dispatchEvent(new Event('change',{bubbles:true}));}}
 }
 if(games.length<2){teamGameFilterState.delete(key);apply('');return;}
 const filter=teamGameControl(teams,filterValue,value=>{teamGameFilterState.set(key,value);apply(value,true);},(select.getAttribute('aria-label')||'Team')+' game filter');
 select.before(filter);apply(filter.value);
}
function renderTeams(){const el=$('teamsMirror');el.replaceChildren();const teams=s.teams||[],games=teamGameGroups(teams);if(!games.some(([id])=>id===s.teamListGame))s.teamListGame='';const filter=teamGameControl(teams,s.teamListGame,value=>{s.teamListGame=value;renderTeams();});if(filter)el.append(filter);if(!s.teams.length)el.textContent='No assigned team yet. Your captain or manager can ask an administrator to assign you.';for(const team of teams.filter(t=>!s.teamListGame||teamGameKey(t)===s.teamListGame)){const button=schEl('button','eh-pick'+(s.team?.id===team.id?' active':''));button.type='button';button.append(schEl('strong','',team.name),schEl('small','',team.game_name));button.setAttribute('aria-pressed',String(s.team?.id===team.id));button.disabled=!!s.roleSwitching;button.onclick=async()=>{try{await selectTeam(team);go('teams');notify('Viewing '+team.name);}catch(error){notify(error.message,true);}};el.append(button);}renderOrganizationDirectory();}

async function refresh(){s.scheduleRequest=(s.scheduleRequest||0)+1;s.scheduleAllEvents=null;s.scheduleLoading=false;const me=await api('/me');me.roles=(me.roles||[]).map(normalizeTeamRole);const accessKey=JSON.stringify([me.user.id,(me.roles||[]).map(m=>[m.role,m.team_id,m.game_id]).sort()]);if(s.profileAccessKey&&s.profileAccessKey!==accessKey){clearProfileReads();if($('profileDialog').open)$('profileDialog').close();setAccountMenu(false);}s.profileAccessKey=accessKey;assignedRoles=me.roles||[];if(activeViewRole&&!assignedRoles.some(m=>m.role===activeViewRole))activeViewRole='';renderRoleSelector();const [games,teams]=await Promise.all([api('/games'),api('/teams')]);me.roles=activeViewRole?assignedRoles.filter(m=>m.role===activeViewRole):assignedRoles;s.me=me;void warmProfile(me.user.id);syncConnectionSettingsAccess();syncAdminExportAccess();s.games=games;s.teams=teams;populateGameThemes();startLivePresence();void refreshNotifications(true).catch(()=>{});if(me.user.profile_setup_complete===false){showProfileOnboarding();return;}$('loginPage').classList.add('hidden');$('dashboardShell').classList.remove('hidden');$('guest').classList.add('hidden');$('signed').classList.remove('hidden');$('logout').classList.remove('hidden');$('authStatus').textContent='Connected';updateDashboardGreeting();$('sidebarName').textContent=me.user.name;$('sidebarRole').textContent=(activeViewRole?'Viewing as ':'')+(me.roles.map(m=>roleLabel(m.role)).filter((v,i,a)=>a.indexOf(v)===i).join(' · ')||'Member');$('sidebarAvatar').textContent=me.user.name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase();$('roles').textContent=me.roles.map(m=>roleLabel(m.role)+(m.game_name?` · ${m.game_name}`:'')).join(' · ');renderTeams();$('gameForm').classList.toggle('hidden',!admin());const managed=games.filter(g=>managesGame(g.id));$('teamForm').classList.toggle('hidden',!managed.length);const organizationCard=$('teamForm').closest('article');const canManageOrganization=admin()||managed.length>0;organizationCard.classList.toggle('hidden',!canManageOrganization);listOptions($('createTeamGame'),managed,g=>g.name);listOptions($('inviteGame'),games,g=>g.name);listOptions($('inviteTeam'),teams,t=>t.name);$('staff').classList.toggle('hidden',!admin()&&!teams.some(managesTeam));document.querySelector('[data-screen="invitations"]').classList.toggle('hidden',!admin()&&!teams.some(managesTeam));$('membersNav').classList.toggle('hidden',guestOnly());document.querySelector('.eh-member-management-layout').classList.toggle('hidden',!admin());$('memberStats').classList.toggle('hidden',!admin());$('matchSyncNav').classList.toggle('hidden',!canViewOrganization());$('waitingForTeam').classList.toggle('hidden',!me.roles.some(m=>['player','guest'].includes(m.role)&&!m.game_id&&!m.team_id));if(admin())await loadMemberDirectory();renderDefaultTeamSettings();const current=chooseDashboardTeam(teams,s.team?.id,me.user.default_team_id);if(current)await selectTeam(current);else clearTeam();for(const page of ['reports','concerns','availability','analysis'])document.querySelector('[data-screen="'+page+'"]').classList.toggle('hidden',guestTeam(s.team));go((location.hash||'#dashboard').slice(1));renderDashboard();fillProfile();$('notice').textContent='';}
function resetTeamSection(id,message){
 const box=$(id);if(!box)return;
 // Launch controls live inside their libraries after rendering. Keep their nodes
 // and event listeners when clearing a team or switching the active role.
 const controlId=({reports:'reportComposer',concerns:'newConcern'})[id],control=controlId?$(controlId):null;
 if(control&&box.contains(control))control.remove();
 box.replaceChildren(schEl('p','eh-muted',message));
 if(control)box.prepend(control);
}
function clearTeam(){s.teamSelectionRequest=(s.teamSelectionRequest||0)+1;s.resourcesRequest=(s.resourcesRequest||0)+1;$('dashMapPool')?.replaceChildren();$('dashMapPoolCard')?.classList.add('hidden');if($('teamResources'))$('teamResources').classList.add('hidden');$('dashNews')?.replaceChildren();s.scheduleRequest=(s.scheduleRequest||0)+1;s.scheduleAllEvents=null;s.scheduleLoading=false;s.team=null;s.teamMembers=[];s.events=[];s.teamReports=[];s.teamAvailability=[];s.slots=new Set();s.avEditing=false;renderTeamAvailability();$('reportComposer').classList.add('hidden');$('scheduleCreate').classList.add('hidden');renderDashboard();if($('practiceSuggestions'))$('practiceSuggestions').textContent='Select a team to find practice times.';$('selected').classList.add('hidden');['events','reports','members','concerns'].forEach(id=>resetTeamSection(id,'Select a team to view this section.'));['eventForm','reportForm','review'].forEach(id=>$(id).classList.add('hidden'));document.querySelectorAll('.eh-selected').forEach(x=>x.textContent=selectedLabel());}
async function selectTeam(t){const selection=(s.teamSelectionRequest||0)+1;s.teamSelectionRequest=selection;const continueEditing=!!s.avEditing&&s.team?.id===t.id;storeAvailabilityDraft();if(s.team?.id!==t.id){s.rosterQuery='';s.reportQuery='';}const [info,events,reports,availability]=await Promise.all([api(`/teams/${t.id}`),api(`/teams/${t.id}/events`),guestTeam(t)?Promise.resolve([]):api(`/teams/${t.id}/reports`),guestTeam(t)?Promise.resolve([]):api(`/teams/${t.id}/availability`)]);if(selection!==s.teamSelectionRequest)return;s.team=t;applyTeamViewPermissions();$('selected').classList.remove('hidden');$('teamTitle').textContent=`${t.name} · ${t.game_name}`;$('teamDesc').textContent=info.team.description||'No description';s.events=events;s.teamMembers=(info.members||[]).map(normalizeTeamRole).filter(m=>m.role!=='guest');s.teamReports=reports||[];s.teamAvailability=Array.isArray(availability)?availability:(availability.members||availability.availability||[]);renderSchedule();renderRoster();renderDashboard();renderReports();$('eventForm').classList.toggle('hidden',!canCreateEvents(t));$('reportForm').classList.toggle('hidden',!canWriteReports(t));$('review').classList.toggle('hidden',guestTeam(t));$('concernForm').classList.toggle('hidden',guestTeam(t));if(!guestTeam(t)){try{const concerns=await api(`/teams/${t.id}/concerns`);if(selection!==s.teamSelectionRequest)return;renderConcerns(Array.isArray(concerns)?concerns:[]);}catch(error){if(selection!==s.teamSelectionRequest)return;$('concerns').textContent='Could not load concerns: '+error.message;}}const mine=Array.isArray(availability)?availability.find(x=>x.user_id===s.me.user.id)?.slots||[]:availability.slots||[];const draft=readAvailabilityDraft(t.id),savedRevision=Array.isArray(availability)?Number(availability.find(x=>x.user_id===s.me.user.id)?.revision||0):Number(availability.revision||0);s.avRevision=draft!==null&&Number.isInteger(s.avDraftRevision)?s.avDraftRevision:savedRevision;s.slots=new Set(draft||mine.map(Number));s.avEditing=continueEditing;updateGrid();renderTeamAvailability();renderPracticeSuggestions();renderTeams();void loadTeamResources(t);void loadDashboardNews(t);document.querySelectorAll('.eh-selected').forEach(x=>x.textContent=selectedLabel());}
function form(id,fn){$(id).addEventListener('submit',async e=>{e.preventDefault();const element=e.currentTarget,guarded=['reportForm','eventForm','gameForm','teamForm'].includes(id),submit=guarded?element.querySelector('[type=submit]'):null,values=Object.fromEntries(new FormData(element).entries());if(guarded){if(element.dataset.submitting==='true')return;element.dataset.submitting='true';if(submit)submit.disabled=true;}try{await fn(values);element.reset();if(['gameForm','teamForm'].includes(id))element.closest('dialog')?.close();}catch(err){const status=id==='reportForm'?$('reportComposerStatus'):id==='eventForm'?$('eventComposerStatus'):element.querySelector('[data-form-status]');if(status)status.textContent=err.message;else notify(err.message,true);}finally{if(guarded){element.dataset.submitting='false';if(submit)submit.disabled=false;}}});}
form('gameForm',async b=>{await api('/games','POST',{name:b.name});await refresh();notify('Game created');});
form('teamForm',async b=>{await api('/teams','POST',b);await refresh();notify('Team created');});
function canCreateEsportsEvent(){return (s.me?.roles||[]).some(m=>['admin','game_manager'].includes(m.role));}
form('eventForm',async b=>{if(b.type==='esports'&&!canCreateEsportsEvent())throw Error('Admin or game manager required');const team=s.eventComposerTeam||s.team;if(!team)throw Error('Select a team first');if(!canCreateEvents(team))throw Error('You cannot create events for this team');const when=fromEasternInput(b.date,b.time);if(!b.date||!b.time||isNaN(when))throw Error('Choose a valid date and time');const {date,time,...rest}=b;await api(`/teams/${team.id}/events`,'POST',{...rest,startsAt:when.toISOString()});const wall=easternWallDate(when);s.calMonth=new Date(wall.getFullYear(),wall.getMonth(),1);s.calSel=date;if(s.team?.id===team.id)await selectTeam(team);$('eventComposerDialog')?.close();notify('Event scheduled');});
form('reportForm',async b=>{const team=s.reportComposerTeam||s.team;if(!team)throw Error('Select a team first');if(!canWriteReports(team))throw Error('You cannot publish notes to this team');if(!b.content?.trim())throw Error('Write some note content first');if(b.content.length>8000)throw Error('Note exceeds the 8,000 character limit');await api(`/teams/${team.id}/reports`,'POST',b);if(s.team?.id===team.id)await selectTeam(team);resetReportEditor();$('reportForm').reset();$('reportForm').elements.category.dispatchEvent(new Event('change'));$('reportComposerDialog').close();s.reportComposerTeam=null;notify('Note published');});
form('concernForm',async b=>{if(!s.team)throw Error('Select a team first');await api(`/teams/${s.team.id}/concerns`,'POST',b);renderConcerns(await api(`/teams/${s.team.id}/concerns`));resetDocumentEditor($('concernForm').elements.details);$('concernComposerDialog')?.close();notify('Private concern submitted');});
form('availabilityForm',async()=>{if(!s.team)throw Error('Select a team first');const team=s.team,uid=s.me.user.id,slots=[...s.slots].sort((a,b)=>a-b),revision=s.avRevision||0;const result=await api(`/teams/${team.id}/availability`,'PUT',{slots,revision});if(s.me?.user.id!==uid)return;if(JSON.stringify([...s.slots].sort((a,b)=>a-b))===JSON.stringify(slots)){clearAvailabilityDraft(team.id);s.avEditing=false;s.avRevision=result.revision;}else{s.avRevision=result.revision;storeAvailabilityDraft();}overviewReads.clear();if(s.team)await selectTeam(s.team);notify('Availability saved for all your teams.');});
form('inviteForm',async b=>{const data={role:b.role,maxUses:b.role==='player'?Number(b.maxUses||1):1};if(b.role==='game_manager')data.gameId=b.gameId;if(['captain','coach','player','team_manager','guest'].includes(b.role))data.teamId=b.teamId;const r=await api('/invites','POST',data);const box=$('inviteResult');box.replaceChildren();const p=document.createElement('p');p.textContent=`Share this code privately · ${r.role.replaceAll('_',' ')} · ${r.maxUses} ${r.maxUses===1?'use':'uses'} · expires in 72 hours.`;const input=document.createElement('input');input.readOnly=true;input.setAttribute('aria-label','Invitation Code');input.className='eh-invitation-code';input.value=r.code||r.token;const copy=schEl('button','eh-btn tiny','Copy Code');copy.type='button';copy.onclick=async()=>{try{await navigator.clipboard.writeText(input.value);copy.textContent='Copied';}catch{input.select();notify('Select and copy the invitation code.');}};box.append(p,input,copy);notify('Invitation created.');});
let directory=[];
async function loadMemberDirectory(){
  directory=(await api('/members')).map(user=>({...user,roles:(user.roles||[]).map(normalizeTeamRole)}));
  const teamIds=[...new Set(directory.flatMap(user=>user.roles.filter(m=>m.role==='player'&&m.team_id).map(m=>m.team_id)))];
  const rosters=await Promise.allSettled(teamIds.map(async id=>({id,data:await overviewRead('/teams/'+encodeURIComponent(id))})));
  for(const result of rosters)if(result.status==='fulfilled'){const {id,data}=result.value;for(const user of directory)for(const membership of user.roles)if(membership.role==='player'&&membership.team_id===id){const player=(data.members||[]).find(m=>String(m.user_id||m.id)===String(user.id)&&m.role==='player');if(player)membership.roster_status=player.roster_status||'starter';}}

  const previous=$('memberUser').value;
  listOptions($('memberUser'),directory,u=>u.name+(u.username?' · @'+u.username:''));
  if(directory.some(u=>u.id===previous))$('memberUser').value=previous;
  $('memberTeamFilter').innerHTML='<option value="">All Teams</option><option value="unassigned">Unassigned players</option>'+s.teams.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(t.name+' · '+t.game_name)}</option>`).join('');
  $('memberTeamFilter').value=s.memberTeamFilter||'';attachTeamGameFilter($('memberTeamFilter'),s.teams||[]);renderMemberDirectory();
  listOptions($('memberGame'),s.games,g=>g.name);
  $('memberTeam').innerHTML='<option value="">Unassigned</option>'+s.teams.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(t.game_name+' / '+t.name)}</option>`).join('');
  chooseMember();
}
function chooseMember(){
  const member=directory.find(u=>u.id===$('memberUser').value);
  $('memberAssignment').innerHTML=(member?.roles||[]).map(m=>`<option value="${m.membership_id}">${escapeHtml(assignmentPresentation(m).label+(m.team_name?' · '+m.team_name:m.game_name?' · '+m.game_name:m.role==='player'?' · Unassigned':''))}</option>`).join('')+'<option value="">Add another assignment</option>';
  chooseAssignment();
}
function chooseAssignment(){
  const member=directory.find(u=>u.id===$('memberUser').value);
  const assignment=member?.roles.find(m=>String(m.membership_id)===$('memberAssignment').value);
  $('memberRole').value=assignment?.role==='player'&&assignment.roster_status==='sub'?'sub':assignment?.role||'player';$('memberTeam').value=assignment?.team_id||'';
  if(assignment?.game_id)$('memberGame').value=assignment.game_id;attachTeamGameFilter($('memberTeam'),s.teams||[]);
  updateAssignmentScope();renderMemberDirectory();
}
function updateAssignmentScope(){
  const role=$('memberRole').value;
  $('memberTeamField').classList.toggle('hidden',!['player','sub','captain','team_manager','coach','guest'].includes(role));
  $('memberGameField').classList.toggle('hidden',role!=='game_manager');
  $('memberTeam').required=['sub','captain','team_manager','coach','guest'].includes(role);
  $('memberGame').required=role==='game_manager';
  const member=directory.find(u=>u.id===$('memberUser').value),editing=!!$('memberAssignment').value;
  $('assignmentHeading').textContent=editing?'Edit Assignment':'Add Assignment';$('saveMember').textContent=editing?'Save changes':'Add Assignment';$('saveMember').disabled=!member;
  $('memberEditorIdentity').replaceChildren();if(member){const identity=schEl('div','eh-roster-identity');identity.innerHTML=rosterAvatar(member);const text=schEl('div','');text.append(schEl('strong','',member.name),schEl('small','eh-muted',member.public_real_name&&member.display_name?member.display_name+(member.username?' · @'+member.username:''):(member.username?'@'+member.username:'Username not set')));identity.append(text);$('memberEditorIdentity').append(identity);loadRosterAvatars($('memberEditorIdentity'));}else $('memberEditorIdentity').textContent='Choose a member from the directory.';
  const hints={sub:'A substitute has player access and joins the selected team’s substitute lineup immediately.',guest:'A guest can browse team dashboards, public rosters, event details and team news. Private notes, availability and concerns are restricted.',player:'A player can view their team and manage their own availability and RSVPs.',captain:'A captain can manage events, notes, lineups, and attendance for the assigned team.',coach:'A coach can manage events, notes, lineups, and attendance for the assigned team.',team_manager:'A team manager manages the assigned team and its NECC syncing.',game_manager:'A game manager oversees all teams in the selected game and can review private concerns.',admin:'An administrator can manage members, roles, games, and teams across the organization.'};$('assignmentRoleHint').textContent=hints[role]||'';
  const team=s.teams.find(t=>t.id===$('memberTeam').value),game=s.games.find(g=>g.id===$('memberGame').value),scope=role==='admin'?'Organization-wide':role==='game_manager'?game?.name||'Choose a game':team?team.name+' · '+team.game_name:role==='player'?'Unassigned':'Choose a team';$('assignmentPreview').textContent=(editing?'Update to: ':'Add: ')+(role==='sub'?'Substitute':roleLabel(role))+' · '+scope;
  $('addMemberAssignment').disabled=!member;

}
$('memberUser').addEventListener('change',chooseMember);
$('memberAssignment').addEventListener('change',chooseAssignment);
$('memberRole').addEventListener('change',updateAssignmentScope);$('memberTeam').addEventListener('change',updateAssignmentScope);$('memberGame').addEventListener('change',updateAssignmentScope);
$('addMemberAssignment').onclick=()=>{$('memberAssignment').value='';chooseAssignment();$('memberRole').focus();};
$('reloadMembers').onclick=async()=>{try{await loadMemberDirectory();notify('Member list updated.');}catch(e){notify(e.message,true);}};
$('memberForm').addEventListener('submit',async event=>{
 event.preventDefault();if(s.memberAssignmentSaving)return;s.memberAssignmentSaving=true;$('saveMember').disabled=true;$('memberFormStatus').textContent='Saving assignment…';
 let membershipSaved=false;
 try{
  const userId=$('memberUser').value;if(!userId)throw Error('Choose a member');const selected=memberAssignmentSelection($('memberRole').value,$('memberTeam').value,$('memberGame').value,$('memberAssignment').value),key=JSON.stringify([userId,selected]);
  if(s.pendingLineupAssignment?.key!==key){await api('/members/'+encodeURIComponent(userId)+'/assignment','PUT',selected.assignment);if(selected.lineup)s.pendingLineupAssignment={key};}
  membershipSaved=true;
  if(selected.lineup){$('memberFormStatus').textContent='Saving '+(selected.lineup==='sub'?'substitute':'starter')+' lineup…';await api('/teams/'+encodeURIComponent(selected.assignment.teamId)+'/lineup','PUT',{userId,status:selected.lineup});}
  s.pendingLineupAssignment=null;clearProfileReads();overviewReads.clear();await refresh();go('members');$('memberFormStatus').textContent='Assignment saved.';notify('Member assignment saved.');
 }catch(error){const message=membershipSaved&&s.pendingLineupAssignment?'Membership saved, but the lineup update failed. Press Save again to retry: '+error.message:error.message;$('memberFormStatus').textContent=message;notify(message,true);}finally{s.memberAssignmentSaving=false;$('saveMember').disabled=false;}
});
$('dashboardInviteForm').addEventListener('submit',event=>{event.preventDefault();openJoinTeam($('dashboardInviteToken').value.trim());});
$('api').value=API_ORIGIN;$('api').readOnly=true;$('saveApi').classList.add('hidden');
$('logout').onclick=async()=>{const button=$('logout');button.disabled=true;setAccountMenu(false);try{await setOfflinePresence();resetInvite();await window.Clerk.signOut({redirectUrl:signInReturnUrl});showGuest();}catch(e){notify('Unable to sign out: '+e.message,true);}finally{button.disabled=false;}};
// Website appearance is independent of personalized profile themes.
const deviceTheme=window.matchMedia('(prefers-color-scheme: dark)');
function normalizeWebsiteTheme(value){return ({dark:'cyber',light:'white'})[value]||(['cyber','charcoal','overwatch','white','system'].includes(value)||/^game-[a-z0-9-]+$/.test(value||'')?value:'system');}
let websiteTheme='system';try{websiteTheme=normalizeWebsiteTheme(localStorage.getItem('eh_theme'));}catch{}
function applyDeviceTheme(){const preset=websiteTheme==='system'?(deviceTheme.matches?'cyber':'white'):websiteTheme;document.documentElement.dataset.theme=preset==='white'?'light':'dark';document.documentElement.dataset.preset=preset;const palette=preset==='white'?['#ecece8','#f8f8f5','#e3e3df','#60279b','#501d83']:preset==='charcoal'?['#151619','#1d1f24','#303238','#69717e','#d0d4df']:preset==='cyber'?['#0a0a0b','#121214','#242429','#60279b','#bd94ed']:gameThemePalette(preset==='overwatch'?'Overwatch':supportedThemeGames().find(g=>gameThemeId(g)===preset)?.name||'Overwatch');const root=document.documentElement;for(const [key,value]of Object.entries({'--hud-bg':palette[0],'--hud-panel':palette[1],'--hud-alt':palette[2],'--hud-purple':palette[3],'--hud-highlight':palette[4],'--hud-blue':preset==='cyber'||preset==='white'?'#009fdf':palette[4],'--hud-border':preset==='white'?'#c5c5c1':preset==='cyber'?'#34343a':palette[2]}))root.style.setProperty(key,value);const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=({cyber:'#14101c',charcoal:'#121315',overwatch:'#171d28',white:'#ffffff'})[preset]||'#171d28';document.querySelectorAll('[name="websiteTheme"]').forEach(input=>input.checked=input.value===websiteTheme);}
function setWebsiteTheme(value){if(!['cyber','charcoal','overwatch','white','system','light','dark'].includes(value)&&!/^game-[a-z0-9-]+$/.test(value))return;websiteTheme=normalizeWebsiteTheme(value);try{localStorage.setItem('eh_theme',websiteTheme);}catch{}applyDeviceTheme();const status=$('websiteThemeStatus');if(status)status.textContent=(websiteTheme==='system'?'Following your device appearance':(({cyber:'Cyber',charcoal:'Black / Dark Grey',overwatch:'Overwatch',white:'White'})[websiteTheme]||gameThemeName(supportedThemeGames().find(game=>gameThemeId(game)===websiteTheme)?.name||'Game')||'Game')+' theme enabled')+'. Saved for this browser.';}
applyDeviceTheme();deviceTheme.addEventListener('change',applyDeviceTheme);
window.addEventListener('storage',event=>{if(event.key==='eh_theme'){websiteTheme=normalizeWebsiteTheme(event.newValue);applyDeviceTheme();}});
document.querySelectorAll('[data-screen]').forEach(link=>link.addEventListener('click',e=>{e.preventDefault();go(link.dataset.screen);}));
function setMobileNav(open){const enabled=open && window.matchMedia('(max-width: 900px)').matches;$('sidebar').classList.toggle('open',enabled);$('mobileOverlay').classList.toggle('show',enabled);$('mobileOverlay').setAttribute('aria-hidden',String(!enabled));$('menuButton').setAttribute('aria-expanded',String(enabled));document.body.classList.toggle('mobile-nav-open',enabled);}
$('menuButton').addEventListener('click',()=>setMobileNav(!$('sidebar').classList.contains('open')));
$('mobileOverlay').addEventListener('click',()=>setMobileNav(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape')setMobileNav(false);});
window.matchMedia('(min-width: 901px)').addEventListener('change',e=>{if(e.matches)setMobileNav(false);});
const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];let dragging=false,suppressClick=false;
function availabilityDraftKey(teamId){return s.me?.user?.id?'eh-availability-shared-draft:'+s.me.user.id:null;}
function readAvailabilityDraft(teamId){try{const key=availabilityDraftKey(teamId);let raw=key&&sessionStorage.getItem(key);if(!raw&&s.me?.user.id&&teamId){const legacy=sessionStorage.getItem('eh-availability-draft:'+s.me.user.id+':'+teamId);if(legacy){raw=JSON.stringify({slots:JSON.parse(legacy),revision:null});sessionStorage.setItem(key,raw);}}const data=raw&&JSON.parse(raw),slots=Array.isArray(data)?data:data?.slots;s.avDraftRevision=Number.isInteger(data?.revision)?data.revision:null;return Array.isArray(slots)&&slots.every(n=>Number.isInteger(n)&&n>=0&&n<336)?slots:null;}catch{s.avDraftRevision=null;return null;}}
function storeAvailabilityDraft(){const key=availabilityDraftKey(s.team?.id);if(key&&s.avEditing)try{sessionStorage.setItem(key,JSON.stringify({slots:[...s.slots],revision:Number.isInteger(s.avRevision)?s.avRevision:0}));}catch{}}
function clearAvailabilityDraft(teamId){const key=availabilityDraftKey(teamId);if(key)try{sessionStorage.removeItem(key);const prefix='eh-availability-draft:'+s.me.user.id+':';if(typeof sessionStorage.key==='function'){const keys=[];for(let i=0;i<sessionStorage.length;i++){const old=sessionStorage.key(i);if(old?.startsWith(prefix))keys.push(old);}for(const old of keys)sessionStorage.removeItem(old);}else if(teamId)sessionStorage.removeItem(prefix+teamId);}catch{}s.avDraftRevision=null;}
function updateGrid(){storeAvailabilityDraft();document.querySelectorAll('#weekGrid button[data-slot]').forEach(b=>{const on=s.slots.has(Number(b.dataset.slot));b.classList.toggle('chosen',on&&s.avEditing); if(s.avEditing)b.setAttribute('aria-pressed',on?'true':'false');else b.removeAttribute('aria-pressed');});$('availabilityForm').elements.slots.value=[...s.slots].join(',');if($('availabilitySelectionCount')){$('availabilitySelectionCount').textContent=`${s.slots.size/2} hours selected this week`;$('availabilitySelectionCount').hidden=!s.avEditing;}if(s.avEditing&&$('availabilitySummary')?.lastElementChild)$('availabilitySummary').lastElementChild.querySelector('strong').textContent=String(s.slots.size/2);}
function availabilityRectangle(start,end){
 if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<0||start>=336||end>=336)return [];
 const minDay=Math.min(Math.floor(start/48),Math.floor(end/48)),maxDay=Math.max(Math.floor(start/48),Math.floor(end/48)),minTime=Math.min(start%48,end%48),maxTime=Math.max(start%48,end%48),slots=[];
 for(let day=minDay;day<=maxDay;day++)for(let half=minTime;half<=maxTime;half++)slots.push(day*48+half);return slots;
}
function applyAvailabilityRectangle(base,start,end,selecting){const result=new Set(base);for(const slot of availabilityRectangle(start,end))if(selecting)result.add(slot);else result.delete(slot);return result;}
let availabilityAnchor=null,availabilityRange=null,availabilityLastRange=null;
function showAvailabilityRange(start,end){
 const selected=new Set(availabilityRectangle(start,end)),days=[Math.floor(start/48),Math.floor(end/48)],times=[start%48,end%48];
 $('weekGrid').querySelectorAll('button[data-slot]').forEach(cell=>{const slot=Number(cell.dataset.slot),inside=s.avEditing&&selected.has(slot);cell.classList.toggle('eh-range-cell',inside);for(const [side,on]of [['top',slot%48===Math.min(...times)],['bottom',slot%48===Math.max(...times)],['left',Math.floor(slot/48)===Math.min(...days)],['right',Math.floor(slot/48)===Math.max(...days)]])cell.classList.toggle('eh-range-'+side,inside&&on);});
}
function moveAvailabilityRange(slot){if(!availabilityRange||!s.avEditing)return;availabilityRange.end=slot;s.slots=applyAvailabilityRectangle(availabilityRange.base,availabilityRange.start,slot,availabilityRange.selecting);updateGrid();showAvailabilityRange(availabilityRange.start,slot);}
function beginAvailabilityRange(slot,extend=false){if(!s.avEditing)return;const start=extend&&Number.isInteger(availabilityAnchor)?availabilityAnchor:slot;if(!extend||!Number.isInteger(availabilityAnchor))availabilityAnchor=start;const prior=extend&&availabilityLastRange?.start===start?availabilityLastRange:null;availabilityRange={start,end:slot,before:new Set(s.slots),base:new Set(prior?.base||s.slots),selecting:prior?prior.selecting:extend||!s.slots.has(slot)};moveAvailabilityRange(slot);}
function finishAvailabilityRange(cancel=false){if(!availabilityRange)return;if(cancel){s.slots=new Set(availabilityRange.before);updateGrid();showAvailabilityRange(-1,-1);}else availabilityLastRange={...availabilityRange,base:new Set(availabilityRange.base)};availabilityRange=null;}
function buildGrid(){
 const grid=$('weekGrid'),frag=document.createDocumentFragment(),mk=(tag,cls,txt)=>{const e=document.createElement(tag);e.className='cell '+cls;e.textContent=txt;return e;};frag.append(mk('div','head','Time'));days.forEach(d=>frag.append(mk('div','head',d)));
 for(let half=0;half<48;half++){frag.append(mk('div','time',availabilityTime(half)));for(let day=0;day<7;day++){const slot=day*48+half,b=mk('button','','');b.type='button';b.dataset.slot=slot;b.setAttribute('aria-label',days[day]+' '+availabilityTime(half));
  b.addEventListener('pointerdown',e=>{if(!s.avEditing||e.button!==0||e.pointerType==='touch')return;dragging=true;suppressClick=true;beginAvailabilityRange(slot,e.shiftKey);});
  b.addEventListener('focus',()=>showSlotInfo(slot));b.addEventListener('pointerenter',()=>{showSlotInfo(slot);if(s.avEditing&&dragging)moveAvailabilityRange(slot);});
  b.addEventListener('click',e=>{showSlotInfo(slot);if(!s.avEditing)return;if(suppressClick){suppressClick=false;return;}beginAvailabilityRange(slot,e.shiftKey);finishAvailabilityRange();});
  b.addEventListener('keydown',e=>{if(!s.avEditing||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();const d=Math.max(0,Math.min(6,day+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0))),t=Math.max(0,Math.min(47,half+(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0))),next=d*48+t;if(e.shiftKey){if(!Number.isInteger(availabilityAnchor))availabilityAnchor=slot;beginAvailabilityRange(next,true);finishAvailabilityRange();}else availabilityAnchor=next;grid.querySelector('[data-slot="'+next+'"]')?.focus({preventScroll:true});});frag.append(b);
 }}grid.append(frag);
}
window.addEventListener('pointerup',()=>{if(dragging)finishAvailabilityRange();dragging=false;setTimeout(()=>{suppressClick=false;},0);});window.addEventListener('pointercancel',()=>{finishAvailabilityRange(true);dragging=false;});window.addEventListener('keydown',e=>{if(e.key==='Escape'&&availabilityRange){e.preventDefault();finishAvailabilityRange(true);dragging=false;}});buildGrid();
function enableAvailabilityTouchSelection(grid){
 let active=false,blockedUntil=0,identifier=null;
 const cellAt=(x,y)=>document.elementFromPoint(x,y)?.closest('#weekGrid button[data-slot]');
 const finish=(cancel=false)=>{if(active){blockedUntil=Date.now()+700;finishAvailabilityRange(cancel);}active=false;identifier=null;grid.classList.remove('eh-touch-selecting');};
 grid.addEventListener('touchstart',event=>{finish();if(!s.avEditing||event.touches.length!==1)return;const touch=event.touches[0],cell=cellAt(touch.clientX,touch.clientY);if(!cell)return;event.preventDefault();active=true;identifier=touch.identifier;grid.classList.add('eh-touch-selecting');beginAvailabilityRange(Number(cell.dataset.slot));},{passive:false});
 grid.addEventListener('touchmove',event=>{if(!active)return;const touch=[...event.touches].find(t=>t.identifier===identifier);if(!s.avEditing||!touch||event.touches.length!==1){finish(true);return;}event.preventDefault();const cell=cellAt(touch.clientX,touch.clientY);if(cell)moveAvailabilityRange(Number(cell.dataset.slot));},{passive:false});
 grid.addEventListener('touchend',event=>{if(active)event.preventDefault();finish();},{passive:false});grid.addEventListener('touchcancel',()=>finish(true),{passive:true});
 grid.addEventListener('contextmenu',event=>{if(active)event.preventDefault();});grid.addEventListener('click',event=>{if(active||Date.now()<blockedUntil){event.preventDefault();event.stopImmediatePropagation();}},{capture:true});window.addEventListener('blur',()=>{finish(true);if(dragging){finishAvailabilityRange(true);dragging=false;}});
}
enableAvailabilityTouchSelection($('weekGrid'));
const routes=window.EsportsHubRoutes;
const signInReturnUrl=routes.home();
// Retain invitations across Clerk redirects, including social sign-in.
const pendingKey='eh_pending_invite';
let pendingInvite=new URL(location.href).searchParams.get('invite')||'';
try{if(pendingInvite)sessionStorage.setItem(pendingKey,pendingInvite);else pendingInvite=sessionStorage.getItem(pendingKey)||'';}catch{}
function authReturnUrl(){return routes.home({invite:pendingInvite});}
let signInMounted=false,signUpMounted=false,accepting=false,inviteDetails=null;
function unmountClerk(){
  if(signInMounted){window.Clerk.unmountSignIn($('clerk-sign-in'));signInMounted=false;}
  if(signUpMounted){window.Clerk.unmountSignUp($('clerk-sign-up'));signUpMounted=false;}
}
function activeClerkSession(){return !!window.Clerk?.user&&window.Clerk?.session?.status==='active';}
function signedOutTabTitle(){return currentAuthMode()==='signup'?'Create Account | EsportsHub':document.body.dataset.publicPage==='signin'||new URL(location.href).searchParams.has('auth')||location.hash||pendingInvite?'Sign In | EsportsHub':'EsportsHub — Your Esports Team, In Sync';}
function currentAuthMode(){return new URL(location.href).searchParams.get('auth')==='signup'?'signup':'signin';}
function clerkAuthAppearance(){return {variables:{fontFamily:'"Bai Jamjuree", sans-serif',fontSize:'14px',borderRadius:'0px',colorPrimary:'var(--hud-purple)',colorBackground:'var(--surface)',colorInputBackground:'var(--bg)',colorText:'var(--ink)',colorTextSecondary:'var(--muted)',colorInputText:'var(--ink)'},elements:{rootBox:{width:'100%',maxWidth:'100%'},cardBox:{width:'100%',maxWidth:'100%',boxShadow:'none',border:'0',background:'transparent',borderRadius:'0'},card:{width:'100%',maxWidth:'100%',background:'transparent',boxShadow:'none',border:'0',borderRadius:'0',padding:'0'},headerTitle:{fontSize:'18px',lineHeight:'1.3',color:'var(--ink)'},headerSubtitle:{color:'var(--muted)',fontSize:'13px'},formFieldLabel:{color:'var(--ink)',fontSize:'13px'},formFieldInput:{fontSize:'16px',backgroundColor:'var(--bg)',color:'var(--ink)',border:'1px solid var(--border)',borderRadius:'0',minHeight:'44px',boxShadow:'none'},formButtonPrimary:{background:'var(--hud-purple)',color:'var(--game-button-ink,#fff)',minHeight:'44px',borderRadius:'0',boxShadow:'none'},socialButtonsBlockButton:{background:'var(--bg)',color:'var(--ink)',border:'1px solid var(--border)',borderRadius:'0',minHeight:'44px',boxShadow:'none',clipPath:'none'},footer:{background:'transparent',border:'0',borderRadius:'0'},footerActionText:{color:'var(--muted)'},footerActionLink:{color:'var(--hud-highlight)'},dividerLine:{backgroundColor:'var(--border)'},dividerText:{color:'var(--muted)'}}};}
function enhanceClerkSubmitHelp(root,signup){
 if(!root||root.dataset.submitHelpReady)return;root.dataset.submitHelpReady='true';
 const update=()=>{for(const form of root.querySelectorAll('.cl-form')){const button=form.querySelector('.cl-formButtonPrimary');if(!button)continue;let anchor=button;while(anchor.parentElement&&anchor.parentElement!==form)anchor=anchor.parentElement;let help=form.querySelector('.eh-auth-submit-help');if(!help){help=document.createElement('p');help.className='eh-auth-submit-help';anchor.before(help);}const text=signup?'Complete the fields above to create your EsportsHub account.':'Continue to securely access your EsportsHub account.';if(help.textContent!==text)help.textContent=text;}};
 new MutationObserver(update).observe(root,{childList:true,subtree:true});update();
}
function mountClerk(){
 if(!s.clerkReady||activeClerkSession()||document.body.dataset.publicPage==='home')return;
 const mode=currentAuthMode(),signup=mode==='signup',returnUrl=authReturnUrl();
 $('authCard').classList.toggle('hidden',signup);$('signUpCard').classList.toggle('hidden',!signup);
 document.title=signedOutTabTitle();$('authSignInTab').setAttribute('aria-pressed',String(!signup));$('authSignUpTab').setAttribute('aria-pressed',String(signup));
 if(signup&&signInMounted){window.Clerk.unmountSignIn($('clerk-sign-in'));signInMounted=false;}
 if(!signup&&signUpMounted){window.Clerk.unmountSignUp($('clerk-sign-up'));signUpMounted=false;}
 const options={...routes.clerkOptions(returnUrl,pendingInvite),routing:'hash',forceRedirectUrl:returnUrl,fallbackRedirectUrl:returnUrl,appearance:clerkAuthAppearance()};
 try{
  if(signup&&!signUpMounted){window.Clerk.mountSignUp($('clerk-sign-up'),options);signUpMounted=true;}
  if(!signup&&!signInMounted){window.Clerk.mountSignIn($('clerk-sign-in'),{...options,withSignUp:true});signInMounted=true;}
  enhanceClerkSubmitHelp($(signup?'clerk-sign-up':'clerk-sign-in'),signup);
  $(signup?'signUpLoading':'signInLoading').textContent='';
 }catch(error){$(signup?'signUpLoading':'signInLoading').textContent='Unable to load authentication: '+error.message;}
}
function showGuest(msg){closeLiveOnboarding();closeEmojiPicker(false);if($('joinTeamDialog')?.open)$('joinTeamDialog').close();if($('customStatusDialog')?.open)$('customStatusDialog').close();if($('reportComposerDialog')?.open)$('reportComposerDialog').close();$('reportForm').reset();resetReportEditor();s.reportComposerTeam=null;s.workspaceIdentity=null;s.notifications=null;s.notificationsAt=0;s.notificationRequest=(s.notificationRequest||0)+1;document.querySelectorAll('.eh-coordination').forEach(d=>d.close());clearProfileReads();clearProfileDraft();stopLivePresence();if($('onboardingDialog')?.open)$('onboardingDialog').close();if($('profileDialog')?.open)$('profileDialog').close();$('accountMiniProfile').replaceChildren();window.EsportsHubMessenger?.disconnect();s.me=null;s.team=null;activeViewRole='';assignedRoles=[];renderRoleSelector();setAccountMenu(false);$('loginPage').classList.remove('hidden');$('loginPage').classList.toggle('eh-auth-recovery',Boolean(msg||pendingInvite||window.Clerk?.user));$('dashboardShell').classList.add('hidden');$('guest').classList.remove('hidden');$('signed').classList.add('hidden');$('logout').classList.add('hidden');$('authStatus').textContent='Sign in required';$('sidebarName').textContent='Not signed in';$('sidebarRole').textContent='Clerk authentication';$('guestNotice').textContent='';if(msg)notify(msg,true);$('accountRecovery').classList.toggle('hidden',!window.Clerk?.user||!msg);$('accountRecoveryStatus').textContent=msg||'';mountClerk();}
function resetInvite(){pendingInvite='';inviteDetails=null;try{sessionStorage.removeItem(pendingKey);}catch{}const url=new URL(location.href);url.searchParams.delete('invite');history.replaceState(null,'',url.href);$('invitationCard').classList.add('hidden');}
async function showInvitation(){
  showGuest();unmountClerk();$('authCard').classList.add('hidden');$('signUpCard').classList.add('hidden');$('invitationCard').classList.remove('hidden');$('inviteAuthButtons').classList.add('hidden');$('acceptInvite').classList.add('hidden');$('invitationStatus').textContent='Checking your invitation…';
  $('invitationAccount').textContent='Signed in as '+(window.Clerk.user.primaryEmailAddress?.emailAddress||window.Clerk.user.fullName||'your Clerk account');
  try{
    await api('/me');
    inviteDetails=await api('/invites/preview','POST',{inviteToken:pendingInvite});
    $('invitationStatus').textContent=`Join ${inviteDetails.teamName||inviteDetails.gameName||'EsportsHub'} as ${inviteDetails.role.replaceAll('_',' ')}. ${inviteDetails.remainingUses} place(s) remaining. Expires ${fmt(inviteDetails.expiresAt)}.`;
    $('acceptInvite').classList.remove('hidden');
  }catch(e){$('invitationStatus').textContent=e.message;}
}
function chooseAuth(mode){
 if(activeClerkSession())return;
 const nextMode=mode==='signup'?'signup':'signin';
 if(nextMode!==currentAuthMode()){
  unmountClerk();const url=new URL(location.href);url.searchParams.set('auth',nextMode);url.hash='';history.replaceState(null,'',url.href);
 }
 mountClerk();
}
$('authSignInTab').onclick=()=>chooseAuth('signin');$('authSignUpTab').onclick=()=>chooseAuth('signup');
$('inviteSignIn').onclick=()=>chooseAuth('signin');
$('inviteSignUp').onclick=()=>chooseAuth('signup');
$('retryWorkspace').onclick=()=>{s.workspaceIdentity=null;void renderAuth().catch(e=>showGuest(e.message));};
$('recoverySignOut').onclick=async()=>{await setOfflinePresence();await window.Clerk.signOut({redirectUrl:authReturnUrl()});};
$('enrollmentSignOut').onclick=async()=>{await setOfflinePresence();await window.Clerk.signOut({redirectUrl:authReturnUrl()});};
$('enrollmentForm').addEventListener('submit',async event=>{
  event.preventDefault();
  const value=$('enrollmentToken').value.trim();let token=value;
  try{token=new URL(value).searchParams.get('invite')||'';}catch{}
  if(!token){$('guestNotice').textContent='Enter a valid invitation code.';return;}
  pendingInvite=token;try{sessionStorage.setItem(pendingKey,token);}catch{}
  history.replaceState(null,'',routes.home({invite:token}));await renderAuth();
});
$('invitationSwitch').onclick=async()=>{await setOfflinePresence();await window.Clerk.signOut({redirectUrl:authReturnUrl()});};
$('invitationCancel').onclick=async()=>{resetInvite();$('authCard').classList.remove('hidden');$('signUpCard').classList.remove('hidden');await renderAuth();};
$('acceptInvite').onclick=async()=>{
  if(accepting||!pendingInvite)return;accepting=true;$('acceptInvite').disabled=true;$('invitationStatus').textContent='Accepting invitation…';
  try{
    await api('/invites/redeem','POST',{inviteToken:pendingInvite});
    const teamId=inviteDetails?.teamId;
    resetInvite();if(document.body.dataset.publicPage==='signin'){location.replace(routes.home({hash:'teams'}));return;}await refresh();const team=s.teams.find(t=>t.id===teamId);if(team){await selectTeam(team);go('teams');}notify('Invitation accepted. Welcome to EsportsHub!');
  }catch(e){$('invitationStatus').textContent=e.message;}
  finally{accepting=false;$('acceptInvite').disabled=false;}
};
async function renderAuth(){
  if(!s.clerkReady||accepting)return;
  if(s.rendering){s.authQueued=true;return;}s.rendering=true;
  try{
    $('enrollmentCard').classList.add('hidden');
    if(!activeClerkSession()){
      if(pendingInvite&&document.body.dataset.publicPage==='home'){location.replace(routes.home({invite:pendingInvite,auth:currentAuthMode()}));return;}
      $('authCard').classList.remove('hidden');$('signUpCard').classList.remove('hidden');$('invitationCard').classList.toggle('hidden',!pendingInvite);$('inviteAuthButtons').classList.remove('hidden');$('acceptInvite').classList.add('hidden');$('invitationSwitch').classList.add('hidden');$('invitationAccount').textContent='';
      $('invitationStatus').textContent='You have been invited to EsportsHub. Create an account or sign in, then review and accept your invitation.';showGuest();return;
    }
    if(!pendingInvite&&s.workspaceIdentity===window.Clerk.user.id&&s.me)return;
    unmountClerk();$('invitationSwitch').classList.remove('hidden');
    if(pendingInvite){await showInvitation();return;}
    if(document.body.dataset.publicPage==='signin'){
      const hash=/^#[a-z]+$/.test(location.hash)?location.hash:'';
      location.replace(routes.home({hash}));
      return;
    }
    try{await refresh();s.workspaceIdentity=window.Clerk.user.id;}catch(e){$('authCard').classList.add('hidden');$('signUpCard').classList.add('hidden');showGuest(e.message);if(e.status===403){$('enrollmentCard').classList.remove('hidden');$('guestNotice').textContent='Your account is signed in. Accept an invitation from your captain or manager to join a team.';}}
  }finally{s.rendering=false;if(s.authQueued){s.authQueued=false;void renderAuth();}}
}
let authStarted=false;async function startAuthentication(){if(authStarted)return;authStarted=true;let authTimeout;try{if(!window.Clerk)throw Error('Clerk script did not load. Reload the page or check browser content blocking.');await Promise.race([window.Clerk.load({...routes.clerkOptions(authReturnUrl(),pendingInvite),signInForceRedirectUrl:authReturnUrl(),signInFallbackRedirectUrl:authReturnUrl(),signUpForceRedirectUrl:authReturnUrl(),signUpFallbackRedirectUrl:authReturnUrl(),...(window.__internal_ClerkUICtor?{ui:{ClerkUI:window.__internal_ClerkUICtor}}:{})}),new Promise((_,reject)=>{authTimeout=setTimeout(()=>reject(Error('Sign-in timed out. Reload the page and check whether Clerk requests are blocked.')),20000);})]);s.clerkReady=true;clearTimeout(authTimeout);window.Clerk.addListener(()=>{void renderAuth().catch(e=>{showGuest(e.message);});});await renderAuth();}catch(e){clearTimeout(authTimeout);$('signInLoading').textContent='Unable to load sign-in: '+e.message;$('signUpLoading').textContent='Unable to load sign-up: '+e.message;notify('Unable to start Clerk: '+e.message,true);showGuest(e.message);}}
if(document.readyState==='complete')setTimeout(startAuthentication,0);else window.addEventListener('load',startAuthentication,{once:true});

// Profile editing (name, username, picture) through Clerk.
function fillProfileBasics(){const u=window.Clerk?.user;if(!u)return;showAvatars();$('pfFirst').value=u.firstName||'';$('pfLast').value=u.lastName||'';$('pfUser').value='';$('pfEmail').textContent=u.primaryEmailAddress?.emailAddress||'';}
function showAvatars(){
 const u=window.Clerk?.user;if(!u)return;const full=[u.firstName,u.lastName].filter(Boolean).join(' ')||s.me?.user?.name||'Member',initials=full.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase()||'EH';
 for(const el of [$('pfAvatarPreview'),$('sidebarAvatar')]){const fallback=schEl('span','eh-avatar-fallback',initials);fallback.setAttribute('aria-hidden','true');el.replaceChildren(fallback);el.setAttribute('aria-label',full);if(u.hasImage&&trustedAvatar(u.imageUrl)){const image=document.createElement('img');image.alt='';image.referrerPolicy='no-referrer';image.decoding='async';image.onload=()=>{fallback.hidden=true;el.dispatchEvent(new Event('eh-avatar-ready'));};image.onerror=()=>{image.remove();fallback.hidden=false;el.dispatchEvent(new Event('eh-avatar-ready'));};image.src=u.imageUrl;el.append(image);}}
}
$('pfAvatar').addEventListener('change',()=>{
  const f=$('pfAvatar').files[0];if(!f)return;
  const i=document.createElement('img');i.alt='';i.onload=()=>$('pfAvatarPreview').dispatchEvent(new Event('eh-avatar-ready'));i.src=URL.createObjectURL(f);i.style.cssText='width:100%;height:100%;object-fit:cover;border-radius:50%';
  $('pfAvatarPreview').replaceChildren(i);
});
const errMsg=err=>err?.errors?.[0]?.longMessage||err?.message||'failed';
$('profileForm').addEventListener('submit',async e=>{
  e.preventDefault();const u=window.Clerk?.user;if(!u||s.profileSaving)return;try{readProfileConnections(true);}catch(error){$('pfStatus').textContent=error.message;return;}s.profileSaving=true;s.profileDirty=true;setProfileInputsDisabled(true);
  const btn=$('pfSave'),status=$('pfStatus');btn.disabled=true;status.textContent='Saving…';
  const problems=[];
  try{await u.update({firstName:$('pfFirst').value.trim(),lastName:$('pfLast').value.trim()});}
  catch(err){problems.push('Name: '+errMsg(err));}
  const f=$('pfAvatar').files[0];
  if(f){
    if(f.size>10*1024*1024)problems.push('Picture: file is over 10 MB');
    else{try{await u.setProfileImage({file:f});$('pfAvatar').value='';}catch(err){problems.push('Picture: '+errMsg(err));}}
  }
  const gif=$('pfBioGif').files[0];if(gif){try{if(gif.size>4*1024*1024)throw Error('GIF must be 4 MB or smaller');await mediaFetch('/me/bio-gif','PUT',gif);$('pfBioGif').value='';$('pfShowBioGif').checked=true;}catch(error){problems.push('About Me GIF: '+error.message);}}
  const bf=$('pfBannerFile').files[0];
  if(bannerValue()==='upload'&&bf){try{await uploadBanner(bf);$('pfBannerFile').value='';}catch(err){problems.push('Banner: '+errMsg(err));}}
  try{await saveAppProfile();}catch(err){problems.push(err.message);}
  try{await u.reload();}catch{}
  const full=[u.firstName,u.lastName].filter(Boolean).join(' ')||'Member';
  $('sidebarName').textContent=full;if(s.me)s.me.user.name=full;updateDashboardGreeting();
  showAvatars();
  status.textContent=problems.length?'Some changes did not save: '+problems.join(' · '):'Profile saved.';
  s.profileSaving=false;setProfileInputsDisabled(false);btn.disabled=false;if(!problems.length){s.profileDirty=false;await fillProfile(true);}updateProfileDraftNotice();
});
$('pfManage').onclick=()=>window.Clerk?.openUserProfile?.();

// ---- Extended profile: main game, per-game usernames, banner ----
const BANNERS={theme:'linear-gradient(135deg,#501d83,#b095de)',purple:'linear-gradient(135deg,#6326a6,#bd94ed)',sunset:'linear-gradient(135deg,#f12711,#f5af19)',ocean:'linear-gradient(135deg,#1c92d2,#2af598)',forest:'linear-gradient(135deg,#134e5e,#71b280)',night:'linear-gradient(135deg,#0f2027,#2c5364)'};
function applyBanner(el,value){
  el.dataset.themeBanner=String(value==='preset:theme');
  el.style.backgroundImage=BANNERS.purple;
  if(typeof value==='string'&&value.startsWith('preset:')&&BANNERS[value.slice(7)])el.style.backgroundImage=BANNERS[value.slice(7)];
}
function bannerValue(){return $('pfBanner').value==='custom'?'preset:purple':$('pfBanner').value;}
const bannerCache=new Map();
function clearProfileImages(){for(const entry of profileGifUrls.values())if(entry.url)URL.revokeObjectURL(entry.url);profileGifUrls.clear();for(const entry of bannerCache.values())if(entry.url)URL.revokeObjectURL(entry.url);bannerCache.clear();rosterAvatarCache.clear();}
async function bannerBlobUrl(userId){
 const key=profileScope()+'|'+userId,cached=bannerCache.get(key);if(cached&&(cached.pending||cached.expires>Date.now()))return cached.pending||cached.url;
 if(cached?.url)URL.revokeObjectURL(cached.url);
 const generation=profileCacheGeneration,entry={pending:null,url:null,expires:0};
 entry.pending=(async()=>{const token=await window.Clerk?.session?.getToken();if(!token)throw Error('Sign in required');
 const r=await fetch(apiUrl('/banner/'+encodeURIComponent(userId)),{redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',headers:{Authorization:'Bearer '+token,...(activeViewRole?{'X-View-Role':activeViewRole}:{})}});
 if(!r.ok)throw Error('No banner ('+r.status+')');const blob=await r.blob();if(generation!==profileCacheGeneration||bannerCache.get(key)!==entry)throw Error('Profile context changed');
 entry.url=URL.createObjectURL(blob);entry.expires=Date.now()+PROFILE_MAX_AGE_MS;return entry.url;})().catch(error=>{if(bannerCache.get(key)===entry)bannerCache.delete(key);throw error;}).finally(()=>{entry.pending=null;});
 bannerCache.set(key,entry);while(bannerCache.size>30){const oldest=bannerCache.keys().next().value,old=bannerCache.get(oldest);if(old.url)URL.revokeObjectURL(old.url);bannerCache.delete(oldest);}return entry.pending;
}
async function applyBannerFor(el,value,userId,isCurrent=()=>true){
  applyBanner(el,value);
  if(value!=='upload')return null;
  try{const url=await bannerBlobUrl(userId);if(!isCurrent())return null;el.style.backgroundImage='url("'+url+'")';return url;}catch{return null;}
}
async function uploadBanner(f){
  if(f.size>4*1024*1024)throw Error('Banner is over 4 MB');
  const token=await window.Clerk?.session?.getToken();
  const r=await fetch(apiUrl('/me/banner'),{method:'PUT',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',headers:{Authorization:'Bearer '+token,'Content-Type':f.type||'application/octet-stream'},body:f});
  const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Banner upload failed ('+r.status+')');
  clearProfileReads();
}
function refreshBannerPreview(){
  const v=$('pfBanner').value,f=$('pfBannerFile').files[0];
  $('pfBannerUrlWrap').classList.toggle('hidden',v!=='custom');$('pfBannerFileWrap').classList.toggle('hidden',v!=='upload');
  if(v==='upload'){if(f)$('pfBannerPreview').style.backgroundImage='url("'+URL.createObjectURL(f)+'")';else if(s.me)applyBannerFor($('pfBannerPreview'),'upload',s.me.user.id);}
  else applyBanner($('pfBannerPreview'),bannerValue());
}
$('pfBanner').addEventListener('change',refreshBannerPreview);$('pfBannerFile').addEventListener('change',refreshBannerPreview);$('pfBannerUrl').addEventListener('input',refreshBannerPreview);
async function fillProfile(force=false){
  if(!s.me||s.profileSaving||(!force&&s.profileDirty))return false;const owner=s.me.user.id,editVersion=s.profileEditVersion||0,request=(s.profileLoadId||0)+1;s.profileLoadId=request;
  let prof;try{prof=await api('/profile/'+encodeURIComponent(owner));}catch(error){notify('Profile could not refresh: '+error.message,true);return false;}
  if(s.me?.user.id!==owner||s.profileLoadId!==request||(s.profileEditVersion||0)!==editVersion||s.profileSaving||(!force&&s.profileDirty))return false;
  fillProfileBasics();
  const games=s.games||[];
  $('pfMain').innerHTML='<option value="">None</option>'+games.map(g=>`<option value="${escapeHtml(g.id)}">${escapeHtml(g.name)}</option>`).join('');
  $('pfGames').innerHTML=games.length?games.map(g=>profileGameFields(g,(prof.game_usernames||[]).find(a=>a.game_id===g.id))).join(''):'No games available yet.';
  fillCustomization(prof.customization);$('pfDashboardDisplay').value=s.me.user.dashboard_display||'name';$('pfDiscord').value=prof.discord_username||'';$('pfMain').value=prof.main_game_id||'';$('pfUser').value=prof.username||'';
  (prof.game_usernames||[]).forEach(x=>{const i=$('pfGames').querySelector(`[data-game="${CSS.escape(String(x.game_id))}"]`);if(i)i.value=x.username;});
  const b=prof.banner||'preset:purple';
  if(b.startsWith('https://')){$('pfBanner').value='preset:purple';}else if(b==='upload')$('pfBanner').value='upload';else $('pfBanner').value=BANNERS[b.slice(7)]?b:'preset:purple';
  refreshBannerPreview();renderProfilePreview();s.profileDirty=false;s.profileOwner=owner;updateProfileDraftNotice();return true;
}
function profileGameFields(game,account={}){
 const esc=escapeHtml,ow=window.EsportsHubPlayerGames?.overwatch(game.name),rank=window.EsportsHubPlayerGames?.split(account.rank)||{tier:account.rank||'',division:''};return '<section class="eh-profile-game-edit"><label>'+esc(game.name)+'<input data-game="'+esc(game.id)+'" maxlength="64" placeholder="Username in '+esc(game.name)+'" value="'+esc(account.username||'')+'"/></label><div class="eh-player-game-extra"><div class="eh-grid two"><label>Rank'+(ow?'<select data-game-rank="'+esc(game.id)+'"><option value="">Choose Rank</option>'+['Unranked',...window.EsportsHubPlayerGames.ranks].map(tier=>'<option '+(rank.tier===tier?'selected':'')+'>'+tier+'</option>').join('')+'</select>':'<input data-game-rank="'+esc(game.id)+'" maxlength="64" value="'+esc(account.rank||'')+'" placeholder="Rank or Unranked">')+'</label><label>In-Game Role'+(ow?'<select data-game-role="'+esc(game.id)+'"><option value="">Choose Role</option>'+['Tank','Damage','Support','Flex'].map(role=>'<option '+(account.role===role?'selected':'')+'>'+role+'</option>').join('')+'</select>':'<input data-game-role="'+esc(game.id)+'" maxlength="80" value="'+esc(account.role||'')+'" placeholder="Your In-Game Role">')+'</label></div>'+(ow?'<label>Division (Optional)<select data-game-division="'+esc(game.id)+'"><option value="">No Division</option>'+[5,4,3,2,1].map(n=>'<option '+(rank.division===String(n)?'selected':'')+'>'+n+'</option>').join('')+'</select></label>':'')+'</div></section>';
}

async function saveAppProfile(){
  const game_usernames={};$('pfGames').querySelectorAll('input[data-game]').forEach(i=>{const v=i.value.trim();if(v)game_usernames[i.dataset.game]=v;});
  const details=Object.entries(game_usernames).map(([gameId,username])=>{const get=attr=>$('pfGames').querySelector('['+attr+'="'+CSS.escape(gameId)+'"]')?.value?.trim()||'',tier=get('data-game-rank'),division=get('data-game-division');return {gameId,username,rank:tier+(tier&&tier!=='Unranked'&&division?' '+division:''),role:get('data-game-role')};});
  const requireGames=assignedRoles.some(m=>['player','captain'].includes(m.role));
  try{if(details.length&&requireGames){if(!$('pfMain').value||!details.some(g=>g.gameId===$('pfMain').value))throw Error('Choose a primary game with a saved username.');if(details.some(g=>!g.rank||!g.role))throw Error('Add a rank (or Unranked) and in-game role for each saved game account.');}
   await api('/me/profile','PUT',{customization:customizationFields(),dashboard_display:$('pfDashboardDisplay').value,discord_username:$('pfDiscord').value.trim(),username:$('pfUser').value.trim(),main_game_id:$('pfMain').value||null,banner:bannerValue()||'preset:purple',game_usernames});if(details.length&&$('pfMain').value&&details.every(g=>g.rank&&g.role))await api('/me/player-games','PUT',{mainGameId:$('pfMain').value,games:details});}
  catch(e){throw Error('Game profile: '+e.message);}
  loadedCustomization=customizationFields();$('pfStatusExpiry').value='never';if(s.me){s.me.user.username=$('pfUser').value.trim();s.me.user.dashboard_display=$('pfDashboardDisplay').value;updateDashboardGreeting();if(s.team)await selectTeam(s.team);if(admin())await loadMemberDirectory();}

}
// ---- View another member's profile (Discord-style card) ----
const PRESET_COLORS={purple:'#6326a6',sunset:'#f12711',ocean:'#1c92d2',forest:'#2f7a5a',night:'#2c5364'};
function sampleColor(url){return new Promise(res=>{if(!url)return res(null);const img=new Image();img.crossOrigin='anonymous';img.onload=()=>{try{const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.drawImage(img,0,0,8,8);const d=x.getImageData(0,0,8,8).data;let r=0,g=0,b=0,n=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2];n++;}res(`rgb(${r/n|0},${g/n|0},${b/n|0})`);}catch{res(null);}};img.onerror=()=>res(null);img.src=url;});}
async function profileColor(banner,avatar){
  if(typeof banner==='string'&&banner.startsWith('preset:'))return PRESET_COLORS[banner.slice(7)]||PRESET_COLORS.purple;
  return (typeof banner==='string'&&banner.startsWith('blob:')?await sampleColor(banner):null)||PRESET_COLORS.purple;
}
const pd=$('profileDialog');$('pdClose').onclick=()=>pd.close();
pd.addEventListener('click',e=>{if(e.target===pd)pd.close();});
function trustedAvatar(url){try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&['img.clerk.com','images.clerk.dev'].includes(u.hostname);}catch{return false;}}
function setAvatar(url,name){
  const el=$('pdAvatar');el.replaceChildren();
  if(trustedAvatar(url)){const i=document.createElement('img');i.alt='';i.referrerPolicy='no-referrer';i.src=url;i.onerror=()=>{el.replaceChildren(document.createTextNode(initials));};el.append(i);}
  const initials=(name||'?').split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase();
  if(!el.firstChild)el.textContent=initials;
}
document.addEventListener('click',async e=>{
  const btn=e.target.closest('[data-profile]');if(!btn)return;
  const {profile:uid,name,role}=btn.dataset,scope=profileScope();setProfileTab('about');pd.dataset.profileUser=uid;pd._renderedProfile=null;pd.classList.add('eh-profile-full');setAccountMenu(false);$('pdEdit').classList.toggle('hidden',uid!==s.me?.user?.id);
  pd.style.removeProperty('--pc');showCustomization({name,customization:{}});
  $('pdName').textContent=name;$('pdMeta').textContent='';$('pdRole').textContent=roleLabel(role);paintProfileRoles(uid);
  paintProfileRankBadge($('pdRank'));$('pdMain').textContent='';$('pdGames').textContent='';$('pdDiscord').textContent='';$('pdNote').textContent='Loading…';
  applyBanner($('pdBanner'),'preset:purple');setAvatar(null,name);$('pdMainWrap').classList.add('hidden');
  pd.showModal();window.EsportsHubMessenger?.renderFriendCount(uid);updateTabTitle();const cached=cachedProfile(uid);if(cached)renderCachedProfile(cached,uid);
  try{
    const p=await api('/profile/'+encodeURIComponent(uid));if(!pd.open||pd.dataset.profileUser!==uid||scope!==profileScope())return;
    if(p!==cached)renderCachedProfile(p,uid);
  }catch(err){if(pd.open&&pd.dataset.profileUser===uid&&scope===profileScope())$('pdNote').textContent='Could not load full profile: '+err.message;}
});
function renderCachedProfile(p,uid){
 if(!pd.open||pd.dataset.profileUser!==uid||pd._renderedProfile===p)return;pd._renderedProfile=p;window.EsportsHubMessenger?.renderFriendCount(uid);
 rosterAvatarCache.set(uid,p.image_url||'');
    $('pdName').textContent=p.name||'Member';paintProfileRankBadge($('pdRank'),p);
    $('pdCopyDiscord').disabled=!p.discord_username;$('pdCopyDiscord').textContent='Copy';
    $('pdMeta').textContent=p.username?'@'+p.username:'';$('pdDiscord').textContent=p.discord_username||'Not provided';
    setAvatar(p.image_url,p.name||'Member');
    void applyBannerFor($('pdBanner'),p.banner,uid,()=>pd.open&&pd.dataset.profileUser===uid);
    const main=(s.games.find(g=>g.id===p.main_game_id)||{}).name||p.main_game_name;
    $('pdMain').textContent=main||'';$('pdMainWrap').classList.toggle('hidden',!main);
    const list=(p.game_usernames||[]).map(x=>`<div class="eh-ign"><span>${escapeHtml(x.game_name||'Game')}</span><strong>${escapeHtml(x.username)}</strong><small class="eh-muted eh-player-game-meta"><span class="eh-rank-symbol">${window.EsportsHubPlayerGames?.overwatch(x.game_name)?window.EsportsHubPlayerGames.icon(x.rank):''}</span>${escapeHtml([x.rank,x.role].filter(Boolean).join(' · '))}</small></div>`).join('');
    $('pdGames').innerHTML=list||'<span class="eh-muted">None added yet.</span>';if(p.faceit_account){const block=schEl('section','eh-faceit-profile-account');block.append(schEl('h4','','FACEIT'),faceitAccountDetails(p.faceit_account),schEl('p','eh-muted',p.faceit_account.manager_confirmed?'Manager-confirmed team association · self-declared account':'Self-declared FACEIT account'));$('pdGames').append(block);}$('pdNote').textContent='';
    pd.style.setProperty('--pc',PRESET_COLORS[(p.banner||'').replace('preset:','')]||PRESET_COLORS.purple);showCustomization(p);paintProfileRoles(uid,p);updateTabTitle();
}
document.addEventListener('eh-profile-cache',event=>{
 const {path,data,error,scope}=event.detail;if(scope!==profileScope())return;const uid=decodeURIComponent(path.slice('/profile/'.length));
 if(data){if(pd.open&&pd.dataset.profileUser===uid)renderCachedProfile(data,uid);if(s.me?.user.id===uid&&$('openSelfProfile').getAttribute('aria-expanded')==='true')renderAccountMiniProfile(data,uid,s.miniProfileRequest);}
 if(error){if(pd.open&&pd.dataset.profileUser===uid){pd.close();notify('Profile is no longer available: '+error.message,true);}if(s.me?.user.id===uid){$('accountMiniProfile').replaceChildren();setAccountMenu(false);}}
});
// ---- Admin: reorder teams ----
function arrangedTeams(teams,ids){if(ids.length!==teams.length||new Set(ids).size!==ids.length)return null;const byId=new Map(teams.map(t=>[t.id,t]));return ids.every(id=>byId.has(id))?ids.map(id=>byId.get(id)):null;}
async function saveTeamArrangement(ids,focusId){
 if(!admin()||s.teamOrderSaving)return;const ordered=arrangedTeams(s.teams,ids);if(!ordered)return;
 const previous=[...s.teams];if(previous.every((t,i)=>t.id===ids[i]))return;s.teamOrderSaving=true;s.teams=ordered;renderTeams();
 try{await api('/teams/order','PUT',{ids});renderDashboard();renderDefaultTeamSettings();notify('Team order saved.');}
 catch(error){s.teams=previous;notify('Could not save team order: '+error.message,true);}
 finally{s.teamOrderSaving=false;renderTeams();if(focusId){const handle=[...$('organizationTeamList').querySelectorAll('[data-team-id]')].find(h=>h.dataset.teamId===focusId)?.querySelector('button');handle?.focus();}}
}
function beginTeamDrag(event,row,handle,list){
 if(event.button!==0||!admin()||s.teamOrderSaving)return;event.preventDefault();const pointerId=event.pointerId,initial=[...list.querySelectorAll('[data-team-id]')],original=initial.map(x=>x.dataset.teamId),centers=initial.map(x=>{const r=x.getBoundingClientRect();return r.top+r.height/2;}),startY=event.clientY,originalIndex=initial.indexOf(row);let targetIndex=originalIndex,dragging=false;s.teamDragActive=true;
 const move=e=>{if(e.pointerId!==pointerId)return;if(Math.abs(e.clientY-startY)<5&&!dragging)return;dragging=true;row.classList.add('eh-team-dragging');handle.setAttribute('aria-pressed','true');e.preventDefault();const next=centers.reduce((best,y,i)=>Math.abs(y-e.clientY)<Math.abs(centers[best]-e.clientY)?i:best,0);if(next===targetIndex)return;targetIndex=next;const preview=initial.filter(x=>x!==row);preview.splice(next,0,row);for(const item of preview)list.append(item);};
 const finish=e=>{if(e.pointerId!==pointerId)return;document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',finish);document.removeEventListener('pointercancel',cancel);window.removeEventListener('blur',blur);s.teamDragActive=false;row.classList.remove('eh-team-dragging');handle.removeAttribute('aria-pressed');if(dragging&&targetIndex!==originalIndex){const ids=original.filter(id=>id!==row.dataset.teamId);ids.splice(targetIndex,0,row.dataset.teamId);void saveTeamArrangement(ids,row.dataset.teamId);}else renderOrganizationDirectory();};
 const cancel=e=>{if(e.pointerId!==pointerId)return;targetIndex=originalIndex;finish(e);};const blur=()=>cancel({pointerId});document.addEventListener('pointermove',move,{passive:false});document.addEventListener('pointerup',finish);document.addEventListener('pointercancel',cancel);window.addEventListener('blur',blur);
}

// ---- Schedule: date-sorted list + month calendar ----
s.events=[];
s.schedView=(()=>{try{return localStorage.getItem('eh_sched_view')||'list';}catch{return 'list';}})();
s.calMonth=easternWallDate(new Date());s.calMonth.setDate(1);s.calSel=null;
const schEl=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const schDay=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const schTime=d=>d.toLocaleTimeString('en-US',{timeZone:EASTERN_ZONE,hour:'numeric',minute:'2-digit',hour12:true,timeZoneName:'short'});
const schType=t=>String(t||'event').replace(/[^a-z]/g,'')||'event';
function schCard(e,agenda=false){
 const c=schEl('article','eh-item sch-card sch-'+schType(e.type));
 const rail=schEl('div','sch-time-rail');rail.append(schEl('span','sch-time',e.d.toLocaleTimeString('en-US',{timeZone:EASTERN_ZONE,hour:'numeric',minute:'2-digit',hour12:true})),schEl('small','',new Intl.DateTimeFormat('en-US',{timeZone:EASTERN_ZONE,timeZoneName:'short'}).formatToParts(e.d).find(p=>p.type==='timeZoneName')?.value||'Eastern'));
 const body=schEl('div','sch-card-body'),top=schEl('div','sch-top');top.append(eventTypeBadge(e.type,e));
 if(e._team)top.append(schEl('span','eh-schedule-team',`${e._team.name} · ${e._team.game_name}`));
 const title=schEl('h3','sch-event-title',e.title);
 const heading=agenda?schEl('header','sch-agenda-event-header'):body;
 heading.append(top,title);if(e.opponent)heading.append(schEl('p','sch-opponent','vs '+e.opponent));
 if(agenda){
  const date=schEl('time','sch-agenda-event-when',new Intl.DateTimeFormat('en-US',{timeZone:EASTERN_ZONE,weekday:'long',month:'long',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(e.d));
  date.dateTime=e.d.toISOString();
  heading.append(date);body.append(heading);
 }
 if(e.notes){const notes=schEl('details','sch-event-notes');notes.append(schEl('summary','','Event notes'));const text=schEl('div','eh-rich-notes');text.innerHTML=formatNotes(e.notes);notes.append(text);body.append(notes);}
 const resultHost=schEl('div','');appendEventResult(resultHost,e);const result=resultHost.querySelector('.eh-event-result');
 const footer=schEl('div','sch-card-actions');appendEventPlan(footer,e);appendEventAttendance(footer,e);
 const management=schEl('details','sch-manage'),actions=schEl('div','sch-manage-actions');management.append(schEl('summary','','Manage event'));
 if(result){for(const button of [...result.querySelectorAll('button:not(.eh-faceit-stats-action)')])actions.append(button);const message=result.querySelector('.eh-result-sync-message');if(message)actions.append(message);body.append(result);}
 if(e._team){const open=schEl('button','eh-btn tiny sch-secondary','Open team schedule');open.type='button';open.onclick=async()=>{open.disabled=true;try{s.scheduleScope='';await selectTeam(e._team);go('schedule');}catch(error){notify(error.message,true);}finally{open.disabled=false;}};footer.append(open);}
 if(!e._team&&s.team&&managesTeam(s.team)&&(e.type!=='esports'||canCreateEsportsEvent())){const edit=schEl('button','eh-btn tiny','Edit Event');edit.type='button';edit.onclick=()=>openTeamEditor('events',e);const remove=schEl('button','eh-btn tiny eh-delete-event','Delete event');remove.type='button';remove.onclick=()=>deleteTeamEvent(e,remove);actions.append(edit,remove);}
 if(actions.children.length){management.append(actions);footer.append(management);}
 body.append(footer);if(!agenda)c.append(rail);c.append(body);return c;
}
function schList(box,evs){
 if(!evs.length){box.append(schEl('div','sch-empty','No events match this view. Try another team, event type, or search.'));return;}
 const todayKey=easternDay(new Date()),upcoming=evs.filter(e=>easternDay(e.d)>=todayKey),past=evs.filter(e=>easternDay(e.d)<todayKey).reverse(),layout=schEl('div','hud-agenda-layout'),index=schEl('nav','hud-agenda-index'),detail=schEl('section','hud-agenda-detail');index.setAttribute('aria-label','Agenda Events');detail.setAttribute('aria-label','Selected Event');
 const active=s.agendaEventId;
 function choose(event){
  s.agendaEventId=event.id;detail.replaceChildren(schCard(event,true));
  index.querySelectorAll('button[data-event-id]').forEach(button=>button.setAttribute('aria-current',String(button.dataset.eventId===String(event.id))));
 }
 function appendDays(container,events){
  let dayKey,rows;
  const formatDay=new Intl.DateTimeFormat('en-US',{timeZone:EASTERN_ZONE,weekday:'long',month:'short',day:'numeric'});
  for(const event of events){
   const key=easternDay(event.d);
   if(key!==dayKey){
    dayKey=key;
    const group=schEl('section','sch-agenda-day');
    group.append(schEl('h4','sch-agenda-day-label',key===todayKey?'Today · '+formatDay.format(event.d):formatDay.format(event.d)));
    rows=schEl('div','sch-agenda-day-events');group.append(rows);container.append(group);
   }
   const button=schEl('button','hud-agenda-choice');button.type='button';button.dataset.eventId=event.id;
   const text=schEl('span','hud-agenda-copy');text.append(schEl('strong','',event.title));
   if(event.opponent)text.append(schEl('small','','vs '+event.opponent));
   const time=schEl('time','sch-agenda-row-time',schTime(event.d));time.dateTime=event.d.toISOString();
   button.append(time,text,eventTypeBadge(event.type,event));button.onclick=()=>choose(event);rows.append(button);
  }
 }
 index.append(schEl('h3','sch-agenda-heading','Upcoming events'));
 appendDays(index,upcoming);if(!upcoming.length)index.append(schEl('p','eh-muted','No upcoming events.'));
 if(past.length){const older=document.createElement('details');older.className='sch-past';older.append(schEl('summary','','Past Events ('+past.length+')'));appendDays(older,past);index.append(older);if(!upcoming.length||past.some(event=>event.id===active))older.open=true;}
 layout.append(index,detail);box.append(layout);choose(evs.find(event=>event.id===active)||upcoming[0]||past[0]);
}
function externalArrow(node){const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('class','eh-external-arrow');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','1.8');icon.setAttribute('stroke-linecap','round');icon.setAttribute('stroke-linejoin','round');icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M7 17 17 7M7 7h10v10');icon.append(path);node.append(icon);return node;}
function schCalendar(box,evs){
  const m=s.calMonth,y=m.getFullYear(),mo=m.getMonth(),now=easternWallDate(new Date()),todayKey=schDay(now);
  if(!s.calSel)s.calSel=todayKey;
  const head=schEl('div','sch-calhead');
  const btn=(label,aria,fn)=>{const b=schEl('button','eh-btn',label);b.type='button';b.setAttribute('aria-label',aria);b.onclick=fn;return b;};
  head.append(btn('‹','Previous month',()=>{s.calMonth=new Date(y,mo-1,1);renderSchedule();}),
    schEl('strong','',m.toLocaleDateString(undefined,{month:'long',year:'numeric'})),
    btn('Today','Go to today',()=>{s.calMonth=new Date(now.getFullYear(),now.getMonth(),1);s.calSel=todayKey;renderSchedule();}),
    btn('›','Next month',()=>{s.calMonth=new Date(y,mo+1,1);renderSchedule();}));
  const byDay={};evs.forEach(e=>{(byDay[easternDay(e.d)]=byDay[easternDay(e.d)]||[]).push(e);});
  const grid=schEl('div','sch-grid');grid.setAttribute('aria-label','Monthly calendar');
  ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(d=>grid.append(schEl('div','sch-dow',d)));
  const first=new Date(y,mo,1),weeks=Math.ceil((first.getDay()+new Date(y,mo+1,0).getDate())/7);
  for(let i=0;i<weeks*7;i++){
    const d=new Date(y,mo,1-first.getDay()+i),k=schDay(d),list=byDay[k]||[];
    const cell=schEl('button','sch-cell'+(d.getMonth()!==mo?' other':'')+(k===todayKey?' today':'')+(k===s.calSel?' sel':''));
    cell.type='button';cell.setAttribute('aria-label',d.toLocaleDateString(undefined,{dateStyle:'full'})+', '+list.length+' events');cell.setAttribute('aria-pressed',String(k===s.calSel));if(k===todayKey)cell.setAttribute('aria-current','date');
    cell.append(schEl('span','sch-num',String(d.getDate())));if(list.length){const count=schEl('span','sch-event-count',String(list.length));count.setAttribute('aria-hidden','true');cell.append(count);}
    list.slice(0,3).forEach(e=>cell.append(schEl('span','sch-chip sch-'+schType(e.type),schTime(e.d)+' '+(e._team?e._team.name+' · ':'')+e.title)));
    if(list.length>3)cell.append(schEl('span','sch-more','+'+(list.length-3)+' more'));
    cell.onclick=()=>{s.calSel=k;const di=document.querySelector('#eventForm [name=date]');if(di)di.value=k;renderSchedule();};
    grid.append(cell);
  }
  const month=schEl('section','sch-calendar-month');month.append(head,grid);box.append(month);
  const [sy,sm,sd]=s.calSel.split('-').map(Number),view=schEl('div','sch-dayview');
  view.append(schEl('h3','sch-day',new Date(sy,sm-1,sd).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'})));
  const todays=(byDay[s.calSel]||[]).slice().sort((a,b)=>a.d-b.d);view.append(schEl('p','sch-day-count eh-muted',todays.length+' scheduled event'+(todays.length===1?'':'s')));
  if(todays.length){const cards=schEl('div','sch-calendar-event-list sch-calendar-details');todays.forEach(e=>cards.append(schCard(e,true)));view.append(cards);}else view.append(schEl('p','eh-muted','No events this day.'));
  box.append(view);
}
function academicSeasonKey(value){const d=value instanceof Date?value:new Date(value);return Number.isFinite(d.getTime())?d.getUTCFullYear()+(d.getUTCMonth()<7?'-spring':'-fall'):'';}
function academicSeasonLabel(key){return /^\d{4}-(spring|fall)$/.test(key)?(key.endsWith('-spring')?'Spring ':'Fall ')+key.slice(0,4):'Academic Season';}
function matchProvider(e){if(e.result_source==='faceit'||String(e.id||'').startsWith('faceit-'))return 'faceit';if(e.necc_match_id||String(e.result_source||'').startsWith('necc'))return 'necc';return 'other';}
function renderSchedule(){
  if(location.hash==='#schedule')updateTabTitle('schedule');
  const box=$('events');box.replaceChildren();
  const bar=schEl('div','sch-bar');
  const teamLabel=schEl('label','eh-schedule-filter','Team '),teamSelect=document.createElement('select');teamSelect.setAttribute('aria-label','Schedule team filter');
  if((s.teams||[]).length>1){const all=document.createElement('option');all.value='all';all.textContent='All Teams';teamSelect.append(all);}
  for(const team of s.teams||[]){const option=document.createElement('option');option.value=team.id;option.textContent=`${team.name} · ${team.game_name}`;teamSelect.append(option);}
  teamSelect.value=s.scheduleScope==='all'&&s.teams.length>1?'all':s.team?.id||'';teamSelect.disabled=!s.teams.length;
  teamSelect.onchange=async()=>{teamSelect.disabled=true;try{if(teamSelect.value==='all'){s.scheduleScope='all';s.scheduleAllEvents=null;await loadAllScheduleEvents();}else{const team=s.teams.find(t=>t.id===teamSelect.value);s.scheduleRequest=(s.scheduleRequest||0)+1;s.scheduleLoading=false;s.scheduleScope='';if(team)await selectTeam(team);}}catch(error){notify(error.message,true);renderSchedule();}finally{teamSelect.disabled=!s.teams.length;}};teamLabel.append(teamSelect);bar.append(teamLabel);attachTeamGameFilter(teamSelect,s.teams||[]);
  const viewToggle=schEl('div','sch-view-toggle');viewToggle.setAttribute('aria-label','Schedule view');
  [['list','Agenda'],['calendar','Calendar']].forEach(([v,label])=>{
    const b=schEl('button','eh-btn',label);b.type='button';b.setAttribute('aria-pressed',String(s.schedView===v));
    b.onclick=()=>{s.schedView=v;try{localStorage.setItem('eh_sched_view',v);}catch{}renderSchedule();};viewToggle.append(b);
  });
  bar.append(viewToggle);
  box.append(bar);
  const all=s.scheduleScope==='all'&&(s.teams||[]).length>1;
  $('eventForm').classList.toggle('hidden',all||!canCreateEvents(s.team));
  $('scheduleCreate').classList.toggle('hidden',all||!canCreateEvents(s.team));
  if(!all&&canCreateEvents(s.team)){const create=schEl('button','eh-btn sch-create-button','+ Create event');create.type='button';create.onclick=()=>openEventComposer();bar.append(create);}
  if(all&&!s.scheduleAllEvents&&!s.scheduleLoading){void loadAllScheduleEvents();return;}
  if(all&&s.scheduleLoading){box.append(schEl('p','eh-muted','Loading schedules for all teams…'));return;}
  if(all){box.append(schEl('p','eh-muted','Showing all accessible teams. Open a team schedule to create or edit its events.'));if(s.scheduleErrors?.length){const warning=schEl('p','eh-alert',`Could not load: ${s.scheduleErrors.join(', ')}. The combined schedule is incomplete.`),retry=schEl('button','eh-btn tiny','Retry');retry.type='button';retry.onclick=()=>{s.scheduleAllEvents=null;void loadAllScheduleEvents();};box.append(warning,retry);}}
  const evs=(all?s.scheduleAllEvents||[]:s.events||[]).map(e=>({...e,d:new Date(e.starts_at)})).filter(e=>!isNaN(e.d)).sort((a,b)=>a.d-b.d);
  const upcoming=evs.filter(e=>e.d>=new Date()&&!['final','cancelled','postponed'].includes(e.result_status)&&!String(e.title).startsWith('[Cancelled]'));
  const overview=schEl('div','sch-overview');for(const [value,label] of [[upcoming.filter(e=>e.d-Date.now()<7*86400000).length,'in the next 7 days'],[upcoming.filter(e=>e.type==='match').length,upcoming.filter(e=>e.type==='match').length===1?'upcoming match':'upcoming matches'],[upcoming.filter(e=>['practice','scrim'].includes(e.type)).length,'practices']]){const metric=schEl('div','');metric.append(schEl('strong','',String(value)),schEl('span','',label));overview.append(metric);}box.append(overview);
  const filters=schEl('div','sch-filters'),search=document.createElement('input');search.type='search';search.placeholder='Search events or opponents';search.setAttribute('aria-label','Search events or opponents');search.value=s.scheduleSearch||'';
  const type=document.createElement('select');type.setAttribute('aria-label','Filter games and events');
  for(const [value,label] of [['','All Games & Events'],['match','All Games'],['faceit','FACEIT Games'],['necc','NECC Games'],['other','Other Games'],['practice','Practices'],['vod','VOD Reviews'],['esports','Esports Events'],['event','Other Events']])type.append(new Option(label,value));
  const providers=new Set(['faceit','necc','other']);type.value=s.scheduleProvider||s.scheduleType||'';if(type.selectedIndex<0)type.value='';const semester=document.createElement('select');semester.setAttribute('aria-label','NECC Academic Season');semester.append(new Option('All NECC Seasons','all'));const currentSemester=academicSeasonKey(new Date()),seasons=[...new Set([currentSemester,...evs.filter(e=>matchProvider(e)==='necc').map(e=>academicSeasonKey(e.d))])].filter(Boolean).sort((a,b)=>Number(b.slice(0,4))-Number(a.slice(0,4))||Number(b.endsWith('-fall'))-Number(a.endsWith('-fall')));for(const key of seasons)semester.append(new Option(academicSeasonLabel(key)+(key===currentSemester?' · Current':''),key));semester.value=seasons.includes(s.scheduleNeccSeason)||s.scheduleNeccSeason==='all'?s.scheduleNeccSeason:currentSemester;filters.append(search,type,semester);
  const count=schEl('p','sch-filter-count'),view=schEl('div','sch-results');box.append(filters,count,view);
  const draw=()=>{const selected=type.value,provider=providers.has(selected)?selected:'',eventType=provider?'match':selected;s.scheduleSearch=search.value;s.scheduleType=eventType;s.scheduleProvider=provider;semester.hidden=provider!=='necc';s.scheduleNeccSeason=semester.value;const query=search.value.trim().toLowerCase(),filtered=evs.filter(e=>(provider!=='necc'||semester.value==='all'||academicSeasonKey(e.d)===semester.value)&&(!provider||(e.type==='match'&&matchProvider(e)===provider))&&(!eventType||(e.type==='scrim'?'practice':e.type)===eventType)&&(!query||[e.title,e.opponent,e.notes,e._team?.name].some(x=>String(x||'').toLowerCase().includes(query))));count.textContent=`${filtered.length} event${filtered.length===1?'':'s'} · All times Eastern (EST/EDT)`;view.replaceChildren();if(s.schedView==='calendar')schCalendar(view,filtered);else schList(view,filtered);};
  search.oninput=draw;type.onchange=draw;semester.onchange=draw;draw();
}


// Player-centered dashboard, roster, team availability and profile entry point.
function profileButton(m){if(guestTeam(s.team))return '';const id=m.user_id||m.id||'',name=m.display_name||m.name||'Member',role=m.role||'player';return `<button type="button" class="eh-btn tiny" data-profile="${escapeHtml(id)}" data-name="${escapeHtml(name)}" data-role="${escapeHtml(role)}">Profile</button>`;}
// Whole-hour overlap, based on each player's saved half-hour slots (Monday first).
function weeklyAvailabilityInsights(players,entries){
 const squad=[...new Map(players.map(p=>[String(p.user_id||p.id),p])).values()],schedules=new Map(entries.map(e=>[String(e.user_id),new Set((e.slots||[]).map(Number))])),starters=squad.filter(p=>p.roster_status!=='sub'),total=squad.length;
 const candidate=(day,start)=>{const slots=[day*48+start,day*48+start+1],available=squad.filter(p=>slots.every(slot=>schedules.get(String(p.user_id||p.id))?.has(slot))),starting=starters.filter(p=>available.includes(p));return {day,start,count:available.length,total,starters:starting.length,starterTotal:starters.length,allStarters:starters.length>0&&starting.length===starters.length};};
 const better=(a,b)=>b.count>a.count||(b.count===a.count&&b.starters>a.starters)?b:a;
 const days=Array.from({length:7},(_,day)=>Array.from({length:24},(_,hour)=>{const first=candidate(day,hour*2);return hour===23?first:better(first,candidate(day,hour*2+1));}));
 const best=days.flat().reduce((best,cell)=>!best?cell:better(best,cell),null);
 return {total,days,best:best?.count?best:null};
}
function renderAvailabilityCoverageChart(data){
 const insight=weeklyAvailabilityInsights(data.players,[...data.schedules.values()]),days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
 const root=schEl('section','eh-availability-coverage-chart'),heading=schEl('div','eh-row'),picker=document.createElement('select'),bars=schEl('div','eh-coverage-bars'),detail=schEl('p','eh-muted');
 heading.append(schEl('h3','','Hourly Availability'),picker);picker.setAttribute('aria-label','Availability graph day');days.forEach((day,i)=>picker.append(new Option(day,String(i))));
 picker.value=String(insight.best?.day??0);bars.setAttribute('role','group');bars.setAttribute('aria-label','Available players for full one-hour windows');detail.setAttribute('role','status');
 function draw(){bars.replaceChildren();const day=Number(picker.value),cells=insight.days[day];for(let h=0;h<24;h++){const cell=cells[h],button=schEl('button','eh-coverage-hour'),bar=schEl('span','eh-coverage-bar'),label=days[day]+' '+availabilityTime(cell.start)+'–'+availabilityTime(cell.start+2)+' · '+cell.count+'/'+cell.total+' available';button.type='button';button.title=label;button.setAttribute('aria-label',label);button.setAttribute('aria-pressed','false');bar.style.setProperty('--coverage-height',Math.round(100*cell.count/Math.max(1,cell.total))+'%');bar.classList.toggle('all-starters',cell.allStarters);button.append(bar);button.onclick=()=>{bars.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));detail.textContent=label;};bars.append(button);}detail.textContent='Select an hour to view the best full one-hour window.';}
 picker.onchange=draw;root.append(heading,bars);const axis=schEl('div','eh-coverage-axis');for(const label of ['12 AM','6 AM','12 PM','6 PM','12 AM'])axis.append(schEl('span','',label));root.append(axis,detail);draw();return root;
}

function dashboardData(now=new Date()){
 const players=[...new Map((s.teamMembers||[]).filter(m=>['captain','player'].includes(m.role)).map(m=>[String(m.user_id||m.id),m])).values()];
 const schedules=new Map((s.teamAvailability||[]).map(a=>[String(a.user_id),a]));
 const events=(s.events||[]).filter(e=>!isNaN(new Date(e.starts_at)));
 const upcoming=events.filter(e=>new Date(e.starts_at)>=now&&!['cancelled','postponed','final'].includes(e.result_status)&&!String(e.title).startsWith('[Cancelled]')).sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at));
 const results=events.filter(e=>e.result_status==='final'&&e.team_score!=null&&e.opponent_score!=null).sort((a,b)=>new Date(b.starts_at)-new Date(a.starts_at)).slice(0,3);
 const submitted=players.filter(m=>schedules.has(String(m.user_id||m.id)));
 const missing=players.filter(m=>!schedules.has(String(m.user_id||m.id)));
 let atNext=[];if(upcoming[0]){const p=easternParts(upcoming[0].starts_at),date=new Date(`${p.year}-${p.month}-${p.day}T12:00:00Z`),day=(date.getUTCDay()+6)%7,slot=day*48+Number(p.hour)*2+(Number(p.minute)>=30?1:0);atNext=submitted.filter(m=>(schedules.get(String(m.user_id||m.id)).slots||[]).map(Number).includes(slot));}
 return {players,schedules,upcoming,results,submitted,missing,atNext};
}
function guestOnly(){return !!s.me?.roles?.length&&s.me.roles.every(m=>m.role==='guest');}
function dashboardRoleSubtitle(roles,team,activeRole=''){
 const relevant=(roles||[]).filter(m=>m.team_id?m.team_id===team?.id:m.game_id?m.game_id===team?.game_id:true);
 const priority=['admin','game_manager','team_manager','captain','coach','player','guest'];
 const primary=relevant.find(m=>m.role===activeRole)||priority.map(role=>relevant.find(m=>m.role===role)).find(Boolean);
 const label=primary?roleLabel(primary.role):'Member';
 return [team?.name?team.name+' '+label:label,team?.game_name||primary?.game_name].filter(Boolean).join(' · ');
}
async function openDashboardEvent(event,team){if(!event||!team){notify('Select a team and reload its events.',true);return;}try{if(guestTeam(team))openGuestEvent(event);else await openEventPlan(event,team);}catch(error){notify('Could not open event: '+error.message,true);}}
function bindDashboardEventActions(){$('dashEvents').addEventListener('click',event=>{const button=event.target.closest('[data-dashboard-event]');if(!button)return;const match=(s.events||[]).find(item=>String(item.id)===button.dataset.dashboardEvent);void openDashboardEvent(match,match?._team||s.team);});}
function dashboardUpcomingList(upcoming,featured){
 return upcoming.filter(event=>event!==featured&&(!featured?.id||event.id!==featured.id));
}
function renderDashboard(){
 if(s.currentPage==='faceithistory')void renderFaceitPastSeasons();
 faceitDashboard(s.team);
 if(!$('dashNext'))return;const d=dashboardData(),next=d.upcoming[0],name=m=>m.display_name||m.name||'Team member',esc=escapeHtml;
 $('roles').textContent=dashboardRoleSubtitle(s.me?.roles,s.team,activeViewRole);
 const picker=$('dashboardTeamSelect');picker.replaceChildren();const followed=new Set(s.me?.user.followed_team_ids||[]);for(const [title,teams]of followed.size?[['Following',(s.teams||[]).filter(t=>followed.has(t.id))],['Other Teams',(s.teams||[]).filter(t=>!followed.has(t.id))]]:[['',(s.teams||[])]] ){const group=title?document.createElement('optgroup'):picker;if(title)group.label=title;for(const t of teams){const o=document.createElement('option');o.value=t.id;o.textContent=`${t.name} · ${t.game_name}`;group.append(o);}if(title&&teams.length)picker.append(group);}picker.value=s.team?.id||'';picker.disabled=!!s.roleSwitching||!(s.teams||[]).length;attachTeamGameFilter(picker,s.teams||[]);
 $('dashNext').innerHTML=next?`<h2 class="eh-next-title">${esc(next.title)}</h2><p class="eh-next-time">${esc(fmt(next.starts_at))}</p><div class="eh-next-meta"><span class="sch-type" data-event-type="${esc(next.type==='scrim'?'practice':next.type)}" data-match-provider="${next.type==='match'?matchProvider(next):'other'}">${esc(eventTypeBadge(next.type,next).textContent)}</span>${next.opponent?`<span>Opponent: <strong>${esc(next.opponent)}</strong></span>`:''}<span>${esc(s.team?.name||'')}</span></div>${next.notes?`<p class="eh-next-note">${esc(next.notes)}</p>`:''}`:`<h2 class="eh-next-title">${s.team?'No upcoming sessions':'Your team overview starts here'}</h2><p class="eh-muted">${s.team?'No future events are currently listed. Open Schedule to review past events or add a session.':'An administrator can assign you to a team, or you can accept a team invitation.'}</p>`;
 const heroContent=schEl('div','eh-next-content');while($('dashNext').firstChild)heroContent.append($('dashNext').firstChild);$('dashNext').append(heroContent);
 if(next){const tile=schEl('div','eh-next-date');tile.append(schEl('span','',new Date(next.starts_at).toLocaleDateString('en-US',{timeZone:EASTERN_ZONE,month:'short'})),schEl('strong','',new Date(next.starts_at).toLocaleDateString('en-US',{timeZone:EASTERN_ZONE,day:'numeric'})),schEl('small','',new Date(next.starts_at).toLocaleDateString('en-US',{timeZone:EASTERN_ZONE,weekday:'short'})));const content=heroContent;const schedule=schEl('button','eh-btn tiny eh-hero-schedule','Open schedule');schedule.type='button';schedule.onclick=()=>go('schedule');const actions=schEl('div','eh-next-actions');if(s.team){if(guestTeam(s.team)){const view=schEl('button','eh-btn tiny','View Event');view.type='button';view.onclick=()=>openGuestEvent(next);actions.append(view);}else appendEventPlan(actions,next);}if(!guestOnly())actions.append(schedule);const maps=schEl('button','eh-btn tiny','View Maps');maps.type='button';maps.onclick=()=>openDashboardMaps();actions.append(maps);if(next.necc_match_id&&/^[a-z0-9]{10,40}$/.test(next.necc_match_id)){const link=schEl('a','eh-btn tiny','Open NECC Match / Check-In');link.href='https://necc.v1.leagueos.gg/league/matches/'+next.necc_match_id;link.target='_blank';link.rel='noopener noreferrer';actions.append(link);}content.append(actions);$('dashNext').prepend(tile);}

 const week=d.upcoming.filter(e=>new Date(e.starts_at)-Date.now()<=7*86400000).length;
 $('dashSummary').innerHTML=[['Next 7 days',String(week),week===1?'scheduled session':'scheduled sessions'],['Weekly availability',`${d.submitted.length} / ${d.players.length}`,'players submitted'],['Roster',String(d.players.length),'starters and substitutes']].map(([label,value,note])=>`<div class="eh-panel"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`).join('');
 const remaining=dashboardUpcomingList(d.upcoming,next);$('dashEvents').replaceChildren();for(const event of remaining.slice(0,6)){
  const row=schEl('div','eh-upcoming-row'),date=schEl('div','eh-upcoming-date');date.append(schEl('strong','',new Date(event.starts_at).toLocaleDateString('en-US',{timeZone:EASTERN_ZONE,day:'numeric'})),schEl('small','',new Date(event.starts_at).toLocaleDateString('en-US',{timeZone:EASTERN_ZONE,month:'short'})));
  const info=schEl('div','eh-upcoming-info');info.append(schEl('strong','',event.title),schEl('small','',fmt(event.starts_at)));
  const detail=schEl('div','hud-schedule-detail');detail.append(eventTypeBadge(event.type,event));if(event.opponent)detail.append(schEl('span','','vs '+event.opponent));if(event.duration_minutes)detail.append(schEl('span','',event.duration_minutes+' Min'));if(event.notes)info.append(schEl('p','eh-muted',event.notes));
  const open=schEl('button','eh-dashboard-open','Event Details');open.type='button';open.setAttribute('aria-label','View '+event.title);open.dataset.dashboardEvent=String(event.id);row.append(date,info,detail,open);$('dashEvents').append(row);
 }if(!remaining.length)$('dashEvents').append(schEl('p','eh-card-empty',next?'You’re all caught up. No additional upcoming events.':'No upcoming events for this team.'));
 if(remaining.length>6)$('dashEvents').append(schEl('p','eh-muted','Showing the next 6 events. Open Full Schedule for all '+remaining.length+'.'));

 const mine=d.schedules.get(String(s.me?.user?.id)),onRoster=d.players.some(m=>String(m.user_id||m.id)===String(s.me?.user?.id));
 $('dashResults').replaceChildren();for(const event of d.results.slice(0,3)){const row=schEl('div','eh-hud-result-row'),info=schEl('div','eh-hud-row-main','vs '+(event.opponent||event.title)),outcome=event.team_score>event.opponent_score?'W':event.team_score<event.opponent_score?'L':'D',score=schEl('span',outcome==='L'?'eh-hud-loss':'eh-hud-win',outcome+' '+Number(event.team_score)+'–'+Number(event.opponent_score));row.append(info,score);$('dashResults').append(row);}if(!d.results.length)$('dashResults').append(schEl('p','eh-muted','No final scores recorded yet.'));
 const reports=(s.teamReports||[]).slice().sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0)).slice(0,3);
 $('dashReports').replaceChildren();for(const report of reports){const row=schEl('div','eh-hud-note-row'),title=schEl('button','eh-hud-note-link',report.title);title.type='button';title.onclick=()=>go('reports');const date=schEl('span','eh-muted',report.created_at?new Intl.DateTimeFormat('en-US',{timeZone:EASTERN_ZONE,month:'short',day:'numeric'}).format(new Date(report.created_at)):'');row.append(title,date);$('dashReports').append(row);}if(!reports.length)$('dashReports').append(schEl('p','eh-muted','No shared team notes yet.'));
 const members=s.teamMembers||[],contacts=[...new Map(members.filter(m=>['coach','team_manager','game_manager'].includes(m.role)).map(m=>[`${m.user_id||m.id}:${m.role}`,m])).values()];
 $('dashContacts').innerHTML=contacts.map(m=>`<div class="eh-contact"><div class="eh-roster-identity">${rosterAvatar(m)}<div><strong>${esc(name(m))}</strong><small>${esc(roleLabel(m.role))}</small></div></div>${profileButton(m)}</div>`).join('')||'<p class="eh-muted">No coach, game manager, or team manager is assigned to this team.</p>';
 loadRosterAvatars($('dashContacts'));
 const actions=[];if(s.team&&onRoster&&!mine)actions.push(['Submit your availability','Help your team find practice times.','availability']);if(s.team&&d.missing.length)actions.push([`${d.missing.length} missing weekly schedules`,d.missing.map(name).join(', '),'availability']);if(s.team&&!next)actions.push(['No upcoming sessions','Check the schedule with your captain or manager.','schedule']);if(!reports.length&&s.team)actions.push(['No shared team notes','Open Notes for map strategies, hero compositions, and reviews.','reports']);
 $('dashActions').innerHTML=actions.map(([title,detail,page])=>`<div class="eh-item"><strong>${esc(title)}</strong><p class="eh-muted">${esc(detail)}</p><button class="eh-btn tiny" type="button" data-dashboard-go="${page}">Open ${roleLabel(page)}</button></div>`).join('')||`<p class="eh-muted">${s.team?'No missing schedules or upcoming-session gaps detected.':'Select or join a team to see relevant follow-ups.'}</p>`;
 renderRoleDashboard(d);applyRoleDashboard(d);styleDashboardSections();void loadSeasonDashboard();
}

async function addRosterFaceitActions(target){
 if(!s.team||guestTeam(s.team)||!s.me)return;
 const scope=profileScope(),teamId=s.team.id,rows=[...target.querySelectorAll('[data-roster-user]')];
 const valid=row=>row.isConnected&&s.team?.id===teamId&&scope===profileScope()&&!!s.me;
 let next=0;
 await Promise.all(Array.from({length:Math.min(4,rows.length)},async()=>{
  while(next<rows.length){
   const row=rows[next++],uid=row.dataset.rosterUser;
   if(!uid||!valid(row))continue;
   try{
    const profile=cachedProfile(uid)||await api('/profile/'+encodeURIComponent(uid));
    if(!valid(row)||!profile?.faceit_account?.nickname)continue;
    const actions=row.querySelector('.eh-roster-actions');
    if(!actions||actions.querySelector('.eh-roster-faceit'))continue;
    const button=schEl('button','eh-btn tiny eh-roster-faceit','FACEIT');
    button.type='button';button.setAttribute('aria-label','View FACEIT info for '+(profile.faceit_account.nickname));
    button.onclick=async()=>{
     if(!valid(row))return;
     button.disabled=true;
     try{
      const latest=await api('/profile/'+encodeURIComponent(uid));
      if(!valid(row))return;
      if(!latest.faceit_account?.nickname){button.remove();notify('FACEIT account is no longer linked.');return;}
      const dialog=schEl('dialog','eh-dialog eh-panel eh-roster-faceit-dialog'),head=schEl('header','eh-faceit-profile-header'),close=decorateIconAction(schEl('button',''),'Close','close');
      dialog.setAttribute('aria-label','FACEIT player information');close.type='button';close.onclick=()=>dialog.close();
      head.append(schEl('h2','','FACEIT Player Info'),close);
      dialog.append(head,renderRosterFaceitProfile(latest.faceit_account,uid,()=>dialog.open&&s.team?.id===teamId&&scope===profileScope()&&!!s.me,s.team,latest));
      dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
     }catch(error){if(valid(row))notify('Could not load FACEIT information: '+error.message,true);}finally{button.disabled=false;}
    };
    const profileAction=actions.querySelector('[data-profile]');if(profileAction)profileAction.after(button);else actions.append(button);
   }catch{/* Profile access and missing accounts never expose a FACEIT action. */}
  }
 }));
}
function renderRoster(){
 const target=$('members');if(!target)return;
 const oldSearch=target.querySelector('input[type=search]'),restoreSearch=oldSearch&&document.activeElement===oldSearch,selection=restoreSearch?[oldSearch.selectionStart,oldSearch.selectionEnd]:null;
 const members=s.teamMembers||[],can=!!s.team&&!!managesGame(s.team.game_id);
 const captains=members.filter(m=>m.role==='captain');
 const others=members.filter(m=>m.role==='player');
 const subs=others.filter(m=>['sub','substitute'].includes(String(m.roster_status||m.lineup_status||m.position||'').toLowerCase()));
 const starters=others.filter(m=>!subs.includes(m));
 const group=(title,items)=>`<section class="eh-roster-group eh-team-roster-section"><h3>${title} <span class="eh-muted">(${items.length})</span></h3><div class="eh-team-player-grid">`+(items.map(m=>`<div class="eh-roster-member" data-roster-user="${escapeHtml(m.user_id||m.id)}"><div class="eh-roster-identity">${rosterAvatar(m)}<div><div class="eh-member-name"><strong>${escapeHtml(m.username?'@'+m.username:guestTeam(s.team)?'Username not set':m.display_name||m.name||'Username not set')}</strong>${m.username&&(!guestTeam(s.team)||m.public_real_name)&&(m.display_name||m.name)&&m.display_name!==m.username?`<span class="eh-inline-username">${escapeHtml(m.display_name||m.name)}</span>`:''}</div><div class="eh-muted">${escapeHtml(roleLabel(m.role||'player'))} · <span class="eh-live-presence" data-presence="${escapeHtml(m.presence||'offline')}">${escapeHtml(presenceLabel(m.presence||'offline'))}</span></div></div></div><div class="eh-roster-actions"><span class="eh-roster-role-tag ${m.role==='player'?(subs.includes(m)?'is-sub':'is-starter'):'is-staff'}">${escapeHtml(m.role==='player'?(subs.includes(m)?'Sub':'Starter'):roleLabel(m.role||'player'))}</span>${can&&m.role==='player'?`<select class="hud-lineup-source" aria-label="Lineup status for ${escapeHtml(m.display_name)}" data-lineup-user="${escapeHtml(m.user_id||m.id)}"><option value="starter" ${!subs.includes(m)?'selected':''}>Starter</option><option value="sub" ${subs.includes(m)?'selected':''}>Substitute</option></select><button class="eh-btn tiny eh-lineup-toggle" type="button" data-lineup-toggle aria-label="${subs.includes(m)?'Start':'Bench'} ${escapeHtml(m.username||m.display_name||m.name||'player')}">${subs.includes(m)?'Start':'Bench'}</button>`:''}${profileButton(m)}</div></div>`).join('')||'<p class="eh-muted">No members assigned yet.</p>')+'</div></section>';
 target.innerHTML=group('Captains',captains)+(members.some(m=>m.role==='coach')?group('Coaches',members.filter(m=>m.role==='coach')):'')+(members.some(m=>['team_manager','game_manager'].includes(m.role))?group('Team Staff',members.filter(m=>['team_manager','game_manager'].includes(m.role))):'')+group('Starting Roster',starters)+group('Substitutes',subs);loadRosterAvatars(target);void addRosterFaceitActions(target);if(s.team){const team=s.team,history=schEl('button','eh-btn tiny','Attendance History');history.type='button';history.onclick=()=>openAttendanceHistory(team);const toolbar=schEl('div','eh-roster-toolbar'),search=document.createElement('input');search.type='search';search.placeholder='Find a player or staff member';search.setAttribute('aria-label','Search team roster');search.value=s.rosterQuery||'';toolbar.append(search);const filter=document.createElement('select');filter.setAttribute('aria-label','Filter roster by role');for(const [value,label] of [['all','All roles'],['Captains','Captains'],['Starting Roster','Starters'],['Substitutes','Substitutes'],['Coaches','Coaches'],['Team Staff','Team staff']])filter.append(new Option(label,value));filter.value=s.rosterRoleFilter||'all';toolbar.append(filter);if(!guestTeam(team))toolbar.append(history);target.prepend(toolbar);
 const apply=()=>{s.rosterQuery=search.value;const query=search.value.trim().toLowerCase();let visible=0;target.querySelectorAll('.eh-roster-group').forEach(group=>{let matches=0;group.querySelectorAll('.eh-roster-member').forEach(row=>{const roleMatches=filter.value==='all'||group.querySelector('h3').textContent.startsWith(filter.value+' ');const show=roleMatches&&(!query||row.querySelector('.eh-roster-identity').textContent.toLowerCase().includes(query));row.hidden=!show;if(show)matches++;});group.hidden=(!!query||filter.value!=='all')&&!matches;visible+=matches;});empty.hidden=(!query&&filter.value==='all')||visible>0;};
 const empty=schEl('p','eh-card-empty','No roster members match your search.');empty.hidden=true;target.append(empty);search.oninput=apply;filter.onchange=()=>{s.rosterRoleFilter=filter.value;apply();};apply();if(restoreSearch){search.focus({preventScroll:true});if(selection[0]!==null)search.setSelectionRange(...selection);}
 if($('teamRosterSummary')){const players=[...new Set(members.filter(m=>['player','captain'].includes(m.role)).map(m=>m.user_id||m.id))],online=[...new Set(members.filter(m=>m.presence==='online').map(m=>m.user_id||m.id))];$('teamRosterSummary').replaceChildren();for(const [value,label] of [[players.length,'Players'],[starters.length,'Starters'],[subs.length,'Substitutes'],[online.length,'Online']]){const metric=schEl('div','');metric.append(schEl('strong','',String(value)),schEl('small','',label));$('teamRosterSummary').append(metric);}}
 }

}
$('members').addEventListener('click',e=>{const button=e.target.closest('[data-lineup-toggle]');if(!button||button.disabled)return;const select=button.parentElement.querySelector('[data-lineup-user]');if(!select||select.disabled)return;select.value=select.value==='sub'?'starter':'sub';select.dispatchEvent(new Event('change',{bubbles:true}));});
$('members').addEventListener('change',async e=>{
 const sel=e.target.closest('[data-lineup-user]');if(!sel||!s.team||!managesGame(s.team.game_id))return;
 const toggle=sel.parentElement.querySelector('[data-lineup-toggle]');sel.disabled=true;if(toggle)toggle.disabled=true;try{
   // Requires Worker route with server-side role checks and membership update.
   await api(`/teams/${encodeURIComponent(s.team.id)}/lineup`,'PUT',{userId:sel.dataset.lineupUser,status:sel.value});
   await selectTeam(s.team);notify('Lineup updated.');
 }catch(err){sel.value=sel.value==='sub'?'starter':'sub';notify('Lineup could not be saved: '+err.message,true);}finally{sel.disabled=false;if(toggle)toggle.disabled=false;}
});
function renderTeamAvailability(){
 if(!s.avEditing){finishAvailabilityRange();availabilityAnchor=null;availabilityLastRange=null;showAvailabilityRange(-1,-1);}
 const entries=s.teamAvailability||[],memberNames=new Map((s.teamMembers||[]).map(m=>[String(m.user_id||m.id),m.display_name||m.name]));
 const list=$('availabilityMembers');if(!list)return;
 list.innerHTML=entries.map(entry=>`<div class="eh-availability-person"><strong>${escapeHtml(memberNames.get(String(entry.user_id))||entry.display_name||'Team member')}</strong><span>${(Array.isArray(entry.slots)?entry.slots.length:0)/2} hours / week</span></div>`).join('')||'<p>No schedules submitted yet.</p>';
 const players=[...new Map((s.teamMembers||[]).filter(m=>['player','captain'].includes(m.role)).map(m=>[m.user_id||m.id,m])).values()],submitted=players.filter(m=>entries.some(e=>String(e.user_id)===String(m.user_id||m.id))).length;
 $('availabilitySummary').replaceChildren();for(const [value,label]of [[submitted+' / '+players.length,'Schedules submitted'],[Math.max(0,players.length-submitted),'Not submitted'],[s.avEditing?s.slots.size/2:(entries.find(e=>e.user_id===s.me?.user.id)?.slots?.length||0)/2,'Your weekly hours']]){const metric=schEl('div','');metric.append(schEl('strong','',String(value)),schEl('small','',label));$('availabilitySummary').append(metric);}
 $('cancelAvailability').classList.toggle('hidden',!s.avEditing);document.querySelector('[data-panel="availability"]').classList.toggle('eh-availability-editing',!!s.avEditing);$('weekGrid').classList.toggle('eh-editing',!!s.avEditing);
 $('availabilityHeading').textContent=s.avEditing?'Editing My Shared Availability':'Team Availability';
 $('editAvailability').textContent='Edit My Availability';$('editAvailability').classList.toggle('hidden',!!s.avEditing);
 $('saveAvailability').classList.toggle('hidden',!s.avEditing);
 $('availabilityHint').textContent=s.avEditing?'Select or drag across time slots. Start on a selected slot to clear a range. Shift+Arrow extends the selection.':'Choose a time of day to see team coverage.';
 const count=new Map();entries.forEach(a=>(a.slots||[]).forEach(k=>count.set(Number(k),(count.get(Number(k))||0)+1)));
 $('weekGrid').querySelectorAll('button[data-slot]').forEach(b=>{const n=count.get(Number(b.dataset.slot))||0;b.disabled=false;b.setAttribute('aria-readonly',String(!s.avEditing));const detail=availabilityCoverage(s.teamMembers||[],entries,Number(b.dataset.slot));b.classList.toggle('eh-heat',!s.avEditing&&detail.available>0);b.dataset.coverage=detail.allStarters?'full':detail.level?'level'+detail.level:'none';b.style.setProperty('--heat',String(.16+.72*detail.ratio));b.removeAttribute('title');b.setAttribute('aria-label',availabilitySlotDetails(Number(b.dataset.slot)));});
 const host=document.querySelector('.hud-availability-players');if(host){host.querySelector('.eh-availability-coverage-chart')?.remove();if(players.length&&!s.avEditing){const schedules=new Map(entries.map(e=>[String(e.user_id),e]));host.append(renderAvailabilityCoverageChart({players,schedules}));}}
 updateGrid();
}
$('editAvailability').addEventListener('click',()=>{storeAvailabilityDraft();s.avEditing=!s.avEditing;if(s.avEditing)storeAvailabilityDraft();renderTeamAvailability();});
$('cancelAvailability').onclick=async()=>{if(!s.me||!s.team)return;const team=s.team;clearAvailabilityDraft(team.id);s.avEditing=false;try{await selectTeam(team);}catch(error){notify('Could not reload shared availability: '+error.message,true);}};
function showSlotInfo(slot){const legacy=$('availabilitySlotInfo');if(legacy){legacy.hidden=true;legacy.textContent='';}}


document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=e=>{e.preventDefault();if(b.closest('#dashMapPoolCard'))openDashboardMaps();else go(b.dataset.jump);});
$('accountProfile').addEventListener('click',()=>{setAccountMenu(false);if(!s.me)return;const m={user_id:s.me.user.id,display_name:s.me.user.name,role:s.me.roles?.[0]?.role||'player'};const b=document.createElement('button');b.dataset.profile=m.user_id;b.dataset.name=m.display_name;b.dataset.role=m.role;b.hidden=true;document.body.append(b);b.click();b.remove();});
$('pdEdit').addEventListener('click',()=>{pd.close();go('settings');setSettingsTab('profile');$('pfFirst').focus();});

function eventTypeBadge(type,event){const provider=type==='match'&&event?matchProvider(event):'other';const badge=schEl('span','sch-type',provider==='necc'?'NECC':provider==='faceit'?'FACEIT':roleLabel(type||'event'));badge.dataset.eventType=type==='scrim'?'practice':type;badge.dataset.matchProvider=provider;return badge;}
function roleLabel(role){if(role==='scrim')return 'Practice';if(role==='vod')return 'VOD Review';if(role==='esports')return 'Esports Event';if(role==='team_manager')role='game_manager';return String(role||'Member').replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());}
function rosterAvatar(m){const name=guestTeam(s.team)?(m.username||'Player'):(m.display_name||m.name||'Member');const initials=name.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();return `<span class="eh-roster-avatar" data-avatar-user="${escapeHtml(m.user_id||m.id)}" aria-hidden="true">${escapeHtml(initials)}${m.image_url&&trustedAvatar(m.image_url)?'<img src="'+escapeHtml(m.image_url)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':''}</span>`;}
const rosterAvatarCache=new Map();
async function loadRosterAvatars(target){for(const image of target.querySelectorAll('.eh-roster-avatar img'))image.addEventListener('error',()=>image.remove(),{once:true});if(guestTeam(s.team))return;
 const cells=[...target.querySelectorAll('[data-avatar-user]')].filter(cell=>!cell.querySelector('img'));
 // Limit profile requests to four at a time; cache successful results.
 let next=0;await Promise.all(Array.from({length:Math.min(4,cells.length)},async()=>{
  while(next<cells.length){const cell=cells[next++],id=cell.dataset.avatarUser;
   try{let url=rosterAvatarCache.get(id);if(url===undefined){const profile=await api('/profile/'+encodeURIComponent(id));url=profile.image_url||'';rosterAvatarCache.set(id,url);}
    if(!cell.isConnected||!url)continue;if(!trustedAvatar(url))continue;
    const img=document.createElement('img');img.alt='';img.referrerPolicy='no-referrer';img.src=url;img.loading='lazy';img.addEventListener('error',()=>img.remove());cell.append(img);
   }catch{/* Keep initials if a profile or picture is unavailable. */}
  }
 }));
}
function availabilityCoverage(members,entries,slot){const players=[...new Map(members.filter(m=>['player','captain'].includes(m.role)).map(m=>[String(m.user_id||m.id),m])).values()],schedules=new Map(entries.map(e=>[String(e.user_id),new Set((e.slots||[]).map(Number))])),available=players.filter(m=>schedules.get(String(m.user_id||m.id))?.has(slot)),starters=players.filter(m=>m.roster_status!=='sub');return {total:players.length,available:available.length,ratio:players.length?available.length/players.length:0,level:players.length?Math.ceil(available.length*5/players.length):0,allStarters:starters.length>0&&starters.every(m=>schedules.get(String(m.user_id||m.id))?.has(slot))};}
function availabilitySlotDetails(slot){
 const half=slot%48,day=Math.floor(slot/48),time=availabilityTime;
 const schedules=new Map((s.teamAvailability||[]).map(x=>[String(x.user_id),new Set((x.slots||[]).map(Number))]));
 const unique=new Map((s.teamMembers||[]).filter(m=>['player','captain'].includes(m.role)).map(m=>[String(m.user_id||m.id),m]));
 const yes=[],no=[],unknown=[];
 for(const [id,m] of unique){const slots=schedules.get(id);(!slots?unknown:slots.has(slot)?yes:no).push(m.display_name||m.name||'Member');}
 return `${days[day]} ${time(half)}–${time(half+1)}\nCan play: ${yes.join(', ')||'None'}\nCannot play: ${no.join(', ')||'None'}\nNot submitted: ${unknown.join(', ')||'None'}`;
}

function availabilityTime(half){const hour=Math.floor(half/2)%24;return `${hour%12||12}:${half%2?'30':'00'} ${hour>=12?'PM':'AM'}`;}
function noteInline(text){return escapeHtml(text).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/\*([^*\n]+)\*/g,'<em>$1</em>').replace(/~~([^~\n]+)~~/g,'<s>$1</s>');}
function formatNotes(text){
 let html='',list='';const close=()=>{if(list){html+=`</${list}>`;list='';}};
 const lines=String(text||'').split('\n');for(let index=0;index<lines.length;index++){const line=lines[index],replay=vodReplayBlock(lines,index);if(replay){close();html+=replay;index+=2;continue;}
  const attachment=line.trim().match(/^@\[(link|image|video)\|([^|\]\n]{1,120})\|([^\]\n]+)\]$/);if(attachment&&validDocumentUrl(attachment[3])){close();const token=line.trim();html+=`<div class="eh-media-token" contenteditable="false" data-attachment-token="${escapeHtml(token)}"><button type="button" class="eh-media-open" data-media-url="${escapeHtml(attachment[3])}" data-media-type="${attachment[1]}">${escapeHtml(roleLabel(attachment[1]))}: ${escapeHtml(attachment[2])} <svg class="eh-external-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M7 17 17 7M7 7h10v10"/></svg></button></div>`;continue;} 
  const bullet=line.match(/^\s*[-*•]\s+(.*)$/),number=line.match(/^\s*\d+[.)]\s+(.*)$/),heading=line.match(/^(#{1,3})\s+(.*)$/),quote=line.match(/^>\s?(.*)$/);
  if(bullet||number){const type=bullet?'ul':'ol';if(list!==type){close();html+=`<${type}>`;list=type;}html+=`<li>${noteInline((bullet||number)[1])}</li>`;}
  else{close();if(heading)html+=`<h${heading[1].length+1}>${noteInline(heading[2])}</h${heading[1].length+1}>`;else if(quote)html+=`<blockquote>${noteInline(quote[1])}</blockquote>`;else html+=line.trim()?`<div>${noteInline(line)}</div>`:'<div class="eh-note-space" aria-hidden="true"><br></div>';}
 }close();return html;
}

$('reports').addEventListener('click',e=>{const b=e.target.closest('[data-edit-report]');if(!b)return;const report=(s.teamReports||[]).find(r=>String(r.id)===b.dataset.editReport);if(report)openTeamEditor('reports',report);});
function openTeamEditor(kind,item){
 if(kind==='events'&&item.type==='esports'&&!canCreateEsportsEvent())return;
 if(!s.team||(kind==='reports'?!canEditReport(item,s.team):!managesTeam(s.team)))return;const teamId=s.team.id;
 const dialog=document.createElement('dialog');dialog.className='eh-dialog eh-panel eh-editor';
 const event=kind==='events',date=event?easternWallDate(item.starts_at):null;
 dialog.innerHTML=`<form><h2>Edit ${event?'Event':'Note'}</h2><label>Title<input name="title" required maxlength="${event?120:140}" value="${escapeHtml(item.title)}"></label><label>Type<select name="type">${(event?['match','practice','vod',...(canCreateEsportsEvent()?['esports']:[]),...(item.type==='event'?['event']:[])]:['scrim','vod','match','practice']).map(type=>`<option value="${type}" ${type===(item.type==='scrim'?'practice':item.type)?'selected':''}>${type==='vod'?'VOD Review':roleLabel(type)}</option>`).join('')}</select></label>${event?`<label>Opponent<input name="opponent" maxlength="100" value="${escapeHtml(item.opponent||'')}"></label><label>Date<input name="date" type="date" required value="${schDay(date)}"></label><label>Time (Eastern)<input name="time" type="time" required value="${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}"></label>`:''}<label>Notes<textarea name="${event?'notes':'content'}" ${event?'':'required'} maxlength="${event?2000:8000}">${escapeHtml(event?item.notes||'':item.content||'')}</textarea></label><p class="eh-muted">Use blank lines for spacing, - for bullets, or 1. for numbered lists.</p><p role="status"></p><button class="eh-btn" type="submit">Save changes</button> <button class="eh-btn" type="button" data-cancel>Cancel</button></form>`;
 if(event)mountVodTextarea(dialog.querySelector('textarea'));
 if(!event){mountReportEditor(dialog.querySelector('textarea'));dialog.querySelector('p.eh-muted').textContent='Use the toolbar to format your review. Changes are shared with your team.';}
 addComposerFields(dialog.querySelector('form'),event?'events':'reports',item);dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());
 dialog.querySelector('form').onsubmit=async e=>{e.preventDefault();const form=e.target,b=Object.fromEntries(new FormData(form)),save=form.querySelector('[type=submit]');save.disabled=true;
  try{if(event){const when=fromEasternInput(b.date,b.time);if(isNaN(when))throw Error('Choose a valid date and time');b.startsAt=when.toISOString();delete b.date;delete b.time;}await api(`/teams/${encodeURIComponent(teamId)}/${kind}/${encodeURIComponent(item.id)}`,'PATCH',b);dialog.close();if(s.team?.id===teamId)await selectTeam(s.team);notify('Changes saved.');}
  catch(err){form.querySelector('[role=status]').textContent=err.message;}finally{save.disabled=false;}
 };document.body.append(dialog);dialog.showModal();
}
// Show half a day at a time so the weekly grid fits without an inner scrollbar.
const availabilityPeriod=document.createElement('div');availabilityPeriod.className='eh-period';
for(const [label,start] of [['12–6 AM',0],['6 AM–12 PM',12],['12–6 PM',24],['6 PM–12 AM',36]]){const b=document.createElement('button');b.type='button';b.className='eh-btn tiny';b.textContent=label;b.onclick=()=>showAvailabilityPeriod(start);b.dataset.period=start;availabilityPeriod.append(b);}
const periodBar=document.createElement('div');periodBar.className='eh-availability-gridbar';const selectionCount=document.createElement('span');selectionCount.id='availabilitySelectionCount';selectionCount.className='eh-muted';periodBar.append(availabilityPeriod,selectionCount);$('weekGrid').parentElement.before(periodBar);
function showAvailabilityPeriod(start){
 const cells=[...$('weekGrid').children];for(let i=8;i<cells.length;i++){const half=Math.floor((i-8)/8);cells[i].hidden=half<start||half>=start+12;}
 availabilityPeriod.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.period)===start)));
}
showAvailabilityPeriod(36);

function renderNeccSettings(box,team=s.team){
 if(!team||!canSyncTeam(team))return;
 const teamId=team.id,section=schEl('section','eh-necc-settings'),heading=schEl('h3','','NECC Settings');section.append(heading);
 const form=document.createElement('form'),label=document.createElement('label');label.textContent='NECC team or calendar link';
 const input=document.createElement('input');input.type='url';input.required=true;input.placeholder='https://necc.v1.leagueos.gg/league/teams/…';label.append(input);
 const playoffLabel=document.createElement('label');playoffLabel.textContent='Separate playoff calendar (optional)';const playoffInput=document.createElement('input');playoffInput.type='url';playoffInput.placeholder='https://api.leagueos.gg/league/ics/…/matches.ics';playoffLabel.append(playoffInput,schEl('small','eh-muted','Only needed if LeagueOS publishes playoffs separately. Use the same NECC team’s calendar link.'));
 const enabledLabel=document.createElement('label'),enabled=document.createElement('input');enabled.type='checkbox';enabled.checked=true;enabled.style.width='auto';enabledLabel.append(enabled,document.createTextNode(' Enable daily automatic syncing'));
 const save=schEl('button','eh-btn tiny','Save settings');save.type='submit';
 const sync=schEl('button','eh-btn tiny','Sync schedule now'),results=schEl('button','eh-btn tiny','Sync results now');sync.type=results.type='button';
 const status=schEl('p','eh-muted','Loading sync settings…');status.setAttribute('role','status');form.append(label,playoffLabel,enabledLabel,save,document.createTextNode(' '),sync,document.createTextNode(' '),results,status);section.append(form);box.append(section);
 const url=`/teams/${encodeURIComponent(teamId)}/necc`;
 let configured=false,busy=true;
 function controls(){save.disabled=busy;input.disabled=playoffInput.disabled=busy;enabled.disabled=busy;sync.disabled=results.disabled=busy||!configured;}
 async function load(){
  const c=await api(url);if(!section.isConnected)return;
  configured=!!c?.team_url;input.value=c?.feed_url||c?.team_url||'';playoffInput.value=c?.playoff_feed_url||'';enabled.checked=c?!!c.enabled:true;
  status.textContent=configured?`${c.enabled?'Daily sync enabled (requires the Worker daily Cron Trigger).':'Automatic sync paused.'} Last successful schedule sync: ${c.last_synced?fmt(c.last_synced):'Never'}.${c.last_error?' Last error: '+c.last_error:''}`:'Save your NECC team or LeagueOS calendar link, then select Sync schedule now.';
 }
 async function run(action){if(busy)return;busy=true;controls();try{await action();}catch(e){if(section.isConnected)status.textContent=e.message;}finally{busy=false;controls();}}
 form.onsubmit=e=>{e.preventDefault();void run(async()=>{await api(url,'PUT',{url:input.value.trim(),playoffUrl:playoffInput.value.trim(),enabled:enabled.checked});await load();});};
 sync.onclick=()=>void run(async()=>{status.textContent='Importing NECC schedule…';const r=await api(url+'/sync','POST',{mode:'schedule'});let stage;try{status.textContent='Schedule imported. Checking playoff labels…';stage=await checkNeccStages(teamId);if(!stage.stages?.enabled)r.warnings=[...(r.warnings||[]),'Playoff label checks require Browser Rendering.'];else if(stage.stages.failed)r.warnings=[...(r.warnings||[]),stage.stages.failed+' matches could not be verified.'];}catch(error){r.warnings=[...(r.warnings||[]),'Playoff labels: '+error.message];}await refreshNeccSchedule([teamId]);await load();const summary=`NECC schedule synced: ${r.stored??r.matched} of ${r.matched} calendar matches saved, ${r.playoffs||0} playoff games already labeled, ${stage?.stages?.playoffs||0} verified from NECC schedules.${stage?.stages?.deferred?` ${stage.stages.deferred} playoff checks deferred.`:''}${r.skipped?` ${r.skipped} entries awaiting valid schedule data.`:''}${r.next?` Next saved match: ${r.next.title} vs ${r.next.opponent||'TBD'} · ${fmt(r.next.startsAt)}.`:''}`;status.textContent=summary+(r.warnings?.length?' '+r.warnings.join(' '):'');if(r.warnings?.length){notify('NECC calendar sync partially completed.',true);}else notify(summary);});
 results.onclick=()=>void run(async()=>{status.textContent='Checking grouped NECC schedules…';const r=await api(url+'/sync','POST',{mode:'results'});await refreshNeccSchedule([teamId]);await load();if(!r.results?.enabled){status.textContent='Result sync requires Cloudflare Browser Rendering setup.';return;}const result=r.results;const summary=`NECC results: ${result.synced} updated, ${result.pending||0} not published yet, ${result.failed} failed.${result.deferred?` ${result.deferred} deferred; ${result.limited?'wait for the browser limit to reset before retrying.':'run Sync Results Now again to continue.'}`:''}${Number.isInteger(result.groupPages)?` ${result.groupPages} browser page requests (shared results may be cached).`:''}${result.reasons?.length?' '+result.reasons.map(reason=>`${reason.count}: ${reason.message}`).join(' '):''}`;status.textContent=summary;notify(summary,!!result.failed);});
 controls();busy=false;void run(load);
}

async function deleteTeamEvent(event,button){
 if(!s.team||!managesTeam(s.team))return;const teamId=s.team.id;
 if(!window.confirm(`Delete “${event.title}”? This cannot be undone. Imported NECC matches will stay deleted after syncing.`))return;
 button.disabled=true;
 try{await api(`/teams/${encodeURIComponent(teamId)}/events/${encodeURIComponent(event.id)}`,'DELETE');if(s.team?.id===teamId)await selectTeam(s.team);notify('Event deleted.');}
 catch(e){notify('Could not delete event: '+e.message,true);}finally{button.disabled=false;}
}

function setAccountMenu(open,focusFirst=false){
 open=!!open&&!!s.me;const trigger=$('openSelfProfile'),menu=$('accountDropup');if(!open&&$('customStatusDialog')?.matches(':popover-open'))$('customStatusDialog').hidePopover();
 trigger.setAttribute('aria-expanded',String(open));menu.classList.toggle('hidden',!open);
 if(open){positionAccountMenu();void loadAccountMiniProfile();if(focusFirst)$('accountProfile').focus();}else{s.miniProfileRequest=(s.miniProfileRequest||0)+1;$('miniStatusOptions')?.remove();menu.classList.remove('eh-status-expanded');$('miniStatus').setAttribute('aria-expanded','false');}
}
$('openSelfProfile').addEventListener('click',()=>setAccountMenu($('openSelfProfile').getAttribute('aria-expanded')!=='true'));
$('openSelfProfile').addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();setAccountMenu(true,true);}});
document.addEventListener('click',e=>{if(!e.target.closest('.eh-account-area,#openSelfProfile,#accountDropup,#customStatusDialog,#emojiPickerDialog'))setAccountMenu(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('customStatusDialog')?.matches(':popover-open')&&$('openSelfProfile').getAttribute('aria-expanded')==='true'){setAccountMenu(false);$('openSelfProfile').focus();}});
document.addEventListener('focusin',e=>{if(!e.target.closest('.eh-account-area,#openSelfProfile,#accountDropup,#customStatusDialog,#emojiPickerDialog'))setAccountMenu(false);});

function renderRoleSelector(){
 const wrapper=$('roleViewControls'),select=$('roleViewSelect');if(!wrapper||!select)return;
 const roles=[...new Set(assignedRoles.map(m=>m.role))];wrapper.classList.toggle('hidden',roles.length<2);select.replaceChildren();
 for(const [value,label] of [['','All Roles'],...roles.map(role=>[role,roleLabel(role)])]){const option=document.createElement('option');option.value=value;option.textContent=label;select.append(option);}
 select.value=activeViewRole;
}
$('roleViewSelect').addEventListener('change',async e=>{
 const select=e.target,previous=activeViewRole;s.roleSwitching=true;if($('reportComposerDialog')?.open)$('reportComposerDialog').close();activeViewRole=select.value;clearProfileReads();if(pd.open)pd.close();select.disabled=true;setAccountMenu(false);
 // Clear data from the previous role before fetching the scoped view.
 document.querySelectorAll('.eh-coordination').forEach(d=>d.close());s.notifications=null;s.notificationsAt=0;s.notificationRequest=(s.notificationRequest||0)+1;clearTeam();$('memberDirectory').replaceChildren();resetTeamSection('concerns','Select a team to view this section.');$('teamsMirror').replaceChildren();$('signed').classList.add('hidden');
 try{await refresh();notify(activeViewRole?`Viewing as ${roleLabel(activeViewRole)}.`:'Viewing all assigned roles.');}
 catch(error){activeViewRole=previous;try{await refresh();}catch{showGuest('Unable to load this role view. Reload and sign in again.');}notify('Unable to switch role: '+error.message,true);}
 finally{s.roleSwitching=false;select.disabled=false;$('dashboardTeamSelect').disabled=!(s.teams||[]).length;renderTeams();}
});

// Shared Workshop-style table with FACEIT's published round counters.
function faceitOpaqueLabel(value){return /^(?:0x[0-9a-f]+|[0-9a-f]{16,}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|\d{12,})$/i.test(String(value??'').trim());}
function faceitReadable(value,fallback='—'){const text=String(value??'').trim();return !text||faceitOpaqueLabel(text)||/0x[0-9a-f]{6,}/i.test(text)?fallback:text;}
function faceitRoundColumns(players){
 const known=[
  ['Heroes',['hero','heroes','character','characters']],
  ['Eliminations',['eliminations','elims']],
  ['Assists',['assists']],
  ['Deaths',['deaths']],
  ['Final Blows',['finalblows']],
  ['Hero Damage',['herodamage','herodamagedealt','damage','damagedealt','totaldamage']],
  ['Healing',['healing','healingdone','totalhealing']],
  ['Ultimates Used',['ultimatesused','ultimates']],
  ['Kills',['kills']],
  ['Damage Mitigated',['damagemitigated','mitigation','mitigateddamage']]
 ];
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,''),byKey=new Map();
 for(const p of players)for(const [k,v] of p.stats||[]){if(!faceitReadable(k,'')||!faceitReadable(v,'')||/\b(?:id|guid|uuid)\b/i.test(k)||/^(?:player|team|match|game|round|map|hero|account|platform)(?:id|guid|uuid)$/i.test(norm(k))||/^hero:/i.test(k))continue;byKey.set(norm(k),k);}
 const consumed=new Set(),cols=[];
 for(const [label,aliases] of known){const keys=aliases.filter(k=>byKey.has(k));if(keys.length){cols.push({label,keys});keys.forEach(k=>consumed.add(k));}}
 // Prefer readable published statistics, without pretending unavailable OW2 fields exist.
 for(const [k,label] of byKey)if(!consumed.has(k)&&!['map','round','team','player','nickname','name','winner','result'].includes(k))cols.push({label,keys:[k]});
 return {columns:cols.slice(0,32),norm};
}
function renderFaceitRoundTable(board,teamFilter='all',expanded=false){
 const wrap=schEl('div','table-wrap eh-faceit-scoreboard-wrap'),table=document.createElement('table'),head=document.createElement('thead'),header=document.createElement('tr');
 const teams=(board.teams||[]).filter(t=>teamFilter==='all'||(teamFilter==='own'?t.is_own:!t.is_own)),players=teams.flatMap(t=>t.players||[]),{columns:allColumns,norm}=faceitRoundColumns(players);
 const priority=['Eliminations','Assists','Deaths','Hero Damage','Healing','Final Blows','Kills','Damage Mitigated','Heroes','Ultimates Used'];
 const ranked=[...allColumns].sort((a,b)=>(priority.includes(a.label)?priority.indexOf(a.label):99)-(priority.includes(b.label)?priority.indexOf(b.label):99));
 const columns=expanded?ranked:ranked.slice(0,5),short={'Eliminations':'E','Assists':'A','Deaths':'D','Hero Damage':'DMG','Healing':'HEAL','Final Blows':'FB','Kills':'K','Damage Mitigated':'MIT','Ultimates Used':'ULT'};
 table.className='eh-faceit-comparison-table'+(expanded?' is-expanded':'');table.style.setProperty('--faceit-column-count',String(columns.length));for(const label of ['Player',...columns.map(c=>c.label)]){const th=schEl('th','',short[label]||label);th.scope='col';th.title=label;th.setAttribute('aria-label',label);header.append(th);}head.append(header);table.append(head);
 for(const team of teams){
  const body=document.createElement('tbody'),section=document.createElement('tr'),cell=schEl('th','');body.dataset.side=team.is_own?'own':'opponent';const band=schEl('div','eh-faceit-team-band');band.append(schEl('strong','',faceitReadable(team.name,team.is_own?'Your Team':'Opponent')),schEl('small','eh-muted',(team.players||[]).length+' Players'));cell.append(band);cell.colSpan=1+columns.length;cell.scope='rowgroup';section.className='eh-faceit-scoreboard-team';section.append(cell);body.append(section);
  for(const p of team.players||[]){
   const row=document.createElement('tr'),name=schEl('td','eh-faceit-player-cell'),playerIdentity=schEl('div','eh-faceit-player-identity'),nickname=faceitReadable(p.nickname,'Unnamed Player');
   if(p.user_id&&!guestOnly()){const link=schEl('button','eh-btn tiny eh-faceit-scoreboard-player',nickname);link.type='button';link.dataset.profile=p.user_id;link.dataset.name=nickname;link.dataset.role='player';playerIdentity.append(link);}else playerIdentity.append(schEl('strong','',nickname));name.append(playerIdentity);
   const game=(p.account?.games||[]).find(g=>g.game==='ow2')||(p.account?.games||[]).find(g=>g.level!=null),level=p.match_skill_level??game?.level;
   if(level!=null){const badge=schEl('small','eh-faceit-inline-level','LVL '+level);badge.title=p.match_skill_level!=null?'Level At Match':'Latest Cached Level · '+faceitGameName(game.game);playerIdentity.append(badge);}
   row.append(name);const values=new Map((p.stats||[]).map(([k,v])=>[norm(k),v]));
   for(const col of columns){let v;for(const k of col.keys)if(values.has(k)){v=values.get(k);break;}const display=faceitReadable(v);const td=schEl('td','',display);td.title=col.label+': '+display;td.classList.toggle('is-unavailable',display==='—');row.append(td);}body.append(row);
  }table.append(body);
 }
 wrap.append(table);if(!teams.length)wrap.append(schEl('p','eh-muted','No published player statistics for this team.'));return wrap;
}
function openFaceitPlayerStats(event,team){
 if(!team||!/^faceit-[a-f0-9]{64}$/.test(event.id))return;
 const dialog=schEl('dialog','eh-dialog eh-panel eh-editor eh-faceit-scoreboard'),head=schEl('header','eh-row'),close=decorateIconAction(schEl('button',''),'Close','close'),content=schEl('div','eh-faceit-scoreboard-content'),status=schEl('p','eh-muted');
 close.type='button';close.onclick=()=>dialog.close();const title=schEl('div','eh-faceit-scoreboard-heading');title.append(schEl('span','eh-kicker','FACEIT / MATCH REPORT'),schEl('h2','','Match Scoreboard'));head.append(title,close);dialog.setAttribute('aria-label','FACEIT Match Scoreboard');
 dialog.append(head,schEl('p','eh-muted eh-faceit-match-meta',(event.opponent?'vs '+event.opponent:'FACEIT match')+' · '+fmt(event.starts_at)),content,status);status.setAttribute('role','status');dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal();
 const path='/teams/'+encodeURIComponent(team.id)+'/faceit/matches/'+encodeURIComponent(event.id)+'/stats',scope=profileScope();let busy=false,selectedRound=0,teamFilter=window.matchMedia('(max-width: 700px)').matches?'own':'all',expanded=false;
 const current=()=>dialog.open&&scope===profileScope();
 function draw(d){
  content.replaceChildren();
  const toolbar=schEl('div','eh-row eh-faceit-scoreboard-toolbar');
  if(d.canSync){const sync=schEl('button','eh-btn tiny','Refresh Scoreboards');sync.type='button';sync.onclick=()=>void load('POST',{});toolbar.append(sync);}
  if(d.canLink){const link=schEl('button','eh-btn tiny','Manage Player Links');link.type='button';link.onclick=()=>{dialog.close();s.syncTeamId=team.id;s.syncProvider='faceit';s.faceitSyncSection='players';go('matchsync');document.querySelector('[data-org-tab="sync"]')?.click();const select=$('syncTeamSelect');if(select&&[...select.options].some(o=>o.value===String(team.id))){select.value=team.id;select.dispatchEvent(new Event('change'));}};toolbar.append(link);}
  const series=d.series_score||{team_score:event.team_score,opponent_score:event.opponent_score};
  const seriesScore=series.team_score!=null&&series.opponent_score!=null?series.team_score+' – '+series.opponent_score:'Score unavailable';
  const summary=schEl('section','eh-panel eh-faceit-series-summary');
  const ownTeam=schEl('div','eh-faceit-series-team is-own'),opposingTeam=schEl('div','eh-faceit-series-team is-opponent'),seriesCenter=schEl('div','eh-faceit-series-center');ownTeam.append(schEl('small','eh-muted','Your Team'),schEl('strong','',team.name));opposingTeam.append(schEl('small','eh-muted','Opponent'),schEl('strong','',event.opponent||'Opponent'));seriesCenter.append(schEl('small','eh-muted','Series Score'),schEl('strong','eh-faceit-series-score',seriesScore));if(series.team_score!=null&&series.opponent_score!=null&&event.result_status==='final'){const outcome=series.team_score>series.opponent_score?'W':series.team_score<series.opponent_score?'L':'D',tag=schEl('span','eh-faceit-series-outcome',outcome==='W'?'Victory':outcome==='L'?'Defeat':'Draw');tag.dataset.outcome=outcome;seriesCenter.append(tag);}summary.append(ownTeam,seriesCenter,opposingTeam);
  content.append(summary);if(toolbar.childElementCount){const tools=document.createElement('details');tools.className='eh-faceit-scoreboard-tools';tools.append(schEl('summary','','Match Actions'),toolbar);content.append(tools);}
  const boards=Array.isArray(d.scoreboards)?d.scoreboards:[];
  const maps=Array.isArray(d.map_results)?d.map_results:[];
  if(d.legacy)content.append(schEl('p','eh-muted','Saved statistics contain your team only. Refresh Scoreboards to retrieve published opponent statistics and map names.'));
  if(!d.available||(!boards.length&&!maps.length)){content.append(schEl('p','eh-muted','Player statistics have not been published or synchronized for this match.'));return;}
  const mapStrip=schEl('div','eh-faceit-map-strip');mapStrip.setAttribute('aria-label','Match Maps');
  for(const map of maps){
   const scored=map.team_score!=null&&map.opponent_score!=null,win=scored?map.team_score>map.opponent_score?'W':map.team_score<map.opponent_score?'L':'D':'';
   const tile=schEl('button','eh-faceit-map-tile', '');tile.type='button';
   tile.append(schEl('small','eh-faceit-map-number','MAP '+map.number),schEl('strong','',faceitReadable(map.map,'Map '+map.number)),schEl('span','eh-faceit-map-score',scored?map.team_score+' – '+map.opponent_score:'—'));
   if(win){tile.dataset.outcome=win;tile.append(schEl('span','eh-faceit-map-outcome',win));}
   const found=boards.findIndex(b=>Number(b.map_number)===Number(map.number));
   if(found>=0)tile.onclick=()=>{selectedRound=found;renderRound();};else{tile.disabled=true;tile.title='No published player statistics for this map';}
   tile.dataset.map=String(map.number);mapStrip.append(tile);
  }
  if(maps.length){const section=schEl('section','eh-faceit-map-section');section.append(schEl('h3','','Map Results'),mapStrip);content.append(section);}
  const roundBox=schEl('section','eh-faceit-round-panel'),selector=schEl('div','eh-row eh-faceit-round-controls'),detail=schEl('div','');
  content.append(roundBox);roundBox.append(schEl('h3','eh-faceit-stats-heading','Player Statistics'),selector,detail);
  const select=document.createElement('select');select.setAttribute('aria-label','Select published round');
  const roundLabel=b=>{const n=b.map_number||b.round||b.index,label=faceitReadable(b.map,'Map '+n);return (label==='Map '+n?label:'Map '+n+' · '+label)+' · Round entry '+b.index;};
  for(const [i,b] of boards.entries())select.append(new Option(roundLabel(b),String(i)));
  const prev=schEl('button','eh-btn tiny','‹'),next=schEl('button','eh-btn tiny','›');prev.setAttribute('aria-label','Previous Round');next.setAttribute('aria-label','Next Round');prev.type=next.type='button';prev.onclick=()=>{selectedRound--;renderRound();};next.onclick=()=>{selectedRound++;renderRound();};select.onchange=()=>{selectedRound=Number(select.value);renderRound();};
  if(boards.length)selector.append(prev,select,next);const filters=schEl('div','eh-faceit-scoreboard-filters'),teamTabs=schEl('div','eh-faceit-team-tabs'),statsToggle=schEl('button','eh-btn tiny','More Stats');teamTabs.setAttribute('role','group');teamTabs.setAttribute('aria-label','Choose Team');for(const [v,t] of [['own','Your Team'],['opponent','Opponent'],['all','Both']]){const tab=schEl('button','eh-btn tiny',t);tab.type='button';tab.dataset.teamFilter=v;tab.onclick=()=>{teamFilter=v;renderRound();};teamTabs.append(tab);}statsToggle.type='button';statsToggle.onclick=()=>{expanded=!expanded;renderRound();};filters.append(teamTabs,statsToggle);if(boards.length)roundBox.insertBefore(filters,detail);
  function renderRound(){
   detail.replaceChildren();
   if(!boards.length){detail.append(schEl('p','eh-muted','Map results are available, but no per-round player statistics have been published.'));return;}
   selectedRound=Math.max(0,Math.min(boards.length-1,selectedRound));select.value=String(selectedRound);prev.disabled=selectedRound===0;next.disabled=selectedRound===boards.length-1;
   const b=boards[selectedRound];for(const tile of mapStrip.children)tile.setAttribute('aria-pressed',String(Number(tile.dataset.map)===Number(b.map_number)));
   for(const tab of teamTabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.teamFilter===teamFilter));statsToggle.textContent=expanded?'Fewer Stats':'More Stats';statsToggle.setAttribute('aria-pressed',String(expanded));const caption=schEl('div','eh-faceit-round-caption');caption.append(schEl('strong','',faceitReadable(b.map,'Map '+(b.map_number||b.index))),schEl('small','eh-muted','Round '+(selectedRound+1)+' of '+boards.length));detail.append(caption,renderFaceitRoundTable(b,teamFilter,expanded),schEl('small','eh-muted','Published Round Stats · — = Unavailable'));
  }
  renderRound();
 }
 async function load(method='GET',payload){
  if(busy)return;busy=true;status.textContent=method==='POST'?'Refreshing published FACEIT statistics…':'Loading FACEIT statistics…';
  for(const b of content.querySelectorAll('button,select')){b.dataset.wasDisabled=String(b.disabled);b.disabled=true;}
  try{const d=await api(path,method,payload);if(!current())return;draw(d);status.textContent='';}
  catch(e){if(current())status.textContent=e.message;}
  finally{busy=false;if(current())for(const b of content.querySelectorAll('[data-was-disabled]')){b.disabled=b.dataset.wasDisabled==='true';delete b.dataset.wasDisabled;}}
 }
 void load();
}
function faceitGameName(game){return ({ow2:'Overwatch 2',cs2:'Counter-Strike 2',csgo:'CS:GO',valorant:'VALORANT',rainbow_6:'Rainbow Six Siege',dota2:'Dota 2',apex:'Apex Legends'})[game]||faceitReadable(game,'Game');}
function faceitAccountDetails(account,{showIdentity=true}={}){
 const root=schEl('div','eh-faceit-account-details');
 if(!account){root.append(schEl('small','eh-muted','Level not synced'));return root;}
 if(showIdentity){const name=schEl('a','eh-faceit-account-name',faceitReadable(account.nickname,'FACEIT player'));name.href='https://www.faceit.com/en/players/'+encodeURIComponent(account.nickname);name.target='_blank';name.rel='noopener noreferrer';root.append(name);}
 const badges=schEl('div','eh-faceit-levels');
 for(const g of account.games||[]){if(g.level==null&&g.elo==null)continue;const badge=schEl('div','eh-faceit-level-card');badge.append(schEl('small','eh-muted',faceitGameName(g.game)));if(g.level!=null)badge.append(schEl('strong','eh-faceit-level-badge','LVL '+g.level));if(g.elo!=null)badge.append(schEl('small','','Elo '+g.elo));badges.append(badge);}
 if(!badges.childElementCount)badges.append(schEl('small','eh-muted','FACEIT has not published game levels for this account.'));
 root.append(badges);
 if(account.checked_at)root.append(schEl('small','eh-muted','Updated '+fmt(account.checked_at)));
 return root;
}
function renderRosterFaceitProfile(account,uid,isCurrent,team,profile){
 const root=schEl('div','eh-faceit-player-profile'),hero=schEl('div','eh-faceit-player-hero'),identity=schEl('div','eh-faceit-player-identity'),avatar=schEl('span','eh-faceit-player-avatar',String(account.nickname||'F').slice(0,2).toUpperCase());
 if(trustedAvatar(profile?.image_url)){const img=document.createElement('img');img.alt='';img.referrerPolicy='no-referrer';img.src=profile.image_url;img.onerror=()=>img.remove();avatar.append(img);}
 avatar.setAttribute('aria-hidden','true');
 identity.append(schEl('span','eh-kicker','FACEIT PLAYER'),schEl('h3','',faceitReadable(account.nickname,'FACEIT player')));
 if(profile?.username)identity.append(schEl('small','eh-muted','@'+profile.username));
 identity.append(schEl('small','eh-muted',account.manager_confirmed?'Manager-confirmed team association':'Self-declared account'));
 const link=externalArrow(schEl('a','eh-btn tiny eh-faceit-public-link','FACEIT profile'));link.href='https://www.faceit.com/en/players/'+encodeURIComponent(account.nickname);link.target='_blank';link.rel='noopener noreferrer';
 hero.append(avatar,identity,link);root.append(hero);
 const games=schEl('div','eh-faceit-player-games'),cards=[];
 for(const game of Array.isArray(account.games)?account.games:[]){
  const card=schEl('article','eh-faceit-player-game'),metrics=schEl('div','eh-faceit-player-metrics');
  const metric=(label,value)=>{const tile=schEl('div','eh-faceit-player-metric'),number=schEl('strong','',value);tile.append(number,schEl('small','eh-muted',label));metrics.append(tile);return number;};
  card.append(schEl('h4','',faceitGameName(game.game)),metrics);
  metric('Skill level',game.level==null?'—':String(game.level));metric('Elo',game.elo==null?'—':String(game.elo));
  cards.push({game:game.game,count:metric('EsportsHub appearances','…')});games.append(card);
 }
 if(!cards.length)games.append(schEl('p','eh-muted','No synced FACEIT game levels.'));
 root.append(games);
 const history=schEl('section','eh-faceit-player-history'),header=schEl('div','eh-faceit-player-history-header'),total=schEl('strong','','—');header.append(schEl('h3','','Lifetime FACEIT matches'),total);history.append(header,schEl('small','eh-muted','Lifetime totals are not supplied by the current API. Open the public FACEIT profile for full history.'));root.append(history);
 const recent=schEl('section','eh-faceit-player-recent'),recentList=schEl('div','eh-faceit-player-recent-list');recent.append(schEl('h3','','Recent matches'),schEl('small','eh-muted','Confirmed appearances · '+(team?.name||'Selected team')),recentList);recentList.setAttribute('role','status');recentList.textContent='Checking saved match scoreboards…';root.append(recent);
 const foot=schEl('div','eh-faceit-player-foot');if(account.checked_at)foot.append(schEl('small','eh-muted','Updated '+fmt(account.checked_at)));foot.append(schEl('small','eh-muted','EsportsHub recorded appearances, not lifetime FACEIT statistics. Account ownership is not independently verified.'));root.append(foot);
 const normalize=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]/g,'').replace(/^ow2$|^overwatch2?$|^overwatchii$/,'overwatch2').replace(/^cs2$|^counterstrike2$/,'counterstrike2');
 void overviewRead('/profile/'+encodeURIComponent(uid)+'/stats').then(data=>{
  if(!isCurrent())return;if(!Array.isArray(data?.games))throw Error('Unavailable');
  const counts=new Map();for(const entry of data.games){if(entry.provider!=='FACEIT'||entry.played==null||entry.played==='')continue;const n=Number(entry.played);if(!Number.isSafeInteger(n)||n<0)continue;const key=normalize(entry.game_name);counts.set(key,(counts.get(key)||0)+n);}
  for(const card of cards)card.count.textContent=counts.has(normalize(faceitGameName(card.game)))?String(counts.get(normalize(faceitGameName(card.game)))):'—';
 }).catch(()=>{if(isCurrent()){total.textContent='—';for(const card of cards)card.count.textContent='—';}});
 void (async()=>{
  const bounded=(promise,ms=10000)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Request timed out')),ms);Promise.resolve(promise).then(v=>{clearTimeout(timer);resolve(v);},e=>{clearTimeout(timer);reject(e);});});
  const recentEvents=(Array.isArray(s.events)?s.events:[]).filter(e=>matchProvider(e)==='faceit'&&/^faceit-[a-f0-9]{64}$/.test(e.id)&&e.team_score!=null&&e.opponent_score!=null&&new Date(e.starts_at).getTime()<=Date.now()).sort((a,b)=>new Date(b.starts_at)-new Date(a.starts_at));
  const events=[...new Map(recentEvents.map(e=>[e.id,e])).values()].slice(0,12);
  const found=new Map();let unavailable=0;
  function draw(done){
   if(!isCurrent())return;recentList.replaceChildren();
   const matches=events.filter(e=>found.has(e.id)).slice(0,5);
   for(const event of matches){const outcome=Number(event.team_score)>Number(event.opponent_score)?'W':Number(event.team_score)<Number(event.opponent_score)?'L':'D',row=schEl('button','eh-faceit-player-match'),copy=schEl('span','eh-faceit-player-match-copy');row.type='button';row.dataset.outcome=outcome;copy.append(schEl('strong','',event.opponent||event.title||'FACEIT match'),schEl('small','eh-muted',fmt(event.starts_at)));row.append(schEl('span','eh-faceit-player-match-outcome',outcome),copy,schEl('strong','eh-faceit-player-match-score',event.team_score+'–'+event.opponent_score),schEl('span','eh-muted','›'));row.onclick=()=>openFaceitPlayerStats(event,team);recentList.append(row);}
   if(!done)recentList.append(schEl('p','eh-muted','Checking recent saved scoreboards…'));
   else if(!matches.length)recentList.append(schEl('p','eh-muted',events.length?'No confirmed player appearances found in the available scoreboards.':'No scored FACEIT matches saved for this team.'));
   if(done)recentList.append(schEl('small','eh-muted','Checked '+events.length+' recent team matches · '+unavailable+' scoreboards unavailable. Not full FACEIT history.'));
  }
  try{
   let next=0;
   await Promise.all(Array.from({length:Math.min(3,events.length)},async()=>{while(next<events.length&&isCurrent()){
    const event=events[next++];try{
     const data=await bounded(overviewRead('/teams/'+encodeURIComponent(team.id)+'/faceit/matches/'+encodeURIComponent(event.id)+'/stats'));
     if(!isCurrent())return;
     const boards=Array.isArray(data?.scoreboards)?data.scoreboards:[];if(!boards.length){unavailable++;continue;}
     if(boards.some(b=>(b.teams||[]).some(t=>t.is_own&&(t.players||[]).some(p=>p.user_id!=null&&String(p.user_id)===String(uid))))){found.set(event.id,true);draw(false);}
    }catch{unavailable++;}
   }}));
  }finally{draw(true);}
 })().catch(()=>{if(isCurrent())recentList.textContent='Recent match history is unavailable.';});
 return root;
}
function renderPersonalFaceitSettings(root){
 root.replaceChildren();const scope=profileScope(),uid=s.me?.user?.id;
 if(!uid){root.append(schEl('p','eh-muted','Sign in to link your FACEIT profile.'));return;}
 const heading=schEl('div','eh-faceit-personal-heading'),currentAccount=schEl('div',''),form=schEl('form','eh-faceit-personal-form'),status=schEl('p','eh-muted');status.setAttribute('role','status');
 heading.append(schEl('span','eh-kicker','GAME ACCOUNTS'),schEl('h2','','FACEIT Account'),schEl('p','eh-muted','Add your public FACEIT profile to EsportsHub and display your game levels and Elo. This is a self-declared link, not a FACEIT sign-in or proof of account ownership. Team managers can confirm match attribution separately.'));
 const label=schEl('label','','FACEIT nickname'),input=document.createElement('input');input.type='text';input.required=true;input.maxLength=64;input.placeholder='Your FACEIT nickname';input.autocomplete='off';label.append(input);
 const confirmation=schEl('label','eh-inline-check'),check=document.createElement('input');check.type='checkbox';check.required=true;confirmation.append(check,document.createTextNode('This is my public FACEIT account.'));
 const save=schEl('button','eh-btn hud-primary','Link FACEIT Account');save.type='submit';form.append(label,confirmation,save);root.append(heading,currentAccount,form,status);
 let busy=false;const active=()=>root.isConnected&&scope===profileScope()&&uid===s.me?.user?.id;
 function draw(account){
  currentAccount.replaceChildren();if(!account){currentAccount.append(schEl('p','eh-muted','No FACEIT account linked yet.'));return;}
  const card=schEl('section','eh-item eh-faceit-personal-account'),actions=schEl('div','eh-row'),refresh=schEl('button','eh-btn tiny','Refresh Level'),unlink=schEl('button','eh-btn tiny','Unlink Account');
  refresh.type=unlink.type='button';refresh.onclick=()=>void load('POST',{});unlink.onclick=()=>{if(confirm('Remove your personal FACEIT profile from EsportsHub? Existing manager-confirmed team links remain.'))void load('DELETE');};
  card.append(schEl('h3','','Linked Public Profile'),faceitAccountDetails(account),schEl('p','eh-muted',account.manager_confirmed?'Team link confirmed by a manager · ownership not verified':'Self-declared · awaiting manager confirmation for team match attribution'),actions);actions.append(refresh,unlink);currentAccount.append(card);input.value=account.nickname||'';save.textContent='Update FACEIT Account';
 }
 async function load(method='GET',payload){
  if(busy||!active())return;busy=true;status.textContent=method==='GET'?'Loading linked account…':method==='DELETE'?'Removing profile link…':'Checking public FACEIT profile…';
  for(const el of root.querySelectorAll('button,input'))el.disabled=true;
  try{const d=await api('/me/faceit',method,payload);if(!active())return;draw(d.account);if(!d.account){input.value='';save.textContent='Link FACEIT Account';}check.checked=false;status.textContent=method==='GET'?'':method==='DELETE'?'Personal link removed.':'FACEIT profile saved.';if(method!=='GET'){clearProfileReads();void warmProfile(uid);}}
  catch(e){if(active())status.textContent=e.message;}
  finally{busy=false;if(active())for(const el of root.querySelectorAll('button,input'))el.disabled=false;}
 }
 form.onsubmit=e=>{e.preventDefault();if(check.checked)void load('PUT',{nickname:input.value.trim(),confirm:true});};
 void load();
}
function renderFaceitPlayerLinks(box,team){
 const root=schEl('section','eh-faceit-player-links'),status=schEl('p','eh-muted'),list=schEl('div',''),toolbar=schEl('div','eh-row'),search=document.createElement('input'),reload=schEl('button','eh-btn tiny','Refresh Saved Roster');
 search.type='search';search.placeholder='Search FACEIT players';search.setAttribute('aria-label','Search FACEIT players');reload.type='button';status.setAttribute('role','status');
 root.append(schEl('h3','','FACEIT Player Linking'),schEl('p','eh-muted','Link FACEIT handles to EsportsHub members once for this team. Links apply across its current and historical matches. Only game managers and administrators can change them.'),toolbar,status,list);toolbar.append(search,reload);box.append(root);
 const path='/teams/'+encodeURIComponent(team.id)+'/faceit/player-links',scope=profileScope();let data=null,busy=false;const current=()=>root.isConnected&&scope===profileScope();
 function draw(){
  if(!current()||!data)return;list.replaceChildren();
  const players=data.players||[],roster=data.roster||[],query=search.value.trim().toLowerCase();
  const names=new Map(roster.map(m=>[m.user_id,faceitReadable(m.username,'Member without username')]));
  const linked=players.filter(p=>p.user_id).length;
  list.append(schEl('p','eh-muted',linked+' linked · '+(players.length-linked)+' unlinked'+(data.linked_team?' · '+data.linked_team:'')));
  const visible=players.filter(p=>!query||[p.nickname,names.get(p.user_id),p.source].some(v=>String(v||'').toLowerCase().includes(query)));
  if(!visible.length){list.append(schEl('p','eh-muted',players.length?'No players match your search.':'No saved FACEIT players yet. Link a team or sync a match to populate this list.'));return;}
  const wrap=schEl('div','table-wrap'),table=document.createElement('table'),head=document.createElement('thead'),tr=document.createElement('tr');
  for(const label of ['FACEIT player','FACEIT level','Source','EsportsHub member','Status','Action']){const th=schEl('th','',label);th.scope='col';tr.append(th);}head.append(tr);table.append(head);
  const body=document.createElement('tbody');
  for(const p of visible){
   const row=document.createElement('tr'),nickname=faceitReadable(p.nickname,'Unnamed FACEIT player'),select=document.createElement('select'),memberCell=schEl('td',''),action=schEl('td',''),save=schEl('button','eh-btn tiny','Save Link'),levelCell=schEl('td',''),refresh=schEl('button','eh-btn tiny',p.account?'Refresh Level':'Fetch Level'),state=schEl('td','',p.user_id?'Linked':p.suggested_user_id?(p.suggestion_source||'Suggested')+' · confirm':p.suggestion_source||'Not linked');
   select.setAttribute('aria-label','EsportsHub member for '+nickname);select.append(new Option('Not linked',''));
   for(const m of roster){const option=new Option(names.get(m.user_id),m.user_id);option.disabled=players.some(other=>other.player_id!==p.player_id&&other.user_id===m.user_id);select.append(option);}
   if(p.user_id&&!names.has(p.user_id))select.append(new Option('Previously linked member (not on roster)',p.user_id));
   select.value=p.user_id||p.suggested_user_id||'';save.type='button';save.onclick=()=>void load('PUT',{playerId:p.player_id,userId:select.value||null});
   refresh.type='button';refresh.onclick=()=>void load('POST',{playerId:p.player_id});levelCell.append(faceitAccountDetails(p.account,{showIdentity:false}),refresh);memberCell.append(select);action.append(save);row.append(schEl('td','',nickname),levelCell,schEl('td','eh-muted',p.source||'Saved player'),memberCell,state,action);body.append(row);
  }
  table.append(body);wrap.append(table);list.append(wrap,schEl('p','eh-muted',"Suggestions use a player’s self-declared profile or exact username. Confirm the identity before saving. No automatic links are created. "+(data.coverage||'')));
 }
 async function load(method='GET',payload){
  if(busy||!current())return;busy=true;status.textContent=method==='PUT'?'Saving player link…':'Loading saved FACEIT players…';
  for(const el of root.querySelectorAll('button,input,select'))el.disabled=true;
  try{const response=await api(path,method,payload);if(!current())return;data=response;draw();status.textContent=method==='PUT'?'Player link saved.':method==='POST'?'FACEIT level loaded.':'Cached roster loaded. No FACEIT API request was made.';}
  catch(e){if(current())status.textContent=e.message;}
  finally{busy=false;if(current())for(const el of root.querySelectorAll('button,input,select'))el.disabled=false;}
 }
 search.oninput=draw;reload.onclick=()=>void load();void load();
}
function appendEventResult(card,event){
 if(!['match','scrim'].includes(event.type))return;
 const row=schEl('div','eh-event-result');
 const status=event.result_status||'scheduled';
 const badge=schEl('span','sch-type eh-result-status',event.result_source==='necc_verifying'?'Awaiting NECC Verification':({scheduled:'Scheduled',in_progress:'In Progress',final:'Final',cancelled:'Cancelled',postponed:'Postponed'})[status]||status);
 badge.dataset.resultStatus=event.result_source==='necc_verifying'?'verifying':status;
 row.append(badge);
 if(event.team_score!=null&&event.opponent_score!=null){
  const label=status==='final'?(event.team_score>event.opponent_score?'Win':event.team_score<event.opponent_score?'Loss':'Draw'):'Current Score';
  row.append(schEl('strong','',`${label}: ${event.team_score} – ${event.opponent_score}`));
  row.append(schEl('span','eh-muted',`${event._team?.name||s.team?.name||'Your team'} · ${event.opponent||'Opponent'}`));
 }
 if(event.result_source)row.append(schEl('small','eh-muted',`${event.result_source==='faceit'?'Synced from FACEIT':event.result_source==='necc_verifying'?'NECC · Awaiting verification':event.result_source==='necc_group'?'Synced from NECC schedule':event.result_source==='necc_page'?'Synced from NECC':'Entered manually'} · ${fmt(event.result_updated_at)}`));
 if(event.necc_match_id&&/^[a-z0-9]{10,40}$/.test(event.necc_match_id)){const link=schEl('a','eh-result-link','View NECC match');link.href='https://necc.v1.leagueos.gg/league/matches/'+event.necc_match_id;link.target='_blank';link.rel='noopener noreferrer';row.append(link);}
 if(!event._team&&event.necc_match_id&&s.team&&canSyncTeam(s.team)){
  const sync=schEl('button','eh-btn tiny','Sync NECC result'),status=schEl('span','eh-result-sync-message');status.setAttribute('role','status');sync.type='button';
  sync.onclick=async()=>{if(sync.disabled)return;const teamId=s.team.id;sync.disabled=true;sync.textContent='Reading NECC match…';status.textContent='Opening the match page and checking its scoreboard. This can take up to 45 seconds.';
   try{const result=await api(`/teams/${encodeURIComponent(teamId)}/events/${encodeURIComponent(event.id)}/result/sync`,'POST',{});if(result.pending){status.textContent=result.message||'No result published yet.';status.classList.remove('eh-result-sync-error');return;}status.textContent=result.status==='cancelled'?'Match cancelled.':`Result synced: ${result.teamScore} – ${result.opponentScore}.`;if(s.team?.id===teamId)await selectTeam(s.team);notify('NECC result synced.');}
   catch(e){status.textContent=e.message;status.classList.add('eh-result-sync-error');notify(e.message,true);}
   finally{sync.disabled=false;sync.textContent='Sync NECC result';}
  };row.append(sync,status);
 }
 if(!event._team&&s.team&&managesTeam(s.team)){const button=schEl('button','eh-btn tiny',event.result_status?'Edit result':'Record result');button.type='button';button.onclick=()=>editEventResult(event);row.append(button);}
 if(matchProvider(event)==='faceit'&&!guestOnly()){const stats=schEl('button','eh-btn tiny eh-faceit-stats-action','Match Scoreboard');stats.type='button';stats.onclick=()=>openFaceitPlayerStats(event,event._team||s.team);row.append(stats);}
 card.append(row);
}
function editEventResult(event){
 if(!s.team||!managesTeam(s.team))return;const teamId=s.team.id;
 const dialog=document.createElement('dialog');dialog.className='eh-dialog eh-panel eh-editor';
 dialog.innerHTML=`<form><h2>Match Result</h2><p>${escapeHtml(event.title)}</p><label>Status<select name="status">${[['scheduled','Scheduled'],['in_progress','In Progress'],['final','Final'],['cancelled','Cancelled'],['postponed','Postponed']].map(([v,l])=>`<option value="${v}" ${v===(event.result_status||'scheduled')?'selected':''}>${l}</option>`).join('')}</select></label><label>${escapeHtml(s.team.name)} score<input name="teamScore" type="number" min="0" max="999" step="1" value="${event.team_score??''}"></label><label>${escapeHtml(event.opponent||'Opponent')} score<input name="opponentScore" type="number" min="0" max="999" step="1" value="${event.opponent_score??''}"></label><p class="eh-muted">Enter the series score (for example, 3–1). NECC page syncing replaces saved scores with published results. Manual entry is available if results are not published yet.</p><p role="status"></p><button class="eh-btn" type="submit">Save result</button> <button class="eh-btn" type="button" data-cancel>Cancel</button></form>`;
 dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());
 dialog.querySelector('form').onsubmit=async e=>{e.preventDefault();const form=e.target,values=Object.fromEntries(new FormData(form)),button=form.querySelector('[type=submit]');button.disabled=true;
 try{await api(`/teams/${encodeURIComponent(teamId)}/events/${encodeURIComponent(event.id)}/result`,'PUT',{status:values.status,teamScore:values.teamScore===''?null:Number(values.teamScore),opponentScore:values.opponentScore===''?null:Number(values.opponentScore)});dialog.close();if(s.team?.id===teamId)await selectTeam(s.team);notify('Result saved.');}catch(err){form.querySelector('[role=status]').textContent=err.message;}finally{button.disabled=false;}
 };document.body.append(dialog);dialog.showModal();
}

function canSyncTeam(team){return !!team&&managesGame(team.game_id);}
function canViewMatchSync(){return !!s.me&&(admin()||(s.teams||[]).some(canSyncTeam));}
function neccTeamName(value){return String(value||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
function neccGameName(value){
 const name=neccTeamName(value).replace(/ /g,'');
 const aliases={cs2:'counterstrike2',counterstrike2:'counterstrike2',lol:'leagueoflegends',leagueoflegends:'leagueoflegends',marvelrivals:'marvelrivals',overwatch:'overwatch',overwatch2:'overwatch',r6siege:'rainbowsixsiege',rainbowsixsiege:'rainbowsixsiege',rl:'rocketleague',rocketleague:'rocketleague',ssbu:'supersmashbrosultimate',supersmashbrosultimate:'supersmashbrosultimate',thefinals:'thefinals',valorant:'valorant'};
 return aliases[name]||name;
}
function suggestNeccTeam(candidate,teams){
 const name=neccTeamName(candidate.name),game=neccGameName(candidate.game);
 if(!name)return '';
 const eligible=teams.filter(team=>neccGameName(team.game_name)===game),exact=eligible.filter(team=>neccTeamName(team.name)===name);
 if(exact.length) return exact.length===1?String(exact[0].id):'';
 const qualified=eligible.filter(team=>{const local=neccTeamName(team.name);return name.length>=4&&local.length>=4&&(local.endsWith(' '+name)||name.endsWith(' '+local));});
 return qualified.length===1?String(qualified[0].id):'';
}
async function refreshNeccSchedule(teamIds){
 s.scheduleRequest=(s.scheduleRequest||0)+1;s.scheduleAllEvents=null;s.scheduleLoading=false;s.scheduleErrors=[];overviewReads.clear();
 if(s.team&&teamIds.some(id=>String(id)===String(s.team.id)))await selectTeam(s.team);
 else if(s.scheduleScope==='all'&&s.currentPage==='schedule')renderSchedule();
}
async function checkNeccStages(teamId){
 return api(`/teams/${encodeURIComponent(teamId)}/necc/sync`,'POST',{mode:'stages'});
}
function renderNeccUniversity(box,teams,onLinked){
 const section=schEl('section','eh-necc-settings'),title=schEl('h3','','University NECC Sync'),form=document.createElement('form'),label=document.createElement('label'),input=document.createElement('input');
 label.textContent='University NECC link';input.type='url';input.required=true;input.placeholder='https://necc.leagueos.gg/colleges/…';label.append(input);
 const discover=schEl('button','eh-btn tiny','Discover University Teams');discover.type='submit';const status=schEl('p','eh-muted','Loading university settings…');status.setAttribute('role','status');const list=schEl('div','');
 form.append(label,discover,status);section.append(title,schEl('p','eh-muted','Enter the college link once. Review the suggested team connections before saving.'),form,list);box.append(section);
 let busy=true;
 const controls=()=>{input.disabled=discover.disabled=busy;};
 async function run(action){if(busy)return;busy=true;controls();try{await action();}catch(error){status.textContent=error.message;}finally{busy=false;controls();}}
 controls();busy=false;void run(async()=>{const config=await api('/necc/university');input.value=config?.college_url||'';status.textContent=config?'University saved. Discover teams to review links.':'Enter the university link to discover its teams.';});
 form.onsubmit=event=>{event.preventDefault();void run(async()=>{
  list.replaceChildren();status.textContent='Discovering games, teams and calendar feeds. This may take a minute…';
  await api('/necc/university','PUT',{url:input.value.trim()});const data=await api('/necc/university/discover','POST',{});
  const selections=[],assigned=new Set();
  for(const candidate of data.teams||[]){
   const row=schEl('div','eh-item'),name=schEl('strong','',candidate.name+' · '+candidate.game),detail=schEl('p','eh-muted',candidate.feedUnavailable?'Calendar unavailable; verify before linking.':`${candidate.matches||0} calendar entries · ${candidate.label||''}`),select=document.createElement('select');
   select.setAttribute('aria-label','Link '+candidate.name+' '+candidate.game);const blank=document.createElement('option');blank.value='';blank.textContent='Do not link';select.append(blank);
   for(const team of teams.filter(team=>neccGameName(team.game_name)===neccGameName(candidate.game))){const option=document.createElement('option');option.value=String(team.id);option.textContent=team.name+' · '+team.game_name;select.append(option);}
   const suggested=!candidate.feedUnavailable?suggestNeccTeam(candidate,teams):'';if(suggested&&!assigned.has(suggested)){select.value=suggested;assigned.add(suggested);}
   row.append(name,detail,select);list.append(row);selections.push({candidate,select});
  }
  status.textContent=`Discovered ${selections.length} NECC teams. Review the suggested links.${data.warnings?.length?' '+data.warnings.join(' '):''}`;
  if(!selections.length)return;
  const save=schEl('button','eh-btn tiny','Save Selected Team Links');save.type='button';list.append(save);
  save.onclick=()=>void run(async()=>{
   const selected=selections.filter(item=>item.select.value),ids=selected.map(item=>item.select.value);if(!selected.length){status.textContent='Select at least one team to link.';return;}if(new Set(ids).size!==ids.length){status.textContent='Each EsportsHub team can have only one NECC calendar.';return;}
   save.disabled=true;let saved=0;const failures=[];
   try{for(const item of selected){try{await api(`/teams/${encodeURIComponent(item.select.value)}/necc`,'PUT',{url:item.candidate.feedUrl,enabled:true});saved++;}catch(error){failures.push(item.candidate.name+': '+error.message);}}status.textContent=`Saved ${saved} team links.${failures.length?' '+failures.join(' '):''}`;if(saved)onLinked();}finally{save.disabled=false;}
  });
 });};
}
function renderNeccSyncAll(box,teams){
 const section=schEl('section','eh-necc-settings'),button=schEl('button','eh-btn tiny','Sync All Now'),status=schEl('p','eh-muted','Daily automatic syncing continues for enabled linked teams.');button.type='button';status.setAttribute('role','status');section.append(button,status);box.append(section);
 button.onclick=async()=>{
  if(button.disabled)return;button.disabled=true;const linked=[],failures=[];let matches=0,stored=0,playoffs=0;
  try{
   for(const team of teams){try{const config=await api(`/teams/${encodeURIComponent(team.id)}/necc`);if(config?.team_url)linked.push(team);}catch(error){failures.push(team.name+': '+error.message);}}
   for(const team of linked){status.textContent='Syncing schedule: '+team.name;try{const result=await api(`/teams/${encodeURIComponent(team.id)}/necc/sync`,'POST',{mode:'schedule'});matches+=Number(result.matched||0);stored+=Number(result.stored??result.matched??0);playoffs+=Number(result.playoffs||0);for(const warning of result.warnings||[])failures.push(team.name+': '+warning);}catch(error){failures.push(team.name+': '+error.message);}}
   for(const team of linked){status.textContent='Checking playoff labels: '+team.name;try{const result=await checkNeccStages(team.id);playoffs+=Number(result.stages?.playoffs||0);if(!result.stages?.enabled)failures.push(team.name+': playoff label checks require Browser Rendering.');else if(result.stages.failed)failures.push(team.name+': '+result.stages.failed+' match pages could not be checked.');}catch(error){failures.push(team.name+': '+error.message);}}
   await refreshNeccSchedule(linked.map(team=>team.id));
   status.textContent=`Saved ${stored} of ${matches} calendar matches across ${linked.length} linked teams; ${playoffs} playoff labels confirmed or already stored.${failures.length?' '+failures.join(' '):''}`;
  }catch(error){status.textContent=error.message;}finally{button.disabled=false;}
 };
}

function faceitLeagueStatus(l){if(!l)return '';const today=new Date().toISOString().slice(0,10);return (today<l.start?'Registered':today<=l.end?'Active':'Completed')+' (manager confirmed) · S'+l.season+' '+l.region+' '+l.division;}
function faceitSeasonSummary(info){
 const root=schEl('div','eh-faceit-season-summary'),title=schEl('div','eh-faceit-season-identity'),metrics=schEl('div','eh-faceit-season-record-grid');
 const season=Number(info.season),label=Number.isInteger(season)&&season>0?'Season '+season:(info.label||'Linked Competition');
 title.append(schEl('strong','',label),schEl('small','eh-muted',[info.region,info.division,info.status].filter(Boolean).join(' · ')));
 const record=info.wins!=null&&info.losses!=null?Number(info.wins)+'–'+Number(info.losses)+(Number(info.draws)?'–'+Number(info.draws):''):'—';
 for(const [name,value] of [['Match Record',record],['Rank',info.rank||info.placement||'—']]){const tile=schEl('div','');tile.append(schEl('small','eh-muted',name),schEl('strong','',value));metrics.append(tile);}
 root.append(title,metrics);
 if(info.rank_checked_at)root.append(schEl('small','eh-muted','Rank Updated '+fmt(info.rank_checked_at)));
 if(String(info.rank||info.placement||'').includes('~#'))root.append(schEl('small','eh-muted','Approximate Leaderboard Position'));
 return root;
}
function faceitRecentResults(matches,team){
 const section=schEl('section','eh-faceit-recent-results');section.append(schEl('h3','','Last 3 Played Games'));
 const list=(Array.isArray(matches)?matches:[]).filter(e=>e.result_status==='final'&&e.team_score!=null&&e.opponent_score!=null&&Number.isFinite(Number(e.team_score))&&Number.isFinite(Number(e.opponent_score))).sort((a,b)=>Date.parse(b.starts_at)-Date.parse(a.starts_at)).slice(0,3);
 if(!list.length){section.append(schEl('p','eh-muted','No Played Games in This Season.'));return section;}
 for(const e of list){const a=Number(e.team_score),b=Number(e.opponent_score),outcome=a>b?'W':a<b?'L':'D',row=schEl('div','eh-faceit-recent-row'),tag=schEl('strong','eh-faceit-outcome',outcome),copy=schEl('div','');tag.dataset.outcome=outcome;copy.append(schEl('strong','',e.opponent||'Opponent'),schEl('small','eh-muted',fmt(e.starts_at)));row.append(tag,copy,schEl('strong','eh-faceit-recent-score',a+'–'+b));if(!guestOnly()&&/^faceit-[a-f0-9]{64}$/.test(e.id)){const open=schEl('button','eh-btn tiny','›');open.type='button';open.setAttribute('aria-label','Match Scoreboard vs '+(e.opponent||'Opponent'));open.onclick=()=>openFaceitPlayerStats(e,team);row.append(open);}section.append(row);}
 return section;
}
function faceitHistorySummary(entry){
 const row=schEl('div','eh-item eh-faceit-picker');
 row.append(schEl('h3','','S'+entry.season+' · '+entry.region+' '+entry.division),schEl('p','eh-muted',entry.team_name+' · '+entry.game+' · Completed (manager recorded)'));
 const record=[['Wins',entry.wins],['Losses',entry.losses],['Draws',entry.draws]].filter(([,v])=>v!=null).map(([k,v])=>v+' '+k.toLowerCase()).join(' · ');
 if(record||entry.placement)row.append(schEl('p','', [record,entry.placement].filter(Boolean).join(' · ')));
 if(entry.start_date||entry.end_date)row.append(schEl('p','eh-muted',[entry.start_date,entry.end_date].filter(Boolean).join(' – ')));
 if(entry.notes)row.append(schEl('p','eh-muted',entry.notes));
 return row;
}
let faceitHistoryPageRequest=0;
async function renderFaceitPastSeasons(){
 const box=$('faceitPastSeasonsContent');if(!box)return;const request=++faceitHistoryPageRequest,team=s.team,scope=profileScope();
 box.replaceChildren();const back=schEl('button','eh-btn tiny','Back to Dashboard');back.type='button';back.onclick=()=>go('dashboard');box.append(back);
 if(!team||guestOnly()||guestTeam(team)){box.append(schEl('p','eh-muted','Select an accessible team to view saved seasons.'));return;}
 const status=schEl('p','eh-muted','Loading Saved FACEIT Seasons…');status.setAttribute('role','status');box.append(schEl('h2','',team.name),status);
 const current=()=>request===faceitHistoryPageRequest&&scope===profileScope()&&s.team?.id===team.id&&s.currentPage==='faceithistory';
 try{
  const data=await api('/teams/'+encodeURIComponent(team.id)+'/faceit/history');if(!current())return;
  const items=(Array.isArray(data.items)?data.items:[]).slice().sort((a,b)=>Number(b.season)-Number(a.season)||String(a.division).localeCompare(String(b.division)));
  status.textContent=items.length?items.length+' Saved Season'+(items.length===1?'':'s'):'No Past FACEIT Seasons Saved.';
  if(!items.length){box.append(schEl('p','eh-muted','A game manager can import completed seasons from Organization → Match Sync → FACEIT.'));return;}
  const layout=schEl('div','eh-faceit-history-layout'),nav=schEl('div','eh-faceit-history-list'),detail=schEl('section','eh-panel eh-faceit-history-detail');layout.append(nav,detail);box.append(layout);
  const buttons=[];let revision=0;
  async function draw(entry,index){
   const token=++revision,active=()=>current()&&token===revision;
   detail.replaceChildren();buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
   detail.append(faceitSeasonSummary({...entry,status:'Completed'}));if(entry.team_name)detail.append(schEl('p','eh-muted',entry.team_name));if(entry.start_date||entry.end_date)detail.append(schEl('small','eh-muted',[entry.start_date,entry.end_date].filter(Boolean).join(' – ')));
   const metrics=schEl('div','eh-season-metrics');
   const wins=entry.wins,losses=entry.losses,draws=entry.draws,complete=[wins,losses,draws].every(v=>v!=null&&Number.isFinite(Number(v))),total=complete?Number(wins)+Number(losses)+Number(draws):null;
   for(const [label,value] of [['Wins',wins],['Losses',losses],['Draws',draws],['Win Rate',total>0?(100*Number(wins)/total).toFixed(1)+'%':'—']]){const m=schEl('div','');m.append(schEl('strong','',String(value??'—')),schEl('small','',label));metrics.append(m);}detail.append(metrics);
   const recent=schEl('div','');detail.append(recent);
   const loading=schEl('p','eh-muted','Loading Match Results…');loading.setAttribute('role','status');detail.append(loading);
   let response;try{response=await api('/teams/'+encodeURIComponent(team.id)+'/faceit/history/'+encodeURIComponent(entry.id));}catch(e){if(active()){loading.textContent='Could Not Load Match Results: '+e.message;const retry=schEl('button','eh-btn tiny','Retry');retry.type='button';retry.onclick=()=>void draw(entry,index);detail.append(retry);}return;}
   if(!active())return;loading.remove();
   const events=(Array.isArray(response.matches)?response.matches:[]).slice().sort((a,b)=>Date.parse(b.starts_at)-Date.parse(a.starts_at));
   recent.append(faceitRecentResults(events,team));
   const ids=new Set([response.competition?.id].filter(id=>/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(String(id||''))));
   if(response.coverage==='unassociated')detail.append(schEl('p','eh-muted','No saved competition association. Import this season to link its matches.'));
   if(response.truncated)detail.append(schEl('p','eh-muted','Showing Up to 500 Saved Matches.'));
   if(!events.length){detail.append(schEl('p','eh-muted','No completed matches could be matched to this saved competition. The season summary is still available.'));}
   else{
    const all=document.createElement('details');all.className='eh-faceit-all-results';all.append(schEl('summary','','All Match Results'));detail.append(all);
    detail.append(schEl('p','eh-muted',events.length+' Imported Match'+(events.length===1?'':'es')+(total!=null&&events.length!==total?' · Count Differs From Saved Summary':'')));
    const wrap=schEl('div','table-wrap'),table=document.createElement('table'),head=document.createElement('thead'),header=document.createElement('tr'),body=document.createElement('tbody');
    for(const title of ['Date','Opponent','Score','Result','Details'])header.append(schEl('th','',title));head.append(header);table.append(head);
    for(const e of events){const row=document.createElement('tr'),scored=e.team_score!=null&&e.opponent_score!=null&&Number.isFinite(Number(e.team_score))&&Number.isFinite(Number(e.opponent_score)),a=Number(e.team_score),b=Number(e.opponent_score),outcome=scored?(a>b?'Win':a<b?'Loss':'Draw'):'—',actions=schEl('td','');row.append(schEl('td','',fmt(e.starts_at)),schEl('td','',e.opponent||e.title||'Opponent'),schEl('td','',scored?a+' – '+b:'—'),schEl('td','',outcome));if(/^faceit-[a-f0-9]{64}$/.test(e.id)){const open=schEl('button','eh-btn tiny','Match Scoreboard');open.type='button';open.onclick=()=>openFaceitPlayerStats(e,team);actions.append(open);}row.append(actions);body.append(row);}table.append(body);wrap.append(table);all.append(wrap);
   }
   for(const id of ids){const link=schEl('a','eh-btn tiny','View FACEIT Competition');link.href='https://www.faceit.com/en/championship/'+encodeURIComponent(id);link.target='_blank';link.rel='noopener noreferrer';detail.append(link);}
  }
  items.forEach((entry,index)=>{const button=schEl('button','eh-btn eh-faceit-history-choice','');button.type='button';button.append(schEl('strong','','S'+entry.season+' · '+entry.region+' '+entry.division),schEl('small','eh-muted',entry.team_name||team.name));button.onclick=()=>void draw(entry,index);nav.append(button);buttons.push(button);});void draw(items[0],0);
 }catch(e){if(current())status.textContent='Saved FACEIT Seasons Unavailable: '+e.message;}
}
function faceitHistorySettings(box,team){
 const path='/teams/'+encodeURIComponent(team.id)+'/faceit/history',scope=profileScope(),section=document.createElement('details');section.className='eh-item eh-faceit-advanced';
 const summary=schEl('summary','','Past FACEIT Seasons'),list=schEl('div','eh-faceit-results'),status=schEl('p','eh-muted'),add=schEl('button','eh-btn tiny','Add Past Season'),form=document.createElement('form');form.className='eh-faceit-form';form.hidden=true;status.setAttribute('role','status');add.type='button';
 const title=schEl('h3','','Add Past Season');form.append(title);const fields={};const local=String(team.game_name||'').toLowerCase().replace(/[^a-z0-9]/g,'');const defaultGame=({overwatch:'ow2',overwatch2:'ow2',ow2:'ow2',counterstrike2:'cs2',cs2:'cs2',valorant:'valorant',rainbowsixsiege:'rainbow_6',dota2:'dota2',apexlegends:'apex'})[local]||'';
 function field(key,label,type,required=false,max=100){const l=schEl('label','',label),i=document.createElement(type==='textarea'?'textarea':'input');if(type!=='textarea')i.type=type;i.required=required;i.maxLength=max;if(type==='number'){i.min=key==='season'?'1':'0';i.max='9999';i.step='1';}l.append(i);form.append(l);fields[key]=i;return i;}
 field('game','FACEIT game ID','text',true,40);field('season','Season','number',true);field('region','Region','text',true,60);field('division','Division','text',true,60);field('team_name','Historical FACEIT team name','text',true);field('start_date','Season starts (optional)','date');field('end_date','Season ends (optional)','date');field('wins','Wins (optional)','number');field('losses','Losses (optional)','number');field('draws','Draws (optional)','number');field('placement','Final placement (optional)','text');field('notes','Notes (optional)','textarea',false,500);
 const importPanel=document.createElement('details');importPanel.className='eh-item eh-faceit-advanced';importPanel.append(schEl('summary','','Import From FACEIT'));
 const lookupHint=schEl('p','eh-muted','Enter the game and season above, then find the historical team and completed championship. Regular season and playoffs are separate stages.');
 const remoteTeam=document.createElement('input'),remoteCompetition=document.createElement('input'),teamSearch=document.createElement('input'),competitionSearch=document.createElement('input');
 remoteTeam.placeholder='Historical FACEIT team ID';remoteCompetition.placeholder='Championship ID';teamSearch.placeholder='Search historical team name';competitionSearch.placeholder='Search championship (e.g. S10 NA Open)';
 const importStatus=schEl('p','eh-muted'),importResults=schEl('div','eh-faceit-results');importStatus.setAttribute('role','status');
 const btn=(label,fn)=>{const x=schEl('button','eh-btn tiny',label);x.type='button';x.onclick=()=>void fn();return x;};
 let importing=false,selectedPreview=null;
 async function importCall(fn){if(importing||busy||!current())return;importing=true;importStatus.textContent='Contacting FACEIT…';importResults.replaceChildren();try{await fn();}catch(e){if(current())importStatus.textContent=e.message;}finally{importing=false;}}
 function searchRow(input,button){const row=schEl('div','eh-faceit-search');row.append(input,button);return row;}
 async function find(kind,input,target){return importCall(async()=>{const q=input.value.trim(),game=fields.game.value.trim();if(q.length<2||!game)throw Error('Enter a search term and game.');const d=await api('/teams/'+encodeURIComponent(team.id)+'/faceit/search?'+new URLSearchParams({kind,q,game}));if(!current())return;const items=Array.isArray(d.items)?d.items:[];importStatus.textContent=items.length?'Select a result.':'No matching records found. Try a more specific name or enter an ID.';for(const item of items){const row=schEl('div','eh-faceit-result'),copy=schEl('div','eh-faceit-result-copy');copy.append(schEl('strong','',item.name),schEl('p','eh-muted',[item.game,item.region,item.status].filter(Boolean).join(' · ')));row.append(copy,btn('Select',()=>{target.value=item.id;if(kind==='teams')fields.team_name.value=item.name;importResults.replaceChildren();importStatus.textContent='Selected: '+item.name;}));importResults.append(row);}});}
 const preview=btn('Import Results',()=>importCall(async()=>{selectedPreview=null;const d=await api('/teams/'+encodeURIComponent(team.id)+'/faceit/history-preview','POST',{teamId:remoteTeam.value.trim(),competitionId:remoteCompetition.value.trim(),game:fields.game.value.trim(),season:Number(fields.season.value)});if(!current())return;selectedPreview=null;const row=schEl('div','eh-item eh-faceit-picker');row.append(schEl('h3','',d.name),schEl('p','',d.wins+' wins · '+d.losses+' losses · '+d.draws+' draws'),schEl('p','eh-muted',d.placement?'Published stage placement: '+d.placement:'Placement not available'));for(const m of (d.matches||[]).slice(0,20))row.append(schEl('p','',m.opponent+' · '+m.team_score+' – '+m.opponent_score));const apply=()=>{if(d.partial){selectedPreview=null;importStatus.textContent='Full scan incomplete. Retry Import Results to resume from the saved scan position.';return;}if(!d.preview_token){importStatus.textContent='Deploy the updated Worker before saving imported matches.';return;}selectedPreview={...d,game:fields.game.value.trim().toLowerCase(),season:Number(fields.season.value),remoteTeam:remoteTeam.value.trim(),remoteCompetition:remoteCompetition.value.trim()};fields.team_name.value=d.team_name||fields.team_name.value;fields.wins.value=d.wins;fields.losses.value=d.losses;fields.draws.value=d.draws;if(d.placement)fields.placement.value=d.stage+' '+d.placement;const provenance='FACEIT '+d.stage+': '+d.name+' ('+d.competition_id+'). '+(d.partial?'Partial match scan. ':'')+(d.placement_unavailable?'Placement unavailable.':'')+(d.source==='uploaded_faceit_export'?' Historical FACEIT export.':'');fields.notes.value=[...fields.notes.value.split('\n').filter(line=>!line.startsWith('FACEIT '+d.stage+': '+d.name+' ('+d.competition_id+').')),provenance].filter(Boolean).join('\n').slice(0,500);importStatus.textContent='Results filled in. Save Season to sync '+d.match_count+' matches automatically.';};if(!d.partial)apply();importResults.append(row);importStatus.textContent=d.preview_token?(d.partial?'Full scan incomplete — retry Import Results to resume; '+d.match_count+' matches verified so far.':d.match_count+' scored matches ready to sync when you save.'):'Deploy the updated Worker to enable automatic historical match imports.';}));
 for(const [input,label] of [[remoteTeam,'Historical team ID'],[remoteCompetition,'Championship ID'],[teamSearch,'Search historical team'],[competitionSearch,'Search championship']])input.setAttribute('aria-label',label);
 importPanel.append(lookupHint,searchRow(teamSearch,btn('Search Teams',()=>find('teams',teamSearch,remoteTeam))),remoteTeam,searchRow(competitionSearch,btn('Search Championships',()=>find('championships',competitionSearch,remoteCompetition))),remoteCompetition,preview,importStatus,importResults);form.append(importPanel);
 const confirmation=schEl('label','eh-inline-check'),confirmed=document.createElement('input');confirmed.type='checkbox';confirmed.required=true;confirmation.append(confirmed,document.createTextNode(' I confirm these details describe a past season.'));const actions=schEl('div','eh-row'),save=schEl('button','eh-btn hud-primary','Save Season'),cancel=schEl('button','eh-btn tiny','Cancel');save.type='submit';cancel.type='button';actions.append(save,cancel);form.append(confirmation,actions);
 const discover=schEl('button','eh-btn hud-primary','Find All Past Seasons'),restartDiscovery=schEl('button','eh-btn tiny','Restart Discovery'),discovered=schEl('div','eh-faceit-results'),discoveryStatus=schEl('p','eh-muted');discover.type=restartDiscovery.type='button';restartDiscovery.hidden=true;discoveryStatus.setAttribute('role','status');section.append(summary,list,discover,restartDiscovery,discoveryStatus,discovered,add,form,status);box.append(section);let busy=false,loaded=false;
 const current=()=>section.isConnected&&profileScope()===scope;
 const options=document.createElement('details');options.className='eh-faceit-advanced';options.append(schEl('summary','','Historical Search Options'));const seasonInput=document.createElement('input'),filterInput=document.createElement('input'),historicalId=document.createElement('input');seasonInput.type='number';seasonInput.min='1';seasonInput.max='9999';seasonInput.placeholder='All Seasons (Optional Filter)';filterInput.placeholder='Any Region / Division (Optional)';historicalId.placeholder='Different historical FACEIT team ID (optional)';for(const [label,input] of [['Season (Optional)',seasonInput],['Region / Division (Optional)',filterInput],['Historical Team ID (Optional)',historicalId]]){const l=schEl('label','',label);l.append(input);options.append(l);}section.insertBefore(options,discover);
 let discovering=false,discoveryCache=new Map(),config=null,restart=false;
 discover.onclick=async()=>{if(discovering||busy||!current())return;discovering=true;discover.disabled=true;restartDiscovery.disabled=true;discoveryStatus.textContent='Searching FACEIT History…';try{const base='/teams/'+encodeURIComponent(team.id)+'/faceit';config=await api(base);if(!current())return;const id=historicalId.value.trim()||config?.faceit_id,game=config?.league?.game||defaultGame;if(!id||!game)throw Error('Link a FACEIT team or enter its historical team ID and select a supported game.');const season=seasonInput.value.trim(),filter=filterInput.value.trim();const key=JSON.stringify([id,game,season,filter]);let data=restart?null:discoveryCache.get(key);if(!data||Date.now()>=data.until){const response=await api(base+'/search?'+new URLSearchParams({kind:'historycompetitions',q:id,game,season,filter,restart:String(restart)}));if(!current())return;data={response,until:Date.now()+300000};if(!response.rate_limited&&!response.truncated&&!response.has_more)discoveryCache.set(key,data);}discovered.replaceChildren();const response=data.response,filterWords=filter.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean),matchesFilter=item=>!filterWords.length||filterWords.every(w=>String(item.name+' '+(item.region||'')).toLowerCase().split(/[^a-z0-9]+/).includes(w)),verified=(Array.isArray(response.items)?response.items:[]).filter(matchesFilter),review=(Array.isArray(response.review)?response.review:[]).filter(matchesFilter);const items=[...verified.map(x=>({...x,verified:true})),...review.map(x=>({...x,verified:false}))];discover.textContent=!season&&response.has_more?'Continue Discovery':season?'Find Past Season':'Find All Past Seasons';restartDiscovery.hidden=!!season;discoveryStatus.textContent=(verified.length?new Set(verified.map(c=>c.season)).size+' Played Season(s) Found Across '+verified.length+' Competition(s). ':'No Participation Verified Yet. ')+(review.length?review.length+' Candidate Stage(s) Available. ':'')+(response.warning?response.warning+' ':response.rate_limited?'FACEIT Rate Limit Reached. ':response.has_more?'Continue Discovery to scan more player history. ':response.truncated?'Search Coverage Is Incomplete. ':'')+(response.coverage||'');if(!items.length)options.open=true;for(const item of items){const n=Number(item.season||String(item.name).match(/\b(?:season\s*|s)(\d+)\b/i)?.[1]||0);if(!n)continue;const row=schEl('div','eh-faceit-result'),copy=schEl('div','eh-faceit-result-copy'),use=schEl('button','eh-btn tiny',item.verified?'Import Results':'Check & Import');use.type='button';copy.append(schEl('strong','',item.name),schEl('p','eh-muted',item.evidence||'Participation not verified'));use.onclick=()=>{if(busy||importing||!current())return;openForm(null);fields.game.value=game;fields.season.value=n;fields.team_name.value=item.team_name||config?.team_name||team.name;const nameParts=String(item.name||'').match(/\b(?:season\s*|s)\d+\s+(NA|EMEA|EU|APAC|OCE|SA)\s+(Open|Intermediate|Advanced|Expert|Master|OWCS)\b/i);fields.region.value=nameParts?nameParts[1].toUpperCase():'';fields.division.value=nameParts?nameParts[2]:'';remoteTeam.value=item.team_id||id;remoteCompetition.value=item.id;competitionSearch.value=item.name;importPanel.open=true;preview.click();};row.append(copy,use);discovered.append(row);}}catch(e){if(current()){discoveryStatus.textContent='Discovery unavailable: '+e.message;options.open=true;}}finally{restart=false;discovering=false;if(current()){discover.disabled=false;restartDiscovery.disabled=false;}}};
 restartDiscovery.onclick=()=>{if(discovering||busy||!current())return;restart=true;discoveryCache.clear();discover.click();};
 for(const input of [seasonInput,filterInput,historicalId])input.oninput=()=>{discover.textContent=seasonInput.value.trim()?'Find Past Season':'Find All Past Seasons';restartDiscovery.hidden=true;};
 function openForm(entry){selectedPreview=null;form.reset();importPanel.open=false;for(const input of [remoteTeam,remoteCompetition,teamSearch,competitionSearch])input.value='';importResults.replaceChildren();importStatus.textContent='';title.textContent=entry?'Edit Past Season':'Add Past Season';for(const [key,input] of Object.entries(fields)){input.value=entry?.[key]??(key==='game'?defaultGame:key==='team_name'?team.name:'');input.readOnly=!!entry&&['game','season','region','division'].includes(key);}form.hidden=false;add.hidden=true;status.textContent='';fields.game.focus();}
 function closeForm(){selectedPreview=null;form.hidden=true;add.hidden=false;form.reset();}
 async function load(){if(!current())return;status.textContent='Loading past seasons…';try{const data=await api(path);if(!current())return;const items=Array.isArray(data.items)?data.items:[];list.replaceChildren();summary.textContent='Past FACEIT Seasons ('+items.length+')';if(!items.length)list.append(schEl('p','eh-muted','No past seasons saved in EsportsHub. Find Past Seasons to search FACEIT.'));for(const entry of items){const row=faceitHistorySummary(entry),buttons=schEl('div','eh-row'),edit=schEl('button','eh-btn tiny','Edit'),remove=schEl('button','eh-btn tiny','Remove');edit.type=remove.type='button';edit.onclick=()=>{if(!busy)openForm(entry);};remove.onclick=()=>{if(!busy&&confirm('Remove this historical season summary? Current league links and match events will remain.'))void change(()=>api(path+'/'+encodeURIComponent(entry.id),'DELETE'));};buttons.append(edit,remove);row.append(buttons);list.append(row);}loaded=true;status.textContent='';}catch(e){if(current())status.textContent='History unavailable: '+e.message;}}
 async function change(fn){if(busy||!current())return;busy=true;for(const b of section.querySelectorAll('button,input,textarea'))b.disabled=true;try{const result=await fn();if(!current())return;closeForm();await load();if(Number.isInteger(result?.imported)){s.scheduleAllEvents=null;overviewReads.clear();status.textContent='Season saved; '+result.imported+' past FACEIT matches synced.'+(result.partial?' Partial scan.':'');}}catch(e){if(current())status.textContent=e.message;}finally{busy=false;if(current())for(const b of section.querySelectorAll('button,input,textarea'))b.disabled=false;}}
 section.addEventListener('toggle',()=>{if(section.open&&!loaded)void load();});add.onclick=()=>openForm(null);cancel.onclick=closeForm;form.onsubmit=e=>{e.preventDefault();const payload={confirmed:confirmed.checked};for(const [key,input] of Object.entries(fields))payload[key]=input.type==='number'?(input.value===''?null:Number(input.value)):input.value.trim();if(importing)return;if((remoteTeam.value.trim()||remoteCompetition.value.trim())&&!selectedPreview){status.textContent='Complete the full FACEIT scan before saving this imported season.';importPanel.open=true;return;}if(selectedPreview){if(payload.game.toLowerCase()!==selectedPreview.game||Number(payload.season)!==selectedPreview.season||remoteTeam.value.trim()!==selectedPreview.remoteTeam||remoteCompetition.value.trim()!==selectedPreview.remoteCompetition){status.textContent='Season changed. Import Results again.';return;}if(selectedPreview.partial){status.textContent='Full scan required before saving.';return;}payload.preview_token=selectedPreview.preview_token;}void change(()=>api(path,'PUT',payload));};
}
const faceitManualSyncPending=new Map();
function faceitSyncSummary(result){return 'FACEIT sync complete: '+(Number.isInteger(result?.matched)?result.matched+' matches found.':'Schedule and results checked.')+(result?.truncated?' Partial competition coverage; additional matches may remain.':'');}
async function syncFaceitMatchesNow(team){
 if(!canSyncTeam(team))throw Error('You do not have permission to sync this team.');
 const id=String(team.id);if(faceitManualSyncPending.has(id))return faceitManualSyncPending.get(id);
 const task=(async()=>{const result=await api('/teams/'+encodeURIComponent(id)+'/faceit/sync','POST',{});await refreshNeccSchedule([id]);notify(faceitSyncSummary(result),!!result?.truncated);return result;})();
 faceitManualSyncPending.set(id,task);try{return await task;}finally{faceitManualSyncPending.delete(id);}
}
function faceitSettings(box,team){
 const path='/teams/'+encodeURIComponent(team.id)+'/faceit',section=schEl('section','eh-necc-settings'),toggle=schEl('button','eh-btn tiny','Link FACEIT Team'),content=schEl('div','');
 toggle.type='button';toggle.hidden=true;section.append(toggle,content);box.append(section);faceitHistorySettings(box,team);
 let config=null,busy=false;
 function draw(){
  toggle.hidden=true;content.replaceChildren();
  const form=document.createElement('form');form.className='eh-faceit-form';const status=schEl('p','eh-muted');status.setAttribute('role','status');
  const label=schEl('label','','Competition type'),kind=document.createElement('select');
  for(const [v,n] of [['league','Regular league season'],['championships','Championship'],['tournaments','Tournament'],['matchroom','Find from match room']]){const o=schEl('option','',n);o.value=v;kind.append(o);}kind.value=config?.competition_type==='league_registration'?'league':config?.competition_type||'league';label.append(kind);
  const gameLabel=schEl('label','','FACEIT Game Filter'),gameFilter=document.createElement('select');
  const games=[['','All games'],['ow2','Overwatch 2'],['cs2','Counter-Strike 2'],['valorant','Valorant'],['rainbow_6','Rainbow Six Siege'],['dota2','Dota 2'],['apex','Apex Legends']];
  for(const [value,name] of games){const option=schEl('option','',name);option.value=value;gameFilter.append(option);}
  const local=String(team.game_name||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  gameFilter.value=config?.league?.game||({overwatch:'ow2',overwatch2:'ow2',ow2:'ow2',counterstrike2:'cs2',cs2:'cs2',valorant:'valorant',rainbowsixsiege:'rainbow_6',dota2:'dota2',apexlegends:'apex'})[local]||'';
  gameLabel.append(gameFilter);form.append(gameLabel);
  const pickers=[];
  function picker(title,initialId,initialName,getKind){
   const panel=schEl('div','eh-item eh-faceit-picker'),heading=schEl('h3','',title),hint=schEl('p','eh-muted','Search by name, then select the matching result.');
   const toolbar=schEl('div','eh-faceit-search'),search=document.createElement('input'),button=schEl('button','eh-btn tiny','Search'),results=schEl('div','eh-faceit-results'),message=schEl('p','eh-muted'),selected=schEl('p','eh-assignment-preview');
   search.type='search';search.placeholder='Search '+title.toLowerCase();search.setAttribute('aria-label','Search '+title.toLowerCase());search.maxLength=100;button.type='button';message.setAttribute('role','status');results.setAttribute('aria-label',title+' search results');
   const manual=document.createElement('details'),summary=schEl('summary','','Enter ID Manually'),idLabel=schEl('label','',title+' ID'),id=document.createElement('input');id.required=true;id.maxLength=100;id.value=initialId||'';id.pattern='[A-Za-z0-9_-]+';idLabel.append(id);manual.append(summary,idLabel);
   let name=initialName||'',request=0,searching=false,found=[];
   const isCompetition=getKind()!=='teams',seasonFilter=document.createElement('select'),seasonLabel=schEl('label','','Season'),regularLabel=schEl('label','eh-inline-check'),regular=document.createElement('input'),discover=schEl('button','eh-btn tiny','Refresh league seasons');
   regular.type='checkbox';regularLabel.append(regular,document.createTextNode(' Regular league only (exclude qualifiers and playoffs)'));discover.type='button';seasonLabel.append(seasonFilter);
   const seasonOf=n=>Number(String(n||'').match(/\b(?:season\s*|s)(\d+)\b/i)?.[1]||0);
   function seasons(){const previous=seasonFilter.value;seasonFilter.replaceChildren();for(const [v,n] of [['','All seasons'],...Array.from(new Set(found.map(x=>seasonOf(x.name)).filter(Boolean))).sort((a,b)=>b-a).map(n=>[String(n),'Season '+n])]){const o=schEl('option','',n);o.value=v;seasonFilter.append(o);}seasonFilter.value=Array.from(seasonFilter.options).some(o=>o.value===previous)?previous:'';}
   function renderFound(){results.replaceChildren();const items=found.filter(x=>(!seasonFilter.value||seasonOf(x.name)===Number(seasonFilter.value))&&(!regular.checked||(!/\b(?:qualifiers?|playoffs?|fast[ -]?track)\b/i.test(x.name)&&/\b(?:league|regular[ -]+season)\b/i.test(x.name))));message.textContent=items.length?items.length+' matching results · newest seasons first':'No matching league results exposed by FACEIT. Clear filters or enter a competition ID manually.';for(const item of items){const row=schEl('div','eh-faceit-result'),copy=schEl('div','eh-faceit-result-copy'),choose=schEl('button','eh-btn tiny','Select');copy.append(schEl('strong','',item.name),schEl('p','eh-muted',[item.game,item.region,item.status,item.organizer].filter(Boolean).join(' · ')||item.id));choose.type='button';choose.onclick=()=>{if(busy||!panel.isConnected)return;id.value=item.id;name=item.name;update();results.replaceChildren();message.textContent='Selection saved to this form.';id.dispatchEvent(new Event('change'));};row.append(copy,choose);results.append(row);}}
   seasonFilter.onchange=regular.onchange=renderFound;discover.onclick=()=>{void lookup();};seasons();
   function update(){selected.hidden=!id.value.trim();selected.textContent=id.value.trim()?'Selected: '+(name||id.value.trim()):'';}
   id.addEventListener('input',()=>{name='';update();});id.addEventListener('invalid',()=>{manual.open=true;for(let node=manual.parentElement;node;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;});
   function reset(){request++;searching=false;found=[];search.value='';configureSearch();seasons();id.value='';name='';results.replaceChildren();message.textContent='';button.disabled=false;search.disabled=false;update();}
   function configureSearch(){const type=getKind();search.maxLength=type==='matchroom'?500:100;search.placeholder=type==='league'?'Season, region, division (e.g. 11 NA Open)':type==='matchroom'?'Paste FACEIT match room URL or ID':'Search '+title.toLowerCase();hint.textContent=type==='league'?'Enter any season number, optionally followed by region and division. Select your actual regular-season championship.':type==='matchroom'?'Paste a match room from your team’s desired season to resolve its championship.':'Search by name, then select the matching result.';discover.hidden=type!=='league';regular.checked=false;regularLabel.hidden=type==='league'||type==='matchroom';}
   async function lookup(){
    if(busy||searching)return;const term=search.value.trim();if(term.length<(getKind()==='league'?1:2)){message.textContent='Enter at least two characters.';return;}
    const token=++request,type=getKind(),scope=profileScope(),game=gameFilter.value;searching=true;button.disabled=true;search.disabled=true;results.replaceChildren();message.textContent='Searching FACEIT…';
    const current=()=>panel.isConnected&&token===request&&scope===profileScope()&&getKind()===type&&gameFilter.value===game;
    try{
     const data=await api(path+'/search?'+new URLSearchParams({kind:type,q:term,game}));
     if(!current())return;
     if(!Array.isArray(data.items))throw Error('Invalid search response.');
     const season=seasonOf;
     const items=data.items.filter(item=>!game||String(item.game||'').toLowerCase()===game);
     if(type!=='teams')items.sort((a,b)=>{const x=season(a.name),y=season(b.name);return y-x||(Number(b.started_at)||0)-(Number(a.started_at)||0)||String(a.name).localeCompare(String(b.name),undefined,{numeric:true});});
     if(isCompetition){found=items;seasons();renderFound();if(data.truncated)message.textContent+=' · Search may be incomplete; refine the league name.';return;}
     message.textContent=items.length?items.length+' results'+(type!=='teams'?' · newest seasons first':'')+(data.truncated||data.items.length>=(data.limit||30)?' · refine your search for more results':'')+'.':'No matching results. Try another name, game filter, or enter the ID manually.';
     for(const item of items){
      const row=schEl('div','eh-faceit-result'),copy=schEl('div','eh-faceit-result-copy'),choose=schEl('button','eh-btn tiny','Select');
      copy.append(schEl('strong','',item.name),schEl('p','eh-muted',[item.game,item.region,item.status,item.organizer].filter(Boolean).join(' · ')||item.id));
      choose.type='button';choose.onclick=()=>{if(busy||!current())return;id.value=item.id;name=item.name;update();results.replaceChildren();message.textContent='Selection saved to this form.';id.dispatchEvent(new Event('change'));};row.append(copy,choose);results.append(row);
     }
    }catch(error){if(current())message.textContent='Search unavailable: '+error.message+' You can enter the ID manually.';}
    finally{if(current()){searching=false;button.disabled=busy;search.disabled=busy;}}
   }
   button.onclick=()=>void lookup();search.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();void lookup();}});
   toolbar.append(search,button);panel.append(heading,selected,toolbar);if(isCompetition){const filters=document.createElement('details');filters.append(schEl('summary','','Search filters'),hint,discover,seasonLabel,regularLabel);panel.append(filters);}panel.append(message,results,manual);form.append(panel);configureSearch();update();pickers.push({reset});return {id,reset,panel,select(item){id.value=item.id;name=item.name;update();results.replaceChildren();message.textContent='Selected from team competitions.';}};
  }
  const teamPicker=picker('FACEIT team',config?.faceit_id,config?.team_name,()=> 'teams'),teamId=teamPicker.id;
  const advanced=document.createElement('details');advanced.className='eh-item eh-faceit-advanced';advanced.append(schEl('summary','','Search for a Different Competition'));form.append(advanced);advanced.append(label);
  const leagueHelp=schEl('p','eh-muted','Select Regular league season and enter a season number (for example 11 NA Open). If the division is not listed, use Find from match room with a FACEIT match from that season. The league overview ID is not a championship ID.');
  const leagueLink=schEl('a','eh-btn tiny','Browse Official Overwatch League Seasons');leagueLink.href='https://www.faceit.com/en/ow/league/FACEIT%20League/88c7f7ec-4cb8-44d3-a5db-6e808639c232/history';leagueLink.target='_blank';leagueLink.rel='noopener noreferrer';
  const leagueHelpBox=schEl('div','eh-item');leagueHelpBox.append(leagueHelp,leagueLink);advanced.append(leagueHelpBox);
  function showLeagueHelp(){leagueHelpBox.hidden=gameFilter.value!=='ow2';}showLeagueHelp();gameFilter.addEventListener('change',showLeagueHelp);
  const competitionPicker=picker('Competition',config?.competition_type==='league_registration'?'':config?.competition_id,'',()=>kind.value),competition=competitionPicker.id;advanced.append(competitionPicker.panel);
  const suggested=schEl('section','eh-item eh-faceit-picker eh-faceit-suggested'),suggestTitle=schEl('h3','','Team Competitions'),suggestHint=schEl('p','eh-muted','Discover competitions connected to the selected FACEIT team. Review a result before saving your link.'),suggestButton=schEl('button','eh-btn tiny','Find Team Competitions'),suggestStatus=schEl('p','eh-muted'),suggestResults=schEl('div','eh-faceit-results');
  suggestButton.type='button';suggestStatus.setAttribute('role','status');suggested.append(suggestTitle,suggestStatus,suggestResults,suggestButton);form.insertBefore(suggested,advanced);
  const registration=document.createElement('details');registration.className='eh-item eh-faceit-advanced';registration.append(schEl('summary','','Already Registered for a League?'));
  const registrationForm=schEl('div','eh-faceit-picker');registrationForm.append(schEl('p','eh-muted','Record an existing FACEIT registration before match IDs become available. This does not register your team on FACEIT.'));
  function regField(label,type,value){const l=schEl('label','',label),i=document.createElement('input');i.type=type;i.value=value||'';l.append(i);registrationForm.append(l);return i;}
  const regSeason=regField('Season','number',config?.league?.season),regRegion=regField('Region','text',config?.league?.region),regDivision=regField('Division','text',config?.league?.division),regStart=regField('Regular season starts','date',config?.league?.start),regEnd=regField('Regular season ends','date',config?.league?.end);
  regSeason.min='1';regSeason.max='9999';regRegion.maxLength=60;regDivision.maxLength=60;
  const preset=schEl('button','eh-btn tiny','Use Overwatch S11 NA Open dates');preset.type='button';preset.onclick=()=>{regSeason.value='11';regRegion.value='NA';regDivision.value='Open';regStart.value='2026-12-14';regEnd.value='2027-02-14';};registrationForm.prepend(preset);
  const confirmLabel=schEl('label','eh-inline-check'),confirmed=document.createElement('input');confirmed.type='checkbox';confirmLabel.append(confirmed,document.createTextNode(' I confirm this team is already registered on FACEIT.'));const register=schEl('button','eh-btn hud-primary','Save Registration');register.type='button';registrationForm.append(confirmLabel,register);registration.append(registrationForm);form.insertBefore(registration,advanced);
  register.onclick=()=>{if(!confirmed.checked||!teamId.value.trim()||!gameFilter.value||!regSeason.value||!regRegion.value.trim()||!regDivision.value.trim()||!regStart.value||!regEnd.value||regStart.value>regEnd.value){status.textContent='Select a team and game, enter valid league details and confirm registration.';return;}void run(async()=>{await api(path,'PUT',{teamId:teamId.value.trim(),competitionId:'pending-league',competitionType:'league_registration',league:{season:Number(regSeason.value),game:gameFilter.value,region:regRegion.value.trim(),division:regDivision.value.trim(),start:regStart.value,end:regEnd.value,confirmed:true}});config=await api(path);draw();});};
  function showNext(){const chosen=!!teamId.value.trim();suggested.hidden=!chosen;advanced.hidden=!chosen;registration.hidden=!chosen||!!(config&&config.competition_type!=='league_registration');preset.hidden=gameFilter.value!=='ow2';save.hidden=!chosen||!competition.value.trim();if(!chosen)advanced.open=false;} 
  let discoverToken=0,discoverTimer;let discoveryBusy=false;
  function invalidateDiscovery(){discoverToken++;clearTimeout(discoverTimer);suggestResults.replaceChildren();suggestStatus.textContent='';suggestButton.disabled=discoveryBusy;}
  async function findTeamCompetitions(){
   if(busy||discoveryBusy)return;const id=teamId.value.trim(),game=gameFilter.value,scope=profileScope();
   if(!id||!game){suggestStatus.textContent='Select a game to discover competitions, or search manually.';advanced.open=true;return;}
   const token=++discoverToken;clearTimeout(discoverTimer);discoveryBusy=true;suggestButton.disabled=true;suggestResults.replaceChildren();suggestStatus.textContent='Finding team competitions…';
   const current=()=>suggested.isConnected&&token===discoverToken&&id===teamId.value.trim()&&game===gameFilter.value&&scope===profileScope();
   try{const data=await api(path+'/search?'+new URLSearchParams({kind:'teamcompetitions',q:id,game}));if(!current())return;
    if(!Array.isArray(data.items))throw Error('Invalid discovery response.');
    suggestStatus.textContent=data.items.length?'Choose a competition to sync.':'No competitions found. Search manually below.';suggestStatus.title=[data.coverage,data.truncated?'Results may be incomplete.':''].filter(Boolean).join(' ');if(!data.items.length){if(!config||config.competition_type==='league_registration')registration.open=true;else advanced.open=true;}
    for(const item of data.items){if(!['championships','tournaments'].includes(item.competition_type))continue;
     const row=schEl('div','eh-faceit-result'),copy=schEl('div','eh-faceit-result-copy'),choose=schEl('button','eh-btn tiny','Use Competition');
     copy.append(schEl('strong','',item.name),schEl('p','eh-muted',[item.current?'Active / upcoming':item.status||'Status unknown',item.region].filter(Boolean).join(' · ')));
     choose.type='button';choose.onclick=()=>{if(busy||!current())return;kind.value=item.competition_type;competitionPicker.reset();competitionPicker.select(item);suggestStatus.textContent='Selected: '+item.name;advanced.open=false;showNext();};row.append(copy,choose);suggestResults.append(row);
    }
   }catch(error){if(current()){suggestStatus.textContent=/rate limit|429/i.test(error.message)?'FACEIT is limiting requests. Use manual competition search or retry discovery later.':'Discovery unavailable: '+error.message;advanced.open=true;}}
   finally{discoveryBusy=false;if(suggested.isConnected)suggestButton.disabled=busy;}
  }
  suggestButton.onclick=()=>void findTeamCompetitions();
  teamId.addEventListener('input',invalidateDiscovery);
  teamId.addEventListener('change',()=>{invalidateDiscovery();competitionPicker.reset();if(teamId.value.trim()&&gameFilter.value){suggestStatus.textContent='Find competitions for this team when ready.';}});
  kind.onchange=()=>competitionPicker.reset();
  gameFilter.onchange=()=>{invalidateDiscovery();teamPicker.reset();competitionPicker.reset();};
  const save=schEl('button','eh-btn hud-primary',config?'Update FACEIT link':'Link FACEIT Team');save.type='submit';form.append(save);teamId.addEventListener('input',()=>{competitionPicker.reset();showNext();});teamId.addEventListener('change',showNext);competition.addEventListener('input',showNext);competition.addEventListener('change',showNext);kind.addEventListener('change',showNext);gameFilter.addEventListener('change',showNext);showNext();content.append(schEl('h3','','FACEIT Settings'),form,status);
  status.textContent=config?(config.league?faceitLeagueStatus(config.league)+' · ':'')+'Linked: '+config.team_name+' · Last synced: '+(config.last_synced?fmt(config.last_synced):'Never')+(config.last_error?' · '+config.last_error:''):'';
  async function run(fn){if(busy)return;busy=true;for(const b of content.querySelectorAll('button,input,select'))b.disabled=true;try{await fn();}catch(e){status.textContent=e.message;}finally{busy=false;for(const b of content.querySelectorAll('button,input,select'))b.disabled=false;}}
  form.onsubmit=e=>{e.preventDefault();void run(async()=>{await api(path,'PUT',{teamId:teamId.value.trim(),competitionId:competition.value.trim(),competitionType:['league','matchroom'].includes(kind.value)?'championships':kind.value,retainLeague:!!config?.league});config=await api(path);draw();});};
  if(config){const sync=schEl('button','eh-btn tiny','Sync FACEIT Matches'),unlink=schEl('button','eh-btn tiny','Unlink FACEIT');sync.type=unlink.type='button';
   sync.classList.add('hud-primary');sync.textContent='Sync FACEIT Matches Now';
   sync.onclick=()=>void run(async()=>{sync.textContent='Syncing FACEIT Matches…';status.textContent='Importing FACEIT schedules and results…';try{const result=await syncFaceitMatchesNow(team);config=await api(path);if(section.isConnected){draw();const updatedStatus=content.querySelector('[role="status"]');if(updatedStatus)updatedStatus.textContent=faceitSyncSummary(result);}}finally{sync.textContent='Sync FACEIT Matches Now';}});
   unlink.onclick=()=>{if(!confirm('Unlink FACEIT? Previously imported events will remain.'))return;void run(async()=>{await api(path,'DELETE');config=null;content.replaceChildren();toggle.hidden=false;});};if(config.competition_type==='league_registration'){content.append(schEl('p','eh-muted','Registration saved. Choose the actual division championship when available to enable match synchronization.'),unlink);}else{const actions=schEl('div','eh-row');actions.append(sync,schEl('small','eh-muted','Import new matches and refresh existing scores and schedules.'));content.prepend(actions);content.append(unlink);}
  }
 }
 toggle.onclick=draw;
 const loading=schEl('p','eh-muted','Loading FACEIT settings…');section.append(loading);
 void api(path).then(data=>{if(!section.isConnected)return;loading.remove();config=data;if(config)draw();else{toggle.hidden=false;}}).catch(error=>{if(section.isConnected)loading.textContent='FACEIT settings unavailable: '+error.message;});
}
let faceitDashboardRequest=0;
function faceitDashboard(team){
 const request=++faceitDashboardRequest;document.getElementById('faceitHistoryDashboard')?.remove();const grid=document.querySelector('.eh-dashboard-grid');if(!grid)return;
 let panel=$('faceitDashboard');if(!team){if(panel){panel.hidden=true;panel.classList.add('hidden');}return;}
 if(!panel){panel=schEl('article','eh-panel eh-overview-card eh-faceit-mini hidden');panel.id='faceitDashboard';panel.hidden=true;const head=schEl('header','eh-row eh-faceit-mini-head');head.append(schEl('h2','','FACEIT'));panel.append(head,schEl('div','eh-faceit-mini-body'));grid.append(panel);}
 const body=panel.querySelector('.eh-faceit-mini-body'),scope=profileScope();panel.hidden=true;panel.classList.add('hidden');body.replaceChildren();
 void api('/teams/'+encodeURIComponent(team.id)+'/faceit').then(async config=>{
  if(request!==faceitDashboardRequest||!panel.isConnected||s.team?.id!==team.id||profileScope()!==scope)return;if(!config){if(!guestOnly()&&!guestTeam(team)){const history=await api('/teams/'+encodeURIComponent(team.id)+'/faceit/history');if(request!==faceitDashboardRequest||s.team?.id!==team.id||profileScope()!==scope)return;if(history?.items?.length){const past=schEl('button','eh-btn tiny','Past Seasons');past.type='button';past.onclick=()=>go('faceithistory');body.append(past);panel.hidden=false;panel.classList.remove('hidden');}}return;}
  const league=config.league||{},profile=config.profile||{},standing=config.rank||null,record=config.record||null;
  const status=league.season?(new Date().toISOString().slice(0,10)<league.start?'Registered':new Date().toISOString().slice(0,10)<=league.end?'Active':'Completed'):'Linked';
  const name=String(profile.competition_name||''),parsed=name.match(/\b(?:s|season\s*)(\d+)\s+(NA|EMEA|EU|APAC|OCE|SA)\s+(Open|Intermediate|Advanced|Expert|Master|OWCS)\b/i);
  const seasonInfo=league.season?league:parsed?{season:Number(parsed[1]),region:parsed[2].toUpperCase(),division:parsed[3]}:{};
  body.append(faceitSeasonSummary({...seasonInfo,...record,label:name||config.team_name,status,rank:standing,rank_checked_at:config.rank_checked_at}));
  if(config.live_match){const m=config.live_match,live=schEl('div','eh-faceit-mini-result');live.append(schEl('small','eh-muted','Current Match · Last Synced Score'),schEl('strong','','vs '+(m.opponent||'Opponent')),schEl('span','',m.team_score!=null&&m.opponent_score!=null?m.team_score+'–'+m.opponent_score:'—'));body.append(live);}
  body.append(faceitRecentResults(config.recent_matches,team));
  if(!record)body.append(schEl('small','eh-muted','Deploy the Updated Worker to View Season Records.'));
  const link=schEl('button','eh-btn tiny','View FACEIT Games');link.type='button';link.onclick=()=>{s.scheduleProvider='faceit';s.scheduleType='match';s.scheduleSearch='';go('schedule');renderSchedule();};if(!guestOnly())body.append(link);if(!guestOnly()&&!guestTeam(team)){const past=schEl('button','eh-btn tiny','Past Seasons');past.type='button';past.onclick=()=>go('faceithistory');body.append(past);}
  if(canSyncTeam(team)&&config.competition_type!=='league_registration'){const sync=schEl('button','eh-btn tiny','Sync FACEIT Matches Now'),message=schEl('small','eh-muted');sync.type='button';message.setAttribute('role','status');sync.onclick=async()=>{sync.disabled=true;sync.textContent='Syncing…';message.textContent='Checking schedules and results…';try{const result=await syncFaceitMatchesNow(team);message.textContent=faceitSyncSummary(result);}catch(error){message.textContent=error.message;notify(error.message,true);}finally{sync.disabled=false;sync.textContent='Sync FACEIT Matches Now';}};body.append(sync,message);}
  panel.hidden=false;panel.classList.remove('hidden');
 }).catch(()=>{if(request===faceitDashboardRequest){panel.hidden=true;panel.classList.add('hidden');}});
}

function renderMatchSyncPage(){
 const box=$('matchSyncContent');if(!box)return;
 const oldTeam=box.querySelector('#syncTeamSelect')?.value||s.syncTeamId;
 const oldProvider=s.syncProvider==='faceit'?'faceit':'necc';
 box.replaceChildren();
 const teams=(s.teams||[]).filter(canSyncTeam);if(!canViewMatchSync())return;
 box.append(schEl('h2','','Match Sync'),schEl('p','eh-muted','Manage competition connections independently for each team.'));
 if(!teams.length){box.append(schEl('p','eh-muted','Create or assign a team before configuring match sync.'));return;}
 const select=document.createElement('select');select.id='syncTeamSelect';
 const label=schEl('label','','Team');label.htmlFor=select.id;
 const current=teams.find(t=>String(t.id)===String(oldTeam))||teams.find(t=>t.id===s.team?.id)||teams[0];
 for(const team of teams){const option=schEl('option','',team.name+' · '+team.game_name);option.value=team.id;select.append(option);}select.value=current.id;
 const tabs=schEl('div','eh-management-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Match sync providers');
 const settings=schEl('div','');settings.id='syncProviderPanel';settings.setAttribute('role','tabpanel');
 const buttons=[];
 for(const [provider,name] of [['necc','NECC'],['faceit','FACEIT']]){
  const button=schEl('button','',name);button.type='button';button.id='sync-provider-'+provider;button.setAttribute('role','tab');button.setAttribute('aria-controls',settings.id);button.dataset.provider=provider;
  button.onclick=()=>{s.syncProvider=provider;draw();};buttons.push(button);tabs.append(button);
 }
 function draw(){
  const provider=s.syncProvider==='faceit'?'faceit':'necc',team=teams.find(t=>String(t.id)===select.value);
  s.syncTeamId=select.value;
  for(const button of buttons){const active=button.dataset.provider===provider;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;}
  settings.setAttribute('aria-labelledby','sync-provider-'+provider);settings.replaceChildren();
  if(!team)return;
  if(provider==='faceit'){
   const subtabs=schEl('div','eh-management-tabs eh-faceit-sync-subtabs'),panel=schEl('div','');subtabs.setAttribute('aria-label','FACEIT settings');
   const active=s.faceitSyncSection==='players'?'players':'settings';
   for(const [key,name] of [['settings','Competition Settings'],['players','Player Linking']]){const button=schEl('button','',name);button.type='button';button.setAttribute('aria-pressed',String(active===key));button.setAttribute('aria-selected',String(active===key));button.onclick=()=>{s.faceitSyncSection=key;draw();};subtabs.append(button);}
   settings.append(subtabs,panel);if(active==='players')renderFaceitPlayerLinks(panel,team);else faceitSettings(panel,team);return;
  }
  renderNeccSettings(settings,team);
  renderNeccSyncAll(settings,teams);
  if(admin())renderNeccUniversity(settings,teams,()=>{if(settings.isConnected&&s.syncProvider!=='faceit')draw();});
 }
 tabs.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const current=buttons.findIndex(b=>b.getAttribute('aria-selected')==='true'),next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(current+1)%buttons.length;buttons[next].click();buttons[next].focus();});
 s.syncProvider=oldProvider;
 box.append(label,select,tabs,settings);select.onchange=draw;attachTeamGameFilter(select,teams);draw();
}

$('dashboardTeamSelect').addEventListener('change',async e=>{const select=e.target;if(s.roleSwitching)return;const old=s.team?.id||'',team=(s.teams||[]).find(t=>t.id===select.value);if(!team)return;select.disabled=true;try{await selectTeam(team);go('dashboard');}catch(error){select.value=old;notify(error.message,true);}finally{select.disabled=!(s.teams||[]).length;}});
document.addEventListener('click',e=>{const button=e.target.closest('[data-dashboard-go]');if(button)go(button.dataset.dashboardGo);});


const pspSettings = document.createElement('section');
pspSettings.className = 'eh-linked-devices';
pspSettings.innerHTML = '<h3>Linked Devices</h3><p class="eh-muted">Link a device to the team selected on your dashboard, manage its sign-in, or export an offline schedule.</p>';
const pspSettingsActions = document.createElement('div');
pspSettingsActions.className = 'eh-device-actions';
pspSettings.append(pspSettingsActions);

// Fetch through the signed-in portal and package a read-only schedule for the PSP.
const pspExportButton = document.createElement('button');
pspExportButton.type = 'button';
pspExportButton.className = 'eh-btn tiny';
pspExportButton.textContent = 'Export PSP schedule';

pspExportButton.addEventListener('click', async () => {
 const team = s.team;
 if (!team) {
  notify('Select a team first.', true);
  return;
 }
 if (!window.confirm('Export this team schedule to an HTML file? Anyone with the file can see event names and times.')) return;
 pspExportButton.disabled = true;
 try {
  const events = await api('/teams/' + encodeURIComponent(team.id) + '/events');
  if (!Array.isArray(events)) throw Error('Invalid event list');
  const html = pspScheduleHtml(team.name, events);
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'schedule.html';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  notify('PSP schedule exported.');
 } catch (error) {
  notify('PSP export failed: ' + error.message, true);
 } finally {
  pspExportButton.disabled = false;
 }
});


const pspConnectButton = document.createElement('button');
pspConnectButton.type = 'button';
pspConnectButton.className = 'eh-btn tiny';
pspConnectButton.classList.add('hud-primary');
pspConnectButton.textContent = 'Link device';

const pspRevokeButton = pspConnectButton.cloneNode();
pspRevokeButton.classList.remove('hud-primary');
pspRevokeButton.textContent = 'Disconnect all devices';


pspConnectButton.onclick = async () => {
 const team = s.team;
 if (!team) return notify('Select a team first.', true);
 const code = window.prompt('Open ' + apiUrl('/psp') + ' on the PSP and enter its pairing code. This lets the PSP view the schedule, roster, news, and any reports your current role can access, and submit your RSVP where permitted, for ' + team.name + ' until you disconnect or the PSP goes eight hours without a successful refresh.');
 if (!code) return;
 if (!/^[a-f0-9]{16}$/i.test(code.trim())) return notify('Enter the 16-character pairing code.', true);
 pspConnectButton.disabled = true;
 try {
  const privateAccess = window.confirm('Also allow this device to read and send direct messages and use private player concerns? Choose Cancel to link it with team features only. Anyone with a cookie-free link can use the access you grant.');
  const allTeams = window.confirm('Allow this device to switch to any team your current role can access? Choose Cancel to keep it limited to the selected team.');
  await api('/psp/approve', 'POST', { code: code.trim(), teamId: team.id, privateAccess, allTeams });
  notify('Device approved. Open the schedule on your device.');
  await loadLinkedDevices();
 } catch (error) {
  notify('PSP pairing failed: ' + error.message, true);
 } finally {
  pspConnectButton.disabled = false;
 }
};

const pspRenewButton = pspConnectButton.cloneNode();
pspRenewButton.classList.remove('hud-primary');
pspRenewButton.textContent = 'Refresh device timers';
pspSettingsActions.append(pspConnectButton, pspRenewButton, pspRevokeButton, pspExportButton);
pspRenewButton.onclick = async () => {
 pspRenewButton.disabled = true;
 try {
  const result = await api('/psp/renew', 'POST', {});
  notify(result.renewed ? 'Active device timers refreshed.' : 'No active linked devices.');
  await loadLinkedDevices();
 } catch (error) {
  notify('PSP timer refresh failed: ' + error.message, true);
 } finally {
  pspRenewButton.disabled = false;
 }
};
pspRevokeButton.onclick = async () => {
 if (!window.confirm('Disconnect all devices linked to your account?')) return;
 pspRevokeButton.disabled = true;
 try {
  await api('/psp/revoke', 'POST', {});
  notify('Linked devices disconnected.');
  await loadLinkedDevices();
 } catch (error) {
  notify('PSP disconnect failed: ' + error.message, true);
 } finally {
  pspRevokeButton.disabled = false;
 }
};


const linkedDeviceList = document.createElement('div');
linkedDeviceList.className = 'eh-device-list';
linkedDeviceList.setAttribute('aria-live', 'polite');
pspSettings.append(linkedDeviceList);

async function loadLinkedDevices() {
 linkedDeviceList.textContent = 'Loading linked devices…';
 try {
  const devices = await api('/psp/devices');
  linkedDeviceList.replaceChildren();
  if (!devices.length) {
   linkedDeviceList.textContent = 'No active linked devices.';
   return;
  }
  const list = document.createElement('ul');
  for (const device of devices) {
   const item = document.createElement('li');
   item.className = 'eh-device-row';
   const label = document.createElement('label');
   label.className = 'eh-device-remember';
   const input = document.createElement('input');
   input.type = 'checkbox';
   input.checked = device.permanent;
   const details = schEl('div', 'eh-device-details');
   const status = device.permanent ? 'Stays signed in' : 'Expires ' + fmt(device.expires);
   details.append(schEl('strong', '', device.team || 'Team'),
     schEl('span', 'eh-muted', 'Device ' + device.id.slice(0, 8) + ' · ' + status));
   input.setAttribute('aria-label', 'Keep ' + (device.team || 'team') + ' device ' + device.id.slice(0, 8) + ' signed in until disconnected');
   label.append(input, 'Keep signed in');
   item.append(details, label);
   input.onchange = async () => {
    input.disabled = true;
    try {
     await api('/psp/devices', 'POST', { id: device.id, permanent: input.checked });
     await loadLinkedDevices();
    } catch (error) {
     input.checked = device.permanent;
     input.disabled = false;
     notify('Could not update linked device: ' + error.message, true);
    }
   };
   list.append(item);
  }
  linkedDeviceList.append(list);
 } catch (error) {
  linkedDeviceList.textContent = 'Could not load linked devices: ' + error.message;
 }
}


function pspScheduleHtml(teamName, events, now = new Date(), live = false) {
 const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
 }[char]));
 const eastern = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric',
  hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
 });
 const upcoming = events
  .filter(event => event && typeof event.starts_at === 'string')
  .map(event => ({ event, time: new Date(event.starts_at) }))
  .filter(({ time }) => time >= now)
  .sort((a, b) => a.time - b.time);
 const rows = upcoming.slice(0, 20).map(({ event, time }) =>
  '<tr><td>' + escapeHtml(String(event.title || 'Untitled event').slice(0, 120)) +
  '</td><td>' + escapeHtml(eastern.format(time)) + '</td></tr>'
 ).join('\n');
 return [
  '<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01 Transitional//EN" "http://www.w3.org/TR/html4/loose.dtd">',
  '<html lang="en"><head><meta http-equiv="Content-Type" content="text/html; charset=utf-8">',
  live ? '<meta http-equiv="refresh" content="15">' : '',
  '<title>EsportsHub PSP Schedule</title>',
  '<style type="text/css">body{background:#10101a;color:#f1edff;font:14px Arial,sans-serif;margin:8px}h1{color:#e4d7ff;font-size:19px}table{width:100%;text-align:left;table-layout:fixed}th,td{padding:5px;border-bottom:1px solid #514172;overflow:hidden}</style>',
  '</head><body><h1>' + escapeHtml(String(teamName || 'Team').slice(0, 100)) + ' / Schedule</h1>',
  '<p>EsportsHub PSP &middot; ' + (live ? 'Last synced ' : 'Exported ') + escapeHtml(eastern.format(now)) + '</p>',
  rows ? '<table cellspacing="0" summary="Upcoming team events"><tr><th scope="col">Event</th><th scope="col">Eastern time</th></tr>' + rows + '</table>' : '<p>No upcoming events.</p>',
  upcoming.length > 20 ? '<p>Showing the next 20 events.</p>' : '',
  '</body></html>'
 ].join('\n');
}

async function loadAllScheduleEvents(){
 if(s.scheduleLoading)return;const request=(s.scheduleRequest||0)+1;s.scheduleRequest=request;s.scheduleLoading=true;s.scheduleErrors=[];renderSchedule();
 const teams=[...(s.teams||[])],events=[],errors=[];let next=0;
 await Promise.all(Array.from({length:Math.min(4,teams.length)},async()=>{while(next<teams.length){const team=teams[next++];try{const rows=await api(`/teams/${encodeURIComponent(team.id)}/events`);if(!Array.isArray(rows))throw Error('Invalid event list');events.push(...rows.map(e=>({...e,_team:team})));}catch(error){errors.push(`${team.name}: ${error.message}`);}}}));
 if(s.scheduleRequest!==request)return;s.scheduleAllEvents=events.filter((event,index,list)=>!event.organization_event_id||list.findIndex(other=>other.organization_event_id===event.organization_event_id)===index);s.scheduleErrors=errors;s.scheduleLoading=false;renderSchedule();
}

function dashboardGreeting(user){return user?.dashboard_display==='username'&&user.username?user.username:user?.name||'member';}
function updateDashboardGreeting(){const el=$('welcome');if(el)el.textContent=dashboardGreeting(s.me?.user);}

function chooseDashboardTeam(teams,currentId,defaultId){return teams.find(t=>t.id===currentId)||teams.find(t=>t.id===defaultId)||teams[0];}
function renderDefaultTeamSettings(){
 const select=$('defaultDashboardTeam');select.replaceChildren();const automatic=document.createElement('option');automatic.value='';automatic.textContent='Automatic (first accessible team)';select.append(automatic);
 for(const team of s.teams||[]){const option=document.createElement('option');option.value=team.id;option.textContent=`${team.name} · ${team.game_name}`;select.append(option);}
 const saved=s.me?.user?.default_team_id;if(saved&&!s.teams.some(t=>t.id===saved)){const option=document.createElement('option');option.value=saved;option.textContent='Saved default (unavailable in this role)';option.disabled=true;select.append(option);}
 select.value=saved||'';attachTeamGameFilter(select,s.teams||[]);renderFollowedTeamSettings();
}

function renderFollowedTeamSettings(){let form=$('followingTeamForm');if(!form){form=document.createElement('form');form.id='followingTeamForm';$('defaultTeamForm').after(form);}form.replaceChildren(schEl('h3','','Followed Teams'),schEl('p','eh-muted','Follow public team updates. Following a team does not add you to its roster.'));const selected=new Set(s.me?.user.followed_team_ids||[]),list=schEl('div','eh-following-options'),gameFilter=teamGameControl(s.teams,'',value=>{for(const row of list.children)row.hidden=!!value&&row.dataset.teamGame!==value;},'Followed teams game filter');if(gameFilter)form.append(gameFilter);for(const team of s.teams){const label=schEl('label','eh-following-choice eh-setting-row'),input=document.createElement('input');input.type='checkbox';input.value=team.id;input.checked=selected.has(team.id);label.dataset.teamGame=teamGameKey(team);label.append(schEl('span','',team.name+' · '+team.game_name),input);list.append(label);}const button=schEl('button','eh-btn','Save Followed Teams'),status=schEl('p','eh-muted');button.type='submit';status.setAttribute('role','status');form.append(list,button,status);form.onsubmit=async event=>{event.preventDefault();const uid=s.me.user.id;button.disabled=true;try{const value=await api('/me/followed-teams','PUT',{teamIds:[...list.querySelectorAll('input:checked')].map(x=>x.value)});if(s.me?.user.id!==uid)return;s.me.user.followed_team_ids=value.teamIds;renderDashboard();status.textContent='Followed teams saved.';}catch(error){status.textContent=error.message;}finally{button.disabled=false;}};}

$('defaultTeamForm').addEventListener('submit',async e=>{
 e.preventDefault();const button=$('saveDefaultTeam'),status=$('defaultTeamStatus'),teamId=$('defaultDashboardTeam').value||null;button.disabled=true;status.textContent='Saving…';
 try{const saved=await api('/me/default-team','PUT',{teamId});s.me.user.default_team_id=saved.default_team_id;status.textContent='Default dashboard team saved.';if(teamId){const team=s.teams.find(t=>t.id===teamId);if(team)await selectTeam(team);}}
 catch(error){status.textContent=error.message;}finally{button.disabled=false;}
});
let loadedCustomization={};
const profileNameFonts={default:{label:'Classic',family:"'Bai Jamjuree',sans-serif",weight:700},block:{label:'Arcade',family:"'EH Arcade',sans-serif",weight:400},future:{label:'Circuit',family:"'EH Circuit',sans-serif",weight:400},script:{label:'Handwritten',family:"'EH Handwritten',cursive",weight:400},gothic:{label:'Gothic',family:"'EH Gothic',serif",weight:400},pixel:{label:'Pixel',family:"'EH Pixel',monospace",weight:400}};
function normalizeProfileNameFont(value){return typeof value==='string'&&Object.hasOwn(profileNameFonts,value)?value:'default';}
function mountProfileFontPicker(){
 const select=$('pfNameFont');if(!select||select.dataset.enhanced)return;select.dataset.enhanced='true';const group=schEl('div','eh-name-font-picker');group.setAttribute('role','radiogroup');group.setAttribute('aria-label','Display Name Font');const buttons=[];
 function choose(key){select.value=key;select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));}
 for(const [key,value]of Object.entries(profileNameFonts)){const button=schEl('button','eh-name-font-choice');button.type='button';button.setAttribute('role','radio');button.setAttribute('aria-label',value.label);button.dataset.nameFont=key;button.style.setProperty('--profile-name-font',value.family);button.style.setProperty('--profile-name-weight',String(value.weight));const sample=schEl('strong','eh-profile-name','Your Name');button.append(schEl('small','',value.label),sample);button.onclick=()=>choose(key);button.onkeydown=event=>{if(!['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home','End'].includes(event.key))return;event.preventDefault();const keys=Object.keys(profileNameFonts),at=keys.indexOf(key),next=event.key==='Home'?0:event.key==='End'?keys.length-1:(at+(['ArrowRight','ArrowDown'].includes(event.key)?1:-1)+keys.length)%keys.length;choose(keys[next]);buttons[next].focus();};buttons.push(button);group.append(button);}
 select.hidden=true;select.after(group);function sync(){const key=normalizeProfileNameFont(select.value),name=$('pfDisplayName').value.trim()||[$('pfFirst').value,$('pfLast').value].filter(Boolean).join(' ')||'Your Name';for(const button of buttons){const checked=button.dataset.nameFont===key;button.setAttribute('aria-checked',String(checked));button.tabIndex=checked?0:-1;button.querySelector('strong').textContent=name;}}$('profileForm').addEventListener('input',sync);$('profileForm').addEventListener('change',sync);select.addEventListener('eh-font-sync',sync);sync();
}
function customizationFields(){return {public_real_name:$('pfPublicRealName').checked,bio_gif:$('pfShowBioGif').checked,connections:readProfileConnections(),display_name:$('pfDisplayName').value.trim(),name_font:normalizeProfileNameFont($('pfNameFont').value),nameplate:['tint','stripe','grid'].includes($('pfNameplate').value)?$('pfNameplate').value:'none',pronouns:$('pfPronouns').value.trim(),bio:$('pfBio').value,status_emoji:$('pfStatusEmoji').value,status_text:$('pfStatusText').value,presence:$('pfPresence').value,primary:$('pfColorPrimary').value,accent:$('pfColorAccent').value,theme:$('pfProfileTheme').value,frame:$('pfAvatarFrame').value,effect:$('pfEffect').value,banner_position:Number($('pfBannerPosition').value),status_expires_at:customStatusExpiration()};}
function customStatusExpiration(){const mode=$('pfStatusExpiry').value;if(mode==='hour')return new Date(Date.now()+3600000).toISOString();if(mode==='day')return new Date(Date.now()+86400000).toISOString();if(loadedCustomization.status_text===$('pfStatusText').value&&loadedCustomization.status_emoji===$('pfStatusEmoji').value)return loadedCustomization.status_expires_at||null;return null;}
function fillCustomization(value){loadedCustomization=value||{};const v=loadedCustomization;$('pfPublicRealName').checked=v.public_real_name===true;$('pfShowBioGif').checked=!!v.bio_gif;$('pfConnections').value=(v.connections||[]).map(x=>x.service+' | '+x.url).join('\n');for(const [id,key,defaultValue] of [['pfDisplayName','display_name',''],['pfNameFont','name_font','default'],['pfNameplate','nameplate','none'],['pfPronouns','pronouns',''],['pfBio','bio',''],['pfStatusEmoji','status_emoji',''],['pfStatusText','status_text',''],['pfPresence','presence','online'],['pfColorPrimary','primary','#501d83'],['pfColorAccent','accent','#b095de'],['pfProfileTheme','theme','auto'],['pfAvatarFrame','frame','none'],['pfEffect','effect','none'],['pfBannerPosition','banner_position',50]])$(id).value=v[key]??defaultValue;$('pfStatusExpiry').value='never';$('pfNameFont').dispatchEvent(new Event('eh-font-sync'));renderProfilePreview();}
function profileGradientPalette(primary,accent,mode){
 const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const luminance=channels=>channels.map(c=>c/255).map(c=>c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4).reduce((sum,c,i)=>sum+c*[0.2126,0.7152,0.0722][i],0);
 const dark=mode!=='light',text=dark?'#ffffff':'#111111',overlay=dark?0:255,textLum=luminance(rgb(text));
 let amount=0;for(;amount<=1;amount+=0.02){const okay=[primary,accent].every(hex=>{const lum=luminance(rgb(hex).map(c=>c*(1-amount)+overlay*amount));return (Math.max(lum,textLum)+0.05)/(Math.min(lum,textLum)+0.05)>=4.5;});if(okay)break;}
 const veilAmount=Number(Math.min(1,amount).toFixed(2)),backgrounds=[primary,accent].map(hex=>rgb(hex).map(c=>c*(1-veilAmount)+overlay*veilAmount));let badge=rgb(accent);
 for(let mix=0;mix<=1.001;mix+=.02){badge=rgb(accent).map((c,i)=>Math.round(c*(1-Math.min(1,mix))+rgb(text)[i]*Math.min(1,mix)));const lum=luminance(badge);if(backgrounds.every(bg=>(Math.max(lum,luminance(bg))+.05)/(Math.min(lum,luminance(bg))+.05)>=4.5))break;}
 return {text,rank:'#'+badge.map(c=>c.toString(16).padStart(2,'0')).join(''),veil:`rgba(${overlay},${overlay},${overlay},${veilAmount.toFixed(2)})`,muted:dark?'#ffffff':'#111111',panel:dark?'rgba(0,0,0,.15)':'rgba(255,255,255,.22)'};
}
function applyProfileStyle(container,avatar,banner,v={}){
 const key=normalizeProfileNameFont(v.name_font),font=profileNameFonts[key];container.dataset.nameFont=key;container.dataset.nameplate=['tint','stripe','grid'].includes(v.nameplate)?v.nameplate:'none';container.style.setProperty('--profile-name-font',font.family);container.style.setProperty('--profile-name-weight',String(font.weight));container.querySelectorAll('#pdName,.eh-mini-body>h3,.eh-preview-body>h3,.hud-editor-identity-copy>strong,#pfDisplayName').forEach(el=>el.classList.add('eh-profile-name'));
 container.style.setProperty('--profile-primary',/^#[0-9a-f]{6}$/i.test(v.primary||'')?v.primary:'#501d83');container.style.setProperty('--profile-accent',/^#[0-9a-f]{6}$/i.test(v.accent||'')?v.accent:'#b095de');if(banner.dataset.themeBanner==='true')banner.style.backgroundImage=`linear-gradient(135deg,${container.style.getPropertyValue('--profile-primary')},${container.style.getPropertyValue('--profile-accent')})`;container.style.setProperty('--pc',container.style.getPropertyValue('--profile-primary'));container.dataset.profileTheme=['light','dark'].includes(v.theme)?v.theme:'auto';const palette=profileGradientPalette(container.style.getPropertyValue('--profile-primary'),container.style.getPropertyValue('--profile-accent'),v.theme==='auto'||!v.theme?(document.documentElement.dataset.theme==='light'?'light':'dark'):v.theme);for(const [key,value] of Object.entries(palette))container.style.setProperty('--profile-'+key,value);container.dataset.profileEffect=['glow','shimmer','aurora','grid','stars','scanline'].includes(v.effect)?v.effect:'none';avatar.dataset.frame=['ring','double','hex','dashed','neon','gradient','diamond','shield','pixel','orbit','sparkle','crown'].includes(v.frame)?v.frame:'none';banner.style.backgroundPosition=`center ${Math.max(0,Math.min(100,Number(v.banner_position)||0))}%`;
}
function renderProfilePreview(){
 const v=customizationFields(),box=$('profileLivePreview'),name=v.display_name||[$('pfFirst').value,$('pfLast').value].filter(Boolean).join(' ')||s.me?.user?.name||'Your profile';
 box.innerHTML=`<div class="eh-preview-banner"></div><div class="eh-preview-body"><div class="eh-preview-avatar">${escapeHtml(name.split(/\s+/).slice(0,2).map(x=>x[0]).join(''))}</div><h3>${escapeHtml(name)}</h3><p class="eh-muted">${$('pfUser').value?'@'+escapeHtml($('pfUser').value):''}${v.pronouns?' · '+escapeHtml(v.pronouns):''}</p><span class="eh-presence-label">${escapeHtml(presenceLabel(v.presence))} (preview)</span><p>${escapeHtml(v.status_emoji)} ${escapeHtml(v.status_text)}</p><div class="eh-rich-notes">${formatNotes(v.bio)}</div></div>`;
 const banner=box.querySelector('.eh-preview-banner'),avatar=box.querySelector('.eh-preview-avatar');applyBanner(banner,bannerValue());const existing=$('pfBannerPreview');if(bannerValue()==='upload'&&existing.style.backgroundImage)banner.style.backgroundImage=existing.style.backgroundImage;applyProfileStyle(box,avatar,banner,v);
 const gifPreview=document.createElement('div');box.querySelector('.eh-preview-body').append(gifPreview);if(v.bio_gif&&s.me?.user?.id)void displayBioGif(gifPreview,s.me.user.id);
 const source=$('pfAvatarPreview').querySelector('img');if(source){const img=source.cloneNode();img.alt='';avatar.replaceChildren(img);}
}
function presenceLabel(value){return ({online:'Online',idle:'Away',dnd:'Do not disturb',invisible:'Offline',offline:'Offline'})[value]||'Online';}
function showCustomization(profile){const v=profile.customization||{};const full=profile.name||'Member';$('pdName').textContent=v.display_name||full;$('pdFullName').textContent=v.display_name&&v.display_name!==full?full:'';$('pdPronouns').textContent=v.pronouns||'';$('pdStatus').textContent=[v.status_emoji,v.status_text].filter(Boolean).join(' ');$('pdPresence').textContent=presenceLabel(profile.presence||'offline');$('pdPresence').dataset.presence=profile.presence||'offline';$('pdBio').innerHTML=formatNotes(v.bio||'');$('pdBioWrap').classList.toggle('hidden',!v.bio&&!v.bio_gif);renderProfileExtras(profile);applyProfileStyle(pd,$('pdAvatar'),$('pdBanner'),v);}
$('profileForm').addEventListener('input',()=>renderProfilePreview());$('profileForm').addEventListener('change',()=>renderProfilePreview());
$('resetProfileStyle').onclick=()=>{s.profileDirty=true;s.profileEditVersion=(s.profileEditVersion||0)+1;updateProfileDraftNotice();for(const [id,value] of [['pfColorPrimary','#501d83'],['pfColorAccent','#b095de'],['pfProfileTheme','auto'],['pfAvatarFrame','none'],['pfEffect','none'],['pfBannerPosition','50']])$(id).value=value;renderProfilePreview();};

function renderAccountMiniProfile(p,uid,request){
 const box=$('accountMiniProfile');if(s.miniProfileRequest!==request||s.me?.user.id!==uid||box._renderedProfile===p&&box._profileRequest===request)return;box._renderedProfile=p;box._profileRequest=request;const v=p.customization||{},name=v.display_name||p.name||'Member';
 box.innerHTML=`<div class="eh-mini-banner"></div><div class="eh-mini-body"><button type="button" class="eh-mini-avatar" aria-label="Open full profile"></button><h3>${escapeHtml(name)}</h3><p class="eh-muted">${p.username?'@'+escapeHtml(p.username):escapeHtml(p.name||'')}${v.pronouns?' · '+escapeHtml(v.pronouns):''}</p><span class="eh-presence-label">${escapeHtml(presenceLabel(p.presence||'offline'))}</span><p>${escapeHtml([v.status_emoji,v.status_text].filter(Boolean).join(' '))}</p>${v.bio?`<div class="eh-mini-bio">${escapeHtml(v.bio.replace(/[#*~>]/g,'').replace(/\s+/g,' ').trim())}</div>`:''}<small class="eh-muted eh-mini-roles">${escapeHtml([...new Set((s.me.roles||[]).map(m=>roleLabel(m.role)))].join(' · '))}</small></div>`;
 const avatar=box.querySelector('.eh-mini-avatar'),banner=box.querySelector('.eh-mini-banner');avatar.onclick=()=>$('accountProfile').click();$('miniStatusLabel').textContent=presenceLabel(p.presence||'offline');$('miniStatus').dataset.presence=p.presence||'offline';avatar.textContent=name.split(/\s+/).slice(0,2).map(x=>x[0]).join('');if(trustedAvatar(p.image_url)){const image=document.createElement('img');image.alt='';image.referrerPolicy='no-referrer';image.src=p.image_url;image.onerror=()=>image.remove();avatar.append(image);}const presenceDot=schEl('span','eh-mini-avatar-presence');presenceDot.setAttribute('aria-hidden','true');presenceDot.dataset.presence=p.presence||'offline';avatar.append(presenceDot);
 
 applyProfileStyle(box,avatar,banner,v);applyProfileStyle($('accountDropup'),avatar,banner,v);$('accountDropup').dataset.presencePreference=v.presence||'online';positionAccountMenu();
 void applyBannerFor(banner,p.banner,uid,()=>s.miniProfileRequest===request&&s.me?.user.id===uid);

}
async function loadAccountMiniProfile(){
 if(!s.me)return;const uid=s.me.user.id,request=(s.miniProfileRequest||0)+1;s.miniProfileRequest=request;const box=$('accountMiniProfile'),cached=cachedProfile(uid);if(cached)renderAccountMiniProfile(cached,uid,request);else if(!box.firstChild)box.textContent='Loading your profile…';
 try{const profile=await api('/profile/'+encodeURIComponent(uid));if(profile!==cached)renderAccountMiniProfile(profile,uid,request);}catch(error){if(s.miniProfileRequest===request&&!cached)box.textContent='Unable to load profile: '+error.message;}
}

let liveOnboarding=null;
function closeLiveOnboarding(){if(!liveOnboarding)return;liveOnboarding.disposed=true;liveOnboarding.frame.remove();liveOnboarding=null;$('onboardingDialog').classList.remove('eh-onboarding-live');}
function onboardingAssignment(roles){const priority=['admin','game_manager','coach','captain','player'];const row=roles.filter(m=>priority.includes(m.role)).sort((a,b)=>priority.indexOf(a.role)-priority.indexOf(b.role))[0];if(!row)return null;return {role:row.role,teamId:row.team_id||null,gameId:row.game_id||null};}
function childAssignment(value,existing=false){if(!value)return null;const team=s.teams.find(t=>String(t.id)===String(value.teamId)),game=s.games.find(g=>String(g.id)===String(value.gameId));return {role:roleLabel(value.role),roleKey:value.role,team:value.teamId||null,teamName:team?.name||value.teamName||'',gameName:team?.game_name||game?.name||value.gameName||'',gameId:team?.game_id||game?.id||value.gameId||null,existing};}
function showProfileOnboarding(){
 $('loginPage').classList.add('hidden');$('dashboardShell').classList.add('hidden');document.title='Set Up Your Profile | EsportsHub';
 const dialog=$('onboardingDialog'),uid=s.me?.user.id,clerkId=window.Clerk?.user?.id;if(!uid||!clerkId)return;
 if(liveOnboarding?.uid===uid&&!liveOnboarding.disposed){if(!dialog.open)dialog.showModal();return;}
 closeLiveOnboarding();dialog.classList.add('eh-onboarding-live');$('onboardingForm').hidden=true;const frame=document.createElement('iframe');frame.title='Set Up Your EsportsHub Profile';frame.src=routes.page('onboarding.html')+'?flow=setup';frame.className='eh-onboarding-frame';liveOnboarding={uid,clerkId,frame,disposed:false,saving:false,assignment:onboardingAssignment(s.me.roles),completed:false};dialog.append(frame);if(!dialog.open)dialog.showModal();
}
$('onboardingDialog').addEventListener('cancel',event=>event.preventDefault());
window.addEventListener('message',async event=>{
 const context=liveOnboarding,data=event.data;if(!context||event.origin!==location.origin||event.source!==context.frame.contentWindow||data?.channel!=='eh-onboarding'||!Number.isSafeInteger(data.id))return;
 const check=()=>{if(context.disposed||liveOnboarding!==context||s.me?.user.id!==context.uid||window.Clerk?.user?.id!==context.clerkId||!activeClerkSession())throw Error('Your account changed. Sign in again to continue setup.');};
 const receiptKey='eh_onboarding_receipt_'+context.uid,readReceipt=()=>{try{return JSON.parse(sessionStorage.getItem(receiptKey)||'null');}catch{return null;}},writeReceipt=value=>{try{sessionStorage.setItem(receiptKey,JSON.stringify(value));}catch{}};
 try{check();let result;
  if(data.action==='init'){
   const profile=await api('/profile/'+encodeURIComponent(context.uid));check();let slots=[];if(context.assignment?.teamId&&['player','captain','coach'].includes(context.assignment.role)){const value=await api('/teams/'+encodeURIComponent(context.assignment.teamId)+'/availability');check();slots=(Array.isArray(value)?value.find(r=>String(r.user_id)===String(context.uid))?.slots:value.slots)||[];}
   result={userId:context.uid,first:window.Clerk.user.firstName||'',last:window.Clerk.user.lastName||'',name:s.me.user.name||'',username:profile.username||'',customization:profile.customization||{},theme:websiteTheme,avatar:window.Clerk.user.hasImage&&trustedAvatar(window.Clerk.user.imageUrl)?window.Clerk.user.imageUrl:'',games:s.games.map(g=>({id:g.id,name:g.name})),mainGame:profile.main_game_id||'',gameAccounts:profile.game_usernames||[],playerRequired:assignedRoles.some(m=>['player','captain'].includes(m.role)),playerSetupRequired:!!s.me.user.player_setup_required,teams:s.teams.map(t=>({id:t.id,name:t.name,game:t.game_name})),followed:s.me.user.followed_team_ids||[],slots,assignment:childAssignment(context.assignment,true)};
  }else if(data.action==='previewInvite'){
   if(context.saving)throw Error('Setup is currently saving.');const value=await api('/invites/preview','POST',{inviteCode:String(data.payload?.code||'').trim()});check();result=childAssignment(value);
  }else if(data.action==='finish'){
   if(context.saving)throw Error('Setup is already saving.');context.saving=true;
   try{result=await window.EsportsHubOnboardingHost.save(data.payload,{userId:context.uid,assignment:context.assignment,check,api,readReceipt,writeReceipt,setTheme:setWebsiteTheme,fingerprint:async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join(''),updateName:values=>window.Clerk.user.update(values),updateAvatar:async value=>{const match=value.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,(.*)$/);if(!match)throw Error('Invalid profile photo.');const raw=atob(match[2]);if(raw.length>4*1024*1024)throw Error('Profile photo must be 4 MB or smaller.');const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));await window.Clerk.user.setProfileImage({file:new File([bytes],'profile.'+match[1].split('/')[1],{type:match[1]})});}});check();context.completed=true;clearProfileReads();}
   finally{context.saving=false;}
  }else if(data.action==='enter'){
   if(!context.completed)throw Error('Finish setup before opening the dashboard.');await refresh();check();try{sessionStorage.removeItem(receiptKey);}catch{}dialogCloseOnboarding();go('dashboard');notify('Your profile is ready. Welcome to EsportsHub!');return;
  }else if(data.action==='signOut'){
   if(context.saving)throw Error('Wait for setup to finish saving before signing out.');await setOfflinePresence();await window.Clerk.signOut({redirectUrl:signInReturnUrl});dialogCloseOnboarding();showGuest();return;
  }else throw Error('Unsupported setup request.');
  check();event.source.postMessage({channel:'eh-onboarding-result',id:data.id,value:result},event.origin);
 }catch(error){if(!context.disposed)event.source.postMessage({channel:'eh-onboarding-result',id:data.id,error:error.message||'Could not save setup. Please retry.'},event.origin);}
});
function dialogCloseOnboarding(){if($('onboardingDialog').open)$('onboardingDialog').close();closeLiveOnboarding();}

function setupSettingsTabs(){
 const page=document.querySelector('[data-panel="settings"]'),profile=$('profileForm').closest('article'),dashboard=$('defaultTeamForm').closest('article'),connection=$('api').closest('article');
 const layout=document.createElement('div');layout.className='eh-settings-layout';const nav=document.createElement('nav');nav.className='eh-settings-nav';nav.setAttribute('aria-label','Settings categories');
 const content=document.createElement('div');content.className='eh-settings-content';
 const account=document.createElement('article');account.className='eh-panel';account.innerHTML='<h2>Account & Security</h2><p class="eh-muted">Manage your email, password, and account security through Clerk.</p><button class="eh-btn" type="button" id="settingsAccountManage">Manage account</button>';
 account.append(pspSettings);
 const appearance=document.createElement('article');appearance.className='eh-panel eh-appearance-settings';appearance.innerHTML='<span class="eh-kicker">MAKE YOURSELF COMFORTABLE</span><h2>Appearance</h2><p class="eh-muted">Choose how EsportsHub looks. Your profile colors and decorations keep their own settings.</p><fieldset class="eh-theme-options"><legend>Website Theme</legend></fieldset><p id="websiteThemeStatus" class="eh-muted" role="status">Saved for this browser. Changes apply immediately.</p>';for(const [value,label,detail]of [['cyber','Cyber','Purple and Cyber Blue'],['charcoal','Black / Dark Grey','Neutral charcoal with subtle silver accents'],['white','White','Clean white surfaces with purple and blue'],['system','System','Cyber at night, White in light mode']]){const option=document.createElement('label');option.className='eh-theme-choice';option.dataset.choice=value;const input=document.createElement('input');input.type='radio';input.name='websiteTheme';input.value=value;input.checked=websiteTheme===value;input.onchange=()=>setWebsiteTheme(value);const swatch=schEl('span','eh-theme-swatch');swatch.setAttribute('aria-hidden','true');swatch.innerHTML='<i></i><b></b><em></em>';option.append(swatch,input,schEl('strong','',label),schEl('small','',detail));appearance.querySelector('fieldset').append(option);}
 const faceitAccounts=schEl('article','eh-panel eh-faceit-personal-settings');const categories=[['account','Account & Security',account],['appearance','Appearance',appearance],['profile','Edit Profile',profile],['faceit','FACEIT Account',faceitAccounts],['dashboard','Dashboard',dashboard],['connection','Connection',connection]];
 for(const [id,label,panel] of categories){panel.dataset.settingsPanel=id;panel.id='settings-panel-'+id;const button=document.createElement('button');button.type='button';button.textContent=label;button.dataset.settingsTab=id;button.setAttribute('aria-controls',panel.id);button.onclick=()=>{setSettingsTab(id);if(id==='account')void loadLinkedDevices();};nav.append(button);content.append(panel);}
 layout.append(nav,content);page.append(layout);$('settingsAccountManage').onclick=()=>window.Clerk?.openUserProfile?.();setSettingsTab('profile');syncConnectionSettingsAccess();
}
function syncConnectionSettingsAccess(){const allowed=Boolean(admin());const tab=document.querySelector('[data-settings-tab=connection]'),panel=document.querySelector('[data-settings-panel=connection]');if(tab)tab.hidden=!allowed;if(panel&&!allowed){const selected=!panel.hidden;panel.hidden=true;if(selected)setSettingsTab('profile');}}
function setSettingsTab(id){if(id==='connection'&&!admin())id='profile';document.querySelectorAll('[data-settings-panel]').forEach(p=>{p.hidden=p.dataset.settingsPanel!==id;});document.querySelectorAll('[data-settings-tab]').forEach(b=>b.setAttribute('aria-current',b.dataset.settingsTab===id?'page':'false'));updateTabTitle('settings');if(id==='faceit'){const root=$('settings-panel-faceit');if(root)renderPersonalFaceitSettings(root);}}
setupSettingsTabs();

$('closeMobileNav').onclick=()=>{setMobileNav(false);$('menuButton').focus();};

function startLivePresence(){
 if(s.presenceTimer)return;s.lastActivity=Date.now();void sendPresenceHeartbeat();s.presenceTimer=setInterval(()=>{void sendPresenceHeartbeat();},60000);
}
function stopLivePresence(){if(s.presenceTimer)clearInterval(s.presenceTimer);s.presenceTimer=null;s.presenceSentAt=0;s.rosterPolledAt=0;}
async function setOfflinePresence(){if(!s.me)return;try{await api('/me/presence','POST',{activity:'offline'});}catch{}stopLivePresence();}
async function sendPresenceHeartbeat(){
 void refreshNotifications().catch(()=>{});
 if(!s.me||!activeClerkSession()||document.visibilityState==='hidden'||s.presenceBusy||Date.now()-(s.presenceSentAt||0)<55000)return;const uid=s.me.user.id;s.presenceBusy=true;s.presenceSentAt=Date.now();
 try{
  await api('/me/presence','POST',{activity:Date.now()-(s.lastActivity||0)>300000?'idle':'active'});
  if(s.me?.user.id!==uid)return;
  if(s.team&&location.hash==='#teams'&&Date.now()-(s.rosterPolledAt||0)>=300000){s.rosterPolledAt=Date.now();const teamId=s.team.id,info=await api(`/teams/${encodeURIComponent(teamId)}`);if(s.me?.user.id===uid&&s.team?.id===teamId){s.teamMembers=(info.members||[]).map(normalizeTeamRole).filter(m=>m.role!=='guest');for(const row of $('members').querySelectorAll('[data-roster-user]')){const member=s.teamMembers.find(m=>(m.user_id||m.id)===row.dataset.rosterUser),badge=row.querySelector('.eh-live-presence');if(member&&badge){badge.textContent=presenceLabel(member.presence);badge.dataset.presence=member.presence;}}}}
  if(pd.open&&pd.dataset.profileUser){const id=pd.dataset.profileUser,live=await api('/profile/'+encodeURIComponent(id)+'/presence');if(pd.open&&pd.dataset.profileUser===id){$('pdPresence').textContent=presenceLabel(live.presence);$('pdPresence').dataset.presence=live.presence;}}
  if($('openSelfProfile').getAttribute('aria-expanded')==='true'){const live={presence:loadedCustomization.presence==='invisible'?'offline':loadedCustomization.presence==='dnd'?'dnd':loadedCustomization.presence==='idle'||Date.now()-(s.lastActivity||0)>300000?'idle':'online'};const badge=$('accountMiniProfile').querySelector('.eh-presence-label');if(badge){badge.textContent=presenceLabel(live.presence);badge.dataset.presence=live.presence;}}
 }catch{/* Presence failures must not interrupt team coordination. */}finally{s.presenceBusy=false;}
}
['pointerdown','keydown'].forEach(type=>document.addEventListener(type,()=>{s.lastActivity=Date.now();},{passive:true}));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){s.lastActivity=Date.now();void sendPresenceHeartbeat();}});

function setProfileInputsDisabled(disabled){$('profileForm').querySelectorAll('input,select,textarea,button').forEach(el=>{el.disabled=disabled;});}
function updateProfileDraftNotice(){const notice=$('profileDraftNotice');notice.hidden=!s.profileDirty;notice.textContent=s.profileSaving?'Saving your changes…':'Unsaved changes — switching sections will keep your edits.';$('discardProfileChanges').disabled=!!s.profileSaving;}
function clearProfileDraft(){s.profileDirty=false;s.profileSaving=false;s.profileOwner=null;s.profileLoadId=(s.profileLoadId||0)+1;for(const id of ['pfAvatar','pfBannerFile'])$(id).value='';setProfileInputsDisabled(false);updateProfileDraftNotice();}
for(const type of ['input','change'])$('profileForm').addEventListener(type,()=>{if(!s.me||s.profileSaving)return;s.profileDirty=true;s.profileEditVersion=(s.profileEditVersion||0)+1;s.profileOwner=s.me.user.id;updateProfileDraftNotice();});
$('discardProfileChanges').onclick=async()=>{if(s.profileSaving)return;if(s.profileDirty&&!window.confirm('Discard your unsaved profile changes?'))return;const loaded=await fillProfile(true);if(loaded){$('pfAvatar').value='';$('pfBannerFile').value='';refreshBannerPreview();renderProfilePreview();}};
window.addEventListener('beforeunload',e=>{if(s.profileDirty){e.preventDefault();e.returnValue='';}});

function updateTabTitle(page){
 if(!s.me){document.title=signedOutTabTitle();return;}
 if($('onboardingDialog')?.open){document.title='Set up your profile | EsportsHub';return;}
 if(pd.open){document.title=($('pdName').textContent||'Player')+' — Profile | EsportsHub';return;}
 const screen=page||(location.hash||'#dashboard').slice(1),labels={dashboard:'Dashboard',teams:'Teams',schedule:'Schedule',availability:'Availability',reports:'Notes',concerns:'Team Concerns',invitations:'Invitations',members:'Members',settings:'Settings',matchsync:'Organization',analysis:'Workshop Analysis',messages:'Messages',faceithistory:'FACEIT Past Seasons'};
 let label=labels[screen]||'Dashboard';if(screen==='reports'||screen==='concerns')label=libraryPageTitle(screen,screen==='reports'?s.noteCategory:s.concernFilter);if(screen==='settings'){const current=document.querySelector('[data-settings-tab][aria-current="page"]');if(current)label=current.textContent+' — Settings';}
 const scoped=['dashboard','teams','schedule','availability','reports'].includes(screen),team=screen==='schedule'&&s.scheduleScope==='all'?'All Teams':s.team?.name;
 document.title=[label,scoped?team:null,'EsportsHub'].filter(Boolean).join(' | ');
}
pd.addEventListener('close',()=>updateTabTitle());

// Attendance is recorded by staff; players receive only their own record.
function appendEventAttendance(card,event){
 const team=event._team||s.team;if(!team||guestTeam(team))return;
 const button=schEl('button','eh-btn tiny',managesTeam(team)?'Track attendance':'My attendance');button.type='button';button.onclick=()=>openEventAttendance(event,team);card.append(button);
}
async function openEventAttendance(event,team){
 const dialog=document.createElement('dialog');dialog.className='eh-dialog eh-panel eh-editor';
 dialog.classList.add('eh-coordination','eh-attendance-dialog');
 dialog.innerHTML='<form><span class="eh-kicker">EVENT RECORD</span><h2>Track Attendance</h2><p class="eh-event-context" data-event></p><div class="eh-attendance-metrics" data-metrics></div><input type="search" data-search placeholder="Find a player" aria-label="Search attendance players"><p class="eh-muted">Present, late, excused, or absent. Unrecorded does not count as absent.</p><div data-attendance></div><p role="status">Loading attendance…</p><button class="eh-btn" type="submit" hidden>Save attendance</button> <button class="eh-btn" type="button" data-close>Close</button></form>';
 dialog.querySelector('[data-event]').textContent=event.title+' · '+fmt(event.starts_at);
 const form=dialog.querySelector('form'),status=form.querySelector('[role=status]'),list=form.querySelector('[data-attendance]'),save=form.querySelector('[type=submit]');
 dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal();
 form.onsubmit=e=>e.preventDefault();
 const path=`/teams/${encodeURIComponent(team.id)}/events/${encodeURIComponent(event.id)}/attendance`;
 try{
  const data=await api(path);if(!dialog.open)return;
  const labels={unrecorded:'Unrecorded',present:'Present',late:'Late',excused:'Excused',absent:'Absent'};
  const starters=schEl('section','eh-attendance-group'),subs=schEl('section','eh-attendance-group');starters.append(schEl('h3','','Player Attendance'));subs.append(schEl('h3','','Substitute Attendance'));list.append(starters,subs);for(const player of data.players){const row=schEl('label','eh-attendance-row');const identity=schEl('span','eh-event-identity');identity.append(coordinationAvatar(player.name),schEl('strong','',player.name));row.append(identity);row.dataset.playerName=player.name.toLowerCase();
   if(data.canManage){const select=document.createElement('select');select.dataset.userId=player.user_id;select.setAttribute('aria-label','Attendance for '+player.name);for(const [value,label] of Object.entries(labels)){const option=document.createElement('option');option.value=value;option.textContent=label;select.append(option);}select.value=player.status;select.className='hud-attendance-source';select.hidden=true;const choices=schEl('div','hud-attendance-choices');choices.setAttribute('role','group');choices.setAttribute('aria-label','Attendance for '+player.name);for(const [value,label]of Object.entries(labels)){const button=schEl('button','eh-btn tiny',label);button.type='button';button.setAttribute('aria-pressed',String(value===select.value));button.onclick=()=>{select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));};choices.append(button);}select.addEventListener('change',()=>choices.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===labels[select.value]))));row.append(select,choices);}
   else row.append(schEl('strong','',labels[player.status]||'Unrecorded'));(player.roster_status==='sub'?subs:starters).append(row);
  }
  if(subs.children.length===1)subs.append(schEl('p','eh-muted','No substitutes assigned for this event.'));const metrics=dialog.querySelector('[data-metrics]');function updateAttendanceMetrics(){const statuses=data.canManage?[...list.querySelectorAll('select')].map(x=>x.value):data.players.map(p=>p.status);metrics.replaceChildren();for(const [label,values] of [['Present',['present','late']],['Absent',['absent']],['Not Recorded',['unrecorded']]]){const metric=schEl('div','');metric.append(schEl('strong','',String(statuses.filter(x=>values.includes(x)).length)),schEl('span','',label));metrics.append(metric);}}updateAttendanceMetrics();list.addEventListener('change',updateAttendanceMetrics);dialog.querySelector('[data-search]').oninput=e=>list.querySelectorAll('.eh-attendance-row').forEach(row=>row.hidden=!row.dataset.playerName.includes(e.target.value.toLowerCase()));
  status.textContent=data.players.length?'':'No player attendance records for this event.';save.hidden=!data.canManage||!data.players.length;
  if(data.canManage&&data.players.length){const all=schEl('button','eh-btn tiny','Mark all present');all.type='button';all.onclick=()=>{list.querySelectorAll('select').forEach(x=>{x.value='present';x.dispatchEvent(new Event('change',{bubbles:true}));});updateAttendanceMetrics();};list.prepend(all);}
  form.onsubmit=async e=>{e.preventDefault();if(!data.canManage||save.disabled)return;save.disabled=true;status.textContent='Saving…';try{await api(path,'PUT',{records:[...list.querySelectorAll('select')].map(x=>({userId:x.dataset.userId,status:x.value}))});status.textContent='Attendance saved.';notify('Attendance saved.');}catch(error){status.textContent=error.message;}finally{save.disabled=false;}};
 }catch(error){status.textContent='Could not load attendance: '+error.message;}
}
// Event RSVPs, per-event lineups, and match preparation.
function appendEventPlan(card,event){
 const team=event._team||s.team;if(!team||guestTeam(team))return;
 const button=schEl('button','eh-btn tiny','RSVP & Match Readiness');button.type='button';button.onclick=()=>openEventPlan(event,team);card.append(button);
}
const rsvpLabels={going:'Going',maybe:'Maybe',unavailable:'Unavailable',unanswered:'No response'};
async function openEventPlan(event,team){
 const dialog=document.createElement('dialog');dialog.className='eh-dialog eh-panel eh-editor eh-coordination eh-readiness-dialog';
 dialog.innerHTML='<div class="eh-row"><h2>RSVP & Readiness</h2><button class="eh-btn tiny" type="button" data-close>Close</button></div><div class="eh-event-context"><h3 data-title></h3><p data-date></p></div><div data-body></div><p role="status">Loading event details…</p>';
 dialog.querySelector('[data-title]').textContent=event.title+' · '+team.name;dialog.querySelector('[data-date]').textContent=fmt(event.starts_at);dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal();
 const status=dialog.querySelector('[role=status]'),box=dialog.querySelector('[data-body]'),path=`/teams/${encodeURIComponent(team.id)}/events/${encodeURIComponent(event.id)}`;
 dialog.addEventListener('close',()=>{overviewReads.delete(profileScope()+'|'+path+'/plan');if(location.hash==='#dashboard'&&s.team?.id===team.id)renderDashboard();});
 try{
  const data=await api(path+'/plan');if(!dialog.open)return;status.textContent='';
  const summary=schEl('section','eh-readiness-summary');box.append(summary);
  function readiness(){
   const starters=data.plan.lineup.filter(x=>x.position==='starter'),subs=data.plan.lineup.filter(x=>x.position==='sub'),named=id=>data.players.find(p=>p.user_id===id)?.name||'Former team member';
   const unanswered=data.players.filter(p=>p.response==='unanswered'),uncertain=starters.filter(x=>data.players.find(p=>p.user_id===x.userId)?.response!=='going');
   summary.replaceChildren(schEl('h3','','Readiness Checklist'));
   for(const [done,text] of [[!!data.plan.confirmed,`Lineup ${data.plan.confirmed?'confirmed':'not confirmed'} · ${starters.length} starter${starters.length===1?'':'s'}, ${subs.length} substitute${subs.length===1?'':'s'}`],[!unanswered.length&&data.players.length>0,`${unanswered.length} missing RSVP response${unanswered.length===1?'':'s'}`],[starters.length>0&&!uncertain.length,starters.length?(uncertain.length?`${uncertain.length} starter${uncertain.length===1?'':'s'} awaiting a Going RSVP`:'All starters RSVP Going'):'Starters not selected'],[!!data.plan.warmup_at,data.plan.warmup_at?'Warmup: '+fmt(data.plan.warmup_at):'Warmup time not set'],[!!data.plan.notes,'Match notes '+(data.plan.notes?'added':'not added')]]){const line=schEl('p',done?'eh-ready':'eh-pending',(done?'✓ ':'○ ')+text);summary.append(line);}
   summary.append(schEl('p','',`${data.players.filter(p=>p.response==='going').length} Going · ${data.players.filter(p=>p.response==='maybe').length} Maybe · ${data.players.filter(p=>p.response==='unavailable').length} Unavailable`));
   summary.append(schEl('p','','Starters: '+(starters.map(x=>named(x.userId)).join(', ')||'Not selected')),schEl('p','','Substitutes: '+(subs.map(x=>named(x.userId)).join(', ')||'Not selected')));
   if(event.necc_match_id&&/^[a-z0-9]{10,40}$/.test(event.necc_match_id)){const a=schEl('a','eh-btn tiny','Open NECC match');a.href='https://necc.v1.leagueos.gg/league/matches/'+event.necc_match_id;a.target='_blank';a.rel='noopener noreferrer';summary.append(a);}
   if(data.plan.notes){const notes=schEl('div','eh-rich-notes');notes.innerHTML=formatNotes(data.plan.notes);summary.append(notes);}
  }
  readiness();
  if(data.canRsvp){const own=data.players.find(p=>p.user_id===s.me?.user.id),form=document.createElement('form');form.className='eh-rsvp-form';form.innerHTML='<h3>Your RSVP</h3><label>Response<select name="response"></select></label><button class="eh-btn tiny" type="submit">Save RSVP</button><p role="status"></p>';const select=form.querySelector('select');for(const [value,text]of Object.entries(rsvpLabels)){const option=document.createElement('option');option.value=value;option.textContent=text;select.append(option);}select.value=own?.response||'unanswered';const choices=schEl('div','eh-rsvp-choices');choices.setAttribute('role','group');choices.setAttribute('aria-label','Your RSVP');function markChoice(){for(const b of choices.children)b.setAttribute('aria-pressed',String(b.dataset.value===select.value));}for(const [value,label] of Object.entries(rsvpLabels)){const choice=schEl('button','',label);choice.type='button';choice.dataset.value=value;choice.onclick=()=>{select.value=value;markChoice();};choices.append(choice);}select.closest('label').classList.add('hidden');select.after(choices);form.querySelector('h3').after(choices);markChoice();form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('[type=submit]'),message=form.querySelector('[role=status]');button.disabled=true;try{await api(path+'/rsvp','PUT',{response:select.value});if(own)own.response=select.value;readiness();for(const el of box.querySelectorAll('[data-rsvp-user]')){const player=data.players.find(p=>p.user_id===el.dataset.rsvpUser);el.textContent=rsvpLabels[player.response];}message.textContent='RSVP saved.';void refreshNotifications(true).catch(()=>{});}catch(error){message.textContent=error.message;}finally{button.disabled=false;}};box.prepend(form);}
  else box.append(schEl('p','eh-muted',Date.parse(event.starts_at)<=Date.now()?'RSVPs are closed for this event.':'RSVPs are available to assigned players and captains.'));
  const form=document.createElement('form');form.innerHTML='<h3>Event Lineup & Responses</h3><p class="eh-muted">This lineup applies only to this event. It does not change the team roster.</p><div data-lineup></div>';const roster=form.querySelector('[data-lineup]');
  for(const player of data.players){const row=schEl('div','eh-event-player'),identity=schEl('div','');identity.className='eh-event-identity';const info=schEl('div','');identity.append(coordinationAvatar(player.name),info);info.append(schEl('strong','',player.name));const response=schEl('small','eh-muted',rsvpLabels[player.response]);response.dataset.rsvpUser=player.user_id;info.append(response);row.append(identity);
   const position=data.plan.lineup.find(x=>x.userId===player.user_id)?.position||'';
   if(data.canManage){const label=schEl('label','', 'Event position');const select=document.createElement('select');select.dataset.lineupUser=player.user_id;for(const [value,text]of [['','Not selected'],['starter','Starter'],['sub','Substitute']]){const option=document.createElement('option');option.value=value;option.textContent=text;select.append(option);}select.value=position;label.append(select);row.append(label);}else row.append(schEl('span','',position==='starter'?'Starter':position==='sub'?'Substitute':'Not selected'));roster.append(row);
  }
  if(!data.players.length)roster.textContent='No players assigned to this team.';
  if(data.canManage){const fields=document.createElement('div');fields.innerHTML='<label class="eh-inline-check"><input type="checkbox" name="confirmed"> Lineup confirmed</label><h3>Warmup Time (Eastern)</h3><div class="eh-grid two"><label>Date<input type="date" name="warmupDate"></label><label>Time<input type="time" name="warmupTime"></label></div><p class="eh-muted">Optional. Set within 24 hours before the event; clear both fields to remove.</p><label>Match notes<textarea name="notes" maxlength="4000" rows="5"></textarea></label><p class="eh-muted">Use blank lines, - bullets, and numbered lists.</p><button class="eh-btn" type="submit">Save event plan</button><p role="status"></p>';form.append(fields);form.elements.confirmed.checked=!!data.plan.confirmed;form.elements.notes.value=data.plan.notes||'';if(data.plan.warmup_at){form.elements.warmupDate.value=easternDay(data.plan.warmup_at);form.elements.warmupTime.value=easternClock(data.plan.warmup_at);}
   form.addEventListener('input',()=>form.dataset.dirty='true');
   form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('[type=submit]'),message=form.querySelector('[role=status]');button.disabled=true;message.textContent='Saving…';try{const date=form.elements.warmupDate.value,time=form.elements.warmupTime.value;if(!!date!==!!time)throw Error('Choose both a warmup date and time, or clear both.');const payload={revision:Number(data.plan.revision),confirmed:form.elements.confirmed.checked,lineup:[...form.querySelectorAll('[data-lineup-user]')].filter(x=>x.value).map(x=>({userId:x.dataset.lineupUser,position:x.value})),warmupAt:date?fromEasternInput(date,time).toISOString():null,notes:form.elements.notes.value};await api(path+'/plan','PUT',payload);Object.assign(data.plan,payload,{confirmed:payload.confirmed?1:0,warmup_at:payload.warmupAt,revision:payload.revision+1});delete form.dataset.dirty;readiness();message.textContent='Event plan saved.';}catch(error){message.textContent=error.message;}finally{button.disabled=false;}};
  }else form.onsubmit=e=>e.preventDefault();box.append(form);
  const attendance=schEl('button','eh-btn tiny',data.canManage?'Track attendance':'My attendance');attendance.type='button';attendance.onclick=()=>openEventAttendance(event,team);box.append(attendance);
  dialog.addEventListener('cancel',e=>{if(form.dataset.dirty&&!window.confirm('Discard unsaved event plan changes?'))e.preventDefault();});dialog.querySelector('[data-close]').onclick=()=>{if(!form.dataset.dirty||window.confirm('Discard unsaved event plan changes?'))dialog.close();};
 }catch(error){status.textContent='Could not load event details: '+error.message;}
}

// Rank continuous weekly availability windows; missing submissions are unknown.
function practiceWindows(players,availability,duration,startHalf,endHalf,dayFilter=-1){
 const schedules=new Map(availability.map(x=>[String(x.user_id),new Set(x.slots||[])])),windows=[];
 for(let day=0;day<7;day++){if(dayFilter>=0&&day!==dayFilter)continue;
  for(let start=startHalf;start+duration<=endHalf;start++){
   const yes=[],no=[],unknown=[];
   for(const player of players){const slots=schedules.get(String(player.user_id||player.id));if(!slots){unknown.push(player);continue;}let available=true;for(let half=0;half<duration;half++)if(!slots.has(day*48+start+half)){available=false;break;}(available?yes:no).push(player);}
   if(yes.length)windows.push({day,start,duration,yes,no,unknown});
  }
 }
 return windows.sort((a,b)=>b.yes.length-a.yes.length||a.unknown.length-b.unknown.length||a.day-b.day||a.start-b.start);
}
function choosePracticeSuggestions(ranked){const chosen=[];for(const slot of ranked){if(chosen.some(x=>x.day===slot.day&&Math.abs(x.start-slot.start)<slot.duration))continue;chosen.push(slot);if(chosen.length===6)break;}return chosen;}
function renderPracticeSuggestions(){
 let panel=$('practiceSuggestions');if(!panel){panel=document.createElement('article');panel.id='practiceSuggestions';panel.className='eh-panel';document.querySelector('[data-panel="availability"]').append(panel);}
 panel.replaceChildren();if(!s.team){panel.textContent='Select a team to find practice times.';return;}
 panel.innerHTML='<h2>Suggested Practice Times</h2><div class="eh-practice-filters"><label>Duration<select data-duration><option value="1">30 minutes</option><option value="2" selected>1 hour</option><option value="3">90 minutes</option><option value="4">2 hours</option><option value="6">3 hours</option></select></label><label>Day<select data-day><option value="-1">Any day</option>'+days.map((d,i)=>'<option value="'+i+'">'+d+'</option>').join('')+'</select></label><label>From<select data-from></select></label><label>Until<select data-until></select></label></div><div data-windows></div>';
 const filters=panel.querySelector('.eh-practice-filters'),options=schEl('details','eh-practice-options');const filterSummary=schEl('summary','','Practice Time Filters');filterSummary.hidden=true;options.append(filterSummary);options.id='practiceTimeFilters';filters.before(options);options.append(filters);const heading=panel.querySelector('h2'),header=schEl('header','eh-practice-heading'),edit=decorateIconAction(schEl('button','eh-practice-filters-toggle'),'Edit Practice Time Filters');edit.type='button';edit.setAttribute('aria-expanded','false');edit.setAttribute('aria-controls',options.id);edit.onclick=()=>{options.open=!options.open;edit.setAttribute('aria-expanded',String(options.open));};heading.before(header);header.append(heading,edit);
 for(const select of [panel.querySelector('[data-from]'),panel.querySelector('[data-until]')])for(let half=0;half<=48;half++){const option=document.createElement('option');option.value=half;option.textContent=half===48?'Midnight (end of day)':availabilityTime(half);select.append(option);}
 panel.querySelector('[data-from]').value='32';panel.querySelector('[data-until]').value='46';
 const players=[...new Map((s.teamMembers||[]).filter(m=>['player','captain'].includes(m.role)).map(m=>[String(m.user_id||m.id),m])).values()];
 function draw(){const list=panel.querySelector('[data-windows]');list.replaceChildren();const duration=Number(panel.querySelector('[data-duration]').value),start=Number(panel.querySelector('[data-from]').value),end=Number(panel.querySelector('[data-until]').value);if(start>=end){list.textContent='Choose an end time after the start time.';return;}const ranked=practiceWindows(players,s.teamAvailability||[],duration,start,end,Number(panel.querySelector('[data-day]').value)),chosen=choosePracticeSuggestions(ranked);
  if(!chosen.length){list.textContent=players.length?'No matching windows. Try a shorter duration or different hours.':'Assign players to this team to find shared practice times.';return;}
  const name=m=>m.display_name||m.name||'Player';
  const more=schEl('details','eh-practice-more');
  more.append(schEl('summary','','More times'));
  for(const [index,slot] of chosen.entries()){
   const item=schEl('section','eh-practice-window'),info=schEl('div','eh-practice-row-info');
   const count=schEl('span','eh-practice-count',slot.yes.length+'/'+players.length+' available');
   info.append(schEl('strong','',days[slot.day]+' · '+availabilityTime(slot.start)+'–'+availabilityTime(slot.start+slot.duration)),count);
   const details=schEl('details','eh-practice-people'),people=schEl('div','eh-practice-availability-detail');
   details.append(schEl('summary','','Players'+(slot.unknown.length?' · '+slot.unknown.length+' not submitted':'')));
   for(const [label,members] of [['Available',slot.yes],['Unavailable',slot.no],['Not submitted',slot.unknown]]){
    const group=schEl('div');
    group.append(schEl('strong','',label+' · '+members.length),schEl('span','',members.map(name).join(', ')||'None'));
    people.append(group);
   }
   details.append(people);item.append(info,details);
   if(canCreateEvents(s.team)){const teamId=s.team.id,button=schEl('button','eh-btn tiny eh-practice-create','Create');button.type='button';button.onclick=()=>{if(s.team?.id!==teamId)return;const now=easternWallDate(new Date()),today=(now.getDay()+6)%7;let delta=(slot.day-today+7)%7;if(delta===0&&slot.start*30<=now.getHours()*60+now.getMinutes())delta=7;const date=new Date(now.getFullYear(),now.getMonth(),now.getDate()+delta),day=schDay(date);const form=$('eventForm');form.elements.type.value='practice';form.elements.title.value='Team practice';form.elements.date.value=day;form.elements.time.value=String(Math.floor(slot.start/2)).padStart(2,'0')+':'+(slot.start%2?'30':'00');form.elements.opponent.value='';form.elements.notes.value='';if(form.elements.durationMinutes)form.elements.durationMinutes.value=String(slot.duration*30);go('schedule');openEventComposer();};item.append(button);}
   if(index===3)list.append(more);
   (index<3?list:more).append(item);
  }
 }
 panel.addEventListener('change',draw);draw();
}

// In-site inbox: polls while the site is open; no browser or Discord permission needed.
function paintConcernUnread(){
 const link=document.querySelector('#sidebar [data-screen="concerns"]');if(!link)return;let badge=link.querySelector('.eh-concern-unread');if(!badge){badge=schEl('span','eh-concern-unread');link.append(badge);}const allowed=s.me?.roles.some(m=>['admin','game_manager'].includes(m.role)),count=allowed?(s.notifications?.concernUnread||[]).length:0;badge.hidden=count===0;badge.textContent=count>99?'99+':String(count);badge.setAttribute('aria-label',count+' unread concerns');link.title=count?'Team Concerns · '+count+' unread':'Team Concerns';
}
async function markVisibleConcern(){
 if(s.currentPage!=='concerns'||!s.me?.roles.some(m=>['admin','game_manager'].includes(m.role)))return;const thread=$('concerns').querySelector('[data-concern-read]');if(!thread||!thread.getClientRects().length)return;const snapshot=JSON.parse(thread.dataset.concernRead),uid=s.me.user.id,key=uid+'|'+snapshot.path+'|'+snapshot.revision+'|'+snapshot.replyCount;if(s.concernReadKey===key)return;s.concernReadKey=key;
 try{const result=await api(snapshot.path+'/read','POST',{revision:snapshot.revision,replyCount:snapshot.replyCount});if(s.me?.user.id!==uid)return;s.notifications??={items:[]};s.notifications.concernUnread=result.unread||[];paintConcernUnread();}catch{if(s.concernReadKey===key)s.concernReadKey=null;}
}
async function refreshNotifications(force=false){
 if(!s.me||document.visibilityState==='hidden')return;if(!force&&Date.now()-(s.notificationsAt||0)<300000)return;
 const key=s.me.user.id+'|'+activeViewRole;s.notificationsAt=Date.now();const request=(s.notificationRequest||0)+1;s.notificationRequest=request;
 try{const data=await api('/me/notifications');if(!s.me||key!==s.me.user.id+'|'+activeViewRole||request!==s.notificationRequest)return;s.notifications=data;paintConcernUnread();const unread=data.items.filter(x=>!x.read).length;const button=$('notificationsButton');const badge=button.querySelector('.eh-notification-badge');if(badge){badge.textContent=unread>99?'99+':String(unread);badge.hidden=unread===0;}button.setAttribute('aria-label','Open notifications, '+unread+' unread');document.dispatchEvent(new Event('eh-notifications-updated'));}
 catch{if(force)throw Error('Notifications could not load. Try again.');}
}
async function openNotifications(){
 const dialog=document.createElement('dialog');dialog.className='eh-dialog eh-panel eh-editor eh-coordination eh-inbox-dialog';dialog.innerHTML='<div class="eh-row"><h2>Notifications</h2><button class="eh-btn tiny" type="button" data-close>Close</button></div><p class="eh-muted">Your event reminders and schedule updates. Alerts appear here while EsportsHub is open.</p><div data-inbox></div><p role="status">Loading…</p>';
 dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal();const status=dialog.querySelector('[role=status]'),box=dialog.querySelector('[data-inbox]');
 try{await refreshNotifications(true);if(!dialog.open||!s.me)return;const data=s.notifications;status.textContent='';
  const preferences=document.createElement('form');preferences.innerHTML='<h3>Notification Preferences</h3><label>Remind me before events<select name="minutes"><option value="0">Off</option><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="60">1 hour</option><option value="120">2 hours</option><option value="1440">1 day</option></select></label><label class="eh-inline-check"><input name="updates" type="checkbox"> Schedule changes</label><button class="eh-btn tiny" type="submit">Save preferences</button><p role="status"></p>';preferences.querySelectorAll('label').forEach(label=>{const toggle=label.querySelector('input[type=checkbox]');label.classList.add(toggle?'eh-setting-row':'eh-setting-field');if(toggle)label.append(toggle);});preferences.elements.minutes.value=String(data.preferences.reminder_minutes);preferences.elements.updates.checked=!!data.preferences.updates;preferences.onsubmit=async e=>{e.preventDefault();const button=preferences.querySelector('button'),message=preferences.querySelector('[role=status]');button.disabled=true;try{await api('/me/notification-preferences','PUT',{reminderMinutes:Number(preferences.elements.minutes.value),updates:preferences.elements.updates.checked});dialog.close();await openNotifications();}catch(error){message.textContent=error.message;}finally{button.disabled=false;}};const preferencesPanel=document.createElement('details');preferencesPanel.className='eh-inbox-preferences eh-setting-section';preferencesPanel.append(schEl('summary','','Notification Preferences'),preferences);box.append(preferencesPanel);
  if(!data.items.length)box.append(schEl('p','eh-muted','You’re all caught up.'));
  const filters=schEl('div','eh-inbox-filters');for(const [value,label] of [['all','All'],['unread','Unread']]){const filter=schEl('button','eh-btn tiny',label);filter.type='button';filter.setAttribute('aria-pressed',String(value==='all'));filter.onclick=()=>{box.querySelectorAll('.eh-notification').forEach(row=>row.hidden=value==='unread'&&!row.classList.contains('eh-unread'));filters.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===filter)));};filters.append(filter);}box.append(filters);const unread=data.items.filter(x=>!x.read);if(unread.length){const all=schEl('button','eh-btn tiny','Mark all as read');all.type='button';all.onclick=async()=>{all.disabled=true;try{await api('/me/notifications/read','POST',{ids:unread.map(x=>x.id)});dialog.close();await openNotifications();}catch(error){status.textContent=error.message;all.disabled=false;}};box.append(all);}
  for(const item of data.items){const row=schEl('section','eh-notification'+(item.read?'':' eh-unread'));row.append(schEl('strong','',item.title),schEl('p','',item.message));if(item.startsAt)row.append(schEl('p','eh-muted',fmt(item.startsAt)));const button=schEl('button','eh-btn tiny',item.eventId?'Open event':item.read?'Read':'Mark as read');button.type='button';button.disabled=!item.eventId&&item.read;button.onclick=async()=>{button.disabled=true;try{await api('/me/notifications/read','POST',{ids:[item.id]});if(item.eventId){const team=s.teams.find(t=>t.id===item.teamId);if(!team)throw Error('Team access changed. Refresh the page.');const events=await api(`/teams/${encodeURIComponent(team.id)}/events`),event=events.find(x=>x.id===item.eventId);if(!event)throw Error('This event is no longer available.');dialog.close();await openEventPlan(event,team);void refreshNotifications();}else{dialog.close();await openNotifications();}}catch(error){status.textContent=error.message;button.disabled=false;}};row.append(button);box.append(row);}
 }catch(error){status.textContent=error.message;}
}
$('notificationsButton').onclick=()=>openNotifications();

async function openAttendanceHistory(team){
 const dialog=document.createElement('dialog');dialog.className='eh-dialog eh-panel eh-editor eh-coordination hud-attendance-history';dialog.innerHTML='<div class="eh-row"><h2>Attendance History</h2><button class="eh-btn tiny" type="button">Close</button></div><p class="eh-muted">Recorded attendance from the last 90 days. Unrecorded events are excluded. Excused absences are listed separately.</p><div data-summary></div><p role="status">Loading…</p>';
 dialog.querySelector('button').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal();const status=dialog.querySelector('[role=status]');
 try{const data=await api(`/teams/${encodeURIComponent(team.id)}/attendance`);if(!dialog.open)return;status.textContent=data.records.length?'':'No attendance has been recorded for past events in this period.';const box=dialog.querySelector('[data-summary]'),players=new Map();for(const record of data.records){const key=record.user_id+'|'+(record.roster_status||'starter');if(!players.has(key))players.set(key,{name:record.name,roster_status:record.roster_status||'starter',present:0,late:0,excused:0,absent:0});const summary=players.get(key);if(['present','late','excused','absent'].includes(record.status))summary[record.status]++;}
 const search=document.createElement('input');search.type='search';search.placeholder='Find a Player or Event';search.setAttribute('aria-label','Search Attendance History');box.before(search);search.oninput=()=>{const query=search.value.trim().toLowerCase();box.querySelectorAll('.eh-item').forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(query));if(query&&box.querySelector('.hud-history-records'))box.querySelector('.hud-history-records').open=true;};const groups={starter:schEl('section','eh-attendance-group'),sub:schEl('section','eh-attendance-group')};groups.starter.append(schEl('h3','','Player Attendance'));groups.sub.append(schEl('h3','','Substitute Attendance'));box.append(groups.starter,groups.sub);for(const summary of players.values()){const row=schEl('section','eh-item');row.append(schEl('strong','',summary.name),schEl('p','',`${summary.present} present · ${summary.late} late · ${summary.excused} excused · ${summary.absent} absent`));groups[summary.roster_status==='sub'?'sub':'starter'].append(row);}
 if(data.records.length){const recorded=document.createElement('details');recorded.className='hud-history-records';recorded.append(schEl('summary','','Recorded Events ('+data.records.length+')'));box.append(recorded);for(const record of data.records){const row=schEl('section','eh-item');row.append(schEl('strong','',record.title),schEl('p','eh-muted',fmt(record.starts_at)),schEl('p','',record.name+' · '+roleLabel(record.status)));recorded.append(row);}}
 }catch(error){status.textContent='Could not load attendance history: '+error.message;}
}

function reportDocumentText(root){
 function walk(node){
  if(node.nodeType===3)return node.textContent||'';if(node.nodeType!==1)return '';
  if(node.dataset?.vodMarkdown)return node.dataset.vodMarkdown+'\n';
  if(node.dataset?.attachmentToken)return node.dataset.attachmentToken+'\n';
  const tag=node.tagName.toLowerCase(),inside=()=>[...node.childNodes].map(walk).join('');
  if(tag==='br')return '\n';if(['b','strong'].includes(tag))return '**'+inside()+'**';if(['i','em'].includes(tag))return '*'+inside()+'*';if(['s','strike','del'].includes(tag))return '~~'+inside()+'~~';
  if(['ul','ol'].includes(tag))return [...node.children].filter(n=>n.tagName==='LI').map((li,i)=>(tag==='ol'?(i+1)+'. ':'- ')+[...li.childNodes].map(walk).join('').trim()).join('\n')+'\n';
  if(/^h[2-4]$/.test(tag))return '#'.repeat(Number(tag[1])-1)+' '+inside().trim()+'\n';
  if(tag==='blockquote')return inside().trim().split('\n').map(x=>'> '+x).join('\n')+'\n';
  if(tag==='div'||tag==='p')return inside()+'\n';return inside();
 }
 return [...root.childNodes].map(walk).join('').replace(/\n{4,}/g,'\n\n\n').trim();
}
function decorateEditorButton(button,label){
 const shapes={"Bold": "<path stroke-linejoin=\"round\" d=\"M6.75 3.744h-.753v8.25h7.125a4.125 4.125 0 0 0 0-8.25H6.75Zm0 0v.38m0 16.122h6.747a4.5 4.5 0 0 0 0-9.001h-7.5v9h.753Zm0 0v-.37m0-15.751h6a3.75 3.75 0 1 1 0 7.5h-6m0-7.5v7.5m0 0v8.25m0-8.25h6.375a4.125 4.125 0 0 1 0 8.25H6.75m.747-15.38h4.875a3.375 3.375 0 0 1 0 6.75H7.497v-6.75Zm0 7.5h5.25a3.75 3.75 0 0 1 0 7.5h-5.25v-7.5Z\"/>", "Italic": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M5.248 20.246H9.05m0 0h3.696m-3.696 0 5.893-16.502m0 0h-3.697m3.697 0h3.803\"/>", "Strikethrough": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M12 12a8.912 8.912 0 0 1-.318-.079c-1.585-.424-2.904-1.247-3.76-2.236-.873-1.009-1.265-2.19-.968-3.301.59-2.2 3.663-3.29 6.863-2.432A8.186 8.186 0 0 1 16.5 5.21M6.42 17.81c.857.99 2.176 1.812 3.761 2.237 3.2.858 6.274-.23 6.863-2.431.233-.868.044-1.779-.465-2.617M3.75 12h16.5\"/>", "Heading": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M2.243 4.493v7.5m0 0v7.502m0-7.501h10.5m0-7.5v7.5m0 0v7.501m4.501-8.627 2.25-1.5v10.126m0 0h-2.25m2.25 0h2.25\"/>", "Subheading": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M21.75 19.5H16.5v-1.609a2.25 2.25 0 0 1 1.244-2.012l2.89-1.445c.651-.326 1.116-.955 1.116-1.683 0-.498-.04-.987-.118-1.463-.135-.825-.835-1.422-1.668-1.489a15.202 15.202 0 0 0-3.464.12M2.243 4.492v7.5m0 0v7.502m0-7.501h10.5m0-7.5v7.5m0 0v7.501\"/>", "Paragraph": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12\"/>", "Bullets": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM3.75 12h.007v.008H3.75V12Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm-.375 5.25h.007v.008H3.75v-.008Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z\"/>", "Numbered list": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M8.242 5.992h12m-12 6.003H20.24m-12 5.999h12M4.117 7.495v-3.75H2.99m1.125 3.75H2.99m1.125 0H5.24m-1.92 2.577a1.125 1.125 0 1 1 1.591 1.59l-1.83 1.83h2.16M2.99 15.745h1.125a1.125 1.125 0 0 1 0 2.25H3.74m0-.002h.375a1.125 1.125 0 0 1 0 2.25H2.99\"/>", "Quote": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 0 1 .865-.501 48.172 48.172 0 0 0 3.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z\"/>", "Undo": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M9 15 3 9m0 0 6-6M3 9h12a6 6 0 0 1 0 12h-3\"/>", "Redo": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m15 15 6-6m0 0-6-6m6 6H9a6 6 0 0 0 0 12h3\"/>", "Map & VOD code": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M9 6.75V15m6-6v8.25m.503 3.498 4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 0 0-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0Z\"/>", "Link / image / video": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M13.19 8.688a4.5 4.5 0 0 1 1.242 7.244l-4.5 4.5a4.5 4.5 0 0 1-6.364-6.364l1.757-1.757m13.35-.622 1.757-1.757a4.5 4.5 0 0 0-6.364-6.364l-4.5 4.5a4.5 4.5 0 0 0 1.242 7.244\"/>"};
 button.title=label;button.setAttribute('aria-label',label);button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="24" height="24" stroke-linecap="round" stroke-linejoin="round">'+shapes[label]+'</svg>';
 if(label==='Map & VOD code'||label==='Link / image / video'){const text=document.createElement('span');text.textContent=label;button.append(text);button.classList.add('eh-editor-insert');}
}
function mountReportEditor(source){
 if(!source||source.dataset.editorMounted)return;source.dataset.editorMounted='true';source.required=false;source.classList.add('eh-report-source');
 const wrapper=document.createElement('div');wrapper.className='eh-word-processor';const toolbar=schEl('div','eh-word-toolbar');toolbar.setAttribute('role','toolbar');toolbar.setAttribute('aria-label','Document formatting');
 const editor=document.createElement('div');editor.className='eh-document eh-rich-notes';editor.contentEditable='true';editor.setAttribute('role','textbox');editor.setAttribute('aria-label',source.name==='details'?'Concern details':'Note Content');editor.setAttribute('aria-multiline','true');editor.dataset.placeholder=source.name==='details'?'Describe what happened, its impact, and the support you need…':'Write your review, observations, and next steps…';editor.innerHTML=source.value?formatNotes(source.value):'';
 const documentLimit=source.maxLength>0?source.maxLength:8000;const count=schEl('div','eh-document-count');count.setAttribute('aria-live','polite');let lastRange=null;
 const remember=()=>{const selection=window.getSelection();if(selection?.rangeCount&&editor.contains(selection.anchorNode))lastRange=selection.getRangeAt(0).cloneRange();};
 const sync=()=>{source.value=reportDocumentText(editor);count.textContent=source.value.length+' / '+documentLimit.toLocaleString()+' characters';count.classList.toggle('eh-document-over-limit',source.value.length>documentLimit);};
 function command(name,value){remember();const range=lastRange?.cloneRange();editor.focus();if(range){const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);}document.execCommand(name,false,value);sync();remember();}
 for(const [label,name,value]of [['Bold','bold',null],['Italic','italic',null],['Strikethrough','strikeThrough',null],['Heading','formatBlock','h2'],['Subheading','formatBlock','h3'],['Paragraph','formatBlock','div'],['Bullets','insertUnorderedList',null],['Numbered list','insertOrderedList',null],['Quote','formatBlock','blockquote'],['Undo','undo',null],['Redo','redo',null]]){const button=schEl('button','',label);button.type='button';decorateEditorButton(button,label);button.onmousedown=e=>e.preventDefault();button.onclick=()=>command(name,value);toolbar.append(button);}
 const vod=schEl('button','','+ Map & VOD code');vod.type='button';decorateEditorButton(vod,'Map & VOD code');vod.onmousedown=e=>e.preventDefault();vod.onclick=()=>{remember();const bookmark=lastRange?.cloneRange();requestVodCode(entries=>{const text=formatVodEntries(entries);if(source.value.length+text.length>documentLimit){notify('These map codes would exceed the notes limit.',true);return false;}editor.focus();const selection=window.getSelection();if(bookmark&&editor.contains(bookmark.startContainer)){selection.removeAllRanges();selection.addRange(bookmark);}else{const range=document.createRange();range.selectNodeContents(editor);range.collapse(false);selection.removeAllRanges();selection.addRange(range);}document.execCommand('insertHTML',false,formatNotes(text.trim()));sync();remember();});};toolbar.append(vod);
 const media=schEl('button','','+ Link / image / video');media.type='button';decorateEditorButton(media,'Link / image / video');media.onclick=()=>requestDocumentMedia(source,token=>{editor.focus();const range=document.createRange();range.selectNodeContents(editor);range.collapse(false);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);document.execCommand('insertHTML',false,formatNotes(token));sync();remember();});toolbar.append(media);
 editor.addEventListener('input',()=>{sync();remember();});for(const type of ['keyup','mouseup','focus'])editor.addEventListener(type,remember);
 for(const type of ['paste','drop'])editor.addEventListener(type,e=>{e.preventDefault();editor.focus();const text=(e.clipboardData||e.dataTransfer)?.getData('text/plain')||'';document.execCommand('insertText',false,text);sync();});
 source.form?.addEventListener('submit',e=>{sync();if(!source.value.trim()||source.value.length>documentLimit){e.preventDefault();e.stopImmediatePropagation();count.textContent=!source.value.trim()?'Write some content first.':'Document exceeds '+documentLimit.toLocaleString()+' characters. Shorten it before saving.';editor.focus();}},true);
 if(source.name==='details'){wrapper.classList.add('eh-chat-rich-composer');editor.classList.add('eh-chat-rich-input');const tools=document.createElement('details');tools.className='eh-chat-format-tools';tools.append(schEl('summary','','Formatting & Attachments'),toolbar,count);wrapper.append(editor,tools);}else wrapper.append(toolbar,editor,count);source.after(wrapper);sync();
}
function resetReportEditor(){const source=$('reportForm').elements.content,editor=source.parentElement.querySelector('.eh-document');if(editor)editor.replaceChildren();source.value='';const count=source.parentElement.querySelector('.eh-document-count');if(count)count.textContent='0 / 8,000 characters';}
function renderReports(){
 const box=$('reports');if(!box)return;const composer=$('reportComposer');box.replaceChildren();const reports=s.teamReports||[],toolbar=schEl('div','eh-reports-toolbar'),search=document.createElement('input');search.type='search';search.placeholder='Search notes, maps, heroes, or authors';search.setAttribute('aria-label','Search Notes');search.value=s.reportQuery||'';
 const category={value:s.noteCategory?noteCategoryKey(s.noteCategory):''},tabs=schEl('div','eh-note-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Notes Categories');for(const [value,title]of [['','All Notes'],...Object.entries(noteCategories)]){const button=schEl('button','',({general:'General',map:'Maps',composition:'Compositions',scouting:'Scouting'})[value]||title);button.type='button';button.dataset.noteCategory=value;button.onclick=()=>{category.value=value;draw();};tabs.append(button);}const categoryRow=schEl('div','eh-note-category-row');categoryRow.append(tabs);if(composer)categoryRow.append(composer);box.append(categoryRow);
 const map=document.createElement('select');map.setAttribute('aria-label','Filter Notes by Map');map.append(new Option('All Maps',''));for(const entry of mapCatalog())map.append(new Option(entry.name,entry.key));map.value=s.noteMap||'';toolbar.append(search,map);box.append(toolbar);
 const total=schEl('p','eh-reports-total'),list=schEl('div','eh-report-library');box.append(total,list);
 function draw(){s.reportQuery=search.value;s.noteCategory=category.value;syncLibraryHeading('reports',category.value);s.noteMap=map.value;for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.dataset.noteCategory===category.value));const query=search.value.toLowerCase(),visible=reports.filter(note=>(!category.value||noteCategoryKey(note.category)===category.value)&&(!map.value||note.map_key===map.value)&&[note.title,note.author,note.content,note.scouting_opponent,noteTactics(note).map?.name,note.composition_name,note.heroes_json].some(value=>String(value||'').toLowerCase().includes(query))).sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));total.textContent=visible.length+' Note'+(visible.length===1?'':'s')+' · Shared With Your Team';list.replaceChildren();
  for(const note of visible){const card=schEl('article','eh-report-card'),head=schEl('div','eh-row'),meta=schEl('div','');meta.append(schEl('span','eh-report-type',noteCategories[noteCategoryKey(note.category)]),schEl('h2','',note.title));head.append(meta);if(s.team&&canEditReport(note,s.team)){const edit=schEl('button','eh-btn tiny','Edit Note');edit.type='button';edit.dataset.editReport=note.id;head.append(edit);}if(note.scouting_opponent)meta.append(schEl('p','eh-muted','Opponent: '+note.scouting_opponent));
  const details=schEl('p','eh-muted',[note.author,note.created_at?fmt(note.created_at):''].filter(Boolean).join(' · ')),content=schEl('div','eh-document eh-rich-notes');content.innerHTML=formatNotes(note.content);card.append(head,details);
  const tactics=noteTactics(note);if(tactics.map||tactics.heroes.some(Boolean)){const panel=schEl('section','eh-note-blueprint');if(tactics.map){const photo=mapPhoto(tactics.map),caption=schEl('div','');caption.append(schEl('small','eh-kicker',mapModeLabels[tactics.map.mode]),schEl('strong','',tactics.map.name));panel.append(photo,caption);}if(tactics.heroes.some(Boolean)){const comp=schEl('div','eh-note-comp-preview');comp.append(schEl('h3','',tactics.name||'Hero Composition'));const heroes=schEl('div','hud-role-chips');for(const hero of tactics.heroes.filter(Boolean))heroes.append(schEl('span','hud-role-chip is-starter',hero));comp.append(heroes);panel.append(comp);}card.append(panel);}card.append(content);list.append(card);
  }if(!visible.length)list.append(schEl('div','sch-empty',reports.length?'No notes match these filters.':'Your team notebook starts here. Add a map strategy, hero composition, scouting note, or VOD review.'));
 }
 search.oninput=draw;map.onchange=draw;draw();$('reportComposer').classList.toggle('hidden',!canWriteReports(s.team));
}
mountReportEditor($('reportForm').elements.content);
mountReportEditor($('concernForm').elements.details);

function renderMemberDirectory(){
 const target=$('memberDirectory');if(!target)return;target.replaceChildren();
 const guestAccount=u=>u.roles.length>0&&u.roles.every(m=>m.role==='guest');let directoryTabs=$('memberAudienceTabs');if(!directoryTabs){directoryTabs=schEl('div','eh-studio-tabs');directoryTabs.id='memberAudienceTabs';directoryTabs.setAttribute('role','tablist');directoryTabs.setAttribute('aria-label','Account groups');target.before(directoryTabs);}directoryTabs.replaceChildren();for(const [value,label]of [['members','Members'],['guests','Guests']]){const count=directory.filter(u=>value==='guests'?guestAccount(u):!guestAccount(u)).length,button=schEl('button','',label+' ('+count+')');button.type='button';button.setAttribute('role','tab');button.setAttribute('aria-selected',String((s.memberAudience||'members')===value));button.onclick=()=>{s.memberAudience=value;s.memberPage=1;renderMemberDirectory();};directoryTabs.append(button);}
 const unassigned=u=>u.roles.some(m=>m.role==='player'&&!m.team_id&&!m.game_id),role=$('memberRoleFilter').value,team=$('memberTeamFilter').value,query=$('memberSearch').value.trim().toLowerCase();s.memberTeamFilter=team;
 const visible=directory.filter(u=>((s.memberAudience||'members')==='guests'?guestAccount(u):!guestAccount(u))&&(!query||[u.name,u.username].some(x=>String(x||'').toLowerCase().includes(query)))&&(!role||u.roles.some(m=>role==='sub'?m.role==='player'&&m.roster_status==='sub':m.role===role))&&(!team||(team==='unassigned'?unassigned(u):u.roles.some(m=>m.team_id===team))));
 const pages=Math.max(1,Math.ceil(visible.length/25));s.memberPage=Math.min(Math.max(s.memberPage||1,1),pages);const start=(s.memberPage-1)*25;
 $('memberStats').replaceChildren();for(const [value,label]of [[directory.filter(u=>!guestAccount(u)).length,'Registered members'],[directory.filter(guestAccount).length,'Guest viewers'],[directory.filter(unassigned).length,'Unassigned players'],[directory.filter(u=>u.roles.length>1).length,'Multiple assignments']]){const metric=schEl('div','eh-panel');metric.append(schEl('strong','',String(value)),schEl('span','',label));$('memberStats').append(metric);}
 $('memberCount').textContent=visible.length?`${start+1}–${Math.min(start+25,visible.length)} of ${visible.length} member${visible.length===1?'':'s'}`:'No matching members';
 for(const user of visible.slice(start,start+25)){const row=schEl('article','eh-admin-member'+($('memberUser').value===user.id?' eh-selected-member':'')),identity=schEl('div','eh-roster-identity');identity.innerHTML=rosterAvatar(user);const text=schEl('div','eh-member-name'),full=schEl('strong','',user.name),username=schEl('span','eh-inline-username',user.username?'@'+user.username:'Username not set');text.append(user.username?username:full,...(user.username?[full]:[]));identity.append(text);row.append(identity);
  const assignments=schEl('div','eh-assignment-badges');for(const membership of user.roles){const group=schEl('div','eh-member-assignment');group.append(createRoleBadge(membership));const scope=membership.team_name||membership.game_name||(membership.role==='player'?'Unassigned':'');if(scope)group.append(schEl('small','eh-muted',scope));assignments.append(group);}if(!user.roles.length)assignments.textContent='No assignments';row.append(assignments);
  const manage=schEl('button','eh-btn tiny',$('memberUser').value===user.id?'Selected':'Manage');manage.type='button';manage.setAttribute('aria-label','Manage '+user.name);manage.onclick=()=>{$('memberUser').value=user.id;chooseMember();$('memberFormStatus').textContent='';if(window.matchMedia('(max-width:1000px)').matches)$('memberEditor').scrollIntoView({behavior:'smooth',block:'start'});$('memberAssignment').focus({preventScroll:true});};row.append(manage);target.append(row);
 }
 if(!visible.length)target.append(schEl('div','sch-empty',directory.length?'No members match these filters.':'No registered members yet.'));
 const pagination=$('memberPagination');pagination.replaceChildren();if(pages>1){for(const [label,delta]of [['Previous',-1],['Next',1]]){const button=schEl('button','eh-btn tiny',label);button.type='button';button.disabled=delta<0?s.memberPage===1:s.memberPage===pages;button.onclick=()=>{s.memberPage+=delta;renderMemberDirectory();};pagination.append(button);}pagination.append(schEl('span','eh-muted',`Page ${s.memberPage} of ${pages}`));}loadRosterAvatars(target);
}
for(const id of ['memberSearch','memberRoleFilter','memberTeamFilter'])$(id).addEventListener(id==='memberSearch'?'input':'change',()=>{s.memberPage=1;renderMemberDirectory();});

// Insert named replay codes into notes without requiring a new storage format.
function vodModePaths(){return {"control": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M3 3v1.5M3 21v-6m0 0 2.77-.693a9 9 0 0 1 6.208.682l.108.054a9 9 0 0 0 6.086.71l3.114-.732a48.524 48.524 0 0 1-.005-10.499l-3.11.732a9 9 0 0 1-6.085-.711l-.108-.054a9 9 0 0 0-6.208-.682L3 4.5M3 15V4.5\"/>", "hybrid": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5\"/>", "escort": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M8.25 18.75a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 0 1-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 0 0-3.213-9.193 2.056 2.056 0 0 0-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 0 0-10.026 0 1.106 1.106 0 0 0-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12\"/>", "push": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M17.25 8.25 21 12m0 0-3.75 3.75M21 12H3\"/>", "flashpoint": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m3.75 13.5 10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75Z\"/>"};}
function vodReplayBlock(lines,index){
 const heading=lines[index]?.match(/^### (.+)$/),mode=lines[index+1]?.match(/^\*\*Mode:\*\* (.+)$/),code=lines[index+2]?.match(/^\*\*VOD Code:\*\* ([A-Za-z0-9_-]{1,64})$/);
 if(!heading||!mode||!code)return null;
 const key=Object.keys(mapModeLabels).find(key=>mapModeLabels[key]===mode[1]);
 if(!key||!mapCatalog().some(map=>map.mode===key&&map.name===heading[1]))return null;
 const markdown=lines.slice(index,index+3).join('\n');
 return '<section class="eh-vod-replay-block" contenteditable="false" data-vod-markdown="'+escapeHtml(markdown)+'"><span class="eh-vod-replay-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">'+vodModePaths()[key]+'</svg></span><span class="eh-vod-replay-info"><small>'+escapeHtml(mode[1])+'</small><strong>'+escapeHtml(heading[1])+'</strong></span><code aria-label="Replay Code">'+escapeHtml(code[1])+'</code></section>';
}
function formatVodEntries(entries){return '\n'+entries.map(entry=>`### ${entry.map}
**Mode:** ${mapModeLabels[entry.mode]||entry.mode}
**VOD Code:** ${entry.code}`).join('\n\n')+'\n';}
function requestVodCode(insert){
 const catalog=mapCatalog(),dialog=schEl('dialog','eh-dialog eh-panel eh-vod-insert');
 dialog.innerHTML='<form><header class="eh-row"><div><span class="eh-kicker">REPLAY LIBRARY</span><h2>Add Map & VOD Codes</h2></div><button type="button" class="eh-btn tiny" data-cancel aria-label="Close Map Codes">Close</button></header><p class="eh-muted">Choose each map’s mode and enter its replay code. Add multiple maps before inserting them into your notes.</p><div data-entries></div><button type="button" class="eh-btn tiny" data-add>Add Another Map</button><p role="status"></p><footer class="eh-row"><button type="submit" class="eh-btn" data-insert>Insert Maps</button><button type="button" class="eh-btn" data-cancel>Cancel</button></footer></form>';
 const rows=dialog.querySelector('[data-entries]'),add=dialog.querySelector('[data-add]'),submit=dialog.querySelector('[data-insert]');
 const sync=()=>{const all=[...rows.children];all.forEach((row,index)=>{row.querySelector('legend').textContent='Map '+(index+1);const remove=row.querySelector('[data-remove]');remove.hidden=all.length===1;remove.setAttribute('aria-label','Remove Map '+(index+1));});add.disabled=all.length>=20;submit.textContent='Insert '+all.length+' Map'+(all.length===1?'':'s');};
 function addRow(){const row=schEl('fieldset','eh-vod-map-entry');row.innerHTML='<legend></legend><div class="eh-vod-code-grid"><label>Game Mode<span class="eh-vod-mode-select"><span data-mode-icon aria-hidden="true"></span><select name="mode" aria-label="Game Mode"></select></span></label><label>Map<select name="map" aria-label="Map" required></select></label><label>Replay Code<input name="code" aria-label="Replay Code" maxlength="64" pattern="[A-Za-z0-9_-]+" required placeholder="ABC123" autocomplete="off"></label><button type="button" class="eh-btn tiny" data-remove>Remove</button></div>';
 const mode=row.querySelector('[name=mode]'),map=row.querySelector('[name=map]');for(const [value,label]of Object.entries(mapModeLabels)){const option=schEl('option','',label);option.value=value;mode.append(option);}const update=()=>{row.querySelector('[data-mode-icon]').innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">'+vodModePaths()[mode.value]+'</svg>';map.replaceChildren();for(const item of catalog.filter(item=>item.mode===mode.value)){const option=schEl('option','',item.name);option.value=item.key;map.append(option);}};mode.onchange=update;row.querySelector('[data-remove]').onclick=()=>{row.remove();sync();};rows.append(row);update();sync();return row;}
 add.onclick=()=>addRow().querySelector('select').focus();dialog.querySelectorAll('[data-cancel]').forEach(button=>button.onclick=()=>dialog.close());dialog.addEventListener('close',()=>dialog.remove());
 dialog.querySelector('form').onsubmit=event=>{event.preventDefault();const entries=[...rows.children].map(row=>({mode:row.querySelector('[name=mode]').value,map:catalog.find(map=>map.key===row.querySelector('[name=map]').value)?.name,code:row.querySelector('[name=code]').value.trim()}));if(entries.some(entry=>!entry.map||!/^[A-Za-z0-9_-]{1,64}$/.test(entry.code))){dialog.querySelector('[role=status]').textContent='Choose a map and enter a valid replay code for every row.';return;}dialog.close();insert(entries);};addRow();document.body.append(dialog);dialog.showModal();
}
function mountVodTextarea(source){
 if(!source||source.dataset.vodMounted)return;source.dataset.vodMounted='true';const button=schEl('button','eh-btn tiny eh-insert-vod','+ Add map & VOD code');button.type='button';button.onclick=()=>{const start=source.selectionStart,end=source.selectionEnd;requestVodCode(entries=>{const text=formatVodEntries(entries);if(source.maxLength>0&&source.value.length-(end-start)+text.length>source.maxLength){notify('These entries would exceed the notes limit.',true);return false;}source.setRangeText(text,start,end,'end');source.dispatchEvent(new Event('input',{bubbles:true}));source.focus();});};source.before(button);
}
mountVodTextarea($('eventForm').elements.notes);

function resetDocumentEditor(source){const editor=source.parentElement.querySelector('.eh-document');if(editor)editor.replaceChildren();source.value='';const count=source.parentElement.querySelector('.eh-document-count');if(count)count.textContent='0 / 8,000 characters';}
function validDocumentUrl(value){if(/^attachment:\/teams\/[^/]+\/media\/(reports|concerns)\/[a-f0-9-]{36}$/.test(value))return true;try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!/[\]|\n]/.test(value);}catch{return false;}}
async function mediaFetch(path,method='GET',file){const token=await window.Clerk?.session?.getToken();if(!token)throw Error('Sign in first');const r=await fetch(apiUrl(path),{method,credentials:'omit',referrerPolicy:'no-referrer',headers:{Authorization:'Bearer '+token,...(activeViewRole?{'X-View-Role':activeViewRole}:{}),...(file?{'Content-Type':file.type}:{})},...(file?{body:file}:{})});if(!r.ok){const e=await r.json().catch(()=>({}));throw Error(e.error||'Attachment request failed');}return r;}
function requestDocumentMedia(source,insert){
 const dialog=document.createElement('dialog');dialog.className='eh-dialog eh-panel eh-editor';dialog.innerHTML='<h2>Attach to Document</h2><form><label>Type<select name="kind"><option value="link">Link</option><option value="image">Image</option><option value="video">Video</option></select></label><label>Label<input name="label" required maxlength="120" placeholder="Match recording, screenshot, or reference"></label><label>HTTPS link<input name="url" type="url" placeholder="https://…"></label><p class="eh-muted">Or upload a PNG, JPG, GIF, or WebP image up to 4 MB, just like a profile banner. Add videos using a hosted link.</p><label>Upload file<input name="file" type="file" accept="image/jpeg,image/png,image/gif,image/webp"></label><div class="eh-row"><button class="eh-btn" type="submit">Attach</button><button class="eh-btn" type="button" data-cancel>Cancel</button></div><p role="status"></p></form>';
 if(source.dataset.publicNews){const input=dialog.querySelector('[name=file]');if(input){input.disabled=true;input.closest('label').hidden=true;}}document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();dialog.showModal();dialog.querySelector('form').onsubmit=async e=>{e.preventDefault();const form=e.target,button=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');button.disabled=true;try{let url=form.elements.url.value.trim(),kind=form.elements.kind.value;const label=form.elements.label.value.trim().replace(/[|\]\n]/g,' '),file=form.elements.file.files[0];if(!label)throw Error('Enter a label');if(file){if(!s.team)throw Error('Select a team first');if(!['image/jpeg','image/png','image/gif','image/webp'].includes(file.type))throw Error('Choose a PNG, JPG, GIF or WebP image. Use a link for videos.');kind='image';if(file.size>4*1024*1024)throw Error('Image must be 4 MB or smaller');const path='/teams/'+encodeURIComponent(s.team.id)+'/media/'+(source.name==='details'?'concerns':'reports')+'/'+crypto.randomUUID();status.textContent='Uploading…';await mediaFetch(path,'PUT',file);url='attachment:'+path;}if(!validDocumentUrl(url)||(!file&&url.startsWith('attachment:')))throw Error('Enter a valid HTTPS link or choose a file');const token='@['+kind+'|'+label+'|'+url+']';const limit=source.maxLength>0?source.maxLength:8000;if(source.value.length+token.length+2>limit)throw Error('Document exceeds '+limit.toLocaleString()+' characters');dialog.close();insert(token);}catch(error){status.textContent=error.message;}finally{button.disabled=false;}};
}
document.addEventListener('click',async e=>{const button=e.target.closest('[data-media-url]');if(!button||button.closest('[contenteditable=true]'))return;const value=button.dataset.mediaUrl,kind=button.dataset.mediaType;if(!validDocumentUrl(value))return;if(!value.startsWith('attachment:')&&(kind==='link'||!new RegExp(kind==='image'?'\\.(png|jpe?g|gif|webp)(\\?|$)':'\\.(mp4|webm|mov)(\\?|$)','i').test(value))){window.open(value,'_blank','noopener,noreferrer');return;}
 const dialog=document.createElement('dialog');dialog.className='eh-dialog eh-panel eh-media-view';const close=schEl('button','eh-btn tiny','Close'),status=schEl('p','eh-muted','Loading attachment…');close.type='button';close.onclick=()=>dialog.close();dialog.append(close,status);document.body.append(dialog);let objectUrl=null;dialog.addEventListener('close',()=>{if(objectUrl)URL.revokeObjectURL(objectUrl);dialog.remove();});dialog.showModal();try{let src=value;if(value.startsWith('attachment:')){const r=await mediaFetch(value.slice(11));objectUrl=URL.createObjectURL(await r.blob());src=objectUrl;}if(!dialog.open)return;const media=document.createElement(kind==='video'?'video':'img');if(kind==='video')media.controls=true;else media.alt=button.textContent;media.referrerPolicy='no-referrer';media.src=src;status.remove();dialog.append(media);}catch(error){status.textContent=error.message;}
});
function libraryPageTitle(page,value){return page==='reports'?(noteCategories[value]||'All Notes'):({open:'Open Concerns',closed:'Closed Concerns',all:'All Concerns'}[value]||'Open Concerns');}
function syncLibraryHeading(page,value){const title=libraryPageTitle(page,value),heading=document.querySelector('[data-panel="'+page+'"]>.eh-heading h1');if(heading)heading.textContent=title;if(s.currentPage===page||(location.hash||'').slice(1)===page){$('breadcrumbCurrent').textContent=title;updateTabTitle(page);}}
function concernPreview(value){return String(value||'').replace(/!?(?:\[([^\]]*)\])\([^)]*\)/g,'$1').replace(/<[^>]*>/g,'').replace(/^[#>*\-]+\s*/gm,'').replace(/[*_`]/g,'').trim();}
function fitConcernWorkspace(){const layout=document.querySelector('#concerns .hud-concern-workspace');if(!layout||s.currentPage!=='concerns')return;const viewport=window.visualViewport;const bottom=viewport?viewport.height+viewport.offsetTop:innerHeight;layout.style.setProperty('--concern-viewport-height',Math.max(0,Math.floor(bottom-layout.getBoundingClientRect().top))+'px');}
window.addEventListener('resize',fitConcernWorkspace);window.visualViewport?.addEventListener('resize',fitConcernWorkspace);window.visualViewport?.addEventListener('scroll',fitConcernWorkspace);document.addEventListener('eh-page-changed',()=>requestAnimationFrame(fitConcernWorkspace));
function renderConcerns(items){
 const box=$('concerns'),launch=$('newConcern'),wasOpen=box.querySelector('.hud-concern-workspace')?.classList.contains('is-thread-open');box.replaceChildren();const tabs=schEl('div','eh-note-tabs'),toolbar=schEl('div','eh-reports-toolbar eh-concern-toolbar'),search=document.createElement('input'),total=schEl('p','eh-reports-total'),layout=schEl('div','hud-concern-workspace'),library=schEl('aside','hud-concern-library eh-panel'),list=schEl('div','eh-concern-list'),detail=schEl('section','hud-concern-detail eh-panel');detail.setAttribute('aria-label','Selected Conversation');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Concern Categories');search.type='search';search.placeholder='Search concerns or authors';search.setAttribute('aria-label','Search Private Concerns');search.value=s.concernQuery||'';let filter=s.concernFilter||'open';
 function choose(concern,showThread=true){if(showThread)layout.classList.add('is-thread-open');s.concernActiveId=concern.id;for(const button of list.querySelectorAll('[data-concern-id]'))button.setAttribute('aria-current',String(button.dataset.concernId===String(concern.id)));void openConcern(concern.id,detail);}
 function draw(){s.concernFilter=filter;s.concernQuery=search.value;syncLibraryHeading('concerns',filter);for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.filter===filter));const query=search.value.trim().toLowerCase(),visible=items.filter(c=>(filter==='all'||(c.status||'open')===filter)&&[c.author,concernPreview(c.details)].join(' ').toLowerCase().includes(query)).sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));total.textContent=visible.length+' Concern'+(visible.length===1?'':'s')+' · Private Conversations';list.replaceChildren();
  for(const c of visible){const button=schEl('button','hud-concern-choice'),preview=concernPreview(c.details),title=preview.split('\n').find(line=>line.trim())||'Team Concern',count=c.replies?.length||0;button.type='button';button.dataset.concernId=c.id;button.append(schEl('span','eh-report-type',(c.status||'open')==='closed'?'Closed':'Open'),schEl('strong','',title.slice(0,100)),schEl('small','eh-muted',[c.author||'Team Member',c.created_at?fmt(c.created_at):'',count+' '+(count===1?'Reply':'Replies')].filter(Boolean).join(' · ')));button.onclick=()=>choose(c);list.append(button);}
  if(!visible.length){list.append(schEl('p','eh-muted',items.length?'No concerns match these filters.':'No concerns yet. Use New Concern to start a private conversation with authorized management.'));detail.replaceChildren(schEl('p','eh-muted','Select a conversation to read and reply.'));}else{const selected=visible.find(c=>String(c.id)===String(s.concernActiveId))||visible[0];choose(selected,false);}

 }
 for(const [value,label]of [['open','Open Concerns'],['closed','Closed Concerns'],['all','All Concerns']]){const button=schEl('button','',label);button.type='button';button.dataset.filter=value;button.onclick=()=>{filter=value;draw();};tabs.append(button);}search.oninput=draw;toolbar.append(search);const libraryHead=schEl('header','hud-concern-library-heading');libraryHead.append(schEl('h2','','Team Concerns'));if(launch)libraryHead.append(launch);const categoryRow=schEl('div','eh-note-category-row');categoryRow.append(tabs);library.append(libraryHead,categoryRow,toolbar,total,list);layout.append(library,detail);box.append(layout);if(wasOpen)layout.classList.add('is-thread-open');draw();if(!list.querySelector('[data-concern-id]'))layout.classList.remove('is-thread-open');requestAnimationFrame(fitConcernWorkspace);
}


function setProfileTab(value){for(const [key,tab,panel] of [['about','pdAboutTab','pdAboutPanel'],['games','pdGamesTab','pdGamesPanel']]){$(tab).setAttribute('aria-selected',String(key===value));$(panel).hidden=key!==value;}$('pdGameStats').hidden=value!=='about';}
$('pdAboutTab').onclick=()=>setProfileTab('about');$('pdGamesTab').onclick=()=>setProfileTab('games');
for(const id of ['pdAboutTab','pdGamesTab'])$(id).addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const games=e.key==='End'||(e.key!=='Home'&&id==='pdAboutTab');setProfileTab(games?'games':'about');$(games?'pdGamesTab':'pdAboutTab').focus();}});
$('pdCopyDiscord').onclick=async()=>{try{await navigator.clipboard.writeText($('pdDiscord').textContent);$('pdCopyDiscord').textContent='Copied';}catch{$('pdCopyDiscord').textContent='Select to copy';}};

function coordinationAvatar(name){return schEl('span','eh-coordination-avatar',String(name||'?').split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase());}

function canViewOrganization(){return admin()||s.me?.roles.some(m=>m.role==='game_manager'&&s.games.some(g=>g.id===m.game_id))||canViewMatchSync();}
$('openInvitations').onclick=()=>{go('invitations');};
const invitationBack=schEl('button','eh-btn tiny','← Back to Members');invitationBack.type='button';invitationBack.onclick=()=>go('members');document.querySelector('[data-panel="invitations"]>.eh-heading').append(invitationBack);

function syncAdminExportAccess(){const allowed=Boolean(admin());document.querySelectorAll('[data-org-tab="export"]').forEach(b=>b.hidden=!allowed);const panel=document.querySelector('[data-org-panel="export"]');if(panel)panel.hidden=!allowed||document.querySelector('[data-org-tab="export"]')?.getAttribute('aria-selected')!=='true';if(!allowed&&document.querySelector('[data-org-tab="export"]')?.getAttribute('aria-selected')==='true')document.querySelector('[data-org-tab="general"]')?.click();}
let adminPdfLibraries;
function loadAdminPdfLibraries(){if(!adminPdfLibraries)adminPdfLibraries=(async()=>{for(const path of ['js/vendor/jspdf.umd.min.js','js/vendor/jspdf.plugin.autotable.min.js','js/vendor/bai-pdf-fonts.js'])await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=routes.page(path);script.onload=resolve;script.onerror=()=>{script.remove();reject(Error('Could not load local PDF renderer. Refresh and try again.'));};document.head.append(script);});})().catch(error=>{adminPdfLibraries=null;throw error;});return adminPdfLibraries;}
function setupAdminExport(){
 const tab=schEl('button','','Data Export');tab.type='button';tab.dataset.orgTab='export';tab.hidden=true;tab.setAttribute('aria-selected','false');document.querySelector('.eh-management-tabs').append(tab);
 const panel=schEl('div','');panel.dataset.orgPanel='export';panel.hidden=true;
 panel.innerHTML=`<div class="eh-admin-export">
 <div class="eh-admin-stats eh-export-summary">
  <div class="eh-panel"><strong data-export-available>—</strong><span>Available sections</span></div>
  <div class="eh-panel"><strong data-export-selected>—</strong><span>Selected sections</span></div>
  <div class="eh-panel"><strong>PDF</strong><span>Export format</span></div>
 </div>
 <div class="eh-member-management-layout eh-export-layout">
  <article class="eh-panel eh-member-library eh-export-library">
   <div class="eh-row"><div><span class="eh-kicker">EXPORT CONTENT</span><h2>Select records</h2></div><button type="button" class="eh-btn tiny" data-export-reload>Refresh</button></div>
   <p class="eh-muted">Choose the sections to include in your organization-wide report.</p>
   <div class="eh-export-toolbar"><label class="eh-export-search-label">Search sections<input type="search" data-export-search placeholder="Search sections" disabled></label><div class="eh-export-selection-actions"><button type="button" class="eh-btn tiny" data-export-all disabled>Select All</button><button type="button" class="eh-btn tiny" data-export-none disabled>Clear Selection</button></div></div>
   <fieldset class="eh-export-datasets"><legend>Sections</legend><p class="eh-muted">Loading available sections…</p></fieldset>
   <p class="eh-muted" data-export-empty hidden>No sections match your search.</p>
  </article>
  <div class="eh-export-sidebar">
   <article class="eh-panel eh-export-config">
    <div class="eh-row"><div><span class="eh-kicker">DOCUMENT SETTINGS</span><h2>Export PDF</h2></div></div>
    <div class="eh-export-options"><label>Paper Size<select data-export-paper><option value="a4">A4</option><option value="letter">US Letter</option></select></label><label>PDF Style<select data-export-style><option value="light">Print Friendly / Theme Accents</option><option value="dark">Dark / Theme Accents</option></select></label><label class="eh-inline-check eh-export-check"><input type="checkbox" data-export-workshop><span>Include current Workshop analysis<small class="eh-muted">This browser only</small></span></label></div>
    <div class="eh-assignment-preview" data-export-review>Load sections to begin.</div>
    <div class="eh-export-actions"><button type="button" class="eh-btn hud-primary" data-export-generate disabled>Export PDF</button><button type="button" class="eh-btn" data-export-cancel hidden>Cancel</button></div>
    <progress data-export-progress aria-label="Sections processed" hidden></progress>
    <p class="eh-muted" data-export-status role="status" aria-live="polite"></p>
   </article>
   <article class="eh-panel eh-export-privacy"><div class="eh-row"><h2>Privacy &amp; scope</h2></div><p class="eh-muted">Selected sections can include private records across all teams. Files are listed by metadata; uploaded media is not embedded. Authentication secrets and invitation codes are excluded.</p><p class="eh-muted">The PDF is generated locally in your browser. It is an administrative report, not a restorable database backup.</p></article>
  </div>
 </div>
 </div>`;
 document.querySelector('[data-panel="matchsync"]').append(panel);
 const field=panel.querySelector('fieldset'),status=panel.querySelector('[data-export-status]'),generate=panel.querySelector('[data-export-generate]'),cancel=panel.querySelector('[data-export-cancel]'),reload=panel.querySelector('[data-export-reload]');
 const search=panel.querySelector('[data-export-search]'),all=panel.querySelector('[data-export-all]'),none=panel.querySelector('[data-export-none]'),progress=panel.querySelector('[data-export-progress]'),workshop=panel.querySelector('[data-export-workshop]');
 let manifest=null,run=0,busy=false,loading=false,manifestScope='';
 const checkScope=scope=>{if(!admin()||profileScope()!==scope)throw Error('Account or active role changed. Export cancelled.');};
 function updateSelection(){
  const ready=!!manifest&&manifestScope===profileScope()&&admin(),total=ready?manifest.datasets.length:0,count=ready?field.querySelectorAll('input:checked').length:0,query=search.value.trim().toLowerCase();let visible=0;
  for(const row of field.querySelectorAll('label')){row.hidden=!row.textContent.toLowerCase().includes(query);if(!row.hidden)visible++;}
  panel.querySelector('[data-export-available]').textContent=ready?String(total):'—';
  panel.querySelector('[data-export-selected]').textContent=ready?String(count):'—';
  panel.querySelector('[data-export-empty]').hidden=!ready||!total||visible>0;
  panel.querySelector('[data-export-review]').textContent=ready?count+' of '+total+' record sections selected'+(workshop.checked?' · Workshop analysis requested':'')+'.':'Load sections to begin.';
  generate.disabled=!ready||busy||loading||!count;search.disabled=!ready||busy||loading;all.disabled=!ready||busy||loading||!total;none.disabled=!ready||busy||loading||!count;
 }
 async function load(){if(!admin()||busy||loading)return;const scope=profileScope(),previous=manifestScope===scope&&manifest?new Set([...field.querySelectorAll('input:checked')].map(i=>i.value)):null;loading=true;manifest=null;reload.disabled=true;field.replaceChildren(schEl('legend','','Sections'),schEl('p','eh-muted','Loading available sections…'));status.textContent='Loading available records…';updateSelection();try{const data=await api('/admin/export');checkScope(scope);if(!Array.isArray(data.datasets))throw Error('The Worker does not support PDF exports yet. Deploy the updated Worker.');manifest=data;manifestScope=scope;field.replaceChildren(schEl('legend','','Sections'));for(const item of data.datasets){const label=schEl('label','eh-inline-check eh-export-check'),input=document.createElement('input');input.type='checkbox';input.value=item.key;input.checked=previous?previous.has(item.key):true;label.append(input,schEl('span','',item.label));field.append(label);}if(!data.datasets.length)field.append(schEl('p','eh-muted','No exportable sections are available.'));status.textContent=data.datasets.length+' sections available.';}catch(error){manifest=null;field.replaceChildren(schEl('legend','','Sections'),schEl('p','eh-muted','Unable to load sections. Select Refresh to retry.'));status.textContent=error.message;}finally{loading=false;reload.disabled=false;updateSelection();}}
 tab.addEventListener('click',()=>{if(admin()&&(!manifest||manifestScope!==profileScope()))void load();});reload.onclick=load;
 field.addEventListener('change',updateSelection);search.oninput=updateSelection;workshop.onchange=updateSelection;
 all.onclick=()=>{field.querySelectorAll('input').forEach(input=>input.checked=true);updateSelection();};none.onclick=()=>{field.querySelectorAll('input').forEach(input=>input.checked=false);updateSelection();};
 cancel.onclick=()=>{run++;status.textContent='Cancelling after the current read…';cancel.disabled=true;};
 generate.onclick=async()=>{if(busy||loading||!admin()||!manifest||manifestScope!==profileScope())return;const selected=[...field.querySelectorAll('input:checked')].map(input=>manifest.datasets.find(d=>d.key===input.value));if(!selected.length){status.textContent='Select at least one section.';return;}const request=++run,scope=profileScope(),payload={generatedAt:new Date().toISOString(),preparedBy:s.me.user.name||s.me.user.email,datasets:[],unavailable:manifest.unavailable,limitations:manifest.limitations};busy=true;progress.hidden=false;progress.max=selected.length;progress.value=0;updateSelection();generate.disabled=true;reload.disabled=true;cancel.hidden=false;cancel.disabled=false;panel.querySelectorAll('fieldset input,.eh-export-options input,.eh-export-options select,[data-export-all],[data-export-none]').forEach(el=>el.disabled=true);
  const current=()=>{checkScope(scope);if(request!==run)throw Error('Export cancelled. No PDF was downloaded.');};
  try{await loadAdminPdfLibraries();current();for(const item of selected){const dataset={...item,rows:[]};let offset=0;do{current();status.textContent='Reading '+item.label+' · '+dataset.rows.length+' records';const page=await api('/admin/export?dataset='+encodeURIComponent(item.key)+'&offset='+offset);current();if(!Array.isArray(page.rows))throw Error('Invalid export response for '+item.label);dataset.rows.push(...page.rows);const next=page.nextOffset;if(next!==null&&(!Number.isSafeInteger(next)||next<=offset))throw Error('Invalid export pagination for '+item.label);offset=next;}while(offset!==null);payload.datasets.push(dataset);progress.value=payload.datasets.length;}
   if(panel.querySelector('[data-export-workshop]').checked){if(workshopAnalysis)payload.datasets.push({key:'current_workshop',label:'Current Workshop Analysis (This Browser)',rows:[workshopAnalysis]});else payload.limitations=[...(payload.limitations||[]),'No Workshop analysis is currently loaded in this browser.'];}
   current();payload.completedAt=new Date().toISOString();status.textContent='Building PDF…';progress.removeAttribute('value');await new Promise(resolve=>requestAnimationFrame(resolve));current();const accent=getComputedStyle(document.documentElement).getPropertyValue('--hud-highlight').trim(),pdf=window.EsportsHubAdminPdf.createReport(payload,{jsPDF:window.jspdf.jsPDF,accent,paper:panel.querySelector('[data-export-paper]').value,dark:panel.querySelector('[data-export-style]').value==='dark'});current();pdf.save('esportshub-admin-'+easternDay(new Date())+'.pdf');status.textContent='PDF downloaded · '+payload.datasets.reduce((sum,d)=>sum+d.rows.length,0)+' records in '+pdf.getNumberOfPages()+' pages.';
  }catch(error){status.textContent=error.message;}finally{busy=false;reload.disabled=false;cancel.hidden=true;progress.hidden=true;panel.querySelectorAll('fieldset input,.eh-export-options input,.eh-export-options select,[data-export-all],[data-export-none]').forEach(el=>el.disabled=false);updateSelection();}
 };
}
setupAdminExport();

for(const button of document.querySelectorAll('[data-org-tab]'))button.onclick=()=>{document.querySelectorAll('[data-org-tab]').forEach(b=>b.setAttribute('aria-selected',String(b===button)));document.querySelectorAll('[data-org-panel]').forEach(p=>p.hidden=p.dataset.orgPanel!==button.dataset.orgTab);if(button.dataset.orgTab==='sync')renderMatchSyncPage();};
function readProfileConnections(strict=false){const lines=$('pfConnections').value.split('\n').filter(x=>x.trim());if(lines.length>8&&strict)throw Error('Use up to eight connections');return lines.slice(0,8).flatMap(line=>{const split=line.indexOf('|');if(split<1){if(strict)throw Error('Connections use Service | HTTPS URL');return [];}const service=line.slice(0,split).trim(),url=line.slice(split+1).trim();if(service.length>32||!validDocumentUrl(url)||url.startsWith('attachment:')){if(strict)throw Error('Use a service name and a valid HTTPS connection URL');return [];}return [{service,url}];});}
let profileGifUrls=new Map();
async function displayBioGif(target,uid){const scope=profileScope(),generation=profileCacheGeneration,key=scope+'|'+uid;target.dataset.gifUser=uid;target.replaceChildren();try{let entry=profileGifUrls.get(key);if(entry?.expires<Date.now()){if(entry.url)URL.revokeObjectURL(entry.url);profileGifUrls.delete(key);entry=null;}if(!entry){entry={pending:null,url:null,expires:Date.now()+600000};entry.pending=mediaFetch('/bio-gif/'+encodeURIComponent(uid)).then(r=>r.blob()).then(blob=>{if(generation!==profileCacheGeneration)throw Error('Profile context changed');entry.url=URL.createObjectURL(blob);return entry.url;});profileGifUrls.set(key,entry);while(profileGifUrls.size>20){const oldest=profileGifUrls.keys().next().value,old=profileGifUrls.get(oldest);if(old.url)URL.revokeObjectURL(old.url);profileGifUrls.delete(oldest);}}const src=entry.url||await entry.pending;if(scope!==profileScope()||!target.isConnected||target.dataset.gifUser!==uid)return;const image=document.createElement('img');image.src=src;image.alt='Profile About Me GIF';image.className='eh-bio-gif';target.append(image);}catch{if(scope===profileScope()&&target.dataset.gifUser===uid)target.textContent='Profile GIF is unavailable.';profileGifUrls.delete(key);}}
function renderProfileExtras(profile){void loadProfileGameStats(profile.user_id);const box=$('pdConnections');box.replaceChildren();const connections=profile.customization?.connections||[];box.hidden=!connections.length;for(const connection of connections){if(!validDocumentUrl(connection.url)||connection.url.startsWith('attachment:'))continue;const link=externalArrow(schEl('a','eh-profile-connection',connection.service));link.href=connection.url;link.target='_blank';link.rel='noopener noreferrer';box.append(link);}$('pdBioGif').dataset.gifUser='';$('pdBioGif').replaceChildren();if(profile.customization?.bio_gif)void displayBioGif($('pdBioGif'),profile.user_id);}
async function openConcern(id,target=null){
 const team=s.team;if(!team)return;const dialog=document.createElement(target?'section':'dialog');dialog.className=target?'eh-conversation-thread':'eh-dialog eh-panel eh-coordination';dialog.innerHTML='<div class="eh-row"><h2>Private Conversation</h2><button type="button" class="eh-btn tiny" data-close>Close</button></div><div data-thread></div><p data-status role="status">Loading…</p>';dialog.querySelector('[data-close]').onclick=()=>{if(target){target.closest('.hud-concern-workspace')?.classList.remove('is-thread-open');if(matchMedia('(max-width:900px)').matches){target.closest('.hud-concern-workspace')?.querySelector('[aria-current=true]')?.focus();}else{dialog.remove();target.append(schEl('p','eh-muted','Select a conversation to continue.'));}}else dialog.close();};dialog.addEventListener('close',()=>dialog.remove());if(target)target.replaceChildren(dialog);else{document.body.append(dialog);dialog.showModal();}const path='/teams/'+encodeURIComponent(team.id)+'/concerns/'+encodeURIComponent(id),box=dialog.querySelector('[data-thread]'),status=dialog.querySelector('[data-status]');const composer=schEl('div','hud-concern-reply');if(target){dialog.append(composer);dialog.querySelector('[data-close]').textContent='Back';}
 async function draw(){const data=await api(path);if(!dialog.isConnected||(!target&&!dialog.open)||s.team?.id!==team.id)return;dialog.dataset.concernRead=JSON.stringify({path,revision:data.revision,replyCount:(data.replies||[]).length});void markVisibleConcern();box.replaceChildren();composer.replaceChildren();status.textContent='';box.append(schEl('p','eh-muted',roleLabel(data.status)+' · '+fmt(data.created_at)));const original=schEl('article','eh-concern-card eh-chat-concern-message'),originalHead=schEl('header','eh-chat-concern-message-head');originalHead.append(schEl('strong','',data.author||'Original Concern'),schEl('small','eh-muted',fmt(data.created_at)));const details=schEl('div','eh-rich-notes');details.innerHTML=formatNotes(data.details);original.append(originalHead,details);box.append(original);
  for(const reply of data.replies||[]){const row=schEl('article','eh-concern-card eh-chat-concern-message'),meta=schEl('header','eh-chat-concern-message-head');meta.append(schEl('strong','',reply.author),schEl('small','eh-muted',fmt(reply.created_at)));row.append(meta);const content=schEl('div','eh-rich-notes');content.innerHTML=formatNotes(reply.content);row.append(content);box.append(row);}
  if(data.canEdit){const edit=schEl('button','eh-btn tiny','Edit Original');edit.type='button';edit.onclick=()=>{edit.disabled=true;const form=document.createElement('form');form.innerHTML='<textarea name="details"></textarea><button class="eh-btn" type="submit">Save Changes</button><button type="button" class="eh-btn" data-cancel>Cancel</button><p role="status"></p>';form.elements.details.value=data.details;box.append(form);mountReportEditor(form.elements.details);form.querySelector('[data-cancel]').onclick=()=>{form.remove();edit.disabled=false;};form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('[type=submit]');button.disabled=true;try{await api(path,'PATCH',{details:form.elements.details.value,revision:data.revision});await draw();}catch(error){form.querySelector('[role=status]').textContent=error.message;}finally{button.disabled=false;}};};box.append(edit);}
  if(data.canClose){const close=schEl('button','eh-btn tiny',data.status==='closed'?'Reopen Concern':'Close Concern');close.type='button';close.onclick=async()=>{close.disabled=true;try{await api(path,'PATCH',{status:data.status==='closed'?'open':'closed',revision:data.revision});await draw();renderConcerns(await api('/teams/'+encodeURIComponent(team.id)+'/concerns'));}catch(error){status.textContent=error.message;close.disabled=false;}};box.append(close);}
  if(data.status!=='closed'){const form=document.createElement('form');form.className='eh-concern-chat-form';form.innerHTML='<textarea name="details" rows="1" aria-label="Reply"></textarea><button class="eh-btn hud-primary" type="submit">Send</button><p role="status"></p>';(target?composer:box).append(form);mountReportEditor(form.elements.details);const editor=form.querySelector('.eh-document');editor.dataset.placeholder='Write a Reply…';editor.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!editor.closest('.eh-chat-rich-composer')?.querySelector('details')?.open){e.preventDefault();if(!form.querySelector('[type=submit]').disabled)form.requestSubmit();}});form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('[type=submit]');button.disabled=true;try{await api(path+'/replies','POST',{content:form.elements.details.value});await draw();}catch(error){form.querySelector('[role=status]').textContent=error.message;}finally{button.disabled=false;}};}else box.append(schEl('p','eh-muted','This conversation is closed. A game manager can reopen it.'));
 }
 dialog.addEventListener('close',()=>{if(s.team?.id===team.id)void api('/teams/'+encodeURIComponent(team.id)+'/concerns').then(items=>{if(s.team?.id===team.id)renderConcerns(items);}).catch(()=>{});},{once:true});
 try{await draw();}catch(error){status.textContent=error.message;}
}
async function loadTeamResources(team){if(s.team?.id!==team.id)return;const request=(s.resourcesRequest||0)+1;s.resourcesRequest=request;const current=()=>s.team?.id===team.id&&s.resourcesRequest===request;$('teamResources')?.classList.remove('hidden');const box=$('teamResourcesBody');if(!box)return;box.textContent='Loading resources…';$('teamMapPoolCard')?.classList.add('hidden');$('teamMapPoolBody')?.replaceChildren();$('dashMapPool')?.replaceChildren();$('dashMapPoolCard')?.classList.add('hidden');try{const value=await api('/teams/'+encodeURIComponent(team.id)+'/resources');if(!current())return;box.replaceChildren();for(const [key,label]of [['handbook','NECC Handbook'],['discord','Team / NECC Discord'],['parsertime','Parsertime Team']])if(value[key]){const a=externalArrow(schEl('a','eh-btn tiny',label));a.href=value[key];a.target='_blank';a.rel='noopener noreferrer';box.append(a);}if(/overwatch/i.test(team.game_name||'')){const maps=schEl('section','eh-map-pool-gallery');$('teamMapPoolCard')?.classList.remove('hidden');$('teamMapPoolBody').append(maps);void renderMapPoolGallery(maps,team,value,current);}else{$('teamMapPoolCard')?.classList.remove('hidden');$('teamMapPoolBody')?.append(schEl('h2','','Map Pool'),schEl('p','eh-resource-maps',value.mapPool||'No map pool has been posted.'));}
 if(managesTeam(team)){const details=document.createElement('details');details.innerHTML='<summary>Edit Resources</summary><form><label>Map Pool<textarea name="mapPool" maxlength="2000"></textarea></label><label>Handbook URL<input name="handbook" type="url"></label><label>Discord URL<input name="discord" type="url"></label><label>Parsertime Team URL<input name="parsertime" type="url"></label><button class="eh-btn" type="submit">Save Resources</button><p role="status"></p></form>';for(const key of ['mapPool','handbook','discord','parsertime'])details.querySelector('form').elements[key].value=value[key]||'';if(/overwatch/i.test(team.game_name||''))details.querySelector('[name=mapPool]').closest('label').remove();details.querySelector('form').onsubmit=async e=>{e.preventDefault();const form=e.target,button=form.querySelector('button');button.disabled=true;try{await api('/teams/'+encodeURIComponent(team.id)+'/resources','PUT',Object.fromEntries(new FormData(form)));await loadTeamResources(team);}catch(error){form.querySelector('[role=status]').textContent=error.message;button.disabled=false;}};box.append(details);}
 }catch(error){if(current())box.textContent=error.message;}}
function reorganizeProfileForm(){const grid=document.querySelector('.eh-profile-custom-grid'),controls=grid?.firstElementChild;if(!controls||typeof controls.append!=='function')return;const groups=[['Identity & Connections',['pfDisplayName','pfNameFont','pfNameplate','pfPronouns','pfConnections']],['About Me',['pfBio','pfBioGif','pfShowBioGif']],['Status & Presence',['pfStatusEmoji','pfStatusText','pfPresence','pfStatusExpiry']],['Colors & Decorations',['pfColorPrimary','pfColorAccent','pfProfileTheme','pfAvatarFrame','pfEffect','pfBannerPosition']]];for(const [title,ids]of groups){const section=document.createElement('details');section.className='eh-profile-edit-group';section.open=title==='Identity & Connections';section.append(schEl('summary','',title));for(const id of ids){const label=$(id)?.closest('label');if(label)section.append(label);}controls.append(section);}const sections=controls.querySelectorAll('.eh-profile-edit-group');for(const hint of [...controls.children].filter(x=>x.tagName==='P')){const text=hint.textContent;sections[text.includes('connection')?0:text.includes('GIF')?1:2]?.append(hint);}for(const row of [...controls.querySelectorAll('.eh-grid')])if(!row.childElementCount)row.remove();}
reorganizeProfileForm();reorganizeProfileBasics();

let workshopAnalysis=null,workshopWorker=null;
$('workshopFile').onchange=async e=>{const file=e.target.files[0];if(!file)return;if(workshopWorker)workshopWorker.terminate();$('workshopResult').replaceChildren();$('workshopReport').classList.add('hidden');$('workshopExport').classList.add('hidden');workshopAnalysis=null;if(file.size>20*1024*1024){$('workshopStatus').textContent='Choose a log up to 20 MB';return;}$('workshopStatus').textContent='Analyzing locally…';try{const worker=new Worker(new URL('js/workshop.js?v=20261017-workflows-1',routes.home()));workshopWorker=worker;worker.onmessage=event=>{worker.terminate();if(workshopWorker!==worker)return;if(!event.data.ok){$('workshopStatus').textContent=event.data.error;return;}workshopAnalysis=event.data.data;drawWorkshopAnalysis(workshopAnalysis);};worker.onerror=()=>{$('workshopStatus').textContent='The analyzer could not start. Reload and try again.';worker.terminate();};worker.postMessage(await file.text());}catch(error){$('workshopStatus').textContent=error.message;}};
function drawWorkshopAnalysis(data){const box=$('workshopResult');box.replaceChildren();$('workshopStatus').textContent=data.complete?'Match-end record found.':'Partial log: match-end record was not found.';box.append(schEl('h2','',data.map+' · '+data.mode),schEl('p','eh-muted',data.teams.join(' vs ')+(data.score?' · '+data.score.join('–'):'')),schEl('p','eh-muted',data.warning));const wrap=schEl('div','table-wrap'),table=document.createElement('table'),head=document.createElement('thead'),header=document.createElement('tr');for(const name of ['Player','Team','Heroes','Final Blows','Deaths','Eliminations','Hero Damage','Healing','Ultimates Used'])header.append(schEl('th','',name));head.append(header);table.append(head);const body=document.createElement('tbody');for(const player of data.players){const row=document.createElement('tr');for(const value of [player.name,player.team,player.heroes.join(', '),player.finalBlows,player.deaths,player.eliminations,player.damage,player.healing,player.ultimates])row.append(schEl('td','',String(value)));body.append(row);}table.append(body);wrap.append(table);const layout=schEl('div','hud-analysis-layout'),stats=schEl('section','hud-analysis-stats'),side=schEl('aside','hud-analysis-summary'),result=schEl('section','eh-panel'),usage=schEl('section','eh-panel');stats.append(schEl('h3','','Player Stats'),wrap);result.append(schEl('h3','','Result'),schEl('strong','',data.map+' · '+data.mode),schEl('p','eh-muted',data.teams.join(' vs ')),schEl('p','',data.score?data.score.join(' – '):'Score not included in this log'));usage.append(schEl('h3','','Hero Appearances'));const heroes=new Map();for(const player of data.players)for(const hero of new Set(player.heroes||[]))heroes.set(hero,(heroes.get(hero)||0)+1);for(const [hero,count]of [...heroes].sort((a,b)=>b[1]-a[1])){const row=schEl('div','hud-analysis-hero');row.append(schEl('span','',hero));const bar=document.createElement('progress');bar.max=Math.max(1,data.players.length);bar.value=count;bar.setAttribute('aria-label',hero+' appeared for '+count+' players');row.append(bar,schEl('small','eh-muted',String(count)));usage.append(row);}if(!heroes.size)usage.append(schEl('p','eh-muted','No hero records in this log.'));side.append(result,usage);layout.append(stats,side);box.append(layout);$('workshopReport').classList.toggle('hidden',!canWriteReports(s.team));$('workshopExport').classList.remove('hidden');}
$('workshopReport').onclick=()=>{if(!workshopAnalysis||!canWriteReports(s.team))return;const existing=$('reportForm').elements;if((existing.title.value.trim()||existing.content.value.trim())&&!window.confirm('Replace the current note draft with the analysis summary?'))return;const data=workshopAnalysis;go('reports');if(!openReportComposer('scrim'))return;const form=$('reportForm');form.elements.type.value='scrim';form.elements.title.value=data.map+' — Workshop Analysis';const text='## '+data.map+'\n'+data.teams.join(' vs ')+'\n\n'+data.players.map(p=>'- '+p.name+' ('+p.team+'): '+p.finalBlows+' final blows, '+p.deaths+' deaths, '+p.damage+' hero damage, '+p.healing+' healing').join('\n')+'\n\n'+data.warning;form.elements.content.value=text;form.querySelector('.eh-document').innerHTML=formatNotes(text);form.querySelector('.eh-document').dispatchEvent(new Event('input',{bubbles:true}));};
$('workshopExport').onclick=()=>{if(!workshopAnalysis)return;const url=URL.createObjectURL(new Blob([JSON.stringify(workshopAnalysis,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='workshop-analysis.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};

function reorganizeProfileBasics(){const form=$('profileForm'),custom=form.querySelector('.eh-profile-custom');if(!custom||typeof form.insertBefore!=='function')return;const general=document.createElement('details'),media=document.createElement('details');for(const [section,title] of [[general,'Account & Game Identity'],[media,'Avatar & Banner']]){section.className='eh-profile-edit-group';section.append(schEl('summary','',title));form.insertBefore(section,custom);}general.open=true;general.append($('pfFirst').closest('.eh-grid'));for(const id of ['pfUser','pfDashboardDisplay','pfDiscord','pfMain','pfPublicRealName'])general.append($(id).closest('label'));const games=$('pfGames');if(games.previousElementSibling?.tagName==='H3')general.append(games.previousElementSibling);general.append(games);const avatar=$('pfAvatarPreview');if(avatar.previousElementSibling?.tagName==='LABEL')media.append(avatar.previousElementSibling);media.append(avatar,$('pfAvatar'));for(const id of ['pfBanner','pfBannerFile','pfBannerUrl'])media.append($(id).closest('label'));media.append($('pfBannerPreview'));}

function applyTeamViewPermissions(){const restricted=guestTeam(s.team);for(const page of ['reports','concerns','availability','analysis'])document.querySelector('[data-screen="'+page+'"]').classList.toggle('hidden',restricted);for(const id of ['dashReports','dashContacts','dashActions'])$(id).closest('article').classList.toggle('hidden',restricted);}

function redesignProfileSettings(){
 const form=$('profileForm');if(!form||typeof form.querySelectorAll!=='function')return;
 const groups=[...form.querySelectorAll('.eh-profile-edit-group')],preview=form.querySelector('.eh-profile-custom-grid aside');if(!groups.length||!preview)return;
 form.classList.add('eh-profile-studio');const intro=schEl('div','eh-studio-intro');intro.append(schEl('span','eh-kicker','MAKE IT YOURS'),schEl('h3','','Your Player Identity'),schEl('p','eh-muted','Shape how your teammates see you. Customize your identity, share your story, and make your profile your own.'));form.prepend(intro);
 const layout=schEl('div','eh-studio-layout'),main=schEl('div','eh-studio-main'),tabs=schEl('div','eh-studio-tabs'),panels=schEl('div','eh-studio-panels');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Profile customization sections');
 const names=['Identity','Avatar & Banner','Connections','About Me','Status','Appearance'],descriptions=['Your name, usernames, and in-game identity.','Choose the images that represent you.','Your display name, pronouns, and places to find you.','Tell your team about yourself.','Let teammates know what you are up to.','Style your profile with colors, frames, and effects.'];
 const icons=["<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z\"/>", "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z\"/>", "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M13.19 8.688a4.5 4.5 0 0 1 1.242 7.244l-4.5 4.5a4.5 4.5 0 0 1-6.364-6.364l1.757-1.757m13.35-.622 1.757-1.757a4.5 4.5 0 0 0-6.364-6.364l-4.5 4.5a4.5 4.5 0 0 0 1.242 7.244\"/>", "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z\"/>", "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M9.348 14.652a3.75 3.75 0 0 1 0-5.304m5.304 0a3.75 3.75 0 0 1 0 5.304m-7.425 2.121a6.75 6.75 0 0 1 0-9.546m9.546 0a6.75 6.75 0 0 1 0 9.546M5.106 18.894c-3.808-3.807-3.808-9.98 0-13.788m13.788 0c3.808 3.807 3.808 9.98 0 13.788M12 12h.008v.008H12V12Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z\"/>", "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M9.53 16.122a3 3 0 0 0-5.78 1.128 2.25 2.25 0 0 1-2.4 2.245 4.5 4.5 0 0 0 8.4-2.245c0-.399-.078-.78-.22-1.128Zm0 0a15.998 15.998 0 0 0 3.388-1.62m-5.043-.025a15.994 15.994 0 0 1 1.622-3.395m3.42 3.42a15.995 15.995 0 0 0 4.764-4.648l3.876-5.814a1.151 1.151 0 0 0-1.597-1.597L14.146 6.32a15.996 15.996 0 0 0-4.649 4.763m3.42 3.42a6.776 6.776 0 0 0-3.42-3.42\"/>"];
 const buttons=[];function select(index){groups.forEach((group,i)=>{group.hidden=i!==index;buttons[i].setAttribute('aria-selected',String(i===index));buttons[i].tabIndex=i===index?0:-1;});}
 groups.forEach((group,index)=>{group.open=true;const summary=group.querySelector('summary');if(summary)summary.hidden=true;const heading=schEl('header','eh-studio-section-heading');heading.append(schEl('h3','',names[index]),schEl('p','eh-muted',descriptions[index]));group.prepend(heading);group.id='profile-studio-panel-'+index;group.setAttribute('role','tabpanel');const button=schEl('button','',names[index]);button.type='button';button.id='profile-studio-tab-'+index;button.title=descriptions[index];button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="24" height="24" stroke-linecap="round" stroke-linejoin="round">'+icons[index]+'</svg>';button.append(schEl('span','',names[index]));button.setAttribute('role','tab');button.setAttribute('aria-controls',group.id);group.setAttribute('aria-labelledby',button.id);button.onclick=()=>select(index);button.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;e.preventDefault();const columns=window.matchMedia('(max-width:600px)').matches?2:3,step=e.key==='ArrowDown'?columns:e.key==='ArrowUp'?-columns:e.key==='ArrowRight'?1:-1,next=e.key==='Home'?0:e.key==='End'?groups.length-1:(index+step+groups.length)%groups.length;select(next);buttons[next].focus();};buttons.push(button);tabs.append(button);panels.append(group);});
 const side=schEl('aside','eh-studio-preview');while(preview.firstChild)side.append(preview.firstChild);main.append(tabs,panels);layout.append(main,side);const old=form.querySelector('.eh-profile-custom');old.before(layout);old.hidden=true;
 const actions=schEl('div','eh-studio-actions');actions.append(schEl('span','eh-muted','Preview your changes, then save your profile.'));for(const id of ['discardProfileChanges','pfSave'])if($(id))actions.append($(id));layout.after(actions);select(0);
}
redesignProfileSettings();

function openGuestEvent(event){const dialog=document.createElement('dialog');dialog.className='eh-panel eh-guest-event';const close=schEl('button','eh-btn tiny','Close');close.type='button';close.onclick=()=>dialog.close();dialog.append(schEl('h2','',event.title),schEl('p','',fmt(event.starts_at)),schEl('p','eh-muted',event.opponent?'Opponent: '+event.opponent:roleLabel(event.type)),schEl('div','eh-rich-notes',''));dialog.lastChild.innerHTML=formatNotes(event.notes||'No additional event details.');if(event.necc_match_id&&/^[a-z0-9]{10,40}$/.test(event.necc_match_id)){const link=schEl('a','eh-btn tiny','Open NECC Match');link.href='https://necc.v1.leagueos.gg/league/matches/'+event.necc_match_id;link.target='_blank';link.rel='noopener noreferrer';dialog.append(link);}dialog.append(close);dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal();}
function dashboardTier(){if(admin())return 'admin';if(managesGame(s.team?.game_id))return 'game_manager';for(const role of ['team_manager','captain','coach'])if(s.me?.roles.some(m=>m.role===role&&m.team_id===s.team?.id))return role;return guestTeam(s.team)?'guest':'player';}
function renderRoleDashboard(d){const tier=dashboardTier(),guest=tier==='guest',staff=['admin','game_manager','team_manager','captain','coach'].includes(tier);document.querySelector('[data-panel="dashboard"] .eh-kicker').textContent=guest?'TEAM FAN HUB':roleLabel(tier)+' DASHBOARD';
 for(const id of ['dashReports','dashContacts','dashActions'])$(id).closest('article').classList.toggle('hidden',guest);
 refreshSidebarAccess();
 document.querySelector('.second-heading')?.classList.toggle('hidden',guestOnly());document.querySelectorAll('[data-panel="dashboard"] [data-jump]').forEach(button=>button.classList.toggle('hidden',guest&&button.closest('#dashMapPoolCard')===null));
 if(guest)$('dashSummary').innerHTML=[['Next 7 Days',d.upcoming.filter(e=>new Date(e.starts_at)-Date.now()<7*86400000).length],['Upcoming Matches',d.upcoming.filter(e=>e.type==='match').length],['Recent Results',d.results.length]].map(([label,n])=>'<div class="eh-panel"><span>'+label+'</span><strong>'+n+'</strong></div>').join('');
 $('dashMapPoolCard')?.classList.toggle('hidden',guest);
 const publicRoster=$('dashPublicRoster');if(publicRoster){publicRoster.closest('article').classList.toggle('hidden',!guest);publicRoster.replaceChildren();if(guest)for(const member of s.teamMembers||[]){const row=schEl('div','eh-public-roster-row'),identity=schEl('div','eh-public-roster-identity'),avatar=schEl('span','eh-public-roster-picture');avatar.innerHTML=rosterAvatar(member);identity.append(schEl('strong','',member.public_real_name&&member.display_name?member.display_name+(member.username?' · @'+member.username:''):(member.username?'@'+member.username:'Username not set')));row.append(avatar,identity,createRoleBadge(member));publicRoster.append(row);}if(guest)loadRosterAvatars(publicRoster);}
 const box=$('dashRoleTools');box.replaceChildren();box.closest('article').classList.toggle('hidden',guest);if(guest)return;
 const add=(title,detail,page)=>{const row=schEl('div','eh-item');row.append(schEl('strong','',title),schEl('p','eh-muted',detail));const button=schEl('button','eh-btn tiny','Open '+({matchsync:'Organization',concerns:'Team Concerns'}[page]||roleLabel(page)));button.type='button';button.onclick=()=>go(page);row.append(button);box.append(row);};
 add('Your Match Preparation','Review your RSVP, event lineup, attendance, and warmup details.','schedule');
 add('Your Availability',d.schedules.has(String(s.me?.user.id))?'Your weekly schedule is submitted. Keep it up to date.':'Submit your weekly availability so your team can plan.','availability');
 if(staff){add('Team Coordination',d.missing.length+' players have not submitted availability. Review RSVPs, confirm lineups, and track attendance.','schedule');add(tier==='coach'?'Coaching & VOD Review':'Team Notes','Review scrim notes and publish next steps for the team.','reports');}
 if(['captain','team_manager','game_manager','admin'].includes(tier)){add('Roster & Invitations','Review starter/substitute assignments and invite team members.','members');if(canViewOrganization())add('Match Sync & Organization','Manage NECC and FACEIT syncing for the teams you oversee.','matchsync');}
 if(['game_manager','admin'].includes(tier))add('Private Concern Review','Review and reply to team concerns for your assigned games.','concerns');
 if(tier==='admin')add('Organization Oversight',(s.teams||[]).length+' accessible teams across '+(s.games||[]).length+' games. Manage roles, assignments, and invitations.','members');
 const actions=$('dashActions');if(!staff){actions.replaceChildren();if(!d.schedules.has(String(s.me?.user.id)))actions.append(schEl('p','','Submit your weekly availability.'));actions.append(schEl('p','','Review the next event and submit your RSVP.'));}
}
function newsArticleCard(team,item){
 const card=schEl('div','eh-item hud-news-item'),heading=schEl('div','eh-news-article-heading'),copy=schEl('div','');copy.append(schEl('strong','',item.title),schEl('small','eh-muted',fmt(item.created_at)));heading.append(copy);
 if(managesTeam(team)){const edit=schEl('button','eh-news-edit');edit.type='button';decorateIconAction(edit,'Edit '+item.title);edit.onclick=()=>editNewsArticle(team,item);heading.append(edit);}if(canEditMapPool(team)){const remove=schEl('button','eh-news-edit eh-news-delete');remove.type='button';decorateIconAction(remove,'Delete '+item.title,'trash');remove.onclick=()=>confirmDeleteNews(team,item);heading.append(remove);}const body=schEl('div','eh-rich-notes');body.innerHTML=formatNotes(item.content);card.append(heading,body);return card;
}
function confirmDeleteNews(team,item){
 if(!canEditMapPool(team))return;
 const scope=profileScope(),dialog=schEl('dialog','eh-dialog eh-panel eh-coordination eh-news-delete-confirm'),title=schEl('h2','','Delete News Article?'),message=schEl('p','','Delete “'+item.title+'”? This cannot be undone.'),status=schEl('p',''),actions=schEl('div','eh-row'),cancel=schEl('button','eh-btn','Cancel'),remove=schEl('button','eh-btn hud-primary','Delete Article');status.setAttribute('role','status');cancel.type=remove.type='button';cancel.onclick=()=>dialog.close();remove.onclick=async()=>{if(profileScope()!==scope||s.team?.id!==team.id||!canEditMapPool(team)){status.textContent='Your team access changed. Close this window and try again.';return;}remove.disabled=true;try{await api('/teams/'+encodeURIComponent(team.id)+'/news/'+encodeURIComponent(item.id),'DELETE');dialog.close();if(s.team?.id===team.id)await loadDashboardNews(team);notify('News article deleted.');}catch(error){status.textContent=error.message;remove.disabled=false;}};actions.append(cancel,remove);dialog.append(title,message,status,actions);dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal();cancel.focus();
}
async function loadDashboardNews(team){const box=$('dashNews');if(!box)return;box.textContent='Loading team news…';try{const news=await api('/teams/'+encodeURIComponent(team.id)+'/news');if(s.team?.id!==team.id)return;s.dashboardNews={teamId:team.id,items:Array.isArray(news)?news:[]};box.closest('article').querySelector('.hud-news-publish')?.remove();box.replaceChildren();for(const item of s.dashboardNews.items)box.append(newsArticleCard(team,item));if(!box.childElementCount)box.append(schEl('p','eh-muted','No team news has been published yet.'));if(managesTeam(team)){const publish=schEl('button','eh-btn hud-news-publish hud-primary');publish.type='button';decorateIconAction(publish,'Publish Team News','add');publish.onclick=()=>editNewsArticle(team,null);box.closest('article').append(publish);}document.dispatchEvent(new CustomEvent('eh-team-news-updated',{detail:{teamId:team.id}}));}catch(error){if(s.team?.id===team.id)box.textContent='Could not load team news: '+error.message;}}
function openTeamNewsReader(){
 const team=s.team;if(!team)return;const scope=profileScope(),dialog=schEl('dialog','eh-dialog eh-panel eh-coordination hud-news-reader'),header=schEl('div','eh-row'),actions=schEl('div','eh-news-reader-actions'),body=schEl('div','eh-news-reader-body'),close=schEl('button','eh-btn tiny','Close');dialog.setAttribute('aria-label','Team News');close.type='button';decorateIconAction(close,'Close Team News','close');close.onclick=()=>dialog.close();
 if(managesTeam(team)){const publish=schEl('button','eh-btn');publish.type='button';decorateIconAction(publish,'Publish Team News','add');publish.onclick=()=>editNewsArticle(team,null);actions.append(publish);}actions.append(close);header.append(schEl('h2','','Team News'),actions);dialog.append(header,body);
 function draw(){if(!dialog.isConnected||profileScope()!==scope||s.team?.id!==team.id)return;body.replaceChildren();const items=s.dashboardNews?.teamId===team.id?s.dashboardNews.items:[];for(const item of items)body.append(newsArticleCard(team,item));if(!items.length)body.append(schEl('p','eh-muted','No team news has been published yet.'));}
 const updated=event=>{if(event.detail?.teamId===team.id)draw();};document.addEventListener('eh-team-news-updated',updated);dialog.addEventListener('close',()=>{document.removeEventListener('eh-team-news-updated',updated);dialog.remove();});document.body.append(dialog);draw();dialog.showModal();
}


function refreshSidebarAccess(){
 const visible=new Set(['dashboard','settings','messages']);if(guestOnly()){visible.add('invitations');visible.add('teams');}
 if(!guestOnly()){
  for(const page of ['teams','schedule','settings'])visible.add(page);
  if(!guestTeam(s.team))for(const page of ['availability','reports','concerns','analysis'])visible.add(page);
  visible.add(usesPlayerNavigation(s.me?.roles||[],activeViewRole)?'invitations':'members');
  if(canViewOrganization())visible.add('matchsync');
 }
 document.querySelectorAll('[data-screen]').forEach(link=>link.classList.toggle('hidden',!visible.has(link.dataset.screen)));
}

function invitationReturnPage(roles,activeRole){return roles.every(m=>m.role==='guest')||usesPlayerNavigation(roles,activeRole)?'dashboard':'members';}

function configureGuestInvitations(){const form=$('inviteForm');if(!form)return;const staff=admin()||s.teams.some(managesTeam),owned=s.teams.filter(t=>managesTeam(t)||s.me?.roles.some(m=>['player','guest'].includes(m.role)&&m.team_id===t.id));$('staff').classList.toggle('hidden',!staff&&!owned.length);const oldTeam=$('inviteTeam').value;listOptions($('inviteTeam'),owned,t=>t.name);if(owned.some(t=>t.id===oldTeam))$('inviteTeam').value=oldTeam;attachTeamGameFilter($('inviteTeam'),owned);const role=form.elements.role;for(const option of role.options){const selectedTeam=owned.find(t=>t.id===$('inviteTeam').value)||owned[0],selectedStaff=selectedTeam?managesTeam(selectedTeam):staff;const allowed=admin()||(!['admin','game_manager'].includes(option.value)&&(selectedStaff||option.value==='guest'));option.hidden=!allowed;option.disabled=!allowed;}if(role.selectedOptions[0]?.disabled)role.value='guest';const heading=document.querySelector('[data-panel="invitations"]>.eh-heading');heading.querySelector('h1').textContent=staff?'Invite Members':'Invite Guests';heading.querySelector('p').textContent=staff?'Create a role-scoped invitation code. Codes expire after 72 hours.':'Invite family and friends as guest viewers. Guest invitations do not grant roster membership.';const backPage=invitationReturnPage(s.me?.roles||[],activeViewRole);invitationBack.textContent=backPage==='dashboard'?'← Back to Dashboard':'← Back to Members';invitationBack.onclick=()=>go(backPage);listOptions($('inviteGame'),s.games.filter(g=>admin()||managesGame(g.id)),g=>g.name);$('inviteGame').closest('label').classList.toggle('hidden',!admin());form.elements.maxUses?.closest('label')?.classList.toggle('hidden',!staff);}


const overviewReads=new Map();
function overviewRead(path){const key=profileScope()+'|'+path,existing=overviewReads.get(key);if(existing&&existing.expires>Date.now())return existing.promise;const promise=api(path).catch(error=>{overviewReads.delete(key);throw error;});overviewReads.set(key,{promise,expires:Date.now()+60000});while(overviewReads.size>60)overviewReads.delete(overviewReads.keys().next().value);return promise;}
function overviewTask(box,title,detail,action){const row=schEl('div','eh-overview-task');row.append(schEl('strong','',title),schEl('p','eh-muted',detail));if(action){const button=schEl('button','eh-btn tiny',action.label);button.type='button';button.onclick=action.run;row.append(button);}box.append(row);return row;}
function applyRoleDashboard(d){
 const tier=dashboardTier(),team=s.team,guest=tier==='guest',box=$('dashRoleTools');if(!box)return;box.replaceChildren();box.closest('article').classList.toggle('hidden',guest);if($('dashPersonalEvent'))$('dashPersonalEvent').classList.toggle('hidden',guest);if(guest)return;
 const ownPlayer=s.me.roles.some(m=>['player','captain'].includes(m.role)&&m.team_id===team?.id),staff=team&&managesTeam(team),reviewer=team&&managesGame(team.game_id),goAction=(page,label)=>({label,run:()=>go(page)});
 box.closest('article').querySelector('h2').textContent=staff?'Team Tasks':'My Priorities';
 if(!team){if($('dashPersonalEvent'))$('dashPersonalEvent').replaceChildren();overviewTask(box,'No team selected','Select a team to see your event preparation and priorities.');return;}
 if(ownPlayer){overviewTask(box,'My Weekly Availability',d.schedules.has(String(s.me.user.id))?'Submitted. Update it if your weekly schedule changes.':'Not submitted. Your team needs your available practice times.',goAction('availability','Update Availability'));}
 if(staff){overviewTask(box,'Availability Follow-Up',d.missing.length?d.missing.length+' players have not submitted: '+d.missing.map(m=>m.display_name||m.name).join(', '):'All rostered players have submitted weekly availability.',goAction('availability','Find Practice Times'));overviewTask(box,tier==='coach'?'Coaching Review':'Team Notes',(s.teamReports||[]).length?'Review recent notes and turn feedback into the next practice plan.':'No notes yet. Publish a review or practice plan.',goAction('reports','Open Notes'));}
 if(tier==='coach'||s.me.roles.some(m=>m.role==='coach'&&m.team_id===team.id)){overviewTask(box,'Workshop Analysis','Import a scrim log to review player and hero statistics, then create a note.',goAction('analysis','Analyze a Log'));}
 if(staff){overviewTask(box,'Roster Coverage',d.players.length+' rostered players · '+(s.teamMembers||[]).filter(m=>m.role==='player'&&m.roster_status==='sub').length+' substitutes. Review available replacements before confirming the lineup.',goAction('teams','Review Roster'));overviewTask(box,'Attendance Follow-Up','Review previous event records and record missing attendance.',{label:'Attendance History',run:()=>openAttendanceHistory(team)});}
 const next=d.upcoming[0];let preparation=$('dashPersonalEvent');if(!preparation){preparation=schEl('div','eh-next-personal');preparation.id='dashPersonalEvent';}preparation.classList.toggle('hidden',!next);preparation.replaceChildren();($('dashNext').querySelector('.eh-next-content')||$('dashNext')).append(preparation);
 if(next){const details=schEl('div','');details.textContent='Loading your match details…';preparation.append(details);void loadDashboardPlan(details,box,next,team,ownPlayer,staff);}
 if(reviewer)overviewTask(box,'Team Concerns','Loading open conversations…',goAction('concerns','Review Concerns')).dataset.overviewConcerns=team.id;
 if(['admin','game_manager'].includes(tier)){const scope=schEl('section','eh-overview-scope');scope.append(schEl('h3','',tier==='admin'?'Organization Dashboard':'My Games & Teams'),schEl('p','eh-muted','Loading team activity…'));box.append(scope);void loadDashboardScope(scope,tier);}
 if(staff){const attendance=overviewTask(box,'Attendance Trends','Loading the last 90 days…',{label:'Review Attendance',run:()=>openAttendanceHistory(team)});void overviewRead('/teams/'+team.id+'/attendance').then(data=>{if(!attendance.isConnected)return;const records=data.records||[],present=records.filter(r=>['present','late'].includes(r.status)).length;attendance.querySelector('p').textContent=records.length?present+' of '+records.length+' recorded attendances present or late · '+records.filter(r=>r.status==='absent').length+' absent · '+records.filter(r=>r.status==='excused').length+' excused. Unrecorded attendance is excluded.':'No attendance recorded in the last 90 days.';}).catch(()=>{if(attendance.isConnected)attendance.querySelector('p').textContent='Attendance summary unavailable.';});}
 if(tier==='admin'){const invitations=overviewTask(box,'Invitation Activity','Loading invitation counts…',goAction('members','Manage Invitations'));void overviewRead('/invites/summary').then(data=>{if(invitations.isConnected)invitations.querySelector('p').textContent=Number(data.active||0)+' active invitation codes · '+Number(data.redemptions||0)+' total redemptions.';}).catch(()=>{if(invitations.isConnected)invitations.querySelector('p').textContent='Invitation activity unavailable.';});}
 if(tier==='admin'){const unassigned=directory.filter(u=>u.roles.some(m=>m.role==='player'&&!m.team_id&&!m.game_id)),guests=directory.filter(u=>u.roles.length&&u.roles.every(m=>m.role==='guest'));overviewTask(box,'Member Follow-Up',unassigned.length+' unassigned players · '+guests.length+' guest viewers.',goAction('members','Manage Members'));}
 if(reviewer)void overviewRead('/teams/'+team.id+'/concerns').then(items=>{if(s.team?.id!==team.id)return;const target=box.querySelector('[data-overview-concerns] p');if(target)target.textContent=Array.isArray(items)?items.filter(c=>c.status!=='closed').length+' open conversations need review.':'Open the inbox to review concerns.';}).catch(()=>{const target=box.querySelector('[data-overview-concerns] p');if(target)target.textContent='Could not load concern counts. Open the inbox to review.';});
 if(admin()||s.me.roles.some(m=>m.role==='team_manager'&&m.team_id===team.id)){const sync=overviewTask(box,'NECC Sync','Loading sync status…',goAction('matchsync','Manage Sync'));void overviewRead('/teams/'+team.id+'/necc').then(data=>{if(!sync.isConnected||s.team?.id!==team.id)return;sync.querySelector('p').textContent=!data?.team_url?'NECC is not linked for this team.':data.last_error?'Sync needs attention: '+data.last_error:(data.enabled?'Automatic sync enabled. ':'Automatic sync paused. ')+(data.last_synced?'Last synced '+fmt(data.last_synced):'Not synced yet.');}).catch(()=>{if(sync.isConnected)sync.querySelector('p').textContent='Sync status unavailable. Open Organization to review.';});}
 // Replace the old duplicated attention panel with the actionable role-specific tasks above.
 $('dashActions').closest('article').classList.add('hidden');
 const grid=$('dashRoleTools').closest('.eh-dashboard-grid');if(grid){box.closest('article').style.order='';$('dashEvents').closest('article').style.order='';}
}
async function loadDashboardPlan(personal,tasks,event,team,ownPlayer,staff){const scope=profileScope();try{const data=await overviewRead('/teams/'+team.id+'/events/'+event.id+'/plan');if(profileScope()!==scope||s.team?.id!==team.id||(!tasks.isConnected&&!personal?.isConnected))return;const players=data.players||[],plan=data.plan||{},lineup=Array.isArray(plan.lineup)?plan.lineup:[],mine=players.find(p=>p.user_id===s.me.user.id),position=lineup.find(p=>p.userId===s.me.user.id)?.position;
 if(personal){personal.className='eh-personal-preparation';personal.replaceChildren();const details=schEl('details','eh-hero-details'),summary=schEl('summary','','My Match Details'),metrics=schEl('div','eh-hero-metrics');summary.className='eh-match-details-summary';summary.innerHTML='<span>My Match Details</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5"/></svg>';details.append(summary,metrics);for(const [label,value]of [['My RSVP',rsvpLabels[mine?.response||'unanswered']],['My Assignment',position==='starter'?'Starting':position==='sub'?'Substitute':'Not selected yet'],['Warmup',plan.warmup_at?fmt(plan.warmup_at):'Not set'],['Lineup Status',plan.confirmed?'Confirmed':'Pending confirmation']]){const metric=schEl('div','eh-next-personal-metric');metric.append(schEl('span','',label),schEl('strong','',value));metrics.append(metric);}personal.append(details);}
 if(staff){if(!personal)tasks.replaceChildren();const missing=players.filter(p=>p.response==='unanswered'),starters=lineup.filter(p=>p.position==='starter'),uncertain=starters.filter(p=>players.find(x=>x.user_id===p.userId)?.response!=='going');const readinessCard=overviewTask(tasks,'Next-Match Readiness',(plan.confirmed?'Lineup confirmed':'Lineup not confirmed')+' · '+starters.length+' starters · '+lineup.filter(p=>p.position==='sub').length+' substitutes. '+missing.length+' missing RSVPs'+(missing.length?': '+missing.map(p=>p.name).join(', '):'')+'. '+uncertain.length+' starters without a Going RSVP. '+(plan.warmup_at?'Warmup '+fmt(plan.warmup_at):'Warmup not set.'),{label:'Confirm Lineup & Readiness',run:()=>openEventPlan(event,team)});tasks.prepend(readinessCard);}

 }catch{if(profileScope()!==scope||s.team?.id!==team.id)return;if(personal?.isConnected)personal.textContent='Could not load your event preparation. Open Schedule to review.';else if(tasks.isConnected)tasks.replaceChildren(schEl('p','eh-muted','Readiness unavailable. Open Schedule to review.'),Object.assign(schEl('button','eh-btn tiny','Open Schedule'),{type:'button',onclick:()=>go('schedule')}));}}
async function loadDashboardScope(target,tier){const key=profileScope(),teams=s.teams.filter(t=>tier==='admin'||managesGame(t.game_id));const rows=await Promise.all(teams.map(async team=>{try{const [events,info]=await Promise.all([overviewRead('/teams/'+team.id+'/events'),overviewRead('/teams/'+team.id)]);const upcoming=(Array.isArray(events)?events:[]).filter(e=>Date.parse(e.starts_at)>Date.now()&&!['final','cancelled','postponed'].includes(e.result_status)).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));const members=info.members||[],missing=['captain','coach','team_manager'].filter(role=>!members.some(m=>m.role===role));const extra=await Promise.allSettled([overviewRead('/teams/'+team.id+'/concerns'),tier==='admin'?overviewRead('/teams/'+team.id+'/necc'):Promise.resolve(null)]);const concerns=extra[0].status==='fulfilled'&&Array.isArray(extra[0].value)?extra[0].value.filter(c=>c.status!=='closed').length:null,sync=extra[1].status==='fulfilled'?extra[1].value:null;return {team,upcoming,missing,concerns,sync};}catch{return {team,error:true};}}));if(!target.isConnected||profileScope()!==key)return;target.replaceChildren(schEl('h3','',tier==='admin'?'Organization Dashboard':'My Games & Teams'));for(const row of rows){const collisions=row.upcoming?.filter(event=>rows.some(other=>other.team.id!==row.team.id&&other.upcoming?.some(candidate=>Date.parse(candidate.starts_at)===Date.parse(event.starts_at)))).length||0;const card=schEl('div','eh-item');card.append(schEl('strong','',row.team.name+' · '+row.team.game_name),schEl('p','eh-muted',row.error?'Team activity unavailable.':row.upcoming.length+' upcoming events. '+(row.upcoming[0]?'Next: '+row.upcoming[0].title+' · '+fmt(row.upcoming[0].starts_at)+'. ':'')+(row.missing.length?'Staffing gaps: '+row.missing.map(roleLabel).join(', '):'Captain, coach, and team manager assigned.')+(row.concerns!==null?' · '+row.concerns+' open concerns.':'')+(row.sync?.last_error?' · NECC sync error: '+row.sync.last_error:'')+(collisions?' · '+collisions+' events share start times with another team; check shared players.':'')));const button=schEl('button','eh-btn tiny','View Team');button.type='button';button.onclick=async()=>{await selectTeam(row.team);go('dashboard');};card.append(button);target.append(card);}}

function styleDashboardSections(){
 const sections={dashEvents:['Calendar','Upcoming Schedule','Your team’s next sessions'],dashResults:['Trophy','Recent Results','The latest completed matches'],dashReports:['Notes','Team Notes','Reviews and coaching takeaways'],dashContacts:['People','Team Contacts','Your team’s leadership and support'],dashPublicRoster:['People','Team Roster','Players and team staff'],dashNews:['News','Team News','Updates shared with the community'],dashRoleTools:['Tasks',guestTeam(s.team)?'Team Updates':(s.team&&managesTeam(s.team))?'Team Tasks':'My Priorities','Your next steps, all in one place']};

 const paths={"Calendar": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5m-9-6h.008v.008H12v-.008ZM12 15h.008v.008H12V15Zm0 2.25h.008v.008H12v-.008ZM9.75 15h.008v.008H9.75V15Zm0 2.25h.008v.008H9.75v-.008ZM7.5 15h.008v.008H7.5V15Zm0 2.25h.008v.008H7.5v-.008Zm6.75-4.5h.008v.008h-.008v-.008Zm0 2.25h.008v.008h-.008V15Zm0 2.25h.008v.008h-.008v-.008Zm2.25-4.5h.008v.008H16.5v-.008Zm0 2.25h.008v.008H16.5V15Z\"/>", "Clock": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z\"/>", "Trophy": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M16.5 18.75h-9m9 0a3 3 0 0 1 3 3h-15a3 3 0 0 1 3-3m9 0v-3.375c0-.621-.503-1.125-1.125-1.125h-.871M7.5 18.75v-3.375c0-.621.504-1.125 1.125-1.125h.872m5.007 0H9.497m5.007 0a7.454 7.454 0 0 1-.982-3.172M9.497 14.25a7.454 7.454 0 0 0 .981-3.172M5.25 4.236c-.982.143-1.954.317-2.916.52A6.003 6.003 0 0 0 7.73 9.728M5.25 4.236V4.5c0 2.108.966 3.99 2.48 5.228M5.25 4.236V2.721C7.456 2.41 9.71 2.25 12 2.25c2.291 0 4.545.16 6.75.47v1.516M7.73 9.728a6.726 6.726 0 0 0 2.748 1.35m8.272-6.842V4.5c0 2.108-.966 3.99-2.48 5.228m2.48-5.492a46.32 46.32 0 0 1 2.916.52 6.003 6.003 0 0 1-5.395 4.972m0 0a6.726 6.726 0 0 1-2.749 1.35m0 0a6.772 6.772 0 0 1-3.044 0\"/>", "Notes": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z\"/>", "People": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 0 1 6 18.719m12 0a5.971 5.971 0 0 0-.941-3.197m0 0A5.995 5.995 0 0 0 12 12.75a5.995 5.995 0 0 0-5.058 2.772m0 0a3 3 0 0 0-4.681 2.72 8.986 8.986 0 0 0 3.74.477m.94-3.197a5.971 5.971 0 0 0-.94 3.197M15 6.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm-13.5 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z\"/>", "News": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M12 7.5h1.5m-1.5 3h1.5m-7.5 3h7.5m-7.5 3h7.5m3-9h3.375c.621 0 1.125.504 1.125 1.125V18a2.25 2.25 0 0 1-2.25 2.25M16.5 7.5V18a2.25 2.25 0 0 0 2.25 2.25M16.5 7.5V4.875c0-.621-.504-1.125-1.125-1.125H4.125C3.504 3.75 3 4.254 3 4.875V18a2.25 2.25 0 0 0 2.25 2.25h13.5M6 7.5h3v3H6v-3Z\"/>", "Tasks": "<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M11.35 3.836c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m8.9-4.414c.376.023.75.05 1.124.08 1.131.094 1.976 1.057 1.976 2.192V16.5A2.25 2.25 0 0 1 18 18.75h-2.25m-7.5-10.5H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V18.75m-7.5-10.5h6.375c.621 0 1.125.504 1.125 1.125v9.375m-8.25-3 1.5 1.5 3-3.75\"/>"};
 for(const [id,[icon,title,subtitle]]of Object.entries(sections)){const box=$(id);if(!box)continue;const card=box.closest('article'),heading=card.querySelector('h2');card.classList.add('eh-overview-card');card.dataset.overviewCard=id;if(!heading)continue;heading.replaceChildren();const symbol=schEl('span','eh-overview-section-icon');symbol.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="24" height="24" stroke-linecap="round" stroke-linejoin="round">'+paths[icon]+'</svg>';const text=schEl('span','eh-overview-heading-copy');text.append(schEl('strong','',title),schEl('small','',subtitle));heading.append(symbol,text);}
}

function editNewsArticle(team,item){if(!managesTeam(team))return;const dialog=document.createElement('dialog');dialog.className='eh-dialog eh-panel eh-news-editor';dialog.innerHTML='<form><h2>Edit News Article</h2><label>Title<input name="title" required maxlength="120"></label><label>Article<textarea name="content" maxlength="4000" required></textarea></label><p class="eh-muted">This article is visible to guests and team members.</p><p role="status"></p><div class="eh-row"><button type="submit" class="eh-btn">Save Changes</button><button type="button" class="eh-btn" data-cancel>Cancel</button></div></form>';const form=dialog.querySelector('form');form.querySelector('h2').textContent=item?'Edit News Article':'Publish Team News';form.querySelector('[type=submit]').textContent=item?'Save Changes':'Publish News';form.elements.title.value=item?.title||'';const source=form.elements.content;source.value=item?.content||'';source.dataset.publicNews='true';document.body.append(dialog);mountReportEditor(source);dialog.querySelector('[aria-label="Map & VOD code"]')?.remove();dialog.querySelector('.eh-document').setAttribute('aria-label','News article');dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');button.disabled=true;try{await api('/teams/'+encodeURIComponent(team.id)+'/news'+(item?'/'+encodeURIComponent(item.id):''),item?'PATCH':'POST',Object.fromEntries(new FormData(form)));dialog.close();if(s.team?.id===team.id)await loadDashboardNews(team);notify(item?'News article updated.':'News article published.');}catch(error){status.textContent=error.message;button.disabled=false;}};dialog.showModal();}

function gameThemeId(game){return 'game-'+String(game.id).toLowerCase().replace(/[^a-z0-9-]/g,'-');}
function gameThemePalette(name){
 const palettes=[[/overwatch/i,['#171d28','#222b3a','#2c3748','#f59c1e','#62b9ef']],[/valorant/i,['#101820','#19232e','#243340','#ed4655','#ff8991']],[/rocket\s*league/i,['#0d1728','#172740','#203654','#1776d2','#f6a52c']],[/league\s*of\s*legends|\blol\b/i,['#0b1921','#112831','#1a3940','#96702f','#56c5cb']],[/counter.?strike|\bcs2\b/i,['#191d23','#252b33','#323a44','#ad7828','#efb947']],[/rainbow|siege/i,['#111923','#1c2938','#293b4e','#28688e','#82c9ee']],[/smash/i,['#18181b','#25252a','#33333a','#b92d35','#f19b9e']],[/fortnite/i,['#16142c','#242045','#332b59','#7348bb','#69e7ea']],[/marvel.*rivals/i,['#191a23','#252837','#34384a','#a98a24','#f4d85b']],[/apex/i,['#1c1518','#2c2025','#3d2c32','#b7444a','#eea0a4']],[/call.*duty/i,['#171a15','#252b21','#343d2d','#6b7e42','#c2d392']],[/halo/i,['#111b19','#1c2a26','#2a3c34','#627b3e','#b5d88b']],[/dota/i,['#1c1514','#2d211f','#40312a','#b54735','#edb477']],[/splatoon/i,['#171528','#25203e','#352b53','#7154a8','#b7e54c']]];
 const found=palettes.find(([pattern])=>pattern.test(name));if(found)return found[1];let hash=0;for(const character of name)hash=(hash*31+character.charCodeAt(0))>>>0;return [['#101e26','#1b2e38','#263f4a','#2d7a91','#78d5df'],['#1c1725','#2b2338','#3b304c','#8063a7','#c4a5ee'],['#1e1914','#2e271f','#40372b','#947339','#e5c17d']][hash%3];
}
function supportedThemeGames(){const configured=s.games||[],catalog=[{id:'necc-overwatch',name:'Overwatch 2'},{id:'necc-rivals',name:'Marvel Rivals'},{id:'necc-valorant',name:'Valorant'},{id:'necc-league',name:'League of Legends'},{id:'necc-siege',name:'Rainbow Six Siege'},{id:'necc-cs',name:'Counter-Strike 2'},{id:'necc-rocket',name:'Rocket League'},{id:'necc-smash',name:'Super Smash Bros. Ultimate'}];return [...configured,...catalog.filter(game=>!configured.some(existing=>gameThemePalette(existing.name).join()===gameThemePalette(game.name).join()))];}
function gameThemeName(name){const themes=[[/overwatch/i,'Heroic Horizon'],[/marvel.*rivals/i,'Rival Gold'],[/valorant/i,'Protocol Red'],[/league.*legends|\blol\b/i,'Hextech Legacy'],[/rainbow|siege/i,'Breach & Clear'],[/counter.?strike|\bcs2\b/i,'Dust & Steel'],[/rocket.*league/i,'Overtime'],[/smash/i,'Final Destination'],[/fortnite/i,'Storm Chaser'],[/apex/i,'Outlands'],[/halo/i,'Spartan'],[/call.*duty/i,'Task Force'],[/dota/i,'Ancient Ember'],[/splatoon/i,'Ink Rush']];return themes.find(([pattern])=>pattern.test(name))?.[1]||'Arcade '+name;}
function populateGameThemes(){const fieldset=document.querySelector('.eh-theme-options');if(!fieldset)return;fieldset.querySelectorAll('[data-game-theme]').forEach(el=>el.remove());let style=$('supportedGameThemeStyles');if(!style){style=document.createElement('style');style.id='supportedGameThemeStyles';document.head.append(style);}let rules='';for(const game of supportedThemeGames()){const id=gameThemeId(game),[bg,surface,alt,primary,secondary]=gameThemePalette(game.name);const rgb=primary.slice(1).match(/../g).map(x=>parseInt(x,16)),linear=rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}),luminance=linear[0]*.2126+linear[1]*.7152+linear[2]*.0722,ink=(luminance+.05)/.05>1.05/(luminance+.05)?'#000000':'#ffffff';rules+=':root[data-preset="'+id+'"]{--game-button-ink:'+ink+';--bg:'+bg+';--surface:'+surface+';--surface-alt:'+alt+';--ink:#f3f6fa;--muted:#bcc6d1;--border:'+alt+';--accent:'+secondary+';--accent-bg:'+alt+';--poly-button:'+primary+';--poly-button-hover:'+secondary+';--poly-purple:'+primary+';--poly-blue:'+secondary+';--blue-ink:'+secondary+';--blue-soft:'+alt+';--blue-border:'+secondary+';--shadow:none}';const label=document.createElement('label');label.className='eh-theme-choice';label.dataset.gameTheme=id;const swatch=schEl('span','eh-theme-swatch');swatch.setAttribute('aria-hidden','true');swatch.style.background=bg;swatch.style.borderColor=secondary;swatch.innerHTML='<i></i><b></b><em></em>';swatch.querySelector('i').style.background=surface;swatch.querySelector('b').style.background=primary;swatch.querySelector('em').style.background=secondary;const radio=document.createElement('input');radio.type='radio';radio.name='websiteTheme';radio.value=id;radio.checked=websiteTheme===id;radio.onchange=()=>setWebsiteTheme(id);label.append(swatch,radio,schEl('strong','',gameThemeName(game.name)),schEl('small','','Game-inspired colors'));fieldset.append(label);}style.textContent=rules;applyDeviceTheme();}

populateGameThemes();

$('miniEditProfile').onclick=()=>{setAccountMenu(false);go('settings');setSettingsTab('profile');};
$('miniStatus').onclick=toggleMiniStatus;
async function loadProfileGameStats(uid){const section=$('pdGameStats'),box=$('pdGameStatsBody');if(!section||!box)return;section.hidden=!uid;box.replaceChildren();if(!uid)return;const scope=profileScope();box.textContent='Loading recorded match appearances…';try{const data=await overviewRead('/profile/'+encodeURIComponent(uid)+'/stats');if(!pd.open||pd.dataset.profileUser!==uid||scope!==profileScope())return;box.replaceChildren();const total=schEl('div','eh-profile-match-total');total.append(schEl('strong','',String(data.total||0)),schEl('span','','Matches Played'));box.append(total);for(const provider of ['FACEIT','NECC','Other']){const games=(data.games||[]).filter(g=>(g.provider||'Other')===provider);const group=schEl('section','eh-pd-section');group.append(schEl('h4','',provider+' Games'));if(!games.length)group.append(schEl('p','eh-muted','No recorded matches.'));for(const game of games){const row=schEl('div','eh-profile-game-stat');row.append(schEl('span','',game.game_name),schEl('strong','',String(game.played)));group.append(row);}box.append(group);}box.append(schEl('p','eh-profile-stat-note','Counts recorded attendance or confirmed linked FACEIT match appearances. Matches without either are not counted.'));}catch(error){if(pd.dataset.profileUser===uid&&scope===profileScope())box.textContent='Game statistics are unavailable.';}}

for(const button of document.querySelectorAll('[data-landing-target]'))button.onclick=e=>{e.preventDefault();const target=$(button.dataset.landingTarget);if(!target)return;target.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});if(button.dataset.landingTarget==='guest')$('authSignInTab').focus({preventScroll:true});};


const mapModeLabels={control:'Control',hybrid:'Hybrid',escort:'Escort',push:'Push',flashpoint:'Flashpoint'};
const noteCategories={general:'General Notes',map:'Map Notes',composition:'Hero Compositions',scouting:'Scouting'};
function noteCategoryKey(value){return ['map','composition','scouting'].includes(value)?value:'general';}
function noteTactics(note){let heroes=[];try{heroes=JSON.parse(note.heroes_json||'[]');}catch{}return {map:mapCatalog().find(map=>map.key===note.map_key),heroes:Array.isArray(heroes)?heroes.slice(0,5).map(hero=>typeof hero==='string'?hero:''):[],name:note.composition_name||''};}
function addNoteTacticsFields(form,item,category){
 const fields=schEl('fieldset','eh-note-tactics'),legend=schEl('legend','','Map & Composition');fields.append(legend);
 const mapLabel=schEl('label','','Map'),map=document.createElement('select');map.name='mapKey';map.append(new Option('Any Map / No Map',''));for(const [mode,title]of Object.entries(mapModeLabels)){const group=document.createElement('optgroup');group.label=title;for(const entry of mapCatalog().filter(entry=>entry.mode===mode))group.append(new Option(entry.name,entry.key));map.append(group);}map.value=item.map_key||'';mapLabel.append(map);fields.append(mapLabel);
 const comp=schEl('div','eh-note-composition'),nameLabel=schEl('label','','Composition Name'),name=document.createElement('input');name.name='compositionName';name.maxLength=100;name.placeholder='e.g. Dive · First Point Attack';name.value=item.composition_name||'';nameLabel.append(name);comp.append(nameLabel);
 const slots=schEl('div','eh-note-hero-slots'),heroes=noteTactics(item).heroes;for(let i=0;i<5;i++){const label=schEl('label','','Hero '+(i+1)),hero=document.createElement('input');hero.name='hero'+(i+1);hero.maxLength=50;hero.placeholder=['Tank','Damage','Damage','Support','Support'][i];hero.value=heroes[i]||'';label.append(hero);slots.append(label);}comp.append(slots,schEl('small','eh-muted','Enter the heroes in your composition. Use the editor below for positioning, swaps, and win conditions.'));fields.append(comp);
 const sync=()=>{comp.hidden=category.value!=='composition';name.required=category.value==='composition';slots.querySelector('input').required=category.value==='composition';map.required=category.value==='map';};category.addEventListener('change',sync);sync();(form.querySelector('.eh-word-processor')||form.querySelector('textarea')?.closest('label')||form.querySelector('textarea')).before(fields);
}
function openMapNotes(key){if(!s.team||!canWriteReports(s.team))return;s.noteMap=key;s.noteCategory='';s.reportQuery='';s.reportType='';go('reports');renderReports();}
document.addEventListener('click',event=>{const button=event.target.closest('[data-map-notes]');if(button){button.closest('dialog')?.close();openMapNotes(button.dataset.mapNotes);}});
document.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)&&event.target.matches('[data-map-notes][role=button]')){event.preventDefault();openMapNotes(event.target.dataset.mapNotes);}});
function addComposerFields(form,kind,item={}){if(!form)return;if(kind==='events'){if(form.elements.durationMinutes)return;const label=schEl('label','','Duration (Minutes)'),input=document.createElement('input');input.type='number';input.name='durationMinutes';input.min='15';input.max='720';input.placeholder='Optional · 15–720';input.value=item.duration_minutes||'';label.append(input);(form.querySelector('textarea')?.closest('label')||form.querySelector('.eh-word-processor')||form.querySelector('textarea'))?.before(label);return;}if(form.elements.category)return;const label=schEl('label','','Category'),category=document.createElement('select');category.name='category';for(const [value,title]of Object.entries(noteCategories)){const option=schEl('option','',title);option.value=value;category.append(option);}category.value=noteCategoryKey(item.category);label.append(category);const opponentLabel=schEl('label','','Scouting Opponent'),opponent=document.createElement('input');opponent.name='scoutingOpponent';opponent.maxLength=100;opponent.placeholder='Team or opponent name';opponent.value=item.scouting_opponent||'';opponentLabel.append(opponent);opponentLabel.hidden=category.value!=='scouting';category.onchange=()=>opponentLabel.hidden=category.value!=='scouting';(form.querySelector('textarea')?.closest('label')||form.querySelector('.eh-word-processor')||form.querySelector('textarea'))?.before(label,opponentLabel);addNoteTacticsFields(form,item,category);}
addComposerFields($('eventForm'),'events');addComposerFields($('reportForm'),'reports');
function latestPlayedFaceitRecord(current,history){
 const played=r=>r&&r.wins!=null&&r.losses!=null&&[r.wins,r.losses,r.draws??0].every(v=>Number.isFinite(Number(v))&&Number(v)>=0)&&Number(r.wins)+Number(r.losses)+Number(r.draws??0)>0;
 const seasonNumber=r=>Number(r?.season)||Number(String(r?.label||'').match(/\b(?:s|season\s*)(\d+)\b/i)?.[1]||0);
 const saved=(Array.isArray(history)?history:[]).filter(r=>played(r)&&seasonNumber(r)>0).sort((a,b)=>seasonNumber(b)-seasonNumber(a)||String(b.end_date||'').localeCompare(String(a.end_date||'')))[0];
 if(played(current)&&(!saved||seasonNumber(current)>=seasonNumber(saved)))return current;
 return saved?{...saved,label:['S'+seasonNumber(saved),saved.region,saved.division].filter(Boolean).join(' '),status:'Completed'}:null;
}
function openNeccSeasonHistory(team){
 const dialog=schEl('dialog','eh-dialog eh-panel eh-necc-history-dialog'),head=schEl('header','eh-row'),title=schEl('h2','','NECC Season History'),close=decorateIconAction(schEl('button',''),'Close','close'),body=schEl('section','eh-necc-history-body'),status=schEl('p','eh-muted'),filter=document.createElement('select');
 close.type='button';close.onclick=()=>dialog.close();head.append(title,close);dialog.append(head,schEl('p','eh-muted',team.name),filter,status,body);status.setAttribute('role','status');filter.setAttribute('aria-label','Choose NECC Season');filter.disabled=true;document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
 const scope=profileScope(),current=()=>dialog.open&&profileScope()===scope&&s.team?.id===team.id;let revision=0;
 async function load(key){
  const token=++revision;status.textContent='Loading NECC Results…';body.replaceChildren();filter.disabled=true;
  try{const result=await api('/teams/'+encodeURIComponent(team.id)+'/necc/history'+(key?'?season='+encodeURIComponent(key):''));if(!current()||token!==revision)return;filter.replaceChildren();for(const season of result.seasons||[])filter.append(new Option(season.label+(season.season_key===result.current?' · Current':''),season.season_key));filter.value=result.selected;filter.disabled=false;const r=result.record||{},summary=schEl('div','eh-necc-history-record'),record=schEl('div','eh-faceit-season-record-grid');summary.append(schEl('h3','',r.label||academicSeasonLabel(result.selected)));for(const [label,value]of [['Match Record',Number(r.wins||0)+'–'+Number(r.losses||0)+(Number(r.draws)?'–'+Number(r.draws):'')],['Played',String(r.played||0)]]){const tile=schEl('div','');tile.append(schEl('small','eh-muted',label),schEl('strong','',value));record.append(tile);}summary.append(record);body.append(summary);const games=Array.isArray(result.matches)?result.matches:[];body.append(schEl('h3','','Played Games'));if(!games.length)body.append(schEl('p','eh-muted','No completed NECC matches recorded for this season.'));for(const e of games){const a=Number(e.team_score),b=Number(e.opponent_score),outcome=a>b?'W':a<b?'L':'D',row=schEl('div','eh-faceit-recent-row eh-necc-history-result'),tag=schEl('strong','eh-faceit-outcome',outcome),info=schEl('div','');tag.dataset.outcome=outcome;info.append(schEl('strong','',e.opponent||e.title||'Opponent'),schEl('small','eh-muted',fmt(e.starts_at)));row.append(tag,info,schEl('strong','eh-faceit-recent-score',a+'–'+b));body.append(row);}status.textContent=result.truncated?'Showing the latest 500 results.':'';const schedule=schEl('button','eh-btn tiny','View Season Schedule');schedule.type='button';schedule.onclick=()=>{dialog.close();s.scheduleScope='';s.scheduleNeccSeason=result.selected;s.scheduleProvider='necc';s.scheduleType='match';s.scheduleSearch='';go('schedule');renderSchedule();};body.append(schedule);
  }catch(e){if(current()&&token===revision){status.textContent='Unable to Load NECC Seasons: '+e.message;const retry=schEl('button','eh-btn tiny','Retry');retry.type='button';retry.onclick=()=>void load(key);body.append(retry);filter.disabled=!filter.options.length;}}
 }
 filter.onchange=()=>void load(filter.value);void load();
}
async function loadSeasonDashboard(){
 const team=s.team;
 if(!team){if($('dashSeason')){$('dashSeason').replaceChildren();$('dashSeason').closest('article').hidden=true;}return;}
 let box=$('dashSeason');
 if(box)box.closest('article').hidden=false;
 if(!box){const article=schEl('article','eh-panel eh-overview-card');article.innerHTML='<h2>Season Snapshot</h2><div id="dashSeason"></div>';document.querySelector('.eh-dashboard-grid').append(article);box=$('dashSeason');}
 const seasonCard=box.closest('article');seasonCard.classList.add('hud-season-card');document.querySelector('.eh-dashboard-grid').before(seasonCard);
 const scope=profileScope(),request=Symbol();box.seasonSnapshotRequest=request;box.textContent='Loading season statistics…';
 const current=()=>s.team?.id===team.id&&scope===profileScope()&&box.isConnected&&box.seasonSnapshotRequest===request;
 try{
  const base='/teams/'+encodeURIComponent(team.id);const [data,history]=await Promise.all([overviewRead(base+'/season'),overviewRead(base+'/faceit/history').then(value=>({value,ok:true}),()=>({value:null,ok:false}))]);if(!current())return;
  const formatRecord=r=>r&&r.wins!=null&&r.losses!=null&&Number.isFinite(Number(r.wins))&&Number.isFinite(Number(r.losses))?Number(r.wins)+'–'+Number(r.losses)+(Number(r.draws)?'–'+Number(r.draws):''):'—';
  box.replaceChildren(schEl('p','eh-muted',(data.season||'Current Season')+' · '+team.name));
  const metrics=schEl('div','eh-season-metrics');
  function metric(value,label,detail,action){const item=schEl('div','');const copy=schEl('small','',label);item.append(schEl('strong','',value),copy);if(detail)item.append(schEl('small','eh-muted',detail));if(action){const open=schEl('button','eh-season-history-link','');open.type='button';open.textContent='›';open.title='View NECC Season History';open.setAttribute('aria-label','View NECC Season History');open.onclick=action;item.classList.add('eh-season-interactive');item.append(open);}metrics.append(item);}
  metric(formatRecord(data.neccRecord),'NECC Record',data.neccRecord?(data.season||'Current academic season'):'Provider statistics unavailable',()=>openNeccSeasonHistory(team));
  const faceit=latestPlayedFaceitRecord(data.faceitRecord,history.value?.items);
  metric(formatRecord(faceit),'FACEIT Record',faceit?[faceit.label,faceit.status].filter(Boolean).join(' · '):history.ok?'No Played Season':'Season History Unavailable');
  metric(data.attendanceRate==null?'—':data.attendanceRate+'%','Attendance');
  metric(String(data.practiceHours||0),'Practice Hours');
  box.append(metrics,schEl('small','eh-muted','NECC: Current Academic Season · FACEIT: Latest Played Season. Attendance excludes excused and unrecorded entries. Practice hours use scheduled durations'+(data.unknownDurations?' · '+data.unknownDurations+(data.unknownDurations===1?' session has':' sessions have')+' no duration.':'.')));
 }catch{if(current())box.textContent='Season statistics are unavailable.';}
}
const moderationButton=schEl('button','eh-btn tiny','Account Restrictions');moderationButton.id='accountModeration';moderationButton.type='button';moderationButton.hidden=true;document.querySelector('[data-panel="members"]>.eh-heading').append(moderationButton);moderationButton.onclick=openAccountModeration;
async function openAccountModeration(){if(!admin())return;const dialog=document.createElement('dialog');dialog.className='eh-dialog eh-panel eh-editor eh-coordination';dialog.innerHTML='<h2>Account Restrictions</h2><p class="eh-muted">Account restrictions block EsportsHub access. Remove also clears team and role assignments while preserving authored records.</p><form><label>Account<select name="userId" required></select></label><label>Action<select name="action"><option value="block">Block Account</option><option value="remove">Remove Memberships & Block</option><option value="unblock">Restore Account Access</option></select></label><label>Reason<textarea name="reason" maxlength="300" required></textarea></label><label class="eh-inline-check"><input type="checkbox" required> I reviewed this account and the selected action.</label><button type="submit" class="eh-btn">Apply Restriction</button></form><p role="status">Loading…</p><button type="button" class="eh-btn" data-close>Close</button>';document.body.append(dialog);dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.showModal();const form=dialog.querySelector('form'),status=dialog.querySelector('[role=status]');form.onsubmit=e=>e.preventDefault();try{const data=await api('/admin/moderation');status.textContent='Select an account and action.';for(const account of data.accounts.filter(u=>u.id!==s.me.user.id)){const option=schEl('option','',account.name+(account.blocked_at?' · Restricted':''));option.value=account.id;form.elements.userId.append(option);}form.elements.action.onchange=()=>{form.elements.reason.required=form.elements.action.value!=='unblock';};form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('[type=submit]');button.disabled=true;try{await api('/admin/moderation/'+encodeURIComponent(form.elements.userId.value),'POST',{action:form.elements.action.value,reason:form.elements.reason.value});status.textContent='Account access updated.';form.querySelector('[type=checkbox]').checked=false;}catch(error){status.textContent=error.message;}finally{button.disabled=false;}};}catch(error){status.textContent=error.message;}}

$('inviteTeam').addEventListener('change',()=>{const t=s.teams.find(t=>t.id===$('inviteTeam').value),allowedStaff=t&&managesTeam(t);for(const option of $('inviteForm').elements.role.options){const allowed=admin()||(!['admin','game_manager'].includes(option.value)&&(allowedStaff||option.value==='guest'));option.hidden=!allowed;option.disabled=!allowed;}if($('inviteForm').elements.role.selectedOptions[0]?.disabled)$('inviteForm').elements.role.value='guest';});


function accountMenuPlacement(anchor,width,height){const gap=8,edge=12,available=Math.max(80,anchor.top-gap-edge);return {left:Math.max(edge,Math.min(anchor.left,width-Math.min(350,width-edge*2)-edge)),bottom:Math.max(edge,height-anchor.top+gap),maxHeight:available,width:Math.min(350,width-edge*2)};}
function positionAccountMenu(){const menu=$('accountDropup'),trigger=$('openSelfProfile');if(!menu||menu.classList.contains('hidden'))return;const rect=trigger.getBoundingClientRect();if(trigger.closest('.top-actions')){Object.assign(menu.style,{position:'fixed',top:(rect.bottom+10)+'px',bottom:'auto',right:'12px',left:'auto',width:Math.min(350,window.innerWidth-24)+'px',maxHeight:Math.max(100,window.innerHeight-rect.bottom-22)+'px'});return;}const placement=accountMenuPlacement(rect,window.innerWidth,window.innerHeight);Object.assign(menu.style,{position:'fixed',top:'auto',right:'auto',left:placement.left+'px',bottom:placement.bottom+'px',width:placement.width+'px',maxHeight:placement.maxHeight+'px'});}
window.addEventListener('resize',positionAccountMenu);window.addEventListener('scroll',positionAccountMenu,true);if(typeof ResizeObserver!=='undefined'){const miniAnchorObserver=new ResizeObserver(positionAccountMenu);miniAnchorObserver.observe($('openSelfProfile'));}
function updateMiniPresence(presence){$('miniStatusLabel').textContent=presenceLabel(presence);$('miniStatus').dataset.presence=presence;const badge=$('accountMiniProfile').querySelector('.eh-presence-label'),dot=$('accountMiniProfile').querySelector('.eh-mini-avatar-presence');if(badge){badge.textContent=presenceLabel(presence);badge.dataset.presence=presence;}if(dot)dot.dataset.presence=presence;}
function toggleMiniStatus(){const existing=$('miniStatusOptions'),button=$('miniStatus');if(existing){existing.remove();$('accountDropup').classList.remove('eh-status-expanded');button.setAttribute('aria-expanded','false');positionAccountMenu();return;}const options=schEl('div','eh-mini-status-options');options.id='miniStatusOptions';options.setAttribute('role','group');options.setAttribute('aria-label','Choose your status');const message=schEl('p','eh-mini-status-message');message.setAttribute('role','status');for(const [value,label,description]of [['online','Online','Automatically away when inactive'],['idle','Away','Show that you are away'],['dnd','Do Not Disturb','Show that you do not want to be disturbed'],['invisible','Invisible','Appear offline to other members']]){const choice=schEl('button','eh-mini-status-choice');choice.type='button';choice.dataset.presence=value==='invisible'?'offline':value;choice.setAttribute('aria-pressed',String(value===($('accountDropup').dataset.presencePreference||'online')));const dot=schEl('span','eh-mini-status-dot');dot.setAttribute('aria-hidden','true');const text=schEl('span','');text.append(schEl('strong','',label),schEl('small','',description));choice.append(dot,text);choice.onclick=async()=>{const uid=s.me?.user.id;if(!uid)return;options.querySelectorAll('button').forEach(b=>b.disabled=true);message.textContent='Saving status…';try{const result=await api('/me/presence-preference','PATCH',{presence:value});if(s.me?.user.id!==uid)return;updateCachedProfile(uid,{presence:result.presence,customization:{presence:value}});loadedCustomization={...loadedCustomization,presence:value};$('pfPresence').value=value;$('accountDropup').dataset.presencePreference=value;updateMiniPresence(result.presence);options.remove();$('accountDropup').classList.remove('eh-status-expanded');button.setAttribute('aria-expanded','false');button.focus();if(pd.open&&pd.dataset.profileUser===uid){$('pdPresence').textContent=presenceLabel(result.presence);$('pdPresence').dataset.presence=result.presence;}}catch(error){message.textContent=error.message;options.querySelectorAll('button').forEach(b=>b.disabled=false);}};options.append(choice);}options.append(message);button.after(options);$('accountDropup').classList.add('eh-status-expanded');button.setAttribute('aria-expanded','true');positionAccountMenu();$('accountDropup').scrollTop=0;}
$('miniStatus').setAttribute('aria-expanded','false');$('miniStatus').setAttribute('aria-controls','miniStatusOptions');


function initializeReportComposer(){const old=$('reportComposer'),form=$('reportForm'),launch=schEl('div','eh-report-composer');launch.id='reportComposer';const button=schEl('button','eh-btn hud-primary','+ New Note');button.type='button';button.id='newVodReport';button.onclick=()=>openReportComposer('vod');launch.append(button);const dialog=document.createElement('dialog');dialog.id='reportComposerDialog';dialog.className='eh-dialog eh-panel eh-news-editor eh-report-editor-dialog';dialog.setAttribute('aria-labelledby','reportComposerTitle');const header=schEl('div','eh-row');const heading=schEl('h2','','New Note');heading.id='reportComposerTitle';const close=schEl('button','eh-btn tiny','Close');close.type='button';close.onclick=()=>dialog.close();header.append(heading,close);const context=schEl('p','eh-muted');context.id='reportComposerContext';dialog.append(header,context);form.querySelector('h3').hidden=true;const publish=form.querySelector(':scope > button');publish.type='submit';publish.textContent='Publish Note';form.elements.title.maxLength=140;form.elements.content.maxLength=8000;const typeLabel=schEl('label','','Session Type');form.elements.type.before(typeLabel);typeLabel.append(form.elements.type);const titleLabel=schEl('label','','Title');form.elements.title.before(titleLabel);titleLabel.append(form.elements.title);dialog.append(form);const cancel=schEl('button','eh-btn','Cancel');cancel.type='button';cancel.onclick=()=>dialog.close();form.append(cancel);const status=schEl('p','eh-muted');status.id='reportComposerStatus';status.setAttribute('role','status');form.append(status);form.addEventListener('submit',()=>{status.textContent='Publishing…';});form.addEventListener('input',()=>status.textContent='');dialog.addEventListener('close',()=>{status.textContent='';});document.body.append(dialog);old.replaceWith(launch);}
function openReportComposer(type='vod'){if(!s.team||!canWriteReports(s.team)){notify('Select an assigned team to write a note.',true);return false;}const form=$('reportForm'),hasDraft=!!(form.elements.title.value.trim()||form.elements.content.value.trim());if(hasDraft&&s.reportComposerTeam&&s.reportComposerTeam.id!==s.team.id){notify('Your note draft belongs to '+s.reportComposerTeam.name+'. Return to that team to finish it.',true);return false;}s.reportComposerTeam=s.team;if(!hasDraft){form.elements.type.value=type;form.elements.mapKey.value=s.noteMap||'';form.elements.category.value=s.noteCategory?noteCategoryKey(s.noteCategory):(s.noteMap?'map':'general');form.elements.category.dispatchEvent(new Event('change'));}form.classList.remove('hidden');$('reportComposerTitle').textContent=form.elements.type.value==='vod'?'New Note':'New Team Note';$('reportComposerContext').textContent=s.team.name+' · '+s.team.game_name+' · Shared with your team';$('reportComposerStatus').textContent='';const dialog=$('reportComposerDialog');if(!dialog.open)dialog.showModal();form.elements.title.focus({preventScroll:true});dialog.scrollTop=0;return true;}
initializeReportComposer();


function initializeOrganizationDirectory(){const panel=document.querySelector('[data-org-panel="general"]'),directory=schEl('div','eh-organization-directory');directory.id='organizationDirectory';panel.prepend(directory);}
function teamOrderMove(teams,gameId,teamId,direction){const visible=teams.filter(t=>!gameId||t.game_id===gameId),at=visible.findIndex(t=>t.id===teamId),next=at+direction;if(at<0||next<0||next>=visible.length)return null;const ids=teams.map(t=>t.id),a=ids.indexOf(teamId),b=ids.indexOf(visible[next].id);[ids[a],ids[b]]=[ids[b],ids[a]];return ids;}
function renderOrganizationDirectory(){
 const box=$('organizationDirectory');if(!box)return;const managed=s.games.filter(game=>managesGame(game.id));box.hidden=!admin()&&!managed.length;if(box.hidden)return;box.replaceChildren();
 const teams=schEl('article','eh-panel eh-org-teams'),games=schEl('article','eh-panel eh-org-games'),head=schEl('div','eh-row'),filter=document.createElement('select');filter.setAttribute('aria-label','Filter Teams by Game');filter.append(Object.assign(schEl('option','','All Games'),{value:''}));for(const game of managed)filter.append(Object.assign(schEl('option','',game.name),{value:game.id}));filter.value=s.organizationGame||'';filter.onchange=()=>{s.organizationGame=filter.value;renderOrganizationDirectory();};head.append(schEl('h2','','Teams'),filter);const addTeam=schEl('button','eh-btn tiny','Add Team');addTeam.type='button';addTeam.onclick=()=>openOrganizationComposer('team');head.append(addTeam);teams.append(head,schEl('p','eh-muted','Use the arrows to set team order. Filter by game to arrange its teams independently.'));
 const list=schEl('div','eh-organization-team-list');list.id='organizationTeamList';const visible=s.teams.filter(t=>managesGame(t.game_id)&&(!s.organizationGame||t.game_id===s.organizationGame));for(const [index,team]of visible.entries()){const row=schEl('div','eh-org-team-row');row.dataset.teamId=team.id;const identity=schEl('div','eh-org-team-identity');identity.append(schEl('strong','',team.name),schEl('small','eh-muted',team.game_name));row.append(identity);if(admin()){const order=schEl('div','hud-order-actions');for(const [direction,label]of [[-1,'Move Up'],[1,'Move Down']]){const button=schEl('button','eh-btn tiny',direction<0?'↑':'↓');button.type='button';button.setAttribute('aria-label',label+' '+team.name);button.disabled=!!s.teamOrderSaving||(direction<0?index===0:index===visible.length-1);button.onclick=()=>{const ids=teamOrderMove(s.teams,s.organizationGame,team.id,direction);if(ids)void saveTeamArrangement(ids,team.id);};order.append(button);}row.append(order);}const remove=schEl('button','eh-btn tiny eh-org-delete','Delete Team');remove.type='button';remove.disabled=!!s.teamOrderSaving;remove.onclick=()=>confirmOrganizationDelete('team',team);row.append(remove);list.append(row);}if(!visible.length)list.append(schEl('p','eh-muted','No teams in this game. Create one below.'));teams.append(list);
 const gameHead=schEl('div','eh-row');gameHead.append(schEl('h2','','Games'));if(admin()){const addGame=schEl('button','eh-btn tiny','Add Game');addGame.type='button';addGame.onclick=()=>openOrganizationComposer('game');gameHead.append(addGame);}games.append(gameHead);for(const game of managed){const row=schEl('div','eh-org-game-row'),identity=schEl('div',''),count=s.teams.filter(t=>t.game_id===game.id).length;identity.append(schEl('strong','',game.name),schEl('small','eh-muted',count+' Active Teams'));row.append(identity);if(admin()){const remove=schEl('button','eh-btn tiny eh-org-delete','Delete Game');remove.type='button';remove.disabled=count>0;remove.title=count?'Delete the active teams in this game first':'Move this game to Trash';remove.onclick=()=>confirmOrganizationDelete('game',game);row.append(remove);}games.append(row);}box.append(teams,games);const trash=document.createElement('details');trash.className='eh-panel eh-org-trash';trash.append(schEl('summary','','Deleted Teams & Games'));const contents=schEl('div','');trash.append(contents);trash.ontoggle=()=>{if(trash.open)void loadOrganizationTrash(contents);};box.append(trash);
}
function confirmOrganizationDelete(kind,item){const dialog=document.createElement('dialog');dialog.className='eh-dialog eh-panel eh-editor eh-coordination eh-org-delete-dialog';dialog.innerHTML='<form><h2></h2><p data-explanation></p><label>Type the name to confirm<input name="name" autocomplete="off" required></label><p role="status"></p><div class="eh-row"><button type="submit" class="eh-btn eh-org-delete" disabled>Delete</button><button type="button" class="eh-btn" data-cancel>Cancel</button></div></form>';const form=dialog.querySelector('form'),submit=form.querySelector('[type=submit]'),status=form.querySelector('[role=status]');dialog.querySelector('h2').textContent=kind==='team'?'Are you sure you want to delete this team?':'Are you sure you want to delete this game?';dialog.querySelector('[data-explanation]').textContent=kind==='team'?item.name+' will disappear from team selection, dashboards, and scheduling. Its records are retained in Deleted Teams & Games, where an authorized manager can restore it.':item.name+' will be moved to Deleted Teams & Games. An administrator can restore it later.';form.elements.name.oninput=()=>submit.disabled=form.elements.name.value!==item.name;dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();form.onsubmit=async e=>{e.preventDefault();if(submit.disabled)return;submit.disabled=true;status.textContent='Deleting…';try{await api('/'+(kind==='team'?'teams':'games')+'/'+encodeURIComponent(item.id),'DELETE',{name:form.elements.name.value});overviewReads.clear();await refresh();dialog.close();go('matchsync');notify((kind==='team'?'Team':'Game')+' moved to Trash.');}catch(error){status.textContent=error.message;submit.disabled=false;}};}
async function loadOrganizationTrash(box){box.textContent='Loading deleted items…';try{const rows=await api('/organization/trash');if(!box.isConnected)return;box.replaceChildren();for(const item of rows){const row=schEl('div','eh-org-game-row'),identity=schEl('div','');identity.append(schEl('strong','',item.name),schEl('small','eh-muted',roleLabel(item.kind)+' · Deleted '+fmt(item.deleted_at)));const restore=schEl('button','eh-btn tiny','Restore');restore.type='button';restore.onclick=async()=>{restore.disabled=true;try{await api('/organization/trash/'+item.kind+'/'+encodeURIComponent(item.entity_id)+'/restore','POST',{});overviewReads.clear();await refresh();go('matchsync');notify(item.name+' restored.');}catch(error){const status=schEl('p','eh-muted',error.message);row.append(status);restore.disabled=false;}};row.append(identity,restore);box.append(row);}if(!rows.length)box.append(schEl('p','eh-muted','No deleted teams or games.'));}catch(error){box.textContent=error.message;}}
initializeOrganizationDirectory();



function mapCatalog(){return (window.EsportsHubMaps||[]).filter(map=>!['clash','assault'].includes(map.mode));}
function mapNameToken(value){return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');}
function legacyPoolKeys(text){const tokens=String(text||'').split(/[\n,;]+/).map(mapNameToken);return mapCatalog().filter(map=>[map.name,...(map.aliases||[])].some(name=>tokens.includes(mapNameToken(name)))).map(map=>map.key);}
function mapPhoto(map){const image=document.createElement('img');image.src=new URL(map.image,routes.root).href;image.alt=map.name;image.loading='lazy';image.decoding='async';image.draggable=false;return image;}
function mapPoolSetTabs(team,pool,resources,box,current){
 const tabs=schEl('div','eh-map-set-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Map Pool Sets');
 for(const set of pool.sets){const button=schEl('button','eh-map-set-choice',set.name);button.type='button';button.setAttribute('aria-pressed',String(set.id===pool.id));button.onclick=()=>{(s.mapSetSelections??={})[team.game_id]=set.id;void renderMapPoolGallery(box,team,resources,current,pool);};tabs.append(button);}
 if(canEditMapPool(team)&&pool.sets.length<3){const add=schEl('button','eh-map-set-add');add.type='button';decorateIconAction(add,'Add Map Pool Set','add');add.onclick=()=>openMapPoolEditor(team,{...pool,id:crypto.randomUUID(),name:'',keys:[],restrictions:{},isNew:true},resources);tabs.append(add);}return tabs;
}
async function renderMapPoolGallery(box,team,resources,current=()=>s.team?.id===team.id,cached=null){box.textContent='Loading map pool…';try{const base=cached||await api('/teams/'+encodeURIComponent(team.id)+'/map-pool');if(!box.isConnected||!current())return;const sets=base.sets?.length?base.sets:[{id:'default',name:'Main Pool',keys:Array.isArray(base.keys)?base.keys:legacyPoolKeys(resources.mapPool),restrictions:base.restrictions||{}}],active=sets.find(set=>set.id===s.mapSetSelections?.[team.game_id])||sets[0],pool={...base,...active,sets};const keys=pool.keys,catalog=mapCatalog();renderDashboardMapPool(team,keys,pool.restrictions||{});const dashboardHeader=$('dashMapPoolCard')?.querySelector(':scope>.eh-row');dashboardHeader?.querySelector('[data-edit-map-pool]')?.remove();if(dashboardHeader&&canEditMapPool(team)){const edit=schEl('button','eh-btn tiny','Edit Map Pool');edit.type='button';edit.dataset.editMapPool='true';decorateIconAction(edit,'Edit Map Pool');edit.onclick=()=>openMapPoolEditor(team,pool,resources);dashboardHeader.append(edit);}if(dashboardHeader){dashboardHeader.parentElement.querySelector(':scope>.eh-map-set-tabs')?.remove();dashboardHeader.after(mapPoolSetTabs(team,pool,resources,box,current));}box.replaceChildren();const header=schEl('div','eh-map-pool-heading');header.append(schEl('h2','','Map Pool'));if(canEditMapPool(team)){const edit=schEl('button','eh-btn tiny','Edit Map Pool');edit.type='button';decorateIconAction(edit,'Edit Map Pool');edit.onclick=()=>openMapPoolEditor(team,pool,resources);header.append(edit);}box.append(header,mapPoolSetTabs(team,pool,resources,box,current));if(!keys.some(key=>catalog.some(map=>map.key===key)))box.append(schEl('p','eh-muted','No active maps selected yet.'));box.append(schEl('p','eh-muted','Shared across all '+team.game_name+' teams.'));const groups=schEl('div','eh-map-gallery-groups');for(const [mode,label]of Object.entries(mapModeLabels)){const maps=keys.map(key=>catalog.find(map=>map.key===key)).filter(map=>map?.mode===mode);if(!maps.length)continue;const group=schEl('section','eh-map-gallery-category');const modeTitle=schEl('h4','',label);modeTitle.append(schEl('span','eh-map-mode-count',String(maps.length)));group.append(modeTitle);const grid=schEl('div','eh-map-photo-grid');for(const map of maps){const card=schEl('figure','eh-map-photo-card');card.append(mapPhoto(map),schEl('figcaption','',map.name+(map.rotationStatus?' · '+map.rotationStatus:'')));if(canWriteReports(team)){const note=schEl('button','eh-map-note-action');note.type='button';note.dataset.mapNotes=map.key;note.title='Notes for '+map.name;note.setAttribute('aria-label',note.title);note.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5A3.375 3.375 0 0 0 10.125 2.25H8.25m0 12h7.5m-7.5 3h3.75M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"/></svg>';card.append(note);}const restriction=mapRestrictionLabel(pool.restrictions?.[map.key]);if(restriction){const marker=schEl('button','eh-map-restriction-marker');marker.type='button';decorateIconAction(marker,map.name+': '+restriction,'restricted');marker.dataset.mapRestriction=map.name+': '+restriction;card.append(marker);}grid.append(card);}group.append(grid);groups.append(group);}box.append(groups);if(resources.mapPoolLegacyText){const original=document.createElement('details');original.append(schEl('summary','','Previous Map Pool Text'),schEl('p','eh-resource-maps',resources.mapPoolLegacyText));box.append(original);}}catch(error){if(box.isConnected&&current())box.textContent='Could not load map pool: '+error.message;}}
function openMapPoolEditor(team,pool,resources){if(!canEditMapPool(team))return;const catalog=mapCatalog(),restrictions={...pool.restrictions},inactiveKeys=pool.keys.filter(key=>!catalog.some(map=>map.key===key)),chosen=new Set(pool.keys.filter(key=>catalog.some(map=>map.key===key))),dialog=document.createElement('dialog');dialog.className='eh-dialog eh-panel eh-map-pool-editor eh-coordination';dialog.setAttribute('aria-labelledby','mapPoolEditorTitle');dialog.innerHTML='<header><div class="eh-row"><div><span class="eh-kicker">MAP ROTATION / EDITOR</span><h2 id="mapPoolEditorTitle">Edit Map Pool</h2></div><button type="button" class="eh-btn tiny" data-close aria-label="Close map pool editor">Close</button></div><p data-team></p><p class="eh-muted">Drag maps into their mode row. Drag them back to All Maps to remove them. You can also click a map to add or remove it.</p></header><div class="eh-map-tier-board" data-board></div><section class="eh-map-library"><div class="eh-map-library-heading"><h3>Available Maps</h3><div class="eh-map-library-filters"><select aria-label="Filter map mode" data-mode><option value="">All Modes</option></select><input type="search" placeholder="Find a map" aria-label="Find a map"></div></div><div class="eh-map-bank" data-map-zone="bank"></div></section><footer><span data-count></span><p role="status"></p><div class="eh-row"><button type="button" class="eh-btn" data-cancel>Cancel</button><button type="button" class="eh-btn" data-save>Save Map Pool</button></div></footer>';dialog.querySelector('[data-team]').textContent=team.game_name+' · Shared across all teams playing this game';const nameLabel=schEl('label','eh-map-set-name','Map Pool Set Name'),nameInput=schEl('input','');nameInput.type='text';nameInput.maxLength=40;nameInput.value=pool.name||'';nameInput.placeholder='e.g. NECC or FACEIT';nameInput.required=true;nameInput.setAttribute('aria-label','Map Pool Set Name');nameLabel.append(nameInput);dialog.querySelector('header').append(nameLabel);if(pool.isNew)dialog.querySelector('#mapPoolEditorTitle').textContent='New Map Pool Set';const board=dialog.querySelector('[data-board]'),bank=dialog.querySelector('[data-map-zone=bank]'),search=dialog.querySelector('input[type=search]'),status=dialog.querySelector('[role=status]'),save=dialog.querySelector('[data-save]');let saving=false,dragged=false;const modeFilter=dialog.querySelector('[data-mode]');for(const [value,label]of Object.entries(mapModeLabels)){const option=document.createElement('option');option.value=value;option.textContent=label;modeFilter.append(option);}modeFilter.onchange=()=>draw();dialog.querySelector('[data-close]').onclick=()=>dialog.close();
 const toggle=map=>{if(saving)return;chosen.has(map.key)?chosen.delete(map.key):chosen.add(map.key);draw();};
 const makeCard=map=>{const card=schEl('div','eh-map-tile');card.dataset.mapKey=map.key;const select=schEl('button','eh-map-tile-select');select.type='button';select.setAttribute('aria-label',(chosen.has(map.key)?'Remove ':'Add ')+map.name);select.setAttribute('aria-pressed',String(chosen.has(map.key)));select.append(mapPhoto(map),schEl('strong','',map.name));select.disabled=saving;select.onclick=()=>{if(dragged){dragged=false;return;}toggle(map);};card.append(select);const grip=schEl('button','eh-map-grip','⠿');grip.type='button';grip.setAttribute('aria-label','Drag '+map.name);grip.disabled=saving;card.append(grip);if(map.legacy)card.append(schEl('small','eh-map-legacy','Legacy'));if(chosen.has(map.key)){const label=schEl('label','eh-map-date-label','Available From (Eastern)');const date=document.createElement('input');date.type='date';date.value=restrictions[map.key]||'';date.disabled=saving;date.setAttribute('aria-label',map.name+' available from');date.oninput=()=>{if(date.value)restrictions[map.key]=date.value;else delete restrictions[map.key];};label.append(date);card.append(label);}card.onpointerdown=e=>{if(e.target.closest('input,label'))return;if(saving||e.button!==0||(e.pointerType==='touch'&&e.target!==grip))return;if(e.target===grip)e.preventDefault();beginPoolMapDrag(e,card,dialog,(zone,moved)=>{dragged=moved;if(moved)setTimeout(()=>dragged=false,0);if(!zone||!moved)return;if(zone==='bank')chosen.delete(map.key);else if(zone===map.mode)chosen.add(map.key);else{status.textContent=map.name+' belongs in '+mapModeLabels[map.mode]+'.';return;}status.textContent='';draw();});};return card;};
 function draw(){board.replaceChildren();for(const [mode,label]of Object.entries(mapModeLabels)){const row=schEl('section','eh-map-tier-row'),heading=schEl('h3','',label),zone=schEl('div','eh-map-tier-zone');zone.dataset.mapZone=mode;const maps=[...chosen].map(key=>catalog.find(map=>map.key===key)).filter(map=>map?.mode===mode);for(const map of maps)zone.append(makeCard(map));heading.append(schEl('span','eh-map-mode-count',String(maps.length)));if(!maps.length)zone.append(schEl('span','eh-map-drop-hint','Drop '+label.toLowerCase()+' maps here'));row.append(heading,zone);board.append(row);}bank.replaceChildren();const query=mapNameToken(search.value),available=catalog.filter(map=>!chosen.has(map.key)&&(!modeFilter.value||map.mode===modeFilter.value)&&(!query||[map.name,...(map.aliases||[])].some(name=>mapNameToken(name).includes(query))));for(const map of available)bank.append(makeCard(map));if(!available.length)bank.append(schEl('p','eh-muted',query?'No maps match your search.':'All maps are in the pool.'));dialog.querySelector('[data-count]').textContent=chosen.size+' map'+(chosen.size===1?'':'s')+' selected';}
 search.oninput=draw;dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);draw();dialog.showModal();save.onclick=async()=>{if(saving)return;const name=nameInput.value.trim();if(!name){status.textContent='Enter a name for this map pool set.';nameInput.focus();return;}if(pool.sets.some(set=>set.id!==pool.id&&set.name.toLowerCase()===name.toLowerCase())){status.textContent='Use a different name for each map pool set.';nameInput.focus();return;}saving=true;save.disabled=true;nameInput.disabled=true;search.disabled=true;modeFilter.disabled=true;draw();status.textContent='Saving…';try{const next={id:pool.id,name,keys:[...chosen,...inactiveKeys],restrictions:Object.fromEntries(Object.entries(restrictions).filter(([key])=>chosen.has(key)||inactiveKeys.includes(key)))},sets=pool.isNew?[...pool.sets,next]:pool.sets.map(set=>set.id===pool.id?next:set);await api('/teams/'+encodeURIComponent(team.id)+'/map-pool','PUT',{sets,revision:pool.revision});(s.mapSetSelections??={})[team.game_id]=pool.id;dialog.close();if(s.team?.id===team.id)await loadTeamResources(team);notify('Map pool saved for all '+team.game_name+' teams.');}catch(error){status.textContent=error.message;saving=false;save.disabled=false;nameInput.disabled=false;search.disabled=false;modeFilter.disabled=false;draw();}};
}
function beginPoolMapDrag(event,card,dialog,done){const pointerId=event.pointerId,startX=event.clientX,startY=event.clientY;let moved=false,ghost=null,highlight=null,frame=null,lastY=event.clientY;const autoScroll=()=>{if(!moved)return;const r=dialog.getBoundingClientRect();if(lastY<r.top+70)dialog.scrollTop-=10;else if(lastY>r.bottom-70)dialog.scrollTop+=10;frame=requestAnimationFrame(autoScroll);};const clear=()=>{document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',cancel);dialog.removeEventListener('close',cancel);if(frame!==null)cancelAnimationFrame(frame);ghost?.remove();highlight?.classList.remove('eh-map-drop-active');};const move=e=>{if(e.pointerId!==pointerId)return;if(!moved&&Math.hypot(e.clientX-startX,e.clientY-startY)<7)return;e.preventDefault();if(!moved){moved=true;ghost=card.cloneNode(true);ghost.className='eh-map-tile eh-map-drag-ghost';dialog.append(ghost);frame=requestAnimationFrame(autoScroll);}lastY=e.clientY;ghost.style.left=(e.clientX+12)+'px';ghost.style.top=(e.clientY-24)+'px';const zone=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-map-zone]');if(zone!==highlight){highlight?.classList.remove('eh-map-drop-active');highlight=zone;highlight?.classList.add('eh-map-drop-active');}};const up=e=>{if(e.pointerId!==pointerId)return;const zone=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-map-zone]');clear();done(zone?.dataset.mapZone,moved);};const cancel=()=>{clear();done(null,false);};document.addEventListener('pointermove',move,{passive:false});document.addEventListener('pointerup',up);document.addEventListener('pointercancel',cancel);dialog.addEventListener('close',cancel);}

function openDashboardMaps(){
 if(!s.team)return;const team=s.team,dialog=schEl('dialog','eh-dialog eh-panel eh-dashboard-maps-dialog'),header=schEl('header','eh-row'),close=schEl('button','eh-btn tiny','Close');close.type='button';close.onclick=()=>dialog.close();header.append(schEl('h2','',team.name+' · Map Pool'),close);const box=schEl('div','eh-map-pool-gallery');dialog.append(header,box);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
 // Render a read-only copy. Editing remains in the scoped team resources controls.
 const gallery=$('teamMapPoolBody')?.querySelector('.eh-map-pool-gallery');if(gallery&&gallery.querySelector('.eh-map-gallery-groups')){for(const child of gallery.children)if(!child.classList.contains('eh-map-pool-heading')&&!child.classList.contains('eh-map-set-tabs'))box.append(child.cloneNode(true));}else box.append(schEl('p','eh-muted','Map pool is loading. Close this window and try again shortly.'));
}
function renderDashboardMapPool(team,keys,restrictions={}){
 const box=$('dashMapPool'),card=$('dashMapPoolCard');if(!box||!card||s.team?.id!==team.id)return;box.replaceChildren();card.classList.toggle('hidden',dashboardTier()==='guest');if(dashboardTier()==='guest')return;const catalog=mapCatalog();
 if(!keys.some(key=>catalog.some(map=>map.key===key))){box.append(schEl('p','eh-muted','No active maps selected yet.'));return;}
 for(const [mode,label]of Object.entries(mapModeLabels)){
  const maps=keys.map(key=>catalog.find(map=>map.key===key)).filter(map=>map?.mode===mode);if(!maps.length)continue;
  const group=schEl('section','eh-dashboard-map-mode'),heading=schEl('h3','eh-dashboard-map-heading'),icon=schEl('span','eh-map-mode-icon');icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">'+vodModePaths()[mode]+'</svg>';heading.append(icon,schEl('span','',label));group.append(heading);
  const tiles=schEl('div','eh-dashboard-map-tiles');for(const map of maps){const entry=schEl('div','eh-dashboard-map-entry'),badge=schEl('span','eh-roster-role-tag hud-role-chip is-starter eh-dashboard-map-label',map.name),restriction=mapRestrictionLabel(restrictions[map.key]);entry.title=[map.name,map.rotationStatus,restriction].filter(Boolean).join(' · ');entry.append(badge);if(canWriteReports(team)){badge.tabIndex=0;badge.setAttribute('role','button');badge.setAttribute('aria-label','Notes for '+map.name);badge.dataset.mapNotes=map.key;}if(map.rotationStatus)entry.append(schEl('small','eh-muted',map.rotationStatus));if(restriction)entry.append(schEl('small','eh-map-restriction',restriction));tiles.append(entry);}group.append(tiles);box.append(group);
 }
 box.append(schEl('small','eh-muted','Shared across '+team.game_name+' teams'));
}

function mapRestrictionLabel(date){if(!date)return '';const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());return date>today?'Restricted · Available '+new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric'}):'';}


function openEventComposer(){
 const team=s.team;if(!team||!canCreateEvents(team))return;const globalOption=$('eventForm').elements.type.querySelector('[value=esports]');globalOption.hidden=!canCreateEsportsEvent();if(globalOption.hidden&&$('eventForm').elements.type.value==='esports')$('eventForm').elements.type.value='practice';const dialog=$('eventComposerDialog');if(!dialog)return;s.eventComposerTeam=team;$('eventComposerContext').textContent=team.name+' · '+team.game_name+' · Times in Eastern Time';$('eventComposerStatus').textContent='';$('scheduleCreate').open=true;$('scheduleCreate').classList.remove('hidden');$('eventForm').classList.remove('hidden');if(!dialog.open)dialog.showModal();$('eventForm').elements.title.focus();
}
function initializeEventComposer(){
 const form=$('eventForm'),details=$('scheduleCreate');if(!form||!details)return;
 const dialog=schEl('dialog','eh-dialog eh-panel eh-news-editor eh-event-editor-dialog eh-coordination');dialog.id='eventComposerDialog';dialog.setAttribute('aria-labelledby','eventComposerTitle');const header=schEl('header','eh-row'),title=schEl('h2','','Create Event');title.id='eventComposerTitle';const close=schEl('button','eh-btn tiny','Close');close.type='button';close.setAttribute('aria-label','Close event composer');close.onclick=()=>dialog.close();header.append(title,close);const context=schEl('p','eh-muted');context.id='eventComposerContext';dialog.append(header,context);
 details.querySelector('summary').hidden=true;form.querySelector('h3').hidden=true;
 for(const [name,text]of [['type','Event Type'],['title','Title'],['opponent','Opponent (Optional)'],['notes','Notes']]){const input=form.elements[name];if(input&&!input.closest('label')){const label=schEl('label','',text);input.before(label);label.append(input);}}
 const scopeHint=schEl('p','eh-muted');scopeHint.hidden=true;scopeHint.textContent='Esports Events appear on every team schedule across all games. Updates and deletion apply to every copy.';form.elements.type.closest('label').after(scopeHint);form.elements.type.addEventListener('change',()=>scopeHint.hidden=form.elements.type.value!=='esports');
 const vod=form.querySelector('.eh-insert-vod');if(vod)form.elements.notes.closest('label').append(vod);
 const submit=form.querySelector(':scope>button:not([type=button])');submit.type='submit';submit.textContent='Create Event';const actions=schEl('div','eh-event-composer-actions'),cancel=schEl('button','eh-btn','Cancel');cancel.type='button';cancel.onclick=()=>dialog.close();submit.before(actions);actions.append(submit,cancel);const status=schEl('p','eh-muted');status.id='eventComposerStatus';status.setAttribute('role','status');form.append(status);form.addEventListener('submit',()=>status.textContent='Creating event…');form.addEventListener('input',()=>status.textContent='');dialog.append(details);document.body.append(dialog);dialog.addEventListener('close',()=>{s.eventComposerTeam=null;status.textContent='';});
}
initializeEventComposer();

function openOrganizationComposer(kind){const form=$(kind==='game'?'gameForm':'teamForm');if(kind==='game'?!admin():!s.games.some(g=>managesGame(g.id)))return;const dialog=form.closest('dialog');if(kind==='team'&&s.organizationGame)form.elements.gameId.value=s.organizationGame;dialog.showModal();form.querySelector('input')?.focus();}
function initializeOrganizationComposers(){for(const [id,title]of [['gameForm','Create Game'],['teamForm','Create Team']]){const form=$(id),old=form.closest('article'),dialog=schEl('dialog','eh-dialog eh-panel eh-coordination hud-organization-composer'),article=schEl('article','eh-panel');dialog.setAttribute('aria-label',title);const header=schEl('div','eh-row'),close=schEl('button','eh-btn tiny','Close');close.type='button';close.onclick=()=>dialog.close();header.append(schEl('h2','',title),close);dialog.append(header,article);article.append(form);form.querySelector('h3').hidden=true;for(const field of form.querySelectorAll('input,select,textarea')){if(field.closest('label'))continue;const label=schEl('label','',field.tagName==='SELECT'?'Game':field.tagName==='TEXTAREA'?'Description':'Name');field.before(label);label.append(field);}const submit=form.querySelector('button');submit.type='submit';const status=schEl('p','eh-muted');status.dataset.formStatus='true';status.setAttribute('role','status');form.append(status);dialog.onclose=()=>status.textContent='';document.body.append(dialog);if(!old.querySelector('form'))old.hidden=true;}}
initializeOrganizationComposers();

bindDashboardEventActions();

// Reference page layout: relocate existing nodes, never recreate forms or their data hooks.
(()=>{
 const teamPanel=document.querySelector('[data-panel="teams"]'),selected=$('selected'),resources=$('teamResources');if(teamPanel&&selected&&resources&&!selected.parentElement.classList.contains('hud-team-layout')){const layout=schEl('div','hud-team-layout');selected.before(layout);layout.append(selected,resources);}
 const analysisHeading=document.querySelector('[data-panel="analysis"]>.eh-heading');if(analysisHeading){const actions=schEl('div','hud-page-actions');actions.append($('workshopExport'),$('workshopReport'));analysisHeading.append(actions);}

})();

// Map restrictions are informational and do not change map-card dimensions.
(()=>{let tip,active;function hide(){if(tip){if(tip.matches(':popover-open'))tip.hidePopover();tip.remove();tip=null;}active?.removeAttribute('aria-describedby');active=null;}function show(button){if(active===button)return;hide();active=button;tip=schEl('div','eh-map-restriction-tooltip',button.dataset.mapRestriction);tip.id='ehMapRestrictionTooltip';tip.setAttribute('role','tooltip');tip.setAttribute('popover','manual');(button.closest('dialog')||document.body).append(tip);button.setAttribute('aria-describedby',tip.id);if(tip.showPopover)tip.showPopover();const r=button.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;tip.style.left=Math.max(8,Math.min(r.right-w,innerWidth-w-8))+'px';tip.style.top=Math.max(8,Math.min(r.bottom+6,innerHeight-h-8))+'px';}document.addEventListener('pointerover',e=>{const b=e.target.closest('[data-map-restriction]');if(b)show(b);});document.addEventListener('pointerout',e=>{if(active&&e.target.closest('[data-map-restriction]')===active&&!active.contains(e.relatedTarget)&&document.activeElement!==active)hide();});document.addEventListener('focusin',e=>{const b=e.target.closest('[data-map-restriction]');if(b)show(b);else hide();});document.addEventListener('click',e=>{const b=e.target.closest('[data-map-restriction]');if(b){show(b);e.preventDefault();}else hide();});document.addEventListener('keydown',e=>{if(e.key==='Escape')hide();});document.addEventListener('scroll',hide,true);})();

// Native emoji choices; no third-party service or runtime library.
const STATUS_EMOJI_CATEGORIES=[{"id":"faces","label":"Smileys","icon":"😀","entries":[["😀","grinning happy smile"],["😃","happy smile"],["😄","laugh smile"],["😁","grin happy"],["😅","sweat nervous"],["😂","laugh tears"],["🥹","happy tears"],["😊","smile blush"],["😎","cool sunglasses"],["🤓","nerd studying"],["🧐","thinking monocle"],["🤔","thinking"],["🤩","star excited"],["🥳","party celebrate"],["😴","sleep sleeping"],["🥱","tired yawn"],["😤","focused determined"],["😔","sad"],["😭","cry sad"],["😡","angry"],["🤯","mind blown"],["🫡","salute ready"],["🤫","quiet"],["🫠","melting"],["🙃","upside down"],["👻","ghost"],["🤖","robot"],["👾","alien gaming"],["🎮","game controller gaming"],["🕹️","joystick arcade"],["😆","laughing"],["🤣","rolling laughing"],["😇","angel innocent"],["😉","wink"],["😘","kiss"],["😍","heart eyes love"],["🥰","love smiling"],["😋","yummy"],["😛","tongue"],["😜","playful wink"],["🤪","crazy playful"],["🤨","raised eyebrow"],["😐","neutral"],["😑","expressionless"],["😶","speechless"],["🫥","invisible"],["😏","smirk"],["😒","unimpressed"],["🙄","eye roll"],["😬","awkward grimace"],["🤐","zipped mouth"],["😌","relieved"],["😪","sleepy"],["🤤","drooling"],["😷","sick mask"],["🤒","fever sick"],["🤕","hurt"],["🤢","nauseous"],["🤮","vomiting"],["🤧","sneeze"],["🥵","hot"],["🥶","cold"],["🥴","dizzy"],["😵","dizzy face"],["😕","confused"],["🫤","unsure"],["😟","worried"],["🙁","frown"],["☹️","sad frown"],["😮","surprised"],["😲","astonished"],["😳","embarrassed"],["🥺","pleading"],["😧","anxious"],["😨","scared"],["😰","nervous"],["😥","sad relieved"],["😓","sweat"],["😞","disappointed"],["😫","tired"],["😩","weary"],["😠","annoyed"],["🤬","swearing"],["😈","devil"],["👹","ogre"],["🤡","clown"],["💀","skull"],["☠️","skull crossbones"],["👽","alien"],["😺","happy cat"],["😸","grinning cat"],["😹","laughing cat"],["😻","heart eyes cat"],["😼","smirk cat"],["😽","kiss cat"],["🙀","scared cat"],["😿","crying cat"],["😾","angry cat"]]},{"id":"people","label":"People","icon":"👋","entries":[["💪","strong training"],["👍","thumbs up yes"],["👎","thumbs down no"],["👏","clap"],["🙌","celebrate hands"],["🤝","handshake teamwork"],["✌️","peace victory"],["👋","wave hello"],["🏃","running"],["🤚","raised hand"],["🖐️","hand fingers"],["✋","stop hand"],["🖖","vulcan salute"],["🫱","right hand"],["🫲","left hand"],["👌","okay hand"],["🤌","pinched fingers"],["🤏","small pinch"],["🤞","crossed fingers luck"],["🤟","love you gesture"],["🤘","rock horns"],["🤙","call me"],["👈","point left"],["👉","point right"],["👆","point up"],["👇","point down"],["☝️","index up"],["✊","raised fist"],["👊","fist bump"],["🤛","left fist"],["🤜","right fist"],["👐","open hands"],["🤲","palms together"],["🙏","thank you pray"],["✍️","writing hand"],["💅","nail polish"],["🤳","selfie"],["🦾","robotic arm"],["🦿","robotic leg"],["🧠","brain"],["👀","eyes looking"],["👁️","eye"],["👂","ear"],["🧑","person"],["🧑‍💻","developer programmer"],["🧑‍🎓","student"],["🧑‍🏫","teacher coach"],["🧑‍🚀","astronaut"],["🦸","superhero"],["🧙","wizard"],["🥷","ninja"],["🧟","zombie"],["🧛","vampire"],["🧑‍🤝‍🧑","friends"],["🫂","hug teamwork"]]},{"id":"nature","label":"Nature","icon":"🌿","entries":[["🐈","cat"],["🐕","dog"],["🦊","fox"],["🐉","dragon"],["🌙","moon night"],["☀️","sun day"],["🌈","rainbow"],["🌊","wave ocean"],["🍀","luck clover"],["🌸","flower"],["🐭","mouse"],["🐹","hamster"],["🐰","rabbit"],["🐻","bear"],["🐼","panda"],["🐨","koala"],["🐯","tiger"],["🦁","lion"],["🐮","cow"],["🐷","pig"],["🐸","frog"],["🐵","monkey"],["🙈","see no evil"],["🙉","hear no evil"],["🙊","speak no evil"],["🐔","chicken"],["🐧","penguin"],["🐦","bird"],["🦆","duck"],["🦅","eagle"],["🦉","owl"],["🦇","bat"],["🐺","wolf"],["🦄","unicorn"],["🐝","bee"],["🦋","butterfly"],["🐌","snail"],["🐞","ladybug"],["🕷️","spider"],["🐢","turtle"],["🐍","snake"],["🦎","lizard"],["🦖","dinosaur"],["🐙","octopus"],["🦑","squid"],["🦀","crab"],["🐠","tropical fish"],["🐬","dolphin"],["🐳","whale"],["🦈","shark"],["🐊","crocodile"],["🦒","giraffe"],["🐘","elephant"],["🦏","rhino"],["🦔","hedgehog"],["🌵","cactus"],["🎄","christmas tree"],["🌲","evergreen tree"],["🌴","palm tree"],["🌱","seedling"],["🌿","herb plant"],["🍃","leaves wind"],["🍂","autumn leaves"],["🍁","maple leaf"],["🌺","hibiscus"],["🌻","sunflower"],["🌷","tulip"],["🌹","rose"],["🌎","earth"],["🪐","planet saturn"],["💫","dizzy star"],["☄️","comet"],["☁️","cloud"],["⛅","partly cloudy"],["⛈️","thunderstorm"],["🌧️","rain"],["❄️","snowflake"],["☃️","snowman"],["💧","water drop"]]},{"id":"food","label":"Food","icon":"🍕","entries":[["☕","coffee break"],["🍕","pizza food"],["🍜","ramen food"],["🍎","apple"],["🍊","orange"],["🍋","lemon"],["🍌","banana"],["🍉","watermelon"],["🍇","grapes"],["🍓","strawberry"],["🫐","blueberries"],["🍒","cherries"],["🍑","peach"],["🥭","mango"],["🍍","pineapple"],["🥥","coconut"],["🥝","kiwi"],["🍅","tomato"],["🥑","avocado"],["🥦","broccoli"],["🌽","corn"],["🥕","carrot"],["🥔","potato"],["🥐","croissant"],["🍞","bread"],["🥯","bagel"],["🥞","pancakes"],["🧇","waffle"],["🧀","cheese"],["🍔","burger"],["🍟","fries"],["🌭","hot dog"],["🥪","sandwich"],["🌮","taco"],["🌯","burrito"],["🥙","pita"],["🥗","salad"],["🍝","pasta"],["🍣","sushi"],["🍱","bento"],["🍚","rice"],["🍛","curry"],["🥟","dumpling"],["🍤","shrimp"],["🍦","ice cream"],["🍩","donut"],["🍪","cookie"],["🎂","birthday cake"],["🧁","cupcake"],["🍰","cake"],["🍫","chocolate"],["🍿","popcorn"],["🥤","soda drink"],["🧃","juice"],["🧋","bubble tea"],["🍵","tea"],["🫖","teapot"],["🥛","milk"],["🧊","ice"],["🍯","honey"]]},{"id":"activities","label":"Activities","icon":"🎮","entries":[["🎯","target aim practice"],["🏆","trophy win champion"],["🥇","gold medal first"],["⚔️","swords battle"],["🛡️","shield tank"],["⚽","soccer football"],["🏀","basketball"],["🏈","football"],["⚾","baseball"],["🎾","tennis"],["🏐","volleyball"],["🏉","rugby"],["🎱","pool billiards"],["🏓","ping pong"],["🏸","badminton"],["🏒","hockey"],["🥅","goal"],["🥊","boxing"],["🥋","martial arts"],["⛳","golf"],["🏹","archery"],["🎣","fishing"],["🛹","skateboard"],["🛼","roller skates"],["⛸️","ice skating"],["🎿","skis"],["🏂","snowboard"],["🏋️","lifting training"],["🚴","cycling"],["🏊","swimming"],["🎖️","medal"],["🏅","sports medal"],["🥈","silver medal"],["🥉","bronze medal"],["🎲","dice"],["♟️","chess strategy"],["🧩","puzzle"],["🃏","joker card"],["🀄","mahjong"],["🎰","slot machine"],["🎳","bowling"],["🎸","guitar"],["🎹","piano"],["🥁","drums"],["🎷","saxophone"],["🎨","art painting"],["🎭","theater"],["🎪","circus"],["🎟️","ticket"],["🎈","balloon"],["🎉","celebration party"],["🎊","confetti"],["🎁","gift"]]},{"id":"travel","label":"Travel","icon":"🚀","entries":[["🚀","rocket launch"],["🏠","home"],["🏫","school college"],["🚗","car"],["🏎️","race car"],["🚓","police car"],["🚑","ambulance"],["🚒","fire engine"],["🚌","bus"],["🚲","bicycle"],["🏍️","motorcycle"],["🚂","train"],["🚆","railway"],["🚇","metro"],["✈️","airplane flight"],["🛩️","plane"],["🚁","helicopter"],["🛸","ufo"],["🛶","canoe"],["⛵","sailboat"],["🚢","ship"],["⚓","anchor"],["🗺️","world map"],["🧭","compass"],["⛰️","mountain"],["🏔️","snowy mountain"],["🌋","volcano"],["🏕️","camping"],["🏖️","beach"],["🏜️","desert"],["🏝️","island"],["🏟️","stadium"],["🏛️","building"],["🏢","office"],["🏥","hospital"],["🏦","bank"],["🏨","hotel"],["🏰","castle"],["🗼","tower"],["🗽","statue liberty"],["🌅","sunrise"],["🌃","city night"],["🌆","sunset city"],["🌉","bridge night"],["🎡","ferris wheel"],["🎢","roller coaster"],["🛤️","railway track"],["🚦","traffic light"],["🚧","construction"]]},{"id":"objects","label":"Objects","icon":"💡","entries":[["🔥","fire hot"],["⚡","lightning energy"],["✨","sparkles"],["🌟","star"],["⏳","waiting hourglass"],["⏰","alarm time"],["📅","calendar schedule"],["📚","books studying school"],["📝","notes writing"],["💻","computer coding work"],["🔧","wrench fixing"],["🎧","headphones music"],["🎵","music"],["🎤","microphone"],["📺","watching stream television"],["🎬","movie vod review"],["📹","video"],["💤","sleep away"],["🔋","battery charged"],["🪫","low battery"],["🔌","plug"],["💡","idea light bulb"],["🔦","flashlight"],["🕯️","candle"],["🧯","fire extinguisher"],["🖥️","desktop computer"],["⌨️","keyboard"],["🖱️","mouse computer"],["💾","save disk"],["💿","disc"],["📱","phone"],["☎️","telephone"],["📷","camera"],["📸","photo flash"],["📡","satellite"],["📻","radio"],["⏱️","stopwatch"],["⌚","watch"],["🛎️","bell"],["🔔","notification bell"],["🔕","mute bell"],["📢","announcement"],["📣","megaphone"],["🔊","loud speaker"],["🔇","mute sound"],["📕","book"],["📖","reading book"],["📋","clipboard"],["📌","pin"],["📎","paperclip"],["✂️","scissors"],["📏","ruler"],["🖊️","pen"],["✏️","pencil"],["🗓️","date calendar"],["📂","folder"],["🗂️","files"],["🗑️","trash delete"],["🔒","locked"],["🔓","unlocked"],["🔑","key"],["🛠️","tools"],["⚙️","settings gear"],["🔩","nut bolt"],["💎","diamond"],["🔮","crystal ball"],["🧿","charm"],["🧸","teddy bear"],["🪄","magic wand"],["🧪","experiment"],["🧬","dna"],["🔬","microscope"]]},{"id":"symbols","label":"Symbols","icon":"💜","entries":[["💜","purple heart"],["💙","blue heart"],["❤️","red heart"],["🖤","black heart"],["🤍","white heart"],["💚","green heart"],["🧡","orange heart"],["💛","yellow heart"],["🫶","heart hands"],["✅","check done ready"],["❌","cross no"],["🚫","unavailable busy"],["💖","sparkling heart"],["💗","growing heart"],["💓","beating heart"],["💞","revolving hearts"],["💕","two hearts"],["💘","cupid heart"],["💝","gift heart"],["💔","broken heart"],["❤️‍🔥","fire heart"],["💯","hundred perfect"],["❗","exclamation"],["❓","question"],["❕","white exclamation"],["❔","white question"],["‼️","double exclamation"],["⁉️","surprise question"],["⭐","star"],["🔆","brightness"],["🔴","red circle"],["🟠","orange circle"],["🟡","yellow circle"],["🟢","green circle"],["🔵","blue circle"],["🟣","purple circle"],["⚫","black circle"],["⚪","white circle"],["🟥","red square"],["🟧","orange square"],["🟨","yellow square"],["🟩","green square"],["🟦","blue square"],["🟪","purple square"],["⬛","black square"],["⬜","white square"],["🔺","triangle up"],["🔻","triangle down"],["➡️","right arrow"],["⬅️","left arrow"],["⬆️","up arrow"],["⬇️","down arrow"],["🔄","refresh sync"],["🔁","repeat"],["🔀","shuffle"],["▶️","play"],["⏸️","pause"],["⏹️","stop"],["⏭️","next"],["⏮️","previous"],["🔜","soon"],["🔝","top"],["🆕","new"],["🆓","free"],["🆗","okay"],["🆒","cool"],["🆘","help"],["🆙","level up"],["🏁","finish flag"],["🚩","red flag"],["🏳️","white flag"],["🏳️‍🌈","pride flag"],["🏳️‍⚧️","trans flag"]]}];
const STATUS_EMOJIS=STATUS_EMOJI_CATEGORIES.flatMap(category=>category.entries);
function attachEmojiPicker(input){
 if(!input||input.dataset.emojiPicker)return;input.dataset.emojiPicker='true';const button=schEl('button','eh-btn tiny eh-emoji-trigger','Choose Emoji');button.type='button';button.setAttribute('aria-label','Choose Status Emoji');button.onclick=()=>openEmojiPicker(input,button);input.after(button);
}
let activeEmojiPicker=null;
function closeEmojiPicker(returnFocus=true){
 const active=activeEmojiPicker;if(!active)return;activeEmojiPicker=null;active.cleanup();if(active.box.matches(':popover-open'))active.box.hidePopover();active.box.remove();active.trigger.setAttribute('aria-expanded','false');if(returnFocus&&active.trigger.isConnected)active.trigger.focus({preventScroll:true});
}
function openEmojiPicker(input,trigger){
 if(activeEmojiPicker?.trigger===trigger){closeEmojiPicker();return;}closeEmojiPicker(false);
 const host=trigger.closest('dialog')||trigger.closest('.eh-profile-edit-page')||document.body,box=schEl('div','eh-emoji-popover');box.id='emojiPickerDialog';box.setAttribute('role','dialog');box.setAttribute('aria-label','Choose Emoji');box.setAttribute('popover','manual');
 const header=schEl('header',''),title=schEl('strong','','Choose Emoji'),close=schEl('button','eh-emoji-dismiss','×');close.type='button';close.setAttribute('aria-label','Close Emoji Picker');close.onclick=()=>closeEmojiPicker();header.append(title,close);
 const search=document.createElement('input');search.type='search';search.placeholder='Search Emoji';search.autocomplete='off';search.setAttribute('aria-label','Search Emoji');const grid=schEl('div','eh-emoji-grid');grid.setAttribute('role','group');grid.setAttribute('aria-label','Emoji Choices');const clear=schEl('button','eh-emoji-remove','Remove Emoji');clear.type='button';
 function choose(value){input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));closeEmojiPicker();}clear.onclick=()=>choose('');
 const categories=schEl('nav','eh-emoji-categories');categories.setAttribute('aria-label','Emoji Categories');
 for(const category of STATUS_EMOJI_CATEGORIES){const button=schEl('button','',category.icon);button.type='button';button.title=category.label;button.setAttribute('aria-label',category.label);button.onclick=()=>{if(search.value){search.value='';draw();}const section=grid.querySelector('[data-emoji-category="'+category.id+'"]');if(section){grid.scrollTop+=section.getBoundingClientRect().top-grid.getBoundingClientRect().top;for(const choice of grid.querySelectorAll('.eh-emoji-choice'))choice.tabIndex=-1;const first=section.querySelector('button');if(first)first.tabIndex=0;}};categories.append(button);}
 function draw(){grid.replaceChildren();const query=search.value.toLowerCase().trim();let count=0;for(const category of STATUS_EMOJI_CATEGORIES){const entries=category.entries.filter(([emoji,label])=>!query||label.includes(query)||emoji===query||category.label.toLowerCase().includes(query));if(!entries.length)continue;const section=schEl('section','eh-emoji-category'),heading=schEl('h4','',category.label),choices=schEl('div','eh-emoji-category-choices');section.dataset.emojiCategory=category.id;for(const [emoji,label]of entries){const choice=schEl('button','eh-emoji-choice',emoji);choice.type='button';choice.title=label;choice.setAttribute('aria-label',label);choice.tabIndex=count++===0?0:-1;choice.onclick=()=>choose(emoji);choices.append(choice);}section.append(heading,choices);grid.append(section);}if(!count)grid.append(schEl('p','eh-muted','No matches. You can also type or paste an emoji.'));grid.scrollTop=0;position();}
 grid.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;const buttons=[...grid.querySelectorAll('button')],at=buttons.indexOf(event.target);if(at<0)return;event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,at+({ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7})[event.key]));buttons[at].tabIndex=-1;buttons[next].tabIndex=0;buttons[next].focus({preventScroll:true});const r=buttons[next].getBoundingClientRect(),view=grid.getBoundingClientRect();if(r.top<view.top)grid.scrollTop-=view.top-r.top+5;else if(r.bottom>view.bottom)grid.scrollTop+=r.bottom-view.bottom+5;});
 function position(){if(!box.isConnected)return;const anchor=trigger.getBoundingClientRect(),bounds=host===document.body?{left:0,top:0,right:innerWidth,bottom:innerHeight}:host.getBoundingClientRect(),left=Math.max(8,bounds.left+10),right=Math.min(innerWidth-8,bounds.right-10),top=Math.max(8,bounds.top+10),bottom=Math.min(innerHeight-8,bounds.bottom-10);box.style.width=Math.max(180,Math.min(340,right-left))+'px';box.style.maxHeight=Math.max(140,Math.min(400,bottom-top))+'px';const w=box.offsetWidth,h=box.offsetHeight;box.style.left=Math.max(left,Math.min(anchor.left,right-w))+'px';box.style.top=Math.max(top,Math.min(anchor.bottom+7,bottom-h))+'px';}
 const outside=event=>{if(!box.contains(event.target)&&!trigger.contains(event.target))closeEmojiPicker(false);},escape=event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeEmojiPicker();}},hostClose=()=>closeEmojiPicker(false),focus=event=>{if(!box.contains(event.target)&&event.target!==trigger)closeEmojiPicker(false);};
 activeEmojiPicker={box,trigger,cleanup(){document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape,true);document.removeEventListener('focusin',focus);window.removeEventListener('resize',position);document.removeEventListener('scroll',position,true);host.removeEventListener('close',hostClose);}};
 search.oninput=draw;box.append(header,search,categories,grid,clear);host.append(box);trigger.setAttribute('aria-expanded','true');trigger.setAttribute('aria-controls',box.id);if(box.showPopover)box.showPopover();draw();document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape,true);document.addEventListener('focusin',focus);window.addEventListener('resize',position);document.addEventListener('scroll',position,true);host.addEventListener('close',hostClose);search.focus();
}
attachEmojiPicker($('pfStatusEmoji'));
async function openCustomStatusEditor(){
 if(!s.me)return;const uid=s.me.user.id,scope=profileScope(),trigger=$('miniCustomStatus');let dialog=$('customStatusDialog');if(!dialog){dialog=schEl('div','eh-panel eh-custom-status');dialog.setAttribute('popover','manual');dialog.setAttribute('role','dialog');dialog.id='customStatusDialog';dialog.setAttribute('aria-labelledby','customStatusTitle');document.body.append(dialog);}if(dialog.matches(':popover-open'))return;dialog.replaceChildren();
 const header=schEl('header','eh-row'),heading=schEl('h2','','Edit Status'),close=schEl('button','eh-btn tiny');heading.id='customStatusTitle';close.type='button';decorateIconAction(close,'Close Status Editor','close');close.onclick=()=>dialog.hidePopover();header.append(heading,close);
 const form=document.createElement('form'),fields=schEl('div','eh-status-fields'),emojiLabel=schEl('label','','Emoji'),emoji=document.createElement('input');emoji.maxLength=16;emoji.autocomplete='off';emoji.setAttribute('aria-label','Status Emoji');emojiLabel.append(emoji);const textLabel=schEl('label','','Custom Status'),text=document.createElement('input');text.maxLength=128;text.autocomplete='off';text.placeholder='What are you up to?';textLabel.append(text);fields.append(emojiLabel,textLabel);
 const expiryLabel=schEl('label','','Clear After'),expiry=document.createElement('select');for(const [value,label]of [['never','Don’t Clear'],['hour','1 Hour'],['day','24 Hours']])expiry.append(new Option(label,value));expiryLabel.append(expiry);const message=schEl('p','eh-muted');message.setAttribute('role','status');const actions=schEl('div','eh-row'),save=schEl('button','eh-btn','Save Status'),clear=schEl('button','eh-btn','Clear Status');save.type='submit';clear.type='button';actions.append(clear,save);form.append(fields,expiryLabel,message,actions);dialog.append(header,form);attachEmojiPicker(emoji);emojiLabel.querySelector('.eh-emoji-trigger').textContent='☺';
 let edited=false;form.addEventListener('input',()=>edited=true);const fill=profile=>{const value=profile.customization||{},expired=value.status_expires_at&&Date.parse(value.status_expires_at)<=Date.now();emoji.value=expired?'':value.status_emoji||'';text.value=expired?'':value.status_text||'';};const cached=cachedProfile(uid);if(cached)fill(cached);
 const position=()=>{const anchor=$('accountDropup').getBoundingClientRect(),width=dialog.getBoundingClientRect().width,height=dialog.getBoundingClientRect().height;dialog.style.left=Math.max(12,Math.min(anchor.right+12,innerWidth-width-12))+'px';dialog.style.top=Math.max(12,Math.min(anchor.bottom-height,innerHeight-height-12))+'px';};const outside=event=>{if(!dialog.contains(event.target)&&!trigger.contains(event.target)&&!$('emojiPickerDialog')?.contains(event.target))dialog.hidePopover();},escape=event=>{if(event.key!=='Escape'||activeEmojiPicker)return;event.preventDefault();event.stopPropagation();dialog.hidePopover();trigger.focus({preventScroll:true});};
 const resize=new ResizeObserver(position);dialog.addEventListener('beforetoggle',function cleanup(event){if(event.newState!=='closed')return;dialog.removeEventListener('beforetoggle',cleanup);document.documentElement.classList.remove('eh-status-scroll-lock');document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape,true);window.removeEventListener('resize',position);resize.disconnect();if(activeEmojiPicker&&dialog.contains(activeEmojiPicker.trigger))closeEmojiPicker(false);});
 dialog.showPopover();document.documentElement.classList.add('eh-status-scroll-lock');position();resize.observe($('accountDropup'));window.addEventListener('resize',position);document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape,true);text.focus({preventScroll:true});
 async function persist(clearing=false){save.disabled=clear.disabled=true;message.textContent='Saving…';try{const result=await api('/me/custom-status','PATCH',{emoji:clearing?'':emoji.value,text:clearing?'':text.value,expiry:clearing?'never':expiry.value});if(s.me?.user.id!==uid||scope!==profileScope()){dialog.hidePopover();return;}updateCachedProfile(uid,{customization:result});loadedCustomization={...loadedCustomization,...result};$('pfStatusEmoji').value=result.status_emoji;$('pfStatusText').value=result.status_text;$('pfStatusExpiry').value='never';renderProfilePreview();if(pd.open&&pd.dataset.profileUser===uid)$('pdStatus').textContent=[result.status_emoji,result.status_text].filter(Boolean).join(' ');dialog.hidePopover();notify(clearing?'Custom status cleared.':'Custom status saved.');}catch(error){message.textContent=error.message;save.disabled=clear.disabled=false;}}
 form.onsubmit=event=>{event.preventDefault();void persist();};clear.onclick=()=>void persist(true);
 try{const profile=await api('/profile/'+encodeURIComponent(uid));if(dialog.matches(':popover-open')&&form.isConnected&&scope===profileScope()&&!edited&&profile!==cached)fill(profile);}catch(error){if(dialog.matches(':popover-open')&&form.isConnected&&!cached){message.textContent='Current status could not load. You can still save a new status.';position();}}
}
const miniCustomStatus=schEl('button','','Edit Custom Status');miniCustomStatus.type='button';miniCustomStatus.id='miniCustomStatus';miniCustomStatus.onclick=openCustomStatusEditor;$('miniStatus').before(miniCustomStatus);

async function openJoinTeam(initialCode=''){
 if(!s.me)return;let dialog=$('joinTeamDialog');if(dialog?.open)return;if(!dialog){dialog=schEl('dialog','eh-dialog eh-panel eh-join-team');dialog.id='joinTeamDialog';dialog.setAttribute('aria-labelledby','joinTeamTitle');document.body.append(dialog);}dialog.replaceChildren();const uid=s.me.user.id,title=schEl('h2','','Join Team');title.id='joinTeamTitle';const intro=schEl('p','eh-muted','Enter the code from your captain or manager. Your current team memberships stay unchanged.'),form=document.createElement('form'),label=schEl('label','','Invitation Code'),input=document.createElement('input');input.required=true;input.maxLength=128;input.autocomplete='off';input.spellcheck=false;input.placeholder='AB12-CD34-EF56-7890-AB12';input.value=initialCode;label.append(input);const result=schEl('div','eh-join-preview');result.hidden=true;const message=schEl('p','eh-muted');message.setAttribute('role','status');const actions=schEl('div','eh-row'),review=schEl('button','eh-btn','Review Code'),join=schEl('button','eh-btn','Join Team'),cancel=schEl('button','eh-btn','Cancel');review.type='submit';join.type=cancel.type='button';join.hidden=true;cancel.onclick=()=>dialog.close();actions.append(review,join,cancel);form.append(label,result,message,actions);dialog.append(title,intro,form);let checked='',details=null,busy=false,redeemed=false;input.oninput=()=>{checked='';details=null;redeemed=false;result.hidden=true;join.hidden=true;review.hidden=false;message.textContent='';};form.onsubmit=async event=>{event.preventDefault();if(busy)return;busy=true;review.disabled=true;message.textContent='Checking code…';try{const code=input.value.trim();details=await api('/invites/preview','POST',{inviteCode:code});if(s.me?.user.id!==uid){dialog.close();return;}checked=code;result.replaceChildren(schEl('strong','',details.teamName||details.gameName||'EsportsHub'),schEl('p','',roleLabel(details.role)+(details.gameName?' · '+details.gameName:'')),schEl('small','eh-muted','Expires '+fmt(details.expiresAt)));result.hidden=false;join.hidden=false;review.hidden=true;message.textContent='Review the team and role before joining.';}catch(error){message.textContent=error.message;}finally{busy=false;review.disabled=false;}};
 join.onclick=async()=>{if(busy||!checked||checked!==input.value.trim())return;busy=true;join.disabled=true;input.disabled=true;cancel.disabled=true;message.textContent='Joining…';try{if(!redeemed){await api('/invites/redeem','POST',{inviteCode:checked});redeemed=true;}if(s.me?.user.id!==uid){dialog.close();return;}activeViewRole='';clearProfileReads();overviewReads.clear();await refresh();const team=s.teams.find(t=>t.id===details.teamId);if(team)await selectTeam(team);dialog.close();go('teams');notify('Team membership added.');}catch(error){message.textContent=redeemed?'Membership added. Refresh failed: '+error.message:error.message;if(redeemed)join.textContent='Refresh Membership';}finally{busy=false;join.disabled=false;input.disabled=false;cancel.disabled=false;}};dialog.showModal();input.focus();
}
(()=>{const heading=document.querySelector('[data-panel="teams"]>.eh-heading');if(!heading)return;const button=schEl('button','eh-btn hud-join-team','Join Team');button.type='button';button.onclick=()=>openJoinTeam();heading.append(button);})();

// Startup is silent on public pages; auth forms keep their inline loading state.
const initialNotice=$('notice');if(initialNotice){initialNotice.textContent='';initialNotice.hidden=true;}
