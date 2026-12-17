/* Fuski · le beau style (demande de Gabin, 17/12/2026) : tout ce que les autres fichiers se partagent quand F.beau est vrai.
     B.vol(html)      donne du volume aux formes plates d'un dessin SVG (dégradés posés une seule fois dans #defs-beau)
     B.ctx(ctx)       pinceau d'un canvas : les aplats opaques deviennent des volumes éclairés d'en haut à gauche (ctx.plat = true : on laisse plat)
     B.teinte(n, c)   une image de art\ teintée (gardée en mémoire) ; B.halo / B.fumee : petites lumières et bouffées prêtes à poser
     F.chargeArt2()   les images des vols et des Confins, chargées en douce après la base
   Le dessin 2D d'origine ne passe jamais par ici : chaque fonction regarde F.beau. */
(function (F) {
  const B = F.B = {}, TAU = Math.PI * 2, NS = 'http://www.w3.org/2000/svg';
  /* ---------- couleurs ---------- */
  const hex = c => { if (c.length < 6) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]; const n = parseInt(c.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
  const BL = [255, 250, 236], NO = [8, 12, 22], memo = new Map();
  const tons = c => { let t = memo.get(c); if (!t) { const r = hex(c), lum = (r[0] * 0.3 + r[1] * 0.59 + r[2] * 0.11) / 255; t = { lum, h: mix(r, BL, 0.30 - lum * 0.12), m: c, s: mix(r, NO, 0.42), f: mix(r, NO, 0.62), e: mix(r, BL, 0.62), r }; memo.set(c, t); } return t; };
  B.tons = tons; B.hex = hex; B.mix = (a, b, k) => mix(hex(a), hex(b), k);

  /* ---------- SVG ---------- */
  const faits = new Set();
  B.g = (type, c) => { // type : v (haut → bas), c (cylindre), o (boule)
    c = c.toLowerCase(); if (c.length < 6) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    const id = 'b' + type + c.slice(1, 7);
    if (!faits.has(id)) {
      faits.add(id); const d = document.getElementById('defs-beau'), t = tons(c.slice(0, 7)), s = L => L.map(([o, k]) => `<stop offset="${o}" stop-color="${k}"/>`).join('');
      d.insertAdjacentHTML('beforeend', type === 'h' ? `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="1"/><stop offset=".45" stop-color="${c}" stop-opacity=".4"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>` : type === 'o' ? `<radialGradient id="${id}" cx=".36" cy=".3" r=".78">${s([[0, t.e], [.32, t.h], [.62, t.m], [1, t.f]])}</radialGradient>`
        : type === 'c' ? `<linearGradient id="${id}">${s([[0, t.s], [.27, t.e], [.5, t.m], [1, t.f]])}</linearGradient>`
        : `<linearGradient id="${id}" x1="0" y1="0" x2=".18" y2="1">${s([[0, t.h], [.4, t.m], [1, t.s]])}</linearGradient>`);
    }
    return `url(#${id})`;
  };
  const nb = (a, n) => { const m = a.match(new RegExp(`\\b${n}="(-?[\\d.]+)`)); return m ? +m[1] : 0; };
  B.vol = html => F.beau ? html.replace(/<(rect|circle|ellipse|path|polygon)\b([^>]*?)\sfill="(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})"/g, (t, tag, a, c) => {
    if (tag !== 'path' && /class="[^"]*glow/.test(a)) return t.slice(0, t.lastIndexOf(' fill="')) + ` fill="${B.g('h', c)}"`; // lueur : elle se perd au bord
    if (tons(c.toLowerCase()).lum < 0.06 || /class="[^"]*(blink|glow|lamp|spark|tw|halo|flame|plat)/.test(a)) return t;
    const i = t.lastIndexOf(' fill="');
    let g = 'v';
    if (tag === 'circle') { const r = nb(a, 'r'); if (r && r < 2.4) return t; g = 'o'; }
    else if (tag === 'ellipse') { if (nb(a, 'rx') < 2.4 || nb(a, 'rx') > 300) return t; g = nb(a, 'ry') > nb(a, 'rx') * 0.6 ? 'o' : 'v'; }
    else if (tag === 'rect') { const w = nb(a, 'width'), h = nb(a, 'height'); if (w > 400 || h > 300 || (w && h && w < 3 && h < 3)) return t; if (h > w * 1.9 && w > 2) g = 'c'; }
    return t.slice(0, i) + ` fill="${B.g(g, c)}"`;
  }) : html;
  // habille le résultat d'une fonction de dessin
  B.habille = (o, n) => { const f = o[n]; if (f && !f._b) { o[n] = function () { const r = f.apply(this, arguments); return F.beau && typeof r === 'string' ? B.vol(r) : r; }; o[n]._b = true; } };

  /* ---------- canvas ---------- */
  const P = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
  B.ctx = c => {
    if (!c || c._beau) return c;
    c._beau = true; c.plat = false;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, n = 0, rond = null;
    const pt = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; n++; };
    c.beginPath = function () { x0 = y0 = 1e9; x1 = y1 = -1e9; n = 0; rond = null; P.beginPath.call(c); };
    c.moveTo = function (x, y) { pt(x, y); P.moveTo.call(c, x, y); };
    c.lineTo = function (x, y) { pt(x, y); P.lineTo.call(c, x, y); };
    c.arcTo = function (a, b, d, e, r) { pt(a, b); pt(d, e); P.arcTo.call(c, a, b, d, e, r); };
    c.quadraticCurveTo = function (a, b, x, y) { pt((a + x) / 2, (b + y) / 2); pt(x, y); P.quadraticCurveTo.call(c, a, b, x, y); };
    c.bezierCurveTo = function (a, b, d, e, x, y) { pt((a + x) / 2, (b + y) / 2); pt((d + x) / 2, (e + y) / 2); pt(x, y); P.bezierCurveTo.call(c, a, b, d, e, x, y); };
    c.rect = function (x, y, w, h) { pt(x, y); pt(x + w, y + h); P.rect.call(c, x, y, w, h); };
    c.arc = function (x, y, r, a, b, s) { if (!n && Math.abs(b - a) > 6.2) rond = [x, y, r, r]; else rond = null; pt(x - r, y - r); pt(x + r, y + r); P.arc.call(c, x, y, r, a, b, s); };
    c.ellipse = function (x, y, rx, ry, ro, a, b, s) { const R = Math.max(rx, ry); if (!n && Math.abs(b - a) > 6.2 && !ro) rond = [x, y, rx, ry]; else rond = null; pt(x - (ro ? R : rx), y - (ro ? R : ry)); pt(x + (ro ? R : rx), y + (ro ? R : ry)); P.ellipse.call(c, x, y, rx, ry, ro, a, b, s); };
    /* Le dégradé d'un aplat : lumière en haut à gauche de l'écran, quelle que soit la rotation ou l'échelle en cours. */
    const peint = (col, x, y, w, h, r) => {
      if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; }
      const m = c.getTransform(), kx = Math.hypot(m.a, m.b), ky = Math.hypot(m.c, m.d), W = w * kx, H = h * ky, mi = Math.min(W, H), ma = Math.max(W, H);
      if (mi < 3.5 || ma > 900 || (mi < 7 && ma < 7)) return null;
      const t = tons(col); if (t.lum < 0.045) return null;
      if (r && Math.abs(r[2] * kx - r[3] * ky) < mi * 0.35) { // boule
        const R = Math.max(r[2], r[3]), d = m.a * m.d - m.b * m.c || 1, lx = (-m.d * 1 + m.c * 1) / d, ly = (m.b * 1 - m.a * 1) / d, l = Math.hypot(lx, ly) || 1;
        const g = c.createRadialGradient(r[0] + lx / l * R * 0.42, r[1] + ly / l * R * 0.42, R * 0.06, r[0], r[1], R);
        g.addColorStop(0, t.e); g.addColorStop(0.35, t.h); g.addColorStop(0.66, t.m); g.addColorStop(1, t.s); return g;
      }
      // quel axe du dessin est vertical à l'écran ?
      const yv = Math.abs(m.d) / (ky || 1) >= Math.abs(m.b) / (kx || 1), Hv = yv ? H : W, Wv = yv ? W : H;
      let g;
      if (Hv > Wv * 2.1) { // haut et étroit : cylindre, clair à gauche
        const s = yv ? m.a : m.c; if (yv) g = s >= 0 ? c.createLinearGradient(x, 0, x + w, 0) : c.createLinearGradient(x + w, 0, x, 0); else g = s >= 0 ? c.createLinearGradient(0, y, 0, y + h) : c.createLinearGradient(0, y + h, 0, y);
        g.addColorStop(0, t.s); g.addColorStop(0.27, t.e); g.addColorStop(0.5, col); g.addColorStop(1, t.f);
      } else {
        const s = yv ? m.d : m.b; if (yv) g = s >= 0 ? c.createLinearGradient(0, y, 0, y + h) : c.createLinearGradient(0, y + h, 0, y); else g = s >= 0 ? c.createLinearGradient(x, 0, x + w, 0) : c.createLinearGradient(x + w, 0, x, 0);
        g.addColorStop(0, t.h); g.addColorStop(0.4, col); g.addColorStop(1, t.s);
      }
      return g;
    };
    c.fill = function (a, b) {
      const s = !F.beau || c.plat || typeof a === 'object' || !n ? null : c.fillStyle;
      if (typeof s === 'string' && s[0] === '#') { const g = peint(s, x0, y0, x1 - x0, y1 - y0, rond); if (g) { c.fillStyle = g; a ? P.fill.call(c, a) : P.fill.call(c); c.fillStyle = s; return; } }
      a === undefined ? P.fill.call(c) : b === undefined ? P.fill.call(c, a) : P.fill.call(c, a, b);
    };
    c.fillRect = function (x, y, w, h) {
      const s = !F.beau || c.plat ? null : c.fillStyle;
      if (typeof s === 'string' && s[0] === '#') { const g = peint(s, x, y, w, h, null); if (g) { c.fillStyle = g; P.fillRect.call(c, x, y, w, h); c.fillStyle = s; return; } }
      P.fillRect.call(c, x, y, w, h);
    };
    return c;
  };
  B.sansVolume = (c, f) => { const p = c.plat; c.plat = true; try { f(); } finally { c.plat = p; } };

  /* ---------- petites images fabriquées une fois ---------- */
  const toile = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  B.toile = toile;
  const sprites = {};
  B.lueur = col => sprites['l' + col] || (sprites['l' + col] = toile(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32), t = col[0] === '#' ? hex(col).join(',') : '255,255,255'; r.addColorStop(0, `rgba(${t},1)`); r.addColorStop(0.25, `rgba(${t},.55)`); r.addColorStop(0.55, `rgba(${t},.16)`); r.addColorStop(1, `rgba(${t},0)`); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));
  B.halo = (c, x, y, r, col, a) => { const k = c.globalAlpha, o = c.globalCompositeOperation; c.globalAlpha = k * a; c.globalCompositeOperation = 'lighter'; c.drawImage(B.lueur(col), x - r, y - r, r * 2, r * 2); c.globalAlpha = k; c.globalCompositeOperation = o; };
  // bouffée de fumée : quatre boules douces, éclairée d'en haut
  B.bouffee = col => sprites['f' + col] || (sprites['f' + col] = toile(96, 96, g => { const t = tons(col); for (const [x, y, r, k] of [[48, 54, 40, t.s], [38, 50, 30, t.m], [60, 46, 28, t.m], [44, 36, 26, t.e], [58, 60, 24, t.s]]) { const q = k[0] === '#' ? hex(k).join(',') : k.slice(4, -1), d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, `rgba(${q},.62)`); d.addColorStop(0.6, `rgba(${q},.3)`); d.addColorStop(1, `rgba(${q},0)`); g.fillStyle = d; g.fillRect(0, 0, 96, 96); } }));

  /* ---------- images des vols et des Confins ---------- */
  const LOT2 = ['garock', 'colosse-g', 'garock-g', 'bandes', 'roc', 'tole', 'nuage0', 'nuage1', 'nuage2', 'caillou0', 'caillou1', 'caillou2', 'caillou3'].concat(['opaline', 'ocre', 'brasier', 'givre', 'garock'].flatMap(g => [`r-${g}-loin`, `r-${g}-pres`]));
  let lot2 = null;
  F.chargeArt2 = () => lot2 || (lot2 = Promise.all(LOT2.map(n => { const i = F.ART[n] = new Image(); i.src = `art/${n}.webp`; return i.decode().catch(() => {}); })));
  B.art = n => { const i = F.ART[n]; return F.beau && i && i.complete && i.naturalWidth ? i : null; };
  const teintes = {};
  B.teinte = (n, col) => { const k = n + col; if (teintes[k]) return teintes[k]; const i = B.art(n); if (!i) return null; return teintes[k] = toile(i.naturalWidth, i.naturalHeight, (g, w, h) => { g.drawImage(i, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = col; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-in'; g.drawImage(i, 0, 0); }); };
  /* Une bande de décor qui défile sans raccord : image n, décalage l (px), bas en y, hauteur hh (px écran). */
  B.bande = (c, n, l, y, hh, w, a) => { const i = typeof n === 'string' ? B.art(n) : n; if (!i) return false; const iw = i.naturalWidth || i.width, ih = i.naturalHeight || i.height, lw = iw * hh / ih; let x = -(((l % lw) + lw) % lw); const k = c.globalAlpha; if (a != null) c.globalAlpha = k * a; for (; x < w; x += lw) c.drawImage(i, Math.floor(x), y - hh, Math.ceil(lw) + 1, hh); c.globalAlpha = k; return true; };

  /* ---------- Muski ---------- */
  const MUSKI_B = `
    <ellipse cx="17" cy="33.4" rx="12" ry="1.6" fill="#000" opacity=".28"/>
    <rect x="9" y="29" width="5" height="5" rx="1.6" style="fill:var(--mk-pied,#9fb3aa)"/><rect x="20" y="29" width="5" height="5" rx="1.6" style="fill:var(--mk-pied,#9fb3aa)"/><path d="M9 30h5v2H9zM20 30h5v2h-5z" fill="#0a1210" opacity=".45"/>
    <line x1="17" y1="3" x2="17" y2="9" stroke="#8fa39a" stroke-width="2"/><line x1="16.6" y1="3" x2="16.6" y2="9" stroke="#eef6f2" stroke-width=".7"/>
    <circle cx="17" cy="3" r="5" fill="url(#g-halo)"/><circle cx="17" cy="3" r="2.3" fill="url(#mkb-ant)"/>
    <rect x="1.4" y="14.5" width="3" height="8" rx="1.4" fill="#7f938a"/><rect x="29.6" y="14.5" width="3" height="8" rx="1.4" fill="#5c6f67"/>
    <rect x="3" y="8" width="28" height="22" rx="7" style="fill:var(--mk-corps,#e4efe9)"/><rect x="3" y="8" width="28" height="22" rx="7" fill="url(#mkb-vol)"/><rect x="3.5" y="8.5" width="27" height="21" rx="6.5" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".8"/>
    <path d="M7.5 9.6q9.5 -1.8 19 0q-1 2 -3 2h-13q-2 0 -3 -2z" fill="#fff" opacity=".55"/>
    <path d="M6 25.500h22" stroke="#4d6158" stroke-opacity=".45" stroke-width=".7"/><circle cx="17" cy="27.4" r="1.1" fill="#ffb547"/><path d="M8 27.500h4M22 27.500h4" stroke="#4d6158" stroke-opacity=".5" stroke-width=".8"/>
    <path d="M7 11h9l-6 5h-3z" style="fill:var(--mk-eclat,transparent)"/>
    <rect x="6.2" y="12.3" width="21.6" height="10.4" rx="4.8" fill="#5f736a"/><rect x="7" y="13" width="20" height="9" rx="4.2" fill="url(#mkb-vis)"/>
    <circle cx="13" cy="17.5" r="4.2" fill="url(#mkb-oeil)"/><circle cx="21" cy="17.5" r="4.2" fill="url(#mkb-oeil)"/><circle cx="13" cy="17.5" r="2" fill="#5cf5b6"/><circle cx="21" cy="17.5" r="2" fill="#5cf5b6"/><circle cx="12.4" cy="16.9" r=".7" fill="#eafff6"/><circle cx="20.4" cy="16.9" r=".7" fill="#eafff6"/>
    <path d="M9 14.200q7 -1.2 15 -.2l-3 2.200q-6 -.8 -12.5 .6z" fill="#fff" opacity=".16"/>`;
  const mk = document.getElementById('muski'), MUSKI_2D = mk ? mk.innerHTML : '';
  /* Le bon dessin partout où le style se lit dans la page : classe « beau » sur <html> (beau.css) et symbole de Muski. */
  B.applique = () => { document.documentElement.classList.toggle('beau', F.beau); if (mk) mk.innerHTML = F.beau ? MUSKI_B : MUSKI_2D; };
  B.applique();
  const avant = F.setStyle;
  F.setStyle = b => { const p = avant(b); B.applique(); return b ? Promise.all([p, F.chargeArt2()]) : p; };
  if (F.beau) setTimeout(F.chargeArt2, 1500);

  /* ---------- herbes : touffes de brins effilés, trois teintes, quelques graines ---------- */
  B.touffe = (x, G, i, st) => {
    const C = [['#2c5a43', '#4f8f63', '#8fc98a'], ['#2f5148', '#4d8a78', '#8fd0b4'], ['#4a5a30', '#7f9a4a', '#c4d67e']][i % 3], k = 0.8 + ((i * 37) % 10) / 16;
    let s = `<g class="amb-sway" style="${st}">`;
    [[-11, -9, 0], [-8, -15, 1], [-4, -19, 0], [0, -22, 1], [4, -18, 2], [8, -15, 1], [12, -8, 0], [-2, -13, 2], [6, -11, 2]].forEach(([dx, dy, c], j) => { const w = 1.5 - (j % 3) * 0.25, X = x + (j - 4) * 1.1, tx = X + dx * k, ty = G + dy * k; s += `<path d="M${(X - w).toFixed(1)} ${G + 1}Q${(X - w + dx * 0.15).toFixed(1)} ${(G + dy * k * 0.6).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}Q${(X + w + dx * 0.3).toFixed(1)} ${(G + dy * k * 0.5).toFixed(1)} ${(X + w).toFixed(1)} ${G + 1}z" fill="${C[c]}"/>`; });
    if (i % 4 === 1) s += `<circle cx="${(x + 0.5).toFixed(1)}" cy="${(G - 22 * k).toFixed(1)}" r="1.7" fill="#ffcf5c"/><circle cx="${(x + 0.5).toFixed(1)}" cy="${(G - 22 * k).toFixed(1)}" r="5" fill="url(#g-halo)"/>`;
    return s + `</g><ellipse cx="${x}" cy="${G + 1.5}" rx="12" ry="1.8" fill="#000" opacity=".25"/>`;
  };
  B.caillou = (x, y, w, i) => { const L = [['#5b5f58', '#33383a'], ['#6a5c4c', '#3a3028'], ['#4d5b58', '#26302f']][i % 3];
    return `<ellipse cx="${x + w * 0.5}" cy="${y}" rx="${w * 0.62}" ry="${w * 0.1}" fill="#000" opacity=".35"/><path d="M${x} ${y}l${w * 0.1} ${-w * 0.28}l${w * 0.22} ${-w * 0.22}l${w * 0.3} ${-w * 0.05}l${w * 0.24} ${w * 0.2}l${w * 0.14} ${w * 0.35}z" fill="${B.g('v', L[0])}"/><path d="M${x + w * 0.1} ${y - w * 0.28}l${w * 0.22} ${-w * 0.22}l${w * 0.3} ${-w * 0.05}l${-w * 0.14} ${w * 0.2}l${-w * 0.24} ${w * 0.1}z" fill="#fff" opacity=".16"/><path d="M${x + w * 0.48} ${y - w * 0.35}l${w * 0.14} ${-w * 0.2}l${w * 0.24} ${w * 0.2}l${w * 0.14} ${w * 0.35}h${-w * 0.4}z" fill="#000" opacity=".2"/>`; };
})(window.F);
