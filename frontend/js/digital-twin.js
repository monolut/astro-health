import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

const MODEL_CONFIG = {
    suit: {url: 'assets/models/astronaut-digital-twin.glb', title: 'Full body overview', eyebrow: 'ASTRONAUT SUIT · GLB', loading: 'Loading astronaut suit'},
    anatomy: {url: 'assets/models/astronaut-skeleton.glb', title: 'Skeleton and anatomy overview', eyebrow: 'SKELETON MODEL · GLB', loading: 'Loading skeleton model'}
};
const METRICS = {
    HEART_RATE: ['Heart rate', 'bpm'], RESTING_HEART_RATE: ['Resting heart rate', 'bpm'],
    BLOOD_PRESSURE_SYSTOLIC: ['Blood pressure · systolic', 'mmHg'], BLOOD_PRESSURE_DIASTOLIC: ['Blood pressure · diastolic', 'mmHg'],
    SPO2: ['Oxygen saturation', '%'], RESPIRATORY_RATE: ['Respiratory rate', 'rpm'],
    BODY_TEMPERATURE: ['Body temperature', '°C'], BLOOD_GLUCOSE: ['Blood glucose', 'mg/dL'],
    BODY_WEIGHT: ['Body weight', 'kg'], BMI: ['BMI', 'kg/m²'], BONE_DENSITY: ['Bone density', 'g/cm²'],
    MUSCLE_MASS: ['Muscle mass', 'kg'], SLEEP_DURATION: ['Sleep duration', 'h'], SLEEP_QUALITY: ['Sleep quality', 'score'],
    RECOVERY_SCORE: ['Recovery score', '%'], STRESS_LEVEL: ['Stress level', 'score'], FATIGUE_LEVEL: ['Fatigue level', 'score'],
    PHYSICAL_ACTIVITY_LEVEL: ['Physical activity', 'score'], POST_EXERCISE_RECOVERY: ['Post-exercise recovery', 'score']
};

const REGIONS = [
    {id: 'HEAD_BRAIN', title: 'Head & brain', icon: '◉', metricTypes: ['SLEEP_DURATION', 'SLEEP_QUALITY', 'RECOVERY_SCORE', 'STRESS_LEVEL', 'FATIGUE_LEVEL'], point: [0, .9, 0]},
    {id: 'HEART', title: 'Heart zone', icon: '♥', metricTypes: ['HEART_RATE', 'RESTING_HEART_RATE', 'BLOOD_PRESSURE_SYSTOLIC', 'BLOOD_PRESSURE_DIASTOLIC'], point: [-.06, .69, .13]},
    {id: 'LUNGS', title: 'Lungs', icon: '⌁', metricTypes: ['SPO2', 'RESPIRATORY_RATE'], point: [.1, .72, .13]},
    {id: 'SKELETAL', title: 'Skeleton', icon: '⌘', metricTypes: ['BONE_DENSITY', 'MUSCLE_MASS', 'POST_EXERCISE_RECOVERY'], point: [0, .46, 0]}
];

class DigitalTwinManager {
    constructor() {
        this.container = document.getElementById('twin-3d-container');
        this.selectedRegion = null;
        this.currentUser = window.authService?.getCurrentUser?.() || null;
        this.latest = [];
        this.history = [];
        this.dataSource = 'loading';
        this.model = null;
        this.activeModelId = 'suit';
        this.loadedModelId = null;
        this.isModelLoading = false;
        this.mixer = null;
        this.clock = new THREE.Clock();
        this.raycaster = new THREE.Raycaster();
        this.pointer = new THREE.Vector2();
        this.scanGroup = null;
        this.scanLine = null;
        this.scanPhase = 0;
        this.hoveredMesh = null;
        this.hoveredMeshMaterial = null;
        this.toonGradient = null;
        this.cameraTween = null;
        this.frameId = null;
        this.loadToken = 0;
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.initViewer();
        this.bindEvents();
        this.renderRegions();
        this.renderMetrics();
        this.loadHealthData();
    }

