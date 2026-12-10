/* Private messenger. Clerk identity and participant-scoped Worker routes remain authoritative. */
(()=>{
'use strict';
const panel=document.querySelector('[data-panel="messages"]');if(!panel)return;
const chatToolbar=document.querySelector('#dashboardShell .top-actions');
if(chatToolbar&&typeof ResizeObserver==='function'){
 const shell=document.getElementById('dashboardShell');
 const toolbarSize=new ResizeObserver(()=>{
  const width=Math.ceil(chatToolbar.getBoundingClientRect().width);
  if(width>0)shell.style.setProperty('--chat-tools-width',width+'px');
 });
 toolbarSize.observe(chatToolbar);
}
const el=(tag,cls='',text='')=>{const node=document.createElement(tag);node.className=cls;node.textContent=text;return node;};
const icons={"send":"<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5\"/>","star":"<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z\"/>","back":"<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18\"/>","emoji":"<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M15.182 15.182a4.5 4.5 0 0 1-6.364 0M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9.75 9.75c0 .414-.168.75-.375.75S9 10.164 9 9.75 9.168 9 9.375 9s.375.336.375.75Zm-.375 0h.008v.015h-.008V9.75Zm5.625 0c0 .414-.168.75-.375.75s-.375-.336-.375-.75.168-.75.375-.75.375.336.375.75Zm-.375 0h.008v.015h-.008V9.75Z\"/>","block":"<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M18.364 18.364A9 9 0 0 0 5.636 5.636m12.728 12.728A9 9 0 0 1 5.636 5.636m12.728 12.728L5.636 5.636\"/>","plus":"<path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M12 4.5v15m7.5-7.5h-15\"/>"};
icons.phone='<path d="M22 16.9v3a2 2 0 0 1-2.2 2C10 20.8 3.2 14 2.1 4.2A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.6 3.5a2 2 0 0 1-.6 1.9L7.9 10.4a16 16 0 0 0 5.7 5.7l1.3-1.2a2 2 0 0 1 1.9-.6l3.5.6a2 2 0 0 1 1.7 2Z" stroke-linecap="round" stroke-linejoin="round"/>';
icons.hangup='<path d="M3 15v-2a2 2 0 0 1 1-1.8 17 17 0 0 1 16 0 2 2 0 0 1 1 1.8v2a1 1 0 0 1-1 1h-4l-1-4a13 13 0 0 0-6 0l-1 4H4a1 1 0 0 1-1-1Z" stroke-linecap="round" stroke-linejoin="round"/>';
icons.collapse='<path d="m6 9 6 6 6-6" stroke-linecap="round" stroke-linejoin="round"/>';
function iconButton(label,kind){const b=el('button','eh-icon-action im-icon');b.type='button';b.title=label;b.setAttribute('aria-label',label);b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">'+icons[kind]+'</svg>';return b;}
let scope='',generation=0,peerId='',data=null,conversations=[],people=[],messages=[],nextBefore=null,refreshing=false,sending=false,lastBadge=0,searchTimer,historyVersion='',timer;
const drafts=new Map(),readCursors=new Map(),gifDrafts=new Map(),gifUrls=new Map(),gifLoads=new Map();let outbox=[],selectedGif='',selectedGiphy=null,gifDialog=null,giphyConfig=null;
const isGroup=id=>String(id||'').startsWith('team:'),threadPath=id=>isGroup(id)?'/groups/'+encodeURIComponent(String(id).slice(5)):'/with/'+encodeURIComponent(id);
const owner=()=>s.me?.user?.id||'',key=()=> 'eh-im-outbox:'+(window.EsportsHubMessagingTest?.storageKey||'')+':'+owner();
function storageSave(){try{sessionStorage.setItem(key(),JSON.stringify(outbox));return true;}catch{status.textContent='Browser storage is full. This message has not been queued.';return false;}}
function loadQueue(){try{const old=localStorage.getItem(key());if(old&&!sessionStorage.getItem(key()))sessionStorage.setItem(key(),old);localStorage.removeItem(key());outbox=JSON.parse(sessionStorage.getItem(key())||'[]').filter(m=>m&&typeof m.clientId==='string'&&typeof m.text==='string'&&typeof m.peerId==='string').slice(0,100);}catch{outbox=[];}}
function valid(g){return g===generation&&scope===owner()+'|'+activeViewRole;}
function online(){return navigator.onLine&&!window.EsportsHubMessagingTest?.offline();}
async function call(path,method='GET',body){if(!online())throw TypeError('You are offline.');return api('/messenger'+path,method,body);}
const badge=el('span','im-nav-badge');badge.hidden=true;document.querySelector('[data-screen="messages"]')?.append(badge);

const layout=el('div','im-layout eh-panel'),aside=el('aside','im-buddies'),asideHead=el('header','im-buddies-heading');asideHead.append(el('h2','','Messages'));const add=iconButton('New Message','plus');const friendsButton=el('button','eh-btn tiny im-open-friends','Friends');friendsButton.type='button';friendsButton.onclick=()=>void openFriends(true);asideHead.append(friendsButton,add);const search=el('input','im-contact-search');search.type='search';search.placeholder='Find a Teammate or @Username';search.setAttribute('aria-label','Find a teammate');search.title='Guests are hidden. Enter their full username to find them, then add them to Buddies.';const buddyList=el('div','im-buddy-list');buddyList.setAttribute('aria-label','Contacts and conversations');aside.append(asideHead,search,buddyList);
const listMobile=matchMedia('(max-width:900px)');
const contactSearchToggle=el('button','eh-icon-action im-icon im-contact-search-toggle');contactSearchToggle.type='button';contactSearchToggle.style.display='none';contactSearchToggle.title='Find a teammate';contactSearchToggle.setAttribute('aria-label','Find a teammate');contactSearchToggle.setAttribute('aria-expanded','false');search.id='imContactSearch';contactSearchToggle.setAttribute('aria-controls',search.id);contactSearchToggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5" stroke-linecap="round"/></svg>';asideHead.insertBefore(contactSearchToggle,friendsButton);
friendsButton.setAttribute('aria-label','Friends');friendsButton.title='Friends';friendsButton.replaceChildren(el('span','im-friends-label','Friends'));friendsButton.insertAdjacentHTML('beforeend','<svg class="im-friends-icon" style="display:none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 19v-2a6 6 0 0 1 12 0v2H3m13-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1" stroke-linecap="round" stroke-linejoin="round"/></svg>');
function setContactSearch(open,focus=false){aside.classList.toggle('im-contact-search-open',open);contactSearchToggle.setAttribute('aria-expanded',String(open));if(!open&&search.value){search.value='';search.dispatchEvent(new Event('input',{bubbles:true}));}if(focus)(open?search:contactSearchToggle).focus();}
contactSearchToggle.onclick=()=>setContactSearch(!aside.classList.contains('im-contact-search-open'),true);
search.addEventListener('keydown',event=>{if(listMobile.matches&&event.key==='Escape'){event.preventDefault();event.stopPropagation();setContactSearch(false,true);}});

const thread=el('section','im-thread'),threadHead=el('header','im-thread-heading'),back=iconButton('Back to Buddy List','back'),identity=el('div','im-peer'),actions=el('div','im-thread-actions'),favorite=iconButton('Add to Buddies','star'),block=iconButton('Block Contact','block');const membersButton=el('button','eh-btn tiny im-group-members','Members');membersButton.type='button';membersButton.setAttribute('aria-label','Members');membersButton.title='Members';membersButton.replaceChildren(el('span','im-member-label','Members'));membersButton.insertAdjacentHTML('beforeend','<svg class="im-member-icon" style="display:none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 19v-2a6 6 0 0 1 12 0v2H3m13-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1" stroke-linecap="round" stroke-linejoin="round"/></svg>');membersButton.hidden=true;membersButton.onclick=()=>showGroupRoster();actions.append(membersButton,favorite,block);threadHead.append(back,identity,actions);
const threadSearch=el('input','im-history-search');threadSearch.type='search';threadSearch.placeholder='Search This Conversation';threadSearch.setAttribute('aria-label','Search this conversation');
const teamCallButton=iconButton('Start / Join Call','phone');teamCallButton.classList.add('im-team-call');teamCallButton.hidden=true;actions.prepend(teamCallButton);
const voiceSettingsButton=el('button','eh-btn tiny','Team Voice Settings');voiceSettingsButton.type='button';voiceSettingsButton.hidden=true;
voiceSettingsButton.onclick=()=>void openVoiceSettings();
async function openVoiceSettings(){
 if(!owner()||activeViewRole!=='admin')return;
 const uid=owner(),version=generation;
 const dialog=el('dialog','eh-dialog eh-panel eh-setting-dialog eh-voice-settings-dialog'),heading=el('h2','','Team Voice Settings'),close=el('button','eh-btn tiny','Close'),form=el('form'),teamSelect=el('select'),channel=el('input'),roles=el('fieldset'),statusLine=el('p','eh-muted','Loading teams…'),save=el('button','eh-btn hud-primary','Save Voice Settings');
 dialog.setAttribute('aria-label','Team Voice Settings');close.type='button';close.onclick=()=>dialog.close();channel.type='text';channel.inputMode='numeric';channel.placeholder='TeamSpeak channel ID';channel.setAttribute('aria-label','TeamSpeak channel ID');teamSelect.setAttribute('aria-label','Team');statusLine.setAttribute('role','status');save.type='submit';save.disabled=true;
 const teamLabel=el('label','','Team');teamLabel.classList.add('eh-setting-field');teamLabel.append(teamSelect);const channelLabel=el('label','','Pre-created TeamSpeak voice channel ID');channelLabel.classList.add('eh-setting-field');channelLabel.append(channel);roles.append(el('legend','','Roles allowed to join calls'));
 const roleOptions=[['player','Player'],['captain','Captain'],['coach','Coach'],['sub','Substitute (legacy)'],['substitute','Substitute']];
 const roleInputs=new Map();for(const [value,label] of roleOptions){const item=el('label'),input=el('input');input.type='checkbox';input.value=value;roleInputs.set(value,input);item.classList.add('eh-setting-row');item.append(document.createTextNode(label),input);roles.append(item);}
 const identitySection=el('section','eh-panel'),identityStatus=el('p','eh-muted','Looking for existing identity…');identitySection.append(el('h3','','Your TeamSpeak identity'),el('p','eh-muted','EsportsHub account ID: '+uid),identityStatus,el('p','eh-muted','New players get an identity on their first join. If TeamSpeak denies channel entry, use the public UID shown in the call to grant channel access. Players with an approved browser identity can still link it in Settings → Voice & Audio.'));
 void import('../voice/identity.js').then(module=>module.existingVoiceUid(uid)).then(value=>{if(dialog.open&&owner()===uid)identityStatus.textContent=value?'TeamSpeak UID: '+value:'TeamSpeak identity setup happens when the player joins voice.';}).catch(()=>{identityStatus.textContent='Unable to read existing identity.';});
 form.append(teamLabel,channelLabel,roles,el('p','eh-muted','Leave channel ID blank to turn off voice for this team. Existing TeamSpeak server and channel permissions are not changed.'),statusLine,save);const header=el('div','eh-row');header.append(heading,close);dialog.append(header,form,identitySection);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
 let teams=[];const isCurrent=()=>dialog.open&&valid(version)&&owner()===uid&&activeViewRole==='admin';
 function showTeam(){const selected=teams.find(team=>team.id===teamSelect.value);channel.value=selected?.channelId||'';for(const [role,input] of roleInputs)input.checked=!!selected?.allowedRoles?.includes(role);save.disabled=!selected;statusLine.textContent='';}
 teamSelect.onchange=showTeam;
 try{const result=await call('/voice-settings');if(!isCurrent()){dialog.close();return;}teams=result.teams||[];for(const team of teams){const option=el('option','',`${team.gameName?team.gameName+' · ':''}${team.name}`);option.value=team.id;teamSelect.append(option);}showTeam();if(!teams.length)statusLine.textContent='No active teams found.';}catch(error){if(isCurrent())statusLine.textContent=error.message;return;}
 form.onsubmit=async event=>{event.preventDefault();if(!isCurrent())return;const selected=teams.find(team=>team.id===teamSelect.value);if(!selected)return;const channelId=channel.value.trim()||null,allowedRoles=[...roleInputs].filter(([,input])=>input.checked).map(([role])=>role);if(channelId!==null&&!/^[1-9][0-9]{0,15}$/.test(channelId)){statusLine.textContent='Enter a valid numerical channel ID.';return;}if(!allowedRoles.length){statusLine.textContent='Select at least one role.';return;}save.disabled=true;teamSelect.disabled=true;try{await call('/voice-settings/'+encodeURIComponent(selected.id),'POST',{ownerId:uid,channelId,allowedRoles});if(!isCurrent())return;selected.channelId=channelId||'';selected.allowedRoles=allowedRoles;statusLine.textContent='Voice settings saved.';}catch(error){if(isCurrent())statusLine.textContent=error.message;}finally{if(isCurrent()){save.disabled=false;teamSelect.disabled=false;}}};
}
let voiceReady=false,voiceGateway='',voiceCheck=0;
let activeVoice=null;
const globalVoice=el('section','eh-global-voice');
globalVoice.hidden=true;
globalVoice.setAttribute('aria-label','Active team call');
const globalVoiceHead=el('div','eh-global-voice-head');
const globalVoiceOpen=iconButton('Return to call','phone');
globalVoiceOpen.className='eh-global-voice-open';
const globalVoiceCopy=el('span','eh-global-voice-copy');
const globalVoiceStatus=el('strong','','Voice connected');
const globalVoiceDetails=el('small','eh-muted');
globalVoiceCopy.append(globalVoiceStatus,globalVoiceDetails);
globalVoiceOpen.append(globalVoiceCopy);
const globalVoiceLeave=iconButton('Leave call','hangup');
globalVoiceLeave.classList.add('eh-global-voice-leave');
globalVoiceHead.append(globalVoiceOpen,globalVoiceLeave);
const globalVoiceActions=el('div','eh-sidebar-voice-actions');
globalVoiceActions.id='sidebarVoiceActions';
document.querySelector('#sidebar .eh-account-area')?.append(globalVoiceActions);
const voiceSettingsPanel=el('article','eh-panel eh-voice-settings-panel');
voiceSettingsPanel.dataset.settingsPanel='voice';
voiceSettingsPanel.id='settings-panel-voice';
voiceSettingsPanel.hidden=true;
let audioSettings=null, audioSettingsOwner='', audioSettingsLoad=null;
const voiceSettingsHost=el('div','eh-voice-settings-host');
voiceSettingsPanel.append(el('h2','','Voice & Audio'),voiceSettingsHost,voiceSettingsButton);
const voiceSettingsTab=el('button','','Voice & Audio');
voiceSettingsTab.type='button';
voiceSettingsTab.dataset.settingsTab='voice';
voiceSettingsTab.setAttribute('aria-controls',voiceSettingsPanel.id);
voiceSettingsTab.onclick=()=>setSettingsTab('voice');
const isOperaMini44=/\bOpera Mini\/4\.4\b/i.test(navigator.userAgent);
panel.classList.toggle('im-opera-mini-compact',isOperaMini44);
if(!isOperaMini44){
 document.querySelector('[data-panel="settings"] .eh-settings-content')?.append(voiceSettingsPanel);
 document.querySelector('[data-panel="settings"] .eh-settings-nav')?.append(voiceSettingsTab);
}
async function ensureAudioSettings(uid){
 if(audioSettingsOwner!==uid){
  audioSettings?.destroy();audioSettings=null;audioSettingsLoad=null;audioSettingsOwner=uid;
 }
 if(!uid)return null;
 if(audioSettings)return audioSettings;
 audioSettingsLoad??=import('../voice/settings.js?v=3').then(({mountVoiceSettings})=>{
  if(owner()!==uid||audioSettingsOwner!==uid)return null;
  audioSettings=mountVoiceSettings(voiceSettingsHost,uid,options=>activeVoice?.room?.applyAudioOptions(options));
  return audioSettings;
 }).catch(()=>{
  if(audioSettingsOwner===uid){audioSettingsLoad=null;voiceSettingsHost.textContent='Could not load voice settings. Reopen Settings to retry.';}
  return null;
 });
 return audioSettingsLoad;
}
const voiceControlsActive=connected=>{
 globalMute.hidden=!connected;
 globalDeafen.hidden=!connected;
};
icons.voiceMic='<path d="M9 3a3 3 0 0 1 6 0v9a3 3 0 0 1-6 0V3Z M5 10v2a7 7 0 0 0 14 0v-2 M12 19v3 M8 22h8" stroke-linecap="round" stroke-linejoin="round"/>';
icons.voiceAudio='<path d="M3 14v-3a9 9 0 0 1 18 0v3 M3 14h4v6H5a2 2 0 0 1-2-2v-4Z M21 14h-4v6h2a2 2 0 0 0 2-2v-4Z" stroke-linecap="round" stroke-linejoin="round"/>';
const globalMute=iconButton('Mute microphone','voiceMic');
const globalDeafen=iconButton('Deafen','voiceAudio');
globalVoiceActions.append(globalMute,globalDeafen);
voiceControlsActive(false);
globalVoice.append(globalVoiceHead);
document.querySelector('#sidebar .eh-account-area')?.before(globalVoice);
for(const button of [globalVoiceOpen,globalVoiceLeave,globalMute,globalDeafen])button.type='button';
for(const button of [globalVoiceLeave,globalMute,globalDeafen]){
 button.classList.remove('eh-icon-action','im-icon');
 button.classList.add('eh-global-voice-button');
}
globalMute.onclick=()=>activeVoice?.room?.toggleMute();
globalDeafen.onclick=()=>activeVoice?.room?.toggleDeafen();
globalVoiceLeave.onclick=()=>closeVoice();
globalVoiceOpen.onclick=()=>void returnToActiveVoice();
function syncGlobalVoiceControls(state,{muted,deafened,speaking}){
 if(activeVoice!==state)return;
 globalMute.setAttribute('aria-pressed',String(muted));
 globalMute.disabled=deafened;globalMute.setAttribute('aria-label',deafened?'Muted while deafened':muted?'Unmute microphone':'Mute microphone');
 globalMute.title=globalMute.getAttribute('aria-label');
 globalDeafen.setAttribute('aria-pressed',String(deafened));
 globalDeafen.setAttribute('aria-label',deafened?'Undeafen':'Deafen');
 globalDeafen.title=globalDeafen.getAttribute('aria-label');
 globalVoice.classList.toggle('is-speaking',speaking&&!muted);
}
async function returnToActiveVoice(){
 const state=activeVoice;
 if(!state?.startedAt)return;
 if(s.currentPage!=='messages')go('messages');
 if(peerId!==state.team)await select(state.team);
 if(activeVoice!==state)return;
 layout.classList.add('im-thread-open');
 setVoiceExpanded(true);
}
const teamVoiceStatus=el('p','eh-muted');
teamVoiceStatus.hidden=true;
let teamCallPresence=null, presenceInFlight=false, lastPresenceCheck=0, lastPresenceTeam='';
function drawTeamVoicePresence(){
 const visible=teamCallPresence?.team===peerId&&!!teamCallPresence.count&&voiceReady&&data?.canSend;
 teamVoiceStatus.hidden=!visible;
 if(visible)teamVoiceStatus.textContent='Call in progress · '+teamCallPresence.count+' in voice · '+voiceDuration(teamCallPresence.startedAt,voiceClockNow(teamCallPresence.clock));
}
async function checkTeamVoicePresence(){
 if(s.currentPage!=='messages'||document.hidden||!voiceReady||!data?.canSend||!isGroup(peerId)||!online()||presenceInFlight)return;
 if(Date.now()-lastPresenceCheck<14000&&lastPresenceTeam===peerId)return;
 const id=peerId,version=generation;
 presenceInFlight=true;lastPresenceCheck=Date.now();lastPresenceTeam=id;
 try{
  const auth=await call(threadPath(id)+'/voice/authorize','POST',{});
  if(!valid(version)||peerId!==id||auth?.authorized!==true||auth.teamId!==id.slice(5)||typeof auth.ticket!=='string')return;
  const {readVoicePresence}=await import('../voice/presence.js');
  const result=await readVoicePresence(voiceGateway,auth.ticket);
  if(valid(version)&&peerId===id){
   teamCallPresence=result?{team:id,count:result.count,startedAt:result.startedAt,clock:makeVoiceClock(result.serverNow)}:null;
   drawTeamVoicePresence();
  }
 }catch{
  if(valid(version)&&peerId===id){teamCallPresence=null;drawTeamVoicePresence();}
 }finally{presenceInFlight=false;}
}
setInterval(drawTeamVoicePresence,1000);
setInterval(()=>void checkTeamVoicePresence(),15000);
const voiceDock=el('section','eh-voice-dock');voiceDock.hidden=true;voiceDock.setAttribute('aria-label','Team voice call');
const voiceDockHeader=el('header','eh-voice-dock-header'),voiceDockTitle=el('div','eh-voice-dock-title'),voiceDockName=el('strong'),voiceDockState=el('small','eh-muted','Connecting…'),voiceDockMinimize=iconButton('Hide Call','collapse'),voiceDockLeave=iconButton('Leave Call','hangup');voiceDockMinimize.classList.add('eh-voice-dock-minimize');voiceDockLeave.classList.add('eh-voice-dock-leave');voiceDockState.setAttribute('role','status');voiceDockTitle.append(voiceDockName,voiceDockState);voiceDockHeader.append(voiceDockTitle,voiceDockMinimize,voiceDockLeave);voiceDock.append(voiceDockHeader);
const voiceProgress=iconButton('Return to call','phone'),voiceProgressText=el('span','eh-call-progress-text'),voiceProgressLabel=el('strong','','Call in progress'),voiceProgressTimer=el('small','','00:00');voiceProgress.classList.add('eh-call-progress');voiceProgressText.append(voiceProgressLabel,voiceProgressTimer);voiceProgress.append(voiceProgressText);voiceDockHeader.prepend(voiceProgress);
const voiceSidebar=el('div','eh-voice-sidebar'),voiceSidebarLabel=el('button','eh-btn tiny eh-voice-sidebar-open'),voiceSidebarLeave=iconButton('Leave Call','hangup');voiceSidebarLeave.classList.add('eh-voice-dock-leave');voiceSidebar.hidden=true;voiceSidebarLabel.type=voiceSidebarLeave.type='button';voiceSidebar.append(voiceSidebarLabel,voiceSidebarLeave);aside.append(voiceSidebar);
const voiceStyle=document.createElement('link');voiceStyle.rel='stylesheet';voiceStyle.href=new URL('css/voice.css?v=20261209-communications-1',document.baseURI).href;document.head.append(voiceStyle);
function setVoiceExpanded(expanded){voiceDock.classList.toggle('is-minimized',!expanded);const label=expanded?'Hide Call':'Show Call';voiceDockMinimize.title=label;voiceDockMinimize.setAttribute('aria-label',label);voiceDockMinimize.setAttribute('aria-expanded',String(expanded));fitHeight();}
function makeVoiceClock(serverNow){return Number.isFinite(serverNow)?{serverNow,receivedAt:performance.now()}:null;}
function voiceClockNow(clock){return clock?clock.serverNow+performance.now()-clock.receivedAt:Date.now();}
function voiceDuration(started,now=Date.now()){const seconds=Math.max(0,Math.floor((now-started)/1000));const minutes=Math.floor(seconds/60);return (minutes>=60?Math.floor(minutes/60)+':':'')+String(minutes%60).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');}
function updateVoiceProgress(state,message,connected){if(activeVoice!==state)return;globalVoice.hidden=!connected;voiceControlsActive(connected);clearInterval(state.progressInterval);if(connected){state.startedAt ||=Date.now();voiceDock.classList.add('is-connected');const tick=()=>{if(activeVoice!==state)return;const duration=voiceDuration(state.serverStartedAt??state.startedAt,voiceClockNow(state.clock));voiceProgressTimer.textContent=duration;globalVoiceDetails.textContent=state.teamName+' · '+duration;voiceSidebarLabel.textContent=voiceDockName.textContent+' · '+duration;};tick();state.progressInterval=setInterval(tick,1000);}else{state.startedAt=0;state.serverStartedAt=null;state.clock=null;voiceDock.classList.remove('is-connected');voiceSidebarLabel.textContent=voiceDockName.textContent+' · '+message;}voiceDockState.textContent=message;}
function closeVoice(){globalVoice.hidden=true;voiceControlsActive(false);audioSettings?.setRoom(null);globalVoice.classList.remove('is-speaking');if(activeVoice){const old=activeVoice;activeVoice=null;clearInterval(old.progressInterval);old.room?.destroy();old.container.remove();}voiceDock.classList.remove('is-connected');voiceDock.hidden=true;voiceSidebar.hidden=true;thread.classList.remove('has-voice-call');setVoiceExpanded(true);}
voiceDockLeave.type=voiceDockMinimize.type='button';voiceDockLeave.onclick=voiceSidebarLeave.onclick=closeVoice;voiceDockMinimize.onclick=()=>{if(activeVoice&&activeVoice.team!==peerId){void select(activeVoice.team).then(()=>setVoiceExpanded(true));return;}setVoiceExpanded(voiceDock.classList.contains('is-minimized'));};voiceSidebarLabel.onclick=()=>{if(!activeVoice)return;if(peerId===activeVoice.team){layout.classList.add('im-thread-open');setVoiceExpanded(true);}else void select(activeVoice.team).then(()=>setVoiceExpanded(true));};
voiceProgress.onclick=()=>voiceSidebarLabel.onclick();
function clearVoiceAccess(){voiceCheck++;voiceReady=false;teamCallButton.hidden=true;}
async function checkVoiceAccess(){
 const request=++voiceCheck,uid=owner(),currentScope=scope,session=window.Clerk?.session;
 if(!voiceGateway||!uid||!session||!currentScope||!online()){clearVoiceAccess();return;}
 let allowed=false;try{allowed=(await call('/voice-status')).enabled===true;}catch{}
 if(request!==voiceCheck||owner()!==uid||scope!==currentScope||window.Clerk?.session!==session)return;
 voiceReady=allowed;if(!allowed&&activeVoice)closeVoice();if(data)drawHeader();
}
fetch(new URL('voice/config.json',document.baseURI),{cache:'no-store',credentials:'same-origin',redirect:'error'}).then(response=>response.ok?response.json():null).then(config=>{voiceGateway=config?.enabled===true&&config.gateway==='https://voice-pilot.esportshub.tech'?config.gateway:'';void checkVoiceAccess();}).catch(()=>{});
teamCallButton.onclick=async()=>{
 if(!voiceReady||!data?.peer?.group||!data.canSend||!online()||!isGroup(peerId))return;
 const session=window.Clerk?.session,id=peerId,uid=owner(),version=generation;
 if(!session||!uid)return;
 if(activeVoice){if(activeVoice.team!==id){status.textContent='Leave the current team call before joining another.';return;}layout.classList.add('im-thread-open');setVoiceExpanded(true);return;}
 teamCallButton.disabled=true;
 try{
  const {mountVoiceRoom}=await import('./voice-room.js?v=23');
  if(!valid(version)||owner()!==uid||peerId!==id||window.Clerk?.session!==session)throw Error('Your conversation or account changed.');
  const container=el('div','eh-native-voice-container');voiceDock.append(container);voiceDockName.textContent=data.peer.name+' · Voice';voiceDockState.textContent='Ready to join';voiceDock.hidden=false;voiceSidebar.hidden=false;voiceSidebarLabel.textContent=data.peer.name+' · Voice';thread.classList.add('has-voice-call');setVoiceExpanded(true);
  const state={team:id,teamName:data.peer.name,container,room:null};activeVoice=state;
  const stillCurrent=()=>activeVoice===state&&owner()===uid&&window.Clerk?.session===session&&voiceReady;
  const profileImage=s.me?.user?.image_url||cachedProfile(uid)?.image_url||window.Clerk?.user?.imageUrl;
  const ownAvatarUrl=profileImage&&trustedAvatar(profileImage)?profileImage:null;
  const preferences=await ensureAudioSettings(uid);
  if(!preferences||!stillCurrent())throw Error('Unable to load voice settings.');
  state.room=mountVoiceRoom(container,{audioOptions:preferences.values(),onLevel:level=>preferences.setLevel(level),onMode:mode=>preferences.setMode(mode),userId:uid,teamId:id,teamName:data.peer.name,avatarUrl:ownAvatarUrl,nickname:s.me?.user?.username||s.me?.user?.display_name||'EsportsHub player',authorize:async()=>{if(!stillCurrent())throw Error('Voice session changed.');const result=await call(threadPath(id)+'/voice/authorize','POST',{});if(!stillCurrent()||result?.authorized!==true||result.teamId!==id.slice(5)||typeof result.ticket!=='string'||!result.ticket)throw Error('Voice access unavailable.');return result.ticket;},onState:(message,connected)=>updateVoiceProgress(state,message,connected),onLeave:closeVoice,onTiming:timing=>{if(activeVoice===state){state.serverStartedAt=timing.callStartedAt;state.clock=makeVoiceClock(timing.serverNow);}},onControls:controls=>syncGlobalVoiceControls(state,controls)});
  preferences.setRoom(state.room);
 }catch(error){closeVoice();if(valid(version))status.textContent=error.message||'Unable to join your team call.';}
 finally{teamCallButton.disabled=false;}
};
const threadSearchToggle=el('button','eh-icon-action im-icon im-history-toggle');threadSearchToggle.type='button';threadSearchToggle.style.display='none';threadSearchToggle.title='Search this conversation';threadSearchToggle.setAttribute('aria-label','Search this conversation');threadSearchToggle.setAttribute('aria-expanded','false');threadSearch.id='imConversationSearch';threadSearchToggle.setAttribute('aria-controls',threadSearch.id);threadSearchToggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5" stroke-linecap="round"/></svg>';actions.prepend(threadSearchToggle);
function setCompactSearch(open,focus=false){thread.classList.toggle('im-search-open',open);threadSearchToggle.setAttribute('aria-expanded',String(open));if(!open&&threadSearch.value){threadSearch.value='';threadSearch.dispatchEvent(new Event('input',{bubbles:true}));}if(focus){if(open)threadSearch.focus();else threadSearchToggle.focus();}fitHeight();}
threadSearchToggle.onclick=()=>setCompactSearch(!thread.classList.contains('im-search-open'),true);
threadSearch.addEventListener('keydown',event=>{if(event.key==='Escape'&&matchMedia('(max-width:360px)').matches&&thread.classList.contains('im-search-open')){event.preventDefault();event.stopPropagation();setCompactSearch(false,true);}});
const transcript=el('div','im-transcript');transcript.setAttribute('role','log');transcript.setAttribute('aria-label','Conversation');transcript.setAttribute('aria-live','polite');transcript.setAttribute('aria-relevant','additions');
const status=el('p','im-status');status.setAttribute('role','status');const form=el('form','im-composer'),text=el('textarea');text.rows=1;text.classList.add('eh-chat-input');text.maxLength=4000;text.placeholder='Write a Message…';text.setAttribute('aria-label','Message');const gifPreview=el('div','im-gif-draft');gifPreview.hidden=true;const gifButton=el('button','eh-icon-action im-insert-gif','GIF');gifButton.type='button';gifButton.title='Insert GIF';gifButton.setAttribute('aria-label','Insert GIF');const composeActions=el('div','im-composer-actions'),emoji=iconButton('Insert Emoji','emoji'),hint=el('small','eh-muted','Enter to Send · Shift+Enter for a New Line'),send=el('button','eh-btn hud-primary','Send');send.type='submit';const composeRow=el('div','eh-chat-compose-row'),attach=el('div','eh-chat-attachments');attach.append(emoji,gifButton);composeRow.append(attach,text,send);form.classList.add('eh-chat-composer');form.append(gifPreview,composeRow,hint);send.setAttribute('aria-label','Send Message');window.EsportsHubComposer?.mount(text);
const empty=el('div','im-empty'),emptyIcon=el('span','im-empty-symbol');emptyIcon.setAttribute('aria-hidden','true');emptyIcon.innerHTML="<svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" fill=\"none\" viewBox=\"0 0 24 24\" stroke-width=\"1.5\" stroke=\"currentColor\" aria-hidden=\"true\" data-slot=\"icon\">\n  <path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 0 1-.825-.242m9.345-8.334a2.126 2.126 0 0 0-.476-.095 48.64 48.64 0 0 0-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0 0 11.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155\"/>\n</svg>\n";empty.append(emptyIcon,el('h2','','Pick a Buddy. Say Hello.'),el('p','eh-muted','Start a conversation with a teammate. They can read it and reply when they return.'));
thread.append(threadHead,threadSearch,voiceDock,transcript,status,form,empty);layout.append(aside,thread);panel.append(layout);add.onclick=()=>{layout.classList.remove('im-thread-open');if(listMobile.matches)setContactSearch(true,true);else search.focus();};back.onclick=()=>{layout.classList.remove('im-thread-open');setCompactSearch(false);if(matchMedia('(max-width:360px)').matches){const selected=buddyList.querySelector('.is-selected');(selected||contactSearchToggle).focus();}else if(!matchMedia('(max-width:900px)').matches)search.focus();};
function avatar(peer){const a=el('span','im-avatar',peer.name.slice(0,2).toUpperCase());a.setAttribute('aria-hidden','true');const imageUrl=peer.image_url||(peer.id===owner()?window.Clerk?.user?.imageUrl:null)||cachedProfile(peer.id)?.image_url||(s.teamMembers||[]).find(p=>String(p.user_id||p.id)===String(peer.id))?.image_url;if(imageUrl&&trustedAvatar(imageUrl)){const img=document.createElement('img');img.src=imageUrl;img.alt='';img.referrerPolicy='no-referrer';img.loading='lazy';img.onerror=()=>{img.remove();a.prepend(document.createTextNode(peer.name.slice(0,2).toUpperCase()));};a.replaceChildren(img);}const dot=el('span','im-presence is-'+peer.presence);a.append(dot);return a;}
function profileButton(peer,label='',className='im-profile-link'){
 const button=el('button',className,label);button.type='button';button.dataset.profile=peer.id;button.dataset.name=peer.name||'Member';button.dataset.role='player';button.setAttribute('aria-label','View '+(peer.name||'Member')+' Profile');button.onclick=()=>{friendDialog?.close();if($('profileDialog')?.open)$('profileDialog').close();};return button;
}
function receiptTime(value,full=false){const date=new Date(value);return Number.isFinite(date.getTime())?(full?date.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'long'}):date.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})):'';}
function clearGifUrls(){for(const url of gifUrls.values())URL.revokeObjectURL(url);gifUrls.clear();gifLoads.clear();}
async function showMessageGif(message,image){
 if(gifUrls.has(message.id)){image.src=gifUrls.get(message.id);return;}const g=generation,uid=owner(),id=peerId;
 try{let pending=gifLoads.get(message.id);if(!pending){pending=(async()=>{const token=await window.Clerk?.session?.getToken();if(!token)throw Error('Sign in to view GIFs');const response=await fetch(apiUrl('/messenger'+threadPath(id)+'/gifs/'+encodeURIComponent(message.id)),{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{Authorization:'Bearer '+token}});if(!response.ok)throw Error('GIF unavailable');if(!(response.headers.get('content-type')||'').startsWith('image/gif'))throw Error('Invalid GIF response');const blob=await response.blob();if(blob.size>2*1024*1024)throw Error('GIF is too large');return blob;})();gifLoads.set(message.id,pending);}
 const blob=await pending;if(!valid(g)||uid!==owner())return;if(!gifUrls.has(message.id))gifUrls.set(message.id,URL.createObjectURL(blob));if(image.isConnected)image.src=gifUrls.get(message.id);
 }catch{if(image.isConnected){const retry=el('button','im-inline','Retry GIF');retry.type='button';retry.onclick=()=>{gifLoads.delete(message.id);retry.replaceWith(image);void showMessageGif(message,image);};image.replaceWith(retry);}}
}
function safeGiphyMedia(value){try{const url=new URL(value);if(window.EsportsHubMessagingTest&&url.origin===location.origin&&url.pathname.includes('/assets/gif-demo/'))return url.href;return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&/^(media[0-9]*|i)\.giphy\.com$/.test(url.hostname)?url.href:null;}catch{return null;}}
async function getGiphyConfig(){if(!giphyConfig)giphyConfig=await call('/gif-config');return giphyConfig;}
async function giphyRequest(endpoint,params={},signal){const config=await getGiphyConfig();if(!config.publicKey)throw Error('GIF search is not connected yet. Add GIPHY_PUBLIC_API_KEY in the Worker settings.');const url=new URL('https://api.giphy.com/v1/gifs'+endpoint);url.searchParams.set('api_key',config.publicKey);for(const [key,value]of Object.entries(params))url.searchParams.set(key,String(value));const response=await fetch(url.href,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error'});if(!response.ok)throw Error(response.status===429?'GIF search is busy. Try again shortly.':'GIF service could not load. Try again.');return response.json();}
async function showGiphy(message,image){const g=generation,uid=owner();try{const result=await giphyRequest('/'+encodeURIComponent(message.giphy_id||message.giphyId)),url=safeGiphyMedia(result.data?.images?.fixed_height?.url||result.data?.images?.original?.url);if(!url)throw Error('GIF unavailable');if(valid(g)&&uid===owner()&&image.isConnected)image.src=url;}catch(error){if(image.isConnected){const notice=el('span','eh-muted im-gif-unavailable',error.message);image.replaceWith(notice);}}}
function insertGif(){
 if(gifDialog?.open)return;const g=generation,id=peerId,dialog=el('dialog','eh-dialog eh-panel im-gif-dialog im-giphy-dialog');gifDialog=dialog;dialog.setAttribute('aria-labelledby','imGiphyTitle');const head=el('header','eh-row'),title=el('h2','','GIFs');title.id='imGiphyTitle';const close=decorateIconAction(el('button'),'Close GIF Picker','close');close.type='button';close.onclick=()=>dialog.close();head.append(title,close);const search=el('input');search.type='search';search.placeholder='Search GIFs';search.setAttribute('aria-label','Search GIFs');const categories=el('div','im-gif-categories');for(const [label,query]of [['Trending',''],['Celebrate','celebrate'],['GG','good game'],['Happy','happy'],['Wow','wow'],['Sorry','sorry']]){const button=el('button','im-gif-category',label);button.type='button';button.onclick=()=>{search.value=query;void load();};categories.append(button);}const grid=el('div','im-gif-grid');grid.setAttribute('aria-label','GIF Results');const notice=el('p','eh-muted');notice.setAttribute('role','status');const more=el('button','eh-btn tiny','Load More');more.type='button';more.hidden=true;const foot=el('footer','eh-row'),credit=el('a','','Powered By GIPHY');credit.href='https://giphy.com';credit.target='_blank';credit.rel='noopener noreferrer';const upload=el('button','im-inline','Upload GIF Instead');upload.type='button';upload.onclick=()=>{dialog.close();uploadGif();};foot.append(credit,upload);dialog.append(head,search,categories,notice,grid,more,foot);document.body.append(dialog);let revision=0,debounce,controller,offset=0;
 async function load(append=false){clearTimeout(debounce);controller?.abort();controller=new AbortController();const turn=++revision;if(!append){offset=0;grid.replaceChildren();}more.hidden=true;notice.textContent='Loading GIFs…';try{const config=await getGiphyConfig(),query=search.value.trim().slice(0,80),result=await giphyRequest(query?'/search':'/trending',{...(query?{q:query}:{}),limit:18,offset,rating:'pg',lang:'en'},controller.signal);if(turn!==revision||!dialog.open||!valid(g))return;notice.textContent=config.demo?'Demo GIF gallery · Live GIPHY search needs your app key.':result.data?.length?'':'No GIFs found. Try another search.';for(const item of result.data||[]){const button=el('button','im-gif-tile');button.type='button';button.setAttribute('aria-label','Insert '+(item.title||'GIF'));const image=el('img'),url=safeGiphyMedia(item.images?.fixed_height?.url||item.images?.original?.url);image.alt=item.title||'GIF';image.loading='lazy';image.referrerPolicy='no-referrer';if(url)image.src=url;else button.disabled=true;button.append(image);button.onclick=()=>{if(!valid(g)||peerId!==id)return;selectedGif='';selectedGiphy={id:item.id,title:String(item.title||'GIF').slice(0,160),url};gifDrafts.set(id,{upload:'',provider:selectedGiphy});drawGifDraft();dialog.close();text.focus();};grid.append(button);}offset+=(result.data||[]).length;more.hidden=!result.data?.length||offset>=Number(result.pagination?.total_count||0);}catch(error){if(turn===revision&&dialog.open&&error.name!=='AbortError')notice.textContent=error.message;}}
 search.oninput=()=>{clearTimeout(debounce);controller?.abort();revision++;debounce=setTimeout(()=>void load(),350);};more.onclick=()=>void load(true);dialog.addEventListener('close',()=>{revision++;controller?.abort();clearTimeout(debounce);dialog.remove();if(gifDialog===dialog)gifDialog=null;});dialog.showModal();search.focus();void load();
}
function drawGifDraft(){gifPreview.replaceChildren();gifPreview.hidden=!selectedGif&&!selectedGiphy;if(!selectedGif&&!selectedGiphy)return;const image=el('img');if(selectedGif)image.src=selectedGif;else image.src=selectedGiphy.url;image.alt='GIF ready to send';const remove=decorateIconAction(el('button'),'Remove GIF','close');remove.type='button';remove.onclick=()=>{selectedGif='';selectedGiphy=null;gifDrafts.delete(peerId);drawGifDraft();};gifPreview.append(image,remove);}
function uploadGif(){
 if(gifDialog?.open)return;const uid=owner(),id=peerId,g=generation;gifDialog=el('dialog','eh-dialog eh-panel im-gif-dialog');gifDialog.setAttribute('aria-labelledby','imGifTitle');const head=el('header','eh-row'),title=el('h2','','Insert GIF');title.id='imGifTitle';const close=decorateIconAction(el('button'),'Close GIF Picker','close');close.type='button';const dialog=gifDialog;close.onclick=()=>dialog.close();head.append(title,close);const info=el('p','eh-muted','Choose a GIF up to 2 MB. It stays private to this conversation and is not loaded from an external image host.'),label=el('label','','GIF File'),input=el('input');input.type='file';input.accept='image/gif,.gif';label.append(input);const preview=el('img','im-gif-picker-preview');preview.hidden=true;preview.alt='Selected GIF preview';const error=el('p','eh-muted');error.setAttribute('role','status');const insert=el('button','eh-btn hud-primary','Insert GIF');insert.type='button';insert.disabled=true;let chosen='',revision=0;input.onchange=async()=>{const turn=++revision;chosen='';insert.disabled=true;preview.hidden=true;error.textContent='';const file=input.files[0];if(!file)return;if(file.size>2*1024*1024){error.textContent='Choose a GIF up to 2 MB.';return;}try{const bytes=new Uint8Array(await file.arrayBuffer()),width=bytes[6]|bytes[7]<<8,height=bytes[8]|bytes[9]<<8;if(bytes.length<13||!['GIF87a','GIF89a'].includes(new TextDecoder().decode(bytes.slice(0,6)))||bytes.at(-1)!==59||!width||!height||width>2048||height>2048||width*height>2097152)throw Error('Choose a valid GIF up to 2048 pixels per side.');const value=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve('data:image/gif;base64,'+String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});if(turn!==revision||!dialog.open)return;chosen=value;preview.src=value;preview.hidden=false;insert.disabled=false;}catch(err){if(turn===revision)error.textContent=err.message||'Could not read this GIF.';}};insert.onclick=()=>{if(!valid(g)||owner()!==uid||peerId!==id){dialog.close();return;}selectedGif=chosen;selectedGiphy=null;gifDrafts.set(id,{upload:chosen,provider:null});drawGifDraft();dialog.close();text.focus();};dialog.append(head,info,label,preview,error,insert);dialog.addEventListener('close',()=>{revision++;dialog.remove();if(gifDialog===dialog)gifDialog=null;});document.body.append(dialog);dialog.showModal();
}
gifButton.onclick=insertGif;
let notificationRefreshTimer;function queueNotificationRefresh(){clearTimeout(notificationRefreshTimer);notificationRefreshTimer=setTimeout(()=>{if(owner())void refreshNotifications(true).catch(()=>{});},100);}
function badgeUpdate(n){if(n!==lastBadge)queueNotificationRefresh();lastBadge=n;badge.hidden=!n;badge.textContent=n>99?'99+':String(n);badge.setAttribute('aria-label',n+' unread messages');}
function drawContacts(){
 voiceSettingsButton.hidden=!owner()||activeViewRole!=='admin';
 buddyList.replaceChildren();const term=search.value.trim().toLowerCase(),recent=new Map(conversations.map(c=>[c.peer.id,c])),all=new Map([...people.map(p=>[p.id,p]),...conversations.map(c=>[c.peer.id,c.peer])]);let count=0;
 for(const [label,test]of [['Team Chats',p=>p.group===true],['Buddies',p=>!p.group&&recent.get(p.id)?.favorite],['Recent Conversations',p=>!p.group&&recent.has(p.id)&&!recent.get(p.id).favorite],['Teammates',p=>!p.group&&!recent.has(p.id)]]){
  const rows=[...all.values()].filter(p=>test(p)&&(!term||p.name.toLowerCase().includes(term)));if(!rows.length)continue;buddyList.append(el('h3','im-list-label',label));
  for(const p of rows){count++;const c=recent.get(p.id),b=el('button','im-contact');b.type='button';b.classList.toggle('is-selected',peerId===p.id);b.setAttribute('aria-pressed',String(peerId===p.id));const copy=el('span','im-contact-copy');copy.append(el('strong','',p.name),el('small','eh-muted',c?.blocked?'Blocked':c?.last?(c.last.content||'GIF'):p.group?((p.game_name?p.game_name+' · ':'')+p.member_count+' Members'):p.status||presenceLabel(p.presence)));if(p.group)b.classList.add('im-team-contact');b.append(p.group?groupAvatar(p):avatar(p),copy);if(c?.unread){b.setAttribute('aria-label',p.name+', '+c.unread+' unread messages');b.append(el('span','im-count',String(c.unread)));}b.onclick=()=>void select(p.id);buddyList.append(b);}
 }
 if(!count)buddyList.append(el('p','im-list-empty eh-muted',term?'No matching teammates.':'No contacts yet. Join a team to connect with teammates and staff.'));
}
function groupAvatar(p){const badge=el('span','im-avatar im-group-avatar');badge.setAttribute('aria-hidden','true');badge.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z"/></svg>';return badge;}
function showGroupRoster(){
 if(!data?.peer?.group)return;
 const group=data.peer,roster=Array.isArray(data.members)?data.members:[],dialog=el('dialog','eh-dialog eh-panel eh-im-group-roster'),head=el('header','eh-row'),title=el('h2','','Members'),close=decorateIconAction(el('button'),'Close Members','close');
 close.type='button';close.onclick=()=>dialog.close();title.id='imGroupRosterTitle';dialog.setAttribute('aria-labelledby',title.id);head.append(title,close);
 const intro=el('div','im-directory-intro'),count=el('strong','',String(roster.length));intro.append(el('div','',group.name),count);
 const search=el('input');search.type='search';search.placeholder='Find a member';search.setAttribute('aria-label','Find a group member');
 const list=el('div','im-group-roster-list'),status=el('p','eh-muted');status.setAttribute('role','status');
 dialog.append(head,intro,search,list,status);
 function draw(){list.replaceChildren();const query=search.value.trim().toLowerCase();const filtered=roster.filter(p=>[p.name,p.username].some(v=>String(v||'').toLowerCase().includes(query))).sort((a,b)=>String(a.name||a.username||'').localeCompare(String(b.name||b.username||'')));
 for(const p of filtered){const row=el('div','im-group-roster-row'),name=String(p.name||p.username||'Member'),copy=el('div','im-directory-copy'),person={...p,name,presence:p.presence||'offline'};copy.append(profileButton(person,name));if(p.username)copy.append(el('small','eh-muted','@'+p.username));row.append(avatar(person),copy,profileButton(person,'Profile','im-friend-profile'));list.append(row);}
 status.textContent=filtered.length?'':roster.length?'No members match your search.':'No members available.';}
 search.oninput=draw;draw();document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
 }
function presenceLabel(value){return ({online:'Online',idle:'Away',dnd:'Do Not Disturb',offline:'Offline'})[value]||'Offline';}
function drawHeader(){const opened=!!data;thread.classList.toggle('has-conversation',opened);teamCallButton.hidden=!voiceReady||!opened||data?.peer?.group!==true||!data?.canSend;if(!opened)return;const group=!!data.peer.group;membersButton.hidden=!group;favorite.hidden=block.hidden=group;thread.classList.toggle('im-group-thread',group);if(group){const copy=el('div');copy.append(el('h2','',data.peer.name),el('p','eh-muted',[data.peer.game_name,data.peer.member_count+' Members','Team Chat'].filter(Boolean).join(' · ')));copy.append(teamVoiceStatus);identity.replaceChildren(groupAvatar(data.peer),copy);drawTeamVoicePresence();void checkTeamVoicePresence();text.disabled=send.disabled=!data.canSend;form.hidden=!data.canSend;status.textContent=!data.canSend?'Team chat access is unavailable.':!online()?'Offline · Queued messages send when reconnected.':'';requestAnimationFrame(()=>window.EsportsHubComposer?.resize(text));return;}const profile=profileButton(data.peer);profile.append(avatar(data.peer));identity.replaceChildren(profile);const copy=el('div');copy.append(profileButton(data.peer,data.peer.name),el('p','eh-muted',presenceLabel(data.peer.presence)+(data.peer.status?' · '+data.peer.status:'')));identity.append(copy);favorite.setAttribute('aria-label',data.favorite?'Remove from Buddies':'Add to Buddies');favorite.title=favorite.getAttribute('aria-label');favorite.classList.toggle('is-on',data.favorite);favorite.setAttribute('aria-pressed',String(data.favorite));block.setAttribute('aria-label',data.blocked?'Unblock Contact':'Block Contact');block.title=block.getAttribute('aria-label');block.classList.toggle('is-on',data.blocked);text.disabled=send.disabled=!data.canSend;form.hidden=!data.canSend;status.textContent=!data.canSend?(data.blocked?'You blocked this contact. Unblock to send messages.':'Messaging is unavailable for this contact.'):!online()?'You’re offline. Keep this tab open until queued messages send.':'';}
function appendText(node,value,query){
 const re=/https?:\/\/[^\s<>]+/g;let at=0;for(const match of value.matchAll(re)){node.append(document.createTextNode(value.slice(at,match.index)));const link=el('a','',match[0]);link.href=match[0];link.target='_blank';link.rel='noopener noreferrer';node.append(link);at=match.index+match[0].length;}node.append(document.createTextNode(value.slice(at)));
}
function drawMessages(force=false,prepend=false){
 const pending=outbox.filter(m=>m.peerId===peerId),query=threadSearch.value.toLowerCase(),signature=JSON.stringify([messages,pending,query,data?.readThrough]);if(!force&&signature===historyVersion)return;historyVersion=signature;const nearBottom=compactChat()?mayFollow()&&bottomGap()<=2:bottomGap()<80,oldHeight=transcript.scrollHeight,oldTop=transcript.scrollTop;transcript.replaceChildren();
 if(nextBefore){const older=el('button','eh-btn tiny','Load Earlier Messages');older.type='button';older.onclick=()=>void loadEarlier(older);transcript.append(older);}
 let day='',previous=null,groupStart=0,previousRow=null;let count=0;for(const m of [...messages,...pending.map(m=>({...m,content:m.text,sender_id:owner(),created_at:m.createdAt,pending:true}))]){
  if(query&&!String(m.content||'').toLowerCase().includes(query)){previous=null;previousRow=null;continue;}count++;const d=new Date(m.created_at),date=d.toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'});if(date!==day){transcript.append(el('div','im-date-divider',date));day=date;previous=null;previousRow=null;}
  const stamp=d.getTime(),grouped=!!previous&&!!m.sender_id&&String(previous.sender_id)===String(m.sender_id)&&!m.pending&&!previous.pending&&Number.isFinite(stamp)&&stamp>=groupStart&&stamp>=new Date(previous.created_at).getTime()&&stamp-groupStart<=300000;
  if(!grouped)groupStart=stamp;
  const mine=m.sender_id===owner(),row=el('article','im-message'+(mine?' is-mine':'')),meta=el('header'),author=mine?(s.me.user.username||'You'):data.peer.group?(m.sender_name||'Member'):data.peer.name,time=el('time','eh-muted',d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}));time.dateTime=m.created_at;time.title=(m.pending?'Queued ':'Sent ')+receiptTime(m.created_at,true);if(m.seq)row.dataset.seq=String(m.seq);const sender=mine?{id:owner(),name:author,presence:'online',image_url:window.Clerk?.user?.imageUrl}:data.peer.group?{id:m.sender_id,name:author,presence:'offline'}:data.peer,profile=profileButton(sender);profile.append(avatar(sender),el('strong','',author));if(grouped){row.classList.add('im-message-continuation');previousRow?.classList.add('im-message-followed');row.title=time.title;row.setAttribute('aria-label',author+' · '+time.textContent);}else meta.append(profile,time);const content=el('p','im-message-content');appendText(content,m.content,query);if(!grouped)row.append(meta);row.append(content);if(m.has_gif||m.gif||m.giphy_id||m.giphyId){const image=el('img','im-message-gif');image.alt='GIF from '+author;image.onload=()=>{if(compactChat()?mayFollow():transcript.scrollHeight-image.getBoundingClientRect().height-transcript.scrollTop-transcript.clientHeight<90)transcript.scrollTop=transcript.scrollHeight;};image.loading='lazy';image.referrerPolicy='no-referrer';row.append(image);if(m.gif)image.src=m.gif;else if(m.giphy_id||m.giphyId)void showGiphy(m,image);else void showMessageGif(m,image);}
  if(mine){const read=!m.pending&&!data.peer.group&&m.seq<=Number(data.readThrough);const state=el('small','im-message-state',m.pending?(m.error?'Not Sent · '+m.error:m.sending?'Sending…':'Queued in This Tab · Keep It Open'):(read?'Read':'Sent'));state.title=m.pending?'Waiting to send':'Sent '+receiptTime(m.created_at,true)+(m.read_at?' · Read '+receiptTime(m.read_at,true):'');if(grouped&&previousRow){const oldState=previousRow.querySelector('.im-message-state');if(oldState)oldState.remove();}row.append(state);if(m.pending){const retry=el('button','im-inline',m.error?'Retry':'Send Now');retry.type='button';retry.disabled=!online()||!!m.sending;retry.onclick=()=>{m.error='';storageSave();void flush();};const cancel=el('button','im-inline','Discard');cancel.type='button';cancel.disabled=!!m.sending;cancel.onclick=()=>{outbox=outbox.filter(x=>x.clientId!==m.clientId);storageSave();drawMessages(true);};row.append(retry,cancel);}}
  transcript.append(row);previous=m;previousRow=row;
 }
 if(!count)transcript.append(el('p','im-empty-history eh-muted',query?'No messages match your search.':data?.peer?.group?'Welcome to your team chat. Send a message to start the conversation.':'This is the start of your conversation. Say hello.'));
 if(prepend){if(compactChat()){manualHistory=true;stickToBottom=false;}transcript.scrollTop=oldTop+transcript.scrollHeight-oldHeight;}else if((force&&!compactChat())||nearBottom||(force&&mayFollow())){followLatest();}else transcript.scrollTop=oldTop;
}
async function select(id){
 teamCallButton.hidden=true;if(activeVoice)setVoiceExpanded(activeVoice.team===id);if(peerId){drafts.set(peerId,text.value);gifDrafts.set(peerId,{upload:selectedGif,provider:selectedGiphy});}gifDialog?.close();clearGifUrls();peerId=id;manualHistory=false;stickToBottom=true;const gifDraft=gifDrafts.get(id);selectedGif=gifDraft?.upload||'';selectedGiphy=gifDraft?.provider||null;drawGifDraft();generation++;const g=generation;data=null;messages=[];nextBefore=null;historyVersion='';text.value=drafts.get(id)||'';window.EsportsHubComposer?.resize(text);threadSearch.value='';setCompactSearch(false);if(listMobile.matches)setContactSearch(false);layout.classList.add('im-thread-open');fitHeight();empty.hidden=true;membersButton.hidden=true;favorite.hidden=block.hidden=true;drawContacts();status.textContent='Opening Conversation…';thread.classList.add('has-conversation');identity.replaceChildren(el('h2','','Loading…'));form.hidden=true;transcript.replaceChildren();
 try{const result=await call(threadPath(id)+'/messages');if(!valid(g))return;data=result;messages=result.messages;nextBefore=result.nextBefore;drawHeader();drawMessages(true);followLatest();drawContacts();await markRead(g);}catch(error){if(!valid(g))return;status.textContent=error.message;const retry=el('button','eh-btn tiny','Retry Conversation');retry.onclick=()=>void select(id);transcript.append(retry);}
}
async function markRead(g){if(!valid(g)||!data||document.hidden||!messages.length||s.currentPage!=='messages'||document.querySelector('dialog[open]'))return;const bounds=transcript.getBoundingClientRect();if(bounds.bottom<=0||bounds.top>=innerHeight)return;const visible=[...transcript.querySelectorAll('.im-message[data-seq]')].filter(row=>{const r=row.getBoundingClientRect();return r.bottom>Math.max(0,bounds.top)&&r.top<Math.min(innerHeight,bounds.bottom);}).map(row=>Number(row.dataset.seq)).filter(Number.isFinite);if(!visible.length)return;const through=Math.max(...visible);if(through<=(readCursors.get(peerId)||0))return;try{await call(threadPath(peerId)+'/read','POST',{through,ownerId:owner()});if(!valid(g))return;readCursors.set(peerId,through);queueNotificationRefresh();const c=conversations.find(c=>c.peer.id===peerId);if(c&&!c.peer.group){badgeUpdate(Math.max(0,lastBadge-c.unread));c.unread=0;drawContacts();}else if(c?.peer.group){const result=await call('/unread');if(valid(g))badgeUpdate(result.unread);}}catch{/* A failed read receipt remains unread and retries with the next visible refresh. */}}
let receiptScrollTimer;transcript.addEventListener('scroll',()=>{clearTimeout(receiptScrollTimer);receiptScrollTimer=setTimeout(()=>void markRead(generation),150);});document.addEventListener('close',()=>{if(s.currentPage==='messages')void markRead(generation);},true);
async function loadEarlier(button){button.disabled=true;const id=peerId,g=generation;try{const result=await call(threadPath(id)+'/messages?before='+nextBefore);if(!valid(g))return;messages=[...result.messages,...messages];nextBefore=result.nextBefore;drawMessages(false,true);}catch(error){status.textContent=error.message;button.disabled=false;}}
async function refresh(){
 if(s.currentPage==='messages')void checkVoiceAccess();
 if(refreshing||!scope||document.hidden||!online())return;refreshing=true;const g=generation,id=peerId;
try{if(s.currentPage!=='messages'&&!activeVoice){const result=await call('/unread');if(valid(g))badgeUpdate(result.unread);return;}
 const result=await call('/inbox');if(!valid(g))return;conversations=result.conversations;badgeUpdate(result.unread);if(activeVoice&&!conversations.some(c=>c.peer.id===activeVoice.team))closeVoice();if(id&&isGroup(id)&&!conversations.some(c=>c.peer.id===id)){generation++;drafts.delete(id);gifDrafts.delete(id);clearGifUrls();peerId='';data=null;messages=[];nextBefore=null;historyVersion='';text.value='';selectedGif='';selectedGiphy=null;drawGifDraft();identity.replaceChildren();transcript.replaceChildren();thread.classList.remove('has-conversation','im-group-thread');layout.classList.remove('im-thread-open');empty.hidden=false;drawContacts();return;}drawContacts();
 if(id&&data){const latest=await call(threadPath(id)+'/messages');if(!valid(g)||id!==peerId)return;data={...data,...latest};const known=new Map(messages.map(m=>[m.seq,m]));latest.messages.forEach(m=>known.set(m.seq,m));messages=[...known.values()].sort((a,b)=>a.seq-b.seq);drawHeader();drawMessages();await markRead(g);}
 }catch(error){if(valid(g)&&s.currentPage==='messages')status.textContent=error.message;}finally{refreshing=false;}
}
async function directory(){const g=generation;try{const result=await call('/people?q='+encodeURIComponent(search.value.trim()));if(!valid(g))return;people=result.people;drawContacts();}catch(error){if(valid(g))status.textContent=error.message;}}
search.oninput=()=>{drawContacts();clearTimeout(searchTimer);searchTimer=setTimeout(()=>void directory(),300);};threadSearch.oninput=()=>drawMessages(true);
text.oninput=()=>{drafts.set(peerId,text.value);window.EsportsHubComposer?.resize(text);};text.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit();}};
emoji.onclick=()=>{const proxy=document.createElement('input');proxy.oninput=()=>{const start=text.selectionStart,end=text.selectionEnd,insertion=proxy.value;if(text.value.length-end+start+insertion.length>4000)return;text.setRangeText(insertion,start,end,'end');text.dispatchEvent(new Event('input'));text.focus();};openEmojiPicker(proxy,emoji);};
form.onsubmit=event=>{event.preventDefault();if(!data?.canSend||!text.value.trim()&&!selectedGif&&!selectedGiphy)return;if(outbox.length>=100){status.textContent='Your outbox is full. Send or discard queued messages first.';return;}const message={clientId:crypto.randomUUID(),peerId,text:text.value.trim(),gif:selectedGif||undefined,giphyId:selectedGiphy?.id,giphyTitle:selectedGiphy?.title,createdAt:new Date().toISOString()};outbox.push(message);if(!storageSave()){outbox.pop();return;}text.value='';window.EsportsHubComposer?.resize(text);drafts.set(peerId,'');selectedGif='';selectedGiphy=null;gifDrafts.delete(peerId);drawGifDraft();manualHistory=false;stickToBottom=true;drawMessages(true);followLatest();void flush();};
async function flush(){
 if(sending||!scope||!online()||!outbox.some(m=>!m.error))return;sending=true;const g=generation,uid=owner();
 try{for(const item of [...outbox]){if(!online()||uid!==owner())break;if(item.error)continue;item.sending=true;drawMessages();try{const result=await call(threadPath(item.peerId)+'/messages','POST',{clientId:item.clientId,text:item.text,gif:item.gif,giphyId:item.giphyId,giphyTitle:item.giphyTitle,ownerId:uid});if(uid!==owner())return;outbox=outbox.filter(m=>m.clientId!==item.clientId);storageSave();if(valid(g)&&item.peerId===peerId){if(!messages.some(m=>m.id===result.id))messages.push(result);drawMessages(true);}}catch(error){item.sending=false;if(error instanceof TypeError||!online()){storageSave();drawMessages();break;}item.error=error.message;storageSave();drawMessages();}}}finally{sending=false;if(uid===owner()){outbox.forEach(m=>m.sending=false);storageSave();void refresh();}}
}
async function preference(patch){if(!data||data.peer?.group)return;const g=generation,id=peerId;try{await call(threadPath(id)+'/preferences','PUT',{...patch,ownerId:owner()});if(!valid(g))return;Object.assign(data,patch);friendsChanged();if(patch.blocked!==undefined){await select(id);}else drawHeader();void refresh();}catch(error){status.textContent=error.message;}}
favorite.onclick=()=>void preference({favorite:!data?.favorite});block.onclick=()=>void preference({blocked:!data?.blocked});
const friendCounts=new Map(),friendReads=new Map();let friendDialog=null;
function friendKey(uid){return profileScope()+'|'+uid;}
async function readFriendCount(uid){const key=friendKey(uid),cached=friendCounts.get(key);if(cached&&cached.expires>Date.now())return cached.count;if(friendReads.has(key))return friendReads.get(key);const pending=api('/messenger/friends/'+encodeURIComponent(uid)+'/count').then(value=>{friendCounts.set(key,{count:value.count,expires:Date.now()+60000});return value.count;}).finally(()=>friendReads.delete(key));friendReads.set(key,pending);return pending;}
async function renderFriendCount(uid){
 const dialog=$('profileDialog');if(!dialog)return;let row=$('pdFriends');if(row)row.remove();const mine=uid===owner(),node=el(mine?'button':'span','eh-profile-friends');node.id='pdFriends';if(mine){node.type='button';node.title='View Your Friends · Only You Can Open This List';node.onclick=()=>void openFriends();}else node.title='Friends';node.append(el('strong','','—'),el('span','','Friends'));dialog.querySelector('.eh-profile-identity').append(node);const current=profileScope();
 try{const count=await readFriendCount(uid);if(!dialog.open||dialog.dataset.profileUser!==uid||current!==profileScope()||!node.isConnected)return;node.querySelector('strong').textContent=String(count);node.querySelector(':scope>span').textContent=count===1?'Friend':'Friends';node.setAttribute('aria-label',count+' '+(count===1?'friend':'friends')+(mine?', view your private friends list':''));}catch{if(node.isConnected){node.querySelector('strong').textContent='—';node.title='Friends count could not load';}}
}
async function openFriends(fromMessages=false){
 const uid=owner(),current=profileScope();if(!uid||!fromMessages&&$('profileDialog')?.dataset.profileUser!==uid)return;
 if(friendDialog?.open)return;friendDialog=el('dialog','eh-dialog eh-panel eh-friends-dialog');friendDialog.setAttribute('aria-labelledby','friendsTitle');const dialog=friendDialog,head=el('header','eh-row'),title=el('h2','','Your Friends');title.id='friendsTitle';const close=decorateIconAction(el('button'),'Close Friends','close');close.type='button';close.onclick=()=>dialog.close();head.append(title,close);const intro=el('p','eh-muted','Your saved buddies. Only you can open this list.'),summary=el('div','im-friends-summary'),tools=el('div','im-friends-tools'),find=el('input');find.type='search';find.placeholder='Search Friends';find.setAttribute('aria-label','Search Friends');const filter=el('select');filter.setAttribute('aria-label','Filter Friends');for(const [value,label]of [['all','All Friends'],['online','Online / Away'],['offline','Offline']]){const option=el('option','',label);option.value=value;filter.append(option);}const sort=el('select');sort.setAttribute('aria-label','Sort Friends');for(const [value,label]of [['online','Online First'],['name','Name A–Z']]){const option=el('option','',label);option.value=value;sort.append(option);}tools.append(find,filter,sort);const list=el('div','eh-friends-list'),state=el('p','eh-muted','Loading Friends…');state.setAttribute('role','status');dialog.append(head,intro,summary,tools,list,state);document.body.append(dialog);dialog.addEventListener('close',()=>{dialog.remove();if(friendDialog===dialog)friendDialog=null;});dialog.showModal();
 try{const [result,inbox]=await Promise.all([api('/messenger/friends'),call('/inbox').catch(()=>({conversations:[]}))]);if(uid!==owner()||current!==profileScope()||!dialog.open)return;const active=result.friends.filter(f=>f.presence!=='offline').length;for(const [n,label]of [[result.count,'Friends'],[active,'Online / Away'],[result.count-active,'Offline']]){const metric=el('div');metric.append(el('strong','',String(n)),el('span','eh-muted',label));summary.append(metric);}const recent=new Map(inbox.conversations.map(c=>[c.peer.id,c]));
 const draw=()=>{list.replaceChildren();const term=find.value.toLowerCase().trim(),friends=result.friends.filter(f=>(filter.value==='all'||(filter.value==='online'?f.presence!=='offline':f.presence==='offline'))&&[f.name,f.username,f.status].some(value=>(value||'').toLowerCase().includes(term))).sort((a,b)=>(sort.value==='online'?Number(a.presence==='offline')-Number(b.presence==='offline'):0)||a.name.localeCompare(b.name));state.textContent=friends.length?'':result.count?'No friends match these filters.':'No friends saved yet. Add a teammate to Buddies in Messages.';for(const friend of friends){const item=el('article','eh-friend-row'),portrait=profileButton(friend);portrait.append(avatar(friend));const copy=el('div','im-friend-copy'),name=profileButton(friend,friend.name);copy.append(name,el('small','eh-muted',presenceLabel(friend.presence)+(friend.username?' · @'+friend.username:'')));if(friend.status)copy.append(el('p','im-friend-status',friend.status));const last=recent.get(friend.id)?.last;if(last)copy.append(el('small','im-friend-last','Last Message · '+receiptTime(last.created_at,true)));const actions=el('div','im-friend-actions'),profile=profileButton(friend,'Profile','im-friend-profile'),message=el('button','eh-btn tiny','Message');message.type='button';message.onclick=()=>{dialog.close();if($('profileDialog').open)$('profileDialog').close();go('messages');void select(friend.id);};actions.append(profile,message);item.append(portrait,copy,actions);list.append(item);}};find.oninput=draw;filter.onchange=draw;sort.onchange=draw;draw();
 }catch(error){state.textContent=error.message;}
}

