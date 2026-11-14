import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const host = document.getElementById('dashboardTwinPreview');
if (host) {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, .1, 50);
    camera.position.set(0, 0, 4.1);
    const renderer = new THREE.WebGLRenderer({alpha:true, antialias:true, powerPreference:'low-power'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute('aria-hidden', 'true');
    host.prepend(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xd7f4ff, 0x132338, 2.1));
    const keyLight = new THREE.DirectionalLight(0xfff1d6, 3.0);
    keyLight.position.set(2.7, 3.5, 4);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x55d9ec, 2.2);
    fillLight.position.set(-3, .7, 2.5);
    scene.add(fillLight);
    const rimLight = new THREE.DirectionalLight(0x4387c4, 2.6);
    rimLight.position.set(-2, 2, -3);
    scene.add(rimLight);

    let model = null;
    let frame = 0;
    const resize = () => {
        const width = host.clientWidth;
        const height = host.clientHeight;
        if (!width || !height) return;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    new GLTFLoader().load('assets/models/astronaut-digital-twin.glb', gltf => {
        model = gltf.scene;
        model.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        model.scale.setScalar(1.88 / Math.max(size.y, .001));
        model.updateMatrixWorld(true);
        const centeredBounds = new THREE.Box3().setFromObject(model);
        model.position.sub(centeredBounds.getCenter(new THREE.Vector3()));
        model.position.y -= .015;
        model.updateMatrixWorld(true);
        const fittedSize = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
        const verticalDistance = fittedSize.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
        const horizontalFov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
        const horizontalDistance = fittedSize.x / (2 * Math.tan(horizontalFov / 2));
        camera.position.set(0, 0, Math.max(verticalDistance, horizontalDistance) * 1.24);
        model.traverse(node => { if (node.isMesh) { node.frustumCulled = false; node.castShadow = false; } });
        scene.add(model);
        host.querySelector('.preview-loading')?.remove();
        resize();
    }, undefined, () => {
        host.querySelector('.preview-loading')?.remove();
        const fallback = document.createElement('span');
        fallback.className = 'preview-loading';
        fallback.textContent = 'Deschide Digital Twin';
        host.append(fallback);
    });

    const animate = () => {
        frame = requestAnimationFrame(animate);
        if (model) model.rotation.y = Math.sin(performance.now() * .00016) * .2;
        renderer.render(scene, camera);
    };
    animate();
    window.addEventListener('pagehide', () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        renderer.dispose();
        model?.traverse(node => {
            node.geometry?.dispose();
            for (const material of (Array.isArray(node.material) ? node.material : [node.material])) material?.dispose();
        });
    }, {once:true});
}
