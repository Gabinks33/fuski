/* Fuski · Les Confins · rendu sur canvas.
   Caméra (suit le joueur avec une avance dans le sens de la course, verrouillée sur l'arène du Gardien),
   parallaxe sur trois plans, tuiles, Muski, particules, tempête (pluie, éclairs, obscurité), HUD,
   et les habillages de cinématique (bandes noires, sous-titres, titre, fondu).
   Les sons et les effets naissent ici, en lisant la file d'événements du monde (W.ev). */
(function (F) {
  const PF = F.PF, T = PF.T, C = PF.COUL, D = PF.D, TAU = Math.PI * 2;
  const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
  const hash = (x, y) => { let h = x * 374761393 + y * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const MONO = '"JetBrains Mono", monospace', TITRE = '"Chakra Petch", sans-serif';

  /* Palette d'un monde. Un niveau la change par son champ « palette » (seules les clés données remplacent
     celles-ci) et l'habillage du blindage par « blindage » ; l'ancien champ « ciel » reste accepté.
     Valeurs par défaut = Garock (M1). Les palettes prévues pour M2 à M7 sont dans le dossier de conception. */
  PF.PALETTE = {
    ciel: ['#0b1020', '#2a1a2e', '#6a3428'],    // haut, milieu, horizon
    lointain: '#22182a', moyen: '#2e1f1d',        // les deux plans de relief en parallaxe
    brume: 'rgba(90,40,50,.22)',                  // voile bas de l'écran
    roche: ['#3b2a20', '#37281f'], rocheBord: ['#7a5a3a', '#5a4030'],
    herbe: '#2f6b5e', cristal: ['#8f7dff', '#d9d2ff'],
    metal: ['#25302c', '#1b2421', '#3d554c']      // fond, ombre, bord haut
  };
  PF.BLINDAGE = { plaque: '#b8743e', ombre: '#7a4a2a', reflet: 'rgba(255,220,170,.35)', rivet: '#3a2418' }; // tôle de Garock
  PF.palette = def => {
    def = def || {};
    const P = Object.assign({}, PF.PALETTE, def.ciel ? { ciel: def.ciel } : {}, def.palette || {});
    P.blindage = Object.assign({}, PF.BLINDAGE, def.blindage || {});
    return P;
  };

  PF.creerRendu = function (cv) {
    const ctx = F.beau ? F.B.ctx(cv.getContext('2d')) : cv.getContext('2d'), B = F.B;
    if (F.beau) F.chargeArt2();
    const beau = W => F.beau && W.s.def.monde !== 'M7'; // le Brouillon reste au crayon
    const R = {
      cv, ctx, t: 0, W: null, son: true,
      cam: { x: 0, y: 0, z: 1 }, camScript: null, look: 0, shake: 0, flash: 0, flashC: '255,93,93',
      parts: [], bandeaux: [], trace: [], eclair: 0, eclairProchain: 4, cine: { bandes: 0, sous: null, titre: null, fondu: 0, passer: 0, aidePasser: 0 },
      vw: 960, vh: 540, k: 1, dpr: 1, hud: true
    };
    /* ---------- taille ---------- */
    R.resize = () => {
      const dpr = F.Qualite.dpr(), w = innerWidth, h = innerHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
      R.dpr = dpr; R.sw = w; R.sh = h;
    };
    R.resize();
    const echelle = () => Math.max(R.sh / 560, R.sw / 1380) * R.cam.z;

    /* ---------- décor lointain (généré une fois) ---------- */
    const r1 = rng(77), mesas = [], tours = [], roches = [], etoiles = [];
    for (let x = 0; x < 2400; x += 60 + r1() * 90) mesas.push([x, 90 + r1() * 150, 40 + r1() * 120]);
    for (let i = 0; i < 7; i++) tours.push([r1() * 2400, 120 + r1() * 140, r1()]);
    for (let x = 0; x < 1800; x += 40 + r1() * 70) roches.push([x, 60 + r1() * 120, r1()]);
    for (let i = 0; i < 140; i++) etoiles.push([r1(), r1() * 0.6, r1() * 1.3 + 0.3, r1()]);
    R.reset = W => { R.W = W; R.pal = PF.palette(W.s.def); R.parts = []; R.bandeaux = []; R.trace = []; R.flash = 0; R.shake = 0; const p = W.p; R.cam.x = p.x + p.w / 2; R.cam.y = p.y; R.look = 0; R.eclairProchain = 4; };

    /* ---------- mise à jour (temps réel, dt variable) ---------- */
    const AMBIANCE = { M1: ['ambVent', 'ambCaillou'], M2: ['ambVerre', 'ambVerre2'], M3: ['ambSable', 'ambVent'], M4: ['ambLave', 'ambLave2'], M5: ['ambGlace', 'ambGlace2'], M6: ['ambMachine', 'ambVapeur'], M7: ['ambCrayon', 'ambCouin'] };
    R.maj = (dt, W) => {
      R.t += dt; R.W = W; if (R.palDe !== W.s.def) { R.pal = PF.palette(W.s.def); R.palDe = W.s.def; }
      lireEv(W);
      const p = W.p, s = echelle(), vw = R.sw / s, vh = R.sh / s;
      // test Confins 1 (« ça manque de son ») : les pas de Muski et une ambiance propre à chaque monde (petits bruits au hasard)
      // test Confins 2 : 5 s sans bouger dans un niveau → Muski fait l'animation de son monde (froid, chaud, vertige…)
      const bouge = !p.sol || Math.abs(p.vx) > 5 || p.mort > 0 || R.camScript || p.cache;
      R.immobile = bouge ? 0 : (R.immobile || 0) + dt;
      if (R.immobile > 5 && !R.reposJoue) { R.reposJoue = true; if (R.son && F.Sfx && F.Sfx.robot) F.Sfx.robot(2, 0.05); } else if (R.immobile < 5) R.reposJoue = false;
      if (R.son && !R.camScript && p.mort <= 0) {
        if (p.sol && Math.abs(p.vx) > 60) { R.pas = (R.pas || 0) + dt * Math.abs(p.vx) / 46; if (R.pas >= 1) { R.pas = 0; PF.son(R.pied = R.pied === 'pfPas' ? 'pfPas2' : 'pfPas'); } } else R.pas = 0.7;
        R.amb = (R.amb == null ? 2 : R.amb) - dt;
        if (R.amb <= 0) { R.amb = 3 + Math.random() * 4; const L = AMBIANCE[W.s.def.monde]; if (L) PF.son(L[Math.floor(Math.random() * L.length)]); }
      }
      R.vw = vw; R.vh = vh;
      // caméra
      let tx, ty;
      if (R.camScript) { tx = R.camScript.x; ty = R.camScript.y; R.cam.z += ((R.camScript.z || 1) - R.cam.z) * Math.min(1, dt * (R.camScript.vz || 3)); }
      else {
        const dir = Math.abs(p.vx) > 40 ? Math.sign(p.vx) : 0;
        R.look += ((dir * 110) - R.look) * Math.min(1, dt * 1.6);
        tx = p.x + p.w / 2 + R.look; ty = p.y + p.h / 2 - 30;
        if (W.rotVue) { const co = Math.cos(W.rotVue), si = Math.sin(W.rotVue); tx = p.x + p.w / 2 + R.look * co + 30 * si; ty = p.y + p.h / 2 + R.look * si - 30 * co; } // M6 : la vue tourne avec la gravité
        const dz = W.s.def || {}, zc = (W.arene && dz.zoomArene) || dz.zoom || 1; // zoom du niveau (M5 : 0,78, arène 0,72) : un seul endroit le règle (test Confins 1 : zoom qui oscillait)
        R.cam.z += (zc - R.cam.z) * Math.min(1, dt * 2);
      }
      const k = R.camScript ? (R.camScript.v || 2.2) : 6;
      R.cam.x += (tx - R.cam.x) * Math.min(1, dt * k);
      R.cam.y += (ty - R.cam.y) * Math.min(1, dt * (R.camScript ? k : 4));
      // bornes : le niveau, ou l'arène du Gardien
      let x0 = 0, x1 = W.s.W;
      if (W.arene) { x0 = W.arene.x0 - T; x1 = W.arene.x1 + T; }
      if (!R.camScript || !R.camScript.libre) {
        R.cam.x = x1 - x0 < vw ? (x0 + x1) / 2 : Math.max(x0 + vw / 2, Math.min(x1 - vw / 2, R.cam.x));
        R.cam.y = Math.max(vh / 2 - T * 2, Math.min(W.s.H - vh / 2, R.cam.y));
      }
      R.shake = Math.max(0, R.shake - dt * 30); R.flash = Math.max(0, R.flash - dt * 2.2);
      // particules
      for (const q of R.parts) { q.vie -= dt; q.vy += (q.g || 0) * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.fr) { q.vx *= 1 - q.fr * dt; q.vy *= 1 - q.fr * dt; } }
      R.parts = R.parts.filter(q => q.vie > 0);
      for (const b of R.bandeaux) b.t += dt;
      R.bandeaux = R.bandeaux.filter(b => b.t < b.d);
      // traînée (Turbo ou réacteur)
      if (p.pw.vitesse > 0 || p.dashT > 0) R.trace.push({ x: p.x + p.w / 2, y: p.y + p.h, f: p.face, t: R.t, c: p.dashT > 0 ? C.orange : C.ambre });
      R.trace = R.trace.filter(q => R.t - q.t < 0.22);
      if (p.pw.vitesse > 0 && p.sol && Math.abs(p.vx) > 300 && Math.random() < 0.5) poussiere(p.x + p.w / 2 - p.face * 8, p.y + p.h, 1, C.ambre);
      // tempête : éclairs
      if (W.amb.tempete > 0.6) {
        R.eclairProchain -= dt;
        if (R.eclairProchain <= 0) { R.eclair = 1; R.eclairProchain = 5 + Math.random() * 5; setTimeout(() => R.son && PF.son('pfTonnerre'), 250); }
      }
      R.eclair = Math.max(0, R.eclair - dt * 2.5);
      R.cine.aidePasser = Math.max(0, R.cine.aidePasser - dt);
    };

    /* ---------- événements du monde → sons, particules, secousses ---------- */
    const S = n => { if (R.son) PF.son(n); };
    function part(o) { if (R.parts.length < 700) R.parts.push(Object.assign({ vx: 0, vy: 0, vie: 0.5, max: 0.5, c: C.ink, taille: 3 }, o, { max: o.vie || 0.5 })); }
    function poussiere(x, y, n, c) { for (let i = 0; i < n; i++) part({ x: x + (Math.random() - 0.5) * 14, y: y - 2, vx: (Math.random() - 0.5) * 90, vy: -Math.random() * 60, g: 120, vie: 0.35 + Math.random() * 0.25, c: c || '#8c7a62', taille: 2 + Math.random() * 3, fr: 3 }); }
    function gerbe(x, y, n, c, v, g) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = (0.3 + Math.random() * 0.7) * (v || 220); part({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: g == null ? 400 : g, vie: 0.4 + Math.random() * 0.4, c, taille: 2 + Math.random() * 3, fr: 1.5 }); } }
    function anneau(x, y, c, r) { part({ x, y, type: 'anneau', vie: 0.45, c, r: r || 40 }); }
    R.bandeau = (texte, sous, o = {}) => { R.bandeaux = R.bandeaux.filter(b => b.place !== (o.place || 'haut')); R.bandeaux.push(Object.assign({ texte, sous, t: 0, d: o.d || 2.6, c: o.c || C.ink, place: o.place || 'haut' }, o)); };
    R.gerbe = gerbe; R.anneau = anneau; R.poussiere = poussiere; R.part = part;
    function lireEv(W) {
      const L = W.ev; if (!L.length) return; W.ev = [];
      for (const e of L) {
        switch (e.k) {
          case 'saut': S('pfSaut'); poussiere(e.x, e.y, 4); break;
          case 'atterrit': if (e.v > 380) S('pfAtterrit'); poussiere(e.x, e.y, e.v > 700 ? 8 : 4); break;
          case 'dash': S('pfDash'); for (let i = 0; i < 8; i++) part({ x: e.x - e.dir * 10, y: e.y + (Math.random() - 0.5) * 16, vx: -e.dir * (120 + Math.random() * 120), vy: (Math.random() - 0.5) * 30, vie: 0.3, c: C.orange, taille: 3 }); break;
          case 'tir': S('pfTir'); break;
          case 'eclat': S('pfEclat'); gerbe(e.x, e.y, 24, C.violet, 260, 0); anneau(e.x, e.y, C.violet, 70); R.bandeau(`Éclat du Signal · ${W.st.eclats.reduce((a, b) => a + b, 0)} / 3`, 'Un fragment qui bourdonne comme la radio du hangar.', { c: C.violet, place: 'bas' }); break;
          case 'bonus': { S('pfBonus'); const P = PF.POUV[e.quoi]; anneau(e.x, e.y, P.c, 60); gerbe(e.x, e.y, 14, P.c, 200, 0); R.bandeau(P.nom, P.aide, { c: P.c, place: 'bas' }); break; }
          case 'aie': S('pfAie'); R.shake = 7; R.flash = 0.45; R.flashC = '255,93,93'; gerbe(e.x, e.y, 10, C.rouge, 200); break;
          case 'bouclier': S('pfBouclier'); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * 0.9; part({ x: e.x, y: e.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 300, g: 1100, vie: 0.9, c: '#b8743e', taille: 9 }); } gerbe(e.x, e.y, 12, C.ambre, 240, 500); R.shake = 5; R.bandeau('Blindage arraché', 'Le prochain coup te renverra à la borne', { c: '#d98a4e', place: 'bas', d: 1.8 }); break;
          case 'mort': S('pfMort'); if (!e.vide) gerbe(e.x, e.y, 26, C.ink, 300); R.shake = 8; break;
          case 'reapparition': anneau(e.x, e.y - 14, C.cyan, 50); gerbe(e.x, e.y - 14, 12, C.cyan, 140, 0); break;
          case 'boum': S('pfEcrase'); gerbe(e.x, e.y, 14, e.type === 'guepe' ? C.ambre : C.rouille, 220); R.shake = Math.max(R.shake, 2.5); break;
          case 'borne': S('pfBorne'); anneau(e.x, e.y, C.vert, 60); R.bandeau('Borne', 'Si tu es touché, tu repars d’ici', { c: C.vert, place: 'bas', d: 2.2 }); break;
          case 'craque': S('pfCraque'); poussiere(e.x, e.y, 3, '#a07b55'); break;
          case 'croule': { S('pfChute'); const cx = (e.i % W.s.cols) * T, cy = Math.floor(e.i / W.s.cols) * T; for (let i = 0; i < 6; i++) part({ x: cx + Math.random() * T, y: cy + Math.random() * T, vx: (Math.random() - 0.5) * 40, vy: 40, g: 900, vie: 0.8, c: i % 2 ? '#6b4a32' : '#8a6444', taille: 4 + Math.random() * 5 }); break; }
          case 'interrupteur': S('pfInter'); anneau(e.x, e.y, W.couleur === 0 ? C.rouge : C.bleu, 45); break;
          case 'porte': S('pfPorte'); R.shake = 4; R.bandeau('Une porte s’est ouverte', null, { place: 'bas', d: 1.8, c: C.vert }); break;
          case 'laser': S('pfLaser'); break;
          case 'pew': S('pfPlasma'); break;
          case 'pschit': gerbe(e.x, e.y, 5, C.orange, 90, 200); break;
          case 'etincelle': gerbe(e.x, e.y, 6, C.cyan, 140, 300); break;
          case 'tempete': S('pfTonnerre'); R.eclair = 1; R.bandeau('Tempête de rouille', 'Les rafales poussent vers la gauche. Reste près de la lumière.', { c: C.ambre, place: 'bas', d: 3.4 }); break;
          case 'rafale': S('pfRafale'); break;
          case 'boss': S('pfBoss'); S('pfAlerte'); if (R.son && F.Sfx && F.Sfx.robot) setTimeout(() => F.Sfx.robot(6, 0.09), 650); PF.musique('gardien'); R.shake = 10; R.bandeau('« INTRUS DÉTECTÉ »', 'Le Gardien de la balise se réveille. Fais-le foncer dans un mur, puis saute sur sa trappe.', { c: C.rouge, place: 'haut', d: 3.6, grand: true }); break;
          case 'bossArmure': S('pfArmure'); anneau(e.x, e.y, '#9fd8ff', 30); break;
          case 'charge': R.shake = Math.max(R.shake, 2); break;
          case 'choc': S('pfSlam'); R.shake = 9; poussiere(e.x, e.y, 10, '#8c7a62'); break;
          case 'slam': S('pfSlam'); R.shake = 7; poussiere(e.x - 20, e.y, 8); poussiere(e.x + 20, e.y, 8); break;
          case 'tong': S('pfInter'); gerbe(e.x, e.y, 5, C.metalC, 120); break;
          case 'bossTouche': S('pfBossTouche'); R.shake = 6; gerbe(e.x, e.y, 18, C.ambre, 260); break;
          case 'eclatBoss': gerbe(e.x, e.y, 6, Math.random() < 0.5 ? C.orange : C.ambre, 180); if (Math.random() < 0.3) S('pfEcrase'); R.shake = Math.max(R.shake, 3); break;
          case 'bossVaincu': S('pfVictoire'); PF.musique('faille'); R.shake = 14; R.flash = 0.6; R.flashC = '255,207,154'; gerbe(e.x, e.y, 60, C.orange, 380); anneau(e.x, e.y, C.ambre, 140); R.bandeau('La voie est libre', 'La tempête se calme. La balise est juste là.', { c: C.vert, place: 'haut', d: 3 }); break;
          case 'fin': S('pfVictoire'); anneau(e.x, e.y, C.cyan, 120); break;
          case 'section': { const sec = W.s.sections[e.n]; if (sec && sec.nom && !W.pilote) R.bandeau(sec.nom, e.n === 0 ? W.s.def.nom : null, { c: C.ink, place: 'haut', d: 2.6, section: true }); break; }
        }
      }
    }

    /* ---------- dessin ---------- */
    R.dessiner = W => {
      const s = echelle(), dpr = R.dpr, vw = R.sw / s, vh = R.sh / s;
      const sx = R.shake ? (Math.random() - 0.5) * R.shake : 0, sy = R.shake ? (Math.random() - 0.5) * R.shake : 0;
      const cx = R.cam.x - vw / 2 + sx, cy = R.cam.y - vh / 2 + sy;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.plat = true; fond(W, cx, cy, vw, vh, s); ctx.plat = !beau(W);
      ctx.setTransform(dpr * s, 0, 0, dpr * s, -cx * s * dpr, -cy * s * dpr);
      const rv = W.rotVue || 0, dg = Math.hypot(vw, vh) / 2; // M6 : la vue tourne autour du centre de l'écran (champ rotVue du monde)
      if (rv) { ctx.translate(cx + vw / 2, cy + vh / 2); ctx.rotate(-rv); ctx.translate(-cx - vw / 2, -cy - vh / 2); }
      W.ents.forEach(e => { if (e.calque === -1) dessinObjet(e); });
      if (rv) tuiles(W, cx + vw / 2 - dg, cy + vh / 2 - dg, dg * 2, dg * 2); else tuiles(W, cx, cy, vw, vh);
      W.ents.forEach(e => { if (e.calque !== -1 && e.calque !== 1 && e.type !== 'tir' && e.type !== 'plasma') dessinObjet(e); });
      joueur(W);
      W.ents.forEach(e => { if (e.type === 'tir' || e.type === 'plasma' || e.calque === 1) dessinObjet(e); });
      for (const q of R.parts) {
        const a = Math.max(0, q.vie / q.max);
        if (q.type === 'anneau') { ctx.strokeStyle = q.c; ctx.globalAlpha = a; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * (1 - a) + 6, 0, TAU); ctx.stroke(); }
        else if (beau(W) && q.c[0] === '#' && q.taille < 8) { const z = q.taille * 1.5; ctx.globalAlpha = a; ctx.drawImage(B.lueur(q.c), q.x - z, q.y - z, z * 2, z * 2); }
        else { ctx.globalAlpha = a; ctx.fillStyle = q.c; ctx.fillRect(q.x - q.taille / 2, q.y - q.taille / 2, q.taille, q.taille); }
      }
      ctx.globalAlpha = 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.plat = true;
      meteo(W, cx, cy, s);
      if (R.flash > 0) { ctx.fillStyle = `rgba(${R.flashC},${R.flash * 0.45})`; ctx.fillRect(0, 0, R.sw, R.sh); }
      if (R.hud && !W.pilote) hud(W);
      bandeaux();
      habillageCine();
    };
    function dessinObjet(e) { const M = PF.MOD[e.type]; if (M && M.dessin && !e.mort) { const vis = e.x + (e.w || 0) > R.cam.x - R.vw && e.x < R.cam.x + R.vw && e.y < R.cam.y + R.vh && e.y + (e.h || 0) > R.cam.y - R.vh; if (vis || e.type === 'decor' || e.type === 'balise') M.dessin(ctx, e, R); } }

    /* Ciel, astres, deux plans de relief en parallaxe ; la tempête assombrit et verdit le ciel. */
    function fond(W, cx, cy, vw, vh, s) {
      const w = R.sw, h = R.sh, tp = W.amb.tempete, P = R.pal, A = P.ciel;
      const mix = (a, b, k) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const c = i => Math.round(((pa >> i) & 255) * (1 - k) + ((pb >> i) & 255) * k); return `rgb(${c(16)},${c(8)},${c(0)})`; };
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, mix(A[0], '#06090c', tp)); g.addColorStop(0.6, mix(A[1], '#141c1c', tp)); g.addColorStop(1, mix(A[2], '#2a3029', tp));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // étoiles et astres (très lointains)
      const ox = cx * 0.02 * s, oy = cy * 0.02 * s;
      ctx.fillStyle = '#fff';
      for (const [ex, ey, r, ph] of etoiles) { ctx.globalAlpha = (0.25 + 0.35 * Math.sin(R.t * (1 + ph) + ph * 9)) * (1 - tp); ctx.fillRect(((ex * w * 1.3 - ox) % w + w) % w, ey * h - oy * 0.3, r, r); }
      ctx.globalAlpha = 1 - tp * 0.85;
      /* Fond propre au monde : un niveau peut donner fond(ctx, o) pour dessiner ses astres et ses plans de relief
         à la place de ceux de Garock (o = { W, R, w, h, cx, cy, s, tp, P, mix, ox, oy, t }). Le ciel, les étoiles
         et la brume restent communs. Voir le champ « fond » dans le guide de niveaux/faille.js. */
      if (W.s.def.fond) W.s.def.fond(ctx, { W, R, w, h, cx, cy, s, tp, P, mix, ox, oy, t: R.t });
      else if (F.beau && B.fondConfins('M1', ctx, { w, h, cx, cy, s, tp, P, ox, oy, t: R.t })) {
        ctx.globalAlpha = 1; if (W.amb.signal) { const k = (R.t * 0.8) % 1; ctx.strokeStyle = `rgba(92,200,240,${(1 - k) * 0.5 * W.amb.signal})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse((W.amb.signalX - cx) * s, h * 0.62, 30 + k * 260, 8 + k * 60, 0, 0, TAU); ctx.stroke(); }
      }
      else {
      // Colosse et ses anneaux, Opaline
      const px = w * 0.78 - ox * 2, py = h * 0.2 - oy, pr = Math.min(w, h) * 0.13;
      ctx.fillStyle = '#d8b98a'; ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.clip();
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? 'rgba(160,110,70,.35)' : 'rgba(255,230,190,.25)'; ctx.fillRect(px - pr, py - pr + i * pr / 3 + pr * 0.1, pr * 2, pr * 0.16); }
      ctx.fillStyle = 'rgba(10,8,20,.45)'; ctx.beginPath(); ctx.arc(px + pr * 0.35, py + pr * 0.2, pr, 0, TAU); ctx.fill(); ctx.restore();
      ctx.strokeStyle = 'rgba(240,220,190,.55)'; ctx.lineWidth = Math.max(1.5, pr * 0.05); ctx.beginPath(); ctx.ellipse(px, py, pr * 1.9, pr * 0.42, -0.25, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#c3b8ff'; ctx.beginPath(); ctx.arc(w * 0.3 - ox * 3, h * 0.12 - oy, pr * 0.18, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      // signal (cinématique) : pulsation sur l'horizon
      if (W.amb.signal) { const k = (R.t * 0.8) % 1; ctx.strokeStyle = `rgba(92,200,240,${(1 - k) * 0.5 * W.amb.signal})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse((W.amb.signalX - cx) * s, h * 0.62, 30 + k * 260, 8 + k * 60, 0, 0, TAU); ctx.stroke(); }
      // plan lointain : mesas et tours de l'Aube
      const bandeY = h * 0.62 - (cy * 0.1) * s * 0.5;
      const l1 = (cx * 0.12) * s, m1 = mix(P.lointain, '#111614', tp);
      ctx.fillStyle = m1; ctx.beginPath(); ctx.moveTo(0, h);
      for (let rep = Math.floor(l1 / (2400 * s * 0.5)) - 1; rep < Math.floor(l1 / (2400 * s * 0.5)) + 3; rep++) {
        for (const [x, hh, ww] of mesas) { const X = (x + rep * 2400) * s * 0.5 - l1; if (X < -400 || X > w + 400) continue; ctx.lineTo(X, bandeY - hh * s * 0.5); ctx.lineTo(X + ww * s * 0.5, bandeY - hh * s * 0.5); ctx.lineTo(X + ww * s * 0.5 + 20 * s, bandeY - hh * s * 0.25); }
      }
      ctx.lineTo(w, bandeY); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      for (let rep = -1; rep < 3; rep++) for (const [x, hh, ph] of tours) {
        const X = (x + rep * 2400 + Math.floor(l1 / (2400 * s * 0.5)) * 2400) * s * 0.5 - l1; if (X < -60 || X > w + 60) continue;
        ctx.fillStyle = m1; ctx.fillRect(X, bandeY - (hh + 60) * s * 0.5, 10 * s, (hh + 60) * s * 0.5);
        ctx.fillRect(X - 6 * s, bandeY - (hh + 60) * s * 0.5, 22 * s, 6 * s);
        if (Math.sin(R.t * 2 + ph * 20) > 0.4) { ctx.fillStyle = C.rouge; ctx.fillRect(X + 3 * s, bandeY - (hh + 66) * s * 0.5, 3 * s, 3 * s); }
      }
      ctx.fillStyle = m1; ctx.fillRect(0, bandeY - 1, w, h);
      // plan moyen : parois du canyon et éclats de cristaux
      const l2 = (cx * 0.35) * s, m2 = mix(P.moyen, '#181d1a', tp), baseY = h * 0.78 - (cy * 0.25) * s * 0.4;
      ctx.fillStyle = m2; ctx.beginPath(); ctx.moveTo(0, h);
      const per = 1800 * s * 0.7, r0 = Math.floor(l2 / per) - 1;
      for (let rep = r0; rep < r0 + 4; rep++) for (const [x, hh] of roches) { const X = x * s * 0.7 + rep * per - l2; if (X < -300 || X > w + 300) continue; ctx.lineTo(X, baseY - hh * s * 0.7); ctx.lineTo(X + 24 * s, baseY - hh * s * 0.6); }
      ctx.lineTo(w, baseY); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      ctx.fillRect(0, baseY - 1, w, h);
      for (let rep = r0; rep < r0 + 4; rep++) for (const [x, hh, ph] of roches) { if (ph < 0.7) continue; const X = x * s * 0.7 + rep * per - l2; if (X < -30 || X > w + 30) continue; ctx.globalAlpha = 0.35 + 0.35 * Math.sin(R.t * 1.5 + ph * 30); ctx.fillStyle = C.violet; ctx.fillRect(X + 10 * s, baseY - hh * s * 0.5, 3 * s, 6 * s); }
      ctx.globalAlpha = 1;
      } // fin du fond de Garock
      ctx.globalAlpha = 1;
      // brume
      const gb = ctx.createLinearGradient(0, h * 0.55, 0, h); gb.addColorStop(0, 'rgba(0,0,0,0)'); gb.addColorStop(1, tp > 0.3 ? 'rgba(30,40,36,.35)' : P.brume);
      ctx.fillStyle = gb; ctx.fillRect(0, h * 0.55, w, h * 0.45);
      if (W.amb.mystere) { ctx.fillStyle = `rgba(80,60,160,${0.18 * W.amb.mystere})`; ctx.fillRect(0, 0, w, h); }
    }

    /* Tuiles visibles. */
    function tuiles(W, cx, cy, vw, vh) {
      const st = W.s, c0 = Math.max(0, Math.floor(cx / T)), c1 = Math.min(st.cols - 1, Math.floor((cx + vw) / T)), r0 = Math.max(0, Math.floor(cy / T)), r1 = Math.min(st.rows - 1, Math.floor((cy + vh) / T));
      const p = W.p, pcx = p.x + p.w / 2, pcy = p.y + p.h / 2, P = R.pal;
      const plein = (x, y) => { if (x < 0 || x >= st.cols || y < 0 || y >= st.rows) return x < 0 || x >= st.cols; const c = PF.tuile(W, x, y); return c === 1 || c === 2 || c === 9 || c === 11 || c === 8; };
      // fausse paroi assez près de Muski pour se voir (même distance qu'en 2D) : dessinée à part, comme avant
      const touche = i => { const c = st.tiles[i]; return (c === 9 || c === 11) && Math.hypot(pcx - (i % st.cols) * T - 16, pcy - Math.floor(i / st.cols) * T - 16) < T * 2.2; };
      const peint = beau(W) && B.roches(ctx, R, W, st, P, c0, c1, r0, r1, plein, hash, touche);
      for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1; x++) {
        const i = y * st.cols + x; if (W.mod[i] !== undefined) continue;
        const c = st.tiles[i]; if (!c) continue;
        const X = x * T, Y = y * T, hh = hash(x, y);
        if (peint) {
          if (c === 1 || c === 2 || ((c === 9 || c === 11) && !touche(i))) continue;
          if (c === 3) { ctx.drawImage(B.tuilePont(), X, Y, T, T); continue; }
          if (c === 4 || c === 10) { ctx.drawImage(B.tuilePique(c === 4 ? 1 : 0), X, Y, T, T); continue; }
          if (c === 5) { const k = W.croule[i]; if (!(k && k.e === 'tombe')) { ctx.drawImage(B.tuileFriable(), X + (k ? (Math.random() - 0.5) * 3 : 0), Y, T, T); continue; } }
          if ((c === 6 || c === 7) && PF.solide(W, x, y)) { ctx.drawImage(B.tuileBloc(c, c === 6 ? C.rouge : C.bleu), X, Y, T, T); continue; }
        }
        if (c === 1 || c === 9) {
          let a = 1;
          if (c === 9) { const d = Math.hypot(pcx - X - 16, pcy - Y - 16); a = d < T * 2.2 ? 0.4 : 1; /* test Confins 2 : de loin, exactement comme la vraie roche */ }
          ctx.globalAlpha = a;
          ctx.fillStyle = hh < 0.5 ? P.roche[0] : P.roche[1]; ctx.fillRect(X, Y, T, T);
          ctx.fillStyle = 'rgba(0,0,0,.18)'; if (hh > 0.3) ctx.fillRect(X + hh * 20, Y + 8 + hh * 10, 4, 3); if (hh < 0.6) ctx.fillRect(X + 18 - hh * 10, Y + 22, 3, 2);
          ctx.fillStyle = 'rgba(255,220,180,.05)'; ctx.fillRect(X + 6 + hh * 14, Y + 4 + hh * 18, 2, 2);
          if (!plein(x, y - 1)) {
            ctx.fillStyle = P.rocheBord[0]; ctx.fillRect(X, Y, T, 4); ctx.fillStyle = P.rocheBord[1]; ctx.fillRect(X, Y + 4, T, 3);
            if (hh > 0.72) { ctx.fillStyle = P.herbe; ctx.fillRect(X + hh * 20, Y - 4, 2, 4); ctx.fillRect(X + hh * 20 + 3, Y - 6, 2, 6); ctx.fillRect(X + hh * 20 + 6, Y - 3, 2, 3); }
            else if (hh < 0.08) { ctx.fillStyle = P.cristal[0]; ctx.fillRect(X + 12, Y - 5, 3, 5); ctx.fillStyle = P.cristal[1]; ctx.fillRect(X + 13, Y - 5, 1, 3); }
          }
          if (!plein(x - 1, y)) { ctx.fillStyle = 'rgba(255,220,180,.07)'; ctx.fillRect(X, Y, 2, T); }
          if (!plein(x + 1, y)) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(X + T - 3, Y, 3, T); }
          if (!plein(x, y + 1)) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(X, Y + T - 3, T, 3); }
          if (c === 9 && a < 0.9) { ctx.globalAlpha = 0.6; ctx.fillStyle = C.violet; ctx.fillRect(X + 14, Y + 10, 2, 12); }
          ctx.globalAlpha = 1;
        } else if (c === 2 || c === 11) {
          if (c === 11) ctx.globalAlpha = Math.hypot(pcx - X - 16, pcy - Y - 16) < T * 2.2 ? 0.4 : 1; // fausse paroi de métal (test Confins 2)
          ctx.fillStyle = P.metal[0]; ctx.fillRect(X, Y, T, T);
          ctx.fillStyle = P.metal[1]; ctx.fillRect(X, Y + T - 2, T, 2); ctx.fillRect(X + T - 2, Y, 2, T);
          ctx.fillStyle = P.metal[2]; if (!plein(x, y - 1)) ctx.fillRect(X, Y, T, 4);
          ctx.fillStyle = '#9fb3aa'; ctx.globalAlpha = 0.5; ctx.fillRect(X + 4, Y + 7, 2, 2); ctx.fillRect(X + T - 6, Y + 7, 2, 2); ctx.fillRect(X + 4, Y + T - 7, 2, 2); ctx.fillRect(X + T - 6, Y + T - 7, 2, 2); ctx.globalAlpha = 1;
          if (hh > 0.85) { ctx.fillStyle = 'rgba(165,96,58,.45)'; ctx.fillRect(X + 8, Y + 12, 10, 6); }
          ctx.globalAlpha = 1;
        } else if (c === 3) {
          ctx.fillStyle = '#4d6158'; ctx.fillRect(X, Y, T, 5); ctx.fillStyle = C.ambre; ctx.globalAlpha = 0.7; ctx.fillRect(X + 4, Y + 1, 8, 2); ctx.fillRect(X + 20, Y + 1, 8, 2); ctx.globalAlpha = 1;
          ctx.strokeStyle = '#2f433b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X + 4, Y + 5); ctx.lineTo(X + 16, Y + 14); ctx.lineTo(X + 28, Y + 5); ctx.stroke();
        } else if (c === 4 || c === 10) {
          const up = c === 4;
          ctx.fillStyle = '#c8d4cf';
          for (let k = 0; k < 3; k++) { const bx = X + 2 + k * 10; ctx.beginPath(); if (up) { ctx.moveTo(bx, Y + T); ctx.lineTo(bx + 5, Y + 15); ctx.lineTo(bx + 10, Y + T); } else { ctx.moveTo(bx, Y); ctx.lineTo(bx + 5, Y + 17); ctx.lineTo(bx + 10, Y); } ctx.fill(); }
          ctx.fillStyle = '#4d6158'; ctx.fillRect(X, up ? Y + T - 4 : Y, T, 4);
        } else if (c === 5) {
          const k = W.croule[i];
          if (k && k.e === 'tombe') { ctx.strokeStyle = 'rgba(160,123,85,.25)'; ctx.setLineDash([3, 4]); ctx.strokeRect(X + 2, Y + 2, T - 4, T - 4); ctx.setLineDash([]); continue; }
          const j = k ? (Math.random() - 0.5) * 3 : 0;
          ctx.fillStyle = '#6b4a32'; ctx.fillRect(X + j, Y, T, T - 6); ctx.fillStyle = '#8a6444'; ctx.fillRect(X + j, Y, T, 4);
          ctx.strokeStyle = '#2b1d14'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X + 6 + j, Y + 4); ctx.lineTo(X + 12 + j, Y + 14); ctx.lineTo(X + 9 + j, Y + 24); ctx.moveTo(X + 22 + j, Y + 4); ctx.lineTo(X + 18 + j, Y + 15); ctx.stroke();
          ctx.fillStyle = '#4a3324'; ctx.fillRect(X + 3 + j, Y + T - 6, 6, 4); ctx.fillRect(X + 18 + j, Y + T - 6, 8, 5);
        } else if (c === 6 || c === 7) {
          const on = PF.solide(W, x, y), col = c === 6 ? C.rouge : C.bleu;
          if (on) { ctx.fillStyle = col; ctx.globalAlpha = 0.85; ctx.fillRect(X + 1, Y + 1, T - 2, T - 2); ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(X + 1, Y + 1, T - 2, 4); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(X + 1, Y + T - 5, T - 2, 4); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; ctx.strokeRect(X + 9, Y + 9, T - 18, T - 18); }
          else { ctx.strokeStyle = col; ctx.globalAlpha = 0.35; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5; ctx.strokeRect(X + 3, Y + 3, T - 6, T - 6); ctx.setLineDash([]); ctx.globalAlpha = 1; }
        } else if (c === 8) {
          const o = W.portes[st.secCol[x]], k = o ? Math.min(1, (W.n - o) * PF.DT / 0.9) : 0;
          if (k >= 1) continue;
          ctx.save(); ctx.beginPath(); ctx.rect(X, Y, T, T); ctx.clip(); const dy = -k * T * 4;
          ctx.fillStyle = '#3a3d52'; ctx.fillRect(X + 3, Y + dy, T - 6, T); ctx.fillStyle = C.ambre; ctx.globalAlpha = 0.8;
          for (let s2 = -T; s2 < T; s2 += 12) { ctx.beginPath(); ctx.moveTo(X + 3, Y + dy + s2 + 10); ctx.lineTo(X + T - 3, Y + dy + s2); ctx.lineTo(X + T - 3, Y + dy + s2 + 5); ctx.lineTo(X + 3, Y + dy + s2 + 15); ctx.fill(); }
          ctx.globalAlpha = 1; ctx.restore();
          ctx.fillStyle = '#1b2622'; ctx.fillRect(X, Y, 3, T); ctx.fillRect(X + T - 3, Y, 3, T);
        }
      }
    }

    /* Muski, en canvas, d'après le même dessin que dans la base (symbole « muski ») : corps clair, visière, yeux verts, antenne ambre. */
    PF.dessinMuski = function (ctx, cx, bas, o) {
      const f = o.face || 1, t = o.t || 0, sc = o.echelle || 0.92;
      ctx.save(); ctx.translate(cx, bas); ctx.scale(sc * (o.sx || 1), sc * (o.sy || 1)); if (o.rot) ctx.rotate(o.rot);
      ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
      const run = o.anim === 'course', air = o.anim === 'air', bob = run ? Math.abs(Math.sin(t * 16)) * 2 : o.anim === 'repos' ? Math.sin(t * 2.5) * 0.8 : 0;
      // pieds
      ctx.fillStyle = '#9fb3aa';
      const p1 = run ? Math.sin(t * 16) * 3 : 0;
      if (air) { ctx.fillRect(-9, -6, 5, 4); ctx.fillRect(4, -6, 5, 4); }
      else { ctx.fillRect(-9 + p1, -4 - Math.max(0, p1) * 0.6, 5, 4); ctx.fillRect(4 - p1, -4 - Math.max(0, -p1) * 0.6, 5, 4); }
      ctx.translate(0, -bob);
      // antenne
      ctx.strokeStyle = '#dbe7e1'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(-f * (run ? 3 : 1), -32); ctx.stroke();
      const ant = o.antenne || '#ffb547';
      ctx.fillStyle = ant; ctx.beginPath(); ctx.arc(-f * (run ? 3 : 1), -32, 2.4, 0, TAU); ctx.fill();
      if (o.lueur) D.halo(ctx, -f, -32, 16, ant, o.lueur);
      // corps
      const bel = F.beau && !(R.W && R.W.s.def.monde === 'M7');
      if (bel) F.B.muskiCorps(ctx, f, o, D); else {
      ctx.fillStyle = o.corps || (o.blanc ? '#ffffff' : '#dbe7e1'); D.rr(ctx, -14, -26, 28, 22, 6); ctx.fill();
      if (o.teinte) { ctx.fillStyle = o.teinte; D.rr(ctx, -14, -26, 28, 22, 6); ctx.fill(); } // repos : bleui par le froid, rougi par la chaleur // o.corps : couleur du corps (formes de M7)
      ctx.fillStyle = '#b9c8c1'; ctx.fillRect(-14 + (f > 0 ? 0 : 24), -18, 4, 10);
      // visière et yeux
      ctx.fillStyle = '#0f1513'; D.rr(ctx, -10 + f * 2, -21, 20, 9, 4); ctx.fill(); }
      const cligne = (t % 3.4) > 3.28, yc = o.yeux || '#46e0a0';
      if (o.aie) { ctx.strokeStyle = C.rouge; ctx.lineWidth = 1.4; [-4, 4].forEach(dx => { const ex = dx + f * 2; ctx.beginPath(); ctx.moveTo(ex - 2, -19); ctx.lineTo(ex + 2, -15); ctx.moveTo(ex + 2, -19); ctx.lineTo(ex - 2, -15); ctx.stroke(); }); }
      else { ctx.fillStyle = yc; [-4, 4].forEach(dx => { const ex = dx + f * 3.5; if (cligne) ctx.fillRect(ex - 2, -17, 4, 1.2); else { ctx.beginPath(); ctx.arc(ex, -16.5, 2, 0, TAU); ctx.fill(); if (bel && yc[0] === '#') { const ga = ctx.globalAlpha; ctx.drawImage(F.B.lueur(yc), ex - 6, -22.5, 12, 12); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(ex - 1.1, -17.8, 1.1, 1.1); ctx.fillStyle = yc; ctx.globalAlpha = ga; } } }); }
      ctx.restore(); ctx.globalAlpha = 1;
    };
    /* Animations de repos par monde (test Confins 2), après 5 s sans bouger : PF.repos donne le mouvement du corps,
       PF.dessinRepos ajoute les petits effets autour (poussière, étoiles, sable, sueur, buée, vertige, crayon). */
    PF.repos = (monde, t) => {
      switch (monde) {
        case 'M1': return { rot: Math.sin(t * 1.6) * 0.08 };                                           // il regarde autour, dans le vent de rouille
        case 'M2': return { rot: -0.12, dy: -Math.abs(Math.sin(t * 1.2)) * 3 };                         // il lève la tête vers les étoiles, et flotte un peu
        case 'M3': { const k = (t % 2.2) < 0.5; return { dx: k ? Math.sin(t * 60) * 2.2 : 0 }; }          // il secoue le sable
        case 'M4': return { teinte: 'rgba(255,90,40,.18)', dy: Math.sin(t * 3) * 0.6 };                 // il a chaud
        case 'M5': return { dx: Math.sin(t * 70) * 1.1, teinte: 'rgba(120,190,255,.22)' };              // il grelotte
        case 'M6': return { rot: Math.sin(t * 2.4) * 0.14 };                                           // il a le vertige
        case 'M7': return { rot: Math.sin(t * 5) * 0.03, dy: Math.sin(t * 1.5) * 1.5 };                 // il s'ennuie sur la feuille
      }
      return null;
    };
    PF.dessinRepos = (ctx, cx, bas, monde, t, face) => {
      const hx = cx + face * 4, hy = bas - 34;
      ctx.save();
      if (monde === 'M1') { ctx.fillStyle = 'rgba(190,110,60,.7)'; for (let i = 0; i < 5; i++) { const u = (t * 0.9 + i / 5) % 1; ctx.globalAlpha = 1 - u; ctx.fillRect(cx - 30 + u * 60, bas - 30 + Math.sin(u * 9 + i) * 8, 3, 2); } }
      else if (monde === 'M2') { for (let i = 0; i < 3; i++) { const a = Math.sin(t * 3 + i * 2); ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = '#e8f4ff'; const sx = cx - 18 + i * 18, sy = bas - 52 - i * 5; ctx.fillRect(sx - 3, sy, 7, 1); ctx.fillRect(sx, sy - 3, 1, 7); } }
      else if (monde === 'M3') { ctx.fillStyle = '#d9a05a'; for (let i = 0; i < 6; i++) { const u = ((t * 1.3 + i / 6) % 1); ctx.globalAlpha = 1 - u; ctx.fillRect(cx - 12 + i * 5, bas - 26 + u * 24, 2, 2); } }
      else if (monde === 'M4') { for (let i = 0; i < 2; i++) { const u = (t * 0.8 + i * 0.5) % 1; ctx.globalAlpha = 1 - u; ctx.fillStyle = '#9fd8ff'; const sx = cx + (i ? 12 : -13), sy = bas - 28 + u * 18; ctx.beginPath(); ctx.moveTo(sx, sy - 4); ctx.quadraticCurveTo(sx + 3, sy + 1, sx, sy + 3); ctx.quadraticCurveTo(sx - 3, sy + 1, sx, sy - 4); ctx.fill(); } }
      else if (monde === 'M5') { const u = (t * 0.7) % 1; ctx.globalAlpha = 0.6 * (1 - u); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(hx + face * (14 + u * 14), bas - 16 - u * 6, 3 + u * 6, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 0.9; ctx.fillStyle = '#e8f6ff'; for (let i = 0; i < 3; i++) { const v = (t * 0.5 + i / 3) % 1; ctx.fillRect(cx - 20 + i * 18 + Math.sin(t * 2 + i) * 3, bas - 60 + v * 56, 2, 2); } }
      else if (monde === 'M6') { for (let i = 0; i < 3; i++) { const a = t * 4 + i * Math.PI * 2 / 3; ctx.fillStyle = i % 2 ? '#ffd166' : '#9fd8ff'; ctx.globalAlpha = 0.9; ctx.fillRect(cx + Math.cos(a) * 13 - 1.5, hy - 4 + Math.sin(a) * 4 - 1.5, 3, 3); } }
      else if (monde === 'M7') { ctx.globalAlpha = 0.8; ctx.fillStyle = '#3a2c4a'; ctx.font = '700 11px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i / 3) % 1; ctx.globalAlpha = 0.8 * (1 - u); ctx.fillText('z', hx + face * (10 + u * 14), hy - u * 20); } }
      ctx.restore();
    };
    function joueur(W) {
      if (W.p.rot) { // M6 : Muski tourné selon sa gravité, dessiné droit dans son repère
        const p = W.p; ctx.save(); ctx.translate(p.x + p.w / 2, p.y + p.h / 2); ctx.rotate(p.rot);
        joueur(Object.assign({}, W, { p: Object.assign({}, p, { x: -PF.PHYS.w / 2, y: -PF.PHYS.h / 2, w: PF.PHYS.w, h: PF.PHYS.h, rot: 0 }) }));
        ctx.restore(); return;
      }
      const p = W.p, cx = p.x + p.w / 2, bas = p.y + p.h, Pw = p.pouvoir && PF.POUVOIR[p.pouvoir];
      if (p.cache) return; // pas encore sorti de la balise (séquence d'arrivée)
      for (const q of R.trace) { const a = 1 - (R.t - q.t) / 0.22; PF.dessinMuski(ctx, q.x, q.y, { face: q.f, alpha: a * 0.35, anim: 'course', t: q.t, yeux: q.c }); }
      if (p.mort > 0 && !p.vy) return;
      const anim = p.mort > 0 ? 'air' : !p.sol ? 'air' : Math.abs(p.vx) > 30 ? 'course' : 'repos';
      let sx = 1, sy = 1;
      if (!p.sol && p.mort <= 0) { const k = Math.max(-1, Math.min(1, p.vy / 700)); sx = 1 + k * 0.08 * (k < 0 ? 1 : -1) - 0.04; sy = 1 / sx; }
      if (p.dashT > 0) { sx = 1.2; sy = 0.82; }
      const clign = p.invul > 0 && p.mort <= 0 && Math.floor(R.t * 18) % 2 === 0;
      const ant = Pw ? (Pw.antenne ? Pw.antenne(p) : Pw.c) : C.ambre;
      if (p.bouclier) blindage(cx, bas, -1);
      if (Pw && Pw.dessin && p.mort <= 0) Pw.dessin(ctx, p, cx, bas, R);
      const rep = R.immobile > 5 && anim === 'repos' ? PF.repos(W.s.def.monde, R.immobile - 5) : null;
      if (rep) { ctx.save(); ctx.translate(rep.dx || 0, rep.dy || 0); if (rep.rot) { ctx.translate(cx, bas); ctx.rotate(rep.rot); ctx.translate(-cx, -bas); } }
      PF.dessinMuski(ctx, cx, bas, { teinte: rep && rep.teinte, corps: Pw && Pw.corps && p.mort <= 0 ? Pw.corps(p, R) : null, face: p.face, t: R.t, anim, sx, sy, alpha: clign ? 0.35 : 1, aie: p.mort > 0 || p.invul > W.PH.invul - 0.4, antenne: (R.W.amb.antenne) || ant, lueur: R.W.amb.tempete > 0.3 ? 0.6 : R.W.amb.lueur || 0, rot: p.mort > 0 ? R.t * 8 : 0 });
      if (rep) { ctx.restore(); PF.dessinRepos(ctx, cx, bas, W.s.def.monde, R.immobile - 5, p.face); }
      if (Pw && Pw.dessinApres && p.mort <= 0) Pw.dessinApres(ctx, p, cx, bas, R);
      if (p.bouclier) blindage(cx, bas, 1);
    }
    /* Blindage : trois plaques de tôle rivetées tournent autour de Muski (devant ou derrière lui selon l'angle).
       Au coup encaissé, elles sautent en éclats de ferraille (événement « bouclier »). */
    function blindage(cx, bas, cote) {
      const B = R.pal.blindage;
      for (let i = 0; i < 3; i++) {
        const a = R.t * 2.3 + i * TAU / 3, devant = Math.sin(a) > 0;
        if ((cote > 0) !== devant) continue;
        const x = cx + Math.cos(a) * 21, y = bas - 14 + Math.sin(a) * 6 + Math.sin(R.t * 3 + i) * 2, k = devant ? 1 : 0.8;
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.cos(a) * 0.35 + i * 0.4); ctx.scale(k * (0.55 + 0.45 * Math.abs(Math.sin(a))), k);
        ctx.globalAlpha = devant ? 1 : 0.6;
        ctx.fillStyle = devant ? B.plaque : B.ombre; D.rr(ctx, -5, -6, 10, 12, 2); ctx.fill();
        ctx.fillStyle = B.reflet; ctx.fillRect(-4, -5, 8, 2);
        ctx.fillStyle = B.rivet; for (const [rx, ry] of [[-3, -3], [3, -3], [-3, 4], [3, 4]]) ctx.fillRect(rx - 0.8, ry - 0.8, 1.6, 1.6);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    /* Tempête : pluie, rafales, obscurité trouée par la lampe de Muski, éclairs. */
    function meteo(W, cx, cy, s) {
      const tp = W.amb.tempete, w = R.sw, h = R.sh;
      if (tp <= 0.01) return;
      const p = W.p, px = (p.x + p.w / 2 - cx) * s, py = (p.y + p.h / 2 - cy) * s;
      const sombre = 0.8 * tp * (1 - R.eclair);
      const g = ctx.createRadialGradient(px, py, 70 * s, px, py, 380 * s);
      g.addColorStop(0, 'rgba(4,7,9,0)'); g.addColorStop(1, `rgba(4,7,9,${sombre})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = `rgba(170,200,190,${0.28 * tp})`; ctx.lineWidth = 1;
      const ventX = -40 - W.amb.rafale * 120; ctx.beginPath();
      for (let i = 0; i < 150 * tp; i++) { const x = ((i * 137.7 + R.t * (300 - ventX) * 0.6) % (w + 200)) - 100, y = ((i * 91.3 + R.t * 900) % (h + 40)) - 20; ctx.moveTo(x, y); ctx.lineTo(x + ventX * 0.12, y + 16); }
      ctx.stroke();
      if (W.amb.rafale > 0.1) { ctx.fillStyle = `rgba(200,170,130,${0.25 * W.amb.rafale})`; for (let i = 0; i < 40; i++) { const x = w - ((i * 173 + R.t * 1300) % (w + 300)), y = (i * 53.3) % h; ctx.fillRect(x, y, 40 + (i % 4) * 20, 1.5); } }
      if (R.eclair > 0) { ctx.fillStyle = `rgba(220,235,255,${R.eclair * 0.35})`; ctx.fillRect(0, 0, w, h); }
    }

    /* HUD : pouvoir en cours (rond, en haut à gauche), chronomètre, éclats, barre du Gardien.
       Le temps objectif n'apparaît qu'à la fin, sur le bilan. */
    function hud(W) {
      const p = W.p;
      ctx.textBaseline = 'alphabetic';
      hudPouvoir(p);
      // chronomètre
      const w = R.sw;
      ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(7,10,9,.6)'; D.rr(ctx, w / 2 - 82, 12, 164, 40, 8); ctx.fill();
      ctx.font = `700 26px ${MONO}`; ctx.fillStyle = C.ink; ctx.fillText(PF.fmt(W.t), w / 2, 42);
      // éclats du Signal
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(7,10,9,.6)'; D.rr(ctx, w - 168, 12, 90, 30, 8); ctx.fill();
      for (let i = 0; i < 3; i++) {
        const x = w - 150 + i * 24, y = 26, got = W.st.eclats[i], deja = W.dejaEclats && W.dejaEclats[i];
        ctx.fillStyle = got ? '#8f7dff' : deja ? 'rgba(143,125,255,.3)' : 'rgba(77,97,88,.5)'; D.poly(ctx, [[x, y - 9], [x + 7, y - 1], [x + 3, y + 9], [x - 3, y + 9], [x - 7, y - 1]]); ctx.fill();
        if (got) D.halo(ctx, x, y, 16, C.violet, 0.4);
      }
      // Gardien
      const g = W.arene && W.ents.find(e => e.type === 'gardien' && !e.mort);
      if (g && g.etat !== 'dort') {
        const bw = Math.min(420, w * 0.5), x = w / 2 - bw / 2, y = R.sh - 46;
        ctx.textAlign = 'center'; ctx.font = `700 12px ${TITRE}`; ctx.fillStyle = C.rouge; ctx.fillText('GARDIEN DE LA BALISE', w / 2, y - 8);
        for (let i = 0; i < g.pvMax; i++) { ctx.fillStyle = i < g.pv ? C.rouge : 'rgba(77,97,88,.5)'; ctx.fillRect(x + i * bw / g.pvMax + 2, y, bw / g.pvMax - 4, 10); }
      }
    }
    /* Rond du pouvoir : l'icône du pouvoir unique (touche Espace) ; l'anneau montre la recharge du réacteur.
       Petits ronds dessous : Turbo (anneau = temps restant) et blindage, les deux seuls bonus qui s'ajoutent. */
    function hudPouvoir(p) {
      const x = 48, y = 48, r = 30, P = p.pouvoir && PF.POUV[p.pouvoir];
      ctx.fillStyle = 'rgba(7,10,9,.72)'; ctx.beginPath(); ctx.arc(x, y, r + 5, 0, TAU); ctx.fill();
      if (P) {
        const Pw = PF.POUVOIR[p.pouvoir], k = Pw && Pw.charge ? Math.max(0, Math.min(1, Pw.charge(p, R.W))) : 1;
        D.halo(ctx, x, y, r + 14, P.c, k >= 1 ? 0.22 : 0.08);
        ctx.strokeStyle = 'rgba(77,97,88,.6)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
        ctx.strokeStyle = P.c; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
        D.icone(ctx, p.pouvoir, x, y - 4, 24, k >= 1 ? P.c : '#6b7d75');
        ctx.fillStyle = C.sombre; D.rr(ctx, x - 19, y + 12, 38, 11, 3); ctx.fill(); ctx.strokeStyle = 'rgba(219,231,225,.5)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.textAlign = 'center'; ctx.font = `700 7px ${MONO}`; ctx.fillStyle = C.ink; ctx.fillText('ESPACE', x, y + 20);
      } else {
        ctx.strokeStyle = 'rgba(77,97,88,.8)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        ctx.textAlign = 'center'; ctx.font = `600 9px ${MONO}`; ctx.fillStyle = '#6b7d75'; ctx.fillText('aucun', x, y - 1); ctx.fillText('pouvoir', x, y + 10);
      }
      let sx = x - 16;
      const petit = (quoi, k, txt) => {
        const Q = PF.POUV[quoi], yy = y + r + 22;
        ctx.fillStyle = 'rgba(7,10,9,.72)'; ctx.beginPath(); ctx.arc(sx, yy, 14, 0, TAU); ctx.fill();
        ctx.strokeStyle = Q.c; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(sx, yy, 12, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, Math.min(1, k))); ctx.stroke();
        D.icone(ctx, quoi, sx, yy, 12, Q.c);
        if (txt) { ctx.textAlign = 'center'; ctx.font = `700 9px ${MONO}`; ctx.fillStyle = C.ink; ctx.fillText(txt, sx, yy + 26); }
        sx += 32;
      };
      if (p.pw.vitesse > 0) petit('vitesse', p.pw.vitesse / PF.POUVOIRS.vitesse, Math.ceil(p.pw.vitesse) + ' s');
      if (p.bouclier) petit('bouclier', 1, '');
    }
    function bandeaux() {
      for (const b of R.bandeaux) {
        const a = Math.min(1, b.t / 0.25, (b.d - b.t) / 0.5), w = R.sw;
        ctx.globalAlpha = Math.max(0, a); ctx.textAlign = 'center';
        const y = b.place === 'bas' ? R.sh - 120 : R.sh * 0.2;
        ctx.font = `700 ${b.grand ? 36 : b.section ? 30 : 22}px ${TITRE}`; ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillText(b.texte, w / 2 + 2, y + 2); ctx.fillStyle = b.c; ctx.fillText(b.texte, w / 2, y);
        if (b.sous) { ctx.font = `500 14px "IBM Plex Sans", sans-serif`; ctx.fillStyle = C.ink; ctx.fillText(b.sous, w / 2, y + 24); }
      }
      ctx.globalAlpha = 1;
    }
    function habillageCine() {
      const c = R.cine, w = R.sw, h = R.sh;
      if (c.bandes > 0) { const bh = h * 0.11 * c.bandes; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, bh); ctx.fillRect(0, h - bh, w, bh); }
      if (c.titre) {
        const tt = c.titre, a = Math.max(0, Math.min(1, tt.t / 0.6, (tt.d - tt.t) / 0.6));
        ctx.globalAlpha = a; ctx.textAlign = 'center';
        ctx.font = `700 ${Math.round(Math.min(64, w / 14))}px ${TITRE}`; ctx.fillStyle = C.ambre; ctx.fillText(tt.texte, w / 2, h * 0.42);
        ctx.font = `500 ${Math.round(Math.min(20, w / 45))}px ${MONO}`; ctx.fillStyle = C.ink; ctx.fillText(tt.sous || '', w / 2, h * 0.42 + 38);
        ctx.globalAlpha = 1;
      }
      if (c.sous) {
        const ss = c.sous, a = Math.max(0, Math.min(1, ss.t / 0.3, (ss.d - ss.t) / 0.4)), n = Math.min(ss.texte.length, Math.floor(ss.t * 38));
        ctx.globalAlpha = a; ctx.textAlign = 'center'; const y = h - h * 0.11 * Math.max(c.bandes, 0.6) + 34 - 70;
        ctx.font = `600 13px ${MONO}`; ctx.fillStyle = C.vert; ctx.fillText((ss.qui || 'MUSKI').toUpperCase(), w / 2, y);
        ctx.font = `500 ${Math.round(Math.min(22, Math.max(16, w / 60)))}px "IBM Plex Sans", sans-serif`; ctx.fillStyle = '#fff'; ctx.fillText(ss.texte.slice(0, n), w / 2, y + 28);
        ctx.globalAlpha = 1;
      }
      if (c.fondu > 0) { ctx.fillStyle = `rgba(0,0,0,${c.fondu})`; ctx.fillRect(0, 0, w, h); }
      if (c.aidePasser > 0 || c.passer > 0) {
        const a = Math.min(1, c.aidePasser * 2 + c.passer * 3);
        ctx.globalAlpha = a; ctx.textAlign = 'right'; ctx.font = `600 13px ${MONO}`; ctx.fillStyle = C.ink;
        ctx.fillText('Maintenir Échap, Espace ou Entrée pour passer', w - 56, h - 22);
        ctx.strokeStyle = '#4d6158'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(w - 34, h - 27, 10, 0, TAU); ctx.stroke();
        ctx.strokeStyle = C.ambre; ctx.beginPath(); ctx.arc(w - 34, h - 27, 10, -Math.PI / 2, -Math.PI / 2 + TAU * c.passer); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    return R;
  };
})(window.F);
