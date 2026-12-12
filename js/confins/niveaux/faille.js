/* Fuski · Les Confins · niveau 1 : LA FAILLE DE L'AUBE (données).

   ===================== COMMENT AJOUTER UN NIVEAU =====================
   1. Copier ce fichier dans js/confins/niveaux/ (ex. cimetiere.js), changer id, nom, monde (M2…M7), tempsObjectif,
      puis dessiner les sections.
   2. L'ajouter dans index.html, après les autres niveaux :  <script src="js/confins/niveaux/cimetiere.js"></script>
   3. Rien d'autre à toucher : le nœud du monde sur la carte (PF.MONDES, socle.js) passe tout seul de « Bientôt »
      à jouable ; les étoiles, la sauvegarde, la balise d'arrivée et le moteur lisent le registre PF.NIVEAUX.
   4. Tester : ?scenario=confins-m2 (écran prêt + arrivée), confins-m2-boss (champ test.boss), confins-m2-pouvoir
      (salle d'essai avec la physique et les couleurs du monde), confins-tout (carte entière).

   FORMAT D'UN NIVEAU
     id              identifiant (sert de clé de sauvegarde : ne plus le changer une fois publié)
     nom, resume     affichés sur la carte et l'écran « prêt »
     monde           code du monde sur la route des balises : 'M1' … 'M7' (place, couleur et déblocage dans PF.MONDES)
     test            facultatif : { boss: { x, y, pouvoir } } départ du scénario …-boss (en tuiles)
     physique        facultatif : { gravite, trainee, reglages } voir PF.physique (monde.js)
     palette, blindage  facultatif : couleurs du monde, voir PF.PALETTE et PF.BLINDAGE (rendu.js)
     sansPortail     facultatif : pas de balise d'arrivée sous le départ
     tempsObjectif   secondes à battre pour ★★ (et ★★★ si aucun dégât)
     musique         thème de F.Sfx : 'faille', 'gardien', 'confins', 'ocre', 'givre'…
     ciel            trois couleurs du dégradé du ciel (haut, milieu, horizon) ; raccourci de palette.ciel
     couleurDepart   0 = blocs rouges solides au départ, 1 = blocs bleus
     sections        posées de gauche à droite. Chacune :
       nom           bandeau affiché quand Muski y entre
       decalage      ligne où commence la section dans la grande grille (pour monter ou descendre)
       largeur       nombre de colonnes (chaque ligne doit avoir exactement cette longueur)
       lignes        la grille, une chaîne par ligne, un caractère par tuile de 32 px
       objets        ce qui a besoin de réglages, en tuiles, relatif à la section (x = colonne, y = ligne)

   LÉGENDE DES LIGNES
     .  vide                 #  roche                 =  métal de l'Aube        -  passerelle (on la traverse par-dessous ; ↓ + saut pour descendre)
     ^  pics au sol          v  pics au plafond       C  bloc qui s'effondre     x  fausse roche (on passe au travers : passages secrets)
     r  bloc rouge           b  bloc bleu             D  porte (ouverte par le levier de sa section)
     @  départ de Muski      P  borne de recharge (point de retour)            G  balise d'arrivée
     1 2 3  Éclats du Signal (les trois objets cachés ; il n'y a pas de boulons)
     e  rampeur (patrouille) w  guêpe (drone qui pique)  t  tourelle (tire)
     J  réacteur (poussée)    A  arc à souder (tir)     : LE pouvoir, un seul à la fois (Espace) ; le socle reste, on peut revenir changer
     V  Turbo (vitesse, 8 s) O  blindage (encaisse un coup, un seul à la fois) : les deux seuls bonus qui s'ajoutent au pouvoir
     S  interrupteur rouge / bleu    k  levier    L  laser (s'allume et s'éteint ; pour régler période et décalage, le mettre plutôt dans objets)
   OBJETS (champ « objets » d'une section)
     { type: 'plateforme', x, y, l, dx, dy, periode, phase }     plateforme mobile : largeur l, trajet (dx, dy) en tuiles
     { type: 'zone', effet: 'gravite', x, y, l, h, valeur }      gravité réduite (valeur = facteur, 0.42 = très léger)
     { type: 'zone', effet: 'souffle', x, y, l, h, force, cycle: [allumé, éteint] }   courant d'air qui fait monter
     { type: 'declencheur', action: 'tempete' | 'calme', x, y, l, h }   change l'ambiance au passage (une fois)
     { type: 'gardien', x, y, arene: [colonne début, colonne fin] }      mini-boss ; { type: 'grille', role: 'entree' | 'sortie', x, y, h }
     { type: 'laser', x, y, periode, phase }    { type: 'panneau', icone, x, y }    { type: 'decor', quoi, x, y }
     Tout type de PF.MOD (js/confins/modules.js) peut être placé ici, avec ses réglages.
   ===================================================================== */
