import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class WaterRenderer {
    constructor(container) {
        this.container = container;
        this.particles = [];
        this.particleCount = 250;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x050510);
        this.scene.fog = new THREE.FogExp2(0x050510, 0.08);

        const w = container.clientWidth;
        const h = container.clientHeight;
        this.camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 100);
        this.camera.position.set(0, 2, 6);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(w, h);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        container.appendChild(this.renderer.domElement);

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.autoRotate = true;
        this.controls.autoRotateSpeed = 0.5;

        this._addLights();
        this._createParticleSystem();
        this._addGrid();

        window.addEventListener('resize', () => this._onResize());
    }

    _addLights() {
        const ambient = new THREE.AmbientLight(0x334466, 0.5);
        this.scene.add(ambient);

        const point1 = new THREE.PointLight(0x00ccff, 2, 20);
        point1.position.set(3, 3, 3);
        this.scene.add(point1);

        const point2 = new THREE.PointLight(0xff00cc, 1.5, 20);
        point2.position.set(-3, 2, -3);
        this.scene.add(point2);

        const point3 = new THREE.PointLight(0x00ff88, 1, 15);
        point3.position.set(0, -2, 4);
        this.scene.add(point3);
    }

    _createParticleSystem() {
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(this.particleCount * 3);
        const colors = new Float32Array(this.particleCount * 3);
        const sizes = new Float32Array(this.particleCount);

        for (let i = 0; i < this.particleCount; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 4;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 4;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 4;
            colors[i * 3] = 0.2;
            colors[i * 3 + 1] = 0.6;
            colors[i * 3 + 2] = 1.0;
            sizes[i] = 0.05;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

        const material = new THREE.PointsMaterial({
            size: 0.08,
            vertexColors: true,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true,
            depthWrite: false,
        });

        this.pointCloud = new THREE.Points(geometry, material);
        this.scene.add(this.pointCloud);

        this._createTrails();
    }

    _createTrails() {
        this.trailLines = [];
        const trailCount = 20;
        for (let i = 0; i < trailCount; i++) {
            const points = [];
            for (let j = 0; j < 30; j++) {
                points.push(new THREE.Vector3(0, 0, 0));
            }
            const geometry = new THREE.BufferGeometry().setFromPoints(points);
            const material = new THREE.LineBasicMaterial({
                color: new THREE.Color().setHSL(i / trailCount, 0.8, 0.6),
                transparent: true,
                opacity: 0.3,
                blending: THREE.AdditiveBlending,
            });
            const line = new THREE.Line(geometry, material);
            this.scene.add(line);
            this.trailLines.push({ line, points, history: [] });
        }
    }

    _addGrid() {
        const gridHelper = new THREE.GridHelper(10, 20, 0x112244, 0x0a1530);
        gridHelper.position.y = -2;
        this.scene.add(gridHelper);
    }

    updateParticles(data) {
        if (!data || !data.length) return;

        const positions = this.pointCloud.geometry.attributes.position.array;
        const colors = this.pointCloud.geometry.attributes.color.array;
        const sizes = this.pointCloud.geometry.attributes.size.array;

        const count = Math.min(data.length, this.particleCount);

        for (let i = 0; i < count; i++) {
            const p = data[i];
            const idx = i * 3;

            const oldX = positions[idx];
            const oldY = positions[idx + 1];
            const oldZ = positions[idx + 2];

            positions[idx] = oldX + (p.x - oldX) * 0.15;
            positions[idx + 1] = oldY + (p.y - oldY) * 0.15;
            positions[idx + 2] = oldZ + (p.z - oldZ) * 0.15;

            const c = new THREE.Color();
            c.setHSL(p.hue, p.sat, p.light);
            colors[idx] = c.r;
            colors[idx + 1] = c.g;
            colors[idx + 2] = c.b;

            sizes[i] = p.size * 3;
        }

        this.pointCloud.geometry.attributes.position.needsUpdate = true;
        this.pointCloud.geometry.attributes.color.needsUpdate = true;
        this.pointCloud.geometry.attributes.size.needsUpdate = true;

        for (let t = 0; t < this.trailLines.length && t < count; t++) {
            const trail = this.trailLines[t];
            const pIdx = t * Math.floor(count / this.trailLines.length);
            if (pIdx >= count) continue;
            const p = data[pIdx];

            trail.history.push(new THREE.Vector3(p.x, p.y, p.z));
            if (trail.history.length > 30) trail.history.shift();

            const pos = trail.line.geometry.attributes.position.array;
            for (let j = 0; j < trail.history.length; j++) {
                pos[j * 3] = trail.history[j].x;
                pos[j * 3 + 1] = trail.history[j].y;
                pos[j * 3 + 2] = trail.history[j].z;
            }
            trail.line.geometry.attributes.position.needsUpdate = true;
            trail.line.material.color.setHSL(data[pIdx].hue, 0.8, 0.5);
        }
    }

    render() {
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }

    _onResize() {
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
    }
}
