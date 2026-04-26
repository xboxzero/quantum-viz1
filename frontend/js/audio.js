export class AudioProcessor {
    constructor() {
        this.audioCtx = null;
        this.analyser = null;
        this.dataArray = null;
        this.freqArray = null;
        this.active = false;
        this.bass = 0;
        this.mid = 0;
        this.treble = 0;
        this.volume = 0;
    }

    async start() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.audioCtx = new AudioContext();
            const source = this.audioCtx.createMediaStreamSource(stream);

            this.analyser = this.audioCtx.createAnalyser();
            this.analyser.fftSize = 256;
            this.analyser.smoothingTimeConstant = 0.8;
            source.connect(this.analyser);

            const bufLen = this.analyser.frequencyBinCount;
            this.freqArray = new Uint8Array(bufLen);
            this.dataArray = new Uint8Array(bufLen);

            this.active = true;
            this._processLoop();
            return true;
        } catch (e) {
            console.warn('Audio not available:', e.message);
            return false;
        }
    }

    _processLoop() {
        if (!this.active) return;

        this.analyser.getByteFrequencyData(this.freqArray);
        this.analyser.getByteTimeDomainData(this.dataArray);

        const bins = this.freqArray.length;
        const bassEnd = Math.floor(bins * 0.15);
        const midEnd = Math.floor(bins * 0.5);

        let bassSum = 0, midSum = 0, trebleSum = 0;
        for (let i = 0; i < bins; i++) {
            const v = this.freqArray[i] / 255;
            if (i < bassEnd) bassSum += v;
            else if (i < midEnd) midSum += v;
            else trebleSum += v;
        }

        this.bass = this.bass * 0.7 + (bassSum / bassEnd) * 0.3;
        this.mid = this.mid * 0.7 + (midSum / (midEnd - bassEnd)) * 0.3;
        this.treble = this.treble * 0.7 + (trebleSum / (bins - midEnd)) * 0.3;

        let volSum = 0;
        for (let i = 0; i < this.dataArray.length; i++) {
            const v = (this.dataArray[i] - 128) / 128;
            volSum += v * v;
        }
        this.volume = this.volume * 0.8 + Math.sqrt(volSum / this.dataArray.length) * 0.2;

        requestAnimationFrame(() => this._processLoop());
    }

    getParams() {
        return {
            audio_bass: this.bass,
            audio_mid: this.mid,
            audio_treble: this.treble,
            audio_volume: this.volume,
        };
    }

    getFrequencyData() {
        return this.freqArray ? Array.from(this.freqArray) : [];
    }

    getWaveformData() {
        return this.dataArray ? Array.from(this.dataArray) : [];
    }
}
