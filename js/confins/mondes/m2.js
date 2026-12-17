/* Fuski · Les Confins · M2 · Opaline · la Mer de verre (lot L1).

   TOUT le monde M2 vit dans ce fichier : son pouvoir (PF.pouvoir), ses ennemis et son boss (PF.module),
   ses objets particuliers, son fond (champ fond), ses musiques et ses sons (F.Sfx.ajouteTheme / ajouteSon),
   sa réplique à la balise (champ replique), et le niveau lui-même (PF.niveau({ monde: 'M2', … })).
   Conception : fuski-concept-valide.html, section « Les Confins M1 à M7 », bloc M2. Guides : niveaux/faille.js
   (format d'un niveau), pouvoirs.js (ajouter un pouvoir), sequences.js (cinématiques).

   CE QUE M2 AJOUTE (lettres de grille réservées à M2 : g h i j B E)
     g  socle du GRAPPIN (le pouvoir d'Opaline)      h  anneau d'amarrage de l'Aube (le grappin s'y accroche)
     B  bondisseur (robot-ressort)                     j  satellite déchu (orbite autour du centre de sa tuile)
     E  nuée de poussière (suit Muski la nuit, figée par la lumière du jour)
     i  (libre, réservé à M2)
   OBJETS (champ « objets » d'une section, en tuiles) :
     { type: 'm2ciel' }                                 nuit, lampe de Muski, objets lumineux, barre du boss (un seul, en section 1)
     { type: 'nuit', x, l, avance }                     nuit sur l colonnes ; avance (px/s) = terminateur qui avance vers la droite
     { type: 'meteores', x, l, periode }                pluie de météorites sur l colonnes ; ombre au sol 1,5 s avant chaque impact
     { type: 'satellite', x, y, dx, dy, r, v, phase, blinde }   orbite (r tuiles, v rad/s) ; blinde = on ne peut pas l'écraser
     { type: 'miroir', x, y, vers, n }                  miroir sur rail (repos en x, posé à x + vers) ; { type: 'oeil', x, y, arene }
     { type: 'aideGrappin', x, y }                      panneau d'aide du grappin
   Les sons et les bandeaux propres à M2 passent par une petite file W.m2ev, vidée par le fond (rendu.js n'est pas touché). */
