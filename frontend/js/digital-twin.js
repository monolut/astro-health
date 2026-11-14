import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

const ANATOMY_CONFIG = {
    HEAD_BRAIN: {
        id: 'HEAD_BRAIN',
        key: '1',
        title: 'HEAD & BRAIN – NEUROLOGICAL AND MENTAL HEALTH',
        shortTitle: 'Head & Brain',
        description: 'Monitorizarea funcției cognitive, a calității somnului, nivelului de stres și echilibrului neuro-psihologic.',
        color: 0x8b68a8,
        emissive: 0x2a183b,
        interactive: true
    },
    HEART: {
        id: 'HEART',
        key: '2',
        title: 'HEART – CARDIOVASCULAR SYSTEM',
        shortTitle: 'Heart',
        description: 'Evaluarea activității cardiace, a presiunii arteriale și a adaptării hemodinamice.',
        color: 0xc92a3e,
        emissive: 0x450912,
        interactive: true
    },
    LUNGS: {
        id: 'LUNGS',
        key: '3',
        title: 'LUNGS – RESPIRATORY SYSTEM',
        shortTitle: 'Lungs',
        description: 'Supravegherea schimbului gazos pulmonar și a saturației oxigenului în sânge (SpO2).',
        color: 0xe37b8c,
        emissive: 0x471d24,
        interactive: true
    },
    SKELETAL: {
        id: 'SKELETAL',
        key: '4',
        title: 'SKELETAL SYSTEM – BONE HEALTH',
        shortTitle: 'Skeletal System',
        description: 'Monitorizarea densității minerale osoase (BMD) și a sistemului osos de la gât în jos.',
        color: 0xebe6d8,
        emissive: 0x1e293b,
        interactive: true
    },
    OTHER: {
        id: 'OTHER',
        shortTitle: 'Non-Interactive Structure',
        color: 0x8a7e72,
        emissive: 0x1a1715,
        interactive: false
    }
};

class DigitalTwinManager {
    constructor() {
        this.currentAstronautId = null;
        this.chartInstance = null;
        this.selectedSystem = null;
        this.hoveredSystem = null;

        this.systemMeshes = {
            HEAD_BRAIN: [],
            HEART: [],
            LUNGS: [],
            SKELETAL: [],
            OTHER: []
        };

        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.model = null;
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        this.modelBoundingBox = new THREE.Box3();

        this.init();
    }

    init() {
        this.resolveCurrentAstronaut();
        this.injectLegendAndTooltip();
        this.init3D();
        this.bindEvents();
        this.renderRightPanel();
    }

    resolveCurrentAstronaut() {
        try {
            const storedUser = JSON.parse(localStorage.getItem('astra_current_user') || 'null');
            if (storedUser && typeof DEMO_DATA !== 'undefined') {
                const match = DEMO_DATA.astronauts.find(a => a.id === storedUser.id || a.name === storedUser.fullName);
                if (match) {
                    this.currentAstronautId = match.id;
                    return;
                }
            }
        } catch (e) {
        }
    }

    injectLegendAndTooltip() {
        const centerPanel = document.querySelector('.panel-center');
        if (!centerPanel) return;

        if (!document.getElementById('twinHoverTooltip')) {
            const tooltip = document.createElement('div');
            tooltip.id = 'twinHoverTooltip';
            tooltip.className = 'twin-hover-tooltip';
            centerPanel.appendChild(tooltip);
        }

        if (!document.getElementById('twinAnatomyLegend')) {
            const legend = document.createElement('div');
            legend.id = 'twinAnatomyLegend';
            legend.className = 'twin-anatomy-legend';
            legend.innerHTML = `
                <div class="legend-title">LEGENDĂ SISTEM</div>
                <div class="legend-row"><span class="dot dot-cyan"></span> Zonă interactivă (1-4)</div>
                <div class="legend-row"><span class="dot dot-green"></span> Parametri normali</div>
                <div class="legend-row"><span class="dot dot-yellow"></span> Atenție (Warning)</div>
                <div class="legend-row"><span class="dot dot-red"></span> Alertă critică</div>
                <div class="legend-row"><span class="dot dot-gray"></span> Structură neinteractivă</div>
            `;
            centerPanel.appendChild(legend);
        }
    }

