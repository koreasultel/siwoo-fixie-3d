// =========================================================================
// SIWOO FIXIE 3D — Authentic Streetwear Hoodie Rider Controller (2-Bone IK)
// Asset: assets/models/rider_hoodie.glb (Quaternius CC0 Public Domain)
// Drives real skeleton bones with exact world-space 2-bone analytic IK:
//   - Pelvis locked to active saddle (or dancing-sprint standing sway!)
//   - Hands locked 1:1 to active handlebar grips (rotates with steering!)
//   - Feet & knees locked 1:1 to crankset pedal rotation (freezes on skid!)
//   - Natural aero torso lean & head-up look-ahead across all 4 bars & 7 frames
// =========================================================================

const BAR_GRIPS = {
  // Precision-measured bar tube grip centers (dead-center inside the curled fist!)
  riser:    { x: 0.056, y: 0.038, z: 0.215, lean: 1.32 },
  drop:     { x: 0.018, y: 0.005, z: 0.132, lean: 1.44 },
  bullhorn: { x: 0.165, y: 0.024, z: 0.186, lean: 1.48 },
  tt:       { x: 0.235, y: 0.148, z: 0.095, lean: 1.54 },
};

export function createRiderController(THREE, gltfScene, opts = {}) {
  const root = new THREE.Group();
  root.name = 'SiwooRiderRoot';

  const model = gltfScene;
  model.updateMatrixWorld(true);

  // Scale cleanly to realistic 1.72m rider for full-size 700c track/fixie frame
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const sc = 1.72 / Math.max(0.01, rawSize.y);
  model.scale.setScalar(sc);
  // Quaternius glTF faces +Z; rotate +PI/2 so character faces bikeRoot forward (+X)
  model.rotation.y = Math.PI / 2;
  root.add(model);
  root.updateMatrixWorld(true);

  // Clean streetwear material styling (charcoal hoodie, dark slate shorts, matte skin, subtle shadows)
  model.traverse(n => {
    if (!n.isMesh) return;
    n.castShadow = true;
    n.receiveShadow = false;
    n.frustumCulled = false; // SkinnedMesh bounding box lags behind IK pose!
    const mats = Array.isArray(n.material) ? n.material : [n.material];
    mats.forEach(m => {
      if (!m) return;
      const nm = (m.name || '').toLowerCase();
      if (nm === 'purple') {
        m.color.set('#1e2636'); // Stylish charcoal-navy streetwear hoodie matching all 22 bikes
        m.roughness = 0.82;
        m.metalness = 0.04;
      } else if (nm === 'lightblue') {
        m.color.set('#11151d'); // Matte black tech-shorts
        m.roughness = 0.86;
      } else if (nm === 'skin') {
        m.roughness = 0.72;
        m.metalness = 0.02;
      } else if (nm === 'white') {
        m.color.set('#d8dee8'); // Crisp street sneakers & socks
        m.roughness = 0.68;
      } else if (nm === 'hair') {
        m.color.set('#1b1614'); // Dark natural Korean hair
        m.roughness = 0.76;
      }
    });
  });

  // Collect bones by exact name AND dot-stripped Three.js sanitized name
  const bones = {};
  model.traverse(n => {
    if (n.name) bones[n.name] = n;
  });
  const B = k => bones[k] || bones[k.replace(/\./g, '')];

  const required = ['Root', 'Body', 'Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'Head_end',
    'UpperArm.L', 'LowerArm.L', 'Wrist.L', 'UpperArm.R', 'LowerArm.R', 'Wrist.R',
    'UpperLeg.L', 'LowerLeg.L', 'LowerLeg.L_end', 'UpperLeg.R', 'LowerLeg.R', 'LowerLeg.R_end',
    'Foot.L', 'Foot.R'];
  const missing = required.filter(k => !B(k));
  if (missing.length) console.warn('RIDER_MISSING_BONES:', missing, 'AVAILABLE:', Object.keys(bones).slice(0, 40));

  // Save exact rest local quaternions & positions
  const restQuat = {};
  const restPos = {};
  Object.keys(bones).forEach(k => {
    if (bones[k].isBone || required.some(r => r === k || r.replace(/\./g, '') === k) || /^(Index|Middle|Ring|Pinky|Thumb)[1-4]/.test(k)) {
      restQuat[k] = bones[k].quaternion.clone();
      restPos[k] = bones[k].position.clone();
    }
  });

  // Mount a sleek matte-black aero road cycling helmet + subtle glowing rear red LED strip on Head bone!
  const helmetGroup = new THREE.Group();
  if (B('Head') && B('Head_end')) {
    root.updateMatrixWorld(true);
    const pH = new THREE.Vector3(); const pE = new THREE.Vector3();
    B('Head').getWorldPosition(pH); B('Head_end').getWorldPosition(pE);
    const headLen = Math.max(0.14, pH.distanceTo(pE));
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(headLen * 0.62, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.60),
      new THREE.MeshStandardMaterial({ color: '#141821', roughness: 0.28, metalness: 0.28 })
    );
    shell.scale.set(1.06, 1.04, 1.24);
    const hLed = new THREE.Mesh(
      new THREE.BoxGeometry(headLen * 0.28, headLen * 0.075, headLen * 0.045),
      new THREE.MeshBasicMaterial({ color: '#ff1e1e', toneMapped: false })
    );
    hLed.position.set(0, headLen * 0.08, -headLen * 0.74);
    helmetGroup.add(shell, hLed);
    const invHeadScale = 1 / Math.max(0.001, B('Head').getWorldScale(new THREE.Vector3()).y);
    helmetGroup.scale.setScalar(invHeadScale);
    helmetGroup.position.set(0, B('Head_end').position.y * 0.56, 0.004 * invHeadScale);
    helmetGroup.visible = true;
    B('Head').add(helmetGroup);
  }

  // Measure limb segment lengths in bikeRoot world space (assuming root is at origin, scale 1)
  function segLen(bA, bB) {
    if (!bA || !bB) return 0.28;
    const pA = new THREE.Vector3(), pB = new THREE.Vector3();
    bA.getWorldPosition(pA); bB.getWorldPosition(pB);
    return Math.max(0.05, pA.distanceTo(pB));
  }
  root.updateMatrixWorld(true);
  const L_UA_L = segLen(B('UpperArm.L'), B('LowerArm.L'));
  const L_FA_L = segLen(B('LowerArm.L'), B('Wrist.L'));
  const L_UA_R = segLen(B('UpperArm.R'), B('LowerArm.R'));
  const L_FA_R = segLen(B('LowerArm.R'), B('Wrist.R'));
  const L_UL_L = segLen(B('UpperLeg.L'), B('LowerLeg.L'));
  const L_LL_L = segLen(B('LowerLeg.L'), B('LowerLeg.L_end'));
  const L_UL_R = segLen(B('UpperLeg.R'), B('LowerLeg.R'));
  const L_LL_R = segLen(B('LowerLeg.R'), B('LowerLeg.R_end'));

  // Measure vertical offset from Hips bone origin down to seat/bottom so rider sits ON saddle
  const tmpV1 = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpV3 = new THREE.Vector3();
  const tmpDir = new THREE.Vector3(), tmpCur = new THREE.Vector3(), tmpDes = new THREE.Vector3();
  const tmpPole = new THREE.Vector3(), tmpBend = new THREE.Vector3(), tmpMid = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion(), tmpQ2 = new THREE.Quaternion(), tmpQParent = new THREE.Quaternion();
  const bikeXAxis = new THREE.Vector3(1, 0, 0);
  const bikeZAxis = new THREE.Vector3(0, 0, 1);
  const bikeYAxis = new THREE.Vector3(0, 1, 0);
  const invRootQuat = new THREE.Quaternion();

  // Apply world-axis delta rotation in bikeRoot local space onto a bone (ignores Blender rest twists!)
  function rotateBoneBikeAxis(bone, axisInRoot, angleRad) {
    if (!bone || !angleRad) return;
    // Transform axis from bikeRoot local space to world space
    const rootWorldQ = root.getWorldQuaternion(tmpQ2);
    const axisW = axisInRoot.clone().applyQuaternion(rootWorldQ).normalize();
    const qDelta = tmpQ.setFromAxisAngle(axisW, angleRad);
    const curWorldQ = bone.getWorldQuaternion(new THREE.Quaternion());
    const newWorldQ = qDelta.clone().multiply(curWorldQ);
    const parentWorldQ = bone.parent ? bone.parent.getWorldQuaternion(tmpQParent) : new THREE.Quaternion();
    bone.quaternion.copy(parentWorldQ.invert().multiply(newWorldQ));
    bone.updateMatrixWorld(true);
  }

  // Exact world-space single-bone aim toward target point
  function aimBoneTo(bone, childBone, targetW) {
    bone.getWorldPosition(tmpV1);
    childBone.getWorldPosition(tmpV2);
    tmpCur.subVectors(tmpV2, tmpV1).normalize();
    tmpDes.subVectors(targetW, tmpV1).normalize();
    if (tmpCur.lengthSq() < 1e-6 || tmpDes.lengthSq() < 1e-6) return;
    const qDelta = tmpQ.setFromUnitVectors(tmpCur, tmpDes);
    const curWQ = bone.getWorldQuaternion(tmpQ2);
    const newWQ = qDelta.clone().multiply(curWQ);
    const parentWQ = bone.parent ? bone.parent.getWorldQuaternion(tmpQParent) : new THREE.Quaternion();
    bone.quaternion.copy(parentWQ.invert().multiply(newWQ));
    bone.updateMatrixWorld(true);
  }

  // Exact analytic 2-bone IK in world space (poleDirW controls knee/elbow bend side!)
  function solve2BoneIK(upper, lower, tip, targetW, L1, L2, poleDirW) {
    upper.getWorldPosition(tmpV1);
    tmpDir.subVectors(targetW, tmpV1);
    const rawDist = tmpDir.length();
    const maxR = Math.max(0.05, (L1 + L2) * 0.992);
    const minR = Math.abs(L1 - L2) + 0.04;
    const d = Math.max(minR, Math.min(maxR, rawDist));
    tmpDir.divideScalar(Math.max(1e-5, rawDist));

    const cosA = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
    const along = L1 * cosA;
    const perp = Math.sqrt(Math.max(0, L1 * L1 - along * along));

    tmpPole.copy(poleDirW).normalize();
    tmpBend.copy(tmpPole).addScaledVector(tmpDir, -tmpPole.dot(tmpDir));
    if (tmpBend.lengthSq() < 1e-5) tmpBend.set(0, 1, 0);
    tmpBend.normalize();

    tmpMid.copy(tmpV1).addScaledVector(tmpDir, along).addScaledVector(tmpBend, perp);
    aimBoneTo(upper, lower, tmpMid);
    aimBoneTo(lower, tip, targetW);
  }

  function toWorld(lx, ly, lz) {
    return new THREE.Vector3(lx, ly, lz).applyMatrix4(root.matrixWorld);
  }

  function dirToWorld(dx, dy, dz) {
    return new THREE.Vector3(dx, dy, dz).applyQuaternion(root.getWorldQuaternion(tmpQ2)).normalize();
  }

  // Place rider smoothly every frame inside bikeRoot local space
  function update({
    saddlePos = [-0.27, 0.946, 0],
    barPos = [0.312, 0.848, 0],
    barType = 'riser',
    steerAng = 0,
    crankAngle = 0,
    crankOrigin = [-0.085, 0.285, 0],
    sprinting = false,
    skidding = false,
    skidMode = 'none',
    bikeYawSlip = 0,
    speedNorm = 0,
    wheelieAmt = 0,
    barspinAmt = 0,
  }) {
    if (!root.visible || !B('Hips') || !B('Body')) return;

    // 1. Reset rest quaternions & Body position before posing (ZERO drift!)
    for (const k of Object.keys(restQuat)) {
      const b = bones[k];
      if (b && restQuat[k]) b.quaternion.copy(restQuat[k]);
      if (b && restPos[k]) b.position.copy(restPos[k]);
    }
    root.updateMatrixWorld(true);

    const grip = BAR_GRIPS[barType] || BAR_GRIPS.riser;

    // 2. Dynamic Hip Target (seated squarely ON saddle, OR standing sprint sway, OR shifted back on skid!)
    const sway = (sprinting && !skidding) ? Math.sin(crankAngle) : 0;
    let hipLX = saddlePos[0] + 0.055;
    let hipLY = saddlePos[1] + 0.006;
    let hipLZ = 0;

    if (skidding) {
      hipLX -= 0.055;
      hipLY -= 0.010;
      hipLZ += (skidMode === 'left' ? -0.06 : (skidMode === 'right' ? 0.06 : -bikeYawSlip * 0.14));
    } else if (wheelieAmt > 0.05) {
      hipLX -= 0.045 * wheelieAmt;
      hipLY += 0.015 * wheelieAmt;
    } else if (sprinting) {
      hipLX += 0.12;
      hipLY += 0.12 + Math.abs(Math.sin(crankAngle)) * 0.015;
      hipLZ += sway * 0.045;
    }

    // Shift Body in its parent local space so Hips world position lands exactly on desired saddle spot!
    const bBody = B('Body'), bHips = B('Hips');
    const desiredHipW = toWorld(hipLX, hipLY, hipLZ);
    const curHipW = bHips.getWorldPosition(tmpV3);
    const deltaW = desiredHipW.sub(curHipW);
    if (bBody.parent) {
      const pInv = bBody.parent.getWorldQuaternion(tmpQParent).invert();
      const pScale = bBody.parent.getWorldScale(tmpV2);
      deltaW.applyQuaternion(pInv);
      bBody.position.x += deltaW.x / Math.max(1e-5, pScale.x);
      bBody.position.y += deltaW.y / Math.max(1e-5, pScale.y);
      bBody.position.z += deltaW.z / Math.max(1e-5, pScale.z);
    }
    root.updateMatrixWorld(true);

    // 3. Athletic track/fixie spine lean (pulls back naturally during Wheelie!)
    const lean = Math.max(0.45, grip.lean + (sprinting ? 0.10 : 0) + (skidding ? -0.14 : 0) - wheelieAmt * 0.44 - barspinAmt * 0.24 + speedNorm * 0.04);
    rotateBoneBikeAxis(B('Hips'),    bikeZAxis, -lean * 0.20);
    rotateBoneBikeAxis(B('Abdomen'), bikeZAxis, -lean * 0.28);
    rotateBoneBikeAxis(B('Torso'),   bikeZAxis, -lean * 0.30);
    rotateBoneBikeAxis(B('Chest'),   bikeZAxis, -lean * 0.22);
    if (sprinting && !skidding) {
      rotateBoneBikeAxis(B('Torso'), bikeXAxis, -sway * 0.09);
    } else if (skidding) {
      rotateBoneBikeAxis(B('Torso'), bikeXAxis, bikeYawSlip * 0.22);
    }
    rotateBoneBikeAxis(B('Neck'), bikeZAxis, lean * 0.44);
    rotateBoneBikeAxis(B('Head'), bikeZAxis, lean * 0.40);
    rotateBoneBikeAxis(B('Head'), bikeYAxis, steerAng * 0.45);
    root.updateMatrixWorld(true);

    // Offset Wrist back -0.036m & up +0.022m so curled fist pocket lands DEAD CENTER around the handlebar tube!
    const cs = Math.cos(steerAng), sn = Math.sin(steerAng);
    const barOffX = grip.x - 0.036 - barspinAmt * 0.08;
    const barOffY = grip.y + 0.022 + barspinAmt * 0.11;
    const lxL = barPos[0] + barOffX * cs + (-(grip.z + barspinAmt * 0.04)) * sn;
    const lzL = barPos[2] - barOffX * sn + (-(grip.z + barspinAmt * 0.04)) * cs;
    const lxR = barPos[0] + barOffX * cs + ( (grip.z + barspinAmt * 0.04)) * sn;
    const lzR = barPos[2] - barOffX * sn + ( (grip.z + barspinAmt * 0.04)) * cs;
    const handTargetLW = toWorld(lxL, barPos[1] + barOffY, lzL);
    const handTargetRW = toWorld(lxR, barPos[1] + barOffY, lzR);

    const elbowPoleLW = dirToWorld(-0.65, -0.55, -0.55);
    const elbowPoleRW = dirToWorld(-0.65, -0.55,  0.55);
    if (B('UpperArm.L') && B('LowerArm.L') && B('Wrist.L')) {
      solve2BoneIK(B('UpperArm.L'), B('LowerArm.L'), B('Wrist.L'), handTargetLW, L_UA_L, L_FA_L, elbowPoleLW);
    }
    if (B('UpperArm.R') && B('LowerArm.R') && B('Wrist.R')) {
      solve2BoneIK(B('UpperArm.R'), B('LowerArm.R'), B('Wrist.R'), handTargetRW, L_UA_R, L_FA_R, elbowPoleRW);
    }

    // Align palms horizontally over the handlebar & curl ALL fingers + thumbs tightly around the bar tube!
    const gripOpen = 1 - barspinAmt * 0.72;
    ['L', 'R'].forEach(side => {
      const wBone = B(`Wrist.${side}`);
      const mTip = B(`Middle1.${side}`);
      if (wBone && mTip) {
        // Palm reaches flat across top of grip before fingers hook tight underneath!
        const palmDir = dirToWorld(0.97 * cs, -0.16, -0.97 * sn);
        aimBoneTo(wBone, mTip, wBone.getWorldPosition(new THREE.Vector3()).addScaledVector(palmDir, 0.08));
      }
      const steerAxis = new THREE.Vector3(sn, 0, cs).normalize();
      // Hook fingers over top (c1) then snug underneath (c2, c3) right around 25-31mm bar diameter!
      const c1 = -0.42 * gripOpen, c2 = -1.38 * gripOpen, c3 = -1.32 * gripOpen;
      ['Index', 'Middle', 'Ring', 'Pinky'].forEach(fn => {
        const b1 = B(`${fn}1.${side}`), b2 = B(`${fn}2.${side}`), b3 = B(`${fn}3.${side}`);
        if (b1) rotateBoneBikeAxis(b1, steerAxis, c1);
        if (b2) rotateBoneBikeAxis(b2, steerAxis, c2);
        if (b3) rotateBoneBikeAxis(b3, steerAxis, c3);
      });
      const th1 = B(`Thumb1.${side}`), th2 = B(`Thumb2.${side}`);
      if (th1) rotateBoneBikeAxis(th1, steerAxis, -0.22 * gripOpen);
      if (th2) rotateBoneBikeAxis(th2, steerAxis, -0.45 * gripOpen);
    });

    // 5. Compute Exact World Pedal Targets (1:1 locked to fixie crankset rotation!)
    const pedalR = 0.165;
    const pedalZ = 0.125;
    const prX = crankOrigin[0] + Math.cos(crankAngle) * pedalR;
    const prY = crankOrigin[1] + Math.sin(crankAngle) * pedalR;
    const plX = crankOrigin[0] - Math.cos(crankAngle) * pedalR;
    const plY = crankOrigin[1] - Math.sin(crankAngle) * pedalR;

    const footTargetLW = toWorld(plX, plY + 0.075, -pedalZ);
    const footTargetRW = toWorld(prX, prY + 0.075,  pedalZ);

    const kneePoleLW = dirToWorld(0.95, 0.35, -0.14);
    const kneePoleRW = dirToWorld(0.95, 0.35,  0.14);
    if (B('UpperLeg.L') && B('LowerLeg.L') && B('LowerLeg.L_end')) {
      solve2BoneIK(B('UpperLeg.L'), B('LowerLeg.L'), B('LowerLeg.L_end'), footTargetLW, L_UL_L, L_LL_L, kneePoleLW);
    }
    if (B('UpperLeg.R') && B('LowerLeg.R') && B('LowerLeg.R_end')) {
      solve2BoneIK(B('UpperLeg.R'), B('LowerLeg.R'), B('LowerLeg.R_end'), footTargetRW, L_UL_R, L_LL_R, kneePoleRW);
    }

    // Move Foot.L / Foot.R to exact pedal spindle FIRST, THEN aim toes strictly forward (+X)!
    [
      [B('Foot.L'), B('Foot.L_end'), toWorld(plX, plY + 0.028, -pedalZ)],
      [B('Foot.R'), B('Foot.R_end'), toWorld(prX, prY + 0.028,  pedalZ)],
    ].forEach(([fb, fbEnd, tW]) => {
      if (!fb || !fb.parent) return;
      const pInv = fb.parent.getWorldQuaternion(tmpQParent).invert();
      const curW = fb.getWorldPosition(tmpV3);
      const dW = tW.clone().sub(curW);
      const pScale = fb.parent.getWorldScale(tmpV2);
      dW.applyQuaternion(pInv);
      fb.position.x += dW.x / Math.max(1e-5, pScale.x);
      fb.position.y += dW.y / Math.max(1e-5, pScale.y);
      fb.position.z += dW.z / Math.max(1e-5, pScale.z);
      fb.updateMatrixWorld(true);
      if (fbEnd) {
        aimBoneTo(fb, fbEnd, tW.clone().add(dirToWorld(0.28, -0.02, 0)));
      }
    });
  }

  return {
    root,
    helmetGroup,
    update,
  };
}
