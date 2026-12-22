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
  let W = PH.W, H = PH.H;   // taille de l'ardoise ; les niveaux debout du téléphone la changent (taille)
  const TEL = !!(window.F && window.F.MOBILE);   // version téléphone (telephone.js) ; toujours faux dans la base
  let pause = false;                             // téléphone : menu ouvert ou écran debout, le niveau attend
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
    },
    {
      // Colosse : le devant de l'anneau, l'arrière, le haut du globe, puis son coeur
      nom: 'Les Anneaux de Colosse', nomPos: { x: 740, y: 430 },
      pts: [[230, 350], [375, 356], [520, 318], [645, 258], [735, 180], [605, 188], [535, 135], [425, 135], [360, 215], [480, 240]],
      extra: [[8, 0]], cercles: [[9, 118], [9, 126]]
    },
    {
      // le robot de la station : la tête, le corps, l'oeil, puis l'antenne
      nom: 'Le Robot de la Station', nomPos: { x: 770, y: 430 },
      pts: [[410, 250], [410, 140], [550, 140], [550, 250], [600, 300], [600, 430], [360, 430], [360, 300], [480, 195], [480, 80]],
      extra: [[0, 3], [0, 7]], cercles: [[8, 28], [9, 14]]
    },
    {
      // l'Arche : un grand arc de pierre, et le portail au milieu
      nom: 'La Porte de l\'Aube', nomPos: { x: 800, y: 200 },
      pts: [[300, 440], [300, 320], [335, 210], [405, 130], [480, 100], [555, 130], [625, 210], [660, 320], [660, 440], [480, 290]],
      extra: [[0, 9]], cercles: [[9, 62], [9, 84]]
    },
    {
      // une antenne : le pied, la parabole, puis le signal qu'elle reçoit
      nom: 'L\'Antenne du Signal', nomPos: { x: 770, y: 480 },
      pts: [[360, 492], [500, 492], [430, 385], [350, 300], [340, 180], [590, 400], [510, 410], [540, 250], [620, 170], [710, 95]],
      extra: [[0, 2], [6, 2], [4, 7], [5, 7]], cercles: [[9, 24], [9, 44]]
    },
    {
      // Muski lui-même : la boule, la visière, puis l'antenne
      nom: 'Muski, parmi les étoiles', nomPos: { x: 770, y: 460 },
      pts: [[350, 330], [350, 220], [425, 145], [535, 145], [610, 220], [610, 330], [535, 405], [425, 405], [480, 275], [480, 65]],
      extra: [[7, 0]], cercles: [[8, 46], [9, 16]]
    }
  ];
  const data = i => (window.TRAIT_MONDES || [])[i];
  const idMonde = n => Math.min(9, Math.floor((n - 1) / 10));   // le niveau secret 101 vit sur la carte du monde 10
  const debout = n => n > 200;                                      // 201 à 220 : les niveaux du téléphone tenu droit (niveaux/debout.js)
  const levelOf = n => { if (debout(n)) return window.TRAIT_DEBOUT && window.TRAIT_DEBOUT.niveaux[n - 201]; const i = idMonde(n), m = data(i); return m && m.niveaux[n - 1 - i * 10]; };
  const mondeOf = n => (debout(n) ? data(levelOf(n).monde) : n === 101 && data(9) ? Object.assign({}, data(9), { nom: 'L\'Aube', gresille: false, craie: ['#e9c48a', '#a98a5c'], teinte: 'rgba(255,190,110,0.09)' }) : data(idMonde(n)));

  // ----- Mode test et sauvegarde -----
  // en ligne, ?niveau et ?tout (tests) sont ignorés : seulement sur ton ordinateur
  const LOCAL = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname) || /^(192\.168|10)\.[\d.]+$/.test(location.hostname);   // 192.168… : ton téléphone sur ton Wi-Fi
  const Q = new URLSearchParams(LOCAL ? location.search : '');
  const TEST = Q.has('niveau') || Q.has('tout');
  const KEY = 'fuski-trait-v1';
  let SAVE = { niv: {} };
  if (Q.has('etoiles')) for (let i = 1; i <= 101; i++) SAVE.niv[i] = { fini: true, eco: true, eclat: true };   // test : ?niveau=101&etoiles=300
  if (!TEST) { try { SAVE = JSON.parse(localStorage.getItem(KEY)) || SAVE; } catch (e) { /* sauvegarde illisible : on repart de zéro */ } }
  { // sauvegarde modifiée à la main : seuls les résultats lisibles des niveaux sont gardés
    const o = x => x && typeof x === 'object' && !Array.isArray(x), niv = o(SAVE) && o(SAVE.niv) ? SAVE.niv : {};
    if (!o(SAVE)) SAVE = {};
    SAVE.niv = {}; Object.keys(niv).forEach(n => { if (/^\d{1,3}$/.test(n) && o(niv[n])) SAVE.niv[n] = niv[n]; });
  }
  const ailleurs = () => { try { return parent !== window && parent.F && parent.F.autreOnglet && parent.F.autreOnglet(); } catch (e) { return false; } }; // partie reprise dans un autre onglet
  function persist() { if (!TEST && !ailleurs()) try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) { /* stockage plein ou refusé */ } }
  const rec = n => SAVE.niv[n] || {};
  const nbEclats = () => { let k = 0; for (let n = 1; n <= 100; n++) if (rec(n).eclat) k++; return k; };
  const unlocked = n => Q.has('tout') || n === 1 || n === 201 || (n === 101 ? nbEclats() === 100 : !!rec(n - 1).fini) || (Q.has('niveau') && +Q.get('niveau') === n);
  const nbEtoiles = () => { let k = 0; for (let n = 1; n <= 100; n++) k += starsOf(n); return k; };
  const starsOf = n => { const r = rec(n); return (r.fini ? 1 : 0) + (r.eco ? 1 : 0) + (r.eclat ? 1 : 0); };

  // Hasard reproductible : le décor à la craie reste le même d'une partie à l'autre
  function rnd(seed) {
    return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  // =====================================================================
  //  Sons (générés en direct, comme le reste de Fuski)
  // =====================================================================
  let AC = null, NOISE = null;
  const muet = () => TEL && F.Sfx && F.Sfx.prefs.mute;   // le bouton Son du menu mobile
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
    const a = ac(); if (!a || muet()) return;
    const t0 = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, freq, vol, delay = 0) {
    const a = ac(); if (!a || !NOISE || muet()) return;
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
    memoire: () => [392, 523, 494, 659, 587, 784].forEach((f, i) => { tone(f, 0.9, 'sine', null, 0.05, i * 0.24); tone(f / 2, 1.1, 'triangle', null, 0.02, i * 0.24); }),
    bips: () => [[880, 0.07], [1175, 0.16], [784, 0.07], [988, 0.07], [880, 0.07], [1319, 0.2]].forEach(([f, d], i) => tone(f, d, 'square', null, 0.018, i * 0.17)),
    file: () => { noise(0.3, 1800, 0.03); tone(392, 2.4, 'sine', 1568, 0.03); },
    monde: i => { const f = [523, 587, 659, 784, 1047][i]; tone(f, 0.7, 'sine', null, 0.055); tone(f * 2, 0.5, 'triangle', null, 0.02, 0.05); },
    navette: () => { noise(0.3, 1300, 0.03); tone(660, 0.5, 'sine', 330, 0.025); },
    saute: () => tone(420, 0.45, 'triangle', 1100, 0.05),
    bip: () => { tone(988, 0.08, 'square', null, 0.018); tone(1319, 0.14, 'square', null, 0.018, 0.12); },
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
    halo: () => { tone(98, 0.5, 'sine', 147, 0.05); tone(196, 0.4, 'sine', 294, 0.02, 0.04); },
    avale: () => { tone(420, 0.7, 'sine', 40, 0.08); tone(630, 0.6, 'triangle', 55, 0.03, 0.05); noise(0.3, 300, 0.05, 0.15); },
    bouton: () => { tone(880, 0.06, 'square', null, 0.03); tone(1320, 0.12, 'square', null, 0.025, 0.07); noise(0.35, 420, 0.05, 0.1); },
    bump: () => { tone(660, 0.1, 'triangle', 1240, 0.08); tone(1980, 0.08, 'sine', null, 0.03, 0.03); },
    piston: () => { noise(0.14, 1800, 0.045); tone(120, 0.12, 'square', 70, 0.03); },
    portail: () => { tone(300, 0.22, 'sine', 1200, 0.06); tone(900, 0.25, 'sine', 420, 0.04, 0.08); },
    pose: () => { tone(110, 0.22, 'triangle', 55, 0.1); noise(0.16, 420, 0.06); },
    cendre: () => { tone(150, 0.2, 'triangle', 60, 0.08); noise(0.15, 600, 0.06); },
    casse: () => { noise(0.1, 3200, 0.06); tone(1500, 0.09, 'triangle', 500, 0.04); },
    apparait: () => { tone(420, 0.1, 'sine', 880, 0.04); noise(0.06, 2600, 0.02); },
    change: g => { tone(g < 500 ? 330 : 220, 0.18, 'sine', g < 500 ? 520 : 150, 0.05); noise(0.12, 1800, 0.02); },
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
  let film = null;       // la cinématique de fin, quand elle joue
  if (BEAU) {
    document.documentElement.classList.add('beau');
    cv.width = W * K; cv.height = H * K; ctx.scale(K, K);
    Promise.all(['r-garock-loin', 'r-opaline-loin', 'r-ocre-loin', 'r-brasier-loin', 'r-givre-loin', 'colosse', 'garock', 'opaline', 'ocre', 'brasier', 'givre', 'roc'].map(n => { const i = new Image(); i.src = '../../art/' + n + '.webp'; return i.decode().then(() => { ART[n] = i; }).catch(() => {}); }))
      .then(() => { for (const k in FONDS_CARTE) delete FONDS_CARTE[k]; if (jeu) jeu.fond = fondNiveau(jeu.n, jeu.L, mondeOf(jeu.n)); });
  }
  function taille(w, h) { // changer la taille efface l'ardoise et remet le pinceau à zéro
    if (w === W && h === H) return; W = w; H = h; cv.width = W * K; cv.height = H * K; ctx.scale(K, K);
  }
  const feuille = () => { const c = document.createElement('canvas'); c.width = W * K; c.height = H * K; const g = c.getContext('2d'); if (K !== 1) g.scale(K, K); return [c, g]; };
  function decorPeint(g, i, fort) { // le monde, comme un vieux dessin au pastel sur l'ardoise : pâle, pour laisser lire la craie
    if (!BEAU) return;
    const astre = (n, x, y, r, a) => { if (!ART[n]) return; g.globalAlpha = a; g.drawImage(ART[n], x - r * 1.12, y - r * 1.12, r * 2.24, r * 2.24); };
    g.save();
    if (i === 5) { // on survole Colosse : son globe remplit le bas, ses anneaux passent devant
      astre('colosse', W * 0.62, H * 1.12, 330, fort * 1.3); astre('garock', W * 0.12, H * 0.16, 20, fort * 1.4); astre('opaline', W * 0.9, H * 0.13, 15, fort * 1.4);
      g.strokeStyle = '#ffdca8'; g.save(); g.translate(W * 0.62, H * 0.8); g.rotate(-0.13); for (let k = 0; k < 5; k++) { g.globalAlpha = fort * (k % 2 ? 0.35 : 0.6); g.lineWidth = 3 + k % 3 * 3; g.beginPath(); g.ellipse(0, 0, 430 + k * 24, 78 + k * 6, 0, 0, Math.PI); g.stroke(); } g.restore();
    } else if (i === 6) { // la station : une grande roue de métal, vue de près
      astre('colosse', W * 0.13, H * 0.2, 46, fort * 1.2); g.strokeStyle = '#bfe0ea'; g.save(); g.translate(W * 0.72, H * 0.62); g.globalAlpha = fort * 0.75;
      for (const [q, w] of [[270, 10], [244, 4], [92, 8], [74, 3]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, q, 0, Math.PI * 2); g.stroke(); }
      for (let k = 0; k < 6; k++) { g.save(); g.rotate(k * Math.PI / 3 + 0.2); g.lineWidth = 4; g.strokeRect(92, -13, 152, 26); g.lineWidth = 2; for (let u = 0; u < 5; u++) g.strokeRect(100 + u * 28, -7, 18, 14); g.restore(); }
      for (let k = 0; k < 30; k++) { const w = k * Math.PI / 15; g.fillStyle = k % 4 ? '#9fd6e6' : '#ffd98a'; g.fillRect(Math.cos(w) * 257 - 3, Math.sin(w) * 257 - 3, 6, 6); } g.restore();
    } else if (i === 7) { // les ruines de l'Aube : des arches brisées
      astre('opaline', W * 0.82, H * 0.17, 40, fort * 1.2); astre('garock', W * 0.17, H * 0.14, 18, fort * 1.3); g.fillStyle = '#e8dfae'; g.strokeStyle = '#e8dfae';
      for (const [x, l, h, brise] of [[60, 150, 250, 0], [290, 210, 330, 0], [590, 170, 270, 1], [800, 130, 210, 0]]) { const y = H - h, q = l * 0.17; g.globalAlpha = fort * 0.42;
        g.beginPath(); g.moveTo(x, H); g.lineTo(x, y + l / 2); g.arc(x + l / 2, y + l / 2, l / 2, Math.PI, brise ? Math.PI * 1.62 : Math.PI * 2); if (!brise) g.lineTo(x + l, H); else { g.lineTo(x + l * 0.6, y + q); }
        if (!brise) { g.lineTo(x + l - q, H); g.lineTo(x + l - q, y + l / 2); } g.arc(x + l / 2, y + l / 2, l / 2 - q, brise ? Math.PI * 1.6 : 0, Math.PI, true); g.lineTo(x + q, H); g.closePath(); g.fill();
        if (brise) g.fillRect(x + l - q, H - h * 0.4, q, h * 0.4);
        g.globalAlpha = fort * 0.7; g.lineWidth = 2; for (let u = 1; u < 6; u++) { const v = H - u * (h - l / 2) / 6; g.beginPath(); g.moveTo(x, v); g.lineTo(x + q, v); if (!brise) { g.moveTo(x + l - q, v); g.lineTo(x + l, v); } g.stroke(); } }
    } else if (i === 8) { // le Signal : le noir, une antenne au loin et ses ondes
      astre('garock', W * 0.13, H * 0.16, 16, fort); g.strokeStyle = '#7fe6f5'; g.lineCap = 'round';
      for (let k = 1; k < 9; k++) { g.globalAlpha = fort * 0.6 * (1 - k / 10); g.lineWidth = 3; g.beginPath(); g.arc(W * 0.78, H * 0.3, 34 * k, 0, Math.PI * 2); g.stroke(); }
      g.globalAlpha = fort * 1.1; g.lineWidth = 6; g.beginPath(); g.moveTo(W * 0.78, H * 0.3); g.lineTo(W * 0.78, H); g.stroke(); g.lineWidth = 3;
      for (let y = H * 0.4, l = 8; y < H; y += 40, l += 7) { g.beginPath(); g.moveTo(W * 0.78 - l, y + 40); g.lineTo(W * 0.78, y); g.lineTo(W * 0.78 + l, y + 40); g.stroke(); }
      g.fillStyle = '#dffaff'; g.beginPath(); g.arc(W * 0.78, H * 0.3, 9, 0, Math.PI * 2); g.fill();
    } else if (i === 9) { // le Brouillon : les mondes d'avant, mélangés et aux couleurs fausses
      g.filter = 'sepia(1) saturate(4) hue-rotate(-8deg)'; astre('garock', W * 0.8, H * 0.24, 86, fort * 1.5); g.filter = 'hue-rotate(150deg) saturate(2)'; astre('colosse', W * 0.16, H * 0.24, 58, fort * 1.5); g.filter = 'none';
      if (ART['r-ocre-loin']) { g.filter = 'hue-rotate(110deg) saturate(1.6)'; g.globalAlpha = fort * 1.2; g.drawImage(ART['r-ocre-loin'], 0, 0, 1350, 300, -60, H > W ? H - 270 : H * 0.5, 1215, 270); g.filter = 'none'; }
      const R = rnd(4242); g.lineWidth = 2; for (let k = 0; k < 7; k++) { g.globalAlpha = fort * 0.9; g.strokeStyle = ['#ffd94a', '#4fe0b0', '#ff8f5a'][k % 3]; let x = R() * W, y = R() * H * 0.6; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 9; q++) { x += 14; y += (q % 2 ? -1 : 1) * (12 + R() * 12); g.lineTo(x, y); } g.stroke(); }
    } else if (i === 1) astre('garock', W * 0.8, H * 0.24, 92, fort * 1.2); else if (i === 2) { astre('colosse', W * 0.2, H * 0.2, 70, fort * 1.2); astre('garock', W * 0.86, H * 0.14, 20, fort * 1.2); } else { astre('colosse', W * 0.84, H * 0.2, 62, fort * 1.2); astre('opaline', W * 0.16, H * 0.15, 17, fort * 1.2); }
    const r = ART[['r-garock-loin', 'r-opaline-loin', 'r-ocre-loin', 'r-brasier-loin', 'r-givre-loin', '-', '-', '-', '-', '-'][i] || 'r-garock-loin']; if (r) { g.globalAlpha = fort; g.drawImage(r, 0, 0, 1350, 300, -60, H > W ? H - 270 : H * 0.5, 1215, 270); }
    g.restore();
    const v = g.createRadialGradient(W / 2, H * 0.46, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(4,8,8,.5)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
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
    decorPeint(g, L.monde != null ? L.monde : Math.floor((n - 1) / 10), 0.2);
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

  function mode(m) { film = null; $('bPasser').classList.add('cache'); const s = $('cadre').classList.contains('secret') && m !== 'carte' ? ' secret' : ''; $('cadre').className = (m === 'carte' ? 'modeCarte' : 'modeNiveau') + s; }

  function showCarte(monde) {
    if (monde != null) carte.monde = monde;
    jeu = null; carte.survol = null;
    particules.length = 0;
    mode('carte'); taille(PH.W, PH.H); document.documentElement.classList.remove('debout');
    $('bilan').classList.add('cache');
    $('banniere').classList.remove('anim');
    let tot = 0; const ecl = nbEclats();
    for (let n = 1; n <= 100; n++) tot += starsOf(n);
    $('totalEtoiles').textContent = tot; $('totalEclats').textContent = ecl;
    const [nom, sous] = MONDES[carte.monde];
    $('surtitre').textContent = (TEL ? 'MONDE ' : 'MINI-JEU · LE TRAIT DE MUSKI · CARTE DU MONDE ') + (carte.monde + 1) + (TEL ? ' / 10' : '');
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
      const finis = m.niveaux.slice(0, 10).filter((_, i) => rec(carte.monde * 10 + i + 1).fini).length;
      note = finis === 10 ? 'Constellation révélée : ' + C.nom : 'Constellation à révéler : ' + finis + ' / 10 niveaux finis';
      if (carte.monde === 9 && finis === 10) note = rec(101).fini ? (TEL && tot < 300 ? 'Le premier trait est fini. Étoiles : ' + tot + ' / 300' : tot === 300 ? '300 étoiles, et le premier trait est fini. Il ne manque plus rien.' : 'La route de craie est ouverte. Avec les 300 étoiles, elle irait encore plus vite (' + tot + ' / 300).') : ecl === 100 ? 'Une vieille ardoise est apparue, à droite…' : C.nom + ' · avec les 100 Éclats, on verrait autre chose (' + ecl + ' / 100)';
    } else note = 'Ce monde arrive bientôt.';
    $('noteCarte').textContent = note + (TEST ? ' · mode test, rien n\'est sauvegardé' : '');
  }

  function startLevel(n, sansBanniere) {
    const L = levelOf(n); if (!L) return;
    if (!debout(n)) carte.monde = idMonde(n); $('cadre').classList.toggle('secret', n === 101);
    taille(L.W || PH.W, L.H || PH.H); document.documentElement.classList.toggle('debout', debout(n));
    const M = mondeOf(n);
    jeu = {
      n, L, M, P: new Partie(L), cur: null, bloque: false, recAff: null,
      fond: fondNiveau(n, L, M), trail: [], shake: 0, squash: 0, chocT: 0, burst: null, acc: 0, lastChalk: 0, vents: creeVents(L)
    };
    particules.length = 0; if (L.noir) prepareNoir(n);
    mode('niveau');
    $('bilan').classList.add('cache');
    $('surtitre').textContent = (n === 101 ? 'NIVEAU SECRET' : debout(n) ? 'NIVEAU ' + (n - 200) + ' / 20' : 'NIVEAU ' + n) + (debout(n) ? '' : (n % 10 === 0 ? ' · ÉPREUVE' : '') + ' · ' + M.nom.toUpperCase());
    $('titre').textContent = L.nom;
    hudKey = '';
    if (!sansBanniere) banniere(n, L.nom);
    refresh();
    msg(L.indice);   // après refresh : les boutons d'encre changent la place qui reste
  }

  function banniere(n, nom) {
    const b = $('banniere');
    b.querySelector('.n').textContent = n === 101 ? 'Niveau secret' : debout(n) ? 'Niveau ' + (n - 200) : 'Niveau ' + n + (n % 10 === 0 ? ' · Épreuve' : '');
    b.querySelector('.nom').textContent = nom;
    b.classList.remove('anim'); void b.offsetWidth; b.classList.add('anim');
    SND.ecrit();
  }

  // sur téléphone, pas de clavier : « (Espace) », « (Z) », « (touche 2, rose) »… disparaissent des textes
  const sansTouches = t => t.replace(/ \((?:Espace|[ZRM]|touche \d)\)/g, '').replace(/\(touche \d, /g, '(');
  function msg(t) {   // dans une petite fenêtre, une longue consigne se resserre au lieu d'être coupée
    if (TEL) { $('msg').textContent = sansTouches(t); if (TJ.surMsg) TJ.surMsg(); return; }
    $('msg').textContent = t; ajusteMsg();
  }
  function ajusteMsg() {
    if (TEL) return;
    const m = $('msg'); m.style.fontSize = '';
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
    ajusteMsg();   // le bouton Remonter prend de la place à la case du texte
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
    $('encres').classList.toggle('cache', !plusieurs); $('encres').classList.toggle('quatre', P.encres.length > 2);
    if (!plusieurs) return;
    for (const b of document.querySelectorAll('#encres button')) { b.classList.toggle('actif', b.dataset.e === P.encre); b.classList.toggle('cache', !P.encres.includes(b.dataset.e)); }
    const r = P.ressortsRestants();
    $('nbRessort').textContent = TEL && r !== Infinity ? Math.max(0, r) + ' restant' + (r > 1 ? 's' : '') : r === Infinity ? '×1,5' : '×1,5 · ' + Math.max(0, r) + ' restant' + (r > 1 ? 's' : '');
  }
  function retry() { if (jeu && jeu.P.phase === 'run' && jeu.P.retry()) refresh(); }
  function undo() { if (jeu && jeu.P.undo()) { msg('Trait gommé, encre rendue.'); refresh(); } }
  function resetLevel() { if (jeu) startLevel(jeu.n, true); }

  // Événements de la partie → messages, sons, effets, bilan
  function handleEvents() {
    const P = jeu.P, L = jeu.L, nb = (L.balises || []).length;
    for (const e of P.events) {
      switch (e.type) {
        case 'lacher': jeu.bloque = false; jeu.cause = null; jeu.trail.length = 0; SND.lacher(); msg(L.inkAvant === 0 ? (L.pousse ? 'Muski est en orbite. Dessine un trait sur sa route pour le libérer.' : 'Muski tombe… dessine vite !') : 'Muski tombe… Tu peux encore dessiner pour le rattraper.'); if (P.tous.length > 1) msg('C\'est parti pour ' + P.tous.length + ' Muski ! ' + (P.besoin < P.tous.length ? 'Il en faut ' + P.besoin + ' à l\'arrivée.' : 'Ils doivent tous arriver.')); break;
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
          SND.perdu(); msg(jeu.cause || (P.tous.length > 1 ? 'Il ne reste plus assez de Muski… ils reviennent.' : 'Muski est tombé… il revient.'));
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
        case 'avale': SND.avale(); jeu.cause = 'Le trou noir a avalé Muski : passe plus loin, ou plus vite.'; jeu.shake = Math.max(jeu.shake, 6); poussiere(e.data.x, e.data.y, 24, '#ffffff', 120); break;
        case 'soleil': SND.brule(); jeu.cause = 'Muski a touché l\'étoile brûlante !'; poussiere(P.muski.x, P.muski.y, 30, '#ff8a3d', 170); poussiere(P.muski.x, P.muski.y, 14, '#ffd166', 120); break;
        case 'debris': SND.clang(400); jeu.cause = 'Un débris de l\'anneau a frappé Muski : vise un trou.'; jeu.shake = Math.max(jeu.shake, 6); poussiere(P.muski.x, P.muski.y, 20, '#ecd2a8', 150); break;
        case 'tourneRond': msg('Muski tourne en rond. Dessine sur sa route pour le libérer, ou « Remonter » (M).'); break;
        case 'bouton': { SND.bouton(); const q = L.boutons[e.data]; poussiere(q.x, q.y, 14, '#8dffb0', 110); const tous = P.bT.every(x => x != null); msg(L.ordre ? (tous ? 'Dans l\'ordre ! La porte s\'ouvre.' : 'Bouton ' + (e.data + 1) + ' enfoncé. Au suivant !') : L.boutons.length > 1 && e.data ? 'L\'ascenseur démarre !' : 'La porte s\'ouvre !'); break; }
        case 'ordre': SND.fermee(); msg('Pas encore : le bouton ' + e.data + ' d\'abord.'); break;
        case 'bump': { SND.bump(); const q = L.bumpers[e.data]; jeu.shake = Math.max(jeu.shake, 3); poussiere((P.muski.x + q.x) / 2, (P.muski.y + q.y) / 2, 8, '#ffd98a', 120); break; }
        case 'portail': SND.portail(); jeu.trail.length = 0; poussiere(e.data.x0, e.data.y0, 14, '#6cc6ff', 120); poussiere(e.data.x1, e.data.y1, 14, '#ffb45c', 120); break;
        case 'pose': if (e.data.pts[0].y < H) { SND.pose(); jeu.shake = Math.max(jeu.shake, 4); for (let k = 0; k < e.data.pts.length; k += 6) poussiere(e.data.pts[k].x, e.data.pts[k].y, 2, '#d9a56a', 60); } break;
        case 'bascule': SND.cale(); msg('Le poids fait basculer la planche !'); break;
        case 'leger': msg('Pas assez lourd pour la bascule : il faut un trait lourd plus long.'); break;
        case 'envole': jeu.cause = 'Muski est tombé… vers le haut !'; break;
        case 'chauffe': SND.chauffe(); msg('La craie de la zone chaude se met à fondre !'); break;
        case 'fondu': {
          SND.fondu();
          for (const s of P.strokes) if (s.encre !== 'refractaire') s.pts.forEach((q, i) => { if (i % 4 === 0 && P.zoneChaude(q.x, q.y) === e.data) poussiere(q.x, q.y, 2, '#ff9a55', 40); });
          break;
        }
        case 'plusTrait': SND.refus(); msg('Un seul trait permis ici. Gomme-le (Z) pour en refaire un.'); break;
        case 'unPerdu': SND.perdu(); msg('Un Muski est tombé ! Il en reste assez pour finir.'); break;
        case 'unArrive': { const q = e.data.goal; SND.balise(); poussiere(q.x, q.y, 18, '#bff3ff', 130); msg('Muski arrivés : ' + P.arrives + ' / ' + P.besoin + '.'); break; }
        case 'tropTot': SND.fermee(); jeu.cause = 'Le Muski 2 est arrivé avant le 1 : il faut respecter l\'ordre.'; break;
        case 'casse': SND.casse(); e.data.pts.forEach((q, i) => { if (i % 3 === 0) poussiere(q.x, q.y, 2, '#ffffff', 60); }); break;
        case 'apparait': SND.apparait(); e.data.pts.forEach((q, i) => { if (i % 5 === 0) poussiere(q.x, q.y, 1, '#bff3ff', 40); }); break;
        case 'change': SND.change(e.data.g || 900); break;
        case 'gagne': win(e.data); break;
      }
    }
    if (P.events.length) { P.events.length = 0; refresh(); }
  }

  // Les mots du bilan sur téléphone : rien sur la base ni les navettes, et un rappel discret du PC à la fin de chaque monde
  function motTel(n, old, et0, nbE) {
    if (n === 220) return 'C\'était le dernier. Muski a quelque chose à te montrer…';
    if (debout(n)) return n === 210 && !old.fini ? 'Déjà la moitié ! Au bout du niveau 20, une surprise.' : '';
    if (et0 < 300 && nbEtoiles() === 300 && rec(101).fini) return '300 étoiles, et le premier trait est fini. Il ne manque plus rien. Bip !';
    if (n === 101) return 'Bip… biip. Quelqu\'un l\'avait commencé. On l\'a fini. Bip.';
    if (nbE < 100 && nbEclats() === 100) return 'Les 100 Éclats du Signal sont réunis. Une vieille ardoise est apparue sur la carte du monde 10…';
    return n % 10 === 0 && !old.fini ? 'Monde fini ! Muski t\'attend aussi sur PC : muski.eu' : '';
  }

  function win(res) {
    const n = jeu.n; if (n === 101) SND.memoire(); else SND.gagne();
    const nbE = nbEclats(), et0 = nbEtoiles(), old = rec(n), L = jeu.L;
    jeu.burst = { x: L.goal.x, y: L.goal.y, t: 0 };
    poussiere(L.goal.x, L.goal.y, 50, '#ffe08a', 260); poussiere(L.goal.x, L.goal.y, 30, '#bff3ff', 200);
    const neu = { fini: true, eco: !!(old.eco || res.eco), eclat: !!(old.eclat || res.eclat), unique: !!(old.unique || res.unique) };
    neu.best = old.best != null ? Math.min(old.best, res.used) : res.used;
    SAVE.niv[n] = neu; persist();
    jeu.recAff = old;                // les étoiles du haut se mettent à jour quand celles du bilan y arrivent
    const items = n === 101 ? [{ on: true, nouveau: !old.fini, txt: 'Finir le trait de l\'Aube' }] : [
      { on: true, nouveau: !old.fini, txt: 'Arriver à la balise' },
      { on: res.eco || !!old.eco, nouveau: res.eco && !old.eco, txt: `Économiser la craie : ${res.used} utilisée, seuil ${L.seuil}` },
      { on: res.eclat || !!old.eclat, nouveau: res.eclat && !old.eclat, txt: res.eclat ? 'L\'Éclat du Signal, trouvé' : 'L\'Éclat du Signal' + (old.eclat ? ' (déjà trouvé)' : ', pas trouvé cette fois') }
    ];
    $('bilanListe').innerHTML = items.map(it => `<li class="${it.on ? 'on' : 'off'}"><span class="gros">★</span>${it.txt}${it.nouveau ? '<span class="nouveau">nouveau</span>' : ''}</li>`).join('');
    $('bilanTitre').textContent = (n === 101 ? 'NIVEAU SECRET' : 'NIVEAU ' + (debout(n) ? n - 200 : n)) + ' · ' + L.nom.toUpperCase() + ' · BILAN';
    $('bilanBadge').classList.toggle('cache', !res.unique || n === 101);
    const mot = TEL ? motTel(n, old, et0, nbE) : et0 < 300 && nbEtoiles() === 300 && rec(101).fini ? '300 étoiles ! La route de craie accélère : tes navettes vont 25 % plus vite. Va voir ton ami de craie…' : n === 101 ? 'Bip… biip. Quelqu\'un l\'avait commencé. On l\'a fini. Bip.' : nbE < 100 && nbEclats() === 100 ? 'Les 100 Éclats du Signal sont réunis. Une vieille ardoise est apparue sur la carte du monde 10…' : n === 100 && !old.fini ? 'Un morceau de craie t\'attend dans la vitrine de Muski, à la base.' : '';
    $('bilanMot').textContent = mot; $('bilanMot').classList.toggle('cache', !mot); $('bilanMot').classList.toggle('muski', n === 101);
    $('bSuivant').classList.toggle('cache', n !== 220 && !(levelOf(n + 1) && unlocked(n + 1)));
    $('bSuivant').textContent = n === 220 ? 'La suite ›' : 'Niveau suivant'; $('bBilanNiveaux').textContent = debout(n) ? 'Niveaux' : 'Carte';
    msg(n === 101 ? 'Le trait de l\'Aube est entier. Merci d\'avoir joué jusqu\'ici.' : (n === 100 ? 'La grande balise est allumée. Tu es arrivé au bout du trait ! ' : '') + 'Record de craie sur ce niveau : ' + neu.best + '.');
    $('bFin').classList.toggle('cache', n !== 101);
    const j = jeu, montre = () => {
      if (jeu !== j || j.P.phase !== 'won') return;
      if (n === 101) setTimeout(() => { if (jeu === j) SND.bips(); }, 700);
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
    };
    // 101 : le temps de voir le trait entier s'allumer, puis la cinématique de fin la première fois
    setTimeout(() => { if (jeu !== j || j.P.phase !== 'won') return; const max = () => { if (rec(101).fini && nbEtoiles() === 300 && !SAVE.maxVue) lanceFilm(montre, true); else montre(); }; if (n === 101 && !SAVE.finVue) lanceFilm(max); else max(); }, n === 101 ? 2900 : rec(101).fini && nbEtoiles() === 300 && !SAVE.maxVue ? 1500 : 900);
  }

  // ----- La cinématique de fin (fin.js) : elle remplace l'image du niveau, puis rend la main au bilan -----
  function lanceFilm(apres, max) {   // max : la cinématique des 300 étoiles
    const L = levelOf(101), t = [...L.ancien[0], ...L.solution.traits[0], ...L.ancien[1]];
    film = { f: max ? TRAIT_FIN.MAX : TRAIT_FIN, max, t: 0, son: 0, apres, o: { craie, POLICE, trait: t, art: ART, muski: miniMuski } };
    $('bilan').classList.add('cache'); $('bPasser').classList.remove('cache'); $('cadre').classList.add('film');
  }
  function finFilm() {
    if (!film) return; const f = film; film = null;
    $('bPasser').classList.add('cache'); $('cadre').classList.remove('film');
    const vu = f.max ? 'maxVue' : 'finVue'; if (!SAVE[vu]) { SAVE[vu] = true; persist(); }
    f.apres();
  }
  function imageFilm(dt) {
    film.t += dt; const S = film.f.SONS;
    while (film.son < S.length && film.t >= S[film.son][0]) { const n = S[film.son++][1], m = /^monde(\d)/.exec(n); if (m) SND.monde(+m[1]); else SND[n](); }
    if (film.t >= film.f.DUREE) { finFilm(); return; }
    film.f.dessine(ctx, film.t, film.o);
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
  const ARDOISE = [785, 300];   // le niveau secret, sur la carte du monde 10
  function niveauSous(p) {
    const C = CONSTELLATIONS[carte.monde]; if (!C || !data(carte.monde)) return null;
    if (carte.monde === 9 && unlocked(101) && Math.abs(p.x - ARDOISE[0]) < 36 && Math.abs(p.y - ARDOISE[1]) < 34) return 101;
    let best = null, d0 = TEL ? 48 : 30;   // un doigt vise moins bien qu'une souris
    C.pts.forEach(([x, y], i) => {
      const n = carte.monde * 10 + i + 1, d = Math.hypot(p.x - x, p.y - y);
      if (d < d0 && unlocked(n) && levelOf(n)) { d0 = d; best = n; }
    });
    return best;
  }
  let doigt = null;                  // le doigt (ou la souris) qui dessine
  cv.addEventListener('pointerdown', e => {
    ac();
    if (!jeu) { const n = niveauSous(pos(e)); if (n) startLevel(n); return; }
    if (jeu.P.phase === 'won' || jeu.cur) return;   // un deuxième doigt posé pendant un trait ne compte pas
    const p = pos(e); doigt = e.pointerId;
    jeu.cur = jeu.P.begin(p.x, p.y);
    if (jeu.cur) cv.setPointerCapture(e.pointerId); else if (!jeu.P.events.length) SND.refus();
  });
  cv.addEventListener('pointermove', e => {
    if (!jeu) { carte.survol = niveauSous(pos(e)); cv.classList.toggle('survol', !!carte.survol); return; }
    if (!jeu.cur || e.pointerId !== doigt) return;
    const before = jeu.cur.pts.length;
    jeu.P.extend(jeu.cur, pos(e));
    if (jeu.cur.pts.length > before) {
      const q = jeu.cur.pts[jeu.cur.pts.length - 1];
      if (Math.random() < 0.6) particules.push({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 30, vy: 10 + Math.random() * 30, vie: 0.6, t: 0, col: '#ffffff', s: 1.5 + Math.random() * 1.5 });
      const now = performance.now();
      if (now - jeu.lastChalk > 45) { SND.craie(); jeu.lastChalk = now; }
    }
    if (jeu.cur.blocked && !jeu.cur.warned) { jeu.cur.warned = true; SND.refus(); if (jeu.cur.why === 'obstacle') msg('Le trait s\'arrête : on ne dessine ni dans la roche, ni sur la rouille (zone violette)' + (jeu.L.lave || jeu.L.montee ? ', ni dans la lave' : '') + (jeu.L.pieces || jeu.L.tapis || jeu.L.portails || jeu.L.bascules ? ', ni sur les machines' : '') + ', ni sur Muski.'); }
  });
  const endStroke = e => { if (!jeu || !jeu.cur || e.pointerId !== doigt) return; jeu.P.end(jeu.cur); jeu.cur = null; refresh(); };
  cv.addEventListener('pointerup', endStroke);
  cv.addEventListener('pointercancel', endStroke);
  cv.addEventListener('pointerleave', () => { if (!jeu) { carte.survol = null; cv.classList.remove('survol'); } });

  $('bGo').onclick = () => { ac(); release(); };
  for (const b of document.querySelectorAll('#encres button')) b.onclick = () => { ac(); choisirEncre(b.dataset.e); };
  $('bRetry').onclick = retry;
  $('bUndo').onclick = undo;
  $('bReset').onclick = resetLevel;
  const versNiveaux = () => { if (jeu && debout(jeu.n) && TJ.surListe) TJ.surListe(); else showCarte(); };
  $('bNiveaux').onclick = $('bBilanNiveaux').onclick = versNiveaux;
  $('bRejouer').onclick = resetLevel;
  $('bPasser').onclick = finFilm;
  $('bFin').onclick = () => { if (jeu) { const b = () => $('bilan').classList.remove('cache'); lanceFilm(nbEtoiles() === 300 ? () => lanceFilm(b, true) : b); } };
  $('bSuivant').onclick = () => { if (jeu && jeu.n === 220) { if (TJ.surFin) TJ.surFin(); } else if (jeu && levelOf(jeu.n + 1)) startLevel(jeu.n + 1); };
  $('bPrec').onclick = () => { if (carte.monde > 0) showCarte(carte.monde - 1); };
  $('bSuiv').onclick = () => { if (carte.monde < MONDES.length - 1) showCarte(carte.monde + 1); };
  function prochainNiveau() {
    const m = data(carte.monde); if (!m) return null;
    for (let i = 0; i < m.niveaux.length; i++) { const n = carte.monde * 10 + i + 1; if (unlocked(n) && !rec(n).fini) return n; }
    return null;
  }
  document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (film) { if (e.code === 'Space' || k === 'enter' || k === 'escape') { e.preventDefault(); finFilm(); } return; }
    if (!jeu) {
      if (k === 'arrowleft') $('bPrec').click();
      else if (k === 'arrowright') $('bSuiv').click();
      else if (k === 'enter') { const n = prochainNiveau() || (unlocked(carte.monde * 10 + 1) && levelOf(carte.monde * 10 + 1) ? carte.monde * 10 + 1 : null); if (n) startLevel(n); }
      return;
    }
    if (e.code === 'Space') { e.preventDefault(); ac(); release(); }
    else if (k === '1' || k === '&') choisirEncre(jeu.P.encres[0]);
    else if (k === '2' || k === 'é') choisirEncre(jeu.P.encres[1]);
    else if (k === '3' || k === '"') choisirEncre(jeu.P.encres[2]);
    else if (k === '4' || k === '\'') choisirEncre(jeu.P.encres[3]);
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
    const { L, P } = jeu, a = L.goal.a;
    if (P.tous.some(m => m.goal !== L.goal)) { P.tous.forEach((m, i) => dessinDrapeau(now, m.goal, COUL_MUSKI[i])); return; }    // à chacun sa balise                                                  // Colosse : le drapeau se dresse loin de l'astre
    if (!a) { dessinDrapeau(now, L.goal); return; }
    ctx.save(); ctx.translate(L.goal.x, L.goal.y); ctx.rotate(a); dessinDrapeau(now, { x: 0, y: 0, r: L.goal.r }); ctx.restore();
  }
  const COUL_MUSKI = ['#6fe3ff', '#ffb04a', '#8dffb0'];
  function dessinDrapeau(now, gl, col) {
    const { L, P } = jeu;
    const ouverte = P.allumees.every(Boolean), won = P.phase === 'won', pulse = 0.5 + 0.5 * Math.sin(now / 300);
    ctx.save(); ctx.setLineDash([7, 7]); ctx.lineWidth = 2;
    ctx.strokeStyle = craie(ouverte ? col || '#9fe8ff' : '#7d8781'); ctx.globalAlpha = ouverte ? 0.55 + 0.3 * pulse : 0.45;
    ctx.beginPath(); ctx.arc(gl.x, gl.y, gl.r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    if (ouverte) { ctx.fillStyle = `rgba(120,230,255,${won ? 0.25 : 0.05 + 0.06 * pulse})`; ctx.beginPath(); ctx.arc(gl.x, gl.y, gl.r, 0, Math.PI * 2); ctx.fill(); }
    // le mât et la lampe
    const mx = gl.x + gl.r - 8;
    ctx.strokeStyle = craie('#e6e9e4'); ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(mx, gl.y + 22); ctx.lineTo(mx, gl.y - 32); ctx.moveTo(mx - 9, gl.y + 22); ctx.lineTo(mx + 9, gl.y + 22); ctx.stroke();
    if (ouverte) {
      ctx.save(); ctx.shadowColor = '#6fe3ff'; ctx.shadowBlur = won ? 30 : 12 + 8 * pulse; ctx.fillStyle = col || '#c4f4ff';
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

  // Le vieux trait de l'Aube : craie ambre passée, à demi effacée ; il s'illumine d'un bout à l'autre quand il est fini
  function dessinAncien(now) {
    const { L, P } = jeu, won = P.phase === 'won';
    if (won && !jeu.tFin) jeu.tFin = now;
    const u = won ? Math.min(1, (now - jeu.tFin) / 1500) : 0, ligne = (pts, col, w, a, d) => { ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(d || []); ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); };
    ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
    for (const p of L.ancien) { ligne(p, craie('#d9a860'), PH.inkR * 2, 0.8); ligne(p, 'rgba(24,32,29,.55)', PH.inkR * 1.1, 0.7, [3, 11, 1, 17]); ligne(p, craie('#ffe6b0'), PH.inkR * 0.7, 0.5, [14, 9]); }
    if (u > 0) {
      const t = [L.ancien[0], ...P.strokes.map(s => { const p = s.pts.map(q => [q.x, q.y]); return p[0][0] > p[p.length - 1][0] ? p.reverse() : p; }), ...L.ancien.slice(1)].flat(), k = t.slice(0, Math.max(2, Math.ceil(t.length * u)));
      ctx.shadowColor = '#ffc766'; ctx.shadowBlur = 22; ligne(k, '#ffe2a0', PH.inkR * 2, 1); ctx.shadowBlur = 0; ligne(k, '#fffaf0', PH.inkR * 0.8, 0.9);
    }
    ctx.restore();
  }
  // L'ardoise de l'Aube, posée près de la balise : une petite boule, un trait, une signature
  function dessinVieilleArdoise() {
    const g = jeu.L.goal; ctx.save(); ctx.translate(g.x - 8, g.y + 92); ctx.rotate(-0.05); ctx.lineCap = 'round';
    ctx.fillStyle = '#141c19'; ctx.beginPath(); ctx.roundRect(-36, -26, 72, 52, 4); ctx.fill(); ctx.strokeStyle = '#a8794a'; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = craie('#ffd98a'); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-26, -10); ctx.quadraticCurveTo(-12, 12, 4, 2); ctx.quadraticCurveTo(14, -4, 26, 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(-19, -13, 5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd98a'; ctx.font = '13px ' + POLICE; ctx.textAlign = 'right'; ctx.fillText('l\'Aube', 27, 19); ctx.restore();
  }
  function dessinTraits() {
    const { P } = jeu;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const trace = (pts, col) => {
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.strokeStyle = craie(col); ctx.lineWidth = PH.inkR * 2; ctx.stroke();
      ctx.globalAlpha = 0.55; ctx.strokeStyle = craie('#ffffff'); ctx.lineWidth = PH.inkR * 0.9; ctx.stroke(); ctx.globalAlpha = 1;
    };
    const COUL = { normale: '#eef3ff', ressort: '#ff8fcf', refractaire: '#8fa6b4', glace: '#6cc6ff', aimant: '#ffd23f', lourde: '#c98a4e' };
    const reflet = (segs, a) => { ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = craie('#8fe6f2'); ctx.lineWidth = PH.inkR * 2; ctx.beginPath(); for (const q of segs) { ctx.moveTo(q[0], q[1]); ctx.lineTo(q[2], q[3]); } ctx.stroke(); ctx.restore(); };
    for (const s of P.strokes) {
      if (s.casse) continue;                                                              // craie fragile, déjà brisée
      if (s.mir) reflet(s.mir, 0.7);
      if (jeu.L.invisible && P.phase !== 'won') {                                         // l'encre s'efface dès qu'elle est posée
        s.vu = s.vu || performance.now(); const u = 1 - (performance.now() - s.vu) / 700; if (u <= 0) continue;
        ctx.save(); ctx.globalAlpha = u * 0.8; ctx.strokeStyle = craie('#eef3ff'); ctx.lineWidth = PH.inkR * 2; ctx.beginPath(); s.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); ctx.restore(); continue;
      }
      if (s.pret != null) {                                                               // brouillage : pas encore solide
        const u = Math.max(0, Math.min(1, 1 - (s.pret - P.t) / jeu.L.retard));
        ctx.save(); ctx.globalAlpha = 0.25 + 0.35 * u; ctx.setLineDash([2, 13 - 6 * u]); ctx.strokeStyle = craie('#bff3ff'); ctx.lineWidth = PH.inkR * 1.6; ctx.beginPath(); s.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); ctx.restore(); continue;
      }
      if (jeu.L.chaud && s.encre !== 'refractaire') { traitChaud(s, trace, COUL); continue; } trace(s.pts, COUL[s.encre] || COUL.normale); if (s.encre === 'ressort') ressortMarques(s.pts); if (s.encre === 'refractaire') refractaireMarques(s.pts); if (s.encre === 'glace') glaceMarques(s.pts); if (s.encre === 'aimant') aimantMarques(s.pts); if (s.encre === 'lourde') lourdeMarques(s.pts); }
    if (jeu.L.fragile) { ctx.strokeStyle = 'rgba(40,52,60,.8)'; ctx.lineWidth = 1.4; for (const s of P.strokes) if (!s.casse) for (let i = 2; i < s.pts.length - 1; i += 3) { const p = s.pts[i], k = i % 2 ? 1 : -1; ctx.beginPath(); ctx.moveTo(p.x - 4, p.y - 5 * k); ctx.lineTo(p.x + 1, p.y); ctx.lineTo(p.x - 1, p.y + 2 * k); ctx.lineTo(p.x + 4, p.y + 5 * k); ctx.stroke(); } }
    if (jeu.cur && jeu.L.miroir) { const X = 2 * jeu.L.miroir, q = jeu.cur.pts; reflet(q.slice(1).map((p, i) => [X - q[i].x, q[i].y, X - p.x, p.y]), 0.35); }
    if (jeu.cur && jeu.cur.pts.length > 1) trace(jeu.cur.pts, jeu.cur.blocked ? '#ff9a8a' : jeu.cur.encre === 'ressort' ? '#ffb3de' : jeu.cur.encre === 'refractaire' ? '#b4c8d4' : jeu.cur.encre === 'glace' ? '#a6deff' : jeu.cur.encre === 'aimant' ? '#ffe68a' : jeu.cur.encre === 'lourde' ? '#e0a970' : '#ffffff');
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
  // craie aimantée : des ondes courtes des deux côtés, qui battent doucement
  function aimantMarques(pts) {
    const k = 0.5 + 0.5 * Math.sin(performance.now() / 260);
    ctx.strokeStyle = `rgba(255,232,140,${0.35 + 0.45 * k})`; ctx.lineWidth = 1.8;
    for (let i = 3; i < pts.length - 1; i += 6) {
      const a = pts[i - 1], b = pts[i + 1], w = Math.atan2(b.y - a.y, b.x - a.x), p = pts[i], d = 9 + 3 * k;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(p.x, p.y, d, w + s * Math.PI / 2 - 0.5, w + s * Math.PI / 2 + 0.5); ctx.stroke(); }
    }
    ctx.fillStyle = '#d8402f'; for (const p of [pts[0], pts[pts.length - 1]]) { ctx.beginPath(); ctx.arc(p.x, p.y, PH.inkR, 0, Math.PI * 2); ctx.fill(); }
  }
  // craie lourde : des rivets sombres
  function lourdeMarques(pts) {
    ctx.fillStyle = 'rgba(48,26,8,.85)'; for (let i = 2; i < pts.length; i += 4) { ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y, 2, 0, Math.PI * 2); ctx.fill(); }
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
    const P = jeu.P, seul = P.tous.length === 1, vus = {};
    if (seul) { unMuski(P.muski); jeu.chocT = Math.max(0, jeu.chocT - dt); return; }
    for (const m of P.tous) {
      if (m.fin === 'arrive' || m.fin === 'perdu' && !(P.phase === 'lost' && m === P.muski)) continue;
      const attend = P.phase === 'draw' || P.phase === 'run' && P.t < m.t0, k = m.x + ',' + m.y;
      if (attend) { if (vus[k]) { vus[k].n++; continue; } vus[k] = { m, n: 1 }; }
      unMuski(m);
    }
    ctx.textAlign = 'center'; ctx.font = 'bold 17px ' + POLICE; ctx.fillStyle = '#ffe08a';
    for (const k in vus) if (vus[k].n > 1) ctx.fillText('×' + vus[k].n, vus[k].m.x + 48, vus[k].m.y - 4);          // combien attendent encore dans cette trappe
    if (jeu.L.tour) for (const m of P.tous) if (!m.fin) ctx.fillText(String(m.i + 1), m.x + (m.i ? -30 : 30), m.y + 6);    // l'ordre d'arrivée
    // les arrivés se rangent au-dessus de leur balise
    const rang = new Map(); for (const m of P.tous) if (m.fin === 'arrive') { const n = rang.get(m.goal) || 0; rang.set(m.goal, n + 1); miniMuski(m.goal.x - m.goal.r + 8 + n * 24, m.goal.y - m.goal.r - 14, 10); }
    if (P.besoin < P.tous.length || P.tous.length > 2) { const q = jeu.L.goal; ctx.fillStyle = '#bff3ff'; ctx.fillText(P.arrives + ' / ' + P.besoin, q.x - 6, q.y + q.r + 20); }
    ctx.textAlign = 'left'; jeu.chocT = Math.max(0, jeu.chocT - dt);
  }
  function unMuski(m) {
    const r = m.r, P = jeu.P, trail = jeu.trail.filter(q => q.i === m.i);
    if (m.goal !== jeu.L.goal || P.tous.some(q => q.goal !== jeu.L.goal)) { ctx.strokeStyle = COUL_MUSKI[m.i]; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(m.x, m.y, r + 4, 0, Math.PI * 2); ctx.stroke(); }
    // traînée de craie derrière lui
    trail.forEach((q, i) => {
      const k = i / trail.length;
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
  }

  // ----- Le Signal : le noir. On voit autour de Muski, des traits et des balises allumées ; le décor déjà vu reste visible. -----
  const NOIR = { n: 0, vu: null, couche: null, lampe: null };
  function prepareNoir(n) {
    const toile = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    if (!NOIR.vu) {
      NOIR.vu = toile(W, H); NOIR.couche = toile(W, H); NOIR.lampe = toile(256, 256);
      const g = NOIR.lampe.getContext('2d'), d = g.createRadialGradient(128, 128, 20, 128, 128, 128); d.addColorStop(0, '#fff'); d.addColorStop(0.55, 'rgba(255,255,255,.85)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 256, 256);
    }
    if (NOIR.n !== n) { NOIR.n = n; NOIR.vu.getContext('2d').clearRect(0, 0, W, H); }       // en recommençant le même niveau, ce qui a été vu reste vu
  }
  function dessinNoir(now) {
    const { L, P } = jeu, lum = [], g = NOIR.couche.getContext('2d'), v = NOIR.vu.getContext('2d');
    for (const m of P.tous) if (!m.fin) lum.push([m.x, m.y, 150]);
    for (const s of P.strokes) for (let i = 0; i < s.pts.length; i += 4) lum.push([s.pts[i].x, s.pts[i].y, 62]);
    if (jeu.cur) { const q = jeu.cur.pts; for (let i = 0; i < q.length; i += 4) lum.push([q[i].x, q[i].y, 62]); lum.push([q[q.length - 1].x, q[q.length - 1].y, 70]); }
    (L.balises || []).forEach((b, i) => lum.push([b.x, b.y, P.allumees[i] ? 230 : 44]));
    lum.push([L.goal.x, L.goal.y, 95]); if (L.eclat) lum.push([L.eclat.x, L.eclat.y, 36]);
    const pose = (c, [x, y, q], a) => { c.globalAlpha = a; c.drawImage(NOIR.lampe, x - q, y - q, q * 2, q * 2); };
    // la mémoire : chaque lumière n'y est posée qu'une fois (sinon son bord devient dur)
    const M = jeu.memo = jeu.memo || { m: {}, s: new Set(), b: {} };
    for (const m of P.tous) { const q = M.m[m.i]; if (!m.fin && (!q || Math.hypot(q.x - m.x, q.y - m.y) > 22)) { M.m[m.i] = { x: m.x, y: m.y }; pose(v, [m.x, m.y, 140], 0.45); } }
    for (const s of P.strokes) if (!M.s.has(s)) { M.s.add(s); for (let i = 0; i < s.pts.length; i += 5) pose(v, [s.pts[i].x, s.pts[i].y, 66], 0.5); }
    (L.balises || []).forEach((b, i) => { if (P.allumees[i] && !M.b[i]) { M.b[i] = 1; pose(v, [b.x, b.y, 230], 1); } });
    jeu.clair = P.phase === 'won' ? Math.min(0.75, (jeu.clair || 0) + 0.02) : 0;           // à l'arrivée, tout s'éclaire
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(3,7,12,' + (0.97 - jeu.clair) + ')'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.72; g.drawImage(NOIR.vu, 0, 0); for (const l of lum) pose(g, l, 1);
    ctx.drawImage(NOIR.couche, 0, 0);
    ctx.save(); ctx.strokeStyle = '#6fe3ff'; ctx.lineWidth = 2;                               // le Signal : des ondes qui partent de la balise d'arrivée
    for (let k = 0; k < 3; k++) { const u = (now / 3800 + k / 3) % 1; ctx.globalAlpha = 0.16 * (1 - u); ctx.beginPath(); ctx.arc(L.goal.x, L.goal.y, 40 + u * 320, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
  // ----- Le miroir : l'axe où le trait se recopie -----
  function dessinMiroir(now) {
    const x = jeu.L.miroir; ctx.save(); ctx.strokeStyle = 'rgba(143,230,242,.7)'; ctx.lineWidth = 2.5; ctx.setLineDash([12, 10]); ctx.lineDashOffset = -now / 60; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(143,230,242,.75)'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + k * 8, 26); ctx.lineTo(x + k * 22, 18); ctx.lineTo(x + k * 22, 34); ctx.closePath(); ctx.fill(); } ctx.restore();
  }
  // ----- Le Brouillon : la physique du moment (et la suite), et le vent quand il souffle -----
  function dessinChange(now) {
    const { L, P } = jeu, C = L.change, k = P.etat, tot = C.reduce((a, q) => a + q.d, 0), x0 = L.changeX || 480; let u = P.phase === 'draw' ? 0 : P.t % tot; for (let i = 0; i < k; i++) u -= C[i].d;
    ctx.save(); ctx.textAlign = 'center'; ctx.lineCap = ctx.lineJoin = 'round';
    C.forEach((q, i) => {
      const x = x0 + i * 100, on = i === k && P.phase !== 'draw', col = q.ax ? '#ffd94a' : (q.g || 900) < 500 ? '#8ff0d0' : '#ff9a6a'; ctx.globalAlpha = on ? 1 : 0.6;
      ctx.fillStyle = 'rgba(10,16,16,.8)'; ctx.beginPath(); ctx.roundRect(x, 12, 92, 46, 8); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = on ? 3 : 1.4; ctx.stroke();
      if (on) { ctx.fillStyle = col; ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.roundRect(x, 12, 92 * Math.max(0, Math.min(1, u / q.d)), 46, 8); ctx.fill(); ctx.globalAlpha = 1; }
      ctx.fillStyle = '#f1f4ef'; ctx.font = '15px ' + POLICE; ctx.fillText(q.ax ? 'Vent' : (q.g || 900) < 500 ? 'Léger' : 'Lourd', x + 54, 41);
      ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.save(); ctx.translate(x + 17, 35); if (q.ax) ctx.rotate(q.ax < 0 ? Math.PI / 2 : -Math.PI / 2); const l = q.ax || (q.g || 900) >= 500 ? 10 : 5; ctx.beginPath(); ctx.moveTo(0, -l); ctx.lineTo(0, l); ctx.moveTo(-5, l - 5); ctx.lineTo(0, l); ctx.lineTo(5, l - 5); ctx.stroke(); ctx.restore();
    });
    const ax = P.phase === 'run' && C[k].ax; if (ax) { ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 2; for (let i = 0; i < 16; i++) { const y = 80 + i * 28, l = 40 + i % 4 * 18, x = ((i * 173 + now * Math.sign(ax) * 0.55) % (W + 120) + W + 120) % (W + 120) - 60; ctx.globalAlpha = 0.16 + i % 3 * 0.07; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y); ctx.stroke(); } }
    ctx.restore();
  }
  function dessinGresille(now) {   // quelques parasites, très légers
    const k = Math.floor(now / 90), R = rnd(k + 1), fort = k % 37 < 3 ? 1 : 0.4; ctx.save();
    for (let i = 0; i < 14; i++) { ctx.fillStyle = ['#ffd94a', '#4fe0b0', '#ffffff'][i % 3]; ctx.globalAlpha = 0.12 * fort + R() * 0.08; ctx.fillRect(R() * W, R() * H, 4 + R() * 26 * fort, 1.6); } ctx.restore();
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

  // ----- Colosse : les astres, l'anneau de débris, la flèche du bas -----
  const SOLS = [['#fff0d2', '#c99f6b', '#5a3d27'], ['#eef3f4', '#a9b4ba', '#444f58'], ['#ffdcc0', '#c97f58', '#552c1e'], ['#eef0d8', '#a8ab80', '#454a30']];
  function dessinAstres(now) {
    const { L, P } = jeu, t = P.phase === 'draw' ? 0 : P.t, m = P.muski, tour = Math.PI * 2; let dans = false;
    const pos = L.astres.map(a => TraitMoteur.posAstre(a, t)), faits = new Set();
    for (const a of L.astres) if (a.orb && !faits.has(a.orb.ray)) {                   // le chemin des lunes qui tournent
      faits.add(a.orb.ray); ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 9]); ctx.beginPath(); ctx.arc(a.orb.x, a.orb.y, a.orb.ray, 0, tour); ctx.stroke(); ctx.setLineDash([]);
    }
    L.astres.forEach((a, i) => {                                                      // les halos : dedans, le bas, c'est l'astre
      const { x, y } = pos[i], col = a.trou ? '190,215,235' : a.brulant ? '255,150,70' : '255,214,140', q = ctx.createRadialGradient(x, y, a.r, x, y, a.R);
      if (P.phase === 'run' && Math.hypot(m.x - x, m.y - y) < a.R * 0.93) dans = true;
      q.addColorStop(0, `rgba(${col},.26)`); q.addColorStop(0.75, `rgba(${col},.1)`); q.addColorStop(1, `rgba(${col},.03)`);
      ctx.fillStyle = q; ctx.beginPath(); ctx.arc(x, y, a.R, 0, tour); ctx.fill();
      ctx.strokeStyle = `rgba(${col},.6)`; ctx.lineWidth = 2; ctx.setLineDash([2, 8]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, a.R, 0, tour); ctx.stroke(); ctx.setLineDash([]);
      const nb = Math.round(a.R / 17), e = a.R - a.r - 16;                             // des chevrons qui tombent vers l'astre
      ctx.lineWidth = 2;
      for (let k = 0; k < nb; k++) {
        const u = (now / 2600 + k * 0.382) % 1, d = a.R - 8 - e * u, w = k * tour / nb + (a.trou ? u * 1.6 : 0);
        ctx.strokeStyle = `rgba(${col},${0.6 * Math.sin(u * Math.PI)})`;
        ctx.save(); ctx.translate(x + Math.cos(w) * d, y + Math.sin(w) * d); ctx.rotate(w); ctx.beginPath(); ctx.moveTo(4, -5); ctx.lineTo(-2, 0); ctx.lineTo(4, 5); ctx.stroke(); ctx.restore();
      }
    });
    L.astres.forEach((a, i) => {
      const { x, y } = pos[i], r = a.r;
      ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
      if (a.trou) {
        ctx.save(); ctx.shadowColor = '#dff1ff'; ctx.shadowBlur = 16; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, r, 0, tour); ctx.fill(); ctx.restore();
        for (let k = 0; k < 6; k++) { const w = now / (380 + k * 60) + k * 1.9, d = r + 3 + k * 3.2; ctx.strokeStyle = `rgba(${k % 2 ? '255,206,140' : '225,240,255'},${0.85 - k * 0.11})`; ctx.lineWidth = 2.6 - k * 0.25; ctx.beginPath(); ctx.arc(0, 0, d, w, w + 1.7); ctx.stroke(); }
      } else if (a.brulant) {
        ctx.save(); ctx.shadowColor = '#ff7a2a'; ctx.shadowBlur = 26 + 6 * Math.sin(now / 300); const q = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r); q.addColorStop(0, '#fff6d0'); q.addColorStop(0.45, '#ffc04d'); q.addColorStop(1, '#ee5a1c');
        ctx.fillStyle = q; ctx.beginPath(); ctx.arc(0, 0, r, 0, tour); ctx.fill(); ctx.restore();
        ctx.strokeStyle = craie('#ffcf7a'); ctx.lineWidth = 3;
        for (let k = 0; k < 14; k++) { const w = k * tour / 14 + now / 6000, l = 8 + 6 * Math.sin(now / 260 + k * 2.3); ctx.beginPath(); ctx.moveTo(Math.cos(w) * (r + 4), Math.sin(w) * (r + 4)); ctx.lineTo(Math.cos(w + 0.09) * (r + 5 + l), Math.sin(w + 0.09) * (r + 5 + l)); ctx.stroke(); }
      } else {
        const c = SOLS[(jeu.n + i) % SOLS.length], q = ctx.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.1, 0, 0, r * 1.05), R = rnd(jeu.n * 31 + i);
        q.addColorStop(0, c[0]); q.addColorStop(0.5, c[1]); q.addColorStop(1, c[2]);
        ctx.fillStyle = q; ctx.beginPath(); ctx.arc(0, 0, r, 0, tour); ctx.fill();
        ctx.save(); ctx.clip();
        for (let k = 0; k < 7; k++) { const w = R() * tour, d = Math.sqrt(R()) * r * 0.85, s = r * (0.08 + R() * 0.15); ctx.fillStyle = 'rgba(40,22,12,.26)'; ctx.beginPath(); ctx.arc(Math.cos(w) * d, Math.sin(w) * d, s, 0, tour); ctx.fill(); ctx.strokeStyle = 'rgba(255,245,225,.28)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(Math.cos(w) * d, Math.sin(w) * d, s, 0.4, 2.4); ctx.stroke(); }
        ctx.restore();
        ctx.strokeStyle = craie('#fff3da'); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, tour); ctx.stroke();
      }
      ctx.restore();
    });
    if (dans && !jeu.halo) SND.halo();                                                 // Muski entre dans un halo
    jeu.halo = dans;
  }
  function dessinDebris(now) {
    const { L, P } = jeu, t = P.phase === 'draw' ? 0 : P.t;
    for (const A of L.debris) {
      ctx.strokeStyle = 'rgba(255,120,90,.28)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 9]); ctx.beginPath(); ctx.arc(A.x, A.y, A.ray, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      TraitMoteur.debris(A, t).forEach((q, k) => {
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(t * 1.4 + k * 1.7); ctx.beginPath();
        for (let j = 0; j < 7; j++) { const w = j * Math.PI * 2 / 7, d = (A.r + 1) * (0.82 + 0.26 * ((j * 5 + k * 3) % 4) / 3); ctx.lineTo(Math.cos(w) * d, Math.sin(w) * d); }
        ctx.closePath(); ctx.fillStyle = '#8c4a35'; ctx.fill(); ctx.strokeStyle = craie('#ffb79a'); ctx.lineWidth = 2.4; ctx.stroke(); ctx.restore();
      });
      const s = Math.sign(A.per), u = now / 1000 % 1;                                   // le sens de rotation, dans les trous de l'anneau
      for (const k of A.vides || []) { const w = (A.ph || 0) + 2 * Math.PI * (t / A.per + (k + (u - 0.5) * 0.5 * s) / A.n); ctx.save(); ctx.translate(A.x + Math.cos(w) * A.ray, A.y + Math.sin(w) * A.ray); ctx.rotate(w + s * Math.PI / 2); ctx.strokeStyle = `rgba(255,200,175,${0.5 * Math.sin(u * Math.PI)})`; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-3, -4); ctx.lineTo(3, 0); ctx.lineTo(-3, 4); ctx.stroke(); ctx.restore(); }
    }
  }
  function dessinBas(now) {                                                            // la flèche qui montre où est le bas ; avant le lâcher, elle montre le tour complet
    const { L, P } = jeu, T = L.tourne, draw = P.phase === 'draw', d = T.delai || 0, a = TraitMoteur.angleBas(T, draw ? now / 1000 % (T.periode + d) : P.t), x = 760, y = 190, r = 74;
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.globalAlpha = draw ? 0.7 : 1;
    ctx.fillStyle = 'rgba(255,214,140,.08)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,140,.5)'; ctx.lineWidth = 2; ctx.setLineDash([2, 8]); ctx.stroke(); ctx.setLineDash([]);
    const b = Math.PI / 2, f = b - T.a * Math.PI / 180; ctx.strokeStyle = 'rgba(255,214,140,.35)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, r, Math.min(b, f), Math.max(b, f)); ctx.stroke();
    ctx.rotate(-a); ctx.strokeStyle = craie('#ffe0a0'); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, -r * 0.55); ctx.lineTo(0, r * 0.62); ctx.moveTo(-15, r * 0.34); ctx.lineTo(0, r * 0.62); ctx.lineTo(15, r * 0.34); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,236,205,.8)'; ctx.font = '18px ' + POLICE; ctx.textAlign = 'center'; ctx.fillText('Le bas', x, y + r + 24); ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(255,226,170,.4)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath();     // la poussière tombe dans ce sens
    for (let k = 0; k < 24; k++) { const u = (now / 2200 + k * 0.618) % 1, px = 390 + (k * 131) % 540, py = 30 + (k * 83) % 480, sx = Math.sin(a), sy = Math.cos(a), l = 7 * Math.sin(u * Math.PI); ctx.moveTo(px + sx * u * 60, py + sy * u * 60); ctx.lineTo(px + sx * (u * 60 + l), py + sy * (u * 60 + l)); }
    ctx.stroke();
  }

  // ----- La station de Zéro : tapis, portes, pistons, ascenseurs, boutons, bumpers -----
  const decale = (p, d, k) => p.map(c => [c[0] + d[0] * k, c[1] + d[1] * k]);
  function plaque(p, col, bord) { ctx.fillStyle = col; chemin(ctx, p); ctx.fill(); ctx.strokeStyle = craie(bord); ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke(); }
  function dessinTapis(now) {
    for (const q of jeu.L.tapis) {
      const [a, b] = q.p, l = Math.hypot(b[0] - a[0], b[1] - a[1]), w = Math.atan2(b[1] - a[1], b[0] - a[0]);
      plaque(q.p, '#26343c', '#cfe6ee');
      ctx.save(); chemin(ctx, q.p); ctx.clip(); ctx.translate(a[0], a[1]); ctx.rotate(w); if (Math.cos(w) < 0) ctx.scale(1, -1);
      ctx.strokeStyle = '#ffcf5c'; ctx.lineWidth = 3; ctx.lineCap = 'round'; const s = Math.sign(q.v), u = now / 1000 * q.v * 0.5 % 26;
      for (let x = u - 26; x < l + 26; x += 26) { ctx.beginPath(); ctx.moveTo(x - 4 * s, 6); ctx.lineTo(x + 3 * s, 12); ctx.lineTo(x - 4 * s, 18); ctx.stroke(); }
      ctx.restore();
    }
  }
  function dessinPieces() {
    const { L, P } = jeu, t = P.phase === 'draw' ? 0 : P.t;
    L.pieces.forEach((q, i) => {
      const tb = P.ouvre(q), k = TraitMoteur.avance(q, t, tb), p = decale(q.p, q.d, k), c = r => r.reduce((s, v) => [s[0] + v[0] / r.length, s[1] + v[1] / r.length], [0, 0]), m0 = c(q.p), n = Math.hypot(q.d[0], q.d[1]) || 1;
      ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 2; ctx.setLineDash([3, 9]);           // son chemin
      ctx.beginPath(); ctx.moveTo(m0[0], m0[1]); ctx.lineTo(m0[0] + q.d[0], m0[1] + q.d[1]); ctx.stroke(); ctx.setLineDash([]);
      if (q.mode !== 'porte' || q.duree) { ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]); chemin(ctx, decale(q.p, q.d, 1)); ctx.stroke(); ctx.setLineDash([]); }
      if (q.mode === 'piston') {                                                                       // la tige, sous la tête
        const m = c(p), b = Math.max(...p.map(v => v[1])); ctx.fillStyle = '#93a8b2'; ctx.fillRect(m[0] - 9, b - 4, 18, -q.d[1] * k + 6);
        jeu.pist = jeu.pist || []; const haut = k > 0.5 && P.phase === 'run'; if (haut && !jeu.pist[i]) SND.piston(); jeu.pist[i] = haut;
      }
      const porte = q.mode === 'porte' && !q.duree, ouv = tb != null;
      plaque(p, porte ? (ouv ? '#1f5a3a' : '#5a2620') : q.mode === 'piston' ? '#7a3a22' : '#2f4a58', porte ? (ouv ? '#8dffb0' : '#ff8d78') : q.mode === 'piston' ? '#ffb27a' : '#a8e4ff');
      ctx.save(); chemin(ctx, p); ctx.clip(); ctx.strokeStyle = porte ? 'rgba(255,220,120,.55)' : 'rgba(255,255,255,.22)'; ctx.lineWidth = 6;                // bandes de sécurité
      const xs = p.map(v => v[0]), ys = p.map(v => v[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), h = Math.min(porte ? 1e3 : 16, y1 - y0);
      for (let x = x0 - (y1 - y0); x < x1 + (y1 - y0); x += 18) { ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x + (y1 - y0), y0); ctx.stroke(); }
      ctx.restore();
    });
  }
  function dessinBoutons(now) {
    const { L, P } = jeu;
    L.boutons.forEach((q, i) => {
      const on = P.bT[i] != null, k = 0.5 + 0.5 * Math.sin(now / 240 + i);
      ctx.save(); ctx.translate(q.x, q.y); ctx.shadowColor = on ? '#5dff9a' : '#ff5c46'; ctx.shadowBlur = on ? 10 : 8 + 8 * k;
      ctx.fillStyle = on ? '#3fbf72' : '#e2442f'; ctx.beginPath(); ctx.arc(0, 0, on ? 10 : 12, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = craie(on ? '#c4ffd8' : '#ffd0c4'); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.stroke();
      if (L.ordre) { ctx.fillStyle = '#fff'; ctx.font = 'bold 16px ' + POLICE; ctx.textAlign = 'center'; ctx.fillText(i + 1, 0, 5.5); ctx.textAlign = 'left'; }
      ctx.restore();
    });
  }
  function dessinBumpers(now) {
    const { L, P } = jeu;
    L.bumpers.forEach((q, i) => {
      const u = Math.max(0, 1 - (P.t - P.bumpT[i]) / 0.25), r = q.r + 5 * u;
      ctx.save(); ctx.translate(q.x, q.y); ctx.shadowColor = '#ffb23e'; ctx.shadowBlur = 8 + 24 * u;
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r); g.addColorStop(0, '#fff2c4'); g.addColorStop(0.5, '#ffb23e'); g.addColorStop(1, '#a8501a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = craie('#fff3d0'); ctx.lineWidth = 3; ctx.stroke(); ctx.globalAlpha = 0.7; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    });
  }
  // ----- L'Arche : gravité inversée, portails, bascule -----
  function dessinInverses(now) {
    for (const z of jeu.L.inverses) {
      const w = z[2] - z[0], h = z[3] - z[1], q = ctx.createLinearGradient(0, z[1], 0, z[3]); q.addColorStop(0, 'rgba(120,255,214,.20)'); q.addColorStop(1, 'rgba(120,255,214,.07)');
      ctx.fillStyle = q; ctx.fillRect(z[0], z[1], w, h);
      ctx.strokeStyle = 'rgba(150,255,224,.6)'; ctx.lineWidth = 2; ctx.setLineDash([2, 8]); ctx.lineCap = 'round'; ctx.strokeRect(z[0], z[1], w, h); ctx.setLineDash([]);
      ctx.lineWidth = 2.4;                                                             // des flèches qui montent
      for (let k = 0; k < Math.round(w * h / 5200); k++) { const u = (now / 2400 + k * 0.618) % 1, x = z[0] + 14 + (k * 47) % Math.max(1, w - 28), y = z[3] - 8 - u * (h - 16); ctx.strokeStyle = `rgba(170,255,230,${0.65 * Math.sin(u * Math.PI)})`; ctx.beginPath(); ctx.moveTo(x - 6, y + 6); ctx.lineTo(x, y); ctx.lineTo(x + 6, y + 6); ctx.stroke(); }
    }
  }
  function dessinPortails(now) {
    const { L, P } = jeu, t = P.phase === 'draw' ? 0 : P.t;
    for (const Q of L.portails) for (const [q, c, col] of [[Q.a, '90,180,255', '#8fd0ff'], [Q.b, '255,160,60', '#ffc27a']]) {
      const p = TraitMoteur.posPortail(q, t), h = Q.h || 36;
      if (q.va) { ctx.strokeStyle = `rgba(${c},.35)`; ctx.lineWidth = 2; ctx.setLineDash([3, 9]); ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + q.va.d[0], q.y + q.va.d[1]); ctx.stroke(); ctx.setLineDash([]); }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.ny, p.nx));                // x : vers où il regarde
      const g = ctx.createLinearGradient(0, 0, 34, 0); g.addColorStop(0, `rgba(${c},.45)`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 34, h, 0, -Math.PI / 2, Math.PI / 2); ctx.fill();
      ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(0, 0, 9, h, 0, 0, Math.PI * 2); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(8,12,20,.75)'; ctx.fill(); ctx.strokeStyle = `rgba(${c},.8)`; ctx.lineWidth = 2;
      for (let k = 0; k < 3; k++) { const u = (now / 900 + k / 3) % 1; ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.ellipse(0, 0, 9 * (1 - u * 0.8), h * (1 - u * 0.8), 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
    }
  }
  function dessinBascules() {
    const { L, P } = jeu, t = P.phase === 'draw' ? 0 : P.t;
    L.bascules.forEach((q, i) => {
      const a = TraitMoteur.angleBascule(q, t, P.baT[i]);
      plaque([[q.x, q.y + 4], [q.x + 34, q.y + 70], [q.x - 34, q.y + 70]], '#5b5638', '#e0d8a8');
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(a); ctx.lineCap = 'round'; ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(-q.l, 0); ctx.lineTo(q.l, 0); ctx.stroke();
      ctx.strokeStyle = craie('#f0d9a8'); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-q.l, -3); ctx.lineTo(q.l, -3); ctx.stroke(); ctx.restore();
      ctx.fillStyle = '#f0d9a8'; ctx.beginPath(); ctx.arc(q.x, q.y, 6, 0, Math.PI * 2); ctx.fill();
      // la jauge : le poids qu'il faut, et le trait lourd le plus long déjà posé
      const m = Math.max(0, jeu.cur && jeu.cur.encre === 'lourde' ? jeu.cur.ink : 0, ...P.strokes.filter(s => s.encre === 'lourde').map(s => s.ink)), u = Math.min(1, m / q.poids), x = q.x + q.cote * q.l * 0.72, y = q.y + 62;
      ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(x, y, 19, 0, Math.PI * 2); ctx.stroke();
      if (u) { ctx.strokeStyle = u >= 1 ? '#8dffb0' : '#e0a970'; ctx.beginPath(); ctx.arc(x, y, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * u); ctx.stroke(); }
      ctx.fillStyle = u >= 1 ? '#8dffb0' : '#f0d9a8'; ctx.font = 'bold 13px ' + POLICE; ctx.textAlign = 'center'; ctx.fillText(u >= 1 ? 'OK' : Math.floor(u * 100) + '%', x, y + 5); ctx.font = '15px ' + POLICE; ctx.fillText('Poids', x, y + 40); ctx.textAlign = 'left';
    });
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
    if (L.tourne) dessinBas(now);
    if (L.astres) dessinAstres(now);
    if (L.debris) dessinDebris(now);
    if (L.inverses) dessinInverses(now);
    if (L.tapis) dessinTapis(now);
    if (L.pieces) dessinPieces();
    if (L.bascules) dessinBascules();
    if (L.bumpers) dessinBumpers(now);
    if (L.boutons) dessinBoutons(now);
    if (L.portails) dessinPortails(now);
    if (L.effondre) dessinDalles();
    if (L.epaves) dessinEpaves();
    if (L.noir) dessinNoir(now);
    if (L.miroir) dessinMiroir(now);
    dessinBalises(now);
    dessinEclat(now);
    dessinBut(now);
    const tr = {}; for (const q of L.muskis || [L.drop]) tr[q.x + ',' + q.y] = q;
    if (L.drop.va) { const [dx, dy] = L.drop.va.d, q = L.drop; ctx.save(); ctx.strokeStyle = 'rgba(230,233,228,.45)'; ctx.lineWidth = 3; ctx.setLineDash([10, 7]); ctx.beginPath(); ctx.moveTo(q.x - 34, 6); ctx.lineTo(q.x + dx + 34, 6 + dy); ctx.stroke(); ctx.restore(); dessinTrappe(TraitMoteur.posTrappe(q, P.tTrappe), P.phase !== 'draw'); }
    else for (const k in tr) dessinTrappe(tr[k], P.phase !== 'draw');
    if (L.ancien) dessinVieilleArdoise();
    dessinTraits();
    if (L.ancien) dessinAncien(now);
    if (L.pluie) dessinPluie(now);
    if (L.montee) dessinMontee(now);
    dessinMuski(dt);
    if (L.eau) dessinEau(now);
    if (L.change) dessinChange(now);
    if (mondeOf(jeu.n).gresille) dessinGresille(now);
    dessinEclatVictoire(dt);
    dessinParticules();
    ctx.restore();
    // les effets retombent
    jeu.shake *= Math.pow(0.001, dt);
    jeu.squash *= Math.pow(0.0005, dt);
    if (P.phase === 'run') { let nb = 0; for (const m of P.tous) if (!m.fin && P.t >= m.t0) { nb++; jeu.trail.push({ x: m.x, y: m.y, i: m.i }); } while (jeu.trail.length > 14 * Math.max(1, nb)) jeu.trail.shift(); }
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

  // Le niveau secret : une vieille ardoise au bout du bras de Muski
  function dessinArdoise(now, bras) {
    const [x, y] = ARDOISE, fait = !!rec(101).fini, u = carte.survol === 101 ? 1 : 0.6 + 0.4 * Math.sin(now / 500);
    ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = craie(fait ? '#ffd98a' : '#e9c48a'); ctx.lineWidth = fait ? 3 : 2; ctx.globalAlpha = fait ? 0.85 : 0.45; if (!fait) ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.moveTo(bras[0], bras[1]); ctx.quadraticCurveTo((bras[0] + x) / 2, y + 45, x - 30, y + 4); ctx.stroke(); ctx.setLineDash([]);
    ctx.translate(x, y); ctx.rotate(-0.07); ctx.globalAlpha = 1;
    ctx.shadowColor = '#ffd98a'; ctx.shadowBlur = 10 + 14 * u; ctx.fillStyle = '#1c2622'; ctx.beginPath(); ctx.roundRect(-28, -20, 56, 40, 4); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#a8794a'; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = craie('#ffd98a'); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-20, -10); ctx.quadraticCurveTo(-15, 11, -7, 10); if (!fait) ctx.moveTo(4, 2); ctx.quadraticCurveTo(4, -8, 11, -2); ctx.quadraticCurveTo(15, 6, 21, 3); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(241,244,239,0.85)'; ctx.font = '15px ' + POLICE; ctx.textAlign = 'center'; ctx.fillText('101', x + 2, y + 42); ctx.textAlign = 'left';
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
    if (carte.monde === 9 && unlocked(101)) dessinArdoise(now, P[5]);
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
      const i = carte.survol - base - 1, [x, y] = P[i] || ARDOISE, L = levelOf(carte.survol), r = rec(carte.survol);
      const txt = (i === 10 ? '' : carte.survol + ' · ') + L.nom, st = i === 10 ? (r.fini ? 'fini' : 'niveau secret') : [r.fini, r.eco, r.eclat].map(v => (v ? '★' : '☆')).join(' ');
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
    if (pause) { requestAnimationFrame(frame); return; }
    majParticules(dt);
    if (film) imageFilm(dt);
    else if (jeu) {
      jeu.acc += dt;
      let n = 0;
      while (jeu.acc >= PH.dt && n < 48) { jeu.P.tick(); jeu.acc -= PH.dt; n++; }
      if (n >= 48) jeu.acc = 0;
      handleEvents();
      if (jeu) { dessinNiveau(now, dt); updateHUD(); }
    } else dessinCarte(now);
    if (TJ.surImage) TJ.surImage(cv, jeu);
    requestAnimationFrame(frame);
  }

  // ----- Démarrage -----
  const TJ = window.TRAIT_JEU = {
    get jeu() { return jeu; }, get film() { return film; }, get save() { return SAVE; }, carte, startLevel, showCarte,   // pour les tests
    // pour la version téléphone (telephone.js)
    get pause() { return pause; }, set pause(v) { pause = !!v; }, SND, son: ac, nbEtoiles, nbEclats, rec, unlocked, levelOf, direct: Q.has('niveau'), indice() { if (jeu) msg(jeu.L.indice); }, surMsg: null, surImage: null,
    starsOf, debout, surListe: null, surFin: null, get larg() { return W; }
  };
  if (Q.has('niveau') && levelOf(+Q.get('niveau'))) startLevel(+Q.get('niveau'));
  else showCarte(0);
  requestAnimationFrame(frame);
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
