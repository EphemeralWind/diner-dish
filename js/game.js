// The game itself: plates, guests, kitchen, hazards, camera, HUD.
{
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const TOP = 1.16;                       // table top height
const REACH = 1.95;                     // how close a plate must get to serve

/* ---------- renderer ---------- */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(PAL.tomato);
const cam = new THREE.PerspectiveCamera(34, 1, .1, 80), pip = new THREE.PerspectiveCamera(78, 4 / 3, .05, 40);
scene.add(new THREE.HemisphereLight(0xfff4dc, 0xd9a08a, 1.5));
const sun = new THREE.DirectionalLight(0xfff0d0, 2.3); sun.position.set(7, 15, 10); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 12, bottom: -12, near: 1, far: 40 });
sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun);
let W = 1, H = 1;
// Touch screens get a play area with a control deck around it: below in portrait, at the sides in landscape.
const touch = matchMedia('(pointer:coarse)').matches || new URLSearchParams(location.search).has('touch');
document.body.classList.toggle('touch', touch);
const FULL = { x: 0, y: 0, w: 1, h: 1 }, PLAY = { x: 0, y: 0, w: 1, h: 1 };
const view = () => G.mode === 'title' ? FULL : PLAY;
function resize() {
  W = innerWidth; H = innerHeight; renderer.setSize(W, H, false);
  const land = W > H, [t, x, b] = !touch ? [0, 0, 0] : land ? [34, 168, 0] : [80, 0, 212];
  Object.assign(FULL, { w: W, h: H }); Object.assign(PLAY, { x, y: t, w: W - 2 * x, h: Math.max(120, H - t - b) });
  document.body.classList.toggle('land', touch && land); document.body.classList.toggle('port', touch && !land);
  for (const [k, v] of [['--vt', t], ['--vx', x], ['--vb', H - PLAY.y - PLAY.h]]) document.documentElement.style.setProperty(k, v + 'px');
}
addEventListener('resize', resize);

const diner = buildDiner(scene), tables = diner.tables;
const cushion = mesh(cyl(.72, .8, .18), PAL.pink, 9.6, .09, 1.2, .025); scene.add(cushion);
const arrow = new THREE.Group(); arrow.add(mesh(new THREE.ConeGeometry(.26, .5, 4), PAL.mustard, 0, 0, 0, .04)); arrow.rotation.x = Math.PI; arrow.visible = false; scene.add(arrow);
const ring = new THREE.Mesh(new THREE.RingGeometry(.62, .78, 36), new THREE.MeshBasicMaterial({ color: PAL.mustard })); ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);

// The menu pictures are photos of the real food models.
const ICON = {};
function shootIcons() {
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(26, 1, .1, 20); c.position.set(0, 1.5, 2.1); c.lookAt(0, .2, 0);
  s.add(new THREE.HemisphereLight(0xffffff, 0xddbbaa, 1.8)); const l = new THREE.DirectionalLight(0xffffff, 2); l.position.set(2, 4, 3); s.add(l);
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(128, 128);
  for (const k in FOODS) { const f = makeFood(k); s.add(f); r.render(s, c); ICON[k] = r.domElement.toDataURL(); s.remove(f); }
  r.dispose(); r.forceContextLoss();
}
shootIcons();

/* ---------- state ---------- */
const G = { mode: 'title', perks: {}, plates: [], guests: [], items: [], fx: [], roombas: [], puddles: [], pass: [null, null, null, null], cooking: [] };
let best = 0; try { best = +localStorage.getItem('dd-best') || 0; } catch (e) {}
const has = id => G.perks[id] || 0;
const active = () => G.plates[G.active];
const maxHp = () => 3 + has('hp');
const live = () => G.plates.filter(p => p.state !== 'dead');
const flat2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/* ---------- words on screen ---------- */
const tagBox = $('tags'), pr = V3();
function place(el, x, y, z) {
  pr.set(x, y, z).project(cam);
  const v = view(), off = pr.z > 1 || Math.abs(pr.x) > 1.25 || Math.abs(pr.y) > 1.3;
  el.style.visibility = off ? 'hidden' : '';
  el.style.transform = `translate(${(v.x + (pr.x + 1) / 2 * v.w).toFixed(1)}px,${(v.y + (1 - pr.y) / 2 * v.h).toFixed(1)}px)`;
}
function el(cls, html = '') { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; tagBox.append(e); return e; }
function pop(pos, text, size) {
  if (G.mode === 'title') return;
  const e = el('pop', '<span class="big" style="position:absolute;translate:-50% -50%;white-space:nowrap"></span>'); e.firstChild.textContent = text; if (size) e.style.fontSize = size * (touch ? .7 : 1) + 'px';
  G.fx.push({ e, x: pos.x, y: pos.y + 1.7, z: pos.z, t: 0, life: 1.3, up(f, dt) { f.y += dt * 1.1; place(e, f.x, f.y, f.z); e.style.opacity = f.t > .9 ? 1 - (f.t - .9) / .4 : 1; }, end() { e.remove(); } });
}
let memeT = 0;
function meme(a, b = '', ms = 1400, cls = 'high') {
  const m = $('meme'); m.className = cls; m.textContent = '';
  [['a', a], ['b', b]].forEach(([c, t]) => { if (t) { const s = document.createElement('div'); s.className = 'big ' + c; s.textContent = t; m.append(s); } });
  void m.offsetWidth; m.classList.add('in'); memeT = ms / 1000;
}
function say(g, text, sec = 2.6) {
  if (!text || !g.tag) return;
  if (touch) tagBox.querySelectorAll('.say').forEach(o => o.parentNode !== g.tag && o.remove()); // small screen, one voice at a time
  let s = g.tag.querySelector('.say'); if (!s) { s = document.createElement('div'); s.className = 'say'; g.tag.append(s); }
  s.textContent = text; g.sayT = sec; Sfx.talk(g.pitch || 1);
}
const chef = { tag: null, sayT: 0, pitch: .7, bob: 0 };
function chefSay(t) { chef.bob = 1; say(chef, t, 2.4); }
let shake = 0;
const jolt = v => { if (!calm) shake = Math.max(shake, v); };

/* ---------- plates ---------- */
let nameBag = [];
function newPlate() {
  if (!nameBag.length) nameBag = PLATE_NAMES.slice().sort(() => Math.random() - .5);
  const [name, color] = nameBag.pop();
  const p = { name, color, hp: maxHp(), cracks: [], dirty: false, stains: [], state: 'idle', pos: V3(), vel: V3(), yaw: 0, flat: 0, sit: 0, food: null, off: { x: 0, z: 0, vx: 0, vz: 0 }, safe: 0, stun: 0, dash: 0, cool: 0, run: 0, served: 0, born: G.shift || 1, face: 'smile', faceT: 0 };
  p.m = makePlateModel(p); scene.add(p.m.root); return p;
}
const repaint = p => p.tex.redraw(plateArt(p));
function rackSpot(i) { return V3(-9.6 + (i > 3 ? .95 : 0), .12, -5.6 + (i % 4) * 1.35); }
function setDirty(p, d) {
  p.dirty = d;
  if (d) p.stains = [...Array(6)].map(() => [rand(0, 6.28), rand(.05, .38), rand(.025, .06), pick(['#c22a1c', '#7a4a1e', '#e0a51f', '#6b8f2a'])]);
  repaint(p);
}
function face(p, f, t = .8) { p.face = f; p.faceT = t; }
function arc(p, to, h, dur, cb, spin = 0) { p.air = { from: p.pos.clone(), to, h, dur, t: 0, cb, spin }; p.vel.set(0, 0, 0); }

function giveFood(p, type, mesh_, floor) {
  p.food = { type, mesh: mesh_ || makeFood(type), floor }; p.m.holder.add(p.food.mesh);
  p.food.mesh.position.set(0, .03, 0); p.food.mesh.rotation.set(0, 0, 0); p.food.mesh.scale.setScalar(1.15);
  Object.assign(p.off, { x: 0, z: 0, vx: 0, vz: 0 });
}
function looseFood(p, vel) {
  const f = p.food; if (!f) return; p.food = null;
  const w = V3(); f.mesh.getWorldPosition(w); scene.add(f.mesh); f.mesh.position.copy(w);
  G.items.push({ type: f.type, mesh: f.mesh, pos: f.mesh.position, vel, state: 'fly', t: 0, thrown: !!vel.thrown, floor: f.floor });
}
function dropFood(p) {
  if (!p.food) return;
  const v = V3(p.off.x * 5 + p.vel.x * .3, 3, p.off.z * 5 + p.vel.z * .3); looseFood(p, v);
  G.stats.dropped++; G.streak = 0; pop(p.pos, pick(LINES.drop)); face(p, 'yell', 1.2);
  if (Math.random() < .4) chefSay(pick(CHEF.drop));
}
function yeet() {
  const p = active(); if (G.mode !== 'play' || !p || p.state !== 'idle' || p.air || !p.food) return;
  const v = V3(Math.sin(p.yaw) * 10.5, 4.4, Math.cos(p.yaw) * 10.5); v.thrown = true; looseFood(p, v);
  pop(p.pos, 'YEET', 34); Sfx.dash(); face(p, 'grit');
}
function dash() {
  const p = active(); if (G.mode !== 'play' || !p) return;
  if (p.state === 'done') return hopOff(p);
  if (p.state !== 'idle' || p.air || p.cool > 0 || p.stun > 0) return;
  p.dash = .2; p.cool = .8; p.safe = Math.max(p.safe, .34); Sfx.dash(); puff(p.pos, 5, 0xfff6dd);
}

