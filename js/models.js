// Everything you can see, built from primitives. No downloaded models.

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

const ramp = (() => {
  const t = new THREE.DataTexture(new Uint8Array([150, 205, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
const matCache = {};
function toon(color, extra) {
  if (extra) return new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...extra });
  return matCache[color] || (matCache[color] = new THREE.MeshToonMaterial({ color, gradientMap: ramp }));
}
// Ink outline: the same shape again, pushed out along its normals and drawn inside out.
const inkMats = {};
function ink(w) {
  if (inkMats[w]) return inkMats[w];
  const m = new THREE.MeshBasicMaterial({ color: PAL.ink, side: THREE.BackSide });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${w.toFixed(4)};`); };
  m.customProgramCacheKey = () => 'ink' + w;
  return inkMats[w] = m;
}
function mesh(geo, color, x = 0, y = 0, z = 0, line = 0) {
  const m = new THREE.Mesh(geo, color && color.isMaterial ? color : toon(color));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  if (line) { const o = new THREE.Mesh(geo, ink(line)); o.userData.ink = true; m.add(o); }
  return m;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, s = 24) => new THREE.CylinderGeometry(a, b, h, s);
const ball = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
const pill = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
const donut = (r, t, a = 10, b = 28, arc) => new THREE.TorusGeometry(r, t, a, b, arc);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.redraw = d => { g.clearRect(0, 0, w, h); d(g, w, h); t.needsUpdate = true; };
  return t;
}

/* ---------- food ---------- */
function makeFood(type) {
  const g = new THREE.Group(), L = .018, add = (...a) => { const m = mesh(...a); g.add(m); return m; };
  if (type === 'burger') {
    add(cyl(.3, .27, .1), 0xe2a04f, 0, .05, 0, L); add(cyl(.33, .33, .05, 9), PAL.grass, 0, .12, 0);
    add(cyl(.31, .31, .1), 0x6b3420, 0, .18, 0, L);
    const ch = add(box(.47, .025, .47), 0xffc22e, 0, .245, 0); ch.rotation.y = .5;
    const top = add(new THREE.SphereGeometry(.32, 22, 10, 0, 7, 0, Math.PI / 2), 0xe2a04f, 0, .26, 0, L); top.scale.y = .8;
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .06 + i * .02; add(ball(.02, 6, 5), PAL.cream, Math.cos(a) * r, .26 + Math.sqrt(.1 - r * r) * .8, Math.sin(a) * r); }
  } else if (type === 'spaghetti') {
    for (let i = 0; i < 11; i++) { const m = add(donut(rand(.12, .25), .03, 6, 18), 0xffd36b, rand(-.06, .06), .06 + i * .02, rand(-.06, .06)); m.rotation.set(Math.PI / 2 + rand(-.4, .4), rand(-.4, .4), 0); }
    add(ball(.17), 0xc22a1c, 0, .26, 0).scale.y = .5;
    add(ball(.1), 0x6b3420, .06, .36, .03, L); add(ball(.09), 0x6b3420, -.1, .33, .05, L); add(ball(.08), 0x6b3420, 0, .32, -.12, L);
  } else if (type === 'pizza') {
    const s = new THREE.Shape(); s.moveTo(0, .42); s.lineTo(-.32, -.3); s.quadraticCurveTo(0, -.42, .32, -.3); s.closePath();
    const m = add(new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }), 0xffc845, 0, .1, 0, L); m.rotation.x = -Math.PI / 2;
    const cr = add(pill(.055, .56), 0xd08a3c, 0, .11, .34, L); cr.rotation.z = Math.PI / 2;
    [[0, .12], [-.12, .2], [.13, .22], [.02, -.1]].forEach(([x, z]) => add(cyl(.075, .075, .03), 0xc22a1c, x, .16, z));
  } else if (type === 'pancakes') {
    for (let i = 0; i < 5; i++) add(cyl(.31, .31, .07), i % 2 ? 0xe6a851 : 0xd48e35, rand(-.03, .03), .04 + i * .078, rand(-.03, .03), L);
    add(cyl(.2, .24, .025, 11), 0x9a4f12, 0, .4, 0); const b = add(box(.13, .07, .13), 0xfff0a0, 0, .44, 0, L); b.rotation.y = .6;
  } else if (type === 'jello') {
    const jm = toon(0x3ecf5a, { transparent: true, opacity: .85 });
    const j = add(cyl(.2, .32, .4, 10), jm, 0, .2, 0); j.castShadow = true;
    add(ball(.05), 0xffffff, -.09, .28, .24); add(ball(.05), 0xffffff, .09, .28, .24);
    add(ball(.026), PAL.ink, -.09, .28, .285); add(ball(.026), PAL.ink, .09, .28, .285);
    add(ball(.07), 0xd8202f, 0, .45, 0, L);
  } else if (type === 'pea') {
    add(ball(.085), 0x55b52c, 0, .09, 0, L);
    const s = add(donut(.24, .016, 6, 24, 3.6), 0x7a1f3a, 0, .015, 0); s.rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) add(cyl(.025, .025, .012), 0x7a1f3a, .27 * Math.cos(-i * .3 - .5), .01, .27 * Math.sin(-i * .3 - .5));
  } else if (type === 'water') {
    add(cyl(.17, .14, .42), toon(0xbfeaff, { transparent: true, opacity: .55 }), 0, .21, 0); add(cyl(.145, .125, .3), 0x58b9e8, 0, .17, 0);
    [[-.05, .33, .02], [.06, .34, -.03]].forEach(p => { const i = add(box(.09, .09, .09), 0xf2fbff, ...p); i.rotation.set(.4, .7, .2); });
    const st = add(cyl(.018, .018, .5, 8), PAL.tomato, .07, .4, 0); st.rotation.z = -.3;
    [-.24, 0, .24].forEach((x, i) => { const f = add(new THREE.ConeGeometry(.06, .16, 8), 0xff7a1a, x, .08, i === 1 ? .24 : .1); f.castShadow = false; });
  }
  return g;
}

/* ---------- the plate: our hero ---------- */
const PR = .62;
const MOUTHS = {
  smile: g => { g.beginPath(); g.arc(64, 26, 34, .25, Math.PI - .25); g.stroke(); },
  yell: g => { g.beginPath(); g.ellipse(64, 60, 27, 38, 0, 0, 7); g.fill(); g.fillStyle = '#e8545a'; g.beginPath(); g.ellipse(64, 80, 17, 14, 0, 0, 7); g.fill(); },
  flat: g => { g.beginPath(); g.moveTo(34, 56); g.lineTo(94, 56); g.stroke(); },
  cry: g => { g.beginPath(); g.moveTo(26, 66); for (let i = 1; i < 7; i++) g.lineTo(26 + i * 12.5, i % 2 ? 48 : 66); g.stroke(); },
  grit: g => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(24, 34, 80, 42, 12); g.fill(); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(24, 55); g.lineTo(104, 55); [44, 64, 84].forEach(x => { g.moveTo(x, 34); g.lineTo(x, 76); }); g.stroke(); }
};
const mouthTex = {};
for (const k in MOUTHS) mouthTex[k] = canvasTex(128, 128, g => { g.lineWidth = 10; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#2a1512'; MOUTHS[k](g); });

function plateArt(p) {
  return (g, w) => {
    const c = w / 2;
    g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, w);
    g.strokeStyle = p.color; g.lineWidth = w * .055; g.beginPath(); g.arc(c, c, w * .425, 0, 7); g.stroke();
    g.lineWidth = w * .012; g.beginPath(); g.arc(c, c, w * .36, 0, 7); g.stroke();
    g.fillStyle = '#fffdf6';
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; g.beginPath(); g.arc(c + Math.cos(a) * w * .425, c + Math.sin(a) * w * .425, w * .013, 0, 7); g.fill(); }
    if (p.dirty) p.stains.forEach(([a, r, s, col]) => {
      g.fillStyle = col; const x = c + Math.cos(a) * r * w, y = c + Math.sin(a) * r * w;
      g.beginPath(); g.arc(x, y, s * w, 0, 7); g.arc(x + s * w, y + s * w * .7, s * w * .6, 0, 7); g.arc(x - s * w * .9, y + s * w, s * w * .4, 0, 7); g.fill();
    });
    g.strokeStyle = '#2a1512'; g.lineJoin = 'round';
    p.cracks.forEach(cr => {
      let x = c + Math.cos(cr.a) * w * .5, y = c + Math.sin(cr.a) * w * .5;
      g.lineWidth = w * .016; g.beginPath(); g.moveTo(x, y);
      cr.j.forEach((j, i) => { const r = w * (.5 - (i + 1) * .085), a = cr.a + j; x = c + Math.cos(a) * r; y = c + Math.sin(a) * r; g.lineTo(x, y); });
      g.stroke();
      g.lineWidth = w * .009; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cr.j[0] * w * .3, y + cr.j[1] * w * .3); g.stroke();
    });
  };
}
const plateGeo = (() => {
  const g = new THREE.LatheGeometry([[0, -.04], [.3, -.05], [.36, -.02], [.6, .06], [.62, .09], [.6, .115], [.42, .045], [.36, .015], [0, .01]].map(p => new THREE.Vector2(...p)), 44);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / (2 * PR) + .5, .5 - pos.getZ(i) / (2 * PR));
  return g;
})();

function makePlateModel(p) {
  const root = new THREE.Group(), body = new THREE.Group(), disc = new THREE.Group();
  p.tex = canvasTex(256, 256, plateArt(p));
  const dish = mesh(plateGeo, new THREE.MeshToonMaterial({ map: p.tex, gradientMap: ramp, side: THREE.DoubleSide }), 0, 0, 0, .03);
  disc.add(dish); body.add(disc); root.add(body);
  const eyes = [-1, 1].map(s => {
    const e = new THREE.Group(); e.add(mesh(ball(.15), 0xffffff, 0, 0, 0, .02));
    const pu = mesh(ball(.078), new THREE.MeshBasicMaterial({ color: 0x1a0c0a })); pu.scale.setScalar(1); e.add(pu);
    const lid = mesh(new THREE.SphereGeometry(.158, 18, 8, 0, 7, 0, 1.2), new THREE.MeshToonMaterial({ color: p.color, gradientMap: ramp })); lid.visible = false; e.add(lid);
    disc.add(e); return { g: e, pu, lid, s };
  });
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(.34, .34), new THREE.MeshBasicMaterial({ map: mouthTex.smile, transparent: true, depthWrite: false }));
  disc.add(mouth);
  const legs = [-1, 1].map(s => {
    const l = new THREE.Group(); l.position.set(s * .2, .42, 0);
    l.add(mesh(cyl(.045, .045, .36, 8), PAL.ink, 0, -.18, 0));
    const shoe = mesh(pill(.1, .14), new THREE.MeshToonMaterial({ color: p.color, gradientMap: ramp }), 0, -.33, .07, .018); shoe.rotation.x = Math.PI / 2; l.add(shoe);
    const sole = mesh(box(.2, .05, .34), 0xffffff, 0, -.41, .07); l.add(sole);
    root.add(l); return l;
  });
  const hands = [-1, 1].map(s => { const h = mesh(ball(.1), 0xffffff, s * .72, .6, .1, .018); root.add(h); return h; });
  const holder = new THREE.Group(); disc.add(holder);
  return { root, body, disc, eyes, mouth, legs, hands, holder, look: V3(0, 0, 0), lookV: V3(0, 0, 0) };
}

/* ---------- people ---------- */
const LOOK = {
  brenda:    { skin: 0xffd2b0, shirt: 0xe86a9a, hair: 0xf0cd6a },
  chad:      { skin: 0xd99a6a, shirt: 0x222831, hair: 0x4a2a16, arm: .19, wide: 1.25 },
  kaylee:    { skin: 0xf3c19c, shirt: 0xb48af0, hair: 0xff7fb0 },
  nana:      { skin: 0xf0c8a8, shirt: 0x7fb7a4, hair: 0xe9e9ee },
  kevin:     { skin: 0xe9b58f, shirt: 0x4b5a70, hair: 0x33261f },
  greg:      { skin: 0xffd9c2, shirt: 0x8fd0ff, hair: 0x9a5a2a, baby: true },
  raccoon:   { skin: 0x8c9099, shirt: 0xb98d55, hair: 0x4b4e57 },
  stavros:   { skin: 0xd6a274, shirt: 0x23242c, hair: 0x26201e },
  inspector: { skin: 0x9c6844, shirt: 0xf5f5f5, hair: 0x1c1512 },
  chef:      { skin: 0xffb59a, shirt: 0xffffff, hair: 0x8a3a1a }
};
const faceCache = {};
function faceTex(kind, mood) {
  const key = kind + mood;
  return faceCache[key] || (faceCache[key] = canvasTex(256, 256, g => {
    g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#2a1512';
    const mad = mood === 'mad', eat = mood === 'eat', yum = mood === 'yum';
    if (kind === 'raccoon') { g.fillStyle = '#33353c'; g.beginPath(); g.ellipse(74, 104, 48, 34, .35, 0, 7); g.ellipse(182, 104, 48, 34, -.35, 0, 7); g.fill(); }
    for (const s of [-1, 1]) {
      const x = 128 + s * 50;
      if (yum) { g.lineWidth = 12; g.strokeStyle = kind === 'raccoon' ? '#fff' : '#2a1512'; g.beginPath(); g.arc(x, 112, 20, Math.PI + .3, -.3); g.stroke(); g.strokeStyle = '#2a1512'; }
      else {
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, 104, 26, eat ? 33 : 28, 0, 0, 7); g.fill(); g.lineWidth = 5; g.stroke();
        g.fillStyle = '#2a1512'; g.beginPath(); g.arc(x - s * (eat ? 6 : 3), eat ? 114 : 106, eat ? 9 : 13, 0, 7); g.fill();
      }
      if (kind !== 'raccoon') {
        g.lineWidth = kind === 'stavros' || kind === 'chef' ? 18 : 10; g.beginPath();
        const tilt = mad ? 16 : kind === 'brenda' ? 10 : kind === 'chef' ? 14 : -4;
        g.moveTo(x - s * 26, 66 + tilt); g.lineTo(x + s * 24, 66 - tilt); g.stroke();
      }
    }
    if (kind === 'kaylee' || kind === 'greg') { g.fillStyle = 'rgba(255,90,120,.45)'; g.beginPath(); g.arc(50, 156, 20, 0, 7); g.arc(206, 156, 20, 0, 7); g.fill(); }
    if (kind === 'nana' || kind === 'kevin') { g.lineWidth = 8; g.strokeStyle = kind === 'nana' ? '#c9962a' : '#2a1512'; g.beginPath(); g.arc(78, 104, 38, 0, 7); g.moveTo(216, 104); g.arc(178, 104, 38, 0, 7); g.moveTo(116, 104); g.lineTo(140, 104); g.stroke(); }
    g.strokeStyle = g.fillStyle = '#2a1512'; g.lineWidth = 11;
    if (eat) { g.fillStyle = '#6a1420'; g.beginPath(); g.ellipse(128, 188, 46, 44, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(102, 148, 52, 15); g.fillStyle = '#ff7d8a'; g.beginPath(); g.ellipse(128, 214, 28, 16, 0, 0, 7); g.fill(); }
    else if (mad) { g.fillStyle = '#6a1420'; g.beginPath(); g.moveTo(78, 206); g.quadraticCurveTo(128, 138, 178, 206); g.closePath(); g.fill(); g.stroke(); }
    else if (yum) { g.fillStyle = '#6a1420'; g.beginPath(); g.moveTo(78, 168); g.quadraticCurveTo(128, 236, 178, 168); g.closePath(); g.fill(); g.stroke(); }
    else { g.beginPath(); if (kind === 'brenda' || kind === 'inspector' || kind === 'chef') { g.arc(128, 214, 34, Math.PI + .5, -.5); } else { g.arc(128, 158, 34, .5, Math.PI - .5); } g.stroke(); }
    if (kind === 'stavros' || kind === 'chef') { g.fillStyle = kind === 'chef' ? '#8a3a1a' : '#26201e'; g.beginPath(); g.moveTo(128, 146); g.quadraticCurveTo(190, 130, 202, 172); g.quadraticCurveTo(160, 176, 128, 158); g.quadraticCurveTo(96, 176, 54, 172); g.quadraticCurveTo(66, 130, 128, 146); g.fill(); }
    if (kind === 'chad') { g.lineWidth = 5; g.beginPath(); g.moveTo(112, 238); g.lineTo(144, 238); g.stroke(); }
  }));
}

function makePerson(kind) {
  const k = LOOK[kind], root = new THREE.Group(), L = .028, baby = k.baby, w = k.wide || 1;
  const body = new THREE.Group(); root.add(body);
  const torso = mesh(pill(.4, .5), k.shirt, 0, 1.12, 0, L); torso.scale.set(w, 1, .85); body.add(torso);
  const head = new THREE.Group(); head.position.set(0, 2.05, 0); body.add(head);
  const hr = baby ? .66 : .54;
  head.add(mesh(ball(hr, 26, 20), k.skin, 0, 0, 0, L));
  const face = new THREE.Mesh(new THREE.SphereGeometry(hr * 1.015, 24, 18, Math.PI / 2 - .85, 1.7, .72, 1.7), new THREE.MeshBasicMaterial({ map: faceTex(kind, 'ok'), transparent: true }));
  head.add(face);
  if (kind !== 'raccoon' && !baby) [-1, 1].forEach(s => head.add(mesh(ball(.11), k.skin, s * hr * .98, -.02, 0, .02)));
  const nose = mesh(ball(kind === 'raccoon' ? .075 : .085), kind === 'raccoon' ? 0x1a1a1f : k.skin, 0, -.07, hr + .02, .015); head.add(nose);
  const arms = [-1, 1].map(s => {
    const a = new THREE.Group(); a.position.set(s * .43 * w, 1.48, 0); const r = k.arm || .115;
    const bare = kind === 'chad' || baby;
    a.add(mesh(pill(r, .5), bare ? k.skin : k.shirt, 0, -.3, 0, .022)); a.add(mesh(ball(r * 1.15), k.skin, 0, -.66, 0, .022));
    a.rotation.z = s * .22; body.add(a); return a;
  });
  const legs = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(s * .2, .72, 0); l.add(mesh(cyl(.13, .12, .6, 12), kind === 'chad' ? k.skin : 0x35303a, 0, -.32, 0)); l.add(mesh(box(.24, .14, .38), PAL.ink, 0, -.65, .06)); root.add(l); return l; });
  const fork = new THREE.Group(); fork.add(mesh(cyl(.022, .022, .5, 8), PAL.chrome, 0, .1, 0)); fork.add(mesh(box(.15, .05, .03), PAL.chrome, 0, .36, 0));
  [-.06, 0, .06].forEach(x => fork.add(mesh(box(.022, .16, .025), PAL.chrome, x, .46, 0)));
  fork.position.set(0, -.68, .02); fork.rotation.x = Math.PI * .85; fork.visible = false; arms[1].add(fork);

  const H = (geo, col, x, y, z, line = .022) => { const m = mesh(geo, col, x, y, z, line); head.add(m); return m; };
  const cap = (col, s = 1.07, cut = 1.45) => { const m = H(new THREE.SphereGeometry(hr * s, 24, 12, 0, 7, 0, cut), col, 0, .03, -.05); m.rotation.x = -.35; return m; };
  if (kind === 'brenda') { cap(k.hair, 1.12, 1.6); H(ball(.3), k.hair, -.42, -.05, -.18); H(ball(.3), k.hair, .42, -.05, -.18); const b = H(ball(.34), k.hair, .12, .42, .18); b.scale.set(1.25, .5, .8); b.rotation.z = -.3; for (let i = 0; i < 5; i++) { const c = H(new THREE.ConeGeometry(.12, .42, 7), 0xb98a35, (i - 2) * .17, .38, -.42); c.rotation.x = -1; } }
  if (kind === 'chad') { cap(k.hair, 1.05, 1.1); H(cyl(hr * 1.03, hr * 1.05, .13), PAL.tomato, 0, .2, 0); head.scale.setScalar(.88); }
  if (kind === 'kaylee') { cap(k.hair, 1.09); H(ball(.24), k.hair, -.4, .48, -.05); H(ball(.24), k.hair, .4, .48, -.05); const ph = new THREE.Group(); ph.add(mesh(box(.26, .46, .05), 0x1a1a22, 0, 0, 0, .015)); ph.add(mesh(cyl(.04, .04, .03), 0x7fd4ff, .06, .14, -.03)); ph.position.set(0, -.8, .1); arms[0].add(ph); }
  if (kind === 'nana') { cap(k.hair, 1.1); H(ball(.27), k.hair, 0, .62, -.12); body.scale.setScalar(.9); [...Array(7)].forEach((_, i) => body.add(mesh(ball(.05), PAL.cream, (i - 3) * .09, 1.58 - Math.abs(i - 3) * -.02, .32))); }
  if (kind === 'kevin') { cap(k.hair, 1.05, 1.25); body.add(mesh(box(.3, .42, .06), 0xffffff, 0, 1.38, .32)); const t = mesh(new THREE.ConeGeometry(.09, .5, 4), PAL.tomato, 0, 1.3, .39); body.add(t); }
  if (baby) { torso.scale.set(.85, .7, .8); const c = H(donut(.12, .035, 8, 18, 4.6), k.hair, 0, hr + .08, 0); c.rotation.z = .5; body.add(mesh(cyl(.32, .32, .04), 0xffffff, 0, 1.4, .3)).rotation.x = 0; }
  if (kind === 'raccoon') {
    [-1, 1].forEach(s => { const e = H(ball(.2), k.hair, s * .38, .45, 0); e.scale.z = .5; });
    H(cyl(.62, .62, .05), 0x6a4a28, 0, .4, 0); H(cyl(.34, .4, .34), 0x6a4a28, 0, .58, 0); H(cyl(.405, .405, .08), PAL.ink, 0, .48, 0, 0);
    [1.5, 1.2, .9].forEach(y => body.add(mesh(ball(.05), 0x5a3a18, .06, y, .36)));
    for (let i = 0; i < 5; i++) { const t = mesh(cyl(.13, .13, .16), i % 2 ? 0x33353c : 0x9ea2ab, 0, .75 + i * .11, -.45 - i * .1); t.rotation.x = -.7; body.add(t); }
  }
  if (kind === 'stavros') { cap(k.hair, 1.05, 1.15); body.add(mesh(box(.3, .5, .06), 0xffffff, 0, 1.32, .32)); [-1, 1].forEach(s => { const b = mesh(new THREE.ConeGeometry(.1, .17, 4), PAL.tomato, s * .09, 1.56, .38); b.rotation.z = s * Math.PI / 2; body.add(b); }); body.add(mesh(ball(.08), PAL.pink, -.27, 1.45, .32, .015)); }
  if (kind === 'inspector') { H(cyl(.64, .64, .05), 0x2c3a55, 0, .3, .05); H(cyl(.42, .5, .3), 0x2c3a55, 0, .46, 0); const cb = mesh(box(.42, .56, .04), PAL.wood, 0, -.72, .2, .015); cb.add(mesh(box(.34, .44, .02), 0xffffff, 0, -.02, .03)); arms[0].add(cb); body.add(mesh(box(.1, .5, .05), PAL.ink, 0, 1.33, .33)); }
  if (kind === 'chef') { H(cyl(.5, .46, .34), 0xffffff, 0, .52, 0); [[-.27, 0], [.27, 0], [0, .2], [0, -.2]].forEach(([x, z]) => H(ball(.32), 0xffffff, x, .8, z)); body.add(mesh(box(.5, .08, .1), PAL.tomato, 0, 1.6, .32)); }
  return { root, body, head, face, arms, legs, fork, kind, mood(m) { if (this.m !== m) { this.m = m; face.material.map = faceTex(kind, m); } } };
}

/* ---------- villains ---------- */
function makeCat() {
  const g = new THREE.Group(), O = 0xf08a2c, L = .022;
  const body = mesh(pill(.27, .5), O, 0, .52, 0, L); body.rotation.x = Math.PI / 2; g.add(body);
  [-.18, .02, .22].forEach(z => { const s = mesh(donut(.272, .022, 6, 20, Math.PI), 0xb55a12, 0, .52, z - .05); g.add(s); });
  const head = new THREE.Group(); head.position.set(0, .82, .48); g.add(head);
  const hd = mesh(ball(.31), O, 0, 0, 0, L); hd.scale.set(1.12, .92, .9); head.add(hd);
  [-1, 1].forEach(s => {
    const e = mesh(new THREE.ConeGeometry(.12, .24, 4), O, s * .2, .3, 0, L); e.rotation.z = -s * .2; head.add(e);
    head.add(mesh(ball(.095), 0xe9ff7a, s * .13, .04, .22, .012)); const p = mesh(ball(.05), 0x15100a, s * .125, .035, .295); p.scale.set(.55, 1.3, .6); head.add(p);
  });
  head.add(mesh(ball(.12), 0xffe3c0, 0, -.1, .22)); head.add(mesh(ball(.035), PAL.pink, 0, -.05, .34));
  const legs = [[-.15, .24], [.15, .24], [-.15, -.24], [.15, -.24]].map(([x, z]) => { const l = new THREE.Group(); l.position.set(x, .4, z); l.add(mesh(cyl(.07, .075, .4, 10), O, 0, -.2, 0, .015)); g.add(l); return l; });
  const tail = new THREE.Group(); tail.position.set(0, .62, -.45); for (let i = 0; i < 6; i++) tail.add(mesh(ball(.085), i === 5 ? 0xffe3c0 : O, 0, i * .13, -.05 - Math.sin(i * .6) * .1, .014)); g.add(tail);
  return { root: g, head, legs, tail };
}
function makeRoomba() {
  const g = new THREE.Group();
  g.add(mesh(cyl(.58, .62, .22, 32), 0x30343c, 0, .16, 0, .028)); g.add(mesh(cyl(.46, .46, .04, 32), 0x4b515c, 0, .28, 0));
  const eye = mesh(cyl(.1, .1, .05), new THREE.MeshBasicMaterial({ color: 0xff2a1a }), 0, .31, .2); g.add(eye);
  const kn = new THREE.Group(); const s = new THREE.Shape(); s.moveTo(0, -.09); s.lineTo(.62, -.09); s.quadraticCurveTo(.86, -.02, .92, .1); s.lineTo(0, .1); s.closePath();
  const bl = mesh(new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: false }), 0xeef4f7, 0, 0, 0, .02); kn.add(bl);
  kn.add(mesh(box(.42, .15, .1), 0x3b1f12, -.2, 0, .015, .018)); kn.position.set(0, .4, .35); kn.rotation.y = -Math.PI / 2; g.add(kn);
  [-.05, .16].forEach(z => g.add(mesh(box(.5, .06, .1), 0xb9bec7, 0, .42, z)));
  return { root: g, eye };
}

/* ---------- the diner ---------- */
function sign(w, h, W, H, draw, glow) {
  const t = canvasTex(W, H, draw); if (draw.length) document.fonts.load('40px Shrikhand').then(() => t.redraw(draw)).catch(() => {});
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow ? new THREE.MeshBasicMaterial({ map: t, transparent: true }) : new THREE.MeshToonMaterial({ map: t, gradientMap: ramp, transparent: true }));
  m.tex = t; return m;
}
const MEME = 'Impact, "Anton", "Arial Narrow Bold", sans-serif';
function poster(bg, fg, lines) {
  return (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const s = Math.min(70, (h - 60) / lines.length * .85); lines.forEach((l, i) => { g.font = `${s}px ${MEME}`; g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * s * 1.15, w - 56); }); };
}

const ROOM = { x: 11, z: 7 };
const TABLES = [[-6, -.9], [0, -.9], [6, -.9], [-6, 3.7], [0, 3.7], [6, 3.7]];
const PASS_X = [-3.3, -1.1, 1.1, 3.3];
const SPA = { x: 9.2, z: -4.6 };

function buildDiner(scene) {
  const g = new THREE.Group(); scene.add(g);
  const add = (...a) => { const m = mesh(...a); g.add(m); return m; };
  const floor = canvasTex(1024, 1024, (c, w) => { const n = 8, s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = (i + j) % 2 ? '#fff3d0' : '#7fcdb8'; c.fillRect(i * s, j * s, s, s); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(i * s, j * s, s, 5); } });
  floor.wrapS = floor.wrapT = THREE.RepeatWrapping; floor.repeat.set(2.75, 1.75);
  const fl = add(new THREE.PlaneGeometry(22, 14), new THREE.MeshToonMaterial({ map: floor, gradientMap: ramp })); fl.rotation.x = -Math.PI / 2; fl.castShadow = false;
  add(box(22.6, .5, 14.6), PAL.deep, 0, -.27, 0).castShadow = false;
  // walls: butter over tomato, chrome strip between
  add(box(22.6, 5.6, .3), PAL.butter, 0, 2.8, -7.15); add(box(22, 1.3, .1), PAL.tomato, 0, .65, -6.98); add(box(22, .1, .14), PAL.chrome, 0, 1.35, -6.97);
  [-1, 1].forEach(s => { add(box(.3, 5.6, 6.6), PAL.butter, s * 11.15, 2.8, -3.8); add(box(.1, 1.3, 6.6), PAL.tomato, s * 10.97, .65, -3.8); add(box(.14, .1, 6.6), PAL.chrome, s * 10.96, 1.35, -3.8); });
  add(box(22.6, .16, .4), PAL.tomato, 0, 5.65, -7.15);
  // pass window + counter
  add(box(9.6, 2.1, .12), 0x5b2016, 0, 3.05, -6.96); add(box(9.9, .16, .4), PAL.chrome, 0, 4.15, -6.9); [-4.88, 4.88].forEach(x => add(box(.16, 2.2, .4), PAL.chrome, x, 3.05, -6.9));
  add(box(9.6, 1.15, 1.3), PAL.tomato, 0, .57, -6.2); add(box(9.9, .12, 1.5), PAL.chrome, 0, 1.2, -6.15, .02);
  for (let i = 0; i < 13; i++) add(box(.06, 1, .04), PAL.deep, -4.5 + i * .75, .55, -5.53);
  const lamps = PASS_X.map(x => { add(cyl(.02, .02, .9, 6), PAL.ink, x, 3.65, -6.1); const l = add(new THREE.ConeGeometry(.36, .36, 20, 1, true), new THREE.MeshToonMaterial({ color: PAL.mustard, gradientMap: ramp, side: THREE.DoubleSide }), x, 3.1, -6.1); return l; });
  const spots = PASS_X.map(x => { const r = new THREE.Mesh(new THREE.RingGeometry(.58, .74, 32), new THREE.MeshBasicMaterial({ color: PAL.tomato, transparent: true, opacity: .25 })); r.rotation.x = -Math.PI / 2; r.position.set(x, .02, -4.75); g.add(r); return r; });
  // tables with a booth-red stool for each guest
  const tables = TABLES.map(([x, z]) => {
    add(cyl(1.08, 1.08, .1, 36), PAL.cream, x, 1.1, z, .025); add(cyl(1.1, 1.1, .055, 36), PAL.chrome, x, 1.08, z);
    add(cyl(.1, .1, 1.05), PAL.chrome, x, .52, z); add(cyl(.5, .56, .08), PAL.chrome, x, .05, z);
    add(cyl(.42, .38, .16), PAL.tomato, x, .66, z - 1.42, .02); add(cyl(.07, .07, .6), PAL.chrome, x, .3, z - 1.42);
    const shaker = add(cyl(.07, .09, .24), 0xffffff, x - .75, 1.27, z - .1); shaker.add(mesh(cyl(.05, .075, .07), PAL.chrome, 0, .15, 0));
    const k = add(cyl(.075, .1, .34), 0xc4161c, x - .62, 1.32, z - .36, .012); k.add(mesh(new THREE.ConeGeometry(.05, .14, 10), 0xffffff, 0, .24, 0));
    return { x, z, guest: null, plate: null };
  });
  // the dish spa
  const spa = new THREE.Group(); spa.position.set(SPA.x, 0, SPA.z); g.add(spa);
  spa.add(mesh(cyl(1.25, 1.15, .8, 32), PAL.teal, 0, .4, 0, .03)); spa.add(mesh(donut(1.22, .11, 10, 36), PAL.cream, 0, .82, 0)); spa.children[1].rotation.x = Math.PI / 2;
  const water = mesh(cyl(1.13, 1.13, .04, 32), 0x7fdcff, 0, .74, 0); spa.add(water);
  const foam = [...Array(12)].map((_, i) => { const m = mesh(ball(rand(.12, .26)), 0xffffff, Math.cos(i * .52) * .85, .82, Math.sin(i * .52) * .85); m.castShadow = false; spa.add(m); return m; });
  const spaSign = sign(2.5, 1, 512, 205, (c, w, h) => { c.fillStyle = '#1f7a74'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 40); c.fill(); c.fillStyle = '#fff6dd'; c.textAlign = 'center'; c.font = '92px Shrikhand, Georgia, serif'; c.fillText('Dish spa', w / 2, 102, 460); c.font = '30px Rubik, sans-serif'; c.fillText('self care for ceramics', w / 2, 160, 440); });
  spaSign.position.set(9.2, 3.2, -6.95); g.add(spaSign);
  // rack where clean plates hang out
  add(box(1.7, .12, 5.2), PAL.teal, -9.7, .06, -3.6); [-6.1, -1.1].forEach(z => add(cyl(.06, .06, 1.5), PAL.chrome, -10.5, .75, z)); const rail = add(cyl(.05, .05, 5), PAL.chrome, -10.5, 1.45, -3.6); rail.rotation.x = Math.PI / 2;
  // wall art
  const logo = sign(5.4, 1.25, 1024, 237, (c, w, h) => { c.textAlign = 'center'; c.font = '176px Shrikhand, Georgia, serif'; c.lineJoin = 'round'; c.lineWidth = 26; c.strokeStyle = '#8f1d1a'; c.strokeText('Diner Dish', w / 2, 172, 960); c.fillStyle = '#fff6dd'; c.fillText('Diner Dish', w / 2, 172, 960); }, true);
  logo.position.set(0, 4.92, -6.94); g.add(logo);
  const p1 = sign(1.9, 2.1, 380, 420, poster('#e0402f', '#fff6dd', ['LIVE', 'LAUGH', 'LADLE'])); p1.position.set(-6.4, 3.2, -6.95); p1.rotation.z = .03; g.add(p1);
  const days = sign(2.6, 1.7, 520, 340, () => {}); days.position.set(-9.2, 3.3, -6.95); g.add(days);
  const setDays = s => days.tex.redraw((c, w, h) => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f7a74'; c.fillRect(0, 0, w, 74); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `46px ${MEME}`; c.fillText('SAFETY FIRST (LOL)', w / 2, 54); c.fillStyle = '#e0402f'; c.font = `130px ${MEME}`; c.fillText(s, w / 2, 205); c.fillStyle = '#2a1512'; c.font = `36px ${MEME}`; c.fillText('SECONDS SINCE A PLATE', w / 2, 262, 480); c.fillText('WAS LAST SHATTERED', w / 2, 306, 480); });
  setDays(0);
  const p2 = sign(1.7, 2.1, 340, 420, poster('#1f7a74', '#fff6dd', ['YOU DON\'T', 'HAVE TO BE', 'CERAMIC', 'TO WORK', 'HERE'])); p2.position.set(6.4, 3.2, -6.95); p2.rotation.z = -.02; g.add(p2);
  // door mat
  const mat = sign(1.5, 2.6, 300, 520, (c, w, h) => { c.fillStyle = '#8f1d1a'; c.fillRect(0, 0, w, h); c.save(); c.translate(w / 2, h / 2); c.rotate(-Math.PI / 2); c.fillStyle = '#ffe6a3'; c.textAlign = 'center'; c.font = `92px ${MEME}`; c.fillText('OH NO', 0, -12); c.fillText('CUSTOMERS', 0, 88, 480); c.restore(); });
  mat.rotation.x = -Math.PI / 2; mat.position.set(-10.1, .015, 1.1); g.add(mat);
  const chef = makePerson('chef'); chef.root.position.set(0, .6, -6.75); chef.legs.forEach(l => l.visible = false); chef.root.scale.setScalar(1.05); g.add(chef.root);
  return { g, tables, spots, lamps, foam, water, setDays, chef };
}

function shards(p) {
  const out = [];
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Shape(), a = i / 12 * 6.283, da = .52, r1 = i % 2 ? .18 : 0, r2 = PR * rand(.85, 1);
    s.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); s.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); s.lineTo(Math.cos(a + da) * r2, Math.sin(a + da) * r2); s.closePath();
    out.push(mesh(new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }), i % 3 ? 0xfffdf6 : new THREE.MeshToonMaterial({ color: p.color, gradientMap: ramp }), 0, 0, 0, .015));
  }
  return out;
}
