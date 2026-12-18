// =========================================================================
// SIWOO FIXIE 3D — 양천구 신월동 · 목동센트럴아이파크위브 OPEN-WORLD GTA ENGINE
// Real Neighborhood Landmarks: 목동센트럴아이파크위브, 신월로, 신정네거리역(2호선),
// 신곡시장, 서서울호수공원(소리분수), 계남근린공원, 서울택시, 6715 버스, 양천경찰서 112
// =========================================================================

export function createSeoulGtaWorld(THREE, rideWorld, deps) {
  const {
    hanRoadCol,
    hanRoadNrm,
    hanPanoTex,
    policeSirenLight,
    ridePassLampA,
    ridePassLampB,
    isMobile,
  } = deps;

  const WORLD_LIMIT = 81.5;
  const ROAD_CENTERS = [-72, 0, 72];
  const ROAD_HALF_W = 5.5;
  const SIDEWALK_OUTER = 8.4;

  const colliders = [];   // { minX, maxX, minZ, maxZ, label }
  const jumpRamps = [];   // { x, z, heading, len, halfW, height, launched }
  const streetLamps = []; // { x, z, warm }
  const trafficLights = []; // { ewR, ewY, ewG, nsR, nsY, nsG }
  const fountainJets = [];  // animated Seoseoul Lake Park sound fountain columns
  const trafficCars = [];   // AI sedans, taxis, 6715 buses, and Yangcheon Police 112 cruisers!
  const buildingBlocks = []; // for crisp GTA minimap rendering
  let lakeWaterTex = null;
  let trafficPhaseTimer = 0;
  let ewGreenState = 'green'; // 'green' | 'yellow' | 'red'
  let nsGreenState = 'red';

  // ---- 1. LOAD PHOTOREALISTIC KOREAN BUILDING & IPARK NIGHT TEXTURES + EMISSIVE MAPS ----
  const texLoader = new THREE.TextureLoader();
  function loadTex(url, rx = 1, ry = 1, isColor = true) {
    const t = texLoader.load(url);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = isMobile ? 2 : 6;
    return t;
  }

  const storefrontCol = loadTex('assets/textures/seoul_storefront.webp', 1, 1, true);
  const storefrontEm  = loadTex('assets/textures/seoul_storefront_em.webp', 1, 1, true);
  const commUpperCol  = loadTex('assets/textures/seoul_comm_upper.webp', 1, 1, true);
  const commUpperEm   = loadTex('assets/textures/seoul_comm_upper_em.webp', 1, 1, true);
  const iparkCol      = loadTex('assets/textures/ipark_facade.webp', 1, 2, true);
  const iparkEm       = loadTex('assets/textures/ipark_facade_em.webp', 1, 2, true);

  // Clone with custom repeat for wider/taller buildings without reloading images
  function makeBuildingMat(colTex, emTex, rx, ry, emInt = 0.88, tint = '#ffffff') {
    const c = colTex.clone(); c.needsUpdate = true; c.repeat.set(rx, ry);
    const e = emTex.clone();  e.needsUpdate = true; e.repeat.set(rx, ry);
    return new THREE.MeshStandardMaterial({
      map: c,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: e,
      emissiveIntensity: emInt,
      color: new THREE.Color(tint),
      roughness: 0.74,
      metalness: 0.12,
    });
  }

  // Cached shared materials (zero draw-call bloat!)
  const matStore2  = makeBuildingMat(storefrontCol, storefrontEm, 1.0, 1.0, 0.96, '#eef2f7');
  const matStore3  = makeBuildingMat(storefrontCol, storefrontEm, 1.5, 1.0, 0.96, '#eef2f7');
  const matComm2x2 = makeBuildingMat(commUpperCol, commUpperEm, 1.5, 1.25, 0.85, '#cbd5e1');
  const matComm3x2 = makeBuildingMat(commUpperCol, commUpperEm, 2.0, 1.5, 0.85, '#d6cfc7');
  const matCommBrick = makeBuildingMat(commUpperCol, commUpperEm, 1.5, 1.0, 0.85, '#c4a89d');
  const matIparkTower = makeBuildingMat(iparkCol, iparkEm, 2.0, 2.5, 0.92, '#dce3ec');
  const matIparkSide  = makeBuildingMat(iparkCol, iparkEm, 1.0, 2.5, 0.88, '#c5d0de');
  const matRoofDark   = new THREE.MeshStandardMaterial({ color: '#141923', roughness: 0.9, metalness: 0.08 });
  const matSidewalk   = new THREE.MeshStandardMaterial({ color: '#272e3a', roughness: 0.88, metalness: 0.04 });
  const matCurb       = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.82, metalness: 0.06 });
  const matPole       = new THREE.MeshStandardMaterial({ color: '#293445', metalness: 0.78, roughness: 0.34 });
  const matSteel      = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.25 });
  const matGlassCanopy = new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.14, metalness: 0.65, transparent: true, opacity: 0.72 });
  const matParkGrass  = new THREE.MeshStandardMaterial({ color: '#0c1c12', roughness: 0.96, metalness: 0.02 });
  const matLampWarm   = new THREE.MeshBasicMaterial({ color: '#fef08a', toneMapped: false });
  const matLampCool   = new THREE.MeshBasicMaterial({ color: '#e0f2fe', toneMapped: false });

  // Soft streetlamp ground light pool texture
  function makeLightPoolMat(rgb) {
    const pc = document.createElement('canvas');
    pc.width = 128; pc.height = 128;
    const px = pc.getContext('2d');
    const pg = px.createRadialGradient(64, 64, 4, 64, 64, 64);
    pg.addColorStop(0, `rgba(${rgb}, 0.16)`);
    pg.addColorStop(0.52, `rgba(${rgb}, 0.05)`);
    pg.addColorStop(1, `rgba(${rgb}, 0.0)`);
    px.fillStyle = pg; px.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(pc);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  }
  const warmPoolMat = makeLightPoolMat('253, 215, 130');
  const coolPoolMat = makeLightPoolMat('140, 210, 255');

  // Helper: Crisp Canvas Texture for Korean Neon Signs, Road Gantries & Landmarks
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
      chars.forEach((ch, idx) => {
        x.fillText(ch, w * 0.5, 12 + step * (idx + 0.5));
      });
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

  // ---- 2. SKY DOME & 360° SEOUL NIGHT PANORAMA HORIZON ----
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(210, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#040916', side: THREE.BackSide, fog: false })
  );
  rideWorld.add(skyDome);

  const panoCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(175, 175, 86, 64, 1, true),
    new THREE.MeshBasicMaterial({ map: hanPanoTex, side: THREE.BackSide, fog: false })
  );
  panoCyl.rotation.y = -Math.PI * 0.35;
  panoCyl.position.set(0, 14, 0);
  rideWorld.add(panoCyl);

  // ---- 3. OPEN-WORLD GROUND, ASPHALT ROADS, DOUBLE-YELLOW LINES & 4-WAY CROSSWALKS ----
  // Dark ground base
  const groundBase = new THREE.Mesh(
    new THREE.PlaneGeometry(360, 360),
    new THREE.MeshStandardMaterial({ color: '#0b0f17', roughness: 0.94, metalness: 0.02 })
  );
  groundBase.rotation.x = -Math.PI / 2;
  groundBase.position.y = -0.04;
  rideWorld.add(groundBase);

  // Seamless dark Korean urban asphalt texture for avenues (uses photo-scanned hanRoadCol + normal!)
  const roadTexEW = hanRoadCol.clone(); roadTexEW.needsUpdate = true;
  roadTexEW.wrapS = roadTexEW.wrapT = THREE.RepeatWrapping;
  roadTexEW.repeat.set(22, 1.35);
  const roadNrmEW = hanRoadNrm.clone(); roadNrmEW.needsUpdate = true;
  roadNrmEW.wrapS = roadNrmEW.wrapT = THREE.RepeatWrapping;
  roadNrmEW.repeat.set(22, 1.35);

  const roadMatBase = new THREE.MeshStandardMaterial({
    map: roadTexEW,
    normalMap: roadNrmEW,
    normalScale: new THREE.Vector2(0.45, 0.45),
    color: new THREE.Color('#3b4452'),
    roughness: 0.66,
    metalness: 0.05,
  });

  // 3 East-West Avenues (Z = -72, 0, +72) & 3 North-South Avenues (X = -72, 0, +72)
  const yellowLineMat = new THREE.MeshBasicMaterial({ color: '#eab308' });
  const whiteLineMat  = new THREE.MeshBasicMaterial({ color: '#e2e8f0' });
  const dashGeoX = new THREE.PlaneGeometry(2.6, 0.13);
  const dashGeoZ = new THREE.PlaneGeometry(0.13, 2.6);

  ROAD_CENTERS.forEach(cz => {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(168, ROAD_HALF_W * 2), roadMatBase);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.002, cz);
    rideWorld.add(road);

    // Double yellow center lines between intersections!
    [-36, 36].forEach(midX => {
      [-0.14, 0.14].forEach(offZ => {
        const yl = new THREE.Mesh(new THREE.PlaneGeometry(54, 0.11), yellowLineMat);
        yl.rotation.x = -Math.PI / 2;
        yl.position.set(midX, 0.009, cz + offZ);
        rideWorld.add(yl);
      });
      // White lane dashes on both directions
      [-2.75, 2.75].forEach(laneOff => {
        for (let dx = -24; dx <= 24; dx += 6.0) {
          const dl = new THREE.Mesh(dashGeoX, whiteLineMat);
          dl.rotation.x = -Math.PI / 2;
          dl.position.set(midX + dx, 0.009, cz + laneOff);
          rideWorld.add(dl);
        }
      });
    });
  });

  const roadTexNS = hanRoadCol.clone(); roadTexNS.needsUpdate = true;
  roadTexNS.wrapS = roadTexNS.wrapT = THREE.RepeatWrapping;
  roadTexNS.repeat.set(1.35, 22);
  const roadMatNS = new THREE.MeshStandardMaterial({
    map: roadTexNS,
    color: new THREE.Color('#3b4452'),
    roughness: 0.66,
    metalness: 0.05,
  });

  ROAD_CENTERS.forEach(cx => {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF_W * 2, 168), roadMatNS);
    road.rotation.x = -Math.PI / 2;
    road.position.set(cx, 0.004, 0);
    rideWorld.add(road);

    [-36, 36].forEach(midZ => {
      [-0.14, 0.14].forEach(offX => {
        const yl = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 54), yellowLineMat);
        yl.rotation.x = -Math.PI / 2;
        yl.position.set(cx + offX, 0.010, midZ);
        rideWorld.add(yl);
      });
      [-2.75, 2.75].forEach(laneOff => {
        for (let dz = -24; dz <= 24; dz += 6.0) {
          const dl = new THREE.Mesh(dashGeoZ, whiteLineMat);
          dl.rotation.x = -Math.PI / 2;
          dl.position.set(cx + laneOff, 0.010, midZ + dz);
          rideWorld.add(dl);
        }
      });
    });
  });

  // Crisp 4-Way Crosswalk Zebra Stripes & Working Korean Overhead Traffic Lights at Intersections!
  const stripeGeoEW = new THREE.PlaneGeometry(2.8, 0.48);
  const stripeGeoNS = new THREE.PlaneGeometry(0.48, 2.8);
  const stopBarEW = new THREE.PlaneGeometry(0.32, 4.9);
  const stopBarNS = new THREE.PlaneGeometry(4.9, 0.32);

  function addCrosswalks(ix, iz) {
    // Dark intersection center square covering seams cleanly
    const patch = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_HALF_W * 2 + 0.4, ROAD_HALF_W * 2 + 0.4),
      new THREE.MeshStandardMaterial({ color: '#262d38', roughness: 0.72, metalness: 0.04 })
    );
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(ix, 0.006, iz);
    rideWorld.add(patch);

    // East & West crosswalks
    [-7.3, 7.3].forEach(ox => {
      for (let s = -4.2; s <= 4.21; s += 1.05) {
        const st = new THREE.Mesh(stripeGeoEW, whiteLineMat);
        st.rotation.x = -Math.PI / 2;
        st.position.set(ix + ox, 0.012, iz + s);
        rideWorld.add(st);
      }
      const sb = new THREE.Mesh(stopBarEW, whiteLineMat);
      sb.rotation.x = -Math.PI / 2;
      sb.position.set(ix + ox + (ox > 0 ? 2.1 : -2.1), 0.012, iz + (ox > 0 ? -2.7 : 2.7));
      rideWorld.add(sb);
    });
    // North & South crosswalks
    [-7.3, 7.3].forEach(oz => {
      for (let s = -4.2; s <= 4.21; s += 1.05) {
        const st = new THREE.Mesh(stripeGeoNS, whiteLineMat);
        st.rotation.x = -Math.PI / 2;
        st.position.set(ix + s, 0.012, iz + oz);
        rideWorld.add(st);
      }
      const sb = new THREE.Mesh(stopBarNS, whiteLineMat);
      sb.rotation.x = -Math.PI / 2;
      sb.position.set(ix + (oz > 0 ? 2.7 : -2.7), 0.012, iz + oz + (oz > 0 ? 2.1 : -2.1));
      rideWorld.add(sb);
    });
  }

  function addKoreanTrafficLightGantry(ix, iz, signMain, signSub) {
    const g = new THREE.Group();
    g.position.set(ix, 0, iz);
    const tlGroup = { ewR: [], ewY: [], ewG: [], nsR: [], nsY: [], nsG: [] };
    const boxMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.55, metalness: 0.5 });

    // Place 2 diagonal cantilevered Korean overhead traffic poles (NW & SE corners)
    [
      { px: -6.8, pz: -6.8, rotY: 0, isEW: true },
      { px:  6.8, pz:  6.8, rotY: Math.PI, isEW: true },
      { px:  6.8, pz: -6.8, rotY: -Math.PI / 2, isEW: false },
      { px: -6.8, pz:  6.8, rotY:  Math.PI / 2, isEW: false },
    ].forEach((cfg, idx) => {
      const p = new THREE.Group();
      p.position.set(cfg.px, 0, cfg.pz);
      p.rotation.y = cfg.rotY;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.9, 8), matPole);
      pole.position.y = 2.95;
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 6.2, 8), matPole);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(0, 5.45, 3.1);
      // Horizontal Korean 3-lamp signal housing
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.44, 1.38), boxMat);
      housing.position.set(0, 5.45, 4.1);
      const rM = new THREE.MeshBasicMaterial({ color: '#ef4444', toneMapped: false });
      const yM = new THREE.MeshBasicMaterial({ color: '#3b2e07', toneMapped: false });
      const gM = new THREE.MeshBasicMaterial({ color: '#0b3b1e', toneMapped: false });
      const lR = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), rM);
      const lY = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), yM);
      const lG = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), gM);
      [-0.42, 0, 0.42].forEach((oz, li) => {
        const m = li === 0 ? lR : (li === 1 ? lY : lG);
        m.rotation.y = -Math.PI / 2;
        m.position.set(-0.15, 5.45, 4.1 + oz);
        p.add(m);
      });
      if (cfg.isEW) { tlGroup.ewR.push(rM); tlGroup.ewY.push(yM); tlGroup.ewG.push(gM); }
      else          { tlGroup.nsR.push(rM); tlGroup.nsY.push(yM); tlGroup.nsG.push(gM); }

      // Iconic Korean Blue/Green Overhead Street Direction Board on first pole!
      if (idx === 0 && signMain) {
        const sMat = makeSignMat(signMain, signSub, '#0f5132', '#ffffff', '#e2e8f0', 512, 160, false, false);
        const sb = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.92, 3.1), [
          matPole, sMat, matPole, matPole, matPole, matPole
        ]);
        sb.position.set(0, 5.45, 1.85);
        p.add(sb);
      }
      p.add(pole, arm, housing);
      g.add(p);
    });
    rideWorld.add(g);
    trafficLights.push(tlGroup);
  }

  // Build all 9 intersections with crosswalks & central 5 intersections with working traffic lights!
  ROAD_CENTERS.forEach(ix => {
    ROAD_CENTERS.forEach(iz => {
      addCrosswalks(ix, iz);
    });
  });
  addKoreanTrafficLightGantry(0, 0,   '신정네거리역 · 신월로', '← 서서울호수   목동·안양천 →');
  addKoreanTrafficLightGantry(-72, 0, '신곡시장 · 목동센트럴', '↑ 서서울호수공원   신월로 →');
  addKoreanTrafficLightGantry(72, 0,  '안양천 · 한강 자전거길', '← 신정네거리역   계남공원 →');
  addKoreanTrafficLightGantry(0, -72, '서서울호수공원 · 남부순환로', '소리분수 야경 · 호수 산책로');
  addKoreanTrafficLightGantry(0, 72,  '계남근린공원 · 양천 학원가', '← 신곡시장   한강 연결로 →');

  // ---- 4. SIDEWALK BLOCK PLATFORMS + BUILDING BUILDER HELPER ----
  function addSidewalkBlock(cx, cz, w, d) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), matSidewalk);
    sw.position.set(cx, 0.08, cz);
    rideWorld.add(sw);
    buildingBlocks.push({ cx, cz, w, d });
  }

  // 4 inner blocks centered at (±36, ±36), size 56m x 56m (sidewalk edge ±8m from road centers!)
  [[-36, -36], [36, -36], [-36, 36], [36, 36]].forEach(([bx, bz]) => {
    addSidewalkBlock(bx, bz, 55.2, 55.2);
  });

  // Helper: Add a photorealistic Korean commercial building (Ground Storefront + Upper Floors + Protruding Neon Signs!)
  function addKoreanBuilding(cx, cz, w, d, upperH, opts = {}) {
    const {
      storeMat = matStore2,
      upperMat = matComm2x2,
      storeH = 3.85,
      signs = [], // [{ side:'S'|'N'|'E'|'W', text, bg, fg, vert, yOff, along }]
      registerCollider = true,
      label = '건물',
    } = opts;
    const g = new THREE.Group();
    g.position.set(cx, 0.16, cz);

    // 1st Floor Illuminated Korean Storefront Strip
    const groundMesh = new THREE.Mesh(new THREE.BoxGeometry(w, storeH, d), [
      storeMat, storeMat, matRoofDark, matRoofDark, storeMat, storeMat
    ]);
    groundMesh.position.y = storeH * 0.5;
    g.add(groundMesh);

    // Upper Commercial / Brick Office Floors
    if (upperH > 0.5) {
      const upperMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, upperH, d + 0.08), [
        upperMat, upperMat, matRoofDark, matRoofDark, upperMat, upperMat
      ]);
      upperMesh.position.y = storeH + upperH * 0.5;
      g.add(upperMesh);

      // Rooftop parapet trim + tiny rooftop AC box silhouette
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.45, d + 0.22), matRoofDark);
      parapet.position.y = storeH + upperH + 0.22;
      g.add(parapet);
    }

    // Protruding Glowing Vertical & Horizontal Korean Neon Signboards!
    signs.forEach(s => {
      const isVert = !!s.vert;
      const sw = isVert ? 0.92 : (s.w || 3.8);
      const sh = isVert ? (s.h || 3.6) : (s.h || 1.05);
      const sd = 0.24;
      const sMat = makeSignMat(s.text, s.sub || '', s.bg || '#0f172a', s.fg || '#ffffff', s.border || s.fg, isVert ? 128 : 384, isVert ? 384 : 112, isVert, true);
      const sm = new THREE.Mesh(
        new THREE.BoxGeometry(isVert ? sd : sw, sh, isVert ? sw : sd),
        isVert ? [sMat, sMat, matPole, matPole, matPole, matPole] : [matPole, matPole, matPole, matPole, sMat, sMat]
      );
      const yPos = s.yOff ?? (isVert ? (storeH + Math.min(upperH * 0.55, 4.2)) : (storeH + 0.52));
      const al = s.along || 0;
      if (s.side === 'S') {
        sm.position.set(al, yPos, d * 0.5 + (isVert ? sw * 0.55 : sd * 0.55));
        if (isVert) sm.rotation.y = 0;
      } else if (s.side === 'N') {
        sm.position.set(al, yPos, -d * 0.5 - (isVert ? sw * 0.55 : sd * 0.55));
        if (!isVert) sm.rotation.y = Math.PI;
      } else if (s.side === 'E') {
        sm.position.set(w * 0.5 + (isVert ? sw * 0.55 : sd * 0.55), yPos, al);
        sm.rotation.y = isVert ? Math.PI / 2 : Math.PI / 2;
      } else {
        sm.position.set(-w * 0.5 - (isVert ? sw * 0.55 : sd * 0.55), yPos, al);
        sm.rotation.y = isVert ? Math.PI / 2 : -Math.PI / 2;
      }
      g.add(sm);
    });

    rideWorld.add(g);
    if (registerCollider) {
      colliders.push({ minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, label });
    }
  }

  // ---- 5. NORTHWEST BLOCK (-63..-9, -63..-9): ★ 목동센트럴아이파크위브 대단지 & 시우 픽시샵! ★ ----
  // 5A. Grand Illuminated Korean Luxury Apartment Main Entrance Gate (문주) right on 신월로 (-36, -9.8)!
  (() => {
    const gate = new THREE.Group();
    gate.position.set(-36, 0.16, -10.5);
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#2b3444', roughness: 0.45, metalness: 0.22 });
    const trimGold = new THREE.MeshBasicMaterial({ color: '#fde68a', toneMapped: false });
    const pillL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 5.4, 2.2), stoneMat); pillL.position.set(-6.4, 2.7, 0);
    const pillR = pillL.clone(); pillR.position.x = 6.4;
    const beam  = new THREE.Mesh(new THREE.BoxGeometry(16.4, 1.85, 2.5), stoneMat); beam.position.set(0, 5.55, 0);
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.10, 0.10), trimGold); ledStrip.position.set(0, 4.62, 1.28);
    const gateSignMat = makeSignMat('목동센트럴 아이파크위브', 'MOKDONG CENTRAL IPARK WE\'VE · 1단지 정문', '#0f172a', '#f8fafc', '#38bdf8', 768, 160, false, true);
    const gateBoard = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 1.52), gateSignMat);
    gateBoard.position.set(0, 5.56, 1.28);
    const gateBoardBack = gateBoard.clone(); gateBoardBack.rotation.y = Math.PI; gateBoardBack.position.z = -1.28;
    gate.add(pillL, pillR, beam, ledStrip, gateBoard, gateBoardBack);
    rideWorld.add(gate);
    colliders.push({ minX: -43.5, maxX: -41.2, minZ: -11.7, maxZ: -9.3, label: '아이파크 문주' });
    colliders.push({ minX: -30.8, maxX: -28.5, minZ: -11.7, maxZ: -9.3, label: '아이파크 문주' });
  })();

  // 5B. 3 Iconic Tall Modern IPARK Apartment Towers rising over 목동센트럴아이파크위브!
  [
    { x: -48, z: -26, w: 18, d: 11, h: 30, dong: '101동' },
    { x: -24, z: -30, w: 18, d: 11, h: 34, dong: '103동' },
    { x: -44, z: -48, w: 20, d: 11, h: 32, dong: '105동' },
    { x: -20, z: -50, w: 16, d: 11, h: 28, dong: '107동' },
  ].forEach(tw => {
    const g = new THREE.Group();
    g.position.set(tw.x, 0.16, tw.z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(tw.w, tw.h, tw.d), [
      matIparkSide, matIparkSide, matRoofDark, matRoofDark, matIparkTower, matIparkTower
    ]);
    body.position.y = tw.h * 0.5;
    // Sleek rooftop IPARK architectural sky crown + illuminated IPARK emblem!
    const crown = new THREE.Mesh(new THREE.BoxGeometry(tw.w + 0.4, 1.4, tw.d + 0.4), matRoofDark);
    crown.position.y = tw.h + 0.7;
    const crownGlow = new THREE.Mesh(new THREE.BoxGeometry(tw.w + 0.5, 0.18, tw.d + 0.5), new THREE.MeshBasicMaterial({ color: '#60a5fa', toneMapped: false }));
    crownGlow.position.y = tw.h + 1.32;
    const ipLogo = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 1.5),
      makeSignMat(`IPARK · ${tw.dong}`, '', '#0c1932', '#ffffff', '#38bdf8', 384, 96, false, true)
    );
    ipLogo.position.set(0, tw.h - 1.2, tw.d * 0.5 + 0.08);
    g.add(body, crown, crownGlow, ipLogo);
    rideWorld.add(g);
    colliders.push({ minX: tw.x - tw.w * 0.5, maxX: tw.x + tw.w * 0.5, minZ: tw.z - tw.d * 0.5, maxZ: tw.z + tw.d * 0.5, label: '아이파크 아파트' });
  });

  // 5C. 단지 내 상가: 시우 픽시샵 + 편의점 + 메가커피 + 스타벅스 right along 신월로 (`Z = -13.5`)!
  addKoreanBuilding(-54, -14.2, 16, 8.6, 5.2, {
    storeMat: matStore3, upperMat: matCommBrick, label: '시우 픽시샵 상가',
    signs: [
      { side: 'S', text: '시우 FIXIE SHOP', sub: '픽시 튜닝 · 정비 · 신월동', bg: '#7f1d1d', fg: '#ffffff', border: '#fde047', w: 5.4, h: 1.25, along: 1.2 },
      { side: 'S', text: '편의점', bg: '#047857', fg: '#ffffff', border: '#6ee7b7', vert: true, h: 3.1, along: -6.2 },
    ]
  });
  addKoreanBuilding(-18.5, -14.2, 16.5, 8.6, 8.8, {
    storeMat: matStore3, upperMat: matComm2x2, label: '단지앞 상가',
    signs: [
      { side: 'S', text: '메가커피 · 다이소', sub: '목동센트럴 상가', bg: '#1e293b', fg: '#fde047', border: '#facc15', w: 5.2, h: 1.15, along: -1.0 },
      { side: 'S', text: '신월동', bg: '#1d4ed8', fg: '#ffffff', border: '#93c5fd', vert: true, h: 3.8, along: 6.4 },
      { side: 'E', text: '스타벅스', bg: '#065f46', fg: '#ffffff', border: '#34d399', vert: true, h: 3.8, along: 1.0 },
    ]
  });

  // ---- 6. NORTHEAST BLOCK (+9..+63, -63..-9): ★ 2호선 신정네거리역 사거리 상권! ★ ----
  // 6A. Iconic Seoul Metro Line 2 Glass Subway Exit Canopy (`2호선 신정네거리역 3번출구`) right at corner (+13, -13)!
  (() => {
    const sub = new THREE.Group();
    sub.position.set(13.5, 0.16, -12.8);
    // Curved glass canopy roof + steel ribs + green Line 2 neon header!
    const archGeo = new THREE.CylinderGeometry(2.35, 2.35, 6.2, 14, 1, true, 0, Math.PI);
    archGeo.rotateZ(Math.PI / 2);
    const canopy = new THREE.Mesh(archGeo, matGlassCanopy);
    canopy.position.set(0, 1.35, 0);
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
    colliders.push({ minX: 10.2, maxX: 16.8, minZ: -15.3, maxZ: -10.3, label: '신정네거리역 출구' });
  })();

  // Dense Seoul commercial buildings around 신정네거리역 사거리!
  addKoreanBuilding(30, -16, 20, 11, 14, {
    storeMat: matStore3, upperMat: matComm3x2, label: '신정네거리 상가',
    signs: [
      { side: 'S', text: '노래방', bg: '#701a75', fg: '#f5d0fe', border: '#e879f9', vert: true, h: 4.4, along: -6.5 },
      { side: 'S', text: '치킨·호프', bg: '#9a3412', fg: '#fef08a', border: '#fb923c', vert: true, h: 4.2, along: 6.8 },
      { side: 'S', text: '신정네거리 프라자', sub: 'PC방 · 당구장 · 학원', bg: '#1e3a8a', fg: '#ffffff', border: '#60a5fa', w: 6.2, h: 1.2 },
    ]
  });
  addKoreanBuilding(53, -17, 16, 12, 11, {
    storeMat: matStore2, upperMat: matComm2x2, label: '목동방면 상가',
    signs: [
      { side: 'S', text: '피시방', bg: '#0c4a6e', fg: '#38bdf8', border: '#38bdf8', vert: true, h: 4.0, along: -4.8 },
      { side: 'E', text: '한강·안양천', sub: '직진 200m →', bg: '#0f5132', fg: '#ffffff', border: '#86efac', w: 4.8, h: 1.2 },
    ]
  });
  addKoreanBuilding(20, -39, 18, 16, 17, {
    storeMat: matStore3, upperMat: matComm3x2, label: '역세권 오피스텔',
    signs: [
      { side: 'W', text: '양천학원', bg: '#1e3a8a', fg: '#ffffff', border: '#93c5fd', vert: true, h: 4.6, along: 2.0 },
      { side: 'W', text: '편의점', bg: '#047857', fg: '#ffffff', border: '#6ee7b7', vert: true, h: 3.4, along: -5.5 },
    ]
  });
  addKoreanBuilding(48, -44, 22, 18, 20, {
    storeMat: matStore3, upperMat: matIparkTower, label: '신정 타워',
    signs: [
      { side: 'N', text: '서서울호수공원', sub: '맞은편 진입', bg: '#0f5132', fg: '#ffffff', border: '#6ee7b7', w: 6.0, h: 1.2 },
    ]
  });

  // ---- 7. SOUTHWEST BLOCK (-63..-9, +9..+63): ★ 신곡시장 & 동네 상가 거리! ★ ----
  addKoreanBuilding(-22, 16.5, 22, 11, 10, {
    storeMat: matStore3, upperMat: matCommBrick, label: '신곡시장 입구 상가',
    signs: [
      { side: 'N', text: '신곡시장', sub: '양천구 전통시장 · 먹거리', bg: '#9a3412', fg: '#fef08a', border: '#facc15', w: 6.4, h: 1.35, along: -3.0 },
      { side: 'N', text: '떡볶이', bg: '#b91c1c', fg: '#ffffff', border: '#fca5a5', vert: true, h: 3.6, along: 7.5 },
      { side: 'E', text: 'GS더프레시', bg: '#0369a1', fg: '#ffffff', border: '#7dd3fc', vert: true, h: 4.0, along: 1.0 },
    ]
  });
  addKoreanBuilding(-50, 16.5, 20, 11, 8.5, {
    storeMat: matStore3, upperMat: matComm2x2, label: '신월동 상가',
    signs: [
      { side: 'N', text: 'GS더프레시 양천신월', sub: '24시 마트 · 베이커리', bg: '#0c4a6e', fg: '#ffffff', border: '#38bdf8', w: 6.0, h: 1.2 },
      { side: 'N', text: '치킨', bg: '#c2410c', fg: '#fef08a', border: '#fdba74', vert: true, h: 3.4, along: -6.8 },
    ]
  });
  addKoreanBuilding(-24, 44, 22, 18, 12, {
    storeMat: matStore2, upperMat: matComm3x2, label: '신곡동 빌라단지',
    signs: [
      { side: 'E', text: '태권도', bg: '#1e40af', fg: '#fde047', border: '#93c5fd', vert: true, h: 4.0, along: -3.0 },
    ]
  });
  addKoreanBuilding(-51, 45, 18, 18, 11, {
    storeMat: matStore2, upperMat: matCommBrick, label: '신월 주택상가',
    signs: [
      { side: 'W', text: '신곡시장', bg: '#9a3412', fg: '#fef08a', border: '#facc15', vert: true, h: 4.0 },
    ]
  });

  // ---- 8. SOUTHEAST BLOCK (+9..+63, +9..+63): ★ 계남근린공원 & 양천 학원가! ★ ----
  addKoreanBuilding(23, 17, 20, 12, 13, {
    storeMat: matStore3, upperMat: matComm3x2, label: '양천 학원빌딩',
    signs: [
      { side: 'N', text: '목동·양천 학원가', sub: '카페 · 문구 · 서점', bg: '#1e293b', fg: '#f8fafc', border: '#38bdf8', w: 6.2, h: 1.2 },
      { side: 'W', text: '노래방', bg: '#701a75', fg: '#f5d0fe', border: '#e879f9', vert: true, h: 4.2, along: 1.5 },
    ]
  });
  // Green Wooded 계남근린공원 Park Lawn + Night Trees + Park Signboard!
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

  // ---- 9. NORTH EDGE (Z < -81): ★ 서서울호수공원 (LAKE WATER + ANIMATED 소리분수!) ★ ----
  (() => {
    const wc = document.createElement('canvas');
    wc.width = 512; wc.height = 256;
    const wx = wc.getContext('2d');
    const wg = wx.createLinearGradient(0, 0, 0, 256);
    wg.addColorStop(0, '#040b18'); wg.addColorStop(0.5, '#081a34'); wg.addColorStop(1, '#050e20');
    wx.fillStyle = wg; wx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 360; i++) {
      wx.fillStyle = (i % 6 === 0) ? 'rgba(56,189,248,0.18)' : ((i % 9 === 0) ? 'rgba(253,224,130,0.16)' : 'rgba(148,163,184,0.06)');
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

    // Lakeside wooden/steel boardwalk railing along Z = -81.6
    const rail = new THREE.Mesh(new THREE.BoxGeometry(168, 0.92, 0.14), matSteel);
    rail.position.set(0, 0.46, -81.6);
    rideWorld.add(rail);

    // Iconic Glowing Seoseoul Lake Park Landmark Sign + Animated 소리분수 (Sound Fountain Water Light Columns!)
    const lakeSign = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 1.8, 0.24),
      makeSignMat('서서울호수공원', 'SEO-SEOUL LAKE PARK · 소리분수 야경', '#0c4a6e', '#ffffff', '#38bdf8', 640, 144, false, true)
    );
    lakeSign.position.set(0, 2.9, -82.2);
    rideWorld.add(lakeSign);

    const jetTex = (() => {
      const jc = document.createElement('canvas');
      jc.width = 64; jc.height = 128;
      const jx = jc.getContext('2d');
      const jg = jx.createLinearGradient(0, 128, 0, 0);
      jg.addColorStop(0.0, 'rgba(224,242,254,0.0)');
      jg.addColorStop(0.18, 'rgba(186,230,253,0.72)');
      jg.addColorStop(0.55, 'rgba(125,211,252,0.42)');
      jg.addColorStop(1.0, 'rgba(56,189,248,0.0)');
      jx.fillStyle = jg; jx.fillRect(0, 0, 64, 128);
      // Horizontal radial feather so spray plume has zero hard polygon edges!
      jx.globalCompositeOperation = 'destination-in';
      const hg = jx.createLinearGradient(0, 0, 64, 0);
      hg.addColorStop(0.0, 'rgba(0,0,0,0)');
      hg.addColorStop(0.32, 'rgba(0,0,0,1)');
      hg.addColorStop(0.68, 'rgba(0,0,0,1)');
      hg.addColorStop(1.0, 'rgba(0,0,0,0)');
      jx.fillStyle = hg; jx.fillRect(0, 0, 64, 128);
      const t = new THREE.CanvasTexture(jc); t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const ringTex = (() => {
      const rc = document.createElement('canvas'); rc.width = 64; rc.height = 64;
      const rx = rc.getContext('2d');
      const rg = rx.createRadialGradient(32, 32, 3, 32, 32, 30);
      rg.addColorStop(0.0, 'rgba(186,230,253,0.65)');
      rg.addColorStop(0.55, 'rgba(56,189,248,0.22)');
      rg.addColorStop(1.0, 'rgba(56,189,248,0.0)');
      rx.fillStyle = rg; rx.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(rc); t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const jetGeo = new THREE.PlaneGeometry(1.6, 1.0);
    const splashGeo = new THREE.PlaneGeometry(3.2, 3.2);
    for (let j = -5; j <= 5; j++) {
      const colHex = j % 3 === 0 ? '#38bdf8' : (j % 3 === 1 ? '#a78bfa' : '#fde68a');
      const jm = new THREE.MeshBasicMaterial({
        map: jetTex, color: colHex,
        transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      });
      const jetGrp = new THREE.Group();
      const p1 = new THREE.Mesh(jetGeo, jm);
      const p2 = new THREE.Mesh(jetGeo, jm); p2.rotation.y = Math.PI / 2;
      jetGrp.add(p1, p2);
      jetGrp.position.set(j * 4.4, 2.0, -94);
      rideWorld.add(jetGrp);
      const splash = new THREE.Mesh(splashGeo, new THREE.MeshBasicMaterial({
        map: ringTex, color: colHex, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }));
      splash.rotation.x = -Math.PI / 2;
      splash.position.set(j * 4.4, -0.31, -94);
      rideWorld.add(splash);
      fountainJets.push({ mesh: jetGrp, phase: j * 0.55 });
    }
  })();

  // ---- 10. OUTER PERIMETER SEOUL SKYLINE BUILDINGS & EAST HANGANG/ANYANGCHEON BRIDGE BACKDROP ----
  // West & South outer Seoul apartment skyline walls so every direction feels like real dense Seoul!
  for (let z = -56; z <= 56; z += 28) {
    addKoreanBuilding(-92, z, 14, 22, 18 + (Math.abs(z) % 12), { storeMat: matStore2, upperMat: matIparkTower, registerCollider: false });
  }
  for (let x = -56; x <= 56; x += 28) {
    addKoreanBuilding(x, 92, 22, 14, 15 + (Math.abs(x) % 10), { storeMat: matStore3, upperMat: matComm3x2, registerCollider: false });
  }
  // East Edge (X > 83): Illuminated Han River / Anyangcheon Bridge + Distant Lotte World Tower Glow!
  (() => {
    const eastWater = new THREE.Mesh(
      new THREE.PlaneGeometry(52, 180),
      new THREE.MeshStandardMaterial({ map: lakeWaterTex, roughness: 0.18, metalness: 0.45 })
    );
    eastWater.rotation.x = -Math.PI / 2;
    eastWater.position.set(108, -0.35, 0);
    rideWorld.add(eastWater);

    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 160), new THREE.MeshStandardMaterial({ color: '#1b263b', roughness: 0.6 }));
    bridgeDeck.position.set(96, 6.4, 0);
    const bridgeNeon = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 160), new THREE.MeshBasicMaterial({ color: '#38bdf8', toneMapped: false }));
    bridgeNeon.position.set(94.3, 5.9, 0);
    rideWorld.add(bridgeDeck, bridgeNeon);
    [-48, 0, 48].forEach(pz => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.8, 7.6, 3.0), matPole);
      pier.position.set(96, 3.2, pz);
      rideWorld.add(pier);
    });
    // Iconic tapered Seoul Lotte World Tower silhouette glowing on eastern horizon!
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 4.8, 66, 8),
      new THREE.MeshBasicMaterial({ color: '#1e293b', fog: false })
    );
    tower.position.set(148, 33, -18);
    const towerTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 1.25, 11, 8),
      new THREE.MeshBasicMaterial({ color: '#c4b5fd', toneMapped: false, fog: false })
    );
    towerTip.position.set(148, 66, -18);
    rideWorld.add(tower, towerTip);
  })();

  // ---- 11. ORGANIC MULTI-LAYER STREET TREES & COBRA-HEAD LED STREETLAMPS ----
  const trunkGeo = new THREE.CylinderGeometry(0.075, 0.13, 2.6, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#241b14', roughness: 0.94 });
  const leafGeo  = new THREE.SphereGeometry(1.0, 9, 7);
  const leafMatA = new THREE.MeshStandardMaterial({ color: '#11291a', roughness: 0.92, metalness: 0.02 });
  const leafMatB = new THREE.MeshStandardMaterial({ color: '#183622', roughness: 0.90, metalness: 0.02 });

  function addStreetTree(tx, tz) {
    const t = new THREE.Group();
    t.position.set(tx, 0.16, tz);
    const tr = new THREE.Mesh(trunkGeo, trunkMat); tr.position.y = 1.30;
    t.add(tr);
    [
      [0.0, 3.25, 0.0, 1.12, 0.86, 1.12, leafMatA],
      [-0.65, 2.85, 0.32, 0.78, 0.68, 0.78, leafMatB],
      [0.68, 2.92, -0.28, 0.80, 0.65, 0.80, leafMatA],
      [0.12, 3.82, 0.10, 0.74, 0.62, 0.74, leafMatB],
      [-0.25, 2.70, -0.58, 0.66, 0.58, 0.66, leafMatA],
    ].forEach(([px, py, pz, sx, sy, sz, m]) => {
      const pf = new THREE.Mesh(leafGeo, m);
      pf.scale.set(sx, sy, sz);
      pf.position.set(px, py, pz);
      t.add(pf);
    });
    rideWorld.add(t);
  }

  function addStreetLamp(lx, lz, rotY, warm) {
    const g = new THREE.Group();
    g.position.set(lx, 0.16, lz);
    g.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 5.6, 7), matPole);
    pole.position.y = 2.8;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.65), matPole);
    arm.position.set(0, 5.5, 0.82);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.52), warm ? matLampWarm : matLampCool);
    head.position.set(0, 5.44, 1.48);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 6.2), warm ? warmPoolMat : coolPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.02, 2.2);
    g.add(pole, arm, head, pool);
    rideWorld.add(g);
    streetLamps.push({ x: lx, z: lz, warm });
  }

  // Place streetlamps & street trees neatly along 신월로 & 신정네거리역대로 & 공원
  [-54, -22, 22, 54].forEach((pos, idx) => {
    addStreetLamp(pos, -6.2, 0, idx % 2 === 0);
    addStreetLamp(pos,  6.2, Math.PI, idx % 2 === 1);
    addStreetLamp(-6.2, pos, Math.PI / 2, idx % 2 === 0);
    addStreetLamp( 6.2, pos, -Math.PI / 2, idx % 2 === 1);
    addStreetLamp(pos, -78.2, 0, true);
    addStreetLamp(78.2, pos, -Math.PI / 2, idx % 2 === 0);
    addStreetTree(pos + 7, -7.2);
    addStreetTree(pos - 7,  7.2);
  });
  // Lush trees inside 계남근린공원!
  for (let gx = 16; gx <= 56; gx += 10) {
    for (let gz = 34; gz <= 56; gz += 11) {
      addStreetTree(gx + ((gz * 3) % 4) - 2, gz);
    }
  }

  // ---- 12. 3D NEON STUNT JUMP RAMPS PLACED AT FUN OPEN-WORLD SPOTS ----
  const rampDeckTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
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
  // Place jump ramps on 신월로, 서서울호수공원대로, 안양천/한강 연결대로, 계남공원대로!
  addOpenWorldRamp(34, 2.8, 0);                 // 신정네거리역 동쪽 직진 점프대!
  addOpenWorldRamp(72, -32, Math.PI / 2);       // 안양천·한강 연결로 북향 점프대!
  addOpenWorldRamp(-32, -72, Math.PI);          // 서서울호수공원 호숫가 점프대!
  addOpenWorldRamp(34, 72, 0);                  // 계남근린공원 앞 점프대!

  // ---- 13. SCULPTED SMOOTH 3D KOREAN VEHICLES (ZERO CRUDE BOXES!) ----
  // True aerodynamic beveled curved side-profile ExtrudeGeometry for Hyundai Sonata/Avante sedans & Korean City Bus!
  const sedanLowerGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(-2.28, 0.25);
    s.lineTo( 2.26, 0.23);
    s.quadraticCurveTo(2.38, 0.34, 2.34, 0.58); // smooth front bumper nose
    s.quadraticCurveTo(2.26, 0.72, 1.38, 0.78); // sleek tapered hood
    s.lineTo(-1.55, 0.82);                      // shoulder beltline
    s.quadraticCurveTo(-2.22, 0.80, -2.30, 0.62); // smooth fastback trunk lip
    s.quadraticCurveTo(-2.34, 0.38, -2.28, 0.25); // rear bumper taper
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 1.66, bevelEnabled: true, bevelThickness: 0.065, bevelSize: 0.045, bevelSegments: 3, curveSegments: 8,
    });
    g.translate(0, 0, -0.83);
    return g;
  })();

  const sedanCabinGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(-1.58, 0.76);
    s.lineTo( 1.20, 0.75);
    s.quadraticCurveTo(0.75, 1.15, 0.36, 1.36);  // sloped aerodynamic A-pillar windshield!
    s.quadraticCurveTo(-0.22, 1.43, -0.82, 1.36); // curved sedan roofline
    s.quadraticCurveTo(-1.26, 1.16, -1.58, 0.76); // fastback C-pillar rear window!
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 1.34, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 3, curveSegments: 8,
    });
    g.translate(0, 0, -0.67);
    return g;
  })();

  const sedanGlassGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(-1.42, 0.84);
    s.lineTo( 1.06, 0.83);
    s.quadraticCurveTo(0.66, 1.13, 0.31, 1.29);
    s.quadraticCurveTo(-0.22, 1.34, -0.76, 1.29);
    s.quadraticCurveTo(-1.14, 1.12, -1.42, 0.84);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 1.50, bevelEnabled: false, curveSegments: 8,
    });
    g.translate(0, 0, -0.75);
    return g;
  })();

  const busBodyGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(-4.55, 0.38);
    s.lineTo( 4.55, 0.38);
    s.quadraticCurveTo(4.76, 0.55, 4.74, 1.55); // sleek Korean Super Aero City bus nose
    s.quadraticCurveTo(4.68, 2.75, 4.35, 2.98); // curved upper windshield brow
    s.lineTo(-4.42, 2.98);
    s.quadraticCurveTo(-4.68, 2.86, -4.68, 2.40);
    s.lineTo(-4.65, 0.55);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 2.34, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 3, curveSegments: 8,
    });
    g.translate(0, 0, -1.17);
    return g;
  })();

  const carTireGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.23, 16); carTireGeo.rotateX(Math.PI / 2);
  const carRimGeo  = new THREE.CylinderGeometry(0.19, 0.19, 0.24, 10); carRimGeo.rotateX(Math.PI / 2);
  const busTireGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.28, 16); busTireGeo.rotateX(Math.PI / 2);
  const busRimGeo  = new THREE.CylinderGeometry(0.24, 0.24, 0.29, 10); busRimGeo.rotateX(Math.PI / 2);

  const carGlassMat  = new THREE.MeshStandardMaterial({ color: '#07111e', metalness: 0.88, roughness: 0.08, side: THREE.DoubleSide });
  const carTireMat   = new THREE.MeshStandardMaterial({ color: '#11151d', roughness: 0.84, metalness: 0.10 });
  const carRimMat    = new THREE.MeshStandardMaterial({ color: '#d8e0ea', metalness: 0.92, roughness: 0.18 });
  const carHeadMat   = new THREE.MeshBasicMaterial({ color: '#fef9c3', toneMapped: false });
  const carTailMat   = new THREE.MeshBasicMaterial({ color: '#ff2222', toneMapped: false });
  const carGrilleMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.72, roughness: 0.28 });

  const policeDoorMat = new THREE.MeshStandardMaterial({
    map: (() => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 160;
      const x = c.getContext('2d');
      x.fillStyle = '#0f2752'; x.fillRect(0, 0, 512, 104);
      x.fillStyle = '#facc15'; x.fillRect(0, 104, 512, 22);
      x.fillStyle = '#f8fafc'; x.fillRect(0, 126, 512, 34);
      x.fillStyle = '#ffffff'; x.font = '900 46px "Malgun Gothic", sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('양천경찰  POLICE', 256, 54);
      x.fillStyle = '#0f172a'; x.font = '900 22px "Arial Black", sans-serif';
      x.fillText('112  SEOUL PATROL', 256, 143);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })(), roughness: 0.26, metalness: 0.22
  });

  const taxiDoorMat = new THREE.MeshStandardMaterial({
    map: (() => {
      const c = document.createElement('canvas'); c.width = 384; c.height = 128;
      const x = c.getContext('2d');
      x.fillStyle = '#ea580c'; x.fillRect(0, 0, 384, 128);
      x.fillStyle = '#ffffff'; x.fillRect(0, 92, 384, 22);
      x.fillStyle = '#ffffff'; x.font = '900 42px "Malgun Gothic", sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('서울택시  TAXI', 192, 48);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })(), roughness: 0.24, metalness: 0.25
  });

  const busSideMat = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 160;
    const x = c.getContext('2d');
    x.fillStyle = '#1d4ed8'; x.fillRect(0, 0, 512, 160);
    x.fillStyle = '#f1f5f9'; x.fillRect(0, 108, 512, 14);
    x.fillStyle = '#0f172a'; x.fillRect(14, 14, 484, 78);
    // Warm lit interior bus windows cleanly separated by dark window pillars
    for (let i = 0; i < 6; i++) {
      x.fillStyle = '#fde68a';
      x.fillRect(22 + i * 79, 20, 64, 66);
      x.fillStyle = 'rgba(255,255,255,0.28)';
      x.fillRect(22 + i * 79, 20, 64, 14);
    }
    x.fillStyle = '#ffffff'; x.font = '900 22px "Malgun Gothic", sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('6715  신월동 · 목동센트럴 · 신정네거리역', 256, 142);
    const colTex = new THREE.CanvasTexture(c); colTex.colorSpace = THREE.SRGBColorSpace;

    // Precision emissive map: ONLY windows & route text glow (blue bus body stays deep crisp Seoul Blue!)
    const ec = document.createElement('canvas'); ec.width = 512; ec.height = 160;
    const ex = ec.getContext('2d');
    ex.fillStyle = '#000000'; ex.fillRect(0, 0, 512, 160);
    for (let i = 0; i < 6; i++) {
      ex.fillStyle = '#fef3c7';
      ex.fillRect(22 + i * 79, 20, 64, 66);
    }
    const emTex = new THREE.CanvasTexture(ec); emTex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: colTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: emTex,
      emissiveIntensity: 0.72,
      roughness: 0.28, metalness: 0.22,
    });
  })();

  function createSculptedSedan(kind = 'taxi') {
    const g = new THREE.Group();
    const isPolice = kind === 'police';
    const isTaxi   = kind === 'taxi';
    const bodyHex  = isPolice ? '#f1f5f9' : (isTaxi ? '#f97316' : (kind === 'dark' ? '#1e293b' : '#94a3b8'));
    const bodyMat  = new THREE.MeshStandardMaterial({ color: bodyHex, metalness: 0.42, roughness: 0.22 });

    const lower = new THREE.Mesh(sedanLowerGeo, bodyMat);
    const cabin = new THREE.Mesh(sedanCabinGeo, isTaxi ? new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.32, roughness: 0.24 }) : bodyMat);
    const glass = new THREE.Mesh(sedanGlassGeo, carGlassMat);
    // Dedicated Glossy Tinted Front Windshield & Rear Fastback Glass + Side Mirrors + B-Pillar Trim!
    const windF = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.72), carGlassMat);
    windF.rotation.order = 'YXZ'; windF.rotation.y = Math.PI / 2; windF.rotation.x = -0.82;
    windF.position.set(0.84, 1.09, 0);
    const windR = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.74), carGlassMat);
    windR.rotation.order = 'YXZ'; windR.rotation.y = -Math.PI / 2; windR.rotation.x = -0.86;
    windR.position.set(-1.26, 1.10, 0);
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.50, 1.52), carGrilleMat);
    bPillar.position.set(-0.22, 1.09, 0);
    const skirtL = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.14, 0.08), carGrilleMat); skirtL.position.set(0, 0.25, 0.87);
    const skirtR = skirtL.clone(); skirtR.position.z = -0.87;
    const mirL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.18), bodyMat); mirL.position.set(0.72, 0.86, 0.92);
    const mirR = mirL.clone(); mirR.position.z = -0.92;
    g.add(lower, cabin, glass, windF, windR, bPillar, skirtL, skirtR, mirL, mirR);

    // Sleek front grille, modern glowing LED headlights & full-width Korean LED rear taillight bar!
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.20, 0.96), carGrilleMat);
    grille.position.set(2.35, 0.42, 0);
    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 1.56), carTailMat);
    tailBar.position.set(-2.33, 0.60, 0);
    g.add(grille, tailBar);

    [-0.62, 0.62].forEach(z => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.11, 0.36), carHeadMat);
      hl.position.set(2.34, 0.56, z);
      g.add(hl);
    });

    // Korean license plates (front & rear)
    const plateTxt = isPolice ? '112가 0112' : (isTaxi ? '서울34바 6715' : '158허 3045');
    const plateMat = makeSignMat(plateTxt, '', isTaxi ? '#facc15' : '#ffffff', '#0f172a', '#1e293b', 160, 48, false, false);
    const plR = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.16), plateMat);
    plR.rotation.y = -Math.PI / 2; plR.position.set(-2.34, 0.42, 0);
    g.add(plR);

    // Door decals
    if (isPolice || isTaxi) {
      const dMat = isPolice ? policeDoorMat : taxiDoorMat;
      const dL = new THREE.Mesh(new THREE.PlaneGeometry(2.12, 0.40), dMat);
      dL.position.set(-0.08, 0.54, 0.905);
      const dR = dL.clone(); dR.rotation.y = Math.PI; dR.position.z = -0.905;
      g.add(dL, dR);
    }

    // Roof accessories: Flashing Korean Police Lightbar OR Glowing Yellow TAXI Cap!
    let redMat = null, blueMat = null;
    if (isPolice) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 1.08), carGrilleMat);
      base.position.set(-0.22, 1.44, 0);
      redMat  = new THREE.MeshBasicMaterial({ color: '#ff1e1e', toneMapped: false });
      blueMat = new THREE.MeshBasicMaterial({ color: '#1d8cff', toneMapped: false });
      const bR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.44), redMat);  bR.position.set(-0.22, 1.50, -0.26);
      const bB = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.44), blueMat); bB.position.set(-0.22, 1.50,  0.26);
      g.add(base, bR, bB);
    } else if (isTaxi) {
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.18, 0.56),
        makeSignMat('TAXI', '', '#fef08a', '#0f172a', '#f59e0b', 128, 64, false, true)
      );
      cap.position.set(-0.12, 1.49, 0);
      g.add(cap);
    }

    // 4 Spinning Wheels with Alloy Rims
    const wheels = [];
    [[-1.38, -0.82], [-1.38, 0.82], [1.38, -0.82], [1.38, 0.82]].forEach(([wx, wz]) => {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.32, wz);
      wg.add(new THREE.Mesh(carTireGeo, carTireMat), new THREE.Mesh(carRimGeo, carRimMat));
      g.add(wg);
      wheels.push(wg);
    });

    // Subtle ground shadow plane beneath car
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(4.9, 2.1),
      new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.52, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.025;
    g.add(sh);

    g.userData = { wheels, redMat, blueMat };
    return g;
  }

  function createSculptedSeoulBus() {
    const g = new THREE.Group();
    const busMat = new THREE.MeshStandardMaterial({ color: '#1d4ed8', metalness: 0.34, roughness: 0.28 });
    const body = new THREE.Mesh(busBodyGeo, busMat);
    g.add(body);

    // Side windows + 6715 livery panels
    const sideL = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 2.05), busSideMat);
    sideL.position.set(-0.05, 1.78, 1.255);
    const sideR = sideL.clone(); sideR.rotation.y = Math.PI; sideR.position.z = -1.255;
    // Front panoramic windshield & glowing amber LED route display '6715 신월동·목동'!
    const frontWin = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.35), carGlassMat);
    frontWin.rotation.y = Math.PI / 2; frontWin.position.set(4.80, 1.98, 0);
    const ledSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 0.34),
      makeSignMat('6715 신월·목동', '', '#090d16', '#fbbf24', '#f59e0b', 256, 64, false, true)
    );
    ledSign.rotation.y = Math.PI / 2; ledSign.position.set(4.82, 2.74, 0);
    const rearLed = ledSign.clone(); rearLed.rotation.y = -Math.PI / 2; rearLed.position.set(-4.76, 2.62, 0);
    [-0.85, 0.85].forEach(z => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.42), carHeadMat); hl.position.set(4.80, 0.86, z);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.36), carTailMat); tl.position.set(-4.74, 0.92, z);
      g.add(hl, tl);
    });

    const wheels = [];
    [[-2.85, -1.16], [-2.85, 1.16], [2.75, -1.16], [2.75, 1.16]].forEach(([wx, wz]) => {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.46, wz);
      wg.add(new THREE.Mesh(busTireGeo, carTireMat), new THREE.Mesh(busRimGeo, carRimMat));
      g.add(wg);
      wheels.push(wg);
    });
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(9.8, 2.8),
      new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.56, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.025;
    g.add(sideL, sideR, frontWin, ledSign, rearLed, sh);
    g.userData = { wheels };
    return g;
  }

  // ---- 14. SPAWN LIVING SEOUL TRAFFIC & PATROLLING YANGCHEON POLICE CRUISERS ----
  // Right-hand driving lanes:
  // Heading 0 (+X): laneZ = roadZ + 2.75 | Heading PI (-X): laneZ = roadZ - 2.75
  // Heading +PI/2 (-Z): laneX = roadX + 2.75 | Heading -PI/2 (+Z): laneX = roadX - 2.75
  const carConfigs = [
    { kind: 'police', x:  2.75, z: -26, heading: -Math.PI / 2, speed: 9.2, axis: 'NS', road: 0 },
    { kind: 'police', x: -38,   z: -74.75, heading: Math.PI,   speed: 9.8, axis: 'EW', road: -72 },
    { kind: 'taxi',   x: -10,   z: -2.75, heading: Math.PI,    speed: 10.5, axis: 'EW', road: 0 },
    { kind: 'taxi',   x:  18,   z:  2.75, heading: 0,          speed: 10.2, axis: 'EW', road: 0 },
    { kind: 'bus',    x:  52,   z: -2.75, heading: Math.PI,    speed: 8.2,  axis: 'EW', road: 0 },
    { kind: 'bus',    x: -74.75, z: 22,   heading: Math.PI / 2, speed: 8.0, axis: 'NS', road: -72 },
    { kind: 'sedan',  x:  74.75, z: -18,  heading: Math.PI / 2, speed: 11.2, axis: 'NS', road: 72 },
    { kind: 'taxi',   x:  2.75,  z: 42,   heading: Math.PI / 2, speed: 10.4, axis: 'NS', road: 0 },
    { kind: 'dark',   x: -24,   z: 74.75, heading: 0,          speed: 10.8, axis: 'EW', road: 72 },
  ];

  carConfigs.forEach(cfg => {
    const mesh = cfg.kind === 'bus' ? createSculptedSeoulBus() : createSculptedSedan(cfg.kind);
    mesh.position.set(cfg.x, 0, cfg.z);
    mesh.rotation.y = cfg.heading;
    rideWorld.add(mesh);
    trafficCars.push({
      kind: cfg.kind,
      mesh,
      x: cfg.x,
      z: cfg.z,
      heading: cfg.heading,
      baseSpeed: cfg.speed,
      curSpeed: cfg.speed,
      halfL: cfg.kind === 'bus' ? 4.85 : 2.38,
      halfW: cfg.kind === 'bus' ? 1.32 : 0.96,
      chasing: false,
      sirenTimer: 0,
      turnCooldown: 0,
    });
  });

  // ---- 15. NEIGHBORHOOD ZONE DETECTOR ----
  function getZoneName(px, pz) {
    if (pz < -62) return '서서울호수공원 · 남부순환로';
    if (px > 58)  return '안양천 · 한강 자전거길';
    if (pz > 58)  return '계남근린공원 둘레길';
    if (px < -10 && pz < 8 && pz > -26) return '신월로 · 목동센트럴아이파크위브';
    if (Math.abs(px) < 18 && Math.abs(pz) < 18) return '2호선 신정네거리역 사거리';
    if (px < -10 && pz >= 8) return '신곡시장 · 신월동 상가';
    if (px >= 10 && pz >= 8) return '양천 학원가 · 계남공원 입구';
    return '양천구 신월동 · 신월로';
  }

  // ---- 16. LIVE GTA SQUARE MINIMAP RENDERER (TOP-LEFT HUD) ----
  let minimapFrame = 0;
  function drawMinimap(canvasEl, px, pz, heading, wantedLevel) {
    if (!canvasEl) return;
    minimapFrame++;
    if (minimapFrame % 2 !== 0) return; // 30Hz crisp & ultra-fast
    const ctx = canvasEl.getContext('2d');
    const W = canvasEl.width, H = canvasEl.height;
    const cx = W * 0.5, cy = H * 0.5;
    const scale = 0.72; // pixels per meter (~175m visible radius)

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0a101b';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(cx, cy);
    // North-up GTA minimap centered smoothly on player!
    const toX = wx => (wx - px) * scale;
    const toY = wz => (wz - pz) * scale;

    // Seoseoul Lake Park (blue water North) & Anyangcheon (East)
    ctx.fillStyle = '#0c3b66';
    ctx.fillRect(toX(-110), toY(-135), 220 * scale, 52 * scale);
    ctx.fillRect(toX(84), toY(-110), 46 * scale, 220 * scale);

    // Gyeanam Park (green SE block)
    ctx.fillStyle = '#123620';
    ctx.fillRect(toX(11), toY(27), 50 * scale, 34 * scale);

    // City Blocks
    ctx.fillStyle = '#172030';
    buildingBlocks.forEach(b => {
      ctx.fillRect(toX(b.cx - b.w * 0.5), toY(b.cz - b.d * 0.5), b.w * scale, b.d * scale);
    });

    // Roads (crisp grey avenues)
    ctx.fillStyle = '#38465a';
    ROAD_CENTERS.forEach(r => {
      ctx.fillRect(toX(-84), toY(r - ROAD_HALF_W), 168 * scale, ROAD_HALF_W * 2 * scale);
      ctx.fillRect(toX(r - ROAD_HALF_W), toY(-84), ROAD_HALF_W * 2 * scale, 168 * scale);
    });

    // Landmark micro-labels
    ctx.font = 'bold 8px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#93c5fd';
    ctx.fillText('아이파크', toX(-36), toY(-24));
    ctx.fillStyle = '#4ade80';
    ctx.fillText('②신정네거리', toX(16), toY(-10));
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('서서울호수', toX(0), toY(-92));
    ctx.fillStyle = '#fde047';
    ctx.fillText('신곡시장', toX(-34), toY(26));
    ctx.fillStyle = '#86efac';
    ctx.fillText('계남공원', toX(36), toY(46));

    // Fixie Shop Home Pin
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(toX(-52), toY(-10), 3.2, 0, Math.PI * 2); ctx.fill();

    // Living Traffic & Flashing Police Dots!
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

    // Player Directional Cyan Arrow at Center!
    ctx.rotate(-heading); // heading 0 = +X (right on map), heading +PI/2 = -Z (up on map -> -Y on canvas!)
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(7.5, 0);
    ctx.lineTo(-5.5, -4.8);
    ctx.lineTo(-2.8, 0);
    ctx.lineTo(-5.5, 4.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // ---- 17. COLLISION, TRAFFIC AI, POLICE CHASE & WORLD STEP ----
  function resolveWorldCollisions(player, helpers) {
    const r = 0.72;
    let hitWall = false;
    // Clamp to open-world perimeter bounds
    if (player.x < -WORLD_LIMIT) { player.x = -WORLD_LIMIT; hitWall = true; }
    if (player.x >  WORLD_LIMIT) { player.x =  WORLD_LIMIT; hitWall = true; }
    if (player.z < -WORLD_LIMIT) { player.z = -WORLD_LIMIT; hitWall = true; }
    if (player.z >  WORLD_LIMIT) { player.z =  WORLD_LIMIT; hitWall = true; }

    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      const nearX = Math.max(b.minX, Math.min(player.x, b.maxX));
      const nearZ = Math.max(b.minZ, Math.min(player.z, b.maxZ));
      const dx = player.x - nearX;
      const dz = player.z - nearZ;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 0.00001) {
          const d = Math.sqrt(d2);
          player.x = nearX + (dx / d) * r;
          player.z = nearZ + (dz / d) * r;
        } else {
          // Inside box edge fallback: push to closest face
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

  function step(dt, t, player, helpers) {
    // 1. Animate Seoseoul Lake water & Sound Fountain (소리분수)!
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

    // 2. Working 4-Way Korean Traffic Light Cycle (10s EW Green -> 2s Yellow -> 10s NS Green -> 2s Yellow)!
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

    // 3. Move 2 Dynamic Overhead Streetlamp PointLights to Nearest 2 Lamps Around Player!
    let bestW = null, bestWD = 9999, bestC = null, bestCD = 9999;
    for (let i = 0; i < streetLamps.length; i++) {
      const sl = streetLamps[i];
      const d2 = (sl.x - player.x) ** 2 + (sl.z - player.z) ** 2;
      if (sl.warm && d2 < bestWD) { bestWD = d2; bestW = sl; }
      if (!sl.warm && d2 < bestCD) { bestCD = d2; bestC = sl; }
    }
    if (ridePassLampA && bestW) ridePassLampA.position.set(bestW.x, 4.9, bestW.z);
    if (ridePassLampB && bestC) ridePassLampB.position.set(bestC.x, 4.9, bestC.z);

    // 4. Jump Ramps Check (at ANY open-world position & heading!)
    for (let i = 0; i < jumpRamps.length; i++) {
      const rp = jumpRamps[i];
      if (rp.cooldown > 0) rp.cooldown = Math.max(0, rp.cooldown - dt);
      const dx = player.x - rp.x, dz = player.z - rp.z;
      const cosH = Math.cos(rp.heading), sinH = Math.sin(rp.heading);
      // Transform player position into ramp local space (+localX = up ramp)
      const localX = dx * cosH - dz * sinH;
      const localZ = dx * sinH + dz * cosH;
      if (Math.abs(localX) < rp.len * 0.55 && Math.abs(localZ) < rp.halfW) {
        const prog = Math.max(0, Math.min(1, (localX + rp.len * 0.5) / rp.len));
        const surfY = prog * rp.height;
        if (player.bikeY < surfY) player.bikeY = surfY;
        if (prog > 0.78 && rp.cooldown <= 0 && player.speed > 18) {
          rp.cooldown = 1.6;
          helpers.onJumpLaunch(5.6 + Math.min(2.6, player.speed * 0.038));
        }
      }
    }

    // 5. Living AI Traffic + GTA Wanted Police Pursuit System!
    let closestPolice = null, closestPoliceD = 999;
    const flashRed = Math.floor(t * 7.5) % 2 === 0;

    for (let i = 0; i < trafficCars.length; i++) {
      const car = trafficCars[i];
      if (car.turnCooldown > 0) car.turnCooldown = Math.max(0, car.turnCooldown - dt);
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
          // Police Pursuit AI: steer along open roads smoothly toward player!
          const desiredH = Math.atan2(-(player.z - car.z), player.x - car.x);
          let diff = desiredH - car.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          car.heading += Math.max(-1.8 * dt, Math.min(1.8 * dt, diff));
          const chaseSpd = 10.5 + player.wanted * 1.6;
          car.curSpeed = THREE.MathUtils.lerp(car.curSpeed, dToPlayer < 4.5 ? 2.0 : chaseSpd, 0.08);
          const nx = car.x + Math.cos(car.heading) * car.curSpeed * dt;
          const nz = car.z - Math.sin(car.heading) * car.curSpeed * dt;
          // Keep police out of building interiors
          let blocked = Math.abs(nx) > WORLD_LIMIT - 2 || Math.abs(nz) > WORLD_LIMIT - 2;
          for (let b = 0; b < colliders.length && !blocked; b++) {
            const c = colliders[b];
            if (nx > c.minX - 1.5 && nx < c.maxX + 1.5 && nz > c.minZ - 1.5 && nz < c.maxZ + 1.5) blocked = true;
          }
          if (!blocked) { car.x = nx; car.z = nz; }
          else { car.heading += 1.4 * dt; }
        } else {
          // Normal Seoul Traffic Cruise + Red-Light Stop + Smooth Grid Turning!
          const fwdX = Math.cos(car.heading), fwdZ = -Math.sin(car.heading);
          const isEW = Math.abs(fwdX) > 0.7;
          let shouldStop = false;

          // Check red light right before any intersection stop line
          for (let ri = 0; ri < ROAD_CENTERS.length; ri++) {
            const rc = ROAD_CENTERS[ri];
            if (isEW) {
              const distToInt = (rc - car.x) * Math.sign(fwdX);
              if (distToInt > 8.5 && distToInt < 14.5 && ewGreenState !== 'green') shouldStop = true;
            } else {
              const distToInt = (rc - car.z) * Math.sign(fwdZ);
              if (distToInt > 8.5 && distToInt < 14.5 && nsGreenState !== 'green') shouldStop = true;
            }
          }
          // Yield to nearby player or car directly ahead
          if (dToPlayer < 7.0) {
            const dotP = ((player.x - car.x) * fwdX + (player.z - car.z) * fwdZ) / Math.max(0.1, dToPlayer);
            if (dotP > 0.72) shouldStop = true;
          }
          car.curSpeed = THREE.MathUtils.lerp(car.curSpeed, shouldStop ? 0 : car.baseSpeed, 0.12);
          car.x += fwdX * car.curSpeed * dt;
          car.z += fwdZ * car.curSpeed * dt;

          // Wrap smoothly around Seoul perimeter avenues
          if (car.x >  80) car.x = -80;
          if (car.x < -80) car.x =  80;
          if (car.z >  80) car.z = -80;
          if (car.z < -80) car.z =  80;
        }
      }

      car.mesh.position.set(car.x, 0, car.z);
      car.mesh.rotation.y = car.heading;
      // Spin all 4 wheels physically!
      if (car.mesh.userData && car.mesh.userData.wheels) {
        const wAng = (car.curSpeed / (car.kind === 'bus' ? 0.46 : 0.32)) * dt;
        car.mesh.userData.wheels.forEach(w => { w.rotation.z -= wAng; });
      }

      // Collision Check: Bike vs Vehicle (Oriented Box Distance!)
      if (!helpers.isQA && dToPlayer < car.halfL + 1.4 && player.bikeY < (car.kind === 'bus' ? 2.9 : 1.42)) {
        const cH = Math.cos(car.heading), sH = Math.sin(car.heading);
        const rdx = player.x - car.x, rdz = player.z - car.z;
        const locX = rdx * cH - rdz * sH;
        const locZ = rdx * sH + rdz * cH;
        if (Math.abs(locX) < car.halfL + 0.52 && Math.abs(locZ) < car.halfW + 0.45) {
          // Push player cleanly outside vehicle side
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

    // 6. Sync single pooled Police Siren PointLight to nearest cruiser!
    if (closestPolice && closestPoliceD < 38 && (player.wanted > 0 || closestPoliceD < 26)) {
      policeSirenLight.position.set(closestPolice.x, 2.05, closestPolice.z);
      policeSirenLight.color.set(flashRed ? '#ff1e1e' : '#1d90ff');
      policeSirenLight.intensity = player.wanted > 0 ? 11.0 : 6.5;
    } else {
      policeSirenLight.intensity = 0.0;
    }

    // 7. Skidding right next to Police Car triggers GTA Wanted Star excitement!
    if (!helpers.isQA && closestPolice && closestPoliceD < 11.5 && player.skidding && player.speed > 24 && player.wanted === 0) {
      helpers.onWantedTrigger('skid');
    }

    // 8. Escape Police Timer (stay > 48m from all police for 9 seconds to clear Wanted Stars + Cash Bonus!)
    if (!helpers.isQA && player.wanted > 0) {
      if (closestPoliceD > 46) {
        player.escapeTimer += dt;
        if (player.escapeTimer >= 8.5) {
          helpers.onWantedEscaped();
        }
      } else {
        player.escapeTimer = Math.max(0, player.escapeTimer - dt * 0.8);
      }
    }

    // 9. Resolve building & city edge collisions
    if (!helpers.isQA) resolveWorldCollisions(player, helpers);

    return {
      zoneName: getZoneName(player.x, player.z),
      closestPoliceD,
    };
  }

  function setQaShowcaseScene(mode) {
    if (mode === 'intersection') {
      // Shinjeongnegeori Station 4-way intersection: Yangcheon Police 112 + Seoul Orange Taxi + 6715 Bus cleanly spaced!
      trafficCars[0].x =  2.8; trafficCars[0].z = -2.3; trafficCars[0].heading = Math.PI * 0.88;
      trafficCars[2].x = -3.6; trafficCars[2].z = -2.8; trafficCars[2].heading = 0.06;
      trafficCars[4].x = 16.5; trafficCars[4].z = -2.8; trafficCars[4].heading = Math.PI;
    } else if (mode === 'ipark') {
      // Outside Mokdong Central IPARK We've gate & Siwoo Fixie Shop looking east toward 신정네거리역!
      trafficCars[2].x = -24; trafficCars[2].z = -2.75; trafficCars[2].heading = Math.PI;
      trafficCars[0].x = -12; trafficCars[0].z =  2.75; trafficCars[0].heading = 0;
      trafficCars[4].x =   6; trafficCars[4].z = -2.75; trafficCars[4].heading = Math.PI;
    }
    trafficCars.forEach(c => { c.mesh.position.set(c.x, 0, c.z); c.mesh.rotation.y = c.heading; });
  }

  return {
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
