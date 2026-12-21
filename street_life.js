// =========================================================================
// SIWOO FIXIE 3D — Living Seoul Street Life (0 KB Extra Assets!)
//   - 16 Articulated Sidewalk Pedestrians walking real Yangcheon-gu routes
//   - 4 Rival Fixie Cyclists (Han-River Red Bike Highway + Sinwol Bike Lanes)
//   - 1:1 Drag Race Mode (3-2-1-GO -> 160m Sprint -> Neon Finish Arch -> +₩650!)
// =========================================================================

export function createStreetLife(THREE, rideWorld, deps = {}) {
  const { getGroundHeight = () => 0 } = deps;

  const group = new THREE.Group();
  group.name = 'SeoulStreetLife';
  rideWorld.add(group);

  // Shared geometries & materials (tiny draw calls, 0 KB downloads, 0 GC!)
  const matSkin   = new THREE.MeshStandardMaterial({ color: '#e8c4a8', roughness: 0.72 });
  const matHair   = new THREE.MeshStandardMaterial({ color: '#1b1614', roughness: 0.78 });
  const matDark   = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.82 });
  const matPants  = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.86 });
  const matTire   = new THREE.MeshStandardMaterial({ color: '#12151a', roughness: 0.88 });
  const matRim    = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.80, roughness: 0.28 });
  const jacketCols = ['#b91c1c', '#1d4ed8', '#047857', '#d97706', '#6d28d9', '#be185d', '#334155', '#e2e8f0'];
  const jacketMats = jacketCols.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.80 }));
  const bikeFrameCols = ['#38bdf8', '#f43f5e', '#facc15', '#2dffc6'];

  const geoHead  = new THREE.BoxGeometry(0.24, 0.25, 0.24);
  const geoHair  = new THREE.BoxGeometry(0.26, 0.11, 0.26);
  const geoTorso = new THREE.BoxGeometry(0.38, 0.56, 0.22);
  const geoArm   = new THREE.BoxGeometry(0.11, 0.48, 0.11);
  const geoLeg   = new THREE.BoxGeometry(0.14, 0.62, 0.14);
  const geoWheel = new THREE.TorusGeometry(0.31, 0.032, 6, 18);
  const geoTube  = new THREE.BoxGeometry(0.68, 0.045, 0.04);
  const geoSeatP = new THREE.BoxGeometry(0.04, 0.36, 0.04);
  const geoBar   = new THREE.BoxGeometry(0.04, 0.04, 0.42);
  const geoHel   = new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);

  // ---- 1. 16 Sidewalk Pedestrians walking real neighborhood loops ----
  const PED_ROUTES = [
    // Sinjeongnegeori central avenue sidewalks (N/S)
    { ax: -26, az: -7.2, bx: -4,  bz: -7.2, y: 0.16 },
    { ax:  8,  az: -7.2, bx:  38, bz: -7.2, y: 0.16 },
    { ax: -34, az:  7.2, bx: -8,  bz:  7.2, y: 0.16 },
    { ax:  12, az:  7.2, bx:  44, bz:  7.2, y: 0.16 },
    // IPARK front & Siwoo Fixie Shop plaza
    { ax: -58, az: -11.6, bx: -42, bz: -11.6, y: 0.16 },
    { ax: -26, az: -9.8,  bx: -11, bz: -9.8,  y: 0.16 },
    // Singok Market alley
    { ax: -38.8, az: 16, bx: -38.8, bz: 52, y: 0.16 },
    { ax: -33.2, az: 18, bx: -33.2, bz: 50, y: 0.16 },
    // Gyenam Park paths
    { ax: 16, az: 38.8, bx: 52, bz: 38.8, y: 0.16 },
    { ax: 38.8, az: 14, bx: 38.8, bz: 54, y: 0.16 },
    // East & West avenues
    { ax: 78,  az: -7.2, bx: 118, bz: -7.2, y: 0.16 },
    { ax: 78,  az:  7.2, bx: 118, bz:  7.2, y: 0.16 },
    { ax: -62, az: -7.2, bx: -14, bz: -7.2, y: 0.16 },
    { ax: -118,az:  7.2, bx: -80, bz:  7.2, y: 0.16 },
    // Seoseoul Lake promenade
    { ax: -32, az: -151.4, bx: 32, bz: -151.4, y: 0.22 },
    { ax:  10, az: -152.2, bx: 68, bz: -152.2, y: 0.22 },
  ];

  const pedestrians = PED_ROUTES.map((r, idx) => {
    const root = new THREE.Group();
    const jm = jacketMats[idx % jacketMats.length];
    const body = new THREE.Group();
    const legL = new THREE.Mesh(geoLeg, matPants); legL.position.set(0, 0.31, -0.09);
    const legR = new THREE.Mesh(geoLeg, matPants); legR.position.set(0, 0.31,  0.09);
    const torso = new THREE.Mesh(geoTorso, jm); torso.position.set(0, 0.90, 0);
    const armL = new THREE.Mesh(geoArm, jm); armL.position.set(0, 0.88, -0.24);
    const armR = new THREE.Mesh(geoArm, jm); armR.position.set(0, 0.88,  0.24);
    const head = new THREE.Mesh(geoHead, matSkin); head.position.set(0, 1.32, 0);
    const hair = new THREE.Mesh(geoHair, matHair); hair.position.set(0, 1.41, 0);
    body.add(legL, legR, torso, armL, armR, head, hair);
    // Subtle scale variety for lively crowd feel
    body.scale.setScalar(0.92 + (idx % 4) * 0.05);
    root.add(body);
    group.add(root);

    const t0 = (idx * 0.23) % 1;
    return {
      root, body, legL, legR, armL, armR,
      ax: r.ax, az: r.az, bx: r.bx, bz: r.bz, y: r.y,
      t: t0, dir: idx % 2 === 0 ? 1 : -1,
      spd: 1.25 + (idx % 5) * 0.18,
      phase: idx * 1.3,
    };
  });

  // ---- 2. 4 Rival Fixie Cyclists (Han-River Bike Highway + Central Bike Lanes) ----
  const RIVAL_DEFS = [
    { name: '한강 스프린터', mode: 'ns', laneX: 151.6, minZ: -132, maxZ: 132, z: -48, dir: 1,  baseSpd: 11.4, col: bikeFrameCols[0], jIdx: 1 },
    { name: '신월 나이트라이더', mode: 'ns', laneX: 154.0, minZ: -132, maxZ: 132, z:  46, dir: -1, baseSpd: 12.1, col: bikeFrameCols[1], jIdx: 4 },
    { name: '목동 에어로킹', mode: 'ew', laneZ:   4.6, minX: -128, maxX: 128, x:  28, dir: 1,  baseSpd: 11.8, col: bikeFrameCols[2], jIdx: 0 },
    { name: '신정 픽시크루', mode: 'ew', laneZ:  -4.6, minX: -128, maxX: 128, x: -34, dir: -1, baseSpd: 11.2, col: bikeFrameCols[3], jIdx: 2 },
  ];

  const rivals = RIVAL_DEFS.map((d, idx) => {
    const root = new THREE.Group();
    const fMat = new THREE.MeshStandardMaterial({ color: d.col, metalness: 0.55, roughness: 0.25 });
    const frame = new THREE.Mesh(geoTube, fMat); frame.position.set(0, 0.58, 0);
    const downT = new THREE.Mesh(geoTube, fMat); downT.position.set(0.08, 0.42, 0); downT.rotation.z = 0.65; downT.scale.x = 0.72;
    const seatP = new THREE.Mesh(geoSeatP, matDark); seatP.position.set(-0.22, 0.72, 0);
    const wF = new THREE.Mesh(geoWheel, matTire); wF.position.set( 0.48, 0.33, 0);
    const wR = new THREE.Mesh(geoWheel, matTire); wR.position.set(-0.48, 0.33, 0);
    const rimF = new THREE.Mesh(geoWheel, matRim); rimF.scale.setScalar(0.86); wF.add(rimF);
    const rimR = new THREE.Mesh(geoWheel, matRim); rimR.scale.setScalar(0.86); wR.add(rimR);
    const bar = new THREE.Mesh(geoBar, matDark); bar.position.set(0.32, 0.86, 0);
    const headLed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.07), new THREE.MeshBasicMaterial({ color: '#fef9c3', toneMapped: false }));
    headLed.position.set(0.38, 0.86, 0);
    const tailLed = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), new THREE.MeshBasicMaterial({ color: '#ff2244', toneMapped: false }));
    tailLed.position.set(-0.28, 0.82, 0);
    const rimGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.265, 24),
      new THREE.MeshBasicMaterial({ color: d.col, side: THREE.DoubleSide, toneMapped: false, transparent: true, opacity: 0.78 })
    );
    rimGlow.position.set(-0.48, 0.33, 0);

    // Leaning cyclist on rival fixie
    const jm = jacketMats[d.jIdx % jacketMats.length];
    const rTorso = new THREE.Mesh(geoTorso, jm); rTorso.position.set(-0.08, 1.08, 0); rTorso.rotation.z = -0.78;
    const rHead  = new THREE.Mesh(geoHead, matSkin); rHead.position.set(0.16, 1.33, 0);
    const rHel   = new THREE.Mesh(geoHel, fMat); rHel.position.set(0.17, 1.38, 0);
    const rArmL  = new THREE.Mesh(geoArm, jm); rArmL.position.set(0.22, 1.05, -0.17); rArmL.rotation.z = -0.82;
    const rArmR  = new THREE.Mesh(geoArm, jm); rArmR.position.set(0.22, 1.05,  0.17); rArmR.rotation.z = -0.82;
    const rLegL  = new THREE.Mesh(geoLeg, matPants); rLegL.position.set(-0.14, 0.62, -0.12);
    const rLegR  = new THREE.Mesh(geoLeg, matPants); rLegR.position.set(-0.14, 0.62,  0.12);

    root.add(frame, downT, seatP, wF, wR, bar, headLed, tailLed, rimGlow, rTorso, rHead, rHel, rArmL, rArmR, rLegL, rLegR);
    group.add(root);

    return {
      ...d, root, wF, wR, rLegL, rLegR,
      x: d.mode === 'ns' ? d.laneX : d.x,
      z: d.mode === 'ns' ? d.z : d.laneZ,
      heading: d.mode === 'ns' ? (d.dir > 0 ? -Math.PI / 2 : Math.PI / 2) : (d.dir > 0 ? 0 : Math.PI),
      speed: d.baseSpd,
      crank: idx * 1.4,
      racing: false,
    };
  });

  // ---- 3. 1:1 Drag Race State & Neon Finish Arch ----
  const finishArch = new THREE.Group();
  const archMat = new THREE.MeshBasicMaterial({ color: '#ec4899', toneMapped: false });
  const aL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.6, 0.28), archMat); aL.position.set(0, 2.3, -2.9);
  const aR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.6, 0.28), archMat); aR.position.set(0, 2.3,  2.9);
  const aTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.68, 6.2), archMat); aTop.position.set(0, 4.5, 0);
  const aRing = new THREE.Mesh(
    new THREE.RingGeometry(1.9, 2.4, 32),
    new THREE.MeshBasicMaterial({ color: '#f472b6', side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false, toneMapped: false })
  );
  aRing.rotation.x = -Math.PI / 2; aRing.position.y = 0.08;
  finishArch.add(aL, aR, aTop, aRing);
  finishArch.visible = false;
  rideWorld.add(finishArch);

  let race = null; // { rival, phase: 'countdown'|'go', timer, finishX, finishZ, heading, dir, distLen, lastCd }

  function findNearbyRival(px, pz) {
    if (race) return null;
    let best = null, bestD = 12.5;
    for (let i = 0; i < rivals.length; i++) {
      const rv = rivals[i];
      const d = Math.hypot(px - rv.x, pz - rv.z);
      if (d < bestD) { bestD = d; best = rv; }
    }
    return best;
  }

  function startRace(rival, playerState) {
    if (!rival || race) return false;
    const isNS = rival.mode === 'ns';
    const dir = (rival.mode === 'ns'
      ? (rival.z < 0 ? 1 : -1)
      : (rival.x < 0 ? 1 : -1));
    const heading = isNS ? (dir > 0 ? -Math.PI / 2 : Math.PI / 2) : (dir > 0 ? 0 : Math.PI);
    const distLen = 148;
    const startX = isNS ? rival.laneX : (dir > 0 ? Math.max(-124, Math.min(-30, playerState.bikeX)) : Math.min(124, Math.max(30, playerState.bikeX)));
    const startZ = isNS ? (dir > 0 ? Math.max(-124, Math.min(-24, playerState.bikeZ)) : Math.min(124, Math.max(24, playerState.bikeZ))) : rival.laneZ;
    const finishX = isNS ? rival.laneX : Math.max(-140, Math.min(140, startX + dir * distLen));
    const finishZ = isNS ? Math.max(-140, Math.min(140, startZ + dir * distLen)) : rival.laneZ;
    const gyF = getGroundHeight(finishX, finishZ);

    // Place rival neatly side-by-side in adjacent lane & aim finish arch
    rival.racing = true;
    rival.dir = dir;
    rival.heading = heading;
    rival.x = isNS ? startX + 1.4 : startX;
    rival.z = isNS ? startZ : startZ - 1.6;
    rival.speed = 0;

    finishArch.position.set(finishX, gyF, finishZ);
    finishArch.rotation.y = heading;
    finishArch.visible = true;

    race = { rival, phase: 'countdown', timer: 2.6, finishX, finishZ, heading, isNS, dir, distLen, lastCd: 4 };
    return { name: rival.name, finishX, finishZ, heading, startX, startZ };
  }

  function cancelRace() {
    if (race && race.rival) race.rival.racing = false;
    race = null;
    finishArch.visible = false;
  }

  function step(dt, t, player, helpers = {}) {
    // 1. Update 16 sidewalk pedestrians
    for (let i = 0; i < pedestrians.length; i++) {
      const p = pedestrians[i];
      const len = Math.max(1, Math.hypot(p.bx - p.ax, p.bz - p.az));
      p.t += (p.spd / len) * dt * p.dir;
      if (p.t >= 1) { p.t = 1; p.dir = -1; }
      else if (p.t <= 0) { p.t = 0; p.dir = 1; }
      const x = p.ax + (p.bx - p.ax) * p.t;
      const z = p.az + (p.bz - p.az) * p.t;
      const dx = (p.bx - p.ax) * p.dir;
      const dz = (p.bz - p.az) * p.dir;
      p.phase += dt * 7.2 * (p.spd / 1.35);
      const s = Math.sin(p.phase);
      p.root.position.set(x, p.y + Math.abs(s) * 0.025, z);
      p.root.rotation.y = Math.atan2(-dz, dx);
      p.legL.rotation.z =  s * 0.44;
      p.legR.rotation.z = -s * 0.44;
      p.armL.rotation.z = -s * 0.36;
      p.armR.rotation.z =  s * 0.36;
    }

    // 2. Update 4 rival fixie cyclists
    for (let i = 0; i < rivals.length; i++) {
      const rv = rivals[i];
      if (!rv.racing) {
        if (rv.mode === 'ns') {
          rv.z += rv.dir * rv.baseSpd * dt;
          if (rv.z > rv.maxZ) { rv.z = rv.maxZ; rv.dir = -1; }
          else if (rv.z < rv.minZ) { rv.z = rv.minZ; rv.dir = 1; }
          rv.heading = rv.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
        } else {
          rv.x += rv.dir * rv.baseSpd * dt;
          if (rv.x > rv.maxX) { rv.x = rv.maxX; rv.dir = -1; }
          else if (rv.x < rv.minX) { rv.x = rv.minX; rv.dir = 1; }
          rv.heading = rv.dir > 0 ? 0 : Math.PI;
        }
        rv.speed = rv.baseSpd;
      }
      const gy = getGroundHeight(rv.x, rv.z);
      rv.root.position.set(rv.x, gy, rv.z);
      rv.root.rotation.y = rv.heading;
      const wOm = (rv.speed / 0.31) * dt;
      rv.wF.rotation.z -= wOm;
      rv.wR.rotation.z -= wOm;
      rv.crank += wOm * 0.35;
      const ls = Math.sin(rv.crank) * 0.36;
      rv.rLegL.rotation.z =  ls;
      rv.rLegR.rotation.z = -ls;
    }

    // 3. Active 1:1 Drag Race logic
    let raceStatus = null;
    if (race && !helpers.isQA) {
      const rv = race.rival;
      aRing.scale.setScalar(1 + Math.sin(t * 6.0) * 0.08);
      if (race.phase === 'countdown') {
        race.timer -= dt;
        const sec = Math.ceil(race.timer);
        if (sec > 0 && sec !== race.lastCd) {
          race.lastCd = sec;
          if (helpers.onRaceCountdown) helpers.onRaceCountdown(sec);
        }
        if (race.timer <= 0) {
          race.phase = 'go';
          race.timer = 0;
          if (helpers.onRaceGo) helpers.onRaceGo(rv.name);
        }
        raceStatus = { active: true, phase: 'countdown', label: `🏁 ${rv.name} · ${Math.max(1, sec)}!` };
      } else {
        race.timer += dt;
        // Competitive AI pace: ~58-72 km/h (beats coasting, thrilling sprint/FEVER battle!)
        const targetSpd = 16.5 + Math.sin(t * 1.4) * 1.9;
        rv.speed = THREE.MathUtils.lerp(rv.speed, targetSpd, 1 - Math.exp(-2.8 * dt));
        if (race.isNS) rv.z += race.dir * rv.speed * dt;
        else rv.x += race.dir * rv.speed * dt;

        const dPlayer = Math.hypot(player.x - race.finishX, player.z - race.finishZ);
        const dRival  = Math.hypot(rv.x - race.finishX, rv.z - race.finishZ);
        if (dPlayer < 7.5 || dRival < 6.0) {
          const won = dPlayer <= dRival;
          const timeSec = race.timer.toFixed(1);
          const name = rv.name;
          cancelRace();
          if (helpers.onRaceFinish) helpers.onRaceFinish(won, name, timeSec);
        } else {
          raceStatus = {
            active: true,
            phase: 'go',
            label: `🏁 결승 ${Math.round(dPlayer)}m · ${dPlayer <= dRival ? '1위 리드!' : '추격 중!'}`,
          };
        }
      }
    }

    const near = !helpers.isQA ? findNearbyRival(player.x, player.z) : null;
    return {
      nearbyRival: near ? { rival: near, name: near.name } : null,
      raceStatus,
      finishPos: race ? { x: race.finishX, z: race.finishZ } : null,
      rivals,
    };
  }

  return {
    step,
    startRace,
    cancelRace,
    isRacing: () => !!race,
    getRivals: () => rivals,
    getFinishPos: () => race ? { x: race.finishX, z: race.finishZ } : null,
    placeQaShowcase() {
      // Place rival #2 right next to intersection bike lane so screenshots show living cyclists clearly!
      rivals[2].x = -4.5; rivals[2].z = 4.6; rivals[2].heading = 0;
      rivals[2].root.position.set(-4.5, getGroundHeight(-4.5, 4.6), 4.6);
      rivals[2].root.rotation.y = 0;
      pedestrians[0].t = 0.45;
      pedestrians[2].t = 0.65;
    },
  };
}
