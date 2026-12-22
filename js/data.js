window.F = window.F || {};
// Interrupteurs de test (?vitesse, ?scenario, ?rapide, ?partie) : seulement sur ton ordinateur. En ligne, on les ignore (audit de sécurité).
window.F.LOCAL = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname);
window.F.Q = new URLSearchParams(window.F.LOCAL ? location.search : '');
/* Fuski · données du jeu (jalon J0). Tous les chiffres sont des valeurs de départ, à régler en jouant. */
window.F = window.F || {};
(function (F) {
  F.VERSION = 1;

  F.RES = {
    ferraille: { n: 'Ferraille', s: 'FERR', c: '#a39a8c' },
    fer: { n: 'Minerai de fer', s: 'FER', c: '#9aa9b8' },
    cuivre: { n: 'Minerai de cuivre', s: 'CU', c: '#e0894f' },
    carbone: { n: 'Carbone', s: 'C', c: '#8b8f98' },
    eau: { n: 'Eau', s: 'EAU', c: '#5cc8f0' },
    lfer: { n: 'Lingot de fer', s: 'L.FE', c: '#c7d0da' },
    lcuivre: { n: 'Lingot de cuivre', s: 'L.CU', c: '#f0a35e' },
    tole: { n: 'Tôle', s: 'TÔLE', c: '#b8c4cf' },
    fil: { n: 'Fil', s: 'FIL', c: '#ffcf5c' },
    ergol: { n: 'Ergol', s: 'ERG', c: '#ff7a59' },
    titane: { n: 'Titane', s: 'TI', c: '#c3b8ff' },
    glace: { n: 'Glace', s: 'GLACE', c: '#9fe3ff' },
    methalox: { n: 'Méthalox', s: 'CH₄', c: '#7be0c3' },
    soufre: { n: 'Soufre', s: 'S', c: '#e8d44d' },
    hydrogene: { n: 'Hydrogène', s: 'H₂', c: '#fbe3b0' }
  };
  F.SILOS = ['ferraille', 'fer', 'cuivre', 'carbone', 'eau', 'lfer', 'lcuivre', 'tole', 'fil', 'ergol', 'titane', 'glace', 'methalox', 'soufre', 'hydrogene'];
  F.SILO_CAP = [300, 600, 1400, 3000];
  F.SILO_UP = [{ tole: 20 }, { tole: 80, lfer: 40 }, { tole: 250, fil: 80 }];

  /* Monte-charge : objets remontés par minute (foreuses et pompes). */
  F.LIFT = [30, 60, 120, 240];
  // test V1 : neuf étages, neuf améliorations. Descendre le monte-charge d'un étage ouvre la couche ET remonte plus d'objets.
  // F.LIFT (au-dessus) ne sert plus que de plancher aux parties d'avant : S.liftLv ne monte plus, personne ne perd de débit.
  F.LIFT_ET = [30, 45, 60, 80, 105, 130, 180, 240, 300]; // débit (objets /min) avec 1, 2 … 9 étages ouverts
  F.LIFT_UP = [null, { lfer: 8 }, { lfer: 12 }, { lfer: 15 }, { lfer: 20 }, { lfer: 25 }, { lfer: 40, tole: 30 }, { tole: 60, fil: 20, alliage: 10 }, { tole: 120, fil: 40, puce: 5 }]; // prix de l'étage, par couche

  F.COLS = 16;
  F.ROWS = 7;
  F.LAYERS = [
    { d: -10, n: 'Terre et fer', c: '#3b3226' },
    { d: -20, n: 'Fer', c: '#363029' },
    { d: -30, n: 'Fer et cuivre', c: '#3a2d25' },
    { d: -40, n: 'Cuivre', c: '#3d2a22' },
    { d: -55, n: 'Carbone', c: '#27272c' },
    { d: -70, n: 'Nappe d\'eau', c: '#1f2a33' },
    { d: -90, n: 'Roche chaude', c: '#3b1f1c' }
  ];
  F.baseT = r => 14 + 7 * r - (F.PF && F.PF.bonusFroid && F.PF.bonusFroid() ? 10 : 0); // − 10 °C pour toujours après l'outro des Confins (confins/socle.js)
  // butin des paliers du puits, couche par couche
  F.PALIER_RES = ['fer', 'fer', 'cuivre', 'cuivre', 'carbone', 'eau', 'ferraille'];
  F.PALIER_N = [10, 15, 15, 20, 20, 30, 40];
  F.VEINS_PLAN = [['fer', 'fer'], ['fer', 'fer'], ['fer', 'cuivre'], ['cuivre', 'cuivre'], ['carbone', 'carbone'], ['eau', 'eau'], ['chaleur', 'chaleur']];
  F.VEIN = {
    fer: { n: 'Fer', out: 'fer', c: '#9aa9b8' },
    cuivre: { n: 'Cuivre', out: 'cuivre', c: '#e0894f' },
    carbone: { n: 'Carbone', out: 'carbone', c: '#8b8f98' },
    eau: { n: 'Eau', out: 'eau', c: '#5cc8f0' },
    chaleur: { n: 'Roche chaude', c: '#ff6b35', lock: 'Exploitable après la conquête de Brasier.', unlock: S => !!(S.worlds && S.worlds.brasier && S.worlds.brasier.landed), mach: 'echangeur' }
  };

  /* Machines. t = durée d'un cycle (s), heat = °C ajoutés à la couche quand elle tourne, wear = % d'usure par minute. */
  F.MACH = {
    foreuse: { n: 'Foreuse', d: 'Extrait le minerai de la veine.', cost: [{ ferraille: 20 }, { lfer: 10 }], t: 4, heat: 6, wear: 0.8, lift: true },
    pompe: { n: 'Pompe', d: 'Tire l\'eau de la nappe et la remonte par son propre tuyau (pas par le monte-charge).', cost: [{ lfer: 15, tole: 5 }], t: 2, heat: 3, wear: 0.5, out: { eau: 1 } }, // test final : l'eau ne prend plus de place dans le monte-charge (sinon la raffinerie restait 30 min sans eau)
    fonderie: {
      n: 'Fonderie', d: 'Fond le minerai en lingots.', cost: [{ ferraille: 30 }, { lfer: 20 }], t: 6, heat: 14, wear: 0.5,
      recipes: { fer: { n: 'Fer', in: { fer: 2 }, out: { lfer: 1 } }, cuivre: { n: 'Cuivre', in: { cuivre: 2 }, out: { lcuivre: 1 } } }
    },
    presse: { n: 'Presse', d: '2 lingots de fer → 1 tôle.', cost: [{ lfer: 20 }], t: 8, heat: 8, wear: 0.5, in: { lfer: 2 }, out: { tole: 1 } },
    trefilerie: { n: 'Tréfilerie', d: '1 lingot de cuivre → 2 fils.', cost: [{ lfer: 20, tole: 5 }], t: 6, heat: 5, wear: 0.5, in: { lcuivre: 1 }, out: { fil: 2 } },
    radiateur: { n: 'Radiateur', d: 'Refroidit sa couche de 18 °C, sans rien consommer.', cost: [{ tole: 10 }], heat: -18, always: true },
    refroidisseur: { n: 'Refroidisseur à eau', d: 'Consomme de l\'eau pour refroidir sa couche de 35 °C.', cost: [{ tole: 20, fil: 10 }], t: 8, heat: -35, wear: 0.3, in: { eau: 1 }, out: {} }
  };
  // J7 : posé sur une veine de roche chaude (−90 m), après Brasier
  F.MACH.echangeur = { n: 'Échangeur géothermique', d: 'Se pose sur une veine de roche chaude. Pompe la chaleur de la roche : refroidit sa couche de 25 °C et accélère toutes les machines de la base de 8 % (jusqu\'à 4 échangeurs).', cost: [{ tole: 60, titane: 30, soufre: 20 }], heat: -25, always: true,
    unlock: S => !!(S.worlds && S.worlds.brasier && S.worlds.brasier.landed), lockMsg: 'Plans à trouver sur Brasier.' };
  F.GEO = 0.08; F.GEO_MAX = 4;
  F.geoBonus = S => 1 + F.GEO * Math.min(F.GEO_MAX, S.grid.filter(c => c.m && c.m.type === 'echangeur').length);
  F.veinLock = (S, v) => { const V = F.VEIN[v]; return V && V.lock && !(V.unlock && V.unlock(S)) ? V.lock : ''; };
  F.FREE_BUILD = ['fonderie', 'presse', 'trefilerie', 'atelier', 'raffinerie', 'sabatier', 'radiateur', 'refroidisseur'];

  /* Pièces de fusée (jalon J1). m = masse à vide (t), th = poussée (kN), isp (s), f = ergol (t), t = fabrication (s), h/w = dessin. */
  // test final (« réduire la construction de fusée, il y aura beaucoup d'échecs au début ») : les quatre pièces du départ
  // (nacelle, Étincelle, réservoirs S et M) se fabriquent un tiers plus vite
  F.PARTS = {
    nacelle: { n: 'Nacelle de Muski', k: 'nacelle', d: 'Le poste de pilotage. Au sommet de la fusée.', m: 0.8, cost: { tole: 20, fil: 15, lcuivre: 5 }, t: 200, h: 26, w: 24 },
    etincelle: { n: 'Moteur Étincelle', k: 'moteur', d: '120 kN, Isp 285 s. Petit et léger.', m: 1.0, th: 120, isp: 285, cost: { tole: 15, lfer: 20, fil: 10 }, t: 160, h: 24, w: 22 },
    tonnerre: { n: 'Moteur Tonnerre', k: 'moteur', d: '400 kN, Isp 290 s. Lourd mais très puissant.', m: 3.0, th: 400, isp: 290, cost: { tole: 50, lfer: 60, fil: 30, lcuivre: 20 }, t: 450, h: 30, w: 32 },
    resS: { n: 'Réservoir S', k: 'reservoir', d: '2 t d\'ergol.', m: 0.25, f: 2, cost: { tole: 10 }, t: 60, h: 16, w: 24 },
    resM: { n: 'Réservoir M', k: 'reservoir', d: '6 t d\'ergol.', m: 0.6, f: 6, cost: { tole: 25 }, t: 120, h: 30, w: 26 },
    resL: { n: 'Réservoir L', k: 'reservoir', d: '16 t d\'ergol.', m: 1.5, f: 16, cost: { tole: 60, lfer: 10 }, t: 270, h: 54, w: 32 },
    decoupleur: { n: 'Découpleur', k: 'decoupleur', d: 'Sépare deux étages : celui du dessous tombe une fois vide.', m: 0.1, cost: { tole: 6, fil: 4 }, t: 90, h: 6, w: 30 },
    coiffe: { n: 'Coiffe', k: 'coiffe', d: 'Protège le sommet pendant la montée.', m: 0.2, cost: { tole: 8 }, t: 60, h: 18, w: 24 },
    ailerons: { n: 'Ailerons', k: 'ailerons', d: 'Stabilisent la montée (premier vol).', m: 0.15, cost: { tole: 6, lfer: 4 }, t: 60, h: 12, w: 26 },
    pieds: { n: 'Pieds d\'atterrissage', k: 'pieds', d: 'Pour se poser (touche G en vol).', m: 0.3, cost: { lfer: 15, tole: 5 }, t: 120, h: 12, w: 26 },
    parachute: { n: 'Parachute', k: 'parachute', d: 'Freine la descente là où il y a de l\'air.', m: 0.15, cost: { fil: 20, carbone: 10 }, t: 120, h: 8, w: 14 },
    kit: { n: 'Kit extracteur', k: 'charge', d: 'Charge utile : un extracteur à poser sur un monde conquis.', m: 3.0, cost: { tole: 60, lfer: 40, fil: 30 }, t: 600, h: 26, w: 26 }
  };
  // Débloqué par le vestige de l'Aube trouvé au premier atterrissage sur Opaline.
  F.PARTS.eclair = { n: 'Moteur Éclair-V', k: 'moteur', d: '60 kN, Isp 345 s. Léger et économe : idéal pour l\'étage du haut et les atterrissages.', m: 0.6, th: 60, isp: 345, cost: { tole: 10, titane: 15, fil: 10 }, t: 300, h: 22, w: 20, unlock: S => !!(S.worlds && S.worlds.opaline && S.worlds.opaline.landed), lockMsg: 'Plan à trouver sur Opaline.' };
  // J4 : débloqués par les vestiges d'Ocre (capteur de CO₂, moteur au méthane) et de Givre (dépôt de l'Aube).
  F.PARTS.methane = { n: 'Moteur Méthane-R', k: 'moteur', fuel: 'methalox', d: '520 kN, Isp 330 s : le plus puissant. Brûle du méthalox : tout son étage se remplit de méthalox.', m: 2, th: 520, isp: 330, cost: { tole: 20, titane: 20, fil: 15 }, t: 300, h: 28, w: 26, unlock: S => !!(S.worlds && S.worlds.ocre && S.worlds.ocre.landed), lockMsg: 'Plan à trouver sur Ocre.' };
  F.PARTS.resX = { n: 'Réservoir isolé', k: 'reservoir', d: '22 t d\'ergol dans une coque en titane : léger pour sa taille.', m: 1.1, f: 22, cost: { tole: 40, titane: 30 }, t: 330, h: 62, w: 32, unlock: S => !!(S.worlds && S.worlds.givre && S.worlds.givre.landed), lockMsg: 'Plan à trouver sur Givre.' };
  // J7 : bouclier (plans de Brasier) et écope (pour Colosse)
  F.PARTS.bouclier = { n: 'Bouclier thermique', k: 'bouclier', d: 'Céramique au soufre sous la nacelle : la capsule chauffe deux fois moins (Brasier, Colosse).', m: 0.5, cost: { soufre: 30, titane: 15, tole: 10 }, t: 360, h: 8, w: 30, unlock: S => !!(S.worlds && S.worlds.brasier && S.worlds.brasier.landed), lockMsg: 'Plan à trouver sur Brasier.' };
  F.PARTS.ecope = { n: 'Écope à hydrogène', k: 'charge', d: 'Charge utile pour Colosse : une station qui écume la haute atmosphère. Elle compte comme un extracteur.', m: 2.5, cost: { tole: 50, titane: 30, fil: 30 }, t: 600, h: 26, w: 28, unlock: S => !!(S.worlds && S.worlds.brasier && S.worlds.brasier.landed && S.worlds.givre && S.worlds.givre.landed), lockMsg: 'Après la conquête de Brasier et de Givre.' };
  // J8 : modules de l'Arche, un par section (et par monde) ; un seul par lancement
  const archeOk = S => !!(S.worlds && S.worlds.colosse && S.worlds.colosse.landed);
  [['modCoque', 'Module · coque', 'Un anneau de coque, en tôle de Garock.', { tole: 80, lfer: 40, fil: 20 }],
   ['modReacteur', 'Module · réacteur', 'Un cœur de réacteur gainé de titane d’Opaline.', { titane: 60, fil: 40, lcuivre: 20 }],
   ['modSerre', 'Module · serre', 'Une serre pour l’équipage, arrosée à la glace d’Ocre.', { glace: 60, carbone: 40, tole: 20 }],
   ['modBouclier', 'Module · bouclier solaire', 'Des plaques au soufre de Brasier contre les tempêtes d’étoiles.', { soufre: 50, titane: 20, tole: 20 }],
   ['modCryo', 'Module · caissons', 'Des caissons de sommeil, refroidis au méthalox, comme ceux de Givre.', { glace: 40, methalox: 40, titane: 20, fil: 20 }],
   ['modCuve', 'Module · cuve', 'Une cuve à hydrogène pour le grand voyage.', { hydrogene: 60, tole: 40, titane: 20 }]
  ].forEach(([k, n, d, cost]) => { F.PARTS[k] = { n, k: 'module', d: d + ' Charge de 4 t pour l’Arche : un module par lancement.', m: 4, cost, t: 540, h: 28, w: 30, unlock: archeOk, lockMsg: 'Après la conquête de Colosse.' }; });
  F.partLocked = (S, k) => !!(F.PARTS[k].unlock && !F.PARTS[k].unlock(S));
  F.PART_CAP = 6; // pièces stockées de chaque sorte dans le hangar

  /* Mondes à conquérir (J3 : Opaline ; J4 : Ocre et Givre). Chaque monde a sa navigation, son atterrissage et sa ressource.
     voyage : s de trajet ; transfer : Δv de l'injection depuis l'orbite de Garock ; cycle : s par unité et par extracteur (×qualité) ;
     navEvery / navT / navLoad : une navette part toutes les navEvery s, voyage navT s, porte navLoad unités vers le quai.
     land : g, densité de l'air au sol (rho0), relief (amp), demi-largeur de la zone de pose (pad), vent, geysers, rebonds. */
  F.CONQ = {
    opaline: {
      n: 'Opaline', res: 'titane', nav: 'fenetre', voyage: 1200, transfer: 1500, extMax: 6, cycle: 14, stockCap: 400, navEvery: 240, navT: 150, navLoad: 60,
      dvPlan: 5200, sci: 120, zone: 'gisement de titane', need: null,
      land: { g: 1.62, rho0: 0, R: 120000, amp: 2.2, pad: 30, warp: 2, spawn: { x: [-500, -800], y: 1600, vx: 30, vy: -35, a: -0.5 },
        ground: ['#2b2d42', '#5c5f7e'], sky: [[9, 8, 18], [24, 22, 40]], mark: '#c3b8ff', ext: ['#d9dce4', '#b9bdcb'] },
      story: 'Près du gisement, une balise à moitié enterrée porte le sigle de l\'Aube. Dedans : un plan de moteur, et un journal de bord. Le pilote y parle de Garock, de la base, d\'un petit robot laissé en veille « au cas où ». Muski écoute le journal jusqu\'au bout. La voix du pilote, c\'est la sienne.',
      unlockTxt: 'Plan trouvé dans la balise : moteur Éclair-V (atelier).', storyLine: 'Je… crois que je suis déjà venu ici. On en reparlera. Plus tard.'
    },
    ocre: {
      n: 'Ocre', res: 'glace', nav: 'couloir', voyage: 1200, transfer: 3000, extMax: 5, cycle: 7, stockCap: 600, navEvery: 300, navT: 600, navLoad: 100,
      dvPlan: 6600, sci: 200, zone: 'plateau de glace', need: 'opaline',
      land: { g: 3.7, rho0: 0.12, R: 200000, amp: 3.2, pad: 18, warp: 3, chuteAlt: 3000, gusts: true, spawn: { x: [-900, -1200], y: 4500, vx: 60, vy: -140, a: -0.7 },
        ground: ['#5a2418', '#c4572e'], sky: [[46, 18, 12], [120, 52, 28]], mark: '#9fe3ff', ext: ['#ffd9a8', '#f0a35e'], wrecks: [-300, 160, 420] },
      story: 'Le vent arrache le sable par plaques. Dessous : des carcasses de fusées, alignées, toutes marquées du sigle de l\'Aube. Pas une, mais trois. Trois tentatives ratées. Dans l\'une d\'elles, des plans intacts : un capteur de CO₂, un réacteur Sabatier, un moteur au méthane. Muski range les plans avec beaucoup de soin.',
      unlockTxt: 'Plans trouvés dans les épaves : réacteur Sabatier (méthalox) et moteur Méthane-R.', storyLine: 'Ils ont essayé. Plusieurs fois. Moi aussi, j\'ai l\'impression d\'avoir déjà raté cet atterrissage.'
    },
    brasier: {
      n: 'Brasier', res: 'soufre', nav: 'tempete', voyage: 1500, transfer: 3800, extMax: 3, cycle: 18, stockCap: 500, navEvery: 420, navT: 500, navLoad: 60,
      dvPlan: 8200, sci: 260, zone: 'coulée de soufre', need: 'ocre',
      land: { g: 8.9, rho0: 2, R: 300000, amp: 2.6, pad: 24, warp: 3, chuteAlt: 6000, heat: { t0: 300, sun: 2.2, fr: 0.0004, max: 1000 }, spawn: { x: [-900, -1300], y: 6500, vx: 70, vy: -190, a: -0.6 },
        ground: ['#3d0f2e', '#b13e53'], sky: [[40, 10, 28], [150, 48, 40]], mark: '#ffcd75', ext: ['#ffcd75', '#ff6b35'], lava: true },
      story: 'Au fond d\'une coulée figée, la carcasse d\'une sonde de l\'Aube, fondue jusqu\'à mi-hauteur. Sa boîte noire a tenu. Dedans : les plans d\'un bouclier thermique, et les mesures d\'un échangeur pour pomper la chaleur de la roche. La dernière entrée du journal : « Trop chaud pour se poser. On réessaiera avec le petit robot. » Muski regarde ses mains.',
      unlockTxt: 'Plans trouvés dans la sonde : bouclier thermique (atelier) et échangeur géothermique (veine de roche chaude, −90 m).', storyLine: '« Avec le petit robot. » Le petit robot, c\'est moi. Ils comptaient sur moi. Ils comptent encore, peut-être.'
    },
    givre: {
      n: 'Givre', res: 'glace', nav: 'anneaux', voyage: 1800, transfer: 6200, extMax: 4, cycle: 5, stockCap: 1500, navEvery: 480, navT: 900, navLoad: 300,
      dvPlan: 9400, sci: 300, zone: 'cratère', need: 'ocre',
      land: { g: 0.4, rho0: 0, R: 60000, amp: 1.6, pad: 24, warp: 2, bounce: true, geysers: [-230, -95, 120, 260], spawn: { x: [-350, -550], y: 900, vx: 14, vy: -10, a: -0.3 },
        ground: ['#cfe9f5', '#41a6f6'], sky: [[4, 10, 22], [14, 40, 70]], mark: '#ffb547', ext: ['#0e3a5c', '#41a6f6'] },
      story: 'Sous la glace du cratère, une trappe. Un dépôt de l\'Aube, intact : des réservoirs isolés, les plans d\'un grand vaisseau marqué « ARCHE », et une capsule de survie. Vide. La radio de Muski grésille : le signal qu\'il capte depuis le début monte à 60 %.',
      unlockTxt: 'Plans trouvés dans le dépôt : réservoir isolé (atelier).', storyLine: 'Une capsule de survie vide. Quelqu\'un est parti. Ou quelqu\'un est rentré. Le signal, lui, se rapproche.'
    },
    colosse: {
      n: 'Colosse', res: 'hydrogene', nav: 'fenetre', win: { T: 10, cone: 20, deg: 25 }, voyage: 2400, transfer: 5000, extMax: 3, cycle: 6, stockCap: 2000, navEvery: 600, navT: 1200, navLoad: 300,
      dvPlan: 9000, sci: 400, zone: 'haute atmosphère', need: ['brasier', 'givre'], kit: 'ecope', skim: { dur: 150, min: 90, burn: 6 },
      land: { g: 0, rho0: 0, R: 1e9, amp: 1, pad: 30, warp: 1, spawn: { x: [0, 0], y: 5000, vx: 0, vy: 0, a: 0 },
        ground: ['#5a3a1a', '#b8743a'], sky: [[20, 12, 6], [90, 58, 26]], mark: '#fbe3b0', ext: ['#fbe3b0', '#f2b134'] },
      story: 'Sous les nuages de Colosse, quelque chose brille. Pas un rocher : une coque. L\'ARCHE, inachevée, accrochée à l\'orbite basse, ses feux en veille. Derrière un hublot givré, des caissons alignés, et des silhouettes endormies. Le signal que Muski capte depuis Garock vient d\'ici : 100 %. Une voix enregistrée répète : « Équipage en sommeil. Assemblage interrompu. En attente du pilote. »',
      unlockTxt: 'L\'Arche est retrouvée. Son assemblage sera la prochaine étape ; l\'hydrogène de l\'écope remplira ses réservoirs.', storyLine: 'En attente du pilote. Je crois que c\'est moi. Je crois que ça a toujours été moi.'
    }
  };
  F.OPALINE = F.CONQ.opaline; // ancien nom (J3)
  F.CONQ_IDS = Object.keys(F.CONQ);
  F.de = n => (/^[AEIOUÉÈÊ]/i.test(n) ? 'd’' : 'de ') + n; // « d’Opaline », « de Givre »
  const needs = id => [].concat(F.CONQ[id].need || []);
  F.worldOpen = (S, id) => needs(id).every(n => !!(S.worlds[n] && S.worlds[n].landed));
  F.needTxt = (S, id) => needs(id).filter(n => !(S.worlds[n] && S.worlds[n].landed)).map(n => F.CONQ[n].n).join(' et ') || needs(id).map(n => F.CONQ[n].n).join(' et ');
  F.MACH.sabatier = {
    n: 'Réacteur Sabatier', d: 'La glace d\'Ocre, chargée de CO₂, et du carbone donnent du méthane et de l\'oxygène : 1 carbone + 2 glace → 3 méthalox.',
    cost: [{ tole: 40, titane: 20, fil: 20 }], t: 5, heat: 12, wear: 0.4, in: { carbone: 1, glace: 2 }, out: { methalox: 3 },
    unlock: S => !!(S.worlds && S.worlds.ocre && S.worlds.ocre.landed), lockMsg: 'Plans à trouver sur Ocre.'
  };
  F.machLocked = (S, t) => !!(F.MACH[t].unlock && !F.MACH[t].unlock(S));
  F.QUAI_COST = { tole: 80, lfer: 40, fil: 40 };
  F.MACH.atelier = {
    n: 'Atelier de pièces', d: 'Fabrique des pièces de fusée, rangées dans le hangar.', cost: [{ tole: 25, lfer: 20 }], t: 60, heat: 10, wear: 0.4,
    recipes: Object.fromEntries(Object.entries(F.PARTS).map(([k, p]) => [k, { n: p.n, in: p.cost, out: { [k]: 1 }, t: p.t }]))
  };
  F.MACH.raffinerie = { n: 'Raffinerie de kérolox', d: '1 carbone + 2 eau → 2 ergol.', cost: [{ tole: 30, fil: 15 }], t: 6, heat: 12, wear: 0.4, in: { carbone: 1, eau: 2 }, out: { ergol: 2 } };

  F.G0 = 9.81;
  F.TWR_MIN = 1.15;
  F.TWR_FLY = 1.02; // en dessous, la fusée ne quitte pas le sol
  F.ERGOL_T = 10; // unités d'ergol par tonne (1 unité = 100 kg)
  F.FILL_RATE = 3; // unités d'ergol par seconde pendant le remplissage (test final : 1 → 2, la fusée se refait plus vite après un échec)
  F.MAX_PARTS = 20;
  F.DV_PLAN = [['Orbite de Garock', 3400], ['Opaline', 5200], ['Ocre', 6600], ['Brasier', 8200], ['Colosse', 9000], ['Givre', 9400]];

  /* Missions de Muski (durées en secondes). */
  F.MIS = {
    fouille: { n: 'Fouiller l\'épave', t: 60 },
    creuser: { n: 'Creuser', t: 90 },
    sonder: { n: 'Sonder', t: 120 },
    installer: { n: 'Installer', t: 45 },
    reparer: { n: 'Réparer', t: 30 },
    demonter: { n: 'Démonter', t: 30 },
    degager: { n: 'Dégager l\'Aube', t: 180 },
    quai: { n: 'Construire le quai', t: 150 }
  };
  F.EPAVE = 300; // débris dans l'épave de Muski-1 (surtout de la ferraille)
  F.FOUILLE_MIX = [['ferraille', 18], ['fer', 4], ['cuivre', 4], ['lfer', 2], ['carbone', 2]];
  F.FOUILLE = 30;

  /* Chantier du pas de tir : ordre imposé. */
  F.CHANTIER = [
    // le / fin : article et accord (« termine les Réservoirs », « Tour haute terminée »)
    { id: 'socle', n: 'Socle', le: 'le Socle', fin: 'terminé', cost: { lfer: 25, tole: 12 }, gain: 'Une fusée peut être montée sur le pas de tir.' },
    { id: 'rampe', n: 'Rampe', le: 'la Rampe', fin: 'terminée', cost: { tole: 35, fil: 15 }, gain: 'Le booster pourra revenir se poser.' },
    { id: 'portique', n: 'Portique', le: 'le Portique', fin: 'terminé', cost: { tole: 300, fil: 150, lcuivre: 100 }, gain: 'Fusées Mk II : la fusée légère (alliage léger).' },
    // test complet : « Ligne d'ergol complète » et « 2e lancement et simulateur de test » n'existaient pas dans le jeu ; le vrai gain, ce sont les paliers
    { id: 'reservoirs', n: 'Réservoirs', le: 'les Réservoirs', fin: 'terminés', cost: { tole: 500, carbone: 200, eau: 400 }, gain: 'Fusées Mk III : la fusée guidée (puces).' },
    { id: 'tour', n: 'Tour haute', le: 'la Tour haute', fin: 'terminée', cost: { tole: 1200, fil: 600 }, gain: 'Fusées Mk IV : la grosse fusée (superalliage).' },
    { id: 'bras', n: 'Bras ombilical', le: 'le Bras ombilical', fin: 'terminé', cost: { tole: 800, fil: 800, lcuivre: 300 }, gain: 'Remplissage deux fois plus rapide.' }
  ];
  F.CHANTIER_RATE = 0.5; // objets par seconde et par ressource

  F.WORLDS = [
    { id: 'opaline', n: 'Opaline', x: 230, y: 150, r: 18, c1: '#b9bdcb', c2: '#eef0f6', d: 'Lune de Garock · fenêtre de tir', gain: 'Titane, moteur Éclair-V, et un souvenir' },
    { id: 'ocre', n: 'Ocre', x: 420, y: 96, r: 22, c1: '#c4572e', c2: '#f0a35e', d: 'Planète rouillée · couloir d\'astéroïdes', gain: 'Méthalox, glace, moteur Méthane-R' },
    { id: 'brasier', n: 'Brasier', x: 600, y: 168, r: 16, c1: '#b13e53', c2: '#ff6b35', d: 'Monde brûlant · fenêtre serrée', gain: 'Forage en roche chaude, échangeur géothermique' },
    { id: 'givre', n: 'Givre', x: 712, y: 66, r: 9, c1: '#41a6f6', c2: '#9fe3ff', d: 'Lune glacée de Colosse · anneaux de glace', gain: 'Glace en masse, réservoir isolé, et un dépôt de l’Aube' },
    { id: 'colosse', n: 'Colosse', x: 870, y: 170, r: 42, c1: '#b8743a', c2: '#f2b134', d: 'Géante gazeuse · rase-mottes', gain: 'Hydrogène, l\'Arche' }
  ];

  /* ---------- Recherche (J5) : 4 branches de 6 niveaux, payées en science, une à la fois ---------- */
  F.TECH_BR = [
    { id: 'usine', n: 'Usine', c: '#ffb547', items: [
      { id: 'forets', n: 'Forets durcis', d: 'Foreuses et pompes 25 % plus rapides.', sci: 40, t: 120 },
      { id: 'lubrif', n: 'Lubrification', d: 'Les machines s’usent deux fois moins vite.', sci: 100, t: 360 },
      { id: 'monte', n: 'Monte-charge à câbles', d: 'Le monte-charge remonte 50 % d’objets en plus.', sci: 220, t: 900 },
      { id: 'continu', n: 'Coulée continue', d: 'Fonderies, presses, tréfileries, raffineries et réacteurs Sabatier 20 % plus rapides.', sci: 450, t: 1800 },
      { id: 'agile', n: 'Chenilles de Muski', d: 'Toutes les missions de Muski (creuser, installer, réparer…) sont 30 % plus courtes.', sci: 800, t: 3600 },
      { id: 'veille', n: 'Base autonome', d: 'Pendant ton absence, la base rapporte 20 % au lieu de 10 %.', sci: 1400, t: 7200 }] },
    { id: 'propulsion', n: 'Propulsion', c: '#ff7a59', items: [
      { id: 'tuyeres', n: 'Tuyères allongées', d: 'Isp de tous les moteurs +5 %.', sci: 40, t: 120 },
      { id: 'remplir', n: 'Pompes de remplissage', d: 'Le remplissage de la fusée va deux fois plus vite.', sci: 100, t: 360 },
      { id: 'turbo', n: 'Turbopompes', d: 'Poussée de tous les moteurs +10 %.', sci: 220, t: 900 },
      { id: 'allege', n: 'Réservoirs allégés', d: 'Masse à vide des réservoirs −25 %.', sci: 450, t: 1800 },
      { id: 'injecteurs', n: 'Injecteurs coaxiaux', d: 'Isp de tous les moteurs encore +5 % (+10 % avec les tuyères).', sci: 800, t: 3600 },
      { id: 'densifie', n: 'Ergol densifié', d: 'Chaque réservoir emporte 10 % d’ergol en plus.', sci: 1400, t: 7200 }] },
    { id: 'structure', n: 'Structure', c: '#46e0a0', items: [
      { id: 'montage', n: 'Montage en kit', d: 'Le montage sur le pas de tir est 40 % plus court.', sci: 40, t: 120 },
      { id: 'silos', n: 'Silos renforcés', d: 'Tous les silos contiennent 50 % de plus.', sci: 100, t: 360 },
      { id: 'serie', n: 'Atelier en série', d: 'L’atelier de pièces travaille 40 % plus vite.', sci: 220, t: 900 },
      { id: 'navettes', n: 'Navettes lourdes', d: 'Les navettes des mondes emportent 50 % de plus.', sci: 450, t: 1800 },
      { id: 'rayonnage', n: 'Rayonnages du hangar', d: 'Le hangar range 8 pièces de chaque sorte au lieu de 6.', sci: 800, t: 3600 },
      { id: 'silos2', n: 'Silos géants', d: 'Tous les silos contiennent encore 50 % de plus.', sci: 1400, t: 7200 }] },
    { id: 'navigation', n: 'Navigation', c: '#5cc8f0', items: [
      { id: 'chute', n: 'Parachutes renforcés', d: 'Le parachute tient jusqu’à 340 m/s au lieu de 260.', sci: 40, t: 120 },
      { id: 'guidage', n: 'Guidage d’injection', d: 'Fenêtre de tir : chaque degré d’écart coûte moitié moins. Couloir : chocs à 100 m/s au lieu de 150.', sci: 100, t: 360 },
      { id: 'voyage', n: 'Trajectoires rapides', d: 'Les voyages vers les mondes durent 30 % de moins.', sci: 220, t: 900 },
      { id: 'extmk2', n: 'Extracteurs Mk II', d: 'Tous les extracteurs, posés ou à venir, rendent 30 % de plus.', sci: 450, t: 1800 },
      { id: 'telemetrie', n: 'Télémétrie', d: 'Chaque vol rapporte 25 % de science en plus.', sci: 800, t: 3600 },
      { id: 'fronde2', n: 'Assistance gravitationnelle', d: 'Les voyages durent encore 20 % de moins.', sci: 1400, t: 7200 }] }
  ];
  F.TECH = {};
  F.TECH_BR.forEach(b => b.items.forEach((it, i) => { F.TECH[it.id] = Object.assign(it, { br: b.id, i, prev: i ? b.items[i - 1].id : null }); }));
  F.tk = (S, id) => !!(S && S.tech && S.tech.done[id]);
  // effets sur les pièces (lus par l'analyse et par le vol) : mis à jour par F.applyTech
  F.mods = { isp: 1, th: 1, tank: 1, fuel: 1 };
  F.applyTech = S => { F.mods = { isp: (F.tk(S, 'tuyeres') ? 1.05 : 1) * (F.tk(S, 'injecteurs') ? 1.05 : 1), th: F.tk(S, 'turbo') ? 1.1 : 1, tank: F.tk(S, 'allege') ? 0.75 : 1, fuel: F.tk(S, 'densifie') ? 1.1 : 1 }; };
  F.voyMul = S => (F.tk(S, 'voyage') ? 0.7 : 1) * (F.tk(S, 'fronde2') ? 0.8 : 1);
  F.partCap = S => (F.tk(S, 'rayonnage') ? 8 : F.PART_CAP);
  F.partEff = k => { const p = F.PARTS[k], M = F.mods; return (M.isp === 1 && M.th === 1 && M.tank === 1 && M.fuel === 1) ? p : Object.assign({}, p, p.th ? { th: p.th * M.th, isp: p.isp * M.isp } : {}, p.f ? { m: p.m * M.tank, f: p.f * M.fuel } : {}); };
  F.techSpeed = (S, type) => (['foreuse', 'pompe'].includes(type) && F.tk(S, 'forets') ? 1.25 : 1) * (['fonderie', 'presse', 'trefilerie', 'raffinerie', 'sabatier'].includes(type) && F.tk(S, 'continu') ? 1.2 : 1) * (type === 'atelier' && F.tk(S, 'serie') ? 1.4 : 1);

  /* ---------- Défis de vol (J5) : trois à la fois, répétables, science et matériaux ---------- */
  // R : résumé d'un vol (voir flight.js, end()) ; need : le défi n'apparaît que si need(S)
  F.DEFIS = [
    { id: 'orb1500', n: 'Orbite économe', d: 'Atteins l’orbite de Garock avec au moins 1 500 m/s de Δv en réserve.', ok: R => R.orbit && R.dvOrbit >= 1500, sci: 30, gain: { tole: 40 } },
    { id: 'leger', n: 'Petite fusée', d: 'Atteins l’orbite avec une fusée de 9 pièces ou moins.', ok: R => R.orbit && R.nParts <= 9, sci: 40, gain: { fil: 40 } },
    { id: 'booster', n: 'Retour du booster', d: 'Pose le booster sur le pas de tir (Bon ou Parfait).', ok: R => ['Parfait', 'Bon'].includes(R.booster), sci: 30, gain: { tole: 30, fil: 20 }, need: S => S.chantier.i >= 2 },
    { id: 'boosterP', n: 'Booster de précision', d: 'Pose le booster avec la note Parfait.', ok: R => R.booster === 'Parfait', sci: 60, gain: { lcuivre: 40 }, need: S => (S.stats.boosters || 0) > 0 },
    { id: 'retourP', n: 'Retour en douceur', d: 'Ramène Muski sur Garock avec la note Parfait.', ok: R => R.land === 'Parfait', sci: 40, gain: { tole: 50 }, need: S => (S.stats.orbits || 0) > 0 },
    { id: 'mainferme', n: 'Main ferme', d: 'Atteins l’orbite sans jamais allumer le stabilisateur (T pour l’éteindre au décollage).', ok: R => R.orbit && !R.stab, sci: 60, gain: { fil: 50 }, need: S => (S.stats.orbits || 0) > 0 },
    { id: 'orb2500', n: 'Grande réserve', d: 'Atteins l’orbite avec au moins 2 500 m/s de Δv en réserve.', ok: R => R.orbit && R.dvOrbit >= 2500, sci: 50, gain: { lcuivre: 50 }, need: S => (S.stats.orbits || 0) > 1 },
    { id: 'allerRetour', n: 'Aller-retour', d: 'Atteins l’orbite puis ramène Muski avec la note Bon ou Parfait.', ok: R => R.orbit && ['Parfait', 'Bon'].includes(R.land), sci: 35, gain: { lfer: 40 } },
    { id: 'cathedrale', n: 'Cathédrale', d: 'Atteins l’orbite avec une fusée de 16 pièces ou plus.', ok: R => R.orbit && R.nParts >= 16, sci: 45, gain: { tole: 60 }, need: S => (S.stats.orbits || 0) > 0 },
    { id: 'minimal', n: 'Le strict minimum', d: 'Atteins l’orbite avec 7 pièces ou moins.', ok: R => R.orbit && R.nParts <= 7, sci: 70, gain: { fil: 60, lcuivre: 30 }, need: S => (S.stats.orbits || 0) > 2 },
    { id: 'doubleP', n: 'Double parfait', d: 'Booster posé Parfait et retour de Muski Parfait, dans le même vol.', ok: R => R.booster === 'Parfait' && R.land === 'Parfait', sci: 100, gain: { titane: 30, fil: 40 }, need: S => (S.stats.boosters || 0) > 1 },
    { id: 'orb3500', n: 'Réservoir de secours', d: 'Atteins l’orbite avec au moins 3 500 m/s de Δv en réserve.', ok: R => R.orbit && R.dvOrbit >= 3500, sci: 70, gain: { tole: 80, fil: 40 }, need: S => (S.stats.orbits || 0) > 3 },
    { id: 'objectifs', n: 'Vol de qualité', d: 'Termine un vol avec une qualité d’au moins 4 étoiles sur 5.', ok: R => (R.quality || 0) >= 0.7, sci: 60, gain: { lcuivre: 40, tole: 30 }, need: S => (S.stats.orbits || 0) > 0 },
    { id: 'pilote', n: 'Pilote de précision', d: 'Pose Muski à moins de 20 m du centre du pas de tir.', ok: R => !!R.land && !R.land.startsWith('Crash') && R.padDist != null && R.padDist < 20, sci: 50, gain: { tole: 40 }, need: S => (S.stats.landGood || 0) > 0 },
    { id: 'fenetre', n: 'Tir au cordeau', d: 'Injection Parfait vers Opaline (fenêtre de tir).', ok: R => R.dest === 'opaline' && R.inj === 'Parfait', sci: 50, gain: { titane: 30 }, need: S => S.worlds.opaline.landed > 0 },
    { id: 'couloir', n: 'Sans une égratignure', d: 'Traverse le couloir d’Ocre sans un seul choc.', ok: R => R.dest === 'ocre' && R.inj === 'Parfait', sci: 80, gain: { glace: 60 }, need: S => S.worlds.ocre.landed > 0 },
    { id: 'fronde', n: 'Fil des anneaux', d: 'Traversée Parfait des anneaux de Colosse (vers Givre).', ok: R => R.dest === 'givre' && R.inj === 'Parfait', sci: 100, gain: { methalox: 60 }, need: S => S.worlds.givre.landed > 0 },
    { id: 'poseP', n: 'Pose de maître', d: 'Pose-toi avec la note Parfait sur un monde (Colosse, qui n’a pas de sol, ne compte pas).', ok: R => !!R.world && R.world !== 'colosse' && R.worldG === 'Parfait', sci: 80, gain: { titane: 40 }, need: S => S.worlds.opaline.landed > 0 },
    { id: 'ocreDouce', n: 'Vent de face', d: 'Pose-toi sur Ocre avec la note Bon ou Parfait.', ok: R => R.world === 'ocre' && ['Parfait', 'Bon'].includes(R.worldG), sci: 70, gain: { glace: 80 }, need: S => S.worlds.ocre.landed > 0 },
    { id: 'givreSec', n: 'Sans rebond', d: 'Pose-toi sur Givre sans un seul rebond.', ok: R => R.world === 'givre' && R.bounces === 0 && !R.worldG.startsWith('Crash'), sci: 90, gain: { methalox: 80 }, need: S => S.worlds.givre.landed > 0 },
    { id: 'brasierFroid', n: 'Coque froide', d: 'Pose-toi sur Brasier sans que la coque dépasse 700 °C.', ok: R => R.world === 'brasier' && !R.worldG.startsWith('Crash') && R.heatMax < 700, sci: 110, gain: { titane: 60 }, need: S => S.worlds.brasier.landed > 0 },
    { id: 'brasierTir', n: 'Chas de l’aiguille', d: 'Injection Parfait vers Brasier (fenêtre serrée).', ok: R => R.dest === 'brasier' && R.inj === 'Parfait', sci: 90, gain: { soufre: 40 }, need: S => S.worlds.brasier.landed > 0 },
    { id: 'ecume', n: 'Écumeur', d: 'Rase-mottes Parfait dans l’atmosphère de Colosse.', ok: R => R.world === 'colosse' && R.worldG === 'Parfait', sci: 140, gain: { hydrogene: 100 }, need: S => S.worlds.colosse.landed > 0 }
  ];
  F.DEFI = Object.fromEntries(F.DEFIS.map(d => [d.id, d]));
  F.DEFI_N = 3;            // défis affichés en même temps
  F.DEFI_SWAP_DAY = 3;     // changements de défi permis par jour (jour réel)

  const nb = (S, t) => S.grid.filter(c => c.m && c.m.type === t).length;
  F.GUIDE = [
    { t: 'Clique l\'épave de Muski-1 (à la surface) et envoie Muski la fouiller.', ok: S => S.stats.fouilles > 0, say: 'Je m\'appelle Muski. Notre fusée est en miettes, mais il reste de la ferraille dedans. Clique l\'épave.' },
    { t: 'Descends aux galeries et fais creuser une case à côté du puits.', ok: S => S.grid.some(c => c.dug && c.c > 0), say: 'Bien. Maintenant on creuse. Descends sous la surface : le puits du monte-charge est déjà là.' },
    { t: 'Clique la nouvelle galerie et fais sonder les alentours.', ok: S => (S.stats.sondes || 0) > 0, say: 'Une galerie ! Si on sondait les alentours ? J\'ai l\'oreille pour les cailloux.' },
    { t: 'Creuse jusqu\'à une case de fer repérée.', ok: S => S.grid.some(c => c.dug && c.v === 'fer'), say: 'Du fer, tout près. On creuse jusqu\'à lui.' },
    { t: 'Installe une foreuse sur le fer.', ok: S => nb(S, 'foreuse') > 0, say: 'Une foreuse sur cette veine, et le fer remontera tout seul par le monte-charge.' },
    { t: 'Clique une galerie marquée « + LIBRE » (sans veine) et installe une fonderie. Bouton « Chaînes » pour tout voir.', ok: S => nb(S, 'fonderie') > 0, say: 'Du minerai, c\'est bien. Des lingots, c\'est mieux. Une fonderie dans une galerie vide ? Il faudra sûrement refouiller l\'épave pour la ferraille.' },
    { t: 'Produis 10 lingots de fer.', ok: S => (S.stats.made.lfer || 0) >= 10, say: 'Laisse tourner. Dix lingots et on passe aux choses sérieuses.' },
    { t: 'Creuse une autre galerie libre et installe une presse : elle change les lingots de fer en tôles.', ok: S => nb(S, 'presse') > 0, say: 'Une presse change les lingots en tôles. Les tôles, c\'est la base de tout. Même de moi.' },
    { t: 'Monte au pas de tir et dépose des matériaux pour le Socle.', ok: S => S.chantier.on || S.chantier.i > 0, say: 'Le vieux pas de tir de l\'Aube est là-haut. Clique le Socle et dépose ce qu’il faut.' },
    { t: 'Remplis les jauges du Socle et valide la construction.', ok: S => S.chantier.i >= 1, say: 'Quand toutes les jauges sont pleines, appuie sur Valider la construction.' },
    { t: 'Passe une machine au niveau 2 : clique-la, puis « Améliorer ».', ok: S => S.grid.some(c => c.m && (c.m.lv || 1) >= 2), say: 'Une machine améliorée tourne une fois et demie plus vite, sans prendre plus de place. Pratique quand la galerie est pleine.' },
    { t: 'Trouve du cuivre plus bas et installe une tréfilerie.', ok: S => nb(S, 'trefilerie') > 0, say: 'Pour la suite il faut du fil. Le cuivre est plus bas, vers −30 ou −40 m : clique le monte-charge pour ouvrir les étages. Attention, ça chauffe en bas.' },
    { t: 'Termine la Rampe du pas de tir.', ok: S => S.chantier.i >= 2, say: 'La Rampe permettra au booster de revenir. Courage.' },
    { t: 'Clique l\'épave de l\'Aube (surface) et envoie Muski la dégager.', ok: S => !!S.hangar, say: 'La vieille coque à côté du monte-charge… Je suis sûr qu\'on peut en faire un hangar.' },
    { t: 'Installe un atelier de pièces dans une galerie libre.', ok: S => nb(S, 'atelier') > 0, say: 'Le hangar est vide. Un atelier, dans les galeries, fabriquera les pièces de fusée.' },
    { t: 'Fabrique une nacelle : choisis la pièce dans la fiche de l\'atelier.', ok: S => (S.stats.made.nacelle || 0) > 0, say: 'D\'abord ma nacelle. C\'est là que je m\'assieds. Enfin, que je me cale.' },
    { t: 'Fabrique un moteur et un réservoir.', ok: S => ((S.stats.made.etincelle || 0) + (S.stats.made.tonnerre || 0)) > 0 && ['resS', 'resM', 'resL'].some(k => S.stats.made[k]), say: 'Un moteur et un réservoir. Un deuxième atelier irait deux fois plus vite, je dis ça…' },
    { t: 'Installe une foreuse sur le carbone (−55 m) et une pompe sur l\'eau (−70 m).', ok: S => S.grid.some(c => c.m && c.m.type === 'foreuse' && c.v === 'carbone') && nb(S, 'pompe') > 0, say: 'Le kérolox se fait avec du carbone et de l\'eau. Les deux sont tout en bas. Prévois de quoi refroidir.' },
    { t: 'Installe une raffinerie de kérolox dans une galerie libre.', ok: S => nb(S, 'raffinerie') > 0, say: 'Une raffinerie, et l\'ergol coulera dans son silo.' },
    { t: 'Ouvre la table d\'assemblage du hangar et monte une fusée : Δv ≥ 3 400 m/s, poussée/poids ≥ 1,15.', ok: S => !!S.rocket && S.rocket.dv >= 3400, say: 'À la table ! Il faut 3 400 m/s pour l\'orbite. Première fois ? Appuie sur « Être accompagné de Muski » : je te montre chaque pièce.' },
    { t: 'Attends le montage et le remplissage sur le pas de tir.', ok: S => !!S.rocket && S.rocket.ph === 'pret', say: 'Le montage prend du temps, puis on remplit les réservoirs depuis le silo d\'ergol.' },
    { t: 'Clique la fusée sur le pas de tir et lance-la.', ok: S => (S.stats.flights || 0) > 0, say: 'Elle est prête. Moi aussi. Enfin, je crois. Clique la fusée et lance-nous.' },
    { t: 'Atteins l\'orbite de Garock : 20 km d\'altitude et 1 981 m/s à l\'horizontale.', ok: S => (S.stats.orbits || 0) > 0, say: 'L\'orbite, c\'est surtout aller vite de côté. Monte droit, puis couche-toi vers la droite.' },
    { t: 'Pose un booster sur le pas de tir : fusée à 2 étages, pieds sur l\'étage du bas, et garde-lui un peu d\'ergol.', ok: S => (S.stats.boosters || 0) > 0, say: 'Un booster qui revient, c\'est des pièces qu\'on ne refabrique pas. Pieds en bas, et largue-le avant qu\'il soit vide.' },
    { t: 'Ramène Muski au sol avec la note Bon ou Parfait (parachute et pieds sur la nacelle).', ok: S => (S.stats.landGood || 0) > 0, say: 'Pour rentrer en douceur : parachute sous 260 m/s, pieds sortis, et un petit coup de moteur juste avant le sol.' },
    { t: 'Clique ta science (en haut) et lance une recherche.', ok: S => !!(S.tech && (S.tech.cur || Object.keys(S.tech.done).length)), say: 'La science, c’est ce qu’on rapporte de là-haut. On la dépense dans la recherche : quatre branches, une recherche à la fois.' },
    { t: 'Réussis un défi de vol (liste dans la fiche Recherche).', ok: S => (S.stats.defis || 0) > 0, say: 'Les défis de vol rapportent de la science et des matériaux. Il y en a toujours trois. Choisis celui qui te tente.' }
,
    { t: 'Construis le quai d\'arrivée : clique le ciel au-dessus des silos et envoie Muski.', ok: S => !!S.quai, say: 'Si on conquiert Opaline, ses navettes devront se poser quelque part. Un quai au-dessus des silos, ça serait chic.' },
    { t: 'Assemble une fusée pour Opaline : Δv ≥ 5 200 m/s, avec un kit extracteur et des pieds sous la nacelle.', ok: S => (S.rocket && S.rocket.dv >= 5200 && S.rocket.stack.includes('kit')) || !!S.mission || !!(S.worlds && S.worlds.opaline.landed), say: 'Pour Opaline il faut beaucoup plus de Δv, plus le kit extracteur (3 t !). Deux Tonnerre en bas, et un étage du haut bien rempli.' },
    { t: 'Lance vers Opaline et réussis la fenêtre de tir.', ok: S => !!S.mission || !!(S.worlds && S.worlds.opaline.landed), say: 'Arrivés en orbite, on attend qu\'Opaline passe au bon endroit, et on allume. Pas avant, pas après.' },
    { t: 'Pose-toi sur le gisement d\'Opaline. Une seule tentative.', ok: S => !!(S.worlds && S.worlds.opaline.ext.length), say: 'Une seule chance. Pas de pression. Et pas d\'air non plus : pas de parachute, tout au moteur.' },
    { t: 'Reçois le premier titane au quai d\'arrivée.', ok: S => (S.stats.made.titane || 0) > 0, say: 'L\'extracteur creuse, les navettes font l\'aller-retour. Le titane arrive au quai, puis dans son silo.' }
    ,
    { t: 'Assemble une fusée pour Ocre : Δv ≥ 6 600 m/s, avec un kit extracteur (un parachute aide).', ok: S => (S.rocket && S.rocket.dv >= 6600 && S.rocket.stack.includes('kit')) || !!(S.mission && S.mission.dest === 'ocre') || !!S.worlds.ocre.landed, say: 'Ocre est plus loin, et elle a un peu d\'air : un parachute peut servir. Trois étages : des Tonnerre en bas, un Tonnerre au milieu pour finir l\'orbite, l\'Éclair-V en haut pour le voyage.' },
    { t: 'Traverse le couloir d\'astéroïdes vers Ocre.', ok: S => !!(S.mission && S.mission.dest === 'ocre') || !!S.worlds.ocre.landed, say: 'Le couloir : ↑ et ↓ pour esquiver. Ramasse les boucliers : chacun encaisse un choc. Plus de cinq chocs, et on rentre à pied.' },
    { t: 'Pose-toi sur Ocre, malgré les rafales.', ok: S => S.worlds.ocre.ext.length > 0, say: 'Sur Ocre, le vent souffle par rafales et la zone est étroite. Parachute d\'abord, moteur ensuite.' },
    { t: 'Installe un réacteur Sabatier et produis du méthalox.', ok: S => (S.stats.made.methalox || 0) > 0, say: 'Glace d\'Ocre + carbone = méthalox. Le réacteur Sabatier va dans une galerie libre. Les navettes d\'Ocre apportent la glace.' },
    { t: 'Assemble une fusée pour Givre : Δv ≥ 9 400 m/s.', ok: S => (S.rocket && S.rocket.dv >= 9400) || !!(S.mission && S.mission.dest === 'givre') || !!S.worlds.givre.landed, say: 'Givre, c\'est très loin. Quatre Méthane-R en bas, un au milieu, l\'Éclair-V en haut. Et beaucoup, beaucoup de réservoirs.' },
    { t: 'Traverse les anneaux de Colosse pour rejoindre Givre.', ok: S => !!(S.mission && S.mission.dest === 'givre') || !!S.worlds.givre.landed, say: 'Les anneaux : on reste dans le couloir vert et on évite les rochers. Ramasse les missiles (Espace) pour dégager la route.' },
    { t: 'Pose-toi dans le cratère de Givre sans rebondir dans l\'espace.', ok: S => S.worlds.givre.ext.length > 0, say: 'Presque pas de gravité sur Givre : on rebondit. Et les geysers soufflent. Doucement. Très doucement.' }
  ];
  // J7 : Brasier et Colosse
  F.GUIDE.push(
    { t: 'Assemble une fusée pour Brasier : Δv ≥ 8 200 m/s, kit extracteur, parachute et pieds, et en haut un moteur qui porte la capsule là-bas (l’Éclair est trop faible : Étincelle ou Rafale).', ok: S => (S.rocket && S.rocket.dv >= 8200 && S.rocket.stack.includes('kit')) || !!(S.mission && S.mission.dest === 'brasier') || !!S.worlds.brasier.landed, say: 'Brasier, c’est la forge du système. Air épais, gravité presque comme ici, et une chaleur à faire fondre la nacelle. Parachute, pieds, et un moteur qui me porte.' },
    { t: 'Traverse la tempête solaire vers Brasier.', ok: S => !!(S.mission && S.mission.dest === 'brasier') || !!S.worlds.brasier.landed, say: 'Le Soleil crache des salves : tourne le grand bouclier vers elles. Il rétrécit à chaque particule ; Espace le baisse pour qu’il se recharge.' },
    { t: 'Pose-toi sur Brasier avant que la coque n’atteigne 1 000 °C.', ok: S => S.worlds.brasier.ext.length > 0, say: 'Plus on traîne là-haut, plus la coque chauffe. Mais trop vite dans l’air épais, ça chauffe aussi. Il faut trouver le rythme.' },
    { t: 'Installe un échangeur géothermique sur la roche chaude (−90 m).', ok: S => nb(S, 'echangeur') > 0, say: 'À −90 m, la roche chaude. Un échangeur y pompe la chaleur : il fait moins chaud en bas, et toutes les machines vont plus vite.' },
    { t: 'Fabrique une écope à hydrogène et assemble une fusée pour Colosse : Δv ≥ 9 000 m/s.', ok: S => (S.rocket && S.rocket.dv >= 9000 && S.rocket.stack.includes('ecope')) || !!(S.mission && S.mission.dest === 'colosse') || !!S.worlds.colosse.landed, say: 'Colosse n’a pas de sol. On ne s’y pose pas : on l’écume. Il faut une écope à la place du kit. Un bouclier thermique ne serait pas de trop.' },
    { t: 'Fais un rase-mottes dans la haute atmosphère de Colosse.', ok: S => S.worlds.colosse.landed > 0, say: 'Rase-mottes : frôler le relief pour remplir les cuves des écopes, sans le toucher ni cuire. Cuves pleines : Espace largue le module.' },
    { t: 'Reçois le premier hydrogène au quai.', ok: S => (S.stats.made.hydrogene || 0) > 0, say: 'L’écope remplit ses cuves, les navettes ramènent l’hydrogène. On en aura besoin pour l’Arche. Beaucoup.' }
  );
  F.GUIDE_END = 'Les cinq mondes sont conquis et l’Arche attend son pilote. Son assemblage sera le prochain jalon ; d’ici là, recherche, défis et hydrogène.';
  /* ---------- L'Arche (J8) : 60 modules livrés en orbite de Colosse, puis le départ et la fin à choix ---------- */
  F.ARCHE = {
    // « monde » visé par les lancements de modules : amarrage enregistré, puis voyage ; pas d'atterrissage
    dest: { n: 'l’Arche', wn: 'Colosse', wid: 'colosse', res: 'hydrogene', nav: 'amarrage', voyage: 3600, transfer: 5000, dvPlan: 8800, zone: 'orbite de Colosse' },
    sec: [
      { id: 'coque', n: 'Coque', w: 'Garock', part: 'modCoque', need: 10, c: '#b8c4cf' },
      { id: 'reacteur', n: 'Réacteur', w: 'Opaline', part: 'modReacteur', need: 10, c: '#c3b8ff' },
      { id: 'serre', n: 'Serres', w: 'Ocre', part: 'modSerre', need: 10, c: '#46e0a0' },
      { id: 'bouclier', n: 'Bouclier solaire', w: 'Brasier', part: 'modBouclier', need: 10, c: '#e8d44d' },
      { id: 'cryo', n: 'Caissons de sommeil', w: 'Givre', part: 'modCryo', need: 10, c: '#9fe3ff' },
      { id: 'cuves', n: 'Cuves', w: 'Colosse', part: 'modCuve', need: 10, c: '#f2b134' }
    ],
    fuel: 3000,  // hydrogène à transférer dans les cuves avant le départ
    auto: 3      // livraisons pilotées avant de débloquer le vol automatique
  };
  F.ARCHE.bySec = Object.fromEntries(F.ARCHE.sec.map(s => [s.part, s]));
  F.archeOpen = S => !!(S.worlds && S.worlds.colosse && S.worlds.colosse.landed) && !S.fin;
  F.archeGot = S => F.ARCHE.sec.reduce((a, s) => a + Math.min(s.need, (S.arche.got[s.id] || 0)), 0);
  F.archeNeed = () => F.ARCHE.sec.reduce((a, s) => a + s.need, 0);
  F.archeBuilt = S => F.ARCHE.sec.every(s => (S.arche.got[s.id] || 0) >= s.need);
  F.modOf = stack => stack.filter(k => F.PARTS[k] && F.PARTS[k].k === 'module');
  // vol automatique : chance de réussite selon la marge de Δv
  F.autoChance = R => Math.max(0.55, Math.min(0.95, 0.55 + (R.dv - F.ARCHE.dest.dvPlan) / 2500));
  /* Générations : bonus permanents (machines plus rapides, voyages plus courts) et héritage du choix de Muski. */
  F.genN = S => Math.min(5, ((S && S.gen) || 1) - 1);
  F.genSpeed = S => 1 + 0.1 * F.genN(S);
  F.genVoyage = S => 1 - 0.08 * F.genN(S);
  F.genSci = S => 1 + 0.15 * ((S && S.legacy && S.legacy.part) || 0);

  F.DEFIS.push({ id: 'archeTir', n: 'Livraison au cordeau', d: 'Injection Parfait vers l’Arche.', ok: R => R.dest === 'arche' && R.inj === 'Parfait', sci: 80, gain: { hydrogene: 80 }, need: S => F.archeOpen(S) });
  F.DEFI.archeTir = F.DEFIS[F.DEFIS.length - 1];

  F.GUIDE.push(
    { t: 'Fabrique un module de l’Arche à l’atelier (six sortes, une par monde).', ok: S => F.ARCHE.sec.some(s => (S.stats.made[s.part] || 0) > 0), say: 'L’Arche est grande et creuse. Il lui manque soixante modules : coque, réacteur, serres, bouclier, caissons, cuves. Un par monde, et dix de chaque.' },
    { t: 'Assemble une fusée avec un module et lance-la vers l’Arche (Δv ≥ 8 800 m/s).', ok: S => S.arche.conv.length > 0 || F.archeGot(S) > 0, say: 'Un module par fusée, pas plus : l’arrimage est délicat. Fenêtre de tir vers Colosse, puis le module voyage tout seul.' },
    { t: `Livre ${F.ARCHE.auto} modules en pilotant toi-même : le vol automatique se débloque.`, ok: S => (S.arche.piloted || 0) >= F.ARCHE.auto, say: 'Encore deux ou trois vols à la main. Après, je connaîtrai la route : je pourrai les faire seul. Presque toujours.' },
    { t: 'Termine les six sections de l’Arche : 60 modules.', ok: S => F.archeBuilt(S), say: 'Pièce par pièce. Pendant que les modules voyagent, la fusée suivante se prépare. On n’est pas pressés. Enfin, eux dorment.' },
    { t: `Remplis les cuves de l’Arche : 3 000 hydrogène.`, ok: S => (S.arche.fuel || 0) >= F.ARCHE.fuel, say: 'Les cuves sont prêtes. Il faut de l’hydrogène, beaucoup : celui des écopes de Colosse. Clique l’Arche pour le transférer.' },
    { t: 'Réveille l’équipage.', ok: S => !!S.fin, say: 'Tout est prêt. Il ne reste qu’à les réveiller. Et à décider de quelque chose. Je préfère ne pas y penser tout de suite.' }
  );
  F.GUIDE_END = 'Tous les mondes sont conquis. Après le départ de l’Arche, une nouvelle génération t’attend (menu Partie).';

  F.FIN = {
    wake: 'Les soixante modules sont arrimés, les cuves sont pleines. Muski pose la main sur le pupitre. Un à un, les caissons s’ouvrent : des visages engourdis, des voix pâteuses qui demandent combien de temps. Cent quarante ans. La capitaine de l’Aube regarde le petit robot longtemps. « Tu es revenu. » Muski ne répond pas tout de suite. Il se souvient, maintenant : le crash, la mémoire effacée, la promesse de revenir les chercher. L’Arche peut rejoindre la Flottille. Mais il faudra quelqu’un, sur Garock, pour rallumer le signal et accueillir les suivants.',
    reste: { n: 'Muski reste sur Garock', d: 'Il devient le signal des prochains éclaireurs. Génération suivante : la base est déjà équipée (hangar dégagé, socle et rampe du pas de tir, stocks de départ).',
      epi: 'L’Arche s’éloigne au-dessus de Colosse. Sur Garock, Muski rallume la vieille balise et la règle sur la fréquence de la Flottille. « Je garde la maison. Je fais la poussière. Enfin, le sable. » Le signal part. Un jour, quelqu’un l’entendra, et Muski sera là pour dire bonjour.' },
    part: { n: 'Muski part avec toi', d: 'Il garde ses souvenirs. Génération suivante : +15 % de science à chaque vol, et toutes les veines déjà connues.',
      epi: 'Muski s’installe au poste de copilote. Derrière eux, Garock rapetisse, ses usines encore allumées. « Tu sais ce qui est bien, maintenant ? Je me souviens de tout. Même de mes erreurs. Surtout de mes erreurs. » Devant, quelque part, la Flottille. Et plus tard, la Flottille renverra une équipe sur Garock, avec un robot qui connaît déjà le chemin.' },
    gen: 'Chaque génération garde des bonus permanents : machines +10 % plus rapides et voyages 8 % plus courts par génération (jusqu’à la 6e), plus l’héritage du choix de Muski.'
  };
  F.introGen = S => `> JOURNAL DE BORD · GÉNÉRATION ${S.gen}\n> Signal de Garock : ${S.legacy && S.legacy.last === 'reste' ? 'MUSKI, TOUJOURS LÀ' : 'CONNU'}\n> Trajectoire : Garock, surface\n> Atterrissage… un peu brusque`;

  F.IDLE = ['Je suis libre. Envoie-moi quelque part.', 'Je pourrais creuser. Je dis ça, je dis rien.', 'Tu savais que la roche chante quand on la sonde ? Moi non plus.', 'J\'attends tes ordres. Patiemment. Très patiemment.'];
  F.INTRO = '> JOURNAL DE BORD · MUSKI-1\n> Moteur principal : HORS SERVICE\n> Trajectoire : Garock, surface\n> Impact dans 3… 2… 1…';
})(window.F);

