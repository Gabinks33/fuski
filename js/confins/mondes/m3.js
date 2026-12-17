/* Fuski · Les Confins · M3 · Ocre · les Dunes d’épaves (lot L2).

   TOUT le monde M3 vit dans ce fichier : son pouvoir (PF.pouvoir), ses ennemis et son boss (PF.module),
   ses tuiles ou objets particuliers, son fond (champ fond), ses musiques et ses sons (F.Sfx.ajouteTheme / ajouteSon),
   sa réplique à la balise (champ replique), et le niveau lui-même (PF.niveau({ monde: 'M3', … })).
   Conception : fuski-concept-valide.html, section « Les Confins M1 à M7 », bloc M3. Guides : niveaux/faille.js
   (format d'un niveau), pouvoirs.js (ajouter un pouvoir), sequences.js (cinématiques).

   CE QUI EST PROPRE À OCRE
     Physique   gravité 0,6 (3,7 m/s² adoucie : sauts d'environ 6 tuiles de haut, 8 de long), champ « physique ».
     Vent       latéral, il change de sens toutes les 8 à 12 s (RYTHME), annoncé 1,6 s avant par les manches à air
                et un sifflement. Il pousse Muski (un peu au sol, plus en l'air, beaucoup voile ouverte), pas sous un abri.
                Régime par section dans le champ « m3vent » du niveau : tourne | droite | gauche | calme, force (px/s),
                poussiere (0..1, tempête de poussière : la vue se referme autour de Muski).
     Voile      le pouvoir du monde (socle « H ») : tenir Espace en l'air ralentit la chute et le vent porte Muski.
     Lettres de grille réservées à M3 : H voile · m crabe-épave · n chapardeur · q tourbillon · F manche à air (p libre).
     Objets     m3ciel (le vent, un par niveau) · m3glisse (sable qui glisse) · m3mouvant (sables mouvants)
                m3bascule (épave basculante) · m3epave (épave pendue à un câble : levier, arc, cargaison d'éclat)
                m3levier · m3barriere · m3ver (le Ver des dunes, poursuite) · m3panneau.
   Les effets (sons, bandeaux, particules) des objets passent par la file W.m3.fx, lue au dessin seulement :
   le robot de test, qui ne dessine rien, n'en joue aucun. */
