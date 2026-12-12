/* Fuski · état de la partie, sauvegarde et chargement. */
(function (F) {
  // ?partie=nom garde une sauvegarde séparée (pratique pour tester sans toucher à la vraie partie)
  const slot = (F.Q.get('partie') || '').replace(/[^a-z0-9-]/gi, '').slice(0, 20);
  // ?rapide : clé à part, hors du préfixe des parties de test, pour ne jamais être effacée par erreur
  // ?scenario=… : partie de test jetable, jamais écrite (ni la vraie partie, ni une autre)
  const SCEN = !!F.Q.get('scenario');
  const KEY = SCEN ? 'fuski-scenario-jetable' : !slot && F.RAPIDE ? 'fuski-rapide-v1' : 'fuski-save-v1' + (slot ? '-' + slot : '');
  F.OFFLINE_CAP = 8 * 3600; // production hors ligne plafonnée à 8 h

  F.rng = seed => { let s = (seed % 2147483646) + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
  F.cell = (S, r, c) => S.grid[r * F.COLS + c];

  F.newGame = function (seed) {
    seed = seed || (Date.now() % 1000000) + 1;
    const rnd = F.rng(seed);
    const g = [];
    for (let r = 0; r < F.ROWS; r++) for (let c = 0; c < F.COLS; c++) g.push({ r, c, dug: false, v: null, seen: false, m: null });
    const at = (r, c) => g[r * F.COLS + c];
    F.VEINS_PLAN.forEach((types, r) => {
      const used = new Set([0]);
      types.forEach((t, i) => {
        let len = 2, start = 2;
        if (!(r === 0 && i === 0)) {
          for (let k = 0; k < 60; k++) {
            len = 1 + Math.floor(rnd() * 3);
            start = 1 + Math.floor(rnd() * (F.COLS - len - 1));
            let ok = true;
            for (let j = start - 1; j <= start + len; j++) if (used.has(j)) ok = false;
            if (ok) break;
          }
        }
        for (let j = start; j < start + len; j++) { if (!at(r, j).v) at(r, j).v = t; used.add(j); }
      });
    });
    if (F.placeTierVeins) F.placeTierVeins(g, seed); // paliers de fusée : tirage à part, les veines du Mk I ne bougent pas
    at(0, 0).dug = true;
    const silos = {};
    F.STOCK.forEach(k => { silos[k] = 0; });
    return {
      v: F.VERSION, seed, t: Date.now(), born: Date.now(), grid: g, silos, siloLv: 0, liftLv: 0, lift: 2,
      T: F.LAYERS.map((_, i) => F.baseT(i)), mis: null, epave: F.EPAVE,
      chantier: { i: 0, have: {}, on: false }, sdMig: 1, dynMig: 1, tablette: false, autel: null, guide: 0, guideV: 3, log: [], stats: { fouilles: 0, sondes: 0, made: {} }, intro: false,
      hangar: false, parts: {}, draft: [], rocket: null, science: 0, quai: false, mission: null, worlds: Object.fromEntries(F.CONQ_IDS.map(id => [id, { ext: [], stock: 0, nav: [], navT: 0, landed: 0 }])), tech: { done: {}, cur: null, t: 0 }, defis: { list: [], swapT: 0 },
      arche: { conv: [], got: {}, piloted: 0, fuel: 0 }, fin: null, gen: 1, legacy: null
    };
  };

  /* Complète une sauvegarde plus ancienne avec les champs ajoutés depuis (J1 : hangar, pièces, ergol, fusée). */
  F.migrate = S => {
    F.STOCK.forEach(k => { if (typeof S.silos[k] !== 'number') S.silos[k] = 0; });
    while (S.T.length < F.ROWS) S.T.push(F.baseT(S.T.length)); // couches des paliers
    // objectifs du Mk II insérés après le premier titane : une partie plus avancée reprend à ces 4 objectifs
    F.guideMigrate(S);
    if (S.hangar == null) S.hangar = false;
    S.parts = S.parts || {};
    S.draft = Array.isArray(S.draft) ? S.draft.filter(k => F.PARTS[k]) : [];
    if (S.rocket === undefined) S.rocket = null;
    if (S.science == null) S.science = 0;
    if (S.quai == null) S.quai = false;
    if (S.mission === undefined) S.mission = null;
    S.worlds = S.worlds || {};
    F.CONQ_IDS.forEach(id => { S.worlds[id] = Object.assign({ ext: [], stock: 0, nav: [], navT: 0, landed: 0 }, S.worlds[id] || {}); });
    if (S.mission && !S.mission.dest) S.mission.dest = 'opaline';
    if (S.rocket && S.rocket.needM == null) { S.rocket.needM = 0; S.rocket.fuelM = 0; }
    S.tech = Object.assign({ done: {}, cur: null, t: 0 }, S.tech || {});
    S.defis = Object.assign({ list: [], swapT: 0 }, S.defis || {});
    S.defis.list = S.defis.list.filter(id => F.DEFI[id]);
    S.arche = Object.assign({ conv: [], got: {}, piloted: 0, fuel: 0 }, S.arche || {});
    if (!S.dynMig) { S.grid.forEach(c => { if (c.m && !F.MACH[c.m.type].always && c.m.type !== 'atelier') c.m.lv = 3; }); S.dynMig = 1; }
    if (!S.sdMig) { S.grid.forEach(c => { if (c.dug && c.c > 0) F.markSurvey(S, c); }); S.sdMig = 1; } // sondage obligatoire (retours de test 1)
    if (S.fin === undefined) S.fin = null;
    if (!S.gen) S.gen = 1;
    if (S.legacy === undefined) S.legacy = null;
    if (F.applyTech) F.applyTech(S);
    return S;
  };


  /* J8 : nouvelle génération après le départ de l'Arche. Bonus permanents + héritage du dernier choix de Muski. */
  F.nextGen = S => {
    const choice = S.fin && S.fin.choice, L0 = S.legacy || { reste: 0, part: 0 };
    const L = { gen: (S.gen || 1) + 1, reste: L0.reste + (choice === 'reste' ? 1 : 0), part: L0.part + (choice === 'part' ? 1 : 0), last: choice };
    const N = F.newGame();
    N.gen = L.gen; N.legacy = L;
    N.parts.tonnerre = 1; // pièce rare de départ, gardée par l'Arche
    if (choice === 'reste') { // la base que Muski a gardée
      N.hangar = true; N.chantier.i = 2;
      Object.assign(N.silos, { ferraille: 300, lfer: 150, tole: 150, fil: 80 });
    } else { // Muski se souvient : toutes les veines sont connues
      N.grid.forEach(c => { if (c.v) c.seen = true; });
      N.science = 100;
    }
    F.log(N, `Génération ${L.gen}. ${choice === 'reste' ? 'Muski nous attendait sur Garock. La base est prête.' : 'Muski se souvient de chaque veine de Garock.'}`);
    return N;
  };
  // Passage de 12 à 16 colonnes : on garde les galeries existantes et on ajoute 4 colonnes de roche à droite, avec une veine par couche.
  F.widen = s => {
    if (!s || !Array.isArray(s.grid) || !s.grid.length) return s;
    const R0 = s.grid.length === 84 ? 7 : F.ROWS; // très vieille sauvegarde : 12 colonnes sur 7 couches
    const old = s.grid.length / R0;
    if (old >= F.COLS || old !== Math.floor(old)) return s;
    const rnd = F.rng((s.seed || 1) * 13 + 7), g = [];
    for (let r = 0; r < R0; r++) {
      for (let c = 0; c < F.COLS; c++) g.push(c < old ? s.grid[r * old + c] : { r, c, dug: false, v: null, seen: false, m: null });
      const types = F.VEINS_PLAN[r] || [];
      if (types.length) { const t = types[Math.floor(rnd() * types.length)], st = old + 1 + Math.floor(rnd() * 2); for (let j = st; j < Math.min(F.COLS, st + 2); j++) g[r * F.COLS + j].v = t; }
    }
    s.grid = g;
    return s;
  };
  // Paliers de fusée : deux couches ajoutées en bas de la grille (rien d'autre ne bouge), et les veines des paliers posées dans la roche
  // encore intacte, pour qu'une partie en cours continue de se charger.
  F.deepen = s => {
    if (!s || !Array.isArray(s.grid) || s.grid.length % F.COLS) return s;
    const R0 = s.grid.length / F.COLS;
    if (R0 >= F.ROWS) return s;
    for (let r = R0; r < F.ROWS; r++) for (let c = 0; c < F.COLS; c++) s.grid.push({ r, c, dug: false, v: null, seen: false, m: null });
    if (F.placeTierVeins) F.placeTierVeins(s.grid, s.seed);
    return s;
  };
  /* Sécurité (audit avant la mise en ligne) : une sauvegarde importée vient d'un fichier, donc de n'importe qui.
     On la nettoie avant de s'en servir : aucun texte ne peut fermer une balise ou un attribut (< > " ` retirés),
     les nombres redeviennent des nombres, et ce qui ne correspond à rien dans le jeu est retiré (sinon l'affichage plantait). */
  F.sanitize = s => {
    const num = (x, d = 0) => { const n = +x; return Number.isFinite(n) ? n : d; };
    const clean = (o, depth) => {
      if (depth > 12) return null;
      if (typeof o === 'string') return o.replace(/[<>"`]/g, '').slice(0, 400);
      if (typeof o === 'number') return Number.isFinite(o) ? o : 0;
      if (typeof o === 'boolean' || o == null) return o;
      if (Array.isArray(o)) return o.slice(0, 5000).map(x => clean(x, depth + 1));
      if (typeof o === 'object') {
        const r = {};
        for (const k of Object.keys(o)) { if (/[<>"`]/.test(k) || k === '__proto__' || k === 'constructor' || k === 'prototype') continue; r[k] = clean(o[k], depth + 1); }
        return r;
      }
      return null;
    };
    s = clean(s, 0);
    if (!s || typeof s !== 'object') return s;
    // nombres attendus (d'après une partie neuve) : un texte à leur place redevient un nombre
    const tpl = F.newGame(1);
    Object.keys(tpl).forEach(k => { if (typeof tpl[k] === 'number' && k in s) s[k] = num(s[k], tpl[k]); });
    const numMap = (m, ok) => { const r = {}; if (m && typeof m === 'object') Object.keys(m).forEach(k => { if (!ok || ok(k)) r[k] = num(m[k]); }); return r; };
    s.silos = numMap(s.silos, k => F.RES[k]);
    s.parts = numMap(s.parts, k => F.PARTS[k]);
    if (s.chantier) { s.chantier.have = numMap(s.chantier.have, k => F.RES[k]); s.chantier.i = Math.max(0, Math.min(F.CHANTIER.length, Math.floor(num(s.chantier.i)))); }
    if (s.stats) { s.stats.made = numMap(s.stats.made); ['fouilles', 'sondes', 'flights', 'orbits'].forEach(k => { if (k in s.stats) s.stats[k] = num(s.stats[k]); }); }
    if (Array.isArray(s.T)) s.T = s.T.map(x => num(x, 20));
    if (Array.isArray(s.grid)) s.grid.forEach((c, i) => {
      if (!c || typeof c !== 'object') { s.grid[i] = c = { dug: false, v: null, seen: false, m: null }; }
      c.r = Math.floor(i / F.COLS); c.c = i % F.COLS;
      if (c.v != null && !F.VEIN[c.v]) c.v = null;
      if (c.m) {
        const d = F.MACH[c.m.type];
        if (!d || (!c.v && ['foreuse', 'pompe', 'echangeur'].includes(c.m.type))) c.m = null; // une foreuse sans veine n'a rien à extraire
        else {
          ['p', 'ld', 'wear', 'lv'].forEach(k => { if (k in c.m) c.m[k] = num(c.m[k]); });
          if (c.m.rec != null && !(d.recipes && d.recipes[c.m.rec])) c.m.rec = d.recipes ? Object.keys(d.recipes)[0] : null;
          if (c.m.cost && typeof c.m.cost === 'object') c.m.cost = numMap(c.m.cost, k => F.RES[k]);
        }
      }
    });
    const parts = a => Array.isArray(a) && a.every(k => F.PARTS[k]);
    if (!Array.isArray(s.draft)) s.draft = []; else s.draft = s.draft.filter(k => F.PARTS[k]);
    if (s.rocket && (!parts(s.rocket.stack))) s.rocket = null;
    if (s.rocket) Object.keys(s.rocket).forEach(k => { if (k !== 'stack' && k !== 'ph' && typeof s.rocket[k] === 'string') s.rocket[k] = num(s.rocket[k]); });
    if (s.mission && (!F.CONQ[s.mission.dest] || !Array.isArray(s.mission.stages) || !s.mission.stages.every(st => st && parts(st.keys)))) s.mission = null;
    if (s.mission) { s.mission.left = num(s.mission.left); s.mission.stages.forEach(st => { st.fuel = num(st.fuel); }); }
    if (s.autel && !F.MACH[s.autel.b]) s.autel.b = 'foreuse';
    if (s.tech) { if (s.tech.cur != null && !F.TECH[s.tech.cur]) s.tech.cur = null; s.tech.done = numMap(s.tech.done, k => F.TECH[k]); s.tech.t = num(s.tech.t); }
    if (s.defis && Array.isArray(s.defis.list)) s.defis.list = s.defis.list.filter(id => F.DEFI[id]);
    if (s.vitrine) s.vitrine = numMap(s.vitrine, k => F.VITRINE.some(o => o.id === k));
    if (s.worlds && typeof s.worlds === 'object') {
      const w = {};
      F.CONQ_IDS.forEach(id => { const o = s.worlds[id] || {}; w[id] = { ...o, ext: Array.isArray(o.ext) ? o.ext.filter(e => e == null || typeof e !== 'string').map(e => (e && typeof e === 'object' ? numMap(e) : num(e))) : [], stock: num(o.stock), navT: num(o.navT), landed: num(o.landed), nav: Array.isArray(o.nav) ? o.nav.map(x => (x && typeof x === 'object' ? numMap(x) : num(x))) : [] }; });
      s.worlds = w;
    }
    if (s.arche) { s.arche.got = numMap(s.arche.got); s.arche.piloted = num(s.arche.piloted); s.arche.fuel = num(s.arche.fuel); s.arche.conv = Array.isArray(s.arche.conv) ? s.arche.conv.filter(x => x && F.PARTS[x.mod]).map(x => ({ ...x, left: num(x.left) })) : []; }
    if (s.mis && typeof s.mis === 'object') { ['t', 'dur'].forEach(k => { s.mis[k] = num(s.mis[k]); }); if (s.mis.x && s.mis.x.type && !F.MACH[s.mis.x.type]) s.mis = null; }
    if (!Array.isArray(s.log)) s.log = []; else s.log = s.log.slice(-300).filter(l => l && typeof l === 'object').map(l => ({ t: num(l.t), m: String(l.m || '') }));
    if (s.profil && typeof s.profil === 'object') s.profil.pseudo = String(s.profil.pseudo || '').slice(0, 20);
    return s;
  };
  /* ---------- Les sauvegardes des joueurs ne se perdent jamais d'une version à l'autre (règle du 12/12/2026) ----------
     1. Ajout simple (nouveau champ, ressource, machine, objectif) : une valeur par défaut dans F.migrate. F.VERSION ne bouge pas.
     2. Changement de forme (id renommé, champ déplacé ou découpé) : F.VERSION (data.js) monte de 1 et F.SAVE_UP[ancienne version]
        transforme la sauvegarde brute. Ces étapes passent AVANT F.sanitize, qui retirerait sinon ce qu'il ne connaît plus.
        Exemple : F.SAVE_UP[1] = s => { if (s.parts && s.parts.eclair != null) { s.parts.eclairV = s.parts.eclair; delete s.parts.eclair; } return s; };
     3. Avant une montée de version, la sauvegarde d'origine est copiée (clé « -avant-maj »).
     4. Une sauvegarde qui ne s'ouvre pas n'est jamais écrasée : copiée en « -secours », récupérable en fichier depuis le Profil.
     5. Une sauvegarde plus récente que le code (vieux fichiers gardés en cache) n'est ni chargée ni écrasée : le joueur est invité à recharger. */
  F.SAVE_UP = {};
  F.upgrade = s => {
    if (!s || typeof s !== 'object' || typeof s.v !== 'number') return s;
    while (s.v < F.VERSION) { const n = s.v, up = F.SAVE_UP[n]; if (up) s = up(s) || s; s.v = n + 1; }
    return s;
  };
  F.save = S => { S.t = Date.now(); if (SCEN || F.tooNew) return true; try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } };
  F.load = () => {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { return null; }
    if (!raw) return null;
    try {
      const j = JSON.parse(raw);
      if (j && typeof j.v === 'number' && j.v > F.VERSION) { F.tooNew = true; return null; }
      if (j && typeof j.v === 'number' && j.v < F.VERSION) { try { localStorage.setItem(KEY + '-avant-maj', raw); } catch (e) { } }
      const s = F.deepen(F.widen(F.sanitize(F.upgrade(j))));
      if (F.valid(s)) return F.migrate(s);
    } catch (e) { }
    try { localStorage.setItem(KEY + '-secours', raw); F.rescued = true; } catch (e) { F.tooNew = true; } // pas de place pour la copie : on n'écrase pas
    return null;
  };
  // ancienne partie mise de côté (secours) : le Profil propose de la télécharger
  F.rescueRaw = () => { try { return localStorage.getItem(KEY + '-secours'); } catch (e) { return null; } };
  // avant d'importer : la partie en cours est mise de côté (une seule copie), pour pouvoir revenir en arrière
  F.backup = () => { try { const cur = localStorage.getItem(KEY); if (cur) localStorage.setItem(KEY + '-avant-import', cur); } catch (e) { } };
  F.wipe = () => { try { localStorage.removeItem(KEY); } catch (e) { } };
  F.valid = s => !!(s && s.v === F.VERSION && Array.isArray(s.grid) && s.grid.length === F.ROWS * F.COLS && s.silos && s.chantier);

  F.log = (S, m) => { S.log.unshift({ t: Date.now(), m }); if (S.log.length > 40) S.log.length = 40; };
})(window.F);