/* Dynamisation (retours de test 1) : machines 2× moins chères et 2× moins productives,
   chauffe et usure divisées d'autant (même chaleur par objet produit), creusage plus rapide.
   Niveaux de machine 1 à 3 : ×1, ×1,5, ×2 de vitesse (le niveau 3 retrouve l'ancienne cadence). */
(function (F) {
  const half = o => Object.fromEntries(Object.entries(o).map(([k, n]) => [k, Math.max(1, Math.ceil(n / 2))]));
  for (const [id, d] of Object.entries(F.MACH)) {
    d.cost = d.cost.map(half);
    if (id === 'atelier' || id === 'echangeur') continue; // l'atelier garde sa cadence de pièces ; l'échangeur son effet
    if (d.t) d.t *= 2;
    if (d.recipes) Object.values(d.recipes).forEach(r => { if (r.t) r.t *= 2; });
    d.heat = d.heat / 2;
    if (d.wear) d.wear /= 2;
    if (d.d) d.d = d.d.replace('de 18 °C', 'de 9 °C').replace('de 35 °C', 'de 17,5 °C');
  }
  F.MIS.creuser.t = 40; F.MIS.sonder.t = 80;
  // retours de test 3 (équilibrage) : Muski plus vif, pour une décision toutes les 20 à 40 s au début
  F.MIS.creuser.t = 25; F.MIS.sonder.t = 45; F.MIS.fouille.t = 30; F.MIS.installer.t = 25; F.MIS.degager.t = 120;
  F.MACH.raffinerie.t = 5; // l'ergol de la première fusée ne doit pas faire attendre
  F.MIS.ameliorer = { n: 'Améliorer', t: 40 };
  F.LV = [1, 1.5, 2];
  F.LV_MAX = 3;
  F.lvMul = m => F.LV[Math.min(F.LV_MAX, m.lv || 1) - 1];
  // coût d'amélioration : niveau 2 = 1× le coût de la machine, niveau 3 = 2×
  F.lvCost = m => { const d = F.MACH[m.type], lv = m.lv || 1; if (lv >= F.LV_MAX || d.always) return null; const b = d.cost[d.cost.length - 1]; return Object.fromEntries(Object.entries(b).map(([k, n]) => [k, n * lv])); };
})(window.F);
// bestiole de Garock : ce que dit Muski quand on la clique (elle file sous un caillou)
window.F.BETE_SAY = [
  "Un scarabouille ! Il a couiné et filé sous un caillou. Ils sont timides.",
  "Tu lui as fait peur. Les scarabouilles de Garock ne mordent pas, ils boudent.",
  "Celui-là avait un petit bout de cuivre sur le dos. Il collectionne, comme nous.",
  "Couic ! Il est reparti. Je crois qu’il habite sous l’épave depuis le crash.",
  "Note pour le journal : la faune de Garock compte au moins un scarabouille vexé."
];
/* Phrases de Muski au repos, selon son humeur du moment. */
window.F.IDLE_SAY = {
  danse: ['Personne ne regarde ? Parfait. Un petit pas de danse.', 'Le monte-charge fait un rythme pas mal, tu trouves pas ?', 'Gauche, droite, bip. Gauche, droite, bip.'],
  dort: ['Mode veille. Réveille-moi s’il y a du travail.', 'Je ne dors pas. Je recharge les idées.', 'Zzz… creuser… sonder… zzz…'],
  ciel: ['Quelque part là-haut, il y a un signal. Je le sens dans mon antenne.', 'Le ciel de Garock est joli, ce soir. Comme hier soir.', 'Un jour, on ira plus loin que ces étoiles. Promis.'],
  balai: ['Je range un peu. Une base propre, c’est une base qui tourne.', 'Encore de la poussière de roche. Elle vient d’où, à la fin ?'],
  jongle: ['Trois boulons, zéro chute. Bon, une chute.', 'J’ai appris à jongler en attendant. C’est utile ? Non. C’est joli ? Oui.']
};
/* Tablette de l'Aube (−20 m) et autel de Muski-1. */
(function (F) {
  F.TAB = { r: 1, c: 7 };
  F.AUTEL_COST = { tole: 15, lfer: 10 };
  F.AUTEL_BONUS = 0.05;
  F.MIS.autel = { n: 'Construire l’autel', t: 90 };
  // test V1 : une bénédiction à la construction, plus une par planète conquise. S.autel.l = les types de machines bénis (un seul +5 % par type).
  F.autelMondes = S => F.CONQ_IDS.filter(id => S.worlds && S.worlds[id] && S.worlds[id].landed > 0).length;
  F.autelMax = S => 1 + F.autelMondes(S);
  F.autelL = S => (S.autel && Array.isArray(S.autel.l) ? S.autel.l : []);
  F.autelBonus = (S, type) => (F.autelL(S).includes(type) ? 1 + F.AUTEL_BONUS : 1);
  // pose ou retire une bénédiction ; si toutes sont prises, la plus ancienne change de machine (renvoie { pris, retire })
  F.autelPose = (S, type) => {
    if (!S.autel || !F.MACH[type] || F.MACH[type].always) return null;
    const l = S.autel.l = F.autelL(S).slice(), i = l.indexOf(type);
    if (i >= 0) { l.splice(i, 1); return { pris: false }; }
    const retire = l.length >= F.autelMax(S) ? l.shift() : null;
    l.push(type); return { pris: true, retire };
  };
  F.TABLET_TXT = ['CEUX QUI TOMBENT', 'ET SE RELÈVENT', 'GARDENT LA MÉMOIRE', 'DE LEUR PREMIÈRE FUSÉE'];
  /* Sondes spatiales : passent dans le ciel ; un clic rapporte un peu de ce que la base a déjà, ou accélère Muski. */
  F.PROBES = [
    { id: 'sat', n: 'Satellite de relais' },
    { id: 'ballon', n: 'Ballon-sonde' },
    { id: 'capsule', n: 'Capsule perdue' },
    { id: 'drone', n: 'Drone de cartographie' }
  ];
  F.PROBE_EVERY = [300, 900]; // secondes réelles entre deux passages (5 à 15 min)
  F.PROBE_DUR = 26;           // secondes à l'écran
})(window.F);
/* Muski dit : beaucoup plus de phrases, selon ce qui se passe dans la base. */
(function (F) {
  F.IDLE = F.IDLE.concat([
    'Si tu cherches de la ferraille, creuse : la roche est pleine de débris de l’Aube.',
    'Une machine au niveau 3 tourne deux fois plus vite. Elle chauffe aussi deux fois plus. Rien n’est gratuit.',
    'Trop chaud en bas ? Un radiateur, ça ne consomme rien. Juste de la place.',
    'Tu as remarqué ? Les sondes spatiales passent parfois au-dessus de la base. Clique-les !',
    'J’ai compté les silos. Deux fois. Ils sont tous là.',
    'Le monte-charge grince. Je crois qu’il chante, en fait.',
    'On ne creuse jamais sans sonder d’abord. Règle numéro un du mineur prudent.',
    'Mes roues sont pleines de poussière rouge. C’est la mode, ici.',
    'Une fusée, c’est un réservoir avec une idée fixe : monter.',
    'Si une machine attend, regarde ce qui lui manque : la fiche le dit.',
    'J’ai rêvé que je pilotais une fusée à six étages. Au réveil, j’avais une clé à molette dans la main.',
    'Plus une galerie est profonde, plus elle est chaude. Pense aux couches du haut pour les machines qui chauffent.',
    'Le chantier ne se remplit plus tout seul : c’est toi qui décides quand déposer. Garde du stock pour les pièces.',
    'Quelque part sous nos pieds, il y a peut-être encore des secrets de l’Aube.',
    'Bip. Ça veut dire « tout va bien » en robot. Enfin, chez moi.'
  ]);
  F.IDLE_EGG = [
    'Tu connais muski.fr ? Un site de fusées. Je parie qu’ils ont entendu parler de moi.',
    'Un jour, je mettrai notre base sur muski.fr. Avec une photo de moi. De profil, c’est mon meilleur côté.',
    'Sur muski.fr, ils parlent de fusées toute la journée. Comme moi. Je crois que je m’y plairais.'
  ];
  /* Blagues de Muski (une par minute environ, dans la bulle « MUSKI DIT »). Aucun effet sur le jeu. */
  F.JOKES = [
    'Pourquoi les fusées ne ratent jamais leur rendez-vous ? Elles ont toujours une orbite de rechange.',
    'J’ai voulu faire une blague sur les trous noirs. Elle m’a aspiré.',
    'Ma roue a crevé. Pas grave : je suis un robot, je roule sur la jante, par principe.',
    'Je dis à la roche de se détendre. Elle reste de marbre.',
    'Les silos ne font jamais de sport. Ils sont déjà pleins.',
    'Un ordinateur m’a demandé mon âge. J’ai répondu : version bêta, depuis 140 ans.',
    'Mon carnet de bord a été effacé dans le crash. Heureusement, je l’avais noté dans ma tête. Ah. Ma tête, c’était le crash.',
    'Je ne suis pas paresseux. Je suis en mode économie d’énergie. C’est différent. Je crois.',
    'Pourquoi les étoiles brillent-elles ? Parce qu’elles n’ont pas de chantier à finir.',
    'Le monte-charge grince. Il chante faux, mais avec beaucoup de conviction.',
    'Un jour, j’aurai une fusée à six étages. Elle s’appellera Encore.',
    'Les scarabouilles ne mordent pas. Ils boudent. C’est pareil, avec plus de pattes.',
    'Mes roues ont de la poussière rouge partout. C’est la mode, sur Garock. Le rouge, c’est mon style.',
    'Je voulais un café. Il n’y a que du carburant. Ça réveille, quand même.',
    'J’ai calculé la vitesse d’évasion. Je suis parti avant d’avoir fini mes calculs.',
    'Pourquoi les robots n’ont pas peur du noir ? Ils ont des phares. Et des bip.',
    'Mon boulot, c’est de tout boulonner. Mon hobby, c’est de tout déboulonner. Je m’y perds.',
    'La gravité, c’est une grosse blague : elle nous tient au sol, et on n’y trouve jamais rien de drôle.',
    'J’ai appris à compter jusqu’à trois. Au-delà, je demande au silo.',
    'Qu’est-ce qu’un robot qui dort ? Un robot en veille. Pas en retard : en veille.',
    'Un astronaute m’a demandé si ça tenait, ici. J’ai dit : ça tient, tant qu’on ne danse pas trop fort.',
    'Je ne fais pas de bruit quand je marche. Je fais bip. C’est différent.',
    'Je ne sais pas siffler. Je fais bip. Ça fait à peu près le même effet, en plus court.',
    'Mon meilleur ami, c’est le monte-charge. On monte, on descend, on ne se dit jamais au revoir.',
    'Les nuages de Colosse ont l’air de barbe à papa. On ne peut pas y toucher : c’est une règle de sécurité.',
    'Pourquoi les fusées sont-elles si bonnes en maths ? Elles ont beaucoup de trajectoires.',
    'Le ciel de Garock est rouge. Je n’ai jamais demandé pourquoi. J’ai peur de la réponse.',
    'Je range la base tous les matins. Le soir, elle est pleine de poussière. Je me demande si c’est moi qui la fabrique.',
    'Mon antenne capte tout. Même les mauvaises idées. Surtout celles de la sonde.',
    'Je ne m’ennuie jamais. Je regarde mes boulons. Ils ont des têtes si intéressantes.',
    'Les sondes passent vite. Moi aussi, quand on me demande un rapport.',
    'Un trou profond, c’est un trou qui n’a jamais fini sa phrase.',
    'Les cailloux de Garock sont très patients. Ça ne leur fait rien : c’est dur, d’être un caillou.',
    'Je voulais devenir pilote. Puis je suis tombé. Ça fait déjà un début.',
    'Le plus dur, c’est un atterrissage parfait. Le deuxième plus dur, c’est de le raconter sans exagérer. Je n’y arrive pas.',
    'Le vide spatial, c’est comme ma cuisine : tout le monde l’évite, personne ne sait pourquoi.',
    'Je demande aux fusées si elles sont fatiguées. Elles disent : pas du tout, on vient de décoller.',
    'Je fais mes calculs au crayon. Pas de gomme. Quand je me trompe, je refais une fusée.',
    'Dans l’espace, personne ne vous entend crier. Sur Garock, les scarabouilles, si.',
    'Un bon pilote lit la notice. Un très bon pilote l’écrit. Je suis entre les deux.',
    'Ne joue jamais aux cartes avec moi. J’ai une mémoire de silo.',
    'Je suis un robot discret. Sauf quand je bip. Ce qui arrive souvent.',
    'Dans la base, tout le monde dit « bonjour ». Les silos, eux, disent « plein ».',
    'J’ai trouvé une vis sous un rocher. Je l’ai remise dans un rocher. Elle a l’air plus heureuse.',
    'Le matin se lève lentement sur Garock. Un peu comme moi, quand on me réveille avant le café.',
    'Le Δv, c’est l’argent des fusées. Plus on en a, plus on peut dépenser. Ça me parle.',
    'J’ai demandé à la tablette ce qu’elle pensait de moi. Elle a dit : « ceux qui tombent se relèvent ». C’est un compliment, non ?',
    'Un jour, je lirai la notice en entier. Mais c’est long. Et il y a des schémas.',
    'Ma couleur préférée ? Le gris. Ça va avec tout, et ça ne tache pas.',
    'Je n’ai pas d’oreilles. J’écoute quand même : les vibrations de la roche, c’est très bavard.',
    'Avant le décollage, les fusées comptent à rebours. Moi, je compte à l’envers : je ne sais jamais où j’en suis.',
    'La fusée et moi, on a une règle : on ne part jamais sans avoir vérifié les boulons.',
    'Le secret d’un bon atterrissage ? Les pieds bien sortis, et une bonne entente avec le parachute.',
    'Ma base me donne des ordres sans rien dire. Elle a toujours raison, surtout sur les dépenses.',
    'J’ai voulu mesurer la profondeur du puits. Le mètre a abandonné avant moi.',
    'Ma roue droite va plus vite que la gauche. Je tourne en rond. C’est normal, je suis un robot de chantier.',
    'Vingt mètres sous terre, on trouve de la ferraille, des tablettes, et du silence. Le silence, c’est le pire cadeau.',
    'Mon rêve préféré : une fusée qui fait un looping. Peut-être que c’est un bug. Je le garde quand même.',
    'Une bonne fusée, c’est comme un bon robot : elle décolle sans trop se plaindre, et elle atterrit sans qu’on la gronde.',
    'Bip. Ça veut dire « tout va bien » en robot. Enfin, chez moi, ça veut dire ça.'
  ];
  F.jokeLast = -1;
  F.jokeLine = () => {
    let i;
    do { i = Math.floor(Math.random() * F.JOKES.length); } while (i === F.jokeLast && F.JOKES.length > 1);
    F.jokeLast = i;
    return F.JOKES[i];
  };
  F.idleLine = S => {
    if (Math.random() < 0.08) return F.IDLE_EGG[Math.floor(Math.random() * F.IDLE_EGG.length)];
    const ctx = [];
    if (S.T && S.T.some(t => t > 55)) ctx.push('Une couche dépasse 55 °C : les machines y tournent au ralenti. Un radiateur ?');
    if (S.chantier && F.chReady && F.chReady(S)) ctx.push('Les jauges du chantier sont pleines : il ne reste qu’à valider la construction.');
    if (S.tablette && !S.autel && S.epave <= 0) ctx.push('L’épave de Muski-1 est vide. La tablette voulait un autel à sa place…');
    if (S.grid && S.grid.some(c => c.m && c.m.wear >= 80)) ctx.push('Une machine est très usée : elle tourne deux fois moins vite. Je peux la réparer, il suffit de demander.');
    if (ctx.length && Math.random() < 0.5) return ctx[Math.floor(Math.random() * ctx.length)];
    return F.IDLE[Math.floor(Math.random() * F.IDLE.length)];
  };
})(window.F);
/* Absence (retours de test 2) : la base ne rapporte que 10 % pendant l'absence ; après 2 h, Muski trouve un objet. */
(function (F) {
  F.OFFLINE_RATE = 0.1;
  F.OBJ_AFTER = 7200; // secondes réelles d'absence
  F.OBJETS = [
    { id: 'cle', n: 'Clé à molette dorée', d: 'Toutes les machines produisent ×1,5 pendant 10 minutes.', say: 'Elle brille tellement que les machines ont honte de traîner. On en profite !' },
    { id: 'chaussette', n: 'Chaussette orpheline', d: 'Ne sert à rien. Rangée dans la vitrine de Muski.', say: 'Une chaussette. Une seule. Qui porte des chaussettes, sur Garock ? Je la garde.' },
    { id: 'thermos', n: 'Thermos de l’Aube', d: 'Toutes les couches refroidissent de 10 °C pendant 15 minutes.', say: 'Il est encore froid à l’intérieur. Après tout ce temps ! Je le vide dans les galeries.' },
    { id: 'huile', n: 'Huile miracle', d: 'L’usure de toutes les machines est divisée par deux.', say: 'L’étiquette dit « miracle ». J’en ai mis partout. Ça sent la fraise.' },
    { id: 'canard', n: 'Canard en caoutchouc', d: 'Ne sert à rien. Il couine quand tu cliques sur Muski.', say: 'Couic. Couic ! Je l’adopte. Il s’appelle Couic.' },
    { id: 'carte', n: 'Carte postale de Colosse', d: '+20 science.', say: 'Au dos, quelqu’un a écrit « Le temps est magnifique, l’hydrogène aussi ». Signé : l’Aube.' },
    { id: 'aimant', n: 'Aimant géant', d: '+5 % du stock de chaque ressource déjà en silo (dans la limite des silos).', say: 'Je l’ai promené autour de la base. Il a ramené plein de petites choses.' },
    { id: 'plan', n: 'Vieux plan de mine', d: 'Sonde gratuitement une zone des galeries au hasard.', say: 'Un plan des galeries, dessiné à la main. Il y a même une flèche « ici, peut-être ».' },
    { id: 'disquette', n: 'Disquette de l’Aube', d: 'La recherche en cours avance de 15 % (sinon : +15 science).', say: 'Une disquette ! J’ai trouvé un lecteur dans le hangar. Il fait un bruit de grille-pain.' },
    { id: 'fusee', n: 'Fusée miniature', d: 'Ne sert à rien. Elle décore l’entrée du hangar.', say: 'Une petite fusée en bois. Quelqu’un ici aimait les fusées autant que nous.' }
  ];
})(window.F);

