/* Fuski · Les Confins · course sans fin en 8 bits, dans le petit écran qui vole au-dessus de la carte.

   Sur la carte des Confins, un petit écran flotte au-dessus de la route des balises. Un clic dessus et il
   s'agrandit : Muski y court tout seul, de plus en plus vite. Le joueur ne fait que SAUTER (un saut, puis un
   second en l'air) pour passer les pics, les trous, les caisses et les drones. Un seul contact = fin de la course.
   Pas de boulons ni de bonus : seule la distance compte. But : aller le plus loin possible. Records personnels gardés dans la sauvegarde des Confins (save.infini).

   Commandes : saut = Espace, ↑, Z, W, clic ou toucher (appui long = plus haut ; un 2e appui en l'air = double saut)
               ↓ / S = plongeon (retombe vite) · Échap / P = pause · manette : A ou B saut, bas plongeon, Start pause.

   Tout est dessiné dans une image de 320 × 180 « pixels » agrandie sans lissage (aspect 8 bits).
   Le décor change tous les 400 m et parcourt les couleurs des sept mondes (M1 Garock → M7, puis on recommence).

   ===== RÉGLAGES (tous ici, objet R8) =====
   vitesse de départ, vitesse max, accélération, gravité, sauts, distances entre obstacles, paliers des motifs.
   Ajouter un obstacle : une entrée dans MOTIFS (fonction qui pose des objets et renvoie sa longueur) avec le
   palier (distance en m) à partir duquel il peut sortir. Garantie d'équité : chaque motif est mesuré par
   rapport à la portée réelle d'un saut à la vitesse du moment (portee()), jamais en dur. */
