// Dev only: a mediocre employee. Load it in the console to playtest: DDbot(seconds)
window.DDbot = (sec, o = {}) => {
  const { G } = DD; let stuck = 0, side = 1, lx = 0, lz = 0;
  const log = window.botlog = window.botlog || [];
  DD.sim(sec, () => {
    const p = DD.active(); if (!p) return { x: 0, z: 0 };
    const danger = G.plates.findIndex(q => q !== p && q.state === 'done' && (q.threat || G.cat.target === q)); if (danger >= 0 && !p.food && Math.random() < (o.skill ?? .03)) DD.cycle();
    const t = DD.objective().pos; if (!t) return { x: 0, z: 0 };
    if (p.state === 'done') return { x: 0, z: 1 };
    let dx = t.x - p.pos.x, dz = t.z - p.pos.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    if (Math.hypot(p.pos.x - lx, p.pos.z - lz) < .02) stuck++; else stuck = Math.max(0, stuck - .5); lx = p.pos.x; lz = p.pos.z;
    if (stuck > 12) { p._d = 30; side = Math.random() < .5 ? 1 : -1; stuck = 0; }
    if (p._d > 0) { p._d--; return { x: -dz * side, z: dx * side }; }
    return { x: dx, z: dz };
  });
  return { mode: G.mode, shift: G.shift, time: +G.time.toFixed(1), tips: G.tips, stars: G.stars, streak: G.streak, guests: G.guests.map(g => g.kind + ':' + g.state).join(' '), plates: G.plates.map(p => p.state + '/' + p.hp + (p.dirty ? 'd' : '')).join(' '), cat: G.cat.state, ...G.stats, dead: G.stats.dead.map(d => d.cause).join() };
};
