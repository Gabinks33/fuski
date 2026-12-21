/* Le trait de Muski · le jeu : l'ardoise, la carte en constellations, le tracé, le dessin à la craie,
   les effets, les sons et la sauvegarde. Les règles et la physique sont dans moteur.js (partagé avec test.html).

   Adresse :
     ?niveau=N   ouvre directement le niveau N (test : rien n'est sauvegardé)
     ?tout=1     tous les niveaux ouverts (test : rien n'est sauvegardé)
   Sinon, vraie partie : sauvegarde séparée de la base (localStorage « fuski-trait-v1 »). */
'use strict';
(function () {
  const { PH, Partie } = TraitMoteur;
  const $ = id => document.getElementById(id);
  const W = PH.W, H = PH.H;
  const POLICE = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';

  // Les dix mondes du concept ; seuls ceux qui ont des niveaux sont jouables.
  const MONDES = [
    ['Garock', 'Les pentes'], ['Opaline', 'La mer de verre'], ['Ocre', 'Les dunes d\'épaves'],
    ['Brasier', 'La chaleur'], ['Givre', 'La glace'], ['Colosse', 'Les astres'],
    ['La station de Zéro', 'Les machines'], ['L\'Arche', 'Les portails'], ['Le Signal', 'Le noir'], ['Le Brouillon', 'Tout mélangé']
  ];
  // Chaque monde est une constellation : un point par niveau (dans l'ordre), et les traits
  // en plus qui dessinent la figure une fois les 10 niveaux finis.
  const CONSTELLATIONS = [
    {
      // une fusée debout : flamme, flanc gauche et son aileron, hublot, nez, flanc droit et son aileron
      nom: 'La Fusée de l\'Aube', nomPos: { x: 760, y: 420 },
      pts: [[480, 492], [438, 398], [378, 446], [438, 300], [480, 248], [438, 172], [480, 80], [522, 172], [522, 398], [582, 446]],
      extra: [[0, 8], [1, 8], [3, 5]], cercles: [[4, 17]]
    },
    {
      // un œil : coin gauche, paupière du haut, coin droit, paupière du bas, puis la pupille et l'iris
      nom: 'L\'Œil d\'Opaline', nomPos: { x: 480, y: 470 },
      pts: [[300, 270], [380, 205], [480, 180], [580, 205], [660, 270], [580, 335], [480, 360], [380, 335], [430, 290], [480, 270]],
      extra: [[7, 0]], cercles: [[9, 36]]
    },
    {
      // une rose des vents : quatre pointes, puis l'aiguille au centre
      nom: 'La Boussole des Dunes', nomPos: { x: 760, y: 440 },
      pts: [[300, 270], [445, 235], [480, 80], [515, 235], [660, 270], [515, 305], [480, 460], [445, 305], [480, 270], [480, 175]],
      extra: [[7, 0]], cercles: [[8, 120]]
    },
    {
      // un volcan : flanc gauche, cratère, flanc droit, puis la lave qui monte du sol et jaillit
      nom: 'Le Volcan des Braises', nomPos: { x: 770, y: 200 },
      pts: [[300, 440], [370, 330], [430, 225], [480, 250], [530, 225], [590, 330], [660, 440], [480, 440], [480, 340], [480, 110]],
      extra: [[7, 0]], cercles: [[9, 34], [9, 58]]
    },
    {
      // un flocon : les six pointes, un triangle de cristal, puis le coeur
      nom: 'Le Flocon de Givre', nomPos: { x: 790, y: 440 },
      pts: [[480, 90], [636, 180], [636, 360], [480, 450], [324, 360], [324, 180], [402, 225], [558, 225], [480, 360], [480, 270]],
      extra: [[5, 0], [0, 9], [1, 7], [7, 9], [2, 9], [3, 8], [4, 9], [6, 9], [8, 6]], cercles: [[9, 30]]
    }
  ];
  const data = i => (window.TRAIT_MONDES || [])[i];
  const levelOf = n => { const m = data(Math.floor((n - 1) / 10)); return m && m.niveaux[(n - 1) % 10]; };
  const mondeOf = n => data(Math.floor((n - 1) / 10));

  // ----- Mode test et sauvegarde -----
  // en ligne, ?niveau et ?tout (tests) sont ignorés : seulement sur ton ordinateur
  const LOCAL = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname);
  const Q = new URLSearchParams(LOCAL ? location.search : '');
  const TEST = Q.has('niveau') || Q.has('tout');
  const KEY = 'fuski-trait-v1';
  let SAVE = { niv: {} };
  if (!TEST) { try { SAVE = JSON.parse(localStorage.getItem(KEY)) || SAVE; } catch (e) { /* sauvegarde illisible : on repart de zéro */ } }
  { // sauvegarde modifiée à la main : seuls les résultats lisibles des niveaux sont gardés
    const o = x => x && typeof x === 'object' && !Array.isArray(x), niv = o(SAVE) && o(SAVE.niv) ? SAVE.niv : {};
    if (!o(SAVE)) SAVE = {};
    SAVE.niv = {}; Object.keys(niv).forEach(n => { if (/^\d{1,3}$/.test(n) && o(niv[n])) SAVE.niv[n] = niv[n]; });
  }
  const ailleurs = () => { try { return parent !== window && parent.F && parent.F.autreOnglet && parent.F.autreOnglet(); } catch (e) { return false; } }; // partie reprise dans un autre onglet
  function persist() { if (!TEST && !ailleurs()) try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) { /* stockage plein ou refusé */ } }
  const rec = n => SAVE.niv[n] || {};
  const unlocked = n => Q.has('tout') || n === 1 || !!rec(n - 1).fini || (Q.has('niveau') && +Q.get('niveau') === n);
  const starsOf = n => { const r = rec(n); return (r.fini ? 1 : 0) + (r.eco ? 1 : 0) + (r.eclat ? 1 : 0); };

  // Hasard reproductible : le décor à la craie reste le même d'une partie à l'autre
  function rnd(seed) {
    return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  // =====================================================================
  //  Sons (générés en direct, comme le reste de Fuski)
  // =====================================================================
  let AC = null, NOISE = null;
  function ac() {
    if (!AC) {
      try {
        AC = new (window.AudioContext || window.webkitAudioContext)();
        NOISE = AC.createBuffer(1, AC.sampleRate * 0.3, AC.sampleRate);
        const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { AC = null; }
    }
    return AC;
  }
  function tone(f, dur, type = 'sine', f2 = null, vol = 0.05, delay = 0) {
    const a = ac(); if (!a) return;
    const t0 = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, freq, vol, delay = 0) {
    const a = ac(); if (!a || !NOISE) return;
    const t0 = a.currentTime + delay, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = NOISE; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.5;
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f).connect(g).connect(a.destination); s.start(t0); s.stop(t0 + dur);
  }
  const SND = {
    craie: () => noise(0.05, 2400 + Math.random() * 800, 0.025),
    ecrit: () => { for (let i = 0; i < 7; i++) noise(0.06, 2000 + Math.random() * 1500, 0.02, i * 0.09); },
    lacher: () => { tone(520, 0.08, 'square', 300, 0.03); noise(0.12, 900, 0.03); },
    choc: v => tone(Math.max(90, 260 - v / 8), 0.07, 'triangle', 70, Math.min(0.09, 0.02 + v / 12000)),
    eclat: () => { tone(1320, 0.12, 'sine', null, 0.05); tone(1760, 0.18, 'sine', null, 0.05, 0.08); tone(2640, 0.25, 'sine', null, 0.035, 0.16); },
    balise: () => { tone(660, 0.12, 'triangle', null, 0.05); tone(990, 0.2, 'triangle', null, 0.05, 0.1); },
    ouverte: () => [784, 988, 1175].forEach((f, i) => tone(f, 0.25, 'triangle', null, 0.045, i * 0.07)),
    fermee: () => { tone(200, 0.15, 'square', null, 0.025); tone(150, 0.2, 'square', null, 0.025, 0.12); },
    gagne: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', null, 0.05, i * 0.09)),
    etoile: i => { tone(880 * (1 + i * 0.26), 0.18, 'sine', null, 0.06); tone(1760 * (1 + i * 0.26), 0.12, 'sine', null, 0.025, 0.04); },
    perdu: () => tone(330, 0.5, 'sine', 110, 0.05),
    clang: v => { const k = Math.min(1, v / 500); tone(310, 0.35, 'triangle', 290, 0.03 + 0.04 * k); tone(847, 0.22, 'sine', 820, 0.02 + 0.02 * k); noise(0.08, 1200, 0.03 * k); },
    cale: () => { tone(140, 0.3, 'triangle', 70, 0.08); noise(0.25, 500, 0.05); },
    craque: () => { for (let i = 0; i < 4; i++) noise(0.05, 700 + Math.random() * 500, 0.05, i * 0.05); },
    effondre: () => { noise(0.3, 420, 0.09); noise(0.28, 900, 0.04, 0.06); },
    vent: () => { noise(0.3, 520, 0.03); noise(0.3, 700, 0.035, 0.14); noise(0.3, 560, 0.025, 0.3); },
    brule: () => { noise(0.3, 3200, 0.05); noise(0.28, 1500, 0.05, 0.08); tone(220, 0.4, 'sawtooth', 60, 0.03); },
    chauffe: () => { noise(0.25, 2600, 0.03); tone(700, 0.2, 'sine', 900, 0.02); },
    fondu: () => { noise(0.3, 1100, 0.04); tone(420, 0.35, 'sine', 120, 0.04); },
    geyser: () => { noise(0.3, 900, 0.05); noise(0.3, 1500, 0.045, 0.12); noise(0.3, 1100, 0.035, 0.28); tone(90, 0.4, 'sine', 180, 0.05); },
    neige: () => { noise(0.16, 1400, 0.08); noise(0.12, 500, 0.07); },
    decroche: () => { tone(1900, 0.08, 'triangle', 900, 0.05); noise(0.12, 4200, 0.05); },
    brise: () => { noise(0.18, 5200, 0.06); [2400, 3100, 1850].forEach((f, i) => tone(f, 0.16, 'sine', f * 0.8, 0.03, i * 0.04)); },
    plouf: () => { noise(0.3, 700, 0.09); noise(0.3, 1600, 0.04, 0.07); tone(320, 0.22, 'sine', 90, 0.05); },
    cendre: () => { tone(150, 0.2, 'triangle', 60, 0.08); noise(0.15, 600, 0.06); },
    refus: () => tone(160, 0.08, 'square', null, 0.025)
  };

  // =====================================================================
  //  La craie : grain, traits tremblés, hachures
  // =====================================================================
  const cv = $('c'), ctx = cv.getContext('2d');
  /* Beau style (le même choix que le bouton « 2D » du jeu) : ardoise plus fine, décors peints derrière la craie,
     vraie roche, Muski en métal. Les positions et la physique ne changent pas. En 2D : tout est comme avant. */
  const BEAU = (() => { try { if (parent !== window && parent.F && 'beau' in parent.F) return !!parent.F.beau; } catch (e) { /* page seule */ } try { return localStorage.getItem('fuski-style') !== '2d'; } catch (e) { return true; } })() && Q.get('style') !== '2d';
  const K = BEAU ? 1.5 : 1; // finesse de l'image
  const ART = {};
  if (BEAU) {
    document.documentElement.classList.add('beau');
    cv.width = W * K; cv.height = H * K; ctx.scale(K, K);
    Promise.all(['r-garock-loin', 'r-opaline-loin', 'r-ocre-loin', 'r-brasier-loin', 'r-givre-loin', 'colosse', 'garock', 'opaline', 'roc'].map(n => { const i = new Image(); i.src = '../../art/' + n + '.webp'; return i.decode().then(() => { ART[n] = i; }).catch(() => {}); }))
      .then(() => { for (const k in FONDS_CARTE) delete FONDS_CARTE[k]; if (jeu) jeu.fond = fondNiveau(jeu.n, jeu.L, mondeOf(jeu.n)); });
  }
  const feuille = () => { const c = document.createElement('canvas'); c.width = W * K; c.height = H * K; const g = c.getContext('2d'); if (K !== 1) g.scale(K, K); return [c, g]; };
  function decorPeint(g, i, fort) { // le monde, comme un vieux dessin au pastel sur l'ardoise : pâle, pour laisser lire la craie
    if (!BEAU) return;
    const astre = (n, x, y, r, a) => { if (!ART[n]) return; g.globalAlpha = a; g.drawImage(ART[n], x - r * 1.12, y - r * 1.12, r * 2.24, r * 2.24); };
    g.save();
    if (i === 1) astre('garock', W * 0.8, H * 0.24, 92, fort * 1.2); else if (i === 2) { astre('colosse', W * 0.2, H * 0.2, 70, fort * 1.2); astre('garock', W * 0.86, H * 0.14, 20, fort * 1.2); } else { astre('colosse', W * 0.84, H * 0.2, 62, fort * 1.2); astre('opaline', W * 0.16, H * 0.15, 17, fort * 1.2); }
    const r = ART[['r-garock-loin', 'r-opaline-loin', 'r-ocre-loin', 'r-brasier-loin', 'r-givre-loin'][i] || 'r-garock-loin']; if (r) { g.globalAlpha = fort; g.drawImage(r, 0, 0, 1350, 300, -60, H * 0.5, 1215, 270); }
    g.restore();
    const v = g.createRadialGradient(W / 2, H * 0.46, H * 0.4, W / 2, H / 2, W * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(4,8,8,.5)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  }
  const ROCS = {};
  function remplitRoche(g, p, col) { // la roche du jeu, teintée à la couleur de la craie du monde
    if (!ART.roc) return;
    if (!ROCS[col]) { const c = document.createElement('canvas'); c.width = c.height = 512; const q = c.getContext('2d'); q.drawImage(ART.roc, 0, 0); q.globalCompositeOperation = 'multiply'; q.fillStyle = col; q.fillRect(0, 0, 512, 512); ROCS[col] = c; }
    const ys = p.map(q => q[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), m = g.createPattern(ROCS[col], 'repeat'); m.setTransform(new DOMMatrix([0.4, 0, 0, 0.4, 0, 0]));
    g.save(); chemin(g, p); g.globalAlpha = 0.9; g.fillStyle = m; g.fill(); g.globalAlpha = 1;
    const o = g.createLinearGradient(0, y0, 0, Math.max(y1, y0 + 60)); o.addColorStop(0, 'rgba(255,240,215,.12)'); o.addColorStop(0.25, 'rgba(0,0,0,.12)'); o.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = o; g.fill();
    g.clip(); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 12; chemin(g, p); g.stroke(); g.restore();
  }
  function bouleMetal(x, y, r) { // le corps de Muski : métal clair, lumière en haut à gauche, qui ne tourne pas
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#d5dfe2'); g.addColorStop(0.8, '#93a3a8'); g.addColorStop(1, '#4c5b61');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const PAT = {};
  function craie(col) {             // motif de craie : la couleur, avec des trous et un grain
    if (PAT[col]) return PAT[col];
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 64, 64);
    const id = g.getImageData(0, 0, 64, 64), d = id.data;
    for (let i = 3; i < d.length; i += 4) { const a = Math.random(); d[i] = a < 0.2 ? 0 : Math.round(120 + 135 * a); }
    g.putImageData(id, 0, 0);
    return (PAT[col] = ctx.createPattern(c, 'repeat'));
  }
  function subdivise(pts, ferme, pas = 26) {
    const out = [], n = pts.length;
    for (let i = 0; i < (ferme ? n : n - 1); i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % n], k = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / pas));
      for (let j = 0; j < k; j++) out.push([ax + (bx - ax) * j / k, ay + (by - ay) * j / k]);
    }
    if (!ferme) out.push(pts[n - 1]);
    return out;
  }
  function trembler(g, pts, ferme, col, w, R, passes = 2, jit = 1.3) {
    g.strokeStyle = craie(col); g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
    const sp = subdivise(pts, ferme);
    for (let p = 0; p < passes; p++) {
      g.beginPath();
      sp.forEach(([x, y], i) => { const jx = x + (R() - 0.5) * jit * 2, jy = y + (R() - 0.5) * jit * 2; i ? g.lineTo(jx, jy) : g.moveTo(jx, jy); });
      if (ferme) g.closePath();
      g.stroke();
    }
  }
  const chemin = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  function hachures(g, poly, col, R, ecart = 8, alpha = 0.55, w = 2.2, sens = 1) {
    const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), h = y1 - y0;
    g.save(); chemin(g, poly); g.clip();
    g.globalAlpha = alpha; g.strokeStyle = craie(col); g.lineWidth = w; g.lineCap = 'round';
    for (let x = x0 - h; x < x1 + h; x += ecart + R() * 3) {
      g.beginPath();
      if (sens > 0) { g.moveTo(x + (R() - 0.5) * 3, y1 + 2); g.lineTo(x + h + (R() - 0.5) * 3, y0 - 2); }
      else { g.moveTo(x + (R() - 0.5) * 3, y0 - 2); g.lineTo(x + h + (R() - 0.5) * 3, y1 + 2); }
      g.stroke();
    }
    g.restore();
  }
  function etoilePath(g, x, y, R, r = R * 0.46) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    g.closePath();
  }

  // Le fond de l'ardoise : traces mal effacées, coups d'éponge, poussière, une teinte par monde
  function ardoise(g, R, teinte) {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2b3632'); gr.addColorStop(1, '#202a27');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.save(); g.filter = 'blur(12px)';
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(255,255,255,${0.012 + R() * 0.03})`;
      g.beginPath(); g.ellipse(R() * W, R() * H, 40 + R() * 150, 12 + R() * 40, R() * 3, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    g.save(); g.filter = 'blur(3px)'; g.strokeStyle = 'rgba(255,255,255,0.03)'; g.lineWidth = 22; g.lineCap = 'round';
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(R() * W, R() * H, 80 + R() * 160, R() * 6, R() * 6 + 1.2 + R()); g.stroke(); }
    g.restore();
    if (teinte) { const t = g.createLinearGradient(0, H * 0.35, 0, H); t.addColorStop(0, 'rgba(0,0,0,0)'); t.addColorStop(1, teinte); g.fillStyle = t; g.fillRect(0, 0, W, H); }
    for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.06})`; g.fillRect(R() * W, R() * H, 1, 1); }
  }

  // Le décor fixe d'un niveau, dessiné une fois à la craie
  function fondNiveau(n, L, M) {
    const [c, g] = feuille(), R = rnd(n * 7919);
    const [cTrait, cHach] = M.craie || ['#f3b58a', '#d98a5c'];
    ardoise(g, R, M.teinte || 'rgba(200,119,74,0.12)');
    decorPeint(g, Math.floor((n - 1) / 10), 0.2);
    // petites étoiles à la craie dans le haut
    for (let i = 0; i < 26; i++) {
      const x = R() * W, y = R() * H * 0.55, s = 1 + R() * 2.2;
      g.strokeStyle = craie('#ffffff'); g.globalAlpha = 0.18 + R() * 0.25; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + s, y); g.moveTo(x, y - s); g.lineTo(x, y + s); g.stroke();
    }
    g.globalAlpha = 1;
    // le vide : une ligne pointillée en bas
    g.save(); g.setLineDash([6, 10]); trembler(g, [[0, H - 6], [W, H - 6]], false, '#ffffff', 2, R, 1, 0.8); g.restore();
    // rouille : la craie n'y tient pas, mais Muski la traverse. Même look dans tous les mondes
    // (retours du test 2) : craie violette, hachures croisées fines et contour pointillé,
    // pour ne jamais la confondre avec la roche, qui bloque Muski.
    for (const p of L.rouille || []) {
      g.fillStyle = 'rgba(150,110,230,0.09)'; chemin(g, p); g.fill();
      hachures(g, p, '#a98bf0', R, 14, 0.32, 1.4, 1); hachures(g, p, '#a98bf0', R, 14, 0.32, 1.4, -1);
      g.save(); g.setLineDash([9, 7]); trembler(g, p, true, '#c4aefa', 2.2, R, 1); g.restore();
    }
    // décor
    for (const p of L.terrain) {
      g.fillStyle = 'rgba(0,0,0,0.18)'; chemin(g, p); g.fill();
      if (BEAU) remplitRoche(g, p, cHach);
      hachures(g, p, cHach, R, 8, BEAU && ART.roc ? 0.16 : 0.5);
      trembler(g, p, true, cTrait, 3, R, 2);
    }
    // cristal (Opaline) : rebondit. Blanc bleuté, facettes, jamais violet (réservé à la rouille)
    for (const p of L.cristal || []) {
      g.fillStyle = 'rgba(190,230,255,0.10)'; chemin(g, p); g.fill();
      if (p.length >= 8) {
        // bande (aller puis retour) : facettes en zigzag d'un bord à l'autre
        const n = p.length;
        for (let i = 0; i < n / 2 - 1; i += 2) { trembler(g, [p[i], p[n - 2 - i]], false, '#bfe6ff', 1.2, R, 1, 0.6); trembler(g, [p[n - 2 - i], p[i + 2] || p[i]], false, '#bfe6ff', 1.2, R, 1, 0.6); }
      } else {
        const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length;
        for (const q of p) trembler(g, [[cx, cy], q], false, '#bfe6ff', 1.2, R, 1, 0.6);   // facettes
      }
      trembler(g, p, true, '#e9f7ff', 3, R, 2);
    }
    // glace (Givre) : Muski y glisse. Bleu glacier, un liseré de neige et des reflets en biais
    for (const p of L.glace || []) {
      const ys = p.map(q => q[1]), xs = p.map(q => q[0]), y0 = Math.min(...ys), y1 = Math.max(...ys), x0 = Math.min(...xs), x1 = Math.max(...xs), q = g.createLinearGradient(0, y0, 0, y1);
      q.addColorStop(0, 'rgba(150,222,255,.78)'); q.addColorStop(1, 'rgba(38,98,158,.62)');
      g.save(); g.fillStyle = q; chemin(g, p); g.fill(); g.clip(); g.lineCap = 'round';
      for (let x = x0 - 60; x < x1 + 60; x += 58) {
        const y = y0 + 14 + R() * Math.max(10, y1 - y0 - 40), l = 14 + R() * 22;
        g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + l); g.lineTo(x + l * 0.7, y); g.stroke();
        g.lineWidth = 1.4; g.beginPath(); g.moveTo(x + 10, y + l); g.lineTo(x + 10 + l * 0.45, y + l * 0.35); g.stroke();
      }
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 11; g.lineJoin = 'round'; chemin(g, p); g.stroke();
      g.restore();
      trembler(g, p, true, '#dcf5ff', 3, R, 2);
    }
    // sable mou (Ocre) : freine Muski. Jaune pâle, en pointillé de grains, sans hachures : ce n'est pas de la roche
    for (const p of L.sable || []) {
      g.fillStyle = 'rgba(247,221,150,0.30)'; chemin(g, p); g.fill();
      grains(g, p, R, 0.055);
      trembler(g, p, true, '#ffe9ae', 2, R, 1, 2);
    }
    // plaque de soufre (Brasier) : accélère Muski. Jaune citron vif, avec des chevrons (rien à voir avec le sable pâle d'Ocre)
    for (const p of L.soufre || []) {
      g.fillStyle = 'rgba(232,240,60,0.55)'; chemin(g, p); g.fill();
      trembler(g, p, true, '#f4ff6a', 3, R, 2);
      const m = p.length / 2, haut = p.slice(0, m), bas = p.slice(m).reverse();     // aller par le haut, retour par le bas
      const sp = subdivise(haut, false, 26);
      for (let k = 1; k < sp.length - 1; k++) {
        const [x, y] = sp[k], a = Math.atan2(sp[k + 1][1] - sp[k - 1][1], sp[k + 1][0] - sp[k - 1][0]), e = (bas[0][1] - haut[0][1]) / 2;
        g.save(); g.translate(x, y + e); g.rotate(a); g.strokeStyle = '#4a4a08'; g.lineWidth = 2.4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-3, -4); g.lineTo(3, 0); g.lineTo(-3, 4); g.stroke(); g.restore();
      }
    }
    return c;
  }

  function grains(g, p, R, dens) {
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
    g.save(); chemin(g, p); g.clip();
    for (let i = 0; i < w * h * dens; i++) { g.fillStyle = `rgba(255,238,190,${0.25 + R() * 0.6})`; const t = 1 + R() * 1.6; g.fillRect(x0 + R() * w, y0 + R() * h, t, t); }
    g.restore();
  }

  // Le fond de la carte d'un monde : l'ardoise et un ciel d'étoiles à la craie
  const FONDS_CARTE = {};
  function fondCarte(i) {
    if (FONDS_CARTE[i]) return FONDS_CARTE[i];
    const [c, g] = feuille(), R = rnd(1000 + i * 31);
    ardoise(g, R, null);
    decorPeint(g, i, 0.26);
    g.save(); g.filter = 'blur(18px)'; g.fillStyle = 'rgba(255,255,255,0.035)';
    g.beginPath(); g.ellipse(W * 0.5, H * 0.45, W * 0.6, 60, -0.35, 0, Math.PI * 2); g.fill(); g.restore();   // voie lactée
    for (let k = 0; k < 140; k++) {
      const x = R() * W, y = R() * H, s = R();
      g.fillStyle = `rgba(255,255,255,${0.1 + s * 0.35})`;
      g.beginPath(); g.arc(x, y, 0.6 + s * 1.2, 0, Math.PI * 2); g.fill();
    }
    return (FONDS_CARTE[i] = c);
  }

  // =====================================================================
  //  Les écrans
  // =====================================================================
  let jeu = null;                    // le niveau en cours, ou null sur la carte
  const carte = { monde: 0, survol: null };
  const particules = [];

  function mode(m) { $('cadre').className = m === 'carte' ? 'modeCarte' : 'modeNiveau'; }

  function showCarte(monde) {
    if (monde != null) carte.monde = monde;
    jeu = null; carte.survol = null;
    particules.length = 0;
    mode('carte');
    $('bilan').classList.add('cache');
    $('banniere').classList.remove('anim');
    let tot = 0, ecl = 0;
    for (let n = 1; n <= 100; n++) { tot += starsOf(n); if (rec(n).eclat) ecl++; }
    $('totalEtoiles').textContent = tot; $('totalEclats').textContent = ecl;
    const [nom, sous] = MONDES[carte.monde];
    $('surtitre').textContent = 'MINI-JEU · LE TRAIT DE MUSKI · CARTE DU MONDE ' + (carte.monde + 1);
    $('titre').textContent = nom + ' — ' + sous;
    const pts = $('points'); pts.innerHTML = '';
    MONDES.forEach(([nm], i) => {
      const b = document.createElement('button');
      b.title = (i + 1) + ' · ' + nm + (data(i) ? '' : ' (bientôt)');
      if (i === carte.monde) b.classList.add('actif');
      if (!data(i)) b.classList.add('vide');
      b.onclick = () => showCarte(i);
      pts.appendChild(b);
    });
    $('bPrec').disabled = carte.monde === 0;
    $('bSuiv').disabled = carte.monde === MONDES.length - 1;
    const m = data(carte.monde), C = CONSTELLATIONS[carte.monde];
    let note = '';
    if (m && C) {
      const finis = m.niveaux.filter((_, i) => rec(carte.monde * 10 + i + 1).fini).length;
      note = finis === 10 ? 'Constellation révélée : ' + C.nom : 'Constellation à révéler : ' + finis + ' / 10 niveaux finis';
    } else note = 'Ce monde arrive bientôt.';
    $('noteCarte').textContent = note + (TEST ? ' · mode test, rien n\'est sauvegardé' : '');
  }

  function startLevel(n, sansBanniere) {
    const L = levelOf(n); if (!L) return;
    carte.monde = Math.floor((n - 1) / 10);
    const M = mondeOf(n);
    jeu = {
      n, L, M, P: new Partie(L), cur: null, bloque: false, recAff: null,
      fond: fondNiveau(n, L, M), trail: [], shake: 0, squash: 0, chocT: 0, burst: null, acc: 0, lastChalk: 0, vents: creeVents(L)
    };
    particules.length = 0;
    mode('niveau');
    $('bilan').classList.add('cache');
    $('surtitre').textContent = 'NIVEAU ' + n + (n % 10 === 0 ? ' · ÉPREUVE' : '') + ' · ' + M.nom.toUpperCase();
    $('titre').textContent = L.nom;
    hudKey = '';
    if (!sansBanniere) banniere(n, L.nom);
    refresh();
    msg(L.indice);   // après refresh : les boutons d'encre changent la place qui reste
  }

  function banniere(n, nom) {
    const b = $('banniere');
    b.querySelector('.n').textContent = 'Niveau ' + n + (n % 10 === 0 ? ' · Épreuve' : '');
    b.querySelector('.nom').textContent = nom;
    b.classList.remove('anim'); void b.offsetWidth; b.classList.add('anim');
    SND.ecrit();
  }

  function msg(t) {   // dans une petite fenêtre, une longue consigne se resserre au lieu d'être coupée
    const m = $('msg'); m.textContent = t; m.style.fontSize = '';
    for (let f = 12; f >= 9 && m.scrollHeight > m.clientHeight + 1; f -= 0.5) m.style.fontSize = f + 'px';
  }
  const starHtml = (a, b, c) => [a, b, c].map(v => `<span class="${v ? 'on' : 'off'}">★</span>`).join('');
  function refresh() {
    if (!jeu) return;
    const P = jeu.P, r = jeu.recAff || rec(jeu.n);
    $('bGo').disabled = P.phase !== 'draw';
    // « Remonter Muski » est là pendant toute la course (s'il tourne en boucle, on le remonte sans perdre ses traits) ;
    // il clignote quand Muski est bloqué. Après une chute, il revient tout seul.
    $('bRetry').classList.toggle('cache', P.phase !== 'run');
    $('bRetry').classList.toggle('relance', P.phase === 'run' && jeu.bloque);
    $('bUndo').disabled = !(P.phase === 'draw' && P.strokes.length);
    $('etoilesNiveau').innerHTML = starHtml(r.fini, r.eco, r.eclat);
    majEncres();
  }

  function release() { if (jeu && jeu.P.release()) refresh(); }
  // Choix de l'encre du prochain trait (niveaux à plusieurs encres)
  function choisirEncre(e) {
    if (!jeu || !jeu.P.encres.includes(e)) return;
    jeu.P.encre = e; SND.craie(); majEncres();
  }
  function majEncres() {
    const P = jeu.P, plusieurs = P.encres.length > 1;
    $('encres').classList.toggle('cache', !plusieurs);
    if (!plusieurs) return;
    for (const b of document.querySelectorAll('#encres button')) { b.classList.toggle('actif', b.dataset.e === P.encre); b.classList.toggle('cache', !P.encres.includes(b.dataset.e)); }
    const r = P.ressortsRestants();
    $('nbRessort').textContent = r === Infinity ? '×1,5' : '×1,5 · ' + Math.max(0, r) + ' restant' + (r > 1 ? 's' : '');
  }
  function retry() { if (jeu && jeu.P.phase === 'run' && jeu.P.retry()) refresh(); }
  function undo() { if (jeu && jeu.P.undo()) { msg('Trait gommé, encre rendue.'); refresh(); } }
  function resetLevel() { if (jeu) startLevel(jeu.n, true); }

  // Événements de la partie → messages, sons, effets, bilan
  function handleEvents() {
    const P = jeu.P, L = jeu.L, nb = (L.balises || []).length;
    for (const e of P.events) {
      switch (e.type) {
        case 'lacher': jeu.bloque = false; jeu.cause = null; jeu.trail.length = 0; SND.lacher(); msg(L.inkAvant === 0 ? 'Muski tombe… dessine vite !' : 'Muski tombe… Tu peux encore dessiner pour le rattraper.'); break;
        case 'retour': jeu.bloque = false; jeu.trail.length = 0; msg((jeu.cause || 'Muski est de retour dans la trappe.') + ' Tes traits sont gardés : corrige-les, puis lâche-le.'); break;
        case 'choc': {
          const v = e.data, m = P.muski;
          SND.choc(v);
          if (v > 650) jeu.chocT = 0.7;
          if (v > 300) { jeu.shake = Math.max(jeu.shake, Math.min(9, (v - 300) / 70)); jeu.squash = Math.max(jeu.squash, Math.min(0.3, v / 2600)); }
          poussiere(m.x, m.y + m.r * 0.8, Math.min(14, Math.round(v / 90)), '#ffffff', 60);
          break;
        }
        case 'eclat': SND.eclat(); poussiere(L.eclat.x, L.eclat.y, 16, '#bff3ff', 120); msg('Éclat du Signal attrapé ! Il ne compte que si Muski atteint la balise pendant ce lâcher.'); break;
        case 'balise': {
          const b = L.balises[e.data], on = P.allumees.filter(Boolean).length;
          poussiere(b.x, b.y, 14, '#ffe08a', 110);
          if (on === nb) { SND.ouverte(); msg('Toutes les balises sont allumées : la balise de l\'Aube s\'ouvre !'); }
          else { SND.balise(); msg('Balise allumée (' + on + ' / ' + nb + ').'); }
          break;
        }
        case 'fermee': SND.fermee(); msg('La balise de l\'Aube est éteinte : allume d\'abord toutes les petites balises, pendant le même lâcher.'); break;
        case 'perdu': {
          SND.perdu(); msg(jeu.cause || 'Muski est tombé… il revient.');
          const j = jeu;   // relance automatique, les traits restent
          setTimeout(() => { if (jeu === j && j.P.phase === 'lost') { j.P.retry(); handleEvents(); refresh(); } }, 900);
          break;
        }
        case 'bloque': jeu.bloque = true; msg('Muski est bloqué. Dessine pour le débloquer, ou « Remonter » (M) pour le remettre dans la trappe et corriger tes traits.'); break;
        case 'plusEncre':
          SND.refus();
          msg(P.phase === 'draw' && L.inkAvant === 0 ? 'Ici, la craie ne marche qu\'une fois Muski lâché (Espace).' : 'Plus de craie ! Gomme un trait (avant le lâcher) ou recommence.');
          break;
        case 'plusRessort': SND.refus(); msg('Plus de trait ressort permis sur ce niveau : utilise la craie blanche (touche 1).'); break;
        case 'clang': if (L.glace) SND.neige(); else SND.clang(e.data); jeu.shake = Math.max(jeu.shake, Math.min(5, e.data / 120)); poussiere(P.muski.x + 14, P.muski.y, 8, L.glace ? '#ffffff' : '#ffd9a0', 90); break;
        case 'cale': SND.cale(); jeu.shake = Math.max(jeu.shake, 5); poussiere((e.data.x0 + e.data.x1) / 2, e.data.y, 24, L.glace ? '#ffffff' : '#ffe3a8', 130); msg((L.glace ? 'La boule de neige' : 'La cuve') + ' bouche le trou : Muski peut passer !'); break;
        case 'craque': { SND.craque(); const q = centre(L.effondre[e.data]); poussiere(q[0], q[1], 10, L.fine ? '#e6f8ff' : '#ffe3a8', 60); break; }
        case 'effondre': { SND.effondre(); const q = L.effondre[e.data], a = q[0], b = q[1]; for (let k = 0; k <= 10; k++) poussiere(a[0] + (b[0] - a[0]) * k / 10, a[1] + 8, 5, L.fine ? '#e6f8ff' : '#ffe3a8', 90); break; }
        case 'rayon': jeu.cause = 'Le rayon de l\'Œil a renvoyé Muski : passe quand il est éteint.'; break;
        case 'brule': SND.brule(); jeu.cause = 'Muski a touché la lave !'; poussiere(P.muski.x, P.muski.y + 8, 30, '#ff8a3d', 170); poussiere(P.muski.x, P.muski.y, 14, '#ffd166', 120); break;
        case 'cendre': SND.cendre(); jeu.cause = 'Une pierre brûlante a frappé Muski : un trait au-dessus de lui les arrête.'; jeu.shake = Math.max(jeu.shake, 6); poussiere(e.data.x, e.data.y, 18, '#c9b8b0', 130); break;
        case 'decroche': { SND.decroche(); const c = L.stalactites[e.data]; poussiere(c.x, c.y - c.l, 8, '#e6f8ff', 60); break; }
        case 'stalactite': SND.brise(); jeu.cause = 'Une stalactite est tombée sur Muski : passe plus vite dessous.'; jeu.shake = Math.max(jeu.shake, 6); poussiere(e.data.x, e.data.y, 22, '#e6f8ff', 150); break;
        case 'brise': SND.brise(); poussiere(e.data.x, e.data.y, 18, '#e6f8ff', 130); break;
        case 'chauffe': SND.chauffe(); msg('La craie de la zone chaude se met à fondre !'); break;
        case 'fondu': {
          SND.fondu();
          for (const s of P.strokes) if (s.encre !== 'refractaire') s.pts.forEach((q, i) => { if (i % 4 === 0 && P.zoneChaude(q.x, q.y) === e.data) poussiere(q.x, q.y, 2, '#ff9a55', 40); });
          break;
        }
        case 'gagne': win(e.data); break;
      }
    }
    if (P.events.length) { P.events.length = 0; refresh(); }
  }

  function win(res) {
    SND.gagne();
    const n = jeu.n, old = rec(n), L = jeu.L;
    jeu.burst = { x: L.goal.x, y: L.goal.y, t: 0 };
    poussiere(L.goal.x, L.goal.y, 50, '#ffe08a', 260); poussiere(L.goal.x, L.goal.y, 30, '#bff3ff', 200);
    const neu = { fini: true, eco: !!(old.eco || res.eco), eclat: !!(old.eclat || res.eclat), unique: !!(old.unique || res.unique) };
    neu.best = old.best != null ? Math.min(old.best, res.used) : res.used;
    SAVE.niv[n] = neu; persist();
    jeu.recAff = old;                // les étoiles du haut se mettent à jour quand celles du bilan y arrivent
    const items = [
      { on: true, nouveau: !old.fini, txt: 'Arriver à la balise' },
      { on: res.eco || !!old.eco, nouveau: res.eco && !old.eco, txt: `Économiser la craie : ${res.used} utilisée, seuil ${L.seuil}` },
      { on: res.eclat || !!old.eclat, nouveau: res.eclat && !old.eclat, txt: res.eclat ? 'L\'Éclat du Signal, trouvé' : 'L\'Éclat du Signal' + (old.eclat ? ' (déjà trouvé)' : ', pas trouvé cette fois') }
    ];
    $('bilanListe').innerHTML = items.map(it => `<li class="${it.on ? 'on' : 'off'}"><span class="gros">★</span>${it.txt}${it.nouveau ? '<span class="nouveau">nouveau</span>' : ''}</li>`).join('');
    $('bilanTitre').textContent = 'NIVEAU ' + n + ' · ' + L.nom.toUpperCase() + ' · BILAN';
    $('bilanBadge').classList.toggle('cache', !res.unique);
    $('bSuivant').classList.toggle('cache', !levelOf(n + 1));
    msg('Record de craie sur ce niveau : ' + neu.best + '.');
    const j = jeu;
    setTimeout(() => {
      if (jeu !== j || j.P.phase !== 'won') return;
      $('bilan').classList.remove('cache');
      const lis = [...$('bilanListe').children];
      lis.forEach((li, i) => setTimeout(() => {
        if (jeu !== j) return;
        li.classList.add('montre');
        if (items[i].on) SND.etoile(i);
        if (items[i].nouveau) setTimeout(() => voler(li.querySelector('.gros')), 260);
      }, 200 + i * 420));
      setTimeout(() => {
        if (jeu !== j) return;
        j.recAff = null; refresh();
        const e = $('etoilesNiveau'); e.classList.remove('pulse'); void e.offsetWidth; e.classList.add('pulse');
      }, 200 + 3 * 420 + 750);
    }, 900);
  }

  // Une étoile du bilan s'envole vers le compteur du cadre
  function voler(el) {
    const a = el.getBoundingClientRect(), b = $('etoilesNiveau').getBoundingClientRect();
    const s = document.createElement('span');
    s.className = 'etoileVolante'; s.textContent = '★';
    s.style.left = a.left + 'px'; s.style.top = a.top + 'px';
    document.body.appendChild(s);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      s.style.transform = `translate(${b.left + b.width / 2 - a.left - 14}px, ${b.top - a.top}px) scale(.55)`;
      s.style.opacity = '0.3';
    }));
    setTimeout(() => s.remove(), 800);
  }

  // ----- Particules : poussière de craie, éclats de lumière -----
  function poussiere(x, y, n, col, vit) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = vit * (0.3 + Math.random() * 0.7);
      particules.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - vit * 0.3, vie: 0.5 + Math.random() * 0.6, t: 0, col, s: 1.5 + Math.random() * 2.5 });
    }
  }
  function majParticules(dt) {
    for (let i = particules.length - 1; i >= 0; i--) {
      const p = particules[i];
      p.t += dt; if (p.t > p.vie) { particules.splice(i, 1); continue; }
      p.vy += 300 * dt; p.vx *= 1 - 2 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }
  function dessinParticules() {
    for (const p of particules) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.vie) * 0.85;
      ctx.fillStyle = p.col; ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
    }
    ctx.globalAlpha = 1;
  }

  // =====================================================================
  //  Saisie : tracé sur le niveau, choix d'un niveau sur la carte
  // =====================================================================
  function pos(e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  function niveauSous(p) {
    const C = CONSTELLATIONS[carte.monde]; if (!C || !data(carte.monde)) return null;
    let best = null, d0 = 30;
    C.pts.forEach(([x, y], i) => {
      const n = carte.monde * 10 + i + 1, d = Math.hypot(p.x - x, p.y - y);
      if (d < d0 && unlocked(n) && levelOf(n)) { d0 = d; best = n; }
    });
    return best;
  }
  cv.addEventListener('pointerdown', e => {
    ac();
    if (!jeu) { const n = niveauSous(pos(e)); if (n) startLevel(n); return; }
    if (jeu.P.phase === 'won') return;
    const p = pos(e);
    jeu.cur = jeu.P.begin(p.x, p.y);
    if (jeu.cur) cv.setPointerCapture(e.pointerId); else if (!jeu.P.events.length) SND.refus();
  });
  cv.addEventListener('pointermove', e => {
    if (!jeu) { carte.survol = niveauSous(pos(e)); cv.classList.toggle('survol', !!carte.survol); return; }
    if (!jeu.cur) return;
    const before = jeu.cur.pts.length;
    jeu.P.extend(jeu.cur, pos(e));
    if (jeu.cur.pts.length > before) {
      const q = jeu.cur.pts[jeu.cur.pts.length - 1];
      if (Math.random() < 0.6) particules.push({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 30, vy: 10 + Math.random() * 30, vie: 0.6, t: 0, col: '#ffffff', s: 1.5 + Math.random() * 1.5 });
      const now = performance.now();
      if (now - jeu.lastChalk > 45) { SND.craie(); jeu.lastChalk = now; }
    }
    if (jeu.cur.blocked && !jeu.cur.warned) { jeu.cur.warned = true; SND.refus(); if (jeu.cur.why === 'obstacle') msg('Le trait s\'arrête : on ne dessine ni dans la roche, ni sur la rouille (zone violette)' + (jeu.L.lave || jeu.L.montee ? ', ni dans la lave' : '') + ', ni sur Muski.'); }
  });
  const endStroke = () => { if (!jeu || !jeu.cur) return; jeu.P.end(jeu.cur); jeu.cur = null; refresh(); };
  cv.addEventListener('pointerup', endStroke);
  cv.addEventListener('pointercancel', endStroke);
  cv.addEventListener('pointerleave', () => { if (!jeu) { carte.survol = null; cv.classList.remove('survol'); } });

  $('bGo').onclick = () => { ac(); release(); };
  for (const b of document.querySelectorAll('#encres button')) b.onclick = () => { ac(); choisirEncre(b.dataset.e); };
  $('bRetry').onclick = retry;
  $('bUndo').onclick = undo;
  $('bReset').onclick = resetLevel;
  $('bNiveaux').onclick = () => showCarte();
  $('bBilanNiveaux').onclick = () => showCarte();
  $('bRejouer').onclick = resetLevel;
  $('bSuivant').onclick = () => { if (jeu && levelOf(jeu.n + 1)) startLevel(jeu.n + 1); };
  $('bPrec').onclick = () => { if (carte.monde > 0) showCarte(carte.monde - 1); };
  $('bSuiv').onclick = () => { if (carte.monde < MONDES.length - 1) showCarte(carte.monde + 1); };
  function prochainNiveau() {
    const m = data(carte.monde); if (!m) return null;
    for (let i = 0; i < m.niveaux.length; i++) { const n = carte.monde * 10 + i + 1; if (unlocked(n) && !rec(n).fini) return n; }
    return null;
  }
  document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (!jeu) {
      if (k === 'arrowleft') $('bPrec').click();
      else if (k === 'arrowright') $('bSuiv').click();
      else if (k === 'enter') { const n = prochainNiveau() || (unlocked(carte.monde * 10 + 1) && levelOf(carte.monde * 10 + 1) ? carte.monde * 10 + 1 : null); if (n) startLevel(n); }
      return;
    }
    if (e.code === 'Space') { e.preventDefault(); ac(); release(); }
    else if (k === '1' || k === '&') choisirEncre(jeu.P.encres[0]);
    else if (k === '2' || k === 'é') choisirEncre(jeu.P.encres[1]);
    else if (k === 'm') retry();
    else if (k === 'z') undo();
    else if (k === 'r') resetLevel();
    else if (k === 'escape') showCarte();
    else if (k === 'enter' && jeu.P.phase === 'won' && levelOf(jeu.n + 1)) startLevel(jeu.n + 1);
  });

  // =====================================================================
  //  Dessin d'un niveau
  // =====================================================================
  function dessinTrappe(d, ouverte) {
    const hy = d.y - PH.muskiR - 5, top = Math.max(-6, hy - 26);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(d.x - 34, top, 68, hy - top);
    ctx.strokeStyle = craie('#e6e9e4'); ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    if (top > 0) { ctx.beginPath(); ctx.moveTo(d.x, 0); ctx.lineTo(d.x, top); ctx.stroke(); }
    ctx.strokeRect(d.x - 34, top, 68, hy - top);
    ctx.strokeStyle = craie('#ff9a55'); ctx.lineWidth = 4; ctx.lineCap = 'round';
    const o = ouverte ? 14 : 0;
    ctx.beginPath(); ctx.moveTo(d.x - 30 - o, hy + 2); ctx.lineTo(d.x - 4 - o, hy + 2); ctx.moveTo(d.x + 4 + o, hy + 2); ctx.lineTo(d.x + 30 + o, hy + 2); ctx.stroke();
  }

  function dessinBalises(now) {
    const { L, P } = jeu;
    (L.balises || []).forEach((b, i) => {
      const on = P.allumees[i];
      ctx.save(); ctx.setLineDash([4, 6]); ctx.lineWidth = 1.6;
      ctx.strokeStyle = craie(on ? '#ffe08a' : '#9aa39c'); ctx.globalAlpha = on ? 0.5 : 0.4;
      ctx.beginPath(); ctx.arc(b.x, b.y, PH.baliseR, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      if (on) {
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(now / 900);
        ctx.strokeStyle = craie('#ffe08a'); ctx.lineWidth = 2; ctx.globalAlpha = 0.7;
        for (let k = 0; k < 8; k++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(19, 0); ctx.stroke(); }
        ctx.restore();
        ctx.save(); ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 16; ctx.fillStyle = '#ffe08a';
        ctx.beginPath(); ctx.arc(b.x, b.y, 8, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      } else {
        // éteinte : une lanterne à la craie qui clignote doucement, pour qu'on la remarque
        ctx.fillStyle = 'rgba(255,224,138,' + (0.08 + 0.07 * Math.sin(now / 350 + i)) + ')';
        ctx.beginPath(); ctx.arc(b.x, b.y, 12, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = craie('#f1f4ef'); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(b.x, b.y, 9, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(241,244,239,0.8)'; ctx.font = 'bold 12px ' + POLICE; ctx.textAlign = 'center'; ctx.fillText('!', b.x, b.y + 4); ctx.textAlign = 'left';
      }
    });
  }

  function dessinEclat(now) {
    const { L, P } = jeu; if (!L.eclat) return;
    const e = L.eclat, k = now / 600;
    ctx.save(); ctx.translate(e.x, e.y + Math.sin(k * 2) * 2); ctx.rotate(Math.sin(k) * 0.3);
    if (!P.eclatPris) {
      ctx.fillStyle = `rgba(111,227,255,${0.12 + 0.08 * Math.sin(k * 3)})`;
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 0); ctx.lineTo(0, 11); ctx.lineTo(-7, 0); ctx.closePath();
    if (!P.eclatPris) { ctx.fillStyle = craie('#bff3ff'); ctx.fill(); }
    ctx.strokeStyle = craie(P.eclatPris ? '#6b7a74' : '#ffffff'); ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }

  function dessinBut(now) {
    const { L, P } = jeu, gl = L.goal;
    const ouverte = P.allumees.every(Boolean), won = P.phase === 'won', pulse = 0.5 + 0.5 * Math.sin(now / 300);
    ctx.save(); ctx.setLineDash([7, 7]); ctx.lineWidth = 2;
    ctx.strokeStyle = craie(ouverte ? '#9fe8ff' : '#7d8781'); ctx.globalAlpha = ouverte ? 0.55 + 0.3 * pulse : 0.45;
    ctx.beginPath(); ctx.arc(gl.x, gl.y, gl.r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    if (ouverte) { ctx.fillStyle = `rgba(120,230,255,${won ? 0.25 : 0.05 + 0.06 * pulse})`; ctx.beginPath(); ctx.arc(gl.x, gl.y, gl.r, 0, Math.PI * 2); ctx.fill(); }
    // le mât et la lampe
    const mx = gl.x + gl.r - 8;
    ctx.strokeStyle = craie('#e6e9e4'); ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(mx, gl.y + 22); ctx.lineTo(mx, gl.y - 32); ctx.moveTo(mx - 9, gl.y + 22); ctx.lineTo(mx + 9, gl.y + 22); ctx.stroke();
    if (ouverte) {
      ctx.save(); ctx.shadowColor = '#6fe3ff'; ctx.shadowBlur = won ? 30 : 12 + 8 * pulse; ctx.fillStyle = '#c4f4ff';
      ctx.beginPath(); ctx.arc(mx, gl.y - 40, won ? 10 : 8, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    } else {
      ctx.strokeStyle = craie('#9aa39c'); ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(mx, gl.y - 40, 8, 0, Math.PI * 2); ctx.stroke();
      // une petite pastille par balise à allumer
      const nb = L.balises.length;
      L.balises.forEach((_, i) => {
        const x = mx + (i - (nb - 1) / 2) * 12, on = P.allumees[i];
        ctx.fillStyle = on ? '#ffe08a' : 'rgba(255,255,255,0.18)';
        ctx.beginPath(); ctx.arc(x, gl.y - 58, 3.5, 0, Math.PI * 2); ctx.fill();
      });
    }
  }

  function dessinTraits() {
    const { P } = jeu;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const trace = (pts, col) => {
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.strokeStyle = craie(col); ctx.lineWidth = PH.inkR * 2; ctx.stroke();
      ctx.globalAlpha = 0.55; ctx.strokeStyle = craie('#ffffff'); ctx.lineWidth = PH.inkR * 0.9; ctx.stroke(); ctx.globalAlpha = 1;
    };
    const COUL = { normale: '#eef3ff', ressort: '#ff8fcf', refractaire: '#8fa6b4', glace: '#6cc6ff' };
    for (const s of P.strokes) {
      if (jeu.L.chaud && s.encre !== 'refractaire') { traitChaud(s, trace, COUL); continue; } trace(s.pts, COUL[s.encre] || COUL.normale); if (s.encre === 'ressort') ressortMarques(s.pts); if (s.encre === 'refractaire') refractaireMarques(s.pts); if (s.encre === 'glace') glaceMarques(s.pts); }
    if (jeu.cur && jeu.cur.pts.length > 1) trace(jeu.cur.pts, jeu.cur.blocked ? '#ff9a8a' : jeu.cur.encre === 'ressort' ? '#ffb3de' : jeu.cur.encre === 'refractaire' ? '#b4c8d4' : jeu.cur.encre === 'glace' ? '#a6deff' : '#ffffff');
  }
  // Brasier : la craie en zone chaude. Elle rougit pendant qu'elle fond, puis disparaît (elle revient au lâcher suivant)
  function traitChaud(s, trace, COUL) {
    const P = jeu.P, zone = p => P.zoneChaude(p.x, p.y);
    for (let i = 0; i < s.pts.length - 1;) {
      const k = zone(s.pts[i]); let j = i + 1;
      while (j < s.pts.length - 1 && zone(s.pts[j]) === k) j++;
      const bout = s.pts.slice(i, j + 1); i = j;
      if (k >= 0 && P.chFondu[k]) continue;
      const c = COUL[s.encre] || COUL.normale;
      trace(bout, c);
      if (k < 0 || P.chT[k] == null) continue;
      const u = Math.min(1, (P.t - P.chT[k]) / jeu.L.chaud[k].fonte);
      ctx.save(); ctx.globalAlpha = 0.25 + 0.7 * u; ctx.strokeStyle = u > 0.6 ? '#ff5a24' : '#ff9a45'; ctx.lineWidth = PH.inkR * 2 * (1 - 0.35 * u); ctx.shadowColor = '#ff6a2a'; ctx.shadowBlur = 12 * u;
      ctx.beginPath(); bout.forEach((p, q) => (q ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
      ctx.shadowBlur = 0; ctx.lineWidth = 3;                                            // des gouttes qui s'allongent
      for (let q = 3; q < bout.length; q += 7) { ctx.beginPath(); ctx.moveTo(bout[q].x, bout[q].y); ctx.lineTo(bout[q].x, bout[q].y + 4 + u * (8 + q % 5 * 3)); ctx.stroke(); }
      ctx.restore();
    }
  }
  // craie réfractaire : deux lignes sombres et des joints, comme une rangée de briques
  function refractaireMarques(pts) {
    ctx.strokeStyle = 'rgba(28,38,46,.85)'; ctx.lineWidth = 1.8;
    for (let i = 2; i < pts.length - 1; i += 3) {
      const a = pts[i - 1], b = pts[i + 1], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / d * 4.5, ny = (b.x - a.x) / d * 4.5, p = pts[i];
      ctx.beginPath(); ctx.moveTo(p.x - nx, p.y - ny); ctx.lineTo(p.x + nx, p.y + ny); ctx.stroke();
    }
  }
  // craie de glace : des petits éclats de givre en biais
  function glaceMarques(pts) {
    ctx.strokeStyle = 'rgba(240,252,255,.95)'; ctx.lineWidth = 1.6;
    for (let i = 2; i < pts.length - 1; i += 3) { const p = pts[i], k = i % 2 ? 1 : -1; ctx.beginPath(); ctx.moveTo(p.x - 3, p.y + 4 * k); ctx.lineTo(p.x + 3, p.y - 4 * k); ctx.stroke(); }
  }
  // petites spires sur un trait ressort, pour le reconnaître même sans la couleur
  function ressortMarques(pts) {
    ctx.strokeStyle = craie('#ffd6ee'); ctx.lineWidth = 1.6;
    for (let i = 2; i < pts.length - 1; i += 4) {
      const a = pts[i - 1], b = pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      const nx = -dy / d * 8, ny = dx / d * 8, p = pts[i];
      ctx.beginPath(); ctx.moveTo(p.x - nx, p.y - ny); ctx.lineTo(p.x + nx, p.y + ny); ctx.stroke();
    }
  }

  function dessinMuski(dt) {
    const m = jeu.P.muski, r = m.r, P = jeu.P;
    // traînée de craie derrière lui
    jeu.trail.forEach((q, i) => {
      const k = i / jeu.trail.length;
      ctx.globalAlpha = k * 0.22; ctx.fillStyle = craie('#ffffff');
      ctx.beginPath(); ctx.arc(q.x, q.y, r * (0.35 + 0.55 * k), 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    let mood = 'calme';
    if (P.phase === 'won') mood = 'content';
    else if (jeu.chocT > 0) mood = 'etourdi';
    else if (P.phase === 'run' && m.vy > 450) mood = 'peur';
    const sq = jeu.squash;
    ctx.save(); ctx.translate(m.x, m.y + r * sq); ctx.scale(1 + sq, 1 - sq);
    if (BEAU) bouleMetal(0, 0, r);
    ctx.save(); ctx.rotate(m.a);
    ctx.fillStyle = '#d9dfe6'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); if (!BEAU) ctx.fill();
    ctx.strokeStyle = craie('#ffffff'); ctx.lineWidth = BEAU ? 1.6 : 3; ctx.stroke();
    ctx.strokeStyle = '#8d97a8'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0.3, 1.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.62, Math.PI + 0.3, Math.PI + 1.4); ctx.stroke();
    ctx.strokeStyle = craie('#ffffff'); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, -r - 6); ctx.stroke();
    ctx.fillStyle = '#ff8a3d'; ctx.beginPath(); ctx.arc(0, -r - 7, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // visière : elle ne tourne pas, et montre l'humeur de Muski
    ctx.fillStyle = '#2a3142';
    ctx.beginPath(); ctx.roundRect(-r * 0.72, -7, r * 1.44, 13, 6); ctx.fill();
    ctx.strokeStyle = '#6fe3ff'; ctx.fillStyle = '#6fe3ff'; ctx.lineWidth = 2;
    const dir = Math.abs(m.vx) > 30 ? Math.sign(m.vx) * 2 : 0;
    for (const ex of [-5, 5]) {
      const x = ex + dir;
      ctx.beginPath();
      if (mood === 'content') { ctx.arc(x, 1, 3.2, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      else if (mood === 'peur') { ctx.arc(x, -0.5, 3.6, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(x, -0.5, 1.2, 0, Math.PI * 2); ctx.fill(); }
      else if (mood === 'etourdi') { ctx.moveTo(x - 2.5, -3); ctx.lineTo(x + 2.5, 2); ctx.moveTo(x + 2.5, -3); ctx.lineTo(x - 2.5, 2); ctx.stroke(); }
      else { ctx.arc(x, -0.5, 2.2, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
    jeu.chocT = Math.max(0, jeu.chocT - dt);
  }

  function dessinEclatVictoire(dt) {
    const b = jeu.burst; if (!b) return;
    b.t += dt;
    const t = b.t;
    if (t > 1.6) { jeu.burst = null; return; }
    ctx.save(); ctx.translate(b.x, b.y);
    for (let k = 0; k < 3; k++) {
      const tt = t - k * 0.15; if (tt <= 0) continue;
      ctx.globalAlpha = Math.max(0, 1 - tt / 1.1) * 0.8;
      ctx.strokeStyle = craie(k === 1 ? '#bff3ff' : '#ffe08a'); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 20 + tt * 260, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = Math.max(0, 1 - t / 1.2) * 0.7; ctx.strokeStyle = craie('#ffffff'); ctx.lineWidth = 2.5;
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6 + t * 0.6, r0 = 30 + t * 90, r1 = r0 + 30;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  // Nuit d'Opaline : le décor n'apparaît que par éclairs (temps réel, en boucle) ;
  // la trappe, la balise, l'Éclat, les traits et Muski restent visibles.
  function dessinNuit(now) {
    const N = jeu.L.nuit, per = (N.periode || 2.4) * 1000, ph = (now % per) / per;
    const vis = ph < 0.06 ? ph / 0.06 : ph < 0.06 + (N.eclair || 0.18) ? 1 : Math.max(0, 1 - (ph - 0.06 - (N.eclair || 0.18)) / 0.12);
    ctx.fillStyle = 'rgba(8,10,14,' + (0.95 * (1 - vis)) + ')'; ctx.fillRect(0, 0, W, H);
    if (vis > 0.6) { ctx.fillStyle = 'rgba(220,240,255,' + (0.06 * vis) + ')'; ctx.fillRect(0, 0, W, H); }
  }
  // Le rayon de l'Œil : pendant le lâcher, il suit le temps du moteur ; avant, il tourne en boucle pour qu'on le voie
  function dessinRayon(now) {
    const R = jeu.L.rayon, P = jeu.P;
    const t = P.phase === 'run' ? P.t : (now / 1000) % R.periode;
    const e = TraitMoteur.etatRayon(R, t);
    ctx.save(); ctx.lineCap = 'round';
    if (e.on) {
      ctx.shadowColor = '#ff6a6a'; ctx.shadowBlur = 14;
      ctx.strokeStyle = 'rgba(255,120,120,0.9)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(R.x, R.y); ctx.lineTo(e.bx, e.by); ctx.stroke();
      ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,235,235,0.9)'; ctx.lineWidth = 1.6; ctx.stroke();
    } else {
      ctx.setLineDash([4, 10]); ctx.strokeStyle = 'rgba(255,160,160,0.28)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(R.x, R.y); ctx.lineTo(e.bx, e.by); ctx.stroke(); ctx.setLineDash([]);
    }
    // l'œil
    ctx.fillStyle = 'rgba(20,26,24,0.9)'; ctx.beginPath(); ctx.ellipse(R.x, R.y, 22, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = craie('#e9f7ff'); ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = e.on ? '#ff6a6a' : 'rgba(255,160,160,0.45)'; ctx.beginPath(); ctx.arc(R.x + Math.cos(e.a) * 6, R.y + Math.sin(e.a) * 4, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ----- Ocre : le vent, les dalles de sable, les épaves -----
  const centre = p => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
  // Des filets de sable en suspension, par zone de vent
  function creeVents(L) {
    return (L.vents || []).map((v, k) => {
      const R = rnd(500 + k), z = v.zone, n = Math.round(Math.min(70, (z[2] - z[0]) * (z[3] - z[1]) / 3000));
      return { v, k: v.mode === 'rafales' ? 0 : 1, avant: null, grains: Array.from({ length: n }, () => ({ x: z[0] + R() * (z[2] - z[0]), y: z[1] + R() * (z[3] - z[1]), v: 0.7 + R() * 0.6, l: 16 + R() * 26 })) };
    });
  }
  // Pendant le lâcher, le vent suit le temps du moteur ; avant, il tourne en boucle pour qu'on voie son rythme (comme l'Œil)
  function dessinVents(now, dt) {
    const P = jeu.P, t = P.phase === 'draw' ? now / 1000 : P.t;
    for (const w of jeu.vents) {
      const v = w.v, z = v.zone, X = v.k ? v.vx : v.ax, Y = v.k ? v.vy : v.ay, n = Math.hypot(X, Y) || 1;
      const f = TraitMoteur.facteurVent(v, t), bientot = v.mode && v.mode !== 'fixe' && !(v.mode === 'rafales' && f) && TraitMoteur.facteurVent(v, t + 0.5) !== f;
      if (P.phase === 'run' && w.avant !== null && f !== w.avant && f) (v.geyser ? SND.geyser : SND.vent)();
      w.avant = P.phase === 'run' ? f : null;
      w.k += (f - w.k) * Math.min(1, dt * 9);
      const force = Math.abs(w.k), ux = X / n * Math.sign(w.k || 1), uy = Y / n * Math.sign(w.k || 1);
      ctx.save(); ctx.beginPath(); ctx.rect(z[0], z[1], z[2] - z[0], z[3] - z[1]); ctx.clip();
      ctx.fillStyle = `rgba(${v.geyser ? '200,240,255' : '255,226,160'},${0.02 + (v.geyser ? 0.12 : 0.05) * force})`; ctx.fillRect(z[0], z[1], z[2] - z[0], z[3] - z[1]);
      if (v.geyser) bouillon(z, now, force, bientot);
      ctx.strokeStyle = v.geyser ? '#d9f4ff' : '#ffe9bd'; ctx.lineCap = 'round'; ctx.lineWidth = 1.8;
      for (const q of w.grains) {
        const d = (330 * force + (bientot ? 25 : 4)) * q.v * dt;
        q.x += ux * d; q.y += uy * d;
        if (bientot && v.mode === 'rafales') q.y -= 40 * dt * q.v;                    // le sable se lève juste avant la rafale
        if (q.x > z[2] + 20) q.x = z[0] - 10; if (q.x < z[0] - 20) q.x = z[2] + 10;
        if (q.y > z[3] + 20) q.y = z[1] - 10; if (q.y < z[1] - 20) q.y = z[3] + 10;
        if (v.abri && TraitMoteur.abrite(q, v, P.segs)) continue;                     // à l'abri d'un trait ou de la roche : pas de vent
        ctx.globalAlpha = 0.16 + 0.42 * force + (bientot ? 0.25 : 0);
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - ux * (2 + q.l * force), q.y - uy * (2 + q.l * force)); ctx.stroke();
      }
      ctx.restore();
      // la flèche du sens, à la craie, en haut de la zone ; elle clignote quand le vent va changer
      const ax = (z[0] + z[2]) / 2, ay = Math.max(z[1], 0) + 34;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(Math.atan2(Y, X) + (f < 0 ? Math.PI : 0));
      ctx.globalAlpha = bientot ? 0.45 + 0.45 * Math.sin(now / 50) : f ? 0.9 : 0.28;
      ctx.strokeStyle = craie(v.geyser ? '#d9f4ff' : '#ffe9bd'); ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(20, 0); ctx.moveTo(9, -9); ctx.lineTo(21, 0); ctx.lineTo(9, 9); ctx.stroke(); ctx.restore();
    }
  }
  // Le pied d'un geyser : il bouillonne quand il va jaillir, puis crache son écume
  function bouillon(z, now, force, bientot) {
    const w = z[2] - z[0], k = Math.max(force, bientot ? 0.7 : 0.18);
    for (let i = 0; i < 16; i++) {
      const u = (now / 700 + i * 0.37) % 1, x = z[0] + w * ((i * 0.618) % 1), h = 14 + 70 * k * u;
      ctx.fillStyle = `rgba(225,247,255,${(1 - u) * 0.75 * k})`; ctx.beginPath(); ctx.arc(x + Math.sin(now / 200 + i) * 4, z[3] - 34 - h, 3 + 7 * k * (1 - u), 0, Math.PI * 2); ctx.fill();
    }
  }

  // ----- Brasier : la lave, les zones chaudes, la pluie de cendres -----
  function surfaceLave(x0, x1, y, bas, now, alpha) {
    const v = x => y + Math.sin(x / 26 + now / 420) * 2.2 + Math.sin(x / 11 - now / 300) * 1.2;
    ctx.save(); ctx.globalAlpha = alpha;
    const q = ctx.createLinearGradient(0, y, 0, Math.max(bas, y + 40)); q.addColorStop(0, '#ff9a3c'); q.addColorStop(0.22, '#f0531f'); q.addColorStop(1, '#8e1d0c');
    ctx.fillStyle = q; ctx.beginPath(); ctx.moveTo(x0, bas); for (let x = x0; x < x1; x += 8) ctx.lineTo(x, v(x)); ctx.lineTo(x1, v(x1)); ctx.lineTo(x1, bas); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1; ctx.strokeStyle = craie('#ffe08a'); ctx.lineWidth = 3.5; ctx.shadowColor = '#ff7a2a'; ctx.shadowBlur = BEAU ? 14 : 0;
    ctx.beginPath(); for (let x = x0; x < x1; x += 8) (x === x0 ? ctx.moveTo(x, v(x)) : ctx.lineTo(x, v(x))); ctx.lineTo(x1, v(x1)); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,215,120,.8)';                                              // des bulles qui crèvent
    for (let i = 0; i < (x1 - x0) / 55; i++) { const u = (now / 1600 + i * 0.41) % 1, x = x0 + 10 + ((i * 97 + Math.floor(now / 1600 + i * 0.41) * 53) % Math.max(1, x1 - x0 - 20)); if (y + 22 < H) { ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.arc(x, y + 18 * (1 - u) + 2, 1.5 + 3 * u, 0, Math.PI * 2); ctx.fill(); } }
    ctx.restore();
  }
  function dessinLave(now) {
    for (const p of jeu.L.lave) { const xs = p.map(q => q[0]), ys = p.map(q => q[1]); surfaceLave(Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys), now, 0.95); }
  }
  // La lave qui monte : elle recouvre les traits ; une ligne pointillée montre jusqu'où elle ira
  function dessinMontee(now) {
    const { L, P } = jeu, M = L.montee, y = TraitMoteur.hauteurLave(M, P.phase === 'draw' ? 0 : P.t);
    ctx.save(); ctx.globalAlpha = 0.5; ctx.setLineDash([10, 12]); ctx.strokeStyle = craie('#ff9a55'); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(20, M.y1); ctx.lineTo(W - 20, M.y1); ctx.stroke(); ctx.setLineDash([]);
    if (P.phase === 'draw') for (const x of [W * 0.32, W * 0.7]) {                       // des flèches : elle va monter
      const d = (now / 30) % 24; ctx.globalAlpha = 0.75; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 9, y - 14 - d); ctx.lineTo(x, y - 24 - d); ctx.lineTo(x + 9, y - 14 - d); ctx.stroke();
    }
    ctx.restore();
    surfaceLave(0, W, y, H, now, 0.82);
    trembleRoches(y);
  }
  // la roche dépasse devant la lave : on redessine son contour, pour qu'elle reste lisible
  function trembleRoches(y) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, H - y); ctx.clip(); ctx.globalAlpha = 0.55; ctx.strokeStyle = craie('#e9b3a2'); ctx.lineWidth = 2.5;
    for (const p of jeu.L.terrain) { chemin(ctx, p); ctx.stroke(); }
    ctx.restore();
  }
  // Zone chaude : un voile rouge et l'air qui ondule ; elle s'embrase quand la craie se met à fondre
  function dessinChaud(now) {
    const P = jeu.P;
    jeu.L.chaud.forEach(({ zone: z }, i) => {
      const vif = P.chT[i] != null && !P.chFondu[i] ? 1 : 0;
      ctx.save(); ctx.fillStyle = `rgba(255,92,36,${0.09 + 0.09 * vif + 0.02 * Math.sin(now / 400)})`; ctx.fillRect(z[0], z[1], z[2] - z[0], z[3] - z[1]);
      ctx.beginPath(); ctx.rect(z[0], z[1], z[2] - z[0], z[3] - z[1]); ctx.clip();
      ctx.strokeStyle = 'rgba(255,170,110,.22)'; ctx.lineWidth = 2;
      for (let x = z[0] + 22; x < z[2]; x += 44) { ctx.beginPath(); for (let y = z[1]; y <= z[3]; y += 14) { const q = x + Math.sin(y / 28 + now / 260 + x) * 5; y === z[1] ? ctx.moveTo(q, y) : ctx.lineTo(q, y); } ctx.stroke(); }
      ctx.setLineDash([12, 8]); ctx.strokeStyle = craie('#ff9a55'); ctx.lineWidth = 3; ctx.strokeRect(z[0] + 1, z[1] - 4, z[2] - z[0] - 2, z[3] - z[1] + 8);
      ctx.restore();
    });
  }
  function dessinPluie(now) {
    const { L, P } = jeu, t = P.phase === 'draw' ? now / 1000 : P.t, xs = L.pluie.map(c => c.x), x0 = Math.min(...xs) - 40, x1 = Math.max(...xs) + 40, y0 = L.pluie[0].y0;
    ctx.save();
    L.pluie.forEach((c, i) => {
      ctx.setLineDash([3, 12]); ctx.strokeStyle = 'rgba(255,190,150,.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(c.x, c.y0); ctx.lineTo(c.x, Math.min(H, P.stops[i] + c.r)); ctx.stroke(); ctx.setLineDash([]);
      for (const y of TraitMoteur.pierres(c, t, P.stops[i])) {
        ctx.strokeStyle = 'rgba(255,140,70,.45)'; ctx.lineWidth = c.r; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(c.x, y - 6); ctx.lineTo(c.x, y - 26); ctx.stroke();
        ctx.fillStyle = '#5b4640'; ctx.beginPath(); ctx.arc(c.x, y, c.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = craie('#ffb48a'); ctx.lineWidth = 2.2; ctx.stroke();
        if (P.stops[i] - y < 9 && Math.random() < 0.5) poussiere(c.x, P.stops[i] + c.r, 3, '#d8b8a8', 70);
      }
    });
    for (let x = x0; x <= x1; x += 26) { ctx.fillStyle = '#4a3c3a'; ctx.beginPath(); ctx.arc(x + Math.sin(now / 900 + x) * 3, y0 - 18 + Math.sin(x * 1.7) * 8, 20 + 7 * Math.sin(x * 0.9), 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(214,170,150,.16)'; ctx.beginPath(); ctx.arc(x + Math.sin(now / 900 + x) * 3 - 4, y0 - 25 + Math.sin(x * 1.7) * 8, 13, 0, Math.PI * 2); ctx.fill(); }   // le nuage de cendres
    ctx.restore();
  }

  function dessinDalles() {
    const { L, P } = jeu;
    (L.effondre || []).forEach((p, i) => {
      if (P.effParti[i]) return;
      const cede = P.effT[i] != null, R = rnd(900 + i);
      ctx.save(); if (cede) ctx.translate((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);
      ctx.fillStyle = L.fine ? 'rgba(170,228,255,0.5)' : 'rgba(247,221,150,0.38)'; chemin(ctx, p); ctx.fill(); if (!L.fine) grains(ctx, p, R, 0.05);
      ctx.strokeStyle = craie(L.fine ? '#e6f8ff' : '#ffe9ae'); ctx.lineWidth = 2.2; ctx.setLineDash([14, 5]); chemin(ctx, p); ctx.stroke(); ctx.setLineDash([]);
      // des fissures : on voit que cette dalle ne tiendra pas
      const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      ctx.strokeStyle = L.fine ? (cede ? '#ffffff' : '#1d4a6b') : cede ? '#1e1208' : '#2e1c0c'; ctx.lineWidth = cede ? 3.4 : 2.4;
      for (let x = x0 + 18; x < x1 - 10; x += 30 + R() * 10) { ctx.beginPath(); ctx.moveTo(x, y0 + 1); ctx.lineTo(x + 5 - R() * 10, (y0 + y1) / 2); ctx.lineTo(x + 6 - R() * 12, y1 - 1); ctx.stroke(); }
      ctx.restore();
    });
  }
  // Une épave : une vieille cuve de métal rouillé, cerclée et rivetée ; elle tourne quand elle roule
  function dessinEpaves() {
    const neige = !!jeu.L.glace;                                                      // Givre : une boule de neige
    for (const e of jeu.P.epaves) {
      const r = e.r;
      ctx.save(); ctx.translate(e.x, e.y);
      if (neige) {
        const q = ctx.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.1, 0, 0, r); q.addColorStop(0, '#ffffff'); q.addColorStop(0.6, '#d3e8f6'); q.addColorStop(1, '#7fa6c4');
        ctx.fillStyle = q; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        ctx.rotate(e.a); ctx.strokeStyle = craie('#ffffff'); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(70,115,155,.55)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        for (let k = 0; k < 5; k++) { const a = k * 1.26, d = r * (0.3 + 0.13 * (k % 4)); ctx.beginPath(); ctx.arc(0, 0, d, a, a + 0.7); ctx.stroke(); }
        ctx.restore(); continue;
      }
      if (BEAU) { const q = ctx.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.1, 0, 0, r); q.addColorStop(0, '#d9b18a'); q.addColorStop(0.5, '#96694a'); q.addColorStop(1, '#3f2a1e'); ctx.fillStyle = q; } else ctx.fillStyle = '#7d5a42';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.rotate(e.a);
      ctx.strokeStyle = craie('#ffd9a8'); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.66, 0); ctx.lineTo(r * 0.66, 0); ctx.moveTo(0, -r * 0.66); ctx.lineTo(0, r * 0.66); ctx.stroke();
      ctx.fillStyle = '#ffe3bd'; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.4; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.83, Math.sin(a) * r * 0.83, 2, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    for (const s of jeu.P.ponts) {                                                    // le trou bouché : un plancher de ferraille
      ctx.strokeStyle = craie(neige ? '#ffffff' : '#ffd9a8'); ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s.ax, s.ay + 3); ctx.lineTo(s.bx, s.by + 3); ctx.stroke();
      ctx.lineWidth = 1.6; for (let x = s.ax + 10; x < s.bx - 6; x += 16) { ctx.beginPath(); ctx.moveTo(x, s.ay + 5); ctx.lineTo(x + 8, s.ay + 14); ctx.stroke(); }
    }
  }

  // ----- Givre : les stalactites, l'eau du dégel, la neige -----
  function dessinStalactites(now) {
    const { L, P } = jeu, draw = P.phase === 'draw';
    L.stalactites.forEach((c, i) => {
      if (!draw && P.stFini[i]) return;
      const t = draw ? null : P.stT[i], y = t == null ? c.y : TraitMoteur.pointe(c, P.t - t), h = y - c.l, b = t == null ? 0 : (Math.random() - 0.5) * 1.5;
      if (t == null) {                                                                // le couloir où elle tombera
        ctx.strokeStyle = 'rgba(190,235,255,.28)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 9]); ctx.beginPath(); ctx.moveTo(c.x, c.y + 6); ctx.lineTo(c.x, P.stStops[i] || c.y + 80); ctx.stroke(); ctx.setLineDash([]);
      }
      const q = ctx.createLinearGradient(0, h, 0, y); q.addColorStop(0, '#5fa9d6'); q.addColorStop(1, '#f2fcff');
      ctx.fillStyle = q; ctx.beginPath(); ctx.moveTo(c.x - 12 + b, h); ctx.lineTo(c.x - 6 + b, h + c.l * 0.45); ctx.lineTo(c.x + b, y); ctx.lineTo(c.x + 7 + b, h + c.l * 0.4); ctx.lineTo(c.x + 12 + b, h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = craie('#ffffff'); ctx.lineWidth = 2; ctx.stroke();
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(now / 400 + i * 2); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(c.x - 3, h + 8); ctx.lineTo(c.x - 1, h + c.l * 0.6); ctx.stroke(); ctx.globalAlpha = 1;
    });
  }
  function dessinEau(now) {
    const { L, P } = jeu, m = P.muski; let dans = false;
    for (const e of L.eau) {
      const [x0, y0, x1, y1] = e.zone, vague = x => y0 + Math.sin(x / 34 - now / 420) * 3 + Math.sin(x / 13 + now / 300) * 1.4;
      if (m.x > x0 && m.x < x1 && m.y + m.r > y0 && m.y < y1) dans = true;
      const q = ctx.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, 'rgba(70,170,235,.55)'); q.addColorStop(1, 'rgba(16,60,120,.72)');
      ctx.fillStyle = q; ctx.beginPath(); ctx.moveTo(x0, y1); for (let x = x0; x <= x1; x += 8) ctx.lineTo(x, vague(x)); ctx.lineTo(x1, y1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = craie('#d6f3ff'); ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); for (let x = x0; x <= x1; x += 8) x === x0 ? ctx.moveTo(x, vague(x)) : ctx.lineTo(x, vague(x)); ctx.stroke();
      const s = Math.sign(e.vx || 0);                                                 // le courant : des filets qui filent dans son sens
      if (s) { ctx.strokeStyle = 'rgba(214,243,255,.6)'; ctx.lineWidth = 1.8;
        for (let k = 0; k < 9; k++) {
          const w = x1 - x0 - 50, u = ((k * 97 + now * Math.abs(e.vx) / 1000) % w + w) % w, x = s > 0 ? x0 + 15 + u : x1 - 15 - u, y = y0 + 22 + (k * 37) % Math.max(20, y1 - y0 - 34);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 22 * s, y); ctx.moveTo(x + 16 * s, y - 4); ctx.lineTo(x + 22 * s, y); ctx.lineTo(x + 16 * s, y + 4); ctx.stroke();
        } }
    }
    if (dans && !jeu.mouille && P.phase === 'run') { SND.plouf(); poussiere(m.x, m.y + 6, 22, '#cdefff', 150); }
    jeu.mouille = dans;
  }
  function dessinNeige(now) {                                                         // quelques flocons, très légers
    ctx.fillStyle = 'rgba(235,248,255,.5)'; ctx.beginPath();
    for (let k = 0; k < 26; k++) { const v = 14 + k % 5 * 6, y = (k * 71 + now * v / 1000) % (H + 10) - 5, x = (k * 137 + Math.sin(now / 1300 + k) * 16 + W) % W, r = 1 + k % 3 * 0.6; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); }
    ctx.fill();
  }

  function dessinNiveau(now, dt) {
    const { L, P } = jeu;
    ctx.save();
    if (jeu.shake > 0.3) ctx.translate((Math.random() - 0.5) * jeu.shake * 2, (Math.random() - 0.5) * jeu.shake * 2);
    ctx.drawImage(jeu.fond, 0, 0, W, H);
    if (L.nuit) dessinNuit(now);
    if (L.rayon) dessinRayon(now);
    if (L.vents) dessinVents(now, dt);
    if (L.chaud) dessinChaud(now);
    if (L.lave) dessinLave(now);
    if ((mondeOf(jeu.n) || {}).neige) dessinNeige(now);
    if (L.stalactites) dessinStalactites(now);
    if (L.effondre) dessinDalles();
    if (L.epaves) dessinEpaves();
    dessinBalises(now);
    dessinEclat(now);
    dessinBut(now);
    dessinTrappe(L.drop, P.phase !== 'draw');
    dessinTraits();
    if (L.pluie) dessinPluie(now);
    if (L.montee) dessinMontee(now);
    dessinMuski(dt);
    if (L.eau) dessinEau(now);
    dessinEclatVictoire(dt);
    dessinParticules();
    ctx.restore();
    // les effets retombent
    jeu.shake *= Math.pow(0.001, dt);
    jeu.squash *= Math.pow(0.0005, dt);
    if (P.phase === 'run') { jeu.trail.push({ x: P.muski.x, y: P.muski.y }); if (jeu.trail.length > 14) jeu.trail.shift(); }
    else if (jeu.trail.length) jeu.trail.shift();
  }

  // =====================================================================
  //  Dessin de la carte : les constellations
  // =====================================================================
  function miniMuski(x, y, r) {
    if (BEAU) bouleMetal(x, y, r); else { ctx.fillStyle = '#d9dfe6'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = craie('#ffffff'); ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#2a3142'; ctx.beginPath(); ctx.roundRect(x - r * 0.72, y - r * 0.35, r * 1.44, r * 0.7, r * 0.3); ctx.fill();
    ctx.fillStyle = '#6fe3ff';
    ctx.beginPath(); ctx.arc(x - r * 0.28, y, r * 0.13, 0, Math.PI * 2); ctx.arc(x + r * 0.28, y, r * 0.13, 0, Math.PI * 2); ctx.fill();
  }

  function trait(a, b, style) {
    ctx.save();
    ctx.lineCap = 'round';
    if (style === 'fait') { ctx.strokeStyle = craie('#ffffff'); ctx.lineWidth = 3; ctx.globalAlpha = 0.85; }
    else if (style === 'ouvert') { ctx.strokeStyle = craie('#ffffff'); ctx.lineWidth = 2; ctx.globalAlpha = 0.35; ctx.setLineDash([6, 8]); }
    else { ctx.strokeStyle = craie('#ffffff'); ctx.lineWidth = 1.5; ctx.globalAlpha = 0.12; ctx.setLineDash([2, 9]); }
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.restore();
  }

  function dessinCarte(now) {
    ctx.drawImage(fondCarte(carte.monde), 0, 0, W, H);
    const m = data(carte.monde), C = CONSTELLATIONS[carte.monde], base = carte.monde * 10;
    if (!m || !C) {
      const R = rnd(77 + carte.monde);
      for (let i = 0; i < 10; i++) { ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(200 + R() * 560, 120 + R() * 300, 3, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = 'rgba(241,244,239,0.75)'; ctx.font = '52px ' + POLICE; ctx.textAlign = 'center';
      ctx.fillText('Bientôt', W / 2, H / 2);
      ctx.font = '22px ' + POLICE; ctx.fillStyle = 'rgba(241,244,239,0.5)';
      ctx.fillText(MONDES[carte.monde][0] + ' : une nouvelle constellation à dessiner', W / 2, H / 2 + 44);
      ctx.textAlign = 'left';
      return;
    }
    const P = C.pts, fini = i => !!rec(base + i + 1).fini;
    const complete = P.every((_, i) => fini(i));
    // le chemin d'un niveau au suivant
    for (let i = 0; i < P.length - 1; i++) trait(P[i], P[i + 1], fini(i) && fini(i + 1) ? 'fait' : fini(i) ? 'ouvert' : 'cache');
    // la figure entière, une fois les 10 niveaux finis
    if (complete) {
      for (const [a, b] of C.extra) trait(P[a], P[b], 'fait');
      for (const [i, r] of C.cercles || []) { ctx.strokeStyle = craie('#ffffff'); ctx.lineWidth = 2.5; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(P[i][0], P[i][1], r, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
      ctx.save(); ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 14; ctx.fillStyle = '#ffe9b0'; ctx.font = '30px ' + POLICE; ctx.textAlign = 'center';
      ctx.fillText(C.nom, C.nomPos.x, C.nomPos.y); ctx.restore();
    }
    // les étoiles-niveaux
    const prochain = prochainNiveau();
    P.forEach(([x, y], i) => {
      const n = base + i + 1, ok = unlocked(n) && levelOf(n), s = starsOf(n), survol = carte.survol === n;
      if (!ok) { ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); return; }
      const R = 9 + 3 * s + (survol ? 3 : 0) + (n === prochain ? Math.sin(now / 250) * 1.2 : 0);
      ctx.save();
      if (s > 0) { ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 6 + s * 7; ctx.fillStyle = s === 3 ? '#ffe08a' : 'rgba(255,224,138,' + (0.45 + 0.15 * s) + ')'; etoilePath(ctx, x, y, R); ctx.fill(); }
      ctx.restore();
      ctx.strokeStyle = craie('#ffffff'); ctx.lineWidth = 2.2; etoilePath(ctx, x, y, R); ctx.stroke();
      if (i === 9) { ctx.strokeStyle = craie('#ffd166'); ctx.lineWidth = 1.8; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(x, y, R + 8, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
      ctx.fillStyle = 'rgba(241,244,239,0.85)'; ctx.font = '15px ' + POLICE; ctx.textAlign = 'center';
      ctx.fillText(String(n), x, y + R + 18); ctx.textAlign = 'left';
      if (n === prochain) {
        ctx.save(); ctx.globalAlpha = 0.5 + 0.4 * Math.sin(now / 250); ctx.strokeStyle = craie('#9fe8ff'); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, R + 12 + Math.sin(now / 250) * 2, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        miniMuski(x - 30, y - 22 + Math.sin(now / 300) * 3, 11);
      }
    });
    // l'étiquette du niveau survolé
    if (carte.survol) {
      const i = carte.survol - base - 1, [x, y] = P[i], L = levelOf(carte.survol), r = rec(carte.survol);
      const txt = carte.survol + ' · ' + L.nom, st = [r.fini, r.eco, r.eclat].map(v => (v ? '★' : '☆')).join(' ');
      ctx.font = '18px ' + POLICE;
      const w = Math.max(ctx.measureText(txt).width, 80) + 28, bx = Math.min(W - w - 10, Math.max(10, x - w / 2)), by = y - 92 < 8 ? y + 34 : y - 92;
      ctx.fillStyle = 'rgba(20,28,26,0.88)'; ctx.beginPath(); ctx.roundRect(bx, by, w, 58, 10); ctx.fill();
      ctx.strokeStyle = craie('#ffffff'); ctx.lineWidth = 1.5; ctx.globalAlpha = 0.5; ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = '#f1f4ef'; ctx.fillText(txt, bx + 14, by + 25);
      ctx.fillStyle = '#ffd166'; ctx.font = '16px ' + POLICE; ctx.fillText(st, bx + 14, by + 47);
    }
  }

  // ----- Jauge de craie (au-dessous de l'ardoise) -----
  let hudKey = '';
  function updateHUD() {
    const { P, L } = jeu;
    const bloquee = L.inkAvant === 0 && P.phase === 'draw';
    const key = [jeu.n, Math.round(P.inkLeft), bloquee, P.eclatPris].join('|');
    if (key === hudKey) return;
    hudKey = key;
    $('batonIn').style.width = (100 * Math.max(0, P.inkLeft) / L.ink) + '%';
    $('batonSeuil').style.left = (100 * (1 - L.seuil / L.ink)) + '%';
    $('encreNb').textContent = bloquee ? 'au lâcher' : Math.round(P.inkLeft);
    $('craie').classList.toggle('bloquee', bloquee);
    $('eclatInd').classList.toggle('pris', P.eclatPris);
    $('eclatInd').textContent = P.eclatPris ? '◆' : '◇';
  }

  // ----- Boucle -----
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    majParticules(dt);
    if (jeu) {
      jeu.acc += dt;
      let n = 0;
      while (jeu.acc >= PH.dt && n < 48) { jeu.P.tick(); jeu.acc -= PH.dt; n++; }
      if (n >= 48) jeu.acc = 0;
      handleEvents();
      if (jeu) { dessinNiveau(now, dt); updateHUD(); }
    } else dessinCarte(now);
    requestAnimationFrame(frame);
  }

  // ----- Démarrage -----
  if (Q.has('niveau') && levelOf(+Q.get('niveau'))) startLevel(+Q.get('niveau'));
  else showCarte(0);
  requestAnimationFrame(frame);
  window.TRAIT_JEU = { get jeu() { return jeu; }, get save() { return SAVE; }, carte, startLevel, showCarte };   // pour les tests
})();

/* Bulles d'aide aux couleurs de Fuski (demande de Gabin, 17/12/2026), à la place de la bulle blanche du navigateur. */
(function () {
  'use strict';
  const tip = document.createElement('div'); tip.id = 'bulle'; tip.hidden = true; document.body.appendChild(tip);
  let de = null;
  const cache = () => { if (de) { de = null; tip.hidden = true; } };
  const montre = el => {
    if (el.hasAttribute('title')) { const t = el.getAttribute('title'); el.removeAttribute('title'); el.dataset.bulle = t; if (!el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', t); }
    if (!el.dataset.bulle) return;
    de = el; tip.textContent = el.dataset.bulle; tip.hidden = false;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    tip.style.top = (r.bottom + 8 + h < innerHeight ? r.bottom + 8 : Math.max(8, r.top - h - 8)) + 'px';
  };
  const cible = e => e.target.closest && e.target.closest('[title], [data-bulle]');
  document.addEventListener('pointerover', e => { const el = cible(e); if (el === de) return; cache(); if (el && e.pointerType !== 'touch') montre(el); }, true);
  document.addEventListener('focusin', e => { const el = cible(e); cache(); if (el && el.matches(':focus-visible')) montre(el); }, true);
  ['pointerdown', 'keydown', 'focusout', 'resize'].forEach(t => addEventListener(t, cache, true));
  setInterval(() => { if (de && (!de.isConnected || de.offsetParent === null)) cache(); }, 300);
})();