function friendsChanged(){friendCounts.delete(friendKey(owner()));if($('profileDialog')?.open&&$('profileDialog').dataset.profileUser===owner())void renderFriendCount(owner());}

let fitFrame=0,stickToBottom=true,manualHistory=false;
const compactChat=()=>matchMedia('(max-width:360px)').matches&&layout.classList.contains('im-thread-open')&&s.currentPage==='messages';
const bottomGap=()=>Math.max(0,transcript.scrollHeight-transcript.clientHeight-transcript.scrollTop);
function followLatest(){manualHistory=false;stickToBottom=true;transcript.scrollTop=transcript.scrollHeight;}
function mayFollow(){return stickToBottom&&!manualHistory;}
function fitHeight(){cancelAnimationFrame(fitFrame);fitFrame=requestAnimationFrame(()=>{
 const active=s.currentPage==='messages'&&!panel.classList.contains('hidden');
 const mobile=matchMedia('(max-width:900px)').matches;
 document.documentElement.classList.toggle('eh-mobile-messages',active&&mobile);
 const compactThread=active&&matchMedia('(max-width:360px)').matches&&layout.classList.contains('im-thread-open');
 document.documentElement.classList.toggle('eh-feature-chat-open',compactThread);
 if(!active){document.documentElement.classList.remove('eh-im-keyboard-open');return;}
 const viewport=window.visualViewport,offset=Math.max(0,viewport?.offsetTop||0),height=viewport?.height||window.innerHeight;
 const focused=panel.contains(document.activeElement)&&document.activeElement?.matches('input,textarea,[contenteditable=true]');
 const normalPhone=mobile&&matchMedia('(min-width:361px)').matches;
 const keyboard=normalPhone&&!!focused&&!!viewport&&height<Math.max(document.documentElement.clientHeight,window.innerHeight)-100;
 document.documentElement.classList.toggle('eh-im-keyboard-open',keyboard);
 const header=document.querySelector('#dashboardShell .topbar')?.getBoundingClientRect();
 if(mobile){
  // Use the visible lower edge, not the layout viewport (which may extend behind browser chrome).
  // Header height is measured in layout coordinates, not the panned viewport.
  // During keyboard focus, anchor the entire conversation to the visible viewport.
  const top=keyboard?offset:(compactThread?offset:Math.max(offset,header?.bottom||54));
  const bottom=keyboard?offset+height:Math.min(offset+height,window.innerHeight);
  layout.style.setProperty('--im-mobile-top',Math.ceil(top)+'px');
  layout.style.setProperty('--im-viewport-height',Math.max(0,Math.floor(bottom-top))+'px');
 }else{
  layout.style.setProperty('--im-viewport-height',Math.max(0,Math.floor(offset+height-layout.getBoundingClientRect().top))+'px');
 }
 if(mayFollow())transcript.scrollTop=transcript.scrollHeight;
 });}
