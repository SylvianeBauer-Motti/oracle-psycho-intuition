// Moteur visuel de l'Atelier d'intention : mandala (Soleil / Lotus) et jardin (jour / nuit).
// draw*(ctx, w, h, t, time, bonus) : t = progression 0..1, time = secondes, bonus = au-delà du hasard.
(function (global) {
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const lerp = (a, b, k) => a + (b - a) * k;
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

  // ---------- MANDALA ----------
  const PALETTES = {
    soleil: { bg: ['#2a1d5c', '#080a1f'], glow: '255,170,80', cols: ['#ffd166', '#ffb347', '#ff8c42', '#ff6b4a', '#f9475e', '#e23e57', '#ffe29a', '#c2185b', '#ff9f68', '#40c9a2', '#8e44ad', '#ffcf56'], core: '#fff3c4' },
    lotus: { bg: ['#2b1758', '#09071e'], glow: '255,120,190', cols: ['#ff6fb5', '#ff9ecd', '#f15bb5', '#d16ba5', '#c86dd7', '#9b5de5', '#ffafcc', '#fee440', '#ff8fab', '#5ee7df', '#ffc6ff'], core: '#fff0f8' },
  };
  const mandalaCache = {};
  function mandalaModel(pole) {
    if (mandalaCache[pole]) return mandalaCache[pole];
    const r = rng(pole === 'soleil' ? 11 : 23), P = PALETTES[pole];
    const rings = []; let rad = 0.05;
    const shapes = ['petal', 'petal', 'leaf', 'drop', 'petal', 'arch', 'petal', 'leaf', 'dots', 'petal', 'drop'];
    for (let i = 0; i < 11; i++) {
      const k = [8, 12, 12, 16, 16, 24, 24, 32, 36, 32, 48][i];
      const len = 0.035 + r() * 0.03 + i * 0.003;
      rings.push({ k, rad, len, wid: (TAU * rad / k) * (0.9 + r() * 0.5), shape: shapes[i], c1: pick(r, P.cols), c2: pick(r, P.cols), c3: pick(r, P.cols), spin: (r() < .5 ? -1 : 1) * (0.02 + r() * 0.05), off: r() * TAU });
      rad += len * 0.85 + 0.012;
    }
    const dust = [];
    for (let i = 0; i < 1600; i++) { const ring = rings[Math.floor(r() * rings.length)]; dust.push({ sx: r() - .5, sy: r() - .5, a: r() * TAU, rr: ring.rad + ring.len * (r() * .9), c: pick(r, P.cols), s: .6 + r() * 1.8, ph: r() * TAU, sp: .2 + r() * .8 }); }
    const sparks = []; for (let i = 0; i < 160; i++) sparks.push({ a: r() * TAU, d: .42 + r() * .2, s: .6 + r() * 2, ph: r() * TAU });
    return (mandalaCache[pole] = { rings, dust, sparks, P, outer: rad });
  }
  function petalPath(g, shape, len, wid) {
    g.beginPath();
    if (shape === 'dots') { g.arc(0, len * .55, wid * .32, 0, TAU); return; }
    if (shape === 'arch') { g.moveTo(-wid / 2, 0); g.bezierCurveTo(-wid / 2, len * 1.1, wid / 2, len * 1.1, wid / 2, 0); g.closePath(); return; }
    if (shape === 'drop') { g.moveTo(0, 0); g.bezierCurveTo(wid * .9, len * .5, wid * .5, len, 0, len); g.bezierCurveTo(-wid * .5, len, -wid * .9, len * .5, 0, 0); return; }
    if (shape === 'leaf') { g.moveTo(0, 0); g.quadraticCurveTo(wid * .75, len * .5, 0, len); g.quadraticCurveTo(-wid * .75, len * .5, 0, 0); return; }
    g.moveTo(0, 0); g.bezierCurveTo(wid * .8, len * .25, wid * .55, len * .85, 0, len); g.bezierCurveTo(-wid * .55, len * .85, -wid * .8, len * .25, 0, 0);
  }
  function drawMandala(g, w, h, t, time, bonus, pole = 'soleil') {
    const M = mandalaModel(pole), P = M.P, S = Math.min(w, h), cx = w / 2, cy = h / 2;
    const bg = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * .75);
    bg.addColorStop(0, P.bg[0]); bg.addColorStop(1, P.bg[1]); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const halo = g.createRadialGradient(cx, cy, 0, cx, cy, S * (.25 + .3 * t + (bonus ? .1 : 0)));
    halo.addColorStop(0, `rgba(${P.glow},${.12 + .35 * t})`); halo.addColorStop(1, `rgba(${P.glow},0)`); g.fillStyle = halo; g.fillRect(0, 0, w, h);
    const scale = S * .78 / (M.outer * 2) * 1.0;
    g.save(); g.translate(cx, cy);
    // poussière colorée : dispersée au hasard, puis en orbite autour des anneaux
    g.globalCompositeOperation = 'lighter';
    const e = ease(t);
    for (const d of M.dust) {
      const a = d.a + time * d.sp * .15 * (1 - e * .7);
      const ox = d.sx * w * 1.05 + Math.sin(time * d.sp + d.ph) * 14, oy = d.sy * h * 1.05 + Math.cos(time * d.sp * .8 + d.ph) * 14;
      const tx = Math.cos(a) * d.rr * scale, ty = Math.sin(a) * d.rr * scale;
      const x = lerp(ox, tx, e * .92), y = lerp(oy, ty, e * .92);
      g.globalAlpha = .35 + .4 * (0.5 + 0.5 * Math.sin(time * 2 + d.ph));
      g.fillStyle = d.c; g.beginPath(); g.arc(x, y, d.s * (S / 900), 0, TAU); g.fill();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // anneaux qui éclosent du centre vers l'extérieur
    const N = M.rings.length;
    M.rings.forEach((R, i) => {
      const a = ease(t * (N + 2) / N * 1.0 * N - i * 0.92 + 0.0 > 0 ? (t * (N + 1.5) - i) : 0);
      if (a <= 0) return;
      g.save(); g.rotate(R.off + time * R.spin);
      const len = R.len * scale * (0.4 + 0.6 * a), wid = R.wid * scale * (0.5 + 0.5 * a), base = R.rad * scale;
      g.globalAlpha = a;
      for (let j = 0; j < R.k; j++) {
        g.save(); g.rotate(j * TAU / R.k); g.translate(0, base);
        const grd = g.createLinearGradient(0, 0, 0, len);
        grd.addColorStop(0, R.c1); grd.addColorStop(.6, R.c2); grd.addColorStop(1, R.c3);
        g.fillStyle = grd; petalPath(g, R.shape, len, wid); g.fill();
        g.strokeStyle = 'rgba(255,245,220,.55)'; g.lineWidth = Math.max(.6, S / 1400); g.stroke();
        if (R.shape === 'petal' || R.shape === 'drop') { g.fillStyle = 'rgba(255,255,240,.55)'; g.beginPath(); g.arc(0, len * .62, wid * .1, 0, TAU); g.fill(); }
        g.restore();
      }
      g.restore();
    });
    // cœur
    const ca = ease(t * 6);
    if (ca > 0) {
      const cr = M.rings[0].rad * scale * 1.1 * ca;
      const cg = g.createRadialGradient(0, 0, 0, 0, 0, cr); cg.addColorStop(0, P.core); cg.addColorStop(.6, P.cols[0]); cg.addColorStop(1, P.cols[3]);
      g.fillStyle = cg; g.beginPath(); g.arc(0, 0, cr, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 13; i++) { const an = i * 2.39996, rr = Math.sqrt(i / 13) * cr * .7; g.beginPath(); g.arc(Math.cos(an + time * .3) * rr, Math.sin(an + time * .3) * rr, cr * .06, 0, TAU); g.fill(); }
    }
    // au-delà du hasard : couronne de rayons, étincelles et pulsation
    if (bonus) {
      const pulse = .5 + .5 * Math.sin(time * 2.2), out = M.outer * scale;
      g.globalCompositeOperation = 'lighter';
      g.save(); g.rotate(time * .05);
      for (let i = 0; i < 72; i++) { const an = i * TAU / 72, l1 = out * 1.02, l2 = out * (1.12 + (i % 2 ? .06 : .14) + pulse * .03);
        const gr = g.createLinearGradient(Math.cos(an) * l1, Math.sin(an) * l1, Math.cos(an) * l2, Math.sin(an) * l2); gr.addColorStop(0, `rgba(${P.glow},.75)`); gr.addColorStop(1, `rgba(${P.glow},0)`);
        g.strokeStyle = gr; g.lineWidth = S / 300; g.beginPath(); g.moveTo(Math.cos(an) * l1, Math.sin(an) * l1); g.lineTo(Math.cos(an) * l2, Math.sin(an) * l2); g.stroke(); }
      g.restore();
      for (const s of M.sparks) { const tw = Math.max(0, Math.sin(time * 3 + s.ph)); if (tw < .2) continue; const x = Math.cos(s.a + time * .04) * S * s.d, y = Math.sin(s.a + time * .04) * S * s.d, z = s.s * S / 500 * tw;
        g.fillStyle = 'rgba(255,250,225,.9)'; g.beginPath(); g.moveTo(x, y - z * 3); g.lineTo(x + z * .6, y); g.lineTo(x, y + z * 3); g.lineTo(x - z * .6, y); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x - z * 3, y); g.lineTo(x, y + z * .6); g.lineTo(x + z * 3, y); g.lineTo(x, y - z * .6); g.closePath(); g.fill(); }
      const hb = g.createRadialGradient(0, 0, out * .9, 0, 0, out * 1.4); hb.addColorStop(0, `rgba(${P.glow},0)`); hb.addColorStop(.5, `rgba(${P.glow},${.15 + .15 * pulse})`); hb.addColorStop(1, `rgba(${P.glow},0)`);
      g.fillStyle = hb; g.beginPath(); g.arc(0, 0, out * 1.4, 0, TAU); g.fill();
      g.globalCompositeOperation = 'source-over';
    }
    g.restore();
  }

  // ---------- JARDIN ----------
  let gardenModel = null;
  function buildGarden() {
    const r = rng(5);
    const segs = [];
    (function branch(x, y, len, ang, depth, order) {
      const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
      segs.push({ x, y, x2, y2, depth, order, w: Math.max(.002, .018 * Math.pow(.68, order)) });
      if (order >= 7) return;
      const n = order < 2 ? 2 : (r() < .3 ? 3 : 2);
      for (let i = 0; i < n; i++) { let a = ang + (i - (n - 1) / 2) * (.42 + order * .05 + r() * .2) + (r() - .5) * .3; a = lerp(a, -Math.PI / 2, order < 3 ? .25 : .08); branch(x2, y2, len * (.74 + r() * .1), a, depth, order + 1); }
    })(.5, .80, .15, -Math.PI / 2, 0, 0);
    const tips = segs.filter(s => s.order >= 3);
    const leaves = []; for (const s of tips) for (let i = 0; i < (s.order >= 6 ? 2 : s.order >= 4 ? 2 : 3); i++) { const k = r(); leaves.push({ x: lerp(s.x, s.x2, k) + (r() - .5) * .06, y: lerp(s.y, s.y2, k) + (r() - .5) * .05 + (s.order <= 4 ? .02 : 0), rad: .014 + r() * .016, sh: r(), th: r(), blossom: r() < .6, bc: r(), ph: r() * TAU }); }
    leaves.sort((a, b) => a.sh - b.sh);
    const flowers = []; for (let i = 0; i < 230; i++) { const y = .80 + Math.pow(r(), .8) * .19; flowers.push({ x: r(), y, type: pick(r, ['daisy', 'tulip', 'poppy', 'lavender', 'bell', 'daisy', 'rose', 'cosmos']), c: r(), th: r() * .85, size: .6 + (y - .8) * 6 + r() * .4, ph: r() * TAU }); }
    flowers.sort((a, b) => a.y - b.y);
    const grass = []; for (let i = 0; i < 700; i++) grass.push({ x: r(), y: .78 + r() * .22, h: .015 + r() * .03, b: (r() - .5) * .012, sh: r() });
    grass.sort((a, b) => a.y - b.y);
    const bushes = [[.08, .80, .09], [.92, .81, .1], [.22, .84, .06], [.8, .85, .07], [.36, .86, .05], [.66, .87, .05]].map(([x, y, s]) => ({ x, y, s, blobs: Array.from({ length: 14 }, () => ({ dx: (r() - .5) * 1.6, dy: -r() * .9, rr: .35 + r() * .45, sh: r() })), roses: Array.from({ length: 9 }, () => ({ dx: (r() - .5) * 1.4, dy: -r() * .9, c: r(), th: r() })) }));
    const bgTrees = Array.from({ length: 16 }, () => ({ x: r(), y: .64 + r() * .07, s: .02 + r() * .025, th: r(), sh: r() }));
    const butterflies = Array.from({ length: 22 }, () => ({ x: r(), y: .3 + r() * .5, th: .25 + r() * .7, c: r(), ph: r() * TAU, sp: .5 + r(), s: .8 + r() * .7 }));
    const fireflies = Array.from({ length: 140 }, () => ({ x: r(), y: .3 + r() * .65, th: r() * .9, ph: r() * TAU, sp: .3 + r() * .8 }));
    const stars = Array.from({ length: 260 }, () => ({ x: r(), y: r() * .62, s: r(), ph: r() * TAU }));
    const clouds = Array.from({ length: 5 }, () => ({ x: r(), y: .08 + r() * .25, s: .06 + r() * .06, sp: .004 + r() * .006 }));
    const petals = Array.from({ length: 70 }, () => ({ x: r(), y: r(), ph: r() * TAU, sp: .02 + r() * .04, c: r() }));
    const perches = segs.filter(s => s.order === 3).sort(() => r() - .5).slice(0, 4);
    const flyers = Array.from({ length: 7 }, () => ({ y: .1 + r() * .25, sp: .02 + r() * .025, ph: r(), s: .6 + r() * .6, th: .3 + r() * .6 }));
    gardenModel = { perches, flyers, segs, leaves, flowers, grass, bushes, bgTrees, butterflies, fireflies, stars, clouds, petals };
    return gardenModel;
  }
  // Touffes de feuillage pré-dessinées (feuilles une à une), réutilisées partout.
  const puffCache = {};
  function puffs(kind) {
    if (puffCache[kind]) return puffCache[kind];
    const pal = { jour: ['#2f7a34', '#3d8f3a', '#4ea64a', '#62b851', '#7cc85e', '#9bd877'], nuit: ['#0f2a2c', '#143436', '#1a4042', '#204c4c', '#2a5a58', '#356a64'], sec: ['#8a8466', '#968f6e', '#a29a78', '#7d775c', '#aea683', '#8f8a6a'] }[kind];
    const out = [];
    for (let v = 0; v < 6; v++) {
      const r = rng(100 + v + kind.length * 17), S = 160, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
      const leaves = [];
      for (let i = 0; i < 95; i++) { const a = r() * TAU, d = Math.sqrt(r()) * S * .4; leaves.push({ x: S / 2 + Math.cos(a) * d, y: S / 2 + Math.sin(a) * d * .9, rot: r() * TAU, l: 9 + r() * 9, w: 4 + r() * 3.5 }); }
      leaves.sort((a, b) => a.y - b.y);
      for (const L of leaves) { const shade = clamp((L.y / S) * 1.1 - .1 + (r() - .5) * .3); const col = pal[Math.round((1 - shade) * (pal.length - 1))];
        g.save(); g.translate(L.x, L.y); g.rotate(L.rot); g.fillStyle = col; g.beginPath(); g.moveTo(-L.l, 0); g.quadraticCurveTo(0, -L.w, L.l, 0); g.quadraticCurveTo(0, L.w, -L.l, 0); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = .8; g.beginPath(); g.moveTo(-L.l * .8, 0); g.lineTo(L.l * .8, 0); g.stroke(); g.restore(); }
      out.push(c);
    }
    return (puffCache[kind] = out);
  }
  function blossom(g, x, y, rr, col, ph) {
    g.fillStyle = col; for (let k = 0; k < 5; k++) { const a = ph + k * TAU / 5; g.beginPath(); g.ellipse(x + Math.cos(a) * rr * .5, y + Math.sin(a) * rr * .5, rr * .45, rr * .3, a, 0, TAU); g.fill(); }
    g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(x, y, rr * .22, 0, TAU); g.fill();
  }
  function bird(g, x, y, s, col, time, ph, night) { // oiseau rond posé
    g.save(); g.translate(x, y);
    if (night) { // chouette
      g.fillStyle = '#6b5a4e'; g.beginPath(); g.ellipse(0, 0, s * .8, s, 0, 0, TAU); g.fill();
      g.fillStyle = '#d9c7a8'; g.beginPath(); g.ellipse(0, s * .25, s * .5, s * .6, 0, 0, TAU); g.fill();
      g.fillStyle = '#6b5a4e'; g.beginPath(); g.moveTo(-s * .7, -s * .7); g.lineTo(-s * .45, -s * 1.15); g.lineTo(-s * .2, -s * .8); g.moveTo(s * .7, -s * .7); g.lineTo(s * .45, -s * 1.15); g.lineTo(s * .2, -s * .8); g.fill();
      const blink = (Math.sin(time * 1.3 + ph) > .97) ? .15 : 1;
      for (const sx of [-1, 1]) { g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(sx * s * .32, -s * .4, s * .27, 0, TAU); g.fill(); g.fillStyle = '#1b1b1b'; g.beginPath(); g.ellipse(sx * s * .32, -s * .4, s * .13, s * .13 * blink, 0, 0, TAU); g.fill(); }
      g.fillStyle = '#e8a33d'; g.beginPath(); g.moveTo(-s * .08, -s * .2); g.lineTo(s * .08, -s * .2); g.lineTo(0, -s * .05); g.fill();
    } else {
      const hop = Math.max(0, Math.sin(time * 2 + ph)) * s * .15;
      g.translate(0, -hop);
      g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, s, s * .8, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(-s * .8, -s * .1); g.lineTo(-s * 1.6, -s * .5); g.lineTo(-s * 1.4, s * .1); g.fill();
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(s * .2, s * .25, s * .55, s * .4, 0, 0, TAU); g.fill();
      g.fillStyle = col; g.beginPath(); g.arc(s * .7, -s * .55, s * .5, 0, TAU); g.fill();
      g.fillStyle = '#222'; g.beginPath(); g.arc(s * .85, -s * .65, s * .09, 0, TAU); g.fill();
      g.fillStyle = '#f4a259'; g.beginPath(); g.moveTo(s * 1.15, -s * .6); g.lineTo(s * 1.5, -s * .5); g.lineTo(s * 1.15, -s * .42); g.fill();
    }
    g.restore();
  }
  const DAYF = ['#ff6b9d', '#ffb347', '#ffd23f', '#e85d75', '#c77dff', '#ff8fab', '#ffffff', '#7bdff2', '#ff5d5d', '#f7a1c4'];
  const NIGHTF = ['#9bf6ff', '#e0aaff', '#ffffff', '#caffbf', '#a0c4ff', '#ffc6ff', '#bdb2ff', '#fdffb6'];
  function flowerShape(g, f, x, y, sz, col, night, time) {
    const sway = Math.sin(time * 1.2 + f.ph) * sz * .15;
    const stem = sz * (f.type === 'lavender' ? 3.2 : 2.6);
    g.strokeStyle = night ? '#2f5a52' : '#4f9a3a'; g.lineWidth = Math.max(1, sz * .14); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + sway * .5, y - stem * .5, x + sway, y - stem); g.stroke();
    if (!night) { g.fillStyle = '#5cab43'; g.beginPath(); g.ellipse(x + sz * .25, y - stem * .4, sz * .35, sz * .13, -.6, 0, TAU); g.fill(); }
    const hx = x + sway, hy = y - stem;
    if (night) { g.shadowColor = col; g.shadowBlur = sz * 2.5; }
    g.fillStyle = col;
    if (f.type === 'lavender') { for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(hx, hy + i * sz * .3, sz * .22, sz * .17, 0, 0, TAU); g.fill(); } }
    else if (f.type === 'tulip') { g.beginPath(); g.moveTo(hx - sz * .5, hy); g.quadraticCurveTo(hx - sz * .6, hy - sz * .9, hx - sz * .2, hy - sz * 1.1); g.lineTo(hx, hy - sz * .7); g.lineTo(hx + sz * .2, hy - sz * 1.1); g.quadraticCurveTo(hx + sz * .6, hy - sz * .9, hx + sz * .5, hy); g.quadraticCurveTo(hx, hy + sz * .35, hx - sz * .5, hy); g.fill(); }
    else if (f.type === 'bell') { for (const dx of [-.5, .1, .6]) { g.beginPath(); g.arc(hx + dx * sz, hy + sz * .3 + Math.abs(dx) * sz * .3, sz * .3, 0, Math.PI, true); g.fill(); } }
    else if (f.type === 'rose') { for (let i = 3; i > 0; i--) { g.fillStyle = col; g.beginPath(); g.arc(hx, hy, sz * .25 * i, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1; g.beginPath(); g.arc(hx, hy, sz * .25 * i - 1, .3 * i, .3 * i + 4); g.stroke(); } }
    else { const n = f.type === 'poppy' ? 4 : f.type === 'cosmos' ? 8 : 10, pr = sz * (f.type === 'poppy' ? .55 : .5);
      for (let k = 0; k < n; k++) { const a = k * TAU / n + f.ph; g.beginPath(); g.ellipse(hx + Math.cos(a) * pr * .7, hy + Math.sin(a) * pr * .7, pr * (f.type === 'poppy' ? .7 : .55), pr * (f.type === 'poppy' ? .6 : .22), a, 0, TAU); g.fill(); }
      g.shadowBlur = 0; g.fillStyle = f.type === 'poppy' ? '#2b1b17' : '#ffcf3f'; g.beginPath(); g.arc(hx, hy, pr * .3, 0, TAU); g.fill(); }
    g.shadowBlur = 0;
  }
  function butterfly(g, x, y, s, col, time, ph) {
    const flap = Math.abs(Math.sin(time * 9 + ph)) * .85 + .15;
    g.save(); g.translate(x, y);
    for (const side of [-1, 1]) {
      g.save(); g.scale(side * flap, 1);
      g.fillStyle = col; g.beginPath(); g.ellipse(s * .55, -s * .35, s * .6, s * .45, -.5, 0, TAU); g.fill();
      g.fillStyle = col; g.beginPath(); g.ellipse(s * .45, s * .3, s * .4, s * .32, .5, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(s * .7, -s * .45, s * .13, 0, TAU); g.fill();
      g.fillStyle = 'rgba(40,20,30,.55)'; g.beginPath(); g.arc(s * .95, -s * .25, s * .08, 0, TAU); g.fill();
      g.restore();
    }
    g.fillStyle = '#3a2a22'; g.beginPath(); g.ellipse(0, 0, s * .09, s * .5, 0, 0, TAU); g.fill();
    g.strokeStyle = '#3a2a22'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -s * .45); g.lineTo(-s * .2, -s * .8); g.moveTo(0, -s * .45); g.lineTo(s * .2, -s * .8); g.stroke();
    g.restore();
  }
  function drawGarden(g, w, h, t, time, bonus, pole = 'jour') {
    const M = gardenModel || buildGarden(), night = pole === 'nuit', e = ease(t), U = Math.min(w, h * 1.6);
    const X = (x) => x * w, Y = (y) => y * h;
    // ciel
    const sky = g.createLinearGradient(0, 0, 0, h * .8);
    if (night) { sky.addColorStop(0, '#060a24'); sky.addColorStop(.6, lerpCol('#141a3c', '#24205a', e)); sky.addColorStop(1, lerpCol('#1b2240', '#3d2c6b', e)); }
    else { sky.addColorStop(0, lerpCol('#b9c3cc', '#5fb8f0', e)); sky.addColorStop(.7, lerpCol('#dfe1dd', '#bfe6ff', e)); sky.addColorStop(1, lerpCol('#ece6da', '#fff1d6', e)); }
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    if (night) {
      for (const s of M.stars) { const a = (.25 + .75 * e) * (.4 + .6 * Math.abs(Math.sin(time * (.5 + s.s) + s.ph))); g.fillStyle = `rgba(255,255,240,${a})`; g.beginPath(); g.arc(X(s.x), Y(s.y), .5 + s.s * 1.4, 0, TAU); g.fill(); }
      const mx = X(.82), my = Y(.16), mr = U * .045;
      const mh = g.createRadialGradient(mx, my, mr * .5, mx, my, mr * (4 + e * 3)); mh.addColorStop(0, `rgba(230,230,255,${.25 + .35 * e})`); mh.addColorStop(1, 'rgba(230,230,255,0)'); g.fillStyle = mh; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f4f1de'; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill(); g.fillStyle = 'rgba(200,195,170,.5)'; g.beginPath(); g.arc(mx - mr * .3, my - mr * .2, mr * .2, 0, TAU); g.arc(mx + mr * .35, my + mr * .3, mr * .14, 0, TAU); g.fill();
    } else {
      const sx = X(.83), sy = Y(.15), sr = U * (.04 + .015 * e);
      if (e > 0) { const sh = g.createRadialGradient(sx, sy, sr * .6, sx, sy, sr * 5); sh.addColorStop(0, `rgba(255,220,120,${.55 * e})`); sh.addColorStop(1, 'rgba(255,220,120,0)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
        g.save(); g.translate(sx, sy); g.rotate(time * .05); g.strokeStyle = `rgba(255,214,102,${.45 * e})`; g.lineWidth = U * .004; for (let i = 0; i < 16; i++) { g.rotate(TAU / 16); g.beginPath(); g.moveTo(sr * 1.3, 0); g.lineTo(sr * (1.8 + (i % 2) * .5), 0); g.stroke(); } g.restore(); }
      g.fillStyle = lerpCol('#e9e2c9', '#ffd447', e); g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.fill();
      for (const c of M.clouds) { const cx = X(((c.x + time * c.sp) % 1.3) - .15), cy = Y(c.y), cs = U * c.s; g.fillStyle = `rgba(255,255,255,${.65 + .2 * e})`; g.beginPath(); g.arc(cx, cy, cs * .5, 0, TAU); g.arc(cx + cs * .45, cy - cs * .2, cs * .45, 0, TAU); g.arc(cx + cs * .9, cy, cs * .4, 0, TAU); g.arc(cx + cs * .45, cy + cs * .1, cs * .45, 0, TAU); g.fill(); }
    }
    if (bonus && !night) { // arc-en-ciel
      const rc = ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93']; g.save(); g.globalAlpha = .45 + .1 * Math.sin(time); g.lineWidth = U * .014;
      rc.forEach((c, i) => { g.strokeStyle = c; g.beginPath(); g.arc(X(.5), Y(.86), U * (.52 - i * .014), Math.PI * 1.05, Math.PI * 1.95); g.stroke(); }); g.restore(); }
    if (bonus && night) { // étoiles filantes
      for (let i = 0; i < 3; i++) { const p = ((time * .35 + i * .37) % 1), x0 = X(.15 + i * .25 + p * .3), y0 = Y(.05 + p * .25 + i * .03); const gr = g.createLinearGradient(x0, y0, x0 - U * .12, y0 - U * .05); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = gr; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 - U * .12, y0 - U * .05); g.stroke(); } }
    // collines et arbres lointains
    const hill = (y0, c, amp) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, Y(y0)); for (let x = 0; x <= 1.001; x += .05) g.lineTo(X(x), Y(y0 - Math.sin(x * 5 + amp) * .025 - Math.sin(x * 11 + amp * 2) * .01)); g.lineTo(w, h); g.lineTo(0, h); g.fill(); };
    hill(.68, night ? lerpCol('#1a2236', '#1f3346', e) : lerpCol('#cfc6aa', '#a8d58a', e), 1);
    for (const b of M.bgTrees) { if (b.th > e + .1) continue; const x = X(b.x), y = Y(b.y), s = U * b.s * (.5 + .5 * e); g.fillStyle = night ? '#1b2c3a' : lerpCol('#8a8466', '#6b4a33', e); g.fillRect(x - s * .08, y - s * .4, s * .16, s * .5); g.fillStyle = night ? lerpCol('#203a4a', '#2a4f5e', b.sh) : lerpCol(lerpCol('#a39c7e', '#5d9e45', e), '#86c46a', b.sh * e); g.beginPath(); g.arc(x, y - s * .7, s * .55, 0, TAU); g.arc(x - s * .35, y - s * .45, s * .4, 0, TAU); g.arc(x + s * .35, y - s * .45, s * .4, 0, TAU); g.fill(); }
    hill(.78, night ? lerpCol('#18202e', '#1c3a3a', e) : lerpCol('#c2b894', '#8cc96b', e), 3);
    // arbre central
    const tg = .45 + .55 * e, maxOrder = 2 + e * 5.5;
    g.lineCap = 'round';
    for (const s of M.segs) { if (s.order > maxOrder) continue; const k = clamp(maxOrder - s.order); const ox = X(.5), oy = Y(.80);
      const x1 = ox + (X(s.x) - ox) * tg, y1 = oy + (Y(s.y) - oy) * tg, x2 = ox + (X(lerp(s.x, s.x2, k)) - ox) * tg, y2 = oy + (Y(lerp(s.y, s.y2, k)) - oy) * tg;
      g.strokeStyle = night ? '#2a2230' : '#6b4a33'; g.lineWidth = Math.max(1, s.w * U * tg); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
    const leafOn = clamp((e - .2) / .7), bloomOn = clamp((e - .45) / .5);
    for (const L of M.leaves) { if (L.th > leafOn) continue; const ox = X(.5), oy = Y(.80); const x = ox + (X(L.x) - ox) * tg + Math.sin(time + L.ph) * 2, y = oy + (Y(L.y) - oy) * tg, rr = L.rad * U * tg * (.6 + .4 * leafOn);
      const pf = puffs(night ? 'nuit' : 'jour'); g.drawImage(pf[Math.floor(L.sh * 6)], x - rr * 1.5, y - rr * 1.5, rr * 3, rr * 3);
      if (L.blossom && L.th < bloomOn) { const bc = night ? NIGHTF[Math.floor(L.bc * NIGHTF.length)] : ['#ffc2d4', '#ff8fb1', '#ffffff', '#ffd6e0', '#ff6f9c'][Math.floor(L.bc * 5)];
        if (night) { g.shadowColor = bc; g.shadowBlur = rr * 1.2; } for (let k = 0; k < 3; k++) blossom(g, x + Math.cos(k * 2.1 + L.ph) * rr * .7, y + Math.sin(k * 2.1 + L.ph) * rr * .6, rr * .38, bc, L.ph + k); g.shadowBlur = 0; } }
    // oiseaux posés (jour) ou chouette (nuit)
    M.perches.forEach((s, i) => { if (night ? (i > 0 || e < .6) : e < .65 + i * .08) return; const ox = X(.5), oy = Y(.80); bird(g, ox + (X(s.x2) - ox) * tg, oy + (Y(s.y2) - oy) * tg - U * .012, U * (night ? .022 : .013), ['#e76f51', '#4cc9f0', '#f4d35e', '#f28482'][i], time, i * 1.7, night); });
    // buissons fleuris
    for (const B of M.bushes) { const s = U * B.s * (.55 + .45 * e); const pf = puffs(night ? 'nuit' : 'jour'), ps = puffs('sec');
      for (const b of B.blobs) { const bx = X(B.x) + b.dx * s, by = Y(B.y) + b.dy * s, br = b.rr * s * 1.5, k = Math.floor(b.sh * 6);
        if (!night && e < 1) { g.globalAlpha = 1; g.drawImage(ps[k], bx - br, by - br, br * 2, br * 2); g.globalAlpha = e; }
        g.drawImage(pf[k], bx - br, by - br, br * 2, br * 2); g.globalAlpha = 1; }
      for (const r of B.roses) { if (r.th > e - .2) continue; const c = night ? NIGHTF[Math.floor(r.c * NIGHTF.length)] : DAYF[Math.floor(r.c * DAYF.length)]; if (night) { g.shadowColor = c; g.shadowBlur = s * .15; } blossom(g, X(B.x) + r.dx * s, Y(B.y) + r.dy * s, s * .11, c, r.c * 6); g.shadowBlur = 0; } }
    // herbes et fleurs, du fond vers l'avant
    let fi = 0;
    for (const gr of M.grass) {
      while (fi < M.flowers.length && M.flowers[fi].y < gr.y) { const f = M.flowers[fi++]; if (f.th > e) continue; const grow = clamp((e - f.th) * 4); const col = night ? NIGHTF[Math.floor(f.c * NIGHTF.length)] : DAYF[Math.floor(f.c * DAYF.length)]; flowerShape(g, f, X(f.x), Y(f.y), U * .011 * f.size * (.4 + .6 * grow), col, night, time); }
      const hh = gr.h * U * (.4 + .6 * e) * .9; g.strokeStyle = night ? lerpCol('#173a33', '#2a5a4c', gr.sh) : lerpCol(lerpCol('#a59c78', '#4f9a3a', e), '#8fd16a', gr.sh * e); g.lineWidth = 1.4; g.beginPath(); g.moveTo(X(gr.x), Y(gr.y)); g.quadraticCurveTo(X(gr.x) + gr.b * U * .4, Y(gr.y) - hh * .6, X(gr.x) + gr.b * U + Math.sin(time * 1.5 + gr.x * 20) * 2, Y(gr.y) - hh); g.stroke();
    }
    if (!night) for (const f of M.flyers) { if (f.th > e) continue; const x = X(((f.ph + time * f.sp) % 1.2) - .1), y = Y(f.y + Math.sin(time * .8 + f.ph * 9) * .01), s = U * .012 * f.s, fl = Math.sin(time * 7 + f.ph * 20) * s * .6;
      g.strokeStyle = '#3d405b'; g.lineWidth = Math.max(1.2, s * .18); g.beginPath(); g.moveTo(x - s, y - fl); g.quadraticCurveTo(x - s * .4, y - s * .3, x, y); g.quadraticCurveTo(x + s * .4, y - s * .3, x + s, y - fl); g.stroke(); }
    // papillons le jour, lucioles la nuit
    if (!night) { for (const b of M.butterflies) { if (b.th > e) continue; const x = X(b.x + Math.sin(time * .3 * b.sp + b.ph) * .06), y = Y(b.y + Math.sin(time * .7 * b.sp + b.ph * 2) * .04); butterfly(g, x, y, U * .016 * b.s, ['#ff8fab', '#ffd166', '#9bf6ff', '#c77dff', '#ff9f1c', '#80ed99', '#ff5d8f'][Math.floor(b.c * 7)], time, b.ph); } }
    else { g.globalCompositeOperation = 'lighter'; for (const f of M.fireflies) { if (f.th > e * 1.05) continue; const x = X(f.x + Math.sin(time * .25 * f.sp + f.ph) * .03), y = Y(f.y + Math.cos(time * .3 * f.sp + f.ph) * .03), a = .3 + .7 * Math.max(0, Math.sin(time * 2 * f.sp + f.ph));
        const fg = g.createRadialGradient(x, y, 0, x, y, U * .008); fg.addColorStop(0, `rgba(240,255,160,${a})`); fg.addColorStop(.25, `rgba(220,255,120,${a * .6})`); fg.addColorStop(1, 'rgba(220,255,120,0)'); g.fillStyle = fg; g.beginPath(); g.arc(x, y, U * .008, 0, TAU); g.fill(); } g.globalCompositeOperation = 'source-over'; }
    // bonus : pétales qui tombent le jour, tourbillon de lucioles la nuit
    if (bonus) {
      if (!night) for (const p of M.petals) { const y = ((p.y + time * p.sp) % 1), x = p.x + Math.sin(time + p.ph) * .02; g.fillStyle = ['#ffc2d4', '#ffffff', '#ff8fb1'][Math.floor(p.c * 3)]; g.save(); g.translate(X(x), Y(y)); g.rotate(time + p.ph); g.beginPath(); g.ellipse(0, 0, U * .005, U * .0028, 0, 0, TAU); g.fill(); g.restore(); }
      else { g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 60; i++) { const a = i * .5 + time * .6, rr = U * (.06 + i * .0035), x = X(.5) + Math.cos(a) * rr, y = Y(.42) + Math.sin(a) * rr * .6; const fg = g.createRadialGradient(x, y, 0, x, y, U * .01); fg.addColorStop(0, 'rgba(255,240,170,.9)'); fg.addColorStop(1, 'rgba(255,240,170,0)'); g.fillStyle = fg; g.beginPath(); g.arc(x, y, U * .01, 0, TAU); g.fill(); } g.globalCompositeOperation = 'source-over'; }
    }
  }
  // ---------- JARDIN AQUARELLE (illustrations : ébauche → intermédiaire → significatif) ----------
  // L'image « significative » (arc-en-ciel le jour, étoile filante la nuit) n'apparaît qu'au-delà
  // du hasard. Si une illustration manque, on se replie sur le jardin dessiné.
  const imgs = {};
  function charger(nom, fichier = 'jardin-' + nom + '.webp') {
    if (imgs[nom] !== undefined) return imgs[nom];
    const im = new Image(); imgs[nom] = null;
    im.onload = () => { imgs[nom] = im; }; im.onerror = () => { imgs[nom] = false; };
    im.src = '/assets/intention/' + fichier;
    return null;
  }
  for (const p of ['jour', 'nuit']) for (const e of ['ebauche', 'jeune', 'intermediaire', 'significatif']) charger(p + '-' + e);
  // versions verticales (téléphone tenu droit), utilisées dès qu'une série jour ou nuit est complète
  const JARDIN_V = ['jour-ebauche', 'jour-jeune', 'jour-intermediaire', 'jour-significatif', 'nuit-ebauche', 'nuit-jeune', 'nuit-intermediaire', 'nuit-significatif'];
  for (const n of JARDIN_V) charger(n + '-v', 'jardin-' + n + '-v.webp');
  let melangeBonus = 0;
  const motes = Array.from({ length: 90 }, (_, i) => { const r = rng(900 + i); return { x: r(), y: r(), ph: r() * TAU, sp: .2 + r() * .8, s: r(), c: r() }; });
  // decal : décalage horizontal en fraction de la largeur de l'image (pour aligner deux illustrations)
  function couvrir(g, im, w, h, zoom, alpha, decal = 0) {
    if (!im || alpha <= 0) return;
    const k = Math.max(w / im.width, h / im.height) * zoom, dw = im.width * k, dh = im.height * k;
    g.globalAlpha = Math.min(1, alpha); g.drawImage(im, (w - dw) / 2 + decal * dw, (h - dh) * .55, dw, dh); g.globalAlpha = 1;
  }
  function drawGardenArt(g, w, h, t, time, bonus, pole = 'jour') {
    const night = pole === 'nuit';
    const v = w < h * .95 && ['ebauche', 'intermediaire', 'significatif'].every((e) => imgs[pole + '-' + e + '-v']) ? '-v' : '';
    const eb = imgs[pole + '-ebauche' + v], jeune = imgs[pole + '-jeune' + v], mid = imgs[pole + '-intermediaire' + v], sig = imgs[pole + '-significatif' + v];
    if (!eb || !sig) return drawGarden(g, w, h, t, time, bonus, pole);
    melangeBonus += ((bonus ? 1 : 0) - melangeBonus) * .025;
    const e = ease(t), zoom = 1.05 + Math.sin(time * .045) * .012;
    // Les illustrations ne sont pas plantées exactement au même endroit : chaque image est décalée
    // pour que le pied de la pousse, du jeune arbre et du grand arbre tombe au même point (mesuré).
    const D = v ? (night ? { eb: -.009, je: 0, mi: -.015, si: -.011 } : { eb: -.008, je: 0, mi: -.016, si: -.006 }) : { eb: .013, je: .012, mi: -.008, si: -.006 };
    g.fillStyle = night ? '#141a3c' : '#bfe0f5'; g.fillRect(0, 0, w, h);
    couvrir(g, eb, w, h, zoom, 1, D.eb);
    // la petite pousse devient un jeune arbre, puis le grand arbre : fondus successifs
    // repères : z = 0 (hasard pur) → jeune arbre à 36 % ; z = 1 → jeune arbre entier, grand arbre à 39 % ;
    // z = 1,96 (seuil) → grand arbre entier ; au-delà → pleine floraison
    if (jeune && mid) { couvrir(g, jeune, w, h, zoom, clamp((e - .1) / .4), D.je); couvrir(g, mid, w, h, zoom, clamp((e - .5) / .4), D.mi); }
    else if (mid) couvrir(g, mid, w, h, zoom, clamp((e - .12) / .55), D.mi);
    else couvrir(g, sig, w, h, zoom, clamp((e - .3) / .7) * .75); // en attendant l'image intermédiaire
    couvrir(g, sig, w, h, zoom, melangeBonus, D.si);
    const U = Math.min(w, h * 1.6);
    if (!night) {
      // pollen doré qui monte doucement, plus dense à mesure que le jardin s'épanouit
      g.globalCompositeOperation = 'lighter';
      motes.forEach((m, i) => { if (i / motes.length > e * .7 + melangeBonus * .3) return; const y = 1 - ((m.y + time * .012 * m.sp) % 1), x = m.x + Math.sin(time * .4 * m.sp + m.ph) * .015, a = .18 + .32 * Math.abs(Math.sin(time * m.sp + m.ph));
        const r = U * (.0012 + m.s * .0016), gr = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r * 2.5); gr.addColorStop(0, `rgba(255,246,200,${a})`); gr.addColorStop(.4, `rgba(255,236,170,${a * .5})`); gr.addColorStop(1, 'rgba(255,236,170,0)'); g.fillStyle = gr; g.beginPath(); g.arc(X(x), Y(y), r * 2.5, 0, TAU); g.fill(); });
      g.globalCompositeOperation = 'source-over';
      if (melangeBonus > .05) motes.slice(0, 60).forEach((m) => { const y = (m.y + time * .03 * m.sp) % 1, x = m.x + Math.sin(time + m.ph) * .02; g.globalAlpha = melangeBonus * .9; g.fillStyle = ['#ffc2d4', '#ffffff', '#ff9fbf'][Math.floor(m.c * 3)]; g.save(); g.translate(X(x), Y(y)); g.rotate(time * m.sp + m.ph); g.beginPath(); g.ellipse(0, 0, U * .006, U * .0032, 0, 0, TAU); g.fill(); g.restore(); g.globalAlpha = 1; });
    } else {
      // étoiles qui scintillent et lucioles de plus en plus nombreuses
      motes.forEach((m) => { if (m.y > .38) return; const a = .2 + .6 * Math.max(0, Math.sin(time * (.6 + m.sp) + m.ph)); g.fillStyle = `rgba(255,255,240,${a})`; g.beginPath(); g.arc(X(m.x), Y(m.y * .9), .6 + m.s * 1.2, 0, TAU); g.fill(); });
      g.globalCompositeOperation = 'lighter';
      motes.forEach((m, i) => { if (i / motes.length > e * .75 + melangeBonus * .25) return; const x = m.x + Math.sin(time * .2 * m.sp + m.ph) * .03, y = .35 + m.y * .6 + Math.cos(time * .25 * m.sp + m.ph) * .03, a = .25 + .75 * Math.max(0, Math.sin(time * 1.6 * m.sp + m.ph));
        const r = U * .009, gr = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r); gr.addColorStop(0, `rgba(255,245,160,${a})`); gr.addColorStop(.3, `rgba(240,230,120,${a * .5})`); gr.addColorStop(1, 'rgba(240,230,120,0)'); g.fillStyle = gr; g.beginPath(); g.arc(X(x), Y(y), r, 0, TAU); g.fill(); });
      g.globalCompositeOperation = 'source-over';
      if (melangeBonus > .3) for (let i = 0; i < 2; i++) { const p = ((time * .3 + i * .5) % 1); if (p > .35) continue; const k = p / .35, x0 = X(.1 + i * .45 + k * .25), y0 = Y(.06 + k * .14 + i * .05); const gr = g.createLinearGradient(x0, y0, x0 - U * .1, y0 - U * .045); gr.addColorStop(0, `rgba(255,255,255,${(1 - k) * melangeBonus})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = gr; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 - U * .1, y0 - U * .045); g.stroke(); }
    }
    function X(x) { return x * w; } function Y(y) { return y * h; }
  }
  // ---------- LE HÉRISSON (Tychoscope à l'écran) ----------
  // Le hérisson part du milieu ; sa position suit l'écart cumulé vers le terrier tiré au sort
  // (t = 0,32 + 0,27·z, voir intention.html). Au-delà du hasard, il rentre et fait la fête.
  // Illustrations facultatives (assets/intention/herisson-*.png) ; sinon, dessin vectoriel.
  for (const n of ['decor-jour', 'decor-nuit', 'decor-crepuscule', 'v-jour', 'v-nuit', 'v-crepuscule', 'marche', 'marche2', 'pieds', 'diag1', 'diag2', 'renifle', 'saute', 'assis', 'panneau', 'gamelle', 'mange', 'mache']) charger('herisson-' + n, 'herisson-' + n + '.webp');
  for (const n of ['lapin-regarde', 'lapin-applaudit', 'rougegorge-pose', 'rougegorge-pose2', 'rougegorge-vol', 'chouette-pose', 'chouette-pose2', 'chouette-vol1', 'chouette-vol2']) charger(n, n + '.webp');
  const oiseau = { x: null, y: null, dir: 1, nuit: null, part: false };
  // Rouge-gorge (jour) ou chouette (nuit) : posé sur un rocher, il traverse parfois le ciel et
  // tourne au-dessus de la maison du hérisson quand celui-ci rentre, au-delà du hasard.
  // L'oiseau attend le hérisson sur le rocher à côté de sa maison, tourné vers lui ; il ne
  // s'envole que pour fêter son arrivée au-delà du hasard (et pour la relève aube/crépuscule).
  function dessinerOiseau(g, w, h, U, perche, maison, fete, time, nuitVoulue, eclat = 1, herissonX = .5) {
    // Relève à l'aube et au crépuscule : l'oiseau en place s'envole hors de l'écran, puis l'autre
    // arrive de l'autre côté et se pose ; l'un ne se transforme jamais en l'autre.
    if (oiseau.nuit === null) oiseau.nuit = nuitVoulue;
    if (nuitVoulue !== oiseau.nuit && !oiseau.part) oiseau.part = true;
    const nuit = oiseau.nuit;
    // deux attitudes posées qui alternent de temps en temps (il tourne la tête, regarde autour)
    const deux = Math.sin(time * .55) > .3 ? '2' : '', nomPose = nuit ? 'chouette-pose' : 'rougegorge-pose';
    const pose = imgs[nomPose + deux] || imgs[nomPose]; if (!pose) return;
    const vol = nuit ? (Math.sin(time * 8) > 0 ? imgs['chouette-vol1'] : imgs['chouette-vol2'] || imgs['chouette-vol1']) : imgs['rougegorge-vol'];
    // Toutes les 38 s, un vol de 11 s : il décolle du rocher, fait une grande boucle dans le ciel
    // (demi-tour au loin) et revient se poser en ralentissant. Jamais de saut d'un point à l'autre.
    const cycle = 38, duree = 11, phase = time % cycle, k = phase / duree, enBoucle = false && k < 1; // vols de promenade désactivés : il reste posé à attendre
    const vers = perche.x < .5 ? 1 : -1, ampX = .62, haut0 = Math.max(.12, perche.y - .5);
    let cx, cy;
    const sortie = perche.x < .5 ? 1.15 : -.15; // il s'en va du côté opposé à son rocher
    if (oiseau.part) {
      cx = sortie; cy = .08;
      if (oiseau.x !== null && (oiseau.x > 1.1 || oiseau.x < -.1)) { oiseau.nuit = nuitVoulue; oiseau.part = false; oiseau.x = sortie; oiseau.y = .1; return; }
    } else if (fete) { cx = maison.x + Math.cos(time * 1.4) * .07; cy = maison.y - .2 + Math.sin(time * 2.8) * .03; }
    else if (enBoucle) {
      const lisse = .5 - .5 * Math.cos(2 * Math.PI * k); // 0 → 1 → 0, avec départ et arrivée en douceur
      cx = perche.x + vers * ampX * lisse;
      cy = perche.y - (perche.y - haut0) * Math.pow(Math.sin(Math.PI * k), .7) - .05 * Math.sin(2 * Math.PI * k) + Math.sin(time * 3) * .006 * Math.sin(Math.PI * k);
    } else { cx = perche.x; cy = perche.y; }
    if (oiseau.x === null) { oiseau.x = cx; oiseau.y = cy; }
    // sur la boucle, il suit le tracé ; s'il en est loin (fin de fête), il le rejoint en volant
    const ecart = Math.hypot(cx - oiseau.x, cy - oiseau.y), suit = oiseau.part ? .025 : enBoucle && ecart < .03 ? 1 : .05;
    const avant = oiseau.x; oiseau.x += (cx - oiseau.x) * suit; oiseau.y += (cy - oiseau.y) * suit;
    const surRocher = !oiseau.part && Math.hypot(oiseau.x - perche.x, oiseau.y - perche.y) < .006, enVol = fete || oiseau.part || !surRocher;
    const dx = oiseau.x - avant;
    if (Math.abs(dx) > .0004) oiseau.dir = dx > 0 ? 1 : -1; else if (!enVol) oiseau.dir = herissonX > perche.x ? 1 : -1;
    const im = enVol ? vol : pose; if (!im) return;
    const haut = U * (enVol ? (nuit ? .085 : .07) : (nuit ? .07 : .05)), larg = haut * im.width / im.height;
    // le rouge-gorge regarde vers la gauche dans les images d'origine ; la chouette, vers la droite
    const retourne = nuit ? oiseau.dir : -oiseau.dir;
    const batte = enVol && !nuit ? .85 + .15 * Math.abs(Math.sin(time * 14)) : 1;
    // posé, il enfonce légèrement les pattes dans le haut arrondi du rocher (fondu à l'approche)
    const pres = Math.max(0, 1 - Math.hypot(oiseau.x - perche.x, oiseau.y - perche.y) / .03), cale = enVol ? 0 : U * (nuit ? .005 : .009) * pres;
    g.save(); g.translate(oiseau.x * w, oiseau.y * h + cale); g.scale(retourne, batte); if (eclat < 1) g.filter = `brightness(${Math.min(1, eclat + .04)}) saturate(.92)`;
    g.drawImage(im, -larg / 2, -haut, larg, haut); g.restore();
  }
  const hz = { x: .5, vx: 0, dir: 1, pas: 0, dernier: 0, fete: 0 };
  const deco = (() => { const r = rng(77); return {
    fleurs: Array.from({ length: 70 }, () => ({ x: r(), y: .70 + r() * .28, c: r(), s: .6 + r() * .8, ph: r() * TAU })),
    herbe: Array.from({ length: 420 }, () => ({ x: r(), y: .66 + r() * .34, h: .012 + r() * .022, b: (r() - .5) * .01, sh: r() })).sort((a, b) => a.y - b.y),
    arbres: Array.from({ length: 9 }, () => ({ x: r(), s: .05 + r() * .05, sh: r() })),
    nuages: Array.from({ length: 5 }, () => ({ x: r(), y: .06 + r() * .2, s: .05 + r() * .05, sp: .003 + r() * .004 })),
    coeurs: Array.from({ length: 14 }, () => ({ dx: (r() - .5) * .08, ph: r(), sp: .4 + r() * .5, c: r() })),
  }; })();
  function terrier(g, x, y, U, actif, time) {
    if (actif) { const p = .5 + .5 * Math.sin(time * 2.5); const gr = g.createRadialGradient(x, y - U * .02, 0, x, y - U * .02, U * .14); gr.addColorStop(0, `rgba(255,236,170,${.35 + .25 * p})`); gr.addColorStop(1, 'rgba(255,236,170,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y - U * .02, U * .14, 0, TAU); g.fill(); }
    g.fillStyle = '#8a6a4a'; g.beginPath(); g.ellipse(x, y, U * .085, U * .05, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#7a5a3c'; g.beginPath(); g.ellipse(x, y + U * .002, U * .09, U * .016, 0, 0, TAU); g.fill();
    g.fillStyle = '#2e1f17'; g.beginPath(); g.ellipse(x, y - U * .004, U * .04, U * .03, 0, Math.PI, 0); g.fill();
    for (let i = 0; i < 9; i++) { const a = Math.PI + i * Math.PI / 8; g.fillStyle = ['#ff8fab', '#ffd166', '#ffffff', '#c77dff'][i % 4]; g.beginPath(); g.arc(x + Math.cos(a) * U * .095, y + Math.sin(a) * U * .055, U * .007, 0, TAU); g.fill(); }
  }
  // Panneau en bois avec un cœur, planté devant la maison du hérisson.
  function panneau(g, x, y, U, echelle = 1) {
    const im = imgs['herisson-panneau'];
    if (im) { const haut = U * .12 * echelle, larg = haut * im.width / im.height; g.drawImage(im, x - larg / 2, y - haut, larg, haut); return; }
    g.fillStyle = '#8a5a36'; g.fillRect(x - U * .003, y - U * .07, U * .006, U * .07);
    g.fillStyle = '#c8935f'; g.beginPath(); g.roundRect(x - U * .026, y - U * .095, U * .052, U * .034, U * .006); g.fill();
    const s = U * .009, cx = x, cy = y - U * .078; g.fillStyle = '#ff6f91';
    g.beginPath(); g.moveTo(cx, cy + s * .9); g.bezierCurveTo(cx - s * 1.6, cy - s * .2, cx - s * .6, cy - s * 1.3, cx, cy - s * .45); g.bezierCurveTo(cx + s * .6, cy - s * 1.3, cx + s * 1.6, cy - s * .2, cx, cy + s * .9); g.fill();
  }
  // Le lapin, voisin du terrier qui n'est pas la maison du hérisson : il regarde, sort quand le
  // hérisson s'approche (psi-missing : visite chez le lapin), applaudit quand il rentre chez lui.
  function lapin(g, x, y, U, sortie, regard, fete, time) {
    const im = imgs[fete ? 'lapin-applaudit' : 'lapin-regarde'] || (fete && imgs['lapin-regarde']);
    if (im) {
      // lapin entier, assis dans son terrier ; il s'avance vers l'entrée quand le hérisson approche,
      // et sort se mettre debout pour applaudir quand le hérisson rentre chez lui
      const avance = fete ? 1 : Math.max(0, (sortie - .62) / .38), haut = U * (fete ? .12 : .072 + .012 * avance), larg = haut * im.width / im.height;
      const bas = y + U * (fete ? .03 : .004 + .014 * avance), rebond = fete ? Math.abs(Math.sin(time * 5)) * U * .012 : Math.sin(time * 1.1) * U * .0015;
      g.save(); g.fillStyle = 'rgba(30,25,15,.16)'; g.beginPath(); g.ellipse(x, bas, larg * .38, U * .008, 0, 0, TAU); g.fill();
      g.translate(x, bas - rebond); if (regard < 0) g.scale(-1, 1); g.rotate(fete ? Math.sin(time * 10) * .03 : 0);
      { const e = .78 + .22 * partJour(); if (e < 1) g.filter = `brightness(${e}) saturate(${.9 + .1 * partJour()})`; }
      g.drawImage(im, -larg / 2, -haut, larg, haut); g.restore(); return;
    }
    const s = U * .03, monte = sortie * s * 1.2 + (fete ? Math.abs(Math.sin(time * 5)) * s * .5 : 0);
    g.save(); g.beginPath(); g.rect(x - U * .06, y - U * .2, U * .12, U * .2 - U * .006); g.clip(); g.translate(x, y - monte);
    const oreille = Math.sin(time * 1.3) * .12;
    for (const sx of [-1, 1]) { g.save(); g.translate(sx * s * .32, -s * 1.05); g.rotate(sx * .18 + oreille * sx); g.fillStyle = '#e8e2dc'; g.beginPath(); g.ellipse(0, -s * .55, s * .2, s * .62, 0, 0, TAU); g.fill(); g.fillStyle = '#f6b8c6'; g.beginPath(); g.ellipse(0, -s * .55, s * .1, s * .45, 0, 0, TAU); g.fill(); g.restore(); }
    g.fillStyle = '#efe9e3'; g.beginPath(); g.ellipse(0, -s * .55, s * .62, s * .55, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(0, s * .2, s * .7, s * .6, 0, 0, TAU); g.fill();
    const cligne = Math.sin(time * 1.9 + 1) > .985 ? .2 : 1;
    for (const sx of [-1, 1]) { g.fillStyle = '#2a1c18'; g.beginPath(); g.ellipse(sx * s * .24 + regard * s * .08, -s * .6, s * .08, s * .1 * cligne, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,140,160,.5)'; g.beginPath(); g.ellipse(sx * s * .36, -s * .38, s * .1, s * .06, 0, 0, TAU); g.fill(); }
    g.fillStyle = '#f08ca5'; g.beginPath(); g.ellipse(regard * s * .06, -s * .44, s * .06, s * .045, 0, 0, TAU); g.fill();
    if (fete) { g.fillStyle = '#efe9e3'; for (const sx of [-1, 1]) { g.save(); g.translate(sx * s * .5, -s * .1); g.rotate(sx * (-.9 + Math.sin(time * 10) * .3)); g.beginPath(); g.ellipse(0, -s * .25, s * .13, s * .3, 0, 0, TAU); g.fill(); g.restore(); } }
    g.restore();
  }
  function herisson(g, x, y, s, dir, pas, pose, time) {
    g.save(); g.translate(x, y); g.scale(dir, 1);
    const saut = pose === 'saute' ? -Math.abs(Math.sin(time * 6)) * s * .5 : 0; g.translate(0, saut);
    const pp = Math.sin(pas) * s * .12;
    g.fillStyle = 'rgba(40,30,20,.18)'; g.beginPath(); g.ellipse(0, s * .55 - saut, s * 1.05, s * .14, 0, 0, TAU); g.fill();
    g.fillStyle = '#5a3d2b'; for (const [lx, o] of [[-.55, pp], [-.25, -pp], [.35, -pp], [.6, pp]]) { g.beginPath(); g.ellipse(s * lx + o, s * .45, s * .1, s * .14, 0, 0, TAU); g.fill(); }
    g.fillStyle = '#e9cfa8'; g.beginPath(); g.ellipse(s * .05, s * .12, s * .95, s * .45, 0, 0, TAU); g.fill();
    g.fillStyle = '#6b4a35'; g.beginPath(); g.ellipse(-s * .12, -s * .05, s * .9, s * .58, -.08, Math.PI * .92, Math.PI * 2.08); g.fill();
    for (let i = 0; i < 46; i++) { const a = Math.PI * (.95 + i / 45 * 1.05), rr = s * (.62 + (i % 3) * .07), bx = -s * .12 + Math.cos(a) * s * .82, by = -s * .05 + Math.sin(a) * s * .52;
      g.strokeStyle = i % 2 ? '#3f2a1e' : '#8a6448'; g.lineWidth = Math.max(1, s * .05); g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a) * rr * .28, by + Math.sin(a) * rr * .32); g.stroke(); }
    const nez = pose === 'renifle' ? Math.sin(time * 9) * s * .03 : 0, leve = pose === 'renifle' ? -s * .08 : 0;
    g.fillStyle = '#f1dcbc'; g.beginPath(); g.moveTo(s * .55, -s * .2); g.quadraticCurveTo(s * 1.25, s * .05 + leve, s * 1.32 + nez, s * .1 + leve); g.quadraticCurveTo(s * 1.0, s * .42, s * .55, s * .38); g.closePath(); g.fill();
    g.fillStyle = '#2b1d16'; g.beginPath(); g.arc(s * 1.33 + nez, s * .1 + leve, s * .07, 0, TAU); g.fill();
    const cligne = Math.sin(time * 1.7) > .985 ? .2 : 1;
    g.fillStyle = '#1e1410'; g.beginPath(); g.ellipse(s * .88, -s * .02 + leve * .5, s * .07, s * .08 * cligne, 0, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(s * .9, -s * .05 + leve * .5, s * .025, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,140,150,.45)'; g.beginPath(); g.ellipse(s * .9, s * .14, s * .1, s * .06, 0, 0, TAU); g.fill();
    g.fillStyle = '#c99d7a'; g.beginPath(); g.ellipse(s * .62, -s * .22, s * .1, s * .08, -.4, 0, TAU); g.fill();
    if (pose === 'assis' || pose === 'saute') { g.strokeStyle = '#2b1d16'; g.lineWidth = Math.max(1, s * .03); g.beginPath(); g.arc(s * 1.12, s * .22, s * .08, .2, Math.PI - .4); g.stroke(); }
    g.restore();
  }
  // Décor de nuit entre 19 h et 7 h (heure de l'appareil).
  const nuitH = () => { const hh = new Date().getHours(); return hh >= 19 || hh < 7; };
  // Part du jour, de 0 (nuit) à 1 (jour), avec une aube de 6 h 30 à 7 h 30 et un crépuscule
  // de 18 h 30 à 19 h 30 : le décor passe de l'un à l'autre en fondu, sans saut.
  function partJour() {
    const d = new Date(), m = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60, lisse = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
    return m < 720 ? lisse((m - 390) / 60) : 1 - lisse((m - 1110) / 60);
  }
  // Couleur moyenne d'une bande de l'image (ciel en haut, herbe en bas), pour prolonger le décor
  // quand l'écran est plus haut que large.
  const teintes = new Map();
  function teinte(im, haut) {
    const cle = im.src + haut; if (teintes.has(cle)) return teintes.get(cle);
    const c = document.createElement('canvas'); c.width = c.height = 1; const cg = c.getContext('2d');
    cg.drawImage(im, 0, haut ? 0 : im.height * .97, im.width, im.height * .03, 0, 0, 1, 1);
    const d = cg.getImageData(0, 0, 1, 1).data, v = `${d[0]},${d[1]},${d[2]}`; teintes.set(cle, v); return v;
  }
  function drawHerisson(g, w, h, t, time, bonus, pole = 'droite') {
    const U = Math.min(w, h * 1.6), X = (x) => x * w, Y = (y) => y * h, cote = pole === 'gauche' ? -1 : 1;
    const jour = partJour(), nuit = jour < .5, eclat = .78 + .22 * jour; // éclat des personnages, plus doux la nuit
    // Téléphone tenu droit : décors dessinés à la verticale (même scène, terriers plus rapprochés)
    const enHauteur = w < h * .95, decorsV = enHauteur && imgs['herisson-v-jour'];
    const dJour = decorsV ? imgs['herisson-v-jour'] : imgs['herisson-decor-jour'];
    const dNuit = (decorsV ? imgs['herisson-v-nuit'] : imgs['herisson-decor-nuit']) || dJour;
    const dEntre = decorsV ? imgs['herisson-v-crepuscule'] : imgs['herisson-decor-crepuscule'];
    // repères de chaque version : ouvertures des terriers, seuil, sol, rochers où se pose l'oiseau
    const R = decorsV ? { g: .17, d: .815, ouv: .712, sol: .735, rg: [.31, .695], rd: [.675, .695] }
                      : { g: .132, d: .868, ouv: .712, sol: .77, rg: [.226, .672], rd: [.765, .672] };
    const decor = dJour;
    // repères : terriers de l'illustration (ouvertures à 13 % et 87 % de la largeur), ou dessinés
    let sol = .78, gx = .12, dx = .88, ouverture = .78, perX = (u) => u, perY = (v) => v;
    if (decor) {
      // l'image couvre l'écran : on convertit les repères de l'illustration en repères d'écran
      // À la verticale (téléphone), l'image garde toute sa largeur pour que les deux terriers restent
      // visibles ; le ciel et l'herbe sont prolongés au-dessus et en dessous, en fondu.
      const vertical = enHauteur && !decorsV; // décor large sur écran haut : on le prolonge
      const k = vertical ? w / decor.width : Math.max(w / decor.width, h / decor.height), dw = decor.width * k, dh = decor.height * k;
      const ox = (w - dw) / 2, oy = vertical ? h * .66 - .77 * dh : (h - dh) * .55;
      const ex = (u) => (ox + u * dw) / w, ey = (v) => (oy + v * dh) / h;
      const poser = (im, a) => {
        if (!im || a <= 0) return; g.globalAlpha = Math.min(1, a);
        if (vertical) {
          const ciel = teinte(im, true), herbe = teinte(im, false), fondu = dh * .2;
          g.fillStyle = `rgb(${ciel})`; g.fillRect(0, 0, w, oy + 1); g.fillStyle = `rgb(${herbe})`; g.fillRect(0, oy + dh - 1, w, h - oy - dh + 1);
          g.drawImage(im, ox, oy, dw, dh);
          let gr = g.createLinearGradient(0, oy - 2, 0, oy + fondu); gr.addColorStop(0, `rgba(${ciel},1)`); gr.addColorStop(.25, `rgba(${ciel},.85)`); gr.addColorStop(1, `rgba(${ciel},0)`); g.fillStyle = gr; g.fillRect(0, oy - 2, w, fondu + 2);
          gr = g.createLinearGradient(0, oy + dh - fondu, 0, oy + dh); gr.addColorStop(0, `rgba(${herbe},0)`); gr.addColorStop(1, `rgba(${herbe},1)`); g.fillStyle = gr; g.fillRect(0, oy + dh - fondu, w, fondu);
        } else g.drawImage(im, ox, oy, dw, dh);
        g.globalAlpha = 1;
      };
      // fondu nuit → (crépuscule) → jour selon l'heure
      if (dEntre) { if (jour < .5) { poser(dNuit, 1); poser(dEntre, jour * 2); } else { poser(dEntre, 1); poser(dJour, (jour - .5) * 2); } }
      else { poser(dNuit, 1); poser(dJour, jour); }
      gx = ex(R.g); dx = ex(R.d); ouverture = ey(R.ouv); sol = ey(R.sol); perX = ex; perY = ey;
    } else {
      const ciel = g.createLinearGradient(0, 0, 0, h); ciel.addColorStop(0, '#8fd0f5'); ciel.addColorStop(.6, '#d9f0ff'); ciel.addColorStop(1, '#fff3dc'); g.fillStyle = ciel; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,214,102,.9)'; g.beginPath(); g.arc(X(.86), Y(.14), U * .045, 0, TAU); g.fill();
      for (const c of deco.nuages) { const cx = X(((c.x + time * c.sp) % 1.3) - .15), cy = Y(c.y), cs = U * c.s; g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(cx, cy, cs * .5, 0, TAU); g.arc(cx + cs * .45, cy - cs * .2, cs * .45, 0, TAU); g.arc(cx + cs * .9, cy, cs * .4, 0, TAU); g.fill(); }
      g.fillStyle = '#b9dd96'; g.beginPath(); g.moveTo(0, Y(.62)); for (let x = 0; x <= 1.001; x += .05) g.lineTo(X(x), Y(.62 - Math.sin(x * 4 + 1) * .03)); g.lineTo(w, h); g.lineTo(0, h); g.fill();
      const pf = puffs('jour');
      for (const a of deco.arbres) { const x = X(a.x), y = Y(.63), s = U * a.s; g.fillStyle = '#7a5638'; g.fillRect(x - s * .07, y - s * .5, s * .14, s * .55); g.drawImage(pf[Math.floor(a.sh * 6)], x - s * .9, y - s * 1.6, s * 1.8, s * 1.6); }
      g.fillStyle = '#9bd17a'; g.beginPath(); g.moveTo(0, Y(.68)); g.quadraticCurveTo(X(.5), Y(.64), w, Y(.69)); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    }
    const maisonX = cote > 0 ? dx : gx, lapinX = cote > 0 ? gx : dx;
    if (!decor) { terrier(g, X(gx), Y(sol), U, cote < 0, time); terrier(g, X(dx), Y(sol), U, cote > 0, time); }
    else { // halo doux sur la maison
      const p = .5 + .5 * Math.sin(time * 2.5), gr = g.createRadialGradient(X(maisonX), Y(ouverture) - U * .03, 0, X(maisonX), Y(ouverture) - U * .03, U * .13);
      gr.addColorStop(0, `rgba(255,236,170,${.28 + .2 * p})`); gr.addColorStop(1, 'rgba(255,236,170,0)'); g.globalCompositeOperation = 'screen'; g.fillStyle = gr; g.fillRect(X(maisonX) - U * .14, Y(ouverture) - U * .17, U * .28, U * .28); g.globalCompositeOperation = 'source-over'; }
    // panneau planté en retrait, à côté de l'entrée : le hérisson passe devant, sans être gêné
    // panneau planté de l'autre côté de l'entrée (côté bord), pour laisser le rocher à l'oiseau
    // panneau planté en arrière, côté prairie, au-dessus de l'épaule du terrier : bien visible,
    // sans gêner l'oiseau sur son rocher ni le hérisson devant sa gamelle
    const panX = decor ? perX((cote > 0 ? R.d : R.g) - cote * (decorsV ? .1 : .075)) : maisonX + (cote > 0 ? -.095 : .095);
    const panY = decor ? perY(R.ouv - (decorsV ? .045 : .06)) : sol;
    panneau(g, X(panX), Y(panY), U, decor ? (decorsV ? .8 : .72) : 1);
    // sa gamelle, posée devant l'entrée de sa maison, côté prairie
    const gam = imgs['herisson-gamelle'];
    // gamelle : même taille que celle de l'image « il mange », pour que l'une prenne la place de l'autre
    const GL = U * .052, gamX = X(maisonX + (cote > 0 ? -1 : 1) * (decorsV ? .1 : .06)), gamY = Y(sol) + U * .004;
    const dessinerGamelle = () => {
      if (!gam || !decor) return;
      const gl = GL, gh = gl * gam.height / gam.width, gxp = gamX, gyp = gamY;
      g.save(); g.fillStyle = 'rgba(25,20,12,.22)'; g.beginPath(); g.ellipse(gxp, gyp - gh * .05, gl * .5, gh * .16, 0, 0, TAU); g.fill();
      if (eclat < 1) g.filter = `brightness(${eclat})`; g.drawImage(gam, gxp - gl / 2, gyp - gh * .95, gl, gh); g.restore();
    };
    // fleurs et herbes
    if (!decor) for (const f of deco.fleurs) { if (Math.abs(f.y - sol) < .015) continue; const x = X(f.x), y = Y(f.y), sz = U * .006 * f.s; g.strokeStyle = '#5c9e44'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - sz * 3); g.stroke(); g.fillStyle = ['#ff8fab', '#ffd166', '#ffffff', '#c77dff', '#7bdff2'][Math.floor(f.c * 5)]; for (let k = 0; k < 5; k++) { const a = k * TAU / 5 + f.ph; g.beginPath(); g.arc(x + Math.cos(a) * sz * .6, y - sz * 3 + Math.sin(a) * sz * .6, sz * .5, 0, TAU); g.fill(); } }
    // position : milieu = hasard pur ; vers le terrier à mesure que la série penche de son côté
    const z = (t - .32) / .27, cible = .5 + cote * Math.max(-1, Math.min(1, z / 2.4)) * (dx - .6);
    // au-delà du hasard, il rentre jusqu'à sa gamelle (le museau au-dessus), sinon jusqu'à l'entrée
    const bolX = maisonX + (cote > 0 ? -1 : 1) * (decorsV ? .1 : .06), avecGamelle = !!(imgs['herisson-gamelle'] && decor);
    const imMange = imgs['herisson-mange'];
    // La fête dure : quand le hasard repasse un instant sous le seuil, Harry reste chez lui encore
    // quelques secondes (sinon il repartait et revenait sans cesse, sans jamais avoir le temps de manger).
    if (bonus) hz.dernierBonus = time; else if (hz.dernierBonus != null && time < hz.dernierBonus) hz.dernierBonus = null;
    const enFete = bonus || (hz.dernierBonus != null && time - hz.dernierBonus < 6);
    const vise = enFete ? (avecGamelle ? bolX - cote * ((imMange ? 1.27 * U * .052 : U * .14 * .4) / w) : (cote > 0 ? dx - .04 : gx + .04)) : cible;
    const dt = Math.min(.1, Math.max(0, time - hz.dernier)); hz.dernier = time;
    const avant = hz.x; hz.x += (vise - hz.x) * Math.min(1, dt * 1.6); const v = (hz.x - avant) / Math.max(dt, 1e-3);
    if (Math.abs(v) > .004) hz.dir = v > 0 ? 1 : -1; hz.pas += Math.min(.6, Math.abs(v) * 9);
    hz.fete += ((enFete ? 1 : 0) - hz.fete) * Math.min(1, dt * 2);
    // arrivé chez lui : il saute de joie, puis mange ses croquettes
    const chezLui = enFete && Math.abs(hz.x - vise) < .02;
    if (chezLui && hz.arrivee == null) hz.arrivee = time; if (!enFete) hz.arrivee = null;
    const mange = chezLui && avecGamelle && time - hz.arrivee > 1.6;
    if (mange) hz.dir = cote;
    const pose = mange ? 'mange' : chezLui ? 'saute' : Math.abs(v) > .006 ? 'marche' : (Math.sin(time * .7) > .2 ? 'renifle' : 'assis');
    const sx = U * .065, hx = X(hz.x), hy = Y(sol) - sx * .55 + U * .012;
    // Cycle de marche : les pattes se lèvent deux par deux, en diagonale (avant proche avec arrière
    // de l'autre côté, puis arrière proche avec avant de l'autre côté), quatre pattes au sol entre les deux.
    // Chaque image dure le même temps ; les images absentes sont simplement sautées.
    const levees = ['diag1', 'diag2'].filter((n) => imgs['herisson-' + n]);
    const CYCLE = imgs['herisson-pieds'] ? levees.flatMap((n) => [n, 'pieds']) : ['marche', 'marche2'];
    const etape = CYCLE[Math.floor(Math.max(0, hz.pas) / TAU * 4) % CYCLE.length];
    const nomPose = pose === 'marche' && imgs['herisson-' + etape] ? etape : pose === 'mange' ? (imgs['herisson-pieds'] ? 'pieds' : 'renifle') : pose;
    const sprite = imgs['herisson-' + nomPose] || imgs['herisson-renifle'];
    // l'oiseau se pose sur le rocher du côté du lapin, loin du panneau. Dessiné avant la gamelle et
    // Harry : le rocher est derrière eux, donc Harry passe toujours devant l'oiseau.
    if (decor) { const perche = cote > 0 ? { x: perX(R.rd[0]), y: perY(R.rd[1]) } : { x: perX(R.rg[0]), y: perY(R.rg[1]) }; dessinerOiseau(g, w, h, U, perche, { x: maisonX, y: ouverture }, hz.fete > .5, time, nuit, eclat, hz.x); }
    // en mangeant, la gamelle passe devant lui : son museau plonge dedans
    if (pose !== 'mange') dessinerGamelle();
    if (pose === 'mange' && imMange) {
      // image dessinée « il mange dans sa gamelle » : sa gamelle tombe exactement sur la gamelle posée
      // (centre à 82 % de la largeur, largeur 31,5 %), le corps à l'endroit où il s'est arrêté
      const S = GL / .315, Hs = S * imMange.height / imMange.width, souffle = 1 + .008 * Math.sin(time * 3);
      g.save(); g.translate(gamX, gamY); g.scale(cote, 1);
      let gr = g.createRadialGradient(-.4 * S, -U * .002, 0, -.4 * S, -U * .002, S * .5); gr.addColorStop(0, `rgba(25,20,12,${nuit ? .3 : .24})`); gr.addColorStop(1, 'rgba(25,20,12,0)');
      g.save(); g.scale(1, .06); g.fillStyle = gr; g.beginPath(); g.arc(-.4 * S, -U * .002 / .06, S * .5, 0, TAU); g.fill(); g.restore();
      if (eclat < 1) g.filter = `brightness(${eclat}) saturate(${.9 + .1 * jour})`;
      // il plonge le museau, relève la tête pour mâcher, et recommence
      const imMache = imgs['herisson-mache'], image = imMache && (time - hz.arrivee) % 2.1 > 1.2 ? imMache : imMange;
      g.scale(1, souffle); g.drawImage(image, -.82 * S, -Hs * .995, S, Hs); g.restore();
    } else if (sprite) {
      // une seule image de marche : petit balancement et rebond à chaque pas
      const larg = U * .14 * (sprite === imgs['herisson-assis'] ? .82 : 1), k = larg / sprite.width, haut = sprite.height * k;
      const rebond = pose === 'saute' ? -Math.abs(Math.sin(time * 6)) * U * .04 : 0;
      // en mangeant, il plonge le museau dans la gamelle par petits coups
      const croque = Math.max(0, Math.sin(time * 7)), bascule = pose === 'marche' ? Math.sin(hz.pas) * .012 : pose === 'renifle' ? Math.sin(time * .8) * .02 : pose === 'mange' ? .1 + .05 * croque : 0;
      const reduit = 1 + rebond / (U * .08);
      // Ombres : une ombre douce sous tout le corps (jusqu'au talon arrière), une ombre de contact
      // sous chaque patte posée, et une ombre légère sous la patte levée, pour qu'on la lise en l'air.
      g.save(); g.translate(hx, Y(sol)); g.scale(hz.dir, 1);
      const ombre = (fx, rx, ry, a, dy = 0) => { const cx = -larg / 2 + fx * larg, cy = -U * .002 + dy, gr = g.createRadialGradient(cx, cy, 0, cx, cy, rx);
        gr.addColorStop(0, `rgba(25,20,12,${a * reduit})`); gr.addColorStop(1, 'rgba(25,20,12,0)');
        g.save(); g.translate(cx, cy); g.scale(1, ry / rx); g.translate(-cx, -cy); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, rx, 0, TAU); g.fill(); g.restore(); };
      ombre(.47, larg * .55 * reduit, U * .016 * reduit, nuit ? .32 : .26);
      const PATTES = { marche: [[.10, 1], [.52, 1], [.39, .45], [.79, .3]], marche2: [[.10, 1], [.60, 1], [.36, .45], [.76, .3]], pieds: [[.087, 1], [.30, 1], [.53, 1], [.70, 1]], arriere: [[.05, .3], [.30, 1], [.53, 1], [.70, 1]], 'arriere-loin': [[.09, 1], [.265, .35], [.53, 1], [.70, 1]], 'avant-loin': [[.09, 1], [.30, 1], [.52, .35], [.70, 1]], diag1: [[.09, 1], [.265, .35], [.53, 1], [.76, .3]], diag2: [[.05, .3], [.30, 1], [.52, .35], [.70, 1]], renifle: [[.10, 1], [.30, .8], [.55, 1], [.68, .8]], assis: [[.18, 1], [.50, 1], [.72, .8]], saute: [] };
      if (!rebond) for (const [fx, a] of PATTES[nomPose] || []) ombre(fx, larg * .085, U * .006, (nuit ? .5 : .42) * a);
      g.restore();
      // bascule autour des pattes arrière : seule l'avant du corps s'abaisse
      const pivot = pose === 'mange' ? -larg * .38 : 0;
      g.save(); g.translate(hx, Y(sol) + rebond); g.scale(hz.dir, 1); g.translate(pivot, 0); g.rotate(bascule); g.translate(-pivot, 0); if (eclat < 1) g.filter = `brightness(${eclat}) saturate(${.9 + .1 * jour})`;
      g.drawImage(sprite, -larg / 2, -haut, larg, haut); g.restore();
      if (pose === 'mange') { // la gamelle devant, puis les miettes qui sautent à chaque bouchée
        dessinerGamelle();
        const mx = X(bolX), my = Y(sol) - U * .02;
        for (let i = 0; i < 3; i++) { const ph = (time * 1.4 + i / 3) % 1, a = Math.sin(ph * Math.PI) * .9;
          g.fillStyle = `rgba(${i % 2 ? '150,90,40' : '205,150,70'},${a})`; g.beginPath(); g.arc(mx + cote * (ph * U * .012 + i * U * .004), my - Math.sin(ph * Math.PI) * U * .018, U * .0028, 0, TAU); g.fill(); }
      }
    } else herisson(g, hx, hy, sx, hz.dir, hz.pas, pose, time);
    // le lapin sort la tête quand le hérisson s'approche de chez lui ; il applaudit à l'arrivée
    const proche = Math.max(0, 1 - Math.abs(hz.x - lapinX) / .3);
    hz.lapin = (hz.lapin || .62) + ((.62 + .38 * proche + hz.fete * .4) - (hz.lapin || .62)) * Math.min(1, dt * 2);
    lapin(g, X(lapinX), Y(decor ? ouverture : sol) - U * .004, U, Math.min(1, hz.lapin), Math.sign(hz.x - lapinX), hz.fete > .5, time);
    if (!decor) for (const gr of deco.herbe) { if (gr.y < sol + .02) continue; const hh = gr.h * U; g.strokeStyle = lerpCol('#5c9e44', '#9ad46e', gr.sh); g.lineWidth = 1.3; g.beginPath(); g.moveTo(X(gr.x), Y(gr.y)); g.quadraticCurveTo(X(gr.x) + gr.b * U * .4, Y(gr.y) - hh * .6, X(gr.x) + gr.b * U + Math.sin(time * 1.5 + gr.x * 20) * 2, Y(gr.y) - hh); g.stroke(); }
    // au-delà du hasard : cœurs et étincelles au-dessus du terrier
    if (hz.fete > .05) { const tx = X(cote > 0 ? dx : gx), ty = Y(decor ? ouverture : sol) - U * .1;
      deco.coeurs.forEach((c) => { const p = (c.ph + time * c.sp * .5) % 1, x = tx + X(c.dx) + Math.sin(time * 2 + c.ph * 9) * U * .01, y = ty - p * U * .25, s = U * .012 * (1 - p * .4); g.globalAlpha = hz.fete * (1 - p); g.fillStyle = ['#ff6f91', '#ff9ec4', '#ffd166'][Math.floor(c.c * 3)];
        g.beginPath(); g.moveTo(x, y + s * .9); g.bezierCurveTo(x - s * 1.6, y - s * .2, x - s * .6, y - s * 1.3, x, y - s * .45); g.bezierCurveTo(x + s * .6, y - s * 1.3, x + s * 1.6, y - s * .2, x, y + s * .9); g.fill(); });
      g.globalAlpha = 1; }
  }
  function lerpCol(a, b, k) { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const c = [16, 8, 0].map(s => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, clamp(k)))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); }

  global.IntentionScenes = { drawMandala, drawGarden, drawGardenArt, drawHerisson };
})(window);
