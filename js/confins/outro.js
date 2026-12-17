/* Fuski · Les Confins · outro (lot L7) : jouée la première fois que le Brouillon (M7) est fini, revue par
   « Revoir l'outro » dans la fiche de M7. Environ 48 s, passable (tenir Échap, Espace ou Entrée) après 2 s.

   0–7 s      la feuille de l'Autre Muski se plie en fusée de papier ; Muski arrive en courant et saute dedans
   7–24,5 s   la fusée traverse les sept mondes à l'envers (M7 → M1) : chaque balise se rallume à son passage
   24,5–29 s  elle plonge dans la Faille de l'Aube et se plante près de la balise ; le Signal se tait
   29–36 s    Muski, à côté : « Bon. Je crois que c'est réparé. »
   36–40 s    la lumière bleue de la balise s'enfonce vers les galeries
   40–44 s    petit indice (sans l'annonce) : « Tiens… on dirait que ça rafraîchit, en dessous. »
   44–48 s    titre « LES CONFINS », fondu, retour à la carte où les sept points brillent
   À la fin (même passée) : sauvegarde.outroVue et sauvegarde.bonusFroid (seul le petit indice y fait allusion).
   L'ANNONCE (une seule fois, seulement si les 7 niveaux ont ★★★) : ajoutée à l'outro, ou jouée seule (PF.ANNONCE) quand
   les 21 étoiles arrivent après l'outro. Muski la dit ; ensuite, seul un flocon sur le point de M7 s'en souvient.

   Tout le film est dessiné par un seul module (« outroFilm ») sur une petite scène de la Faille : la séquence
   (PF.Sequence) pilote la caméra, les répliques et le titre ; le module dessine la feuille, la fusée, les mondes. */