transcript.tabIndex=0;
transcript.addEventListener('scroll',()=>{
 if(compactChat()){if(bottomGap()>2){manualHistory=true;stickToBottom=false;}else if(!manualHistory)stickToBottom=true;}
 else{manualHistory=false;stickToBottom=bottomGap()<80;}
},{passive:true});
// Feature-phone directional navigation: intercept only vertical history scrolling,
// not text editing, dialogs, or the open navigation drawer.
thread.addEventListener('keydown',e=>{
 if(!compactChat()||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open],#sidebar.open'))return;
 const key=e.key==='ArrowUp'||e.key==='Up'||e.keyCode===38?'up':e.key==='ArrowDown'||e.key==='Down'||e.keyCode===40?'down':null;
 if(!key)return;
 const active=document.activeElement;
 if(active===threadSearch||active?.matches('input,select,[contenteditable=true]'))return;
 if(active===text&&key==='down')return;
 if(active===text&&key==='up'&&text.value&&text.selectionStart>0)return;
 const max=Math.max(0,transcript.scrollHeight-transcript.clientHeight);
 if(!max)return;
 if(key==='up'&&transcript.scrollTop<=0)return;
 if(key==='down'&&bottomGap()<=2){manualHistory=false;stickToBottom=true;return;}
 e.preventDefault();e.stopPropagation();
 manualHistory=true;stickToBottom=false;
 if(active!==transcript){try{transcript.focus({preventScroll:true});}catch{transcript.focus();}}
 transcript.scrollTop=Math.max(0,Math.min(max,transcript.scrollTop+(key==='up'?-32:32)));
 if(key==='down'&&bottomGap()<=2){manualHistory=false;stickToBottom=true;}
},true);
if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(mayFollow())transcript.scrollTop=transcript.scrollHeight;}).observe(transcript);
panel.addEventListener('focusin',fitHeight);
panel.addEventListener('focusout',fitHeight);
document.addEventListener('eh-page-changed',fitHeight);
 new MutationObserver(fitHeight).observe(layout,{attributes:true,attributeFilter:['class']});
 new MutationObserver(fitHeight).observe(panel,{attributes:true,attributeFilter:['class']});