/* Mode rapide (?rapide) : une partie à part (sauvegarde séparée), le temps du jeu va 10 fois plus vite
   et tout coûte deux fois moins (machines, pièces, chantier, autel, quai). Pour finir le jeu en 1 à 2 h. */
(function (F) {
  F.RAPIDE = F.Q.has('rapide');
  if (!F.RAPIDE) return;
  const h = o => Object.fromEntries(Object.entries(o).map(([k, n]) => [k, Math.max(1, Math.ceil(n / 2))]));
  Object.values(F.MACH).forEach(d => { if (d.cost) d.cost = d.cost.map(h); });
  Object.values(F.PARTS).forEach(p => { if (p.cost) p.cost = h(p.cost); });
  if (F.MACH.atelier && F.MACH.atelier.recipes) Object.entries(F.MACH.atelier.recipes).forEach(([k, r]) => { if (F.PARTS[k]) r.in = F.PARTS[k].cost; });
  F.CHANTIER.forEach(s => { s.cost = h(s.cost); });
  F.QUAI_COST = h(F.QUAI_COST); F.AUTEL_COST = h(F.AUTEL_COST); F.LIFT_UP = F.LIFT_UP.map(c => c && h(c));
})(window.F);

/* Trouvailles de la base (12) : à dénicher en jouant, dans le décor, la progression et les options.
   Elles rejoignent la vitrine avec les 10 objets d'absence (22 en tout). Pour la collection : pas d'effet de jeu.
   h = indice affiché dans la vitrine tant que la trouvaille manque. */
