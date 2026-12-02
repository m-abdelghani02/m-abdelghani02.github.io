/* Live 3D extinguisher for the gesture story. Loaded lazily; the poster stays if anything fails. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export async function mountHero(canvas, state, modelUrl) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(26, 1, 0.01, 20);
  const target = new THREE.Vector3(0, 0.215, 0);

  // one warm key, one cold cyan rim, no ambient
  const key = new THREE.DirectionalLight(0xffe0c8, 2.6);
  key.position.set(0.9, 1.4, 1.0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -0.5, right: 0.5, top: 0.6, bottom: -0.3, near: 0.1, far: 4 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.01;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x6fd6e6, 3.2);
  rim.position.set(-1.1, 0.7, -1.2);
  scene.add(rim);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShadowMaterial({ opacity: 0.42 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const gltf = await new GLTFLoader().loadAsync(modelUrl);
  const model = gltf.scene;
  // The GLB ships without a colour map: paint it in code. Body = red paint where the
  // metalness map says "not metal", chrome where it says "metal".
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd9d9d9, metalness: 1, roughness: 0.22 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x141414, metalness: 0, roughness: 0.6 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xf2efe6, metalness: 0, roughness: 0.85, side: THREE.DoubleSide });
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    const n = (o.name + ' ' + (o.parent ? o.parent.name : '')).toLowerCase();
    if (n.includes('tag')) o.material = paper;
    else if (n.includes('ring') || n.includes('trigger')) o.material = chrome;
    else if (n.includes('hose') || n.includes('nozzle')) o.material = rubber;
    else {
      const m = o.material.clone();
      m.vertexColors = false;
      m.color.set(0xb0140f);
      m.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <metalnessmap_fragment>',
          `#include <metalnessmap_fragment>
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86), step(0.5, metalnessFactor));
  roughnessFactor = mix(0.32, roughnessFactor, step(0.5, metalnessFactor));`);
      };
      o.material = m;
    }
  });
  const pivot = new THREE.Group();
  pivot.add(model);
  scene.add(pivot);

  const ring = model.getObjectByName('Ring');
  const trigger = model.getObjectByName('Trigger');
  const ringBase = ring ? ring.position.clone() : null;
  const trigBase = trigger ? trigger.quaternion.clone() : null;
  const zAxis = new THREE.Vector3(0, 0, 1);
  const tmpQ = new THREE.Quaternion();

  // layout
  const host = canvas.parentElement;
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the extinguisher on the right on wide panels, centred on tall ones
    camera.setViewOffset(w, h, w / h > 1.2 ? -w * 0.14 : 0, 0, w, h);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  // pointer parallax
  let px = 0, py = 0;
  host.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    px = (e.clientX - r.left) / r.width - 0.5;
    py = (e.clientY - r.top) / r.height - 0.5;
  });

  let visible = true, p = 0;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(host);
  const clock = new THREE.Clock();

  renderer.setAnimationLoop(() => {
    if (!visible) return;
    const t = clock.getElapsedTime();
    p += (state.p - p) * 0.08;
    const b = p * 4;
    const s1 = easeOut(clamp01(b)), s2 = easeInOut(clamp01(b - 1)), s3 = easeInOut(clamp01(b - 2)), s4 = clamp01(b - 3);

    // 1. take: turn to face the visitor
    pivot.rotation.y = -0.9 + s1 * 1.15 + px * 0.25 + Math.sin(t * 0.6) * 0.03 * (1 - s4);
    pivot.rotation.x = py * 0.06;
    // 2. pull the pin
    if (ring) {
      ring.position.set(ringBase.x, ringBase.y + s2 * 0.012, ringBase.z + s2 * 0.11);
      ring.visible = s2 < 0.999 || b < 2.6;
    }
    // 3. squeeze the handle and tilt to aim low
    if (trigger) {
      tmpQ.setFromAxisAngle(zAxis, -0.24 * s3);
      trigger.quaternion.copy(tmpQ).multiply(trigBase);
    }
    pivot.rotation.z = -0.05 * s3;
    // 4. sweep side to side
    pivot.rotation.y += Math.sin(t * 2.4) * 0.22 * s4;

    const dist = 1.55 - s3 * 0.18;
    camera.position.set(Math.sin(0.18) * dist, 0.3 + s1 * 0.02, Math.cos(0.18) * dist);
    camera.lookAt(target);
    renderer.render(scene, camera);
  });
}