    bindEvents() {
        window.addEventListener('resize', this.onWindowResize.bind(this));

        const container = document.getElementById('twin-3d-container');
        if (container) {
            container.addEventListener('pointermove', this.onPointerMove.bind(this));
            container.addEventListener('pointerdown', this.onPointerDown.bind(this));
        }

        // --- Legarea butoanelor de cameră mutate sus ---
        document.getElementById('cam-front')?.addEventListener('click', () => {
            if (this.camera && this.controls) {
                this.camera.position.set(0, 0, 4.8);
                this.controls.target.set(0, 0, 0);
                this.controls.update();
            }
        });

        document.getElementById('cam-side')?.addEventListener('click', () => {
            if (this.camera && this.controls) {
                this.camera.position.set(4.8, 0, 0);
                this.controls.target.set(0, 0, 0);
                this.controls.update();
            }
        });

        document.getElementById('cam-back')?.addEventListener('click', () => {
            if (this.camera && this.controls) {
                this.camera.position.set(0, 0, -4.8);
                this.controls.target.set(0, 0, 0);
                this.controls.update();
            }
        });

        document.getElementById('cam-reset')?.addEventListener('click', () => {
            if (this.camera && this.controls) {
                this.camera.position.set(0, 0, 4.8);
                this.controls.target.set(0, 0, 0);
                this.controls.update();
            }
        });
        // ---------------------------------------------

        window.addEventListener('keydown', (e) => {
            if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
            if (e.key === '1') this.selectSystem('HEAD_BRAIN');
            else if (e.key === '2') this.selectSystem('HEART');
            else if (e.key === '3') this.selectSystem('LUNGS');
            else if (e.key === '4') this.selectSystem('SKELETAL');
            else if (e.key === 'Escape' || e.key === '0') this.selectSystem(null);
        });
    }

    init3D() {
        const container = document.getElementById('twin-3d-container');
        if (!container) return;

        const width = container.clientWidth || 600;
        const height = container.clientHeight || 600;

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
        this.camera.position.set(0, 0, 4.8);

        this.renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        container.appendChild(this.renderer.domElement);

        this.scene.add(new THREE.AmbientLight(0xffffff, 0.75));
        const keyLight = new THREE.DirectionalLight(0xffffff, 1.3);
        keyLight.position.set(4, 6, 5);
        this.scene.add(keyLight);
        const rimLight = new THREE.DirectionalLight(0x00f0ff, 0.6);
        rimLight.position.set(-4, 2, -5);
        this.scene.add(rimLight);

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;

        const loader = new GLTFLoader();

        fetch('assets/models/astronaut-skeleton.glb')
            .then(res => res.arrayBuffer())
            .then(buffer => {
                loader.parse(buffer, '', (gltf) => {
                    this.model = gltf.scene;

                    this.modelBoundingBox.setFromObject(this.model);
                    const center = this.modelBoundingBox.getCenter(new THREE.Vector3());
                    const size = this.modelBoundingBox.getSize(new THREE.Vector3());

                    // Modifică aici de la 3.5 la 2.6 (sau 2.7) ca să fie mai mic și aerisit
                    const scale = 2.6 / Math.max(size.x, size.y, size.z);

                    this.model.scale.setScalar(scale);
                    this.model.position.sub(center.multiplyScalar(scale));
                    this.model.updateMatrixWorld(true);

                    this.modelBoundingBox.setFromObject(this.model);

                    this.model.traverse((child) => {
                        if (child.isMesh) {
                            const category = this.classifyMeshByCoordinates(child, this.modelBoundingBox);
                            const cfg = ANATOMY_CONFIG[category];

                            child.material = new THREE.MeshStandardMaterial({
                                color: cfg.color,
                                emissive: cfg.emissive,
                                emissiveIntensity: 0.2,
                                roughness: category === 'SKELETAL' ? 0.55 : 0.35,
                                metalness: 0.1,
                                transparent: category === 'SKELETAL',
                                opacity: category === 'SKELETAL' ? 0.84 : 0.96
                            });

                            child.userData.systemId = category;
                            this.systemMeshes[category].push(child);
                        }
                    });

                    this.updateAllMeshVisuals();
                    this.scene.add(this.model);

                    const overlay = document.getElementById('loadingOverlay');
                    if (overlay) overlay.style.display = 'none';

                }, (err) => console.error(err));
            });

        this.animate = this.animate.bind(this);
        this.animate();
    }

