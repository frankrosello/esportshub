export function createVoicePreferences(accountId) {
    const storageKey = 'eh-voice-participant-levels:' + accountId;
    const values = new Map();
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
        for (const [uid, setting] of saved.slice(0, 200)) {
            if (typeof uid === 'string' && typeof setting?.volume === 'number' &&
                setting.volume >= 0 && setting.volume <= 2) {
                values.set(uid, {volume:setting.volume, muted:setting.muted === true});
            }
        }
    } catch {}
    return {
        get(uid) { return values.get(uid) ?? {volume:1,muted:false}; },
        set(uid, value) {
            values.delete(uid);
            values.set(uid,value);
            if (values.size > 200) values.delete(values.keys().next().value);
            try { localStorage.setItem(storageKey,JSON.stringify([...values])); } catch {}
        }
    };
}

export function createVoiceMenu({preferences, applyVolume, moderatorAction, selfAction}) {
    const dialog = document.createElement('dialog');
    dialog.className = 'eh-dialog eh-panel eh-voice-participant-menu';
    dialog.setAttribute('aria-label','Participant voice controls');
    document.body.append(dialog);
    let openTarget = null;
    let opener = null;
    dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
        openTarget = null;
        if (opener?.isConnected) opener.focus();
    });

    const create = (tag, text, className = '') => {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = text;
        return element;
    };
    function toggle(label, checked, onChange) {
        const row = create('label',label);
        const input = create('input','');
        input.type = 'checkbox';
        input.checked = checked;
        input.onchange = () => onChange(input.checked);
        row.append(input);
        return row;
    }
    function action(label, onClick, destructive = false) {
        const button = create('button',label,destructive ? 'eh-voice-moderation-action' : '');
        button.type = 'button';
        button.onclick = onClick;
        return button;
    }
    return {
        open(person, anchor, {self, muted, deafened, admin, point}) {
            opener = anchor;
            openTarget = person.uid;
            const menu = create('div','', 'eh-voice-participant-options');
            const header=create('header','','eh-voice-participant-menu-header');
            const close=action('×',()=>dialog.close());
            close.setAttribute('aria-label','Close voice options');
            header.append(create('strong',person.name || 'Participant'),close);
            menu.append(header);
            if (self) {
                const microphone = toggle('Mute microphone',muted||deafened,()=>selfAction('mute'));
                microphone.querySelector('input').disabled = deafened;
                menu.append(microphone);
                menu.append(toggle('Deafen',deafened,()=>selfAction('deafen')));
            } else {
                const current = preferences.get(person.uid);
                const row = create('label','User volume');
                const volume = create('input','');
                volume.type = 'range';
                volume.min = '0'; volume.max = '200'; volume.step = '5';
                volume.value = String(Math.round(current.volume * 100));
                const value = create('output',volume.value+'%');
                volume.setAttribute('aria-valuetext',value.textContent);
                volume.oninput = () => {
                    value.textContent = volume.value+'%';
                    volume.setAttribute('aria-valuetext',value.textContent);
                    const setting = {...preferences.get(person.uid),volume:Number(volume.value)/100};
                    preferences.set(person.uid,setting);
                    applyVolume(person,setting);
                };
                row.append(volume,value);
                menu.append(row,toggle('Mute for me',current.muted,mutedNow=>{
                    const setting = {...preferences.get(person.uid),muted:mutedNow};
                    preferences.set(person.uid,setting);
                    applyVolume(person,setting,true);
                }));
                if (admin) {
                    const heading = create('strong','Server moderation');
                    heading.className = 'eh-voice-moderation-heading';
                    menu.append(heading);
                    if(person.webVoiceClient) {
                        menu.append(toggle('Server mute',person.muted===true,enabled=>moderatorAction(person,'mute',enabled)));
                        menu.append(toggle('Server deafen',person.deafened===true,enabled=>moderatorAction(person,'deafen',enabled)));
                        menu.append(action('Timeout for 5 minutes',()=>{
                            if(confirm('Timeout '+person.name+' from this team call for five minutes?')) {
                                moderatorAction(person,'timeout');
                                dialog.close();
                            }
                        },true));
                    }
                    menu.append(action('Disconnect from TeamSpeak',()=>{
                        if(confirm('Disconnect '+person.name+' from the TeamSpeak server?')) {
                            moderatorAction(person,'disconnect');
                            dialog.close();
                        }
                    },true));
                }
            }
            dialog.replaceChildren(menu);
            if (!dialog.open) dialog.showModal();
            const anchorBounds=anchor.getBoundingClientRect();
            const left=point?.x ?? anchorBounds.left;
            const below=(point?.y ?? anchorBounds.bottom)+4;
            const edge=8;
            dialog.style.maxHeight='';
            const box=dialog.getBoundingClientRect();
            const roomBelow=innerHeight-below-edge;
            const above=(point?.y ?? anchorBounds.top)-4;
            const useBelow=box.height<=roomBelow || roomBelow>=above-edge;
            dialog.style.maxHeight=Math.max(1,useBelow?roomBelow:above-edge)+'px';
            const height=dialog.getBoundingClientRect().height;
            dialog.style.left=Math.max(edge,Math.min(innerWidth-box.width-edge,left))+'px';
            dialog.style.top=Math.max(edge,useBelow?below:above-height)+'px';
        },
        sync(roster) {
            if (dialog.open && !roster.some(person=>person.uid===openTarget)) dialog.close();
        },
        destroy() { dialog.remove(); }
    };
}
