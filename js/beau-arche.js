/* Fuski · le beau style de l'Arche.
   B.arche(S, mode)      le vaisseau en SVG, même place et mêmes repères que F.archeArt (proue à droite, ~230 × 90 autour de 0,0).
                         Chaque section a dix cellules : une par module livré, chacune à son allure (plaques, cœur, serres, or, caissons, cuves).
   B.amarrage            l'Arche vue de face pendant l'amarrage. Même géométrie utile que le jeu : port de 1,6 m, face de 9 m.
   Les textures sont peintes une seule fois, puis seulement agrandies ou tournées : rien de lourd à chaque image. */
(function (F) {
  const B = F.B, TAU = Math.PI * 2, n1 = v => +v.toFixed(1);

  /* ================= le vaisseau en SVG ================= */
  const degrade = (id, L, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${L.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a == null ? '' : ` stop-opacity="${a}"`}/>`).join('')}</linearGradient>`;
  const DEFS = (p, g) => '<defs>' + [
    degrade(p + 'coq', g ? [[0, '#3a4856'], [0.3, '#202a34'], [1, '#0a0e13']] : [[0, '#6f7c8d'], [0.14, '#f4f8fa'], [0.4, '#b3bfca'], [0.72, '#5b6679'], [1, '#1b212e']]),
    degrade(p + 'som', g ? [[0, '#1f2932'], [1, '#080b0f']] : [[0, '#3d465a'], [0.2, '#69748a'], [0.5, '#363e50'], [1, '#0e1119']]),
    degrade(p + 'or', g ? [[0, '#2c3034'], [1, '#101316']] : [[0, '#8a5a1c'], [0.2, '#ffe9a8'], [0.5, '#e0a53c'], [1, '#54330f']]),
    degrade(p + 'ver', g ? [[0, '#1b252e'], [1, '#0c1116']] : [[0, '#eafaff'], [0.35, '#7fcdf2'], [1, '#17405f']]),
    degrade(p + 'cel', g ? [[0, '#141c26'], [1, '#0a0e14']] : [[0, '#5f8fe0'], [0.5, '#24468f'], [1, '#0f1f4c']], 1, 1),
    degrade(p + 'celo', [[0, '#fff0b0'], [0.45, '#e8b93f'], [1, '#7d5212']], 1, 1),
    degrade(p + 'omb', [[0, '#05070d', 0.5], [0.16, '#ffffff', 0.42], [0.36, '#ffffff', 0], [0.62, '#05070d', 0.18], [1, '#05070d', 0.78]]),
    degrade(p + 'ann', g ? [[0, '#34424e'], [1, '#0d1217']] : [[0, '#f2f6f8'], [0.3, '#a4b0bd'], [0.75, '#4c566a'], [1, '#1c2230']])
  ].join('') + '</defs>';
  // une cellule de section (5 × 5,1) : dix par section
  const CEL = {
    coque: (x, y) => `<rect x="${x}" y="${y}" width="5" height="5.1" rx=".5" fill="#c9d4de"/><path d="M${n1(x + 0.7)} ${n1(y + 2.5)}h3.6" stroke="#6a7688" stroke-width=".5"/>`,
    reacteur: (x, y) => `<rect x="${x}" y="${y}" width="5" height="5.1" rx=".5" fill="#3b3560"/><rect x="${n1(x + 0.8)}" y="${n1(y + 1.6)}" width="3.4" height="1.9" rx=".9" fill="#e6deff"/>`,
    serre: (x, y, j) => `<rect x="${x}" y="${y}" width="5" height="5.1" rx="1" fill="${j % 3 ? '#2fae78' : '#57d08f'}"/><path d="M${n1(x + 1)} ${n1(y + 4.6)}q.4 -2.6 1.5 -3.2q1.4 .8 1.6 3.2z" fill="#c9ffb0" opacity=".75"/>`,
    bouclier: (x, y) => `<rect x="${x}" y="${y}" width="5" height="5.1" rx=".4" fill="#e6b93a"/><path d="M${x} ${n1(y + 5.1)}l5 -5.1M${x} ${y}l5 5.1" stroke="#fff3bd" stroke-width=".35"/>`,
    cryo: (x, y, j) => `<rect x="${x}" y="${n1(y + 0.3)}" width="5" height="4.4" rx="2.1" fill="#8fdcff"/><rect x="${n1(x + 1)}" y="${n1(y + 1.5)}" width="3" height="1.4" rx=".7" fill="#ffffff"${j % 4 === 1 ? ' class="blink"' : ''}/>`,
    cuves: (x, y) => `<circle cx="${n1(x + 2.5)}" cy="${n1(y + 2.5)}" r="2.5" fill="#f0a63a"/><circle cx="${n1(x + 1.8)}" cy="${n1(y + 1.7)}" r=".8" fill="#fff2c8"/>`
  };
  B.arche = (S, mode) => {
    const g = mode === 'ghost', A = F.ARCHE, p = g ? 'bag-' : 'ba-', got = id => Math.min(1, ((S.arche && S.arche.got[id]) || 0) / 10), U = n => `url(#${p}${n})`;
    const fuel = g ? 0 : Math.min(1, ((S.arche && S.arche.fuel) || 0) / A.fuel), lg = g ? '#2b3843' : '#0d1119';
    const lum = (x, y, r, c, o = 1, cl = '') => g ? '' : `<circle cx="${x}" cy="${y}" r="${r}" fill="${B.g('h', c)}" opacity="${o}"${cl ? ` class="${cl}"` : ''}/>`;
    let h = DEFS(p, g) + (g ? '<g opacity=".85">' : `<ellipse class="arc-halo" cx="0" cy="0" rx="135" ry="50" fill="${B.g('h', '#f2b134')}" opacity=".2"/>`);
    /* flammes des moteurs, selon les cuves */
    if (fuel > 0) for (const y of [-11, 0, 11]) h += `<ellipse class="arc-flame" cx="${n1(-118 - 10 * fuel)}" cy="${y}" rx="${n1(8 + 15 * fuel)}" ry="${n1(3 + 2.6 * fuel)}" fill="${B.g('h', '#7fc4ff')}" opacity="${n1(0.4 + 0.6 * fuel)}"/><ellipse class="arc-flame" cx="${n1(-115 - 3 * fuel)}" cy="${y}" rx="${n1(4 + 5 * fuel)}" ry="2.2" fill="${B.g('h', '#f2fbff')}"/>`;
    /* grandes ailes solaires : bleues, puis dorées à mesure que le bouclier de Brasier arrive */
    const wk = g ? 0 : got('bouclier');
    for (const s of [-1, 1]) {
      h += `<rect x="-78.6" y="${s > 0 ? 6 : -46}" width="2.2" height="40" fill="${U('som')}"/>`;
      [-92, -75.4].forEach((x, c) => { for (let j = 0; j < 5; j++) { const y = n1(s > 0 ? 17 + j * 5.9 : -22.6 - j * 5.9), on = wk * 10 > c * 5 + j;
        h += `<rect x="${x}" y="${y}" width="12.4" height="5.3" fill="${U(on ? 'celo' : 'cel')}" stroke="${g ? '#22303a' : on ? '#fff0b8' : '#9db8e8'}" stroke-width=".35"/><path d="M${n1(x + 4.1)} ${y}v5.3M${n1(x + 8.2)} ${y}v5.3M${x} ${n1(y + 2.6)}h12.4" stroke="${g ? '#1a242c' : on ? '#9a6a1a' : '#0b1738'}" stroke-width=".3"/>`; } });
    }
    /* moteurs : trois tuyères, bloc, deux sphères d'hydrogène */
    for (const y of [-11, 0, 11]) h += `<path d="M-99 ${y - 2.6}C-105 ${y - 3.4} -110 ${y - 5} -115 ${y - 5.4}V${y + 5.4}C-110 ${y + 5} -105 ${y + 3.4} -99 ${y + 2.6}z" fill="${U('som')}" stroke="${lg}" stroke-width=".5"/><ellipse cx="-115" cy="${y}" rx="1.3" ry="5.3" fill="${fuel > 0 ? '#bfe6ff' : g ? '#0a0e12' : '#12151e'}" stroke="${g ? '#2b3843' : '#8d9aae'}" stroke-width=".5"/><path d="M-105 ${y - 3.6}V${y + 3.6}M-110 ${y - 4.7}V${y + 4.7}" stroke="${g ? '#2b3843' : '#7a869b'}" stroke-width=".4"/>`;
    h += `<path d="M-100 -15L-96 -18H-84V18H-96L-100 15z" fill="${U('coq')}" stroke="${lg}" stroke-width=".5"/><path d="M-95 -18V18M-90 -18V18" stroke="#05070d" stroke-opacity=".45" stroke-width=".5"/><rect x="-88.6" y="-18" width="1.6" height="36" fill="${U('or')}"/>`;
    for (const y of [-9.5, 9.5]) h += `<circle cx="-69" cy="${y}" r="6.2" fill="${U('som')}" stroke="${lg}" stroke-width=".4"/><circle cx="-69" cy="${y}" r="6.2" fill="${g ? 'none' : B.g('o', '#f0a63a')}" opacity="${n1(0.2 + 0.8 * fuel)}"/><path d="M-69 ${y - 6.2}V${y + 6.2}" stroke="${g ? '#22303a' : '#4a3314'}" stroke-width=".5"/>`;
    /* anneau de gravité : moitié arrière, rayons */
    const arc = (s, w, c, x = '') => `<path d="M-44 -35A10 35 0 0 ${s} -44 35" fill="none" stroke="${c}" stroke-width="${w}" ${x}/>`;
    h += arc(1, 7.4, lg) + arc(1, 6.4, g ? '#151d25' : '#39425a') + arc(1, 1.1, g ? '#202c36' : '#ffd98a', 'stroke-dasharray="1.6 3.4" opacity=".6"');
    h += `<path d="M-44 -33V33M-36.6 -22L-51.4 22M-36.6 22L-51.4 -22" stroke="${g ? '#22303a' : '#6d7a90'}" stroke-width="1.3"/>`;
    /* échine : treillis, conduites */
    h += `<rect x="-85" y="-5" width="72" height="10" fill="${lg}" opacity=".75"/><rect x="-85" y="-5.4" width="176" height="2" fill="${U('coq')}"/><rect x="-85" y="3.4" width="176" height="2" fill="${U('coq')}"/><path d="${Array.from({ length: 9 }, (_, i) => `M${-84 + i * 8} -3.4l4 6.8l4 -6.8`).join('')}" fill="none" stroke="${g ? '#33424e' : '#93a1b5'}" stroke-width=".8"/><path d="M-85 0H-14" stroke="${g ? '#22303a' : '#e0a53c'}" stroke-width=".9"/>`;
    h += `<circle cx="-44" cy="0" r="6.6" fill="${g ? '#1a232c' : B.g('o', '#8592a6')}" stroke="${lg}" stroke-width=".5"/><circle cx="-44" cy="0" r="2.2" fill="${g ? '#0c1116' : '#ffd98a'}"/>`;
    /* moitié avant de l'anneau, hublots qui défilent */
    h += arc(0, 8, lg, 'stroke-linecap="round"') + arc(0, 7, U('ann'), 'stroke-linecap="round"') + `<path ${g ? '' : 'class="arc-ring"'} d="M-44.4 -35A10 35 0 0 0 -44.4 35" fill="none" stroke="${g ? '#0c1116' : '#ffe6a6'}" stroke-width="1.7" stroke-dasharray="2.2 2.2 2.2 4.4"/>`;
    /* six sections */
    A.sec.forEach((sc, i) => {
      const x = -13 + i * 16, k = g ? 0 : got(sc.id), nb = Math.round(k * 10), t = B.tons(sc.c);
      h += `<rect x="${x}" y="-16.4" width="13.4" height="32.8" rx="1.6" fill="${U('som')}" stroke="${lg}" stroke-width=".5"/>`;
      if (nb < 10) h += `<path d="M${x + 1.4} -14L${x + 12} 14M${x + 12} -14L${x + 1.4} 14" stroke="${g ? '#2b3843' : '#59657c'}" stroke-width=".5"/>`;
      for (let j = 0; j < nb; j++) h += CEL[sc.id](n1(x + 1.4 + (j % 2) * 5.6), n1(-14.4 + Math.floor(j / 2) * 5.8), j);
      h += `<rect x="${x}" y="-16.4" width="13.4" height="32.8" rx="1.6" fill="${U('omb')}"/>`;
      if (nb >= 10) h += `<rect x="${x}" y="-17.4" width="13.4" height="1.2" rx=".6" fill="${sc.c}"/><rect x="${x}" y="16.2" width="13.4" height="1.2" rx=".6" fill="${t.s}"/>` + lum(n1(x + 6.7), -17, 9, sc.c, 0.55);
      h += `<rect x="${n1(x + 13.2)}" y="-17.6" width="3" height="35.2" rx=".8" fill="${U('coq')}" stroke="${lg}" stroke-width=".4"/><path d="M${n1(x + 14.7)} -17V17" stroke="#05070d" stroke-opacity=".5" stroke-width=".4" stroke-dasharray="1 2"/>`;
    });
    h += `<rect x="-16.2" y="-17.6" width="3.2" height="35.2" rx=".8" fill="${U('coq')}" stroke="${lg}" stroke-width=".4"/>`;
    /* sur le dos : parabole, radiateurs ; dessous : petite tourelle */
    h += `<path d="M18 -17.6V-22M15 -22.4q3.4 4.6 8.4 1.6l-7 -5.6q-2.2 1.8 -1.4 4z" fill="${U('coq')}" stroke="${g ? '#33424e' : '#c5d0da'}" stroke-width=".6"/><path d="M20.4 -23.4l3 -3" stroke="${g ? '#33424e' : '#dfe7ee'}" stroke-width=".6"/>`;
    h += `<path d="M49 -17.6l-3 -7h15l-3 7z" fill="${U('som')}" stroke="${g ? '#2b3843' : '#8592a6'}" stroke-width=".4"/><path d="M50 -24.4l2 6.4M53.5 -24.4v6.4M57 -24.4l-2 6.4" stroke="${g ? '#2b3843' : '#ff9a5c'}" stroke-width=".6"/>`;
    h += `<path d="M34 17.6v4h10v-4z" fill="${U('som')}" stroke="${g ? '#2b3843' : '#8592a6'}" stroke-width=".4"/>` + (g ? '' : '<circle class="blink" cx="39" cy="21.8" r="1" fill="#ff5d5d"/>');
    /* proue : coque profilée, liseré d'or, grande verrière */
    h += `<path d="M83 -16.6C98 -16.6 112 -9 119 0C112 9 98 16.6 83 16.6z" fill="${U('coq')}" stroke="${lg}" stroke-width=".6"/><path d="M87.4 -16.4V16.4" stroke="${g ? '#22303a' : '#e0a53c'}" stroke-width="1.5"/><path d="M92 13.6Q106 10 114.6 3" fill="none" stroke="#05070d" stroke-opacity=".4" stroke-width=".5"/><path d="M91 -11.4C101 -11.4 109 -6.4 113.6 0C109 5 101 8 91 8Q94 -2 91 -11.4z" fill="${U('ver')}" stroke="${lg}" stroke-width=".7"/><path d="M97.6 -10.6Q99.6 -2 97.6 7.4M104.6 -7.6Q106.4 -1 104.6 5.2" stroke="${g ? '#33424e' : '#12304a'}" stroke-width=".7" fill="none"/>` + (g ? '' : '<path d="M93.6 -9.6C100 -9.4 105 -7 108.6 -3.8Q100 -7.4 94.4 -6.6z" fill="#fff" opacity=".75"/>');
    h += `<path d="M98 -14.4L103 -27" stroke="${g ? '#33424e' : '#c5d0da'}" stroke-width=".9"/><circle class="blink" cx="103" cy="-27.6" r="1.6" fill="${g ? '#5d6f68' : '#ff5d5d'}"/>` + lum(103, -27.6, 7, '#ff5d5d', 0.7, 'blink') + lum(117, 0, 8, '#bfe9ff', 0.5);
    if (!g) h += `<text x="34" y="33" text-anchor="middle" font-family="Chakra Petch, sans-serif" font-weight="700" font-size="7" letter-spacing="2.4" fill="#ffd27a" pointer-events="none">AUBE · ARCHE</text>`;
    return h + (g ? '</g>' : '');
  };
  const avant = F.archeArt; F.archeArt = (S, mode) => F.beau ? B.arche(S, mode) : avant(S, mode);

  /* ================= l'Arche vue de face (amarrage) ================= */
  let T = null;
  // une texture et ses trois réductions : nette de près, sans scintiller de loin
  const mips = (n, r, f) => { const L = [B.toile(n, n, f)]; for (let i = 0; i < 3; i++) { const s = L[i]; L.push(B.toile(s.width >> 1, s.width >> 1, g => { g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, s.width >> 1, s.width >> 1); })); } L.f = n / (2 * r); return L; };
  const disque = (g, r) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); };
  const anneau = (g, r0, r1) => { g.beginPath(); g.arc(0, 0, r1, 0, TAU); g.arc(0, 0, r0, TAU, 0, true); g.closePath(); };
  const metal = (g, r, c1, c2, c3) => { // métal éclairé d'en haut à gauche + grain de tôle
    const d = g.createLinearGradient(-r * 0.7, -r * 0.7, r * 0.7, r * 0.7); d.addColorStop(0, c1); d.addColorStop(0.5, c2); d.addColorStop(1, c3); g.fillStyle = d; g.fill();
    const t = B.art('tole'); if (t) { g.save(); g.clip(); g.globalAlpha = 0.5; g.globalCompositeOperation = 'overlay'; const k = r * 0.5; for (let x = -r; x < r; x += k) for (let y = -r; y < r; y += k) g.drawImage(t, x, y, k + 0.5, k + 0.5); g.restore(); }
  };
  const tour = (g, txt, r, pas, bas) => { [...txt].forEach((ch, i) => { const a = (i - (txt.length - 1) / 2) * pas * (bas ? -1 : 1); g.save(); g.rotate(a); g.translate(0, bas ? r : -r); g.fillText(ch, 0, 0); g.restore(); }); };
  function peindre() {
    const N = 1024, R = 500; T = {};
    /* la face d'amarrage (9 m = R) */
    T.face = mips(N, R, g => { g.translate(N / 2, N / 2);
      disque(g, R); metal(g, R, '#cfd6de', '#7c8798', '#2f3647');
      for (let i = 0; i < 12; i++) { g.save(); g.rotate(i / 12 * TAU); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 0.9, 0, TAU / 12); g.closePath(); g.fillStyle = i % 2 ? 'rgba(10,14,26,.16)' : 'rgba(255,255,255,.07)'; g.fill(); g.fillStyle = 'rgba(8,11,20,.75)'; g.fillRect(R * 0.34, -2.5, R * 0.56, 5); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(R * 0.34, 3, R * 0.56, 1.6); g.restore(); }
      for (const [r, w] of [[0.62, 7], [0.36, 9], [0.9, 6]]) { g.lineWidth = w; g.strokeStyle = 'rgba(8,11,20,.75)'; disque(g, R * r); g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.4)'; disque(g, R * r + w * 0.7); g.stroke(); }
      for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, x = Math.cos(a) * R * 0.655, y = Math.sin(a) * R * 0.655; g.fillStyle = '#1a2030'; g.beginPath(); g.arc(x + 1.5, y + 1.5, 6, 0, TAU); g.fill(); g.fillStyle = '#d8dfe8'; g.beginPath(); g.arc(x, y, 4.6, 0, TAU); g.fill(); }
      // trappes d'entretien et grilles
      for (let i = 0; i < 6; i++) { g.save(); g.rotate((i + 0.25) / 6 * TAU); g.fillStyle = '#2a3142'; g.beginPath(); g.roundRect(R * 0.42, -26, R * 0.13, 52, 8); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#0b0e16'; for (let j = 0; j < 4; j++) g.fillRect(R * 0.435, -18 + j * 10, R * 0.1, 5); g.restore(); }
      // quatre rangées de flèches vers le port
      for (let i = 0; i < 4; i++) { g.save(); g.rotate(i / 4 * TAU + TAU / 8); for (let j = 0; j < 3; j++) { const x = R * (0.585 - j * 0.07); g.fillStyle = `rgba(255,181,71,${0.95 - j * 0.2})`; g.beginPath(); g.moveTo(x - 20, 0); g.lineTo(x, -17); g.lineTo(x + 8, -17); g.lineTo(x - 12, 0); g.lineTo(x + 8, 17); g.lineTo(x, 17); g.fill(); } g.restore(); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 50px "Chakra Petch", sans-serif'; g.fillStyle = '#141a28'; tour(g, 'AUBE · ARCHE', R * 0.76, 0.092); g.font = '700 34px "Chakra Petch", sans-serif'; tour(g, 'PORT 1 · AMARRAGE', R * 0.76, 0.066, true);
      // couronne jaune et noire
      g.save(); anneau(g, R * 0.925, R); g.clip(); g.fillStyle = '#16181f'; g.fillRect(-R, -R, N, N); for (let i = 0; i < 40; i++) { g.save(); g.rotate(i / 40 * TAU); g.fillStyle = '#ffc933'; g.beginPath(); g.moveTo(R * 0.91, 0); g.lineTo(R * 1.01, 34); g.lineTo(R * 1.01, 74); g.lineTo(R * 0.91, 36); g.fill(); g.restore(); } g.restore();
      // relief général : lumière à gauche, ombre à droite, biseau
      const l = g.createRadialGradient(-R * 0.45, -R * 0.5, R * 0.1, 0, 0, R); l.addColorStop(0, 'rgba(255,250,235,.4)'); l.addColorStop(0.5, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(6,8,18,.5)'); disque(g, R); g.fillStyle = l; g.fill();
      const b = g.createLinearGradient(-R, -R, R, R); b.addColorStop(0.2, 'rgba(255,255,255,.9)'); b.addColorStop(0.55, 'rgba(255,255,255,0)'); b.addColorStop(0.8, 'rgba(0,0,0,.8)'); g.strokeStyle = b; g.lineWidth = 8; disque(g, R - 4); g.stroke();
    });
    /* le port (2,3 m = 250 px) : collerette, tunnel éclairé */
    T.port = mips(512, 250, g => { const r = 250; g.translate(256, 256); disque(g, r); metal(g, r, '#e9eef2', '#8793a5', '#2a3040'); g.lineWidth = 5; g.strokeStyle = 'rgba(8,11,20,.8)'; disque(g, r - 4); g.stroke();
      for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * TAU, x = Math.cos(a) * r * 0.86, y = Math.sin(a) * r * 0.86; g.fillStyle = '#161b28'; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); g.fillStyle = '#c4cdd8'; g.beginPath(); g.arc(x - 1, y - 1, 6, 0, TAU); g.fill(); }
      const q = r * 1.6 / 2.3; for (let j = 0; j < 6; j++) { const u = q * (1 - j * 0.13), v = 30 - j * 4; disque(g, u); g.fillStyle = `rgb(${v},${v + 5},${v + 18})`; g.fill(); g.lineWidth = 2; g.strokeStyle = `rgba(150,200,235,${0.5 - j * 0.07})`; g.stroke(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + j * 0.2; g.fillStyle = `rgba(190,235,255,${0.85 - j * 0.12})`; g.beginPath(); g.arc(Math.cos(a) * u * 0.94, Math.sin(a) * u * 0.94, 4 - j * 0.4, 0, TAU); g.fill(); } }
    });
    /* les six sections, de plus en plus larges vers l'arrière */
    T.sec = F.ARCHE.sec.map((sc, i) => mips(768, 378, g => { const r = 378, t = B.tons(sc.c); g.translate(384, 384);
      disque(g, r); metal(g, r, '#8f9bae', '#4a5468', '#171c28');
      g.lineWidth = 12; g.strokeStyle = t.s; disque(g, r * 0.98); g.stroke(); g.lineWidth = 5; g.strokeStyle = sc.c; disque(g, r * 0.985); g.stroke();
      const nb = [24, 18, 14, 20, 22, 18][i];
      for (let j = 0; j < nb; j++) { g.save(); g.rotate(j / nb * TAU); g.translate(r * 0.885, 0);
        if (sc.id === 'cuves') { const d = g.createRadialGradient(-10, -10, 3, 0, 0, 32); d.addColorStop(0, '#fff2c8'); d.addColorStop(0.4, '#f0a63a'); d.addColorStop(1, '#5c340c'); g.fillStyle = d; g.beginPath(); g.arc(0, 0, 32, 0, TAU); g.fill(); }
        else if (sc.id === 'serre') { const d = g.createLinearGradient(-28, 0, 28, 0); d.addColorStop(0, '#1f7a55'); d.addColorStop(1, '#8df0b8'); g.fillStyle = d; g.beginPath(); g.roundRect(-28, -58, 56, 116, 14); g.fill(); g.strokeStyle = '#dfffe9'; g.lineWidth = 2; g.stroke(); g.fillStyle = 'rgba(214,255,170,.55)'; for (const y of [-34, 0, 34]) { g.beginPath(); g.ellipse(2, y, 12, 9, 0.5, 0, TAU); g.fill(); } }
        else if (sc.id === 'bouclier') { g.fillStyle = j % 2 ? '#e6b93a' : '#b9861f'; g.beginPath(); g.roundRect(-32, -50, 64, 100, 5); g.fill(); g.strokeStyle = 'rgba(255,246,200,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-30, -48); g.lineTo(30, 48); g.moveTo(30, -48); g.lineTo(-30, 48); g.stroke(); }
        else { const [a, b] = { coque: ['#cfd8e2', '#fff3c4'], reacteur: ['#3b3560', '#d9ccff'], cryo: ['#1f4a66', '#bff0ff'] }[sc.id]; g.fillStyle = a; g.beginPath(); g.roundRect(-30, -38, 60, 76, sc.id === 'cryo' ? 28 : 6); g.fill(); g.fillStyle = b; g.shadowColor = sc.c; g.shadowBlur = 14; g.beginPath(); g.roundRect(-13, -20, 26, 40, 10); g.fill(); }
        g.restore(); }
      const l = g.createLinearGradient(-r, -r, r, r); l.addColorStop(0.1, 'rgba(255,248,230,.3)'); l.addColorStop(0.5, 'rgba(0,0,0,.12)'); l.addColorStop(0.95, 'rgba(3,5,12,.82)'); disque(g, r); g.fillStyle = l; g.fill();
    }));
    /* l'anneau de gravité (31 m = R) avec ses rayons */
    T.anneau = mips(N, R, g => { g.translate(N / 2, N / 2); const m = R / 31;
      for (let i = 0; i < 6; i++) { g.save(); g.rotate(i / 6 * TAU); g.fillStyle = '#2b3245'; g.fillRect(9 * m, -1.1 * m, 19 * m, 2.2 * m); g.fillStyle = '#77839a'; g.fillRect(9 * m, -1.1 * m, 19 * m, 0.4 * m); g.strokeStyle = '#8f9bb0'; g.lineWidth = 2.5; g.beginPath(); for (let x = 9; x < 27; x += 2) { g.moveTo(x * m, -m); g.lineTo((x + 1) * m, m); g.lineTo((x + 2) * m, -m); } g.stroke(); g.restore(); }
      anneau(g, 26 * m, 31 * m); const d = g.createRadialGradient(0, 0, 26 * m, 0, 0, 31 * m); d.addColorStop(0, '#1d2331'); d.addColorStop(0.35, '#8e9ab0'); d.addColorStop(0.6, '#c9d2de'); d.addColorStop(1, '#2a3143'); g.fillStyle = d; g.fill();
      for (let i = 0; i < 48; i++) { g.save(); g.rotate(i / 48 * TAU); g.fillStyle = 'rgba(8,11,20,.6)'; g.fillRect(26 * m, -1.2, 5 * m, 2.4); g.fillStyle = i % 5 === 2 ? '#39435a' : '#ffe9ae'; g.beginPath(); g.roundRect(27.6 * m, 9, 1.5 * m, 32, 5); g.fill(); g.restore(); }
      g.strokeStyle = '#e0a53c'; g.lineWidth = 3; disque(g, 30.4 * m); g.stroke();
    });
    /* un verrou : bras d'acier, mâchoire, voyant vert ou ambre ; le port est à gauche */
    const verrou = (a, b, e) => B.toile(300, 180, g => { const d = g.createLinearGradient(0, 10, 0, 170); d.addColorStop(0, '#e8edf2'); d.addColorStop(0.3, '#8d98a9'); d.addColorStop(1, '#262c3a'); g.fillStyle = '#0b0e16'; g.beginPath(); g.moveTo(0, 42); g.lineTo(60, 8); g.lineTo(290, 8); g.lineTo(296, 172); g.lineTo(60, 172); g.lineTo(0, 138); g.fill(); g.fillStyle = d; g.beginPath(); g.moveTo(8, 48); g.lineTo(64, 16); g.lineTo(282, 16); g.lineTo(288, 164); g.lineTo(64, 164); g.lineTo(8, 132); g.fill();
      g.fillStyle = 'rgba(8,11,20,.55)'; for (let i = 0; i < 4; i++) g.fillRect(12 + i * 13, 50 - i * 7, 5, 80 + i * 14); g.fillStyle = '#0b0e16'; g.beginPath(); g.roundRect(74, 54, 160, 72, 16); g.fill(); const u = g.createLinearGradient(0, 60, 0, 120); u.addColorStop(0, e); u.addColorStop(0.4, a); u.addColorStop(1, b); g.fillStyle = u; g.beginPath(); g.roundRect(82, 62, 144, 56, 11); g.fill();
      for (const [x, y] of [[84, 34], [262, 34], [84, 146], [262, 146]]) { g.fillStyle = '#1a2030'; g.beginPath(); g.arc(x, y, 10, 0, TAU); g.fill(); g.fillStyle = '#dfe6ee'; g.beginPath(); g.arc(x - 1.5, y - 1.5, 6.5, 0, TAU); g.fill(); } });
    T.verV = verrou('#46e0a0', '#12805a', '#dcffee'); T.verA = verrou('#ffb547', '#a8620f', '#fff0c8');
    /* un panneau solaire de 10 × 5 m, répété pour les ailes et pour les bras */
    T.pan = B.toile(320, 160, g => { const d = g.createLinearGradient(0, 0, 320, 160); d.addColorStop(0, '#6d9bea'); d.addColorStop(0.45, '#26489a'); d.addColorStop(1, '#101f52'); g.fillStyle = d; g.fillRect(0, 0, 320, 160);
      g.strokeStyle = 'rgba(6,12,36,.8)'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= 320; x += 40) { g.moveTo(x, 0); g.lineTo(x, 160); } for (const y of [36, 124]) { g.moveTo(0, y); g.lineTo(320, y); } g.stroke(); g.strokeStyle = 'rgba(190,215,255,.4)'; g.lineWidth = 1; g.beginPath(); for (let x = 20; x < 320; x += 40) { g.moveTo(x, 0); g.lineTo(x, 160); } g.stroke(); g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(120, 0); g.lineTo(200, 0); g.lineTo(120, 160); g.lineTo(40, 160); g.fill();
      const p = g.createLinearGradient(0, 66, 0, 94); p.addColorStop(0, '#6b5320'); p.addColorStop(0.35, '#ffe7a0'); p.addColorStop(1, '#5a3d12'); g.fillStyle = p; g.fillRect(0, 68, 320, 24); g.fillStyle = '#d4a84a'; g.fillRect(0, 0, 320, 6); g.fillStyle = '#7a5a1e'; g.fillRect(0, 154, 320, 6); });
  }
  const image = (c, L, d) => { let i = 0; while (i < L.length - 1 && L[i + 1].width >= d) i++; const e = d * L.f; c.drawImage(L[i], -e / 2, -e / 2, e, e); }; // d : diamètre à l'écran
  B.amarrage = {
    pret: () => { if (!T && B.art('tole')) peindre(); return !!T; },
    /* le vaisseau, la face et le port. o = { P, Ps, zp, cr, t, pr, ok, D } (projections du jeu) */
    vaisseau(c, o) {
      const { P, Ps, zp, cr, t, D } = o, pl = c.plat; c.plat = true;
      const en = (z, a, f) => { const [x, y] = P(0, 0, z); c.save(); c.translate(x, y); c.rotate(cr + a); f(Ps(z)); c.restore(); };
      // lueur des moteurs tout au fond, ailes solaires
      { const z = zp + 40, [x, y] = P(0, 0, z); B.halo(c, x, y, 60 * Ps(z), '#5aa8ff', 0.35); }
      en(zp + 30, 0, k => { for (const s of [-1, 1]) { c.fillStyle = '#55617a'; c.fillRect(s > 0 ? 20 * k : -74 * k, -0.7 * k, 54 * k, 1.4 * k); for (let i = 0; i < 4; i++) for (const y of [-8.4, 1.4]) c.drawImage(T.pan, (s > 0 ? 34 + i * 10 : -74 + i * 10) * k, y * k, 9.6 * k, 7 * k); } });
      en(zp + 22, -t * 0.05, k => image(c, T.anneau, 62 * k));
      { const z = zp + 22, k = Ps(z), [x, y] = P(0, 0, z), l = c.createLinearGradient(x - 30 * k, y - 30 * k, x + 30 * k, y + 30 * k); l.addColorStop(0.15, 'rgba(255,246,222,.4)'); l.addColorStop(0.5, 'rgba(0,0,0,0)'); l.addColorStop(0.9, 'rgba(2,4,12,.72)'); c.strokeStyle = l; c.lineWidth = 5 * k; c.beginPath(); c.arc(x, y, 28.5 * k, 0, TAU); c.stroke(); }
      for (let i = 5; i >= 0; i--) { const z = zp + 3 + i * 3.4, r = 11.4 + i * 2.3;
        for (const [dz, v] of [[3, 10], [1.5, 18]]) { const [x, y] = P(0, 0, z + dz); c.fillStyle = `rgb(${v},${v + 4},${v + 14})`; c.beginPath(); c.arc(x, y, r * 0.99 * Ps(z + dz), 0, TAU); c.fill(); } // flanc sombre : on sent l'épaisseur
        en(z, i * 0.21, k => image(c, T.sec[i], r * 2 * k));
        const k = Ps(z), a = ((Math.floor(t * 1.4) + i * 5) % 12) / 12 * TAU, [x, y] = P(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, z); B.halo(c, x, y, 3.2 * k, F.ARCHE.sec[i].c, 0.8); }
      // feux de position, rouge et vert
      const bl = Math.floor(t * 1.5) % 2; for (const [s, col] of [[-1, '#ff5d5d'], [1, '#46e0a0']]) { const [x, y] = P(s * 10.6, 0, zp + 1), k = Ps(zp + 1); c.fillStyle = '#1a2030'; c.beginPath(); c.arc(x, y, 0.6 * k, 0, TAU); c.fill(); c.fillStyle = col; c.globalAlpha = bl ? 1 : 0.35; c.beginPath(); c.arc(x, y, Math.max(1.6 * D, 0.4 * k), 0, TAU); c.fill(); c.globalAlpha = 1; if (bl) B.halo(c, x, y, Math.max(12 * D, 3.4 * k), col, 0.9); }
      // la face, le chenillard de guidage
      en(zp, 0, k => image(c, T.face, 18 * k));
      const K = Ps(zp); for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU, on = (((Math.floor(t * 6) - i) % 12) + 12) % 12, [x, y] = P(Math.cos(a) * 7.55, Math.sin(a) * 7.55, zp); c.fillStyle = '#10141f'; c.beginPath(); c.arc(x, y, 0.24 * K, 0, TAU); c.fill(); c.fillStyle = on < 3 ? '#d9f6ff' : '#4a7f99'; c.beginPath(); c.arc(x, y, Math.max(1.1 * D, 0.15 * K), 0, TAU); c.fill(); if (on < 3) B.halo(c, x, y, Math.max(6 * D, 1.1 * K), '#7fd8ff', 0.9 - on * 0.28); }
      // le port et ses quatre verrous : la couleur dit s'ils sont alignés (vert) ou non (ambre)
      const col = o.ok ? '#46e0a0' : '#ffb547';
      en(zp, -o.pr * Math.PI / 180, k => { image(c, T.port, 4.6 * k);
        for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); const l = Math.max(2.4 * D, 0.36 * k); c.translate(-0.55 * k * Math.min(1, (o.dock || 0) / 0.4), 0); /* au contact, les verrous rentrent dans le port */ c.drawImage(o.ok ? T.verV : T.verA, 0.95 * k, -l * 1.25, 1.5 * k, l * 2.5); c.restore(); } });
      { const [x, y] = P(0, 0, zp), r = 1.6 * K; B.halo(c, x, y, r * 2.6, col, 0.3); if (o.dock != null) { c.plat = pl; return; } c.strokeStyle = 'rgba(120,255,200,.95)'; c.lineWidth = Math.max(1, 0.08 * K); c.beginPath(); c.moveTo(x - r * 0.5, y); c.lineTo(x + r * 0.5, y); c.moveTo(x, y - r * 0.5); c.lineTo(x, y + r * 0.5); c.stroke(); }
      c.plat = pl;
    },
    /* un bras de panneaux (120 × 5 m) à la distance z ; th : son angle ; pres : on va le toucher */
    bras(c, o, z, th, pres, fondu) {
      const { P, Ps, cr, D } = o, pl = c.plat, [x, y] = P(0, 0, z), k = Ps(z); c.plat = true; c.save(); c.translate(x, y); c.rotate(cr - th); c.globalAlpha = fondu;
      for (let i = -6; i < 6; i++) c.drawImage(T.pan, i * 10 * k, -2.5 * k, 10 * k + 0.6, 5 * k);
      if (pres) { c.fillStyle = 'rgba(255,61,61,.24)'; c.fillRect(-60 * k, -2.5 * k, 120 * k, 5 * k); }
      c.strokeStyle = pres ? '#ff5d5d' : '#f0c96a'; c.lineWidth = Math.min(7 * D, Math.max(1.2 * D, (pres ? 0.34 : 0.2) * k)); c.strokeRect(-60 * k, -2.5 * k, 120 * k, 5 * k);
      c.restore(); c.globalAlpha = 1; c.plat = pl;
    },
    /* le cadre du hublot de la capsule, peint une fois par taille d'écran */
    hublot(c, w, h, D) {
      const pl = c.plat; c.plat = true; if (!T.hub || T.hub.width !== Math.floor(w) || T.hub.height !== Math.floor(h)) T.hub = B.toile(w, h, g => { const e = 11 * D, r = 64 * D;
        const v = g.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, w * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,2,8,.6)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
        g.beginPath(); g.rect(0, 0, w, h); g.roundRect(e, e, w - e * 2, h - e * 2, r); const m = g.createLinearGradient(0, 0, w * 0.4, h); m.addColorStop(0, '#59697a'); m.addColorStop(0.4, '#2a3442'); m.addColorStop(1, '#10151d'); g.fillStyle = m; g.fill('evenodd');
        g.lineWidth = 5 * D; g.strokeStyle = '#05070b'; g.beginPath(); g.roundRect(e, e, w - e * 2, h - e * 2, r); g.stroke(); g.lineWidth = 1.2 * D; g.strokeStyle = 'rgba(190,220,240,.5)'; g.beginPath(); g.roundRect(e - 3 * D, e - 3 * D, w - e * 2 + 6 * D, h - e * 2 + 6 * D, r); g.stroke();
        const s = g.createLinearGradient(0, 0, w * 0.5, h * 0.6); s.addColorStop(0, 'rgba(200,230,255,.1)'); s.addColorStop(0.5, 'rgba(200,230,255,0)'); g.fillStyle = s; g.beginPath(); g.moveTo(e, e + r); g.lineTo(e, h * 0.7); g.lineTo(w * 0.36, e); g.lineTo(e + r, e); g.fill();
        for (const [x, y] of [[0.018, 0.03], [0.982, 0.03], [0.018, 0.97], [0.982, 0.97]]) { g.fillStyle = '#0a0d13'; g.beginPath(); g.arc(x * w, y * h, 6 * D, 0, TAU); g.fill(); g.fillStyle = '#93a3b3'; g.beginPath(); g.arc(x * w - D, y * h - D, 4.4 * D, 0, TAU); g.fill(); } });
      c.drawImage(T.hub, 0, 0); c.plat = pl;
    }
  };
})(window.F);
