// =========================================================================
// SEOUL OVERDRIVE v2 — Real Siwoo Track Fixie GLBs + Stylized Aero Cyclist
// Loads exact BT Edge / Pinarello Bolide HR / LOOK L96 + Princeton/Disc/3-Spoke!
// Faces -Z forward. Smooth rider IK + flowing scarf + sky-mirroring visor.
// =========================================================================

export const LIVERIES = [
  { id: 'bt_edge',   name: 'BT EDGE GOLD',  frame: '../assets/models/frame_bt_edge.glb',   fw: '../assets/models/wheel_trispoke.glb',  rw: '../assets/models/wheel_disc.glb',      bar: '../assets/models/bar_drop.glb', barPos: [0.312, 0.848, 0], saddlePos: [-0.274, 0.946, 0], jersey: '#141925', stripe: '#f5b82e', scarf: '#f5b82e', helmet: '#12151e' },
  { id: 'bolide_hr', name: 'BOLIDE HR',     frame: '../assets/models/frame_bolide_hr.glb', fw: '../assets/models/wheel_princeton.glb', rw: '../assets/models/wheel_princeton.glb', bar: '../assets/models/bar_tt.glb',   barPos: [0.320, 0.790, 0], saddlePos: [-0.282, 0.955, 0], jersey: '#0f172a', stripe: '#ef4444', scarf: '#ef4444', helmet: '#0f172a' },
  { id: 'look_l96',  name: 'LOOK L96 PRO',  frame: '../assets/models/frame_look_l96.glb',  fw: '../assets/models/wheel_corima.glb',    rw: '../assets/models/wheel_disc.glb',      bar: '../assets/models/bar_drop.glb', barPos: [0.320, 0.838, 0], saddlePos: [-0.264, 0.952, 0], jersey: '#111827', stripe: '#38bdf8', scarf: '#facc15', helmet: '#f8fafc' },
];

