// =========================================================================
// SEOUL OVERDRIVE — Procedural Atmosphere, Sky, Water, PBR Textures & PMREM
// 100% procedural (zero external image files, instant load, unified palette)
// =========================================================================

export const MOODS = {
  sunset: {
    id: 'sunset',
    icon: '🌅',
    label: 'GOLDEN',
    sunDir: [0.24, 0.16, -0.96],
    skyTop: '#161b48',
    skyMid: '#a93f3e',
    skyHorizon: '#f29f54',
    sunColor: '#ffd485',
    sunSize: 0.9980,
    haloPower: 22.0,
    haloGain: 0.30,
    cloudLit: '#ffcb91',
    cloudShade: '#4a2b4b',
    cloudAlpha: 0.72,
    starsAlpha: 0.10,
    fogColor: '#e08e58',
    fogDensity: 0.0029,
    sunLightColor: '#ffbf7a',
    sunLightInt: 3.30,
    hemiSky: '#e89868',
    hemiGround: '#2f2442',
    hemiInt: 0.64,
    rimColor: '#7cb7ff',
    rimInt: 0.85,
    envInt: 0.62,
    waterDeep: '#0d2e4c',
    waterShallow: '#287a8c',
    waterGlint: '#ffd588',
    roadBase: '#33313d',
    roadSheen: 0.62,
    roadMetal: 0.10,
    mtnNear: '#45354f',
    mtnFar: '#7d4d5a',
    grassColor: '#3f5f3c',
    cliffColor: '#5a434a',
    pineDark: '#26423a',
    pineLit: '#5b6c42',
    sakuraColor: '#f7a8b8',
    cityWall: '#363249',
    cityWindow: '#ffd580',
    cityWinEmissive: 0.95,
    bridgeColor: '#e04f43',
    lampGlow: 1.0,
    petalColor: '#ffd4c4',
    bloomStrength: 0.24,
    gradeShadow: [-0.015, 0.0, 0.025],
    gradeHigh: [0.032, 0.014, -0.014],
    headlightInt: 0.65,
  },
  day: {
    id: 'day',
    icon: '☀️',
    label: 'ALPINE',
    sunDir: [0.46, 0.42, -0.78],
    skyTop: '#0d50a8',
    skyMid: '#3d98ea',
    skyHorizon: '#b9e0fa',
    sunColor: '#fff2c2',
    sunSize: 0.9980,
    haloPower: 28.0,
    haloGain: 0.30,
    cloudLit: '#e6eff8',
    cloudShade: '#81abcf',
    cloudAlpha: 0.72,
    starsAlpha: 0.0,
    fogColor: '#b7daf5',
    fogDensity: 0.0026,
    sunLightColor: '#fff4d6',
    sunLightInt: 3.30,
    hemiSky: '#b7ddff',
    hemiGround: '#546b5c',
    hemiInt: 0.80,
    rimColor: '#a6d8ff',
    rimInt: 0.55,
    envInt: 0.62,
    waterDeep: '#0a5a8c',
    waterShallow: '#28b4c9',
    waterGlint: '#fff7dd',
    roadBase: '#3c434f',
    roadSheen: 0.68,
    roadMetal: 0.08,
    mtnNear: '#5e8aa8',
    mtnFar: '#8eb8d9',
    grassColor: '#48914f',
    cliffColor: '#7b8085',
    pineDark: '#1f5e42',
    pineLit: '#489450',
    sakuraColor: '#ffadc2',
    cityWall: '#cbd6e2',
    cityWindow: '#6fa8d6',
    cityWinEmissive: 0.18,
    bridgeColor: '#e63946',
    lampGlow: 0.0,
    petalColor: '#ffe0ea',
    bloomStrength: 0.18,
    gradeShadow: [-0.012, 0.006, 0.018],
    gradeHigh: [0.014, 0.010, -0.006],
    headlightInt: 0.0,
  },
  night: {
    id: 'night',
    icon: '🌙',
    label: 'NEON',
    sunDir: [0.28, 0.28, -0.92],
    skyTop: '#030616',
    skyMid: '#0d1b3d',
    skyHorizon: '#232856',
    sunColor: '#c9e0ff',
    sunSize: 0.9986,
    haloPower: 22.0,
    haloGain: 0.34,
    cloudLit: '#344c7a',
    cloudShade: '#080e24',
    cloudAlpha: 0.36,
    starsAlpha: 0.95,
    fogColor: '#1a2048',
    fogDensity: 0.0038,
    sunLightColor: '#8ab4ff',
    sunLightInt: 1.45,
    hemiSky: '#2f4582',
    hemiGround: '#110f28',
    hemiInt: 0.56,
    rimColor: '#ff5ea8',
    rimInt: 1.35,
    envInt: 0.42,
    waterDeep: '#040a1e',
    waterShallow: '#0f2854',
    waterGlint: '#7ce8ff',
    roadBase: '#181c2b',
    roadSheen: 0.38,
    roadMetal: 0.28,
    mtnNear: '#141935',
    mtnFar: '#242552',
    grassColor: '#14292e',
    cliffColor: '#1f2338',
    pineDark: '#0c2429',
    pineLit: '#1a4245',
    sakuraColor: '#e05ca0',
    cityWall: '#151a30',
    cityWindow: '#5eead4',
    cityWinEmissive: 1.45,
    bridgeColor: '#38bdf8',
    lampGlow: 1.5,
    petalColor: '#a5f3fc',
    bloomStrength: 0.48,
    gradeShadow: [-0.010, 0.004, 0.032],
    gradeHigh: [0.022, 0.008, 0.022],
    headlightInt: 1.5,
  },
};

