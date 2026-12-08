import { MicCapture, AudioPlayer } from '../voice/audio.js?v=5';
import { existingVoiceIdentity, existingVoiceUid } from '../voice/identity.js';

import { formatVoiceDuration, prepareVoiceAvatar } from '../voice/presence.js';

import { createVoiceMenu, createVoicePreferences } from '../voice/participants.js?v=4';
import { voicePositionStore } from '../voice/spatial.js';

const gatewayOrigin = 'https://voice-pilot.esportshub.tech';
export function teamSpeakNickname(value,userId){
  const clean=(typeof value==='string'?value:'').replace(/[\u0000-\u001f\u007f-\u009f]/g,' ').replace(/\s+/g,' ').trim();
  const limited=Array.from(clean).slice(0,30).join('').slice(0,100).trim();
  if(limited.length>=3)return limited;
  const suffix=String(userId||'').replace(/[^a-zA-Z0-9]/g,'').slice(-6);
  return suffix?'Player-'+suffix:'EsportsHub Player';
}
const node = (tag, cls='', text='') => { const e=document.createElement(tag); e.className=cls; e.textContent=text; return e; };
const iconPaths={phone:'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.2 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72l.6 3.5a2 2 0 0 1-.57 1.91L7.9 10.37a16 16 0 0 0 5.73 5.73l1.25-1.24a2 2 0 0 1 1.91-.57l3.5.6A2 2 0 0 1 22 16.92Z',hangup:'M3 15v-2a2 2 0 0 1 1.1-1.8 17 17 0 0 1 15.8 0A2 2 0 0 1 21 13v2a1 1 0 0 1-1 1h-4l-1-4a13 13 0 0 0-6 0l-1 4H4a1 1 0 0 1-1-1Z',mic:'M9 3a3 3 0 0 1 6 0v9a3 3 0 0 1-6 0V3Z M5 10v2a7 7 0 0 0 14 0v-2 M12 19v3 M8 22h8',micOff:'m2 2 20 20 M9 9v3a3 3 0 0 0 5.1 2.1 M15 9V3a3 3 0 0 0-5.8-1 M5 10v2a7 7 0 0 0 12 5 M19 10v2a7 7 0 0 1-.3 2 M12 19v3 M8 22h8',headphones:'M3 14v-3a9 9 0 0 1 18 0v3 M3 14h4v6H5a2 2 0 0 1-2-2v-4Z M21 14h-4v6h2a2 2 0 0 0 2-2v-4Z',deafen:'m2 2 20 20 M3 14v-3a9 9 0 0 1 2.1-5.8 M9 2.5A9 9 0 0 1 21 11v2 M3 14h4v6H5a2 2 0 0 1-2-2v-4Z M17 17v3h2',radio:'M4 12a8 8 0 0 1 8-8 M20 12a8 8 0 0 0-8-8 M4 12a8 8 0 0 0 8 8 M20 12a8 8 0 0 1-8 8 M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',settings:'M4 7h16 M4 17h16 M9 4v6 M15 14v6'};
function icon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','2');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',iconPaths[name]);svg.append(path);return svg;}
function setControl(b,text,name){b.setAttribute('aria-label',text);b.title=text;b.querySelector('.eh-call-circle').replaceChildren(icon(name));b.querySelector('.eh-call-label').textContent=text;}
const button = (text, name, action, kind='') => { const b=node('button','eh-btn tiny eh-call-control '+kind); b.type='button'; b.onclick=action; b.append(node('span','eh-call-circle'),node('span','eh-call-label'));setControl(b,text,name);return b; };

