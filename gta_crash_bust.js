// GTA-style Crash Ejection -> Tipped Bike -> Walk Back & Remount
// + Sculpted Korean Police Officer Dismount & Handcuff BUSTED Cutscene (Three.js ES module)

export function createCrashAndBustController(THREE, rideWorld, deps) {
  const { onRemountSfx, onCuffSfx, onBustedFine, onToast } = deps || {};

  let state = 'riding'; // 'riding' | 'ejected' | 'onfoot' | 'busted'
  let officerTemplate = null;
  let officerObj = null;
  let officerBaseY = 0;
  let officerPivots = null;
  let officerStart = new THREE.Vector3();
  let officerTarget = new THREE.Vector3();
  let cuffSfxPlayed = false;

  // Detached rider mesh during ejected / onfoot / busted
  let riderObj = null;
  let riderOrigParent = null;
  let riderPos = new THREE.Vector3();
  let riderVel = new THREE.Vector3();
  let riderSpinX = 0;
  let riderYaw = 0;
  let stateTimer = 0;
  let walkPhase = 0;

  let fallenBikePos = new THREE.Vector3();
  let fallenBikeHeading = 0;
  let canRemount = false;
  let fineAmount = 150;
  let statusText = '';
  let postImmuneTimer = 0;

  // Glowing neon-mint ring beneath tipped bike
  const ringGeo = new THREE.RingGeometry(1.05, 1.45, 36);
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#2dffc6', side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false,
  });
  const remountRing = new THREE.Mesh(ringGeo, ringMat);
  remountRing.rotation.x = -Math.PI / 2;
  remountRing.visible = false;
  rideWorld.add(remountRing);

  function setOfficerTemplate(gltfScene) {
    if (!gltfScene) return;
    officerTemplate = gltfScene;
  }

  function buildOfficerInstance(startX, startZ, targetX, targetZ) {
    removeOfficer();
    if (!officerTemplate) return;
    officerObj = officerTemplate.clone(true);
    officerObj.traverse(n => {
      if (n.isMesh) { n.castShadow = true; n.receiveShadow = false; }
    });
    // Measure exact lowest boot vertex so boots rest squarely at y = 0.00!
    officerObj.position.set(0, 0, 0);
    officerObj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(officerObj);
    officerBaseY = Number.isFinite(box.min.y) ? -box.min.y : 0.9;

    // Cache articulated pivots exported from Blender 5.3
    let hips = null, legL = null, legR = null, armL = null, armR = null;
    officerObj.traverse(n => {
      if (n.name === 'OfficerHips') hips = n;
      else if (n.name === 'LegPivotL') legL = n;
      else if (n.name === 'LegPivotR') legR = n;
      else if (n.name === 'ArmPivotL') armL = n;
      else if (n.name === 'ArmPivotR') armR = n;
    });
    officerPivots = {
      hips, hipsY0: hips ? hips.position.y : 0,
      legL, legL0: legL ? legL.rotation.z : 0,
      legR, legR0: legR ? legR.rotation.z : 0,
      armL, armL0: armL ? armL.rotation.z : 0,
      armR, armR0: armR ? armR.rotation.z : 0,
    };

    const dx = targetX - startX, dz = targetZ - startZ;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    const nx = dx / len, nz = dz / len;
    officerStart.set(startX + nx * 1.9, officerBaseY, startZ + nz * 1.9);
    officerTarget.set(targetX - nx * 0.88, officerBaseY, targetZ - nz * 0.88);
    officerObj.position.copy(officerStart);
    // In Three.js glTF export from Blender +X front -> +X stays forward!
    officerObj.rotation.set(0, Math.atan2(-(targetZ - officerStart.z), targetX - officerStart.x), 0);
    rideWorld.add(officerObj);
  }

  function removeOfficer() {
    if (officerObj) {
      rideWorld.remove(officerObj);
      officerObj = null;
      officerPivots = null;
    }
  }

  function detachRiderToWorld(riderRoot, worldPos, heading) {
    if (!riderRoot) return;
    riderObj = riderRoot;
    riderOrigParent = riderRoot.parent;
    riderRoot.getWorldPosition(riderPos);
    rideWorld.attach(riderRoot);
    riderPos.copy(riderRoot.position);
    riderYaw = heading;
    riderRoot.visible = true;
  }

  function reattachRider(bikeRoot) {
    if (riderObj && (riderOrigParent || bikeRoot)) {
      const targetParent = riderOrigParent || bikeRoot;
      targetParent.add(riderObj);
      riderObj.position.set(0, 0, 0);
      riderObj.rotation.set(0, 0, 0);
    }
    riderObj = null;
    riderOrigParent = null;
  }

  function triggerEjection(bikeRoot, riderRoot, bikeState, nx, nz) {
    if (state !== 'riding' || postImmuneTimer > 0) return false;
    state = 'ejected';
    stateTimer = 0;
    canRemount = false;
    fallenBikePos.set(bikeState.bikeX, bikeState.groundY || 0, bikeState.bikeZ);
    fallenBikeHeading = bikeState.bikeHeading;

    // Tip the bike dramatically onto its side & show neon mint remount ring
    bikeRoot.rotation.set(Math.PI * 0.43, fallenBikeHeading, 0);
    bikeRoot.position.set(fallenBikePos.x, fallenBikePos.y + 0.16, fallenBikePos.z);
    remountRing.position.set(fallenBikePos.x, fallenBikePos.y + 0.03, fallenBikePos.z);
    remountRing.visible = true;

    detachRiderToWorld(riderRoot, fallenBikePos, fallenBikeHeading);
    const spdMs = Math.max(3.6, Math.min(7.5, (bikeState.rideSpeed || 28) / 3.6 * 0.42));
    const cH = Math.cos(fallenBikeHeading), sH = Math.sin(fallenBikeHeading);
    riderVel.set(cH * spdMs + nx * 2.2, 5.2, -sH * spdMs + nz * 2.2);
    riderSpinX = 6.2;
    statusText = '💥 충돌! 자전거에서 튕겨 나감!';
    if (onToast) onToast('💥 충돌! 자전거에서 튕겨 나갔어요!');
    return true;
  }

  function triggerBusted(bikeRoot, riderRoot, bikeState, policeX, policeZ) {
    if (state === 'busted' || postImmuneTimer > 0) return false;
    state = 'busted';
    stateTimer = 0;
    cuffSfxPlayed = false;
    canRemount = false;
    remountRing.visible = false;

    const fx = riderObj ? riderPos.x : bikeState.bikeX;
    const fz = riderObj ? riderPos.z : bikeState.bikeZ;
    if (!riderObj && riderRoot) {
      riderRoot.visible = true;
    }
    buildOfficerInstance(policeX, policeZ, fx, fz);

    if (onBustedFine) onBustedFine(fineAmount);
    statusText = `양천경찰 체포! 수갑 채우는 중...`;
    return true;
  }

  function remount(bikeRoot, bikeState) {
    if (!bikeRoot) return;
    remountRing.visible = false;
    removeOfficer();
    reattachRider(bikeRoot);
    bikeRoot.rotation.set(0, fallenBikeHeading, 0);
    if (bikeState) {
      bikeState.bikeX = fallenBikePos.x;
      bikeState.bikeZ = fallenBikePos.z;
      bikeState.bikeHeading = fallenBikeHeading;
      bikeState.rideSpeed = 0;
      bikeState.bikeYawSlip = 0;
    }
    state = 'riding';
    canRemount = false;
    statusText = '';
    postImmuneTimer = 1.6;
    if (onRemountSfx) onRemountSfx();
  }

  function forceReset(bikeRoot, immuneSec = 0) {
    remountRing.visible = false;
    removeOfficer();
    reattachRider(bikeRoot);
    if (bikeRoot) bikeRoot.rotation.set(0, bikeRoot.rotation.y, 0);
    state = 'riding';
    canRemount = false;
    statusText = '';
    postImmuneTimer = immuneSec;
  }

  function step(dt, t, bikeRoot, riderRoot, bikeState, input, camera) {
    if (postImmuneTimer > 0) postImmuneTimer = Math.max(0, postImmuneTimer - dt);
    if (state === 'riding') return { active: false };

    stateTimer += dt;
    if (remountRing.visible) {
      const p = 1.0 + Math.sin(t * 5.0) * 0.08;
      remountRing.scale.set(p, p, 1);
    }

    if (state === 'ejected') {
      riderVel.y -= 17.5 * dt;
      riderPos.addScaledVector(riderVel, dt);
      const gy = bikeState.groundY || 0;
      if (riderPos.y <= gy) {
        riderPos.y = gy;
        riderVel.y = -riderVel.y * 0.24;
        riderVel.x *= 0.62;
        riderVel.z *= 0.62;
        riderSpinX *= 0.45;
        if (stateTimer > 0.85 && riderVel.length() < 1.1) {
          state = 'onfoot';
          riderPos.y = gy;
          if (riderObj) riderObj.rotation.set(0, riderYaw, 0);
          statusText = '자전거로 걸어가 다시 타기!';
        }
      }
      if (riderObj) {
        riderObj.position.copy(riderPos);
        riderObj.rotation.set(riderSpinX * Math.min(stateTimer, 1.0), riderYaw, 0);
      }
      // Keep camera smoothly watching tumbling rider
      const camGoal = new THREE.Vector3(riderPos.x - Math.cos(fallenBikeHeading) * 4.8, riderPos.y + 2.3, riderPos.z + Math.sin(fallenBikeHeading) * 4.8);
      camera.position.lerp(camGoal, 1 - Math.exp(-6.5 * dt));
      camera.lookAt(riderPos.x, riderPos.y + 0.75, riderPos.z);
      return { active: true, state, statusText, canRemount: false, riderX: riderPos.x, riderZ: riderPos.z };
    }

    if (state === 'onfoot') {
      // Camera-relative walk using existing virtual joystick / WASD keys!
      const ix = input?.x || 0, iy = input?.y || 0;
      const mag = Math.min(1, Math.hypot(ix, iy));
      if (mag > 0.08) {
        const fwd = new THREE.Vector3();
        camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
        const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
        const move = new THREE.Vector3().addScaledVector(fwd, iy).addScaledVector(right, ix);
        if (move.lengthSq() > 0.001) {
          move.normalize();
          riderPos.addScaledVector(move, 5.4 * mag * dt);
          riderPos.x = Math.max(-148, Math.min(148, riderPos.x));
          riderPos.z = Math.max(-148, Math.min(148, riderPos.z));
          riderYaw = Math.atan2(-move.z, move.x);
          walkPhase += dt * 10.0 * mag;
        }
      }
      if (riderObj) {
        const bob = mag > 0.08 ? Math.abs(Math.sin(walkPhase)) * 0.06 : 0;
        const sway = mag > 0.08 ? Math.sin(walkPhase) * 0.08 : 0;
        riderObj.position.set(riderPos.x, (bikeState.groundY || 0) + bob, riderPos.z);
        riderObj.rotation.set(sway, riderYaw, 0);
      }

      const dBike = Math.hypot(riderPos.x - fallenBikePos.x, riderPos.z - fallenBikePos.z);
      canRemount = dBike < 4.0;
      statusText = canRemount ? '🚲 [자전거 다시 타기] 터치 / E' : `자전거까지 ${Math.round(dBike)}m · 걸어서 복귀!`;

      const camGoal = new THREE.Vector3(riderPos.x - Math.cos(riderYaw) * 4.5, riderPos.y + 2.25, riderPos.z + Math.sin(riderYaw) * 4.5);
      camera.position.lerp(camGoal, 1 - Math.exp(-5.5 * dt));
      camera.lookAt(riderPos.x, riderPos.y + 0.95, riderPos.z);
      return { active: true, state, statusText, canRemount, riderX: riderPos.x, riderZ: riderPos.z };
    }

    if (state === 'busted') {
      const walk01 = Math.min(1, stateTimer / 1.45);
      const cuff01 = Math.max(0, Math.min(1, (stateTimer - 0.9) / 0.55));
      if (officerObj) {
        officerObj.position.lerpVectors(officerStart, officerTarget, walk01);
        if (officerPivots) {
          const walking = walk01 < 0.96;
          const s = Math.sin(stateTimer * 9.5) * (walking ? 1 : 0);
          if (officerPivots.legL) officerPivots.legL.rotation.z = officerPivots.legL0 + s * 0.48;
          if (officerPivots.legR) officerPivots.legR.rotation.z = officerPivots.legR0 - s * 0.48;
          // Swing arms forward (+Z in Three.js rotates -Y arm toward +X front!) to clamp handcuffs!
          const aL = THREE.MathUtils.lerp(-s * 0.40, 1.38, cuff01);
          const aR = THREE.MathUtils.lerp( s * 0.40, 1.48, cuff01);
          if (officerPivots.armL) officerPivots.armL.rotation.z = officerPivots.armL0 + aL;
          if (officerPivots.armR) officerPivots.armR.rotation.z = officerPivots.armR0 + aR;
          if (officerPivots.hips) officerPivots.hips.position.y = officerPivots.hipsY0 + (walking ? Math.abs(s) * 0.04 : 0);
        }
      }
      if (walk01 >= 0.95 && !cuffSfxPlayed) {
        cuffSfxPlayed = true;
        statusText = `양천경찰 체포 완료 (벌금 -₩${fineAmount})`;
        if (onCuffSfx) onCuffSfx();
      }

      // Dramatic low-angle slow orbit camera around cuffed rider & Korean officer!
      const fx = riderObj ? riderPos.x : bikeState.bikeX;
      const fy = (bikeState.groundY || 0) + 0.95;
      const fz = riderObj ? riderPos.z : bikeState.bikeZ;
      const ang = stateTimer * 0.48 + fallenBikeHeading + 0.8;
      const cx = fx + Math.sin(ang) * 3.4;
      const cz = fz + Math.cos(ang) * 3.4;
      camera.position.lerp(new THREE.Vector3(cx, fy + 0.45, cz), 1 - Math.exp(-5.0 * dt));
      camera.lookAt(fx, fy, fz);

      if (stateTimer >= 4.0) {
        const done = true;
        return { active: true, state: 'busted_done', done, statusText: '' };
      }
      return { active: true, state, statusText, canRemount: false, fine: fineAmount };
    }

    return { active: false };
  }

  return {
    setOfficerTemplate,
    triggerEjection,
    triggerBusted,
    remount,
    forceReset,
    step,
    getState: () => state,
    canRemountNow: () => canRemount,
  };
}
