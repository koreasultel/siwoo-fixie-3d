// =========================================================================
// SEOUL OVERDRIVE — Infinite Curving Riverside Highway, Bridges, Skyline
// 28 recycled chunks x 12m = 336m horizon. Zero per-frame GC spikes.
// =========================================================================

import { createRoadTexture, createBoostPadTexture, MOODS } from './materials.js';

export const ROAD_HALF_W = 6.6;
export const CHUNK_LEN = 12.0;
export const CHUNK_COUNT = 28;
export const LANE_CENTERS = [-3.9, -0.4, 3.6]; // Left car lane, mid lane, right Korean red bike lane!

export function getTrackCenter(s) {
  const x = 32.0 * Math.sin(s * 0.0068) + 11.5 * Math.sin(s * 0.0155 + 1.1);
  const y = 5.4 * Math.sin(s * 0.0092 + 0.35) + 2.4 * Math.cos(s * 0.0205) + 4.8;
  return { x, y, z: -s };
}

export function getTrackFrame(s) {
  const p0 = getTrackCenter(s - 0.6);
  const p1 = getTrackCenter(s);
  const p2 = getTrackCenter(s + 0.6);
  const tx = p2.x - p0.x, ty = p2.y - p0.y, tz = p2.z - p0.z;
  const tLen = Math.hypot(tx, ty, tz) || 1;
  const tangent = { x: tx / tLen, y: ty / tLen, z: tz / tLen };
  // Right vector = normalize(tangent x (0,1,0)) -> +X when facing -Z
  const rx = -tangent.z, rz = tangent.x;
  const rLen = Math.hypot(rx, rz) || 1;
  const right = { x: rx / rLen, y: 0, z: rz / rLen };
  const heading = Math.atan2(-tangent.x, -tangent.z); // rotation.y around +Y for mesh facing -Z
  const slope = Math.asin(Math.max(-0.6, Math.min(0.6, tangent.y)));
  // Compute curvature for gentle thrilling banking angle
  const ddx = (p2.x - 2 * p1.x + p0.x) / 0.36;
  const bank = Math.max(-0.085, Math.min(0.085, -ddx * 1.4));
  return { pos: p1, tangent, right, heading, slope, bank };
}

