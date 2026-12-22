/* Fuski · scénarios de test (?scenario=id) : une partie jetable, jamais sauvegardée,
   placée directement à un moment précis du jeu (vol, mini-jeu, atterrissage, base…).
   La vraie partie n'est jamais lue ni écrite. Liste reprise par le lanceur Jouer-Fuski.cmd. */
(function (F) {
  const ROCK = {
    vol: ['pieds', 'tonnerre', 'resL', 'parachute', 'nacelle'],
    booster: ['pieds', 'tonnerre', 'resL', 'decoupleur', 'pieds', 'etincelle', 'resM', 'parachute', 'nacelle'],
    opaline: ['pieds', 'tonnerre', 'tonnerre', 'resL', 'resL', 'decoupleur', 'eclair', 'resM', 'resS', 'kit', 'pieds', 'nacelle'],
    ocre: ['methane', 'methane', 'resX', 'resX', 'decoupleur', 'eclair', 'resL', 'kit', 'pieds', 'parachute', 'nacelle'],
    givre: ['methane', 'methane', 'methane', 'methane', 'resX', 'resX', 'resX', 'resX', 'decoupleur', 'methane', 'resX', 'resX', 'decoupleur', 'eclair', 'resM', 'kit', 'pieds', 'nacelle'],
    brasier: ['methane', 'methane', 'methane', 'resX', 'resX', 'resX', 'decoupleur', 'eclair', 'resX', 'kit', 'pieds', 'bouclier', 'parachute', 'nacelle'],
    // test complet : les deux d'avant (Éclair seul en haut, poussée/poids 0,12) n'atteignaient pas l'orbite ; celles-ci, si (pilote idéal)
    colosse: ['methane', 'methane', 'methane', 'methane', 'methane', 'resX', 'resX', 'resX', 'resX', 'resX', 'decoupleur', 'methane', 'resX', 'resX', 'resX', 'ecope', 'bouclier', 'nacelle'],
    arche: ['methane', 'methane', 'methane', 'methane', 'methane', 'resX', 'resX', 'resX', 'resX', 'resX', 'decoupleur', 'methane', 'resX', 'resX', 'modCoque', 'nacelle']
  };
  // capsule arrivée en orbite d'un monde (étage du haut seulement)
  const CAPS = {
    opaline: ['eclair', 'resM', 'kit', 'pieds', 'nacelle'],
    ocre: ['eclair', 'resL', 'kit', 'pieds', 'parachute', 'nacelle'],
    givre: ['eclair', 'resM', 'kit', 'pieds', 'nacelle'],
    brasier: ['etincelle', 'resX', 'kit', 'pieds', 'bouclier', 'parachute', 'nacelle'], // l'Éclair (60 kN) ne peut pas freiner sous 9,8 m/s sur Brasier
    colosse: ['eclair', 'resX', 'ecope', 'bouclier', 'nacelle']
  };
  // atterrissages : la capsule n'arrive pas réservoirs pleins, comme en vraie partie (l'injection a bu de l'ergol).
  // On lui laisse le Δv qui resterait après l'injection, et au moins 1 200 m/s (assez pour se poser).
  const capStages = (dest, pose) => F.mkStages(CAPS[dest]).map(s => {
    if (!pose || !F.CONQ[dest]) return { keys: s.keys.slice(), fuel: s.fuel };
    const ve = s.isp * 9.81, dvCap = ve * Math.log((s.dry + s.fuel) / s.dry), keep = Math.max(1200, dvCap - F.CONQ[dest].transfer);
    return { keys: s.keys.slice(), fuel: Math.min(s.fuel, Math.round(s.dry * (Math.exp(keep / ve) - 1))) };
  });
  const WORLDS_BEFORE = { opaline: [], ocre: ['opaline'], givre: ['opaline', 'ocre'], brasier: ['opaline', 'ocre'], colosse: ['opaline', 'ocre', 'givre', 'brasier'], arche: ['opaline', 'ocre', 'givre', 'brasier', 'colosse'] };

  F.SCENARIOS = [
    ['intro', 'Cinématique d’intro (toujours jouée)'],
    ['intro-part', 'Intro courte · génération 2 (Muski revient)'],
    ['intro-reste', 'Intro courte · génération 2 (Muski attendait)'],
    ['debut', 'Nouvelle partie (intro)'],
    ['base', 'Base du début : fer, fonderie, presse'],
    ['autel', 'Tablette trouvée : construire l’autel'],
    ['vitrine', 'Vitrine presque pleine + fiche de découverte'],
    ['craie', 'Craie de l’Aube (100 niveaux du Trait finis)'],
    ['route', 'Route de craie et ami de craie (niveau 101 du Trait fini)'],
    ['route-max', 'Route de craie avec les 300 étoiles (ami qui vole et glisse)'],
    ['fusee', 'Table d’assemblage avec Muski (tutoriel)'],
    ['paliers', 'Paliers de fusée (lot P0) : base, fusée prête pour Opaline'],
    ['palier2', 'Palier Mk II : Portique fini, chaîne de l’alliage à monter'],
    ['ocre-mk2', 'Palier Mk II : fusée légère prête pour Ocre (recherches faites)'],
    ['palier3', 'Palier Mk III : Réservoirs finis, Grotte de cristal à ouvrir'],
    ['ordi-mk3', 'Palier Mk III : fusée avec ordinateur de bord (pilote d’ascension, touche O)'],
    ['pose-givre-mk3', 'Palier Mk III : pose sur Givre avec gyroscope et pieds amortis'],
    ['palier4', 'Palier Mk IV : Tour haute finie, Cœur magnétique à ouvrir'],
    ['avis-pose', 'Hangar : avis de Muski quand le moteur du haut est trop faible pour se poser'],
    ['arche-mk4', 'Palier Mk IV : deux modules vers l’Arche (soute double, pinces)'],
    ['vol', 'Vol : orbite de Garock et retour'],
    ['station', 'Station de Zéro : jeu Apesanteur'],
    ['rentree', 'Rentrée depuis l’orbite et pose'],
    ['booster', 'Vol à 2 étages : poser le booster'],
    ['fenetre', 'Mini-jeu : fenêtre de tir (Opaline)'],
    ['couloir', 'Mini-jeu : couloir d’astéroïdes (Ocre)'],
    ['anneaux', 'Mini-jeu : anneaux de Colosse (Givre)'],
    ['tempete', 'Mini-jeu : tempête solaire (Brasier)'],
    ['pose-opaline', 'Atterrissage sur Opaline'],
    ['pose-ocre', 'Atterrissage sur Ocre (rafales)'],
    ['pose-givre', 'Atterrissage sur Givre (geysers)'],
    ['pose-brasier', 'Atterrissage sur Brasier (chaleur)'],
    ['rase-mottes', 'Mini-jeu : rase-mottes dans Colosse'],
    ['arche', 'Mini-jeu : amarrage à l’Arche (module)'],
    ['signal', 'Orbite : l’Arche inconnue (avant Colosse)'],
    ['arche-vue', 'Orbite : l’Arche vivante et sa fiche'],
    ['reveil', 'Arche pleine : réveil en écran partagé, puis fin'],
    ['outro-part', 'Cinématique de fin : Muski part avec l’Arche'],
    ['outro-reste', 'Cinématique de fin : Muski reste sur Garock'],
    ['fin', 'Base de fin de partie (tout débloqué)'],
    ['confins', 'Les Confins : carte du mode plateforme (sauvegarde jetable)'],
    ['confins-intro', 'Les Confins : cinématique puis carte'],
    ['confins-tout', 'Les Confins : carte entière (M1 à M7 ouverts, M7 visible)'],
    ['confins-m1', 'Les Confins : M1 · écran « prêt » de la Faille (arrivée par la balise)'],
    ['confins-m1-boss', 'Les Confins : M1 · départ devant le Gardien, arc en main'],
    ['confins-m1-pouvoir', 'Les Confins : M1 · salle d’essai (socles de tous les pouvoirs)'],
    ['confins-m7', 'Les Confins : M7 · le Brouillon (monde caché)'],
    ['confins-m7-boss', 'Les Confins : M7 · départ devant l’Autre Muski, pouvoir flou en main'],
    ['confins-outro', 'Les Confins : l’outro (après le Brouillon), puis la carte qui brille'],
    ['confins-outro-parfait', 'Les Confins : l’outro avec les 21 étoiles (l’annonce de Muski)'],
    ['confins-annonce', 'Les Confins : l’annonce seule (21 étoiles arrivées après l’outro)'],
    ['confins-infini', 'Les Confins : course sans fin 8 bits (le petit écran qui vole)']
  ];

  /* Base construite : niv = 1 (début), 2 (fusées), 3 (fin). */
  function base(niv) {
    const S = F.newGame(4242);
    S.intro = true; S.t = Date.now(); S.stats.fouilles = 3; S.stats.sondes = 2;
    const rows = niv === 1 ? 2 : F.LAYERS.filter(L => !L.pal).length; // les couches des paliers restent intactes
    S.grid.forEach(c => { if (c.r < rows && (niv > 1 || c.c < 5)) { c.dug = true; c.seen = true; c.sd = 1; } });
    const put = (cell, type, rec) => { cell.m = { type, rec: rec || null, p: 0, ld: 0, wear: 0, st: 'faim', cost: {}, lv: niv > 2 ? 3 : 1 }; };
    const free = () => S.grid.find(c => c.dug && c.c > 0 && !c.v && !c.m);
    S.grid.filter(c => c.dug && c.c > 0 && c.v && !c.m && !F.veinLock(S, c.v) || c.dug && c.c > 0 && c.v === 'chaleur' && !c.m).forEach(c => {
      const t = c.v === 'eau' ? 'pompe' : c.v === 'chaleur' ? 'echangeur' : 'foreuse';
      if (niv === 1 && c.v !== 'fer') return;
      if (F.MACH[t] && (niv > 1 || t === 'foreuse')) put(c, t);
    });
    const plan = niv === 1 ? [['fonderie', 'fer'], ['presse']] : [['fonderie', 'fer'], ['fonderie', 'cuivre'], ['presse'], ['trefilerie'], ['raffinerie'], ['atelier', 'nacelle'], ['radiateur'], ['radiateur']].concat(niv > 2 ? [['sabatier'], ['fonderie', 'fer'], ['presse'], ['refroidisseur']] : []);
    plan.forEach(([t, rec]) => { const c = free(); if (c && F.MACH[t]) put(c, t, rec || (F.MACH[t].recipes ? Object.keys(F.MACH[t].recipes)[0] : null)); });
    S.siloLv = niv === 1 ? 0 : niv === 2 ? 2 : 3;
    F.SILOS.forEach(k => { S.silos[k] = Math.floor(F.cap(S) * (niv === 1 ? 0.3 : 0.7)); });
    if (niv === 1) { S.silos.ferraille = 60; S.epave = 120; ['titane', 'glace', 'methalox', 'soufre', 'hydrogene', 'ergol'].forEach(k => { S.silos[k] = 0; }); }
    if (niv > 1) { S.epave = 0; S.chantier.i = niv > 2 ? F.CHANTIER.length : 3; S.hangar = true; S.tablette = true; S.autel = { l: ['foreuse'] }; S.stats.flights = 1; S.stats.orbits = 1; S.science = niv > 2 ? 3000 : 200; }
    if (niv > 2) { S.quai = true; Object.keys(F.TECH).forEach((id, i) => { if (i % 2 === 0) S.tech.done[id] = 1; }); }
    return S;
  }
  const give = (S, stack) => stack.forEach(k => { S.parts[k] = (S.parts[k] || 0) + 1; });
  const conquer = (S, ids) => ids.forEach(id => { const O = S.worlds[id]; O.landed = 1; O.ext.push({ q: 1, x: 0 }); });
  function readyRocket(S, stack) {
    give(S, stack); S.draft = stack.slice(); S.rocket = null;
    F.assemble(S);
    const R = S.rocket; R.ph = 'pret'; R.t = R.dur; R.fuel = R.need; R.fuelM = R.needM || 0;
  }

  F.scenario = id => {
    let S;
    switch (id) {
      case 'debut': case 'intro': S = F.newGame(); S.intro = false; break;
      case 'intro-part': case 'intro-reste': { // version courte de l'intro (génération 2)
        const last = id === 'intro-reste' ? 'reste' : 'part';
        S = F.newGame(); S.intro = false; S.gen = 2; S.legacy = { gen: 2, reste: last === 'reste' ? 1 : 0, part: last === 'part' ? 1 : 0, last };
        break;
      }
      case 'base': S = base(1); break;
      case 'palier2': S = base(2); S.liftLv = 2; // monte-charge agrandi : la base du scénario le sature déjà
        S.vitrine = { fossile: 1, lampe: 1, cristal: 1 }; conquer(S, ['opaline']); S.stats.made.titane = 1; S.guideAt = F.GUIDE_PAL2;
        // veines du Mk II encore dans la roche (la première tombée dans une galerie : à recreuser) : l'ouverture du palier les fait briller
        S.grid.filter(c => c.v && F.VEIN[c.v].pal === 2).forEach((c, i) => { c.dug = false; c.m = null; c.seen = false; if (i === 0) c.redig = 1; });
        break;
      case 'ocre-mk2': S = base(3); S.vitrine = { fossile: 1, lampe: 1, cristal: 1 }; conquer(S, ['opaline']); S.stats.made.titane = 1;
        Object.keys(F.TECH).forEach(id => { S.tech.done[id] = 1; }); F.applyTech(S);
        // la plus légère des Mk II qui atteint l'orbite avec assez de Δv pour Ocre (53,9 t, contre 59,1 t en Mk I)
        readyRocket(S, ['tonnerre', 'rafale', 'resS', 'legM', 'legM', 'legL', 'decoupleur', 'eclair', 'resS', 'decoupleur', 'eclair', 'legM', 'kit', 'pieds', 'parachute', 'nacelle']);
        S.guideAt = F.GUIDE_PAL2 + 4; break;
      case 'palier3': S = base(2); S.vitrine = { fossile: 1, lampe: 1, cristal: 1 }; S.liftLv = 2; S.chantier.i = 4; conquer(S, ['opaline', 'ocre']);
        S.stats.made.titane = 1; S.stats.made.methalox = 1; S.silos.alliage = 120; S.guideAt = F.GUIDE_INS[1].at; break;
      case 'ordi-mk3': S = base(2); S.vitrine = { fossile: 1, lampe: 1, cristal: 1 };
        readyRocket(S, ROCK.opaline.slice(0, -1).concat(['ordi', 'nacelle'])); break;
      case 'pose-givre-mk3': S = base(3); S.vitrine = { fossile: 1, lampe: 1, cristal: 1 }; conquer(S, WORLDS_BEFORE.givre);
        S.mission = { dest: 'givre', mk: 3, left: 0, stages: F.mkStages(['eclair', 'resM', 'kit', 'gyro', 'piedsAm', 'nacelle']).map(s => ({ keys: s.keys.slice(), fuel: s.fuel })), inj: 'Bon' }; break;
      case 'avis-pose': S = base(3); S.vitrine = { fossile: 1, lampe: 1, cristal: 1 }; conquer(S, ['opaline', 'ocre', 'givre']);
        ['nacelle', 'kit', 'eclair', 'etincelle', 'rafale', 'methane', 'tonnerre', 'resS', 'resM', 'resL', 'resX', 'legM', 'legL', 'decoupleur', 'coiffe', 'ailerons', 'pieds', 'parachute', 'bouclier'].forEach(k => { S.parts[k] = 4; }); break;
      case 'palier4': S = base(3); S.vitrine = { fossile: 1, lampe: 1, cristal: 1 }; S.liftLv = 3; conquer(S, ['opaline', 'ocre', 'givre', 'brasier']);
        S.silos.alliage = 200; S.silos.puce = 60; S.guideAt = F.GUIDE_INS[2].at; break;
      case 'arche-mk4': S = base(3); S.vitrine = { fossile: 1, lampe: 1, cristal: 1 }; conquer(S, WORLDS_BEFORE.arche); Object.keys(F.TECH).forEach(id => { S.tech.done[id] = 1; }); F.applyTech(S);
        // 224 t, Δv 10 050 m/s : soute double, deux modules, pinces, turbopompe, réservoirs XL (vérifiée au pilote idéal)
        readyRocket(S, ['turbopompe', 'methane', 'methane', 'methane', 'methane', 'resXL', 'resXL', 'resXL', 'resXL', 'decoupleur', 'methane', 'resXL', 'resXL', 'soute', 'modCoque', 'modCoque', 'pinces', 'nacelle']); break;
      case 'paliers': S = base(2); S.vitrine = { fossile: 1, lampe: 1, cristal: 1 }; // pas de fenêtres de trouvaille par-dessus la fiche
        readyRocket(S, ROCK.opaline); break; // la fusée du scénario « opaline », qui vole (la précédente, trop lourde en haut, retombait)
      case 'autel': S = base(1); S.epave = 0; S.tablette = true; S.silos.tole = 80; S.silos.lfer = 80; break;
      case 'benediction': S = base(3); S.vitrine = { fossile: 1, lampe: 1, cristal: 1 }; conquer(S, ['opaline']); S.autel = { l: ['foreuse'] }; break;
      case 'muski-or': S = base(2); S.vitrine = {}; F.VITRINE.forEach(o => { S.vitrine[o.id] = 1; }); break;
      case 'etages': S = base(1); S.silos.lfer = 200; S.silos.tole = 200; S.silos.fil = 100; break; // monte-charge : deux étages ouverts, de quoi descendre
      case 'craie': S = base(2); S.vitrine = { fossile: 1, lampe: 1, cristal: 1 }; break;
      case 'vitrine': S = base(2); S.vitrine = {}; F.VITRINE.forEach(o => { S.vitrine[o.id] = 1; }); delete S.vitrine.oeuf; break;
      case 'fusee': S = base(2); S.stats.flights = 0; S.stats.orbits = 0; ['nacelle', 'etincelle', 'tonnerre', 'resS', 'resM', 'resL', 'pieds', 'parachute', 'ailerons', 'coiffe', 'decoupleur'].forEach(k => { S.parts[k] = 2; }); break;
      case 'vol': S = base(2); readyRocket(S, ROCK.vol); break;
      case 'station': S = base(2); readyRocket(S, ROCK.vol); break;
      case 'route': case 'route-max': S = base(3); conquer(S, F.CONQ_IDS); S.quai = true; S.vitrine = { craie: 1 }; F.VITRINE.forEach(o => { S.vitrine[o.id] = 1; }); break;
      case 'rentree': S = base(2); S.zero = { stars: [3, 3, 3, 3, 3] }; readyRocket(S, ROCK.vol); break;
      case 'booster': S = base(2); readyRocket(S, ROCK.booster); break;
      case 'signal': S = base(3); conquer(S, ['opaline', 'ocre', 'givre', 'brasier']); S.vitrine = {}; F.VITRINE.forEach(o => { S.vitrine[o.id] = 1; }); break;
      case 'arche-vue': S = base(3); conquer(S, F.CONQ_IDS); F.ARCHE.sec.forEach((s, i) => { S.arche.got[s.id] = Math.floor(s.need * (i + 1) / 7); }); S.arche.piloted = 3; S.arche.fuel = 900; S.vitrine = {}; F.VITRINE.forEach(o => { S.vitrine[o.id] = 1; }); break;
      case 'reveil': case 'outro-part': case 'outro-reste': S = base(3); conquer(S, F.CONQ_IDS); F.ARCHE.sec.forEach(s => { S.arche.got[s.id] = s.need; }); S.arche.piloted = 3; S.arche.fuel = F.ARCHE.fuel; S.vitrine = {}; F.VITRINE.forEach(o => { S.vitrine[o.id] = 1; }); break;
      default: {
        if (/^confins/.test(id)) { S = base(1); break; } // tous les scénarios des Confins partent de la base du début
        S = base(3);
        const m = id.match(/^(fenetre|couloir|fronde|anneaux|brasier-tir|tempete|arche)$/), p = id.match(/^pose-(\w+)$/);
        const dest = m ? { fenetre: 'opaline', couloir: 'ocre', fronde: 'givre', anneaux: 'givre', 'brasier-tir': 'brasier', tempete: 'brasier', arche: 'arche' }[id] : p ? p[1] : id === 'rase-mottes' ? 'colosse' : null;
        if (!dest) { S = base(3); conquer(S, F.CONQ_IDS); S.vitrine = {}; F.VITRINE.forEach(o => { S.vitrine[o.id] = 1; }); break; } // « fin » : vitrine pleine, pas de fenêtre de trouvaille par-dessus
        conquer(S, WORLDS_BEFORE[dest] || []);
        if (m) readyRocket(S, ROCK[dest]);
        else S.mission = { dest, left: 0, stages: capStages(dest, !!p), inj: 'Bon' };
      }
    }
    S.guide = Math.max(0, F.GUIDE.findIndex(g => { try { return !g.ok(S); } catch (e) { return true; } }));
    if (S.guide < 0) S.guide = F.GUIDE.length;
    if (S.guideAt != null) { S.guide = S.guideAt; delete S.guideAt; }
    S.guideV = 3;
    // pas de fenêtre « bénédiction » ni « Muski doré » par-dessus les essais, sauf dans les deux scénarios faits pour elles
    if (id !== 'benediction') S.benVu = F.autelMondes(S);
    if (id !== 'muski-or' && F.VITRINE.every(o => (S.vitrine || {})[o.id])) S.or = 1;
    return S;
  };

  /* Après le démarrage : ouvre l'écran voulu. act = actions du jeu (main.js). */
  F.scenarioGo = (id, S, act, UI) => {
    const toOrbit = () => setTimeout(() => {
      const ok = document.querySelector('[data-fl="brief-ok"]'); if (ok) ok.click();
      const d = F.Flight.debug && F.Flight.debug(); if (!d) return;
      d.M.phase = 'ascent'; d.M.tLaunch = d.M.t; d.M.rings.forEach(r => { r.got = true; }); d.M.maxAlt = 20500;
      Object.assign(d.v, { y: 20500, vx: 2000, vy: 30, x: 90000, a: 1.4, ground: false, thr: 0 });
    }, 400);
    const say = t => UI.setSay('Scénario de test : ' + t);
    switch (id) {
      case 'base': UI.goStop(3, true); say('base du début. Rien n’est sauvegardé.'); break;
      case 'palier3': UI.goStop(4, true); say('palier Mk III : les Réservoirs sont finis, descends le monte-charge jusqu’à −110 m. Rien n’est sauvegardé.'); break;
      case 'avis-pose': UI.goStop(2, true); act('hangar'); say('monte une fusée pour Brasier avec un Éclair tout en haut : je te dirai si on peut se poser. Rien n’est sauvegardé.'); break;
      case 'palier4': UI.goStop(4, true); say('palier Mk IV : la Tour haute est finie, descends le monte-charge jusqu’à −130 m. Rien n’est sauvegardé.'); break;
      case 'ordi-mk3': UI.goStop(2, true); act('launch'); say('appuie sur O : l’ordinateur de bord pilote la montée. Rien n’est sauvegardé.'); break;
      case 'arche-mk4': act('launch:arche'); toOrbit(); break;
      case 'palier2': UI.goStop(3, true); say('palier Mk II : le Portique est fini. Rien n’est sauvegardé.'); break;
      case 'ocre-mk2': UI.goStop(2, true); setTimeout(() => UI.select(S, { k: 'rocket' }), 600); say('fusée Mk II pour Ocre. Rien n’est sauvegardé.'); break;
      case 'paliers': UI.goStop(2, true); setTimeout(() => UI.select(S, { k: 'rocket' }), 600); say('paliers de fusée (lot P0). Rien n’est sauvegardé.'); break;
      case 'autel': UI.sel = { k: 'epave' }; UI.goStop(2, true); UI.drawPane(S); say('l’épave est vide, l’autel peut être construit.'); break;
      case 'craie': UI.goStop(2, true); setTimeout(() => F.giveTrouv('craie'), 600); break;
      case 'route-max': F.routeMax = true; // puis comme « route »
      case 'route': F.routeCraie = true; UI.goStop(2, true); break;
      case 'vitrine': UI.goStop(2, true); setTimeout(() => F.giveTrouv('oeuf'), 600); break;
      case 'fusee': UI.goStop(2, true); act('hangar'); setTimeout(() => act('hg-guide'), 200); break;
      case 'vol': case 'booster': UI.goStop(2, true); act('launch'); break;
      case 'station': case 'rentree': UI.goStop(2, true); act('launch'); setTimeout(() => {
        const ok = document.querySelector('[data-fl="brief-ok"]'); if (ok) ok.click();
        const d = F.Flight.debug && F.Flight.debug(); if (!d) return;
        d.M.phase = 'ascent'; d.M.tLaunch = d.M.t; Object.assign(d.v, { y: 20100, vx: 1990, vy: 5, x: 80000, a: 1.4, ground: false, thr: 0 }); d.tick(1 / 120);
        setTimeout(() => { const nx = document.querySelector('[data-fl="next"]'); if (nx) nx.click(); }, 300);
      }, 400); break;
      case 'fenetre': act('launch:opaline'); toOrbit(); break;
      case 'couloir': act('launch:ocre'); toOrbit(); break;
      case 'fronde': case 'anneaux': act('launch:givre'); toOrbit(); break;
      case 'brasier-tir': case 'tempete': act('launch:brasier'); toOrbit(); break;
      case 'arche': act('launch:arche'); toOrbit(); break;
      case 'signal': case 'arche-vue': case 'reveil': UI.sel = { k: 'arche' }; UI.goStop(0, true); UI.drawPane(S);
        say(id === 'signal' ? 'Colosse n’est pas encore conquis : l’Arche n’est qu’un signal. Rien n’est sauvegardé.' : id === 'reveil' ? 'l’Arche est pleine : bouton de réveil dans sa fiche. Rien n’est sauvegardé.' : 'l’Arche à moitié construite. Rien n’est sauvegardé.'); break;
      case 'outro-part': case 'outro-reste': UI.goStop(0, true); say('la cinématique de fin (45 s), sans repasser par le réveil. Rien n’est sauvegardé.'); setTimeout(() => act(id === 'outro-part' ? 'fin-part' : 'fin-reste'), 400); break;
      case 'confins': case 'confins-intro': UI.goStop(2, true); setTimeout(() => F.PF.ouvrir({ intro: id === 'confins-intro' }), 200); break;
      case 'fin': UI.goStop(2, true); say('tout est débloqué. Rien n’est sauvegardé.'); break;
      default:
        if (/^confins-/.test(id)) { UI.goStop(2, true); setTimeout(() => F.PF.ouvrir({ scenario: id }), 200); } // confins-m1, -m1-boss, -m1-pouvoir, -tout, -infini
        else if (S.mission) act('land');
    }
  };
})(window.F);
