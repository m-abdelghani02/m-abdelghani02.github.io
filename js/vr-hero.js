/* First-screen VR moment: an official Meta Quest 3 Touch Plus controller (WebXR input profiles, MIT)
   whose laser pointer follows the visitor's cursor, as if pointing at the page from inside a headset. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const HS_YAW = -0.45; // three-quarter view of the headset front
let cachedVisorScene = null;
let cachedVisorSize = 1;
export async function mountVRHero(canvas, modelUrl, headsetUrl, opts = {}) {
  const host = canvas.parentElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffe0c8, 2.4); key.position.set(1, 1.5, 2); scene.add(key);
  const rim = new THREE.DirectionalLight(0x6fd6e6, 3); rim.position.set(-1.5, 0.5, -1.5); scene.add(rim);

  // camera looks at the z=0 plane; 1 world unit = viewport height / 2 at that plane
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  const camZ = 1 / Math.tan(THREE.MathUtils.degToRad(15));
  camera.position.set(0, 0, camZ);

  const loader = new GLTFLoader();
  const leftUrl = opts.leftModelUrl || (modelUrl.includes('right.glb') ? modelUrl.replace('right.glb', 'left.glb') : null);
  const [gltf, leftGltf] = await Promise.all([
    loader.loadAsync(modelUrl),
    leftUrl ? loader.loadAsync(leftUrl).catch(() => null) : Promise.resolve(null)
  ]);
  const model = gltf.scene;
  const trigVal = model.getObjectByName('xr_standard_trigger_pressed_value');
  const trigMin = model.getObjectByName('xr_standard_trigger_pressed_min');
  const trigMax = model.getObjectByName('xr_standard_trigger_pressed_max');
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3()).length();
  const center = box.getCenter(new THREE.Vector3());
  model.position.sub(center);
  const mobR = new THREE.Group();
  mobR.add(model.clone(true));
  mobR.visible = false;
  scene.add(mobR);
  let mobL = null, leftSize = size;
  if (leftGltf) {
    const lm = leftGltf.scene;
    lm.updateMatrixWorld(true);
    const lb = new THREE.Box3().setFromObject(lm);
    leftSize = lb.getSize(new THREE.Vector3()).length();
    lm.position.sub(lb.getCenter(new THREE.Vector3()));
    mobL = new THREE.Group();
    mobL.add(lm);
    mobL.visible = false;
    scene.add(mobL);
  }
  const holder = new THREE.Group();     // aimed at the cursor with lookAt (+Z toward target)
  const grip = new THREE.Group();       // turns the WebXR model so its pointing axis (-Z) faces +Z
  grip.rotation.y = Math.PI;
  grip.add(model);
  holder.add(grip);
  scene.add(holder);

  // laser: fading beam + a hit dot
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(0xff5a36) }, uBoost: { value: 0 } },
    vertexShader: 'varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 uColor; uniform float uBoost; varying float vY; void main(){ float a = smoothstep(0.,.12,vY) * (0.25 + 0.75*vY); gl_FragColor = vec4(uColor*(1.6 + uBoost*1.6), clamp(a*(.9 + uBoost*.35), 0., 1.)); }'
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 8, 1, true), beamMat);
  scene.add(beam);
  const dot = new THREE.Mesh(new THREE.RingGeometry(0.012, 0.02, 32), new THREE.MeshBasicMaterial({ color: 0xff6a45, transparent: true, opacity: 0.95, depthWrite: false }));
  scene.add(dot);

  let W = 1, H = 1, aspect = 1, ctrlScale = 1, heroLeft = 0, heroTop = 0;
  const anchor = new THREE.Vector3();
  function resize() {
    W = host.clientWidth; H = host.clientHeight;
    if (!W || !H) return;
    const hr = host.getBoundingClientRect(); heroLeft = hr.left; heroTop = hr.top;
    renderer.setSize(W, H, false);
    aspect = W / H; camera.aspect = aspect; camera.updateProjectionMatrix();
    placeAll();
  }
  // both props live inside the reserved .hero__stage box
  const stage = host.querySelector('.hero__stage');
  const hsAnchor = new THREE.Vector3(), ctaAnchor = new THREE.Vector3(), mobLAnchor = new THREE.Vector3(), mobRAnchor = new THREE.Vector3();
  let headset = null, hsSize = 1, hsFit = 1, glow = null, hsHud = null, ringA = null, ringB = null, ringC = null, orbA = null, orbB = null, hudMats = [];
  let mobCtrlFit = 0.2;
  let scrollK = 0;
  const toWorld = (px, py, z, out) => out.set((px / W * 2 - 1) * aspect, -(py / H * 2 - 1), z);
  function placeAll() {
    if (!stage) return;
    const hr = host.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const x0 = sr.left - hr.left, y0 = sr.top - hr.top, sw = sr.width, sh = sr.height;
    const band = W <= 900; // narrow screens: centered headset flanked by floating L/R controllers
    if (opts.center) {
      // variant 2: big headset centred between the two halves of the name
      const tr = host.querySelector('.hero__title').getBoundingClientRect();
      const cy = tr.top - hr.top + tr.height * 0.5;
      toWorld(W * 0.5, cy, 0.1, hsAnchor);
      hsFit = Math.min(tr.height * 0.78, W * (band ? 0.82 : 0.56)) / H * 2;
      // the headset carries this layout alone: no controller or laser
      holder.visible = beam.visible = dot.visible = false;
      toWorld(W * 0.5, cy, 0.3, anchor);
      holder.scale.setScalar((tr.height * (band ? 0.2 : 0.24) / H * 2) / size);
    } else if (band) {
      toWorld(x0 + sw * 0.5, y0 + sh * 0.46, 0.1, hsAnchor);
      hsFit = Math.min(sh * 0.70, sw * 0.54) / H * 2;
      toWorld(x0 + sw * 0.22, y0 + sh * 0.66, 0.32, mobLAnchor);
      toWorld(x0 + sw * 0.78, y0 + sh * 0.58, 0.34, mobRAnchor);
      mobCtrlFit = Math.min(sh * 0.52, sw * 0.34) / H * 2;
      mobR.scale.setScalar(mobCtrlFit / size);
      if (mobL) mobL.scale.setScalar(mobCtrlFit / leftSize);
      holder.visible = beam.visible = dot.visible = false;
    } else {
      // desktop: headset centered in upper-right HUD stage, controller floats in lower-middle pocket beside tagline
      holder.visible = true;
      const tagEl = host.querySelector('.hero__tag');
      const tr = tagEl ? tagEl.getBoundingClientRect() : null;
      const ctrlY = tr ? (tr.top - hr.top + tr.height * 0.72) : H * 0.66;
      const ctrlFit = Math.min(1.0, Math.max(0.82, (H / 800) * 0.94));
      toWorld(x0 + sw * 0.5, y0 + sh * 0.52, 0.1, hsAnchor);
      hsFit = Math.min(sh * 1.06, sw * 0.84) / H * 2;
      toWorld(W * 0.52, Math.min(H * 0.72, ctrlY), 0.25, anchor);
      holder.scale.setScalar(ctrlFit / size);
    }
    const ctaEl = host.querySelector('.btn');
    if (ctaEl) {
      const cr = ctaEl.getBoundingClientRect();
      toWorld(cr.right - hr.left + (band ? 10 : 12), cr.top - hr.top + cr.height * 0.5, 0, ctaAnchor);
    } else {
      ctaAnchor.copy(hsAnchor);
    }
  }
  const placeHeadset = placeAll;
  if (headsetUrl) {
    new GLTFLoader().loadAsync(headsetUrl).then((g) => {
      const m = g.scene, b = new THREE.Box3().setFromObject(m);
      hsSize = Math.max(...b.getSize(new THREE.Vector3()).toArray());
      m.position.sub(b.getCenter(new THREE.Vector3()));
      headset = new THREE.Group(); headset.add(m); scene.add(headset);
      // safelight glow behind the headset (ember core, faint cyan rim)
      glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, toneMapped: false,
        uniforms: { uT: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform float uT; varying vec2 vUv;
          void main(){
            vec2 p = vUv - .5; float r = length(p) * 2.;
            float core = smoothstep(1., 0., r); core *= core;
            float rim = smoothstep(.06, 0., abs(r - .78 - sin(atan(p.y,p.x)*3. + uT*.6)*.02)) * .35;
            vec3 col = vec3(.88,.27,.16) * core * (.55 + .08*sin(uT*1.3)) + vec3(.88,.27,.16) * rim * 0.;
            float a = clamp(max(col.r, max(col.g, col.b)), 0., 1.);
            gl_FragColor = vec4(col / max(a, 1e-3), a);
          }`
      }));
      glow.renderOrder = -1;
      scene.add(glow);

      // soft 3D spherical armillary rings hugging the headset with Z-buffer occlusion + feathered edges
      const makeRingMat = (hex, baseAlpha, soft = 2.4, fadeEnds = 0) => {
        const mat = new THREE.ShaderMaterial({
          transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending,
          uniforms: {
            uColor: { value: new THREE.Color(hex) },
            uBaseAlpha: { value: baseAlpha },
            uCenterZ: { value: 0.1 },
            uRad: { value: 0.6 },
            uSoft: { value: soft },
            uFadeEnds: { value: fadeEnds }
          },
          vertexShader: 'varying float vZ; varying vec3 vN; varying vec2 vUv; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); vec4 wp = modelMatrix * vec4(position, 1.); vZ = wp.z; gl_Position = projectionMatrix * viewMatrix * wp; }',
          fragmentShader: 'uniform vec3 uColor; uniform float uBaseAlpha, uCenterZ, uRad, uSoft, uFadeEnds; varying float vZ; varying vec3 vN; varying vec2 vUv; void main(){ float d = clamp((vZ - uCenterZ) / max(uRad, 0.001), -1., 1.); float k = 0.50 + 0.50 * d; float edge = pow(clamp(abs(normalize(vN).z), 0., 1.), uSoft); float arc = mix(1., smoothstep(0., 0.16, vUv.x) * smoothstep(1., 0.84, vUv.x), uFadeEnds); float a = clamp(uBaseAlpha * k * edge * arc, 0., 1.); gl_FragColor = vec4(uColor * (0.75 + 0.55 * k), a); }'
        });
        hudMats.push(mat);
        return mat;
      };

      hsHud = new THREE.Group();

      ringA = new THREE.Group();
      ringA.add(new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.014, 14, 96), makeRingMat(0xe0462a, 0.42, 2.5)));
      ringA.add(new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.019, 14, 48, Math.PI * 0.52), makeRingMat(0xff7a52, 0.62, 2.2, 1)));
      orbA = new THREE.Group();
      const blipA = new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 16), makeRingMat(0xff9a76, 0.85, 2.3));
      blipA.position.set(0.58, 0, 0);
      orbA.add(blipA);
      ringA.add(orbA);

      ringB = new THREE.Group();
      ringB.add(new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.012, 14, 96), makeRingMat(0xff6a45, 0.28, 2.6)));
      const arcB1 = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.016, 14, 48, Math.PI * 0.45), makeRingMat(0xe0462a, 0.54, 2.2, 1));
      arcB1.rotation.z = 0.7;
      const arcB2 = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.016, 14, 48, Math.PI * 0.32), makeRingMat(0xe0462a, 0.48, 2.2, 1));
      arcB2.rotation.z = Math.PI + 0.8;
      ringB.add(arcB1, arcB2);
      orbB = new THREE.Group();
      const blipB = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 14), makeRingMat(0xff7a52, 0.78, 2.3));
      blipB.position.set(-0.61, 0, 0);
      orbB.add(blipB);
      ringB.add(orbB);

      ringC = new THREE.Group();
      const dashPts = [];
      for (let i = 0; i < 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        dashPts.push(new THREE.Vector3(Math.cos(a) * 0.65, Math.sin(a) * 0.65, 0));
      }
      const dashLine = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(dashPts),
        new THREE.LineDashedMaterial({ color: 0xefe7dc, dashSize: 0.04, gapSize: 0.06, transparent: true, opacity: 0.14, depthTest: true, depthWrite: false })
      );
      dashLine.computeLineDistances();
      ringC.add(dashLine);

      hsHud.add(ringA, ringB, ringC);
      scene.add(hsHud);
      placeHeadset();
    }).catch((e) => console.warn('headset:', e && e.message));
  }
  new ResizeObserver(resize).observe(host);
  resize();

  // cursor target on the z=0 plane + top-layer DOM reticle & trigger click
  const target = new THREE.Vector3(), want = new THREE.Vector3();
  if (W <= 900) target.copy(ctaAnchor);
  else target.set(hsAnchor.x + hsFit * 0.25, hsAnchor.y, 0);
  want.copy(target);
  let hasPointer = false, overLink = false, cursorActive = false, lastX = -1, lastY = -1;
  let trigDown = false, trigPull = 0, trigPulseUntil = 0, touchTargetUntil = 0;
  const navEl = document.getElementById('nav');
  let visible = true;
  const clock = new THREE.Clock();

  let laserSvg = null, laserGlow = null, laserCore = null, laserGrad = null, tapEl = null;
  if (!opts.center) {
    const ns = 'http://www.w3.org/2000/svg';
    laserSvg = document.createElementNS(ns, 'svg');
    laserSvg.setAttribute('class', 'vr-laser is-on');
    laserSvg.setAttribute('aria-hidden', 'true');
    laserSvg.innerHTML =
      '<defs><linearGradient id="vr-laser-grad" gradientUnits="userSpaceOnUse">' +
      '<stop offset="0%" stop-color="#ff5a36" stop-opacity="0"/>' +
      '<stop offset="16%" stop-color="#ff5a36" stop-opacity=".45"/>' +
      '<stop offset="100%" stop-color="#ff7a52" stop-opacity="1"/>' +
      '</linearGradient></defs>' +
      '<line class="vr-laser__glow"/><line class="vr-laser__core"/>';
    document.body.appendChild(laserSvg);
    laserGlow = laserSvg.querySelector('.vr-laser__glow');
    laserCore = laserSvg.querySelector('.vr-laser__core');
    laserGrad = laserSvg.querySelector('#vr-laser-grad');
    beam.visible = false; // top-layer SVG replaces WebGL beam so laser is always on top

    tapEl = document.createElement('span');
    tapEl.className = 'vr-tap';
    tapEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(tapEl);
  }

  let ctrlCanvas = null, ctrlRenderer = null, ctrlScene = null, ctrlCam = null, ctrlHolder = null, ctrlGrip = null, ctrlTrigVal = null, ctrlTrigMin = null, ctrlTrigMax = null;
  let ctrlW = window.innerWidth, ctrlH = window.innerHeight, ctrlAspect = ctrlW / Math.max(ctrlH, 1);
  const ctrlTip = new THREE.Vector3(), ctrlProj = new THREE.Vector3();
  const ctrlTarget = new THREE.Vector3(0, 0, 0), ctrlWant = new THREE.Vector3(0, 0, 0);
  const ctrlAnchorHero = new THREE.Vector3(), ctrlAnchorHand = new THREE.Vector3(), ctrlPos = new THREE.Vector3();
  let ctrlHeroScale = 1, ctrlHandScale = 1, ctrlCurScale = 1, ctrlDockT = 0;
  const finePointer = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);
  const useFixedCtrl = !opts.center && finePointer;
  if (useFixedCtrl) {
    ctrlCanvas = document.createElement('canvas');
    ctrlCanvas.className = 'vr-ctrl is-on';
    ctrlCanvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ctrlCanvas);
    ctrlRenderer = new THREE.WebGLRenderer({ canvas: ctrlCanvas, antialias: true, alpha: true });
    ctrlRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    ctrlRenderer.outputColorSpace = THREE.SRGBColorSpace;
    ctrlRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    ctrlScene = new THREE.Scene();
    const dPmrem = new THREE.PMREMGenerator(ctrlRenderer);
    ctrlScene.environment = dPmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    ctrlScene.environmentIntensity = 0.5;
    dPmrem.dispose();
    const dKey = new THREE.DirectionalLight(0xffe0c8, 2.5); dKey.position.set(1, 1.5, 2); ctrlScene.add(dKey);
    const dRim = new THREE.DirectionalLight(0x6fd6e6, 2.8); dRim.position.set(-1.5, 0.5, -1.5); ctrlScene.add(dRim);
    ctrlCam = new THREE.PerspectiveCamera(30, ctrlAspect, 0.05, 50);
    ctrlCam.position.set(0, 0, camZ);
    const ctrlModel = gltf.scene.clone(true);
    ctrlTrigVal = ctrlModel.getObjectByName('xr_standard_trigger_pressed_value');
    ctrlTrigMin = ctrlModel.getObjectByName('xr_standard_trigger_pressed_min');
    ctrlTrigMax = ctrlModel.getObjectByName('xr_standard_trigger_pressed_max');
    ctrlHolder = new THREE.Group();
    ctrlGrip = new THREE.Group();
    ctrlGrip.rotation.y = Math.PI;
    ctrlGrip.add(ctrlModel);
    ctrlHolder.add(ctrlGrip);
    ctrlScene.add(ctrlHolder);
    holder.visible = false; // desktop controller renders in the fixed overlay so it glides seamlessly across sections
  }

  function resizeCtrl() {
    if (!ctrlRenderer) return;
    ctrlW = window.innerWidth; ctrlH = window.innerHeight;
    if (!ctrlW || !ctrlH) return;
    ctrlAspect = ctrlW / ctrlH;
    ctrlRenderer.setSize(ctrlW, ctrlH, false);
    ctrlCam.aspect = ctrlAspect;
    ctrlCam.updateProjectionMatrix();
    const hr = host.getBoundingClientRect();
    const tagEl = host.querySelector('.hero__tag');
    const tr = tagEl ? tagEl.getBoundingClientRect() : null;
    const heroY = tr ? (tr.top - hr.top + tr.height * 0.72) : H * 0.66;
    const hx = (hr.left + W * 0.52) / ctrlW * 2 - 1;
    const hy = -((Math.min(H * 0.72, heroY) + Math.max(0, hr.top)) / ctrlH * 2 - 1);
    ctrlAnchorHero.set(hx * ctrlAspect, hy, 0.25);
    ctrlHeroScale = Math.min(1.0, Math.max(0.82, (H / 800) * 0.94)) / size;
    // Grounded first-person right-hand position anchored at the bottom-right viewport corner
    const handX = ((ctrlW - Math.min(82, ctrlW * 0.062)) / ctrlW * 2 - 1) * ctrlAspect;
    const handY = -((ctrlH - Math.min(26, ctrlH * 0.038)) / ctrlH * 2 - 1);
    ctrlAnchorHand.set(handX, handY, 0.42);
    ctrlHandScale = Math.min(0.86, Math.max(0.66, (ctrlH / 760) * 0.76)) / size;
    if (!ctrlCurScale || ctrlCurScale === 1) {
      ctrlCurScale = ctrlHeroScale;
      ctrlPos.copy(ctrlAnchorHero);
    }
  }
  if (useFixedCtrl) {
    resizeCtrl();
    window.addEventListener('resize', resizeCtrl, { passive: true });
  }

  let cursorEl = null, pulseEl = null;
  if (!opts.center && finePointer) {
    cursorEl = document.createElement('div');
    cursorEl.className = 'vr-cursor';
    cursorEl.setAttribute('aria-hidden', 'true');
    cursorEl.innerHTML = '<span class="vr-cursor__pulse"></span><span class="vr-cursor__ring"></span><span class="vr-cursor__dot"></span>';
    document.body.appendChild(cursorEl);
    pulseEl = cursorEl.querySelector('.vr-cursor__pulse');
  }

  function setCursorActive(on) {
    if (!cursorEl || cursorActive === on) return;
    cursorActive = on;
    document.documentElement.classList.toggle('vr-cursor-on', on);
    cursorEl.classList.toggle('is-on', on);
  }

  function syncPointer(cx, cy, targetEl) {
    if (window.innerWidth <= 900 || document.fullscreenElement || document.webkitFullscreenElement) { setCursorActive(false); return; }
    const r = host.getBoundingClientRect();
    heroLeft = r.left; heroTop = r.top;
    const cw = document.documentElement.clientWidth;
    const inViewport = cx >= 0 && cx < cw && cy >= 0 && cy <= window.innerHeight;
    const inHero = visible && r.bottom > 0 && cx >= r.left && cx < Math.min(r.right, cw) && cy >= Math.max(0, r.top) && cy <= r.bottom;
    const active = useFixedCtrl ? inViewport : inHero;
    setCursorActive(active);
    if (!active) return;
    if (cursorEl) {
      cursorEl.style.transform = `translate3d(${cx}px,${cy}px,0)`;
      const el = targetEl || document.elementFromPoint(cx, cy);
      overLink = !!(el && el.closest && el.closest('a,button,[role="button"]'));
      cursorEl.classList.toggle('is-hover', overLink);
    } else {
      overLink = !!(targetEl && targetEl.closest && targetEl.closest('a,button'));
    }
    if (useFixedCtrl) {
      ctrlWant.set((cx / ctrlW * 2 - 1) * ctrlAspect, -(cy / ctrlH * 2 - 1), 0);
    }
    if (inHero) {
      want.set(((cx - r.left) / W * 2 - 1) * aspect, -((cy - r.top) / H * 2 - 1), 0);
    }
  }

  window.addEventListener('pointermove', (e) => {
    if (W <= 900) return;
    if (e.pointerType === 'touch') {
      if (clock.getElapsedTime() < touchTargetUntil && visible) {
        const r = host.getBoundingClientRect();
        heroLeft = r.left; heroTop = r.top;
        if (e.clientY <= r.bottom && e.clientY >= Math.max(0, r.top)) {
          want.set(((e.clientX - r.left) / W * 2 - 1) * aspect, -((e.clientY - r.top) / H * 2 - 1), 0);
        }
      }
      return;
    }
    if (e.pointerType !== 'mouse') return;
    hasPointer = true;
    lastX = e.clientX;
    lastY = e.clientY;
    syncPointer(e.clientX, e.clientY, e.target);
  }, { passive: true });

  window.addEventListener('scroll', () => {
    scrollK = Math.min(1, window.scrollY / (H || 1));
    const r = host.getBoundingClientRect();
    heroLeft = r.left; heroTop = r.top;
    if (cursorEl && hasPointer && lastX >= 0) syncPointer(lastX, lastY, null);
  }, { passive: true });

  function releaseTrigger() {
    trigDown = false;
    if (cursorEl) cursorEl.classList.remove('is-pressed');
  }

  window.addEventListener('pointerdown', (e) => {
    if (opts.center) return;
    if (!useFixedCtrl && !visible) return;
    const r = host.getBoundingClientRect();
    heroLeft = r.left; heroTop = r.top;
    if (!useFixedCtrl && (e.clientY > r.bottom || e.clientY < Math.max(0, r.top))) return;
    if (window.innerWidth <= 900) {
      if (e.pointerType === 'touch' && visible) {
        want.set(((e.clientX - r.left) / W * 2 - 1) * aspect, -((e.clientY - r.top) / H * 2 - 1), 0);
        touchTargetUntil = clock.getElapsedTime() + 2.2;
      }
      return;
    }
    if (e.pointerType === 'touch') {
      want.set(((e.clientX - r.left) / W * 2 - 1) * aspect, -((e.clientY - r.top) / H * 2 - 1), 0);
      touchTargetUntil = clock.getElapsedTime() + 2.6;
      trigDown = true;
      trigPulseUntil = clock.getElapsedTime() + 0.16;
      if (tapEl) {
        tapEl.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
        tapEl.classList.remove('is-firing');
        void tapEl.offsetWidth;
        tapEl.classList.add('is-firing');
      }
      return;
    }
    if (e.button !== 0) return;
    trigDown = true;
    trigPulseUntil = clock.getElapsedTime() + 0.14;
    if (cursorEl) {
      cursorEl.classList.add('is-pressed');
      if (pulseEl) {
        pulseEl.classList.remove('is-firing');
        void pulseEl.offsetWidth;
        pulseEl.classList.add('is-firing');
      }
    }
  }, { passive: true });

  window.addEventListener('pointerup', releaseTrigger, { passive: true });
  window.addEventListener('pointercancel', releaseTrigger, { passive: true });
  document.addEventListener('pointerleave', () => { setCursorActive(false); releaseTrigger(); });
  window.addEventListener('blur', () => { setCursorActive(false); releaseTrigger(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { setCursorActive(false); releaseTrigger(); } });
  const onFs = () => { if (document.fullscreenElement || document.webkitFullscreenElement) { setCursorActive(false); releaseTrigger(); } };
  document.addEventListener('fullscreenchange', onFs);
  document.addEventListener('webkitfullscreenchange', onFs);

  new IntersectionObserver((es) => {
    visible = es[0].isIntersecting;
    if (!useFixedCtrl) {
      if (laserSvg) laserSvg.classList.toggle('is-on', visible && !opts.center && W > 900);
      if (!visible) { setCursorActive(false); releaseTrigger(); }
    }
  }).observe(host);
  const up = new THREE.Vector3(0, 1, 0), tip = new THREE.Vector3(), dir = new THREE.Vector3(), mid = new THREE.Vector3(), projTip = new THREE.Vector3();
  holder.position.copy(anchor);
  const goalPos = new THREE.Vector3();

  renderer.setAnimationLoop(() => {
    const t = clock.getElapsedTime();
    const menuOpen = !!(navEl && navEl.classList.contains('is-open'));
    const lbOpen = !!document.querySelector('.lightbox.is-open');
    const desktopNow = window.innerWidth > 900;
    const fixedOn = useFixedCtrl && desktopNow && !menuOpen && !lbOpen;
    if (ctrlCanvas) ctrlCanvas.classList.toggle('is-on', fixedOn);
    if (lbOpen) {
      if (laserSvg) laserSvg.classList.toggle('is-on', false);
      if (cursorEl && cursorActive) cursorEl.classList.toggle('is-on', true);
      if (!visible) return;
    }
    if (!visible && !fixedOn) return;

    const trigGoal = (trigDown || t < trigPulseUntil) ? 1 : 0;
    trigPull += (trigGoal - trigPull) * (trigGoal ? 0.45 : 0.22);

    if (fixedOn && ctrlRenderer && ctrlHolder) {
      // Smoothscroll progress: 0 at top of hero -> 1 tucked into grounded bottom-right first-person hand
      const rawT = THREE.MathUtils.clamp(window.scrollY / Math.max(ctrlH * 0.62, 1), 0, 1);
      const easedT = rawT * rawT * (3 - 2 * rawT);
      ctrlDockT += (easedT - ctrlDockT) * 0.14;

      if (!hasPointer) {
        ctrlWant.set(
          ctrlAnchorHero.x * (1 - ctrlDockT) + (0.28 + Math.sin(t * 0.6) * 0.14) * (1 - ctrlDockT) + (-0.15 + Math.sin(t * 0.5) * 0.12) * ctrlDockT,
          ctrlAnchorHero.y * (1 - ctrlDockT) + Math.sin(t * 0.8) * 0.12 + 0.1 * ctrlDockT,
          0
        );
      }
      ctrlTarget.lerp(ctrlWant, 0.16);

      if (ctrlTrigVal && ctrlTrigMin && ctrlTrigMax) {
        ctrlTrigVal.quaternion.slerpQuaternions(ctrlTrigMin.quaternion, ctrlTrigMax.quaternion, trigPull);
        ctrlTrigVal.position.lerpVectors(ctrlTrigMin.position, ctrlTrigMax.position, trigPull);
      }
      ctrlGrip.rotation.x = -trigPull * 0.024;
      ctrlGrip.position.z = -trigPull * 0.0016;

      // Gentle arc during glide from hero showcase to bottom-right hand
      const arcY = Math.sin(ctrlDockT * Math.PI) * -0.08;
      goalPos.lerpVectors(ctrlAnchorHero, ctrlAnchorHand, ctrlDockT);
      goalPos.y += arcY + Math.sin(t * 1.35) * 0.012;
      ctrlPos.lerp(goalPos, 0.18);
      ctrlCurScale += ((ctrlHeroScale + (ctrlHandScale - ctrlHeroScale) * ctrlDockT) - ctrlCurScale) * 0.18;

      ctrlHolder.position.copy(ctrlPos);
      ctrlHolder.scale.setScalar(ctrlCurScale);
      ctrlHolder.lookAt(ctrlTarget);
      ctrlHolder.updateMatrixWorld(true);
      ctrlRenderer.render(ctrlScene, ctrlCam);

      const x2 = ((ctrlTarget.x / ctrlAspect) * 0.5 + 0.5) * ctrlW;
      const y2 = (-ctrlTarget.y * 0.5 + 0.5) * ctrlH;
      if (cursorEl && cursorActive) {
        cursorEl.classList.toggle('is-on', !menuOpen);
      }
      if (laserSvg) {
        const showLaserNow = (cursorActive || (visible && !hasPointer)) && !menuOpen && desktopNow;
        laserSvg.classList.toggle('is-on', showLaserNow);
        if (showLaserNow) {
          ctrlTip.set(0, 0, size * 0.42).applyMatrix4(ctrlHolder.matrixWorld);
          ctrlProj.copy(ctrlTip).project(ctrlCam);
          const x1 = (ctrlProj.x * 0.5 + 0.5) * ctrlW;
          const y1 = (-ctrlProj.y * 0.5 + 0.5) * ctrlH;
          laserGrad.setAttribute('x1', x1); laserGrad.setAttribute('y1', y1);
          laserGrad.setAttribute('x2', x2); laserGrad.setAttribute('y2', y2);
          laserGlow.setAttribute('x1', x1); laserGlow.setAttribute('y1', y1);
          laserGlow.setAttribute('x2', x2); laserGlow.setAttribute('y2', y2);
          laserCore.setAttribute('x1', x1); laserCore.setAttribute('y1', y1);
          laserCore.setAttribute('x2', x2); laserCore.setAttribute('y2', y2);
          const baseCore = 2.2 - ctrlDockT * 0.4;
          const baseGlow = 6.0 - ctrlDockT * 1.2;
          const baseOp = 0.30 - ctrlDockT * 0.08;
          laserCore.style.strokeWidth = (baseCore + trigPull * 1.4).toFixed(2);
          laserGlow.style.strokeWidth = (baseGlow + trigPull * 4.5).toFixed(2);
          laserGlow.style.opacity = (baseOp + trigPull * 0.34).toFixed(2);
        }
      }
      if (!visible) return;
    }

    if (W <= 900) {
      if (t >= touchTargetUntil) {
        want.set(hsAnchor.x + Math.sin(t * 0.55) * 0.28, hsAnchor.y + Math.cos(t * 0.7) * 0.14, 0);
      }
    } else if (!hasPointer && t >= touchTargetUntil) {
      want.set(hsAnchor.x + hsFit * (0.25 + Math.sin(t * 0.6) * 0.12), hsAnchor.y + hsFit * Math.sin(t * 0.8) * 0.12, 0);
    }
    target.lerp(want, 0.12);

    if (!fixedOn) {
      if (trigVal && trigMin && trigMax) {
        trigVal.quaternion.slerpQuaternions(trigMin.quaternion, trigMax.quaternion, trigPull);
        trigVal.position.lerpVectors(trigMin.position, trigMax.position, trigPull);
      }
      grip.rotation.x = -trigPull * 0.024;
      grip.position.z = -trigPull * 0.0016;
      holder.position.set(anchor.x, anchor.y + Math.sin(t * 1.3) * 0.012, anchor.z);
      holder.lookAt(target);
      holder.updateMatrixWorld(true);
    }
    if (headset) { // tilted, floating, glancing toward the laser, turning as the page scrolls
      const bob = Math.sin(t * 0.9) * 0.02;
      headset.scale.setScalar(hsFit / hsSize);
      headset.position.set(hsAnchor.x, hsAnchor.y + bob, hsAnchor.z);
      const dx = target.x - hsAnchor.x, dy = target.y - hsAnchor.y;
      headset.rotation.y += ((HS_YAW + THREE.MathUtils.clamp(dx * 0.35, -0.6, 0.6) + scrollK * 1.4) - headset.rotation.y) * 0.06;
      headset.rotation.x += ((-THREE.MathUtils.clamp(dy * 0.25, -0.3, 0.3) + scrollK * 0.3) - headset.rotation.x) * 0.06;
      headset.rotation.z = -0.16 + Math.sin(t * 0.7) * 0.03;
      glow.position.set(hsAnchor.x - hsFit * 0.08, hsAnchor.y + bob * 0.5, -0.3);
      glow.scale.setScalar(hsFit * 2.1);
      glow.material.uniforms.uT.value = t;
      if (hsHud) {
        hsHud.position.set(hsAnchor.x, hsAnchor.y + bob, hsAnchor.z);
        hsHud.scale.setScalar(hsFit);
        for (let i = 0; i < hudMats.length; i++) {
          hudMats[i].uniforms.uCenterZ.value = hsAnchor.z;
          hudMats[i].uniforms.uRad.value = hsFit * 0.62;
        }
        ringA.rotation.set(0.68 + Math.sin(t * 0.45) * 0.14, t * 0.34, -0.24);
        ringB.rotation.set(-0.62 + Math.cos(t * 0.38) * 0.14, -t * 0.28 + 1.15, 0.38);
        ringC.rotation.set(0.36, t * 0.16 + 0.6, -0.22);
        orbA.rotation.z = t * 0.85;
        orbB.rotation.z = -t * 0.68;
      }
    }
    const showMobCtrls = !opts.center && W <= 900;
    holder.visible = !fixedOn && !opts.center && W > 900;
    mobR.visible = showMobCtrls;
    if (mobL) mobL.visible = showMobCtrls;
    if (showMobCtrls) {
      if (mobL) {
        mobL.position.set(mobLAnchor.x, mobLAnchor.y + Math.sin(t * 1.15 + 0.5) * 0.016, mobLAnchor.z);
        mobL.rotation.set(1.10 + Math.sin(t * 0.7) * 0.05, 0.38 + Math.cos(t * 0.55) * 0.08 + scrollK * 0.4, -0.32 + Math.sin(t * 0.65) * 0.04);
      }
      mobR.position.set(mobRAnchor.x, mobRAnchor.y + Math.sin(t * 1.15 + 2.3) * 0.016, mobRAnchor.z);
      mobR.rotation.set(1.08 + Math.cos(t * 0.7) * 0.05, -0.38 - Math.cos(t * 0.55) * 0.08 - scrollK * 0.4, 0.30 - Math.sin(t * 0.65) * 0.04);
    }
    if (!fixedOn && cursorEl) {
      if (W <= 900) setCursorActive(false);
    }
    if (!fixedOn && laserSvg) {
      laserSvg.classList.toggle('is-on', false);
    }
    dot.visible = false;
    renderer.render(scene, camera);
  });
}

/* Standalone grounded bottom-right first-person VR controller for subpages (projects/*.html) on desktop PC */
export async function mountVRDock(modelUrl) {
  if (!window.matchMedia || !window.matchMedia('(pointer: fine)').matches) return;
  if (window.innerWidth <= 900) return;
  const ctrlCanvas = document.createElement('canvas');
  ctrlCanvas.className = 'vr-ctrl is-on';
  ctrlCanvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ctrlCanvas);

  const renderer = new THREE.WebGLRenderer({ canvas: ctrlCanvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffe0c8, 2.5); key.position.set(1, 1.5, 2); scene.add(key);
  const rim = new THREE.DirectionalLight(0x6fd6e6, 2.8); rim.position.set(-1.5, 0.5, -1.5); scene.add(rim);

  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  const camZ = 1 / Math.tan(THREE.MathUtils.degToRad(15));
  cam.position.set(0, 0, camZ);

  const gltf = await new GLTFLoader().loadAsync(modelUrl);
  const model = gltf.scene;
  const trigVal = model.getObjectByName('xr_standard_trigger_pressed_value');
  const trigMin = model.getObjectByName('xr_standard_trigger_pressed_min');
  const trigMax = model.getObjectByName('xr_standard_trigger_pressed_max');
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3()).length();
  model.position.sub(box.getCenter(new THREE.Vector3()));

  const holder = new THREE.Group();
  const grip = new THREE.Group();
  grip.rotation.y = Math.PI;
  grip.add(model);
  holder.add(grip);
  scene.add(holder);

  let W = window.innerWidth, H = window.innerHeight, aspect = W / Math.max(H, 1);
  const handPos = new THREE.Vector3();
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    const ok = W > 900;
    ctrlCanvas.classList.toggle('is-on', ok);
    if (!ok || !W || !H) { setOn(false); return; }
    aspect = W / H;
    renderer.setSize(W, H, false);
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    const handX = ((W - Math.min(82, W * 0.062)) / W * 2 - 1) * aspect;
    const handY = -((H - Math.min(26, H * 0.038)) / H * 2 - 1);
    handPos.set(handX, handY, 0.42);
    holder.scale.setScalar(Math.min(0.86, Math.max(0.66, (H / 760) * 0.76)) / size);
  }

  const ns = 'http://www.w3.org/2000/svg';
  const laserSvg = document.createElementNS(ns, 'svg');
  laserSvg.setAttribute('class', 'vr-laser');
  laserSvg.setAttribute('aria-hidden', 'true');
  laserSvg.innerHTML =
    '<defs><linearGradient id="vr-laser-grad" gradientUnits="userSpaceOnUse">' +
    '<stop offset="0%" stop-color="#ff5a36" stop-opacity="0"/>' +
    '<stop offset="16%" stop-color="#ff5a36" stop-opacity=".45"/>' +
    '<stop offset="100%" stop-color="#ff7a52" stop-opacity="1"/>' +
    '</linearGradient></defs>' +
    '<line class="vr-laser__glow"/><line class="vr-laser__core"/>';
  document.body.appendChild(laserSvg);
  const laserGlow = laserSvg.querySelector('.vr-laser__glow');
  const laserCore = laserSvg.querySelector('.vr-laser__core');
  const laserGrad = laserSvg.querySelector('#vr-laser-grad');

  const cursorEl = document.createElement('div');
  cursorEl.className = 'vr-cursor';
  cursorEl.setAttribute('aria-hidden', 'true');
  cursorEl.innerHTML = '<span class="vr-cursor__pulse"></span><span class="vr-cursor__ring"></span><span class="vr-cursor__dot"></span>';
  document.body.appendChild(cursorEl);
  const pulseEl = cursorEl.querySelector('.vr-cursor__pulse');

  const navEl = document.getElementById('nav');
  const clock = new THREE.Clock();
  const target = new THREE.Vector3(-0.2, 0.15, 0), want = new THREE.Vector3(-0.2, 0.15, 0);
  const tip = new THREE.Vector3(), proj = new THREE.Vector3();
  let active = false, trigDown = false, trigPull = 0, trigPulseUntil = 0;

  function setOn(on) {
    if (active === on) return;
    active = on;
    document.documentElement.classList.toggle('vr-cursor-on', on);
    cursorEl.classList.toggle('is-on', on);
    laserSvg.classList.toggle('is-on', on);
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || W <= 900) return;
    if (document.fullscreenElement || document.webkitFullscreenElement || e.clientX >= document.documentElement.clientWidth) { setOn(false); return; }
    setOn(true);
    cursorEl.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
    const el = e.target || document.elementFromPoint(e.clientX, e.clientY);
    cursorEl.classList.toggle('is-hover', !!(el && el.closest && el.closest('a,button,[role="button"]')));
    want.set((e.clientX / W * 2 - 1) * aspect, -(e.clientY / H * 2 - 1), 0);
  }, { passive: true });
  window.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || W <= 900) return;
    trigDown = true; trigPulseUntil = clock.getElapsedTime() + 0.14;
    cursorEl.classList.add('is-pressed');
    pulseEl.classList.remove('is-firing'); void pulseEl.offsetWidth; pulseEl.classList.add('is-firing');
  }, { passive: true });
  const rel = () => { trigDown = false; cursorEl.classList.remove('is-pressed'); };
  window.addEventListener('pointerup', rel, { passive: true });
  window.addEventListener('pointercancel', rel, { passive: true });
  document.addEventListener('pointerleave', () => { setOn(false); rel(); });
  window.addEventListener('blur', () => { setOn(false); rel(); });
  const onFsDock = () => { if (document.fullscreenElement || document.webkitFullscreenElement) { setOn(false); rel(); } };
  document.addEventListener('fullscreenchange', onFsDock);
  document.addEventListener('webkitfullscreenchange', onFsDock);

  renderer.setAnimationLoop(() => {
    if (W <= 900) return;
    const t = clock.getElapsedTime();
    const menuOpen = !!(navEl && navEl.classList.contains('is-open'));
    const lbOpen = !!document.querySelector('.lightbox.is-open');
    ctrlCanvas.classList.toggle('is-on', !lbOpen && !menuOpen);
    laserSvg.classList.toggle('is-on', active && !lbOpen && !menuOpen);
    if (lbOpen) return;
    target.lerp(want, 0.16);
    const trigGoal = (trigDown || t < trigPulseUntil) ? 1 : 0;
    trigPull += (trigGoal - trigPull) * (trigGoal ? 0.45 : 0.22);
    if (trigVal && trigMin && trigMax) {
      trigVal.quaternion.slerpQuaternions(trigMin.quaternion, trigMax.quaternion, trigPull);
      trigVal.position.lerpVectors(trigMin.position, trigMax.position, trigPull);
    }
    grip.rotation.x = -trigPull * 0.024;
    grip.position.z = -trigPull * 0.0016;
    holder.position.set(handPos.x, handPos.y + Math.sin(t * 1.35) * 0.012, handPos.z);
    holder.lookAt(target);
    holder.updateMatrixWorld(true);
    renderer.render(scene, cam);
    if (active && !menuOpen) {
      const x2 = ((target.x / aspect) * 0.5 + 0.5) * W;
      const y2 = (-target.y * 0.5 + 0.5) * H;
      tip.set(0, 0, size * 0.42).applyMatrix4(holder.matrixWorld);
      proj.copy(tip).project(cam);
      const x1 = (proj.x * 0.5 + 0.5) * W;
      const y1 = (-proj.y * 0.5 + 0.5) * H;
      laserGrad.setAttribute('x1', x1); laserGrad.setAttribute('y1', y1);
      laserGrad.setAttribute('x2', x2); laserGrad.setAttribute('y2', y2);
      laserGlow.setAttribute('x1', x1); laserGlow.setAttribute('y1', y1);
      laserGlow.setAttribute('x2', x2); laserGlow.setAttribute('y2', y2);
      laserCore.setAttribute('x1', x1); laserCore.setAttribute('y1', y1);
      laserCore.setAttribute('x2', x2); laserCore.setAttribute('y2', y2);
      laserCore.style.strokeWidth = (1.8 + trigPull * 1.4).toFixed(2);
      laserGlow.style.strokeWidth = (4.8 + trigPull * 4.5).toFixed(2);
      laserGlow.style.opacity = (0.22 + trigPull * 0.34).toFixed(2);
    }
  });
}