    classifyMeshByCoordinates(mesh, modelBox) {
        let name = (mesh.name || '').toLowerCase();

        if (name.includes('brain') || name.includes('skull') || name.includes('head') || name.includes('cranium')) return 'HEAD_BRAIN';
        if (name.includes('heart') || name.includes('cardio') || name.includes('cor')) return 'HEART';
        if (name.includes('lung') || name.includes('pulmo')) return 'LUNGS';
        if (name.includes('liver') || name.includes('intestin') || name.includes('stomach') || name.includes('gut')) return 'OTHER';

        const box = new THREE.Box3().setFromObject(mesh);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());

        const height = modelBox.max.y - modelBox.min.y;
        const width = modelBox.max.x - modelBox.min.x;
        const depth = modelBox.max.z - modelBox.min.z;

        const relY = (center.y - modelBox.min.y) / height;
        const relSizeX = size.x / width;
        const relSizeY = size.y / height;
        const relSizeZ = size.z / depth;

        if (relSizeY > 0.60) return 'SKELETAL';

        if (relY > 0.70) {
            return 'HEAD_BRAIN';
        }

        if (relY > 0.58 && relY <= 0.70) {
            if (relSizeX < 0.22 && relSizeY < 0.18) return 'HEART';
            if (relSizeX < 0.45 && relSizeY < 0.35 && relSizeZ > 0.08) return 'LUNGS';
            return 'SKELETAL';
        }

        if (relY > 0.25 && relY <= 0.58) {
            const aspectXY = size.y / size.x;
            const aspectXZ = size.z / size.x;

            if (aspectXY > 0.4 && aspectXY < 2.2 && aspectXZ > 0.4) {
                const relCenterX = (center.x - modelBox.getCenter(new THREE.Vector3()).x) / width;
                if (Math.abs(relCenterX) < 0.15) {
                    return 'OTHER';
                }
            }
            return 'SKELETAL';
        }