(function (F) {
  const PF = F.PF;
  PF.niveau({
    id: 'faille',
    renfort: { type: 'rampeur', n: 2 }, // test Confins 1 : plus d'ennemis (monde.js, renfort)
    nom: 'La Faille de l’Aube',
    resume: 'Un canyon de rouille sous la base. Au fond, une balise de l’Aube renvoie le Signal.',
    monde: 'M1',            // place sur la route des balises (PF.MONDES, socle.js) : nœud, couleur, déblocage
    test: { boss: { x: 358, y: 8, pouvoir: 'attaque' }, // la même route que le robot (outils/bot-plateforme.js) : sert aussi à placer les ennemis en renfort
      route: [{ x: 20, y: 34 }, { x: 45, y: 31 }, { x: 55, y: 32 }, { x: 59, y: 29 }, { x: 65, y: 26 }, { x: 82, y: 35 }, { x: 89, y: 34 }, { x: 104, y: 35 }, { x: 133, y: 35 }, { x: 144, y: 34 },
        { x: 166, y: 35 }, { x: 183, y: 35 }, { x: 191, y: 35 }, { x: 194, y: 32 }, { x: 210, y: 33 }, { x: 224, y: 25 }, { x: 247, y: 25 }, { x: 259, y: 25 }, { x: 268, y: 25 }, { x: 284, y: 22 },
        { x: 292, y: 35 }, { x: 300, y: 32 }, { x: 306, y: 29 }, { x: 312, y: 26 }, { x: 318, y: 24 }, { x: 318, y: 14 }, { x: 322, y: 12 }, { x: 326, y: 10 }, { x: 330, y: 8 }, { x: 334, y: 7 },
        { x: 351, y: 8 }, { x: 368, y: 8 }, { x: 400, y: 8 }] }, // ?scenario=confins-m1-boss : départ dans l'arène, à 12 tuiles du Gardien (tuiles)
    tempsObjectif: 100,      // ★★ sous ce temps ; ★★★ sous ce temps sans dégât. À régler ici. — test Confins 3 : 1:40 demandé
                            // Repère : le robot (outils/bot-plateforme.js) finit sans dégât en 60 s (un seul pouvoir à la fois), trajet parfait.
    musique: 'faille',
    // physique: { gravite: 1, trainee: 1 },   facultatif : voir PF.physique (monde.js). Garock = la référence, on ne change rien.
    // palette: { … }, blindage: { … }          facultatif : couleurs du monde (PF.PALETTE et PF.BLINDAGE, rendu.js). Garock = les valeurs par défaut.
    ciel: ['#0b1020', '#2a1a2e', '#6a3428'],
    couleurDepart: 1,
    sections: [
      { // 1 · apprendre : marcher, sauter (court / long), écraser, passerelles. Secret : la fausse roche de la falaise.
        nom: 'Le Bord', decalage: 22, largeur: 84,
        lignes: [
        '##..................................................................................',
        '##..................................................................................',
        '##..................................................................................',
        '##..................................................................................',
        '##..................................................................................',
        '##.............................................................#####................',
        '##.............................................................#####................',
        '##.............................................................#####................',
        '##.......................................................----..#######..............',
        '##...........................................^^..e.............#######..............',
        '##......................................###########............#########............',
        '##......................................###########..----......#########............',
        '##.................................e....###########............x...#########........',
        '##..@...........##########...######################............x..1#########...e.P..',
        '##########################...#######################################################',
        '##########################...#######################################################',
        '##########################...#######################################################',
        '##########################...#######################################################'
        ],
        objets: [
          { type: 'panneau', icone: 'marcher', x: 6, y: 13 },
          { type: 'panneau', icone: 'sauter', x: 13, y: 13 },
          { type: 'panneau', icone: 'ecraser', x: 31, y: 12 },
          { type: 'panneau', icone: 'sauterHaut', x: 38, y: 12 },
          { type: 'decor', quoi: 'epave', x: 9, y: 13 },
          { type: 'decor', quoi: 'carcasse', x: 21, y: 12, angle: -0.4, nom: 'AUBE·11' },
          { type: 'decor', quoi: 'pylone', x: 43, y: 9 },
          { type: 'decor', quoi: 'cristaux', x: 61, y: 13, taille: 0.8 },
          { type: 'decor', quoi: 'tour', x: 75, y: 13, haut: 7 }
        ]
      },
      { // 2 · les pouvoirs : réacteur (fossé à franchir), Turbo + réacteur pour l'éclat 2, puis le choix : garder le réacteur ou prendre l'arc contre les tourelles ; blindage avant les lasers
        nom: 'Les Ateliers engloutis', decalage: 22, largeur: 100,
        lignes: [
        '....................................................................................................',
        '....................................................................................................',
        '....................................................................................==============..',
        '....................................................................................==============..',
        '....................................................................................==============..',
        '....................................................................................==============..',
        '....................................................................................==============..',
        '....................................................................................==============..',
        '.........................................................2..........................==============..',
        '...........................w...........................====.........................==============..',
        '......................w.................#####.......................................................',
        '........................................#####.......................................................',
        '.....J...............................V.######...............A.....................O.................',
        '.......................................######.......................=...t..e...t..................P.',
        '##########.......##############...##################################################################',
        '##########.......##############...##################################################################',
        '##########.......##############...##################################################################',
        '###############################...##################################################################'
        ],
        objets: [
          { type: 'panneau', icone: 'reacteur', x: 7, y: 13 },
          { type: 'panneau', icone: 'tirer', x: 62, y: 13 },
          { type: 'panneau', icone: 'danger', x: 81, y: 13 },
          { type: 'decor', quoi: 'epave', x: 25, y: 13 },
          { type: 'decor', quoi: 'carcasse', x: 50, y: 13, angle: 0.5, nom: 'AUBE·19' },
          { type: 'decor', quoi: 'cristaux', x: 66, y: 13 },
          { type: 'laser', x: 87, y: 10, periode: 2.4, phase: 0 },
          { type: 'laser', x: 91, y: 10, periode: 2.4, phase: 0.6 },
          { type: 'laser', x: 95, y: 10, periode: 2.4, phase: 1.2 }
        ]
      },
      { // 3 · ce qui bouge : plateformes mobiles, pont qui s'effondre, interrupteurs rouge / bleu, chambre à gravité réduite, levier et porte.
        // Secret : l'éclat 3 est caché dans la stalactite (fausse roche) au plafond de la chambre.
        nom: 'Le Chantier fou', decalage: 18, largeur: 110,
        lignes: [
        '.....................................................................................#########################',
        '.....................................................................................###########3#############',
        '.....................................................................................#..........x........#....',
        '.............................................................................r.......#...................#....',
        '.............................................................................r.......#..............k....#....',
        '.............................................................................r.......#.............====..#....',
        '.............................................................................r...........................#....',
        '.........................................e.....................S...........S.r...........................#....',
        '...................................##########CCCCCC##CCCCCC########rrrrrr####bbbbbbbb#...................#....',
        '...................................##########......##......########......####........#........====.......#....',
        '...................................##########......##......########......####........#...................#....',
        '...................................##########......##......########......####........#...................#....',
        '...................................##########......##......########......####........#...................#....',
        '...................................##########......##......########......####........#..====.............#....',
        '...................................##########......##......########......####........#...................D....',
        '...................................##########......##......########......####........#......w............D....',
        '.........................########..##########......##......########......####........#...................D....',
        '.........................########..##########......##......########......####........#...................D..P.',
        '########.................########..##########......##......########..................#########################',
        '########.................########..##########......##......########..................#########################',
        '########.................########..##########......##......########..................#########################',
        '########.................########..##########......##......########..................#########################'
        ],
        objets: [
          { type: 'plateforme', x: 9, y: 15, l: 3, dx: 12, dy: 0, periode: 4.4 },
          { type: 'plateforme', x: 33, y: 16, l: 2, dx: 0, dy: -9, periode: 5.2 },
          { type: 'zone', effet: 'gravite', x: 86, y: 2, l: 19, h: 16, valeur: 0.42 },
          { type: 'decor', quoi: 'cristaux', x: 90, y: 17, taille: 1.4 },
          { type: 'decor', quoi: 'cristaux', x: 101, y: 17 },
          { type: 'decor', quoi: 'cristaux', x: 95, y: 3, taille: 0.7 },
          { type: 'decor', quoi: 'tour', x: 29, y: 15, haut: 9 } // test Confins 1 : posée sur le bloc (à x 18 elle flottait au-dessus du trou)
        ]
      },
      { // 4 · plus intense, à la verticale : la tempête de rouille se lève (obscurité, rafales), courant d'air, tourelle, pics en bas
        nom: 'La Tour dans la tempête', decalage: 0, largeur: 36,
        lignes: [
        '....................................',
        '....................................',
        '....................................',
        '....................................',
        '##..................................',
        '##..................................',
        '##..................................',
        '##..................................',
        '##..................................',
        '##................................##',
        '##................................##',
        '##............................CCCC##',
        '##...t............................##',
        '##..====..........-----...-----...##',
        '##................................##',
        '##................................##',
        '##................................##',
        '##................................##',
        '##..................w.............##',
        '##................................##',
        '##................................##',
        '##................................##',
        '##................................##',
        '##................................##',
        '##.............................P..##',
        '##....................===========.##',
        '##................................##',
        '##..............CCCCC.............##',
        '##................................##',
        '##..........e.....................##',
        '##........=====...................##',
        '##................................##',
        '..................................##',
        '....------........................##',
        '..................................##',
        '..............^^^^^^^^^^^^^.......##',
        '####################################',
        '####################################',
        '####################################',
        '####################################'
        ],
        objets: [
          { type: 'declencheur', action: 'tempete', x: 2, y: 35, l: 1, h: 4 },
          { type: 'zone', effet: 'souffle', x: 23, y: 10, l: 3, h: 15, force: 3800, cycle: [2.2, 1.3] }, // test Confins 2 : 2 cases plus haut (on flottait les pieds juste sous les passerelles, sans pouvoir s'y poser)
          { type: 'decor', quoi: 'bouche', x: 24, y: 24 },
          { type: 'decor', quoi: 'tour', x: 17, y: 35, haut: 11 },
          { type: 'panneau', icone: 'danger', x: 12, y: 35 }
        ]
      },
      { // 5 · le final : le Gardien de la balise dans son arène, puis la balise
        nom: 'Le Toit de la Faille', decalage: 0, largeur: 80,
        lignes: [
        '.......................=................................=.......................',
        '.......................=................................=.......................',
        '.......................=................................=.......................',
        '.......................=................................=.......................',
        '.............w.........=................................=.......................',
        '........w....................-----............-----.............................',
        '................................................................................',
        '....A...............O...........................................................',
        '.....................P................................................G.........',
        '################...#############################################################',
        '################...#############################################################',
        '################...#############################################################',
        '################...#############################################################',
        '################...#############################################################'
        ],
        objets: [
          { type: 'grille', role: 'entree', x: 23, y: 5, h: 4 },
          { type: 'grille', role: 'sortie', x: 56, y: 5, h: 4 },
          { type: 'gardien', x: 40, y: 8, arene: [24, 55] },
          { type: 'decor', quoi: 'cristaux', x: 66, y: 8, taille: 1.3 },
          { type: 'decor', quoi: 'pylone', x: 76, y: 8 },
          { type: 'decor', quoi: 'epave', x: 8, y: 8 }
        ]
      }
    ]
  });
})(window.F);
