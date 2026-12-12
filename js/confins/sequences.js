/* Fuski · Les Confins · séquences scriptées (cinématiques faites avec le moteur du jeu).

   ================= COMMENT CRÉER UNE CINÉMATIQUE =================
   1. Un décor : soit un vrai niveau (la séquence de fin se joue dans le niveau), soit une « scène »
      déclarée avec PF.scene({ id, sections, ciel }) : même format qu'un niveau, mais hors de la carte.
   2. Une liste d'étapes, jouées l'une après l'autre. Chaque étape est un petit objet :
        { attendre: 1.5 }                                  pause (s)
        { marcher: 39, vitesse: 95 }                       Muski marche jusqu'à la colonne 39 (tuiles)
        { sauter: true }  { regarder: 1 }                  saut ; se tourner (1 droite, -1 gauche)
        { camera: { x: 31, y: 10, z: 1.25, v: 2 } }        centre de la caméra en tuiles, zoom, douceur (plus petit = plus lent)
        { camera: 'joueur' }                               la caméra reprend le joueur
        { dire: 'Texte…', qui: 'Muski', duree: 3 }         sous-titre tapé lettre à lettre + voix de Muski
        { titre: 'LES CONFINS', sous: '…', duree: 3 }      grand titre
        { bandes: 1, duree: 0.8 }                          bandes noires (1) ou non (0)
        { fondu: 1, duree: 1 }                             vers le noir (1) ou depuis le noir (0)
        { son: 'cnSignal' }  { musique: 'confins' }        sons et musiques de F.Sfx
        { ambiance: { mystere: 1 }, duree: 4 }             fait glisser une valeur de W.amb (lumière, signal…)
        { effet: 'etincelles' | 'signal' | 'tremblement' }
        { appel: (W, R) => … }                             n'importe quel code
        { ensemble: [ étape, étape… ] }                    plusieurs étapes en même temps (attend la plus longue)
      Ajouter « enFond: true » à une étape la lance sans attendre sa fin (la suite démarre aussitôt).
   3. La lancer : PF.Sequence(etapes, { W, R }) puis seq.maj(dt) à chaque image, jusqu'à seq.fini.
      seq.passer() la coupe net (le joueur maintient Échap, Espace ou Entrée).
   Exemples complets : PF.INTRO (cinématique d'intro), PF.FIN_NIVEAU (fin de niveau) et PF.ARRIVEE (arrivée dans un monde), plus bas.
   ================================================================== */
