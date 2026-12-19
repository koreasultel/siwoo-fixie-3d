// =========================================================================
// SEOUL OVERDRIVE — Main Game Loop, Cinema Renderer, Shadows & Controls
// Built completely from scratch for unified Astra-tier stylized graphics!
// =========================================================================

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

import { MOODS, createSkySystem, createEnvironmentMap, createWaterSystem } from './materials.js';
import { createHeroBikeAndRider, LIVERIES } from './bike_rider.js';
import { createInfiniteWorld, getTrackFrame, ROAD_HALF_W } from './world.js';
import { createAudioEngine } from './audio.js';

const IS_MOBILE = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || window.innerWidth < 768;
const BEST_KEY = 'seoul_overdrive_best_v1';
const $ = id => document.getElementById(id);

// ---- 1. RENDERER & CINEMA POST-PROCESSING ----
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', precision: 'highp' });
const dpr = Math.min(window.devicePixelRatio || 1, IS_MOBILE ? 1.75 : 2.0);
renderer.setPixelRatio(dpr);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(MOODS.sunset.fogColor);
scene.fog = new THREE.FogExp2(MOODS.sunset.fogColor, MOODS.sunset.fogDensity);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.25, 620);

const composer = new EffectComposer(renderer);
composer.setPixelRatio(dpr);
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(Math.max(1, Math.floor(window.innerWidth * 0.5)), Math.max(1, Math.floor(window.innerHeight * 0.5))),
  MOODS.sunset.bloomStrength, 0.42, 0.94
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// Crisp sRGB Film Color Grading + Soft Optical Vignette
const gradePass = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    uShadow:  { value: new THREE.Vector3(...MOODS.sunset.gradeShadow) },
    uHigh:    { value: new THREE.Vector3(...MOODS.sunset.gradeHigh) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    precision highp float;
    uniform sampler2D tDiffuse; uniform vec3 uShadow, uHigh; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      c.rgb = clamp(c.rgb, 0.0, 1.0);
      float lum = clamp(dot(c.rgb, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);
      c.rgb += uShadow * (1.0 - smoothstep(0.0, 0.45, lum));
      c.rgb += uHigh * smoothstep(0.45, 0.98, lum);
      float d = distance(vUv, vec2(0.5));
      c.rgb *= smoothstep(1.06, 0.46, d * 1.18);
      gl_FragColor = vec4(clamp(c.rgb, 0.0, 1.0), 1.0);
    }
  `,
});
composer.addPass(gradePass);

// ---- 2. SKY, WATER, LIGHTING & REAL-TIME SHADOWS ----
const sky = createSkySystem(THREE);
scene.add(sky.mesh);

const water = createWaterSystem(THREE);
scene.add(water.mesh);

const sunLight = new THREE.DirectionalLight(MOODS.sunset.sunLightColor, MOODS.sunset.sunLightInt);
sunLight.castShadow = true;
const shSize = IS_MOBILE ? 1024 : 2048;
sunLight.shadow.mapSize.set(shSize, shSize);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 140;
sunLight.shadow.camera.left = -42;
sunLight.shadow.camera.right = 42;
sunLight.shadow.camera.top = 42;
sunLight.shadow.camera.bottom = -42;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.032;
scene.add(sunLight, sunLight.target);

const hemiLight = new THREE.HemisphereLight(MOODS.sunset.hemiSky, MOODS.sunset.hemiGround, MOODS.sunset.hemiInt);
const rimLight = new THREE.DirectionalLight(MOODS.sunset.rimColor, MOODS.sunset.rimInt);
rimLight.position.set(-24, 18, 28);
scene.add(hemiLight, rimLight);

const sunVec = new THREE.Vector3(...MOODS.sunset.sunDir).normalize();
let currentEnvRT = null;

// ---- 3. WORLD (BLENDER 5.3 GLBS + REAL CARS), REAL FIXIE GLB, AUDIO & FX ----
const gltfLoader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();
const world = createInfiniteWorld(THREE, scene, gltfLoader, texLoader, IS_MOBILE);
const hero = createHeroBikeAndRider(THREE, gltfLoader);
scene.add(hero.root);
const audio = createAudioEngine();
window.__astraReady = false;
world.readyPromise.then(() => { window.__astraReady = true; });

// 3D Wind Speed Streaks racing past the camera!
const windLines = [];
const windGeo = new THREE.BoxGeometry(0.035, 0.035, 3.6);
for (let i = 0; i < (IS_MOBILE ? 22 : 38); i++) {
  const m = new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.0, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(windGeo, m);
  scene.add(mesh);
  windLines.push({ mesh, mat: m, ox: (i % 2 === 0 ? 1 : -1) * (1.8 + Math.random() * 5.2), oy: 0.6 + Math.random() * 3.8, ph: Math.random() * 36 });
}

// 3D Debris & Skid Smoke Particle Pool
const fx = [];
const debrisGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
const smokeGeo = new THREE.SphereGeometry(0.20, 7, 7);
function spawnBurst(pos, color, count = 12, spd = 8.0, smoke = false) {
  const max = IS_MOBILE ? 36 : 70;
  for (let i = 0; i < count; i++) {
    if (fx.length >= max) {
      const old = fx.shift(); scene.remove(old.m); old.m.material.dispose();
    }
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: smoke ? 0.42 : 0.96, depthWrite: !smoke });
    const m = new THREE.Mesh(smoke ? smokeGeo : debrisGeo, mat);
    m.position.copy(pos);
    const v = new THREE.Vector3(
      (Math.random() - 0.5) * spd,
      (smoke ? 1.0 : 2.6) + Math.random() * spd * 0.65,
      (Math.random() - 0.5) * spd + (smoke ? 4.5 : 0)
    );
    scene.add(m);
    fx.push({ m, v, life: 0, maxLife: smoke ? 0.55 : 0.85, smoke, rot: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8) });
  }
}

// ---- 4. MOOD & LIVERY SYSTEM ----
const moodOrder = ['sunset', 'day', 'night'];
let moodIdx = 0;
let liveryIdx = 0;

function applyMood(id) {
  const m = MOODS[id] || MOODS.sunset;
  moodIdx = Math.max(0, moodOrder.indexOf(m.id));
  sky.applyMood(m);
  water.applyMood(m);
  world.applyMood(m);
  scene.background.set(m.fogColor);
  scene.fog.color.set(m.fogColor);
  scene.fog.density = m.fogDensity;
  sunVec.set(...m.sunDir).normalize();
  sunLight.color.set(m.sunLightColor);
  sunLight.intensity = m.sunLightInt;
  hemiLight.color.set(m.hemiSky);
  hemiLight.groundColor.set(m.hemiGround);
  hemiLight.intensity = m.hemiInt;
  rimLight.color.set(m.rimColor);
  rimLight.intensity = m.rimInt;
  bloomPass.strength = m.bloomStrength;
  gradePass.uniforms.uShadow.value.set(...m.gradeShadow);
  gradePass.uniforms.uHigh.value.set(...m.gradeHigh);
  hero.setMoodLights(m.headlightInt);
  // Bake real PMREM sky reflection map so helmet visor, bike frame & spire gleam with the live sky!
  const nextRT = createEnvironmentMap(THREE, renderer, m);
  if (currentEnvRT) currentEnvRT.dispose();
  currentEnvRT = nextRT;
  scene.environment = currentEnvRT.texture;
  scene.environmentIntensity = m.envInt;
  if ($('moodBtn')) $('moodBtn').textContent = m.icon;
}

// ---- 5. GAME STATE & CONTROLS ----
const state = {
  mode: 'title', // 'title' | 'play' | 'crash'
  s: 16,
  u: 3.1, // Start right in the scenic red Korean riverside bike lane!
  vLat: 0,
  speedKmh: 62,
  alt: 0,
  vy: 0,
  boost: 100,
  boosting: false,
  score: 0,
  best: 0,
  combo: 1,
  comboTimer: 0,
  nearMisses: 0,
  lean: 0,
  camRoll: 0,
  shake: 0,
  padBoostTimer: 0,
  muted: false,
  flashTimer: 0,
  pov: false,
};
try { state.best = Number(localStorage.getItem(BEST_KEY) || 0); } catch (e) {}

const keys = { left: false, right: false, up: false, down: false, boost: false, jump: false };
let prevJump = false;

window.addEventListener('keydown', e => {
  const k = e.code;
  if (k === 'ArrowLeft' || k === 'KeyA') keys.left = true;
  if (k === 'ArrowRight' || k === 'KeyD') keys.right = true;
  if (k === 'ArrowUp' || k === 'KeyW') keys.up = true;
  if (k === 'ArrowDown' || k === 'KeyS') keys.down = true;
  if (k === 'Space' || k === 'ShiftLeft' || k === 'ShiftRight') {
    keys.boost = true;
    if (state.mode === 'title' || state.mode === 'crash') startGame();
  }
  if (k === 'KeyJ') keys.jump = true;
  if (k === 'Enter' && (state.mode === 'title' || state.mode === 'crash')) startGame();
  if (k === 'KeyM') applyMood(moodOrder[(moodIdx + 1) % moodOrder.length]);
  if (k === 'KeyC') { state.pov = !state.pov; flash(state.pov ? 'POV COCKPIT' : 'CHASE CAM', 0.8); }
  if (k === 'KeyR' && state.mode !== 'title') startGame();
  if (k === 'Digit1') { liveryIdx = 0; hero.setLivery(0); }
  if (k === 'Digit2') { liveryIdx = 1; hero.setLivery(1); }
  if (k === 'Digit3') { liveryIdx = 2; hero.setLivery(2); }
});
window.addEventListener('keyup', e => {
  const k = e.code;
  if (k === 'ArrowLeft' || k === 'KeyA') keys.left = false;
  if (k === 'ArrowRight' || k === 'KeyD') keys.right = false;
  if (k === 'ArrowUp' || k === 'KeyW') keys.up = false;
  if (k === 'ArrowDown' || k === 'KeyS') keys.down = false;
  if (k === 'Space' || k === 'ShiftLeft' || k === 'ShiftRight') keys.boost = false;
  if (k === 'KeyJ') keys.jump = false;
});

function bindHold(el, prop) {
  if (!el) return;
  const on = e => { e.preventDefault(); audio.unlock(); keys[prop] = true; el.classList.add('held'); };
  const off = e => { e.preventDefault(); keys[prop] = false; el.classList.remove('held'); };
  el.addEventListener('pointerdown', on);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => el.addEventListener(ev, off));
}
bindHold($('btnLeft'), 'left');
bindHold($('btnRight'), 'right');
bindHold($('btnJump'), 'jump');
bindHold($('btnBoost'), 'boost');

$('playBtn').addEventListener('click', () => startGame());
$('retryBtn').addEventListener('click', () => startGame());
$('restartBtn').addEventListener('click', () => startGame());
$('moodBtn').addEventListener('click', () => applyMood(moodOrder[(moodIdx + 1) % moodOrder.length]));
$('povBtn')?.addEventListener('click', () => { state.pov = !state.pov; flash(state.pov ? 'POV COCKPIT' : 'CHASE CAM', 0.8); });
$('liveryBtn').addEventListener('click', async () => {
  liveryIdx = (liveryIdx + 1) % LIVERIES.length;
  const L = await hero.setLivery(liveryIdx);
  flash(L.name, 0.9);
});
$('soundBtn').addEventListener('click', () => {
  audio.unlock();
  state.muted = !state.muted;
  audio.setMuted(state.muted);
  $('soundBtn').textContent = state.muted ? '🔇' : '🔊';
});

function flash(msg, dur = 1.0) {
  const el = $('flashMsg');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('on');
  state.flashTimer = dur;
}

function addScore(base, label) {
  state.combo = Math.min(8, state.combo + 1);
  state.comboTimer = 3.2;
  const gain = Math.round(base * state.combo);
  state.score += gain;
  flash(`${label} +${gain}`, 1.0);
  const cp = $('comboPill');
  if (cp) { cp.style.transform = 'scale(1.24)'; setTimeout(() => cp.style.transform = 'scale(1)', 120); }
}

function startGame() {
  audio.unlock();
  state.mode = 'play';
  state.s = 18;
  state.u = 3.2;
  state.vLat = 0;
  state.speedKmh = 64;
  state.alt = 0; state.vy = 0;
  state.boost = 100; state.boosting = false;
  state.score = 0; state.combo = 1; state.comboTimer = 0;
  state.nearMisses = 0; state.lean = 0; state.camRoll = 0; state.shake = 0; state.padBoostTimer = 0;
  world.reset(state.s);
  $('titleOverlay').classList.add('hide');
  $('crashOverlay').classList.remove('on');
  $('hud').classList.remove('dim');
  setTimeout(() => $('hintBar')?.classList.add('fade'), 4500);
}

function triggerCrash() {
  state.mode = 'crash';
  state.boosting = false;
  state.shake = 0.75;
  audio.playCrash();
  const f = getTrackFrame(state.s);
  spawnBurst(new THREE.Vector3(f.pos.x + f.right.x * state.u, f.pos.y + 0.7, f.pos.z + f.right.z * state.u), '#fb923c', 22, 11.0, false);
  if (state.score > state.best) {
    state.best = state.score;
    try { localStorage.setItem(BEST_KEY, String(state.best)); } catch (e) {}
  }
  $('endScore').textContent = state.score.toLocaleString();
  $('endBest').textContent = state.best.toLocaleString();
  $('endDist').textContent = `${Math.floor(state.s)}M`;
  $('endNear').textContent = String(state.nearMisses);
  $('crashOverlay').classList.add('on');
  $('speedLines').classList.remove('on');
}

// ---- 6. BOOT & QA HASH PRESETS ----
applyMood('sunset');
hero.setLivery(0);
world.reset(18);

const hash = location.hash;
if (['#qa-sunset', '#qa-bridge', '#qa-boost', '#qa-day', '#qa-night', '#qa-pov', '#qa-play'].includes(hash)) {
  state.mode = 'play';
  $('titleOverlay').classList.add('hide');
  $('hud').classList.remove('dim');
  if (hash === '#qa-day') applyMood('day');
  else if (hash === '#qa-night') applyMood('night');
  else applyMood('sunset');

  if (hash === '#qa-bridge') {
    state.s = 148; state.u = 2.6; state.speedKmh = 96;
    world.reset(state.s - 10);
  } else if (hash === '#qa-boost') {
    state.s = 172; state.u = 1.6; state.speedKmh = 152;
    state.boost = 78; state.boosting = true; state.lean = 0.42;
    world.reset(state.s - 10);
    flash('OVERDRIVE! ×4', 99);
    state.combo = 4; state.score = 1840;
  } else if (hash === '#qa-pov') {
    state.s = 152; state.u = 2.6; state.speedKmh = 114; state.pov = true;
    world.reset(state.s - 10);
  } else if (hash === '#qa-sunset') {
    state.s = 40; state.u = 2.8; state.speedKmh = 88;
    world.reset(state.s - 10);
  } else if (hash === '#qa-day') {
    state.s = 156; state.u = 2.4; state.speedKmh = 98; hero.setLivery(1);
    world.reset(state.s - 10);
  } else if (hash === '#qa-night') {
    state.s = 152; state.u = 2.4; state.speedKmh = 112; state.boosting = true; hero.setLivery(2);
    world.reset(state.s - 10);
  }
}

// ---- 7. MAIN SIMULATION & RENDER LOOP ----
const camPos = new THREE.Vector3(0, 8, 12);
const camLook = new THREE.Vector3(0, 4, -20);
const tmpTarget = new THREE.Vector3();
let lastTime = performance.now();
let elapsed = 0;

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
  lastTime = now;
  elapsed += dt;

  // Determine inputs (attract autopilot on Title screen!)
  let steer = 0;
  let boosting = false;
  let skidding = false;
  if (state.mode === 'title') {
    state.speedKmh = 68 + Math.sin(elapsed * 0.7) * 6;
    state.u = 2.8 + Math.sin(elapsed * 0.55) * 1.4;
    steer = Math.cos(elapsed * 0.55) * 0.35;
    state.s += (state.speedKmh / 3.6) * dt;
  } else if (state.mode === 'play') {
    steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    skidding = keys.down && state.alt < 0.08;
    const isQaBoost = (hash === '#qa-boost' || hash === '#qa-night');
    boosting = isQaBoost || ((keys.boost || state.padBoostTimer > 0) && state.boost > 2);
    if (state.padBoostTimer > 0) state.padBoostTimer = Math.max(0, state.padBoostTimer - dt);
    if (boosting && !isQaBoost) {
      if (!state.boosting) audio.playBoost();
      state.boost = Math.max(0, state.boost - dt * 21);
    } else if (!boosting) {
      state.boost = Math.min(100, state.boost + dt * (skidding ? 12 : 6.5));
    }
    state.boosting = boosting;

    // Thrilling downhill-reactive speed curve!
    const fNow = getTrackFrame(state.s);
    const downhillBonus = Math.max(-10, Math.min(16, -fNow.slope * 95));
    const targetSpd = boosting ? 156 : (skidding ? 36 : (keys.up ? 106 : 86) + downhillBonus);
    const accelRate = boosting ? 5.2 : (skidding ? 4.4 : 2.1);
    state.speedKmh += (targetSpd - state.speedKmh) * Math.min(1, dt * accelRate);

    // Responsive lateral steering with natural momentum
    const targetVLat = steer * (boosting ? 11.2 : 9.4);
    state.vLat += (targetVLat - state.vLat) * Math.min(1, dt * 10.5);
    state.u += state.vLat * dt;
    const maxU = ROAD_HALF_W - 0.85;
    if (state.u < -maxU) { state.u = -maxU; state.vLat = 0; }
    if (state.u > maxU) { state.u = maxU; state.vLat = 0; }

    // Bunny hop / ramp jump physics
    if (keys.jump && !prevJump && state.alt <= 0.02) {
      state.vy = 7.4;
      state.alt = 0.04;
      audio.playPad();
    }
    prevJump = keys.jump;
    if (state.alt > 0 || state.vy > 0) {
      state.vy -= 21.0 * dt;
      state.alt += state.vy * dt;
      if (state.alt <= 0) {
        if (state.vy < -5.5) {
          audio.playLand(Math.abs(state.vy) / 8);
          state.shake = Math.min(0.32, Math.abs(state.vy) * 0.022);
          spawnBurst(new THREE.Vector3(fNow.pos.x + fNow.right.x * state.u, fNow.pos.y + 0.1, fNow.pos.z + fNow.right.z * state.u), '#cbd5e1', 7, 4.5, true);
          if (Math.abs(state.vy) > 9.5) { addScore(180, 'BIG AIR!'); state.boost = Math.min(100, state.boost + 20); }
        }
        state.alt = 0; state.vy = 0;
      }
    }

    // Advance along infinite curving highway!
    state.s += (state.speedKmh / 3.6) * dt;
    state.score += Math.round((state.speedKmh / 3.6) * dt * (boosting ? 3.5 : 1.0));

    // Combo decay
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }

    // Smoke ribbon on brake/skid
    if (skidding && Math.random() < 0.7) {
      const fS = getTrackFrame(state.s);
      spawnBurst(new THREE.Vector3(fS.pos.x + fS.right.x * state.u, fS.pos.y + 0.12, fS.pos.z + fS.right.z * state.u), '#e2e8f0', 1, 1.8, true);
    }

    // Collisions, Near-Misses, Boost Pads, Ramps & Cones
    const fCol = getTrackFrame(state.s);
    const bikeWorld = new THREE.Vector3(fCol.pos.x + fCol.right.x * state.u, fCol.pos.y + state.alt + 0.6, fCol.pos.z + fCol.right.z * state.u);
    const isQA = ['#qa-sunset', '#qa-bridge', '#qa-boost', '#qa-day', '#qa-night'].includes(hash);
    if (!isQA) {
      for (const c of world.traffic) {
        const ds = Math.abs(c.s - state.s);
        const du = Math.abs(c.u - state.u);
        if (state.alt < 1.35 && ds < c.halfLen + 0.75 && du < c.halfW + 0.42) {
          if (boosting) {
            // In OVERDRIVE: thrilling glance bounce instead of frustrating death!
            state.u += (state.u < c.u ? -1.4 : 1.4);
            state.shake = 0.45;
            audio.playSmash();
            addScore(150, 'GRAZE!');
          } else {
            triggerCrash();
          }
          break;
        } else if (!c.nearMissed && c.s < state.s - 0.8 && c.s > state.s - 5.2 && du < c.halfW + 1.55) {
          c.nearMissed = true;
          state.nearMisses++;
          state.boost = Math.min(100, state.boost + 24);
          audio.playNearMiss(state.combo);
          addScore(250, 'CLOSE CALL!');
        }
      }
    }
    for (const p of world.boostPads) {
      if (!p.hit && state.alt < 0.8 && Math.abs(p.s - state.s) < 2.8 && Math.abs(p.lane - state.u) < 1.65) {
        p.hit = true; state.padBoostTimer = 1.6; state.boost = Math.min(100, state.boost + 26); state.shake = 0.22;
        audio.playPad(); addScore(120, 'TURBO PAD!');
      }
    }
    for (const r of world.ramps) {
      if (!r.hit && state.alt < 1.0 && Math.abs(r.s - state.s) < 2.0 && Math.abs(r.lane - state.u) < 1.45) {
        r.hit = true; state.vy = 11.4 + state.speedKmh * 0.02; state.alt = 0.15; state.boost = Math.min(100, state.boost + 18);
        audio.playPad(); flash('LAUNCH!', 0.9);
      }
    }
    for (const cn of world.cones) {
      if (!cn.smashed && state.alt < 0.9 && Math.abs(cn.s - state.s) < 1.2 && Math.abs(cn.lane - state.u) < 0.95) {
        cn.smashed = true; cn.mesh.visible = false;
        state.boost = Math.min(100, state.boost + 10); state.shake = 0.18;
        audio.playSmash(); addScore(100, 'SMASH!');
        spawnBurst(bikeWorld, '#ff5d1a', 10, 9.5, false);
      }
    }
  }

  // ---- Update Hero Position, Deep Corner Lean & Rider IK ----
  const f = getTrackFrame(state.s);
  const bankY = Math.sin(f.bank) * state.u;
  hero.root.position.set(f.pos.x + f.right.x * state.u, f.pos.y + bankY + state.alt, f.pos.z + f.right.z * state.u);
  hero.root.rotation.order = 'YXZ';
  hero.root.rotation.y = f.heading;
  hero.root.rotation.x = f.slope;
  hero.root.rotation.z = f.bank;

  const targetLean = -steer * (boosting ? 0.64 : (0.34 + state.speedKmh / 290)) + (skidding ? 0.22 : 0);
  if (hash !== '#qa-boost') state.lean += (targetLean - state.lean) * Math.min(1, dt * 8.5);
  hero.leanGrp.rotation.z = state.lean;
  hero.leanGrp.rotation.y = skidding ? 0.26 * (steer || 1) : 0;
  hero.leanGrp.rotation.x = state.alt > 0.1 ? Math.min(0.28, state.vy * 0.03) : 0;
  hero.update(dt, elapsed, {
    speedKmh: state.speedKmh,
    steerInput: steer,
    boosting: state.boosting,
    skidding,
    airborne: state.alt > 0.1,
    altAbove: state.alt,
    pov: state.pov,
  });

  // ---- Update World, Sky, Water, Player-Following Shadows ----
  world.update(dt, elapsed, state.s, f);
  sky.uniforms.uTime.value = elapsed;
  sky.mesh.position.set(f.pos.x, f.pos.y, f.pos.z);
  water.uniforms.uTime.value = elapsed;
  water.mesh.position.set(f.pos.x + 80, -4.6, f.pos.z - 120);

  // Snap directional sun shadow frustum to 0.5m grid -> ZERO shadow crawl!
  const sx = Math.round(f.pos.x * 2) * 0.5;
  const sy = Math.round(f.pos.y * 2) * 0.5;
  const sz = Math.round(f.pos.z * 2) * 0.5;
  sunLight.target.position.set(sx, sy, sz);
  sunLight.position.set(sx + sunVec.x * 58, sy + sunVec.y * 58, sz + sunVec.z * 58);

  // ---- Wind Streaks & Debris FX ----
  const wAlpha = state.boosting ? 0.72 : Math.max(0, (state.speedKmh - 75) / 85) * 0.36;
  for (let i = 0; i < windLines.length; i++) {
    const wl = windLines[i];
    wl.mat.opacity = wAlpha;
    if (wAlpha > 0.01) {
      wl.ph -= (state.speedKmh * 0.85) * dt;
      if (wl.ph < -6) wl.ph = 32 + Math.random() * 12;
      wl.mesh.position.set(f.pos.x + f.right.x * (state.u + wl.ox) + f.tangent.x * wl.ph, f.pos.y + wl.oy, f.pos.z + f.right.z * (state.u + wl.ox) + f.tangent.z * wl.ph);
      wl.mesh.rotation.y = f.heading;
      wl.mat.color.set(state.boosting ? (i % 2 === 0 ? '#fde047' : '#22d3ee') : '#ffffff');
    }
  }
  for (let i = fx.length - 1; i >= 0; i--) {
    const p = fx[i];
    p.life += dt;
    if (p.life >= p.maxLife) { scene.remove(p.m); p.m.material.dispose(); fx.splice(i, 1); continue; }
    if (!p.smoke) p.v.y -= 18 * dt;
    p.m.position.addScaledVector(p.v, dt);
    if (p.smoke) { p.m.scale.setScalar(1 + p.life * 2.8); p.m.material.opacity = 0.42 * (1 - p.life / p.maxLife); }
    else { p.m.rotation.x += p.rot.x * dt; p.m.rotation.y += p.rot.y * dt; p.m.material.opacity = 1 - p.life / p.maxLife; }
  }

  // ---- Sweeping Dynamic Arcade Chase Camera OR True ALPINE RUSH Handlebar POV! ----
  const fAhead = getTrackFrame(state.s + (state.pov ? 22 : 18));
  const isTitle = state.mode === 'title';
  if (state.pov && !isTitle) {
    tmpTarget.set(
      f.pos.x + f.right.x * state.u + f.tangent.x * 0.08,
      f.pos.y + 1.12 + bankY + state.alt,
      f.pos.z + f.right.z * state.u + f.tangent.z * 0.08
    );
    camPos.copy(tmpTarget);
    const lookTarget = new THREE.Vector3(
      fAhead.pos.x + fAhead.right.x * (state.u * 0.85),
      fAhead.pos.y + 0.52 + state.alt * 0.35,
      fAhead.pos.z + fAhead.right.z * (state.u * 0.85)
    );
    camera.position.copy(camPos);
    camera.lookAt(lookTarget);
  } else {
    const backDist = isTitle ? 4.4 : (state.boosting ? 4.2 : 4.65);
    const sideOff = isTitle ? 1.45 : (-0.36 - steer * 0.50);
    const camH = isTitle ? 1.92 : (1.96 + state.alt * 0.45);
    tmpTarget.set(
      f.pos.x + f.right.x * (state.u + sideOff) - f.tangent.x * backDist,
      f.pos.y + camH + bankY,
      f.pos.z + f.right.z * (state.u + sideOff) - f.tangent.z * backDist
    );
    if (hash.startsWith('#qa-')) camPos.copy(tmpTarget);
    else camPos.lerp(tmpTarget, Math.min(1, dt * (isTitle ? 3.5 : 8.5)));

    if (state.shake > 0) {
      state.shake = Math.max(0, state.shake - dt * 1.9);
      camPos.x += (Math.random() - 0.5) * state.shake * 0.35;
      camPos.y += (Math.random() - 0.5) * state.shake * 0.25;
    }

    const lookTarget = new THREE.Vector3(
      fAhead.pos.x + fAhead.right.x * (state.u * 0.45),
      fAhead.pos.y + 1.15 + state.alt * 0.25,
      fAhead.pos.z + fAhead.right.z * (state.u * 0.45)
    );
    if (hash.startsWith('#qa-')) camLook.copy(lookTarget);
    else camLook.lerp(lookTarget, Math.min(1, dt * 9.5));

    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  // Subtle corner horizon roll + explosive FOV punch during OVERDRIVE!
  const tgtRoll = -steer * (state.boosting ? 0.085 : 0.045) + f.bank * 0.55;
  state.camRoll += (tgtRoll - state.camRoll) * Math.min(1, dt * 6.0);
  camera.rotateZ(state.camRoll);
  const portraitBoost = Math.max(0, (1.0 - camera.aspect) * 26);
  const tgtFov = (isTitle ? 54 : (state.boosting ? 74 : (58 + Math.max(0, (state.speedKmh - 68) * 0.10)))) + portraitBoost;
  if (Math.abs(camera.fov - tgtFov) > 0.08) {
    camera.fov += (tgtFov - camera.fov) * Math.min(1, dt * 7.5);
    camera.updateProjectionMatrix();
  }

  // ---- Audio & Ultra-Minimal HUD Update ----
  audio.update(state.speedKmh, state.boosting, skidding, state.alt > 0.1);
  if (state.mode === 'play') {
    $('speedNum').textContent = String(Math.round(state.speedKmh));
    $('speedNum').classList.toggle('boost', state.boosting);
    $('scoreVal').textContent = state.score.toLocaleString();
    $('distVal').textContent = `${Math.floor(state.s)}M`;
    const cp = $('comboPill');
    if (cp) { cp.classList.toggle('on', state.combo > 1); cp.textContent = `×${state.combo}`; }
    const arc = $('boostArc');
    if (arc) arc.style.strokeDashoffset = String(216.8 * (1 - state.boost / 100));
    $('speedLines').classList.toggle('on', state.boosting);
    $('btnBoost').classList.toggle('empty', state.boost < 8 && !state.boosting);
    if (state.flashTimer > 0) {
      state.flashTimer -= dt;
      if (state.flashTimer <= 0) $('flashMsg')?.classList.remove('on');
    }
  }

  composer.render();
}

function handleResize() {
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const curDpr = Math.min(window.devicePixelRatio || 1, IS_MOBILE ? 1.75 : 2.0);
  renderer.setPixelRatio(curDpr);
  renderer.setSize(w, h);
  composer.setPixelRatio(curDpr);
  composer.setSize(w, h);
  bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
}
window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', () => setTimeout(handleResize, 120));

requestAnimationFrame(tick);
