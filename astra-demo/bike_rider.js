// =========================================================================
// SEOUL OVERDRIVE — Sculpted Stylized Hero Track Fixie & Articulated Rider
// Faces -Z forward. Smooth rounded aero silhouettes, 3 instant liveries,
// dynamic wind-rippled scarf, sky-mirroring visor & exact pedal/bar IK.
// =========================================================================

export const LIVERIES = [
  { id: 'bt',   name: 'BT GOLD',      frame: '#141720', accent: '#f5b82e', rim: '#f5b82e', jersey: '#1b2030', stripe: '#f5b82e', scarf: '#f5b82e', helmet: '#12151e' },
  { id: 'look', name: 'LOOK MONDRIAN', frame: '#f1f5f9', accent: '#e63946', rim: '#2563eb', jersey: '#0f172a', stripe: '#e63946', scarf: '#e63946', helmet: '#f8fafc' },
  { id: 'mint', name: 'MINT PURSUIT',  frame: '#2dd4bf', accent: '#0f172a', rim: '#5eead4', jersey: '#1e293b', stripe: '#2dd4bf', scarf: '#2dd4bf', helmet: '#0f172a' },
];

export function createHeroBikeAndRider(THREE) {
  const root = new THREE.Group(); // World yaw/pos/ground pivot
  const leanGrp = new THREE.Group(); // Corner lean & wheelie pitch pivot at tire contact
  root.add(leanGrp);

  // Shared materials updated on livery swap
  const matFrame   = new THREE.MeshStandardMaterial({ color: LIVERIES[0].frame, roughness: 0.24, metalness: 0.72 });
  const matAccent  = new THREE.MeshStandardMaterial({ color: LIVERIES[0].accent, roughness: 0.26, metalness: 0.55 });
  const matRimAcc  = new THREE.MeshBasicMaterial({ color: LIVERIES[0].rim, toneMapped: false });
  const matCarbon  = new THREE.MeshStandardMaterial({ color: '#171922', roughness: 0.36, metalness: 0.45 });
  const matTire    = new THREE.MeshStandardMaterial({ color: '#121318', roughness: 0.88, metalness: 0.04 });
  const matMetal   = new THREE.MeshStandardMaterial({ color: '#d8e0ea', roughness: 0.20, metalness: 0.92 });
  const matJersey  = new THREE.MeshStandardMaterial({ color: LIVERIES[0].jersey, roughness: 0.72, metalness: 0.05 });
  const matStripe  = new THREE.MeshStandardMaterial({ color: LIVERIES[0].stripe, roughness: 0.55, metalness: 0.10 });
  const matScarf   = new THREE.MeshStandardMaterial({ color: LIVERIES[0].scarf, roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide });
  const matHelmet  = new THREE.MeshStandardMaterial({ color: LIVERIES[0].helmet, roughness: 0.16, metalness: 0.45 });
  const matVisor   = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.04, metalness: 0.98 });
  const matShorts  = new THREE.MeshStandardMaterial({ color: '#0f121a', roughness: 0.86, metalness: 0.02 });
  const matSkin    = new THREE.MeshStandardMaterial({ color: '#f0c4a3', roughness: 0.66, metalness: 0.02 });
  const matSock    = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.82, metalness: 0.02 });
  const matTailLed = new THREE.MeshBasicMaterial({ color: '#ff2b3a', toneMapped: false });

  function addTube(parent, p1, p2, r1, r2, mat, segs = 10) {
    const a = new THREE.Vector3(...p1), b = new THREE.Vector3(...p2);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, len, segs), mat);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  // ---- 1. SCULPTED AERO TRACK FRAME (Extruded Side Silhouette!) ----
  const bikeGrp = new THREE.Group();
  leanGrp.add(bikeGrp);

  // Main bladed aero carbon tubes (clean track pursuit geometry, faces -Z forward)
  const bb = [0, 0.27, 0.08];
  const stTop = [0, 0.78, 0.22];
  const htTop = [0, 0.77, -0.34];
  const htBot = [0, 0.66, -0.36];
  const rearAx = [0, 0.34, 0.50];
  const frontAx = [0, 0.34, -0.52];

  // Sculpted downtube & top tube with aero blade profile
  addTube(bikeGrp, bb, htBot, 0.032, 0.028, matFrame, 12);
  addTube(bikeGrp, stTop, htTop, 0.024, 0.023, matFrame, 12);
  addTube(bikeGrp, bb, stTop, 0.027, 0.026, matFrame, 12);
  addTube(bikeGrp, htBot, htTop, 0.028, 0.027, matFrame, 12);
  // Subtle accent racing bands on frame
  addTube(bikeGrp, [0, 0.44, -0.09], [0, 0.58, -0.25], 0.034, 0.031, matAccent, 12);
  addTube(bikeGrp, [0, 0.775, 0.08], [0, 0.772, -0.14], 0.0255, 0.025, matAccent, 12);

  // Rear stays hugging rear disc wheel
  [-0.056, 0.056].forEach(sx => {
    addTube(bikeGrp, [sx * 0.65, 0.27, 0.08], [sx, 0.34, 0.50], 0.013, 0.010, matFrame, 8);
    addTube(bikeGrp, [sx * 0.40, 0.70, 0.20], [sx, 0.34, 0.50], 0.012, 0.009, matFrame, 8);
  });

  // Aero seatpost + sleek racing saddle + glowing red LED rear strip
  addTube(bikeGrp, stTop, [0, 0.87, 0.245], 0.019, 0.017, matCarbon, 10);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.028, 0.27), matCarbon);
  saddle.position.set(0, 0.88, 0.23);
  saddle.scale.set(1, 1, 1);
  saddle.castShadow = true;
  bikeGrp.add(saddle);
  const tailLed = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.072, 0.020), matTailLed);
  tailLed.position.set(0, 0.81, 0.268);
  bikeGrp.add(tailLed);
  const tailLight = new THREE.PointLight('#ff2b3a', 1.2, 4.2, 1.8);
  tailLight.position.set(0, 0.76, 0.44);
  bikeGrp.add(tailLight);

  // ---- 2. REAR FULL AERO CARBON DISC WHEEL ----
  const rearWheel = new THREE.Group();
  rearWheel.position.set(...rearAx);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.024, 32), matCarbon);
  disc.rotation.z = Math.PI / 2; disc.castShadow = true;
  const rTire = new THREE.Mesh(new THREE.TorusGeometry(0.328, 0.019, 12, 36), matTire);
  rTire.rotation.y = Math.PI / 2; rTire.castShadow = true;
  const rPinL = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.009, 6, 36), matRimAcc);
  rPinL.rotation.y = Math.PI / 2; rPinL.position.x = -0.013;
  const rPinR = rPinL.clone(); rPinR.position.x = 0.013;
  // Asymmetric arc mark so wheel rotation reads unmistakably at speed!
  const rArc = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.012, 6, 16, Math.PI * 0.55), matAccent);
  rArc.rotation.y = Math.PI / 2; rArc.position.x = 0.014;
  const rArcL = rArc.clone(); rArcL.position.x = -0.014;
  const rHub = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.125, 12), matMetal);
  rHub.rotation.z = Math.PI / 2;
  rearWheel.add(disc, rTire, rPinL, rPinR, rArc, rArcL, rHub);
  bikeGrp.add(rearWheel);

  // ---- 3. FRONT FORK + STEER GROUP (DEEP 3-SPOKE CARBON WHEEL + DROP BARS) ----
  const steerGrp = new THREE.Group();
  steerGrp.position.set(...htTop);
  bikeGrp.add(steerGrp);

  const forkOff = [0, -0.43, -0.18];
  [-0.052, 0.052].forEach(fx => {
    addTube(steerGrp, [fx * 0.55, -0.09, -0.015], [fx, forkOff[1], forkOff[2]], 0.017, 0.012, matFrame, 10);
  });

  // Integrated aero stem + sleek track drop bar
  addTube(steerGrp, [0, 0.00, 0.0], [0, 0.025, -0.095], 0.019, 0.018, matCarbon, 10);
  const barTop = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.39, 10), matCarbon);
  barTop.rotation.z = Math.PI / 2; barTop.position.set(0, 0.025, -0.10); barTop.castShadow = true;
  steerGrp.add(barTop);
  [-0.195, 0.195].forEach(bx => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bx, 0.025, -0.10),
      new THREE.Vector3(bx, 0.020, -0.17),
      new THREE.Vector3(bx, -0.065, -0.19),
      new THREE.Vector3(bx, -0.105, -0.10),
    ]);
    const drop = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.0155, 8, false), matCarbon);
    drop.castShadow = true;
    steerGrp.add(drop);
  });

  // Compact aero LED headlight cone (active in sunset / night)
  const headLed = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.024, 0.024), new THREE.MeshBasicMaterial({ color: '#fff6d6', toneMapped: false }));
  headLed.position.set(0, 0.025, -0.125);
  const headSpot = new THREE.SpotLight('#fff0c9', 0.65, 38, Math.PI / 4.2, 0.65, 1.4);
  headSpot.position.set(0, 0.02, -0.14);
  headSpot.target.position.set(0, -1.6, -12);
  steerGrp.add(headLed, headSpot, headSpot.target);

  // Front deep-section 3-spoke carbon tri-spoke wheel!
  const frontWheel = new THREE.Group();
  frontWheel.position.set(...forkOff);
  const fRim = new THREE.Mesh(new THREE.TorusGeometry(0.300, 0.024, 12, 36), matCarbon);
  fRim.rotation.y = Math.PI / 2; fRim.castShadow = true;
  const fTire = new THREE.Mesh(new THREE.TorusGeometry(0.328, 0.019, 12, 36), matTire);
  fTire.rotation.y = Math.PI / 2; fTire.castShadow = true;
  const fPin = new THREE.Mesh(new THREE.TorusGeometry(0.278, 0.007, 6, 36), matRimAcc);
  fPin.rotation.y = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.28, 0.052), matCarbon);
    sp.position.set(0, Math.cos(a) * 0.145, Math.sin(a) * 0.145);
    sp.rotation.x = -a;
    sp.castShadow = true;
    frontWheel.add(sp);
  }
  const fHub = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.115, 12), matMetal);
  fHub.rotation.z = Math.PI / 2;
  frontWheel.add(fRim, fTire, fPin, fHub);
  steerGrp.add(frontWheel);

  // ---- 4. CRANKSET & CHAINRING ----
  const crankGrp = new THREE.Group();
  crankGrp.position.set(...bb);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.009, 24), matCarbon);
  ring.rotation.z = Math.PI / 2; ring.position.x = 0.054;
  const ringRim = new THREE.Mesh(new THREE.TorusGeometry(0.096, 0.007, 6, 24), matMetal);
  ringRim.rotation.y = Math.PI / 2; ringRim.position.x = 0.056;
  crankGrp.add(ring, ringRim);
  [-1, 1].forEach(side => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.175, 0.026), matMetal);
    arm.position.set(side * 0.072, side * 0.082, 0);
    crankGrp.add(arm);
  });
  bikeGrp.add(crankGrp);

  // ---- 5. SMOOTH STYLIZED AERO CYCLIST (Clean rounded shapes, zero boxiness!) ----
  const rider = new THREE.Group();
  leanGrp.add(rider);

  // Pelvis / shorts seated cleanly on saddle
  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), matShorts);
  hips.scale.set(1.08, 0.88, 1.0);
  hips.position.set(0, 0.94, 0.25);
  hips.castShadow = true;
  rider.add(hips);

  // Leaning aero torso pivot at hips
  const torsoGrp = new THREE.Group();
  torsoGrp.position.set(0, 0.96, 0.24);
  torsoGrp.rotation.x = -0.92; // Aggressive pro-track forward aero tuck!
  rider.add(torsoGrp);

  // Smooth capsule-style cycling jersey torso + glowing racing stripe down spine
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.30, 8, 16), matJersey);
  chest.position.set(0, 0.23, 0);
  chest.scale.set(1.08, 1.0, 0.84);
  chest.castShadow = true;
  const spineStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.34, 4, 8), matStripe);
  spineStripe.position.set(0, 0.23, 0.098);
  spineStripe.scale.set(1, 1, 0.35);
  const shldrBand = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.018, 6, 16), matStripe);
  shldrBand.rotation.x = Math.PI / 2; shldrBand.position.set(0, 0.31, 0);
  shldrBand.scale.set(1.06, 0.84, 1);
  torsoGrp.add(chest, spineStripe, shldrBand);

  // Head + Sculpted Teardrop Aero TT Helmet + Sky-Mirroring Chrome Visor
  const headGrp = new THREE.Group();
  headGrp.position.set(0, 0.50, -0.02);
  headGrp.rotation.x = 0.78; // Head looks cleanly forward down the road!
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 12), matSkin);
  head.position.set(0, 0.02, 0);
  const helmShell = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 14), matHelmet);
  helmShell.scale.set(0.96, 0.92, 1.48);
  helmShell.position.set(0, 0.055, 0.052);
  helmShell.castShadow = true;
  const helmStripe = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.28), matStripe);
  helmStripe.position.set(0, 0.145, 0.048);
  const helmLed = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.018, 0.016), matTailLed);
  helmLed.position.set(0, 0.068, 0.220);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.106, 14, 10, 0, Math.PI * 2, Math.PI * 0.34, Math.PI * 0.25), matVisor);
  visor.position.set(0, 0.045, -0.022);
  visor.scale.set(1.02, 0.95, 1.05);
  headGrp.add(head, helmShell, helmStripe, helmLed, visor);
  torsoGrp.add(headGrp);

  // Flowing Wind-Rippled Aero Scarf / Tail Ribbon! (Attached cleanly horizontally backward along +Z!)
  const scarfSegs = 12;
  const scarfGeo = new THREE.PlaneGeometry(0.115, 0.96, 2, scarfSegs);
  scarfGeo.translate(0, -0.48, 0);
  scarfGeo.rotateX(-Math.PI / 2); // trails strictly backward along +Z
  const scarfBasePos = scarfGeo.attributes.position.array.slice();
  const scarf = new THREE.Mesh(scarfGeo, matScarf);
  scarf.position.set(0, 1.24, -0.02); // Streams cleanly behind neck/helmet clear of back!
  scarf.castShadow = true;
  rider.add(scarf);

  // Articulated Smooth Arms Locked Directly onto Drop Bar Bends
  function makeLimb(rTop, rBot, len, mat) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CapsuleGeometry((rTop + rBot) * 0.5, Math.max(0.02, len - (rTop + rBot)), 6, 10), mat);
    m.position.y = -len * 0.5;
    m.castShadow = true;
    g.add(m);
    return g;
  }

  const armUpperL = makeLimb(0.046, 0.038, 0.30, matJersey);
  const armLowerL = makeLimb(0.036, 0.028, 0.28, matSkin);
  const armUpperR = makeLimb(0.046, 0.038, 0.30, matJersey);
  const armLowerR = makeLimb(0.036, 0.028, 0.28, matSkin);
  armUpperL.position.set(-0.155, 0.36, -0.02);
  armUpperR.position.set( 0.155, 0.36, -0.02);
  armLowerL.position.set(0, -0.28, 0); armUpperL.add(armLowerL);
  armLowerR.position.set(0, -0.28, 0); armUpperR.add(armLowerR);
  torsoGrp.add(armUpperL, armUpperR);
  const gloveL = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), matShorts);
  const gloveR = gloveL.clone();
  gloveL.position.set(0, -0.27, 0); armLowerL.add(gloveL);
  gloveR.position.set(0, -0.27, 0); armLowerR.add(gloveR);

  // Articulated Smooth 2-Bone Cycling Legs Locked onto Crankset Pedals
  const hipL = new THREE.Group(); hipL.position.set(-0.095, 0.90, 0.22);
  const hipR = new THREE.Group(); hipR.position.set( 0.095, 0.90, 0.22);
  const thighL = makeLimb(0.068, 0.050, 0.40, matShorts);
  const shinL  = makeLimb(0.048, 0.034, 0.39, matSkin);
  const sockL  = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.13, 8), matSock); sockL.position.y = -0.32;
  const shoeL  = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.048, 0.175), matStripe); shoeL.position.set(0, -0.39, -0.045); shoeL.castShadow = true;
  shinL.add(sockL, shoeL); shinL.position.y = -0.38; thighL.add(shinL); hipL.add(thighL);

  const thighR = makeLimb(0.068, 0.050, 0.40, matShorts);
  const shinR  = makeLimb(0.048, 0.034, 0.39, matSkin);
  const sockR  = sockL.clone();
  const shoeR  = shoeL.clone();
  shinR.add(sockR, shoeR); shinR.position.y = -0.38; thighR.add(shinR); hipR.add(thighR);
  rider.add(hipL, hipR);

  // Helper: analytical 2-bone IK in parent local plane (sagittal YZ around hip!)
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpD = new THREE.Vector3();
  const yDown = new THREE.Vector3(0, -1, 0);
  function solveLimbIK(upper, lower, parentGrp, targetLocal, L1, L2, bendZ) {
    parentGrp.updateMatrixWorld(true);
    const hipW = upper.getWorldPosition(tmpA);
    const tgtW = targetLocal.clone();
    const diff = tmpD.subVectors(tgtW, hipW);
    const d = Math.max(0.12, Math.min(L1 + L2 - 0.015, diff.length()));
    const cosA = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const angA = Math.acos(cosA);
    // Work in leanGrp local space
    const dirL = diff.clone().transformDirection(new THREE.Matrix4().copy(leanGrp.matrixWorld).invert()).normalize();
    const pitch = Math.atan2(dirL.z, -dirL.y); // angle from straight down (+Z forward/back)
    const uAng = pitch + angA * bendZ;
    const kneeOff = new THREE.Vector3(0, -Math.cos(uAng) * L1, Math.sin(uAng) * L1);
    const targetRel = dirL.clone().multiplyScalar(d);
    const lowerVec = targetRel.sub(kneeOff).normalize();
    const lPitch = Math.atan2(lowerVec.z, -lowerVec.y);
    upper.rotation.set(-uAng, 0, 0);
    lower.rotation.set(-(lPitch - uAng), 0, 0);
  }

  // ---- 6. BOOST AFTERBURNER GLOW PLUME (Tapered Soft Gradient Trailing +Z!) ----
  const fC = document.createElement('canvas'); fC.width = 32; fC.height = 128;
  const fX = fC.getContext('2d');
  const fG = fX.createLinearGradient(0, 128, 0, 0);
  fG.addColorStop(0.0, 'rgba(255,255,220,0.0)');
  fG.addColorStop(0.24, 'rgba(254,240,138,0.82)');
  fG.addColorStop(0.48, 'rgba(251,146,60,0.48)');
  fG.addColorStop(0.78, 'rgba(34,211,238,0.16)');
  fG.addColorStop(1.0, 'rgba(34,211,238,0.0)');
  fX.fillStyle = fG; fX.fillRect(0, 0, 32, 128);
  const fTex = new THREE.CanvasTexture(fC); fTex.colorSpace = THREE.SRGBColorSpace;
  const fGeo = new THREE.ConeGeometry(0.11, 1.85, 16, 1, true);
  fGeo.translate(0, 1.85 / 2, 0);
  fGeo.rotateX(Math.PI / 2); // Base at 0, tip trails cleanly backward toward +Z!
  const boostPlume = new THREE.Mesh(fGeo, new THREE.MeshBasicMaterial({
    map: fTex, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  }));
  boostPlume.position.set(0, 0.34, 0.56);
  boostPlume.visible = false;
  leanGrp.add(boostPlume);

  // Subtle grounded ambient contact shadow right under tires
  const sC = document.createElement('canvas'); sC.width = 64; sC.height = 128;
  const sX = sC.getContext('2d');
  const sG = sX.createRadialGradient(32, 64, 4, 32, 64, 52);
  sG.addColorStop(0, 'rgba(0,0,0,0.58)'); sG.addColorStop(0.55, 'rgba(0,0,0,0.26)'); sG.addColorStop(1, 'rgba(0,0,0,0)');
  sX.fillStyle = sG; sX.fillRect(0, 0, 64, 128);
  const sTex = new THREE.CanvasTexture(sC);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 1.85),
    new THREE.MeshBasicMaterial({ map: sTex, transparent: true, depthWrite: false })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.025, 0);
  root.add(contactShadow);

  function setLivery(idx) {
    const L = LIVERIES[idx % LIVERIES.length];
    matFrame.color.set(L.frame);
    matAccent.color.set(L.accent);
    matRimAcc.color.set(L.rim);
    matJersey.color.set(L.jersey);
    matStripe.color.set(L.stripe);
    matScarf.color.set(L.scarf);
    matHelmet.color.set(L.helmet);
    return L;
  }

  function setMoodLights(headInt) {
    headSpot.intensity = headInt;
  }

  let crankAng = 0;
  function update(dt, t, state) {
    const { speedKmh, steerInput, boosting, skidding, airborne, altAbove } = state;
    const speedMps = speedKmh / 3.6;

    // Spin wheels cleanly according to true wheel circumference (~2.11m)
    const wheelRate = speedMps / 0.335;
    rearWheel.rotation.x -= (skidding ? 0.0 : wheelRate * dt);
    frontWheel.rotation.x -= wheelRate * dt;
    if (!skidding && !airborne) crankAng -= (wheelRate * 0.44) * dt;
    crankGrp.rotation.x = crankAng;

    // Steer front wheel & drop bars naturally
    steerGrp.rotation.y = THREE.MathUtils.clamp(-steerInput * 0.24, -0.28, 0.28);

    // Dynamic aggressive aero tuck during boost / sprint!
    const targetTorsoPitch = boosting ? -1.16 : (skidding ? -0.68 : -0.92 - Math.min(0.14, speedKmh / 650));
    torsoGrp.rotation.x = THREE.MathUtils.lerp(torsoGrp.rotation.x, targetTorsoPitch, Math.min(1, dt * 8));
    headGrp.rotation.x = THREE.MathUtils.lerp(headGrp.rotation.x, -targetTorsoPitch - 0.14, Math.min(1, dt * 8));

    // Subtle body sway out of the saddle at speed
    torsoGrp.rotation.z = Math.sin(crankAng) * (skidding || airborne ? 0 : 0.045) - steerInput * 0.09;

    // Animate wind-rippled scarf streaming smoothly horizontally behind rider along +Z!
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

    // Simple smooth IK posing for arms -> drop bar grips & legs -> spinning pedals!
    leanGrp.updateMatrixWorld(true);
    const barPtL = new THREE.Vector3(-0.195, -0.055, -0.175);
    const barPtR = new THREE.Vector3( 0.195, -0.055, -0.175);
    steerGrp.localToWorld(barPtL);
    steerGrp.localToWorld(barPtR);

    // Arms point naturally from shoulders to drop bar grips (in torsoGrp local space!)
    [
      [armUpperL, armLowerL, barPtL],
      [armUpperR, armLowerR, barPtR],
    ].forEach(([up, lo, gripW]) => {
      const shW = up.getWorldPosition(tmpA);
      const tgtL = torsoGrp.worldToLocal(gripW.clone());
      const shL = torsoGrp.worldToLocal(shW.clone());
      const diff = tgtL.sub(shL);
      const pitch = Math.atan2(-diff.z, -diff.y);
      const roll = Math.atan2(diff.x, Math.hypot(diff.y, diff.z));
      up.rotation.set(pitch - 0.35, 0, roll);
      lo.rotation.set(0.68, 0, 0);
    });

    // Smooth pedal circle IK (forward-knee bend!)
    const pedR = 0.165;
    const pedL = new THREE.Vector3(-0.105, bb[1] - Math.cos(crankAng) * pedR + 0.04, bb[2] - Math.sin(crankAng) * pedR);
    const pedR_pt = new THREE.Vector3(0.105, bb[1] + Math.cos(crankAng) * pedR + 0.04, bb[2] + Math.sin(crankAng) * pedR);
    leanGrp.localToWorld(pedL);
    leanGrp.localToWorld(pedR_pt);
    solveLimbIK(thighL, shinL, leanGrp, pedL, 0.39, 0.39, -1);
    solveLimbIK(thighR, shinR, leanGrp, pedR_pt, 0.39, 0.39, -1);

    // Boost plume flicker
    boostPlume.visible = boosting;
    if (boosting) {
      boostPlume.scale.set(0.9 + Math.sin(t * 42) * 0.18, 0.9 + Math.cos(t * 38) * 0.18, 0.88 + Math.sin(t * 50) * 0.34);
    }

    // Contact shadow softens & shrinks cleanly on big air jumps
    contactShadow.scale.setScalar(Math.max(0.45, 1.0 - altAbove * 0.18));
    contactShadow.material.opacity = Math.max(0.15, 0.55 - altAbove * 0.16);
  }

  return { root, leanGrp, update, setLivery, setMoodLights };
}