        return 'SKELETAL';
    }

    getSystemMedicalStatus(systemId) {
        if (window.apiService?.isApiMode) return 'UNAVAILABLE';
        const data = this.getMedicalDatasets();
        if (systemId === 'HEAD_BRAIN') return data.head.status;
        if (systemId === 'HEART') return data.heart.status;
        if (systemId === 'LUNGS') return data.lungs.status;
        if (systemId === 'SKELETAL') return data.skeletal.status;
        return 'NORMAL';
    }

    updateAllMeshVisuals() {
        Object.keys(this.systemMeshes).forEach(sysId => {
            const cfg = ANATOMY_CONFIG[sysId];
            const isSelected = this.selectedSystem === sysId;
            const isHovered = this.hoveredSystem === sysId;
            const medStatus = cfg.interactive ? this.getSystemMedicalStatus(sysId) : 'NORMAL';

            this.systemMeshes[sysId].forEach(mesh => {
                mesh.material.color.setHex(cfg.color);

                if (!cfg.interactive) {
                    mesh.material.emissive.setHex(cfg.emissive);
                    mesh.material.emissiveIntensity = 0.12;
                    return;
                }

                if (isSelected) {
                    mesh.material.emissive.setHex(0x00f0ff);
                    mesh.material.emissiveIntensity = 0.75;
                } else if (isHovered) {
                    mesh.material.emissive.setHex(0x00f0ff);
                    mesh.material.emissiveIntensity = 0.45;
                } else if (medStatus === 'CRITICAL') {
                    mesh.material.emissive.setHex(0xef4444);
                    mesh.material.emissiveIntensity = 0.45;
                } else if (medStatus === 'WARNING') {
                    mesh.material.emissive.setHex(0xf59e0b);
                    mesh.material.emissiveIntensity = 0.35;
                } else {
                    mesh.material.emissive.setHex(cfg.emissive);
                    mesh.material.emissiveIntensity = 0.2;
                }
            });
        });
    }

    getHitSystem(event) {
        if (!this.model) return null;
        const container = document.getElementById('twin-3d-container');
        const rect = container.getBoundingClientRect();

        this.mouse.x = ((event.clientX - rect.left) / container.clientWidth) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / container.clientHeight) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObject(this.model, true);
        if (intersects.length === 0) return null;

        const organPriority = ['HEAD_BRAIN', 'HEART', 'LUNGS'];
        for (let i = 0; i < Math.min(intersects.length, 3); i++) {
            const sys = intersects[i].object.userData?.systemId;
            if (organPriority.includes(sys)) return sys;
        }

        const firstHit = intersects[0].object.userData?.systemId;
        if (firstHit === 'OTHER') return null;
        if (firstHit === 'SKELETAL') return 'SKELETAL';

        return null;
    }

    onPointerMove(event) {
        const hitSys = this.getHitSystem(event);
        const container = document.getElementById('twin-3d-container');
        const tooltip = document.getElementById('twinHoverTooltip');

        if (hitSys !== this.hoveredSystem) {
            this.hoveredSystem = hitSys;
            this.updateAllMeshVisuals();
        }

        if (hitSys && ANATOMY_CONFIG[hitSys]?.interactive) {
            container.style.cursor = 'pointer';
            if (tooltip) {
                const rect = container.getBoundingClientRect();
                tooltip.style.display = 'block';
                tooltip.style.left = `${event.clientX - rect.left + 14}px`;
                tooltip.style.top = `${event.clientY - rect.top + 14}px`;
                tooltip.innerHTML = `<strong>${ANATOMY_CONFIG[hitSys].shortTitle}</strong> <span style="opacity:0.7;">(Click pt. detalii)</span>`;
            }
        } else {
            container.style.cursor = 'grab';
            if (tooltip) tooltip.style.display = 'none';
        }
    }

    onPointerDown(event) {
        if (event.button !== 0) return;
        this.pointerDownPos = {x: event.clientX, y: event.clientY};

        const onPointerUp = (upEvent) => {
            window.removeEventListener('pointerup', onPointerUp);
            const dist = Math.hypot(upEvent.clientX - this.pointerDownPos.x, upEvent.clientY - this.pointerDownPos.y);
            if (dist > 5) return;

            const hitSys = this.getHitSystem(upEvent);
            if (hitSys) this.selectSystem(hitSys);
        };
        window.addEventListener('pointerup', onPointerUp);
    }

    selectSystem(systemId) {
        this.selectedSystem = systemId;
        this.updateAllMeshVisuals();
        this.renderRightPanel();
    }

    animate() {
        requestAnimationFrame(this.animate);
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }

    onWindowResize() {
        const container = document.getElementById('twin-3d-container');
        if (!container || !this.camera || !this.renderer) return;
        this.camera.aspect = container.clientWidth / container.clientHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(container.clientWidth, container.clientHeight);
    }

    getMedicalDatasets() {
        const ast = (typeof DEMO_DATA !== 'undefined' && DEMO_DATA.astronauts?.find(a => a.id === this.currentAstronautId)) || {};
        return {
            ast,
            lastUpdated: new Date().toLocaleString('ro-RO', {dateStyle: 'short', timeStyle: 'short'}),
            overallScore: 94,
            head: {
                status: 'NORMAL',
                sleepDuration: 7.2,
                sleepQuality: 'Good',
                recoveryScore: 92,
                stressLevel: 'Moderate'
            },
            heart: {status: 'NORMAL', hr: 72, restingHr: 61, bp: '118/76', hrv: '45 ms'},
            lungs: {status: 'NORMAL', spo2: 98, respRate: 15, co2Exposure: '0.38%', airQuality: 'Optimal'},
            skeletal: {status: 'NORMAL', bmd: 94.2, boneLoss: '-1.4%', boneMass: '3.12 kg', exerciseProgress: '85%'}
        };
    }

    renderStatusBadge(status) {
        const unavailable = status === 'UNAVAILABLE';
        return `<span class="med-status-badge ${unavailable ? 'badge-gray' : 'badge-normal'}">${unavailable ? 'INDISPONIBIL' : 'NORMAL'}</span>`;
    }

    renderRightPanel() {
        const panel = document.querySelector('.panel-right');
        if (!panel) return;

        if (window.apiService?.isApiMode) {
            const backButton = this.selectedSystem
                ? '<button class="btn-back-overview" id="btnBackToOverview" style="background: rgba(0, 240, 255, 0.08); border: 1px solid rgba(0, 240, 255, 0.35); color: var(--accent-cyan); padding: 12px 14px; border-radius: 8px; font-size: 0.95rem; cursor: pointer; width: 100%; text-align: left; margin-bottom: 15px;">← Înapoi la vizualizarea generală</button>'
                : '';
            panel.innerHTML = `${backButton}
                <h2 style="font-size:1.1rem; color:var(--text-main);">Geamăn digital</h2>
                <p style="color:var(--text-muted); line-height:1.5;">Modelul 3D este disponibil pentru explorare, dar backend-ul nu furnizează date medicale pentru această pagină. Valorile, scorurile, alertele și recomandările nu sunt afișate ca să nu fie confundate cu măsurători reale.</p>
                <span class="med-status-badge badge-gray">DATE MEDICALE INDISPONIBILE</span>`;
            document.getElementById('btnBackToOverview')?.addEventListener('click', () => this.selectSystem(null));
            return;
        }

        const d = this.getMedicalDatasets();

        if (!this.selectedSystem) {
            panel.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; padding-bottom: 15px; border-bottom: 1px solid var(--border-color);">
                    <div>
                        <div style="font-size: 0.7rem; color: var(--accent-cyan); font-family: monospace; letter-spacing: 1px;">BODY SYSTEMS OVERVIEW</div>
                        <h2 style="font-size: 1.1rem; color: var(--text-main); margin-top: 3px;">Stare Generală Astronaut</h2>
                    </div>
                    <span class="sim-tag">SIMULATED DATA</span>
                </div>

                <div style="display: flex; background: rgba(0,0,0,0.2); border: 1px solid var(--border-color); border-radius: 8px; padding: 15px; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <div>
                        <div style="font-size: 0.75rem; color: var(--text-muted);">OVERALL HEALTH SCORE</div>
                        <div style="font-size: 2rem; font-weight: 700; color: var(--accent-cyan); font-family: monospace;">${d.overallScore} / 100</div>
                    </div>
                    <div style="text-align: right;">
                        <div style="font-size: 0.75rem; color: var(--text-muted);">ALERTE ACTIVE</div>
                        <div style="font-size: 1.3rem; font-weight: 700; color: #10b981;">0</div>
                    </div>
                </div>

                <p style="font-size: 0.82rem; color: var(--text-muted); margin-bottom: 15px;">
                    Selectează o regiune interactivă pe modelul 3D (sau tastele <strong>1–4</strong>) pentru analiză detaliată:
                </p>

                <div class="system-selector-list" style="display: flex; flex-direction: column; gap: 10px;">
                    <button class="sys-quick-card" data-select-sys="HEAD_BRAIN" style="display: flex; justify-content: space-between; align-items: center; background: #131d36; border: 1px solid #233554; border-radius: 8px; padding: 12px 14px; color: #e2e8f0; cursor: pointer; text-align: left;">
                        <div><strong style="display: block; font-size: 0.9rem; color: #f8fafc;">1. Head & Brain</strong><span style="font-size: 0.75rem; color: #94a3b8;">Somn: ${d.head.sleepDuration}h • Recuperare: ${d.head.recoveryScore}%</span></div>
                        ${this.renderStatusBadge(d.head.status)}
                    </button>
                    <button class="sys-quick-card" data-select-sys="HEART" style="display: flex; justify-content: space-between; align-items: center; background: #131d36; border: 1px solid #233554; border-radius: 8px; padding: 12px 14px; color: #e2e8f0; cursor: pointer; text-align: left;">
                        <div><strong style="display: block; font-size: 0.9rem; color: #f8fafc;">2. Heart</strong><span style="font-size: 0.75rem; color: #94a3b8;">Puls: ${d.heart.hr} bpm • TA: ${d.heart.bp} mmHg</span></div>
                        ${this.renderStatusBadge(d.heart.status)}
                    </button>
                    <button class="sys-quick-card" data-select-sys="LUNGS" style="display: flex; justify-content: space-between; align-items: center; background: #131d36; border: 1px solid #233554; border-radius: 8px; padding: 12px 14px; color: #e2e8f0; cursor: pointer; text-align: left;">
                        <div><strong style="display: block; font-size: 0.9rem; color: #f8fafc;">3. Lungs</strong><span style="font-size: 0.75rem; color: #94a3b8;">SpO2: ${d.lungs.spo2}% • Resp: ${d.lungs.respRate} rpm</span></div>
                        ${this.renderStatusBadge(d.lungs.status)}
                    </button>
                    <button class="sys-quick-card" data-select-sys="SKELETAL" style="display: flex; justify-content: space-between; align-items: center; background: #131d36; border: 1px solid #233554; border-radius: 8px; padding: 12px 14px; color: #e2e8f0; cursor: pointer; text-align: left;">
                        <div><strong style="display: block; font-size: 0.9rem; color: #f8fafc;">4. Skeletal System</strong><span style="font-size: 0.75rem; color: #94a3b8;">BMD: ${d.skeletal.bmd}% • ${d.skeletal.boneLoss}</span></div>
                        ${this.renderStatusBadge(d.skeletal.status)}
                    </button>
                </div>
            `;
            panel.querySelectorAll('[data-select-sys]').forEach(btn => {
                btn.addEventListener('click', () => this.selectSystem(btn.dataset.selectSys));
            });
            return;
        }

        const cfg = ANATOMY_CONFIG[this.selectedSystem];
        let bodyHTML = '';

        if (this.selectedSystem === 'HEAD_BRAIN') {
            bodyHTML = `
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 15px;">
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>Sleep Duration</span><strong style="display:block; font-family:monospace; font-size:1rem; margin-top:3px;">${d.head.sleepDuration} ore</strong></div>
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>Sleep Quality</span><strong style="display:block; font-family:monospace; font-size:1rem; margin-top:3px;">${d.head.sleepQuality}</strong></div>
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>Recovery Score</span><strong style="display:block; font-family:monospace; font-size:1rem; color:var(--accent-cyan); margin-top:3px;">${d.head.recoveryScore} / 100</strong></div>
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>Stress Level</span><strong style="display:block; font-family:monospace; font-size:1rem; margin-top:3px;">${d.head.stressLevel}</strong></div>
                </div>
                <div style="background: rgba(0,240,255,0.04); border: 1px solid #233554; padding: 12px; border-radius: 8px; font-size: 0.85rem;">
                    <div style="font-weight:700; color:var(--accent-cyan); margin-bottom:6px;">Recomandări Neuro-Psihologice</div>
                    <ul style="padding-left: 18px; color: #cbd5e1; line-height: 1.5;">
                        <li>Menținerea ferestrei fixe de somn (min. 7.5h).</li>
                        <li>Sesiune zilnică de relaxare ghidată de AI Companion.</li>
                    </ul>
                </div>
            `;
        } else if (this.selectedSystem === 'HEART') {
            bodyHTML = `
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 15px;">
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>Heart Rate (BPM)</span><strong style="display:block; font-family:monospace; font-size:1rem; color:var(--accent-cyan); margin-top:3px;">${d.heart.hr} bpm</strong></div>
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>Resting Heart Rate</span><strong style="display:block; font-family:monospace; font-size:1rem; margin-top:3px;">${d.heart.restingHr} bpm</strong></div>
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>Blood Pressure</span><strong style="display:block; font-family:monospace; font-size:1rem; margin-top:3px;">${d.heart.bp} mmHg</strong></div>
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>HRV</span><strong style="display:block; font-family:monospace; font-size:1rem; margin-top:3px;">${d.heart.hrv}</strong></div>
                </div>
                <div style="background: rgba(0,240,255,0.04); border: 1px solid #233554; padding: 12px; border-radius: 8px; font-size: 0.85rem;">
                    <div style="font-weight:700; color:var(--accent-cyan); margin-bottom:6px;">Recomandări Cardiovasculare</div>
                    <ul style="padding-left: 18px; color: #cbd5e1; line-height: 1.5;">
                        <li>Monitorizarea ritmului cardiac înainte de antrenament.</li>
                    </ul>
                </div>
            `;
        } else if (this.selectedSystem === 'LUNGS') {
            bodyHTML = `
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 15px;">
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>Blood Oxygen (SpO2)</span><strong style="display:block; font-family:monospace; font-size:1rem; color:#10b981; margin-top:3px;">${d.lungs.spo2} %</strong></div>
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>Respiratory Rate</span><strong style="display:block; font-family:monospace; font-size:1rem; margin-top:3px;">${d.lungs.respRate} rpm</strong></div>
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>CO2 Exposure</span><strong style="display:block; font-family:monospace; font-size:1rem; margin-top:3px;">${d.lungs.co2Exposure}</strong></div>
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>Habitat Air Quality</span><strong style="display:block; font-family:monospace; font-size:1rem; margin-top:3px;">${d.lungs.airQuality}</strong></div>
                </div>
                <div style="background: rgba(0,240,255,0.04); border: 1px solid #233554; padding: 12px; border-radius: 8px; font-size: 0.85rem;">
                    <div style="font-weight:700; color:var(--accent-cyan); margin-bottom:6px;">Recomandări Respiratorii</div>
                    <ul style="padding-left: 18px; color: #cbd5e1; line-height: 1.5;">
                        <li>Filtrele de aer funcționează optim. Fără acțiune necesară.</li>
                    </ul>
                </div>
            `;
        } else if (this.selectedSystem === 'SKELETAL') {
            bodyHTML = `
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 15px;">
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>Bone Mineral Density</span><strong style="display:block; font-family:monospace; font-size:1rem; color:var(--accent-yellow); margin-top:3px;">${d.skeletal.bmd} %</strong></div>
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>Bone Loss</span><strong style="display:block; font-family:monospace; font-size:1rem; margin-top:3px;">${d.skeletal.boneLoss}</strong></div>
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>Estimated Mass</span><strong style="display:block; font-family:monospace; font-size:1rem; margin-top:3px;">${d.skeletal.boneMass}</strong></div>
                    <div style="background: #131d36; border: 1px solid #233554; padding: 10px; border-radius: 6px;"><span>Exercise Progress</span><strong style="display:block; font-family:monospace; font-size:1rem; margin-top:3px;">${d.skeletal.exerciseProgress}</strong></div>
                </div>
                <div style="background: rgba(0,240,255,0.04); border: 1px solid #233554; padding: 12px; border-radius: 8px; font-size: 0.85rem;">
                    <div style="font-weight:700; color:var(--accent-cyan); margin-bottom:6px;">Recomandări Sistem Osos</div>
                    <ul style="padding-left: 18px; color: #cbd5e1; line-height: 1.5;">
                        <li>Continuarea exercițiilor de rezistență ARED pe orbită.</li>
                    </ul>
                </div>
            `;
        }

        panel.innerHTML = `
            <button class="btn-back-overview" id="btnBackToOverview" style="background: rgba(0, 240, 255, 0.08); border: 1px solid rgba(0, 240, 255, 0.35); color: var(--accent-cyan); padding: 7px 12px; border-radius: 6px; font-size: 0.8rem; cursor: pointer; width: 100%; text-align: left; margin-bottom: 15px;">← Înapoi la Vizualizarea Generală</button>
            <div style="margin-bottom: 15px;">
                <h2 style="font-size: 1.1rem; color: var(--text-main); margin-bottom: 6px;">${cfg.title}</h2>
                <div style="display:flex; gap:8px; align-items:center;">
                    ${this.renderStatusBadge(this.getSystemMedicalStatus(this.selectedSystem))}
                    <span class="sim-tag">SIMULATED DATA</span>
                </div>
            </div>
            <p style="font-size: 0.82rem; color: var(--text-muted); line-height: 1.5; margin-bottom: 20px;">${cfg.description}</p>
            ${bodyHTML}
        `;
        document.getElementById('btnBackToOverview')?.addEventListener('click', () => this.selectSystem(null));
    }
}// Legare butoane cameră mutate sus
document.getElementById('cam-front')?.addEventListener('click', () => {
    if (this.camera && this.controls) {
        this.camera.position.set(0, 0, 4.8);
        this.controls.target.set(0, 0, 0);
        this.controls.update();
    }
});
document.getElementById('cam-side')?.addEventListener('click', () => {
    if (this.camera && this.controls) {
        this.camera.position.set(4.8, 0, 0);
        this.controls.target.set(0, 0, 0);
        this.controls.update();
    }
});
document.getElementById('cam-back')?.addEventListener('click', () => {
    if (this.camera && this.controls) {
        this.camera.position.set(0, 0, -4.8);
        this.controls.target.set(0, 0, 0);
        this.controls.update();
    }
});
document.getElementById('cam-reset')?.addEventListener('click', () => {
    if (this.camera && this.controls) {
        this.camera.position.set(0, 0, 4.8);
        this.controls.target.set(0, 0, 0);
        this.controls.update();
    }
});


document.addEventListener('DOMContentLoaded', () => {
    window.twinManager = new DigitalTwinManager();
});
