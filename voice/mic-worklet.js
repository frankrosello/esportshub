class VoiceMicCapture extends AudioWorkletProcessor {
    constructor() {
        super();
        this.frame = new Float32Array(960);
        this.offset = 0;
    }

    process(inputs, outputs) {
        const input = inputs[0]?.[0];
        if (!input) return true;
        outputs[0]?.[0]?.set(input);
        for (const sample of input) {
            this.frame[this.offset++] = sample;
            if (this.offset === this.frame.length) {
                this.port.postMessage(this.frame, [this.frame.buffer]);
                this.frame = new Float32Array(960);
                this.offset = 0;
            }
        }
        return true;
    }
}

registerProcessor('eh-voice-mic', VoiceMicCapture);
