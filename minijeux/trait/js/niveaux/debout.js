/* Le trait de Muski · les 20 niveaux du téléphone, à jouer debout (demande de Gabin, 22/12/2026).
   Ardoise de 540 × 840. Dans le jeu et la sauvegarde ils portent les numéros 201 à 220 (affichés 1 à 20) : ils ne se mélangent pas
   aux 100 niveaux couchés. « monde » choisit les couleurs et le décor (0 à 9). Au bout du 20e : la cinématique du jeu PC (telephone.js).
   Trouvés par recherche automatique : aucun ne se finit sans rien dessiner, et chacun se gagne encore plus d'une fois sur trois
   quand le trait de la meilleure solution est déformé au hasard. Vérifiés par test.html?monde=21. */
'use strict';
(function () {
  const R = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
  const courbe = p => Array.from({ length: 17 }, (_, i) => { const t = i / 16, u = 1 - t, f = k => u * u * u * p[k] + 3 * u * u * t * p[k + 2] + 3 * u * t * t * p[k + 4] + t * t * t * p[k + 6]; return [Math.round(f(0)), Math.round(f(1))]; });
  const S = (l, depart) => ({ traits: l.map(([e, ...p]) => (e === 'normale' ? courbe(p) : { e, pts: courbe(p) })), depart });
  const D = l => ({ direct: l.map(([, ...p]) => ({ t: 0, pts: courbe(p) })) });   // tracé juste après le lâcher
  const N = 'normale';
  const niveaux = [
    { nom: 'La glissade', indice: 'Dessine une pente avec ton doigt, puis lâche Muski : il doit glisser jusqu\'à la balise verte.', monde: 0, droiteOk: true,
      drop: { x: 110, y: 60 }, goal: { x: 450, y: 666, r: 34 }, terrain: [R(270, 700, 540, 840)],
      ink: 600, seuil: 150, eclat: { x: 95, y: 255 }, solution: S([[N, 63, 47, 51, 107, 33, 16, 130, 147]]), solutionEclat: S([[N, 58, 402, 8, 281, 199, 465, 174, 481]]) },
    { nom: 'Remonte !', indice: 'La balise est de l\'autre côté. Dessine un virage en U : Muski tombe d\'un côté et remonte de l\'autre.', monde: 0,
      drop: { x: 445, y: 60 }, goal: { x: 75, y: 466, r: 34 }, terrain: [R(0, 500, 150, 530)], rouille: [R(170, 0, 540, 485)],
      ink: 600, seuil: 305, eclat: { x: 195, y: 455 }, solution: S([[N, 469, 521, 446, 651, 305, 625, 257, 546]]), solutionEclat: S([[N, 467, 540, 426, 691, 230, 606, 173, 490]]) },
    { nom: 'Le trampoline', indice: 'La craie rose fait rebondir. Un seul trait rose, bien penché, et Muski saute jusqu\'en haut.', monde: 1, g: 600, droiteOk: true,
      encres: ['normale', 'ressort'], ressortMax: 1, drop: { x: 100, y: 60 }, goal: { x: 460, y: 336, r: 34 }, terrain: [R(390, 370, 540, 400)], rouille: [R(0, 0, 540, 330)],
      ink: 750, seuil: 215, eclat: { x: 195, y: 230 }, solution: S([['ressort', 96, 378, 23, 289, 163, 480, 126, 430]]), solutionEclat: S([['ressort', 34, 581, 69, 590, 423, 700, 384, 584]]) },
    { nom: 'Vite, dessine !', indice: 'Ici, la craie ne marche qu\'une fois Muski lâché. Lâche-le, puis trace son virage pendant qu\'il tombe !', monde: 1, g: 420, inkAvant: 0,
      drop: { x: 110, y: 50 }, goal: { x: 450, y: 616, r: 34 }, terrain: [R(330, 540, 352, 840), R(352, 650, 540, 840)], rouille: [R(0, 0, 540, 470)],
      ink: 600, seuil: 225, eclat: { x: 195, y: 680 }, solution: D([[N, 84, 576, 132, 703, 224, 660, 232, 619]]), solutionEclat: D([[N, 72, 551, 90, 781, 271, 751, 312, 532]]) },
    { nom: 'Le grand S', indice: 'Deux traits : un pour partir à droite, un grand virage pour revenir à gauche.', monde: 2,
      drop: { x: 90, y: 60 }, goal: { x: 70, y: 636, r: 34 }, terrain: [R(0, 300, 300, 330), R(0, 670, 140, 700)], rouille: [R(0, 330, 370, 560), R(470, 0, 540, 560)],
      ink: 900, seuil: 615, eclat: { x: 395, y: 630 }, solution: S([[N, 24, 116, 34, 180, 37, 8, 110, 144], [N, 452, 588, 468, 784, 277, 787, 179, 623]]), solutionEclat: S([[N, 107, 219, 35, 84, 8, 272, 13, 8], [N, 521, 578, 302, 711, 456, 712, 149, 659]]) },
    { nom: 'L\'ascenseur de vent', indice: 'À droite, le vent souffle vers le haut. Amène Muski dedans, et il fera le reste.', monde: 2, droiteOk: true,
      drop: { x: 80, y: 420 }, goal: { x: 250, y: 296, r: 34 }, vents: [{ zone: [390, 150, 540, 840], vx: 0, vy: -420, k: 5 }],
      terrain: [R(170, 330, 350, 360), [[360, 0], [540, 0], [540, 220], [380, 40]]], rouille: [R(130, 0, 540, 150), R(0, 0, 130, 380), R(130, 150, 390, 420)],
      ink: 1000, seuil: 735, eclat: { x: 370, y: 655 }, solution: S([[N, 55, 455, 127, 782, 439, 832, 480, 549]]), solutionEclat: S([[N, 38, 434, 150, 794, 377, 832, 503, 539]]) },
    { nom: 'Au-dessus de la lave', indice: 'La lave est tout en bas. Il faut assez d\'élan pour sauter par-dessus le rebord.', monde: 3,
      drop: { x: 100, y: 60 }, goal: { x: 465, y: 526, r: 34 }, terrain: [R(385, 470, 405, 840), R(405, 560, 540, 840)], lave: [R(0, 770, 385, 840)], rouille: [R(0, 0, 540, 420)],
      ink: 720, seuil: 490, eclat: { x: 195, y: 555 }, solution: S([[N, 76, 437, 76, 549, 244, 727, 362, 441]]), solutionEclat: S([[N, 55, 440, 67, 505, 196, 698, 361, 455]]) },
    { nom: 'Ça monte !', indice: 'Dès que tu lâches Muski, la lave monte. Un virage trop bas, et il fond avec.', monde: 3,
      drop: { x: 430, y: 60 }, goal: { x: 80, y: 436, r: 34 }, montee: { y0: 830, y1: 540, v: 60, delai: 0.8 }, terrain: [R(0, 470, 150, 500)], rouille: [R(170, 0, 540, 458)],
      ink: 600, seuil: 375, eclat: { x: 370, y: 555 }, solution: S([[N, 458, 470, 416, 625, 264, 619, 201, 508]]), solutionEclat: S([[N, 458, 470, 416, 625, 264, 619, 201, 508]]) },
    { nom: 'La craie de glace', indice: 'La balise est haute. La craie bleue glisse : Muski y garde tout son élan.', monde: 4,
      encres: ['normale', 'glace'], drop: { x: 90, y: 60 }, goal: { x: 460, y: 336, r: 44 }, terrain: [R(390, 380, 540, 410)], rouille: [R(0, 0, 370, 400), R(370, 0, 540, 120)],
      ink: 660, seuil: 450, eclat: { x: 370, y: 305 }, solution: S([['glace', 59, 462, 89, 664, 313, 587, 342, 449]]), solutionEclat: S([['glace', 57, 408, 116, 669, 299, 565, 349, 419]]) },
    { nom: 'Les stalactites', indice: 'Elles tombent quand Muski passe dessous. Garde de la vitesse !', monde: 4,
      drop: { x: 80, y: 60 }, goal: { x: 450, y: 446, r: 34 }, stalactites: [{ x: 230, y: 270, l: 70, zone: 40, delai: 0.25 }, { x: 310, y: 270, l: 70, zone: 40, delai: 0.25 }],
      terrain: [R(380, 480, 540, 510), R(180, 0, 360, 200)], rouille: [R(130, 200, 540, 440)],
      ink: 700, seuil: 370, eclat: { x: 245, y: 580 }, solution: S([[N, 325, 481, 174, 626, 77, 574, 53, 484]]), solutionEclat: S([[N, 43, 419, 67, 686, 300, 664, 361, 490]]) },
    { nom: 'La petite lune', indice: 'La lune attire Muski et courbe sa route. Sers-t\'en, ou passe bien au large.', monde: 5,
      drop: { x: 90, y: 60 }, goal: { x: 460, y: 336, r: 34 }, astres: [{ x: 270, y: 560, r: 46, R: 170, f: 1300 }], terrain: [R(390, 370, 540, 400)], rouille: [R(130, 0, 540, 360), R(0, 0, 130, 460)],
      ink: 520, seuil: 295, eclat: { x: 345, y: 330 }, solution: S([[N, 66, 614, 93, 741, 226, 741, 215, 603]]), solutionEclat: S([[N, 66, 614, 93, 741, 226, 741, 215, 603]]) },
    { nom: 'Le flipper', indice: 'La grosse borne renvoie Muski très haut. Fais-le contourner la planche, puis tomber pile dessus.', monde: 5, g: 600,
      drop: { x: 270, y: 50 }, goal: { x: 270, y: 316, r: 54 }, bumpers: [{ x: 270, y: 770, r: 42, v: 1000 }], terrain: [R(190, 230, 350, 250)], rouille: [R(0, 250, 540, 600), R(170, 100, 370, 230)],
      ink: 820, seuil: 565, eclat: { x: 220, y: 405 }, solution: S([[N, 269, 84, 437, 55, 354, 128, 464, 168], [N, 210, 690, 8, 608, 13, 660, 116, 752]]), solutionEclat: S([[N, 267, 86, 432, 67, 315, 123, 487, 144], [N, 212, 700, 8, 608, 8, 659, 116, 752]]) },
    { nom: 'La porte', indice: 'La porte est fermée. Fais passer Muski sur le bouton d\'abord : elle s\'ouvre, et il peut rentrer.', monde: 6,
      drop: { x: 100, y: 60 }, goal: { x: 75, y: 730, r: 40 }, boutons: [{ x: 430, y: 345 }], pieces: [{ p: R(150, 640, 172, 770), d: [0, -130], mode: 'porte', b: 0, duree: 0.4 }],
      terrain: [R(0, 770, 150, 800), R(150, 560, 172, 640), R(0, 400, 150, 425)], rouille: [R(170, 0, 540, 240), R(0, 425, 150, 770), R(172, 440, 270, 560)],
      ink: 800, seuil: 540, eclat: { x: 145, y: 505 }, solution: S([[N, 453, 403, 258, 283, 460, 547, 220, 380], [N, 126, 270, 8, 199, 73, 342, 41, 125]]), solutionEclat: S([[N, 453, 403, 258, 283, 460, 547, 220, 380], [N, 126, 270, 8, 199, 73, 342, 41, 125]]) },
    { nom: 'La craie collante', indice: 'La craie jaune est aimantée : Muski reste collé au trait, même quand ça remonte tout droit.', monde: 6,
      encres: ['normale', 'aimant'], drop: { x: 90, y: 60 }, goal: { x: 450, y: 446, r: 34 }, terrain: [R(380, 480, 540, 510), R(380, 445, 394, 480), R(170, 0, 190, 420)], rouille: [R(0, 0, 170, 430), R(190, 0, 540, 330)],
      ink: 950, seuil: 690, eclat: { x: 320, y: 505 }, solution: S([['aimant', 59, 441, 104, 636, 293, 591, 364, 442]]), solutionEclat: S([['aimant', 59, 441, 104, 636, 293, 591, 364, 442]]) },
    { nom: 'Les portails', indice: 'Muski entre dans un portail et ressort par l\'autre, aussi vite. Dessine la suite de sa route.', monde: 7,
      drop: { x: 100, y: 60 }, goal: { x: 262, y: 452, r: 50 }, portails: [{ a: { x: 100, y: 800, n: -90 }, b: { x: 235, y: 700, n: 0 } }],
      terrain: [R(190, 0, 210, 840), R(210, 500, 360, 530)], rouille: [R(210, 0, 400, 590), R(0, 0, 190, 840)],
      ink: 600, seuil: 385, eclat: { x: 370, y: 655 }, solution: S([[N, 434, 498, 505, 587, 480, 705, 277, 724]]), solutionEclat: S([[N, 434, 498, 505, 587, 480, 705, 277, 724]]) },
    { nom: 'La tête en bas', indice: 'Dans la zone de droite, tout tombe vers le haut. La balise est au plafond.', monde: 7, droiteOk: true,
      drop: { x: 90, y: 60 }, goal: { x: 430, y: 236, r: 50 }, inverses: [[300, 0, 540, 640]], terrain: [R(320, 160, 540, 190), R(320, 190, 334, 215), R(526, 190, 540, 260)], rouille: [R(150, 0, 540, 500), R(0, 560, 300, 840), R(300, 700, 540, 840)],
      ink: 950, seuil: 530, eclat: { x: 370, y: 430 }, solution: S([[N, 27, 91, 12, 117, 71, 251, 136, 250], [N, 372, 600, 215, 695, 518, 676, 469, 544]]), solutionEclat: S([[N, 120, 257, 95, 374, 202, 391, 16, 35], [N, 339, 549, 359, 523, 13, 616, 131, 399]]) },
    { nom: 'En miroir', indice: 'Deux Muski, et chaque trait se dessine des deux côtés. Occupe-toi d\'un seul, l\'autre suivra.', monde: 8,
      drop: { x: 225, y: 60 }, muskis: [{ x: 225, y: 60, goal: { x: 42, y: 536, r: 34 } }, { x: 315, y: 60, goal: { x: 498, y: 536, r: 34 } }], miroir: 270, goal: { x: 42, y: 536, r: 34 },
      terrain: [R(0, 570, 74, 600), R(466, 570, 540, 600)], rouille: [R(105, 0, 435, 540)],
      ink: 450, seuil: 185, eclat: { x: 195, y: 655 }, solution: S([[N, 252, 551, 242, 621, 147, 609, 108, 588]]), solutionEclat: S([[N, 253, 562, 205, 764, 111, 578, 87, 558]]) },
    { nom: 'La trappe mobile', indice: 'La trappe se promène. Choisis le bon moment pour lâcher Muski.', monde: 8, droiteOk: true,
      drop: { x: 90, y: 60, va: { d: [360, 0], per: 5 } }, goal: { x: 270, y: 560, r: 56 }, terrain: [R(215, 390, 325, 410), R(170, 616, 370, 642)], rouille: [R(0, 0, 540, 572)],
      ink: 450, seuil: 130, eclat: { x: 95, y: 130 }, solution: S([[N, 143, 625, 124, 681, 134, 704, 147, 591]], 0.6883119288826511), solutionEclat: S([[N, 91, 577, 179, 669, 139, 690, 150, 613]], 0.3679951838362118) },
    { nom: 'Le monde change', indice: 'Lourd, léger, lourd, léger : la gravité change toute seule. Le tableau du haut montre la suite.', monde: 9,
      changeX: 180, change: [{ d: 1.1, g: 1000 }, { d: 1.1, g: 300 }], drop: { x: 430, y: 60 }, goal: { x: 80, y: 246, r: 42 }, terrain: [R(0, 288, 160, 315)], rouille: [R(170, 0, 540, 460)],
      ink: 620, seuil: 345, eclat: { x: 245, y: 505 }, solution: S([[N, 456, 465, 424, 601, 296, 640, 258, 483]]), solutionEclat: S([[N, 464, 479, 427, 681, 264, 699, 225, 475]]) },
    { nom: 'La grande descente', indice: 'Le dernier ! Passe par les deux relais, dans l\'ordre, avant de rejoindre la balise.', monde: 9,
      drop: { x: 90, y: 50 }, goal: { x: 80, y: 634, r: 40 }, balises: [{ x: 400, y: 350 }, { x: 280, y: 735 }], terrain: [R(0, 265, 270, 288), R(0, 674, 150, 700)], rouille: [R(0, 288, 310, 430)],
      ink: 1150, seuil: 810, eclat: { x: 170, y: 130 }, solution: S([[N, 79, 134, 270, 247, 79, 288, 53, 236], [N, 497, 479, 486, 718, 336, 832, 200, 672]]), solutionEclat: S([[N, 80, 120, 271, 233, 80, 274, 54, 222], [N, 493, 488, 493, 725, 293, 804, 179, 654]]) }
  ];
  // droitesRares : sur des centaines de lignes droites au hasard, un ou deux coups de chance sont tolérés ici (test.html)
  for (const L of niveaux) { L.W = 540; L.H = 840; L.droitesRares = 5; }
  window.TRAIT_DEBOUT = { niveaux };
})();
