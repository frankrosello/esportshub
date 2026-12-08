import { MicCapture, AudioPlayer } from '../voice/audio.js?v=4';
import { existingVoiceIdentity, existingVoiceUid } from '../voice/identity.js';

import { formatVoiceDuration, prepareVoiceAvatar } from '../voice/presence.js';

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
export function mountVoiceRoom(container, {authorize, nickname, userId, teamName, avatarUrl, settingsHost, onState, onLeave, onControls, onTiming}) {
  let socket=null, context=null, player=null, mic=null, closed=false, joined=false, opening=false, muted=false, deafened=false, ptt=false, ownId=null, roster=[], talkers=new Set(), timer=null;
  let volume=1, micGeneration=0, threshold=0.010;
  const boostKey='eh-voice-playback-boost:'+userId;
  let playbackBoost=0;
  try {
    const saved=Number(localStorage.getItem(boostKey));
    if(Number.isFinite(saved))playbackBoost=Math.max(0,Math.min(12,saved));
  }catch{}
  let openMic=false, noiseSuppression=true, monitoring=false;
  let localSpeaking=false;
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
  const join=button('Join voice','phone',()=>void connect(),'is-join'); const mute=button('Mute','mic',()=>void toggleMic()); const deafen=button('Deafen','headphones',()=>{deafened=!deafened;player?.setVolume(deafened?0:volume);send('setOutputMuted',{muted:deafened});setControl(deafen,deafened?'Undeafen':'Deafen',deafened?'deafen':'headphones');deafen.setAttribute('aria-pressed',String(deafened));render();});
  const pttButton=button('Push to talk','radio',()=>setInputMode(ptt?'activation':'ptt'));
  const hold=button('Hold to talk','mic',()=>{});hold.hidden=true;const press=on=>{if(mic)mic.pttPressed=on;hold.setAttribute('aria-pressed',String(on));};hold.onpointerdown=e=>{hold.setPointerCapture(e.pointerId);press(true);};hold.onpointerup=hold.onpointercancel=hold.onlostpointercapture=hold.onblur=()=>press(false);hold.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();press(true);}};hold.onkeyup=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();press(false);}};
  const settings=node('section','eh-native-voice-settings eh-voice-settings-controls');
  settings.setAttribute('aria-label','Call audio controls');
  const identityInfo=node('p','eh-muted','Looking for existing TeamSpeak identity…');
  const register=node('button','eh-btn tiny','Link approved identity');register.type='button';register.disabled=true;
  register.onclick=()=>void connect(true);
  void existingVoiceUid(userId).then(uid=>{identityInfo.textContent=uid?'Existing browser UID: '+uid:'TeamSpeak setup happens when you join voice.';register.disabled=!uid;});
  settings.append(identityInfo,register);
  const slider=(label,value,min,max,step,fn)=>{const row=node('label','',label),r=node('input');r.type='range';r.min=min;r.max=max;r.step=step;r.value=value;r.oninput=()=>fn(Number(r.value));row.append(r);return row;};
  const modeLabel=node('label','','Microphone mode'), mode=node('select');
  for(const [value,label] of [['activation','Voice activation'],['ptt','Push to talk'],['open','Open mic']]){
    const option=node('option','',label);option.value=value;mode.append(option);
  }
  mode.onchange=()=>setInputMode(mode.value);modeLabel.append(mode);
  const suppressionLabel=node('label','','Noise suppression'), suppression=node('input');
  suppression.type='checkbox';suppression.checked=true;
  suppression.onchange=async()=>{
    const enabled=suppression.checked, track=mic?.stream?.getAudioTracks()[0];
    noiseSuppression=enabled;
    if(!track)return;
    suppression.disabled=true;
    try {
      await track.applyConstraints({...track.getConstraints(),noiseSuppression:enabled});
      if(track.getSettings().noiseSuppression!==enabled) update('This microphone or browser may not support noise suppression.');
    } catch {
      noiseSuppression=!enabled;suppression.checked=noiseSuppression;
      update('Could not change noise suppression.');
    } finally { suppression.disabled=false; }
  };
  suppressionLabel.append(suppression);
  const preview=node('button','eh-btn tiny','Test microphone');
  preview.type='button';preview.disabled=true;preview.title='Use headphones to avoid feedback. Your preview is local.';
  preview.onclick=()=>setMonitoring(!monitoring);
  const levelLabel=node('label','','Microphone input level');
  const levelMeter=node('meter');
  levelMeter.min=0;levelMeter.max=.10;levelMeter.value=0;
  levelMeter.setAttribute('aria-label','Microphone input level');
  levelLabel.append(levelMeter);
  const boostLabel=node('label');
  const boostCaption=node('span','','Playback boost');
  const boostInput=node('input');
  const boostValue=node('output','eh-muted','+'+playbackBoost+' dB');
  boostInput.type='range';boostInput.min=0;boostInput.max=12;boostInput.step=1;boostInput.value=playbackBoost;
  boostInput.setAttribute('aria-valuetext','+'+playbackBoost+' dB');
  boostInput.oninput=()=>{
    playbackBoost=Number(boostInput.value);
    boostValue.textContent='+'+playbackBoost+' dB';
    boostInput.setAttribute('aria-valuetext',boostValue.textContent);
    player?.setPlaybackBoost(playbackBoost);
    try{localStorage.setItem(boostKey,String(playbackBoost));}catch{}
  };
  boostLabel.append(boostCaption,boostInput,boostValue);
  settings.append(modeLabel,suppressionLabel,preview,levelLabel,boostLabel,slider('Speaker volume',1,0,1.5,.05,v=>{volume=v;player?.setVolume(deafened?0:v);}),slider('Voice activation threshold',threshold,.001,.1,.001,v=>{threshold=v;if(mic)mic.threshold=v;}));
  function setInputMode(value){
    mode.value=value;ptt=value==='ptt';openMic=value==='open';
    pttButton.setAttribute('aria-pressed',String(ptt));hold.hidden=!ptt;
    if(mic){mic.pushToTalk=ptt;mic.pttPressed=false;mic.continuous=openMic;mic.preRoll=[];mic.pending=[];}
  }
  function setMonitoring(enabled){
    monitoring=!!(enabled&&mic&&player);
    if(monitoring) endLocalVoiceBurst();
    if(mic){mic.preRoll=[];mic.pending=[];mic.activeUntil=0;}
    mic?.setMonitoring(monitoring,player?.getInputNode());
    preview.textContent=monitoring?'Stop microphone test':'Test microphone';
  }
  for(const control of [mute,deafen,pttButton,hold])control.setAttribute('aria-pressed','false');
  controls.append(join,mute,deafen,pttButton,hold,button('Leave call','hangup',onLeave,'is-leave'));room.append(header,grid,controls);container.replaceChildren(room);settingsHost?.append(settings);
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
  function render(){grid.replaceChildren();if(!roster.length){const idle=node('div','eh-native-voice-idle');idle.append(playerAvatar(String(nickname||'Player').slice(0,2).toUpperCase(),avatarUrl),node('strong','',opening?'Connecting…':joined?'Waiting for participants…':'Ready to join'),node('small','eh-muted','EsportsHub sets up your TeamSpeak identity on your first join. Your team channel may require an admin to grant access.'));grid.append(idle);}for(const person of roster){const speaking=person.id===ownId?localSpeaking:talkers.has(person.id);const tile=node('article','eh-native-voice-person'+(speaking?' is-speaking':''));const name=String(person.name||'Player');const imageUrl=(person.id===ownId&&avatarUrl)||avatarImages.get(person.id+':'+person.avatarHash?.toLowerCase());const avatar=playerAvatar(name.slice(0,2).toUpperCase(),imageUrl);const caption=node('div','eh-native-voice-caption');const isMuted=person.id===ownId?muted:person.inputMuted;const isDeafened=person.id===ownId?deafened:person.outputMuted;caption.append(node('strong','',name+(person.id===ownId?' (you)':'')));if(isDeafened||isMuted){const mark=icon(isDeafened?'deafen':'micOff');mark.setAttribute('aria-label',isDeafened?'Deafened':'Muted');mark.removeAttribute('aria-hidden');caption.append(mark);}if(Number.isFinite(person.voiceJoinedAt)){const elapsed=node('small','eh-muted',formatVoiceDuration(person.voiceJoinedAt,gatewayNow()));elapsed.dataset.voiceJoinedAt=person.voiceJoinedAt;elapsed.title='Time in channel';caption.append(elapsed);}tile.append(avatar,caption);tile.setAttribute('aria-label',name+' · '+(isDeafened?'Deafened':isMuted?'Muted':speaking?'Speaking':'Listening'));grid.append(tile);}room.classList.toggle('is-joined',joined);mute.disabled=deafen.disabled=pttButton.disabled=hold.disabled=!joined;join.disabled=opening||joined;join.hidden=joined;onControls?.({muted,deafened,speaking:localSpeaking});}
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
  function stopMic(){micGeneration++;endLocalVoiceBurst();setMonitoring(false);preview.disabled=true;levelMeter.value=0;mic?.stop();mic=null;}
  async function startMic(){
    const generation=++micGeneration;
    const capture=new MicCapture(context,{
      threshold,hangoverSeconds:.45,useWorklet:true,echoCancellation:true,noiseSuppression,autoGainControl:false,
      onLevel:level=>{
        if(generation===micGeneration&&settings.getClientRects().length)levelMeter.value=Math.min(level,levelMeter.max);
      },
      onFrame:pcm=>{
        if(generation!==micGeneration)return;
        const transmitting=joined&&!muted&&!monitoring&&socket?.readyState===WebSocket.OPEN&&socket.bufferedAmount<262144;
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
      mic=capture;setInputMode(mode.value);preview.disabled=false;
      muted=false;send('setInputMuted',{muted:false});setControl(mute,'Mute','mic');
    }catch{
      capture.stop();if(closed||generation!==micGeneration)return;
      muted=true;send('setInputMuted',{muted:true});setControl(mute,'Enable mic','micOff');update('Microphone unavailable. You can listen.');
    }
    mute.setAttribute('aria-pressed',String(muted));render();
  }
  async function toggleMic(){if(!joined)return;if(mic){stopMic();muted=true;send('setInputMuted',{muted:true});setControl(mute,'Unmute','micOff');}else await startMic();mute.setAttribute('aria-pressed',String(muted));render();}
  function cleanup(){gatewayClock=null;clearTimeout(timer);clearTimeout(avatarTimer);avatarRequest=null;avatarDisplay=false;avatarImages.clear();requestedAvatars.clear();stopMic();if(socket){const old=socket;socket=null;try{old.close();}catch{}}player?.dispose();player=null;if(context){void context.close().catch(()=>{});context=null;}joined=false;opening=false;ownId=null;roster=[];talkers.clear();render();}
  async function connect(registerOnly=false){if(closed||opening||joined)return;opening=true;render();update('Authorizing…');
    try{const existing=registerOnly?existingVoiceIdentity(userId):null;if(registerOnly&&!existing)throw Error('No existing identity found in this browser.');if(!registerOnly){context=new AudioContext({sampleRate:48000});player=new AudioPlayer(context);player.setPlaybackBoost(playbackBoost);player.setVolume(deafened?0:volume);player.unlock();void context.resume().catch(()=>{});}const ticket=await authorize();if(closed)return;if(typeof ticket!=='string'||!ticket)throw Error('Voice authorization unavailable.');const ws=new WebSocket('wss://'+new URL(gatewayOrigin).host+'/ws',['eh-voice-v1',ticket]);socket=ws;
      timer=setTimeout(()=>{if(socket===ws&&!joined){cleanup();update('Voice connection timed out. Try joining again.');}},20000);
      ws.onopen=()=>{if(socket!==ws||closed)return;if(ws.protocol!=='eh-voice-v1'){cleanup();update('Gateway does not support native calls.');}};
      let hello=false;
      ws.onmessage=event=>{if(socket!==ws||closed||typeof event.data!=='string')return;let msg;try{msg=JSON.parse(event.data);}catch{return;}switch(msg.type){case 'hello':if(hello)return;hello=true;if(msg.identityRegistration!==true){cleanup();update('Identity-aware gateway update required.');return;}if(registerOnly){send('registerIdentity',{identity:existing});update('Linking approved identity…');}else{send('connect',{nickname:teamSpeakNickname(nickname,userId)});update('Joining TeamSpeak…');}break;case 'identityRegistration':if(!registerOnly)return;cleanup();update(msg.ok?'Existing identity linked. Join voice when ready.':'Identity not approved. Contact your administrator.');break;case 'connected':break;case 'voiceTiming':
        if(!joined||!Number.isFinite(msg.serverNow)||!Array.isArray(msg.clients))break;
        gatewayClock={serverNow:msg.serverNow,receivedAt:performance.now()};
        {const times=new Map(msg.clients.map(client=>[client.id,client.joinedAt]));
        const updated=roster.map(client=>({...client,voiceJoinedAt:times.get(client.id)}));
        const changed=updated.some((client,index)=>client.voiceJoinedAt!==roster[index].voiceJoinedAt);
        roster=updated;if(changed)render();else tickParticipantTimers();}
        onTiming?.({serverNow:msg.serverNow,callStartedAt:Number.isFinite(msg.callStartedAt)?msg.callStartedAt:null});
        break;case 'voiceAvatar':receiveAvatar(msg);break;case 'channels':if(registerOnly||!Array.isArray(msg.clients)||!msg.clients.some(c=>c.id===msg.ownClientId))return;roster=msg.clients.filter(c=>!c.isQuery);avatarDisplay=msg.voiceAvatarDisplay===true;ownId=msg.ownClientId;if(!joined){joined=true;opening=false;clearTimeout(timer);update('Voice connected');void startMic();if(msg.avatarSyncEnabled&&avatarUrl){void prepareVoiceAvatar(avatarUrl).then(image=>{if(image&&joined&&socket===ws)send('syncOwnAvatar',{image});}).catch(()=>{});}}render();requestRosterAvatar();break;case 'talkers':if(Array.isArray(msg.clients)){talkers=new Set(msg.clients);render();}break;case 'audioOut':if(joined&&!deafened&&typeof msg.pcm==='string'){try{player?.playFrame(msg.pcm);}catch{}}break;case 'error':cleanup();update(String(msg.message||'Gateway connection failed.').slice(0,200));break;case 'disconnected':cleanup();update('Disconnected from TeamSpeak.');break;}};
      ws.onerror=()=>{if(socket===ws){cleanup();update('Could not reach the voice service. Try joining again.');}};ws.onclose=event=>{if(socket===ws){cleanup();update(event.reason||'Disconnected. Join again to reconnect.');}};
    }catch(error){if(!closed){cleanup();update(error.message||'Unable to connect.');}}
  }
  render();return {toggleMute(){if(joined)void toggleMic();},toggleDeafen(){if(joined)deafen.click();},destroy(){closed=true;clearInterval(participantClock);clearInterval(timingPoll);cleanup();settings.remove();room.remove();}};
}
