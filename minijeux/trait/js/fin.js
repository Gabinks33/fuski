/* Le trait de Muski · la cinématique de fin, jouée après le niveau secret 101 (une fois, puis « Revoir la fin » dans son bilan).
   1. Le trait de l'Aube, enfin entier, continue tout seul et sort de l'ardoise. 2. Il relie les planètes : la route de craie
   (navettes 15 % plus rapides dans la base, F.routeCraie dans data.js). 3. À la base, un petit Muski dessiné sort de l'ardoise.
   dessine(ctx, t, o) ne dépend que du temps t (en secondes) : même t, même image. SONS : [temps, nom]. */
'use strict';
(function () {
  const W = 960, H = 540, DUREE = 23;
  const borne = x => Math.max(0, Math.min(1, x)), doux = x => { x = borne(x); return x * x * (3 - 2 * x); }, entre = (t, a, b) => borne((t - a) / (b - a));
  // passe par tous les points, sans angle
  function courbe(P, pas = 14) {
    const o = [];
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c;
      for (let k = 0; k < pas; k++) { const u = k / pas, f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u); o.push([f(0), f(1)]); }
    }
    o.push(P[P.length - 1]); return o;
  }
  // le trait lumineux, dessiné jusqu'à la part u ; rend la position de la pointe
  function lumiere(g, pts, u, w, o, a = 1) {
    const n = (pts.length - 1) * borne(u), k = Math.floor(n), r = n - k, p = pts.slice(0, k + 1);
    if (r && pts[k + 1]) p.push([pts[k][0] + (pts[k + 1][0] - pts[k][0]) * r, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * r]);
    const l = (c, e, al) => { g.strokeStyle = c; g.lineWidth = e; g.globalAlpha = al * a; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); };
    g.save(); g.lineCap = g.lineJoin = 'round';
    l('#ffc766', w * 3.2, 0.13); l('#ffd58a', w * 1.8, 0.22); l(o.craie('#ffe2a0'), w, 1); l('#fffaf0', w * 0.35, 0.6);
    g.restore(); return p[p.length - 1];
  }
  function pointe(g, [x, y], t) {
    const r = 22 + 4 * Math.sin(t * 9), d = g.createRadialGradient(x, y, 0, x, y, r);
    d.addColorStop(0, 'rgba(255,250,235,.95)'); d.addColorStop(0.3, 'rgba(255,214,130,.55)'); d.addColorStop(1, 'rgba(255,190,90,0)');
    g.fillStyle = d; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  function texte(g, s, x, y, taille, col, a, o) {
    if (a <= 0) return; g.save(); g.globalAlpha = a; g.font = taille + 'px ' + o.POLICE; g.textAlign = 'center'; g.fillStyle = col;
    g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 8; g.fillText(s, x, y); g.restore();
  }
  const passe = (t, a, b) => Math.min(entre(t, a, a + 0.5), 1 - entre(t, b - 0.5, b));
  const ETOILES = Array.from({ length: 130 }, (_, i) => [(i * 197.3 + i * i * 7.1) % W, (i * 89.7 + i * i * 3.3) % H, 0.5 + (i * 37 % 10) / 9]);
  function ciel(g, t, haut, bas) {
    const d = g.createLinearGradient(0, 0, 0, H); d.addColorStop(0, haut); d.addColorStop(1, bas); g.fillStyle = d; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff'; ETOILES.forEach(([x, y, r], i) => { g.globalAlpha = 0.25 + 0.35 * r / 1.5 + 0.15 * Math.sin(t * 2 + i); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }); g.globalAlpha = 1;
  }

  // ----- 2. la route de craie -----
  const MONDES = [['Opaline', 'opaline', 285, 330, 30, '#9fd4d8', '#4d8488'], ['Ocre', 'ocre', 425, 215, 32, '#e0b05a', '#8a5a24'], ['Brasier', 'brasier', 560, 335, 30, '#ee7650', '#7c2418'], ['Givre', 'givre', 690, 190, 32, '#d2eefa', '#6795b0'], ['Colosse', 'colosse', 835, 300, 50, '#eab76c', '#8d5a2c']];
  const ROUTE = courbe([[70, 470], [150, 425], ...MONDES.map(m => [m[2], m[3]])]);
  const OU = i => ((i + 2) * 14) / (ROUTE.length - 1);   // à quelle part du trait se trouve la planète i
  const planete = (g, x, y, r, c1, c2, img) => {
    if (img) { const k = r * 1.12; g.drawImage(img, x - k, y - k, 2 * k, 2 * k); return; }
    const d = g.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r); d.addColorStop(0, c1); d.addColorStop(1, c2); g.fillStyle = d; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  };
  function espace(g, t, o) {
    ciel(g, t, '#05070d', '#0d1420');
    planete(g, 40, 640, 235, '#a9764a', '#2f1d13', o.art.garock);
    const u = 0.99 * doux(entre(t, 4.2, 9.4)) + 0.01, bout = lumiere(g, ROUTE, u, 5, o);
    MONDES.forEach(([nom, art, x, y, r, c1, c2], i) => {
      const te = u - OU(i) + 0.04, k = borne(te * 25); g.save(); g.globalAlpha = 0.35 + 0.65 * k;
      const R = r * (1 + 0.16 * Math.sin(Math.PI * borne(te * 9))), an = f => { g.strokeStyle = 'rgba(242,205,140,.75)'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y, R * 1.55, R * 0.3, -0.2, f ? 0 : Math.PI, f ? Math.PI : 2 * Math.PI); g.stroke(); };
      if (i === 4) an(0); planete(g, x, y, R, c1, c2, o.art[art]); if (i === 4) an(1);
      if (k > 0) { g.strokeStyle = o.craie('#ffe2a0'); g.lineWidth = 2.4; g.globalAlpha = k; g.beginPath(); g.arc(x, y, R + 9, -1.5, -1.5 + 6.28 * k); g.stroke(); }
      g.restore(); texte(g, nom, x, y + r + 34, 17, '#f1f4ef', 0.85 * k, o);
    });
    if (u < 1) pointe(g, bout, t);
    // les navettes filent dessus, de Colosse vers la base
    for (let i = 0; i < 4; i++) { const v = entre(t, 9.7 + i * 0.75, 11.6 + i * 0.75); if (v > 0 && v < 1) navette(g, doux(v)); }
    texte(g, 'Le trait sort de l\'ardoise… et relie les mondes.', W / 2, 64, 26, '#f1f4ef', passe(t, 4.6, 9), o);
    texte(g, 'La route de craie', W / 2, 62, 38, '#ffe2a0', passe(t, 9.2, 14), o);
    texte(g, 'Tes navettes vont 15 % plus vite, pour toujours.', W / 2, 98, 23, '#f1f4ef', passe(t, 9.8, 14), o);
  }
  // un point de la route, de Colosse (v = 0) à la base (v = 1), et sa direction
  function surRoute(v) {
    const n = (1 - v) * (ROUTE.length - 1), k = Math.min(ROUTE.length - 2, Math.floor(n)), A = ROUTE[k], B = ROUTE[k + 1];
    return [A[0] + (B[0] - A[0]) * (n - k), A[1] + (B[1] - A[1]) * (n - k), Math.atan2(A[1] - B[1], A[0] - B[0])];
  }
  function navette(g, v, a = 1, s = 1) {
      const [x, y, ang] = surRoute(v);
      g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(ang); g.scale(s, s);
      const tr = g.createLinearGradient(-70, 0, 0, 0); tr.addColorStop(0, 'rgba(255,214,130,0)'); tr.addColorStop(1, 'rgba(255,240,200,.8)'); g.fillStyle = tr; g.fillRect(-70, -3, 62, 6);
      g.fillStyle = '#e8efec'; g.beginPath(); g.moveTo(16, 0); g.lineTo(4, -8); g.lineTo(-10, -8); g.lineTo(-10, 8); g.lineTo(4, 8); g.closePath(); g.fill();
      g.fillStyle = '#ffb547'; g.fillRect(-10, -8, 5, 16); g.fillStyle = '#123039'; g.beginPath(); g.arc(4, 0, 3, 0, 7); g.fill(); g.restore();
  }

  // ----- 3. l'ami dessiné -----
  // le petit Muski à la craie, pieds en (0,0), haut de 34 ; le même dessin que dans la base (render.js, amiSVG) ; u = part dessinée
  const AMI = ['M-8 -26h16q6 0 6 6v10q0 6 -6 6h-16q-6 0 -6 -6v-10q0 -6 6 -6z', 'M-6 -21h12q4 0 4 4.500q0 4.500 -4 4.500h-12q-4 0 -4 -4.500q0 -4.500 4 -4.500z', 'M0 -26v-5', 'M-2 -33a2 2 0 1 1 4 0a2 2 0 1 1 -4 0', 'M-8 -4v4h5v-4M3 -4v4h5v-4'];
  function ami(g, x, y, s, u, o, yeux, col) {
    g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = g.lineJoin = 'round'; g.lineWidth = 1.5; g.strokeStyle = col || '#f4f7f2';
    AMI.forEach((d, i) => { const k = borne(u * AMI.length - i); if (k <= 0) return; g.setLineDash([90 * k, 200]); g.stroke(new Path2D(d)); });
    g.setLineDash([]); g.fillStyle = '#ffe2a0';
    if (yeux > 0) for (const e of [-4, 4]) { g.beginPath(); g.ellipse(e, -16.5, 1.6, 1.8 * yeux, 0, 0, 7); g.fill(); }
    g.restore();
  }
  const MONTEE = courbe([[250, 262], [300, 150], [450, 215], [640, 160], [990, 125]]);
  const SOL = 440;
  function decorBase(g, t, o) {
    ciel(g, t, '#08131a', '#1d3a38');
    g.fillStyle = '#122825'; g.beginPath(); g.moveTo(0, SOL); g.quadraticCurveTo(180, 330, 380, 400); g.quadraticCurveTo(640, 340, 960, 390); g.lineTo(960, SOL); g.fill();
    const s = g.createLinearGradient(0, SOL, 0, H); s.addColorStop(0, '#54432f'); s.addColorStop(1, '#241c14'); g.fillStyle = s; g.fillRect(0, SOL, W, H - SOL); g.fillStyle = '#7d664a'; g.fillRect(0, SOL, W, 3);
    lumiere(g, MONTEE, 1, 4, o, 0.7);
    // l'ardoise sur son chevalet
    g.strokeStyle = '#5a4a36'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(205, 380); g.lineTo(178, SOL + 4); g.moveTo(295, 380); g.lineTo(322, SOL + 4); g.stroke();
    g.fillStyle = '#5a4a36'; g.beginPath(); g.roundRect(150, 246, 200, 148, 5); g.fill(); g.fillStyle = '#1c2925'; g.fillRect(159, 255, 182, 130);
  }
  function base(g, t, o) {
    decorBase(g, t, o);
    const u = entre(t, 14.6, 16.6), saut = entre(t, 17.6, 18.5), pose = 250 + 190 * saut, haut = 376 + (SOL - 376) * saut - 150 * Math.sin(Math.PI * saut);
    // Muski attend, puis saute de joie
    const joie = t > 18.6 ? Math.abs(Math.sin((t - 18.6) * 5)) * 16 : 0;
    o.muski(650, SOL - 34 - joie, 34);
    if (saut > 0) { g.save(); g.globalAlpha = 0.25; ami(g, 250, 376, 3, 1, o, 0); g.restore(); }   // la trace qui reste sur l'ardoise
    const marche = 80 * doux(entre(t, 19, 20.6)), hop = saut >= 1 ? Math.abs(Math.sin((t - 18.5) * 7)) * 7 * (t < 20.6 ? 1 : 0.5) : 0;
    const cligne = t > 16.8 && t < 17 || t > 17.2 && t < 17.3 || t > 20.9 && t < 21 ? 0.1 : 1;
    ami(g, pose + marche, haut - hop, 3, u, o, u >= 1 ? cligne : 0);
    if (u > 0 && u < 1) { g.fillStyle = '#fff'; g.save(); g.translate(250 + 40 * Math.sin(t * 13), 320 + 36 * Math.cos(t * 17)); g.rotate(0.6); g.fillRect(-4, -14, 8, 28); g.restore(); }
    texte(g, '« Bip ? »', 535, 298, 22, '#f4f7f2', passe(t, 18.9, 20.4), o);
    texte(g, '« Biip ! Il me ressemble ! »', 700, 338, 22, '#ffe2a0', passe(t, 20, 22.6), o);
    texte(g, 'Sur l\'ardoise de la base, quelqu\'un se dessine…', W / 2, 60, 26, '#f1f4ef', passe(t, 14.5, 17.6), o);
    texte(g, 'Un ami de craie', W / 2, 60, 38, '#ffe2a0', passe(t, 18, 22.9), o);
    texte(g, 'Il se promène maintenant dans ta base.', W / 2, 96, 23, '#f1f4ef', passe(t, 18.5, 22.9), o);
  }

  // ----- 1. l'ardoise -----
  let suite = null;
  function ardoise(g, t, o) {
    g.fillStyle = '#1f2a26'; g.fillRect(0, 0, W, H);
    if (!suite) { const A = o.trait, z = A[A.length - 1]; suite = courbe([z, [z[0] + 40, z[1] - 40], [z[0] + 30, z[1] - 160], [z[0] - 40, z[1] - 260], [z[0] + 10, -60]]); }
    lumiere(g, o.trait, 1, 10, o); const u = doux(entre(t, 0.7, 3.4)), p = lumiere(g, suite, u, 10, o); pointe(g, p, t);
    texte(g, 'Le trait est entier. Mais il ne s\'arrête pas là…', W / 2, 90, 28, '#f1f4ef', passe(t, 0.2, 3.6), o);
  }

  function dessine(g, t, o) {
    g.save(); g.globalAlpha = 1; g.setLineDash([]);
    if (t < 3.8) ardoise(g, t, o); else if (t < 14.2) espace(g, t, o); else base(g, t, o);
    // fondus au noir entre les plans
    const n = Math.max(1 - entre(t, 0, 0.35), 1 - Math.min(1, Math.abs(t - 3.8) / 0.4), 1 - Math.min(1, Math.abs(t - 14.2) / 0.4), entre(t, DUREE - 0.6, DUREE));
    if (n > 0) { g.globalAlpha = n; g.fillStyle = '#05070b'; g.fillRect(0, 0, W, H); }
    g.restore();
  }
  // =====================================================================
  //  La cinématique des 300 étoiles : l'ami de craie se fait redessiner en couleurs, puis la route va encore plus vite
  // =====================================================================
  const DMAX = 17, COUL = ['#ffd24a', '#ff8a5b', '#ff7fae', '#5cc8f0', '#46e0a0', '#a8e05a', '#ff5d5d'];
  function flammes(g, x, y, s, t) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#ffb547'; const h = 9 + 3 * Math.sin(t * 40); for (const e of [-5.5, 5.5]) { g.beginPath(); g.moveTo(e - 2.5, 1); g.lineTo(e, h); g.lineTo(e + 2.5, 1); g.fill(); } g.restore(); }
  function redessine(g, t, o) {
    decorBase(g, t, o);
    const entree = entre(t, 1.5, 2.3), u = entre(t, 3, 6.4), sortie = entre(t, 7, 7.7), vol = entre(t, 7.7, 10);
    const joie = t > 6.6 ? Math.abs(Math.sin((t - 6.6) * 5)) * 16 : 0, mx = 650 - 270 * doux(entre(t, 1.9, 2.8)) + 270 * doux(entre(t, 6.4, 7.2));
    o.muski(mx, SOL - 34 - joie, 34);
    if (t < 2.3) ami(g, 520 - 270 * entree, SOL + (376 - SOL) * entree - 130 * Math.sin(Math.PI * entree), 3, 1, o, t > 0.9 && t < 1 ? 0.1 : 1);
    else if (sortie <= 0) {   // Muski repasse chaque trait, et change de craie à chaque fois
      const n = Math.min(COUL.length - 1, Math.floor(u * 4)), k = u >= 1 ? 1 : u * 4 % 1, avant = n ? COUL[n - 1] : '#f4f7f2';
      if (u > 0) { if (k < 1) { g.save(); g.globalAlpha = 0.5 * (1 - k); ami(g, 250, 376, 3, 1, o, 1, avant); g.restore(); } ami(g, 250, 376, 3, k, o, k >= 1 ? 1 : 0, COUL[Math.min(n, 3)]); } else ami(g, 250, 376, 3, 1, o, 1);
      if (u > 0 && u < 1) { const x = 250 + 40 * Math.sin(t * 13), y = 320 + 36 * Math.cos(t * 17); g.save(); g.strokeStyle = '#c3d2ca'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(mx - 24, SOL - 48); g.lineTo(x + 8, y + 12); g.stroke(); g.translate(x, y); g.rotate(-0.6); g.fillStyle = COUL[Math.min(n, 3)]; g.fillRect(-4, -14, 8, 28); g.restore(); }
    } else {
      const a = vol * Math.PI * 2, x = 250 + 180 * sortie + 230 * Math.sin(a * 0.9) + 60 * vol, y = 376 - 90 * sortie - 60 * Math.sin(a) - 40 * vol, c = COUL[(3 + Math.floor((t - 7) * 2.6)) % COUL.length];
      flammes(g, x, y, 3, t); ami(g, x, y, 3, 1, o, 1, c);
      for (let i = 0; i < 7; i++) { const w = entre(t, 7 + i * 0.06, 8 + i * 0.06); if (w > 0 && w < 1) { g.globalAlpha = 1 - w; g.fillStyle = COUL[i]; const b = i * 0.9; g.fillRect(250 + Math.cos(b) * 130 * w, 320 - Math.sin(b) * 110 * w + 60 * w * w, 7, 7); g.globalAlpha = 1; } }
    }
    texte(g, '300 étoiles !', W / 2, 60, 40, '#ffe2a0', passe(t, 0.3, 3), o);
    texte(g, 'Tous les traits, au plus juste. Ça mérite des couleurs.', W / 2, 98, 23, '#f1f4ef', passe(t, 0.8, 3), o);
    texte(g, '« Ne bouge plus, je te redessine. »', 510, 330, 22, '#ffe2a0', passe(t, 3, 6.4), o);
    texte(g, 'Ton ami de craie change de couleur, vole et glisse sur la route.', W / 2, 60, 25, '#f1f4ef', passe(t, 7, 10.3), o);
  }
  function plusVite(g, t, o) {
    ciel(g, t, '#05070d', '#0d1420'); planete(g, 40, 640, 235, '#a9764a', '#2f1d13', o.art.garock);
    lumiere(g, ROUTE, 1, 5 + Math.sin(t * 6), o);
    MONDES.forEach(([nom, art, x, y, r, c1, c2], i) => { const an = f => { g.strokeStyle = 'rgba(242,205,140,.75)'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y, r * 1.55, r * 0.3, -0.2, f ? 0 : Math.PI, f ? Math.PI : 2 * Math.PI); g.stroke(); }; if (i === 4) an(0); planete(g, x, y, r, c1, c2, o.art[art]); if (i === 4) an(1); });
    // l'ancienne allure en pâle, partie avant ; la nouvelle la double
    const v0 = entre(t, 10.9, 15.7), v1 = entre(t, 11.7, 14.6);
    if (v0 > 0 && v0 < 1) navette(g, v0, 0.4, 1.3);
    if (v1 > 0 && v1 < 1) { for (const e of [0.05, 0.03]) if (v1 > e) navette(g, v1 - e, 0.25, 1.9); navette(g, v1, 1, 1.9); }
    // l'ami glisse juste derrière
    const va = entre(t, 12.3, 15.2); if (va > 0 && va < 1) { const [x, y, a] = surRoute(va); let p = a + Math.PI; if (p > Math.PI) p -= 2 * Math.PI; g.save(); g.translate(x, y); g.rotate(p); ami(g, 0, -3, 1.7, 1, o, 1, COUL[Math.floor(t * 3) % COUL.length]); g.restore(); }
    texte(g, 'La route de craie accélère', W / 2, 62, 38, '#ffe2a0', passe(t, 10.8, 16.7), o);
    texte(g, 'Tes navettes vont maintenant 25 % plus vite, pour toujours.', W / 2, 98, 23, '#f1f4ef', passe(t, 11.4, 16.7), o);
  }
  function dessineMax(g, t, o) {
    g.save(); g.globalAlpha = 1; g.setLineDash([]);
    if (t < 10.5) redessine(g, t, o); else plusVite(g, t, o);
    const n = Math.max(1 - entre(t, 0, 0.35), 1 - Math.min(1, Math.abs(t - 10.5) / 0.35), entre(t, DMAX - 0.6, DMAX));
    if (n > 0) { g.globalAlpha = n; g.fillStyle = '#05070b'; g.fillRect(0, 0, W, H); }
    g.restore();
  }
  const te = i => { for (let t = 4.2; t < 9.4; t += 0.02) if (0.99 * doux(entre(t, 4.2, 9.4)) + 0.01 >= OU(i) - 0.02) return t; return 9.4; };
  window.TRAIT_FIN = { DUREE, dessine, SONS: [[0.7, 'file'], ...MONDES.map((_, i) => [te(i), 'monde' + i]), [9.7, 'navette'], [10.45, 'navette'], [11.2, 'navette'], [11.95, 'navette'], [14.6, 'ecrit'], [15.3, 'ecrit'], [16, 'ecrit'], [17.6, 'saute'], [18.9, 'bip'], [20, 'bips'], [21.2, 'gagne']],
    MAX: { DUREE: DMAX, dessine: dessineMax, SONS: [[0.3, 'gagne'], [1.5, 'saute'], [3, 'ecrit'], [3.85, 'ecrit'], [4.7, 'ecrit'], [5.55, 'ecrit'], [6.5, 'bips'], [7, 'saute'], [7.8, 'file'], [10.9, 'navette'], [11.7, 'file'], [12.6, 'navette'], [15, 'gagne']] } };
})();