// Native EsportsHub voice panel. No iframe, shared cookies or gateway UI.
export function mountVoiceRoom(container, {authorize, nickname, userId, teamId, teamName, avatarUrl, audioOptions, onLevel, onMode, onState, onLeave, onControls, onTiming}) {
  let socket=null, context=null, player=null, mic=null, closed=false, joined=false, opening=false, muted=false, deafened=false, ptt=false, ownId=null, roster=[], talkers=new Set(), timer=null;
  let {volume,threshold,playbackBoost,noiseSuppression}=audioOptions;
  let {inputGain,inputDevice,outputDevice,echoCancellation,autoGainControl,automaticThreshold}=audioOptions;
  let stereoVoice=audioOptions.stereoVoice;
  let micGeneration=0, openMic=false, monitoring=false;
  let localSpeaking=false, voiceModerator=false, serverMuted=false, serverDeafened=false;
  const participantPreferences=createVoicePreferences(userId);
  const appliedVolumes=new Map();
  const positionStore=voicePositionStore(userId,teamId);
  const positionListeners=new Set();
  let positionFrame=0;
  let lastSpatialPayload='';
  function voicePositions(){
    return roster.filter(person=>person.id!==ownId&&person.uid).map((person,index)=>({
      id:person.id,uid:person.uid,name:person.name||'Participant',
      position:positionStore.get(person.uid,index)
    }));
  }
  function syncVoicePositions(){
    if(!joined||!stereoVoice)return;
    const positions=voicePositions().slice(0,100).map(({id,uid,position})=>({id,uid,...position}));
    const payload=JSON.stringify(positions);
    if(payload===lastSpatialPayload)return;
    lastSpatialPayload=payload;
    send('setVoicePositions',{positions});
  }
  function notifyVoicePositions(){
    for(const listener of positionListeners)listener(voicePositions());
    syncVoicePositions();
  }
  function scheduleVoicePositions(){
    if(positionFrame)return;
    positionFrame=requestAnimationFrame(()=>{
      positionFrame=0;
      syncVoicePositions();
    });
  }
  function applyParticipantVolume(person, setting){
    const volume=setting.muted?0:setting.volume;
    if(appliedVolumes.get(person.id)?.uid===person.uid&&appliedVolumes.get(person.id)?.volume===volume)return;
    appliedVolumes.set(person.id,{uid:person.uid,volume});
    send('setClientVolume',{clientId:person.id,volume});
  }
  function syncParticipantVolumes(){
    const ids=new Set(roster.map(person=>person.id));
    for(const id of appliedVolumes.keys())if(!ids.has(id))appliedVolumes.delete(id);
    for(const person of roster)if(person.id!==ownId&&person.uid)applyParticipantVolume(person,participantPreferences.get(person.uid));
  }
  const participantMenu=createVoiceMenu({
    preferences:participantPreferences,
    applyVolume:(person,setting,refresh)=>{applyParticipantVolume(person,setting);if(refresh)render();},
    moderatorAction:(person,action,enabled)=>send('moderateVoice',{clientId:person.id,targetUid:person.uid,action,enabled}),
    selfAction:action=>{if(action==='mute')void toggleMic();else deafen.click();}
  });
  let avatarRequest=null, avatarTimer=null, avatarDisplay=false;
  const avatarImages=new Map(), requestedAvatars=new Set();
  const room=node('section','eh-native-voice'); room.setAttribute('aria-label','Team voice room');
  const header=node('div','eh-native-voice-head'); const title=node('strong','',teamName||'Team voice'); const state=node('span','eh-native-voice-state','Ready to join'); state.setAttribute('role','status'); header.append(title,state);
  const grid=node('div','eh-native-voice-grid');
  let gatewayClock=null;
  const timingPoll=setInterval(()=>{if(joined)send('getVoiceTiming');},5000);
  const gatewayNow=()=>gatewayClock?gatewayClock.serverNow+performance.now()-gatewayClock.receivedAt:Date.now();
  const tickParticipantTimers=()=>{
    for(const timer of grid.querySelectorAll('[data-voice-joined-at]')) timer.textContent=formatVoiceDuration(Number(timer.dataset.voiceJoinedAt),gatewayNow());
  };
  const participantClock=setInterval(tickParticipantTimers,1000); const controls=node('div','eh-native-voice-controls');
  const join=button('Join voice','phone',()=>void connect(),'is-join'); const mute=button('Mute','mic',()=>void toggleMic()); const deafen=button('Deafen','headphones',()=>{deafened=!deafened;if(deafened)endLocalVoiceBurst();player?.setVolume(deafened?0:volume);send('setOutputMuted',{muted:deafened});syncInputMute();setControl(deafen,deafened?'Undeafen':'Deafen',deafened?'deafen':'headphones');deafen.setAttribute('aria-pressed',String(deafened));render();});
  const pttButton=button('Push to talk','radio',()=>onMode(ptt?'activation':'ptt'));
  const hold=button('Hold to talk','mic',()=>{});hold.hidden=true;const press=on=>{if(mic)mic.pttPressed=on;hold.setAttribute('aria-pressed',String(on));};hold.onpointerdown=e=>{hold.setPointerCapture(e.pointerId);press(true);};hold.onpointerup=hold.onpointercancel=hold.onlostpointercapture=hold.onblur=()=>press(false);hold.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();press(true);}};hold.onkeyup=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();press(false);}};
  function setInputMode(value){
    ptt=value==='ptt';openMic=value==='open';
    pttButton.setAttribute('aria-pressed',String(ptt));hold.hidden=!ptt;
    if(mic){mic.pushToTalk=ptt;mic.pttPressed=false;mic.continuous=openMic;mic.preRoll=[];mic.pending=[];}
  }
  function setMonitoring(enabled){
    monitoring=!!(enabled&&mic&&player);
    if(monitoring) endLocalVoiceBurst();
    if(mic){mic.preRoll=[];mic.pending=[];mic.activeUntil=0;}
    mic?.setMonitoring(monitoring,player?.getInputNode());
    return monitoring;
  }
  for(const control of [mute,deafen,pttButton,hold])control.setAttribute('aria-pressed','false');
  controls.append(join,mute,deafen,pttButton,hold,button('Leave call','hangup',onLeave,'is-leave'));room.append(header,grid,controls);container.replaceChildren(room);setInputMode(audioOptions.mode);
  function update(message){state.textContent=message;state.classList.toggle('is-live',joined);onState(message,joined);}
  function playerAvatar(initials, imageUrl){
    const avatar=node('span','eh-native-voice-avatar',initials);
    if(!imageUrl)return avatar;
    const image=node('img');
    image.alt='';image.referrerPolicy='no-referrer';
    image.style.cssText='width:100%;height:100%;object-fit:cover;border-radius:inherit';
    image.onerror=()=>avatar.replaceChildren(document.createTextNode(initials));
    image.src=imageUrl;
    avatar.replaceChildren(image);
    return avatar;
  }
  function requestRosterAvatar(){
    if(!joined||!avatarDisplay||avatarRequest)return;
    for(const person of roster){
      if((person.id===ownId&&avatarUrl)||!(/^[a-f0-9]{32}$/i.test(person.avatarHash)))continue;
      const hash=person.avatarHash.toLowerCase(), key=person.id+':'+hash;
      if(requestedAvatars.has(key))continue;
      requestedAvatars.add(key);
      avatarRequest={id:person.id,hash};
      send('getVoiceAvatar',{clientId:person.id});
      avatarTimer=setTimeout(()=>{avatarRequest=null;requestRosterAvatar();},8500);
      return;
    }
  }
  function receiveAvatar(message){
    if(!avatarRequest||message.clientId!==avatarRequest.id||message.hash!==avatarRequest.hash||
       !['image/png','image/jpeg','image/gif','image/webp'].includes(message.mime)||
       typeof message.data!=='string'||message.data.length>437000||!(/^[A-Za-z0-9+/]+={0,2}$/.test(message.data)))return;
    if(roster.some(person=>person.id===message.clientId&&person.avatarHash?.toLowerCase()===message.hash)){
      avatarImages.set(message.clientId+':'+message.hash,'data:'+message.mime+';base64,'+message.data);
      render();
    }
    clearTimeout(avatarTimer);avatarRequest=null;requestRosterAvatar();
  }
  iconPaths.localMute='M4 9h4l5-4v14l-5-4H4z M17 9l5 6 M22 9l-5 6';
  iconPaths.serverMute='M12 2 4 6v5c0 5 3.2 8.8 8 11 4.8-2.2 8-6 8-11V6z M9 9l6 6 M15 9l-6 6';
  function participantStatus(person,isSelf){
    const statuses=[];
    if(isSelf?(muted||deafened):person.inputMuted)statuses.push(['micOff','Microphone muted']);
    if(isSelf?deafened:person.outputMuted)statuses.push(['deafen','Deafened']);
    const restrictedMic=isSelf?serverMuted:person.muted;
    const restrictedAudio=isSelf?serverDeafened:person.deafened;
    if(restrictedMic||restrictedAudio)statuses.push(['serverMute',restrictedMic?'Server muted':'Microphone muted by server deafen']);
    if(restrictedAudio)statuses.push(['deafen','Server deafened','serverMute']);
    if(!isSelf&&person.uid&&participantPreferences.get(person.uid).muted)statuses.push(['localMute','Muted for you']);
    return statuses;
  }
  function appendVoiceStatuses(caption,statuses){
    for(const [symbol,label,kind=symbol] of statuses){
      const badge=node('span','eh-voice-status is-'+kind);
      badge.title=label;
      badge.setAttribute('role','img');
      badge.setAttribute('aria-label',label);
      badge.append(icon(symbol));
      caption.append(badge);
    }
  }
  function render(){participantMenu.sync(roster);grid.replaceChildren();if(!roster.length){const idle=node('div','eh-native-voice-idle');idle.append(playerAvatar(String(nickname||'Player').slice(0,2).toUpperCase(),avatarUrl),node('strong','',opening?'Connecting…':joined?'Waiting for participants…':'Ready to join'),node('small','eh-muted','EsportsHub sets up your TeamSpeak identity on your first join. Your team channel may require an admin to grant access.'));grid.append(idle);}for(const person of roster){const speaking=person.id===ownId?localSpeaking:talkers.has(person.id);const tile=node('article','eh-native-voice-person'+(speaking?' is-speaking':''));const name=String(person.name||'Player');const imageUrl=(person.id===ownId&&avatarUrl)||avatarImages.get(person.id+':'+person.avatarHash?.toLowerCase());const avatar=playerAvatar(name.slice(0,2).toUpperCase(),imageUrl);const caption=node('div','eh-native-voice-caption');const statuses=participantStatus(person,person.id===ownId);caption.append(node('strong','',name+(person.id===ownId?' (you)':'')));appendVoiceStatuses(caption,statuses);if(Number.isFinite(person.voiceJoinedAt)){const elapsed=node('small','eh-muted',formatVoiceDuration(person.voiceJoinedAt,gatewayNow()));elapsed.dataset.voiceJoinedAt=person.voiceJoinedAt;elapsed.title='Time in channel';caption.append(elapsed);}const more=node('button','eh-voice-participant-more','⋯');more.type='button';more.setAttribute('aria-label','Voice options for '+name);more.setAttribute('aria-haspopup','dialog');const openMenu=point=>participantMenu.open(person,more,{self:person.id===ownId,muted,deafened,admin:voiceModerator,point});more.onclick=()=>openMenu();tile.oncontextmenu=event=>{event.preventDefault();openMenu({x:event.clientX,y:event.clientY});};tile.append(avatar,caption,more);tile.setAttribute('aria-label',name+' · '+(statuses.length?statuses.map(([,label])=>label).join(', '):speaking?'Speaking':'Listening'));grid.append(tile);}room.classList.toggle('is-joined',joined);mute.disabled=!joined||deafened;deafen.disabled=pttButton.disabled=hold.disabled=!joined;join.disabled=opening||joined;join.hidden=joined;onControls?.({muted:muted||deafened,deafened,speaking:localSpeaking});}
  function send(type,extra={}){if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type,...extra}));}
  function setLocalSpeaking(speaking){
    if(localSpeaking===speaking)return;
    localSpeaking=speaking;
    render();
  }
  function endLocalVoiceBurst(){
    if(!localSpeaking)return;
    send('endVoiceAudio');
    setLocalSpeaking(false);
  }
  function stopMic(){micGeneration++;endLocalVoiceBurst();setMonitoring(false);onLevel(0);mic?.stop();mic=null;}
  async function startMic(){
    const generation=++micGeneration;
    const capture=new MicCapture(context,{
      threshold,hangoverSeconds:.45,useWorklet:true,echoCancellation,noiseSuppression,autoGainControl,
      automaticThreshold,inputGain,deviceId:inputDevice||undefined,
      onLevel:level=>{
        if(generation===micGeneration)onLevel(level);
      },
      onFrame:pcm=>{
        if(generation!==micGeneration)return;
        const transmitting=joined&&!muted&&!deafened&&!serverMuted&&!serverDeafened&&!monitoring&&socket?.readyState===WebSocket.OPEN&&socket.bufferedAmount<262144;
        if(transmitting){
          send('sendAudio',{pcm});
          setLocalSpeaking(true);
        } else endLocalVoiceBurst();
      },
      onActivity:active=>{if(!active&&generation===micGeneration)endLocalVoiceBurst();}
    });
    try{
      await capture.start();
      if(closed||!joined||generation!==micGeneration){capture.stop();return;}
      mic=capture;mic.inputGain=inputGain;mic.automaticThreshold=automaticThreshold;mic.threshold=threshold;
      mic.pushToTalk=ptt;mic.continuous=openMic;
      muted=false;syncInputMute();
    }catch{
      capture.stop();if(closed||generation!==micGeneration)return;
      muted=true;syncInputMute();setControl(mute,'Enable mic','micOff');update('Microphone unavailable. You can listen.');
    }
    render();
  }
  function syncInputMute(){
    const inputMuted=muted||deafened;
    send('setInputMuted',{muted:inputMuted});
    setControl(mute,deafened?'Muted while deafened':muted?'Unmute':'Mute',inputMuted?'micOff':'mic');
    mute.setAttribute('aria-pressed',String(inputMuted));
  }
  async function toggleMic(){
    if(!joined||deafened)return;
    if(mic){stopMic();muted=true;syncInputMute();render();}
    else await startMic();
  }
  function cleanup(){cancelAnimationFrame(positionFrame);positionFrame=0;lastSpatialPayload='';voiceModerator=false;serverMuted=false;serverDeafened=false;appliedVolumes.clear();gatewayClock=null;clearTimeout(timer);clearTimeout(avatarTimer);avatarRequest=null;avatarDisplay=false;avatarImages.clear();requestedAvatars.clear();stopMic();if(socket){const old=socket;socket=null;try{old.close();}catch{}}player?.dispose();player=null;if(context){void context.close().catch(()=>{});context=null;}joined=false;opening=false;ownId=null;roster=[];talkers.clear();render();notifyVoicePositions();}
  async function connect(registerOnly=false){if(closed||opening||joined)return;opening=true;render();update('Authorizing…');
    try{const existing=registerOnly?existingVoiceIdentity(userId):null;if(registerOnly&&!existing)throw Error('No existing identity found in this browser.');if(!registerOnly){context=new AudioContext({sampleRate:48000});player=new AudioPlayer(context);player.setPlaybackBoost(playbackBoost);player.setVolume(deafened?0:volume);player.unlock();if(outputDevice&&player.supportsOutputSelection())void player.setOutputDevice(outputDevice).catch(()=>update('Selected speaker unavailable. Using system default.'));void context.resume().catch(()=>{});}const ticket=await authorize();if(closed)return;if(typeof ticket!=='string'||!ticket)throw Error('Voice authorization unavailable.');const ws=new WebSocket('wss://'+new URL(gatewayOrigin).host+'/ws',['eh-voice-v1',ticket]);socket=ws;
      timer=setTimeout(()=>{if(socket===ws&&!joined){cleanup();update('Voice connection timed out. Try joining again.');}},20000);
      ws.onopen=()=>{if(socket!==ws||closed)return;if(ws.protocol!=='eh-voice-v1'){cleanup();update('Gateway does not support native calls.');}};
      let hello=false;
      ws.onmessage=event=>{if(socket!==ws||closed||typeof event.data!=='string')return;let msg;try{msg=JSON.parse(event.data);}catch{return;}switch(msg.type){case 'hello':if(hello)return;hello=true;if(msg.identityRegistration!==true){cleanup();update('Identity-aware gateway update required.');return;}if(registerOnly){send('registerIdentity',{identity:existing});update('Linking approved identity…');}else{send('connect',{nickname:teamSpeakNickname(nickname,userId)});update('Joining TeamSpeak…');}break;case 'identityRegistration':if(!registerOnly)return;cleanup();update(msg.ok?'Existing identity linked. Join voice when ready.':'Identity not approved. Contact your administrator.');break;case 'connected':break;case 'voiceRestriction':serverMuted=msg.muted===true;serverDeafened=msg.deafened===true;if(serverMuted||serverDeafened)endLocalVoiceBurst();update(serverDeafened?'Server deafened':serverMuted?'Server muted':'Voice connected');render();break;case 'voiceModerationResult':roster=roster.map(person=>person.id===msg.clientId?{...person,muted:msg.muted,deafened:msg.deafened}:person);render();break;case 'voiceTiming':
        if(!joined||!Number.isFinite(msg.serverNow)||!Array.isArray(msg.clients))break;
        gatewayClock={serverNow:msg.serverNow,receivedAt:performance.now()};
        {const times=new Map(msg.clients.map(client=>[client.id,client]));
        const updated=roster.map(client=>{
          const timing=times.get(client.id);
          if(!timing)return client;
          return {...client,voiceJoinedAt:timing.joinedAt,
            webVoiceClient:timing.webVoiceClient??client.webVoiceClient,
            muted:timing.muted??client.muted,deafened:timing.deafened??client.deafened};
        });
        const changed=updated.some((client,index)=>['voiceJoinedAt','webVoiceClient','muted','deafened']
          .some(key=>client[key]!==roster[index][key]));
        roster=updated;if(changed)render();else tickParticipantTimers();}
        onTiming?.({serverNow:msg.serverNow,callStartedAt:Number.isFinite(msg.callStartedAt)?msg.callStartedAt:null});
        break;case 'voiceAvatar':receiveAvatar(msg);break;case 'channels':if(registerOnly||!Array.isArray(msg.clients)||!msg.clients.some(c=>c.id===msg.ownClientId))return;roster=msg.clients.filter(c=>!c.isQuery);voiceModerator=msg.voiceModerator===true;avatarDisplay=msg.voiceAvatarDisplay===true;ownId=msg.ownClientId;if(!joined){joined=true;opening=false;send('setStereoVoice',{enabled:stereoVoice});if(deafened)send('setOutputMuted',{muted:true});syncInputMute();clearTimeout(timer);update('Voice connected');void startMic();if(msg.avatarSyncEnabled&&avatarUrl){void prepareVoiceAvatar(avatarUrl).then(image=>{if(image&&joined&&socket===ws)send('syncOwnAvatar',{image});}).catch(()=>{});}}render();syncParticipantVolumes();notifyVoicePositions();requestRosterAvatar();break;case 'talkers':if(Array.isArray(msg.clients)){talkers=new Set(msg.clients);render();}break;case 'audioOut':if(joined&&!deafened&&!serverDeafened&&typeof msg.pcm==='string'){try{player?.playFrame(msg.pcm);}catch{}}break;case 'error':cleanup();update(String(msg.message||'Gateway connection failed.').slice(0,200));break;case 'disconnected':cleanup();update('Disconnected from TeamSpeak.');break;}};
      ws.onerror=()=>{if(socket===ws){cleanup();update('Could not reach the voice service. Try joining again.');}};ws.onclose=event=>{if(socket===ws){cleanup();update(event.reason||'Disconnected. Join again to reconnect.');}};
    }catch(error){if(!closed){cleanup();update(error.message||'Unable to connect.');}}
  }
    render();return {
    voicePositions,
    subscribeVoicePositions(listener){positionListeners.add(listener);return ()=>positionListeners.delete(listener);},
    setVoicePosition(uid,point){positionStore.set(uid,point);scheduleVoicePositions();},
    resetVoicePositions(){positionStore.reset();syncVoicePositions();},
    linkIdentity(){void connect(true);},setPreview(enabled){return setMonitoring(enabled);},applyAudioOptions(options){
    const nextMode=ptt?'ptt':openMic?'open':'activation';
    if(options.mode!==nextMode)setInputMode(options.mode);
    volume=options.volume;threshold=options.threshold;playbackBoost=options.playbackBoost;
    player?.setVolume(deafened?0:volume);player?.setPlaybackBoost(playbackBoost);
    inputGain=options.inputGain;automaticThreshold=options.automaticThreshold;
    const inputChanged=inputDevice!==options.inputDevice;
    const processingChanged=noiseSuppression!==options.noiseSuppression||
      echoCancellation!==options.echoCancellation||autoGainControl!==options.autoGainControl;
    inputDevice=options.inputDevice;noiseSuppression=options.noiseSuppression;
    echoCancellation=options.echoCancellation;autoGainControl=options.autoGainControl;
    if(stereoVoice!==options.stereoVoice){
      stereoVoice=options.stereoVoice;
      if(joined){send('setStereoVoice',{enabled:stereoVoice});lastSpatialPayload='';syncVoicePositions();}
    }
    if(outputDevice!==options.outputDevice){
      outputDevice=options.outputDevice;
      if(player?.supportsOutputSelection())void player.setOutputDevice(outputDevice).catch(()=>update('Selected speaker unavailable.'));
    }
    if(mic){
      mic.threshold=threshold;mic.inputGain=inputGain;mic.automaticThreshold=automaticThreshold;
      if(inputChanged){stopMic();void startMic();}
      else if(processingChanged){
        const track=mic.stream?.getAudioTracks()[0];
        if(track)void track.applyConstraints({...track.getConstraints(),noiseSuppression,echoCancellation,autoGainControl})
          .catch(()=>update('Your browser could not apply the microphone processing settings.'));
      }
    }
  },toggleMute(){if(joined)void toggleMic();},toggleDeafen(){if(joined)deafen.click();},destroy(){closed=true;clearInterval(participantClock);clearInterval(timingPoll);cleanup();participantMenu.destroy();room.remove();}};
}
