/* Fuski · le beau style des cinématiques et de la carte des Confins : B.cine(html, quoi) remplace les aplats du dessin
   d'origine par les décors peints, puis passe par B.vol. Un morceau introuvable est laissé tel quel ; en 2D, rien ne change. */
(function (F) {
  const B = F.B;
  const im = (n, x, y, w, h, a = '') => `<image href="art/${n}.webp" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" pointer-events="none" ${a}/>`;
  const serie = (n, x, nb, w, yb, h, a) => `<g ${a || ''}>` + Array.from({ length: nb }, (_, i) => im(n, x + i * w, yb - h, w + 0.8, h)).join('') + '</g>';
  // planète peinte (l'image déborde de 12 % pour son atmosphère), anneaux derrière puis devant
  const astre = (n, x, y, r, anneaux) => {
    const k = r * 1.12, an = s => [[1.34, 0.1, '#f2be60', 0.5], [1.5, 0.13, '#ecd6a8', 0.42], [1.68, 0.07, '#be7c42', 0.4], [1.8, 0.03, '#ecd6a8', 0.3]].map(([q, l, c, o]) => `<path d="M${-r * q} 0A${r * q} ${r * q * 0.22} 0 0 ${s} ${r * q} 0" fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="${(r * l * 0.45).toFixed(1)}"/>`).join('');
    const g = s => `<g transform="translate(${x} ${y}) rotate(-12)">${an(s)}</g>`;
    return (anneaux ? g(1) : '') + im(n, x - k, y - k, k * 2, k * 2) + (anneaux ? g(0) : '');
  };
  let nr = 0;
  // sol rocheux : dégradé sombre vers le bas + grain de la roche, posé par-dessus la couleur d'origine
  const roche = (x, y, w, h, op = 0.5, t = 256) => { const id = 'bc-roc' + (++nr); return `<defs><pattern id="${id}" width="${t}" height="${t}" patternUnits="userSpaceOnUse">${im('roc-brun', 0, 0, t, t)}</pattern><linearGradient id="${id}o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05070c" stop-opacity="0"/><stop offset="1" stop-color="#05070c" stop-opacity=".6"/></linearGradient></defs><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id})" opacity="${op}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}o)"/>`; };
  const herbes = (xs, y, k) => xs.map((x, i) => `<g transform="translate(${x} ${y}) scale(${k})">${i % 4 === 3 ? B.caillou(0, 0, 14, i) : B.touffe(0, 0, i, '')}</g>`).join('');
  const X = { // [motif cherché (une seule fois), remplacement]
    intro: () => [
      ['<g id="cn-st1">', im('voie', -500, -160, 2700, 1000, 'opacity=".8"') + '<g id="cn-st1">'],
      [/<ellipse rx="230" ry="34"[^>]*\/>\s*<circle r="130"[^>]*\/>\s*<path [^>]*\/>/, () => astre('colosse-g', 0, 0, 130, true)],
      [/<circle id="k-halo" cx="17" cy="3" r="7" fill="#ffb547"/, () => `<circle id="k-halo" cx="17" cy="3" r="11" fill="${B.g('h', '#ffb547')}"`],
      [/<circle cx="1960" cy="250" r="44"[^>]*\/>/, () => astre('opaline', 1960, 250, 44)],
      [/<circle cx="2520" cy="1240" r="720"[^>]*\/>\s*<circle [^>]*\/>\s*<path [^>]*\/>\s*<path [^>]*\/>/, () => astre('garock-g', 2520, 1240, 700)],
      [/<path d="M-1600 700V610[^>]*\/>/, () => serie('monts', -1700, 4, 1700, 706, 378)],
      [/<path d="M-1600 700V650[^>]*\/>/, () => serie('r-garock-pres', -1500, 4, 1350, 712, 150)],
      [/<rect x="-1600" y="700" width="4800" height="1100" fill="url\(#rock\)"[^>]*\/>/, () => roche(-1600, 700, 4800, 1100, 0.6)],
      [/<rect x="-1600" y="700" width="4800" height="6" fill="#6b5a42"\/>/, () => serie('sol', -1620, 3, 1620, 826, 138) + herbes([60, 150, 330, 420, 560, 1080, 1150, 1330, 1420, 1540], 704, 1.6)],
      [/<rect x="-1600" y="-900" width="4800" height="2700" fill="#0d1214"\/>/, () => `<rect x="-1600" y="-900" width="4800" height="2700" fill="#0d1214"/><defs><pattern id="bc-tole" width="256" height="256" patternUnits="userSpaceOnUse">${im('tole', 0, 0, 256, 256)}</pattern></defs><rect x="-1600" y="-900" width="4800" height="2700" fill="url(#bc-tole)" opacity=".3"/>`]
    ],
    garock: () => [
      [/<path d="M-200 [\d.]+L60 [^>]*fill="#5a3424"\/>/, m => { const y = +m.match(/V([\d.]+)H/)[1]; return serie('monts', -220, 2, 760, y + 3, 169); }],
      [/<rect x="-200" y="([\d.]+)" width="1400" height="400" fill="url\(#rock\)"\/><path [^>]*\/>/, (m, y) => roche(-200, +y, 1400, 400, 0.85, 160) + serie('sol', -200, 2, 720, +y + 55, 61) + herbes([70, 224, 345, 420, 500, 590, 655, 770, 850, 960], +y, 0.62)]
    ],
    fin: () => [
      ['<g id="ou-stars">', im('voie', -400, -60, 2400, 900, 'opacity=".75"') + '<g id="ou-stars">'],
      [/<g id="ou-col">[\s\S]*?<\/g>/, () => `<g id="ou-col">${astre('colosse-g', 1260, 1250, 620, true)}</g>`],
      [/(id="ou-fl"[^>]*)fill="#7fc4ff"/, (m, a) => `${a}fill="${B.g('h', '#7fc4ff')}"`]
    ],
    reveil: () => [
      [/<circle cx="930" cy="430" r="260"[^>]*\/>\s*<circle [^>]*\/>\s*<ellipse [^>]*\/>/, () => astre('colosse-g', 930, 430, 260, true)]
    ],
    carte: () => [
      [/<g>\s*<ellipse cx="870" cy="104"[\s\S]*?<\/g>[\s\S]*?<\/g>/, () => `<g>${astre('colosse', 870, 104, 58, true)}</g>`],
      [/<circle cx="232" cy="74" r="14"[^>]*\/><circle [^>]*\/>/, () => im('opaline', 214, 56, 36, 36)],
      [/<path d="[^"]*" fill="#22173a"[^>]*\/>\s*<path d="[^"]*" fill="#2c1a30"\/>/, () => serie('r-garock-loin', -2000, 5, 1000, 505, 222, 'opacity=".75"')],
      [/<path d="[^"]*" fill="#3a2024"\/>\s*<path [^>]*\/>/, () => serie('r-garock-pres', -2300, 6, 900, 500, 130)],
      [/(<path d="M-2000 2000 L-2000 380[^>]*)fill="#1d1418"\/>/, (m, a) => `${a}fill="#4a2f28"/>` + `<clipPath id="bc-sol">${a}/></clipPath><g clip-path="url(#bc-sol)">${roche(-2000, 370, 5000, 260, 0.8, 170)}</g>`],
      [/(<path d="M-2000 2000 L-2000 386[^>]*)fill="url\(#cfFalaise\)"\/>/, (m, a) => `${a}fill="#6a4232"/><clipPath id="bc-fal">${a}/></clipPath><g clip-path="url(#bc-fal)">${roche(-2000, 380, 2300, 250, 0.85, 170)}</g>`],
      [/<rect x="-2000" y="560" width="5000" height="1500" fill="#1d1418"\/>/, '<rect x="-2000" y="600" width="5000" height="1500" fill="#0d0a10"/>']
    ]
  };
  const passe = (html, quoi) => X[quoi]().reduce((h, [a, b]) => h.replace(a, b), html);
  B.cine = (html, ...quoi) => F.beau ? B.vol(quoi.reduce(passe, html)) : html;

  /* Outro des Confins (canvas) : le relief peint de chaque monde derrière sa crête, la Faille en roche. */
  const BANDE = { M1: 'r-garock-loin', M2: 'r-opaline-loin', M3: 'r-ocre-loin', M4: 'r-brasier-loin', M5: 'r-givre-loin' };
  B.outroMonde = (c, code, x0, w, h) => {
    if (code === 'M7' || !F.beau) return; const pl = c.plat, ga = c.globalAlpha; c.plat = true; c.save(); c.translate(x0, 0);
    if (code === 'M6') { c.globalAlpha = ga * 0.6; B.astre(c, 'colosse', w * 0.3, h * 0.5, h * 0.3, 0, true); }
    else { if (code === 'M5') B.astre(c, 'colosse', w * 0.25, h * 0.36, h * 0.16, 0, true); if (code === 'M2') B.astre(c, 'garock', w * 0.75, h * 0.28, h * 0.12); if (code === 'M1') B.astre(c, 'colosse', w * 0.78, h * 0.22, h * 0.08, 0, true); if (code === 'M3' || code === 'M4') B.halo(c, w * 0.76, h * 0.24, h * 0.4, code === 'M3' ? '#ffe2b0' : '#ffb060', 0.8); }
    if (BANDE[code]) { c.globalAlpha = ga * 0.95; B.bande(c, BANDE[code], 0, h * 0.82, h * 0.42, w); }
    c.restore(); c.globalAlpha = ga; c.plat = pl;
  };
  const CRETE = { M1: '#8a5040', M2: '#6a6590', M3: '#b0703c', M4: '#7a3020', M5: '#4a7290', M6: '#4a6a5c' };
  B.outroFaille = (c, w, h, x0 = 0, code = 'M1') => { // à appeler juste après avoir rempli les parois ou la crête (chemin encore actif)
    const i = F.beau && code !== 'M7' && B.teinte('roc', CRETE[code]); if (!i) return; const pl = c.plat, ga = c.globalAlpha; c.plat = true; c.save(); c.clip(); c.translate(x0, 0); c.globalAlpha = ga;
    const k = Math.max(160, h * 0.42); for (let x = 0; x < w; x += k) for (let y = h * 0.3; y < h; y += k) c.drawImage(i, x, y, k + 0.5, k + 0.5);
    const g = c.createLinearGradient(0, 0, w, 0); for (const [o, a] of [[0, 0.75], [0.3, 0.25], [0.5, 0.6], [0.7, 0.35], [1, 0.8]]) g.addColorStop(o, `rgba(10,5,6,${a})`); c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore(); c.globalAlpha = ga; c.plat = pl;
  };
})(window.F);
