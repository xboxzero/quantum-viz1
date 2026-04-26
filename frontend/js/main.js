import { WaterRenderer } from './water.js';
import { WebcamProcessor } from './webcam.js';
import { AudioProcessor } from './audio.js';
import { QuantumDashboard } from './dashboard.js';

let water, webcam, audio, dashboard, ws;
let connected = false;

function init() {
    water = new WaterRenderer(document.getElementById('render-container'));
    dashboard = new QuantumDashboard();

    webcam = new WebcamProcessor(
        document.getElementById('webcam-video'),
        document.getElementById('webcam-canvas')
    );
    audio = new AudioProcessor();

    setupWebSocket();
    setupControls();
    animate();
}

function setupWebSocket() {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${proto}//${location.host}/ws`);

    ws.onopen = () => {
        connected = true;
        document.getElementById('status').textContent = 'Connected';
        document.getElementById('status').className = 'status connected';
    };

    ws.onmessage = (event) => {
        const frame = JSON.parse(event.data);
        water.updateParticles(frame.particles);
        dashboard.update(frame, audio.getFrequencyData(), audio.getWaveformData());
    };

    ws.onclose = () => {
        connected = false;
        document.getElementById('status').textContent = 'Disconnected';
        document.getElementById('status').className = 'status disconnected';
        setTimeout(setupWebSocket, 2000);
    };

    ws.onerror = () => ws.close();
}

function sendParams() {
    if (!connected || ws.readyState !== WebSocket.OPEN) return;

    const params = {};
    if (webcam.active) Object.assign(params, webcam.getParams());
    if (audio.active) Object.assign(params, audio.getParams());

    if (Object.keys(params).length > 0) {
        ws.send(JSON.stringify({ type: 'params', data: params }));
    }
}

function setupControls() {
    document.getElementById('btn-webcam').addEventListener('click', async () => {
        const btn = document.getElementById('btn-webcam');
        if (webcam.active) {
            webcam.stop();
            btn.textContent = '📷 Enable Webcam';
            btn.classList.remove('active');
        } else {
            const ok = await webcam.start();
            if (ok) {
                btn.textContent = '📷 Disable Webcam';
                btn.classList.add('active');
            }
        }
    });

    document.getElementById('btn-audio').addEventListener('click', async () => {
        const btn = document.getElementById('btn-audio');
        if (audio.active) {
            audio.active = false;
            btn.textContent = '🎤 Enable Audio';
            btn.classList.remove('active');
        } else {
            const ok = await audio.start();
            if (ok) {
                btn.textContent = '🎤 Disable Audio';
                btn.classList.add('active');
            }
        }
    });

    const sliders = ['turbulence', 'flow_speed', 'entanglement'];
    sliders.forEach(name => {
        const el = document.getElementById(`slider-${name}`);
        if (el) {
            el.addEventListener('input', () => {
                if (connected && ws.readyState === WebSocket.OPEN) {
                    ws.send(JSON.stringify({
                        type: 'params',
                        data: { [name]: parseFloat(el.value) }
                    }));
                }
                document.getElementById(`val-${name}`).textContent = parseFloat(el.value).toFixed(2);
            });
        }
    });

    const qubitsEl = document.getElementById('slider-qubits');
    if (qubitsEl) {
        qubitsEl.addEventListener('input', () => {
            const val = parseInt(qubitsEl.value);
            document.getElementById('val-qubits').textContent = val;
            if (connected && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'set_qubits', value: val }));
            }
        });
    }
}

function animate() {
    requestAnimationFrame(animate);
    water.render();
    sendParams();
}

document.addEventListener('DOMContentLoaded', init);