/* 3D Quest 3 VR immersion loader using the clean Blender-prepared strap-free quest3-visor.glb.
   Renders a live 3D VR horizon grid + depth tunnel + true optical Fresnel glass inside the real lenses. */
export async function playHeadsetTransition(canvas, visorUrl, onDone, opts = {}) {
  const onPhase = typeof opts === 'function' ? opts : opts.onPhase;
  const onProgress = typeof opts === 'object' && opts ? opts.onProgress : null;
  const duration = (typeof opts === 'object' && opts && opts.duration) ? opts.duration : 2450;

  const W = window.innerWidth, H = window.innerHeight;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setSize(W, H, false);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.65;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffe6d4, 2.5); key.position.set(0.25, 1.0, 2.8); scene.add(key);
  const fill = new THREE.DirectionalLight(0xff6a45, 1.6); fill.position.set(-1.3, -0.4, 2.2); scene.add(fill);
  const rim = new THREE.DirectionalLight(0x7fd8e8, 2.0); rim.position.set(1.2, 0.7, 1.5); scene.add(rim);

  const aspect = W / Math.max(H, 1);
  const cam = new THREE.PerspectiveCamera(36, aspect, 0.01, 20);
  cam.position.set(0, 0, 2.25);

  let model, mSize;
  if (cachedVisorScene) {
    model = cachedVisorScene.clone(true);
    mSize = cachedVisorSize;
  } else {
    const g = await new GLTFLoader().loadAsync(visorUrl);
    model = g.scene;
    const b = new THREE.Box3().setFromObject(model);
    mSize = Math.max(...b.getSize(new THREE.Vector3()).toArray());
    cachedVisorScene = model.clone(true);
    cachedVisorSize = mSize;
  }

  // Live VR-world portal + optical glass Fresnel shader applied directly to the real Quest 3 lenses
  const lensUniforms = {
    uPower: { value: 0 },
    uPull: { value: 0 },
    uT: { value: 0 },
    uEmber: { value: new THREE.Color(0xff5a36) },
    uWarm: { value: new THREE.Color(0xffe8d2) },
    uCyan: { value: new THREE.Color(0x7fd8e8) }
  };
  const lensMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    uniforms: lensUniforms,
    vertexShader: `
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vLPos;
      void main(){
        vLPos = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uPower, uPull, uT;
      uniform vec3 uEmber, uWarm, uCyan;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vLPos;
      void main(){
        // Smooth radial coordinates inside each left/right Quest 3 lens cup (centered at x = +/-0.037, y = 0)
        float eyeX = vLPos.x >= 0.0 ? 0.037 : -0.037;
        vec2 lp = vec2((vLPos.x - eyeX) / 0.024, vLPos.y / 0.025);
        float r = length(lp);
        float a = atan(lp.y, lp.x);

        // Smooth analytical dome normal blended with mesh normal for zero-facet optical glass
        vec3 domeN = normalize(vec3(lp * 0.65, sqrt(max(0.05, 1.0 - dot(lp, lp) * 0.42))));
        vec3 V = normalize(vV);
        float ndv = clamp(abs(dot(domeN, vec3(0.0, 0.0, 1.0))), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.35);
        float tightRim = pow(1.0 - ndv, 4.6);

        // 1. Live 3D perspective VR floor grid + horizon waking up inside the lenses
        float speed = uT * (1.8 + uPull * 4.5);
        float horizon = smoothstep(0.28, 0.0, abs(lp.y + 0.04));
        float gy = max(0.06, -(lp.y + 0.02));
        vec2 gridUv = vec2(lp.x / gy * 1.15, (0.55 / gy) + speed);
        vec2 gCell = abs(fract(gridUv - 0.5) - 0.5) / max(fwidth(gridUv), vec2(0.015));
        float gridLine = (1.0 - min(min(gCell.x, gCell.y), 1.0)) * step(lp.y, -0.02) * smoothstep(0.02, 0.25, gy) * smoothstep(1.05, 0.25, r);

        // 2. Depth warp rings & radial light streaks pulling you into VR space
        float depthRing = smoothstep(0.07, 0.0, abs(fract(r * 2.2 - uT * (0.9 + uPull * 2.2)) - 0.5)) * smoothstep(0.15, 0.85, r) * (0.45 + 0.55 * uPull);
        float warpStreaks = pow(0.5 + 0.5 * sin(a * 18.0 + uT * 3.0), 5.0) * smoothstep(0.18, 0.92, r) * (0.25 + 0.85 * uPull);

        // 3. Subtle micro-OLED scanline texture & specular glass reflection
        float scan = 0.92 + 0.08 * sin(lp.y * 90.0 - uT * 10.0);
        vec3 L = normalize(vec3(sin(uT * 1.6) * 0.65, 0.55, 0.9));
        float spec = pow(clamp(dot(domeN, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0, 1.0), 38.0);

        // 4. Composite: dark obsidian glass -> live VR horizon & grid -> luminous pull-in bloom
        vec3 obsidian = vec3(0.016, 0.013, 0.016) + vec3(0.07, 0.09, 0.11) * fresnel;
        vec3 vrWorld = (uEmber * (horizon * 0.75 + gridLine * 1.15 + depthRing * 0.85 + warpStreaks * 0.95)
                      + uCyan * (gridLine * 0.45 + tightRim * 0.9 + horizon * 0.22)
                      + uWarm * (horizon * 0.45 + smoothstep(0.75, 0.0, r) * (0.18 + 1.85 * uPull))) * scan;
        vec3 fresnelRim = mix(uEmber, uCyan, tightRim * 0.5) * (fresnel * 1.65);

        vec3 col = obsidian + (vrWorld + fresnelRim) * uPower + vec3(0.32, 0.36, 0.4) * spec * (0.3 + 0.7 * uPower);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  model.traverse((obj) => {
    if (obj.isMesh && (obj.name.indexOf('Lens_') === 0 || (obj.material && obj.material.name === 'LensGlass'))) {
      obj.material = lensMat;
    }
  });

  const rig = new THREE.Group();
  rig.add(model);
  // Fit visor cleanly to the actual frustum width at hover distance (z = 1.0, d = 1.25) so mobile portrait never crops the lenses
  const hoverVisH = 2 * (2.25 - 1.0) * Math.tan(THREE.MathUtils.degToRad(18));
  const hoverVisW = hoverVisH * aspect;
  const fitWidth = Math.min(1.42, hoverVisW * 0.92);
  const baseScale = fitWidth / mSize;
  rig.scale.setScalar(baseScale);
  rig.rotation.set(0.14, Math.PI, 0);
  rig.position.set(0, 0.16, 0.35);
  scene.add(rig);

  const startTime = performance.now();
  let rafId = 0, lastStage = -1;

  function step(now) {
    const elapsed = (now - startTime) * 0.001;
    const p = Math.min(1, (now - startTime) / duration);

    const lowerT = Math.min(1, p / 0.28);
    const lowerEase = 1 - Math.pow(1 - lowerT, 3);
    const powerT = THREE.MathUtils.clamp((p - 0.12) / 0.58, 0, 1);
    const powerEase = powerT * powerT * (3 - 2 * powerT);
    const pullT = THREE.MathUtils.clamp((p - 0.68) / 0.32, 0, 1);
    const pullEase = pullT * pullT * (3 - 2 * pullT);

    rig.position.y = 0.16 * (1 - lowerEase) + Math.sin(elapsed * 2.4) * 0.006 * (1 - pullEase);
    rig.position.z = 0.35 + lowerEase * 0.65 + pullEase * 1.24;
    rig.scale.setScalar(baseScale * (1 + pullEase * (aspect < 1 ? 1.8 : 0.25)));
    rig.rotation.x = 0.14 * (1 - lowerEase);
    rig.rotation.y = Math.PI + Math.sin(elapsed * 1.3) * 0.028 * (1 - pullEase);

    cam.fov = 36 + pullEase * 36;
    cam.updateProjectionMatrix();

    key.position.x = Math.sin(elapsed * 1.5) * 0.9;
    fill.intensity = 1.6 + powerEase * 1.8;
    lensUniforms.uPower.value = powerEase;
    lensUniforms.uPull.value = pullEase;
    lensUniforms.uT.value = elapsed;

    if (onProgress) onProgress(p);
    const stage = p < 0.28 ? 0 : (p < 0.70 ? 1 : 2);
    if (stage !== lastStage) {
      lastStage = stage;
      if (onPhase) onPhase(stage);
    }

    renderer.render(scene, cam);
    if (p < 1) {
      rafId = requestAnimationFrame(step);
    } else {
      cancelAnimationFrame(rafId);
      if (onDone) onDone();
    }
  }
  rafId = requestAnimationFrame(step);
}