(function (F) {
  F.FOSS = { r: 3, c: 12 }; // fossile spiralé : −40 m, 13e colonne
  F.TROUV = [
    { id: 'meteorite', n: 'Éclat de météorite', d: 'Tombé d’une étoile filante. Encore tiède.', h: 'Les étoiles filantes passent vite. Très vite. Clique !', say: 'Tu l’as attrapée ! Un éclat de météorite, encore tiède. Je le mets en vitrine.' },
    { id: 'oeuf', n: 'Œuf de scarabouille', d: 'Le scarabouille l’a laissé là, vexé. Il ne bouge pas. Pour l’instant.', h: 'Les scarabouilles finissent par laisser quelque chose quand on les embête assez.', say: 'Le scarabouille a laissé un œuf en filant ! Je le garde au chaud, dans la vitrine.' },
    { id: 'plume', n: 'Plume de ballon-sonde', d: 'Un bout d’enveloppe argentée, souvenir de trois sondes captées.', h: 'Capte quelques sondes spatiales.', say: 'Trois sondes captées ! Celle-ci a perdu un bout d’enveloppe. On dirait une plume.' },
    { id: 'ver', n: 'Ver luisant des galeries', d: 'Il ne sort que la nuit. Il éclaire mieux que nos lampes.', h: 'La nuit, quelque chose brille près d’une lampe des galeries.', say: 'Un ver luisant ! Il habitait près de la lampe. Je lui ai fait une petite place.' },
    { id: 'fossile', n: 'Fossile spiralé', d: 'Une coquille de pierre, plus vieille que l’Aube.', h: 'Sous la couche de cuivre, à −40 m, une spirale attend. Sonde bien à droite.', say: 'Un fossile ! Garock avait des mers, avant. Ça, c’est une découverte.' },
    { id: 'cristal', n: 'Cristal de chaleur', d: 'Chaud au toucher, même dans la vitrine.', h: 'Creuse jusqu’à la couche la plus profonde.', say: 'Tout au fond, la roche fait des cristaux. Celui-ci chauffe mes pinces. Je l’adore.' },
    { id: 'lampe', n: 'Lampe de mineur', d: 'Offerte par la mine à son vingtième trou.', h: 'Creuse beaucoup de galeries.', say: 'Vingt galeries ! J’ai trouvé une vieille lampe de mineur en creusant la dernière.' },
    { id: 'badge', n: 'Badge de pilote', d: 'Pour un atterrissage « Parfait ». Muski le cire tous les matins.', h: 'Pose une fusée sans une égratignure.', say: 'Un atterrissage parfait ! Je t’ai fabriqué un badge. Bon, il est dans la vitrine, mais c’est le tien.' },
    { id: 'cassette', n: 'Cassette de la radio', d: 'Les trois stations du hangar, enregistrées en boucle.', h: 'Fais le tour des stations de la radio du hangar.', say: 'Tu as écouté toute la radio ! J’ai enregistré une compilation. Face A : Usine. Face B : le reste.' },
    { id: 'bouchons', n: 'Bouchons d’oreilles', d: 'Pour les jours où la base fait trop de bruit.', h: 'Le silence a parfois du bon.', say: 'Silence ! Tiens, des bouchons d’oreilles. Moi, je n’ai pas d’oreilles, alors ils sont pour la vitrine.' },
    { id: 'photo', n: 'Photo de Muski', d: 'Dédicacée à son pilote préféré.', h: 'Dis à Muski comment tu t’appelles.', say: 'Maintenant que je connais ton nom, je t’ai dédicacé une photo. De profil, mon meilleur côté.' },
    { id: 'tasse', n: 'Tasse « Meilleur robot »', d: 'Pour sept jours passés ensemble sur Garock.', h: 'Reviens jouer plusieurs jours.', say: 'Sept jours qu’on travaille ensemble ! Je me suis offert une tasse. Elle dit « Meilleur robot ». Elle a raison.' }
  ];
  F.OBJ_HINT = 'Muski fouille quand tu n’es pas là.'; // indice des objets d’absence
  F.VITRINE = F.OBJETS.concat(F.TROUV);
  // Hors collection : elle ne compte pas dans les 22, pour ne pas éloigner Muski doré de ceux qui ne jouent pas au Trait.
  F.CRAIE = { id: 'craie', n: 'Craie de l’Aube', d: 'Un tout petit morceau. Il a tracé cent chemins, et il en reste.', h: 'Au bout du Trait de Muski, une fois ses cent niveaux finis.', say: 'Cent niveaux ! Regarde ce que j’ai trouvé derrière l’ardoise : une craie de l’Aube. Quelqu’un dessinait ici, bien avant nous.' };
  F.VITRINE_TOUT = F.VITRINE.concat(F.CRAIE);
  // les 100 niveaux du Trait de Muski sont-ils finis ? (relu au départ, au retour du mini-jeu et après un import)
  F.traitRelire = () => { let n = 0, e3 = 0, r101 = false; try { const o = JSON.parse(localStorage.getItem('fuski-trait-v1')), v = (o && o.niv) || {}; for (let i = 1; i <= 100; i++) if (v[i] && v[i].fini) { n++; if (v[i].eco && v[i].eclat) e3++; } r101 = !!(v[101] && v[101].fini); } catch (e) { /* pas de partie */ } F.traitFini = n === 100; F.routeCraie = !!r101; F.routeMax = F.routeCraie && e3 === 100; };
  /* La route de craie, gagnée au bout du Trait (niveau secret 101) : navettes 15 % plus rapides, en vol comme au départ, pour toujours.
     Avec les 3 étoiles aux 100 niveaux (F.routeMax) : 25 %, et l'ami de craie change de couleur, vole et glisse sur la route. */
  F.navVite = () => (F.routeMax ? 0.75 : F.routeCraie ? 0.85 : 1);
  F.navT = C => C.navT * F.navVite();
  F.navEvery = C => C.navEvery * F.navVite();
  F.traitRelire();
})(window.F);
