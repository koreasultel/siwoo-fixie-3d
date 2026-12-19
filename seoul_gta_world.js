// =========================================================================
// SIWOO FIXIE 3D — 양천구 신월동 · 목동센트럴아이파크위브 REAL 3D OPEN-WORLD GTA
// Optimized v2: InstancedMesh Batching (~730 draw calls -> ~11), Cached Car
// Palettes, Dark Tinted 6715 Bus Glass, Forward-Only Jump Ramps, Natural
// Intersection Turning Traffic, Police Escape Timer & Neighborhood Missions!
// =========================================================================

export function createSeoulGtaWorld(THREE, rideWorld, deps) {
  const {
    hanPanoTex,
    policeSirenLight,
    ridePassLampA,
    ridePassLampB,
    isMobile,
  } = deps;

  const WORLD_LIMIT = 81.5;
  const ROAD_CENTERS = [-72, 0, 72];
  const ROAD_HALF_W = 5.4;
  const LANE_OFFSET = 2.7;

  const colliders = [];
  const jumpRamps = [];
  const streetLamps = [];
  const trafficLights = [];
  const fountainJets = [];
  const trafficCars = [];
  const buildingBlocks = [];
  let lakeWaterTex = null;
  let trafficPhaseTimer = 0;
  let ewGreenState = 'green';
  let nsGreenState = 'red';

  // ---- 0. NEIGHBORHOOD DELIVERY / CHECK-IN MISSION WAYPOINTS ----
  const MISSIONS = [
    { key: 'station', name: '신정네거리역', x:  -9.0, z:   2.7, reward: 300 },
    { key: 'lake',    name: '서서울호수',   x:   0.0, z: -74.7, reward: 350 },
    { key: 'park',    name: '계남공원·한강', x:  74.7, z:  28.0, reward: 350 },
    { key: 'market',  name: '신곡시장',     x: -32.0, z:   2.7, reward: 300 },
    { key: 'ipark',   name: '아이파크정문', x: -34.0, z:  -2.7, reward: 300 },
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
  missionRing.position.y = 0.05;
  const missionCol = new THREE.Mesh(
    new THREE.CylinderGeometry(1.78, 1.78, 0.95, 28, 1, true),
    new THREE.MeshBasicMaterial({ color: '#facc15', alphaMap: beaconAlphaTex, transparent: true, opacity: 0.34, side: THREE.FrontSide, depthWrite: false, toneMapped: false })
  );
  missionCol.position.y = 0.48;
  const missionPin = new THREE.Mesh(
    new THREE.ConeGeometry(0.34, 0.62, 4),
    new THREE.MeshBasicMaterial({ color: '#facc15', toneMapped: false })
  );
  missionPin.rotation.x = Math.PI;
  missionPin.position.y = 2.65;
  missionGrp.add(missionRing, missionCol, missionPin);
  missionGrp.position.set(MISSIONS[0].x, 0, MISSIONS[0].z);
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

  const asphaltDiff  = loadTex('assets/textures/seoul_asphalt_diff.webp', 26, 2.2, true);
  const asphaltNrm   = loadTex('assets/textures/seoul_asphalt_nrm.webp',  26, 2.2, false);
  const asphaltRough = loadTex('assets/textures/seoul_asphalt_rough.webp', 26, 2.2, false);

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
    t.repeat.set(14, 14);
    t.anisotropy = isMobile ? 2 : 4;
    return t;
  })();

  const matSidewalk    = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.86, metalness: 0.05 });
  const matCurb        = new THREE.MeshStandardMaterial({ color: '#5b6472', roughness: 0.82, metalness: 0.06 });
  const matPole        = new THREE.MeshStandardMaterial({ color: '#27313f', metalness: 0.78, roughness: 0.34 });
  const matSteel       = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.25 });
  const matGlassCanopy = new THREE.MeshStandardMaterial({ color: '#1b3a5c', roughness: 0.14, metalness: 0.65, transparent: true, opacity: 0.72 });
  const matParkGrass   = new THREE.MeshStandardMaterial({ color: '#0c1d13', roughness: 0.96, metalness: 0.02 });
  const matLampWarm    = new THREE.MeshBasicMaterial({ color: '#fef08a', toneMapped: false });
  const matLampCool    = new THREE.MeshBasicMaterial({ color: '#e0f2fe', toneMapped: false });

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
  const warmPoolMat  = makeLightPoolMat('253, 212, 128', 0.19);
  const coolPoolMat  = makeLightPoolMat('145, 205, 255', 0.16);
  const shopSpillMat = makeLightPoolMat('255, 224, 165', 0.24);
  const carBeamMat   = makeLightPoolMat('254, 249, 195', 0.28);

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

  // Shared helper for InstancedMesh matrix batching (dramatic mobile draw-call reduction!)
  const tmpDummy = new THREE.Object3D();
  function buildInstanced(geo, mat, matrices) {
    if (!matrices.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) im.setMatrixAt(i, matrices[i]);
    im.instanceMatrix.needsUpdate = true;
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

  // ---- 2. CLEAN DEEP SEOUL NIGHT SKY DOME & DISTANT HORIZON ----
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(220, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#050a15', side: THREE.BackSide, fog: false })
  );
  rideWorld.add(skyDome);

  const panoCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(185, 185, 72, 48, 1, true),
    new THREE.MeshBasicMaterial({ map: hanPanoTex, color: '#8da2be', side: THREE.BackSide, fog: false })
  );
  panoCyl.rotation.y = -Math.PI * 0.42;
  panoCyl.position.set(0, 12, 0);
  rideWorld.add(panoCyl);

  // ---- 3. REAL PHOTO-SCANNED POLYHAVEN PBR ASPHALT ROADS + INSTANCED MARKINGS (2 DRAW CALLS!) ----
  const groundBase = new THREE.Mesh(
    new THREE.PlaneGeometry(360, 360),
    new THREE.MeshStandardMaterial({ color: '#0c1017', roughness: 0.94, metalness: 0.02 })
  );
  groundBase.rotation.x = -Math.PI / 2;
  groundBase.position.y = -0.04;
  rideWorld.add(groundBase);

  const roadMatEW = new THREE.MeshStandardMaterial({
    map: asphaltDiff, normalMap: asphaltNrm, normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: asphaltRough, color: new THREE.Color('#474d57'), roughness: 0.78, metalness: 0.06,
  });

  const aspDiffNS = asphaltDiff.clone(); aspDiffNS.needsUpdate = true; aspDiffNS.repeat.set(2.2, 26);
  const aspNrmNS  = asphaltNrm.clone();  aspNrmNS.needsUpdate = true;  aspNrmNS.repeat.set(2.2, 26);
  const aspRghNS  = asphaltRough.clone(); aspRghNS.needsUpdate = true; aspRghNS.repeat.set(2.2, 26);
  const roadMatNS = new THREE.MeshStandardMaterial({
    map: aspDiffNS, normalMap: aspNrmNS, normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: aspRghNS, color: new THREE.Color('#474d57'), roughness: 0.78, metalness: 0.06,
  });

  const yellowLineMat = new THREE.MeshStandardMaterial({ color: '#d4a024', roughness: 0.88, metalness: 0.02, transparent: true, opacity: 0.78 });
  const whiteLineMat  = new THREE.MeshStandardMaterial({ color: '#cfd6e0', roughness: 0.88, metalness: 0.02, transparent: true, opacity: 0.68 });
  const yellowMats = [];
  const whiteMats  = [];

  ROAD_CENTERS.forEach(cz => {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(168, ROAD_HALF_W * 2), roadMatEW);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.002, cz);
    rideWorld.add(road);

    [-36, 36].forEach(midX => {
      [-0.13, 0.13].forEach(offZ => pushMat(yellowMats, midX, 0.009, cz + offZ, -Math.PI / 2, 0, 0, 54, 0.10, 1));
      [-LANE_OFFSET, LANE_OFFSET].forEach(laneOff => {
        for (let dx = -24; dx <= 24; dx += 6.0) {
          pushMat(whiteMats, midX + dx, 0.009, cz + laneOff, -Math.PI / 2, 0, 0, 2.5, 0.12, 1);
        }
      });
    });
  });

  ROAD_CENTERS.forEach(cx => {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF_W * 2, 168), roadMatNS);
    road.rotation.x = -Math.PI / 2;
    road.position.set(cx, 0.004, 0);
    rideWorld.add(road);

    [-36, 36].forEach(midZ => {
      [-0.13, 0.13].forEach(offX => pushMat(yellowMats, cx + offX, 0.010, midZ, -Math.PI / 2, 0, 0, 0.10, 54, 1));
      [-LANE_OFFSET, LANE_OFFSET].forEach(laneOff => {
        for (let dz = -24; dz <= 24; dz += 6.0) {
          pushMat(whiteMats, cx + laneOff, 0.010, midZ + dz, -Math.PI / 2, 0, 0, 0.12, 2.5, 1);
        }
      });
    });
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
    [-7.1, 7.1].forEach(ox => {
      for (let s = -4.1; s <= 4.11; s += 1.02) pushMat(whiteMats, ix + ox, 0.012, iz + s, -Math.PI / 2, 0, 0, 2.6, 0.44, 1);
      pushMat(whiteMats, ix + ox + (ox > 0 ? 2.0 : -2.0), 0.012, iz + (ox > 0 ? -2.6 : 2.6), -Math.PI / 2, 0, 0, 0.28, 4.7, 1);
    });
    [-7.1, 7.1].forEach(oz => {
      for (let s = -4.1; s <= 4.11; s += 1.02) pushMat(whiteMats, ix + s, 0.012, iz + oz, -Math.PI / 2, 0, 0, 0.44, 2.6, 1);
      pushMat(whiteMats, ix + (oz > 0 ? 2.6 : -2.6), 0.012, iz + oz + (oz > 0 ? 2.0 : -2.0), -Math.PI / 2, 0, 0, 4.7, 0.28, 1);
    });
  }));

  const unitPlaneGeo = new THREE.PlaneGeometry(1, 1);
  buildInstanced(unitPlaneGeo, yellowLineMat, yellowMats);
  buildInstanced(unitPlaneGeo, whiteLineMat,  whiteMats);
  buildInstanced(unitPlaneGeo, intMat,        intPatchMats);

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
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 6.0, 8), matPole);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(0, 5.4, 3.0);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 1.36), boxMat);
      housing.position.set(0, 5.4, 4.0);
      const rM = new THREE.MeshBasicMaterial({ color: '#ef4444', toneMapped: false });
      const yM = new THREE.MeshBasicMaterial({ color: '#3b2e07', toneMapped: false });
      const gM = new THREE.MeshBasicMaterial({ color: '#0b3b1e', toneMapped: false });
      const lR = new THREE.Mesh(new THREE.CircleGeometry(0.135, 10), rM);
      const lY = new THREE.Mesh(new THREE.CircleGeometry(0.135, 10), yM);
      const lG = new THREE.Mesh(new THREE.CircleGeometry(0.135, 10), gM);
      [-0.41, 0, 0.41].forEach((oz, li) => {
        const m = li === 0 ? lR : (li === 1 ? lY : lG);
        m.rotation.y = -Math.PI / 2;
        m.position.set(-0.15, 5.4, 4.0 + oz);
        p.add(m);
      });
      if (cfg.isEW) { tlGroup.ewR.push(rM); tlGroup.ewY.push(yM); tlGroup.ewG.push(gM); }
      else          { tlGroup.nsR.push(rM); tlGroup.nsY.push(yM); tlGroup.nsG.push(gM); }

      if (idx === 0 && signMain) {
        const sMat = makeSignMat(signMain, signSub, '#0f5132', '#ffffff', '#e2e8f0', 512, 160, false, false);
        const sb = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.90, 3.1), [
          matPole, sMat, matPole, matPole, matPole, matPole
        ]);
        sb.position.set(0, 5.4, 1.8);
        p.add(sb);
      }
      p.add(pole, arm, housing);
      g.add(p);
    });
    rideWorld.add(g);
    trafficLights.push(tlGroup);
  }

  addKoreanTrafficLightGantry(0, 0,   '신정네거리역 · 신월로', '← 서서울호수   목동·안양천 →');
  addKoreanTrafficLightGantry(-72, 0, '신곡시장 · 목동센트럴', '↑ 서서울호수공원   신월로 →');
  addKoreanTrafficLightGantry(72, 0,  '안양천 · 한강 자전거길', '← 신정네거리역   계남공원 →');
  addKoreanTrafficLightGantry(0, -72, '서서울호수공원 · 남부순환로', '소리분수 야경 · 호수 산책로');
  addKoreanTrafficLightGantry(0, 72,  '계남근린공원 · 양천 학원가', '← 신곡시장   한강 연결로 →');

  // ---- 4. GRANITE SIDEWALK BLOCKS + KOREAN COMMERCIAL BUILDINGS ----
  function addSidewalkBlock(cx, cz, w, d) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), matSidewalk);
    sw.position.set(cx, 0.08, cz);
    const curbRim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.14, d + 0.24), matCurb);
    curbRim.position.set(cx, 0.07, cz);
    rideWorld.add(curbRim, sw);
    buildingBlocks.push({ cx, cz, w, d });
  }
  [[-36, -36], [36, -36], [-36, 36], [36, 36]].forEach(([bx, bz]) => addSidewalkBlock(bx, bz, 56.2, 56.2));

  function addKoreanBuilding(cx, cz, w, d, upperH, opts = {}) {
    const {
      storeMat = matStore2,
      upperMat = matComm2x2,
      storeH = 3.9,
      signs = [],
      registerCollider = true,
      label = '건물',
      spillSide = null,
    } = opts;
    const g = new THREE.Group();
    g.position.set(cx, 0.16, cz);

    const groundMesh = new THREE.Mesh(new THREE.BoxGeometry(w, storeH, d), [
      storeMat, storeMat, matRoofDark, matRoofDark, storeMat, storeMat
    ]);
    groundMesh.position.y = storeH * 0.5;
    g.add(groundMesh);

    if (upperH > 0.5) {
      const upperMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, upperH, d + 0.08), [
        upperMat, upperMat, matRoofDark, matRoofDark, upperMat, upperMat
      ]);
      upperMesh.position.y = storeH + upperH * 0.5;
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.45, d + 0.24), matRoofDark);
      parapet.position.y = storeH + upperH + 0.22;
      g.add(upperMesh, parapet);
    }

    if (spillSide) {
      const sp = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.92, 4.6), shopSpillMat);
      sp.rotation.x = -Math.PI / 2;
      if (spillSide === 'S') sp.position.set(0, 0.02, d * 0.5 + 2.1);
      else if (spillSide === 'N') sp.position.set(0, 0.02, -d * 0.5 - 2.1);
      else if (spillSide === 'E') { sp.rotation.z = Math.PI / 2; sp.position.set(w * 0.5 + 2.1, 0.02, 0); }
      else { sp.rotation.z = Math.PI / 2; sp.position.set(-w * 0.5 - 2.1, 0.02, 0); }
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
      const yPos = s.yOff ?? (isVert ? (storeH + Math.min(upperH * 0.55, 4.2)) : (storeH + 0.52));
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

  // ---- 5. NW BLOCK: 목동센트럴아이파크위브 정문 · 고층 아파트 · 시우 픽시샵 ----
  (() => {
    const gate = new THREE.Group();
    gate.position.set(-34, 0.16, -9.8);
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#2b3444', roughness: 0.44, metalness: 0.24 });
    const trimGold = new THREE.MeshBasicMaterial({ color: '#fde68a', toneMapped: false });
    const pillL = new THREE.Mesh(new THREE.BoxGeometry(2.0, 5.4, 2.0), stoneMat); pillL.position.set(-6.2, 2.7, 0);
    const pillR = pillL.clone(); pillR.position.x = 6.2;
    const beam  = new THREE.Mesh(new THREE.BoxGeometry(16.0, 1.85, 2.3), stoneMat); beam.position.set(0, 5.55, 0);
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.10, 0.10), trimGold); ledStrip.position.set(0, 4.62, 1.18);
    const gateSignMat = makeSignMat('목동센트럴 아이파크위브', "MOKDONG CENTRAL IPARK WE'VE · 정문", '#0f172a', '#f8fafc', '#38bdf8', 768, 160, false, true);
    const gateBoard = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 1.50), gateSignMat);
    gateBoard.position.set(0, 5.56, 1.18);
    const gateBoardBack = gateBoard.clone(); gateBoardBack.rotation.y = Math.PI; gateBoardBack.position.z = -1.18;
    const gateGlow = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.5), shopSpillMat);
    gateGlow.rotation.x = -Math.PI / 2; gateGlow.position.set(0, 0.02, 2.2);
    gate.add(pillL, pillR, beam, ledStrip, gateBoard, gateBoardBack, gateGlow);
    rideWorld.add(gate);
    colliders.push({ minX: -41.2, maxX: -39.0, minZ: -11.0, maxZ: -8.6, label: '아이파크 문주' });
    colliders.push({ minX: -29.0, maxX: -26.8, minZ: -11.0, maxZ: -8.6, label: '아이파크 문주' });
  })();

  [
    { x: -48, z: -26, w: 18, d: 11, h: 30, dong: '101동' },
    { x: -24, z: -28, w: 18, d: 11, h: 34, dong: '103동' },
    { x: -44, z: -48, w: 20, d: 11, h: 32, dong: '105동' },
    { x: -20, z: -50, w: 16, d: 11, h: 28, dong: '107동' },
  ].forEach(tw => {
    const g = new THREE.Group();
    g.position.set(tw.x, 0.16, tw.z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(tw.w, tw.h, tw.d), [
      matIparkSide, matIparkSide, matRoofDark, matRoofDark, matIparkTower, matIparkTower
    ]);
    body.position.y = tw.h * 0.5;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(tw.w + 0.4, 1.3, tw.d + 0.4), matRoofDark);
    crown.position.y = tw.h + 0.65;
    const crownGlow = new THREE.Mesh(new THREE.BoxGeometry(tw.w + 0.5, 0.16, tw.d + 0.5), new THREE.MeshBasicMaterial({ color: '#60a5fa', toneMapped: false }));
    crownGlow.position.y = tw.h + 1.24;
    const ipLogo = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 1.5),
      makeSignMat(`IPARK · ${tw.dong}`, '', '#0c1932', '#ffffff', '#38bdf8', 384, 96, false, true)
    );
    ipLogo.position.set(0, tw.h - 1.2, tw.d * 0.5 + 0.08);
    g.add(body, crown, crownGlow, ipLogo);
    rideWorld.add(g);
    colliders.push({ minX: tw.x - tw.w * 0.5, maxX: tw.x + tw.w * 0.5, minZ: tw.z - tw.d * 0.5, maxZ: tw.z + tw.d * 0.5, label: '아이파크 아파트' });
  });

  addKoreanBuilding(-52, -13.2, 16, 8.4, 5.2, {
    storeMat: matStore3, upperMat: matCommBrick, label: '시우 픽시샵 상가', spillSide: 'S',
    signs: [
      { side: 'S', text: '시우 FIXIE SHOP', sub: '픽시 튜닝 · 정비 · 신월동', bg: '#7f1d1d', fg: '#ffffff', border: '#fde047', w: 5.4, h: 1.25, along: 1.2 },
      { side: 'S', text: '편의점', bg: '#047857', fg: '#ffffff', border: '#6ee7b7', vert: true, h: 3.1, along: -6.2 },
    ]
  });
  addKoreanBuilding(-17.5, -13.2, 16.5, 8.4, 9.2, {
    storeMat: matStore3, upperMat: matComm2x2, label: '단지앞 상가', spillSide: 'S',
    signs: [
      { side: 'S', text: '메가커피 · 다이소', sub: '목동센트럴 상가', bg: '#1e293b', fg: '#fde047', border: '#facc15', w: 5.2, h: 1.15, along: -1.0 },
      { side: 'S', text: '신월동', bg: '#1d4ed8', fg: '#ffffff', border: '#93c5fd', vert: true, h: 3.8, along: 6.4 },
      { side: 'E', text: '스타벅스', bg: '#065f46', fg: '#ffffff', border: '#34d399', vert: true, h: 3.8, along: 1.0 },
    ]
  });

  // ---- 6. NE BLOCK: 2호선 신정네거리역 사거리 상권 ----
  (() => {
    const sub = new THREE.Group();
    sub.position.set(13.2, 0.16, -12.0);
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
    colliders.push({ minX: 10.0, maxX: 16.5, minZ: -14.5, maxZ: -9.5, label: '신정네거리역 출구' });
  })();

  addKoreanBuilding(30, -14.6, 20, 11, 14, {
    storeMat: matStore3, upperMat: matComm3x2, label: '신정네거리 상가', spillSide: 'S',
    signs: [
      { side: 'S', text: '노래방', bg: '#701a75', fg: '#f5d0fe', border: '#e879f9', vert: true, h: 4.4, along: -6.5 },
      { side: 'S', text: '치킨·호프', bg: '#9a3412', fg: '#fef08a', border: '#fb923c', vert: true, h: 4.2, along: 6.8 },
      { side: 'S', text: '신정네거리 프라자', sub: 'PC방 · 당구장 · 학원', bg: '#1e3a8a', fg: '#ffffff', border: '#60a5fa', w: 6.2, h: 1.2 },
    ]
  });
  addKoreanBuilding(53, -15.5, 16, 12, 11, {
    storeMat: matStore2, upperMat: matComm2x2, label: '목동방면 상가', spillSide: 'S',
    signs: [
      { side: 'S', text: '피시방', bg: '#0c4a6e', fg: '#38bdf8', border: '#38bdf8', vert: true, h: 4.0, along: -4.8 },
      { side: 'E', text: '한강·안양천', sub: '직진 200m →', bg: '#0f5132', fg: '#ffffff', border: '#86efac', w: 4.8, h: 1.2 },
    ]
  });
  addKoreanBuilding(20, -39, 18, 16, 17, {
    storeMat: matStore3, upperMat: matComm3x2, label: '역세권 오피스텔', spillSide: 'W',
    signs: [
      { side: 'W', text: '양천학원', bg: '#1e3a8a', fg: '#ffffff', border: '#93c5fd', vert: true, h: 4.6, along: 2.0 },
      { side: 'W', text: '편의점', bg: '#047857', fg: '#ffffff', border: '#6ee7b7', vert: true, h: 3.4, along: -5.5 },
    ]
  });
  addKoreanBuilding(48, -44, 22, 18, 20, {
    storeMat: matStore3, upperMat: matIparkTower, label: '신정 타워',
    signs: [{ side: 'N', text: '서서울호수공원', sub: '맞은편 진입', bg: '#0f5132', fg: '#ffffff', border: '#6ee7b7', w: 6.0, h: 1.2 }]
  });

  // ---- 7. SW BLOCK: 신곡시장 & 신월동 상가 ----
  addKoreanBuilding(-21, 14.8, 22, 11, 10, {
    storeMat: matStore3, upperMat: matCommBrick, label: '신곡시장 입구 상가', spillSide: 'N',
    signs: [
      { side: 'N', text: '신곡시장', sub: '양천구 전통시장 · 먹거리', bg: '#9a3412', fg: '#fef08a', border: '#facc15', w: 6.4, h: 1.35, along: -3.0 },
      { side: 'N', text: '떡볶이', bg: '#b91c1c', fg: '#ffffff', border: '#fca5a5', vert: true, h: 3.6, along: 7.5 },
      { side: 'E', text: 'GS더프레시', bg: '#0369a1', fg: '#ffffff', border: '#7dd3fc', vert: true, h: 4.0, along: 1.0 },
    ]
  });
  addKoreanBuilding(-49, 14.8, 20, 11, 8.8, {
    storeMat: matStore3, upperMat: matComm2x2, label: '신월동 상가', spillSide: 'N',
    signs: [
      { side: 'N', text: 'GS더프레시 양천신월', sub: '24시 마트 · 베이커리', bg: '#0c4a6e', fg: '#ffffff', border: '#38bdf8', w: 6.0, h: 1.2 },
      { side: 'N', text: '치킨', bg: '#c2410c', fg: '#fef08a', border: '#fdba74', vert: true, h: 3.4, along: -6.8 },
    ]
  });
  addKoreanBuilding(-24, 44, 22, 18, 12, {
    storeMat: matStore2, upperMat: matComm3x2, label: '신곡동 빌라단지',
    signs: [{ side: 'E', text: '태권도', bg: '#1e40af', fg: '#fde047', border: '#93c5fd', vert: true, h: 4.0, along: -3.0 }]
  });
  addKoreanBuilding(-51, 45, 18, 18, 11, {
    storeMat: matStore2, upperMat: matCommBrick, label: '신월 주택상가',
    signs: [{ side: 'W', text: '신곡시장', bg: '#9a3412', fg: '#fef08a', border: '#facc15', vert: true, h: 4.0 }]
  });

  // ---- 8. SE BLOCK: 계남근린공원 & 양천 학원가 ----
  addKoreanBuilding(23, 15.2, 20, 11, 13, {
    storeMat: matStore3, upperMat: matComm3x2, label: '양천 학원빌딩', spillSide: 'N',
    signs: [
      { side: 'N', text: '목동·양천 학원가', sub: '카페 · 문구 · 서점', bg: '#1e293b', fg: '#f8fafc', border: '#38bdf8', w: 6.2, h: 1.2 },
      { side: 'W', text: '노래방', bg: '#701a75', fg: '#f5d0fe', border: '#e879f9', vert: true, h: 4.2, along: 1.5 },
    ]
  });
  const parkLawn = new THREE.Mesh(new THREE.BoxGeometry(50, 0.22, 34), matParkGrass);
  parkLawn.position.set(36, 0.11, 44);
  rideWorld.add(parkLawn);
  const parkBoard = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 1.3, 0.18),
    makeSignMat('계남근린공원', '목동센트럴아이파크 둘레길', '#14532d', '#ffffff', '#86efac', 420, 128, false, true)
  );
  parkBoard.position.set(16, 2.2, 31);
  parkBoard.rotation.y = -Math.PI / 2;
  rideWorld.add(parkBoard);

  // ---- 9. NORTH EDGE: 서서울호수공원 & 소리분수 ----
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
    lakeWaterTex.repeat.set(8, 2);

    const lake = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 56),
      new THREE.MeshStandardMaterial({ map: lakeWaterTex, roughness: 0.16, metalness: 0.45 })
    );
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(0, -0.35, -110);
    rideWorld.add(lake);

    const prom = new THREE.Mesh(new THREE.BoxGeometry(168, 0.22, 3.6), matSidewalk);
    prom.position.set(0, 0.11, -79.4);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(168, 0.88, 0.12), matSteel);
    rail.position.set(0, 0.56, -81.1);
    rideWorld.add(prom, rail);
    for (let bx = -64; bx <= 64; bx += 16) {
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.78, 8), matPole);
      bol.position.set(bx, 0.50, -80.8);
      const bTop = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.12, 8), matLampWarm);
      bTop.position.set(bx, 0.84, -80.8);
      rideWorld.add(bol, bTop);
    }

    const lakeSign = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 1.8, 0.24),
      makeSignMat('서서울호수공원', 'SEO-SEOUL LAKE PARK · 소리분수 야경', '#0c4a6e', '#ffffff', '#38bdf8', 640, 144, false, true)
    );
    lakeSign.position.set(0, 2.9, -81.8);
    rideWorld.add(lakeSign);

    const jetTex = (() => {
      const jc = document.createElement('canvas'); jc.width = 64; jc.height = 128;
      const jx = jc.getContext('2d');
      const jg = jx.createLinearGradient(0, 128, 0, 0);
      jg.addColorStop(0.0, 'rgba(224,242,254,0.0)');
      jg.addColorStop(0.20, 'rgba(186,230,253,0.72)');
      jg.addColorStop(0.58, 'rgba(125,211,252,0.40)');
      jg.addColorStop(1.0, 'rgba(56,189,248,0.0)');
      jx.fillStyle = jg; jx.fillRect(0, 0, 64, 128);
      jx.globalCompositeOperation = 'destination-in';
      const hg = jx.createLinearGradient(0, 0, 64, 0);
      hg.addColorStop(0.0, 'rgba(0,0,0,0)'); hg.addColorStop(0.32, 'rgba(0,0,0,1)');
      hg.addColorStop(0.68, 'rgba(0,0,0,1)'); hg.addColorStop(1.0, 'rgba(0,0,0,0)');
      jx.fillStyle = hg; jx.fillRect(0, 0, 64, 128);
      const t = new THREE.CanvasTexture(jc); t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const ringTex = (() => {
      const rc = document.createElement('canvas'); rc.width = 64; rc.height = 64;
      const rx = rc.getContext('2d');
      const rg = rx.createRadialGradient(32, 32, 3, 32, 32, 30);
      rg.addColorStop(0.0, 'rgba(186,230,253,0.62)'); rg.addColorStop(0.55, 'rgba(56,189,248,0.22)'); rg.addColorStop(1.0, 'rgba(56,189,248,0.0)');
      rx.fillStyle = rg; rx.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(rc); t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const jetGeo = new THREE.PlaneGeometry(1.6, 1.0);
    const splashGeo = new THREE.PlaneGeometry(3.2, 3.2);
    for (let j = -5; j <= 5; j++) {
      const colHex = j % 3 === 0 ? '#38bdf8' : (j % 3 === 1 ? '#a78bfa' : '#fde68a');
      const jm = new THREE.MeshBasicMaterial({
        map: jetTex, color: colHex, transparent: true, opacity: 0.78,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      });
      const jetGrp = new THREE.Group();
      const p1 = new THREE.Mesh(jetGeo, jm);
      const p2 = new THREE.Mesh(jetGeo, jm); p2.rotation.y = Math.PI / 2;
      jetGrp.add(p1, p2);
      jetGrp.position.set(j * 4.4, 2.0, -94);
      rideWorld.add(jetGrp);
      const splash = new THREE.Mesh(splashGeo, new THREE.MeshBasicMaterial({
        map: ringTex, color: colHex, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }));
      splash.rotation.x = -Math.PI / 2; splash.position.set(j * 4.4, -0.31, -94);
      rideWorld.add(splash);
      fountainJets.push({ mesh: jetGrp, phase: j * 0.55 });
    }
  })();

  // ---- 10. OUTER SEOUL APARTMENT HORIZON & ANYANGCHEON/HAN-RIVER BRIDGE ----
  for (let z = -56; z <= 56; z += 28) {
    addKoreanBuilding(-92, z, 14, 22, 18 + (Math.abs(z) % 12), { storeMat: matStore2, upperMat: matIparkTower, registerCollider: false });
  }
  for (let x = -56; x <= 56; x += 28) {
    addKoreanBuilding(x, 92, 22, 14, 15 + (Math.abs(x) % 10), { storeMat: matStore3, upperMat: matComm3x2, registerCollider: false });
  }
  (() => {
    const eastWater = new THREE.Mesh(
      new THREE.PlaneGeometry(52, 180),
      new THREE.MeshStandardMaterial({ map: lakeWaterTex, roughness: 0.18, metalness: 0.45 })
    );
    eastWater.rotation.x = -Math.PI / 2;
    eastWater.position.set(108, -0.35, 0);
    rideWorld.add(eastWater);
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 160), new THREE.MeshStandardMaterial({ color: '#1b263b', roughness: 0.6 }));
    bridgeDeck.position.set(96, 6.4, 0);
    const bridgeNeon = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 160), new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false }));
    bridgeNeon.position.set(94.3, 5.9, 0);
    rideWorld.add(bridgeDeck, bridgeNeon);
    [-48, 0, 48].forEach(pz => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, 7.6, 2.8), matPole);
      pier.position.set(96, 3.2, pz);
      rideWorld.add(pier);
    });
  })();

  // ---- 11. INSTANCED LEAFY TREES (3 draw calls!) & INSTANCED STREETLAMPS (6 draw calls!) ----
  const trunkGeo    = new THREE.CylinderGeometry(0.065, 0.125, 2.85, 7);
  const branchGeo   = new THREE.CylinderGeometry(0.028, 0.055, 1.45, 5);
  const trunkMat    = new THREE.MeshStandardMaterial({ color: '#2b211a', roughness: 0.94 });
  const leafCardGeo = new THREE.PlaneGeometry(1.75, 1.75);
  const leafCardMat = new THREE.MeshStandardMaterial({
    map: treeLeafTex, color: new THREE.Color('#6b8f68'), alphaTest: 0.36,
    side: THREE.DoubleSide, roughness: 0.86, metalness: 0.02,
  });

  const trunkMats = [], branchMats = [], leafMats = [];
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
    [0.72, 2.75, -0.25, 0.82, 0.48, 1.1],
    [-0.70, 2.80, 0.25, 0.82, -0.46, 4.3],
    [0.25, 2.80, 0.72, 0.80, 0.44, 5.1],
    [-0.25, 2.78, -0.72, 0.80, -0.44, 0.3],
  ];
  function queueTree(tx, tz) {
    pushMat(trunkMats, tx, 0.16 + 1.42, tz);
    [[0.42, 0.3], [-0.45, 2.4], [0.38, 4.4]].forEach(([tilt, yaw]) => {
      pushMat(branchMats, tx + Math.cos(yaw) * 0.32, 0.16 + 2.75, tz + Math.sin(yaw) * 0.32, Math.sin(yaw) * tilt, yaw, -Math.cos(yaw) * tilt);
    });
    const seed = Math.abs(Math.sin(tx * 12.9898 + tz * 78.233)) * 6.28;
    leafLayers.forEach(([px, py, pz, sc, rx, ry]) => {
      pushMat(leafMats, tx + px, 0.16 + py, tz + pz, rx, ry + seed, rx * 0.5, sc, sc, sc);
    });
  }

  const lampPoleMats = [], lampArmMats = [], lampHeadWarmMats = [], lampHeadCoolMats = [], poolWarmMats = [], poolCoolMats = [];
  function queueLamp(lx, lz, rotY, warm) {
    treeParent.position.set(lx, 0.16, lz);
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
    addLocal(warm ? poolWarmMats : poolCoolMats, 0, 0.02, 2.2, -Math.PI / 2, 0, 0, 7.8, 6.6, 1);
    streetLamps.push({ x: lx, z: lz, warm });
  }

  [-54, -22, 22, 54].forEach((pos, idx) => {
    queueLamp(pos, -6.1, 0, idx % 2 === 0);
    queueLamp(pos,  6.1, Math.PI, idx % 2 === 1);
    queueLamp(-6.1, pos, Math.PI / 2, idx % 2 === 0);
    queueLamp( 6.1, pos, -Math.PI / 2, idx % 2 === 1);
    queueLamp(pos, -78.0, 0, true);
    queueLamp(78.0, pos, -Math.PI / 2, idx % 2 === 0);
    queueTree(pos + 7, -7.0);
    queueTree(pos - 7,  7.0);
  });
  for (let gx = 16; gx <= 56; gx += 12) {
    for (let gz = 34; gz <= 56; gz += 12) {
      queueTree(gx + ((gz * 3) % 4) - 2, gz);
    }
  }
  buildInstanced(trunkGeo, trunkMat, trunkMats);
  buildInstanced(branchGeo, trunkMat, branchMats);
  buildInstanced(leafCardGeo, leafCardMat, leafMats);
  buildInstanced(new THREE.CylinderGeometry(0.05, 0.09, 5.6, 7), matPole, lampPoleMats);
  buildInstanced(new THREE.BoxGeometry(0.08, 0.08, 1.65), matPole, lampArmMats);
  buildInstanced(new THREE.BoxGeometry(0.32, 0.08, 0.52), matLampWarm, lampHeadWarmMats);
  buildInstanced(new THREE.BoxGeometry(0.32, 0.08, 0.52), matLampCool, lampHeadCoolMats);
  buildInstanced(unitPlaneGeo, warmPoolMat, poolWarmMats);
  buildInstanced(unitPlaneGeo, coolPoolMat, poolCoolMats);

  // ---- 12. 3D NEON STUNT JUMP RAMPS (Forward-Entry Only!) ----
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
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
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
      rail.rotation.z = slopeAng; rail.position.set(0, h * 0.5 + 0.05, sz);
      g.add(rail);
    });
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.12, h, w), matPole);
    back.position.set(len * 0.48, h * 0.5, 0);
    g.add(deck, back);
    g.position.set(rx, 0.01, rz);
    g.rotation.y = headingRad;
    rideWorld.add(g);
    jumpRamps.push({ x: rx, z: rz, heading: headingRad, len, halfW: w * 0.58, height: h, cooldown: 0 });
  }
  addOpenWorldRamp(34, 2.7, 0);
  addOpenWorldRamp(72, -32, Math.PI / 2);
  addOpenWorldRamp(-32, -72, Math.PI);
  addOpenWorldRamp(34, 72, 0);

  // ---- 13. REAL 10k-15k VERT .GLB KOREAN VEHICLES + CACHED LIVERIES + DARK BUS GLASS ----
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

  // Cache reskinned palette textures & materials ONCE per vehicle kind (eliminates duplicate canvas work & GPU VRAM!)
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
        nt.colorSpace = THREE.SRGBColorSpace;
        nt.flipY = cloneM.map.flipY;
        nt.needsUpdate = true;
        cloneM.map = nt;
      }
    }
    cloneM.metalness = 0.34;
    cloneM.roughness = 0.28;
    bodyMatCache[mode] = cloneM;
    return cloneM;
  }

  function buildRealGlbVehicle(glbScene, kind) {
    const g = new THREE.Group();
    const model = glbScene.clone(true);

    const rawBox = new THREE.Box3().setFromObject(model);
    const rawSize = new THREE.Vector3();
    const rawCenter = new THREE.Vector3();
    rawBox.getSize(rawSize);
    rawBox.getCenter(rawCenter);

    const targetLen = (kind === 'bus') ? 10.2 : (kind === 'suv' ? 4.75 : 4.65);
    const sc = targetLen / Math.max(0.1, rawSize.z);
    model.scale.setScalar(sc);
    model.rotation.y = Math.PI / 2;
    model.position.set(-rawCenter.z * sc, -rawBox.min.y * sc, rawCenter.x * sc);

    model.traverse(n => {
      if (!n.isMesh || !n.material) return;
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      const newMats = mats.map(m => {
        const nm = (m.name || '').toLowerCase();
        if (nm.includes('glass') || nm.includes('window')) {
          return kind === 'bus' ? busGlassMat : carGlassMat;
        }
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
      [-sz.z * 0.34, sz.z * 0.34].forEach(z => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.20, 0.38), carHeadMat); hl.position.set(box.max.x + 0.01, 0.72, z);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.34), carTailMat); tl.position.set(box.min.x - 0.01, 0.78, z);
        g.add(hl, tl);
      });
      g.add(frontLed, rearLed);
    } else {
      [-sz.z * 0.31, sz.z * 0.31].forEach(z => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.30), carHeadMat); hl.position.set(box.max.x - 0.04, 0.56, z);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.34), carTailMat); tl.position.set(box.min.x + 0.03, 0.62, z);
        g.add(hl, tl);
      });
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.8), carBeamMat);
      beam.rotation.x = -Math.PI / 2; beam.position.set(box.max.x + 2.4, 0.022, 0);
      g.add(beam);

      if (kind === 'police') {
        const dL = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.34), policeDoorMat);
        dL.position.set(mid.x - 0.05, 0.56, box.max.z + 0.012);
        const dR = dL.clone(); dR.rotation.y = Math.PI; dR.position.z = box.min.z - 0.012;
        const barBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.96), carDarkMat);
        barBase.position.set(mid.x - 0.12, box.max.y + 0.02, 0);
        redMat  = new THREE.MeshBasicMaterial({ color: '#ff1e1e', toneMapped: false });
        blueMat = new THREE.MeshBasicMaterial({ color: '#1d8cff', toneMapped: false });
        const bR = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.12, 0.40), redMat);  bR.position.set(mid.x - 0.12, box.max.y + 0.08, -0.23);
        const bB = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.12, 0.40), blueMat); bB.position.set(mid.x - 0.12, box.max.y + 0.08,  0.23);
        g.add(dL, dR, barBase, bR, bB);
      } else if (kind === 'taxi') {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.48), taxiCapMat);
        cap.position.set(mid.x - 0.05, box.max.y - 0.02, 0);
        g.add(cap);
      }
    }

    const sh = new THREE.Mesh(new THREE.PlaneGeometry(sz.x + 0.45, sz.z + 0.35), carShadowMat);
    sh.rotation.x = -Math.PI / 2; sh.position.set(mid.x, 0.020, 0);
    g.add(sh);

    g.userData = { redMat, blueMat };
    return g;
  }

  // ---- 14. SPAWN LIVING SEOUL TRAFFIC SLOTS ----
  const carConfigs = [
    { kind: 'police', x:  2.70, z: -26,    heading: -Math.PI / 2, speed: 9.2 },
    { kind: 'police', x: -38,   z: -74.7,  heading: Math.PI,      speed: 9.8 },
    { kind: 'taxi',   x: -10,   z: -2.70,  heading: Math.PI,      speed: 10.5 },
    { kind: 'taxi',   x:  18,   z:  2.70,  heading: 0,            speed: 10.2 },
    { kind: 'bus',    x:  52,   z: -2.70,  heading: Math.PI,      speed: 8.2 },
    { kind: 'bus',    x: -74.7, z:  22,    heading: Math.PI / 2,  speed: 8.0 },
    { kind: 'suv',    x:  74.7, z: -18,    heading: Math.PI / 2,  speed: 11.2 },
    { kind: 'taxi',   x:  2.70, z:  42,    heading: Math.PI / 2,  speed: 10.4 },
    { kind: 'dark',   x: -24,   z:  74.7,  heading: 0,            speed: 10.8 },
  ];

  carConfigs.forEach(cfg => {
    const holder = new THREE.Group();
    holder.position.set(cfg.x, 0, cfg.z);
    holder.rotation.y = cfg.heading;
    rideWorld.add(holder);
    trafficCars.push({
      kind: cfg.kind,
      mesh: holder,
      x: cfg.x,
      z: cfg.z,
      heading: cfg.heading,
      targetHeading: cfg.heading,
      baseSpeed: cfg.speed,
      curSpeed: cfg.speed,
      halfL: cfg.kind === 'bus' ? 5.15 : 2.38,
      halfW: cfg.kind === 'bus' ? 1.38 : 1.02,
      chasing: false,
      sirenTimer: 0,
      lastTurnKey: '',
    });
  });

  function attachRealVehicles(vehicles) {
    if (!vehicles) return;
    trafficCars.forEach(car => {
      const src = car.kind === 'bus' ? vehicles.bus
        : (car.kind === 'taxi' ? vehicles.taxi
        : (car.kind === 'suv' ? vehicles.suv : vehicles.sedan));
      if (!src) return;
      while (car.mesh.children.length) car.mesh.remove(car.mesh.children[0]);
      const built = buildRealGlbVehicle(src, car.kind);
      car.mesh.add(built);
      car.mesh.userData = built.userData;
    });
  }

  // ---- 15. NEIGHBORHOOD ZONE DETECTOR & LIVE GTA MINIMAP ----
  function getZoneName(px, pz) {
    if (pz < -62) return '서서울호수공원';
    if (px > 58)  return '안양천 · 한강길';
    if (pz > 58)  return '계남근린공원';
    if (px < -10 && pz < 8 && pz > -26) return '목동센트럴아이파크';
    if (Math.abs(px) < 18 && Math.abs(pz) < 18) return '신정네거리역';
    if (px < -10 && pz >= 8) return '신곡시장 상가';
    if (px >= 10 && pz >= 8) return '양천 학원가';
    return '신월동 · 신월로';
  }

  function normAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  let minimapFrame = 0;
  function drawMinimap(canvasEl, px, pz, heading, wantedLevel) {
    if (!canvasEl) return;
    minimapFrame++;
    if (minimapFrame % 2 !== 0) return;
    const ctx = canvasEl.getContext('2d');
    const W = canvasEl.width, H = canvasEl.height;
    const cx = W * 0.5, cy = H * 0.5;
    const scale = 0.72;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0a101b';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(cx, cy);
    const toX = wx => (wx - px) * scale;
    const toY = wz => (wz - pz) * scale;

    ctx.fillStyle = '#0c3b66';
    ctx.fillRect(toX(-110), toY(-135), 220 * scale, 52 * scale);
    ctx.fillRect(toX(84), toY(-110), 46 * scale, 220 * scale);
    ctx.fillStyle = '#123620';
    ctx.fillRect(toX(11), toY(27), 50 * scale, 34 * scale);

    ctx.fillStyle = '#172030';
    buildingBlocks.forEach(b => ctx.fillRect(toX(b.cx - b.w * 0.5), toY(b.cz - b.d * 0.5), b.w * scale, b.d * scale));

    ctx.fillStyle = '#38465a';
    ROAD_CENTERS.forEach(r => {
      ctx.fillRect(toX(-84), toY(r - ROAD_HALF_W), 168 * scale, ROAD_HALF_W * 2 * scale);
      ctx.fillRect(toX(r - ROAD_HALF_W), toY(-84), ROAD_HALF_W * 2 * scale, 168 * scale);
    });

    ctx.font = 'bold 8px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#93c5fd'; ctx.fillText('아이파크', toX(-38), toY(-24));
    ctx.fillStyle = '#4ade80'; ctx.fillText('②신정역', toX(16), toY(-10));
    ctx.fillStyle = '#38bdf8'; ctx.fillText('서서울호수', toX(0), toY(-92));
    ctx.fillStyle = '#fde047'; ctx.fillText('신곡시장', toX(-36), toY(26));
    ctx.fillStyle = '#86efac'; ctx.fillText('계남공원', toX(26), toY(46));

    // Active Delivery / Check-in Mission Pulsing Gold Ping!
    const m = MISSIONS[missionIdx];
    if (m) {
      const mx = Math.max(-cx + 7, Math.min(cx - 7, toX(m.x)));
      const my = Math.max(-cy + 7, Math.min(cy - 7, toY(m.z)));
      const pulse = 4.2 + Math.sin(performance.now() * 0.008) * 1.4;
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(mx, my, pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(mx, my, 2.4, 0, Math.PI * 2); ctx.fill();
    }

    const flash = Math.floor(performance.now() / 160) % 2 === 0;
    trafficCars.forEach(c => {
      const mx = toX(c.x), my = toY(c.z);
      if (Math.abs(mx) > cx + 8 || Math.abs(my) > cy + 8) return;
      if (c.kind === 'police') {
        ctx.fillStyle = (wantedLevel > 0 || c.chasing) ? (flash ? '#ef4444' : '#3b82f6') : '#60a5fa';
        ctx.beginPath(); ctx.arc(mx, my, (wantedLevel > 0 ? 3.8 : 2.8), 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = c.kind === 'taxi' ? '#fb923c' : (c.kind === 'bus' ? '#38bdf8' : '#94a3b8');
        ctx.fillRect(mx - 2, my - 2, 4, 4);
      }
    });

    ctx.rotate(-heading);
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(7.5, 0); ctx.lineTo(-5.5, -4.8); ctx.lineTo(-2.8, 0); ctx.lineTo(-5.5, 4.8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // ---- 16. COLLISIONS, NATURAL INTERSECTION TRAFFIC AI, POLICE CHASE & MISSIONS ----
  function resolveWorldCollisions(player, helpers) {
    const r = 0.72;
    let hitWall = false;
    if (player.x < -WORLD_LIMIT) { player.x = -WORLD_LIMIT; hitWall = true; }
    if (player.x >  WORLD_LIMIT) { player.x =  WORLD_LIMIT; hitWall = true; }
    if (player.z < -WORLD_LIMIT) { player.z = -WORLD_LIMIT; hitWall = true; }
    if (player.z >  WORLD_LIMIT) { player.z =  WORLD_LIMIT; hitWall = true; }

    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      const nearX = Math.max(b.minX, Math.min(player.x, b.maxX));
      const nearZ = Math.max(b.minZ, Math.min(player.z, b.maxZ));
      const dx = player.x - nearX, dz = player.z - nearZ;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 0.00001) {
          const d = Math.sqrt(d2);
          player.x = nearX + (dx / d) * r;
          player.z = nearZ + (dz / d) * r;
        } else {
          const dL = Math.abs(player.x - b.minX), dR = Math.abs(b.maxX - player.x);
          const dT = Math.abs(player.z - b.minZ), dB = Math.abs(b.maxZ - player.z);
          const m = Math.min(dL, dR, dT, dB);
          if (m === dL) player.x = b.minX - r;
          else if (m === dR) player.x = b.maxX + r;
          else if (m === dT) player.z = b.minZ - r;
          else player.z = b.maxZ + r;
        }
        hitWall = true;
      }
    }
    if (hitWall && player.speed > 18 && player.hitCooldown <= 0) {
      player.hitCooldown = 0.55;
      player.speed *= 0.58;
      helpers.onBump('wall');
    }
  }

  // Choose a valid lane-aligned cardinal heading when crossing an intersection (never exits map, rarely teleports!)
  const CARDINALS = [
    { h: 0,            dx:  1, dz:  0 },
    { h: Math.PI,      dx: -1, dz:  0 },
    { h: Math.PI / 2,  dx:  0, dz: -1 },
    { h: -Math.PI / 2, dx:  0, dz:  1 },
  ];
  function pickNextRoadHeading(ix, iz, curHeading) {
    const rev = normAngle(curHeading + Math.PI);
    const valid = CARDINALS.filter(c => {
      if (Math.abs(normAngle(c.h - rev)) < 0.2) return false; // no instant U-turn
      const nx = ix + c.dx * 72, nz = iz + c.dz * 72;
      return Math.abs(nx) <= 74 && Math.abs(nz) <= 74;
    });
    if (!valid.length) return rev;
    // Prefer continuing straight 45% of the time if valid; else natural left/right turn!
    const straight = valid.find(c => Math.abs(normAngle(c.h - curHeading)) < 0.2);
    if (straight && Math.random() < 0.45) return straight.h;
    const turns = valid.filter(c => Math.abs(normAngle(c.h - curHeading)) > 0.2);
    return (turns.length ? turns[Math.floor(Math.random() * turns.length)] : valid[0]).h;
  }

  function step(dt, t, player, helpers) {
    if (lakeWaterTex) {
      lakeWaterTex.offset.x += dt * 0.014;
      lakeWaterTex.offset.y = Math.sin(t * 0.85) * 0.015;
    }
    for (let i = 0; i < fountainJets.length; i++) {
      const fj = fountainJets[i];
      const h = 2.4 + Math.sin(t * 3.2 + fj.phase) * 1.9 + Math.cos(t * 1.7 - fj.phase) * 0.9;
      fj.mesh.scale.y = Math.max(0.6, h);
      fj.mesh.position.y = fj.mesh.scale.y * 0.5 - 0.2;
    }

    // Animate Neighborhood Mission Beacon Ring & Check Arrival!
    const curM = MISSIONS[missionIdx];
    missionRing.scale.setScalar(1.0 + Math.sin(t * 4.5) * 0.08);
    missionCol.material.opacity = 0.28 + Math.sin(t * 3.2) * 0.10;
    missionPin.position.y = 2.65 + Math.sin(t * 3.8) * 0.20;
    missionPin.rotation.y = t * 1.9;
    if (missionCooldown > 0) missionCooldown = Math.max(0, missionCooldown - dt);
    if (!helpers.isQA && curM && missionCooldown <= 0) {
      const dm = Math.hypot(player.x - curM.x, player.z - curM.z);
      if (dm < 4.9) {
        missionCooldown = 1.6;
        const doneName = curM.name;
        const reward = curM.reward;
        missionIdx = (missionIdx + 1) % MISSIONS.length;
        const nxt = MISSIONS[missionIdx];
        missionGrp.position.set(nxt.x, 0, nxt.z);
        if (helpers.onMissionArrive) helpers.onMissionArrive(doneName, reward, nxt.name);
      }
    }

    trafficPhaseTimer = (trafficPhaseTimer + dt) % 24;
    ewGreenState = trafficPhaseTimer < 10 ? 'green' : (trafficPhaseTimer < 12 ? 'yellow' : 'red');
    nsGreenState = (trafficPhaseTimer >= 12 && trafficPhaseTimer < 22) ? 'green' : (trafficPhaseTimer >= 22 ? 'yellow' : 'red');
    for (let i = 0; i < trafficLights.length; i++) {
      const tl = trafficLights[i];
      tl.ewR.forEach(m => m.color.set(ewGreenState === 'red' ? '#ff2424' : '#3a0a0a'));
      tl.ewY.forEach(m => m.color.set(ewGreenState === 'yellow' ? '#facc15' : '#3b2e07'));
      tl.ewG.forEach(m => m.color.set(ewGreenState === 'green' ? '#22c55e' : '#08331a'));
      tl.nsR.forEach(m => m.color.set(nsGreenState === 'red' ? '#ff2424' : '#3a0a0a'));
      tl.nsY.forEach(m => m.color.set(nsGreenState === 'yellow' ? '#facc15' : '#3b2e07'));
      tl.nsG.forEach(m => m.color.set(nsGreenState === 'green' ? '#22c55e' : '#08331a'));
    }

    let bestW = null, bestWD = 9999, bestC = null, bestCD = 9999;
    for (let i = 0; i < streetLamps.length; i++) {
      const sl = streetLamps[i];
      const d2 = (sl.x - player.x) ** 2 + (sl.z - player.z) ** 2;
      if (sl.warm && d2 < bestWD) { bestWD = d2; bestW = sl; }
      if (!sl.warm && d2 < bestCD) { bestCD = d2; bestC = sl; }
    }
    if (ridePassLampA && bestW) ridePassLampA.position.set(bestW.x, 4.9, bestW.z);
    if (ridePassLampB && bestC) ridePassLampB.position.set(bestC.x, 4.9, bestC.z);

    // Jump Ramps Check (FIXED: Forward entrance only; steep back wall gently deflects instead of teleporting!)
    for (let i = 0; i < jumpRamps.length; i++) {
      const rp = jumpRamps[i];
      if (rp.cooldown > 0) rp.cooldown = Math.max(0, rp.cooldown - dt);
      const dx = player.x - rp.x, dz = player.z - rp.z;
      const cosH = Math.cos(rp.heading), sinH = Math.sin(rp.heading);
      const localX = dx * cosH - dz * sinH;
      const localZ = dx * sinH + dz * cosH;
      if (Math.abs(localX) < rp.len * 0.55 && Math.abs(localZ) < rp.halfW) {
        const align = Math.cos(normAngle((player.heading ?? rp.heading) - rp.heading));
        const prog = Math.max(0, Math.min(1, (localX + rp.len * 0.5) / rp.len));
        const surfY = prog * rp.height;
        if (align < -0.15 && localX > rp.len * 0.12 && player.bikeY < 0.35) {
          // Approaching steep back wall: push out cleanly instead of launching backwards!
          const pushOut = rp.len * 0.58;
          player.x = rp.x + cosH * pushOut + sinH * localZ;
          player.z = rp.z - sinH * pushOut + cosH * localZ;
          if (player.hitCooldown <= 0 && player.speed > 14) {
            player.hitCooldown = 0.45;
            player.speed *= 0.55;
            helpers.onBump('wall');
          }
        } else if (align > 0.25) {
          if (player.bikeY < surfY && player.bikeY >= surfY - 0.38) player.bikeY = surfY;
          if (prog > 0.78 && rp.cooldown <= 0 && player.speed > 18) {
            rp.cooldown = 1.6;
            helpers.onJumpLaunch(5.6 + Math.min(2.6, player.speed * 0.038));
          }
        }
      }
    }

    let closestPolice = null, closestPoliceD = 999;
    const flashRed = Math.floor(t * 7.5) % 2 === 0;

    for (let i = 0; i < trafficCars.length; i++) {
      const car = trafficCars[i];
      if (car.sirenTimer > 0) car.sirenTimer = Math.max(0, car.sirenTimer - dt);

      const dToPlayer = Math.hypot(car.x - player.x, car.z - player.z);
      if (car.kind === 'police') {
        const ud = car.mesh.userData;
        const activeLights = player.wanted > 0 || dToPlayer < 30;
        if (ud && ud.redMat) {
          ud.redMat.color.set(activeLights && flashRed ? '#ff1e1e' : '#330808');
          ud.blueMat.color.set(activeLights && !flashRed ? '#1d90ff' : '#0a1d44');
        }
        if (dToPlayer < closestPoliceD) { closestPoliceD = dToPlayer; closestPolice = car; }
        car.chasing = player.wanted > 0 && dToPlayer < 85;
        if (car.chasing && car.sirenTimer <= 0 && dToPlayer < 40 && !helpers.isQA) {
          car.sirenTimer = 5.5;
          helpers.onPoliceSiren();
        }
      }

      if (!helpers.isQA) {
        if (car.chasing) {
          const desiredH = Math.atan2(-(player.z - car.z), player.x - car.x);
          const diff = normAngle(desiredH - car.heading);
          car.heading += Math.max(-1.8 * dt, Math.min(1.8 * dt, diff));
          car.targetHeading = car.heading;
          const chaseSpd = 10.5 + player.wanted * 1.6;
          car.curSpeed = THREE.MathUtils.lerp(car.curSpeed, dToPlayer < 4.5 ? 2.0 : chaseSpd, 0.08);
          const nx = car.x + Math.cos(car.heading) * car.curSpeed * dt;
          const nz = car.z - Math.sin(car.heading) * car.curSpeed * dt;
          let blocked = Math.abs(nx) > WORLD_LIMIT - 2 || Math.abs(nz) > WORLD_LIMIT - 2;
          for (let b = 0; b < colliders.length && !blocked; b++) {
            const c = colliders[b];
            if (nx > c.minX - 1.5 && nx < c.maxX + 1.5 && nz > c.minZ - 1.5 && nz < c.maxZ + 1.5) blocked = true;
          }
          if (!blocked) { car.x = nx; car.z = nz; }
          else { car.heading += 1.4 * dt; }
        } else {
          // Smooth angular turn interpolation at intersections!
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

          car.curSpeed = THREE.MathUtils.lerp(car.curSpeed, shouldStop ? 0 : car.baseSpeed, 0.12);
          car.x += fwdX * car.curSpeed * dt;
          car.z += fwdZ * car.curSpeed * dt;

          // Natural 90° intersection turning (stays inside [-75, 75] grid — zero jarring teleports!)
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
                    // Align gently onto right-hand lane center of the chosen road
                    if (Math.abs(Math.cos(nextH)) > 0.7) {
                      car.z = iz + (Math.cos(nextH) > 0 ? LANE_OFFSET : -LANE_OFFSET);
                    } else {
                      car.x = ix + (-Math.sin(nextH) > 0 ? -LANE_OFFSET : LANE_OFFSET);
                    }
                  }
                }
              }
            }
          }
          // Safety clamp inside outer perimeter avenue
          car.x = Math.max(-79, Math.min(79, car.x));
          car.z = Math.max(-79, Math.min(79, car.z));
        }
      }

      car.mesh.position.set(car.x, 0, car.z);
      car.mesh.rotation.y = car.heading;

      if (!helpers.isQA && dToPlayer < car.halfL + 1.4 && player.bikeY < (car.kind === 'bus' ? 2.9 : 1.42)) {
        const cH = Math.cos(car.heading), sH = Math.sin(car.heading);
        const rdx = player.x - car.x, rdz = player.z - car.z;
        const locX = rdx * cH - rdz * sH;
        const locZ = rdx * sH + rdz * cH;
        if (Math.abs(locX) < car.halfL + 0.52 && Math.abs(locZ) < car.halfW + 0.45) {
          const pushSign = locZ >= 0 ? 1 : -1;
          player.x += sH * pushSign * 0.9;
          player.z += cH * pushSign * 0.9;
          if (player.hitCooldown <= 0) {
            player.hitCooldown = 0.95;
            player.speed = Math.max(10, player.speed * 0.45);
            helpers.onBump(car.kind === 'police' ? 'police' : 'car', car.kind);
          }
        }
      }
    }

    if (closestPolice && closestPoliceD < 38 && (player.wanted > 0 || closestPoliceD < 26)) {
      policeSirenLight.position.set(closestPolice.x, 2.05, closestPolice.z);
      policeSirenLight.color.set(flashRed ? '#ff1e1e' : '#1d90ff');
      policeSirenLight.intensity = player.wanted > 0 ? 11.0 : 6.5;
    } else {
      policeSirenLight.intensity = 0.0;
    }

    if (!helpers.isQA && closestPolice && closestPoliceD < 11.5 && player.skidding && player.speed > 24 && player.wanted === 0) {
      helpers.onWantedTrigger('skid');
    }

    let isEscaping = false, escapeRemSec = 0;
    if (!helpers.isQA && player.wanted > 0) {
      if (closestPoliceD > 46) {
        isEscaping = true;
        player.escapeTimer += dt;
        escapeRemSec = Math.max(1, Math.ceil(8.5 - player.escapeTimer));
        if (player.escapeTimer >= 8.5) helpers.onWantedEscaped();
      } else {
        player.escapeTimer = Math.max(0, player.escapeTimer - dt * 0.8);
      }
    }

    if (!helpers.isQA) resolveWorldCollisions(player, helpers);
    return {
      zoneName: getZoneName(player.x, player.z),
      closestPoliceD,
      isEscaping,
      escapeRemSec,
      missionName: curM ? curM.name : '',
      missionDistM: curM ? Math.round(Math.hypot(player.x - curM.x, player.z - curM.z)) : 0,
    };
  }

  function setQaShowcaseScene(mode) {
    if (mode === 'intersection') {
      trafficCars[0].x =  2.8; trafficCars[0].z = -2.2; trafficCars[0].heading = Math.PI * 0.88; trafficCars[0].targetHeading = trafficCars[0].heading;
      trafficCars[2].x = -3.8; trafficCars[2].z = -2.7; trafficCars[2].heading = 0.08;           trafficCars[2].targetHeading = trafficCars[2].heading;
      trafficCars[4].x = 16.5; trafficCars[4].z = -2.7; trafficCars[4].heading = Math.PI;        trafficCars[4].targetHeading = trafficCars[4].heading;
    } else if (mode === 'ipark') {
      trafficCars[2].x = -24; trafficCars[2].z = -2.7; trafficCars[2].heading = Math.PI; trafficCars[2].targetHeading = Math.PI;
      trafficCars[0].x = -12; trafficCars[0].z =  2.7; trafficCars[0].heading = 0;       trafficCars[0].targetHeading = 0;
      trafficCars[4].x =   6; trafficCars[4].z = -2.7; trafficCars[4].heading = Math.PI; trafficCars[4].targetHeading = Math.PI;
    }
    trafficCars.forEach(c => { c.mesh.position.set(c.x, 0, c.z); c.mesh.rotation.y = c.heading; });
  }

  return {
    attachRealVehicles,
    step,
    drawMinimap,
    getZoneName,
    setQaShowcaseScene,
    SPAWN_POINTS: {
      ipark:   { x: -46, z: 2.65, heading: 0,           label: '목동센트럴아이파크위브 정문' },
      station: { x: -16, z: 2.65, heading: 0,           label: '신정네거리역 사거리' },
      lake:    { x:  18, z: -74.5, heading: Math.PI,    label: '서서울호수공원 소리분수' },
      park:    { x:  74.5, z: 24,  heading: Math.PI / 2, label: '계남공원 · 안양천/한강길' },
    },
  };
}