function hurt(p, cause) {
  if (p.safe > 0 || p.state === 'dead' || p.state === 'wash') return false;
  p.hp--; p.safe = 1.5; face(p, 'cry', 1.5); jolt(.35); Sfx.crack();
  p.cracks.push({ a: rand(0, 6.28), j: [rand(-.3, .3), rand(-.5, .5), rand(-.6, .6)] }); repaint(p);
  if (p.food) dropFood(p);
  if (p.hp <= 0) shatter(p, cause); else pop(p.pos, pick(['EMOTIONAL DAMAGE', 'CHIPPED', 'OW MY GLAZE']), 28);
  return true;
}
function shatter(p, cause) {
  if (p.table) { p.table.plate = null; p.table = null; }
  p.state = 'dead'; p.air = null; p.m.root.visible = false; if (p.food) dropFood(p);
  for (const s of shards(p)) {
    s.position.copy(p.pos); s.position.y += .5; s.rotation.set(rand(0, 6), rand(0, 6), 0); scene.add(s);
    const v = V3(rand(-4.5, 4.5), rand(3, 8), rand(-4.5, 4.5)), w = V3(rand(-9, 9), rand(-9, 9), 0);
    G.fx.push({ t: 0, life: 9, up(f, dt) { if (s.position.y > .04 || v.y > 0) { v.y -= 17 * dt; s.position.addScaledVector(v, dt); s.rotation.x += w.x * dt; s.rotation.y += w.y * dt; if (s.position.y <= .04) { s.position.y = .04; s.rotation.set(-Math.PI / 2, 0, rand(0, 6)); if (v.y < -3) { v.y *= -.25; v.x *= .4; v.z *= .4; } else v.set(0, 0, 0); } } if (f.t > 7.6) s.scale.setScalar(Math.max(.01, (9 - f.t) / 1.4)); }, end() { scene.remove(s); } });
  }
  const dead = { name: p.name, color: p.color, cause, served: p.served, shift: G.shift, line: pick(EULOGIES) };
  G.stats.dead.push(dead); G.sinceBreak = 0;
  G.slow = 2.6; G.focus = p.pos.clone(); canvas.classList.add('dead'); Sfx.shatter(); Sfx.duck(3); jolt(.8);
  if (G.stats.dead.length === 1) { Sfx.scratch(); meme('*record scratch*', `Yep, that's ${p.name}. You're probably wondering how it ended up in this situation.`, 2700, 'rip'); }
  else { meme(CAUSES[cause][1], `${p.name}. ${dead.line}`, 2700, 'rip'); }
  setTimeout(() => Sfx.sad(), 500);
  if (active() === p) nextPlate(true);
}
function canDrive(p) { return p && !p.air && (p.state === 'idle' || p.state === 'done'); }
function nextPlate(quiet) {
  // Best next body to inhabit: clean and free, then someone stranded on a table, then anyone upright.
  const score = p => !canDrive(p) || p === active() ? -1 : p.threat ? 9 : p.state === 'idle' && !p.dirty ? (p.food ? 5 : 6) : p.state === 'done' ? 4 : 3;
  let bi = -1, bs = 0; G.plates.forEach((p, i) => { const s = score(p); if (s > bs) { bs = s; bi = i; } });
  if (bi >= 0) become(bi, quiet);
}
function become(i, quiet) {
  const p = G.plates[i]; if (!p || p.state === 'dead' || i === G.active) return;
  G.active = i; if (!quiet) { Sfx.swap(); pop(p.pos, p.name, 24); }
}
function cycle() {
  if (G.mode !== 'play') return;
  for (let k = 1; k < G.plates.length; k++) { const i = (G.active + k) % G.plates.length; if (canDrive(G.plates[i])) return become(i); }
}
function hopOff(p, dir) {
  const t = p.table; if (!t) return;
  t.plate = null; p.table = null; p.threat = 0; p.state = 'idle';
  const d = dir && Math.hypot(dir.x, dir.z) > .2 ? dir : { x: 0, z: 1 };
  const to = V3(t.x + d.x * 1.75, 0, t.z + Math.max(d.z, -.45) * 1.75); clampRoom(to, .6);
  arc(p, to, 1, .34, () => { Sfx.clink(1.2); }); Sfx.swap();
}

/* ---------- guests ---------- */
function choose(list) { let s = list.reduce((a, k) => a + GUESTS[k].w, 0) * Math.random(); for (const k of list) if ((s -= GUESTS[k].w) <= 0) return k; return list[0]; }
function spawnGuest() {
  const free = tables.filter(t => !t.guest && !t.plate); if (!free.length) return false;
  const seen = G.guests.map(g => g.kind), pool = Object.keys(GUESTS).filter(k => GUESTS[k].from <= G.shift && !seen.includes(k));
  const fresh = pool.filter(k => GUESTS[k].from === G.shift && G.shift > 1 && !G.met[k]);
  const kind = fresh.length ? fresh[0] : choose(pool.length ? pool : ['brenda', 'chad', 'kaylee', 'nana']); G.met[kind] = 1;
  const t = pick(free), g = seatGuest(kind, t);
  const back = t.z < 0; g.path = back ? [[t.x - 1.95, 1], [t.x - 1.95, t.z - 1.42], [t.x, t.z - 1.42]] : [[t.x, 1], [t.x, t.z - 1.42]];
  g.pos.set(-12.4, 0, 1); g.state = 'walk'; return true;
}
function seatGuest(kind, t) {
  const m = makePerson(kind); scene.add(m.root);
  const foods = Object.keys(FOODS).filter(f => (FOODS[f].from || 1) <= G.shift);
  const g = { kind, d: GUESTS[kind], m, t, pos: m.root.position, state: 'sit', time: 0, food: pick(foods), run: rand(0, 9), tag: null, pitch: kind === 'greg' ? 2.2 : kind === 'nana' ? 1.5 : kind === 'chad' || kind === 'stavros' ? .7 : 1.1 };
  g.max = g.d.patience * (1 + .2 * has('gas')) * Math.max(.6, 1.06 - G.shift * .05); g.left = g.max;
  t.guest = g; G.guests.push(g); return g;
}
function guestTag(g) { g.tag = el('ord', `<div class="pic"><img alt="" src="${ICON[g.food]}"><div class="bar"><i></i></div></div>`); g.pic = g.tag.firstChild; g.bar = g.tag.querySelector('i'); }
function serve(g, p, air) {
  const f = p ? p.food : air, t = g.t, frac = g.left / g.max;
  let tip = (6 + 9 * frac) * g.d.tip * FOODS[f.type].tip * (1 + .3 * has('main')) * mult();
  G.streak++; G.stats.served++; if (f.floor) { G.stats.floor++; }
  if (p) {
    p.served++; p.state = 'table'; p.table = t; t.plate = p;
    if (p.dirty) { tip *= .4; pop(p.pos, 'WHY IS IT CRUNCHY'); if (g.d.picky) { addStars(-1); meme('He saw the crust', 'Dirty plate. Minus one star.', 1700); Sfx.boom(); } }
    p.vel.set(0, 0, 0); arc(p, V3(t.x, TOP, t.z - .22), .9, .32, () => { Sfx.clink(); g.state = g.d.photo ? 'photo' : 'eat'; g.time = 0; say(g, g.d.photo ? g.d.eat_[1] : pick(g.d.eat_)); });
    g.plate = p; g.state = 'served';
  } else { tip *= .5; g.state = 'eat'; g.time = g.d.eat * .55; g.plate = null; pop(g.pos, 'AIRMAIL', 34); }
  g.tip = Math.max(1, Math.round(tip)); g.pic.hidden = true; g.m.mood('yum'); Sfx.grab();
  if (frac > .6) addStars(.25);
  const s = LINES.streak[G.streak];
  if (s) { meme(s, `${G.streak} in a row`, 1500); Sfx.horn(); }
  else if (f.floor) { meme(pick(LINES.floor), '', 1200); Sfx.boom(); }
  else if (G.stats.served === 1) { meme('You are now furniture', 'Swapping you into the next plate', 1900); Sfx.boom(); }
  else if (Math.random() < .3) meme(pick(LINES.serve), '', 900);
  if (p && active() === p) nextPlate(true);
}
const mult = () => Math.min(2.5, 1 + G.streak * .1);
function addStars(n) { G.stars = clamp(G.stars + n, 0, 5); if (G.stars <= 0) endGame('stars'); }
function review(g, good) { G.reviews.push(good ? [g.d.name, g.d.review[0], g.d.review[1]] : [g.d.name, 1, g.d.bad]); }
function finish(g) {
  const p = g.plate; G.tips += g.tip; G.shiftTips += g.tip; Sfx.cash(); pop(g.pos, '+$' + g.tip, 32); review(g, true);
  say(g, pick(g.d.done)); g.m.mood('yum');
  if (p) {
    clearFood(p); p.state = 'done'; p.doneT = 0;
    if (g.d.clean) { setDirty(p, false); pop(p.pos, 'ATE. LEFT NO CRUMBS.', 26); face(p, 'smile', 2); } else setDirty(p, true);
    if (g.d.threat) { p.threat = g.threat = g.d.threat; p.threatMax = g.d.threat; p.threatVerb = g.d.threatVerb; g.state = 'threat'; }
    if (!canDrive(active())) nextPlate();
  }
  if (g.state !== 'threat') leave(g);
}
function clearFood(p) { if (p.food) { p.food.mesh.removeFromParent(); p.food = null; } }
function leave(g, mad) {
  g.state = 'leave'; g.t.guest = null; g.m.fork.visible = false; g.pic.hidden = true; g.m.mood(mad ? 'mad' : 'yum'); g.mad = mad;
  const t = g.t; g.path = t.z < 0 ? [[t.x - 1.95, t.z - 1.42], [t.x - 1.95, 1], [-12.6, 1]] : [[t.x, 1], [-12.6, 1]];
}
function walkout(g) {
  say(g, Math.random() < .35 ? '(╯°□°)╯︵ ┻━┻' : pick(g.d.rage), 3.4); Sfx.rage(); review(g, false); G.streak = 0; G.stats.walkouts++;
  leave(g, true); pop(g.pos, has('union') ? '-½ STAR' : '-1 STAR', 32); addStars(has('union') ? -.5 : -1); if (Math.random() < .5) chefSay(pick(CHEF.late));
}
function updateGuest(g, dt) {
  const m = g.m, seated = !['walk', 'leave'].includes(g.state); g.time += dt;
  if (!seated) {
    const [x, z] = g.path[0], dx = x - g.pos.x, dz = z - g.pos.z, d = Math.hypot(dx, dz), sp = g.mad ? 5 : 3.3;
    g.pos.y = damp(g.pos.y, 0, 8, dt); g.run += dt * sp * 2.6;
    if (d < sp * dt + .02) { g.pos.x = x; g.pos.z = z; g.path.shift(); if (!g.path.length) { if (g.state === 'leave') { g.gone = true; return; } g.state = 'sit'; g.time = 0; } }
    else { g.pos.x += dx / d * sp * dt; g.pos.z += dz / d * sp * dt; const a = Math.atan2(dx, dz); m.root.rotation.y += Math.atan2(Math.sin(a - m.root.rotation.y), Math.cos(a - m.root.rotation.y)) * Math.min(1, dt * 10); }
    m.legs.forEach((l, i) => l.rotation.x = Math.sin(g.run + i * Math.PI) * .75); m.arms.forEach((a, i) => a.rotation.x = g.mad ? -2.6 + Math.sin(g.run * 2 + i) * .4 : Math.sin(g.run + i * Math.PI + Math.PI) * .6);
    m.body.position.y = Math.abs(Math.sin(g.run)) * .07; m.body.rotation.x = damp(m.body.rotation.x, g.mad ? .18 : .04, 6, dt);
    if (g.state === 'walk') for (const p of G.plates) if (p.state === 'idle' && !p.air && flat2(p.pos, g.pos) < .85) { const ax = p.pos.x - g.pos.x, az = p.pos.z - g.pos.z, l = Math.hypot(ax, az) || 1; p.vel.x += ax / l * 34 * dt; p.vel.z += az / l * 34 * dt; }
    return;
  }
  m.root.rotation.y = damp(m.root.rotation.y, 0, 9, dt); g.pos.y = damp(g.pos.y, .12, 9, dt); m.legs.forEach(l => l.rotation.x = damp(l.rotation.x, -1.45, 9, dt)); m.body.position.y = 0;
  let lean = .02, a0 = -1.05, a1 = -1.05;
  if (g.state === 'sit' && g.time > .7 && G.mode === 'play') { g.state = 'wait'; g.time = 0; guestTag(g); say(g, pick(g.d.order)); m.mood('ok'); }
  else if (g.state === 'wait') {
    g.left -= dt; const f = g.left / g.max; g.bar.style.transform = `scaleX(${Math.max(0, f).toFixed(3)})`;
    g.tag.classList.toggle('hot', f < .3); g.tag.classList.toggle('up', G.pass.some(s => s && s.type === g.food));
    m.mood(f < .45 ? 'mad' : 'ok'); if (f < .3) { a0 = -1.1 + Math.sin(g.time * 22) * .25; a1 = -1.1 - Math.sin(g.time * 22) * .25; }
    if (g.left <= 0) walkout(g);
  } else if (g.state === 'photo') {
    a0 = -2; lean = .12; m.mood('yum'); if ((g.time * 1.6 | 0) !== ((g.time - dt) * 1.6 | 0)) { Sfx.flash(); flash(g.t); }
    if (g.time > g.d.photo) { g.state = 'eat'; g.time = 0; say(g, g.d.eat_[0]); }
  } else if (g.state === 'eat') {
    const c = Math.sin(g.time * 7), p = g.plate; m.mood('eat'); m.fork.visible = !!p; lean = .3 + c * .1; a1 = -1.45 + c * .75;
    if (p) {
      if (g.kind === 'chad') { const l = Math.max(0, Math.sin(g.time * 4.4)); p.pos.y = TOP + l * .95; a0 = a1 = -1.05 - l * .75; m.fork.visible = false; lean = .05; }
      if (p.food) { const s = Math.max(.02, 1.15 * (1 - g.time / g.d.eat)); p.food.mesh.scale.setScalar(s); }
      if (p.faceT <= 0) face(p, pick(['yell', 'grit', 'flat', 'cry']), .7);
      if (Math.random() < dt * 5) crumb(g.t);
    }
    if (g.time > g.d.eat) { if (p) p.pos.y = TOP; finish(g); }
  } else if (g.state === 'threat') {
    const p = g.plate; m.mood(g.kind === 'greg' ? 'yum' : 'eat'); a0 = a1 = -2.4 + Math.sin(g.time * 14) * .25; lean = .1;
    if (!p || p.table !== g.t) { say(g, g.kind === 'greg' ? 'waaah. come back plate.' : 'Hey! That was my plate!'); leave(g); }
    else if ((p.threat -= dt) <= 0) {
      p.threat = 0; p.table = null; g.t.plate = null; p.state = 'idle'; p.fling = g.kind; meme(g.d.act[0], '', 1300); g.kind === 'greg' ? Sfx.dash() : Sfx.opa();
      const to = g.kind === 'greg' ? V3(clamp(g.t.x + rand(-6, 6), -9, 9), 0, clamp(g.t.z + 3, 1, 6.2)) : V3(g.t.x + 1.5, 0, g.t.z + 1.2);
      clampRoom(to, .6); pushOut(to, .6); arc(p, to, g.kind === 'greg' ? 4 : 1.4, g.kind === 'greg' ? .95 : .45, () => { p.safe = 0; hurt(p, g.kind); }, 3); leave(g);
    }
  }
  m.body.rotation.x = damp(m.body.rotation.x, lean, 10, dt); m.arms[0].rotation.x = damp(m.arms[0].rotation.x, a0, 16, dt); m.arms[1].rotation.x = damp(m.arms[1].rotation.x, a1, 16, dt);
  m.head.rotation.z = Math.sin(g.time * 1.7 + g.run) * .05;
}

