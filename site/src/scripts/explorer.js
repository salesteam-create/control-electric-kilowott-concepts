// Real-time building systems explorer.
// Procedurally modelled building; scroll steps through service layers.
import * as THREE from 'three';

const C = {
  bg: 0x0f1419,
  shell: 0x2c3843,
  edge: 0xe9e4d9,
  signal: 0x5fe0d6,
  chw: 0x4f8fd6,
  hhw: 0xd86a4a,
  steel: 0x9aa4ad,
  amber: 0xf2a541,
};

const FLOORS = 6;
const FH = 3.2; // floor height
const BW = 22; // building width (x)
const BD = 13; // building depth (z)

export function createExplorer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setClearColor(C.bg, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(C.bg, 70, 160);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400);
  const target = new THREE.Vector3(0, FLOORS * FH * 0.48, 0);

  scene.add(new THREE.HemisphereLight(0xdfeaf5, 0x1a222a, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(18, 30, 22);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x5fe0d6, 1.1);
  rim.position.set(-20, 10, -18);
  scene.add(rim);

  // ---------------------------------------------------------------- helpers
  const groups = { shell: new THREE.Group(), hvac: new THREE.Group(), power: new THREE.Group(), controls: new THREE.Group(), metering: new THREE.Group() };
  Object.values(groups).forEach((g) => scene.add(g));
  const mats = { shell: [], hvac: [], power: [], controls: [], metering: [] };

  function solid(group, color, opts = {}) {
    const m = new THREE.MeshStandardMaterial({
      color, roughness: opts.rough ?? 0.55, metalness: opts.metal ?? 0.35,
      emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.ei ?? 1,
      transparent: true, opacity: 1, depthWrite: true,
    });
    m.userData.base = { opacity: opts.opacity ?? 1, ei: opts.ei ?? 1 };
    mats[group].push(m);
    return m;
  }
  function lineMat(group, color, opacity = 0.5) {
    const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
    m.userData.base = { opacity };
    mats[group].push(m);
    return m;
  }
  function box(group, w, h, d, x, y, z, color, opts = {}) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, solid(group, color, opts));
    mesh.position.set(x, y, z);
    groups[group].add(mesh);
    if (opts.edges !== false) {
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), lineMat(group, opts.edgeColor ?? C.edge, opts.edgeOpacity ?? 0.22));
      e.position.copy(mesh.position);
      groups[group].add(e);
    }
    return mesh;
  }
  function cyl(group, r, h, x, y, z, color, opts = {}) {
    const geo = new THREE.CylinderGeometry(r, r, h, opts.seg ?? 20);
    const mesh = new THREE.Mesh(geo, solid(group, color, opts));
    mesh.position.set(x, y, z);
    if (opts.rot) mesh.rotation.set(...opts.rot);
    groups[group].add(mesh);
    return mesh;
  }
  function tube(group, points, r, color, opts = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.02);
    const geo = new THREE.TubeGeometry(curve, Math.max(24, points.length * 16), r, 8, false);
    const mesh = new THREE.Mesh(geo, solid(group, color, opts));
    groups[group].add(mesh);
    return curve;
  }
  const fy = (i) => i * FH; // floor level

  // ---------------------------------------------------------------- shell
  for (let i = 0; i <= FLOORS; i++) {
    box('shell', BW, 0.25, BD, 0, fy(i), 0, C.shell, { opacity: 0.92, edgeOpacity: 0.55, rough: 0.8, metal: 0.1 });
  }
  // columns
  const colMat = lineMat('shell', C.edge, 0.3);
  const colGeo = new THREE.BufferGeometry();
  const cpts = [];
  for (let x = -BW / 2; x <= BW / 2 + 0.01; x += BW / 6) for (const z of [-BD / 2, BD / 2]) cpts.push(x, 0, z, x, FLOORS * FH, z);
  colGeo.setAttribute('position', new THREE.Float32BufferAttribute(cpts, 3));
  groups.shell.add(new THREE.LineSegments(colGeo, colMat));
  // core
  box('shell', 3.2, FLOORS * FH, 3.2, -1.2, (FLOORS * FH) / 2, 0, 0x34414c, { opacity: 0.6, edgeOpacity: 0.3 });
  // ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x0c1015, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.14;
  scene.add(ground);
  const grid = new THREE.GridHelper(120, 60, 0x1e272f, 0x161d24);
  grid.position.y = -0.12;
  scene.add(grid);

  // ---------------------------------------------------------------- HVAC
  const roof = fy(FLOORS) + 0.12;
  // chillers
  for (const x of [-7, -3.2]) {
    box('hvac', 3.2, 1.6, 2.4, x, roof + 0.8, -3.2, C.steel, { metal: 0.6, rough: 0.35 });
    for (const dx of [-0.8, 0.8]) cyl('hvac', 0.62, 0.12, x + dx, roof + 1.66, -3.2, 0x2a333b, { metal: 0.4 });
  }
  // cooling tower
  cyl('hvac', 1.4, 2.4, 6.5, roof + 1.2, -3, 0xb7bec4, { seg: 28, metal: 0.4 });
  // AHU on level 3 plant room and rooftop AHU
  const ahuA = box('hvac', 4.6, 1.5, 2.2, 6.2, fy(3) + 0.9, 3.4, 0xa9b2ba, { metal: 0.55 });
  box('hvac', 4.6, 1.5, 2.2, 2.2, roof + 0.75, 3.2, 0xa9b2ba, { metal: 0.55 });
  // supply ducts per floor
  for (let i = 0; i < FLOORS; i++) {
    const y = fy(i) + FH - 0.55;
    box('hvac', BW - 3, 0.5, 0.9, 0.5, y, 2.2, 0xc7cdd2, { metal: 0.7, rough: 0.3, edgeOpacity: 0.12 });
    for (let x = -7.5; x <= 8.5; x += 4) box('hvac', 0.6, 0.4, 3.2, x, y, 0.1, 0xc7cdd2, { metal: 0.7, rough: 0.3, edges: false });
  }
  // vertical supply riser
  box('hvac', 1.1, FLOORS * FH, 1.1, 2.6, (FLOORS * FH) / 2 + 0.2, 2.2, 0xc7cdd2, { metal: 0.7, rough: 0.3 });
  // hydronic risers
  tube('hvac', [[-6.2, roof + 0.2, -3.2], [-6.2, roof - 0.6, -4.8], [-4.4, roof - 0.6, -4.8], [-4.4, 0.4, -4.8]], 0.16, C.chw, { emissive: C.chw, ei: 0.25 });
  tube('hvac', [[6.5, roof + 0.2, -3], [6.5, roof - 0.6, -5], [-3.8, roof - 0.6, -5], [-3.8, 0.4, -5]], 0.16, C.hhw, { emissive: C.hhw, ei: 0.25 });

  // ---------------------------------------------------------------- POWER
  const sbX = 6.5, sbZ = -3.6;
  for (let k = 0; k < 4; k++) box('power', 0.9, 2.1, 0.8, sbX + k * 0.95 - 1.4, 1.2, sbZ, 0xd6d9dc, { metal: 0.3, rough: 0.5, edgeOpacity: 0.35 });
  // cable riser in core
  box('power', 0.4, FLOORS * FH, 0.4, 0.6, (FLOORS * FH) / 2, -1.4, 0xf2a541, { emissive: 0xf2a541, ei: 0.25, edges: false });
  // feeder from MSSB to riser
  tube('power', [[sbX - 1.4, 2.3, sbZ], [sbX - 1.4, 2.9, sbZ], [0.6, 2.9, sbZ + 1.4], [0.6, 2.9, -1.4]], 0.09, 0xf2a541, { emissive: 0xf2a541, ei: 0.4 });
  // distribution boards per floor + feed to rooftop plant
  for (let i = 1; i < FLOORS; i++) box('power', 0.7, 1.2, 0.35, 1.3, fy(i) + 0.9, -1.4, 0xd6d9dc, { metal: 0.3, edgeOpacity: 0.3 });
  tube('power', [[0.6, roof - 0.3, -1.4], [0.6, roof + 0.4, -1.4], [-5, roof + 0.4, -2], [-5, roof + 0.9, -3.2]], 0.08, 0xf2a541, { emissive: 0xf2a541, ei: 0.4 });

  // ---------------------------------------------------------------- CONTROLS
  const controlRoom = new THREE.Vector3(-6.5, 1.0, 3.6);
  box('controls', 2.6, 0.9, 1.0, controlRoom.x, 0.6, controlRoom.z, 0x1a2229, { edgeColor: C.signal, edgeOpacity: 0.7 });
  box('controls', 2.4, 1.0, 0.06, controlRoom.x, 1.6, controlRoom.z - 0.4, 0x0f1419, { emissive: C.signal, ei: 0.55, edgeColor: C.signal, edgeOpacity: 0.8 });
  const dataCurves = [];
  const ctrlPos = [];
  for (let i = 0; i < FLOORS; i++) {
    const y = fy(i) + 1.0;
    for (const x of [-7, 4.5]) {
      box('controls', 0.6, 0.8, 0.3, x, y, -BD / 2 + 0.9, 0xc9ced2, { metal: 0.2, edgeColor: C.signal, edgeOpacity: 0.6 });
      ctrlPos.push(new THREE.Vector3(x, y, -BD / 2 + 0.9));
      // led
      cyl('controls', 0.05, 0.02, x + 0.18, y + 0.25, -BD / 2 + 1.06, C.signal, { emissive: C.signal, ei: 2, rot: [Math.PI / 2, 0, 0], seg: 8 });
    }
  }
  // network trunk: each controller -> riser near core -> down -> control room
  ctrlPos.forEach((p) => {
    const pts = [[p.x, p.y, p.z + 0.2], [p.x, p.y + 1.1, p.z + 0.2], [-2.8, p.y + 1.1, p.z + 0.2], [-2.8, p.y + 1.1, -1.8], [-2.8, 0.25, -1.8], [-2.8, 0.25, controlRoom.z - 1.2], [controlRoom.x, 0.25, controlRoom.z - 1.2]];
    dataCurves.push(tube('controls', pts, 0.035, C.signal, { emissive: C.signal, ei: 1.4, metal: 0, rough: 1 }));
  });
  // sensors (small spheres in zones)
  const sensGeo = new THREE.SphereGeometry(0.14, 12, 12);
  const sensMat = solid('controls', 0xffffff, { emissive: C.signal, ei: 1.2 });
  for (let i = 0; i < FLOORS; i++) for (let x = -8; x <= 8; x += 4) {
    const s = new THREE.Mesh(sensGeo, sensMat);
    s.position.set(x, fy(i) + 1.5, -1 + ((x / 4) % 2) * 1.5 + 3);
    groups.controls.add(s);
  }
  // pulses
  const pulseGeo = new THREE.SphereGeometry(0.13, 10, 10);
  const pulseMat = new THREE.MeshBasicMaterial({ color: C.signal, transparent: true, opacity: 1 });
  pulseMat.userData.base = { opacity: 1 };
  mats.controls.push(pulseMat);
  const pulses = dataCurves.map((curve, i) => {
    const m = new THREE.Mesh(pulseGeo, pulseMat);
    m.userData = { curve, t: (i * 0.137) % 1, speed: 0.12 + (i % 4) * 0.025 };
    groups.controls.add(m);
    return m;
  });

  // ---------------------------------------------------------------- METERING & ANALYTICS
  const meterGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 20);
  const meterMat = solid('metering', 0xe9e4d9, { emissive: 0xf2a541, ei: 0.0 });
  const meterPos = [];
  for (let i = 0; i < FLOORS; i++) {
    const m = new THREE.Mesh(meterGeo, meterMat);
    m.rotation.x = Math.PI / 2;
    m.position.set(1.3, fy(i) + 1.9, -1.2);
    groups.metering.add(m);
    meterPos.push(m.position.clone());
  }
  // analytics platform above building
  const sky = new THREE.Vector3(0, roof + 9, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.03, 8, 96), solid('metering', C.signal, { emissive: C.signal, ei: 1.6 }));
  ring.rotation.x = Math.PI / 2; ring.position.copy(sky);
  groups.metering.add(ring);
  const ring2 = ring.clone(); ring2.scale.setScalar(0.6); groups.metering.add(ring2);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), solid('metering', 0xffffff, { emissive: C.signal, ei: 1.8 }));
  core.position.copy(sky); groups.metering.add(core);
  const upCurves = meterPos.map((p) => tube('metering', [[p.x, p.y, p.z], [p.x + 0.4, roof + 2, p.z + 0.4], [sky.x, sky.y - 0.8, sky.z]], 0.025, C.signal, { emissive: C.signal, ei: 1.2, metal: 0 }));
  const upPulses = upCurves.map((curve, i) => {
    const m = new THREE.Mesh(pulseGeo, pulseMat);
    m.userData = { curve, t: i / upCurves.length, speed: 0.22 };
    groups.metering.add(m);
    return m;
  });
  // fault flag on AHU A
  const fault = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), new THREE.MeshBasicMaterial({ color: C.amber, transparent: true, opacity: 1 }));
  fault.material.userData.base = { opacity: 1 };
  mats.metering.push(fault.material);
  fault.position.set(ahuA.position.x, ahuA.position.y + 1.4, ahuA.position.z);
  groups.metering.add(fault);
  const faultRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.5, 40), new THREE.MeshBasicMaterial({ color: C.amber, transparent: true, side: THREE.DoubleSide }));
  faultRing.material.userData.base = { opacity: 1 };
  mats.metering.push(faultRing.material);
  faultRing.position.copy(fault.position);
  groups.metering.add(faultRing);

  // ---------------------------------------------------------------- layer state
  const order = ['overview', 'hvac', 'power', 'controls', 'metering'];
  const layerVis = { hvac: 1, power: 1, controls: 1, metering: 1, shell: 1 };
  const goal = { ...layerVis };
  function setLayer(name) {
    for (const k of Object.keys(goal)) {
      if (name === 'overview') goal[k] = k === 'metering' ? 0.0 : 1;
      else if (k === 'shell') goal[k] = 0.35;
      else goal[k] = k === name ? 1 : 0.07;
    }
    if (name === 'metering') goal.controls = 0.25;
  }
  setLayer('overview');
  function applyVis() {
    for (const k of Object.keys(layerVis)) {
      layerVis[k] += (goal[k] - layerVis[k]) * 0.08;
      const v = layerVis[k];
      mats[k].forEach((m) => {
        m.opacity = m.userData.base.opacity * v;
        m.depthWrite = v > 0.6;
        if (m.emissiveIntensity !== undefined && m.userData.base.ei !== undefined) m.emissiveIntensity = m.userData.base.ei * (0.2 + 0.8 * v);
      });
      groups[k].visible = v > 0.01;
    }
  }

  // ---------------------------------------------------------------- camera / resize / loop
  let progress = 0; // 0..1 scroll progress through section
  let smooth = 0;
  let pointer = { x: 0, y: 0 };
  let px = 0, py = 0;
  function resize() {
    const r = canvas.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.fov = camera.aspect < 0.9 ? 46 : 30;
    // shift the building into the right of frame on wide screens (text sits left)
    if (camera.aspect >= 0.9) camera.setViewOffset(r.width, r.height, -r.width * 0.17, 0, r.width, r.height);
    else camera.setViewOffset(r.width, r.height, 0, r.height * 0.06, r.width, r.height);
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = (e.clientX - r.left) / r.width - 0.5;
    pointer.y = (e.clientY - r.top) / r.height - 0.5;
  });

  const clock = new THREE.Clock();
  let running = false;
  let raf = 0;
  function frame() {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    smooth += (progress - smooth) * 0.07;
    px += (pointer.x - px) * 0.05;
    py += (pointer.y - py) * 0.05;

    const ang = THREE.MathUtils.degToRad(-38 + smooth * 96 + px * 10);
    const dist = (camera.aspect < 0.9 ? 86 : 64) - smooth * 4 + (goal.metering > 0.5 ? 8 : 0);
    const elev = 20 + Math.sin(smooth * Math.PI) * 6 - py * 6 + (goal.metering > 0.5 ? 6 : 0);
    camera.position.set(Math.sin(ang) * dist, elev + target.y * 0.6, Math.cos(ang) * dist);
    const tgtY = target.y + (goal.metering > 0.5 ? 4 : 0);
    camera.lookAt(0, tgtY, 0);

    pulses.forEach((p) => { p.userData.t = (p.userData.t + dt * p.userData.speed) % 1; p.position.copy(p.userData.curve.getPointAt(p.userData.t)); });
    upPulses.forEach((p) => { p.userData.t = (p.userData.t + dt * p.userData.speed) % 1; p.position.copy(p.userData.curve.getPointAt(p.userData.t)); });
    ring.rotation.z = t * 0.25; ring2.rotation.z = -t * 0.4; core.rotation.y = t * 0.8;
    const blink = 0.5 + 0.5 * Math.sin(t * 5);
    fault.scale.setScalar(0.85 + blink * 0.3);
    faultRing.scale.setScalar(1 + ((t * 0.8) % 1) * 1.6);
    faultRing.material.opacity = (1 - ((t * 0.8) % 1)) * layerVis.metering;
    faultRing.lookAt(camera.position);
    applyVis();
    renderer.render(scene, camera);
  }

  return {
    order,
    setProgress(p) { progress = p; },
    setLayer,
    start() { if (!running) { running = true; clock.getDelta(); frame(); } },
    stop() { running = false; cancelAnimationFrame(raf); },
    renderOnce() { applyVis(); renderer.render(scene, camera); },
  };
}