export function createSkySystem(THREE) {
  const uniforms = {
    uTime:         { value: 0 },
    uTopColor:     { value: new THREE.Color(MOODS.sunset.skyTop) },
    uMidColor:     { value: new THREE.Color(MOODS.sunset.skyMid) },
    uHorizonColor: { value: new THREE.Color(MOODS.sunset.skyHorizon) },
    uSunDir:       { value: new THREE.Vector3(...MOODS.sunset.sunDir).normalize() },
    uSunColor:     { value: new THREE.Color(MOODS.sunset.sunColor) },
    uSunSize:      { value: MOODS.sunset.sunSize },
    uHaloPower:    { value: MOODS.sunset.haloPower },
    uHaloGain:     { value: MOODS.sunset.haloGain },
    uCloudLit:     { value: new THREE.Color(MOODS.sunset.cloudLit) },
    uCloudShade:   { value: new THREE.Color(MOODS.sunset.cloudShade) },
    uCloudAlpha:   { value: MOODS.sunset.cloudAlpha },
    uStarsAlpha:   { value: MOODS.sunset.starsAlpha },
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime, uSunSize, uHaloPower, uHaloGain, uCloudAlpha, uStarsAlpha;
      uniform vec3 uTopColor, uMidColor, uHorizonColor, uSunDir, uSunColor, uCloudLit, uCloudShade;
      varying vec3 vDir;

      float h21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = h21(i), b = h21(i + vec2(1.0, 0.0));
        float c = h21(i + vec2(0.0, 1.0)), d = h21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.52;
        mat2 r = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = r * p * 2.06;
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float up = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.25, up));
        col = mix(col, uTopColor, smoothstep(0.20, 0.85, up));

        // Sun glow & subtle atmospheric rays
        vec3 sd = normalize(uSunDir);
        float sDot = max(dot(d, sd), 0.0);
        col += uSunColor * pow(sDot, uHaloPower) * uHaloGain;
        col += uSunColor * pow(sDot, 130.0) * (uHaloGain * 1.35);
        // Subtle stylized sun rays radiating behind horizon clouds
        float ang = atan(d.y - sd.y, d.x - sd.x);
        float rays = pow(0.5 + 0.5 * sin(ang * 14.0 + uTime * 0.08), 5.0);
        col += uSunColor * rays * pow(sDot, 10.0) * (uHaloGain * 0.24);
        // Crisp glowing solar / lunar disc
        float disc = smoothstep(uSunSize - 0.0008, uSunSize + 0.0002, sDot);
        col += uSunColor * disc * 1.85;

        // Crisp twinkling stars
        if (uStarsAlpha > 0.01 && d.y > 0.04) {
          vec2 sp = floor((d.xz / (d.y + 0.26)) * 170.0);
          float sr = h21(sp);
          if (sr > 0.991) {
            float tw = 0.55 + 0.45 * sin(uTime * (2.2 + sr * 4.0) + sr * 80.0);
            col += vec3(0.84, 0.92, 1.0) * tw * uStarsAlpha * smoothstep(0.04, 0.26, d.y);
          }
        }

        // Painterly sunlit layered clouds
        if (uCloudAlpha > 0.01 && d.y > 0.015) {
          vec2 uv = (d.xz / (d.y + 0.14)) * 1.05;
          vec2 drift = vec2(uTime * 0.015, uTime * 0.007);
          float n1 = fbm(uv + drift);
          float n2 = fbm(uv * 2.15 - drift * 1.3 + vec2(3.7, -2.1));
          float den = smoothstep(0.45, 0.72, n1 * 0.72 + n2 * 0.34);
          // Stylized crisp cloud underside shading
          float rim = clamp(0.20 + 0.80 * pow(sDot, 2.2) + (n1 - 0.5) * 0.85, 0.0, 1.0);
          vec3 cCol = mix(uCloudShade, uCloudLit, rim);
          cCol += uSunColor * pow(sDot, 8.0) * (1.0 - den * 0.45) * 0.42;
          float hFade = smoothstep(0.015, 0.15, d.y);
          col = mix(col, cCol, den * uCloudAlpha * hFade);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(420, 40, 24), mat);
  mesh.renderOrder = -20;

  function applyMood(mood) {
    uniforms.uTopColor.value.set(mood.skyTop);
    uniforms.uMidColor.value.set(mood.skyMid);
    uniforms.uHorizonColor.value.set(mood.skyHorizon);
    uniforms.uSunDir.value.set(...mood.sunDir).normalize();
    uniforms.uSunColor.value.set(mood.sunColor);
    uniforms.uSunSize.value = mood.sunSize;
    uniforms.uHaloPower.value = mood.haloPower;
    uniforms.uHaloGain.value = mood.haloGain;
    uniforms.uCloudLit.value.set(mood.cloudLit);
    uniforms.uCloudShade.value.set(mood.cloudShade);
    uniforms.uCloudAlpha.value = mood.cloudAlpha;
    uniforms.uStarsAlpha.value = mood.starsAlpha;
  }

  return { mesh, uniforms, applyMood };
}