/* ---------- particles ---------- */
const bitGeo = ball(.07, 8, 6);
function bits(x, y, z, n, col, v, life = .7, grow) {
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(bitGeo, toon(col)); m.position.set(x, y, z); m.scale.setScalar(rand(.6, 1.5)); scene.add(m); const w = V3(rand(-v, v), rand(v * .3, v * 1.2), rand(-v, v)), s0 = m.scale.x;
    G.fx.push({ t: 0, life, up(f, dt) { w.y -= (grow ? 1 : 12) * dt; m.position.addScaledVector(w, dt); if (m.position.y < .04) { m.position.y = .04; w.set(0, 0, 0); } m.scale.setScalar(Math.max(.01, s0 * (grow ? 2.4 : 1) * (1 - f.t / life))); }, end() { scene.remove(m); } }); }
}
const puff = (p, n, c) => bits(p.x, p.y + .15, p.z, n, c, 1.3, .45, true);
const crumb = t => bits(t.x + rand(-.2, .2), TOP + .3, t.z - .3, 1, pick([0xe2a04f, 0xc22a1c, 0xffd36b]), 1.6, .8);
function flash(t) { const l = new THREE.PointLight(0xffffff, 40, 7); l.position.set(t.x - .5, 2.4, t.z - .7); scene.add(l); G.fx.push({ t: 0, life: .1, up() {}, end() { scene.remove(l); } }); }

/* ---------- collisions ---------- */
function clampRoom(p, r) { p.x = clamp(p.x, -ROOM.x + r, ROOM.x - r); p.z = clamp(p.z, -ROOM.z + r + .1, ROOM.z - r); }
// Pushes p out of furniture, returns the contact normal if it touched something.
function pushOut(p, r) {
  let hit = null; const x0 = p.x, z0 = p.z; clampRoom(p, r); if (p.x !== x0 || p.z !== z0) hit = { x: Math.sign(p.x - x0), z: Math.sign(p.z - z0) };
  const circ = (x, z, R) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = R + r; if (d < m) { const nx = d ? dx / d : 0, nz = d ? dz / d : 1; p.x = x + nx * m; p.z = z + nz * m; hit = { x: nx, z: nz }; } };
  for (const t of tables) { circ(t.x, t.z, 1.02); circ(t.x, t.z - 1.42, t.guest && t.guest.state !== 'walk' ? .5 : .38); }
  circ(SPA.x, SPA.z, 1.25);
  if (Math.abs(p.x) < 4.95 + r && p.z < -5.45 + r) { if (Math.abs(p.x) > 4.95 && p.z < -5.45) { p.x = Math.sign(p.x) * (4.95 + r); hit = { x: Math.sign(p.x), z: 0 }; } else { p.z = -5.45 + r; hit = { x: 0, z: 1 }; } }
  return hit;
}

/* ---------- input ---------- */
const keys = {}, stick = { x: 0, z: 0 }; let auto = null;
const KEY = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (KEY[e.code]) { keys[KEY[e.code]] = 1; if (G.mode === 'play') e.preventDefault(); return; }
  if (e.code === 'KeyM') return mute();
  if (G.mode === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) return pause(false);
  if (G.mode !== 'play') return;
  if (e.repeat) { if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); return; }
  if (e.code === 'Space') { e.preventDefault(); dash(); }
  else if (e.code === 'KeyE' || e.code === 'KeyF') yeet();
  else if (e.code === 'Tab' || e.code === 'KeyQ') { e.preventDefault(); cycle(); }
  else if (e.code === 'KeyV') pov();
  else if (e.code === 'Escape' || e.code === 'KeyP') pause(true);
  else if (/^Digit[1-9]$/.test(e.code)) { const i = +e.code[5] - 1; if (canDrive(G.plates[i])) become(i); }
});
addEventListener('keyup', e => { if (KEY[e.code]) keys[KEY[e.code]] = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play' && !auto) pause(true); });
const mouse = { x: 0, y: 0 }; addEventListener('pointermove', e => { mouse.x = e.clientX / W * 2 - 1; mouse.y = e.clientY / H * 2 - 1; });
if (touch) {
  $('keys').innerHTML = '<b>Drag</b> on the left to run. <b>Buttons</b> on the right for violence.';
  $('extras').append($('b-pov'), $('b-mute')); // the pause menu holds what you rarely need
  for (const e of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(e, x => { if (x.target.id !== 'card') x.preventDefault(); });
}
{ const s = $('stick'), n = $('nub'), k = n.firstElementChild; let id = null, ox = 0, oy = 0;
  const end = e => { if (e.pointerId === id) { id = null; stick.x = stick.z = 0; n.classList.remove('live'); n.style.left = n.style.top = k.style.transform = ''; } };
  s.addEventListener('pointerdown', e => { id = e.pointerId; s.setPointerCapture(id); ox = e.clientX; oy = e.clientY; n.classList.add('live'); n.style.left = ox + 'px'; n.style.top = oy + 'px'; k.style.transform = ''; });
  s.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let x = (e.clientX - ox) / 48, y = (e.clientY - oy) / 48; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.z = y; k.style.transform = `translate(${x * 40}px,${y * 40}px)`; });
  s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end); }
