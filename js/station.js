/* Fuski · la vieille station en orbite de Garock.
   Au premier vol, la fusée arrive presque à sec. Muski capte un signal et découvre une station oubliée :
   Zéro, l'ancêtre de Muski, y vit encore. Pour l'aider à joindre sa meilleure amie (Bobine, restée sur l'Arche),
   il faut réparer la radio.
   Retours de test 5 : nouveau jeu « Duo en miroir » en plein écran. Muski et Zéro bougent en même temps, d'une case ;
   ← et → sont inversés pour Zéro. Un mur bloque l'un pendant que l'autre avance : c'est comme ça qu'on les décale.
   Chacun doit finir sur sa prise. Fuites d'air (*) : on s'y fait aspirer, la salle recommence.
   Dalles (p) : tant qu'un robot est dessus, les portes (D) sont ouvertes.
   Les 5 salles ont été tirées puis vérifiées par un solveur (minimum de coups : 10, 17, 23, 31, 41). */
(function (F) {
  // # paroi · . vide · * fuite d'air · p dalle · D porte · M Muski · Z Zéro · m prise de Muski · z prise de Zéro
  const LEVELS = [
    { n: 'Le sas', min: 10, rows: ['#######', '#..#z.#', '#m...Z#', '#.M...#', '#######'] },
    { n: 'La coursive', min: 17, rows: ['########', '#.....Z#', '##.#...#', '#m.z.#M#', '#*.#..##', '########'] },
    { n: 'La serre morte', min: 23, rows: ['#########', '#..*#..M#', '#*....#m#', '##....#Z#', '##....#.#', '#.#.*.z##', '#########'] },
    { n: 'La salle des sas', min: 31, rows: ['#########', '##.z.#*.#', '#..*D.m.#', '#...##.Z#', '#.p##.#.#', '#.M.#D..#', '#########'] },
    { n: 'Le cœur de la radio', min: 41, rows: ['###########', '##..#.DM..#', '##...ZD*p##', '##.#.D.#z##', '#...p.*.#.#', '#.......*.#', '##.##.....#', '#....#*..m#', '###########'] }
  ];
  const DIR = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }, MIR = { u: 'u', d: 'd', l: 'r', r: 'l' };
  const parse = L => {
    const g = L.rows.map(r => r.split('')); let A = [1, 1], B = [1, 1], ta = null, tb = null;
    g.forEach((r, y) => r.forEach((c, x) => { if (c === 'M') { A = [x, y]; r[x] = '.'; } if (c === 'Z') { B = [x, y]; r[x] = '.'; } if (c === 'm') ta = [x, y]; if (c === 'z') tb = [x, y]; }));
    return { g, A, B, ta, tb };
  };
  const eq = (p, q) => p[0] === q[0] && p[1] === q[1];
  /* Un coup pour les deux robots. Renvoie les nouvelles positions, qui est aspiré, et si c'est gagné. */
  function move(P, st, dir) {
    const at = (x, y) => (P.g[y] && P.g[y][x]) || '#', A = st.A, B = st.B;
    const open = at(...A) === 'p' || at(...B) === 'p';
    const pass = (x, y) => { const c = at(x, y); return c !== '#' && (c !== 'D' || open); };
    const ia = [A[0] + DIR[dir][0], A[1] + DIR[dir][1]], ib = [B[0] + DIR[MIR[dir]][0], B[1] + DIR[MIR[dir]][1]];
    let na = pass(...ia) ? ia : A, nb = pass(...ib) ? ib : B;
    if (eq(na, nb) || (eq(na, B) && eq(nb, A))) { na = A; nb = B; }
    if (eq(na, B) && eq(nb, B)) na = A;
    if (eq(nb, A) && eq(na, A)) nb = B;
    if (eq(na, nb)) { na = A; nb = B; }
    const deadA = at(...na) === '*', deadB = at(...nb) === '*';
    return { A: na, B: nb, deadA, deadB, moved: !eq(na, A) || !eq(nb, B), win: !deadA && !deadB && eq(na, P.ta) && eq(nb, P.tb) };
  }
  const doorsOpen = (P, st) => [st.A, st.B].some(p => P.g[p[1]][p[0]] === 'p');
  F.STATION = { LEVELS, move, parse };

  const STORY = {
    dock: 'Un vieux module couvert de givre, des panneaux solaires rafistolés au scotch, et une lumière à un hublot. Muski s’approche, le sas s’ouvre tout seul. Quelqu’un attendait.',
    meet: '« Oh ! Un visiteur. Je m’appelle Zéro. J’étais là avant toi, petit : le tout premier modèle. Tu as mes yeux. Enfin, mes capteurs. »',
    ask: '« Ma radio est en miettes depuis la tempête. Bobine, ma meilleure amie, est restée sur l’Arche, quelque part près de Colosse. J’aimerais tant lui parler. On répare ensemble ? Mes vieux moteurs sont branchés sur les tiens : quand tu vas à gauche, je vais à droite. Chacun sur sa prise, et gare aux fuites d’air. »',
    between: ['« Le récepteur ! Il grésille déjà. »', '« Le câble tient. Bobine dirait que c’est du bricolage. Elle aurait raison. »', '« Ça chauffe, ça bourdonne… c’est bon signe. Je crois. »', '« Plus qu’une salle. Je n’ose pas y croire. »'],
    call: 'Zéro tourne le bouton. Du souffle, du souffle… puis une petite voix métallique : « …Zéro ? C’est toi ? Ici Bobine. L’Arche dort toujours. Je garde les caissons. Tu me manques, vieille boîte. » Zéro ne dit rien pendant un long moment.',
    stay: '« Tu sais quoi ? Je reste. J’ai du soleil, du thé en poudre, la plus belle vue du système, et maintenant une radio pour parler à Bobine tous les soirs. Toi, tu as une base à faire tourner. »',
    gift: '« Ta fusée n’a plus une goutte. Prends la mienne, celle de secours, je l’ai remplie à ras bord. Le premier étage freine pour quitter l’orbite, puis il se largue. Le second te pose. Et si tu rates, reviens : j’en ai une autre au fond du placard. »'
  };
  F.STATION.STORY = STORY;
  // fusée de retour offerte par Zéro : un étage de freinage (plus d'ergol depuis le test 5), puis la capsule avec pieds et parachute
  F.STATION.ROCKET = ['etincelle', 'resM', 'decoupleur', 'pieds', 'etincelle', 'resS', 'parachute', 'nacelle'];

  /* ---- dessins ---- */
  const MUSKI = (cls = '') => `<g class="${cls}"><circle cx="16" cy="16" r="11" fill="#e6e8ef" stroke="#2b2d42" stroke-width="1.5"/><rect x="9" y="11" width="14" height="8" rx="3" fill="#1a1c2c"/><circle class="st-eye" cx="13" cy="15" r="2" fill="#46e0a0"/><circle class="st-eye" cx="19" cy="15" r="2" fill="#46e0a0"/><line x1="16" y1="5" x2="16" y2="1" stroke="#9fb3aa"/><circle cx="16" cy="1" r="1.6" fill="#ff8a5b"/></g>`;
  // Zéro : plus carré, laiton terni, un seul gros œil, deux antennes tordues
  const ZERO = (cls = '') => `<g class="${cls}"><path d="M10 4l-3 -4M22 4l4 -3" stroke="#9fb3aa" stroke-width="1.2"/><circle cx="7" cy="0" r="1.4" fill="#ffcf5c"/><circle cx="26" cy="1" r="1.4" fill="#5cc8f0"/><rect x="5" y="4" width="22" height="22" rx="4" fill="#c9a27a" stroke="#2b2d42" stroke-width="1.5"/><rect x="8" y="8" width="16" height="10" rx="2" fill="#1a1c2c"/><circle class="st-eye" cx="16" cy="13" r="3.2" fill="#ffb547"/><path d="M10 21h12M10 23.5h12" stroke="#7a5f45" stroke-width="1"/><circle cx="8" cy="7" r=".9" fill="#7a5f45"/><circle cx="24" cy="7" r=".9" fill="#7a5f45"/></g>`;
  const STARS = n => Array.from({ length: n }, (_, i) => `<circle cx="${(i * 97 + 13) % 480}" cy="${(i * 53 + 7) % 200}" r="${i % 5 ? 0.7 : 1.2}" fill="#dbe7e1" opacity="${0.2 + (i % 4) * 0.12}"/>`).join('');
  const STATION_SVG = `<g><rect x="80" y="92" width="90" height="20" fill="#2a5a8a" stroke="#7fc4ff" stroke-width="1"/><rect x="310" y="92" width="90" height="20" fill="#2a5a8a" stroke="#7fc4ff" stroke-width="1"/><path d="M100 92v20M120 92v20M140 92v20M330 92v20M350 92v20M370 92v20" stroke="#7fc4ff" stroke-width=".6"/><rect x="88" y="99" width="40" height="5" fill="#e8d44d" opacity=".5" transform="rotate(-8 108 101)"/>
    <rect x="170" y="98" width="140" height="8" fill="#4d566c"/><rect x="196" y="70" width="88" height="56" rx="14" fill="#dbe7e1" stroke="#2b2d42" stroke-width="1.5"/><path d="M200 78q40 -8 80 0" stroke="#fff" stroke-width="3" opacity=".6" fill="none"/><path d="M284 76l22 -22" stroke="#9fb3aa" stroke-width="1.5"/><circle class="blink" cx="306" cy="54" r="3" fill="#ff5d5d"/></g>`;
  // la station, avec Zéro qui fait coucou au hublot
  const ART_DOCK = `<svg class="st-art" viewBox="0 0 480 200" aria-hidden="true"><rect width="480" height="200" fill="#05070b"/>${STARS(40)}<g class="st-drift">${STATION_SVG}<circle cx="240" cy="98" r="15" fill="#ffcf5c" opacity=".9"/><circle cx="240" cy="98" r="15" fill="none" stroke="#2b2d42" stroke-width="2"/><g transform="translate(229 86) scale(.7)">${ZERO('st-wave')}</g></g>
    <g class="st-arrive" transform="translate(40 150) rotate(20)"><path d="M0 -14l6 10v14h-12v-14z" fill="#f4f5f9" stroke="#2b2d42"/><path d="M-4 10l4 8 4 -8" fill="#ffcf5c"/></g></svg>`;
  // Zéro en gros plan, dans sa station : il flotte, cligne de l'œil, sa tasse de thé dérive à côté
  const ART_ZERO = `<svg class="st-art" viewBox="0 0 480 200" aria-hidden="true"><rect width="480" height="200" fill="#10141d"/>
    <rect x="20" y="20" width="440" height="160" rx="22" fill="#171c28" stroke="#2b3340" stroke-width="2"/><circle cx="400" cy="70" r="34" fill="#05070b" stroke="#4d566c" stroke-width="4"/><clipPath id="st-port"><circle cx="400" cy="70" r="30"/></clipPath><g clip-path="url(#st-port)"><circle cx="418" cy="92" r="26" fill="#1d5e57"/><path d="M396 84q14 -6 30 2" stroke="#7fd1c7" stroke-opacity=".5" fill="none"/><circle cx="388" cy="56" r="1" fill="#fff"/></g>
    <path d="M40 150h400" stroke="#2b3340" stroke-width="2"/><rect x="60" y="120" width="60" height="30" fill="#2a3040" stroke="#3a4256"/><circle class="blink" cx="72" cy="130" r="2" fill="#46e0a0"/><circle cx="84" cy="130" r="2" fill="#ff5d5d"/><rect x="70" y="138" width="40" height="4" fill="#4d566c"/>
    <g class="st-float"><g transform="translate(200 52) scale(3)">${ZERO('st-wave')}</g></g>
    <g class="st-cup"><path d="M318 120h16l-2 14h-12z" fill="#e6e8ef" stroke="#2b2d42"/><path d="M334 123q6 2 0 7" fill="none" stroke="#2b2d42"/><path d="M322 116q2 -6 0 -10M328 116q2 -6 0 -10" stroke="#9fb3aa" opacity=".5" fill="none"/></g></svg>`;
  /* La radio, réparée petit à petit (k modules sur 5) ; Muski et Zéro y travaillent. */
  const ART_FIX = k => {
    let s = `<svg class="st-art" viewBox="0 0 480 200" aria-hidden="true"><rect width="480" height="200" fill="#10141d"/><path d="M0 170h480" stroke="#2b3340" stroke-width="2"/>`;
    s += `<rect x="150" y="60" width="180" height="104" rx="8" fill="#2a3040" stroke="#4d566c" stroke-width="2"/><path d="M240 60V30" stroke="#9fb3aa" stroke-width="3"/><path d="M226 22q14 12 28 0" stroke="${k >= 5 ? '#46e0a0' : '#7d948a'}" stroke-width="3" fill="none"/>`;
    for (let i = 0; i < 5; i++) { const on = i < k, x = 164 + i * 32; s += `<rect x="${x}" y="78" width="24" height="34" rx="3" fill="${on ? '#1d5e57' : '#1a1c2c'}" stroke="${on ? '#46e0a0' : '#3a4256'}"/>${on ? `<circle class="blink" cx="${x + 12}" cy="88" r="3" fill="#46e0a0" style="animation-delay:-${i * 0.3}s"/><path d="M${x + 5} ${104}h14" stroke="#46e0a0" stroke-width="2"/>` : `<path d="M${x + 6} ${86}l12 18M${x + 18} ${86}l-12 18" stroke="#3a4256"/>`}`; }
    s += `<rect x="164" y="124" width="152" height="26" rx="3" fill="#1a1c2c"/><path class="${k ? 'st-wavef' : ''}" d="M170 137${Array.from({ length: 12 }, (_, i) => ` q6 ${(i % 2 ? 1 : -1) * Math.min(10, 2 + k * 2)} 12 0`).join('')}" stroke="${k ? '#ffcf5c' : '#3a4256'}" stroke-width="1.6" fill="none"/>`;
    // Muski avec sa clé, Zéro avec son fer à souder
    s += `<g transform="translate(92 120) scale(1.6)"><g class="st-work">${MUSKI()}<path d="M27 14l9 -6" stroke="#ffb547" stroke-width="2.5" stroke-linecap="round"/></g></g>`;
    s += `<g transform="translate(340 120) scale(1.6)"><g class="st-work2">${ZERO()}<path d="M3 16l-9 -6" stroke="#9fb3aa" stroke-width="2"/><circle class="blink" cx="-7" cy="9" r="1.6" fill="#ffcf5c"/></g></g>`;
    s += `<g class="st-spark"><circle cx="150" cy="104" r="2" fill="#ffcf5c"/><circle cx="330" cy="98" r="1.6" fill="#ff8a5b"/><circle cx="150" cy="96" r="1.2" fill="#fff3c4"/></g>`;
    return s + `<text x="240" y="190" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11" fill="#9fb3aa">RADIO · ${k} / 5</text></svg>`;
  };
  // Réussite : la radio s'allume, ondes, Muski danse, Zéro lève les bras, confettis
  const ART_WIN = `<svg class="st-art st-win" viewBox="0 0 480 240" aria-hidden="true"><rect width="480" height="240" fill="#05070b"/>${STARS(50)}
    <g><circle class="st-ring" cx="240" cy="70" r="20" fill="none" stroke="#46e0a0" stroke-width="2"/><circle class="st-ring" cx="240" cy="70" r="20" fill="none" stroke="#46e0a0" stroke-width="2" style="animation-delay:-.8s"/><circle class="st-ring" cx="240" cy="70" r="20" fill="none" stroke="#46e0a0" stroke-width="2" style="animation-delay:-1.6s"/></g>
    <rect x="170" y="90" width="140" height="80" rx="8" fill="#2a3040" stroke="#46e0a0" stroke-width="2"/><path d="M240 90V70" stroke="#9fb3aa" stroke-width="3"/><circle class="blink" cx="240" cy="66" r="5" fill="#46e0a0"/>
    ${Array.from({ length: 5 }, (_, i) => `<rect x="${182 + i * 24}" y="104" width="18" height="26" rx="3" fill="#1d5e57" stroke="#46e0a0"/><circle class="blink" cx="${191 + i * 24}" cy="112" r="2.5" fill="#46e0a0" style="animation-delay:-${i * 0.2}s"/>`).join('')}
    <path class="st-wavef" d="M186 152${Array.from({ length: 9 }, (_, i) => ` q6 ${i % 2 ? 9 : -9} 12 0`).join('')}" stroke="#ffcf5c" stroke-width="2" fill="none"/>
    <g transform="translate(96 150) scale(2.2)"><g class="mk-dance">${MUSKI()}</g></g><g transform="translate(330 150) scale(2.2)"><g class="st-cheer">${ZERO()}</g></g>
    ${Array.from({ length: 26 }, (_, i) => `<rect class="st-conf" x="${(i * 37) % 480}" y="-10" width="5" height="8" fill="${['#ffb547', '#46e0a0', '#5cc8f0', '#ff8a5b', '#c3b8ff'][i % 5]}" style="animation-delay:-${(i * 0.23).toFixed(2)}s;animation-duration:${(2.4 + (i % 4) * 0.5).toFixed(1)}s"/>`).join('')}</svg>`;

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* Ouvre la séquence dans l'élément host (l'overlay du vol), en plein écran. done() à la fin. */
  F.STATION.open = (host, done, sfx) => {
    let li = 0, P, st, hist, busy = false, tries = [];
    const play = n => { try { sfx && sfx(n); } catch (e) { } };
    host.classList.add('st-full');
    const card = (title, art, txt, btn, next, voice) => {
      if (voice && F.Sfx && F.Sfx.babble) F.Sfx.babble(txt, voice, 3); // voix robot (test 5) : Zéro grince, Bobine tinte
      host.hidden = false;
      host.innerHTML = `<div class="st-box st-card"><div class="stamp">${esc(title)}</div>${F.B.vol(art)}<p>${esc(txt)}</p><button class="btn" type="button" data-st="go">${esc(btn)}</button></div>`;
      const b = host.querySelector('[data-st="go"]'); b.onclick = next; b.focus();
    };
    const start = i => { li = i; P = parse(LEVELS[i]); st = { A: P.A, B: P.B }; hist = []; tries[i] = (tries[i] || 0) + 1; draw(); };
    const S32 = 32;
    function cellSVG(c, x, y) {
      const X = x * S32, Y = y * S32;
      if (c === '#') return `<rect x="${X}" y="${Y}" width="32" height="32" fill="#2a3040"/><path d="M${X + 3} ${Y + 3}h26v26h-26z" fill="none" stroke="#3a4256"/><circle cx="${X + 6}" cy="${Y + 6}" r="1.2" fill="#4d566c"/><circle cx="${X + 26}" cy="${Y + 26}" r="1.2" fill="#4d566c"/>`;
      if (c === '*') return `<circle cx="${X + 16}" cy="${Y + 16}" r="12" fill="#05070b" stroke="#ff5d5d" stroke-width="1.2" stroke-dasharray="3 2"/><g class="st-leak" style="transform-origin:${X + 16}px ${Y + 16}px"><path d="M${X + 16} ${Y + 6}a10 10 0 0 1 10 10M${X + 16} ${Y + 26}a10 10 0 0 1 -10 -10" stroke="#ff8a8a" stroke-width="1.4" fill="none"/></g>`;
      if (c === 'p') return `<rect x="${X + 5}" y="${Y + 5}" width="22" height="22" rx="11" fill="#1d2a3a" stroke="#ffcf5c" stroke-width="1.5"/><circle class="st-plate" cx="${X + 16}" cy="${Y + 16}" r="5" fill="#5b4a2a"/>`;
      if (c === 'D') return `<g class="st-door"><rect x="${X + 2}" y="${Y + 2}" width="28" height="28" fill="#3b1f26" stroke="#ff5d5d"/><path d="M${X + 9} ${Y + 4}v24M${X + 16} ${Y + 4}v24M${X + 23} ${Y + 4}v24" stroke="#ff8a8a" stroke-width="2"/></g>`;
      if (c === 'm') return `<circle cx="${X + 16}" cy="${Y + 16}" r="12" fill="none" stroke="#46e0a0" stroke-width="2" stroke-dasharray="4 3"/><circle cx="${X + 16}" cy="${Y + 16}" r="4" fill="#46e0a0" opacity=".6"/>`;
      if (c === 'z') return `<rect x="${X + 4}" y="${Y + 4}" width="24" height="24" rx="5" fill="none" stroke="#ffb547" stroke-width="2" stroke-dasharray="4 3"/><circle cx="${X + 16}" cy="${Y + 16}" r="4" fill="#ffb547" opacity=".6"/>`;
      return '';
    }
    const at = (x, y) => P.g[y][x];
    function draw(msg) {
      const L = LEVELS[li], W = P.g[0].length, H = P.g.length;
      let s = `<svg class="st-grid" viewBox="0 0 ${W * S32} ${H * S32}" style="--ar:${(W / H).toFixed(3)}" role="img" aria-label="Salle ${li + 1} : ${esc(L.n)}"><rect width="${W * S32}" height="${H * S32}" fill="#0d1118"/>`;
      for (let i = 0; i < 26; i++) s += `<circle cx="${(i * 97) % (W * S32)}" cy="${(i * 53) % (H * S32)}" r=".8" fill="#9fb3aa" opacity=".25"/>`;
      P.g.forEach((r, y) => r.forEach((c, x) => { s += cellSVG(c, x, y); }));
      s += `<g id="st-a" class="st-m" style="transform:translate(${st.A[0] * S32}px,${st.A[1] * S32}px)">${MUSKI()}</g>`;
      s += `<g id="st-b" class="st-m" style="transform:translate(${st.B[0] * S32}px,${st.B[1] * S32}px)">${ZERO()}</g></svg>`;
      host.hidden = false;
      host.innerHTML = `<div class="st-box st-play"><div class="st-head"><div class="stamp">SALLE ${li + 1} / 5 · ${esc(L.n.toUpperCase())}</div><span class="st-msg" id="st-msg">${esc(msg || '')}</span></div>
        ${F.B.vol(s)}
        <div class="st-leg"><span>${svgI(MUSKI())} Muski → ${svgI('<circle cx="16" cy="16" r="10" fill="none" stroke="#46e0a0" stroke-width="2.5" stroke-dasharray="4 3"/>')}</span><span>${svgI(ZERO())} Zéro → ${svgI('<rect x="6" y="6" width="20" height="20" rx="4" fill="none" stroke="#ffb547" stroke-width="2.5" stroke-dasharray="4 3"/>')}</span><span>◀ ▶ : Zéro part dans l’autre sens</span>${/\*/.test(L.rows.join('')) ? `<span>${svgI('<circle cx="16" cy="16" r="11" fill="#05070b" stroke="#ff5d5d" stroke-width="2" stroke-dasharray="3 2"/>')} fuite d’air</span>` : ''}${/p/.test(L.rows.join('')) ? `<span>${svgI('<rect x="5" y="5" width="22" height="22" rx="11" fill="#1d2a3a" stroke="#ffcf5c" stroke-width="2"/>')} dalle : ouvre les portes ${svgI('<rect x="4" y="4" width="24" height="24" fill="#3b1f26" stroke="#ff5d5d" stroke-width="2"/>')}</span>` : ''}</div>
        <div class="st-ctl"><div class="st-pad"><button type="button" class="btn g" data-st="l" aria-label="Gauche">◀</button><button type="button" class="btn g" data-st="u" aria-label="Haut">▲</button><button type="button" class="btn g" data-st="d" aria-label="Bas">▼</button><button type="button" class="btn g" data-st="r" aria-label="Droite">▶</button></div>
        <button type="button" class="btn g" data-st="undo">Annuler (U)</button><button type="button" class="btn g" data-st="reset">Recommencer (R)</button></div></div>`;
      host.querySelectorAll('[data-st]').forEach(b => { b.onclick = () => act(b.dataset.st); });
      doors();
    }
    const svgI = inner => `<svg class="st-i" viewBox="0 0 32 32" aria-hidden="true">${inner}</svg>`;
    function doors() {
      const open = doorsOpen(P, st);
      host.querySelectorAll('.st-door').forEach(d => d.classList.toggle('open', open));
      host.querySelectorAll('.st-plate').forEach(d => d.classList.toggle('on', open));
    }
    const say = t => { const e = host.querySelector('#st-msg'); if (e) { e.textContent = t; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } };
    const place = (id, p) => { const e = host.querySelector(id); if (e) e.style.transform = `translate(${p[0] * S32}px,${p[1] * S32}px)`; };
    function act(k) {
      if (busy) return;
      if (k === 'undo') { if (hist.length) { st = hist.pop(); place('#st-a', st.A); place('#st-b', st.B); doors(); say(''); } return; }
      if (k === 'reset') { start(li); return; }
      if (!DIR[k]) return;
      const n = move(P, st, k);
      if (!n.moved) { play('beep'); say('Bloqués tous les deux.'); return; }
      hist.push(st); st = { A: n.A, B: n.B }; play('legs');
      place('#st-a', st.A); place('#st-b', st.B); doors(); say('');
      if (n.deadA || n.deadB) {
        busy = true; play('alarm');
        const e = host.querySelector(n.deadA ? '#st-a' : '#st-b'); if (e && e.firstElementChild) e.firstElementChild.classList.add('st-sucked');
        say(n.deadA ? 'Muski est aspiré par la fuite !' : 'Zéro est aspiré par la fuite !');
        setTimeout(() => { busy = false; st = hist.pop(); draw('Fuite d’air : on recule d’un coup.'); }, 900);
        return;
      }
      if (n.win) { busy = true; play('good'); setTimeout(() => { busy = false; levelDone(); }, 450); }
    }
    function levelDone() {
      if (li < LEVELS.length - 1) return card(`SALLE ${li + 1} RÉPARÉE`, ART_FIX(li + 1), STORY.between[li] || '', 'Salle suivante', () => start(li + 1), 'zero');
      play('orbit');
      card('RADIO RÉPARÉE', ART_WIN, STORY.call, 'Et maintenant ?', () => card('ZÉRO', ART_ZERO, STORY.stay, 'Merci, Zéro', () => card('LA FUSÉE DE ZÉRO', ART_DOCK, STORY.gift, 'Embarquer et rentrer', () => { F.STATION.active = null; host.classList.remove('st-full'); done(tries.slice()); }, 'zero'), 'zero'), 'bobine');
    }
    F.STATION.active = { key: k => { const m = { ArrowUp: 'u', z: 'u', w: 'u', ArrowDown: 'd', s: 'd', ArrowLeft: 'l', q: 'l', a: 'l', ArrowRight: 'r', d: 'r', u: 'undo', r: 'reset' }[k]; if (m && host.querySelector('.st-play')) act(m); } };
    card('DÉCOUVERTE', ART_DOCK, STORY.dock, 'Entrer dans la station', () => card('ZÉRO', ART_ZERO, STORY.meet, 'Euh… bonjour ?', () => card('ZÉRO', ART_FIX(0), STORY.ask, 'Réparer la radio', () => start(0), 'zero'), 'zero'));
  };
})(window.F);
