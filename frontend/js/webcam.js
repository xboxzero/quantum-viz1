export class WebcamProcessor {
    constructor(videoElement, canvasElement) {
        this.video = videoElement;
        this.canvas = canvasElement;
        this.ctx = canvasElement.getContext('2d', { willReadFrequently: true });
        this.prevFrame = null;
        this.motionX = 0;
        this.motionY = 0;
        this.brightness = 0.5;
        this.active = false;
    }

    async start() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { width: 160, height: 120, facingMode: 'user' }
            });
            this.video.srcObject = stream;
            await this.video.play();
            this.canvas.width = 160;
            this.canvas.height = 120;
            this.active = true;
            this._processLoop();
            return true;
        } catch (e) {
            console.warn('Webcam not available:', e.message);
            return false;
        }
    }

    stop() {
        this.active = false;
        if (this.video.srcObject) {
            this.video.srcObject.getTracks().forEach(t => t.stop());
            this.video.srcObject = null;
        }
    }

    _processLoop() {
        if (!this.active) return;

        this.ctx.drawImage(this.video, 0, 0, 160, 120);
        const frame = this.ctx.getImageData(0, 0, 160, 120);

        if (this.prevFrame) {
            this._detectMotion(frame.data, this.prevFrame.data);
        }

        this._calcBrightness(frame.data);
        this.prevFrame = frame;

        requestAnimationFrame(() => this._processLoop());
    }

    _detectMotion(curr, prev) {
        let dx = 0, dy = 0, count = 0;
        const step = 8;

        for (let y = 0; y < 120; y += step) {
            for (let x = 0; x < 160; x += step) {
                const i = (y * 160 + x) * 4;
                const diff = Math.abs(curr[i] - prev[i])
                    + Math.abs(curr[i + 1] - prev[i + 1])
                    + Math.abs(curr[i + 2] - prev[i + 2]);

                if (diff > 60) {
                    dx += (x - 80) / 80;
                    dy += (y - 60) / 60;
                    count++;
                }
            }
        }

        if (count > 2) {
            this.motionX = this.motionX * 0.7 + (dx / count) * 0.3;
            this.motionY = this.motionY * 0.7 + (dy / count) * 0.3;
        } else {
            this.motionX *= 0.95;
            this.motionY *= 0.95;
        }
    }

    _calcBrightness(data) {
        let sum = 0;
        const step = 16;
        let samples = 0;
        for (let i = 0; i < data.length; i += step * 4) {
            sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
            samples++;
        }
        this.brightness = sum / (samples * 255);
    }

    getParams() {
        return {
            webcam_motion_x: Math.max(-1, Math.min(1, this.motionX)),
            webcam_motion_y: Math.max(-1, Math.min(1, this.motionY)),
            webcam_brightness: this.brightness,
        };
    }
}