(function (F) {
  const PF = F.PF, T = PF.T, C = PF.COUL;

  PF.Sequence = function (etapes, ctx) {
    const W = ctx.W, R = ctx.R, cmd = { vmax: 0 };
    W.pilote = () => Object.assign({}, cmd);   // la séquence tient les commandes de Muski
    const fils = [];
    const seq = { fini: false, t: 0 };
    const lance = (st, enFond) => { const h = demarre(st); if (enFond) fils.push(h); return h; };
    function demarre(st) {
      if (st.attendre != null) { let t = st.attendre; return { maj: dt => (t -= dt) <= 0 }; }
      if (st.marcher != null) {
        const cible = (st.marcher + 0.5) * T;
        return { maj: () => { const p = W.p, cx = p.x + p.w / 2, d = cible - cx; cmd.vmax = st.vitesse || 120; cmd.d = d > 4; cmd.g = d < -4; if (Math.abs(d) <= 4 && p.sol) { cmd.d = cmd.g = false; return true; } return false; } };
      }
      if (st.sauter) { let t = st.duree || 0.25; cmd.saut = true; return { maj: dt => { t -= dt; if (t <= 0) { cmd.saut = false; return true; } } }; }
      if (st.regarder) { W.p.face = st.regarder; return { maj: () => true }; }
      if (st.camera) {
        if (st.camera === 'joueur') { R.camScript = null; return { maj: () => true }; }
        const c = st.camera; R.camScript = { x: (c.x + 0.5) * T, y: (c.y + 0.5) * T, z: c.z || 1, v: c.v || 2.2, vz: c.vz || c.v || 2, libre: c.libre };
        if (c.immediat) { R.cam.x = R.camScript.x; R.cam.y = R.camScript.y; R.cam.z = R.camScript.z; }
        let t = st.duree || 0; return { maj: dt => (t -= dt) <= 0 };
      }
      if (st.dire) {
        const d = st.duree || Math.max(2.2, st.dire.length / 16);
        R.cine.sous = { texte: st.dire, qui: st.qui || 'Muski', t: 0, d };
        if (F.Sfx && F.Sfx.robot) F.Sfx.robot(Math.min(14, Math.ceil(st.dire.length / 5)));
        return { maj: dt => { R.cine.sous.t += dt; if (R.cine.sous.t >= d) { R.cine.sous = null; return true; } } };
      }
      if (st.titre) { const d = st.duree || 3; R.cine.titre = { texte: st.titre, sous: st.sous, t: 0, d }; PF.son('cnTitle'); return { maj: dt => { R.cine.titre.t += dt; if (R.cine.titre.t >= d) { R.cine.titre = null; return true; } } }; }
      if (st.bandes != null) return glisse(R.cine, 'bandes', st.bandes, st.duree || 0.8);
      if (st.fondu != null) return glisse(R.cine, 'fondu', st.fondu, st.duree || 1);
      if (st.ambiance) { const ks = Object.keys(st.ambiance), hs = ks.map(k => glisse(W.amb, k, st.ambiance[k], st.duree || 0)); return { maj: dt => hs.map(h => h.maj(dt)).every(Boolean) }; }
      if (st.son) { PF.son(st.son); return { maj: () => true }; }
      if (st.musique !== undefined) { PF.musique(st.musique); return { maj: () => true }; }
      if (st.effet) {
        const p = W.p, x = p.x + p.w / 2, y = p.y;
        if (st.effet === 'etincelles') R.gerbe(x, y - 6, 16, C.ambre, 160, 300);
        if (st.effet === 'signal') { R.anneau(x - p.face, y - 6, C.cyan, 60); R.gerbe(x, y - 8, 10, C.cyan, 120, 0); }
        if (st.effet === 'tremblement') R.shake = st.force || 8;
        return { maj: () => true };
      }
      if (st.appel) { st.appel(W, R); return { maj: () => true }; }
      if (st.ensemble) { const hs = st.ensemble.map(s => demarre(s)); const ok = hs.map(() => false); return { maj: dt => { hs.forEach((h, i) => { if (!ok[i]) ok[i] = !!h.maj(dt); }); return ok.every(Boolean); } }; }
      return { maj: () => true };
    }
    function glisse(o, k, vers, d) { const de = typeof o[k] === 'number' ? o[k] : 0; let t = 0; if (typeof vers !== 'number') { o[k] = vers; return { maj: () => true }; } return { maj: dt => { t += dt; const a = d ? Math.min(1, t / d) : 1, e = a * a * (3 - 2 * a); o[k] = de + (vers - de) * e; return a >= 1; } }; }
    let i = 0, cour = null;
    seq.maj = dt => {
      if (seq.fini) return true;
      seq.t += dt;
      for (let k = fils.length - 1; k >= 0; k--) if (fils[k].maj(dt)) fils.splice(k, 1);
      while (!seq.fini) {
        if (!cour) {
          if (i >= etapes.length) { if (!fils.length) termine(); break; }
          const st = etapes[i++];
          if (st.enFond) { lance(st, true); continue; }
          cour = demarre(st);
        }
        if (cour.maj(dt)) { cour = null; dt = 0; continue; }
        break;
      }
      return seq.fini;
    };
    function termine() { seq.fini = true; W.pilote = null; R.camScript = null; R.cine.sous = null; R.cine.titre = null; if (ctx.fin) ctx.fin(); }
    seq.passer = () => { if (!seq.fini) termine(); };
    return seq;
  };

  /* ================= Cinématique d’intro des Confins (≈ 28 s, mesurée) =================
     0–5 s   calme : Muski arrive au bord de la zone connue et regarde l'horizon
     5–12 s  le Signal : son antenne capte un bip, une pulsation monte du fond de la Faille
     12–20 s révélation : la caméra glisse à droite et dévoile la Faille de l'Aube
     20–28 s décision : Muski se prépare, une réplique, il saute ; le titre apparaît
     28–29 s fondu vers la carte (le premier niveau s'y allume) */
  PF.INTRO = [
    { camera: { x: 31, y: 9.6, z: 1.3, immediat: true } },
    { bandes: 1, duree: 0.01, enFond: true },
    { fondu: 0, duree: 1.4, enFond: true },
    { musique: 'confins' },
    { marcher: 39, vitesse: 120 },
    { regarder: 1 },
    { attendre: 0.5 },
    { ensemble: [{ son: 'cnSignal' }, { effet: 'signal' }, { ambiance: { signalX: 91.5 * T } }, { ambiance: { antenne: C.cyan, lueur: 0.9 } }, { ambiance: { signal: 1 }, duree: 1.2 }, { sauter: true, duree: 0.08 }] },
    { attendre: 0.8 },
    { dire: 'Ce bip… c’est le Signal. Mais cette fois, il vient d’en bas.', duree: 3.6 },
    { son: 'cnSignal', enFond: true },
    { attendre: 0.8 },
    { ensemble: [{ camera: { x: 72, y: 9.4, z: 0.8, v: 0.75 } }, { son: 'cnSwell' }, { ambiance: { mystere: 1 }, duree: 4.5, enFond: true }] },
    { attendre: 5.6 },
    { camera: { x: 37, y: 10, z: 1.2, v: 2.2 } },
    { attendre: 1.1 },
    { ensemble: [{ ambiance: { antenne: C.vert, lueur: 0.6 } }, { effet: 'etincelles' }, { son: 'cnClank' }] },
    { dire: 'Une balise de l’Aube, tout au fond. Je vais voir.', duree: 3 },
    { marcher: 45, vitesse: 170, enFond: true },
    { attendre: 0.45 },
    { sauter: true, duree: 0.3 },
    { titre: 'LES CONFINS', sous: 'au-delà de la zone connue', duree: 2.9 },
    { fondu: 1, duree: 0.9 }
  ];

  /* Fin de niveau (se joue dans le niveau) : Muski rejoint la balise, qui s'allume. */
  PF.FIN_NIVEAU = (balise, def) => def && def.fin ? def.fin(balise, def) : [ // champ « fin » du niveau : sa propre séquence (M7 : pas de balise)
    { bandes: 1, duree: 0.6, enFond: true },
    { camera: { x: balise.x / T - 0.5, y: balise.y / T + 1, z: 1.35, v: 2.5 }, enFond: true },
    { marcher: Math.floor((balise.x + balise.w / 2) / T), vitesse: 110 },
    { regarder: 1 },
    { dire: (def && def.replique) || 'Coordonnées reçues. Il y a d’autres balises… plus loin.', duree: 2.8 }, // réplique du monde : champ « replique » du niveau
    { fondu: 0.75, duree: 0.6 }
  ];

  /* Arrivée dans un monde (premier essai d'un niveau, environ 4,5 s) : la balise d'arrivée posée au départ
     (module « portail ») s'allume, Muski en sort, le nom du monde s'affiche. Même séquence pour M1 à M7 :
     seule la couleur du monde change (PF.MONDES[…].c). */
  PF.ARRIVEE = (W, def) => {
    const m = PF.mondeDe(def) || { code: '', monde: '', c: C.cyan }, p = W.p, cx = p.x + p.w / 2, bas = p.y + p.h;
    const portail = W.ents.find(e => e.type === 'portail');
    return [
      { appel: () => { p.cache = true; if (portail) portail.couleur = m.c; } },
      { bandes: 1, duree: 0.5, enFond: true },
      { camera: { x: cx / T - 0.5, y: bas / T - 1.5, z: 1.35, immediat: true } },
      { attendre: 0.7 },
      { appel: (W, R) => { if (portail) portail.flash = 1; PF.son('pfBorne'); R.anneau(cx, bas - 16, m.c, 70); R.gerbe(cx, bas - 14, 18, m.c, 220, 200); R.shake = 4; } },
      { attendre: 0.35 },
      { appel: (W, R) => { p.cache = false; p.invul = 0; R.gerbe(cx, bas - 10, 10, C.ink, 120, 300); } },
      { titre: m.code ? `${m.code} · ${m.monde}` : def.nom, sous: def.nom, duree: 2.6 },
      { ensemble: [{ bandes: 0, duree: 0.5 }, { camera: 'joueur' }] }
    ];
  };

  /* Décor de l'intro : le bord de la base (épaves, panneau) puis la Faille, en contrebas. */
  PF.scene({
    id: 'bord', nom: 'Le bord de la zone connue', ciel: ['#141a2e', '#3a2440', '#b0583a'], tempsObjectif: 999,
    sections: [{
      nom: '',
      lignes: [
        '....................................................................................................',
        '....................................................................................................',
        '....................................................................................................',
        '....................................................................................................',
        '....................................................................................................',
        '....................................................................................................',
        '....................................................................................................',
        '....................................................................................................',
        '....................................................................................................',
        '..................................................................##................................',
        '..................................................................##................................',
        '...............................................###................##................................',
        '..........................@....................###................##...............###..............',
        '##########################################.....###................##...............###..............',
        '##########################################.....###................##...............###..............',
        '##########################################.....###................##...............###.....G........',
        '####################################################################################################',
        '####################################################################################################'
      ],
      objets: [
        { type: 'decor', quoi: 'pylone', x: 4, y: 12 },
        { type: 'decor', quoi: 'carcasse', x: 13, y: 12, angle: -0.5, nom: 'AUBE·07' },
        { type: 'decor', quoi: 'epave', x: 21, y: 12 },
        { type: 'decor', quoi: 'bord', x: 34, y: 12 },
        { type: 'decor', quoi: 'tour', x: 56, y: 15, haut: 7 },
        { type: 'decor', quoi: 'cristaux', x: 61, y: 15, taille: 1.3 },
        { type: 'decor', quoi: 'tour', x: 76, y: 15, haut: 9 },
        { type: 'decor', quoi: 'cristaux', x: 80, y: 15, taille: 1.6 },
        { type: 'decor', quoi: 'cristaux', x: 95, y: 15 },
        { type: 'guepe', x: 59, y: 6, ampl: 4 },
        { type: 'guepe', x: 79, y: 7, ampl: 3 }
      ]
    }]
  });
})(window.F);