[['p-dash', dash], ['p-yeet', yeet], ['p-swap', cycle]].forEach(([i, f]) => $(i).addEventListener('pointerdown', f));
function readInput() { if (auto) return auto(); let x = (keys.r || 0) - (keys.l || 0) + stick.x, z = (keys.d || 0) - (keys.u || 0) + stick.z; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } return { x, z }; }
function names() { $('b-mute').textContent = touch ? 'Sound: ' + (Sfx.muted ? 'off' : 'on') : Sfx.muted ? 'Unmute' : 'Mute'; $('b-pov').textContent = touch ? 'Plate POV: ' + (G.pov ? 'on' : 'off') : G.pov ? 'Normal' : 'POV'; }
function mute() { Sfx.toggle(); names(); }
function pov() { G.pov = !G.pov; names(); if (G.pov) meme('POV: you are the plate', '', 1300); }
function pause(on) { if (on && G.mode !== 'play') return; G.mode = on ? 'pause' : 'play'; $('paused').hidden = !on; Sfx.music(!on); }

/* ---------- plate update ---------- */
function updatePlate(p, i, dt) {
  const me = i === G.active && G.mode === 'play', m = p.m; p.safe -= dt; p.stun -= dt; p.cool -= dt; p.faceT -= dt;
  let dvx = 0, dvz = 0;
  if (p.air) {
    const a = p.air; a.t += dt; const k = Math.min(1, a.t / a.dur); p.pos.lerpVectors(a.from, a.to, k); p.pos.y += Math.sin(k * Math.PI) * a.h; m.body.rotation.x = a.spin * k * Math.PI * 2;
    if (k >= 1) { p.air = null; m.body.rotation.x = 0; if (a.cb) a.cb(); }
  } else if (p.state === 'idle') {
    let inp = me && p.stun <= 0 ? readInput() : { x: 0, z: 0 };
    if (me && G.pov) { p.yaw -= inp.x * 3.1 * dt; const f = -inp.z; inp = { x: Math.sin(p.yaw) * f, z: Math.cos(p.yaw) * f }; }
    const ox = p.vel.x, oz = p.vel.z, wet = G.puddles.some(q => flat2(q, p.pos) < q.r), sp = 6.1 * (1 + .12 * has('shoes')) * (p.food ? .92 : 1), mag = Math.hypot(inp.x, inp.z);
    if (wet && !p.wet && Math.hypot(ox, oz) > 3) { pop(p.pos, 'WEEEEE', 28); face(p, 'yell'); } p.wet = wet;
    if (p.dash > 0) { p.dash -= dt; const y = mag > .1 ? Math.atan2(inp.x, inp.z) : p.yaw; p.vel.set(Math.sin(y) * 14.5, 0, Math.cos(y) * 14.5); }
    else { const k = wet ? 1.1 : 11; p.vel.x = damp(p.vel.x, inp.x * sp, k, dt); p.vel.z = damp(p.vel.z, inp.z * sp, k, dt); }
    if (mag > .1 && !(me && G.pov)) { const a = Math.atan2(inp.x, inp.z); p.yaw += Math.atan2(Math.sin(a - p.yaw), Math.cos(a - p.yaw)) * Math.min(1, dt * 14); }
    const before = Math.hypot(p.vel.x, p.vel.z); p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt; p.pos.y = damp(p.pos.y, 0, 14, dt);
    const n = pushOut(p.pos, .5);
    if (n) { const into = -(p.vel.x * n.x + p.vel.z * n.z); if (into > 0) { p.vel.x += n.x * into; p.vel.z += n.z * into; } if (into > 9.5) { p.dash = 0; p.vel.x = n.x * 5; p.vel.z = n.z * 5; p.stun = .35; p.safe = 0; Sfx.bonk(); hurt(p, 'bonk'); } }
    if (p.state === 'dead') return;
    dvx = p.vel.x - ox; dvz = p.vel.z - oz; p.run += before * dt * 2.7;
    if (me && before > 2 && (p.run * .64 | 0) !== p.stepN) { p.stepN = p.run * .64 | 0; Sfx.step(); }
    if (me) interact(p);
  } else if (p.state === 'done') {
    p.doneT += dt; if (me) { const inp = readInput(); if (Math.hypot(inp.x, inp.z) > .3) hopOff(p, inp); }
  } else if (p.state === 'wash') {
    p.washT -= dt; p.pos.y = .62 + Math.sin(G.clock * 3 + i) * .05; if (Math.random() < dt * 6) bits(p.pos.x + rand(-.5, .5), 1, p.pos.z + rand(-.4, .4), 1, 0xffffff, .8, .9, true);
    if (p.washT <= 0) { setDirty(p, false); p.state = 'idle'; Sfx.clink(1.4); arc(p, rackSpot(i), 3.4, .85, () => { p.pos.y = 0; Sfx.clink(1.1); if (!canDrive(active())) nextPlate(); }, 2); }
  }
  // Food is only held on by friction and vibes.
  const o = p.off;
  if (p.food && (p.state === 'idle')) {
    const s = FOODS[p.food.type].slip * Math.pow(.75, has('grip')); o.vx -= dvx * s; o.vz -= dvz * s; o.vx += (-46 * o.x - 5.2 * o.vx) * dt; o.vz += (-46 * o.z - 5.2 * o.vz) * dt; o.x += o.vx * dt; o.z += o.vz * dt;
    const r = Math.hypot(o.x, o.z); p.wob = r; if (r > .3 && p.faceT <= 0) face(p, 'yell', .4); if (r > .52) dropFood(p);
  } else { p.wob = 0; o.x = damp(o.x, 0, 10, dt); o.z = damp(o.z, 0, 10, dt); }

  // --- pose ---
  const onT = p.state === 'table' || p.state === 'done', wash = p.state === 'wash', lie = p.food || onT ? 1 : 0;
  p.flat = damp(p.flat, p.state === 'done' ? .55 : lie, 12, dt); p.sit = damp(p.sit, onT && !p.air || wash ? 1 : 0, 14, dt);
  const F = p.flat, L = (a, b) => a + (b - a) * F, spd = Math.hypot(p.vel.x, p.vel.z), run = clamp(spd / 6, 0, 1), sw = Math.sin(p.run) * run;
  m.root.scale.setScalar(touch && G.mode !== 'title' ? 1.2 : 1); m.root.position.copy(p.pos); let y = p.yaw; y = Math.atan2(Math.sin(y), Math.cos(y)); if (!(me && G.pov)) y = clamp(y, -1.9, 1.9); if (p.sit > .5) y = 0; m.root.rotation.y = damp(m.root.rotation.y, y, 16, dt);
  m.body.position.y = L(.98, .64) * (1 - p.sit) + p.sit * L(.62, .08) + Math.abs(Math.cos(p.run)) * run * .1 + (spd < .5 && !p.sit ? Math.sin(G.clock * 3 + i) * .02 : 0);
  m.disc.rotation.x = L(1.24, .1) + run * .12; m.disc.rotation.z = sw * .09 - (p.food ? o.x * .4 : 0); m.disc.rotation.y = 0;
  m.legs.forEach((l, k) => { l.visible = p.sit < .5; l.rotation.x = Math.sin(p.run + k * Math.PI) * run * 1.05; });
  m.hands.forEach((h, k) => { const s = k ? 1 : -1; h.visible = p.sit < .5; h.position.set(s * L(.74, .66), L(.86 + (k ? sw : -sw) * .22, .62), L(.12 + (k ? -sw : sw) * .3, 0)); if (!p.food && spd < .4 && me && p.state === 'idle') h.position.y += .08; });
  const lv = m.lookV, lk = m.look; lv.x += (-dvx * .012 - lk.x * 90 * dt - lv.x * 6 * dt); lv.z += (-dvz * .012 - lk.z * 90 * dt - lv.z * 6 * dt); lk.x = clamp(lk.x + lv.x * dt * 6, -.05, .05); lk.z = clamp(lk.z + lv.z * dt * 6, -.05, .05);
  if (G.mode === 'title') { lk.x = mouse.x * .07; lk.z = mouse.y * .07; }
  const scare = p.face === 'yell' || p.face === 'cry' ? 1.22 : 1;
  m.eyes.forEach(e => { e.g.position.set(e.s * L(.17, .21), L(.13, .2), L(-.12, .5)); e.g.scale.setScalar(damp(e.g.scale.x, scare, 18, dt)); e.pu.position.set(lk.x, L(.088, .06), lk.z + L(0, .075)); e.pu.visible = !wash; e.lid.visible = wash; });
  m.mouth.position.set(0, L(.055, -.12), L(.2, .62)); m.mouth.rotation.x = L(-Math.PI / 2, .1);
  const calmFace = wash ? 'smile' : p.state === 'done' ? (p.threat || G.cat.target === p ? 'cry' : 'flat') : p.food ? 'grit' : p.dirty ? 'flat' : 'smile'; m.mouth.material.map = mouthTex[p.faceT > 0 ? p.face : calmFace];
  m.root.visible = !(p.safe > 0 && p.safe < 1.45 && p.dash <= 0 && p.state === 'idle' && p.hp < maxHp() && (p.safe * 14 | 0) % 2);
  if (p.food) { const f = p.food.mesh, j = p.food.type === 'jello' ? 1 + Math.sin(G.clock * 16) * Math.min(.16, .03 + p.wob * .4) : 1, c = Math.cos(m.root.rotation.y), s = Math.sin(m.root.rotation.y); f.position.x = o.x * c - o.z * s; f.position.z = o.x * s + o.z * c; if (p.state === 'idle') { f.scale.set(1.15 / Math.sqrt(j), 1.15 * j, 1.15 / Math.sqrt(j)); f.rotation.x = f.position.z * .6; f.rotation.z = -f.position.x * .6; } }
}
function interact(p) {
  if (!p.food) {
    for (let s = 0; s < 4; s++) { const f = G.pass[s]; if (f && f.y <= 1.27 && Math.abs(p.pos.x - PASS_X[s]) < .8 && p.pos.z < -4.05) { G.pass[s] = null; giveFood(p, f.type, f.mesh); Sfx.grab(); pop(p.pos, FOODS[f.type].name, 24); p.stun = .06; return; } }
    for (const it of G.items) if (it.state === 'floor' && flat2(it.pos, p.pos) < .85) { it.gone = 'kept'; if (it.tag) it.tag.remove(); giveFood(p, it.type, it.mesh, true); Sfx.grab(); pop(p.pos, has('rule') ? '10 SECOND RULE' : '5 SECOND RULE', 28); return; }
  } else for (const t of tables) {
    const g = t.guest; if (!g || g.state !== 'wait' || flat2(t, p.pos) > REACH) continue;
    if (g.food === p.food.type || g.d.any) return serve(g, p);
    if (!(g.nag > G.clock)) { g.nag = G.clock + 3; say(g, `I ordered the ${FOODS[g.food].name}.`); }
  }
  if (flat2(p.pos, SPA) < 2.15 && (p.dirty || p.food)) {
    if (p.food) { if (!(G.nag > G.clock)) { G.nag = G.clock + 3; pop(p.pos, 'NO FOOD IN THE POOL', 24); } return; }
    p.state = 'wash'; p.washT = 3 / (1 + has('wash')); const a = G.plates.indexOf(p) * 1.7; arc(p, V3(SPA.x + Math.cos(a) * .5, .62, SPA.z + Math.sin(a) * .42), 1.5, .4, () => { Sfx.bubbles(); bits(SPA.x, .9, SPA.z, 14, 0xffffff, 2.4, .8); }, 1);
    pop(p.pos, pick(['SELF CARE', 'EVERYTHING SHOWER', 'UNWINDING']), 28); nextPlate(true);
  }
}

