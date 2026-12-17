/* Fuski · Les Confins · moteur : chargement d'un niveau, physique en pas fixe, joueur, tuiles.
   Aucun dessin ici : PF.pas(W, commandes) fait avancer le monde de 1/120 s. Le rendu lit W,
   les sons et les effets lisent la file W.ev. Le robot de test (outils/bot-plateforme.js)
   fait tourner ce même moteur sans écran. */
(function (F) {
  const PF = F.PF, T = PF.T, DT = PF.DT;

  /* Réglages du joueur (pixels et secondes). Saut maximal ≈ 4,5 tuiles, saut en courant ≈ 5,7 tuiles,
     saut + réacteur ≈ 8,5 tuiles, saut + Turbo + réacteur ≈ 12 tuiles.
     Pas de vies : chaque coup ramène Muski à la dernière borne (sauf s’il porte un blindage). */
  const PH = PF.PHYS = {
    w: 20, h: 26,
    run: 250, runVite: 410, accSol: 2300, decSol: 2900, accAir: 1600, decAir: 750,
    saut: 740, gMontee: 1900, gCoupe: 5200, gChute: 2500, chuteMax: 860,
    coyote: 0.1, tampon: 0.1, invul: 1.3,
    dashV: 620, dashT: 0.15, dashCd: 0.3,
    rebond: 520, rebondTenu: 740,
    vent: 125 // poussée des rafales de la tempête (px/s)
  };
  /* UN SEUL POUVOIR à la fois, sur la touche Espace : p.pouvoir = 'reacteur' (poussée) ou 'attaque' (arc à souder).
     Ramasser l'autre remplace celui qu'on tient ; on le garde jusque-là (même après un retour à la borne).
     En plus, et seulement eux : le Turbo (vitesse, minuté) et un blindage (absorbe un coup, un seul à la fois).
     Règle valable pour tous les niveaux. */
  PF.POUVOIRS = { vitesse: 8 }; // durée du Turbo (s). Les pouvoirs eux-mêmes sont des modules : voir pouvoirs.js
  /* Physique d'un niveau : champ « physique » de sa définition.
       gravite   facteur sur la pesanteur (1 = Garock ; Opaline 0,16 ; Givre 0,04 ; en pratique on adoucit)
       trainee   air épais (> 1) : on court un peu moins vite, on saute un peu moins haut, on tombe moins vite
       reglages  n'importe quelle valeur de PF.PHYS à remplacer pour ce niveau (ex. { saut: 620 })
     Sans champ « physique », le niveau joue exactement avec PF.PHYS. Les modules lisent W.PH (et W.PH.g). */
  PF.physique = def => {
    const o = (def && def.physique) || {}, g = o.gravite == null ? 1 : o.gravite, tr = o.trainee == null ? 1 : o.trainee;
    const ph = Object.assign({}, PH, { g, trainee: tr });
    if (g !== 1) { ph.gMontee *= g; ph.gCoupe *= g; ph.gChute *= g; ph.chuteMax *= Math.min(1, Math.sqrt(g)); }
    if (tr !== 1) { const k = Math.pow(tr, 0.3); ph.run /= k; ph.runVite /= k; ph.saut /= Math.pow(tr, 0.15); ph.chuteMax /= tr; }
    return Object.assign(ph, o.reglages || {});
  };

  /* ---------- Tuiles ---------- */
  const TU = PF.TUILES = { vide: 0, roche: 1, metal: 2, passerelle: 3, pics: 4, croule: 5, rouge: 6, bleu: 7, porte: 8, fausse: 9, picsHaut: 10, fausseMetal: 11 };
  const CAR_TUILE = { '.': 0, ' ': 0, '#': 1, '=': 2, '-': 3, '^': 4, 'v': 10, 'C': 5, 'r': 6, 'b': 7, 'D': 8, 'x': 9, 'X': 11 };
  const CAR_ENT = {
    '@': { type: 'depart' }, 'P': { type: 'borne' },
    '1': { type: 'eclat', n: 1 }, '2': { type: 'eclat', n: 2 }, '3': { type: 'eclat', n: 3 },
    'e': { type: 'rampeur' }, 'w': { type: 'guepe' }, 't': { type: 'tourelle' },
    'V': { type: 'bonus', quoi: 'vitesse' }, 'O': { type: 'bonus', quoi: 'bouclier' },
    'S': { type: 'interrupteur' }, 'k': { type: 'levier' }, 'L': { type: 'laser' }, 'G': { type: 'balise' }
  };
  PF.LEGENDE = { tuiles: CAR_TUILE, objets: CAR_ENT };

  /* ---------- Chargement : les sections sont posées de gauche à droite ---------- */
  PF.charger = function (def) {
    if (def._statique) return def._statique;
    const secs = def.sections;
    let cols = 0, rows = 0;
    secs.forEach(s => {
      const w = s.largeur || Math.max(...s.lignes.map(l => l.length));
      s.lignes.forEach((l, i) => { if (l.length !== w) throw new Error(`${def.id} · section « ${s.nom} », ligne ${i} : ${l.length} caractères au lieu de ${w}`); });
      s._x0 = cols; s._w = w; s._y0 = s.decalage || 0;
      cols += w; rows = Math.max(rows, s._y0 + s.lignes.length);
    });
    const tiles = new Uint8Array(cols * rows), secCol = new Int16Array(cols), specs = [];
    secs.forEach((s, si) => {
      for (let c = 0; c < s._w; c++) secCol[s._x0 + c] = si;
      s.lignes.forEach((l, r) => {
        for (let c = 0; c < l.length; c++) {
          const ch = l[c], X = s._x0 + c, Y = s._y0 + r;
          if (CAR_TUILE[ch] !== undefined) tiles[Y * cols + X] = CAR_TUILE[ch];
          else if (CAR_ENT[ch]) specs.push(Object.assign({}, CAR_ENT[ch], { x: X, y: Y, sec: si }));
          else throw new Error(`${def.id} · caractère inconnu « ${ch} » (section « ${s.nom} », ligne ${r}, colonne ${c})`);
        }
      });
      (s.objets || []).forEach(o => specs.push(Object.assign({}, o, { x: s._x0 + o.x, y: s._y0 + o.y, sec: si }, o.arene ? { arene: o.arene.map(c => c + s._x0) } : {})));
    });
    const st = { def, cols, rows, tiles, secCol, specs, W: cols * T, H: rows * T, sections: secs.map(s => ({ nom: s.nom, x0: s._x0 * T, x1: (s._x0 + s._w) * T })) };
    if (PF.NIVEAUX.includes(def)) cacherEclats(st);
    def._statique = st;
    return st;
  };

  /* Test Confins 2 (« ne pas cacher l'Éclat si ce n'est pas dans un mur ou un sol », « pas une fausse cachette visible ») :
     une seule fois, au chargement du niveau, chaque Éclat est rangé dans une VRAIE masse du décor, tout près de sa place :
     - déjà dans une case pleine (cachette dessinée à la main) : on n'y touche pas ;
     - dans une petite cavité fermée (16 cases au plus) : la cavité devient fausse paroi ;
     - sinon on cherche, dans l'air relié à sa place (8 pas au plus, puis 14), un mur épais où creuser une poche de 2 cases
       (sinon 1 case) à hauteur de Muski, ou à défaut un plafond épais ; ces cases deviennent de la fausse paroi de la même
       matière que le mur (roche → tuile 9, métal → tuile 11), ou un petit trou dans un sol épais tout proche (6 pas au plus) ;
     - en dernier recours (plateforme fine en l'air) : la plateforme gagne une rangée de sa matière par-dessous et l'Éclat
       est au bout de cette rangée (M1 : poutre de métal) ; au-dessus d'un sol de passage, un rocher de 3 × 2 cases de la matière du
       sol, avec l'entrée côté droit. Jamais de trou caché sur le chemin du robot (test.route) : tout le monde tomberait dedans.
       L'Éclat est déplacé au fond de la poche.
     De loin, la fausse paroi est dessinée exactement comme la vraie (pas de bord, pas de reflet) ; elle ne s'éclaircit
     qu'à moins de 2,2 cases de Muski. Le halo de l'Éclat caché ne déborde pas du mur. */
  function cacherEclats(st) {
    const { cols, rows, tiles } = st, dans = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows;
    const g = (x, y) => dans(x, y) ? tiles[y * cols + x] : -1, plein = (x, y) => { const c = g(x, y); return c === 1 || c === 2; };
    const faux = (x, y) => { const c = g(x, y); tiles[y * cols + x] = c === 2 ? 11 : 9; };
    const rates = [];
    const route = ((st.def.test && st.def.test.route) || []).filter(q => q.x != null).sort((a, b) => a.x - b.x);
    const surRoute = (x, y) => { // la ligne où l'on se tient sur le chemin du robot passe-t-elle ici ?
      for (let i = 0; i < route.length - 1; i++) { const a = route[i], b = route[i + 1]; if (x >= a.x && x <= b.x) { const ry = b.x === a.x ? a.y : a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x); return Math.abs(ry - y) <= 3; } }
      return false;
    };
    for (const o of st.specs) {
      if (o.type !== 'eclat') continue;
      const x0 = o.x, y0 = o.y, c0 = g(x0, y0);
      if (c0 === 9 || c0 === 11 || c0 === 1 || c0 === 2) { o.cache = true; continue; }
      // cavité fermée ?
      const vu = new Set([x0 + ',' + y0]), file = [[x0, y0]], zone = []; let ouvert = false;
      while (file.length) {
        const [x, y] = file.shift(); zone.push([x, y]); if (zone.length > 16) { ouvert = true; break; }
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + dx) + ',' + (y + dy); if (vu.has(k)) continue; vu.add(k); const c = g(x + dx, y + dy); if (c === 0 || c === 3) file.push([x + dx, y + dy]); }
      }
      if (!ouvert) {
        let m = 0; for (const [x, y] of zone) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = g(x + dx, y + dy); if (c === 2) m++; else if (c === 1) m--; }
        for (const [x, y] of zone) if (g(x, y) === 0) tiles[y * cols + x] = m > 0 ? 11 : 9;
        o.cache = true; continue;
      }
      let meilleur = null;
      for (const portee of [8, 14]) {
        const dist = new Map([[x0 + ',' + y0, 0]]), f2 = [[x0, y0]];
        while (f2.length) {
          const [x, y] = f2.shift(), d = dist.get(x + ',' + y);
          const debout = plein(x, y + 1) || g(x, y + 1) === 3;
          for (const dir of [-1, 1]) {
            const mur = k => plein(x + k * dir, y) && plein(x + k * dir, y - 1) && plein(x + k * dir, y + 1);
            let s = null;
            if (mur(1) && mur(2) && plein(x + 3 * dir, y) && dans(x + 3 * dir, y)) s = { score: d + (debout ? 0 : 3), poche: [[x + dir, y], [x + 2 * dir, y]] };
            else if (mur(1) && plein(x + 2 * dir, y) && dans(x + 2 * dir, y)) s = { score: d + 2 + (debout ? 0 : 3), poche: [[x + dir, y]] };
            if (s && (!meilleur || s.score < meilleur.score)) meilleur = s;
          }
          if (plein(x, y - 1) && plein(x - 1, y - 1) && plein(x + 1, y - 1) && plein(x, y - 2) && plein(x - 1, y - 2) && plein(x + 1, y - 2) && dans(x, y - 2)) {
            const s = { score: d + 5, poche: [[x, y - 1]] }; if (!meilleur || s.score < meilleur.score) meilleur = s;
          }
          if (d <= 6 && !surRoute(x, y) && [-1, 0, 1].every(k => plein(x + k, y + 1) && plein(x + k, y + 2)) && dans(x, y + 2)) { // dans un sol épais, hors du chemin : un petit trou caché
            const s = { score: d + 6, poche: [[x, y + 1]] }; if (!meilleur || s.score < meilleur.score) meilleur = s;
          }
          if (d >= portee) continue;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + dx) + ',' + (y + dy); if (dist.has(k)) continue; if (g(x + dx, y + dy) !== 0) continue; dist.set(k, d + 1); f2.push([x + dx, y + dy]); }
        }
        if (meilleur) break;
      }
      if (!meilleur) { // plateforme fine en l'air : elle gagne une rangée de la même matière par-dessous, l'Éclat au bout
        let px = -1, py = -1;
        for (let dy = 1; dy <= 3 && px < 0; dy++) if (plein(x0, y0 + dy) && !plein(x0, y0 + dy + 1)) { px = x0; py = y0 + dy; }
        if (px >= 0) {
          let a = px, b = px; while (plein(a - 1, py) && !plein(a - 1, py + 1)) a--; while (plein(b + 1, py) && !plein(b + 1, py + 1)) b++;
          const libre = x => g(x, py + 1) === 0 && g(x, py + 2) === 0 && g(x, py + 3) === 0;
          let ok = b - a >= 2; for (let x = a; x <= b && ok; x++) ok = libre(x);
          if (ok) {
            const mat = g(px, py) === 2 ? 2 : 1, bout = (px - a <= b - px) ? -1 : 1, x1 = bout < 0 ? a : b;
            for (let x = a; x <= b; x++) tiles[(py + 1) * cols + x] = mat;
            const poche = b - a >= 3 ? [[x1, py + 1], [x1 - bout, py + 1]] : [[x1, py + 1]];
            meilleur = { score: 99, poche, dalle: true };
          }
        }
      }
      if (!meilleur) { // au-dessus d'un sol de passage : un rocher de 3 × 2 cases posé sur ce sol, de sa matière ; on y entre par la droite (en revenant sur ses pas)
        let gy = -1; for (let dy = 1; dy <= 8 && gy < 0; dy++) if (plein(x0, y0 + dy) && plein(x0, y0 + dy + 1)) gy = y0 + dy;
        if (gy > 0) {
          const y = gy - 1, vide = [-1, 0, 1].every(k => g(x0 + k, y) === 0 && g(x0 + k, y - 1) === 0 && g(x0 + k, y - 2) === 0) && [-1, 0, 1].every(k => plein(x0 + k, gy)) && g(x0 + 2, y) === 0;
          if (vide) {
            const mat = g(x0, gy) === 2 ? 2 : 1;
            for (const [dx, dy] of [[-1, 0], [-1, -1], [0, -1], [1, -1], [0, 0], [1, 0]]) tiles[(y + dy) * cols + x0 + dx] = mat;
            meilleur = { score: 99, poche: [[x0 + 1, y], [x0, y]], rocher: true };
          }
        }
      }
      if (!meilleur) { rates.push(st.def.id + ' Éclat ' + o.n); continue; }
      for (const [x, y] of meilleur.poche) faux(x, y);
      const [px, py] = meilleur.poche[meilleur.poche.length - 1]; o.x = px; o.y = py; o.cache = true; o.cachette = meilleur.rocher ? 'rocher' : meilleur.dalle ? 'dalle' : meilleur.poche.length === 2 ? 'mur' : 'mur1';
    }
    if (rates.length) console.warn('Confins · Éclats pas cachés : ' + rates.join(', '));
  }

  /* ---------- Création d'une partie du niveau ---------- */
  /* Test Confins 1 (« plus d'ennemis, pareil pour toutes les maps ») : champ renfort du niveau { type, n (par section), vol }.
     Dans chaque section, sauf la dernière et celles qui ont un boss ou une grille d'arène,, jusqu'à n ennemis de plus, posés sans hasard sur un sol plat d'au moins
     5 cases, loin des bornes, du départ, de la balise, des Éclats, des panneaux et des autres ennemis (12 cases entre deux renforts). */
  function renfort(W, def) {
    const R0 = def.renfort; if (!R0) return;
    const cols = W.s.cols, rows = W.s.rows, t = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? 1 : tuile(W, x, y), dur = c => c === 1 || c === 2;
    const evite = W.ents.filter(e => e.ennemi || /^(borne|balise|portail|eclat|panneau|socle|grille|bonus)$/.test(e.type) || e.boss).map(e => [(e.x + e.w / 2) / T, (e.y + e.h / 2) / T]);
    evite.push([W.p.x / T, W.p.y / T]);
    const BOSS = /^(gardien|oeil|m3ver|m4forge|reine|intendant|autre|grille)$/;
    const route = ((def.test && def.test.route) || []).filter(q => q.x != null).sort((a, b) => a.x - b.x);
    const routeY = x => { // ligne du chemin à cette colonne (interpolée entre deux points de passage)
      if (!route.length) return null;
      for (let i = 0; i < route.length - 1; i++) { const a = route[i], b = route[i + 1]; if (x >= a.x && x <= b.x) return b.x === a.x ? a.y : a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x); }
      return null;
    };
    const arenes = W.ents.filter(e => e.boss || BOSS.test(e.type)).map(e => (e.ax0 != null ? e.ax0 : e.x) / T); // un ennemi qui suit Muski ne doit pas entrer avec lui dans l'arène
    W.s.sections.forEach((s, si) => {
      if (si === W.s.sections.length - 1 || W.ents.some(e => e.sec === si && (e.boss || BOSS.test(e.type)))) return; // ni la section du boss, ni la dernière
      const c0 = Math.floor(s.x0 / T) + 6, c1 = Math.floor(s.x1 / T) - 6; let pose = 0, dernier = -99;
      for (let x = c0; x <= c1 && pose < (R0.n || 2); x++) {
        if (x - dernier < 12 || arenes.some(a => x > a - 30 && x < a + 40)) continue;
        // test Confins 2 (« les robots ont un toit entre eux et moi ») : la surface retenue est celle qui est le plus près du chemin
        // du robot de test (test.route du niveau), à 6 cases au plus ; jamais un toit au-dessus du passage
        const ry = routeY(x); if (ry == null) continue;
        let yb = -1;
        for (let y = 2; y < rows - 1; y++) {
          let ok = true;
          for (let dx = -2; dx <= 2 && ok; dx++) ok = t(x + dx, y) === 0 && t(x + dx, y - 1) === 0 && dur(t(x + dx, y + 1));
          if (!ok || Math.abs(y - ry) > 6) continue;
          if (evite.some(([ex, ey]) => Math.abs(ex - x) < 7 && Math.abs(ey - y) < 6)) continue;
          if (yb < 0 || Math.abs(y - ry) < Math.abs(yb - ry)) yb = y;
        }
        if (yb >= 0) { const y = yb; ajoute(W, { type: R0.type, x, y: R0.vol ? y - 3 : y, sec: si, renfort: true }); evite.push([x, y]); dernier = x; pose++; }
      }
    });
  }
  PF.creerMonde = function (def, opt = {}) {
    const s = PF.charger(def);
    const W = {
      dejaEclats: opt.dejaEclats || null,
      s, t: 0, n: 0, fini: false, chrono: true, PH: PF.physique(def),
      couleur: def.couleurDepart || 0, portes: {}, mod: {}, croule: {}, fantome: {},
      ents: [], id: 0,
      st: { degats: 0, morts: 0, eclats: [0, 0, 0], ennemis: 0 },
      amb: { tempete: 0, cible: 0, vent: 0, rafale: 0 },
      arene: null, ev: [], inPrev: {}, sec: -1, pilote: null
    };
    const dep = s.specs.find(o => o.type === 'depart') || { x: 2, y: 2 };
    W.p = nouveauJoueur(dep.x * T + T / 2, (dep.y + 1) * T);
    W.cp = { x: dep.x * T + T / 2, y: (dep.y + 1) * T, id: 'depart' };
    if (PF.MOD.portail && PF.NIVEAUX.includes(def) && !def.sansPortail) ajoute(W, { type: 'portail', x: dep.x, y: dep.y }); // la balise d'arrivée, derrière Muski
    s.specs.forEach(o => { if (o.type !== 'depart') ajoute(W, o); });
    // les plateformes bougent avant le joueur (il est porté) : on les range en tête
    W.ents.sort((a, b) => (b.type === 'plateforme') - (a.type === 'plateforme'));
    if (PF.NIVEAUX.includes(def)) renfort(W, def);
    return W;
  };
  function nouveauJoueur(cx, bas) {
    return {
      x: cx - PH.w / 2, y: bas - PH.h, w: PH.w, h: PH.h, vx: 0, vy: 0, py: bas - PH.h, face: 1,
      sol: false, coyote: 0, tampon: 0, saute: false, coupe: false, plat: null, descend: 0,
      invul: 0, mort: 0, bouclier: false, pouvoir: null,
      pw: { vitesse: 0 }, dashT: 0, dashCd: 0, dashAir: true, tirCd: 0, chute: 0
    };
  }
  function ajoute(W, o) {
    const M = PF.MOD[o.type];
    if (!M) throw new Error('Objet inconnu : ' + o.type);
    const e = Object.assign({ id: ++W.id, type: o.type, w: T, h: T, mort: false }, o);
    e.x = o.x * T; e.y = o.y * T; // coin haut-gauche de la tuile ; le module recale selon sa taille
    if (M.cree) M.cree(e, W, o);
    W.ents.push(e);
    return e;
  }
  PF.ajoute = (W, type, props) => { // pour les modules (tirs, ondes…) : coordonnées en pixels
    const M = PF.MOD[type], e = Object.assign({ id: ++W.id, type, w: 8, h: 8, mort: false }, props);
    if (M.cree && !props._px) M.cree(e, W, props);
    W.ents.push(e); return e;
  };

  /* ---------- Tuiles : solidité ---------- */
  const tuile = (W, cx, cy) => { const i = cy * W.s.cols + cx, m = W.mod[i]; return m === undefined ? W.s.tiles[i] : m; };
  PF.tuile = (W, cx, cy) => (cx < 0 || cy < 0 || cx >= W.s.cols || cy >= W.s.rows) ? 0 : tuile(W, cx, cy);
  const solide = PF.solide = (W, cx, cy) => {
    if (cx < 0 || cx >= W.s.cols) return true;  // bords du niveau
    if (cy < 0 || cy >= W.s.rows) return false;
    const i = cy * W.s.cols + cx, m = W.mod[i], c = m === undefined ? W.s.tiles[i] : m;
    switch (c) {
      case 1: case 2: return true;
      case 5: { const k = W.croule[i]; return !(k && k.e === 'tombe'); }
      case 6: return W.couleur === 0 && !W.fantome[i];
      case 7: return W.couleur === 1 && !W.fantome[i];
      case 8: return !W.portes[W.s.secCol[cx]];
      default: return false;
    }
  };
  const passerelle = (W, cx, cy) => cx >= 0 && cy >= 0 && cx < W.s.cols && cy < W.s.rows && tuile(W, cx, cy) === 3;

  /* Déplacement d'un corps {x, y, w, h} contre les tuiles ; renvoie -1 / 1 si un mur ou un sol arrête. */
  PF.bougerX = function (W, b, dx) {
    if (!dx) return 0;
    b.x += dx;
    const y0 = Math.floor(b.y / T), y1 = Math.floor((b.y + b.h - 0.01) / T);
    if (dx > 0) { const cx = Math.floor((b.x + b.w - 0.01) / T); for (let cy = y0; cy <= y1; cy++) if (solide(W, cx, cy)) { b.x = cx * T - b.w; return 1; } }
    else { const cx = Math.floor(b.x / T); for (let cy = y0; cy <= y1; cy++) if (solide(W, cx, cy)) { b.x = (cx + 1) * T; return -1; } }
    return 0;
  };
  PF.bougerY = function (W, b, dy, avecPasserelles = true) {
    if (!dy) return 0;
    const bas0 = b.y + b.h;
    b.y += dy;
    const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - 0.01) / T);
    if (dy > 0) {
      const cy = Math.floor((b.y + b.h - 0.01) / T);
      for (let cx = x0; cx <= x1; cx++) {
        if (solide(W, cx, cy) || (avecPasserelles && !(b.descend > 0) && passerelle(W, cx, cy) && bas0 <= cy * T + 0.5)) { b.y = cy * T - b.h; return 1; }
      }
    } else {
      const cy = Math.floor(b.y / T);
      for (let cx = x0; cx <= x1; cx++) if (solide(W, cx, cy)) { b.y = (cy + 1) * T; return -1; }
    }
    return 0;
  };
  PF.solideSous = (W, x, y) => { const cx = Math.floor(x / T), cy = Math.floor(y / T); return solide(W, cx, cy) || passerelle(W, cx, cy); };
  const chev = PF.chev = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const appr = (v, c, d) => v < c ? Math.min(c, v + d) : Math.max(c, v - d);
  const ev = PF.ev = (W, k, o) => { W.ev.push(Object.assign({ k }, o)); };

  /* ---------- Dégâts, mort, retour à la borne ---------- */
  PF.blesser = function (W, depuisX) {
    const p = W.p;
    if (p.invul > 0 || p.mort > 0 || W.fini || W.pilote) return false;
    const dir = (p.x + p.w / 2) < depuisX ? -1 : 1;
    p.vx = dir * 230; p.vy = -430; p.saute = false; p.coupe = false; p.dashT = 0; p.plat = null;
    if (p.bouclier) { p.bouclier = false; p.invul = 1.0; ev(W, 'bouclier', { x: p.x + p.w / 2, y: p.y + p.h / 2 }); return true; }
    W.st.degats++;
    ev(W, 'aie', { x: p.x + p.w / 2, y: p.y + p.h / 2 });
    mourir(W);
    return true;
  };
  function mourir(W, vide) {
    const p = W.p;
    p.mort = vide ? 0.7 : 1.1; p.vx = 0; p.vy = vide ? 0 : -520; W.st.morts++;
    ev(W, 'mort', { x: p.x + p.w / 2, y: p.y + p.h / 2, vide: !!vide });
  }
  function reapparaitre(W) {
    const p = W.p, pouvoir = p.pouvoir;
    // test V1 : le pouvoir lâche tout avant le retour (corde, élan du grappin, aimant…) ; sinon l'élan d'avant restait et
    // Muski partait à travers les murs, la caméra avec lui
    const P = PF.POUVOIR[pouvoir]; if (P && P.quitte) P.quitte(W, p);
    Object.assign(p, nouveauJoueur(W.cp.x, W.cp.y));
    p.pouvoir = pouvoir; p.invul = 1.0; // le pouvoir reste ; le blindage et le Turbo sont perdus
    W.croule = {}; W.fantome = {};
    W.ents.forEach(e => { const M = PF.MOD[e.type]; if (M.reapparition) M.reapparition(e, W); });
    W.ents = W.ents.filter(e => !e.ephemere);
    ev(W, 'reapparition', { x: W.cp.x, y: W.cp.y });
  }
  PF.contactEnnemi = function (W, e, opts = {}) { // 0 rien · 1 le joueur est touché · 2 l'ennemi est écrasé
    const p = W.p;
    if (p.mort > 0 || !chev(p, e)) return 0;
    if (opts.ecrasable !== false && p.vy > 0 && p.py + p.h <= e.y + Math.max(10, e.h * 0.4)) {
      p.vy = -(W.inPrev.saut ? W.PH.rebondTenu : W.PH.rebond); p.saute = !!W.inPrev.saut; p.coupe = false; p.dashAir = true; p.y = e.y - p.h;
      return 2;
    }
    if (opts.degats === false) return 0;
    PF.blesser(W, e.x + e.w / 2);
    return 1;
  };
  /* Poussée horizontale (primitive des pouvoirs) : vole tout droit W.PH.dashT secondes à W.PH.dashV,
     une seule fois par saut (rechargée au sol). Renvoie false si elle n'est pas disponible. */
  PF.pousser = (W, p, dir) => {
    if (p.dashCd > 0 || p.dashT > 0 || !(p.sol || p.dashAir)) return false;
    if (dir) p.face = dir;
    p.dashT = W.PH.dashT; p.dashCd = W.PH.dashCd + W.PH.dashT; p.vy = 0; p.plat = null; p.saute = false; p.coupe = false;
    if (!p.sol) p.dashAir = false;
    ev(W, 'dash', { x: p.x + p.w / 2, y: p.y + p.h / 2, dir: p.face });
    return true;
  };
  PF.tuer = (W, e, o = {}) => { e.mort = true; W.st.ennemis++; ev(W, 'boum', { x: e.x + e.w / 2, y: e.y + e.h / 2, ecrase: !!o.ecrase, type: e.type }); };

  /* ---------- Zones : gravité faible, souffle (courant ascendant) ---------- */
  function effetsZones(W, p) {
    const z = { g: 1, chute: 1, ay: 0 };
    for (const e of W.ents) {
      if (e.type !== 'zone' || !chev(p, e)) continue;
      if (e.effet === 'gravite') { z.g *= e.valeur; z.chute *= Math.sqrt(e.valeur) * 0.6; }
      else if (e.effet === 'souffle' && PF.MOD.zone.actif(e, W)) z.ay -= e.force * Math.min(1, (p.y + p.h - e.y) / (T * 2.5));
    }
    return z;
  }

  /* ---------- Le joueur ---------- */
  function pasJoueur(W, inp, dt) {
    const p = W.p, ancienne = p.plat;
    p.py = p.y;
    if (p.mort > 0) {
      p.mort -= dt;
      if (p.vy) { p.vy += W.PH.gChute * dt; p.y += p.vy * dt; }
      if (p.mort <= 0) reapparaitre(W);
      return;
    }
    const pv = W.inPrev, appuiSaut = inp.saut && !pv.saut, appuiPouvoir = inp.pouvoir && !pv.pouvoir;
    const P = p.pouvoir && PF.POUVOIR[p.pouvoir]; // le pouvoir tenu (module de pouvoirs.js)
    p.invul = Math.max(0, p.invul - dt); p.dashCd = Math.max(0, p.dashCd - dt); p.tirCd = Math.max(0, p.tirCd - dt); p.descend = Math.max(0, p.descend - dt);
    for (const k in p.pw) if (p.pw[k] > 0) { p.pw[k] -= dt; if (p.pw[k] <= 0) { p.pw[k] = 0; ev(W, 'finPouvoir', { quoi: k }); } }
    const z = effetsZones(W, p);
    const dir = (inp.d ? 1 : 0) - (inp.g ? 1 : 0), vmax = inp.vmax || (p.pw.vitesse > 0 ? W.PH.runVite : W.PH.run);
    // horizontal
    if (p.dashT > 0) {
      p.dashT -= dt; p.vx = p.face * W.PH.dashV; p.vy = 0;
      if (p.dashT <= 0) p.vx = p.face * Math.max(vmax, Math.abs(p.vx) * 0.6);
    } else if (dir) {
      p.face = dir;
      const acc = p.sol ? W.PH.accSol : W.PH.accAir;
      p.vx = appr(p.vx, dir * vmax, (p.vx * dir < 0 ? acc * 1.7 : Math.abs(p.vx) > vmax ? W.PH.decAir : acc) * dt);
    } else p.vx = appr(p.vx, 0, (p.sol ? W.PH.decSol : W.PH.decAir) * dt);
    // saut (coyote time + mémoire du saut), descente des passerelles (↓ + saut)
    if (p.sol) { p.coyote = W.PH.coyote; p.dashAir = true; } else p.coyote -= dt;
    if (appuiSaut) p.tampon = W.PH.tampon; else p.tampon -= dt;
    if (p.tampon > 0 && p.sol && inp.b && surPasserelle(W, p)) { p.descend = 0.25; p.tampon = 0; p.sol = false; p.plat = null; p.y += 1; }
    else if (p.tampon > 0 && p.coyote > 0 && p.dashT <= 0) {
      p.vy = -W.PH.saut; p.sol = false; p.coyote = 0; p.tampon = 0; p.saute = true; p.coupe = false; p.plat = null;
      ev(W, 'saut', { x: p.x + p.w / 2, y: p.y + p.h });
    }
    if (!inp.saut && p.saute && p.vy < 0) { p.saute = false; p.coupe = true; }
    // pouvoir : chaque frame (maj) puis à l'appui sur Espace (appui), avant la gravité
    if (P && P.maj) P.maj(W, p, inp, dt);
    if (appuiPouvoir && P && P.appui) P.appui(W, p, { dir, inp });
    // gravité
    if (p.dashT <= 0) {
      const g = p.vy < 0 ? (p.saute ? W.PH.gMontee : p.coupe ? W.PH.gCoupe : W.PH.gChute) : W.PH.gChute;
      p.vy += (g * z.g + z.ay) * dt;
      p.vy = Math.min(p.vy, W.PH.chuteMax * z.chute);
      if (z.ay < 0) p.vy = Math.max(p.vy, -430);
    }
    // déplacement (le vent de la tempête pousse tout le monde, sauf pendant une poussée du réacteur)
    const vent = p.dashT > 0 ? 0 : W.amb.vent;
    const solAvant = p.sol, vyAvant = p.vy, MV = W.s.def.deplacement; // champ facultatif du niveau (M6 : gravité qui tourne, voir mondes/m6.js)
    let hy;
    if (MV) { const h = MV(W, p, (p.vx + vent) * dt, p.vy * dt); if (h[0]) p.vx = 0; hy = h[1]; }
    else { if (PF.bougerX(W, p, (p.vx + vent) * dt)) p.vx = 0; hy = PF.bougerY(W, p, p.vy * dt); }
    p.sol = false;
    if (hy === 1) { p.sol = true; p.vy = 0; p.plat = null; p.coupe = false; }
    else if (hy === -1) { p.vy = Math.max(0, p.vy); p.saute = false; }
    if (!p.sol && p.vy >= 0) { const pl = surPlateforme(W, p, ancienne); if (pl) { p.sol = true; p.vy = 0; p.plat = pl; p.coupe = false; } }
    if (p.sol && !solAvant && vyAvant > 300) ev(W, 'atterrit', { x: p.x + p.w / 2, y: p.y + p.h, v: vyAvant });
    if (!p.sol) p.plat = null;
    // tuiles qui s'effondrent sous les pieds
    if (p.sol && !p.plat) {
      const cy = Math.floor((p.y + p.h + 1) / T);
      for (let cx = Math.floor(p.x / T); cx <= Math.floor((p.x + p.w - 0.01) / T); cx++) {
        if (PF.tuile(W, cx, cy) === TU.croule) { const i = cy * W.s.cols + cx; if (!W.croule[i]) { W.croule[i] = { e: 'tremble', t: 0.42 }; ev(W, 'craque', { x: cx * T + T / 2, y: cy * T }); } }
      }
    }
  }
  function surPasserelle(W, p) { const cy = Math.floor((p.y + p.h + 1) / T); for (let cx = Math.floor(p.x / T); cx <= Math.floor((p.x + p.w - 0.01) / T); cx++) if (passerelle(W, cx, cy) && !solide(W, cx, cy)) return true; return false; }
  function surPlateforme(W, p, ancienne) {
    const bas = p.y + p.h, bas0 = p.py + p.h;
    for (const e of W.ents) {
      if (e.type !== 'plateforme' || p.x >= e.x + e.w || p.x + p.w <= e.x) continue;
      if (bas >= e.y && (e === ancienne || bas0 <= e.y - e.ddy + 1)) { p.y = e.y - p.h; return e; }
    }
    return null;
  }

  /* ---------- Un pas de monde ---------- */
  PF.pas = function (W, inp) {
    const dt = DT, p = W.p;
    if (W.pilote) inp = W.pilote(W) || {};   // séquence scriptée : la cinématique tient les commandes
    else if (W.s.def.commandes) inp = W.s.def.commandes(W, inp) || inp; // champ facultatif du niveau : commandes retouchées (M7 : gauche et droite échangées), renvoie une copie
    if (W.chrono && !W.fini) W.t += dt;
    W.n++;
    // 1. plateformes mobiles (elles portent le joueur)
    for (const e of W.ents) { if (e.type !== 'plateforme') break; PF.MOD.plateforme.maj(e, W, dt); }
    if (p.plat && p.mort <= 0) { PF.bougerX(W, p, p.plat.ddx); p.y = p.plat.y - p.h; }
    // 2. joueur
    if (!W.fini || W.pilote) pasJoueur(W, inp, dt);
    // 3. objets
    const ents = W.ents;
    for (let i = 0; i < ents.length; i++) { const e = ents[i]; if (e.mort || e.type === 'plateforme') continue; const M = PF.MOD[e.type]; if (M.maj) M.maj(e, W, dt); }
    if (W.n % 30 === 0 || ents.some(e => e.mort)) W.ents = ents.filter(e => !e.mort);
    // 4. tuiles vivantes
    for (const i in W.croule) {
      const k = W.croule[i]; k.t -= dt;
      if (k.t > 0) continue;
      if (k.e === 'tremble') { k.e = 'tombe'; k.t = 3.6; ev(W, 'croule', { i: +i }); }
      else if (!chevTuile(W, p, +i)) delete W.croule[i];
      else k.t = 0.1;
    }
    for (const i in W.fantome) if (!chevTuile(W, p, +i)) delete W.fantome[i];
    // 5. dangers : pics, vide
    if (p.mort <= 0 && !W.fini) {
      if (p.invul <= 0) {
        const x0 = Math.floor((p.x + 3) / T), x1 = Math.floor((p.x + p.w - 3) / T), y0 = Math.floor((p.y + 3) / T), y1 = Math.floor((p.y + p.h - 1) / T);
        for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
          const c = PF.tuile(W, cx, cy);
          if ((c === TU.pics && p.y + p.h > cy * T + 17) || (c === TU.picsHaut && p.y < cy * T + 14)) { if (PF.blesser(W, p.x + p.w / 2 + p.face * 10) && c === TU.pics) p.vy = -560; }
        }
      }
      if (p.y > W.s.H + 48) { // chute dans le vide : retour à la borne (compte comme un coup ; le blindage n'y peut rien)
        if (!W.pilote) W.st.degats++;
        p.bouclier = false;
        mourir(W, true);
      }
    }
    // 6. section courante (bandeau), ambiance (tempête, rafales)
    const sx = W.s.secCol[Math.max(0, Math.min(W.s.cols - 1, Math.floor((p.x + p.w / 2) / T)))];
    if (sx !== W.sec) { if (W.sec >= 0 || sx === 0) ev(W, 'section', { n: sx }); W.sec = sx; }
    const A = W.amb;
    A.tempete = appr(A.tempete, A.cible, dt / 2.5);
    let ventCible = 0;
    if (A.tempete > 0.5) {
      const ph = (W.n * DT + 1.3) % 4.6;   // rafale 1,5 s toutes les 4,6 s, annoncée par un sifflement
      if (ph > 2.6 && ph - dt <= 2.6) ev(W, 'rafale');
      if (ph > 3.1) ventCible = -W.PH.vent;
      A.rafale = ph > 3.1 ? 1 : ph > 2.6 ? (ph - 2.6) / 0.5 : 0;
    } else A.rafale = 0;
    A.vent = appr(A.vent, ventCible, 600 * dt);
    W.inPrev = inp;
  };
  function chevTuile(W, p, i) { const cx = i % W.s.cols, cy = Math.floor(i / W.s.cols); return p.x < (cx + 1) * T && p.x + p.w > cx * T && p.y < (cy + 1) * T && p.y + p.h > cy * T; }
  PF.chevTuile = chevTuile;
  /* Interrupteur rouge / bleu : les blocs qui apparaîtraient sur le joueur restent traversables tant qu'il est dedans. */
  PF.basculer = function (W) {
    W.couleur = 1 - W.couleur;
    const p = W.p, x0 = Math.floor(p.x / T), x1 = Math.floor((p.x + p.w) / T), y0 = Math.floor(p.y / T), y1 = Math.floor((p.y + p.h) / T);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { const c = PF.tuile(W, cx, cy); if ((c === TU.rouge || c === TU.bleu) && chevTuile(W, p, cy * W.s.cols + cx)) W.fantome[cy * W.s.cols + cx] = 1; }
  };
  PF.borne = function (W, e) { // borne : nouveau point de retour
    if (W.cp.id === e.id) return;
    W.cp = { x: e.x + e.w / 2, y: e.y + e.h, id: e.id };
    W.ents.forEach(o => { if (o.type === 'borne') o.actif = o === e; });
    ev(W, 'borne', { x: e.x + e.w / 2, y: e.y });
  };
  /* Copie d'un monde (pour le robot de test) : la partie statique est partagée. */
  PF.copie = function (W) { const { s, pilote, ...d } = W; const c = structuredClone(d); c.s = s; c.pilote = pilote; return c; };
})(window.F);
