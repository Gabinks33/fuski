/* Fuski · Les Confins · M6 · L’Arche · dans le ciel de Colosse (lot L5).

   TOUT le monde M6 vit dans ce fichier : son pouvoir (PF.pouvoir), ses ennemis et son boss (PF.module),
   ses tuiles ou objets particuliers, son fond (champ fond), ses musiques et ses sons (F.Sfx.ajouteTheme / ajouteSon),
   sa réplique à la balise (champ replique), et le niveau lui-même (PF.niveau({ monde: 'M6', … })).
   Conception : fuski-concept-valide.html, section « Les Confins M1 à M7 », bloc M6. Guides : niveaux/faille.js
   (format d'un niveau), pouvoirs.js (ajouter un pouvoir), sequences.js (cinématiques).

   ===================== LA GRAVITÉ QUI TOURNE =====================
   Le moteur (monde.js) reste celui de M1. Le niveau donne un champ « deplacement » (fonction plus bas) que
   monde.js appelle à la place de bougerX / bougerY : Muski vit dans SON repère. p.vx et p.vy sont des vitesses
   locales (vx le long du « sol », vy vers le « bas ») ; p.q est le quart de tour de sa gravité :
       q = 0 bas (Garock)   q = 1 gauche   q = 2 haut   q = 3 droite
   Sa gravité vaut p.aimant (bottes collées) ou, sinon, celle de la salle où se trouve son centre (objets
   « gravite » et le boss « intendant », champ zoneG). Au changement de repère, les vitesses sont tournées,
   la boîte de Muski (20 × 26) se couche (26 × 20) autour de son centre et se pose sur la place libre la plus
   proche : un pivot ne le met jamais dans un mur. Le rendu (rendu.js) fait tourner la vue de W.rotVue et dessine
   Muski tourné de p.rot : le bas est toujours en bas de l'écran, donc ← et → restent ceux de l'écran.
   Tout l'état est fait de nombres (W.m6, p.q, p.aimant…) : le robot de test copie le monde sans rien perdre.

   LÉGENDE PROPRE À M6 (caractères réservés : a 4 5 6 Q R T U)
     U  socle des bottes magnétiques (le pouvoir de M6)        Q  module fou (caisse qui glisse vers le « bas »)
     R  robot-soudeur (sans brèche : il patrouille)           T  drone de maintenance (petit aller-retour)
     =  métal de l'Aube : SEUL le métal tient les bottes ; #  = panneaux isolants (les bottes glissent)
   OBJETS PROPRES À M6 (champ « objets » d'une section, en tuiles relatives à la section)
     { type: 'gravite', x, y, l, h, suite: [0, 3, 0, 1], duree, phase }   salle qui tourne : quart de tour à chaque
                       « duree » secondes, sirène 1,5 s avant chaque pivot
     { type: 'ventH2', x, y, l, h, force, cycle: [rafale, calme], phase }  vents d'hydrogène (vers la gauche),
                       sifflement 1 s avant ; les bottes collées n'y craignent rien
     { type: 'drone', x, y, l, h, v, depart }   drone sur un rail rectangulaire l × h tuiles à partir de sa case
     { type: 'soudeur', x, y, breche: [[x, y], …] }   ressoude la brèche quand Muski l'a dépassée
     { type: 'soudure', x, y, h, permanent: true }   passage déjà soudé : seul l'arc à souder le découpe
     { type: 'intendant', x, y, l, h }   le boss : (x, y) = coin haut-gauche de l'intérieur de l'arène
     { type: 'disjoncteur', x, y, n, cote: 'g' | 'h' | 'd' | 'b' }   les quatre disjoncteurs (test Confins 2 : six coupures, le suivant au hasard parmi les trois autres)
     { type: 'decor', quoi: 'm6' }   OBLIGATOIRE une fois : sons, barre du boss et alarme (lit W.m6ev)
     décors : 'm6aide' (panneau bottes), 'serre', 'cuve', 'hublot'
   ===================================================================== */