/* ---------- kitchen and floor food ---------- */
function kitchen(dt) {
  const want = {}, have = {}; G.guests.forEach(g => { if (g.state === 'wait') want[g.food] = (want[g.food] || 0) + 1; });
  const add = t => have[t] = (have[t] || 0) + 1;
  G.cooking.forEach(c => add(c.type)); G.pass.forEach(f => f && add(f.type)); G.plates.forEach(p => p.food && p.state === 'idle' && add(p.food.type)); G.items.forEach(i => i.state !== 'trash' && add(i.type));
  for (const t in want) while ((have[t] || 0) < want[t]) { G.cooking.push({ type: t, t: rand(2.2, 3.4) * Math.max(.6, 1 - G.shift * .05) }); add(t); }
  for (const c of G.cooking) c.t -= dt;
  const c = G.cooking.find(c => c.t <= 0), s = c ? [1, 2, 0, 3].find(i => !G.pass[i]) : undefined;
  if (c && !want[c.type]) G.cooking.splice(G.cooking.indexOf(c), 1);
  else if (c && s !== undefined) { G.cooking.splice(G.cooking.indexOf(c), 1); const m = makeFood(c.type); m.scale.setScalar(1.25); m.position.set(PASS_X[s], 2.7, -5.95); scene.add(m); G.pass[s] = { type: c.type, mesh: m, y: 2.7, v: 0, old: 0 }; Sfx.bell(); if (Math.random() < .5) chefSay(pick(CHEF.ready)); chef.bob = 1; }
  G.pass.forEach((f, i) => {
    diner.spots[i].material.opacity = f ? .75 + Math.sin(G.clock * 6) * .25 : .15; if (!f) return;
    f.v -= 16 * dt; f.y += f.v * dt; if (f.y < 1.26) { f.y = 1.26; f.v = f.v < -2 ? -f.v * .35 : 0; } f.mesh.position.y = f.y; f.mesh.rotation.y += dt * .7;
    if (!want[f.type]) { f.old += dt; if (f.old > 2.5) { scene.remove(f.mesh); G.pass[i] = null; chefSay('Nobody wants it? Fine. *eats it*'); } } else f.old = 0;
  });
}
function items(dt) {
  const rule = 5 * (1 + has('rule'));
  for (const it of G.items) {
    if (it.state === 'fly') {
      it.vel.y -= 15 * dt; it.pos.addScaledVector(it.vel, dt); it.mesh.rotation.x += dt * 8; it.mesh.rotation.z += dt * 5;
      if (it.pos.x < -10.7 || it.pos.x > 10.7) { it.vel.x *= -.4; it.pos.x = clamp(it.pos.x, -10.6, 10.6); } if (it.pos.z < -5.3) { it.vel.z = Math.abs(it.vel.z) * .4; it.pos.z = -5.3; } if (it.pos.z > 6.7) { it.vel.z *= -.4; it.pos.z = 6.6; }
      if (it.thrown) {
        for (const g of G.guests) if (!it.gone && (g.state === 'wait') && flat2(it.pos, g.pos) < 1.15 && it.pos.y < 2.9) {
          if (g.food === it.type || g.d.any) { it.gone = 'eaten'; serve(g, null, it); } else { g.left -= g.max * .22; g.m.mood('mad'); say(g, 'DID YOU JUST THROW A ' + FOODS[it.type].name.toUpperCase().replace(/,.*/, '') + ' AT ME'); it.thrown = false; it.vel.x *= -.3; it.vel.z *= -.3; Sfx.splat(); Sfx.boom(); }
        }
        if (G.cat.pos.distanceTo(it.pos) < 1.05) { it.gone = 'eaten'; G.cat.state = 'fed'; G.cat.t = 7; G.cat.target = null; Sfx.meow(); pop(G.cat.pos, 'BRIBED', 34); }
        for (const r of G.roombas) if (!it.gone && flat2(r.pos, it.pos) < .95 && it.pos.y < 1) { it.gone = 'eaten'; r.stun = 7; Sfx.splat(); bits(r.pos.x, .5, r.pos.z, 10, 0xffd36b, 3); pop(r.pos, 'NEUTRALIZED', 30); }
      }
      if (it.pos.y < .03 && !it.gone) { it.pos.y = .03; pushOut(it.pos, .35); it.state = 'floor'; it.t = rule; it.mesh.rotation.set(rand(-.2, .2), rand(0, 6), rand(-.2, .2)); it.mesh.scale.setScalar(1.15); Sfx.splat(); puff(it.pos, 4, 0xffd36b); it.tag = el('warn', '<b class="soft"></b>'); }
    } else if (it.state === 'floor') {
      it.t -= dt; const n = Math.ceil(it.t); if (it.n !== n) { it.n = n; it.tag.firstChild.textContent = n + (has('rule') ? ' (10 sec rule)' : ' (5 sec rule)'); it.tag.firstChild.classList.toggle('soft', n > 2); } place(it.tag, it.pos.x, .95, it.pos.z);
      if (it.t <= 0) { it.state = 'trash'; it.t = 1; it.tag.remove(); pop(it.pos, 'IT BELONGS TO THE FLOOR NOW', 22); }
    } else { it.t -= dt; it.mesh.scale.setScalar(Math.max(.01, it.t)); if (it.t <= 0) it.gone = 'trash'; }
    if (it.gone && it.gone !== 'kept') { scene.remove(it.mesh); if (it.tag) it.tag.remove(); }
  }
  G.items = G.items.filter(i => !i.gone);
}

/* ---------- villains ---------- */
const catM = makeCat(); scene.add(catM.root); const NAP = V3(9.6, .2, 1.2);
function resetCat() { G.cat = { state: 'nap', t: 14, pos: catM.root.position, target: null, run: 0 }; G.cat.pos.copy(NAP); }
function updateCat(dt) {
  const c = G.cat, m = catM; c.t -= dt; let moving = false;
  const go = (x, z, sp) => { const dx = x - c.pos.x, dz = z - c.pos.z, d = Math.hypot(dx, dz); if (d < .12) return true; c.pos.x += dx / d * Math.min(d, sp * dt); c.pos.z += dz / d * Math.min(d, sp * dt); m.root.rotation.y = damp(m.root.rotation.y, Math.atan2(dx, dz), 9, dt); moving = true; return false; };
  const quit = () => { c.state = 'home'; c.target = null; };
  if (c.state === 'nap') { c.pos.y = .2; if (c.t <= 0 && G.mode === 'play') { const list = G.plates.filter(p => p.state === 'done' && !p.threat && p.doneT > .8 && p !== active()); if (list.length) { c.target = list.sort((a, b) => b.doneT - a.doneT)[0]; c.state = 'stalk'; Sfx.meow(); if (!G.met.cat) { G.met.cat = 1; meme('The cat is awake', 'She has seen an unattended plate.', 1900); Sfx.boom(); } } } }
  else if (c.state === 'stalk') { const t = c.target.table; if (c.target.state !== 'done' || !t) quit(); else { c.pos.y = 0; if (go(t.x + 1.3, t.z + .9, 3.6)) { c.state = 'perch'; c.t = 2.7; c.pos.set(t.x + .66, TOP, t.z + .1); m.root.rotation.y = -1.2; Sfx.swap(); } } }
  else if (c.state === 'perch') {
    const p = c.target, t = p.table; m.head.rotation.z = Math.sin(G.clock * 5) * .12; if (p.state !== 'done' || !t) { c.pos.y = 0; c.pos.x += .9; pop(c.pos, 'CURSES', 26); quit(); }
    else if (c.t <= 0) { t.plate = null; p.table = null; p.state = 'idle'; Sfx.meow(); pop(c.pos, 'oops', 34); const to = V3(t.x - 1.5, 0, t.z + .9); clampRoom(to, .6); arc(p, to, .5, .42, () => { p.safe = 0; hurt(p, 'cat'); if (!canDrive(active())) nextPlate(); }, 1.5); c.pos.y = 0; c.pos.x += .9; quit(); }
  } else if (c.state === 'home') { c.pos.y = 0; if (go(NAP.x, NAP.z, 2.4)) { c.state = 'nap'; c.t = Math.max(3, 9 - G.shift) * (1 + has('cat')); } }
  else if (c.state === 'fed') { c.pos.y = damp(c.pos.y, 0, 10, dt); if (c.t <= 0) quit(); }
  c.run += dt * 11; m.legs.forEach((l, i) => l.rotation.x = moving ? Math.sin(c.run + (i % 3 ? Math.PI : 0)) * .7 : c.state === 'nap' ? -1.4 : 0);
  m.root.scale.y = damp(m.root.scale.y, c.state === 'nap' ? .72 : 1, 8, dt); m.tail.rotation.z = Math.sin(G.clock * 2.4) * .5; if (c.state !== 'perch') m.head.rotation.z = 0;
}
function addRoomba() { const m = makeRoomba(); scene.add(m.root); const r = { m, pos: m.root.position, a: rand(0, 6), stun: 3 }; r.pos.set(8.5, 0, 5.4); G.roombas.push(r); }
function updateRoomba(r, dt) {
  r.stun -= dt; r.m.eye.material.color.setHex(r.stun > 0 ? 0x3a3a3a : (G.clock * 5 | 0) % 2 ? 0xff2a1a : 0xffb0a0); if (r.stun > 0) return;
  const sp = Math.min(3.8, 1.9 + G.shift * .18); r.pos.x += Math.sin(r.a) * sp * dt; r.pos.z += Math.cos(r.a) * sp * dt; const n = pushOut(r.pos, .75);
  if (n) { const l = Math.hypot(n.x, n.z) || 1, vx = Math.sin(r.a), vz = Math.cos(r.a), d = (vx * n.x + vz * n.z) / l; if (d < 0) r.a = Math.atan2(vx - 2 * d * n.x / l, vz - 2 * d * n.z / l) + rand(-.5, .5); }
  const y = r.m.root.rotation; y.y += Math.atan2(Math.sin(r.a - y.y), Math.cos(r.a - y.y)) * Math.min(1, dt * 7);
  for (const p of G.plates) if (p.state === 'idle' && !p.air && p.pos.y < .3 && flat2(p.pos, r.pos) < 1.12) { const dx = p.pos.x - r.pos.x, dz = p.pos.z - r.pos.z, d = Math.hypot(dx, dz) || 1; if (hurt(p, 'roomba')) { p.vel.set(dx / d * 9, 0, dz / d * 9); p.stun = .3; r.a = Math.atan2(-dx, -dz) + rand(-.5, .5); } }
}
const puddleMat = new THREE.MeshBasicMaterial({ color: 0x4fc3e8, transparent: true, opacity: .55 });
function addPuddle(x, z) { const g = new THREE.Group(); [[0, 0, .95], [.6, .3, .6], [-.6, .2, .55]].forEach(([a, b, r], i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 28), puddleMat); m.rotation.x = -Math.PI / 2; m.position.set(a, .012 + i * .002, b); g.add(m); }); const s = mesh(new THREE.ConeGeometry(.32, .85, 4), PAL.mustard, .9, .42, -.6, .025); g.add(s); g.position.set(x, 0, z); scene.add(g); G.puddles.push({ x, z, r: 1.15, g }); }

