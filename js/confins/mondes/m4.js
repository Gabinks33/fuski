/* Fuski · Les Confins · M4 · Brasier · la Fonderie du soleil (lot L3).

   TOUT le monde M4 vit dans ce fichier : son pouvoir (PF.pouvoir), ses ennemis et son boss (PF.module),
   ses objets particuliers, son fond (champ fond), ses musiques et ses sons (F.Sfx.ajouteSon), sa réplique
   à la balise (champ replique), et le niveau lui-même (PF.niveau({ monde: 'M4', … })).
   Conception : fuski-concept-valide.html, section « Les Confins M1 à M7 », bloc M4.

   CE QUE M4 AJOUTE (tout est dans ce fichier, rien dans le moteur)
     physique      gravité 8,9 m/s² (0,908 × Garock) et air épais (traînée 1,5) : course et saut un peu plus courts.
     jauge de chaleur (module « m4chaleur », posé une fois dans le niveau) : W.chaleur de 0 à 1. Elle monte au
                   soleil (rien de solide au-dessus de Muski jusqu'au ciel), redescend à l'ombre d'un rocher, d'une
                   cheminée ou d'un plafond ; à 1, c'est un coup (retour à la borne, ou le blindage saute).
                   Champ « soleil » du niveau : un facteur par section (1 = normal, 1,6 = plein soleil).
     Brume froide  le pouvoir (lettre I, sur Espace) : un jet de brume part devant Muski ; la chaleur baisse d'un coup ;
                   tout objet dont le module a une fonction brume(e, W, nuage) réagit (lave, salamandre, bulle,
                   gouttes, coulée, drone, évents de la Forge). brumeSuivie: true = appelé à chaque pas tant que le
                   nuage le couvre, sinon une seule fois par jet.
     lave          lettre « l » dans les grilles (et « z » = lave avec une salamandre dedans). Avant PF.niveau, la
                   fonction coulees() remplace chaque suite de « l » d'une ligne par un objet m4lave. La surface fige
                   3 s sous la brume (tuile solide posée dans W.mod), clignote la dernière seconde, puis refond.
                   Toucher la lave = retour à la borne (comme le vide : le blindage n'y peut rien).
     objets        u  soufrière (bulles de soufre)   K  drone-four   I  socle de la Brume froide
                   { type: 'm4soufriere', x, y, periode, phase, haut }   { type: 'm4coulee', x, y, periode, phase }
                   { type: 'm4tapis', x, y, l, v }  (tapis roulant posé sur une rangée de « = »)
                   { type: 'm4panneau', icone: 'brume' | 'ombre' | 'lave', x, y }   { type: 'm4forge', x, y, arene }
     sons          les sons m4… (F.Sfx.ajouteSon) passent par la file W.m4fx, vidée au dessin de la jauge.
     musiques      « m4fonderie » (basses lourdes et marteaux, 96 bpm) et « m4forge » (enclume en contretemps,
                   132 bpm) : petit séquenceur propre à ce fichier, joué quand F.Sfx.wantMusic les demande.
   ===================================================================================================== */