export function createEnvironmentMap(THREE, renderer, mood) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const sky = createSkySystem(THREE);
  sky.applyMood(mood);
  envScene.add(sky.mesh);
  // Subtle warm-ground bounce hemisphere so underside chrome isn't pure black
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(400, 24),
    new THREE.MeshBasicMaterial({ color: mood.hemiGround })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -4;
  envScene.add(floor);
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  sky.mesh.geometry.dispose();
  sky.mesh.material.dispose();
  floor.geometry.dispose();
  floor.material.dispose();
  return rt;
}

export function createWaterSystem(THREE) {
  const uniforms = {
    uTime:    { value: 0 },
    uDeep:    { value: new THREE.Color(MOODS.sunset.waterDeep) },
    uShallow: { value: new THREE.Color(MOODS.sunset.waterShallow) },
    uGlint:   { value: new THREE.Color(MOODS.sunset.waterGlint) },
    uSunDir:  { value: new THREE.Vector3(...MOODS.sunset.sunDir).normalize() },
    uFogCol:  { value: new THREE.Color(MOODS.sunset.fogColor) },
    uFogDen:  { value: MOODS.sunset.fogDensity },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime, uFogDen;
      uniform vec3 uDeep, uShallow, uGlint, uSunDir, uFogCol;
      varying vec3 vWorldPos;

      float wave(vec2 p, float t) {
        return sin(p.x * 0.22 + t * 1.1) * 0.35
             + sin(p.y * 0.17 - t * 0.85 + p.x * 0.09) * 0.30
             + sin((p.x + p.y) * 0.42 + t * 1.7) * 0.18
             + sin((p.x * 0.7 - p.y) * 0.65 - t * 2.1) * 0.12;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float e = 0.4;
        float h = wave(p, uTime);
        float hx = wave(p + vec2(e, 0.0), uTime);
        float hz = wave(p + vec2(0.0, e), uTime);
        vec3 n = normalize(vec3((h - hx) * 0.85, 1.0, (h - hz) * 0.85));

        vec3 v = normalize(cameraPosition - vWorldPos);
        float fres = pow(1.0 - max(dot(v, n), 0.0), 3.2);
        vec3 base = mix(uDeep, uShallow, clamp(0.28 + h * 0.35 + fres * 0.65, 0.0, 1.0));

        // Sparkling sun glitter trail dancing right across the river surface!
        vec3 sd = normalize(uSunDir);
        vec3 hv = normalize(sd + v);
        float specSharp = pow(max(dot(n, hv), 0.0), 96.0) * 1.65;
        float specBroad = pow(max(dot(n, hv), 0.0), 16.0) * 0.36;
        vec3 col = base + uGlint * (specSharp + specBroad) + uFogCol * fres * 0.28;

        // Exponential squared fog matching scene.fog
        float dist = length(cameraPosition - vWorldPos);
        float fFactor = 1.0 - exp(-(uFogDen * dist) * (uFogDen * dist));
        col = mix(col, uFogCol, clamp(fFactor, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 1, 1), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -4.6;

  function applyMood(mood) {
    uniforms.uDeep.value.set(mood.waterDeep);
    uniforms.uShallow.value.set(mood.waterShallow);
    uniforms.uGlint.value.set(mood.waterGlint);
    uniforms.uSunDir.value.set(...mood.sunDir).normalize();
    uniforms.uFogCol.value.set(mood.fogColor);
    uniforms.uFogDen.value = mood.fogDensity;
  }

  return { mesh, uniforms, applyMood };
}

export function createRoadTexture(THREE) {
  const w = 512, h = 512;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');

  // Rich smooth stylized tarmac base (clean, high-contrast!)
  x.fillStyle = '#d4d8df';
  x.fillRect(0, 0, w, h);

  // Subtle longitudinal tire wear tracks
  const gL = x.createLinearGradient(0, 0, w, 0);
  gL.addColorStop(0.0, 'rgba(30,36,48,0.22)');
  gL.addColorStop(0.18, 'rgba(255,255,255,0.03)');
  gL.addColorStop(0.32, 'rgba(30,36,48,0.12)');
  gL.addColorStop(0.50, 'rgba(255,255,255,0.05)');
  gL.addColorStop(0.68, 'rgba(30,36,48,0.12)');
  gL.addColorStop(0.82, 'rgba(255,255,255,0.03)');
  gL.addColorStop(1.0, 'rgba(30,36,48,0.24)');
  x.fillStyle = gL; x.fillRect(0, 0, w, h);

  // Fine crisp aggregate grain
  for (let i = 0; i < 4200; i++) {
    const px = Math.random() * w;
    const py = Math.random() * h;
    const br = Math.random() > 0.5 ? 255 : 20;
    x.fillStyle = `rgba(${br},${br},${br},${Math.random() * 0.06})`;
    x.fillRect(px, py, 2, 2);
  }

  // Iconic Korean red urethane riverside bike-lane strip on right shoulder!
  x.fillStyle = '#c43e47';
  x.fillRect(w * 0.79, 0, w * 0.16, h);
  x.fillStyle = 'rgba(255,255,255,0.88)';
  x.fillRect(w * 0.778, 0, 7, h);

  // Left white shoulder line + alternating warm/white curb rumble strip
  x.fillStyle = 'rgba(255,255,255,0.88)';
  x.fillRect(w * 0.048, 0, 8, h);
  for (let ry = 0; ry < h; ry += 64) {
    x.fillStyle = (ry / 64) % 2 === 0 ? '#facc15' : '#e2e8f0';
    x.fillRect(0, ry, w * 0.032, 64);
    x.fillStyle = (ry / 64) % 2 === 0 ? '#f97316' : '#f8fafc';
    x.fillRect(w * 0.968, ry, w * 0.032, 64);
  }

  // Clean double-lane dashed divider stripes
  x.fillStyle = 'rgba(255,255,255,0.92)';
  x.fillRect(w * 0.285, 64, 9, 175);
  x.fillRect(w * 0.285, 320, 9, 175);
  // Warm golden Korean double-center marker between lane 2 & bike lane
  x.fillStyle = '#facc15';
  x.fillRect(w * 0.532, 0, 6, h);
  x.fillRect(w * 0.548, 0, 6, h);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createBoostPadTexture(THREE) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const x = c.getContext('2d');
  x.clearRect(0, 0, 256, 512);
  const bg = x.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, 'rgba(34,211,238,0.12)');
  bg.addColorStop(0.5, 'rgba(250,204,21,0.34)');
  bg.addColorStop(1, 'rgba(34,211,238,0.12)');
  x.fillStyle = bg; x.fillRect(18, 0, 220, 512);
  for (let i = 0; i < 4; i++) {
    const yy = i * 128 + 20;
    x.strokeStyle = i % 2 === 0 ? '#fde047' : '#22d3ee';
    x.lineWidth = 24; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(42, yy + 76);
    x.lineTo(128, yy + 14);
    x.lineTo(214, yy + 76);
    x.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
