import { MicCapture, AudioPlayer } from '../voice/audio.js';

const gatewayOrigin = 'https://voice-pilot.esportshub.tech';
const node = (tag, cls='', text='') => { const e=document.createElement(tag); e.className=cls; e.textContent=text; return e; };
const button = (text, action) => { const b=node('button','eh-btn tiny',text); b.type='button'; b.onclick=action; return b; };

// Native EsportsHub voice panel. No iframe, shared cookies or gateway UI.
export function mountVoiceRoom(container, {authorize, nickname, userId, onState, onLeave}) {
  let socket=null, context=null, player=null, mic=null, closed=false, joined=false, opening=false, muted=false, deafened=false, ptt=false, ownId=null, roster=[], talkers=new Set(), timer=null;
  let volume=1, micGeneration=0, threshold=0.025;
  const identityKey='eh-voice-identity:'+userId;
  const room=node('section','eh-native-voice'); room.setAttribute('aria-label','Team voice room');
  const header=node('div','eh-native-voice-head'); const title=node('strong','','TEAM VOICE'); const state=node('span','eh-muted','Ready to join'); state.setAttribute('role','status'); header.append(title,state);
  const grid=node('div','eh-native-voice-grid'); const controls=node('div','eh-native-voice-controls');
  const join=button('Join voice',()=>void connect()); const mute=button('Mute',()=>void toggleMic()); const deafen=button('Deafen',()=>{deafened=!deafened;player?.setVolume(deafened?0:volume);send('setOutputMuted',{muted:deafened});deafen.textContent=deafened?'Undeafen':'Deafen';deafen.setAttribute('aria-pressed',String(deafened));});
  const pttButton=button('Push to talk',()=>{ptt=!ptt;pttButton.setAttribute('aria-pressed',String(ptt));if(mic){mic.pushToTalk=ptt;mic.pttPressed=false;}hold.hidden=!ptt;});
  const hold=button('Hold to talk',()=>{});hold.hidden=true;const press=on=>{if(mic)mic.pttPressed=on;};hold.onpointerdown=e=>{hold.setPointerCapture(e.pointerId);press(true);};hold.onpointerup=hold.onpointercancel=hold.onlostpointercapture=hold.onblur=()=>press(false);hold.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();press(true);}};hold.onkeyup=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();press(false);}};
  const settings=node('details','eh-native-voice-settings');settings.append(node('summary','','Audio settings'));
  const slider=(label,value,min,max,step,fn)=>{const row=node('label','',label),r=node('input');r.type='range';r.min=min;r.max=max;r.step=step;r.value=value;r.oninput=()=>fn(Number(r.value));row.append(r);return row;};
  settings.append(slider('Speaker volume',1,0,1.5,.05,v=>{volume=v;player?.setVolume(deafened?0:v);}),slider('Voice activation sensitivity',threshold,.005,.1,.005,v=>{threshold=v;if(mic)mic.threshold=v;}));
  const access=node('a','eh-btn tiny','Authenticate voice gateway');access.href=gatewayOrigin+'/healthz';access.target='_blank';access.rel='noopener noreferrer';
  controls.append(join,mute,deafen,pttButton,hold,button('Leave call',onLeave),access);room.append(header,grid,controls,settings);container.replaceChildren(room);
  function update(message){state.textContent=message;onState(message);}
  function render(){grid.replaceChildren();if(!roster.length)grid.append(node('p','eh-muted',joined?'Waiting for participants…':'Join your assigned team channel.'));for(const person of roster){const tile=node('article','eh-native-voice-person'+(talkers.has(person.id)?' is-speaking':''));const name=String(person.name||'Player');tile.append(node('span','eh-native-voice-avatar',name.slice(0,2).toUpperCase()),node('strong','',name+(person.id===ownId?' (you)':'')),node('small','eh-muted',person.outputMuted?'Deafened':person.inputMuted?'Muted':talkers.has(person.id)?'Speaking':'Listening'));grid.append(tile);}mute.disabled=deafen.disabled=pttButton.disabled=hold.disabled=!joined;join.disabled=opening||joined;}
  function send(type,extra={}){if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type,...extra}));}
  function stopMic(){micGeneration++;mic?.stop();mic=null;}
  async function startMic(){const generation=++micGeneration;const capture=new MicCapture(context,{threshold,echoCancellation:true,noiseSuppression:true,autoGainControl:false,onFrame:pcm=>{if(joined&&!muted&&socket?.readyState===WebSocket.OPEN&&socket.bufferedAmount<262144)send('sendAudio',{pcm});},onActivity:active=>{if(ownId!=null){if(active)talkers.add(ownId);else talkers.delete(ownId);render();}}});capture.pushToTalk=ptt;try{await capture.start();if(closed||!joined||generation!==micGeneration){capture.stop();return;}mic=capture;muted=false;send('setInputMuted',{muted:false});mute.textContent='Mute';}catch{capture.stop();if(closed||generation!==micGeneration)return;muted=true;send('setInputMuted',{muted:true});mute.textContent='Enable mic';update('Microphone unavailable. You can listen.');}}
  async function toggleMic(){if(!joined)return;if(mic){stopMic();muted=true;send('setInputMuted',{muted:true});mute.textContent='Unmute';}else await startMic();mute.setAttribute('aria-pressed',String(muted));}
  function cleanup(){clearTimeout(timer);stopMic();if(socket){const old=socket;socket=null;try{old.close();}catch{}}player?.dispose();player=null;if(context){void context.close().catch(()=>{});context=null;}joined=false;opening=false;ownId=null;roster=[];talkers.clear();render();}
  async function connect(){if(closed||opening||joined)return;opening=true;render();update('Authorizing…');
    try{context=new AudioContext({sampleRate:48000});player=new AudioPlayer(context);player.unlock();void context.resume().catch(()=>{});const ticket=await authorize();if(closed)return;if(typeof ticket!=='string'||!ticket)throw Error('Voice authorization unavailable.');const ws=new WebSocket('wss://'+new URL(gatewayOrigin).host+'/ws',['eh-voice-v1',ticket]);socket=ws;
      timer=setTimeout(()=>{if(socket===ws&&!joined){cleanup();update('Connection timed out. Authenticate the pilot gateway and retry.');}},20000);
      ws.onopen=()=>{if(socket!==ws||closed)return;if(ws.protocol!=='eh-voice-v1'){cleanup();update('Gateway does not support native calls.');return;}let identity;try{identity=localStorage.getItem(identityKey)||undefined;}catch{}send('connect',{nickname:String(nickname||'EsportsHub player').slice(0,100),identity});update('Joining TeamSpeak…');};
      ws.onmessage=event=>{if(socket!==ws||closed||typeof event.data!=='string')return;let msg;try{msg=JSON.parse(event.data);}catch{return;}switch(msg.type){case 'connected':if(typeof msg.identity==='string'&&msg.identity.length<4096)try{localStorage.setItem(identityKey,msg.identity);}catch{}break;case 'channels':if(!Array.isArray(msg.clients)||!msg.clients.some(c=>c.id===msg.ownClientId))return;roster=msg.clients.filter(c=>!c.isQuery);ownId=msg.ownClientId;if(!joined){joined=true;opening=false;clearTimeout(timer);update('Voice connected');void startMic();}render();break;case 'talkers':if(Array.isArray(msg.clients)){talkers=new Set(msg.clients);render();}break;case 'audioOut':if(joined&&!deafened&&typeof msg.pcm==='string'){try{player?.playFrame(msg.pcm);}catch{}}break;case 'error':cleanup();update(String(msg.message||'Gateway connection failed.').slice(0,200));break;case 'disconnected':cleanup();update('Disconnected from TeamSpeak.');break;}};
      ws.onerror=()=>{if(socket===ws){cleanup();update('Gateway connection failed. Authenticate the gateway and retry.');}};ws.onclose=event=>{if(socket===ws){cleanup();update(event.reason||'Disconnected. Join again to reconnect.');}};
    }catch(error){if(!closed){cleanup();update(error.message||'Unable to connect.');}}
  }
  render();return {destroy(){closed=true;cleanup();room.remove();}};
}
