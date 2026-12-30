// Every sound is synthesised with WebAudio: no files, no samples.

const Sfx = (() => {
  let ac, out, musicBus, noiseBuf, muted = false, bpm = 122, step = 0, nextT = 0, timer = 0;
  try { muted = localStorage.getItem('dd-mute') === '1'; } catch (e) {}

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    out = ac.createGain(); out.gain.value = muted ? 0 : .8;
    out.connect(comp); comp.connect(ac.destination);
    musicBus = ac.createGain(); musicBus.gain.value = .32; musicBus.connect(out);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  // One enveloped oscillator, optional pitch slide and filter.
  function tone(f, dur, o = {}) {
    if (!ac) return;
    const t = (o.at || ac.currentTime) + (o.delay || 0), osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur * (o.slide || 1));
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || .2, t + (o.attack || .006));
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    let last = osc;
    if (o.lp) { const b = ac.createBiquadFilter(); b.type = o.ft || 'lowpass'; b.frequency.value = o.lp; b.Q.value = o.q || 1; last.connect(b); last = b; }
    if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.vib; lg.gain.value = f * .018; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur); }
    last.connect(g); g.connect(o.bus || out);
    osc.start(t); osc.stop(t + dur + .03);
  }
  function noise(dur, o = {}) {
    if (!ac) return;
    const t = (o.at || ac.currentTime) + (o.delay || 0), s = ac.createBufferSource(), g = ac.createGain(), b = ac.createBiquadFilter();
    s.buffer = noiseBuf; s.loop = true;
    b.type = o.ft || 'bandpass'; b.Q.value = o.q || 1;
    b.frequency.setValueAtTime(o.f || 2000, t);
    if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(o.vol || .2, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(b); b.connect(g); g.connect(o.bus || out);
    s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  }

  const S = {
    boom() { tone(92, 1.5, { to: 34, vol: .9, slide: .4 }); tone(184, .5, { to: 50, vol: .3, type: 'triangle' }); noise(.12, { f: 300, vol: .4, ft: 'lowpass' }); },
    clink(p = 1) { [2100, 3170, 4730].forEach((f, i) => tone(f * p, .28 - i * .06, { vol: .09 })); },
    step() { tone(1500 + Math.random() * 500, .03, { vol: .018 }); },
    grab() { tone(300, .12, { to: 620, vol: .2, type: 'triangle' }); S.clink(.8); },
    dash() { noise(.22, { f: 700, to: 3200, vol: .22 }); },
    splat() { noise(.25, { f: 900, to: 160, vol: .5, ft: 'lowpass' }); tone(170, .2, { to: 55, vol: .3 }); },
    crack() { noise(.07, { f: 4200, vol: .5, ft: 'highpass' }); tone(2600, .12, { to: 900, vol: .16, type: 'square' }); },
    shatter() { for (let i = 0; i < 15; i++) tone(1700 + Math.random() * 4600, .1 + Math.random() * .4, { vol: .07, delay: Math.random() * .38 }); noise(.35, { f: 5200, vol: .6, ft: 'highpass' }); S.boom(); },
    cash() { tone(1318, .09, { vol: .15, type: 'square', lp: 4000 }); tone(1760, .38, { vol: .15, type: 'square', lp: 4000, delay: .08 }); noise(.08, { f: 6000, vol: .12 }); },
    bell() { tone(2093, .8, { vol: .14 }); tone(4186, .4, { vol: .05 }); },
    meow() { tone(520, .55, { to: 390, vol: .22, type: 'sawtooth', lp: 1300, q: 5, attack: .09, vib: 7 }); tone(780, .2, { to: 960, vol: .08, type: 'triangle' }); },
    bubbles() { for (let i = 0; i < 6; i++) tone(350 + Math.random() * 700, .09, { to: 1400, vol: .07, delay: i * .09 }); },
    horn() { [0, .17, .3].forEach((d, i) => [466, 470, 587, 698].forEach(f => tone(f, i === 2 ? .55 : .12, { type: 'sawtooth', vol: .07, delay: d, lp: 3500 }))); },
    scratch() { noise(.13, { f: 500, to: 3500, vol: .6, q: 3 }); noise(.22, { f: 3800, to: 300, vol: .6, q: 3, delay: .13 }); },
    sad() { [[659, 0, .5], [622, .5, .5], [587, 1, .5], [554, 1.5, 1.5]].forEach(([f, d, l]) => { tone(f, l, { type: 'sawtooth', vol: .1, lp: 1900, delay: d, attack: .1, vib: 6 }); tone(f / 2, l, { type: 'triangle', vol: .08, delay: d, attack: .08 }); }); },
    rage() { tone(210, .5, { to: 120, type: 'sawtooth', vol: .22, lp: 900 }); tone(215, .5, { to: 118, type: 'square', vol: .1, lp: 700 }); },
    flash() { noise(.05, { f: 7000, vol: .3, ft: 'highpass' }); tone(3800, .1, { to: 7000, vol: .03 }); },
    bonk() { tone(410, .22, { to: 150, vol: .45, type: 'triangle' }); noise(.04, { f: 1400, vol: .3 }); },
    opa() { [196, 247, 294, 392].forEach(f => tone(f, .75, { to: f * 1.12, type: 'sawtooth', vol: .08, lp: 1000, q: 4, attack: .05, vib: 5 })); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .3, { vol: .16, type: 'triangle', delay: i * .1 })); },
    swap() { tone(660, .06, { vol: .12, type: 'triangle' }); tone(990, .08, { vol: .1, type: 'triangle', delay: .05 }); },
    talk(p = 1) { const n = 4 + (Math.random() * 4 | 0); for (let i = 0; i < n; i++) tone((190 + Math.random() * 130) * p, .065, { type: 'square', vol: .045, lp: 1500, delay: i * .072 }); }
  };

  // Hold music, but the caller is a plate. I-vi-ii-V with a walking bass.
  const CH = [[48, 52, 55, 59], [45, 48, 52, 55], [50, 53, 57, 60], [43, 47, 50, 53]];
  const LEAD = [76, 0, 79, 76, 0, 74, 72, 0, 0, 72, 76, 0, 79, 0, 81, 79, 77, 0, 81, 77, 0, 76, 74, 0, 71, 0, 74, 77, 0, 79, 0, 0];
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  function schedule() {
    if (!ac || ac.state !== 'running') return;
    if (nextT < ac.currentTime) nextT = ac.currentTime + .05;
    while (nextT < ac.currentTime + .22) {
      const c = CH[(step >> 3) % 4], s = step % 8, e = 30 / bpm, bus = musicBus, at = nextT + (step % 2 ? e * .24 : 0);
      if (s % 2 === 0) tone(hz(c[[0, 2, 1, 2][s / 2]] - 12), e * 1.7, { at, bus, vol: .5, type: 'triangle', lp: 600 });
      if (s % 4 === 2) c.forEach(n => tone(hz(n + 12), .13, { at, bus, vol: .1, type: 'square', lp: 1700 }));
      noise(s % 4 === 2 ? .09 : .03, { at, bus, f: s % 4 === 2 ? 2500 : 8000, vol: s % 4 === 2 ? .2 : .1, ft: 'highpass' });
      const l = LEAD[step % 32];
      if (l && (step >> 5) % 2) tone(hz(l), e * 1.5, { at, bus, vol: .15, type: 'triangle', vib: 5 });
      step++; nextT += e;
    }
  }

  return {
    init, ...S,
    music(on, tempo) { if (tempo) bpm = tempo; clearInterval(timer); timer = 0; if (on) timer = setInterval(schedule, 60); },
    duck(sec) { if (!ac) return; const g = musicBus.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(.0001, t); g.setValueAtTime(.0001, t + sec); g.linearRampToValueAtTime(.32, t + sec + .6); },
    toggle() { muted = !muted; if (out) out.gain.value = muted ? 0 : .8; try { localStorage.setItem('dd-mute', muted ? '1' : '0'); } catch (e) {} return muted; },
    get muted() { return muted; }
  };
})();
