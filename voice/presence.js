export function formatVoiceDuration(startedAt, now = Date.now()) {
    const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const parts = [String(minutes % 60).padStart(2, '0'), String(seconds % 60).padStart(2, '0')];
    if (hours) parts.unshift(String(hours));
    return parts.join(':');
}

export async function readVoicePresence(gateway, ticket) {
    const url = new URL('/ws', gateway);
    url.protocol = 'wss:';
    return new Promise(resolve => {
        const protocol = 'eh-voice-presence-v1';
        const socket = new WebSocket(url, [protocol, ticket]);
        const finish = value => {
            clearTimeout(deadline);
            socket.close();
            resolve(value);
        };
        const deadline = setTimeout(() => finish(null), 5000);
        socket.onclose = socket.onerror = () => finish(null);
        socket.onmessage = event => {
            if (socket.protocol !== protocol || typeof event.data !== 'string') return finish(null);
            try {
                const result = JSON.parse(event.data);
                if (result.type !== 'voicePresence' || !Number.isSafeInteger(result.count) ||
                    result.count < 0 || (result.count && !Number.isFinite(result.startedAt))) return finish(null);
                finish(result);
            } catch { finish(null); }
        };
    });
}

export async function prepareVoiceAvatar(url) {
    if (!url) return null;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.src = url;
    await image.decode();
    const size = Math.min(image.naturalWidth, image.naturalHeight);
    if (!size) return null;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(image, (image.naturalWidth-size)/2, (image.naturalHeight-size)/2, size, size, 0, 0, 128, 128);
    const png = canvas.toDataURL('image/png');
    return png.startsWith('data:image/png;base64,') ? png.slice('data:image/png;base64,'.length) : null;
}