/* ---------- objective, HUD ---------- */
const stars = n => '★'.repeat(Math.floor(n)) + (n % 1 >= .5 ? '½' : '') || '0';
function objective() {
  const p = active(); let t = null, pos = null;
  if (!p || !canDrive(p) && !p.air) { const n = live().some(canDrive); t = n ? (touch ? 'Hit SWAP' : 'Press Tab') + '. Someone needs you.' : 'Every plate is busy. Reflect on your choices.'; }
  else if (p.state === 'done') { t = 'You are dirty. Get off the table.'; pos = V3(p.pos.x, 2.1, p.pos.z); }
  else if (p.food) { const g = G.guests.filter(g => g.state === 'wait' && (g.food === p.food.type || g.d.any)).sort((a, b) => a.left - b.left)[0]; if (g) { t = `Take the ${FOODS[p.food.type].name} to ${g.d.name}`; pos = V3(g.t.x, 1.9, g.t.z + .2); } else t = 'Nobody ordered this. ' + (touch ? 'YEET it.' : 'E to yeet it.'); }
  else if (p.dirty) { t = 'You are crusty. Go to the spa.'; pos = V3(SPA.x, 2, SPA.z); }
  else { const w = G.pass.map((f, i) => f && [i, Math.min(...G.guests.filter(g => g.state === 'wait' && g.food === f.type).map(g => g.left), 999)]).filter(Boolean).sort((a, b) => a[1] - b[1])[0]; if (w) { t = `Stand under the ${FOODS[G.pass[w[0]].type].name}`; pos = V3(PASS_X[w[0]], 2.6, -5.1); } else t = G.closing && !G.guests.length ? 'Closing up' : 'Waiting on the kitchen'; }
  return { t, pos };
}
// When the target is off screen, a marker on the screen edge points the way.
function pointer(pos) {
  const e = $('ptr'), v = view(); let off = false;
  if (pos) { pr.copy(pos).project(cam); if (pr.z > 1) { pr.x *= -1; pr.y = -1; } off = Math.abs(pr.x) > .94 || Math.abs(pr.y) > .96; }
  e.hidden = !off; if (!off) return;
  const k = 1 / Math.max(Math.abs(pr.x) / .88, Math.abs(pr.y) / .8), x = pr.x * k, y = pr.y * k;
  e.style.transform = `translate(${v.x + (x + 1) / 2 * v.w}px,${v.y + (1 - y) / 2 * v.h}px) rotate(${Math.atan2(-y * v.h, x * v.w)}rad)`;
}
const STATUS = { table: 'being eaten off', done: 'get me OUT', wash: 'in the spa', dead: 'in pieces' };
const SHORT = { table: 'eaten', done: 'done!', wash: 'spa', dead: 'RIP' }; // phone cards are tiny
let hudKey = '';
function hud() {
  $('h-shift').textContent = 'Shift ' + G.shift; const s = Math.max(0, Math.ceil(G.time)); $('h-time').textContent = G.closing ? 'last call' : (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0');
  $('stars').textContent = stars(G.stars); $('h-combo').textContent = 'x' + mult().toFixed(1); $('h-tips').textContent = '$' + G.tips;
  const o = objective(); $('goal').textContent = o.t; arrow.visible = !!o.pos && !G.pov; if (o.pos) arrow.position.set(o.pos.x, o.pos.y + .35 + Math.sin(G.clock * 6) * .14, o.pos.z); arrow.rotation.y = G.clock * 2.5; pointer(o.pos);
  const rows = G.plates.map((p, i) => ({ p, i, on: i === G.active, help: p.state === 'done' && (p.threat || G.cat.target === p), st: p.food && p.state === 'idle' ? (touch ? 'food' : 'has ' + p.food.type) : (touch ? SHORT : STATUS)[p.state] || (p.dirty ? 'crusty' : 'ready') }));
  if (touch) { const a = active(), hop = a && a.state === 'done' ? 'HOP' : 'DASH'; $('p-yeet').classList.toggle('dim', !(a && a.food && a.state === 'idle')); $('p-swap').classList.toggle('dim', !rows.some(r => !r.on && canDrive(r.p))); if ($('p-dash').textContent !== hop) $('p-dash').textContent = hop; }
  const key = rows.map(r => [r.on, r.help, r.st, r.p.hp, r.p.name]).join(); if (key === hudKey) return; hudKey = key;
  const q = $('squad'); q.textContent = ''; q.classList.toggle('many', rows.length > 4);
  rows.forEach(({ p, i, on, help, st }) => { const b = document.createElement('button'); b.className = (on ? 'on ' : '') + (help ? 'help ' : '') + (p.state === 'dead' ? 'rip' : ''); b.title = p.name; b.style.setProperty('--k', p.color); b.innerHTML = `<div class="dish"><i></i><i></i></div><span class="nm">${p.name}</span><span class="st">${st}</span><div class="hp">${[...Array(maxHp())].map((_, k) => `<i class="${k < p.hp ? '' : 'x'}"></i>`).join('')}</div>`; b.onpointerdown = e => { e.preventDefault(); if (canDrive(p)) become(i); }; q.append(b); });
}
function plateTags() {
  for (const p of G.plates) {
    const c = G.cat, danger = p.state === 'done' && (p.threat ? `${p.threatVerb} ${Math.ceil(p.threat)}` : c.target === p ? (c.state === 'perch' ? `CAT IN ${Math.ceil(c.t)}` : 'CAT INCOMING') : 'done');
    if (danger && p !== active()) { p.tag = p.tag || el('warn', '<b></b>'); const b = p.tag.firstChild; if (b.textContent !== danger) b.textContent = danger; b.classList.toggle('soft', danger === 'done'); place(p.tag, p.pos.x + .1, p.pos.y + .95, p.pos.z); } else if (p.tag) { p.tag.remove(); p.tag = null; }
  }
}

/* ---------- run of play ---------- */
function clearWorld() {
  G.guests.forEach(g => { scene.remove(g.m.root); if (g.tag) g.tag.remove(); }); G.items.forEach(i => { scene.remove(i.mesh); if (i.tag) i.tag.remove(); }); G.pass.forEach(f => f && scene.remove(f.mesh)); G.fx.forEach(f => f.end());
  G.roombas.forEach(r => scene.remove(r.m.root)); G.puddles.forEach(p => scene.remove(p.g)); tables.forEach(t => t.guest = t.plate = null);
  Object.assign(G, { guests: [], items: [], pass: [null, null, null, null], fx: [], roombas: [], puddles: [], cooking: [] });
}
function newGame() {
  clearWorld(); G.plates.forEach(p => { scene.remove(p.m.root); if (p.tag) p.tag.remove(); }); nameBag = [];
  Object.assign(G, { perks: {}, plates: [], active: 0, shift: 0, tips: 0, stars: 5, streak: 0, met: {}, slow: 0, focus: null, sinceBreak: 0, overT: 0, end: null, stats: { served: 0, dropped: 0, floor: 0, walkouts: 0, dead: [] } });
  for (let i = 0; i < 4; i++) G.plates.push(newPlate());
  $('title').hidden = $('over').hidden = true; $('hud').hidden = false; canvas.classList.remove('dead'); if (!chef.tag) chef.tag = el('ord'); nextShift();
}
function nextShift() {
  clearWorld(); resetCat(); G.shift++; G.time = 58 + G.shift * 7; G.closing = false; G.spawn = .5; G.shiftTips = 0; G.reviews = []; G.mode = 'play'; hudKey = '';
  G.plates = G.plates.filter(p => { if (p.state === 'dead') { scene.remove(p.m.root); if (p.tag) p.tag.remove(); return false; } return true; });
  G.plates.forEach((p, i) => { clearFood(p); p.table = p.air = null; p.threat = 0; p.state = 'idle'; p.vel.set(0, 0, 0); p.pos.copy(rackSpot(i)); p.pos.y = 0; p.yaw = 0; p.safe = 0; p.stun = 0; p.dash = 0; p.m.body.rotation.x = 0; p.m.root.visible = true; if (p.dirty) setDirty(p, false); });
  G.active = 0; G.plates[0].pos.set(-3.6, 0, -2.9);
  if (G.shift >= 2) addRoomba(); if (G.shift >= 5) { addRoomba(); G.roombas[1].pos.set(-8, 0, 5.6); }
  if (G.shift >= 3) { addPuddle(3, 1.2); addPuddle(-3, -3.2); } if (G.shift >= 6) addPuddle(3, 5.6);
  const s = SHIFTS[Math.min(G.shift, SHIFTS.length) - 1]; meme(s[0], s[1], 2800); Sfx.boom(); $('between').hidden = true; $('hud').hidden = false; Sfx.music(true, 116 + G.shift * 7);
}
function spawner(dt) {
  if (G.closing) { if (!G.guests.length && !live().some(p => p.air) && !G.slow) endShift(); return; }
  G.time -= dt; if (G.time <= 0) { G.closing = true; meme('Last call', 'Finish whoever is seated.', 1700); Sfx.bell(); return; }
  G.spawn -= dt; if (G.spawn <= 0) { const waiting = G.guests.filter(g => g.state !== 'leave').length; G.spawn = spawnGuest() ? (waiting < 1 ? 3 : Math.max(2.8, 7.4 - G.shift * .65) * rand(.8, 1.2)) : 1.2; }
}
function endShift() {
  G.mode = 'perk'; Sfx.win(); Sfx.music(false); $('hud').hidden = true; $('b-title').textContent = `Shift ${G.shift}, survived`;
  $('b-stats').innerHTML = [['Tips tonight', '$' + G.shiftTips], ['Total', '$' + G.tips], ['Rating', stars(G.stars)], ['Plates intact', live().length]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('b-reviews').innerHTML = G.reviews.sort(() => Math.random() - .5).filter((r, i, a) => a.findIndex(q => q[2] === r[2]) === i).slice(0, 3).map(([n, s, t]) => `<blockquote><b>${n} <span>${'★'.repeat(s)}</span></b>${t}</blockquote>`).join('');
  const hurtAny = live().some(p => p.hp < maxHp()), pool = PERKS.filter(k => (k.id !== 'heal' || hurtAny) && (k.id !== 'adopt' || live().length < 8) && (!['union', 'rule', 'cat'].includes(k.id) || !has(k.id)) && (k.id !== 'grip' || has('grip') < 3));
  let three = pool.sort(() => Math.random() - .5).slice(0, 3); if (live().length <= 2 && !three.some(k => k.id === 'adopt')) three[0] = PERKS.find(k => k.id === 'adopt');
  $('perklist').textContent = ''; three.forEach(k => { const b = document.createElement('button'); b.innerHTML = `<b>${k.name}</b>${k.text}`; b.onclick = () => takePerk(k.id); $('perklist').append(b); }); $('between').hidden = false;
}
function takePerk(id) {
  if (G.mode !== 'perk') return; G.perks[id] = has(id) + 1;
  if (id === 'heal') G.plates.forEach(p => { p.hp = maxHp(); p.cracks = []; repaint(p); }); if (id === 'hp') G.plates.forEach(p => p.hp++); if (id === 'adopt') G.plates.push(newPlate());
  G.stars = Math.min(5, G.stars + .5); Sfx.cash(); nextShift();
}
function endGame(why) { if (G.end) return; G.end = why; G.overT = why === 'stars' ? 1.8 : 3; if (why === 'stars') { G.slow = Math.max(G.slow, 1.6); canvas.classList.add('dead'); meme('Zero stars', 'The internet has spoken.', 2200, 'rip'); Sfx.boom(); setTimeout(Sfx.sad, 400); } }

/* ---------- the obituary ---------- */
let obit = '';
async function gameOver() {
  G.mode = 'over'; Sfx.music(false); const rec = G.tips > best; if (rec) { best = G.tips; try { localStorage.setItem('dd-best', best); } catch (e) {} }
  const d = G.stats.dead[G.stats.dead.length - 1], broke = G.end === 'plates', idle = live()[0] || G.plates[0], star = broke ? d : { name: idle.name, color: idle.color, line: 'Not broken. Just unemployed.' };
  const cause = broke ? CAUSES[d.cause][0] : 'a series of 1 star reviews';
  const head = broke ? `${star.name}, plate, dead at shift ${G.shift}` : `${star.name}, plate, unemployed at shift ${G.shift}`;
  const facts = [[G.stats.served, 'meals carried on its face'], [G.stats.floor, 'of them off the floor'], [G.stats.dead.length, 'colleagues in the bin'], ['$' + G.tips, 'in tips, never received']];
  obit = `OBITUARY: ${head}. Cause: ${cause}. ${star.line} Served ${G.stats.served} meals (${G.stats.floor} off the floor) and earned $${G.tips} in tips it never received. #DinerDish`;
  $('o-title').textContent = broke ? 'It\'s plover' : 'You got plated'; $('o-text').textContent = rec ? `New personal best: $${G.tips}. Put it on the fridge, next to the other plates.` : `You made $${G.tips}. Your best is $${best}. The dishwasher believes in you.`;
  try { await document.fonts.ready; } catch (e) {}
  const c = drawCard(star, head, cause, facts, broke); $('card').src = c.toDataURL('image/png'); $('card').alt = obit; card = c;
  $('over').hidden = false; $('hud').hidden = true; canvas.classList.remove('dead');
}
let card = null;
function wrap(g, text, x, y, w, lh, max = 9) { let l = '', n = 0; for (const t of text.split(' ')) { if (g.measureText(l + t).width > w && l) { g.fillText(l.trim(), x, y + n++ * lh); l = ''; if (n >= max) return y + n * lh; } l += t + ' '; } g.fillText(l.trim(), x, y + n++ * lh); return y + n * lh; }
function drawCard(p, head, cause, facts, broke) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d'), I = '#1c1614';
  g.fillStyle = '#efe7d6'; g.fillRect(0, 0, 1080, 1350); g.fillStyle = 'rgba(80,50,20,.05)'; for (let i = 0; i < 900; i++) g.fillRect(rand(0, 1080), rand(0, 1350), rand(1, 5), 2);
  g.fillStyle = I; g.textAlign = 'center'; g.font = '92px Shrikhand, Georgia, serif'; g.fillText('The Daily Crumb', 540, 112); g.fillRect(50, 140, 980, 5); g.fillRect(50, 151, 980, 2);
  g.font = '700 26px "Courier Prime", monospace'; g.textAlign = 'left'; g.fillText('Obituaries', 54, 186); g.textAlign = 'right'; g.fillText('Price: one plate', 1026, 186); g.fillRect(50, 202, 980, 2);
  g.textAlign = 'left'; g.font = '700 58px Georgia, serif'; let y = wrap(g, head, 54, 272, 980, 64, 3);
  // portrait
  const px = 54, py = y - 22, pw = 520, ph = 958 - py; g.save(); g.beginPath(); g.rect(px, py, pw, ph); g.clip(); g.fillStyle = '#b9b2a4'; g.fillRect(px, py, pw, ph);
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 26; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; g.beginPath(); g.moveTo(px + pw / 2 + Math.cos(a) * 240, py + ph / 2 + Math.sin(a) * 240); g.lineTo(px + pw / 2 + Math.cos(a) * 600, py + ph / 2 + Math.sin(a) * 600); g.stroke(); }
  const cx = px + pw / 2, cy = py + ph / 2 - 10, R = Math.min(190, ph * .38); g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(cx, cy + R + 30, R * .9, 20, 0, 0, 7); g.fill();
  g.fillStyle = '#fbf8f0'; g.strokeStyle = I; g.lineWidth = 9; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#6d675d'; g.lineWidth = 20; g.beginPath(); g.arc(cx, cy, R * .84, 0, 7); g.stroke();
  [-1, 1].forEach(s => { g.fillStyle = '#fff'; g.strokeStyle = I; g.lineWidth = 7; g.beginPath(); g.arc(cx + s * 54, cy - 38, 44, 0, 7); g.fill(); g.stroke(); g.fillStyle = I; g.beginPath(); g.arc(cx + s * 54 + 9, cy - 38 + s * 13, 21, 0, 7); g.fill(); });
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = I; g.lineWidth = 11; g.beginPath(); g.arc(cx, cy + 34, 48, .25, Math.PI - .25); g.stroke();
  if (broke) { g.lineWidth = 8; [[-2.3, 1], [-.5, -1], [.9, 1]].forEach(([a, s]) => { g.beginPath(); g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(a + .2 * s) * R * .76, cy + Math.sin(a + .2 * s) * R * .76); g.lineTo(cx + Math.cos(a - .1 * s) * R * .6, cy + Math.sin(a - .1 * s) * R * .6); g.lineTo(cx + Math.cos(a + .3 * s) * R * .42, cy + Math.sin(a + .3 * s) * R * .42); g.stroke(); }); }
  g.fillStyle = I; g.save(); g.translate(px + pw - 20, py + 20); g.rotate(Math.PI / 4); g.fillRect(-150, 26, 300, 50); g.restore(); g.restore(); g.strokeStyle = I; g.lineWidth = 4; g.strokeRect(px, py, pw, ph);
  g.fillStyle = I; g.font = 'italic 25px Georgia, serif'; g.fillText('Pictured in happier, cleaner times.', px, py + ph + 36);
  // story
  g.font = '33px Georgia, serif'; let sy = wrap(g, broke ? `Taken from us by ${cause}.` : `Let go after ${cause}.`, 606, py + 30, 424, 43, 6) + 18; sy = wrap(g, p.line, 606, sy, 424, 43, 5) + 18; wrap(g, 'The family asks for privacy, and for people to please stop stacking them wet.', 606, sy, 424, 43, 5);
  // tallies
  const fy = py + ph + 72; g.fillRect(50, fy, 980, 4); facts.forEach(([n, t], i) => { const x = 54 + i * 248; g.font = `84px ${MEME}`; g.fillStyle = '#c23322'; g.fillText(n, x, fy + 100, 226); g.fillStyle = I; g.font = '25px Georgia, serif'; wrap(g, t, x, fy + 140, 216, 30, 3); });
  g.fillStyle = '#c23322'; g.fillRect(0, 1262, 1080, 88); g.fillStyle = '#fff6dd'; g.font = '48px Shrikhand, Georgia, serif'; g.fillText('Diner Dish', 54, 1322); g.textAlign = 'right'; g.font = `40px ${MEME}`; g.fillText('POV: YOU ARE THE PLATE', 1026, 1321); return c;
}

