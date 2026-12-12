/* Fuski · Les Confins · M7 · ??? · le Brouillon (lot L6).

   TOUT le monde M7 vit dans ce fichier, comme M2 à M6 : son pouvoir (PF.pouvoir), ses ennemis et son boss
   (PF.module), ses objets, son fond (champ fond), ses musiques et ses sons (F.Sfx.ajouteTheme / ajouteSon) et
   le niveau lui-même (PF.niveau({ monde: 'M7', … })). Conception : fuski-concept-valide.html, bloc « M7 · ??? · le Brouillon ».
   Le monde est caché sur la carte tant que M6 n'est pas fini. Le jeu ne dit jamais ce qu'est ce monde.

   CE QUE M7 AJOUTE (lettres de grille réservées à M7 : Y o W Z)
     Y  socle du POUVOIR FLOU      o  chaussette orpheline      W  canard en caoutchouc      Z  nuage confus
   OBJETS (champ « objets » d'une section, en tuiles relatives à la section) :
     { type: 'm7ciel' } { type: 'm7dessus' }   OBLIGATOIRES une fois (section 1) : contours au crayon, tuiles redessinées,
                                               sons, bulles « pardon », phrases de Muski, alertes gribouillis, barre du boss
     { type: 'gomme', x, y, l, h, periode, phase }   gomme géante : traverse le rectangle (l × h tuiles) toutes les
                                               « periode » s, efface les tuiles ; le crayon les redessine 2,2 s derrière elle
                                               (pas toujours pareil : parfois une passerelle à la place de la roche)
     { type: 'marge', x, y, l, h, periodeG, periodeC }   la marge : gravité inversée 3 s toutes les periodeG s, gauche et
                                               droite échangées 2 s toutes les periodeC s ; chaque fois un gribouillis 1,2 s avant
     { type: 'rature', x, y, l, groupe, periode }   rangée de l tuiles dessinée puis raturée : le groupe 0 et le groupe 1
                                               se relaient ; son fantôme en pointillés montre où elle va revenir
     { type: 'encre', x, l, fond, arret, duree }  la tache d'encre : monte de la ligne « fond » à la ligne « arret » en « duree » s
                                               (40 par défaut) dès que Muski entre dans ses colonnes ; la toucher = retour à la borne
     { type: 'autre', x, l, fy, strips }       le boss : l'Autre Muski. Arène de l colonnes à partir de x, sol d'une tuile en fy
     { type: 'm7doodle', quoi, x, y }          gribouillis de décor : 'chaussette' | 'signature' | 'garock' | 'soleil' | 'fleche' | 'rature'
   LA GRAVITÉ INVERSÉE réutilise le champ « deplacement » de M6 (repère de Muski qui tourne) : la marge est une salle
   « zoneG » dont le quart de gravité vaut 2 pendant l'inversion. La page entière se retourne, donc ← et → restent
   ceux de l'écran. L'ÉCHANGE gauche / droite passe par le champ « commandes » du niveau (monde.js).
   LE HASARD (pouvoir flou, redessins, phrases) suit une graine rangée dans le monde (W.m7.g) : fixe quand le robot
   de test est chargé (outils/bot-plateforme.js), tirée au hasard pour le joueur. */
