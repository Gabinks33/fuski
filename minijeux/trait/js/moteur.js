/* Le trait de Muski · moteur et règles d'une partie.
   Partagé par le jeu (jeu.js) et la page de test (test.html) : une solution
   qui passe au test passe aussi en jeu, au pas de calcul près.

   Physique : Muski est un disque rigide (masse, rotation, frottement).
   Le décor et les traits sont des segments fixes ; un trait a une épaisseur.
   Pas fixe de 1/240 s : le résultat ne dépend pas de la vitesse de l'écran. */
'use strict';
(function () {
  const PH = {
    W: 960, H: 540,
    g: 900,           // gravité (px/s²)
    dt: 1 / 240,      // pas de calcul
    iter: 8,          // itérations du solveur de contacts
    slop: 0.3,        // pénétration tolérée (px)
    push: 0.4,        // part de pénétration corrigée par pas
    inkR: 5,          // demi-épaisseur d'un trait
    inkStep: 5,       // un point de trait tous les 5 px (= 5 d'encre)
    muskiR: 18,
    eclatR: 12,
    baliseR: 24,
    stuckV: 8,        // en dessous : Muski est considéré immobile
    stuckT: 2         // secondes immobile avant le message « bloqué »
  };

  // Matières : frottement (mu) et rebond (e)
  const MAT = {
    roche: { mu: 0.6, e: 0 },
    encre: { mu: 0.6, e: 0 },
    cristal: { mu: 0.15, e: 0.75 },   // décor d'Opaline : rebondit au lieu de freiner
    sable: { mu: 0.9, e: 0, frein: 3.2 }, // sable mou d'Ocre : Muski s'y enfonce, il perd vite sa vitesse
    glace: { mu: 0, e: 0 },            // glace de Givre (décor et encre) : Muski glisse sans rouler, il garde toute sa vitesse
    soufre: { mu: 0.9, e: 0, elan: 1500 }, // plaque de soufre de Brasier : elle pousse Muski dans le sens où il roule
    ressort: { mu: 0.3, e: 0.92 }     // encre ressort : plus Muski arrive vite, plus il repart haut. (Un élan minimum,
                                      // essayé après le test du monde 2, a été retiré : un petit ressort sous la trappe
                                      // devenait un canon qui finissait les niveaux en une seule droite.)
  };
  // Les encres : matière et coût par point de trait (×1,5 pour le ressort)
  const ENCRES = {
    normale: { mat: 'encre', cout: 1 },
    ressort: { mat: 'ressort', cout: 1.5 },
    glace: { mat: 'glace', cout: 1 },        // Givre : Muski y glisse sans frottement
    refractaire: { mat: 'encre', cout: 2 }   // Brasier : comme la craie, mais ne fond pas dans les zones chaudes
  };

  const cross = (ax, ay, bx, by) => ax * by - ay * bx;

  function closestOnSeg(px, py, s) {
    const dx = s.bx - s.ax, dy = s.by - s.ay;
    const L = dx * dx + dy * dy;
    let t = L ? ((px - s.ax) * dx + (py - s.ay) * dy) / L : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return { x: s.ax + dx * t, y: s.ay + dy * t };
  }

  function insidePoly(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  function polySegs(poly, mat) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      out.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], r: 0, mat: MAT[mat] });
    }
    return out;
  }

  function makeMuski(x, y) {
    const r = PH.muskiR, m = Math.PI * r * r;
    return { x, y, a: 0, vx: 0, vy: 0, w: 0, r, invM: 1 / m, invI: 1 / (0.5 * m * r * r), frozen: true };
  }

  // Une épave d'Ocre : un vieux réservoir rond, creux (plus léger que plein), que Muski peut pousser.
  // { x, y, r, dens } ; dens = densité par rapport à Muski (0,25 par défaut : un réservoir vide).
  function makeEpave(e) {
    const b = makeMuski(e.x, e.y), k = e.dens || 0.25, m = Math.PI * e.r * e.r * k;
    b.r = e.r; b.invM = 1 / m; b.invI = 1 / (0.5 * m * e.r * e.r);
    return b;
  }

  // Choc entre deux disques (Muski et une épave, ou deux épaves). Renvoie la force du choc (px/s).
  function collDisques(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), rr = a.r + b.r;
    if (d >= rr || d < 1e-6) return 0;
    const nx = dx / d, ny = dy / d, im = a.invM + b.invM;
    const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    let choc = 0;
    if (vn < 0) {
      const j = -(1 + (vn < -60 ? 0.15 : 0)) * vn / im;
      a.vx -= j * nx * a.invM; a.vy -= j * ny * a.invM;
      b.vx += j * nx * b.invM; b.vy += j * ny * b.invM;
      choc = -vn;
    }
    const k = Math.max(0, rr - d - PH.slop) * 0.8 / im;
    a.x -= nx * k * a.invM; a.y -= ny * k * a.invM;
    b.x += nx * k * b.invM; b.y += ny * k * b.invM;
    return choc;
  }

  // Le vent d'Ocre. { zone: [x0, y0, x1, y1], ax, ay, mode, periode, part, abri }
  //   mode « fixe » : souffle tout le temps ; « tourne » : change de sens toutes les « periode » secondes ;
  //   « rafales » : souffle seulement pendant la dernière part « part » de chaque période (le sable se lève juste avant).
  //   Le temps est celui du lâcher : le trajet choisi règle le moment du passage (comme le rayon de l'Œil).
  //   abri : la roche et la craie arrêtent ce vent (une voûte dessinée protège Muski).
  //   Courant d'air (soufflerie) : { vx, vy, k } au lieu de { ax, ay } : Muski tend vers la vitesse (vx, vy) du courant,
  //   avec la force k ; il monte sans s'emballer.
  function facteurVent(v, t) {
    if (v.mode === 'tourne') return Math.floor(t / v.periode) % 2 ? -1 : 1;
    if (v.mode === 'rafales') { const ph = ((t % v.periode) + v.periode) % v.periode / v.periode; return ph >= 1 - v.part ? 1 : 0; }
    return 1;
  }
  // Muski est-il à l'abri ? On regarde d'où vient le vent, jusqu'au bord de la zone : un trait ou de la roche coupe le vent.
  function abrite(m, v, segs) {
    const wx = v.k ? v.vx : v.ax, wy = v.k ? v.vy : v.ay;
    const n = Math.hypot(wx, wy) || 1, ux = -wx / n, uy = -wy / n, z = v.zone;
    let L = 600;
    if (ux > 0) L = Math.min(L, (z[2] - m.x) / ux); else if (ux < 0) L = Math.min(L, (z[0] - m.x) / ux);
    if (uy > 0) L = Math.min(L, (z[3] - m.y) / uy); else if (uy < 0) L = Math.min(L, (z[1] - m.y) / uy);
    const bx = m.x + ux * L, by = m.y + uy * L;
    const x0 = Math.min(m.x, bx) - 6, x1 = Math.max(m.x, bx) + 6, y0 = Math.min(m.y, by) - 6, y1 = Math.max(m.y, by) + 6;
    for (const s of segs) {
      if (Math.max(s.ax, s.bx) < x0 || Math.min(s.ax, s.bx) > x1 || Math.max(s.ay, s.by) < y0 || Math.min(s.ay, s.by) > y1) continue;
      const d1 = cross(bx - m.x, by - m.y, s.ax - m.x, s.ay - m.y), d2 = cross(bx - m.x, by - m.y, s.bx - m.x, s.by - m.y);
      const d3 = cross(s.bx - s.ax, s.by - s.ay, m.x - s.ax, m.y - s.ay), d4 = cross(s.bx - s.ax, s.by - s.ay, bx - s.ax, by - s.ay);
      if ((d1 > 0) !== (d2 > 0) && (d3 > 0) !== (d4 > 0)) return true;
    }
    return false;
  }

  // La lave qui monte (Brasier) : { y0, y1, v, delai } ; hauteur de la surface au temps t du lâcher
  function hauteurLave(M, t) { return Math.max(M.y1, M.y0 - M.v * Math.max(0, t - (M.delai || 0))); }
  // La pluie de cendres (Brasier) : des pierres tombent en colonnes, à rythme fixe depuis le lâcher.
  // { x, y0, v, periode, t0, r } ; stop = hauteur où la première roche ou le premier trait l'arrête. Renvoie les hauteurs des pierres en vol.
  function pierres(c, t, stop) {
    const out = [];
    for (let y = c.y0 + c.v * ((((t - (c.t0 || 0)) % c.periode) + c.periode) % c.periode); y < stop; y += c.v * c.periode) out.push(y);
    return out;
  }

  // Une stalactite (Givre) : { x, y, l, zone, delai } ; y = la pointe, l = la longueur. Elle se décroche « delai » s après que
  // Muski est passé à moins de « zone » px de son aplomb (et plus bas qu'elle). Hauteur de la pointe, dt s après ce passage :
  function pointe(c, dt) { const u = Math.max(0, dt - (c.delai == null ? 0.12 : c.delai)); return c.y + 0.5 * 1100 * u * u; }

  // Un astre (Colosse) : { x, y, r, R, f, brulant, trou, orb } ; r = rayon du sol, R = rayon du halo, f = force (px/s²).
  // Dans le halo, « le bas » est vers l'astre : il remplace la gravité du niveau (passage doux sur le dernier quart du halo).
  // orb : { x, y, ray, per, ph } : l'astre tourne autour d'un point (per < 0 : dans l'autre sens). brulant, trou : le toucher est perdu.
  function posAstre(a, t) {
    if (!a.orb) return { x: a.x, y: a.y, vx: 0, vy: 0 };
    const o = a.orb, w = 2 * Math.PI / o.per, u = (o.ph || 0) + w * t;
    return { x: o.x + Math.cos(u) * o.ray, y: o.y + Math.sin(u) * o.ray, vx: -Math.sin(u) * o.ray * w, vy: Math.cos(u) * o.ray * w };
  }
  // L'angle du « bas » (Colosse) : { a, periode, delai } ; 0 = vers le bas, positif = vers la droite. Il penche jusqu'à « a » degrés, puis revient.
  function angleBas(T, t) { return T.a * Math.PI / 180 * (0.5 - 0.5 * Math.cos(2 * Math.PI * Math.max(0, t - (T.delai || 0)) / T.periode)); }
  // Un anneau de débris (Colosse) : { x, y, ray, r, per, n, vides: [k], ph } ; n places, celles de « vides » sont libres. Positions au temps t.
  function debris(A, t) {
    const out = [];
    for (let k = 0; k < A.n; k++) { if ((A.vides || []).includes(k)) continue; const u = (A.ph || 0) + 2 * Math.PI * (t / A.per + k / A.n); out.push({ x: A.x + Math.cos(u) * A.ray, y: A.y + Math.sin(u) * A.ray }); }
    return out;
  }

  // Un pas de physique pour Muski. Renvoie le plus gros choc (variation de vitesse, px/s).
  // ext : force en plus (vent d'Ocre), en px/s². m.touche : segments du sable qui s'effondre touchés à ce pas.
  function stepMuski(m, segs, g, ext) {
    if (m.frozen) return 0;
    const dt = PH.dt;
    m.vy += (g || PH.g) * dt;
    if (ext) { m.vx += ext.ax * dt; m.vy += ext.ay * dt; }
    const cs = [];
    let frein = 0, elan = 0;
    if (m.touche) m.touche.length = 0;
    if (m.chauds) m.chauds.length = 0;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i], rr = m.r + s.r;
      if (m.x + rr < (s.ax < s.bx ? s.ax : s.bx) || m.x - rr > (s.ax > s.bx ? s.ax : s.bx) ||
          m.y + rr < (s.ay < s.by ? s.ay : s.by) || m.y - rr > (s.ay > s.by ? s.ay : s.by)) continue;
      const q = closestOnSeg(m.x, m.y, s);
      const dx = m.x - q.x, dy = m.y - q.y, d = Math.hypot(dx, dy);
      if (d < rr + 1.5) {
        if (s.mat.frein && s.mat.frein > frein) frein = s.mat.frein;
        if (s.mat.elan) elan = s.mat.elan;
        if (s.eff != null && m.touche) m.touche.push(s.eff);
        if (s.ch != null && m.chauds) m.chauds.push(s.ch);
      }
      if (d < rr && d > 1e-6) {
        const nx = dx / d, ny = dy / d;
        const rax = -nx * m.r, ray = -ny * m.r;
        const tx = -ny, ty = nx;
        const rn = cross(rax, ray, nx, ny), rt = cross(rax, ray, tx, ty);
        const sx = s.vx || 0, sy = s.vy || 0;                  // un astre qui bouge entraîne Muski
        const vn0 = (m.vx - sx - m.w * ray) * nx + (m.vy - sy + m.w * rax) * ny;
        cs.push({ sx, sy, nx, ny, tx, ty, rax, ray, pen: rr - d, mu: s.mat.mu,
          bounce: vn0 < -60 ? -s.mat.e * vn0 : 0,
          mN: 1 / (m.invM + rn * rn * m.invI), mT: 1 / (m.invM + rt * rt * m.invI), jn: 0, jt: 0 });
      }
    }
    for (let k = 0; k < PH.iter; k++) {
      for (const c of cs) {
        let vx = m.vx - c.sx - m.w * c.ray, vy = m.vy - c.sy + m.w * c.rax;
        const vn = vx * c.nx + vy * c.ny;
        const nj = Math.max(0, c.jn + (c.bounce - vn) * c.mN);
        let dj = nj - c.jn; c.jn = nj;
        m.vx += dj * c.nx * m.invM; m.vy += dj * c.ny * m.invM; m.w += cross(c.rax, c.ray, dj * c.nx, dj * c.ny) * m.invI;
        vx = m.vx - c.sx - m.w * c.ray; vy = m.vy - c.sy + m.w * c.rax;
        const vt = vx * c.tx + vy * c.ty, maxF = c.mu * c.jn;
        let nt = c.jt - vt * c.mT; nt = nt < -maxF ? -maxF : nt > maxF ? maxF : nt;
        dj = nt - c.jt; c.jt = nt;
        m.vx += dj * c.tx * m.invM; m.vy += dj * c.ty * m.invM; m.w += cross(c.rax, c.ray, dj * c.tx, dj * c.ty) * m.invI;
      }
    }
    let impact = 0;
    for (const c of cs) {
      const k = Math.max(0, c.pen - PH.slop) * PH.push;
      m.x += c.nx * k; m.y += c.ny * k;
      impact = Math.max(impact, c.jn * m.invM);
    }
    m.w *= 0.9995;
    if (frein) { const k = Math.exp(-frein * dt); m.vx *= k; m.vy *= k; m.w *= k; }
    if (elan) { const v = Math.hypot(m.vx, m.vy); if (v > 30 && v < 1000) { const k = 1 + elan * dt / v; m.vx *= k; m.vy *= k; m.w *= k; } }
    m.x += m.vx * dt; m.y += m.vy * dt; m.a += m.w * dt;
    return impact;
  }

  // =====================================================================
  //  Une partie sur un niveau
  // =====================================================================
  class Partie {
    constructor(level) {
      this.L = level;
      this.terrain = [];
      for (const p of level.terrain) this.terrain.push(...polySegs(p, 'roche'));
      for (const p of level.cristal || []) this.terrain.push(...polySegs(p, 'cristal'));
      for (const p of level.sable || []) this.terrain.push(...polySegs(p, 'sable'));
      for (const p of level.glace || []) this.terrain.push(...polySegs(p, 'glace'));
      for (const p of level.soufre || []) this.terrain.push(...polySegs(p, 'soufre'));
      // sable qui s'effondre (Ocre) : une dalle disparaît peu après le passage de Muski
      (level.effondre || []).forEach((p, i) => this.terrain.push(...polySegs(p, level.fine ? 'glace' : 'roche').map(s => Object.assign(s, { eff: i }))));   // fine : glace fine de Givre
      // astres (Colosse) : le sol d'un astre est un segment réduit à un point, avec son rayon comme épaisseur
      (level.astres || []).forEach((a, i) => { if (a.trou) return; const p = posAstre(a, 0); this.terrain.push({ ax: p.x, ay: p.y, bx: p.x, by: p.y, r: a.r, mat: MAT.roche, as: i }); });
      this.mobiles = this.terrain.filter(s => s.as != null && level.astres[s.as].orb);
      this.g = level.g || PH.g;               // gravité du niveau (Opaline : plus faible)
      this.encres = level.encres || ['normale'];
      this.encre = this.encres[0];            // encre choisie pour le prochain trait
      this.reset();
    }

    reset() {
      const L = this.L;
      this.strokes = [];
      this.inkLeft = L.ink;
      this.inkAvantLeft = L.inkAvant != null ? L.inkAvant : L.ink;
      this.drops = 0;
      this.events = [];
      this.result = null;
      this.rebuild();
      this.placeMuski();
    }

    placeMuski() {
      const p = this.L.drop;
      this.muski = makeMuski(p.x, p.y);
      this.muski.touche = []; this.muski.chauds = [];
      // Brasier : à chaque lâcher, la craie fondue revient (les traits restent) et la lave redescend
      this.chT = (this.L.chaud || []).map(() => null);
      this.chFondu = (this.L.chaud || []).map(() => false);
      // Givre : à chaque lâcher, les stalactites sont raccrochées
      this.stT = (this.L.stalactites || []).map(() => null);      // moment où Muski est passé dessous
      this.stFini = (this.L.stalactites || []).map(() => false);  // brisée
      // Ocre : à chaque lâcher, les dalles de sable sont reconstruites et les épaves remises en place
      this.effT = (this.L.effondre || []).map(() => null);
      this.effParti = (this.L.effondre || []).map(() => false);
      this.epaves = (this.L.epaves || []).map(e => makeEpave(e));
      this.ponts = [];                // épaves calées dans un trou : leur flanc fait un pont plat
      this.placeAstres(0);
      this.rebuild();
      // Balises à allumer et Éclat : ils ne comptent que pendant le lâcher qui finit le niveau ;
      // on repart de zéro à chaque lâcher
      this.eclatPris = false;
      this.allumees = (this.L.balises || []).map(() => false);
      this.fermeeDite = false;
      this.phase = 'draw';            // draw | run | won | lost
      this.t = 0; this.stillT = 0; this.stuckSaid = false;
    }

    placeAstres(t) { for (const s of this.mobiles) { const p = posAstre(this.L.astres[s.as], t); s.ax = s.bx = p.x; s.ay = s.by = p.y; s.vx = p.vx; s.vy = p.vy; } }

    rebuild() {
      const parti = this.effParti || [];
      const terrain = parti.some(Boolean) ? this.terrain.filter(s => s.eff == null || !parti[s.eff]) : this.terrain;
      this.segs = terrain.concat(this.ponts || [], ...this.strokes.map(s => s.segs));
      if ((this.chFondu || []).some(Boolean)) this.segs = this.segs.filter(s => s.ch == null || !this.chFondu[s.ch]);
      // pluie de cendres : où chaque colonne de pierres s'arrête (première roche ou premier trait dessous)
      const arret = c => {
        let y = PH.H + 40;
        for (const s of this.segs) {
          const a = Math.min(s.ax, s.bx), b = Math.max(s.ax, s.bx);
          if (b < c.x - c.r * 0.7 || a > c.x + c.r * 0.7) continue;
          const u = s.bx === s.ax ? 0 : Math.max(0, Math.min(1, (c.x - s.ax) / (s.bx - s.ax)));
          const h = (s.bx === s.ax ? Math.min(s.ay, s.by) : s.ay + (s.by - s.ay) * u) - s.r - c.r;
          if (h >= c.y0 && h < y) y = h;
        }
        return y;
      };
      this.stops = (this.L.pluie || []).map(arret);
      this.stStops = (this.L.stalactites || []).map(c => arret({ x: c.x, y0: c.y, r: 4 }) + 4);
    }

    // Le vent qui souffle sur Muski maintenant (somme des zones où il se trouve)
    vent() {
      const L = this.L, m = this.muski;
      if (!L.vents && !L.eau && !L.astres && !L.tourne) return null;
      let ax = 0, ay = 0;
      if (L.astres || L.tourne) {
        let reste = 1;                                                                // ce qui reste de la gravité du niveau
        for (const a of L.astres || []) {
          const p = posAstre(a, this.t), dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
          if (d >= a.R || d < 1) continue;
          const u = Math.min(1, (a.R - d) / (a.R * 0.25));
          reste *= 1 - u; ax += dx / d * a.f * u; ay += dy / d * a.f * u;
        }
        const b = L.tourne ? angleBas(L.tourne, this.t) : 0;
        ax += this.g * Math.sin(b) * reste; ay += this.g * Math.cos(b) * reste - this.g;
      }
      // eau du dégel : { zone, vx, k } ; elle porte Muski (il remonte et flotte) et le courant l'emmène
      for (const e of L.eau || []) {
        const z = e.zone;
        if (m.x < z[0] || m.x > z[2] || m.y > z[3] + m.r) continue;
        const f = Math.max(0, Math.min(1, (m.y + m.r - z[1]) / (2 * m.r)));
        if (f) { const k = e.k || 1.6; ax += f * k * ((e.vx || 0) - m.vx); ay += f * (-this.g * 1.9 - k * m.vy); }
      }
      for (const v of L.vents || []) {
        const z = v.zone;
        if (m.x < z[0] || m.x > z[2] || m.y < z[1] || m.y > z[3]) continue;
        const f = facteurVent(v, this.t);
        if (!f) continue;
        if (v.abri && abrite(m, v, this.segs)) continue;
        if (v.k) { ax += v.k * (v.vx * f - m.vx); ay += v.k * (v.vy * f - m.vy); }   // courant d'air : Muski tend vers sa vitesse
        else { ax += v.ax * f; ay += v.ay * f; }
      }
      return ax || ay ? { ax, ay } : null;
    }

    // Muski touche-t-il la lave ? (le bas de la boule, un peu à l'intérieur : effleurer la surface ne compte pas)
    brule() {
      const L = this.L, m = this.muski, y = m.y + m.r * 0.6;
      if (L.montee && y > hauteurLave(L.montee, this.t)) return true;
      return (L.lave || []).some(p => insidePoly(m.x, y, p) || insidePoly(m.x, m.y, p));
    }

    emit(type, data) { this.events.push({ type, data }); }

    inkUsed() { return this.L.ink - this.inkLeft; }

    // L'encre utilisable maintenant (avant le lâcher, le niveau peut la limiter)
    inkAvailable() {
      return this.phase === 'draw' ? Math.min(this.inkLeft, this.inkAvantLeft) : this.inkLeft;
    }

    canPlace(x, y) {
      const r = PH.inkR, L = this.L;
      if (x < r || x > PH.W - r || y < r || y > PH.H - r) return false;
      for (const poly of L.terrain) if (insidePoly(x, y, poly)) return false;
      for (const poly of L.cristal || []) if (insidePoly(x, y, poly)) return false;
      for (const poly of L.rouille || []) if (insidePoly(x, y, poly)) return false;
      for (const poly of L.sable || []) if (insidePoly(x, y, poly)) return false;
      for (const poly of L.soufre || []) if (insidePoly(x, y, poly)) return false;
      for (const poly of L.glace || []) if (insidePoly(x, y, poly)) return false;
      for (const e of L.eau || []) if (x > e.zone[0] && x < e.zone[2] && y > e.zone[1] - r && y < e.zone[3]) return false;
      for (const c of L.stalactites || []) if (Math.abs(x - c.x) < 16 && y < c.y + r && y > c.y - c.l) return false;
      for (const poly of L.lave || []) if (insidePoly(x, y, poly)) return false;
      if (L.montee && y > hauteurLave(L.montee, this.phase === 'run' ? this.t : 0) - r) return false;
      for (let i = 0; i < (L.effondre || []).length; i++) if (!this.effParti[i] && insidePoly(x, y, L.effondre[i])) return false;
      for (const a of L.astres || []) {
        if (a.trou && Math.hypot(x - a.x, y - a.y) < a.r + r + 2) return false;
        if (a.orb && Math.abs(Math.hypot(x - a.orb.x, y - a.orb.y) - a.orb.ray) < a.r + r + 2) return false;   // le chemin d'une lune
      }
      for (const A of L.debris || []) if (Math.abs(Math.hypot(x - A.x, y - A.y) - A.ray) < A.r + r + 2) return false;
      for (const s of this.terrain) { if (s.eff != null && this.effParti[s.eff]) continue; const q = closestOnSeg(x, y, s); if (Math.hypot(x - q.x, y - q.y) < r + 1 + s.r) return false; }
      const m = this.muski;
      if (Math.hypot(x - m.x, y - m.y) < m.r + r + 2) return false;
      for (const e of this.epaves) if (Math.hypot(x - e.x, y - e.y) < e.r + r + 2) return false;
      return true;
    }

    // --- Tracé ---
    // Nombre de traits ressort encore permis (certains niveaux le limitent)
    ressortsRestants() {
      const max = this.L.ressortMax;
      return max == null ? Infinity : max - this.strokes.filter(s => s.encre === 'ressort').length;
    }

    begin(x, y, encre) {
      if (this.phase === 'won') return null;
      encre = encre || this.encre;
      if (!this.encres.includes(encre)) encre = this.encres[0];
      const cout = PH.inkStep * ENCRES[encre].cout;
      if (encre === 'ressort' && this.ressortsRestants() <= 0) { this.emit('plusRessort'); return null; }
      if (this.inkAvailable() < cout) { this.emit('plusEncre'); return null; }
      if (!this.canPlace(x, y)) return null;
      return { pts: [{ x, y }], blocked: false, why: null, avant: this.phase === 'draw', encre, cout, ink: 0 };
    }

    extend(cur, p) {
      if (!cur || cur.blocked) return;
      let l = cur.pts[cur.pts.length - 1];
      let d = Math.hypot(p.x - l.x, p.y - l.y);
      while (d >= PH.inkStep) {
        if (this.inkAvailable() < cur.cout) { cur.blocked = true; cur.why = 'encre'; return; }
        const nx = l.x + (p.x - l.x) * PH.inkStep / d, ny = l.y + (p.y - l.y) * PH.inkStep / d;
        if (!this.canPlace(nx, ny)) { cur.blocked = true; cur.why = 'obstacle'; return; }
        cur.pts.push({ x: nx, y: ny });
        this.inkLeft -= cur.cout; cur.ink += cur.cout;
        if (this.phase === 'draw') this.inkAvantLeft -= cur.cout;
        l = cur.pts[cur.pts.length - 1];
        d = Math.hypot(p.x - l.x, p.y - l.y);
      }
    }

    end(cur) {
      if (!cur || cur.pts.length < 2) return null;
      const segs = [];
      for (let i = 1; i < cur.pts.length; i++) {
        const a = cur.pts[i - 1], b = cur.pts[i];
        const seg = { ax: a.x, ay: a.y, bx: b.x, by: b.y, r: PH.inkR, mat: MAT[ENCRES[cur.encre].mat] };
        if (this.L.chaud && cur.encre !== 'refractaire') { const k = this.zoneChaude((a.x + b.x) / 2, (a.y + b.y) / 2); if (k >= 0) seg.ch = k; }
        segs.push(seg);
      }
      const s = { pts: cur.pts, segs, ink: cur.ink, avant: cur.avant, encre: cur.encre };
      this.strokes.push(s);
      this.rebuild();
      if (cur.why === 'encre') this.emit('plusEncre');
      return s;
    }

    // La zone chaude (Brasier) où se trouve un point, ou -1. { zone: [x0, y0, x1, y1], fonte } :
    // dès que Muski touche de la craie dans la zone, toute la craie de cette zone fond en « fonte » secondes.
    zoneChaude(x, y) {
      return (this.L.chaud || []).findIndex(({ zone: z }) => x >= z[0] && x <= z[2] && y >= z[1] && y <= z[3]);
    }

    // Trace d'un coup une ligne brisée (solutions de référence, tests)
    // pts : [[x,y],...] (encre normale) ou { e: 'ressort', pts: [...] }
    drawPolyline(pts) {
      let encre;
      if (!Array.isArray(pts)) { encre = pts.e; pts = pts.pts; }
      const cur = this.begin(pts[0][0], pts[0][1], encre);
      if (!cur) return { stroke: null, cut: true };
      for (let i = 1; i < pts.length; i++) this.extend(cur, { x: pts[i][0], y: pts[i][1] });
      return { stroke: this.end(cur), cut: cur.blocked };
    }

    undo() {
      if (this.phase !== 'draw' || !this.strokes.length) return false;
      const s = this.strokes.pop();
      this.inkLeft += s.ink;
      if (s.avant) this.inkAvantLeft += s.ink;
      this.rebuild();
      return true;
    }

    // --- Muski ---
    release() {
      if (this.phase !== 'draw') return false;
      this.muski.frozen = false;
      if (this.L.pousse) { this.muski.vx = this.L.pousse.vx; this.muski.vy = this.L.pousse.vy; }   // la trappe lance Muski
      for (const e of this.epaves) e.frozen = false;
      this.phase = 'run';
      this.drops++;
      this.t = 0; this.stillT = 0; this.stuckSaid = false;
      this.emit('lacher');
      return true;
    }

    retry() {
      if (this.phase === 'draw' || this.phase === 'won') return false;
      this.placeMuski();
      this.emit('retour');
      return true;
    }

    tick() {
      if (this.phase !== 'run') return;
      const L = this.L, m = this.muski;
      if (this.mobiles.length) this.placeAstres(this.t);
      const impact = stepMuski(m, this.segs, this.g, this.vent());
      if (impact > 160) this.emit('choc', impact);
      // épaves : elles roulent sur le décor et les traits ; Muski les pousse
      if (this.epaves.length) {
        for (const e of this.epaves) stepMuski(e, this.segs, this.g);
        for (let i = 0; i < this.epaves.length; i++) {
          const e = this.epaves[i];
          if (e.cale) continue;
          const v = collDisques(m, e);
          if (v > 160) this.emit('clang', v);
          for (let j = i + 1; j < this.epaves.length; j++) collDisques(e, this.epaves[j]);
        }
        // une épave tombée au fond d'un trou s'y cale : son flanc devient un pont plat au ras du sol
        // (trous : [{ x0, x1, y }], y = hauteur du sol). On attend que Muski ne soit pas dans le trou.
        for (const e of this.epaves) {
          if (e.cale) continue;
          for (const h of L.trous || []) {
            if (e.x < h.x0 || e.x > h.x1 || e.y < h.y + e.r - 8 || Math.hypot(e.vx, e.vy) > 90) continue;
            if (m.x > h.x0 && m.x < h.x1 && m.y > h.y - m.r + 4) continue;   // Muski déjà dans le trou
            e.cale = true; e.frozen = true; e.vx = e.vy = e.w = 0;
            this.ponts.push({ ax: h.x0, ay: h.y, bx: h.x1, by: h.y, r: 0, mat: MAT.roche });
            this.rebuild(); this.emit('cale', h);
          }
        }
      }
      // sable qui s'effondre : la dalle touchée part après un court délai
      if (this.effT.length) {
        for (const i of m.touche) if (this.effT[i] == null) { this.effT[i] = this.t; this.emit('craque', i); }
        let change = false;
        this.effT.forEach((t0, i) => {
          if (t0 != null && !this.effParti[i] && this.t - t0 >= (this.L.effondreDelai || 0.45)) { this.effParti[i] = true; change = true; this.emit('effondre', i); }
        });
        if (change) this.rebuild();
      }
      // zones chaudes : la craie touchée par Muski fond peu après
      if (this.chT.length) {
        for (const i of m.chauds) if (this.chT[i] == null) { this.chT[i] = this.t; this.emit('chauffe', i); }
        let change = false;
        this.chT.forEach((t0, i) => { if (t0 != null && !this.chFondu[i] && this.t - t0 >= L.chaud[i].fonte) { this.chFondu[i] = true; change = true; this.emit('fondu', i); } });
        if (change) this.rebuild();
      }
      this.t += PH.dt;

      if (L.eclat && !this.eclatPris && Math.hypot(m.x - L.eclat.x, m.y - L.eclat.y) < m.r + PH.eclatR) {
        this.eclatPris = true; this.emit('eclat');
      }
      (L.balises || []).forEach((b, i) => {
        if (!this.allumees[i] && Math.hypot(m.x - b.x, m.y - b.y) < m.r + PH.baliseR) {
          this.allumees[i] = true; this.emit('balise', i);
        }
      });
      const ouverte = this.allumees.every(Boolean);
      if (Math.hypot(m.x - L.goal.x, m.y - L.goal.y) < L.goal.r && !ouverte && !this.fermeeDite) { this.fermeeDite = true; this.emit('fermee'); }
      if (ouverte && Math.hypot(m.x - L.goal.x, m.y - L.goal.y) < L.goal.r) {
        this.phase = 'won';
        const used = this.inkUsed();
        this.result = { used, fini: true, eco: used <= L.seuil, eclat: this.eclatPris, unique: this.strokes.length === 1, drops: this.drops };
        this.emit('gagne', this.result);
        return;
      }
      if (this.brule()) { this.phase = 'lost'; this.emit('brule'); this.emit('perdu'); return; }
      if (L.pluie) for (let i = 0; i < L.pluie.length; i++) {
        const c = L.pluie[i];
        if (Math.abs(m.x - c.x) > m.r + c.r) continue;
        const y = pierres(c, this.t, this.stops[i]).find(q => Math.hypot(m.x - c.x, m.y - q) < m.r + c.r - 3);
        if (y != null) { this.phase = 'lost'; this.emit('cendre', { x: c.x, y }); this.emit('perdu'); return; }
      }
      if (L.stalactites) for (let i = 0; i < L.stalactites.length; i++) {
        const c = L.stalactites[i];
        if (this.stFini[i]) continue;
        if (this.stT[i] == null) {
          if (Math.abs(m.x - c.x) > (c.zone || 40) || m.y < c.y) continue;
          this.stT[i] = this.t; this.emit('decroche', i); continue;
        }
        const y = pointe(c, this.t - this.stT[i]);
        const q = closestOnSeg(m.x, m.y, { ax: c.x, ay: y - c.l, bx: c.x, by: y });
        if (Math.hypot(m.x - q.x, m.y - q.y) < m.r + 4) { this.phase = 'lost'; this.emit('stalactite', { x: c.x, y }); this.emit('perdu'); return; }
        if (y >= this.stStops[i]) { this.stFini[i] = true; this.emit('brise', { x: c.x, y: this.stStops[i] }); }
      }
      for (const a of L.astres || []) {
        if (!a.trou && !a.brulant) continue;
        const p = posAstre(a, this.t);
        if (Math.hypot(m.x - p.x, m.y - p.y) < a.r + (a.trou ? 4 : m.r + 1.5)) { this.phase = 'lost'; this.emit(a.trou ? 'avale' : 'soleil', { x: p.x, y: p.y }); this.emit('perdu'); return; }
      }
      for (const A of L.debris || []) if (debris(A, this.t).some(q => Math.hypot(m.x - q.x, m.y - q.y) < m.r + A.r - 2)) { this.phase = 'lost'; this.emit('debris'); this.emit('perdu'); return; }
      if (L.astres && this.t > 12 && !this.stuckSaid) { this.stuckSaid = true; this.emit('tourneRond'); }
      if (L.rayon && toucheRayon(L.rayon, this.t, m)) { this.phase = 'lost'; this.emit('rayon'); this.emit('perdu'); return; }
      if (m.y > PH.H + 60 || m.x < -60 || m.x > PH.W + 60) { this.phase = 'lost'; this.emit('perdu'); return; }
      const v = Math.hypot(m.vx, m.vy);
      this.stillT = v < PH.stuckV ? this.stillT + PH.dt : 0;
      if (this.stillT > PH.stuckT && !this.stuckSaid) { this.stuckSaid = true; this.emit('bloque'); }
    }
  }

  // Le rayon de l'Œil : un trait de lumière qui pivote autour de l'œil, de a0 à a1 puis retour,
  // en « periode » secondes (temps compté depuis le lâcher). Il brûle pendant la première part
  // « allume » de chaque cycle (0 à 1), puis s'éteint jusqu'au cycle suivant : on passe quand il est éteint.
  // { x, y, len, a0, a1, periode, allume }
  function etatRayon(R, t) {
    const ph = ((t % R.periode) + R.periode) % R.periode / R.periode;   // 0..1
    const u = ph < 0.5 ? ph * 2 : (1 - ph) * 2;
    const a = R.a0 + (R.a1 - R.a0) * (0.5 - 0.5 * Math.cos(Math.PI * u));
    const on = ph < (R.allume == null ? 1 : R.allume);
    return { a, on, ph, bx: R.x + Math.cos(a) * R.len, by: R.y + Math.sin(a) * R.len };
  }
  function toucheRayon(R, t, m) {
    const e = etatRayon(R, t);
    if (!e.on) return false;
    const q = closestOnSeg(m.x, m.y, { ax: R.x, ay: R.y, bx: e.bx, by: e.by });
    return Math.hypot(m.x - q.x, m.y - q.y) < m.r + 3;
  }

  // Rejoue une solution { traits: [[[x,y],...]], direct: [{ t, pts }] } ; sert aux tests.
  function rejouer(level, sol, maxT = 20) {
    const p = new Partie(level);
    const out = { cut: [], ok: false, eclat: false, used: 0, t: 0, fin: '' };
    for (const pts of (sol && sol.traits) || []) { const r = p.drawPolyline(pts); if (r.cut || !r.stroke) out.cut.push(Array.isArray(pts) ? pts[0] : pts.pts[0]); }
    const direct = ((sol && sol.direct) || []).slice().sort((a, b) => a.t - b.t);
    p.release();
    let k = 0;
    while (p.phase === 'run' && p.t < maxT) {
      while (k < direct.length && p.t >= direct[k].t) {
        const r = p.drawPolyline(direct[k].pts); if (r.cut || !r.stroke) out.cut.push(direct[k].pts[0]); k++;
      }
      p.tick();
    }
    out.ok = p.phase === 'won';
    out.eclat = p.eclatPris;
    out.used = p.inkUsed();
    out.t = p.t;
    out.fin = p.phase === 'won' ? 'balise' : p.phase === 'lost' ? 'vide' : 'bloqué ou trop long';
    out.x = p.muski.x; out.y = p.muski.y;
    return out;
  }

  window.TraitMoteur = { PH, MAT, ENCRES, Partie, rejouer, closestOnSeg, insidePoly, stepMuski, makeMuski, etatRayon, facteurVent, abrite, hauteurLave, pierres, pointe, posAstre, angleBas, debris };
})();
