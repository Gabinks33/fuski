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
    ressort: { mu: 0.3, e: 0.92 }     // encre ressort : plus Muski arrive vite, plus il repart haut. (Un élan minimum,
                                      // essayé après le test du monde 2, a été retiré : un petit ressort sous la trappe
                                      // devenait un canon qui finissait les niveaux en une seule droite.)
  };
  // Les encres : matière et coût par point de trait (×1,5 pour le ressort)
  const ENCRES = {
    normale: { mat: 'encre', cout: 1 },
    ressort: { mat: 'ressort', cout: 1.5 }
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

  // Un pas de physique pour Muski. Renvoie le plus gros choc (variation de vitesse, px/s).
  function stepMuski(m, segs, g) {
    if (m.frozen) return 0;
    const dt = PH.dt;
    m.vy += (g || PH.g) * dt;
    const cs = [];
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i], rr = m.r + s.r;
      if (m.x + rr < (s.ax < s.bx ? s.ax : s.bx) || m.x - rr > (s.ax > s.bx ? s.ax : s.bx) ||
          m.y + rr < (s.ay < s.by ? s.ay : s.by) || m.y - rr > (s.ay > s.by ? s.ay : s.by)) continue;
      const q = closestOnSeg(m.x, m.y, s);
      const dx = m.x - q.x, dy = m.y - q.y, d = Math.hypot(dx, dy);
      if (d < rr && d > 1e-6) {
        const nx = dx / d, ny = dy / d;
        const rax = -nx * m.r, ray = -ny * m.r;
        const tx = -ny, ty = nx;
        const rn = cross(rax, ray, nx, ny), rt = cross(rax, ray, tx, ty);
        const vn0 = (m.vx - m.w * ray) * nx + (m.vy + m.w * rax) * ny;
        cs.push({ nx, ny, tx, ty, rax, ray, pen: rr - d, mu: s.mat.mu,
          bounce: vn0 < -60 ? -s.mat.e * vn0 : 0,
          mN: 1 / (m.invM + rn * rn * m.invI), mT: 1 / (m.invM + rt * rt * m.invI), jn: 0, jt: 0 });
      }
    }
    for (let k = 0; k < PH.iter; k++) {
      for (const c of cs) {
        let vx = m.vx - m.w * c.ray, vy = m.vy + m.w * c.rax;
        const vn = vx * c.nx + vy * c.ny;
        const nj = Math.max(0, c.jn + (c.bounce - vn) * c.mN);
        let dj = nj - c.jn; c.jn = nj;
        m.vx += dj * c.nx * m.invM; m.vy += dj * c.ny * m.invM; m.w += cross(c.rax, c.ray, dj * c.nx, dj * c.ny) * m.invI;
        vx = m.vx - m.w * c.ray; vy = m.vy + m.w * c.rax;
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
      // Balises à allumer et Éclat : ils ne comptent que pendant le lâcher qui finit le niveau ;
      // on repart de zéro à chaque lâcher
      this.eclatPris = false;
      this.allumees = (this.L.balises || []).map(() => false);
      this.fermeeDite = false;
      this.phase = 'draw';            // draw | run | won | lost
      this.t = 0; this.stillT = 0; this.stuckSaid = false;
    }

    rebuild() {
      this.segs = this.terrain.concat(...this.strokes.map(s => s.segs));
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
      for (const s of this.terrain) { const q = closestOnSeg(x, y, s); if (Math.hypot(x - q.x, y - q.y) < r + 1) return false; }
      const m = this.muski;
      if (Math.hypot(x - m.x, y - m.y) < m.r + r + 2) return false;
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
        segs.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, r: PH.inkR, mat: MAT[ENCRES[cur.encre].mat] });
      }
      const s = { pts: cur.pts, segs, ink: cur.ink, avant: cur.avant, encre: cur.encre };
      this.strokes.push(s);
      this.rebuild();
      if (cur.why === 'encre') this.emit('plusEncre');
      return s;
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
      const impact = stepMuski(m, this.segs, this.g);
      if (impact > 160) this.emit('choc', impact);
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

  window.TraitMoteur = { PH, MAT, ENCRES, Partie, rejouer, closestOnSeg, insidePoly, stepMuski, makeMuski, etatRayon };
})();