(function (F) {
  const PF = F.PF, T = PF.T, C = PF.COUL, D = PF.D, TAU = Math.PI * 2;
  const PAPIER = '#fffdf2', MINE = '#3a2c4a', CYAN = '#5cc8f0', GIVRE = '#bfe9ff';
  const hash = (a, b = 0) => { let h = (a | 0) * 374761393 + (b | 0) * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const ease = a => { a = Math.max(0, Math.min(1, a)); return a * a * (3 - 2 * a); };

  /* ---------- musique et sons ---------- */
  const S = F.Sfx;
  if (S && S.ajouteSon) {
    // douce, aiguë, sans graves : une boîte à musique qui a retrouvé le ton juste
    S.ajouteTheme('outroConfins', { root: 392, beat: 60 / 76 / 2, ch: [[0, 4, 7, 12], [-3, 0, 4, 9], [-7, -3, 0, 5], [-5, -1, 2, 7]], mel: [7, 9, 12, 11, 9, 7, 4, 7, 9, 5] });
    /* test Confins 1 (« trop plat ») : une vraie musique de fin, calée sur le film, en quatre moments, toujours sans graves.
       Le pas vaut 0,39 s ; tm = temps depuis le début de l'outro. */
    const MEL_VOL = [12, null, 14, 16, null, 19, 16, 14, 12, null, 9, 12, 14, null, null, null, 16, null, 19, 21, null, 19, 16, 14, 16, null, 12, 14, 12, null, null, null];
    const MEL_FIN = [19, null, null, 16, null, 14, 12, null, null, null, 14, 16, 12, null, null, null];
    if (S.themeJeu) S.themeJeu('outroConfins', m => {
      const tm = m.s * m.beat, h = m.h;
      if (tm < 7) { // le pliage : boîte à musique en arpèges, papier qui craque
        if (m.b % 2 === 0) m.bell(h(m.ch[(m.s >> 1) % m.ch.length] + 12), m.t, 0.028, m.out);
        if (m.b === 0) m.pad(m.ch.map(x => h(x)), m.t, 16 * m.beat, m.out);
        if (m.b % 8 === 6) m.tick(m.t, 0.02, 5000, m.out);
      } else if (tm < 24.5) { // la traversée : ostinato pincé, percussions légères, cuivre qui chante, ça monte de monde en monde
        const k = Math.min(1, (tm - 7) / 17.5), n = MEL_VOL[m.s % 32];
        m.pluck(h(m.ch[0] + (m.b % 4 === 2 ? 7 : 0)), m.t, 0.04 + 0.03 * k, m.out);
        if (m.b % 4 === 0) m.tick(m.t, 0.05 + 0.04 * k, 2600, m.out);
        if (m.b % 2 === 1) m.tick(m.t, 0.02 + 0.02 * k, 8000, m.out);
        if (m.b === 0) m.pad(m.ch.map(x => h(x)), m.t, 16 * m.beat, m.out);
        if (n != null) m.brass(h(n), m.t, m.beat * 1.6, 0.03 + 0.03 * k, m.out);
        if (m.b === 8) m.bell(h(m.ch[2] + 24), m.t, 0.03, m.out);
      } else if (tm < 29) { // la plongée : tout se suspend, une nappe qui gonfle, le vent
        if (m.b % 8 === 0) { m.pad(m.ch.map(x => h(x + 12)), m.t, 8 * m.beat, m.out); m.wind(m.t, 8 * m.beat, m.out); }
        if (m.b % 4 === 2) m.bell(h(m.mel[(m.s >> 2) % m.mel.length] + 12), m.t, 0.02, m.out);
      } else { // la fin : chaude et calme, flûte et cloches
        if (m.b === 0) m.pad(m.ch.map(x => h(x)), m.t, 16 * m.beat, m.out);
        const n = MEL_FIN[m.s % 16]; if (n != null) m.flute(h(n), m.t, m.beat * 2.6, 0.045, m.out);
        if (m.b % 4 === 0) m.bell(h(m.ch[(m.s >> 2) % m.ch.length] + 12), m.t, 0.022, m.out);
        if (m.b % 2 === 1 && m.R() < 0.35) m.soft(h(m.ch[m.b % m.ch.length] + 12), m.t, m.beat * 2, 0.02, 'sine', m.out);
      }
    });
    // bruitages ajoutés (test Confins 1)
    S.ajouteSon('oFusee', () => { S.noise({ a: 0.25, d: 1.1, v: 0.12, type: 'bandpass', f: 600, f2: 3200, q: 0.9 }); S.tone(330, { type: 'triangle', a: 0.2, d: 1, v: 0.04, glide: 2.2 }); });
    S.ajouteSon('oPasse', () => { S.noise({ a: 0.12, d: 0.5, v: 0.08, type: 'bandpass', f: 1800, f2: 700, q: 1.4 }); S.tone(1320, { type: 'sine', d: 0.25, v: 0.02, glide: 0.7 }); });
    S.ajouteSon('oEtincelle', () => S.tone(2600 + Math.random() * 1400, { type: 'sine', d: 0.12, v: 0.012 }));
    S.ajouteSon('oPlonge', () => { S.tone(1760, { type: 'sine', d: 1.6, v: 0.04, glide: 0.3 }); S.noise({ a: 0.3, d: 1.4, v: 0.08, type: 'bandpass', f: 2400, f2: 500, q: 1 }); });
    S.ajouteSon('oPli', () => { S.noise({ d: 0.12, v: 0.06, type: 'highpass', f: 3000 }); S.tone(1200, { type: 'triangle', d: 0.06, v: 0.02 }); });
    S.ajouteSon('oTitre', () => [784, 988, 1175, 1568].forEach((f, i) => S.tone(f, { type: 'triangle', t: i * 0.09, d: 1.6, v: 0.045 })));
    S.ajouteSon('oFroisse', () => { S.noise({ d: 0.35, v: 0.07, type: 'bandpass', f: 2800, q: 1.5 }); S.noise({ t: 0.3, d: 0.3, v: 0.06, type: 'bandpass', f: 3400, q: 2 }); });
    S.ajouteSon('oVol', () => S.noise({ d: 0.9, v: 0.06, type: 'bandpass', f: 900, f2: 2400, q: 1.2 }));
    S.ajouteSon('oBalise', () => [784, 1175, 1568].forEach((f, i) => S.tone(f, { type: 'triangle', t: i * 0.08, d: 0.4, v: 0.05 })));
    S.ajouteSon('oPlante', () => { S.noise({ d: 0.2, v: 0.09, f: 700 }); S.tone(660, { type: 'triangle', t: 0.05, d: 0.3, v: 0.05, glide: 0.8 }); });
    S.ajouteSon('oSilence', () => [1047, 880, 698].forEach((f, i) => S.tone(f, { type: 'sine', t: i * 0.25, d: 0.6, v: 0.04 })));
    S.ajouteSon('oDescente', () => { S.tone(1568, { type: 'sine', d: 2.2, v: 0.05, glide: 0.35 }); S.tone(2093, { type: 'triangle', t: 0.4, d: 1.6, v: 0.025, glide: 0.4 }); });
    S.ajouteSon('oGivre', () => [2093, 2637, 3136, 2637, 3520].forEach((f, i) => S.tone(f, { type: 'sine', t: i * 0.12, d: 0.5, v: 0.025 })));
  }

  /* ---------- le module qui dessine tout le film ---------- */
  const T_PLI = 7, T_VOL = 17.5, T_PLONGE = 4.5, T_FILM = T_PLI + T_VOL + T_PLONGE; // 29 s de film « dessiné »
  const NM = 7, PAR_MONDE = T_VOL / NM; // les sept mondes, du Brouillon à Garock
  PF.module('outroFilm', {
    cree(e, W) { e.x = 0; e.y = 0; e.w = W.s.W; e.h = W.s.H; e.calque = 1; e.t = 0; e.vues = {}; e.lumiere = -1; e.givre = -1; e.fx = 24.5 * T; e.fy = 13 * T; },
    maj(e, W, dt) {
      e.t += dt;
      const sons = W.oSons || (W.oSons = []);
      const une = (k, f) => { if (!e.vues[k]) { e.vues[k] = 1; sons.push(f); } };
      if (e.t > 1.2) une('pli', 'oFroisse'); if (e.t > 3) une('pli2', 'oFroisse');
      if (e.t > T_PLI - 0.6) une('vol', 'oVol');
      if (e.t > 5.1) une('hop', 'pfSaut');
      for (const tp of [2, 3.6, 4.4]) if (e.t > tp) une('plie' + tp, 'oPli');
      if (e.t > 5.9) une('fusee', 'oFusee');
      for (let k = 1; k < NM; k++) if (e.t > T_PLI + k * PAR_MONDE) une('passe' + k, 'oPasse');
      if (e.t > T_PLI && e.t < T_PLI + T_VOL && Math.floor(e.t / 0.55) !== e._etc) { e._etc = Math.floor(e.t / 0.55); sons.push('oEtincelle'); }
      if (e.t > T_PLI + T_VOL) une('plonge', 'oPlonge');
      for (let k = 0; k < NM; k++) if (e.t > T_PLI + (k + 0.55) * PAR_MONDE) une('b' + k, 'oBalise');
      if (e.t > T_PLI + T_VOL + 2.6) une('plante', 'oPlante');
      if (e.t > T_FILM - 0.8) une('silence', 'oSilence');
      if (e.lumiere >= 0) { e.lumiere += dt; if (e.lumiere > 0.05) une('descente', 'oDescente'); }
      if (e.givre >= 0) { e.givre += dt; if (e.givre > 0.1) une('givre', 'oGivre'); }
    },
    dessin(ctx, e, R) {
      const W = R.W;
      if (W.oSons && W.oSons.length) { W.oSons.forEach(s => PF.son(s)); W.oSons.length = 0; }
      // dans le monde : la balise de l'Aube, la fusée de papier plantée à côté, la lumière qui descend, le givre
      const bx = e.fx, by = e.fy;
      baliseAube(ctx, bx, by, R, e.t < T_FILM ? 1 : Math.max(0.45, 1 - (e.t - T_FILM) * 0.4), e.lumiere);
      if (e.t > T_PLI + T_VOL + 2.6) fusee(ctx, bx + 42, by - 16, 0.42, Math.PI - 0.55, R); // plantée nez dans le sol
      if (e.givre >= 0) givre(ctx, e, R);
      // à l'écran : le film dessiné, qui s'efface à la fin pour montrer Muski
      const a = e.t < T_FILM ? 1 : 1 - ease((e.t - T_FILM) / 1.4);
      if (a <= 0) return;
      ctx.save(); ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0); ctx.globalAlpha = a;
      const w = R.sw, h = R.sh;
      if (e.t < T_PLI) pli(ctx, w, h, e.t, R);
      else if (e.t < T_PLI + T_VOL) vol(ctx, w, h, e.t - T_PLI, R);
      else plonge(ctx, w, h, Math.min(T_PLONGE, e.t - T_PLI - T_VOL), R);
      ctx.restore();
    }
  });

  function papierQuadrille(ctx, w, h, dx = 0) {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f7de86'); g.addColorStop(1, '#f2c94c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(80,140,220,.22)'; ctx.lineWidth = 1; ctx.beginPath();
    const pas = 26, ox = ((dx % pas) + pas) % pas;
    for (let x = ox; x < w; x += pas) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = 0; y < h; y += pas) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  }
  // 1 · la feuille se plie : un rectangle qui devient une fusée (six points qui glissent)
  const RECT = [[-80, -105], [0, -105], [80, -105], [80, 105], [0, 105], [-80, 105]];
  const FUSEE = [[-16, -30], [0, -72], [16, -30], [34, 58], [0, 38], [-34, 58]];
  function forme(ctx, k, x, y, s, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
    ctx.beginPath(); RECT.forEach((p, i) => { const q = FUSEE[i], px = p[0] + (q[0] - p[0]) * k, py = p[1] + (q[1] - p[1]) * k; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.closePath();
    ctx.fillStyle = PAPIER; ctx.fill(); ctx.strokeStyle = MINE; ctx.lineWidth = 2 / s; ctx.stroke();
    ctx.strokeStyle = 'rgba(158,197,255,' + (0.8 * (1 - k)) + ')'; ctx.lineWidth = 1 / s; // lignes du cahier
    for (let yy = -90; yy < 100; yy += 14) { ctx.beginPath(); ctx.moveTo(-70 * (1 - k * 0.8), yy * (1 - k * 0.5)); ctx.lineTo(70 * (1 - k * 0.8), yy * (1 - k * 0.5)); ctx.stroke(); }
    if (k > 0.2) { ctx.strokeStyle = 'rgba(58,44,74,' + (k * 0.6) + ')'; ctx.lineWidth = 1.4 / s; ctx.beginPath(); ctx.moveTo(0, -72 * k - 105 * (1 - k)); ctx.lineTo(0, 38 * k + 105 * (1 - k)); ctx.stroke(); } // le pli du milieu
    if (k > 0.9) { ctx.fillStyle = '#ff7ac6'; ctx.beginPath(); ctx.arc(0, -20, 6, 0, TAU); ctx.fill(); ctx.stroke(); } // un hublot au feutre
    ctx.restore();
  }
  function fusee(ctx, x, y, s, rot) { forme(ctx, 1, x, y, s, rot); }
  function pli(ctx, w, h, t, R) {
    papierQuadrille(ctx, w, h);
    const k = ease((t - 1.2) / 3), entre = ease(t / 1.2), part = ease((t - 5.9) / 1.1);
    const x = w / 2 - part * w * 0.7, y = h / 2 + (1 - entre) * 40 + Math.sin(t * 2) * 4;
    const rot = Math.sin(t * 1.3) * 0.08 * (1 - k) - part * Math.PI / 2;
    forme(ctx, k, x, y, (1 - 0.35 * k) * (1 - 0.3 * part), rot);
    const m = (t - 4.2) / 1.4; // Muski arrive en courant, puis saute dans le hublot
    if (m > 0 && m < 1) {
      const sol = y + 52, hx = x, hy = y - 13;
      if (m < 0.6) { const a = m / 0.6; muskiMini(ctx, x - 140 + a * 100, sol - Math.abs(Math.sin(a * 14)) * 3, 1, 1); }
      else { const a = (m - 0.6) / 0.4; muskiMini(ctx, x - 40 + (hx - x + 40) * a, sol + (hy - sol) * a - Math.sin(a * Math.PI) * 60, 1 - a * 0.85, 1); }
    }
    if (k > 0.98 && part < 0.2) { ctx.strokeStyle = MINE; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = -0.5 + i * 0.5; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 70, y + Math.sin(a) * 70 - 20); ctx.lineTo(x + Math.cos(a) * 84, y + Math.sin(a) * 84 - 20); ctx.stroke(); } }
  }
  // 2 · la traversée des mondes à l'envers : M7 (le Brouillon), M6 … M1 ; la fusée reste au milieu, les mondes défilent
  function muskiMini(ctx, x, bas, s, face) { // Muski en petit, au feutre (x : milieu, bas : ses pieds)
    ctx.save(); ctx.translate(x, bas); ctx.scale(s * face, s);
    ctx.fillStyle = '#f4f4f4'; ctx.strokeStyle = MINE; ctx.lineWidth = 1.6;
    D.rr(ctx, -11, -22, 22, 18, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1b2622'; D.rr(ctx, -7, -18, 14, 8, 3); ctx.fill();
    ctx.fillStyle = CYAN; ctx.fillRect(-4.5, -16, 3, 4); ctx.fillRect(1.5, -16, 3, 4);
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(0, -28); ctx.stroke(); ctx.fillStyle = '#ffb547'; ctx.beginPath(); ctx.arc(0, -29, 2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#94b0c2'; ctx.fillRect(-9, -4, 6, 4); ctx.fillRect(3, -4, 6, 4);
    ctx.restore();
  }
  function vol(ctx, w, h, t, R) {
    const mondes = PF.MONDES.slice(0, NM).reverse(), L = w * 0.95, v = L / PAR_MONDE, dx = t * v;
    const fx = w * 0.42, fy = h * 0.42 + Math.sin(t * 2.6) * 10;
    ctx.fillStyle = '#0d1420'; ctx.fillRect(0, 0, w, h);
    mondes.forEach((m, k) => {
      const x0 = fx - L * 0.55 - k * L + dx, x1 = x0 + L; // le monde k passe sous la fusée à t = (k + 0.55) × PAR_MONDE
      if (x1 < -10 || x0 > w + 10) return;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, L + 1, h); ctx.clip();
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d1420'); g.addColorStop(0.75, m.c + '55'); g.addColorStop(1, '#0d1420');
      ctx.fillStyle = g; ctx.fillRect(x0, 0, L + 1, h);
      ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 26; i++) ctx.fillRect(x0 + hash(i, k) * L, hash(i + 40, k) * h * 0.55, 1.5, 1.5); // étoiles
      if (F.beau) F.B.outroMonde(ctx, m.code, x0, L, h);
      ctx.fillStyle = '#10161c'; ctx.beginPath(); ctx.moveTo(x0, h); // relief propre à chaque monde (une crête au hasard)
      for (let i = 0; i <= 16; i++) ctx.lineTo(x0 + i * L / 16, h * 0.72 - hash(i, k + 9) * h * 0.16 - (i === 8 ? h * 0.06 : 0));
      ctx.lineTo(x1, h); ctx.closePath(); ctx.fill(); if (F.beau) F.B.outroFaille(ctx, L, h, x0, m.code);
      ctx.strokeStyle = m.c; ctx.globalAlpha = 0.5; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
      const bx = x0 + L / 2, byy = h * 0.72 - hash(8, k + 9) * h * 0.16 - h * 0.06, on = bx > fx; // la balise (allumée dès que la fusée l’a dépassée), au sommet du milieu
      ctx.fillStyle = '#2f433b'; ctx.fillRect(bx - 4, byy - 34, 8, 34);
      ctx.fillStyle = on ? m.c : '#33424a'; ctx.beginPath(); ctx.arc(bx, byy - 40, 8, 0, TAU); ctx.fill();
      if (on) {
        const a = Math.min(1, (bx - fx) / 120); D.halo(ctx, bx, byy - 40, 60, m.c, 0.6 * a);
        const r = ((bx - fx) * 0.5) % 90; ctx.strokeStyle = m.c; ctx.globalAlpha = Math.max(0, 1 - r / 90); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx, byy - 40, 10 + r, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      }
      ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '700 13px "Chakra Petch", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${m.code} · ${m.monde.toUpperCase()}`, bx, h * 0.86);
      ctx.restore();
    });
    for (let k = 0; k <= NM; k++) { // entre deux mondes : un passage de nuit, pas une couture
      const xb = fx - L * 0.55 - k * L + dx; if (xb < -80 || xb > w + 80) continue;
      const gb = ctx.createLinearGradient(xb - 70, 0, xb + 70, 0); gb.addColorStop(0, 'rgba(13,20,32,0)'); gb.addColorStop(0.5, 'rgba(13,20,32,.95)'); gb.addColorStop(1, 'rgba(13,20,32,0)');
      ctx.fillStyle = gb; ctx.fillRect(xb - 70, 0, 140, h);
    }
    // traînée au crayon puis la fusée, nez à gauche
    ctx.strokeStyle = 'rgba(255,253,242,.7)'; ctx.lineWidth = 2; ctx.setLineDash([8, 7]); ctx.beginPath();
    for (let i = 0; i < 30; i++) { const xx = fx + 30 + i * 12, yy = h * 0.42 + Math.sin((t - i * 0.05) * 2.6) * 10; i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } ctx.stroke(); ctx.setLineDash([]);
    forme(ctx, 1, fx, fy, 0.5, -Math.PI / 2 + Math.cos(t * 2.6) * 0.12);
  }
  // 3 · la plongée dans la Faille : la fusée descend vers la balise de l'Aube ; le Signal pulse, puis se tait
  function plonge(ctx, w, h, t, R) {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#141a2e'); g.addColorStop(0.6, '#3a2440'); g.addColorStop(1, '#b0583a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    if (F.beau) F.B.bande(ctx, 'r-garock-loin', 0, h * 0.8, h * 0.4, w);
    ctx.fillStyle = '#2a1712'; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, h * 0.35); ctx.lineTo(w * 0.3, h * 0.45); ctx.lineTo(w * 0.36, h * 0.82); ctx.lineTo(w * 0.64, h * 0.82); ctx.lineTo(w * 0.7, h * 0.4); ctx.lineTo(w, h * 0.3); ctx.lineTo(w, h); ctx.closePath(); ctx.fill(); if (F.beau) F.B.outroFaille(ctx, w, h); // les parois de la Faille
    const bx = w / 2, byy = h * 0.82, k = ease(t / 2.6);
    ctx.fillStyle = '#2f433b'; ctx.fillRect(bx - 5, byy - 44, 10, 44);
    ctx.fillStyle = CYAN; ctx.beginPath(); ctx.arc(bx, byy - 52, 10, 0, TAU); ctx.fill();
    const calme = Math.max(0, 1 - Math.max(0, t - 2.6) / 1.5); // le Signal se tait
    for (let i = 0; i < 3; i++) { const r = ((t * 70 + i * 40) % 120); ctx.strokeStyle = CYAN; ctx.globalAlpha = calme * (1 - r / 120); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx, byy - 52, 12 + r, 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = 1; D.halo(ctx, bx, byy - 52, 70, CYAN, 0.25 + 0.35 * calme);
    const x = w * 1.05 + (bx + 38 - w * 1.05) * k, y = h * 0.1 + (byy - 20 - h * 0.1) * k * k; // descente en courbe
    forme(ctx, 1, x, y, 0.5 - 0.1 * k, -Math.PI / 2 - 0.9 * k + (t > 2.6 ? 0.25 : 0));
  }
  // la balise de l'Aube dans la scène, et la lumière bleue qui descend vers les galeries
  function baliseAube(ctx, x, bas, R, eclat, lum) {
    ctx.fillStyle = '#2f433b'; ctx.strokeStyle = '#9fb3aa'; ctx.lineWidth = 1.5;
    ctx.fillRect(x - 6, bas - 52, 12, 52); ctx.strokeRect(x - 6, bas - 52, 12, 52);
    ctx.fillStyle = '#1f2a28'; ctx.fillRect(x - 14, bas - 6, 28, 6);
    const tete = lum < 0 ? 1 : Math.max(0.25, 1 - lum * 0.4);
    ctx.fillStyle = CYAN; ctx.globalAlpha = Math.max(0.3, eclat * tete); ctx.beginPath(); ctx.arc(x, bas - 60, 9, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    D.halo(ctx, x, bas - 60, 50, CYAN, 0.35 * eclat * tete);
    if (lum >= 0) { // une boule de lumière glisse le long du mât et s'enfonce dans la roche, vers les galeries de la base
      const k = ease(lum / 3.2), y = bas - 60 + k * 260, a = Math.max(0, 1 - Math.max(0, lum - 3.2) / 0.8);
      ctx.save(); ctx.globalAlpha = a;
      D.halo(ctx, x, y, 46, CYAN, 0.7); ctx.fillStyle = '#e8fbff'; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill();
      for (let i = 0; i < 3; i++) { const r = ((lum * 60 + i * 25) % 75); ctx.strokeStyle = CYAN; ctx.globalAlpha = a * (1 - r / 75) * 0.8; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, Math.max(bas, y), 8 + r, 3 + r * 0.25, 0, 0, TAU); ctx.stroke(); }
      ctx.restore();
    }
  }
  // l'annonce : du givre gagne le sol, quelques flocons
  function givre(ctx, e, R) {
    const k = ease(e.givre / 3), x = e.fx, y = e.fy;
    ctx.save();
    for (let i = 0; i < 40; i++) {
      const d = (hash(i, 1) - 0.5) * 2 * 16 * T * k, cx = x + d, cy = y + 2 + hash(i, 2) * 10;
      ctx.strokeStyle = GIVRE; ctx.globalAlpha = 0.8 * k; ctx.lineWidth = 1.4;
      for (let b = 0; b < 3; b++) { const a = b * Math.PI / 3; ctx.beginPath(); ctx.moveTo(cx - Math.cos(a) * 5, cy - Math.sin(a) * 5); ctx.lineTo(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5); ctx.stroke(); }
    }
    for (let i = 0; i < 26; i++) { const fx = x + (hash(i, 5) - 0.5) * 22 * T, fy = y - 12 * T + ((e.givre * 40 + hash(i, 6) * 400) % (13 * T)); ctx.globalAlpha = 0.85; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(fx + Math.sin(e.givre + i) * 10, fy, 2, 0, TAU); ctx.fill(); }
    ctx.restore();
  }

  /* ---------- la scène : le fond de la Faille de l'Aube, avec la balise ---------- */
  PF.scene({
    id: 'outro', nom: 'La Faille de l’Aube', ciel: ['#141a2e', '#3a2440', '#b0583a'], tempsObjectif: 999,
    sections: [{
      nom: '',
      lignes: [
        '##............................................##',
        '###...........................................##',
        '###..........................................###',
        '####.........................................###',
        '####........................................####',
        '#####.......................................####',
        '#####......................................#####',
        '######.....................................#####',
        '######....................................######',
        '#######...................................######',
        '#######...................................######',
        '########..............@...................######',
        '########.................................#######',
        '################################################',
        '################################################',
        '################################################',
        '################################################',
        '################################################'
      ],
      objets: [
        { type: 'decor', quoi: 'cristaux', x: 12, y: 12, taille: 1.3 },
        { type: 'decor', quoi: 'cristaux', x: 33, y: 12, taille: 1.6 },
        { type: 'decor', quoi: 'cristaux', x: 39, y: 12 },
        { type: 'outroFilm', x: 0, y: 0 }
      ]
    }]
  });

  /* ---------- les séquences ---------- */
  const film = W => W.ents.find(e => e.type === 'outroFilm');
  const ANNONCE_ETAPES = [
    { appel: W => { film(W).givre = 0; } },
    { attendre: 1.4 },
    { dire: 'Pour toi, j’ai rafraîchi les galeries. 10 °C de moins. Pour toujours.', duree: 4.6 },
    { attendre: 0.6 }
  ];
  PF.OUTRO = (o = {}) => [
    { camera: { x: 23.5, y: 9.5, z: 1.35, immediat: true } },
    { bandes: 1, duree: 0.01, enFond: true },
    { fondu: 0, duree: 1, enFond: true },
    { musique: 'outroConfins' },
    { appel: W => { W.p.face = 1; } },
    { attendre: T_FILM + 1.2 },                                  // le film dessiné (feuille, mondes, plongée), puis il s'efface
    { attendre: 0.6 },
    { dire: 'Bon. Je crois que c’est réparé.', duree: 3.2 },
    { appel: W => { film(W).lumiere = 0; } },
    { camera: { x: 24, y: 13, z: 1.1, v: 0.9 }, enFond: true },
    { attendre: 4.2 },
    // test Confins 1 : un petit indice (sans plus), seulement quand l'annonce ne suit pas
    ...(o.annonce ? ANNONCE_ETAPES : [{ dire: 'Tiens… on dirait que ça rafraîchit, en dessous.', duree: 3.2 }, { attendre: 0.4 }]),
    { son: 'oTitre' },
    { titre: 'LES CONFINS', sous: 'la route des balises est rallumée', duree: 3.2 },
    { fondu: 1, duree: 1 }
  ];
  /* L'annonce seule (les 21 étoiles arrivent après l'outro) : la même scène, sans le film. */
  PF.ANNONCE = () => [
    { camera: { x: 24, y: 11, z: 1.3, immediat: true } },
    { appel: W => { const f = film(W); f.t = T_FILM + 5; W.p.face = 1; } },
    { bandes: 1, duree: 0.01, enFond: true },
    { fondu: 0, duree: 1 },
    { musique: 'outroConfins' },
    ...ANNONCE_ETAPES,
    { fondu: 1, duree: 1 }
  ];

  /* La carte, juste après : les sept points brillent un moment ; le flocon sur M7 (une fois l'annonce vue). */
  const st = document.createElement('style');
  st.textContent = `.cf-carte.brille .cf-noeud .cf-halo{animation:cfBrille 1.4s ease-in-out 3 alternate;transform-origin:center}
  .cf-carte.brille .cf-noeud:nth-of-type(2) .cf-halo{animation-delay:.15s}.cf-carte.brille .cf-noeud:nth-of-type(3) .cf-halo{animation-delay:.3s}
  .cf-carte.brille .cf-noeud:nth-of-type(4) .cf-halo{animation-delay:.45s}.cf-carte.brille .cf-noeud:nth-of-type(5) .cf-halo{animation-delay:.6s}
  .cf-carte.brille .cf-noeud:nth-of-type(6) .cf-halo{animation-delay:.75s}.cf-carte.brille .cf-noeud:nth-of-type(7) .cf-halo{animation-delay:.9s}
  @keyframes cfBrille{from{opacity:.5;transform:scale(1)}to{opacity:1;transform:scale(1.6)}}
  .cf-flocon{fill:#bfe9ff;font-size:16px;filter:drop-shadow(0 0 4px #5cc8f0)}`;
  document.head.appendChild(st);
})(window.F);