(function (F) {
  const PF = F.PF;
  const W8 = 320, H8 = 180, SOL = 150;               // taille de l'image, hauteur du sol (pixels 8 bits)
  const R8 = {
    v0: 92, vMax: 230, acc: 1.6,                     // vitesse (px/s) : départ, plafond, gain par seconde
    g: 980, gTenu: 0.52, gPlonge: 2.6,               // gravité ; facteur tant que le saut est tenu (montée) ; plongeon
    saut: 300, saut2: 265,                           // impulsion du 1er et du 2e saut
    pxParM: 10,                                      // 10 px = 1 m
    biome: 400                                       // m entre deux changements de décor
  };
  // palettes 8 bits (4 tons + accent) : une par monde, dans l'ordre de la route des balises
  const BIOMES = [
    { nom: 'M1 · GAROCK', ciel: '#1a1026', loin: '#3a1f2a', sol: '#5a3424', haut: '#a5603a', pic: '#ffd9a0', acc: '#ffb547' },
    { nom: 'M2 · OPALINE', ciel: '#100f2a', loin: '#2a2860', sol: '#3a3a7a', haut: '#c3b8ff', pic: '#ffffff', acc: '#8fe7ff' },
    { nom: 'M3 · OCRE', ciel: '#2a1408', loin: '#5a2e10', sol: '#7a4418', haut: '#d9823b', pic: '#fff0c0', acc: '#ffd23b' },
    { nom: 'M4 · BRASIER', ciel: '#200606', loin: '#4a0f08', sol: '#5a1a10', haut: '#ff5a1f', pic: '#ffe23b', acc: '#ff9a3b' },
    { nom: 'M5 · GIVRE', ciel: '#06121e', loin: '#12304a', sol: '#1f4a6a', haut: '#8fd3ff', pic: '#ffffff', acc: '#d0f4ff' },
    { nom: 'M6 · L’ARCHE', ciel: '#04140e', loin: '#0c3424', sol: '#16503a', haut: '#46e0a0', pic: '#eaffff', acc: '#b6ff3b' },
    { nom: 'M7 · ???', ciel: '#1e0628', loin: '#4a0a5a', sol: '#7a1a6a', haut: '#ff7ac6', pic: '#b6ff3b', acc: '#3bf0ff' }
  ];
  // Muski en 12 × 14 (deux images de course + une en l'air). . vide · k contour · b corps · v yeux · a antenne
  const SPR = {
    a: ['.....a......', '.....k......', '..kkkkkkk...', '.kbbbbbbbk..', '.kbkkkkkbk..', '.kbkvbvkbk..', '.kbkkkkkbk..', '.kbbbbbbbk..', '.kbbbbbbbk..', '..kkkkkkk...', '..kb...bk...', '..kk...kk...', '............', '............'],
    b: ['.....a......', '.....k......', '..kkkkkkk...', '.kbbbbbbbk..', '.kbkkkkkbk..', '.kbkvbvkbk..', '.kbkkkkkbk..', '.kbbbbbbbk..', '.kbbbbbbbk..', '..kkkkkkk...', '...kb.bk....', '...kk.kk....', '............', '............'],
    air: ['....a.......', '.....k......', '..kkkkkkk...', '.kbbbbbbbk..', '.kbkkkkkbk..', '.kbkvbvkbk..', '.kbkkkkkbk..', '.kbbbbbbbk..', '.kbbbbbbbk..', '..kkkkkkk...', '.kb.....bk..', '.kk.....kk..', '............', '............']
  };
  const COUL_SPR = { k: '#0f1513', b: '#dbe7e1', v: '#46e0a0', a: '#ffb547' };

  /* Records : { best, parties, total, histo: [5 dernières distances] } */
  const records = () => { const s = PF.sauvegarde(); return s.infini || (s.infini = { best: 0, parties: 0, total: 0, histo: [] }); };
  PF.infiniRecords = records;

  PF.infini = {
    ouvrir(root, o = {}) {
      const boite = document.createElement('div'); boite.className = 'cf-infini';
      boite.innerHTML = `<div class="cf-infini-ecran"><canvas width="${W8}" height="${H8}"></canvas><i class="cf-infini-scan"></i></div>`;
      root.appendChild(boite);
      const cv = boite.querySelector('canvas'), ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      let etat = 'titre', raf = 0, last = performance.now(), t = 0, J, monde, nouveauRecord = false, finie = false;

      /* ---------- une course ---------- */
      function nouvelle() {
        J = { x: 40, y: SOL - 14, vy: 0, sol: true, sauts: 0, tenu: false, plonge: false, mort: 0, anim: 0 };
        monde = { v: R8.v0, d: 0, objs: [], prochain: W8 + 40, biome: 0, bandeau: 0, parts: [], secousse: 0, decal: 0 };
        nouveauRecord = false;
      }
      nouvelle();
      const portee = () => { const air = 2 * R8.saut / R8.g; return monde.v * air; }; // distance couverte par un saut simple
      const m = () => Math.floor(monde.d / R8.pxParM);

      /* ---------- motifs d'obstacles (x = début, en px ; renvoie la longueur) ---------- */
      const pose = (type, x, o2) => monde.objs.push(Object.assign({ type, x }, o2));
      const MOTIFS = [
        { des: 0, poids: 4, f: x => { const n = 1 + (Math.random() * 2 | 0); pose('pic', x, { w: 8 * n, h: 8 }); return 8 * n; } },
        { des: 0, poids: 3, f: x => { const w = Math.round(portee() * (0.35 + Math.random() * 0.2)); pose('trou', x, { w }); return w; } },
        { des: 60, poids: 2, f: x => { pose('caisse', x, { w: 16, h: 16 }); return 16; } },
        { des: 120, poids: 2, f: x => { const w = Math.round(portee() * (0.85 + Math.random() * 0.3)); pose('trou', x, { w }); return w; } }, // grand trou : double saut
        { des: 200, poids: 2, f: x => { pose('pic', x, { w: 24, h: 8 }); pose('drone', x + 4, { y: SOL - 90, w: 14, h: 10, ph: Math.random() * 6 }); return 24; } }, // un saut COURT : le saut tenu ou le double saut touche le drone
        { des: 300, poids: 2, f: x => { pose('caisse', x, { w: 16, h: 16 }); pose('caisse', x + 16, { w: 16, h: 32 }); pose('pic', x + 32, { w: 16, h: 8 }); return 48; } }, // escalier
        { des: 450, poids: 2, f: x => { const w = Math.round(portee() * 0.45); pose('pic', x, { w: 16, h: 8 }); pose('trou', x + 16 + Math.round(portee() * 0.55), { w }); return 16 + Math.round(portee() * 0.55) + w; } }, // pic puis trou : rythme
        { des: 600, poids: 1, f: x => { pose('drone', x, { y: SOL - 18, w: 14, h: 10, ph: 0, bas: true }); return 14; } } // drone au ras du sol
      ];
      function generer() {
        while (monde.prochain < monde.d + W8 + 60) {
          const dm = m(), dispo = MOTIFS.filter(M => dm >= M.des), tot = dispo.reduce((s, M) => s + M.poids, 0);
          let r = Math.random() * tot, M = dispo[0]; for (const k of dispo) { r -= k.poids; if (r <= 0) { M = k; break; } }
          const x = monde.prochain, l = M.f(x);
          const souffle = Math.max(0.9, 1.9 - dm / 900); // l'espace de repos rétrécit avec la distance
          monde.prochain = x + l + portee() * (souffle + Math.random() * 0.9);
        }
        monde.objs = monde.objs.filter(o2 => o2.x + (o2.w || 0) > monde.d - 40 && !o2.pris);
      }

      /* ---------- commandes ---------- */
      const sauter = () => {
        if (etat === 'titre' || etat === 'mort') { if (etat === 'mort' && J.mort < 0.6) return; nouvelle(); etat = 'jeu'; PF.son('pfPret'); return; }
        if (etat !== 'jeu') return;
        if (J.sol) { J.vy = -R8.saut; J.sol = false; J.sauts = 1; J.tenu = true; PF.son('pfSaut'); poussiere(J.x + 6, SOL, 4); }
        else if (J.sauts < 2) { J.vy = -R8.saut2; J.sauts = 2; J.tenu = true; PF.son('pfDash'); poussiere(J.x + 6, J.y + 14, 6, '#ffb547'); }
      };
      const pause = () => { if (etat === 'jeu') { etat = 'pause'; PF.son('click'); } else if (etat === 'pause') { etat = 'jeu'; last = performance.now(); } };
      const quitter = () => { if (finie) return; finie = true; cancelAnimationFrame(raf); stop(); cv.removeEventListener('pointerdown', pd); removeEventListener('pointerup', pu); boite.remove(); if (o.fin) o.fin(); };
      const stop = PF.ecoute(a => {
        if (a === 'saut' || a === 'pouvoir') sauter();
        else if (a === 'b' && etat === 'jeu' && !J.sol) J.plonge = true;
        else if (a === 'pause') { if (etat === 'jeu' || etat === 'pause') pause(); else quitter(); }
      });
      const pd = e => { e.preventDefault(); sauter(); }, pu = () => { J.tenu = false; };
      cv.addEventListener('pointerdown', pd); addEventListener('pointerup', pu);
      const tenu = gp => PF.tenu('saut') || PF.tenu('pouvoir') || gp.g.saut || gp.g.pouvoir;

      /* ---------- effets ---------- */
      function poussiere(x, y, n, c) { for (let i = 0; i < n; i++) monde.parts.push({ x, y, vx: (Math.random() - 0.5) * 60 - monde.v * 0.3, vy: -Math.random() * 60, vie: 0.4, c: c || BIO().haut }); }
      const BIO = () => BIOMES[monde.biome % BIOMES.length];

      /* ---------- un pas ---------- */
      function pas(dt, gp) {
        if (etat !== 'jeu') { if (etat === 'mort') J.mort += dt; return; }
        monde.v = Math.min(R8.vMax, monde.v + R8.acc * dt);
        monde.d += monde.v * dt;
        const avant = monde.biome; monde.biome = Math.floor(m() / R8.biome);
        if (monde.biome !== avant) { monde.bandeau = 2.4; PF.son('pfBorne'); }
        monde.bandeau = Math.max(0, monde.bandeau - dt);
        generer();
        // Muski (x fixe à l'écran : c'est le monde qui défile)
        if (!tenu(gp)) J.tenu = false;
        const gk = J.plonge ? R8.gPlonge : (J.tenu && J.vy < 0 ? R8.gTenu : 1);
        J.vy += R8.g * gk * dt; J.y += J.vy * dt;
        const wx = monde.d + J.x; // position du joueur dans le monde
        const auDessusTrou = monde.objs.some(o2 => o2.type === 'trou' && wx + 3 > o2.x && wx + 9 < o2.x + o2.w);
        let solY = SOL;
        for (const o2 of monde.objs) if (o2.type === 'caisse' && wx + 10 > o2.x && wx + 2 < o2.x + o2.w && J.y + 14 <= SOL - o2.h + 4 && J.vy >= 0) solY = Math.min(solY, SOL - o2.h);
        if (!auDessusTrou || solY < SOL) {
          if (J.y + 14 >= solY && J.vy >= 0 && J.y + 14 - J.vy * dt <= solY + 1) { if (!J.sol && J.vy > 200) { PF.son('pfAtterrit'); poussiere(J.x + 6, solY, 3); } J.y = solY - 14; J.vy = 0; J.sol = true; J.sauts = 0; J.plonge = false; }
          else if (J.sol && J.y + 14 < solY) J.sol = false;
        } else if (J.sol) J.sol = false;
        if (J.sol && solY === SOL && auDessusTrou) J.sol = false;
        J.anim += dt * monde.v / 14;
        // collisions (boîte un peu plus petite que le sprite : on pardonne les frôlements)
        const bx = wx + 3, by = J.y + 3, bw = 7, bh = 10;
        for (const o2 of monde.objs) {
          let ox, oy, ow, oh;
          if (o2.type === 'pic') { ox = o2.x + 1; oy = SOL - o2.h + 3; ow = o2.w - 2; oh = o2.h; }
          else if (o2.type === 'caisse') { ox = o2.x; oy = SOL - o2.h + 2; ow = o2.w; oh = o2.h; }
          else if (o2.type === 'drone') { ox = o2.x; oy = o2.y + Math.sin(t * 4 + o2.ph) * (o2.bas ? 0 : 4); ow = o2.w; oh = o2.h; }
          else continue;
          if (bx < ox + ow && bx + bw > ox && by < oy + oh && by + bh > oy) return mourir();
        }
        if (J.y > H8 + 10) return mourir(true);
        monde.parts.forEach(p => { p.vie -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; });
        monde.parts = monde.parts.filter(p => p.vie > 0);
      }
      function mourir(chute) {
        etat = 'mort'; J.mort = 0; monde.secousse = 0.35;
        PF.son(chute ? 'pfChute' : 'pfAie');
        for (let i = 0; i < 14; i++) monde.parts.push({ x: J.x + 6, y: J.y + 7, vx: (Math.random() - 0.5) * 220, vy: -Math.random() * 200, vie: 0.8, c: i % 2 ? '#dbe7e1' : '#ff5d5d' });
        const r = records(), d = m();
        r.parties++; r.total += d; r.histo = [d].concat(r.histo).slice(0, 5);
        if (d > r.best) { r.best = d; nouveauRecord = true; setTimeout(() => PF.son('pfEtoile'), 350); }
        PF.ecrire();
      }

      /* ---------- dessin ---------- */
      const txt = (s, x, y, c, al = 'left', taille = 8) => { ctx.font = `700 ${taille}px "JetBrains Mono", monospace`; ctx.textAlign = al; ctx.fillStyle = '#000'; ctx.fillText(s, x + 1, y + 1); ctx.fillStyle = c; ctx.fillText(s, x, y); };
      function sprite(nom, x, y) { const S = SPR[nom]; for (let j = 0; j < S.length; j++) for (let i = 0; i < 12; i++) { const c = S[j][i]; if (c !== '.') { ctx.fillStyle = COUL_SPR[c]; ctx.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1); } } }
      function dessiner() {
        const B = BIO(), d = monde.d;
        ctx.save();
        if (monde.secousse > 0) ctx.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3);
        ctx.fillStyle = B.ciel; ctx.fillRect(-4, -4, W8 + 8, H8 + 8);
        // étoiles (fixes) et deux plans de relief en escalier (parallaxe)
        ctx.fillStyle = '#ffffff'; for (let i = 0; i < 30; i++) { const sx = ((i * 97 - d * 0.05) % W8 + W8) % W8; ctx.globalAlpha = 0.3 + (i % 3) * 0.2; ctx.fillRect(Math.floor(sx), (i * 37) % 70, 1, 1); } ctx.globalAlpha = 1;
        ctx.fillStyle = B.loin; for (let x = -16; x < W8 + 16; x += 16) { const k = Math.floor((x + d * 0.2) / 16), hh = 30 + ((k * 7919) % 5) * 9; ctx.fillRect(x - ((d * 0.2) % 16), SOL - hh, 16, hh); }
        ctx.fillStyle = B.sol; ctx.globalAlpha = 0.55; for (let x = -8; x < W8 + 8; x += 8) { const k = Math.floor((x + d * 0.5) / 8), hh = 8 + ((k * 104729) % 4) * 5; ctx.fillRect(x - ((d * 0.5) % 8), SOL - hh, 8, hh); } ctx.globalAlpha = 1;
        // sol, troués
        const trous = monde.objs.filter(o2 => o2.type === 'trou');
        for (let x = 0; x < W8; x += 8) {
          const wx = Math.floor((x + d) / 8) * 8, sx = wx - d;
          if (trous.some(o2 => wx + 8 > o2.x && wx < o2.x + o2.w)) continue;
          ctx.fillStyle = B.haut; ctx.fillRect(sx, SOL, 8, 3);
          ctx.fillStyle = B.sol; ctx.fillRect(sx, SOL + 3, 8, H8 - SOL);
          if ((wx / 8) % 3 === 0) { ctx.fillStyle = B.loin; ctx.fillRect(sx + 2, SOL + 8 + (wx / 8 % 4) * 3, 2, 2); }
        }
        for (const o2 of monde.objs) {
          const sx = Math.round(o2.x - d);
          if (o2.type === 'pic') { ctx.fillStyle = B.pic; for (let i = 0; i < o2.w; i += 8) for (let r = 0; r < 4; r++) ctx.fillRect(sx + i + 3 - r, SOL - 8 + r * 2, 2 + r * 2, 2); }
          else if (o2.type === 'caisse') { ctx.fillStyle = B.haut; ctx.fillRect(sx, SOL - o2.h, o2.w, o2.h); ctx.fillStyle = B.sol; ctx.fillRect(sx + 2, SOL - o2.h + 2, o2.w - 4, o2.h - 4); ctx.fillStyle = B.haut; for (let y = SOL - o2.h + 2; y < SOL - 2; y += 4) ctx.fillRect(sx + 2 + ((y / 4) % 2) * 4, y, 4, 1); }
          else if (o2.type === 'drone') { const y = Math.round(o2.y + Math.sin(t * 4 + o2.ph) * (o2.bas ? 0 : 4)); ctx.fillStyle = '#0f1513'; ctx.fillRect(sx, y + 2, 14, 7); ctx.fillStyle = '#ff5d5d'; ctx.fillRect(sx + 1, y + 3, 12, 5); ctx.fillStyle = '#ffe23b'; ctx.fillRect(sx + 3 + ((t * 8 | 0) % 2) * 6, y + 4, 2, 2); ctx.fillStyle = B.pic; ctx.fillRect(sx + ((t * 20 | 0) % 2 ? 0 : 8), y, 6, 1); }
        }
        // Muski
        if (etat !== 'mort' || J.mort < 0.15) sprite(J.sol ? ((J.anim | 0) % 2 ? 'a' : 'b') : 'air', J.x, J.y + 2); // +2 : les deux dernières lignes du dessin sont vides, les pieds touchent le sol
        if (J.sauts === 2 && !J.sol) { ctx.fillStyle = '#ffb547'; ctx.fillRect(J.x + 3, J.y + 14, 2, 2 + (t * 30 | 0) % 2); ctx.fillRect(J.x + 7, J.y + 14, 2, 2 + (t * 30 | 0) % 2); }
        for (const p of monde.parts) { ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }
        ctx.restore();
        // HUD
        const r = records();
        txt(String(m()).padStart(5, '0') + ' m', W8 - 6, 12, '#ffffff', 'right');
        txt('REC ' + String(Math.max(r.best, etat === 'jeu' ? 0 : r.best)).padStart(5, '0'), W8 - 6, 22, B.acc, 'right', 7);
        if (etat === 'jeu' && r.best > 0 && m() > r.best) txt('NOUVEAU RECORD', 6, 22, '#b6ff3b', 'left', 7);
        if (monde.bandeau > 0 && (monde.bandeau > 0.6 || (t * 8 | 0) % 2)) txt(B.nom, W8 / 2, 46, B.acc, 'center', 10);
        if (etat === 'titre') {
          ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, W8, H8);
          txt('∞', W8 / 2, 48, '#ffb547', 'center', 22);
          txt('Muski court tout seul. Toi, tu sautes.', W8 / 2, 64, '#dbe7e1', 'center', 7);
          txt('RECORD  ' + r.best + ' m', W8 / 2, 86, '#b6ff3b', 'center', 9);
          txt(`courses ${r.parties} · total ${r.total} m`, W8 / 2, 100, '#9fb3aa', 'center', 6);
          if (r.histo.length) txt('dernières : ' + r.histo.join(' · '), W8 / 2, 111, '#9fb3aa', 'center', 6);
          if ((t * 2 | 0) % 2) txt('ESPACE / ↑ / CLIC : PARTIR', W8 / 2, 134, '#ffffff', 'center', 8);
          txt('2e appui en l’air = double saut · ↓ plonger · Échap retour', W8 / 2, 168, '#9fb3aa', 'center', 6);
        } else if (etat === 'pause') {
          ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, W8, H8);
          txt('PAUSE', W8 / 2, 84, '#ffffff', 'center', 14); txt('Échap : reprendre', W8 / 2, 102, '#9fb3aa', 'center', 7);
        } else if (etat === 'mort' && J.mort > 0.5) {
          ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 34, W8, 104);
          txt('FIN DE COURSE', W8 / 2, 58, '#ff5d5d', 'center', 13);
          txt(m() + ' m', W8 / 2, 78, '#ffffff', 'center', 11);
          txt(nouveauRecord ? '★ NOUVEAU RECORD ★' : 'record : ' + r.best + ' m', W8 / 2, 96, nouveauRecord ? '#b6ff3b' : '#9fb3aa', 'center', 9);
          if ((t * 2 | 0) % 2) txt('ESPACE : REJOUER · ÉCHAP : CARTE', W8 / 2, 122, '#ffffff', 'center', 7);
        }
      }

      /* ---------- boucle ---------- */
      function boucle(now) {
        if (finie || !PF.on) return;
        raf = requestAnimationFrame(boucle);
        let dt = Math.min(0.05, (now - last) / 1000); last = now;
        const gp = PF.manette();
        if (gp.pressed.saut || gp.pressed.pouvoir || gp.pressed.ok) sauter();
        if (gp.pressed.b && etat === 'jeu' && !J.sol) J.plonge = true;
        if (gp.pressed.pause) { if (etat === 'jeu' || etat === 'pause') pause(); else quitter(); }
        if (etat !== 'pause') { t += dt; monde.secousse = Math.max(0, monde.secousse - dt); while (dt > 0) { const h = Math.min(dt, 1 / 120); pas(h, gp); dt -= h; } }
        dessiner();
      }
      raf = requestAnimationFrame(boucle);
      /* Aide au test : simuler(secondes, pilote) joue une course sans écran ni son ni sauvegarde.
         pilote({ J, monde, R8, wx }) renvoie 'saut' (appui), 'tenir' (maintenu) ou rien. Renvoie { m, cause }. */
      const simuler = (s, pilote) => {
        const son = PF.son, r0 = JSON.stringify(records()), ecr = PF.ecrire; PF.son = () => { }; PF.ecrire = () => { };
        nouvelle(); etat = 'jeu'; let k = 0, cause = 'temps';
        const gp = { g: {} };
        for (; k < s * 120 && etat === 'jeu'; k++) { t += 1 / 120; const a = pilote({ J, monde, R8, wx: monde.d + J.x }); gp.g.saut = a === 'tenir'; if (a === 'saut') sauter(); pas(1 / 120, gp); }
        if (etat === 'mort') { const wx = monde.d + J.x; cause = (monde.objs.filter(o2 => o2.x < wx + 30 && o2.x + (o2.w || 0) > wx - 30).map(o2 => o2.type).join('+') || '?') + (J.y > H8 ? ' (chute)' : ''); }
        const res = { m: m(), cause, v: Math.round(monde.v) };
        Object.assign(records(), JSON.parse(r0)); PF.son = son; PF.ecrire = ecr; etat = 'titre'; nouvelle();
        return res;
      };
      PF._infini = () => ({ etat, J, monde, records: records(), sauter, R8, simuler }); // aide au test
      return { quitter };
    }
  };

  /* Le petit écran qui vole au-dessus de la carte (SVG inséré par ecrans.js) : il affiche le record. */
  PF.ecranVolantSVG = () => {
    const r = records();
    return `<g class="cf-volant" transform="translate(560 120)" role="button" aria-label="Course sans fin, record ${r.best} m">
      <g class="cf-volant-bob">
        <path d="M-34 -30 L-46 -38 M34 -30 L46 -38" stroke="#9fb3aa" stroke-width="2"/>
        <rect class="cf-volant-helice" x="-58" y="-41" width="24" height="3" rx="1.5" fill="#dbe7e1"/><rect class="cf-volant-helice" x="34" y="-41" width="24" height="3" rx="1.5" fill="#dbe7e1"/>
        <rect x="-38" y="-30" width="76" height="52" rx="6" fill="#26332f" stroke="#9fb3aa" stroke-width="2"/>
        <rect x="-32" y="-24" width="64" height="36" fill="#0d2a1e"/>
        <rect x="-32" y="6" width="64" height="6" fill="#2f6b5e"/>
        <g fill="#dbe7e1"><rect x="-22" y="-6" width="8" height="8"/><rect x="-20" y="-4" width="2" height="2" fill="#46e0a0"/><rect x="-17" y="-4" width="2" height="2" fill="#46e0a0"/></g>
        <path d="M6 6 l4 -7 l4 7z M14 6 l4 -7 l4 7z" fill="#ffd9a0"/>
        <text x="0" y="-12" text-anchor="middle" class="cf-volant-tx">${r.best ? 'REC ' + r.best + ' m' : '∞'}</text>
        <rect x="-10" y="22" width="20" height="4" fill="#4d6158"/>
      </g>
    </g>`;
  };
})(window.F);
