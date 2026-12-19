// =========================================================================
// SEOUL OVERDRIVE v2 — Blender-Crafted High-Density World & Real GLB Fleet
// Uses 8 custom Blender 5.3 GLBs + real Korean cars + PBR asphalt + mist!
// =========================================================================

import { createRoadOverlayTexture, createBoostPadTexture, createRiverMist, MOODS } from './materials.js';

export const ROAD_HALF_W = 6.6;
export const CHUNK_LEN = 12.0;
export const CHUNK_COUNT = 22;
export const LANE_CENTERS = [-3.9, -0.4, 3.6];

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
  const rx = -tangent.z, rz = tangent.x;
  const rLen = Math.hypot(rx, rz) || 1;
  const right = { x: rx / rLen, y: 0, z: rz / rLen };
  const heading = Math.atan2(-tangent.x, -tangent.z);
  const slope = Math.asin(Math.max(-0.6, Math.min(0.6, tangent.y)));
  const ddx = (p2.x - 2 * p1.x + p0.x) / 0.36;
  const bank = Math.max(-0.085, Math.min(0.085, -ddx * 1.4));
  return { pos: p1, tangent, right, heading, slope, bank };
}

export function createInfiniteWorld(THREE, scene, gltfLoader, texLoader, isMobile) {
  const roadTex = createRoadOverlayTexture(THREE);
  const padTex = createBoostPadTexture(THREE);
  const mist = createRiverMist(THREE);
  scene.add(mist.grp);

  // Load real PBR asphalt normal & roughness + real Korean tower window maps!
  const asphaltNrm = texLoader.load('../assets/textures/seoul_asphalt_nrm.webp');
  asphaltNrm.wrapS = asphaltNrm.wrapT = THREE.RepeatWrapping; asphaltNrm.repeat.set(2, 2);
  const asphaltRgh = texLoader.load('../assets/textures/seoul_asphalt_rough.webp');
  asphaltRgh.wrapS = asphaltRgh.wrapT = THREE.RepeatWrapping; asphaltRgh.repeat.set(2, 2);

  const commMap = texLoader.load('../assets/textures/seoul_comm_upper.webp');
  commMap.colorSpace = THREE.SRGBColorSpace;
  const commEm  = texLoader.load('../assets/textures/seoul_comm_upper_em.webp');
  commEm.colorSpace = THREE.SRGBColorSpace;
  const iparkMap = texLoader.load('../assets/textures/ipark_facade.webp');
  iparkMap.colorSpace = THREE.SRGBColorSpace;
  const iparkEm  = texLoader.load('../assets/textures/ipark_facade_em.webp');
  iparkEm.colorSpace = THREE.SRGBColorSpace;

  const matRoad = new THREE.MeshStandardMaterial({
    map: roadTex,
    normalMap: asphaltNrm, normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: asphaltRgh,
    color: MOODS.sunset.roadBase,
    roughness: MOODS.sunset.roadSheen,
    metalness: MOODS.sunset.roadMetal,
  });
  const matConcrete = new THREE.MeshStandardMaterial({ color: '#bfc4cf', roughness: 0.80, metalness: 0.06, side: THREE.DoubleSide });
  const matGrass    = new THREE.MeshStandardMaterial({ color: '#395c3c', roughness: 0.90, metalness: 0.02, flatShading: true });
  const matLampBulb = new THREE.MeshBasicMaterial({ color: '#ffefc2', toneMapped: false });
  const matMtnNear  = new THREE.MeshBasicMaterial({ color: '#47364e', fog: true });
  const matMtnFar   = new THREE.MeshBasicMaterial({ color: '#7a4d5c', fog: true });
  const matPad      = new THREE.MeshBasicMaterial({ map: padTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const matRamp     = new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#ea580c', emissiveIntensity: 0.30, roughness: 0.32, metalness: 0.25 });
  const matCone     = new THREE.MeshStandardMaterial({ color: '#ff5d1a', roughness: 0.42, metalness: 0.05 });
  const matWhite    = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55 });
  const matWheel    = new THREE.MeshStandardMaterial({ color: '#14161e', roughness: 0.85 });

  const matCommTower  = new THREE.MeshStandardMaterial({ map: commMap, emissive: '#ffd580', emissiveMap: commEm, emissiveIntensity: MOODS.sunset.cityWinEmissive, roughness: 0.36, metalness: 0.40 });
  const matIparkTower = new THREE.MeshStandardMaterial({ map: iparkMap, emissive: '#dbeafe', emissiveMap: iparkEm, emissiveIntensity: MOODS.sunset.cityWinEmissive * 0.9, roughness: 0.38, metalness: 0.35 });
  const matRoofDark   = new THREE.MeshStandardMaterial({ color: '#242834', roughness: 0.85 });

  // Vehicle shared styling materials
  const carGlassMat = new THREE.MeshStandardMaterial({ color: '#07111e', roughness: 0.07, metalness: 0.94 });
  const busGlassMat = new THREE.MeshStandardMaterial({ color: '#091424', roughness: 0.08, metalness: 0.92 });
  const matHL = new THREE.MeshBasicMaterial({ color: '#fff6cf', toneMapped: false });
  const matTL = new THREE.MeshBasicMaterial({ color: '#ff2b3a', toneMapped: false });
  const matRedBar = new THREE.MeshBasicMaterial({ color: '#ff2020', toneMapped: false });
  const matBlueBar = new THREE.MeshBasicMaterial({ color: '#1d8cff', toneMapped: false });
  const taxiCapMat = new THREE.MeshBasicMaterial({ color: '#fde047', toneMapped: false });

  // ---- Distant Layered Mountain Ranges (set BEHIND Seoul skyline!) ----
  const mtnGrp = new THREE.Group();
  function buildMtnRing(radius, baseY, peakMin, peakMax, count, mat) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const h = peakMin + Math.random() * (peakMax - peakMin);
      const r = 58 + Math.random() * 48;
      const ridge = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
      ridge.scale.set(2.4, h / r, 0.90);
      ridge.position.set(Math.cos(a) * radius, baseY + h * 0.12, Math.sin(a) * radius);
      ridge.rotation.y = -a + Math.PI * 0.5 + (Math.random() - 0.5) * 0.35;
      mtnGrp.add(ridge);
    }
  }
  buildMtnRing(365, -14, 28, 56, 18, matMtnNear);
  buildMtnRing(435, -14, 46, 84, 16, matMtnFar);
  scene.add(mtnGrp);

  // ---- Seoul Skyline Group Grounded on Riverside Island Bank ----
  const skylineGrp = new THREE.Group();
  const islandBank = new THREE.Mesh(new THREE.BoxGeometry(170, 10, 440), matGrass);
  islandBank.position.set(148, -6.2, -100);
  const islandWall = new THREE.Mesh(new THREE.BoxGeometry(174, 4.5, 444), matConcrete);
  islandWall.position.set(148, -8.2, -100);
  skylineGrp.add(islandBank, islandWall);
  // Real Korean facade towers + Blender custom skyscrapers added on load!
  for (let i = 0; i < 12; i++) {
    const bw = 12 + Math.random() * 12;
    const bh = 24 + Math.random() * 44;
    const bd = 12 + Math.random() * 12;
    const bx = 92 + Math.random() * 98;
    const bz = -255 + i * 28 + (Math.random() - 0.5) * 10;
    const fac = i % 2 === 0 ? matCommTower : matIparkTower;
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), [fac, fac, matRoofDark, matRoofDark, fac, fac]);
    b.position.set(bx, bh * 0.5 - 1.5, bz);
    skylineGrp.add(b);
  }
  scene.add(skylineGrp);

  // ---- Load ALL 8 Custom Blender 5.3 GLBs + 4 Real Korean Car GLBs ----
  const loadGlb = (url, castSh = false, recvSh = false) => new Promise((res, rej) => {
    gltfLoader.load(url, g => {
      g.scene.traverse(n => {
        if (n.isMesh) { n.castShadow = castSh; n.receiveShadow = recvSh; }
      });
      res(g.scene);
    }, undefined, rej);
  });

  const bodyMatCache = {};
  function getCarBodyMat(orig, kind) {
    if (bodyMatCache[kind]) return bodyMatCache[kind];
    const m = orig.clone();
    if (m.map && m.map.image) {
      const img = m.map.image;
      const cw = img.width || 256, ch = img.height || 256;
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, cw, ch);
      const id = ctx.getImageData(0, 0, cw, ch); const d = id.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (kind === 'taxi') {
          if (lum > 70) { d[i] = Math.min(255, lum * 1.15 + 32); d[i + 1] = lum * 0.56 + 10; d[i + 2] = lum * 0.10; }
        } else if (kind === 'police') {
          if (lum > 90) { d[i] = Math.min(255, lum * 1.05 + 16); d[i + 1] = Math.min(255, lum * 1.06 + 16); d[i + 2] = Math.min(255, lum * 1.10 + 18); }
        } else if (kind === 'bus') {
          if (lum > 60) { d[i] = lum * 0.16; d[i + 1] = Math.min(255, lum * 0.42 + 18); d[i + 2] = Math.min(255, lum * 1.08 + 52); }
        }
      }
      ctx.putImageData(id, 0, 0);
      const nt = new THREE.CanvasTexture(c);
      nt.colorSpace = THREE.SRGBColorSpace; nt.flipY = m.map.flipY; nt.needsUpdate = true;
      m.map = nt;
    } else {
      m.color.set(kind === 'taxi' ? '#f97316' : (kind === 'bus' ? '#1d4ed8' : (kind === 'police' ? '#f1f5f9' : '#94a3b8')));
    }
    m.metalness = 0.42; m.roughness = 0.24;
    bodyMatCache[kind] = m;
    return m;
  }

  function buildRealCar(src, kind) {
    const g = new THREE.Group();
    const model = src.clone(true);
    const rawBox = new THREE.Box3().setFromObject(model);
    const rawSize = new THREE.Vector3(), rawCenter = new THREE.Vector3();
    rawBox.getSize(rawSize); rawBox.getCenter(rawCenter);
    const targetLen = kind === 'bus' ? 9.8 : (kind === 'suv' ? 4.75 : 4.6);
    const sc = targetLen / Math.max(0.1, rawSize.z);
    model.scale.setScalar(sc);
    model.rotation.y = Math.PI; // Face -Z forward!
    model.position.set(rawCenter.x * sc, -rawBox.min.y * sc, rawCenter.z * sc);

    model.traverse(n => {
      if (!n.isMesh || !n.material) return;
      n.castShadow = true; n.receiveShadow = false;
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      const next = mats.map(m => {
        const nm = (m.name || '').toLowerCase();
        if (nm.includes('glass') || nm.includes('window')) return kind === 'bus' ? busGlassMat : carGlassMat;
        return getCarBodyMat(m, kind);
      });
      n.material = Array.isArray(n.material) ? next : next[0];
    });
    g.add(model);
    const box = new THREE.Box3().setFromObject(model);
    const sz = new THREE.Vector3(), mid = new THREE.Vector3();
    box.getSize(sz); box.getCenter(mid);
    [-sz.x * 0.33, sz.x * 0.33].forEach(lx => {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), matTL); tl.position.set(lx, 0.68, box.max.z - 0.02);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), matHL); hl.position.set(lx, 0.64, box.min.z + 0.02);
      g.add(tl, hl);
    });
    if (kind === 'taxi') {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.16, 0.24), taxiCapMat);
      cap.position.set(0, box.max.y + 0.02, mid.z); g.add(cap);
    } else if (kind === 'police') {
      const bR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.20), matRedBar); bR.position.set(-0.24, box.max.y + 0.05, mid.z);
      const bB = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.20), matBlueBar); bB.position.set(0.24, box.max.y + 0.05, mid.z);
      g.add(bR, bB);
    }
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

  // ---- Build 28 Recycled Track Chunks (high-detail Blender props attach as soon as loaded!) ----
  const chunks = [];
  const boostPads = [];
  const ramps = [];
  const cones = [];
  const lamps = [];

  for (let i = 0; i < CHUNK_COUNT; i++) {
    const grp = new THREE.Group();
    const segSub = 3;
    const roadGeo = new THREE.BufferGeometry();
    const verts = new Float32Array((segSub + 1) * 2 * 3);
    const uvs = new Float32Array((segSub + 1) * 2 * 2);
    const idxs = [];
    for (let j = 0; j < segSub; j++) {
      const a = j * 2, b = a + 1, c = a + 2, d = a + 3;
      idxs.push(a, b, c, b, d, c);
    }
    roadGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    roadGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    roadGeo.setIndex(idxs);
    const roadMesh = new THREE.Mesh(roadGeo, matRoad);
    roadMesh.receiveShadow = true;
    grp.add(roadMesh);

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
    const skirtMesh = new THREE.Mesh(skirtGeo, matConcrete);
    skirtMesh.castShadow = !isMobile;
    grp.add(skirtMesh);

    const pier = new THREE.Mesh(new THREE.BoxGeometry(10.6, 26, 2.2), matConcrete); pier.castShadow = true;
    const lampGrp = new THREE.Group();
    const lPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 6.2, 8), matConcrete); lPole.position.set(0, 3.1, 0); lPole.castShadow = true;
    const lArm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.14), matConcrete); lArm.position.set(-1.1, 6.1, 0);
    const lBulb = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 0.34), matLampBulb); lBulb.position.set(-2.0, 5.95, 0);
    lampGrp.add(lPole, lArm, lBulb);
    lamps.push(lBulb);

    const railSlotL = new THREE.Group();
    const railSlotR = new THREE.Group();
    const pylonSlot = new THREE.Group();
    const cliffSlot = new THREE.Group();
    const foliageSlot = new THREE.Group();
    const boulderSlot = new THREE.Group();
    grp.add(pier, lampGrp, railSlotL, railSlotR, pylonSlot, cliffSlot, foliageSlot, boulderSlot);

    scene.add(grp);
    chunks.push({ grp, roadGeo, skirtGeo, pier, lampGrp, railSlotL, railSlotR, pylonSlot, cliffSlot, foliageSlot, boulderSlot, chunkIdx: -999 });
  }

  // ---- Traffic Pool (10 Real Korean GLB Vehicles!) ----
  const traffic = [];
  const kinds = ['taxi', 'sedan', 'bus', 'police', 'taxi', 'suv', 'taxi', 'bus', 'sedan', 'police'];
  for (let i = 0; i < kinds.length; i++) {
    const holder = new THREE.Group();
    scene.add(holder);
    const laneIdx = i % 2;
    traffic.push({
      mesh: holder, kind: kinds[i], laneIdx,
      u: LANE_CENTERS[laneIdx], s: 45 + i * 31,
      speed: kinds[i] === 'bus' ? 14.5 : (kinds[i] === 'police' ? 20.5 : 16.5 + (i % 3) * 2.5),
      nearMissed: false,
      halfLen: kinds[i] === 'bus' ? 4.8 : 2.3,
      halfW: kinds[i] === 'bus' ? 1.25 : 1.0,
    });
  }

  // ---- Boost Pads, Ramps & Cones ----
  const padGeoFlat = new THREE.PlaneGeometry(2.6, 5.4); padGeoFlat.rotateX(-Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(padGeoFlat, matPad); scene.add(m);
    boostPads.push({ mesh: m, s: 52 + i * 54, lane: LANE_CENTERS[(i + 2) % 3], hit: false });
  }
  const rampArrowGeo = new THREE.PlaneGeometry(1.9, 2.8); rampArrowGeo.rotateX(-Math.PI / 2 + 0.22);
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    const wedge = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.72, 3.6), matRamp);
    wedge.rotation.x = 0.22; wedge.position.set(0, 0.18, 0); wedge.castShadow = true;
    const arrow = new THREE.Mesh(rampArrowGeo, matPad); arrow.position.set(0, 0.56, 0);
    g.add(wedge, arrow); scene.add(g);
    ramps.push({ mesh: g, s: 88 + i * 82, lane: LANE_CENTERS[i % 3], hit: false });
  }
  for (let i = 0; i < 12; i++) {
    const m = makeConeProp(); scene.add(m);
    cones.push({ mesh: m, s: 38 + i * 26, lane: LANE_CENTERS[(i * 2 + 1) % 3], smashed: false });
  }

  // ---- Subtle Round Blossom Petals / Golden Air Dust ----
  const petalCount = isMobile ? 85 : 165;
  const pArr = new Float32Array(petalCount * 3);
  const pSeeds = [];
  for (let i = 0; i < petalCount; i++) {
    const ox = (Math.random() - 0.5) * 34, oy = 0.5 + Math.random() * 8.5, oz = (Math.random() - 0.5) * 44;
    pArr[i * 3] = ox; pArr[i * 3 + 1] = oy; pArr[i * 3 + 2] = oz;
    pSeeds.push({ ox, oy, oz, ph: Math.random() * Math.PI * 2, spd: 0.8 + Math.random() * 1.4 });
  }
  const pC = document.createElement('canvas'); pC.width = 32; pC.height = 32;
  const pX = pC.getContext('2d');
  const pG = pX.createRadialGradient(16, 16, 2, 16, 16, 15);
  pG.addColorStop(0.0, 'rgba(255,255,255,0.95)'); pG.addColorStop(0.55, 'rgba(255,255,255,0.5)'); pG.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  pX.fillStyle = pG; pX.fillRect(0, 0, 32, 32);
  const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
  const pMat = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(pC), color: MOODS.sunset.petalColor, size: isMobile ? 0.19 : 0.15, transparent: true, opacity: 0.52, depthWrite: false });
  const petals = new THREE.Points(pGeo, pMat); petals.frustumCulled = false; scene.add(petals);

  // ---- Populate Chunk Geometry & Custom Blender Props ----
  const loaded = { ready: false };
  function attachBlenderPropsToChunk(ch, i) {
    if (!loaded.ready) return;
    [ch.railSlotL, ch.railSlotR, ch.pylonSlot, ch.cliffSlot, ch.foliageSlot, ch.boulderSlot].forEach(s => { while (s.children.length) s.remove(s.children[0]); });

    // 2 continuous 6m beveled Blender guardrail bays per 12m chunk on BOTH sides!
    [-3.0, 3.0].forEach(dz => {
      const rL = loaded.rail.clone(true); rL.position.set(0, 0, dz); ch.railSlotL.add(rL);
      const rR = loaded.rail.clone(true); rR.position.set(0, 0, dz); ch.railSlotR.add(rR);
    });
    // Iconic X-truss cable-stayed steel suspension bridge pylon!
    ch.pylonSlot.add(loaded.pylon.clone(true));
    // Stratified granite cliff face!
    const cf = loaded.cliff.clone(true);
    cf.scale.set(1.25 + (i % 3) * 0.2, 1.05 + (i % 2) * 0.35, 1.15);
    cf.rotation.y = i * 0.8;
    ch.cliffSlot.add(cf);

    // Dense multi-layered pine & cherry-blossom grove (4 organic Blender trees per cliff chunk!)
    const offsets = [
      { type: 'pine',   x: -3.2, y: -0.1, z: -2.8, sc: 0.95 + (i % 3) * 0.18, sh: true },
      { type: 'pine',   x: -6.8, y:  1.0, z:  2.4, sc: 1.18 + (i % 2) * 0.25, sh: false },
      { type: 'pine',   x: -10.2, y: 2.2, z: -1.8, sc: 1.35 + (i % 3) * 0.16, sh: false },
      { type: 'sakura', x: (i % 3 === 0 ? 15.6 : -4.2), y: (i % 3 === 0 ? -0.3 : 0.1), z: 3.8, sc: 0.95 + (i % 2) * 0.22, sh: true },
    ];
    offsets.forEach((cfg, k) => {
      const t = (cfg.type === 'sakura' ? loaded.sakura : loaded.pine).clone(true);
      if (!cfg.sh) t.traverse(n => { if (n.isMesh) n.castShadow = false; });
      t.position.set(cfg.x, cfg.y, cfg.z);
      t.scale.setScalar(cfg.sc);
      t.rotation.y = (i * 1.7 + k * 2.1);
      ch.foliageSlot.add(t);
    });

    // Mossy granite shoreline/curb boulder clusters
    const b1 = loaded.boulder.clone(true); b1.position.set(-2.6, -0.3, 0); b1.scale.setScalar(0.95 + (i % 2) * 0.4); b1.rotation.y = i;
    const b2 = loaded.boulder.clone(true); b2.position.set(1.8, -5.0, -2.5); b2.scale.setScalar(2.4 + (i % 3) * 0.5); b2.rotation.y = i * 1.5;
    ch.boulderSlot.add(b1, b2);
  }

  function populateChunk(ch, cIdx) {
    ch.chunkIdx = cIdx;
    const s0 = cIdx * CHUNK_LEN;
    const segSub = 3;
    const vAttr = ch.roadGeo.attributes.position, uvAttr = ch.roadGeo.attributes.uv, svAttr = ch.skirtGeo.attributes.position;
    for (let j = 0; j <= segSub; j++) {
      const f = getTrackFrame(s0 + (j / segSub) * CHUNK_LEN);
      const bankSin = Math.sin(f.bank) * ROAD_HALF_W, bankCos = Math.cos(f.bank);
      const lx = f.pos.x - f.right.x * ROAD_HALF_W * bankCos, ly = f.pos.y - bankSin, lz = f.pos.z - f.right.z * ROAD_HALF_W * bankCos;
      const rx = f.pos.x + f.right.x * ROAD_HALF_W * bankCos, ry = f.pos.y + bankSin, rz = f.pos.z + f.right.z * ROAD_HALF_W * bankCos;
      vAttr.setXYZ(j * 2, lx, ly, lz); vAttr.setXYZ(j * 2 + 1, rx, ry, rz);
      uvAttr.setXY(j * 2, 0, j / segSub); uvAttr.setXY(j * 2 + 1, 1, j / segSub);
      svAttr.setXYZ(j * 4, rx, ry, rz); svAttr.setXYZ(j * 4 + 1, rx, ry - 1.55, rz);
      svAttr.setXYZ(j * 4 + 2, lx, ly, lz); svAttr.setXYZ(j * 4 + 3, lx, ly - 1.55, lz);
    }
    vAttr.needsUpdate = true; uvAttr.needsUpdate = true; ch.roadGeo.computeVertexNormals();
    svAttr.needsUpdate = true; ch.skirtGeo.computeVertexNormals();

    const mid = getTrackFrame(s0 + CHUNK_LEN * 0.5);
    const inBridge = (Math.floor(cIdx / 12) % 2 === 1);
    const isPylon = inBridge && (cIdx % 6 === 0);

    const placeSide = (obj, sideDist, yOff = 0) => {
      obj.position.set(mid.pos.x + mid.right.x * sideDist, mid.pos.y + Math.sin(mid.bank) * sideDist + yOff, mid.pos.z + mid.right.z * sideDist);
      obj.rotation.order = 'YXZ'; obj.rotation.y = mid.heading; obj.rotation.x = mid.slope; obj.rotation.z = mid.bank;
    };
    placeSide(ch.railSlotL, -(ROAD_HALF_W + 0.16), 0);
    placeSide(ch.railSlotR,  (ROAD_HALF_W + 0.16), 0);

    ch.pier.visible = inBridge && (cIdx % 2 === 0);
    if (ch.pier.visible) { ch.pier.position.set(mid.pos.x, mid.pos.y - 14.65, mid.pos.z); ch.pier.rotation.y = mid.heading; }

    ch.pylonSlot.visible = isPylon;
    if (isPylon) { ch.pylonSlot.position.set(mid.pos.x, mid.pos.y, mid.pos.z); ch.pylonSlot.rotation.y = mid.heading; }

    ch.lampGrp.visible = (cIdx % 2 === 0);
    if (ch.lampGrp.visible) {
      ch.lampGrp.position.set(mid.pos.x + mid.right.x * (ROAD_HALF_W + 0.46), mid.pos.y, mid.pos.z + mid.right.z * (ROAD_HALF_W + 0.46));
      ch.lampGrp.rotation.y = mid.heading;
    }

    ch.cliffSlot.visible = !inBridge;
    ch.foliageSlot.visible = !inBridge;
    ch.boulderSlot.visible = !inBridge;
    if (!inBridge) {
      placeSide(ch.cliffSlot, -(ROAD_HALF_W + 17.5 + (cIdx % 3) * 2.5), 2.5);
      placeSide(ch.foliageSlot, -ROAD_HALF_W, 0);
      placeSide(ch.boulderSlot, -ROAD_HALF_W, 0);
    }
  }

  function placeOnTrack(obj, s, u, yOff = 0) {
    const f = getTrackFrame(s);
    obj.position.set(f.pos.x + f.right.x * u, f.pos.y + Math.sin(f.bank) * u + yOff, f.pos.z + f.right.z * u);
    obj.rotation.order = 'YXZ'; obj.rotation.y = f.heading; obj.rotation.x = f.slope; obj.rotation.z = f.bank;
  }

  function reset(playerS = 0) {
    const baseChunk = Math.floor(playerS / CHUNK_LEN) - 3;
    chunks.forEach((ch, idx) => populateChunk(ch, baseChunk + idx));
    traffic.forEach((c, i) => { c.s = playerS + 48 + i * 31; c.nearMissed = false; placeOnTrack(c.mesh, c.s, c.u, 0); });
    boostPads.forEach((p, i) => { p.s = playerS + 46 + i * 54; p.hit = false; placeOnTrack(p.mesh, p.s, p.lane, 0.045); });
    ramps.forEach((r, i) => { r.s = playerS + 88 + i * 82; r.hit = false; placeOnTrack(r.mesh, r.s, r.lane, 0.0); });
    cones.forEach((cn, i) => { cn.s = playerS + 34 + i * 26; cn.smashed = false; cn.mesh.visible = true; placeOnTrack(cn.mesh, cn.s, cn.lane, 0); });
  }

  function applyMood(mood) {
    matRoad.roughness = mood.roadSheen;
    matRoad.metalness = mood.roadMetal;
    matRoad.color.set(mood.roadBase);
    matCommTower.emissiveIntensity = mood.cityWinEmissive;
    matIparkTower.emissiveIntensity = mood.cityWinEmissive * 0.9;
    matMtnNear.color.set(mood.id === 'day' ? '#628fad' : (mood.id === 'night' ? '#141935' : '#47364e'));
    matMtnFar.color.set(mood.id === 'day' ? '#92bcd9' : (mood.id === 'night' ? '#242552' : '#7a4d5c'));
    matGrass.color.set(mood.id === 'day' ? '#3d7d45' : (mood.id === 'night' ? '#12282d' : '#395c3c'));
    mist.mat.color.set(mood.mistColor);
    mist.mat.opacity = mood.mistOpacity;
    pMat.color.set(mood.petalColor);
    lamps.forEach(l => l.visible = mood.lampGlow > 0.05);
  }

  // Parallel load all 8 Blender GLBs + 4 real Korean vehicle GLBs!
  const readyPromise = Promise.all([
    loadGlb('./assets/bridge_pylon.glb', true, true),
    loadGlb('./assets/pine_hero.glb', true, false),
    loadGlb('./assets/sakura_hero.glb', true, false),
    loadGlb('./assets/granite_cliff.glb', false, false),
    loadGlb('./assets/seoul_spire.glb', false, false),
    loadGlb('./assets/seoul_tower_a.glb', false, false),
    loadGlb('./assets/boulder_cluster.glb', false, false),
    loadGlb('./assets/guardrail_bay.glb', false, true),
    loadGlb('../assets/models/car_taxi.glb', true, false),
    loadGlb('../assets/models/car_bus.glb', true, false),
    loadGlb('../assets/models/car_sedan.glb', true, false),
    loadGlb('../assets/models/car_suv.glb', true, false),
  ]).then(([pylon, pine, sakura, cliff, spire, towerA, boulder, rail, taxi, bus, sedan, suv]) => {
    loaded.pylon = pylon; loaded.pine = pine; loaded.sakura = sakura; loaded.cliff = cliff;
    loaded.spire = spire; loaded.towerA = towerA; loaded.boulder = boulder; loaded.rail = rail;
    loaded.ready = true;

    // Attach custom Blender skyscrapers + split-top Seoul Spire!
    const sp = spire.clone(true); sp.position.set(122, -2.0, -155); skylineGrp.add(sp);
    for (let i = 0; i < 7; i++) {
      const tw = towerA.clone(true);
      tw.position.set(102 + (i % 3) * 28, -2.0, -210 + i * 42);
      tw.scale.setScalar(0.85 + (i % 3) * 0.25);
      tw.rotation.y = (i * 0.5);
      skylineGrp.add(tw);
    }

    // Attach high-detail Blender props to all 28 track chunks!
    chunks.forEach((ch, i) => attachBlenderPropsToChunk(ch, i));

    // Attach real Korean GLB vehicles!
    const mapCar = { taxi, bus, sedan, suv, police: sedan };
    traffic.forEach(c => {
      while (c.mesh.children.length) c.mesh.remove(c.mesh.children[0]);
      c.mesh.add(buildRealCar(mapCar[c.kind] || sedan, c.kind));
    });
  }).catch(err => console.warn('ASSET_LOAD_WARN:', err));

  function update(dt, t, playerS, playerFrame) {
    const curChunk = Math.floor(playerS / CHUNK_LEN);
    const minKeep = curChunk - 4;
    let maxIdx = -99999;
    chunks.forEach(ch => { if (ch.chunkIdx > maxIdx) maxIdx = ch.chunkIdx; });
    chunks.forEach(ch => { if (ch.chunkIdx < minKeep) { maxIdx += 1; populateChunk(ch, maxIdx); } });

    mtnGrp.position.set(playerFrame.pos.x, 0, playerFrame.pos.z);
    skylineGrp.position.set(playerFrame.pos.x, 0, playerFrame.pos.z + 10);
    mist.grp.position.set(playerFrame.pos.x + Math.sin(t * 0.12) * 8, 0, playerFrame.pos.z);

    traffic.forEach((c, i) => {
      c.s += c.speed * dt;
      if (c.s < playerS - 22 || c.s > playerS + 320) {
        c.s = playerS + 190 + (i % 4) * 32 + Math.random() * 20;
        c.nearMissed = false;
      }
      placeOnTrack(c.mesh, c.s, c.u, 0);
    });
    boostPads.forEach((p, i) => {
      if (p.s < playerS - 14) { p.s = playerS + 220 + Math.random() * 48; p.lane = LANE_CENTERS[(Math.floor(t * 10) + i) % 3]; p.hit = false; }
      placeOnTrack(p.mesh, p.s, p.lane, 0.045);
    });
    ramps.forEach((r, i) => {
      if (r.s < playerS - 16) { r.s = playerS + 260 + Math.random() * 55; r.lane = LANE_CENTERS[(i + Math.floor(playerS / 80)) % 3]; r.hit = false; }
      placeOnTrack(r.mesh, r.s, r.lane, 0.0);
    });
    cones.forEach((cn, i) => {
      if (cn.s < playerS - 14) { cn.s = playerS + 195 + Math.random() * 45; cn.lane = LANE_CENTERS[(i + Math.floor(playerS / 35)) % 3]; cn.smashed = false; cn.mesh.visible = true; }
      if (!cn.smashed) placeOnTrack(cn.mesh, cn.s, cn.lane, 0);
    });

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

  return { traffic, boostPads, ramps, cones, reset, update, applyMood, placeOnTrack, readyPromise };
}