(function (F) {
  const PF = F.PF, T = PF.T, DT = PF.DT, C = PF.COUL, D = PF.D, TAU = Math.PI * 2, chev = PF.chev;
  const O = { nuit: '#2a140c', rouille: '#7a3b1c', ocre: '#d9823b', sable: '#f2c27a', coque: '#4f8dff', coqueF: '#2b4a7a', coqueS: '#1a2d4f' };
  const appr = (v, c, d) => v < c ? Math.min(c, v + d) : Math.max(c, v - d);
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- état du monde dans W (copié avec W par le robot) et file d'effets ---------- */
  const M3 = W => W.m3 || (W.m3 = { vent: 0, dir: 1, prochain: 6, annonce: 0, k: 0, poussiere: 0, fx: [], musVer: 0 });
  const fx = (W, ...a) => { const m = M3(W); if (m.fx.length < 40) m.fx.push(a); };
  function lireFx(W, R) {
    const m = W.m3; if (!m || !m.fx.length) return;
    const L = m.fx; m.fx = [];
    for (const a of L) switch (a[0]) {
      case 'son': if (R.son) PF.son(a[1]); break;
      case 'bandeau': R.bandeau(a[1], a[2], Object.assign({ place: 'bas', d: 2.4 }, a[3] || {})); break;
      case 'gerbe': R.gerbe(a[1], a[2], a[3], a[4], a[5], a[6]); break;
      case 'poussiere': R.poussiere(a[1], a[2], a[3], a[4]); break;
      case 'anneau': R.anneau(a[1], a[2], a[3], a[4]); break;
      case 'shake': R.shake = Math.max(R.shake, a[1]); break;
      case 'flash': R.flash = a[1]; R.flashC = a[2]; break;
      case 'musique': if (R.son) { PF.musique(a[1]); } break;
      case 'musVer': if (R.son) { PF.musique(null); musiqueVer(); } break;
    }
  }
  /* Dessin en coordonnées de l'écran (HUD, tempête), depuis le dessin d'un objet. */
  function ecran(ctx, R, f) { ctx.save(); ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0); f(R.sw / R.vw); ctx.restore(); }
  const versEcran = (R, x, y, s) => [(x - (R.cam.x - R.vw / 2)) * s, (y - (R.cam.y - R.vh / 2)) * s];

  /* ================= LE VENT (objet m3ciel, un par niveau) ================= */
  const RYTHME = [10, 8.5, 11.5, 9, 12, 8, 10.5, 9.5]; // secondes entre deux changements de sens (8 à 12 s)
  function abrite(W, p) { // un plafond au-dessus de la tête (4 tuiles) coupe le vent
    const cx = Math.floor((p.x + p.w / 2) / T), cy = Math.floor(p.y / T);
    for (let y = cy - 1; y >= cy - 4; y--) if (PF.solide(W, cx, y)) return true;
    return false;
  }
  PF.module('m3ciel', {
    cree(e, W) { e.w = 1; e.h = 1; e.calque = 1; M3(W); },
    maj(e, W, dt) {
      const m = M3(W), p = W.p, reg = (W.s.def.m3vent && W.s.def.m3vent[W.sec]) || { regime: 'calme' }, t = W.n * DT;
      e.x = p.x - 300; e.y = p.y - 200; e.w = 600; e.h = 400; // toujours à l'écran (le rendu ne dessine que ce qui est visible)
      let cible = 0;
      if (reg.regime === 'tourne') {
        if (t >= m.prochain - 1.6 && !m.annonce) { m.annonce = 1; fx(W, 'son', 'm3Sifflement'); }
        if (t >= m.prochain) { m.dir = -m.dir; m.annonce = 0; m.k++; m.prochain = t + RYTHME[m.k % RYTHME.length]; fx(W, 'son', 'm3Rafale'); }
        cible = m.dir * reg.force;
      } else {
        m.annonce = 0; if (m.prochain < t + 3) m.prochain = t + 3;
        if (reg.regime === 'droite') { cible = reg.force; m.dir = 1; } else if (reg.regime === 'gauche') { cible = -reg.force; m.dir = -1; }
      }
      m.vent = appr(m.vent, cible, 520 * dt);
      m.poussiere = appr(m.poussiere, reg.poussiere || 0, dt / 2);
      // le vent pousse Muski : un peu au sol, plus en l'air, beaucoup voile ouverte ; presque pas sous un abri
      if (p.mort <= 0 && !W.pilote && !W.fini && p.dashT <= 0 && Math.abs(m.vent) > 1) {
        const voile = p.voile && p.pouvoir === 'voile' && !p.sol;
        const k = (voile ? 1 : p.sol ? 0.22 : 0.45) * (abrite(W, p) ? 0.15 : 1);
        PF.bougerX(W, p, m.vent * k * dt);
      }
    },
    dessin(ctx, e, R) {
      const W = R.W, m = W.m3; lireFx(W, R);
      if (!m) return;
      ecran(ctx, R, s => {
        const p = W.p, [px, py] = versEcran(R, p.x + p.w / 2, p.y + p.h / 2, s), k = m.poussiere, d = Math.sign(m.vent) || 1;
        // sable soufflé (toujours un peu), tempête de poussière (la vue se referme autour de Muski)
        const n = Math.round(10 + 60 * k + 30 * Math.min(1, Math.abs(m.vent) / 240)), sp = 300 + Math.abs(m.vent) * 3;
        if (k > 0.02) {
          const g = ctx.createRadialGradient(px, py, 80 * s, px, py, 330 * s);
          g.addColorStop(0, 'rgba(120,62,24,0)'); g.addColorStop(1, `rgba(110,55,22,${0.88 * k})`);
          ctx.fillStyle = g; ctx.fillRect(0, 0, R.sw, R.sh);
          ctx.fillStyle = `rgba(217,130,59,${0.14 * k})`; ctx.fillRect(0, 0, R.sw, R.sh);
        }
        ctx.fillStyle = `rgba(242,194,122,${0.12 + 0.3 * k})`;
        for (let i = 0; i < n; i++) { const L = R.sw + 300, x = ((i * 173.3 + R.t * sp * d) % L + L) % L - 150, y = (i * 61.7 + Math.sin(R.t * 0.7 + i) * 24 + R.sh) % R.sh; ctx.fillRect(x, y, 26 + (i % 5) * 12, 1.5); }
        // indicateur de vent sous les éclats (le changement clignote 1,6 s avant)
        if (R.hud && !W.pilote && (W.s.def.m3vent || []).length) {
          const x = R.sw - 123, y = 62, a = m.annonce && Math.floor(R.t * 6) % 2;
          ctx.fillStyle = 'rgba(7,10,9,.6)'; D.rr(ctx, x - 45, y - 14, 90, 28, 8); ctx.fill();
          ctx.font = '700 9px "JetBrains Mono", monospace'; ctx.textAlign = 'left'; ctx.fillStyle = a ? C.ambre : '#9fb3aa'; ctx.fillText('VENT', x - 38, y + 3);
          const f = Math.min(1, Math.abs(m.vent) / 220), dd = m.annonce ? -m.dir : d;
          ctx.save(); ctx.translate(x + 18, y); ctx.scale(dd, 1); ctx.fillStyle = a ? C.ambre : O.sable; ctx.globalAlpha = m.annonce ? 1 : 0.35 + 0.65 * f;
          D.poly(ctx, [[-14, -3], [4, -3], [4, -8], [14, 0], [4, 8], [4, 3], [-14, 3]]); ctx.fill(); ctx.restore();
        }
      });
    }
  });

  /* ================= LE POUVOIR : LA VOILE ================= */
  PF.pouvoir('voile', {
    nom: 'Voile', c: O.sable, lettre: 'H',
    aide: 'Tiens Espace en l’air : tu planes, le vent te porte · remplace ton pouvoir',
    icone(ctx) { ctx.fillRect(-1, -9, 2, 18); D.poly(ctx, [[1, -8], [9, 5], [1, 5]]); ctx.fill(); ctx.globalAlpha = 0.6; D.poly(ctx, [[-1, -5], [-7, 5], [-1, 5]]); ctx.fill(); ctx.globalAlpha = 1; },
    maj(W, p, inp, dt) { // maintenue : s'ouvre en l'air (fin de montée), freine la chute jusqu'à W.PH.voileChute
      p.voile = !!inp.pouvoir && !p.sol && p.dashT <= 0 && p.vy > -200;
      if (p.voile) { const cap = (W.PH.voileChute || 105) - W.PH.gChute * dt; if (p.vy > cap) p.vy = Math.max(cap, p.vy - 3000 * dt); }
    },
    quitte(W, p) { p.voile = false; },
    antenne: p => p.voile ? '#fff3dc' : O.sable,
    dessin(ctx, p, cx, bas, R) { // la voile pliée dans le dos, et le son quand elle s'ouvre
      const ouverte = p.voile && !p.sol;
      if (ouverte && !R._m3voile && R.son) PF.son('m3Voile');
      R._m3voile = ouverte;
      if (!ouverte) { ctx.fillStyle = '#b07a3e'; D.rr(ctx, cx - p.face * 15 - 3, bas - 24, 6, 13, 2); ctx.fill(); ctx.fillStyle = O.coque; ctx.fillRect(cx - p.face * 15 - 3, bas - 19, 6, 2); }
    },
    dessinApres(ctx, p, cx, bas, R) { // la toile gonflée, penchée par le vent
      if (!(p.voile && !p.sol)) return;
      const v = (R.W.m3 && R.W.m3.vent) || 0, k = borne(v / 220, -1, 1), fl = Math.sin(R.t * 17) * 1.6;
      ctx.save(); ctx.translate(cx, bas - 22);
      ctx.strokeStyle = 'rgba(42,20,12,.8)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-24 + k * 8, -30); ctx.moveTo(8, 0); ctx.lineTo(24 + k * 8, -30); ctx.moveTo(0, -2); ctx.lineTo(k * 9, -38); ctx.stroke();
      ctx.fillStyle = O.sable; ctx.beginPath(); ctx.moveTo(-26 + k * 8, -30); ctx.quadraticCurveTo(k * 14, -62 + fl, 26 + k * 8, -30); ctx.quadraticCurveTo(k * 9, -40, -26 + k * 8, -30); ctx.fill();
      ctx.fillStyle = O.coque; ctx.beginPath(); ctx.moveTo(-6 + k * 9, -32); ctx.quadraticCurveTo(k * 12, -52 + fl, 6 + k * 9, -32); ctx.quadraticCurveTo(k * 9, -36, -6 + k * 9, -32); ctx.fill();
      ctx.strokeStyle = O.ocre; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-26 + k * 8, -30); ctx.quadraticCurveTo(k * 14, -62 + fl, 26 + k * 8, -30); ctx.stroke();
      ctx.restore();
    }
  });

  /* ================= LE TERRAIN ================= */
  PF.module('m3manche', { // manche à air (lettre F) : montre le vent ; elle s'agite et se retourne 1,6 s avant un changement
    calque: -1,
    cree(e) { e.bx = e.x + T / 2; e.by = e.y + T; e.x = e.bx - 50; e.w = 100; e.y = e.by - 90; e.h = 90; e.calque = -1; },
    dessin(ctx, e, R) {
      const m = R.W.m3 || { vent: 0, annonce: 0, dir: 1 }, x = e.bx, y = e.by;
      ctx.fillStyle = '#5a4030'; ctx.fillRect(x - 2, y - 62, 4, 62); ctx.fillStyle = '#3a2418'; ctx.fillRect(x - 6, y - 3, 12, 3);
      let a = borne(m.vent / 200, -1, 1); // -1 gauche … 1 droite
      if (m.annonce) a = a * 0.4 + Math.sin(R.t * 22 + x) * 0.5 - m.dir * 0.3; // elle bat et commence à se retourner
      const ang = a >= 0 ? (1 - a) * 1.25 : Math.PI - (1 + a) * 1.25, L = 30, fl = Math.sin(R.t * (8 + Math.abs(a) * 10) + x) * (0.08 + 0.12 * Math.abs(a));
      ctx.save(); ctx.translate(x, y - 58); ctx.rotate(ang + fl);
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#f4efe6' : '#e2572b'; const h0 = 7 - i * 1.2; ctx.fillRect(i * L / 4, -h0, L / 4 + 0.5, h0 * 2); }
      ctx.restore();
      if (m.annonce) D.halo(ctx, x, y - 58, 16, C.ambre, 0.35 + 0.25 * Math.sin(R.t * 12));
    }
  });

  PF.module('m3glisse', { // sable qui glisse : { x, y (ligne où l'on marche), l, dir: -1 | 1 } ; pousse Muski quand il y est posé
    cree(e, W, o) { e.w = (o.l || 3) * T; e.h = T; e.dir = o.dir || -1; e.calque = -1; },
    maj(e, W, dt) {
      const p = W.p;
      if (p.mort <= 0 && p.sol && !p.plat && chev(p, e)) PF.bougerX(W, p, e.dir * 70 * dt);
    },
    dessin(ctx, e, R) {
      const y = e.y + T;
      ctx.fillStyle = 'rgba(242,194,122,.55)';
      for (let i = 0; i < e.w / 10; i++) { const x = e.x + ((i * 10 + R.t * 70 * e.dir) % e.w + e.w) % e.w; ctx.fillRect(x, y - 2 - (i % 3), 6, 2); }
    }
  });

  PF.module('m3mouvant', { // sables mouvants : { x, y (surface), l, h } ; on s'enfonce lentement, on peut en ressauter, la tête dessous = retour à la borne
    cree(e, W, o) { e.w = (o.l || 4) * T; e.h = (o.h || 3) * T; e.calque = -1; },
    maj(e, W, dt) {
      const p = W.p;
      if (p.mort > 0 || !chev(p, e)) return;
      if (p.vy > 32) p.vy = 32;
      p.coyote = W.PH.coyote; p.dashAir = true;            // on peut toujours sauter pour sortir
      PF.bougerX(W, p, -p.vx * 0.6 * dt);                   // le sable freine
      if (p.y > e.y + 4) { PF.blesser(W, p.x + p.w / 2); fx(W, 'poussiere', p.x + p.w / 2, e.y, 10, O.sable); }
    },
    dessin(ctx, e, R) {
      const g = ctx.createLinearGradient(0, e.y, 0, e.y + e.h); g.addColorStop(0, '#c98a45'); g.addColorStop(1, '#6a3418');
      ctx.fillStyle = g; ctx.fillRect(e.x, e.y + 3, e.w, e.h - 3);
      ctx.fillStyle = '#e0a860';
      ctx.beginPath(); ctx.moveTo(e.x, e.y + 4); for (let x = 0; x <= e.w; x += 8) ctx.lineTo(e.x + x, e.y + 3 + Math.sin(x * 0.12 + R.t * 1.6) * 2); ctx.lineTo(e.x + e.w, e.y + 8); ctx.lineTo(e.x, e.y + 8); ctx.fill();
      ctx.strokeStyle = 'rgba(42,20,12,.35)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < e.w / 70; i++) { const cx = e.x + 35 + i * 70, cy = e.y + 22; ctx.beginPath(); ctx.ellipse(cx, cy, 14 + Math.sin(R.t * 2 + i) * 3, 4, 0, R.t * 1.5 + i, R.t * 1.5 + i + 4.5); ctx.stroke(); }
    }
  });

  /* Épave basculante : trois tronçons de coque (des plateformes du moteur) sur un pivot ; un bout chargé s'enfonce. */
  const dessinPlateforme = PF.MOD.plateforme.dessin;
  if (!PF.MOD.plateforme._m3) { PF.MOD.plateforme._m3 = true; PF.MOD.plateforme.dessin = function (ctx, e, R) { if (e.m3) return; return dessinPlateforme.call(this, ctx, e, R); }; } // les tronçons sont dessinés par la bascule
  PF.module('m3bascule', { // { x: colonne du pivot, y: ligne du plateau, L: écart entre tronçons (tuiles), l: largeur d'un tronçon }
    cree(e, W, o) {
      e.L = (o.L || 3) * T; e.l = o.l || 3; e.cx = e.x + T / 2; e.cy = e.y; e.ang = 0; e.yPied = W.s.H; // pivot sur un pilier qui descend jusqu'en bas (trou dessous)
      // test Confins 2 (« on passe encore à travers ») : une seule planche au lieu de trois tronçons ; sa hauteur est celle de la pente sous Muski
      e.larg = 2 * e.L + e.l * T;
      e.bouts = [PF.ajoute(W, 'plateforme', { x: e.cx - e.larg / 2, y: e.cy, l: Math.round(e.larg / T), dx: 0, dy: 0, periode: 1, m3: true }).id];
      e.w = 2 * e.L + e.l * T; e.x = e.cx - e.w / 2; e.y = e.cy - T * 3; e.h = T * 7; e.calque = 0;
    },
    poser(e, W) {
      // test Confins 1 (« on passe à travers ») : les trois tronçons sont plats, donc en pente ils formaient des marches de 35 px
      // qu'on traversait par-dessous. Chaque tronçon prend maintenant la hauteur de la planche au point le plus proche de Muski :
      // sous ses pieds, c'est la vraie pente, et deux tronçons voisins ont la même hauteur à leur jonction (plus de marche).
      const tg = Math.tan(e.ang), pcx = W.p.x + W.p.w / 2, b = W.ents.find(o => o.id === e.bouts[0]); if (!b) return;
      b.w = e.larg * Math.cos(e.ang); b.x0 = e.cx - b.w / 2;
      const xs = Math.max(b.x0, Math.min(b.x0 + b.w, pcx));
      b.y0 = e.cy + (xs - e.cx) * tg;
    },
    maj(e, W, dt) {
      const p = W.p; let c = 0;
      if (p.plat && p.mort <= 0 && p.plat.id === e.bouts[0]) { const d = p.x + p.w / 2 - e.cx; if (Math.abs(d) > e.l * T / 2) c = Math.sign(d); }
      e.ang = appr(e.ang, c * 0.38, (c ? 0.8 : 0.45) * dt);
      if (c && !e.grince) { e.grince = true; fx(W, 'son', 'm3Grince'); } else if (!c) e.grince = false;
      this.poser(e, W);
    },
    reapparition(e, W) { e.ang = 0; this.poser(e, W); },
    dessin(ctx, e, R) {
      if (!R.W.ents.some(o => o.id === e.bouts[0])) return;
      ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(e.cx, e.cy + 10); ctx.lineTo(e.cx - 10, e.yPied); ctx.moveTo(e.cx, e.cy + 10); ctx.lineTo(e.cx + 10, e.yPied); ctx.stroke();
      ctx.save(); ctx.translate(e.cx, e.cy + 7); ctx.rotate(e.ang);
      const L = e.L + e.l * T / 2;
      ctx.fillStyle = O.coqueS; D.rr(ctx, -L, -7, 2 * L, 16, 5); ctx.fill();
      ctx.fillStyle = O.coqueF; D.rr(ctx, -L, -7, 2 * L, 11, 5); ctx.fill();
      ctx.fillStyle = O.coque; ctx.fillRect(-L + 4, -7, 2 * L - 8, 3);
      ctx.fillStyle = '#14233d'; for (let x = -L + 10; x < L - 6; x += 18) ctx.fillRect(x, 0, 2, 2);
      ctx.fillStyle = 'rgba(165,96,58,.6)'; ctx.fillRect(-L * 0.6, -3, 22, 4); ctx.fillRect(L * 0.3, -1, 14, 3);
      ctx.restore();
      ctx.fillStyle = '#5a4030'; ctx.beginPath(); ctx.arc(e.cx, e.cy + 8, 6, 0, TAU); ctx.fill(); ctx.fillStyle = O.sable; ctx.beginPath(); ctx.arc(e.cx, e.cy + 8, 2.5, 0, TAU); ctx.fill();
    }
  });

  PF.module('m3panneau', { // panneau d'aide sans texte : { icone: 'voile' | 'vent' | 'levier' | 'ver' }
    cree(e) { e.w = 34; e.h = 50; e.x += (T - e.w) / 2; e.y += T - e.h; e.calque = -1; },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, b = Math.sin(R.t * 4);
      ctx.fillStyle = '#5a4030'; ctx.fillRect(x + 15, y + 26, 4, 24);
      ctx.fillStyle = '#2a140c'; D.rr(ctx, x, y, 34, 28, 4); ctx.fill(); ctx.strokeStyle = '#7a3b1c'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.save(); ctx.translate(x + 17, y + 14); ctx.lineCap = 'round';
      const key = (kx, ky, w, txt) => { ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; D.rr(ctx, kx - w / 2, ky - 5, w, 10, 2); ctx.stroke(); ctx.fillStyle = C.ink; ctx.font = '700 6px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText(txt, kx, ky + 2.3); };
      if (e.icone === 'voile') { key(0, 7, 28, 'ESPACE'); D.icone(ctx, 'voile', 0, -5 + b, 12, O.sable); }
      else if (e.icone === 'vent') { ctx.fillStyle = O.sable; ctx.fillRect(-9, -9, 2, 18); ctx.save(); ctx.translate(-8, -7); ctx.rotate(0.15 + b * 0.1); ctx.fillStyle = '#e2572b'; ctx.fillRect(0, -3, 7, 6); ctx.fillStyle = '#f4efe6'; ctx.fillRect(7, -2.5, 6, 5); ctx.fillStyle = '#e2572b'; ctx.fillRect(13, -2, 5, 4); ctx.restore(); ctx.fillStyle = C.ambre; D.poly(ctx, [[0, 4], [9, 4], [9, 1], [14, 6], [9, 11], [9, 8], [0, 8]]); ctx.fill(); }
      else if (e.icone === 'levier') { ctx.fillStyle = O.coqueF; ctx.fillRect(-12, -10, 24, 5); ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 0); ctx.stroke(); ctx.fillStyle = C.ambre; D.poly(ctx, [[-3, 4 + b], [3, 4 + b], [0, 9 + b]]); ctx.fill(); key(9, 5, 10, '▲'); }
      else { ctx.fillStyle = C.ambre; D.poly(ctx, [[0, -10], [10, 8], [-10, 8]]); ctx.fill(); ctx.fillStyle = C.sombre; ctx.fillRect(-1, -4, 2, 7); ctx.fillRect(-1, 5, 2, 2); }
      ctx.restore();
    }
  });

  PF.DECOR.m3coque = (ctx, x, y, R, e) => { // coque bleue de l'Aube à moitié enfouie
    const k = e.taille || 1;
    ctx.save(); ctx.translate(x, y + 6); ctx.rotate(e.angle != null ? e.angle : 0.3); ctx.scale(k, k);
    ctx.fillStyle = O.coqueS; ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(-56, -40); ctx.quadraticCurveTo(-20, -62, 30, -52); ctx.lineTo(62, -30); ctx.lineTo(60, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = O.coqueF; ctx.beginPath(); ctx.moveTo(-54, -4); ctx.lineTo(-52, -38); ctx.quadraticCurveTo(-20, -58, 28, -48); ctx.lineTo(56, -28); ctx.lineTo(56, -4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = O.coque; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-50, -36); ctx.quadraticCurveTo(-20, -55, 26, -46); ctx.stroke();
    ctx.fillStyle = '#0d1626'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-30 + i * 22, -26, 5, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(217,130,59,.55)'; ctx.fillRect(-40, -14, 30, 5); ctx.fillRect(10, -20, 18, 4);
    ctx.fillStyle = '#f2b134'; ctx.font = '700 7px "Chakra Petch", sans-serif'; ctx.fillText(e.nom || 'AUBE·23', -8, -8);
    ctx.restore();
    ctx.fillStyle = '#c98a45'; D.poly(ctx, [[x - 70 * k, y + 2], [x - 30 * k, y - 8 * k], [x + 30 * k, y - 6 * k], [x + 72 * k, y + 2]]); ctx.fill(); // sable qui la recouvre
  };

  /* ================= LES ENNEMIS ================= */
  /* Crabe-épave (lettre m) : carapace de tôle, l'écraser ne marche pas (on rebondit). On le retourne d'un tir dans
     les pattes, ou en le faisant tomber : quand il charge, il ne s'arrête plus au bord. Retourné, on l'écrase. */
  PF.module('m3crabe', {
    cree(e, W, o) { e.w = 30; e.h = 20; e.x += 1; e.y += T - e.h; e.x0 = e.x; e.y0 = e.y; e.vx = -40; e.vy = 0; e.etat = 'marche'; e.t = 0; e.air = 0; e.ennemi = true; },
    maj(e, W, dt) {
      const p = W.p;
      e.t -= dt;
      e.vy = Math.min(e.vy + 1600 * dt, 700);
      if (PF.bougerY(W, e, e.vy * dt) === 1) {
        if (e.air > 0.22 && e.etat !== 'retourne') { e.etat = 'retourne'; e.t = 4; fx(W, 'son', 'm3Retourne'); fx(W, 'poussiere', e.x + 15, e.y + e.h, 8, O.sable); }
        e.vy = 0; e.air = 0;
      } else e.air += dt;
      if (e.y > W.s.H + 64) { e.mort = true; return; }
      if (e.etat === 'retourne') { e.vx = 0; if (e.t <= 0) { e.etat = 'marche'; e.vx = p.x < e.x ? -40 : 40; } }
      else {
        const dx = p.x + p.w / 2 - (e.x + e.w / 2), dy = p.y + p.h - (e.y + e.h);
        const voit = p.mort <= 0 && Math.abs(dx) < T * 6 && Math.abs(dy) < T * 1.5;
        if (voit && e.etat === 'marche') { e.etat = 'charge'; fx(W, 'son', 'm3Crabe'); }
        else if (!voit && e.etat === 'charge') e.etat = 'marche';
        e.vx = e.etat === 'charge' ? Math.sign(dx || 1) * 115 : Math.sign(e.vx || -1) * 40;
        if (e.air === 0) {
          if (PF.bougerX(W, e, e.vx * dt)) e.vx = -e.vx;
          else if (e.etat === 'marche') { const bx = e.vx > 0 ? e.x + e.w + 2 : e.x - 2; if (!PF.solideSous(W, bx, e.y + e.h + 4)) e.vx = -e.vx; }
        } else PF.bougerX(W, e, e.vx * 0.5 * dt);
      }
      const r = PF.contactEnnemi(W, e, { degats: e.etat !== 'retourne' });
      if (r === 2) { if (e.etat === 'retourne') PF.tuer(W, e, { ecrase: true }); else { fx(W, 'son', 'm3Tong'); fx(W, 'gerbe', e.x + 15, e.y, 5, O.coque, 120); } }
    },
    touche(e, W) { if (e.etat === 'retourne') PF.tuer(W, e); else { e.etat = 'retourne'; e.t = 4; e.vy = -240; e.air = 0; fx(W, 'son', 'm3Retourne'); } return true; },
    reapparition(e) { if (!e.mort) Object.assign(e, { x: e.x0, y: e.y0, vx: -40, vy: 0, etat: 'marche', air: 0, t: 0 }); },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y, ret = e.etat === 'retourne', ch = e.etat === 'charge', f = e.vx >= 0 ? 1 : -1, st = Math.sin(R.t * (ch ? 30 : 14) + x * 0.1);
      ctx.save(); ctx.translate(x + 15, y + 10); if (ret) ctx.scale(1, -1);
      ctx.strokeStyle = '#1a2d4f'; ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) { const lx = -10 + i * 10, up = (i % 2 ? st : -st) * (ret ? 3 : 2); ctx.beginPath(); ctx.moveTo(lx, 2); ctx.lineTo(lx - 3, 9 + up); ctx.stroke(); }
      ctx.fillStyle = O.coqueF; ctx.beginPath(); ctx.moveTo(-15, 4); ctx.quadraticCurveTo(-14, -11, 0, -11); ctx.quadraticCurveTo(14, -11, 15, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = O.coque; ctx.fillRect(-11, -8, 22, 3); ctx.fillStyle = 'rgba(217,130,59,.7)'; ctx.fillRect(-7, -3, 8, 3);
      ctx.fillStyle = '#14233d'; [-9, -3, 3, 9].forEach(rx => ctx.fillRect(rx, 0, 2, 2));
      ctx.fillStyle = '#2b4a7a'; ctx.beginPath(); ctx.arc(f * 15, -2, 5, 0, TAU); ctx.fill(); // pince
      if (!ret) { ctx.fillStyle = ch ? C.rouge : C.ambre; ctx.fillRect(f * 5 - 1, -14, 3, 4); ctx.fillRect(f * 9 - 1, -13, 3, 4); D.halo(ctx, f * 7, -13, 9, ch ? C.rouge : C.ambre, 0.5); }
      ctx.restore();
      if (ret) { for (let k = 0; k < 3; k++) { const a = R.t * 5 + k * TAU / 3; ctx.fillStyle = C.ambre; ctx.fillRect(x + 15 + Math.cos(a) * 12 - 1.5, y - 6 + Math.sin(a) * 3, 3, 3); } }
    }
  });

  /* Tourbillon (lettre q) : colonne de poussière qui se déplace avec le vent, entre ±ampl tuiles. Il soulève Muski
     (utile pour monter, dangereux sous des pics). Un tir d'arc le disperse 3 s. Voile ouverte, il porte plus haut. */
  PF.module('m3tourbillon', {
    cree(e, W, o) { e.hT = o.h || 7; e.w = 44; e.h = e.hT * T; e.bx = e.x + T / 2; e.x = e.bx - e.w / 2; e.y = e.y + T - e.h; e.x0 = e.x; e.A = (o.ampl != null ? o.ampl : 3) * T; e.calme = 0; e.ennemi = true; e.dedans = false; },
    maj(e, W, dt) {
      const m = M3(W), p = W.p;
      if (e.calme > 0) { e.calme -= dt; e.dedans = false; return; }
      e.x = borne(e.x + m.vent * 0.45 * dt, e.x0 - e.A, e.x0 + e.A);
      const d = p.mort <= 0 && chev(p, e);
      if (d) {
        const cap = p.voile && p.pouvoir === 'voile' ? -430 : -330;
        if (p.vy > cap) p.vy = Math.max(cap, p.vy - 2600 * dt);
        p.saute = false; p.coupe = false;
        if (!e.dedans) fx(W, 'son', 'm3Tourbillon');
      }
      e.dedans = d;
    },
    touche(e, W, tir) { if (e.calme > 0) return false; e.calme = 3; fx(W, 'son', 'm3Disperse'); fx(W, 'gerbe', e.x + e.w / 2, e.y + e.h - 30, 18, O.sable, 200, 100); return true; },
    reapparition(e) { e.x = e.x0; e.calme = 0; },
    dessin(ctx, e, R) {
      const a = e.calme > 0 ? 0.15 : 1, cx = e.x + e.w / 2, b = e.y + e.h;
      for (let i = 0; i < 26; i++) {
        const k = i / 26, y = b - k * e.h, r = 8 + k * 22, ang = R.t * (7 + k * 3) + i * 1.7;
        ctx.globalAlpha = a * (0.25 + 0.35 * Math.sin(i * 1.3 + R.t * 4) ** 2);
        ctx.fillStyle = i % 3 ? '#d9a05a' : '#f2c27a';
        ctx.fillRect(cx + Math.cos(ang) * r - 3, y + Math.sin(ang) * 3, 6 + k * 4, 3);
      }
      ctx.globalAlpha = a * 0.15; ctx.fillStyle = '#f2c27a'; ctx.beginPath(); ctx.moveTo(cx - 8, b); ctx.lineTo(cx - 30, e.y); ctx.lineTo(cx + 30, e.y); ctx.lineTo(cx + 8, b); ctx.fill();
      ctx.globalAlpha = 1;
    }
  });

  /* Chapardeur (lettre n) : enterré, il sort quand Muski approche avec un pouvoir, fonce, le lui vole et s'enfuit.
     L'écraser (ou le toucher à l'arc) avant qu'il ne s'enterre rend le pouvoir ; sinon le pouvoir retourne à son socle. */
  function rendre(e, W) {
    const p = W.p;
    if (!e.butin) return;
    if (!p.pouvoir) { p.pouvoir = e.butin; const N = PF.POUVOIR[e.butin]; if (N && N.prise) N.prise(W, p); fx(W, 'son', 'm3Rendu'); fx(W, 'bandeau', PF.POUV[e.butin].nom + ' récupérée', 'Le Chapardeur a rendu ton pouvoir', { c: PF.POUV[e.butin].c }); }
    e.butin = null;
  }
  PF.module('m3chapardeur', {
    cree(e, W, o) { e.w = 20; e.h = 16; e.x += 6; e.y += T - e.h; e.x0 = e.x; e.y0 = e.y; e.etat = 'cache'; e.t = 0; e.vx = 0; e.vy = 0; e.butin = null; e.fuite = 1; e.ennemi = true; },
    maj(e, W, dt) {
      const p = W.p, dx = p.x + p.w / 2 - (e.x + e.w / 2), dy = p.y + p.h - (e.y + e.h);
      e.t -= dt;
      if (e.etat === 'cache') { if (p.mort <= 0 && p.pouvoir && Math.abs(dx) < T * 5 && Math.abs(dy) < T * 3) { e.etat = 'sort'; e.t = 0.45; fx(W, 'son', 'm3Chapardeur'); fx(W, 'poussiere', e.x + 10, e.y + e.h, 8, O.sable); } return; }
      e.vy = Math.min(e.vy + 1600 * dt, 700);
      if (PF.bougerY(W, e, e.vy * dt) === 1) e.vy = 0;
      if (e.y > W.s.H + 64) { e.mort = true; if (e.butin) fx(W, 'bandeau', 'Pouvoir perdu dans le sable', 'Il est retourné sur son socle', { c: C.rouge }); return; }
      if (e.etat === 'sort') { e.vx = 0; if (e.t <= 0) { e.etat = 'fonce'; e.t = 3; } }
      else if (e.etat === 'fonce') { e.vx = Math.sign(dx || 1) * 225; if (e.t <= 0 || !p.pouvoir) { e.etat = 'creuse'; e.t = 0.8; } }
      else if (e.etat === 'fuit') { e.vx = e.fuite * 270; if (e.t <= 0) { e.etat = 'creuse'; e.t = 0.9; } }
      else if (e.etat === 'creuse') {
        e.vx = 0;
        if (e.t <= 0) { e.mort = true; fx(W, 'poussiere', e.x + 10, e.y + e.h, 10, O.sable); if (e.butin) fx(W, 'bandeau', 'Pouvoir enterré', 'Il est retourné sur son socle', { c: C.rouge }); return; }
      }
      if (e.vx && PF.bougerX(W, e, e.vx * dt) && e.etat === 'fuit') e.fuite = -e.fuite;
      const r = PF.contactEnnemi(W, e, { degats: false });
      if (r === 2) { rendre(e, W); PF.tuer(W, e, { ecrase: true }); return; }
      if (e.etat === 'fonce' && !e.butin && p.pouvoir && p.mort <= 0 && p.invul <= 0 && chev(p, e)) {
        const P = PF.POUVOIR[p.pouvoir]; if (P && P.quitte) P.quitte(W, p);
        e.butin = p.pouvoir; p.pouvoir = null; p.dashT = 0;
        e.etat = 'fuit'; e.t = 3.2; e.fuite = Math.sign(e.x + e.w / 2 - (p.x + p.w / 2)) || 1;
        fx(W, 'son', 'm3Vol'); fx(W, 'bandeau', 'Le Chapardeur a pris ta ' + PF.POUV[e.butin].nom.toLowerCase() + ' !', 'Écrase-le avant qu’il ne s’enterre', { c: C.rouge });
      }
    },
    touche(e, W) { if (e.etat === 'cache') return false; rendre(e, W); PF.tuer(W, e); return true; },
    reapparition(e) { if (!e.mort) Object.assign(e, { x: e.x0, y: e.y0, etat: 'cache', vx: 0, vy: 0, butin: null }); },
    dessin(ctx, e, R) {
      const x = e.x, y = e.y;
      if (e.etat === 'cache') { // une bosse de sable et une antenne
        ctx.fillStyle = '#c98a45'; ctx.beginPath(); ctx.ellipse(x + 10, y + 16, 13, 5, 0, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + 12, y + 12); ctx.lineTo(x + 14, y + 4); ctx.stroke();
        ctx.fillStyle = Math.sin(R.t * 5 + x) > 0.6 ? C.rouge : '#5a2a2a'; ctx.fillRect(x + 13, y + 2, 3, 3); return;
      }
      const sous = e.etat === 'sort' ? Math.max(0, e.t / 0.45) * 12 : e.etat === 'creuse' ? (1 - Math.max(0, e.t / 0.9)) * 14 : 0;
      ctx.save(); ctx.beginPath(); ctx.rect(x - 10, y - 30, 40, 46); ctx.clip(); ctx.translate(0, sous);
      const f = e.vx >= 0 ? 1 : -1, st = Math.sin(R.t * 30);
      ctx.fillStyle = '#1b1714'; ctx.fillRect(x + 3 + st * 2, y + 12, 4, 4); ctx.fillRect(x + 13 - st * 2, y + 12, 4, 4);
      ctx.fillStyle = '#9c5a2a'; D.rr(ctx, x + 1, y + 2, 18, 11, 4); ctx.fill();
      ctx.fillStyle = '#2a140c'; ctx.fillRect(x + 4, y + 5, 12, 3); ctx.fillStyle = C.vert; ctx.fillRect(x + 10 + f * 3, y + 5, 3, 3);
      if (e.butin) { const P = PF.POUV[e.butin]; D.halo(ctx, x + 10, y - 6, 16, P.c, 0.5); ctx.fillStyle = 'rgba(15,21,19,.85)'; ctx.beginPath(); ctx.arc(x + 10, y - 6, 7, 0, TAU); ctx.fill(); D.icone(ctx, e.butin, x + 10, y - 6, 9, P.c); }
      ctx.restore();
    }
  });

  /* ================= LES ÉPAVES PENDUES (boss et cargaison) =================
     { x: colonne gauche de l'épave, y: ligne de l'ancrage, l: largeur (tuiles), corde: longueur du câble (tuiles),
       lien: nom du levier qui coupe le câble, cargaison: n (un Éclat du Signal dedans : seul un tir d'arc coupe ce câble),
       boss: true (au-dessus de la piste du Ver ; ratée, elle est remontée en 1,2 s et le levier se réarme) } */
  const verDe = W => W.ents.find(o => o.type === 'm3ver');
  const CHUTE_G = 1800;
  PF.module('m3epave', {
    cree(e, W, o) {
      e.l = o.l || 4; e.ew = e.l * T; e.eh = 28; e.ex = e.x; e.ax = e.x + e.ew / 2; e.ay = e.y; e.ey0 = e.y + (o.corde || 5) * T; e.ey = e.ey0; e.vy = 0;
      e.x = e.ax - 8; e.w = 16; e.h = e.ey0 - e.ay; // la boîte de l'objet = le câble (cible de l'arc)
      e.etat = 'pend'; e.t = 0; e.ennemi = true; e.bon = false; e.sol = null;
    },
    couper(e, W) { if (e.etat !== 'pend') return; e.etat = 'tombe'; e.vy = 0; fx(W, 'son', 'm3Cable'); fx(W, 'gerbe', e.ax, e.ey0 - 4, 8, C.ambre, 160, 300); },
    maj(e, W, dt) {
      const p = W.p;
      if (e.sol == null) this.solY(e, W);
      if (e.boss) { // la lampe s'allume quand le Ver passera dessous si l'on coupe maintenant
        const v = verDe(W), tc = Math.sqrt(2 * Math.max(1, this.solY(e, W) - (e.ey0 + e.eh)) / CHUTE_G);
        e.bon = !!(v && v.etat === 'chasse' && e.etat === 'pend' && dansFenetre(e, v.tete + v.vit * tc));
      }
      if (e.etat === 'tombe') {
        e.vy += CHUTE_G * dt; e.ey += e.vy * dt;
        const sy = this.solY(e, W);
        if (p.mort <= 0 && chev(p, { x: e.ex + 4, y: e.ey, w: e.ew - 8, h: e.eh })) PF.blesser(W, e.ax);
        if (e.ey + e.eh >= sy) {
          e.ey = sy - e.eh; e.vy = 0;
          fx(W, 'son', 'm3Impact'); fx(W, 'shake', 9); fx(W, 'poussiere', e.ax - 30, sy, 10, O.sable); fx(W, 'poussiere', e.ax + 30, sy, 10, O.sable);
          if (e.cargaison) { e.etat = 'fini'; PF.ajoute(W, 'eclat', { x: e.ax - 16, y: e.ey - 34, n: e.cargaison }); fx(W, 'gerbe', e.ax, e.ey, 20, C.violet, 220, 200); }
          else if (e.boss) {
            const v = verDe(W);
            if (v && v.etat === 'chasse' && dansFenetre(e, v.tete)) { e.etat = 'fini'; PF.MOD.m3ver.blesse(v, W); }
            else { e.etat = 'pose'; e.t = 0.35; fx(W, 'bandeau', 'Raté !', 'L’épave remonte : recommence quand le Ver passe dessous', { c: C.ambre, d: 1.8 }); }
          } else e.etat = 'fini';
        }
      } else if (e.etat === 'pose') { if ((e.t -= dt) <= 0) { e.etat = 'remonte'; fx(W, 'son', 'm3Treuil'); } }
      else if (e.etat === 'remonte') { e.ey -= 280 * dt; if (e.ey <= e.ey0) { e.ey = e.ey0; e.etat = 'pend'; } }
    },
    solY(e, W) { // haut du premier sol sous l'épave
      if (e.sol != null) return e.sol;
      const c0 = Math.floor((e.ex + 4) / T), c1 = Math.floor((e.ex + e.ew - 4) / T);
      for (let cy = Math.floor((e.ey0 + e.eh) / T); cy < W.s.rows; cy++) for (let cx = c0; cx <= c1; cx++) if (PF.solide(W, cx, cy)) return (e.sol = cy * T);
      return (e.sol = W.s.H + 200);
    },
    touche(e, W) { if (e.etat !== 'pend' || (!e.cargaison && !e.boss && !e.lien)) return false; this.couper(e, W); return true; },
    reapparition(e, W) { const v = verDe(W); if (e.boss && !(v && v.etat === 'parti')) { e.etat = 'pend'; e.ey = e.ey0; e.vy = 0; } },
    dessin(ctx, e, R) {
      const sw = e.etat === 'pend' ? Math.sin(R.t * 1.3 + e.ax) * 2 : 0, ax = e.ax, ex = e.ex + sw, ey = e.ey;
      // potence : poteau et poutre
      const px = e.ex - 10;
      ctx.fillStyle = '#3a2418'; ctx.fillRect(px - 3, e.ay - 6, 6, (e.sol || R.W.s.H) - e.ay + 6); ctx.fillRect(px - 3, e.ay - 8, ax - px + 14, 6);
      ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px, e.ay + 24); ctx.lineTo(px + 24, e.ay - 5); ctx.stroke();
      // câble (coupé : un bout qui pend)
      ctx.strokeStyle = '#d8c6a4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax, e.ay - 2);
      if (e.etat === 'pend' || e.etat === 'remonte') ctx.lineTo(ax + sw, ey); else ctx.lineTo(ax + Math.sin(R.t * 3) * 4, e.ay + 26);
      ctx.stroke();
      if (e.boss) { const on = e.bon && Math.floor(R.t * 8) % 2; ctx.fillStyle = on ? C.vert : e.etat === 'pend' ? C.ambre : '#5a2a2a'; ctx.beginPath(); ctx.arc(ax, e.ay - 5, 4, 0, TAU); ctx.fill(); if (e.bon) D.halo(ctx, ax, e.ay - 5, 18, C.vert, 0.6); }
      // ombre au sol (où elle tombera)
      if (e.etat === 'pend' && e.sol) { ctx.fillStyle = e.bon ? 'rgba(70,224,160,.35)' : 'rgba(42,20,12,.35)'; ctx.beginPath(); ctx.ellipse(e.ax, e.sol - 2, e.ew * 0.45, 5, 0, 0, TAU); ctx.fill(); }
      // l'épave
      ctx.fillStyle = O.coqueS; D.rr(ctx, ex, ey, e.ew, e.eh, 6); ctx.fill();
      ctx.fillStyle = O.coqueF; D.rr(ctx, ex + 2, ey, e.ew - 4, e.eh - 7, 6); ctx.fill();
      ctx.fillStyle = O.coque; ctx.fillRect(ex + 6, ey + 2, e.ew - 12, 3);
      ctx.fillStyle = '#0d1626'; for (let i = 0; i < e.l; i++) { ctx.beginPath(); ctx.arc(ex + 16 + i * T, ey + 13, 4, 0, TAU); ctx.fill(); }
      ctx.fillStyle = 'rgba(217,130,59,.6)'; ctx.fillRect(ex + 10, ey + 17, 22, 4);
      if (e.cargaison && e.etat !== 'fini') { const g = 0.4 + 0.3 * Math.sin(R.t * 4); D.halo(ctx, ex + e.ew / 2, ey + 13, 26, C.violet, g); ctx.fillStyle = C.violet; ctx.globalAlpha = g; ctx.fillRect(ex + e.ew / 2 - 2, ey + 8, 4, 10); ctx.globalAlpha = 1; }
      if (e.etat === 'fini' && e.boss) { ctx.fillStyle = 'rgba(42,20,12,.5)'; ctx.fillRect(ex, ey + e.eh - 6, e.ew, 6); }
    }
  });
  function dansFenetre(e, tete) { return tete >= e.ex - 40 && tete <= e.ex + e.ew + 100; } // la tête et le haut du corps du Ver

  PF.module('m3levier', { // levier-pédale posé sur une caisse : y monter coupe le câble de l'épave « lien »
    cree(e) { e.w = 24; e.h = 20; e.x += 4; e.y += T - e.h; e.dedans = false; },
    maj(e, W) {
      const p = W.p, d = p.mort <= 0 && chev(p, { x: e.x - 4, y: e.y - 8, w: e.w + 8, h: e.h + 8 });
      const ep = W.ents.find(o => o.type === 'm3epave' && o.lien === e.lien);
      // monter sur la pédale coupe le câble ; rester dessus le recoupe dès que l'épave ratée est remontée
      if (d && ep && ep.etat === 'pend' && (!e.dedans || e.attend)) { PF.MOD.m3epave.couper(ep, W); e.attend = false; }
      else if (d && !e.dedans) fx(W, 'son', 'm3Clic');
      if (d && ep && ep.etat !== 'pend' && ep.etat !== 'fini') e.attend = true;
      if (!d) e.attend = false;
      e.dedans = d;
    },
    dessin(ctx, e, R) {
      const ep = R.W.ents.find(o => o.type === 'm3epave' && o.lien === e.lien), arme = ep && ep.etat === 'pend', bon = ep && ep.bon;
      if (bon) D.halo(ctx, e.x + 12, e.y + 4, 34, C.vert, 0.45 + 0.25 * Math.sin(R.t * 14));
      ctx.fillStyle = '#3a2418'; D.rr(ctx, e.x, e.y + 12, 24, 8, 2); ctx.fill();
      ctx.save(); ctx.translate(e.x + 12, e.y + 14); ctx.rotate(arme ? -0.7 : 0.9);
      ctx.strokeStyle = '#d8c6a4'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -16); ctx.stroke();
      ctx.fillStyle = bon ? C.vert : arme ? C.ambre : '#5a2a2a'; ctx.beginPath(); ctx.arc(0, -17, 4.5, 0, TAU); ctx.fill(); ctx.restore();
    }
  });

  PF.module('m3barriere', { // amas de coques qui ferme la piste ; il s'écroule quand le Ver a pris « coups » épaves
    cree(e, W, o) { e.hT = o.h || 12; e.need = o.coups || 1; e.w = T; e.h = e.hT * T; e.tuiles = []; for (let i = 0; i < e.hT; i++) e.tuiles.push((o.y + i) * W.s.cols + o.x); e.ferme = false; this.regler(e, W, true); },
    regler(e, W, ferme) { if (e.ferme === ferme) return; e.ferme = ferme; e.tuiles.forEach(i => { if (ferme) W.mod[i] = 2; else delete W.mod[i]; }); },
    maj(e, W) {
      const v = verDe(W), ouvre = !!v && (v.coups >= e.need || v.etat === 'parti');
      if (ouvre && e.ferme) { this.regler(e, W, false); fx(W, 'son', 'm3Ecroule'); fx(W, 'shake', 8); for (let i = 0; i < 4; i++) fx(W, 'gerbe', e.x + 16, e.y + e.h - i * 60, 8, O.coque, 220, 600); }
      else if (!ouvre && !e.ferme) this.regler(e, W, true);
    },
    dessin(ctx, e, R) {
      if (!e.ferme) { ctx.fillStyle = O.coqueS; for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(e.x + 16 + (i - 1) * 22, e.y + e.h - 6 - i * 3); ctx.rotate(0.3 * (i - 1)); ctx.fillRect(-22, -6, 44, 12); ctx.restore(); } return; }
      for (let i = 0; i < e.hT; i++) {
        const y = e.y + i * T, h = ((i * 7919) % 13) / 13;
        ctx.fillStyle = i % 2 ? O.coqueF : O.coqueS; ctx.save(); ctx.translate(e.x + 16, y + 16); ctx.rotate((h - 0.5) * 0.3); D.rr(ctx, -22, -15, 44, 30, 5); ctx.fill();
        ctx.fillStyle = O.coque; ctx.fillRect(-18, -13, 36, 3); ctx.fillStyle = '#0d1626'; ctx.beginPath(); ctx.arc(-6 + h * 12, 2, 4, 0, TAU); ctx.fill();
        if (h > 0.6) { ctx.fillStyle = 'rgba(217,130,59,.6)'; ctx.fillRect(-12, 8, 16, 3); }
        ctx.restore();
      }
    }
  });

  /* ================= LE BOSS : LE VER DES DUNES =================
     Une poursuite : passé la colonne de départ (x), le Ver surgit derrière Muski et le chasse vers la droite ;
     l'écran défile seul (W.arene recalée à chaque pas, jamais vers la gauche). S'il rattrape Muski : retour à la borne.
     Trois amas de coques (m3barriere) ferment la piste : chacun s'écroule quand une épave (m3epave boss) tombe sur le Ver.
     Une épave ratée remonte et se réessaie. Vitesse 130 px/s, 300 si Muski a plus de 520 px d'avance (il ne le perd
     jamais de vue) ; devant, un mur de poussière empêche Muski de sortir de l'écran (600 px devant la tête). */
  const CAM = 260; // centre de l'écran = tête du Ver + 260 px : la tête reste visible même sur un écran 4:3
  PF.module('m3ver', {
    cree(e, W, o) { e.declenche = e.x + T; e.sol = e.y; e.w = 1; e.h = 1; e.etat = 'dort'; e.tete = 0; e.cam = 0; e.coups = 0; e.pvMax = 3; e.vit = 0; e.t = 0; e.calque = 1; e.run0 = W.PH.run; e.runV0 = W.PH.runVite; },
    maj(e, W, dt) {
      const p = W.p, m = M3(W), pcx = p.x + p.w / 2;
      e.t -= dt;
      // test Confins 2 (« plus rapide, 1,5 × plus vite ») : pendant la poursuite, Muski et le Ver vont 1,5 fois plus vite
      const course = e.etat === 'surgit' || e.etat === 'chasse' || e.etat === 'touche';
      W.PH.run = e.run0 * (course ? 1.5 : 1); W.PH.runVite = e.runV0 * (course ? 1.5 : 1);
      if (e.etat === 'parti') { e.x = p.x; e.y = p.y; return; }
      if (e.etat === 'dort') {
        e.x = p.x - 100; e.y = p.y - 100; e.w = 200; e.h = 200;
        if (p.mort > 0 || pcx <= e.declenche || W.pilote) return;
        e.etat = 'surgit'; e.t = 1.3; e.tete = p.x - 340; e.cam = e.tete + CAM; e.coups = 0; m.musVer = 1;
        fx(W, 'son', 'm3Ver'); fx(W, 'shake', 12); fx(W, 'musVer');
        fx(W, 'bandeau', 'LE VER DES DUNES', 'Cours ! Saute sur la pédale quand il passe sous l’épave.', { place: 'haut', c: C.rouge, d: 3.6, grand: true });
      }
      if (e.etat === 'surgit') { e.vit = 0; if (e.t <= 0) e.etat = 'chasse'; }
      else if (e.etat === 'chasse') { e.vit = pcx - e.tete > 520 ? 450 : 195; e.tete += e.vit * dt; }
      else if (e.etat === 'touche') { e.vit = 0; e.tete -= 170 * dt; if (e.t <= 0) e.etat = 'chasse'; }
      else if (e.etat === 'meurt') { e.vit = 0; if (e.t <= 0) { e.etat = 'parti'; W.arene = null; fx(W, 'son', 'm3Enfonce'); } }
      if (e.etat !== 'meurt' && e.etat !== 'parti') { // test Confins 1 : l'écran restait bloqué après le Ver (l'arène était recréée à l'instant où il partait)
        e.cam = Math.max(e.cam, e.tete + CAM); W.arene = { x0: e.cam, x1: e.cam }; // l'écran défile seul, jamais en arrière
        if (p.x > e.tete + 600) { p.x = e.tete + 600; if (p.vx > 0) p.vx = 0; } // mur de poussière : Muski reste dans l'écran
        if (p.mort <= 0 && pcx < e.tete + 6) PF.blesser(W, e.tete - 120); // la gueule
      }
      e.x = e.tete - 520; e.w = 600; e.y = e.sol - 260; e.h = 360;
    },
    blesse(e, W) {
      e.coups++; fx(W, 'son', 'm3VerTouche'); fx(W, 'shake', 14); fx(W, 'gerbe', e.tete - 40, e.sol - 40, 30, C.ambre, 300); fx(W, 'flash', 0.4, '255,207,154');
      if (e.coups >= e.pvMax) {
        e.etat = 'meurt'; e.t = 2.4; W.st.ennemis++; W.arene = null; M3(W).musVer = 0;
        fx(W, 'musique', W.s.def.musique || 'ocre');
        fx(W, 'bandeau', 'Le Ver s’enfonce pour de bon', 'La piste est libre. La balise est droit devant.', { place: 'haut', c: C.vert, d: 3.2 });
      } else { e.etat = 'touche'; e.t = 1; fx(W, 'bandeau', `Touché · ${e.coups} / ${e.pvMax}`, null, { place: 'haut', c: C.ambre, d: 1.6 }); }
    },
    reapparition(e, W) { // retour à la borne : la poursuite recommence à zéro
      if (e.etat === 'parti' || e.etat === 'dort') return;
      Object.assign(e, { etat: 'dort', coups: 0, cam: 0, tete: 0, vit: 0 }); W.arene = null; M3(W).musVer = 0; fx(W, 'musique', W.s.def.musique || 'ocre');
    },
    dessin(ctx, e, R) {
      if (e.etat === 'dort' || e.etat === 'parti') return;
      const W = R.W, tete = e.tete, t = R.t, sorti = e.etat === 'surgit' ? 1 - Math.max(0, e.t - 0.3) : e.etat === 'meurt' ? Math.max(0, e.t / 2.4) : 1;
      // test Confins 2 : au-dessus d'un trou, le Ver ne plonge plus dans la « terre » : il reste à hauteur de piste et bat de petites ailes
      const solV = x => { const cx = Math.floor(x / T); for (let cy = Math.floor((e.sol - 4 * T) / T); cy < W.s.rows; cy++) if (PF.solide(W, cx, cy)) return cy * T; return null; };
      const solA = x => { const g = solV(x); return g == null ? e.sol : g; }, vide = x => solV(x) == null;
      const aile = (x, y, k, taille) => { // petite aile de tôle qui bat
        const b = Math.sin(t * 22 + k) * 0.6;
        ctx.save(); ctx.translate(x, y); ctx.rotate(-0.5 + b); ctx.fillStyle = 'rgba(232,240,255,.85)'; ctx.strokeStyle = '#7a8aa0'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(-taille * 0.5, -taille * 0.2, taille * 0.6, taille * 0.28, -0.3, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
      };
      const sy = solA(tete - 20), ouvre = 0.5 + 0.5 * Math.sin(t * 9), touche = e.etat === 'touche' && Math.floor(t * 16) % 2;
      const haut = 70 * sorti;
      // corps (test Confins 1 : « il vole ») : chaque anneau suit le sol sous lui et nage DANS le sable, en arches qui
      // sortent et replongent ; une bande de sable recouvre ensuite le bas des anneaux. Au-dessus d'un trou, le corps y plonge.
      const solsAnneaux = [];
      for (let i = 11; i >= 0; i--) {
        const x = tete - 70 - i * 46, v = vide(x), gy = v ? e.sol : Math.min(solA(x), sy + T * 3), arche = Math.max(0, Math.sin(t * 4 - i * 0.75));
        const y = v ? e.sol - 30 - 10 * Math.sin(t * 5 - i * 0.6) : gy + 14 - (haut * 0.35 + 34 * arche) * sorti - Math.max(0, 6 - i) * 4 * sorti, r = 40 - i * 1.4;
        if (!v) solsAnneaux.push([x, gy]);
        if (!v && y - r >= gy) continue; // entièrement sous le sable
        if (v && i % 2 === 0) aile(x, y - r * 0.6, i, 16); // au-dessus du vide : de petites ailes
        ctx.save(); ctx.beginPath(); if (v) ctx.rect(x - r - 2, y - r - 2, 2 * r + 4, 2 * r + 4); else ctx.rect(x - r - 2, y - r - 2, 2 * r + 4, gy + 2 - (y - r - 2)); ctx.clip(); // on ne voit que ce qui dépasse du sol
        ctx.fillStyle = touche ? '#ffffff' : i % 2 ? '#5a3a2a' : '#6e4632'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        ctx.fillStyle = O.coqueF; ctx.fillRect(x - r * 0.7, y - r * 0.85, r * 1.4, 7); ctx.fillStyle = '#14233d'; ctx.fillRect(x - 3, y - r * 0.85, 6, 7);
        ctx.restore();
      }
      // le sable par-dessus le bas du corps
      ctx.fillStyle = '#c98a45'; // petits bourrelets de sable là où le corps sort et replonge
      solsAnneaux.forEach(([x, gy], k) => { const bosse = (6 + 5 * Math.sin(t * 7 + k)) * sorti; ctx.beginPath(); ctx.moveTo(x - 30, gy + 1); ctx.quadraticCurveTo(x, gy - bosse * 2, x + 30, gy + 1); ctx.closePath(); ctx.fill(); });
      // tête et gueule (dents de tôle)
      const hx = tete - 40, hy = sy - haut;
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(-0.25 + Math.sin(t * 3) * 0.06);
      ctx.fillStyle = touche ? '#ffffff' : '#7a4a32'; D.rr(ctx, -52, -42, 92, 84, 30); ctx.fill();
      ctx.fillStyle = O.coqueF; D.rr(ctx, -46, -44, 70, 16, 6); ctx.fill(); ctx.fillStyle = O.coque; ctx.fillRect(-40, -42, 56, 3);
      ctx.fillStyle = '#1a0a05'; ctx.beginPath(); ctx.moveTo(40, -6 - 26 * ouvre); ctx.lineTo(-8, 0); ctx.lineTo(40, 6 + 26 * ouvre); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d8c6a4'; for (let k = 0; k < 4; k++) { const u = 8 + k * 9; ctx.beginPath(); ctx.moveTo(u, -2 - (u / 40) * 24 * ouvre); ctx.lineTo(u + 4, 6 - (u / 40) * 16 * ouvre); ctx.lineTo(u + 8, -2 - ((u + 8) / 40) * 24 * ouvre); ctx.fill(); ctx.beginPath(); ctx.moveTo(u, 2 + (u / 40) * 24 * ouvre); ctx.lineTo(u + 4, -6 + (u / 40) * 16 * ouvre); ctx.lineTo(u + 8, 2 + ((u + 8) / 40) * 24 * ouvre); ctx.fill(); }
      ctx.fillStyle = C.rouge; ctx.beginPath(); ctx.arc(-14, -20, 6, 0, TAU); ctx.fill(); D.halo(ctx, -14, -20, 22, C.rouge, 0.6);
      ctx.restore();
      if (vide(tete - 20)) { aile(hx - 20, hy - 40, 0, 22); aile(hx + 8, hy - 44, 1.5, 20); }
      // sable soulevé (pas au-dessus du vide)
      if (!vide(tete - 20)) {
      ctx.fillStyle = 'rgba(217,160,90,.6)'; for (let k = 0; k < 10; k++) { const a = t * 6 + k; ctx.fillRect(hx - 60 + ((k * 37 + t * 200) % 140), sy - 6 - Math.abs(Math.sin(a)) * 30, 5, 5); }
      ctx.fillStyle = '#c98a45'; D.poly(ctx, [[hx - 110, sy + 2], [hx - 60, sy - 18 * sorti], [hx + 10, sy - 14 * sorti], [hx + 50, sy + 2]]); ctx.fill();
      }
      // barre du boss (écran)
      if (e.etat !== 'meurt') ecran(ctx, R, () => {
        const w = R.sw, bw = Math.min(420, w * 0.5), x = w / 2 - bw / 2, y = R.sh - 46;
        ctx.textAlign = 'center'; ctx.font = '700 12px "Chakra Petch", sans-serif'; ctx.fillStyle = C.rouge; ctx.fillText('LE VER DES DUNES', w / 2, y - 8);
        for (let i = 0; i < e.pvMax; i++) { ctx.fillStyle = i < e.pvMax - e.coups ? C.rouge : 'rgba(77,97,88,.5)'; ctx.fillRect(x + i * bw / e.pvMax + 2, y, bw / e.pvMax - 4, 10); }
      });
    }
  });

  /* ================= LETTRES DE GRILLE (réservées à M3 : H m n p q F) ================= */
  Object.assign(PF.LEGENDE.objets, { m: { type: 'm3crabe' }, n: { type: 'm3chapardeur' }, q: { type: 'm3tourbillon' }, F: { type: 'm3manche' } }); // H : socle de la voile (PF.pouvoir)

  /* ================= SONS ET MUSIQUES ================= */
  const S = F.Sfx;
  if (S && S.ajouteSon) {
    const tn = (f, o) => S.tone(f, o), nz = o => S.noise(o);
    S.ajouteSon('m3Sifflement', () => { tn(1300, { type: 'sine', a: 0.25, d: 1.2, v: 0.05, glide: 1.5 }); nz({ a: 0.3, d: 1.2, v: 0.12, type: 'bandpass', f: 2400, f2: 1100, q: 3 }); });
    S.ajouteSon('m3Rafale', () => nz({ a: 0.1, d: 0.9, v: 0.22, f: 700, f2: 180 }));
    S.ajouteSon('m3Voile', () => { nz({ d: 0.16, v: 0.22, type: 'bandpass', f: 900, q: 1.5 }); tn(240, { type: 'triangle', d: 0.12, v: 0.06, glide: 1.3 }); });
    S.ajouteSon('m3Crabe', () => [0, 0.08, 0.16].forEach(t => tn(320, { type: 'square', t, d: 0.04, v: 0.05, filt: 1400 })));
    S.ajouteSon('m3Tong', () => { tn(520, { type: 'triangle', d: 0.3, v: 0.12 }); tn(780, { type: 'triangle', t: 0.02, d: 0.25, v: 0.06 }); });
    S.ajouteSon('m3Retourne', () => { tn(220, { type: 'square', d: 0.25, v: 0.07, glide: 0.5, filt: 900 }); nz({ d: 0.2, v: 0.2, f: 500 }); });
    S.ajouteSon('m3Tourbillon', () => nz({ a: 0.08, d: 0.6, v: 0.12, type: 'bandpass', f: 700, f2: 1600, q: 1.2 }));
    S.ajouteSon('m3Disperse', () => nz({ d: 0.4, v: 0.2, type: 'highpass', f: 2000, f2: 600 }));
    S.ajouteSon('m3Chapardeur', () => [0, 0.07, 0.14].forEach((t, i) => tn(1100 + i * 220, { type: 'square', t, d: 0.05, v: 0.04, filt: 3000 })));
    S.ajouteSon('m3Vol', () => [880, 660, 440].forEach((f, i) => tn(f, { type: 'square', t: i * 0.08, d: 0.1, v: 0.05, filt: 2500 })));
    S.ajouteSon('m3Rendu', () => [440, 660, 880].forEach((f, i) => tn(f, { type: 'triangle', t: i * 0.07, d: 0.2, v: 0.08 })));
    S.ajouteSon('m3Cable', () => { nz({ d: 0.12, v: 0.3, type: 'highpass', f: 3000 }); tn(1800, { type: 'sawtooth', d: 0.2, v: 0.04, glide: 0.3, filt: 4000 }); });
    S.ajouteSon('m3Clic', () => tn(900, { type: 'square', d: 0.03, v: 0.03, filt: 2000 }));
    S.ajouteSon('m3Treuil', () => [0, 0.1, 0.2, 0.3].forEach(t => tn(600, { type: 'square', t, d: 0.03, v: 0.025, filt: 1500 })));
    S.ajouteSon('m3Impact', () => { nz({ d: 0.7, v: 0.7, f: 420, f2: 60 }); tn(48, { d: 0.6, v: 0.45, glide: 0.5 }); });
    S.ajouteSon('m3Grince', () => tn(180, { type: 'sawtooth', a: 0.05, d: 0.5, v: 0.03, glide: 1.4, filt: 700 }));
    S.ajouteSon('m3Ecroule', () => { nz({ d: 0.9, v: 0.5, f: 900, f2: 80 }); [0, 0.15, 0.3].forEach(t => tn(90 - t * 60, { t, d: 0.3, v: 0.25, glide: 0.6 })); });
    S.ajouteSon('m3Ver', () => { nz({ a: 0.3, d: 1.5, v: 0.6, f: 250, f2: 1000 }); tn(42, { type: 'sawtooth', a: 0.2, d: 1.5, v: 0.25, glide: 1.5, filt: 320 }); tn(63, { type: 'sawtooth', a: 0.3, d: 1.3, v: 0.12, glide: 1.4, filt: 300 }); });
    S.ajouteSon('m3VerTouche', () => { nz({ d: 0.8, v: 0.6, f: 1400, f2: 120 }); tn(70, { type: 'sawtooth', d: 0.8, v: 0.25, glide: 0.4, filt: 600 }); });
    S.ajouteSon('m3Enfonce', () => { nz({ a: 0.2, d: 2.2, v: 0.5, f: 600, f2: 50 }); tn(55, { a: 0.2, d: 2, v: 0.3, glide: 0.4 }); });
    /* Musique de la poursuite : course rapide en accélération, de 140 à 160 bpm (phrygien de la, comme Ocre).
       Le moteur des thèmes (sound.js) ne joue que ses propres modes : celle-ci est jouée mesure par mesure ici,
       tant que la poursuite dure (W.m3.musVer) et que le jeu n'est pas en pause. */
    let mesure = 0;
    const BASSE = [0, 0, 12, 0, 1, 0, 12, 7], ACC = [[0, 7], [1, 8], [0, 7], [-2, 5]], MEL = [12, 13, 16, 15, 13, 12, 10, 12];
    S.ajouteSon('m3VerMesure', () => {
      const bpm = Math.min(160, 140 + mesure * 1.5), c = 60 / bpm / 2, ch = ACC[Math.floor(mesure / 2) % 4], hz = st => 110 * Math.pow(2, st / 12);
      for (let i = 0; i < 8; i++) {
        const t = i * c;
        if (i === 0 || i === 3 || i === 4 || i === 6) tn(52, { t, d: 0.16, v: 0.35, glide: 0.45 });
        if (i === 2 || i === 6) nz({ t, d: 0.1, v: 0.16, type: 'bandpass', f: 1800, q: 0.8 });
        nz({ t, d: 0.025, v: 0.04, type: 'highpass', f: 7000 });
        tn(hz(ch[0] + BASSE[i] - 12), { type: 'sawtooth', t, d: c * 0.8, v: 0.06, filt: 520 });
        if (mesure % 2 === 1 && i % 2 === 0) tn(hz(MEL[(i + mesure) % 8]), { type: 'triangle', t, d: c * 1.6, v: 0.045 });
      }
      if (mesure % 4 === 0) tn(hz(ch[1]), { type: 'sawtooth', d: 8 * c, v: 0.025, filt: 900 });
    });
    // « m3dunes » : la musique du niveau, une marche à 100 bpm, percussions sèches et cordes pincées en phrygien
    S.ajouteTheme('m3dunes', { root: 110, beat: 60 / 100 / 2, ch: [[0, 7, 12, 15], [-2, 5, 10, 14], [0, 7, 12, 15], [1, 8, 13, 17]], mel: [0, 1, 3, 5, 7, 8, 10, 12] });
    if (S.themeJeu) S.themeJeu('m3dunes', m => {
      const MARCHE = [0, 2, 3, 2, 5, 3, 2, 1];
      if (m.b % 8 === 0) m.kick(m.t, m.out);                                  // le pas lourd
      if (m.b % 4 === 2) m.tick(m.t, 0.06, 3500, m.out);                       // la caisse sèche
      if (m.b % 2 === 1) m.tick(m.t, 0.018, 7000, m.out);                      // le sable
      if (m.b % 4 === 0) m.pluck(m.h(m.ch[0] - 12), m.t, 0.08, m.out);         // la basse pincée
      if ([0, 3, 6, 10, 12].includes(m.b) && Math.floor(m.s / 32) % 4 !== 3) m.pluck(m.h(m.mel[MARCHE[(m.s >> 1) % 8]] + 12), m.t, 0.05, m.out); // la mélodie de marche (la 4e phrase se tait)
      if (m.s % 64 === 0) m.wind(m.t, 32 * m.beat, m.out);
    });
    S.ajouteTheme('m3poursuite', { root: 110, beat: 60 / 160 / 2, ch: [[0, 7, 12, 15], [1, 8, 13, 17]], mel: MEL }); // déclarée pour la liste des thèmes ; jouée par musiqueVer()
    var musiqueVer = () => {
      if (musiqueVer.on) return; musiqueVer.on = true; mesure = 0;
      const pas = () => {
        const st = PF._etat && PF._etat(), W = st && st.W;
        if (!PF.on || !W || !W.m3 || !W.m3.musVer) { musiqueVer.on = false; return; }
        if (st.mode === 'jeu') { S.play('m3VerMesure'); mesure++; }
        setTimeout(pas, 8 * 60 / Math.min(160, 140 + mesure * 1.5) / 2 * 1000);
      };
      pas();
    };
  } else var musiqueVer = () => { };

  /* ================= LE FOND D'OCRE ================= */
  const coquesLoin = [[260, 0.35, 0.8], [900, -0.5, 1], [1500, 0.2, 0.7], [2050, -0.25, 1.1]];
  function fond(ctx, o) {
    const { w, h, cy, s, t, mix, tp } = o, cx = o.cx;
    if (F.beau && F.B.fondConfins('M3', ctx, o)) return;
    // soleil pâle, voilé de poussière, et Phobe, la petite lune
    const sx = w * 0.7 - o.ox * 2, sy2 = h * 0.2 - o.oy, r = Math.min(w, h) * 0.04;
    D.halo(ctx, sx, sy2, r * 7, '#ffd9a8', 0.35); ctx.fillStyle = '#fff0d6'; ctx.beginPath(); ctx.arc(sx, sy2, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c9a98a'; ctx.beginPath(); ctx.arc(w * 0.22 - o.ox * 3, h * 0.13 - o.oy, r * 0.45, 0, TAU); ctx.fill();
    // dunes lointaines en vagues, coques bleues sur les crêtes
    const couche = (par, baseY, A, f1, f2, col, coques) => {
      const l = cx * par * s;
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, h);
      for (let X = 0; X <= w + 8; X += 8) { const u = (X + l) / s; ctx.lineTo(X, baseY - (Math.sin(u * f1) * A + Math.sin(u * f2 + 1.3) * A * 0.45) * s); }
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      if (coques) for (let rep = -1; rep < 3; rep++) for (const [x, a, k] of coquesLoin) {
        const per = 2400, X = ((x + rep * per) * s * par * 1.6 - l % (per * s * par * 1.6)); if (X < -80 || X > w + 80) continue;
        const u = (X + l) / s, y = baseY - (Math.sin(u * f1) * A + Math.sin(u * f2 + 1.3) * A * 0.45) * s;
        ctx.save(); ctx.translate(X, y + 6 * s); ctx.rotate(a); ctx.scale(k * s * 0.32, k * s * 0.32); ctx.fillStyle = mix('#2b4a7a', '#a5562a', 0.45 + tp * 0.4);
        D.rr(ctx, -30, -60, 22, 70, 9); ctx.fill(); ctx.fillStyle = mix('#4f8dff', '#a5562a', 0.5 + tp * 0.4); ctx.fillRect(-27, -55, 4, 50); ctx.restore();
      }
    };
    couche(0.12, h * 0.5 - cy * 0.05 * s, 40, 0.004, 0.011, mix('#a5562a', '#3a2418', tp), false);
    couche(0.3, h * 0.6 - cy * 0.1 * s, 30, 0.006, 0.017, mix('#7a3b1c', '#2a140c', tp), false);
    ctx.globalAlpha = 1;
  }

  /* ================= LE NIVEAU ================= */
  /* Les grilles sont tracées par rectangles (plus simple à régler) : plan(largeur, dessin) rend les lignes de caractères
     du format habituel (légende dans niveaux/faille.js, plus les lettres de M3 ci-dessus). 22 lignes par section. */
  const H = 22;
  function plan(w, f) {
    const g = [...Array(H)].map(() => Array(w).fill('.'));
    const rect = (c, x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && x < w && y >= 0 && y < H) g[y][x] = c; };
    f({ rect, sol: (x0, x1, haut) => rect('#', x0, haut, x1, H - 1), met: (x, y, c) => { g[y][x] = c; } });
    return g.map(r => r.join(''));
  }
  const LARG = [72, 96, 90, 80, 200], X0 = LARG.map((_, i) => LARG.slice(0, i).reduce((a, b) => a + b, 0)); // colonnes de départ des sections
  const G = (sec, x, y, n) => Object.assign({ x: X0[sec] + x, y }, n ? { n } : {}); // point de passage du robot (colonne de la section, ligne où l'on se tient)
  const station = (lettre, xe, coups) => [ // une station de la poursuite : épave pendue, caisse à pédale, amas de coques
    { type: 'm3epave', x: xe, y: 4, l: 4, corde: 5, lien: lettre, boss: true },
    { type: 'm3levier', x: xe + 7, y: 14, lien: lettre },
    { type: 'm3barriere', x: xe + 8, y: 4, h: 12, coups }
  ];

  PF.niveau({
    id: 'dunes',
    renfort: { type: 'm3crabe', n: 2 }, // test Confins 1 : plus d'ennemis (monde.js, renfort)
    nom: 'Les Dunes d’épaves',
    resume: 'Un désert rouillé où le vent tourne sans prévenir… ou presque. Sous le sable, des coques bleues de l’Aube, et quelque chose de très long.',
    monde: 'M3',
    test: {
      boss: { x: X0[4] + 2, y: 15, pouvoir: 'voile' }, // ?scenario=confins-m3-boss : juste avant la borne de la poursuite
      route: [ // robot (outils/bot-plateforme.js) : FuskiBotPF.run({ niveau: 'dunes' })
        G(0, 20, 15), G(0, 25, 13), G(0, 31, 11), G(0, 37, 13), G(0, 47, 14), G(0, 61, 12), G(0, 68, 14, 'borne 1'),
        G(1, 4, 15, 'voile'), G(1, 29, 15), G(1, 40, 8, 'mur de coques'), G(1, 44, 15), G(1, 48, 12), G(1, 59, 10), G(1, 71, 12), G(1, 90, 15, 'borne 2'),
        G(2, 10, 15), G(2, 22, 15), G(2, 35, 12, 'bascule'), G(2, 48, 15), G(2, 57, 15), G(2, 86, 15, 'borne 3'),
        G(3, 4, 15), G(3, 20, 12), G(3, 37, 14), G(3, 45, 14), G(3, 49, 9, 'rocher'), G(3, 62, 14), G(3, 76, 14, 'borne 4'),
        G(4, 3, 15, 'borne 5'), G(4, 14, 15, 'le Ver'), G(4, 43, 15, 'station 1'), G(4, 64, 15), G(4, 91, 15, 'station 2'), G(4, 98, 13), G(4, 118, 15), G(4, 143, 15, 'station 3'), G(4, 180, 15, 'balise')
      ]
    },
    tempsObjectif: 95,     // ★ sous ce temps. — test V1 : 1:35 demandé
                            // Repère : le robot (outils/bot-plateforme.js, route test.route) finit sans dégât en 71,63 s avec la seule voile,
                            // poursuite du Ver comprise ; × 1,5 = 107 → arrondi à 105 s.
    musique: 'm3dunes',     // marche, percussions sèches, cordes pincées, 100 bpm (thème propre au niveau) ; la poursuite a la sienne (140 → 160 bpm)
    physique: { gravite: 0.6, reglages: { saut: 660, voileChute: 105 } }, // 3,7 m/s² adoucie : saut ≈ 6 tuiles de haut, ≈ 8 de long
    palette: {
      ciel: ['#2a140c', '#7a3b1c', '#d9823b'], lointain: '#a5562a', moyen: '#7a3b1c', brume: 'rgba(217,130,59,.22)',
      roche: ['#a85a2a', '#9e5428'], rocheBord: ['#f2c27a', '#d9a05a'], herbe: '#e6b26c', cristal: ['#4f8dff', '#bcd4ff'],
      metal: ['#2b4a7a', '#1a2d4f', '#4f8dff']
    },
    blindage: { plaque: '#4f8dff', ombre: '#2b4a7a', reflet: 'rgba(220,235,255,.45)', rivet: '#14233d' }, // tôle de coque bleue de l'Aube
    fond,
    replique: 'J’ai du sable dans des endroits que je n’ai pas.',
    couleurDepart: 0,
    m3vent: [ // régime du vent, section par section
      { regime: 'tourne', force: 160 },
      { regime: 'tourne', force: 190 },
      { regime: 'tourne', force: 170 },
      { regime: 'tourne', force: 240, poussiere: 1 },
      { regime: 'droite', force: 190 }
    ],
    sections: [
      { // 1 · les dunes : marcher dans le vent, sable qui glisse, un crabe-épave. Le vent tourne, les manches à air préviennent.
        nom: 'Les Dunes', decalage: 0, largeur: LARG[0],
        lignes: plan(LARG[0], ({ rect, sol, met }) => {
          rect('#', 0, 0, 1, H - 1);
          sol(0, 20, 16); sol(21, 27, 14); sol(28, 33, 12); sol(34, 39, 14); sol(45, 58, 15); sol(59, 63, 13); sol(64, 71, 15);
          met(4, 15, '@'); met(9, 15, 'F'); met(36, 13, 'F'); met(61, 12, 'F'); met(52, 14, 'm'); met(68, 14, 'P');
        }),
        objets: [
          { type: 'm3ciel', x: 2, y: 2 },
          { type: 'm3glisse', x: 28, y: 11, l: 6, dir: -1 },
          { type: 'panneau', icone: 'marcher', x: 6, y: 15 },
          { type: 'm3panneau', icone: 'vent', x: 12, y: 15 },
          { type: 'panneau', icone: 'sauter', x: 19, y: 15 },
          { type: 'decor', quoi: 'm3coque', x: 16, y: 15, angle: 0.25 },
          { type: 'decor', quoi: 'm3coque', x: 54, y: 14, angle: -0.35, taille: 0.8, nom: 'AUBE·31' },
          { type: 'panneau', icone: 'ecraser', x: 48, y: 14 }
        ]
      },
      { // 2 · le cimetière de coques : la voile. Grand vide, tourbillon pour monter sur le mur de coques, plateformes de coques.
        // Éclat 1 : sur la corniche au-dessus du tourbillon (voile seule).
        nom: 'Le Cimetière de coques', decalage: 0, largeur: LARG[1],
        lignes: plan(LARG[1], ({ rect, sol, met }) => {
          sol(0, 12, 16); sol(27, 38, 16); rect('=', 39, 9, 41, 15); sol(39, 41, 16); sol(42, 46, 16);
          rect('=', 47, 13, 50, 13); rect('=', 58, 11, 60, 11); rect('=', 70, 13, 73, 13); sol(74, 95, 16);
          rect('=', 29, 4, 33, 4); met(31, 3, '1');
          met(4, 15, 'H'); met(33, 15, 'n'); met(35, 15, 'q'); met(80, 15, 'm'); met(90, 15, 'P'); met(44, 15, 'F'); met(77, 15, 'F');
        }),
        objets: [
          { type: 'm3panneau', icone: 'voile', x: 8, y: 15 },
          { type: 'decor', quoi: 'm3coque', x: 22, y: 21, angle: 0.5, taille: 1.4, nom: 'AUBE·40' },
          { type: 'decor', quoi: 'm3coque', x: 64, y: 21, angle: -0.4, taille: 1.3 },
          { type: 'decor', quoi: 'm3coque', x: 86, y: 15, angle: 0.2, taille: 0.9, nom: 'AUBE·44' }
        ]
      },
      { // 3 · les sables mouvants et l'épave basculante ; l'arc à souder pour l'épave à cargaison (éclat 2)
        nom: 'Les Sables mouvants', decalage: 0, largeur: LARG[2],
        lignes: plan(LARG[2], ({ rect, sol, met }) => {
          sol(0, 10, 16); sol(11, 18, 19); sol(19, 26, 16); sol(45, 56, 16); sol(57, 89, 16); // test Confins 2 : un trou sous la bascule (27 à 44) au lieu du sable mouvant
          rect('=', 21, 12, 23, 12); met(22, 11, 'A'); met(81, 15, 'H'); // l'arc sur une corniche (détour), la voile à reprendre avant la tempête
          met(3, 15, 'H'); met(52, 15, 'n'); met(86, 15, 'P'); met(8, 15, 'F'); met(48, 15, 'F'); met(78, 15, 'F');
        }),
        objets: [
          { type: 'm3mouvant', x: 11, y: 16, l: 8, h: 3 },
          { type: 'm3bascule', x: 35, y: 13, L: 3, l: 3 }, // test Confins 2 : 2 cases plus haut, au-dessus du trou
          { type: 'm3epave', x: 64, y: 5, l: 4, corde: 7, cargaison: 2 },
          { type: 'panneau', icone: 'danger', x: 9, y: 15 },
          { type: 'panneau', icone: 'tirer', x: 24, y: 15 },
          { type: 'decor', quoi: 'm3coque', x: 74, y: 15, angle: -0.2, taille: 0.8, nom: 'AUBE·52' }
        ]
      },
      { // 4 · la tempête de poussière : la vue se referme, le vent souffle fort ; un tourbillon sous des pics.
        // Éclat 3 : dans le rocher, derrière de la fausse roche.
        nom: 'La Tempête de poussière', decalage: 0, largeur: LARG[3],
        lignes: plan(LARG[3], ({ rect, sol, met }) => {
          sol(0, 8, 16); sol(9, 14, 19); rect('^', 9, 18, 14, 18); sol(15, 24, 13); sol(34, 45, 15); rect('#', 36, 9, 44, 10);
          sol(46, 49, 10); rect('.', 47, 13, 48, 14); met(46, 13, 'x'); met(46, 14, 'x'); met(48, 14, '3');
          sol(50, 58, 16); rect('^', 50, 15, 58, 15); sol(59, 79, 15); rect('#', 61, 4, 68, 5); rect('v', 61, 6, 68, 6);
          met(20, 12, 'm'); met(64, 14, 'q'); met(72, 14, 'm'); met(76, 14, 'P'); met(5, 15, 'F'); met(40, 14, 'F'); met(71, 14, 'F');
        }),
        objets: [
          { type: 'decor', quoi: 'm3coque', x: 29, y: 21, angle: 0.6, taille: 1.2 },
          { type: 'panneau', icone: 'danger', x: 60, y: 14 }
        ]
      },
      { // 5 · la poursuite du Ver des dunes (vent dans le dos), puis la balise
        nom: 'La Poursuite', decalage: 0, largeur: LARG[4],
        lignes: plan(LARG[4], ({ rect, sol, met }) => {
          sol(0, 49, 16); sol(62, 95, 16); sol(96, 101, 14); sol(114, 199, 16);
          for (const xe of [34, 82, 134]) rect('=', xe + 7, 15, xe + 7, 15); // caisses à pédale
          met(3, 15, 'P'); met(68, 15, 'm'); met(107, 15, 'q'); met(180, 15, 'G'); met(12, 15, 'F'); met(92, 15, 'F'); met(160, 15, 'F');
        }),
        objets: [
          { type: 'm3ver', x: 8, y: 16 },
          ...station('a', 34, 1), ...station('b', 82, 2), ...station('c', 134, 3),
          { type: 'm3panneau', icone: 'levier', x: 6, y: 15 },
          { type: 'decor', quoi: 'm3coque', x: 56, y: 21, angle: 0.4, taille: 1.3 },
          { type: 'decor', quoi: 'm3coque', x: 165, y: 15, angle: -0.3, nom: 'AUBE·60' },
          { type: 'decor', quoi: 'pylone', x: 186, y: 15 }
        ]
      }
    ]
  });
})(window.F);
