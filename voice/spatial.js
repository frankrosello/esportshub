const limit = value => Math.max(-1, Math.min(1, value));

export function defaultVoicePosition(index) {
    const angle = index * 2.399963 + Math.PI / 4;
    return {x: Math.sin(angle) * .65, depth: Math.cos(angle) * .65};
}

export function voicePositionStore(accountId, teamId) {
    const key = 'eh-voice-positions:' + accountId + ':' + teamId;
    let positions = new Map();
    try {
        const saved = JSON.parse(localStorage.getItem(key) || '[]');
        positions = new Map(saved.slice(0, 100).filter(([uid, point]) =>
            typeof uid === 'string' && Number.isFinite(point?.x) &&
            Number.isFinite(point?.depth) && Math.abs(point.x) <= 1 && Math.abs(point.depth) <= 1));
    } catch {}
    function persist() {
        try { localStorage.setItem(key, JSON.stringify([...positions])); } catch {}
    }
    return {
        get(uid, index) { return positions.get(uid) ?? defaultVoicePosition(index); },
        set(uid, point) {
            positions.delete(uid);
            positions.set(uid, {x: limit(point.x), depth: limit(point.depth)});
            if (positions.size > 100) positions.delete(positions.keys().next().value);
            persist();
        },
        reset() { positions.clear(); persist(); }
    };
}

export function mountSpatialSetup() {
    const make = (tag, text, className = '') => {
        const element = document.createElement(tag);
        element.textContent = text;
        element.className = className;
        return element;
    };
    const setup = make('details', '', 'eh-voice-spatial-setup');
    const map = make('div', '', 'eh-voice-spatial-map');
    const listener = make('span', 'You', 'eh-voice-spatial-listener');
    const hint = make('p', '', 'eh-muted');
    const reset = make('button', 'Reset positions', 'eh-btn tiny');
    reset.type = 'button';
    setup.append(make('summary', 'Set up 3D Sound'), hint, map, reset);
    let room = null;
    let unsubscribe;
    let enabled = false;
    let names = '';

    function draw(people, force = false) {
        const signature = JSON.stringify(people.map(({uid, name}) => [uid, name]));
        if (!force && signature === names) return;
        names = signature;
        hint.textContent = !people.length ? 'Join a team call with another person to arrange voices.' :
            'Drag a teammate or use the arrow keys. Positions are saved for this team on this browser.';
        map.hidden = reset.hidden = !people.length;
        reset.disabled = !enabled;
        map.replaceChildren(listener);
        for (const {uid, name, position} of people) {
            const marker = make('button', name, 'eh-btn tiny eh-voice-spatial-marker');
            marker.type = 'button';
            marker.disabled = !enabled;
            let {x, depth} = position;
            function place() {
                marker.style.left = (50 + x * 35) + '%';
                marker.style.top = (50 - depth * 35) + '%';
            }
            function move(nextX, nextDepth) {
                x = limit(nextX);
                depth = limit(nextDepth);
                place();
                room.setVoicePosition(uid, {x, depth});
            }
            marker.onpointerdown = event => {
                if (event.button === 0) marker.setPointerCapture(event.pointerId);
            };
            marker.onpointermove = event => {
                if (!marker.hasPointerCapture(event.pointerId)) return;
                const rect = map.getBoundingClientRect();
                move(((event.clientX - rect.left) / rect.width - .5) / .35,
                    (.5 - (event.clientY - rect.top) / rect.height) / .35);
            };
            marker.onkeydown = event => {
                const step = {ArrowLeft:[-.1,0], ArrowRight:[.1,0], ArrowUp:[0,.1], ArrowDown:[0,-.1]}[event.key];
                if (!step) return;
                event.preventDefault();
                move(x + step[0], depth + step[1]);
            };
            place();
            map.append(marker);
        }
    }
    reset.onclick = () => {
        room?.resetVoicePositions();
        draw(room?.voicePositions() ?? [], true);
    };
    return {
        element: setup,
        setEnabled(value) {
            enabled = value;
            draw(room?.voicePositions() ?? [], true);
        },
        setRoom(next) {
            unsubscribe?.();
            room = next;
            draw(room?.voicePositions() ?? [], true);
            unsubscribe = room?.subscribeVoicePositions?.(draw);
        }
    };
}