(function (F) {
  const PF = F.PF, T = PF.T, DT = PF.DT, M = PF.module, chev = PF.chev, C = PF.COUL, D = PF.D, TAU = Math.PI * 2;
  const K = { braise: '#1a0606', sang: '#5a1208', lave: '#ff5a1f', or: '#ffd23f', soufre: '#e8f04a', glace: '#8fe8ff', givre: '#d8fbff', croute: '#2a1410' };
  const estM4 = W => !!(W.s.def && W.s.def.monde === 'M4');
  const fx = (W, o) => { const L = W.m4fx || (W.m4fx = []); if (L.length < 40) L.push(o); }; // effets et sons, joués au dessin
  /* Réglages de la chaleur (par seconde) et de la brume. */
  const CH = { soleil: 0.125, ombre: 0.45, brume: 0.08, dessus: 0.6, alerte: 0.75 };
  const GEL = 3, CD = 0.65; // lave figée 3 s ; un jet de brume toutes les 0,65 s

  /* ---------- Ombre et soleil : de l'ombre dès qu'il y a quelque chose de solide au-dessus de Muski ---------- */
  const OMBRE = { 1: 1, 2: 1, 5: 1, 8: 1, 9: 1 };
  function auSoleil(W, p) {
    const cx = Math.floor((p.x + p.w / 2) / T);
    for (let cy = Math.floor((p.y - 1) / T); cy >= 0; cy--) if (OMBRE[PF.tuile(W, cx, cy)]) return false;
    return true;
  }
  /* Lave : retour à la borne, même avec un blindage (comme une chute dans le vide). */
  function brule(W, x, y) {
    const p = W.p;
    if (p.mort > 0 || W.fini || W.pilote) return;
    p.bouclier = false; p.invul = 0;
    if (PF.blesser(W, x)) fx(W, { son: 'm4Plouf', gerbe: [x, y, 22, K.lave, 260] });
  }
  function pompe(W) { // la jauge (et la file des effets) existe dès qu'on tient la brume, même dans une salle d'essai
    if (!W.ents.some(e => e.type === 'm4chaleur')) PF.ajoute(W, 'm4chaleur', { _px: true, x: W.p.x, y: W.p.y, w: 0, h: 0, calque: 1 });
  }

  /* ========== La jauge de chaleur (et la file des effets W.m4fx) ========== */
  M('m4chaleur', {
    cree(e) { e.w = 0; e.h = 0; e.calque = 1; },
    maj(e, W, dt) {
      const p = W.p; e.x = p.x; e.y = p.y; // suit Muski : toujours à l'écran, donc toujours dessinée
      if (!estM4(W)) return;
      if (W.chaleur == null) W.chaleur = 0;
      if (p.mort > 0 || W.fini || W.pilote) return;
      const avant = W.chaleur, k = (W.s.def.soleil || [])[W.sec];
      e.soleil = auSoleil(W, p);
      let d = e.soleil ? CH.soleil * (k == null ? 1 : k) : -CH.ombre;
      if (W.m4forge) d = W.m4forge; // dans la salle de la Forge, c'est elle qui chauffe (ou refroidit pendant le choc)
      W.chaleur = Math.max(0, Math.min(1, W.chaleur + d * dt));
      if (avant < CH.alerte && W.chaleur >= CH.alerte) fx(W, { son: 'm4Alerte' });
      if (W.chaleur >= 1 && p.invul <= 0) {
        const blinde = p.bouclier;
        if (PF.blesser(W, p.x + p.w / 2 - p.face * 10)) {
          W.chaleur = blinde ? 0.6 : 0;
          fx(W, { son: 'm4Plouf', bandeau: ['Surchauffe', blinde ? 'La céramique a tenu. Vite, à l’ombre !' : null, { c: K.lave, place: 'bas', d: 2 }] });
        }
      }
    },
    reapparition(e, W) { if (W.chaleur != null) W.chaleur = 0; },
    dessin(ctx, e, R) {
      const W = R.W, L = W.m4fx;
      if (L && L.length) { W.m4fx = []; L.forEach(o => jouerFx(o, R)); }
      if (!estM4(W) || W.pilote || W.chaleur == null) return;
      const p = W.p, k = W.chaleur;
      if (k > 0.5 && p.mort <= 0 && !p.cache) { // l'air ondule au-dessus de Muski
        ctx.strokeStyle = `rgba(255,${Math.round(200 - k * 120)},90,${(k - 0.5) * 1.2})`; ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
          const x0 = p.x + 2 + i * 8, y0 = p.y - 8 - ((R.t * 30 + i * 9) % 18);
          ctx.beginPath(); ctx.moveTo(x0, y0 + 8); ctx.quadraticCurveTo(x0 + 4 * Math.sin(R.t * 9 + i), y0 + 4, x0, y0); ctx.stroke();
        }
      }
      if (!R.hud) return;
      ctx.save(); ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
      const x = 22, y = 150, w = 124, chaud = k >= CH.alerte, cl = chaud ? 0.55 + 0.45 * Math.sin(R.t * 14) : 1;
      ctx.fillStyle = 'rgba(7,10,9,.62)'; D.rr(ctx, x - 8, y - 18, w + 46, 34, 8); ctx.fill();
      ctx.textAlign = 'left'; ctx.font = '700 9px "JetBrains Mono", monospace'; ctx.fillStyle = chaud ? K.lave : C.ink; ctx.fillText('CHALEUR', x, y - 5);
      ctx.textAlign = 'right'; ctx.fillText(Math.round(k * 100) + ' %', x + w, y - 5);
      ctx.fillStyle = K.croute; D.rr(ctx, x, y, w, 9, 3); ctx.fill();
      const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, K.or); g.addColorStop(0.6, K.lave); g.addColorStop(1, '#ff2020');
      ctx.globalAlpha = cl; ctx.fillStyle = g; if (k > 0.01) { D.rr(ctx, x, y, Math.max(6, w * k), 9, 3); ctx.fill(); } ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(219,231,225,.35)'; ctx.lineWidth = 1; D.rr(ctx, x, y, w, 9, 3); ctx.stroke();
      ctx.fillStyle = 'rgba(219,231,225,.5)'; ctx.fillRect(x + w * CH.alerte, y - 2, 1.5, 13);
      // soleil ou ombre, à droite de la jauge
      const ix = x + w + 22, iy = y - 1, sol = e.soleil && !W.m4forge;
      if (sol) {
        ctx.fillStyle = K.or; ctx.beginPath(); ctx.arc(ix, iy, 5, 0, TAU); ctx.fill(); ctx.strokeStyle = K.or; ctx.lineWidth = 1.6; ctx.beginPath();
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + R.t; ctx.moveTo(ix + Math.cos(a) * 7.5, iy + Math.sin(a) * 7.5); ctx.lineTo(ix + Math.cos(a) * 10.5, iy + Math.sin(a) * 10.5); } ctx.stroke();
      } else if (W.m4forge) { ctx.fillStyle = K.lave; D.poly(ctx, [[ix - 6, iy + 7], [ix - 6, iy - 2], [ix - 2, iy - 7], [ix + 2, iy - 2], [ix + 6, iy - 6], [ix + 6, iy + 7]]); ctx.fill(); }
      else { ctx.fillStyle = '#6b5a52'; D.poly(ctx, [[ix - 10, iy - 4], [ix + 10, iy - 4], [ix + 6, iy - 9], [ix - 6, iy - 9]]); ctx.fill(); ctx.fillStyle = 'rgba(143,232,255,.7)'; ctx.fillRect(ix - 1, iy, 2, 6); ctx.fillRect(ix - 6, iy + 1, 2, 4); ctx.fillRect(ix + 4, iy + 1, 2, 4); }
      ctx.restore();
    }
  });
  function jouerFx(o, R) {
    if (o.son && R.son) PF.son(o.son);
    if (o.musique && R.son !== false) PF.musique(o.musique);
    if (o.bandeau) R.bandeau(o.bandeau[0], o.bandeau[1], o.bandeau[2]);
    if (o.shake) R.shake = Math.max(R.shake, o.shake);
    if (o.flash) { R.flash = o.flash; R.flashC = o.flashC || '255,170,90'; }
    if (o.gerbe) R.gerbe(o.gerbe[0], o.gerbe[1], o.gerbe[2], o.gerbe[3], o.gerbe[4], o.gerbe[5]);
    if (o.anneau) R.anneau(o.anneau[0], o.anneau[1], o.anneau[2], o.anneau[3]);
    if (o.vapeur) { const [x, y, n] = o.vapeur; for (let i = 0; i < (n || 8); i++) R.part({ x: x + (Math.random() - 0.5) * 30, y: y - Math.random() * 8, vx: (Math.random() - 0.5) * 50, vy: -40 - Math.random() * 70, g: -30, fr: 1.5, vie: 0.7 + Math.random() * 0.5, c: i % 2 ? 'rgba(230,250,255,.85)' : 'rgba(170,230,255,.6)', taille: 4 + Math.random() * 5 }); }
  }

  /* ========== Le pouvoir : Brume froide ========== */
  PF.pouvoir('brume', {
    nom: 'Brume froide', c: K.glace, lettre: 'I',
    aide: 'Espace : jet de brume · la lave fige 3 s, la chaleur baisse',
    icone(ctx) {
      ctx.beginPath(); ctx.arc(-4, 1, 5, 0, TAU); ctx.moveTo(8, 2); ctx.arc(3, 2, 5, 0, TAU); ctx.moveTo(4, -3); ctx.arc(0, -3, 5, 0, TAU); ctx.fill();
      ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-8, 9); ctx.lineTo(2, 9); ctx.moveTo(-3, 12); ctx.lineTo(8, 12); ctx.stroke();
    },
    prise(W) { pompe(W); },
    maj(W, p, inp, dt) { if (p.brumeCd > 0) p.brumeCd = Math.max(0, p.brumeCd - dt); },
    appui(W, p, o) {
      if (p.brumeCd > 0) return;
      p.brumeCd = CD; if (o.dir) p.face = o.dir;
      pompe(W);
      if (W.chaleur != null) W.chaleur = Math.max(0, W.chaleur - CH.brume);
      const x0 = p.x + p.w / 2 + p.face * 8;
      PF.ajoute(W, 'm4brume', { _px: true, x: x0, y: p.y - 18, w: 10, h: p.h + 18 + (p.sol ? 40 : 76), x0, yc: p.y + p.h / 2, f: p.face, d: PF.solide(W, Math.floor((x0 + p.face * 70) / T), Math.floor((p.y + p.h / 2) / T)) ? 0 : 50, age: 0, vie: 0.42, deja: [], ephemere: true });
      fx(W, { son: 'm4Brume' });
    },
    charge: p => p.brumeCd > 0 ? 1 - p.brumeCd / CD : 1,
    antenne: p => p.brumeCd > 0 ? '#3f6b78' : K.glace,
    dessin(ctx, p, cx, bas, R) { if (!(p.brumeCd > 0)) D.halo(ctx, cx + p.face * 12, bas - 14, 14, K.glace, 0.18 + 0.08 * Math.sin(R.t * 5)); }
  });

  M('m4brume', { // le jet de brume : avance en ralentissant (≈ 5 tuiles), s'arrête contre un mur, vit 0,42 s
    maj(e, W, dt) {
      e.age += dt;
      if (e.age >= e.vie) { e.mort = true; return; }
      if (!e.bloque) {
        const nd = e.d + 600 * Math.exp(-2.5 * e.age) * dt, front = e.x0 + e.f * (nd + 20);
        if (PF.solide(W, Math.floor(front / T), Math.floor(e.yc / T))) e.bloque = true; else e.d = nd;
      }
      const a = e.x0 - e.f * 6, b = e.x0 + e.f * (e.d + 20);
      e.x = Math.min(a, b); e.w = Math.abs(b - a);
      for (const o of W.ents) {
        if (o.mort || o === e) continue;
        const Mo = PF.MOD[o.type];
        if (!Mo || !Mo.brume || !chev(e, o)) continue;
        if (Mo.brumeSuivie) Mo.brume(o, W, e);
        else if (!e.deja.includes(o.id)) { e.deja.push(o.id); Mo.brume(o, W, e); }
      }
    },
    dessin(ctx, e, R) {
      const k = 1 - e.age / e.vie;
      for (let i = 0; i < 8; i++) {
        const t = i / 7, x = e.x0 + e.f * t * (e.d + 14), y = e.yc + Math.sin(i * 1.7 + e.age * 9) * 7 + (i % 3) * 9 - 6, r = 8 + t * 14 + e.age * 22;
        D.halo(ctx, x, y, r * 1.7, K.glace, 0.35 * k);
        ctx.fillStyle = `rgba(216,251,255,${0.42 * k})`; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, TAU); ctx.fill();
        if (i % 2) { ctx.fillStyle = `rgba(255,255,255,${0.8 * k})`; ctx.fillRect(x + Math.sin(R.t * 7 + i) * r * 0.6, y + 14 + (e.age * 60) % 12, 2, 2); }
      }
      for (let i = 0; i < 4; i++) { // la brume retombe aussi un peu (sur la lave, sous les pieds)
        const x = e.x0 + e.f * (i / 3) * (e.d + 10), y = e.y + e.h - 26;
        ctx.fillStyle = `rgba(190,240,255,${0.25 * k})`; ctx.beginPath(); ctx.ellipse(x, y, 16 + e.age * 30, 7, 0, 0, TAU); ctx.fill();
      }
    }
  });

  /* ========== La lave (lettre l) : fige 3 s sous la brume ========== */
  M('m4lave', {
    brumeSuivie: true,
    cree(e, W, o) { e.l = o.l || 1; e.w = e.l * T; e.h = T; e.gel = new Array(e.l).fill(0); e.surface = !o.fond; },
    maj(e, W, dt) {
      const cols = W.s.cols, r = Math.round(e.y / T), c0 = Math.round(e.x / T);
      for (let k = 0; k < e.l; k++) if (e.gel[k] > 0) { e.gel[k] -= dt; if (e.gel[k] <= 0) { e.gel[k] = 0; delete W.mod[r * cols + c0 + k]; } }
      const p = W.p;
      if (p.mort > 0 || W.fini || W.pilote) return;
      if (p.x + p.w <= e.x + 3 || p.x >= e.x + e.w - 3 || p.y + p.h <= e.y + 10 || p.y >= e.y + e.h) return;
      const k0 = Math.max(0, Math.floor((p.x + 3 - e.x) / T)), k1 = Math.min(e.l - 1, Math.floor((p.x + p.w - 3 - e.x) / T));
      for (let k = k0; k <= k1; k++) if (!e.gel[k]) { brule(W, p.x + p.w / 2, e.y); return; }
    },
    brume(e, W, c) {
      if (!e.surface) return;
      const cols = W.s.cols, r = Math.round(e.y / T), c0 = Math.round(e.x / T);
      const k0 = Math.max(0, Math.floor((c.x - e.x) / T)), k1 = Math.min(e.l - 1, Math.floor((c.x + c.w - 1 - e.x) / T));
      let neuf = -1;
      for (let k = k0; k <= k1; k++) if (e.gel[k] < GEL - 0.25) { if (!e.gel[k]) neuf = k; e.gel[k] = GEL; W.mod[r * cols + c0 + k] = 1; }
      if (neuf >= 0) fx(W, { son: 'm4Gel', vapeur: [e.x + neuf * T + T / 2, e.y, 5] });
    },
    reapparition(e, W) { const cols = W.s.cols, r = Math.round(e.y / T), c0 = Math.round(e.x / T); for (let k = 0; k < e.l; k++) { e.gel[k] = 0; delete W.mod[r * cols + c0 + k]; } },
    dessin(ctx, e, R) {
      const t = R.t;
      if (e.surface) D.halo(ctx, e.x + e.w / 2, e.y, Math.max(60, e.w * 0.75), K.lave, 0.22 + 0.06 * Math.sin(t * 2 + e.x));
      for (let k = 0; k < e.l; k++) {
        const X = e.x + k * T, Y = e.y, g = e.gel[k];
        if (g > 0) { // croûte de lave figée ; elle clignote la dernière seconde
          const bl = g < 1 && Math.floor(t * 10) % 2 === 0;
          ctx.fillStyle = bl ? '#7a2a14' : K.croute; ctx.fillRect(X, Y, T, T);
          ctx.fillStyle = bl ? '#ff8a5b' : '#4a2a20'; ctx.fillRect(X, Y, T, 5);
          ctx.strokeStyle = `rgba(255,90,31,${0.35 + (1 - g / GEL) * 0.6})`; ctx.lineWidth = 1.5; ctx.beginPath();
          ctx.moveTo(X + 4, Y + 8); ctx.lineTo(X + 12, Y + 16); ctx.lineTo(X + 9, Y + 27); ctx.moveTo(X + 22, Y + 6); ctx.lineTo(X + 19, Y + 18); ctx.lineTo(X + 27, Y + 25); ctx.stroke();
          ctx.fillStyle = `rgba(216,251,255,${0.55 * Math.min(1, g / 1.5)})`; ctx.fillRect(X + 2, Y, T - 4, 2); ctx.fillRect(X + 6 + (k * 7) % 14, Y + 2, 5, 2);
        } else if (e.surface) {
          ctx.fillStyle = '#b8260a'; ctx.fillRect(X, Y + 5, T, T - 5);
          ctx.fillStyle = K.lave; ctx.beginPath(); ctx.moveTo(X, Y + T);
          for (let i = 0; i <= 8; i++) { const xx = X + i * 4; ctx.lineTo(xx, Y + 5 + Math.sin(t * 3 + xx / 9) * 2.2); }
          ctx.lineTo(X + T, Y + T); ctx.closePath(); ctx.fill();
          ctx.fillStyle = K.or; ctx.globalAlpha = 0.7 + 0.3 * Math.sin(t * 5 + X); ctx.fillRect(X + ((t * 14 + k * 11) % 26), Y + 7 + Math.sin(t * 3 + X / 9) * 2, 6, 2); ctx.globalAlpha = 1;
          ctx.fillStyle = 'rgba(255,230,120,.25)'; ctx.fillRect(X + 3, Y + 14 + (k % 2) * 6, 9, 3);
        } else {
          ctx.fillStyle = '#9a1e08'; ctx.fillRect(X, Y, T, T);
          ctx.fillStyle = 'rgba(255,138,40,.45)'; ctx.fillRect(X + 4 + ((t * 6 + k * 13) % 20), Y + 8, 7, 3); ctx.fillRect(X + 18 - ((t * 5 + k * 7) % 14), Y + 20, 6, 3);
        }
      }
    }
  });

  /* ========== Ennemis ========== */
  /* Salamandre (lettre z, dans la lave) : nage, jaillit en arc et replonge. Brûlante : on ne l'écrase pas.
     La brume la fige en statue (3 s) qu'on peut écraser ; l'arc à souder la perce hors de la lave. */
  M('m4salamandre', {
    cree(e, W, o) { e.w = 28; e.h = 16; e.x += 2; e.ys = e.y; e.x0 = e.x; e.y0 = e.ys + 8; e.y = e.y0; e.etat = 'nage'; e.t = 0.8 + (o.x % 4) * 0.45; e.dir = 1; e.face = 1; e.vx = 0; e.vy = 0; e.ennemi = true; },
    gelee(e, W) { const cx = Math.floor((e.x + e.w / 2) / T), cy = Math.round(e.ys / T); return W.mod[cy * W.s.cols + cx] !== undefined; },
    maj(e, W, dt) {
      switch (e.etat) {
        case 'nage':
          e.t -= dt; e.x = e.x0 + Math.sin(W.n * DT * 2.2 + e.x0) * 3;
          if (e.t <= 0) {
            if (this.gelee(e, W)) e.t = 0.4; // sous la croûte : elle attend
            else { e.etat = 'saut'; e.vy = -650; e.vx = e.dir * 75; e.face = e.dir; e.dir = -e.dir; fx(W, { son: 'm4Salamandre', gerbe: [e.x + 14, e.ys, 8, K.lave, 200] }); }
          }
          break;
        case 'saut':
          e.vy += 1500 * dt; e.x += e.vx * dt; e.y += e.vy * dt;
          if (e.vy > 0 && e.y >= e.y0) { e.y = e.y0; e.x0 = e.x; e.etat = 'nage'; e.t = 1.9; fx(W, { gerbe: [e.x + 14, e.ys, 6, K.lave, 160] }); }
          break;
        case 'figee':
          e.t -= dt;
          if (e.y < e.ys - e.h) { e.vy = Math.min(e.vy + 1500 * dt, 600); e.y = Math.min(e.ys - e.h, e.y + e.vy * dt); }
          if (e.t <= 0) { e.etat = 'nage'; e.y = e.y0; e.x0 = e.x; e.t = 1.2; }
          break;
      }
      if (e.etat === 'saut') PF.contactEnnemi(W, e, { ecrasable: false });
      else if (e.etat === 'figee' && PF.contactEnnemi(W, e, { degats: false }) === 2) PF.tuer(W, e, { ecrase: true });
    },
    brume(e, W) { if (e.etat !== 'saut') return; e.etat = 'figee'; e.t = GEL; e.vx = 0; e.vy = 0; fx(W, { son: 'm4Gel', vapeur: [e.x + 14, e.y, 6] }); },
    touche(e, W) { if (e.etat === 'nage') return false; PF.tuer(W, e); return true; },
    reapparition(e) { if (e.mort) return; e.etat = 'nage'; e.y = e.y0; e.t = 1; e.vx = 0; e.vy = 0; },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, f = e.face, pierre = e.etat === 'figee', t = R.t;
      if (e.etat === 'nage') { // seuls les yeux et des ronds dans la lave
        ctx.strokeStyle = 'rgba(255,210,63,.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x + 14, e.ys + 6, 10 + Math.sin(t * 4) * 3, 2.5, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = K.or; ctx.fillRect(x + 8, e.ys + 2, 3, 3); ctx.fillRect(x + 17, e.ys + 2, 3, 3); return;
      }
      const corps = pierre ? '#7d7a78' : '#e8401a', dos = pierre ? '#9a9794' : K.or;
      if (!pierre) D.halo(ctx, x + 14, y + 8, 26, K.lave, 0.45);
      ctx.save(); ctx.translate(x + 14, y + 8); ctx.scale(f, 1); if (e.etat === 'saut') ctx.rotate(Math.atan2(e.vy, Math.abs(e.vx) + 1) * 0.5);
      ctx.fillStyle = corps; ctx.beginPath(); ctx.moveTo(-15, 2); ctx.quadraticCurveTo(-24, 6 + Math.sin(t * 12) * 3, -20, -2); ctx.lineTo(-10, -4); ctx.quadraticCurveTo(0, -9, 10, -5); ctx.quadraticCurveTo(17, -3, 16, 2); ctx.quadraticCurveTo(4, 7, -15, 2); ctx.fill();
      ctx.fillStyle = dos; for (let i = 0; i < 4; i++) ctx.fillRect(-12 + i * 6, -6 + (i % 2), 3, 3);
      ctx.fillStyle = pierre ? '#5a5856' : '#a82a10'; ctx.fillRect(-8, 3, 3, 5); ctx.fillRect(6, 3, 3, 5);
      ctx.fillStyle = pierre ? '#c8d8dc' : C.sombre; ctx.beginPath(); ctx.arc(10, -3, 2.4, 0, TAU); ctx.fill();
      if (pierre) { ctx.strokeStyle = 'rgba(216,251,255,.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-6, -5); ctx.lineTo(-2, 1); ctx.lineTo(2, -3); ctx.stroke(); ctx.fillStyle = 'rgba(216,251,255,.6)'; ctx.fillRect(-14, -5, 26, 2); }
      ctx.restore();
    }
  });

  /* Bulle de soufre : une soufrière (lettre u) en souffle une toutes les quelques secondes. Elle monte, puis éclate
     en goutte brûlante qui laisse une flaque. On peut rebondir dessus (une marche), la brume ou l'arc la crèvent. */
  M('m4soufriere', {
    cree(e, W, o) { e.calque = -1; e.per = o.periode || 3.2; e.t = o.phase != null ? o.phase : 0.6 + (o.x % 3) * 0.5; e.haut = (o.haut || 6) * T; e.flaque = o.flaque !== false; },
    maj(e, W, dt) {
      e.t -= dt; if (e.t > 0) return;
      e.t += e.per;
      PF.ajoute(W, 'm4bulle', { _px: true, x: e.x + T / 2 - 12, x0: e.x + T / 2 - 12, y: e.y + T - 26, w: 24, h: 24, vy: -78, ytop: e.y + T - e.haut, flaque: e.flaque, age: 0, ennemi: true, ephemere: true });
    },
    dessin(ctx, e, R) {
      const x = e.x + T / 2, y = e.y + T;
      ctx.fillStyle = '#6a5a14'; D.poly(ctx, [[x - 15, y], [x - 6, y - 9], [x + 6, y - 9], [x + 15, y]]); ctx.fill();
      ctx.fillStyle = K.soufre; ctx.fillRect(x - 8, y - 10, 16, 3); ctx.fillStyle = K.or; ctx.fillRect(x - 12, y - 4, 4, 3); ctx.fillRect(x + 7, y - 5, 4, 3);
      const k = 1 - Math.max(0, e.t) / e.per;
      D.halo(ctx, x, y - 10, 20, K.soufre, 0.15 + 0.3 * k);
      for (let i = 0; i < 3; i++) { const q = (R.t * 0.5 + i / 3) % 1; ctx.fillStyle = `rgba(232,240,74,${0.25 * (1 - q)})`; ctx.beginPath(); ctx.arc(x + Math.sin(R.t + i * 2) * 5, y - 12 - q * 40, 4 + q * 8, 0, TAU); ctx.fill(); }
    }
  });
  function eclate(e, W, flaque) {
    e.mort = true;
    fx(W, { son: 'm4Bulle', gerbe: [e.x + 12, e.y + 12, 10, K.soufre, 160, 300] });
    if (flaque && e.flaque) PF.ajoute(W, 'm4goutte', { _px: true, x: e.x + 6, y: e.y + 6, w: 12, h: 12, vx: 0, vy: 40, flaque: true, ephemere: true });
  }
  M('m4bulle', {
    maj(e, W, dt) {
      e.age += dt; e.y += e.vy * dt; e.x = e.x0 + Math.sin(e.age * 3) * 4;
      if (e.y <= e.ytop || PF.solide(W, Math.floor((e.x + 12) / T), Math.floor((e.y - 2) / T))) { eclate(e, W, true); return; }
      if (PF.contactEnnemi(W, e) === 2) eclate(e, W, false); // on rebondit dessus : elle crève sans brûler
    },
    brume(e, W) { eclate(e, W, false); },
    touche(e, W) { eclate(e, W, false); return true; },
    dessin(ctx, e, R) {
      const cx = e.x + 12, cy = e.y + 12, r = 11 + Math.sin(e.age * 8) * 0.8;
      D.halo(ctx, cx, cy, 24, K.soufre, 0.3);
      ctx.fillStyle = 'rgba(214,224,60,.55)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,248,160,.9)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,230,.85)'; ctx.beginPath(); ctx.arc(cx - 4, cy - 4, 3, 0, TAU); ctx.fill();
    }
  });
  M('m4goutte', { // goutte de métal ou de soufre en fusion : brûle au contact ; la brume l'éteint
    maj(e, W, dt) {
      e.vy = Math.min(e.vy + 1100 * dt, 700); e.x += e.vx * dt; e.y += e.vy * dt;
      if (e.y > W.s.H) { e.mort = true; return; }
      const cx = Math.floor((e.x + e.w / 2) / T), cy = Math.floor((e.y + e.h) / T);
      if (e.vy > 0 && PF.solide(W, cx, cy) && !(e.solForge && cy * T < e.solForge)) { // goutte de la Forge : seulement le sol de l'arène
        e.mort = true; fx(W, { gerbe: [e.x + e.w / 2, cy * T, 5, K.lave, 120, 400] });
        if (e.flaque) PF.ajoute(W, 'm4flaque', { _px: true, x: e.x + e.w / 2 - 20, y: cy * T - 8, w: 40, h: 8, vie: 2.6, ephemere: true });
        return;
      }
      const p = W.p;
      if (p.mort <= 0 && p.invul <= 0 && chev(p, e)) { PF.blesser(W, e.x + e.w / 2 - e.vx); e.mort = true; }
    },
    brume(e, W) { e.mort = true; fx(W, { vapeur: [e.x + e.w / 2, e.y, 3] }); },
    dessin(ctx, e) {
      const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
      D.halo(ctx, cx, cy, 16, e.flaque ? K.soufre : K.lave, 0.6);
      ctx.fillStyle = e.flaque ? '#f4f08a' : '#ffd8a0'; ctx.beginPath(); ctx.moveTo(cx, cy - e.h * 0.7); ctx.quadraticCurveTo(cx + e.w * 0.5, cy + 2, cx, cy + e.h * 0.5); ctx.quadraticCurveTo(cx - e.w * 0.5, cy + 2, cx, cy - e.h * 0.7); ctx.fill();
    }
  });
  M('m4flaque', {
    maj(e, W, dt) {
      e.vie -= dt; if (e.vie <= 0) { e.mort = true; return; }
      const p = W.p;
      if (p.mort <= 0 && p.invul <= 0 && chev(p, e)) PF.blesser(W, e.x + e.w / 2);
    },
    brume(e, W) { e.mort = true; fx(W, { vapeur: [e.x + 20, e.y + 4, 5] }); },
    dessin(ctx, e, R) {
      const a = Math.min(1, e.vie / 0.6);
      D.halo(ctx, e.x + 20, e.y + 6, 28, K.soufre, 0.35 * a);
      ctx.globalAlpha = a; ctx.fillStyle = '#d6d43a'; ctx.beginPath(); ctx.ellipse(e.x + 20, e.y + 6, 20, 4, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fffbb0'; ctx.fillRect(e.x + 8 + Math.sin(R.t * 6) * 3, e.y + 4, 6, 2); ctx.globalAlpha = 1;
    }
  });

  /* Drone-four (lettre K) : vole en hauteur, lâche trois gouttes de métal fondu en cloche quand Muski passe dessous.
     L'arc le perce, on peut l'écraser ; la brume l'éteint 3 s (il ne lâche plus rien). */
  M('m4drone', {
    cree(e, W, o) { e.w = 34; e.h = 20; e.x -= 1; e.y += 6; e.x0 = e.x; e.y0 = e.y; e.A = (o.ampl || 3) * T; e.ph = (o.x * 0.7) % TAU; e.ph0 = e.ph; e.cd = 1.2; e.froid = 0; e.ennemi = true; },
    maj(e, W, dt) {
      e.ph += dt; e.x = e.x0 + Math.sin(e.ph * 0.8) * e.A; e.y = e.y0 + Math.sin(e.ph * 2.2) * 4;
      const p = W.p;
      if (e.froid > 0) e.froid -= dt;
      else {
        e.cd -= dt;
        if (e.cd <= 0 && p.mort <= 0 && Math.abs(p.x + p.w / 2 - (e.x + e.w / 2)) < T * 6 && p.y > e.y) {
          e.cd = 2.4;
          [-95, 0, 95].forEach(vx => PF.ajoute(W, 'm4goutte', { _px: true, x: e.x + e.w / 2 - 5, y: e.y + e.h - 2, w: 10, h: 10, vx, vy: -160, ephemere: true }));
          fx(W, { son: 'm4Goutte' });
        }
      }
      if (PF.contactEnnemi(W, e) === 2) PF.tuer(W, e, { ecrase: true });
    },
    brume(e, W) { e.froid = GEL; fx(W, { son: 'm4Gel', vapeur: [e.x + 17, e.y + 10, 6] }); },
    reapparition(e) { if (e.mort) return; e.cd = 1.2; e.froid = 0; e.ph = e.ph0; },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, froid = e.froid > 0, prep = !froid && e.cd < 0.5;
      ctx.fillStyle = 'rgba(219,231,225,.25)'; ctx.beginPath(); ctx.ellipse(x + 17, y - 4, 16, 2.2 + Math.sin(R.t * 50) * 0.8, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#4d4038'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 17, y - 4); ctx.lineTo(x + 17, y + 2); ctx.stroke();
      ctx.fillStyle = froid ? '#5a6a70' : '#4a2a20'; D.rr(ctx, x, y + 2, 34, 15, 5); ctx.fill();
      ctx.fillStyle = froid ? '#8fa8b0' : '#7a4030'; ctx.fillRect(x + 3, y + 4, 28, 3);
      const bouche = froid ? '#2a3438' : prep ? K.or : K.lave;
      ctx.fillStyle = bouche; D.rr(ctx, x + 9, y + 12, 16, 7, 3); ctx.fill();
      if (!froid) D.halo(ctx, x + 17, y + 18, prep ? 22 : 14, prep ? K.or : K.lave, 0.6);
      else { ctx.fillStyle = 'rgba(216,251,255,.8)'; ctx.fillRect(x + 4, y + 2, 26, 2); }
      ctx.fillStyle = froid ? K.glace : C.rouge; ctx.beginPath(); ctx.arc(x + 27, y + 9, 2.2, 0, TAU); ctx.fill();
    }
  });

  /* Coulée : un creuset suspendu verse de la lave par intervalles (prévenue par des gouttes 0,5 s avant).
     La brume la coupe 2,5 s. { type: 'm4coulee', x, y (ligne du creuset), periode, phase } */
  M('m4coulee', {
    cree(e, W, o) {
      e.w = T; e.per = o.periode || 3.4; e.ph = o.phase || 0; e.stop = 0; e.on = false;
      let cy = Math.floor(e.y / T) + 1; const cx = Math.floor((e.x + 16) / T);
      while (cy < W.s.rows && !PF.solide(W, cx, cy)) cy++;
      e.bas = cy * T; e.h = e.bas - e.y;
    },
    maj(e, W, dt) {
      if (e.stop > 0) e.stop -= dt;
      const m = (W.n * DT + e.ph) % e.per;
      e.on = m < e.per * 0.5 && e.stop <= 0; e.warn = !e.on && e.stop <= 0 && m > e.per - 0.5;
      const p = W.p;
      if (e.on && p.mort <= 0 && chev(p, { x: e.x + 7, y: e.y + T, w: T - 14, h: e.bas - e.y - T })) brule(W, e.x + 16, p.y + p.h / 2);
    },
    brume(e, W) { if (e.stop <= 0) fx(W, { son: 'm4Gel', vapeur: [e.x + 16, e.y + T + 10, 6] }); e.stop = 2.5; },
    reapparition(e) { e.stop = 0; },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, t = R.t;
      ctx.strokeStyle = '#3a2c28'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 6, y); ctx.lineTo(x + 6, y - T * 0.5); ctx.moveTo(x + 26, y); ctx.lineTo(x + 26, y - T * 0.5); ctx.stroke();
      if (e.on) {
        D.halo(ctx, x + 16, e.bas - 6, 40, K.lave, 0.55);
        ctx.fillStyle = 'rgba(255,90,31,.35)'; ctx.fillRect(x + 6, y + T - 4, 20, e.bas - y - T + 4);
        ctx.fillStyle = K.lave; ctx.fillRect(x + 10 + Math.sin(t * 30) * 0.8, y + T - 4, 12, e.bas - y - T + 4);
        ctx.fillStyle = K.or; ctx.fillRect(x + 14, y + T - 4, 4, e.bas - y - T + 4);
        for (let i = 0; i < 3; i++) { ctx.fillStyle = 'rgba(255,240,180,.8)'; ctx.fillRect(x + 11 + i * 4, y + T + ((t * 260 + i * 37) % (e.bas - y - T)), 2, 8); }
      } else if (e.warn) {
        for (let i = 0; i < 2; i++) { const q = (t * 2.2 + i * 0.5) % 1; ctx.fillStyle = K.or; ctx.fillRect(x + 12 + i * 6, y + T + q * 60, 3, 5); }
      }
      ctx.fillStyle = '#3a2c28'; D.poly(ctx, [[x - 2, y + 4], [x + 34, y + 4], [x + 28, y + T], [x + 4, y + T]]); ctx.fill();
      ctx.fillStyle = e.stop > 0 ? '#7da8b4' : e.on || e.warn ? K.lave : '#7a3a20'; ctx.fillRect(x + 2, y + 4, 28, 4);
      if (e.stop > 0) { ctx.fillStyle = 'rgba(216,251,255,.8)'; ctx.fillRect(x + 4, y + T - 3, 24, 3); }
    }
  });

  /* Tapis roulant de la fonderie : posé sur une rangée de « = » ; il emporte Muski à v px/s (négatif = vers la gauche). */
  M('m4tapis', {
    cree(e, W, o) { e.l = o.l || 4; e.w = e.l * T; e.h = 10; e.v = o.v || 80; },
    maj(e, W, dt) {
      const p = W.p;
      if (p.mort > 0 || !p.sol || p.plat || Math.abs(p.y + p.h - e.y) > 1.5 || p.x + p.w <= e.x || p.x >= e.x + e.w) return;
      PF.bougerX(W, p, e.v * dt);
    },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, d = ((R.t * e.v) % 16 + 16) % 16;
      ctx.fillStyle = '#1b1412'; ctx.fillRect(x, y, e.w, 9);
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, e.w, 9); ctx.clip(); ctx.fillStyle = 'rgba(255,181,71,.55)';
      for (let xx = x - 16 + d; xx < x + e.w + 16; xx += 16) { const s = Math.sign(e.v) || 1; ctx.beginPath(); ctx.moveTo(xx, y + 2); ctx.lineTo(xx + 4 * s, y + 4.5); ctx.lineTo(xx, y + 7); ctx.lineTo(xx + 2 * s, y + 4.5); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = '#4d3a30'; for (let i = 0; i <= e.l; i++) { ctx.beginPath(); ctx.arc(x + i * T, y + 13, 4, 0, TAU); ctx.fill(); }
    }
  });

  /* Panneau d'aide sans texte, propre à Brasier : brume (Espace + nuage), ombre (rocher + soleil), lave. */
  M('m4panneau', {
    cree(e) { e.w = 34; e.h = 50; e.x += (T - e.w) / 2; e.y += T - e.h; e.calque = -1; },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y;
      ctx.fillStyle = '#3a3024'; ctx.fillRect(x + 15, y + 26, 4, 24);
      ctx.fillStyle = '#1b1412'; D.rr(ctx, x, y, 34, 28, 4); ctx.fill(); ctx.strokeStyle = '#6a4a3a'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.save(); ctx.translate(x + 17, y + 14);
      if (e.icone === 'brume') {
        ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; D.rr(ctx, -14, 2, 28, 10, 2); ctx.stroke(); ctx.fillStyle = C.ink; ctx.font = '700 6px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText('ESPACE', 0, 9.3);
        D.icone(ctx, 'brume', -3, -6, 10, K.glace); ctx.fillStyle = K.glace; for (let i = 0; i < 3; i++) ctx.fillRect(4 + i * 3 + Math.sin(R.t * 4) * 1, -7 + i, 2, 2);
      } else if (e.icone === 'ombre') {
        ctx.fillStyle = K.or; ctx.beginPath(); ctx.arc(-7, -6, 4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#8a6a5a'; ctx.fillRect(-2, -5, 14, 3); ctx.fillStyle = K.glace; ctx.fillRect(3, -1, 4, 3);
        ctx.fillStyle = C.ink; ctx.fillRect(3, 3, 4, 7);
      } else {
        ctx.fillStyle = K.lave; ctx.beginPath(); ctx.moveTo(-12, 10); for (let i = 0; i <= 6; i++) ctx.lineTo(-12 + i * 4, 5 + Math.sin(R.t * 4 + i) * 1.5); ctx.lineTo(12, 10); ctx.fill();
        ctx.fillStyle = C.ambre; D.poly(ctx, [[0, -10], [7, 2], [-7, 2]]); ctx.fill(); ctx.fillStyle = C.sombre; ctx.fillRect(-1, -6, 2, 5);
      }
      ctx.restore();
    }
  });

  /* Décors de Brasier (ajoutés à PF.DECOR : { type: 'decor', quoi: 'm4cheminee' | 'm4creuset' }). */
  PF.DECOR.m4cheminee = (ctx, x, y, R, e) => { // cheminée de soufre : croûte jaune, panache
    const h = (e.haut || 4) * T;
    ctx.fillStyle = '#2a1410'; D.poly(ctx, [[x - 22, y], [x - 12, y - h], [x + 12, y - h], [x + 22, y]]); ctx.fill();
    ctx.fillStyle = '#4a2a1a'; ctx.fillRect(x - 10, y - h * 0.7, 6, h * 0.5);
    ctx.fillStyle = K.soufre; D.poly(ctx, [[x - 14, y - h + 6], [x - 12, y - h - 4], [x + 12, y - h - 4], [x + 14, y - h + 6], [x + 6, y - h + 2], [x - 4, y - h + 8]]); ctx.fill();
    for (let i = 0; i < 4; i++) { const q = (R.t * 0.3 + i / 4 + x * 0.001) % 1; ctx.fillStyle = `rgba(232,240,74,${0.18 * (1 - q)})`; ctx.beginPath(); ctx.arc(x + Math.sin(R.t * 0.7 + i) * 8 + q * 20, y - h - 10 - q * 90, 8 + q * 20, 0, TAU); ctx.fill(); }
  };
  PF.DECOR.m4creuset = (ctx, x, y, R) => {
    ctx.fillStyle = '#2f2420'; D.poly(ctx, [[x - 26, y - 34], [x + 26, y - 34], [x + 18, y], [x - 18, y]]); ctx.fill();
    ctx.fillStyle = K.lave; ctx.fillRect(x - 22, y - 34, 44, 5); D.halo(ctx, x, y - 36, 34, K.lave, 0.4 + 0.1 * Math.sin(R.t * 3));
  };

  /* ========== Le boss : la Forge vivante ==========
     Un haut-fourneau suspendu au plafond (corps = rangée de « = » de 6 × 3 tuiles dans la grille), qu'on contourne
     par-dessous. Tant qu'il est chaud, rien ne l'atteint et il crache des salves de lave en éventail. Ses trois évents
     s'ouvrent tour à tour (flanc gauche bas, flanc droit bas, flanc gauche au milieu) : un jet de brume sur l'évent ouvert
     le refroidit. Les trois refroidis = choc thermique : l'armure craque quelques secondes, on saute sur le cœur
     (ou l'arc le touche). Trois cœurs ; à chaque cycle la salle chauffe plus vite et les salves s'accélèrent.
     Pour le robot de test : e.boss (c'est un boss), e.pv (progrès, moitié de : cœurs × 4 + évents encore chauds + 1 tant qu'elle dort ; jamais plus de 8, sinon le robot préfère rester avant l'arène) et e.cible
     (là où il faut aller : l'évent ouvert ou le cœur). */
  const FORGE = { fenetre: [5, 4.4, 3.8], salve: [2.8, 2.4, 2.0], gouttes: [8, 10, 12], /* test Confins 1 : deux fois plus de gouttes */ chaleur: [0.04, 0.06, 0.08], choc: [5, 4.5, 4] };
  M('m4forge', {
    cree(e, W, o) {
      e.bx = e.x; e.by = e.y; e.bw = 6 * T; e.bh = 3 * T;
      e.x = e.bx - 16; e.y = e.by - 26; e.w = e.bw + 32; e.h = e.bh + 26; // boîte = corps + évents + cœur (pour la brume et l'arc)
      e.ax0 = o.arene[0] * T; e.ax1 = (o.arene[1] + 1) * T; e.sol = e.by + e.bh + 3 * T;
      e.boss = true; e.ennemi = true; e.coeurMax = 3;
      this.zero(e);
    },
    zero(e) { Object.assign(e, { coeur: 3, froids: [0, 0, 0], ouvert: -1, tv: 0, etat: 'dort', t: 0, cycle: 0, cd: 1.6, salves: 0, fis: 0, cible: null }); e.pv = this.pvDe(e); },
    pvDe(e) { return (e.coeur * 4 + (e.etat === 'choc' ? 0 : 3 - e.froids[0] - e.froids[1] - e.froids[2]) + (e.etat === 'dort' ? 1 : 0)) / 2; },
    events(e) { return [{ x: e.bx - 12, y: e.by + 2 * T + 4, w: 14, h: 24 }, { x: e.bx + e.bw - 2, y: e.by + 2 * T + 4, w: 14, h: 24 }, { x: e.bx - 12, y: e.by + T - 2, w: 14, h: 24 }]; },
    coeurBoite(e) { return { x: e.bx + e.bw / 2 - 24, y: e.by - 22, w: 48, h: 22 }; },
    prochain(e) { for (let k = 1; k <= 3; k++) { const i = (e.ouvert + k + 3) % 3; if (!e.froids[i]) return i; } return -1; },
    ouvrir(e, W) { e.ouvert = this.prochain(e); e.tv = FORGE.fenetre[e.cycle]; if (e.ouvert >= 0) fx(W, { son: 'm4Event' }); },
    cibleDe(e) {
      if (e.etat === 'choc') return { x: e.bx + e.bw / 2, y: e.by - 24 };
      if (e.etat === 'dort') return { x: e.ax0 + 4 * T, y: e.sol };
      if (e.etat !== 'chaud' && e.etat !== 'reveil') return null;
      const i = e.ouvert >= 0 ? e.ouvert : this.prochain(e);
      return i === 1 ? { x: e.bx + e.bw + 3.5 * T, y: e.by + 3 * T } : { x: e.bx - 3.5 * T, y: e.by + 3 * T };
    },
    salve(e, W) {
      // test Confins 2 (« la moitié des gouttes se claque au plafond ou sur la plateforme du dessus », « emplacements plus aléatoires ») :
      // chaque goutte vise un point du sol de l'arène (tiré au hasard, mais le même pour une même salve : le robot reste reproductible),
      // jamais le dessus de la Forge ; une par salve vise Muski ; le haut de la courbe reste sous le plafond de la salle.
      const n = FORGE.gouttes[e.cycle], s = e.salves++, x0 = e.bx + e.bw / 2, y0 = e.by - 16, G = 1100;
      let plaf = 0; for (let cy = Math.floor(y0 / T) - 1; cy >= 0; cy--) if (PF.solide(W, Math.floor(x0 / T), cy)) { plaf = (cy + 1) * T; break; }
      const hMax = Math.max(40, y0 - plaf - 20), hasard = k => { const v = Math.sin((s * 31 + k * 7.13 + 1) * 12.9898) * 43758.5453; return v - Math.floor(v); };
      const g0 = e.ax0 + T * 1.5, g1 = e.ax1 - T * 1.5, f0 = e.bx - T, f1 = e.bx + e.bw + T, pcx = W.p.x + W.p.w / 2;
      for (let k = 0; k < n; k++) {
        let tx = k === 0 ? pcx : g0 + hasard(k) * (g1 - g0);
        if (tx > f0 && tx < f1) tx = tx < x0 ? f0 - hasard(k + 50) * 2 * T : f1 + hasard(k + 50) * 2 * T; // pas sur la Forge
        tx = Math.max(g0, Math.min(g1, tx));
        const h = hMax * (0.55 + 0.45 * hasard(k + 100)), vy = -Math.sqrt(2 * G * h), chute = e.sol - 12 - y0;
        const tv = (-vy + Math.sqrt(vy * vy + 2 * G * chute)) / G;
        PF.ajoute(W, 'm4goutte', { _px: true, x: x0 - 6, y: y0, w: 12, h: 12, vx: (tx - x0) / tv, vy, ephemere: true, solForge: e.sol - T });
      }
      fx(W, { son: 'm4Salve', gerbe: [e.bx + e.bw / 2, e.by - 10, 10, K.lave, 200] });
    },
    maj(e, W, dt) {
      const p = W.p, pcx = p.x + p.w / 2;
      e.t -= dt; if (e.fis > 0) e.fis -= dt;
      switch (e.etat) {
        case 'dort':
          if (p.mort <= 0 && pcx > e.ax0 + T * 3 && pcx < e.ax1 - T && p.y > e.by - T * 4) {
            e.etat = 'reveil'; e.t = 1.6; W.arene = { x0: e.ax0, x1: e.ax1, y: e.sol };
            PF.grilles(W, 'entree', 'fermer');
            fx(W, { son: 'm4Reveil', musique: 'm4forge', shake: 10, bandeau: ['LA FORGE VIVANTE', 'Refroidis ses trois évents à la brume, puis frappe son cœur.', { c: K.lave, place: 'haut', d: 3.8, grand: true }] });
          }
          e.pv = this.pvDe(e); e.cible = this.cibleDe(e); return;
        case 'reveil': if (e.t <= 0) { e.etat = 'chaud'; this.ouvrir(e, W); } break;
        case 'chaud':
          W.m4forge = FORGE.chaleur[e.cycle];
          e.tv -= dt; if (e.tv <= 0) this.ouvrir(e, W);
          e.cd -= dt; if (e.cd <= 0) { e.cd = FORGE.salve[e.cycle]; this.salve(e, W); }
          break;
        case 'choc':
          W.m4forge = -0.2;
          if (e.t <= 0) { e.etat = 'chaud'; e.froids = [0, 0, 0]; e.ouvert = -1; this.ouvrir(e, W); e.cd = 1.2; fx(W, { son: 'm4Ressoude', bandeau: ['L’armure se ressoude', null, { c: K.lave, place: 'bas', d: 1.6 }] }); }
          break;
        case 'touche':
          W.m4forge = -0.2;
          if (e.t <= 0) { e.etat = 'chaud'; e.froids = [0, 0, 0]; e.ouvert = -1; this.ouvrir(e, W); e.cd = 1.4; }
          break;
        case 'meurt':
          W.m4forge = 0;
          if (W.n % 14 === 0) fx(W, { gerbe: [e.bx + (W.n * 37) % e.bw, e.by + (W.n * 17) % e.bh, 8, W.n % 28 ? K.lave : K.glace, 220], son: W.n % 42 === 0 ? 'pfEcrase' : null, shake: 3 });
          if (e.t <= 0) {
            e.mort = true; W.arene = null;
            PF.grilles(W, 'entree', 'ouvrir'); PF.grilles(W, 'sortie', 'ouvrir');
            PF.ajoute(W, 'm4epave', { _px: true, x: e.bx, y: e.by, w: e.bw, h: e.bh });
            fx(W, { son: 'pfVictoire', musique: W.s.def.musique, shake: 14, flash: 0.6, flashC: '216,251,255', gerbe: [e.bx + e.bw / 2, e.by + e.bh / 2, 60, K.glace, 380], anneau: [e.bx + e.bw / 2, e.by + e.bh / 2, K.glace, 160], bandeau: ['La Forge s’éteint', 'La balise est juste derrière.', { c: C.vert, place: 'haut', d: 3 }] });
          }
          e.pv = 0; e.cible = null; return;
      }
      // le toit brûle tant qu'elle est chaude
      if (p.mort <= 0 && p.sol && Math.abs(p.y + p.h - e.by) < 2 && p.x + p.w > e.bx && p.x < e.bx + e.bw && e.etat !== 'choc' && W.chaleur != null) W.chaleur = Math.min(1, W.chaleur + CH.dessus * dt);
      // le cœur : on lui saute dessus pendant le choc thermique
      if (e.etat === 'choc' && p.mort <= 0 && p.vy > 0) {
        const hb = this.coeurBoite(e);
        if (chev(p, hb) && p.py + p.h <= hb.y + 12) { p.vy = -(W.inPrev.saut ? 760 : 560); p.saute = !!W.inPrev.saut; p.coupe = false; p.dashAir = true; p.y = hb.y - p.h; this.blesse(e, W); }
      }
      e.pv = this.pvDe(e); e.cible = this.cibleDe(e);
    },
    brume(e, W, c) { // brumeSuivie : un jet qui couvre l'évent ouvert le refroidit
      if (e.etat !== 'chaud' || e.ouvert < 0) return;
      const v = this.events(e)[e.ouvert];
      if (!chev(c, { x: v.x - 10, y: v.y - 10, w: v.w + 20, h: v.h + 20 })) return;
      e.froids[e.ouvert] = 1;
      fx(W, { son: 'm4Evente', vapeur: [v.x + 7, v.y + 12, 10] });
      if (e.froids[0] + e.froids[1] + e.froids[2] === 3) {
        e.etat = 'choc'; e.t = FORGE.choc[e.cycle]; e.ouvert = -1; e.fis = 1;
        fx(W, { son: 'm4Choc', shake: 12, flash: 0.45, flashC: '216,251,255', gerbe: [e.bx + e.bw / 2, e.by + e.bh / 2, 30, '#d8fbff', 300], bandeau: ['Choc thermique !', 'L’armure craque : saute sur le cœur.', { c: K.glace, place: 'haut', d: 2.4 }] });
      } else this.ouvrir(e, W);
    },
    blesse(e, W) {
      e.coeur--;
      fx(W, { son: 'm4Coeur', shake: 8, gerbe: [e.bx + e.bw / 2, e.by - 10, 24, K.or, 280] });
      if (e.coeur <= 0) { e.etat = 'meurt'; e.t = 2.2; W.st.ennemis++; }
      else { e.etat = 'touche'; e.t = 1.2; e.cycle = Math.min(2, e.cycle + 1); fx(W, { bandeau: [`Cœur touché · ${e.coeurMax - e.coeur} / ${e.coeurMax}`, 'Elle chauffe plus vite à chaque fois.', { c: K.or, place: 'bas', d: 2 }] }); }
    },
    touche(e, W) { if (e.etat === 'choc') this.blesse(e, W); else fx(W, { son: 'pfInter' }); return true; },
    reapparition(e, W) { // retour à la borne : le combat recommence à zéro
      if (e.mort) return;
      const engage = e.etat !== 'dort';
      this.zero(e); W.arene = null; W.m4forge = 0;
      PF.grilles(W, 'entree', 'ouvrir');
      if (engage) fx(W, { musique: W.s.def.musique });
    },
    dessin(ctx, e, R) {
      const x = e.bx, y = e.by, w = e.bw, h = e.bh, t = R.t, et = e.etat, choc = et === 'choc', flash = et === 'touche' && Math.floor(t * 20) % 2;
      const chaud = et === 'chaud' || et === 'reveil', pul = 0.5 + 0.5 * Math.sin(t * (chaud ? 5 : 2));
      // chaînes jusqu'au plafond
      ctx.strokeStyle = '#3a2c28'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(x + 14, y); ctx.lineTo(x + 14, y - 4 * T); ctx.moveTo(x + w - 14, y); ctx.lineTo(x + w - 14, y - 4 * T); ctx.stroke(); ctx.setLineDash([]);
      if (chaud) D.halo(ctx, x + w / 2, y + h / 2, w * 0.9, K.lave, 0.25 + 0.15 * pul);
      // corps
      ctx.fillStyle = flash ? '#ffffff' : '#2a1d1a'; D.rr(ctx, x - 2, y - 2, w + 4, h + 4, 8); ctx.fill();
      const arm = flash ? '#ffffff' : choc ? '#6f7f86' : et === 'dort' ? '#5a2a1c' : `rgb(${Math.round(150 + 90 * pul)},${Math.round(50 + 30 * pul)},26)`;
      ctx.fillStyle = arm; for (let i = 0; i < 3; i++) { D.rr(ctx, x + 4 + i * (w - 8) / 3, y + 4, (w - 8) / 3 - 4, h - 26, 4); ctx.fill(); }
      ctx.fillStyle = '#1b1412'; ctx.fillRect(x + 6, y + h - 20, w - 12, 14); // gueule du fourneau
      ctx.fillStyle = choc ? '#3a4a50' : et === 'dort' ? '#5a1208' : K.or; ctx.globalAlpha = choc ? 1 : 0.6 + 0.4 * pul;
      for (let i = 0; i < 7; i++) ctx.fillRect(x + 12 + i * (w - 24) / 6 - 3, y + h - 17, 6, 8); ctx.globalAlpha = 1;
      ctx.fillStyle = '#8a6a5a'; for (const [rx, ry] of [[8, 8], [w - 10, 8], [8, h - 26], [w - 10, h - 26]]) ctx.fillRect(x + rx, y + ry, 3, 3);
      ctx.fillStyle = '#f2b134'; ctx.font = '700 7px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('AUBE · FONDERIE 3', x + w / 2, y + h - 30);
      if (choc || e.fis > 0) { // fissures du choc thermique
        ctx.strokeStyle = choc ? `rgba(216,251,255,${0.6 + 0.4 * Math.sin(t * 20)})` : 'rgba(216,251,255,.5)'; ctx.lineWidth = 2; ctx.beginPath();
        ctx.moveTo(x + 20, y + 4); ctx.lineTo(x + 34, y + 22); ctx.lineTo(x + 28, y + 40); ctx.moveTo(x + w / 2, y + 2); ctx.lineTo(x + w / 2 + 10, y + 24); ctx.lineTo(x + w / 2 - 6, y + 44);
        ctx.moveTo(x + w - 24, y + 6); ctx.lineTo(x + w - 38, y + 30); ctx.lineTo(x + w - 30, y + 50); ctx.stroke();
      }
      // évents : ouvert (jaune, il souffle), refroidi (bleu givré), fermé (sombre)
      this.events(e).forEach((v, i) => {
        const ouvert = chaud && e.ouvert === i, froid = e.froids[i] && !choc && et !== 'touche';
        ctx.fillStyle = '#1b1412'; D.rr(ctx, v.x, v.y, v.w, v.h, 3); ctx.fill();
        ctx.fillStyle = ouvert ? K.or : froid || choc ? K.glace : '#4a2a1a';
        for (let k = 0; k < 3; k++) ctx.fillRect(v.x + 3, v.y + 4 + k * 7, v.w - 6, 3);
        if (ouvert) {
          D.halo(ctx, v.x + 7, v.y + 12, 34, K.or, 0.5 + 0.3 * Math.sin(t * 12));
          const s = i === 1 ? 1 : -1;
          for (let k = 0; k < 4; k++) { const q = (t * 1.8 + k / 4) % 1; ctx.fillStyle = `rgba(255,${Math.round(200 - q * 120)},80,${0.6 * (1 - q)})`; ctx.beginPath(); ctx.arc(v.x + 7 + s * (8 + q * 36), v.y + 12 + Math.sin(t * 6 + k) * 4, 4 + q * 9, 0, TAU); ctx.fill(); }
        } else if (froid) D.halo(ctx, v.x + 7, v.y + 12, 18, K.glace, 0.4);
      });
      // le cœur, sur le dessus : sous un dôme brûlant, puis à nu pendant le choc
      const hb = this.coeurBoite(e), hx = hb.x + hb.w / 2, hy = hb.y + hb.h;
      if (choc) { // test Confins 1 : un gros buzzer qui clignote (le rond jaune ne disait pas qu'il fallait sauter dessus)
        const clig = Math.floor(t * 6) % 2, rebond = Math.abs(Math.sin(t * 5)) * 8;
        D.halo(ctx, hx, hy - 10, 50, clig ? '#ff5d5d' : K.or, 0.45 + 0.3 * clig);
        ctx.fillStyle = '#2a2220'; D.rr(ctx, hx - 22, hy - 6, 44, 8, 3); ctx.fill();                     // socle
        ctx.fillStyle = '#8a8f96'; D.rr(ctx, hx - 17, hy - 10, 34, 6, 2); ctx.fill();                    // collerette
        ctx.fillStyle = clig ? '#ff4b3a' : '#b0281c'; ctx.beginPath(); ctx.ellipse(hx, hy - 10, 14, 11, 0, Math.PI, 0); ctx.fill(); // dôme
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(hx - 5, hy - 15, 4, 2.5, -0.4, 0, TAU); ctx.fill();
        ctx.fillStyle = K.or; D.poly(ctx, [[hx - 9, hy - 46 - rebond], [hx + 9, hy - 46 - rebond], [hx, hy - 34 - rebond]]); ctx.fill(); // flèche : saute ici
        ctx.fillRect(hx - 3, hy - 56 - rebond, 6, 11);
        ctx.fillStyle = '#6f7f86'; D.poly(ctx, [[hx - 24, hy], [hx - 20, hy - 14], [hx - 12, hy - 6]]); ctx.fill(); D.poly(ctx, [[hx + 24, hy], [hx + 20, hy - 14], [hx + 12, hy - 6]]); ctx.fill();
        ctx.fillStyle = K.glace; for (let k = 0; k < 3; k++) { const a = t * 3 + k * TAU / 3; ctx.fillRect(hx + Math.cos(a) * 26 - 2, hy - 26 + Math.sin(a) * 4, 4, 4); }
      } else {
        ctx.fillStyle = flash ? '#fff' : arm; ctx.beginPath(); ctx.ellipse(hx, hy, 22, 18, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#1b1412'; ctx.fillRect(hx - 22, hy - 2, 44, 3);
        if (chaud) { ctx.fillStyle = K.or; ctx.globalAlpha = 0.5 + 0.5 * pul; ctx.fillRect(hx - 8, hy - 12, 16, 3); ctx.globalAlpha = 1; }
      }
      // barre du boss (à l'écran)
      if (W_arene(R) && et !== 'dort' && R.hud) {
        ctx.save(); ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
        const bw = Math.min(420, R.sw * 0.5), bx = R.sw / 2 - bw / 2, by = R.sh - 46;
        ctx.textAlign = 'center'; ctx.font = '700 12px "Chakra Petch", sans-serif'; ctx.fillStyle = K.lave; ctx.fillText('LA FORGE VIVANTE', R.sw / 2, by - 8);
        for (let i = 0; i < e.coeurMax; i++) { ctx.fillStyle = i < e.coeur ? K.lave : 'rgba(77,97,88,.5)'; ctx.fillRect(bx + i * bw / e.coeurMax + 2, by, bw / e.coeurMax - 4, 10); }
        for (let i = 0; i < 3; i++) { const ouvert = chaud && e.ouvert === i, f = e.froids[i] || choc; ctx.fillStyle = f ? K.glace : ouvert && Math.floor(t * 6) % 2 ? K.or : 'rgba(77,97,88,.6)'; ctx.beginPath(); ctx.arc(R.sw / 2 - 20 + i * 20, by + 22, 5, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
    }
  });
  const W_arene = R => !!(R.W && R.W.arene);
  M('m4epave', { // la Forge éteinte, froide et fendue
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, w = e.w, h = e.h;
      ctx.strokeStyle = '#3a2c28'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(x + 14, y); ctx.lineTo(x + 14, y - 4 * T); ctx.moveTo(x + w - 14, y); ctx.lineTo(x + w - 14, y - 4 * T); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#2a2624'; D.rr(ctx, x - 2, y - 2, w + 4, h + 4, 8); ctx.fill();
      ctx.fillStyle = '#4a5054'; for (let i = 0; i < 3; i++) { D.rr(ctx, x + 4 + i * (w - 8) / 3, y + 4, (w - 8) / 3 - 4, h - 26, 4); ctx.fill(); }
      ctx.strokeStyle = 'rgba(143,232,255,.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 20, y + 4); ctx.lineTo(x + 34, y + 22); ctx.lineTo(x + 28, y + 40); ctx.moveTo(x + w / 2, y + 2); ctx.lineTo(x + w / 2 + 10, y + 24); ctx.stroke();
      for (let i = 0; i < 3; i++) { const q = (R.t * 0.4 + i / 3) % 1; ctx.fillStyle = `rgba(220,230,235,${0.25 * (1 - q)})`; ctx.beginPath(); ctx.arc(x + w / 2 + Math.sin(R.t + i) * 10, y - 6 - q * 60, 6 + q * 14, 0, TAU); ctx.fill(); }
    }
  });

  /* ========== Fond : soleil énorme, cheminées de soufre, coulées, air qui ondule ========== */
  const rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(4404);
  const CHEM = [], CRETES = [];
  for (let x = 0; x < 2400; x += 150 + rnd() * 230) CHEM.push([x, 110 + rnd() * 170, 16 + rnd() * 16, rnd()]);
  for (let x = 0; x < 1800; x += 70 + rnd() * 120) CRETES.push([x, 50 + rnd() * 120, rnd()]);
  function fondBrasier(ctx, o) {
    const { w, h, cx, cy, s, t, mix, tp, ox, oy, P } = o;
    if (F.beau && F.B.fondConfins('M4', ctx, o)) return;
    // le soleil, trop près
    const sx = w * 0.7 - ox * 2, sy = h * 0.2 - oy, r = Math.min(w, h) * 0.12;
    let g = ctx.createRadialGradient(sx, sy, r * 0.6, sx, sy, r * 4); g.addColorStop(0, 'rgba(255,220,120,.55)'); g.addColorStop(1, 'rgba(255,90,31,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff1c0'; ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,150,.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(sx, sy, r * (1.15 + i * 0.12) + Math.sin(t * 2 + i) * 3, 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = 1;
    // plan lointain : cheminées de soufre et leurs panaches
    const bandeY = h * 0.6 - cy * 0.05 * s, l1 = cx * 0.12 * s, k1 = s * 0.5, per = 2400 * k1, r0 = Math.floor(l1 / per) - 1;
    const m1 = mix(P.lointain, '#111111', tp);
    ctx.fillStyle = m1; ctx.fillRect(0, bandeY, w, h);
    for (let rep = r0; rep < r0 + 3; rep++) for (const [x, hh, ww, ph] of CHEM) {
      const X = x * k1 + rep * per - l1; if (X < -80 || X > w + 80) continue;
      const top = bandeY - hh * k1;
      ctx.fillStyle = m1; D.poly(ctx, [[X - ww * k1, bandeY + 2], [X - ww * k1 * 0.5, top], [X + ww * k1 * 0.5, top], [X + ww * k1, bandeY + 2]]); ctx.fill();
      ctx.fillStyle = 'rgba(232,240,74,.55)'; ctx.fillRect(X - ww * k1 * 0.55, top - 2, ww * k1 * 1.1, 3);
      for (let i = 0; i < 4; i++) { const q = (t * 0.12 + i / 4 + ph) % 1; ctx.fillStyle = `rgba(200,190,90,${0.16 * (1 - q)})`; ctx.beginPath(); ctx.arc(X + q * 40 * k1 + Math.sin(t * 0.5 + i) * 6, top - q * 120 * k1, (6 + q * 26) * k1 * 2, 0, TAU); ctx.fill(); }
    }
    // plan moyen : crêtes sombres veinées de coulées
    const l2 = cx * 0.35 * s, k2 = s * 0.7, per2 = 1800 * k2, baseY = h * 0.8 - cy * 0.25 * s * 0.4, q0 = Math.floor(l2 / per2) - 1;
    const m2 = mix(P.moyen, '#181818', tp);
    ctx.fillStyle = m2; ctx.beginPath(); ctx.moveTo(0, h);
    for (let rep = q0; rep < q0 + 4; rep++) for (const [x, hh] of CRETES) { const X = x * k2 + rep * per2 - l2; if (X < -300 || X > w + 300) continue; ctx.lineTo(X, baseY - hh * k2); ctx.lineTo(X + 26 * s, baseY - hh * k2 * 0.8); }
    ctx.lineTo(w, baseY); ctx.lineTo(w, h); ctx.closePath(); ctx.fill(); ctx.fillRect(0, baseY - 1, w, h);
    ctx.lineWidth = 2.5 * s;
    for (let rep = q0; rep < q0 + 4; rep++) for (const [x, hh, ph] of CRETES) {
      if (ph < 0.55) continue; const X = x * k2 + rep * per2 - l2; if (X < -60 || X > w + 60) continue;
      ctx.strokeStyle = `rgba(255,90,31,${0.45 + 0.25 * Math.sin(t * 1.5 + ph * 20)})`; ctx.beginPath(); ctx.moveTo(X + 2, baseY - hh * k2 + 4); ctx.quadraticCurveTo(X + 18 * s, baseY - hh * k2 * 0.5, X + 6 * s, baseY + 10); ctx.stroke();
    }
    // l'air qui ondule
    for (let i = 0; i < 7; i++) { const yy = h * (0.3 + i * 0.09) + Math.sin(t * 1.1 + i * 2) * 8; ctx.fillStyle = `rgba(255,170,90,${0.03 + 0.015 * Math.sin(t * 2 + i)})`; ctx.fillRect(0, yy, w, 2 + Math.sin(t * 3 + i) * 1.5); }
  }

  /* ========== Musiques : petit séquenceur propre à Brasier ==========
     F.Sfx ne sait jouer que ses thèmes connus ; ces deux thèmes sont déclarés (ajouteTheme) pour que F.Sfx.music
     les accepte, puis joués ici, note à note, tant que F.Sfx.wantMusic les demande. Volume = réglage « musique ». */
  const S = F.Sfx;
  const MUS = {
    m4fonderie: { bpm: 96, root: 55, ch: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-5, -1, 2]] },   // basses lourdes et marteaux
    m4forge: { bpm: 132, root: 61.74, ch: [[0, 3, 7], [1, 4, 8], [0, 3, 7], [-2, 1, 5]] }         // enclume en contretemps
  };
  if (S) {
    if (S.ajouteTheme) Object.keys(MUS).forEach(id => S.ajouteTheme(id, { root: MUS[id].root, beat: 30 / MUS[id].bpm, ch: [[0]], mel: [0] }));
    let sq = { mode: null, next: 0, step: 0 };
    const hz = (th, n) => th.root * Math.pow(2, n / 12);
    const pas = (id, th, st, t, beat, kv) => {
      const ch = th.ch[Math.floor(st / 16) % th.ch.length], b = st % 16, v = x => x * kv;
      if (id === 'm4fonderie') {
        if (b % 4 === 0) S.tone(58, { t, d: 0.22, v: v(0.32), glide: 0.45 });                                   // grosse caisse
        if (b === 0 || b === 3 || b === 8 || b === 11) S.tone(hz(th, ch[0]), { type: 'sawtooth', t, d: beat * 2.6, v: v(0.13), filt: 260 }); // basse lourde
        if (b === 4 || b === 12) { S.noise({ t, d: 0.07, v: v(0.32), type: 'bandpass', f: 1900, q: 4 }); S.tone(1480, { type: 'square', t, d: 0.05, v: v(0.03), filt: 3000 }); } // marteau
        if (b === 14 && st % 32 === 30) S.noise({ t, d: 0.06, v: v(0.22), type: 'bandpass', f: 2600, q: 5 });
        if (b === 0) ch.forEach((n, i) => S.tone(hz(th, n + 12), { type: 'triangle', t: t + i * 0.02, a: 0.4, d: beat * 12, v: v(0.025) }));
        if (b % 2 === 1) S.noise({ t, d: 0.03, v: v(0.05), type: 'highpass', f: 7000 });
      } else {
        if (b % 4 === 0) S.tone(62, { t, d: 0.18, v: v(0.34), glide: 0.4 });
        if (b % 2 === 0) S.tone(hz(th, ch[0] + (b === 6 || b === 14 ? 12 : 0)), { type: 'sawtooth', t, d: beat * 0.9, v: v(0.1), filt: 380 });
        if (b % 2 === 1) { S.tone(2093, { type: 'square', t, d: 0.05, v: v(0.022), filt: 5000 }); S.tone(2794, { type: 'triangle', t, d: 0.12, v: v(0.02) }); S.noise({ t, d: 0.04, v: v(0.12), type: 'bandpass', f: 3200, q: 6 }); } // enclume à contretemps
        if (b === 0 || b === 10) S.tone(hz(th, ch[2] + 12), { type: 'square', t, d: beat * 1.8, v: v(0.03), filt: 1600 });
        if (b === 0) S.tone(hz(th, ch[0] - 12), { type: 'sine', t, a: 0.1, d: beat * 14, v: v(0.12) });
      }
    };
    setInterval(() => {
      const mode = S.wantMusic, th = MUS[mode];
      if (!th || !PF.on || !S.ready || S.held || S.fin || (S.prefs && S.prefs.mute)) { sq.mode = null; return; }
      const now = performance.now() / 1000, beat = 30 / th.bpm, pr = S.prefs || { music: 0.45, sfx: 0.7 };
      const kv = pr.sfx > 0 ? Math.min(2, (pr.music * 0.5) / pr.sfx) : 0;
      if (sq.mode !== mode || sq.next < now - 1) sq = { mode, next: now + 0.1, step: 0 };
      if (kv <= 0) return;
      while (sq.next < now + 0.3) { pas(mode, th, sq.step, Math.max(0, sq.next - now), beat, kv); sq.step++; sq.next += beat; }
    }, 100);

    /* Sons de Brasier. */
    if (S.ajouteSon) {
      S.ajouteSon('m4Brume', () => { S.noise({ d: 0.42, v: 0.2, type: 'highpass', f: 2600, f2: 5500 }); S.noise({ d: 0.28, v: 0.1, type: 'bandpass', f: 900, q: 1.5 }); });
      S.ajouteSon('m4Gel', () => { for (let i = 0; i < 4; i++) S.tone(1700 + i * 420, { type: 'triangle', t: i * 0.035, d: 0.08, v: 0.045 }); S.noise({ d: 0.15, v: 0.12, type: 'highpass', f: 4000 }); });
      S.ajouteSon('m4Plouf', () => { S.noise({ d: 0.5, v: 0.4, f: 600, f2: 120 }); S.tone(180, { d: 0.35, v: 0.2, glide: 0.4 }); });
      S.ajouteSon('m4Alerte', () => { S.tone(988, { type: 'square', d: 0.08, v: 0.05, filt: 2500 }); S.tone(988, { type: 'square', t: 0.14, d: 0.08, v: 0.05, filt: 2500 }); });
      S.ajouteSon('m4Bulle', () => { S.tone(220, { d: 0.12, v: 0.14, glide: 2.4 }); S.noise({ t: 0.05, d: 0.12, v: 0.1, type: 'bandpass', f: 1200, q: 2 }); });
      S.ajouteSon('m4Goutte', () => S.noise({ d: 0.25, v: 0.12, type: 'bandpass', f: 3000, f2: 1200, q: 1 }));
      S.ajouteSon('m4Salamandre', () => { S.noise({ d: 0.3, v: 0.22, f: 900, f2: 300 }); S.tone(320, { type: 'triangle', d: 0.15, v: 0.06, glide: 1.8 }); });
      S.ajouteSon('m4Event', () => S.tone(140, { type: 'sawtooth', d: 0.5, v: 0.08, glide: 1.4, filt: 700 }));
      S.ajouteSon('m4Evente', () => { S.noise({ d: 0.7, v: 0.25, type: 'highpass', f: 3000, f2: 1200 }); S.tone(1320, { type: 'triangle', t: 0.1, d: 0.3, v: 0.06 }); });
      S.ajouteSon('m4Choc', () => { S.noise({ d: 0.08, v: 0.5, type: 'highpass', f: 2000 }); for (let i = 0; i < 6; i++) S.noise({ t: 0.06 + i * 0.07, d: 0.05, v: 0.3, type: 'bandpass', f: 2500 + i * 300, q: 3 }); S.tone(60, { t: 0.05, d: 0.9, v: 0.35, glide: 0.5 }); });
      S.ajouteSon('m4Coeur', () => { S.noise({ d: 0.3, v: 0.45, f: 2200, f2: 200 }); S.tone(98, { type: 'square', d: 0.4, v: 0.12, glide: 0.5, filt: 900 }); S.tone(1568, { type: 'triangle', t: 0.08, d: 0.3, v: 0.06 }); });
      S.ajouteSon('m4Reveil', () => { S.tone(55, { type: 'sawtooth', a: 0.2, d: 1.5, v: 0.18, glide: 1.5, filt: 380 }); S.noise({ a: 0.3, d: 1.2, v: 0.2, f: 300, f2: 900 }); [0, 0.35, 0.7].forEach(t => S.tone(1760, { type: 'square', t, d: 0.06, v: 0.03, filt: 3500 })); });
      S.ajouteSon('m4Salve', () => { S.noise({ d: 0.35, v: 0.3, f: 500, f2: 1800 }); S.tone(110, { type: 'sawtooth', d: 0.25, v: 0.08, glide: 1.6, filt: 600 }); });
      S.ajouteSon('m4Ressoude', () => { S.tone(220, { type: 'sawtooth', d: 0.6, v: 0.08, glide: 1.8, filt: 900 }); S.noise({ d: 0.4, v: 0.15, type: 'bandpass', f: 1500, q: 2 }); });
    }
  }

  /* ========== Le niveau ==========
     coulees(sections) : avant PF.niveau, chaque suite de « l » (et de « z ») d'une ligne devient un objet m4lave
     (surface si la tuile au-dessus n'est pas de la lave), chaque « z » une salamandre. La grille reste lisible. */
  function coulees(sections) {
    const LAVE = 'lz';
    sections.forEach(s => {
      s.objets = s.objets || [];
      s.lignes = s.lignes.map((l, r) => {
        let out = '';
        for (let c = 0; c < l.length;) {
          if (!LAVE.includes(l[c])) { out += l[c]; c++; continue; }
          const c0 = c; while (c < l.length && LAVE.includes(l[c])) { if (l[c] === 'z') s.objets.push({ type: 'm4salamandre', x: c, y: r }); c++; }
          const dessus = r > 0 ? s.lignes[r - 1][c0] : '.';
          s.objets.push({ type: 'm4lave', x: c0, y: r, l: c - c0, fond: LAVE.includes(dessus) });
          out += '.'.repeat(c - c0);
        }
        return out;
      });
    });
    return sections;
  }
  PF.LEGENDE.objets.K = { type: 'm4drone' };
  PF.LEGENDE.objets.u = { type: 'm4soufriere' };

  PF.niveau({
    id: 'fonderie',
    renfort: { type: 'm4drone', n: 2, vol: true }, // test Confins 1 : plus d'ennemis (monde.js, renfort)
    nom: 'La Fonderie du soleil',
    resume: 'Une planète qui brûle, des rivières de lave et une fonderie de l’Aube qui tourne encore.',
    monde: 'M4',
    tempsObjectif: 95, // 1:35, demandé au test V1    // ★ sous ce temps. Robot (outils/bot-plateforme.js, brume seule) : 85,74 s sans dégât, Forge comprise (test Confins 2 : gouttes qui atteignent le sol) → × 1,5 = 128,6 → 130 s — test Confins 3 : 2:00 demandé
    musique: 'm4fonderie',
    physique: { gravite: 8.9 / 9.8, trainee: 1.5 },
    soleil: [1, 1, 1, 1.4, 1],  // facteur de la chaleur au soleil, par section (la 4 est en plein soleil : × 1,4)
    palette: {
      ciel: ['#1a0606', '#5a1208', '#c8401a'], lointain: '#2e0c0a', moyen: '#1f0907', brume: 'rgba(255,90,31,.16)',
      roche: ['#3a1a12', '#331610'], rocheBord: ['#a2441c', '#6a2a14'], herbe: '#ffd23f', cristal: ['#ffd23f', '#e8f04a'],
      metal: ['#3a2c28', '#231a17', '#7a5040']
    },
    blindage: { plaque: '#f3efe6', ombre: '#b8b0a2', reflet: 'rgba(255,255,255,.75)', rivet: '#8d867a' }, // tuiles de céramique blanche
    fond: fondBrasier,
    replique: 'Mes rivets ont fondu. Un peu.',
    couleurDepart: 0,
    test: {
      boss: { x: 391, y: 11, pouvoir: 'brume' },
      route: [
        { x: 10, y: 25 }, { x: 24, y: 25 }, { x: 36, y: 25 }, { x: 45, y: 22 }, { x: 56, y: 25 }, { x: 66, y: 25 }, { x: 76, y: 25 }, { x: 88, y: 25 }, { x: 95, y: 25, n: 'borne 1' },
        { x: 104, y: 25, n: 'brume froide' }, { x: 118, y: 25, n: 'lave figée' }, { x: 128, y: 25 }, { x: 132, y: 25 }, { x: 133, y: 22 }, { x: 141, y: 19 }, { x: 134, y: 16 }, { x: 143, y: 13 }, { x: 150, y: 11 }, { x: 154, y: 11, n: 'borne 2' },
        { x: 170, y: 11 }, { x: 182, y: 11 }, { x: 188, y: 11 }, { x: 196, y: 11 }, { x: 200, y: 11 }, { x: 212, y: 11 }, { x: 226, y: 11 }, { x: 235, y: 11 }, { x: 246, y: 11 }, { x: 252, y: 11, n: 'borne 3' },
        { x: 270, y: 11 }, { x: 282, y: 11 }, { x: 296, y: 11 }, { x: 306, y: 11 }, { x: 320, y: 11, n: 'borne 4' }, { x: 330, y: 11 }, { x: 344, y: 11 }, { x: 358, y: 11 }, { x: 366, y: 11 },
        { x: 378, y: 11, n: 'borne 5' }, { boss: true, n: 'la Forge' }, { x: 438, y: 11, n: 'balise' }
      ],
      secrets: { // morceaux de route pour vérifier les Éclats (robot : FuskiBotPF.run avec cette route à la place)
        eclat1: [{ x: 45, y: 22 }, { x: 56, y: 25 }, { x: 50, y: 25, n: 'éclat 1', atteint: W => W.st.eclats[0] === 1 }],
        eclat2: [{ x: 213, y: 8 }, { x: 219, y: 6, n: 'réacteur' }, { x: 225, y: 6 }, { x: 229, y: 5 }, { x: 231, y: 1, n: 'éclat 2', atteint: W => W.st.eclats[1] === 1 }],
        eclat3: [{ x: 311, y: 11 }, { x: 316, y: 6 }, { x: 320, y: 6, n: 'éclat 3', atteint: W => W.st.eclats[2] === 1 }]
      }
    },
    sections: coulees([
      { // 1 · découvrir : la chaleur (ombre des dalles), la lave à sauter, une salamandre, une soufrière. Secret : la fausse roche du plateau.
        nom: 'Les Coulées', decalage: 12, largeur: 100,
        lignes: [
        '##..................................................................................................',
        '##..................................................................................................',
        '##..................................................................................................',
        '##..................................................................................................',
        '##..................................................................................................',
        '##..................................................................................................',
        '##..................................................................................................',
        '##..................................................................................................',
        '##........................................................#########.................................',
        '##.................########.......................................................#########.........',
        '##..................................................................................................',
        '##....................................###############...............................................',
        '##....................................###########...x...............................................',
        '##..@.................................###########.1.x........................u.................P....',
        '##############ll##############lzl###################################lll#############################',
        '##############ll##############lll###################################lll#############################',
        '####################################################################################################',
        '####################################################################################################'
        ],
        objets: [
          { type: 'panneau', icone: 'marcher', x: 8, y: 13 },
          { type: 'm4panneau', icone: 'lave', x: 12, y: 13 },
          { type: 'm4panneau', icone: 'ombre', x: 18, y: 13 },
          { type: 'panneau', icone: 'sauterHaut', x: 36, y: 13 },
          { type: 'decor', quoi: 'm4cheminee', x: 26, y: 13, haut: 3 },
          { type: 'decor', quoi: 'carcasse', x: 44, y: 10, angle: 0.5, nom: 'AUBE·31' },
          { type: 'decor', quoi: 'm4cheminee', x: 62, y: 13, haut: 5 },
          { type: 'decor', quoi: 'm4cheminee', x: 86, y: 13, haut: 4 },
          { type: 'm4chaleur', x: 4, y: 13 }
        ]
      },
      { // 2 · le pouvoir : la Brume froide au socle, deux bains de lave à figer, puis la cheminée (on grimpe, des bulles montent).
        nom: 'La Cheminée', decalage: 0, largeur: 60,
        lignes: [
        '............................................................',
        '............................................................',
        '............................................................',
        '............................................................',
        '............................######################..........',
        '............................######################..........',
        '............................##..............................',
        '............................##..............................',
        '............................##..............................',
        '............................##..............................',
        '............................##..............................',
        '............................##........................P.....',
        '............................##..................############',
        '............................##..................############',
        '............................##..........--------############',
        '............................##..................############',
        '............................##..................############',
        '............................##.------...........############',
        '##############################..................############',
        '##############################..................############',
        '.......................................------...############',
        '................................................############',
        '................................................############',
        '...............................-----............############',
        '................................................############',
        '....I...........................................############',
        '##########lllllll####llzll##########llllllllllll############',
        '##########lllllll####lllll##########llllllllllll############',
        '############################################################',
        '############################################################'
        ],
        objets: [
          { type: 'm4panneau', icone: 'brume', x: 7, y: 25 },
          { type: 'm4soufriere', x: 38, y: 26, haut: 10, periode: 3.6, phase: 1 },
          { type: 'decor', quoi: 'm4creuset', x: 2, y: 25 }
        ]
      },
      { // 3 · ce qui change : tapis roulants, coulées qui versent par intervalles, drones-fours. Secret : le réacteur sur la passerelle haute.
        nom: 'La Fonderie', decalage: 0, largeur: 100,
        lignes: [
        '####################################################################################################',
        '####################################################################################################',
        '....................................................................................................',
        '....................................................................................................',
        '....................................................................................................',
        '............K..........................................................2........K...................',
        '...........................................................J..........====..........................',
        '.........................................................=====......................................',
        '....................................................................................................',
        '....................................................====............................................',
        '....................................................................................................',
        '...........................................................................I................P.......',
        '################============##llll#######==========###########################llllll################',
        '##############################llll############################################llllll################',
        '####################################################################################################',
        '####################################################################################################',
        '####################################################################################################',
        '####################################################################################################'
        ],
        objets: [
          { type: 'm4tapis', x: 16, y: 12, l: 12, v: 90 },
          { type: 'm4tapis', x: 41, y: 12, l: 10, v: -100 },
          { type: 'm4coulee', x: 38, y: 2, periode: 3.4, phase: 0 },
          { type: 'm4coulee', x: 64, y: 2, periode: 3.0, phase: 1.2 },
          { type: 'decor', quoi: 'm4creuset', x: 6, y: 11 },
          { type: 'decor', quoi: 'm4creuset', x: 88, y: 11 }
        ]
      },
      { // 4 · intense : le plein soleil, d'ombre en ombre ; lave, salamandre, bulles, drone. Secret : rebondir sur une bulle jusqu'à la dalle.
        nom: 'Le Plein Soleil', decalage: 0, largeur: 110,
        lignes: [
        '..............................................................................................................',
        '..............................................................................................................',
        '..............................................................................................................',
        '..............................................................................................................',
        '......................................................................K.......................................',
        '..............................................................................................................',
        '............................................................3.................................................',
        '...#######.................########.....................########....................########..................',
        '..............................................................................................................',
        '..............................................................................................................',
        '..............................................................................................................',
        '.....................................................u......P.................................................',
        '##############llllll####################lzll##############################lllllll#############################',
        '##############llllll####################llll##############################lllllll#############################',
        '##############################################################################################################',
        '##############################################################################################################',
        '##############################################################################################################',
        '##############################################################################################################'
        ],
        objets: [
          { type: 'm4panneau', icone: 'ombre', x: 1, y: 11 },
          { type: 'decor', quoi: 'm4cheminee', x: 24, y: 11, haut: 6 },
          { type: 'decor', quoi: 'm4cheminee', x: 48, y: 11, haut: 4 },
          { type: 'decor', quoi: 'm4cheminee', x: 96, y: 11, haut: 7 }
        ]
      },
      { // 5 · le final : la Forge vivante dans sa salle, puis la balise
        nom: 'La Salle de la Forge', decalage: 0, largeur: 76,
        lignes: [
        '..................########################################..................',
        '..................########################################..................',
        '..................#......................................#..................',
        '..................#......................................#..................',
        '..................#......................................#..................',
        '..................#......................................#..................',
        '..................#................======................#..................',
        '...###########....#................======................#..................',
        '...................................======...................................',
        '.............................-----........-----.............................',
        '............................................................................',
        '........P...........................................................G.......',
        '############################################################################',
        '############################################################################',
        '############################################################################',
        '############################################################################',
        '############################################################################',
        '############################################################################'
        ],
        objets: [
          { type: 'grille', role: 'entree', x: 18, y: 8, h: 4 },
          { type: 'grille', role: 'sortie', x: 57, y: 8, h: 4 },
          { type: 'm4forge', x: 35, y: 6, arene: [18, 57] },
          { type: 'decor', quoi: 'm4creuset', x: 24, y: 11 },
          { type: 'decor', quoi: 'm4creuset', x: 51, y: 11 },
          { type: 'decor', quoi: 'm4cheminee', x: 64, y: 11, haut: 5 }
        ]
      }
    ])
  });
})(window.F);
