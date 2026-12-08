import { AudioPlayer, MicCapture } from './audio.js?v=4';
import { existingVoiceUid } from './identity.js';

const defaults = {mode:'activation', noiseSuppression:true, volume:1, threshold:.010, playbackBoost:0};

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
        playbackBoost: bounded(saved.playbackBoost,0,12,defaults.playbackBoost)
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
        onChange({...options});
    }
    function row(label,input,extra) {
        const layout = create('label',label);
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
        return row(label,input,value);
    }
    const mode = create('select');
    for (const [value,label] of [['activation','Voice activation'],['ptt','Push to talk'],['open','Open mic']]) {
        const option = create('option',label);option.value=value;mode.append(option);
    }
    mode.value=options.mode;mode.onchange=()=>save('mode',mode.value);
    const suppression = create('input');
    suppression.type='checkbox';suppression.checked=options.noiseSuppression;
    suppression.onchange=()=>{
        save('noiseSuppression',suppression.checked);
        const track=capture?.stream?.getAudioTracks()[0];
        if(track)void track.applyConstraints({...track.getConstraints(),noiseSuppression:suppression.checked})
            .catch(()=>{status.textContent='Could not change noise suppression for this device.';});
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
            const testCapture=new MicCapture(testContext,{
                useWorklet:true,noiseSuppression:options.noiseSuppression,
                onFrame:()=>{},onLevel:level=>{if(generation===testGeneration)meter.value=Math.min(level,meter.max);}
            });
            capture=testCapture;
            preview.textContent='Stop microphone test';
            await testCapture.start();
            if(generation!==testGeneration){testCapture.stop();return;}
            testCapture.setMonitoring(true,testPlayer.getInputNode());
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
    panel.append(row('Microphone mode',mode),row('Noise suppression',suppression),row('Microphone input level',meter),
        preview,slider('volume','Speaker volume',0,1.5,.05,v=>Math.round(v*100)+'%'),
        slider('playbackBoost','Playback boost',0,12,1,v=>'+'+v+' dB'),
        slider('threshold','Voice activation threshold',.001,.1,.001,v=>v.toFixed(3)),
        identity,link,status);
    host.replaceChildren(panel);
    return {
        values:()=>({...options}),
        setMode(value){mode.value=value;save('mode',value);},
        setRoom(next){
            if(room===next)return;
            stopTest();
            room=next;
            link.disabled=!room||!existingUid;
        },
        setLevel(level){if(!context)meter.value=Math.min(level,meter.max);},
        stopTest,
        destroy(){disposed=true;stopTest();panel.remove();}
    };
}
