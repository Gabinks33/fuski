/* Fuski · Les Confins · M5 · Givre · le Lac des geysers (lot L4).

   TOUT le monde M5 vit dans ce fichier : son pouvoir (PF.pouvoir), ses ennemis et son boss (PF.module),
   ses tuiles ou objets particuliers, son fond (champ fond), ses musiques et ses sons (F.Sfx.ajouteTheme / ajouteSon),
   sa réplique à la balise (champ replique), et le niveau lui-même (PF.niveau({ monde: 'M5', … })).
   Conception : fuski-concept-valide.html, section « Les Confins M1 à M7 », bloc M5. Guides : niveaux/faille.js
   (format d'un niveau), pouvoirs.js (ajouter un pouvoir), sequences.js (cinématiques).

   CE QUE M5 AJOUTE (caractères de grille réservés à M5 : c d f s M N)
     f  glace : solide, glissante sous les pieds (on freine mal), la seule surface où les crampons accrochent.
        Au chargement, les « f » deviennent de la roche pour le moteur et sont notés dans W.s.glace (partagé,
        jamais copié) ; le module « givre » les redessine en glace par-dessus les tuiles.
     c  socle des Crampons (le pouvoir du monde)
     d  geyser en cadence (réglages dans objets : l, h, periode, duree, phase, force)
     s  stalactite piégée        M  méduse de givre        N  phoque mécanique
   OBJETS PROPRES À M5 (champ « objets » d'une section)
     { type: 'givre' }   le régisseur du monde : glace (glisse et dessin), gel de Muski, caméra dézoomée (champ
                         zoom du niveau), sons et effets de M5, barre de la Reine. Un seul, dans la section 1.
                         Prendre les crampons dans une salle d'essai le pose tout seul (les parois y deviennent de la glace).
     { type: 'geyser', x, y, l, h, periode, duree, phase, force }   bouche en (x, y), colonne de h tuiles, l tuiles de large
     { type: 'reine', x, y, arene: [col début, col fin] }           la Reine des geysers, au-dessus de la bouche (x, y)
     { type: 'panneauGivre', icone: 'crampons' | 'glace' | 'geyser', x, y }
   Événements propres à M5 : W.m5 (file à part ; le module « givre » la lit au dessin, le robot l'ignore).
   Robot : outils/bot-plateforme.js lit test.route ; la Reine porte e.boss, e.pv (vie moins les paliers : geysers bouchés, pression) et e.cible (où aller). */