export function createHeroBikeAndRider(THREE, gltfLoader) {
  const root = new THREE.Group();
  const leanGrp = new THREE.Group();
  root.add(leanGrp);

  // Rotate real GLB bike assembly +PI/2 around Y so original +X forward maps to -Z forward!
  const glbMount = new THREE.Group();
  glbMount.rotation.y = Math.PI / 2;
  leanGrp.add(glbMount);

  let activeFrame = null, activeFW = null, activeRW = null, activeBar = null, activeSaddle = null;
  let crankObj = null, chainObj = null;
  const cache = {};
  const loadGlb = url => cache[url] || (cache[url] = new Promise((res, rej) => {
    gltfLoader.load(url, g => {
      g.scene.traverse(n => {
        if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; }
      });
      res(g.scene);
    }, undefined, rej);
  }));

  // Preload shared saddle, crankset, chain
  Promise.all([
    loadGlb('../assets/models/fixie_crankset.glb'),
    loadGlb('../assets/models/fixie_chain.glb'),
    loadGlb('../assets/models/saddle_fizik_arione.glb'),
  ]).then(([cr, ch, sd]) => {
    crankObj = cr.clone(true);
    crankObj.position.set(-0.085, 0.285, 0);
    glbMount.add(crankObj);
    chainObj = ch.clone(true);
    glbMount.add(chainObj);
    activeSaddle = sd.clone(true);
    activeSaddle.position.set(...LIVERIES[0].saddlePos);
    glbMount.add(activeSaddle);
  }).catch(() => {});

  // Smooth Rider Materials
  const matJersey  = new THREE.MeshStandardMaterial({ color: LIVERIES[0].jersey, roughness: 0.72, metalness: 0.06 });
  const matStripe  = new THREE.MeshStandardMaterial({ color: LIVERIES[0].stripe, roughness: 0.45, metalness: 0.16 });
  const matScarf   = new THREE.MeshStandardMaterial({ color: LIVERIES[0].scarf, roughness: 0.58, metalness: 0.05, side: THREE.DoubleSide });
  const matHelmet  = new THREE.MeshStandardMaterial({ color: LIVERIES[0].helmet, roughness: 0.14, metalness: 0.52 });
  const matVisor   = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.03, metalness: 0.98 });
  const matShorts  = new THREE.MeshStandardMaterial({ color: '#0e1118', roughness: 0.86, metalness: 0.02 });
  const matSkin    = new THREE.MeshStandardMaterial({ color: '#efc3a1', roughness: 0.66, metalness: 0.02 });
  const matSock    = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.82, metalness: 0.02 });
  const matTailLed = new THREE.MeshBasicMaterial({ color: '#ff2b3a', toneMapped: false });

  // Headlight beam & rear aero LED blinker
  const headLed = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.024, 0.024), new THREE.MeshBasicMaterial({ color: '#fff6d6', toneMapped: false }));
  headLed.position.set(0, 0.83, -0.44);
  const headSpot = new THREE.SpotLight('#fff0c9', 0.85, 42, Math.PI / 4.2, 0.65, 1.4);
  headSpot.position.set(0, 0.83, -0.46);
  headSpot.target.position.set(0, -1.6, -12);
  leanGrp.add(headLed, headSpot, headSpot.target);

  const tailLed = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.072, 0.020), matTailLed);
  tailLed.position.set(0, 0.82, 0.30);
  const tailLight = new THREE.PointLight('#ff2b3a', 1.2, 4.2, 1.8);
  tailLight.position.set(0, 0.76, 0.46);
  leanGrp.add(tailLed, tailLight);

  // ---- Smooth Stylized Aero Cyclist (aligned to real GLB saddle & bar coordinates!) ----
  const rider = new THREE.Group();
  leanGrp.add(rider);

  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 12), matShorts);
  hips.scale.set(1.08, 0.86, 1.0);
  hips.position.set(0, 0.99, 0.27);
  hips.castShadow = true;
  rider.add(hips);

  const torsoGrp = new THREE.Group();
  torsoGrp.position.set(0, 1.01, 0.26);
  torsoGrp.rotation.x = -0.94;
  rider.add(torsoGrp);

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.128, 0.30, 8, 16), matJersey);
  chest.position.set(0, 0.23, 0); chest.scale.set(1.08, 1.0, 0.84); chest.castShadow = true;
  const spineStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.34, 4, 8), matStripe);
  spineStripe.position.set(0, 0.23, 0.098); spineStripe.scale.set(1, 1, 0.35);
  const shldrBand = new THREE.Mesh(new THREE.TorusGeometry(0.130, 0.018, 6, 16), matStripe);
  shldrBand.rotation.x = Math.PI / 2; shldrBand.position.set(0, 0.31, 0); shldrBand.scale.set(1.06, 0.84, 1);
  torsoGrp.add(chest, spineStripe, shldrBand);

  // Sculpted Teardrop Aero TT Helmet + Reflective Sky-Mirroring Visor
  const headGrp = new THREE.Group();
  headGrp.position.set(0, 0.50, -0.02);
  headGrp.rotation.x = 0.80;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 12), matSkin);
  head.position.set(0, 0.02, 0);
  const helmShell = new THREE.Mesh(new THREE.SphereGeometry(0.120, 16, 14), matHelmet);
  helmShell.scale.set(0.96, 0.92, 1.48); helmShell.position.set(0, 0.055, 0.052); helmShell.castShadow = true;
  const helmStripe = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.28), matStripe);
  helmStripe.position.set(0, 0.146, 0.048);
  const helmLed = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.018, 0.016), matTailLed);
  helmLed.position.set(0, 0.068, 0.222);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.108, 14, 10, 0, Math.PI * 2, Math.PI * 0.34, Math.PI * 0.25), matVisor);
  visor.position.set(0, 0.045, -0.022); visor.scale.set(1.02, 0.95, 1.05);
  headGrp.add(head, helmShell, helmStripe, helmLed, visor);
  torsoGrp.add(headGrp);

  // Wind-rippled aero scarf streaming smoothly backward along +Z
  const scarfGeo = new THREE.PlaneGeometry(0.115, 0.96, 2, 12);
  scarfGeo.translate(0, -0.48, 0);
  scarfGeo.rotateX(-Math.PI / 2);
  const scarfBasePos = scarfGeo.attributes.position.array.slice();
  const scarf = new THREE.Mesh(scarfGeo, matScarf);
  scarf.position.set(0, 1.29, -0.01);
  scarf.castShadow = true;
  rider.add(scarf);

  function makeLimb(rTop, rBot, len, mat) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CapsuleGeometry((rTop + rBot) * 0.5, Math.max(0.02, len - (rTop + rBot)), 6, 10), mat);
    m.position.y = -len * 0.5; m.castShadow = true; g.add(m); return g;
  }

  const armUpperL = makeLimb(0.046, 0.038, 0.30, matJersey);
  const armLowerL = makeLimb(0.036, 0.028, 0.28, matSkin);
  const armUpperR = makeLimb(0.046, 0.038, 0.30, matJersey);
  const armLowerR = makeLimb(0.036, 0.028, 0.28, matSkin);
  armUpperL.position.set(-0.155, 0.36, -0.02); armUpperR.position.set(0.155, 0.36, -0.02);
  armLowerL.position.set(0, -0.28, 0); armUpperL.add(armLowerL);
  armLowerR.position.set(0, -0.28, 0); armUpperR.add(armLowerR);
  torsoGrp.add(armUpperL, armUpperR);
  const gloveL = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), matShorts);
  const gloveR = gloveL.clone();
  gloveL.position.set(0, -0.27, 0); armLowerL.add(gloveL);
  gloveR.position.set(0, -0.27, 0); armLowerR.add(gloveR);

  const hipL = new THREE.Group(); hipL.position.set(-0.095, 0.95, 0.24);
  const hipR = new THREE.Group(); hipR.position.set( 0.095, 0.95, 0.24);
  const thighL = makeLimb(0.068, 0.050, 0.42, matShorts);
  const shinL  = makeLimb(0.048, 0.034, 0.40, matSkin);
  const sockL  = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.13, 8), matSock); sockL.position.y = -0.33;
  const shoeL  = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.048, 0.175), matStripe); shoeL.position.set(0, -0.40, -0.045); shoeL.castShadow = true;
  shinL.add(sockL, shoeL); shinL.position.y = -0.40; thighL.add(shinL); hipL.add(thighL);

  const thighR = makeLimb(0.068, 0.050, 0.42, matShorts);
  const shinR  = makeLimb(0.048, 0.034, 0.40, matSkin);
  shinR.add(sockL.clone(), shoeL.clone()); shinR.position.y = -0.40; thighR.add(shinR); hipR.add(thighR);
  rider.add(hipL, hipR);

  const tmpA = new THREE.Vector3(), tmpD = new THREE.Vector3();
  const invMat = new THREE.Matrix4();
  function solveLimbIK(upper, lower, targetW, L1, L2, bendZ) {
    leanGrp.updateMatrixWorld(true);
    const hipW = upper.getWorldPosition(tmpA);
    const diff = tmpD.subVectors(targetW, hipW);
    const d = Math.max(0.14, Math.min(L1 + L2 - 0.015, diff.length()));
    const cosA = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const angA = Math.acos(cosA);
    const dirL = diff.clone().transformDirection(invMat.copy(leanGrp.matrixWorld).invert()).normalize();
    const pitch = Math.atan2(dirL.z, -dirL.y);
    const uAng = pitch + angA * bendZ;
    const kneeOff = new THREE.Vector3(0, -Math.cos(uAng) * L1, Math.sin(uAng) * L1);
    const lowerVec = dirL.clone().multiplyScalar(d).sub(kneeOff).normalize();
    const lPitch = Math.atan2(lowerVec.z, -lowerVec.y);
    upper.rotation.set(-uAng, 0, 0);
    lower.rotation.set(-(lPitch - uAng), 0, 0);
  }

  // Tapered soft gradient afterburner boost flame plume
  const fC = document.createElement('canvas'); fC.width = 32; fC.height = 128;
  const fX = fC.getContext('2d');
  const fG = fX.createLinearGradient(0, 128, 0, 0);
  fG.addColorStop(0.0, 'rgba(255,255,220,0.0)');
  fG.addColorStop(0.24, 'rgba(254,240,138,0.82)');
  fG.addColorStop(0.50, 'rgba(251,146,60,0.48)');
  fG.addColorStop(0.80, 'rgba(34,211,238,0.16)');
  fG.addColorStop(1.0, 'rgba(34,211,238,0.0)');
  fX.fillStyle = fG; fX.fillRect(0, 0, 32, 128);
  const fTex = new THREE.CanvasTexture(fC); fTex.colorSpace = THREE.SRGBColorSpace;
  const fGeo = new THREE.ConeGeometry(0.11, 1.85, 16, 1, true);
  fGeo.translate(0, 1.85 / 2, 0);
  fGeo.rotateX(Math.PI / 2);
  const boostPlume = new THREE.Mesh(fGeo, new THREE.MeshBasicMaterial({
    map: fTex, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  }));
  boostPlume.position.set(0, 0.34, 0.56);
  boostPlume.visible = false;
  leanGrp.add(boostPlume);

  // Subtle ambient contact shadow under tires
  const sC = document.createElement('canvas'); sC.width = 64; sC.height = 128;
  const sX = sC.getContext('2d');
  const sG = sX.createRadialGradient(32, 64, 4, 32, 64, 52);
  sG.addColorStop(0, 'rgba(0,0,0,0.52)'); sG.addColorStop(0.55, 'rgba(0,0,0,0.22)'); sG.addColorStop(1, 'rgba(0,0,0,0)');
  sX.fillStyle = sG; sX.fillRect(0, 0, 64, 128);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 1.85),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sC), transparent: true, depthWrite: false })
  );
  contactShadow.rotation.x = -Math.PI / 2; contactShadow.position.set(0, 0.025, 0);
  root.add(contactShadow);

  async function setLivery(idx) {
    const L = LIVERIES[idx % LIVERIES.length];
    matJersey.color.set(L.jersey); matStripe.color.set(L.stripe);
    matScarf.color.set(L.scarf); matHelmet.color.set(L.helmet);
    try {
      const [fr, fw, rw, br] = await Promise.all([loadGlb(L.frame), loadGlb(L.fw), loadGlb(L.rw), loadGlb(L.bar)]);
      [activeFrame, activeFW, activeRW, activeBar].forEach(o => { if (o) glbMount.remove(o); });
      activeFrame = fr.clone(true);
      glbMount.add(activeFrame);
      activeFW = fw.clone(true); activeFW.position.set(0.500, 0.340, 0); activeFW.rotation.order = 'YXZ';
      glbMount.add(activeFW);
      activeRW = rw.clone(true); activeRW.position.set(-0.485, 0.340, 0);
      glbMount.add(activeRW);
      activeBar = br.clone(true); activeBar.position.set(...L.barPos);
      glbMount.add(activeBar);
      if (activeSaddle) activeSaddle.position.set(...L.saddlePos);
    } catch (e) {}
    return L;
  }

  function setMoodLights(headInt) { headSpot.intensity = headInt; }

  let crankAng = 0;
  const bbZ = 0.085, bbY = 0.285;
  function update(dt, t, state) {
    const { speedKmh, steerInput, boosting, skidding, airborne, altAbove, pov } = state;
    rider.visible = !pov;
    const speedMps = speedKmh / 3.6;
    const wheelRate = speedMps / 0.335;
    if (activeRW) activeRW.rotation.z -= (skidding ? 0.0 : wheelRate * dt);
    if (activeFW) {
      activeFW.rotation.y = THREE.MathUtils.clamp(-steerInput * 0.24, -0.28, 0.28);
      activeFW.rotation.z -= wheelRate * dt;
    }
    if (activeBar) activeBar.rotation.y = THREE.MathUtils.clamp(-steerInput * 0.24, -0.28, 0.28);
    if (!skidding && !airborne) crankAng -= (wheelRate * 0.44) * dt;
    if (crankObj) crankObj.rotation.z = crankAng;

    const targetTorsoPitch = boosting ? -1.16 : (skidding ? -0.68 : -0.94 - Math.min(0.12, speedKmh / 700));
    torsoGrp.rotation.x = THREE.MathUtils.lerp(torsoGrp.rotation.x, targetTorsoPitch, Math.min(1, dt * 8));
    headGrp.rotation.x = THREE.MathUtils.lerp(headGrp.rotation.x, -targetTorsoPitch - 0.14, Math.min(1, dt * 8));
    torsoGrp.rotation.z = Math.sin(crankAng) * (skidding || airborne ? 0 : 0.042) - steerInput * 0.09;

    const pos = scarfGeo.attributes.position.array;
    const waveSpd = 14 + speedKmh * 0.28;
    const waveAmp = 0.028 + Math.min(0.068, speedKmh * 0.0006);
    for (let i = 0; i < pos.length; i += 3) {
      const bz = scarfBasePos[i + 2];
      const frac = Math.max(0, bz / 0.96);
      pos[i] = scarfBasePos[i] + Math.sin(t * waveSpd - bz * 6.5) * waveAmp * frac - steerInput * 0.20 * frac * frac;
      pos[i + 1] = scarfBasePos[i + 1] + (Math.cos(t * waveSpd * 0.9 - bz * 5.2) * waveAmp * 0.72 + (boosting ? -0.05 : -0.10)) * frac;
      pos[i + 2] = bz;
    }
    scarfGeo.attributes.position.needsUpdate = true;

    if (!pov) {
      leanGrp.updateMatrixWorld(true);
      [
        [armUpperL, armLowerL, new THREE.Vector3(-0.19, 0.78, -0.37)],
        [armUpperR, armLowerR, new THREE.Vector3( 0.19, 0.78, -0.37)],
      ].forEach(([up, lo, gripLocal]) => {
        const gripW = leanGrp.localToWorld(gripLocal.clone());
        const shW = up.getWorldPosition(tmpA);
        const tgtL = torsoGrp.worldToLocal(gripW);
        const shL = torsoGrp.worldToLocal(shW.clone());
        const diff = tgtL.sub(shL);
        up.rotation.set(Math.atan2(-diff.z, -diff.y) - 0.35, 0, Math.atan2(diff.x, Math.hypot(diff.y, diff.z)));
        lo.rotation.set(0.68, 0, 0);
      });

      const pedR = 0.165;
      const pedL = leanGrp.localToWorld(new THREE.Vector3(-0.105, bbY - Math.cos(crankAng) * pedR + 0.04, bbZ - Math.sin(crankAng) * pedR));
      const pedR_pt = leanGrp.localToWorld(new THREE.Vector3(0.105, bbY + Math.cos(crankAng) * pedR + 0.04, bbZ + Math.sin(crankAng) * pedR));
      solveLimbIK(thighL, shinL, pedL, 0.41, 0.41, -1);
      solveLimbIK(thighR, shinR, pedR_pt, 0.41, 0.41, -1);
    }

    boostPlume.visible = boosting && !pov;
    if (boostPlume.visible) {
      boostPlume.scale.set(0.9 + Math.sin(t * 42) * 0.16, 0.9 + Math.cos(t * 38) * 0.16, 0.88 + Math.sin(t * 50) * 0.30);
    }
    contactShadow.scale.setScalar(Math.max(0.45, 1.0 - altAbove * 0.18));
    contactShadow.material.opacity = Math.max(0.15, 0.50 - altAbove * 0.16);
  }

  return { root, leanGrp, update, setLivery, setMoodLights };
}
