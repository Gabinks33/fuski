/* Fuski · LES CONFINS (mode plateforme à défilement horizontal) · socle.

   Tout à droite de la surface de Garock, un panneau « Explorer de ce côté » ouvre ce mode :
   cinématique (la première fois), carte des Confins, puis les niveaux.

   Organisation du dossier js/confins/ :
     socle.js       ce fichier : espace de noms F.PF, registre des niveaux et des modules,
                    sauvegarde du mode (séparée de la partie), clavier et manette, sons
     monde.js       le moteur : physique en pas fixe (1/120 s), joueur, collisions, tuiles,
                    déroulé d'un niveau. Aucun dessin : il tourne aussi sans écran (robot de test).
     modules.js     un module par type d'objet (ennemis, bonus, interrupteurs, plateformes,
                    gardien, balise d'arrivée…) : sa création, sa logique et son dessin au même endroit
     pouvoirs.js    les pouvoirs (un seul tenu, sur Espace) : un pouvoir = un module (guide en tête)
     rendu.js       dessin sur canvas : caméra, parallaxe, tuiles, effets, HUD
     sequences.js   système de séquences scriptées (cinématiques) et la cinématique d'intro
     infini.js      la course sans fin 8 bits du petit écran qui vole au-dessus de la carte
     ecrans.js      carte des Confins (route des balises M1 → M7), pause, aide, écran de fin, scénarios de test
     niveaux/*.js   un fichier de données par niveau (format et guide dans niveaux/faille.js)

   Ajouter un niveau : voir « COMMENT AJOUTER UN NIVEAU » en tête de niveaux/faille.js.
   Créer une cinématique : voir « COMMENT CRÉER UNE CINÉMATIQUE » en tête de sequences.js.
   Ajouter un pouvoir : voir « COMMENT AJOUTER UN POUVOIR » en tête de pouvoirs.js. */
