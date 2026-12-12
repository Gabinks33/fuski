/* Fuski · Les Confins · modules d'objets.
   Un module par type, tout au même endroit :
     PF.module('type', {
       cree(e, W, spec)   à la création (e.x, e.y = coin haut-gauche de la tuile, en pixels) : taille, état de départ
       maj(e, W, dt)      à chaque pas de physique (1/120 s)
       dessin(ctx, e, R)  dessin, en coordonnées du monde (R.t = temps d'affichage, R.W = le monde)
       reapparition(e, W) facultatif : quand le joueur revient à une borne
       touche(e, W, src)  facultatif : touché par un tir (sinon le tir le détruit)
       calque             facultatif : -1 = derrière les tuiles (décor, panneaux)
     })
   Pour un nouvel ennemi : copier « rampeur », changer sa logique et son dessin, lui donner une lettre
   dans PF.LEGENDE (monde.js) ou le placer dans les « objets » d'une section. */
(function (F) {
  const PF = F.PF, T = PF.T, M = PF.module, chev = PF.chev, ev = PF.ev;
  const TAU = Math.PI * 2;
  const C = PF.COUL = { ink: '#dbe7e1', vert: '#46e0a0', ambre: '#ffb547', cyan: '#5cc8f0', rouge: '#ff5d5d', violet: '#c3b8ff', orange: '#ff8a5b', sombre: '#0f1513', metal: '#2f433b', metalC: '#9fb3aa', bleu: '#4f8dff', rouille: '#a5603a' };
  /* Fiches affichées (nom, couleur, aide) : Turbo et blindage ici ; chaque pouvoir de pouvoirs.js s'y ajoute tout seul. */
  PF.POUV = {
    vitesse: { nom: 'Turbo', c: C.ambre, aide: 'Course rapide' },
    bouclier: { nom: 'Blindage', c: '#d98a4e', aide: 'Trois plaques de tôle encaissent un coup' }
  };

  /* ---------- Petits outils de dessin ---------- */
  const D = PF.D = {
    rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); },
    halo(ctx, x, y, r, col, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; },
    poly(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); },
    icone(ctx, quoi, x, y, s, col) { // pictogrammes des pouvoirs (centrés, taille s)
      ctx.save(); ctx.translate(x, y); ctx.scale(s / 20, s / 20); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (quoi === 'vitesse') { ctx.beginPath(); ctx.moveTo(-7, -6); ctx.lineTo(-1, 0); ctx.lineTo(-7, 6); ctx.moveTo(1, -6); ctx.lineTo(7, 0); ctx.lineTo(1, 6); ctx.stroke(); }
      else if (quoi === 'bouclier') { D.rr(ctx, -7, -8, 14, 16, 2.5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-7, -1); ctx.lineTo(7, 1); ctx.stroke(); for (const [x, y] of [[-4, -5], [4, -5], [-4, 5], [4, 5]]) { ctx.beginPath(); ctx.arc(x, y, 1.3, 0, TAU); ctx.fill(); } }
      else if (PF.POUVOIR[quoi] && PF.POUVOIR[quoi].icone) PF.POUVOIR[quoi].icone(ctx); // pictogramme fourni par le pouvoir
      ctx.restore();
    }
  };

  /* ========== Interactifs ========== */
  M('plateforme', { // plateforme mobile : { l: largeur en tuiles, dx, dy: trajet en tuiles, periode: s, phase: 0..1 }
    cree(e, W, o) { e.l = o.l || 3; e.w = e.l * T; e.h = 14; e.x0 = e.x; e.y0 = e.y; e.dxp = (o.dx || 0) * T; e.dyp = (o.dy || 0) * T; e.per = o.periode || 4; e.ph = (o.phase || 0) * TAU; e.ddx = 0; e.ddy = 0; },
    maj(e, W) { const k = (1 - Math.cos(TAU * (W.n * PF.DT) / e.per + e.ph)) / 2, nx = e.x0 + e.dxp * k, ny = e.y0 + e.dyp * k; e.ddx = nx - e.x; e.ddy = ny - e.y; e.x = nx; e.y = ny; },
    dessin(ctx, e, R) {
      ctx.save(); ctx.strokeStyle = 'rgba(159,179,170,.18)'; ctx.setLineDash([3, 7]); ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(e.x0 + e.w / 2, e.y0 + 7); ctx.lineTo(e.x0 + e.dxp + e.w / 2, e.y0 + e.dyp + 7); ctx.stroke(); ctx.restore();
      const g = 0.5 + 0.5 * Math.sin(R.t * 9 + e.x0);
      D.halo(ctx, e.x + e.w / 2, e.y + 18, e.w * 0.6, C.cyan, 0.15 + g * 0.1);
      ctx.fillStyle = '#1d2a27'; D.rr(ctx, e.x, e.y, e.w, e.h, 4); ctx.fill();
      ctx.fillStyle = '#3d554c'; ctx.fillRect(e.x + 2, e.y + 2, e.w - 4, 4);
      ctx.save(); D.rr(ctx, e.x, e.y + 7, e.w, 5, 2); ctx.clip(); ctx.fillStyle = C.ambre;
      for (let x = e.x - 10; x < e.x + e.w; x += 12) { ctx.beginPath(); ctx.moveTo(x, e.y + 12); ctx.lineTo(x + 6, e.y + 7); ctx.lineTo(x + 10, e.y + 7); ctx.lineTo(x + 4, e.y + 12); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = C.cyan; for (let i = 0; i < e.l; i++) { ctx.globalAlpha = 0.5 + g * 0.5; ctx.fillRect(e.x + i * T + T / 2 - 4, e.y + e.h, 8, 3); } ctx.globalAlpha = 1;
    }
  });

  M('zone', { // zone d'effet : { effet: 'gravite' (valeur = facteur) | 'souffle' (force, cycle: [allumé, éteint] en s) , l, h en tuiles }
    cree(e, W, o) { e.w = o.l * T; e.h = o.h * T; e.force = o.force || 3700; e.calque = -1; },
    actif(e, W) { if (!e.cycle) return true; const t = W.n * PF.DT + (e.phase || 0), per = e.cycle[0] + e.cycle[1]; return t % per < e.cycle[0]; },
    prochain(e, W) { if (!e.cycle) return 1; const t = W.n * PF.DT + (e.phase || 0), per = e.cycle[0] + e.cycle[1], m = t % per; return m < e.cycle[0] ? 1 : Math.max(0, 1 - (per - m) / 0.6); },
    dessin(ctx, e, R) {
      if (e.effet === 'gravite') {
        ctx.fillStyle = 'rgba(195,184,255,.045)'; ctx.fillRect(e.x, e.y, e.w, e.h);
        for (let i = 0; i < e.w * e.h / 9000; i++) {
          const hx = (i * 97.3) % 1, hy = (i * 61.7) % 1, y = e.y + ((hy * e.h - R.t * (10 + (i % 5) * 4)) % e.h + e.h) % e.h, x = e.x + hx * e.w + Math.sin(R.t + i) * 6;
          ctx.globalAlpha = 0.25 + 0.25 * Math.sin(R.t * 2 + i); ctx.fillStyle = i % 3 ? C.violet : C.cyan; ctx.fillRect(x, y, 2 + (i % 3), 2 + (i % 3));
        }
        ctx.globalAlpha = 1;
      } else if (e.effet === 'souffle') {
        const on = this.actif(e, R.W), k = this.prochain(e, R.W);
        ctx.fillStyle = '#26332f'; ctx.fillRect(e.x - 6, e.y + e.h - 10, e.w + 12, 10);
        ctx.fillStyle = on ? C.cyan : k > 0 ? C.ambre : '#4d6158'; ctx.fillRect(e.x, e.y + e.h - 12, e.w, 3);
        if (on || k > 0) for (let i = 0; i < 14; i++) {
          const hx = (i * 0.37) % 1, sp = on ? 260 : 40, y = e.y + e.h - ((R.t * sp + i * 53) % e.h);
          ctx.globalAlpha = (on ? 0.35 : 0.15) * (y - e.y) / e.h + 0.05; ctx.fillStyle = '#cfefff'; ctx.fillRect(e.x + 4 + hx * (e.w - 8), y, 2, on ? 18 : 6);
        }
        ctx.globalAlpha = 1;
      }
    }
  });

  M('declencheur', { // { action: 'tempete' | 'calme', l, h } : déclenché une fois quand le joueur le traverse
    cree(e, W, o) { e.w = (o.l || 1) * T; e.h = (o.h || 4) * T; e.y -= e.h - T; },
    maj(e, W) {
      if (e.fait || !chev(W.p, e)) return;
      e.fait = true;
      if (e.action === 'tempete') { W.amb.cible = 1; ev(W, 'tempete'); }
      if (e.action === 'calme') W.amb.cible = 0;
    }
  });

  M('borne', { // borne : point de retour quand Muski est touché
    cree(e) { e.w = 22; e.h = 46; e.x += (T - e.w) / 2; e.y += T - e.h; },
    maj(e, W) { if (!e.actif && W.p.mort <= 0 && chev(W.p, e)) PF.borne(W, e); },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, on = e.actif, c = on ? C.vert : C.ambre;
      if (on) D.halo(ctx, x + 11, y + 10, 46, c, 0.25 + 0.1 * Math.sin(R.t * 4));
      ctx.fillStyle = '#1b2622'; ctx.fillRect(x + 7, y + 14, 8, 32); ctx.fillStyle = '#2f433b'; D.rr(ctx, x, y + 4, 22, 18, 4); ctx.fill();
      ctx.fillStyle = C.sombre; ctx.fillRect(x + 3, y + 8, 16, 9);
      ctx.fillStyle = c; ctx.globalAlpha = on ? 1 : 0.45 + 0.3 * Math.sin(R.t * 3); ctx.fillRect(x + 5, y + 10, on ? 12 : 4, 5); ctx.globalAlpha = 1;
      ctx.strokeStyle = C.metalC; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 11, y + 4); ctx.lineTo(x + 11, y - 4); ctx.stroke();
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + 11, y - 5, 3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#3d554c'; ctx.fillRect(x + 2, y + 42, 18, 4);
    }
  });

  M('eclat', { // Éclat du Signal : les 3 objets cachés du niveau
    cree(e, W, o) { e.w = 20; e.h = 22; e.x += 6; e.y += 5; e.n = o.n; e.deja = !!(W.dejaEclats && W.dejaEclats[o.n - 1]); if (o.cache) e.calque = -1; }, // caché dans une paroi (monde.js, cacherEclats) : dessiné sous les tuiles
    maj(e, W) {
      const p = W.p;
      if (p.mort <= 0 && chev(p, e)) { e.mort = true; W.st.eclats[e.n - 1] = 1; ev(W, 'eclat', { x: e.x + 10, y: e.y + 11, n: e.n }); }
    },
    dessin(ctx, e, R) {
      const cx = e.x + 10, cy = e.y + 11 + Math.sin(R.t * 2.2) * 3, a = e.deja ? 0.4 : 1, p = R.W && R.W.p;
      const loin = e.cache && p && Math.hypot(p.x + p.w / 2 - cx, p.y + p.h / 2 - cy) > T * 2.6; // caché : pas de halo qui déborde du mur tant que Muski est loin
      if (!loin) D.halo(ctx, cx, cy, 34, C.violet, (0.3 + 0.15 * Math.sin(R.t * 5)) * a);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.sin(R.t * 1.3) * 0.25); ctx.globalAlpha = a;
      for (let i = 0; i < 4; i++) { ctx.save(); ctx.rotate(R.t * 0.8 + i * TAU / 4); ctx.fillStyle = 'rgba(195,184,255,.35)'; ctx.fillRect(-1, 13, 2, 7); ctx.restore(); }
      ctx.fillStyle = '#8f7dff'; D.poly(ctx, [[0, -12], [8, -2], [3, 12], [-3, 12], [-8, -2]]); ctx.fill();
      ctx.fillStyle = '#d9d2ff'; D.poly(ctx, [[0, -12], [3, -2], [0, 10], [-4, -2]]); ctx.fill();
      ctx.fillStyle = C.cyan; ctx.fillRect(-1, -4, 2, 6);
      ctx.restore(); ctx.globalAlpha = 1;
    }
  });

  M('bonus', { // capsule : { quoi: un pouvoir de pouvoirs.js (le pouvoir unique, borne permanente) | 'vitesse' (Turbo) | 'bouclier' (blindage) }
    cree(e) { e.w = 24; e.h = 24; e.x += 4; e.y += 4; e.attente = 0; },
    maj(e, W) {
      if (e.attente > 0) { e.attente -= PF.DT; return; }
      const p = W.p;
      if (p.mort > 0 || !chev(p, e)) return;
      if (PF.ACTIFS.includes(e.quoi)) { if (p.pouvoir === e.quoi) return; const A = PF.POUVOIR[p.pouvoir], N = PF.POUVOIR[e.quoi]; if (A && A.quitte) A.quitte(W, p); p.pouvoir = e.quoi; p.dashT = 0; if (N.prise) N.prise(W, p); } // reste sur place : on peut revenir changer
      else if (e.quoi === 'bouclier') { if (p.bouclier) return; p.bouclier = true; e.attente = 12; } // un seul blindage à la fois
      else { p.pw[e.quoi] = PF.POUVOIRS[e.quoi]; e.attente = 12; }
      ev(W, 'bonus', { x: e.x + 12, y: e.y + 12, quoi: e.quoi });
    },
    dessin(ctx, e, R) {
      if (e.attente > 0) { ctx.strokeStyle = 'rgba(159,179,170,.25)'; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(e.x + 12, e.y + 12, 11, 0, TAU); ctx.stroke(); ctx.setLineDash([]); return; }
      const actif = PF.ACTIFS.includes(e.quoi), tenu = actif && R.W.p.pouvoir === e.quoi;
      if (actif) { ctx.fillStyle = '#26332f'; D.rr(ctx, e.x - 2, e.y + 26, 28, 6, 2); ctx.fill(); ctx.fillStyle = PF.POUV[e.quoi].c; ctx.globalAlpha = tenu ? 0.25 : 0.7; ctx.fillRect(e.x + 4, e.y + 27, 16, 2); ctx.globalAlpha = 1; } // socle : borne de pouvoir permanente
      const P = PF.POUV[e.quoi], cx = e.x + 12, cy = e.y + 12 + Math.sin(R.t * 3 + e.x) * 3;
      if (!tenu) D.halo(ctx, cx, cy, 36, P.c, 0.35 + 0.12 * Math.sin(R.t * 6));
      else ctx.globalAlpha = 0.35; // déjà en main : la capsule pâlit
      ctx.fillStyle = 'rgba(15,21,19,.85)'; ctx.beginPath(); ctx.arc(cx, cy, 12, 0, TAU); ctx.fill();
      ctx.strokeStyle = P.c; ctx.lineWidth = 2; ctx.stroke();
      D.icone(ctx, e.quoi, cx, cy, 15, P.c);
      ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, 9, -2.4, -1.6); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  });

  M('interrupteur', { // bouton au sol : bascule les blocs rouges et bleus
    cree(e) { e.w = 26; e.h = 14; e.x += 3; e.y += T - e.h; e.dedans = false; },
    maj(e, W) {
      const p = W.p, d = p.mort <= 0 && chev(p, { x: e.x, y: e.y - 6, w: e.w, h: e.h + 6 });
      if (d && !e.dedans) { PF.basculer(W); ev(W, 'interrupteur', { x: e.x + 13, y: e.y }); }
      e.dedans = d;
    },
    dessin(ctx, e, R) {
      const c = R.W.couleur === 0 ? C.rouge : C.bleu, appuye = e.dedans ? 3 : 0;
      D.halo(ctx, e.x + 13, e.y + 4, 30, c, 0.3);
      ctx.fillStyle = '#26332f'; D.rr(ctx, e.x - 2, e.y + 7, e.w + 4, 7, 2); ctx.fill();
      ctx.fillStyle = c; D.rr(ctx, e.x + 3, e.y + appuye, e.w - 6, 8 - appuye, 3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(e.x + 6, e.y + 2 + appuye, 6, 2);
    }
  });

  M('levier', { // ouvre les portes (tuiles « D ») de sa section, une fois pour toutes
    cree(e) { e.w = 22; e.h = 30; e.x += 5; e.y += T - e.h; },
    maj(e, W) {
      if (e.actif || W.p.mort > 0 || !chev(W.p, e)) return;
      e.actif = true; W.portes[e.sec] = W.n;
      ev(W, 'porte', { x: e.x + 11, y: e.y });
    },
    dessin(ctx, e, R) {
      const on = e.actif;
      D.halo(ctx, e.x + 11, e.y + 8, 30, on ? C.vert : C.ambre, 0.25 + (on ? 0 : 0.15 * Math.sin(R.t * 5)));
      ctx.fillStyle = '#2f433b'; D.rr(ctx, e.x, e.y + 20, 22, 10, 3); ctx.fill();
      ctx.save(); ctx.translate(e.x + 11, e.y + 22); ctx.rotate(on ? 0.8 : -0.8);
      ctx.strokeStyle = C.metalC; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -18); ctx.stroke();
      ctx.fillStyle = on ? C.vert : C.rouge; ctx.beginPath(); ctx.arc(0, -19, 4.5, 0, TAU); ctx.fill(); ctx.restore();
    }
  });

  M('laser', { // barrière laser qui s'allume et s'éteint : { periode, phase (s) } ; le rayon descend jusqu'au premier sol
    cree(e, W, o) { e.w = 8; e.x += 12; e.h = T; e.per = o.periode || 2.4; e.ph = o.phase != null ? o.phase : 0; e.bas = e.y + T; },
    maj(e, W) {
      const m = (W.n * PF.DT + e.ph) % e.per, on = m < e.per * 0.5;
      e.warn = !on && m > e.per - 0.4;
      if (on && !e.on) { const p = W.p; if (Math.abs(p.x - e.x) < T * 14 && Math.abs(p.y - e.y) < T * 9) ev(W, 'laser'); }
      e.on = on;
      let cy = Math.floor(e.y / T) + 1; const cx = Math.floor((e.x + 4) / T);
      while (cy < W.s.rows && !PF.solide(W, cx, cy)) cy++;
      e.bas = cy * T;
      const p = W.p;
      if (on && p.mort <= 0 && chev(p, { x: e.x + 1, y: e.y + 12, w: 6, h: e.bas - e.y - 12 })) PF.blesser(W, e.x + 4);
    },
    dessin(ctx, e, R) {
      ctx.fillStyle = '#26332f'; D.rr(ctx, e.x - 9, e.y, 26, 14, 3); ctx.fill(); ctx.fillStyle = e.on ? C.rouge : e.warn ? C.ambre : '#4d6158'; ctx.fillRect(e.x - 1, e.y + 10, 10, 4);
      if (e.on) {
        D.halo(ctx, e.x + 4, e.y + 14, 22, C.rouge, 0.5);
        ctx.fillStyle = 'rgba(255,93,93,.28)'; ctx.fillRect(e.x - 3, e.y + 14, 14, e.bas - e.y - 14);
        ctx.fillStyle = '#ffd2d2'; ctx.fillRect(e.x + 2 + Math.sin(R.t * 60) * 0.6, e.y + 14, 4, e.bas - e.y - 14);
        D.halo(ctx, e.x + 4, e.bas, 18, C.rouge, 0.6);
      } else if (e.warn) { ctx.fillStyle = 'rgba(255,181,71,.35)'; ctx.fillRect(e.x + 3, e.y + 14, 2, e.bas - e.y - 14); }
    }
  });

  M('grille', { // grille de l'arène : { role: 'entree' (se ferme au début du combat) | 'sortie' (s'ouvre à la victoire), h: hauteur en tuiles }
    cree(e, W, o) { e.hT = o.h || 4; e.w = T; e.h = e.hT * T; e.tuiles = []; for (let i = 0; i < e.hT; i++) e.tuiles.push((o.y + i) * W.s.cols + o.x); e.ferme = false; if (o.role === 'sortie') this.fermer(e, W); },
    fermer(e, W) { e.ferme = true; e.tuiles.forEach(i => { W.mod[i] = 2; }); },
    ouvrir(e, W) { e.ferme = false; e.tuiles.forEach(i => { delete W.mod[i]; }); },
    dessin(ctx, e, R) {
      const h = e.ferme ? e.h : 10;
      ctx.fillStyle = '#1b2622'; ctx.fillRect(e.x, e.y - 8, e.w, 10);
      ctx.fillStyle = e.ferme ? C.rouge : C.vert; ctx.fillRect(e.x + 4, e.y - 6, e.w - 8, 3);
      ctx.fillStyle = '#4d6158'; for (let x = e.x + 4; x < e.x + e.w; x += 8) ctx.fillRect(x, e.y, 4, h);
      if (e.ferme) { ctx.fillStyle = '#26332f'; for (let y = e.y + 20; y < e.y + e.h; y += 28) ctx.fillRect(e.x, y, e.w, 4); }
    }
  });

  M('portail', { // balise d'arrivée : posée automatiquement sous le départ de chaque niveau (sauf « sansPortail: true »)
    calque: -1,
    cree(e) { e.w = 44; e.h = 10; e.x += (T - e.w) / 2; e.y += T - e.h; e.flash = 0; e.couleur = null; },
    maj(e) { if (e.flash > 0) e.flash = Math.max(0, e.flash - PF.DT / 1.4); },
    dessin(ctx, e, R) {
      const x = e.x + e.w / 2, y = e.y + e.h, col = e.couleur || (PF.mondeDe(R.W.s.def) || {}).c || C.cyan, f = e.flash;
      if (f > 0) { // colonne de lumière à l'arrivée
        D.halo(ctx, x, y - 30, 90, col, 0.5 * f);
        ctx.globalAlpha = 0.35 * f; ctx.fillStyle = col; ctx.fillRect(x - 14 * f - 4, y - 600, 28 * f + 8, 600);
        ctx.globalAlpha = 0.7 * f; ctx.fillStyle = '#eaffff'; ctx.fillRect(x - 3, y - 600, 6, 600); ctx.globalAlpha = 1;
      }
      D.halo(ctx, x, y - 4, 34, col, 0.18 + 0.08 * Math.sin(R.t * 2));
      ctx.fillStyle = '#1b2421'; D.rr(ctx, x - 22, y - 6, 44, 6, 2); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.ellipse(x, y - 6, 18, 3.5, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = col; for (const dx of [-16, 16]) ctx.fillRect(x + dx - 1.5, y - 9, 3, 3);
    }
  });

  M('balise', { // l'arrivée : la balise de l'Aube
    cree(e) { e.w = 36; e.h = 92; e.x += (T - e.w) / 2; e.y += T - e.h; },
    maj(e, W) {
      if (W.fini || W.p.mort > 0 || !chev(W.p, e)) return;
      if (W.ents.some(o => o.type === 'gardien' && !o.mort)) return;
      W.fini = true; ev(W, 'fin', { x: e.x + 18, y: e.y });
    },
    dessin(ctx, e, R) {
      const x = e.x + 18, y = e.y, on = R.W.fini, pul = 0.5 + 0.5 * Math.sin(R.t * (on ? 9 : 2.5));
      D.halo(ctx, x, y + 6, on ? 140 : 70, C.cyan, 0.3 + 0.25 * pul);
      if (on) { ctx.fillStyle = 'rgba(92,200,240,.18)'; ctx.fillRect(x - 10, y - 2000, 20, 2006); ctx.fillStyle = 'rgba(220,245,255,.5)'; ctx.fillRect(x - 3, y - 2000, 6, 2006); }
      for (let i = 0; i < 3; i++) { const k = (R.t * 0.6 + i / 3) % 1; ctx.strokeStyle = `rgba(92,200,240,${(1 - k) * 0.5})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y + 6 - k * 40, 10 + k * 26, 4 + k * 8, 0, 0, TAU); ctx.stroke(); }
      ctx.fillStyle = '#2a2f3d'; D.poly(ctx, [[x - 16, y + 92], [x - 6, y + 16], [x + 6, y + 16], [x + 16, y + 92]]); ctx.fill();
      ctx.strokeStyle = '#9fb3aa'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let k = 0; k < 4; k++) { const yy = y + 26 + k * 17; ctx.moveTo(x - 7 - k * 2, yy); ctx.lineTo(x + 7 + k * 2, yy + 12); ctx.moveTo(x + 7 + k * 2, yy); ctx.lineTo(x - 7 - k * 2, yy + 12); } ctx.stroke();
      ctx.fillStyle = '#3a3d52'; D.rr(ctx, x - 10, y + 4, 20, 14, 4); ctx.fill();
      ctx.fillStyle = C.cyan; ctx.globalAlpha = 0.6 + 0.4 * pul; ctx.beginPath(); ctx.arc(x, y + 6, 7, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = '#f2b134'; ctx.font = '700 7px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('AUBE', x, y + 86);
    }
  });

  M('panneau', { // panneau d'aide sans texte : { icone: 'marcher' | 'sauter' | 'sauterHaut' | 'ecraser' | 'reacteur' | 'tirer' | 'bas' | 'danger' | 'fleche' }
    cree(e) { e.w = 34; e.h = 50; e.x += (T - e.w) / 2; e.y += T - e.h; e.calque = -1; },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y;
      ctx.fillStyle = '#3a3024'; ctx.fillRect(x + 15, y + 26, 4, 24);
      ctx.fillStyle = '#1b2622'; D.rr(ctx, x, y, 34, 28, 4); ctx.fill(); ctx.strokeStyle = '#4d6158'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.save(); ctx.translate(x + 17, y + 14); ctx.fillStyle = C.ambre; ctx.strokeStyle = C.ambre; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const key = (kx, ky, w, txt) => { ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; D.rr(ctx, kx - w / 2, ky - 5, w, 10, 2); ctx.stroke(); ctx.fillStyle = C.ink; ctx.font = '700 6px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText(txt, kx, ky + 2.3); };
      const b = Math.sin(R.t * 4);
      switch (e.icone) {
        case 'marcher': key(-8, 0, 10, '◀'); key(8, 0, 10, '▶'); break;
        case 'sauter': key(0, 6, 12, '▲'); ctx.strokeStyle = C.ambre; ctx.beginPath(); ctx.moveTo(-6, -2); ctx.quadraticCurveTo(0, -12 - b * 2, 6, -2); ctx.stroke(); break;
        case 'sauterHaut': key(0, 6, 12, '▲'); ctx.fillStyle = C.ambre; ctx.fillRect(-1, -11, 2, 11); ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(0, -12); ctx.lineTo(4, -8); ctx.fill(); ctx.fillStyle = C.ink; ctx.font = '700 6px "JetBrains Mono", monospace'; ctx.fillText('long', 10, -4); break;
        case 'ecraser': ctx.fillStyle = C.rouille; ctx.beginPath(); ctx.ellipse(0, 7, 8, 4, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = C.ambre; ctx.beginPath(); ctx.moveTo(-3, -10 + b * 2); ctx.lineTo(3, -10 + b * 2); ctx.lineTo(0, -3 + b * 2); ctx.fill(); break;
        case 'reacteur': key(0, 7, 28, 'ESPACE'); ctx.fillStyle = C.orange; D.poly(ctx, [[0, -7], [8, -7], [8, -11], [12, -6], [8, -1], [8, -5], [0, -5]]); ctx.fill(); D.icone(ctx, 'reacteur', -7, -6, 9, C.orange); break;
        case 'tirer': key(0, 7, 28, 'ESPACE'); D.icone(ctx, 'attaque', -6, -6, 10, C.cyan); ctx.fillStyle = C.cyan; for (let i = 0; i < 3; i++) ctx.fillRect(2 + i * 4, -7, 2, 2); break;
        case 'bas': key(-7, 2, 10, '▼'); ctx.fillStyle = C.ink; ctx.font = '700 6px "JetBrains Mono", monospace'; ctx.fillText('+', 1, 4); key(9, 2, 10, '▲'); break;
        case 'danger': ctx.fillStyle = C.ambre; D.poly(ctx, [[0, -10], [10, 8], [-10, 8]]); ctx.fill(); ctx.fillStyle = C.sombre; ctx.fillRect(-1, -4, 2, 7); ctx.fillRect(-1, 5, 2, 2); break;
        default: ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(3, -5); ctx.lineTo(8, 0); ctx.lineTo(3, 5); ctx.stroke();
      }
      ctx.restore();
    }
  });

  M('decor', { // habillage sans collision : { quoi: 'carcasse' | 'cristaux' | 'pylone' | 'epave' | 'bord' | 'tour' | 'bouche' }
    cree(e, W, o) { e.calque = o.devant ? 1 : -1; e.w = 0; e.h = 0; e.x += T / 2; e.y += T; },
    dessin(ctx, e, R) { (DECOR[e.quoi] || (() => { }))(ctx, e.x, e.y, R, e); }
  });
  const DECOR = PF.DECOR = {
    carcasse(ctx, x, y, R, e) { // fusée de l'Aube à moitié enterrée
      ctx.save(); ctx.translate(x, y + 6); ctx.rotate(e.angle != null ? e.angle : -0.45);
      ctx.fillStyle = '#1d2624'; ctx.strokeStyle = '#3a4a45'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-16, -120); ctx.quadraticCurveTo(-16, -150, 0, -170); ctx.quadraticCurveTo(16, -150, 16, -120); ctx.lineTo(16, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-16, -60); ctx.lineTo(16, -60); ctx.moveTo(-16, -95); ctx.lineTo(16, -95); ctx.stroke();
      ctx.fillStyle = '#0b0f0e'; D.poly(ctx, [[-10, -40], [2, -56], [8, -46], [14, -52], [14, -24], [-10, -24]]); ctx.fill();
      ctx.fillStyle = '#3a4a45'; ctx.font = '8px "JetBrains Mono", monospace'; ctx.save(); ctx.translate(4, -112); ctx.rotate(Math.PI / 2); ctx.fillText(e.nom || 'AUBE·11', 0, 0); ctx.restore();
      ctx.restore();
    },
    cristaux(ctx, x, y, R, e) {
      const s = e.taille || 1, g = 0.5 + 0.5 * Math.sin(R.t * 1.7 + x * 0.01);
      D.halo(ctx, x, y - 14 * s, 50 * s, C.violet, 0.18 + 0.1 * g);
      [[-10, 0.7, -0.35], [0, 1, 0.05], [9, 0.6, 0.4], [16, 0.4, 0.6]].forEach(([dx, h, a], i) => {
        ctx.save(); ctx.translate(x + dx * s, y); ctx.rotate(a); ctx.fillStyle = i % 2 ? '#6a5bc9' : '#8f7dff';
        D.poly(ctx, [[-5 * s, 0], [-4 * s, -30 * h * s], [0, -38 * h * s], [4 * s, -30 * h * s], [5 * s, 0]]); ctx.fill();
        ctx.fillStyle = 'rgba(217,210,255,.6)'; D.poly(ctx, [[-1 * s, 0], [-1 * s, -30 * h * s], [0, -36 * h * s], [1.5 * s, -28 * h * s]]); ctx.fill(); ctx.restore();
      });
    },
    pylone(ctx, x, y, R) {
      ctx.strokeStyle = '#3f5550'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x, y - 150); ctx.lineTo(x + 14, y);
      for (let k = 1; k < 6; k++) { const yy = y - k * 25, w = 14 - k * 2.4; ctx.moveTo(x - w, yy); ctx.lineTo(x + w, yy); } ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y - 150); ctx.lineTo(x + 18, y - 128); ctx.stroke();
      const on = Math.sin(R.t * 3 + x) > 0.2; ctx.fillStyle = on ? C.rouge : '#5a2a2a'; ctx.beginPath(); ctx.arc(x, y - 153, 3, 0, TAU); ctx.fill();
      if (on) D.halo(ctx, x, y - 153, 18, C.rouge, 0.5);
    },
    epave(ctx, x, y) {
      ctx.fillStyle = '#26332f'; D.poly(ctx, [[x - 30, y], [x - 24, y - 16], [x - 4, y - 22], [x + 14, y - 12], [x + 30, y]]); ctx.fill();
      ctx.strokeStyle = '#4d6158'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 20, y - 12); ctx.lineTo(x + 6, y - 18); ctx.moveTo(x - 8, y - 20); ctx.lineTo(x - 2, y); ctx.stroke();
      ctx.fillStyle = C.ambre; ctx.globalAlpha = 0.6; ctx.fillRect(x - 14, y - 14, 10, 3); ctx.globalAlpha = 1;
    },
    bord(ctx, x, y, R) { // panneau « fin de la zone connue »
      ctx.fillStyle = '#3a3024'; ctx.fillRect(x - 2, y - 44, 4, 44);
      ctx.save(); ctx.translate(x, y - 50); ctx.rotate(-0.06);
      ctx.fillStyle = '#1b2622'; D.rr(ctx, -46, -16, 92, 30, 3); ctx.fill(); ctx.strokeStyle = C.ambre; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = C.ambre; ctx.font = '700 8px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('FIN DE LA ZONE', 0, -3); ctx.fillText('CONNUE  ▶', 0, 8);
      ctx.restore();
    },
    tour(ctx, x, y, R, e) { // tour de l'Aube éventrée (grand décor)
      const h = (e.haut || 8) * T;
      ctx.fillStyle = '#151b22'; D.poly(ctx, [[x - 40, y], [x - 30, y - h], [x - 6, y - h - 30], [x + 10, y - h + 20], [x + 30, y - h + 6], [x + 40, y]]); ctx.fill();
      ctx.strokeStyle = '#2a3540'; ctx.lineWidth = 2; ctx.beginPath(); for (let yy = y - 30; yy > y - h; yy -= 34) { ctx.moveTo(x - 36, yy); ctx.lineTo(x + 36, yy); } ctx.stroke();
      for (let k = 0; k < 5; k++) { const on = Math.sin(R.t * 0.7 + k * 1.9 + x) > 0.3; ctx.fillStyle = on ? 'rgba(255,181,71,.7)' : 'rgba(255,181,71,.12)'; ctx.fillRect(x - 20 + (k % 3) * 16, y - 50 - k * 40, 6, 9); }
    },
    bouche(ctx, x, y) { // bouche d'aération (sous un courant ascendant)
      ctx.fillStyle = '#26332f'; D.rr(ctx, x - 50, y - 10, 100, 10, 2); ctx.fill(); ctx.fillStyle = '#0b0f0e'; for (let k = -40; k < 40; k += 12) ctx.fillRect(x + k, y - 8, 7, 6);
    }
  };

  /* ========== Ennemis ========== */
  M('rampeur', { // vieux robot de maintenance de l'Aube : patrouille, fait demi-tour au bord ; on l'écrase
    cree(e, W, o) { e.w = 26; e.h = 18; e.x += 3; e.y += T - e.h; e.vx = -(o.v || 46) * (o.dir === 1 ? -1 : 1); e.vy = 0; e.ennemi = true; },
    maj(e, W, dt) {
      e.vy = Math.min(e.vy + 2500 * dt, 800);
      if (PF.bougerY(W, e, e.vy * dt) === 1) e.vy = 0;
      if (PF.bougerX(W, e, e.vx * dt)) e.vx = -e.vx;
      else if (e.vy === 0) { const fx = e.vx > 0 ? e.x + e.w + 2 : e.x - 2; if (!PF.solideSous(W, fx, e.y + e.h + 4)) e.vx = -e.vx; }
      if (e.y > W.s.H + 64) e.mort = true;
      const r = PF.contactEnnemi(W, e);
      if (r === 2) PF.tuer(W, e, { ecrase: true });
    },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, f = e.vx > 0 ? 1 : -1, st = Math.sin(R.t * 14 + x * 0.1);
      ctx.fillStyle = '#1b1714'; for (let i = 0; i < 4; i++) { const lx = x + 3 + i * 6.5, up = (i % 2 ? st : -st) * 2; ctx.fillRect(lx, y + 13 + up, 3, 5 - up); }
      ctx.fillStyle = C.rouille; ctx.beginPath(); ctx.moveTo(x, y + 15); ctx.quadraticCurveTo(x + 1, y, x + 13, y); ctx.quadraticCurveTo(x + 25, y, x + 26, y + 15); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7a4128'; ctx.fillRect(x + 2, y + 10, 22, 3); ctx.fillStyle = '#c87a4a'; ctx.fillRect(x + 7, y + 3, 6, 2);
      const ex = x + 13 + f * 7; ctx.fillStyle = C.sombre; ctx.beginPath(); ctx.arc(ex, y + 8, 4, 0, TAU); ctx.fill();
      ctx.fillStyle = C.rouge; ctx.beginPath(); ctx.arc(ex + f * 1.2, y + 8, 2, 0, TAU); ctx.fill(); D.halo(ctx, ex, y + 8, 10, C.rouge, 0.4);
    }
  });

  M('guepe', { // drone volant : ronde en 8, pique sur le joueur quand il passe dessous
    cree(e, W, o) { e.w = 26; e.h = 16; e.x += 3; e.y += 8; e.x0 = e.x; e.y0 = e.y; e.A = (o.ampl || 3) * T; e.ph = (e.x * 0.013) % TAU; e.etat = 'ronde'; e.cd = 0.8; e.vy = 0; e.ennemi = true; },
    maj(e, W, dt) {
      const p = W.p, pcx = p.x + p.w / 2, ecx = e.x + e.w / 2;
      e.cd -= dt;
      if (e.etat === 'ronde') {
        e.ph += dt; e.x = e.x0 + Math.sin(e.ph * 0.9) * e.A; e.y = e.y0 + Math.sin(e.ph * 2.6) * 5;
        if (e.cd <= 0 && p.mort <= 0 && Math.abs(pcx - ecx) < T * 1.3 && p.y > e.y + 10 && p.y - e.y < T * 7) { e.etat = 'pique'; e.vy = 60; e.cible = p.y + p.h - e.h; ev(W, 'bzz', { x: ecx, y: e.y }); }
      } else if (e.etat === 'pique') {
        e.vy = Math.min(e.vy + 1700 * dt, 520); e.y += e.vy * dt;
        if (e.y >= e.cible || PF.solide(W, Math.floor(ecx / T), Math.floor((e.y + e.h) / T))) { e.etat = 'remonte'; }
      } else {
        e.y -= 170 * dt;
        const tx = e.x0 + Math.sin(e.ph * 0.9) * e.A; e.x += Math.sign(tx - e.x) * Math.min(Math.abs(tx - e.x), 90 * dt);
        if (e.y <= e.y0) { e.y = e.y0; e.etat = 'ronde'; e.cd = 1.8; e.ph = Math.asin(Math.max(-1, Math.min(1, (e.x - e.x0) / e.A))) / 0.9; }
      }
      const r = PF.contactEnnemi(W, e);
      if (r === 2) PF.tuer(W, e, { ecrase: true });
    },
    reapparition(e) { if (!e.mort) { e.etat = 'ronde'; e.x = e.x0; e.y = e.y0; e.cd = 1; } },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, pique = e.etat === 'pique';
      ctx.fillStyle = 'rgba(219,231,225,.25)'; [x + 2, x + 24].forEach(rx => { ctx.beginPath(); ctx.ellipse(rx, y + 1, 9, 2.2 + Math.sin(R.t * 50) * 0.8, 0, 0, TAU); ctx.fill(); });
      ctx.strokeStyle = '#4d6158'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 2, y + 1); ctx.lineTo(x + 8, y + 6); ctx.moveTo(x + 24, y + 1); ctx.lineTo(x + 18, y + 6); ctx.stroke();
      ctx.fillStyle = '#2a2f3d'; D.rr(ctx, x + 5, y + 4, 16, 11, 5); ctx.fill();
      ctx.fillStyle = C.ambre; ctx.fillRect(x + 8, y + 5, 2, 9); ctx.fillRect(x + 13, y + 5, 2, 9);
      ctx.fillStyle = pique ? C.rouge : C.ambre; ctx.beginPath(); ctx.arc(x + 13, y + 15, 2.5, 0, TAU); ctx.fill(); D.halo(ctx, x + 13, y + 15, 12, pique ? C.rouge : C.ambre, 0.5);
      ctx.fillStyle = '#1b1714'; ctx.beginPath(); ctx.moveTo(x + 11, y + 15); ctx.lineTo(x + 13, y + 21); ctx.lineTo(x + 15, y + 15); ctx.fill();
    }
  });

  M('tourelle', { // tourelle de défense de l'Aube : tire des billes de plasma vers le joueur
    cree(e, W, o) { e.w = 28; e.h = 22; e.x += 2; e.y += T - e.h; e.cd = 1 + ((e.x / T) % 3) * 0.45; e.per = o.periode || 2.3; e.ang = Math.PI; e.ennemi = true; },
    maj(e, W, dt) {
      const p = W.p, dx = p.x + p.w / 2 - (e.x + 14), dy = p.y + p.h / 2 - (e.y + 6);
      const vu = p.mort <= 0 && Math.abs(dx) < T * 12 && Math.abs(dy) < T * 7;
      if (vu) { const a = Math.atan2(dy, dx), d = ((a - e.ang + Math.PI * 3) % TAU) - Math.PI; e.ang += Math.max(-3 * dt, Math.min(3 * dt, d)); }
      e.cd -= dt;
      if (vu && e.cd <= 0) {
        e.cd = e.per;
        const d = Math.hypot(dx, dy) || 1, v = 215;
        PF.ajoute(W, 'plasma', { x: e.x + 14 + Math.cos(e.ang) * 14 - 5, y: e.y + 6 + Math.sin(e.ang) * 14 - 5, vx: dx / d * v, vy: dy / d * v, w: 10, h: 10, vie: 5, ephemere: true });
        ev(W, 'pew', { x: e.x + 14, y: e.y + 6 });
      }
      const r = PF.contactEnnemi(W, e);
      if (r === 2) PF.tuer(W, e, { ecrase: true });
    },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, charge = e.cd < 0.45;
      ctx.fillStyle = '#26332f'; D.rr(ctx, x, y + 12, 28, 10, 3); ctx.fill();
      ctx.save(); ctx.translate(x + 14, y + 8); ctx.rotate(e.ang); ctx.fillStyle = '#4d6158'; ctx.fillRect(0, -3, 17, 6); ctx.fillStyle = charge ? C.orange : '#1b2622'; ctx.fillRect(14, -2, 4, 4); ctx.restore();
      ctx.fillStyle = '#3a3d52'; ctx.beginPath(); ctx.arc(x + 14, y + 12, 10, Math.PI, 0); ctx.fill();
      ctx.fillStyle = charge ? C.orange : C.rouge; ctx.beginPath(); ctx.arc(x + 14, y + 8, 2.6, 0, TAU); ctx.fill();
      if (charge) D.halo(ctx, x + 14 + Math.cos(e.ang) * 18, y + 8 + Math.sin(e.ang) * 18, 16, C.orange, 0.6);
    }
  });

  M('plasma', { // bille de plasma (tir ennemi)
    maj(e, W, dt) {
      e.x += e.vx * dt; e.y += e.vy * dt; e.vie -= dt;
      if (e.vie <= 0 || PF.solide(W, Math.floor((e.x + 5) / T), Math.floor((e.y + 5) / T))) { e.mort = true; ev(W, 'pschit', { x: e.x + 5, y: e.y + 5 }); return; }
      if (W.p.mort <= 0 && chev(W.p, e) && W.p.invul <= 0) { PF.blesser(W, e.x + 5 - e.vx); e.mort = true; }
    },
    dessin(ctx, e, R) { D.halo(ctx, e.x + 5, e.y + 5, 16, C.orange, 0.7); ctx.fillStyle = '#ffe0c8'; ctx.beginPath(); ctx.arc(e.x + 5, e.y + 5, 4 + Math.sin(R.t * 30), 0, TAU); ctx.fill(); }
  });

  M('tir', { // arc à souder (tir du joueur)
    maj(e, W, dt) {
      e.x += e.vx * dt; e.vie -= dt;
      if (e.vie <= 0) { e.mort = true; return; }
      if (PF.solide(W, Math.floor((e.x + (e.vx > 0 ? e.w : 0)) / T), Math.floor((e.y + 4) / T))) { e.mort = true; ev(W, 'etincelle', { x: e.x + e.w / 2, y: e.y + 4 }); return; }
      for (const o of W.ents) {
        if (!o.ennemi || o.mort || !chev(e, o)) continue;
        const Mo = PF.MOD[o.type];
        if (Mo.touche) { if (Mo.touche(o, W, e) === false) continue; } else PF.tuer(W, o);
        e.mort = true; ev(W, 'etincelle', { x: e.x + e.w / 2, y: e.y + 4 }); return;
      }
    },
    dessin(ctx, e, R) {
      D.halo(ctx, e.x + 7, e.y + 4, 18, C.cyan, 0.7);
      ctx.strokeStyle = '#eaffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(e.x, e.y + 4);
      for (let i = 1; i <= 4; i++) ctx.lineTo(e.x + i * 3.5, e.y + 4 + (Math.sin(R.t * 70 + i * 2) * 3)); ctx.stroke();
    }
  });

  M('onde', { // onde de choc du Gardien, glisse au sol : on saute par-dessus
    maj(e, W, dt) {
      e.x += e.vx * dt; e.vie -= dt;
      if (e.vie <= 0 || e.x < e.xmin || e.x + e.w > e.xmax) { e.mort = true; return; }
      if (W.p.mort <= 0 && chev(W.p, e)) PF.blesser(W, e.x + e.w / 2 - e.vx);
    },
    dessin(ctx, e, R) {
      D.halo(ctx, e.x + 12, e.y + 14, 26, C.orange, 0.45);
      ctx.fillStyle = '#ffcf9a'; ctx.beginPath(); ctx.moveTo(e.x, e.y + 16); ctx.quadraticCurveTo(e.x + 12, e.y - 4 + Math.sin(R.t * 40) * 2, e.x + 24, e.y + 16); ctx.fill();
      ctx.fillStyle = 'rgba(255,138,91,.6)'; ctx.fillRect(e.x - (e.vx > 0 ? 14 : -24), e.y + 12, 14, 4);
    }
  });

  /* ========== Le Gardien de la balise (mini-boss) ==========
     Cycle : guette → charge (jusqu'au mur, puis étourdi : la trappe s'ouvre, on lui saute dessus)
             guette → saut sur le joueur → atterrissage : deux ondes de choc au sol.
     6 points de vie : un saut sur la trappe ouverte = 2, un tir d'arc à souder = 1. Plus rapide à 3. */
  M('gardien', {
    cree(e, W, o) {
      e.w = 58; e.h = 62; e.x += (T - e.w) / 2; e.y += T - e.h; e.x0 = e.x; e.y0 = e.y;
      e.ax0 = o.arene[0] * T; e.ax1 = (o.arene[1] + 1) * T; // arène : colonnes de la section, décalées au chargement
      e.pvMax = 6; e.pv = 6; e.etat = 'dort'; e.t = 0; e.face = -1; e.vx = 0; e.vy = 0; e.cycle = 0; e.ennemi = true;
    },
    maj(e, W, dt) {
      const p = W.p, pcx = p.x + p.w / 2, ecx = e.x + e.w / 2;
      e.t -= dt;
      switch (e.etat) {
        case 'dort':
          if (p.mort <= 0 && pcx > e.ax0 + T * 2.2 && pcx < e.ax1 && p.y > e.y - T * 6) {
            e.etat = 'reveil'; e.t = 1.5; e.armure = true; // test Confins 1 : intouchable jusqu'à sa première attaque
            W.arene = { x0: e.ax0, x1: e.ax1, y: e.y0 + e.h };
            grilles(W, 'entree', 'fermer');
            ev(W, 'boss', { x: ecx, y: e.y });
          }
          return;
        case 'reveil': if (e.t <= 0) { e.etat = 'guette'; e.t = 0.5; } break;
        case 'guette':
          e.face = pcx < ecx ? -1 : 1;
          if (e.t <= 0) {
            e.armure = false; // il attaque : on peut de nouveau le toucher
            if (e.cycle++ % 2 === 0) { e.etat = 'charge'; e.vx = e.face * (e.pv <= 3 ? 400 : 330); ev(W, 'charge', { x: ecx, y: e.y + e.h }); }
            else {
              e.etat = 'saut'; e.vy = -780;
              const tf = 2 * 780 / 2500, tx = Math.max(e.ax0 + T, Math.min(e.ax1 - T - e.w, pcx - e.w / 2));
              e.vx = Math.max(-430, Math.min(430, (tx - e.x) / tf));
            }
          }
          break;
        case 'charge': {
          const hit = PF.bougerX(W, e, e.vx * dt);
          if (hit || e.x <= e.ax0 + 2 || e.x + e.w >= e.ax1 - 2) {
            e.x = Math.max(e.ax0 + 2, Math.min(e.ax1 - 2 - e.w, e.x));
            e.etat = 'etourdi'; e.t = e.pv <= 3 ? 1.6 : 2.0; e.vx = 0;
            ev(W, 'choc', { x: e.vx > 0 ? e.x + e.w : e.x, y: e.y + e.h / 2 });
          }
          break;
        }
        case 'saut':
          e.vy += 2500 * dt;
          e.x = Math.max(e.ax0 + 2, Math.min(e.ax1 - 2 - e.w, e.x + e.vx * dt));
          if (PF.bougerY(W, e, e.vy * dt, false) === 1) {
            e.vy = 0; e.vx = 0; e.etat = 'guette'; e.t = 0.75;
            const y = e.y + e.h - 16;
            [-1, 1].forEach(d => PF.ajoute(W, 'onde', { _px: true, x: d < 0 ? e.x - 24 : e.x + e.w, y, w: 24, h: 16, vx: d * 270, vie: 4, xmin: e.ax0, xmax: e.ax1, ephemere: true }));
            ev(W, 'slam', { x: ecx, y: e.y + e.h });
          }
          break;
        case 'etourdi': if (e.t <= 0) { e.etat = 'guette'; e.t = 0.45; } break;
        case 'touche': if (e.t <= 0) { e.etat = 'guette'; e.t = 0.35; } break;
        case 'meurt':
          if (Math.random() < 0.25) ev(W, 'eclatBoss', { x: e.x + Math.random() * e.w, y: e.y + Math.random() * e.h });
          if (e.t <= 0) {
            e.mort = true; W.arene = null; W.amb.cible = 0;
            grilles(W, 'entree', 'ouvrir'); grilles(W, 'sortie', 'ouvrir');
            ev(W, 'bossVaincu', { x: ecx, y: e.y + e.h / 2 });
          }
          return;
      }
      // contact avec le joueur
      if (p.mort > 0 || !chev(p, e) || e.etat === 'reveil') return;
      if (p.vy > 0 && p.py + p.h <= e.y + 16) {
        p.vy = -(W.inPrev.saut ? 760 : 560); p.saute = !!W.inPrev.saut; p.coupe = false; p.dashAir = true; p.y = e.y - p.h;
        if (e.etat === 'etourdi') this.blesse(e, W, 2); else ev(W, 'tong', { x: pcx, y: e.y });
      } else if (e.etat !== 'etourdi' && e.etat !== 'touche') PF.blesser(W, ecx);
    },
    blesse(e, W, n) {
      e.pv -= n; ev(W, 'bossTouche', { x: e.x + e.w / 2, y: e.y + 10, pv: e.pv });
      if (e.pv <= 0) { e.etat = 'meurt'; e.t = 1.8; e.vx = 0; W.st.ennemis++; }
      else { e.etat = 'touche'; e.t = 0.75; e.vx = 0; e.armure = true; } // test Confins 1 : plus de coups en rafale, il doit d'abord attaquer
    },
    touche(e, W) {
      if (e.etat === 'dort') return false;
      if (e.etat === 'reveil' || e.etat === 'meurt' || e.etat === 'touche' || e.armure) { ev(W, 'bossArmure', { x: e.x + e.w / 2, y: e.y + 10 }); return true; } // ricoche
      this.blesse(e, W, 1); return true;
    },
    reapparition(e, W) { // le joueur est revenu à la borne : le combat recommence à zéro
      if (e.mort) return;
      Object.assign(e, { x: e.x0, y: e.y0, pv: e.pvMax, etat: 'dort', vx: 0, vy: 0, cycle: 0, face: -1, armure: false });
      W.arene = null; grilles(W, 'entree', 'ouvrir');
    },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, f = e.face, et = e.etat, stun = et === 'etourdi', hit = et === 'touche' && Math.floor(R.t * 20) % 2;
      if (e.armure && et !== 'dort' && et !== 'meurt') D.halo(ctx, x + e.w / 2, y + e.h / 2, 46, '#9fd8ff', 0.25 + 0.1 * Math.sin(R.t * 8)); // bouclier : intouchable pour l'instant
      const sh = et === 'charge' ? Math.sin(R.t * 60) * 1.2 : 0;
      ctx.save(); ctx.translate(sh, 0);
      if (et === 'charge') { D.halo(ctx, x + e.w / 2 - f * 40, y + 40, 40, C.orange, 0.5); ctx.fillStyle = 'rgba(255,207,154,.7)'; ctx.fillRect(f > 0 ? x - 18 : x + e.w, y + 34, 18, 6); }
      // chenilles
      ctx.fillStyle = '#1b1714'; D.rr(ctx, x - 2, y + 48, e.w + 4, 14, 6); ctx.fill();
      ctx.fillStyle = '#3a3024'; for (let k = 0; k < 6; k++) ctx.fillRect(x + 2 + ((k * 11 + (et === 'charge' ? R.t * 300 * f : 0)) % (e.w - 4) + e.w - 4) % (e.w - 4), y + 52, 4, 6);
      // coque
      ctx.fillStyle = hit ? '#ffffff' : '#3a3d52'; D.rr(ctx, x + 2, y + 16, e.w - 4, 36, 8); ctx.fill();
      ctx.fillStyle = hit ? '#ffffff' : '#2a2f3d'; ctx.fillRect(x + 6, y + 40, e.w - 12, 6);
      ctx.fillStyle = C.rouille; ctx.fillRect(x + 8, y + 24, 10, 4); ctx.fillRect(x + e.w - 20, y + 30, 8, 3);
      ctx.fillStyle = '#f2b134'; ctx.font = '700 6px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('AUBE · G-7', x + e.w / 2, y + 50);
      // épaules
      ctx.fillStyle = '#4d5168'; D.rr(ctx, x - 6, y + 18, 14, 22, 4); ctx.fill(); D.rr(ctx, x + e.w - 8, y + 18, 14, 22, 4); ctx.fill();
      // tête : trappe qui s'ouvre quand il est étourdi (point faible)
      ctx.fillStyle = hit ? '#ffffff' : '#4d5168'; D.rr(ctx, x + 10, y + 2, e.w - 20, 18, 5); ctx.fill();
      if (stun) {
        D.halo(ctx, x + e.w / 2, y + 2, 34, C.ambre, 0.6 + 0.3 * Math.sin(R.t * 12));
        ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.arc(x + e.w / 2, y + 6, 7, 0, TAU); ctx.fill();
        ctx.fillStyle = '#4d5168'; ctx.save(); ctx.translate(x + 12, y + 2); ctx.rotate(-0.9); ctx.fillRect(0, -3, 16, 4); ctx.restore();
        for (let k = 0; k < 3; k++) { const a = R.t * 4 + k * TAU / 3; ctx.fillStyle = C.ambre; ctx.fillRect(x + e.w / 2 + Math.cos(a) * 18 - 2, y - 10 + Math.sin(a) * 4, 4, 4); }
      } else { ctx.fillStyle = '#2a2f3d'; ctx.fillRect(x + 12, y + 3, e.w - 24, 4); }
      // œil
      const ex = x + e.w / 2 + f * 9, eCol = stun ? C.ambre : et === 'dort' ? '#5a2a2a' : C.rouge;
      ctx.fillStyle = C.sombre; ctx.beginPath(); ctx.arc(ex, y + 13, 6, 0, TAU); ctx.fill();
      ctx.fillStyle = eCol; ctx.beginPath(); ctx.arc(ex + f * 1.5, y + 13, stun ? 2 : 3.4, 0, TAU); ctx.fill();
      if (et !== 'dort') D.halo(ctx, ex, y + 13, 20, eCol, 0.5);
      ctx.restore();
    }
  });
  function grilles(W, role, quoi) { W.ents.forEach(o => { if (o.type === 'grille' && o.role === role) PF.MOD.grille[quoi](o, W); }); }
  PF.grilles = grilles;
})(window.F);