(function (F) {
  const PF = F.PF, T = PF.T, DT = PF.DT, C = PF.COUL, D = PF.D, chev = PF.chev, TAU = Math.PI * 2;
  const appr = (v, c, d) => v < c ? Math.min(c, v + d) : Math.max(c, v - d);
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const hash = (x, y) => { let h = x * 374761393 + y * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const GLACE_CODE = 51;            // code provisoire des « f » dans la grille (converti en roche au chargement)
  const GLISSE = { acc: 620, dec: 240 }; // sur la glace : accélération et freinage au sol (Garock : 2300 / 2900)
  const BLEU = '#8fd3ff', BLANC = '#eaf8ff', NUIT = '#06121c', ORANGE = '#ff8a5b';

  /* ---------- Légende : caractères réservés à M5 ---------- */
  PF.LEGENDE.tuiles.f = GLACE_CODE;
  Object.assign(PF.LEGENDE.objets, { d: { type: 'geyser' }, s: { type: 'stalactite' }, M: { type: 'meduse' }, N: { type: 'phoque' } });
  const ev5 = (W, k, o) => { (W.m5 || (W.m5 = [])).push(Object.assign({ k }, o)); };
  const evProche = (W, e, k, o) => { const p = W.p; if (Math.abs(p.x - e.x) < T * 34 && Math.abs(p.y - e.y) < T * 22) ev5(W, k, Object.assign({ x: e.x + e.w / 2, y: e.y + e.h / 2 }, o)); };
  PF.glace = (W, cx, cy) => !!(W.s.glace && W.s.glace.has(cy * W.s.cols + cx));
  function preparerGlace(W) {
    const s = W.s; if (s.glace) return;
    s.glace = new Set();
    for (let i = 0; i < s.tiles.length; i++) if (s.tiles[i] === GLACE_CODE) { s.tiles[i] = 1; s.glace.add(i); }
    if (s.glace.size) return;
    // aucun « f » (salle d'essai) : les faces verticales des murs deviennent de la glace, pour essayer les crampons
    for (let i = 0; i < s.tiles.length; i++) {
      if (s.tiles[i] !== 1) continue;
      const cx = i % s.cols, cy = Math.floor(i / s.cols);
      if (cy < s.rows - 3 && ((cx > 0 && s.tiles[i - 1] === 0) || (cx < s.cols - 1 && s.tiles[i + 1] === 0))) s.glace.add(i);
    }
  }
  const surGlace = (W, p) => { const cy = Math.floor((p.y + p.h + 1) / T); for (let cx = Math.floor(p.x / T); cx <= Math.floor((p.x + p.w - 0.01) / T); cx++) if (PF.glace(W, cx, cy)) return true; return false; };
  /* Une paroi de glace touche Muski du côté c (-1 gauche, 1 droite) ? */
  function paroi(W, p, c) {
    const cx = Math.floor((c > 0 ? p.x + p.w + 1 : p.x - 1) / T);
    for (let cy = Math.floor((p.y + 4) / T); cy <= Math.floor((p.y + p.h - 4) / T); cy++) if (PF.glace(W, cx, cy) && PF.solide(W, cx, cy)) return true;
    return false;
  }

  /* ========== Le pouvoir : les CRAMPONS ==========
     Tenir Espace contre une paroi de glace : Muski s'y accroche (il glisse à peine). Saut accroché = saut de paroi ;
     en tenant la direction de la paroi, il repart vers elle et grimpe ; sinon il part loin (de mur en mur).
     Au sol, tenir Espace : les crampons mordent, Muski ne glisse plus. N'accroche que la glace. */
  PF.pouvoir('crampons', {
    nom: 'Crampons', c: BLEU, lettre: 'c',
    aide: 'Tiens Espace contre la glace pour t’accrocher et sauter de paroi en paroi · au sol, plus de glissade',
    icone(ctx) { ctx.fillRect(-7, -7, 14, 5); ctx.beginPath(); for (let k = -6; k <= 6; k += 4) { ctx.moveTo(k - 2, -2); ctx.lineTo(k, 8); ctx.lineTo(k + 2, -2); } ctx.fill(); ctx.fillRect(-2, -10, 4, 4); },
    prise(W) { if (!W.ents.some(e => e.type === 'givre')) { PF.ajoute(W, 'givre', {}); PF.ajoute(W, 'givreDevant', {}); } }, // salle d'essai : le régisseur se pose tout seul
    quitte(W, p) { p.accroche = 0; p.grip = false; },
    maj(W, p, inp, dt) {
      p.ccd = Math.max(0, (p.ccd || 0) - dt); p.grip = false;
      const dir = (inp.d ? 1 : 0) - (inp.g ? 1 : 0);
      if (!inp.pouvoir || p.gel > 0) { p.accroche = 0; return; }
      if (p.sol) { // les crampons mordent : on s'arrête net, on repart sans glisser
        p.accroche = 0; p.grip = true;
        const vmax = inp.vmax || (p.pw.vitesse > 0 ? W.PH.runVite : W.PH.run);
        if (p.dashT <= 0) p.vx = appr(p.vx, dir * vmax, 5200 * dt);
        return;
      }
      let cote = 0;
      if (p.ccd <= 0) for (const c of (p.accroche ? [p.accroche] : dir ? [dir, -dir] : [p.face, -p.face])) if (paroi(W, p, c)) { cote = c; break; }
      if (!cote) { p.accroche = 0; return; }
      if (!p.accroche) ev5(W, 'accroche', { x: p.x + p.w / 2 + cote * 11, y: p.y + p.h / 2 });
      p.accroche = cote;
      if (dir === -cote && p.tampon <= 0) { p.accroche = 0; p.ccd = 0.22; return; } // on lâche en tirant de l'autre côté
      if (p.tampon > 0) { // saut de paroi
        p.tampon = 0; p.vy = -W.PH.sautParoi; p.vx = -cote * (dir === cote ? 150 : 300); p.face = -cote;
        p.saute = true; p.coupe = false; p.accroche = 0; p.ccd = 0.16; p.dashAir = true; p.dashT = 0;
        PF.ev(W, 'saut', { x: p.x + p.w / 2, y: p.y + p.h });
        ev5(W, 'sautParoi', { x: p.x + p.w / 2 + cote * 11, y: p.y + p.h / 2 });
        return;
      }
      p.vx = 0; p.face = cote; p.dashT = 0;
      if (p.vy > 28) p.vy = 28; // accroché : il glisse à peine
    },
    antenne: p => p.accroche ? BLANC : BLEU,
    dessin(ctx, p, cx, bas) {
      if (!p.grip) return;
      ctx.fillStyle = BLANC;
      for (const dx of [-9, -5, 5, 9]) { ctx.beginPath(); ctx.moveTo(cx + dx - 1.5, bas - 1); ctx.lineTo(cx + dx, bas + 3); ctx.lineTo(cx + dx + 1.5, bas - 1); ctx.fill(); }
    },
    dessinApres(ctx, p, cx, bas, R) {
      if (!p.accroche) return;
      const x = cx + p.accroche * 12, y = bas - 15;
      D.halo(ctx, x, y, 12, BLEU, 0.35 + 0.15 * Math.sin(R.t * 12));
      ctx.strokeStyle = BLANC; ctx.lineWidth = 1.6; ctx.beginPath();
      for (const dy of [-5, 0, 5]) { ctx.moveTo(x - p.accroche * 4, y + dy); ctx.lineTo(x + p.accroche * 2, y + dy - 2); }
      ctx.stroke();
    }
  });

  /* ========== Le régisseur du monde : glace, gel, caméra, sons et effets, barre de la Reine ========== */
  PF.module('givre', {
    cree(e, W) {
      preparerGlace(W);
      e.x = 0; e.y = 0; e.w = W.s.W; e.h = W.s.H; e.range = false;
      e.base = { accSol: W.PH.accSol, decSol: W.PH.decSol };
      if (W.PH.sautParoi == null) W.PH.sautParoi = 470;
    },
    maj(e, W, dt) {
      if (!e.range) { // dessiné juste après les tuiles (sous les ennemis) : on se range après les plateformes
        e.range = true; const i = W.ents.indexOf(e), j = W.ents.findIndex(o => o.type !== 'plateforme');
        if (j >= 0 && i > j) { W.ents.splice(i, 1); W.ents.splice(j, 0, e); }
      }
      const p = W.p, glisse = p.sol && !p.plat && !p.grip && surGlace(W, p);
      W.PH.accSol = glisse ? GLISSE.acc : e.base.accSol; W.PH.decSol = glisse ? GLISSE.dec : e.base.decSol;
      p.glisse = glisse;
      if (p.gel > 0) { // gelé par une méduse : immobile une seconde
        if (p.mort > 0) p.gel = 0;
        else { p.gel -= dt; p.x = p.gx; p.y = p.gy; p.vx = 0; p.vy = 0; p.dashT = 0; p.accroche = 0; if (p.gel <= 0) ev5(W, 'degel', { x: p.x + p.w / 2, y: p.y + p.h / 2 }); }
      }
      if (W.m5 && W.m5.length > 40) W.m5.splice(0, W.m5.length - 40);
    },
    dessin(ctx, e, R) {
      const W = R.W, p = W.p, dt = Math.min(0.05, R.t - (e._t == null ? R.t : e._t)); e._t = R.t;
      // caméra dézoomée (champ zoom du niveau, zoomArene dans l'arène de la Reine)
      const def = W.s.def, Z = (W.arene && def.zoomArene) || def.zoom || 1;
      void Z; // le zoom est appliqué par la caméra commune (rendu.js), plus ici : deux réglages se contrariaient
      if (W.m5 && W.m5.length) { const L = W.m5; W.m5 = []; for (const o of L) effet(o, R, W); }
      dessineGlace(ctx, W, R);
      if (p.glisse && Math.abs(p.vx) > 120 && Math.random() < 0.5) R.part({ x: p.x + p.w / 2 - Math.sign(p.vx) * 8, y: p.y + p.h - 1, vx: -p.vx * 0.2, vy: -20 - Math.random() * 30, g: 120, vie: 0.35, c: BLANC, taille: 2 });
      if (p.bouclier && p.mort <= 0 && Math.random() < dt * 7) R.part({ x: p.x + p.w / 2 + (Math.random() - 0.5) * 36, y: p.y + p.h - 8, vx: 0, vy: 30, g: 260, vie: 0.6, c: '#bfe8ff', taille: 2 }); // les plaques de glace fondent un peu
      e._gel = p.gel > 0;
    },
    calque: 0
  });
  // Le gel et la barre de la Reine se dessinent par-dessus tout : petit module « givreDevant » posé avec le régisseur.
  PF.module('givreDevant', {
    cree(e, W) { e.x = 0; e.y = 0; e.w = W.s.W; e.h = W.s.H; e.calque = 1; },
    dessin(ctx, e, R) {
      const W = R.W, p = W.p;
      if (p.gel > 0 && p.mort <= 0) { // bloc de givre autour de Muski
        const a = Math.min(1, p.gel * 3), x = p.x - 7, y = p.y - 14;
        ctx.globalAlpha = 0.55 * a; ctx.fillStyle = '#bfe8ff'; D.rr(ctx, x, y, p.w + 14, p.h + 16, 5); ctx.fill();
        ctx.globalAlpha = 0.9 * a; ctx.strokeStyle = BLANC; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + 5, y + 6); ctx.lineTo(x + 12, y + 18); ctx.moveTo(x + p.w + 6, y + 4); ctx.lineTo(x + p.w - 2, y + 14); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      const g = W.ents.find(o => o.type === 'reine' && !o.mort);
      if (g && g.etat !== 'dort' && R.hud && !W.pilote) barreReine(ctx, g, R);
    }
  });
  function barreReine(ctx, g, R) {
    ctx.save(); ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
    const w = R.sw, bw = Math.min(420, w * 0.5), x = w / 2 - bw / 2, y = R.sh - 46;
    ctx.textAlign = 'center'; ctx.font = '700 12px "Chakra Petch", sans-serif'; ctx.fillStyle = BLEU; ctx.fillText('LA REINE DES GEYSERS', w / 2, y - 8);
    for (let i = 0; i < g.pvMax; i++) { ctx.fillStyle = i < g.vie ? BLEU : 'rgba(77,97,88,.5)'; ctx.fillRect(x + i * bw / g.pvMax + 2, y, bw / g.pvMax - 4, 10); }
    const n = g.besoin || 0; // jauge de pression : un rond par geyser à boucher
    for (let i = 0; i < n; i++) { const cx = w / 2 + (i - (n - 1) / 2) * 20, cy = y + 24, on = i < g.bouchees; ctx.fillStyle = on ? ORANGE : 'rgba(77,97,88,.6)'; ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, TAU); ctx.fill(); if (on) D.halo(ctx, cx, cy, 14, ORANGE, 0.5); }
    ctx.restore();
  }
  /* Glace : dessinée par-dessus les tuiles (le moteur la voit comme de la roche). */
  function dessineGlace(ctx, W, R) {
    const s = W.s, G = s.glace; if (!G || !G.size) return;
    const x0 = Math.max(0, Math.floor((R.cam.x - R.vw / 2) / T) - 1), x1 = Math.min(s.cols - 1, Math.floor((R.cam.x + R.vw / 2) / T) + 1);
    const y0 = Math.max(0, Math.floor((R.cam.y - R.vh / 2) / T) - 1), y1 = Math.min(s.rows - 1, Math.floor((R.cam.y + R.vh / 2) / T) + 1);
    const gl = (x, y) => x >= 0 && y >= 0 && x < s.cols && y < s.rows && G.has(y * s.cols + x);
    const plein = (x, y) => x < 0 || x >= s.cols || (y >= 0 && y < s.rows && PF.solide(W, x, y));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * s.cols + x; if (!G.has(i) || W.mod[i] !== undefined) continue;
      const X = x * T, Y = y * T, h = hash(x, y), fond = !gl(x, y - 1) && !plein(x, y - 1);
      ctx.fillStyle = fond ? '#6cc0ee' : h < 0.5 ? '#4f9fd2' : '#4898cb';
      if (F.beau) { ctx.globalAlpha = 0.72; F.B.sansVolume(ctx, () => ctx.fillRect(X, Y, T, T)); ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(234,248,255,.12)'; ctx.fillRect(X, Y, T, T * 0.35); } else ctx.fillRect(X, Y, T, T);
      ctx.fillStyle = 'rgba(234,248,255,.16)'; ctx.beginPath(); ctx.moveTo(X + 2 + h * 10, Y + T); ctx.lineTo(X + 9 + h * 10, Y + T); ctx.lineTo(X + T, Y + 12 + h * 8); ctx.lineTo(X + T, Y + 5 + h * 8); ctx.fill();
      if (h > 0.62) { ctx.strokeStyle = 'rgba(16,52,82,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X + 6 + h * 8, Y + 6); ctx.lineTo(X + 12 + h * 4, Y + 16); ctx.lineTo(X + 9, Y + 26); ctx.stroke(); }
      if (h < 0.1) { ctx.fillStyle = BLANC; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(R.t * 3 + x * 1.7 + y); ctx.fillRect(X + 10 + h * 90, Y + 9, 2, 2); ctx.globalAlpha = 1; }
      if (fond) { ctx.fillStyle = BLANC; ctx.fillRect(X, Y, T, 4); ctx.fillStyle = 'rgba(234,248,255,.45)'; ctx.fillRect(X, Y + 4, T, 2); }
      if (!gl(x - 1, y) && !plein(x - 1, y)) { ctx.fillStyle = 'rgba(234,248,255,.55)'; ctx.fillRect(X, Y, 2, T); }
      if (!gl(x + 1, y) && !plein(x + 1, y)) { ctx.fillStyle = 'rgba(10,40,70,.35)'; ctx.fillRect(X + T - 3, Y, 3, T); }
      if (!gl(x, y + 1) && !plein(x, y + 1)) { // petites stalactites sous la glace
        ctx.fillStyle = '#9fdcff'; ctx.fillRect(X, Y + T - 3, T, 3);
        if (h > 0.3) { ctx.beginPath(); ctx.moveTo(X + 6 + h * 12, Y + T); ctx.lineTo(X + 9 + h * 12, Y + T + 6 + h * 6); ctx.lineTo(X + 12 + h * 12, Y + T); ctx.fill(); }
      }
    }
  }

  /* ---------- Sons, particules et bandeaux des événements de M5 (W.m5) ---------- */
  const vus = {};
  function effet(o, R, W) {
    const S = n => { if (R.son) PF.son(n); };
    switch (o.k) {
      case 'accroche': S('m5Crampon'); R.gerbe(o.x, o.y, 5, BLANC, 90, 200); break;
      case 'sautParoi': S('m5Crampon'); R.gerbe(o.x, o.y, 8, BLANC, 140, 250); break;
      case 'geyser': S('m5Geyser'); R.gerbe(o.x, o.bas || o.y, 14, BLANC, 260, 200); break;
      case 'gronde': S('m5Gronde'); for (let i = 0; i < 5; i++) R.part({ x: o.x + (Math.random() - 0.5) * 30, y: (o.bas || o.y) - 2, vx: 0, vy: -40 - Math.random() * 40, g: 0, vie: 0.8, c: '#bfe8ff', taille: 3 + Math.random() * 3 }); break;
      case 'craque': S('m5Craque'); R.poussiere(o.x, o.y + 4, 3, BLANC); break;
      case 'stalTombe': S('m5Chute'); break;
      case 'marche': S('m5Bloc'); R.shake = Math.max(R.shake, 3); R.gerbe(o.x, o.y, 10, BLANC, 160, 400); break;
      case 'clang': S('m5Clang'); R.gerbe(o.x, o.y, 4, C.metalC, 100, 300); break;
      case 'phoque': S('m5Phoque'); break;
      case 'tong': S('pfInter'); R.gerbe(o.x, o.y, 5, C.metalC, 120, 300); break;
      case 'gel': S('m5Gel'); R.flash = 0.35; R.flashC = '143,211,255'; R.gerbe(o.x, o.y, 16, BLANC, 160, 0); if (!vus.gel) { vus.gel = 1; R.bandeau('Gelé !', 'Le contact d’une méduse fige Muski une seconde.', { c: BLEU, place: 'bas', d: 2.4 }); } break;
      case 'degel': S('m5Brise'); R.gerbe(o.x, o.y, 12, '#bfe8ff', 180, 500); break;
      case 'reineReveil': S('pfBoss'); PF.musique('givreReine'); R.shake = 10; R.bandeau('LA REINE DES GEYSERS', 'Pousse ses blocs de glace dans les petits geysers.', { c: BLEU, place: 'haut', d: 3.8, grand: true }); break;
      case 'reineDort': PF.musique(W.s.def.musique || 'givreLac'); break;
      case 'lance': S('m5Lance'); break;
      case 'blocPose': S('m5Bloc'); R.poussiere(o.x, o.y, 6, BLANC); break;
      case 'bouche': S('m5Bouche'); R.anneau(o.x, o.y, ORANGE, 46); R.gerbe(o.x, o.y, 10, BLANC, 160, 300); break;
      case 'pression': S('m5Pression'); R.shake = 6; R.bandeau('La pression monte…', null, { c: ORANGE, place: 'bas', d: 1.6 }); break;
      case 'projetee': S('m5Projete'); R.shake = 12; R.flash = 0.4; R.flashC = '234,248,255'; R.gerbe(o.x, o.y, 40, BLANC, 420, 300); break;
      case 'pique': S('pfBossTouche'); S('m5Brise'); R.shake = 14; R.gerbe(o.x, o.y, 30, BLEU, 320, 600); R.gerbe(o.x, o.y, 12, ORANGE, 240, 600); break;
      case 'reineAtterrit': S('pfSlam'); R.shake = 8; R.poussiere(o.x - 40, o.y, 8, BLANC); R.poussiere(o.x + 40, o.y, 8, BLANC); break;
      case 'vague': S('m5Alerte'); if (!vus.vague) { vus.vague = 1; R.bandeau('Le sol va geler', 'Accroche-toi aux parois de glace !', { c: BLEU, place: 'bas', d: 2.6 }); } break;
      case 'givre': S('m5Vague'); R.flash = 0.25; R.flashC = '143,211,255'; break;
      case 'brise': S('m5Brise'); R.gerbe(o.x, o.y, 12, '#bfe8ff', 220, 600); break;
      case 'eclatReine': R.gerbe(o.x, o.y, 8, Math.random() < 0.5 ? BLEU : ORANGE, 200, 300); if (Math.random() < 0.3) S('pfEcrase'); R.shake = Math.max(R.shake, 3); break;
      case 'reineVaincue': S('pfVictoire'); PF.musique(W.s.def.musique || 'givreLac'); R.shake = 14; R.flash = 0.6; R.flashC = '234,248,255'; R.gerbe(o.x, o.y, 60, BLEU, 380); R.anneau(o.x, o.y, BLANC, 140); R.bandeau('La voie est libre', 'Le grand geyser s’est tu. La balise est juste là.', { c: C.vert, place: 'haut', d: 3 }); break;
    }
  }

  /* ========== Geyser : jaillit en cadence, annoncé par un grondement et des bulles ==========
     { l: largeur (tuiles, 2), h: hauteur du jet (tuiles), periode, duree (jet), phase (s), force (px/s vers le haut) }
     Bouché par un bloc de la Reine (e.bouche) : il se tait. Piloté (pilote: true) : c'est la Reine qui le déclenche. */
  PF.module('geyser', {
    cree(e, W, o) {
      e.l = o.l || 2; e.hT = o.h || 9; e.w = e.l * T; e.bas = e.y + T; e.h = e.hT * T; e.y = e.bas - e.h;
      e.per = o.periode || 3.4; e.duree = o.duree || 1.6; e.ph = o.phase || 0; e.force = o.force || 560; e.alerte = o.alerte || 0.9; e.st = 0;
    },
    etat(e, W) { // 0 calme · 1 alerte (grondement, bulles) · 2 jet
      if (e.bouche) return 0;
      if (e.pilote) return e.jet ? 2 : e.alerteP ? 1 : 0;
      const m = (W.n * DT + e.ph) % e.per;
      return m < e.duree ? 2 : m > e.per - e.alerte ? 1 : 0;
    },
    maj(e, W, dt) {
      const st = this.etat(e, W);
      if (st !== e.st) { if (st === 2) evProche(W, e, 'geyser', { bas: e.bas }); else if (st === 1) evProche(W, e, 'gronde', { bas: e.bas }); e.st = st; }
      if (st !== 2) return;
      const p = W.p;
      if (p.mort > 0 || p.gel > 0 || !chev(p, e)) return;
      p.vy = appr(p.vy, -e.force, 4800 * dt); p.vx *= 1 - 3.5 * dt;
      p.saute = false; p.coupe = false; p.accroche = 0; p.sol = false; p.plat = null; p.dashT = 0;
    },
    dessin(ctx, e, R) {
      const x = e.x + e.w / 2, b = e.bas, st = e.st, t = R.t;
      // la bouche : cratère de glace
      ctx.fillStyle = '#123247'; ctx.beginPath(); ctx.ellipse(x, b - 2, e.w * 0.48, 7, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = e.bouche ? '#2a4a5e' : st === 1 ? ORANGE : '#0a1a26'; ctx.beginPath(); ctx.ellipse(x, b - 3, e.w * 0.3, 3.5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = BLANC; ctx.fillRect(x - e.w * 0.48, b - 3, 6, 3); ctx.fillRect(x + e.w * 0.48 - 6, b - 3, 6, 3);
      if (st === 1) { // bulles et petite vapeur
        D.halo(ctx, x, b - 6, 26, ORANGE, 0.25 + 0.15 * Math.sin(t * 20));
        for (let i = 0; i < 6; i++) { const k = (t * 1.6 + i / 6) % 1; ctx.globalAlpha = 1 - k; ctx.fillStyle = '#cfefff'; ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.3 + t * 3) * e.w * 0.25, b - 4 - k * 26, 2 + (i % 3), 0, TAU); ctx.fill(); }
        ctx.globalAlpha = 1;
      } else if (st === 2) { // le jet
        const top = e.y, g = ctx.createLinearGradient(0, b, 0, top);
        g.addColorStop(0, 'rgba(234,248,255,.85)'); g.addColorStop(0.75, 'rgba(160,220,255,.45)'); g.addColorStop(1, 'rgba(160,220,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - e.w * 0.28, b);
        for (let k = 0; k <= 8; k++) { const yy = b - (b - top) * k / 8; ctx.lineTo(x - e.w * (0.28 + k * 0.03) + Math.sin(t * 14 + k) * 3, yy); }
        for (let k = 8; k >= 0; k--) { const yy = b - (b - top) * k / 8; ctx.lineTo(x + e.w * (0.28 + k * 0.03) + Math.sin(t * 13 + k * 1.7) * 3, yy); }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = BLANC; for (let i = 0; i < 12; i++) { const k = (t * 1.8 + i / 12) % 1, yy = b - k * (b - top); ctx.globalAlpha = 0.7 * (1 - k); ctx.fillRect(x + Math.sin(i * 7.1 + t * 4) * e.w * 0.35, yy, 3, 7); }
        ctx.globalAlpha = 1; D.halo(ctx, x, top + 10, e.w, BLANC, 0.25);
      } else if (e.bouche) { ctx.globalAlpha = 0.4 + 0.3 * Math.sin(t * 9); ctx.fillStyle = '#cfefff'; ctx.fillRect(x - 1, b - 40 - (t * 30 % 12), 2, 6); ctx.globalAlpha = 1; }
    }
  });

  /* ========== Ennemis ========== */
  /* Phoque mécanique : file sur le ventre et rebondit sur les murs ; il s'arrête un moment, et là on l'écrase.
     Tant qu'il glisse, un saut sur son dos rebondit sans le casser ; l'arc à souder le casse toujours. */
  const PHOQUE_V = 230;
  PF.module('phoque', {
    cree(e, W, o) { e.w = 34; e.h = 18; e.x += (T - e.w) / 2; e.y += T - e.h; e.x0 = e.x; e.y0 = e.y; e.dir0 = o.dir || -1; e.ennemi = true; this.depart(e); },
    depart(e) { Object.assign(e, { x: e.x0, y: e.y0, vx: e.dir0 * PHOQUE_V, vy: 0, etat: 'glisse', t: 2.2 }); },
    maj(e, W, dt) {
      e.vy = Math.min(e.vy + 1200 * dt, 600);
      if (PF.bougerY(W, e, e.vy * dt, false) === 1) e.vy = 0;
      e.t -= dt;
      if (e.etat === 'glisse') {
        if (PF.bougerX(W, e, e.vx * dt)) { e.vx = -e.vx; evProche(W, e, 'clang'); }
        else if (e.vy === 0) { const fx = e.vx > 0 ? e.x + e.w + 2 : e.x - 2; if (!PF.solideSous(W, fx, e.y + e.h + 4)) e.vx = -e.vx; }
        if (e.t <= 0) e.etat = 'freine';
      } else if (e.etat === 'freine') {
        e.vx = appr(e.vx, 0, 420 * dt);
        if (PF.bougerX(W, e, e.vx * dt)) e.vx = 0;
        else if (e.vy === 0) { const fx = e.vx > 0 ? e.x + e.w + 2 : e.x - 2; if (!PF.solideSous(W, fx, e.y + e.h + 4)) e.vx = 0; }
        if (!e.vx) { e.etat = 'arret'; e.t = 1.5; }
      } else if (e.t <= 0) { // repart vers Muski
        const d = W.p.x + W.p.w / 2 < e.x + e.w / 2 ? -1 : 1;
        Object.assign(e, { etat: 'glisse', vx: d * PHOQUE_V, t: 2.4 }); evProche(W, e, 'phoque');
      }
      if (e.y > W.s.H + 64) e.mort = true;
      const r = PF.contactEnnemi(W, e);
      if (r === 2) { if (e.etat === 'glisse') ev5(W, 'tong', { x: e.x + e.w / 2, y: e.y }); else PF.tuer(W, e, { ecrase: true }); }
    },
    reapparition(e) { if (!e.mort) this.depart(e); },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, f = e.vx > 0 ? 1 : e.vx < 0 ? -1 : (e.f || -1), arr = e.etat === 'arret', g = e.etat === 'glisse';
      e.f = f;
      ctx.save(); ctx.translate(x + e.w / 2, y + e.h); ctx.scale(f, 1);
      if (g) { ctx.fillStyle = 'rgba(234,248,255,.5)'; for (let i = 0; i < 3; i++) ctx.fillRect(-26 - i * 7, -4 - i * 2, 6, 1.5); }
      ctx.fillStyle = '#3a4d5c'; ctx.beginPath(); ctx.moveTo(-17, 0); ctx.quadraticCurveTo(-18, -16, 2, -17); ctx.quadraticCurveTo(17, -16, 17, -5); ctx.lineTo(17, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5d7488'; ctx.fillRect(-12, -14, 18, 3); ctx.fillStyle = '#26333d'; ctx.fillRect(-17, -3, 34, 3);
      ctx.fillStyle = '#26333d'; ctx.beginPath(); ctx.moveTo(-17, -6); ctx.lineTo(-24, -10); ctx.lineTo(-23, -1); ctx.closePath(); ctx.fill(); // nageoire
      if (g) { ctx.fillStyle = BLANC; for (let k = -10; k < 6; k += 5) { ctx.beginPath(); ctx.moveTo(k, -16); ctx.lineTo(k + 2, -21); ctx.lineTo(k + 4, -16); ctx.fill(); } } // crête de givre : pas sur le dos !
      ctx.fillStyle = C.sombre; ctx.beginPath(); ctx.arc(11, -10, 4, 0, TAU); ctx.fill();
      ctx.fillStyle = arr ? C.ambre : C.rouge; ctx.beginPath(); ctx.arc(12, -10, 2, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#9fb3aa'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(15, -6); ctx.lineTo(22, -8); ctx.moveTo(15, -5); ctx.lineTo(22, -4); ctx.stroke();
      ctx.restore();
      if (arr) { const k = Math.sin(R.t * 10); ctx.fillStyle = C.ambre; ctx.fillRect(x + e.w / 2 - 1, y - 12 + k, 2, 5); ctx.fillRect(x + e.w / 2 - 1, y - 5 + k, 2, 2); }
    }
  });

  /* Stalactite piégée : se détache quand Muski passe dessous (elle tremble 0,4 s avant) ; tombée, elle devient
     une marche de glace (case solide). Un tir d'arc la fait tomber tout de suite. Retour à la borne : elle revient. */
  PF.module('stalactite', {
    cree(e) { e.w = 18; e.h = 30; e.x += (T - e.w) / 2; e.x0 = e.x; e.y0 = e.y; e.etat = 'pend'; e.vy = 0; e.t = 0; e.ennemi = true; e.cell = -1; },
    maj(e, W, dt) {
      const p = W.p;
      if (e.etat === 'pend') {
        if (p.mort <= 0 && Math.abs(p.x + p.w / 2 - (e.x + e.w / 2)) < T * 1.6 && p.y + p.h > e.y + e.h && p.y - e.y < T * 13) { e.etat = 'tremble'; e.t = 0.42; ev5(W, 'craque', { x: e.x + e.w / 2, y: e.y }); }
        return;
      }
      if (e.etat === 'tremble') { e.t -= dt; if (e.t <= 0) { e.etat = 'tombe'; e.vy = 60; ev5(W, 'stalTombe', {}); } return; }
      if (e.etat === 'tombe') {
        e.vy = Math.min(e.vy + 1500 * dt, 720);
        if (PF.bougerY(W, e, e.vy * dt, false) === 1) {
          const cx = Math.floor((e.x + e.w / 2) / T), cy = Math.floor((e.y + e.h) / T) - 1;
          Object.assign(e, { etat: 'marche', x: cx * T, y: cy * T, w: T, h: T, vy: 0, cell: cy * W.s.cols + cx, attente: true });
          ev5(W, 'marche', { x: e.x + T / 2, y: e.y + T });
        } else if (e.y > W.s.H + 64) e.mort = true;
        if (e.etat === 'tombe' && p.mort <= 0 && chev(p, e)) PF.blesser(W, e.x + e.w / 2);
        return;
      }
      if (e.attente && !chev(p, e)) { W.mod[e.cell] = 1; e.attente = false; } // devient solide dès que Muski n'est plus dedans
    },
    touche(e) { if (e.etat === 'pend' || e.etat === 'tremble') { e.etat = 'tombe'; e.vy = 60; return true; } return false; },
    reapparition(e, W) { if (e.cell >= 0) delete W.mod[e.cell]; Object.assign(e, { x: e.x0, y: e.y0, w: 18, h: 30, etat: 'pend', vy: 0, cell: -1, attente: false }); },
    dessin(ctx, e, R) {
      if (e.etat === 'marche') {
        const x = e.x, y = e.y;
        ctx.fillStyle = '#7cc8ef'; D.poly(ctx, [[x + 2, y + T], [x + 5, y + 6], [x + 14, y + 1], [x + 26, y + 4], [x + T - 2, y + T]]); ctx.fill();
        ctx.fillStyle = BLANC; D.poly(ctx, [[x + 5, y + 6], [x + 14, y + 1], [x + 26, y + 4], [x + 24, y + 7], [x + 8, y + 9]]); ctx.fill();
        ctx.strokeStyle = 'rgba(16,52,82,.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 12, y + 10); ctx.lineTo(x + 16, y + 22); ctx.stroke();
        return;
      }
      const j = e.etat === 'tremble' ? (Math.random() - 0.5) * 3 : 0, x = e.x + j, y = e.y;
      ctx.fillStyle = '#5d7488'; ctx.fillRect(x - 3, y, e.w + 6, 4); // ancrage
      ctx.fillStyle = '#9fdcff'; D.poly(ctx, [[x, y + 3], [x + e.w, y + 3], [x + e.w / 2 + 2, y + e.h], [x + e.w / 2 - 1, y + e.h]]); ctx.fill();
      ctx.fillStyle = BLANC; D.poly(ctx, [[x + 3, y + 3], [x + 8, y + 3], [x + e.w / 2, y + e.h - 6]]); ctx.fill();
      if (e.etat === 'tremble') { ctx.strokeStyle = C.ambre; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 2, y + 2); ctx.lineTo(x + 6, y + 6); ctx.moveTo(x + e.w + 2, y + 2); ctx.lineTo(x + e.w - 6, y + 7); ctx.stroke(); }
    }
  });

  /* Méduse de givre : flotte, suit les courants des geysers (un jet la soulève), puis redescend à sa place.
     Son contact gèle Muski une seconde (pas de coup). On l'écrase en lui sautant dessus, ou on la tire. */
  PF.module('meduse', {
    cree(e) { e.w = 24; e.h = 22; e.x += 4; e.y += 5; e.x0 = e.x; e.y0 = e.y; e.vy = 0; e.ph = (e.x * 0.017) % TAU; e.cd = 0; e.ennemi = true; },
    maj(e, W, dt) {
      e.ph += dt; e.cd -= dt;
      let pousse = false;
      for (const g of W.ents) if (g.type === 'geyser' && g.st === 2 && chev(e, g)) { pousse = true; break; }
      if (pousse) e.vy = Math.max(e.vy - 900 * dt, -230);
      else { const cible = e.y0 + Math.sin(e.ph * 1.3) * 10; e.vy += ((cible - e.y) * 1.6 - e.vy) * Math.min(1, dt * 1.4); }
      e.y += e.vy * dt; e.x = e.x0 + Math.sin(e.ph * 0.6) * T * 1.2;
      const p = W.p;
      if (p.mort > 0 || !chev(p, e)) return;
      if (PF.contactEnnemi(W, e, { degats: false }) === 2) { PF.tuer(W, e, { ecrase: true }); return; }
      if (e.cd <= 0 && !(p.gel > 0) && p.invul <= 0) { p.gel = 1.0; p.gx = p.x; p.gy = p.y; p.vx = 0; p.vy = 0; e.cd = 2.2; e.vy = -120; ev5(W, 'gel', { x: p.x + p.w / 2, y: p.y + p.h / 2 }); }
    },
    reapparition(e) { if (!e.mort) { e.x = e.x0; e.y = e.y0; e.vy = 0; e.cd = 0; } },
    dessin(ctx, e, R) {
      const cx = e.x + e.w / 2, y = e.y, pul = Math.sin(R.t * 4 + e.x0);
      D.halo(ctx, cx, y + 8, 26, BLEU, 0.3 + 0.12 * pul);
      ctx.strokeStyle = 'rgba(191,232,255,.7)'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let k = -2; k <= 2; k++) { const bx = cx + k * 4.5; ctx.moveTo(bx, y + 12); ctx.quadraticCurveTo(bx + Math.sin(R.t * 5 + k) * 4, y + 20, bx + Math.sin(R.t * 4 + k * 2) * 3, y + 28 + (k % 2) * 4); }
      ctx.stroke();
      ctx.fillStyle = 'rgba(143,211,255,.75)'; ctx.beginPath(); ctx.ellipse(cx, y + 9, 12 + pul, 9 - pul * 0.5, 0, Math.PI, 0); ctx.lineTo(cx + 12, y + 12); ctx.lineTo(cx - 12, y + 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = BLANC; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.ellipse(cx - 4, y + 4, 4, 2.5, -0.4, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = '#1b3a52'; ctx.fillRect(cx - 5, y + 7, 2, 2); ctx.fillRect(cx + 3, y + 7, 2, 2);
    }
  });

  /* ========== Boss : LA REINE DES GEYSERS ==========
     Une machine-araignée de l'Aube plantée au-dessus du grand geyser. On ne la frappe pas : elle lance des blocs de glace
     (ils écrasent Muski en tombant) ; Muski les pousse dans les petits geysers de l'arène. Assez de geysers bouchés
     (2, puis 2, puis 3) : la pression monte, le grand geyser la projette contre les pics du plafond. Trois fois.
     Quand elle retombe, tous les blocs éclatent et le sol gèle (annoncé 1,3 s avant) : il faut fuir par les parois.
     Elle ne prend aucun dégât autrement (rester sans bouger = se faire écraser). Retour à la borne : tout recommence. */
  const BESOIN = [2, 2, 3], CADENCE = [2.3, 2.0, 1.7];
  const blocs = W => W.ents.filter(o => o.type === 'blocReine' && !o.mort);
  const bouchesReine = W => W.ents.filter(o => o.type === 'geyser' && o.reine && !o.grand);
  const grandGeyser = W => W.ents.find(o => o.type === 'geyser' && o.grand);
  PF.module('reine', {
    cree(e, W, o) {
      e.cx = (o.x + 1) * T; e.sol = (o.y + 1) * T; e.w = 104; e.h = 46; e.x = e.cx - e.w / 2; e.y0 = e.sol - 7 * T - e.h / 2; e.y = e.y0;
      e.ax0 = o.arene[0] * T; e.ax1 = (o.arene[1] + 1) * T; e.plafond = 2 * T + 2;
      for (let cy = Math.floor(e.y0 / T); cy > 0; cy--) if (PF.solide(W, Math.floor(e.cx / T), cy - 1)) { e.plafond = cy * T + 2; break; }
      Object.assign(e, { pvMax: 3, vie: 3, pv: 3, etat: 'dort', t: 0, vy: 0, lance: 0, ennemi: true, boss: true, bouchees: 0, besoin: 0, main: 0 });
    },
    maj(e, W, dt) {
      const p = W.p, pcx = p.x + p.w / 2;
      e.t -= dt;
      const vents = bouchesReine(W), grand = grandGeyser(W);
      e.bouchees = vents.filter(v => v.bouche).length;
      e.besoin = e.vie > 0 ? BESOIN[e.pvMax - e.vie] : 0;
      // pour le robot de test : e.pv descend par paliers (geyser bouché, pression), e.cible dit où aller
      e.pv = e.vie - (e.etat === 'pression' || e.etat === 'projetee' ? 0.9 : Math.min(e.bouchees, e.besoin) * 0.25);
      e.cible = e.etat === 'dort' ? null : this.cibleBot(e, W);
      switch (e.etat) {
        case 'dort':
          if (p.mort <= 0 && pcx > e.ax0 + T * 2 && pcx < e.ax1 && p.y > e.y - T * 6) {
            e.etat = 'reveil'; e.t = 1.6; W.arene = { x0: e.ax0, x1: e.ax1, y: e.sol };
            PF.grilles(W, 'entree', 'fermer'); ev5(W, 'reineReveil', { x: e.cx, y: e.y });
          }
          return;
        case 'reveil': if (e.t <= 0) { e.etat = 'combat'; e.lance = 0.8; } break;
        case 'combat':
          e.lance -= dt; e.main = e.lance < 0.5 ? 1 : 0;
          if (e.lance <= 0) {
            if (blocs(W).filter(b => b.etat !== 'bouche').length < 3) { this.lancer(e, W); e.lance = CADENCE[e.pvMax - e.vie]; }
            else e.lance = 0.6;
          }
          if (e.bouchees >= e.besoin) { e.etat = 'pression'; e.t = 1.4; if (grand) grand.alerteP = true; ev5(W, 'pression', { x: e.cx, y: e.sol }); }
          break;
        case 'pression': if (e.t <= 0) { e.etat = 'projetee'; e.vy = -260; if (grand) { grand.alerteP = false; grand.jet = true; } ev5(W, 'projetee', { x: e.cx, y: e.sol - 10 }); } break;
        case 'projetee':
          e.vy -= 2400 * dt; e.y += e.vy * dt;
          if (e.y <= e.plafond) {
            e.y = e.plafond; e.vy = 0; e.vie--; ev5(W, 'pique', { x: e.cx, y: e.y });
            if (e.vie <= 0) { e.etat = 'meurt'; e.t = 2.2; W.st.ennemis++; } else { e.etat = 'sonnee'; e.t = 0.5; }
          }
          break;
        case 'sonnee': if (e.t <= 0) { e.etat = 'retombe'; e.vy = 0; if (grand) grand.jet = false; } break;
        case 'retombe':
          e.vy += 900 * dt; e.y += e.vy * dt;
          if (e.y >= e.y0) {
            e.y = e.y0; e.vy = 0; ev5(W, 'reineAtterrit', { x: e.cx, y: e.sol });
            this.nettoyer(e, W);
            e.etat = 'vague'; e.t = 1.3; ev5(W, 'vague', {});
          }
          break;
        case 'vague': if (e.t <= 0) { e.etat = 'givre'; e.t = 1.8; ev5(W, 'givre', {}); } break;
        case 'givre':
          if (p.mort <= 0 && p.sol && Math.abs(p.y + p.h - e.sol) < 3 && pcx > e.ax0 && pcx < e.ax1) PF.blesser(W, pcx);
          if (e.t <= 0) { e.etat = 'combat'; e.lance = 1.0; }
          break;
        case 'meurt':
          if (Math.random() < 0.2) ev5(W, 'eclatReine', { x: e.x + Math.random() * e.w, y: e.y + Math.random() * e.h });
          if (e.t <= 0) {
            e.mort = true; W.arene = null; if (grand) grand.jet = false;
            this.nettoyer(e, W); PF.grilles(W, 'entree', 'ouvrir'); PF.grilles(W, 'sortie', 'ouvrir');
            ev5(W, 'reineVaincue', { x: e.cx, y: e.y + e.h / 2 });
          }
          return;
      }
      // contact avec le corps : sur le dos, on rebondit ; ailleurs, c'est un coup
      if (p.mort > 0 || !chev(p, e) || e.etat === 'reveil' || e.etat === 'meurt') return;
      if (p.vy > 0 && p.py + p.h <= e.y + 14) { p.vy = -(W.inPrev.saut ? 620 : 460); p.saute = !!W.inPrev.saut; p.coupe = false; p.dashAir = true; p.y = e.y - p.h; ev5(W, 'tong', { x: pcx, y: e.y }); }
      else PF.blesser(W, e.cx);
    },
    lancer(e, W) {
      const p = W.p, bw = 28;
      let tx = borne(p.x + p.w / 2 + p.vx * 0.4, e.ax0 + T * 2.2, e.ax1 - T * 2.2); // jamais collé à un mur : un bloc doit toujours pouvoir être poussé
      if (Math.abs(tx - e.cx) < 3 * T) tx = e.cx + (tx < e.cx ? -3 : 3) * T;
      for (let k = 0; k < 3; k++) for (const o of blocs(W)) { // de la place autour des blocs déjà au sol, pour passer derrière
        if (o.etat === 'vol') continue; const oc = o.x + o.w / 2;
        if (Math.abs(tx - oc) < 3 * T) tx = borne(oc + (tx < oc ? -3 : 3) * T, e.ax0 + T * 2.2, e.ax1 - T * 2.2);
      }
      const sx = e.cx + (tx < e.cx ? -1 : 1) * 40, sy = e.y + 14, tau = 1.15, g = 700;
      const vx = (tx - sx) / tau, vy = ((e.sol - bw) - (sy - bw / 2) - 0.5 * g * tau * tau) / tau;
      PF.ajoute(W, 'blocReine', { _px: true, x: sx - bw / 2, y: sy - bw / 2, w: bw, h: bw, vx, vy, g, etat: 'vol', cible: tx, sol: e.sol, ax0: e.ax0, ax1: e.ax1, age: 0, ephemere: true });
      ev5(W, 'lance', {});
    },
    nettoyer(e, W) { // tous les blocs éclatent, les geysers se débouchent
      for (const b of blocs(W)) { b.mort = true; ev5(W, 'brise', { x: b.x + b.w / 2, y: b.y + b.h / 2 }); }
      for (const v of bouchesReine(W)) v.bouche = 0;
    },
    touche(e, W, tir) { if (e.etat === 'dort') return false; ev5(W, 'tong', { x: tir.x, y: tir.y }); return true; }, // l'arc ne lui fait rien
    reapparition(e, W) {
      if (e.mort) return;
      const reveillee = e.etat !== 'dort';
      Object.assign(e, { y: e.y0, vie: e.pvMax, pv: e.pvMax, cible: null, etat: 'dort', vy: 0, lance: 0, t: 0, main: 0 });
      for (const v of bouchesReine(W)) v.bouche = 0;
      const grand = grandGeyser(W); if (grand) { grand.jet = false; grand.alerteP = false; }
      W.arene = null; PF.grilles(W, 'entree', 'ouvrir');
      if (reveillee) ev5(W, 'reineDort', {});
    },
    /* Où le robot de test doit aller (e.cible, en pixels, pieds de Muski) : derrière le bloc le plus proche d'un
       geyser libre, pour le pousser ; sur une paroi de glace quand le sol va geler. */
    cibleBot(e, W) {
      const p = W.p, pcx = p.x + p.w / 2;
      if (e.etat === 'vague' || e.etat === 'givre' || e.etat === 'retombe') { const g = pcx - e.ax0 < e.ax1 - pcx; return { x: g ? e.ax0 + p.w / 2 + 1 : e.ax1 - p.w / 2 - 1, y: e.sol - 6 * T }; }
      if (e.etat !== 'combat') return null;
      const tous = blocs(W), paires = [];
      for (const b of tous) {
        if (b.etat !== 'pose') continue;
        for (const v of bouchesReine(W)) if (!v.bouche) paires.push({ b, v, d: Math.abs(b.x + b.w / 2 - (v.x + v.w / 2)) });
      }
      paires.sort((a, b) => a.d - b.d);
      for (const { b, v } of paires) { // la place derrière le bloc doit être libre (ni mur, ni autre bloc)
        const bc = b.x + b.w / 2, dir = Math.sign(v.x + v.w / 2 - bc) || 1, tx = bc - dir * (b.w / 2 + p.w / 2 + 2);
        const place = { x: tx - p.w / 2, y: e.sol - p.h, w: p.w, h: p.h };
        if (place.x < e.ax0 || place.x + place.w > e.ax1 || tous.some(o => o !== b && o.etat !== 'vol' && chev(place, o))) continue;
        const vc = v.x + v.w / 2; // un autre bloc ne doit pas barrer le chemin jusqu'au geyser
        if (tous.some(o => o !== b && o.etat !== 'vol' && (o.x + o.w / 2 - bc) * (o.x + o.w / 2 - vc) < 0)) continue;
        return { x: tx, y: e.sol };
      }
      // rien à pousser : attendre près d'un geyser libre, côté mur (la Reine lance vers Muski)
      let lib = null; for (const v of bouchesReine(W)) if (!v.bouche && (!lib || Math.abs(v.x - pcx) < Math.abs(lib.x - pcx))) lib = v;
      if (!lib) return null;
      const vc = lib.x + lib.w / 2; return { x: borne(vc + (vc < e.cx ? -2 : 2) * T, e.ax0 + p.w, e.ax1 - p.w), y: e.sol };
    },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, cx = e.cx, t = R.t, et = e.etat, dort = et === 'dort';
      const tremble = et === 'pression' ? Math.sin(t * 70) * 2 : 0, hit = (et === 'sonnee' || et === 'meurt') && Math.floor(t * 20) % 2;
      // pattes : 4 pattes articulées jusqu'au sol (elles s'allongent quand le geyser la projette)
      ctx.strokeStyle = '#2a3b48'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (const [dx, pied] of [[-46, -150], [-24, -78], [24, 78], [46, 150]]) {
        const ax = cx + dx * 0.9 + tremble, ay = y + e.h * 0.6, fx = cx + pied, fy = e.sol, kx = (ax + fx) / 2 + Math.sign(dx) * 26, ky = Math.min(ay, fy) - 34;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy - 2); ctx.stroke();
        ctx.fillStyle = '#5d7488'; ctx.beginPath(); ctx.arc(kx, ky, 5, 0, TAU); ctx.fill();
      }
      ctx.lineWidth = 2; ctx.strokeStyle = '#5d7488';
      for (const [dx, pied] of [[-46, -150], [-24, -78], [24, 78], [46, 150]]) { const ax = cx + dx * 0.9, ay = y + e.h * 0.6, fx = cx + pied, kx = (ax + fx) / 2 + Math.sign(dx) * 26, ky = Math.min(ay, e.sol) - 34; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(kx, ky); ctx.stroke(); }
      ctx.lineCap = 'butt';
      // corps : dôme de l'Aube couvert de givre
      ctx.save(); ctx.translate(tremble, 0);
      ctx.fillStyle = hit ? '#ffffff' : '#3a4d5c'; D.rr(ctx, x, y + 10, e.w, e.h - 10, 14); ctx.fill();
      ctx.fillStyle = hit ? '#ffffff' : '#4d6478'; ctx.beginPath(); ctx.ellipse(cx, y + 16, e.w * 0.42, 16, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = BLANC; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.ellipse(cx - 6, y + 4, e.w * 0.3, 5, 0, Math.PI, 0); ctx.fill(); ctx.globalAlpha = 1;
      for (let k = 0; k < 6; k++) { ctx.fillStyle = BLANC; ctx.beginPath(); ctx.moveTo(x + 10 + k * 16, y + e.h); ctx.lineTo(x + 13 + k * 16, y + e.h + 7 + (k % 2) * 4); ctx.lineTo(x + 16 + k * 16, y + e.h); ctx.fill(); }
      ctx.fillStyle = '#f2b134'; ctx.font = '700 6px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('AUBE · R-2', cx, y + e.h - 4);
      // couronne de capteurs, œil
      const oeil = dort ? '#2a4a5e' : et === 'pression' || et === 'projetee' ? C.rouge : et === 'sonnee' ? C.ambre : ORANGE;
      for (let k = -2; k <= 2; k++) { ctx.fillStyle = '#5d7488'; ctx.fillRect(cx + k * 12 - 2, y - 8 + Math.abs(k) * 3, 4, 10); ctx.fillStyle = dort ? '#2a4a5e' : BLEU; ctx.fillRect(cx + k * 12 - 2, y - 10 + Math.abs(k) * 3, 4, 3); }
      ctx.fillStyle = C.sombre; ctx.beginPath(); ctx.arc(cx, y + 24, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = oeil; ctx.beginPath(); ctx.arc(cx + Math.sin(t * 1.3) * 2, y + 24, dort ? 3 : 4.5, 0, TAU); ctx.fill();
      if (!dort) D.halo(ctx, cx, y + 24, 26, oeil, 0.5);
      // pinces : un bloc de glace dans les pinces avant de lancer
      if (e.main && et === 'combat') { const bx = cx + (R.W.p.x < cx ? -46 : 46); ctx.fillStyle = '#9fdcff'; D.rr(ctx, bx - 13, y + 2, 26, 26, 4); ctx.fill(); ctx.fillStyle = BLANC; ctx.fillRect(bx - 10, y + 5, 12, 3); }
      ctx.restore();
      // le sol va geler : lueur, puis givre qui pique
      if (et === 'vague' || et === 'givre') {
        const k = et === 'vague' ? 0.4 + 0.4 * Math.sin(t * 16) : 1;
        ctx.globalAlpha = 0.5 * k; ctx.fillStyle = et === 'vague' ? BLEU : BLANC; ctx.fillRect(e.ax0, e.sol - 4, e.ax1 - e.ax0, 4); ctx.globalAlpha = 1;
        if (et === 'givre') { ctx.fillStyle = BLANC; for (let xx = e.ax0 + 4; xx < e.ax1 - 4; xx += 11) { const hh = 7 + hash(xx, 3) * 9; ctx.beginPath(); ctx.moveTo(xx, e.sol); ctx.lineTo(xx + 3, e.sol - hh); ctx.lineTo(xx + 6, e.sol); ctx.fill(); } }
      }
    }
  });

  /* Bloc de glace lancé par la Reine : en vol, il écrase Muski ; posé, il glisse quand on le pousse et s'arrête
     dans le premier petit geyser qu'il croise (il le bouche). Posé depuis 10 s sans servir : il éclate (elle en relance). */
  PF.module('blocReine', {
    maj(e, W, dt) {
      const p = W.p;
      e.age += dt;
      if (e.etat === 'vol') {
        e.vy += e.g * dt; e.x += e.vx * dt;
        const pose = PF.bougerY(W, e, e.vy * dt, false) === 1 || e.y + e.h >= e.sol;
        if (p.mort <= 0 && chev(p, e)) PF.blesser(W, e.x + e.w / 2);
        if (pose) {
          e.y = Math.min(e.y, e.sol - e.h); e.vy = 0; e.vx = 0; e.etat = 'pose'; e.age = 0; e.x = borne(e.x, e.ax0, e.ax1 - e.w);
          ev5(W, 'blocPose', { x: e.x + e.w / 2, y: e.y + e.h });
          if (W.ents.some(o => o !== e && o.type === 'blocReine' && !o.mort && o.etat !== 'vol' && chev(e, o))) return this.brise(e, W);
          this.boucher(e, W);
        }
        return;
      }
      if (e.etat === 'pose') {
        if (e.age > 10) return this.brise(e, W);
        if (e.vx) {
          const r = PF.bougerX(W, e, e.vx * dt);
          if (r) e.vx = 0; else { const nv = Math.abs(e.vx) - 260 * dt; e.vx = nv <= 0 ? 0 : Math.sign(e.vx) * nv; }
          for (const o of W.ents) if (o !== e && o.type === 'blocReine' && !o.mort && o.etat !== 'vol' && chev(e, o)) { e.x = e.vx > 0 ? o.x - e.w : o.x + o.w; e.vx = 0; }
          e.x = borne(e.x, e.ax0, e.ax1 - e.w);
          if (e.vx) e.age = 0; // il glisse : il sert, il ne vieillit pas (poussé contre un mur ou un bloc, si)
          this.boucher(e, W);
        }
      }
      // Muski : debout dessus, ou il pousse (un bloc qui bouche un geyser ne bouge plus)
      if (p.mort > 0 || !chev(p, e)) return;
      if (p.vy >= 0 && p.py + p.h <= e.y + 6) { p.y = e.y - p.h; p.vy = 0; p.sol = true; p.coupe = false; p.dashAir = true; return; }
      const gauche = p.x + p.w / 2 < e.x + e.w / 2;
      if (gauche) { p.x = e.x - p.w; if (e.etat === 'pose' && p.vx > 20) { e.vx = Math.max(e.vx, 330); } }
      else { p.x = e.x + e.w; if (e.etat === 'pose' && p.vx < -20) { e.vx = Math.min(e.vx, -330); } }
    },
    boucher(e, W) {
      const c = e.x + e.w / 2;
      for (const v of bouchesReine(W)) {
        if (v.bouche || Math.abs(c - (v.x + v.w / 2)) > 18) continue;
        e.x = v.x + v.w / 2 - e.w / 2; e.vx = 0; e.etat = 'bouche'; v.bouche = e.id;
        ev5(W, 'bouche', { x: e.x + e.w / 2, y: e.y + e.h }); return;
      }
    },
    brise(e, W) { e.mort = true; for (const v of bouchesReine(W)) if (v.bouche === e.id) v.bouche = 0; ev5(W, 'brise', { x: e.x + e.w / 2, y: e.y + e.h / 2 }); },
    dessin(ctx, e, R) {
      if (e.etat === 'vol') { // ombre portée là où il va tomber
        const k = 0.35 + 0.25 * Math.sin(R.t * 18); ctx.globalAlpha = k; ctx.fillStyle = C.rouge; ctx.beginPath(); ctx.ellipse(e.cible, e.sol - 2, 18, 4, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      }
      const x = e.x, y = e.y, fin = e.etat === 'pose' && e.age > 7.5 && Math.floor(R.t * 8) % 2;
      ctx.fillStyle = fin ? '#d8f2ff' : '#9fdcff'; D.rr(ctx, x, y, e.w, e.h, 4); ctx.fill();
      ctx.fillStyle = BLANC; ctx.fillRect(x + 3, y + 3, e.w - 8, 4); ctx.fillRect(x + 3, y + 7, 4, 9);
      ctx.strokeStyle = 'rgba(16,52,82,.45)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, e.w - 1, e.h - 1);
      if (e.etat === 'bouche') { ctx.strokeStyle = ORANGE; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 8, y + e.h); ctx.lineTo(x + 12, y + 16); ctx.lineTo(x + 18, y + 11); ctx.stroke(); D.halo(ctx, x + e.w / 2, y + e.h, 20, ORANGE, 0.3 + 0.15 * Math.sin(R.t * 10)); }
    }
  });

  /* Panneau d'aide sans texte, propre à M5 : { icone: 'crampons' | 'glace' | 'geyser' } */
  PF.module('panneauGivre', {
    cree(e) { e.w = 34; e.h = 50; e.x += (T - e.w) / 2; e.y += T - e.h; e.calque = -1; },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, b = Math.sin(R.t * 4);
      ctx.fillStyle = '#2a3b48'; ctx.fillRect(x + 15, y + 26, 4, 24);
      ctx.fillStyle = '#10222f'; D.rr(ctx, x, y, 34, 28, 4); ctx.fill(); ctx.strokeStyle = '#4d6478'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = BLANC; ctx.fillRect(x + 1, y - 2, 32, 3);
      ctx.save(); ctx.translate(x + 17, y + 14); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const touche = (kx, ky, w, txt) => { ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; D.rr(ctx, kx - w / 2, ky - 5, w, 10, 2); ctx.stroke(); ctx.fillStyle = C.ink; ctx.font = '700 6px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText(txt, kx, ky + 2.3); };
      if (e.icone === 'crampons') { touche(-2, 7, 26, 'ESPACE'); ctx.fillStyle = '#4f9fd2'; ctx.fillRect(10, -12, 5, 24); ctx.fillStyle = BLEU; ctx.beginPath(); ctx.arc(6, -4 + b * 3, 3.5, 0, TAU); ctx.fill(); ctx.strokeStyle = BLANC; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(8, -6 + b * 3); ctx.lineTo(10, -7 + b * 3); ctx.moveTo(8, -2 + b * 3); ctx.lineTo(10, -3 + b * 3); ctx.stroke(); ctx.strokeStyle = C.ambre; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-10, -4); ctx.quadraticCurveTo(-4, -14, 2, -6); ctx.stroke(); }
      else if (e.icone === 'glace') { ctx.fillStyle = '#6cc0ee'; ctx.fillRect(-14, 4, 28, 4); ctx.fillStyle = BLEU; ctx.beginPath(); ctx.arc(-4 + b * 6, -1, 4, 0, TAU); ctx.fill(); ctx.strokeStyle = C.ambre; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(4 + b * 6, -2); ctx.lineTo(12, -2); ctx.moveTo(4 + b * 6, 1); ctx.lineTo(10, 1); ctx.stroke(); }
      else { ctx.fillStyle = '#123247'; ctx.fillRect(-8, 6, 16, 4); const k = (R.t * 0.8) % 1; ctx.fillStyle = BLANC; ctx.globalAlpha = 0.8; ctx.fillRect(-3, 6 - 16 * k, 6, 16 * k); ctx.globalAlpha = 1; ctx.fillStyle = BLEU; ctx.beginPath(); ctx.arc(0, 4 - 18 * k, 3.5, 0, TAU); ctx.fill(); ctx.fillStyle = C.ambre; ctx.fillRect(9, -9, 2, 10); ctx.beginPath(); ctx.moveTo(7, -7); ctx.lineTo(10, -11); ctx.lineTo(13, -7); ctx.fill(); }
      ctx.restore();
    }
  });

  /* Décors de Givre (pour { type: 'decor', quoi }) : capsule de l'Aube prise dans la glace, aiguilles de glace. */
  Object.assign(PF.DECOR, {
    givreCapsule(ctx, x, y, R, e) {
      ctx.save(); ctx.translate(x, y + 4); ctx.rotate(e.angle != null ? e.angle : 0.25);
      ctx.fillStyle = '#26333d'; D.rr(ctx, -20, -34, 40, 34, 14); ctx.fill(); ctx.strokeStyle = '#5d7488'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#0b1a24'; ctx.beginPath(); ctx.arc(0, -20, 8, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(143,211,255,.35)'; ctx.beginPath(); ctx.arc(-2, -22, 4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#f2b134'; ctx.font = '700 6px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(e.nom || 'AUBE·S3', 0, -5);
      ctx.restore();
      ctx.fillStyle = 'rgba(159,220,255,.45)'; D.poly(ctx, [[x - 30, y], [x - 24, y - 18], [x - 8, y - 12], [x + 6, y - 22], [x + 26, y - 8], [x + 32, y]]); ctx.fill();
    },
    givreAiguilles(ctx, x, y, R, e) {
      const s = e.taille || 1;
      D.halo(ctx, x, y - 20 * s, 46 * s, BLEU, 0.14 + 0.06 * Math.sin(R.t * 1.4 + x));
      [[-12, 0.6, -0.25], [-3, 1, 0], [7, 0.75, 0.2], [14, 0.45, 0.45]].forEach(([dx, h, a], i) => {
        ctx.save(); ctx.translate(x + dx * s, y); ctx.rotate(a); ctx.fillStyle = i % 2 ? '#4f9fd2' : '#6cc0ee';
        D.poly(ctx, [[-5 * s, 0], [-2 * s, -40 * h * s], [0, -48 * h * s], [3 * s, -38 * h * s], [5 * s, 0]]); ctx.fill();
        ctx.fillStyle = 'rgba(234,248,255,.7)'; D.poly(ctx, [[-1 * s, 0], [-1 * s, -38 * h * s], [0, -46 * h * s], [1 * s, -36 * h * s]]); ctx.fill(); ctx.restore();
      });
    }
  });

  /* ========== Fond : Colosse orange qui remplit le ciel, falaises de glace, panaches de geysers ========== */
  const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
  const r5 = rng(505), FALAISES = [], AIGUILLES = [], PANACHES = [];
  for (let x = 0; x < 2600; x += 50 + r5() * 110) FALAISES.push([x, 80 + r5() * 170, 30 + r5() * 70]);
  for (let x = 0; x < 1900; x += 36 + r5() * 70) AIGUILLES.push([x, 50 + r5() * 140, r5()]);
  for (let i = 0; i < 5; i++) PANACHES.push([r5() * 2600, 2.6 + r5() * 3, r5() * 6]);
  function fond(ctx, o) {
    const { w, h, s, ox, oy, t, P, mix, tp } = o;
    if (F.beau && F.B.fondConfins('M5', ctx, o)) return;
    // Colosse : la géante orange, si proche qu'elle remplit la moitié du ciel
    const pr = Math.max(w * 0.46, h * 0.7), px = w * 0.64 - ox * 1.2, py = h * 0.9 - oy * 0.5;
    const gC = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.35, pr * 0.1, px, py, pr);
    gC.addColorStop(0, '#ffc79a'); gC.addColorStop(0.55, ORANGE); gC.addColorStop(1, '#a8492a');
    ctx.fillStyle = gC; ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.clip();
    for (let i = 0; i < 14; i++) { const yy = py - pr + i * pr / 7 + Math.sin(i * 1.7) * 8; ctx.fillStyle = i % 2 ? 'rgba(120,50,30,.22)' : 'rgba(255,225,190,.18)'; ctx.fillRect(px - pr, yy, pr * 2, pr * (0.05 + (i % 3) * 0.025)); }
    ctx.fillStyle = 'rgba(168,73,42,.5)'; ctx.beginPath(); ctx.ellipse(px - pr * 0.35, py - pr * 0.42, pr * 0.1, pr * 0.05, 0, 0, TAU); ctx.fill(); // la grande tache
    ctx.fillStyle = 'rgba(6,18,28,.5)'; ctx.beginPath(); ctx.arc(px + pr * 0.42, py + pr * 0.25, pr * 1.02, 0, TAU); ctx.fill(); // terminateur
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,225,200,.35)'; ctx.lineWidth = Math.max(1.5, pr * 0.012); ctx.beginPath(); ctx.ellipse(px, py, pr * 1.55, pr * 0.2, -0.12, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,225,200,.18)'; ctx.lineWidth = Math.max(1, pr * 0.006); ctx.beginPath(); ctx.ellipse(px, py, pr * 1.7, pr * 0.24, -0.12, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
    // plan lointain : falaises de glace et panaches de geysers
    const bandeY = h * 0.64 - o.cy * 0.05 * s, l1 = o.cx * 0.12 * s, sc = s * 0.5, per1 = 2600 * sc, m1 = mix(P.lointain, '#111614', tp);
    for (const [x, per, ph] of PANACHES) {
      const X = ((x * sc - l1) % per1 + per1) % per1 - 100, k = ((t + ph) % per) / per, on = k < 0.45;
      if (!on) continue;
      const a = Math.sin(k / 0.45 * Math.PI), hh = 220 * sc * (0.5 + a), g = ctx.createLinearGradient(0, bandeY, 0, bandeY - hh);
      g.addColorStop(0, `rgba(234,248,255,${0.35 * a})`); g.addColorStop(1, 'rgba(234,248,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X - 6 * sc, bandeY); ctx.lineTo(X - 22 * sc * (0.5 + a), bandeY - hh); ctx.lineTo(X + 22 * sc * (0.5 + a), bandeY - hh); ctx.lineTo(X + 6 * sc, bandeY); ctx.fill();
    }
    ctx.fillStyle = m1; ctx.beginPath(); ctx.moveTo(0, h);
    for (let rep = Math.floor(l1 / per1) - 1; rep < Math.floor(l1 / per1) + 3; rep++) for (const [x, hh, ww] of FALAISES) {
      const X = x * sc + rep * per1 - l1; if (X < -300 || X > w + 300) continue;
      ctx.lineTo(X, bandeY - hh * sc * 0.6); ctx.lineTo(X + ww * sc * 0.3, bandeY - hh * sc); ctx.lineTo(X + ww * sc, bandeY - hh * sc * 0.8);
    }
    ctx.lineTo(w, bandeY); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(143,211,255,.22)'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let rep = Math.floor(l1 / per1) - 1; rep < Math.floor(l1 / per1) + 3; rep++) for (const [x, hh, ww] of FALAISES) { const X = x * sc + rep * per1 - l1; if (X < -300 || X > w + 300) continue; ctx.moveTo(X + ww * sc * 0.3, bandeY - hh * sc); ctx.lineTo(X + ww * sc * 0.3 + 10 * sc, bandeY - hh * sc * 0.6); }
    ctx.stroke();
    ctx.fillRect(0, bandeY - 1, w, h);
    // plan moyen : aiguilles de glace
    const l2 = o.cx * 0.35 * s, m2 = mix(P.moyen, '#181d1a', tp), baseY = h * 0.8 - o.cy * 0.1 * s, s2 = s * 0.7, per2 = 1900 * s2, r0 = Math.floor(l2 / per2) - 1;
    ctx.fillStyle = m2; ctx.beginPath(); ctx.moveTo(0, h);
    for (let rep = r0; rep < r0 + 4; rep++) for (const [x, hh] of AIGUILLES) { const X = x * s2 + rep * per2 - l2; if (X < -200 || X > w + 200) continue; ctx.lineTo(X, baseY - hh * s2 * 0.3); ctx.lineTo(X + 9 * s2, baseY - hh * s2); ctx.lineTo(X + 18 * s2, baseY - hh * s2 * 0.35); }
    ctx.lineTo(w, baseY); ctx.lineTo(w, h); ctx.closePath(); ctx.fill(); ctx.fillRect(0, baseY - 1, w, h);
    for (let rep = r0; rep < r0 + 4; rep++) for (const [x, hh, ph] of AIGUILLES) { if (ph < 0.6) continue; const X = x * s2 + rep * per2 - l2; if (X < -30 || X > w + 30) continue; ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 1.2 + ph * 30); ctx.fillStyle = BLEU; ctx.fillRect(X + 8 * s2, baseY - hh * s2 * 0.8, 2 * s2, hh * s2 * 0.4); }
    ctx.globalAlpha = 1;
  }

  /* ========== Sons et musiques (synthétiseur du jeu, aucun fichier) ========== */
  const SX = F.Sfx;
  if (SX && SX.ajouteSon) {
    const tn = (f, o) => SX.tone(f, o), nz = o => SX.noise(o);
    SX.ajouteSon('m5Crampon', () => { tn(2400, { type: 'square', d: 0.03, v: 0.03, filt: 5000 }); nz({ d: 0.06, v: 0.12, type: 'highpass', f: 4000 }); });
    SX.ajouteSon('m5Geyser', () => { nz({ a: 0.05, d: 1.2, v: 0.32, type: 'bandpass', f: 600, f2: 2400, q: 0.8 }); nz({ d: 0.9, v: 0.12, type: 'highpass', f: 5000 }); });
    SX.ajouteSon('m5Gronde', () => { nz({ a: 0.2, d: 0.8, v: 0.25, f: 160 }); tn(55, { a: 0.2, d: 0.8, v: 0.12, glide: 1.2 }); for (let i = 0; i < 4; i++) tn(500 + i * 140, { t: 0.15 + i * 0.12, d: 0.06, v: 0.03, glide: 1.5 }); });
    SX.ajouteSon('m5Craque', () => { for (let i = 0; i < 3; i++) nz({ t: i * 0.07, d: 0.04, v: 0.2, type: 'bandpass', f: 3000 + i * 800, q: 3 }); });
    SX.ajouteSon('m5Chute', () => tn(1800, { d: 0.35, v: 0.04, glide: 0.4 }));
    SX.ajouteSon('m5Bloc', () => { nz({ d: 0.14, v: 0.35, f: 500 }); tn(90, { d: 0.2, v: 0.25, glide: 0.6 }); tn(2600, { t: 0.02, d: 0.08, v: 0.03 }); });
    SX.ajouteSon('m5Clang', () => { tn(620, { type: 'square', d: 0.08, v: 0.04, filt: 2000 }); tn(410, { type: 'square', t: 0.03, d: 0.1, v: 0.03, filt: 1500 }); });
    SX.ajouteSon('m5Phoque', () => { tn(330, { type: 'sawtooth', d: 0.12, v: 0.05, glide: 1.4, filt: 1400 }); tn(300, { type: 'sawtooth', t: 0.14, d: 0.12, v: 0.05, glide: 1.4, filt: 1400 }); });
    SX.ajouteSon('m5Gel', () => { [2093, 2637, 3136, 4186].forEach((f, i) => tn(f, { t: i * 0.04, d: 0.4, v: 0.04 })); nz({ d: 0.3, v: 0.12, type: 'highpass', f: 6000 }); });
    SX.ajouteSon('m5Brise', () => { nz({ d: 0.25, v: 0.3, type: 'highpass', f: 2500, f2: 900 }); for (let i = 0; i < 4; i++) tn(1800 + Math.random() * 2400, { t: i * 0.03, d: 0.1, v: 0.025 }); });
    SX.ajouteSon('m5Lance', () => { nz({ d: 0.3, v: 0.12, type: 'bandpass', f: 900, f2: 300, q: 1 }); tn(240, { d: 0.25, v: 0.06, glide: 0.6 }); });
    SX.ajouteSon('m5Bouche', () => { tn(196, { d: 0.3, v: 0.2, glide: 0.7 }); nz({ d: 0.2, v: 0.25, f: 400 }); tn(784, { type: 'triangle', t: 0.08, d: 0.3, v: 0.06 }); });
    SX.ajouteSon('m5Pression', () => { nz({ a: 0.6, d: 0.9, v: 0.35, f: 120, f2: 500 }); tn(45, { a: 0.5, d: 1, v: 0.25, glide: 2 }); });
    SX.ajouteSon('m5Projete', () => { nz({ d: 1.6, v: 0.6, type: 'bandpass', f: 400, f2: 3000, q: 0.6 }); tn(70, { d: 0.8, v: 0.3, glide: 3 }); });
    SX.ajouteSon('m5Alerte', () => { [988, 1319, 988, 1319].forEach((f, i) => tn(f, { type: 'triangle', t: i * 0.16, d: 0.12, v: 0.06 })); });
    SX.ajouteSon('m5Vague', () => { nz({ d: 0.9, v: 0.3, type: 'highpass', f: 3500, f2: 1200 }); [3136, 2637, 2093].forEach((f, i) => tn(f, { t: i * 0.05, d: 0.5, v: 0.03 })); });
  }
  /* Musiques : « givreLac » (niveau : notes cristallines espacées, 76 bpm) et « givreReine » (boss : valse inquiète,
     3 temps). Le lecteur de thèmes de F.Sfx ne connaît que ses propres modes : ces deux thèmes y sont déclarés
     (ajouteTheme, il se tait pour eux) et c'est le petit séquenceur ci-dessous qui les joue quand F.Sfx.wantMusic les nomme. */
  const hz = (root, st) => root * Math.pow(2, st / 12);
  const MUSIQUES = {
    givreLac: { // sol lydien ; un pas = une croche à 76 bpm
      root: 196, beat: 60 / 76 / 2, ch: [[0, 4, 7, 11], [-3, 4, 9, 12], [-5, 2, 7, 11], [2, 6, 9, 14]], mel: [0, 2, 4, 6, 7, 9, 11, 12, 14, 16],
      phrase: [12, null, null, 16, null, null, 14, null, 19, null, null, 18, null, 16, null, null],
      pas(s, t) {
        const ch = this.ch[Math.floor(s / 16) % 4], b = s % 16, h = st => hz(this.root, st), tour = Math.floor(s / 64) % 2;
        if (b === 0) { ch.forEach(n => tn(h(n - 12), { t, a: 1.4, d: 16 * this.beat, v: 0.016 })); tn(h(ch[0] - 24), { type: 'triangle', t, a: 0.05, d: 4, v: 0.05 }); }
        const n = this.phrase[b];
        if (n != null && !(tour && b === 8)) { const f = h(n + ch[0] - (tour ? 12 : 0)); tn(f, { t, d: 1.8, v: 0.045 }); tn(f * 2, { type: 'triangle', t, d: 0.45, v: 0.01 }); tn(f, { t: t + this.beat * 3, d: 1.2, v: 0.012 }); } // écho
        if (b === 10 && Math.floor(s / 16) % 2) tn(h(this.mel[(s >> 4) % this.mel.length] + 24), { t, d: 0.6, v: 0.015 });
      }
    },
    givreReine: { // mi mineur, valse : un pas = une noire à 138 bpm, 3 temps par mesure
      root: 164.81, beat: 60 / 138, ch: [[0, 3, 7], [-1, 3, 6], [-4, 0, 3], [-5, -1, 2, 5]],
      phrase: [7, 6, 7, 10, null, 8, 7, 3, 5, 6, null, 2, 3, 7, 12, 11, null, 7, 6, 3, 2, -1, null, null],
      pas(s, t) {
        const m = Math.floor(s / 3), b = s % 3, ch = this.ch[Math.floor(m / 2) % 4], h = st => hz(this.root, st);
        if (b === 0) { tn(h(ch[0] - 12), { type: 'triangle', t, d: 0.55, v: 0.08 }); nz({ t, d: 0.05, v: 0.05, f: 300 }); }
        else { ch.forEach(n => tn(h(n), { type: 'square', t, d: 0.14, v: 0.009, filt: 1600 })); nz({ t, d: 0.03, v: 0.03, type: 'highpass', f: 7000 }); }
        const n = this.phrase[s % this.phrase.length];
        if (n != null) tn(h(n + 12), { type: 'sine', t, a: 0.02, d: this.beat * 1.6, v: 0.04 });
        if (s % 24 === 23) tn(h(23), { type: 'triangle', t, d: 0.3, v: 0.02, glide: 0.94 });
      }
    }
  };
  function tn(f, o) { if (SX && SX.tone) SX.tone(f, o); }
  function nz(o) { if (SX && SX.noise) SX.noise(o); }
  if (SX && SX.ajouteTheme) for (const id in MUSIQUES) { const M = MUSIQUES[id]; SX.ajouteTheme(id, { root: M.root, beat: M.beat, ch: M.ch, mel: M.mel || [0] }); }
  let lecture = { id: null, pas: 0, prochain: 0 };
  setInterval(() => {
    const id = SX && SX.wantMusic, M = MUSIQUES[id];
    if (!M || !PF.on || !SX.tone) { lecture.id = null; return; }
    const now = performance.now() / 1000;
    if (lecture.id !== id || lecture.prochain < now - 1) lecture = { id, pas: 0, prochain: now + 0.2 };
    while (lecture.prochain < now + 0.6) { try { M.pas(lecture.pas, lecture.prochain - now); } catch (er) { } lecture.pas++; lecture.prochain += M.beat; }
  }, 150);

  /* Salle d'essai de Givre (?scenario=confins-m5-pouvoir) : dans la salle commune, le socle des crampons est recouvert
     par un bonus ; on en pose un devant le mur de 5 tuiles, qui devient de la glace. Seulement pour le niveau de M5. */
  const salleCommune5 = PF.salleEssai;
  PF.salleEssai = def => {
    const d = salleCommune5(def);
    if (!def || def.monde !== 'M5') return d;
    delete d._statique; // la salle se charge elle-même, jamais avec les tuiles du vrai niveau
    d.sections = d.sections.map(s => {
      const g = s.lignes.map(r => r.split('')), k = d.essaiDecalage || 0;
      for (let y = 8; y < 13; y++) { g[y][51 + k] = 'f'; g[y][52 + k] = 'f'; }
      g[12][48 + k] = 'c';
      return Object.assign({}, s, { lignes: g.map(r => r.join('')) });
    });
    return d;
  };

  /* ========== Le niveau ========== */
  PF.niveau({
    id: 'givre',
    renfort: { type: 'phoque', n: 2 }, // test Confins 1 : plus d'ennemis (monde.js, renfort)
    nom: 'Le Lac des geysers',
    resume: 'Une lune de glace sous Colosse. Ça glisse, ça jaillit, et une machine de l’Aube garde la balise.',
    monde: 'M5',
    tempsObjectif: 80, // 1:20, demandé au test V1       // robot 91,75 s sans dégât, crampons seuls, Reine comprise (× 1,5 arrondi à 5 s) — test Confins 3 : 1:30 demandé (le joueur l’a fait en 1:30)
    musique: 'givreLac',
    replique: 'J’ai glissé jusqu’ici. C’était voulu.',
    physique: { gravite: 0.35, reglages: { saut: 560, chuteMax: 330, sautParoi: 470 } }, // saut plafonné ≈ 7,4 tuiles, chute lente
    zoom: 0.78, zoomArene: 0.72, // caméra dézoomée (lue par le module « givre »)
    palette: {
      ciel: ['#06121c', '#0e2a40', '#1b3a52'], lointain: '#14304a', moyen: '#0c1f30', brume: 'rgba(143,211,255,.12)',
      roche: ['#23384a', '#203445'], rocheBord: ['#eaf8ff', '#a9cfe6'], herbe: '#bfe8ff', cristal: [BLEU, BLANC],
      metal: ['#22303a', '#18222a', '#3d5566']
    },
    blindage: { plaque: '#bfe8ff', ombre: '#6aa8cc', reflet: 'rgba(255,255,255,.7)', rivet: '#4a86a8' }, // plaques de glace
    fond,
    couleurDepart: 0,
    test: {
      boss: { x: 258, y: 59, pouvoir: 'crampons' }, // ?scenario=confins-m5-boss : dans le couloir, devant l'arène (tuiles)
      // route du robot (outils/bot-plateforme.js) : colonnes et lignes de la grande grille, avec les seuls crampons
      route: [
        { x: 12, y: 29 }, { x: 30, y: 29 }, { x: 44, y: 29 }, { x: 58, y: 29 }, { x: 66, y: 26 }, { x: 76, y: 26, n: 'borne 1' },          // 1 Â· le Lac
        { x: 83, y: 26, n: 'crampons' }, { x: 93, y: 14, n: 'paroi A' }, { x: 106, y: 5, n: 'colonne B' }, { x: 112, y: 10 }, { x: 117, y: 26 }, { x: 137, y: 26, n: 'borne 2' }, // 2
        { x: 143, y: 26 }, { x: 162, y: 18, n: 'pilier 1' }, { x: 180, y: 18, n: 'pilier 2' }, { x: 198, y: 18, n: 'pilier 3' }, { x: 216, y: 14 }, { x: 221, y: 14, n: 'borne 3' }, // 3
        { x: 228, y: 14 }, { x: 246, y: 18 }, { x: 244, y: 24 }, { x: 237, y: 32 }, { x: 235, y: 36, n: 'borne 4' }, { x: 240, y: 48 }, { x: 248, y: 59 }, { x: 254, y: 59 }, // 4
        { x: 257, y: 59, n: 'borne 5' }, { x: 268, y: 59, n: 'arène' }, { boss: true, n: 'Reine' }, { x: 302, y: 59, n: 'balise' }            // 5
      ],
      // les trois éclats (à passer au robot morceau par morceau : options de / a / pouvoir)
      secrets: [
        { x: 41, y: 29, n: 'geyser' }, { x: 47, y: 22 }, { x: 52, y: 22, n: 'éclat 1', atteint: W => W.st.eclats[0] === 1 },
        { x: 112, y: 10 }, { x: 123, y: 10, n: 'réacteur' }, { x: 127, y: 10 }, { x: 136, y: 10, n: 'éclat 2', atteint: W => W.st.eclats[1] === 1 },
        { x: 221, y: 14 }, { x: 228, y: 14 }, { x: 246, y: 18 }, { x: 244, y: 24 }, { x: 232, y: 30 }, { x: 228, y: 40, n: 'éclat 3', atteint: W => W.st.eclats[2] === 1 }
      ]
    },
    sections: [
      { // 1 · découverte : la glace glisse, le phoque, les stalactites, un premier geyser. Secret : la poche derrière la fausse roche, au-dessus de l'arche (geyser).
        nom: 'Le Lac gelé', decalage: 16, largeur: 80,
        lignes: [
        '##..............................................................................',
        '##..............................................................................',
        '##..............................................................................',
        '##..............................................................................',
        '##..............................................................................',
        '##................................................########......................',
        '##................................................xx1#####......................',
        '##..........................................##############......................',
        '##..........................................##############......................',
        '##...........................................s...s....s.........................',
        '##....................................................................N.....P...',
        '##............................................................ffffffffffffffffff',
        '##............................................................ffffffffffffffffff',
        '##..@...................N................d....................ffffffffffffffffff',
        '##########ffffffffffffffffffffffff.....fffffffffffffffffffffffffffffffffffffffff',
        '##################################.....#########################################',
        '##################################^^^^^#########################################',
        '################################################################################'
        ],
        objets: [
          { type: 'givre', x: 0, y: 0 }, { type: 'givreDevant', x: 0, y: 0 },
          { type: 'panneau', icone: 'marcher', x: 6, y: 13 },
          { type: 'panneau', icone: 'sauter', x: 9, y: 13 },
          { type: 'panneauGivre', icone: 'glace', x: 13, y: 13 },
          { type: 'panneau', icone: 'ecraser', x: 20, y: 13 },
          { type: 'panneau', icone: 'danger', x: 32, y: 13 },
          { type: 'panneauGivre', icone: 'geyser', x: 39, y: 13 },
          { type: 'decor', quoi: 'givreCapsule', x: 16, y: 13, nom: 'AUBE·S3' },
          { type: 'decor', quoi: 'givreAiguilles', x: 3, y: 13, taille: 0.9 },
          { type: 'decor', quoi: 'givreAiguilles', x: 60, y: 13, taille: 1.2 },
          { type: 'decor', quoi: 'givreAiguilles', x: 74, y: 10, taille: 0.8 }
        ]
      },
      { // 2 · le pouvoir : les crampons. Paroi de glace de 12 tuiles, cheminée piégée, colonne de 9 tuiles.
        // Secret : le réacteur (socle au bout de la corniche) franchit le tunnel bas aux pics de l'éclat 2.
        nom: 'Les Falaises', decalage: 6, largeur: 60,
        lignes: [
        '.........................fff................................',
        '.........................fff................................',
        '.........................fff................................',
        '.........................fff..................##############',
        '.........................fff...............J............2.##',
        '.........................fffffffffff...fffffff###....#######',
        '.........................fff..................###^^^^#######',
        '.........................fff..................##############',
        '.........................fff....................s.....s.....',
        '........ffffffffffffff...fff................................',
        '........ffffffffffffff...fff................................',
        '........ffffffffffffff...fff................................',
        '........ffffffffffffff...fff................................',
        '........ffffffffffffff...fff................................',
        '........ffffffffffffff...fff................................',
        '........ffffffffffffff...fff................................',
        '........ffffffffffffff...fff................................',
        '........ffffffffffffff...fff................................',
        '........ffffffffffffff...fff................................',
        '........ffffffffffffff...fff................................',
        '...c....ffffffffffffff...fff.............N...............P..',
        '########ffffffffffffff...fff################################',
        '########ffffffffffffff^^^fff################################',
        '########ffffffffffffff###fff################################'
        ],
        objets: [
          { type: 'panneauGivre', icone: 'crampons', x: 5, y: 20 },
          { type: 'panneau', icone: 'danger', x: 35, y: 20 },
          { type: 'decor', quoi: 'givreAiguilles', x: 31, y: 20, taille: 1.3 },
          { type: 'decor', quoi: 'givreAiguilles', x: 50, y: 20 },
          { type: 'decor', quoi: 'givreCapsule', x: 31, y: 4, angle: -0.3, nom: 'AUBE·S5' }
        ]
      },
      { // 3 · ce qui change : le champ de geysers en cadence, au-dessus d'un lac de pics. Méduses dans les courants.
        nom: 'Le Champ de geysers', decalage: 6, largeur: 84,
        lignes: [
        '....................................................................................',
        '....................................................................................',
        '....................................................................................',
        '....................................................................................',
        '....................................................................................',
        '....................................................................................',
        '...................................................M................................',
        '...............................M....................................................',
        '.................................................................................P..',
        '..........................................................................ffffffffff',
        '..........................................................................ffffffffff',
        '..........................................................................ffffffffff',
        '..........................................................................ffffffffff',
        '.....................fff...............fff...............fff..............ffffffffff',
        '.....................fff...............fff...............fff..............ffffffffff',
        '.....................fff...............fff...............fff..............ffffffffff',
        '.....................fff...............fff...............fff..............ffffffffff',
        '.....................fff...............fff...............fff..............ffffffffff',
        '.....................fff...............fff...............fff..............ffffffffff',
        '.....................fff...............fff...............fff..............ffffffffff',
        '...O.................fff...............fff...............fff..............ffffffffff',
        '######...............fff...............fff...............fff..............ffffffffff',
        '######^^^^^^^..^^^^^^fff^^^^^^^..^^^^^^fff^^^^^^^..^^^^^^fff^^^^^^..^^^^^^ffffffffff',
        '#####################fff###############fff###############fff##############ffffffffff'
        ],
        objets: [
          { type: 'panneauGivre', icone: 'geyser', x: 1, y: 20 },
          { type: 'geyser', x: 13, y: 22, l: 2, h: 14, periode: 3.4, duree: 1.7, phase: 0 },
          { type: 'geyser', x: 31, y: 22, l: 2, h: 14, periode: 3.4, duree: 1.7, phase: 0.85 },
          { type: 'geyser', x: 49, y: 22, l: 2, h: 14, periode: 3.4, duree: 1.7, phase: 1.7 },
          { type: 'geyser', x: 66, y: 22, l: 2, h: 15, periode: 3.4, duree: 1.7, phase: 2.55 },
          { type: 'decor', quoi: 'givreAiguilles', x: 78, y: 8, taille: 1.1 }
        ]
      },
      { // 4 · la partie intense : la crevasse, une descente verticale lente et piégée (pics, stalactites, méduses).
        // Secret : l'éclat 3, dans la poche de la paroi gauche (fausse glace), en se laissant glisser accroché.
        nom: 'La Crevasse', decalage: 4, largeur: 32,
        lignes: [
        '............................ff##',
        '............................ff##',
        '............................ff##',
        '............................ff##',
        '............................ff##',
        '............................ff##',
        '............................ff##',
        '............................ff##',
        '............................ff##',
        '............................ff##',
        '............................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff.^^^^^^^............ff##',
        '######ffffffffff............ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff...........^^^^^^^^.ff##',
        '######ff...........fffffffffff##',
        '######ff.............s...s..ff##',
        '######ff....................ff##',
        '######ff...M................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff...P................ff##',
        '######ff.fffff..............ff##',
        '######ff.fffff..............ff##',
        '###...xx....................ff##',
        '###.3.xx....................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff^^^^^^......^^^^^^^.ff##',
        '######ffffffff......ffffffffff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff...............M....ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff....................ff##',
        '######ff........................',
        '######ff........................',
        '######ff........................',
        '######ff^^^^^^^^^^..............',
        '################################',
        '################################',
        '################################',
        '################################',
        '################################',
        '################################'
        ],
        objets: [
          { type: 'panneau', icone: 'danger', x: 3, y: 10 },
          { type: 'decor', quoi: 'givreAiguilles', x: 24, y: 55, taille: 0.9 }
        ]
      },
      { // 5 · le final : la Reine des geysers dans son arène, puis la balise
        nom: 'Le Grand Geyser', decalage: 42, largeur: 52,
        lignes: [
        '####################################################',
        '######ff........vvvvvvvvvvvvvv........ff############',
        '######ff..............................ff############',
        '######ff..............................ff############',
        '######ff..............................ff############',
        '######ff..............................ff############',
        '######ff..............................ff############',
        '######ff..............................ff############',
        '######ff..............................ff############',
        '######ff..............................ff############',
        '######ff..............................ff############',
        '######ff..............................ff############',
        '######ff..............................ff############',
        '######ff..............................ff############',
        '....................................................',
        '....................................................',
        '....................................................',
        '.P.cO.........................................G.....',
        '########ffffffffffffffffffffffffffffff##############',
        '####################################################',
        '####################################################',
        '####################################################',
        '####################################################'
        ],
        objets: [
          { type: 'grille', role: 'entree', x: 7, y: 14, h: 4 },
          { type: 'grille', role: 'sortie', x: 38, y: 14, h: 4 },
          { type: 'geyser', x: 11, y: 17, l: 1, h: 5, periode: 3.0, duree: 1.1, phase: 0, force: 420, reine: true },
          { type: 'geyser', x: 15, y: 17, l: 1, h: 5, periode: 3.0, duree: 1.1, phase: 0.75, force: 420, reine: true },
          { type: 'geyser', x: 30, y: 17, l: 1, h: 5, periode: 3.0, duree: 1.1, phase: 1.5, force: 420, reine: true },
          { type: 'geyser', x: 34, y: 17, l: 1, h: 5, periode: 3.0, duree: 1.1, phase: 2.25, force: 420, reine: true },
          { type: 'geyser', x: 22, y: 17, l: 2, h: 16, pilote: true, grand: true, reine: true, force: 700 },
          { type: 'reine', x: 22, y: 17, arene: [8, 37] },
          { type: 'decor', quoi: 'givreAiguilles', x: 43, y: 17 },
          { type: 'decor', quoi: 'givreCapsule', x: 49, y: 17, angle: 0.1, nom: 'AUBE·S1' }
        ]
      }
    ]
  });
})(window.F);
