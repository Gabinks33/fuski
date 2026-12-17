/* Fuski · le beau style en vol : ciel, mondes, reliefs, sol, fumée, pièces de fusée, capsule et rochers peints.
   Chaque fonction rend true quand elle a dessiné ; sinon (2D, ou image pas encore chargée) flight.js garde son dessin d'origine. */
(function (F) {
  const B = F.B, TAU = Math.PI * 2, rgb = c => c.join(',');
  const cl = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ---------- astres : image de art\ qui déborde de 12 % pour l'atmosphère ---------- */
  B.astre = (c, n, x, y, r, ang = 0, anneaux) => {
    const i = (r > 130 && B.art(n + '-g')) || B.art(n); if (!i) return false;
    const an = (dos) => { c.save(); c.translate(x, y); c.rotate(-0.2 + ang); c.lineCap = 'butt';
      for (const [k, l, col] of [[1.34, 0.1, 'rgba(242,190,96,.5)'], [1.5, 0.13, 'rgba(236,214,168,.42)'], [1.68, 0.07, 'rgba(190,124,66,.4)'], [1.8, 0.03, 'rgba(236,214,168,.3)']]) { c.strokeStyle = col; c.lineWidth = Math.max(1, r * l); c.save(); c.scale(1, 0.2); c.beginPath(); c.arc(0, 0, r * k, dos ? Math.PI : 0, dos ? TAU : Math.PI); c.restore(); c.save(); c.scale(1, 0.2); c.stroke(); c.restore(); }
      c.restore(); };
    if (anneaux) an(true);
    const k = r * 1.12; c.save(); c.translate(x, y); if (ang) c.rotate(ang); c.drawImage(i, -k, -k, k * 2, k * 2); c.restore();
    if (anneaux) an(false);
    return true;
  };
  /* ---------- rocher : image teintée qui tourne, ombre qui ne tourne pas ---------- */
  let ombre = null;
  B.rocher = (c, x, y, r, a, col, n, droite) => {
    const i = B.teinte('caillou' + (n & 3), col); if (!i) return false;
    ombre = ombre || B.toile(96, 96, g => { const d = g.createRadialGradient(30, 28, 6, 46, 46, 48); d.addColorStop(0, 'rgba(255,246,225,.4)'); d.addColorStop(0.35, 'rgba(255,246,225,0)'); d.addColorStop(0.55, 'rgba(4,6,14,0)'); d.addColorStop(0.92, 'rgba(4,6,14,.72)'); d.addColorStop(1, 'rgba(4,6,14,0)'); g.fillStyle = d; g.beginPath(); g.arc(48, 48, 48, 0, TAU); g.fill(); });
    const k = r / 0.42 / 2; c.save(); c.translate(x, y); c.save(); c.rotate(a); c.drawImage(i, -k, -k, k * 2, k * 2); c.restore(); if (droite) c.scale(-1, 1); c.drawImage(ombre, -r * 0.96, -r * 0.96, r * 1.92, r * 1.92); c.restore(); return true;
  };
  /* ---------- capsule de Muski, nez vers la droite (ang = 0) ; r = demi-hauteur ---------- */
  B.capsule = (c, x, y, r, ang = 0, hublot = '#46e0a0', bouclier) => {
    const p = c.plat; c.plat = true; c.save(); c.translate(x, y); c.rotate(ang); c.lineJoin = 'round';
    const haut = Math.cos(ang) >= 0 ? -1 : 1, g = c.createLinearGradient(0, haut * r * 0.75, 0, -haut * r * 0.75); g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, '#dfe4ea'); g.addColorStop(0.72, '#8e97a8'); g.addColorStop(1, '#4c5568');
    c.fillStyle = '#39404e'; c.fillRect(-r * 1.22, -r * 0.42, r * 0.3, r * 0.84); // tuyère
    c.fillStyle = g; c.strokeStyle = 'rgba(16,22,36,.75)'; c.lineWidth = Math.max(0.6, r * 0.05);
    c.beginPath(); c.moveTo(r * 1.3, -r * 0.14); c.quadraticCurveTo(r * 1.46, 0, r * 1.3, r * 0.14); c.lineTo(-r * 0.86, r * 0.74); c.quadraticCurveTo(-r * 1.02, 0, -r * 0.86, -r * 0.74); c.closePath(); c.fill(); c.stroke();
    c.save(); c.clip(); c.fillStyle = '#ff8a5b'; c.fillRect(r * 0.86, -r, r * 0.16, r * 2); c.fillStyle = bouclier || '#4a3a2c'; c.fillRect(-r * 1.05, -r, r * 0.24, r * 2);
    c.strokeStyle = 'rgba(30,38,54,.35)'; c.beginPath(); c.moveTo(-r * 0.4, -r); c.lineTo(-r * 0.4, r); c.moveTo(r * 0.55, -r); c.lineTo(r * 0.55, r); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(r * 1.1, haut * r * 0.14); c.lineTo(-r * 0.7, haut * r * 0.56); c.lineTo(-r * 0.7, haut * r * 0.44); c.closePath(); c.fill(); c.restore();
    c.fillStyle = '#232b3a'; c.beginPath(); c.arc(r * 0.12, 0, r * 0.31, 0, TAU); c.fill(); c.fillStyle = hublot; c.beginPath(); c.arc(r * 0.12, 0, r * 0.22, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(r * 0.05, haut * r * 0.08, r * 0.07, 0, TAU); c.fill();
    c.restore(); B.halo(c, x + Math.cos(ang) * r * 0.12, y + Math.sin(ang) * r * 0.12, r * 0.8, hublot, 0.4); c.plat = p;
  };
  /* ---------- flamme : pointe vers (dx, dy), longueur l, largeur w ---------- */
  B.flamme = (c, x, y, ang, l, w, a = 1) => {
    const p = c.plat; c.plat = true; c.save(); c.translate(x, y); c.rotate(ang); c.globalAlpha *= a; const o = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
    for (const [k, q, s] of [[1, 1, ['rgba(255,150,60,.75)', 'rgba(255,90,30,.35)', 'rgba(255,60,20,0)']], [0.72, 0.66, ['rgba(255,214,120,.85)', 'rgba(255,160,60,.45)', 'rgba(255,120,40,0)']], [0.42, 0.36, ['rgba(255,255,240,1)', 'rgba(255,240,190,.6)', 'rgba(255,220,140,0)']]]) {
      const g = c.createLinearGradient(0, 0, l * k, 0); g.addColorStop(0, s[0]); g.addColorStop(0.5, s[1]); g.addColorStop(1, s[2]); c.fillStyle = g;
      c.beginPath(); c.moveTo(0, -w * q * 0.5); c.bezierCurveTo(l * k * 0.25, -w * q * 0.95, l * k * 0.6, -w * q * 0.3, l * k, 0); c.bezierCurveTo(l * k * 0.6, w * q * 0.3, l * k * 0.25, w * q * 0.95, 0, w * q * 0.5); c.closePath(); c.fill();
    }
    c.globalCompositeOperation = o; c.restore(); c.plat = p;
  };

  /* ---------- pièces de fusée en vol : yb = bas de la pièce, y vers le haut, U = échelle du modèle ---------- */
  const CYL = {};
  const cyl = (c, col, x, w) => { // métal bombé : la lumière vient du haut à gauche de l'écran, même fusée penchée
    const m = c.getTransform(), g = (m.a + m.b) >= 0 ? c.createLinearGradient(x, 0, x + w, 0) : c.createLinearGradient(x + w, 0, x, 0), t = CYL[col] || (CYL[col] = B.tons(col));
    g.addColorStop(0, t.s); g.addColorStop(0.24, t.e); g.addColorStop(0.48, col); g.addColorStop(0.86, t.f); g.addColorStop(1, t.s); return g;
  };
  B.pieceVol = (c, k, yb, U) => {
    const p = F.PARTS[k], h = p.h * U, w = p.w * U, x = -w / 2, pl = c.plat, R = (col, X, Y, W, H) => { c.fillStyle = cyl(c, col, X, W); c.fillRect(X, Y, W, H); }, joint = y => { c.fillStyle = 'rgba(28,36,56,.5)'; c.fillRect(x, y, w, 0.22); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x, y - 0.18, w, 0.14); };
    const poly = (col, pts, X, W) => { c.fillStyle = X == null ? col : cyl(c, col, X, W); c.beginPath(); pts.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](a, b)); c.closePath(); c.fill(); };
    c.plat = true;
    switch (p.k) {
      case 'moteur': { const bw = w * 0.55, bh = h * 0.42; R('#b4bdc8', -bw / 2, yb + h - bh, bw, bh); R('#ff8a5b', -bw / 2, yb + h - bh * 0.55, bw, bh * 0.25);
        c.fillStyle = cyl(c, '#565d76', x, w); c.beginPath(); c.moveTo(-bw * 0.4, yb + h - bh); c.quadraticCurveTo(-bw * 0.5, yb + (h - bh) * 0.45, x, yb); c.lineTo(x + w, yb); c.quadraticCurveTo(bw * 0.5, yb + (h - bh) * 0.45, bw * 0.4, yb + h - bh); c.closePath(); c.fill();
        c.fillStyle = 'rgba(190,200,225,.4)'; c.fillRect(-w * 0.34, yb + (h - bh) * 0.35, w * 0.68, 0.14); c.fillStyle = '#1a1210'; c.fillRect(x, yb, w, 0.22); break; }
      case 'reservoir': R('#e8ebf1', x, yb, w, h); R('#ff8a5b', x, yb + h - 1.5, w, 0.45); joint(yb + h - 0.9); joint(yb + 0.8); if (h > 5) joint(yb + h / 2); c.fillStyle = 'rgba(28,36,56,.3)'; if (h > 4) c.fillRect(x + w * 0.13, yb + h * 0.3, w * 0.07, h * 0.4); break;
      case 'nacelle': poly('#f0f3f7', [[x, yb], [-w * 0.28, yb + h], [w * 0.28, yb + h], [x + w, yb]], x, w); R('#ff8a5b', x + w * 0.03, yb + 0.25, w * 0.94, 0.4); c.fillStyle = '#2b3446'; c.beginPath(); c.arc(0, yb + h * 0.5, 1, 0, TAU); c.fill(); c.fillStyle = '#46e0a0'; c.beginPath(); c.arc(0, yb + h * 0.5, 0.74, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(-0.24, yb + h * 0.5 + 0.24, 0.2, 0, TAU); c.fill(); break;
      case 'coiffe': c.fillStyle = cyl(c, '#f0f3f7', x, w); c.beginPath(); c.moveTo(x, yb); c.quadraticCurveTo(x, yb + h * 0.8, 0, yb + h); c.quadraticCurveTo(x + w, yb + h * 0.8, x + w, yb); c.closePath(); c.fill(); c.save(); c.clip(); R('#ff8a5b', x, yb + h * 0.8, w, h); c.fillStyle = 'rgba(28,36,56,.28)'; c.fillRect(-0.08, yb, 0.16, h * 0.8); c.restore(); joint(yb + 0.4); break;
      case 'decoupleur': R('#ffb547', x, yb, w, h); c.fillStyle = 'rgba(28,20,8,.78)'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x + w * (i + 0.1) / 4, yb); c.lineTo(x + w * (i + 0.5) / 4, yb); c.lineTo(x + w * (i + 0.9) / 4, yb + h); c.lineTo(x + w * (i + 0.5) / 4, yb + h); c.closePath(); c.fill(); } break;
      case 'ailerons': poly('#ff9c74', [[-w * 0.38, yb + h], [x - 1.2, yb], [-w * 0.38, yb]]); poly('#c9572f', [[w * 0.38, yb + h], [x + w + 1.2, yb], [w * 0.38, yb]]); R('#e8ebf1', -w * 0.38, yb, w * 0.76, h); break;
      case 'pieds': R('#cfd5de', -w * 0.38, yb + h * 0.4, w * 0.76, h * 0.6); break;
      case 'parachute': R('#ffcf5c', x, yb, w, h); c.fillStyle = 'rgba(150,90,20,.5)'; c.fillRect(x + w * 0.3, yb, 0.16, h); c.fillRect(x + w * 0.7, yb, 0.16, h); break;
      case 'avionique': R('#e8ebf1', x, yb, w, h); c.fillStyle = '#1f5a3a'; c.fillRect(x + w * 0.18, yb + h * 0.28, w * 0.64, h * 0.48); c.fillStyle = '#7be08a'; c.fillRect(x + w * 0.24, yb + h * 0.5, w * 0.3, 0.16); c.fillRect(x + w * 0.64, yb + h * 0.42, w * 0.1, h * 0.2); break;
      case 'turbo': R('#aab4c0', x, yb, w, h); c.fillStyle = '#2b3246'; c.beginPath(); c.arc(0, yb + h / 2, h * 0.38, 0, TAU); c.fill(); c.strokeStyle = '#dfe6f0'; c.lineWidth = 0.16; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; c.beginPath(); c.moveTo(Math.cos(a) * h * 0.3, yb + h / 2 + Math.sin(a) * h * 0.3); c.lineTo(-Math.cos(a) * h * 0.3, yb + h / 2 - Math.sin(a) * h * 0.3); c.stroke(); } break;
      case 'soute': R('#e8ebf1', x, yb, w, h); c.fillStyle = 'rgba(28,36,56,.6)'; c.fillRect(-w * 0.02, yb, w * 0.04, h); joint(yb + h - 0.7); joint(yb + 0.7); break;
      case 'bouclier': poly('#6a4a30', [[x, yb], [x + w, yb], [x + w * 0.82, yb + h], [x + w * 0.18, yb + h]], x, w); R('#e8d44d', x + w * 0.2, yb, w * 0.6, h * 0.3); break;
      case 'module': R('#8d93ad', x, yb, w, h); R((F.ARCHE.bySec[k] || {}).c || '#ffb547', x + w * 0.06, yb + h * 0.38, w * 0.88, h * 0.24); joint(yb + h - 0.7); joint(yb + 0.7); break;
      case 'charge': R('#c9a26a', x, yb, w, h); c.strokeStyle = 'rgba(80,54,22,.7)'; c.lineWidth = 0.3; c.beginPath(); c.moveTo(x, yb); c.lineTo(x + w, yb + h); c.moveTo(x + w, yb); c.lineTo(x, yb + h); c.stroke(); joint(yb + h - 0.4); joint(yb + 0.4); break;
    }
    c.plat = pl;
  };
  /* Voile de parachute à côtes, ouverte au-dessus de (0, y). */
  B.voile = (c, w, cy, y) => {
    const pl = c.plat; c.plat = true; c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 0.16; c.beginPath(); for (let i = 0; i <= 6; i++) { c.moveTo(0, y); c.lineTo(-w / 2 + w * i / 6, cy); } c.stroke();
    const N = 8, hh = w * 0.3; for (let i = 0; i < N; i++) { const a = -Math.cos(i / N * Math.PI) * w / 2, b = -Math.cos((i + 1) / N * Math.PI) * w / 2; c.fillStyle = i % 2 ? '#ff8a5b' : '#ffe0a0'; c.beginPath(); c.moveTo(a, cy); c.quadraticCurveTo(a * 1.02, cy + hh * 0.75, 0, cy + hh); c.quadraticCurveTo(b * 1.02, cy + hh * 0.75, b, cy); c.quadraticCurveTo((a + b) / 2, cy + 0.9, a, cy); c.fill(); }
    const g = c.createRadialGradient(-w * 0.2, cy + hh * 0.75, w * 0.04, 0, cy + hh * 0.2, w * 0.6); g.addColorStop(0, 'rgba(255,255,255,.4)'); g.addColorStop(0.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(60,20,10,.5)'); c.fillStyle = g; c.beginPath(); c.moveTo(-w / 2, cy); c.bezierCurveTo(-w * 0.48, cy + hh * 1.25, w * 0.48, cy + hh * 1.25, w / 2, cy); c.closePath(); c.fill(); c.plat = pl;
  };

  /* ---------- le décor d'un vol : V = { c, w, h, D, camX, zoom, base, wx, wy, t } ---------- */
  B.reliefs = (V, n, brume) => {
    const { c, w, h, D, camX, zoom, base } = V; if (base > h * 1.3) return B.art(`r-${n}-loin`) != null;
    const q = cl(Math.pow(zoom * 1.6, 0.4), 0.16, 1);
    if (n === 'garock') { // le décor du décollage : les montagnes de la base
      if (!B.bande(c, 'monts', camX * 0.2 * D * q, base + 4 * D, h * 0.4 * q, w)) return false;
      const g = c.createLinearGradient(0, base - h * 0.2 * q, 0, base); g.addColorStop(0, `rgba(${rgb(brume)},0)`); g.addColorStop(1, `rgba(${rgb(brume)},.5)`); c.fillStyle = g; c.fillRect(0, base - h * 0.2 * q, w, h * 0.2 * q); return true;
    }
    if (!B.bande(c, `r-${n}-loin`, camX * 0.22 * D * q, base + 2 * D, h * 0.36 * q, w)) return false;
    if (brume) { const g = c.createLinearGradient(0, base - h * 0.24 * q, 0, base); g.addColorStop(0, `rgba(${rgb(brume)},0)`); g.addColorStop(1, `rgba(${rgb(brume)},.55)`); c.fillStyle = g; c.fillRect(0, base - h * 0.24 * q, w, h * 0.24 * q); }
    B.bande(c, `r-${n}-pres`, camX * 0.6 * D * q + 400, base + 3 * D, h * 0.21 * q, w);
    if (n === 'brasier') B.halo(c, w * 0.5, base, w * 0.6, '#ff6b35', 0.12 + 0.05 * Math.sin(V.t * 1.4));
    return true;
  };
  /* Roche sous la surface : texture accrochée au monde, plus sombre en profondeur. chemin() pose le tracé du sol. */
  const motifs = {};
  B.solRoc = (V, col, chemin, top, prof) => {
    const { c, w, h, D, zoom, wx, wy } = V, i = B.teinte('roc', col); if (!i) return false;
    c.save(); chemin(); c.clip(); const a = cl((zoom - 0.2) / 0.6, 0, 1);
    if (a > 0) { const M = 70 * zoom * D / 512; let m = motifs[col]; if (!m || m.c !== c) m = motifs[col] = { c, p: c.createPattern(i, 'repeat') }; m.p.setTransform(new DOMMatrix([M, 0, 0, M, wx(0), wy(0)])); c.globalAlpha = a * 0.62; c.fillStyle = m.p; c.fillRect(0, Math.max(0, top - 60 * zoom * D), w, h); c.globalAlpha = 1; }
    const g = c.createLinearGradient(0, top, 0, top + Math.max(70 * D, (prof || 60) * zoom * D)); g.addColorStop(0, 'rgba(255,240,210,.16)'); g.addColorStop(0.12, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,6,10,.72)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore(); return true;
  };
  B.herbesVol = (V, x0, x1, sol, vide) => {
    const { c, D, zoom, wx, wy, t } = V; if (zoom < 0.7) return; const pas = 9, C = ['#4f8f63', '#8fc98a', '#4d8a78'];
    c.lineCap = 'round'; for (let x = Math.ceil(x0 / pas) * pas; x < x1; x += pas) { const n = Math.abs(Math.sin(x * 12.9898) * 43758.5453) % 1; if (n > 0.55 || (vide && vide(x))) continue; const gx = wx(x), gy = wy(sol(x)) + D, k = (1.6 + n * 3) * zoom * D, v = Math.sin(t * 1.6 + x) * 0.2; c.lineWidth = Math.max(D, 0.28 * zoom * D); c.beginPath(); c.strokeStyle = C[Math.floor(n * 30) % 3]; for (const d of [-0.5, -0.2, 0.12, 0.45]) { c.moveTo(gx + d * k * 0.4, gy); c.quadraticCurveTo(gx + d * k * 0.6, gy - k * 0.7, gx + (d + v) * k, gy - k * (1.1 - Math.abs(d) * 0.6)); } c.stroke(); } c.lineCap = 'butt';
  };
  /* Horizon de Garock vu de haut : courbe éclairée, nuages et atmosphère bleutée. */
  B.horizon = (c, w, h, D, yTop, rr, t, a = 1) => {
    const cx = w / 2, cy = yTop + rr, g = c.createRadialGradient(cx, cy, rr * 0.9, cx, cy, rr); g.addColorStop(0, '#07201f'); g.addColorStop(0.45, '#12484a'); g.addColorStop(0.85, '#2f8a82'); g.addColorStop(1, '#8fe0d4');
    c.save(); c.globalAlpha *= a; const at = c.createRadialGradient(cx, cy, rr, cx, cy, rr + 46 * D); at.addColorStop(0, 'rgba(150,236,224,.7)'); at.addColorStop(0.25, 'rgba(90,190,220,.3)'); at.addColorStop(1, 'rgba(60,130,220,0)'); c.fillStyle = at; c.beginPath(); c.arc(cx, cy, rr + 46 * D, 0, TAU); c.fill();
    c.beginPath(); c.arc(cx, cy, rr, 0, TAU); c.fillStyle = g; c.fill(); c.clip();
    for (let i = 0; i < 9; i++) { const im = B.art('nuage' + (i % 3)); if (!im) break; const l = (260 + (i * 97) % 260) * D, x = ((i * 0.137 * w * 1.9 - t * (3 + i % 4) * D) % (w + l * 2) + w + l * 2) % (w + l * 2) - l; c.globalAlpha = a * 0.5; const dx = (x + l / 2 - cx), y = cy - Math.sqrt(Math.max(0, rr * rr - dx * dx)) + (8 + (i * 31) % 70) * D; c.drawImage(im, x, y, l, l * 0.11); }
    c.restore();
  };
  /* Fond étoilé : quelques étoiles vives et une lueur de nébuleuse. */
  B.nebuleuse = (c, w, h, x, y, r, col, a) => B.halo(c, w * x, h * y, r, col, a);
})(window.F);
