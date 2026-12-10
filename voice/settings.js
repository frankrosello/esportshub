import { AudioPlayer, MicCapture } from './audio.js?v=5';
import { existingVoiceUid } from './identity.js';
import { mountSpatialSetup } from './spatial.js';

const defaults = {mode:'activation', noiseSuppression:true, volume:1, threshold:.010, playbackBoost:0};

function effectiveOptions(options) {
    if(options.profile==='studio')return {...options,mode:'open',noiseSuppression:false,echoCancellation:false,autoGainControl:false};
    if(options.profile==='isolation')return {...options,mode:'activation',automaticThreshold:true,noiseSuppression:true,echoCancellation:true};
    return {...options};
}

function bounded(value, low, high, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? Math.max(low,Math.min(high,value)) : fallback;
}

export function mountVoiceSettings(host, accountId, onChange) {
    const key = 'eh-voice-audio-settings:' + accountId;
    let saved = {};
    try {
        saved = JSON.parse(localStorage.getItem(key) || '{}') || {};
        if (saved.playbackBoost === undefined) saved.playbackBoost = Number(localStorage.getItem('eh-voice-playback-boost:'+accountId));
    } catch {}
    const options = {
        mode: ['activation','ptt','open'].includes(saved.mode) ? saved.mode : defaults.mode,
        noiseSuppression: typeof saved.noiseSuppression === 'boolean' ? saved.noiseSuppression : defaults.noiseSuppression,
        volume: bounded(saved.volume,0,1.5,defaults.volume),
        threshold: bounded(saved.threshold,.001,.1,defaults.threshold),
        playbackBoost: bounded(saved.playbackBoost,0,12,defaults.playbackBoost),
        inputGain: bounded(saved.inputGain,0,2,1),
        inputDevice: typeof saved.inputDevice==='string'?saved.inputDevice:'',
        outputDevice: typeof saved.outputDevice==='string'?saved.outputDevice:'',
        profile:['studio','isolation','custom'].includes(saved.profile)?saved.profile:'custom',
        echoCancellation:saved.echoCancellation!==false,
        automaticThreshold:saved.automaticThreshold===true,
        autoGainControl:saved.autoGainControl===true,
        stereoVoice:saved.stereoVoice===true
    };
    const create = (tag,text='') => {
        const element = document.createElement(tag);
        element.textContent = text;
        return element;
    };
    const panel = create('section');
    panel.className = 'eh-voice-settings-controls';
    const status = create('p');
    status.className = 'eh-muted';
    status.setAttribute('role','status');
    let room = null;
    let existingUid = null;
    let capture = null, context = null, player = null;
    let testGeneration = 0, liveTest = false, disposed = false;
    function save(name,value) {
        options[name] = value;
        try { localStorage.setItem(key,JSON.stringify(options)); } catch {}
        onChange(effectiveOptions(options));
    }
    function row(label,input,extra) {
        const layout = create('label',label);
        layout.className='eh-setting-row eh-voice-setting-row';
        layout.append(input);
        if(extra)layout.append(extra);
        return layout;
    }
    function slider(name,label,min,max,step,format) {
        const input = create('input');
        input.type='range';input.min=min;input.max=max;input.step=step;input.value=options[name];
        const value=create('output',format(options[name]));
        input.setAttribute('aria-valuetext',value.textContent);
        input.oninput=()=>{
            const next=Number(input.value);
            save(name,next);
            value.textContent=format(next);
            input.setAttribute('aria-valuetext',value.textContent);
        };
        const layout=row(label,input,value);
        layout.classList.add('eh-setting-range','eh-voice-range-row');
        return layout;
    }
    const supportsSpeaker = typeof HTMLMediaElement.prototype.setSinkId==='function' ||
        typeof globalThis.AudioContext?.prototype?.setSinkId==='function';
    const input = create('select'), output=create('select');
    output.disabled=!supportsSpeaker;
    function setDeviceChoices(select,devices,kind,selected) {
        select.replaceChildren();
        const system=create('option','System default');system.value='';select.append(system);
        let number=0;
        for(const device of devices)if(device.kind===kind&&device.deviceId&&device.deviceId!=='default'){
            const option=create('option',device.label||((kind==='audioinput'?'Microphone ':'Speaker ')+ ++number));
            option.value=device.deviceId;select.append(option);
        }
        if(selected&&![...select.options].some(option=>option.value===selected)){
            const missing=create('option','Saved device (unavailable)');missing.value=selected;select.append(missing);
        }
        select.value=selected;
    }
    async function refreshDevices(){
        const devices=await navigator.mediaDevices?.enumerateDevices().catch(()=>[])??[];
        if(disposed)return;
        setDeviceChoices(input,devices,'audioinput',options.inputDevice);
        setDeviceChoices(output,devices,'audiooutput',options.outputDevice);
    }
    input.onchange=()=>{stopTest();save('inputDevice',input.value);};
    output.onchange=async()=>{
        let id=output.value;
        if(id&&typeof navigator.mediaDevices?.selectAudioOutput==='function'){
            try{id=(await navigator.mediaDevices.selectAudioOutput({deviceId:id})).deviceId;}
            catch{output.value=options.outputDevice;return;}
        }
        save('outputDevice',id);
        if(player?.supportsOutputSelection())void player.setOutputDevice(id).catch(()=>{status.textContent='Could not switch to that speaker.';});
    };
    navigator.mediaDevices?.addEventListener('devicechange',refreshDevices);
    void refreshDevices();
    const mode = create('select');
    for (const [value,label] of [['activation','Voice activation'],['ptt','Push to talk'],['open','Open mic']]) {
        const option = create('option',label);option.value=value;mode.append(option);
    }
    mode.value=options.mode;mode.onchange=()=>save('mode',mode.value);
    const suppression = create('select');
    for(const [value,label] of [['on','Browser noise suppression'],['off','Off']]){
        const option=create('option',label);option.value=value;suppression.append(option);
    }
    suppression.value=options.noiseSuppression?'on':'off';
    suppression.onchange=()=>{
        stopTest();save('noiseSuppression',suppression.value==='on');
    };
    const meter = create('meter');
    meter.min=0;meter.max=.1;meter.value=0;
    const preview = create('button','Test microphone');
    preview.type='button';preview.className='eh-btn tiny';
    preview.title='Use headphones. The microphone test is local.';
    function stopTest() {
        testGeneration++;
        if(liveTest)room?.setPreview(false);
        liveTest=false;
        capture?.stop();capture=null;
        player?.dispose();player=null;
        if(context)void context.close().catch(()=>{});
        context=null;
        preview.textContent='Test microphone';
        meter.value=0;
    }
    async function startTest() {
        status.textContent='';
        if(room?.setPreview(true)) {
            liveTest=true;
            preview.textContent='Stop microphone test';
            return;
        }
        const generation=++testGeneration;
        try {
            const testContext=new AudioContext({sampleRate:48000});
            context=testContext;
            const testPlayer=new AudioPlayer(testContext);
            player=testPlayer;
            testPlayer.setVolume(.25);
            testPlayer.unlock();
            void testContext.resume().catch(()=>{});
            if(options.outputDevice&&testPlayer.supportsOutputSelection()){
                try{await testPlayer.setOutputDevice(options.outputDevice);}
                catch{status.textContent='Selected speaker unavailable. Using the system default.';}
            }
            if(generation!==testGeneration)return;
            const current=effectiveOptions(options);
            const testCapture=new MicCapture(testContext,{
                deviceId:current.inputDevice||undefined,inputGain:current.inputGain,
                noiseSuppression:current.noiseSuppression,echoCancellation:current.echoCancellation,
                autoGainControl:current.autoGainControl,
                onFrame:()=>{},onLevel:level=>{if(generation===testGeneration)meter.value=Math.min(level,meter.max);}
            });
            capture=testCapture;
            preview.textContent='Stop microphone test';
            await testCapture.start();
            if(generation!==testGeneration){testCapture.stop();return;}
            testCapture.setMonitoring(true,testPlayer.getInputNode());
            void refreshDevices();
        } catch {
            if(generation!==testGeneration)return;
            stopTest();
            status.textContent='Microphone unavailable. Check browser permissions and the selected input.';
        }
    }
    preview.onclick=()=>{if(context||liveTest)stopTest();else void startTest();};
    const identity=create('p','Checking for an existing TeamSpeak identity…');
    identity.className='eh-muted';
    const link=create('button','Link approved identity');
    link.type='button';link.className='eh-btn tiny';link.disabled=true;
    link.onclick=()=>room?.linkIdentity();
    void existingVoiceUid(accountId).then(uid=>{
        if(disposed)return;
        existingUid=uid;
        identity.textContent=uid?'Existing browser UID: '+uid:'EsportsHub sets up your TeamSpeak identity on first join.';
        link.hidden=!uid;
        link.disabled=!room||!uid;
        if(uid&&!room)link.title='Open a team call to link this identity.';
    });
    const section=(title)=>{
        const group=create('section');group.className='eh-setting-section eh-voice-setting-section';group.append(create('h3',title));return group;
    };
    function toggle(name,label,change){
        const control=create('input');control.type='checkbox';control.checked=options[name];
        control.className='eh-voice-switch';control.setAttribute('role','switch');
        control.onchange=()=>{stopTest();save(name,control.checked);change?.(control.checked);};
        return row(label,control);
    }
    const devices=section('Devices');
    const deviceGrid=create('div');deviceGrid.className='eh-grid two eh-voice-device-grid';
    deviceGrid.append(row('Microphone',input),row('Speaker',output),
        slider('inputGain','Microphone volume',0,2,.05,v=>Math.round(v*100)+'%'),
        slider('volume','Speaker volume',0,1.5,.05,v=>Math.round(v*100)+'%'));
    const micTest=create('div');micTest.className='eh-voice-mic-test';
    meter.setAttribute('aria-label','Microphone input level');
    micTest.append(preview,meter);
    devices.append(deviceGrid,micTest,status);
    if(!supportsSpeaker){
        const note=create('p','This browser uses the system speaker. Change it in your operating system settings.');
        note.className='eh-muted';devices.append(note);
    }
    const profiles=section('Input profile');
    const profileList=create('fieldset');profileList.className='eh-setting-choice-list eh-voice-profile-list';
    const profileRadios=new Map();
    const custom=create('div');custom.className='eh-voice-custom-controls';
    const threshold=slider('threshold','Input sensitivity threshold',.001,.1,.001,v=>v.toFixed(3));
    threshold.hidden=options.automaticThreshold;
    custom.append(toggle('automaticThreshold','Automatically adjust input sensitivity',enabled=>{threshold.hidden=enabled;}),
        threshold,row('Noise suppression',suppression),toggle('echoCancellation','Echo cancellation'));
    for(const [value,label,detail] of [
        ['isolation','Voice isolation','Use browser noise suppression and automatic sensitivity.'],
        ['studio','Studio','Use open mic with input processing off.'],
        ['custom','Custom','Set voice activation, processing, and sensitivity yourself.']
    ]){
        const item=create('label');item.className='eh-setting-choice eh-voice-profile';
        const radio=create('input');radio.type='radio';radio.name='eh-voice-input-profile';radio.value=value;radio.checked=options.profile===value;
        radio.onchange=()=>{if(radio.checked){stopTest();save('profile',value);custom.hidden=value!=='custom';}};
        profileRadios.set(value,radio);
        const copy=create('span'),note=create('small',detail);note.className='eh-muted';
        copy.append(create('strong',label),note);item.append(radio,copy);profileList.append(item);
    }
    custom.hidden=options.profile!=='custom';
    profiles.append(profileList,custom);
    const spatial=mountSpatialSetup();
    const spatialSection=section('3D Sound');
    spatialSection.append(toggle('stereoVoice','Enable 3D Sound',spatial.setEnabled),spatial.element);
    spatial.setEnabled(options.stereoVoice);
    custom.append(row('Microphone mode',mode));
    const advanced=create('details');advanced.className='eh-voice-setting-section eh-voice-advanced';
    advanced.append(create('summary','Advanced voice settings'),
        toggle('autoGainControl','Automatic gain control'),
        slider('playbackBoost','Playback boost',0,12,1,v=>'+'+v+' dB'));
    const account=section('TeamSpeak identity');account.append(identity,link);
    panel.append(devices,profiles,spatialSection,advanced,account);
    host.replaceChildren(panel);
    return {
        values:()=>effectiveOptions(options),
        setMode(value){options.profile='custom';profileRadios.get('custom').checked=true;custom.hidden=false;mode.value=value;save('mode',value);},
        setRoom(next){
            if(room===next)return;
            stopTest();
            room=next; spatial.setRoom(room);
            link.disabled=!room||!existingUid;
        },
        setLevel(level){if(!context)meter.value=Math.min(level,meter.max);},
        stopTest,
        destroy(){disposed=true;spatial.setRoom(null);navigator.mediaDevices?.removeEventListener('devicechange',refreshDevices);stopTest();panel.remove();}
    };
}
