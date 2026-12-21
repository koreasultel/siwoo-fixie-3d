// =========================================================================
// SIWOO FIXIE 3D — 양천구 신월동 · 목동센트럴아이파크위브 · 안양천/한강 Open-World v3
// Full C-Tier Expansion:
//   - 300m x 300m (5x5 Avenues) + Inner Cross-Alleys through all 4 Core Blocks
//   - Red Urethane Anyangcheon/Han-River Bike Highway + Rideable Arched Overpass
//   - 6715 Bus Depot, Singok Market Arcade, Seoseoul Lake Park, Gyenam Park,
//     Elementary School 30 Zone, Siwoo Fixie Shop Plaza & Bike Racks
//   - Hundreds of Instanced Props (Bollards, Benches, Planters, Utility Poles +
//     Overhead Wires, Awnings, Rooftop AC/Water Tanks, Manholes, Speed Bumps,
//     Cafe Umbrellas, Bus Shelters, Street Trees & Lamps)
//   - 14 Moving Traffic Cars + 14 Real GLB Parked Cars + 9 Rotating Missions
// =========================================================================

export function createSeoulGtaWorld(THREE, rideWorld, deps) {
  const {
    hanPanoTex,
    policeSirenLight,
    isMobile,
  } = deps;

  const LIMIT_MIN_X = -148.5;
  const LIMIT_MAX_X =  154.6;
  const LIMIT_MIN_Z = -148.5;
  const LIMIT_MAX_Z =  148.5;
  const ROAD_CENTERS = [-144, -72, 0, 72, 144];
  const ROAD_HALF_W = 5.4;
  const LANE_OFFSET = 2.7;
  const BIKE_HWY_X = 152.8;
  const BIKE_HWY_HALF_W = 2.85;
  const OVERPASS_HALF_Z = 44.0;
  const OVERPASS_PEAK_Y = 2.25;

  const colliders = [];
  const jumpRamps = [];
  let carSpeedCd = 0;
  const trafficLights = [];
  const fountainJets = [];
  const trafficCars = [];
  const parkedCarSlots = [];
  const buildingBlocks = [];
  const alleyRects = [];
  const parkRects = [];
  let lakeWaterTex = null;
  let trafficPhaseTimer = 0;
  let ewGreenState = 'green';
  let nsGreenState = 'red';
  let lastEwState = '';
  let lastNsState = '';
  let isRaining = false;
  let curTimeMode = 'night';

  // ---- Dynamic Rain Streaks (Single-Draw-Call LineSegments drifting around player!) ----
  const RAIN_COUNT = 820;
  const rainPos = new Float32Array(RAIN_COUNT * 6);
  const rainSeeds = new Float32Array(RAIN_COUNT * 4);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainSeeds[i * 4 + 0] = (Math.random() - 0.5) * 44; // ox
    rainSeeds[i * 4 + 1] = Math.random() * 18;          // oy
    rainSeeds[i * 4 + 2] = (Math.random() - 0.5) * 44; // oz
    rainSeeds[i * 4 + 3] = 16 + Math.random() * 9;      // fall speed
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: '#cbd5e1', transparent: true, opacity: 0.56, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  rideWorld.add(rainLines);

  // ---- Smooth Terrain Elevation (Rideable Anyangcheon/Han-River Bike Overpass!) ----
  function getGroundHeight(x, z, curY = null) {
    if (Math.abs(x - BIKE_HWY_X) <= BIKE_HWY_HALF_W + 0.55 && Math.abs(z) < OVERPASS_HALF_Z) {
      const h = 0.5 * (1 + Math.cos(Math.PI * (z / OVERPASS_HALF_Z))) * OVERPASS_PEAK_Y;
      // Prevent side-teleporting up onto the mid-span bridge when riding underneath on flat road
      if (curY !== null && Math.abs(h - curY) > 1.35) return 0;
      return h;
    }
    return 0;
  }

  // ---- 0. NEIGHBORHOOD DELIVERY / CHECK-IN MISSIONS (9 Rotating Checkpoints!) ----
  const MISSIONS = [
    { key: 'station', name: '신정네거리역', x:  -9.0,  z:    2.7, reward: 300 },
    { key: 'ipark',   name: '아이파크정문', x: -36.0,  z:  -12.0, reward: 300 },
    { key: 'shop',    name: '시우픽시샵',   x: -52.0,  z:  -11.5, reward: 350 },
    { key: 'market',  name: '신곡시장골목', x: -36.0,  z:   36.0, reward: 350 },
    { key: 'park',    name: '계남공원광장', x:  36.0,  z:   36.0, reward: 350 },
    { key: 'lake',    name: '서서울호수',   x:   0.0,  z: -146.7, reward: 450 },
    { key: 'hangang', name: '한강육교정상', x: 152.8,  z:    0.0, reward: 500 },
    { key: 'bridge',  name: '목동방면강변', x: 152.8,  z:  -72.0, reward: 450 },
    { key: 'sport',   name: '신월체육공원', x: -108.0, z:   74.7, reward: 450 },
  ];
  let missionIdx = 0;
  let missionCooldown = 0;

  const beaconAlphaTex = (() => {
    const bc = document.createElement('canvas'); bc.width = 8; bc.height = 128;
    const bx = bc.getContext('2d');
    const bg = bx.createLinearGradient(0, 128, 0, 0);
    bg.addColorStop(0.00, '#e5e5e5');
    bg.addColorStop(0.32, '#808080');
    bg.addColorStop(0.75, '#181818');
    bg.addColorStop(0.90, '#000000');
    bg.addColorStop(1.00, '#000000');
    bx.fillStyle = bg; bx.fillRect(0, 0, 8, 128);
    const t = new THREE.CanvasTexture(bc);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  })();

  const missionGrp = new THREE.Group();
  const missionRing = new THREE.Mesh(
    new THREE.RingGeometry(1.55, 2.02, 32),
    new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide, transparent: true, opacity: 0.90, depthWrite: false, toneMapped: false })
  );
  missionRing.rotation.x = -Math.PI / 2;
  missionRing.position.y = 0.06;
  const missionCol = new THREE.Mesh(
    new THREE.CylinderGeometry(1.78, 1.78, 0.95, 28, 1, true),
    new THREE.MeshBasicMaterial({ color: '#facc15', alphaMap: beaconAlphaTex, transparent: true, opacity: 0.34, side: THREE.FrontSide, depthWrite: false, toneMapped: false })
  );
  missionCol.position.y = 0.49;
  const missionPin = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 0.66, 4),
    new THREE.MeshBasicMaterial({ color: '#facc15', toneMapped: false })
  );
  missionPin.rotation.x = Math.PI;
  missionPin.position.y = 2.75;
  missionGrp.add(missionRing, missionCol, missionPin);
  missionGrp.position.set(MISSIONS[0].x, getGroundHeight(MISSIONS[0].x, MISSIONS[0].z), MISSIONS[0].z);
  rideWorld.add(missionGrp);

  // ---- 1. LOAD REAL PHOTO-SCANNED PBR ASPHALT, LEAFY TREE ALPHA & KOREAN FACADES ----
  const texLoader = new THREE.TextureLoader();
  function loadTex(url, rx = 1, ry = 1, isColor = true) {
    const t = texLoader.load(url);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = isMobile ? 4 : 8;
    return t;
  }

  const asphaltDiff  = loadTex('assets/textures/seoul_asphalt_diff.webp', 46, 2.2, true);
  const asphaltNrm   = loadTex('assets/textures/seoul_asphalt_nrm.webp',  46, 2.2, false);
  const asphaltRough = loadTex('assets/textures/seoul_asphalt_rough.webp', 46, 2.2, false);

  const treeLeafTex  = texLoader.load('assets/textures/seoul_tree_leaf.webp');
  treeLeafTex.colorSpace = THREE.SRGBColorSpace;
  treeLeafTex.anisotropy = isMobile ? 2 : 4;

  const storefrontCol = loadTex('assets/textures/seoul_storefront.webp', 1, 1, true);
  const storefrontEm  = loadTex('assets/textures/seoul_storefront_em.webp', 1, 1, true);
  const commUpperCol  = loadTex('assets/textures/seoul_comm_upper.webp', 1, 1, true);
  const commUpperEm   = loadTex('assets/textures/seoul_comm_upper_em.webp', 1, 1, true);
  const iparkCol      = loadTex('assets/textures/ipark_facade.webp', 1, 2, true);
  const iparkEm       = loadTex('assets/textures/ipark_facade_em.webp', 1, 2, true);

  function makeBuildingMat(colTex, emTex, rx, ry, emInt = 0.88, tint = '#ffffff') {
    const c = colTex.clone(); c.needsUpdate = true; c.repeat.set(rx, ry);
    const e = emTex.clone();  e.needsUpdate = true; e.repeat.set(rx, ry);
    return new THREE.MeshStandardMaterial({
      map: c,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: e,
      emissiveIntensity: emInt,
      color: new THREE.Color(tint),
      roughness: 0.78,
      metalness: 0.08,
    });
  }

  const matStore2     = makeBuildingMat(storefrontCol, storefrontEm, 1.0, 1.0, 0.98, '#eef2f7');
  const matStore3     = makeBuildingMat(storefrontCol, storefrontEm, 1.5, 1.0, 0.98, '#eef2f7');
  const matComm2x2    = makeBuildingMat(commUpperCol, commUpperEm, 1.5, 1.25, 0.86, '#cbd5e1');
  const matComm3x2    = makeBuildingMat(commUpperCol, commUpperEm, 2.0, 1.5, 0.86, '#d6cfc7');
  const matCommBrick  = makeBuildingMat(commUpperCol, commUpperEm, 1.5, 1.0, 0.86, '#c4a89d');
  const matIparkTower = makeBuildingMat(iparkCol, iparkEm, 2.0, 2.5, 0.94, '#dce3ec');
  const matIparkSide  = makeBuildingMat(iparkCol, iparkEm, 1.0, 2.5, 0.90, '#c5d0de');
  const buildingEmMats = [
    { m: matStore2, night: 0.98 }, { m: matStore3, night: 0.98 },
    { m: matComm2x2, night: 0.86 }, { m: matComm3x2, night: 0.86 }, { m: matCommBrick, night: 0.86 },
    { m: matIparkTower, night: 0.94 }, { m: matIparkSide, night: 0.90 },
  ];
  const matRoofDark   = new THREE.MeshStandardMaterial({ color: '#111620', roughness: 0.92, metalness: 0.06 });

  const sidewalkTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#2d333d'; x.fillRect(0, 0, 256, 256);
    for (let gy = 0; gy < 256; gy += 32) {
      for (let gx = 0; gx < 256; gx += 32) {
        const v = 38 + ((gx * 7 + gy * 13) % 14);
        x.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
        x.fillRect(gx + 1, gy + 1, 30, 30);
      }
    }
    x.strokeStyle = 'rgba(10,14,20,0.55)'; x.lineWidth = 2;
    for (let g = 0; g <= 256; g += 32) {
      x.beginPath(); x.moveTo(g, 0); x.lineTo(g, 256); x.stroke();
      x.beginPath(); x.moveTo(0, g); x.lineTo(256, g); x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(8, 8);
    t.anisotropy = isMobile ? 2 : 4;
    return t;
  })();

  // Authentic Seoul Red Urethane Bike Highway Texture
  const bikePathTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#6c2626'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      const shade = 86 + (i * 19) % 36;
      x.fillStyle = `rgba(${shade}, ${Math.round(shade * 0.34)}, ${Math.round(shade * 0.34)}, 0.45)`;
      x.fillRect((i * 73) % 256, (i * 137) % 256, 3, 3);
    }
    // Side crisp white edge lines & dashed yellow/white centerline
    x.fillStyle = 'rgba(241,245,249,0.82)';
    x.fillRect(8, 0, 8, 256); x.fillRect(240, 0, 8, 256);
    x.fillStyle = 'rgba(253,224,71,0.82)';
    x.fillRect(124, 18, 8, 92); x.fillRect(124, 146, 8, 92);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 24);
    t.anisotropy = isMobile ? 2 : 4;
    return t;
  })();

  // Alley Cobble / Darker Korean Backstreet Asphalt (uses real asphalt texture!)
  const alleyAsp = asphaltDiff.clone(); alleyAsp.needsUpdate = true; alleyAsp.repeat.set(8, 1.5);
  const alleyMat = new THREE.MeshStandardMaterial({
    map: alleyAsp, color: '#383f4a', roughness: 0.90, metalness: 0.05,
  });

  // Stripped Awning Texture helper
  function makeAwningMat(colA, colB) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const x = c.getContext('2d');
    for (let i = 0; i < 8; i++) {
      x.fillStyle = i % 2 === 0 ? colA : colB;
      x.fillRect(i * 16, 0, 16, 64);
    }
    x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(0, 52, 128, 12);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping; t.repeat.set(2, 1);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.72, metalness: 0.05 });
  }
  const awningRedMat   = makeAwningMat('#991b1b', '#e2e8f0');
  const awningBlueMat  = makeAwningMat('#1e3a8a', '#dbeafe');
  const awningGreenMat = makeAwningMat('#065f46', '#d1fae5');

  const matSidewalk    = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.86, metalness: 0.05 });
  const matCurb        = new THREE.MeshStandardMaterial({ color: '#5b6472', roughness: 0.82, metalness: 0.06 });
  const matPole        = new THREE.MeshStandardMaterial({ color: '#27313f', metalness: 0.78, roughness: 0.34 });
  const matSteel       = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.25 });
  const matWood        = new THREE.MeshStandardMaterial({ color: '#6b472b', roughness: 0.86, metalness: 0.04 });
  const matConcrete    = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.88, metalness: 0.06 });
  const matGlassCanopy = new THREE.MeshStandardMaterial({ color: '#1b3a5c', roughness: 0.14, metalness: 0.65, transparent: true, opacity: 0.72 });
  const matParkGrass   = new THREE.MeshStandardMaterial({ color: '#0d2216', roughness: 0.96, metalness: 0.02 });
  const matAcMetal     = new THREE.MeshStandardMaterial({ color: '#8f9aa8', roughness: 0.56, metalness: 0.45 });
  const matTankBlue    = new THREE.MeshStandardMaterial({ color: '#1e4e79', roughness: 0.42, metalness: 0.25 });
  const matManhole     = new THREE.MeshStandardMaterial({ color: '#1d222b', roughness: 0.68, metalness: 0.65 });
  const matBollardBand = new THREE.MeshBasicMaterial({ color: '#facc15', toneMapped: false });
  const matBikeRed     = new THREE.MeshStandardMaterial({ map: bikePathTex, roughness: 0.82, metalness: 0.04 });
  const matSchoolRed   = new THREE.MeshStandardMaterial({ color: '#7c2424', roughness: 0.88, metalness: 0.02, transparent: true, opacity: 0.76 });
  const matSpeedBump   = new THREE.MeshStandardMaterial({ color: '#d4a017', roughness: 0.72, metalness: 0.08 });
  const matLampWarm    = new THREE.MeshBasicMaterial({ color: '#fef08a', toneMapped: false });
  const matLampCool    = new THREE.MeshBasicMaterial({ color: '#e0f2fe', toneMapped: false });
  const matWire        = new THREE.MeshBasicMaterial({ color: '#0b0e14' });

  function makeLightPoolMat(rgb, alpha = 0.18) {
    const pc = document.createElement('canvas');
    pc.width = 128; pc.height = 128;
    const px = pc.getContext('2d');
    const pg = px.createRadialGradient(64, 64, 4, 64, 64, 64);
    pg.addColorStop(0, `rgba(${rgb}, ${alpha})`);
    pg.addColorStop(0.50, `rgba(${rgb}, ${alpha * 0.32})`);
    pg.addColorStop(1, `rgba(${rgb}, 0.0)`);
    px.fillStyle = pg; px.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(pc);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  }
  const warmPoolMeshMats = [];
  const warmPoolMat  = makeLightPoolMat('253, 212, 128', 0.19);
  const coolPoolMat  = makeLightPoolMat('145, 205, 255', 0.16);
  const shopSpillMat = makeLightPoolMat('255, 224, 165', 0.24);
  const carBeamMat   = makeLightPoolMat('254, 249, 195', 0.28);
  warmPoolMeshMats.push(warmPoolMat, coolPoolMat, shopSpillMat);

  function makeSignMat(text, subText, bgHex, fgHex, borderHex, w = 256, h = 128, vertical = false, emissiveBloom = false) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = bgHex;
    x.fillRect(0, 0, w, h);
    if (borderHex) {
      x.strokeStyle = borderHex;
      x.lineWidth = Math.max(4, Math.min(w, h) * 0.055);
      x.strokeRect(4, 4, w - 8, h - 8);
    }
    x.fillStyle = fgHex;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    if (vertical) {
      const chars = [...text];
      const fs = Math.min(w * 0.68, (h - 24) / Math.max(1, chars.length) * 0.88);
      x.font = `900 ${Math.round(fs)}px "Malgun Gothic", "Pretendard", sans-serif`;
      const step = (h - 24) / Math.max(1, chars.length);
      chars.forEach((ch, idx) => x.fillText(ch, w * 0.5, 12 + step * (idx + 0.5)));
    } else if (subText) {
      x.font = `900 ${Math.round(h * 0.31)}px "Malgun Gothic", "Pretendard", sans-serif`;
      x.fillText(text, w * 0.5, h * 0.36);
      x.fillStyle = borderHex || '#fde047';
      x.font = `800 ${Math.round(h * 0.21)}px "Malgun Gothic", "Pretendard", sans-serif`;
      x.fillText(subText, w * 0.5, h * 0.72);
    } else {
      x.font = `900 ${Math.round(h * 0.44)}px "Malgun Gothic", "Pretendard", sans-serif`;
      x.fillText(text, w * 0.5, h * 0.52);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = isMobile ? 2 : 4;
    return new THREE.MeshBasicMaterial({ map: tex, toneMapped: !emissiveBloom });
  }

  // ---- Shared InstancedMesh Batching Queues ----
  const tmpDummy = new THREE.Object3D();
  const carShadowMeshes = [];
  function buildInstanced(geo, mat, matrices, castShadow = false, receiveShadow = false) {
    if (!matrices.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) im.setMatrixAt(i, matrices[i]);
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = castShadow;
    im.receiveShadow = receiveShadow;
    rideWorld.add(im);
    return im;
  }
  function pushMat(arr, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    tmpDummy.position.set(x, y, z);
    tmpDummy.rotation.set(rx, ry, rz);
    tmpDummy.scale.set(sx, sy, sz);
    tmpDummy.updateMatrix();
    arr.push(tmpDummy.matrix.clone());
  }

  const trunkMats = [], branchMats = [], leafMats = [];
  const lampPoleMats = [], lampArmMats = [], lampHeadWarmMats = [], lampHeadCoolMats = [], poolWarmMats = [], poolCoolMats = [];
  const bollardBodyMats = [], bollardBandMats = [];
  const benchSeatMats = [], benchLegMats = [];
  const planterBoxMats = [], bushLeafMats = [];
  const utilPoleMats = [], wireMats = [];
  const acUnitMats = [], waterTankMats = [];
  const manholeMats = [], speedBumpMats = [];
  const awningRedMats = [], awningBlueMats = [], awningGreenMats = [];
  const bulbWarmMats = [];
  const rackMats = [];
  const treeParent = new THREE.Object3D();
  const childObj = new THREE.Object3D();

  const leafLayers = [
    [0.0, 3.55, 0.0, 1.15, 0.15, 0.0],
    [0.0, 3.55, 0.0, 1.15, 0.15, Math.PI / 2],
    [0.65, 3.15, 0.35, 0.95, 0.35, 0.5],
    [-0.65, 3.20, -0.30, 0.95, -0.32, 1.8],
    [0.35, 3.10, -0.68, 0.92, 0.28, 2.7],
    [-0.42, 3.15, 0.62, 0.92, -0.25, 3.9],
    [0.0, 4.10, 0.15, 0.88, 0.42, 0.8],
    [0.0, 4.10, -0.15, 0.88, -0.42, 2.4],
  ];
  function queueTree(tx, tz, baseY = 0.16) {
    pushMat(trunkMats, tx, baseY + 1.42, tz);
    [[0.42, 0.3], [-0.45, 2.4], [0.38, 4.4]].forEach(([tilt, yaw]) => {
      pushMat(branchMats, tx + Math.cos(yaw) * 0.32, baseY + 2.75, tz + Math.sin(yaw) * 0.32, Math.sin(yaw) * tilt, yaw, -Math.cos(yaw) * tilt);
    });
    const seed = Math.abs(Math.sin(tx * 12.9898 + tz * 78.233)) * 6.28;
    leafLayers.forEach(([px, py, pz, sc, rx, ry]) => {
      pushMat(leafMats, tx + px, baseY + py, tz + pz, rx, ry + seed, rx * 0.5, sc, sc, sc);
    });
  }

  function queueLamp(lx, lz, rotY, warm, baseY = 0.16) {
    treeParent.position.set(lx, baseY, lz);
    treeParent.rotation.set(0, rotY, 0);
    treeParent.scale.set(1, 1, 1);
    treeParent.updateMatrixWorld(true);
    const addLocal = (arr, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
      childObj.position.set(x, y, z);
      childObj.rotation.set(rx, ry, rz);
      childObj.scale.set(sx, sy, sz);
      childObj.updateMatrix();
      arr.push(new THREE.Matrix4().multiplyMatrices(treeParent.matrixWorld, childObj.matrix));
    };
    addLocal(lampPoleMats, 0, 2.8, 0);
    addLocal(lampArmMats, 0, 5.5, 0.82);
    addLocal(warm ? lampHeadWarmMats : lampHeadCoolMats, 0, 5.44, 1.48);
    addLocal(warm ? poolWarmMats : poolCoolMats, 0, 0.03, 2.2, -Math.PI / 2, 0, 0, 8.2, 6.8, 1);
  }

  function queueBollard(bx, bz, baseY = 0.16) {
    pushMat(bollardBodyMats, bx, baseY + 0.36, bz);
    pushMat(bollardBandMats, bx, baseY + 0.58, bz);
  }

  function queueBench(bx, bz, rotY = 0, baseY = 0.16) {
    treeParent.position.set(bx, baseY, bz);
    treeParent.rotation.set(0, rotY, 0);
    treeParent.updateMatrixWorld(true);
    const addL = (arr, x, y, z, sx = 1, sy = 1, sz = 1) => {
      childObj.position.set(x, y, z); childObj.rotation.set(0, 0, 0); childObj.scale.set(sx, sy, sz); childObj.updateMatrix();
      arr.push(new THREE.Matrix4().multiplyMatrices(treeParent.matrixWorld, childObj.matrix));
    };
    addL(benchSeatMats, 0, 0.44, 0, 1.75, 0.08, 0.48);
    addL(benchSeatMats, 0, 0.72, -0.20, 1.75, 0.28, 0.07);
    addL(benchLegMats, -0.68, 0.22, 0, 0.08, 0.44, 0.44);
    addL(benchLegMats,  0.68, 0.22, 0, 0.08, 0.44, 0.44);
  }

  function queuePlanter(px, pz, rotY = 0, baseY = 0.16) {
    pushMat(planterBoxMats, px, baseY + 0.26, pz, 0, rotY, 0);
    pushMat(bushLeafMats, px, baseY + 0.68, pz, 0.1, rotY + 0.3, 0, 1.25, 0.85, 1.0);
    pushMat(bushLeafMats, px, baseY + 0.72, pz, -0.1, rotY + 1.8, 0, 1.25, 0.85, 1.0);
  }

  function queueBikeRack(rx, rz, rotY = 0, baseY = 0.16) {
    treeParent.position.set(rx, baseY, rz);
    treeParent.rotation.set(0, rotY, 0);
    treeParent.updateMatrixWorld(true);
    for (let k = -1; k <= 1; k++) {
      childObj.position.set(k * 0.78, 0.36, 0);
      childObj.rotation.set(0, 0, 0);
      childObj.scale.set(0.06, 0.72, 0.56);
      childObj.updateMatrix();
      rackMats.push(new THREE.Matrix4().multiplyMatrices(treeParent.matrixWorld, childObj.matrix));
    }
  }

  function queueWireSpan(x1, z1, x2, z2, y = 7.4) {
    const mx = (x1 + x2) * 0.5, mz = (z1 + z2) * 0.5;
    const len = Math.hypot(x2 - x1, z2 - z1);
    const yaw = Math.atan2(-(z2 - z1), x2 - x1);
    pushMat(wireMats, mx, y, mz, 0, yaw, 0, len, 0.045, 0.045);
    pushMat(wireMats, mx, y - 0.35, mz, 0, yaw, 0, len, 0.035, 0.035);
  }

  // ---- 2. PROCEDURAL ATMOSPHERIC SKY DOME (SUN/MOON DISC, DRIFTING CLOUDS, STARS) ----
  const SUN_DIRS = {
    day:    new THREE.Vector3( 0.72, 0.36, -0.59).normalize(),
    sunset: new THREE.Vector3( 0.22, 0.11, -0.97).normalize(),
    night:  new THREE.Vector3( 0.58, 0.62, -0.52).normalize(),
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    uniforms: {
      uTime:         { value: 0 },
      uTopColor:     { value: new THREE.Color('#020714') },
      uMidColor:     { value: new THREE.Color('#0b1b38') },
      uHorizonColor: { value: new THREE.Color('#1f2f4d') },
      uSunDir:       { value: SUN_DIRS.night.clone() },
      uSunColor:     { value: new THREE.Color('#dbeafe') },
      uSunSize:      { value: 0.9991 },
      uHaloPower:    { value: 18.0 },
      uHaloGain:     { value: 0.28 },
      uCloudLit:     { value: new THREE.Color('#2d4368') },
      uCloudShade:   { value: new THREE.Color('#081022') },
      uCloudAlpha:   { value: 0.26 },
      uStarsAlpha:   { value: 0.85 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;
      uniform float uTime, uSunSize, uHaloPower, uHaloGain, uCloudAlpha, uStarsAlpha;
      uniform vec3 uTopColor, uMidColor, uHorizonColor, uSunDir, uSunColor, uCloudLit, uCloudShade;
      varying vec3 vWorldDir;

      float h21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = h21(i), b = h21(i + vec2(1.0, 0.0));
        float c = h21(i + vec2(0.0, 1.0)), d = h21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.52;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.04;
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float up = clamp(dir.y, 0.0, 1.0);
        // Smooth 3-band atmospheric sky gradient matching horizon fog seamlessly
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.30, up));
        col = mix(col, uTopColor, smoothstep(0.24, 0.88, up));

        // Mie scattering glow + crisp glowing sun / moon disc (safe pow() base >= 0.0001 prevents Exynos/Adreno NaN!)
        float sDot = max(dot(dir, normalize(uSunDir)), 0.0001);
        col += uSunColor * pow(sDot, max(uHaloPower, 1.0)) * uHaloGain;
        col += uSunColor * pow(sDot, 160.0) * (uHaloGain * 1.45);
        float disc = smoothstep(uSunSize - 0.0005, uSunSize + 0.0002, sDot);
        col += uSunColor * disc * 1.55;

        // Faint twinkling night stars
        if (uStarsAlpha > 0.01 && dir.y > 0.06) {
          vec2 sp = floor((dir.xz / (dir.y + 0.25)) * 180.0);
          float sr = h21(sp);
          if (sr > 0.992) {
            float tw = 0.55 + 0.45 * sin(uTime * (2.0 + sr * 4.0) + sr * 60.0);
            col += vec3(0.82, 0.90, 1.0) * tw * uStarsAlpha * smoothstep(0.06, 0.28, dir.y);
          }
        }

        // Layered drifting sunlit clouds (upper hemisphere only for fast mobile FPS)
        if (uCloudAlpha > 0.01 && dir.y > 0.018) {
          vec2 uv = (dir.xz / (dir.y + 0.16)) * 1.15;
          vec2 drift = vec2(uTime * 0.012, uTime * 0.004);
          float n1 = fbm(uv + drift);
          float n2 = fbm(uv * 2.1 - drift * 1.35 + vec2(4.2, -1.7));
          float density = smoothstep(0.47, 0.78, n1 * 0.72 + n2 * 0.34);
          float lit = clamp(0.28 + 0.72 * pow(sDot, 3.0) + (n1 - n2) * 0.38, 0.0, 1.0);
          vec3 cCol = mix(uCloudShade, uCloudLit, lit);
          cCol += uSunColor * pow(sDot, 6.0) * 0.22;
          float horizonFade = smoothstep(0.018, 0.17, dir.y);
          col = mix(col, cCol, density * uCloudAlpha * horizonFade);
        }

        gl_FragColor = vec4(clamp(col, 0.0, 4.0), 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 20), skyMat);
  skyDome.renderOrder = -10;
  rideWorld.add(skyDome);

  const panoCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(315, 315, 118, 48, 1, true),
    new THREE.MeshBasicMaterial({ map: hanPanoTex, color: '#8da2be', side: THREE.BackSide, fog: false, transparent: true, opacity: 0.85 })
  );
  panoCyl.rotation.y = -Math.PI * 0.42;
  panoCyl.position.set(0, 20, 0);
  rideWorld.add(panoCyl);

  // ---- 3. 5x5 SEOUL PBR ASPHALT AVENUES + INSTANCED MARKINGS ----
  const groundBase = new THREE.Mesh(
    new THREE.PlaneGeometry(760, 760),
    new THREE.MeshStandardMaterial({ color: '#0c1017', roughness: 0.94, metalness: 0.02 })
  );
  groundBase.rotation.x = -Math.PI / 2;
  groundBase.position.y = -0.04;
  groundBase.receiveShadow = true;
  rideWorld.add(groundBase);

  const roadMatEW = new THREE.MeshStandardMaterial({
    map: asphaltDiff, normalMap: asphaltNrm, normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: asphaltRough, color: new THREE.Color('#474d57'), roughness: 0.78, metalness: 0.06,
  });

  const aspDiffNS = asphaltDiff.clone(); aspDiffNS.needsUpdate = true; aspDiffNS.repeat.set(2.2, 46);
  const aspNrmNS  = asphaltNrm.clone();  aspNrmNS.needsUpdate = true;  aspNrmNS.repeat.set(2.2, 46);
  const aspRghNS  = asphaltRough.clone(); aspRghNS.needsUpdate = true; aspRghNS.repeat.set(2.2, 46);
  const roadMatNS = new THREE.MeshStandardMaterial({
    map: aspDiffNS, normalMap: aspNrmNS, normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: aspRghNS, color: new THREE.Color('#474d57'), roughness: 0.78, metalness: 0.06,
  });

  const yellowLineMat = new THREE.MeshStandardMaterial({ color: '#d4a024', roughness: 0.88, metalness: 0.02, transparent: true, opacity: 0.78 });
  const whiteLineMat  = new THREE.MeshStandardMaterial({ color: '#cfd6e0', roughness: 0.88, metalness: 0.02, transparent: true, opacity: 0.68 });
  const yellowMats = [];
  const whiteMats  = [];

  const ROAD_TOTAL_LEN = 304;
  const SEG_MIDS = [-108, -36, 36, 108];

  ROAD_CENTERS.forEach(cz => {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_TOTAL_LEN, ROAD_HALF_W * 2), roadMatEW);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.002, cz);
    road.receiveShadow = true;
    rideWorld.add(road);

    SEG_MIDS.forEach(midX => {
      [-0.13, 0.13].forEach(offZ => pushMat(yellowMats, midX, 0.009, cz + offZ, -Math.PI / 2, 0, 0, 54, 0.10, 1));
      [-LANE_OFFSET, LANE_OFFSET].forEach(laneOff => {
        for (let dx = -24; dx <= 24; dx += 6.0) {
          pushMat(whiteMats, midX + dx, 0.009, cz + laneOff, -Math.PI / 2, 0, 0, 2.5, 0.12, 1);
        }
      });
      pushMat(manholeMats, midX + 12, 0.013, cz + (midX % 24 === 0 ? 1.8 : -1.8), -Math.PI / 2, 0, 0);
    });
  });

  ROAD_CENTERS.forEach(cx => {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF_W * 2, ROAD_TOTAL_LEN), roadMatNS);
    road.rotation.x = -Math.PI / 2;
    road.position.set(cx, 0.004, 0);
    road.receiveShadow = true;
    rideWorld.add(road);

    SEG_MIDS.forEach(midZ => {
      [-0.13, 0.13].forEach(offX => pushMat(yellowMats, cx + offX, 0.010, midZ, -Math.PI / 2, 0, 0, 0.10, 54, 1));
      [-LANE_OFFSET, LANE_OFFSET].forEach(laneOff => {
        for (let dz = -24; dz <= 24; dz += 6.0) {
          pushMat(whiteMats, cx + laneOff, 0.010, midZ + dz, -Math.PI / 2, 0, 0, 0.12, 2.5, 1);
        }
      });
      pushMat(manholeMats, cx + (midZ % 24 === 0 ? -1.8 : 1.8), 0.014, midZ - 14, -Math.PI / 2, 0, 0);
    });
  });

  // Elementary School Zone Red Tarmac + Speed Bumps (West Avenue near x=-72, z=-36)
  const schoolZonePatch = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 34), matSchoolRed);
  schoolZonePatch.rotation.x = -Math.PI / 2;
  schoolZonePatch.position.set(-72, 0.011, -36);
  schoolZonePatch.receiveShadow = true;
  rideWorld.add(schoolZonePatch);
  const schoolMark = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 6.2),
    makeSignMat('어린이보호 30', 'SCHOOL ZONE', '#7c2424', '#ffffff', '#fde047', 256, 192, false, false)
  );
  schoolMark.rotation.x = -Math.PI / 2; schoolMark.position.set(-72, 0.015, -36);
  rideWorld.add(schoolMark);
  [-22, -50].forEach(bz => pushMat(speedBumpMats, -72, 0.04, bz, 0, 0, 0, 9.8, 0.09, 1.1));

  // Bike Lane Red Accent Strips along Central East-West Avenue (z = 0)
  [-4.75, 4.75].forEach(oz => {
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(294, 1.15),
      new THREE.MeshStandardMaterial({ color: '#6b2323', roughness: 0.86, transparent: true, opacity: 0.78 })
    );
    strip.rotation.x = -Math.PI / 2; strip.position.set(0, 0.011, oz);
    rideWorld.add(strip);
  });

  const intDiff = asphaltDiff.clone(); intDiff.needsUpdate = true; intDiff.repeat.set(2.2, 2.2);
  const intNrm  = asphaltNrm.clone();  intNrm.needsUpdate = true;  intNrm.repeat.set(2.2, 2.2);
  const intMat  = new THREE.MeshStandardMaterial({
    map: intDiff, normalMap: intNrm, normalScale: new THREE.Vector2(0.7, 0.7),
    color: new THREE.Color('#434952'), roughness: 0.76, metalness: 0.06,
  });
  const intPatchMats = [];

  ROAD_CENTERS.forEach(ix => ROAD_CENTERS.forEach(iz => {
    pushMat(intPatchMats, ix, 0.006, iz, -Math.PI / 2, 0, 0, ROAD_HALF_W * 2 + 0.3, ROAD_HALF_W * 2 + 0.3, 1);
    const drawAllSides = Math.abs(ix) <= 72 && Math.abs(iz) <= 72;
    [-7.0, 7.0].forEach(ox => {
      if (ix + ox > -150 && ix + ox < 150) {
        for (let s = -4.0; s <= 4.01; s += 1.0) pushMat(whiteMats, ix + ox, 0.012, iz + s, -Math.PI / 2, 0, 0, 2.4, 0.42, 1);
      }
      if (drawAllSides) queueBollard(ix + ox * 0.92, iz + (ox > 0 ? 6.2 : -6.2));
    });
    [-7.0, 7.0].forEach(oz => {
      if (iz + oz > -150 && iz + oz < 150) {
        for (let s = -4.0; s <= 4.01; s += 1.0) pushMat(whiteMats, ix + s, 0.012, iz + oz, -Math.PI / 2, 0, 0, 0.42, 2.4, 1);
      }
      if (drawAllSides) queueBollard(ix + (oz > 0 ? -6.2 : 6.2), iz + oz * 0.92);
    });
  }));

  const unitPlaneGeo = new THREE.PlaneGeometry(1, 1);
  buildInstanced(unitPlaneGeo, yellowLineMat, yellowMats);
  buildInstanced(unitPlaneGeo, whiteLineMat,  whiteMats);
  buildInstanced(unitPlaneGeo, intMat,        intPatchMats);

  // ---- Traffic Light Gantries (Key Intersections) ----
  function addKoreanTrafficLightGantry(ix, iz, signMain, signSub) {
    const g = new THREE.Group();
    g.position.set(ix, 0, iz);
    const tlGroup = { ewR: [], ewY: [], ewG: [], nsR: [], nsY: [], nsG: [] };
    const boxMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.55, metalness: 0.5 });

    [
      { px: -6.5, pz: -6.5, rotY: 0, isEW: true },
      { px:  6.5, pz:  6.5, rotY: Math.PI, isEW: true },
      { px:  6.5, pz: -6.5, rotY: -Math.PI / 2, isEW: false },
      { px: -6.5, pz:  6.5, rotY:  Math.PI / 2, isEW: false },
    ].forEach((cfg, idx) => {
      const p = new THREE.Group();
      p.position.set(cfg.px, 0, cfg.pz);
      p.rotation.y = cfg.rotY;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.13, 5.8, 8), matPole);
      pole.position.y = 2.9;
      pole.castShadow = !isMobile;
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 6.0, 8), matPole);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(0, 5.4, 3.0);
      arm.castShadow = !isMobile;
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 1.36), boxMat);
      housing.position.set(0, 5.4, 4.0);
      const rM = new THREE.MeshBasicMaterial({ color: '#ef4444', toneMapped: false });
      const yM = new THREE.MeshBasicMaterial({ color: '#3b2e07', toneMapped: false });
      const gM = new THREE.MeshBasicMaterial({ color: '#0b3b1e', toneMapped: false });
      [-0.41, 0, 0.41].forEach((oz, li) => {
        const m = new THREE.Mesh(new THREE.CircleGeometry(0.135, 10), li === 0 ? rM : (li === 1 ? yM : gM));
        m.rotation.y = -Math.PI / 2; m.position.set(-0.15, 5.4, 4.0 + oz);
        p.add(m);
      });
      if (cfg.isEW) { tlGroup.ewR.push(rM); tlGroup.ewY.push(yM); tlGroup.ewG.push(gM); }
      else          { tlGroup.nsR.push(rM); tlGroup.nsY.push(yM); tlGroup.nsG.push(gM); }

      if (idx === 0 && signMain) {
        const sMat = makeSignMat(signMain, signSub, '#0f5132', '#ffffff', '#e2e8f0', 512, 160, false, false);
        const sb = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.90, 3.1), [matPole, sMat, matPole, matPole, matPole, matPole]);
        sb.position.set(0, 5.4, 1.8);
        p.add(sb);
      }
      p.add(pole, arm, housing);
      g.add(p);
    });
    rideWorld.add(g);
    trafficLights.push(tlGroup);
  }

  addKoreanTrafficLightGantry(0, 0,     '신정네거리역 · 신월로', '← 아이파크   안양천·한강 →');
  addKoreanTrafficLightGantry(-72, 0,   '신곡시장 · 양천초교', '↑ 서서울호수   신월로 →');
  addKoreanTrafficLightGantry(72, 0,    '안양천 · 한강 자전거길', '← 신정네거리   한강육교 →');
  addKoreanTrafficLightGantry(0, -72,   '목동센트럴 · 신정타워', '↑ 서서울호수   신정역 ↓');
  addKoreanTrafficLightGantry(0, 72,    '계남공원 · 6715차고지', '← 신월체육공원   한강 연결 →');
  addKoreanTrafficLightGantry(144, 0,   '한강자전거길 입구', '→ 붉은 전용도로 · 육교');
  addKoreanTrafficLightGantry(0, -144,  '서서울호수공원', '소리분수 야경 · 호수 산책로');

  // ---- 4. SIDEWALK BLOCKS, OPEN CORE CROSS-ALLEYS & BUILDING BUILDER ----
  function addSidewalkPad(cx, cz, w, d) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), matSidewalk);
    sw.position.set(cx, 0.08, cz);
    sw.receiveShadow = true;
    const curbRim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.14, d + 0.24), matCurb);
    curbRim.position.set(cx, 0.07, cz);
    curbRim.receiveShadow = true;
    rideWorld.add(curbRim, sw);
    buildingBlocks.push({ cx, cz, w, d });
  }

  // 4 Core Blocks split into 4 quadrants each with rideable 6.6m cross-alleys!
  [[-36, -36], [36, -36], [-36, 36], [36, 36]].forEach(([bx, bz]) => {
    [-16.9, 16.9].forEach(ox => [-16.9, 16.9].forEach(oz => addSidewalkPad(bx + ox, bz + oz, 27.2, 27.2)));
    const ewAlley = new THREE.Mesh(new THREE.PlaneGeometry(61.2, 6.8), alleyMat);
    ewAlley.rotation.x = -Math.PI / 2; ewAlley.position.set(bx, 0.008, bz); ewAlley.receiveShadow = true;
    const nsAlley = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 61.2), alleyMat);
    nsAlley.rotation.x = -Math.PI / 2; nsAlley.position.set(bx, 0.009, bz); nsAlley.receiveShadow = true;
    rideWorld.add(ewAlley, nsAlley);
    alleyRects.push({ cx: bx, cz: bz, w: 61.2, d: 6.8 }, { cx: bx, cz: bz, w: 6.8, d: 61.2 });

    // Utility poles + sagging alley wires strictly along sidewalk edges (NEVER blocking cross-alley!)
    [-22, -6.5, 6.5, 22].forEach(off => {
      pushMat(utilPoleMats, bx + off, 4.1, bz - 4.3);
      pushMat(utilPoleMats, bx - 4.3, 4.1, bz + off);
    });
    queueWireSpan(bx - 22, bz - 4.3, bx + 22, bz - 4.3, 7.6);
    queueWireSpan(bx - 4.3, bz - 22, bx - 4.3, bz + 22, 7.3);
    // Warm alley streetlamp at sidewalk corner
    queueLamp(bx + 4.3, bz + 4.3, Math.PI * 1.25, true);
  });

  // Outer 12 full blocks
  const outerBlockCoords = [
    [-108, -108], [-36, -108], [36, -108], [108, -108],
    [-108,  -36],                           [108,  -36],
    [-108,   36],                           [108,   36],
    [-108,  108], [-36,  108], [36,  108], [108,  108],
  ];
  outerBlockCoords.forEach(([bx, bz]) => addSidewalkPad(bx, bz, 61.0, 61.0));

  function addKoreanBuilding(cx, cz, w, d, upperH, opts = {}) {
    const {
      storeMat = matStore2,
      upperMat = matComm2x2,
      storeH = 3.9,
      signs = [],
      registerCollider = true,
      label = '건물',
      spillSide = null,
      awning = null, // 'red' | 'blue' | 'green'
      rooftop = true,
    } = opts;
    const g = new THREE.Group();
    g.position.set(cx, 0.16, cz);

    const groundMesh = new THREE.Mesh(new THREE.BoxGeometry(w, storeH, d), [
      storeMat, storeMat, matRoofDark, matRoofDark, storeMat, storeMat
    ]);
    groundMesh.position.y = storeH * 0.5;
    groundMesh.castShadow = true;
    groundMesh.receiveShadow = true;
    g.add(groundMesh);

    if (upperH > 0.5) {
      const upperMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, upperH, d + 0.08), [
        upperMat, upperMat, matRoofDark, matRoofDark, upperMat, upperMat
      ]);
      upperMesh.position.y = storeH + upperH * 0.5;
      upperMesh.castShadow = true;
      upperMesh.receiveShadow = true;
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.48, d + 0.24), matRoofDark);
      parapet.position.y = storeH + upperH + 0.24;
      g.add(upperMesh, parapet);
    }

    // Queue instanced Rooftop AC units & cylindrical water tank
    if (rooftop && w >= 9 && d >= 7) {
      const roofY = 0.16 + storeH + Math.max(0, upperH) + 0.48;
      pushMat(acUnitMats, cx - w * 0.25, roofY + 0.55, cz - d * 0.20);
      pushMat(acUnitMats, cx + w * 0.20, roofY + 0.55, cz + d * 0.15);
      if (upperH >= 6) pushMat(waterTankMats, cx + w * 0.28, roofY + 1.05, cz - d * 0.22);
    }

    // Striped 1st-floor shop awning
    if (awning && spillSide) {
      const arr = awning === 'red' ? awningRedMats : (awning === 'green' ? awningGreenMats : awningBlueMats);
      const awW = Math.min(w, d) * 0.85;
      if (spillSide === 'S') pushMat(arr, cx, 0.16 + 3.05, cz + d * 0.5 + 0.72, 0.36, 0, 0, awW, 0.12, 1.48);
      else if (spillSide === 'N') pushMat(arr, cx, 0.16 + 3.05, cz - d * 0.5 - 0.72, -0.36, 0, 0, awW, 0.12, 1.48);
      else if (spillSide === 'E') pushMat(arr, cx + w * 0.5 + 0.72, 0.16 + 3.05, cz, 0, Math.PI / 2, 0.36, awW, 0.12, 1.48);
      else pushMat(arr, cx - w * 0.5 - 0.72, 0.16 + 3.05, cz, 0, Math.PI / 2, -0.36, awW, 0.12, 1.48);
    }

    if (spillSide) {
      const sp = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.90, 4.4), shopSpillMat);
      sp.rotation.x = -Math.PI / 2;
      if (spillSide === 'S') sp.position.set(0, 0.02, d * 0.5 + 2.0);
      else if (spillSide === 'N') sp.position.set(0, 0.02, -d * 0.5 - 2.0);
      else if (spillSide === 'E') { sp.rotation.z = Math.PI / 2; sp.position.set(w * 0.5 + 2.0, 0.02, 0); }
      else { sp.rotation.z = Math.PI / 2; sp.position.set(-w * 0.5 - 2.0, 0.02, 0); }
      g.add(sp);
    }

    signs.forEach(s => {
      const isVert = !!s.vert;
      const sw = isVert ? 0.90 : (s.w || 3.8);
      const sh = isVert ? (s.h || 3.6) : (s.h || 1.05);
      const sd = 0.24;
      const sMat = makeSignMat(s.text, s.sub || '', s.bg || '#0f172a', s.fg || '#ffffff', s.border || s.fg, isVert ? 128 : 384, isVert ? 384 : 112, isVert, true);
      const sm = new THREE.Mesh(
        new THREE.BoxGeometry(isVert ? sd : sw, sh, isVert ? sw : sd),
        isVert ? [sMat, sMat, matPole, matPole, matPole, matPole] : [matPole, matPole, matPole, matPole, sMat, sMat]
      );
      const yPos = s.yOff ?? (isVert ? (storeH + Math.min(upperH * 0.55, 4.2)) : (storeH + 0.56));
      const al = s.along || 0;
      if (s.side === 'S') sm.position.set(al, yPos, d * 0.5 + (isVert ? sw * 0.55 : sd * 0.55));
      else if (s.side === 'N') { sm.position.set(al, yPos, -d * 0.5 - (isVert ? sw * 0.55 : sd * 0.55)); if (!isVert) sm.rotation.y = Math.PI; }
      else if (s.side === 'E') { sm.position.set(w * 0.5 + (isVert ? sw * 0.55 : sd * 0.55), yPos, al); sm.rotation.y = Math.PI / 2; }
      else { sm.position.set(-w * 0.5 - (isVert ? sw * 0.55 : sd * 0.55), yPos, al); sm.rotation.y = isVert ? Math.PI / 2 : -Math.PI / 2; }
      g.add(sm);
    });

    rideWorld.add(g);
    if (registerCollider) {
      colliders.push({ minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, label });
    }
  }

  function addIparkTower(tx, tz, w, d, h, dong) {
    const g = new THREE.Group();
    g.position.set(tx, 0.16, tz);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [matIparkSide, matIparkSide, matRoofDark, matRoofDark, matIparkTower, matIparkTower]);
    body.position.y = h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 1.3, d + 0.4), matRoofDark);
    crown.position.y = h + 0.65;
    crown.castShadow = true;
    const crownGlow = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.16, d + 0.5), new THREE.MeshBasicMaterial({ color: '#60a5fa', toneMapped: false }));
    crownGlow.position.y = h + 1.24;
    const ipLogo = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 1.5),
      makeSignMat(`IPARK · ${dong}`, '', '#0c1932', '#ffffff', '#38bdf8', 384, 96, false, true)
    );
    ipLogo.position.set(0, h - 1.2, d * 0.5 + 0.08);
    g.add(body, crown, crownGlow, ipLogo);
    rideWorld.add(g);
    colliders.push({ minX: tx - w * 0.5, maxX: tx + w * 0.5, minZ: tz - d * 0.5, maxZ: tz + d * 0.5, label: '아이파크 아파트' });
  }

  function addBusShelter(bx, bz, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(bx, 0.16, bz);
    g.rotation.y = rotY;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.14, 1.7), matSteel); roof.position.y = 2.48; roof.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.3, 0.08), matGlassCanopy); back.position.set(0, 1.28, -0.78);
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.4, 0.12), matPole); pL.position.set(-2.15, 1.2, -0.75);
    const pR = pL.clone(); pR.position.x = 2.15;
    const routeBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 0.95),
      makeSignMat('6715', '신월·목동·신정역', '#1d4ed8', '#fef08a', '#93c5fd', 256, 160, false, true)
    );
    routeBoard.position.set(1.2, 1.48, -0.70);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.09, 0.42), matWood); bench.position.set(-0.6, 0.46, -0.35);
    g.add(roof, back, pL, pR, routeBoard, bench);
    rideWorld.add(g);
  }

  function addCafeUmbrella(ux, uz, colHex = '#b91c1c') {
    const g = new THREE.Group();
    g.position.set(ux, 0.16, uz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.35, 6), matSteel); pole.position.y = 1.18;
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.28, 0.48, 8), new THREE.MeshStandardMaterial({ color: colHex, roughness: 0.72 })); canopy.position.y = 2.28;
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 10), matWood); tbl.position.y = 0.74;
    const st1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.44, 8), matPole); st1.position.set(-0.56, 0.22, 0);
    const st2 = st1.clone(); st2.position.x = 0.56;
    g.add(pole, canopy, tbl, st1, st2);
    rideWorld.add(g);
  }

  // ---- 5. NW CORE BLOCK: 목동센트럴아이파크위브 정문(통과 가능!) · 시우 픽시샵 마당 ----
  (() => {
    const gate = new THREE.Group();
    gate.position.set(-36, 0.16, -9.2);
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#2b3444', roughness: 0.44, metalness: 0.24 });
    const trimGold = new THREE.MeshBasicMaterial({ color: '#fde68a', toneMapped: false });
    const pillL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.4, 1.8), stoneMat); pillL.position.set(-5.2, 2.7, 0);
    const pillR = pillL.clone(); pillR.position.x = 5.2;
    const beam  = new THREE.Mesh(new THREE.BoxGeometry(13.2, 1.75, 2.1), stoneMat); beam.position.set(0, 5.5, 0);
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.10, 0.10), trimGold); ledStrip.position.set(0, 4.62, 1.08);
    const gateSignMat = makeSignMat('목동센트럴 아이파크위브', "MOKDONG CENTRAL IPARK WE'VE · 정문", '#0f172a', '#f8fafc', '#38bdf8', 768, 160, false, true);
    const gateBoard = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 1.42), gateSignMat); gateBoard.position.set(0, 5.5, 1.08);
    const gateBoardBack = gateBoard.clone(); gateBoardBack.rotation.y = Math.PI; gateBoardBack.position.z = -1.08;
    const gateGlow = new THREE.Mesh(new THREE.PlaneGeometry(12, 5.2), shopSpillMat); gateGlow.rotation.x = -Math.PI / 2; gateGlow.position.set(0, 0.02, 2.0);
    gate.add(pillL, pillR, beam, ledStrip, gateBoard, gateBoardBack, gateGlow);
    rideWorld.add(gate);
    colliders.push({ minX: -42.0, maxX: -40.4, minZ: -10.2, maxZ: -8.2, label: '아이파크 문주' });
    colliders.push({ minX: -31.6, maxX: -30.0, minZ: -10.2, maxZ: -8.2, label: '아이파크 문주' });
  })();

  addIparkTower(-53, -53, 18, 11, 34, '105동');
  addIparkTower(-19, -53, 17, 11, 30, '107동');
  addIparkTower(-19, -24, 16, 10, 28, '101동');
  addIparkTower(-53, -108, 18, 11, 36, '103동');
  addIparkTower(-19, -108, 18, 11, 32, '109동');

  // Siwoo Fixie Shop + Open Front Yard Plaza + Bike Racks + Cafe Umbrellas!
  addKoreanBuilding(-53, -22.5, 17, 9.6, 5.2, {
    storeMat: matStore3, upperMat: matCommBrick, label: '시우 픽시샵', spillSide: 'S', awning: 'red',
    signs: [
      { side: 'S', text: '시우 FIXIE SHOP', sub: '픽시 튜닝 · 정비 · 신월동 본점', bg: '#7f1d1d', fg: '#ffffff', border: '#fde047', w: 5.8, h: 1.3, along: 1.0 },
      { side: 'S', text: '편의점', bg: '#047857', fg: '#ffffff', border: '#6ee7b7', vert: true, h: 3.1, along: -6.8 },
    ]
  });
  queueBikeRack(-52.5, -13.6, 0);
  queueBikeRack(-49.0, -13.6, 0);
  addCafeUmbrella(-58.5, -13.2, '#b91c1c');
  addCafeUmbrella(-56.0, -13.2, '#1d4ed8');
  queueBench(-45.5, -13.5, 0);
  queuePlanter(-42.5, -13.5, 0);
  queuePlanter(-61.5, -13.5, 0);

  // Plaza cafe & convenience store on SE corner of NW block
  addKoreanBuilding(-18.5, -11.5, 15.0, 7.6, 8.2, {
    storeMat: matStore3, upperMat: matComm2x2, label: '단지앞 상가', spillSide: 'S', awning: 'green',
    signs: [
      { side: 'S', text: '메가커피 · 다이소', sub: '목동센트럴 상가', bg: '#1e293b', fg: '#fde047', border: '#facc15', w: 5.2, h: 1.15 },
      { side: 'E', text: '스타벅스', bg: '#065f46', fg: '#ffffff', border: '#34d399', vert: true, h: 3.6, along: 0.8 },
    ]
  });
  addCafeUmbrella(-22, -6.8, '#065f46');

  // ---- 6. NE CORE BLOCK: 2호선 신정네거리역 사거리 상권 ----
  (() => {
    const sub = new THREE.Group();
    sub.position.set(13.2, 0.16, -12.2);
    const archGeo = new THREE.CylinderGeometry(2.35, 2.35, 6.2, 14, 1, true, 0, Math.PI);
    archGeo.rotateZ(Math.PI / 2);
    const canopy = new THREE.Mesh(archGeo, matGlassCanopy); canopy.position.set(0, 1.35, 0);
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.35, 0.22), matCurb); wallL.position.set(0, 0.68, -2.25);
    const wallR = wallL.clone(); wallR.position.z = 2.25;
    const stairPit = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.12, 4.1), new THREE.MeshBasicMaterial({ color: '#0b192c' }));
    stairPit.position.set(0, 0.06, 0);
    const subSignMat = makeSignMat('② 신정네거리역', '3번 출구 · SINJEONGNEGEORI', '#15803d', '#ffffff', '#86efac', 512, 128, false, true);
    const subBoard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.92, 4.6), [matPole, subSignMat, matPole, matPole, matPole, matPole]);
    subBoard.position.set(-3.1, 2.85, 0);
    const subBoardFront = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.92, 0.18), [matPole, matPole, matPole, matPole, subSignMat, subSignMat]);
    subBoardFront.position.set(0, 2.85, 2.35);
    sub.add(canopy, wallL, wallR, stairPit, subBoard, subBoardFront);
    rideWorld.add(sub);
    colliders.push({ minX: 10.0, maxX: 16.5, minZ: -14.7, maxZ: -9.7, label: '신정네거리역 출구' });
  })();
  queueBikeRack(19.5, -9.8, 0);

  addKoreanBuilding(23.5, -24.5, 13.5, 10.5, 12, {
    storeMat: matStore3, upperMat: matComm2x2, label: '역세권 카페상가', spillSide: 'S', awning: 'blue',
    signs: [{ side: 'S', text: '이디야 · 올리브영', bg: '#1e3a8a', fg: '#ffffff', border: '#93c5fd', w: 5.0, h: 1.1 }]
  });
  addKoreanBuilding(53, -18, 17, 11.5, 15, {
    storeMat: matStore3, upperMat: matComm3x2, label: '신정네거리 프라자', spillSide: 'S', awning: 'red',
    signs: [
      { side: 'S', text: '노래방', bg: '#701a75', fg: '#f5d0fe', border: '#e879f9', vert: true, h: 4.4, along: -6.2 },
      { side: 'S', text: '신정네거리 프라자', sub: 'PC방 · 당구장 · 치킨', bg: '#1e3a8a', fg: '#ffffff', border: '#60a5fa', w: 6.0, h: 1.2 },
    ]
  });
  addKoreanBuilding(19, -53, 17, 12, 18, {
    storeMat: matStore3, upperMat: matComm3x2, label: '역세권 오피스텔', spillSide: 'W', awning: 'blue',
    signs: [{ side: 'W', text: '양천학원', bg: '#1e3a8a', fg: '#ffffff', border: '#93c5fd', vert: true, h: 4.6 }]
  });
  addKoreanBuilding(53, -53, 18, 12, 22, {
    storeMat: matStore3, upperMat: matIparkTower, label: '신정 타워',
    signs: [{ side: 'N', text: '서서울호수공원', sub: '직진 북쪽 →', bg: '#0f5132', fg: '#ffffff', border: '#6ee7b7', w: 5.8, h: 1.2 }]
  });

  // ---- 7. SW CORE BLOCK: 신곡시장 먹거리 아케이드 골목! ----
  (() => {
    const mk = new THREE.Group();
    mk.position.set(-36, 0.16, 10.5);
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.0, 0.45), matPole); pL.position.set(-3.8, 2.5, 0);
    const pR = pL.clone(); pR.position.x = 3.8;
    const archBoard = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 1.35, 0.28),
      makeSignMat('신곡시장 먹거리골목', '양천구 전통시장 · 떡볶이·호떡·과일', '#9a3412', '#fef08a', '#facc15', 560, 112, false, true)
    );
    archBoard.position.set(0, 4.8, 0);
    mk.add(pL, pR, archBoard);
    rideWorld.add(mk);
    // Overhead market warm festival string lights down the alley (z=16..58)
    for (let mz = 16; mz <= 56; mz += 6.5) {
      pushMat(wireMats, -36, 4.6, mz, 0, 0, 0, 7.6, 0.04, 0.04);
      [-2.5, -0.8, 0.8, 2.5].forEach(ox => pushMat(bulbWarmMats, -36 + ox, 4.46, mz));
    }
  })();
  addKoreanBuilding(-53, 19, 17, 11.5, 8.8, {
    storeMat: matStore3, upperMat: matComm2x2, label: 'GS더프레시 양천신월', spillSide: 'E', awning: 'blue',
    signs: [
      { side: 'N', text: 'GS더프레시 양천신월', sub: '24시 마트 · 베이커리', bg: '#0c4a6e', fg: '#ffffff', border: '#38bdf8', w: 5.8, h: 1.2 },
      { side: 'E', text: '과일·야채', bg: '#065f46', fg: '#fef08a', border: '#86efac', vert: true, h: 3.6 },
    ]
  });
  addKoreanBuilding(-19, 19, 17, 11.5, 9.6, {
    storeMat: matStore3, upperMat: matCommBrick, label: '신곡시장 분식상가', spillSide: 'W', awning: 'red',
    signs: [
      { side: 'N', text: '신곡시장', sub: '전통시장 먹거리', bg: '#9a3412', fg: '#fef08a', border: '#facc15', w: 5.2, h: 1.2 },
      { side: 'W', text: '떡볶이', bg: '#b91c1c', fg: '#ffffff', border: '#fca5a5', vert: true, h: 3.4 },
    ]
  });
  addKoreanBuilding(-53, 53, 17, 11, 11, {
    storeMat: matStore2, upperMat: matCommBrick, label: '신월 주택상가', spillSide: 'E', awning: 'green',
    signs: [{ side: 'E', text: '치킨·호프', bg: '#c2410c', fg: '#fef08a', border: '#fdba74', vert: true, h: 3.8 }]
  });
  addKoreanBuilding(-19, 53, 17, 11, 12, {
    storeMat: matStore2, upperMat: matComm3x2, label: '신곡동 빌라상가', spillSide: 'W', awning: 'blue',
    signs: [{ side: 'W', text: '태권도', bg: '#1e40af', fg: '#fde047', border: '#93c5fd', vert: true, h: 3.8 }]
  });

  // ---- 8. SE CORE BLOCK: 계남근린공원(농구코트+파고라+산책로) & 양천 학원가 ----
  addKoreanBuilding(19, 19, 17, 11, 14, {
    storeMat: matStore3, upperMat: matComm3x2, label: '양천 학원빌딩', spillSide: 'N', awning: 'blue',
    signs: [
      { side: 'N', text: '목동·양천 학원가', sub: '카페 · 문구 · 서점', bg: '#1e293b', fg: '#f8fafc', border: '#38bdf8', w: 6.0, h: 1.2 },
      { side: 'W', text: '노래방', bg: '#701a75', fg: '#f5d0fe', border: '#e879f9', vert: true, h: 4.0 },
    ]
  });
  // Green lawns for 3 quadrants of Gyenam Park
  [[53, 19], [19, 53], [53, 53]].forEach(([px, pz]) => {
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.22, 25.2), matParkGrass);
    lawn.position.set(px, 0.11, pz);
    lawn.receiveShadow = true;
    rideWorld.add(lawn);
    parkRects.push({ cx: px, cz: pz, w: 25.2, d: 25.2 });
    queueBench(px - 6, pz - 8, 0);
    queueBench(px + 6, pz + 8, Math.PI);
  });
  // Basketball Court in SE quadrant of Gyenam Park!
  const bballCourt = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 10),
    new THREE.MeshStandardMaterial({ color: '#1b3b52', roughness: 0.78 })
  );
  bballCourt.rotation.x = -Math.PI / 2; bballCourt.position.set(53, 0.23, 53); bballCourt.receiveShadow = true;
  const bballLine = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 1.56, 24),
    new THREE.MeshBasicMaterial({ color: '#e2e8f0', side: THREE.DoubleSide })
  );
  bballLine.rotation.x = -Math.PI / 2; bballLine.position.set(53, 0.24, 53);
  rideWorld.add(bballCourt, bballLine);
  // Wooden Pergola near park plaza
  (() => {
    const pg = new THREE.Group(); pg.position.set(53, 0.22, 19);
    [[-2.2, -1.6], [2.2, -1.6], [-2.2, 1.6], [2.2, 1.6]].forEach(([px, pz]) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.7, 0.22), matWood); col.position.set(px, 1.35, pz); pg.add(col);
    });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 4.0), matWood); roof.position.y = 2.75; pg.add(roof);
    rideWorld.add(pg);
  })();
  const parkBoard = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 1.3, 0.18),
    makeSignMat('계남근린공원', '농구장 · 파고라 · 둘레길', '#14532d', '#ffffff', '#86efac', 420, 128, false, true)
  );
  parkBoard.position.set(39.6, 2.2, 32); parkBoard.rotation.y = -Math.PI / 2;
  rideWorld.add(parkBoard);

  // ---- 9. OUTER RING DISTRICTS (12 FULL SEOUL NEIGHBORHOOD BLOCKS!) ----
  // West Outer (-108): IPARK 2단지, 양천초등학교, 신월 주거단지, 신월체육공원
  addIparkTower(-122, -118, 18, 11, 34, '201동');
  addIparkTower(-96,  -98,  18, 11, 30, '203동');
  addKoreanBuilding(-108, -36, 36, 18, 12, {
    storeMat: matCommBrick, upperMat: matComm3x2, label: '양천초등학교', spillSide: 'E', rooftop: true,
    signs: [{ side: 'E', text: '양천초등학교', sub: '어린이보호구역 · 서행 30km', bg: '#7c2424', fg: '#ffffff', border: '#fde047', w: 7.4, h: 1.45 }]
  });
  addKoreanBuilding(-108, 22, 26, 14, 10, {
    storeMat: matStore3, upperMat: matCommBrick, label: '신월 주거상가', spillSide: 'E', awning: 'red',
    signs: [{ side: 'E', text: '파리바게뜨 · 마트', bg: '#1e3a8a', fg: '#ffffff', border: '#93c5fd', w: 5.8, h: 1.2 }]
  });
  addKoreanBuilding(-108, 48, 26, 12, 14, {
    storeMat: matStore2, upperMat: matComm2x2, label: '신월 빌라', spillSide: 'E', awning: 'green',
  });
  // 신월체육공원 (SW Corner)
  const sportLawn = new THREE.Mesh(new THREE.BoxGeometry(54, 0.20, 54), matParkGrass);
  sportLawn.position.set(-108, 0.10, 108);
  sportLawn.receiveShadow = true;
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(34, 22), new THREE.MeshStandardMaterial({ color: '#14452b', roughness: 0.90 }));
  pitch.rotation.x = -Math.PI / 2; pitch.position.set(-108, 0.22, 108); pitch.receiveShadow = true;
  const pitchMid = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.45, 28), new THREE.MeshBasicMaterial({ color: '#e2e8f0', side: THREE.DoubleSide }));
  pitchMid.rotation.x = -Math.PI / 2; pitchMid.position.set(-108, 0.23, 108);
  rideWorld.add(sportLawn, pitch, pitchMid);
  parkRects.push({ cx: -108, cz: 108, w: 54, d: 54 });
  queueBench(-108, 92, 0); queueBench(-108, 124, Math.PI);

  // North Outer (36, -108) & (108, -108)
  addKoreanBuilding(36, -108, 30, 16, 20, {
    storeMat: matStore3, upperMat: matComm3x2, label: '서서울 아파트상가', spillSide: 'S', awning: 'blue',
    signs: [{ side: 'S', text: '서서울 호수뷰 타워', bg: '#0c4a6e', fg: '#ffffff', border: '#38bdf8', w: 6.4, h: 1.3 }]
  });
  addIparkTower(108, -108, 22, 13, 38, '목동 301동');

  // East Outer (108, -36) & (108, 36)
  addKoreanBuilding(108, -36, 28, 16, 17, {
    storeMat: matStore3, upperMat: matComm2x2, label: '목동 카페거리', spillSide: 'E', awning: 'red',
    signs: [{ side: 'E', text: '안양천 카페거리', sub: '한강 자전거길 옆', bg: '#1e293b', fg: '#fde047', border: '#38bdf8', w: 6.2, h: 1.25 }]
  });
  addKoreanBuilding(108, 36, 28, 16, 15, {
    storeMat: matStore3, upperMat: matCommBrick, label: '목동센트럴 동문상가', spillSide: 'E', awning: 'green',
    signs: [{ side: 'E', text: '자전거 보급소', sub: '음료 · 펌프 · 튜닝', bg: '#065f46', fg: '#ffffff', border: '#86efac', w: 5.8, h: 1.2 }]
  });

  // South Outer (-36, 108), (36, 108) 6715 Bus Depot!, (108, 108)
  addKoreanBuilding(-36, 108, 32, 16, 14, {
    storeMat: matStore2, upperMat: matComm3x2, label: '신월3동 주거상가', spillSide: 'N', awning: 'red',
  });
  // 6715 Bus Depot Garage Building (36, 108)
  addKoreanBuilding(36, 118, 38, 12, 5.6, {
    storeMat: matPole, upperMat: matComm2x2, label: '6715 버스차고지', spillSide: 'N', rooftop: true,
    signs: [{ side: 'N', text: '6715 신월·목동 버스 차고지', sub: '서울 간선버스 기지 · 서행', bg: '#1d4ed8', fg: '#fef08a', border: '#93c5fd', w: 9.2, h: 1.6 }]
  });
  // Park 2 real 6715 buses inside the depot yard!
  parkedCarSlots.push({ kind: 'bus', x: 24, z: 98, heading: Math.PI / 2 });
  parkedCarSlots.push({ kind: 'bus', x: 48, z: 98, heading: Math.PI / 2 });
  addKoreanBuilding(108, 108, 32, 20, 18, {
    storeMat: matStore3, upperMat: matIparkTower, label: '양천문화회관', spillSide: 'N',
    signs: [{ side: 'N', text: '양천문화회관', sub: '도서관 · 공연장 · 광장', bg: '#0f172a', fg: '#f8fafc', border: '#facc15', w: 6.8, h: 1.3 }]
  });

  // ---- 6 Bus Stop Shelters (6715 신월·목동) ----
  addBusShelter(-14, -6.4, 0);
  addBusShelter( 24,  6.4, Math.PI);
  addBusShelter(-58,  6.4, Math.PI);
  addBusShelter( 96, -6.4, 0);
  addBusShelter( 6.4, -44, -Math.PI / 2);
  addBusShelter(-6.4,  44,  Math.PI / 2);

  // ---- 10. NORTH EDGE: 서서울호수공원 & 소리분수 (Expanded 320m!) ----
  (() => {
    const wc = document.createElement('canvas'); wc.width = 512; wc.height = 256;
    const wx = wc.getContext('2d');
    const wg = wx.createLinearGradient(0, 0, 0, 256);
    wg.addColorStop(0, '#050d1c'); wg.addColorStop(0.5, '#091f3d'); wg.addColorStop(1, '#061126');
    wx.fillStyle = wg; wx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 420; i++) {
      wx.fillStyle = (i % 6 === 0) ? 'rgba(56,189,248,0.20)' : ((i % 9 === 0) ? 'rgba(253,224,130,0.18)' : 'rgba(148,163,184,0.07)');
      wx.fillRect(Math.random() * 512, Math.random() * 256, 10 + Math.random() * 24, 1.8);
    }
    lakeWaterTex = new THREE.CanvasTexture(wc);
    lakeWaterTex.colorSpace = THREE.SRGBColorSpace;
    lakeWaterTex.wrapS = lakeWaterTex.wrapT = THREE.RepeatWrapping;
    lakeWaterTex.repeat.set(12, 2);

    const lake = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 72),
      new THREE.MeshStandardMaterial({ map: lakeWaterTex, roughness: 0.16, metalness: 0.45 })
    );
    lake.rotation.x = -Math.PI / 2; lake.position.set(0, -0.35, -188);
    rideWorld.add(lake);

    const prom = new THREE.Mesh(new THREE.BoxGeometry(312, 0.22, 4.2), matSidewalk);
    prom.position.set(0, 0.11, -151.6);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(312, 0.88, 0.12), matSteel);
    rail.position.set(0, 0.56, -153.6);
    rideWorld.add(prom, rail);
    for (let bx = -128; bx <= 128; bx += 16) {
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.78, 8), matPole);
      bol.position.set(bx, 0.50, -153.2);
      const bTop = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.12, 8), matLampWarm);
      bTop.position.set(bx, 0.84, -153.2);
      rideWorld.add(bol, bTop);
      if (bx % 32 === 0) queueBench(bx + 6, -151.2, Math.PI);
    }

    const lakeSign = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 1.9, 0.26),
      makeSignMat('서서울호수공원', 'SEO-SEOUL LAKE PARK · 소리분수 야경', '#0c4a6e', '#ffffff', '#38bdf8', 640, 144, false, true)
    );
    lakeSign.position.set(0, 3.0, -154.2);
    rideWorld.add(lakeSign);

    const jetTex = (() => {
      const jc = document.createElement('canvas'); jc.width = 64; jc.height = 128;
      const jx = jc.getContext('2d');
      const jg = jx.createLinearGradient(0, 128, 0, 0);
      jg.addColorStop(0.0, 'rgba(224,242,254,0.0)'); jg.addColorStop(0.20, 'rgba(186,230,253,0.72)');
      jg.addColorStop(0.58, 'rgba(125,211,252,0.40)'); jg.addColorStop(1.0, 'rgba(56,189,248,0.0)');
      jx.fillStyle = jg; jx.fillRect(0, 0, 64, 128);
      jx.globalCompositeOperation = 'destination-in';
      const hg = jx.createLinearGradient(0, 0, 64, 0);
      hg.addColorStop(0.0, 'rgba(0,0,0,0)'); hg.addColorStop(0.32, 'rgba(0,0,0,1)');
      hg.addColorStop(0.68, 'rgba(0,0,0,1)'); hg.addColorStop(1.0, 'rgba(0,0,0,0)');
      jx.fillStyle = hg; jx.fillRect(0, 0, 64, 128);
      const t = new THREE.CanvasTexture(jc); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const ringTex = (() => {
      const rc = document.createElement('canvas'); rc.width = 64; rc.height = 64;
      const rx = rc.getContext('2d');
      const rg = rx.createRadialGradient(32, 32, 3, 32, 32, 30);
      rg.addColorStop(0.0, 'rgba(186,230,253,0.62)'); rg.addColorStop(0.55, 'rgba(56,189,248,0.22)'); rg.addColorStop(1.0, 'rgba(56,189,248,0.0)');
      rx.fillStyle = rg; rx.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(rc); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const jetGeo = new THREE.PlaneGeometry(1.8, 1.0);
    const splashGeo = new THREE.PlaneGeometry(3.6, 3.6);
    for (let j = -7; j <= 7; j++) {
      const colHex = j % 3 === 0 ? '#38bdf8' : (j % 3 === 1 ? '#a78bfa' : '#fde68a');
      const jm = new THREE.MeshBasicMaterial({
        map: jetTex, color: colHex, transparent: true, opacity: 0.78,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      });
      const jetGrp = new THREE.Group();
      const p1 = new THREE.Mesh(jetGeo, jm);
      const p2 = new THREE.Mesh(jetGeo, jm); p2.rotation.y = Math.PI / 2;
      jetGrp.add(p1, p2); jetGrp.position.set(j * 4.8, 2.2, -168);
      rideWorld.add(jetGrp);
      const splash = new THREE.Mesh(splashGeo, new THREE.MeshBasicMaterial({
        map: ringTex, color: colHex, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }));
      splash.rotation.x = -Math.PI / 2; splash.position.set(j * 4.8, -0.31, -168);
      rideWorld.add(splash);
      fountainJets.push({ mesh: jetGrp, phase: j * 0.55 });
    }
  })();

  // ---- 11. EAST EDGE: 안양천 · 한강 붉은 자전거 고속도로 + 주행 가능 고가 육교 + 대교 ----
  const archDeckTex = bikePathTex.clone(); archDeckTex.needsUpdate = true; archDeckTex.repeat.set(1, 1);
  const archDeckMat = new THREE.MeshStandardMaterial({ map: archDeckTex, roughness: 0.78, metalness: 0.06 });
  (() => {
    // North & South flat red urethane bike highway segments (flush with overpass at ±44m)
    [-96, 96].forEach(cz => {
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(BIKE_HWY_HALF_W * 2, 104), matBikeRed);
      seg.rotation.x = -Math.PI / 2; seg.position.set(BIKE_HWY_X, 0.012, cz);
      seg.receiveShadow = true;
      rideWorld.add(seg);
    });
    // Smooth cosine-arched rideable overpass (z = -44 .. +44, gentle +2.25m crest!) with textured lane lines
    const segN = 32;
    const zStart = -OVERPASS_HALF_Z, dz = (OVERPASS_HALF_Z * 2) / segN;
    const railGlowMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false });
    for (let i = 0; i < segN; i++) {
      const z0 = zStart + i * dz, z1 = z0 + dz;
      const y0 = getGroundHeight(BIKE_HWY_X, z0);
      const y1 = getGroundHeight(BIKE_HWY_X, z1);
      const my = (y0 + y1) * 0.5, mz = (z0 + z1) * 0.5;
      const len = Math.hypot(dz, y1 - y0) + 0.06;
      const tilt = Math.atan2(y1 - y0, dz);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(BIKE_HWY_HALF_W * 2, 0.24, len), [
        matConcrete, matConcrete, archDeckMat, matConcrete, matConcrete, matConcrete
      ]);
      deck.position.set(BIKE_HWY_X, my - 0.12, mz);
      deck.rotation.x = -tilt;
      deck.receiveShadow = true;
      rideWorld.add(deck);
      [-BIKE_HWY_HALF_W + 0.08, BIKE_HWY_HALF_W - 0.08].forEach(ox => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, len), railGlowMat);
        rail.position.set(BIKE_HWY_X + ox, my + 0.86, mz);
        rail.rotation.x = -tilt;
        rideWorld.add(rail);
        if (i % 2 === 0) {
          const picket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.84, 0.06), matSteel);
          picket.position.set(BIKE_HWY_X + ox, my + 0.43, mz);
          rideWorld.add(picket);
        }
      });
      if (i % 5 === 0 && my > 0.65) {
        [-BIKE_HWY_HALF_W + 0.30, BIKE_HWY_HALF_W - 0.30].forEach(ox => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, my, 6), matPole);
          post.position.set(BIKE_HWY_X + ox, my * 0.5, mz);
          rideWorld.add(post);
        });
      }
    }
    const hwySign = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 1.25, 0.20),
      makeSignMat('안양천 · 한강 자전거길', '붉은 전용도로 · 육교 야경코스', '#7f1d1d', '#fef08a', '#38bdf8', 512, 128, false, true)
    );
    hwySign.position.set(BIKE_HWY_X, 3.8, -42);
    rideWorld.add(hwySign);

    // Wide riverside guardrail separating river from red bike highway
    const riverGuard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.88, 300), matSteel);
    riverGuard.position.set(BIKE_HWY_X + BIKE_HWY_HALF_W + 0.18, 0.44, 0);
    rideWorld.add(riverGuard);

    // Wide shimmering Anyangcheon / Han River
    const eastWater = new THREE.Mesh(
      new THREE.PlaneGeometry(86, 360),
      new THREE.MeshStandardMaterial({ map: lakeWaterTex, roughness: 0.18, metalness: 0.45 })
    );
    eastWater.rotation.x = -Math.PI / 2; eastWater.position.set(199, -0.35, 0);
    rideWorld.add(eastWater);

    // Distant Illuminated Cable-Stayed Han-River Bridge Silhouette!
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.3, 330), new THREE.MeshStandardMaterial({ color: '#1b263b', roughness: 0.6 }));
    bridgeDeck.position.set(192, 9.2, 0);
    const bridgeNeon = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 330), new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false }));
    bridgeNeon.position.set(189.8, 8.6, 0);
    rideWorld.add(bridgeDeck, bridgeNeon);
    [-90, 0, 90].forEach(pz => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.2, 26, 2.2), matSteel);
      pylon.position.set(192, 13, pz);
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshBasicMaterial({ color: '#ef4444', toneMapped: false }));
      beacon.position.set(192, 26.5, pz);
      rideWorld.add(pylon, beacon);
    });
  })();

  // Outer Seoul Apartment Backdrop Silhouette
  for (let z = -120; z <= 120; z += 40) {
    addKoreanBuilding(-172, z, 18, 28, 22 + (Math.abs(z) % 16), { storeMat: matStore2, upperMat: matIparkTower, registerCollider: false, rooftop: false });
  }
  for (let x = -120; x <= 120; x += 40) {
    addKoreanBuilding(x, 172, 28, 18, 18 + (Math.abs(x) % 14), { storeMat: matStore3, upperMat: matComm3x2, registerCollider: false, rooftop: false });
  }

  // ---- 12. POPULATE INSTANCED TREES, LAMPS, PLANTERS & BENCHES ----
  [-126, -90, -54, -22, 22, 54, 90, 126].forEach((pos, idx) => {
    // Central avenues (z = 0, x = 0)
    queueLamp(pos, -6.1, 0, idx % 2 === 0);
    queueLamp(pos,  6.1, Math.PI, idx % 2 === 1);
    queueLamp(-6.1, pos, Math.PI / 2, idx % 2 === 0);
    queueLamp( 6.1, pos, -Math.PI / 2, idx % 2 === 1);
    queueLamp(pos, -150.2, 0, true);
    if (Math.abs(pos) > 40) queueLamp(BIKE_HWY_X + 2.4, pos, -Math.PI / 2, idx % 2 === 0, 0.02);

    // Street trees along avenues & outer bike path
    if (Math.abs(pos) > 16) {
      queueTree(pos + 6, -7.2);
      queueTree(pos - 6,  7.2);
      queueTree(-7.2, pos + 6);
      queueTree( 7.2, pos - 6);
    }
    if (Math.abs(pos) > 42) queueTree(BIKE_HWY_X - 4.0, pos + 8, 0.02);
  });
  // Extra lamps on outer perimeter avenues
  [-108, -36, 36, 108].forEach(pos => {
    queueLamp(pos, -78.1, 0, true);
    queueLamp(pos,  78.1, Math.PI, false);
    queueLamp(-78.1, pos, Math.PI / 2, true);
    queueLamp( 78.1, pos, -Math.PI / 2, false);
    queuePlanter(pos, -6.8);
    queuePlanter(pos,  6.8);
  });
  // Lush Park Trees (Gyenam & Sinwol Sport Park)
  [[46, 12], [60, 14], [46, 26], [14, 46], [24, 60], [12, 60], [46, 44], [60, 44],
   [-126, 92], [-92, 92], [-126, 124], [-92, 124]].forEach(([tx, tz]) => queueTree(tx, tz, 0.2));

  // Commit ALL InstancedMesh Batches! (Huge visual density, tiny draw-call count + live shadows!)
  buildInstanced(new THREE.CylinderGeometry(0.065, 0.125, 2.85, 7), new THREE.MeshStandardMaterial({ color: '#2b211a', roughness: 0.94 }), trunkMats, true, false);
  buildInstanced(new THREE.CylinderGeometry(0.028, 0.055, 1.45, 5), new THREE.MeshStandardMaterial({ color: '#2b211a', roughness: 0.94 }), branchMats, !isMobile, false);
  buildInstanced(new THREE.PlaneGeometry(1.75, 1.75), new THREE.MeshStandardMaterial({ map: treeLeafTex, color: new THREE.Color('#6b8f68'), alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.86, metalness: 0.02 }), leafMats, true, false);
  buildInstanced(new THREE.CylinderGeometry(0.05, 0.09, 5.6, 7), matPole, lampPoleMats, true, false);
  buildInstanced(new THREE.BoxGeometry(0.08, 0.08, 1.65), matPole, lampArmMats, !isMobile, false);
  buildInstanced(new THREE.BoxGeometry(0.32, 0.08, 0.52), matLampWarm, lampHeadWarmMats);
  buildInstanced(new THREE.BoxGeometry(0.32, 0.08, 0.52), matLampCool, lampHeadCoolMats);
  buildInstanced(unitPlaneGeo, warmPoolMat, poolWarmMats);
  buildInstanced(unitPlaneGeo, coolPoolMat, poolCoolMats);
  buildInstanced(new THREE.CylinderGeometry(0.09, 0.10, 0.72, 8), matSteel, bollardBodyMats, !isMobile, false);
  buildInstanced(new THREE.CylinderGeometry(0.096, 0.096, 0.09, 8), matBollardBand, bollardBandMats);
  buildInstanced(new THREE.BoxGeometry(1, 1, 1), matWood, benchSeatMats, !isMobile, false);
  buildInstanced(new THREE.BoxGeometry(1, 1, 1), matPole, benchLegMats);
  buildInstanced(new THREE.BoxGeometry(1.5, 0.52, 0.85), matConcrete, planterBoxMats, !isMobile, true);
  buildInstanced(new THREE.PlaneGeometry(1.3, 1.1), new THREE.MeshStandardMaterial({ map: treeLeafTex, color: new THREE.Color('#5a8055'), alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.88 }), bushLeafMats);
  buildInstanced(new THREE.CylinderGeometry(0.11, 0.16, 8.2, 7), matConcrete, utilPoleMats, true, false);
  buildInstanced(new THREE.BoxGeometry(1, 1, 1), matWire, wireMats);
  buildInstanced(new THREE.BoxGeometry(1.8, 1.1, 1.0), matAcMetal, acUnitMats);
  buildInstanced(new THREE.CylinderGeometry(1.05, 1.05, 2.1, 10), matTankBlue, waterTankMats);
  buildInstanced(new THREE.CircleGeometry(0.46, 12), matManhole, manholeMats, false, true);
  buildInstanced(new THREE.BoxGeometry(1, 1, 1), matSpeedBump, speedBumpMats, false, true);
  buildInstanced(new THREE.BoxGeometry(1, 1, 1), awningRedMat, awningRedMats, !isMobile, false);
  buildInstanced(new THREE.BoxGeometry(1, 1, 1), awningBlueMat, awningBlueMats, !isMobile, false);
  buildInstanced(new THREE.BoxGeometry(1, 1, 1), awningGreenMat, awningGreenMats, !isMobile, false);
  buildInstanced(new THREE.SphereGeometry(0.095, 6, 6), matLampWarm, bulbWarmMats);
  buildInstanced(new THREE.BoxGeometry(1, 1, 1), matSteel, rackMats);

  // ---- 13. 8 NEON STUNT JUMP RAMPS (Forward-Entry Only!) ----
  const rampDeckTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#141c2b'; x.fillRect(0, 0, 256, 128);
    x.fillStyle = '#facc15'; x.fillRect(0, 0, 256, 8); x.fillRect(0, 120, 256, 8);
    for (let k = 0; k < 4; k++) {
      const cx = 44 + k * 58;
      x.strokeStyle = k % 2 === 0 ? '#38bdf8' : '#facc15';
      x.lineWidth = 10; x.lineCap = 'round'; x.lineJoin = 'round';
      x.beginPath(); x.moveTo(cx - 16, 24); x.lineTo(cx + 12, 64); x.lineTo(cx - 16, 104); x.stroke();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const rampDeckMat = new THREE.MeshStandardMaterial({ map: rampDeckTex, roughness: 0.45 });
  const rampNeonMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false });

  function addOpenWorldRamp(rx, rz, headingRad) {
    const g = new THREE.Group();
    const len = 3.8, w = 2.2, h = 0.85;
    const slopeLen = Math.hypot(len, h);
    const slopeAng = Math.atan2(h, len);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.08, w), rampDeckMat);
    deck.rotation.z = slopeAng; deck.position.set(0, h * 0.5, 0);
    [-w * 0.5, w * 0.5].forEach(sz => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.07, 0.07), rampNeonMat);
      rail.rotation.z = slopeAng; rail.position.set(0, h * 0.5 + 0.05, sz); g.add(rail);
    });
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.12, h, w), matPole);
    back.position.set(len * 0.48, h * 0.5, 0);
    g.add(deck, back);
    g.position.set(rx, 0.01, rz);
    g.rotation.y = headingRad;
    rideWorld.add(g);
    jumpRamps.push({ x: rx, z: rz, heading: headingRad, len, halfW: w * 0.58, height: h, cooldown: 0, mesh: g });
  }
  addOpenWorldRamp(34,    2.7, 0);
  addOpenWorldRamp(108,   2.7, 0);
  addOpenWorldRamp(72,  -32, Math.PI / 2);
  addOpenWorldRamp(-32, -72, Math.PI);
  addOpenWorldRamp(34,   72, 0);
  addOpenWorldRamp(-72,  36, -Math.PI / 2);
  addOpenWorldRamp(BIKE_HWY_X, -98, Math.PI / 2);
  addOpenWorldRamp(BIKE_HWY_X,  98, -Math.PI / 2);

  // ---- 13B. BREAKABLE CONES & YELLOW/BLACK BARRICADES (Smashable in FEVER Boost!) ----
  const coneOrangeMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.45, emissive: '#9a3412', emissiveIntensity: 0.25 });
  const coneWhiteMat  = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  const barHazardMat  = makeSignMat('주의 · 공사중', 'FEVER 돌파 가능!', '#facc15', '#0f172a', '#0f172a', 256, 72, false, false);
  const coneGeo = new THREE.ConeGeometry(0.24, 0.72, 8);
  const coneStripeGeo = new THREE.CylinderGeometry(0.11, 0.15, 0.13, 8);
  const coneBaseGeo = new THREE.BoxGeometry(0.52, 0.06, 0.52);
  const barBoardGeo = new THREE.BoxGeometry(0.18, 0.62, 2.55);
  const smashProps = [];

  function addSmashCone(cx, cz) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(coneBaseGeo, matPole); b.position.y = 0.03;
    const c = new THREE.Mesh(coneGeo, coneOrangeMat); c.position.y = 0.40;
    const st = new THREE.Mesh(coneStripeGeo, coneWhiteMat); st.position.y = 0.48;
    g.add(b, c, st);
    const py = getGroundHeight(cx, cz);
    g.position.set(cx, py, cz);
    rideWorld.add(g);
    smashProps.push({ kind: 'cone', mesh: g, x: cx, y: py, z: cz, r: 1.05, respawn: 0 });
  }
  function addSmashBarricade(cx, cz, rotY = 0) {
    const g = new THREE.Group();
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 0.14), matPole); pL.position.set(0, 0.46, -1.1);
    const pR = pL.clone(); pR.position.z = 1.1;
    const bd = new THREE.Mesh(barBoardGeo, [barHazardMat, barHazardMat, matPole, matPole, matPole, matPole]); bd.position.set(0, 0.78, 0);
    g.add(pL, pR, bd);
    const py = getGroundHeight(cx, cz);
    g.position.set(cx, py, cz); g.rotation.y = rotY;
    rideWorld.add(g);
    smashProps.push({ kind: 'barricade', mesh: g, x: cx, y: py, z: cz, r: 1.55, respawn: 0 });
  }
  // Place exciting slalom cones right along central avenue, west avenue, and Han-River red bike highway!
  [[-26, 2.2], [-20, 3.6], [14, 1.8], [22, 3.5], [48, 2.0], [60, 3.3], [88, 2.2], [118, 3.2],
   [-60, 2.0], [-88, 2.8], [-116, 2.1], [151.6, -68], [154.0, -54], [152.2, 54], [153.6, 68], [152.8, -116],
   [-72, -16], [-72, 18], [0, -28], [0, 32]].forEach(([x, z]) => addSmashCone(x, z));
  [[28, 2.7, 0], [96, 2.7, 0], [-98, 2.7, 0], [152.8, -78, Math.PI / 2]].forEach(([x, z, ry]) => addSmashBarricade(x, z, ry));

  // ---- 14. REAL .GLB KOREAN VEHICLES + CACHED LIVERIES + DARK 6715 BUS GLASS ----
  const carHeadMat = new THREE.MeshBasicMaterial({ color: '#fef9c3', toneMapped: false });
  const carTailMat = new THREE.MeshBasicMaterial({ color: '#ff2222', toneMapped: false });
  const carDarkMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.72, roughness: 0.28 });
  const busGlassMat = new THREE.MeshStandardMaterial({ color: '#091424', metalness: 0.90, roughness: 0.09 });
  const carGlassMat = new THREE.MeshStandardMaterial({ color: '#07111e', metalness: 0.90, roughness: 0.08 });
  const carShadowMat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.56, depthWrite: false });
  const taxiCapMat = makeSignMat('TAXI', '', '#fef08a', '#0f172a', '#f59e0b', 128, 64, false, true);
  const busLedMat  = makeSignMat('6715 신월·목동', '', '#090d16', '#fbbf24', '#f59e0b', 256, 64, false, true);
  const policeDoorMat = new THREE.MeshStandardMaterial({
    map: (() => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 144;
      const x = c.getContext('2d');
      x.fillStyle = '#0f2752'; x.fillRect(0, 0, 512, 92);
      x.fillStyle = '#facc15'; x.fillRect(0, 92, 512, 20);
      x.fillStyle = '#f8fafc'; x.fillRect(0, 112, 512, 32);
      x.fillStyle = '#ffffff'; x.font = '900 44px "Malgun Gothic", sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('양천경찰  POLICE', 256, 48);
      x.fillStyle = '#0f172a'; x.font = '900 20px "Arial Black", sans-serif';
      x.fillText('112  SEOUL PATROL', 256, 128);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })(), roughness: 0.26, metalness: 0.22
  });

  const bodyMatCache = {};
  function getReskinnedBodyMat(origMat, mode) {
    if (bodyMatCache[mode]) return bodyMatCache[mode];
    const cloneM = origMat.clone();
    if (cloneM.map && (mode === 'police' || mode === 'taxi' || mode === 'bus' || mode === 'dark')) {
      const img = cloneM.map.image;
      if (img) {
        const c = document.createElement('canvas');
        c.width = img.width || 512; c.height = img.height || 512;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const id = ctx.getImageData(0, 0, c.width, c.height);
        const d = id.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (mode === 'police') {
            if (lum >= 74 && lum <= 215) { d[i] = 242; d[i + 1] = 246; d[i + 2] = 252; }
          } else if (mode === 'taxi') {
            if (r > 155 && g > 105 && b < 110) { d[i] = 242; d[i + 1] = 104; d[i + 2] = 22; }
          } else if (mode === 'bus') {
            if (lum >= 76 && lum <= 198) { d[i] = 28; d[i + 1] = 78; d[i + 2] = 216; }
            else if (lum > 198) { d[i] = 236; d[i + 1] = 242; d[i + 2] = 250; }
          } else if (mode === 'dark') {
            if (lum >= 76 && lum <= 190) { d[i] = 36; d[i + 1] = 44; d[i + 2] = 58; }
          }
        }
        ctx.putImageData(id, 0, 0);
        const nt = new THREE.CanvasTexture(c);
        nt.colorSpace = THREE.SRGBColorSpace; nt.flipY = cloneM.map.flipY; nt.needsUpdate = true;
        cloneM.map = nt;
      }
    }
    cloneM.metalness = 0.34; cloneM.roughness = 0.28;
    bodyMatCache[mode] = cloneM;
    return cloneM;
  }

  function buildRealGlbVehicle(glbScene, kind, isParked = false) {
    const g = new THREE.Group();
    const model = glbScene.clone(true);
    const rawBox = new THREE.Box3().setFromObject(model);
    const rawSize = new THREE.Vector3(); const rawCenter = new THREE.Vector3();
    rawBox.getSize(rawSize); rawBox.getCenter(rawCenter);
    const targetLen = (kind === 'bus') ? 10.2 : (kind === 'suv' ? 4.75 : 4.65);
    const sc = targetLen / Math.max(0.1, rawSize.z);
    model.scale.setScalar(sc);
    model.rotation.y = Math.PI / 2;
    model.position.set(-rawCenter.z * sc, -rawBox.min.y * sc, rawCenter.x * sc);

    model.traverse(n => {
      if (!n.isMesh || !n.material) return;
      n.castShadow = true;
      n.receiveShadow = false;
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      const newMats = mats.map(m => {
        const nm = (m.name || '').toLowerCase();
        if (nm.includes('glass') || nm.includes('window')) return kind === 'bus' ? busGlassMat : carGlassMat;
        return getReskinnedBodyMat(m, kind);
      });
      n.material = Array.isArray(n.material) ? newMats : newMats[0];
    });
    g.add(model);

    const box = new THREE.Box3().setFromObject(model);
    const sz = new THREE.Vector3(); box.getSize(sz);
    const mid = new THREE.Vector3(); box.getCenter(mid);
    let redMat = null, blueMat = null;

    if (kind === 'bus') {
      const frontLed = new THREE.Mesh(new THREE.PlaneGeometry(sz.z * 0.62, 0.32), busLedMat);
      frontLed.rotation.y = Math.PI / 2; frontLed.position.set(box.max.x + 0.02, box.max.y - 0.34, 0);
      const rearLed = frontLed.clone(); rearLed.rotation.y = -Math.PI / 2; rearLed.position.set(box.min.x - 0.02, box.max.y - 0.38, 0);
      g.add(frontLed, rearLed);
      if (!isParked) {
        [-sz.z * 0.34, sz.z * 0.34].forEach(z => {
          const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.20, 0.38), carHeadMat); hl.position.set(box.max.x + 0.01, 0.72, z);
          const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.34), carTailMat); tl.position.set(box.min.x - 0.01, 0.78, z);
          g.add(hl, tl);
        });
      }
    } else if (!isParked) {
      [-sz.z * 0.31, sz.z * 0.31].forEach(z => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.30), carHeadMat); hl.position.set(box.max.x - 0.04, 0.56, z);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.34), carTailMat); tl.position.set(box.min.x + 0.03, 0.62, z);
        g.add(hl, tl);
      });
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.8), carBeamMat);
      beam.rotation.x = -Math.PI / 2; beam.position.set(box.max.x + 2.4, 0.022, 0);
      g.add(beam);
      if (kind === 'police') {
        const dL = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.34), policeDoorMat); dL.position.set(mid.x - 0.05, 0.56, box.max.z + 0.012);
        const dR = dL.clone(); dR.rotation.y = Math.PI; dR.position.z = box.min.z - 0.012;
        const barBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.96), carDarkMat); barBase.position.set(mid.x - 0.12, box.max.y + 0.02, 0);
        redMat  = new THREE.MeshBasicMaterial({ color: '#ff1e1e', toneMapped: false });
        blueMat = new THREE.MeshBasicMaterial({ color: '#1d8cff', toneMapped: false });
        const bR = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.12, 0.40), redMat);  bR.position.set(mid.x - 0.12, box.max.y + 0.08, -0.23);
        const bB = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.12, 0.40), blueMat); bB.position.set(mid.x - 0.12, box.max.y + 0.08,  0.23);
        g.add(dL, dR, barBase, bR, bB);
      } else if (kind === 'taxi') {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.48), taxiCapMat); cap.position.set(mid.x - 0.05, box.max.y - 0.02, 0); g.add(cap);
      }
    }

    const sh = new THREE.Mesh(new THREE.PlaneGeometry(sz.x + 0.45, sz.z + 0.35), carShadowMat);
    sh.rotation.x = -Math.PI / 2; sh.position.set(mid.x, 0.020, 0);
    g.add(sh);
    carShadowMeshes.push(sh);
    g.userData = { redMat, blueMat };
    return g;
  }

  // ---- 15. LIVING SEOUL TRAFFIC (14 Cars!) & 12 PARKED CARS ----
  const carConfigs = [
    { kind: 'police', x:   2.70, z: -26,    heading: -Math.PI / 2, speed: 9.2 },
    { kind: 'police', x: -38,    z: -74.7,  heading: Math.PI,      speed: 9.8 },
    { kind: 'police', x:  74.7,  z:  52,    heading: Math.PI / 2,  speed: 9.5 },
    { kind: 'police', x: -74.7,  z: -36,    heading: Math.PI / 2,  speed: 10.2 },
    { kind: 'police', x:  66,    z:   2.70, heading: 0,            speed: 10.4 },
    { kind: 'taxi',   x: -10,    z:  -2.70, heading: Math.PI,      speed: 10.5 },
    { kind: 'taxi',   x:  18,    z:   2.70, heading: 0,            speed: 10.2 },
    { kind: 'taxi',   x: -96,    z:   2.70, heading: 0,            speed: 10.4 },
    { kind: 'taxi',   x:  2.70,  z:  42,    heading: Math.PI / 2,  speed: 10.4 },
    { kind: 'bus',    x:  52,    z:  -2.70, heading: Math.PI,      speed: 8.2 },
    { kind: 'bus',    x: -74.7,  z:  22,    heading: Math.PI / 2,  speed: 8.0 },
    { kind: 'bus',    x: 112,    z: -74.7,  heading: Math.PI,      speed: 8.4 },
    { kind: 'suv',    x:  74.7,  z: -18,    heading: Math.PI / 2,  speed: 11.2 },
    { kind: 'suv',    x: -24,    z:  74.7,  heading: 0,            speed: 11.0 },
    { kind: 'dark',   x: 141.3,  z: -32,    heading: -Math.PI / 2, speed: 10.8 },
    { kind: 'dark',   x: -141.3, z:  28,    heading: Math.PI / 2,  speed: 10.8 },
  ];

  // Curb-parked static vehicles in alleys / shop plazas (zero road blockage!)
  parkedCarSlots.push(
    { kind: 'dark', x: -60.5, z: -31.8, heading: 0 },
    { kind: 'suv',  x: -44.0, z: -31.8, heading: 0 },
    { kind: 'dark', x:  29.5, z: -31.8, heading: Math.PI },
    { kind: 'suv',  x:  44.0, z: -31.8, heading: 0 },
    { kind: 'dark', x: -49.0, z:  31.8, heading: Math.PI },
    { kind: 'taxi', x: -24.0, z:  31.8, heading: 0 },
    { kind: 'suv',  x: -31.8, z:  26.0, heading: Math.PI / 2 },
    { kind: 'dark', x:  92.0, z:  18.0, heading: 0 },
    { kind: 'suv',  x:  92.0, z: -18.0, heading: Math.PI },
    { kind: 'dark', x: -92.0, z:  46.0, heading: 0 },
    { kind: 'suv',  x: -92.0, z: -18.0, heading: 0 },
    { kind: 'dark', x:  12.0, z: -98.0, heading: Math.PI }
  );

  // Register tight colliders for parked vehicles
  parkedCarSlots.forEach(p => {
    const isBus = p.kind === 'bus';
    const isNS = Math.abs(Math.sin(p.heading)) > 0.7;
    const hw = isNS ? (isBus ? 1.4 : 1.05) : (isBus ? 5.1 : 2.3);
    const hd = isNS ? (isBus ? 5.1 : 2.3) : (isBus ? 1.4 : 1.05);
    colliders.push({ minX: p.x - hw, maxX: p.x + hw, minZ: p.z - hd, maxZ: p.z + hd, label: '주차 차량' });
  });

  carConfigs.forEach(cfg => {
    const holder = new THREE.Group();
    holder.position.set(cfg.x, 0, cfg.z); holder.rotation.y = cfg.heading;
    rideWorld.add(holder);
    trafficCars.push({
      kind: cfg.kind, mesh: holder, x: cfg.x, z: cfg.z,
      heading: cfg.heading, targetHeading: cfg.heading,
      baseSpeed: cfg.speed, curSpeed: cfg.speed,
      halfL: cfg.kind === 'bus' ? 5.15 : 2.38,
      halfW: cfg.kind === 'bus' ? 1.38 : 1.02,
      chasing: false, sirenTimer: 0, lastTurnKey: '', nearMissCd: 0,
    });
  });

  const parkedHolders = parkedCarSlots.map(cfg => {
    const h = new THREE.Group();
    h.position.set(cfg.x, 0.16, cfg.z); h.rotation.y = cfg.heading;
    rideWorld.add(h);
    return { cfg, h };
  });

  function attachGtaProps(props) {
    if (!props) return;
    // 1. Replace ALL police patrol cars with Blender 5.3 Korean Police Cruiser (dual red/blue lightbar strobe!)
    if (props.police_car) {
      trafficCars.forEach(car => {
        if (car.kind !== 'police') return;
        while (car.mesh.children.length) car.mesh.remove(car.mesh.children[0]);
        const model = props.police_car.clone(true);
        let redMat = null, blueMat = null;
        model.traverse(n => {
          if (!n.isMesh) return;
          n.castShadow = true;
          n.receiveShadow = false;
          if (n.material) {
            const nm = (n.name || '').toLowerCase();
            if (nm.includes('policered')) {
              n.material = n.material.clone();
              n.material.toneMapped = false;
              redMat = n.material;
            } else if (nm.includes('policeblue')) {
              n.material = n.material.clone();
              n.material.toneMapped = false;
              blueMat = n.material;
            }
          }
        });
        const sh = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 2.2), carShadowMat);
        sh.rotation.x = -Math.PI / 2; sh.position.set(0, 0.022, 0);
        carShadowMeshes.push(sh);
        const beam = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), carBeamMat);
        beam.rotation.x = -Math.PI / 2; beam.position.set(4.8, 0.024, 0);
        car.mesh.add(model, sh, beam);
        car.mesh.userData = { redMat, blueMat };
      });
    }
    // 2. Replace ALL smashable cones & barricades with Blender 5.3 beveled models
    smashProps.forEach(sp => {
      const src = sp.kind === 'barricade' ? props.barricade : props.cone;
      if (!src) return;
      while (sp.mesh.children.length) sp.mesh.remove(sp.mesh.children[0]);
      const m = src.clone(true);
      if (sp.kind === 'barricade') {
        m.rotation.y = Math.PI / 2;
        m.scale.set(1.25, 1.05, 1.15);
      } else {
        m.scale.setScalar(1.18);
      }
      m.traverse(n => { if (n.isMesh) { n.castShadow = false; } });
      sp.mesh.add(m);
    });
    // 3. Upgrade ALL 8 jump ramps visually to Blender 5.3 steel + neon chevron wedge ramps
    if (props.jump_ramp) {
      jumpRamps.forEach(rp => {
        if (!rp.mesh) return;
        while (rp.mesh.children.length) rp.mesh.remove(rp.mesh.children[0]);
        const m = props.jump_ramp.clone(true);
        m.scale.set(rp.len / 4.2, rp.height / 1.05, (rp.halfW / 0.58) / 2.6);
        m.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
        rp.mesh.add(m);
      });
    }
    // 4. Add 4 lit Seoul Bus Stop Shelters on main avenue sidewalks (clean dark back-face + crisp 6715 route-map front!)
    if (props.bus_stop) {
      const busAdFrontMat = makeSignMat('6715 신월·목동', '양천구 간선버스 노선', '#0f2752', '#fef08a', '#38bdf8', 256, 384, false, false);
      const busAdBackMat  = new THREE.MeshStandardMaterial({ color: '#132138', roughness: 0.48, metalness: 0.55 });
      const busAdGeo = new THREE.PlaneGeometry(0.92, 1.56);
      [[18, 9.2, 0], [-22, -9.2, Math.PI], [86, 9.2, 0], [-86, -9.2, Math.PI]].forEach(([bx, bz, ry]) => {
        const bs = props.bus_stop.clone(true);
        bs.position.set(bx, 0.16, bz);
        bs.rotation.y = ry;
        let adAnchor = null;
        bs.traverse(n => {
          if (!n.isMesh) return;
          n.castShadow = true;
          if (n.name && n.name.toLowerCase().includes('adbox')) {
            n.material = busAdBackMat;
            adAnchor = n;
          }
        });
        if (adAnchor) {
          // Place crisp non-stretched 6715 route map posters flush on BOTH front & back of AdBox!
          const fP = new THREE.Mesh(busAdGeo, busAdFrontMat);
          fP.position.set(0, 0, 0.085);
          const bP = new THREE.Mesh(busAdGeo, busAdFrontMat);
          bP.rotation.y = Math.PI;
          bP.position.set(0, 0, -0.085);
          adAnchor.add(fP, bP);
        }
        rideWorld.add(bs);
      });
    }
    // 5. Add 4 Korean Overhead 3-Signal Traffic Light Gantries at Sinjeong-negeori intersection
    if (props.traffic_light) {
      [[-8.2, 8.2, Math.PI / 2], [8.2, -8.2, -Math.PI / 2], [62, 8.2, Math.PI / 2], [-62, -8.2, -Math.PI / 2]].forEach(([tx, tz, ry]) => {
        const tl = props.traffic_light.clone(true);
        tl.position.set(tx, 0.16, tz);
        tl.rotation.y = ry;
        tl.traverse(n => { if (n.isMesh) n.castShadow = true; });
        rideWorld.add(tl);
      });
    }
  }

  function attachRealVehicles(vehicles) {
    if (!vehicles) return;
    const pick = kind => kind === 'bus' ? vehicles.bus : (kind === 'taxi' ? vehicles.taxi : (kind === 'suv' ? vehicles.suv : vehicles.sedan));
    trafficCars.forEach(car => {
      const src = pick(car.kind);
      if (!src) return;
      while (car.mesh.children.length) car.mesh.remove(car.mesh.children[0]);
      const built = buildRealGlbVehicle(src, car.kind, false);
      car.mesh.add(built); car.mesh.userData = built.userData;
    });
    parkedHolders.forEach(({ cfg, h }) => {
      const src = pick(cfg.kind);
      if (!src) return;
      while (h.children.length) h.remove(h.children[0]);
      h.add(buildRealGlbVehicle(src, cfg.kind, true));
    });
  }

  // ---- 16. ZONE DETECTOR & LIVE 300m MINIMAP ----
  function getZoneName(px, pz) {
    if (px > 147) return '안양천·한강 자전거길';
    if (pz < -136) return '서서울호수공원';
    if (px < -72 && pz < 0 && pz > -72) return '양천초 어린이보호구역';
    if (px < -72 && pz > 72) return '신월체육공원';
    if (px > 0 && px < 72 && pz > 72) return '6715 버스차고지';
    if (px < -6 && pz < 0 && pz > -72 && px > -72) return '목동센트럴아이파크';
    if (Math.abs(px) < 18 && Math.abs(pz) < 18) return '신정네거리역';
    if (px < -6 && px > -72 && pz >= 6 && pz < 72) return '신곡시장 먹거리골목';
    if (px >= 6 && px < 72 && pz >= 6 && pz < 72) return '계남근린공원';
    if (px > 72) return '목동 · 안양천방면';
    return '신월동 · 신월로';
  }

  function normAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  // Pre-rendered static 300m Seoul city minimap cache (drawn ONCE -> massive mobile CPU savings!)
  const MM_SCALE = 0.50;
  const MM_HALF_WORLD = 240; // covers -240 .. +240m including lake & river
  const mmCache = document.createElement('canvas');
  mmCache.width = Math.round(MM_HALF_WORLD * 2 * MM_SCALE);
  mmCache.height = Math.round(MM_HALF_WORLD * 2 * MM_SCALE);
  function buildMinimapCache() {
    const c = mmCache.getContext('2d');
    const ox = mmCache.width * 0.5, oy = mmCache.height * 0.5;
    c.fillStyle = '#090f1a'; c.fillRect(0, 0, mmCache.width, mmCache.height);
    const tx = wx => ox + wx * MM_SCALE;
    const ty = wz => oy + wz * MM_SCALE;
    c.fillStyle = '#0c3b66';
    c.fillRect(tx(-170), ty(-224), 340 * MM_SCALE, 72 * MM_SCALE);
    c.fillRect(tx(156), ty(-180), 86 * MM_SCALE, 360 * MM_SCALE);
    c.fillStyle = '#123620';
    parkRects.forEach(p => c.fillRect(tx(p.cx - p.w * 0.5), ty(p.cz - p.d * 0.5), p.w * MM_SCALE, p.d * MM_SCALE));
    c.fillStyle = '#192232';
    buildingBlocks.forEach(b => c.fillRect(tx(b.cx - b.w * 0.5), ty(b.cz - b.d * 0.5), b.w * MM_SCALE, b.d * MM_SCALE));
    c.fillStyle = '#2d394b';
    alleyRects.forEach(a => c.fillRect(tx(a.cx - a.w * 0.5), ty(a.cz - a.d * 0.5), a.w * MM_SCALE, a.d * MM_SCALE));
    c.fillStyle = '#3e4e65';
    ROAD_CENTERS.forEach(r => {
      c.fillRect(tx(-152), ty(r - ROAD_HALF_W), 304 * MM_SCALE, ROAD_HALF_W * 2 * MM_SCALE);
      c.fillRect(tx(r - ROAD_HALF_W), ty(-152), ROAD_HALF_W * 2 * MM_SCALE, 304 * MM_SCALE);
    });
    c.fillStyle = '#991b1b';
    c.fillRect(tx(BIKE_HWY_X - 2.8), ty(-150), 5.6 * MM_SCALE, 300 * MM_SCALE);
    c.font = 'bold 7.5px "Malgun Gothic", sans-serif';
    c.textAlign = 'center';
    c.fillStyle = '#93c5fd'; c.fillText('아이파크', tx(-36), ty(-36));
    c.fillStyle = '#4ade80'; c.fillText('신정역',   tx(22),  ty(-16));
    c.fillStyle = '#38bdf8'; c.fillText('서서울호수', tx(0), ty(-168));
    c.fillStyle = '#fde047'; c.fillText('신곡시장', tx(-36), ty(36));
    c.fillStyle = '#86efac'; c.fillText('계남공원', tx(36),  ty(42));
    c.fillStyle = '#fca5a5'; c.fillText('한강길',   tx(152), ty(0));
  }
  buildMinimapCache();

  let minimapFrame = 0;
  function drawMinimap(canvasEl, px, pz, heading, wantedLevel, fallenBikePos = null, extra = null) {
    if (!canvasEl) return;
    minimapFrame++;
    if (minimapFrame % 2 !== 0) return;
    const ctx = canvasEl.getContext('2d');
    const W = canvasEl.width, H = canvasEl.height;
    const cx = W * 0.5, cy = H * 0.5;
    const scale = MM_SCALE;

    ctx.fillStyle = '#090f1a'; ctx.fillRect(0, 0, W, H);
    const sx = mmCache.width * 0.5 + px * scale - cx;
    const sy = mmCache.height * 0.5 + pz * scale - cy;
    ctx.drawImage(mmCache, sx, sy, W, H, 0, 0, W, H);

    ctx.save();
    ctx.translate(cx, cy);
    const toX = wx => (wx - px) * scale;
    const toY = wz => (wz - pz) * scale;

    // Active Mission Ping (Clamped to minimap border + directional arrow!)
    const m = MISSIONS[missionIdx];
    if (m) {
      const rx = toX(m.x), ry = toY(m.z);
      const pad = 8;
      const mx = Math.max(-cx + pad, Math.min(cx - pad, rx));
      const my = Math.max(-cy + pad, Math.min(cy - pad, ry));
      const offMap = Math.abs(rx) > cx - pad || Math.abs(ry) > cy - pad;
      const pulse = 4.2 + Math.sin(performance.now() * 0.008) * 1.4;
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(mx, my, pulse, 0, Math.PI * 2); ctx.stroke();
      if (offMap) {
        const ang = Math.atan2(ry, rx);
        ctx.save(); ctx.translate(mx, my); ctx.rotate(ang);
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.moveTo(5.5, 0); ctx.lineTo(-3.5, -3.5); ctx.lineTo(-3.5, 3.5); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(mx, my, 2.4, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Dropped Bike Beacon while on foot!
    if (fallenBikePos) {
      const bx = Math.max(-cx + 7, Math.min(cx - 7, toX(fallenBikePos.x)));
      const by = Math.max(-cy + 7, Math.min(cy - 7, toY(fallenBikePos.z)));
      const bp = 4.5 + Math.sin(performance.now() * 0.011) * 1.6;
      ctx.strokeStyle = '#2dffc6'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(bx, by, bp, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#2dffc6'; ctx.beginPath(); ctx.arc(bx, by, 2.8, 0, Math.PI * 2); ctx.fill();
    }

    // Rival Fixie Cyclists (pink dots) & Active Race Finish Flag!
    if (extra && extra.rivals) {
      ctx.fillStyle = '#f472b6';
      for (let i = 0; i < extra.rivals.length; i++) {
        const rv = extra.rivals[i];
        const rx = toX(rv.x), ry = toY(rv.z);
        if (Math.abs(rx) > cx + 6 || Math.abs(ry) > cy + 6) continue;
        ctx.beginPath(); ctx.arc(rx, ry, 2.9, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (extra && extra.finishPos) {
      const fx = Math.max(-cx + 7, Math.min(cx - 7, toX(extra.finishPos.x)));
      const fy = Math.max(-cy + 7, Math.min(cy - 7, toY(extra.finishPos.z)));
      ctx.strokeStyle = '#ec4899'; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(fx, fy, 5.2, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fdf2f8'; ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, Math.PI * 2); ctx.fill();
    }

    const flash = Math.floor(performance.now() / 160) % 2 === 0;
    trafficCars.forEach(c => {
      const mx = toX(c.x), my = toY(c.z);
      if (Math.abs(mx) > cx + 8 || Math.abs(my) > cy + 8) return;
      if (c.kind === 'police') {
        ctx.fillStyle = (wantedLevel > 0 || c.chasing) ? (flash ? '#ef4444' : '#3b82f6') : '#60a5fa';
        ctx.beginPath(); ctx.arc(mx, my, (wantedLevel > 0 ? 3.8 : 2.6), 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = c.kind === 'taxi' ? '#fb923c' : (c.kind === 'bus' ? '#38bdf8' : '#94a3b8');
        ctx.fillRect(mx - 1.8, my - 1.8, 3.6, 3.6);
      }
    });

    ctx.rotate(-heading);
    ctx.fillStyle = '#38bdf8'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(7.5, 0); ctx.lineTo(-5.5, -4.8); ctx.lineTo(-2.8, 0); ctx.lineTo(-5.5, 4.8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    // Crisp North badge
    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(cx - 7, 2, 14, 10);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', cx, 7.5);
  }

  // ---- 17. SOFT BOUNCE COLLISIONS, TRAFFIC AI, POLICE CHASE & MISSIONS ----
  function resolveWorldCollisions(player, helpers) {
    const r = 0.68;
    let hitNormalX = 0, hitNormalZ = 0, hitWall = false;
    if (player.x < LIMIT_MIN_X) { player.x = LIMIT_MIN_X; hitNormalX =  1; hitWall = true; }
    if (player.x > LIMIT_MAX_X) { player.x = LIMIT_MAX_X; hitNormalX = -1; hitWall = true; }
    // Keep ground-level riders from clipping sideways into the elevated overpass piers
    if (player.bikeY < 1.1 && Math.abs(player.z) < 30 && player.x > BIKE_HWY_X - BIKE_HWY_HALF_W - 0.55 && player.x < BIKE_HWY_X + BIKE_HWY_HALF_W) {
      player.x = BIKE_HWY_X - BIKE_HWY_HALF_W - 0.55;
      hitNormalX = -1; hitWall = true;
    }
    if (player.z < LIMIT_MIN_Z) { player.z = LIMIT_MIN_Z; hitNormalZ =  1; hitWall = true; }
    if (player.z > LIMIT_MAX_Z) { player.z = LIMIT_MAX_Z; hitNormalZ = -1; hitWall = true; }

    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      const nearX = Math.max(b.minX, Math.min(player.x, b.maxX));
      const nearZ = Math.max(b.minZ, Math.min(player.z, b.maxZ));
      const dx = player.x - nearX, dz = player.z - nearZ;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 0.00001) {
          const d = Math.sqrt(d2);
          hitNormalX = dx / d; hitNormalZ = dz / d;
          player.x = nearX + hitNormalX * r;
          player.z = nearZ + hitNormalZ * r;
        } else {
          const dL = Math.abs(player.x - b.minX), dR = Math.abs(b.maxX - player.x);
          const dT = Math.abs(player.z - b.minZ), dB = Math.abs(b.maxZ - player.z);
          const m = Math.min(dL, dR, dT, dB);
          if (m === dL) { player.x = b.minX - r; hitNormalX = -1; }
          else if (m === dR) { player.x = b.maxX + r; hitNormalX = 1; }
          else if (m === dT) { player.z = b.minZ - r; hitNormalZ = -1; }
          else { player.z = b.maxZ + r; hitNormalZ = 1; }
        }
        hitWall = true;
      }
    }
    if (hitWall) {
      if (typeof helpers.onSoftBounce === 'function') {
        helpers.onSoftBounce(hitNormalX, hitNormalZ, 0.42);
      }
      if (player.speed > 18 && player.hitCooldown <= 0) {
        player.hitCooldown = 0.55;
        player.speed *= 0.62;
        helpers.onBump('wall');
      }
    }
  }

  const CARDINALS = [
    { h: 0, dx: 1, dz: 0 },
    { h: Math.PI, dx: -1, dz: 0 },
    { h: Math.PI / 2, dx: 0, dz: -1 },
    { h: -Math.PI / 2, dx: 0, dz: 1 },
  ];
  function pickNextRoadHeading(ix, iz, curHeading) {
    const valid = CARDINALS.filter(c => {
      const nx = ix + c.dx * 72, nz = iz + c.dz * 72;
      if (Math.abs(nx) > 146 || Math.abs(nz) > 146) return false;
      const rev = Math.abs(normAngle(c.h - (curHeading + Math.PI))) < 0.35;
      return !rev;
    });
    if (!valid.length) return normAngle(curHeading + Math.PI);
    const straight = valid.find(c => Math.abs(normAngle(c.h - curHeading)) < 0.35);
    if (straight && Math.random() < 0.60) return straight.h;
    return valid[Math.floor(Math.random() * valid.length)].h;
  }

  function step(dt, t, player, helpers) {
    skyMat.uniforms.uTime.value = t;
    skyDome.position.set(player.x, 0, player.z);
    if (lakeWaterTex) { lakeWaterTex.offset.x = (t * 0.018) % 1; lakeWaterTex.offset.y = Math.sin(t * 0.4) * 0.02; }

    if (isRaining && rainLines.visible) {
      const attr = rainGeo.attributes.position;
      const arr = attr.array;
      const windX = -1.6;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const ox = rainSeeds[i * 4 + 0];
        let oy = rainSeeds[i * 4 + 1] - rainSeeds[i * 4 + 3] * dt;
        const oz = rainSeeds[i * 4 + 2];
        if (oy < 0) oy += 18.0;
        rainSeeds[i * 4 + 1] = oy;
        const wx = player.x + (((ox - player.x * 0.65) % 44) + 66) % 44 - 22;
        const wz = player.z + (((oz - player.z * 0.65) % 44) + 66) % 44 - 22;
        const gy = (player.groundY || 0);
        const k = i * 6;
        arr[k + 0] = wx;
        arr[k + 1] = gy + oy;
        arr[k + 2] = wz;
        arr[k + 3] = wx + windX * 0.08;
        arr[k + 4] = gy + oy + 0.92;
        arr[k + 5] = wz + 0.05;
      }
      attr.needsUpdate = true;
    }

    trafficPhaseTimer = (trafficPhaseTimer + dt) % 16.0;
    ewGreenState = trafficPhaseTimer < 6.4 ? 'green' : (trafficPhaseTimer < 8.0 ? 'yellow' : 'red');
    nsGreenState = trafficPhaseTimer < 8.0 ? 'red' : (trafficPhaseTimer < 14.4 ? 'green' : 'yellow');
    if (ewGreenState !== lastEwState || nsGreenState !== lastNsState) {
      lastEwState = ewGreenState;
      lastNsState = nsGreenState;
      for (let i = 0; i < trafficLights.length; i++) {
        const tl = trafficLights[i];
        tl.ewR.forEach(m => m.color.set(ewGreenState === 'red' ? '#ff2424' : '#3a0e0e'));
        tl.ewY.forEach(m => m.color.set(ewGreenState === 'yellow' ? '#facc15' : '#382e08'));
        tl.ewG.forEach(m => m.color.set(ewGreenState === 'green' ? '#22c55e' : '#0a3319'));
        tl.nsR.forEach(m => m.color.set(nsGreenState === 'red' ? '#ff2424' : '#3a0e0e'));
        tl.nsY.forEach(m => m.color.set(nsGreenState === 'yellow' ? '#facc15' : '#382e08'));
        tl.nsG.forEach(m => m.color.set(nsGreenState === 'green' ? '#22c55e' : '#0a3319'));
      }
    }

    for (let i = 0; i < fountainJets.length; i++) {
      const fj = fountainJets[i];
      fj.mesh.scale.y = 4.2 + Math.sin(t * 2.2 + fj.phase) * 2.8 + Math.sin(t * 5.0 + fj.phase * 1.4) * 0.9;
      fj.mesh.position.y = fj.mesh.scale.y * 0.5 - 0.2;
    }

    const curM = MISSIONS[missionIdx];
    missionRing.scale.setScalar(1.0 + Math.sin(t * 4.5) * 0.08);
    missionCol.material.opacity = 0.28 + Math.sin(t * 3.2) * 0.10;
    missionPin.position.y = 2.75 + Math.sin(t * 3.8) * 0.20;
    missionPin.rotation.y = t * 1.9;
    if (missionCooldown > 0) missionCooldown = Math.max(0, missionCooldown - dt);
    if (!helpers.isQA && curM && missionCooldown <= 0) {
      const dm = Math.hypot(player.x - curM.x, player.z - curM.z);
      if (dm < 5.2) {
        missionCooldown = 1.6;
        const doneName = curM.name, reward = curM.reward;
        missionIdx = (missionIdx + 1) % MISSIONS.length;
        const nxt = MISSIONS[missionIdx];
        missionGrp.position.set(nxt.x, getGroundHeight(nxt.x, nxt.z), nxt.z);
        if (typeof helpers.onMissionArrive === 'function') helpers.onMissionArrive(doneName, reward, nxt.name);
      }
    }

    const groundY = getGroundHeight(player.x, player.z, player.bikeY);

    // Forward-only stunt jump ramps
    if (!helpers.isQA) {
      for (let i = 0; i < jumpRamps.length; i++) {
        const rp = jumpRamps[i];
        if (rp.cooldown > 0) rp.cooldown = Math.max(0, rp.cooldown - dt);
        const dx = player.x - rp.x, dz = player.z - rp.z;
        const c = Math.cos(rp.heading), s = Math.sin(rp.heading);
        const lx = dx * c - dz * s, lz = dx * s + dz * c;
        if (Math.abs(lx) < rp.len * 0.5 && Math.abs(lz) < rp.halfW) {
          const align = Math.cos(normAngle((player.heading ?? rp.heading) - rp.heading));
          if (align < -0.25 && player.bikeY < rp.height * 0.72) {
            player.x += c * (rp.len * 0.55 - lx);
            player.z -= s * (rp.len * 0.55 - lx);
            player.speed = Math.max(8, player.speed * 0.55);
          } else if (align > 0.1) {
            const rampFrac = (lx + rp.len * 0.5) / rp.len;
            const rampH = Math.max(0, rampFrac * rp.height);
            if (rampH > player.bikeY) player.bikeY = rampH;
            if (rampFrac > 0.80 && rp.cooldown <= 0 && player.speed > 18) {
              rp.cooldown = 1.1;
              helpers.onJumpLaunch(5.6 + Math.min(3.0, player.speed * 0.055));
            }
          }
        }
      }
    }

    let closestPoliceD = 999, closestPolice = null;
    const flashRed = Math.floor(t * 7.5) % 2 === 0;
    for (let i = 0; i < trafficCars.length; i++) {
      const car = trafficCars[i];
      const dToPlayer = Math.hypot(player.x - car.x, player.z - car.z);
      if (car.kind === 'police' && dToPlayer < closestPoliceD) { closestPoliceD = dToPlayer; closestPolice = car; }

      if (car.kind === 'police' && car.mesh.userData.redMat) {
        const active = (player.wanted > 0 || dToPlayer < 30);
        const rm = car.mesh.userData.redMat, bm = car.mesh.userData.blueMat;
        if (rm.emissive) {
          rm.color.set(active ? (flashRed ? '#ff2424' : '#3a0a0a') : '#b91c1c');
          rm.emissive.set(active ? (flashRed ? '#ff1e1e' : '#000000') : '#450a0a');
          rm.emissiveIntensity = active && flashRed ? 6.5 : 0.4;
          bm.color.set(active ? (!flashRed ? '#268cff' : '#0a1f44') : '#1d4ed8');
          bm.emissive.set(active ? (!flashRed ? '#1d8cff' : '#000000') : '#0c2461');
          bm.emissiveIntensity = active && !flashRed ? 6.5 : 0.4;
        } else {
          rm.color.set(active ? (flashRed ? '#ff1e1e' : '#2a0808') : '#991b1b');
          bm.color.set(active ? (!flashRed ? '#1d8cff' : '#081b38') : '#1e40af');
        }
      }

      if (!helpers.isQA) {
        const chaseRange = 88 + Math.max(0, player.wanted - 1) * 9;
        car.chasing = (car.kind === 'police' && player.wanted > 0 && dToPlayer < chaseRange);
        if (car.chasing) {
          if (car.sirenTimer <= 0 && dToPlayer < 58) { car.sirenTimer = 2.4; helpers.onPoliceSiren(); }
          car.sirenTimer = Math.max(0, car.sirenTimer - dt);
          const aimHeading = Math.atan2(-(player.z - car.z), player.x - car.x);
          const diff = normAngle(aimHeading - car.heading);
          const turnRate = 1.85 + player.wanted * 0.16;
          car.heading += Math.max(-turnRate * dt, Math.min(turnRate * dt, diff));
          car.targetHeading = car.heading;
          const chaseSpd = 10.8 + player.wanted * 1.75;
          car.curSpeed = THREE.MathUtils.lerp(car.curSpeed, dToPlayer < 4.5 ? 2.0 : chaseSpd, 1 - Math.exp(-4.5 * dt));
          const nx = car.x + Math.cos(car.heading) * car.curSpeed * dt;
          const nz = car.z - Math.sin(car.heading) * car.curSpeed * dt;
          const isCarBlocked = (tx, tz) => {
            if (tx < LIMIT_MIN_X + 2 || tx > 148 || Math.abs(tz) > LIMIT_MAX_Z - 2) return true;
            for (let b = 0; b < colliders.length; b++) {
              const c = colliders[b];
              if (tx > c.minX - 1.5 && tx < c.maxX + 1.5 && tz > c.minZ - 1.5 && tz < c.maxZ + 1.5) return true;
            }
            return false;
          };
          if (!isCarBlocked(nx, nz)) {
            car.x = nx; car.z = nz;
          } else if (!isCarBlocked(nx, car.z)) {
            car.x = nx; car.heading += (diff >= 0 ? 0.9 : -0.9) * dt;
          } else if (!isCarBlocked(car.x, nz)) {
            car.z = nz; car.heading += (diff >= 0 ? 0.9 : -0.9) * dt;
          } else {
            car.heading += (diff >= 0 ? 1.9 : -1.9) * dt;
          }
        } else {
          const hDiff = normAngle(car.targetHeading - car.heading);
          if (Math.abs(hDiff) > 0.01) car.heading += Math.max(-3.2 * dt, Math.min(3.2 * dt, hDiff));
          else car.heading = car.targetHeading;

          const fwdX = Math.cos(car.heading), fwdZ = -Math.sin(car.heading);
          const isEW = Math.abs(Math.cos(car.targetHeading)) > 0.7;
          let shouldStop = false;
          for (let ri = 0; ri < ROAD_CENTERS.length; ri++) {
            const rc = ROAD_CENTERS[ri];
            if (isEW) {
              const distToInt = (rc - car.x) * Math.sign(Math.cos(car.targetHeading));
              if (distToInt > 8.5 && distToInt < 14.5 && ewGreenState !== 'green') shouldStop = true;
            } else {
              const distToInt = (rc - car.z) * Math.sign(-Math.sin(car.targetHeading));
              if (distToInt > 8.5 && distToInt < 14.5 && nsGreenState !== 'green') shouldStop = true;
            }
          }
          if (dToPlayer < 7.0) {
            const dotP = ((player.x - car.x) * fwdX + (player.z - car.z) * fwdZ) / Math.max(0.1, dToPlayer);
            if (dotP > 0.72) shouldStop = true;
          }

          car.curSpeed = THREE.MathUtils.lerp(car.curSpeed, shouldStop ? 0 : car.baseSpeed, 1 - Math.exp(-6.0 * dt));
          car.x += fwdX * car.curSpeed * dt;
          car.z += fwdZ * car.curSpeed * dt;

          for (let ixIdx = 0; ixIdx < ROAD_CENTERS.length; ixIdx++) {
            const ix = ROAD_CENTERS[ixIdx];
            if (Math.abs(car.x - ix) < 3.6) {
              for (let izIdx = 0; izIdx < ROAD_CENTERS.length; izIdx++) {
                const iz = ROAD_CENTERS[izIdx];
                if (Math.abs(car.z - iz) < 3.6) {
                  const key = `${ix},${iz}`;
                  if (car.lastTurnKey !== key && Math.abs(hDiff) < 0.08) {
                    car.lastTurnKey = key;
                    const nextH = pickNextRoadHeading(ix, iz, car.targetHeading);
                    car.targetHeading = nextH;
                    if (Math.abs(Math.cos(nextH)) > 0.7) car.z = iz + (Math.cos(nextH) > 0 ? LANE_OFFSET : -LANE_OFFSET);
                    else car.x = ix + (-Math.sin(nextH) > 0 ? -LANE_OFFSET : LANE_OFFSET);
                  }
                }
              }
            }
          }
          car.x = Math.max(-146, Math.min(146, car.x));
          car.z = Math.max(-146, Math.min(146, car.z));
        }
      }

      car.mesh.position.set(car.x, 0, car.z);
      car.mesh.rotation.y = car.heading;

      if (car.nearMissCd > 0) car.nearMissCd = Math.max(0, car.nearMissCd - dt);
      // Soft physical car bounce + Near-Miss adrenaline bonus!
      if (!helpers.isQA && dToPlayer < car.halfL + 2.6 && player.bikeY < (car.kind === 'bus' ? 2.9 : 1.42)) {
        const cH = Math.cos(car.heading), sH = Math.sin(car.heading);
        const rdx = player.x - car.x, rdz = player.z - car.z;
        const locX = rdx * cH - rdz * sH;
        const locZ = rdx * sH + rdz * cH;
        const padX = car.halfL + 0.50, padZ = car.halfW + 0.44;
        if (Math.abs(locX) < padX && Math.abs(locZ) < padZ) {
          car.nearMissCd = 2.0;
          const pushSign = locZ >= 0 ? 1 : -1;
          const overlap = padZ - Math.abs(locZ);
          const nx = sH * pushSign, nz = cH * pushSign;
          player.x += nx * (overlap + 0.04);
          player.z += nz * (overlap + 0.04);
          if (typeof helpers.onSoftBounce === 'function') helpers.onSoftBounce(nx, nz, 1.35);
          if (player.hitCooldown <= 0) {
            player.hitCooldown = 0.95;
            const impactSpd = player.speed;
            player.speed = Math.max(8, player.speed * 0.52);
            helpers.onBump(car.kind === 'police' ? 'police' : 'car', car.kind, {
              nx, nz, impactSpd, carX: car.x, carZ: car.z,
            });
          }
        } else if (!player.isOnFoot && car.nearMissCd <= 0 && player.hitCooldown <= 0 && player.speed >= 36
                   && Math.abs(locX) < padX + 0.95 && Math.abs(locZ) < padZ + 1.45) {
          car.nearMissCd = 2.6;
          if (typeof helpers.onNearMiss === 'function') helpers.onNearMiss(car.kind, player.speed);
        }
      }
      // Close-range police arrest trigger while wanted!
      if (!helpers.isQA && car.kind === 'police' && player.wanted > 0 && dToPlayer < 4.4 && (player.speed < 24 || player.isOnFoot)) {
        if (typeof helpers.onPoliceCatch === 'function') helpers.onPoliceCatch(car.x, car.z);
      }
    }

    if (closestPolice && closestPoliceD < 40 && (player.wanted > 0 || closestPoliceD < 28)) {
      policeSirenLight.position.set(closestPolice.x, 2.05, closestPolice.z);
      policeSirenLight.color.set(flashRed ? '#ff1e1e' : '#1d90ff');
      policeSirenLight.intensity = player.wanted > 0 ? 11.0 : 6.5;
    } else {
      policeSirenLight.intensity = 0.0;
    }

    if (!helpers.isQA && closestPolice && player.wanted < 5) {
      if (closestPoliceD < 14.0 && player.skidding && player.speed > 24 && player.wanted === 0) {
        helpers.onWantedTrigger('skid');
      } else if (closestPoliceD < 36.0 && player.speed > 115 && (carSpeedCd <= 0)) {
        carSpeedCd = 7.0;
        helpers.onWantedTrigger('speed');
      }
    }
    if (carSpeedCd > 0) carSpeedCd = Math.max(0, carSpeedCd - dt);

    let isEscaping = false, escapeRemSec = 0;
    if (!helpers.isQA && player.wanted > 0) {
      if (closestPoliceD > 50) {
        isEscaping = true; player.escapeTimer += dt;
        escapeRemSec = Math.max(1, Math.ceil(8.5 - player.escapeTimer));
        if (player.escapeTimer >= 8.5) helpers.onWantedEscaped();
      } else {
        player.escapeTimer = Math.max(0, player.escapeTimer - dt * 0.8);
      }
    }

    // Breakable traffic cones & barricades (SMASH through during FEVER boost!)
    for (let i = 0; i < smashProps.length; i++) {
      const sp = smashProps[i];
      if (sp.respawn > 0) {
        sp.respawn = Math.max(0, sp.respawn - dt);
        if (sp.respawn === 0) sp.mesh.visible = true;
        continue;
      }
      if (!helpers.isQA && Math.abs(player.bikeY - sp.y) < 1.35) {
        const dSp = Math.hypot(player.x - sp.x, player.z - sp.z);
        if (dSp < sp.r) {
          sp.mesh.visible = false;
          sp.respawn = player.fever ? 18.0 : 14.0;
          if (player.fever) {
            if (typeof helpers.onSmashObstacle === 'function') helpers.onSmashObstacle(sp.x, sp.y + 0.5, sp.z, sp.kind);
          } else {
            player.speed = Math.max(6, player.speed * 0.84);
            if (typeof helpers.onBumpCone === 'function') helpers.onBumpCone(sp.x, sp.y + 0.4, sp.z, sp.kind);
          }
        }
      }
    }

    if (!helpers.isQA) resolveWorldCollisions(player, helpers);
    let missionArrow = '↑';
    if (curM) {
      const targetH = Math.atan2(-(curM.z - player.z), curM.x - player.x);
      const rel = normAngle(targetH - (player.heading || 0));
      const arrows = ['↑', '↖', '←', '↙', '↓', '↘', '→', '↗'];
      missionArrow = arrows[Math.round(rel / (Math.PI / 4) + 8) % 8];
    }
    return {
      zoneName: getZoneName(player.x, player.z),
      groundY,
      closestPoliceD,
      isEscaping,
      escapeRemSec,
      missionName: curM ? curM.name : '',
      missionDistM: curM ? Math.round(Math.hypot(player.x - curM.x, player.z - curM.z)) : 0,
      missionArrow,
    };
  }

  function setQaShowcaseScene(mode) {
    if (mode === 'intersection') {
      trafficCars[0].x =  2.8; trafficCars[0].z = -2.2; trafficCars[0].heading = Math.PI * 0.88; trafficCars[0].targetHeading = trafficCars[0].heading;
      trafficCars[5].x = -3.8; trafficCars[5].z = -2.7; trafficCars[5].heading = 0.08;           trafficCars[5].targetHeading = trafficCars[5].heading;
      trafficCars[9].x = 16.5; trafficCars[9].z = -2.7; trafficCars[9].heading = Math.PI;        trafficCars[9].targetHeading = trafficCars[9].heading;
    } else if (mode === 'ipark') {
      trafficCars[5].x = -24; trafficCars[5].z = -2.7; trafficCars[5].heading = Math.PI; trafficCars[5].targetHeading = Math.PI;
      trafficCars[0].x = -12; trafficCars[0].z =  2.7; trafficCars[0].heading = 0;       trafficCars[0].targetHeading = 0;
      trafficCars[9].x =   6; trafficCars[9].z = -2.7; trafficCars[9].heading = Math.PI; trafficCars[9].targetHeading = Math.PI;
    }
    trafficCars.forEach(c => { c.mesh.position.set(c.x, 0, c.z); c.mesh.rotation.y = c.heading; });
  }

  function setLiveShadows(enabled) {
    carShadowMeshes.forEach(sh => { sh.visible = !enabled; });
  }

  function getSunDir(mode = 'night') {
    return (SUN_DIRS[mode] || SUN_DIRS.night).clone();
  }

  function applySurfaceWetness() {
    const isDay = curTimeMode === 'day', isSun = curTimeMode === 'sunset';
    const rRough = isRaining ? 0.14 : (isDay ? 0.56 : (isSun ? 0.38 : 0.34));
    const rMetal = isRaining ? 0.52 : (isDay ? 0.16 : (isSun ? 0.28 : 0.30));
    const rEnv   = isRaining ? 1.88 : (isDay ? 0.85 : (isSun ? 1.35 : 1.15));
    [roadMatEW, roadMatNS].forEach(m => { m.roughness = rRough; m.metalness = rMetal; m.envMapIntensity = rEnv; m.needsUpdate = true; });
    [matBikeRed, archDeckMat].forEach(m => {
      m.roughness = isRaining ? 0.22 : (isDay ? 0.68 : (isSun ? 0.50 : 0.46));
      m.metalness = isRaining ? 0.36 : (isDay ? 0.08 : (isSun ? 0.18 : 0.18));
      m.envMapIntensity = isRaining ? 1.72 : (isDay ? 0.95 : 1.28);
      m.needsUpdate = true;
    });
    rainLines.visible = isRaining;
    rainMat.color.set(isDay ? '#dbeafe' : (isSun ? '#fde68a' : '#bae6fd'));
    rainMat.opacity = isDay ? 0.44 : (isSun ? 0.50 : 0.62);
    if (isRaining) {
      skyMat.uniforms.uStarsAlpha.value = 0.0;
      skyMat.uniforms.uCloudAlpha.value = 0.88;
    }
  }

  function setWeather(mode = 'clear') {
    isRaining = (mode === 'rain');
    setTimeOfDay(curTimeMode);
  }

  function setTimeOfDay(mode = 'night') {
    curTimeMode = mode;
    const isDay = mode === 'day', isSun = mode === 'sunset';
    const sunD = SUN_DIRS[mode] || SUN_DIRS.night;
    skyMat.uniforms.uSunDir.value.copy(sunD);
    if (isDay) {
      skyMat.uniforms.uTopColor.value.set('#0e499c');
      skyMat.uniforms.uMidColor.value.set('#2c7fd6');
      skyMat.uniforms.uHorizonColor.value.set('#8abce8');
      skyMat.uniforms.uSunColor.value.set('#ffe8ad');
      skyMat.uniforms.uSunSize.value = 0.9987;
      skyMat.uniforms.uHaloPower.value = 44.0;
      skyMat.uniforms.uHaloGain.value = 0.20;
      skyMat.uniforms.uCloudLit.value.set('#d5e3f2');
      skyMat.uniforms.uCloudShade.value.set('#6f96c0');
      skyMat.uniforms.uCloudAlpha.value = 0.68;
      skyMat.uniforms.uStarsAlpha.value = 0.0;
    } else if (isSun) {
      skyMat.uniforms.uTopColor.value.set('#181f52');
      skyMat.uniforms.uMidColor.value.set('#a8423f');
      skyMat.uniforms.uHorizonColor.value.set('#e89448');
      skyMat.uniforms.uSunColor.value.set('#ffc56e');
      skyMat.uniforms.uSunSize.value = 0.9974;
      skyMat.uniforms.uHaloPower.value = 18.0;
      skyMat.uniforms.uHaloGain.value = 0.34;
      skyMat.uniforms.uCloudLit.value.set('#f7b573');
      skyMat.uniforms.uCloudShade.value.set('#4c2b48');
      skyMat.uniforms.uCloudAlpha.value = 0.72;
      skyMat.uniforms.uStarsAlpha.value = 0.0;
    } else {
      skyMat.uniforms.uTopColor.value.set('#020714');
      skyMat.uniforms.uMidColor.value.set('#091933');
      skyMat.uniforms.uHorizonColor.value.set('#1e2d4a');
      skyMat.uniforms.uSunColor.value.set('#dbeafe');
      skyMat.uniforms.uSunSize.value = 0.9991;
      skyMat.uniforms.uHaloPower.value = 26.0;
      skyMat.uniforms.uHaloGain.value = 0.24;
      skyMat.uniforms.uCloudLit.value.set('#2d4368');
      skyMat.uniforms.uCloudShade.value.set('#070f20');
      skyMat.uniforms.uCloudAlpha.value = 0.26;
      skyMat.uniforms.uStarsAlpha.value = 0.90;
    }
    panoCyl.visible = !isDay && !isSun;
    panoCyl.material.color.set('#8da2be');
    panoCyl.material.opacity = 0.72;
    panoCyl.material.transparent = true;

    applySurfaceWetness();
    matSidewalk.color.set(isDay ? '#e2e9f0' : (isSun ? '#f8dac4' : '#ffffff'));
    matParkGrass.color.set(isDay ? '#367d48' : (isSun ? '#2c5438' : '#0d2216'));
    groundBase.material.color.set(isDay ? '#8ea0b2' : (isSun ? '#4c342e' : '#0c1017'));
    const emMul = isDay ? 0.08 : (isSun ? 0.42 : 1.0);
    buildingEmMats.forEach(entry => { entry.m.emissiveIntensity = entry.night * emMul; });
    warmPoolMeshMats.forEach(m => { m.visible = !isDay; m.opacity = isSun ? 0.40 : 1.0; });
  }

  return {
    attachRealVehicles,
    attachGtaProps,
    step,
    drawMinimap,
    getZoneName,
    getGroundHeight,
    setTimeOfDay,
    setWeather,
    setLiveShadows,
    getSunDir,
    setQaShowcaseScene,
    SPAWN_POINTS: {
      ipark:   { x: -46,   z:   2.65, heading: 0,           label: '목동센트럴아이파크위브 정문' },
      station: { x: -16,   z:   2.65, heading: 0,           label: '신정네거리역 사거리' },
      market:  { x: -36,   z:  16.0,  heading: -Math.PI/2,  label: '신곡시장 먹거리골목' },
      lake:    { x:  18,   z: -146.5, heading: Math.PI,     label: '서서울호수공원 소리분수' },
      park:    { x:  36,   z:  26.0,  heading: -Math.PI/2,  label: '계남근린공원 · 학원가' },
      hangang: { x: 152.8, z: -56.0,  heading: -Math.PI/2,  label: '안양천·한강 붉은 자전거길' },
    },
  };
}