function makeCityWindowTex(THREE) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#000000'; x.fillRect(0, 0, 128, 256);
  for (let row = 8; row < 252; row += 14) {
    for (let col = 8; col < 120; col += 16) {
      if (Math.random() > 0.38) {
        const b = Math.floor(170 + Math.random() * 85);
        x.fillStyle = `rgb(${b},${b},${b})`;
        x.fillRect(col, row, 10, 7);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createInfiniteWorld(THREE, scene, isMobile) {
  const roadTex = createRoadTexture(THREE);
  const padTex = createBoostPadTexture(THREE);
  const winTex = makeCityWindowTex(THREE);

  // Shared mood-reactive materials (instant smooth palette swap!)
  const matRoad = new THREE.MeshStandardMaterial({
    map: roadTex,
    color: MOODS.sunset.roadBase,
    roughness: MOODS.sunset.roadSheen,
    metalness: MOODS.sunset.roadMetal,
  });
  // Brighten road slightly so textures pop cleanly
  matRoad.color.set('#555366');
  const matConcrete = new THREE.MeshStandardMaterial({ color: '#c4c9d4', roughness: 0.78, metalness: 0.08 });
  const matBridge   = new THREE.MeshStandardMaterial({ color: MOODS.sunset.bridgeColor, roughness: 0.38, metalness: 0.38 });
  const matCable    = new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.65 });
  const matLampBulb = new THREE.MeshBasicMaterial({ color: '#ffefc2', toneMapped: false });
  const matReflector = new THREE.MeshBasicMaterial({ color: '#facc15', toneMapped: false });
  const matCliff    = new THREE.MeshStandardMaterial({ color: MOODS.sunset.cliffColor, roughness: 0.90, metalness: 0.02, flatShading: true });
  const matGrass    = new THREE.MeshStandardMaterial({ color: MOODS.sunset.grassColor, roughness: 0.88, metalness: 0.02, flatShading: true });
  const matTrunk    = new THREE.MeshStandardMaterial({ color: '#453229', roughness: 0.92, flatShading: true });
  const matPineDark = new THREE.MeshStandardMaterial({ color: MOODS.sunset.pineDark, roughness: 0.84, flatShading: true });
  const matPineLit  = new THREE.MeshStandardMaterial({ color: MOODS.sunset.pineLit, roughness: 0.80, flatShading: true });
  const matSakura   = new THREE.MeshStandardMaterial({ color: MOODS.sunset.sakuraColor, roughness: 0.72, flatShading: true });
  const matCity     = new THREE.MeshStandardMaterial({
    color: MOODS.sunset.cityWall,
    emissive: MOODS.sunset.cityWindow,
    emissiveMap: winTex,
    emissiveIntensity: MOODS.sunset.cityWinEmissive,
    roughness: 0.38, metalness: 0.42,
  });
  const matSpire    = new THREE.MeshStandardMaterial({
    color: '#93c5fd', emissive: '#38bdf8', emissiveMap: winTex, emissiveIntensity: 0.75,
    roughness: 0.12, metalness: 0.88,
  });
  const matMtnNear  = new THREE.MeshBasicMaterial({ color: MOODS.sunset.mtnNear, fog: true });
  const matMtnFar   = new THREE.MeshBasicMaterial({ color: MOODS.sunset.mtnFar, fog: true });
  const matPad      = new THREE.MeshBasicMaterial({ map: padTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const matRamp     = new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#ea580c', emissiveIntensity: 0.25, roughness: 0.35, metalness: 0.20 });
  const matCone     = new THREE.MeshStandardMaterial({ color: '#ff5d1a', roughness: 0.45, metalness: 0.05 });
  const matWhite    = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55 });

  // Vehicle materials
  const matGlass    = new THREE.MeshStandardMaterial({ color: '#0d192b', roughness: 0.08, metalness: 0.92 });
  const matWheel    = new THREE.MeshStandardMaterial({ color: '#14161e', roughness: 0.85 });
  const matHL       = new THREE.MeshBasicMaterial({ color: '#fff6cf', toneMapped: false });
  const matTL       = new THREE.MeshBasicMaterial({ color: '#ff2b3a', toneMapped: false });
  const matBlueBar  = new THREE.MeshBasicMaterial({ color: '#2596ff', toneMapped: false });
  const matRedBar   = new THREE.MeshBasicMaterial({ color: '#ff2222', toneMapped: false });
  const carBodyMats = {
    taxi:   new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.26, metalness: 0.48 }),
    bus:    new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.30, metalness: 0.35 }),
    police: new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.24, metalness: 0.52 }),
    sedan:  new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.22, metalness: 0.72 }),
  };

  // ---- Distant Layered Korean Mountain Ranges (set cleanly BEHIND the skyline!) ----
  const mtnGrp = new THREE.Group();
  function buildMtnRing(radius, baseY, peakMin, peakMax, count, mat) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const h = peakMin + Math.random() * (peakMax - peakMin);
      const r = 56 + Math.random() * 48;
      const ridge = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
      ridge.scale.set(2.4, h / r, 0.90);
      ridge.position.set(Math.cos(a) * radius, baseY + h * 0.12, Math.sin(a) * radius);
      ridge.rotation.y = -a + Math.PI * 0.5 + (Math.random() - 0.5) * 0.35;
      mtnGrp.add(ridge);
    }
  }
  buildMtnRing(355, -14, 28, 58, 18, matMtnNear);
  buildMtnRing(425, -14, 46, 86, 16, matMtnFar);
  scene.add(mtnGrp);

  // ---- Iconic Seoul Skyline Grounded on a Riverside Island Bank (stands cleanly IN FRONT of mountains!) ----
  const skylineGrp = new THREE.Group();
  const islandBank = new THREE.Mesh(new THREE.BoxGeometry(155, 10, 420), matGrass);
  islandBank.position.set(145, -6.2, -95);
  const islandWall = new THREE.Mesh(new THREE.BoxGeometry(159, 4.5, 424), matConcrete);
  islandWall.position.set(145, -8.2, -95);
  skylineGrp.add(islandBank, islandWall);

  const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 10.2, 118, 16), matSpire);
  spireBase.position.set(122, 54, -155);
  const spireCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 3.3, 22, 12), matLampBulb);
  spireCrown.position.set(122, 122, -155);
  skylineGrp.add(spireBase, spireCrown);
  for (let i = 0; i < 18; i++) {
    const bw = 11 + Math.random() * 14;
    const bh = 20 + Math.random() * 52;
    const bd = 11 + Math.random() * 14;
    const bx = 86 + Math.random() * 102;
    const bz = -245 + i * 22 + (Math.random() - 0.5) * 10;
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), matCity);
    b.position.set(bx, bh * 0.5 - 2.0, bz);
    skylineGrp.add(b);
    if (bh > 32) {
      const top = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.68, 8 + Math.random() * 10, bd * 0.68), matCity);
      top.position.set(bx, bh + 1.5, bz);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.72, 0.7, bd * 0.72), matLampBulb);
      glow.position.set(bx, bh + 6.0, bz);
      skylineGrp.add(top, glow);
    }
  }
  scene.add(skylineGrp);

  // ---- Stylized Vehicle Builder ----
  function makeCarMesh(kind) {
    const g = new THREE.Group();
    const bodyMat = carBodyMats[kind] || carBodyMats.sedan;
    if (kind === 'bus') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.55, 8.8), bodyMat);
      box.position.y = 1.62; box.castShadow = true; box.receiveShadow = true;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.50, 0.34, 8.86), matWhite);
      stripe.position.y = 1.05;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.95, 7.6), matGlass);
      glass.position.set(0, 2.15, -0.2);
      const led = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.08), matReflector);
      led.position.set(0, 2.68, -4.42);
      g.add(box, stripe, glass, led);
      [-1.05, 1.05].forEach(wx => [-2.8, 2.8].forEach(wz => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.32, 12), matWheel);
        w.rotation.z = Math.PI / 2; w.position.set(wx, 0.46, wz); g.add(w);
      }));
      [-0.85, 0.85].forEach(lx => {
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.10), matTL); tl.position.set(lx, 0.85, 4.41);
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.10), matHL); hl.position.set(lx, 0.85, -4.41);
        g.add(tl, hl);
      });
    } else {
      const low = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.68, 4.38), bodyMat);
      low.position.y = 0.66; low.castShadow = true; low.receiveShadow = true;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.60, 2.24), bodyMat);
      cab.position.set(0, 1.24, 0.16); cab.castShadow = true;
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.44, 2.02), matGlass);
      win.position.set(0, 1.24, 0.16);
      g.add(low, cab, win);
      [-0.92, 0.92].forEach(wx => [-1.32, 1.32].forEach(wz => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.26, 12), matWheel);
        w.rotation.z = Math.PI / 2; w.position.set(wx, 0.35, wz); g.add(w);
      }));
      [-0.65, 0.65].forEach(lx => {
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.08), matTL); tl.position.set(lx, 0.72, 2.20);
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.08), matHL); hl.position.set(lx, 0.72, -2.20);
        g.add(tl, hl);
      });
      if (kind === 'taxi') {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.26), matReflector);
        cap.position.set(0, 1.62, 0.05); g.add(cap);
      } else if (kind === 'police') {
        const bR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.20), matRedBar); bR.position.set(-0.26, 1.62, 0.05);
        const bB = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.20), matBlueBar); bB.position.set(0.26, 1.62, 0.05);
        g.add(bR, bB);
      }
    }
    return g;
  }

  // ---- Stylized Tree Builder (Layered Faceted Pines & Blossom Sakura!) ----
  function makePineTree(scale = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 2.4 * scale, 5), matTrunk);
    trunk.position.y = 1.2 * scale; trunk.castShadow = true;
    g.add(trunk);
    const levels = [
      { y: 2.8, r: 2.1, h: 3.1, m: matPineDark },
      { y: 4.5, r: 1.65, h: 2.8, m: matPineLit },
      { y: 6.1, r: 1.15, h: 2.4, m: matPineLit },
    ];
    levels.forEach(lv => {
      const c = new THREE.Mesh(new THREE.ConeGeometry(lv.r * scale, lv.h * scale, 6), lv.m);
      c.position.y = lv.y * scale; c.castShadow = true;
      g.add(c);
    });
    return g;
  }

  function makeSakuraTree(scale = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.26 * scale, 2.6 * scale, 6), matTrunk);
    trunk.position.y = 1.3 * scale; trunk.castShadow = true;
    g.add(trunk);
    [[0, 3.6, 0, 1.9], [-1.0, 3.1, 0.4, 1.3], [1.1, 3.2, -0.3, 1.35], [0.2, 4.4, 0.2, 1.25]].forEach(([x, y, z, r]) => {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 0), matSakura);
      puff.position.set(x * scale, y * scale, z * scale); puff.castShadow = true;
      g.add(puff);
    });
    return g;
  }

  function makeConeProp() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.07, 0.56), matWheel); base.position.y = 0.035;
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 10), matCone); body.position.y = 0.40; body.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.16, 0.14, 10), matWhite); band.position.y = 0.42;
    g.add(base, body, band);
    return g;
  }

  // ---- Build 28 Recycled Track Chunks ----
  const chunks = [];
  const boostPads = [];
  const ramps = [];
  const cones = [];
  const lamps = [];

  for (let i = 0; i < CHUNK_COUNT; i++) {
    const grp = new THREE.Group();
    // Segmented lofted road ribbon (+Y upward normal so Three.js renders crisp tarmac from above!)
    const segSub = 3;
    const roadGeo = new THREE.BufferGeometry();
    const verts = new Float32Array((segSub + 1) * 2 * 3);
    const uvs = new Float32Array((segSub + 1) * 2 * 2);
    const idxs = [];
    for (let j = 0; j < segSub; j++) {
      const a = j * 2, b = a + 1, c = a + 2, d = a + 3;
      idxs.push(a, b, c, b, d, c); // CCW from +Y: (b-a)x(c-a) = +X x -Z = +Y UP!
    }
    roadGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    roadGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    roadGeo.setIndex(idxs);
    const roadMesh = new THREE.Mesh(roadGeo, matRoad);
    roadMesh.receiveShadow = true;
    grp.add(roadMesh);

    // Concrete deck underside skirts on both edges for solid viaduct silhouette over valley!
    const skirtGeo = new THREE.BufferGeometry();
    const sVerts = new Float32Array((segSub + 1) * 4 * 3);
    const sIdxs = [];
    for (let j = 0; j < segSub; j++) {
      const r0 = j * 4, r1 = r0 + 1, r2 = r0 + 4, r3 = r0 + 5;
      sIdxs.push(r0, r1, r2, r1, r3, r2);
      const l0 = j * 4 + 2, l1 = l0 + 1, l2 = l0 + 4, l3 = l0 + 5;
      sIdxs.push(l0, l2, l1, l1, l2, l3);
    }
    skirtGeo.setAttribute('position', new THREE.BufferAttribute(sVerts, 3));
    skirtGeo.setIndex(sIdxs);
    const skirtMat = matConcrete.clone(); skirtMat.side = THREE.DoubleSide;
    const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
    skirtMesh.castShadow = !isMobile;
    grp.add(skirtMesh);

    // Container for chunk-local decorative elements (guardrails, trees, cliff, bridge pylon, streetlamps)
    const deco = new THREE.Group();
    grp.add(deco);

    // Reusable scenic objects per chunk
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, CHUNK_LEN + 0.3), matConcrete); railL.castShadow = true;
    const railR = railL.clone();
    const reflL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.16, 0.9), matReflector);
    const reflR = reflL.clone();
    deco.add(railL, railR, reflL, reflR);

    // Cliffside rock mass (left bank) & riverside green embankment
    const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(8.5, 0), matCliff);
    cliff.scale.set(1.5, 1.35, 1.15); cliff.castShadow = !isMobile; cliff.receiveShadow = true;
    const hillGrass = new THREE.Mesh(new THREE.DodecahedronGeometry(7.2, 0), matGrass);
    hillGrass.scale.set(1.8, 0.42, 1.25); hillGrass.receiveShadow = true;
    deco.add(cliff, hillGrass);

    // Bridge Pier (tucked cleanly BELOW deck!) + Giant Red Suspension Pylon + Cables
    const pier = new THREE.Mesh(new THREE.BoxGeometry(10.6, 26, 2.2), matConcrete); pier.castShadow = true;
    const pylonGrp = new THREE.Group();
    const pLegL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 29, 1.35), matBridge); pLegL.position.set(-ROAD_HALF_W - 0.9, 13.5, 0); pLegL.castShadow = true;
    const pLegR = pLegL.clone(); pLegR.position.x = ROAD_HALF_W + 0.9;
    const crossTop = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_W * 2 + 3.0, 1.35, 1.35), matBridge); crossTop.position.set(0, 26.2, 0); crossTop.castShadow = true;
    const crossMid = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_W * 2 + 2.4, 0.85, 1.0), matBridge); crossMid.position.set(0, 14.5, 0); crossMid.castShadow = true;
    pylonGrp.add(pLegL, pLegR, crossTop, crossMid);
    [-1, 1].forEach(side => {
      const sx = side * (ROAD_HALF_W + 0.9);
      [-14, -24, 14, 24].forEach(dz => {
        const a = new THREE.Vector3(sx, 24.5, 0);
        const b = new THREE.Vector3(sx, 0.8, dz);
        const dir = new THREE.Vector3().subVectors(b, a);
        const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, dir.length(), 4), matCable);
        cab.position.copy(a).addScaledVector(dir, 0.5);
        cab.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        pylonGrp.add(cab);
      });
    });
    deco.add(pier, pylonGrp);

    // Streetlamps casting dramatic rhythmic rhythm shadows!
    const lampGrp = new THREE.Group();
    const lPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 6.2, 6), matConcrete); lPole.position.set(0, 3.1, 0); lPole.castShadow = true;
    const lArm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.14), matConcrete); lArm.position.set(-1.1, 6.1, 0);
    const lBulb = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 0.34), matLampBulb); lBulb.position.set(-2.0, 5.95, 0);
    lampGrp.add(lPole, lArm, lBulb);
    deco.add(lampGrp);
    lamps.push(lBulb);

    // Stylized Pine & Cherry Blossom trees on shoulder
    const pineA = makePineTree(1.0 + (i % 3) * 0.25);
    const pineB = makePineTree(0.85 + ((i + 1) % 3) * 0.28);
    const sakura = makeSakuraTree(0.95 + (i % 2) * 0.25);
    deco.add(pineA, pineB, sakura);

    scene.add(grp);
    chunks.push({
      grp, roadMesh, roadGeo, skirtMesh, skirtGeo,
      railL, railR, reflL, reflR, cliff, hillGrass, pier, pylonGrp, lampGrp, pineA, pineB, sakura,
      chunkIdx: -999,
    });
  }

  function populateChunk(ch, cIdx) {
    ch.chunkIdx = cIdx;
    const s0 = cIdx * CHUNK_LEN;
    const segSub = 3;
    const vAttr = ch.roadGeo.attributes.position;
    const uvAttr = ch.roadGeo.attributes.uv;
    const svAttr = ch.skirtGeo.attributes.position;

    for (let j = 0; j <= segSub; j++) {
      const f = getTrackFrame(s0 + (j / segSub) * CHUNK_LEN);
      const bankSin = Math.sin(f.bank) * ROAD_HALF_W;
      const bankCos = Math.cos(f.bank);
      const lx = f.pos.x - f.right.x * ROAD_HALF_W * bankCos;
      const ly = f.pos.y - bankSin;
      const lz = f.pos.z - f.right.z * ROAD_HALF_W * bankCos;
      const rx = f.pos.x + f.right.x * ROAD_HALF_W * bankCos;
      const ry = f.pos.y + bankSin;
      const rz = f.pos.z + f.right.z * ROAD_HALF_W * bankCos;
      vAttr.setXYZ(j * 2, lx, ly, lz);
      vAttr.setXYZ(j * 2 + 1, rx, ry, rz);
      uvAttr.setXY(j * 2, 0, j / segSub);
      uvAttr.setXY(j * 2 + 1, 1, j / segSub);

      svAttr.setXYZ(j * 4,     rx, ry, rz);
      svAttr.setXYZ(j * 4 + 1, rx, ry - 1.45, rz);
      svAttr.setXYZ(j * 4 + 2, lx, ly, lz);
      svAttr.setXYZ(j * 4 + 3, lx, ly - 1.45, lz);
    }
    vAttr.needsUpdate = true;
    uvAttr.needsUpdate = true;
    ch.roadGeo.computeVertexNormals();
    svAttr.needsUpdate = true;
    ch.skirtGeo.computeVertexNormals();

    const mid = getTrackFrame(s0 + CHUNK_LEN * 0.5);
    const inBridge = (Math.floor(cIdx / 12) % 2 === 1); // Alternating Grand Bridge / Cliffside Forest!
    const isPylon = inBridge && (cIdx % 6 === 0);

    // Orient guardrails along mid tangent
    const placeEdge = (mesh, side, yOff, xExtra = 0) => {
      const dist = side * (ROAD_HALF_W + xExtra);
      mesh.position.set(mid.pos.x + mid.right.x * dist, mid.pos.y + Math.sin(mid.bank) * dist + yOff, mid.pos.z + mid.right.z * dist);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = mid.heading;
      mesh.rotation.x = mid.slope;
      mesh.rotation.z = mid.bank;
    };
    placeEdge(ch.railL, -1, 0.34, 0.14);
    placeEdge(ch.railR,  1, 0.34, 0.14);
    placeEdge(ch.reflL, -1, 0.72, 0.14);
    placeEdge(ch.reflR,  1, 0.72, 0.14);

    // Bridge pier strictly underneath concrete deck (top sits at -1.65m -> NEVER pokes into road!)
    ch.pier.visible = inBridge && (cIdx % 2 === 0);
    if (ch.pier.visible) {
      ch.pier.position.set(mid.pos.x, mid.pos.y - 14.65, mid.pos.z);
      ch.pier.rotation.y = mid.heading;
    }
    ch.pylonGrp.visible = isPylon;
    if (isPylon) {
      ch.pylonGrp.position.set(mid.pos.x, mid.pos.y, mid.pos.z);
      ch.pylonGrp.rotation.y = mid.heading;
    }

    // Streetlamps spaced cleanly along river side
    ch.lampGrp.visible = (cIdx % 2 === 0);
    if (ch.lampGrp.visible) {
      const lDist = ROAD_HALF_W + 0.4;
      ch.lampGrp.position.set(mid.pos.x + mid.right.x * lDist, mid.pos.y, mid.pos.z + mid.right.z * lDist);
      ch.lampGrp.rotation.y = mid.heading;
    }

    // Cliffside vs Bridge valley openness (pushed cleanly outside left road curb!)
    ch.cliff.visible = !inBridge;
    ch.hillGrass.visible = !inBridge;
    ch.pineA.visible = !inBridge;
    ch.pineB.visible = !inBridge && (cIdx % 2 === 0);
    ch.sakura.visible = !inBridge && (cIdx % 3 === 1);
    if (!inBridge) {
      const leftDist = -(ROAD_HALF_W + 17.5 + (cIdx % 3) * 2.8);
      ch.cliff.position.set(mid.pos.x + mid.right.x * leftDist, mid.pos.y + 3.0, mid.pos.z + mid.right.z * leftDist);
      ch.cliff.rotation.set(0, cIdx * 0.9, 0);
      const grassDist = -(ROAD_HALF_W + 13.8);
      ch.hillGrass.position.set(mid.pos.x + mid.right.x * grassDist, mid.pos.y - 2.6, mid.pos.z + mid.right.z * grassDist);

      const t1 = -(ROAD_HALF_W + 3.8 + (cIdx % 2) * 1.4);
      ch.pineA.position.set(mid.pos.x + mid.right.x * t1, mid.pos.y - 0.1, mid.pos.z + mid.right.z * t1);
      const t2 = -(ROAD_HALF_W + 7.2 + (cIdx % 3) * 1.2);
      ch.pineB.position.set(mid.pos.x + mid.right.x * t2, mid.pos.y + 0.6, mid.pos.z + mid.right.z * t2);
      const sk = (cIdx % 5 === 1 ? ROAD_HALF_W + 2.4 : -(ROAD_HALF_W + 4.4));
      ch.sakura.position.set(mid.pos.x + mid.right.x * sk, mid.pos.y - 0.2, mid.pos.z + mid.right.z * sk);
    }
  }

  // ---- Dynamic Traffic Pool (10 sleek stylized Korean vehicles!) ----
  const traffic = [];
  const kinds = ['taxi', 'sedan', 'bus', 'police', 'taxi', 'sedan', 'taxi', 'bus', 'sedan', 'police'];
  for (let i = 0; i < kinds.length; i++) {
    const kind = kinds[i];
    const mesh = makeCarMesh(kind);
    scene.add(mesh);
    const laneIdx = i % 2; // Cars keep to left & mid lanes (right red bike lane stays freer!)
    traffic.push({
      mesh, kind, laneIdx,
      u: LANE_CENTERS[laneIdx],
      s: 45 + i * 31,
      speed: kind === 'bus' ? 14.5 : (kind === 'police' ? 20.5 : 16.5 + (i % 3) * 2.5),
      dir: laneIdx === 0 ? 1 : 1, // All moving forward along highway for fast weaving adrenaline!
      nearMissed: false,
      halfLen: kind === 'bus' ? 4.4 : 2.2,
      halfW: kind === 'bus' ? 1.25 : 1.0,
    });
  }

  // ---- Boost Pads, Stunt Ramps & Smashable Cones (geometries baked flat so track slope/bank works!) ----
  const padGeoFlat = new THREE.PlaneGeometry(2.6, 5.4);
  padGeoFlat.rotateX(-Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(padGeoFlat, matPad);
    scene.add(m);
    boostPads.push({ mesh: m, s: 52 + i * 54, lane: LANE_CENTERS[(i + 2) % 3], hit: false });
  }
  const rampArrowGeo = new THREE.PlaneGeometry(1.9, 2.8);
  rampArrowGeo.rotateX(-Math.PI / 2 + 0.22);
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const wedge = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.72, 3.6), matRamp);
    wedge.rotation.x = 0.22; wedge.position.set(0, 0.18, 0); wedge.castShadow = true;
    const arrow = new THREE.Mesh(rampArrowGeo, matPad);
    arrow.position.set(0, 0.56, 0);
    g.add(wedge, arrow);
    scene.add(g);
    ramps.push({ mesh: g, s: 88 + i * 82, lane: LANE_CENTERS[i % 3], hit: false });
  }
  for (let i = 0; i < 12; i++) {
    const m = makeConeProp();
    scene.add(m);
    cones.push({ mesh: m, s: 38 + i * 26, lane: LANE_CENTERS[(i * 2 + 1) % 3], smashed: false });
  }

  // ---- Drifting Soft Round Sakura Petals / Sunlit Golden Dust ----
  const petalCount = isMobile ? 95 : 190;
  const pArr = new Float32Array(petalCount * 3);
  const pSeeds = [];
  for (let i = 0; i < petalCount; i++) {
    const ox = (Math.random() - 0.5) * 34;
    const oy = 0.5 + Math.random() * 8.5;
    const oz = (Math.random() - 0.5) * 44;
    pArr[i * 3] = ox; pArr[i * 3 + 1] = oy; pArr[i * 3 + 2] = oz;
    pSeeds.push({ ox, oy, oz, ph: Math.random() * Math.PI * 2, spd: 0.8 + Math.random() * 1.4 });
  }
  const pC = document.createElement('canvas'); pC.width = 32; pC.height = 32;
  const pX = pC.getContext('2d');
  const pG = pX.createRadialGradient(16, 16, 2, 16, 16, 15);
  pG.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  pG.addColorStop(0.55, 'rgba(255,255,255,0.55)');
  pG.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  pX.fillStyle = pG; pX.fillRect(0, 0, 32, 32);
  const pTex = new THREE.CanvasTexture(pC);
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
  const pMat = new THREE.PointsMaterial({ map: pTex, color: MOODS.sunset.petalColor, size: isMobile ? 0.20 : 0.16, transparent: true, opacity: 0.54, depthWrite: false });
  const petals = new THREE.Points(pGeo, pMat);
  petals.frustumCulled = false;
  scene.add(petals);

  function placeOnTrack(obj, s, u, yOff = 0) {
    const f = getTrackFrame(s);
    obj.position.set(f.pos.x + f.right.x * u, f.pos.y + Math.sin(f.bank) * u + yOff, f.pos.z + f.right.z * u);
    obj.rotation.order = 'YXZ';
    obj.rotation.y = f.heading;
    obj.rotation.x = f.slope;
    obj.rotation.z = f.bank;
  }

  function reset(playerS = 0) {
    const baseChunk = Math.floor(playerS / CHUNK_LEN) - 3;
    chunks.forEach((ch, idx) => populateChunk(ch, baseChunk + idx));
    traffic.forEach((c, i) => {
      c.s = playerS + 48 + i * 31;
      c.nearMissed = false;
      placeOnTrack(c.mesh, c.s, c.u, 0);
    });
    boostPads.forEach((p, i) => { p.s = playerS + 46 + i * 54; p.hit = false; placeOnTrack(p.mesh, p.s, p.lane, 0.04); });
    ramps.forEach((r, i) => { r.s = playerS + 88 + i * 82; r.hit = false; placeOnTrack(r.mesh, r.s, r.lane, 0.02); });
    cones.forEach((cn, i) => { cn.s = playerS + 34 + i * 26; cn.smashed = false; cn.mesh.visible = true; placeOnTrack(cn.mesh, cn.s, cn.lane, 0); });
  }

  function applyMood(mood) {
    matRoad.roughness = mood.roadSheen;
    matRoad.metalness = mood.roadMetal;
    matRoad.color.set(mood.id === 'night' ? '#2c334a' : (mood.id === 'day' ? '#667080' : '#575263'));
    matCliff.color.set(mood.cliffColor);
    matGrass.color.set(mood.grassColor);
    matPineDark.color.set(mood.pineDark);
    matPineLit.color.set(mood.pineLit);
    matSakura.color.set(mood.sakuraColor);
    matCity.color.set(mood.cityWall);
    matCity.emissive.set(mood.cityWindow);
    matCity.emissiveIntensity = mood.cityWinEmissive;
    matBridge.color.set(mood.bridgeColor);
    matMtnNear.color.set(mood.mtnNear);
    matMtnFar.color.set(mood.mtnFar);
    pMat.color.set(mood.petalColor);
    lamps.forEach(l => l.visible = mood.lampGlow > 0.05);
  }

  function update(dt, t, playerS, playerFrame) {
    // Recycle track chunks behind player cleanly
    const curChunk = Math.floor(playerS / CHUNK_LEN);
    const minKeep = curChunk - 4;
    let maxIdx = -99999;
    chunks.forEach(ch => { if (ch.chunkIdx > maxIdx) maxIdx = ch.chunkIdx; });
    chunks.forEach(ch => {
      if (ch.chunkIdx < minKeep) {
        maxIdx += 1;
        populateChunk(ch, maxIdx);
      }
    });

    // Keep distant mountains & Seoul skyline framing player forever!
    mtnGrp.position.set(playerFrame.pos.x, 0, playerFrame.pos.z);
    skylineGrp.position.set(playerFrame.pos.x, 0, playerFrame.pos.z + 10);

    // Move stylized traffic forward cleanly & recycle ahead
    traffic.forEach((c, i) => {
      c.s += c.speed * dt;
      if (c.s < playerS - 22 || c.s > playerS + 320) {
        c.s = playerS + 190 + (i % 4) * 32 + Math.random() * 20;
        c.nearMissed = false;
      }
      placeOnTrack(c.mesh, c.s, c.u, 0);
    });

    // Recycle boost pads, ramps, cones
    boostPads.forEach((p, i) => {
      if (p.s < playerS - 14) {
        p.s = playerS + 220 + Math.random() * 48;
        p.lane = LANE_CENTERS[(Math.floor(t * 10) + i) % 3];
        p.hit = false;
      }
      placeOnTrack(p.mesh, p.s, p.lane, 0.045);
    });
    ramps.forEach((r, i) => {
      if (r.s < playerS - 16) {
        r.s = playerS + 260 + Math.random() * 55;
        r.lane = LANE_CENTERS[(i + Math.floor(playerS / 80)) % 3];
        r.hit = false;
      }
      placeOnTrack(r.mesh, r.s, r.lane, 0.0);
    });
    cones.forEach((cn, i) => {
      if (cn.s < playerS - 14) {
        cn.s = playerS + 195 + Math.random() * 45;
        cn.lane = LANE_CENTERS[(i + Math.floor(playerS / 35)) % 3];
        cn.smashed = false;
        cn.mesh.visible = true;
      }
      if (!cn.smashed) placeOnTrack(cn.mesh, cn.s, cn.lane, 0);
    });

    // Animate drifting cherry-blossom petals / sunlit dust motes
    const arr = pGeo.attributes.position.array;
    for (let i = 0; i < pSeeds.length; i++) {
      const sd = pSeeds[i];
      const wx = playerFrame.pos.x + (((sd.ox - playerFrame.pos.x - t * 2.2) % 34) + 51) % 34 - 17;
      const wz = playerFrame.pos.z + (((sd.oz - playerFrame.pos.z + t * 1.4) % 44) + 66) % 44 - 22;
      arr[i * 3] = wx + Math.sin(t * sd.spd + sd.ph) * 0.9;
      arr[i * 3 + 1] = playerFrame.pos.y + sd.oy + Math.cos(t * sd.spd * 0.8 + sd.ph) * 0.6;
      arr[i * 3 + 2] = wz;
    }
    pGeo.attributes.position.needsUpdate = true;
  }

  return { traffic, boostPads, ramps, cones, reset, update, applyMood, placeOnTrack };
}