(function (F) {
  const PF = F.PF, T = PF.T, DT = PF.DT, C = PF.COUL, D = PF.D, TAU = Math.PI * 2, chev = PF.chev;
  const LAV = '#c3b8ff', NACRE = '#e8e6f5', NOIR = '#0a0c16';
  const PORTEE = 7 * T, POMPE = 520; // grappin : portée 7 tuiles ; poussée de balancement (px/s²)
  const hash = n => { let h = (n | 0) * 374761393 + 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const M2 = PF.M2 = {};

  /* ---------- file d'effets propres à M2 (sons, bandeaux), lue par le fond à chaque image ---------- */
  M2.ev = (W, k, o) => { const L = W.m2ev || (W.m2ev = []); L.push(Object.assign({ k }, o)); if (L.length > 24) L.shift(); };

  /* ---------- sons et musiques (Web Audio, aucun fichier) ---------- */
  const S = F.Sfx;
  if (S && S.ajouteSon) {
    // Opaline : nappes lentes et étouffées, cloches de verre, 84 bpm
    S.ajouteTheme('opaline-mer', { root: 155.56, beat: 60 / 84 / 2, ch: [[0, 7, 14, 16], [-4, 3, 10, 14], [-2, 5, 12, 14], [-7, 0, 7, 11]], mel: [0, 2, 7, 9, 14, 16, 19] });
    // l'Œil : la pulsation d'un seul ton, qui monte d'un ton à chaque phase
    [146.83, 164.81, 185].forEach((r, i) => S.ajouteTheme('oeil' + (i + 1), { root: r, beat: 60 / (120 + i * 16) / 2, ch: [[0, 0, 12, 12], [0, 0, 12, 12], [0, 0, 12, 12], [0, 0, 12, 12]], mel: [0, 12] }));
    // partitions (sound.js ne joue un thème ajouté que s'il a la sienne)
    if (S.themeJeu) {
      S.themeJeu('opaline-mer', m => { // nappes lentes et étouffées, cloches de verre en écho, vent du cratère
        if (m.b === 0) m.pad(m.ch.map(x => m.h(x - 12)), m.t, 16 * m.beat, m.out);
        if (m.s % 32 === 0) m.wind(m.t, 32 * m.beat, m.out);
        if (m.b === 8) m.soft(m.h(m.ch[0] - 12), m.t, m.beat * 7, 0.035, 'sine', m.out);
        if (m.b % 4 === 2 && m.R() < 0.55) { const f = m.h(m.melN() + 12); m.bell(f, m.t, 0.035, m.out); m.bell(f, m.t + m.beat * 3, 0.014, m.out); }
      });
      const oeil = m => { // une pulsation d'un seul ton (la fondamentale monte à chaque phase : oeil1 → oeil3)
        if (m.b === 0) m.drone(m.h(-12), m.t, 16 * m.beat, m.out);
        if (m.b % 2 === 0) m.soft(m.h(0), m.t, m.beat * 0.8, m.b % 8 === 0 ? 0.07 : 0.04, 'square', m.out);
        if (m.b % 8 === 0) m.kick(m.t, m.out);
        if (m.b % 4 === 2) m.tick(m.t, 0.03, 6000, m.out);
        if (m.b === 12) m.bell(m.h(12), m.t, 0.03, m.out);
      };
      ['oeil1', 'oeil2', 'oeil3'].forEach(id => S.themeJeu(id, oeil));
    }
    const son = (id, fn) => S.ajouteSon(id, fn);
    son('m2Lancer', () => { S.tone(700, { type: 'square', d: 0.08, v: 0.04, glide: 1.8, filt: 2200 }); S.noise({ d: 0.1, v: 0.05, type: 'highpass', f: 2600 }); });
    son('m2Accroche', () => { S.tone(1320, { type: 'triangle', d: 0.3, v: 0.08 }); S.tone(1976, { t: 0.03, d: 0.45, v: 0.04 }); });
    son('m2Lache', () => S.tone(620, { type: 'triangle', d: 0.12, v: 0.05, glide: 0.6 }));
    son('m2Rate', () => S.tone(300, { type: 'square', d: 0.07, v: 0.035, filt: 800 }));
    son('m2Ombre', () => S.tone(1500, { d: 1.3, v: 0.025, glide: 0.35, filt: 1800 }));
    son('m2Impact', () => { S.noise({ d: 0.45, v: 0.3, f: 260, f2: 60 }); S.tone(55, { d: 0.4, v: 0.25, glide: 0.5 }); });
    son('m2Boing', () => S.tone(200, { type: 'triangle', d: 0.25, v: 0.06, glide: 2.4 }));
    son('m2Rail', () => { S.noise({ d: 0.9, v: 0.08, type: 'bandpass', f: 700, q: 3 }); S.tone(160, { type: 'sawtooth', d: 0.8, v: 0.03, filt: 500 }); });
    son('m2Clonk', () => S.tone(120, { type: 'square', d: 0.12, v: 0.05, filt: 500 }));
    son('m2Reflet', () => [1047, 1319, 1568, 2093].forEach((f, i) => S.tone(f, { type: 'triangle', t: i * 0.06, d: 0.7, v: 0.07 })));
    son('m2Oeil', () => { S.tone(98, { type: 'sawtooth', d: 1.6, v: 0.09, glide: 0.5, filt: 500 }); S.tone(147, { d: 1.6, v: 0.07 }); });
    son('m2Ternit', () => S.noise({ d: 0.9, v: 0.1, f: 500, f2: 150 }));
    son('m2Nuee', () => S.noise({ d: 0.5, v: 0.06, type: 'bandpass', f: 420, q: 1 }));
  }

  /* ========== Le pouvoir d'Opaline : le GRAPPIN ==========
     Espace lance un câble vers le plus proche anneau d'amarrage visible devant Muski (7 tuiles au plus, rien entre les deux).
     Tant qu'on tient Espace, Muski se balance : ← → pour prendre de l'élan, ↑ (ou saut) pour remonter le câble, ↓ pour en redonner.
     Relâcher lance Muski dans le sens du balancement. Sur un objet lourd (miroir), le grappin le TIRE vers Muski. */
  const vue = (W, x0, y0, x1, y1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8); for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (PF.solide(W, Math.floor(x / T), Math.floor(y / T))) return false; } return true; };
  M2.cible = (W, p) => {
    const pcx = p.x + p.w / 2, pcy = p.y + p.h / 2; let best = null, bd = PORTEE * PORTEE;
    for (const e of W.ents) {
      if (e.mort || !(e.type === 'anneau' || e.ancre)) continue;
      const dx = e.ax - pcx, dy = e.ay - pcy, d2 = dx * dx + dy * dy;
      if (d2 > bd || dx * p.face < -T * 0.6 || !vue(W, pcx, pcy, e.ax, e.ay)) continue;
      best = e; bd = d2;
    }
    return best;
  };
  function lacher(W, p) {
    const g = p.gr; p.gr = null; if (!g) return;
    if (!p.sol) { p.vx = (p.x - g.px) / DT * 1.08; p.vy = Math.min((p.y - g.py) / DT * 1.08, W.PH.chuteMax); }
    p.grLance = 0.8; p.grLx = p.x; p.saute = false; p.coupe = false; p.dashAir = true;
    M2.ev(W, 'son', { n: 'm2Lache' });
  }
  PF.pouvoir('grappin', {
    nom: 'Grappin', c: NACRE, lettre: 'g',
    aide: 'Espace (tenir) : s’accrocher à un anneau · relâcher pour s’élancer',
    icone(ctx) { ctx.beginPath(); ctx.arc(0, -3, 5, Math.PI * 0.15, Math.PI * 1.85); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, 9); ctx.moveTo(-5, 9); ctx.lineTo(5, 9); ctx.stroke(); },
    appui(W, p) {
      if (p.gr) return;
      const c = M2.cible(W, p);
      if (!c) { p.grRate = 0.22; M2.ev(W, 'son', { n: 'm2Rate' }); return; }
      if (c.lourd) { PF.MOD[c.type].tirer(c, W, p); p.grTire = { ax: c.ax, ay: c.ay, t: 0.3 }; M2.ev(W, 'son', { n: 'm2Lancer' }); return; }
      const d = Math.hypot(c.ax - p.x - p.w / 2, c.ay - p.y - p.h / 2);
      p.gr = { id: c.id, ax: c.ax, ay: c.ay, L: Math.max(T * 1.1, d), px: p.x, py: p.y, coupe: 0 };
      p.saute = false; p.coupe = false; p.dashT = 0; p.grLance = 0;
      M2.ev(W, 'son', { n: 'm2Accroche' }); M2.ev(W, 'anneau', { x: c.ax, y: c.ay });
    },
    maj(W, p, inp, dt) {
      if (p.grRate > 0) p.grRate -= dt;
      if (p.grTire) { p.grTire.t -= dt; if (p.grTire.t <= 0) p.grTire = null; }
      const g = p.gr, dir = (inp.d ? 1 : 0) - (inp.g ? 1 : 0);
      if (!g) { // élan après le lâcher : pas d'air sur Opaline, on garde sa vitesse (on peut freiner)
        if (p.grLance > 0) {
          if (p.sol) p.grLance = 0;
          else { p.grLance -= dt; let v = (p.x - p.grLx) / dt; if (dir && dir * v < 0) v += dir * W.PH.accAir * dt; p.vx = v; }
          p.grLx = p.x;
        }
        return;
      }
      const anc = W.ents.find(e => e.id === g.id);
      if (!inp.pouvoir || !anc || anc.mort || p.mort > 0) { lacher(W, p); return; }
      g.ax = anc.ax; g.ay = anc.ay;
      const pcx = p.x + p.w / 2, pcy = p.y + p.h / 2;
      if (!vue(W, pcx, pcy, g.ax, g.ay)) { g.coupe += dt; if (g.coupe > 0.12) { lacher(W, p); return; } } else g.coupe = 0; // un mur coupe le câble
      if (inp.saut || inp.h) g.L = Math.max(T * 1.1, g.L - 170 * dt); else if (inp.b) g.L = Math.min(PORTEE, g.L + 120 * dt);
      let vx = p.sol ? p.vx : (p.x - g.px) / dt, vy = p.sol ? p.vy : (p.y - g.py) / dt;
      const dx = pcx - g.ax, dy = pcy - g.ay, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
      if (!p.sol && dir && d >= g.L - 2) { let tx = -ny, ty = nx; if (tx * dir < 0) { tx = -tx; ty = -ty; } vx += tx * POMPE * dt; vy += ty * POMPE * dt; }
      if (d > g.L) { // câble tendu : on revient sur le cercle (sans traverser les murs) et on garde la vitesse tangente
        const k = d - g.L; PF.bougerX(W, p, -nx * k); PF.bougerY(W, p, -ny * k, false);
        const gr = W.PH.gChute * dt; let ux = vx, uy = vy + gr; const vr = ux * nx + uy * ny;
        if (vr > 0) { ux -= vr * nx; uy -= vr * ny; } vx = ux; vy = uy - gr;
      }
      const v = Math.hypot(vx, vy); if (v > 640) { vx *= 640 / v; vy *= 640 / v; }
      p.vx = vx; p.vy = vy; p.saute = false; p.coupe = false;
      if (Math.abs(vx) > 20 && !p.sol) p.face = vx > 0 ? 1 : -1;
      g.px = p.x; g.py = p.y;
    },
    quitte(W, p) { p.gr = null; p.grLance = 0; },
    charge: (p, W) => p.gr || (W && M2.cible(W, p)) ? 1 : 0.3,
    antenne: p => p.gr ? '#ffffff' : NACRE,
    dessin(ctx, p, cx, bas, R) {
      const hx = cx + p.face * 7, hy = bas - 15;
      const corde = (x, y, a) => { ctx.strokeStyle = `rgba(232,230,245,${a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(x, y); ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill(); };
      if (p.gr) { corde(p.gr.ax, p.gr.ay, 0.95); D.halo(ctx, p.gr.ax, p.gr.ay, 18, LAV, 0.5); return; }
      if (p.grTire) { corde(p.grTire.ax, p.grTire.ay, p.grTire.t / 0.3); return; }
      if (p.grRate > 0) { const k = 1 - p.grRate / 0.22; corde(hx + p.face * PORTEE * 0.6 * Math.sin(k * Math.PI), hy - 40 * Math.sin(k * Math.PI), 0.6); return; }
      const c = M2.cible(R.W, p); // l'anneau visé : cercle en pointillés qui tourne
      if (c) { ctx.save(); ctx.strokeStyle = NACRE; ctx.globalAlpha = 0.55 + 0.3 * Math.sin(R.t * 8); ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.lineDashOffset = -R.t * 20; ctx.beginPath(); ctx.arc(c.ax, c.ay, 14, 0, TAU); ctx.stroke(); ctx.restore(); }
    }
  });

  /* ========== Objets et ennemis ========== */
  const L = PF.LEGENDE.objets; // lettres de grille réservées à M2 (g = socle du grappin, posé par PF.pouvoir)
  L.h = { type: 'anneau' }; L.B = { type: 'bondisseur' }; L.j = { type: 'satellite' }; L.E = { type: 'nuee' };

  PF.module('anneau', { // anneau d'amarrage de l'Aube : le grappin s'y accroche
    cree(e) { e.ax = e.x + T / 2; e.ay = e.y + T / 2; },
    dessin(ctx, e, R) {
      const x = e.ax, y = e.ay;
      ctx.fillStyle = '#3a3d57'; ctx.fillRect(x - 2, y - 18, 4, 8); ctx.fillRect(x - 8, y - 20, 16, 4);
      ctx.strokeStyle = NACRE; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.stroke();
      ctx.strokeStyle = LAV; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.stroke();
    },
    lumiere(ctx, e, R) { D.halo(ctx, e.ax, e.ay, 26, LAV, 0.35 + 0.1 * Math.sin(R.t * 3 + e.ax)); ctx.strokeStyle = NACRE; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.ax, e.ay, 8, 0, TAU); ctx.stroke(); }
  });

  PF.module('aideGrappin', { // panneau sans texte : Espace + crochet
    cree(e) { e.w = 34; e.h = 50; e.x += (T - e.w) / 2; e.y += T - e.h; e.calque = -1; },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y;
      ctx.fillStyle = '#3a3d57'; ctx.fillRect(x + 15, y + 26, 4, 24);
      ctx.fillStyle = '#161827'; D.rr(ctx, x, y, 34, 28, 4); ctx.fill(); ctx.strokeStyle = '#5a5f80'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; D.rr(ctx, x + 3, y + 16, 28, 10, 2); ctx.stroke();
      ctx.fillStyle = C.ink; ctx.font = '700 6px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText('ESPACE', x + 17, y + 23.3);
      const b = Math.sin(R.t * 3) * 0.5;
      ctx.strokeStyle = NACRE; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 26, y + 4); ctx.lineTo(x + 17 + b * 8, y + 12); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 26, y + 5, 3, 0, TAU); ctx.stroke();
      ctx.fillStyle = NACRE; ctx.beginPath(); ctx.arc(x + 17 + b * 8, y + 12, 2.5, 0, TAU); ctx.fill();
    }
  });

  PF.module('bondisseur', { // robot-ressort : grands bonds lents ; on l'écrase (au sommet de son saut, c'est le plus facile), l'arc le détruit
    cree(e, W, o) { e.w = 22; e.h = 22; e.x += 5; e.y += T - e.h; e.x0 = e.x; e.y0 = e.y; e.dir = o.dir || -1; e.vx = 0; e.vy = 0; e.t = 0.4 + (e.x0 / T % 3) * 0.25; e.sol = true; e.ennemi = true; },
    maj(e, W, dt) {
      if (e.sol) {
        e.t -= dt;
        if (e.t <= 0) {
          const loin = e.x + e.w / 2 + e.dir * 96;
          if (!PF.solideSous(W, loin, e.y + e.h + 6) || PF.solide(W, Math.floor(loin / T), Math.floor((e.y + 4) / T))) e.dir = -e.dir;
          e.vy = -560; e.vx = e.dir * 82; e.sol = false; M2.ev(W, 'son', { n: 'm2Boing', x: e.x, y: e.y });
        }
      } else {
        e.vy = Math.min(e.vy + W.PH.gChute * dt, 600);
        if (PF.bougerX(W, e, e.vx * dt)) { e.dir = -e.dir; e.vx = -e.vx; }
        if (PF.bougerY(W, e, e.vy * dt) === 1) { e.vy = 0; e.vx = 0; e.sol = true; e.t = 0.85; }
      }
      if (e.y > W.s.H + 64) e.mort = true;
      if (PF.contactEnnemi(W, e) === 2) PF.tuer(W, e, { ecrase: true });
    },
    reapparition(e) { if (!e.mort) Object.assign(e, { x: e.x0, y: e.y0, vx: 0, vy: 0, sol: true, t: 0.6 }); },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, k = e.sol ? Math.max(0, 1 - e.t / 0.85) : 0, sq = e.sol ? 3 + k * 3 : -2;
      ctx.strokeStyle = '#9aa0b8'; ctx.lineWidth = 2; ctx.beginPath(); // ressort
      for (let i = 0; i <= 4; i++) { const yy = y + e.h - i * (8 - sq * 0.6) / 4 * 1.2; ctx.lineTo(x + e.w / 2 + (i % 2 ? 6 : -6), yy); } ctx.stroke();
      ctx.fillStyle = '#4a4e6e'; D.rr(ctx, x + 1, y + sq, e.w - 2, 13, 5); ctx.fill();
      ctx.fillStyle = NACRE; ctx.fillRect(x + 4, y + sq + 2, e.w - 8, 2);
      const ex = x + e.w / 2 + e.dir * 4; ctx.fillStyle = NOIR; ctx.beginPath(); ctx.arc(ex, y + sq + 8, 3.5, 0, TAU); ctx.fill();
      ctx.fillStyle = C.rouge; ctx.beginPath(); ctx.arc(ex + e.dir, y + sq + 8, 1.8, 0, TAU); ctx.fill();
    },
    lumiere(ctx, e) { D.halo(ctx, e.x + e.w / 2 + e.dir * 5, e.y + 9, 12, C.rouge, 0.5); }
  });

  PF.module('satellite', { // satellite déchu : tourne autour d'un rocher ; passer dans le bon créneau, l'écraser, ou le souder (blinde : pas écrasable)
    cree(e, W, o) {
      e.cx = e.x + T / 2 + (o.dx || 0) * T; e.cy = e.y + T / 2 + (o.dy || 0) * T; e.r = (o.r || 2.2) * T; e.v = o.v || 1.4; e.ph = o.phase || 0;
      e.w = 18; e.h = 18; e.ennemi = true; e.blinde = !!o.blinde; this.place(e, W);
    },
    place(e, W) { const a = e.ph + e.v * W.n * DT; e.x = e.cx + Math.cos(a) * e.r - 9; e.y = e.cy + Math.sin(a) * e.r - 9; e.a = a; },
    maj(e, W, dt) {
      if (e.chute) { e.vy += W.PH.gChute * dt; e.y += e.vy * dt; e.x += e.vx * dt; if (e.y > W.s.H + 64) e.mort = true; return; }
      this.place(e, W);
      const r = PF.contactEnnemi(W, e, { ecrasable: !e.blinde });
      if (r === 2) { e.chute = true; e.vy = -120; e.vx = Math.cos(e.a + Math.PI / 2) * 90; W.st.ennemis++; PF.ev(W, 'boum', { x: e.x + 9, y: e.y + 9, ecrase: true }); }
    },
    dessin(ctx, e, R) {
      if (!e.chute) { ctx.strokeStyle = 'rgba(195,184,255,.12)'; ctx.lineWidth = 1; ctx.setLineDash([2, 6]); ctx.beginPath(); ctx.arc(e.cx, e.cy, e.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
      ctx.save(); ctx.translate(e.x + 9, e.y + 9); ctx.rotate(R.t * 2 + e.cx);
      ctx.fillStyle = '#6a6f8c'; ctx.fillRect(-12, -3, 7, 6); ctx.fillRect(5, -3, 7, 6); // panneaux solaires cassés
      ctx.fillStyle = '#2b3a6a'; ctx.fillRect(-11, -2, 5, 4); ctx.fillRect(6, -2, 5, 4);
      ctx.fillStyle = e.blinde ? '#8a8fa8' : '#b6bad0'; D.rr(ctx, -6, -6, 12, 12, 3); ctx.fill();
      if (e.blinde) { ctx.fillStyle = '#e8e6f5'; for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(-3, -6); ctx.lineTo(0, -11); ctx.lineTo(3, -6); ctx.fill(); } }
      ctx.fillStyle = C.rouge; ctx.fillRect(-1.5, -1.5, 3, 3);
      ctx.restore();
    },
    lumiere(ctx, e, R) { D.halo(ctx, e.x + 9, e.y + 9, 14, C.rouge, 0.35 + 0.2 * Math.sin(R.t * 9)); }
  });

  PF.module('nuee', { // nuée de poussière : la nuit, elle suit Muski et lui cache la vue ; la lumière du jour la fige ; l'arc la disperse
    cree(e) { e.w = 40; e.h = 36; e.x -= 4; e.y -= 2; e.x0 = e.x; e.y0 = e.y; e.ennemi = true; e.fige = true; },
    maj(e, W, dt) {
      const p = W.p, ex = e.x + e.w / 2, ey = e.y + e.h / 2, dx = p.x + p.w / 2 - ex, dy = p.y + p.h / 2 - ey, d = Math.hypot(dx, dy) || 1;
      const fige = !M2.nuit(W, ex);
      if (fige !== e.fige) { e.fige = fige; if (!fige) M2.ev(W, 'son', { n: 'm2Nuee' }); }
      if (fige || p.mort > 0 || d > 11 * T) return;
      const v = 72; e.x += dx / d * v * dt; e.y += dy / d * v * dt;
      if (chev(p, { x: e.x + 6, y: e.y + 6, w: e.w - 12, h: e.h - 12 })) PF.blesser(W, ex);
    },
    reapparition(e) { if (!e.mort) { e.x = e.x0; e.y = e.y0; } },
    dessin(ctx, e, R) {
      const cx = e.x + e.w / 2, cy = e.y + e.h / 2, f = e.fige;
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + (f ? 0 : R.t * (0.8 + i * 0.07)), r = 8 + (i % 4) * 4;
        ctx.globalAlpha = f ? 0.35 : 0.55; ctx.fillStyle = i % 2 ? '#6b6478' : '#8a8296';
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 10, cy + Math.sin(a * 1.3) * 8, r, 0, TAU); ctx.fill();
      }
      if (f) { ctx.globalAlpha = 0.5; ctx.fillStyle = NACRE; for (let i = 0; i < 6; i++) ctx.fillRect(cx - 14 + i * 5, cy - 8 + (i * 7) % 16, 2, 2); }
      ctx.globalAlpha = 1;
    },
    lumiere(ctx, e, R) { // la nuit, la nuée voile tout autour d'elle (et autour de Muski quand elle le rattrape)
      if (e.fige) return;
      const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
      const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 90); g.addColorStop(0, 'rgba(70,64,82,.85)'); g.addColorStop(1, 'rgba(70,64,82,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - 90, cy - 90, 180, 180);
      ctx.fillStyle = C.rouge; ctx.globalAlpha = 0.6 + 0.3 * Math.sin(R.t * 6); ctx.fillRect(cx - 6, cy - 2, 3, 3); ctx.fillRect(cx + 4, cy - 2, 3, 3); ctx.globalAlpha = 1;
    }
  });

  /* ---------- jour et nuit ---------- */
  PF.module('nuit', { // nuit sur une bande de colonnes ; avec « avance » c'est le terminateur, qui part du bord gauche quand Muski entre
    cree(e, W, o) { e.w = (o.l || 10) * T; e.h = 0; e.avance = o.avance || 0; e.f = e.avance ? e.x : e.x + e.w; e.go = false; e.calque = -1; },
    maj(e, W, dt) {
      if (!e.avance) return;
      const pcx = W.p.x + W.p.w / 2;
      if (!e.go && pcx > e.x + T && pcx < e.x + e.w) e.go = true;
      if (e.go && e.f < e.x + e.w) e.f = Math.min(e.x + e.w, e.f + e.avance * dt);
    },
    reapparition(e, W) { if (e.avance) e.f = Math.max(e.x, Math.min(e.f, W.cp.x - 7 * T)); }
  });
  M2.nuit = (W, x) => { for (const z of W.ents) if (z.type === 'nuit' && x >= z.x && x < z.f) return true; return false; };

  PF.module('m2ciel', { // la nuit et la lampe de Muski, par-dessus tout ; puis ce qui brille dans le noir ; puis la barre de l'Œil
    cree(e, W) { e.x = 0; e.y = 0; e.w = W.s.W; e.h = W.s.H; e.calque = 1; },
    dessin(ctx, e, R) {
      const W = R.W, p = W.p, vx0 = R.cam.x - R.vw / 2 - 20, vx1 = R.cam.x + R.vw / 2 + 20, vy0 = R.cam.y - R.vh / 2 - 20, vh = R.vh + 40;
      let nuit = false;
      const lx = p.x + p.w / 2 + p.face * 14, ly = p.y + 8;
      for (const z of W.ents) {
        if (z.type !== 'nuit') continue;
        const a = Math.max(z.x, vx0), b = Math.min(z.f, vx1);
        if (z.avance && z.f > z.x && z.f < z.x + z.w) { // bord du terminateur : un dégradé de 3 tuiles
          const g2 = ctx.createLinearGradient(z.f - 3 * T, 0, z.f + 2 * T, 0); g2.addColorStop(0, 'rgba(3,4,12,.0)'); g2.addColorStop(1, 'rgba(3,4,12,0)');
          ctx.fillStyle = 'rgba(195,184,255,.06)'; ctx.fillRect(z.f, vy0, 2 * T, vh);
        }
        if (b <= a) continue;
        nuit = true;
        const g = ctx.createRadialGradient(lx, ly, 24, lx, ly, 300);
        g.addColorStop(0, 'rgba(3,4,12,0)'); g.addColorStop(0.35, 'rgba(3,4,12,.5)'); g.addColorStop(1, 'rgba(3,4,12,.94)');
        ctx.fillStyle = g; ctx.fillRect(a, vy0, b - a, vh);
      }
      for (const o of W.ents) { const M = PF.MOD[o.type]; if (M.lumiere && !o.mort && o.x + (o.w || 0) > vx0 - 100 && o.x < vx1 + 100) M.lumiere(ctx, o, R); }
      if (nuit && p.mort <= 0 && !p.cache) D.halo(ctx, lx, ly + 4, 40, '#fff6d8', 0.35); // la lampe de Muski
      const oe = W.ents.find(o => o.type === 'oeil' && !o.mort && o.etat !== 'dort');
      if (oe && !W.pilote) { // barre de l'Œil : trois phases
        ctx.save(); ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
        const w = R.sw, bw = Math.min(420, w * 0.5), x = w / 2 - bw / 2, y = R.sh - 46;
        ctx.textAlign = 'center'; ctx.font = '700 12px "Chakra Petch", sans-serif'; ctx.fillStyle = LAV; ctx.fillText('L’ŒIL DU CRATÈRE', w / 2, y - 8);
        for (let i = 0; i < 3; i++) { ctx.fillStyle = i < 3 - oe.touches ? LAV : 'rgba(77,97,88,.5)'; ctx.fillRect(x + i * bw / 3 + 2, y, bw / 3 - 4, 10); }
        ctx.restore();
      }
    }
  });

  /* ---------- météorites : l'ombre au sol annonce l'impact 1,5 s avant ---------- */
  PF.module('meteores', {
    cree(e, W, o) { e.w = (o.l || 20) * T; e.h = 0; e.per = o.periode || 1.7; e.t = 1; e.k = 0; e.calque = -1; },
    maj(e, W, dt) {
      const p = W.p, pcx = p.x + p.w / 2;
      if (p.mort > 0 || pcx < e.x || pcx > e.x + e.w || W.fini) return;
      e.t -= dt; if (e.t > 0) return;
      e.t = e.per; e.k++;
      const h = hash(e.k * 7 + e.id), mx = Math.max(e.x + T, Math.min(e.x + e.w - T, pcx + p.vx * 1.2 + (h - 0.5) * 5 * T));
      const col = Math.floor(mx / T); let cy = 0; while (cy < W.s.rows && !PF.solide(W, col, cy) && !PF.solideSous(W, mx, cy * T + 1)) cy++;
      if (cy >= W.s.rows) return; // au-dessus du vide : rien à annoncer
      PF.ajoute(W, 'meteore', { _px: true, x: mx - 24, y: cy * T - 420, w: 48, h: 420, cx: mx, sol: cy * T, t: 1.5, ephemere: true, dirx: h < 0.5 ? -1 : 1 });
      M2.ev(W, 'son', { n: 'm2Ombre', x: mx, y: cy * T });
    }
  });
  PF.module('meteore', {
    maj(e, W, dt) {
      e.t -= dt; if (e.t > 0) return;
      e.mort = true;
      const p = W.p;
      if (p.mort <= 0 && chev(p, { x: e.cx - 26, y: e.sol - 44, w: 52, h: 44 })) PF.blesser(W, e.cx);
      M2.ev(W, 'impact', { x: e.cx, y: e.sol });
      for (const m of W.ents) if (m.type === 'miroir' && m.etat !== 'casse' && Math.abs(m.cx - e.cx) < 34 && (m.terni || 0) <= 0) { m.terni = TERNI * 0.6; M2.ev(W, 'ternit', { x: m.cx, y: m.sol - 34 }); } // test Confins 1 : la pierre fêle le miroir
    },
    dessin(ctx, e) {
      const k = 1 - e.t / 1.5;
      ctx.fillStyle = `rgba(5,5,15,${0.25 + k * 0.5})`; ctx.beginPath(); ctx.ellipse(e.cx, e.sol - 2, 6 + 20 * k, 3 + 4 * k, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(255,93,93,${0.3 + 0.5 * k})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(e.cx, e.sol - 2, 26, 7, 0, 0, TAU); ctx.stroke();
      if (e.t < 0.6) { // la pierre arrive en biais
        const q = e.t / 0.6, x = e.cx + e.dirx * q * 220, y = e.sol - 8 - q * 380;
        ctx.strokeStyle = 'rgba(232,230,245,.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + e.dirx * 40, y - 70); ctx.stroke();
        ctx.fillStyle = '#5a5470'; ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill(); ctx.fillStyle = '#8a8296'; ctx.fillRect(x - 4, y - 5, 4, 3);
      }
    },
    lumiere(ctx, e) { const k = 1 - e.t / 1.5; ctx.strokeStyle = `rgba(255,93,93,${0.3 + 0.5 * k})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(e.cx, e.sol - 2, 26, 7, 0, 0, TAU); ctx.stroke(); }
  });

  /* ========== Boss · L'Œil du cratère ==========
     Le télescope de l'Aube balaie l'arène d'un rayon lent (A·cos ωt) qui renvoie à la borne ; les toits de verre l'arrêtent.
     Trois miroirs sur rails attendent sous les toits : le grappin les tire au jour, et le rayon qui frappe un miroir
     posé (et propre) repart vers l'Œil. Trois renvois, un par phase ; à chaque phase le rayon va plus vite et une nuée
     ternit un des miroirs restants pendant 7 s (l'arc la nettoie tout de suite). Un miroir au repos, en route ou terni
     arrête le rayon sans jamais le renvoyer. e.pv (6 → 0) sert de score au robot : −1 quand un miroir est posé, −1 au renvoi. */
  const ANG = 1.05, OMEGA = [0.45, 0.6, 0.75], TERNI = 7;
  PF.module('miroir', {
    cree(e, W, o) {
      e.cx0 = e.x + T / 2; e.cx1 = e.cx0 + (o.vers || 4) * T; e.sol = e.y + T; e.n = o.n || 1;
      this.repos(e); this.boite(e);
    },
    repos(e) { Object.assign(e, { cx: e.cx0, etat: 'repos', terni: 0, ancre: true, lourd: true, ennemi: false }); },
    boite(e) { e.x = e.cx - 8; e.y = e.sol - 60; e.w = 16; e.h = 60; e.ax = e.cx; e.ay = e.sol - 64; },
    tirer(e, W, p) {
      if (e.etat !== 'repos') return;
      if (Math.sign(p.x + p.w / 2 - e.cx) !== Math.sign(e.cx1 - e.cx0)) { M2.ev(W, 'son', { n: 'm2Clonk' }); return; } // on tire vers soi
      e.etat = 'glisse'; M2.ev(W, 'son', { n: 'm2Rail' });
    },
    maj(e, W, dt) {
      if (e.etat === 'glisse') {
        const d = e.cx1 - e.cx, s = Math.sign(d) * 150 * dt;
        if (Math.abs(s) >= Math.abs(d)) { e.cx = e.cx1; e.etat = 'place'; M2.ev(W, 'son', { n: 'm2Clonk' }); } else e.cx += s;
        this.boite(e);
      }
      if (e.terni > 0) e.terni = Math.max(0, e.terni - dt);
      e.ennemi = e.terni > 0; // seul un miroir terni est une cible pour l'arc (il le nettoie)
    },
    touche(e, W) { if (e.terni <= 0) return false; e.terni = 0; M2.ev(W, 'nettoie', { x: e.cx, y: e.sol - 30 }); return true; },
    dessin(ctx, e, R) {
      const W = R.W, oe = W.ents.find(o => o.type === 'oeil');
      ctx.strokeStyle = '#5a5f80'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(Math.min(e.cx0, e.cx1) - 10, e.sol - 2); ctx.lineTo(Math.max(e.cx0, e.cx1) + 10, e.sol - 2); ctx.stroke(); // rail
      ctx.fillStyle = '#3a3d57'; for (const x of [e.cx0, e.cx1]) ctx.fillRect(x - 3, e.sol - 6, 6, 6);
      if (e.etat === 'casse') { ctx.fillStyle = 'rgba(232,230,245,.5)'; for (let i = 0; i < 6; i++) ctx.fillRect(e.cx - 14 + i * 5, e.sol - 4 - (i % 2) * 2, 3, 2); return; }
      ctx.fillStyle = '#2a2d40'; D.rr(ctx, e.cx - 10, e.sol - 12, 20, 10, 3); ctx.fill(); ctx.fillRect(e.cx - 2, e.sol - 34, 4, 24);
      const a = oe ? Math.atan2(oe.ey - (e.sol - 34), oe.ex - e.cx) : -Math.PI / 2; // la face regarde l'Œil
      ctx.save(); ctx.translate(e.cx, e.sol - 34); ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = '#5a5f80'; ctx.fillRect(-15, -4, 30, 8);
      ctx.fillStyle = e.etat === 'place' ? NACRE : '#a9a3d8'; ctx.fillRect(-13, -6, 26, 4);
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(-11 + ((R.t * 12) % 22), -6, 2, 4);
      ctx.restore();
      if (e.terni > 0) { ctx.fillStyle = `rgba(110,100,120,${0.5 + 0.4 * e.terni / TERNI})`; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(e.cx - 12 + i * 4, e.sol - 34 + Math.sin(R.t * 2 + i) * 4, 5, 0, TAU); ctx.fill(); } }
      ctx.strokeStyle = NACRE; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.ax, e.ay, 6, 0, TAU); ctx.stroke(); // anneau du grappin
    },
    lumiere(ctx, e, R) { if (e.etat === 'casse') return; D.halo(ctx, e.ax, e.ay, 18, LAV, 0.3); if (e.etat === 'place' && e.terni <= 0) D.halo(ctx, e.cx, e.sol - 34, 30, NACRE, 0.25 + 0.15 * Math.sin(R.t * 5)); }
  });

  PF.module('oeil', {
    cree(e, W, o) {
      e.ex = e.x + T / 2; e.ey = e.y + T / 2; e.w = 72; e.h = 72; e.x = e.ex - 36; e.y = e.ey - 36;
      e.ax0 = o.arene[0] * T; e.ax1 = (o.arene[1] + 1) * T; e.boss = true; e.pvMax = 6;
      this.zero(e);
    },
    zero(e) { Object.assign(e, { met: null, etat: 'dort', t: 0, phase: 1, touches: 0, pv: 6, tau: 0, ang: ANG, chauffe: 0, ray: null, reflet: null }); },
    lancer(W, e) { // le rayon : depuis l'Œil, jusqu'au premier miroir, au joueur ou à la roche
      const dx = Math.sin(e.ang), dy = Math.cos(e.ang), p = W.p, ms = W.ents.filter(m => m.type === 'miroir' && m.etat !== 'casse');
      let x = e.ex + dx * 34, y = e.ey + dy * 34;
      for (let i = 0; i < 200; i++) {
        x += dx * 4; y += dy * 4;
        for (const m of ms) if (x > m.cx - 9 && x < m.cx + 9 && y > m.sol - 52 && y < m.sol - 4) return { x, y, quoi: 'miroir', m };
        if (p.mort <= 0 && x > p.x - 2 && x < p.x + p.w + 2 && y > p.y - 2 && y < p.y + p.h + 2) return { x, y, quoi: 'joueur' };
        if (PF.solide(W, Math.floor(x / T), Math.floor(y / T))) return { x, y, quoi: 'roche' };
      }
      return { x, y, quoi: 'rien' };
    },
    phase(e, W) {
      e.etat = 'balaye'; e.tau = 0; e.chauffe = 1.3; e.ang = ANG;
      if (e.phase > 1) { // une nuée ternit un des miroirs restants
        const m = W.ents.filter(o => o.type === 'miroir' && o.etat !== 'casse').sort((a, b) => a.n - b.n)[0];
        if (m) { m.terni = TERNI; M2.ev(W, 'ternit', { x: m.cx, y: m.sol - 34 }); }
      }
      M2.ev(W, 'phase', { n: e.phase });
    },
    maj(e, W, dt) {
      const p = W.p, pcx = p.x + p.w / 2;
      if (e.reflet) { e.reflet.t -= dt; if (e.reflet.t <= 0) e.reflet = null; }
      switch (e.etat) {
        case 'dort':
          if (p.mort <= 0 && pcx > e.ax0 + 3 * T && pcx < e.ax1 && p.y > e.ey) {
            e.etat = 'reveil'; e.t = 1.6;
            W.arene = { x0: e.ax0, x1: e.ax1, y: p.y + p.h };
            PF.grilles(W, 'entree', 'fermer');
            M2.ev(W, 'oeilReveil', { x: e.ex, y: e.ey });
          }
          return;
        case 'reveil': e.t -= dt; if (e.t <= 0) this.phase(e, W); break;
        case 'balaye': {
          e.tau += dt; if (e.chauffe > 0) e.chauffe -= dt;
          // test Confins 1 (boss trop facile) : pendant qu'il balaie, l'Œil fait tomber des météorites sur Muski (ombre 1,5 s avant)
          e.met = (e.met == null ? 1.2 : e.met) - dt;
          if (e.met <= 0) {
            // test Confins 2 (« 5 fois plus de météorites, trop simple ») : 5 fois plus souvent ; une sur trois vise Muski, les autres tombent n'importe où dans l'arène
            e.met = [0.48, 0.38, 0.3][e.phase - 1] || 0.3; e.nm = (e.nm || 0) + 1;
            const h = hash(e.nm * 13 + 5), vise = e.nm % 3 === 0;
            const mx = Math.max(e.ax0 + T * 1.5, Math.min(e.ax1 - T * 1.5, vise ? pcx + p.vx * 1.1 + (h - 0.5) * 3 * T : e.ax0 + T * 1.5 + hash(e.nm * 7 + 1) * (e.ax1 - e.ax0 - 3 * T)));
            const col = Math.floor(mx / T); let cy = Math.floor(e.ey / T) + 2; while (cy < W.s.rows && !PF.solide(W, col, cy) && !PF.solideSous(W, mx, cy * T + 1)) cy++;
            if (cy < W.s.rows) { PF.ajoute(W, 'meteore', { _px: true, x: mx - 24, y: cy * T - 420, w: 48, h: 420, cx: mx, sol: cy * T, t: 1.5, ephemere: true, dirx: h < 0.5 ? -1 : 1 }); if (vise) M2.ev(W, 'son', { n: 'm2Ombre', x: mx, y: cy * T }); }
          }
          e.ang = ANG * Math.cos(OMEGA[e.phase - 1] * e.tau);
          const r = this.lancer(W, e); e.ray = { x: r.x, y: r.y };
          if (e.chauffe > 0) break; // le rayon se charge : il ne fait encore rien
          if (r.quoi === 'joueur') PF.blesser(W, r.x);
          else if (r.quoi === 'miroir' && r.m.etat === 'place' && r.m.terni <= 0) {
            e.touches++; r.m.etat = 'casse'; r.m.ancre = false; e.etat = 'touche'; e.t = 2; e.reflet = { x: r.x, y: r.y, t: 0.9 }; e.ray = null;
            M2.ev(W, 'reflet', { x: r.x, y: r.y, ex: e.ex, ey: e.ey, n: e.touches });
          }
          break;
        }
        case 'touche':
          e.t -= dt;
          if (e.t <= 0) { if (e.touches >= 3) { e.etat = 'meurt'; e.t = 2.2; W.st.ennemis++; } else { e.phase++; this.phase(e, W); } }
          break;
        case 'meurt':
          e.t -= dt;
          if (W.n % 14 === 0) M2.ev(W, 'eclatOeil', { x: e.ex + (hash(W.n) - 0.5) * 60, y: e.ey + (hash(W.n + 1) - 0.5) * 60 });
          if (e.t <= 0) {
            e.mort = true; W.arene = null;
            PF.grilles(W, 'entree', 'ouvrir'); PF.grilles(W, 'sortie', 'ouvrir');
            M2.ev(W, 'oeilVaincu', { x: e.ex, y: e.ey });
          }
          break;
      }
      /* e.pv : score du robot (6 → 0). −1 par miroir posé, −1 par renvoi, plus une petite part « guide » (0 à 0,9) :
         tant qu'aucun miroir n'est posé, la distance de Muski à l'endroit d'où l'on tire le miroir libre le plus proche. */
      const ms = W.ents.filter(m => m.type === 'miroir'), poses = ms.some(m => m.etat === 'place' || m.etat === 'glisse');
      let guide = 0;
      if (!poses && e.etat !== 'dort') {
        let dm = 40 * T;
        for (const m of ms) if (m.etat === 'repos') dm = Math.min(dm, Math.hypot(pcx - (m.cx0 + Math.sign(m.cx1 - m.cx0) * 3.5 * T), p.y + p.h - m.sol));
        guide = 0.9 * Math.min(1, dm / (40 * T));
      }
      e.pv = e.etat === 'meurt' ? 0 : 2 * (3 - e.touches) - (poses ? 1 : 0) + guide;
    },
    reapparition(e, W) { // Muski est revenu à la borne : tout recommence (miroirs rentrés, phase 1)
      if (e.mort || e.etat === 'dort') return;
      this.zero(e); W.arene = null; PF.grilles(W, 'entree', 'ouvrir');
      W.ents.forEach(m => { if (m.type === 'miroir') { PF.MOD.miroir.repos(m); PF.MOD.miroir.boite(m); } });
      M2.ev(W, 'oeilReset');
    },
    dessin(ctx, e, R) {
      const x = e.ex, y = e.ey, et = e.etat, eveil = et !== 'dort', hit = et === 'touche' && Math.floor(R.t * 16) % 2;
      ctx.strokeStyle = '#3a3d57'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x - 60, y - 140); ctx.lineTo(x - 20, y - 20); ctx.moveTo(x + 60, y - 140); ctx.lineTo(x + 20, y - 20); ctx.stroke(); // portique
      ctx.save(); ctx.translate(x, y); ctx.rotate(eveil && e.ray ? e.ang * 0.6 : 0);
      ctx.fillStyle = hit ? '#ffffff' : '#2a2d40'; D.rr(ctx, -26, -44, 52, 50, 8); ctx.fill(); // tube du télescope
      ctx.fillStyle = '#5a5f80'; ctx.fillRect(-26, -30, 52, 5); ctx.fillRect(-26, -14, 52, 5);
      ctx.fillStyle = '#161827'; ctx.beginPath(); ctx.arc(0, 8, 24, 0, TAU); ctx.fill();
      const iris = et === 'meurt' ? '#5a5470' : !eveil ? '#4a4280' : e.chauffe > 0 ? C.ambre : '#ff8a8a';
      ctx.fillStyle = iris; ctx.beginPath(); ctx.arc(0, 10, eveil ? 13 : 9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 12, eveil ? 5 : 2, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-14, -2, 8, 3);
      for (let i = 0; i < 3 - e.touches; i++) { ctx.fillStyle = LAV; ctx.fillRect(-12 + i * 9, -40, 6, 4); } // voyants : phases restantes
      if (e.touches > 0) { ctx.strokeStyle = 'rgba(232,230,245,.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < e.touches; i++) { ctx.moveTo(-6 + i * 6, -4); ctx.lineTo(4 - i * 4, 20); ctx.lineTo(-4 + i * 7, 28); } ctx.stroke(); }
      ctx.restore();
    },
    lumiere(ctx, e, R) {
      const x = e.ex, y = e.ey;
      if (e.etat !== 'dort' && e.etat !== 'meurt') D.halo(ctx, x, y + 10, 60, e.chauffe > 0 ? C.ambre : '#ff8a8a', 0.35);
      if (e.etat === 'balaye' && e.ray) {
        const x0 = x + Math.sin(e.ang) * 30, y0 = y + Math.cos(e.ang) * 30;
        if (e.chauffe > 0) { ctx.strokeStyle = `rgba(255,181,71,${0.25 + 0.25 * Math.sin(R.t * 30)})`; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(e.ray.x, e.ray.y); ctx.stroke(); ctx.setLineDash([]); }
        else {
          ctx.strokeStyle = 'rgba(255,120,120,.25)'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(e.ray.x, e.ray.y); ctx.stroke();
          ctx.strokeStyle = '#ffe0e0'; ctx.lineWidth = 3; ctx.stroke();
          D.halo(ctx, e.ray.x, e.ray.y, 26, '#ff8a8a', 0.7);
        }
      }
      if (e.reflet) { // le rayon renvoyé par le miroir
        const k = e.reflet.t / 0.9;
        ctx.strokeStyle = `rgba(232,230,245,${k})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(e.reflet.x, e.reflet.y); ctx.lineTo(x, y + 10); ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${k})`; ctx.lineWidth = 2; ctx.stroke();
        D.halo(ctx, x, y + 10, 90, NACRE, 0.6 * k);
      }
    }
  });

  /* ---------- décors propres à Opaline (ajoutés à PF.DECOR) ---------- */
  PF.DECOR.opalineTelescope = (ctx, x, y, R, e) => { // télescope de l'Aube en chantier (grand décor, derrière)
    const s = e.taille || 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#1b1d2e'; D.poly(ctx, [[-50, 0], [-30, -70], [30, -70], [50, 0]]); ctx.fill();
    ctx.save(); ctx.translate(0, -80); ctx.rotate(-0.6); ctx.fillStyle = '#22253a'; D.rr(ctx, -22, -120, 44, 130, 6); ctx.fill();
    ctx.fillStyle = '#2f3350'; ctx.fillRect(-22, -100, 44, 6); ctx.fillRect(-22, -60, 44, 6);
    ctx.fillStyle = '#0e1020'; ctx.beginPath(); ctx.ellipse(0, -120, 22, 6, 0, 0, TAU); ctx.fill(); ctx.restore();
    ctx.strokeStyle = '#2f3350'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(-60, -150); ctx.lineTo(20, -150); ctx.moveTo(-60, -120); ctx.lineTo(-30, -150); ctx.stroke(); // grue
    const on = Math.sin(R.t * 2 + x) > 0.3; ctx.fillStyle = on ? LAV : '#3a3460'; ctx.fillRect(18, -154, 4, 4);
    ctx.restore();
  };
  PF.DECOR.opalineEclats = (ctx, x, y, R, e) => { // éclats de verre nacré plantés dans le sol
    const s = e.taille || 1, g = 0.5 + 0.5 * Math.sin(R.t * 1.3 + x * 0.02);
    [[-12, 0.6, -0.4], [0, 1, 0.1], [10, 0.7, 0.5]].forEach(([dx, h, a], i) => {
      ctx.save(); ctx.translate(x + dx * s, y); ctx.rotate(a); ctx.fillStyle = i % 2 ? '#8f88c8' : '#c9c2f2'; ctx.globalAlpha = 0.75 + 0.2 * g;
      D.poly(ctx, [[-4 * s, 0], [0, -34 * h * s], [4 * s, 0]]); ctx.fill(); ctx.restore();
    });
    ctx.globalAlpha = 1;
  };

  /* ---------- le fond d'Opaline : Garock énorme au ciel, cratères en arcs, télescope ; étoiles fixes, pas de brume ---------- */
  const rng = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(4242);
  const CRAT1 = [], CRAT2 = [], FIXES = [];
  for (let x = 0; x < 2400; x += 140 + rng() * 220) CRAT1.push([x, 60 + rng() * 120]);
  for (let x = 0; x < 1800; x += 200 + rng() * 260) CRAT2.push([x, 90 + rng() * 140]);
  for (let i = 0; i < 90; i++) FIXES.push([rng(), rng() * 0.55, rng() < 0.15 ? 2 : 1]);
  function fond(ctx, o) {
    const { W, R, w, h, cx, cy, s, ox, oy } = o;
    // vider la file d'effets de M2 (sons, bandeaux, particules)
    if (W.m2ev && W.m2ev.length) { const Lq = W.m2ev; W.m2ev = []; for (const q of Lq) effet(q, W, R); }
    ctx.fillStyle = '#ffffff'; for (const [ex, ey, r] of FIXES) { ctx.globalAlpha = r > 1 ? 0.8 : 0.45; ctx.fillRect(ex * w, ey * h, r, r); } // étoiles fixes (pas d'air, elles ne scintillent pas)
    ctx.globalAlpha = 1;
    if (F.beau && F.B.fondConfins('M2', ctx, o)) return;
    // Garock, énorme
    const gx = w * 0.7 - ox * 1.5, gy = h * 0.32 - oy, gr = Math.min(w, h) * 0.34;
    ctx.fillStyle = '#7a4a34'; ctx.beginPath(); ctx.arc(gx, gy, gr, 0, TAU); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(gx, gy, gr, 0, TAU); ctx.clip();
    for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? 'rgba(165,96,58,.55)' : 'rgba(60,30,24,.35)'; ctx.fillRect(gx - gr, gy - gr + i * gr / 4 + Math.sin(i) * 8, gr * 2, gr * 0.12); }
    ctx.fillStyle = 'rgba(46,214,140,.25)'; ctx.beginPath(); ctx.arc(gx - gr * 0.3, gy + gr * 0.15, gr * 0.05, 0, TAU); ctx.fill(); // la base, minuscule
    ctx.fillStyle = 'rgba(5,6,14,.6)'; ctx.beginPath(); ctx.arc(gx + gr * 0.45, gy - gr * 0.1, gr * 1.05, 0, TAU); ctx.fill();
    ctx.restore();
    D.halo(ctx, gx, gy, gr * 1.25, '#a5603a', 0.12);
    // plan lointain : cratères en arcs
    const b1 = h * 0.66 - cy * 0.05 * s, l1 = cx * 0.1 * s, sc1 = s * 0.5;
    ctx.fillStyle = '#1a1b30'; ctx.fillRect(0, b1, w, h - b1);
    const per1 = 2400 * sc1, r1 = Math.floor(l1 / per1) - 1;
    for (let rep = r1; rep < r1 + 3; rep++) for (const [x, r] of CRAT1) {
      const X = x * sc1 + rep * per1 - l1, R1 = r * sc1 * 1.4; if (X < -R1 || X > w + R1) continue;
      ctx.fillStyle = '#24263f'; ctx.beginPath(); ctx.ellipse(X, b1, R1, R1 * 0.3, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#121324'; ctx.beginPath(); ctx.ellipse(X, b1 + 2, R1 * 0.75, R1 * 0.12, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(195,184,255,.18)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(X, b1, R1, R1 * 0.3, 0, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
    }
    // le grand télescope, tout au loin
    const tx = ((w * 0.25 - l1 * 0.6) % (w * 1.6) + w * 1.6) % (w * 1.6) - w * 0.3;
    ctx.fillStyle = '#1e2036'; ctx.fillRect(tx - 6 * s, b1 - 70 * s, 12 * s, 70 * s); ctx.save(); ctx.translate(tx, b1 - 70 * s); ctx.rotate(-0.7); ctx.fillRect(-9 * s, -60 * s, 18 * s, 66 * s); ctx.restore();
    if (Math.sin(R.t * 1.5) > 0.6) { ctx.fillStyle = LAV; ctx.fillRect(tx - 1.5 * s, b1 - 74 * s, 3 * s, 3 * s); }
    // plan moyen : grands bords de cratères
    const b2 = h * 0.8 - cy * 0.2 * s * 0.4, l2 = cx * 0.3 * s, sc2 = s * 0.7, per2 = 1800 * sc2, r2 = Math.floor(l2 / per2) - 1;
    ctx.fillStyle = '#20213a'; ctx.fillRect(0, b2, w, h - b2);
    for (let rep = r2; rep < r2 + 3; rep++) for (const [x, r] of CRAT2) {
      const X = x * sc2 + rep * per2 - l2, R2 = r * sc2 * 1.3; if (X < -R2 || X > w + R2) continue;
      ctx.fillStyle = '#2b2d4a'; ctx.beginPath(); ctx.ellipse(X, b2, R2, R2 * 0.35, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#17182b'; ctx.beginPath(); ctx.ellipse(X, b2 + 3, R2 * 0.7, R2 * 0.14, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(232,230,245,.16)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(X, b2, R2, R2 * 0.35, 0, Math.PI * 1.05, Math.PI * 1.45); ctx.stroke();
    }
  }
  function effet(q, W, R) {
    const p = W.p, loin = q.x != null && Math.hypot(q.x - p.x, (q.y || p.y) - p.y) > 22 * T; // pas d'air : on n'entend que ce qui est proche
    switch (q.k) {
      case 'son': if (!loin && R.son) PF.son(q.n); break;
      case 'anneau': R.anneau(q.x, q.y, NACRE, 26); break;
      case 'impact': if (!loin && R.son) PF.son('m2Impact'); R.gerbe(q.x, q.y - 4, 14, '#8a8296', 200, 500); R.anneau(q.x, q.y - 4, LAV, 40); if (!loin) R.shake = Math.max(R.shake, 4); break;
      case 'oeilReveil': PF.son('m2Oeil'); PF.musique('oeil1'); R.shake = 9; R.bandeau('L’ŒIL DU CRATÈRE', 'Tire les miroirs dans son rayon avec le grappin.', { c: LAV, place: 'haut', d: 3.8, grand: true }); break;
      case 'phase': if (q.n > 1) PF.musique('oeil' + q.n); break;
      case 'ternit': PF.son('m2Ternit'); R.gerbe(q.x, q.y, 16, '#8a8296', 120, 60); R.bandeau('Une nuée ternit un miroir', 'Attends qu’elle retombe, ou nettoie-le à l’arc.', { c: '#a9a3d8', place: 'bas', d: 2.8 }); break;
      case 'nettoie': PF.son('m2Accroche'); R.gerbe(q.x, q.y, 12, NACRE, 160, 100); break;
      case 'reflet': PF.son('m2Reflet'); PF.son('pfBossTouche'); R.shake = 10; R.flash = 0.5; R.flashC = '232,230,245'; R.gerbe(q.ex, q.ey + 10, 30, NACRE, 300, 0); R.gerbe(q.x, q.y, 18, LAV, 200, 300); break;
      case 'eclatOeil': R.gerbe(q.x, q.y, 6, hash(W.n) < 0.5 ? LAV : NACRE, 180); R.shake = Math.max(R.shake, 3); break;
      case 'oeilVaincu': PF.son('pfVictoire'); PF.musique(W.s.def.musique); R.shake = 12; R.flash = 0.6; R.flashC = '232,230,245'; R.gerbe(q.x, q.y, 60, LAV, 380); R.bandeau('L’Œil se ferme', 'Le cratère retombe dans le silence. La balise est juste derrière.', { c: C.vert, place: 'haut', d: 3.2 }); break;
      case 'oeilReset': PF.musique(W.s.def.musique); break;
    }
  }

  /* Salle d'essai d'Opaline (?scenario=confins-m2-pouvoir) : la salle commune d'ecrans.js, plus trois anneaux
     (au-dessus du trou, du mur et de la passerelle) pour essayer le grappin. Seulement pour le niveau de M2. */
  const salleCommune = PF.salleEssai;
  PF.salleEssai = def => {
    const d = salleCommune(def);
    if (def && def.monde === 'M2') d.sections = d.sections.map(s => Object.assign({}, s, { objets: (s.objets || []).concat([{ type: 'anneau', x: 37 + (d.essaiDecalage || 0), y: 7 }, { type: 'anneau', x: 47 + (d.essaiDecalage || 0), y: 4 }, { type: 'anneau', x: 53 + (d.essaiDecalage || 0), y: 3 }, { type: 'aideGrappin', x: 30 + (d.essaiDecalage || 0), y: 12 }]) }));
    return d;
  };

  /* ========== Le niveau ========== */
  /* Les grilles sont dessinées par rectangles (plus sûr que de compter les caractères) :
     grille(largeur, hauteur, [[caractère, x0, y0, x1, y1], …]) remplit chaque rectangle (x1, y1 inclus) ; légende de niveaux/faille.js. */
  function grille(w, h, ops) {
    const g = Array.from({ length: h }, () => Array(w).fill('.'));
    for (const [c, x0, y0, x1 = x0, y1 = y0] of ops) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c;
    return g.map(r => r.join(''));
  }
  const H = 20;

  PF.niveau({
    id: 'mer-de-verre',
    renfort: { type: 'bondisseur', n: 2 }, // test Confins 1 : plus d'ennemis (monde.js, renfort)
    nom: 'La Mer de verre',
    resume: 'La lune sans air de Garock : une plaine de verre, un télescope de l’Aube réveillé, des pierres qui tombent du ciel.',
    monde: 'M2',
    test: {
      boss: { x: 476, y: 15, pouvoir: 'grappin' },  // ?scenario=confins-m2-boss : devant l'arène, grappin en main
      route: [                                        // points de passage du robot (outils/bot-plateforme.js), colonnes et lignes de la grande grille
        { x: 15, y: 15 }, { x: 24, y: 10 }, { x: 34, y: 10 }, { x: 44, y: 10 }, { x: 50, y: 15 }, { x: 53, y: 10 }, { x: 62, y: 15 }, { x: 74, y: 15 }, { x: 84, y: 15 }, { x: 90, y: 15, n: 'borne 1' },
        { x: 100, y: 15, n: 'grappin' }, { x: 104, y: 15 }, { x: 121, y: 15, n: 'fossé' }, { x: 132, y: 15 }, { x: 136, y: 5, n: 'falaise' }, { x: 145, y: 5 }, { x: 163, y: 11, n: 'deux anneaux' }, { x: 175, y: 11 }, { x: 190, y: 11 }, { x: 200, y: 11, n: 'borne 2' },
        { x: 215, y: 15 }, { x: 244, y: 13 }, { x: 258, y: 13 }, { x: 277, y: 15 }, { x: 280, y: 15, n: 'borne 3' }, { x: 290, y: 10 }, { x: 300, y: 15 },
        { x: 318, y: 15 }, { x: 336, y: 15 }, { x: 356, y: 15, n: 'borne 4' }, { x: 370, y: 15 }, { x: 386, y: 15 }, { x: 401, y: 15 },
        { x: 420, y: 15, n: '2e fossé' }, { x: 436, y: 15 }, { x: 452, y: 15 }, { x: 466, y: 15 },
        { x: 474, y: 15, n: 'borne 5' }, { x: 485, y: 15, n: 'arène' }, { boss: true, n: 'Œil' }, { x: 526, y: 15, n: 'balise' }
      ]
    },
    tempsObjectif: 145, // 2:25, demandé au test V1    // ★ sous ce temps. Robot (outils/bot-plateforme.js, grappin seul) : 111,28 s sans dégât, Œil compris (test Confins 2 : 5 fois plus de météorites) → × 1,5 = 166,9 → 165 s
    musique: 'opaline-mer',
    replique: 'Ici, même mes pas ne font pas de bruit.',
    physique: { gravite: 0.4, reglages: { saut: 630, run: 210, runVite: 360, decAir: 380 } }, // 1,6 m/s² « adoucie » : sauts ≈ 1,8 × Garock, chute lente
    palette: {
      ciel: ['#05060c', '#0d0e1d', '#1c1d33'], lointain: '#1a1b30', moyen: '#20213a', brume: 'rgba(0,0,0,0)',
      roche: ['#34354f', '#303149'], rocheBord: ['#c9c2f2', '#8a80c8'], herbe: '#e8e6f5', cristal: ['#5cc8f0', '#e8e6f5'],
      metal: ['#2a2d40', '#1d1f2e', '#5a5f80']
    },
    blindage: { plaque: '#c9ced6', ombre: '#7d8593', reflet: 'rgba(255,255,255,.6)', rivet: '#4a505c' }, // titane
    fond,
    couleurDepart: 1,
    sections: [
      { // 1 · apprendre la gravité faible : grands sauts lents, bondisseurs. Éclat 1 : en haut de l'aiguille de verre.
        nom: 'La Plaine de verre', decalage: 0, largeur: 96,
        lignes: grille(96, H, [
          ['#', 0, 0, 1, 19], ['#', 2, 16, 34, 19], ['#', 21, 11, 34, 15],
          ['#', 42, 11, 47, 19], ['#', 48, 16, 95, 19], ['#', 52, 11, 53, 15], ['-', 57, 6, 60, 6], ['1', 59, 5],
          ['^', 76, 15, 81, 15],
          ['@', 4, 15], ['B', 30, 10], ['B', 66, 15], ['B', 71, 15], ['P', 90, 15]
        ]),
        objets: [
          { type: 'm2ciel', x: 0, y: 0 },
          { type: 'panneau', icone: 'marcher', x: 7, y: 15 },
          { type: 'panneau', icone: 'sauter', x: 13, y: 15 },
          { type: 'panneau', icone: 'sauterHaut', x: 18, y: 15 },
          { type: 'panneau', icone: 'ecraser', x: 26, y: 10 },
          { type: 'panneau', icone: 'danger', x: 74, y: 15 },
          { type: 'decor', quoi: 'opalineEclats', x: 10, y: 15 },
          { type: 'decor', quoi: 'carcasse', x: 44, y: 10, angle: 0.5, nom: 'AUBE·23' },
          { type: 'decor', quoi: 'opalineEclats', x: 63, y: 15, taille: 1.3 },
          { type: 'decor', quoi: 'opalineTelescope', x: 86, y: 15, taille: 0.8 }
        ]
      },
      { // 2 · le grappin : un fossé de 15 tuiles, un satellite, une falaise, deux anneaux au-dessus du vide.
        // Éclat 2 : dans une cage de satellites blindés (on ne peut pas les écraser) : il faut l'arc à souder (socle sur la passerelle).
        nom: 'Le Chantier du télescope', decalage: 0, largeur: 112,
        lignes: grille(112, H, [
          ['#', 0, 16, 8, 19], ['g', 4, 15], ['h', 16, 10],
          ['#', 24, 16, 37, 19], ['#', 30, 13, 31, 15], ['#', 38, 6, 49, 19], ['h', 37, 3], ['B', 44, 5],
          ['h', 54, 4], ['h', 60, 4],
          ['#', 65, 12, 111, 19], ['-', 68, 8, 73, 8], ['A', 69, 7], ['g', 72, 7], ['2', 82, 8],
          ['B', 90, 11], ['P', 104, 11]
        ]),
        objets: [
          { type: 'aideGrappin', x: 7, y: 15 },
          { type: 'satellite', x: 30, y: 13, dx: 0.5, r: 2.4, v: 1.5 },
          ...[0, 1, 2, 3, 4].map(k => ({ type: 'satellite', x: 82, y: 8, r: 0.95, v: 2.6, phase: TAU * k / 5, blinde: true })), // la cage : cinq satellites blindés
          { type: 'panneau', icone: 'tirer', x: 66, y: 11 },
          { type: 'decor', quoi: 'opalineTelescope', x: 44, y: 5, taille: 1.2 },
          { type: 'decor', quoi: 'pylone', x: 26, y: 15 },
          { type: 'decor', quoi: 'opalineEclats', x: 96, y: 11 }
        ]
      },
      { // 3 · le terminateur : la nuit avance depuis la gauche ; les nuées s'éveillent quand elle les touche.
        // Éclat 3 : derrière la fausse roche du bloc de verre.
        nom: 'Le Terminateur', decalage: 0, largeur: 100,
        lignes: grille(100, H, [
          ['#', 0, 16, 20, 19], ['h', 27, 10],
          ['#', 34, 14, 52, 19], ['h', 57, 8], ['h', 62, 8],
          ['#', 67, 16, 99, 19], ['#', 80, 11, 88, 15], ['x', 80, 15, 81, 15], ['3', 82, 15],
          ['E', 45, 10], ['E', 75, 12], ['E', 93, 12], ['B', 40, 13], ['P', 72, 15]
        ]),
        objets: [
          { type: 'nuit', x: 0, l: 100, avance: 30 },
          { type: 'decor', quoi: 'opalineEclats', x: 6, y: 15 },
          { type: 'decor', quoi: 'carcasse', x: 92, y: 15, angle: -0.6, nom: 'AUBE·31' }
        ]
      },
      { // 4 · la pluie de météorites : l'ombre au sol, 1,5 s avant ; les toits de verre protègent.
        // test Confins 1 : « un peu court, trop simple » → 64 colonnes de plus (un 2e fossé à l'anneau, trois toits) et 2,5 × plus de pierres
        nom: 'La Pluie de météorites', decalage: 0, largeur: 160,
        lignes: grille(160, H, [
          ['#', 0, 16, 30, 19], ['#', 12, 12, 16, 12], ['h', 38, 9],
          ['#', 46, 16, 95, 19], ['#', 56, 12, 60, 12], ['#', 72, 12, 76, 12],
          ['h', 101, 9], ['#', 107, 16, 159, 19], ['#', 116, 12, 120, 12], ['#', 133, 12, 137, 12], ['#', 149, 12, 153, 12],
          ['B', 52, 15], ['B', 66, 15], ['B', 84, 15], ['P', 48, 15], ['P', 112, 15], ['B', 125, 15], ['B', 142, 15], ['j', 128, 8]
        ]),
        objets: [
          { type: 'meteores', x: 2, l: 156, periode: 0.64 },
          { type: 'panneau', icone: 'danger', x: 5, y: 15 },
          { type: 'decor', quoi: 'opalineEclats', x: 22, y: 15, taille: 1.2 },
          { type: 'decor', quoi: 'opalineEclats', x: 80, y: 15 },
          { type: 'decor', quoi: 'opalineEclats', x: 131, y: 15, taille: 0.9 },
          { type: 'decor', quoi: 'carcasse', x: 156, y: 15, angle: 0.4 }
        ]
      },
      { // 5 · le cratère de l'Œil (nuit) : trois toits de verre, trois miroirs sur rails, l'Œil au-dessus.
        nom: 'Le Cratère de l’Œil', decalage: 0, largeur: 64,
        lignes: grille(64, H, [
          ['#', 0, 16, 63, 19], ['#', 12, 0, 12, 11], ['#', 51, 0, 51, 11],
          ['#', 13, 12, 21, 12], ['#', 29, 13, 34, 13], ['#', 42, 12, 50, 12],
          ['P', 6, 15], ['G', 58, 15]
        ]),
        objets: [
          { type: 'nuit', x: 0, l: 64 },
          { type: 'grille', role: 'entree', x: 12, y: 12, h: 4 },
          { type: 'grille', role: 'sortie', x: 51, y: 12, h: 4 },
          { type: 'oeil', x: 31, y: 3, arene: [13, 50] },
          { type: 'miroir', x: 16, y: 15, vers: 6, n: 1 },
          { type: 'miroir', x: 47, y: 15, vers: -6, n: 2 },
          { type: 'miroir', x: 31, y: 15, vers: 6, n: 3 },
          { type: 'decor', quoi: 'opalineEclats', x: 3, y: 15 },
          { type: 'decor', quoi: 'opalineEclats', x: 61, y: 15, taille: 1.3 }
        ]
      }
    ]
  });
})(window.F);
