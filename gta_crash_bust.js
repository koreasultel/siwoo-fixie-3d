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

  const tmpFwd = new THREE.Vector3(), tmpRight = new THREE.Vector3(), tmpMove = new THREE.Vector3();
  const tmpCamGoal = new THREE.Vector3();
  let riderPoseCtrl = null;
  let officerPoolObj = null;

  // Glowing neon-mint ring + vertical beacon column & floating arrow above tipped bike
  const ringGeo = new THREE.RingGeometry(1.05, 1.48, 36);
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#2dffc6', side: THREE.DoubleSide, transparent: true, opacity: 0.84, depthWrite: false, toneMapped: false,
  });
  const remountRing = new THREE.Mesh(ringGeo, ringMat);
  remountRing.rotation.x = -Math.PI / 2;
  remountRing.visible = false;
  rideWorld.add(remountRing);

  const remountBeacon = new THREE.Group();
  const bCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.42, 3.2, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: '#2dffc6', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
  );
  bCol.position.y = 1.6;
  const bPin = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.56, 4),
    new THREE.MeshBasicMaterial({ color: '#2dffc6', toneMapped: false })
  );
  bPin.rotation.x = Math.PI;
  bPin.position.y = 2.4;
  remountBeacon.add(bCol, bPin);
  remountBeacon.visible = false;
  rideWorld.add(remountBeacon);

  function setOfficerTemplate(gltfScene) {
    if (!gltfScene) return;
    officerTemplate = gltfScene;
    officerPoolObj = null;
  }

  function setRiderController(ctrl) {
    riderPoseCtrl = ctrl || null;
  }

  function buildOfficerInstance(startX, startZ, targetX, targetZ) {
    removeOfficer();
    if (!officerTemplate) return;
    if (!officerPoolObj) {
      officerPoolObj = officerTemplate.clone(true);
      officerPoolObj.traverse(n => {
        if (n.isMesh) { n.castShadow = true; n.receiveShadow = false; }
      });
      officerPoolObj.position.set(0, 0, 0);
      officerPoolObj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(officerPoolObj);
      officerBaseY = Number.isFinite(box.min.y) ? -box.min.y : 0.9;

      let hips = null, legL = null, legR = null, armL = null, armR = null;
      officerPoolObj.traverse(n => {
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
    }
    officerObj = officerPoolObj;
    officerObj.visible = true;
    const dx = targetX - startX, dz = targetZ - startZ;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    const nx = dx / len, nz = dz / len;
    officerStart.set(startX + nx * 1.9, officerBaseY, startZ + nz * 1.9);
    officerTarget.set(targetX - nx * 0.88, officerBaseY, targetZ - nz * 0.88);
    officerObj.position.copy(officerStart);
    officerObj.rotation.set(0, Math.atan2(-(targetZ - officerStart.z), targetX - officerStart.x), 0);
    if (!officerObj.parent) rideWorld.add(officerObj);
  }

  function removeOfficer() {
    if (officerObj) {
      officerObj.visible = false;
      officerObj = null;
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

    // Tip the bike dramatically onto its side & show neon mint remount ring + beacon arrow
    bikeRoot.rotation.set(Math.PI * 0.43, fallenBikeHeading, 0);
    bikeRoot.position.set(fallenBikePos.x, fallenBikePos.y + 0.16, fallenBikePos.z);
    remountRing.position.set(fallenBikePos.x, fallenBikePos.y + 0.03, fallenBikePos.z);
    remountRing.visible = true;
    remountBeacon.position.set(fallenBikePos.x, fallenBikePos.y, fallenBikePos.z);
    remountBeacon.visible = true;

    detachRiderToWorld(riderRoot, fallenBikePos, fallenBikeHeading);
    if (riderPoseCtrl && riderPoseCtrl.setPoseMode) riderPoseCtrl.setPoseMode('tumble', 0);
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
    remountBeacon.visible = false;

    const fx = riderObj ? riderPos.x : bikeState.bikeX;
    const fz = riderObj ? riderPos.z : bikeState.bikeZ;
    // Step rider off the bike cleanly facing the approaching Korean Police Officer!
    if (!riderObj && riderRoot) {
      fallenBikePos.set(bikeState.bikeX, bikeState.groundY || 0, bikeState.bikeZ);
      fallenBikeHeading = bikeState.bikeHeading;
      bikeRoot.rotation.set(Math.PI * 0.43, fallenBikeHeading, 0);
      bikeRoot.position.set(fallenBikePos.x, fallenBikePos.y + 0.16, fallenBikePos.z);
      detachRiderToWorld(riderRoot, fallenBikePos, fallenBikeHeading);
      const sideX = Math.sin(fallenBikeHeading), sideZ = Math.cos(fallenBikeHeading);
      riderPos.set(bikeState.bikeX + sideX * 1.15, bikeState.groundY || 0, bikeState.bikeZ + sideZ * 1.15);
      riderYaw = Math.atan2(-(policeZ - riderPos.z), policeX - riderPos.x);
      riderObj.position.copy(riderPos);
      riderObj.rotation.set(0, riderYaw, 0);
    }
    if (riderPoseCtrl && riderPoseCtrl.setPoseMode) riderPoseCtrl.setPoseMode('cuffed', 0);
    buildOfficerInstance(policeX, policeZ, riderPos.x, riderPos.z);

    if (onBustedFine) onBustedFine(fineAmount);
    statusText = `양천경찰 체포! 수갑 채우는 중...`;
    return true;
  }

  function remount(bikeRoot, bikeState) {
    if (!bikeRoot) return;
    remountRing.visible = false;
    remountBeacon.visible = false;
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
    remountBeacon.visible = false;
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
    if (remountBeacon.visible) {
      bPin.position.y = 2.4 + Math.sin(t * 4.2) * 0.22;
      bPin.rotation.y = t * 2.2;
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
          if (riderPoseCtrl && riderPoseCtrl.setPoseMode) riderPoseCtrl.setPoseMode('idle', t * 2.2);
          statusText = '자전거로 걸어가 다시 타기!';
        }
      }
      if (state === 'ejected' && riderPoseCtrl && riderPoseCtrl.setPoseMode) {
        riderPoseCtrl.setPoseMode('tumble', stateTimer * 6.0);
      }
      if (riderObj) {
        riderObj.position.copy(riderPos);
        riderObj.rotation.set(state === 'ejected' ? riderSpinX * Math.min(stateTimer, 0.85) : 0, riderYaw, 0);
      }
      // Keep camera smoothly watching tumbling rider (clamped safely above asphalt)
      tmpCamGoal.set(
        riderPos.x - Math.cos(fallenBikeHeading) * 4.8,
        Math.max(gy + 1.4, riderPos.y + 2.3),
        riderPos.z + Math.sin(fallenBikeHeading) * 4.8
      );
      camera.position.lerp(tmpCamGoal, 1 - Math.exp(-6.5 * dt));
      camera.lookAt(riderPos.x, riderPos.y + 0.75, riderPos.z);
      return { active: true, state, statusText, canRemount: false, riderX: riderPos.x, riderZ: riderPos.z };
    }

    if (state === 'onfoot') {
      const ix = input?.x || 0, iy = input?.y || 0;
      const mag = Math.min(1, Math.hypot(ix, iy));
      const gy = bikeState.groundY || 0;
      if (mag > 0.08) {
        camera.getWorldDirection(tmpFwd); tmpFwd.y = 0; tmpFwd.normalize();
        tmpRight.set(-tmpFwd.z, 0, tmpFwd.x);
        tmpMove.set(0, 0, 0).addScaledVector(tmpFwd, iy).addScaledVector(tmpRight, ix);
        if (tmpMove.lengthSq() > 0.001) {
          tmpMove.normalize();
          riderPos.addScaledVector(tmpMove, 5.8 * mag * dt);
          riderPos.x = Math.max(-148, Math.min(148, riderPos.x));
          riderPos.z = Math.max(-148, Math.min(148, riderPos.z));
          riderYaw = Math.atan2(-tmpMove.z, tmpMove.x);
          walkPhase += dt * 11.2 * mag;
        }
      }
      if (riderPoseCtrl && riderPoseCtrl.setPoseMode) {
        riderPoseCtrl.setPoseMode(mag > 0.08 ? 'walk' : 'idle', mag > 0.08 ? walkPhase : t * 2.1);
      }
      if (riderObj) {
        const bob = mag > 0.08 ? Math.abs(Math.sin(walkPhase)) * 0.05 : 0;
        riderObj.position.set(riderPos.x, gy + bob, riderPos.z);
        riderObj.rotation.set(0, riderYaw, 0);
      }

      const dBike = Math.hypot(riderPos.x - fallenBikePos.x, riderPos.z - fallenBikePos.z);
      canRemount = dBike < 4.8;
      statusText = canRemount ? '🚲 [자전거 다시 타기] 터치 / E' : `자전거까지 ${Math.round(dBike)}m · 초록 기둥으로 복귀!`;

      tmpCamGoal.set(
        riderPos.x - Math.cos(riderYaw) * 4.5,
        Math.max(gy + 1.45, riderPos.y + 2.25),
        riderPos.z + Math.sin(riderYaw) * 4.5
      );
      camera.position.lerp(tmpCamGoal, 1 - Math.exp(-5.5 * dt));
      camera.lookAt(riderPos.x, riderPos.y + 0.95, riderPos.z);
      return { active: true, state, statusText, canRemount, riderX: riderPos.x, riderZ: riderPos.z };
    }

    if (state === 'busted') {
      const walk01 = Math.min(1, stateTimer / 1.45);
      const cuff01 = Math.max(0, Math.min(1, (stateTimer - 0.9) / 0.55));
      if (riderPoseCtrl && riderPoseCtrl.setPoseMode) {
        riderPoseCtrl.setPoseMode('cuffed', stateTimer);
      }
      if (officerObj) {
        officerObj.position.lerpVectors(officerStart, officerTarget, walk01);
        if (officerPivots) {
          const walking = walk01 < 0.96;
          const s = Math.sin(stateTimer * 9.5) * (walking ? 1 : 0);
          if (officerPivots.legL) officerPivots.legL.rotation.z = officerPivots.legL0 + s * 0.48;
          if (officerPivots.legR) officerPivots.legR.rotation.z = officerPivots.legR0 - s * 0.48;
          const aL = THREE.MathUtils.lerp(-s * 0.40, 1.12, cuff01);
          const aR = THREE.MathUtils.lerp( s * 0.40, 1.18, cuff01);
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

      const fx = riderObj ? riderPos.x : bikeState.bikeX;
      const fy = (bikeState.groundY || 0) + 0.98;
      const fz = riderObj ? riderPos.z : bikeState.bikeZ;
      // Midpoint between rider & Korean Police Officer viewed from crisp side 3/4 angle so handcuffs & officer face shine!
      const midX = officerObj ? (fx + officerObj.position.x) * 0.5 : fx;
      const midZ = officerObj ? (fz + officerObj.position.z) * 0.5 : fz;
      const faceAng = officerObj ? Math.atan2(officerObj.position.x - fx, officerObj.position.z - fz) : fallenBikeHeading;
      const ang = faceAng + 1.38 + Math.sin(stateTimer * 0.45) * 0.22;
      const dist = camera.aspect < 0.85 ? 4.45 : 3.20;
      const cx = midX + Math.sin(ang) * dist;
      const cz = midZ + Math.cos(ang) * dist;
      tmpCamGoal.set(cx, fy + (camera.aspect < 0.85 ? 0.30 : 0.35), cz);
      camera.position.lerp(tmpCamGoal, 1 - Math.exp(-6.0 * dt));
      camera.lookAt(midX, fy, midZ);

      if (stateTimer >= 4.0) {
        return { active: true, state: 'busted_done', done: true, statusText: '' };
      }
      return { active: true, state, statusText, canRemount: false, fine: fineAmount };
    }

    return { active: false };
  }

  return {
    setOfficerTemplate,
    setRiderController,
    triggerEjection,
    triggerBusted,
    remount,
    forceReset,
    step,
    getState: () => state,
    canRemountNow: () => canRemount,
    getFallenBikePos: () => (state === 'onfoot' || state === 'ejected') ? { x: fallenBikePos.x, z: fallenBikePos.z } : null,
  };
}
