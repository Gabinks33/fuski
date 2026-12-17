/* Fuski · le beau style des Confins : fonds peints de M1 à M6, tuiles texturées, Muski en volume.
   M7 « Le Brouillon » reste dessiné au crayon : c'est son idée. Règle : une fausse paroi reste identique à la vraie, de loin. */
(function (F) {
  const B = F.B, TAU = Math.PI * 2, T = 32;
  const cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const clair = (c, k) => { const r = B.hex(c), m = Math.max(...r) || 1, q = Math.min(k, 168 / m); return '#' + r.map(v => Math.round(Math.min(255, v * q)).toString(16).padStart(2, '0')).join(''); };
  B.clair = clair;

  /* ---------- fonds ---------- */
  const voile = (c, w, y0, y1, col, a0, a1) => { const r = B.hex(col).join(','), g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(${r},${a0})`); g.addColorStop(1, `rgba(${r},${a1})`); c.fillStyle = g; c.fillRect(0, y0, w, y1 - y0); };
  const FONDS = {
    M1: ['garock', (c, o) => { const { w, h, ox, oy } = o, m = Math.min(w, h); B.halo(c, w * 0.25, h * 0.62, w * 0.5, '#ff8a4a', 0.3); B.astre(c, 'colosse', w * 0.78 - ox * 2, h * 0.2 - oy, m * 0.13, 0, true); B.astre(c, 'opaline', w * 0.3 - ox * 3, h * 0.12 - oy, m * 0.03); }],
    M2: ['opaline', (c, o) => { const { w, h, ox, oy } = o, m = Math.min(w, h); B.halo(c, w * 0.2, h * 0.3, w * 0.4, '#6a5ae0', 0.16); B.astre(c, 'garock', w * 0.7 - ox * 1.5, h * 0.3 - oy, m * 0.3); }],
    M3: ['ocre', (c, o) => { const { w, h, ox, oy } = o, m = Math.min(w, h); B.halo(c, w * 0.7 - ox * 2, h * 0.2 - oy, m * 0.5, '#ffe2b0', 0.8); B.astre(c, 'garock', w * 0.22 - ox * 3, h * 0.13 - oy, m * 0.03); }],
    M4: ['brasier', (c, o) => { const { w, h, ox, oy, t } = o, m = Math.min(w, h), x = w * 0.7 - ox * 2, y = h * 0.2 - oy; B.halo(c, x, y, m * 0.62, '#ffb060', 0.85); B.halo(c, x, y, m * (0.24 + 0.01 * Math.sin(t * 2)), '#fff6dc', 1); B.halo(c, x, y, m * 0.17, '#fffaf0', 1); }],
    M5: ['givre', (c, o) => { const { w, h, ox, oy } = o; B.astre(c, 'colosse', w * 0.66 - ox * 1.2, h * 0.5 - oy * 0.5, Math.min(w * 0.3, h * 0.46), 0, true); B.halo(c, w * 0.2, h * 0.2, w * 0.4, '#5ad0ff', 0.16); }]
  };
  B.fondConfins = (monde, c, o) => {
    const f = FONDS[monde], { w, h, cx, cy, s, P, tp } = o; if (!f || !B.art(`r-${f[0]}-loin`)) return false;
    const pl = c.plat; c.plat = true; const ga = c.globalAlpha; f[1](c, o); c.globalAlpha = 1;
    const h1 = h * 0.5, h2 = h * 0.36, y1 = cl(h * 0.76 - cy * 0.05 * s, h * 0.72, h * 1.1), y2 = Math.max(h, h * 1.02 - cy * 0.12 * s), sol = P.ciel[0];
    B.bande(c, `r-${f[0]}-loin`, cx * 0.12 * s, y1, h1, w, 0.92); voile(c, w, y1 - h1 * 0.4, y1 + 1, sol, 0, 1); voile(c, w, y1 - h1, y1 + 1, P.ciel[2], 0, 0.5);
    c.fillStyle = sol; if (y1 < h) { c.fillRect(0, y1 - 1, w, h - y1 + 1); voile(c, w, y1 - 1, h, P.ciel[2], 0.5, 0.1); }
    if (monde === 'M1' || monde === 'M3' || monde === 'M4') for (let i = 0; i < 5; i++) { const n = B.art('nuage' + i % 3), l = (420 + i * 90) * s * 0.7, x = ((i * 517 + o.t * (6 + i * 3) - cx * 0.16 * s) % (w + l * 2) + w + l * 2) % (w + l * 2) - l; if (n) { c.globalAlpha = 0.1; c.drawImage(n, x, y1 - h1 * (0.15 + 0.13 * i) , l, l * 0.22); } }
    c.globalAlpha = 1;
    B.bande(c, `r-${f[0]}-pres`, cx * 0.35 * s, y2, h2, w); if (y2 < h) { c.fillStyle = sol; c.fillRect(0, y2 - 1, w, h - y2 + 1); }
    voile(c, w, h * 0.25, h, P.ciel[0], 0, 0.5); // le décor reste derrière : plus sombre vers le bas, les tuiles ressortent
    if (monde === 'M4') B.halo(c, w * 0.5, h, w * 0.6, '#ff5a1f', 0.22 + 0.05 * Math.sin(o.t * 1.5));
    if (tp > 0.02) { c.fillStyle = `rgba(14,20,18,${(tp * 0.62).toFixed(2)})`; c.fillRect(0, 0, w, h); }
    c.globalAlpha = ga; c.plat = pl; return true;
  };
  /* M6 : Colosse vu de l'Arche, dans le repère déjà tourné du monde (débord Dg tout autour). */
  B.fondArche = (c, o, Dg) => {
    const { w, h, t, s, cx } = o; if (!B.art('bandes')) return false; const pl = c.plat; c.plat = true;
    const hz = h * 0.56; B.halo(c, w * 0.22, h * 0.18, w * 0.32, '#ffe9b8', 0.55);
    c.save(); c.translate(-Dg, 0); const W = w + Dg * 2, l = cx * 0.12 * s + t * 8;
    B.bande(c, 'bandes', l, hz + h * 0.9, h * 0.9, W); c.fillStyle = '#4a2a16'; c.fillRect(0, hz + h * 0.89, W, Dg);
    voile(c, W, hz, hz + h * 0.9, '#0b1012', 0.1, 0.72); const g = c.createLinearGradient(0, hz - h * 0.09, 0, hz + h * 0.05); g.addColorStop(0, 'rgba(255,214,150,0)'); g.addColorStop(0.62, 'rgba(255,224,176,.6)'); g.addColorStop(1, 'rgba(255,214,150,0)'); c.fillStyle = g; c.fillRect(0, hz - h * 0.09, W, h * 0.14);
    for (let i = 0; i < 7; i++) { const n = B.teinte('nuage' + i % 3, '#f0c890'), L = (500 + i * 110) * s * 0.8, x = ((i * 611 - t * (10 + i * 5) - cx * 0.2 * s) % (W + L * 2) + W + L * 2) % (W + L * 2) - L; c.globalAlpha = 0.35; c.drawImage(n, x, hz + h * (0.04 + i * 0.07), L, L * 0.16); } c.globalAlpha = 1;
    c.restore();
    // l'Arche au loin : modules, serres et cuves en métal
    const l1 = cx * 0.05 * s; c.plat = pl; for (let k = 0; k < 9; k++) { const X = ((k * 260 - l1) % 2340 + 2340) % 2340 - 300, y = h * 0.6; c.fillStyle = '#31463f'; c.fillRect(X, y - 70, 120, 26); c.fillStyle = '#3d564d'; c.fillRect(X + 40, y - 110, 30, 50); c.fillStyle = '#2f6a58'; c.beginPath(); c.arc(X + 180, y - 52, 34, Math.PI, 0); c.fill(); c.fillStyle = '#4d6158'; c.fillRect(X - 70, y - 60, 330, 5); if (Math.sin(t * 1.3 + k * 2) > 0.2) B.halo(c, X + 54, y - 104, 10, '#46e0a0', 0.9); for (let j = 0; j < 4; j++) B.halo(c, X + 16 + j * 28, y - 57, 6, '#ffcf7a', 0.55); }
    return true;
  };

  /* ---------- tuiles : petites images toutes faites pour les objets de 32 × 32 (dessinées en double taille) ---------- */
  const im = {}, tu = (n, f) => im[n] || (im[n] = B.toile(T * 2, T * 2, g => { g.scale(2, 2); f(g); }));
  const lin = (g, y0, y1, L) => { const d = g.createLinearGradient(0, y0, 0, y1); L.forEach(([o, k]) => d.addColorStop(o, k)); return d; };
  B.tuilePique = haut => tu('p' + haut, g => { if (!haut) { g.translate(0, T); g.scale(1, -1); }
    for (let k = 0; k < 3; k++) { const x = 1 + k * 10, d = g.createLinearGradient(x, 0, x + 10, 0); d.addColorStop(0, '#8fa39b'); d.addColorStop(0.42, '#ffffff'); d.addColorStop(0.5, '#b9c8c1'); d.addColorStop(1, '#45554f'); g.fillStyle = d; g.beginPath(); g.moveTo(x, T); g.lineTo(x + 5, 14); g.lineTo(x + 10, T); g.fill(); g.fillStyle = 'rgba(255,93,93,.75)'; g.beginPath(); g.moveTo(x + 4, 18); g.lineTo(x + 5, 14); g.lineTo(x + 6, 18); g.fill(); }
    g.fillStyle = lin(g, T - 5, T, [[0, '#6f877c'], [1, '#2a3833']]); g.fillRect(0, T - 5, T, 5); });
  B.tuilePont = () => tu('pont', g => { g.strokeStyle = '#3a4f46'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(3, 6); g.lineTo(16, 15); g.lineTo(29, 6); g.stroke(); g.strokeStyle = '#7f9a8f'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(3, 5.5); g.lineTo(16, 14.4); g.lineTo(29, 5.5); g.stroke();
    g.fillStyle = lin(g, 0, 7, [[0, '#b4cabf'], [0.35, '#6d877b'], [1, '#2b3a34']]); g.fillRect(0, 0, T, 6.5); g.fillStyle = '#ffb547'; g.fillRect(4, 1.6, 8, 2); g.fillRect(20, 1.6, 8, 2); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 6, T, 1); });
  B.tuileFriable = () => tu('friable', g => { g.fillStyle = lin(g, 0, 26, [[0, '#b98a5e'], [0.2, '#8a6444'], [1, '#4a3324']]); g.beginPath(); g.moveTo(0, 0); g.lineTo(T, 0); g.lineTo(T, 24); g.lineTo(26, 30); g.lineTo(19, 25); g.lineTo(11, 31); g.lineTo(5, 25); g.lineTo(0, 27); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,230,190,.5)'; g.fillRect(0, 0, T, 2);
    g.strokeStyle = '#2b1d14'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(6, 2); g.lineTo(12, 13); g.lineTo(9, 24); g.moveTo(22, 2); g.lineTo(18, 14); g.lineTo(23, 23); g.moveTo(12, 13); g.lineTo(18, 14); g.stroke(); g.strokeStyle = 'rgba(255,220,170,.3)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(7.4, 2); g.lineTo(13.4, 13); g.moveTo(23.4, 2); g.lineTo(19.4, 14); g.stroke(); });
  B.tuileBloc = (n, col) => tu('bloc' + n, g => { const t = B.tons(col); g.fillStyle = lin(g, 1, T - 1, [[0, t.h], [0.45, col], [1, t.s]]); g.fillRect(1, 1, T - 2, T - 2); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(1, 1, T - 2, 2); g.fillRect(1, 1, 2, T - 2); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(1, T - 4, T - 2, 3); g.fillRect(T - 4, 1, 3, T - 2);
    g.fillStyle = lin(g, 9, 23, [[0, t.s], [1, t.h]]); g.fillRect(9, 9, 14, 14); g.fillStyle = t.e; if (n === 6) { g.beginPath(); g.arc(16, 16, 4, 0, TAU); g.fill(); } else { g.beginPath(); g.moveTo(16, 11); g.lineTo(21, 16); g.lineTo(16, 21); g.lineTo(11, 16); g.fill(); } });

  /* Ombre en profondeur d'un niveau : un point par tuile, étiré en lissant. Calculée une fois sur la roche de départ (vraie ou fausse). */
  const dur = c => c === 1 || c === 2 || c === 9 || c === 11;
  B.ombreNiveau = st => st._ombreB || (st._ombreB = B.toile(st.cols, st.rows, g => {
    const { cols: C, rows: L, tiles: t } = st, d = new Uint8Array(C * L).fill(9), M = 6; let q = [];
    for (let i = 0; i < C * L; i++) if (!dur(t[i])) { d[i] = 0; q.push(i); }
    for (let k = 1; k <= M; k++) { const n = []; for (const i of q) { const x = i % C, y = (i / C) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= C || Y >= L) continue; const j = Y * C + X; if (d[j] === 9) { d[j] = k; n.push(j); } } } q = n; }
    const I = g.createImageData(C, L); for (let i = 0; i < C * L; i++) { I.data[i * 4] = 4; I.data[i * 4 + 1] = 5; I.data[i * 4 + 2] = 9; I.data[i * 4 + 3] = [0, 0, 60, 112, 150, 178, 196][Math.min(M, d[i])]; } g.putImageData(I, 0, 0);
  }));
  /* Motifs de roche et de métal, calés sur le repère du monde (une image = 8 × 8 tuiles de roche, 4 × 4 de métal). */
  const motif = (c, R, cle, n, col) => { const m = R._mb || (R._mb = {}); if (!m[cle + col]) { const i = B.teinte(n, col); if (!i) return null; const p = c.createPattern(i, 'repeat'); p.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, 0, 0])); m[cle + col] = p; } return m[cle + col]; };
  /* Roche et métal visibles, par rangées entières ; ensuite les bords. pr(i) : la fausse paroi touchée, que le rendu dessine à part. */
  B.roches = (c, R, W, st, P, c0, c1, r0, r1, plein, hash, pr) => {
    const mr = motif(c, R, 'r', 'roc', clair(P.roche[0], 2.5)), mm = motif(c, R, 'm', 'tole', clair(P.metal[0], 2.7)); if (!mr || !mm) return false;
    const pl = c.plat; c.plat = true; const genre = i => { const k = W.mod[i] !== undefined ? 0 : st.tiles[i]; return k === 1 || k === 9 ? 1 : k === 2 || k === 11 ? 2 : 0; };
    for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1;) { const i = y * st.cols + x, g = genre(i); if (!g || pr(i)) { x++; continue; } let n = 1; while (x + n <= c1 && genre(i + n) === g && !pr(i + n)) n++; c.fillStyle = g === 1 ? mr : mm; c.fillRect(x * T, y * T, n * T, T); x += n; }
    const o = B.ombreNiveau(st); c.imageSmoothingEnabled = true; const a = Math.max(0, c0 - 1), b = Math.max(0, r0 - 1), n = Math.min(st.cols, c1 + 2) - a, m = Math.min(st.rows, r1 + 2) - b; c.drawImage(o, a, b, n, m, a * T, b * T, n * T, m * T);
    for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1; x++) { const i = y * st.cols + x, g = genre(i); if (g && !pr(i)) B.bords(c, x, y, g, P, plein, hash(x, y), R.t); }
    c.plat = pl; return true;
  };
  B.bords = (c, x, y, g, P, plein, hh, t) => {
    const X = x * T, Y = y * T;
    if (!plein(x - 1, y)) { c.fillStyle = 'rgba(255,236,205,.2)'; c.fillRect(X, Y, 1.5, T); c.fillStyle = 'rgba(255,236,205,.07)'; c.fillRect(X + 1.5, Y, 4, T); }
    if (!plein(x + 1, y)) { c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(X + T - 2.5, Y, 2.5, T); c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(X + T - 7, Y, 4.5, T); }
    if (!plein(x, y + 1)) { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(X, Y + T - 3, T, 3); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(X, Y + T - 9, T, 6); if (g === 1 && hh > 0.45) { c.fillStyle = P.roche[1]; c.beginPath(); c.moveTo(X + hh * 12, Y + T); c.lineTo(X + hh * 12 + 4, Y + T + 2 + hh * 5); c.lineTo(X + hh * 12 + 9, Y + T); c.fill(); } }
    if (plein(x, y - 1)) return;
    if (g === 2) { c.fillStyle = P.metal[2]; c.fillRect(X, Y, T, 4); c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(X, Y, T, 1.2); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(X, Y + 4, T, 2); return; }
    c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(X, Y + 7, T, 3); c.fillStyle = P.rocheBord[1]; c.fillRect(X, Y + 3, T, 4 + (hh > 0.5 ? 1 : 0)); c.fillStyle = P.rocheBord[0]; c.fillRect(X, Y, T, 4); c.fillRect(X + hh * 18, Y + 4, 8, 2); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(X, Y, T, 1.2);
    if (hh > 0.4) { const n = 3 + ((hh * 37) | 0) % 4, v = Math.sin(t * 1.5 + x * 0.7) * 1.2; c.strokeStyle = P.herbe; c.lineWidth = 1.7; c.lineCap = 'round'; c.beginPath(); for (let k = 0; k < n; k++) { const bx = X + 4 + ((hh * 131 + k * 4.3) % 22), l = 4 + ((hh * 91 + k * 37) % 6), d = (k - n / 2) * 1.3 + v; c.moveTo(bx, Y + 1); c.quadraticCurveTo(bx + d * 0.3, Y - l * 0.6, bx + d, Y - l); } c.stroke(); c.lineCap = 'butt'; }
    else if (hh < 0.08) { for (const [dx, l, w] of [[11, 9, 4], [16, 14, 5], [21, 7, 4]]) { c.fillStyle = P.cristal[0]; c.beginPath(); c.moveTo(X + dx - w / 2, Y + 1); c.lineTo(X + dx - w / 2 + 0.5, Y - l * 0.7); c.lineTo(X + dx, Y - l); c.lineTo(X + dx + w / 2, Y - l * 0.6); c.lineTo(X + dx + w / 2, Y + 1); c.fill(); c.fillStyle = P.cristal[1]; c.beginPath(); c.moveTo(X + dx, Y - l); c.lineTo(X + dx - w / 2 + 0.5, Y - l * 0.7); c.lineTo(X + dx, Y); c.fill(); } B.halo(c, X + 16, Y - 6, 22, P.cristal[0][0] === '#' ? P.cristal[0] : '#8f7dff', 0.35); }
  };

  /* ---------- Muski en canvas (même pose, mêmes repères que PF.dessinMuski) ---------- */
  const corpsG = {};
  B.muskiCorps = (c, f, o, D) => { // repère : pieds en 0, tête en −26
    const pl = c.plat; c.plat = true; const col = o.corps || (o.blanc ? '#ffffff' : '#e4efe9');
    c.fillStyle = '#7f938a'; D.rr(c, f > 0 ? -16.5 : 13.5, -19, 3, 8, 1.4); c.fill();
    c.fillStyle = col; D.rr(c, -14, -26, 28, 22, 7); c.fill(); if (o.teinte) { c.fillStyle = o.teinte; c.fill(); }
    let g = corpsG.k === c ? corpsG.g : null; if (!g) { g = c.createRadialGradient(-5, -24, 1, 0, -14, 22); g.addColorStop(0, 'rgba(255,255,255,.7)'); g.addColorStop(0.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(14,44,38,.62)'); corpsG.k = c; corpsG.g = g; }
    c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(8,20,18,.55)'; c.lineWidth = 0.9; c.stroke();
    c.fillStyle = '#ffb547'; c.beginPath(); c.arc(f * 2, -7.2, 1.1, 0, TAU); c.fill(); c.fillStyle = 'rgba(40,66,58,.45)'; c.fillRect(-11, -9.6, 22, 0.7);
    c.fillStyle = '#5f736a'; D.rr(c, -11 + f * 2, -22, 22, 11, 5); c.fill(); c.fillStyle = '#0a1110'; D.rr(c, -10 + f * 2, -21, 20, 9, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.moveTo(-8 + f * 2, -19.6); c.quadraticCurveTo(f * 2, -21.4, 8 + f * 2, -19.8); c.lineTo(5 + f * 2, -17.8); c.quadraticCurveTo(f * 2, -18.8, -7 + f * 2, -17.6); c.fill();
    c.plat = pl;
  };
})(window.F);