/* ---------- buttons ---------- */
const start = () => { Sfx.init(); newGame(); };
$('b-start').onclick = start; $('b-again').onclick = start; $('b-pause').onclick = () => pause(true); $('b-resume').onclick = () => pause(false); $('b-mute').onclick = mute; $('b-pov').onclick = pov; names();
['b-pause', 'b-mute', 'b-pov'].forEach(i => $(i).addEventListener('click', e => e.currentTarget.blur()));
$('b-copy').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(obit); b.textContent = 'Copied. Go traumatize the group chat.'; } catch (x) { b.textContent = 'Copy blocked, sorry'; } setTimeout(() => b.textContent = 'Copy obituary text', 2200); };
{ // Saving is a plain download everywhere, except inside a Claude artifact, which has its own save prompt.
  const b = $('b-save'), hosted = window.claude && claude.use;
  const blob = () => new Promise(r => card.toBlob(r, 'image/png'));
  if (!hosted) { b.hidden = false; b.onclick = async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(await blob()); a.download = 'plate-obituary.png'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }; }
  else claude.use('downloads').then(d => { if (d) { b.hidden = false; b.onclick = async () => { try { await d.save({ filename: 'plate-obituary.png', data: await blob() }); } catch (x) {} }; } }).catch(() => {});
}