(function (F) {
  const PF = F.PF, T = PF.T, DT = PF.DT, C = PF.COUL, D = PF.D, TAU = Math.PI * 2;
  const VERT = '#46e0a0', OR = '#e8c25a', SABLE = '#d8b98a';

  /* ---------- repères : local (sol / bas de Muski) ↔ monde ---------- */
  const ROT = [[1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0]];
  const versMonde = (q, x, y) => { const m = ROT[q]; return [m[0] * x + m[1] * y, m[2] * x + m[3] * y]; };
  const versLocal = (q, x, y) => versMonde((4 - q) % 4, x, y);
  const quart = (x, y) => y > 0 ? 0 : x < 0 ? 1 : y < 0 ? 2 : 3;   // sens du monde → quart de gravité
  const ANG = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  const sig = (W, k, o) => { (W.m6ev || (W.m6ev = [])).push(Object.assign({ k }, o)); }; // événements de M6 (sons, effets)
  const centre = p => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 });
  PF.M6 = { versMonde, versLocal, quart };

  function gravPoint(W, x, y) { // gravité de la salle en un point (0 hors des salles qui tournent)
    for (const e of W.ents) if (e.zoneG && !e.mort && x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h) return PF.MOD[e.type].q(e, W);
    return 0;
  }
  function ventEn(W, x, y) {
    let v = 0;
    for (const e of W.ents) if (e.type === 'ventH2' && x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h) v += PF.MOD.ventH2.force(e, W);
    return v;
  }
  function libre(W, x, y, w, h) {
    const x0 = Math.floor(x / T), x1 = Math.floor((x + w - 0.01) / T), y0 = Math.floor(y / T), y1 = Math.floor((y + h - 0.01) / T);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) if (PF.solide(W, cx, cy)) return false;
    return true;
  }
  const DECAL = [];
  for (let a = -12; a <= 12; a++) for (let b = -12; b <= 12; b++) DECAL.push([a, b]);
  DECAL.sort((u, v) => (u[0] * u[0] + u[1] * u[1]) - (v[0] * v[0] + v[1] * v[1]));
  function poser(W, p, cx, cy, w, h) { // pose une boîte w × h au plus près du centre (cx, cy), sans mur
    for (const [a, b] of DECAL) { const x = cx - w / 2 + a, y = cy - h / 2 + b; if (libre(W, x, y, w, h)) { p.x = x; p.y = y; p.w = w; p.h = h; return true; } }
    return false;
  }
  function changeRepere(W, p, qa, qb) {
    const [wx, wy] = versMonde(qa, p.vx, p.vy);
    [p.vx, p.vy] = versLocal(qb, wx, wy);
    p.vx = Math.max(-460, Math.min(460, p.vx));
    if ((qa + qb) % 2 === 1) poser(W, p, p.x + p.w / 2, p.y + p.h / 2, p.h, p.w);
    p.q = qb; p.sol = false; p.coyote = 0; p.saute = false; p.coupe = false;
    if (p.sautMur) { p.sautMur = false; p.vx = Math.max(-380, Math.min(380, p.vx)); p.vy = Math.min(p.vy, -430); p.saute = true; } // saut contre une paroi : petit bond
  }
  function vise(o, k, cible, v) {
    const a = o[k] || 0, d = Math.atan2(Math.sin(cible - a), Math.cos(cible - a)), pas = v * DT;
    let n = Math.abs(d) <= pas ? cible : a + Math.sign(d) * pas;
    n = Math.atan2(Math.sin(n), Math.cos(n)); o[k] = Math.abs(n) < 1e-9 ? 0 : n;
  }
  function initM6(W) {
    W.m6 = { alarme: 0 };
    const st = W.s;
    if (st.def.id === 'essai-M6' && !st._metal) { st._metal = true; for (let i = 0; i < st.tiles.length; i++) if (st.tiles[i] === 1) st.tiles[i] = 2; } // salle d'essai : tout en métal de l'Aube
  }

  /* Le champ « deplacement » du niveau : appelé par monde.js à chaque pas, à la place de bougerX / bougerY.
     dxL, dyL : déplacement voulu dans le repère de Muski. Renvoie [hx, hy], les chocs dans ce repère (-1, 0, 1). */
  function deplacement(W, p, dxL, dyL) {
    if (!W.m6) initM6(W);
    const qa = p.q || 0;
    let [dx, dy] = versMonde(qa, dxL, dyL);
    const c = centre(p), q = p.aimant != null ? p.aimant : gravPoint(W, c.x, c.y);
    if (q !== qa) changeRepere(W, p, qa, q);
    if (p.aimant == null) dx += ventEn(W, c.x, c.y) * DT;
    let hx = 0, hy = 0;
    const choc = (axeY, s) => { const [lx, ly] = versLocal(q, axeY ? 0 : s, axeY ? s : 0); if (lx) hx = Math.sign(lx); else hy = Math.sign(ly); };
    if (q % 2 === 0) { const a = PF.bougerX(W, p, dx); if (a) choc(false, a); const b = PF.bougerY(W, p, dy, q === 0); if (b) choc(true, b); }
    else { const b = PF.bougerY(W, p, dy, false); if (b) choc(true, b); const a = PF.bougerX(W, p, dx); if (a) choc(false, a); }
    vise(p, 'rot', ANG[q], 11); vise(W, 'rotVue', ANG[q], 6.5);
    if (W.m6ev && W.m6ev.length > 40) W.m6ev.splice(0, 30);
    return [hx, hy];
  }

  /* ---------- les bottes magnétiques ----------
     Espace : colle les pieds au métal le plus proche (devant, puis au-dessus en l'air / dessous au sol), ou décolle.
     Collé : sa gravité est celle de la paroi ; il marche sur les murs et les plafonds, passe les coins (rentrants et
     sortants) tout seul, ne craint plus les vents ni les pivots. Un saut ou la fin du métal le décolle. */
  function scan(W, p, d, portee) { // première couche solide dans le sens d (quart du monde) : { dist, metal } ou null
    const x0 = Math.floor(p.x / T), x1 = Math.floor((p.x + p.w - 0.01) / T), y0 = Math.floor(p.y / T), y1 = Math.floor((p.y + p.h - 0.01) / T);
    for (let k = 0; k < 6; k++) {
      let dist, cxs, cys;
      if (d === 0) { const e = p.y + p.h, c = Math.floor(e / T) + k; dist = c * T - e; cxs = [x0, x1]; cys = [c, c]; }
      else if (d === 2) { const e = p.y, c = Math.floor((e - 0.01) / T) - k; dist = e - (c + 1) * T; cxs = [x0, x1]; cys = [c, c]; }
      else if (d === 1) { const e = p.x, c = Math.floor((e - 0.01) / T) - k; dist = e - (c + 1) * T; cxs = [c, c]; cys = [y0, y1]; }
      else { const e = p.x + p.w, c = Math.floor(e / T) + k; dist = c * T - e; cxs = [c, c]; cys = [y0, y1]; }
      if (dist > portee) return null;
      let solide = false, metal = false;
      for (let cy = cys[0]; cy <= cys[1]; cy++) for (let cx = cxs[0]; cx <= cxs[1]; cx++) {
        if (PF.solide(W, cx, cy)) { solide = true; if (PF.tuile(W, cx, cy) === 2) metal = true; }
      }
      if (solide) return { dist, metal };
    }
    return null;
  }
  function colle(W, p, d) {
    p.aimant = d; p.aimPose = (p.q || 0) === d && p.sol; p.aimT = 0; p.aimGrace = 0.1;
    sig(W, 'aimant', centre(p));
  }
  function lache(W, p, saut) { p.aimant = null; p.aimPose = false; if (saut && (p.q || 0) % 2 === 1) p.sautMur = true; sig(W, 'lache', centre(p)); }
  function coinSortant(W, p) { // il a dépassé le bord d'une paroi de métal : il tourne autour du coin
    const q = p.q || 0, fl = Math.abs(p.vx) > 5 ? Math.sign(p.vx) : (p.face || 1);
    const [fx, fy] = versMonde(q, fl, 0), [gx, gy] = versMonde(q, 0, 1);
    let E, col, row;
    if (fx > 0) E = Math.floor(p.x / T) * T; else if (fx < 0) E = Math.ceil((p.x + p.w) / T) * T;
    else if (fy > 0) E = Math.floor(p.y / T) * T; else E = Math.ceil((p.y + p.h) / T) * T;
    // couche du « sol » et case du bord
    let F;
    if (gy > 0) { row = Math.floor((p.y + p.h - 4) / T) + 1; F = row * T; }
    else if (gy < 0) { row = Math.floor((p.y + 4) / T) - 1; F = (row + 1) * T; }
    else if (gx > 0) { col = Math.floor((p.x + p.w - 4) / T) + 1; F = col * T; }
    else { col = Math.floor((p.x + 4) / T) - 1; F = (col + 1) * T; }
    if (fx) col = fx > 0 ? E / T - 1 : E / T; else row = fy > 0 ? E / T - 1 : E / T;
    if (PF.tuile(W, col, row) !== 2) return false;
    const nw = p.h, nh = p.w, la = fx ? nw : nh, lg = gx ? nw : nh;
    let x, y;
    if (fx) { x = fx > 0 ? E : E - la; y = gy > 0 ? F : F - lg; }
    else { y = fy > 0 ? E : E - la; x = gx > 0 ? F : F - lg; }
    if (!libre(W, x, y, nw, nh)) return false;
    const qn = quart(-fx, -fy);
    p.x = x; p.y = y; p.w = nw; p.h = nh; p.q = qn; p.aimant = qn;
    const [lx] = versLocal(qn, gx, gy);
    p.vx = lx * 170; p.vy = 0; p.sol = false; p.aimGrace = 0.1; p.aimPose = true;
    sig(W, 'coin', centre(p));
    return true;
  }
  PF.pouvoir('bottes', {
    nom: 'Bottes magnétiques', c: VERT, lettre: 'U',
    aide: 'Espace : coller ou décoller tes pieds du métal de l’Aube · murs et plafonds',
    icone(ctx) {
      ctx.lineWidth = 4; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(-6, 1); ctx.arc(0, 1, 6, Math.PI, 0, true); ctx.lineTo(6, -8); ctx.stroke();
      ctx.fillStyle = '#dbe7e1'; ctx.fillRect(-8, -10, 4, 3); ctx.fillRect(4, -10, 4, 3);
    },
    appui(W, p) {
      if (p.aimant != null) { lache(W, p); return; }
      const q = p.q || 0, f = p.face || 1;
      const cand = p.sol ? [[f, 0, 10], [0, 1, 40], [0, -1, 112]] : [[f, 0, 18], [0, -1, 112], [0, 1, 64], [-f, 0, 18]];
      for (const [lx, ly, portee] of cand) {
        const [wx, wy] = versMonde(q, lx, ly), d = quart(wx, wy), r = scan(W, p, d, portee);
        if (r && r.metal) { colle(W, p, d); return; }
      }
      sig(W, 'aimantRate', centre(p));
    },
    maj(W, p, inp, dt) {
      if (p.aimant == null) return;
      p.aimT += dt;
      if (p.aimGrace > 0) { p.aimGrace -= dt; return; }
      if (!p.aimPose) { if (p.sol && (p.q || 0) === p.aimant) p.aimPose = true; else if (p.aimT > 0.9) lache(W, p); return; }
      if (!p.sol) { if (p.saute && p.vy < 0) lache(W, p, true); else if (!coinSortant(W, p)) lache(W, p); return; }
      const r = scan(W, p, p.q || 0, 2);
      if (!r || !r.metal) { lache(W, p); return; }                 // fin du métal : il se décolle
      const dir = (inp.d ? 1 : 0) - (inp.g ? 1 : 0);
      if (dir) { // coin rentrant : il marche contre une paroi de métal, il monte dessus
        const [wx, wy] = versMonde(p.q || 0, dir, 0), d = quart(wx, wy), r2 = scan(W, p, d, 2);
        if (r2 && r2.metal) { p.aimant = d; p.aimGrace = 0.12; p.aimPose = false; p.aimT = 0; sig(W, 'coin', centre(p)); }
      }
    },
    quitte(W, p) { p.aimant = null; p.aimPose = false; },
    antenne: p => p.aimant != null ? VERT : '#3d7a62',
    dessin(ctx, p, cx, bas, R) {
      lireM6(R);
      if (p.aimant == null) return;
      D.halo(ctx, cx, bas, 22, VERT, 0.35 + 0.15 * Math.sin(R.t * 12));
      ctx.strokeStyle = 'rgba(70,224,160,.55)'; ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) { const k = (R.t * 2.2 + i / 3) % 1; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(cx, bas + 1, 6 + k * 14, 1.5 + k * 3, 0, 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = 1;
    },
    dessinApres(ctx, p, cx, bas) { if (p.aimant == null) return; ctx.fillStyle = VERT; ctx.fillRect(cx - 9, bas - 2, 5, 2); ctx.fillRect(cx + 4, bas - 2, 5, 2); }
  });

  /* ---------- salle qui tourne ---------- */
  const pres = (e, p, m) => { const c = centre(p); return c.x > e.x - m * T && c.x < e.x + e.w + m * T && c.y > e.y - m * T && c.y < e.y + e.h + m * T; };
  PF.module('gravite', {
    cree(e, W, o) { e.w = o.l * T; e.h = o.h * T; e.calque = -1; e.suite = o.suite || [0, 2]; e.duree = o.duree || 3; e.dec = o.phase || 0; e.zoneG = true; e.prev = null; },
    idx(e, W) { return Math.floor((W.n * DT + e.dec) / e.duree); },
    q(e, W) { return e.suite[this.idx(e, W) % e.suite.length]; },
    reste(e, W) { return e.duree - ((W.n * DT + e.dec) % e.duree); },
    suivant(e, W) { return e.suite[(this.idx(e, W) + 1) % e.suite.length]; },
    maj(e, W) {
      const q = this.q(e, W), r = this.reste(e, W), pr = pres(e, W.p, 6);
      if (r <= 1.5 && r + DT > 1.5 && this.suivant(e, W) !== q && pr) sig(W, 'sirene', { x: e.x + e.w / 2, y: e.y + e.h / 2 });
      if (e.prev != null && q !== e.prev && pr) sig(W, 'pivot', { x: e.x + e.w / 2, y: e.y + e.h / 2 });
      e.prev = q;
    },
    dessin(ctx, e, R) {
      const W = R.W, q = this.q(e, W), r = this.reste(e, W), alerte = r <= 1.5 && this.suivant(e, W) !== q;
      dessinSalle(ctx, e, R, q, alerte ? this.suivant(e, W) : null, r);
    }
  });
  function dessinSalle(ctx, e, R, q, qn, r) { // fond de salle : trame, flèches du « bas », alerte rouge avant un pivot
    ctx.fillStyle = 'rgba(70,224,160,.035)'; ctx.fillRect(e.x, e.y, e.w, e.h);
    ctx.strokeStyle = 'rgba(70,224,160,.07)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = e.x; x <= e.x + e.w; x += T * 2) { ctx.moveTo(x, e.y); ctx.lineTo(x, e.y + e.h); }
    for (let y = e.y; y <= e.y + e.h; y += T * 2) { ctx.moveTo(e.x, y); ctx.lineTo(e.x + e.w, y); }
    ctx.stroke();
    const fleche = (qq, col, a) => {
      const [gx, gy] = versMonde(qq, 0, 1), cx = e.x + e.w / 2, cy = e.y + e.h / 2;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(ANG[qq]); ctx.globalAlpha = a; ctx.fillStyle = col;
      for (let k = -1; k <= 1; k++) { const y = k * 46 + ((R.t * 40) % 46); D.poly(ctx, [[-22, y - 10], [0, y + 8], [22, y - 10], [22, y - 2], [0, y + 16], [-22, y - 2]]); ctx.fill(); }
      ctx.restore(); ctx.globalAlpha = 1; void gx; void gy;
    };
    fleche(q, VERT, 0.08);
    if (qn != null) {
      const k = 0.5 + 0.5 * Math.sin(R.t * 18);
      ctx.strokeStyle = `rgba(255,93,93,${0.35 + 0.4 * k})`; ctx.lineWidth = 4; ctx.strokeRect(e.x + 3, e.y + 3, e.w - 6, e.h - 6);
      fleche(qn, C.rouge, 0.12 + 0.18 * k);
      ctx.fillStyle = `rgba(255,93,93,${0.5 + 0.5 * k})`; ctx.font = '700 13px "Chakra Petch", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('PIVOT ' + Math.max(0, r).toFixed(1) + ' s', e.x + e.w / 2, e.y + 18);
    }
  }

  /* ---------- vents d'hydrogène (sur la coque) ---------- */
  PF.module('ventH2', {
    cree(e, W, o) { e.w = o.l * T; e.h = o.h * T; e.calque = -1; e.cyc = o.cycle || [1.5, 2.8]; e.dec = o.phase || 0; e.f = o.force || 470; },
    temps(e, W) { return (W.n * DT + e.dec) % (e.cyc[0] + e.cyc[1]); },
    force(e, W) { // la rafale souffle pendant cyc[0] s après cyc[1] s de calme, en montant et en retombant en 0,3 s
      const t = this.temps(e, W), off = e.cyc[1];
      if (t < off) return 0;
      const k = t - off; return -e.f * Math.max(0, Math.min(1, k / 0.3, (e.cyc[0] - k) / 0.3));
    },
    maj(e, W) { const t = this.temps(e, W), a = e.cyc[1] - 1; if (t >= a && t - DT < a && pres(e, W.p, 2)) sig(W, 'rafale', centre(W.p)); },
    dessin(ctx, e, R) {
      const W = R.W, f = -this.force(e, W) / e.f, t = this.temps(e, W), avant = t > e.cyc[1] - 1 && t < e.cyc[1];
      if (f <= 0.02 && !avant) return;
      const x0 = Math.max(e.x, R.cam.x - R.vw), x1 = Math.min(e.x + e.w, R.cam.x + R.vw), y0 = Math.max(e.y, R.cam.y - R.vh), y1 = Math.min(e.y + e.h, R.cam.y + R.vh);
      const n = avant ? 18 : 70, L = x1 - x0;
      for (let i = 0; i < n; i++) {
        const x = x1 - ((i * 211.3 + R.t * (avant ? 300 : 1500)) % (L + 200)), y = y0 + ((i * 67.7) % Math.max(1, y1 - y0));
        ctx.globalAlpha = avant ? 0.2 : 0.18 + 0.3 * f; ctx.fillStyle = i % 3 ? '#f0dcbe' : '#bfe8ff';
        ctx.fillRect(x, y, avant ? 18 : 40 + (i % 5) * 22, 1.6);
      }
      ctx.globalAlpha = 1;
    }
  });

  /* ---------- ennemis ---------- */
  function contactLocal(W, e) { // contact dans le repère de Muski : on écrase en tombant vers son « bas »
    const p = W.p;
    if (p.mort > 0 || !PF.chev(p, e)) return 0;
    const [rx, ry] = versLocal(p.q || 0, (e.x + e.w / 2) - (p.x + p.w / 2), (e.y + e.h / 2) - (p.y + p.h / 2));
    if (p.vy > 0 && ry > 8 && ry > Math.abs(rx) * 0.5) {
      p.vy = -(W.inPrev.saut ? W.PH.rebondTenu : W.PH.rebond); p.saute = !!W.inPrev.saut; p.coupe = false; p.dashAir = true;
      return 2;
    }
    PF.blesser(W, e.x + e.w / 2);
    return 1;
  }

  PF.module('drone', { // drone de maintenance : suit son rail (rectangle l × h tuiles) quelle que soit la gravité
    cree(e, W, o) {
      e.w = 24; e.h = 24; e.ax = e.x + T / 2; e.ay = e.y + T / 2; e.L = (o.l != null ? o.l : 3) * T; e.H = (o.h || 0) * T;
      e.per = 2 * (e.L + e.H); e.v = o.v || 80; e.s0 = (o.depart || 0) * e.per; e.s = e.s0; e.ennemi = true; this.place(e);
    },
    place(e) {
      const s = ((e.s % e.per) + e.per) % e.per, L = e.L, H = e.H; let x, y;
      if (s < L) { x = e.ax + s; y = e.ay; } else if (s < L + H) { x = e.ax + L; y = e.ay + s - L; }
      else if (s < 2 * L + H) { x = e.ax + L - (s - L - H); y = e.ay + H; } else { x = e.ax; y = e.ay + H - (s - 2 * L - H); }
      e.x = x - 12; e.y = y - 12;
    },
    maj(e, W, dt) { e.s = (e.s + e.v * dt) % e.per; this.place(e); if (contactLocal(W, e) === 2) PF.tuer(W, e, { ecrase: true }); },
    reapparition(e) { if (!e.mort) { e.s = e.s0; this.place(e); } },
    dessin(ctx, e, R) {
      const x = e.x + 12, y = e.y + 12, g = 0.5 + 0.5 * Math.sin(R.t * 8 + e.ax);
      if (e.L || e.H) { ctx.strokeStyle = 'rgba(232,194,90,.16)'; ctx.lineWidth = 3; ctx.setLineDash([2, 6]); ctx.strokeRect(e.ax, e.ay, e.L, e.H); ctx.setLineDash([]); }
      D.halo(ctx, x, y, 22, OR, 0.25 + 0.15 * g);
      ctx.fillStyle = '#26332f'; ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.fill();
      ctx.strokeStyle = OR; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.stroke();
      ctx.save(); ctx.translate(x, y); ctx.rotate(R.t * 6);
      ctx.fillStyle = '#4d6158'; for (let k = 0; k < 4; k++) { ctx.rotate(TAU / 4); ctx.fillRect(9, -2, 6, 4); }
      ctx.restore();
      ctx.fillStyle = C.sombre; ctx.beginPath(); ctx.arc(x, y, 5.5, 0, TAU); ctx.fill();
      ctx.fillStyle = C.rouge; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill(); D.halo(ctx, x, y, 10, C.rouge, 0.5);
    }
  });

  PF.module('soudeur', { // robot-soudeur de l'Aube : quand Muski a dépassé sa brèche, il va la ressouder (2,2 s)
    cree(e, W, o) {
      e.w = 26; e.h = 28; e.x += 3; e.y += T - e.h; e.x0 = e.x; e.y0 = e.y; e.vx = -40; e.vy = 0; e.ennemi = true; e.etat = 'ronde'; e.t = 0; e.fait = false;
      const sec = W.s.def.sections[o.sec] || { _x0: 0, _y0: 0 };
      e.breche = (o.breche || []).map(([x, y]) => [x + sec._x0, y + sec._y0]);
    },
    bornes(e) { const xs = e.breche.map(b => b[0]); return { x0: Math.min(...xs) * T, x1: (Math.max(...xs) + 1) * T, y: e.breche[0][1] * T }; },
    maj(e, W, dt) {
      const p = W.p;
      e.vy = Math.min(e.vy + 2500 * dt, 800);
      if (PF.bougerY(W, e, e.vy * dt) === 1) e.vy = 0;
      const B = e.breche.length ? this.bornes(e) : null;
      if (e.etat === 'ronde') {
        if (B && !e.fait && p.mort <= 0 && p.x > B.x1 + T && Math.abs(p.y + p.h - B.y) < T * 3) e.etat = 'va';
        else {
          if (PF.bougerX(W, e, e.vx * dt) || Math.abs(e.x - e.x0) > T * 3 && Math.sign(e.x - e.x0) === Math.sign(e.vx)) e.vx = -e.vx;
          else if (e.vy === 0) { const fx = e.vx > 0 ? e.x + e.w + 2 : e.x - 2; if (!PF.solideSous(W, fx, e.y + e.h + 4)) e.vx = -e.vx; }
        }
      } else if (e.etat === 'va') {
        const droite = e.x + e.w / 2 > (B.x0 + B.x1) / 2, cible = droite ? B.x1 + 2 : B.x0 - e.w - 2, d = cible - e.x;
        if (Math.abs(d) < 3) { e.etat = 'soude'; e.t = 2.2; e.vx = droite ? -1 : 1; }
        else { e.vx = Math.sign(d) * 70; PF.bougerX(W, e, e.vx * dt); }
      } else if (e.etat === 'soude') {
        e.t -= dt;
        if (W.n % 10 === 0) sig(W, 'soudure', { x: e.vx < 0 ? e.x - 2 : e.x + e.w + 2, y: e.y + e.h - 4 });
        if (e.t <= 0) {
          if (e.breche.some(([x, y]) => PF.chevTuile(W, p, y * W.s.cols + x))) e.t = 0.3; // jamais sur Muski
          else { PF.ajoute(W, 'soudure', { tuiles: e.breche }); e.fait = true; e.etat = 'ronde'; sig(W, 'soude', { x: (B.x0 + B.x1) / 2, y: B.y }); }
        }
      }
      if (e.y > W.s.H + 64) e.mort = true;
      if (PF.contactEnnemi(W, e) === 2) PF.tuer(W, e, { ecrase: true });
    },
    reapparition(e) { if (!e.mort) Object.assign(e, { x: e.x0, y: e.y0, vx: -40, vy: 0, etat: 'ronde', fait: false }); },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, f = e.vx > 0 ? 1 : -1, soude = e.etat === 'soude', st = Math.sin(R.t * 12 + x * 0.1);
      ctx.fillStyle = '#1b1714'; ctx.fillRect(x + 3, y + 22 + (st > 0 ? 1 : 0), 7, 6); ctx.fillRect(x + 16, y + 22 + (st > 0 ? 0 : 1), 7, 6);
      ctx.fillStyle = '#3d554c'; D.rr(ctx, x + 1, y + 8, 24, 16, 4); ctx.fill();
      ctx.fillStyle = OR; ctx.fillRect(x + 3, y + 18, 20, 3);
      ctx.fillStyle = '#26332f'; D.rr(ctx, x + 5, y, 16, 11, 4); ctx.fill();
      ctx.fillStyle = soude ? '#ffe9a8' : '#1b2622'; ctx.fillRect(x + 8, y + 3, 10, 4); // visière de soudeur
      ctx.strokeStyle = C.metalC; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 13 + f * 9, y + 14); ctx.lineTo(x + 13 + f * 17, y + 20 + (soude ? Math.sin(R.t * 30) * 2 : 0)); ctx.stroke();
      if (soude) { const sx = x + 13 + f * 18, sy = y + 22; D.halo(ctx, sx, sy, 22, '#bfe8ff', 0.7 + 0.3 * Math.sin(R.t * 50)); ctx.fillStyle = '#fff'; ctx.fillRect(sx - 2, sy - 2, 4, 4); }
    }
  });

  PF.module('soudure', { // tôles soudées sur des cases (bloquent, tiennent les bottes) ; l'arc à souder les découpe
    cree(e, W, o) {
      e.tuiles = o.tuiles || [...Array(o.h || 1)].map((_, i) => [o.x, o.y + i]);
      const xs = e.tuiles.map(t => t[0]), ys = e.tuiles.map(t => t[1]);
      e.cx0 = Math.min(...xs); e.cy0 = Math.min(...ys); e.cx1 = Math.max(...xs) + 1; e.cy1 = Math.max(...ys) + 1;
      e.x = e.cx0 * T - 12; e.y = e.cy0 * T - 12; e.w = (e.cx1 - e.cx0) * T + 24; e.h = (e.cy1 - e.cy0) * T + 24;
      e.ennemi = true; e.permanent = !!o.permanent;
      e.tuiles.forEach(([x, y]) => { W.mod[y * W.s.cols + x] = 2; });
    },
    ouvrir(e, W) { e.tuiles.forEach(([x, y]) => { delete W.mod[y * W.s.cols + x]; }); e.mort = true; },
    maj(e, W) { // l'arc tiré à bout portant naît déjà dans la tôle et meurt sur la case avant de la toucher : la soudure le rattrape elle-même
      if (e.mort) return;
      for (const o of W.ents) if (o.type === 'tir' && o.x < e.x + e.w && o.x + o.w > e.x && o.y < e.y + e.h && o.y + o.h > e.y) { o.mort = true; this.touche(e, W); return; }
    },
    touche(e, W) { this.ouvrir(e, W); sig(W, 'decoupe', { x: e.x + e.w / 2, y: e.y + e.h / 2 }); return true; },
    reapparition(e, W) { if (!e.permanent && !e.mort) this.ouvrir(e, W); }, // le passage ressoudé par un soudeur se rouvre au retour à la borne
    dessin(ctx, e, R) {
      for (const [cx, cy] of e.tuiles) {
        const X = cx * T, Y = cy * T;
        ctx.fillStyle = '#3b5048'; ctx.fillRect(X, Y, T, T); ctx.fillStyle = '#2c3d37'; ctx.fillRect(X + 3, Y + 3, T - 6, T - 6);
        ctx.strokeStyle = OR; ctx.lineWidth = 2; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.moveTo(X + 2, Y + 2); ctx.lineTo(X + T - 2, Y + T - 2); ctx.moveTo(X + T - 2, Y + 2); ctx.lineTo(X + 2, Y + T - 2); ctx.stroke(); ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffe9a8'; ctx.globalAlpha = 0.4 + 0.3 * Math.sin(R.t * 3 + cx); ctx.fillRect(X, Y + T / 2 - 1, T, 2); ctx.globalAlpha = 1;
      }
    }
  });

  PF.module('caisse', { // module fou : caisse de cargaison qui glisse vers le « bas » de sa salle ; posée, c'est du métal
    cree(e, W) { e.w = T; e.h = T; e.x0 = e.x; e.y0 = e.y; e.v = 0; e.repos = false; e.q = -1; },
    idx(e, W) { return Math.round(e.y / T) * W.s.cols + Math.round(e.x / T); },
    maj(e, W, dt) {
      const q = gravPoint(W, e.x + T / 2, e.y + T / 2), [gx, gy] = versMonde(q, 0, 1);
      if (e.repos) {
        if (e.q === q) return;
        e.q = q;
        const cx = Math.round(e.x / T), cy = Math.round(e.y / T);
        if (PF.solide(W, cx + gx, cy + gy)) return;
        delete W.mod[this.idx(e, W)]; e.repos = false; e.v = 0;
      }
      e.q = q;
      if (gx) e.y = Math.round(e.y / T) * T; else e.x = Math.round(e.x / T) * T;
      e.v = Math.min(e.v + 2000 * dt, 720);
      let reste = e.v * dt, pose = false;
      while (reste > 0 && !pose) {
        const s = Math.min(reste, 8); reste -= s;
        const nx = e.x + gx * s, ny = e.y + gy * s;
        const tx = gx > 0 ? Math.floor((nx + T - 0.01) / T) : gx < 0 ? Math.floor(nx / T) : Math.round(nx / T);
        const ty = gy > 0 ? Math.floor((ny + T - 0.01) / T) : gy < 0 ? Math.floor(ny / T) : Math.round(ny / T);
        if (PF.solide(W, tx, ty)) { if (gx) e.x = (tx - gx) * T; else e.y = (ty - gy) * T; pose = true; }
        else { e.x = nx; e.y = ny; }
      }
      const p = W.p;
      if (pose) {
        if (PF.chev(p, e)) { e.v = 0; return; } // pas sur Muski : on attend qu'il parte
        if (e.v > 220) sig(W, 'caisse', { x: e.x + T / 2, y: e.y + T / 2 });
        e.repos = true; e.v = 0; W.mod[this.idx(e, W)] = 2; return;
      }
      if (e.v > 140) {
        if (p.mort <= 0 && PF.chev(p, { x: e.x + 3, y: e.y + 3, w: T - 6, h: T - 6 })) PF.blesser(W, e.x + T / 2);
        for (const o of W.ents) if (o.type === 'drone' && !o.mort && PF.chev(o, e)) PF.tuer(W, o, { ecrase: true }); // les modules écrasent les drones
      }
      if (e.y > W.s.H + 64) e.mort = true;
    },
    reapparition(e, W) { if (e.repos) delete W.mod[this.idx(e, W)]; Object.assign(e, { x: e.x0, y: e.y0, v: 0, repos: false, q: -1 }); },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, vite = !e.repos && e.v > 140;
      if (vite) D.halo(ctx, x + 16, y + 16, 30, C.rouge, 0.35);
      ctx.fillStyle = '#5b4a2a'; ctx.fillRect(x + 1, y + 1, T - 2, T - 2);
      ctx.fillStyle = '#7a6438'; ctx.fillRect(x + 3, y + 3, T - 6, T - 6);
      ctx.strokeStyle = '#2b2414'; ctx.lineWidth = 2; ctx.strokeRect(x + 5, y + 5, T - 10, T - 10);
      ctx.beginPath(); ctx.moveTo(x + 5, y + 5); ctx.lineTo(x + T - 5, y + T - 5); ctx.stroke();
      ctx.fillStyle = vite ? C.rouge : VERT; ctx.fillRect(x + 12, y + 2, 8, 3);
      ctx.fillStyle = OR; ctx.font = '700 6px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText('ARCHE', x + 16, y + T - 6);
    }
  });

  /* ---------- le boss : l'Intendant de l'Arche ----------
     Une sphère au centre d'une salle carrée de métal. Elle se réveille quand Muski entre (la grille se ferme).
     Quatre disjoncteurs, un par paroi, s'allument l'un après l'autre (n = 0 gauche, 1 haut, 2 droite, 3 bas).
     Chaque coupure : sirène 1,5 s, puis TOUTE l'arène pivote d'un quart de tour (q = 1, 2, 3) : le prochain
     disjoncteur est toujours sur une paroi voisine du nouveau sol ; on y va avec les bottes (coins automatiques).
     Elle tire des orbes lentes, son drone tourne sur un rail, ses deux modules glissent à chaque pivot (ils
     écrasent le drone s'il est sur leur chemin). Contact avec la sphère = un coup. Au 4e : « Alors finissez-la. » */
  PF.module('intendant', {
    cree(e, W, o) {
      e.w = o.l * T; e.h = o.h * T; e.zoneG = true; e.boss = true; e.ennemi = false;
      e.cx = e.x + e.w / 2; e.cy = e.y + e.h / 2; e.R = 34;
      Object.assign(e, { pvMax: 6, pv: 6, etat: 'dort', qa: 0, qn: 0, piv: 0, t: 0, cd: 2, dernier: -1 });
    },
    q(e) { return e.qa; },
    // test Confins 2 (« les interrupteurs s'allument 6 fois, n'importe lequel, pas automatiquement la suite ») : six coupures ; à chaque fois,
    // un autre disjoncteur s'allume, tiré au hasard parmi ceux du sol et des deux parois voisines — jamais celui d'en face, au plafond
    // (sol selon le quart de tour : bas, gauche, haut, droite). Test Confins 3 (« pas aléatoire ») : un vrai tirage à chaque fois, différent
    // à chaque essai, et la salle pivote d'un quart de tour à gauche OU à droite au hasard. Tirage fixe seulement quand le robot de test est chargé.
    alea(e, k) {
      if (!window.FuskiBotPF) return Math.random();
      const v = Math.sin((k * 17.3 + 4.1) * 12.9898) * 43758.5453; return v - Math.floor(v);
    },
    activer(e, W) {
      const h = this.alea(e, e.pvMax - e.pv);
      const SOL = ['b', 'g', 'h', 'd'], FACE = { b: 'h', h: 'b', g: 'd', d: 'g' }, plafond = FACE[SOL[e.qa % 4]];
      const cotes = {}; W.ents.forEach(o => { if (o.type === 'disjoncteur') cotes[o.n] = o.cote; });
      const libres = [0, 1, 2, 3].filter(n => n !== e.dernier && cotes[n] !== plafond), n = libres[Math.floor(h * libres.length) % libres.length];
      e.actifN = n;
      W.ents.forEach(o => { if (o.type === 'disjoncteur') { o.actif = o.n === n; if (o.actif) o.coupe = false; } });
    },
    maj(e, W, dt) {
      const p = W.p, c = centre(p);
      if (e.piv > 0) { e.piv -= dt; if (e.piv <= 0) { e.piv = 0; e.qa = e.qn; sig(W, 'pivot', { x: e.cx, y: e.cy, grand: true }); if (e.etat === 'combat') this.activer(e, W); } }
      switch (e.etat) {
        case 'dort':
          if (p.mort <= 0 && c.x > e.x + T * 1.5 && c.x < e.x + e.w && c.y > e.y && c.y < e.y + e.h) {
            e.etat = 'reveil'; e.t = 1.6; PF.grilles(W, 'entree', 'fermer'); W.m6 = W.m6 || {}; W.m6.alarme = 1;
            sig(W, 'intendant', { x: e.cx, y: e.cy });
          }
          return;
        case 'reveil': e.t -= dt; if (e.t <= 0) { e.etat = 'combat'; e.cd = 1.4; this.activer(e, W); } break;
        case 'combat':
          e.cd -= dt;
          if (e.cd <= 0 && p.mort <= 0) {
            e.cd = 2.7 - 0.25 * (e.pvMax - e.pv);
            const a0 = Math.atan2(c.y - e.cy, c.x - e.cx), v = 150;
            for (const da of [-0.32, 0, 0.32]) { // test Confins 1 : trois fois plus de tirs, en éventail
              const ux = Math.cos(a0 + da), uy = Math.sin(a0 + da);
              PF.ajoute(W, 'plasma', { x: e.cx + ux * 40 - 5, y: e.cy + uy * 40 - 5, vx: ux * v, vy: uy * v, w: 10, h: 10, vie: 6, ephemere: true });
            }
            PF.ev(W, 'pew', { x: e.cx, y: e.cy });
          }
          break;
        case 'meurt':
          e.t -= dt;
          if (W.n % 9 === 0) sig(W, 'etincelleBoss', { x: e.cx + Math.sin(W.n) * 30, y: e.cy + Math.cos(W.n * 1.7) * 30 });
          if (e.t <= 0 && e.piv <= 0) {
            e.mort = true; W.st.ennemis++; if (W.m6) W.m6.alarme = 0;
            PF.grilles(W, 'entree', 'ouvrir'); PF.grilles(W, 'sortie', 'ouvrir');
            sig(W, 'vaincu', { x: e.cx, y: e.cy });
          }
          return;
      }
      if (p.mort <= 0 && e.etat !== 'dort') {
        const nx = Math.max(p.x, Math.min(e.cx, p.x + p.w)) - e.cx, ny = Math.max(p.y, Math.min(e.cy, p.y + p.h)) - e.cy;
        if (nx * nx + ny * ny < e.R * e.R) PF.blesser(W, e.cx);
      }
    },
    coupe(e, W) {
      e.pv--; e.dernier = e.actifN; sig(W, 'disjoncteur', { x: e.cx, y: e.cy, pv: e.pv, max: e.pvMax });
      if (e.pv <= 0) { e.etat = 'meurt'; e.t = 2.6; e.qn = 0; e.piv = e.qa ? 1.5 : 0; if (e.piv) sig(W, 'sirene', { x: e.cx, y: e.cy }); sig(W, 'finissez', { x: e.cx, y: e.cy }); }
      else { e.qn = (e.qa + (this.alea(e, e.pv + 40) < 0.5 ? 1 : 3)) % 4; e.piv = 1.5; sig(W, 'sirene', { x: e.cx, y: e.cy }); }
    },
    reapparition(e, W) { // retour à la borne : tout recommence, l'arène revient droite
      if (e.mort) return;
      if (e.etat !== 'dort') sig(W, 'intendantReset', {});
      Object.assign(e, { pv: e.pvMax, etat: 'dort', qa: 0, qn: 0, piv: 0, t: 0, cd: 2, dernier: -1 });
      PF.grilles(W, 'entree', 'ouvrir'); if (W.m6) W.m6.alarme = 0;
      W.ents.forEach(o => { if (o.type === 'disjoncteur') { o.coupe = false; o.actif = false; } });
    },
    dessin(ctx, e, R) {
      dessinSalle(ctx, e, R, e.qa, e.piv > 0 ? e.qn : null, e.piv);
      const x = e.cx, y = e.cy, on = e.etat !== 'dort', mort = e.etat === 'meurt', k = 0.5 + 0.5 * Math.sin(R.t * (on ? 5 : 1.2));
      // câbles vers les quatre parois
      ctx.strokeStyle = '#26332f'; ctx.lineWidth = 5;
      for (const [ax, ay] of [[e.x, y], [e.x + e.w, y], [x, e.y], [x, e.y + e.h]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ax, ay); ctx.stroke(); }
      ctx.strokeStyle = on && !mort ? `rgba(70,224,160,${0.25 + 0.3 * k})` : 'rgba(77,97,88,.4)'; ctx.lineWidth = 1.5;
      for (const [ax, ay] of [[e.x, y], [e.x + e.w, y], [x, e.y], [x, e.y + e.h]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ax, ay); ctx.stroke(); }
      // anneaux
      ctx.save(); ctx.translate(x, y);
      for (let i = 0; i < 2; i++) { ctx.save(); ctx.rotate(R.t * (on ? 0.9 : 0.15) * (i ? -1 : 1) + i); ctx.strokeStyle = OR; ctx.globalAlpha = 0.7; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(0, 0, 52, 14, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
      ctx.globalAlpha = 1; ctx.restore();
      D.halo(ctx, x, y, 90, mort ? C.ambre : on ? VERT : '#2f433b', mort ? 0.3 + 0.3 * Math.random() : on ? 0.25 + 0.15 * k : 0.15);
      ctx.fillStyle = '#1b2622'; ctx.beginPath(); ctx.arc(x, y, e.R, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2f433b'; ctx.beginPath(); ctx.arc(x - 6, y - 8, e.R - 8, 0, TAU); ctx.fill();
      for (let i = 0; i < e.pvMax; i++) { const a = i * TAU / e.pvMax - Math.PI / 2; ctx.fillStyle = i < e.pv ? (on ? VERT : '#3d7a62') : '#4d2a2a'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * (e.R - 6), y + Math.sin(a) * (e.R - 6), 3.5, 0, TAU); ctx.fill(); }
      // l'œil : il suit Muski
      const p = R.W.p, a = Math.atan2(p.y - y, p.x - x), ex = x + Math.cos(a) * 8, ey = y + Math.sin(a) * 8;
      ctx.fillStyle = C.sombre; ctx.beginPath(); ctx.arc(ex, ey, 12, 0, TAU); ctx.fill();
      const oeil = mort ? C.ambre : on ? (e.piv > 0 ? C.rouge : VERT) : '#2a4a3e';
      ctx.fillStyle = oeil; ctx.beginPath(); ctx.arc(ex + Math.cos(a) * 3, ey + Math.sin(a) * 3, on ? 6 : 3, 0, TAU); ctx.fill();
      if (on) D.halo(ctx, ex, ey, 26, oeil, 0.6);
      ctx.fillStyle = OR; ctx.font = '700 7px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('INTENDANT · ARCHE', x, y + e.R + 12);
    }
  });

  PF.module('disjoncteur', { // disjoncteur de l'Intendant, fixé sur une paroi ; allumé = on le coupe en le touchant
    cree(e, W, o) { e.n = o.n || 0; e.cote = o.cote || 'g'; e.w = 30; e.h = 30; e.x += 1; e.y += 1; e.coupe = false; e.actif = false; },
    maj(e, W) {
      if (!e.actif || e.coupe || W.p.mort > 0) return;
      if (PF.chev(W.p, { x: e.x - 4, y: e.y - 4, w: e.w + 8, h: e.h + 8 })) {
        e.coupe = true; e.actif = false;
        const b = W.ents.find(o => o.type === 'intendant' && !o.mort); if (b) PF.MOD.intendant.coupe(b, W);
      }
    },
    reapparition(e) { e.coupe = false; e.actif = false; },
    dessin(ctx, e, R) {
      const cx = e.x + 15, cy = e.y + 15, a = { g: Math.PI / 2, h: Math.PI, d: -Math.PI / 2, b: 0 }[e.cote] || 0;
      if (e.actif) { // test Confins 1 : « on comprend pas le boss » → le prochain disjoncteur se voit de loin
        D.halo(ctx, cx, cy, 64, OR, 0.5 + 0.3 * Math.sin(R.t * 9));
        const k = (R.t * 1.4) % 1; ctx.strokeStyle = `rgba(255,181,71,${1 - k})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 18 + k * 46, 0, TAU); ctx.stroke(); // onde qui s'élargit
        const p = R.W.p, px = p.x + p.w / 2, py = p.y + p.h / 2, d = Math.hypot(cx - px, cy - py);
        if (d > 90) { // pointillés de Muski au disjoncteur
          ctx.save(); ctx.setLineDash([4, 10]); ctx.lineDashOffset = -R.t * 40; ctx.strokeStyle = 'rgba(255,181,71,.55)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(px + (cx - px) / d * 30, py + (cy - py) / d * 30); ctx.lineTo(cx - (cx - px) / d * 26, cy - (cy - py) / d * 26); ctx.stroke(); ctx.restore();
        }
      }
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
      ctx.fillStyle = '#1b2622'; D.rr(ctx, -14, -6, 28, 22, 3); ctx.fill(); ctx.strokeStyle = e.actif ? OR : '#4d6158'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = e.coupe ? '#4d2a2a' : e.actif ? C.rouge : '#5a3030'; ctx.fillRect(-9, -2, 18, 6);
      ctx.strokeStyle = C.metalC; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(e.coupe ? 9 : -9, -12); ctx.stroke();
      ctx.fillStyle = e.coupe ? VERT : e.actif ? OR : '#6b7d75'; ctx.beginPath(); ctx.arc(e.coupe ? 9 : -9, -13, 3.5, 0, TAU); ctx.fill();
      ctx.restore();
    }
  });

  /* ---------- sons, barre du boss, alarme : le décor « m6 » (toujours dessiné) lit W.m6ev ---------- */
  const SON = (R, n) => { if (R.son) PF.son(n); };
  function lireM6(R) {
    const W = R.W, L = W && W.m6ev; if (!L || !L.length) return;
    W.m6ev = [];
    for (const e of L) {
      switch (e.k) {
        case 'sirene': SON(R, 'm6Sirene'); R.flash = Math.max(R.flash, 0.25); R.flashC = '255,93,93'; break;
        case 'pivot': SON(R, 'm6Pivot'); R.shake = e.grand ? 12 : 7; break;
        case 'aimant': SON(R, 'm6Aimant'); R.gerbe(e.x, e.y, 8, VERT, 110, 0); break;
        case 'lache': SON(R, 'm6Lache'); break;
        case 'aimantRate': SON(R, 'deny'); break;
        case 'coin': SON(R, 'm6Coin'); break;
        case 'rafale': SON(R, 'm6Rafale'); R.bandeau('Vent d’hydrogène', 'Colle tes bottes au métal, ou abrite-toi derrière une cloison', { c: '#bfe8ff', place: 'bas', d: 1.6 }); break;
        case 'soudure': if (Math.random() < 0.4) SON(R, 'm6Soudure'); R.gerbe(e.x, e.y, 4, OR, 160, 500); break;
        case 'soude': SON(R, 'cnClank'); R.bandeau('Le soudeur a refermé le passage', 'Il reste un détour… ou l’arc à souder', { c: OR, place: 'bas', d: 2.6 }); break;
        case 'decoupe': SON(R, 'm6Decoupe'); R.gerbe(e.x, e.y, 22, OR, 240, 300); R.anneau(e.x, e.y, '#bfe8ff', 50); break;
        case 'caisse': SON(R, 'm6Caisse'); R.shake = Math.max(R.shake, 3); R.poussiere(e.x, e.y, 5, '#7a6438'); break;
        case 'intendant': if (R.son) PF.musique('m6alarme'); SON(R, 'pfBoss'); R.shake = 10; R.bandeau('L’INTENDANT DE L’ARCHE', 'Coupe six fois le disjoncteur allumé. Les bottes tiennent quand tout tourne.', { c: VERT, place: 'haut', d: 3.8, grand: true }); break;
        case 'disjoncteur': SON(R, 'pfBossTouche'); R.shake = 6; R.gerbe(e.x, e.y, 16, OR, 240, 0); if (e.pv > 0) R.bandeau(`Disjoncteur coupé · ${(e.max || 6) - e.pv} / ${e.max || 6}`, 'L’arène va pivoter', { c: OR, place: 'bas', d: 1.8 }); break;
        case 'finissez': if (F.Sfx && F.Sfx.robot && R.son) F.Sfx.robot(5); R.bandeau('« Alors finissez-la. »', 'L’Intendant de l’Arche s’éteint.', { c: VERT, place: 'haut', d: 3.6, grand: true }); break;
        case 'etincelleBoss': R.gerbe(e.x, e.y, 5, Math.random() < 0.5 ? VERT : OR, 180); break;
        case 'intendantReset': if (R.son) PF.musique(R.W.s.def.musique); break;
        case 'vaincu': if (R.son) PF.musique(R.W.s.def.musique); SON(R, 'pfVictoire'); R.shake = 12; R.flash = 0.5; R.flashC = '70,224,160'; R.gerbe(e.x, e.y, 50, VERT, 360); R.anneau(e.x, e.y, OR, 140); R.bandeau('La voie est libre', 'L’Arche se tait. La balise est juste derrière.', { c: VERT, place: 'bas', d: 3 }); break;
      }
    }
  }
  PF.DECOR.m6 = (ctx, x, y, R) => {
    lireM6(R);
    const W = R.W;
    if (W.m6 && W.m6.alarme && R.son) { // l'Arche en alarme : le thème de l'Arche continue, une sirène bat la mesure
      if (!(R._m6al > R.t - 0.85)) { R._m6al = R.t; PF.son('m6Alarme'); }
    }
    const b = W.ents.find(o => o.type === 'intendant' && !o.mort);
    if (!b || b.etat === 'dort' || W.pilote || !R.hud) return;
    ctx.save(); ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
    const w = R.sw, bw = Math.min(420, w * 0.5), bx = w / 2 - bw / 2, by = R.sh - 46;
    ctx.textAlign = 'center'; ctx.font = '700 12px "Chakra Petch", sans-serif'; ctx.fillStyle = VERT; ctx.fillText('L’INTENDANT DE L’ARCHE · DISJONCTEURS', w / 2, by - 8);
    for (let i = 0; i < b.pvMax; i++) { ctx.fillStyle = i < b.pv ? VERT : 'rgba(77,97,88,.5)'; ctx.fillRect(bx + i * bw / b.pvMax + 2, by, bw / b.pvMax - 4, 10); }
    ctx.restore();
  };
  PF.DECOR.m6aide = (ctx, x, y, R) => { // panneau sans texte : ESPACE + aimant, une flèche vers le haut
    ctx.fillStyle = '#3a3024'; ctx.fillRect(x - 2, y - 24, 4, 24);
    ctx.fillStyle = '#1b2622'; D.rr(ctx, x - 17, y - 50, 34, 28, 4); ctx.fill(); ctx.strokeStyle = '#4d6158'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; D.rr(ctx, x - 14, y - 34, 28, 10, 2); ctx.stroke();
    ctx.fillStyle = C.ink; ctx.font = '700 6px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText('ESPACE', x, y - 27);
    D.icone(ctx, 'bottes', x - 6, y - 42, 10, VERT);
    ctx.fillStyle = VERT; const b = Math.sin(R.t * 4) * 2; D.poly(ctx, [[x + 7, y - 38 + b], [x + 11, y - 46 + b], [x + 15, y - 38 + b]]); ctx.fill();
  };
  PF.DECOR.serre = (ctx, x, y, R, e) => { // serre éteinte : bac, plantes sèches, dôme fêlé
    const s = e.taille || 1;
    ctx.strokeStyle = 'rgba(191,232,255,.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 46 * s, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 20 * s, y - 40 * s); ctx.lineTo(x - 6 * s, y - 28 * s); ctx.stroke();
    ctx.fillStyle = '#26332f'; ctx.fillRect(x - 40 * s, y - 10, 80 * s, 10);
    ctx.strokeStyle = '#6b5a3a'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) { const px = x - 32 * s + i * 13 * s, h = (14 + (i * 7) % 12) * s; ctx.beginPath(); ctx.moveTo(px, y - 10); ctx.quadraticCurveTo(px + 4, y - 10 - h * 0.6, px + (i % 2 ? 6 : -4), y - 10 - h); ctx.stroke(); }
    ctx.fillStyle = 'rgba(70,224,160,.4)'; ctx.fillRect(x - 3, y - 14, 3, 3);
  };
  PF.DECOR.cuve = (ctx, x, y, R, e) => { // cuve d'hydrogène (grand décor)
    const h = (e.haut || 6) * T;
    ctx.fillStyle = '#18221f'; D.rr(ctx, x - 34, y - h, 68, h, 30); ctx.fill();
    ctx.strokeStyle = '#2f433b'; ctx.lineWidth = 2; for (let yy = y - h + 40; yy < y - 10; yy += 36) { ctx.beginPath(); ctx.moveTo(x - 34, yy); ctx.lineTo(x + 34, yy); ctx.stroke(); }
    ctx.fillStyle = OR; ctx.font = '700 9px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('H₂', x, y - h / 2);
    const g = 0.5 + 0.5 * Math.sin(R.t * 2 + x); ctx.fillStyle = `rgba(191,232,255,${0.2 + 0.3 * g})`; ctx.fillRect(x - 2, y - h + 20, 4, h - 40);
  };
  PF.DECOR.hublot = (ctx, x, y, R) => { // hublot : Colosse qui défile dehors
    ctx.save(); ctx.beginPath(); ctx.arc(x, y - 40, 22, 0, TAU); ctx.clip();
    ctx.fillStyle = '#0b0f14'; ctx.fillRect(x - 22, y - 62, 44, 44);
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#c9a274' : '#f0dcbe'; ctx.fillRect(x - 30 + ((R.t * 6) % 12), y - 46 + i * 7, 60, 4); }
    ctx.restore();
    ctx.strokeStyle = '#3d554c'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y - 40, 23, 0, TAU); ctx.stroke();
    ctx.fillStyle = OR; for (let k = 0; k < 8; k++) { const a = k * TAU / 8; ctx.fillRect(x + Math.cos(a) * 23 - 1, y - 40 + Math.sin(a) * 23 - 1, 2, 2); }
  };

  /* ---------- lettres de grille réservées à M6 ---------- */
  Object.assign(PF.LEGENDE.objets, { Q: { type: 'caisse' }, R: { type: 'soudeur' }, T: { type: 'drone' } });

  /* ---------- sons et musique ----------
     Musique du niveau « m6arche » : le thème de l'Arche du jeu principal (« colosse »), ralenti, cuivres longs.
     Pendant l'Intendant « m6alarme » : le même thème plus rapide, deux tons d'alarme, plus la sirène du décor. */
  if (F.Sfx && F.Sfx.ajouteSon) {
    const S = F.Sfx;
    // « m6arche » : le thème de l'Arche (colosse) ralenti, cuivres longs et flûte lointaine ; « m6alarme » : le même, en alarme
    const ARCHE = { root: 98, ch: [[0, 7, 12, 16], [-4, 3, 8, 12], [-2, 5, 10, 14], [-7, 0, 5, 9]], mel: [0, 2, 4, 5, 7, 9, 11, 12] };
    S.ajouteTheme('m6arche', Object.assign({ beat: 0.82 }, ARCHE));
    S.ajouteTheme('m6alarme', Object.assign({ beat: 60 / 138 / 2 }, ARCHE));
    if (S.themeJeu) {
      S.themeJeu('m6arche', m => {
        if (m.b === 0) { m.pad(m.ch.map(x => m.h(x - 12)), m.t, 16 * m.beat, m.out); m.drone(m.h(m.ch[0] - 24), m.t, 16 * m.beat, m.out); }
        if (m.b === 0 || m.b === 8) m.brass(m.h(m.mel[(Math.floor(m.s / 16) * 2 + m.b / 8) % m.mel.length]), m.t, m.beat * 7, 0.04, m.out);
        if (m.b === 4 && Math.floor(m.s / 16) % 2) m.flute(m.h(m.melN() + 12), m.t, m.beat * 3, 0.035, m.out);
        if (m.R() < 0.04) m.bell(m.h(m.melN() + 24), m.t, 0.025, m.out);
      });
      S.themeJeu('m6alarme', m => {
        if (m.b === 0) m.drone(m.h(m.ch[0] - 24), m.t, 16 * m.beat, m.out);
        if (m.b % 4 === 0) m.kick(m.t, m.out);
        if (m.b % 2 === 1) m.tick(m.t, 0.025, 6000, m.out);
        if (m.b === 0 || m.b === 8) { m.soft(m.h(12), m.t, m.beat * 3, 0.045, 'square', m.out); m.soft(m.h(11), m.t + m.beat * 4, m.beat * 3, 0.045, 'square', m.out); } // deux tons d'alarme
        if (m.b === 0) m.brass(m.h(m.mel[Math.floor(m.s / 16) % m.mel.length]), m.t, m.beat * 6, 0.05, m.out);
      });
    }
    S.ajouteSon('m6Sirene', () => { S.tone(440, { type: 'sawtooth', d: 0.7, v: 0.05, glide: 1.7, filt: 2200 }); S.tone(750, { type: 'sawtooth', t: 0.75, d: 0.7, v: 0.05, glide: 0.6, filt: 2200 }); });
    S.ajouteSon('m6Pivot', () => { S.noise({ d: 1, v: 0.35, f: 220, f2: 60 }); S.tone(55, { d: 1.1, v: 0.3, glide: 0.6 }); S.tone(330, { type: 'square', t: 0.05, d: 0.5, v: 0.03, glide: 0.5, filt: 900 }); });
    S.ajouteSon('m6Aimant', () => { S.tone(170, { type: 'square', d: 0.08, v: 0.06, filt: 1200 }); S.tone(1250, { type: 'sine', t: 0.02, d: 0.28, v: 0.05, glide: 0.8 }); });
    S.ajouteSon('m6Lache', () => S.tone(900, { type: 'sine', d: 0.14, v: 0.04, glide: 0.5 }));
    S.ajouteSon('m6Coin', () => S.tone(1500, { type: 'triangle', d: 0.05, v: 0.03 }));
    S.ajouteSon('m6Rafale', () => { S.noise({ a: 0.4, d: 1.6, v: 0.22, type: 'bandpass', f: 800, f2: 2600, q: 0.8 }); S.tone(1900, { type: 'sine', a: 0.3, d: 1, v: 0.015, glide: 1.3 }); });
    S.ajouteSon('m6Soudure', () => { S.noise({ d: 0.08, v: 0.1, type: 'highpass', f: 4200 }); S.tone(2600 + Math.random() * 900, { type: 'square', d: 0.03, v: 0.015, filt: 6000 }); });
    S.ajouteSon('m6Decoupe', () => { S.noise({ d: 0.45, v: 0.25, type: 'bandpass', f: 2600, q: 2 }); S.tone(320, { type: 'sawtooth', d: 0.35, v: 0.05, glide: 0.4, filt: 1500 }); });
    S.ajouteSon('m6Caisse', () => { S.noise({ d: 0.22, v: 0.35, f: 320 }); S.tone(90, { d: 0.28, v: 0.25, glide: 0.6 }); });
    S.ajouteSon('m6Alarme', () => { S.tone(784, { type: 'square', d: 0.16, v: 0.03, filt: 2500 }); S.tone(587, { type: 'square', t: 0.22, d: 0.16, v: 0.03, filt: 2500 }); S.tone(98, { d: 0.35, v: 0.07 }); });
  }

  /* ---------- fond : les bandes de Colosse défilent sous la coque, l'Arche au loin ---------- */
  const BANDES = ['#f0dcbe', '#d8b98a', '#c9a274', '#e3c79c', '#b88a5a', '#f0dcbe', '#cfae80', '#a8784c'];
  function fond(ctx, o) {
    const { w, h, W, t, s, cx } = o, rv = W.rotVue || 0, Dg = Math.hypot(w, h);
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-rv); ctx.translate(-w / 2, -h / 2);
    if (F.beau && F.B.fondArche(ctx, o, Dg)) { ctx.restore(); return; }
    // l'Arche au loin : modules, serres, cuves, en silhouettes
    const l1 = cx * 0.05 * s, hz = h * 0.6;
    ctx.fillStyle = '#121c1a';
    for (let k = -2; k < 9; k++) {
      const X = ((k * 260 - l1) % 2340 + 2340) % 2340 - 300;
      ctx.fillRect(X, hz - 70, 120, 26); ctx.fillRect(X + 40, hz - 110, 30, 50);
      ctx.beginPath(); ctx.arc(X + 180, hz - 52, 34, Math.PI, 0); ctx.fill();
      ctx.fillStyle = 'rgba(70,224,160,.5)'; if (Math.sin(t * 1.3 + k * 2) > 0.5) ctx.fillRect(X + 52, hz - 106, 3, 3); ctx.fillStyle = '#121c1a';
    }
    // Colosse : bandes beiges et ocres qui défilent, bords ondulés
    const bh = h * 0.07, y0 = hz - 10;
    for (let i = 0; i < 12; i++) {
      const y = y0 + i * bh, sp = (t * (6 + i * 3) + cx * 0.08 * s * (1 + i * 0.15));
      ctx.fillStyle = BANDES[i % BANDES.length]; ctx.globalAlpha = 0.55 + 0.04 * i;
      ctx.beginPath(); ctx.moveTo(-Dg, y + bh * 2);
      for (let x = -Dg; x <= w + Dg; x += 40) ctx.lineTo(x, y + Math.sin((x + sp) * 0.006 + i) * bh * 0.35);
      ctx.lineTo(w + Dg, y + bh * 2 + Dg); ctx.lineTo(-Dg, y + bh * 2 + Dg); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // la grande tempête de Colosse (tache) et la brume d'hydrogène
    const tx = ((w * 0.7 - cx * 0.06 * s + t * 4) % (w + 400) + w + 400) % (w + 400) - 200;
    ctx.fillStyle = 'rgba(168,120,76,.55)'; ctx.beginPath(); ctx.ellipse(tx, y0 + bh * 3.4, 70, 20, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(240,220,190,.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(tx, y0 + bh * 3.4, 50, 12, 0, 0, TAU); ctx.stroke();
    const g = ctx.createLinearGradient(0, hz - 60, 0, hz + 40); g.addColorStop(0, 'rgba(191,232,255,0)'); g.addColorStop(1, 'rgba(191,232,255,.12)');
    ctx.fillStyle = g; ctx.fillRect(-Dg, hz - 60, w + Dg * 2, 100);
    ctx.restore();
  }

  /* ===================== LE NIVEAU ===================== */
  /* Points de passage du robot de test (outils/bot-plateforme.js, champ test.route), en tuiles de la grande grille.
     Les quatre disjoncteurs : le robot vise le disjoncteur allumé (dist), le point est atteint quand il est coupé. */
  const disj = n => ({
    n: 'disjoncteur ' + (n + 1),
    atteint: W => { const b = W.ents.find(o => o.type === 'intendant'); return !b || b.mort || b.pv <= b.pvMax - 1 - n; },
    dist: W => { const d = W.ents.find(o => o.type === 'disjoncteur' && o.actif), p = W.p; return d ? Math.hypot(p.x + p.w / 2 - d.x - 15, p.y + p.h / 2 - d.y - 15) : 0; }
  });
  PF.niveau({
    id: 'arche',
    renfort: { type: 'drone', n: 2, vol: true }, // test Confins 1 : plus d'ennemis (monde.js, renfort)
    nom: 'L’Arche inachevée',
    resume: 'Dans le ciel de Colosse, l’Arche de l’Aube tourne sur elle-même. Le bas change de côté. Colle-toi au métal.',
    monde: 'M6',
    test: {
      boss: { x: 226, y: 9, pouvoir: 'bottes' }, // ?scenario=confins-m6-boss : à la borne du couloir, juste avant l'arène
      route: [
        { x: 6, y: 32, n: 'bottes' }, { x: 12, y: 32 }, { x: 18, y: 29, n: 'sous la poutre' }, { x: 25, y: 32 },
        { x: 33, y: 32 }, { x: 33, y: 27, n: 'mur' }, { x: 35, y: 24, n: 'haut du mur' }, { x: 39, y: 32 }, { x: 48, y: 32 }, { x: 60, y: 32 }, { x: 66, y: 32, n: 'borne 1' },
        { x: 78, y: 32, n: 'coque' }, { x: 88, y: 32 }, { x: 102, y: 32 }, { x: 113, y: 32 }, { x: 124, y: 29, n: 'cabine' }, { x: 131, y: 32 }, { x: 138, y: 32, n: 'borne 2' },
        { x: 147, y: 32 }, { x: 154, y: 32, n: 'serres' }, { x: 168, y: 32 }, { x: 173, y: 32, n: 'salle qui tourne' }, { x: 186, y: 28, n: 'paroi droite' }, { x: 190, y: 24, n: 'couloir' },
        { x: 199, y: 32 }, { x: 202, y: 32, n: 'borne 4' },
        { x: 208, y: 32, n: 'cuves' }, { x: 213, y: 32 }, { x: 214, y: 8, n: 'plafond des cuves' }, { x: 219, y: 8 }, { x: 226, y: 9, n: 'borne 5' },
        { x: 236, y: 20, n: 'arène' }, disj(0), disj(1), disj(2), disj(3), disj(4), disj(5), { boss: true, n: 'Intendant' }, { x: 252, y: 20 }, { x: 262, y: 20, n: 'balise' }
      ]
    },
    tempsObjectif: 80, // 1:20, demandé au test Confins 1 (robot, bottes seules, boss compris : 49,03 s)
    musique: 'm6arche',     // reprise lente du thème de l'Arche du jeu principal (« colosse ») ; l'Intendant : « m6alarme »
    replique: 'Ils l’ont construite pour partir. Ils ne l’ont jamais finie.',
    palette: {
      ciel: ['#05080c', '#0d1719', '#3a3226'],
      brume: 'rgba(216,185,138,.16)',
      roche: ['#1d2925', '#1a2521'], rocheBord: ['#3d554c', '#2c3d37'], herbe: 'rgba(70,224,160,.55)', cristal: [OR, '#fff2c0'],
      metal: ['#2a463b', '#18291f', '#7fd9b0']
    },
    blindage: { plaque: '#2f8f6a', ombre: '#1c5a43', reflet: 'rgba(240,220,150,.5)', rivet: '#e8c25a' }, // coque de l'Arche, verte et dorée
    fond,
    deplacement,            // la gravité qui tourne (voir en tête de fichier)
    couleurDepart: 0,
    sections: [
      { // 1 · apprendre les bottes : la poutre au-dessus des pics (plafond), le mur à gravir (coins), le soudeur et la cave (éclat 1)
        nom: 'Le sas d’arrivée', decalage: 20, largeur: 70,
        lignes: [
        '######################################################################',
        '######################################################################',
        '######################################################################',
        '##..................................................................##',
        '##..................................................................##',
        '##................................==................................##',
        '##................................==................................##',
        '##.........##============##.......==................................##',
        '##.........##============##.......==................................##',
        '##................................==..................................',
        '##................................==..................................',
        '##................................==..................................',
        '##.@..U........^^^^^^^^...........==..............................P...',
        '####################################=====###..##########..############',
        '##########################################.................###########',
        '##########################################.................###########',
        '##########################################........1........###########',
        '######################################################################'
        ],
        objets: [
          { type: 'decor', quoi: 'm6', x: 0, y: 0, devant: true },
          { type: 'decor', quoi: 'm6aide', x: 10, y: 12 },
          { type: 'decor', quoi: 'm6aide', x: 31, y: 12 },
          { type: 'decor', quoi: 'hublot', x: 5, y: 9 },
          { type: 'decor', quoi: 'hublot', x: 47, y: 9 },
          { type: 'decor', quoi: 'cuve', x: 62, y: 12, haut: 5 },
          { type: 'panneau', icone: 'danger', x: 13, y: 12 },
          { type: 'soudeur', x: 61, y: 12, breche: [[44, 13], [45, 13]] }
        ]
      },
      { // 2 · dehors, sur la coque : vents d'hydrogène (bottes collées ou cloisons), drone autour du mât, cabine soudée (éclat 2 : arc à souder)
        nom: 'La coque extérieure', decalage: 20, largeur: 80,
        lignes: [
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '................................................................................',
        '...................................=.....A.........#######......................',
        '.........#..............#..........=.....#.........#######.............#........',
        '.........#..............#..........=.....#.......#.....2.#...U......P..#........',
        '==============...===========...==============....==============...==============',
        '==============...===========...==============....==============...==============',
        '................................................................................',
        '................................................................................',
        '................................................................................'
        ],
        objets: [
          { type: 'ventH2', x: 0, y: 0, l: 51, h: 18, force: 470, cycle: [1.5, 2.8], phase: 0 }, { type: 'ventH2', x: 58, y: 0, l: 22, h: 18, force: 470, cycle: [1.5, 2.8], phase: 0 }, // pas de vent dans la cabine soudée
          { type: 'drone', x: 33, y: 8, l: 4, h: 4, v: 85 },
          { type: 'soudure', x: 51, y: 12, h: 1, permanent: true },
          { type: 'panneau', icone: 'tirer', x: 48, y: 12 },
          { type: 'decor', quoi: 'pylone', x: 4, y: 12 },
          { type: 'decor', quoi: 'cuve', x: 29, y: 12, haut: 4 }
        ]
      },
      { // 3 · les serres éteintes, puis la salle qui tourne (bas, droite, bas, gauche) : sortie en haut de la paroi droite (éclat 3)
        nom: 'Les serres et la salle qui tourne', decalage: 20, largeur: 56,
        lignes: [
        '########################################################',
        '########################################################',
        '####################============================########',
        '##..................=...................................',
        '##..................=3..................................',
        '##..................=................=##########........',
        '##..................=................=##########........',
        '##..................=.......==.......=##########........',
        '##..................=.......==.......=##########........',
        '....................=................=##########........',
        '....................=................=##########........',
        '.....................................=##########........',
        '....P...................Q.......Q....=##########....P...',
        '####################==================##################',
        '########################################################',
        '########################################################',
        '########################################################',
        '########################################################'
        ],
        objets: [
          { type: 'gravite', x: 21, y: 3, l: 16, h: 10, suite: [0, 3, 0, 1], duree: 3.2, phase: 0 },
          { type: 'drone', x: 27, y: 6, l: 3, h: 3, v: 70 },
          { type: 'drone', x: 8, y: 7, l: 7, h: 0, v: 60 },
          { type: 'decor', quoi: 'serre', x: 7, y: 12 },
          { type: 'decor', quoi: 'serre', x: 15, y: 12, taille: 0.8 },
          { type: 'decor', quoi: 'hublot', x: 51, y: 9 },
          { type: 'panneau', icone: 'danger', x: 18, y: 12 }
        ]
      },
      { // 4 · les cuves : la gravité s'inverse (sirène) ; on « tombe » vers le plafond, on sort par le haut à droite
        nom: 'Les cuves d’hydrogène', decalage: 6, largeur: 16,
        lignes: [
        '################',
        '=vvvvvv=========',
        '=...............',
        '=...............',
        '=..............=',
        '=..............=',
        '=..............=',
        '=..............=',
        '=........=======',
        '=..............=',
        '=..............=',
        '=..............=',
        '=..............=',
        '=..............=',
        '=======........=',
        '=..............=',
        '=..............=',
        '=..............=',
        '=..............=',
        '=..............=',
        '=..............=',
        '=..............=',
        '=..............=',
        '...............=',
        '...............=',
        '...............=',
        '...............=',
        '################',
        '################',
        '################',
        '################',
        '################'
        ],
        objets: [
          { type: 'gravite', x: 1, y: 2, l: 14, h: 25, suite: [0, 2], duree: 3.4, phase: 1.1 },
          { type: 'drone', x: 2, y: 11, l: 10, h: 0, v: 110 },
          { type: 'decor', quoi: 'cuve', x: 4, y: 26, haut: 7 },
          { type: 'decor', quoi: 'cuve', x: 11, y: 26, haut: 9 }
        ]
      },
      { // 5 · le poste de commande : l'Intendant de l'Arche, puis la balise
        nom: 'Le poste de commande', decalage: 2, largeur: 48,
        lignes: [
        '################################################',
        '################################################',
        '################################################',
        '################################################',
        '##########================######################',
        '===========..............=######################',
        '.........................=######################',
        '....P....................=######################',
        '===========..............=######################',
        '##########=..............=######################',
        '##########=..............=######################',
        '##########=..............=######################',
        '##########=..............=######################',
        '##########=..............=######################',
        '##########=..............=######################',
        '##########=..............=......................',
        '##########=..............=......................',
        '##########=.....................................',
        '##########=.............................G.......',
        '##########================######################',
        '################################################',
        '################################################'
        ],
        objets: [
          { type: 'grille', role: 'entree', x: 10, y: 6, h: 2 },
          { type: 'grille', role: 'sortie', x: 25, y: 17, h: 2 },
          { type: 'intendant', x: 11, y: 5, l: 14, h: 14 },
          { type: 'disjoncteur', n: 0, cote: 'g', x: 11, y: 12 },
          { type: 'disjoncteur', n: 1, cote: 'h', x: 18, y: 5 },
          { type: 'disjoncteur', n: 2, cote: 'd', x: 24, y: 11 },
          { type: 'disjoncteur', n: 3, cote: 'b', x: 17, y: 18 },
          { type: 'drone', x: 14, y: 8, l: 7, h: 7, v: 75, depart: 0.5 },
          { type: 'caisse', x: 13, y: 18 },
          { type: 'caisse', x: 16, y: 9 },
          { type: 'decor', quoi: 'hublot', x: 3, y: 7 },
          { type: 'decor', quoi: 'hublot', x: 33, y: 18 }
        ]
      }
    ]
  });
})(window.F);