window.addEventListener('resize',fitHeight);window.visualViewport?.addEventListener('resize',fitHeight);window.visualViewport?.addEventListener('scroll',fitHeight);
window.addEventListener('pageshow',fitHeight);
window.addEventListener('orientationchange',()=>{fitHeight();setTimeout(fitHeight,300);});
panel.addEventListener('focusin',()=>setTimeout(fitHeight,300));
panel.addEventListener('focusout',()=>setTimeout(fitHeight,300));
if(typeof ResizeObserver==='function'){const bar=document.querySelector('#dashboardShell .topbar');if(bar)new ResizeObserver(fitHeight).observe(bar);}
function enter(){
 if(s.currentPage!=='settings')audioSettings?.stopTest();
 void ensureAudioSettings(owner());
 if((owner()?owner()+'|'+activeViewRole:'')!==scope)clearVoiceAccess();
 const next=owner()?owner()+'|'+activeViewRole:'';if(next!==scope){closeVoice();friendDialog?.close();gifDialog?.close();clearGifUrls();gifDrafts.clear();selectedGif='';selectedGiphy=null;drawGifDraft();scope=next;generation++;peerId='';data=null;messages=[];people=[];conversations=[];drafts.clear();readCursors.clear();loadQueue();outbox.forEach(m=>m.sending=false);drawContacts();thread.classList.remove('has-conversation');layout.classList.remove('im-thread-open');badgeUpdate(0);}
 if(!scope)return;requestAnimationFrame(fitHeight);clearTimeout(timer);if(s.currentPage==='messages'){void directory();if(!data)empty.hidden=false;}void refresh();void flush();schedule();
}
function schedule(){clearTimeout(timer);timer=setTimeout(()=>{if(document.hidden){schedule();return;}void refresh();void flush();schedule();},s.currentPage==='messages'?15000:60000);}
document.addEventListener('eh-page-changed',enter);document.addEventListener('visibilitychange',()=>{if(!document.hidden)enter();});window.addEventListener('online',()=>{drawHeader();void flush();void refresh();});window.addEventListener('offline',drawHeader);
window.addEventListener('storage',event=>{if(event.key===key()&&!sending){loadQueue();drawMessages();}if(event.key===window.EsportsHubMessagingTest?.storageKey)void refresh();});
function disconnect(){closeVoice();void ensureAudioSettings('');teamCallButton.hidden=true;clearTimeout(timer);clearTimeout(notificationRefreshTimer);generation++;scope='';peerId='';data=null;messages=[];people=[];conversations=[];drafts.clear();readCursors.clear();friendCounts.clear();friendReads.clear();friendDialog?.close();gifDialog?.close();clearGifUrls();gifDrafts.clear();selectedGif='';selectedGiphy=null;drawGifDraft();outbox=[];text.value='';window.EsportsHubComposer?.resize(text);transcript.replaceChildren();buddyList.replaceChildren();identity.replaceChildren();thread.classList.remove('has-conversation');layout.classList.remove('im-thread-open');badgeUpdate(0);}
window.EsportsHubMessenger={open:enter,openConversation:async id=>{if(!owner())return;go('messages');await select(id);},refresh,renderFriendCount,disconnect,connect:()=>{drawHeader();void flush();void refresh();}};enter();
})();