(function (F) {
  const PF = F.PF, T = PF.T, DT = PF.DT, C = PF.COUL, D = PF.D, TAU = Math.PI * 2, chev = PF.chev;
  const MOUT = '#f2c94c', ROSE = '#ff8fc8', POMME = '#9be15d', TURQ = '#40d9c8', MINE = '#3a2c4a', ROUGE = '#ff5a5a', PAPIER = '#fffdf2';
  const hash = (a, b = 0) => { let h = (a | 0) * 374761393 + (b | 0) * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const M7 = PF.M7 = {};

  /* ---------- état du monde et hasard (graine) ---------- */
  const etat = W => W.m7 || (W.m7 = { g: window.FuskiBotPF ? 7 : ((Math.random() * 2147483647) | 0) || 1, nuage: 0, swap: 0, alerte: null });
  const hasard = W => { const m = etat(W); m.g = (Math.imul(m.g, 1103515245) + 12345) >>> 0; return (m.g >>> 8) / 16777216; };
  M7.hasard = hasard;
  const sig = (W, k, o) => { const L = W.m7ev || (W.m7ev = []); L.push(Object.assign({ k }, o)); if (L.length > 30) L.shift(); };

  /* ---------- sons et musiques (Web Audio, aucun fichier) ---------- */
  const S = F.Sfx;
  if (S && S.ajouteSon) {
    // boîte à musique désaccordée (fondamentale un peu fausse), comptine en majeur ; le boss : la même mélodie à l'envers
    S.ajouteTheme('brouillon', { root: 236.1, beat: 60 / 104 / 2, ch: [[0, 4, 7, 12], [5, 9, 12, 17], [7, 11, 14, 19], [0, 4, 7, 12]], mel: [0, 2, 4, 5, 7, 9, 12, 11, 7, 4] });
    S.ajouteTheme('autreMuski', { root: 233.4, beat: 60 / 118 / 2, ch: [[0, 4, 7, 12], [-5, -1, 2, 7], [-7, -3, 0, 5], [0, 4, 7, 12]], mel: [4, 7, 11, 12, 9, 7, 5, 4, 2, 0] });
    if (S.themeJeu) {
      S.themeJeu('brouillon', m => { // boîte à musique un peu fausse (chaque note dévie), basse au triangle, kazoo une phrase sur deux
        const k = (m.s >> 1) % m.mel.length, faux = 1 + (m.R() - 0.5) * 0.014;
        if (m.b % 2 === 0) m.bell(m.h(m.mel[k] + 12) * faux, m.t, 0.04, m.out);
        if (m.b % 8 === 0) m.soft(m.h(m.ch[0] - 12), m.t, m.beat * 6, 0.05, 'triangle', m.out);
        if (m.b % 8 === 4) m.soft(m.h(m.ch[2] - 12), m.t, m.beat * 3, 0.035, 'triangle', m.out);
        if (Math.floor(m.s / 16) % 2 && (m.b === 4 || m.b === 12)) m.soft(m.h(m.mel[(k + 3) % m.mel.length]) * faux, m.t, m.beat * 1.6, 0.03, 'sawtooth', m.out); // le kazoo
        if (m.b === 14 && m.R() < 0.5) m.tick(m.t, 0.03, 2500, m.out);
      });
      S.themeJeu('autreMuski', m => { // la même comptine à l'envers, plus vite, avec un pas lourd
        const k = m.mel.length - 1 - ((m.s >> 1) % m.mel.length);
        if (m.b % 2 === 0) m.bell(m.h(m.mel[k] + 12) * (1 + (m.R() - 0.5) * 0.02), m.t, 0.045, m.out);
        if (m.b % 4 === 0) m.kick(m.t, m.out);
        if (m.b % 4 === 2) m.tick(m.t, 0.04, 4000, m.out);
        if (m.b % 8 === 6) m.soft(m.h(m.ch[0] - 12), m.t, m.beat * 2, 0.04, 'sawtooth', m.out);
      });
    }
    const son = (id, fn) => S.ajouteSon(id, fn);
    son('m7Couin', () => { S.tone(980, { type: 'square', d: 0.09, v: 0.05, glide: 1.5, filt: 2600 }); S.tone(1450, { type: 'square', t: 0.07, d: 0.12, v: 0.04, glide: 0.7, filt: 2600 }); });
    son('m7Pardon', () => [880, 740, 988].forEach((f, i) => S.tone(f, { type: 'triangle', t: i * 0.07, d: 0.08, v: 0.05 })));
    son('m7Gomme', () => { S.noise({ d: 0.7, v: 0.12, type: 'bandpass', f: 1500, q: 2 }); S.noise({ t: 0.25, d: 0.4, v: 0.08, type: 'bandpass', f: 1900, q: 3 }); });
    son('m7Crayon', () => S.noise({ d: 0.35, v: 0.05, type: 'highpass', f: 3800 }));
    son('m7Gribouillis', () => { S.noise({ d: 0.5, v: 0.09, type: 'bandpass', f: 2400, q: 4 }); [600, 900, 520, 1000].forEach((f, i) => S.tone(f, { type: 'square', t: i * 0.1, d: 0.08, v: 0.03, filt: 2000 })); });
    son('m7Flou', () => [523, 784, 659, 988, 587].forEach((f, i) => S.tone(f, { type: 'triangle', t: i * 0.035, d: 0.12, v: 0.05 })));
    son('m7Fusion', () => { S.tone(300, { type: 'triangle', d: 0.25, v: 0.08, glide: 2 }); S.noise({ d: 0.2, v: 0.08, f: 900 }); });
    son('m7Coin', () => { S.tone(520, { type: 'sawtooth', d: 0.18, v: 0.05, glide: 0.62, filt: 1800 }); S.tone(560, { type: 'sawtooth', t: 0.2, d: 0.14, v: 0.04, glide: 0.6, filt: 1800 }); });
    son('m7Pluie', () => S.noise({ d: 0.6, v: 0.05, type: 'highpass', f: 5200 }));
    son('m7Encre', () => S.tone(110, { d: 0.35, v: 0.08, glide: 1.8, filt: 600 }));
    son('m7Chute', () => S.tone(1400, { type: 'triangle', d: 1.1, v: 0.08, glide: 0.15 }));
    son('m7Feuille', () => { S.noise({ d: 0.9, v: 0.08, type: 'bandpass', f: 2600, q: 1 }); S.tone(1568, { t: 0.3, type: 'triangle', d: 0.6, v: 0.05, glide: 1.3 }); });
    son('m7LaserCharge', () => { S.tone(300, { type: 'sawtooth', d: 0.8, v: 0.05, glide: 4, filt: 2200 }); S.noise({ d: 0.8, v: 0.04, type: 'bandpass', f: 3000, q: 6 }); });
    son('m7Laser', () => { S.noise({ d: 0.3, v: 0.09, type: 'bandpass', f: 1400, q: 1.5 }); S.tone(700, { type: 'triangle', d: 0.25, v: 0.05, glide: 1.8 }); }); // le lancer de la sucette (« fiou »)
    son('m7Rire', () => [1319, 1175, 1319, 1568].forEach((f, i) => S.tone(f, { type: 'square', t: i * 0.08, d: 0.07, v: 0.035, filt: 2600 })));
  }

  /* ---------- petits outils de dessin « crayon » ---------- */
  const tremble = R => Math.floor(R.t * 8); // le trait tremble 8 fois par seconde
  function trait(ctx, pts, R, k = 1.2, graine = 0) { // ligne brisée qui tremble
    const f = tremble(R); ctx.beginPath();
    pts.forEach(([x, y], i) => { const jx = (hash(i + graine * 31, f) - 0.5) * k * 2, jy = (hash(i + graine * 17 + 7, f) - 0.5) * k * 2; i ? ctx.lineTo(x + jx, y + jy) : ctx.moveTo(x + jx, y + jy); });
    ctx.stroke();
  }
  function gribouillis(ctx, x, y, r, R, n = 9, graine = 0) { // pelote de traits
    const f = tremble(R); ctx.beginPath();
    for (let i = 0; i <= n * 4; i++) { const a = i * 1.9 + graine, rr = r * (0.45 + 0.55 * hash(i + graine, f)); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.7; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
  }
  function hachures(ctx, X, Y, w, h, R, pas = 7) {
    ctx.save(); ctx.beginPath(); ctx.rect(X, Y, w, h); ctx.clip();
    const f = tremble(R); ctx.beginPath();
    for (let s = -h; s < w; s += pas) { const j = (hash(s + X, f) - 0.5) * 2; ctx.moveTo(X + s + j, Y + h); ctx.lineTo(X + s + h + j, Y); }
    ctx.stroke(); ctx.restore();
  }
  function bulle(ctx, x, y, texte, a) { // bulle de bande dessinée, dessinée au feutre
    ctx.save(); ctx.globalAlpha = a; ctx.font = '700 11px "Chakra Petch", sans-serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(texte).width + 14;
    ctx.fillStyle = PAPIER; ctx.strokeStyle = MINE; ctx.lineWidth = 1.6;
    D.rr(ctx, x - w / 2, y - 22, w, 18, 6); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x, y + 3); ctx.lineTo(x + 3, y - 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = MINE; ctx.fillText(texte, x, y - 9); ctx.restore();
  }

  /* ========== Le pouvoir du Brouillon : le POUVOIR FLOU ==========
     Chaque appui sur Espace tire au hasard un des pouvoirs des autres mondes (jamais deux fois de suite le même)
     et le déclenche aussitôt ; tant qu'Espace reste tenu, c'est ce pouvoir-là qui agit (grappin, voile, crampons…).
     Le rond du HUD montre un gribouillis qui tourne, puis l'icône tirée. */
  let pHud = null; // dernier Muski vu (pour l'icône du HUD)
  const reserve = () => PF.ACTIFS.filter(id => id !== 'flou' && PF.POUVOIR[id]);
  const sous = p => p.flouSous && PF.POUVOIR[p.flouSous];
  /* test Confins 1 : plus de pouvoir au hasard. À chaque appui, Muski change de forme (5 formes pour rire, dans l'ordre),
     et l'effet reste toujours le même : une poussée du réacteur. */
  const FORMES = [
    { nom: 'canard', corps: '#ffd84a', cri: 'Coin !' },
    { nom: 'gentleman', corps: '#b9a6ff', cri: 'Hm hm.' },
    { nom: 'ballon', corps: '#ff8fc8', cri: 'Pop !' },
    { nom: 'dodo', corps: '#7fd0ff', cri: 'Zzz…' },
    { nom: 'disco', corps: null, cri: 'Disco !' }
  ];
  const ARC = ['#ff5d5d', '#ffb547', '#ffe14a', '#46e0a0', '#5cc8f0', '#b98cff'];
  const forme = p => FORMES[(p.flouForme || 0) % FORMES.length];
  PF.pouvoir('flou', {
    nom: 'Pouvoir loufoque', c: '#ff7ac6', lettre: 'Y',
    aide: 'Espace : Muski change de forme (canard, gentleman, ballon, dodo, disco) et donne une poussée de réacteur',
    icone(ctx) {
      const t = performance.now() / 1000; ctx.save(); ctx.rotate(t * 6); ctx.lineWidth = 1.8; ctx.beginPath();
      for (let i = 0; i <= 26; i++) { const a = i * 2.3, r = 3 + (i % 5) * 1.6; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.stroke(); ctx.restore();
    },
    appui(W, p, o) {
      const id = PF.POUVOIR.reacteur ? 'reacteur' : reserve()[0]; if (!id) return;
      if (p.flouSous !== id) { const A = sous(p); if (A && A.quitte) A.quitte(W, p); }
      p.flouSous = id; p.flouT = 0.35; p.flouCri = 0.9;
      p.flouForme = p.flouForme == null ? 0 : (p.flouForme + 1) % FORMES.length;
      sig(W, 'son', { n: 'm7Flou' });
      const B = PF.POUVOIR[id]; if (B.appui) B.appui(W, p, o);
    },
    corps(p, R) { const f = p.flouForme == null ? null : forme(p); return !f ? null : f.corps || ARC[Math.floor(R.t * 8) % ARC.length]; },
    maj(W, p, inp, dt) { pHud = p; if (p.flouT > 0) p.flouT -= dt; if (p.flouCri > 0) p.flouCri -= dt; const B = sous(p); if (B && B.maj) B.maj(W, p, inp, dt); },
    quitte(W, p) { const B = sous(p); if (B && B.quitte) B.quitte(W, p); p.flouSous = null; },
    charge(p, W) { const B = sous(p); return B && B.charge ? B.charge(p, W) : 1; },
    antenne(p) { if (p.flouT > 0) return ['#ff7ac6', POMME, MOUT, TURQ][Math.floor(performance.now() / 60) % 4]; const B = sous(p); return B ? (B.antenne ? B.antenne(p) : B.c) : '#ff7ac6'; },
    dessin(ctx, p, cx, bas, R) { const B = sous(p); if (B && B.dessin) B.dessin(ctx, p, cx, bas, R); },
    dessinApres(ctx, p, cx, bas, R) {
      const B = sous(p); if (B && B.dessinApres) B.dessinApres(ctx, p, cx, bas, R);
      if (p.flouT > 0) { ctx.strokeStyle = '#ff7ac6'; ctx.lineWidth = 1.5; gribouillis(ctx, cx, bas - 40, 9, R, 5, 3); }
      if (p.flouForme != null) accessoire(ctx, p, cx, bas, R);
      // ailleurs que dans le Brouillon (salles d'essai des autres mondes) : personne ne joue les sons du monde, on le fait ici
      const W = R.W; if (W && W.m7ev && W.m7ev.length && !W.ents.some(e => e.type === 'm7ciel')) { for (const q of W.m7ev) if (q.k === 'son') PF.son(q.n); W.m7ev.length = 0; }
    }
  });

  // l'accessoire de chaque forme, dans le repère de dessinMuski (pieds en 0, haut de la tête en −26, échelle 0,92)
  function accessoire(ctx, p, cx, bas, R) {
    const f = p.face || 1, t = R.t, F0 = forme(p);
    ctx.save(); ctx.translate(cx, bas); ctx.scale(0.92, 0.92);
    switch (F0.nom) {
      case 'canard': // bec et houppette
        ctx.fillStyle = '#ff9a2e'; ctx.beginPath(); ctx.moveTo(f * 12, -17); ctx.lineTo(f * 22, -14 + Math.sin(t * 12) * 1.5); ctx.lineTo(f * 12, -11); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -26); ctx.quadraticCurveTo(-f * 6, -34, -f * 2, -36); ctx.stroke(); break;
      case 'gentleman': // haut-de-forme et moustache
        ctx.fillStyle = '#1a1420'; ctx.fillRect(-11, -29, 22, 3); ctx.fillRect(-7, -41, 14, 12); ctx.fillStyle = '#c0392b'; ctx.fillRect(-7, -32, 14, 2);
        ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.ellipse(f * 2 - 4, -9, 4, 1.6, 0.3, 0, TAU); ctx.ellipse(f * 2 + 4, -9, 4, 1.6, -0.3, 0, TAU); ctx.fill(); break;
      case 'ballon': { // un ballon attaché à l'antenne
        const bx = -f * 6 + Math.sin(t * 2) * 3, by = -52 + Math.sin(t * 3) * 2;
        ctx.strokeStyle = '#dbe7e1'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-f, -32); ctx.quadraticCurveTo(bx + 4, -40, bx, by + 9); ctx.stroke();
        ctx.fillStyle = '#ff5fa8'; ctx.beginPath(); ctx.ellipse(bx, by, 7, 9, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(bx - 4, by - 5, 2, 3); break;
      }
      case 'dodo': { // bonnet de nuit rayé et petits Z
        ctx.fillStyle = '#e8f0ff'; ctx.beginPath(); ctx.moveTo(-13, -25); ctx.quadraticCurveTo(0, -42, -f * 20, -30); ctx.lineTo(13, -25); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#5c8dd6'; ctx.lineWidth = 2; for (const k of [-6, 2]) { ctx.beginPath(); ctx.moveTo(k, -26); ctx.lineTo(k + 3, -33); ctx.stroke(); }
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-f * 20, -30, 3, 0, TAU); ctx.fill();
        ctx.fillStyle = '#bcd6ff'; ctx.font = '700 8px sans-serif'; ctx.textAlign = 'center'; const z = (t * 0.8) % 1; ctx.globalAlpha = 1 - z; ctx.fillText('z', f * 14, -30 - z * 14); ctx.globalAlpha = 1; break;
      }
      case 'disco': // lunettes noires et paillettes
        ctx.fillStyle = '#0a0a0a'; ctx.fillRect(-10 + f * 2, -20, 9, 5); ctx.fillRect(1 + f * 2, -20, 9, 5); ctx.fillRect(-2 + f * 2, -19, 4, 1.5);
        for (let k = 0; k < 4; k++) { const a = t * 4 + k * 1.6; ctx.fillStyle = ARC[(k + Math.floor(t * 6)) % ARC.length]; ctx.fillRect(Math.cos(a) * 20 - 1.5, -14 + Math.sin(a) * 14 - 1.5, 3, 3); }
        break;
    }
    if (p.flouCri > 0) { // le petit cri de la forme
      ctx.globalAlpha = Math.min(1, p.flouCri * 3); ctx.fillStyle = '#fff6fb'; ctx.strokeStyle = '#ff7ac6'; ctx.lineWidth = 1.5;
      ctx.font = '700 10px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; const w = ctx.measureText(F0.cri).width + 10, y = -58 - (0.9 - p.flouCri) * 10;
      D.rr(ctx, -w / 2, y - 11, w, 15, 5); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#7a2a55'; ctx.fillText(F0.cri, 0, y); ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /* ========== Objets et ennemis ========== */
  const L = PF.LEGENDE.objets;
  L.o = { type: 'chaussette' }; L.W = { type: 'canard' }; L.Z = { type: 'nuage' };
  const pardon = (W, e) => sig(W, 'pardon', { x: e.x + e.w / 2, y: e.y - 4 });

  PF.module('chaussette', { // rampe comme un serpent et cherche sa paire ; deux chaussettes qui se touchent font une chaussette géante
    cree(e, W, o) { e.w = 24; e.h = 14; e.x += 4; e.y += T - e.h; e.vx = -70; e.vy = 0; e.ennemi = true; e.geante = false; e.x0 = e.x; e.y0 = e.y; },
    maj(e, W, dt) {
      const v = e.geante ? 95 : 70;
      if (!e.geante) { // vers la chaussette libre la plus proche (14 tuiles au plus)
        let best = null, bd = 14 * T;
        for (const o of W.ents) if (o !== e && o.type === 'chaussette' && !o.mort && !o.geante) { const d = Math.abs(o.x - e.x); if (d < bd && Math.abs(o.y - e.y) < T * 2) { bd = d; best = o; } }
        if (best) e.vx = Math.sign(best.x - e.x || 1) * v;
        if (best && chev(e, best)) { // la paire est trouvée
          best.mort = true; e.geante = true; e.x -= 11; e.y -= 12; e.w = 46; e.h = 26; e.vx = Math.sign(W.p.x - e.x || 1) * 95;
          sig(W, 'fusion', { x: e.x + e.w / 2, y: e.y + e.h / 2 });
        }
      }
      if (Math.abs(e.vx) !== v) e.vx = Math.sign(e.vx || -1) * v;
      e.vy = Math.min(e.vy + 2500 * dt, 800);
      if (PF.bougerY(W, e, e.vy * dt) === 1) e.vy = 0;
      if (PF.bougerX(W, e, e.vx * dt)) e.vx = -e.vx;
      else if (e.vy === 0) { const fx = e.vx > 0 ? e.x + e.w + 2 : e.x - 2; if (!PF.solideSous(W, fx, e.y + e.h + 4)) e.vx = -e.vx; }
      if (e.y > W.s.H + 64) e.mort = true;
      const r = PF.contactEnnemi(W, e);
      if (r === 2) { if (e.geante) W.p.vy *= 1.25; PF.tuer(W, e, { ecrase: true }); sig(W, 'son', { n: 'm7Couin' }); }
      else if (r === 1) pardon(W, e);
    },
    reapparition(e) { if (!e.mort && !e.geante) Object.assign(e, { x: e.x0, y: e.y0, vy: 0 }); },
    dessin(ctx, e, R) {
      const f = e.vx > 0 ? 1 : -1, x = e.x, y = e.y, k = e.w / 24, t = R.t * 9 + x * 0.05;
      ctx.save(); ctx.translate(x + e.w / 2, y + e.h); ctx.scale(f * k, k);
      ctx.fillStyle = '#7ad7ff'; ctx.strokeStyle = MINE; ctx.lineWidth = 1.6 / k;
      ctx.beginPath(); // corps ondulant
      for (let i = 0; i <= 8; i++) { const xx = -12 + i * 2.6, yy = -6 + Math.sin(t + i * 0.9) * 2; i ? ctx.lineTo(xx, yy - 4) : ctx.moveTo(xx, yy - 4); }
      for (let i = 8; i >= 0; i--) { const xx = -12 + i * 2.6, yy = -6 + Math.sin(t + i * 0.9) * 2; ctx.lineTo(xx, yy + 5); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ROUGE; ctx.fillRect(8, -12, 4, 12); // talon et rayures
      ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(-8, -1); ctx.moveTo(-3, -10); ctx.lineTo(-3, -1); ctx.stroke();
      ctx.fillStyle = MINE; ctx.beginPath(); ctx.arc(-10, -6, 1.6, 0, TAU); ctx.fill();
      ctx.restore();
    }
  });

  PF.module('canard', { // canard en caoutchouc : flotte, fonce en couinant ; écrasé, il sert de tremplin (il ne meurt pas)
    cree(e, W) { e.w = 24; e.h = 20; e.x += 4; e.y += 6; e.x0 = e.x; e.y0 = e.y; e.vx = 0; e.face = -1; e.fonce = 0; e.prep = 0; e.plat = 0; e.ennemi = true; e.repos = 0; },
    maj(e, W, dt) {
      const p = W.p, dx = p.x + p.w / 2 - (e.x + e.w / 2), dy = p.y + p.h / 2 - (e.y + e.h / 2);
      if (e.plat > 0) { e.plat -= dt; return; }
      if (e.prep > 0) { e.prep -= dt; if (e.prep <= 0) { e.vx = e.face * 330; e.fonce = 1.1; } } // il prend son élan (il tremble), puis fonce
      else if (e.fonce > 0) {
        e.fonce -= dt; if (PF.bougerX(W, e, e.vx * dt)) e.fonce = 0;
        if (e.fonce <= 0) e.repos = 0.8;
      } else {
        if (e.repos > 0) e.repos -= dt;
        e.x += (e.x0 - e.x) * Math.min(1, dt * 1.6); // retour à son poste
        e.y = e.y0 + Math.sin(W.n * DT * 2.4 + e.x0) * 6;
        if (e.repos <= 0 && p.mort <= 0 && Math.abs(dx) < 9 * T && Math.abs(dy) < 2.5 * T) {
          e.face = Math.sign(dx) || 1; e.prep = 0.45; sig(W, 'son', { n: 'm7Coin', x: e.x, y: e.y });
        }
      }
      const r = PF.contactEnnemi(W, e);
      if (r === 2) { p.vy = -W.PH.rebondTenu * 1.5; p.saute = true; e.plat = 1.3; e.fonce = 0; sig(W, 'son', { n: 'm7Couin' }); sig(W, 'tremplin', { x: e.x + e.w / 2, y: e.y }); }
      else if (r === 1) pardon(W, e);
    },
    touche(e, W) { e.plat = 1.3; e.fonce = 0; sig(W, 'son', { n: 'm7Couin' }); },
    reapparition(e) { Object.assign(e, { x: e.x0, y: e.y0, fonce: 0, prep: 0, plat: 0, repos: 0 }); },
    dessin(ctx, e, R) {
      const k = e.plat > 0 ? 0.45 : 1, f = e.fonce > 0 || e.prep > 0 ? e.face : (R.W.p.x > e.x ? 1 : -1);
      ctx.save(); ctx.translate(e.x + e.w / 2 + (e.prep > 0 ? Math.sin(R.t * 60) * 2 : 0), e.y + e.h); ctx.scale(f, k);
      ctx.fillStyle = '#ffe14a'; ctx.strokeStyle = MINE; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(-2, -7, 12, 7, 0, 0, TAU); ctx.fill(); ctx.stroke(); // corps
      ctx.beginPath(); ctx.arc(6, -16, 6, 0, TAU); ctx.fill(); ctx.stroke(); // tête
      ctx.fillStyle = '#ff8a3d'; ctx.beginPath(); ctx.moveTo(11, -17); ctx.lineTo(17, -15); ctx.lineTo(11, -13); ctx.fill(); ctx.stroke();
      ctx.fillStyle = MINE; ctx.beginPath(); ctx.arc(7.5, -17.5, 1.5, 0, TAU); ctx.fill();
      ctx.restore();
      if (e.fonce > 0) { ctx.strokeStyle = MINE; ctx.lineWidth = 1.2; trait(ctx, [[e.x + e.w / 2 - e.face * 18, e.y + 6], [e.x + e.w / 2 - e.face * 30, e.y + 4]], R, 1); trait(ctx, [[e.x + e.w / 2 - e.face * 18, e.y + 14], [e.x + e.w / 2 - e.face * 28, e.y + 15]], R, 1, 2); }
    }
  });

  PF.module('nuage', { // petit nuage qui pleut sur Muski : tant qu'il est dessous, ses commandes sont inversées ; il s'excuse en partant
    cree(e, W) { e.w = 44; e.h = 22; e.x0 = e.x - 6; e.y0 = e.y; e.x = e.x0; e.pluie = 0; e.part = 0; e.ennemi = true; },
    maj(e, W, dt) {
      const p = W.p, cx = e.x + e.w / 2, pcx = p.x + p.w / 2;
      if (e.part > 0) { e.part += dt; e.y -= 60 * dt; e.x += 30 * dt; if (e.part > 3) e.mort = true; return; }
      if (p.mort <= 0 && Math.abs(pcx - cx) < 12 * T && p.y > e.y) e.x += Math.sign(pcx - cx) * Math.min(Math.abs(pcx - cx), 75 * dt);
      const dessous = p.mort <= 0 && Math.abs(pcx - cx) < e.w / 2 && p.y > e.y && p.y - e.y < 9 * T;
      if (dessous) { etat(W).nuage = 0.15; e.pluie += dt; if (W.n % 50 === 0) sig(W, 'son', { n: 'm7Pluie', x: cx, y: e.y }); }
      if (e.pluie > 5) { e.part = 0.01; pardon(W, e); }
    },
    touche(e, W) { if (!e.part) { e.part = 0.01; pardon(W, e); } }, // l'arc le fait partir
    reapparition(e) { if (!e.mort) Object.assign(e, { x: e.x0, y: e.y0, pluie: 0, part: 0 }); },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, p = R.W.p, pleut = !e.part && Math.abs(p.x + p.w / 2 - x - e.w / 2) < e.w / 2 && p.y > y;
      ctx.fillStyle = '#e9e4ff'; ctx.strokeStyle = MINE; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x + 12, y + 12, 9, 0, TAU); ctx.arc(x + 24, y + 8, 11, 0, TAU); ctx.arc(x + 34, y + 13, 8, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 12, y + 12, 9, Math.PI * 0.6, Math.PI * 1.7); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 24, y + 8, 11, Math.PI * 1.1, Math.PI * 1.95); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 34, y + 13, 8, Math.PI * 1.5, Math.PI * 0.5); ctx.stroke();
      ctx.fillStyle = MINE; ctx.fillRect(x + 18, y + 10, 2, 3); ctx.fillRect(x + 27, y + 10, 2, 3); // yeux gênés
      ctx.beginPath(); ctx.moveTo(x + 20, y + 17); ctx.quadraticCurveTo(x + 23.5, y + 15, x + 27, y + 17); ctx.stroke();
      if (pleut) { ctx.strokeStyle = '#4aa8ff'; ctx.lineWidth = 1.4; for (let i = 0; i < 6; i++) { const k = (R.t * 2.2 + i / 6) % 1, xx = x + 8 + i * 6; ctx.beginPath(); ctx.moveTo(xx, y + 20 + k * 120); ctx.lineTo(xx - 2, y + 28 + k * 120); ctx.stroke(); } }
    }
  });

  /* ---------- la gomme géante et le crayon ---------- */
  PF.module('gomme', {
    cree(e, W, o) {
      e.c0 = o.x; e.r0 = o.y; e.l = o.l || 8; e.hT = o.h || 2; e.per = o.periode || 7; e.ph = o.phase || 0; e.calque = 1;
      e.w = e.l * T; e.h = e.hT * T; e.efface = []; // [indice, type d'origine, temps de redessin]
      e.gx = -1; e.etat = 'loin';
    },
    maj(e, W, dt) {
      const t = (W.n * DT + e.ph) % e.per, vit = 420, duree = e.w / vit, alerte = 1.1;
      const a0 = e.per - duree - alerte; // la gomme arrive, se montre 1,1 s, puis traverse en « duree » secondes
      if (t < a0) { e.etat = 'loin'; e.gx = -1; }
      else if (t < a0 + alerte) { if (e.etat !== 'alerte') sig(W, 'son', { n: 'm7Gribouillis', x: e.x, y: e.y }); e.etat = 'alerte'; e.gx = e.x - T; }
      else {
        if (e.etat !== 'passe') sig(W, 'son', { n: 'm7Gomme', x: e.x, y: e.y });
        e.etat = 'passe'; e.gx = e.x + (t - a0 - alerte) * vit;
        const col = Math.floor(e.gx / T);
        if (col >= e.c0 && col < e.c0 + e.l) for (let r = e.r0; r < e.r0 + e.hT; r++) {
          const i = r * W.s.cols + col, c = PF.tuile(W, col, r);
          if ((c === 1 || c === 3) && !e.efface.some(z => z[0] === i)) { const orig = W.s.tiles[i]; W.mod[i] = 0; e.efface.push([i, orig, 2.2]); }
        }
      }
      for (let k = e.efface.length - 1; k >= 0; k--) { // le crayon redessine derrière la gomme (pas toujours pareil)
        const z = e.efface[k]; z[2] -= dt;
        if (z[2] > 0) continue;
        if (PF.chevTuile(W, W.p, z[0])) { z[2] = 0.1; continue; } // jamais sur Muski
        if (z[1] === 1 && hasard(W) < 0.22) W.mod[z[0]] = 3; else delete W.mod[z[0]];
        e.efface.splice(k, 1);
        if (k === 0) sig(W, 'crayon', { i: z[0] });
      }
    },
    reapparition(e, W) { e.efface.forEach(z => delete W.mod[z[0]]); e.efface = []; },
    dessin(ctx, e, R) {
      const W = R.W;
      // le crayon qui suit
      if (e.efface.length) { const z = e.efface[0], cx = (z[0] % W.s.cols) * T + 16, cy = Math.floor(z[0] / W.s.cols) * T; crayon(ctx, cx, cy - 4 + Math.sin(R.t * 30) * 3, R); }
      if (e.etat === 'loin') return;
      const x = e.gx, y = e.y - 8, hh = e.h + 16;
      if (e.etat === 'alerte') { ctx.fillStyle = 'rgba(58,44,74,.18)'; ctx.fillRect(e.x, e.y, e.w, e.h); ctx.strokeStyle = MINE; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]); ctx.strokeRect(e.x, e.y, e.w, e.h); ctx.setLineDash([]); }
      ctx.save(); ctx.translate(x, y + Math.sin(R.t * 20) * 2); ctx.rotate(-0.12);
      ctx.fillStyle = '#ff9db5'; ctx.strokeStyle = MINE; ctx.lineWidth = 2; D.rr(ctx, -26, 0, 52, hh, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5aa0ff'; ctx.fillRect(-26, hh * 0.45, 52, hh * 0.3); ctx.strokeRect(-26, hh * 0.45, 52, hh * 0.3);
      ctx.fillStyle = PAPIER; ctx.font = '700 9px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('GOMME', 0, hh * 0.45 + hh * 0.15 + 3);
      ctx.restore();
      if (e.etat === 'passe') for (let i = 0; i < 3; i++) { ctx.fillStyle = '#ff9db5'; ctx.fillRect(x - 30 - hash(i, Math.floor(R.t * 20)) * 30, e.y + e.h - 4 + i * 3, 4, 3); } // miettes
    }
  });
  function crayon(ctx, x, y, R) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(0.6);
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = MINE; ctx.lineWidth = 1.4; ctx.fillRect(-4, -46, 8, 38); ctx.strokeRect(-4, -46, 8, 38);
    ctx.fillStyle = '#ff8fc8'; ctx.fillRect(-4, -52, 8, 6); ctx.strokeRect(-4, -52, 8, 6);
    ctx.fillStyle = '#f3d6a8'; ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(0, 0); ctx.lineTo(4, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = MINE; ctx.beginPath(); ctx.moveTo(-1.4, -2.8); ctx.lineTo(0, 0); ctx.lineTo(1.4, -2.8); ctx.fill();
    ctx.restore();
  }

  /* ---------- la marge : gravité inversée et gauche / droite échangées ---------- */
  PF.module('marge', {
    cree(e, W, o) {
      e.zoneG = true; e.w = (o.l || 40) * T; e.h = (o.h || 10) * T; e.pg = o.periodeG || 7; e.pc = o.periodeC || 9; e.calque = -1;
    },
    phases(e, W) { // { g: 'alerte' | 'inverse' | null, c: 'alerte' | 'echange' | null }
      const t = W.n * DT, tg = t % e.pg, tc = (t + 3.4) % e.pc;
      return { g: tg >= e.pg - 4.2 && tg < e.pg - 3 ? 'alerte' : tg >= e.pg - 3 ? 'inverse' : null, c: tc >= e.pc - 3.2 && tc < e.pc - 2 ? 'alerte' : tc >= e.pc - 2 ? 'echange' : null };
    },
    dedans(e, W) { const p = W.p, x = p.x + p.w / 2, y = p.y + p.h / 2; return x >= e.x && x < e.x + e.w && y >= e.y - 3 * T && y < e.y + e.h + 3 * T; },
    q(e, W) { return this.phases(e, W).g === 'inverse' ? 2 : 0; },
    maj(e, W) {
      const ph = this.phases(e, W), m = etat(W), on = this.dedans(e, W);
      m.swap = on && ph.c === 'echange' ? 1 : 0;
      const al = on ? (ph.g === 'alerte' ? 'grav' : ph.c === 'alerte' ? 'cmd' : null) : null;
      if (al && (!m.alerte || m.alerte.k !== al)) sig(W, 'son', { n: 'm7Gribouillis' });
      m.alerte = al ? { k: al } : null;
    },
    dessin(ctx, e, R) { // la marge rouge du cahier, et ses carreaux
      ctx.strokeStyle = 'rgba(255,90,90,.75)'; ctx.lineWidth = 2.5;
      trait(ctx, [[e.x - 10, e.y - 3 * T], [e.x - 9, e.y + e.h * 0.5], [e.x - 10, e.y + e.h + 3 * T]], R, 0.8, 4);
      trait(ctx, [[e.x - 4, e.y - 3 * T], [e.x - 3, e.y + e.h * 0.5], [e.x - 4, e.y + e.h + 3 * T]], R, 0.8, 5);
    }
  });

  /* ---------- les ratures : des rangées dessinées puis barrées, en relais ---------- */
  PF.module('rature', {
    cree(e, W, o) { e.l = o.l || 4; e.groupe = o.groupe || 0; e.per = o.periode || 3; e.w = e.l * T; e.h = T; e.idx = []; for (let k = 0; k < e.l; k++) e.idx.push(o.y * W.s.cols + o.x + k); e.calque = 0; this.maj(e, W, 0); },
    fenetre(e, W) { const t = (W.n * DT + e.groupe * e.per / 2) % e.per; return t / e.per; }, // 0..1 : visible de 0 à 0,7
    maj(e, W) {
      const k = this.fenetre(e, W), vis = k < 0.7;
      e.k = k;
      for (const i of e.idx) {
        if (vis) { if (W.mod[i] !== 1 && !PF.chevTuile(W, W.p, i)) { if (W.mod[i] === 0 && k < 0.05) sig(W, 'crayon', { i }); W.mod[i] = 1; } }
        else W.mod[i] = 0;
      }
    },
    dessin(ctx, e, R) {
      const W = R.W, vis = e.k < 0.7;
      if (!vis) { ctx.strokeStyle = 'rgba(58,44,74,.4)'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 5]); ctx.strokeRect(e.x + 2, e.y + 2, e.w - 4, e.h - 4); ctx.setLineDash([]); return; }
      const dessine = Math.min(1, e.k / 0.06); // le crayon trace la rangée
      ctx.fillStyle = ROSE; ctx.fillRect(e.x, e.y, e.w * dessine, e.h);
      ctx.strokeStyle = '#e06aa8'; ctx.lineWidth = 1; hachures(ctx, e.x, e.y, e.w * dessine, e.h, R, 6);
      ctx.fillStyle = POMME; ctx.fillRect(e.x, e.y, e.w * dessine, 4);
      ctx.strokeStyle = MINE; ctx.lineWidth = 1.8; trait(ctx, [[e.x, e.y], [e.x + e.w * dessine, e.y], [e.x + e.w * dessine, e.y + e.h], [e.x, e.y + e.h], [e.x, e.y]], R, 1, e.x);
      if (dessine < 1) crayon(ctx, e.x + e.w * dessine, e.y, R);
      if (e.k > 0.52) { // la rature arrive : de plus en plus de traits
        const n = Math.ceil((e.k - 0.52) / 0.18 * 6); ctx.strokeStyle = MINE; ctx.lineWidth = 2.2;
        for (let i = 0; i < n; i++) trait(ctx, [[e.x + 2, e.y + 4 + i * 4], [e.x + e.w - 2, e.y + 6 + i * 3]], R, 1.6, i + e.x);
      }
    }
  });

  /* ---------- la tache d'encre : elle monte ---------- */
  PF.module('encre', {
    cree(e, W, o) { e.x0 = e.x; e.w = (o.l || 20) * T; e.yFond = (o.fond || 30) * T; e.yArret = (o.arret || 8) * T; e.h = e.yFond - e.yArret; e.y = e.yArret; e.niveau = e.yFond + 40; e.etat = 'attend'; e.t = 0; e.calque = 1; e.vit = (e.niveau - e.yArret) / ((o.duree || 40) - 1.4); }, // remplit la tour en « duree » s (40 par défaut)
    maj(e, W, dt) {
      const p = W.p, cx = p.x + p.w / 2;
      if (e.etat === 'attend') { if (p.mort <= 0 && cx > e.x0 + 2 * T && cx < e.x0 + e.w) { e.etat = 'monte'; e.t = 1.4; sig(W, 'son', { n: 'm7Encre' }); } return; }
      if (e.t > 0) { e.t -= dt; return; }
      if (cx > e.x0 + e.w + T && p.y + p.h < e.yArret + T) { e.etat = 'fini'; return; } // Muski est sorti par le haut
      if (e.etat === 'monte') { e.niveau = Math.max(e.yArret, e.niveau - e.vit * dt); if (W.n % 70 === 0) sig(W, 'son', { n: 'm7Encre', x: cx, y: e.niveau }); }
      if (p.mort <= 0 && cx > e.x0 && cx < e.x0 + e.w && p.y + p.h > e.niveau + 6) PF.blesser(W, cx);
    },
    reapparition(e) { e.etat = 'attend'; e.niveau = e.yFond + 40; e.t = 0; },
    dessin(ctx, e, R) {
      if (e.niveau > e.yFond + 30) return;
      const y = e.niveau, f = R.t * 3;
      ctx.fillStyle = '#1d2a6b'; ctx.beginPath(); ctx.moveTo(e.x0, e.yFond + 64);
      for (let x = 0; x <= e.w; x += 8) ctx.lineTo(e.x0 + x, y + Math.sin(f + x * 0.08) * 4 + Math.sin(f * 1.7 + x * 0.21) * 2);
      ctx.lineTo(e.x0 + e.w, e.yFond + 64); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3a52c8'; ctx.lineWidth = 2; ctx.beginPath(); for (let x = 0; x <= e.w; x += 8) { const yy = y + Math.sin(f + x * 0.08) * 4 + Math.sin(f * 1.7 + x * 0.21) * 2; x ? ctx.lineTo(e.x0 + x, yy) : ctx.moveTo(e.x0 + x, yy); } ctx.stroke();
      ctx.fillStyle = '#3a52c8'; for (let i = 0; i < 6; i++) { const k = (R.t * 0.8 + i / 6) % 1; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(e.x0 + (hash(i, 3) * e.w), y + 30 - k * 30, 3 + k * 3, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
    }
  });

  /* ========== Le boss : l'AUTRE MUSKI ==========
     Un Muski au crayon, plus grand, aux yeux en spirale. Il rejoue les gestes de Muski avec 3 s de retard (une mémoire
     de 360 pas). Il est intouchable (le toucher = un coup), sauf quand il passe sur le sol que la gomme vient d'effacer :
     il tombe à travers la page. La gomme montre sa bande 3,4 s à l'avance ; il faut y marcher tout de suite (pour que
     le double y passe 3 s plus tard), puis en sortir avant qu'elle n'efface. Cinq chutes (trois avant le test Confins 2) : il sourit, couine et devient
     une feuille qui s'envole. Muski renvoyé à la borne : tout recommence. */
  const N = 360, BANDE = 4, ALERTE = 3.4, EFFACE = 1.6;
  PF.module('autre', {
    cree(e, W, o) {
      e.boss = true; e.c0 = o.x; e.l = o.l || 30; e.fy = o.fy; e.ax0 = e.x; e.ax1 = e.x + e.l * T; e.w = e.l * T; e.h = 6 * T; e.y = (o.fy - 6) * T;
      e.strips = o.strips || [4, 20, 12, 24, 2, 16, 8, 22];
      e.buf = new Float32Array(N * 5); this.zero(e);
    },
    zero(e) { e.vies = 5; /* test Confins 2 : 5 vies au lieu de 3 */ e.etat = 'dort'; e.chutes = 0; e.pv = 5.6; e.bi = 0; e.bn = 0; e.k = 0; e.g = { ph: 'pause', t: 2 }; e.d = null; e.chute = 0; e.vu = false; e.cible = null; e.t = 0; e.lz = { ph: 'repos', t: 0, fait: false }; },
    bande(e) { const c = e.c0 + e.strips[e.k % e.strips.length]; return [c, c + BANDE - 1]; },
    maj(e, W, dt) {
      const p = W.p, pcx = p.x + p.w / 2;
      if (e.etat === 'dort') {
        if (p.mort <= 0 && pcx > e.ax0 + 2 * T && pcx < e.ax1 && Math.abs(p.y + p.h - e.fy * T) < 2 * T) {
          e.etat = 'combat'; W.arene = { x0: e.ax0, x1: e.ax1, y: e.fy * T }; PF.grilles(W, 'entree', 'fermer'); sig(W, 'autreReveil', { x: pcx, y: p.y });
        }
        e.cible = { x: e.ax0 + 6 * T, y: e.fy * T }; return;
      }
      if (e.etat === 'feuille') {
        e.t += dt; const m = etat(W); m.feuille = { x: e.fx + Math.sin(e.t * 2) * 40 + e.t * 30, y: e.fy0 - e.t * 70, a: e.t * 3 };
        if (e.t > 3.2) { e.mort = true; W.arene = null; PF.grilles(W, 'entree', 'ouvrir'); PF.grilles(W, 'sortie', 'ouvrir'); W.fini = true; }
        e.pv = 0; return;
      }
      // mémoire des gestes : la case la plus ancienne devient la position du double, puis on y écrit le présent
      const o = e.bi * 5;
      if (e.bn >= N) e.d = { x: e.buf[o], y: e.buf[o + 1], face: e.buf[o + 2], sol: e.buf[o + 3] > 0.5, rot: e.buf[o + 4] };
      e.buf[o] = p.x; e.buf[o + 1] = p.y; e.buf[o + 2] = p.face; e.buf[o + 3] = p.sol && p.mort <= 0 ? 1 : 0; e.buf[o + 4] = p.rot || 0;
      e.bi = (e.bi + 1) % N; e.bn = Math.min(N, e.bn + 1);
      // la gomme de l'arène
      const g = e.g; g.t -= dt;
      const [c0, c1] = this.bande(e);
      if (g.ph === 'alerte') {
        const ecoule = ALERTE - g.t, fc = Math.floor(pcx / T);
        if (!e.vu && ecoule >= 0.4 && ecoule <= 2.0 && p.sol && p.mort <= 0 && fc >= c0 && fc <= c1) e.vu = true;
      }
      if (g.t <= 0) {
        if (g.ph === 'pause') { g.ph = 'alerte'; g.t = ALERTE; e.vu = false; sig(W, 'son', { n: 'm7Gribouillis' }); }
        else if (g.ph === 'alerte') { g.ph = 'efface'; g.t = EFFACE; for (let c = c0; c <= c1; c++) W.mod[e.fy * W.s.cols + c] = 0; sig(W, 'son', { n: 'm7Gomme' }); }
        else if (g.ph === 'efface') { g.ph = 'redessine'; g.t = 0.7; }
        else { for (let c = c0; c <= c1; c++) delete W.mod[e.fy * W.s.cols + c]; sig(W, 'crayon', {}); g.ph = 'pause'; g.t = 1.2; e.k++; }
      }
      // le double
      if (e.chute > 0) {
        e.chute -= dt; e.dy0 += 260 * dt;
        if (e.chute <= 0) { if (e.chutes >= e.vies) { e.etat = 'feuille'; e.t = 0; e.fx = e.dx0; e.fy0 = e.fy * T - 40; W.st.ennemis++; sig(W, 'autreVaincu', { x: e.dx0, y: e.fy * T }); } }
      } else if (e.d) {
        const d = e.d, fx = Math.floor((d.x + 10) / T), sousC = Math.floor((d.y + 27) / T);
        const troue = g.ph === 'efface' && d.sol && sousC === e.fy && W.mod[e.fy * W.s.cols + fx] === 0;
        if (troue) { e.chutes++; e.chute = 1.4; e.dx0 = d.x + 10; e.dy0 = d.y; sig(W, 'autreChute', { x: d.x + 10, y: d.y }); }
        else if (p.mort <= 0 && p.invul <= 0 && !W.fini && p.x < d.x + 20 && p.x + p.w > d.x && p.y < d.y + 26 && p.y + p.h > d.y) PF.blesser(W, d.x + 10);
      }
      // test Confins 3 : « des lasers spéciaux de temps en temps » ; test Confins 4 : « plutôt une sucette qu'il envoie, un laser
      // entier est trop dur à esquiver ». Un cycle de gomme sur deux, au début de la pause (la gomme vient de redessiner) : le double
      // lève une sucette géante 0,8 s, puis la lance à hauteur de jambes vers où il regarde ; elle tourne en volant (300 px/s) jusqu'au
      // bord de l'arène. On saute par-dessus ; derrière lui, on ne risque rien.
      const lz = e.lz;
      if (lz.ph === 'repos') {
        if (g.ph !== 'pause') lz.fait = false;
        else if (!lz.fait && e.k % 2 === 1 && e.d && e.chute <= 0 && !W.fini) {
          lz.fait = true; lz.ph = 'charge'; lz.t = 0.8; lz.x = e.d.x + 10; lz.y = e.d.y + 18; lz.dir = e.d.face < 0 ? -1 : 1;
          sig(W, 'son', { n: 'm7LaserCharge', x: lz.x, y: lz.y });
        }
      } else if (lz.ph === 'charge') { lz.t -= dt; if (lz.t <= 0) { lz.ph = 'feu'; lz.sx = lz.x + lz.dir * 14; lz.rot = 0; sig(W, 'son', { n: 'm7Laser', x: lz.x, y: lz.y }); } }
      else { // la sucette vole
        lz.sx += lz.dir * 300 * dt; lz.rot += lz.dir * 14 * dt;
        if (p.mort <= 0 && p.invul <= 0 && !W.fini && p.x + p.w > lz.sx - 9 && p.x < lz.sx + 9 && p.y < lz.y + 9 && p.y + p.h > lz.y - 9) { PF.blesser(W, lz.sx); lz.ph = 'repos'; }
        else if (lz.sx < e.ax0 || lz.sx > e.ax1) lz.ph = 'repos';
      }
      // pour le robot de test : où aller (la bande pendant l'alerte, puis loin d'elle) et pv (avec une part « guide »)
      const mid = (c0 + c1 + 1) / 2 * T, gauche = mid < (e.ax0 + e.ax1) / 2;
      if (g.ph === 'alerte' && !e.vu && ALERTE - g.t < 2.0) e.cible = { x: mid, y: e.fy * T };
      else e.cible = { x: mid + (gauche ? 9 : -9) * T, y: e.fy * T };
      e.pv = (e.vies - e.chutes) + (g.ph === 'alerte' && !e.vu ? 0.5 : 0) + (e.bn < N ? 0.3 : 0);
    },
    reapparition(e, W) {
      if (e.mort || e.etat === 'dort') return;
      if (e.etat === 'feuille') return;
      const [c0, c1] = this.bande(e); for (let c = c0; c <= c1; c++) delete W.mod[e.fy * W.s.cols + c];
      this.zero(e); W.arene = null; PF.grilles(W, 'entree', 'ouvrir'); sig(W, 'autreReset', {});
    },
    dessin(ctx, e, R) {
      const W = R.W, g = e.g;
      if (e.etat === 'dort') { // une silhouette au crayon, à peine esquissée, au centre de la feuille
        ctx.globalAlpha = 0.35; dessinDouble(ctx, (e.ax0 + e.ax1) / 2 - 10, e.fy * T - 26, 1, R, 0); ctx.globalAlpha = 1; return;
      }
      if (e.etat === 'feuille') {
        const f = etat(W).feuille; if (!f) return;
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(Math.sin(f.a) * 0.6); ctx.scale(1, 0.6 + 0.4 * Math.cos(f.a * 1.3));
        ctx.fillStyle = PAPIER; ctx.strokeStyle = MINE; ctx.lineWidth = 1.5; ctx.fillRect(-18, -24, 36, 48); ctx.strokeRect(-18, -24, 36, 48);
        ctx.strokeStyle = '#9ec5ff'; ctx.lineWidth = 1; for (let y = -16; y < 24; y += 6) { ctx.beginPath(); ctx.moveTo(-16, y); ctx.lineTo(16, y); ctx.stroke(); }
        ctx.restore(); return;
      }
      // la gomme et sa bande
      const [c0, c1] = this.bande(e), bx = c0 * T, bw = (c1 - c0 + 1) * T, by = e.fy * T;
      if (g.ph === 'alerte') {
        const k = 1 - g.t / ALERTE;
        ctx.fillStyle = `rgba(58,44,74,${0.1 + 0.25 * k})`; ctx.fillRect(bx, by - 3 * T, bw, 3 * T + 6);
        ctx.strokeStyle = MINE; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]); ctx.strokeRect(bx, by, bw, T); ctx.setLineDash([]);
        const tard = ALERTE - g.t > 2.0; // le moment de marcher dans la bande est passé : croix
        ctx.strokeStyle = tard ? ROUGE : '#2fa598'; ctx.lineWidth = 2.5;
        if (tard) { trait(ctx, [[bx + 10, by - 26], [bx + bw - 10, by - 8]], R, 1.5, 1); trait(ctx, [[bx + bw - 10, by - 26], [bx + 10, by - 8]], R, 1.5, 2); }
        else for (let i = 0; i < BANDE; i++) { const px = bx + i * T + 16; ctx.beginPath(); ctx.ellipse(px - 4, by - 6, 3, 5, 0, 0, TAU); ctx.ellipse(px + 5, by - 10, 3, 5, 0, 0, TAU); ctx.stroke(); } // empreintes : « marche ici »
        gommeGeante(ctx, bx + bw / 2, by - 4 * T - 18 + Math.sin(R.t * 4) * 6, R);
      } else if (g.ph === 'efface') {
        gommeGeante(ctx, bx + bw / 2 + Math.sin(R.t * 26) * bw * 0.3, by - 30, R);
      } else if (g.ph === 'redessine') crayon(ctx, bx + bw * (1 - g.t / 0.7), by, R);
      // la sucette du double (test Confins 4, à la place du laser) : levée au-dessus de sa tête pendant la visée, puis lancée en tournant
      const lz = e.lz;
      if (lz && lz.ph === 'charge') {
        const k = 1 - lz.t / 0.8, xb = lz.dir > 0 ? e.ax1 : e.ax0;
        ctx.globalAlpha = 0.25 + 0.25 * Math.sin(R.t * 30); ctx.strokeStyle = ROUGE; ctx.lineWidth = 1.2; ctx.setLineDash([3, 9]);
        ctx.beginPath(); ctx.moveTo(lz.x, lz.y); ctx.lineTo(xb, lz.y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
        sucette(ctx, lz.x - lz.dir * 6, lz.y - 40 - 6 * k, -lz.dir * (0.4 + k * 0.9), R);
      } else if (lz && lz.ph === 'feu') sucette(ctx, lz.sx, lz.y, lz.rot, R, true);
      // le double
      if (e.chute > 0) { ctx.globalAlpha = Math.max(0, e.chute / 1.4); dessinDouble(ctx, e.dx0 - 10, e.dy0, 1, R, 1); ctx.globalAlpha = 1; }
      else if (e.d) dessinDouble(ctx, e.d.x, e.d.y, e.d.face, R, 0, e.d.rot);
      else { ctx.globalAlpha = 0.25 + 0.25 * Math.sin(R.t * 8); dessinDouble(ctx, (e.ax0 + e.ax1) / 2 - 10, e.fy * T - 26, 1, R, 0); ctx.globalAlpha = 1; }
    }
  });
  function sucette(ctx, x, y, a, R, vole) { // sucette géante au crayon : bâton blanc, disque à spirale rose et turquoise
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.strokeStyle = MINE; ctx.lineWidth = 1.5; ctx.fillStyle = PAPIER;
    if (!vole) { ctx.fillRect(-1.5, 6, 3, 20); ctx.strokeRect(-1.5, 6, 3, 20); }
    else { ctx.fillRect(-1.5, 6, 3, 9); ctx.strokeRect(-1.5, 6, 3, 9); }
    ctx.fillStyle = ROSE; ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = TURQ; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i <= 24; i++) { const t = i / 24 * TAU * 2, r = 1 + i / 24 * 6; i ? ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r) : ctx.moveTo(Math.cos(t) * r, Math.sin(t) * r); }
    ctx.stroke(); ctx.restore();
    if (vole) { ctx.strokeStyle = MINE; ctx.lineWidth = 1; ctx.globalAlpha = 0.5; trait(ctx, [[x - 14, y - 4], [x - 26, y - 4]], R, 1); trait(ctx, [[x + 14, y + 4], [x + 26, y + 4]], R, 1, 2); ctx.globalAlpha = 1; }
  }
  function gommeGeante(ctx, x, y, R) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.2 + Math.sin(R.t * 3) * 0.08);
    ctx.fillStyle = '#ff9db5'; ctx.strokeStyle = MINE; ctx.lineWidth = 2; D.rr(ctx, -50, -18, 100, 40, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5aa0ff'; ctx.fillRect(-10, -18, 34, 40); ctx.strokeRect(-10, -18, 34, 40);
    ctx.restore();
  }
  /* L'Autre Muski : le robot de Muski redessiné au crayon gris, 1,35 fois plus grand, yeux en spirale. (x, y) = coin de la boîte de Muski. */
  function dessinDouble(ctx, x, y, face, R, tombe, rot) {
    const k = 1.35, cx = x + 10, bas = y + 26;
    ctx.save(); ctx.translate(cx, bas); if (rot) ctx.rotate(rot); if (tombe) ctx.rotate(Math.sin(R.t * 12) * 0.4); ctx.scale((face < 0 ? -1 : 1) * k, k);
    ctx.fillStyle = 'rgba(210,205,225,.85)'; ctx.strokeStyle = MINE; ctx.lineWidth = 1.4;
    D.rr(ctx, -9, -20, 18, 15, 3); ctx.fill(); ctx.stroke(); // corps
    D.rr(ctx, -8, -34, 16, 13, 4); ctx.fill(); ctx.stroke(); // tête
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(1, -40); ctx.stroke(); ctx.beginPath(); ctx.arc(1, -41, 1.8, 0, TAU); ctx.fillStyle = '#ff7ac6'; ctx.fill();
    ctx.fillStyle = 'rgba(210,205,225,.85)'; ctx.fillRect(-7, -5, 5, 5); ctx.strokeRect(-7, -5, 5, 5); ctx.fillRect(2, -5, 5, 5); ctx.strokeRect(2, -5, 5, 5); // pieds
    for (const ex of [-3.5, 3.5]) { ctx.beginPath(); for (let i = 0; i < 14; i++) { const a = i * 0.9 + R.t * 6, r = 0.3 + i * 0.17; i ? ctx.lineTo(ex + Math.cos(a) * r, -28 + Math.sin(a) * r) : ctx.moveTo(ex, -28); } ctx.stroke(); } // yeux en spirale
    ctx.strokeStyle = 'rgba(58,44,74,.35)'; ctx.beginPath(); for (let i = 0; i < 5; i++) { ctx.moveTo(-8 + i * 3, -19); ctx.lineTo(-5 + i * 3, -7); } ctx.stroke(); // hachures
    ctx.restore();
  }

  /* ---------- habillage : contours au crayon, tuiles redessinées, bulles, alertes, barre du boss ---------- */
  const PHRASES = ['Je l’avais fait exprès.', 'C’est le crayon.', 'Ça compte pas.', 'Qui a dessiné ça ?', 'J’étais en train de réfléchir.', 'Oups. Mais avec style.'];
  let bulles = [], bullesW = null;
  PF.module('m7ciel', { // une fois par niveau : il couvre tout le niveau (jamais caché par la caméra)
    cree(e, W) { e.x = 0; e.y = 0; e.w = W.s.W; e.h = W.s.H; e.solAv = true; e.vyAv = 0; etat(W); },
    maj(e, W, dt) {
      const p = W.p, m = etat(W);
      if (p.sol && !e.solAv && e.vyAv > 260 && p.mort <= 0) sig(W, 'son', { n: 'm7Couin' }); // chaque atterrissage : le canard en caoutchouc
      e.solAv = p.sol; e.vyAv = p.vy;
      if (m.nuage > 0) m.nuage -= dt;
    },
    reapparition(e, W) { sig(W, 'phrase', { texte: PHRASES[Math.floor(hasard(W) * PHRASES.length)] }); },
    dessin(ctx, e, R) {
      const W = R.W, st = W.s, P = R.pal;
      if (bullesW !== W) { bulles = []; bullesW = W; }
      if (W.m7ev && W.m7ev.length) { for (const q of W.m7ev) effet(q, W, R); W.m7ev.length = 0; }
      const c0 = Math.max(0, Math.floor((R.cam.x - R.vw) / T)), c1 = Math.min(st.cols - 1, Math.floor((R.cam.x + R.vw) / T));
      const r0 = Math.max(0, Math.floor((R.cam.y - R.vh) / T)), r1 = Math.min(st.rows - 1, Math.floor((R.cam.y + R.vh) / T));
      const plein = (x, y) => { const c = PF.tuile(W, x, y); return c === 1 || c === 2 || c === 9 || c === 11; };
      ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1; x++) {
        const i = y * st.cols + x, m = W.mod[i], c = m === undefined ? st.tiles[i] : m, X = x * T, Y = y * T;
        if (m === 1) { // tuile redessinée au crayon (le moteur ne dessine pas les tuiles modifiées)
          if (W.ents.some(o => o.type === 'rature' && o.idx.includes(i))) continue; // les ratures se dessinent elles-mêmes
          ctx.fillStyle = P.roche[0]; ctx.fillRect(X, Y, T, T); ctx.strokeStyle = '#e06aa8'; ctx.lineWidth = 1; hachures(ctx, X, Y, T, T, R); ctx.lineWidth = 1.8;
        } else if (m === 3) { ctx.fillStyle = POMME; ctx.fillRect(X, Y, T, 5); ctx.strokeStyle = MINE; trait(ctx, [[X, Y], [X + T, Y + 1]], R, 1, i); trait(ctx, [[X + 3, Y + 5], [X + 16, Y + 13], [X + 29, Y + 5]], R, 1, i + 1); continue; }
        if (c !== 1 && c !== 9) continue;
        ctx.strokeStyle = MINE; // contours qui tremblent, ombre turquoise dessous
        if (!plein(x, y - 1)) trait(ctx, [[X, Y], [X + T / 2, Y], [X + T, Y]], R, 1.1, i);
        if (!plein(x - 1, y)) trait(ctx, [[X, Y], [X, Y + T]], R, 1.1, i + 2);
        if (!plein(x + 1, y)) trait(ctx, [[X + T, Y], [X + T, Y + T]], R, 1.1, i + 3);
        if (!plein(x, y + 1)) { trait(ctx, [[X, Y + T], [X + T, Y + T]], R, 1.1, i + 4); ctx.strokeStyle = TURQ; ctx.globalAlpha = 0.7; trait(ctx, [[X + 2, Y + T + 3], [X + T - 2, Y + T + 3]], R, 1, i + 5); ctx.globalAlpha = 1; }
      }
    }
  });
  PF.module('m7dessus', { // par-dessus tout : bulles, gribouillis d'alerte (à l'écran), barre de l'Autre Muski
    cree(e, W) { e.x = 0; e.y = 0; e.w = W.s.W; e.h = W.s.H; e.calque = 1; },
    dessin(ctx, e, R) {
      const W = R.W, p = W.p;
      bulles = bulles.filter(b => (b.t += 1 / 60) < b.d);
      for (const b of bulles) { const a = Math.min(1, (b.d - b.t) * 3), x = b.suit ? p.x + p.w / 2 : b.x, y = b.suit ? p.y - 6 : b.y; bulle(ctx, x, y - b.t * 6, b.texte, a); }
      // écran : gribouillis d'alerte, barre du boss
      ctx.save(); ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
      const m = etat(W), w = R.sw;
      if (m.alerte) {
        const x = w / 2, y = 92;
        ctx.strokeStyle = '#ff7ac6'; ctx.lineWidth = 3; gribouillis(ctx, x, y, 44, R, 10, 1);
        ctx.fillStyle = PAPIER; ctx.beginPath(); ctx.arc(x, y, 26, 0, TAU); ctx.fill(); ctx.strokeStyle = MINE; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.lineWidth = 3.5; ctx.lineCap = 'round';
        if (m.alerte.k === 'grav') { trait(ctx, [[x, y + 14], [x, y - 14]], R, 1, 1); trait(ctx, [[x - 8, y - 6], [x, y - 15], [x + 8, y - 6]], R, 1, 2); trait(ctx, [[x - 8, y + 6], [x, y + 15], [x + 8, y + 6]], R, 1, 3); }
        else { trait(ctx, [[x - 15, y - 5], [x + 15, y - 5]], R, 1, 4); trait(ctx, [[x + 8, y - 11], [x + 15, y - 5], [x + 8, y + 1]], R, 1, 5); trait(ctx, [[x + 15, y + 7], [x - 15, y + 7]], R, 1, 6); trait(ctx, [[x - 8, y + 1], [x - 15, y + 7], [x - 8, y + 13]], R, 1, 7); }
      }
      const b = W.ents.find(o => o.type === 'autre' && !o.mort && o.etat === 'combat');
      if (b) {
        const nv = b.vies || 3, lw = 112 + nv * 34 + 4, x = w / 2 - lw / 2, y = R.sh - 46;
        ctx.fillStyle = 'rgba(255,253,242,.92)'; D.rr(ctx, x, y, lw, 30, 6); ctx.fill(); ctx.strokeStyle = MINE; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = MINE; ctx.font = '700 10px "Chakra Petch", sans-serif'; ctx.textAlign = 'left'; ctx.fillText('L’AUTRE MUSKI', x + 10, y + 19);
        for (let i = 0; i < nv; i++) { const on = i < nv - b.chutes; ctx.fillStyle = on ? '#ff7ac6' : 'rgba(58,44,74,.15)'; D.rr(ctx, x + 112 + i * 34, y + 9, 28, 12, 3); ctx.fill(); ctx.strokeStyle = MINE; ctx.lineWidth = 1.2; ctx.stroke(); }
      }
      ctx.restore();
    }
  });
  function effet(q, W, R) {
    const p = W.p, loin = q.x != null && Math.abs(q.x - p.x) > 26 * T;
    switch (q.k) {
      case 'son': if (!loin && R.son) PF.son(q.n); break;
      case 'pardon': PF.son('m7Pardon'); bulles.push({ x: q.x, y: q.y, texte: 'pardon', t: 0, d: 1.4 }); break;
      case 'phrase': bulles.push({ suit: true, texte: q.texte, t: 0, d: 2.4 }); break;
      case 'fusion': PF.son('m7Fusion'); R.gerbe(q.x, q.y, 14, '#7ad7ff', 200, 200); bulles.push({ x: q.x, y: q.y - 14, texte: 'enfin !', t: 0, d: 1.4 }); break;
      case 'tremplin': R.anneau(q.x, q.y, '#ffe14a', 40); break;
      case 'crayon': if (R.son) PF.son('m7Crayon'); break;
      case 'autreReveil': PF.son('m7Rire'); PF.musique('autreMuski'); R.shake = 6; R.bandeau('L’AUTRE MUSKI', 'Il refait tout ce que tu fais, 3 s plus tard. Fais-le passer sous la gomme.', { c: '#ff7ac6', place: 'haut', d: 4.5, grand: true }); break;
      case 'autreChute': PF.son('m7Chute'); PF.son('pfBossTouche'); R.shake = 8; R.gerbe(q.x, q.y + 20, 20, '#d2cde1', 260, 200); break;
      case 'autreVaincu': PF.son('m7Rire'); PF.son('m7Feuille'); PF.musique(W.s.def.musique); R.flash = 0.5; R.flashC = '255,253,242'; break;
      case 'autreReset': PF.musique(W.s.def.musique); break;
    }
  }

  /* ---------- gribouillis de décor (sans collision) ---------- */
  PF.module('m7doodle', {
    cree(e, W, o) { e.quoi = o.quoi; e.calque = -1; e.w = 4 * T; e.h = 4 * T; e.y -= 3 * T; e.taille = o.taille || 1; },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y + e.h, s = e.taille; ctx.strokeStyle = 'rgba(58,44,74,.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      switch (e.quoi) {
        case 'chaussette': trait(ctx, [[x, y - 70 * s], [x + 10 * s, y - 30 * s], [x + 40 * s, y - 20 * s], [x + 44 * s, y - 34 * s], [x + 22 * s, y - 44 * s], [x + 18 * s, y - 70 * s], [x, y - 70 * s]], R, 1.4); break;
        case 'soleil': gribouillis(ctx, x + 40, y - 90, 26 * s, R, 7); for (let i = 0; i < 9; i++) { const a = i * TAU / 9; trait(ctx, [[x + 40 + Math.cos(a) * 34 * s, y - 90 + Math.sin(a) * 34 * s], [x + 40 + Math.cos(a) * 48 * s, y - 90 + Math.sin(a) * 48 * s]], R, 1.2, i); } break;
        case 'signature': ctx.font = 'italic 700 28px Georgia, serif'; ctx.fillStyle = 'rgba(58,44,74,.6)'; ctx.fillText('M.', x + 20, y - 20); trait(ctx, [[x + 14, y - 12], [x + 70, y - 16]], R, 1, 3); break;
        case 'fleche': trait(ctx, [[x, y - 40], [x + 80, y - 40]], R, 1.2); trait(ctx, [[x + 66, y - 52], [x + 80, y - 40], [x + 66, y - 28]], R, 1.2, 2); break;
        case 'rature': for (let i = 0; i < 7; i++) trait(ctx, [[x, y - 60 + i * 6], [x + 90, y - 64 + i * 7]], R, 2, i); break;
        case 'garock': { // un plan de Garock… à l'envers
          ctx.save(); ctx.translate(x + 60, y - 60); ctx.rotate(Math.PI);
          trait(ctx, [[-60, 10], [-40, 10], [-40, -10], [-15, -10], [-15, 10], [10, 10], [10, -20], [34, -20], [34, 10], [60, 10]], R, 1.2);
          trait(ctx, [[-50, 24], [50, 24]], R, 1, 5); ctx.font = '700 12px "Chakra Petch", sans-serif'; ctx.fillStyle = 'rgba(58,44,74,.6)'; ctx.textAlign = 'center'; ctx.fillText('GAROCK', 0, 40);
          ctx.restore(); break;
        }
      }
    }
  });

  /* Les Éclats du Signal deviennent des trombones dans le Brouillon. */
  const eclatDessin = PF.MOD.eclat.dessin;
  PF.MOD.eclat.dessin = function (ctx, e, R) {
    if (!(R.W && R.W.s.def.monde === 'M7')) return eclatDessin.call(this, ctx, e, R);
    const cx = e.x + 10, cy = e.y + 11 + Math.sin(R.t * 2.2) * 3;
    D.halo(ctx, cx, cy, 30, '#ff7ac6', (0.3 + 0.15 * Math.sin(R.t * 5)) * (e.deja ? 0.4 : 1));
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(0.4 + Math.sin(R.t * 1.3) * 0.25); ctx.globalAlpha = e.deja ? 0.4 : 1;
    ctx.strokeStyle = '#c9ced6'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-3, 8); ctx.lineTo(-3, -6); ctx.arc(0, -6, 3, Math.PI, 0); ctx.lineTo(3, 9); ctx.arc(-1, 9, 4, 0, Math.PI); ctx.lineTo(-5, -9); ctx.arc(0, -9, 5, Math.PI, 0); ctx.lineTo(5, 4); ctx.stroke();
    ctx.restore(); ctx.globalAlpha = 1;
  };

  /* ---------- le fond : une feuille quadrillée, des gribouillis qui tremblent ---------- */
  function fond(ctx, o) {
    const { w, h, cx, cy, s, R } = o;
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f7de86'); g.addColorStop(1, MOUT);
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const pas = 26 * s, ox = ((-cx * 0.4 * s) % pas + pas) % pas, oy = ((-cy * 0.4 * s) % pas + pas) % pas; // carreaux
    ctx.strokeStyle = 'rgba(80,140,220,.22)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = ox; x < w; x += pas) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = oy; y < h; y += pas) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    // collines au feutre (deux plans), soleil gribouillé, ratures
    const f = tremble(R);
    const plan = (k, base, amp, col, rempli) => {
      const l = cx * k * s; ctx.beginPath(); ctx.moveTo(-20, h);
      for (let x = -20; x <= w + 40; x += 40) { const X = x + l, yy = base - amp * (0.5 + 0.5 * Math.sin(X * 0.006 / s) * Math.cos(X * 0.0023 / s)) + (hash(Math.floor(X / 40), f) - 0.5) * 3; ctx.lineTo(x - (l % 40), yy); }
      ctx.lineTo(w + 40, h); ctx.closePath(); if (rempli) { ctx.fillStyle = rempli; ctx.fill(); } ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    };
    plan(0.12, h * 0.66 - cy * 0.04 * s, 90 * s, 'rgba(58,44,74,.35)', 'rgba(182,255,106,.22)');
    plan(0.3, h * 0.8 - cy * 0.1 * s, 60 * s, 'rgba(58,44,74,.45)', 'rgba(255,143,200,.25)');
    ctx.strokeStyle = 'rgba(255,120,60,.6)'; ctx.lineWidth = 2.2; gribouillis(ctx, w * 0.82 - cx * 0.02 * s, h * 0.18, 34 * s, R, 8, 2);
    ctx.strokeStyle = 'rgba(58,44,74,.25)'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) { const X = ((i * 520 - cx * 0.2) * s % (w + 300) + w + 300) % (w + 300) - 150, Y = h * (0.25 + 0.12 * (i % 2)); for (let j = 0; j < 4; j++) trait(ctx, [[X, Y + j * 5], [X + 70 * s, Y - 6 + j * 6]], R, 1.6, i * 7 + j); }
  }

  /* Salle d'essai du Brouillon (?scenario=confins-m7-pouvoir) : la salle commune, avec l'habillage au crayon
     (contours, sons, bulles) et un canard, une chaussette et un nuage pour essayer le pouvoir flou. Seulement pour M7. */
  const salleCommune7 = PF.salleEssai;
  PF.salleEssai = def => {
    const d = salleCommune7(def);
    if (!def || def.monde !== 'M7') return d;
    const k = d.essaiDecalage || 0;
    d.sections = d.sections.map((s, i) => i ? s : Object.assign({}, s, {
      lignes: s.lignes.map((r, y) => y === 12 ? r.slice(0, 40 + k) + 'o' + r.slice(41 + k) : y === 6 ? r.slice(0, 26 + k) + 'Z' + r.slice(27 + k) : y === 9 ? r.slice(0, 48 + k) + 'W' + r.slice(49 + k) : r),
      objets: (s.objets || []).concat([{ type: 'm7ciel', x: 0, y: 0 }, { type: 'm7dessus', x: 0, y: 0 }])
    }));
    return d;
  };

  /* ========== Le niveau ========== */
  function grille(w, h, ops) {
    const g = Array.from({ length: h }, () => Array(w).fill('.'));
    for (const [c, x0, y0, x1 = x0, y1 = y0] of ops) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c;
    return g.map(r => r.join(''));
  }
  const H = 30, M6 = PF.NIVEAUX.find(n => n.monde === 'M6');

  PF.niveau({
    id: 'brouillon',
    renfort: { type: 'chaussette', n: 2 }, // test Confins 1 : plus d'ennemis (monde.js, renfort)
    nom: 'Le Brouillon',
    resume: 'La balise de l’Arche a renvoyé des coordonnées qui ne correspondent à rien. Ici, tout est dessiné au crayon.',
    monde: 'M7',
    test: {
      boss: { x: 312, y: 6, pouvoir: 'flou' },   // ?scenario=confins-m7-boss : à la dernière borne, devant l'arène
      route: [                                       // points de passage du robot (colonnes et lignes de la grande grille)
        { x: 10, y: 25, n: 'socle flou' }, { x: 30, y: 25 }, { x: 58, y: 25 }, { x: 62, y: 25, n: 'pont' }, { x: 74, y: 25 }, { x: 84, y: 25, n: 'borne 1' },
        { x: 100, y: 25, n: 'marge' }, { x: 120, y: 25 }, { x: 140, y: 25 }, { x: 160, y: 25 }, { x: 175, y: 25 }, { x: 186, y: 25 },
        { x: 199, y: 25, n: 'ratures' }, { x: 204, y: 23 }, { x: 211, y: 22 }, { x: 218, y: 21 }, { x: 225, y: 22 }, { x: 232, y: 23 }, { x: 239, y: 22 }, { x: 246, y: 21 }, { x: 253, y: 22 }, { x: 260, y: 23 }, { x: 267, y: 23 }, { x: 276, y: 25, n: 'borne 2' },
        { x: 286, y: 25, n: 'encre' }, { x: 286, y: 22 }, { x: 289, y: 22 }, { x: 295, y: 19 }, { x: 292, y: 19 }, { x: 287, y: 16 }, { x: 289, y: 16 }, { x: 295, y: 13 }, { x: 292, y: 13 }, { x: 286, y: 10 }, { x: 289, y: 10 }, { x: 295, y: 7 }, { x: 301, y: 6 },
        { x: 312, y: 6, n: 'borne 3' }, { x: 318, y: 6, n: 'arène' }, { boss: true, n: 'Autre Muski' }
      ]
    },
    tempsObjectif: 160, // 2:40, demandé au test final des Confins (robot de test : 74,13 s sans dégât, pouvoir flou seul, boss compris)
    musique: 'brouillon',
    replique: '',
    physique: { reglages: { run: 262, runVite: 425 } }, // tout est un peu plus nerveux
    palette: {
      ciel: ['#f7de86', '#f5d66e', MOUT], lointain: '#e8c25a', moyen: '#e0b84a', brume: 'rgba(0,0,0,0)',
      roche: [ROSE, '#ff9fd0'], rocheBord: [POMME, '#7cc843'], herbe: '#b6ff6a', cristal: [TURQ, '#e8fffb'],
      metal: ['#5ad1c4', '#2fa598', '#b8fff6']
    },
    blindage: { plaque: PAPIER, ombre: '#e4dcc4', reflet: 'rgba(255,255,255,.8)', rivet: '#d9c37a' }, // trois bouts de papier scotchés
    fond,
    deplacement: M6 && M6.deplacement, // la gravité inversée de la marge (repère de Muski, voir mondes/m6.js)
    commandes(W, inp) { // gauche et droite échangées (la marge, le nuage confus)
      const m = W.m7; if (!m || W.pilote) return inp;
      if (!((m.swap ? 1 : 0) ^ (m.nuage > 0 ? 1 : 0))) return inp;
      return Object.assign({}, inp, { g: inp.d, d: inp.g });
    },
    fin(balise) { // pas de balise ni de réplique : la feuille de l'Autre Muski s'envole, et c'est l'outro
      return [
        { bandes: 1, duree: 0.6, enFond: true },
        { appel: (W, R) => { const f = W.m7 && W.m7.feuille; if (f) R.camScript = { x: f.x, y: f.y, z: 1.25, v: 2, vz: 2 }; } },
        { attendre: 1.6 },
        { fondu: 1, duree: 0.9 }
      ];
    },
    sections: [
      { // 1 · la page blanche : la gomme efface, le crayon redessine. Éclat 1 en haut des plateformes gommées.
        // Éclat 2 : au bout d'un saut de 8 tuiles depuis la corniche au-dessus de la borne (réacteur : socle sur la corniche).
        nom: 'La page blanche', decalage: 0, largeur: 90,
        lignes: grille(90, H, [
          ['#', 0, 26, 62, 29], ['#', 63, 26, 73, 26], ['#', 74, 26, 89, 29],
          ['#', 37, 23, 38, 25], ['#', 41, 20, 44, 20], ['#', 47, 20, 50, 20], ['1', 48, 19],
          ['-', 74, 23, 75, 23], ['#', 76, 21, 80, 21], ['J', 78, 20], ['#', 89, 21], ['2', 89, 20],
          ['@', 3, 25], ['Y', 8, 25], ['O', 30, 25], ['o', 44, 25], ['o', 55, 25], ['P', 84, 25], ['W', 68, 21] /* test Confins 2 : un canard de plus */
        ]),
        objets: [
          { type: 'm7ciel', x: 0, y: 0 }, { type: 'm7dessus', x: 0, y: 0 },
          { type: 'panneau', icone: 'marcher', x: 5, y: 25 },
          { type: 'panneau', icone: 'sauter', x: 14, y: 25 },
          { type: 'panneau', icone: 'danger', x: 60, y: 25 },
          { type: 'gomme', x: 36, y: 19, l: 16, h: 3, periode: 8, phase: 0 },
          { type: 'gomme', x: 63, y: 26, l: 11, h: 1, periode: 6.5, phase: 2 },
          { type: 'm7doodle', quoi: 'soleil', x: 18, y: 18 },
          { type: 'm7doodle', quoi: 'chaussette', x: 24, y: 25 },
          { type: 'm7doodle', quoi: 'fleche', x: 66, y: 22 }
        ]
      },
      { // 2 · la marge : la page se retourne (gravité inversée 3 s), gauche et droite s'échangent 2 s.
        nom: 'La marge', decalage: 0, largeur: 100,
        lignes: grille(100, H, [
          ['#', 0, 26, 99, 29], ['#', 0, 14, 99, 15],
          ['^', 22, 25, 24, 25], ['^', 52, 25, 55, 25], ['v', 36, 16, 39, 16], ['v', 70, 16, 73, 16],
          ['o', 62, 25], ['Z', 45, 19], ['W', 84, 20]
        ]),
        objets: [
          { type: 'marge', x: 4, y: 16, l: 88, h: 10, periodeG: 7, periodeC: 9 },
          { type: 'panneau', icone: 'danger', x: 7, y: 25 },
          { type: 'm7doodle', quoi: 'rature', x: 30, y: 13 },
          { type: 'm7doodle', quoi: 'rature', x: 76, y: 13 }
        ]
      },
      { // 3 · les ratures : le niveau se redessine en direct, deux groupes de rangées qui se relaient au-dessus du vide.
        nom: 'Les ratures', decalage: 0, largeur: 90,
        lignes: grille(90, H, [
          ['#', 0, 26, 9, 29], ['#', 81, 26, 89, 29], ['W', 46, 18], ['W', 22, 17] /* test Confins 2 : un canard de plus */, ['P', 86, 25]
        ]),
        objets: [
          ...[[12, 24, 0], [19, 23, 1], [26, 22, 0], [33, 23, 1], [40, 24, 0], [47, 23, 1], [54, 22, 0], [61, 23, 1], [68, 24, 0], [75, 24, 1]]
            .map(([x, y, g]) => ({ type: 'rature', x, y, l: 4, groupe: g, periode: 3 })),
          { type: 'm7doodle', quoi: 'garock', x: 34, y: 10 },
          { type: 'panneau', icone: 'danger', x: 6, y: 25 }
        ]
      },
      { // 4 · la tache d'encre : montée sans borne, l'encre monte derrière Muski. Éclat 3 : derrière la fausse paroi, à gauche.
        nom: 'La tache d’encre', decalage: 0, largeur: 26,
        lignes: grille(26, H, [
          ['#', 0, 26, 25, 29], ['#', 0, 0, 2, 8], ['#', 0, 11, 2, 21], ['#', 0, 9, 0, 10], ['x', 2, 9, 2, 10], ['3', 1, 10],
          ['#', 24, 8, 25, 25], ['#', 19, 7, 25, 7],
          ['-', 2, 23, 9, 23], ['-', 12, 20, 19, 20], ['-', 4, 17, 9, 17], ['-', 12, 14, 20, 14], ['-', 3, 11, 9, 11], ['-', 12, 8, 18, 8],
          // test Confins 3 : « la montée juste avant le boss doit être dure » — chaussettes sur les passerelles, canards entre elles
          ['o', 17, 19], ['o', 5, 16], ['o', 18, 13], ['o', 7, 10], ['W', 10, 21], ['W', 11, 15], ['W', 10, 9] /* test Confins 4 : plus de nuage dans la montée */
        ]),
        objets: [
          { type: 'encre', x: 0, l: 24, fond: 30, arret: 8, duree: 30 }, // 30 s au lieu de 40 (test Confins 3)
          { type: 'gomme', x: 12, y: 14, l: 9, h: 1, periode: 5, phase: 1 },   // deux passerelles que la gomme efface en passant
          { type: 'gomme', x: 3, y: 11, l: 7, h: 1, periode: 5.5, phase: 3.5 }
        ]
      },
      { // 5 · le centre de la feuille : l'Autre Muski. Le sol de l'arène n'a qu'une tuile d'épaisseur.
        nom: 'Le centre de la feuille', decalage: 0, largeur: 50,
        lignes: grille(50, H, [
          ['#', 0, 7, 9, 9], ['#', 10, 7, 41, 7], ['#', 42, 7, 49, 9],
          ['-', 15, 4, 17, 4], ['-', 34, 4, 36, 4], ['P', 6, 6]
        ]),
        objets: [
          { type: 'grille', role: 'entree', x: 9, y: 3, h: 4 },
          { type: 'grille', role: 'sortie', x: 42, y: 3, h: 4 },
          { type: 'autre', x: 10, y: 7, l: 32, fy: 7 },
          { type: 'm7doodle', quoi: 'signature', x: 44, y: 6 }
        ]
      }
    ]
  });
})(window.F);