(function (F) {
  const PF = F.PF = {
    on: false,
    T: 32,             // taille d'une tuile, en pixels du monde
    DT: 1 / 120,       // pas fixe de la physique
    NIVEAUX: [],       // registre : PF.niveau({...}) y ajoute une entrée
    SCENES: {},        // décors de cinématique (même format qu'un niveau, hors carte)
    MOD: {},           // modules d'objets : PF.MOD[type] = { cree, maj, dessin, ... }
    POUVOIR: {},       // pouvoirs (un seul tenu à la fois, sur Espace) : PF.pouvoir(id, {...}) dans pouvoirs.js
    ACTIFS: [],        // identifiants des pouvoirs déclarés
    /* La route des balises : les 7 mondes des Confins, dans l'ordre. Un niveau s'y rattache par son champ
       « monde » (ex. monde: 'M1'). Un monde sans niveau s'affiche « Bientôt » ; « cache » = absent de la carte
       tant que le monde précédent n'est pas fini. Conception complète : fuski-concept-valide.html, section « Les Confins M1 à M7 ». */
    MONDES: [
      { code: 'M1', monde: 'Garock', nom: 'La Faille de l’Aube', carte: { x: 262, y: 420 }, c: '#a5603a' },
      { code: 'M2', monde: 'Opaline', nom: 'La Mer de verre', carte: { x: 382, y: 262 }, c: '#c3b8ff' },
      { code: 'M3', monde: 'Ocre', nom: 'Les Dunes d’épaves', carte: { x: 505, y: 385 }, c: '#d9823b' },
      { code: 'M4', monde: 'Brasier', nom: 'La Fonderie du soleil', carte: { x: 612, y: 238 }, c: '#ff5a1f' },
      { code: 'M5', monde: 'Givre', nom: 'Le Lac des geysers', carte: { x: 722, y: 372 }, c: '#8fd3ff' },
      { code: 'M6', monde: 'L’Arche', nom: 'Dans le ciel de Colosse', carte: { x: 832, y: 212 }, c: '#46e0a0' },
      { code: 'M7', monde: '???', nom: '???', carte: { x: 952, y: 96 }, c: '#ff7ac6', cache: true }
    ]
  };

  /* ---------- Registre ---------- */
  PF.niveau = def => { PF.NIVEAUX.push(def); return def; };
  PF.scene = def => { PF.SCENES[def.id] = def; return def; };
  PF.trouve = id => PF.NIVEAUX.find(n => n.id === id) || PF.SCENES[id];
  PF.module = (type, m) => { PF.MOD[type] = m; return m; };
  /* Pouvoir : { nom, c, aide, lettre (pour les grilles), icone(ctx), appui(W, p, o), maj?(W, p, inp, dt),
     charge?(p) → 0..1 (anneau du HUD), antenne?(p) → couleur, dessin?(ctx, p, cx, bas, R, cote) }. Voir pouvoirs.js. */
  PF.pouvoir = (id, m) => {
    PF.POUVOIR[id] = m; if (!PF.ACTIFS.includes(id)) PF.ACTIFS.push(id);
    if (PF.POUV) PF.POUV[id] = { nom: m.nom, c: m.c, aide: m.aide };
    if (m.lettre && PF.LEGENDE) PF.LEGENDE.objets[m.lettre] = { type: 'bonus', quoi: id };
    return m;
  };
  /* Monde d'un niveau, niveau d'un monde, et état sur la carte : 'ouvert' | 'verrou' | 'bientot' | 'cache'. */
  PF.mondeDe = def => PF.MONDES.find(m => m.code === (def && def.monde)) || null;
  PF.niveauDu = m => PF.NIVEAUX.find(d => d.monde === m.code) || null;
  PF.etatMonde = i => {
    const m = PF.MONDES[i], d = PF.niveauDu(m), s = PF.sauvegarde();
    let avant = i === 0 || !!s.tout;
    if (!avant) { const pd = PF.niveauDu(PF.MONDES[i - 1]); avant = !!(pd && PF.resultat(pd.id).fini); }
    if (m.cache && !avant) return 'cache';
    if (!d) return 'bientot';
    return avant ? 'ouvert' : 'verrou';
  };

  /* ---------- Sauvegarde du mode : une clé à part, jamais mêlée à la partie ----------
     { v, introVue, outroVue, bonusFroid, annonceVue, niveaux: { id: { fini, etoiles, temps, eclats: [0,0,0], sansDegat, essais } } }
     outroVue : l'outro (outro.js) a été jouée une fois ; bonusFroid : donné en silence à la fin de cette outro (les galeries
     de la partie ont 10 °C de moins, pour toujours : data.js, F.baseT ; la clé des Confins survit aux nouvelles générations) ;
     annonceVue : Muski l'a annoncé (une seule fois, seulement quand les 7 niveaux ont ★★★).
     ?partie=nom garde aussi une sauvegarde des Confins à part ; un scénario de test n'écrit rien. */
  const qs = F.Q;
  const slot = (qs.get('partie') || '').replace(/[^a-z0-9-]/gi, '').slice(0, 20);
  const JETABLE = !!qs.get('scenario');
  const KEY = 'fuski-confins-v1' + (F.RAPIDE && !slot ? '-rapide' : '') + (slot ? '-' + slot : '');
  let mem = null;
  PF.CLE = KEY; PF.relire = () => { mem = null; };
  PF.OBJ_AVANT = { faille: 100, 'mer-de-verre': 165, dunes: 100, fonderie: 120, givre: 90, arche: 80, brouillon: 160 }; // temps objectifs d'avant le test V1
  PF.sauvegarde = () => {
    if (mem) return mem;
    let d = null;
    if (!JETABLE) try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { d = null; }
    mem = Object.assign({ v: 1, introVue: false, niveaux: {} }, d || {});
    // test V1 : temps objectifs plus serrés. Une étoile de temps déjà gagnée avec l'ancien objectif reste gagnée.
    if (!mem.obj2) {
      mem.obj2 = 1;
      Object.entries(PF.OBJ_AVANT).forEach(([id, max]) => { const r = mem.niveaux[id]; if (r && r.temps != null && r.temps <= max) r.tempsOk = 1; });
    }
    const sc = qs.get('scenario') || '';
    if (JETABLE && /^confins/.test(sc) && sc !== 'confins-intro') mem.introVue = true; // scénarios des Confins : on saute l'intro
    if (JETABLE && sc === 'confins-tout') mem.tout = true; // carte entière : tous les mondes ouverts, M7 visible
    return mem;
  };
  PF.ecrire = () => { if (!JETABLE && mem && !(F.autreOnglet && F.autreOnglet())) try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { } };
  PF.resultat = id => { const s = PF.sauvegarde(); return s.niveaux[id] || (s.niveaux[id] = { fini: false, etoiles: 0, temps: null, eclats: [0, 0, 0], sansDegat: false, essais: 0 }); };
  PF.bonusFroid = () => !!PF.sauvegarde().bonusFroid;
  PF.toutParfait = () => PF.MONDES.every(m => { const d = PF.niveauDu(m); return !!d && PF.etoilesDe(d) >= 3; }); // les 21 étoiles
  PF.effacer = () => { mem = { v: 1, introVue: false, niveaux: {} }; PF.ecrire(); };

  /* ---------- Étoiles (test Confins 1) ----------
     Trois buts séparés, chacun gagné une fois pour toutes, même sur des parties différentes :
     ★ niveau fini · ★ les 3 Éclats du Signal trouvés (cumulés) · ★ meilleur temps sous le temps objectif.
     Le « sans dégât » ne donne plus d'étoile (il reste noté au bilan). */
  PF.buts = (def, r) => [!!r.fini, r.eclats.every(Boolean), !!r.tempsOk || (r.temps != null && r.temps <= def.tempsObjectif)];
  PF.etoilesDe = def => { const r = PF.resultat(def.id); r.etoiles = PF.buts(def, r).filter(Boolean).length; return r.etoiles; }; // recalcule (les anciennes sauvegardes suivent la nouvelle règle)
  PF.fmt = s => { if (s == null) return '–:––'; const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r < 10 ? '0' : ''}${r.toFixed(2)}`; };
  PF.fmtCourt = s => { if (s == null) return '–:––'; if (s % 1) return PF.fmt(s); const m = Math.floor(s / 60), r = Math.floor(s - m * 60); return `${m}:${r < 10 ? '0' : ''}${r}`; };

  /* ---------- Commandes : clavier (flèches, ZQSD ou WASD) et manette ----------
     gauche ← Q A · droite → D · saut ↑ Z W · bas ↓ S · POUVOIR Espace (aussi X J Maj C K) · pause Échap P
     Le pouvoir est unique (réacteur OU arc à souder) : une seule touche le déclenche, dans tous les niveaux. */
  const held = {};
  const ACT = {
    arrowleft: ['g'], q: ['g'], a: ['g'],
    arrowright: ['d'], d: ['d'],
    arrowup: ['h', 'saut'], z: ['h', 'saut'], w: ['h', 'saut'],
    arrowdown: ['b'], s: ['b'],
    ' ': ['pouvoir', 'ok'], enter: ['ok'],
    x: ['pouvoir'], j: ['pouvoir'], shift: ['pouvoir'], c: ['pouvoir'], k: ['pouvoir'],
    escape: ['pause', 'passer'], p: ['pause']
  };
  const keyOf = e => (e.key || '').toLowerCase();
  PF.touches = { held };
  PF.ecoute = cb => { // cb(action, e) à chaque appui ; renvoie de quoi arrêter l'écoute
    const kd = e => {
      if (!PF.on) return;
      const acts = ACT[keyOf(e)];
      if (keyOf(e) === 'm') return; // M coupe le son (géré par le jeu)
      if (acts) { e.preventDefault(); e.stopPropagation(); }
      if (!acts) return;
      const first = e._pfPremier != null ? e._pfPremier : (e._pfPremier = !held[keyOf(e)]); // plusieurs écouteurs (écran volant + écrans) : même verdict pour tous
      held[keyOf(e)] = true;
      if (first) acts.forEach(a => cb(a, e));
    };
    const ku = e => { delete held[keyOf(e)]; if (ACT[keyOf(e)] && PF.on) { e.preventDefault(); e.stopPropagation(); } };
    const bl = () => { for (const k in held) delete held[k]; };
    addEventListener('keydown', kd, true); addEventListener('keyup', ku, true); addEventListener('blur', bl);
    return () => { removeEventListener('keydown', kd, true); removeEventListener('keyup', ku, true); removeEventListener('blur', bl); bl(); };
  };
  const tenu = a => { for (const k in held) if (held[k] && ACT[k] && ACT[k].includes(a)) return true; return false; };
  /* Manette (disposition standard) : stick ou croix, A saut, B / X / Y / gâchettes pouvoir, Start pause. */
  let gpPrev = {};
  PF.manette = () => {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const g = { g: false, d: false, h: false, b: false, saut: false, pouvoir: false, pause: false, ok: false, branchee: false };
    for (const p of pads) {
      if (!p || !p.connected) continue;
      g.branchee = true;
      const B = i => !!(p.buttons[i] && p.buttons[i].pressed), ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      g.g = g.g || ax < -0.4 || B(14); g.d = g.d || ax > 0.4 || B(15); g.h = g.h || ay < -0.5 || B(12); g.b = g.b || ay > 0.5 || B(13);
      g.saut = g.saut || B(0); g.pouvoir = g.pouvoir || B(1) || B(2) || B(3) || B(4) || B(5) || B(6) || B(7);
      g.pause = g.pause || B(9); g.ok = g.ok || B(0);
    }
    const pressed = {}; for (const k in g) pressed[k] = g[k] && !gpPrev[k];
    gpPrev = g;
    return { g, pressed };
  };
  // état des commandes pour le moteur (booléens « tenus » ; le moteur calcule lui-même les appuis)
  PF.lire = gp => ({
    g: tenu('g') || gp.g, d: tenu('d') || gp.d, h: tenu('h') || gp.h, b: tenu('b') || gp.b,
    saut: tenu('saut') || gp.saut, pouvoir: tenu('pouvoir') || gp.pouvoir
  });
  PF.tenu = tenu;

  /* ---------- Sons : tout passe par F.Sfx (Web Audio, aucun fichier) ---------- */
  PF.son = n => F.Sfx && F.Sfx.play(n);
  PF.musique = n => F.Sfx && F.Sfx.music(n);

  /* ---------- Pour le jeu principal ---------- */
  F.modePleinEcran = () => !!((F.Flight && F.Flight.on) || PF.on);
})(window.F);
