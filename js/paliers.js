/* Fuski · paliers de fusée (concept #paliers-fusee du dossier, lot P0 : le cadre).
   Trois classes après la petite fusée (Mk I) : Mk II fusée légère, Mk III fusée guidée, Mk IV grosse fusée.
   Chaque palier = 2 minerais + 3 machines → 1 matériau → 4 pièces. Ouvert par un tronçon du pas de tir.
   Aucun monde n'est fermé : la classe est seulement conseillée (jauge de confiance au lancement).
   F.PAL_PRETS dit jusqu'à quel palier le contenu est codé : P0 = 1 (tout est visible mais grisé),
   P1 → 2, P2 → 3, P3 → 4. Chargé juste après data.js. */
(function (F) {
  F.PAL_PRETS = 4; // lots P1 à P3 : les trois paliers sont jouables
  F.PAL = {
    2: { mk: 'Mk II', nom: 'la fusée légère', seg: 3, mat: 'alliage', c: '#9fd3ff' },
    3: { mk: 'Mk III', nom: 'la fusée guidée', seg: 4, mat: 'puce', c: '#7be08a' },
    4: { mk: 'Mk IV', nom: 'la grosse fusée', seg: 5, mat: 'superalliage', c: '#d6a8ff' }
  };
  F.PAL_IDS = [2, 3, 4];
  // seg = nombre de tronçons du pas de tir terminés (3 = Portique, 4 = Réservoirs, 5 = Tour haute)
  F.palOpen = (S, k) => !k || k <= 1 || (k <= F.PAL_PRETS && !!S && !!S.chantier && S.chantier.i >= F.PAL[k].seg);
  F.palMsg = k => (k <= F.PAL_PRETS
    ? `Palier ${F.PAL[k].mk} : termine ${F.CHANTIER[F.PAL[k].seg - 1].le} du pas de tir.`
    : `Palier ${F.PAL[k].mk} (${F.PAL[k].nom}) : en préparation, il arrive dans une prochaine version.`);

  /* Matières : 2 minerais, 2 produits, 1 matériau par palier. Rangées dans des cuves enterrées sous les silos. */
  const RES = {
    bauxite: ['Bauxite', 'BAU', '#c46a4a', 2], dolomie: ['Dolomie', 'DOL', '#d8cfc0', 2], aluminium: ['Aluminium', 'AL', '#cfd8e6', 2], magnesium: ['Magnésium', 'MG', '#eef3f6', 2], alliage: ['Alliage léger', 'ALL', '#9fd3ff', 2],
    cassiterite: ['Cassitérite', 'CAS', '#8a7262', 3], quartz: ['Quartz', 'QZ', '#f0f4ff', 3], etain: ['Étain', 'SN', '#a9b4bd', 3], silicium: ['Silicium', 'SI', '#7d8aa0', 3], puce: ['Puce', 'PUCE', '#7be08a', 3],
    garnierite: ['Garniérite', 'GAR', '#5fae7a', 4], terres: ['Terres rares', 'TR', '#b7e05f', 4], nickel: ['Nickel', 'NI', '#b9c2a8', 4], neodyme: ['Néodyme', 'ND', '#c9b0ff', 4], superalliage: ['Superalliage', 'SUP', '#d6a8ff', 4]
  };
  Object.entries(RES).forEach(([k, [n, s, c, pal]]) => { F.RES[k] = { n, s, c, pal }; });
  F.CUVES = Object.keys(RES);
  F.cuvesOf = k => F.CUVES.filter(x => F.RES[x].pal === k);
  F.STOCK = F.SILOS.concat(F.CUVES); // tout ce qui se range (silos + cuves)

  F.ROWS_MK1 = F.LAYERS.length; // couches du jeu de base (7)
  /* Deux couches sous la roche chaude, une par grand palier. */
  F.LAYERS.push({ d: -110, n: 'Grotte de cristal', c: '#1d2236', pal: 3, say: 'Le monte-charge débouche dans une grotte de cristal, à −110 m. Tout brille. Et il fait 63 °C : nos machines vont souffler.' },
    { d: -130, n: 'Cœur magnétique', c: '#2a1f33', pal: 4, say: 'Le Cœur magnétique, à −130 m. Mes pinces collent aux parois et il fait 70 °C. Le plus profond qu’on ira jamais.' });
  F.ROWS = F.LAYERS.length;
  F.PALIER_RES.push('quartz', 'terres');
  F.PALIER_N.push(50, 60);
  F.layerLock = (S, r) => { const p = F.LAYERS[r] && F.LAYERS[r].pal; return p && !F.palOpen(S, p) ? F.palMsg(p) : ''; };

  /* Veines : la bauxite et la dolomie en troisième veine dans des couches connues, le reste dans les nouvelles couches. */
  [['bauxite', 2], ['dolomie', 2], ['cassiterite', 3], ['quartz', 3], ['garnierite', 4], ['terres', 4]].forEach(([k, pal]) => { F.VEIN[k] = { n: F.RES[k].n, out: k, c: F.RES[k].c, pal }; });
  // retours du test des paliers (tour 3) : plus de veines, pour laisser le choix au joueur.
  // Chaque minerai a deux veines de 2 ou 3 cases : Mk II dans deux couches connues (près et au frais, ou plus bas),
  // Mk III et Mk IV deux fois dans leur couche. Une ligne = une veine.
  F.VEINS_TIER = [[1, 'bauxite'], [2, 'dolomie'], [3, 'bauxite'], [0, 'dolomie'],
    [7, 'cassiterite'], [7, 'quartz'], [7, 'cassiterite'], [7, 'quartz'],
    [8, 'garnierite'], [8, 'terres'], [8, 'garnierite'], [8, 'terres']];
  const veinLock0 = F.veinLock;
  F.veinLock = (S, v) => { const V = F.VEIN[v]; return V && V.pal && !F.palOpen(S, V.pal) ? F.palMsg(V.pal) : veinLock0(S, v); };
  // place les veines des paliers sur une grille (nouvelle partie, ou couches ajoutées à une partie en cours) ; un tirage à part
  // pour ne pas changer la place des veines du Mk I (le robot d'équilibrage et les scénarios en dépendent)
  F.placeTierVeins = (g, seed) => {
    const rnd = F.rng((seed || 1) * 31 + 11), at = (r, c) => g[r * F.COLS + c];
    const runs = (r, t) => g.filter(c => c.r === r && c.v === t && !(c.c > 0 && at(r, c.c - 1).v === t)).length; // veines déjà là
    const want = {};
    F.VEINS_TIER.forEach(([r, t]) => {
      const key = r + t; want[key] = (want[key] || 0) + 1;
      if (runs(r, t) >= want[key]) return;
      const used = new Set([0]);
      g.forEach(c => { if (c.r === r && (c.v || c.dug || c.m)) used.add(c.c); });
      const deep = r >= F.ROWS_MK1, c0 = r === 0 ? 5 : 1; // à −10 m, loin du puits : les premières galeries du début restent libres
      const len0 = deep ? 2 : 2 + Math.floor(rnd() * 2);
      // une case vide autour de la veine ; si la couche est trop pleine (ou dans les couches des paliers), elle peut toucher
      // une veine d'un autre minerai, jamais une du même (sinon les deux n'en feraient qu'une)
      const ok = (s, len, strict) => { for (let j = s - 1; j <= s + len; j++) { const inside = j >= s && j < s + len; if (used.has(j) && (inside || strict || (j > 0 && j < F.COLS && at(r, j).v === t))) return false; } return true; };
      for (const [len, strict] of [[len0, !deep], [2, !deep], [2, false]]) {
        const starts = []; for (let s = c0; s + len <= F.COLS; s++) if (ok(s, len, strict)) starts.push(s);
        if (!starts.length) continue;
        const start = starts[Math.floor(rnd() * starts.length)];
        for (let j = start; j < start + len; j++) at(r, j).v = t;
        return;
      }
      // plus de roche intacte (partie avancée) : la veine apparaît dans une galerie vide, qui s'éboule et sera à recreuser
      const empty = g.filter(c => c.r === r && c.c >= c0 && c.dug && !c.v && !c.m);
      if (!empty.length) return;
      const c = empty[Math.floor(rnd() * empty.length)];
      c.v = t; c.dug = false; c.redig = 1;
    });
  };

  /* Machines : 3 par palier, à poser dans une galerie libre. */
  const MACH = {
    electrolyseur: [2, 'Électrolyseur', '2 bauxite + 1 eau → 1 aluminium.', { tole: 30, fil: 10 }, 10, 16, 0.6, { bauxite: 2, eau: 1 }, { aluminium: 1 }],
    calcinateur: [2, 'Calcinateur', '2 dolomie → 1 magnésium.', { tole: 30, lfer: 20 }, 8, 12, 0.5, { dolomie: 2 }, { magnesium: 1 }],
    fonderieAl: [2, 'Fonderie d’alliage', '2 aluminium + 1 magnésium → 1 alliage léger.', { tole: 30, fil: 10, lcuivre: 10 }, 12, 14, 0.5, { aluminium: 2, magnesium: 1 }, { alliage: 1 }],
    affinerie: [3, 'Affinerie', '2 cassitérite → 1 étain.', { tole: 40, alliage: 10 }, 8, 10, 0.5, { cassiterite: 2 }, { etain: 1 }],
    fourArc: [3, 'Four à arc', '2 quartz + 1 carbone → 1 silicium.', { tole: 50, fil: 30, alliage: 15 }, 12, 22, 0.6, { quartz: 2, carbone: 1 }, { silicium: 1 }],
    electronique: [3, 'Atelier d’électronique', '1 silicium + 1 étain + 2 fils → 1 puce.', { tole: 40, alliage: 20, fil: 20 }, 15, 4, 0.4, { silicium: 1, etain: 1, fil: 2 }, { puce: 1 }],
    lixiviateur: [4, 'Lixiviateur', '2 garniérite + 1 eau → 1 nickel.', { tole: 60, alliage: 30, puce: 5 }, 12, 8, 0.5, { garnierite: 2, eau: 1 }, { nickel: 1 }],
    separateur: [4, 'Séparateur magnétique', '3 terres rares → 1 néodyme.', { tole: 60, alliage: 30, puce: 10 }, 14, 10, 0.5, { terres: 3 }, { neodyme: 1 }],
    forgeSup: [4, 'Forge à superalliage', '2 nickel + 1 néodyme + 1 alliage léger → 1 superalliage.', { tole: 80, alliage: 40, puce: 10 }, 18, 20, 0.6, { nickel: 2, neodyme: 1, alliage: 1 }, { superalliage: 1 }]
  };
  Object.entries(MACH).forEach(([k, [pal, n, d, cost, t, heat, wear, inp, out]]) => {
    F.MACH[k] = { n, d, cost: [cost], t, heat, wear, in: inp, out, pal, unlock: S => F.palOpen(S, pal), lockMsg: F.palMsg(pal) };
  });
  F.PAL_MACH = Object.keys(MACH);
  F.FREE_BUILD = F.FREE_BUILD.concat(F.PAL_MACH);

  /* Pièces : 4 par palier, avec une plaque II, III ou IV. Leurs effets en vol arrivent avec leur lot (P1 à P3). */
  const PARTS = {
    legM: [2, 'Réservoir léger M', 'reservoir', '6 t d’ergol, 40 % plus léger à vide que le M.', { m: 0.35, f: 6, h: 30, w: 26 }, { alliage: 8, tole: 6 }, 150],
    legL: [2, 'Réservoir léger L', 'reservoir', '16 t d’ergol, 40 % plus léger à vide que le L.', { m: 0.9, f: 16, h: 54, w: 32 }, { alliage: 20, tole: 15 }, 270],
    rafale: [2, 'Moteur Rafale', 'moteur', '220 kN, Isp 295 s. Le moteur moyen, entre l’Étincelle et le Tonnerre.', { m: 1.6, th: 220, isp: 295, h: 27, w: 27 }, { alliage: 15, lfer: 20, fil: 15 }, 300],
    ailOr: [2, 'Ailerons orientables', 'ailerons', 'Tournent avec la fusée tant qu’il y a de l’air : rotation 30 % plus vive, plus de vrille.', { m: 0.15, h: 12, w: 26 }, { alliage: 6, fil: 6 }, 90],
    ordi: [3, 'Ordinateur de bord', 'avionique', 'Pilote d’ascension (touche O) : suit l’inclinaison conseillée et coupe à l’orbite.', { m: 0.2, h: 10, w: 18 }, { puce: 6, alliage: 4 }, 240],
    gyro: [3, 'Gyroscope', 'avionique', 'Rotation deux fois plus fine ; sous 200 m, l’assiette se tient seule à 0°.', { m: 0.3, h: 10, w: 18 }, { puce: 3, lfer: 10 }, 150],
    antenne: [3, 'Antenne de télémétrie', 'avionique', '+20 % de science par vol.', { m: 0.1, h: 14, w: 10 }, { puce: 2, fil: 10 }, 90],
    piedsAm: [3, 'Pieds amortis', 'pieds', 'Une pose reste bonne jusqu’à 1,5 fois la vitesse permise, et on rebondit beaucoup moins.', { m: 0.35, h: 12, w: 26 }, { puce: 2, alliage: 10, lfer: 10 }, 150],
    turbopompe: [4, 'Turbopompe magnétique', 'turbo', 'Sous un moteur : +20 % de poussée pour tout l’étage.', { m: 0.5, h: 10, w: 22 }, { superalliage: 10, alliage: 15, puce: 4 }, 270],
    resXL: [4, 'Réservoir XL', 'reservoir', '30 t d’ergol, 1,2 t à vide : le plus léger pour sa taille.', { m: 1.2, f: 30, h: 66, w: 34 }, { superalliage: 20, alliage: 20, tole: 20 }, 360],
    soute: [4, 'Soute double', 'soute', 'Emporte deux modules de l’Arche au lieu d’un.', { m: 1, h: 20, w: 30 }, { superalliage: 15, alliage: 20 }, 300],
    pinces: [4, 'Pinces magnétiques', 'avionique', 'À l’amarrage, les verrous se ferment seuls à moins de 3 m et sous 1 m/s.', { m: 0.3, h: 10, w: 22 }, { neodyme: 8, puce: 4 }, 240]
  };
  Object.entries(PARTS).forEach(([k, [pal, n, kind, d, st, cost, t]]) => {
    F.PARTS[k] = Object.assign({ n, k: kind, d, cost, t, pal, unlock: S => F.palOpen(S, pal), lockMsg: F.palMsg(pal) }, st);
    F.MACH.atelier.recipes[k] = { n, in: cost, out: { [k]: 1 }, t };
  });
  F.PAL_PARTS = Object.keys(PARTS);

  /* Classe de la fusée = la plus haute plaque à bord. Classe conseillée par monde (jamais imposée). */
  F.rocketClass = stack => Math.max(1, ...(stack || []).map(k => (F.PARTS[k] && F.PARTS[k].pal) || 1));
  F.MK = k => ['', 'Mk I', 'Mk II', 'Mk III', 'Mk IV'][k] || 'Mk I';
  F.PAL_CONSEIL = { opaline: 1, ocre: 2, givre: 3, brasier: 3, colosse: 4, arche: 4 };
  // un palier pas encore codé n'est jamais conseillé : la jauge ne pénalise pas une fusée qu'on ne peut pas améliorer
  F.conseil = id => Math.min(F.PAL_CONSEIL[id] || 1, F.PAL_PRETS);
  /* Jauge de confiance : compare la fusée à ce que le monde demande (Δv, puis classe). Une info honnête, jamais un verrou. */
  F.CONF = { confortable: ['Confortable', '#46e0a0'], serre: ['Serré', '#e0b030'], sportif: ['Sportif', '#ff6b5d'] };
  F.confiance = (R, id, dvPlan) => {
    const ratio = R.dv / dvPlan;
    if (ratio < 1 || (R.twr || 0) < F.TWR_FLY) return 'sportif'; // pas assez de Δv, ou trop lourde pour décoller
    const m = ratio - 1 + 0.08 * (F.rocketClass(R.stack) - F.conseil(id));
    const lvl = m >= 0.1 ? 'confortable' : m >= 0 ? 'serre' : 'sportif';
    return lvl === 'confortable' && R.twr < F.TWR_MIN ? 'serre' : lvl; // décollage poussif : jamais « confortable »
  };

  /* Recherche « Coulée continue » : accélère aussi les machines de transformation des paliers. */
  const techSpeed0 = F.techSpeed;
  F.techSpeed = (S, type) => techSpeed0(S, type) * (F.MACH[type] && F.MACH[type].pal && F.tk(S, 'continu') ? 1.2 : 1);

  /* Retours du test (tour 3) : à l'ouverture d'un palier, ses veines « apparaissent » : Muski prévient, les cases
     deviennent visibles. Test V1 : « NOUVEAU » ne brille que sur une galerie déjà creusée où une veine est tombée
     (éboulement) : la case est à recreuser. Le creusement fait éclater la veine (c.pop). Appelé chaque seconde. */
  F.palTick = S => {
    S.palAnn = S.palAnn || {};
    for (const p of F.PAL_IDS) {
      if (S.palAnn[p] || !F.palOpen(S, p)) continue;
      S.palAnn[p] = 1;
      let n = 0;
      S.grid.forEach(c => { if (c.v && F.VEIN[c.v].pal === p && !c.dug) { c.seen = true; if (c.redig) n++; } });
      const ores = [...new Set(F.VEINS_TIER.filter(([, t]) => F.VEIN[t].pal === p).map(([, t]) => F.RES[t].n.toLowerCase()))].join(' et ');
      return `${F.PAL[p].mk} ouvert ! On peut creuser les veines de ${ores}.${n ? ' Et la roche a bougé : il y a du nouveau dans une galerie déjà creusée, la case brille.' : ''}`;
    }
    return '';
  };

  /* Une réplique de Muski au premier minerai de palier trouvé. */
  F.PAL_SAY = {
    bauxite: 'De la bauxite ! Rouge comme Garock en colère. Il y a de l’aluminium là-dedans, et l’aluminium, c’est léger.',
    dolomie: 'De la dolomie. On dirait de la craie, mais avec du magnésium dedans. Mélangé à l’aluminium, ça fait un alliage qui pèse presque rien.',
    cassiterite: 'De la cassitérite : de l’étain. Pour souder des circuits. Je vais avoir un cerveau. Un deuxième.',
    quartz: 'Du quartz, partout ! Ça brille. Avec du carbone et beaucoup de chaleur, ça devient du silicium.',
    garnierite: 'De la garniérite : du nickel. Ça tient le feu des gros moteurs.',
    terres: 'Des terres rares. Mes pinces collent à la roche : c’est magnétique, ici.'
  };
  F.palFound = (S, v) => {
    if (!F.PAL_SAY[v]) return '';
    S.palVu = S.palVu || {};
    if (S.palVu[v]) return '';
    S.palVu[v] = 1;
    return F.PAL_SAY[v];
  };

  /* Objectifs du Mk II : juste après le premier titane d'Opaline (les 32 premiers ne bougent pas). */
  const nbM = (S, t) => S.grid.filter(c => c.m && c.m.type === t).length;
  const onVein = (S, v) => S.grid.some(c => c.m && c.m.type === 'foreuse' && c.v === v);
  const shaft = (S, r) => { const c = F.cell(S, r, 0); return !!(c && c.dug); };
  // Mk III après le premier méthalox, Mk IV après l'échangeur de Brasier (placés avant le Mk II pour garder les repères)
  const at3 = F.GUIDE.findIndex(g => /produis du méthalox/.test(g.t)) + 1;
  F.GUIDE.splice(at3, 0,
    { t: 'Termine les Réservoirs du pas de tir, descends le monte-charge à −110 m, puis pose une foreuse sur la cassitérite et une sur le quartz.', ok: S => F.palOpen(S, 3) && shaft(S, 7) && onVein(S, 'cassiterite') && onVein(S, 'quartz'), say: 'Les Réservoirs ouvrent les fusées Mk III, les fusées guidées. Il faut descendre sous la roche chaude : la Grotte de cristal nous attend.' },
    { t: 'Installe une affinerie, un four à arc et un atelier d’électronique.', ok: S => nbM(S, 'affinerie') > 0 && nbM(S, 'fourArc') > 0 && nbM(S, 'electronique') > 0, say: 'Cassitérite → étain, quartz + carbone → silicium, et les deux avec du fil donnent des puces. Il fait chaud en bas : radiateurs, ou machines en haut au frais.' },
    { t: 'Produis 10 puces.', ok: S => (S.stats.made.puce || 0) >= 10, say: 'Une puce, c’est un petit cerveau. Dix puces, c’est presque moi.' },
    { t: 'Fabrique une pièce Mk III : ordinateur de bord, gyroscope, antenne ou pieds amortis.', ok: S => F.PAL_PARTS.some(k => F.PARTS[k].pal === 3 && (S.stats.made[k] || 0) > 0), say: 'Avec l’ordinateur de bord, la fusée monte toute seule (touche O). Avec les pieds amortis, Givre ne nous fera plus rebondir.' });
  const at4 = F.GUIDE.findIndex(g => /échangeur géothermique/.test(g.t)) + 1;
  F.GUIDE.splice(at4, 0,
    { t: 'Termine la Tour haute du pas de tir, descends le monte-charge à −130 m, puis pose une foreuse sur la garniérite et une sur les terres rares.', ok: S => F.palOpen(S, 4) && shaft(S, 8) && onVein(S, 'garnierite') && onVein(S, 'terres'), say: 'La Tour haute ouvre les fusées Mk IV, les grosses fusées. Tout au fond, le Cœur magnétique.' },
    { t: 'Installe un lixiviateur, un séparateur magnétique et une forge à superalliage.', ok: S => nbM(S, 'lixiviateur') > 0 && nbM(S, 'separateur') > 0 && nbM(S, 'forgeSup') > 0, say: 'Garniérite + eau → nickel, terres rares → néodyme, et la forge les mêle à l’alliage léger. À 70 °C, l’usure double : refroidis bien.' },
    { t: 'Produis 10 superalliages.', ok: S => (S.stats.made.superalliage || 0) >= 10, say: 'Le superalliage tient le feu des gros moteurs. Et il brille comme un trophée.' },
    { t: 'Fabrique une pièce Mk IV : turbopompe, réservoir XL, soute double ou pinces magnétiques.', ok: S => F.PAL_PARTS.some(k => F.PARTS[k].pal === 4 && (S.stats.made[k] || 0) > 0), say: 'Avec la soute double, deux modules de l’Arche par lancement. Deux fois moins de voyages !' });
  F.GUIDE_PAL2 = F.GUIDE.findIndex(g => /premier titane/.test(g.t)) + 1;
  F.GUIDE.splice(F.GUIDE_PAL2, 0,
    { t: 'Termine le Portique du pas de tir, puis pose une foreuse sur la bauxite et une sur la dolomie (entre −10 et −40 m).', ok: S => F.palOpen(S, 2) && onVein(S, 'bauxite') && onVein(S, 'dolomie'), say: 'Le Portique ouvre les fusées Mk II, les fusées légères. Il nous faut de la bauxite et de la dolomie : elles sont tout près, dans les couches qu’on connaît.' },
    { t: 'Installe un électrolyseur, un calcinateur et une fonderie d’alliage dans des galeries libres.', ok: S => nbM(S, 'electrolyseur') > 0 && nbM(S, 'calcinateur') > 0 && nbM(S, 'fonderieAl') > 0, say: 'Bauxite et eau donnent l’aluminium, la dolomie donne le magnésium, et la fonderie mélange les deux. Bouton « Chaînes » pour tout voir.' },
    { t: 'Produis 20 alliages légers.', ok: S => (S.stats.made.alliage || 0) >= 20, say: 'L’alliage léger arrive dans les cuves enterrées, sous les silos. Laisse tourner.' },
    { t: 'Fabrique une pièce Mk II à l’atelier : réservoir léger, moteur Rafale ou ailerons orientables.', ok: S => F.PAL_PARTS.some(k => F.PARTS[k].pal === 2 && (S.stats.made[k] || 0) > 0), say: 'Une pièce avec une plaque II. Notre fusée va enfin maigrir. Ocre nous attend.' }
  );

  // blocs d'objectifs des paliers dans la liste finale ; une partie d'avant reprend au premier bloc qu'elle a dépassé
  F.GUIDE_INS = [2, 3, 4].map(p => ({ p, at: F.GUIDE.findIndex(g => g.say && (p === 2 ? /Le Portique ouvre/ : p === 3 ? /Les Réservoirs ouvrent/ : /La Tour haute ouvre/).test(g.say)), n: 4 }));
  F.guideMigrate = S => {
    if (S.guideV >= 3) return;
    const have = { 2: !!S.guideMk2, 3: false, 4: false }, miss = F.GUIDE_INS.filter(B => !have[B.p]);
    const oldList = F.GUIDE.filter((g, k) => !miss.some(B => k >= B.at && k < B.at + B.n));
    const tgt = oldList[S.guide || 0];
    let j = tgt ? F.GUIDE.indexOf(tgt) : F.GUIDE.length;
    const early = miss.filter(B => B.at < j).map(B => B.at);
    if (early.length) j = Math.min(...early);
    S.guide = j; S.guideV = 3; delete S.guideMk2;
  };
  // soute double (Mk IV) : deux modules de l'Arche par lancement
  F.modsPerLaunch = stack => ((stack || []).includes('soute') ? 2 : 1);
  F.modsOk = stack => { const n = F.modOf(stack).length; return n >= 1 && n <= F.modsPerLaunch(stack); };

  /* Avis de Muski sur la fusée prête, pour le prochain monde à conquérir (jamais une interdiction). */
  F.confSay = (S, R, ids) => {
    const id = ids.find(i => F.conseil(i) > 1 && !(S.worlds[i] && S.worlds[i].landed));
    if (!id) return '';
    const mk = F.rocketClass(R.stack), cs = F.conseil(id), n = F.CONQ[id].n;
    if (mk < cs) return `Une ${F.MK(mk)} pour ${n} ? J’ai calculé nos chances… je préfère ne pas te les dire. On y va ?`;
    if (mk > cs) return `Une ${F.MK(mk)} pour ${n} ? On sort le gros matériel. Ça va être une promenade.`;
    return cs === 2 ? 'Fusée légère, monde léger. Ça va être une promenade.' : `Une ${F.MK(mk)} pour ${n} : la bonne fusée. On y va tranquille.`;
  };

  // mode rapide : tout coûte deux fois moins
  if (F.RAPIDE) {
    const h = o => Object.fromEntries(Object.entries(o).map(([k, n]) => [k, Math.max(1, Math.ceil(n / 2))]));
    F.PAL_MACH.forEach(k => { F.MACH[k].cost = F.MACH[k].cost.map(h); });
    F.PAL_PARTS.forEach(k => { F.PARTS[k].cost = h(F.PARTS[k].cost); F.MACH.atelier.recipes[k].in = F.PARTS[k].cost; });
  }
})(window.F);
