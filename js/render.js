/* Fuski · dessin du décor vertical (orbite, ciel et surface, galeries) en SVG. */
(function (F) {
  F.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  F.fr = (n, d = 0) => Number(n).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const esc = F.esc, fr = F.fr;
  const mono = (x, y, t, o = {}) => `<text x="${x}" y="${y}" font-family="JetBrains Mono, monospace" font-size="${o.s || 11}" fill="${o.c || '#7d948a'}" ${o.a ? `text-anchor="${o.a}"` : ''} ${o.ls ? `letter-spacing="${o.ls}"` : ''}${F.beau ? ' stroke="#07100f" stroke-opacity=".7" stroke-width="2.6" stroke-linejoin="round" paint-order="stroke"' : ''} pointer-events="none">${esc(t)}</text>`;
  /* Ambiance animée. Les animations sont calées sur l'horloge (délai négatif) : quand le décor est redessiné,
     elles reprennent exactement où elles en étaient au lieu de repartir de zéro. */
  const ph = (d, off = 0) => `animation-duration:${d}s;animation-delay:${-(((Date.now() / 1000) + off) % d).toFixed(2)}s`;
  const hh = (a, b) => ((a * 73856093) ^ (b * 19349663)) >>> 0;
  // évènements rares (étoile filante, bestiole) : { t0, ... } en temps réel, dessinés tant qu'ils durent
  F.amb = { shoot: null, bete: null, nextShoot: Date.now() + 30000 + Math.random() * 60000, nextBete: Date.now() + 45000 + Math.random() * 90000 };
  F.BETE_DUR = 70; F.SHOOT_DUR = 2.2; F.UFO_DUR = 40;
  F.ambTick = () => {
    const A = F.amb, now = Date.now(); let ch = false;
    const nt = F.skyCols().night > 0.6; if (nt !== A.night) { A.night = nt; ch = true; } // le ver luisant sort la nuit
    if (A.shoot && now - A.shoot.t0 > F.SHOOT_DUR * 1000) { A.shoot = null; ch = true; }
    if (A.bete && now - A.bete.t0 > F.BETE_DUR * 1000) { A.bete = null; ch = true; }
    if (A.ufo && now - A.ufo.t0 > F.UFO_DUR * 1000) { A.ufo = null; ch = true; }
    if (!A.ufo && now > (A.nextUfo || (A.nextUfo = now + 90000 + Math.random() * 120000))) { A.ufo = { t0: now, y: 40 + Math.random() * 240, dir: Math.random() < 0.5 ? 1 : -1 }; A.nextUfo = now + 180000 + Math.random() * 180000; ch = true; }
    if (!A.shoot && now > A.nextShoot) { A.shoot = { t0: now, x: 200 + Math.random() * 600, y: 30 + Math.random() * 150 }; A.nextShoot = now + 60000 + Math.random() * 120000; ch = true; }
    if (!A.bete && now > A.nextBete) { A.bete = { t0: now, dir: Math.random() < 0.5 ? 1 : -1 }; A.nextBete = now + 120000 + Math.random() * 120000; ch = true; }
    return ch;
  };
  // cycle jour / nuit : 20 min réelles. Nuit (palette actuelle), aube, jour, crépuscule.
  F.DAY_LEN = 1200;
  const SKY_KEYS = [
    ['#05070b', '#0c1d22', '#1c4a48'], // nuit
    ['#101a2c', '#3b3552', '#c47a4e'], // aube
    ['#14374a', '#2c6a74', '#7bb6a6'], // jour
    ['#0d1122', '#3a2442', '#c8603c']  // crépuscule
  ];
  const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - k) + parseInt(b.substr(i, 2), 16) * k).toString(16).padStart(2, '0')).join('');
  F.dayPhase = () => (Date.now() / 1000 % F.DAY_LEN) / F.DAY_LEN; // 0 nuit, .25 aube, .5 jour, .75 crépuscule
  F.skyCols = () => {
    // nuit et jour durent plus longtemps que l'aube et le crépuscule
    const p = F.dayPhase(), seg = [[0, 0.18, 0, 0], [0.18, 0.3, 0, 1], [0.3, 0.38, 1, 2], [0.38, 0.62, 2, 2], [0.62, 0.7, 2, 3], [0.7, 0.82, 3, 0], [0.82, 1.01, 0, 0]].find(s => p >= s[0] && p < s[1]);
    const k = seg[1] > seg[0] ? (p - seg[0]) / (seg[1] - seg[0]) : 0, a = SKY_KEYS[seg[2]], b = SKY_KEYS[seg[3]];
    const night = seg[2] === 0 && seg[3] === 0 ? 1 : seg[3] === 0 ? k : seg[2] === 0 ? 1 - k : 0;
    return { c: a.map((x, i) => mix(x, b[i], k)), night };
  };
  F.brumeOp = (i, night) => ([.06, .38, .5][i] + [.5, .3, .25][i] * night).toFixed(2); // la nuit, les montagnes s'assombrissent
  F.liveSky = () => {
    const sc = F.skyCols();
    if (F.beau) [0, 1, 2].forEach(i => { const st = document.getElementById('sky' + (i + 3)); if (st) { F.sa(st, 'stop-opacity', F.brumeOp(i, sc.night)); F.sa(st, 'stop-color', sc.c[[sc.night > 0.5 ? 1 : 2, 2, 1][i]]); } });
    sc.c.forEach((c, i) => { const st = document.getElementById('sky' + i); if (st) F.sa(st, 'stop-color', c); });
    const stars = document.getElementById('sky-stars'); if (stars) F.sa(stars, 'opacity', (0.15 + 0.85 * sc.night).toFixed(2));
  };
  const cloud = (w) => `<ellipse cx="0" cy="0" rx="${w}" ry="${w * 0.22}"/><ellipse cx="${-w * 0.35}" cy="${-w * 0.12}" rx="${w * 0.45}" ry="${w * 0.2}"/><ellipse cx="${w * 0.3}" cy="${-w * 0.16}" rx="${w * 0.5}" ry="${w * 0.24}"/>`;
  /* Deux styles de dessin (demande de Gabin, 17/12/2026) : F.beau = décors peints (art\, fabriqués par outils/peindre.ps1),
     sinon le dessin 2D. 3D par défaut, et si le jeu rame une alerte propose la 2D (décision de Gabin, 17/12/2026 ; qualite.js). Bouton « 3D » de la barre du haut ; choix gardé à part de la partie (fuski-style).
     Les images ne sont chargées que si le style les utilise, puis gardées en mémoire : un redessin ne clignote pas. */
  const CLE_STYLE = 'fuski-style';
  F.beau = (() => { try { return localStorage.getItem(CLE_STYLE) !== '2d'; } catch (e) { return true; } })();
  { const m = /[?&]style=(2d|beau)\b/.exec(location.search); if (m) F.beau = m[1] === 'beau'; } // essais
  F.ART = {};
  F.chargeArt = () => Promise.all(['monts', 'sol', 'sous', 'voie', 'opaline', 'ocre', 'brasier', 'givre', 'colosse'].concat([0, 1, 2].flatMap(v => ['00', '10', '01', '11'].map(o => `ch${v}-${o}`)))
    .filter(n => !F.ART[n]).map(n => { const i = F.ART[n] = new Image(); i.src = `art/${n}.webp`; return i.decode().catch(() => {}); }));
  if (F.beau) F.chargeArt();
  F.setStyle = beau => { F.beau = !!beau; try { localStorage.setItem(CLE_STYLE, beau ? 'beau' : '2d'); } catch (e) { } return beau ? F.chargeArt() : Promise.resolve(); };
  const art = (n, x, y, w, h) => `<image href="art/${n}.webp" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" pointer-events="none"/>`;
  const tuft = (x, G, i) => F.beau ? F.B.touffe(x, G, i, ph(3.5 + (i % 3) * 0.7, i * 1.3)) : `<g class="amb-sway" style="${ph(3.5 + (i % 3) * 0.7, i * 1.3)}"><path d="M${x} ${G}q-3 -7 -7 -10M${x} ${G}q0 -8 1 -13M${x} ${G}q3 -6 8 -9" fill="none" stroke="${i % 2 ? '#4f7a5a' : '#5d8a63'}" stroke-width="1.6" stroke-linecap="round"/></g>`;
  const BETE = `<g class="bete-leg"><path d="M-4 2l-2 3M0 2v3M4 2l2 3" stroke="#1a1410" stroke-width="1"/></g><ellipse cx="0" cy="0" rx="6" ry="3.6" fill="#7a5a8a" stroke="#2b1f30" stroke-width=".8"/><path d="M0 -3.6v7" stroke="#2b1f30" stroke-width=".6"/><circle cx="6.5" cy="-.5" r="2" fill="#3a2a40"/><circle cx="7.3" cy="-1" r=".6" fill="#ffcf5c"/><path d="M8 -2l3 -3M8 -1.5l3.5 -1.5" stroke="#3a2a40" stroke-width=".6"/>`;
  F.ambSurface = (S, G) => {
    let s = '';
    // herbes extraterrestres le long du sol, là où il n'y a pas de bâtiment
    [346, 356, 436, 444, 756, 958, 972, 990].forEach((x, i) => { s += tuft(x, G, i); });
    // poussière qui file au ras du sol
    s += `<g pointer-events="none">` + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<circle class="amb-dust" cx="-700" cy="${G - 3 - (i % 3) * 3}" r="${(1 + (i % 2) * 0.6).toFixed(1)}" fill="#c9b48e" style="${ph(26 + (i % 5) * 6, i * 9.7)}"/>`).join('') + `</g>`;
    // vapeur au-dessus du hangar et des silos quand des machines tournent
    if (S.grid.some(c => c.m && c.m.st === 'run')) {
      const vents = [[466, G - 118], [736, G - 118]]; if (S.hangar) vents.push([170, G - 96]);
      vents.forEach(([x, y], j) => { for (let k = 0; k < 3; k++) s += `<circle class="amb-puff" cx="${x}" cy="${y}" r="5" fill="#cfdcd6" style="${ph(4.5, j * 1.1 + k * 1.5)}"/>`; });
    }
    // petite bestiole de Garock qui traverse le sol (cliquable)
    const B = F.amb.bete;
    if (B) {
      const el = (Date.now() - B.t0) / 1000;
      s += `<g class="bete-run ${B.dir > 0 ? 'r' : 'l'}" style="animation-duration:${F.BETE_DUR}s;animation-delay:${-el.toFixed(2)}s"><g transform="translate(0 ${G + 6})${B.dir < 0 ? ' scale(-1 1)' : ''}"><g class="hit" data-k="bete" tabindex="0" role="button" aria-label="Une bestiole de Garock"><rect x="-10" y="-8" width="22" height="16" fill="transparent"/>${BETE}</g></g></g>`;
    }
    return s;
  };
  F.ambSky = () => {
    let s = '';
    if (F.beau) { const o = 0.62 - 0.42 * F.skyCols().night; [[0, 120, 250, 400], [1, 215, 190, 550], [2, 70, 330, 650], [0, 300, 150, 480], [1, 40, 230, 600], [2, 255, 290, 700]].forEach(([n, y, w, d], i) => { s += `<g class="amb-cloud" style="--x:${[130, 850, 430, 640, 60, 320][i % 6]}px;${ph(d, i * 61)}" pointer-events="none"><g opacity="${(o * (0.75 + (i % 3) * 0.12)).toFixed(2)}">${art('nuage' + n, -w / 2, y - w * 0.2, w, w * 0.406)}</g></g>`; }); }
    else
    [[0, 150, 70, 400], [1, 230, 50, 550], [2, 90, 90, 650], [3, 320, 40, 480], [4, 60, 60, 600], [5, 270, 80, 700]].forEach(([i, y, w, d]) => {
      s += `<g class="amb-cloud" style="--x:${[130, 850, 430, 640, 60, 320][i % 6]}px;${ph(d, i * 61)}" pointer-events="none"><g transform="translate(0 ${y})" fill="#d6ece6" opacity="${(0.05 + (i % 2) * 0.03).toFixed(2)}">${cloud(w)}</g></g>`;
    });
    const A = F.amb.shoot;
    if (A) {
      const el = (Date.now() - A.t0) / 1000;
      s += `<g transform="translate(${A.x} ${A.y}) rotate(25)" class="hit" data-k="shoot" role="button" tabindex="0" aria-label="Étoile filante"><line x1="-10" y1="0" x2="90" y2="0" stroke="transparent" stroke-width="26"/><line class="amb-shoot" pointer-events="none" x1="0" y1="0" x2="70" y2="0" stroke="#fff" stroke-width="1.6" stroke-linecap="round" style="animation-duration:${F.SHOOT_DUR}s;animation-delay:${-el.toFixed(2)}s"/></g>`;
    }
    return s;
  };
  F.ambCell = (c, x, y, CW) => { // décor animé d'une case
    if (F._ver === `${c.r}-${c.c}` && c.dug) { const vx = x + CW / 2 + 9, vy = y + 15; return `<g class="hit" data-k="ver" role="button" tabindex="0" aria-label="Quelque chose brille près de la lampe"><circle cx="${vx}" cy="${vy}" r="9" fill="transparent"/><circle class="amb-ver" cx="${vx}" cy="${vy}" r="4" fill="#b6ff7a" opacity=".35"/><circle cx="${vx}" cy="${vy}" r="1.6" fill="#e4ffb0"/></g>` + F.ambCellBase(c, x, y, CW); }
    return F.ambCellBase(c, x, y, CW);
  };
  F.ambCellBase = (c, x, y, CW) => {
    const k = hh(c.r + 3, c.c + 7);
    let s = '';
    if (c.dug && c.c !== 0) {
      s += `<circle class="amb-lamp" cx="${x + CW / 2}" cy="${y + 12}" r="6" fill="#ffcf5c" opacity=".18" pointer-events="none" style="${ph(2.6 + (k % 5) * 0.3, k % 7)}"/>`;
      if (k % 3 === 0) s += `<g pointer-events="none"><circle class="amb-drop" cx="${x + 20 + (k % 30)}" cy="${y + 11}" r="1.4" fill="#7fd1e8" style="${ph(5 + (k % 4), k % 11)}"/><ellipse class="amb-ripple" cx="${x + 20 + (k % 30)}" cy="${y + CW - 5}" rx="4" ry="1.2" fill="none" stroke="#7fd1e8" style="${ph(5 + (k % 4), k % 11)}"/></g>`;
    }
    if (c.v && (c.dug || c.seen)) {
      const sx = c.dug ? (k % 2 ? x + 10 : x + 60) : x + 30, sy = c.dug ? y + 26 + (k % 20) : y + 30;
      s += `<path class="amb-shine" d="M${sx} ${sy - 4}l1 3l3 1l-3 1l-1 3l-1 -3l-3 -1l3 -1z" fill="#fff" pointer-events="none" style="${ph(7 + (k % 5), k % 13)}"/>`;
    }
    return s;
  };
  /* Orbite vivante, façon extraterrestre : nébuleuses qui respirent, étoiles qui scintillent, comète,
     ondes du Signal autour de Colosse, lunes qui tournent, et parfois un vaisseau inconnu. */
  F.ambOrbitBack = () => {
    let s = `<defs><radialGradient id="neb1"><stop offset="0" stop-color="#7a3cff" stop-opacity=".22"/><stop offset="1" stop-color="#7a3cff" stop-opacity="0"/></radialGradient>`
      + `<radialGradient id="neb2"><stop offset="0" stop-color="#1fd1b0" stop-opacity=".16"/><stop offset="1" stop-color="#1fd1b0" stop-opacity="0"/></radialGradient>`
      + `<radialGradient id="neb3"><stop offset="0" stop-color="#ff4fa0" stop-opacity=".12"/><stop offset="1" stop-color="#ff4fa0" stop-opacity="0"/></radialGradient></defs>`;
    s += `<g pointer-events="none">`;
    [[-300, 120, 360, 'neb1', 40], [330, 260, 300, 'neb2', 55], [1250, 90, 380, 'neb3', 47], [720, 330, 260, 'neb1', 61], [1700, 250, 320, 'neb2', 52]].forEach(([x, y, r, id, d], i) => {
      s += `<g class="amb-neb" style="${ph(d, i * 13)}"><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.55}" fill="url(#${id})"/></g>`;
    });
    // étoiles qui scintillent par-dessus le champ fixe
    const rnd = F.rng(41);
    for (let i = 0; i < 40; i++) s += `<circle class="amb-tw" style="${ph(2 + (i % 5) * 0.7, i * 1.7)}" cx="${(-600 + rnd() * 2200).toFixed(0)}" cy="${(rnd() * 360).toFixed(0)}" r="${(0.7 + rnd() * 0.8).toFixed(1)}" fill="${i % 4 === 0 ? '#9fe3ff' : i % 7 === 0 ? '#ffb0e0' : '#fff'}"/>`;
    // comète lente qui traverse tout le ciel
    s += `<g class="amb-comet" style="${ph(150, 0)}"><g transform="translate(0 60) rotate(12)"><path d="M0 0l-90 -6l0 12z" fill="#9fe3ff" opacity=".18"/><path d="M0 0l-50 -3l0 6z" fill="#dff6ff" opacity=".35"/><circle cx="0" cy="0" r="2.4" fill="#ffffff"/></g></g>`;
    return s + `</g>`;
  };
  F.ambOrbitFront = (S) => {
    const W = id => F.WORLDS.find(w => w.id === id);
    let s = `<g pointer-events="none">`;
    // halo qui respire autour de chaque monde
    F.WORLDS.forEach((w, i) => { s += `<circle class="amb-halo" cx="${w.x}" cy="${w.y}" r="${w.r + 5}" fill="none" stroke="${w.c2}" stroke-width="2" style="${ph(5 + i, i * 2.3)}"/>`; });
    // ondes du Signal : partent de Colosse, là où attend l'Arche
    const C = W('colosse');
    if (!F.archeOpen(S)) for (let k = 0; k < 3; k++) s += `<circle class="amb-signal" cx="${C.x}" cy="${C.y}" r="${C.r}" fill="none" stroke="#5cf0d0" stroke-width="1" style="${ph(6, k * 2)}"/>`;
    // petites lunes en orbite (Colosse, Ocre)
    [[C, 64, 18, '#cfd6e6', 2.2], [W('ocre'), 34, 11, '#e0b090', 1.6]].forEach(([w, rr, d, col, mr], i) => {
      s += `<g transform="translate(${w.x} ${w.y})"><g class="amb-moon" style="${ph(d, i * 5)}"><circle cx="${rr}" cy="0" r="${mr}" fill="${col}"/></g></g>`;
    });
    // vaisseau inconnu : rare, il traverse lentement en clignotant
    const U = F.amb.ufo;
    if (U) {
      const el = (Date.now() - U.t0) / 1000;
      s += `<g class="amb-ufo ${U.dir > 0 ? 'r' : 'l'}" style="animation-duration:${F.UFO_DUR}s;animation-delay:${-el.toFixed(2)}s"><g transform="translate(0 ${U.y})"><g class="amb-ufo-bob">`
        + `<ellipse cx="0" cy="0" rx="16" ry="4.5" fill="#2a3550" stroke="#9fe3ff" stroke-width="1"/><path d="M-7 -2q7 -11 14 0z" fill="#5cf0d0" opacity=".55"/>`
        + `<circle class="amb-ufo-l" cx="-10" cy="1" r="1.4" fill="#ff5df0"/><circle class="amb-ufo-l d2" cx="0" cy="2.4" r="1.4" fill="#5cf0d0"/><circle class="amb-ufo-l d3" cx="10" cy="1" r="1.4" fill="#ffcf5c"/>`
        + `<path d="M-5 4l-6 22h22l-6 -22z" fill="#5cf0d0" opacity=".08"/></g></g></g>`;
    }
    return s + `</g>`;
  };
  F.ambHeat = (r, y, GX, W, T) => { // ondulations de chaleur dans les couches chaudes
    if (T < 50) return '';
    const a = Math.min(0.5, (T - 50) / 60 + 0.15);
    let s = `<g pointer-events="none" opacity="${a.toFixed(2)}">`;
    for (let i = 0; i < 6; i++) { const x = GX + 30 + ((i * 197 + r * 53) % Math.max(60, W - 60)); s += `<path class="amb-heat" d="M${x} ${y + 62}q-4 -8 0 -16q4 -8 0 -16" fill="none" stroke="#ff7a4a" stroke-width="1.4" stroke-linecap="round" style="${ph(3.2 + (i % 3) * 0.6, i * 0.9 + r)}"/>`; }
    return s + '</g>';
  };
  /* Ailes du décor : pour les grands écrans, le dessin déborde de son cadre de 1000 unités (overflow visible)
     et se prolonge à gauche et à droite. Rien n'y est cliquable : c'est de l'habillage. */
  const WL = -2200, WW = 5400; // de -2200 à 3200
  const rock = (x, y, w, c) => F.beau ? F.B.caillou(x, y, w, Math.abs(Math.round(x)) % 3) : `<path d="M${x} ${y}l${w * 0.2} ${-w * 0.45}l${w * 0.35} ${-w * 0.12}l${w * 0.3} ${w * 0.2}l${w * 0.15} ${w * 0.37}z" fill="${c}"/>`;
  F.wingsSurfaceBack = (G, H, rnd) => { // derrière les collines : montagnes lointaines (sur toute la largeur)
    if (F.beau) { // vrai relief, puis une brume de la couleur du ciel, qui suit l'heure (F.liveSky)
      let b = ''; for (let i = 0; i < 4; i++) b += art('monts', WL + i * 1350, G - 292, 1350.5, 300);
      return b + `<rect x="${WL}" y="${G - 300}" width="${WW}" height="304" fill="url(#brume)" pointer-events="none"/>`;
    }
    let s = `<path d="M${WL} ${G}V${G - 120}` + Array.from({ length: 28 }, (_, i) => { const x = WL + (i + 1) * 200; return `L${x - 100} ${G - 150 - ((i * 37) % 70)}L${x} ${G - 105 - ((i * 53) % 40)}`; }).join('') + `V${G}z" fill="#0f2a2b" opacity=".75" pointer-events="none"/>`;
    // collines prolongées de chaque côté
    s += `<path d="M${WL} ${G}V${G - 55}Q-1700 ${G - 100} -1400 ${G - 60}T-800 ${G - 75}T-300 ${G - 50}T0 ${G - 40}V${G}z" fill="#163633"/>`;
    s += `<path d="M1000 ${G}V${G - 70}Q1200 ${G - 110} 1450 ${G - 60}T1950 ${G - 80}T2500 ${G - 55}T3200 ${G - 65}V${G}z" fill="#163633"/>`;
    return s;
  };
  F.wingsSurfaceGround = (G, H, rnd) => { // sol, cailloux et décors posés au sol, hors de la base
    let s = `<g pointer-events="none">`;
    if (!F.beau) {
    s += `<rect x="${WL}" y="${G}" width="${-WL}" height="${H - G}" fill="url(#soil)"/><rect x="1000" y="${G}" width="2200" height="${H - G}" fill="url(#soil)"/>`;
    s += `<line x1="${WL}" y1="${G}" x2="0" y2="${G}" stroke="#6b5a42" stroke-width="2"/><line x1="1000" y1="${G}" x2="3200" y2="${G}" stroke="#6b5a42" stroke-width="2"/>`;
    for (let i = 0; i < 120; i++) { const side = i % 2 ? 1 : -1, x = side > 0 ? 1000 + rnd() * 2200 : -rnd() * 2200; s += `<circle cx="${x.toFixed(0)}" cy="${(G + 10 + rnd() * (H - G - 14)).toFixed(0)}" r="${(rnd() * 2 + 0.6).toFixed(1)}" fill="#4a3d2e"/>`; }
    }
    // cailloux
    [-140, -380, -520, -760, -1050, -1320, -1600, 1060, 1290, 1480, 1730, 1990, 2300].forEach((x, i) => { s += rock(x, G + 1, 14 + (i % 4) * 7, i % 2 ? '#2a2e2a' : '#323630'); });
    // à gauche : carcasse d'une fusée de l'Aube, à moitié enterrée
    s += `<g transform="translate(-260 ${G + 4}) rotate(-28)"><path d="M0 0v-120q0 -30 16 -48q16 18 16 48v120z" fill="#1d2624" stroke="#3a4a45" stroke-width="2"/>`
      + `<path d="M0 -60h32M0 -90h32M6 -130h20" stroke="#3a4a45" stroke-width="1.5"/><path d="M4 -40l10 -14l8 10l6 -6v28h-24z" fill="#0b0f0e"/><path d="M0 -8l-16 14v-30zM32 -8l16 14v-30z" fill="#2a3532"/>`
      + `<text x="16" y="-100" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8" fill="#3a4a45" transform="rotate(90 16 -100)">AUBE·07</text></g>`;
    // à gauche, plus loin : mât d'antenne relais avec son feu
    s += `<g><path d="M-620 ${G}l14 -150l14 150M-614 ${G - 50}h16M-611 ${G - 90}h10M-609 ${G - 120}h6" fill="none" stroke="#3f5550" stroke-width="2"/><path d="M-606 ${G - 150}v-16" stroke="#3f5550" stroke-width="1.5"/><circle class="blink" cx="-606" cy="${G - 168}" r="2.6" fill="#ff5d5d"/>`
      + `<path d="M-620 ${G - 140}q-14 -6 -10 -18M-592 ${G - 140}q14 -6 10 -18" fill="none" stroke="#3f5550" stroke-width="1.2"/></g>`;
    // à gauche, très loin : petit cratère et rochers
    s += `<ellipse cx="-1000" cy="${G + 6}" rx="70" ry="8" fill="#211b15"/><path d="M-1070 ${G + 2}q70 -14 140 0" fill="none" stroke="#5b4a36" stroke-width="2"/>`;
    // à droite : dôme en ruine de l'Aube (squelette)
    s += `<g><path d="M1180 ${G}a90 90 0 0 1 180 0" fill="#13201f" fill-opacity=".7" stroke="#3a4a45" stroke-width="2.5"/>`
      + `<path d="M1270 ${G - 90}V${G}M1206 ${G - 64}Q1270 ${G - 40} 1334 ${G - 64}M1192 ${G - 36}Q1270 ${G - 16} 1348 ${G - 36}M1222 ${G - 80}L1242 ${G}M1318 ${G - 80}L1298 ${G}" fill="none" stroke="#3a4a45" stroke-width="1.4"/>`
      + `<path d="M1300 ${G - 84}l18 -6l6 20z" fill="#05070b" opacity=".6"/><rect x="1252" y="${G - 22}" width="36" height="22" fill="#0b0f0e"/></g>`;
    // à droite : petite station météo, avec son anémomètre qui tourne
    s += `<g><path d="M1560 ${G}V${G - 80}" stroke="#4d6158" stroke-width="2"/><rect x="1552" y="${G - 40}" width="16" height="12" fill="#1f2a28" stroke="#4d6158"/><circle class="blink" cx="1560" cy="${G - 34}" r="1.5" fill="#46e0a0"/>`
      + `<g transform="translate(1560 ${G - 82})"><g class="amb-spin">${[0, 120, 240].map(a => `<g transform="rotate(${a})"><line x1="0" y1="0" x2="12" y2="0" stroke="#9fb3aa" stroke-width="1.2"/><circle cx="13" cy="0" r="2.6" fill="#9fb3aa"/></g>`).join('')}</g></g>`
      + `<path class="amb-sock" d="M1560 ${G - 66}l20 3l-1 6l-19 1z" fill="#ff8a5b"/></g>`;
    // à droite, plus loin : seconde carcasse, couchée
    s += `<g transform="translate(2050 ${G + 3}) rotate(78)"><path d="M0 0v-90q0 -22 12 -36q12 14 12 36v90z" fill="#1d2624" stroke="#3a4a45" stroke-width="2"/><path d="M0 -45h24M0 -70h24" stroke="#3a4a45" stroke-width="1.4"/></g>`;
    // herbes au vent dans les ailes
    [-40, -70, -330, -460, -700, -900, -1200, -1450, 1030, 1110, 1420, 1650, 1850, 2200, 2500].forEach((x, i) => { s += tuft(x, G, i + 3); });
    return s + `</g>`;
  };
  F.wingsSky = (rnd, h) => { // étoiles dans les ailes du ciel
    let s = '';
    for (let i = 0; i < 160; i++) { const x = i % 2 ? 1000 + rnd() * 2200 : -rnd() * 2200; s += `<circle${i % 6 === 0 ? ` class="amb-tw" style="${ph(2.5 + (i % 4), i * 0.9)}"` : ''} cx="${x.toFixed(0)}" cy="${(rnd() * h).toFixed(0)}" r="${(rnd() * 0.9 + 0.3).toFixed(1)}" fill="#fff" opacity="${(rnd() * 0.4 + 0.1).toFixed(2)}"/>`; }
    return s;
  };
  F.wingsSous = (GY, CW, H, OX, VW) => { // galeries : les couches continuent, avec cailloux, poches de cristaux et un fossile
    const rnd = F.rng(29), R = F.ROWS, x0 = -OX, x1 = -OX + VW;
    let s = `<g pointer-events="none">`;
    if (F.beau) for (let i = 0; i < 5; i++) s += art('sous', WL + i * 1080, 0, 1080.5, H);
    else {
    s += `<rect x="${WL}" y="0" width="${x0 - WL}" height="${H}" fill="#2b241c"/><rect x="${x1}" y="0" width="${3200 - x1}" height="${H}" fill="#2b241c"/>`;
    F.LAYERS.forEach((L, r) => { s += `<rect x="${WL}" y="${GY + r * CW}" width="${x0 - WL}" height="${CW}" fill="${L.c}"/><rect x="${x1}" y="${GY + r * CW}" width="${3200 - x1}" height="${CW}" fill="${L.c}"/>`; });
    s += `<rect x="${WL}" y="${GY + R * CW}" width="${WW}" height="40" fill="#1a1210"/>`;
    for (let i = 0; i < 140; i++) { const side = i % 2, x = side ? x1 + 20 + rnd() * 2000 : x0 - 20 - rnd() * 2000, y = GY + 6 + rnd() * (R * CW - 12); s += rock(x, y, 6 + rnd() * 10, rnd() < 0.5 ? '#1f1a14' : '#3d3328'); }
    }
    // poches de cristaux, couleur des filons de la couche
    const VC = F.VEIN ? Object.values(F.VEIN).map(v => v.c) : ['#c9b48e'];
    for (let i = 0; i < 18; i++) { const side = i % 2, x = side ? x1 + 60 + rnd() * 1500 : x0 - 60 - rnd() * 1500, y = GY + 15 + rnd() * (R * CW - 30), c = VC[i % VC.length];
      s += `<g opacity=".55"><path d="M${x} ${y}l5 -7l6 3l1 7l-6 3z" fill="${c}"/><path d="M${x + 9} ${y + 4}l4 -5l5 2l0 5l-5 2z" fill="${c}"/></g>`; }
    // fossile spiralé à gauche, vieux tuyau de l'Aube à droite
    const fy = GY + CW * 2.5;
    s += `<path d="M${x0 - 160} ${fy}a3 3 0 1 1 6 0a7 7 0 1 1 -14 0a12 12 0 1 1 24 0a18 18 0 1 1 -36 0" fill="none" stroke="#5b4a36" stroke-width="2.2" opacity=".8"/>`;
    const py = GY + CW * 1.5;
    s += `<path d="M${x1 + 40} ${py}h220q20 0 20 20v${CW * 2}" fill="none" stroke="#2f3a36" stroke-width="9"/><path d="M${x1 + 40} ${py}h220q20 0 20 20v${CW * 2}" fill="none" stroke="#45524d" stroke-width="2" stroke-dasharray="2 22"/>`;
    // pénombre vers les bords : l'œil reste sur la base
    s += `<defs><linearGradient id="sousFadeL" x1="1" x2="0"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient><linearGradient id="sousFadeR" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient></defs>`;
    s += `<rect x="${x0 - 900}" y="0" width="900" height="${H}" fill="url(#sousFadeL)"/><rect x="${WL}" y="0" width="${x0 - 900 - WL}" height="${H}" fill="#000" opacity=".55"/>`;
    s += `<rect x="${x1}" y="0" width="900" height="${H}" fill="url(#sousFadeR)"/><rect x="${x1 + 900}" y="0" width="${3200 - x1 - 900}" height="${H}" fill="#000" opacity=".55"/>`;
    return s + `</g>`;
  };
  /* Muski animé : act = mission en cours (creuser, sonder, installer…) ou humeur au repos (danse, dort, ciel, balai, jongle). */
  const MK_FX = {
    creuser: '<g class="mk-swing"><line x1="10" y1="-14" x2="20" y2="-30" stroke="#9fb3aa" stroke-width="2.2"/><path d="M13 -33Q21 -35 27 -27" stroke="#dbe7e1" stroke-width="2.6" fill="none" stroke-linecap="round"/></g><g class="mk-dust"><circle cx="24" cy="-3" r="2.2" fill="#8a7a62"/><circle cx="29" cy="-7" r="1.6" fill="#8a7a62"/><circle cx="21" cy="-8" r="1.2" fill="#a8977a"/></g>',
    sonder: '<line x1="0" y1="0" x2="0" y2="6" stroke="#9fb3aa" stroke-width="2"/><circle class="mk-ring" cx="0" cy="6" r="6" fill="none" stroke="#5cc8f0" stroke-width="1.5"/><circle class="mk-ring d2" cx="0" cy="6" r="6" fill="none" stroke="#5cc8f0" stroke-width="1.5"/><circle class="mk-ring d3" cx="0" cy="6" r="6" fill="none" stroke="#5cc8f0" stroke-width="1.5"/>',
    installer: '<g class="mk-turn"><path d="M14 -18l8 -8m-2 -3a3.5 3.5 0 1 0 5 5" stroke="#dbe7e1" stroke-width="2.4" fill="none" stroke-linecap="round"/></g><g class="mk-spark"><path d="M24 -24l4 -3M25 -20l5 0M22 -27l1 -5" stroke="#ffcf5c" stroke-width="1.4"/></g>',
    reparer: '<g class="mk-turn"><path d="M14 -18l8 -8m-2 -3a3.5 3.5 0 1 0 5 5" stroke="#46e0a0" stroke-width="2.4" fill="none" stroke-linecap="round"/></g><g class="mk-spark"><path d="M24 -24l4 -3M25 -20l5 0M22 -27l1 -5" stroke="#46e0a0" stroke-width="1.4"/></g>',
    demonter: '<g class="mk-turn"><path d="M14 -18l8 -8m-2 -3a3.5 3.5 0 1 0 5 5" stroke="#ffb547" stroke-width="2.4" fill="none" stroke-linecap="round"/></g><g class="mk-fall"><rect x="20" y="-14" width="3" height="3" fill="#9fb3aa"/><rect x="25" y="-10" width="2.5" height="2.5" fill="#9fb3aa"/></g>',
    fouille: '<g class="mk-fall"><path d="M-22 -10l4 -3l2 4z" fill="#9fb3aa"/><rect x="-26" y="-6" width="4" height="3" fill="#b5c4bd"/></g>',
    degager: '<g class="mk-swing"><line x1="10" y1="-14" x2="20" y2="-28" stroke="#9fb3aa" stroke-width="2.2"/><rect x="15" y="-33" width="11" height="6" rx="1" fill="#dbe7e1"/></g><g class="mk-dust"><circle cx="24" cy="-3" r="2" fill="#8a7a62"/><circle cx="28" cy="-6" r="1.4" fill="#8a7a62"/></g>',
    danse: '<g class="mk-note"><path d="M-22 -30v-8l6 -2v8" stroke="#ffb547" stroke-width="1.5" fill="none"/><circle cx="-23.5" cy="-30" r="2" fill="#ffb547"/><circle cx="-17.5" cy="-32" r="2" fill="#ffb547"/></g><g class="mk-note d2"><path d="M20 -34v-7" stroke="#5cc8f0" stroke-width="1.5"/><circle cx="18.5" cy="-34" r="2" fill="#5cc8f0"/></g>',
    dort: '<rect x="-10" y="-21" width="20" height="9" rx="4" fill="#0f1513"/><path d="M-6 -16h4M2 -16h4" stroke="#46e0a0" stroke-width="1.3"/><g class="mk-z"><text x="12" y="-30" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700" fill="#9fb3aa">z</text></g><g class="mk-z d2"><text x="12" y="-30" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700" fill="#9fb3aa">Z</text></g>',
    ciel: '<rect x="-10" y="-21" width="20" height="9" rx="4" fill="#0f1513"/><circle cx="-4" cy="-19" r="2" fill="#46e0a0"/><circle cx="4" cy="-19" r="2" fill="#46e0a0"/><circle class="mk-blink" cx="0" cy="-31" r="3" fill="#ffb547"/>',
    balai: '<g class="mk-sweep"><line x1="12" y1="-16" x2="24" y2="0" stroke="#b08a5a" stroke-width="2"/><path d="M20 0l8 -4l3 4z" fill="#ffcf5c"/></g><g class="mk-dust"><circle cx="32" cy="-2" r="1.6" fill="#8a7a62"/></g>',
    jongle: '<g class="mk-jug"><circle cx="0" cy="-44" r="2.5" fill="#ffb547"/></g><g class="mk-jug d2"><circle cx="0" cy="-44" r="2.5" fill="#5cc8f0"/></g><g class="mk-jug d3"><circle cx="0" cy="-44" r="2.5" fill="#46e0a0"/></g>'
  };
  MK_FX.ameliorer = MK_FX.installer; MK_FX.quai = MK_FX.installer;
  const MK_BODY = { creuser: 'mk-jolt', degager: 'mk-jolt', fouille: 'mk-bend', danse: 'mk-dance', dort: 'mk-sleep', balai: 'mk-sway', jongle: 'bob' };
  const muski = (x, y, s = 1, act = false) => {
    const a = act === true ? '' : act || '', body = MK_BODY[a] || (act ? 'bob' : '');
    return `<g transform="translate(${x} ${y}) scale(${s})" pointer-events="none"><g class="${body}"><use href="#muski" x="-17" y="-34" width="34" height="34"/>${MK_FX[a] || ''}</g></g>`;
  };
  F.IDLE_MODES = ['', 'danse', 'ciel', 'balai', 'dort', 'jongle', '', 'dort'];
  F.idleMode = () => F.IDLE_MODES[Math.floor(Date.now() / 20000) % F.IDLE_MODES.length];

  /* L'Arche : vaisseau-monde de l'Aube, proue à droite, ~230 × 90 autour de (0,0).
     ghost : silhouette éteinte (avant Colosse) ; live : chaque section s'allume avec ses modules, les moteurs avec les cuves. */
  F.archeArt = (S, mode) => {
    const ghost = mode === 'ghost', A = F.ARCHE, got = id => Math.min(1, ((S.arche && S.arche.got[id]) || 0) / 10);
    const fuelK = Math.min(1, ((S.arche && S.arche.fuel) || 0) / A.fuel), hull = ghost ? '#0f141a' : '#2a2f3d', edge = ghost ? '#33424a' : '#9fb3aa';
    let h = ghost ? '<g opacity=".7">' : `<ellipse class="arc-halo" cx="0" cy="0" rx="125" ry="44" fill="${F.beau ? F.B.g('h', '#f2b134') : '#f2b134'}" opacity="${F.beau ? '.28' : '.07'}"/>`;
    // ailes solaires (bouclier solaire de Brasier)
    const wk = ghost ? 0 : got('bouclier');
    for (const sg of [-1, 1]) {
      h += `<line x1="-62" y1="${sg * 8}" x2="-62" y2="${sg * 26}" stroke="${edge}" stroke-width="1.2"/><line x1="-30" y1="${sg * 8}" x2="-30" y2="${sg * 26}" stroke="${edge}" stroke-width="1.2"/>`;
      h += `<rect x="-78" y="${sg > 0 ? 26 : -38}" width="64" height="12" fill="${ghost ? '#10161c' : wk > 0 ? '#3a3410' : '#18202a'}" stroke="${ghost ? edge : wk > 0 ? '#e8d44d' : '#4d6158'}" stroke-width=".8"/>`;
      for (let i = 1; i < 8; i++) h += `<line x1="${-78 + i * 8}" y1="${sg > 0 ? 26 : -38}" x2="${-78 + i * 8}" y2="${sg > 0 ? 38 : -26}" stroke="${ghost ? '#1c262e' : wk > i / 8 ? '#e8d44d' : '#2c3a44'}" stroke-width=".6"/>`;
    }
    // moteurs (cuves d'hydrogène de Colosse) : lueur bleue selon le plein
    if (!ghost && fuelK > 0) h += `<ellipse class="arc-flame" cx="-124" cy="0" rx="${10 + 18 * fuelK}" ry="${5 + 6 * fuelK}" fill="${F.beau ? F.B.g('h', '#7fc4ff') : '#7fc4ff'}" opacity="${(0.15 + 0.45 * fuelK).toFixed(2)}"/>`;
    for (const y of [-11, 0, 11]) h += `<path d="M-100 ${y - 4}L-114 ${y - 7}V${y + 7}L-100 ${y + 4}z" fill="${ghost ? hull : '#3a3d52'}" stroke="${edge}" stroke-width=".8"/>`;
    h += `<rect x="-102" y="-17" width="18" height="34" rx="3" fill="${hull}" stroke="${edge}"/>`;
    // échine
    h += `<rect x="-86" y="-4" width="176" height="8" fill="${hull}" stroke="${edge}"/>`;
    for (let x = -82; x < 88; x += 8) h += `<path d="M${x} -4l4 8M${x + 4} 4l4 -8" stroke="${ghost ? '#1c262e' : '#4d6158'}" stroke-width=".6"/>`;
    // anneau de gravité qui tourne
    h += `<ellipse cx="-44" cy="0" rx="10" ry="34" fill="none" stroke="${ghost ? '#1c262e' : '#3a3d52'}" stroke-width="6"/>`;
    h += `<ellipse ${ghost ? '' : 'class="arc-ring"'} cx="-44" cy="0" rx="10" ry="34" fill="none" stroke="${edge}" stroke-width="1" stroke-dasharray="5 6"/>`;
    // six sections : une par monde, dix modules chacune ; les hublots s'allument
    A.sec.forEach((sc, i) => {
      const x = -20 + i * 17, k = ghost ? 0 : got(sc.id);
      h += `<rect x="${x}" y="-15" width="14" height="30" rx="4" fill="${ghost ? hull : k > 0 ? sc.c : '#232836'}" fill-opacity="${ghost ? 1 : (0.25 + 0.6 * k).toFixed(2)}" stroke="${ghost ? edge : k >= 1 ? sc.c : edge}" stroke-width="${k >= 1 ? 1.4 : 0.8}"/>`;
      for (let j = 0; j < 5; j++) { const on = !ghost && k * 10 > j * 2; h += `<rect x="${x + 5}" y="${-12 + j * 5.2}" width="4" height="2.6" fill="${on ? '#fff3c4' : ghost ? '#151b22' : '#141822'}" ${on && sc.id === 'cryo' ? 'class="blink"' : ''}/>`; }
    });
    // proue : passerelle vitrée
    h += `<path d="M84 -13Q108 -13 116 0Q108 13 84 13z" fill="${hull}" stroke="${edge}"/><path d="M96 -7Q108 -6 111 0Q108 6 96 7z" fill="${ghost ? '#151b22' : '#7fc4ff'}" fill-opacity="${ghost ? 1 : 0.55}"/>`;
    h += `<line x1="100" y1="-13" x2="104" y2="-26" stroke="${edge}"/><circle ${ghost ? 'class="blink"' : ''} cx="104" cy="-27" r="${ghost ? 1.6 : 1.8}" fill="${ghost ? '#5d6f68' : '#ff5d5d'}"/>`;
    if (!ghost) h += `<text x="30" y="27" text-anchor="middle" font-family="Chakra Petch, sans-serif" font-weight="700" font-size="7" letter-spacing="2" fill="#f2b134" opacity=".8" pointer-events="none">AUBE · ARCHE</text>`;
    return h + (ghost ? '</g>' : '');
  };
  function autelSVG(S, G) {
    let h = `<g class="hit" data-k="epave" tabindex="0" role="button" aria-label="Autel de Muski-1"><rect x="350" y="${G - 80}" width="92" height="84" fill="transparent"/>`;
    if (F.beau) h += F.B.autel(G) + '</g>';
    else {
    h += `<path d="M358 ${G}h76l-6 -10h-64z" fill="#4a4238" stroke="#2b241c"/><rect x="368" y="${G - 34}" width="56" height="24" fill="#5a5146" stroke="#2b241c"/><path d="M364 ${G - 34}h64l-4 -6h-56z" fill="#6a6052" stroke="#2b241c"/>`;
    h += `<path d="M384 ${G - 40}L382 ${G - 66}Q382 ${G - 74} 390 ${G - 74}H402Q410 ${G - 74} 410 ${G - 66}L408 ${G - 40}z" fill="#5a5146" stroke="#2b241c"/>`;
    // sceau de Muski-1 gravé dans la stèle : planète, orbite, petite fusée, rayons (remplace l'ancien triangle)
    { const cx = 396, cy = G - 59, am = '#ffb547';
      h += `<circle cx="${cx}" cy="${cy}" r="10.5" fill="#3f382f" stroke="#2b241c"/><circle cx="${cx}" cy="${cy}" r="9" fill="none" stroke="${am}" stroke-width=".9" stroke-dasharray="2 1.4"/>`;
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r1 = 11.5, r2 = i % 2 ? 13 : 14.5; h += `<line x1="${(cx + Math.cos(a) * r1).toFixed(1)}" y1="${(cy + Math.sin(a) * r1).toFixed(1)}" x2="${(cx + Math.cos(a) * r2).toFixed(1)}" y2="${(cy + Math.sin(a) * r2).toFixed(1)}" stroke="${am}" stroke-width=".9" opacity=".8"/>`; }
      h += `<circle cx="${cx - 2}" cy="${cy + 2.5}" r="3.2" fill="${am}" opacity=".85"/><ellipse cx="${cx - 2}" cy="${cy + 2.5}" rx="7" ry="2.4" fill="none" stroke="${am}" stroke-width=".8" transform="rotate(-20 ${cx - 2} ${cy + 2.5})"/>`;
      h += `<path d="M${cx + 4} ${cy - 7}l2.2 3.4v3.6h-4.4v-3.6z" fill="#ffe3a8" stroke="${am}" stroke-width=".5" transform="rotate(30 ${cx + 4} ${cy - 3})"/><circle class="blink" cx="${cx + 1.6}" cy="${cy - 1.2}" r=".9" fill="#ff8a5b"/>`;
      h += `<path d="M387 ${G - 46}h6M395 ${G - 46}h4M401 ${G - 46}h5M389 ${G - 43}h4M396 ${G - 43}h7" stroke="${am}" stroke-width=".7" opacity=".55"/>`; }
    h += `<g transform="translate(396 ${G - 22}) rotate(90) scale(.55)"><path d="M-7 -26h14v34q0 10 -7 14q-7 -4 -7 -14z" fill="#e6e8ef" stroke="#2b2d42"/><rect x="-7" y="-12" width="14" height="3" fill="#ff8a5b"/></g>`;
    h += `<circle class="glow" cx="396" cy="${G - 60}" r="10" fill="#ffb547" opacity=".12"/><circle class="blink" cx="374" cy="${G - 38}" r="1.8" fill="#ffcf5c"/><circle class="blink" cx="418" cy="${G - 38}" r="1.8" fill="#ffcf5c"/></g>`;
    }
    h += mono(396, G - 92, 'AUTEL', { a: 'middle', s: 9.5, c: '#ffb547' });
    { const L = F.autelL(S), lib = F.autelMax(S) - L.length; h += mono(396, G - 82, lib > 0 ? `${lib} à placer` : L.length === 1 ? `${F.MACH[L[0]].n.toUpperCase().split(' ')[0]} +5 %` : `${L.length} bénies +5 %`, { a: 'middle', s: 6.5, c: '#d8b27a' }); }
    return h;
  }
  /* Chantier de l'autel (retours de test 5) : les pierres arrivent une à une, au rythme de la mission.
     Les délais négatifs font reprendre l'animation là où elle en est quand la scène est redessinée. */
  function autelBuildSVG(m, G) {
    const p = Math.min(1, m.t / Math.max(1, m.dur));
    const st = (f, body) => { const d = (f * m.dur - m.t); return `<g class="ab-in" style="animation-delay:${d.toFixed(2)}s">${body}</g>`; };
    let h = `<g pointer-events="none">`;
    // échafaudage
    h += `<path d="M352 ${G}V${G - 82}M440 ${G}V${G - 82}M350 ${G - 82}H442M352 ${G - 40}H440M352 ${G}L440 ${G - 82}" stroke="#7d6a4f" stroke-width="1.6" fill="none" opacity=".75"/>`;
    h += `<line class="ab-rope" x1="396" y1="${G - 82}" x2="396" y2="${G - 70}" stroke="#9fb3aa" stroke-width=".9"/><g class="ab-hook"><rect x="391" y="${G - 70}" width="10" height="7" fill="#6a6052" stroke="#2b241c"/></g>`;
    h += st(0.02, `<path d="M358 ${G}h76l-6 -10h-64z" fill="#4a4238" stroke="#2b241c"/>`);
    h += st(0.22, `<rect x="368" y="${G - 34}" width="56" height="24" fill="#5a5146" stroke="#2b241c"/>`);
    h += st(0.42, `<path d="M364 ${G - 34}h64l-4 -6h-56z" fill="#6a6052" stroke="#2b241c"/>`);
    h += st(0.6, `<path d="M384 ${G - 40}L382 ${G - 66}Q382 ${G - 74} 390 ${G - 74}H402Q410 ${G - 74} 410 ${G - 66}L408 ${G - 40}z" fill="#5a5146" stroke="#2b241c"/>`);
    h += st(0.82, `<circle cx="396" cy="${G - 59}" r="9" fill="none" stroke="#ffb547" stroke-width=".9" stroke-dasharray="2 1.4"/><circle class="glow" cx="396" cy="${G - 59}" r="10" fill="#ffb547" opacity=".15"/>`);
    // poussière d'outil et étincelles
    h += `<circle class="ab-dust" cx="372" cy="${G - 4}" r="4" fill="#9fb3aa"/><circle class="ab-dust" cx="420" cy="${G - 4}" r="3" fill="#9fb3aa" style="animation-delay:-.7s"/>`;
    h += `<circle class="blink" cx="${384 + Math.round(p * 24)}" cy="${G - 36}" r="1.4" fill="#ffcf5c"/>`;
    h += `</g><g id="ab-pct">` + mono(396, G - 92, `AUTEL · ${Math.round(p * 100)} %`, { a: 'middle', s: 9.5, c: '#ffb547' }) + `</g>`;
    return h;
  }
  const PROBE_ART = {
    sat: '<rect x="-6" y="-5" width="12" height="10" fill="#dbe7e1" stroke="#2b2d42"/><rect x="-26" y="-3" width="18" height="6" fill="#2a5a8a" stroke="#7fc4ff" stroke-width=".8"/><rect x="8" y="-3" width="18" height="6" fill="#2a5a8a" stroke="#7fc4ff" stroke-width=".8"/><line x1="0" y1="-5" x2="0" y2="-11" stroke="#9fb3aa"/><circle class="blink" cx="0" cy="-12" r="1.8" fill="#ff5d5d"/>',
    ballon: '<circle cx="0" cy="-14" r="11" fill="#e8dcc0" stroke="#9fb3aa"/><path d="M-7 -6L-3 8M7 -6L3 8" stroke="#9fb3aa" stroke-width=".8"/><rect x="-4" y="8" width="8" height="6" fill="#ffb547" stroke="#2b2d42" stroke-width=".8"/><circle class="blink" cx="0" cy="11" r="1.2" fill="#46e0a0"/>',
    capsule: '<path d="M-12 -18Q0 -32 12 -18" fill="#ff8a5b" stroke="#2b2d42" stroke-width=".8"/><path d="M-11 -18L-4 -2M11 -18L4 -2" stroke="#9fb3aa" stroke-width=".7"/><path d="M-5 8L-4 -2H4L5 8z" fill="#dbe7e1" stroke="#2b2d42"/><rect x="-5" y="8" width="10" height="2" fill="#3a3d52"/>',
    drone: '<path d="M-12 -6L12 6M-12 6L12 -6" stroke="#9fb3aa" stroke-width="2"/><rect x="-5" y="-3" width="10" height="6" rx="2" fill="#46e0a0" stroke="#0f1513"/>' + [[-12, -6], [12, -6], [-12, 6], [12, 6]].map(([x, y]) => `<ellipse class="mk-spark" cx="${x}" cy="${y}" rx="6" ry="1.4" fill="#dbe7e1" opacity=".6"/>`).join('')
  };
  function probeSVG() {
    const p = F.probe; if (!p) return '';
    const el = (Date.now() - p.t0) / 1000;
    return `<g class="hit probe" data-k="probe" tabindex="0" role="button" aria-label="Sonde spatiale : cliquer pour la capter"><g class="probe-fly${p.dir < 0 ? ' rev' : ''}" style="animation-duration:${F.PROBE_DUR}s;animation-delay:-${el.toFixed(2)}s"><g transform="translate(0 ${p.y.toFixed(0)}) scale(1.5)"><circle r="22" fill="transparent"/><g class="probe-b">${PROBE_ART[p.s] || PROBE_ART.sat}</g></g></g></g>`;
  }
  /* L'ardoise du mini-jeu « Le trait de Muski », tout à gauche de la surface (le pendant du panneau des Confins, à droite).
     Un chevalet, une ardoise vert-noir, et dessus, à la craie, le plan d'une fusée à eau : la bouteille à l'envers, ses ailerons,
     l'eau au tiers (craie bleue), l'air sous pression, sa rampe et la trajectoire en pointillés. Un clic ouvre le mini-jeu. */
  function traitSVG(G) {
    const CR = '#e9efe9', BL = '#8fd3ff', AM = '#f3d9a0', SC = 'font-family="Segoe Print, Bradley Hand, Comic Sans MS, cursive"';
    const tr = (d, c = CR, w = 1, o = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
    // dessinée à x -106…-6, puis réduite ×0,75 et posée juste à gauche du monte-charge (cadre de x -26 à 40) : le haut arrive à la hauteur de « MONTE-CHARGE »
    return `<g class="hit trait-sign" data-k="trait" data-tip="Le trait de Muski : le mini-jeu de dessin" tabindex="0" role="button" aria-label="Ardoise de Muski : ouvrir le mini-jeu Le trait de Muski" transform="translate(48.25 ${G / 4}) scale(.75)">
      <rect x="-106" y="${G - 170}" width="100" height="170" fill="transparent"/>
      <circle class="ex-glow" cx="-55" cy="${G - 86}" r="44" fill="#ffb547" opacity=".22" pointer-events="none"/>
      <path d="M-56 ${G - 124}V${G}" stroke="#3d3226" stroke-width="3"/>
      <path d="M-80 ${G - 54}L-92 ${G}M-30 ${G - 54}L-18 ${G}" stroke="#5a4a36" stroke-width="3.5" stroke-linecap="round"/>
      <g transform="rotate(-2 -55 ${G - 88})">
        <rect class="tr-cadre" x="-99" y="${G - 124}" width="88" height="72" rx="2.5" fill="#5a4a36" stroke="#2b241c" stroke-width="1"/>
        <rect x="-96" y="${G - 121}" width="82" height="66" rx="1.5" fill="#1c2925"/>
        <g transform="translate(-96 ${G - 121})" pointer-events="none">
          ${tr('M6 54q22 -7 46 1M40 8q14 4 30 -2', '#ffffff', 7, 'opacity=".05"')}
          ${tr('M10 12V46M8.5 12h3M8.5 46h3', CR, 0.6, 'opacity=".6"')}
          <text x="7" y="31" ${SC} font-size="3.6" fill="${CR}" opacity=".7" transform="rotate(-90 7 31)">40 cm</text>
          ${tr('M19 44V22Q19 14 24 9.5Q29 14 29 22V44')}
          ${tr('M19 44Q19 47.5 22.5 48.5V51.5M29 44Q29 47.5 25.5 48.5V51.5')}
          ${tr('M19 37L13 47.5L19 45.5M29 37L35 47.5L29 45.5')}
          ${tr('M19.6 34.5H28.4', BL, 0.9, 'stroke-dasharray="1.6 1.2"')}
          ${tr('M20 38.5l4 -4M20 42.5l8 -8M22.5 44l6 -6M26.5 44l2 -2', BL, 0.7, 'opacity=".85"')}
          ${tr('M31 39h5', AM, 0.6)}<text x="37" y="40.3" ${SC} font-size="4.2" fill="${BL}">eau ⅓</text>
          ${tr('M31 25h5', AM, 0.6)}<text x="37" y="26.3" ${SC} font-size="4.2" fill="${CR}">air 4 bar</text>
          ${tr('M24 51.5V55M13 55H35M17 55L15 60M31 55L33 60', CR, 0.9)}
          ${tr('M33 11Q52 -3 72 28', AM, 0.8, 'stroke-dasharray="2 2.4"')}
          ${tr('M72 28l-3.4 -1.2M72 28l.2 -3.6', AM, 0.8)}
          <text x="58" y="50" text-anchor="middle" ${SC} font-size="5.6" fill="${AM}">fusée à eau</text>
          ${tr('M46 52.5q12 1.6 24 -.4', AM, 0.6, 'opacity=".8"')}
        </g>
        <rect x="-98" y="${G - 55}" width="86" height="3.5" rx="1" fill="#6b5a42"/>
        <rect x="-36" y="${G - 57.5}" width="9" height="2.5" rx="1" fill="#f1f1ea"/>
      </g></g>`
      + mono(7, G - 112, 'LE TRAIT', { a: 'middle', s: 8.5, c: '#ffb547' }) + mono(7, G - 102, 'DE MUSKI', { a: 'middle', s: 8.5, c: '#ffb547' });
  }

  /* Gagnés au bout du Trait de Muski (F.routeCraie) : la route de craie dans le ciel, avec une navette qui y file,
     et l'ami de craie qui se promène devant le hangar (clic : il répond). Même dessin que dans minijeux/trait/js/fin.js. */
  const craieLigne = (d, w) => `<g fill="none" stroke-linecap="round" pointer-events="none"><path d="${d}" stroke="#ffc766" stroke-opacity=".12" stroke-width="${w * 3.4}"/><path d="${d}" stroke="#ffe2a0" stroke-opacity=".62" stroke-width="${w}" stroke-dasharray="17 1.5 9 1 26 2"/></g>`;
  const phase = s => `animation-delay:-${(Date.now() / 1000 % s).toFixed(2)}s`;   // redessiner la scène ne fait pas sauter l'animation
  function routeSVG(G) {
    const d = `M6 ${G - 124}C30 ${G - 330} 190 ${G - 350} 380 ${G - 330}S720 ${G - 420} 1060 ${G - 640}`;
    return craieLigne(d, 3) + `<g class="route-nav" style="offset-path:path('${d}');${phase(24)}" pointer-events="none"><path d="M-34 0H-8" stroke="#ffe2a0" stroke-opacity=".5" stroke-width="2.500" stroke-linecap="round"/><path d="M9 0L2 -4.500H-6V4.500H2z" fill="#e8efec"/><rect x="-6" y="-4.500" width="3" height="9" fill="#ffb547"/></g>`;
  }
  /* 300 étoiles : un seul chemin (marche, vol au-dessus du hangar, marche, envol, glissade sur toute la route, retour).
     Les images clés sont calculées une fois d'après les vraies longueurs. Rend la durée du tour, en secondes. */
  let volT = 0;
  function amiVol(G) {
    if (volT) return volT;
    const y = G + 3, SEG = [ // [morceau de chemin, secondes, pause après, sorte]
      [`M132 ${y}H345`, 13, 2, 'marche'], [`C430 ${y - 70} 400 ${y - 190} 270 ${y - 185}S70 ${y - 120} 132 ${y}`, 8, 2, 'vol'], [`H345`, 13, 1, 'marche'],
      [`C520 ${y - 180} 760 ${G - 760} 1060 ${G - 640}`, 7, 0, 'vol'], [`C720 ${G - 420} 570 ${G - 310} 380 ${G - 330}C190 ${G - 350} 30 ${G - 330} 6 ${G - 124}`, 11, 0, 'glisse'], [`C20 ${G - 190} 120 ${G - 190} 132 ${y}`, 3, 4, 'vol']];
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'), T = SEG.reduce((a, s) => a + s[1] + s[2], 0), D = SEG.map((s, i) => { p.setAttribute('d', SEG.slice(0, i + 1).map(q => q[0]).join('')); return p.getTotalLength(); }), L = D[D.length - 1];
    let t = 0, a = 0; const dist = [], rot = [], feu = [], pc = x => (100 * x / T).toFixed(2) + '%';
    SEG.forEach(([, d, pause, sorte], i) => {
      const vol = sorte === 'vol';
      dist.push(`${pc(t)}{offset-distance:${(100 * a / L).toFixed(2)}%;animation-timing-function:${sorte === 'glisse' ? 'ease-in' : vol ? 'ease-in-out' : 'linear'}}`, `${pc(t + d)}{offset-distance:${(100 * D[i] / L).toFixed(2)}%}`);
      feu.push(`${pc(t + 0.01)}{opacity:${vol ? 1 : 0}}`, `${pc(t + d - 0.05)}{opacity:${vol ? 1 : 0}}`, `${pc(t + d)}{opacity:0}`);
      if (vol) rot.push(`${pc(t)}{transform:rotate(0deg)}`, `${pc(t + d * 0.5)}{transform:rotate(${i === 1 ? -14 : 12}deg)}`, `${pc(t + d - 0.3)}{transform:rotate(0deg)}`);
      else if (sorte === 'glisse') for (let k = 0; k <= 10; k++) { // penché comme la pente (la glissade accélère : même départ doux que ease-in)
        const u = k / 10, e = Math.pow(u, 1.7), l = a + (D[i] - a) * e, A = p.getPointAtLength(Math.max(a, l - 4)), B = p.getPointAtLength(Math.min(D[i], l + 4)); rot.push(`${pc(t + 0.1 + (d - 0.2) * u)}{transform:rotate(${Math.max(-68, Math.min(20, Math.atan2(A.y - B.y, A.x - B.x) * 57.3)).toFixed(0)}deg)}`); }
      a = D[i]; t += d + pause;
    });
    const st = document.createElement('style'); st.textContent = `.ami-max{offset-path:path('${SEG.map(q => q[0]).join('')}');offset-rotate:0deg;animation:amiD ${T}s linear infinite}.ami-max .ami-r{animation:amiR ${T}s linear infinite}.ami-max .ami-f{opacity:0;animation:amiF ${T}s linear infinite}@keyframes amiD{${dist.join('')}100%{offset-distance:100%}}@keyframes amiR{${rot.join('')}100%{transform:rotate(0deg)}}@keyframes amiF{${feu.join('')}100%{opacity:0}}@media (prefers-reduced-motion:reduce){.ami-max,.ami-max .ami-r,.ami-max .ami-f{animation:none}.ami-max{transform:none;offset-distance:3%}}`;
    document.head.append(st);
    // une couleur au hasard toutes les 3 à 7 s, jamais deux fois la même (pas de violet : c'est la rouille)
    const COL = ['#f4f7f2', '#ffd24a', '#ff8a5b', '#ff7fae', '#5cc8f0', '#46e0a0', '#a8e05a', '#ff5d5d']; let c = 0;
    const teinte = () => { c = (c + 1 + Math.floor(Math.random() * (COL.length - 1))) % COL.length; document.documentElement.style.setProperty('--ami', COL[c]); setTimeout(teinte, 3000 + Math.random() * 4000); }; teinte();
    return (volT = T);
  }
  function amiSVG(G) {
    const max = F.routeMax && amiVol(G);
    return `${max ? `<g><g class="ami-x ami-max" style="${phase(max)}"><g class="ami-r" style="${phase(max)}"><path class="ami-f" style="${phase(max)}" d="M-7 1l2.500 9l2.500 -9zM2 1l2.500 9l2.500 -9z" fill="#ffb547"/>` : `<g transform="translate(0 ${G + 3})"><g class="ami-x" style="${phase(40)}"><g>`}<g class="hit ami" data-k="ami" data-tip="L’ami de craie" tabindex="0" role="button" aria-label="L’ami de craie : lui dire bonjour"><rect x="-17" y="-38" width="34" height="40" fill="transparent"/><g class="ami-b"><g fill="none" class="ami-c" stroke="#f4f7f2" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M-8 -26h16q6 0 6 6v10q0 6 -6 6h-16q-6 0 -6 -6v-10q0 -6 6 -6z" fill="#1c2925" fill-opacity=".45"/><path d="M-6 -21h12q4 0 4 4.500q0 4.500 -4 4.500h-12q-4 0 -4 -4.500q0 -4.500 4 -4.500zM0 -26v-5M-2 -33a2 2 0 1 1 4 0a2 2 0 1 1 -4 0M-8 -4v4h5v-4M3 -4v4h5v-4"/></g><circle cx="-4" cy="-16.500" r="1.7" fill="#ffe2a0"/><circle cx="4" cy="-16.500" r="1.7" fill="#ffe2a0"/></g></g></g></g></g>`;
  }

  /* Petits dessins des objets de Muski (centrés sur 0,0, environ 20 unités). Servent à la vitrine du décor et à sa fiche. */
  F.OBJ_ICON = {
    cle: '<path d="M-8 6l10 -10" stroke="#ffcf5c" stroke-width="3" stroke-linecap="round"/><path d="M2 -4a5 5 0 1 1 5 -3l-3 -1l-1 3z" fill="#ffcf5c"/>',
    chaussette: '<path d="M-3 -9h7v10q0 5 -5 6h-6q-3 0 -3 -3q0 -3 4 -3h3z" fill="#e07a9a"/><path d="M-3 -6h7" stroke="#fff" stroke-width="1.4"/>',
    thermos: '<rect x="-4" y="-8" width="8" height="16" rx="2" fill="#5cc8f0"/><rect x="-3" y="-10" width="6" height="3" rx="1" fill="#9fb3aa"/><path d="M-4 -2h8" stroke="#05070b" stroke-width="1"/>',
    huile: '<path d="M-5 -2h10v9h-10z" fill="#c9a24a"/><path d="M-2 -2v-4h4v4" fill="#c9a24a"/><path d="M2 -5l5 -3" stroke="#c9a24a" stroke-width="1.6"/><path d="M8 -6q1 3 0 4" stroke="#ffcf5c" stroke-width="1.2" fill="none"/>',
    canard: '<path d="M-7 2q0 6 7 6q7 0 7 -6q-2 -3 -5 -2q1 -6 -3 -7q-5 0 -4 5q-3 -1 -2 4z" fill="#ffd24a"/><path d="M-4 -4l-4 1l4 1z" fill="#ff8a3d"/><circle cx="-2" cy="-4" r=".9" fill="#05070b"/>',
    carte: '<rect x="-8" y="-6" width="16" height="12" rx="1" fill="#e8dcc0"/><circle cx="3" cy="0" r="3.4" fill="#f2b134"/><ellipse cx="3" cy="0" rx="5.5" ry="1.3" fill="none" stroke="#8a6a2a" stroke-width=".8"/><path d="M-6 -2h4M-6 1h4" stroke="#8a7a60" stroke-width=".8"/>',
    aimant: '<path d="M-6 -6v6a6 6 0 0 0 12 0v-6h-4v6a2 2 0 0 1 -4 0v-6z" fill="#ff5d5d"/><rect x="-6" y="-8" width="4" height="3" fill="#dbe7e1"/><rect x="2" y="-8" width="4" height="3" fill="#dbe7e1"/>',
    plan: '<path d="M-8 -6l5 -2l6 2l5 -2v13l-5 2l-6 -2l-5 2z" fill="#d6c79a"/><path d="M-4 -1l3 3l4 -4" stroke="#ff5d5d" stroke-width="1.2" fill="none"/>',
    disquette: '<rect x="-7" y="-7" width="14" height="14" rx="1" fill="#3a6ad0"/><rect x="-4" y="-7" width="8" height="5" fill="#dbe7e1"/><rect x="-4" y="2" width="8" height="5" fill="#9fb3aa"/>',
    fusee: '<path d="M0 -10q4 5 4 10v5h-8v-5q0 -5 4 -10z" fill="#c8a06a"/><path d="M-4 3l-3 5h3zM4 3l3 5h-3z" fill="#ff8a5b"/><circle cx="0" cy="-2" r="1.5" fill="#5cc8f0"/>'
  };
  Object.assign(F.OBJ_ICON, {
    meteorite: '<path d="M-6 2l3 -7l6 -1l4 5l-2 7l-7 1z" fill="#6a5a6e"/><path d="M-2 -2l2 1M2 3l2 -1" stroke="#ff9a5b" stroke-width="1.4"/><path d="M-9 -8l3 3M-7 -10l2 3" stroke="#ffcf5c" stroke-width="1"/>',
    oeuf: '<ellipse cx="0" cy="1" rx="5.5" ry="7.5" fill="#b89ac8"/><circle cx="-2" cy="-2" r="1.2" fill="#7a5a8a"/><circle cx="2" cy="3" r="1.5" fill="#7a5a8a"/>',
    plume: '<path d="M-7 8q2 -12 12 -16q-1 10 -12 16z" fill="#cfdce6"/><path d="M-7 8l10 -13" stroke="#8a9aa6" stroke-width="1"/>',
    ver: '<path d="M-8 4q3 -6 6 0t6 0t5 -3" fill="none" stroke="#b6ff7a" stroke-width="3" stroke-linecap="round"/><circle cx="9" cy="1" r="3" fill="#e4ffb0" opacity=".5"/>',
    fossile: '<circle cx="0" cy="0" r="8" fill="#8a7a60"/><path d="M0 0a1.5 1.5 0 1 1 3 0a4 4 0 1 1 -8 0a6.5 6.5 0 1 1 13 0" fill="none" stroke="#3a3024" stroke-width="1.3"/>',
    cristal: '<path d="M0 -9l4 6l-1 10h-6l-1 -10z" fill="#ff7a4a"/><path d="M-6 -2l2 3v6h-3l-1 -6z" fill="#ff9a5b"/><path d="M0 -9v16" stroke="#ffd0a0" stroke-width=".8"/>',
    lampe: '<path d="M-5 -4h10l-2 10h-6z" fill="#9fb3aa"/><circle cx="0" cy="-5" r="4" fill="#ffcf5c"/><path d="M-3 -9q3 -4 6 0" fill="none" stroke="#9fb3aa" stroke-width="1.4"/>',
    badge: '<path d="M-4 -9l4 5l4 -5v5l-4 4l-4 -4z" fill="#5cc8f0"/><circle cx="0" cy="3" r="5.5" fill="#ffb547"/><path d="M0 0l1 2h2l-2 1.5l1 2l-2 -1.3l-2 1.3l1 -2l-2 -1.5h2z" fill="#fff"/>',
    cassette: '<rect x="-9" y="-6" width="18" height="12" rx="1.5" fill="#3a3d52"/><rect x="-6" y="-4" width="12" height="4" fill="#e8dcc0"/><circle cx="-4" cy="3" r="1.8" fill="#9fb3aa"/><circle cx="4" cy="3" r="1.8" fill="#9fb3aa"/>',
    bouchons: '<path d="M-7 -2a3 3 0 0 1 6 0v6h-6z" fill="#ffb547"/><path d="M1 -4a3 3 0 0 1 6 0v6h-6z" fill="#ff8a5b"/>',
    photo: '<rect x="-8" y="-8" width="16" height="16" fill="#e8e8e8"/><rect x="-6" y="-6" width="12" height="9" fill="#1c4a48"/><rect x="-3" y="-4" width="6" height="5" rx="1" fill="#dbe7e1"/><circle cx="-1.2" cy="-2" r=".7" fill="#05070b"/><circle cx="1.2" cy="-2" r=".7" fill="#05070b"/>',
    tasse: '<path d="M-6 -6h10v10q0 3 -3 3h-4q-3 0 -3 -3z" fill="#f2ede0"/><path d="M4 -3a3 3 0 0 1 0 6" fill="none" stroke="#f2ede0" stroke-width="1.6"/><path d="M-4 -1h6" stroke="#ff5d5d" stroke-width="1.2"/>',
    craie: '<path d="M-9 7q5 -5 9 -1t9 -2" fill="none" stroke="#ffd98a" stroke-width="1.6" stroke-linecap="round"/><path d="M-3 1l8 -10l4 3l-8 10l-4 1z" fill="#fff1d0"/><path d="M1 -4l4 3" stroke="#ffb547" stroke-width="2"/>'
  });
  /* Vitrine. Avant le hangar : une caisse à trésors à gauche du monte-charge. Ensuite : une armoire vitrée
     contre la façade du hangar, à gauche de la porte, avec chaque trouvaille en miniature (22 places). */
  function vitrineSVG(S, G) {
    const V = S.vitrine || {}, L = F.VITRINE, n = L.filter(o => V[o.id]).length;
    const lbl = `Vitrine de Muski : ${n} sur ${L.length}`;
    if (!S.hangar) {
      const x = 110, y = G - 22;   // entre le monte-charge et l'épave (le coin gauche est à l'ardoise du Trait de Muski)
      let v = `<g class="hit" data-k="vitrine" tabindex="0" role="button" aria-label="${lbl}"><rect class="vbody" x="${x}" y="${y}" width="28" height="22" rx="2" fill="#3a3122" stroke="#ffb547" stroke-opacity=".7"/><path d="M${x} ${y + 7}h28M${x + 14} ${y}v7" stroke="#2b241c" stroke-width="1.5"/>`;
      L.filter(o => V[o.id]).slice(0, 3).forEach((o, i) => { v += `<g transform="translate(${x + 6 + i * 8} ${y - 2}) scale(.3)">${F.OBJ_ICON[o.id]}</g>`; });
      return v + '</g>' + mono(x + 14, y - 10, `${n}/${L.length}`, { a: 'middle', s: 8, c: '#ffb547' });
    }
    const x = 146, y = G - 66, cols = 4;
    let v = `<g class="hit" data-k="vitrine" tabindex="0" role="button" aria-label="${lbl}">`;
    v += `<rect class="vbody" x="${x}" y="${y}" width="56" height="62" rx="2" fill="#1a2422" stroke="#7fc4ff" stroke-opacity=".55" stroke-width="1.5"/><rect x="${x + 3}" y="${y + 3}" width="50" height="54" fill="#0b1a2c" opacity=".9"/>`;
    L.forEach((o, i) => {
      const cx = x + 10 + (i % cols) * 12, cy = y + 8 + Math.floor(i / cols) * 9;
      if (i % cols === 0) v += `<path d="M${x + 3} ${cy + 4.3}h50" stroke="#2c4248" stroke-width=".8"/>`;
      v += V[o.id] ? `<g transform="translate(${cx} ${cy}) scale(.3)">${F.OBJ_ICON[o.id]}</g>` : `<circle cx="${cx}" cy="${cy + 1}" r=".9" fill="#2c4248"/>`;
    });
    if (V.craie) v += `<g transform="translate(${x + 46} ${y + 53}) scale(.3)">${F.OBJ_ICON.craie}</g>`; // hors collection : dernière place, en bas à droite
    v += `<path d="M${x + 6} ${y + 6}l6 0M${x + 7} ${y + 8}l4 34" stroke="#dbe7e1" stroke-opacity=".1" stroke-width="2"/><rect x="${x + 2}" y="${y + 58}" width="52" height="4" fill="#2f433b"/>`;
    return v + '</g>' + mono(x + 28, y - 11, `VITRINE ${n}/${L.length}`, { a: 'middle', s: 7.5, c: '#7fc4ff' });
  }
  function hangarSVG(S, G) {
    const nParts = Object.values(S.parts || {}).reduce((a, b) => a + b, 0), crates = Math.min(6, Math.ceil(nParts / 3));
    let h = `<g class="hit open" data-k="hangar" tabindex="0" role="button" aria-label="Hangar d'assemblage">`;
    // halle nervurée
    h += F.beau ? `<ellipse cx="240" cy="${G + 1}" rx="122" ry="6" fill="#000" opacity=".45"/><path d="M142 ${G}V${G - 62}Q146 ${G - 104} 240 ${G - 108}Q334 ${G - 104} 338 ${G - 62}V${G}z" fill="url(#g-halle)" stroke="#8fb4c4" stroke-opacity=".7" stroke-width="1.6"/><path d="M146 ${G - 64}Q152 ${G - 100} 240 ${G - 104}Q328 ${G - 100} 334 ${G - 64}" fill="none" stroke="#dff3ff" stroke-opacity=".28" stroke-width="3"/><path d="M142 ${G - 14}h196v14h-196z" fill="#000" opacity=".28"/>`
      : `<path d="M142 ${G}V${G - 62}Q146 ${G - 104} 240 ${G - 108}Q334 ${G - 104} 338 ${G - 62}V${G}z" fill="#1c2a2e" stroke="#7fc4ff" stroke-opacity=".55" stroke-width="2"/>`;
    h += [164, 188, 212, 268, 292, 316].map(x => `<line x1="${x}" y1="${G - 2}" x2="${x}" y2="${G - 96 + Math.abs(x - 240) * 0.33}" stroke="#2c4248" stroke-width="2"/>`).join('');
    h += `<path d="M146 ${G - 66}Q240 ${G - 112} 334 ${G - 66}" fill="none" stroke="#2c4248" stroke-width="2"/>`;
    // bande de hublots éclairés
    h += [160, 176, 304, 320].map(x => `${F.beau ? `<circle cx="${x + 4.5}" cy="${G - 71}" r="15" fill="url(#g-halo)"/>` : ''}<rect x="${x}" y="${G - 74}" width="9" height="6" rx="1.5" fill="#ffcf5c" opacity=".75"/>`).join('');
    // grande porte ouverte : lumière, plan bleu au fond
    h += `<rect x="214" y="${G - 62}" width="52" height="62" fill="#0b1a2c"/>${F.beau ? `<ellipse cx="240" cy="${G - 30}" rx="60" ry="46" fill="url(#g-bleu)"/><path d="M214 ${G}L190 ${G + 8}H290L266 ${G}z" fill="#9fd4ff" opacity=".28"/>` : `<path d="M214 ${G}L198 ${G + 6}H282L266 ${G}z" fill="#7fc4ff" opacity=".12"/>`}`;
    h += `<rect x="219" y="${G - 56}" width="42" height="40" fill="#0d2a4a" stroke="#7fc4ff" stroke-opacity=".5"/><path d="M226 ${G - 46}h28M226 ${G - 38}h20M226 ${G - 30}h24M240 ${G - 54}v36" stroke="#7fc4ff" stroke-opacity=".55"/>`;
    h += `<path d="M208 ${G - 64}h64" stroke="#ffb547" stroke-width="3"/><path d="M208 ${G - 64}l-4 64M272 ${G - 64}l4 64" stroke="#46524f" stroke-width="3"/>`;
    // portique sur le toit et projecteur
    h += `<path d="M196 ${G - 104}v-14h88v14M196 ${G - 118}l12 -8h64l12 8" fill="none" stroke="#9fb3aa" stroke-width="1.6"/><line x1="240" y1="${G - 126}" x2="240" y2="${G - 106}" stroke="#9fb3aa" stroke-width="1.2"/><circle class="blink" cx="284" cy="${G - 118}" r="2.5" fill="#ff5d5d"/>`;
    // caisses de pièces devant la porte
    for (let i = 0; i < crates; i++) h += `<rect x="${118 + (i % 2) * 12}" y="${G - 12 - Math.floor(i / 2) * 12}" width="11" height="12" fill="#3a3122" stroke="#ffb547" stroke-opacity=".6"/>`;
    h += `<path d="M300 ${G - 12}h26v12h-26z" fill="#22302c" stroke="#46e0a0" stroke-opacity=".5"/><circle class="blink" cx="306" cy="${G - 6}" r="1.6" fill="#46e0a0"/>`;
    if (S.vitrine && S.vitrine.fusee) h += `<g transform="translate(344 ${G})"><path d="M0 -26q4 6 4 12v10h-8v-10q0 -6 4 -12z" fill="#c8a06a" stroke="#2b241c" stroke-width=".8"/><path d="M-4 -6l-4 6h4zM4 -6l4 6h-4z" fill="#ff8a5b"/><circle cx="0" cy="-15" r="1.6" fill="#5cc8f0"/></g>`;
    return h + '</g>';
  }
  // petite radio posée sur le toit du hangar : un clic change de station (la 4e est « Silence », LED rouge)
  function radioSVG(G) {
    const st = F.Sfx && F.Sfx.station ? F.Sfx.station() : { id: 'usine', n: 'Usine' }, on = !!st.id;
    const x = 296, y = G - 106;
    let r = `<g class="radio" data-k="radio" data-tip="Radio : ${st.n} · clic pour changer" tabindex="0" role="button" aria-label="Radio du hangar : ${st.n}. Cliquer pour changer de musique">`;

    r += `<line x1="${x + 20}" y1="${y}" x2="${x + 27}" y2="${y - 13}" stroke="#9fb3aa" stroke-width="1.2"/><circle cx="${x + 27}" cy="${y - 13}" r="1.3" fill="#9fb3aa"/>`;
    r += `<rect class="rbody" x="${x}" y="${y}" width="26" height="14" rx="2.5" fill="#3a3122" stroke="#9fb3aa" stroke-width="1.2"/>`;
    r += `<circle cx="${x + 7}" cy="${y + 7}" r="4.2" fill="#22302c" stroke="#5d6b66" stroke-width=".8"/><path d="M${x + 4} ${y + 7}h6M${x + 7} ${y + 4}v6" stroke="#5d6b66" stroke-width=".6"/>`;
    r += `<rect x="${x + 13}" y="${y + 3}" width="10" height="4" rx="1" fill="#14201d"/><line x1="${x + 15 + (F.Sfx && F.Sfx.prefs ? ((F.Sfx.prefs.station || 0) % 4) * 2 : 0)}" y1="${y + 3}" x2="${x + 15 + (F.Sfx && F.Sfx.prefs ? ((F.Sfx.prefs.station || 0) % 4) * 2 : 0)}" y2="${y + 7}" stroke="#ffb547" stroke-width=".8"/>`;
    r += `<circle cx="${x + 20}" cy="${y + 10.5}" r="1.8" fill="${on ? '#5cc8f0' : '#ff5d5d'}"/><circle cx="${x + 20}" cy="${y + 10.5}" r="3.4" fill="${on ? '#5cc8f0' : '#ff5d5d'}" opacity=".25"/>`;
    if (on) r += `<text class="rnote" x="${x + 24}" y="${y - 2}" font-size="8" fill="#7fc4ff">♪</text><text class="rnote n2" x="${x + 16}" y="${y - 3}" font-size="7" fill="#7fc4ff">♫</text>`;
    return r + '</g>';
  }
  F.GX = 40; F.GY = 34; F.CW = 70;

  /* ---------- Orbite ---------- */
  /* Écran de navigation (Terminal Aube) : remplace la demi-planète en bas de l'orbite. */
  function navScreen(S, msg) {
    const X0 = 30, X1 = 970, Y0 = 292, Y1 = 414;
    let h = `<g pointer-events="none"><defs><pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="2" fill="#46e0a0" opacity=".035"/></pattern></defs>`;
    h += `<rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" rx="8" fill="#0b100e" stroke="#2f433b" stroke-width="2"/>`;
    h += `<rect x="${X0 + 8}" y="${Y0 + 8}" width="${X1 - X0 - 16}" height="${Y1 - Y0 - 16}" rx="4" fill="#06100c"/><rect x="${X0 + 8}" y="${Y0 + 8}" width="${X1 - X0 - 16}" height="${Y1 - Y0 - 16}" rx="4" fill="url(#scan)"/>`;
    for (let x = X0 + 40; x < X1; x += 60) h += `<line x1="${x}" y1="${Y0 + 10}" x2="${x}" y2="${Y1 - 10}" stroke="#46e0a0" stroke-opacity=".04"/>`;
    // Garock : l'émetteur d'où partent les routes
    h += `<path d="M482 ${Y0}A18 18 0 0 1 518 ${Y0}" fill="#1d5e57" stroke="#7fd1c7" stroke-opacity=".6" stroke-width="1.5"/><circle class="blink" cx="500" cy="${Y0 - 9}" r="2" fill="#46e0a0"/>`;
    h += mono(X0 + 18, Y0 + 24, 'NAV · ORBITE DE GAROCK · 120 KM', { s: 10, c: '#46e0a0', ls: 1.5 });
    h += mono(X1 - 18, Y0 + 24, `MONDES ${F.CONQ_IDS.filter(id => S.worlds[id].landed).length} / ${F.CONQ_IDS.length}${S.quai ? ' · QUAI OK' : ''}`, { a: 'end', s: 10, c: '#9fb3aa', ls: 1.5 });
    h += `<line x1="${X0 + 16}" y1="${Y0 + 32}" x2="${X1 - 16}" y2="${Y0 + 32}" stroke="#2f433b"/>`;
    F.CONQ_IDS.forEach((id, i) => {
      const C = F.CONQ[id], O = S.worlds[id], W = F.WORLDS.find(w => w.id === id), x = 122 + i * 189, y = Y0 + 50;
      const open = F.worldOpen(S, id), here = S.mission && S.mission.dest === id;
      const col = O.landed ? C.land.mark : here ? '#ffb547' : open ? '#dbe7e1' : '#4d6158';
      h += `<circle cx="${x - 70}" cy="${y - 4}" r="4" fill="${W ? W.c1 : '#9fb3aa'}" opacity="${open || O.landed ? 1 : .4}"/>`;
      h += `<text x="${x - 60}" y="${y}" font-family="Chakra Petch, sans-serif" font-weight="700" font-size="13" fill="${col}">${esc(C.n.toUpperCase())}</text>`;
      h += mono(x - 60, y + 16, `Δv ${C.dvPlan ? fr(C.dvPlan) : '—'} m/s`, { s: 9.5, c: '#7d948a' });
      const st = O.landed ? `${O.ext.length} extr. · stock ${fr(+O.stock || 0)}` : here ? (S.mission.left > 0 ? 'capsule en route' : 'en orbite : pose-la') : open ? 'ouvert' : `après ${F.needTxt(S, id)}`;
      h += mono(x - 60, y + 30, st, { s: 9.5, c: here ? '#ffb547' : O.landed ? '#9fb3aa' : '#4d6158' });
      const k = O.landed ? Math.max(0, Math.min(1, (+O.stock || 0) / (C.stockCap || 1))) : 0;
      h += `<rect x="${x - 60}" y="${y + 36}" width="120" height="3" fill="#1b2622"/><rect x="${x - 60}" y="${y + 36}" width="${(120 * k).toFixed(1)}" height="3" fill="${C.land.mark}"/>`;
    });
    h += mono(X0 + 18, Y1 - 16, '> ' + msg, { s: 10.5, c: '#ffb547' }) + `<rect class="blink" x="${Math.min(X1 - 30, X0 + 30 + msg.length * 6.4)}" y="${Y1 - 25}" width="7" height="11" fill="#ffb547" opacity=".8"/>`;
    return h + '</g>';
  }
  F.drawOrbite = function (S) {
    const rnd = F.rng(7);
    let s = `<svg viewBox="0 0 1000 420" class="lsvg" role="group" aria-label="Orbite de Garock">`;
    s += `<rect x="-2200" width="5400" height="420" fill="#05070b"/>` + F.wingsSky(F.rng(19), 360);
    if (F.beau) for (let i = 0; i < 4; i++) s += art('voie', -2200 + i * 1350, 0, 1350.5, 420);
    s += F.ambOrbitBack();
    for (let i = 0; i < 160; i++) s += `<circle cx="${(rnd() * 1000).toFixed(0)}" cy="${(rnd() * 360).toFixed(0)}" r="${(rnd() * 1.1 + 0.3).toFixed(1)}" fill="#fff" opacity="${(rnd() * 0.5 + 0.2).toFixed(2)}"/>`;
    s += mono(24, 30, 'ORBITE · 120 KM', { c: '#5cc8f0', ls: 2 });
    for (const w of F.WORLDS) {
      s += `<g class="hit" data-k="world" data-id="${w.id}" tabindex="0" role="button" aria-label="${esc(w.n)}">`;
      s += `<circle cx="${w.x}" cy="${w.y}" r="${w.r + 14}" fill="transparent"/>`;
      if (F.beau) { // planète peinte (l'image déborde de 12 % pour l'atmosphère) ; Colosse passe au milieu de ses anneaux
        const k = w.r * 1.12, an = (b, d) => `<g transform="rotate(-12 ${w.x} ${w.y})" fill="none" pointer-events="none">${[[16, '#f2b134', .55, 2.6], [21, '#e9d3a0', .4, 3.4], [26, '#b8743a', .35, 1.6]].map(([e, c, o, l]) => `<path d="M${w.x - w.r - e} ${w.y}a${w.r + e} ${(w.r + e) * .17} 0 0 ${d} ${2 * (w.r + e)} 0" stroke="${c}" stroke-opacity="${b ? o * .6 : o}" stroke-width="${l}"/>`).join('')}</g>`;
        s += (w.id === 'colosse' ? an(1, 1) : '') + art(w.id, w.x - k, w.y - k, 2 * k, 2 * k) + (w.id === 'colosse' ? an(0, 0) : '');
      } else s += `<circle cx="${w.x}" cy="${w.y}" r="${w.r}" fill="${w.c1}" opacity=".55"/><circle cx="${w.x - w.r * 0.3}" cy="${w.y - w.r * 0.3}" r="${w.r * 0.45}" fill="${w.c2}" opacity=".35"/>`;
      if (w.id === 'colosse' && !F.beau) s += `<ellipse cx="${w.x}" cy="${w.y}" rx="${w.r + 16}" ry="7" fill="none" stroke="#f2b134" opacity=".35" transform="rotate(-12 ${w.x} ${w.y})"/>`;
      s += `<text x="${w.x}" y="${w.y + w.r + 18}" text-anchor="middle" font-family="Chakra Petch, sans-serif" font-weight="600" font-size="13" fill="#7d948a" pointer-events="none">${esc(w.n)}</text>`;
      const C = F.CONQ[w.id], O = C && S.worlds[w.id], here = S.mission && S.mission.dest === w.id;
      const st = !C ? 'jalon J5' : O.landed ? `conquise · ${O.ext.length} extracteur${O.ext.length > 1 ? 's' : ''}` : here ? (S.mission.left > 0 ? 'capsule en route' : 'capsule en orbite') : F.worldOpen(S, w.id) ? `à conquérir · ${F.RES[C.res].n.toLowerCase()}` : `après ${F.needTxt(S, w.id)}`;
      s += mono(w.x, w.y + w.r + 31, st, { a: 'middle', s: 9.5, c: !C ? '#4d6158' : O.landed ? C.land.mark : here ? '#ffb547' : F.worldOpen(S, w.id) ? '#9fb3aa' : '#4d6158' });
      s += `</g>`;
    }
    const done = F.CONQ_IDS.filter(id => S.worlds[id].landed), next = F.CONQ_IDS.find(id => !S.worlds[id].landed);
    const msg = S.chantier.i < 1 ? 'Le système t\'attend. Il faut d\'abord un pas de tir.' : done.length && !S.quai ? 'Les extracteurs remplissent leurs stocks là-haut : construis le quai d\'arrivée.'
      : next ? `Prochaine conquête : ${F.CONQ[next].n}${{ fenetre: ' (fenêtre de tir)', couloir: ' (couloir d\'astéroïdes)', anneaux: ' (anneaux de Colosse)', tempete: ' (tempête solaire)' }[F.CONQ[next].nav]}.` : 'Les cinq mondes envoient leurs navettes. L’Arche attend son pilote, en orbite de Colosse.';
    for (const id of F.CONQ_IDS) {
      const O = S.worlds[id], act = (S.mission && S.mission.dest === id) || O.nav.length;
      s += `<path d="${F.orbPath(id)}" fill="none" stroke="${F.CONQ[id].land.mark}" stroke-opacity="${act ? '.35' : O.landed ? '.15' : '.06'}" stroke-dasharray="4 6" pointer-events="none"/>`;
    }
    // la route de craie (bout du Trait de Muski) : les trajets vers les mondes conquis, repassés à la craie
    if (F.routeCraie) F.CONQ_IDS.forEach(id => { if (S.worlds[id].landed) s += craieLigne(F.orbPath(id), 2); });
    // J8 : l'Arche, en orbite basse de Colosse ; silhouette dès le début (signal inconnu), puis le vaisseau qui s'allume module par module
    if (!S.fin) {
      const ax = 902, ay = 94, live = F.archeOpen(S); // retours de test 6 : au-dessus de Colosse (Givre décalée à gauche)
      s += `<g class="hit" data-k="arche" tabindex="0" role="button" aria-label="${live ? "L'Arche, dernière quête" : 'Signal inconnu'}"><rect x="${ax - 80}" y="${ay - 40}" width="160" height="62" fill="transparent"/>`;
      s += `<g transform="translate(${ax} ${ay}) scale(.5)">${F.archeArt(S, live ? 'live' : 'ghost')}</g>`;
      // retours de test 7 : l'étiquette au-dessus de l'Arche (elle chevauchait Givre)
      s += live ? mono(ax, ay - 28, `L'ARCHE · ${F.archeGot(S)} / ${F.archeNeed()}`, { a: 'middle', s: 8.5, c: '#f2b134', ls: 1 })
        : mono(ax, ay - 28, '??? · SIGNAL INCONNU', { a: 'middle', s: 8.5, c: '#5d6f68', ls: 1 });
      s += `</g>`;
    }
    s += F.ambOrbitFront(S);
    s += `<g id="orb-dyn" pointer-events="none"></g>`;
    s += navScreen(S, msg);
    return s + `</svg>`;
  };

  /* ---------- Ciel et surface ---------- */
  const SEG = {
    socle: (G) => `<rect x="760" y="${G - 22}" width="190" height="22" rx="2"/>`,
    rampe: (G) => `<rect x="800" y="${G - 38}" width="104" height="16" rx="2"/><line x1="812" y1="${G - 30}" x2="892" y2="${G - 30}"/>`,
    portique: (G) => `<rect x="905" y="${G - 232}" width="24" height="194"/>` + Array.from({ length: 8 }, (_, i) => `<path d="M905 ${G - 38 - i * 24}L929 ${G - 62 - i * 24}M929 ${G - 38 - i * 24}L905 ${G - 62 - i * 24}"/>`).join(''),
    reservoirs: (G) => `<circle cx="786" cy="${G - 66}" r="20"/><circle cx="786" cy="${G - 106}" r="14"/><path d="M770 ${G - 50}L766 ${G - 22}M802 ${G - 50}L806 ${G - 22}"/>`,
    tour: (G) => `<rect x="905" y="${G - 382}" width="24" height="150"/>` + Array.from({ length: 6 }, (_, i) => `<path d="M905 ${G - 232 - i * 25}L929 ${G - 257 - i * 25}M929 ${G - 232 - i * 25}L905 ${G - 257 - i * 25}"/>`).join('') + `<circle cx="917" cy="${G - 390}" r="4"/>`,
    bras: (G) => `<rect x="850" y="${G - 300}" width="55" height="9"/><path d="M850 ${G - 291}V${G - 250}"/>`
  };
  /* Pictogrammes des silos (centrés sur 0,0, environ 12 unités), peints à la couleur de la ressource. */
  const PICTO = {
    ferraille: c => `<path d="M-4 -2l3 -3l2 2l3 -2l1 4l-3 3l-2 -2l-3 3z" fill="${c}"/><circle cx="3" cy="4" r="1.6" fill="none" stroke="${c}" stroke-width="1.2"/>`,
    fer: c => `<path d="M-5 3l1 -5l4 -2l5 2l0 5l-4 2z" fill="${c}"/><circle cx="-1" cy="0" r="1" fill="#0f1513"/><circle cx="2" cy="2" r=".8" fill="#0f1513"/>`,
    cuivre: c => `<path d="M-5 3l1 -5l4 -2l5 2l0 5l-4 2z" fill="${c}"/><circle cx="-1" cy="0" r="1" fill="#0f1513"/><circle cx="2" cy="2" r=".8" fill="#0f1513"/>`,
    carbone: c => `<path d="M0 -5l4.3 2.5v5l-4.3 2.5l-4.3 -2.5v-5z" fill="none" stroke="${c}" stroke-width="1.6"/><circle r="1.4" fill="${c}"/>`,
    eau: c => `<path d="M0 -6q5 6 4 8.5a4 4 0 0 1 -8 0q-1 -2.5 4 -8.5z" fill="${c}"/>`,
    lfer: c => `<path d="M-5.5 3l1.5 -5h8l1.5 5z" fill="${c}"/><path d="M-4 -2h8" stroke="#fff" stroke-opacity=".5"/>`,
    lcuivre: c => `<path d="M-5.5 3l1.5 -5h8l1.5 5z" fill="${c}"/><path d="M-4 -2h8" stroke="#fff" stroke-opacity=".5"/>`,
    tole: c => `<path d="M-5 -1l3 -3h8l-3 3zM-5 2l3 -3h8l-3 3z" fill="${c}" stroke="#0f1513" stroke-width=".6"/><path d="M-5 5l3 -3h8l-3 3z" fill="${c}"/>`,
    fil: c => `<rect x="-4.5" y="-5" width="9" height="10" rx="1" fill="none" stroke="${c}" stroke-width="1.2"/><path d="M-4 -2.5h8M-4 0h8M-4 2.5h8" stroke="${c}" stroke-width="1.2"/>`,
    ergol: c => `<path d="M0 -6q5 5 3 9a3.5 3.5 0 0 1 -6 0q-1 -3 1.5 -5q0 2.5 1.5 3q1 -3 0 -7z" fill="${c}"/>`,
    titane: c => `<path d="M0 -6l5 6l-5 6l-5 -6z" fill="${c}"/><path d="M-5 0h10M0 -6v12" stroke="#0f1513" stroke-width=".7"/>`,
    glace: c => `<path d="M0 -6v12M-5.2 -3l10.4 6M-5.2 3l10.4 -6" stroke="${c}" stroke-width="1.4" stroke-linecap="round"/><path d="M-1.5 -5l1.5 1.5l1.5 -1.5M-1.5 5l1.5 -1.5l1.5 1.5" stroke="${c}" fill="none"/>`,
    methalox: c => `<circle cx="-2.5" cy="2" r="2.8" fill="none" stroke="${c}" stroke-width="1.3"/><circle cx="2.8" cy="-1" r="2.2" fill="none" stroke="${c}" stroke-width="1.3"/><circle cx="0" cy="-4.5" r="1.3" fill="${c}"/>`,
    soufre: c => `<path d="M-6 5l3 -6l3 6zM0 5l3 -6l3 6zM-3 -1l3 -6l3 6z" fill="${c}"/>`,
    hydrogene: c => `<circle cx="-1" cy="1" r="4" fill="none" stroke="${c}" stroke-width="1.4"/><circle cx="4" cy="-4" r="1.8" fill="${c}"/>`
  };
  F.siloPicto = (k, c) => (PICTO[k] || (cc => `<circle r="3" fill="${cc}"/>`))(c);
  F.SURF_G = 720; // sol de la surface (était 560) : 160 de ciel en plus
  // Fusée sur le pas de tir : taille 1,5, réduite si elle ne tient pas sous le haut de l'image.
  function padScale(stack, G) {
    const h = F.stackSVG(stack, 0, 0, 1.5, 'pad', {}).h, room = G - 22 - 40;
    return h > room ? 1.5 * room / h : 1.5;
  }
  F.drawSurface = function (S) {
    const G = F.SURF_G, H = G + 80; // plus de ciel au-dessus du pas de tir : les grandes fusées tiennent
    const rnd = F.rng(11), SC = F.skyCols();
    let s = `<svg viewBox="0 0 1000 ${H}" class="lsvg" role="group" aria-label="Ciel et surface de Garock">`;
    s += `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop id="sky0" offset="0" stop-color="${SC.c[0]}"/><stop id="sky1" offset=".55" stop-color="${SC.c[1]}"/><stop id="sky2" offset="1" stop-color="${SC.c[2]}"/></linearGradient>
      ${F.beau ? `<linearGradient id="brume" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SC.c[2]}" stop-opacity="0"/>${[.25, .8, 1].map((o, i) => `<stop id="sky${i + 3}" offset="${o}" stop-color="${SC.c[[SC.night > 0.5 ? 1 : 2, 2, 1][i]]}" stop-opacity="${F.brumeOp(i, SC.night)}"/>`).join('')}</linearGradient>` : ''}
      <linearGradient id="soil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3024"/><stop offset="1" stop-color="#2b241c"/></linearGradient></defs>`;
    s += `<rect x="-2200" width="5400" height="${G}" fill="url(#sky)"/>`;
    s += `<g id="sky-stars" opacity="${(0.15 + 0.85 * SC.night).toFixed(2)}" pointer-events="none">`;
    for (let i = 0; i < 70; i++) s += `<circle${i % 5 === 0 ? ` class="amb-tw" style="${ph(2.5 + (i % 4), i * 0.7)}"` : ''} cx="${(rnd() * 1000).toFixed(0)}" cy="${(rnd() * 260).toFixed(0)}" r="${(rnd() * 0.9 + 0.3).toFixed(1)}" fill="#fff" opacity="${(rnd() * 0.4 + 0.1).toFixed(2)}"/>`;
    s += F.wingsSky(F.rng(13), 260);
    s += `</g>`;
    if (!F.beau) [[120, 300, 180], [520, 380, 240], [300, 450, 160], [700, 250, 200]].forEach(([x, y, w]) => { s += `<path d="M${x} ${y}h${w}" stroke="#7fd1c7" stroke-opacity=".12" stroke-width="3" stroke-linecap="round"/>`; });
    s += F.ambSky();
    s += mono(24, 30, 'CIEL · 2 KM', { c: '#5cc8f0', ls: 2 });
    if (F.routeCraie) s += routeSVG(G);
    s += F.wingsSurfaceBack(G, H, rnd);
    // collines lointaines
    if (!F.beau) s += `<path d="M0 ${G}L0 ${G - 40}Q120 ${G - 90} 240 ${G - 50}T520 ${G - 60}T780 ${G - 45}T1000 ${G - 70}V${G}z" fill="#163633"/>`;
    // sol
    if (F.beau) for (let i = 0; i < 5; i++) s += art('sol', WL + i * 1080, G - 12, 1080.5, 92);
    else s += `<rect x="0" y="${G}" width="1000" height="${H - G}" fill="url(#soil)"/><line x1="0" y1="${G}" x2="1000" y2="${G}" stroke="#6b5a42" stroke-width="2"/>`;
    for (let i = 0; i < (F.beau ? 0 : 60); i++) s += `<circle cx="${(rnd() * 1000).toFixed(0)}" cy="${(G + 10 + rnd() * (H - G - 14)).toFixed(0)}" r="${(rnd() * 2 + 0.6).toFixed(1)}" fill="#4a3d2e"/>`;
    s += F.wingsSurfaceGround(G, H, F.rng(17));
    s += mono(132, G + 26, 'SURFACE · 0 M', { c: '#5cc8f0', ls: 2 });

    // monte-charge
    // départ du puits : un trou dans le sol, pour que la corde ne pende pas dans le vide
    s += `<g pointer-events="none"><rect x="62" y="${G}" width="28" height="${H - G}" fill="#0b0d0c"/><path d="M58 ${G}h36" stroke="#4a3d2c" stroke-width="3"/><line x1="66" y1="${G}" x2="66" y2="${H}" stroke="#4d6158" stroke-width="1.6"/><line x1="86" y1="${G}" x2="86" y2="${H}" stroke="#4d6158" stroke-width="1.6"/>${[14, 34, 54, 74].filter(d => G + d < H).map(d => `<line x1="66" y1="${G + d}" x2="86" y2="${G + d}" stroke="#2f433b"/>`).join('')}</g>`;
    s += `<g class="hit" data-k="lift" tabindex="0" role="button" aria-label="Monte-charge"><rect x="36" y="${G - 84}" width="80" height="${H - G + 84}" fill="transparent"/>
      <path d="M44 ${G}L76 ${G - 70}L108 ${G}" fill="none" stroke="#9fb3aa" stroke-width="3"/><circle cx="76" cy="${G - 70}" r="9" fill="#0f1513" stroke="#ffb547" stroke-width="2"/><line x1="76" y1="${G - 61}" x2="76" y2="${H}" stroke="#ffb547" stroke-width="1.5"/>
      <rect x="66" y="${G - 34}" width="20" height="16" fill="#2f433b" stroke="#9fb3aa"/></g>`;
    // le chevalement grossit avec les étages : renforts et seconde poulie au 4e, bobine magnétique au 7e
    { const et = F.liftEt(S);
      if (et >= 4) s += `<g pointer-events="none"><path d="M52 ${G - 18}h48M58 ${G - 34}h36M52 ${G - 18}L94 ${G - 34}M100 ${G - 18}L58 ${G - 34}" stroke="#7a6446" stroke-width="1.6"/><circle cx="60" cy="${G - 62}" r="5" fill="#0f1513" stroke="#ffb547" stroke-width="1.6"/><path d="M60 ${G - 57}V${G}" stroke="#ffb547" stroke-width="1"/></g>`;
      if (et >= 7) s += `<g pointer-events="none"><circle cx="76" cy="${G - 70}" r="13" fill="none" stroke="#9fd8ff" stroke-width="2.4" stroke-dasharray="5 3"/><circle class="glow" cx="76" cy="${G - 70}" r="16" fill="#9fd8ff" opacity=".12"/></g>`;
      s += mono(76, G - 102, 'MONTE-CHARGE', { a: 'middle', s: 9.5, c: '#9fb3aa' }) + mono(76, G - 91, `ÉTAGE ${et} / ${F.ROWS}`, { a: 'middle', s: 7.5, c: '#ffb547' }); }
    // flux vers les silos
    s += `<path class="pipe" d="M86 ${G - 6}H452" stroke="#46e0a0" stroke-width="2" fill="none" opacity=".7"/>`;

    // épave de l'Aube : fermée, puis hangar d'assemblage une fois dégagée
    if (!S.hangar) {
    s += `<g class="hit${S.hangar ? ' open' : ''}${!S.hangar && S.chantier.i >= 1 ? ' pulse' : ''}" data-k="hangar" tabindex="0" role="button" aria-label="Épave de l'Aube"><path d="M140 ${G}Q150 ${G - 96} 250 ${G - 104}Q330 ${G - 100} 338 ${G - 40}L330 ${G}z" fill="${F.beau ? 'url(#g-epave)' : '#1f2a28'}" stroke="${F.beau ? '#6d8078' : '#4d6158'}" stroke-width="2"/>
      ${[170, 200, 230, 260, 290, 315].map(x => `<line x1="${x}" y1="${G - 4}" x2="${x}" y2="${G - 90 + Math.abs(x - 250) * 0.4}" stroke="#2f433b" stroke-width="2"/>`).join('')}
      <rect x="226" y="${G - 46}" width="44" height="46" fill="#0b0f0e" stroke="#ffb547" stroke-opacity=".5"/><path d="M180 ${G - 70}h40" stroke="#ff8a5b" stroke-width="4" opacity=".6"/></g>`;
    } else s += hangarSVG(S, G) + radioSVG(G);
    s += vitrineSVG(S, G);
    s += mono(240, S.hangar ? G - 134 : G - 116, S.hangar ? 'HANGAR · AUBE' : 'ÉPAVE DE L\'AUBE', { a: 'middle', s: 10, c: S.hangar ? '#7fc4ff' : '#9fb3aa' });

    // épave de Muski-1 (à fouiller)
    if (S.autel) s += autelSVG(S, G);
    else if (S.mis && S.mis.type === 'autel') s += autelBuildSVG(S.mis, G);
    else {
    const full = S.epave > 0;
    s += `<g class="hit${full ? ' pulse' : ''}" data-k="epave" tabindex="0" role="button" aria-label="Épave de Muski-1"><rect x="350" y="${G - 60}" width="90" height="64" fill="transparent"/>
      <g transform="translate(396 ${G - 12}) rotate(68)"><path d="M-7 -26h14v34q0 10 -7 14q-7 -4 -7 -14z" fill="#e6e8ef" stroke="#2b2d42"/><rect x="-7" y="-12" width="14" height="3" fill="#ff8a5b"/><path d="M-7 -26l-6 -8h26l-6 8z" fill="#3a3d52"/></g>
      ${full ? `<path class="smoke" d="M410 ${G - 26}q-6 -14 4 -26q8 -10 0 -24" fill="none" stroke="#9fb3aa" stroke-opacity=".35" stroke-width="4" stroke-linecap="round"/>` : ''}</g>`;
    s += mono(396, G - 74, full ? `MUSKI-1 · ${S.epave}` : 'MUSKI-1 · vide', { a: 'middle', s: 9.5, c: full ? '#ffb547' : '#4d6158' });
    }

    // silos
    F.SILOS.forEach((k, i) => {
      const n = F.SILOS.length, sp = Math.min(23, 297 / n), sw = Math.min(20, sp - 3), x = 452 + i * sp, R = F.RES[k];
      s += `<g class="hit" data-k="silo" data-id="${k}" tabindex="0" role="button" aria-label="Silo ${esc(R.n)}">
        <rect x="${x}" y="${G - 112}" width="${sw}" height="112" rx="4" fill="#0f1513" stroke="#2f433b" stroke-width="1.5"/>
        <rect id="sl-${k}" x="${x + 3}" y="${G - 3}" width="${sw - 6}" height="0" fill="${R.c}" opacity=".85"/>
        ${F.beau ? `<rect x="${x}" y="${G - 112}" width="${sw}" height="112" rx="4" fill="url(#g-tube)" pointer-events="none"/><ellipse cx="${x + sw / 2}" cy="${G + 1}" rx="${sw / 2 + 2}" ry="2.6" fill="#000" opacity=".5" pointer-events="none"/>` : ''}
        <path d="M${x} ${G - 112}q${sw / 2} -10 ${sw} 0" fill="${R.c}" fill-opacity=".75" stroke="#2f433b" stroke-width="1.5"/>
        <rect x="${x + 1}" y="${G - 104}" width="${sw - 2}" height="3" fill="${R.c}" opacity=".7" pointer-events="none"/>
        <g transform="translate(${x + sw / 2} ${G - 90}) scale(${(sw / 15).toFixed(2)})" pointer-events="none"><circle r="8.5" fill="#0f1513" stroke="${R.c}" stroke-opacity=".6"/>${F.siloPicto(k, R.c)}</g></g>`;
    });
    s += mono(600, G - 126, 'SILOS', { a: 'middle', s: 10, c: '#9fb3aa' });
    // paliers de fusée : cuves enterrées sous les silos, 5 par palier ; fermées = simple contour
    F.PAL_IDS.forEach((p, gi) => {
      const open = F.palOpen(S, p), gx = 436 + gi * 114, y = G + 16;
      s += mono(gx + 48, y - 4, `CUVES ${F.MK(p).toUpperCase()}`, { a: 'middle', s: 8.5, c: open ? F.PAL[p].c : '#6b8278' });
      F.cuvesOf(p).forEach((k, i) => {
        const x = gx + i * 20, R = F.RES[k];
        s += open
          ? `<g class="hit" data-k="silo" data-id="${k}" tabindex="0" role="button" aria-label="Cuve ${esc(R.n)}"><rect x="${x}" y="${y}" width="17" height="46" rx="6" fill="#0f1513" stroke="${R.c}" stroke-opacity=".7" stroke-width="1.3"/><rect id="cv-${k}" x="${x + 3}" y="${y + 43}" width="11" height="0" fill="${R.c}" opacity=".85"/>${F.beau ? `<rect x="${x}" y="${y}" width="17" height="46" rx="6" fill="url(#g-tube)" pointer-events="none"/>` : ''}</g>`
          : `<rect x="${x}" y="${y}" width="17" height="46" rx="6" fill="#0f1513" fill-opacity=".35" stroke="#6b8278" stroke-opacity=".8" stroke-dasharray="3 2" pointer-events="none"/>`;
      });
    });
    // quai d'arrivée (J3) : plateforme au-dessus des silos, où se posent les navettes d'Opaline
    if (S.hangar) {
      const qy = G - 150, building = S.mis && S.mis.type === 'quai';
      if (S.quai) {
        s += `<g class="hit" data-k="quai" tabindex="0" role="button" aria-label="Quai d'arrivée"><rect x="448" y="${qy - 24}" width="296" height="40" fill="transparent"/>
          <path d="M462 ${qy + 4}V${G - 116}M730 ${qy + 4}V${G - 116}M596 ${qy + 4}V${G - 122}" stroke="#4d6158" stroke-width="3"/>
          <rect x="450" y="${qy - 4}" width="292" height="8" rx="2" fill="#2f433b" stroke="#9fb3aa" stroke-opacity=".5"/>
          <path d="M560 ${qy - 4}h72" stroke="#c3b8ff" stroke-width="2" stroke-dasharray="6 5"/>
          <circle cx="454" cy="${qy - 7}" r="2.5" fill="#c3b8ff" class="blink"/><circle cx="738" cy="${qy - 7}" r="2.5" fill="#c3b8ff" class="blink"/></g>
          <g id="quai-dyn" pointer-events="none"></g>`;
        s += mono(596, qy - 14, 'QUAI D\'ARRIVÉE', { a: 'middle', s: 9.5, c: '#c3b8ff' });
      } else {
        s += `<g class="hit${building ? '' : ' pulse'}" data-k="quai" tabindex="0" role="button" aria-label="Emplacement du quai d'arrivée"><rect x="448" y="${qy - 24}" width="296" height="40" fill="transparent"/>
          <rect x="450" y="${qy - 4}" width="292" height="8" rx="2" fill="none" stroke="${building ? '#ffb547' : '#4d6158'}" stroke-dasharray="5 5"/></g>`;
        s += mono(596, qy - 14, building ? 'QUAI · EN CONSTRUCTION' : 'QUAI D\'ARRIVÉE · À CONSTRUIRE', { a: 'middle', s: 9.5, c: building ? '#ffb547' : '#4d6158' });
      }
    }

    // pas de tir
    s += mono(855, G - 400, 'PAS DE TIR', { a: 'middle', s: 10, c: '#9fb3aa' });
    F.CHANTIER.forEach((seg, i) => {
      const st = i < S.chantier.i ? 'done' : i === S.chantier.i ? 'now' : 'todo';
      s += `<g class="hit seg ${st}" data-k="seg" data-i="${i}" tabindex="0" role="button" aria-label="${esc(seg.n)}"${F.beau && st === 'done' ? ` style="fill:url(#${seg.id === 'reservoirs' ? 'g-boule' : 'g-acier'});stroke:#8fb8a6;stroke-width:1.5"` : ''}>${SEG[seg.id](G)}</g>`;
    });
    if (F.CHANTIER[S.chantier.i]) {
      s += `<rect x="760" y="${G + 12}" width="190" height="6" rx="3" fill="#1b2622"/><rect id="chp" x="760" y="${G + 12}" width="0" height="6" rx="3" fill="#ffb547"/>`;
      { const rd = F.chReady(S), bd = !!S.chantier.build; s += mono(855, G + 34, `Chantier : ${F.CHANTIER[S.chantier.i].n} · ${bd ? 'construction…' : rd ? "à valider" : Math.round(F.segProgress(S) * 100) + " %"}`, { a: "middle", s: 10, c: bd ? '#5cc8f0' : rd ? "#46e0a0" : "#ffb547" }); }
      if (S.chantier.build) { // test final : 10 s de travaux animés (grue, crochet qui se balance, étincelles de soudure)
        s += `<g class="ch-build" pointer-events="none"><line x1="785" y1="${G}" x2="785" y2="${G - 150}" stroke="#ffb547" stroke-width="4"/><line x1="770" y1="${G - 150}" x2="900" y2="${G - 150}" stroke="#ffb547" stroke-width="4"/>
          <path d="M785 ${G - 150}L800 ${G - 165}L815 ${G - 150}" fill="none" stroke="#ffb547" stroke-width="2"/>
          <g class="ch-hook"><line x1="870" y1="${G - 150}" x2="870" y2="${G - 70}" stroke="#9fb3aa" stroke-width="1.5"/><rect x="858" y="${G - 70}" width="24" height="12" rx="2" fill="#5a6b64" stroke="#2a3530"/></g>
          ${[0, 1, 2, 3, 4].map(i => `<circle class="ch-spark" style="animation-delay:${i * 0.17}s" cx="${815 + i * 22}" cy="${G - 8 - (i % 2) * 14}" r="2.4" fill="#ffe08a"/>`).join('')}</g>`;
      }
    }

    // fusée sur le pas de tir
    const R = S.rocket;
    if (R) {
      const n = R.ph === 'montage' ? Math.max(1, Math.ceil(R.stack.length * R.t / R.dur)) : R.stack.length;
      s += `<g class="hit" data-k="rocket" tabindex="0" role="button" aria-label="Fusée sur le pas de tir">${F.stackSVG(R.stack, 845, G - 22, padScale(R.stack, G), 'pad', { n }).s}</g>`;
      if (R.ph === 'pret') s += `<path class="smoke" d="M820 ${G - 24}q-14 -6 -10 -18M870 ${G - 24}q14 -6 10 -18" fill="none" stroke="#dbe7e1" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>`;
      s += mono(855, G + 52, R.ph === 'montage' ? 'Fusée : montage' : R.ph === 'remplissage' ? 'Fusée : remplissage' : 'Fusée prête', { a: 'middle', s: 10, c: R.ph === 'pret' ? '#46e0a0' : '#5cc8f0' });
      s += `<rect x="790" y="${G + 58}" width="130" height="4" rx="2" fill="#1b2622"/><rect id="rkp" x="790" y="${G + 58}" width="0" height="4" rx="2" fill="#5cc8f0"/>`;
    }

    // tout à gauche : l'ardoise de Muski sur son chevalet, un plan de fusée à eau à la craie ; elle ouvre le mini-jeu « Le trait de Muski »
    s += traitSVG(G);
    // tout à droite : le panneau des Confins (mode plateforme)
    s += `<g class="hit explore-sign" data-k="explore" data-tip="Explorer de ce côté (E) : les Confins" tabindex="0" role="button" aria-label="Explorer de ce côté : les Confins">
      <rect x="946" y="${G - 104}" width="60" height="104" fill="transparent"/>
      <circle class="ex-glow" cx="976" cy="${G - 76}" r="34" fill="#ffb547" opacity=".35" pointer-events="none"/>
      <rect x="974" y="${G - 60}" width="4" height="60" fill="#5a4a36"/>
      <g transform="rotate(-4 976 ${G - 76})"><rect x="950" y="${G - 94}" width="52" height="34" rx="3" fill="#1b2622" stroke="#ffb547" stroke-width="1.5"/>
      <text x="976" y="${G - 80}" text-anchor="middle" font-family="Chakra Petch, sans-serif" font-weight="700" font-size="7.5" fill="#ffb547">EXPLORER</text>
      <text x="976" y="${G - 69}" text-anchor="middle" font-family="Chakra Petch, sans-serif" font-weight="700" font-size="6.5" fill="#ffb547">DE CE CÔTÉ ▶</text></g></g>`;
    s += probeSVG();
    if (F.routeCraie) s += amiSVG(G);
    // Muski à la surface
    const m = S.mis;
    if (!m) s += muski(284, G - 1, 0.9, S.intro ? F.idleMode() : '');
    else if (m.type === 'fouille') s += muski(430, G - 1, 0.9, 'fouille');
    else if (m.type === 'degager') s += muski(200, G - 1, 0.9, 'degager');
    else if (m.type === 'quai') s += muski(500, G - 150, 0.9, 'quai');
    else if (m.type === 'autel') s += muski(338, G - 1, 0.9, 'installer');
    else if (m.r == null) s += muski(284, G - 1, 0.9, 'installer');
    else if (m.type === 'creuser' && m.c === 0) s += muski(284, G - 1, 0.9, ''); // la foreuse travaille seule : Muski reste en haut
    s += F.ambSurface(S, G);
    return s + `</svg>`;
  };

  /* ---------- Galeries ---------- */
  const descend = S => !!(S.mis && S.mis.type === 'creuser' && S.mis.c === 0); // le monte-charge ouvre un étage
  F.foreP = S => (descend(S) ? Math.max(0, Math.min(1, S.mis.t / S.mis.dur)) : 0);
  const chunks = (x, y, col, op) => `<g opacity="${op}" pointer-events="none"><path d="M${x + 14} ${y + 50}l8 -9l9 3l2 9l-9 5z" fill="${col}"/><path d="M${x + 38} ${y + 54}l6 -7l8 2l1 7l-7 3z" fill="${col}"/><path d="M${x + 26} ${y + 30}l5 -5l6 2l0 6l-6 2z" fill="${col}"/></g>`;
  // filon dans une galerie creusée : cristaux incrustés dans les parois gauche et droite, pour laisser le centre libre (marque « + », machine)
  const wallOre = (x, y, col, op) => `<g opacity="${op}" pointer-events="none"><path d="M${x + 6} ${y + 24}l7 -4l3 6l-4 6l-6 -1z" fill="${col}"/><path d="M${x + 6} ${y + 44}l5 -3l4 4l-3 5l-6 0z" fill="${col}"/><path d="M${x + 64} ${y + 30}l-7 -3l-3 6l4 5l6 -2z" fill="${col}"/><path d="M${x + 64} ${y + 50}l-5 -4l-4 4l3 5l6 0z" fill="${col}"/><circle cx="${x + 15}" cy="${y + 36}" r="1.3" fill="${col}"/><circle cx="${x + 55}" cy="${y + 42}" r="1.3" fill="${col}"/></g>`;
  const ICONS = {
    // machines des paliers (dessin provisoire, en attendant le leur) : une cuve de la couleur de ce qu'elles produisent
    palier: (x, y, m) => { const o = m && F.MACH[m.type] && Object.keys(F.MACH[m.type].out || {})[0], c = (o && F.RES[o] && F.RES[o].c) || '#9fb3aa'; return `<rect x="${x - 13}" y="${y - 12}" width="26" height="20" rx="4" fill="#2f433b" stroke="${c}" stroke-width="1.6"/><path d="M${x - 7} ${y - 2}h14M${x - 7} ${y + 3}h9" stroke="${c}" stroke-width="2"/><path d="M${x - 9} ${y + 8}v6M${x + 9} ${y + 8}v6" stroke="#9fb3aa" stroke-width="2"/>`; },
    foreuse: (x, y) => `<path d="M${x - 14} ${y + 6}L${x} ${y - 18}L${x + 14} ${y + 6}" fill="none" stroke="#9fb3aa" stroke-width="2"/><rect x="${x - 4}" y="${y - 8}" width="8" height="12" fill="#ffb547"/><path class="drill" d="M${x - 3} ${y + 4}h6l-3 10z" fill="#dbe7e1"/>`,
    pompe: (x, y) => `<rect x="${x - 12}" y="${y - 10}" width="24" height="16" rx="3" fill="#2f433b" stroke="#9fb3aa"/><path d="M${x} ${y + 6}v8" stroke="#5cc8f0" stroke-width="3"/><path d="M${x} ${y - 20}q-6 8 0 10q6 -2 0 -10z" fill="#5cc8f0"/>`,
    fonderie: (x, y, m) => { const cu = m && m.rec === 'cuivre', c = cu ? '#e0894f' : '#9aa9b8', g = cu ? '#ff9a4a' : '#ffd9a0';
      return `<path d="M${x - 15} ${y + 12}V${y - 6}l15 -10l15 10V${y + 12}z" fill="#2f2a25" stroke="${c}" stroke-width="1.5"/><path d="M${x - 15} ${y - 6}l15 -10l15 10" fill="none" stroke="${c}" stroke-width="3"/><path class="glow" d="M${x - 6} ${y + 12}v-9a6 6 0 0 1 12 0v9z" fill="${g}"/><g transform="translate(${x + 10} ${y - 14})"><path d="M-6 3l2 -5h8l2 5z" fill="${cu ? '#f0a35e' : '#c7d0da'}" stroke="#2b2d42" stroke-width=".7"/></g>`; },
    presse: (x, y) => `<rect x="${x - 15}" y="${y - 16}" width="30" height="28" fill="none" stroke="#9fb3aa" stroke-width="1.5"/><rect class="piston" x="${x - 8}" y="${y - 12}" width="16" height="8" fill="#ffb547"/><rect x="${x - 12}" y="${y + 6}" width="24" height="4" fill="#b8c4cf"/>`,
    trefilerie: (x, y) => `<circle cx="${x - 7}" cy="${y}" r="8" fill="none" stroke="#9fb3aa" stroke-width="1.5"/><circle class="spin" cx="${x + 8}" cy="${y}" r="8" fill="none" stroke="#ffcf5c" stroke-width="3" stroke-dasharray="6 3"/>`,
    radiateur: (x, y) => `<rect x="${x - 14}" y="${y - 14}" width="28" height="26" fill="#1b2622" stroke="#5cc8f0" stroke-width="1.5"/>${[-8, -2, 4, 10].map(d => `<line x1="${x + d - 1}" y1="${y - 10}" x2="${x + d - 1}" y2="${y + 8}" stroke="#5cc8f0" stroke-width="2"/>`).join('')}`,
    atelier: (x, y) => `<rect x="${x - 15}" y="${y + 4}" width="30" height="8" fill="#2f433b" stroke="#9fb3aa"/><path d="M${x - 10} ${y + 4}V${y - 12}H${x + 6}" fill="none" stroke="#9fb3aa" stroke-width="2"/><path class="spin" d="M${x + 6} ${y - 16}v8M${x + 2} ${y - 12}h8" stroke="#ffb547" stroke-width="2.5"/><rect x="${x - 2}" y="${y - 4}" width="12" height="8" rx="2" fill="#7fc4ff"/>`,
    raffinerie: (x, y) => `<rect x="${x - 12}" y="${y - 16}" width="10" height="28" rx="3" fill="#2f433b" stroke="#9fb3aa"/><rect x="${x + 2}" y="${y - 6}" width="12" height="18" rx="3" fill="#2f433b" stroke="#9fb3aa"/><path d="M${x - 2} ${y - 8}h4M${x - 2} ${y + 2}h4" stroke="#9fb3aa"/><rect class="glow" x="${x + 5}" y="${y}" width="6" height="9" fill="#ff7a59"/>`,
    sabatier: (x, y) => `<circle cx="${x - 5}" cy="${y}" r="11" fill="#20332e" stroke="#7be0c3" stroke-width="1.5"/><rect class="glow" x="${x - 9}" y="${y - 4}" width="8" height="8" rx="2" fill="#ff7a59"/><rect x="${x + 6}" y="${y - 14}" width="8" height="26" rx="3" fill="#20332e" stroke="#9fe3ff"/><path d="M${x + 6} ${y - 4}h-1M${x + 6} ${y + 4}h-1" stroke="#9fb3aa" stroke-width="2"/><path d="M${x + 10} ${y - 20}q-4 3 0 5" fill="none" stroke="#7be0c3"/>`,
    refroidisseur: (x, y) => `<rect x="${x - 14}" y="${y - 10}" width="28" height="22" fill="#1b2622" stroke="#5cc8f0" stroke-width="1.5"/>${[-8, -2, 4, 10].map(d => `<line x1="${x + d - 1}" y1="${y - 6}" x2="${x + d - 1}" y2="${y + 8}" stroke="#5cc8f0" stroke-width="2"/>`).join('')}<path d="M${x} ${y - 24}q-5 7 0 9q5 -2 0 -9z" fill="#5cc8f0"/>`,
    echangeur: (x, y) => `<rect x="${x - 15}" y="${y - 14}" width="30" height="26" rx="3" fill="#2a1a18" stroke="#ff6b35" stroke-width="1.5"/><path d="M${x - 10} ${y + 8}C${x - 10} ${y - 12} ${x - 2} ${y + 8} ${x - 2} ${y - 10}M${x + 2} ${y + 8}C${x + 2} ${y - 12} ${x + 10} ${y + 8} ${x + 10} ${y - 10}" fill="none" stroke="#ffcd75" stroke-width="2"/><circle cx="${x}" cy="${y + 14}" r="2.5" fill="#5cc8f0"/>`,
  };
  // Machines du style peint, centrées comme les anciennes ; leur pied est 21 unités sous le centre.
  const socleM = `<ellipse cx="0" cy="21" rx="23" ry="2.6" fill="#000" opacity=".5"/>`;
  const ICONS_B = {
    foreuse: (x, y) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="21" rx="22" ry="2.6" fill="#000" opacity=".5"/><path d="M-12 21l4 -4l5 -1l4 2l5 -2l6 5z" fill="#6b563c"/><path d="M-19 20L-4 -17M19 20L4 -17" stroke="#3a4843" stroke-width="3.4"/><path d="M-18.4 20L-4 -17M18.4 20L4 -17" stroke="#9fb3aa" stroke-width="1.3"/><path d="M-14 8h28M-10.5 -1h5M5.5 -1h5M-14 8L-9 -3M14 8L9 -3" stroke="#6f837b" stroke-width="1.2" fill="none"/><rect x="-7" y="-20" width="14" height="4" rx="1" fill="url(#g-met)"/><path d="M0 -16v30" stroke="#0f1513" stroke-width="4"/><path d="M0 -16v30" stroke="#b8c8c0" stroke-width="2"/><rect x="-7.5" y="-12" width="15" height="13" rx="2" fill="url(#g-amb)" stroke="#5a3a10" stroke-width=".8"/><path d="M-5 -9h10M-5 -6.5h10M-5 -4h10" stroke="#5a3a10" stroke-width=".9"/><path class="drill" d="M-4.5 7h9l-1.2 4l-3.3 8l-3.3 -8z" fill="url(#g-met)" stroke="#1d2624" stroke-width=".6"/><path d="M-4 9.5l8 -1.5M-3 13l5.5 -1.5" stroke="#1d2624" stroke-width="1"/><rect x="-22" y="19" width="8" height="2.6" rx="1" fill="#5a6b64"/><rect x="14" y="19" width="8" height="2.6" rx="1" fill="#5a6b64"/></g>`,
    pompe: (x, y) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="21" rx="23" ry="3" fill="#2a6f8c" opacity=".75"/><path d="M-20 21q5 -2.5 10 0t10 0t10 0t10 0" fill="none" stroke="#9fe3ff" stroke-opacity=".7"/><rect x="-3" y="4" width="6" height="17" fill="url(#g-met)"/><path d="M13 -5h6v-13h-12" fill="none" stroke="#1d2624" stroke-width="6"/><path d="M13 -5h6v-13h-12" fill="none" stroke="#7c9088" stroke-width="3.6"/><rect x="-15" y="-11" width="29" height="16" rx="5" fill="url(#g-plaque)" stroke="#9fb3aa" stroke-width=".9"/><circle cx="-6" cy="-3" r="5.4" fill="#0f1513" stroke="#b8c8c0"/><path d="M-6 -3l3 -2.6" stroke="#ff8a5b" stroke-width="1.2"/><path d="M3 -7h8M3 -4h8M3 -1h8" stroke="#1d2624" stroke-width="1.2"/><path d="M4 -23q-6 8 0 10q6 -2 0 -10z" fill="#5cc8f0"/><path d="M2.4 -16q-.6 2 1 2.4" stroke="#e4f8ff" fill="none"/></g>`,
    presse: (x, y) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="21" rx="23" ry="2.6" fill="#000" opacity=".5"/><rect x="-15" y="-12" width="30" height="27" fill="#0d1211"/><rect x="-20" y="-16" width="6.5" height="36" rx="1" fill="url(#g-met)"/><rect x="13.5" y="-16" width="6.5" height="36" rx="1" fill="url(#g-met)"/><rect x="-21" y="-20" width="42" height="8" rx="2" fill="url(#g-plaque)" stroke="#9fb3aa" stroke-width=".8"/><circle cx="-17" cy="-16" r="1" fill="#dbe7e1"/><circle cx="17" cy="-16" r="1" fill="#dbe7e1"/><rect x="-2.5" y="-12" width="5" height="10" fill="#b8c8c0"/><rect class="piston" x="-10" y="-8" width="20" height="9" rx="1" fill="url(#g-amb)" stroke="#5a3a10" stroke-width=".8"/><rect x="-11" y="9.5" width="22" height="2.4" fill="#e3ebf2"/><rect x="-21" y="12" width="42" height="9" rx="1.5" fill="url(#g-plaque)" stroke="#9fb3aa" stroke-width=".8"/><path d="M-16 20l4 -7M-9 20l4 -7M-2 20l4 -7M5 20l4 -7M12 20l4 -7" stroke="#ffb547" stroke-opacity=".7" stroke-width="2"/></g>`,
    trefilerie: (x, y) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="21" rx="23" ry="2.6" fill="#000" opacity=".5"/><rect x="-21" y="15" width="42" height="6" rx="1.5" fill="url(#g-plaque)" stroke="#9fb3aa" stroke-width=".7"/><path d="M-16 15l5 -14l5 14M6 15l5 -14l5 14" fill="none" stroke="#5a6b64" stroke-width="3"/><path d="M-11 -9H11M-11 11H11" stroke="#e8a45c" stroke-width="1.2"/><circle cx="-11" cy="1" r="10.5" fill="url(#g-cuivre)" stroke="#2b1a10"/><circle cx="-11" cy="1" r="7.5" fill="none" stroke="#5a2f14" stroke-width="1"/><circle cx="-11" cy="1" r="3.4" fill="url(#g-met)" stroke="#1d2624"/><g class="spin"><circle cx="11" cy="1" r="10.5" fill="#2f433b" stroke="#9fb3aa" stroke-width="1.4"/><circle cx="11" cy="1" r="7" fill="none" stroke="#ffcf5c" stroke-width="3.4" stroke-dasharray="5 2.3"/><circle cx="11" cy="1" r="2.6" fill="#dbe7e1"/></g></g>`,
    radiateur: (x, y) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="21" rx="23" ry="2.6" fill="#000" opacity=".5"/><ellipse cx="0" cy="2" rx="27" ry="22" fill="url(#g-bleu)"/><path d="M-15 17v4M15 17v4" stroke="#5a6b64" stroke-width="4"/><rect x="-20" y="-15" width="40" height="33" rx="3" fill="#10191b" stroke="#6d8f9c" stroke-width="1"/>${[-16, -10, -4, 2, 8, 14].map(d => `<rect x="${d - 1.6}" y="-12" width="4" height="27" rx="1.6" fill="#5cc8f0"/><rect x="${d - 1}" y="-11" width="1.1" height="25" fill="#e4f8ff" opacity=".65"/>`).join('')}<rect x="-21" y="-17" width="42" height="5" rx="2" fill="url(#g-met)"/><rect x="-21" y="14" width="42" height="5" rx="2" fill="url(#g-met)"/></g>`,
    atelier: (x, y) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="21" rx="23" ry="2.6" fill="#000" opacity=".5"/><path d="M-17 10v11M17 10v11M-17 16h34" stroke="#5a6b64" stroke-width="3"/><rect x="-21" y="6" width="42" height="5" rx="1" fill="url(#g-plaque)" stroke="#9fb3aa" stroke-width=".7"/><rect x="-19" y="1" width="10" height="5" rx="1" fill="url(#g-met)"/><path d="M-14 2V-12L3 -17" fill="none" stroke="#7a4a14" stroke-width="5.4" stroke-linejoin="round"/><path d="M-14 2V-12L3 -17" fill="none" stroke="#ffb547" stroke-width="3.4" stroke-linejoin="round"/><circle cx="-14" cy="-12" r="2.8" fill="#dbe7e1" stroke="#1d2624"/><circle cx="3" cy="-17" r="2.4" fill="#dbe7e1" stroke="#1d2624"/><path d="M3 -15v5" stroke="#9fb3aa" stroke-width="2"/><path class="spin" d="M3 -12.5v7M-.5 -9h7" stroke="#ffe2a0" stroke-width="2"/><rect x="-4" y="-3" width="15" height="9" rx="1.5" fill="#1b3b5c" stroke="#7fc4ff"/><path d="M-1 0h4v3M6 0h2M6 3h3" stroke="#7fc4ff" fill="none"/><ellipse cx="4" cy="3" rx="16" ry="11" fill="url(#g-bleu)"/></g>`,
    raffinerie: (x, y) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="21" rx="23" ry="2.6" fill="#000" opacity=".5"/><path d="M-6 -12h10v8M-6 5h10M-6 13h10" fill="none" stroke="#1d2624" stroke-width="4.4"/><path d="M-6 -12h10v8M-6 5h10M-6 13h10" fill="none" stroke="#8fa39a" stroke-width="2.4"/><rect x="-20" y="-20" width="14" height="41" rx="5" fill="url(#g-met)" stroke="#1d2624" stroke-width=".8"/><path d="M-20 -9h14M-20 2h14M-20 12h14" stroke="#1d2624" stroke-opacity=".6"/><rect x="2" y="-5" width="18" height="26" rx="4" fill="url(#g-plaque)" stroke="#9fb3aa" stroke-width=".8"/><g class="glow"><circle cx="11" cy="9" r="13" fill="url(#g-feu)"/><rect x="6.5" y="2" width="9" height="13" rx="2" fill="#ff8a4a"/><rect x="8.5" y="5" width="5" height="9" rx="2" fill="#ffe2a0"/></g><path d="M13 -5v-13" stroke="#7c9088" stroke-width="3"/><path d="M10 -18h6" stroke="#ffb547" stroke-width="2"/></g>`,
    fonderie: (x, y, m) => { const cu = m && m.rec === 'cuivre', c = cu ? '#e0894f' : '#9aa9b8', g = cu ? '#ff9a4a' : '#ffd9a0';
      return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="21" rx="23" ry="2.6" fill="#000" opacity=".5"/><rect x="9" y="-21" width="7" height="18" fill="url(#g-met)"/><rect x="7.5" y="-22" width="10" height="3" rx="1" fill="${c}"/><path d="M-18 21V-2Q-18 -13 -8 -14H8Q18 -13 18 -2V21z" fill="url(#g-brique)" stroke="${c}" stroke-width="1.2"/><path d="M-18 3h36M-18 11h7M11 11h7M-18 -5h36M-10 3v-8M4 3v-8M-14 11v-8M14 11v-8M-14 21v-10M14 21v-10M-4 -5v-9M10 -5v-8" stroke="#000" stroke-opacity=".35" stroke-width=".8" fill="none"/><path d="M-10 21V7a10 10 0 0 1 20 0v14z" fill="#140c08" stroke="${c}" stroke-width="2"/><g class="glow"><circle cx="0" cy="13" r="19" fill="url(#g-feu)"/><path d="M-7.5 21V8a7.5 7.5 0 0 1 15 0v13z" fill="${g}"/><path d="M-5 21q0 -9 3 -12q0 5 3 6q3 -3 2 -7q4 5 3 13z" fill="#fff6d8"/></g><path d="M-19 21h38" stroke="#5a6b64" stroke-width="2.4"/><g transform="translate(-13 -18)"><path d="M-6 3l2 -5h8l2 5z" fill="${cu ? '#f0a35e' : '#c7d0da'}" stroke="#2b2d42" stroke-width=".7"/><path d="M-4 -2h8" stroke="#fff" stroke-opacity=".6" stroke-width=".8"/></g></g>`; },
    refroidisseur: (x, y) => `<g transform="translate(${x} ${y})">${socleM}<ellipse cx="0" cy="2" rx="27" ry="22" fill="url(#g-bleu)"/><rect x="-20" y="-8" width="40" height="29" rx="3" fill="url(#g-plaque)" stroke="#6d8f9c"/><circle cx="-7" cy="6" r="10.5" fill="#0f1a1e" stroke="#9fb3aa" stroke-width="1.2"/><g class="spin"><circle cx="-7" cy="6" r="9" fill="none"/><path d="M-7 6q-2 -8 4 -8q2 5 -4 8q8 -2 8 4q-5 2 -8 -4q2 8 -4 8q-2 -5 4 -8q-8 2 -8 -4q5 -2 8 4" fill="#9fe3ff"/></g><path d="M8 -2h8M8 3h8M8 8h8M8 13h8" stroke="#5cc8f0" stroke-width="2.4"/><path d="M0 -8v-4" stroke="#7c9088" stroke-width="4"/><path d="M0 -25q-7 9 0 12q7 -3 0 -12z" fill="#5cc8f0"/><path d="M-2 -16q-.6 2 1.2 2.4" stroke="#e4f8ff" fill="none"/></g>`,
    echangeur: (x, y) => `<g transform="translate(${x} ${y})">${socleM}<circle class="glow" cx="0" cy="4" r="26" fill="url(#g-feu)"/><rect x="-20" y="-16" width="40" height="33" rx="4" fill="#1a0f0c" stroke="#a8502c" stroke-width="1.2"/><path d="M-14 13V-7q0 -5 4 -5t4 5V8q0 5 4 5t4 -5V-7q0 -5 4 -5t4 5V13" fill="none" stroke="#5a2410" stroke-width="6"/><path d="M-14 13V-7q0 -5 4 -5t4 5V8q0 5 4 5t4 -5V-7q0 -5 4 -5t4 5V13" fill="none" stroke="#ff8a4a" stroke-width="3.6"/><path d="M-14.6 11V-7" stroke="#ffe2a0" stroke-width="1"/><rect x="-21" y="-19" width="42" height="5" rx="2" fill="url(#g-met)"/><rect x="-21" y="15" width="42" height="5" rx="2" fill="url(#g-met)"/><circle cx="17" cy="-3" r="2.4" fill="#5cc8f0" stroke="#0f1513"/></g>`,
    sabatier: (x, y) => `<g transform="translate(${x} ${y})">${socleM}<path d="M-15 21l3 -8M5 21l-3 -8" stroke="#5a6b64" stroke-width="3"/><circle cx="-5" cy="2" r="15" fill="url(#g-boule)" stroke="#1d2624"/><path d="M-20 2h30M-5 -13q-7 15 0 30M-5 -13q7 15 0 30" stroke="#1d2624" stroke-opacity=".35" fill="none"/><g class="glow"><circle cx="-5" cy="3" r="12" fill="url(#g-feu)"/><circle cx="-5" cy="3" r="5" fill="#ff8a4a"/><circle cx="-5" cy="3" r="2.4" fill="#ffe2a0"/></g><circle cx="-5" cy="3" r="6" fill="none" stroke="#26322e" stroke-width="1.6"/><path d="M8 -4h6M8 6h6" stroke="#7be0c3" stroke-width="2.6"/><rect x="12" y="-17" width="9" height="38" rx="4" fill="url(#g-met)" stroke="#1d2624" stroke-width=".8"/><rect x="14.5" y="-9" width="4" height="22" rx="2" fill="#7be0c3"/><path d="M-5 -13v-6h17" fill="none" stroke="#7c9088" stroke-width="2.4"/></g>`,
    // machines des paliers : cuve, colonne et tuyaux, à la couleur de ce qu'elles produisent ; trois silhouettes selon la machine
    palier: (x, y, m) => {
      const D = (m && F.MACH[m.type]) || {}, o = Object.keys(D.out || {})[0], c = (o && F.RES[o] && F.RES[o].c) || '#9fb3aa', f = m && F.PAL_MACH ? Math.max(0, F.PAL_MACH.indexOf(m.type)) % 3 : 0;
      const corps = f === 0 ? `<rect x="-19" y="-15" width="22" height="36" rx="7" fill="url(#g-met)" stroke="#1d2624" stroke-width=".8"/><rect x="-12" y="-8" width="8" height="22" rx="4" fill="#0f1513"/><rect class="glow" x="-10.5" y="-4" width="5" height="17" rx="2.5" fill="${c}"/><path d="M3 -8h9v12" fill="none" stroke="#7c9088" stroke-width="3"/><rect x="5" y="4" width="15" height="17" rx="3" fill="url(#g-plaque)" stroke="${c}"/><path d="M8 9h9M8 13h6" stroke="${c}" stroke-width="1.6"/>`
        : f === 1 ? `<path d="M-20 21V4l8 -8H12l8 8v17z" fill="url(#g-plaque)" stroke="${c}"/><rect x="-14" y="-19" width="7" height="17" fill="url(#g-met)"/><rect x="5" y="-15" width="7" height="13" fill="url(#g-met)"/><rect x="-12" y="5" width="24" height="11" rx="2" fill="#0f1513"/><rect class="glow" x="-10" y="7" width="20" height="7" rx="1.5" fill="${c}"/><path d="M-16 1h32" stroke="#dbe7e1" stroke-opacity=".3"/>`
          : `<rect x="-20" y="11" width="40" height="10" rx="2" fill="url(#g-plaque)" stroke="#9fb3aa" stroke-width=".7"/><circle cx="0" cy="-2" r="15" fill="#0f1513" stroke="url(#g-met)" stroke-width="4"/><g class="spin"><circle cx="0" cy="-2" r="10" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="9 6"/></g><circle class="glow" cx="0" cy="-2" r="4.5" fill="${c}"/><path d="M-16 15h6M-6 15h6M4 15h6" stroke="${c}" stroke-width="2"/>`;
      return `<g transform="translate(${x} ${y})">${socleM}${corps}</g>`;
    }
  };
  F.drawSous = function (S, sel) {
    const { GX, GY, CW } = F, W = F.COLS * CW, H = GY + F.ROWS * CW + 40;
    // 16 colonnes : on élargit la vue, et on la décale pour que la corde du puits reste alignée sur celle de la surface (x = 76)
    const VW = Math.max(1000, GX + W + 150), OX = Math.round(76 * VW / 1000 - (GX + 35));
    let s = `<svg viewBox="${-OX} 0 ${VW} ${H}" class="lsvg" role="group" aria-label="Coupe de la planète : galeries">`;
    if (!F.beau) s += `<rect x="${-OX}" width="${VW}" height="${H}" fill="#2b241c"/><rect x="${-OX}" y="${GY + F.ROWS * CW}" width="${VW}" height="40" fill="#1a1210"/>`;
    s += F.wingsSous(GY, CW, H, OX, VW);
    // ver luisant : la nuit seulement, près de la lampe d'une galerie (toujours la même tant qu'il n'est pas trouvé)
    { const cand = !(S.vitrine || {}).ver && F.skyCols().night > 0.6 ? S.grid.filter(c => c.dug && c.c !== 0) : []; F._ver = cand.length ? (cand.reduce((a, c) => hh(c.r + 11, c.c + 5) > hh(a.r + 11, a.c + 5) ? c : a)).r + '-' + cand.reduce((a, c) => hh(c.r + 11, c.c + 5) > hh(a.r + 11, a.c + 5) ? c : a).c : null; }
    // puits : mêmes mesures qu'à la surface (trou de 28, rails à ±10, barreaux tous les 20, câble au centre), converties à l'échelle de cette vue
    const K = VW / 1000, PX = 76 * K - OX;
    { const deep = S.grid.filter(c => c.c === 0 && c.dug).reduce((m, c) => Math.max(m, c.r), -1), bot = GY + (deep + 1) * CW;
      let p = `<g pointer-events="none"><rect x="${PX - 14 * K}" y="0" width="${28 * K}" height="${bot}" fill="#0b0d0c"/>`;
      if (deep >= 0) p += `<path d="M${PX - 18 * K} ${bot}h${36 * K}" stroke="#4a3d2c" stroke-width="3"/>`;
      p += `<line x1="${PX - 10 * K}" y1="0" x2="${PX - 10 * K}" y2="${bot}" stroke="#4d6158" stroke-width="${1.6 * K}"/><line x1="${PX + 10 * K}" y1="0" x2="${PX + 10 * K}" y2="${bot}" stroke="#4d6158" stroke-width="${1.6 * K}"/>`;
      for (let yy = 14 * K; yy < bot; yy += 20 * K) p += `<line x1="${PX - 10 * K}" y1="${yy.toFixed(1)}" x2="${PX + 10 * K}" y2="${yy.toFixed(1)}" stroke="#2f433b" stroke-width="${K}"/>`;
      // paliers : une petite niche éclairée à chaque couche traversée
      S.grid.filter(c => c.c === 0 && c.dug).forEach(c => { const py = GY + c.r * CW + CW - 8; p += `<rect x="${PX + 14 * K}" y="${py - 18 * K}" width="${14 * K}" height="${18 * K}" fill="#0b0d0c"/><path d="M${PX + 10 * K} ${py}h${20 * K}" stroke="#7a6446" stroke-width="${2.2 * K}"/><circle class="amb-lamp" cx="${PX + 22 * K}" cy="${py - 13 * K}" r="${5 * K}" fill="#ffcf5c" opacity=".2" style="${ph(2.6 + c.r * 0.3, c.r)}"/><circle cx="${PX + 22 * K}" cy="${py - 13 * K}" r="${1.6 * K}" fill="#ffcf5c"/>`; });
      // numéro d'étage à côté de chaque niche
      for (let r = 0; r <= deep; r++) p += `<text x="${PX - 14 * K - 3}" y="${GY + r * CW + CW - 10}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="${(9 * K).toFixed(1)}" font-weight="700" fill="#ffb547" opacity=".85">${r + 1}</text>`;
      const nx = F.liftNext(S), trav = S.mis && S.mis.type === 'creuser' && S.mis.c === 0;
      // étage suivant : le puits en pointillés, la foreuse au bout, et une pastille « + » (tout passe par la fiche du monte-charge)
      if (nx > 0 && !F.layerLock(S, nx)) {
        const y1 = bot + CW, w = 10 * K;
        p += `<path d="M${PX - w} ${bot}V${y1 - 10}M${PX + w} ${bot}V${y1 - 10}" stroke="#ffb547" stroke-width="1.4" stroke-dasharray="4 4" opacity=".7"/>`;
        // foreuse (test V1, tour 2) : elle tourne (le filet défile sur la pointe) et descend avec l'avancement ; le trou s'ouvre derrière elle
        const yp = bot + 2 + 7 * K, pt = `M${PX - 10 * K} ${yp}h${20 * K}l${-3.5 * K} ${9 * K}l${-6.5 * K} ${13 * K}l${-6.5 * K} ${-13 * K}z`;
        let filet = ''; for (let i = -1; i < 5; i++) filet += `M${PX - 13 * K} ${yp + i * 7 * K}l${26 * K} ${5 * K}`;
        F._foreH = CW - 34 * K;
        p += `<rect id="lift-trou" x="${PX - 14 * K}" y="${bot}" width="${28 * K}" height="${(F._foreH * F.foreP(S)).toFixed(1)}" fill="#0b0d0c"/><g id="lift-fore" class="${trav ? 'fore-on' : ''}" transform="translate(0 ${(F._foreH * F.foreP(S)).toFixed(1)})"><clipPath id="lift-cp"><path d="${pt}"/></clipPath>`
          + (trav ? `<g fill="#b08a5e"><circle class="fore-ecl e1" cx="${PX - 9 * K}" cy="${yp + 12 * K}" r="${1.6 * K}"/><circle class="fore-ecl e2" cx="${PX + 9 * K}" cy="${yp + 12 * K}" r="${1.4 * K}"/><circle class="fore-ecl e1 d" cx="${PX - 6 * K}" cy="${yp + 16 * K}" r="${1.2 * K}"/><circle class="fore-ecl e2 d" cx="${PX + 6 * K}" cy="${yp + 16 * K}" r="${1.5 * K}"/></g>` : '')
          + `<path d="${pt}" fill="#5a6b64"/><g clip-path="url(#lift-cp)"><path class="fore-filet" style="--pas:${7 * K}px" d="${filet}" fill="none" stroke="#dbe7e1" stroke-width="${2 * K}"/></g><path d="${pt}" fill="none" stroke="#0b0d0c"/><rect x="${PX - 9 * K}" y="${bot + 2}" width="${18 * K}" height="${7 * K}" rx="${K}" fill="#9fb3aa" stroke="#0b0d0c"/></g>`;
        if (!trav) p += `<circle class="blink" cx="${PX}" cy="${y1 - 22}" r="9" fill="#ffb547"/><path d="M${PX - 4.5} ${y1 - 22}h9M${PX} ${y1 - 26.5}v9" stroke="#0f1513" stroke-width="2.2"/>`;
      }
      p += `<line x1="${PX}" y1="0" x2="${PX}" y2="${bot}" stroke="#ffb547" stroke-width="${1.5 * K}"/>`;
      // cabine : monte pleine, redescend vide, tant qu'une machine attend le monte-charge
      if (deep >= 0) { const run = S.grid.some(c => c.m && F.MACH[c.m.type].lift && c.m.st === 'run'), T = ((5 + deep * 1.5) / Math.sqrt(F.liftRate(S) * 2)).toFixed(1), d = (bot - 26 * K).toFixed(1);
        // plus le monte-charge descend, plus il est gros : acier (1 à 3), deux cabines en laiton (4 à 6), deux cabines magnétiques (7 à 9)
        const niv = deep < 3 ? 0 : deep < 6 ? 1 : 2, [fond, bord] = [['#2f433b', '#9fb3aa'], ['#5a4320', '#ffb547'], ['#23344a', '#9fd8ff']][niv];
        const cab = (dx, w, off) => `<g class="${run ? 'cab' : ''}" style="--d:${off && !run ? 0 : d}px;${run ? ph(T, off) : ''}"><g transform="translate(${PX + dx * K} ${(4 * K).toFixed(1)})"><rect x="${-w / 2 * K}" y="0" width="${w * K}" height="${14 * K}" rx="${1.5 * K}" fill="${fond}" stroke="${bord}" stroke-width="${K}"/><path class="cab-load" d="M${(-w / 2 + 2) * K} ${12 * K}v${-7 * K}l${(w / 2 - 2) * K} ${-3 * K}l${(w / 2 - 2) * K} ${3 * K}v${7 * K}z" fill="#c9a26a"/></g></g>`;
        if (niv) p += cab(-6, 10, 0) + cab(6, 10, T / 2); else
        p += `<g class="${run ? 'cab' : ''}" style="--d:${d}px;${run ? ph(T) : ''}"><g transform="translate(${PX} ${(4 * K).toFixed(1)})"><rect x="${-8 * K}" y="0" width="${16 * K}" height="${14 * K}" rx="${1.5 * K}" fill="#2f433b" stroke="#9fb3aa" stroke-width="${K}"/><path class="cab-load" d="M${-6 * K} ${5 * K}l${3 * K} ${-3 * K}l${3 * K} ${2 * K}l${3 * K} ${-3 * K}l${3 * K} ${4 * K}v${8 * K}h${-12 * K}z" fill="#c9a26a"/></g></g>`; }
      p += `</g>`;
      F._shaft = p; }
    s += mono(132, 22, 'GALERIES', { c: '#5cc8f0', ls: 2 });
    if (!F.beau) F.LAYERS.forEach((L, r) => { s += `<rect x="${-OX}" y="${GY + r * CW}" width="${VW}" height="${CW}" fill="${L.c}"/>`; });
    const creuse = F.beau && new Set(S.grid.filter(c => c.dug && c.c > 0).map(c => c.r * 100 + c.c)), roche = F.beau ? 'transparent' : 'url(#rock)';
    for (const c of S.grid) {
      const x = GX + c.c * CW, y = GY + c.r * CW;
      const dig = F.canDig(S, c), isSel = sel && sel.k === 'cell' && sel.r === c.r && sel.c === c.c;
      const lbl = c.dug ? (c.c === 0 ? 'Puits' : c.m ? F.MACH[c.m.type].n : 'Galerie') : 'Roche';
      s += `<g class="hit cell${dig ? ' dig' : ''}${c.dug ? ' dug' : ''}" data-k="cell" data-r="${c.r}" data-c="${c.c}" tabindex="0" role="button" aria-label="${esc(lbl)} à ${F.LAYERS[c.r].d} m">`;
      if (!c.dug) {
        s += `<rect x="${x}" y="${y}" width="${CW}" height="${CW}" fill="${roche}"/>`;
        if (F.isSurveyed(S, c) && !(c.seen && c.v)) s += `<rect class="sv" x="${x + 4}" y="${y + 4}" width="${CW - 8}" height="${CW - 8}" fill="none" stroke="#b5c4bd" stroke-opacity=".6" stroke-dasharray="4 3" pointer-events="none"/>`;
        if (c.sd && !S.tablette && c.r === F.TAB.r && c.c === F.TAB.c) s += `<path class="blink" d="M${x + 35} ${y + 22}l-7 16h14z" fill="none" stroke="#ffb547" stroke-width="1.6" opacity=".8"/>`;
        if (c.sd && !(S.vitrine || {}).fossile && c.r === F.FOSS.r && c.c === F.FOSS.c) s += `<path class="blink" d="M${x + 35} ${y + 35}a2 2 0 1 1 4 0a5 5 0 1 1 -10 0a8 8 0 1 1 16 0" fill="none" stroke="#ffb547" stroke-width="1.6" opacity=".8"/>`;
        if (c.seen && c.v) s += chunks(x, y, F.VEIN[c.v].c, 0.55) + `<rect class="sv" x="${x + 4}" y="${y + 4}" width="${CW - 8}" height="${CW - 8}" fill="none" stroke="${F.VEIN[c.v].c}" stroke-opacity=".7" stroke-dasharray="4 3"/>`;
        if (c.seen && c.v) s += F.ambCell(c, x, y, CW);
        // couches des paliers : cristaux qui luisent (−110 m), étincelles magnétiques (−130 m)
        const lp = F.LAYERS[c.r].pal, hsh = (c.r * 7 + c.c * 13) % 5;
        if (lp === 3 && !(c.seen && c.v)) s += `<g pointer-events="none" opacity=".75"><path class="amb-tw" style="${ph(2.6 + hsh * 0.4, c.c * 0.37)}" d="M${x + 14 + hsh * 6} ${y + 50}l4 -14l4 14zM${x + 40 - hsh * 3} ${y + 58}l3 -10l3 10z" fill="#9fd8ff" fill-opacity=".55"/></g>`;
        if (lp === 4 && !(c.seen && c.v)) s += `<g pointer-events="none"><circle class="amb-tw" style="${ph(1.8 + hsh * 0.3, c.c * 0.5)}" cx="${x + 18 + hsh * 7}" cy="${y + 20 + hsh * 5}" r="1.6" fill="#d6a8ff"/><circle class="amb-tw" style="${ph(2.3 + hsh * 0.2, c.c * 0.9)}" cx="${x + 50 - hsh * 4}" cy="${y + 46}" r="1.3" fill="#d6a8ff"/></g>`;
        // paliers : veine apparue à l'ouverture du palier (brille jusqu'au creusement) ; éboulement = case à recreuser
        if (c.redig) s += `<path d="M${x + 12} ${y + 14}l10 9l-4 8l12 7l-3 10M${x + CW - 14} ${y + 12}l-8 11l6 6l-9 12" fill="none" stroke="#0b0d0c" stroke-width="2.2" stroke-linecap="round" pointer-events="none"/>`;
        if (c.redig && F.palOpen(S, F.VEIN[c.v].pal)) s += `<g class="vein-new" pointer-events="none"><rect x="${x + 2}" y="${y + 2}" width="${CW - 4}" height="${CW - 4}" rx="6" fill="none" stroke="${F.VEIN[c.v].c}" stroke-width="2.5"/><text x="${x + CW / 2}" y="${y + CW - 6}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700" fill="${F.VEIN[c.v].c}">NOUVEAU</text></g>`;
      } else {
        // style peint : la galerie s'ouvre sur sa voisine quand elle est creusée aussi ; la première donne sur le puits
        if (F.beau) s += (c.c === 1 ? `<rect x="${x - 20}" y="${y + 6}" width="21" height="${CW - 9}" fill="#150f0a" pointer-events="none"/>` : '') + `<rect x="${x}" y="${y}" width="${CW}" height="${CW}" fill="transparent"/>`
          + (c.c > 0 ? art(`ch${hh(c.r + 1, c.c + 2) % 3}-${c.c === 1 || creuse.has(c.r * 100 + c.c - 1) ? 1 : 0}${creuse.has(c.r * 100 + c.c + 1) ? 1 : 0}`, x - 4, y - 4, 78, 78) : '');
        else s += c.c === 0 ? `<rect x="${x}" y="${y}" width="${CW}" height="${CW}" fill="url(#rock)"/>` : `<rect x="${x + 3}" y="${y + 3}" width="${CW - 6}" height="${CW - 6}" fill="#0b0d0c"/>`;
        if (c.c === 0) {
          // le puits lui-même (trou, rails, barreaux, câble) est dessiné d'un seul tenant après la grille
        } else {
          s += F.beau ? `<path d="M${x + CW / 2} ${y + 8}v3" stroke="#2b2118" stroke-width="1.2"/><circle cx="${x + CW / 2}" cy="${y + 12.5}" r="2.4" fill="#ffe2a0"/>` : `<path d="M${x + 6} ${y + CW - 3}V${y + 8}H${x + CW - 6}V${y + CW - 3}" fill="none" stroke="#5b4a36" stroke-width="3"/><circle cx="${x + CW / 2}" cy="${y + 12}" r="2" fill="#ffcf5c"/>`;
          if (c.v) s += wallOre(x, y, F.VEIN[c.v].c, c.m ? 0.6 : 0.95);
          if (c.pop && Date.now() - c.pop < 2400) { // éclat de la veine découverte (repris là où il en est si la grille est redessinée)
            const col = F.VEIN[c.v].c, cx = x + CW / 2, cy = y + CW / 2, del = `style="animation-delay:-${Date.now() - c.pop}ms"`;
            s += `<g class="vein-pop" ${del} pointer-events="none"><circle cx="${cx}" cy="${cy}" r="14" fill="${col}" fill-opacity=".35" stroke="${col}" stroke-width="3"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4; return `<line x1="${(cx + Math.cos(a) * 16).toFixed(1)}" y1="${(cy + Math.sin(a) * 16).toFixed(1)}" x2="${(cx + Math.cos(a) * 30).toFixed(1)}" y2="${(cy + Math.sin(a) * 30).toFixed(1)}" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`; }).join('')}</g>`;
          }
          s += F.ambCell(c, x, y, CW);
          if (!c.m) {
            const free = !c.v, canFor = c.v && !F.veinLock(S, c.v), pal = c.v && !canFor && F.VEIN[c.v].pal;
            // veine d'un palier pas encore ouvert : un cadenas et le palier, pour ne pas croire à une case cassée
            if (pal) { const cx = x + CW / 2, col = F.PAL[pal].c; s += `<g class="veine-lock" pointer-events="none"><path d="M${cx - 5} ${y + 33}v-5a5 5 0 0 1 10 0v5" fill="none" stroke="${col}" stroke-width="2.4"/><rect x="${cx - 8.5}" y="${y + 33}" width="17" height="13" rx="2.5" fill="${col}"/><path d="M${cx} ${y + 37.5}v4" stroke="#0b0d0c" stroke-width="2.4" stroke-linecap="round"/><text x="${cx}" y="${y + CW - 9}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700" fill="${col}">${F.MK(pal).toUpperCase()}</text></g>`; }
            if (free || canFor) s += `<g class="freemark" pointer-events="none"><rect x="${x + 21}" y="${y + 21}" width="28" height="28" rx="5" fill="none" stroke="${free ? '#ffb547' : F.VEIN[c.v].c}" stroke-dasharray="4 3"/><text x="${x + CW / 2}" y="${y + 41}" text-anchor="middle" font-family="Chakra Petch, sans-serif" font-weight="700" font-size="20" fill="${free ? '#ffb547' : F.VEIN[c.v].c}">+</text><text x="${x + CW / 2}" y="${y + CW - 8}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.5" fill="#9fb3aa">${free ? 'LIBRE' : c.v === 'eau' ? 'POMPE' : 'FOREUSE'}</text></g>`;
          }
        }
        if (c.m) {
          const id = `${c.r}-${c.c}`;
          s += `<g id="mg-${id}" class="mach">${((F.beau && (ICONS_B[c.m.type] || ICONS_B.palier)) || ICONS[c.m.type] || ICONS.palier)(x + CW / 2, y + CW / 2 - 2, c.m)}</g>`;
          s += `<circle id="ms-${id}" cx="${x + CW - 11}" cy="${y + 11}" r="4" fill="#4d6158"/>`;
          if ((c.m.lv || 1) > 1) s += `<text x="${x + 9}" y="${y + 16}" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700" fill="${F.beau ? '#ffcf5c" stroke="#140d07" stroke-width="3" stroke-linejoin="round" paint-order="stroke' : '#ffb547'}" pointer-events="none">${c.m.lv === 3 ? 'III' : 'II'}</text>`;
          if (!F.MACH[c.m.type].always) {
            s += `<rect x="${x + 8}" y="${y + CW - 13}" width="${CW - 16}" height="3" fill="#1b2622"/><rect id="mp-${id}" x="${x + 8}" y="${y + CW - 13}" width="0" height="3" fill="#46e0a0"/>`;
            s += `<rect x="${x + 8}" y="${y + CW - 8}" width="${CW - 16}" height="2" fill="#1b2622"/><rect id="mw-${id}" x="${x + 8}" y="${y + CW - 8}" width="0" height="2" fill="#ffb547"/>`;
          }
        }
      }
      s += `<rect class="hl" x="${x + 1}" y="${y + 1}" width="${CW - 2}" height="${CW - 2}" fill="none" stroke="${isSel ? '#ffb547' : 'transparent'}" stroke-width="${isSel ? 2.5 : 2}"/>`;
      s += `</g>`;
    }
    s += F._shaft;
    if (!F.beau) for (let i = 0; i <= F.COLS; i++) s += `<line x1="${GX + i * CW}" y1="${GY}" x2="${GX + i * CW}" y2="${GY + F.ROWS * CW}" stroke="#000" stroke-opacity=".18" pointer-events="none"/>`;
    F.LAYERS.forEach((L, r) => {
      const y = GY + r * CW;
      s += `<rect id="ht-${r}" x="${GX}" y="${y}" width="${W}" height="${CW}" fill="#ff4d2e" opacity="0" pointer-events="none"/>`;
      s += F.ambHeat(r, y, GX, W, S.T[r] || 0);
      // étage du monte-charge pas encore ouvert : la couche reste dans l'ombre
      if (!F.layerLock(S, r) && !F.etageOuvert(S, r)) {
        s += `<g pointer-events="none"><rect x="${GX + CW}" y="${y}" width="${W - CW}" height="${CW}" fill="#05070b" opacity=".5"/>`;
        if (r === F.liftNext(S)) { const cost = F.LIFT_UP[r]; s += `<rect x="${GX + CW + (W - CW) / 2 - 190}" y="${y + CW / 2 - 15}" width="380" height="30" rx="6" fill="#0b0f0e" stroke="#ffb547" stroke-opacity=".55"/><text x="${GX + CW + (W - CW) / 2}" y="${y + CW / 2 + 5}" text-anchor="middle" font-family="Chakra Petch, sans-serif" font-size="13" font-weight="600" fill="#ffcf8a">ÉTAGE ${r + 1} · ${L.d} m · s’ouvre avec le monte-charge</text>`; }
        s += `</g>`;
      }
      // couche d'un palier pas encore ouvert : barrée (hachures), avec ce qu'il faut pour l'ouvrir
      if (F.layerLock(S, r)) {
        let hz = '';
        for (let xx = GX + CW; xx < GX + W + CW; xx += 18) hz += `M${xx} ${y}l${-CW} ${CW}`;
        const p = L.pal, msg = p <= F.PAL_PRETS ? `${F.MK(p)} · termine ${F.CHANTIER[F.PAL[p].seg - 1].le} du pas de tir` : `${F.MK(p)} · ${F.PAL[p].nom} · en préparation`;
        s += `<g class="pal-barre" pointer-events="none"><clipPath id="pc-${r}"><rect x="${GX + CW}" y="${y}" width="${W - CW}" height="${CW}"/></clipPath><rect x="${GX + CW}" y="${y}" width="${W - CW}" height="${CW}" fill="#0b0d0c" opacity=".55"/><path d="${hz}" stroke="${F.PAL[p].c}" stroke-opacity=".16" stroke-width="5" clip-path="url(#pc-${r})"/><rect x="${GX + CW}" y="${y + 1}" width="${W - CW}" height="${CW - 2}" fill="none" stroke="${F.PAL[p].c}" stroke-opacity=".45" stroke-dasharray="6 4"/><text x="${GX + CW + (W - CW) / 2}" y="${y + CW / 2 + 5}" text-anchor="middle" font-family="Chakra Petch, sans-serif" font-weight="700" font-size="14" fill="${F.PAL[p].c}" fill-opacity=".85">${esc(msg.toUpperCase())}</text></g>`;
      }
      s += `<g pointer-events="none"><text x="${GX + W + 14}" y="${y + 22}" font-family="JetBrains Mono, monospace" font-size="11" fill="#9fb3aa">${L.d} m</text>
        <text x="${GX + W + 14}" y="${y + 37}" font-family="IBM Plex Sans, sans-serif" font-size="10.5" fill="#7d948a">${esc(L.n)}</text>
        <text id="tt-${r}" x="${GX + W + 14}" y="${y + 56}" font-family="Chakra Petch, sans-serif" font-weight="700" font-size="15" fill="#46e0a0">—</text></g>`;
    });
    const m = S.mis;
    if (m && m.r != null && !descend(S)) s += muski(GX + m.c * CW + CW / 2 + (m.type === 'creuser' ? -12 : 0), GY + m.r * CW + CW - 6, 0.9, m.type);
    (S.file || []).forEach((o, i) => { if (o.r == null || o.c === 0) return; const x = GX + o.c * CW + CW - 13, y = GY + o.r * CW + 13; s += `<g pointer-events="none"><circle cx="${x}" cy="${y}" r="9" fill="#0b0d0c" stroke="#ffb547" stroke-width="1.4" stroke-dasharray="3 2"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-family="Chakra Petch, sans-serif" font-weight="700" font-size="11" fill="#ffb547">${i + 1}</text></g>`; });
    return s + `</svg>`;
  };

  /* ---------- Pièces de fusée ---------- */
  // Dessine une pièce posée sur yb (bas), centrée sur cx. mode 'bp' = plan bleu du hangar, 'pad' = pas de tir.
  F.partSVG = function (k, cx, yb, sc, mode) {
    if (F.beau && mode !== 'bp') return F.B.piece(k, cx, yb, sc);
    const p = F.PARTS[k], h = p.h * sc, w = p.w * sc, x = cx - w / 2, y = yb - h;
    const bp = mode === 'bp';
    const st = bp ? 'stroke="#cfe8ff" stroke-width="1.4"' : 'stroke="#2b2d42" stroke-width="1"';
    const body = bp ? 'fill="rgba(127,196,255,.08)"' : 'fill="#e6e8ef"';
    const dark = bp ? 'fill="none"' : 'fill="#3a3d52"';
    switch (p.k) {
      case 'moteur': {
        const bw = w * 0.55, bh = h * 0.42;
        return `<rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${bh}" ${body} ${st}/><path d="M${cx - bw * 0.4} ${y + bh}L${x} ${yb}H${x + w}L${cx + bw * 0.4} ${y + bh}z" ${dark} ${st}/>${bp ? '' : `<rect x="${cx - bw / 2}" y="${y + bh * 0.3}" width="${bw}" height="${bh * 0.25}" fill="#ff8a5b"/>`}`;
      }
      case 'reservoir': return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${4 * sc}" ${body} ${st}/><path d="M${x} ${y + 5 * sc}h${w}M${x} ${yb - 5 * sc}h${w}" ${st} fill="none"/>${bp ? `<text x="${cx}" y="${y + h / 2 + 4}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="${9 * sc / 1.4}" fill="#cfe8ff">${p.f} t</text>` : ''}`;
      case 'nacelle': return `<path d="M${x} ${yb}L${cx - w * 0.28} ${y}H${cx + w * 0.28}L${x + w} ${yb}z" ${body} ${st}/><circle cx="${cx}" cy="${y + h * 0.5}" r="${3.4 * sc}" fill="${bp ? 'none' : '#46e0a0'}" ${st}/>`;
      case 'coiffe': return `<path d="M${x} ${yb}Q${x} ${y + h * 0.2} ${cx} ${y}Q${x + w} ${y + h * 0.2} ${x + w} ${yb}z" ${body} ${st}/>`;
      case 'decoupleur': return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${bp ? 'rgba(255,181,71,.25)' : '#ffb547'}" ${bp ? 'stroke="#ffb547" stroke-width="1.4"' : st}/>`;
      case 'ailerons': return `<rect x="${cx - w * 0.38}" y="${y}" width="${w * 0.76}" height="${h}" ${body} ${st}/><path d="M${cx - w * 0.38} ${y}L${x - 6 * sc} ${yb}H${cx - w * 0.38}zM${cx + w * 0.38} ${y}L${x + w + 6 * sc} ${yb}H${cx + w * 0.38}z" ${bp ? 'fill="none"' : 'fill="#ff8a5b"'} ${st}/>`;
      case 'pieds': return `<rect x="${cx - w * 0.38}" y="${y}" width="${w * 0.76}" height="${h * 0.6}" ${body} ${st}/><path d="M${cx - w * 0.3} ${y + h * 0.5}L${x - 4 * sc} ${yb}M${cx + w * 0.3} ${y + h * 0.5}L${x + w + 4 * sc} ${yb}" ${st} fill="none" stroke-linecap="round"/>`;
      case 'parachute': return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${3 * sc}" fill="${bp ? 'none' : '#ffcf5c'}" ${st}/>`;
      case 'module': return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${2 * sc}" ${body} ${st}/><rect x="${x + w * 0.1}" y="${y + h * 0.4}" width="${w * 0.8}" height="${h * 0.2}" fill="${bp ? 'none' : ((F.ARCHE.bySec[k] || {}).c || '#ffb547')}" ${st}/>`;
      case 'charge': return `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${body} ${st}/><path d="M${x} ${y}L${x + w} ${yb}M${x + w} ${y}L${x} ${yb}" ${st} fill="none" opacity=".6"/>`;
      // pièces des paliers (Mk III, Mk IV)
      case 'avionique': return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${2 * sc}" ${body} ${st}/><rect x="${x + w * 0.18}" y="${y + h * 0.25}" width="${w * 0.64}" height="${h * 0.45}" fill="${bp ? 'none' : '#2a5a3a'}" ${st}/><circle cx="${cx}" cy="${y + h * 0.48}" r="${Math.min(w, h) * 0.12}" fill="${bp ? 'none' : '#7be08a'}"/>`;
      case 'turbo': return `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${body} ${st}/><circle cx="${cx}" cy="${y + h / 2}" r="${h * 0.38}" fill="none" ${st}/><path d="M${cx - h * 0.3} ${y + h / 2}H${cx + h * 0.3}M${cx} ${y + h * 0.2}V${y + h * 0.8}" ${st}/>`;
      case 'soute': return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${2 * sc}" ${body} ${st}/><path d="M${cx} ${y}V${yb}M${x + w * 0.12} ${y + h * 0.5}H${cx - 2 * sc}M${cx + 2 * sc} ${y + h * 0.5}H${x + w * 0.88}" ${st}/>`;
      case 'bouclier': return `<path d="M${x} ${yb}H${x + w}L${x + w * 0.82} ${y}H${x + w * 0.18}z" fill="${bp ? 'none' : '#3a2a1a'}" ${st}/><rect x="${x + w * 0.2}" y="${yb - h * 0.3}" width="${w * 0.6}" height="${h * 0.3}" fill="${bp ? 'none' : '#e8d44d'}" ${st}/>`;
    }
    return '';
  };
  // Empilage du bas vers le haut. o.n = nombre de pièces visibles, o.hit = pièces cliquables (hangar), o.sel = pièce choisie.
  F.stackSVG = function (stack, cx, yb, sc, mode, o = {}) {
    let s = '', y = yb;
    const n = o.n == null ? stack.length : o.n;
    stack.forEach((k, i) => {
      const p = F.PARTS[k], h = p.h * sc;
      if (i < n) {
        const inner = F.partSVG(k, cx, y, sc, mode);
        if (o.hit) s += `<g class="bpp${o.sel === i ? ' sel' : ''}" data-act="hg-sel:${i}" role="button" tabindex="0" aria-label="${esc(p.n)}, position ${i + 1}"><rect x="${cx - 60}" y="${y - h}" width="120" height="${h}" fill="transparent"/>${o.sel === i ? `<rect x="${cx - 58}" y="${y - h - 1}" width="116" height="${h + 2}" fill="none" stroke="#ffb547" stroke-dasharray="4 3"/>` : ''}${inner}</g>`;
        else s += inner;
      }
      y -= h;
    });
    return { s, h: yb - y };
  };

  /* ---------- Mises à jour légères (sans redessiner) ---------- */
  const COLST = { run: '#46e0a0', faim: '#ffb547', reserve: '#c9a0ff', plein: '#ff5d5d', puits: '#5cc8f0', pause: '#8a9a92', casse: '#ff5d5d' };
  const g = id => document.getElementById(id);
  F.tempColor = T => (T > 75 ? '#ff5d5d' : T > 55 ? '#ffb547' : '#46e0a0');
  // fluidité (13/12/2026) : on ne réécrit une valeur que si elle a changé (chaque écriture fait revérifier la page)
  const sa = F.sa = (e, k, v) => { v = String(v); if (e.getAttribute(k) !== v) e.setAttribute(k, v); };
  const stx = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  F.live = function (S) {
    S.T.forEach((T, r) => {
      const h = g('ht-' + r); if (h) sa(h, 'opacity', Math.max(0, Math.min(0.3, (T - 42) / 120)).toFixed(3));
      const t = g('tt-' + r); if (t) { stx(t, F.fr(T) + ' °C' + (T > 75 ? ' · 25 %' : T > 55 ? ' · 50 %' : '')); sa(t, 'fill', F.tempColor(T)); }
    });
    const CW = F.CW;
    for (const c of S.grid) {
      if (!c.m) continue;
      const id = `${c.r}-${c.c}`, m = c.m;
      const ms = g('ms-' + id); if (ms) sa(ms, 'fill', COLST[m.st] || '#4d6158');
      const mp = g('mp-' + id); if (mp) sa(mp, 'width', ((CW - 16) * (m.p || 0)).toFixed(1));
      const mw = g('mw-' + id); if (mw) { sa(mw, 'width', ((CW - 16) * m.wear / 100).toFixed(1)); sa(mw, 'fill', m.wear >= 80 ? '#ff5d5d' : '#ffb547'); }
      const mg = g('mg-' + id); if (mg) mg.classList.toggle('on', m.st === 'run');
    }
    const fo = g('lift-fore'); if (fo && S.mis) { const d = (F._foreH * F.foreP(S)).toFixed(1); sa(fo, 'transform', `translate(0 ${d})`); const tr = g('lift-trou'); if (tr) sa(tr, 'height', d); }
    const cap = F.cap(S), G = F.SURF_G;
    F.SILOS.forEach(k => {
      const el = g('sl-' + k); if (!el) return;
      const h = 106 * Math.min(1, S.silos[k] / cap);
      sa(el, 'y', (G - 3 - h).toFixed(1)); sa(el, 'height', h.toFixed(1));
    });
    F.CUVES.forEach(k => {
      const el = g('cv-' + k); if (!el) return;
      const h = 40 * Math.min(1, S.silos[k] / cap);
      sa(el, 'y', (G + 16 + 43 - h).toFixed(1)); sa(el, 'height', h.toFixed(1));
    });
    const seg = F.CHANTIER[S.chantier.i], chp = g('chp');
    if (seg && chp) sa(chp, 'width', (190 * (S.chantier.build ? F.chBuildP(S) : F.segProgress(S))).toFixed(1));
    const rkp = g('rkp');
    if (rkp && S.rocket) sa(rkp, 'width', (130 * F.rocketProgress(S.rocket)).toFixed(1));
    F.liveOrbit(S);
  };
  /* Orbite : la capsule en route vers Opaline, les navettes qui reviennent ; quai : prochaine navette. */
  // trajet de Garock (haut de la planète, 500;372) jusqu'à un monde : courbe de Bézier quadratique
  const ends = id => { const w = F.WORLDS.find(x => x.id === id); return [500, 282, 500 + (w.x - 500) * 0.4, 340, w.x + (w.x < 500 ? 10 : -10), w.y + w.r]; };
  F.orbPath = id => { const [a, b, c, d, e, f] = ends(id); return `M${a} ${b}Q${c} ${d} ${e} ${f}`; };
  const bez = (id, t) => { const [a, b, c, d, e, f] = ends(id), u = 1 - t; return [u * u * a + 2 * u * t * c + t * t * e, u * u * b + 2 * u * t * d + t * t * f]; };
  F.mmss = s => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600); return h ? `${h}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  /* Prochaine navette attendue au quai, tous mondes confondus. */
  F.nextNav = S => {
    let best = null;
    for (const id of F.CONQ_IDS) {
      const O = S.worlds[id], C = F.CONQ[id];
      for (const nv of O.nav) if (!best || nv.left < best.t) best = { t: nv.left, n: nv.n, id, fly: true };
      if (!O.nav.length && O.ext.length && O.stock >= 1) { const t = F.navEvery(C) - O.navT + F.navT(C); if (!best || t < best.t) best = { t, id, fly: false }; }
    }
    return best;
  };
  F.liveOrbit = function (S) {
    const Mi = S.mission;
    const od = g('orb-dyn');
    if (od) {
      let s = '';
      if (Mi) {
        const C = F.CONQ[Mi.dest], [x, y] = bez(Mi.dest, Mi.left > 0 ? 1 - Mi.left / C.voyage : 0.93);
        s += F.beau ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="12" fill="url(#g-halo)"/><g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(35) scale(.62)">${F.OBJ_ICON.fusee.replace(/^<ellipse[^>]*>/, '')}</g>` : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#f4f5f9"/>`;
        if (Mi.left > 0) s += mono(x + 9, y + 4, F.mmss(Mi.left / (F.SPEED_SHOWN || 1)), { s: 10, c: '#ffb547' });
        else s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="none" stroke="#ffb547" stroke-width="1.5" class="blink"/>` + mono(x + 13, y + 4, 'atterrissage ?', { s: 10, c: '#ffb547' });
      }
      if (S.arche) for (const c of S.arche.conv) { // modules en route vers l'Arche
        const [x, y] = bez('colosse', Math.max(0, Math.min(1, 1 - c.left / F.ARCHE.dest.voyage)));
        s += `<rect x="${(x - 3.5).toFixed(1)}" y="${(y - 2.5).toFixed(1)}" width="7" height="5" fill="${(F.ARCHE.bySec[c.mod] || {}).c || '#f2b134'}" stroke="#05070b" stroke-width=".8"/>`;
      }
      for (const id of F.CONQ_IDS) {
        const C = F.CONQ[id];
        for (const nv of S.worlds[id].nav) { const [x, y] = bez(id, Math.max(0, Math.min(1, nv.left / F.navT(C)))); s += F.beau ? `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="8" fill="${C.land.mark}" opacity=".18"/><path d="M-5.5 2.500l3 -5h5l3 5z" fill="${F.B.g('v', C.land.mark)}" stroke="#05070b" stroke-width=".6"/><rect x="-4" y="2.500" width="8" height="2" rx=".8" fill="${F.B.g('v', '#c3d2ca')}"/><circle cy="-.2" r="1.200" fill="#dff6ff"/></g>` : `<rect x="${(x - 3).toFixed(1)}" y="${(y - 3).toFixed(1)}" width="6" height="6" rx="1" fill="${C.land.mark}" transform="rotate(45 ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }
      }
      if (od._s !== s) { od._s = s; od.innerHTML = s; }
    }
    const qd = g('quai-dyn');
    if (qd) {
      const nx = F.nextNav(S), anyExt = F.CONQ_IDS.some(id => S.worlds[id].ext.length);
      const txt = nx ? `NAVETTE ${F.CONQ[nx.id].n.toUpperCase()}${nx.fly ? ` · ${nx.n} ${F.RES[F.CONQ[nx.id].res].s}` : ''} · ${F.mmss(nx.t / (F.SPEED_SHOWN || 1))}` : anyExt ? 'EN ATTENTE DE CHARGEMENT' : 'AUCUN EXTRACTEUR POSÉ';
      const qh = mono(596, F.SURF_G - 177, txt, { a: 'middle', s: 9, c: '#7d948a' }); if (qd._s !== qh) { qd._s = qh; qd.innerHTML = qh; }
    }
  };
  F.rocketProgress = R => (R.ph === 'montage' ? R.t / R.dur : R.ph === 'remplissage' ? (R.need ? R.fuel / R.need : 1) : 1);
  F.segProgress = S => {
    const seg = F.CHANTIER[S.chantier.i]; if (!seg) return 1;
    let a = 0, b = 0;
    for (const [k, n] of Object.entries(seg.cost)) { a += Math.min(n, S.chantier.have[k] || 0); b += n; }
    return b ? a / b : 1;
  };
})(window.F);