    initViewer() {
        if (!this.container) return;
        const width = this.container.clientWidth || 800;
        const height = this.container.clientHeight || 600;
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(36, width / height, .01, 100);
        this.camera.position.set(0, 0, 4.4);
        this.renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'high-performance'});
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.15;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
        this.renderer.setSize(width, height);
        this.renderer.domElement.setAttribute('aria-label', 'Interactive 3D astronaut model. Drag to rotate and scroll to zoom.');
        this.container.prepend(this.renderer.domElement);

        this.scene.add(new THREE.HemisphereLight(0xcbeaff, 0x101926, 2.0));
        const key = new THREE.DirectionalLight(0xfff2dc, 3.1); key.position.set(2.8, 4.5, 4); this.scene.add(key);
        const fill = new THREE.DirectionalLight(0x60dcf0, 2.2); fill.position.set(-3, 1.5, 2); this.scene.add(fill);
        const rim = new THREE.DirectionalLight(0x377dd0, 3.2); rim.position.set(-2, 2, -4); this.scene.add(rim);
        const floorGlow = new THREE.PointLight(0x17aac4, 1.0, 6); floorGlow.position.set(0, -1.2, 1.3); this.scene.add(floorGlow);

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = .075;
        this.controls.enablePan = false;
        this.controls.minDistance = 2.2;
        this.controls.maxDistance = 7;
        this.controls.maxPolarAngle = Math.PI * .84;
        this.controls.target.set(0, 0, 0);
        this.controls.update();
        this.loadModel();
        this.animate = this.animate.bind(this);
        this.animate();
    }

    loadModel(modelId = this.activeModelId) {
        const config = MODEL_CONFIG[modelId] || MODEL_CONFIG.suit;
        this.activeModelId = modelId in MODEL_CONFIG ? modelId : 'suit';
        const token = ++this.loadToken;
        this.isModelLoading = true;
        this.controls.enabled = false;
        document.querySelectorAll('[data-model]').forEach(button => { button.disabled = true; });
        const overlay = document.getElementById('loadingOverlay');
        const errorOverlay = document.getElementById('placeholderOverlay');
        if (overlay) { overlay.hidden = false; overlay.style.opacity = '1'; overlay.querySelector('strong').textContent = config.loading; }
        if (errorOverlay) errorOverlay.hidden = true;
        document.getElementById('twinModelStatus').textContent = config.loading;
        new GLTFLoader().load(config.url, gltf => {
            if (token !== this.loadToken) return;
            this.disposeCurrentModel();
            this.model = gltf.scene;
            const initialBox = this.computeVisualBounds(this.model);
            const initialSize = initialBox.getSize(new THREE.Vector3());
            const scale = 3.15 / Math.max(initialSize.y, initialSize.x, initialSize.z);
            this.model.scale.setScalar(scale);
            this.model.updateMatrixWorld(true);
            const scaledCenter = this.computeVisualBounds(this.model).getCenter(new THREE.Vector3());
            this.model.position.sub(scaledCenter);
            this.model.updateMatrixWorld(true);
            this.model.traverse(node => {
                if (!node.isMesh) return;
                node.frustumCulled = false;
                node.castShadow = false;
                node.receiveShadow = false;
                if (modelId === 'anatomy') this.applyAnatomyStyle(node);
            });
            this.modelBox = this.computeVisualBounds(this.model);
            this.modelSize = this.modelBox.getSize(new THREE.Vector3());
            if (modelId === 'anatomy') this.dimInactiveAbdomen();
            this.scene.add(this.model);
            this.buildScanner();
            this.mixer = new THREE.AnimationMixer(this.model);
            this.controls.minDistance = Math.max(this.modelSize.y * .34, .75);
            this.controls.maxDistance = Math.max(this.getFitDistance() * 2.3, this.controls.minDistance + 1);
            // The source only has walk cycles; leave them off to avoid an artificial clinical readout.
            this.camera.position.set(0, this.modelSize.y * .025, this.getFitDistance());
            this.controls.target.set(0, 0, 0);
            this.controls.enabled = true;
            this.controls.update();
            this.isModelLoading = false;
            this.loadedModelId = modelId;
            this.container.classList.toggle('is-anatomy', modelId === 'anatomy');
            document.querySelectorAll('[data-model]').forEach(button => { button.disabled = false; });
            this.container.classList.add('is-loaded');
            if (overlay) { overlay.style.opacity = '0'; window.setTimeout(() => { if (overlay) overlay.hidden = true; }, 380); }
            document.getElementById('twinModelStatus').textContent = '3D model ready';
            document.getElementById('twinSelectedLabel').textContent = config.title;
            document.getElementById('twinViewerEyebrow').textContent = modelId === 'suit' ? 'SUIT TELEMETRY · 3D VIEW' : 'ANATOMICAL SYSTEMS · 3D VIEW';
            document.getElementById('twinModelSourceLabel').textContent = config.eyebrow;
            this.renderer.domElement.setAttribute('aria-label', modelId === 'suit'
                ? '3D astronaut suit. Click the astronaut to inspect the skeleton and internal anatomy.'
                : '3D skeleton and internal anatomy. Click the head, heart, lungs, or skeleton to inspect a region.');
            document.getElementById('twinInteractionHint').textContent = modelId === 'suit'
                ? 'Drag to rotate · Scroll to zoom · Click astronaut for anatomy'
                : 'Drag to rotate · Scroll to zoom · Select head, heart, lungs or skeleton';
            document.getElementById('twinRegionNotice').textContent = modelId === 'suit'
                ? 'Click the suit to open the anatomy view. It contains no visible internal organs or skeleton.'
                : 'Stylized anatomy view. Abdominal organs are intentionally subdued and inactive; other region selections are approximate.';
            document.querySelectorAll('[data-model]').forEach(button => {
                const active = button.dataset.model === modelId;
                button.classList.toggle('active', active);
                button.setAttribute('aria-pressed', String(active));
            });
            document.getElementById('twinSelectionMode').textContent = 'FULL BODY';
            this.animateCameraTo(this.camera.position.clone(), new THREE.Vector3(0, 0, 0), this.reducedMotion ? 0 : 850);
        }, undefined, error => {
            if (token !== this.loadToken) return;
            this.isModelLoading = false;
            this.controls.enabled = true;
            this.activeModelId = this.loadedModelId || 'suit';
            document.querySelectorAll('[data-model]').forEach(button => {
                button.disabled = false;
                button.classList.toggle('active', button.dataset.model === this.activeModelId);
                button.setAttribute('aria-pressed', String(button.dataset.model === this.activeModelId));
            });
            console.error('Astronaut GLB failed to load:', error);
            if (overlay) overlay.hidden = true;
            if (errorOverlay) errorOverlay.hidden = false;
            document.getElementById('twinModelStatus').textContent = '3D model unavailable';
            document.getElementById('twinModelStatus').closest('.twin-live-indicator')?.classList.add('error');
            document.getElementById('twinModelError').textContent = `Check that the frontend server is serving ${config.url}, then retry.`;
        });
    }

    getToonGradient() {
        if (this.toonGradient) return this.toonGradient;
        // A small stepped ramp turns the anatomy lighting into soft cel shading.
        this.toonGradient = new THREE.DataTexture(new Uint8Array([
            30, 43, 79,
            55, 78, 137,
            105, 148, 214,
            225, 237, 255
        ]), 4, 1, THREE.RGBFormat);
        this.toonGradient.magFilter = THREE.NearestFilter;
        this.toonGradient.minFilter = THREE.NearestFilter;
        this.toonGradient.generateMipmaps = false;
        this.toonGradient.needsUpdate = true;
        return this.toonGradient;
    }

    applyAnatomyStyle(mesh) {
        const original = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const isBone = original.some(material => material?.name?.includes('Material01')) || mesh.name?.includes('Part09');
        const organTint = mesh.name?.includes('Part07') ? 0xe85d78
            : mesh.name?.includes('Part06') ? 0xf3a0b2
                : mesh.name?.includes('Part01') ? 0xd97994
                    : 0xe2c5ff;
        const gradientMap = this.getToonGradient();
        const stylize = source => {
            const material = new THREE.MeshToonMaterial({
                map: null,
                color: isBone ? 0xd8e0ff : organTint,
                gradientMap,
                side: source?.side ?? THREE.DoubleSide,
                transparent: false,
                opacity: 1,
                vertexColors: false
            });
            material.emissive.set(isBone ? 0x263a8f : organTint);
            material.emissiveIntensity = isBone ? .2 : .11;
            material.name = isBone ? 'ASTRA ceramic bone' : 'ASTRA holographic organ';
            return material;
        };
        mesh.material = Array.isArray(mesh.material) ? original.map(stylize) : stylize(original[0]);
        mesh.userData.astraBoneMesh = isBone;
        if (isBone) this.addBoneOutline(mesh);
    }

    addBoneOutline(mesh) {
        const outline = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({
            color: 0x546fff,
            side: THREE.BackSide,
            transparent: true,
            opacity: .52,
            depthWrite: false,
            toneMapped: false
        }));
        outline.name = `${mesh.name || 'bone'} · fine outline`;
        outline.userData.astraOutline = true;
        outline.frustumCulled = false;
        outline.position.copy(mesh.position);
        outline.quaternion.copy(mesh.quaternion);
        outline.scale.copy(mesh.scale).multiplyScalar(1.016);
        outline.renderOrder = mesh.renderOrder - 1;
        mesh.parent.add(outline);
    }

    getFitDistance() {
        if (!this.modelSize) return 4.5;
        const verticalFov = THREE.MathUtils.degToRad(this.camera.fov);
        const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * this.camera.aspect);
        const verticalFit = this.modelSize.y / (2 * Math.tan(verticalFov / 2));
        const horizontalFit = this.modelSize.x / (2 * Math.tan(horizontalFov / 2));
        return Math.max(verticalFit, horizontalFit) * 1.28;
    }

    setMeshHover(mesh) {
        if (mesh === this.hoveredMesh) return;
        this.clearMeshHover();
        if (!mesh?.material) return;
        this.hoveredMesh = mesh;
        this.hoveredMeshMaterial = mesh.material;
        const brighten = material => {
            const highlighted = material.clone();
            if (highlighted.color) highlighted.color.lerp(new THREE.Color(0x71f2ff), .24);
            if (highlighted.emissive) {
                highlighted.emissive.set(0x16a6b8);
                highlighted.emissiveIntensity = Math.max(highlighted.emissiveIntensity || 0, .55);
            }
            return highlighted;
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(brighten) : brighten(mesh.material);
    }

    clearMeshHover() {
        if (!this.hoveredMesh) return;
        const highlighted = this.hoveredMesh.material;
        this.hoveredMesh.material = this.hoveredMeshMaterial;
        for (const material of (Array.isArray(highlighted) ? highlighted : [highlighted])) {
            if (material !== this.hoveredMeshMaterial) material?.dispose();
        }
        this.hoveredMesh = null;
        this.hoveredMeshMaterial = null;
    }

    buildScanner() {
        if (this.scanGroup) {
            this.scene.remove(this.scanGroup);
            this.scanGroup.traverse(node => { node.geometry?.dispose(); node.material?.dispose(); });
        }
        const center = this.modelBox.getCenter(new THREE.Vector3());
        const front = center.z;
        const anatomyScan = this.activeModelId === 'anatomy';
        const railMaterial = new THREE.MeshBasicMaterial({color: 0x51e6f4, transparent: true, opacity: .38, depthTest: false, toneMapped: false});
        const ringMaterial = new THREE.MeshBasicMaterial({color: anatomyScan ? 0x9aaaff : 0x8af7ff, transparent: true, opacity: .9, depthTest: false, toneMapped: false});
        const glowMaterial = new THREE.MeshBasicMaterial({color: anatomyScan ? 0x6257ff : 0x27d7eb, transparent: true, opacity: .18, depthTest: false, toneMapped: false, blending: THREE.AdditiveBlending});
        this.scanGroup = new THREE.Group();
        if (this.activeModelId === 'suit') {
            const railX = Math.max(this.modelSize.x, this.modelSize.z) * .62;
            for (const x of [center.x - railX, center.x + railX]) {
                const rail = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, this.modelSize.y * 1.04, 10), railMaterial.clone());
                rail.position.set(x, center.y, front);
                rail.renderOrder = 8;
                this.scanGroup.add(rail);
            }
        }
        const radius = Math.max(this.modelSize.x, this.modelSize.z) * .61 + .035;
        this.scanLine = new THREE.Group();
        this.scanLine.position.set(center.x, this.modelBox.max.y, center.z);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, .012, 10, 80), ringMaterial);
        ring.rotation.x = Math.PI / 2;
        ring.renderOrder = 9;
        const glow = new THREE.Mesh(new THREE.TorusGeometry(radius, .04, 8, 80), glowMaterial);
        glow.rotation.x = Math.PI / 2;
        glow.renderOrder = 8;
        this.scanLine.add(glow, ring);
        this.scanGroup.add(this.scanLine);
        this.scene.add(this.scanGroup);
        this.scanPhase = 0;
    }

    disposeCurrentModel() {
        if (!this.model) return;
        this.clearMeshHover();
        this.mixer?.stopAllAction();
        this.scene.remove(this.model);
        this.model.traverse(node => {
            if (!node.isMesh) return;
            node.geometry?.dispose();
            for (const material of (Array.isArray(node.material) ? node.material : [node.material])) {
                if (!material) continue;
                for (const value of Object.values(material)) if (value?.isTexture && value !== this.toonGradient) value.dispose();
                material.dispose();
            }
        });
        this.model = null;
        this.mixer = null;
        if (this.scanGroup) {
            this.scene.remove(this.scanGroup);
            this.scanGroup.traverse(node => { node.geometry?.dispose(); node.material?.dispose(); });
            this.scanGroup = null;
            this.scanLine = null;
        }
    }

    computeVisualBounds(root) {
        const bounds = new THREE.Box3();
        const point = new THREE.Vector3();
        root.updateWorldMatrix(true, true);
        root.traverse(node => {
            if (!node.isMesh) return;
            const positions = node.geometry?.attributes?.position;
            if (!positions) return;
            for (let index = 0; index < positions.count; index++) {
                if (node.isSkinnedMesh) node.getVertexPosition(index, point);
                else point.fromBufferAttribute(positions, index);
                node.localToWorld(point);
                bounds.expandByPoint(point);
            }
        });
        return bounds;
    }

    bindEvents() {
        window.addEventListener('resize', () => this.onResize());
        window.addEventListener('astraUserChanged', event => { this.currentUser = event.detail || this.currentUser; this.loadHealthData(); });
        document.getElementById('retryModel')?.addEventListener('click', () => this.loadModel());
        document.querySelectorAll('[data-camera]').forEach(button => button.addEventListener('click', () => this.setCamera(button.dataset.camera)));
        document.querySelector('[data-mode="full"]')?.addEventListener('click', () => this.setCamera('reset'));
        document.querySelectorAll('[data-model]').forEach(button => button.addEventListener('click', () => {
            if (button.dataset.model !== this.activeModelId) {
                this.selectRegion(null);
                this.loadModel(button.dataset.model);
            }
        }));
        this.container?.addEventListener('pointermove', event => this.onPointerMove(event));
        this.container?.addEventListener('pointerdown', event => this.onPointerDown(event));
        this.container?.addEventListener('pointerleave', () => {
            this.clearMeshHover();
            this.container.style.cursor = 'grab';
        });
        window.addEventListener('pagehide', () => this.dispose(), {once: true});
    }

    renderRegions() {
        const list = document.getElementById('twinRegionList');
        if (!list) return;
        list.innerHTML = REGIONS.map(region => `<button class="twin-region-button" type="button" data-region="${region.id}" aria-pressed="false"><span class="region-icon" aria-hidden="true">${region.icon}</span><span>${region.title}</span></button>`).join('');
        list.querySelectorAll('[data-region]').forEach(button => button.addEventListener('click', () => this.selectRegion(button.dataset.region)));
    }

    async loadHealthData() {
        if (window.apiService?.isApiMode) {
            this.setDataState('loading', 'Loading measurements');
            if (this.currentUser?.role !== 'ASTRONAUT' || !this.currentUser?.astronautId) {
                this.latest = []; this.history = [];
                this.setDataState('unavailable', 'Sign in as an astronaut to view personal measurements');
                return this.renderMetrics();
            }
            try {
                const summary = await window.apiService.getHealthSummary();
                this.latest = Array.isArray(summary?.latest) ? summary.latest : [];
                this.history = Array.isArray(summary?.history) ? summary.history : [];
                this.setDataState('live', this.latest.length ? 'Live ASTRA health records' : 'No saved health measurements');
            } catch (error) {
                this.latest = []; this.history = [];
                this.setDataState('error', error.message || 'Health records could not be loaded');
            }
        } else {
            this.latest = this.getDemoMeasurements();
            this.history = [];
            this.setDataState('demo', 'DEMO values · local sample data');
        }
        this.renderMetrics();
    }

    getDemoMeasurements() {
        const user = this.currentUser || window.authService?.getCurrentUser?.();
        const astronaut = typeof DEMO_DATA !== 'undefined'
            ? DEMO_DATA.astronauts?.find(person => String(person.id) === String(user?.id) || String(person.userId) === String(user?.id))
            : null;
        const vitals = typeof DEMO_DATA !== 'undefined' ? DEMO_DATA.vitals?.[astronaut?.id] : null;
        if (!vitals) return [];
        const values = [
            ['HEART_RATE', vitals.heartRate], ['SPO2', vitals.spo2], ['BODY_TEMPERATURE', vitals.temperature],
            ['BONE_DENSITY', vitals.boneDensity], ['RESPIRATORY_RATE', vitals.respiratoryRate]
        ];
        if (vitals.bloodPressure?.value) {
            const parts = String(vitals.bloodPressure.value).split('/');
            values.push(['BLOOD_PRESSURE_SYSTOLIC', {value: parts[0], unit: 'mmHg'}], ['BLOOD_PRESSURE_DIASTOLIC', {value: parts[1], unit: 'mmHg'}]);
        }
        return values.filter(([, metric]) => metric && metric.value != null).map(([metricType, metric]) => ({metricType, value: metric.value, unit: metric.unit, measuredAt: null, source: 'DEMO'}));
    }

    setDataState(state, message) {
        this.dataSource = state;
        const badge = document.getElementById('twinSourceBadge');
        badge.className = `twin-data-badge ${state === 'demo' ? 'demo' : ''} ${state === 'error' ? 'error' : ''}`;
        badge.textContent = ({live: 'LIVE DATA', demo: 'DEMO DATA', loading: 'LOADING', unavailable: 'NO DATA', error: 'API ERROR'})[state] || 'NO DATA';
        document.getElementById('twinDataStatus').textContent = message;
    }

    selectRegion(id) {
        this.selectedRegion = REGIONS.find(region => region.id === id) || null;
        document.getElementById('twinSelectionMode').textContent = this.selectedRegion
            ? (this.activeModelId === 'suit' ? 'SUIT REGION MAP' : 'ANATOMY REGION MAP')
            : 'FULL BODY';
        document.querySelectorAll('[data-region]').forEach(button => {
            const active = button.dataset.region === id;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', String(active));
        });
        const region = this.selectedRegion;
        document.getElementById('twinSelectedLabel').textContent = region?.title || MODEL_CONFIG[this.activeModelId].title;
        document.getElementById('dt-sys-title').textContent = region?.title || 'Body systems';
        document.getElementById('dt-sys-status').textContent = region ? 'Relevant saved measurements for this region.' : 'Select a body region to review relevant measurements.';
        this.renderMetrics();
    }

    renderMetrics() {
        const region = this.selectedRegion;
        const host = document.getElementById('twinMetricPanel');
        if (!host) return;
        const types = region?.metricTypes || [...new Set(REGIONS.flatMap(item => item.metricTypes))];
        const metrics = this.latest.filter(metric => types.includes(metric.metricType)).sort((a, b) => new Date(b.measuredAt) - new Date(a.measuredAt));
        const byType = new Map();
        for (const metric of metrics) if (!byType.has(metric.metricType)) byType.set(metric.metricType, metric);
        const cards = [...byType.entries()].map(([type, metric]) => {
            const [label, defaultUnit] = METRICS[type] || [type.replaceAll('_', ' ').toLowerCase(), ''];
            const value = metric.value == null ? '—' : Number.isFinite(Number(metric.value)) ? Number(metric.value).toLocaleString(undefined, {maximumFractionDigits: 2}) : String(metric.value);
            const source = metric.source ? ` · ${metric.source}` : '';
            return `<div class="twin-metric-card"><span>${label}</span><strong>${value}${metric.unit || defaultUnit ? ` ${metric.unit || defaultUnit}` : ''}</strong><small>${this.formatTime(metric.measuredAt)}${source}</small></div>`;
        }).join('');
        const noData = this.dataSource === 'error'
            ? `Health records are unavailable: ${this.escape(this.getDataMessage())}`
            : this.dataSource === 'unavailable' ? 'Sign in with an astronaut account to access personal measurements.' : 'No data available for this region.';
        const trends = this.renderTrend(types);
        host.innerHTML = `<div class="twin-metric-heading"><strong>${region ? this.escape(region.title) : 'Latest available measurements'}</strong><small>${this.dataSource === 'demo' ? 'DEMO' : this.latest.length ? `${this.latest.length} latest records` : ''}</small></div>${cards ? `<div class="twin-metric-grid">${cards}</div>${trends}` : `<div class="twin-empty-state"><span aria-hidden="true">ⓘ</span><span>${noData}</span></div>`}`;
        const timestampedMetric = this.latest.filter(metric => metric.measuredAt && !Number.isNaN(new Date(metric.measuredAt).getTime())).reduce((latest, item) => !latest || new Date(item.measuredAt) > new Date(latest.measuredAt) ? item : latest, null);
        document.getElementById('twinLastUpdated').textContent = this.latest.length
            ? `Latest measurement: ${this.formatTime(timestampedMetric?.measuredAt)} · Source: ${this.dataSource === 'demo' ? 'DEMO' : 'ASTRA backend'}`
            : this.dataSource === 'error' ? 'Could not connect to the health records service.' : 'No measurement timestamp available.';
    }

    renderTrend(types) {
        const series = this.history.filter(metric => types.includes(metric.metricType) && Number.isFinite(Number(metric.value))).sort((a, b) => new Date(a.measuredAt) - new Date(b.measuredAt));
        if (!series.length) return '';
        const first = series[0], last = series.at(-1);
        const direction = Number(last.value) > Number(first.value) ? 'increased' : Number(last.value) < Number(first.value) ? 'decreased' : 'was unchanged';
        const label = METRICS[last.metricType]?.[0] || last.metricType;
        return `<p class="twin-trend-note">${this.escape(label)} ${direction} across the available ${series.length} historical record${series.length === 1 ? '' : 's'} (${this.formatTime(first.measuredAt)}–${this.formatTime(last.measuredAt)}). A direction alone does not indicate a medical assessment.</p>`;
    }

    getDataMessage() { return document.getElementById('twinDataStatus')?.textContent || 'request failed'; }

    formatTime(value) {
        if (!value || Number.isNaN(new Date(value).getTime())) return 'Timestamp unavailable';
        return new Intl.DateTimeFormat('en', {dateStyle: 'medium', timeStyle: 'short'}).format(new Date(value));
    }

    escape(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]));
    }

    onPointerMove(event) {
        if (!this.model || this.isModelLoading || event.buttons) return;
        if (event.target.closest('button')) {
            this.clearMeshHover();
            return;
        }
        const hit = this.getModelHit(event);
        const region = this.getRegionForHit(hit);
        const activeTarget = this.activeModelId === 'suit' ? Boolean(hit) : Boolean(region);
        const overModel = Boolean(hit);
        this.setMeshHover(activeTarget ? hit?.object || null : null);
        this.container.style.cursor = hit && !activeTarget ? 'not-allowed' : activeTarget ? 'pointer' : 'grab';
        const hint = document.getElementById('twinInteractionHint');
        if (hint) hint.textContent = this.activeModelId === 'suit'
            ? (overModel ? 'Click astronaut to open skeleton view' : 'Drag to rotate · Scroll to zoom')
            : (region ? `Select ${region.title} · Measurements appear at right` : hit ? 'Abdominal area inactive' : 'Drag to rotate · Scroll to zoom · Select a region');
    }

    onPointerDown(event) {
        if (!this.model || this.isModelLoading || event.button !== 0 || event.target.closest('button')) return;
        const start = {x: event.clientX, y: event.clientY};
        const finish = up => {
            window.removeEventListener('pointerup', finish);
            if (Math.hypot(up.clientX - start.x, up.clientY - start.y) > 6) return;
            if (this.activeModelId === 'suit' && this.getModelHit(up)) {
                this.selectRegion(null);
                this.loadModel('anatomy');
                return;
            }
            const region = this.getPointerRegion(up);
            if (region) this.selectRegion(region.id);
        };
        window.addEventListener('pointerup', finish, {once: true});
    }

    getModelHit(event) {
        if (!this.model || !this.renderer) return null;
        const rect = this.renderer.domElement.getBoundingClientRect();
        if (!rect.width || !rect.height || event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return null;
        this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
        this.raycaster.setFromCamera(this.pointer, this.camera);
        return this.raycaster.intersectObject(this.model, true).find(item => item.object.isMesh && !item.object.userData.astraOutline) || null;
    }

    getPointerRegion(event) {
        return this.getRegionForHit(this.getModelHit(event));
    }

    dimInactiveAbdomen() {
        this.model.traverse(mesh => {
            if (!mesh.isMesh || mesh.userData.astraBoneMesh || mesh.userData.astraOutline) return;
            const bounds = new THREE.Box3().setFromObject(mesh);
            const boxCenter = bounds.getCenter(new THREE.Vector3());
            const normalizedY = (boxCenter.y - this.modelBox.min.y) / this.modelSize.y;
            if (normalizedY < .31 || normalizedY > .60) return;
            mesh.userData.astraAbdominalOrg = true;
            const darken = material => {
                const dimmed = material.clone();
                if ('map' in dimmed) dimmed.map = null;
                dimmed.color?.set(0x53616b);
                dimmed.emissive?.set(0x202a34);
                dimmed.emissiveIntensity = .04;
                dimmed.transparent = true;
                dimmed.opacity = .78;
                dimmed.depthWrite = false;
                dimmed.name = 'ASTRA muted inactive abdomen';
                return dimmed;
            };
            mesh.material = Array.isArray(mesh.material) ? mesh.material.map(darken) : darken(mesh.material);
        });
    }

    getRegionForHit(hit) {
        if (!hit) return null;
        if (this.activeModelId === 'anatomy' && hit.object.userData.astraAbdominalOrg) return null;
        const point = hit.point;
        const y = (point.y - this.modelBox.min.y) / this.modelSize.y;
        const x = (point.x - this.modelBox.getCenter(new THREE.Vector3()).x) / Math.max(this.modelSize.x, .001);
        if (y > .81) return REGIONS.find(region => region.id === 'HEAD_BRAIN');
        if (y > .58 && y <= .81) return Math.abs(x) > .075
            ? REGIONS.find(region => region.id === 'LUNGS')
            : REGIONS.find(region => region.id === 'HEART');
        if (this.activeModelId === 'anatomy' && y >= .31 && y < .60 && Math.abs(x) < .24) return null;
        return REGIONS.find(region => region.id === 'SKELETAL');
    }

    animateCameraTo(position, target, duration) {
        if (!this.controls) return;
        if (!duration) { this.camera.position.copy(position); this.controls.target.copy(target); this.controls.update(); return; }
        this.cameraTween = {fromPosition: this.camera.position.clone(), toPosition: position, fromTarget: this.controls.target.clone(), toTarget: target, start: performance.now(), duration};
    }

    setCamera(view) {
        if (!this.model) return;
        const target = new THREE.Vector3(0, 0, 0);
        const d = this.getFitDistance();
        const positions = {front: new THREE.Vector3(0, 0, d), side: new THREE.Vector3(d, 0, 0), back: new THREE.Vector3(0, 0, -d), reset: new THREE.Vector3(0, this.modelSize.y * .04, d)};
        this.animateCameraTo(positions[view] || positions.reset, target, this.reducedMotion ? 0 : 650);
        this.selectedRegion = null;
        document.getElementById('twinSelectionMode').textContent = 'FULL BODY';
        document.querySelectorAll('[data-region]').forEach(button => { button.classList.remove('active'); button.setAttribute('aria-pressed', 'false'); });
        document.getElementById('twinSelectedLabel').textContent = MODEL_CONFIG[this.activeModelId].title;
        document.getElementById('dt-sys-title').textContent = 'Body systems';
        document.getElementById('dt-sys-status').textContent = 'Select a body region to review relevant measurements.'; this.renderMetrics();
    }

    animate() {
        this.frameId = requestAnimationFrame(this.animate);
        const delta = Math.min(this.clock.getDelta(), .05);
        this.mixer?.update(delta);
        if (this.scanLine && !this.reducedMotion && this.modelBox) {
            this.scanPhase = (this.scanPhase + delta / 5) % 1;
            const progress = .5 - .5 * Math.cos(this.scanPhase * Math.PI * 2);
            this.scanLine.position.y = this.modelBox.max.y - progress * this.modelSize.y;
            const pulse = .58 + .34 * (1 - Math.abs(progress - .5) * 2);
            this.scanLine.children[0].material.opacity = pulse * .25;
            this.scanLine.children[1].material.opacity = pulse;
        }
        if (this.cameraTween) {
            const tween = this.cameraTween;
            const t = Math.min((performance.now() - tween.start) / tween.duration, 1);
            const eased = t * t * (3 - 2 * t);
            this.camera.position.lerpVectors(tween.fromPosition, tween.toPosition, eased);
            this.controls.target.lerpVectors(tween.fromTarget, tween.toTarget, eased);
            if (t >= 1) this.cameraTween = null;
        }
        this.controls?.update();
        this.renderer?.render(this.scene, this.camera);
    }

    onResize() {
        if (!this.container || !this.camera || !this.renderer) return;
        const width = this.container.clientWidth, height = this.container.clientHeight;
        if (!width || !height) return;
        this.camera.aspect = width / height; this.camera.updateProjectionMatrix();
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65)); this.renderer.setSize(width, height, false);
        if (this.model && !this.selectedRegion) {
            const direction = this.camera.position.clone().sub(this.controls.target).normalize();
            this.animateCameraTo(this.controls.target.clone().addScaledVector(direction, this.getFitDistance()), this.controls.target.clone(), this.reducedMotion ? 0 : 220);
        }
    }

    dispose() {
        if (this.frameId) cancelAnimationFrame(this.frameId);
        this.controls?.dispose();
        this.renderer?.dispose();
        this.disposeCurrentModel();
        this.toonGradient?.dispose();
        this.toonGradient = null;
    }
}

document.addEventListener('DOMContentLoaded', () => { window.twinManager = new DigitalTwinManager(); }, {once: true});