// =========================================================================
// SEOUL OVERDRIVE — Procedural Web Audio Engine (Zero Audio Files!)
// Wind rush, fixie drivetrain whir, overdrive whoosh, near-miss chime, skid
// =========================================================================

export function createAudioEngine() {
  let ctx = null, master = null, muted = false;
  let windGain = null, windFilter = null;
  let chainOsc = null, chainGain = null, chainFilter = null;
  let skidGain = null, skidFilter = null;
  let unlocked = false;

  function ensure() {
    if (unlocked) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0.0 : 0.65;
    master.connect(ctx.destination);

    // Filtered white-noise buffer shared across wind, skid & burst FX
    const bufLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufLen; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.04 * w) / 1.04;
      data[i] = w * 0.55 + last * 1.4;
    }

    // Wind rush loop
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf; windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 320; windFilter.Q.value = 0.7;
    windGain = ctx.createGain(); windGain.gain.value = 0.0;
    windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
    windSrc.start();

    // Subtle crisp fixie chain/hub harmonic hum
    chainOsc = ctx.createOscillator();
    chainOsc.type = 'sawtooth'; chainOsc.frequency.value = 110;
    chainFilter = ctx.createBiquadFilter();
    chainFilter.type = 'bandpass'; chainFilter.frequency.value = 680; chainFilter.Q.value = 3.2;
    chainGain = ctx.createGain(); chainGain.gain.value = 0.0;
    chainOsc.connect(chainFilter); chainFilter.connect(chainGain); chainGain.connect(master);
    chainOsc.start();

    // Tire skid loop
    const skidSrc = ctx.createBufferSource();
    skidSrc.buffer = noiseBuf; skidSrc.loop = true;
    skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'highpass'; skidFilter.frequency.value = 1150;
    skidGain = ctx.createGain(); skidGain.gain.value = 0.0;
    skidSrc.connect(skidFilter); skidFilter.connect(skidGain); skidGain.connect(master);
    skidSrc.start();

    unlocked = true;
    return true;
  }

  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function setMuted(m) {
    muted = m;
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0.0 : 0.65, ctx.currentTime, 0.04);
  }

  function update(speedKmh, boosting, skidding, airborne) {
    if (!unlocked || !ctx || muted) return;
    const now = ctx.currentTime;
    const sNorm = Math.min(1.5, speedKmh / 95);
    windFilter.frequency.setTargetAtTime(220 + sNorm * 780 + (boosting ? 420 : 0), now, 0.08);
    windGain.gain.setTargetAtTime(Math.min(0.28, sNorm * 0.14 + (boosting ? 0.10 : 0)), now, 0.08);
    chainOsc.frequency.setTargetAtTime(75 + sNorm * 140, now, 0.06);
    chainGain.gain.setTargetAtTime(airborne || skidding ? 0.0 : Math.min(0.045, sNorm * 0.032), now, 0.06);
    skidGain.gain.setTargetAtTime(skidding && speedKmh > 12 ? 0.18 : 0.0, now, 0.05);
  }

  function playBoost() {
    if (!unlocked || muted) return;
    const now = ctx.currentTime;
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'triangle';
    o1.frequency.setValueAtTime(140, now); o1.frequency.exponentialRampToValueAtTime(520, now + 0.35);
    o2.frequency.setValueAtTime(280, now); o2.frequency.exponentialRampToValueAtTime(780, now + 0.42);
    g.gain.setValueAtTime(0.18, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600;
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(master);
    o1.start(now); o2.start(now); o1.stop(now + 0.58); o2.stop(now + 0.58);
  }

  function playNearMiss(combo = 1) {
    if (!unlocked || muted) return;
    const now = ctx.currentTime;
    const root = 523.25 * Math.pow(1.06, Math.min(10, combo));
    [root, root * 1.25].forEach((freq, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.001, now + i * 0.055);
      g.gain.linearRampToValueAtTime(0.14, now + i * 0.055 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.28);
      o.connect(g); g.connect(master);
      o.start(now + i * 0.055); o.stop(now + i * 0.055 + 0.32);
    });
  }

  function playPad() {
    if (!unlocked || muted) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(320, now); o.frequency.exponentialRampToValueAtTime(980, now + 0.22);
    g.gain.setValueAtTime(0.20, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
    o.connect(g); g.connect(master); o.start(now); o.stop(now + 0.32);
  }

  function playSmash() {
    if (!unlocked || muted) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(190, now); o.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    g.gain.setValueAtTime(0.22, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    o.connect(g); g.connect(master); o.start(now); o.stop(now + 0.18);
  }

  function playLand(hard = 1) {
    if (!unlocked || muted) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(115, now); o.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    g.gain.setValueAtTime(Math.min(0.28, 0.14 * hard), now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    o.connect(g); g.connect(master); o.start(now); o.stop(now + 0.20);
  }

  function playCrash() {
    if (!unlocked || muted) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(130, now); o.frequency.exponentialRampToValueAtTime(30, now + 0.38);
    g.gain.setValueAtTime(0.32, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    o.connect(g); g.connect(master); o.start(now); o.stop(now + 0.45);
  }

  return { unlock, setMuted, update, playBoost, playNearMiss, playPad, playSmash, playLand, playCrash };
}
