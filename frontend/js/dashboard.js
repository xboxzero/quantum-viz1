export class QuantumDashboard {
    constructor() {
        this.blochCanvas = document.getElementById('bloch-canvas');
        this.blochCtx = this.blochCanvas.getContext('2d');
        this.probCanvas = document.getElementById('prob-canvas');
        this.probCtx = this.probCanvas.getContext('2d');
        this.spectrumCanvas = document.getElementById('spectrum-canvas');
        this.spectrumCtx = this.spectrumCanvas.getContext('2d');
        this.circuitEl = document.getElementById('circuit-display');
        this.statsEl = document.getElementById('quantum-stats');
    }

    update(frame, audioFreq, audioWave) {
        this._drawBlochSpheres(frame.bloch_spheres);
        this._drawProbabilities(frame.probabilities, frame.phases);
        this._drawSpectrum(audioFreq, audioWave);
        this._updateCircuit(frame.circuit);
        this._updateStats(frame);
    }

    _drawBlochSpheres(spheres) {
        const ctx = this.blochCtx;
        const w = this.blochCanvas.width;
        const h = this.blochCanvas.height;
        ctx.clearRect(0, 0, w, h);

        const count = spheres.length;
        const size = Math.min(w / count - 10, h - 20);
        const r = size / 2 - 5;

        spheres.forEach((s, i) => {
            const cx = (i + 0.5) * (w / count);
            const cy = h / 2;

            ctx.strokeStyle = 'rgba(100, 200, 255, 0.3)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(cx - r, cy);
            ctx.lineTo(cx + r, cy);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx, cy - r);
            ctx.lineTo(cx, cy + r);
            ctx.stroke();

            const px = cx + s.x * r;
            const py = cy - s.z * r;
            const dotSize = 4 + Math.abs(s.y) * 4;

            const hue = ((Math.atan2(s.y, s.x) / Math.PI + 1) * 180) % 360;
            ctx.fillStyle = `hsl(${hue}, 80%, 60%)`;
            ctx.beginPath();
            ctx.arc(px, py, dotSize, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = `hsl(${hue}, 60%, 40%)`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(px, py);
            ctx.stroke();

            ctx.fillStyle = 'rgba(150, 200, 255, 0.7)';
            ctx.font = '10px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`q${i}`, cx, cy + r + 14);
        });
    }

    _drawProbabilities(probs, phases) {
        const ctx = this.probCtx;
        const w = this.probCanvas.width;
        const h = this.probCanvas.height;
        ctx.clearRect(0, 0, w, h);

        const n = probs.length;
        const barW = Math.max(2, (w - 20) / n);

        for (let i = 0; i < n; i++) {
            const barH = probs[i] * (h - 30);
            const x = 10 + i * barW;
            const y = h - 20 - barH;

            const hue = ((phases[i] / Math.PI + 1) * 180) % 360;
            const grad = ctx.createLinearGradient(x, y + barH, x, y);
            grad.addColorStop(0, `hsla(${hue}, 70%, 30%, 0.8)`);
            grad.addColorStop(1, `hsla(${hue}, 90%, 60%, 0.9)`);
            ctx.fillStyle = grad;
            ctx.fillRect(x, y, Math.max(1, barW - 1), barH);
        }

        ctx.fillStyle = 'rgba(150, 200, 255, 0.5)';
        ctx.font = '9px monospace';
        ctx.textAlign = 'center';
        if (n <= 16) {
            for (let i = 0; i < n; i++) {
                const x = 10 + (i + 0.5) * barW;
                const label = '|' + i.toString(2).padStart(Math.log2(n), '0') + '⟩';
                ctx.fillText(label, x, h - 5);
            }
        }
    }

    _drawSpectrum(freqData, waveData) {
        const ctx = this.spectrumCtx;
        const w = this.spectrumCanvas.width;
        const h = this.spectrumCanvas.height;
        ctx.clearRect(0, 0, w, h);

        if (freqData && freqData.length) {
            const barW = w / freqData.length;
            for (let i = 0; i < freqData.length; i++) {
                const v = freqData[i] / 255;
                const barH = v * h * 0.5;
                const hue = (i / freqData.length) * 270;
                ctx.fillStyle = `hsla(${hue}, 80%, 55%, 0.7)`;
                ctx.fillRect(i * barW, h - barH, Math.max(1, barW - 0.5), barH);
            }
        }

        if (waveData && waveData.length) {
            ctx.strokeStyle = 'rgba(0, 255, 180, 0.6)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            const sliceW = w / waveData.length;
            for (let i = 0; i < waveData.length; i++) {
                const v = waveData[i] / 255;
                const y = v * h * 0.4 + h * 0.05;
                if (i === 0) ctx.moveTo(0, y);
                else ctx.lineTo(i * sliceW, y);
            }
            ctx.stroke();
        }
    }

    _updateCircuit(circuitStr) {
        this.circuitEl.textContent = circuitStr;
    }

    _updateStats(frame) {
        const p = frame.params;
        this.statsEl.innerHTML = `
            <div class="stat-row"><span>Qubits</span><span>${frame.num_qubits}</span></div>
            <div class="stat-row"><span>States</span><span>${frame.probabilities.length}</span></div>
            <div class="stat-row"><span>Frame</span><span>${frame.frame}</span></div>
            <div class="stat-row"><span>Entanglement</span><span>${p.entanglement.toFixed(2)}</span></div>
            <div class="stat-row"><span>Turbulence</span><span>${p.turbulence.toFixed(2)}</span></div>
            <div class="stat-row"><span>Flow Speed</span><span>${p.flow_speed.toFixed(2)}</span></div>
            <div class="stat-row"><span>Motion X</span><span>${p.webcam_motion_x.toFixed(3)}</span></div>
            <div class="stat-row"><span>Motion Y</span><span>${p.webcam_motion_y.toFixed(3)}</span></div>
            <div class="stat-row"><span>Audio Vol</span><span>${p.audio_volume.toFixed(3)}</span></div>
        `;
    }
}