/* ---------- camera and frame ---------- */
const look = V3(0, 0, 0), want = V3(), eyeP = V3(0, 16, 16), tmp = V3();
function camera(dt) {
  const v = view(), asp = v.w / v.h; cam.aspect = asp; let fov = 34;
  if (G.mode === 'title') { const n = W / H < 1; hero.pos.x = W / H < .72 ? .42 : n ? 1.02 : clamp(1.687 * W / H - 1.68, 0, 1.02); want.set(n ? 0 : -.75, n ? (W / H < .72 ? -.35 : .55) : 1.5, 5); eyeP.set(n ? 0 : -.75, n ? 2.1 : 1.95, n ? 12.4 : 10.6); cam.position.copy(eyeP); cam.lookAt(want); cam.fov = 38; cam.updateProjectionMatrix(); look.set(0, 0, 0); return; }
  const p = active();
  if (G.focus && G.slow > 0) { want.copy(G.focus); tmp.set(G.focus.x, 6.5, G.focus.z + 7.5); }
  else if (G.pov && p && p.state !== 'dead') { const h = p.state === 'table' || p.state === 'done' ? Math.PI : p.yaw, s = Math.sin(h), c = Math.cos(h); want.set(p.pos.x + s * 5, p.pos.y + .7, p.pos.z + c * 5); tmp.set(p.pos.x - s * .85, p.pos.y + 1.45, p.pos.z - c * .85); fov = 72; }
  else {
    // Pull back until about 15 floor units fit across. Tall views also look down more steeply and follow the plate sideways.
    const px = p ? p.pos.x : 0, pz = p ? p.pos.z : 0, tall = clamp((1.25 - asp) / .4, 0, 1), fx = px * (.14 + tall * .3), d = Math.max(22.6, 15 / (.6114 * asp)), a = .786 + tall * .2;
    want.set(fx, 0, -1.15 + tall * .35 + pz * .08); tmp.set(fx, Math.sin(a) * d, want.z + Math.cos(a) * d);
  }
  const k = G.pov && !G.focus ? 14 : 5; look.lerp(want, 1 - Math.exp(-k * dt)); eyeP.lerp(tmp, 1 - Math.exp(-k * dt)); cam.position.copy(eyeP); shake = Math.max(0, shake - dt * 1.6); if (shake) cam.position.add(tmp.set(rand(-1, 1) * shake, rand(-1, 1) * shake, 0).multiplyScalar(.45)); cam.lookAt(look); cam.fov = damp(cam.fov, fov, 7, dt); cam.updateProjectionMatrix();
}
function step(real) {
  const dt = G.slow > 0 ? real * .16 : real; if (memeT > 0 && (memeT -= real) <= 0) $('meme').textContent = '';
  G.clock = (G.clock || 0) + dt; diner.chef.root.position.y = .6 + Math.max(0, chef.bob) * Math.abs(Math.sin(G.clock * 12)) * .22; chef.bob = (chef.bob || 0) - dt; diner.chef.mood(chef.bob > 0 ? 'mad' : 'ok'); diner.foam.forEach((f, i) => f.position.y = .82 + Math.sin(G.clock * 2 + i) * .04);
  if (G.mode === 'title') { updatePlate(hero, 0, dt); G.guests.forEach(g => updateGuest(g, dt)); updateCat(dt); return; }
  if (G.mode !== 'play') return;
  if (G.slow > 0 && (G.slow -= real) <= 0) { G.slow = 0; G.focus = null; if (!G.end) canvas.classList.remove('dead'); }
  if (!G.end && !live().length) endGame('plates'); if (G.end && (G.overT -= real) <= 0) return gameOver();
  const sb = G.sinceBreak | 0; G.sinceBreak += dt; if ((G.sinceBreak | 0) !== sb) diner.setDays(G.sinceBreak | 0);
  if (!G.end) spawner(dt); if (G.mode !== 'play') return; kitchen(dt);
  G.plates.forEach((p, i) => p.state !== 'dead' && updatePlate(p, i, dt)); G.guests.forEach(g => updateGuest(g, dt)); G.guests = G.guests.filter(g => { if (g.gone) { scene.remove(g.m.root); if (g.tag) g.tag.remove(); } return !g.gone; });
  if (!canDrive(active()) && !(active() && active().air)) nextPlate(true);
  items(dt); updateCat(dt); G.roombas.forEach(r => updateRoomba(r, dt)); G.fx.forEach(f => { f.t += dt; f.up(f, dt); }); G.fx = G.fx.filter(f => { if (f.t >= f.life) f.end(); return f.t < f.life; });
  const a = active(); ring.visible = !!a && a.state === 'idle' && !a.air && !G.pov; if (ring.visible) { ring.position.set(a.pos.x, a.pos.x < -8.2 && a.pos.z < -.6 ? .14 : .025, a.pos.z); ring.material.color.setHex(a.wob > .3 ? PAL.tomato : PAL.mustard); }
  for (const g of [...G.guests, chef]) if (g.tag && g.sayT > 0 && (g.sayT -= dt) <= 0) { const s = g.tag.querySelector('.say'); if (s) s.remove(); }
}
function labels() { if (G.mode !== 'play') return; for (const g of G.guests) if (g.tag) { place(g.tag, g.pos.x, g.pos.y + (touch ? 2.85 : g.pic.hidden ? 2.95 : 3.75), g.pos.z); const s = g.sayT > 0 && g.tag.querySelector('.say'); if (s) { const v = view(), x = (pr.x + 1) / 2 * v.w, h = s.offsetWidth / 2 + 6; s.style.translate = `${clamp(x, h, Math.max(h, v.w - h)) - x}px 0`; } } place(chef.tag, 2.7, 2.2, -6.3); plateTags(); hud(); }
function render() {
  const v = view(), y0 = H - v.y - v.h; renderer.setScissorTest(false);
  if (v !== FULL && touch) { renderer.setViewport(0, 0, W, H); renderer.setClearColor(PAL.deep); renderer.clear(); renderer.setScissor(v.x, y0, v.w, v.h); renderer.setScissorTest(true); }
  renderer.setViewport(v.x, y0, v.w, v.h); renderer.shadowMap.autoUpdate = true; renderer.render(scene, cam);
  const g = G.mode === 'play' && !G.pov && !G.slow ? G.guests.filter(g => g.plate && ['eat', 'photo'].includes(g.state)).sort((a, b) => a.time - b.time)[0] : null; const box = $('cam');
  // Open in the front corner whose table is free, so the feed never hides a plate in trouble.
  if (g && box.hidden) { const busy = t => !!(t.guest || t.plate); const a = active(); box.classList.toggle('left', touch ? !!a && a.pos.x > 0 : busy(tables[5]) && !busy(tables[3])); }
  box.hidden = !g; if (!g) return;
  const r = $('cam').getBoundingClientRect(), p = g.plate; pip.position.set(p.pos.x + .12, p.pos.y + .45, p.pos.z + .36); tmp.set(g.pos.x, g.pos.y + 1.92, g.pos.z + .2); pip.lookAt(tmp); $('camtext').textContent = g.state === 'photo' ? 'say cheese' : g.kind === 'chad' ? 'rep ' + (1 + (g.time * .7 | 0)) : ['help', 'nom', 'why', 'nom nom'][(g.time * 1.4 | 0) % 4];
  renderer.setViewport(r.left + 4, H - r.bottom + 4, r.width - 8, r.height - 8); renderer.setScissor(r.left + 4, H - r.bottom + 4, r.width - 8, r.height - 8); renderer.setScissorTest(true); renderer.shadowMap.autoUpdate = false;
  const m = p.m; m.eyes.forEach(e => e.g.visible = false); m.holder.visible = arrow.visible = false; renderer.render(scene, pip); m.holder.visible = true; m.eyes.forEach(e => e.g.visible = true); renderer.setScissorTest(false);
}

/* ---------- title scene ---------- */
G.shift = 6; G.met = {}; G.stats = { dead: [] }; G.reviews = []; resetCat(); G.cat.t = 1e9;
nameBag = [PLATE_NAMES[0]]; const hero = newPlate(); hero.pos.set(1.02, 0, 5.7); hero.yaw = -.12; G.plates.push(hero); G.active = 0; G.stats = { served: 0, dropped: 0, floor: 0, dead: [] };
[['stavros', 1], ['brenda', 2], ['raccoon', 5], ['nana', 0]].forEach(([k, t]) => { const g = seatGuest(k, tables[t]); g.pos.set(tables[t].x, .12, tables[t].z - 1.42); });
let last = 0;
function frame(t) { requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!auto) step(dt); camera(dt); labels(); render(); }
resize(); requestAnimationFrame(frame);
// Test hook: DD.sim(seconds, inputFn) plays the game without waiting for real time.
window.DD = { G, step, dash, yeet, cycle, newGame, takePerk, objective, hurt, active, sim(sec, fn) { auto = fn || (() => ({ x: 0, z: 0 })); for (let i = 0; i < sec * 60; i++) { step(1 / 60); if (G.mode !== 'play') break; } for (let i = 0; i < 40; i++) camera(1 / 30); labels(); render(); }, live() { auto = null; } };
}
