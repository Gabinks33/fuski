/* Fuski · Les Confins · écrans et enchaînement du mode.
   jeu principal → « Explorer de ce côté » → cinématique (1re fois) → carte → (prêt) → niveau → fin → carte → jeu principal.
   PF.ouvrir({ onFin }) est appelé par le jeu principal ; PF.ouvrir({ intro: true }) force la cinématique. */
(function (F) {
  const PF = F.PF, T = PF.T, C = PF.COUL, DT = PF.DT;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // les trois buts, cochés ou non (sous les étoiles de la fiche et du bilan)
  const butsHTML = (d, r) => { const b = PF.buts(d, r); return [['niveau fini'], ['les 3 Éclats'], ['sous ' + PF.fmtCourt(d.tempsObjectif)]].map(([t], i) => `<span class="cf-but ${b[i] ? 'ok' : ''}">${b[i] ? '★' : '☆'} ${esc(t)}</span>`).join(' · '); };
  const etoilesHTML = (n, cls = '') => [0, 1, 2].map(i => `<span class="cf-et ${i < n ? 'on' : ''} ${cls}" style="--i:${i}">★</span>`).join('');

  /* Salle d'essai d'un monde (?scenario=confins-m1-pouvoir) : une pièce générée avec un socle de CHAQUE pouvoir
     déclaré (pouvoirs.js), Turbo, blindage, un trou, une passerelle, un mur, un ennemi de chaque sorte de base.
     Elle prend la physique, la palette et le blindage du niveau donné : c'est là qu'on règle un nouveau pouvoir. */
  PF.salleEssai = def => {
    // d : décalage de tout ce qui suit les socles, pour qu'il y ait de la place pour chaque pouvoir (7 et plus)
    const d = Math.max(0, 7 + PF.ACTIFS.length * 3 - 21), L = 64 + d, H = 15, g = [...Array(H)].map(() => Array(L).fill('.'));
    const met = (x, y, c) => { if (x >= 0 && x < L && y >= 0 && y < H) g[y][x] = c; };
    for (let y = 0; y < H; y++) { met(0, y, '#'); met(1, y, '#'); met(L - 2, y, '#'); met(L - 1, y, '#'); }
    for (let x = 0; x < L; x++) { met(x, 13, '#'); met(x, 14, '#'); }
    for (const x of [36 + d, 37 + d, 38 + d]) { met(x, 13, '.'); met(x, 14, '.'); }   // un trou de trois tuiles
    met(3, 12, '@'); met(4, 12, 'P');
    PF.ACTIFS.forEach((id, i) => { const l = PF.POUVOIR[id].lettre; if (l) met(7 + i * 3, 12, l); });
    met(22 + d, 12, 'V'); met(25 + d, 12, 'O'); met(30 + d, 12, 'e'); met(33 + d, 12, 'P');
    for (let x = 42 + d; x < 47 + d; x++) met(x, 9, '-');                  // passerelle
    for (let y = 8; y < 13; y++) { met(51 + d, y, '#'); met(52 + d, y, '#'); } // mur de 5 tuiles
    met(56 + d, 7, 'w'); met(59 + d, 12, 't'); met(57 + d, 12, 'e');
    return Object.assign({}, def, {
      id: 'essai-' + (def.monde || def.id), nom: 'Salle d’essai · ' + ((PF.mondeDe(def) || {}).code || def.nom), resume: 'Tous les pouvoirs, les deux bonus, un trou, un mur, trois ennemis. Rien n’est compté.',
      tempsObjectif: 999, sansPortail: true, essaiDecalage: d, _statique: undefined, // jamais le cache de tuiles du vrai niveau // les mondes qui retouchent la salle ajoutent ce décalage aux x après les socles
      sections: [{ nom: 'Salle d’essai', decalage: 0, largeur: L, lignes: g.map(r => r.join('')), objets: [{ type: 'panneau', icone: 'reacteur', x: 7, y: 11 }] }]
    });
  };

  PF.ouvrir = function (opts = {}) {
    if (PF.on) return;
    PF.on = true;
    const root = document.createElement('div'); root.id = 'confins';
    root.innerHTML = `<canvas id="cf-cv"></canvas><div id="cf-ecran"></div>`;
    document.body.appendChild(root);
    // le même glissement que le Trait de Muski, en miroir : la base part à gauche, les Confins arrivent par la droite
    const app = document.getElementById('app');
    void root.offsetWidth; root.classList.add('ouvert'); if (app) app.classList.add('glisse-confins');
    const cv = root.querySelector('#cf-cv'), ecran = root.querySelector('#cf-ecran');
    const R = PF.creerRendu(cv);
    const save = PF.sauvegarde();
    let mode = '', W = null, def = null, seq = null, acc = 0, last = performance.now(), raf = 0, menu = null, selCarte = 0, finSeqLancee = false;
    const onResize = () => R.resize(); addEventListener('resize', onResize);
    const stop = PF.ecoute(action);
    if (F.UI && F.UI.closeModal) try { F.Sfx.humOff(); } catch (e) { }

    /* ---------- menus génériques (souris, clavier, manette) ---------- */
    function panneau(html, boutons, o = {}) {
      ecran.innerHTML = `<div class="cf-voile ${o.voile === false ? 'sans' : ''}"></div><div class="cf-panneau ${o.cls || ''}" role="dialog" aria-label="${esc(o.titre || 'Les Confins')}">${html}<div class="cf-btns">${boutons.map((b, i) => `<button type="button" class="cf-btn ${b.principal ? 'p' : ''}" data-i="${i}" ${b.off ? 'disabled' : ''}>${b.label}</button>`).join('')}</div></div>`;
      menu = { boutons, i: Math.max(0, boutons.findIndex(b => b.principal && !b.off)), retour: o.retour };
      ecran.querySelectorAll('.cf-btn').forEach(el => {
        el.addEventListener('click', () => { const b = boutons[+el.dataset.i]; if (b && !b.off) { PF.son('click'); b.act(); } });
        el.addEventListener('mouseenter', () => { menu.i = +el.dataset.i; marque(); });
      });
      marque();
    }
    function marque() { if (!menu) return; ecran.querySelectorAll('.cf-btn').forEach(el => el.classList.toggle('sel', +el.dataset.i === menu.i)); }
    function navMenu(a) {
      if (!menu) return false;
      const n = menu.boutons.length;
      if (a === 'h' || a === 'g' || a === 'b' || a === 'd') { const d = (a === 'h' || a === 'g') ? -1 : 1; for (let k = 0; k < n; k++) { menu.i = (menu.i + d + n) % n; if (!menu.boutons[menu.i].off) break; } marque(); PF.son('click'); return true; }
      if (a === 'ok') { const b = menu.boutons[menu.i]; if (b && !b.off) { PF.son('click'); b.act(); } return true; }
      if (a === 'pause' && menu.retour) { PF.son('click'); menu.retour(); return true; }
      return false;
    }
    const vider = () => { ecran.innerHTML = ''; menu = null; };

    /* ---------- actions (appuis) ---------- */
    function action(a) {
      if (mode === 'intro' || mode === 'outro' || mode === 'finSeq' || mode === 'arrivee' || mode === 'infini') return;
      if (mode === 'carte') {
        if (a === 'g' || a === 'd') { choisir(selCarte + (a === 'g' ? -1 : 1)); return; }
        if (a === 'h' || a === 'b') { navMenu(a); return; }
        if (a === 'pause') { fermer(); return; }
        if (a === 'ok') { navMenu('ok'); return; }
        return;
      }
      if (mode === 'jeu') { if (a === 'pause') pause(); return; }
      navMenu(a);
    }

    /* ---------- cinématique d'intro ---------- */
    function jouerIntro() {
      mode = 'intro'; vider(); root.classList.remove('carte');
      W = PF.creerMonde(PF.SCENES.bord); R.reset(W); R.hud = false;
      Object.assign(R.cine, { bandes: 1, fondu: 1, passer: 0, sous: null, titre: null });
      seq = PF.Sequence(PF.INTRO, { W, R, fin: () => { seq = null; save.introVue = true; PF.ecrire(); carte({ revele: true }); } });
    }

    /* ---------- outro (outro.js) : après le premier Brouillon fini, ou « Revoir l'outro » dans la fiche de M7 ----------
       o.annonce : la ligne de Muski sur le cadeau (une seule fois, seulement avec les 21 étoiles). À la fin, même passée :
       outroVue et bonusFroid (en silence). jouerAnnonce : l'annonce seule, quand les 21 étoiles arrivent plus tard. */
    function jouerOutro(o = {}) { film(PF.OUTRO(o), () => { save.outroVue = true; save.bonusFroid = true; if (o.annonce) save.annonceVue = true; }); }
    function jouerAnnonce() { film(PF.ANNONCE(), () => { save.annonceVue = true; }); }
    function film(etapes, apres) {
      mode = 'outro'; vider(); root.classList.remove('carte');
      W = PF.creerMonde(PF.SCENES.outro); R.reset(W); R.hud = false;
      Object.assign(R.cine, { bandes: 1, fondu: 1, passer: 0, sous: null, titre: null });
      seq = PF.Sequence(etapes, { W, R, fin: () => { seq = null; apres(); PF.ecrire(); carte({ brille: true }); } });
    }

    /* ---------- carte des Confins : la route des balises (M1 → M7) ----------
       Un nœud par monde de PF.MONDES. État (PF.etatMonde) : ouvert (niveau jouable), verrou (monde précédent
       pas encore fini), bientot (pas encore de niveau), cache (M7 : absent tant que M6 n'est pas fini). */
    function noeuds() {
      return PF.MONDES.map((m, i) => ({ m, i, etat: PF.etatMonde(i), def: PF.niveauDu(m), x: m.carte.x, y: m.carte.y })).filter(n => n.etat !== 'cache');
    }
    /* Décor de la carte : ciel profond, nébuleuses, Colosse et sa lune, trois plans de relief (montagnes lointaines,
       mesas de rouille, falaise de la base et canyon de la Faille), cristaux qui luisent, pylônes. Tout en SVG. */
    function decorCarte() {
      const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
      const etoiles = [...Array(110)].map((_, i) => { const x = rnd(i, 1) * 1400 - 200, y = rnd(i, 2) * 430 - 60, r = rnd(i, 3) < 0.12 ? 1.6 : 0.5 + rnd(i, 4) * 0.7; return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${rnd(i, 5) < 0.15 ? '#ffd9a0' : rnd(i, 5) < 0.3 ? '#c3d8ff' : '#fff'}" opacity="${(0.25 + rnd(i, 6) * 0.6).toFixed(2)}" ${r > 1.2 ? 'class="cf-scint"' : ''} style="animation-delay:${(rnd(i, 7) * 4).toFixed(2)}s"/>`; }).join('');
      const crete = (y0, amp, pas, k, x0 = -400, x1 = 1400) => { let d = `M${x0} 900 L${x0} ${y0}`; for (let x = x0, i = 0; x <= x1; x += pas, i++) d += ` L${x} ${(y0 - rnd(i, k) * amp).toFixed(1)}`; return d + ` L${x1} 900Z`; };
      const mesas = () => { let d = 'M-400 900 L-400 470', x = -400, i = 0; while (x < 1400) { const w = 50 + rnd(i, 9) * 90, h = 20 + rnd(i, 10) * 55; d += ` L${x + 8} ${470 - h} L${x + w - 8} ${470 - h} L${x + w} 470`; x += w + 20 + rnd(i, 11) * 60; d += ` L${x} 470`; i++; } return d + ' L1400 900Z'; };
      const cristaux = [[318, 478], [452, 512], [598, 496], [688, 520], [868, 505], [960, 488], [205, 520]].map(([x, y], i) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="-6" rx="16" ry="12" fill="url(#cfCri)" class="cf-lueur" style="animation-delay:${i * 0.7}s"/><path d="M-5 0 L-2 -18 L1 0Z M0 0 L4 -12 L7 0Z" fill="#8f7dff"/><path d="M-2 -18 L-1 -4 L1 0Z" fill="#d9d2ff" opacity=".7"/></g>`).join('');
      const pylones = [[560, 470, 74], [745, 470, 96], [990, 468, 120]].map(([x, y, h]) => `<g><path d="M${x - 6} ${y} L${x} ${y - h} L${x + 6} ${y}Z" fill="none" stroke="#120d14" stroke-width="3"/><path d="M${x - 4} ${y - h * 0.35} L${x + 4} ${y - h * 0.35} M${x - 3} ${y - h * 0.65} L${x + 3} ${y - h * 0.65}" stroke="#120d14" stroke-width="2"/><circle class="cf-clig" cx="${x}" cy="${y - h - 3}" r="2.6" fill="#ff5d5d"/></g>`).join('');
      return `<defs>
          <linearGradient id="cfc" gradientUnits="userSpaceOnUse" x1="0" y1="-200" x2="0" y2="520"><stop offset="0" stop-color="#03050d"/><stop offset=".45" stop-color="#0c1026"/><stop offset=".78" stop-color="#2a1634"/><stop offset="1" stop-color="#6a2e2a"/></linearGradient>
          <radialGradient id="cfNeb1"><stop offset="0" stop-color="#7a4ab0" stop-opacity=".55"/><stop offset=".5" stop-color="#4a2a7a" stop-opacity=".22"/><stop offset="1" stop-color="#4a2a7a" stop-opacity="0"/></radialGradient>
          <radialGradient id="cfNeb2"><stop offset="0" stop-color="#2fb8a0" stop-opacity=".32"/><stop offset="1" stop-color="#2fb8a0" stop-opacity="0"/></radialGradient>
          <radialGradient id="cfNeb3"><stop offset="0" stop-color="#ff8a5b" stop-opacity=".35"/><stop offset="1" stop-color="#ff8a5b" stop-opacity="0"/></radialGradient>
          <radialGradient id="cfColosse" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#f4dcb0"/><stop offset=".55" stop-color="#c89a6a"/><stop offset="1" stop-color="#5a3a2a"/></radialGradient>
          <radialGradient id="cfLune" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="#e6e0ff"/><stop offset="1" stop-color="#6a5ab0"/></radialGradient>
          <radialGradient id="cfCri"><stop offset="0" stop-color="#a99bff" stop-opacity=".7"/><stop offset="1" stop-color="#8f7dff" stop-opacity="0"/></radialGradient>
          <linearGradient id="cfHorizon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a5b" stop-opacity="0"/><stop offset="1" stop-color="#ff8a5b" stop-opacity=".28"/></linearGradient>
          <linearGradient id="cfFalaise" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a1c1c"/><stop offset="1" stop-color="#3e2620"/></linearGradient>
          <clipPath id="cfBandes"><circle cx="870" cy="104" r="58"/></clipPath>
          <radialGradient id="cfBaseHalo"><stop offset="0" stop-color="#ffb547" stop-opacity=".45"/><stop offset="1" stop-color="#ffb547" stop-opacity="0"/></radialGradient>
          <linearGradient id="cfFilante" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></linearGradient>
          <radialGradient id="cfg"><stop offset="0" stop-color="#5cc8f0" stop-opacity=".6"/><stop offset="1" stop-color="#5cc8f0" stop-opacity="0"/></radialGradient>
        </defs>
        <rect x="-2000" y="-1500" width="5000" height="3500" fill="url(#cfc)"/>
        <g class="cf-neb a"><ellipse cx="420" cy="150" rx="420" ry="150" fill="url(#cfNeb1)" transform="rotate(-12 420 150)"/></g>
        <g class="cf-neb b"><ellipse cx="690" cy="250" rx="300" ry="110" fill="url(#cfNeb2)" transform="rotate(8 690 250)"/></g>
        <g class="cf-neb c"><ellipse cx="130" cy="330" rx="320" ry="140" fill="url(#cfNeb3)"/></g>
        <path d="M-200 300 C 150 180, 420 150, 700 90 S 1100 10, 1300 -40" fill="none" stroke="#c3b8ff" stroke-opacity=".06" stroke-width="70"/>
        ${etoiles}
        <g class="cf-filante" style="--x:120px;--y:40px;animation-delay:2s"><rect x="300" y="40" width="90" height="1.6" rx=".8" fill="url(#cfFilante)" transform="rotate(18 390 40)"/></g>
        <g class="cf-filante" style="--x:140px;--y:46px;animation-delay:9.5s"><rect x="620" y="20" width="110" height="1.6" rx=".8" fill="url(#cfFilante)" transform="rotate(18 730 20)"/></g>
        <g class="cf-satellite"><rect x="-6" y="-1.5" width="4" height="3" fill="#9fb3aa"/><rect x="-2" y="-2.5" width="4" height="5" fill="#dbe7e1"/><rect x="2" y="-1.5" width="4" height="3" fill="#9fb3aa"/><circle class="cf-clig" cx="0" cy="0" r="1" fill="#46e0a0"/></g>
        <g class="cf-lune"><circle cx="232" cy="74" r="14" fill="url(#cfLune)"/><circle cx="237" cy="70" r="14" fill="#03050d" opacity=".25"/></g>
        <g>
          <ellipse cx="870" cy="104" rx="118" ry="24" fill="none" stroke="#f0dcbe" stroke-opacity=".28" stroke-width="7" transform="rotate(-14 870 104)"/>
          <circle cx="870" cy="104" r="58" fill="url(#cfColosse)"/>
          <g clip-path="url(#cfBandes)" opacity=".35" class="cf-bandes"><path d="M800 84 Q870 74 940 88 M806 106 Q870 98 936 112 M814 128 Q870 122 930 134" stroke="#7a4e32" stroke-width="7" fill="none"/></g>
          <path d="M752 133 A118 24 -14 0 0 988 75" fill="none" stroke="#f0dcbe" stroke-opacity=".55" stroke-width="4" transform="rotate(0)"/>
          <circle cx="870" cy="104" r="66" fill="none" stroke="#f4dcb0" stroke-opacity=".08" stroke-width="10"/>
        </g>
        <rect x="-2000" y="380" width="5000" height="120" fill="url(#cfHorizon)"/>
        <path d="${crete(440, 120, 38, 12)}" fill="#22173a" opacity=".85"/>
        <path d="${crete(458, 60, 22, 13)}" fill="#2c1a30"/>
        <path d="${mesas()}" fill="#3a2024"/>
        <path d="${mesas()}" fill="none" stroke="#7a3e2c" stroke-width="1.5" stroke-opacity=".6" transform="translate(0 0)"/>
        ${pylones}
        <path d="M-2000 2000 L-2000 380 L-60 380 L10 372 L70 384 L150 380 L196 392 L214 440 L232 470 L300 474 Q420 470 520 492 T760 486 T1000 498 Q1300 490 3000 500 L3000 2000Z" fill="#1d1418"/>
        <path d="M-2000 380 L-60 380 L10 372 L70 384 L150 380 L196 392" fill="none" stroke="#a5603a" stroke-width="2.5" stroke-opacity=".8"/>
        <path d="M214 440 L232 470 L300 474 Q420 470 520 492 T760 486 T1000 498 Q1300 490 3000 500" fill="none" stroke="#a5603a" stroke-width="2" stroke-opacity=".55"/>
        <path d="M-2000 2000 L-2000 386 L196 392 L214 440 L180 560 L160 2000Z" fill="url(#cfFalaise)"/>
        <path d="M60 420 L120 410 M30 470 L140 455 M90 520 L170 505" stroke="#4a2c22" stroke-width="3" stroke-linecap="round" opacity=".7"/>
        <path d="M214 470 L234 474 L250 472 L276 476 L300 474 L318 480 L306 500 L312 520 L296 545 L300 600 L236 600 L242 552 L226 528 L232 506 L220 490Z" fill="#120c10"/>
        <path d="M220 490 L232 506 L226 528 L242 552 L236 600 M318 480 L306 500 L312 520 L296 545 L300 600" fill="none" stroke="#6a3a28" stroke-width="2" stroke-opacity=".8"/>
        <ellipse cx="268" cy="560" rx="26" ry="14" fill="url(#cfCri)" opacity=".5"/>
        ${cristaux}
        <g class="cf-poussieres">${[...Array(14)].map((_, i) => `<circle cx="${(rnd(i, 21) * 1100 - 50).toFixed(0)}" cy="${(470 + rnd(i, 22) * 40).toFixed(0)}" r="${(0.8 + rnd(i, 23) * 1.2).toFixed(1)}" fill="#ffb58a" style="animation-delay:${(rnd(i, 24) * 9).toFixed(1)}s;animation-duration:${(7 + rnd(i, 25) * 6).toFixed(1)}s"/>`).join('')}</g>
        <rect x="-2000" y="560" width="5000" height="1500" fill="#1d1418"/>`;
    }
    function carte(o = {}) {
      mode = 'carte'; W = null; seq = null; root.classList.add('carte');
      Object.assign(R.cine, { bandes: 0, fondu: 0, passer: 0, sous: null, titre: null, aidePasser: 0 });
      PF.musique('confins');
      const N = noeuds();
      selCarte = Math.max(0, Math.min(selCarte, N.length - 1));
      const base = { x: 92, y: 380 };
      const pts = [base].concat(N);
      const chemin = pts.map((p, i) => (i ? 'L' : 'M') + p.x + ' ' + p.y).join(' ');
      let ouverts = 0; while (ouverts < N.length && N[ouverts].etat === 'ouvert') ouverts++;
      const cheminOuvert = pts.slice(0, ouverts + 1).map((p, i) => (i ? 'L' : 'M') + p.x + ' ' + p.y).join(' ');
      let svg = `<svg class="cf-carte ${o.revele ? 'revele' : ''} ${o.brille ? 'brille' : ''}" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid meet" aria-label="Carte des Confins">
        ${decorCarte()}
        <path d="${chemin}" fill="none" stroke="#4d6158" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>
        <path class="cf-chemin" d="${cheminOuvert}" fill="none" stroke="#ffb547" stroke-width="4" stroke-dasharray="10 8" stroke-linecap="round"/>
        <g class="cf-base" transform="translate(${base.x} ${base.y})" role="button" tabindex="0" aria-label="Retour à la base de Muski">
          <circle class="cf-base-halo" cx="-8" cy="-22" r="48" fill="url(#cfBaseHalo)"/>
          <g class="cf-fumee"><circle cx="-26" cy="-34" r="4"/><circle cx="-26" cy="-34" r="4"/><circle cx="-26" cy="-34" r="4"/></g>
          <rect x="-34" y="-30" width="22" height="30" fill="#1f2a28" stroke="#4d6158"/><rect x="-28" y="-36" width="5" height="7" fill="#1f2a28" stroke="#4d6158"/>
          <rect class="cf-fenetre" x="-30" y="-24" width="6" height="5" fill="#ffb547"/><rect class="cf-fenetre f2" x="-21" y="-24" width="6" height="5" fill="#ffb547"/>
          <path d="M-4 0 V-46 L4 -56 L12 -46 V0Z" fill="#2f433b" stroke="#9fb3aa"/><rect x="1" y="-40" width="6" height="6" rx="3" fill="#5cc8f0" opacity=".7"/>
          <circle class="cf-clig" cx="4" cy="-59" r="2.4" fill="#ff5d5d"/>
          <rect x="-46" y="-4" width="70" height="6" fill="#3a3024"/>
          <text y="24" text-anchor="middle" class="cf-tx">BASE DE MUSKI</text>
          <text y="38" text-anchor="middle" class="cf-tx dim cf-base-retour">↩ RETOUR</text></g>`;
      N.forEach((n, k) => {
        const r = n.def ? (PF.etoilesDe(n.def), PF.resultat(n.def.id)) : null, ouvert = n.etat === 'ouvert', m7 = !!n.m.cache;
        const bord = ouvert ? n.m.c : '#33424a';
        svg += `<g class="cf-noeud ${ouvert ? 'ouvert' : 'ferme'} ${m7 ? 'glitch' : ''} ${k === 0 ? 'premier' : ''}" data-n="${k}" transform="translate(${n.x} ${n.y})" tabindex="-1">
          <circle class="cf-halo" r="44" fill="url(#cfg)"/>
          <circle r="24" fill="${ouvert ? '#1b2622' : '#10161c'}" stroke="${bord}" stroke-width="3"/>
          ${n.etat === 'verrou' ? `<path d="M-7 -2v-5a7 7 0 0 1 14 0v5" fill="none" stroke="#4d6158" stroke-width="3"/><rect x="-10" y="-3" width="20" height="14" rx="3" fill="#4d6158"/>`
            : `<text y="7" text-anchor="middle" class="cf-num" ${ouvert ? '' : 'style="fill:#4d6158"'}>${n.m.code}</text>`}
          <text y="44" text-anchor="middle" class="cf-tx">${esc(n.m.code + ' · ' + n.m.monde.toUpperCase())}</text>
          ${m7 && save.annonceVue ? '<text x="22" y="-16" text-anchor="middle" class="cf-flocon">❄</text>' : ''}
          ${ouvert && r ? `<text y="62" text-anchor="middle" class="cf-et-svg">${[0, 1, 2].map(i => i < r.etoiles ? '★' : '☆').join(' ')}</text>`
            : `<text y="60" text-anchor="middle" class="cf-tx dim">${n.etat === 'bientot' ? 'BIENTÔT' : 'VERROUILLÉ'}</text>`}
        </g>`;
      });
      svg += (PF.ecranVolantSVG ? PF.ecranVolantSVG() : '') + `<g id="cf-muski"><g class="cf-mk"><use href="#muski" x="-17" y="-34" width="34" height="34"/></g><g class="cf-mk-fx"></g></g></svg>`;
      ecran.innerHTML = F.B.cine(svg, 'carte') + `<div class="cf-titre-carte"><b>LES CONFINS</b><span>la route des balises · de Garock à l’Arche</span></div><div id="cf-fiche"></div>`;
      const bz = ecran.querySelector('.cf-base');
      if (bz) { bz.addEventListener('click', () => { PF.son('click'); fermer(); }); bz.addEventListener('keydown', e => { if (e.key === 'Enter') fermer(); }); }
      ecran.querySelectorAll('.cf-noeud').forEach(g => g.addEventListener('click', () => { const k = +g.dataset.n; if (k === selCarte && N[k].etat === 'ouvert') jouer(N[k].def); else choisir(k); }));
      const ev = ecran.querySelector('.cf-volant'); if (ev && PF.infini) ev.addEventListener('click', () => { PF.son('click'); lancerInfini(); });
      if (o.revele) setTimeout(() => PF.son('pfBorne'), 900);
      choisir(selCarte, true);
    }
    /* Test Confins 2 : sur la carte, Muski fait l'animation du monde où il se trouve (froid en M5, chaud en M4…). style.css : .cf-mk.w-M1 … */
    const FX_CARTE = {
      M1: '<circle class="p1" cx="-20" cy="-20" r="1.6" fill="#be6e3c"/><circle class="p2" cx="-24" cy="-12" r="1.2" fill="#be6e3c"/>',
      M2: '<path class="et1" d="M-16 -42h6M-13 -45v6" stroke="#e8f4ff" stroke-width="1.2"/><path class="et2" d="M12 -46h6M15 -49v6" stroke="#e8f4ff" stroke-width="1.2"/>',
      M3: '<circle class="sa1" cx="-6" cy="-14" r="1.3" fill="#d9a05a"/><circle class="sa2" cx="4" cy="-18" r="1.3" fill="#d9a05a"/><circle class="sa3" cx="9" cy="-12" r="1.3" fill="#d9a05a"/>',
      M4: '<path class="go1" d="M-13 -26q2.5 4 0 6q-2.5 -2 0 -6z" fill="#9fd8ff"/><path class="go2" d="M13 -28q2.5 4 0 6q-2.5 -2 0 -6z" fill="#9fd8ff"/>',
      M5: '<circle class="bu" cx="14" cy="-16" r="3" fill="#fff"/><path class="fl1" d="M-18 -44l2 2m0 -2l-2 2" stroke="#e8f6ff"/><path class="fl2" d="M16 -48l2 2m0 -2l-2 2" stroke="#e8f6ff"/>',
      M6: '<g class="ve"><circle cx="11" cy="-38" r="1.6" fill="#ffd166"/><circle cx="-11" cy="-38" r="1.6" fill="#9fd8ff"/><circle cx="0" cy="-42" r="1.6" fill="#ffd166"/></g>',
      M7: '<text class="z1" x="12" y="-36" font-size="9" fill="#ff7ac6">z</text><text class="z2" x="17" y="-44" font-size="7" fill="#ff7ac6">z</text>'
    };
    function reposCarte(mk, code) {
      const g = mk.querySelector('.cf-mk'), f = mk.querySelector('.cf-mk-fx'); if (!g || !f) return;
      g.setAttribute('class', 'cf-mk w-' + code); f.setAttribute('class', 'cf-mk-fx w-' + code); f.innerHTML = FX_CARTE[code] || '';
    }
    function choisir(k, sansSon) {
      const N = noeuds();
      selCarte = (k + N.length) % N.length;
      if (!sansSon) PF.son('click');
      const n = N[selCarte], m = n.m;
      ecran.querySelectorAll('.cf-noeud').forEach(g => g.classList.toggle('sel', +g.dataset.n === selCarte));
      const mk = ecran.querySelector('#cf-muski'); if (mk) { mk.setAttribute('transform', `translate(${n.x} ${n.y - 30})`); reposCarte(mk, m.code); }
      const fiche = ecran.querySelector('#cf-fiche');
      const bts = [];
      const tete = `<div class="cf-k" style="color:${m.c}">${esc(m.code)} · ${esc(m.monde)}</div><h2>${esc(n.def ? n.def.nom : m.nom)}</h2>`;
      let html;
      if (n.etat === 'bientot') html = `${tete}<p class="cf-mut">Bientôt. Muski n’a pas encore trouvé le chemin.</p>`;
      else if (n.etat === 'verrou') html = `${tete}<p class="cf-mut">La balise est éteinte. Termine ${esc(PF.MONDES[n.i - 1].code)} · ${esc(PF.MONDES[n.i - 1].monde)} pour la rallumer.</p>`;
      else {
        const d = n.def, r = PF.resultat(d.id);
        html = `${tete}<p class="cf-mut">${esc(d.resume || '')}</p>
          <div class="cf-etoiles">${etoilesHTML(PF.etoilesDe(d))}</div>
          <dl class="cf-dl"><dt>Meilleur temps</dt><dd>${r.temps != null ? PF.fmt(r.temps) : '–'}</dd><dt>Temps objectif</dt><dd>${PF.fmtCourt(d.tempsObjectif)}</dd>
          <dt>Éclats du Signal</dt><dd>${r.eclats.map(x => `<i class="cf-ec ${x ? 'on' : ''}"></i>`).join('')} ${r.eclats.filter(Boolean).length} / 3</dd><dt>Sans dégât</dt><dd>${r.sansDegat ? 'oui' : '–'}</dd></dl>
          <p class="cf-mini">${butsHTML(d, r)}</p>`;
        bts.push({ label: 'Jouer', principal: true, act: () => jouer(d) });
      }
      // la course sans fin s'ouvre seulement par le petit écran qui vole ; « Revoir l'intro » seulement sur M1
      if (n.i === 0) bts.push({ label: 'Revoir l’intro', act: () => jouerIntro() });
      if (m.code === 'M7' && save.outroVue) bts.push({ label: 'Revoir l’outro', act: () => jouerOutro({}) });
      bts.push({ label: 'Commandes', act: () => aide(() => carte()) }, { label: 'Retour à la base', act: () => fermer() });
      fiche.innerHTML = `${html}<div class="cf-btns">${bts.map((b, i) => `<button type="button" class="cf-btn ${b.principal ? 'p' : ''}" data-i="${i}">${b.label}</button>`).join('')}</div><p class="cf-mini">← → choisir · Entrée jouer · Échap retour à la base</p>`;
      menu = { boutons: bts, i: 0, retour: fermer };
      fiche.querySelectorAll('.cf-btn').forEach(el => { el.addEventListener('click', () => { PF.son('click'); bts[+el.dataset.i].act(); }); el.addEventListener('mouseenter', () => { menu.i = +el.dataset.i; marque(); }); });
      marque();
    }

    /* ---------- la course sans fin (infini.js), dans le petit écran qui vole : il prend toute la place, puis rend la carte ---------- */
    function lancerInfini() {
      if (!PF.infini) return;
      mode = 'infini'; W = null; seq = null; vider(); root.classList.remove('carte');
      PF.infini.ouvrir(root, { fin: () => { if (PF.on) carte(); } });
    }

    /* ---------- aide : les touches ---------- */
    const AIDE = `<h2>Commandes</h2><table class="cf-aide">
      <tr><th>Se déplacer</th><td><kbd>←</kbd> <kbd>→</kbd> ou <kbd>Q</kbd> <kbd>D</kbd></td><td>stick ou croix</td></tr>
      <tr><th>Sauter</th><td><kbd>↑</kbd> <kbd>Z</kbd> <kbd>W</kbd> · appui long = plus haut</td><td>A</td></tr>
      <tr><th>Descendre d’une passerelle</th><td><kbd>↓</kbd> ou <kbd>S</kbd> + saut</td><td>bas + A</td></tr>
      <tr><th>Pouvoir</th><td><kbd>Espace</kbd> · réacteur : poussée, aussi en l’air · arc à souder : tir</td><td>B, X, Y ou gâchettes</td></tr>
      <tr><th>Pause</th><td><kbd>Échap</kbd> <kbd>P</kbd></td><td>Start</td></tr>
      <tr><th>Couper le son</th><td><kbd>M</kbd></td><td></td></tr></table>
      <p class="cf-mini">Un seul pouvoir à la fois : prendre le réacteur ou l’arc remplace l’autre (leurs socles restent, on peut revenir changer). Le Turbo et le blindage s’ajoutent. Un coup sans blindage = retour à la dernière borne. Saute sur les ennemis pour les écraser.</p>`;
    function aide(retour) { mode = 'aide'; panneau(AIDE, [{ label: 'Retour', principal: true, act: retour }], { retour, cls: 'large' }); }

    /* ---------- niveau ---------- */
    /* Test Confins 2 (« les mini cinématiques doivent se jouer dès l'entrée dans le monde ; les commandes à l'ouverture, c'est très peu
       immersif ») : entrer dans un niveau (carte, Rejouer, scénario du niveau entier) lance tout de suite la sortie de la balise
       (PF.ARRIVEE), à chaque entrée ; plus de panneau avec les commandes (elles restent sur la carte et dans la pause).
       o.prep : seulement préparer le monde (Recommencer, boss seul, salle d'essai, outils de test), sans rien lancer. */
    function jouer(d, o = {}) {
      def = d; mode = 'pret'; root.classList.remove('carte');
      const r = PF.resultat(d.id);
      W = PF.creerMonde(d, { dejaEclats: r.eclats.slice() }); R.reset(W); R.hud = true; R.son = true;
      Object.assign(R.cine, { bandes: 0, fondu: 0, passer: 0, sous: null, titre: null, aidePasser: 0 });
      W.chrono = false; finSeqLancee = false;
      PF.musique(d.musique || 'faille');
      if (!o.prep) { partir({ cine: true }); return; }
      if (o.prep === 'muet') return;
      panneau(`<div class="cf-k">${esc(PF.mondeDe(d) ? PF.mondeDe(d).code + ' · ' + PF.mondeDe(d).monde : 'Hors carte')}</div><h2>${esc(d.nom)}</h2><p class="cf-mut">${esc(d.resume || '')}</p>
        <dl class="cf-dl"><dt>Ton record</dt><dd>${r.temps != null ? PF.fmt(r.temps) : '–'}</dd></dl>
        ${r.essais ? '' : AIDE.replace('<h2>Commandes</h2>', '<h3>Commandes</h3>')}`,
        [{ label: 'C’est parti', principal: true, act: partir }, { label: 'Retour à la carte', act: () => carte() }], { retour: () => carte(), cls: r.essais ? '' : 'large', voile: true });
    }
    /* Départ. À chaque entrée dans le niveau (o.cine, test Confins 2), Muski sort de la balise d'arrivée (PF.ARRIVEE, environ 4,5 s,
       passable en maintenant Entrée / Échap) ; le chrono ne part qu'après. « Recommencer » (pause) repart tout de suite. */
    function partir(o = {}) {
      vider(); acc = 0;
      const r = PF.resultat(def.id), cine = (o.cine || !r.essais) && !o.direct;
      r.essais++; PF.ecrire();
      if (cine && PF.ARRIVEE) {
        mode = 'arrivee'; W.chrono = false;
        seq = PF.Sequence(PF.ARRIVEE(W, def), { W, R, fin: () => { seq = null; W.p.cache = false; Object.assign(R.cine, { bandes: 0, passer: 0, titre: null, sous: null }); R.camScript = null; mode = 'jeu'; W.chrono = true; PF.son('pfPret'); } });
        return;
      }
      mode = 'jeu'; W.chrono = true; PF.son('pfPret');
    }
    function recommencer() { jouer(def, { prep: 'muet' }); partir({ direct: true }); }
    function pause() {
      if (mode !== 'jeu') return;
      mode = 'pause'; PF.son('click');
      panneau(`<h2>Pause</h2><p class="cf-mut">${esc(def.nom)} · ${PF.fmt(W.t)}</p>`,
        [{ label: 'Reprendre', principal: true, act: reprendre }, { label: 'Recommencer', act: recommencer }, { label: 'Commandes', act: () => aide(() => { mode = 'jeu'; pause(); }) }, { label: 'Retour à la carte', act: () => carte() }],
        { retour: reprendre });
    }
    function reprendre() { vider(); mode = 'jeu'; acc = 0; last = performance.now(); }

    /* ---------- fin de niveau ---------- */
    function finNiveau() {
      mode = 'finSeq'; finSeqLancee = true;
      const b = W.ents.find(e => e.type === 'balise');
      seq = PF.Sequence(PF.FIN_NIVEAU(b, def), { W, R, fin: () => { seq = null; bilan(); } });
    }
    function bilan() {
      mode = 'fin';
      const r = PF.resultat(def.id), t = W.t, dg = W.st.degats;
      const avant = { etoiles: PF.etoilesDe(def), temps: r.temps };
      r.fini = true; const record = r.temps == null || t < r.temps; if (record) r.temps = t;
      r.eclats = r.eclats.map((x, i) => x || W.st.eclats[i] ? 1 : 0); if (dg === 0) r.sansDegat = true;
      const et = PF.etoilesDe(def), gagnees = Math.max(0, et - avant.etoiles);
      PF.ecrire();
      const nE = W.st.eclats.filter(Boolean).length;
      // après le premier Brouillon : l'outro ; les 21 étoiles (une fois, après l'outro ou avec elle) : l'annonce
      const outro = def.monde === 'M7' && !save.outroVue, annonce = !save.annonceVue && (outro || save.bonusFroid) && PF.toutParfait();
      const suite = outro ? () => jouerOutro({ annonce }) : annonce ? () => jouerAnnonce() : null;
      const conseil = et === 3 ? (gagnees ? 'Trois étoiles. Muski est impressionné (il le cache mal).' : 'Déjà trois étoiles ici.') : gagnees ? `${gagnees === 1 ? 'Une étoile de plus' : gagnees + ' étoiles de plus'}, gardée${gagnees > 1 ? 's' : ''} pour toujours.` : 'Chaque étoile gagnée est gardée pour toujours.';
      panneau(`<div class="cf-k">Niveau terminé</div><h2>${esc(def.nom)}</h2>
        <div class="cf-etoiles grand anim">${etoilesHTML(et, 'pop')}</div>
        <p class="cf-mini">${butsHTML(def, r)}</p>
        <dl class="cf-dl"><dt>Temps</dt><dd class="${t <= def.tempsObjectif ? 'ok' : 'ko'}">${PF.fmt(t)} <small>objectif ${PF.fmtCourt(def.tempsObjectif)}</small></dd>
        <dt>Dégâts subis</dt><dd class="${dg ? 'ko' : 'ok'}">${dg ? dg + ' coup' + (dg > 1 ? 's' : '') : 'aucun'}</dd>
        <dt>Éclats du Signal</dt><dd>${W.st.eclats.map(x => `<i class="cf-ec ${x ? 'on' : ''}"></i>`).join('')} ${nE} / 3</dd>
        <dt>Meilleur temps</dt><dd>${PF.fmt(r.temps)}${record && avant.temps != null ? ' <b class="cf-rec">nouveau record !</b>' : ''}</dd></dl>
        <p class="cf-mini">${esc(conseil)} Les étoiles ne changent rien à la base : c’est juste pour le défi.</p>`,
        suite ? [{ label: 'Continuer', principal: true, act: suite }] : [{ label: 'Rejouer', principal: true, act: () => jouer(def) }, { label: 'Retour à la carte', act: () => carte() }], { retour: suite || (() => carte()), cls: 'fin' });
      for (let i = 0; i < Math.max(1, gagnees); i++) setTimeout(() => PF.on && PF.son('pfEtoile'), 450 + i * 420);
    }

    /* ---------- boucle ---------- */
    function boucle(now) {
      if (!PF.on) return;
      raf = requestAnimationFrame(boucle);
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (mode === 'infini') return; // la course sans fin a sa propre boucle (et lit la manette lui-même)
      const gp = PF.manette();
      for (const k of ['g', 'd', 'h', 'b', 'ok', 'pause']) if (gp.pressed[k]) action(k);
      if (gp.pressed.pouvoir && mode !== 'jeu' && mode !== 'carte') action('pause');
      if (!W) return;
      if (mode === 'jeu' || mode === 'intro' || mode === 'outro' || mode === 'finSeq' || mode === 'pret' || mode === 'arrivee') {
        if (mode !== 'pret') { // (l'outro passe aussi par ici : même boucle que l'intro)
          acc += dt; let n = 0;
          const inp = PF.lire(gp.g);
          while (acc >= DT && n++ < 14) { PF.pas(W, inp); acc -= DT; }
          if (n >= 14) acc = 0;
        }
        if (seq) {
          seq.maj(dt);
          const tient = PF.tenu('passer') || PF.tenu('ok') || gp.g.ok || gp.g.pause;
          if ((mode === 'intro' || mode === 'outro') && seq && seq.t > 2) R.cine.aidePasser = 1;
          if (seq && (mode === 'intro' || mode === 'finSeq' || mode === 'arrivee' || (mode === 'outro' && seq.t > 2)) && seq.t > 0.4) { R.cine.passer = tient ? R.cine.passer + dt / 0.8 : Math.max(0, R.cine.passer - dt * 2); if (R.cine.passer >= 1) { R.cine.passer = 0; seq.passer(); } }
        }
        if (mode === 'jeu' && W.fini && !finSeqLancee) finNiveau();
      }
      if (W) { R.maj(mode === 'pause' || mode === 'aide' ? 0 : dt, W); R.dessiner(W); }
    }

    function fermer() {
      if (!PF.on) return;
      PF.on = false; cancelAnimationFrame(raf); stop();
      removeEventListener('resize', onResize);
      root.classList.remove('ouvert'); if (app) app.classList.remove('glisse-confins'); // retour : la base revient par la gauche
      setTimeout(() => root.remove(), 700);
      PF.musique('usine');
      if (opts.onFin) opts.onFin();
    }
    PF.fermer = fermer;
    PF._etat = () => ({ mode, W, R, seq, def }); // aide au test
    PF._jouer = id => jouer(PF.trouve(id), { prep: true });
    PF._partir = () => partir();

    /* Scénarios de test (?scenario=…) : confins-tout (carte entière, géré par la sauvegarde), confins-m1 (écran
       « prêt » puis arrivée), confins-m1-boss (devant le Gardien), confins-m1-pouvoir (salle d'essai), confins-infini. */
    function scenario(sc) {
      if (sc === 'confins-infini' && PF.infini) { carte(); lancerInfini(); return true; }
      // confins-outro : l'outro seule · confins-outro-parfait : avec les 21 étoiles (donc l'annonce) · confins-annonce : l'annonce seule
      if (/^confins-(outro|outro-parfait|annonce)$/.test(sc)) {
        if (sc !== 'confins-outro') PF.NIVEAUX.forEach(d => Object.assign(PF.resultat(d.id), { fini: true, etoiles: 3, eclats: [1, 1, 1], temps: d.tempsObjectif - 1 }));
        if (sc === 'confins-annonce') { save.outroVue = true; save.bonusFroid = true; }
        save.tout = true; carte();
        if (sc === 'confins-annonce') jouerAnnonce(); else jouerOutro({ annonce: sc === 'confins-outro-parfait' });
        return true;
      }
      const m = sc.match(/^confins-(m\d)(?:-(boss|pouvoir))?$/i); if (!m) return false;
      const mo = PF.MONDES.find(x => x.code === m[1].toUpperCase()), d = mo && PF.niveauDu(mo); if (!d) return false;
      carte();
      if (!m[2]) { jouer(d); return true; }
      if (m[2] === 'pouvoir') { jouer(PF.salleEssai(d), { prep: 'muet' }); partir({ direct: true }); return true; }
      const b = d.test && d.test.boss; jouer(d, { prep: 'muet' });
      if (b) { const p = W.p; p.x = (b.x + 0.5) * T - p.w / 2; p.y = (b.y + 1) * T - p.h; W.cp = { x: p.x + p.w / 2, y: p.y + p.h, id: 'test' }; p.pouvoir = b.pouvoir || null; R.reset(W); }
      partir({ direct: true }); return true;
    }

    raf = requestAnimationFrame(boucle);
    if (opts.intro || !save.introVue) jouerIntro(); else if (!(opts.scenario && scenario(opts.scenario))) carte();
  };
})(window.F);
