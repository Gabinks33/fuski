/* Fuski · vol (jalon J2) : décollage, étages, orbite de Garock, pose du booster, retour de Muski au sol.
   Physique 2D simplifiée : la masse baisse avec l'ergol, traînée = densité × vitesse², gravité allégée par la vitesse horizontale. */
(function (F) {
  const G0 = 9.81;
  const RG = 400000;                 // rayon « de jeu » de Garock : vitesse orbitale = √(g·R)
  const VORB = Math.sqrt(G0 * RG);     // ≈ 1 981 m/s
  const ATM_H = 5000;                 // hauteur d'échelle de l'atmosphère
  const ORB_ALT = 20000;              // au-dessus, on est quasiment sorti de l'air
  const U = 0.2;                      // mètres par unité de dessin des pièces
  let PAD = 30;                       // demi-largeur du pas de tir (m)
  const CHUTE_CDA = 150, CHUTE_VMAX = 260, CHUTE_ALT = 5000;
  let DRAG_K = 0.04;
  F.VORB = VORB; F.ORB_ALT = ORB_ALT;
  F.setDragK = k => { DRAG_K = k; }; // réglage pendant les essais
  let AMP = 1;                        // relief : 1 sur Garock, plus accidenté sur Opaline

  /* ---------- Véhicule ---------- */
  const mkStage = keys => {
    const P = keys.map(k => F.partEff(k));
    // turbopompe magnétique (Mk IV) : +20 % de poussée pour tout l'étage
    const eng = P.filter(p => p.th), th = eng.reduce((a, p) => a + p.th, 0) * 1000 * (eng.length && P.some(p => p.k === 'turbo') ? 1.2 : 1);
    const isp = th ? th / eng.reduce((a, p) => a + p.th * 1000 / p.isp, 0) : 0;
    const fuel = P.reduce((a, p) => a + (p.f || 0), 0) * 1000;
    return { keys, dry: P.reduce((a, p) => a + p.m, 0) * 1000, fuel, fuel0: fuel, th, isp, h: P.reduce((a, p) => a + p.h, 0) * U, w: Math.max(...P.map(p => p.w)) * U };
  };
  F.mkStages = stack => {
    const st = [[]];
    stack.forEach(k => { st[st.length - 1].push(k); if (F.PARTS[k].k === 'decoupleur') st.push([]); });
    if (!st[st.length - 1].length) st.pop();
    return st.map(mkStage);
  };
  const mass = v => v.stages.reduce((a, s) => a + s.dry + s.fuel, 0);
  const keysOf = v => v.stages.flatMap(s => s.keys);
  const hasLegs = v => v.stages[0] && v.stages[0].keys.some(k => k === 'pieds' || k === 'piedsAm'); // pieds amortis (Mk III) aussi
  const hasAmort = v => v.stages[0] && v.stages[0].keys.includes('piedsAm');
  const hasGyro = v => keysOf(v).includes('gyro');
  const nChutes = v => keysOf(v).filter(k => k === 'parachute').length;
  const hasFins = v => keysOf(v).some(k => F.PARTS[k].k === 'ailerons'); // ailerons ou ailerons orientables (Mk II)
  const hasOrFins = v => keysOf(v).includes('ailOr');
  const height = v => v.stages.reduce((a, s) => a + s.h, 0);
  const width = v => Math.max(...v.stages.map(s => s.w));
  const thrustMax = v => (v.stages[0] && v.stages[0].fuel > 0 ? v.stages[0].th * (v.cap || 1) : 0);
  F.dvLeft = v => {
    let dv = 0, above = 0;
    for (let i = v.stages.length - 1; i >= 0; i--) {
      const s = v.stages[i], m0 = above + s.dry + s.fuel, mf = m0 - s.fuel;
      if (s.th && s.fuel > 0) dv += s.isp * G0 * Math.log(m0 / mf);
      above = m0;
    }
    return dv;
  };
  const newVehicle = (stages, o) => Object.assign({ stages, x: 0, y: 0, vx: 0, vy: 0, a: 0, w: 0, thr: 0, legs: 0, legT: 0, chute: 0, ground: true }, o);
  /* Trajectoire idéale (retours de test 3) : pilote automatique plein gaz qui suit l'inclinaison conseillée
     et largue les étages vides. Sert à dessiner le couloir d'anneaux et à placer les ballons-sondes. */
  const tiltAt = y => Math.max(0, Math.min(83, (y - 500) / 14500 * 83));
  F.idealPath = src => {
    const v = newVehicle(src.map(s => Object.assign({}, s))), env = { stab: true, rnd: () => 0.5, wind: 0, g: G0 }, pts = [];
    let t = 0;
    for (let i = 0; i < 45000; i++) {
      if (v.stages[0] && v.stages[0].fuel <= 0 && v.stages.length > 1) v.stages.shift();
      v.a = tiltAt(v.y) * Math.PI / 180; v.w = 0;
      const r = F.flightStep(v, 0.02, { full: true, thr: 0, rot: 0 }, env); t += 0.02;
      if (i % 25 === 0) pts.push([v.x, v.y, t]);
      if (r === 'contact') break;
      if (v.y >= ORB_ALT && v.vx >= VORB) { pts.push([v.x, v.y, t]); return { pts, ok: true, t, dv: F.dvLeft(v) }; }
      if (!v.stages.some(s => s.th && s.fuel > 0) && v.vy < 0) break;
    }
    return { pts, ok: false, t };
  };

  /* Relief : plat autour du pas de tir, collines au-delà. */
  F.groundAt = x => {
    const d = Math.abs(x);
    const hill = AMP * (18 * Math.sin(x / 140 + 0.7) + 9 * Math.sin(x / 53 + 2.1) + 4 * Math.sin(x / 19));
    if (d <= PAD + 10) return 0;
    if (d < PAD + 90) { const t = (d - PAD - 10) / 80, s = t * t * (3 - 2 * t); return hill * s; }
    return hill;
  };

  /* Un pas de physique. inp = { thr: -1/0/1, cut, full, rot: -1/0/1 }. Renvoie 'contact' au toucher du sol. */
  F.flightStep = function (v, dt, inp, env) {
    if (inp.set != null) v.thr = Math.max(0, Math.min(1, inp.set)); // pilote : puissance réglée × Espace (ou gaz bloqués)
    else if (inp.cut) v.thr = 0; else if (inp.full) v.thr = 1; else v.thr = Math.max(0, Math.min(1, v.thr + inp.thr * 1.1 * dt));
    const st = v.stages[0], m = mass(v);
    let Fz = 0;
    if (st && st.fuel > 0 && st.th) {
      Fz = st.th * v.thr * (v.cap || 1); // cap : poussée limitée (rallumage du booster sur un seul moteur)
      st.fuel = Math.max(0, st.fuel - Fz / (st.isp * G0) * dt);
    }
    const alt = Math.max(0, v.y), rho = (env.rho0 ?? 1.2) * Math.exp(-alt / ATM_H);
    const sp = Math.hypot(v.vx, v.vy), q = 0.5 * rho * sp * sp * Math.min(1, env.aero ?? 1); // pas d’air effectif en orbite de rentrée
    // rotation : commande, stabilisateur, et instabilité dans l'air sans ailerons
    if (!v.ground) {
      // retours de test 4 : la fusée a de l'inertie (plus elle est longue et lourde, plus elle tourne lentement),
      // le moteur allumé aide à pivoter (tuyère orientable), et l'air résiste quand le nez s'écarte de la trajectoire
      const hh = height(v), inert = Math.max(0.35, Math.min(1.15, 34 / Math.max(20, hh) * Math.sqrt(4000 / Math.max(1500, m))));
      // ailerons orientables (Mk II) : ils tournent avec la fusée tant qu'il y a de l'air → rotation 30 % plus vive
      const orF = hasOrFins(v) ? 1 + 0.3 * Math.min(1, q / 3000) : 1;
      const auth = inert * (0.55 + 0.75 * (Fz > 0 ? v.thr : 0)) * orF;
      // gyroscope (Mk III) : rotation deux fois plus fine, et sous 200 m l'assiette se tient seule à 0° pour la pose
      const gy = hasGyro(v);
      if (inp.rot) v.w += inp.rot * 0.8 * auth * dt * (gy ? 0.5 : 1);
      else if (env.stab) {
        v.w -= v.w * Math.min(1, dt * 3.2 * auth * (gy ? 2 : 1));
        if (gy && v.y - F.groundAt(v.x) < 200 && v.vy <= 0) v.w += (-v.a * 2.2 - v.w * 1.6) * Math.min(1, dt * 2);
      }
      v.w -= v.w * Math.min(1, dt * 0.35); // frottement interne : pas de toupie infinie
      if (sp > 25 && q > 300) { // girouette : le nez revient dans l'axe du vent relatif (ou queue au vent en descente moteur en avant)
        let al = Math.atan2(v.vx, v.vy) - v.a; al = Math.atan2(Math.sin(al), Math.cos(al));
        const back = Math.abs(al) > Math.PI / 2; if (back) al = Math.atan2(Math.sin(al - Math.PI), Math.cos(al - Math.PI));
        v.w += Math.sin(al) * Math.min(3, q / 6000) * (hasFins(v) ? 1.2 : 0.8) * (back ? 0.6 : 1) * inert * dt;
      }
      if (hasFins(v)) v.w -= v.w * Math.min(1, dt * q / (orF > 1 ? 9000 : 15000)); // orientables : plus de vrille, même penché fort
      else if (q > 2000) v.w += (env.rnd() - 0.5) * Math.min(3, q / 12000) * dt * 6;
      const wMax = 0.3 + 0.45 * inert;
      v.w = Math.max(-wMax, Math.min(wMax, v.w));
      v.a += v.w * dt; v.a = Math.atan2(Math.sin(v.a), Math.cos(v.a)); // angle toujours entre −180° et 180°
    }
    let ax = Math.sin(v.a) * Fz / m, ay = Math.cos(v.a) * Fz / m;
    // traînée (coiffe : meilleure pénétration ; parachute ouvert : énorme)
    const top = keysOf(v), cd = top[top.length - 1] === 'coiffe' ? 0.35 : 0.75;
    let cda = cd * DRAG_K * Math.PI * (width(v) / 2) ** 2 * (env.aero || 1); // aero : aérofreinage de rentrée (retours de test 4) // fusées de jeu très légères : traînée réduite
    if (v.chute === 1) cda += CHUTE_CDA * nChutes(v);
    if (sp > 0.01) { const D = q * cda / m; ax -= D * v.vx / sp; ay -= D * v.vy / sp; }
    ay -= (env.g || G0) - v.vx * v.vx / (env.R || RG); // au-delà de la vitesse orbitale, la fusée s'éloigne du sol
    if (env.wind && alt < 3000) ax += (env.wind - v.vx) * (env.windK || 0.04 * rho / 1.2);
    v.vx += ax * dt; v.vy += ay * dt;
    if (v.ground) {
      if (v.vy <= 0) { v.vy = 0; v.vx = 0; return null; }
      v.ground = false;
    }
    v.x += v.vx * dt; v.y += v.vy * dt;
    v.legs += (v.legT - v.legs) * Math.min(1, dt * 2.5);
    // pieds du véhicule (coins du bas)
    const hw = hasLegs(v) && v.legs > 0.5 ? width(v) / 2 + 3.5 * v.legs : width(v) / 2;
    for (const s of [-1, 1]) {
      const px = v.x + s * hw * Math.cos(v.a), py = v.y - s * hw * Math.sin(v.a) - (hasLegs(v) ? 2.5 * v.legs : 0);
      if (py <= F.groundAt(px)) return 'contact';
    }
    return null;
  };

  /* Barème d'atterrissage (dossier : Parfait, Bon, Rude, Crash léger, Crash). */
  F.gradeLanding = (v) => {
    const vs = -v.vy, hs = Math.abs(v.vx), ang = Math.abs(v.a * 180 / Math.PI) % 360;
    const onPad = Math.abs(v.x) + width(v) / 2 <= PAD + 4;
    const legs = hasLegs(v) && v.legs > 0.9;
    const k = legs && hasAmort(v) ? 1.5 : 1, va = vs / k, ha = hs / k; // pieds amortis : une pose reste bonne jusqu'à 1,5 fois la vitesse
    let g;
    if (!legs) g = vs < 3 && ang < 10 ? 'Crash léger' : 'Crash';
    else if (vs < 2 && hs < 1 && ang < 3 && onPad) g = 'Parfait';
    else if (va < 4 && ha < 2 && ang < 8) g = 'Bon';
    else if (va < 7 && ha < 3 && ang < 15) g = 'Rude';
    else if (va < 10 && ang < 25) g = 'Crash léger';
    else g = 'Crash';
    const fuelLeft = v.stages.reduce((a, s) => a + s.fuel, 0);
    const score = g === 'Crash' ? 0 : Math.max(0, Math.min(1000, Math.round(1000 - vs * 70 - hs * 60 - ang * 14 - Math.min(400, Math.abs(v.x) * 3) + Math.min(150, fuelLeft / 20) - (onPad ? 0 : 150))));
    return { g, vs, hs, ang, onPad, legs, score };
  };

  /* ---------- Plein écran de vol ---------- */
  const $ = id => document.getElementById(id);
  const esc = F.esc, fr = F.fr;
  const FL = F.Flight = { on: false };
  const SAY = {
    ready: 'Maintiens Espace pour allumer (la molette règle la puissance). Une fois en l’air, penche doucement vers la droite.',
    asc0: 'On monte ! Tout droit d\'abord, puis penche vers la droite.',
    asc1: 'Couche-toi vers l\'horizontale : c\'est la vitesse de côté qui fait l\'orbite.',
    stage: 'Étage vide ? E pour le larguer !',
    orbit: 'Orbite ! On flotte. Enfin, je flotte. Toi tu es sur une chaise.',
    booster: 'Le booster revient sur un seul moteur. Ralentis-le, vise le pas de tir, pieds : G.',
    deorbit: 'En orbite, rien ne freine. Retourne la fusée queue en avant (←), puis freine avec Espace : la croix rouge montre où on va tomber. Amène-la sur le pas de tir.',
    descent: 'On rentre. Parachute (P) quand l\'air s\'épaissit, sous 260 m/s et 5 km.',
    legs: 'Les pieds ! Touche G.',
    brake: 'Freine ! Freine !',
    tilt: 'Redresse-toi.',
    fuel: 'On n\'a presque plus d\'ergol.',
    window: 'Allume quand Opaline passe dans le viseur. Pas avant, pas après.',
    opal: 'Pas d\'air ici : pas de parachute, tout au moteur. Le gisement est sous le repère violet.'
  };
  SAY.ocre = 'Un peu d\'air sur Ocre : parachute sous 3 km. Gare aux rafales, et la zone est étroite.';
  SAY.givre = 'Presque pas de gravité : on rebondit. Évite les geysers quand ils soufflent.';
  SAY.couloir = '↑ ↓ pour esquiver, ← → pour avancer ou reculer. Le voyant du hublot passe au rouge quand un rocher est tout près.';
  SAY.fronde = '↑ et ↓ règlent notre passage avant Colosse. Plus près, plus on tourne. Trop près, on tombe.';
  SAY.brasier = 'Air épais : parachute dès 6 km. Mais la coque chauffe ! Ne traîne pas, et ne fonce pas non plus.';
  SAY.colosse = 'Descends au ras du relief de nuages, sans le toucher. Plus on est près, plus l’écope aspire.';

  /* opt.dest : 'garock' (aller-retour) ou un monde de F.CONQ (orbite, navigation, voyage) ; opt.land : atterrissage de la capsule arrivée. */
  FL.open = function (S, done, opt) {
    const wmus = d => (d === "arche" ? "colosse" : d); // musique propre à chaque monde (retours de test 4)
    F.Sfx.music(opt && opt.land && S.mission ? wmus(S.mission.dest) : "vol");
    opt = opt || {};
    const land = !!opt.land;
    if (FL.on) return;
    if (land ? !(S.mission && S.mission.left <= 0) : (!S.rocket || S.rocket.ph !== 'pret')) return;
    const dest = land ? S.mission.dest : (opt.dest || 'garock');
    const Wd = F.CONQ[dest] || (dest === 'arche' ? F.ARCHE.dest : null), OP = Wd, L = land ? Wd.land : null;
    FL.on = true;
    let sd = (Date.now() % 100000) + 7;
    const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    let stages;
    if (land) {
      stages = S.mission.stages.map(s => { const st = mkStage(s.keys); st.fuel = st.fuel0 = Math.min(st.fuel0, s.fuel); return st; }); // la jauge part de ce qui reste après l'injection
    } else {
      const R = S.rocket;
      stages = F.mkStages(R.stack);
      FL.mk = F.rocketClass ? F.rocketClass(R.stack) : 1; // classe de la fusée, retenue pour la conquête
      // ergol réellement chargé (normalement plein)
      const tot = stages.reduce((a, s) => a + s.fuel, 0), ratio = tot ? Math.min(1, R.fuel / F.ERGOL_T * 1000 / tot) : 0;
      stages.forEach(s => { s.fuel *= ratio; s.fuel0 = s.fuel; });
    }
    AMP = land ? L.amp : 1; PAD = land ? L.pad : 30;
    const sp0 = land && L.spawn;
    let v = newVehicle(stages, land ? { x: sp0.x[0] + (sp0.x[1] - sp0.x[0]) * rnd(), y: sp0.y, vx: sp0.vx, vy: sp0.vy, a: sp0.a, ground: false } : {});
    // J2 libre : défauts de conception, qui se révèlent en vol
    v.stages.forEach(s => { const PP = s.keys.map(k => F.PARTS[k]), e = PP.findIndex(p => p.th); s.burnBelow = e > 0 && PP.slice(0, e).some(p => !['ailerons', 'pieds', 'turbo'].includes(p.k)); s.mix = new Set(PP.filter(p => p.th).map(p => p.fuel || 'ergol')).size > 1; s.thBase = s.th; s.burnT = 0; });
    const DEF = F.analyze(keysOf(v)).def, aboveNac = DEF.some(d => d.id === 'aboveNac'), dv0 = F.dvLeft(v);
    const env = land ? { stab: true, rnd, wind: 0, g: L.g, rho0: L.rho0, R: L.R, chuteAlt: L.chuteAlt, windK: L.gusts ? 0.05 : 0 } : { stab: true, rnd, wind: 0, g: G0 };
    const gl = env.g;
    const KIT = (Wd && Wd.kit) || 'kit', shield = keysOf(v).includes('bouclier'); // J7 : écope pour Colosse, bouclier thermique
    const sayLand = land ? (dest === 'opaline' ? SAY.opal : SAY[dest]) : '';
    const M = { keys0: keysOf(v).slice(), nParts: land ? 0 : keysOf(v).length, won: [], phase: land ? 'brief' : 'ready', t: 0, warp: 1, booster: null, boosterRes: null, landRes: null, orbit: false, orbitMiss: false, sci: 0, events: [], firstStage: true, paused: false, maxAlt: 0, sayT: 0, say: land ? sayLand : SAY.ready, stabOffAll: true, bounces: 0 };
    /* ---- Mission (retours de test 3) : couloir d'anneaux, ballons-sondes, objectifs bonus ---- */
    M.rings = []; M.balloons = []; M.bonus = []; M.stepDone = {}; M.debris = [];
    const ringR = alt => 70 + alt * 0.05;
    if (!land) {
      const P = F.idealPath(stages); M.path = P;
      const at = a => { const i = P.pts.findIndex(q => q[1] >= a); if (i < 1) return null; const q = P.pts[i], p0 = P.pts[i - 1]; return { x: q[0], y: q[1], ang: Math.atan2(q[0] - p0[0], q[1] - p0[1]) }; };
      [1500, 3500, 6000, 9000, 12000, 15000, 18000].forEach(a => { const q = at(a); if (q) M.rings.push({ x: q.x, y: q.y, ang: q.ang, r: ringR(q.y), got: false, miss: false }); });
      [[4500, 1], [10500, -1]].forEach(([a, sg]) => { const q = at(a); if (!q) return; const r = ringR(q.y) * 1.7 * (rnd() < 0.5 ? sg : -sg); M.balloons.push({ x: q.x + Math.cos(q.ang) * r, y: q.y - Math.sin(q.ang) * r, cr: ringR(q.y) * 0.8, got: false }); });
      const dv0p = F.dvLeft(v), ecoMin = Math.max(150, Math.round((dv0p - 3400) * 0.55 / 50) * 50);
      const POOL = [
        { id: 'anneaux', n: `Suivre le couloir : ${Math.ceil(M.rings.length * 0.7)} anneaux sur ${M.rings.length}`, ok: () => M.rings.filter(r => r.got).length >= Math.ceil(M.rings.length * 0.7), ok0: M.rings.length >= 3, gain: { tole: 15 }, story: 'Le couloir d’anneaux dessine la montée idéale : tout droit, puis on se couche doucement vers la droite.' },
        { id: 'ballons', n: `Ballons-sondes : récupérer les données (${M.balloons.length})`, ok: () => M.balloons.length && M.balloons.every(b => b.got), ok0: M.balloons.length === 2, gain: { fil: 15 }, story: 'Deux vieux ballons-sondes de l’Aube flottent encore. Frôle-les pour aspirer leurs données.' },
        { id: 'econome', n: `Économe : orbite avec ${fr(ecoMin)} m/s en réserve`, ok: () => M.orbit && (M.dvOrbit || 0) >= ecoMin, ok0: P.ok, gain: { lcuivre: 15 }, story: 'Chaque mètre par seconde gardé en orbite, c’est de l’ergol pour aller plus loin.' },
        { id: 'chrono', n: `Chrono : orbite en moins de ${fr(Math.ceil(P.t * 1.2))} s`, ok: () => M.orbit && M.tOrbit <= P.t * 1.2, ok0: P.ok, gain: { lfer: 20 }, story: 'Le centre de contrôle chronomètre : une montée franche, sans traîner.' },
        { id: 'precis', n: 'Pose précise : à moins de 10 m du centre', ok: () => M.landRes && !M.landRes.g.startsWith('Crash') && Math.abs(v.x) < 10, ok0: !Wd, gain: { tole: 20 }, story: 'Le pas de tir a une cible peinte au centre. Vise-la au retour.' },
        { id: 'doux', n: 'Pose douce : contact sous 1,5 m/s', ok: () => M.landRes && !M.landRes.g.startsWith('Crash') && M.landRes.vs < 1.5, ok0: !Wd && hasLegs(v), gain: { fil: 20 }, story: 'Muski a posé un œuf sur le tableau de bord. Il ne doit pas casser.' }
      ].filter(b => b.ok0);
      M.bonus = POOL; // retours de test 4 : critères cachés, le joueur ne voit que la « qualité du vol » à la fin
      M.firstFlight = !(S.stats.flights || 0); // le trait de la trajectoire idéale ne s’affiche qu’au premier vol
    }
    if (land && L.heat) M.heat = M.heatMax = L.heat.t0;
    if (land && Wd.skim) { M.skimView = true; M.sk = { h: 0.75, vh: 0, t: 0, fill: 0, rate: 0, suck: [], heat: 300, dv: 0, th: 0, gT: 3, pos: 1, tr: [] }; M.heatMax = 300; }
    const keys = {};
    const host = document.createElement('div');
    host.id = 'flight';
    host.innerHTML = `<canvas id="fl-cv"></canvas>
      <div class="fl-hud" id="fl-hud"></div>
      <div class="fl-top"><b id="fl-title">${land ? `ATTERRISSAGE · ${Wd.n.toUpperCase()} · ${Wd.zone.toUpperCase()}` : Wd ? `LANCEMENT · CAP SUR ${Wd.n.toUpperCase()}` : 'LANCEMENT · ORBITE DE GAROCK'}</b><div class="fl-say" id="fl-say"></div></div>
      <div class="fl-keys" id="fl-keys"><b>Commandes</b><span>Espace</span>Moteur (maintenir)<span>Molette · ↑ ↓</span>Puissance<span>Z · Maj · X</span>Gaz bloqués · plein · couper<span>← → / Q D</span>Tourner<span>E</span>Larguer l'étage<span>G · P</span>Pieds · parachute<span>T</span>Stabilisateur${land ? '' : `<span>O</span>Vol automatique${keysOf(v).includes('ordi') ? '' : ' (avec l’ordinateur de bord)'}`}<span>Échap</span>Pause</div>
      <div class="fl-touch" id="fl-touch">${[['ArrowLeft', '◀'], ['ArrowRight', '▶'], ['ArrowDown', '−'], ['ArrowUp', '+'], [' ', 'Feu'], ['e', 'Étage'], ['g', 'Pieds'], ['p', 'Para']].filter(([k]) => !(land && !L.rho0 && k === 'p')).map(([k, l]) => `<button type="button" data-key="${k}">${l}</button>`).join('')}</div>
      <div class="fl-obj" id="fl-obj"></div><button class="fl-sd" id="fl-sd" type="button" aria-label="Capot rouge"><i></i></button>
      <div class="fl-ov" id="fl-ov" hidden></div>`;
    document.body.appendChild(host);
    const cv = $('fl-cv'), ctx = F.beau ? F.B.ctx(cv.getContext('2d')) : cv.getContext('2d'), B = F.B; if (F.beau) F.chargeArt2();
    let W = 0, H = 0, dpr = 1;
    const resize = () => { dpr = F.Qualite.dpr(); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
    resize(); addEventListener('resize', resize);
    let zoom = 5, camX = 0, camY = 20;
    const parts = [];
    const STARS = Array.from({ length: 160 }, () => [rnd(), rnd(), rnd() * 1.3 + 0.3]);

    const say = (t, force) => { if (force || M.sayT <= 0) { if (force && t !== M.say && F.Sfx.babble) { F.Sfx.babble(t, 'muski', 3); F.talkFx('#fl-say'); } M.say = t; M.sayT = force ? 3 : 1.2; } };
    const event = (t, cls) => M.events.push([t, cls || '']);

    /* ---- commandes ---- */
    const norm = k => (k.length === 1 ? k.toLowerCase() : k);
    const press = k => {
      if (M.phase === 'station') { if (F.STATION.active) F.STATION.active.key(k); return; }
      if (M.phase === 'deploy') return; // forage et antenne lisent les touches maintenues
      if (M.phase === 'recine') { if ([' ', 'Enter', 'Escape'].includes(k) && M.rc) M.rc.t = Math.max(M.rc.t, RC_DUR - 0.05); return; }
      if (M.phase === 'end' || M.phase === 'orbit') return;
      if (M.phase === 'window') { if (k === ' ') fireWindow(); return; }
      if (NAVP.includes(M.phase)) { if (k === 'Escape') { M.paused = !M.paused; showPause(); } else if (!M.paused && NAVG[M.phase] && NAVG[M.phase].key) NAVG[M.phase].key(k); return; }
      if (M.phase === 'skim') { if (k === ' ') skimDrop(); return; }
      if (M.phase === 'navcard') return;
      if (M.phase === 'brief' || (M.phase === 'ready' && !$('fl-ov').hidden)) { if (k === 'Escape') close(false); return; }
      if (k === 'Escape') { if (M.phase === 'ready') return close(false); M.paused = !M.paused; showPause(); return; }
      if (M.paused) return;
      if (k === 'e' || k === 'Enter') stageSep();
      if (k === 'x') v.lock = false;
      if (['ArrowUp', 'z', 'w', 'Shift'].includes(k)) v.lock = true;
      if (k === 'g') { if (hasLegs(v)) { v.legT = v.legT ? 0 : 1; F.Sfx.play('legs'); } else say('Pas de pieds sur cet étage.', true); }
      if (k === 'p') deployChute();
      // ordinateur de bord (Mk III) : pilote d'ascension, touche O (A tourne déjà la fusée)
      if (k === 'o' && !land) {
        if (!M.keys0 || !M.keys0.includes('ordi') || !v.stages.some(s => s.keys.includes('ordi'))) say('Pas d’ordinateur de bord à bord.', true);
        else if (M.phase === 'ready' || M.phase === 'ascent') {
          M.autoP = !M.autoP; F.Sfx.play('beep');
          say(M.autoP ? 'Pilote d’ascension : je suis l’inclinaison idéale et je coupe à l’orbite. Une touche de direction, et tu reprends la main.' : 'Pilote coupé : tu as la main.', true);
          if (M.autoP && M.phase === 'ready') { M.phase = 'ascent'; M.tLaunch = M.t; event('Décollage (pilote d’ascension).'); }
        }
      }
      if (k === 't') env.stab = !env.stab;
      if (M.phase === 'ready' && ['ArrowUp', 'z', 'w', 'Shift', ' '].includes(k)) { M.phase = 'ascent'; M.tLaunch = M.t; event('Décollage.'); say(SAY.asc0, true); }
    };
    const kd = e => {
      if (!FL.on) return;
      const k = norm(e.key);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Escape'].includes(k)) e.preventDefault();
      e.stopPropagation();
      if (!keys[k]) press(k);
      keys[k] = true;
    };
    const ku = e => { keys[norm(e.key)] = false; };
    addEventListener('keydown', kd, true); addEventListener('keyup', ku, true);
    const tb = $('fl-touch');
    tb.addEventListener('pointerdown', e => { const b = e.target.closest('[data-key]'); if (!b) return; e.preventDefault(); const k = b.dataset.key; if (!keys[k]) press(k); keys[k] = true; if (k === 'ArrowUp') keys.z = false; });
    const rel = e => { const b = e.target.closest('[data-key]'); if (b) keys[b.dataset.key] = false; };
    tb.addEventListener('pointerup', rel); tb.addEventListener('pointercancel', rel); tb.addEventListener('pointerleave', rel);
    // molette : règle la puissance du moteur par crans de 5 % (retours de test 4)
    host.addEventListener('wheel', e => { if (!FL.on || !v || M.phase === 'end') return; e.preventDefault(); if (v.set == null) v.set = 1; v.set = Math.max(0, Math.min(1, Math.round((v.set - Math.sign(e.deltaY) * 0.05) * 20) / 20)); }, { passive: false });
    const input = () => ({
      thr: ((keys.ArrowUp || keys.z || keys.w) ? 1 : 0) - ((keys.ArrowDown || keys.s) ? 1 : 0),
      cut: !!keys.x, full: !!keys.Shift,
      rot: ((keys.ArrowRight || keys.d) ? 1 : 0) - ((keys.ArrowLeft || keys.q || keys.a) ? 1 : 0)
    });

    function stageSep() {
      if (!['ascent', 'descent', 'booster'].includes(M.phase) || v.stages.length < 2 || M.phase === 'booster') return;
      const drop = v.stages.shift(); F.Sfx.play('stage'); M.shake = Math.max(M.shake || 0, 0.35);
      // retours de test 4 : vraie séparation. L'étage vide se détache, tourne et retombe ; la fusée repart du haut de la jonction.
      const ax = Math.sin(v.a), ay = Math.cos(v.a), jx = v.x + ax * drop.h, jy = v.y + ay * drop.h;
      M.debris.push({ stages: [drop], x: v.x, y: v.y, vx: v.vx - ax * 5, vy: v.vy - ay * 5, a: v.a, w: (rnd() < 0.5 ? -1 : 1) * (0.25 + rnd() * 0.35), thr: 0, legs: 0, chute: 0, t: 0 });
      v.x = jx; v.y = jy; v.vx += ax * 2; v.vy += ay * 2;
      M.sepFlash = { x: jx, y: jy, t: 0.4 };
      for (let i = 0; i < 22; i++) { const sg = i % 2 ? 1 : -1, sp2 = 6 + rnd() * 16; parts.push({ x: jx, y: jy, vx: v.vx + ay * sg * sp2 - ax * rnd() * 4, vy: v.vy - ax * sg * sp2 - ay * rnd() * 4, l: 1 + rnd() * 1.2, l0: 2.2, c: 'k', r: drop.w * 0.25, g: 1, pyro: 1 }); }
      for (let i = 0; i < 14; i++) parts.push({ x: jx, y: jy, vx: v.vx + (rnd() - 0.5) * 30, vy: v.vy + (rnd() - 0.5) * 30, l: 0.3 + rnd() * 0.3, c: 's' });
      if (M.firstStage && M.phase === 'ascent') {
        M.firstStage = false;
        M.booster = { stage: drop, x: v.x, y: v.y, vx: v.vx, vy: v.vy };
        event(`Séparation à ${fr(v.y / 1000, 1)} km. Ergol laissé dans le booster : ${fr(drop.fuel / 1000, 2)} t.`);
      } else event('Étage largué.');
      v.legs = 0; v.legT = 0;
      say(M.phase === 'ascent' ? 'Séparation ! Continue la montée.' : 'Étage largué.', true);
    }
    function deployChute() {
      if (land && !env.rho0) return say(`Pas d'air sur ${Wd.n} : un parachute ne sert à rien ici.`, true);
      if (!nChutes(v)) return say('Pas de parachute à bord.', true);
      if (v.chute) return;
      const sp = Math.hypot(v.vx, v.vy);
      if (v.y > (env.chuteAlt || CHUTE_ALT)) return say('Trop haut : il n\'y a pas assez d\'air.', true);
      if (sp > CHUTE_VMAX * (F.tk(S, 'chute') ? 1.31 : 1)) { v.chute = -1; event('Parachute arraché : trop vite.', 'bad'); return say('Le parachute s\'est arraché. Trop vite !', true); }
      v.chute = 1; F.Sfx.play('chute'); event('Parachute ouvert.'); say('Parachute ouvert !', true);
    }

    /* ---- déroulé ---- */
    function toOrbit() {
      M.orbit = true; M.phase = 'orbit'; M.dvOrbit = F.dvLeft(v); M.tOrbit = M.t - (M.tLaunch || 0); F.Sfx.play('orbit'); F.Sfx.engine(0, 0);
      const first = !(S.stats.orbits || 0);
      const sci = first ? 60 : 15; M.sci += sci;
      event(`Orbite de Garock atteinte. +${sci} science${first ? ' (première fois)' : ''}.`, 'good');
      overlay(`<div class="fl-card"><div class="stamp good">EN ORBITE</div><p>Altitude ${fr(v.y / 1000, 1)} km, vitesse ${fr(Math.hypot(v.vx, v.vy))} m/s.</p><p class="note">Muski : « ${esc(SAY.orbit)} »</p>
        <p>Il reste ${fr(F.dvLeft(v))} m/s de Δv ${Wd ? `pour partir vers ${Wd.n} (${Wd.nav === 'fronde' || Wd.nav === 'anneaux' ? `${fr(Wd.transfer)}, moins jusqu'à ${fr(SLING.Parfait)} si la fronde des anneaux est réussie` : `environ ${fr(Wd.transfer)}`}, ${dest === 'arche' ? 'puis le module voyage seul' : 'plus de quoi s’y poser'})` : 'pour la descente'}.</p>
        ${zeroNext() ? `<p class="note">Muski : « ${F.dvLeft(v) < 400 ? 'Il ne reste presque plus d’ergol pour rentrer… Attends. ' : ''}Tu entends ? Un signal, tout près. Quelqu’un appelle, là-haut. »</p>` : ''}
        <button class="btn" type="button" data-fl="next">${M.booster ? 'Ramener le booster' : Wd ? NAVN[Wd.nav] + ' vers ' + Wd.n : zeroNext() ? 'Suivre le signal' : 'Redescendre sur Garock'}</button></div>`);
    }
    /* Premier passage en orbite : la station de Zéro (retours de test 4). */
    const zeroNext = () => !Wd && !land && !S.zero && !!F.STATION;
    function startStation() {
      M.phase = 'station'; F.Sfx.engine(0, 0); objEl.hidden = true; say('Une station ! Quelqu’un y vit encore…', true);
      $('fl-title').textContent = 'STATION DE ZÉRO · ORBITE DE GAROCK';
      F.STATION.open($('fl-ov'), tries => {
        S.zero = { tries, t: Date.now() }; M.sci += 40;
        event('Station de Zéro : la radio est réparée (+40 science). Zéro reste là-haut et prête sa fusée de retour.', 'good');
        v = newVehicle(F.mkStages(F.STATION.ROCKET), { x: v.x, y: v.y, vx: v.vx, vy: 0, a: Math.PI / 2, ground: false });
        M.zeroRocket = true; $('fl-ov').hidden = true; startDescent();
        say('La fusée de Zéro ! Retourne-la, freine avec le premier étage, puis largue-le (E) quand il est vide.', true);
      }, n => F.Sfx.play(n));
    }
    const NAVN = { fenetre: 'Fenêtre de tir', couloir: 'Couloir d\'astéroïdes', fronde: 'Fronde de Colosse', anneaux: 'Anneaux de Colosse', tempete: 'Tempête solaire', amarrage: 'Amarrage' };
    /* Après le booster : retour sur Garock, ou navigation vers le monde visé. */
    function afterBooster() {
      if (M.mainV) { v = M.mainV; M.mainV = null; }
      if (Wd && M.orbit) return startNav();
      if (M.orbit && zeroNext()) return startStation();
      startDescent();
    }
    function inject(cost, g, detail) {
      burnDv(cost);
      M.inj = { g, cost }; M.voyage = true; F.Sfx.play('inject');
      event(`Injection vers ${Wd.n} : ${g} (${detail}, ${fr(cost)} m/s).${dest === "arche" ? "" : ` Il reste ${fr(F.dvLeft(v))} m/s pour se poser.`}`, "good");
      $('fl-ov').hidden = true;
      end();
    }
    /* ---- navigation : carte d'explication, puis couloir (Ocre) ou fronde (Givre) ---- */
    const HIT = F.tk(S, 'guidage') ? 100 : 150; // Δv perdu par choc dans le couloir
    const SLING = { Parfait: 1300, Bon: 800, Juste: 300 }; // Δv économisé par la fronde
    function navMin() { return NAVG[Wd.nav] ? NAVG[Wd.nav].min() : Wd.nav === 'fronde' ? Wd.transfer - SLING.Parfait : Wd.transfer; }
    function startNav() {
      env.wind = 0; v.thr = 0;
      F.Sfx.music(wmus(dest)); // la musique du monde visé commence avec le mini-jeu de trajet
      if (Wd.nav === 'fenetre') return startWindow();
      M.phase = 'navcard';
      const G = NAVG[Wd.nav];
      if (G) {
        const dv = F.dvLeft(v), low = dv < navMin();
        $('fl-title').textContent = G.title + Wd.n.toUpperCase();
        say(`${G.stamp.charAt(0) + G.stamp.slice(1).toLowerCase()} : lis bien la carte, ça dure un moment.`, true);
        return overlay(`<div class="fl-card"><div class="stamp">${G.stamp}</div><p>${G.card()}</p>
          <p id="fl-wmsg" class="note ${low ? 'bad' : ''}">Δv restant : ${fr(dv)} m/s.${low ? ` Trop peu pour ${Wd.n} : il en faudrait au moins ${fr(navMin())}.` : ''} Échap met en pause.</p>
          <button class="btn" type="button" data-fl="nav-go" ${low ? 'disabled' : ''}>${G.go}</button> <button class="btn g" type="button" data-fl="abort">Redescendre sur Garock</button></div>`);
      }
      const dv = F.dvLeft(v), low = dv < navMin();
      const co = Wd.nav === 'couloir';
      $('fl-title').textContent = (co ? 'COULOIR D\'ASTÉROÏDES · ' : 'FRONDE DE COLOSSE · ') + Wd.n.toUpperCase();
      say(co ? SAY.couloir : SAY.fronde, true);
      overlay(`<div class="fl-card"><div class="stamp">${co ? 'COULOIR' : 'FRONDE'}</div>
        <p>${co ? `Entre Garock et Ocre, une ceinture d'astéroïdes : une minute et demie, en trois zones (cailloux épars, murs de rochers, tempête de poussière). <b>↑ ↓</b> pour esquiver, <b>← →</b> pour avancer ou reculer. Le voyant du hublot vire au rouge quand un rocher est tout près. Au-delà de <b>${CO_MAXHIT} chocs</b>, la capsule est détruite. Quatre <b>boucliers</b> flottent sur le parcours : chacun encaisse un choc à ta place (deux au plus en réserve). Trois essais, sinon la fusée explose et on rentre sur Garock. Ensuite, l'injection : ${fr(Wd.transfer)} m/s.`
        : `Givre tourne autour de Colosse. On passe sous la géante pour qu'elle nous lance vers Givre. Avant d'arriver, <b>↑ et ↓</b> règlent la distance de passage. Plus près, plus Colosse nous fait tourner ; trop près, on tombe dedans. Il faut sortir dans l'axe de Givre (flèche). Bien visé, la fronde économise jusqu'à ${fr(SLING.Parfait)} m/s sur ${fr(Wd.transfer)}. Un raté ne coûte rien : on recommence.`}</p>
        <p id="fl-wmsg" class="note ${low ? 'bad' : ''}">Δv restant : ${fr(dv)} m/s.${low ? ` Trop peu pour ${Wd.n} : il en faudrait au moins ${fr(navMin())}.` : ''}</p>
        <button class="btn" type="button" data-fl="nav-go" ${low ? 'disabled' : ''}>${co ? 'Entrer dans le couloir' : 'Approcher de Colosse'}</button> <button class="btn g" type="button" data-fl="abort">Redescendre sur Garock</button></div>`);
    }
    // retours de test 6 : le panneau « Commandes » montre les touches du mini-jeu en cours, pas celles du vol
    const KEYS_NAV = {
      fenetre: [['Espace', 'Allumer le moteur'], ['Échap', 'Pause']],
      couloir: [['↑ ↓ · Z S', 'Esquiver'], ['← → · Q D', 'Avancer · reculer'], ['Échap', 'Pause']],
      anneaux: [['↑ · Z', 'Remonter'], ['← → · Q D', 'Vitesse'], ['Espace', 'Missile'], ['Échap', 'Pause']],
      tempete: [['← → · Q D', 'Tourner le bouclier'], ['Espace', 'Baisser · relever'], ['Échap', 'Pause']],
      amarrage: [['Espace', 'Accélérer'], ['Maj', 'Freiner'], ['A · E', 'Verrouiller l’amarrage (tourner)'], ['Z Q S D · flèches', 'Se décaler'], ['Échap', 'Pause']],
      skim: [['↑ · Z', 'Remonter'], ['Espace', 'Larguer le module'], ['Échap', 'Pause']],
      deploy: [['Espace', 'Pression de la foreuse'], ['Flèches · ZQSD', 'Orienter l’antenne']]
    };
    let keysDef = null;
    const setKeys = id => { const e = $('fl-keys'); if (!e) return; if (keysDef == null) keysDef = e.innerHTML; const L = KEYS_NAV[id]; e.innerHTML = L ? '<b>Commandes</b>' + L.map(([k, t]) => `<span>${k}</span>${t}`).join('') : keysDef; };
    function navGo() {
      // test V1 : avant l'amarrage, le commandant rappelle les trois commandes qui comptent (une fois par vol)
      if (Wd.nav === 'amarrage' && !M.cmdVu) {
        M.cmdVu = 1; setKeys(Wd.nav); F.Sfx.play('beep');
        return overlay(`<div class="fl-card fl-cmd"><div class="cmd-tete"><svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><rect width="64" height="64" rx="8" fill="#16211d"/><path d="M8 64c2-14 12-18 24-18s22 4 24 18z" fill="#2c4c66"/><path d="M26 46l6 7 6-7v-6H26z" fill="#e2b48c"/><circle cx="32" cy="30" r="12" fill="#e9c09a"/><path d="M18 24c1-9 8-13 14-13s13 4 14 13z" fill="#22394d"/><path d="M16 24h32l-3 4H19z" fill="#101b24"/><circle cx="32" cy="18" r="3" fill="#ffb547"/><path d="M27 38q5 3 10 0" stroke="#5a3a26" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="27.5" cy="31" r="1.5" fill="#22160f"/><circle cx="36.5" cy="31" r="1.5" fill="#22160f"/><path d="M14 54h8M14 58h8M42 54h8M42 58h8" stroke="#ffb547" stroke-width="2"/></svg><div><b>Commandant de l’Aube</b><small>Message enregistré · simulateur d’amarrage</small></div></div>
          <p>« Trois commandes à retenir, pilote : »</p>
          <dl class="cmd-keys"><dt>Espace</dt><dd>accélérer</dd><dt>Maj</dt><dd>freiner</dd><dt>A · E</dt><dd>tourner pour <b>verrouiller l’amarrage</b></dd></dl>
          <p class="note">Sans A et E, le port ne s’ouvre pas : aligne tes quatre verrous avec lui avant le contact. Les flèches servent à te recentrer.</p>
          <button class="btn" type="button" data-fl="nav-go">Bien reçu, j’y vais</button></div>`);
      }
      $('fl-ov').hidden = true; M.paused = false; M.shake = 0;
      setKeys(Wd.nav);
      if (Wd.nav === 'fenetre') return startWindow();
      if (NAVG[Wd.nav]) { M.phase = Wd.nav; M.zoneT = 0; return NAVG[Wd.nav].start(); }
      if (Wd.nav === 'couloir') startCouloir(); else startFronde();
    }
    /* Retours de test 6 : pour tous les mini-jeux de trajet, trois essais. Au troisième échec, la fusée explose
       et Muski rentre sur Garock en capsule de secours (fin du vol, comme un crash). */
    const NAV_TRIES = 3;
    function navFail(stamp, txt, retry) {
      M.phase = 'navcard'; M.navFails = (M.navFails || 0) + 1;
      const left = NAV_TRIES - M.navFails;
      if (left <= 0) {
        M.shake = 1.8; F.Sfx.play('boom'); F.Sfx.play('alarm');
        say('Trois fois, c’est trop. Je saute dans la fusée de secours !', true);
        // retours de test 7 : une petite fusée de secours ; la poser sur le pas de tir récupère 50 % des matériaux
        overlay(`<div class="fl-card fl-lost"><div class="stamp bad">FUSÉE DÉTRUITE</div><p>${esc(txt)}</p><p><b>Troisième échec :</b> la fusée n’a pas tenu et explose. Muski s’éjecte dans la petite fusée de secours.</p>
          <p class="note">Pose-la sur le pas de tir de Garock : tu récupères <b>50 % des matériaux</b> de la fusée perdue. Si elle s’écrase, seulement 20 %.</p>
          <button class="btn" type="button" data-fl="lost">Piloter la fusée de secours</button></div>`);
        return;
      }
      overlay(`<div class="fl-card"><div class="stamp bad">${esc(stamp)}</div><p>${esc(txt)}</p><p class="note"><b>Essai ${M.navFails} / ${NAV_TRIES} raté.</b> ${left > 1 ? `Encore ${left} essais` : 'Dernier essai'} : au troisième échec, la fusée explose et on rentre sur Garock. Δv restant : ${fr(F.dvLeft(v))} m/s.</p>
        ${retry !== false ? '<button class="btn" type="button" data-fl="nav-go">Réessayer</button> ' : ''}<button class="btn g" type="button" data-fl="abort">Redescendre sur Garock</button></div>`);
    }
    /* Couloir (retours de test 4) : 1 min 30 en trois zones, de moyen à difficile.
       0-30 s ceinture extérieure (cailloux épars), 30-60 s les murs (rangées avec une trouée), 60-90 s tempête de poussière
       (on voit moins loin, ça va plus vite). ↑↓ pour monter et descendre, ←→ pour avancer ou reculer un peu.
       Test 5 : quatre boucliers à attraper, capsule détruite au-delà de 5 chocs, deux essais. Plus de cercle rouge : un voyant de proximité. */
    const CO_MAXHIT = 5; // retours de test 5 : au-delà de 5 chocs, la capsule est détruite
    const CO_DUR = 90, CO_ZONES = [[0, 'CEINTURE EXTÉRIEURE'], [30, 'LES MURS'], [60, 'TEMPÊTE DE POUSSIÈRE']];
    function startCouloir() {
      M.phase = 'couloir';
      M.co = { t: 0, dur: CO_DUR, y: 0.5, vy: 0, x: 0.22, vx: 0, ast: [], ice: [], sh: 0, shT: [14, 33, 52, 72], hits: 0, spawn: 0, wall: 32, inv: 0, zone: -1, near: 0 };
    }
    function couloirRock(C, y, r, sp) {
      const sides = 7 + Math.floor(rnd() * 4);
      C.ast.push({ x: 1.12, y, r, sp, a: rnd() * 6, w: (rnd() - 0.5) * 2, sh: Array.from({ length: sides }, () => 0.75 + rnd() * 0.35), z: rnd() });
    }
    function couloirStep(dt) {
      const C = M.co, inp = input(), k = Math.min(1, C.t / C.dur);
      C.t += dt; C.inv = Math.max(0, C.inv - dt);
      const z = CO_ZONES.filter(q => C.t >= q[0]).length - 1;
      if (z !== C.zone) { C.zone = z; C.zoneT = 2.5; F.Sfx.play('beep'); say(['Ceinture extérieure. Des cailloux épars, on s’échauffe.', 'Des murs de rochers ! Cherche la trouée.', 'Tempête de poussière : on n’y voit presque rien. Courage, Ocre est juste derrière.'][z], true); }
      C.zoneT = Math.max(0, (C.zoneT || 0) - dt);
      C.vy += -inp.thr * 2.6 * dt; C.vy *= Math.pow(0.12, dt);
      C.y = Math.max(0.04, Math.min(0.96, C.y + C.vy * dt));
      C.vx += inp.rot * 0.9 * dt; C.vx *= Math.pow(0.1, dt);
      C.x = Math.max(0.12, Math.min(0.45, C.x + C.vx * dt));
      const spd = 0.26 + 0.2 * k; // le décor défile de plus en plus vite
      // cailloux épars (partout), plus serrés dans la tempête
      C.spawn -= dt;
      if (C.spawn <= 0 && C.t < C.dur - 2.5) {
        const base = z === 0 ? 0.42 - 0.12 * (C.t / 30) : z === 1 ? 0.75 : 0.2;
        C.spawn = base * (0.6 + rnd() * 0.8);
        couloirRock(C, rnd() < 0.35 ? C.y + (rnd() - 0.5) * 0.18 : rnd(), (z === 2 ? 0.018 : 0.025) + rnd() * (z === 2 ? 0.03 : 0.05), spd + rnd() * 0.18);
      }
      // les murs : une rangée de rochers avec une trouée qui se resserre
      if (z === 1 && C.t >= C.wall) {
        C.wall += 3.6 - 1.2 * ((C.t - 30) / 30);
        const gap = 0.2 - 0.07 * ((C.t - 30) / 30), gy = 0.12 + rnd() * 0.76;
        for (let y = 0.03; y < 1; y += 0.075) if (Math.abs(y - gy) > gap / 2 + 0.03) couloirRock(C, y + (rnd() - 0.5) * 0.02, 0.034 + rnd() * 0.012, spd);
      }
      // retours de test 5 : quatre boucliers seulement sur tout le parcours, toujours aux mêmes moments
      if (C.shT.length && C.t >= C.shT[0]) { C.shT.shift(); C.ice.push({ x: 1.1, y: 0.15 + rnd() * 0.7, sp: spd * 0.9, a: 0 }); }
      const asp = W / Math.max(1, H);
      for (const a of C.ast) { a.x -= a.sp * dt; a.a += a.w * dt; }
      for (const c of C.ice) { c.x -= c.sp * dt; c.a += dt * 2; }
      C.near = 0;
      for (let i = C.ast.length - 1; i >= 0; i--) {
        const a = C.ast[i];
        if (a.x < -0.15) { C.ast.splice(i, 1); continue; }
        const dx = (a.x - C.x) * asp, dy = a.y - C.y, dd = Math.hypot(dx, dy);
        if (a.x > C.x && dd < a.r + 0.12) C.near = Math.max(C.near, 1 - (dd - a.r) / 0.12);
        if (!C.inv && dd < a.r + 0.022) {
          C.inv = 0.7; C.ast.splice(i, 1); M.shake = 0.8;
          for (let q = 0; q < 30; q++) (C.fx = C.fx || []).push({ cx: C.x, cy: C.y, vx: (rnd() - 0.5) * 0.6, vy: (rnd() - 0.5) * 0.6, l: 0.5 + rnd() * 0.6, nav: 1, ice: C.sh ? 1 : 0 });
          if (C.sh) { C.sh--; F.Sfx.play('stage'); say(C.sh ? 'Le bouclier encaisse ! Il en reste un.' : 'Le bouclier a encaissé. Plus de bouclier !', true); continue; }
          C.hits++; F.Sfx.play('hit');
          event(`Choc dans le couloir (${C.hits} / ${CO_MAXHIT}).`, 'bad'); say(C.hits >= CO_MAXHIT ? 'La coque ne tiendra pas un choc de plus !' : 'Aïe ! Ça, c\'était un caillou.', true);
          if (C.hits > CO_MAXHIT) {
            M.shake = 1.4; F.Sfx.play('boom');

            return navFail('COQUE DÉTRUITE', `${C.hits} chocs : la coque n'a pas tenu. Muski recule et recommence la traversée.`, true);
          }
        }
      }
      for (let i = C.ice.length - 1; i >= 0; i--) {
        const c = C.ice[i];
        if (c.x < -0.1) { C.ice.splice(i, 1); continue; }
        if (Math.hypot((c.x - C.x) * asp, c.y - C.y) < 0.055) { C.ice.splice(i, 1); C.sh = Math.min(2, C.sh + 1); F.Sfx.play('ok'); say(`Bouclier attrapé ! (${C.sh} en réserve)`, true); for (let q = 0; q < 14; q++) (C.fx = C.fx || []).push({ cx: c.x, cy: c.y, vx: (rnd() - 0.5) * 0.4, vy: (rnd() - 0.5) * 0.4, l: 0.5, nav: 1, ice: 1 }); }
      }
      if (C.t >= C.dur) {
        const g = C.hits <= 1 ? 'Parfait' : C.hits <= 3 ? 'Bon' : 'Juste';

        inject(Wd.transfer, g, `${C.hits} choc${C.hits > 1 ? 's' : ''}`);
      }
    }
    /* Fronde : unités où Colosse a un rayon de 1 ; GM = 1, vitesse d'arrivée 1. Sortie visée : 50° au-dessus de l'axe. */
    const FR_TGT = 50, FR_RMIN = 1.08;
    function startFronde() {
      M.phase = 'fronde';
      M.fr = { x: -12, y: -(3.2 + rnd() * 0.8), vx: 1, vy: 0, rmin: 99, trail: [], done: false, peri: false };
    }
    function frondeAcc(x, y) { const r2 = x * x + y * y, r = Math.sqrt(r2); return [-x / (r2 * r), -y / (r2 * r)]; }
    function frondeStep(dt) {
      const P = M.fr, inp = input(), T = dt * 1.6;
      if (P.x < -4) P.y = Math.max(-5, Math.min(-1.2, P.y - inp.thr * 0.7 * T)); // réglage tant qu'on est loin
      for (let i = 0; i < 8; i++) {
        const h = T / 8, [ax, ay] = frondeAcc(P.x, P.y);
        if (P.x >= -4) { P.vx += ax * h; P.vy += ay * h; }
        P.x += P.vx * h; P.y += P.vy * h;
        const r = Math.hypot(P.x, P.y); P.rmin = Math.min(P.rmin, r);
        if (r < FR_RMIN) return navFail('TROP PRÈS', 'Colosse nous a presque avalés : Muski a rallumé à la dernière seconde et on repart en arrière. Passe un peu plus loin.', true);
      }
      P.trail.push([P.x, P.y]); if (P.trail.length > 400) P.trail.shift();
      if (Math.hypot(P.x, P.y) > 11 && P.x > -4) {
        const ang = Math.atan2(P.vy, P.vx) * 180 / Math.PI, err = Math.abs(ang - FR_TGT);
        if (err > 25) return navFail('RATÉ', `On sort à ${fr(ang)}°, Givre est à ${FR_TGT}° (écart ${fr(err)}°). ${ang < FR_TGT ? 'Passe plus près de Colosse.' : 'Passe plus loin de Colosse.'}`, true);
        const g = err < 4 ? 'Parfait' : err < 12 ? 'Bon' : 'Juste', cost = Wd.transfer - SLING[g];
        if (cost > F.dvLeft(v)) return navFail('PAS ASSEZ', `Fronde « ${g} », mais l'injection coûterait ${fr(cost)} m/s et il n'en reste que ${fr(F.dvLeft(v))}. Vise plus juste.`, true);
        inject(cost, g, `écart ${fr(err, 1)}°, fronde −${fr(SLING[g])} m/s`);
      }
    }
    /* ================= Mini-jeux longs (retours de test 4) : Givre, Brasier, l'Arche ================= */
    const NAVP = ['couloir', 'fronde', 'anneaux', 'tempete', 'amarrage'];
    const angD = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
    const rock = (x, y, r, o) => Object.assign({ x, y, r, a: rnd() * 6, w: (rnd() - 0.5) * 2, sh: Array.from({ length: 7 + Math.floor(rnd() * 4) }, () => 0.72 + rnd() * 0.38), z: rnd() }, o);
    const zoneSay = (Z, z, txt) => { Z.zone = z; Z.zoneT = 2.6; F.Sfx.play('beep'); say(txt, true); };
    const NAVG = {};

    /* ---- Givre : les anneaux de glace de Colosse (1 min 45). Vue de côté, on file vers la droite au ras des anneaux.
       Colosse attire vers le bas : ↑ pousse vers le haut, ↓ plonge, ← → ralentissent ou accélèrent.
       Rester dans le couloir de la fronde (bande verte) donne de l'élan : c'est lui qui fait économiser du Δv.
       Les blocs de glace des anneaux coûtent du Δv ; les éclats brillants rapportent de la glace. ---- */
    const AN_HIT_PCT = 1.5, AN_MAX = 20, AN_DUR = 105, AN_ZONES = [[0, 'ANNEAU F · APPROCHE'], [25, 'ANNEAU B'], [60, 'DIVISION DE CASSINI'], [88, 'SORTIE DE FRONDE']];
    function anCorr(t) {
      const c = t < 25 ? 0.45 + 0.1 * Math.sin(t * 0.25)
        : t < 60 ? 0.55 + 0.12 * Math.sin((t - 25) * 0.32) + 0.05 * Math.sin(t * 0.9)
        : t < 88 ? 0.62 + 0.1 * Math.sin((t - 60) * 0.45)
        : 0.62 - 0.3 * Math.min(1, (t - 88) / 14);
      const hw = t < 25 ? 0.12 : t < 60 ? 0.1 - 0.02 * ((t - 25) / 35) : t < 88 ? 0.08 : 0.085;
      return [c, hw];
    }
    NAVG.anneaux = {
      title: 'ANNEAUX DE COLOSSE · ', stamp: 'ANNEAUX', go: 'Plonger vers les anneaux', min: () => Wd.transfer - SLING.Parfait,
      card: () => `Pour Givre, on se sert de Colosse comme d'une fronde, en filant au ras de ses anneaux : 1 min 45 en quatre zones. Colosse attire vers le bas : <b>↑</b> pousse vers le haut, <b>↓</b> plonge, <b>← →</b> ralentissent ou accélèrent. Reste dans le <b>couloir vert</b>. La jauge de <b>dérive</b> monte quand tu en sors, et de ${fr(AN_HIT_PCT, 1)} % à chaque roche touchée : à ${AN_MAX} %, la capsule casse. Trois <b>missiles</b> flottent sur le parcours (deux au plus à bord) : <b>Espace</b> en tire un, il pulvérise la roche devant toi. Moins de dérive, plus d'élan : jusqu'à ${fr(SLING.Parfait)} m/s de moins sur ${fr(Wd.transfer)}.`,
      start() { M.an = { t: 0, dur: AN_DUR, x: 0.24, y: 0.45, vy: 0, sp: 1, out: 0, blk: [], ice: [], mis: 0, shots: [], misT: [18, 50, 78], hits: 0, spawn: 1, wall: 61, inv: 0, zone: -1, fx: [], scroll: 0, inC: true }; },
      drift: C => C.out / C.dur * 100 + C.hits * AN_HIT_PCT,
      key(k) {
        const C = M.an; if (k !== ' ' || !C) return;
        if (!C.mis) { F.Sfx.play('deny'); say('Plus de missile ! Attrape ceux qui flottent.', true); return; }
        C.mis--; C.shots.push({ x: C.x + 0.03, y: C.y }); F.Sfx.play('stage'); say(C.mis ? 'Missile parti ! Il en reste un.' : 'Missile parti !', true);
      },
      step(dt) {
        const C = M.an, inp = input();
        C.t += dt; C.inv = Math.max(0, C.inv - dt); C.zoneT = Math.max(0, (C.zoneT || 0) - dt);
        const z = AN_ZONES.filter(q => C.t >= q[0]).length - 1;
        if (z !== C.zone) zoneSay(C, z, ['Voilà l’anneau F. Reste dans le couloir vert, Colosse fait le reste.', 'Anneau B : c’est plein de roches. Elles dérivent, regarde bien.', 'La division de Cassini : des murs de glace avec une trouée qui glisse !', 'Sortie de fronde ! Remonte, le couloir grimpe.'][z]);
        C.sp = Math.max(0.75, Math.min(1.35, C.sp + inp.rot * 0.45 * dt));
        const G = 0.17 / C.sp * Math.min(1, 0.3 + C.t / 6); // gravité de Colosse (douce au début)
        C.vy += (G - (inp.thr > 0 ? 0.8 : 0) + (inp.thr < 0 ? 0.4 : 0)) * dt; C.vy *= Math.pow(0.3, dt);
        C.y = Math.max(0.03, C.y + C.vy * dt);
        C.th = inp.thr;
        const hit = (why, txt) => {
          C.hits++; C.inv = 0.8; M.shake = 0.8; F.Sfx.play('hit');
          event(`${why} : +${fr(AN_HIT_PCT, 1)} % de dérive.`, 'bad'); say(txt, true);
        };
        if (C.y > 0.95) { C.y = 0.95; C.vy = -0.45; hit('Frôlé l’atmosphère de Colosse', 'Trop bas ! Muski rallume à fond. Garde un doigt sur ↑.'); }
        const spd = (0.24 + 0.08 * Math.min(1, C.t / 60)) * C.sp; C.scroll += spd * dt; C.spd = spd;
        const [cc, hw] = anCorr(C.t); C.inC = Math.abs(C.y - cc) < hw;
        if (!C.inC) C.out += dt;
        // roches des anneaux
        C.spawn -= dt;
        if (C.spawn <= 0 && C.t < C.dur - 2) {
          C.spawn = (z === 0 ? 1.0 : z === 1 ? 0.66 - 0.2 * ((C.t - 25) / 35) : z === 2 ? 1.1 : 0.62) * (0.6 + rnd() * 0.8);
          const ry = z === 1 && rnd() < 0.35 ? cc + (rnd() - 0.5) * 0.3 : 0.05 + rnd() * 0.9;
          C.blk.push(rock(1.1, ry, 0.018 + rnd() * (z === 1 ? 0.03 : 0.026), { vy: (rnd() - 0.5) * (z === 1 ? 0.07 : 0.04), k: 1 + rnd() * 0.3 }));
        }
        // division de Cassini : une colonne de glace dont la trouée glisse
        if (z === 2 && C.t >= C.wall) {
          C.wall += 3.4 - 1 * ((C.t - 60) / 28);
          const gy = Math.max(0.15, Math.min(0.85, cc + (rnd() - 0.5) * 0.24)), gap = 0.2 - 0.05 * ((C.t - 60) / 28), dv = (rnd() < 0.5 ? -1 : 1) * (0.02 + 0.035 * ((C.t - 60) / 28));
          for (let y = -0.2; y < 1.2; y += 0.07) if (Math.abs(y - gy) > gap / 2 + 0.025) C.blk.push(rock(1.12, y, 0.03 + rnd() * 0.012, { vy: dv, k: 1, wall: 1 }));
        }
        // trois missiles à ramasser, toujours aux mêmes moments, dans le couloir
        if (C.misT.length && C.t >= C.misT[0]) { C.misT.shift(); C.ice.push({ x: 1.1, y: Math.max(0.08, Math.min(0.9, cc)), a: 0 }); }
        const asp = W / Math.max(1, H);
        for (const b of C.blk) { b.x -= spd * b.k * dt; b.y += b.vy * dt; b.a += b.w * dt; }
        for (const c of C.ice) { c.x -= spd * dt; c.a += dt * 2; }
        // missiles tirés : ils filent droit et pulvérisent la première roche rencontrée
        for (let i = C.shots.length - 1; i >= 0; i--) {
          const s = C.shots[i]; s.x += 1.1 * dt;
          if (s.x > 1.15) { C.shots.splice(i, 1); continue; }
          const j = C.blk.findIndex(b => Math.hypot((b.x - s.x) * asp, b.y - s.y) < b.r + 0.025);
          if (j >= 0) { const b = C.blk[j]; C.blk.splice(j, 1); C.shots.splice(i, 1); F.Sfx.play('boom'); for (let q = 0; q < 30; q++) C.fx.push({ cx: b.x, cy: b.y, vx: (rnd() - 0.5) * 0.7, vy: (rnd() - 0.5) * 0.7, l: 0.5 + rnd() * 0.5, boom: 1 }); }
        }
        for (let i = C.blk.length - 1; i >= 0; i--) {
          const b = C.blk[i];
          if (b.x < -0.15) { C.blk.splice(i, 1); continue; }
          if (!C.inv && Math.hypot((b.x - C.x) * asp, b.y - C.y) < b.r + 0.02) {
            C.blk.splice(i, 1); C.vy += (rnd() - 0.5) * 0.3; C.sp = Math.max(0.75, C.sp - 0.15);
            for (let q = 0; q < 26; q++) C.fx.push({ cx: C.x, cy: C.y, vx: (rnd() - 0.5) * 0.6, vy: (rnd() - 0.5) * 0.6, l: 0.5 + rnd() * 0.6, ice: 1 });
            hit('Roche des anneaux', 'Une roche ! La capsule encaisse.');
          }
        }
        for (let i = C.ice.length - 1; i >= 0; i--) {
          const c = C.ice[i];
          if (c.x < -0.1) { C.ice.splice(i, 1); continue; }
          if (Math.hypot((c.x - C.x) * asp, c.y - C.y) < 0.055) { C.ice.splice(i, 1); if (C.mis < 2) { C.mis++; F.Sfx.play('ok'); say(`Missile à bord (${C.mis} / 2) ! Espace pour tirer.`, true); } else say('Soute pleine : deux missiles, pas un de plus.', true); }
        }
        const dr = this.drift(C);
        if (dr >= AN_MAX) { M.shake = 1.4; F.Sfx.play('boom'); return navFail('CAPSULE CASSÉE', `Dérive de ${fr(dr)} % : trop longtemps hors du couloir ou trop de roches. La capsule n'a pas tenu ; Muski repart du début des anneaux.`, true); }
        if (C.t >= C.dur) {
          const g = dr < 7 ? 'Parfait' : dr < 14 ? 'Bon' : 'Juste', cost = Wd.transfer - SLING[g];
          if (cost > F.dvLeft(v)) return navFail('PAS ASSEZ', `Fronde « ${g} », mais l'injection coûterait ${fr(cost)} m/s et il n'en reste que ${fr(F.dvLeft(v))}.`, true);
          inject(cost, g, `dérive ${fr(dr, 1)} %, ${C.hits} roche${C.hits > 1 ? 's' : ''}, fronde −${fr(SLING[g])} m/s`);
        }
      },
      hud() { const C = M.an, dr = this.drift(C); return `<dl><dt>Traversée</dt><dd>${fr(C.t / C.dur * 100)} %</dd><dt>Couloir</dt><dd class="${C.inC ? 'good' : 'warn'}">${C.inC ? 'dedans' : C.y < anCorr(C.t)[0] ? 'trop haut ↓' : 'trop bas ↑'}</dd><dt>Dérive</dt><dd class="${dr >= 14 ? 'bad' : dr >= 7 ? 'warn' : 'good'}">${fr(dr, 1)} % / ${AN_MAX} % · ${dr < 7 ? 'Parfait' : dr < 14 ? 'Bon' : 'Juste'}</dd><dt>Missiles</dt><dd>${C.mis} / 2 · Espace</dd><dt>Vitesse</dt><dd>×${fr(C.sp, 2)}</dd></dl>${bar(Math.min(1, dr / AN_MAX), 'cy')}`; }
    };

    /* ---- Brasier : tempête solaire (1 min 20). Vue de dessus, la capsule au centre.
       Retours de test 5 : un gros bouclier qui rétrécit à chaque particule arrêtée (et un peu avec le temps).
       Espace le baisse : il se recharge alors petit à petit, et remonte tout seul une fois plein (ou Espace pour le relever).
       Ce qui passe frappe la coque : à TS_MAX impacts, la capsule explose. ---- */
    const TS_MAX = 10, TS_DUR = 78, TS_SALVO = [[5, 8, 5, 0.42, 30], [19, 8, 6, 0.46, 38], [33, 9, 7, 0.5, 46], [48, 9, 8, 0.55, 54], [62, 10, 8, 0.6, 50, 1]]; // retours de test 7 : première et dernière salves retirées // début, durée, particules/s, vitesse, éventail (°), éruption double
    // test 6 : bouclier 30 % moins grand, recharge deux fois plus lente qu'il ne s'use, chaque particule l'use plus fort
    const TS_REGEN = 0.2, TS_COST = 0.0055; // réglés au robot-testeur : recharge presque 2 fois plus lente qu’avant, usure +40 %
    const tsHalf = T => ((shield ? 10 : 7) + ((shield ? 66 : 56) - (shield ? 10 : 7)) * T.en) * Math.PI / 180; // demi-ouverture du bouclier
    NAVG.tempete = {
      title: 'TEMPÊTE SOLAIRE · ', stamp: 'TEMPÊTE SOLAIRE', go: 'Partir dans la tempête', min: () => Wd.transfer,
      card: () => `Cinq salves solaires en 1 min 20. <b>← →</b> tournent le bouclier vers la flèche rouge. Il <b>rétrécit</b> à chaque particule arrêtée. <b>Espace</b> le baisse : il se recharge, puis remonte tout seul. <b>${TS_MAX} impacts</b> sur la coque, et elle explose.${shield ? ' Ton bouclier thermique l’agrandit.' : ''}`,
      start() { M.ts = { t: 0, dur: TS_DUR, sh: Math.PI, vsh: 0, sun: Math.PI + (rnd() - 0.5) * 0.6, en: 1, imp: 0, blocked: 0, p: [], fx: [], si: -1, warn: 0, rate: 0, down: false, flash: 0 }; },
      key(k) {
        const T = M.ts; if (k !== ' ' || !T) return;
        T.down = !T.down; F.Sfx.play(T.down ? 'legs' : 'ok');
        say(T.down ? 'Bouclier baissé : il se recharge. Attention, plus rien ne nous protège !' : 'Bouclier relevé !', true);
      },
      step(dt) {
        const T = M.ts, inp = input(), halfW = tsHalf(T);
        T.t += dt; T.flash = Math.max(0, T.flash - dt);
        T.vsh += inp.rot * 7 * dt; T.vsh *= Math.pow(0.02, dt); T.vsh = Math.max(-3, Math.min(3, T.vsh)); T.sh += T.vsh * dt;
        if (T.down) { T.en = Math.min(1, T.en + TS_REGEN * dt); if (T.en >= 1) { T.down = false; F.Sfx.play('ok'); say('Bouclier rechargé, il remonte tout seul.', true); } }
        else T.en = Math.max(0, T.en - 0.005 * dt);
        // salves : avertissement 2 s avant, le Soleil « tourne » entre deux salves (la capsule change de cap)
        const si = TS_SALVO.findIndex(q => T.t >= q[0] - 2 && T.t < q[0] + q[1]);
        if (si !== T.si) {
          T.si = si;
          if (si >= 0) { T.sun += (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.9); T.warn = 2; F.Sfx.play('alarm'); say(TS_SALVO[si][5] ? 'Éruption double ! Ça vient de deux côtés.' : si === 0 ? 'Première salve ! Bouclier vers la flèche rouge.' : `Salve ${si + 1} sur ${TS_SALVO.length}.`, true); M.zoneT = 2.4; M.zoneN = `SALVE ${si + 1} / ${TS_SALVO.length}`; }
          else say(T.en < 0.6 ? 'Accalmie : baisse le bouclier (Espace) pour le recharger.' : 'Un peu de calme.', true);
        }
        T.warn = Math.max(0, T.warn - dt); M.zoneT = Math.max(0, (M.zoneT || 0) - dt);
        const S0 = si >= 0 ? TS_SALVO[si] : null, live = S0 && T.t >= S0[0];
        T.rate += dt * (live ? S0[2] : 0); // accalmie : rien n'arrive, on peut recharger
        while (T.rate >= 1) {
          T.rate -= 1;
          const src = S0 && S0[5] && Math.floor((T.t - S0[0]) / 3) % 2 ? T.sun + Math.PI * 0.5 : T.sun, spread = (S0 ? S0[4] : 40) * Math.PI / 180;
          T.p.push({ a: src + (rnd() - 0.5) * spread, d: 1.08, sp: (S0 ? S0[3] : 0.3) * (0.85 + rnd() * 0.3), big: rnd() < 0.18 });
        }
        for (let i = T.p.length - 1; i >= 0; i--) {
          const p = T.p[i]; p.d -= p.sp * dt;
          if (p.d <= 0.17 && !p.chk) {
            p.chk = 1;
            if (!T.down && Math.abs(angD(p.a, T.sh)) <= halfW) {
              T.en = Math.max(0, T.en - (p.big ? 2 : 1) * TS_COST); T.blocked++; T.p.splice(i, 1);
              for (let q = 0; q < 5; q++) T.fx.push({ a: p.a + (rnd() - 0.5) * 0.4, d: 0.17, vd: 0.2 + rnd() * 0.3, l: 0.35, c: '#ffe08a' });
              if (T.blocked % 6 === 0) F.Sfx.play('beep');
              continue;
            }
          }
          if (p.d <= 0.06) {
            T.imp++; T.p.splice(i, 1); T.flash = 0.25; M.shake = Math.max(M.shake, 0.6); F.Sfx.play('hit');
            for (let q = 0; q < 8; q++) T.fx.push({ a: rnd() * 6.3, d: 0.05, vd: 0.15 + rnd() * 0.2, l: 0.4, c: '#ff6b35' });
            if (T.imp >= TS_MAX) { M.shake = 1.4; F.Sfx.play('boom'); return navFail('CAPSULE DÉTRUITE', `${TS_MAX} impacts : la coque a cédé. Muski repart avec la capsule de secours. Garde le bouclier face aux salves, et recharge-le pendant les accalmies.`, true); }
            if (T.imp === TS_MAX - 3) say(`Encore 3 impacts et la coque lâche !`, true);
          }
        }
        for (const f of T.fx) { f.d += f.vd * dt; f.l -= dt; } T.fx = T.fx.filter(f => f.l > 0);
        if (T.t >= T.dur) {
          const g = T.imp <= 2 ? 'Parfait' : T.imp <= 5 ? 'Bon' : 'Juste', extra = { Parfait: 0, Bon: 150, Juste: 350 }[g], cost = Wd.transfer + extra;
          if (cost > F.dvLeft(v)) return navFail('PAS ASSEZ', `La tempête nous a déportés : l'injection coûterait ${fr(cost)} m/s et il n'en reste que ${fr(F.dvLeft(v))}.`, true);
          if (g === 'Parfait') { M.sci += 15; event('Tempête traversée presque sans une égratignure : +15 science.', 'good'); }
          inject(cost, g, `${T.blocked} particules arrêtées, ${T.imp} impact${T.imp > 1 ? 's' : ''}${extra ? `, corrections +${extra} m/s` : ''}`);
        }
      },
      hud() { const T = M.ts; return `<dl><dt>Traversée</dt><dd>${fr(T.t / T.dur * 100)} %</dd><dt>Bouclier</dt><dd class="${T.down ? 'warn' : T.en < 0.3 ? 'bad' : 'good'}">${T.down ? 'baissé, recharge ' : ''}${fr(T.en * 100)} %</dd><dt>Impacts</dt><dd class="${T.imp >= TS_MAX - 3 ? 'bad' : T.imp ? 'warn' : 'good'}">${T.imp} / ${TS_MAX} · ${T.imp <= 2 ? 'Parfait' : T.imp <= 5 ? 'Bon' : 'Juste'}</dd><dt>Arrêtées</dt><dd>${T.blocked}</dd></dl>${bar(T.en, T.en < 0.3 ? 'bad' : 'cy')}`; }
    };

    /* ---- L'Arche : amarrage (environ 2 min). Vue depuis la capsule. On enregistre la séquence d'amarrage :
       le module la rejouera seul en arrivant. ← → ↑ ↓ (ou QZSD) décalent la capsule, Espace avance, Maj freine,
       A et E tournent la capsule pour caler les quatre verrous sur le port qui tourne.
       Trois bras de panneaux solaires balaient l'approche : il faut s'écarter de l'axe pour les passer. ---- */
    const AM_GATES = [220, 140, 70], AM_LIM = 180;
    NAVG.amarrage = {
      title: 'AMARRAGE · ', stamp: 'AMARRAGE', go: 'Commencer l’approche', min: () => Wd.transfer,
      card: () => `Le module voyagera seul jusqu'à l'Arche, en orbite de Colosse. Muski enregistre ici la séquence d'amarrage, sur le simulateur de l'Aube : le module la rejouera à l'arrivée. Environ 2 minutes. <b>← → ↑ ↓</b> (ou Q D Z S) décalent la capsule, <b>Espace</b> avance, <b>Maj</b> freine, <b>A</b> et <b>E</b> tournent la capsule pour caler ses verrous sur le port, qui tourne lentement. Trois bras de panneaux solaires balaient l'approche : écarte-toi de leur trait avant de les passer, puis recentre. Contact sous 0,6 m/s, à moins de 0,8 m de l'axe, verrous alignés. Ergols de manœuvre limités.`,
      start() { M.am = { dust: Array.from({ length: 40 }, () => ({ x: (rnd() - 0.5) * 40, y: (rnd() - 0.5) * 40, z: 1 + rnd() * 99 })), t: 0, d: 300, vz: 5.5, x: (rnd() - 0.5) * 6, y: (rnd() - 0.5) * 6, vx: 0, vy: 0, cr: 0, vr: 0, pr: rnd() * 90, rcs: 1, gate: 0, hits: 0, bump: 0, ph: rnd() * 6, fx: [], gA: AM_GATES.map(() => rnd() * Math.PI) }; },
      step(dt) {
        const A = M.am, k = keys, ax = ((k.ArrowRight || k.d) ? 1 : 0) - ((k.ArrowLeft || k.q) ? 1 : 0), ay = ((k.ArrowUp || k.z || k.w) ? 1 : 0) - ((k.ArrowDown || k.s) ? 1 : 0);
        const az = (k[' '] ? 1 : 0) - (k.Shift ? 1 : 0), ar = (k.e ? 1 : 0) - (k.a ? 1 : 0);
        A.t += dt; A.bump = Math.max(0, A.bump - dt);
        if (A.dock != null) { A.dock += dt; A.pr += (A.cr - A.pr) * Math.min(1, dt * 3); if (A.dock > 0.4 && !A.clk) { A.clk = 1; F.Sfx.play('legs'); M.shake = 0.5; } if (A.dock >= 2.6) { const R2 = A.res; A.res = null; if (R2) R2(); } return; }
        const on = A.rcs > 0;
        A.th = on ? { ax, ay, az, ar } : { ax: 0, ay: 0, az: 0, ar: 0 };
        if (on) A.rcs = Math.max(0, A.rcs - dt * (Math.abs(ax) * 0.005 + Math.abs(ay) * 0.005 + Math.abs(az) * 0.006 + Math.abs(ar) * 0.003));
        // perturbations : l'Arche oscille un peu, de plus en plus près
        const wob = 0.05 + 0.08 * (1 - A.d / 300);
        // retours de test 7 : pilotage assisté. Les touches donnent une vitesse visée à l'écran (plus de poussée pivotée avec la capsule),
        // et la capsule se stabilise seule quand on lâche. Avant, la rotation n'était jamais amortie : tout tournait, on avait l'impression de tomber.
        // Test 8 : la vue tourne avec la capsule (A/E), donc « droite » et « haut » suivent l'écran : la poussée est tournée comme la vue.
        const AM_SIDE = 1.6, steer = (vv, tgt, pressed) => pressed ? vv + (tgt - vv) * Math.min(1, 3 * dt) : vv * Math.pow(0.3, dt);
        const rc = Math.cos(A.cr * Math.PI / 180), rs = Math.sin(A.cr * Math.PI / 180), mv = !!(A.th.ax || A.th.ay);
        const tx = A.th.ax * rc - A.th.ay * rs, ty = A.th.ax * rs + A.th.ay * rc;
        A.vx = steer(A.vx, tx * AM_SIDE, mv) + wob * 0.4 * Math.sin(A.t * 0.31 + A.ph) * dt;
        A.vy = steer(A.vy, ty * AM_SIDE, mv) + wob * 0.4 * Math.cos(A.t * 0.27 + A.ph * 2) * dt;
        A.vr = steer(A.vr, A.th.ar * 24, !!A.th.ar);
        A.vz += A.th.az * 0.55 * dt; if (A.th.az > 0) M.shake = Math.max(M.shake || 0, 0.12); // test 6 : plus nerveux
        // retours de test 5 : pas d'arrivée trop rapide, Muski freine tout seul au-delà de 1,5 fois la vitesse conseillée
        { const rec = Math.max(0.3, Math.min(8, A.d / 14)); if (A.vz > rec * 1.5) { A.vz -= (A.vz - rec * 1.5) * Math.min(1, 1.8 * dt); A.auto = 1.2; if (!A.autoSaid) { A.autoSaid = 1; say('Trop vite ! Je freine un peu pour toi. Garde la barre blanche dans le vert.', true); } } A.auto = Math.max(0, (A.auto || 0) - dt); }
        A.x += A.vx * dt; A.y += A.vy * dt; A.d -= A.vz * dt; A.cr += A.vr * dt; A.pr += 3.2 * dt;
        for (const p of A.dust) { p.z -= (A.vz + 0.6) * dt * 6; if (p.z < 1) { p.z = 60 + rnd() * 40; p.x = (rnd() - 0.5) * 40; p.y = (rnd() - 0.5) * 40; } }
        if (A.d > 340) return navFail('TROP LOIN', 'On a reculé hors de portée de l’Arche. On recommence l’approche.', true);
        if (A.t > AM_LIM) return navFail('FENÊTRE FERMÉE', `L’Arche passe derrière Colosse : la fenêtre d’amarrage se ferme. Il faut arriver en moins de ${fr(AM_LIM)} s.`, true);
        // bras de panneaux solaires : un trait qui tourne autour de l'axe, à franchir écarté
        const gi = A.gate;
        if (gi < AM_GATES.length && A.d <= AM_GATES[gi]) {
          A.gate++;
          const th = A.gA[gi] + A.t * 0.12, dist = Math.abs(-Math.sin(th) * A.x + Math.cos(th) * A.y);
          if (dist < 3.4) { A.hits++; M.shake = 0.9; F.Sfx.play('hit'); A.vz *= 0.5; A.vx += (rnd() - 0.5) * 0.6; A.vy += (rnd() - 0.5) * 0.6; burnDv(80); event('Bras de panneau solaire heurté : −80 m/s.', 'bad'); say('Aïe, le panneau ! Écarte-toi de son trait avant de le passer.', true); if (A.hits >= 3) return navFail('TROP DE CHOCS', 'Trois chocs : la séquence est inutilisable. On recommence.', true); }
          else { F.Sfx.play('beep'); say(`Bras ${gi + 1} passé. ${gi < 2 ? 'Le suivant arrive.' : 'Recentre-toi sur le port !'}`, true); }
        }
        // pinces magnétiques (Mk IV) : à moins de 3 m et sous 1 m/s, les verrous se calent seuls
        if (!A.pince && A.d < 3 && A.d > 0 && A.vz < 1 && M.keys0 && M.keys0.includes('pinces')) {
          A.pince = 1; A.x = 0; A.y = 0; A.vx = 0; A.vy = 0; A.vr = 0; A.cr = A.pr; A.vz = Math.min(A.vz, 0.4);
          F.Sfx.play('beep'); event('Pinces magnétiques : la capsule est tirée dans l’axe, verrous calés.', 'good'); say('Les pinces ont accroché ! Je me laisse tirer.', true);
        }
        if (A.pince) { A.x = 0; A.y = 0; A.cr = A.pr; }
        // test V1 : rappel de A et E au moment où ça compte
        if (!A.pince && A.d < 60 && A.d > 8 && !A.aeSaid && A.gate >= AM_GATES.length) {
          A.aeSaid = 1; if (Math.abs((((A.pr - A.cr) % 90) + 135) % 90 - 45) > 6) say('Le port est fermé : tourne avec A et E pour aligner les verrous.', true);
        }
        if (A.d <= 0) {
          const off = Math.hypot(A.x, A.y), rerr = Math.abs((((A.pr - A.cr) % 90) + 135) % 90 - 45);
          if (A.vz > 0.6 || off > 0.8 || rerr > 6) {
            const fast = A.vz > 0.6, why = fast ? 'trop vite' : off > 0.8 ? `décalé de ${fr(off, 1)} m` : `verrous de travers (${fr(rerr)}°)`;
            A.hits++; A.d = 6; A.vz = -0.4; M.shake = 1; F.Sfx.play('hit'); burnDv(60);
            event(`Contact raté (${why}) : on rebondit, −60 m/s.`, 'bad'); say(`Rebond ! ${fast ? 'Freine (Maj) avant le contact.' : off > 0.8 ? 'Recentre la croix verte.' : 'Tourne avec A et E pour caler les verrous.'}`, true);
            if (A.hits >= 3) return navFail('TROP DE CHOCS', 'Trois chocs : la séquence est inutilisable. On recommence.', true);
            return;
          }
          const sc = (1 - A.vz / 0.6) * 0.35 + (1 - off / 0.8) * 0.35 + (1 - rerr / 6) * 0.15 + A.rcs * 0.15 - A.hits * 0.15;
          const g = sc >= 0.65 ? 'Parfait' : sc >= 0.4 ? 'Bon' : 'Juste', extra = { Parfait: 0, Bon: 120, Juste: 300 }[g], cost = Wd.transfer + extra;
          F.Sfx.play('legs'); event(`Amarrage enregistré : ${fr(A.vz, 2)} m/s, ${fr(off, 2)} m de l’axe, verrous à ${fr(rerr, 1)}°.`, 'good');
          if (cost > F.dvLeft(v)) return navFail('PAS ASSEZ', `Séquence « ${g} », mais l'injection coûterait ${fr(cost)} m/s et il n'en reste que ${fr(F.dvLeft(v))}.`, true);
          if (g === 'Parfait') { M.sci += 20; event('Amarrage parfait : +20 science.', 'good'); }
          A.dock = 0; A.d = 0; A.vz = 0; A.vx = 0; A.vy = 0; A.vr = 0; A.g = g; say('Contact ! Les verrous se ferment…', true);
          A.res = () => inject(cost, g, `amarrage ${fr(sc * 100)} %${extra ? `, corrections +${extra} m/s` : ''}`);
        }
      },
      hud() {
        const A = M.am, off = Math.hypot(A.x, A.y), rerr = (((A.pr - A.cr) % 90) + 135) % 90 - 45, near = A.d < 30;
        return `<dl><dt>Distance</dt><dd>${fr(Math.max(0, A.d), A.d < 20 ? 1 : 0)} m</dd><dt>Vitesse d’approche</dt><dd class="${near && A.vz > 0.6 ? 'bad' : A.vz > 4 ? 'warn' : 'good'}">${fr(A.vz, 2)} m/s</dd><dt>Écart à l’axe</dt><dd class="${near && off > 0.8 ? 'bad' : 'good'}">${fr(off, 1)} m</dd><dt>Verrous</dt><dd class="${Math.abs(rerr) > 6 ? 'warn' : 'good'}">${rerr > 0 ? 'E →' : rerr < 0 ? '← A' : ''} ${fr(Math.abs(rerr))}°</dd><dt>Ergols RCS</dt><dd class="${A.rcs < 0.2 ? 'bad' : ''}">${fr(A.rcs * 100)} %</dd><dt>Temps</dt><dd>${fr(Math.max(0, AM_LIM - A.t))} s</dd></dl>${bar(A.rcs, A.rcs < 0.2 ? 'bad' : 'cy')}`;
      }
    };
    /* ---- Colosse : rase-mottes (retours de test 5). Vue de côté, la capsule frôle le relief des nuages denses qui défile.
       Plus on vole près du relief, plus les cuves de l'écope se remplissent ; trop près, ça chauffe ; on le touche, on est englouti.
       Il faut remplir les cuves (au mieux en 1 min 30, au plus tard en 2 min 30), puis larguer le module de transfert (Espace). ---- */
    const SK_FULL = 90; // secondes de récolte au plus près pour remplir les cuves
    const skGround = T => { const r = Math.min(1, T / 50); return 0.25 + 0.07 * Math.sin(T * 0.21) + 0.05 * Math.sin(T * 0.53 + 1) + r * (0.04 * Math.sin(T * 1.1 + 2) + 0.015 * Math.sin(T * 2.3) + 0.05 * Math.max(0, Math.sin(T * 0.37 + 4)) ** 6); }; // test 7 : un peu moins de relief qu’au test 6
    const skRate = alt => alt < 0.05 ? 1 : alt < 0.1 ? 0.6 : alt < 0.17 ? 0.25 : 0; // récolte selon la hauteur au-dessus du relief
    function startSkim() {
      M.phase = 'skim'; M.sk.t = 0; M.sk.h = skGround(0) + 0.3;
      setKeys('skim');
      $('fl-title').textContent = 'RASE-MOTTES · COLOSSE · AU RAS DES NUAGES';
      say(SAY.colosse, true);
    }
    function skimStep(dt) {
      const K = M.sk, C = Wd.skim, inp = input();
      K.t += dt;
      if (K.drop != null) { // module largué : il remonte vers l'Arche, la capsule s'éloigne
        K.drop += dt; K.h = Math.min(0.9, K.h + 0.05 * dt);
        if (K.drop >= 3.2) { F.Sfx.engine(0, 0); return skimEnd(); }
        return;
      }
      let th = 0;
      if (inp.thr) {
        if (F.dvLeft(v) > 1) { th = inp.thr; const cost = C.burn * dt * (th > 0 ? 1 : 0.6); K.owe = (K.owe || 0) + cost; K.dv += cost; if (K.owe >= 2) { burnDv(K.owe); K.owe = 0; } }
        else if (!K.noDv) { K.noDv = 1; event('Plus de Δv : impossible de remonter.', 'bad'); say('Plus de Δv ! On ne peut plus remonter.', true); }
      }
      K.th = th;
      const gr = skGround(K.t), alt = K.h - gr;
      K.gT -= dt; if (K.gT <= 0) { K.gT = 2 + rnd() * 3; K.vh += (rnd() - 0.5) * 0.06; }
      K.vh += (-0.05 + (th > 0 ? 0.14 : th < 0 ? -0.08 : 0)) * dt;
      K.vh -= K.vh * Math.min(1, 0.8 * dt);
      K.h += K.vh * dt;
      if (K.h > 0.95) { K.h = 0.95; K.vh = Math.min(0, K.vh); }
      const q = alt < 0.025 ? 70 : alt < 0.05 ? 12 : -40;
      K.heat = Math.max(220, K.heat + q * (q > 0 && shield ? 0.5 : 1) * dt);
      M.heat = K.heat; M.heatMax = Math.max(M.heatMax || 0, K.heat);
      K.rate = skRate(alt); K.fill = Math.min(1, K.fill + K.rate * dt / SK_FULL);
      K.pos = K.rate >= 0.6 ? 0 : alt < 0.05 ? -1 : 1;
      if (K.rate > 0 && rnd() < K.rate * 0.8) K.suck.push({ x: 0.6 + rnd() * 0.5, y: (rnd() - 0.5) * 0.08, l: 0.6 });
      for (const s of K.suck) { s.x -= dt * 1.4; s.y *= 1 - dt * 3; s.l -= dt; } K.suck = K.suck.filter(s => s.l > 0 && s.x > 0);
      K.tr.push([K.t, K.h]); if (K.tr.length > 240) K.tr.shift();
      F.Sfx.engine(Math.abs(th), 0.5, false);
      if (K.fill >= 1) { if (!K.full) { K.full = 1; F.Sfx.play('orbit'); say('Cuves pleines ! Espace : larguer le module de transfert.', true); } }
      else if (alt < 0.025) say('Trop près ! La coque chauffe ! ↑');
      else if (K.rate >= 1) say('Au ras des nuages : l\'écope aspire à fond !');
      else if (K.rate > 0) say('Ça remplit. Descends encore un peu, sans toucher.');
      else say('Trop haut : l\'écope ne ramasse rien. ↓ pour descendre.');
      if (K.heat > 850) { M.alT = (M.alT || 0) - dt; if (M.alT <= 0) { F.Sfx.play('alarm'); M.alT = 1.2; } }
      const fail = alt < 0 ? 'La capsule a touché les nuages denses : Colosse l’a engloutie.' : K.heat >= 1000 ? 'La coque a cédé à 1 000 °C.' : '';
      if (fail) { F.Sfx.engine(0, 0); event(fail, 'bad'); F.Sfx.play('boom'); M.shake = 1.2; return skimFail(fail); }
      if (K.t >= C.dur) { F.Sfx.engine(0, 0); return skimEnd(); }
    }
    /* Espace pendant le rase-mottes : larguer le module de transfert, une fois les cuves pleines (ou à moitié, à ses risques). */
    function skimDrop() {
      const K = M.sk; if (M.phase !== 'skim' || K.drop != null) return;
      if (K.fill < 0.5) { F.Sfx.play('deny'); say(`Cuves à ${fr(K.fill * 100)} % : trop tôt pour larguer.`, true); return; }
      K.drop = 0; K.dropT = K.t; K.dropH = K.h; F.Sfx.play('stage'); M.shake = 0.4; say('Module largué ! Il remonte vers l’Arche avec sa cargaison.', true);
    }
    // Retours de test 6 : trois essais au rase-mottes aussi. Au troisième échec, la capsule est perdue (crash).
    function skimFail(txt) {
      M.skFails = (M.skFails || 0) + 1;
      if (M.skFails >= NAV_TRIES) { v.dead = true; return skimEnd(txt + ' Troisième échec : la capsule est perdue, Muski rentre en capsule de secours.'); }
      M.phase = 'navcard';
      overlay(`<div class="fl-card"><div class="stamp bad">CAPSULE ABÎMÉE</div><p>${esc(txt)}</p><p class="note"><b>Essai ${M.skFails} / ${NAV_TRIES} raté.</b> Muski remonte et recommence le passage. Au troisième échec, la capsule est perdue.</p>
        <button class="btn" type="button" data-fl="sk-retry">Réessayer</button></div>`);
    }
    function skimEnd(fail) {
      const K = M.sk, C = Wd.skim, T = K.dropT != null ? K.dropT : K.t;
      let g = fail ? 'Crash' : K.drop == null ? (K.fill >= 0.5 ? 'Rude' : 'Crash') : K.fill < 1 ? 'Rude' : T <= C.min + 20 ? 'Parfait' : T <= C.min + 40 ? 'Bon' : 'Rude';
      if (!fail) event(K.drop == null ? (g === 'Crash' ? `Temps écoulé, cuves à ${fr(K.fill * 100)} % : le module n'a pas été largué.` : `Temps écoulé : le module part tout seul, cuves à ${fr(K.fill * 100)} %.`) : `Module de transfert largué : cuves à ${fr(K.fill * 100)} % en ${fr(T)} s.`, g === 'Crash' ? 'bad' : 'good');
      const score = g === 'Crash' ? 0 : Math.max(0, Math.round(K.fill * 1000 - Math.max(0, M.heatMax - 600) * 0.4 - Math.max(0, T - C.min) * 2));
      M.landRes = { g, vs: 0, hs: 0, ang: 0, onPad: true, score, skim: true, frac: K.fill, tFill: T, dvUsed: K.dv };
      end();
    }
    function drawSkim() {
      const D = dpr, w = W * D, h = H * D, K = M.sk, x0 = W * 0.4 * D, pxs = W * 0.25 * D; // pxs : pixels par seconde de défilement
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#05050a'); g.addColorStop(0.35, '#2a1a0c'); g.addColorStop(0.7, '#8a5a2a'); g.addColorStop(1, '#f2b134');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff';
      STARS.forEach(([sx, sy, r]) => { if (sy < 0.3) { ctx.globalAlpha = 0.5 * (1 - sy / 0.3); ctx.fillRect(sx * w, sy * h, r * D, r * D); } });
      ctx.globalAlpha = 1;
      // l'Arche, qui apparaît dans les dernières secondes
      const C = Wd.skim, ak = Math.max(0, Math.min(1, (K.fill - 0.75) / 0.2));
      if (ak > 0) {
        ctx.save(); ctx.globalAlpha = ak; ctx.translate(w * 0.7, h * 0.12); const u = Math.min(w, h) / 600;
        ctx.fillStyle = '#1a1a22'; ctx.strokeStyle = '#9fb3aa'; ctx.lineWidth = 1.2 * D;
        ctx.fillRect(-160 * u, -8 * u, 320 * u, 16 * u); ctx.strokeRect(-160 * u, -8 * u, 320 * u, 16 * u);
        for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.ellipse(i * 42 * u, 0, 10 * u, 26 * u, 0, 0, 7); ctx.fill(); ctx.stroke(); }
        ctx.strokeStyle = '#5c5f7e'; ctx.setLineDash([4 * D, 4 * D]); ctx.beginPath(); ctx.moveTo(160 * u, 0); ctx.lineTo(220 * u, 0); ctx.stroke(); ctx.setLineDash([]);
        for (let i = 0; i < 7; i++) { ctx.fillStyle = (Math.floor(blink * 1.3 + i) % 3) ? '#46e0a0' : '#ffb547'; ctx.fillRect((-150 + i * 48) * u, -2 * u, 3 * u, 3 * u); }
        ctx.restore();
      }
      // bandes de nuages qui défilent
      if (F.beau && B.art('bandes')) { ctx.globalAlpha = 0.5; B.bande(ctx, 'bandes', K.t * pxs * 0.18, h * 1.02, h * 0.6, w); ctx.globalAlpha = 1; const vg = ctx.createLinearGradient(0, h * 0.4, 0, h * 0.75); vg.addColorStop(0, 'rgba(70,42,18,.9)'); vg.addColorStop(1, 'rgba(70,42,18,0)'); ctx.fillStyle = vg; ctx.fillRect(0, h * 0.4, w, h * 0.4); B.halo(ctx, w * 0.2, h * 0.12, h * 0.4, '#ffe9b8', 0.7); }
      for (let i = 0; i < 12; i++) {
        const yy = h * (0.4 + i * 0.055), sp = (0.4 + i * 0.12) * pxs, off = (K.t * sp) % (260 * D);
        ctx.fillStyle = i % 2 ? 'rgba(251,227,176,.07)' : 'rgba(90,58,26,.18)';
        for (let x = -off - 260 * D; x < w + 260 * D; x += 260 * D) { ctx.beginPath(); ctx.ellipse(x, yy + Math.sin((x + i * 90) / (120 * D)) * 6 * D, 150 * D, (6 + i) * D, 0, 0, 7); ctx.fill(); }
      }
      // relief des nuages denses (retours de test 5) : passé à gauche, avenir à droite ; bande de récolte juste au-dessus
      const yOf = hh => (1 - hh) * h, gAt = px => skGround(K.t + (px - x0) / pxs);
      ctx.beginPath(); for (let px = 0; px <= w; px += 6 * D) ctx[px ? 'lineTo' : 'moveTo'](px, yOf(gAt(px) + 0.17)); for (let px = w; px >= 0; px -= 6 * D) ctx.lineTo(px, yOf(gAt(px)));
      ctx.closePath(); { const hg = ctx.createLinearGradient(0, h * 0.35, 0, h * 0.85); hg.addColorStop(0, 'rgba(70,224,160,0)'); hg.addColorStop(1, 'rgba(70,224,160,.16)'); ctx.fillStyle = hg; ctx.fill(); }
      ctx.strokeStyle = 'rgba(70,224,160,.55)'; ctx.lineWidth = 1.2 * D; ctx.setLineDash([6 * D, 5 * D]); ctx.beginPath(); for (let px = 0; px <= w; px += 6 * D) ctx[px ? 'lineTo' : 'moveTo'](px, yOf(gAt(px) + 0.05)); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(0, h); for (let px = 0; px <= w; px += 4 * D) ctx.lineTo(px, yOf(gAt(px)) + Math.sin(px / (9 * D) + K.t * 3) * 1.5 * D); ctx.lineTo(w, h); ctx.closePath();
      { const cg = ctx.createLinearGradient(0, h * 0.55, 0, h); cg.addColorStop(0, '#d9913e'); cg.addColorStop(0.35, '#8a4f22'); cg.addColorStop(1, '#3a1d0c'); ctx.fillStyle = cg; ctx.fill(); }
      if (F.beau && B.art('bandes')) { ctx.save(); ctx.clip(); ctx.globalAlpha = 0.55; B.bande(ctx, 'bandes', K.t * pxs, h * 1.04, h * 0.62, w); ctx.globalAlpha = 1; const vg = ctx.createLinearGradient(0, h * 0.6, 0, h); vg.addColorStop(0, 'rgba(58,29,12,0)'); vg.addColorStop(1, 'rgba(40,16,8,.75)'); ctx.fillStyle = vg; ctx.fillRect(0, h * 0.4, w, h * 0.6); ctx.restore();
        ctx.globalAlpha = 0.75; for (let i = 0; i < 16; i++) { const l = (220 + (i * 53) % 160) * D, px = ((i * 131 * D - K.t * pxs * (1 + (i % 3) * 0.12)) % (w + l * 2) + w + l * 2) % (w + l * 2) - l; ctx.drawImage(B.teinte('nuage' + i % 3, i % 2 ? '#ffd9a0' : '#f0b878'), px, yOf(gAt(px + l / 2)) - l * 0.02, l, l * 0.3); } ctx.globalAlpha = 1; ctx.beginPath(); }
      ctx.strokeStyle = 'rgba(255,230,180,.55)'; ctx.lineWidth = 2 * D; ctx.beginPath(); for (let px = 0; px <= w; px += 4 * D) ctx[px ? 'lineTo' : 'moveTo'](px, yOf(gAt(px)) + Math.sin(px / (9 * D) + K.t * 3) * 1.5 * D); ctx.stroke();
      // volutes sur les crêtes
      ctx.fillStyle = 'rgba(255,220,170,.12)'; for (let i = 0; i < 14; i++) { const px = ((i * 137 - K.t * pxs * 1.1) % (w + 200 * D) + w + 200 * D) % (w + 200 * D) - 100 * D; ctx.beginPath(); ctx.ellipse(px, yOf(gAt(px)) + 14 * D, 46 * D, 10 * D, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#ffcd75'; ctx.font = `${10 * D}px "JetBrains Mono", monospace`; ctx.fillText('ZONE DE RÉCOLTE · AU RAS DU RELIEF', 12 * D, yOf(gAt(12 * D) + 0.17) - 6 * D);
      // trace de la capsule
      ctx.strokeStyle = 'rgba(244,245,249,.45)'; ctx.lineWidth = 1.5 * D; ctx.beginPath();
      K.tr.forEach(([t, hh], i) => { const px = x0 - (K.t - t) * pxs; ctx[i ? 'lineTo' : 'moveTo'](px, yOf(hh)); }); ctx.stroke();
      // module de transfert largué : il remonte vers l'Arche avec sa flamme
      if (K.drop != null) { const mx = x0 + K.drop * 60 * D, my = yOf(K.dropH) - K.drop * K.drop * 40 * D, u2 = 6 * D;
        ctx.fillStyle = 'rgba(255,207,92,.9)'; ctx.beginPath(); ctx.moveTo(mx - u2 * 0.4, my + u2); ctx.lineTo(mx, my + u2 * (2.4 + Math.random())); ctx.lineTo(mx + u2 * 0.4, my + u2); ctx.fill();
        ctx.fillStyle = '#e6e8ef'; ctx.fillRect(mx - u2 * 0.7, my - u2, u2 * 1.4, u2 * 2); ctx.fillStyle = '#5cc8f0'; ctx.fillRect(mx - u2 * 0.7, my - u2 * 0.2, u2 * 1.4, u2 * 0.5); }
      // capsule
      if (!v.dead) {
        const cy = yOf(K.h), u = 7 * D;
        const hk = Math.max(0, Math.min(1, (K.heat - 400) / 500));
        if (hk > 0) { const pg = ctx.createRadialGradient(x0 + u, cy, 0, x0 + u, cy, u * 4); pg.addColorStop(0, `rgba(255,107,53,${0.7 * hk})`); pg.addColorStop(1, 'rgba(255,107,53,0)'); ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(x0 + u, cy, u * 4, 0, 7); ctx.fill(); }
        for (const s of K.suck) { ctx.globalAlpha = Math.max(0, s.l / 0.6); ctx.fillStyle = '#ffe3a8'; ctx.fillRect(x0 + s.x * 60 * D, cy + u + s.y * h + (1 - s.l / 0.6) * -u, 3 * D, 2 * D); } ctx.globalAlpha = 1;
        if (K.rate > 0) { ctx.strokeStyle = `rgba(92,200,240,${(0.3 + 0.5 * K.rate).toFixed(2)})`; ctx.lineWidth = 2 * D; ctx.beginPath(); ctx.arc(x0 + u * 0.4, cy + u * 0.8, u * (0.6 + 0.3 * Math.sin(K.t * 12)), 0, 7); ctx.stroke(); }
        ctx.save(); ctx.translate(x0, cy); ctx.rotate(-Math.max(-0.5, Math.min(0.5, K.vh * 4)));
        if (K.th) { ctx.fillStyle = '#ffcf5c'; ctx.beginPath(); const s = K.th > 0 ? 1 : -1; ctx.moveTo(-u * 0.5, s * u * 0.5); ctx.lineTo(0, s * u * (1.4 + Math.random() * 0.6)); ctx.lineTo(u * 0.5, s * u * 0.5); ctx.fill(); }
        if (F.beau) B.capsule(ctx, 0, 0, u, 0, '#46e0a0', shield ? '#e8d44d' : null); else {
        ctx.fillStyle = '#f4f5f9'; ctx.beginPath(); ctx.moveTo(-u * 1.2, -u * 0.6); ctx.lineTo(u * 0.9, -u * 0.35); ctx.lineTo(u * 1.3, 0); ctx.lineTo(u * 0.9, u * 0.35); ctx.lineTo(-u * 1.2, u * 0.6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#46e0a0'; ctx.fillRect(u * 0.2, -u * 0.12, u * 0.3, u * 0.24);
        if (shield) { ctx.fillStyle = '#e8d44d'; ctx.fillRect(-u * 1.2, u * 0.45, u * 2.1, u * 0.18); } }
        ctx.restore();
      }
      // fumée chaude en bas de l'écran
      const hz = ctx.createLinearGradient(0, h * 0.8, 0, h); hz.addColorStop(0, 'rgba(255,107,53,0)'); hz.addColorStop(1, 'rgba(255,107,53,.35)'); ctx.fillStyle = hz; ctx.fillRect(0, h * 0.8, w, h * 0.2);
    }
    /* ---- fenêtre de tir (retours de test 4) : vue de dessus, le monde visé tourne autour de Garock.
       On choisit la difficulté, puis 4 allumages, un par passage, de plus en plus rapides.
       Chaque allumage vaut sa précision (0 % hors du viseur ou si le passage est manqué) ; sous le seuil, la fenêtre est ratée. ---- */
    const WIN = Object.assign({ T: 7, cone: 20, deg: 25 }, Wd && Wd.win);
    const WIN_DEG = WIN.deg * (F.tk(S, 'guidage') ? 0.5 : 1); // m/s par degré d'écart moyen
    const WDIFF = {
      facile: { n: 'Facile', T: 1.3, acc: 0.9, cone: 1, min: 0.5, sci: 0, d: 'Lent, viseur large. Il faut 50 % de précision.' },
      normal: { n: 'Normal', T: 1, acc: 0.8, cone: 0.8, min: 0.6, sci: 10, d: 'De plus en plus vite. 60 % de précision. +10 science.' },
      difficile: { n: 'Difficile', T: 0.75, acc: 0.72, cone: 0.6, min: 0.7, sci: 25, d: 'Très rapide, viseur étroit. 70 % de précision. +25 science.' }
    };
    const W_N = 4;
    function startWindow() {
      M.phase = 'window'; M.wa = 150 + rnd() * 100; M.wLast = -1; M.wq = null;
      env.wind = 0; v.thr = 0;
      $('fl-title').textContent = 'FENÊTRE DE TIR · ' + OP.n.toUpperCase();
      say(`Direction ${OP.n} ! Choisis ta difficulté.`, true);
      overlay(`<div class="fl-card"><div class="stamp">FENÊTRE DE TIR</div><p><b>Direction ${esc(OP.n)} !</b> Active une poussée moteur (Espace) chaque fois ${/^[AEIOUÉaeiou]/.test(OP.wn || OP.n) ? 'qu’' : 'que '}${esc(OP.wn || OP.n)} passe dans le rayon orange, ne te loupe pas ! Quatre passages, de plus en plus rapides.</p>
        <div class="fl-diff">${Object.entries(WDIFF).map(([k, o]) => `<button class="btn ${k === 'normal' ? '' : 'g'}" type="button" data-fl="wd-${k}"><b>${o.n}</b><small>${esc(o.d)}</small></button>`).join('')}</div>
        <button class="btn g" type="button" data-fl="abort">Redescendre sur Garock</button></div>`);
    }
    function windowGo(k) {
      const Dd = WDIFF[k], wc = (F.WORLDS.find(w => w.id === (OP.wid || dest)) || {}).c2 || '#c3b8ff';
      M.wq = { k, Dd, i: 0, res: [], T: WIN.T * Dd.T, cone: WIN.cone * Dd.cone, inCone: false, fired: false };
      M.phase = 'window';
      const cone = (a, r, op) => { const p = d => `${120 + r * Math.sin(d * Math.PI / 180)},${120 - r * Math.cos(d * Math.PI / 180)}`; return `<path d="M120,120 L${p(-a)} A${r},${r} 0 0 1 ${p(a)} Z" fill="#ffb547" opacity="${op}"/>`; };
      const c = M.wq.cone;
      const mondeW = OP.wid || dest, img = (n, r) => F.beau && F.ART[n] ? `<image href="art/${n}.webp" x="${-r * 1.12}" y="${-r * 1.12}" width="${r * 2.24}" height="${r * 2.24}"/>` : '';
      overlay(`<div class="fl-card"><div class="stamp">FENÊTRE DE TIR · ${esc(Dd.n.toUpperCase())}</div>
        <svg class="fl-win" viewBox="0 0 240 240" role="img" aria-label="Vue de dessus : ${esc(OP.n)} tourne autour de Garock">
          <defs><radialGradient id="fl-wg"><stop offset="0" stop-color="#46e0a0" stop-opacity=".25"/><stop offset="1" stop-color="#46e0a0" stop-opacity="0"/></radialGradient></defs>
          ${cone(c, 112, 0.12)}${cone(c * 0.6, 112, 0.14)}${cone(c * 0.2, 112, 0.3)}
          <circle cx="120" cy="120" r="92" fill="none" stroke="#5c5f7e" stroke-dasharray="3 4"/>
          <circle cx="120" cy="120" r="40" fill="url(#fl-wg)"/><circle cx="120" cy="120" r="17" fill="#1d5e57" stroke="#7fd1c7" stroke-opacity=".5"/>${F.beau ? `<g transform="translate(120 120)">${img('garock', 17)}</g>` : ''}
          <circle cx="120" cy="120" r="27" fill="none" stroke="#46e0a0" stroke-opacity=".35"/>
          <circle id="fl-wburn" cx="120" cy="93" r="2.6" fill="#46e0a0"/>
          <circle id="fl-opa" cx="120" cy="28" r="${(OP.wid || dest) === 'colosse' ? 13 : 8}" fill="${F.beau && F.ART[mondeW] ? 'url(#fl-opai)' : wc}"/>${F.beau && F.ART[mondeW] ? `<defs><pattern id="fl-opai" width="1" height="1" patternContentUnits="objectBoundingBox"><image href="art/${mondeW}.webp" x="-.06" y="-.06" width="1.12" height="1.12"/></pattern></defs>` : ''}
        </svg>
        <div class="fl-wpips" id="fl-wpips"></div>
        <p id="fl-wmsg" class="note">Allumage 1 sur ${W_N} : Espace quand ${esc(OP.wn || OP.n)} est dans le viseur.</p>
        <button class="btn" type="button" data-fl="fire">Allumer · Espace</button> <button class="btn g" type="button" data-fl="abort">Redescendre sur Garock</button></div>`);
      pips();
    }
    function pips() {
      const el = $('fl-wpips'); if (!el || !M.wq) return;
      el.innerHTML = Array.from({ length: W_N }, (_, i) => { const r = M.wq.res[i]; return `<span class="${r == null ? (i === M.wq.i ? 'cur' : '') : r >= 0.85 ? 'ok' : r > 0 ? 'mid' : 'ko'}">${r == null ? (i + 1) : fr(r * 100) + ' %'}</span>`; }).join('');
    }
    function windowAngle() { return ((M.wa % 360) + 360) % 360; }
    /* Avance l'astre ; un passage dans le viseur sans allumage compte 0 %. */
    function windowStep(dt) {
      const Q = M.wq; if (!Q) return;
      M.wa += dt / Q.T * 360;
      const err = ((windowAngle() + 180) % 360) - 180, inC = Math.abs(err) <= Q.cone;
      if (Q.inCone && !inC && err > 0) { if (!Q.fired) burnResult(0, 'Passage manqué : 0 %.'); Q.fired = false; }
      Q.inCone = inC;
    }
    function fireWindow() {
      const Q = M.wq;
      if (M.phase !== 'window' || !Q || M.paused || Q.fired) return;
      const err = ((windowAngle() + 180) % 360) - 180, ae = Math.abs(err);
      Q.fired = true; F.Sfx.play(ae <= Q.cone ? 'beep' : 'alarm');
      const p = ae > Q.cone ? 0 : Math.max(0, 1 - ae / Q.cone);
      burnResult(p, ae > Q.cone ? `Hors du viseur (${fr(ae)}°) : 0 %.` : `Allumage à ${fr(ae, 1)}° : ${fr(p * 100)} %.`);
    }
    function burnResult(p, txt) {
      const Q = M.wq; Q.res.push(p); Q.i++; Q.T *= Q.Dd.acc; pips();
      const msg = $('fl-wmsg');
      if (Q.i < W_N) { if (msg) msg.textContent = `${txt} Allumage ${Q.i + 1} sur ${W_N} : ça accélère.`; return; }
      const avg = Q.res.reduce((a, b) => a + b, 0) / W_N, dv = F.dvLeft(v);
      if (avg < Q.Dd.min) { M.wq = null; return navFail('FENÊTRE RATÉE', `Précision moyenne ${fr(avg * 100)} %, il en fallait ${fr(Q.Dd.min * 100)} %. ${OP.wn || OP.n} file sans nous. On peut retenter au prochain passage, ou redescendre.`, true); }
      const cost = Math.round(OP.transfer + (1 - avg) * WIN.cone * WIN_DEG);
      if (cost > dv) { M.wq = null; return navFail('PAS ASSEZ', `Ce départ coûterait ${fr(cost)} m/s, il n'en reste que ${fr(dv)}.`, true); }
      const g = avg >= 0.85 ? 'Parfait' : avg >= 0.65 ? 'Bon' : 'Juste';
      if (Q.Dd.sci) { M.sci += Q.Dd.sci; event(`Fenêtre en mode ${Q.Dd.n.toLowerCase()} : +${Q.Dd.sci} science.`, 'good'); }
      M.wq = null;
      inject(cost, g, `précision ${fr(avg * 100)} % en ${Q.Dd.n.toLowerCase()}`);
    }
    /* Brûle `need` m/s de Δv, en larguant les étages vides au passage. */
    function burnDv(need) {
      while (need > 0.5 && v.stages.length) {
        const st = v.stages[0];
        if (!st.th || st.fuel <= 0) { if (v.stages.length > 1) { v.stages.shift(); continue; } break; }
        const m0 = mass(v), ve = st.isp * G0, dv = ve * Math.log(m0 / (m0 - st.fuel));
        if (dv >= need) { st.fuel = Math.max(0, st.fuel - m0 * (1 - Math.exp(-need / ve))); need = 0; }
        else { need -= dv; st.fuel = 0; if (v.stages.length > 1) { v.stages.shift(); event('Étage vide largué pendant l\'injection.'); } }
      }
    }
    /* ---- carte avant la descente sur un monde ---- */
    const BRIEF = {
      opaline: ['La capsule est en orbite basse. Sous elle, un gisement de titane, marqué en violet.', '1,62 m/s² (six fois moins que Garock)', 'aucune : ni parachute, ni vent', ''],
      ocre: ['Sous la capsule, un plateau de glace entre deux falaises rouillées. La zone de pose est étroite : 36 m.', '3,7 m/s²', 'très fine : un parachute freine un peu sous 3 km ; rafales de vent près du sol', 'Les rafales poussent de côté : regarde la flèche du vent dans le tableau de bord.'],
      givre: ['Givre, lune de glace. Le cratère est marqué en orange, entre les geysers.', '0,4 m/s² : on rebondit si on touche trop fort', 'aucune ; des geysers soufflent par intervalles', 'Un geyser qui souffle te pousse vers le haut et te fait tourner. Attends qu\'il se calme.']
      ,brasier: ['Brasier, la forge. Sous la capsule, une coulée de soufre figée, marquée en jaune. L\'air est épais et brûlant.', '8,9 m/s² (presque comme Garock)', 'très épaisse : parachute dès 6 km ; elle freine, mais chauffe la coque', 'La coque chauffe avec le temps (le soleil) et avec la vitesse dans l\'air. À 1 000 °C, elle cède. Ni trop lent, ni trop vite.'],
      colosse: ['Colosse n\'a pas de sol, mais ses nuages denses forment un relief. On le frôle pour que l\'écope remplisse ses cuves, puis on largue le module de transfert vers l\'Arche.', 'énorme : on ne s\'y pose pas', 'des nuages denses en crêtes et en creux : les toucher, c\'est être englouti', '↑ remonte (coûte du Δv), ↓ descend. Plus tu voles près du relief, plus les cuves se remplissent ; trop près, la coque chauffe. Cuves pleines : Espace largue le module.']
    };
    function brief() {
      const O = S.worlds[dest], kit = keysOf(v).includes(KIT), B = BRIEF[dest], sk = !!Wd.skim;
      overlay(`<div class="fl-card"><div class="stamp">${esc(Wd.n.toUpperCase())}</div>
        <p>${esc(B[0])}</p>
        <dl class="kv"><dt>Gravité</dt><dd>${esc(B[1])}</dd><dt>Atmosphère</dt><dd>${esc(B[2])}</dd><dt>Δv de la capsule</dt><dd>${fr(F.dvLeft(v))} m/s</dd>${sk ? '' : `<dt>Parachute</dt><dd>${nChutes(v) ? (env.rho0 ? 'à bord' : 'à bord, inutile ici') : 'non'}</dd>`}${L.heat || sk ? `<dt>Bouclier thermique</dt><dd>${shield ? 'à bord : chauffe ÷ 2' : 'non'}</dd>` : ''}<dt>${esc(F.PARTS[KIT].n)}</dt><dd>${kit ? 'à bord' : 'absent'}</dd><dt>${sk ? 'Écopes posées' : 'Extracteurs posés'}</dt><dd>${O.ext.length} / ${Wd.extMax}</dd></dl>
        ${B[3] ? `<p class="note">${esc(B[3])}</p>` : ''}
        <p class="note">${sk ? `Une seule tentative : remplis les cuves (au mieux en ${fr(Wd.skim.min)} s, au plus tard en ${fr(Wd.skim.dur)} s), puis largue le module (Espace). Plus c'est rapide, plus l'écope rendra.` : `Une seule tentative : la capsule reste sur ${esc(Wd.n)}. Pieds (G) avant de toucher. Plus la pose est douce, plus l'extracteur rendra.`}</p>
        <button class="btn" type="button" data-fl="go">${sk ? 'Plonger vers les nuages' : 'Commencer la descente'}</button> <button class="btn g" type="button" data-fl="later">Plus tard</button></div>`);
    }
    function startBooster() {
      const b = M.booster; M.booster = null;
      const bs = [b.stage];
      M.bKeys = b.stage.keys.slice(); // pièces du booster, pour le bilan
      if (!S.chantier || S.chantier.i < 2) { M.boosterRes = { g: 'Perdu', why: 'Sans la Rampe du pas de tir, le booster ne peut pas revenir.' }; event('Booster perdu : pas de Rampe.', 'bad'); return afterBooster(); }
      if (!b.stage.th || b.stage.fuel < 50) { M.boosterRes = { g: 'Crash', why: 'Plus d\'ergol dans le booster : il s\'écrase loin de la base.' }; event('Booster écrasé : ergol épuisé.', 'bad'); return afterBooster(); }
      M.mainV = v;
      v = newVehicle(bs, { x: 350 + rnd() * 200, y: 2200, vx: -22 - rnd() * 10, vy: -150, a: 0.15, ground: false, cap: Math.min(1, 2.6 * G0 * (b.stage.dry + b.stage.fuel) / Math.max(1, b.stage.th)) });
      env.wind = (rnd() - 0.5) * 8;
      v.lock = false; M.phase = 'booster'; zoom = 1; camX = v.x; camY = v.y;
      $('fl-title').textContent = 'POSE DU BOOSTER · PAS DE TIR' + (Math.abs(env.wind) > 1 ? ` · VENT ${env.wind > 0 ? '→' : '←'} ${fr(Math.abs(env.wind))} m/s` : '');
      say(SAY.booster, true);
    }
    /* ---- Rentrée (retours de test 5) : Muski la fait seul, en petite cinématique (demi-tour, freinage, plasma, nuages).
       Le joueur reprend la main à 20 km, avec une vitesse conseillée. Espace ou Entrée passent la cinématique. ---- */
    const RC_DUR = 11;
    function startReCine() {
      M.phase = 'recine'; M.rc = { t: 0, zero: !!M.zeroRocket && v.stages.length > 1, step: 0 };
      F.Sfx.engine(0, 0); $('fl-ov').hidden = true; objEl.hidden = true;
      $('fl-title').textContent = 'RENTRÉE · MUSKI AUX COMMANDES';
      say('Je m’occupe de la rentrée. Accroche-toi !', true);
    }
    function reCineStep(dt) {
      const R = M.rc; R.t += dt;
      if (R.step === 0 && R.t > 1.2) { R.step = 1; F.Sfx.play('inject'); }
      if (R.step === 1 && R.t > 2.8) { R.step = 2; if (R.zero) { F.Sfx.play('stage'); event('Étage de freinage de Zéro vidé puis largué.'); } say('Plasma ! Ça chauffe, mais la coque tient.', true); M.shake = 0.6; }
      if (R.step === 2 && R.t > 7.4) { R.step = 3; say('Les nuages… on y est presque.', true); }
      if (R.t >= RC_DUR) finishReCine();
    }
    function finishReCine() {
      const R = M.rc;
      if (R.zero && v.stages.length > 1) v.stages.shift(); // l'étage de freinage de Zéro a servi, il est parti
      else if (!R.zero) burnDv(120); // l'allumage de désorbitation
      place20();
      if (M.zeroRocket && !M.zeroSnap) M.zeroSnap = 1;
      say(nChutes(v) ? 'À toi ! 20 km. Suis la vitesse conseillée, parachute (P) sous 260 m/s, puis les pieds (G).' : 'À toi ! 20 km. Suis la vitesse conseillée, et freine au moteur.', true);
    }
    function place20() {
      const side = rnd() < 0.5 ? -1 : 1;
      Object.assign(v, { x: side * (1200 + rnd() * 1400), y: ORB_ALT, vx: -side * (20 + rnd() * 20), vy: -200, a: 0, w: 0, thr: 0, legs: 0, legT: 0, chute: 0, ground: false, dead: false });
      M.reentry = null; M.heat = 0; M.recDone = true; env.wind = (rnd() - 0.5) * 4;
      M.phase = 'descent'; v.lock = false; camX = v.x; camY = v.y; zoom = 0.3;
      $('fl-title').textContent = 'RETOUR SUR GAROCK · PAS DE TIR';
    }
    /* Vitesse de descente conseillée selon l'altitude (m/s). */
    const recV = alt => Math.min(400, 2 + alt * 0.045 + Math.max(0, alt - 5000) * 0.012);
    /* Dessin de la cinématique : vue rapprochée de la capsule, Garock en dessous, puis plasma, puis nuages. */
    function drawReCine() {
      const D = dpr, w = W * D, h = H * D, R = M.rc, t = R.t, cx = w / 2, cy = h * 0.45, u = Math.min(w, h) / 40;
      const k1 = Math.min(1, Math.max(0, (t - 2.8) / 1)), k2 = Math.min(1, Math.max(0, (t - 7.4) / 1.5));
      // ciel : noir, puis rouge du plasma, puis bleu de Garock
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, k2 > 0 ? `rgb(${Math.round(8 + 60 * k2)},${Math.round(10 + 110 * k2)},${Math.round(20 + 150 * k2)})` : '#05060c'); g.addColorStop(1, k2 > 0 ? `rgb(${Math.round(30 + 120 * k2)},${Math.round(30 + 150 * k2)},${Math.round(40 + 170 * k2)})` : '#0b1020');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      if (k2 < 1) { ctx.globalAlpha = 1 - k2; ctx.fillStyle = '#fff'; STARS.forEach(([sx, sy, r]) => ctx.fillRect(sx * w, sy * h * 0.7, r * D, r * D)); ctx.globalAlpha = 1; }
      // Garock : grosse courbe en bas, qui grandit
      if (k2 < 1) { const pr = w * (1.6 - 0.4 * Math.min(1, t / 7)), py = h * (1.02 - 0.12 * Math.min(1, t / 7)) + pr; ctx.globalAlpha = 1 - k2;
        if (F.beau) { B.horizon(ctx, w, h, D, py - pr, pr, t * 3); ctx.globalAlpha = 1; } else {
        const pg = ctx.createRadialGradient(cx - pr * 0.2, py - pr, pr * 0.2, cx, py, pr); pg.addColorStop(0, '#3a8a7a'); pg.addColorStop(1, '#0f2f2a'); ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(cx, py, pr, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(127,209,199,.5)'; ctx.lineWidth = 4 * D; ctx.beginPath(); ctx.arc(cx, py, pr + 3 * D, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); ctx.globalAlpha = 1; } }
      // traînées : le décor file vers le haut, de plus en plus vite
      const sp = 0.4 + 2.2 * k1;
      ctx.strokeStyle = k2 > 0.3 ? 'rgba(255,255,255,.35)' : `rgba(255,${Math.round(180 - 80 * k1)},${Math.round(120 - 60 * k1)},${(0.15 + 0.35 * k1).toFixed(2)})`; ctx.lineWidth = 2 * D;
      for (let i = 0; i < 40; i++) { const s = STARS[i], x = s[0] * w, y = ((s[1] - t * sp * (0.4 + s[2] * 0.3)) % 1 + 1) % 1 * h, L2 = (20 + 120 * k1) * D; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + L2); ctx.stroke(); }
      // nuages qui remontent
      if (k2 > 0 && F.beau && B.art('nuage0')) { ctx.globalAlpha = 0.95 * k2; for (let i = 0; i < 12; i++) { const s = STARS[i + 40], l = (260 + 260 * s[2]) * D, y = ((s[1] - (t - 7.4) * 0.5 * (0.6 + s[2] * 0.4)) % 1.3 + 1.3) % 1.3 * h - 0.15 * h; ctx.drawImage(B.art('nuage' + i % 3), s[0] * w - l / 2, y - l * 0.2, l, l * 0.406); } ctx.globalAlpha = 1; }
      else if (k2 > 0) { ctx.fillStyle = `rgba(240,246,244,${(0.75 * k2).toFixed(2)})`; for (let i = 0; i < 10; i++) { const s = STARS[i + 40], x = s[0] * w, y = ((s[1] - (t - 7.4) * 0.5 * (0.6 + s[2] * 0.4)) % 1.3 + 1.3) % 1.3 * h - 0.15 * h, r = (40 + 50 * s[2]) * D; ctx.beginPath(); ctx.ellipse(x, y, r * 2, r * 0.6, 0, 0, 7); ctx.ellipse(x - r, y + r * 0.2, r, r * 0.45, 0, 0, 7); ctx.fill(); } }
      // la capsule : se retourne (0 → 2,8 s), flamme de freinage, puis queue en avant dans le plasma
      // nez vers l'avant (droite), demi-tour (queue vers l'avant) pour freiner, puis base vers le bas dans le plasma
      const f1 = Math.min(1, t / 1.2), f2 = Math.min(1, Math.max(0, (t - 2.8) / 0.8)), ang = (Math.PI / 2 - Math.PI * f1) * (1 - f2);
      const shake = k1 * (1 - k2) * 3 * D, ox = cx + (Math.random() - 0.5) * shake, oy = cy + (Math.random() - 0.5) * shake;
      // plasma devant (sous) la capsule
      if (k1 > 0 && k2 < 1) { const pk = k1 * (1 - k2); const pg2 = ctx.createRadialGradient(ox, oy + u * 2, 0, ox, oy + u * 2, u * 7); pg2.addColorStop(0, `rgba(255,240,200,${(0.9 * pk).toFixed(2)})`); pg2.addColorStop(0.35, `rgba(255,120,60,${(0.7 * pk).toFixed(2)})`); pg2.addColorStop(1, 'rgba(255,60,120,0)'); ctx.fillStyle = pg2; ctx.beginPath(); ctx.arc(ox, oy + u * 2, u * 7, 0, 7); ctx.fill();
        ctx.strokeStyle = `rgba(255,170,90,${(0.6 * pk).toFixed(2)})`; ctx.lineWidth = 2 * D; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 9 - 0.5) * 2.2; ctx.beginPath(); ctx.moveTo(ox + Math.cos(a + Math.PI) * u * 2.6, oy + u * 1.6); ctx.lineTo(ox + Math.cos(a + Math.PI) * u * (4 + Math.random() * 3), oy - u * (3 + Math.random() * 4)); ctx.stroke(); } }
      ctx.save(); ctx.translate(ox, oy); ctx.rotate(ang);
      if (t > 1.2 && t < 2.8 && F.beau) { B.halo(ctx, 0, u * 2.4, u * 4, '#ff9a40', 0.6); B.flamme(ctx, 0, u * 1.2, Math.PI / 2, u * (4 + Math.random()), u * 1.3); }
      else if (t > 1.2 && t < 2.8) { ctx.fillStyle = '#ffcf5c'; ctx.beginPath(); ctx.moveTo(-u * 0.5, u * 1.4); ctx.lineTo(0, u * (3.2 + Math.random())); ctx.lineTo(u * 0.5, u * 1.4); ctx.fill(); }
      if (R.zero && t < 2.8) { ctx.fillStyle = '#d7dae4'; ctx.fillRect(-u * 0.6, u * 1.2, u * 1.2, u * 1.6); }
      if (F.beau) B.capsule(ctx, 0, 0, u * 1.25, -Math.PI / 2); else {
      ctx.fillStyle = '#f4f5f9'; ctx.beginPath(); ctx.moveTo(0, -u * 1.6); ctx.lineTo(u * 0.9, u * 1.2); ctx.lineTo(-u * 0.9, u * 1.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#46e0a0'; ctx.beginPath(); ctx.arc(0, -u * 0.1, u * 0.3, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff8a5b'; ctx.fillRect(-u * 0.9, u * 1.05, u * 1.8, u * 0.25); }
      ctx.restore();
      // étage de Zéro qui s'éloigne en tournoyant
      if (R.zero && t >= 2.8) { const dt2 = t - 2.8; ctx.save(); ctx.translate(cx + dt2 * 40 * D, cy - u * 2 - dt2 * 90 * D); ctx.rotate(dt2 * 2); ctx.globalAlpha = Math.max(0, 1 - dt2 / 3); ctx.fillStyle = '#d7dae4'; ctx.fillRect(-u * 0.6, -u * 0.8, u * 1.2, u * 1.6); ctx.restore(); ctx.globalAlpha = 1; }
      // bandeau
      ctx.fillStyle = 'rgba(5,7,12,.55)'; ctx.fillRect(0, h * 0.84, w, h * 0.1);
      ctx.fillStyle = '#ffb547'; ctx.font = `700 ${15 * D}px 'Chakra Petch', sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(t < 2.8 ? 'DEMI-TOUR ET FREINAGE' : t < 7.4 ? 'PLASMA · LA COQUE ENCAISSE' : 'NUAGES DE GAROCK · 20 KM', cx, h * 0.885);
      ctx.fillStyle = '#9fb3aa'; ctx.font = `${11 * D}px 'JetBrains Mono', monospace`; ctx.fillText('Muski pilote · Espace pour passer', cx, h * 0.915); ctx.textAlign = 'left';
    }
    function startDescent() {
      setKeys(null);
      if (M.mainV) { v = M.mainV; M.mainV = null; }
      env.wind = (rnd() - 0.5) * 4;
      // retours de test 4 : rentrée continue depuis l'orbite. Le pas de tir arrive par la droite ; on se retourne, on freine
      // au bon moment (la croix rouge montre l'impact prévu), puis queue au vent dans le plasma, nuages, parachute, pose.
      if (M.orbit && !land) return startReCine();
      if (M.orbit) {
        Object.assign(v, { x: -(260000 + rnd() * 40000), y: ORB_ALT + 100, vx: VORB, vy: 0, a: Math.PI / 2, w: 0, thr: 0, legs: 0, legT: 0, chute: 0, ground: false });
        M.reentry = { pred: null, predT: 0 }; M.heat = 0; M.heatMax = 0; env.wind = 0;
      }
      v.lock = false; M.phase = 'descent'; camX = v.x; camY = v.y; zoom = M.reentry ? 0.02 : 0.3;
      $('fl-title').textContent = 'RETOUR SUR GAROCK · PAS DE TIR';
      say(M.reentry ? SAY.deorbit : SAY.descent, true);
    }
    /* Rentrée : aérofreinage et chauffe selon l'orientation (c = 1 queue au vent, 0 de travers, −1 nez en avant). */
    const HEAT_MAX = 1200;
    const reAttitude = vv => { const al = Math.atan2(vv.vx, vv.vy) - vv.a; return -Math.cos(al); };
    const reAero = (vv, c) => { const sp = Math.hypot(vv.vx, vv.vy); return vv.y > ORB_ALT - 1000 ? 0.0005 : 1 + (20 + 9 * c) * Math.max(0, Math.min(1, (sp - 120) / 400)); };
    function reentryStep(dt) {
      const R = M.reentry, alt = Math.max(0, v.y - F.groundAt(v.x)), sp = Math.hypot(v.vx, v.vy), c = reAttitude(v);
      env.aero = reAero(v, c);
      const rho = 1.2 * Math.exp(-alt / ATM_H) * Math.max(0, Math.min(1, (ORB_ALT - 1000 - alt) / 2500)), hr = rho * sp * sp * sp * 2e-6 * (1.75 - 0.75 * c) * (keysOf(v).includes('bouclier') ? 0.5 : 1);
      M.heat = Math.max(0, M.heat + (hr - M.heat * 0.08) * dt); M.heatMax = Math.max(M.heatMax, M.heat);
      if (M.heat > HEAT_MAX * 0.75 && !M.hWarn) { M.hWarn = 1; F.Sfx.play('alarm'); event(`Coque à ${fr(M.heat)} °C !`, 'warn'); say('Ça chauffe ! Queue au vent, vite : c’est le moteur qui doit prendre le feu, pas la nacelle.', true); }
      if (M.heat >= HEAT_MAX) { event(`La coque a fondu à ${fr(HEAT_MAX)} °C pendant la rentrée.`, 'bad'); M.defHit = M.defHit || 'heat'; boom(); M.landRes = { g: 'Crash', vs: Math.max(0, -v.vy), hs: Math.abs(v.vx), ang: Math.abs(v.a * 57.3), onPad: false, score: 0 }; end(); return true; }
      if (alt < ORB_ALT - 2500 && !R.saidP) { R.saidP = 1; say('On entre dans l’air ! Plasma devant : garde la queue au vent, le moteur encaisse.', true); }
      if (alt < 5200 && !R.saidC) { R.saidC = 1; say(nChutes(v) ? 'Les nuages ! Ça secoue. Parachute (P) sous 260 m/s, puis les pieds.' : 'Les nuages ! Pas de parachute : il faudra freiner au moteur.', true); }
      // nuages : rafales qui tournent et secouent un peu la fusée
      if (alt > 600 && alt < 5000) { env.wind = 9 * Math.sin(M.t * 0.37) + 5 * Math.sin(M.t * 1.21 + 0.7); if (rnd() < dt * 2) v.w += (rnd() - 0.5) * 0.25; }
      else if (alt <= 600) env.wind *= 1 - dt * 0.3;
      // impact prévu, recalculé deux fois par seconde (sans moteur, queue au vent)
      R.predT -= dt;
      if (R.predT <= 0) {
        R.predT = 0.5;
        const p = Object.assign({}, v, { stages: v.stages.map(s => Object.assign({}, s)), w: 0 }), pe = Object.assign({}, env, { rnd: () => 0.5, stab: true });
        let hit = null;
        for (let i = 0; i < 2400; i++) {
          p.a = Math.atan2(p.vx, p.vy) + Math.PI; pe.aero = reAero(p, 1);
          if (F.flightStep(p, 0.25, { set: 0, rot: 0, thr: 0 }, pe) === 'contact' || p.y < F.groundAt(p.x)) { hit = p.x; break; }
        }
        R.pred = hit;
      }
      return false;
    }
    /* ---- Arrivée sur un monde (retours de test 4) : on fore pour planter l'extracteur, on oriente l'antenne vers Garock,
       le signal part, puis Muski remonte en orbite avec le module de remontée. La capsule reste sur place, en relais.
       Forage : Espace maintenu fait monter la pression ; la foreuse n'avance que dans la bande verte, qui se déplace.
       Trop de pression : bourrage. Antenne : ← → (azimut) et ↑ ↓ (hauteur), on cherche le signal le plus fort. ---- */
    const ROCKH = { opaline: [0.26, 0.5], ocre: [0.24, 0.7], givre: [0.32, 0.45], brasier: [0.18, 0.95] }; // largeur de la bande, vitesse de dérive
    function startDeploy() {
      const kit = keysOf(v).includes(KIT) && S.worlds[dest].ext.length < Wd.extMax, R = ROCKH[dest] || [0.24, 0.6];
      M.phase = 'deploy'; v.thr = 0; v.lock = false;
      setKeys('deploy');
      M.dp = { st: kit ? 'drill' : 'ant', t: 0, p: 0, prog: 0, jams: 0, bw: R[0], bs: R[1], az: (rnd() - 0.5) * 120, el: 20 + rnd() * 30, tAz: (rnd() - 0.5) * 140, tEl: 25 + rnd() * 50, lock: 0, sig: 0, kit, q: 1, sci: 0, tt: 0 };
      say(kit ? 'Posés ! On plante l’extracteur : Espace monte la pression, garde l’aiguille dans le vert.' : 'Posés ! On oriente l’antenne vers Garock.', true);
      overlay(`<div class="fl-card fl-dp"><div class="stamp" id="dp-st"></div><svg id="dp-svg" viewBox="0 0 320 130" role="img" aria-label="Extracteur et antenne"></svg><p id="dp-msg" class="note"></p></div>`);
      deployDraw();
    }
    function deployStep(dt) {
      const P = M.dp; if (!P) return;
      P.t += dt;
      if (P.st === 'drill') {
        const hold = !!keys[' '];
        P.p = Math.max(0, P.p + (hold ? 0.85 : -1.1) * dt);
        const c = 0.5 + 0.28 * Math.sin(P.t * P.bs) + 0.08 * Math.sin(P.t * P.bs * 2.7), lo = c - P.bw / 2, hi = c + P.bw / 2; P.lo = lo; P.hi = hi;
        P.ok = P.p >= lo && P.p <= hi; // test 6 : la foreuse avance dès que l’aiguille est dans le vert, Espace ne sert qu’à régler la pression
        if (P.ok) P.prog = Math.min(1, P.prog + 0.16 * dt);
        if (P.p > 1) { P.jams++; P.p = 0.25; P.prog = Math.max(0, P.prog - 0.12); F.Sfx.play('hit'); M.shake = 0.4; say('Bourrage ! Relâche avant le rouge.', true); }
        if (P.prog >= 1) { P.q = Math.max(0.4, Math.min(1, 1 - P.jams * 0.2 - Math.max(0, P.t - 13) / 25)); P.dT = P.t; P.st = 'ant'; P.t = 0; F.Sfx.play('legs'); say(`Extracteur planté (${fr(P.q * 100)} %). Maintenant l’antenne : trouve Garock !`, true); }
      } else if (P.st === 'ant') {
        const k = keys, ax = ((k.ArrowRight || k.d) ? 1 : 0) - ((k.ArrowLeft || k.q) ? 1 : 0), ay = ((k.ArrowUp || k.z || k.w) ? 1 : 0) - ((k.ArrowDown || k.s) ? 1 : 0);
        P.az = Math.max(-90, Math.min(90, P.az + ax * 32 * dt)); P.el = Math.max(5, Math.min(85, P.el + ay * 26 * dt));
        const d2 = (P.az - P.tAz) ** 2 + (P.el - P.tEl) ** 2;
        P.sig = Math.max(0, Math.min(1, Math.exp(-d2 / (2 * 14 * 14)) + (rnd() - 0.5) * 0.06));
        P.lock = P.sig > 0.88 ? P.lock + dt : Math.max(0, P.lock - dt * 2);
        P.bp = (P.bp || 0) - dt; if (P.bp <= 0 && P.sig > 0.2) { F.Sfx.play('beep'); P.bp = 1.1 - P.sig; }
        if (P.lock >= 1.5) { P.sci = Math.round(Math.max(8, Math.min(25, 30 - P.t))); P.st = 'tx'; P.t = 0; F.Sfx.play('inject'); say('Signal accroché ! Transmission vers la base…', true); }
      } else if (P.st === 'tx') {
        if (P.t > 3.2) { P.st = 'up'; P.t = 0; F.Sfx.play('stage'); say(`La capsule reste sur ${Wd.n} et relaie le signal. Moi, je remonte avec le module de remontée !`, true); M.upY = 0; }
      } else if (P.st === 'up') {
        M.upY = (M.upY || 0) + dt * (8 + P.t * 30);
        if (P.t > 2.6) { M.dp = null; M.upY = null; $('fl-ov').hidden = true; M.antSci = P.sci; M.drillQ = P.kit ? P.q : null; return end(); }
      }
      deployDraw();
    }
    function deployDraw() {
      const P = M.dp, svg = $('dp-svg'), msg = $('dp-msg'), stp = $('dp-st'); if (!P || !svg) return;
      let s = '';
      if (P.st === 'drill') {
        stp.textContent = 'PLANTER L’EXTRACTEUR';
        const H = 100, y0 = 15, Y = p => y0 + H - Math.min(1, p) * H;
        s += `<rect x="40" y="${y0}" width="26" height="${H}" rx="4" fill="#141826" stroke="#5c5f7e"/>`;
        s += `<rect x="40" y="${Y(1)}" width="26" height="${(Y(0.9) - Y(1)).toFixed(1)}" fill="#ff5d5d" opacity=".55"/>`;
        s += `<rect x="40" y="${Y(P.hi || 0.6).toFixed(1)}" width="26" height="${(Y(P.lo || 0.4) - Y(P.hi || 0.6)).toFixed(1)}" fill="#46e0a0" opacity=".5"/>`;
        s += `<rect x="34" y="${(Y(P.p) - 2).toFixed(1)}" width="38" height="4" fill="${P.ok ? '#46e0a0' : P.p > 0.9 ? '#ff5d5d' : '#f4f5f9'}"/>`;
        s += `<text x="53" y="128" text-anchor="middle" fill="#c3c6d6" font-size="9" font-family="JetBrains Mono">PRESSION</text>`;
        // la foreuse qui s'enfonce
        const dep = P.prog * 60, rot = (P.t * (P.ok ? 900 : 120)) % 360;
        s += `<rect x="110" y="70" width="190" height="55" fill="${({ opaline: '#8d91a3', ocre: '#9a4a2c', givre: '#bfe6f5', brasier: '#5a2a1c' })[dest] || '#777'}" opacity=".85"/>`;
        s += `<rect x="190" y="${(20).toFixed(1)}" width="30" height="${(48).toFixed(1)}" rx="3" fill="#d4d8e4"/><rect x="186" y="16" width="38" height="8" rx="2" fill="#ffb547"/>`;
        s += `<g transform="translate(205 ${(68 + dep * 0.3).toFixed(1)})"><rect x="-4" y="0" width="8" height="${(10 + dep).toFixed(1)}" fill="#9aa0b4"/><path d="M-6 ${(10 + dep).toFixed(1)} L6 ${(10 + dep).toFixed(1)} L0 ${(20 + dep).toFixed(1)} Z" fill="#c3c6d6" transform="rotate(${rot.toFixed(0)} 0 ${(14 + dep).toFixed(1)})"/></g>`;
        if (P.ok) for (let i = 0; i < 5; i++) s += `<circle cx="${(205 + (rnd() - 0.5) * 40).toFixed(1)}" cy="${(70 - rnd() * 10).toFixed(1)}" r="${(1 + rnd() * 2).toFixed(1)}" fill="#c3c6d6" opacity=".6"/>`;
        s += `<rect x="110" y="6" width="190" height="6" rx="3" fill="#141826"/><rect x="110" y="6" width="${(190 * P.prog).toFixed(1)}" height="6" rx="3" fill="#46e0a0"/>`;
        msg.innerHTML = `<b>Espace</b> fait monter la pression, relâche pour la faire baisser. Dès que l’aiguille est dans la <b>bande verte</b> (qui bouge), la foreuse avance toute seule. Au rouge : bourrage. ${fr(P.prog * 100)} % · bourrages : ${P.jams}`;
      } else if (P.st === 'ant') {
        stp.textContent = 'ANTENNE VERS GAROCK';
        const a = P.el * Math.PI / 180, bx = 90 + P.az * 0.5;
        s += `<rect x="0" y="100" width="180" height="30" fill="#2a2d3e"/>`;
        s += `<g transform="translate(${bx.toFixed(1)} 100)"><rect x="-3" y="-28" width="6" height="28" fill="#9aa0b4"/><g transform="translate(0 -28) rotate(${(-P.el).toFixed(1)})"><path d="M0 -22 Q 16 0 0 22" fill="none" stroke="#d4d8e4" stroke-width="5"/><line x1="0" y1="0" x2="22" y2="0" stroke="#d4d8e4" stroke-width="2"/><circle cx="22" cy="0" r="2.5" fill="${P.sig > 0.88 ? '#46e0a0' : '#ffb547'}"/></g></g>`;
        // force du signal : barres et spectre
        s += `<text x="200" y="18" fill="#c3c6d6" font-size="10" font-family="JetBrains Mono">SIGNAL ${fr(P.sig * 100)} %</text>`;
        for (let i = 0; i < 12; i++) { const hh = 6 + (i + 1) * 6, on = P.sig * 12 > i; s += `<rect x="${200 + i * 9}" y="${110 - hh}" width="6" height="${hh}" fill="${on ? (P.sig > 0.88 ? '#46e0a0' : '#ffb547') : '#20243a'}"/>`; }
        s += `<rect x="200" y="116" width="106" height="5" rx="2" fill="#141826"/><rect x="200" y="116" width="${(106 * Math.min(1, P.lock / 1.5)).toFixed(1)}" height="5" rx="2" fill="#46e0a0"/>`;
        msg.innerHTML = `<b>← →</b> tournent l’antenne, <b>↑ ↓</b> la lèvent ou la baissent. Plus le signal bipe vite, plus on est près. Garde-le au-dessus de 88 % pour l’accrocher. Azimut ${fr(P.az)}°, hauteur ${fr(P.el)}°.`;
      } else if (P.st === 'tx' || P.st === 'up') {
        stp.textContent = P.st === 'tx' ? 'TRANSMISSION' : 'DÉCOLLAGE DU MODULE DE REMONTÉE';
        const k = Math.min(1, (P.st === 'tx' ? P.t : 3.2) / 3), wc = (F.WORLDS.find(w => w.id === dest) || {}).c2 || '#c3b8ff';
        s += `<circle cx="40" cy="65" r="18" fill="${wc}"/><circle cx="280" cy="65" r="14" fill="#1d5e57" stroke="#7fd1c7"/><text x="280" y="100" text-anchor="middle" fill="#7fd1c7" font-size="9" font-family="JetBrains Mono">GAROCK</text><text x="40" y="100" text-anchor="middle" fill="${wc}" font-size="9" font-family="JetBrains Mono">${esc(Wd.n.toUpperCase())}</text>`;
        s += `<path d="M58 65 Q160 ${20} 266 65" fill="none" stroke="#5c5f7e" stroke-dasharray="3 4"/>`;
        for (let i = 0; i < 4; i++) { const u = (k * 1.4 - i * 0.12); if (u < 0 || u > 1) continue; const x = 58 + (266 - 58) * u, y = 65 - 4 * 45 * u * (1 - u); s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(4 - i * 0.7).toFixed(1)}" fill="#46e0a0" opacity="${(1 - i * 0.22).toFixed(2)}"/>`; }
        if (k >= 1) s += `<circle cx="280" cy="65" r="${(16 + (P.t * 20) % 20).toFixed(1)}" fill="none" stroke="#46e0a0" opacity=".6"/>`;
        msg.innerHTML = P.st === 'tx' ? `Le signal part vers la base. Les navettes de ${esc(F.RES[Wd.res].n.toLowerCase())} sauront où venir.` : `La capsule reste sur ${esc(Wd.n)} : elle garde l’extracteur et relaie le signal. Muski remonte en orbite avec le petit module de remontée, puis rentre.`;
      }
      svg.innerHTML = F.B.vol(s);
    }
    function landed() {
      const r = F.gradeLanding(v);
      // Givre : presque pas de gravité, un contact trop dur fait rebondir au lieu de casser (3 fois au plus)
      if (land && L.bounce && ['Rude', 'Crash léger', 'Crash'].includes(r.g) && r.vs < 7 && r.ang < 40 && M.bounces < 3) {
        M.bounces++; F.Sfx.play('bounce'); M.shake = 0.3;
        const am = hasAmort(v); // pieds amortis : on rebondit beaucoup moins
        v.vy = r.vs * (am ? 0.22 : 0.55) + 0.3; v.vx *= am ? 0.4 : 0.7; v.y += 0.6; v.w += (rnd() - 0.5) * (am ? 0.2 : 0.6);
        event(`Rebond ${M.bounces} (${fr(r.vs, 1)} m/s).`, 'warn'); say(M.bounces < 3 ? 'Boing. On rebondit ! Doucement…' : 'Encore un rebond et je casse tout.', true);
        return;
      }
      const crash = r.g.startsWith('Crash'); if (!crash) F.Sfx.play('land');
      if (crash) boom(); else { v.vx = 0; v.vy = 0; v.w = 0; v.thr = 0; }
      if (M.phase === 'booster') {
        M.boosterRes = r;
        const first = !(S.stats.boosters || 0), ok = !crash;
        const sci = ok ? Math.round((first ? 25 : 8) * (r.g === 'Parfait' ? 1.5 : 1)) : 0; M.sci += sci;
        event(`Booster : ${r.g}${ok ? ` (+${sci} science)` : ''}.`, ok ? 'good' : 'bad');
        say(ok ? 'Booster posé ! On le réutilise.' : 'Aïe. Le booster…', true);
        M.phase = 'pause-b';
        setTimeout(() => { if (FL.on) afterBooster(); }, crash ? 1800 : 1400);
        return;
      }
      M.landRes = r;
      if (land) return !crash && !Wd.skim ? startDeploy() : end(); // pose réussie : extracteur et antenne avant le bilan
      const ok = !crash;
      const base = { Parfait: 40, Bon: 25, Rude: 15, 'Crash léger': 5, Crash: 0 }[r.g];
      const first = ok && !(S.stats.landings || 0) && r.g !== 'Rude';
      let sci = base + (first ? 30 : 0);
      if (!env.stab && ok) sci = Math.round(sci * 1.1);
      M.sci += sci;
      event(`Atterrissage : ${r.g} (+${sci} science).`, ok ? 'good' : 'bad');
      end();
    }
    function boom() {
      for (let i = 0; i < 120; i++) { const a = rnd() * Math.PI, s = 4 + rnd() * 30; parts.push({ x: v.x, y: v.y + 3, vx: Math.cos(a) * s * (rnd() < 0.5 ? -1 : 1), vy: Math.sin(a) * s, l: 1 + rnd() * 1.6, c: rnd() < 0.5 ? 'f' : 'k' }); }
      v.dead = true; F.Sfx.play('boom'); M.shake = 1.2;
    }

    /* ---- défauts de conception (assemblage libre) ---- */
    function crashNow() {
      boom();
      M.landRes = { g: 'Crash', vs: Math.max(0, -v.vy), hs: Math.abs(v.vx), ang: Math.abs(v.a * 57.3), onPad: !!v.ground, score: 0 };
      return end();
    }
    function defects(dt) {
      const st = v.stages[0];
      if (st && st.mix && st.thBase) { // deux ergols dans le même étage : le moteur tousse
        const c = Math.sin(M.t * 9) > 0.25 || rnd() < 0.06 ? 0.35 : 1;
        st.th = st.thBase * c;
        if (c < 1 && v.thr > 0.1 && st.fuel > 0 && !M.cough) { M.cough = 1; M.defHit = M.defHit || 'mixFuel'; event('Le moteur tousse : il hoquette et perd de la poussée.', 'warn'); say('Le moteur tousse ! Il boit le mauvais ergol…', true); F.Sfx.play('deny'); }
      }
      if (st && st.burnBelow && st.th && st.fuel > 0 && v.thr > 0.05) { // une pièce sous le moteur : la flamme la brûle
        st.burnT += dt;
        if (st.burnT > 0.6 && rnd() < 0.6) parts.push({ x: v.x + (rnd() - 0.5) * 3, y: v.y + 1, vx: (rnd() - 0.5) * 8, vy: 4 + rnd() * 6, l: 0.8, c: rnd() < 0.5 ? 'f' : 's' });
        if (st.burnT > 1 && !M.burnWarn) { M.burnWarn = 1; event('Ça brûle sous le moteur !', 'bad'); say('Ça sent le brûlé sous le moteur !', true); F.Sfx.play('alarm'); }
        if (st.burnT > 2.6) { M.defHit = 'engBelow'; event('La pièce sous le moteur a explosé.', 'bad'); crashNow(); return true; }
      }
      if (aboveNac && !v.ground && M.phase === 'ascent' && v.y > 500) { // trop de masse au-dessus de la nacelle : vrille
        if (!M.spinDir) M.spinDir = rnd() < 0.5 ? -1 : 1;
        v.w += M.spinDir * (0.6 + Math.min(1.6, v.y / 3000)) * dt;
        if (!M.spinWarn && Math.abs(v.w) > 0.35) { M.spinWarn = 1; M.defHit = M.defHit || 'aboveNac'; event('La fusée part en vrille !', 'bad'); say('On tourne ! C’est le poids au-dessus de moi !', true); M.shake = 0.6; }
      }
      if (M.phase === 'ascent' && v.ground) { // la fusée ne quitte pas le sol
        if (v.thr > 0.5) M.strainT = (M.strainT || 0) + dt;
        const push = st && st.th && st.fuel > 0;
        if (push && M.strainT > 1.5 && !M.strainWarn) { M.strainWarn = 1; say('Les moteurs forcent… on ne bouge pas !', true); F.Sfx.play('alarm'); M.shake = 0.4; }
        if (push && M.strainT > 6) { M.defHit = M.defHit || 'twr'; event('Les moteurs forcent, la fusée ne décolle pas… et surchauffe.', 'bad'); crashNow(); return true; }
        if (!push && M.strainT > 3.5) {
          M.defHit = st && st.th ? 'noFuel' : 'noEng';
          event(st && st.th ? 'Le moteur s’allume… et s’éteint aussitôt : pas d’ergol dans l’étage du bas.' : 'Rien ne pousse : la fusée n’a pas bougé.', 'bad');
          M.landRes = { g: 'Au sol', vs: 0, hs: 0, ang: 0, onPad: true, score: 0 };
          end(); return true;
        }
      }
      return false;
    }
    /* Une seule explication d'échec, de la plus simple à la plus complexe. */
    function why() {
      const lr = M.landRes, fail = !M.voyage && (!lr || lr.g.startsWith('Crash') || lr.g === 'Au sol' || M.orbitMiss) || (land && lr && lr.g.startsWith('Crash'));
      if (!fail) return '';
      if (M.navLost) return `Trois échecs sur le trajet vers ${Wd.n} : la fusée a explosé, et la fusée de secours s'est écrasée (20 % des matériaux récupérés). Pose-la sur le pas de tir pour en récupérer 50 %. Assemble une nouvelle fusée et retente : avec plus de Δv, tu auras plus de marge.`;
      if (M.selfD) return 'Le gros bouton rouge. Muski n’a rien dit, mais il n’en pense pas moins.';
      const d = DEF.find(x => x.id === M.defHit) || (land ? null : DEF[0]);
      if (M.defHit === 'heat') return 'La rentrée a fait fondre la coque. Garde la queue de la fusée face au vent (moteur en avant) : c’est elle qui freine et qui encaisse la chaleur.';
      if (d) return d.txt;
      if (!land && M.orbitMiss) return dv0 < 3400 ? `Pas assez de Δv pour l’orbite : il faut environ 3 400 m/s, cette fusée en avait ${fr(dv0)}.` : 'Le Δv suffisait : la trajectoire a gaspillé l’ergol. Penche-toi vers l’horizontale plus tôt, vers 2 à 5 km.';
      if (!lr) return 'La capsule a été perdue.';
      if (M.ascCrash) return 'La fusée est retombée pendant la montée : garde les gaz, et penche-la progressivement sans jamais passer le nez sous l’horizon.';
      if (!hasLegs(v) && lr.g.startsWith('Crash') && lr.vs < 12) return 'Sans pieds sous l’étage du bas, même un contact doux casse la fusée.';
      if (lr.vs > 10) return `Trop vite au contact : ${fr(lr.vs, 1)} m/s à la verticale. Rallume plus tôt pour freiner, ou ouvre le parachute.`;
      if (lr.ang > 15) return `Trop penchée au contact : ${fr(lr.ang)}°. Redresse-toi avant de toucher le sol.`;
      if (lr.hs > 5) return `Trop de vitesse horizontale : ${fr(lr.hs, 1)} m/s. Annule la dérive avant de descendre.`;
      return 'Un contact trop rude. Descends plus doucement sur les derniers mètres.';
    }
    /* Crash : 30 % des matériaux de la fusée sont perdus, le reste retourne aux silos (perdu si les silos sont pleins). */
    function salvage(keysArr, share) {
      const mat = {};
      keysArr.forEach(k => Object.entries((F.PARTS[k] && F.PARTS[k].cost) || {}).forEach(([r, n]) => { mat[r] = (mat[r] || 0) + n; }));
      const got = {}, over = {};
      Object.entries(mat).forEach(([r, n]) => { const want = Math.floor(n * (share != null ? share : M.selfD ? 0.85 : 0.7)), room = Math.max(0, Math.floor(F.room(S, r))), a = Math.min(want, room); if (a > 0) { S.silos[r] += a; got[r] = a; } if (want > a) over[r] = want - a; });
      return { got, over };
    }
    const matTxt = o => Object.entries(o).map(([r, n]) => `${fr(n)} ${F.RES[r].n.toLowerCase()}`).join(', ');
    /* ---- bilan ---- */
    function recover(keysArr, share) {
      const back = {};
      keysArr.forEach(k => { if (share >= 1 || rnd() < share) back[k] = (back[k] || 0) + 1; });
      return back;
    }
    function end() {
      // retours de test 5 : la fusée de Zéro s'écrase ? Zéro en a une autre, on peut rejouer la descente depuis 20 km
      if (M.zeroRocket && M.zeroSnap && M.landRes && M.landRes.g.startsWith('Crash') && !M.zeroEnd && !M.selfD) {
        M.phase = 'zcrash'; M.zeroTry = (M.zeroTry || 0) + 1;
        const zt = 'Pas grave, petit ! J’en ai une autre au fond du placard. On réessaie ?';
        setTimeout(() => { if (!FL.on) return; if (F.Sfx.babble) F.Sfx.babble(zt, 'zero', 3); overlay(`<div class="fl-card"><div class="stamp bad">CRASH</div><p>La fusée de Zéro n’a pas tenu le choc.</p><p class="note">Zéro, à la radio : « ${esc(zt)} »</p>
          <button class="btn" type="button" data-fl="zero-retry">Rejouer la descente depuis 20 km</button> <button class="btn g" type="button" data-fl="zero-end">Terminer le vol</button></div>`); }, 1200);
        return;
      }
      M.phase = 'end';
      if (M.booster) { event('Booster perdu : il est retombé pendant que la mission échouait.', 'bad'); M.booster = null; }
      const lr = M.landRes, br = M.boosterRes;
      const crash = lr && lr.g === 'Crash';
      const abime = !!(land && lr && lr.g === 'Crash léger'); // monde conquis malgré tout : un seul message, jamais « Crash »
      // monde conquis : extracteur, vestige de l'Aube, plans
      const O = land ? S.worlds[dest] : null, resN = Wd ? F.RES[Wd.res].n.toLowerCase() : '';
      let story = '', extTxt = '';
      if (land && lr) {
        const ok = !crash, kit = keysOf(v).includes(KIT), first = ok && !O.landed, EXT = Wd.skim ? 'Écope' : 'Extracteur';
        const sci = first ? Wd.sci : Math.round(({ Parfait: 60, Bon: 40, Rude: 25, 'Crash léger': 10 }[lr.g] || 0) * Wd.sci / 120);
        M.sci += sci;
        event(`${Wd.skim ? "Rase-mottes dans l’atmosphère de" : "Atterrissage sur"} ${Wd.n} : ${abime ? 'réussi, mais brutal' : lr.g}${sci ? ` (+${sci} science${first ? ', première fois' : ''})` : ''}.`, ok ? 'good' : 'bad');
        if (ok) {
          if (!O.landed) O.mk = (S.mission && S.mission.mk) || 1; // carnet : classe de la fusée de la conquête
          O.landed = (O.landed || 0) + 1;
          if (kit && O.ext.length < Wd.extMax) {
            const dq = M.drillQ == null ? 1 : 0.8 + 0.4 * M.drillQ; // forage soigné : jusqu'à +20 %
            const q = Math.round(({ Parfait: 1.5, Bon: 1 }[lr.g] || 0.5) * dq * 100) / 100;
            O.ext.push({ q, x: Math.round(v.x) });
            extTxt = `${Wd.skim ? "Écope installée en orbite basse" : "Extracteur posé"}, rendement ×${fr(q, 2)}${M.drillQ != null ? ` (forage ${fr(M.drillQ * 100)} %)` : ''}.`;
            event(`${extTxt} ${({ titane: "Le titane", soufre: "Le soufre", hydrogene: "L’hydrogène" })[Wd.res] || "La " + resN} s’entasse sur place en attendant les navettes.`, "good");
          } else if (kit) event(`Il y a déjà ${Wd.extMax} ${EXT.toLowerCase()}s : la charge reste dans sa caisse.`, 'warn');
          else event(`Pas de ${F.PARTS[KIT].n.toLowerCase()} à bord : rien à installer.`, 'bad');
          if (M.antSci) { M.sci += M.antSci; event(`Antenne orientée, signal reçu à la base : +${M.antSci} science. La capsule reste sur ${Wd.n} en relais.`, 'good'); }
          if (first) { story = Wd.story; event(Wd.unlockTxt, 'good'); }
        } else if (kit) event(`${F.PARTS[KIT].n} détruit${KIT === 'ecope' ? 'e' : ''}.`, 'bad');
        S.mission = null;
      }
      if (crash && M.sci) { const lost = Math.floor(M.sci / 2); M.sci -= lost; event(`Mission ratée : la moitié de la science est perdue (−${lost}).`, 'bad'); }
      // Tout crash (conception ou pilotage) : −30 % des matériaux, le reste retourne aux silos.
      const isCrash = g => !!g && g.startsWith('Crash');
      const lostK = [];
      if (lr && isCrash(lr.g) && !M.zeroRocket && !M.rescue) lostK.push(...keysOf(v)); // la fusée de Zéro n’a rien coûté
      if (br && M.bKeys && isCrash(br.g)) lostK.push(...M.bKeys);
      const salv = lostK.length ? salvage(lostK) : null;
      if (salv) event(`${M.selfD ? 'Autodestruction : une partie des matériaux de la fusée est perdue.' : abime ? 'La fusée s’est abîmée en se posant : 70 % de ses matériaux sont récupérés.' : 'Crash : 30 % des matériaux de la fusée sont perdus.'}${Object.keys(salv.got).length ? ` Rendu aux silos : ${matTxt(salv.got)}.` : ''}${Object.keys(salv.over).length ? ` Perdu faute de place : ${matTxt(salv.over)}.` : ''}`, abime ? 'warn' : 'bad');
      // retours de test 7 : fusée de secours posée = 50 % des matériaux de la fusée perdue, écrasée = 20 %
      if (M.rescue && M.lostKeys) {
        const ok = lr && !isCrash(lr.g), rs = salvage(M.lostKeys, ok ? 0.5 : 0.2);
        event(`${ok ? 'Fusée de secours posée : 50 %' : 'Fusée de secours écrasée : seulement 20 %'} des matériaux de la fusée perdue sont récupérés.${Object.keys(rs.got).length ? ` Rendu aux silos : ${matTxt(rs.got)}.` : ''}${Object.keys(rs.over).length ? ` Perdu faute de place : ${matTxt(rs.over)}.` : ''}`, ok ? 'good' : 'bad');
      }
      const capShare = !lr || land || M.rescue || isCrash(lr.g) ? 0 : ({ Parfait: 1, Bon: 1, Rude: 1, 'Au sol': 1 }[lr.g] ?? 0);
      const capBack = recover(keysOf(v), capShare);
      const voyS = Wd ? Wd.voyage * F.voyMul(S) * F.genVoyage(S) : 0;
      const mods = dest === 'arche' ? F.modOf(keysOf(v)).slice(0, F.modsPerLaunch(keysOf(v))) : [], mod = mods[0] || null;
      if (M.voyage && dest === 'arche') {
        if (mod) { mods.forEach(md => S.arche.conv.push({ mod: md, left: voyS })); S.arche.piloted = (S.arche.piloted || 0) + 1; event(`${mods.map(md => F.PARTS[md].n).join(' et ')} en route vers l'Arche (livraison pilotée ${S.arche.piloted}).`, 'good'); }
        else event('Plus de module à bord : il est parti avec un étage largué. Rien à livrer.', 'bad');
      }
      if (M.voyage && dest !== 'arche') S.mission = { dest, mk: FL.mk || 1, left: voyS, stages: v.stages.map(s => ({ keys: s.keys.slice(), fuel: s.fuel })), inj: M.inj.g };
      const voyTxt = Wd ? F.fmtDur(voyS / (F.SPEED_SHOWN || 1)) : '';
      let bBack = {};
      if (br && M.bKeys && !isCrash(br.g)) bBack = recover(M.bKeys, { Parfait: 1, Bon: 1, Rude: 1, Perdu: 0 }[br.g] ?? 0);
      const back = { ...capBack }; Object.entries(bBack).forEach(([k, n]) => { back[k] = (back[k] || 0) + n; });
      // appliquer à la partie
      Object.entries(back).forEach(([k, n]) => { S.parts[k] = (S.parts[k] || 0) + n; });
      // bonus du vol (retours de test 3)
      M.bonusN = 0;
      { const gain = {}; M.bonus.forEach(b => { if (!b.ok()) return; M.bonusN++; M.sci += 8; Object.entries(b.gain).forEach(([k, n]) => { const a = Math.min(n, Math.max(0, Math.floor(F.room(S, k)))); S.silos[k] += a; if (a) gain[k] = (gain[k] || 0) + a; }); });
        M.quality = M.bonus.length ? M.bonusN / M.bonus.length : 0;
        if (M.bonusN) event(`Qualité du vol : ${'★'.repeat(Math.round(M.quality * 5))}${'☆'.repeat(5 - Math.round(M.quality * 5))} (+${M.bonusN * 8} science${Object.keys(gain).length ? ', ' + matTxt(gain) : ''}).`, 'good'); }
      if (F.genSci(S) > 1) M.sci = Math.round(M.sci * F.genSci(S)); // héritage : Muski se souvient
      if (F.tk(S, 'telemetrie')) M.sci = Math.round(M.sci * 1.25);
      if (M.keys0 && M.keys0.includes('antenne')) M.sci = Math.round(M.sci * 1.2); // antenne de télémétrie (Mk III)
      S.science = (S.science || 0) + M.sci;
      const st = S.stats;
      if (!land) st.flights = (st.flights || 0) + 1;
      if (M.orbit) st.orbits = (st.orbits || 0) + 1;
      if (br && br.g && !br.g.startsWith('Crash') && br.g !== 'Perdu') st.boosters = (st.boosters || 0) + 1;
      if (!land) {
        if (lr && ['Parfait', 'Bon'].includes(lr.g)) st.landGood = (st.landGood || 0) + 1;
        if (lr && !lr.g.startsWith('Crash') && lr.g !== 'Au sol') st.landings = (st.landings || 0) + 1;
      }
      if (lr && lr.score > (st.best || 0)) st.best = lr.score;
      if (!land) S.rocket = null;
      // défis de vol (J5)
      const won = F.defisCheck(S, { orbit: M.orbit, dvOrbit: M.dvOrbit || 0, nParts: M.nParts, booster: br ? br.g : null, land: !land && lr ? lr.g : null, stab: M.stabOn,
        dest: M.voyage ? dest : null, inj: M.inj ? M.inj.g : null, world: land && lr ? dest : null, worldG: land && lr ? lr.g : null, bounces: M.bounces || 0, heatMax: M.heatMax || 0, bonus: M.bonusN || 0, quality: M.quality || 0, padDist: !land && lr ? Math.abs(v.x) : null });
      if (won.length) setTimeout(() => F.Sfx.play('defi'), 900);
      won.forEach(d => event(`Défi réussi : ${d.n} (+${d.sci} science, ${Object.entries(d.gain).map(([k, n]) => `+${n} ${F.RES[k].n.toLowerCase()}`).join(', ')}).`, 'good'));
      M.won = won;
      const nBack = Object.values(back).reduce((a, n) => a + n, 0);
      const backTxt = `${nBack} pièce${nBack > 1 ? 's' : ''} rendue${nBack > 1 ? 's' : ''} au hangar`;
      if (land) F.log(S, `${Wd.n} : atterrissage ${abime ? 'brutal, mais réussi' : lr.g.toLowerCase()}. +${M.sci} science.${extTxt ? ' ' + extTxt : ''}${story ? ' ' + Wd.unlockTxt : ''}`);
      else if (M.voyage) F.log(S, `Vol ${st.flights} : orbite atteinte${br ? `, booster ${br.g.toLowerCase()}` : ''}, injection ${M.inj.g.toLowerCase()} vers ${Wd.n}. Arrivée dans ${voyTxt}. +${M.sci} science, ${backTxt}.`);
      else F.log(S, `Vol ${st.flights} : ${M.orbit ? 'orbite atteinte' : 'orbite manquée'}${br ? `, booster ${br.g.toLowerCase()}` : ''}, atterrissage ${lr ? lr.g.toLowerCase() : '—'}. +${M.sci} science, ${backTxt}.`);
      const g = M.voyage ? 'En route' : abime ? 'Posé, fusée abîmée' : lr ? lr.g : 'Perdu';
      const col = ['Parfait', 'Bon', 'En route'].includes(g) ? 'good' : g === 'Rude' || abime ? 'warn' : 'bad';
      const line = M.voyage ? ({ opaline: 'Cap sur Opaline. Vingt minutes de trajet. Je compte les étoiles. J\'en suis à quatre.', ocre: 'Cap sur Ocre. Vingt minutes de route. J\'ai pris de quoi lire : le manuel de la fusée. Douze fois.', givre: 'Cap sur Givre. Une demi-heure. Si tu fermes le jeu, je continue tout seul. Ne t\'inquiète pas. Enfin, un peu.', brasier: 'Cap sur Brasier. Vingt-cinq minutes vers le soleil. J\'ai mis de la crème. Je n\'ai pas de peau.', colosse: 'Cap sur Colosse. Quarante minutes. Le signal grésille de plus en plus fort. Je ne dors pas. Je ne dors jamais, remarque.', arche: 'Le module file vers l’Arche. Moi, je reste ici : je compte les pièces. Il en manque encore. Toujours.' }[dest])
        : M.selfD ? 'Éjecté ! J’ai atterri dans un buisson. Il y a des buissons, sur Garock ? Bref. On recommence.'
        : story ? Wd.storyLine
        : land && !crash ? ({ opaline: 'Posé sur Opaline. Le sol crisse sous les pieds. Le titane, lui, ne dit rien.', ocre: 'Posé sur Ocre. Le vent siffle dans les pieds. J\'ai du sable dans des endroits que je ne savais pas avoir.', givre: 'Posé sur Givre. Si je saute, je pars en orbite. Je ne saute pas.', brasier: 'Posé sur Brasier. La coque fume. Moi aussi, un peu.', colosse: 'L’écope tient son orbite. Elle ronronne. Colosse, lui, gronde.' }[dest])
        : ({ Parfait: 'Parfait. Je n\'ai même pas eu peur. Un peu.', Bon: 'Posés ! Je redescends de la nacelle. Lentement.', Rude: 'On est en bas. Les pieds, un peu moins.', 'Crash léger': 'Bon. On a abîmé deux ou trois trucs. Et moi un peu.', Crash: 'Je… suis en plusieurs morceaux. Heureusement, je suis réparable. La fusée, non.', 'Au sol': 'On n’a pas bougé d’un mètre. Il manque quelque chose en bas, je crois.' }[g] || 'On reviendra.');
      const whyTxt = why();
      setTimeout(() => {
        if (!FL.on) return;
        overlay(`<div class="fl-card"><div class="stamp ${col}">${esc(g)}</div>
          ${lr && lr.skim ? `<dl class="kv"><dt>Cuves remplies</dt><dd>${fr(lr.frac * 100)} %${lr.tFill ? ` en ${fr(lr.tFill)} s` : ''}</dd><dt>Coque au plus chaud</dt><dd>${fr(M.heatMax)} °C</dd><dt>Δv dépensé</dt><dd>${fr(lr.dvUsed)} m/s</dd><dt>Score</dt><dd><b>${fr(lr.score)}</b> / 1 000</dd></dl>`
          : lr && lr.g !== "Au sol" ? `<dl class="kv">${M.heatMax && land ? `<dt>Coque au plus chaud</dt><dd>${fr(M.heatMax)} °C</dd>` : ''}<dt>Vitesse verticale</dt><dd>${fr(lr.vs, 1)} m/s</dd><dt>Vitesse horizontale</dt><dd>${fr(lr.hs, 1)} m/s</dd><dt>Angle</dt><dd>${fr(lr.ang, 1)}°</dd><dt>${land ? 'Dans la zone' : 'Sur le pas de tir'}</dt><dd>${lr.onPad ? 'oui' : 'non'}</dd><dt>Score</dt><dd><b>${fr(lr.score)}</b> / 1 000</dd></dl>` : ''}
          ${whyTxt ? `<div class="fl-why"><b>Pourquoi ?</b><p>${esc(whyTxt)}</p></div>` : ""}
          <ul class="fl-ev">${M.events.map(([t, c]) => `<li class="${c}">${esc(t)}</li>`).join('')}</ul>
          ${story ? `<div class="fl-story"><b>Vestige de l'Aube</b><p>${esc(story)}</p></div>` : ''}
          <p><b class="sci">+${M.sci + M.won.reduce((a, d) => a + d.sci, 0)} science</b>${M.won.length ? ` (dont ${M.won.reduce((a, d) => a + d.sci, 0)} de défi${M.won.length > 1 ? 's' : ''})` : ''} · ${land ? (Wd.skim ? (crash ? `l’écope est perdue dans ${esc(Wd.n)}` : `l’écope reste en orbite de ${esc(Wd.n)}`) : abime ? 'monde conquis' : crash ? `la capsule est perdue sur ${esc(Wd.n)}` : `la capsule reste sur ${esc(Wd.n)}`) : backTxt + (nBack ? ` (${Object.entries(back).map(([k, n]) => `${n} × ${F.PARTS[k].n}`).join(', ')})` : '')}${M.voyage ? ` · arrivée dans ${voyTxt}` : ''}.</p>
          <p class="note">Muski : « ${esc(line)} »</p>
          <button class="btn" type="button" data-fl="close">Retour à la base</button></div>`);
      }, crash ? 1200 : 700);
    }
    function overlay(html) { const o = $('fl-ov'); o.innerHTML = F.B.vol(html); o.hidden = false; const b = o.querySelector('button'); if (b) b.focus(); }
    function showPause() {
      if (M.paused) overlay(`<div class="fl-card"><div class="stamp">PAUSE</div><p class="note">La fusée est déjà partie : on ne peut plus annuler le vol.</p><button class="btn" type="button" data-fl="resume">Reprendre (Échap)</button></div>`);
      else $('fl-ov').hidden = true;
    }
    $('fl-ov').addEventListener('click', e => {
      const b = e.target.closest('[data-fl]'); if (!b) return;
      const a = b.dataset.fl;
      if (a === 'fire') return fireWindow();
      $('fl-ov').hidden = true;
      if (a === 'nav-go') return navGo();
      if (a.startsWith('wd-')) return windowGo(a.slice(3));
      if (a === 'next') { if (M.booster) startBooster(); else afterBooster(); }
      if (a === 'sk-retry') { const f = M.skFails; M.sk = { h: 0.75, vh: 0, t: 0, fill: 0, rate: 0, suck: [], heat: 300, dv: 0, th: 0, gT: 3, pos: 1, tr: [] }; M.heatMax = 300; M.skFails = f; return startSkim(); }
      if (a === 'lost') { // retours de test 7 : fusée de secours, pose à jouer
        M.navLost = true; M.rescue = true; M.lostKeys = keysOf(M.mainV || v); M.mainV = null;
        event(`Trois échecs vers ${Wd.n} : la fusée a explosé. Muski pilote la fusée de secours vers Garock.`, 'bad');
        v = newVehicle(F.mkStages(F.STATION.ROCKET), { ground: false }); if (v.stages.length > 1) v.stages.shift();
        M.landRes = null; M.defHit = null; M.bounces = 0; parts.length = 0; M.orbit = true; $('fl-ov').hidden = true;
        setKeys(null); startReCine(); M.rc.zero = false; return;
      }
      if (a === 'abort') { event(`Départ vers ${Wd.n} annulé : retour sur Garock.`, 'warn'); F.Sfx.music('vol'); startDescent(); }
      if (a === 'go' && Wd.skim) return startSkim();
      if (a === 'go') { M.phase = 'descent'; zoom = 0.5; camX = v.x; camY = v.y; say(sayLand, true); }
      if (a === 'zero-retry') { v = newVehicle(F.mkStages(F.STATION.ROCKET), { ground: false }); if (v.stages.length > 1) v.stages.shift(); M.landRes = null; M.defHit = null; M.bounces = 0; parts.length = 0; event(`Fusée de secours n° ${M.zeroTry + 1} de Zéro : on recommence la descente.`, 'warn'); place20(); say('C’est reparti ! 20 km. Doucement cette fois.', true); return; }
      if (a === 'zero-end') { M.zeroEnd = true; return end(); }
      if (a === 'later') close(false);
      if (a === 'resume') { M.paused = false; }
      if (a === 'close') close(true);
      if (a === 'sd-no') M.paused = false;
      if (a === 'sd-go') { M.paused = false; M.selfD = true; F.Sfx.play('alarm'); event('Autodestruction : Muski s’éjecte dans sa capsule de secours.', 'bad'); crashNow(); }
    });
    function close(flown) {
      FL.on = false; alive = false; AMP = 1; PAD = 30; F.Sfx.engineStop(); F.Sfx.music('usine'); cv.style.transform = '';
      removeEventListener('keydown', kd, true); removeEventListener('keyup', ku, true); removeEventListener('resize', resize);
      host.remove();
      done && done(flown, M);
    }

    /* ---- boucle ---- */
    let alive = true, last = performance.now(), acc = 0, blink = 0;
    function tick(dt) {
      M.t += dt;
      const inp = input();
      if (v.set == null) v.set = 1;
      v.set = Math.max(0, Math.min(1, v.set + inp.thr * 0.9 * dt));
      if (inp.full) { v.set = 1; v.lock = true; }
      inp.set = (keys[' '] || v.lock) && !inp.cut ? v.set : 0;
      if (M.phase === 'ready') { v.thr = 0; return; }
      if (land && M.phase === 'descent') {
        // Ocre : rafales de vent qui changent de sens ; Givre : geysers qui soufflent par intervalles
        if (L.gusts) env.wind = 14 * Math.sin(M.t * 0.33) + 7 * Math.sin(M.t * 1.07 + 1.3);
        if (L.geysers) L.geysers.forEach((gx, i) => {
          const alt = v.y - F.groundAt(gx);
          if (geyserOn(i) && Math.abs(v.x - gx) < 16 && alt < 170) { v.vy += 3.2 * (1 - alt / 170) * dt; v.w += (rnd() - 0.5) * 1.5 * dt; if (!M.gWarn) { M.gWarn = 1; event('Geyser ! La capsule est soulevée.', 'warn'); } say('Un geyser ! On décolle tout seuls.', true); }
        });
        // Brasier : la coque chauffe avec le temps (soleil) et avec la vitesse dans l'air épais ; le bouclier divise par deux
        if (L.heat) {
          const al = Math.max(0, v.y - F.groundAt(v.x)), rho = L.rho0 * Math.exp(-al / ATM_H), sp = Math.hypot(v.vx, v.vy);
          M.heatRate = (L.heat.sun + L.heat.fr * rho * sp * sp) * (shield ? 0.5 : 1);
          M.heat += M.heatRate * dt; M.heatMax = Math.max(M.heatMax, M.heat);
          if (M.heat > 850 && !M.hWarn) { M.hWarn = 1; F.Sfx.play('alarm'); event(`Coque à ${fr(M.heat)} °C !`, 'warn'); say('Ça chauffe beaucoup trop ! Pose-nous, vite !', true); }
          if (M.heat >= L.heat.max) {
            event(`La coque a cédé à ${fr(L.heat.max)} °C.`, 'bad'); boom();
            M.landRes = { g: 'Crash', vs: Math.max(0, -v.vy), hs: Math.abs(v.vx), ang: Math.abs(v.a * 57.3), onPad: false, score: 0 };
            return end();
          }
        }
      }
      if (!land && M.phase === 'descent' && M.reentry) { if (reentryStep(dt)) return; } else env.aero = 1;
      if (['ascent', 'descent', 'booster'].includes(M.phase) && defects(dt)) return;
      if (M.autoP && M.phase === 'ascent') {
        if (inp.rot || inp.thr < 0 || inp.cut) { M.autoP = false; say('Pilote coupé : tu as la main.', true); }
        else {
          const ta = tiltAt(v.y) * Math.PI / 180, da = Math.atan2(Math.sin(ta - v.a), Math.cos(ta - v.a));
          v.a += Math.max(-0.5 * dt, Math.min(0.5 * dt, da)); v.w = 0;
          v.set = 1; v.lock = true; inp.set = 1; inp.rot = 0;
          if (v.stages[0] && v.stages[0].th && v.stages[0].fuel <= 0 && v.stages.length > 1) stageSep();
        }
      }
      const r = F.flightStep(v, dt, inp, env);
      if (!env.stab) M.stabUsed = true;
      if (env.stab && M.phase === 'ascent') M.stabOn = true;
      M.maxAlt = Math.max(M.maxAlt, v.y);
      if (M.phase === 'ascent') collect();
      if (!land && v.y < 40 && v.thr > 0.2 && rnd() < 0.18) parts.push({ x: v.x + (rnd() - 0.5) * 8, y: 1.5, vx: (rnd() < 0.5 ? -1 : 1) * (8 + rnd() * 30), vy: rnd() * 5, l: 2 + rnd() * 2, c: 'c', r: 2 + rnd() * 3 });
      // retours de test 4 : panache réaliste. Quelques étincelles dans le jet, et des bouffées de fumée posées le long
      // de la trajectoire : elles gonflent, ralentissent, dérivent au vent et se dissipent sur place. Rien dans le vide.
      if (v.thr > 0.05 && v.stages[0] && v.stages[0].fuel > 0 && v.stages[0].th) {
        const ax = Math.sin(v.a), ay = Math.cos(v.a), alt2 = Math.max(0, v.y - F.groundAt(v.x)), dens = Math.min(1, (env.rho0 ?? 1.2) * Math.exp(-alt2 / ATM_H) / 1.2), w0 = width(v);
        if (rnd() < 0.3) parts.push({ x: v.x - ax * 2, y: v.y - ay * 2, vx: v.vx - ax * 70 + (rnd() - 0.5) * 10, vy: v.vy - ay * 70 + (rnd() - 0.5) * 10, l: 0.1 + rnd() * 0.12, c: 's' });
        M.smokeAcc = (M.smokeAcc || 0) + (1 / 120) * (14 + Math.hypot(v.vx, v.vy) * 0.12) * v.thr;
        while (M.smokeAcc > 1) {
          M.smokeAcc--; if (dens < 0.03 || parts.length > 1400) continue;
          const back = rnd() * 3, sp2 = 10 + 25 * v.thr * rnd();
          parts.push({ x: v.x - ax * (2 + back) + (rnd() - 0.5) * w0 * 0.3, y: v.y - ay * (2 + back), vx: -ax * sp2 + (rnd() - 0.5) * 4, vy: -ay * sp2 + (rnd() - 0.5) * 4, l: 2.5 + rnd() * 3.5 * dens, l0: 6, c: 'k', r: w0 * 0.35, g: dens });
        }
      }
      if (r === 'contact') {
        if (M.phase === 'ascent') { M.landRes = null; M.ascCrash = true; boom(); event('La fusée a touché le sol pendant la montée.', 'bad'); M.landRes = { g: 'Crash', vs: -v.vy, hs: Math.abs(v.vx), ang: Math.abs(v.a * 57.3), onPad: false, score: 0 }; return end(); }
        return landed();
      }
      if (M.phase === 'ascent') {
        if (v.y >= ORB_ALT && v.vx >= VORB) return toOrbit();
        const noFuel = !v.stages.some(s => s.th && s.fuel > 0);
        if (noFuel && v.vy < 0) { M.orbitMiss = true; event(`Orbite manquée : plus d'ergol à ${fr(v.y / 1000, 1)} km.`, 'bad'); M.phase = 'descent'; $('fl-title').textContent = 'ORBITE MANQUÉE · RETOUR AU SOL'; say('Plus d\'ergol. On redescend : parachute et pieds !', true); }
        if (v.y > 1200 && v.y < 9000 && Math.abs(v.a) < 0.15) say(SAY.asc1);
        if (v.stages[0] && v.stages[0].th && v.stages[0].fuel <= 0 && v.stages.length > 1) say(SAY.stage);
      }
      if (M.phase === 'descent' || M.phase === 'booster') {
        const alt = v.y - F.groundAt(v.x), vs = -v.vy, am = thrustMax(v) / mass(v) * Math.max(0.2, Math.cos(v.a)) - gl;
        const brake = vs > 0 && am > 0 ? vs * vs / (2 * am) : 0;
        if (hasLegs(v) && !v.legT && alt < 250) say(SAY.legs);
        else if (am > 0 && alt < brake * 1.15 && vs > 3) say(SAY.brake);
        else if (Math.abs(v.a) > 0.2 && alt < 300) say(SAY.tilt);
        else if (v.stages[0] && v.stages[0].fuel0 && v.stages[0].fuel / v.stages[0].fuel0 < 0.1 && v.stages[0].fuel > 0) say(SAY.fuel);
      }
    }
    const geyserOn = i => ((M.t + i * 2.3) % 9) < 2.5;
    function frame(now) {
      if (!alive) return;
      let dt = Math.min(0.05, (now - last) / 1000); last = now; blink += dt; M.sayT -= dt;
      if (NAVP.includes(M.phase)) {
        const ph = M.phase;
        if (!M.paused) { if (NAVG[ph]) NAVG[ph].step(dt); else if (ph === 'couloir') couloirStep(dt); else frondeStep(dt); }
        if (NAVP.includes(M.phase) || M.phase === 'navcard') { if (M.shake > 0) { M.shake = Math.max(0, M.shake - dt * 2.2); const k = M.shake * M.shake * 9; cv.style.transform = M.shake ? `translate(${((rnd() - 0.5) * k).toFixed(1)}px,${((rnd() - 0.5) * k).toFixed(1)}px)` : ''; } else cv.style.transform = ''; drawNav(M.paused ? 0 : dt); hud(); requestAnimationFrame(frame); return; }
      }
      if (M.phase === 'navcard') { drawNav(0); hud(); requestAnimationFrame(frame); return; }
      if (M.phase === 'recine') { if (!M.paused) reCineStep(dt); if (M.phase === 'recine') { if (M.shake > 0) { M.shake = Math.max(0, M.shake - dt * 2.2); } drawReCine(); hud(); requestAnimationFrame(frame); return; } }
      if (M.skimView) {
        if (M.phase === 'skim') skimStep(dt);
        if (M.shake > 0) { M.shake = Math.max(0, M.shake - dt * 2.2); const k = M.shake * M.shake * 9; cv.style.transform = M.shake ? `translate(${((rnd() - 0.5) * k).toFixed(1)}px,${((rnd() - 0.5) * k).toFixed(1)}px)` : ''; }
        drawSkim(); hud(); requestAnimationFrame(frame); return;
      }
      const flying = ['ascent', 'descent', 'booster'].includes(M.phase) && !M.paused;
      // son du moteur (étouffé quand l'air se raréfie), alertes, secousses de l'écran (J6)
      {
        const st0 = v.stages[0], alt = Math.max(0, v.y - F.groundAt(v.x));
        const burning = flying && st0 && st0.th && st0.fuel > 0 ? v.thr : 0;
        F.Sfx.engine(burning, (env.rho0 ?? 1.2) / 1.2 * Math.exp(-alt / 5000), st0 && st0.th > 1.5e6);
        M.alT = (M.alT || 0) - dt;
        if (flying && M.alT <= 0) {
          const vs = -v.vy, am = thrustMax(v) / mass(v) * Math.max(0.2, Math.cos(v.a)) - gl, brake = vs > 0 && am > 0 ? vs * vs / (2 * am) : 0;
          if ((M.phase === 'descent' || M.phase === 'booster') && vs > 4 && alt < 600 && alt < brake * 1.15) { F.Sfx.play('beep'); M.alT = 0.35; }
          else if (burning > 0.05 && st0.fuel0 && st0.fuel < st0.fuel0 * 0.1 && v.stages.length === 1) { F.Sfx.play('alarm'); M.alT = 1.5; }
        }
        if (M.shake > 0) { M.shake = Math.max(0, M.shake - dt * 2.2); const k = M.shake * M.shake * 9; cv.style.transform = M.shake ? `translate(${((rnd() - 0.5) * k).toFixed(1)}px,${((rnd() - 0.5) * k).toFixed(1)}px)` : ''; }
      }
      { const al = v.y - F.groundAt(v.x); M.warp = !flying || M.phase === 'booster' ? 1 : M.phase === 'descent' ? (M.reentry ? (al > ORB_ALT - 1500 ? 3 : al > 400 ? 1.5 : 1) : al > 400 ? (land ? L.warp : 4) : 1) : (al > 300 ? 3 : 1); }
      if (M.phase === 'deploy' && !M.paused) deployStep(dt);
      if (M.phase === 'window') {
        if (!M.paused) windowStep(dt);
        const o = $('fl-opa'), d = windowAngle() * Math.PI / 180;
        if (o) { o.setAttribute('cx', (120 + 92 * Math.sin(d)).toFixed(1)); o.setAttribute('cy', (120 - 92 * Math.cos(d)).toFixed(1)); }
      }
      if (flying) { acc += dt * M.warp; while (acc > 1 / 120) { tick(1 / 120); acc -= 1 / 120; if (!['ascent', 'descent', 'booster'].includes(M.phase)) { acc = 0; break; } } }
      else if (M.phase === 'ready') tick(dt);
      for (const p of parts) { if (p.c !== 'k') continue; const f2 = Math.max(0, 1 - dt * 1.4); p.vx = p.vx * f2 + (env.wind || 0) * 0.3 * dt; p.vy = p.vy * f2 + 0.9 * dt; p.r += dt * (0.9 + p.r * 0.12); }
      // étages largués : ils tournent sur eux-mêmes et retombent
      if (M.debris) for (let i = M.debris.length - 1; i >= 0; i--) {
        const d = M.debris[i], dd = M.paused ? 0 : dt * (flying ? M.warp : 1); d.t += dd; d.vy -= 9.81 * dd; d.vx *= 1 - dd * 0.03; d.x += d.vx * dd; d.y += d.vy * dd; d.a += d.w * dd;
        if (d.t > 14 || d.y < F.groundAt(d.x)) M.debris.splice(i, 1);
      }
      if (M.sepFlash) { M.sepFlash.t -= dt; if (M.sepFlash.t <= 0) M.sepFlash = null; }
      for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.c === 'k') { p.l -= dt; continue; } if (p.c === 'c') { p.vx *= 1 - dt * 0.6; p.vy += 1.5 * dt; p.r += dt * 1.6; } else p.vy -= (p.c === 's' || p.c === 'w' || p.c === 'y' ? 2 : 9.81) * dt; p.l -= dt; }
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].l <= 0) parts.splice(i, 1);
      draw(dt, blink); hud();
      requestAnimationFrame(frame);
    }

    /* ---- dessin ---- */
    function partPath(k, yb, s) {
      if (F.beau) return B.pieceVol(ctx, k, yb, U);
      const p = F.PARTS[k], h = p.h * U, w = p.w * U, x = -w / 2;
      ctx.beginPath();
      switch (p.k) {
        case 'moteur': { const bw = w * 0.55, bh = h * 0.42; ctx.rect(-bw / 2, yb + h - bh, bw, bh); ctx.fillStyle = '#e6e8ef'; ctx.fill(); ctx.beginPath(); ctx.moveTo(-bw * 0.4, yb + h - bh); ctx.lineTo(x, yb); ctx.lineTo(x + w, yb); ctx.lineTo(bw * 0.4, yb + h - bh); ctx.closePath(); ctx.fillStyle = '#3a3d52'; ctx.fill(); ctx.fillStyle = '#ff8a5b'; ctx.fillRect(-bw / 2, yb + h - bh * 0.55, bw, bh * 0.25); return; }
        case 'reservoir': ctx.rect(x, yb, w, h); ctx.fillStyle = '#e6e8ef'; ctx.fill(); ctx.fillStyle = '#c9ccd8'; ctx.fillRect(x + w * 0.62, yb, w * 0.38, h); ctx.fillStyle = '#3a3d52'; ctx.fillRect(x, yb + h - 1, w, 0.4); ctx.fillRect(x, yb + 0.6, w, 0.4); return;
        case 'nacelle': ctx.moveTo(x, yb); ctx.lineTo(-w * 0.28, yb + h); ctx.lineTo(w * 0.28, yb + h); ctx.lineTo(x + w, yb); ctx.closePath(); ctx.fillStyle = '#f4f5f9'; ctx.fill(); ctx.beginPath(); ctx.arc(0, yb + h * 0.5, 0.75, 0, 7); ctx.fillStyle = '#46e0a0'; ctx.fill(); return;
        case 'coiffe': ctx.moveTo(x, yb); ctx.quadraticCurveTo(x, yb + h * 0.8, 0, yb + h); ctx.quadraticCurveTo(x + w, yb + h * 0.8, x + w, yb); ctx.closePath(); ctx.fillStyle = '#f4f5f9'; ctx.fill(); return;
        case 'decoupleur': ctx.rect(x, yb, w, h); ctx.fillStyle = '#ffb547'; ctx.fill(); return;
        case 'ailerons': ctx.rect(-w * 0.38, yb, w * 0.76, h); ctx.fillStyle = '#e6e8ef'; ctx.fill(); ctx.beginPath(); ctx.moveTo(-w * 0.38, yb + h); ctx.lineTo(x - 1.2, yb); ctx.lineTo(-w * 0.38, yb); ctx.moveTo(w * 0.38, yb + h); ctx.lineTo(x + w + 1.2, yb); ctx.lineTo(w * 0.38, yb); ctx.fillStyle = '#ff8a5b'; ctx.fill(); return;
        case 'pieds': ctx.rect(-w * 0.38, yb + h * 0.4, w * 0.76, h * 0.6); ctx.fillStyle = '#d7dae4'; ctx.fill(); return;
        case 'parachute': ctx.rect(x, yb, w, h); ctx.fillStyle = '#ffcf5c'; ctx.fill(); return;
        case 'avionique': ctx.rect(x, yb, w, h); ctx.fillStyle = '#e6e8ef'; ctx.fill(); ctx.fillStyle = '#2a5a3a'; ctx.fillRect(x + w * 0.18, yb + h * 0.3, w * 0.64, h * 0.45); return;
        case 'turbo': ctx.rect(x, yb, w, h); ctx.fillStyle = '#c9ccd8'; ctx.fill(); ctx.fillStyle = '#3a3d52'; ctx.fillRect(x + w * 0.3, yb + h * 0.2, w * 0.4, h * 0.6); return;
        case 'soute': ctx.rect(x, yb, w, h); ctx.fillStyle = '#e6e8ef'; ctx.fill(); ctx.fillStyle = '#9aa0b8'; ctx.fillRect(-w * 0.03, yb, w * 0.06, h); return;
        case 'bouclier': ctx.moveTo(x, yb); ctx.lineTo(x + w, yb); ctx.lineTo(x + w * 0.82, yb + h); ctx.lineTo(x + w * 0.18, yb + h); ctx.closePath(); ctx.fillStyle = '#3a2a1a'; ctx.fill(); ctx.fillStyle = '#e8d44d'; ctx.fillRect(x + w * 0.2, yb, w * 0.6, h * 0.3); return;
        case 'module': ctx.rect(x, yb, w, h); ctx.fillStyle = '#5c5f7e'; ctx.fill(); ctx.fillStyle = (F.ARCHE.bySec[k] || {}).c || '#ffb547'; ctx.fillRect(x + w * 0.1, yb + h * 0.4, w * 0.8, h * 0.2); return;
        case 'charge': ctx.rect(x, yb, w, h); ctx.fillStyle = '#c9ccd8'; ctx.fill(); ctx.strokeStyle = '#3a3d52'; ctx.lineWidth = 0.3; ctx.beginPath(); ctx.moveTo(x, yb); ctx.lineTo(x + w, yb + h); ctx.moveTo(x + w, yb); ctx.lineTo(x, yb + h); ctx.stroke(); return;
      }
    }
    function drawVehicle(veh, s, flame) {
      if (veh.dead) return;
      const sx = W / 2 + (veh.x - camX) * zoom, sy = H / 2 - (veh.y - camY) * zoom;
      ctx.save(); ctx.translate(sx * dpr, sy * dpr); ctx.rotate(veh.a); ctx.scale(s * dpr, -s * dpr);
      // flamme
      if (flame && veh.thr > 0.02 && veh.stages[0] && veh.stages[0].fuel > 0 && veh.stages[0].th) {
        const len = (6 + Math.random() * 2) * veh.thr * (veh.y > 15000 ? 1.8 : 1), fw = width(veh) * 0.35;
        if (F.beau) { B.halo(ctx, 0, -len * 0.35, len * 1.1, '#ff9a40', 0.5); B.flamme(ctx, 0, 0.1, -Math.PI / 2, len * 1.35, fw * 2); }
        else {
        const g = ctx.createLinearGradient(0, 0, 0, -len); g.addColorStop(0, '#fff6d6'); g.addColorStop(0.3, '#ffcf5c'); g.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-fw, 0); ctx.quadraticCurveTo(0, -len * 1.3, fw, 0); ctx.fill(); }
      }
      // pieds
      if (hasLegs(veh)) {
        const k = veh.legs, w2 = width(veh) / 2;
        ctx.strokeStyle = '#b6bacb'; ctx.lineWidth = 0.5;
        for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sg * w2 * 0.7, 2); ctx.lineTo(sg * (w2 + 3.5 * k), -2.5 * k); ctx.stroke(); ctx.fillStyle = k > 0.9 ? '#46e0a0' : '#d0d3df'; ctx.fillRect(sg * (w2 + 3.5 * k) - 0.8, -2.5 * k - 0.3, 1.6, 0.6); }
      }
      let y = 0;
      veh.stages.forEach(st => st.keys.forEach(k => { partPath(k, y, s); y += F.PARTS[k].h * U; }));
      // parachute
      if (veh.chute === 1) {
        const w = width(veh) * 4 + 6, cy = y + 18;
        if (F.beau) B.voile(ctx, w, cy, y); else {
        ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 0.2; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(-w / 2, cy); ctx.moveTo(0, y); ctx.lineTo(w / 2, cy); ctx.stroke();
        ctx.fillStyle = '#ffcf5c'; ctx.beginPath(); ctx.ellipse(0, cy, w / 2, 5, 0, 0, Math.PI); ctx.fill();
        ctx.fillStyle = '#ff8a5b'; ctx.fillRect(-w / 8, cy, w / 4, 4.6); }
      }
      ctx.restore();
    }
    const wx = x => (W / 2 + (x - camX) * zoom) * dpr, wy = y => (H / 2 - (y - camY) * zoom) * dpr;
    const CLOUDS = Array.from({ length: 70 }, () => ({ x: -6000 + rnd() * 70000, y: 700 + rnd() * 4200, w: 140 + rnd() * 380, a: 0.18 + rnd() * 0.3 }));
    /* Flèche au bord de l'écran vers une cible hors champ (anneau suivant, pas de tir), avec la distance. */
    function edgeArrow(x, y, col, lab, off = 0) {
      const sx = wx(x) / dpr, sy = wy(y) / dpr, m = 40;
      if (sx > m && sx < W - m && sy > 110 && sy < H - m) return;
      const cx = W / 2, cy = H / 2, dx = sx - cx, dy = sy - cy, k = Math.min((W / 2 - m) / Math.abs(dx || 1e-6), (H / 2 - m) / Math.abs(dy || 1e-6));
      const ax = cx + dx * k, ay = Math.min(H - 200, Math.max(110, cy + dy * k)) - off, an = Math.atan2(dy, dx), d = Math.hypot(x - v.x, y - v.y);
      ctx.save(); ctx.translate(ax * dpr, ay * dpr); ctx.rotate(an); ctx.fillStyle = col; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(blink * 5);
      ctx.beginPath(); ctx.moveTo(14 * dpr, 0); ctx.lineTo(-6 * dpr, -9 * dpr); ctx.lineTo(-6 * dpr, 9 * dpr); ctx.fill(); ctx.restore(); ctx.globalAlpha = 1;
      ctx.fillStyle = col; ctx.font = `600 ${11 * dpr}px JetBrains Mono, monospace`; ctx.textAlign = 'center';
      ctx.fillText(`${lab} · ${d >= 1000 ? fr(d / 1000, 1) + ' km' : fr(d) + ' m'}`, (ax - Math.cos(an) * 30) * dpr, (ay - Math.sin(an) * 22 + 4) * dpr); ctx.textAlign = 'left';
    }
    /* Astre dans le ciel du monde où l'on se pose : Garock vue d'Opaline et d'Ocre, Colosse vue de Givre. */
    /* ---- Habillage des mondes (retours de test 4) : reliefs lointains en parallaxe, couches du sol, effets d'air ---- */
    const hexRgb = hx => [1, 3, 5].map(i => parseInt(hx.slice(i, i + 2), 16));
    const mixC = (a, b, k) => `rgb(${a.map((c, i) => Math.round(c + (b[i] - c) * k)).join(',')})`;
    const RIDGE = { // forme d'un relief : u = position, renvoie 0..1
      opaline: u => { const r = Math.abs(Math.sin(u * 2.1)); return 0.35 + 0.25 * Math.sin(u * 0.7) + 0.4 * Math.pow(r, 6); }, // remparts de cratères
      ocre: u => { const n = 0.5 + 0.3 * Math.sin(u * 1.3) + 0.2 * Math.sin(u * 3.7 + 1); return Math.min(0.62, n) + (n > 0.62 ? 0.04 * Math.sin(u * 40) : 0); }, // mesas à sommet plat
      givre: u => 0.25 + 0.5 * Math.pow(Math.abs(Math.sin(u * 2.6)), 0.6) * (0.6 + 0.4 * Math.sin(u * 0.9)) + 0.12 * Math.abs(Math.sin(u * 9)), // aiguilles de glace
      brasier: u => 0.3 + 0.2 * Math.sin(u * 1.1) + 0.1 * Math.sin(u * 4.3) // coulées, et un volcan à part
    };
    const vue = base => ({ c: ctx, w: W * dpr, h: H * dpr, D: dpr, camX, zoom, base, wx, wy, t: M.t });
    const solChemin = (x0, x1, step) => () => { ctx.beginPath(); ctx.moveTo(wx(x0), H * dpr); for (let x = x0; x <= x1; x += step) ctx.lineTo(wx(x), wy(F.groundAt(x))); ctx.lineTo(wx(x1), H * dpr); ctx.closePath(); };
    function backdrop() {
      const D = dpr, w = W * D, h = H * D, f = RIDGE[dest]; if (!f || !L.sky) return;
      const base = wy(0) + 2 * D; if (F.beau && B.reliefs(vue(base), dest, L.sky[1])) return;
      if (base > h * 1.25) return;
      const skyB = L.sky[1], gc = hexRgb(L.ground[0]), gl2 = hexRgb(L.ground[1]);
      [[0.00012, h * 0.2, 0.5, 3], [0.00035, h * 0.12, 0.28, 5]].forEach(([par, amp, haze, fr2], li) => {
        const off = camX * par * 40 + li * 7;
        ctx.fillStyle = mixC(gc, skyB, haze); ctx.beginPath(); ctx.moveTo(0, h);
        for (let x = 0; x <= w + 6; x += 6 * D) { const u = x / w * fr2 + off; ctx.lineTo(x, base - amp * f(u)); }
        ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
        // liseré éclairé par le soleil sur la crête
        ctx.strokeStyle = mixC(gl2, skyB, haze * 0.6); ctx.globalAlpha = 0.5; ctx.lineWidth = 1.5 * D; ctx.beginPath();
        for (let x = 0; x <= w + 6; x += 6 * D) { const u = x / w * fr2 + off; ctx[x ? 'lineTo' : 'moveTo'](x, base - amp * f(u)); }
        ctx.stroke(); ctx.globalAlpha = 1;
        // Brasier : un volcan au loin, cratère rougeoyant et panache
        if (dest === 'brasier' && li === 0) {
          const vx = ((w * 0.7 - camX * par * 40 * w / fr2) % (w * 1.6) + w * 1.6) % (w * 1.6) - w * 0.3, vy = base - amp * 1.9, vw = w * 0.22;
          ctx.fillStyle = mixC(gc, skyB, haze * 0.8); ctx.beginPath(); ctx.moveTo(vx - vw, base); ctx.lineTo(vx - vw * 0.12, vy); ctx.lineTo(vx + vw * 0.12, vy); ctx.lineTo(vx + vw, base); ctx.fill();
          const gg = ctx.createRadialGradient(vx, vy, 0, vx, vy, vw * 0.35); gg.addColorStop(0, `rgba(255,170,80,${(0.65 + 0.2 * Math.sin(M.t * 2)).toFixed(2)})`); gg.addColorStop(1, 'rgba(255,107,53,0)'); ctx.fillStyle = gg; ctx.fillRect(vx - vw * 0.35, vy - vw * 0.35, vw * 0.7, vw * 0.7);
          for (let i = 0; i < 7; i++) { const k = ((M.t * 0.05 + i / 7) % 1); ctx.fillStyle = `rgba(60,30,40,${(0.35 * (1 - k)).toFixed(2)})`; ctx.beginPath(); ctx.arc(vx + k * vw * 0.6, vy - k * h * 0.3, vw * (0.06 + k * 0.18), 0, 7); ctx.fill(); }
          ctx.strokeStyle = 'rgba(255,107,53,.5)'; ctx.lineWidth = 2 * D; ctx.beginPath(); ctx.moveTo(vx - vw * 0.05, vy); ctx.quadraticCurveTo(vx - vw * 0.2, vy + (base - vy) * 0.5, vx - vw * 0.35, base); ctx.stroke();
        }
      });
      // brume au ras de l'horizon
      const hz = ctx.createLinearGradient(0, base - h * 0.18, 0, base); hz.addColorStop(0, `rgba(${skyB.join(',')},0)`); hz.addColorStop(1, `rgba(${skyB.join(',')},${dest === 'opaline' || dest === 'givre' ? 0.15 : 0.45})`); ctx.fillStyle = hz; ctx.fillRect(0, base - h * 0.18, w, h * 0.18);
    }
    /* Couches du sol : dégradé, strates qui suivent la surface, détails propres à chaque monde. */
    function groundDress(x0, x1, step) {
      const D = dpr, h = H * D, gl2 = hexRgb(L.ground[1]);
      if (F.beau) B.solRoc(vue(0), L.ground[1], solChemin(x0, x1, step), wy(F.groundAt(camX)), 70);
      ctx.save(); ctx.beginPath(); ctx.moveTo(wx(x0), h); for (let x = x0; x <= x1; x += step) ctx.lineTo(wx(x), wy(F.groundAt(x))); ctx.lineTo(wx(x1), h); ctx.closePath(); ctx.clip();
      const top = wy(F.groundAt(camX)), gg = ctx.createLinearGradient(0, top, 0, top + Math.max(60 * D, 80 * zoom * D));
      gg.addColorStop(0, `rgba(${gl2.join(',')},.28)`); gg.addColorStop(1, 'rgba(0,0,0,.35)'); ctx.fillStyle = gg; ctx.fillRect(0, top - 40 * zoom * D, W * D, h);
      // strates
      if (!F.beau) [4, 10, 19, 32, 50].forEach((d, i) => { ctx.strokeStyle = `rgba(${(i % 2 ? [0, 0, 0] : gl2).join(',')},${(0.22 - i * 0.03).toFixed(2)})`; ctx.lineWidth = Math.max(1, (1.2 + i * 0.4) * zoom) * D; ctx.beginPath(); for (let x = x0; x <= x1; x += step) ctx[x === x0 ? 'moveTo' : 'lineTo'](wx(x), wy(F.groundAt(x) - d - 1.5 * Math.sin(x * 0.03 + i))); ctx.stroke(); });
      // détails, à des positions fixes du monde (hors zone de pose)
      const s0 = Math.floor(x0 / 37) * 37;
      for (let x = s0; x <= x1; x += 37) {
        if (Math.abs(x) < PAD + 8) continue;
        const n = Math.abs(Math.sin(x * 12.9898) * 43758.5453) % 1, gy = F.groundAt(x);
        if (dest === 'opaline' && n < 0.45) { const r = (3 + n * 12); ctx.fillStyle = 'rgba(10,10,20,.45)'; ctx.beginPath(); ctx.ellipse(wx(x), wy(gy - 0.3), r * zoom * D, r * 0.28 * zoom * D, 0, 0, Math.PI); ctx.fill(); ctx.strokeStyle = 'rgba(238,240,246,.35)'; ctx.lineWidth = Math.max(1, 0.5 * zoom) * D; ctx.beginPath(); ctx.ellipse(wx(x), wy(gy), r * zoom * D, r * 0.28 * zoom * D, 0, Math.PI, Math.PI * 2); ctx.stroke(); }
        if (dest === 'ocre' && n < 0.6) { ctx.fillStyle = n < 0.3 ? '#3a1a12' : '#7a3420'; ctx.beginPath(); ctx.ellipse(wx(x), wy(gy + 0.6), (1.2 + n * 3) * zoom * D, (0.8 + n * 1.5) * zoom * D, 0, Math.PI, Math.PI * 2); ctx.fill(); }
        if (dest === 'givre' && n < 0.5) { ctx.strokeStyle = `rgba(65,166,246,${(0.4 + 0.3 * Math.sin(M.t * 2 + x)).toFixed(2)})`; ctx.lineWidth = Math.max(1, 0.4 * zoom) * D; ctx.beginPath(); ctx.moveTo(wx(x), wy(gy)); ctx.lineTo(wx(x + 3), wy(gy - 6)); ctx.lineTo(wx(x - 2), wy(gy - 12 - n * 10)); ctx.stroke(); }
        if (dest === 'brasier' && n < 0.4) { ctx.strokeStyle = `rgba(255,107,53,${(0.35 + 0.3 * Math.sin(M.t * 1.6 + x)).toFixed(2)})`; ctx.lineWidth = Math.max(1, 0.6 * zoom) * D; ctx.beginPath(); ctx.moveTo(wx(x), wy(gy - 2)); ctx.lineTo(wx(x + 5), wy(gy - 9)); ctx.lineTo(wx(x + 2), wy(gy - 16)); ctx.stroke(); }
      }
      ctx.restore();
      // liseré de lumière sur la surface (soleil en haut)
      ctx.strokeStyle = `rgba(255,255,255,${dest === 'givre' ? 0.35 : 0.12})`; ctx.lineWidth = 1 * D; ctx.beginPath(); for (let x = x0; x <= x1; x += step) ctx[x === x0 ? 'moveTo' : 'lineTo'](wx(x), wy(F.groundAt(x)) + 1.5 * D); ctx.stroke();
    }
    /* Effets d'air : braises et chaleur sur Brasier, paillettes de givre, poussière fine d'Opaline soulevée par le moteur. */
    function airFx() {
      const D = dpr, w = W * D, h = H * D;
      if (dest === 'brasier') {
        for (let i = 0; i < 36; i++) { const s = STARS[i], y = h - (((M.t * (0.03 + s[2] * 0.03) + s[1]) % 1) * h), x = s[0] * w + Math.sin(M.t + i) * 10 * D; ctx.fillStyle = `rgba(255,${150 + (i % 4) * 20},80,${(0.5 * (y / h)).toFixed(2)})`; ctx.fillRect(x, y, 2 * D, 2 * D); }
        ctx.strokeStyle = 'rgba(255,180,120,.06)'; ctx.lineWidth = 3 * D; for (let j = 0; j < 6; j++) { const y = h * (0.7 + j * 0.05); ctx.beginPath(); for (let x = 0; x <= w; x += 20 * D) ctx[x ? 'lineTo' : 'moveTo'](x, y + Math.sin(x * 0.02 + M.t * 4 + j) * 3 * D); ctx.stroke(); }
      }
      if (dest === 'givre') for (let i = 0; i < 40; i++) { const s = STARS[i + 40], tw = Math.sin(M.t * 3 + i * 1.7); if (tw < 0.6) continue; ctx.fillStyle = `rgba(242,251,255,${((tw - 0.6) * 2).toFixed(2)})`; const x = s[0] * w, y = h * (0.55 + s[1] * 0.45); ctx.fillRect(x - 2 * D, y, 4 * D, 1 * D); ctx.fillRect(x, y - 2 * D, 1 * D, 4 * D); }
      if (dest === 'opaline' && v.thr > 0.1 && !v.dead) { const alt = v.y - F.groundAt(v.x); if (alt < 60) for (let i = 0; i < 3; i++) parts.push({ x: v.x + (rnd() - 0.5) * 4, y: F.groundAt(v.x) + 0.3, vx: (rnd() < 0.5 ? -1 : 1) * (10 + rnd() * 25), vy: 2 + rnd() * 4, l: 1.2, c: 'w', col: '#b9bdcb' }); }
    }
    function skyBody() {
      const D = dpr, m = Math.min(W, H);
      if (F.beau && dest === 'opaline' && B.astre(ctx, 'garock', W * 0.78 * D, H * 0.2 * D, m * 0.16 * D)) { B.halo(ctx, W * 0.12 * D, H * 0.12 * D, m * 0.34 * D, '#ffeec4', 0.9); return; }
      if (F.beau && dest === 'givre' && B.astre(ctx, 'colosse', W * 0.72 * D, H * 0.14 * D, m * 0.28 * D, 0, true)) return;
      if (F.beau && dest === 'ocre' && B.astre(ctx, 'garock', W * 0.82 * D, H * 0.16 * D, m * 0.04 * D)) { B.halo(ctx, W * 0.2 * D, H * 0.2 * D, m * 0.36 * D, '#ffe2b4', 0.75); return; }
      if (dest === 'opaline') { // Garock énorme dans le ciel d'Opaline, mi-éclairée
        const cx = W * 0.78 * D, cy = H * 0.2 * D, r = m * 0.16 * D;
        const hg = ctx.createRadialGradient(cx, cy, r * 0.95, cx, cy, r * 1.25); hg.addColorStop(0, 'rgba(127,209,199,.35)'); hg.addColorStop(1, 'rgba(127,209,199,0)'); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(cx, cy, r * 1.25, 0, 7); ctx.fill();
        const gg = ctx.createRadialGradient(cx - r * 0.45, cy - r * 0.3, r * 0.1, cx, cy, r); gg.addColorStop(0, '#5fb3a3'); gg.addColorStop(0.6, '#1d5e57'); gg.addColorStop(1, '#0a1f1d'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip(); ctx.fillStyle = 'rgba(230,240,235,.35)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(cx - r * 0.5 + ((M.t * 2 + i * 37) % (r * 1.6)), cy - r * 0.6 + i * r * 0.3, r * 0.35, r * 0.06, 0, 0, 7); ctx.fill(); }
        const sh = ctx.createLinearGradient(cx - r, cy, cx + r, cy); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(0.55, 'rgba(0,0,0,.1)'); sh.addColorStop(1, 'rgba(0,0,0,.75)'); ctx.fillStyle = sh; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); ctx.restore();
        const sg = ctx.createRadialGradient(W * 0.12 * D, H * 0.12 * D, 0, W * 0.12 * D, H * 0.12 * D, m * 0.3 * D); sg.addColorStop(0, 'rgba(255,246,214,.9)'); sg.addColorStop(0.08, 'rgba(255,230,170,.4)'); sg.addColorStop(1, 'rgba(255,220,160,0)'); ctx.fillStyle = sg; ctx.fillRect(0, 0, W * D, H * D);
        return;
      }
      if (dest === 'givre') {
        const cx = W * 0.72 * D, cy = H * 0.12 * D, r = m * 0.32 * D;
        const gg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r); gg.addColorStop(0, '#f2b134'); gg.addColorStop(1, '#8a4f22');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip(); ctx.strokeStyle = 'rgba(90,40,15,.35)';
        for (let i = -3; i <= 3; i++) { ctx.lineWidth = (6 + Math.abs(i) * 2) * D; ctx.beginPath(); ctx.ellipse(cx, cy + i * r * 0.22, r * 1.1, r * 0.06, -0.12, 0, 7); ctx.stroke(); }
        ctx.restore();
        ctx.strokeStyle = 'rgba(242,177,52,.4)'; ctx.lineWidth = 3 * D; ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.5, r * 0.22, -0.12, 0, 7); ctx.stroke();
        return;
      }
      if (dest === 'brasier') { // soleil énorme et blanc, chaleur qui ondule
        const cx = W * 0.25 * D, cy = H * 0.1 * D, r = m * 0.12 * D;
        const gg = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 4); gg.addColorStop(0, 'rgba(255,240,200,.95)'); gg.addColorStop(0.25, 'rgba(255,205,117,.45)'); gg.addColorStop(1, 'rgba(255,107,53,0)');
        ctx.fillStyle = gg; ctx.fillRect(0, 0, W * D, H * D);
        ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.arc(cx, cy, r * (1 + 0.02 * Math.sin(M.t * 3)), 0, 7); ctx.fill();
        return;
      }
      const r0 = m * (dest === 'ocre' ? 0.025 : 0.06) * D;
      ctx.fillStyle = '#1d5e57'; ctx.beginPath(); ctx.arc(W * 0.82 * D, H * 0.16 * D, r0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(127,209,199,.4)'; ctx.lineWidth = 2 * D; ctx.stroke();
      if (dest === 'ocre') { const gg = ctx.createRadialGradient(W * 0.2 * D, H * 0.2 * D, 0, W * 0.2 * D, H * 0.2 * D, m * 0.25 * D); gg.addColorStop(0, 'rgba(255,217,168,.5)'); gg.addColorStop(1, 'rgba(255,217,168,0)'); ctx.fillStyle = gg; ctx.fillRect(0, 0, W * D, H * D); }
    }
    /* Mini-jeux de navigation : couloir d'astéroïdes (vue de côté) et fronde de Colosse (vue de dessus). */
    /* Bandeau de zone commun aux mini-jeux longs. */
    /* Bouclier à attraper (couloir d'Ocre, retours de test 5). */
    function drawShieldPick(x, y, r, t) {
      const p = 1 + 0.12 * Math.sin(t * 5);
      if (F.beau) B.halo(ctx, x, y, r * 3.4, '#ffcf5c', 0.5 + 0.2 * Math.sin(t * 5));
      const gl = ctx.createRadialGradient(x, y, 0, x, y, r * 3); gl.addColorStop(0, 'rgba(255,207,92,.45)'); gl.addColorStop(1, 'rgba(255,207,92,0)'); ctx.fillStyle = gl; ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
      ctx.save(); ctx.translate(x, y); ctx.scale(p, p);
      ctx.fillStyle = '#e8d44d'; ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.85, -r * 0.6); ctx.lineTo(r * 0.7, r * 0.3); ctx.lineTo(0, r); ctx.lineTo(-r * 0.7, r * 0.3); ctx.lineTo(-r * 0.85, -r * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8a6a1a'; ctx.fillRect(-r * 0.1, -r * 0.6, r * 0.2, r * 1.2); ctx.fillRect(-r * 0.45, -r * 0.15, r * 0.9, r * 0.2);
      ctx.restore();
    }
    /* Missile des anneaux (retours de test 5) : à ramasser (halo qui pulse) ou en vol (flamme). */
    function drawMissile(x, y, r, fly, pick, t) {
      if (pick) { const gl = ctx.createRadialGradient(x, y, 0, x, y, r * 3); gl.addColorStop(0, 'rgba(255,138,91,.45)'); gl.addColorStop(1, 'rgba(255,138,91,0)'); ctx.fillStyle = gl; ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); }
      ctx.save(); ctx.translate(x, y); if (pick) ctx.rotate(Math.sin(t * 3) * 0.25);
      if (fly && F.beau) { B.halo(ctx, -r * 1.4, 0, r * 2, '#ff9a40', 0.6); B.flamme(ctx, -r * 1.15, 0, Math.PI, r * (2 + Math.random()), r * 0.6); }
      else if (fly) { ctx.fillStyle = 'rgba(255,207,92,.9)'; ctx.beginPath(); ctx.moveTo(-r * 1.2, -r * 0.25); ctx.lineTo(-r * (2.4 + Math.random()), 0); ctx.lineTo(-r * 1.2, r * 0.25); ctx.fill(); }
      ctx.fillStyle = '#e6e8ef'; ctx.fillRect(-r * 1.2, -r * 0.28, r * 1.9, r * 0.56);
      ctx.fillStyle = '#ff5d5d'; ctx.beginPath(); ctx.moveTo(r * 0.7, -r * 0.28); ctx.lineTo(r * 1.3, 0); ctx.lineTo(r * 0.7, r * 0.28); ctx.fill();
      ctx.fillStyle = '#ff8a5b'; ctx.beginPath(); ctx.moveTo(-r * 1.2, -r * 0.28); ctx.lineTo(-r * 1.5, -r * 0.6); ctx.lineTo(-r * 0.8, -r * 0.28); ctx.moveTo(-r * 1.2, r * 0.28); ctx.lineTo(-r * 1.5, r * 0.6); ctx.lineTo(-r * 0.8, r * 0.28); ctx.fill();
      ctx.restore();
    }
    function zoneBanner(t, n, sub, col) {
      if (!(t > 0)) return;
      const D = dpr, w = W * D, h = H * D;
      ctx.globalAlpha = Math.min(1, t); ctx.fillStyle = col || '#ffb547'; ctx.textAlign = 'center';
      ctx.font = `700 ${22 * D}px 'Chakra Petch', sans-serif`; ctx.fillText(n, w / 2, h * 0.2);
      if (sub) { ctx.font = `500 ${12 * D}px 'JetBrains Mono', monospace`; ctx.fillText(sub, w / 2, h * 0.2 + 20 * D); }
      ctx.textAlign = 'left'; ctx.globalAlpha = 1;
    }
    function drawRock(ax, ay, r, a, col, light) {
      if (F.beau && B.rocher(ctx, ax, ay, r, a.a, col, a.sh.length + Math.round(a.sh[0] * 40), light[0] > 0)) return;
      ctx.fillStyle = col; ctx.beginPath(); a.sh.forEach((k, j) => { const an = a.a + j / a.sh.length * Math.PI * 2; ctx[j ? 'lineTo' : 'moveTo'](ax + Math.cos(an) * r * k, ay + Math.sin(an) * r * k); }); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.clip();
      const lg = ctx.createRadialGradient(ax + r * light[0], ay + r * light[1], 0, ax + r * light[0], ay + r * light[1], r * 1.5); lg.addColorStop(0, light[2]); lg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = lg; ctx.fillRect(ax - r * 1.6, ay - r * 1.6, r * 3.2, r * 3.2);
      const sg = ctx.createRadialGradient(ax - r * light[0], ay - r * light[1], 0, ax - r * light[0], ay - r * light[1], r * 1.3); sg.addColorStop(0, 'rgba(5,10,25,.55)'); sg.addColorStop(1, 'rgba(5,10,25,0)'); ctx.fillStyle = sg; ctx.fillRect(ax - r * 1.6, ay - r * 1.6, r * 3.2, r * 3.2);
      ctx.restore();
    }
    /* Givre : au ras des anneaux de Colosse, éclairés par le Soleil en haut à droite. */
    function drawAnneaux(dt) {
      const D = dpr, w = W * D, h = H * D, C = M.an, t = C ? C.t : 0, sc = C ? C.scroll : 0;
      const bg = ctx.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#03050c'); bg.addColorStop(1, '#0b1224'); ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      { const sg = ctx.createRadialGradient(w * 0.95, h * 0.02, 0, w * 0.95, h * 0.02, w * 0.6); sg.addColorStop(0, 'rgba(255,244,214,.35)'); sg.addColorStop(0.25, 'rgba(255,214,150,.12)'); sg.addColorStop(1, 'rgba(255,214,150,0)'); ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h); }
      STARS.forEach(([sx, sy, r], i) => { const l = i % 3; ctx.globalAlpha = 0.2 + 0.2 * l; ctx.fillStyle = '#fff'; const x = (((sx - sc * [0.02, 0.05, 0.1][l]) % 1) + 1) % 1; ctx.fillRect(x * w, sy * h * 0.8, r * D, r * D); });
      ctx.globalAlpha = 1;
      // Colosse en bas : bandes, terminateur, halo d'atmosphère
      const R = Math.max(w, h) * 0.95, pcx = w * 0.4, pcy = h * 0.9 + R;
      { const hg = ctx.createRadialGradient(pcx, pcy, R * 0.98, pcx, pcy, R * 1.08); hg.addColorStop(0, 'rgba(255,190,110,.45)'); hg.addColorStop(1, 'rgba(255,190,110,0)'); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(pcx, pcy, R * 1.08, 0, 7); ctx.fill(); }
      ctx.save(); ctx.beginPath(); ctx.arc(pcx, pcy, R, 0, 7); ctx.clip();
      if (F.beau && B.art('bandes')) { ctx.fillStyle = '#b8743a'; B.sansVolume(ctx, () => ctx.fillRect(0, pcy - R, w, R)); B.bande(ctx, 'bandes', sc * w * 0.06 + t * 6 * D, pcy - R + h * 0.34, h * 0.34, w); const ag = ctx.createRadialGradient(pcx, pcy, R * 0.955, pcx, pcy, R); ag.addColorStop(0, 'rgba(255,214,150,0)'); ag.addColorStop(1, 'rgba(255,228,180,.75)'); ctx.fillStyle = ag; ctx.fillRect(0, pcy - R, w, h * 0.3); }
      else {
      ctx.fillStyle = '#8a4f22'; ctx.fillRect(0, pcy - R, w, R);
      const bands = ['#c98a45', '#a8642e', '#e0b067', '#93542a', '#d39a52', '#b8743a'];
      for (let i = 0; i < 14; i++) { const y = pcy - R + i * 9 * D + Math.sin(t * 0.2 + i) * 2 * D; ctx.fillStyle = bands[i % bands.length]; ctx.globalAlpha = 0.55; ctx.fillRect(0, y, w, 6 * D + (i % 3) * 3 * D); } }
      ctx.globalAlpha = 1;
      const tg = ctx.createLinearGradient(w, pcy - R, 0, pcy - R + h * 0.1); tg.addColorStop(0, 'rgba(255,240,210,.25)'); tg.addColorStop(0.5, 'rgba(0,0,0,0)'); tg.addColorStop(1, 'rgba(10,5,20,.6)'); ctx.fillStyle = tg; ctx.fillRect(0, pcy - R, w, h * 0.2);
      ctx.restore();
      // le plan des anneaux, presque vu par la tranche : bandes de poussière de glace qui défilent
      ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-0.06); ctx.translate(-w / 2, -h / 2);
      const RB = [[0.12, 0.05, 0.05, '#cfd8e6'], [0.3, 0.09, 0.08, '#e4d6bd'], [0.52, 0.12, 0.1, '#d9cdb5'], [0.74, 0.07, 0.07, '#c6d3e4']];
      RB.forEach(([y0, hh, op, col], j) => {
        const g2 = ctx.createLinearGradient(0, (y0 - hh) * h, 0, (y0 + hh) * h); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(0.5, col); g2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = op * (C && C.zone === 2 && j === 2 ? 0.25 : 1); ctx.fillStyle = g2; ctx.fillRect(-w * 0.1, (y0 - hh) * h, w * 1.2, hh * 2 * h);
        ctx.globalAlpha = 0.35; ctx.fillStyle = col;
        for (let i = 0; i < 40; i++) { const s = STARS[(i + j * 40) % 160], x = (((s[0] - sc * (0.25 + j * 0.12)) % 1) + 1) % 1; ctx.fillRect(x * w, (y0 + (s[1] - 0.5) * hh * 1.6) * h, (1 + s[2]) * D, 1 * D); }
      });
      ctx.restore(); ctx.globalAlpha = 1;
      if (!C) return;
      // couloir de la fronde (vert), tracé sur l'avenir proche
      const spd = C.spd || 0.25;
      ctx.beginPath();
      const up = [], dn = [];
      for (let x = 0; x <= w + 8; x += 10 * D) { const tt = Math.max(0, t + (x / w - C.x) / spd), [cc, hw] = anCorr(tt); up.push([x, (cc - hw) * h]); dn.push([x, (cc + hw) * h]); }
      up.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); dn.slice().reverse().forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath();
      ctx.fillStyle = C.inC ? 'rgba(70,224,160,.1)' : 'rgba(70,224,160,.06)'; ctx.fill();
      ctx.strokeStyle = 'rgba(70,224,160,.5)'; ctx.lineWidth = 1.5 * D; ctx.setLineDash([8 * D, 7 * D]);
      for (const L2 of [up, dn]) { ctx.beginPath(); L2.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.stroke(); }
      ctx.setLineDash([]);
      // missiles à ramasser (retours de test 5) et missiles tirés
      for (const c of C.ice) drawMissile(c.x * w, c.y * h, 0.02 * h, 0, true, t);
      for (const s of C.shots) drawMissile(s.x * w, s.y * h, 0.016 * h, 1, false, t);
      // blocs de glace, éclairés en haut à droite, ombrés en bas à gauche
      for (const b of C.blk) drawRock(b.x * w, b.y * h, b.r * h, b, ['#9fbcd4', '#b9d3e6', '#d4e6f2'][Math.floor(b.z * 3)], [0.45, -0.45, 'rgba(255,250,235,.7)']);
      // capsule
      const sx = C.x * w, sy = C.y * h, sr = 0.022 * h;
      if (C.inC) { ctx.strokeStyle = 'rgba(70,224,160,.35)'; ctx.lineWidth = 3 * D; ctx.beginPath(); ctx.moveTo(sx - sr, sy); ctx.lineTo(sx - sr * (6 + 3 * C.sp), sy); ctx.stroke(); }
      if (!(C.inv > 0 && Math.floor(C.inv * 12) % 2)) {
        if (C.th > 0) { ctx.fillStyle = 'rgba(255,207,92,.85)'; ctx.beginPath(); ctx.moveTo(sx - sr * 0.4, sy + sr * 0.6); ctx.lineTo(sx, sy + sr * (2 + Math.random())); ctx.lineTo(sx + sr * 0.4, sy + sr * 0.6); ctx.fill(); }
        if (F.beau) { B.flamme(ctx, sx - sr, sy, Math.PI, sr * (1.6 + 1.6 * C.sp + Math.random() * 0.5), sr); B.capsule(ctx, sx, sy, sr * 1.02, 0, C.inC ? '#46e0a0' : '#ffb547'); }
        else {
        ctx.fillStyle = 'rgba(255,207,92,.5)'; ctx.beginPath(); ctx.moveTo(sx - sr, sy - sr * 0.35); ctx.lineTo(sx - sr * (1.6 + C.sp + Math.random() * 0.5), sy); ctx.lineTo(sx - sr, sy + sr * 0.35); ctx.fill();
        ctx.fillStyle = '#f4f5f9'; ctx.beginPath(); ctx.moveTo(sx + sr * 1.3, sy); ctx.lineTo(sx - sr, sy - sr * 0.7); ctx.lineTo(sx - sr, sy + sr * 0.7); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(40,50,80,.35)'; ctx.beginPath(); ctx.moveTo(sx + sr * 1.3, sy); ctx.lineTo(sx - sr, sy + sr * 0.7); ctx.lineTo(sx - sr, sy + sr * 0.1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = C.inC ? '#46e0a0' : '#ffb547'; ctx.beginPath(); ctx.arc(sx + sr * 0.15, sy - sr * 0.1, sr * 0.2, 0, 7); ctx.fill(); }
      }
      for (const p of C.fx) { p.cx += p.vx * dt; p.cy += p.vy * dt; p.l -= dt; ctx.globalAlpha = Math.max(0, p.l); ctx.fillStyle = p.boom ? (p.l > 0.5 ? '#ffcf5c' : '#ff8a3d') : '#dff4ff'; ctx.fillRect(p.cx * w, p.cy * h, 3 * D, 3 * D); }
      ctx.globalAlpha = 1; C.fx = C.fx.filter(p => p.l > 0);
      // trop près de Colosse : la lueur rouge monte
      if (C.y > 0.8) { const k = (C.y - 0.8) / 0.15, rg = ctx.createLinearGradient(0, h * 0.7, 0, h); rg.addColorStop(0, 'rgba(255,93,93,0)'); rg.addColorStop(1, `rgba(255,93,93,${(0.45 * k).toFixed(2)})`); ctx.fillStyle = rg; ctx.fillRect(0, h * 0.7, w, h * 0.3); }
      zoneBanner(C.zoneT, AN_ZONES[Math.max(0, C.zone)][1], `zone ${C.zone + 1} / 4`, '#9fe3ff');
    }
    /* Brasier : vue de dessus, la capsule au centre, le Soleil qui crache ses salves. */
    function drawTempete(dt) {
      const D = dpr, w = W * D, h = H * D, T = M.ts, t = T ? T.t : 0, cx = w / 2, cy = h * 0.52, R0 = Math.min(w, h) * 0.44;
      ctx.fillStyle = '#040306'; ctx.fillRect(0, 0, w, h);
      { const ng = ctx.createRadialGradient(w * 0.2, h * 0.8, 0, w * 0.2, h * 0.8, w * 0.7); ng.addColorStop(0, 'rgba(120,30,40,.18)'); ng.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = ng; ctx.fillRect(0, 0, w, h); }
      STARS.forEach(([sx, sy, r], i) => { ctx.globalAlpha = 0.25 + 0.3 * ((i * 7) % 3) / 2; ctx.fillStyle = '#fff'; ctx.fillRect(sx * w, sy * h, r * D, r * D); });
      ctx.globalAlpha = 1;
      const sun = T ? T.sun : Math.PI, live = T && T.si >= 0 && t >= TS_SALVO[T.si][0];
      // le Soleil, hors champ, dans la direction des salves : couronne, jets, et il s'embrase pendant une salve
      { const far = Math.max(w, h) * 0.78, sxp = cx + Math.cos(sun) * far, syp = cy + Math.sin(sun) * far, fl = live ? 1 : T && T.warn > 0 ? 0.6 + 0.4 * Math.sin(t * 20) : 0.35;
        const sg = ctx.createRadialGradient(sxp, syp, 0, sxp, syp, far * (0.75 + 0.15 * fl)); sg.addColorStop(0, '#fffbe8'); sg.addColorStop(0.12, `rgba(255,226,140,${0.9})`); sg.addColorStop(0.35, `rgba(255,150,60,${0.25 + 0.2 * fl})`); sg.addColorStop(1, 'rgba(255,107,53,0)');
        ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = `rgba(255,214,140,${0.06 + 0.08 * fl})`; ctx.lineWidth = 3 * D;
        for (let i = 0; i < 18; i++) { const a = sun + Math.PI + (i / 18 - 0.5) * 1.4 + Math.sin(t * 0.7 + i) * 0.04, L2 = far * (0.6 + 0.3 * ((i * 37) % 10) / 10); ctx.beginPath(); ctx.moveTo(sxp, syp); ctx.lineTo(sxp + Math.cos(a) * L2, syp + Math.sin(a) * L2); ctx.stroke(); }
        // second foyer pendant les éruptions doubles
        if (T && T.si >= 5) { const a2 = sun + Math.PI * 0.5, x2 = cx + Math.cos(a2) * far, y2 = cy + Math.sin(a2) * far, g2 = ctx.createRadialGradient(x2, y2, 0, x2, y2, far * 0.55); g2.addColorStop(0, 'rgba(255,140,90,.55)'); g2.addColorStop(1, 'rgba(255,107,53,0)'); ctx.fillStyle = g2; ctx.fillRect(0, 0, w, h); }
      }
      // Brasier, qui grossit droit devant
      { const pr = h * (0.03 + 0.07 * Math.min(1, t / TS_DUR)), bx = w * 0.86, by = h * 0.16, bg2 = ctx.createRadialGradient(bx - pr * 0.4, by - pr * 0.4, pr * 0.1, bx, by, pr); bg2.addColorStop(0, '#ffb36b'); bg2.addColorStop(1, '#7a1f12'); if (!B.astre(ctx, 'brasier', bx, by, pr)) { ctx.fillStyle = bg2; ctx.beginPath(); ctx.arc(bx, by, pr, 0, 7); ctx.fill(); } ctx.fillStyle = 'rgba(255,160,100,.6)'; ctx.font = `600 ${11 * D}px 'Chakra Petch', sans-serif`; ctx.fillText('BRASIER', bx - pr, by + pr + 14 * D); }
      // anneau radar et repères
      ctx.strokeStyle = 'rgba(255,181,71,.12)'; ctx.lineWidth = 1 * D; ctx.setLineDash([3 * D, 6 * D]); ctx.beginPath(); ctx.arc(cx, cy, R0, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, R0 * 0.5, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      if (!T) return;
      // flèche d'alerte : d'où vient la prochaine salve
      if (T.warn > 0 || live) {
        const pulse = T.warn > 0 ? 0.5 + 0.5 * Math.sin(t * 18) : 0.35;
        for (const a of T.si >= 5 ? [sun, sun + Math.PI * 0.5] : [sun]) {
          const ax = cx + Math.cos(a) * R0 * 1.05, ay = cy + Math.sin(a) * R0 * 1.05;
          ctx.fillStyle = `rgba(255,93,93,${pulse})`; ctx.save(); ctx.translate(ax, ay); ctx.rotate(a + Math.PI); ctx.beginPath(); ctx.moveTo(14 * D, 0); ctx.lineTo(-8 * D, -10 * D); ctx.lineTo(-8 * D, 10 * D); ctx.closePath(); ctx.fill(); ctx.restore();
          ctx.strokeStyle = `rgba(255,93,93,${pulse * 0.4})`; ctx.lineWidth = 10 * D; ctx.beginPath(); ctx.arc(cx, cy, R0 * 1.05, a - 0.35, a + 0.35); ctx.stroke();
        }
      }
      // particules : traits incandescents
      for (const p of T.p) {
        const x = cx + Math.cos(p.a) * p.d * R0, y = cy + Math.sin(p.a) * p.d * R0, L2 = (p.big ? 26 : 16) * D;
        const g3 = ctx.createLinearGradient(x, y, x + Math.cos(p.a) * L2, y + Math.sin(p.a) * L2); g3.addColorStop(0, p.big ? '#fff2c0' : '#ffe9a8'); g3.addColorStop(1, 'rgba(255,107,53,0)');
        ctx.strokeStyle = g3; ctx.lineWidth = (p.big ? 3.5 : 2) * D; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(p.a) * L2, y + Math.sin(p.a) * L2); ctx.stroke();
      }
      for (const f of T.fx) { ctx.globalAlpha = Math.max(0, f.l / 0.4); ctx.fillStyle = f.c; ctx.fillRect(cx + Math.cos(f.a) * f.d * R0, cy + Math.sin(f.a) * f.d * R0, 2.5 * D, 2.5 * D); }
      ctx.globalAlpha = 1;
      // capsule : chauffe au rouge, radiateurs quand Espace
      const u = 11 * D, halfW = tsHalf(T);
      if (T.imp > 0 || T.flash > 0) { const k3 = Math.min(1, T.imp / TS_MAX + T.flash * 2), hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, u * 4); hg.addColorStop(0, `rgba(255,80,40,${(0.6 * k3).toFixed(2)})`); hg.addColorStop(1, 'rgba(255,80,40,0)'); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(cx, cy, u * 4, 0, 7); ctx.fill(); }
      if (F.beau) B.capsule(ctx, cx, cy, u * 1.05, -Math.PI + 0.3, '#46e0a0'); else {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-Math.PI / 2 + 0.3);

      const cg = ctx.createLinearGradient(-u, -u, u, u); cg.addColorStop(0, '#ffffff'); cg.addColorStop(1, '#8c90a8'); ctx.fillStyle = cg;
      ctx.beginPath(); ctx.moveTo(0, -u * 1.1); ctx.lineTo(u * 0.75, u * 0.7); ctx.lineTo(-u * 0.75, u * 0.7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#46e0a0'; ctx.fillRect(-u * 0.15, -u * 0.2, u * 0.3, u * 0.3);
      ctx.restore(); }
      // bouclier
      const sr = 0.17 * R0;
      if (!T.down) {
        ctx.strokeStyle = `rgba(255,213,110,${(0.25 + 0.75 * T.en).toFixed(2)})`; ctx.lineWidth = (3 + 5 * T.en) * D; ctx.lineCap = 'round';
        ctx.shadowColor = '#ffd56e'; ctx.shadowBlur = 14 * D * T.en; ctx.beginPath(); ctx.arc(cx, cy, sr, T.sh - halfW, T.sh + halfW); ctx.stroke(); ctx.shadowBlur = 0; ctx.lineCap = 'butt';
      } else { ctx.strokeStyle = 'rgba(255,213,110,.3)'; ctx.lineWidth = 2 * D; ctx.setLineDash([4 * D, 5 * D]); ctx.beginPath(); ctx.arc(cx, cy, sr, T.sh - halfW, T.sh + halfW); ctx.stroke(); ctx.setLineDash([]); }
      zoneBanner(M.zoneT, M.zoneN || '', T.si >= 5 ? 'éruption double' : 'bouclier vers la flèche rouge', '#ff8a5c');
    }
    /* L'Arche : vue depuis la capsule, en perspective. La capsule tourne avec A et E : tout le décor tourne à l'écran. */
    function drawAmarrage(dt) {
      const D = dpr, w = W * D, h = H * D, A = M.am, cx = w / 2, cy = h * 0.5, f = Math.min(w, h) * 0.9;
      const cr = A ? A.cr * Math.PI / 180 : 0, t = A ? A.t : 0;
      ctx.fillStyle = '#020309'; ctx.fillRect(0, 0, w, h);
      const rot = (x, y) => { const c = Math.cos(-cr), s = Math.sin(-cr); return [x * c - y * s, x * s + y * c]; };
      // beau style : le ciel tourne dans le même sens que l'Arche quand la capsule tourne (le style 2D garde l'ancien sens)
      const sky = (x, y) => { if (!F.beau) { const [a, b] = rot(x - 0.5, y - 0.5); return [cx + a * Math.max(w, h) * 1.3, cy + b * Math.max(w, h) * 1.3]; } const [a, b] = rot(x - 0.5, 0.5 - y); return [cx + a * Math.max(w, h) * 1.3, cy - b * Math.max(w, h) * 1.3]; };
      const bel = !!(F.beau && B.amarrage.pret());
      STARS.forEach(([sx, sy, r], i) => { const [x, y] = sky(sx, sy); ctx.globalAlpha = 0.3 + 0.3 * (i % 3) / 2; ctx.fillStyle = '#fff'; ctx.fillRect(x, y, r * D, r * D); });
      ctx.globalAlpha = 1;
      // Colosse en fond, éclairé d'en haut à gauche
      { const [px, py] = sky(0.85, 0.95), pr = Math.max(w, h) * 0.5, pg = ctx.createRadialGradient(px - pr * 0.45, py - pr * 0.45, pr * 0.1, px, py, pr); pg.addColorStop(0, '#f2c27a'); pg.addColorStop(0.55, '#b8743a'); pg.addColorStop(1, '#2a160c');
        const hg = ctx.createRadialGradient(px, py, pr * 0.97, px, py, pr * 1.08); hg.addColorStop(0, 'rgba(255,200,130,.35)'); hg.addColorStop(1, 'rgba(255,200,130,0)'); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(px, py, pr * 1.08, 0, 7); ctx.fill();
        if (!B.astre(ctx, 'colosse', px, py, pr, cr - 0.1, true)) {
        ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.clip(); ctx.translate(px, py); ctx.rotate(-cr - 0.3); ctx.globalAlpha = 0.18; ctx.fillStyle = '#5a3216'; for (let i = -8; i < 8; i++) ctx.fillRect(-pr, i * pr * 0.11, pr * 2, pr * 0.04); ctx.restore(); ctx.globalAlpha = 1;
        ctx.save(); ctx.translate(px, py); ctx.rotate(-cr - 0.3); ctx.strokeStyle = 'rgba(230,205,160,.35)'; ctx.lineWidth = 5 * D; ctx.beginPath(); ctx.ellipse(0, 0, pr * 1.7, pr * 0.22, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); ctx.restore(); }
      }
      { const lg = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.5); lg.addColorStop(0, 'rgba(255,240,210,.18)'); lg.addColorStop(1, 'rgba(255,240,210,0)'); ctx.fillStyle = lg; ctx.fillRect(0, 0, w, h); }
      // retours de test 6 : soleil lointain avec reflet, et Givre qui passe au loin
      { const [sx, sy] = sky(0.12, 0.1), sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, w * 0.22); sg.addColorStop(0, 'rgba(255,250,235,.9)'); sg.addColorStop(0.08, 'rgba(255,230,180,.35)'); sg.addColorStop(1, 'rgba(255,220,160,0)'); ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
        const [gx, gy] = sky(0.3 + 0.0006 * t, 0.62), gr = Math.min(w, h) * 0.035; if (!B.astre(ctx, 'givre', gx, gy, gr)) { ctx.fillStyle = '#9fe3ff'; ctx.beginPath(); ctx.arc(gx, gy, gr, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(2,3,9,.55)'; ctx.beginPath(); ctx.arc(gx + gr * 0.4, gy + gr * 0.3, gr, 0, 7); ctx.fill(); } }
      if (!A) return;
      const P = (X, Y, z) => { const zz = Math.max(0.6, z), [a, b] = rot((X - A.x) / zz * f, (Y - A.y) / zz * f); return [cx + a, cy - b]; };
      const Ps = z => f / Math.max(0.6, z);
      const zp = bel ? Math.max(0, A.d) + 4 : Math.max(0.6, A.d); // beau style : l'œil est 4 m derrière le nez, on voit le port jusqu'au contact
      // poussière et paillettes de glace qui défilent : on sent la vitesse d'approche
      for (const p of A.dust) { const [x1, y1] = P(p.x + A.x, p.y + A.y, p.z), [x2, y2] = P(p.x + A.x, p.y + A.y, p.z + 0.8 + A.vz * 0.6); ctx.strokeStyle = `rgba(220,230,255,${Math.min(0.7, 6 / p.z).toFixed(2)})`; ctx.lineWidth = Math.max(1, 2.5 * D / Math.sqrt(p.z)); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
      const ecrit = (s2, x, y) => { if (bel) { ctx.save(); ctx.lineJoin = 'round'; ctx.lineWidth = 5 * D; ctx.strokeStyle = 'rgba(4,10,14,.82)'; ctx.strokeText(s2, x, y); ctx.restore(); } ctx.fillText(s2, x, y); }; // contour sombre : lisible sur le métal clair
      const vue = { dock: A.dock, P, Ps, zp, cr, t, D, pr: A.pr, ok: Math.abs((((A.pr - A.cr) % 90) + 135) % 90 - 45) <= 6 };
      if (bel) B.amarrage.vaisseau(ctx, vue);
      // anneau de gravité, derrière la face d'amarrage (20 m plus loin), qui tourne
      if (!bel) { const z = zp + 20, k = Ps(z), [ox, oy] = P(0, 0, z);
        ctx.strokeStyle = '#3a3f55'; ctx.lineWidth = Math.max(1, 5 * k); ctx.beginPath(); ctx.arc(ox, oy, 30 * k, 0, 7); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,240,210,.25)'; ctx.lineWidth = Math.max(1, 1.6 * k); ctx.beginPath(); ctx.arc(ox, oy, 30 * k, Math.PI * 1.05 - cr, Math.PI * 1.6 - cr); ctx.stroke();
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + t * 0.05; const [x1, y1] = P(Math.cos(a) * 9, Math.sin(a) * 9, z), [x2, y2] = P(Math.cos(a) * 30, Math.sin(a) * 30, z); ctx.strokeStyle = '#2b2f40'; ctx.lineWidth = Math.max(1, 1.2 * k); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          const [wx2, wy2] = P(Math.cos(a + 0.26) * 30, Math.sin(a + 0.26) * 30, z); ctx.fillStyle = (Math.floor(t * 2 + i) % 3) ? '#ffd56e' : '#5a5f7e'; ctx.fillRect(wx2 - k, wy2 - k, 2 * k + 1, 2 * k + 1); }
      }
      // retours de test 6 : l'Arche derrière la face d'amarrage, six sections colorées qui s'enfoncent, hublots et feux
      if (!bel) { const SEC = F.ARCHE.sec;
        for (let i = SEC.length - 1; i >= 0; i--) {
          const z = zp + 4 + i * 4.2, k = Ps(z), [ox, oy] = P(0, 0, z), r = 12.5 * k;
          ctx.fillStyle = i % 2 ? '#22273a' : '#2a3047'; ctx.beginPath(); ctx.arc(ox, oy, r, 0, 7); ctx.fill();
          ctx.strokeStyle = SEC[i].c; ctx.globalAlpha = 0.75; ctx.lineWidth = Math.max(1, 0.5 * k); ctx.beginPath(); ctx.arc(ox, oy, r, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
          for (let j = 0; j < 10; j++) { const a = j / 10 * Math.PI * 2 - cr + i * 0.3, lit = (j + i * 3 + Math.floor(t * 0.7)) % 7 !== 0; ctx.fillStyle = lit ? '#fff3c4' : '#3a3f55'; ctx.beginPath(); ctx.arc(ox + Math.cos(a) * r * 0.86, oy + Math.sin(a) * r * 0.86, Math.max(1, 0.32 * k), 0, 7); ctx.fill(); }
        }
        // feux de position rouge et vert qui clignotent au bord de la proue
        const k0 = Ps(zp + 1), [bx, by] = P(0, 0, zp + 1), bl = Math.floor(t * 1.5) % 2;
        [[-1, '#ff5d5d'], [1, '#46e0a0']].forEach(([sg, c]) => { const [ax2, ay2] = rot(sg * 11.5 * k0, 0); ctx.fillStyle = c; ctx.globalAlpha = bl ? 1 : 0.25; ctx.beginPath(); ctx.arc(bx + ax2, by - ay2, Math.max(2 * D, 0.5 * k0), 0, 7); ctx.fill(); ctx.globalAlpha = 1; });
      }
      // face d'amarrage : disque gris éclairé en haut à gauche, panneaux, bandes jaunes et noires
      { const k = Ps(zp), [ox, oy] = P(0, 0, zp), r = 9 * k;
        const rp = 1.6 * k, rerr = (((A.pr - A.cr) % 90) + 135) % 90 - 45, ok = Math.abs(rerr) <= 6;
        if (!bel) {
        const [lx, ly] = rot(-0.45, 0.45), fg = ctx.createRadialGradient(ox + lx * r, oy - ly * r, r * 0.1, ox, oy, r); fg.addColorStop(0, '#d4d8e4'); fg.addColorStop(0.7, '#7d8297'); fg.addColorStop(1, '#3c4054');
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(ox, oy, r, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(20,24,40,.5)'; ctx.lineWidth = Math.max(1, 0.06 * k); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 - cr; ctx.beginPath(); ctx.moveTo(ox + Math.cos(a) * r * 0.32, oy + Math.sin(a) * r * 0.32); ctx.lineTo(ox + Math.cos(a) * r, oy + Math.sin(a) * r); ctx.stroke(); }
        ctx.beginPath(); ctx.arc(ox, oy, r * 0.62, 0, 7); ctx.stroke();
        ctx.lineWidth = Math.max(1, 0.35 * k); for (let i = 0; i < 24; i++) { ctx.strokeStyle = i % 2 ? '#ffcf3d' : '#1a1a22'; ctx.beginPath(); ctx.arc(ox, oy, r * 0.98, i / 24 * Math.PI * 2, (i + 1) / 24 * Math.PI * 2); ctx.stroke(); }
        // feux de guidage qui tournent en chenillard
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 - cr, on = Math.floor(t * 6) % 12 === i; ctx.fillStyle = on ? '#9fe3ff' : 'rgba(159,227,255,.25)'; ctx.beginPath(); ctx.arc(ox + Math.cos(a) * r * 0.8, oy + Math.sin(a) * r * 0.8, Math.max(1.2 * D, 0.14 * k), 0, 7); ctx.fill(); }
        // le port : anneau sombre et quatre verrous qui tournent avec l'Arche
        ctx.fillStyle = '#121522'; ctx.beginPath(); ctx.arc(ox, oy, rp, 0, 7); ctx.fill(); ctx.strokeStyle = '#a8adbf'; ctx.lineWidth = Math.max(1, 0.18 * k); ctx.stroke();
        for (let i = 0; i < 4; i++) { const a = (A.pr + i * 90) * Math.PI / 180 - cr; ctx.strokeStyle = ok ? '#46e0a0' : '#ffb547'; ctx.lineWidth = Math.max(2 * D, 0.3 * k); ctx.beginPath(); ctx.moveTo(ox + Math.cos(a) * rp * 0.7, oy - Math.sin(a) * rp * 0.7); ctx.lineTo(ox + Math.cos(a) * rp * 1.35, oy - Math.sin(a) * rp * 1.35); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(70,224,160,.8)'; ctx.lineWidth = Math.max(1, 0.08 * k); ctx.beginPath(); ctx.moveTo(ox - rp * 0.5, oy); ctx.lineTo(ox + rp * 0.5, oy); ctx.moveTo(ox, oy - rp * 0.5); ctx.lineTo(ox, oy + rp * 0.5); ctx.stroke();
        }
        // retours de test 5 : ping sonar sur le port, et flèche vers lui depuis le réticule
        if (A.dock == null) {
          for (let j = 0; j < 2; j++) { const ph = (t * 0.7 + j * 0.5) % 1; ctx.strokeStyle = `rgba(70,224,160,${((1 - ph) * 0.8).toFixed(2)})`; ctx.lineWidth = 2 * D; ctx.beginPath(); ctx.arc(ox, oy, Math.max(rp, 6 * D) * (1 + ph * 5), 0, 7); ctx.stroke(); }
          ctx.fillStyle = '#46e0a0'; ctx.beginPath(); ctx.moveTo(ox, oy - Math.max(rp, 6 * D) - 16 * D); ctx.lineTo(ox - 7 * D, oy - Math.max(rp, 6 * D) - 28 * D); ctx.lineTo(ox + 7 * D, oy - Math.max(rp, 6 * D) - 28 * D); ctx.closePath(); ctx.fill();
          ctx.font = `700 ${11 * D}px 'JetBrains Mono', monospace`; ctx.textAlign = 'center'; if (bel) { ctx.lineJoin = 'round'; ctx.lineWidth = 4 * D; ctx.strokeStyle = 'rgba(4,10,14,.85)'; ctx.strokeText(`PORT · ${fr(Math.max(0, A.d))} m`, ox, oy - Math.max(rp, 6 * D) - 34 * D); } ctx.fillText(`PORT · ${fr(Math.max(0, A.d))} m`, ox, oy - Math.max(rp, 6 * D) - 34 * D); ctx.textAlign = 'left';
          const dx = ox - cx, dy = oy - cy, dl = Math.hypot(dx, dy);
          if (dl > 50 * D) { const ux = dx / dl, uy = dy / dl, x1 = cx + ux * 50 * D, y1 = cy + uy * 50 * D, x2 = cx + ux * Math.min(dl - 20 * D, 110 * D), y2 = cy + uy * Math.min(dl - 20 * D, 110 * D);
            ctx.strokeStyle = 'rgba(70,224,160,.85)'; ctx.lineWidth = 3 * D; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
            ctx.fillStyle = 'rgba(70,224,160,.85)'; ctx.beginPath(); ctx.moveTo(x2 + ux * 10 * D, y2 + uy * 10 * D); ctx.lineTo(x2 - uy * 7 * D, y2 + ux * 7 * D); ctx.lineTo(x2 + uy * 7 * D, y2 - ux * 7 * D); ctx.closePath(); ctx.fill(); }
        }
      }
      // bras de panneaux solaires encore devant nous
      for (let gi = AM_GATES.length - 1; gi >= A.gate; gi--) {
        const z = A.d - AM_GATES[gi]; if (z < 0.6) continue;
        const th = A.gA[gi] + t * 0.12, c = Math.cos(th), s = Math.sin(th), hw = 2.5, L2 = 60;
        const q = [[-L2, -hw], [L2, -hw], [L2, hw], [-L2, hw]].map(([a, b]) => P(a * c - b * s, a * s + b * c, z));
        const near = Math.abs(-s * A.x + c * A.y) < 3.4, fade = Math.max(0.15, Math.min(1, 1.6 - z / 90));
        if (bel) B.amarrage.bras(ctx, vue, z, th, near, fade * 0.95); else {
        ctx.globalAlpha = fade * 0.85; ctx.fillStyle = '#1c2f6b'; ctx.beginPath(); q.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = near ? '#ff5d5d' : '#d4a84a'; ctx.lineWidth = Math.max(1, 0.25 * Ps(z)); ctx.stroke();
        ctx.strokeStyle = 'rgba(140,180,255,.35)'; ctx.lineWidth = Math.max(1, 0.06 * Ps(z));
        for (let i = -12; i <= 12; i++) { const [x1, y1] = P(i * 5 * c + hw * s, i * 5 * s - hw * c, z), [x2, y2] = P(i * 5 * c - hw * s, i * 5 * s + hw * c, z); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
        ctx.globalAlpha = 1; }
        if (gi === A.gate) { ctx.fillStyle = near ? '#ff5d5d' : '#d4a84a'; ctx.font = `700 ${13 * D}px 'JetBrains Mono', monospace`; ctx.textAlign = 'center'; ecrit(`BRAS DE PANNEAU ${gi + 1} / 3 DANS ${fr(z)} m${near ? ' · ÉCARTE-TOI DE SON TRAIT' : ' · ON PASSE'}`, cx, bel ? Math.max(h * 0.13, 112 * D) : h * 0.13); ctx.textAlign = 'left'; }
      }
      if (bel) B.amarrage.hublot(ctx, w, h, D);
      // réticule de la capsule : la croix et les quatre verrous de la capsule restent fixes à l'écran
      if (bel) { ctx.strokeStyle = 'rgba(4,10,14,.6)'; ctx.lineWidth = 5 * D; ctx.beginPath(); ctx.arc(cx, cy, 28 * D, 0, 7); for (let i = 0; i < 4; i++) { const q = Math.cos(i * Math.PI / 2), r = Math.sin(i * Math.PI / 2); ctx.moveTo(cx + q * 14 * D, cy + r * 14 * D); ctx.lineTo(cx + q * 44 * D, cy + r * 44 * D); } ctx.stroke(); }
      ctx.strokeStyle = bel ? '#5ff0b4' : 'rgba(70,224,160,.75)'; ctx.lineWidth = (bel ? 2 : 1.5) * D;
      ctx.beginPath(); ctx.arc(cx, cy, 28 * D, 0, 7); ctx.moveTo(cx - 44 * D, cy); ctx.lineTo(cx - 14 * D, cy); ctx.moveTo(cx + 14 * D, cy); ctx.lineTo(cx + 44 * D, cy); ctx.moveTo(cx, cy - 44 * D); ctx.lineTo(cx, cy - 14 * D); ctx.moveTo(cx, cy + 14 * D); ctx.lineTo(cx, cy + 44 * D); ctx.stroke();
      // échelle de vitesse : vitesse d'approche conseillée selon la distance
      { const rec = Math.max(0.3, Math.min(8, A.d / 14)), x0 = w - 46 * D, y0 = h * 0.28, hh = h * 0.44, toY = s2 => y0 + hh - Math.min(1, s2 / 8) * hh;
        ctx.fillStyle = 'rgba(10,14,24,.7)'; ctx.fillRect(x0 - 10 * D, y0 - 22 * D, 40 * D, hh + 40 * D);
        ctx.fillStyle = 'rgba(70,224,160,.25)'; ctx.fillRect(x0, toY(rec * 1.3), 20 * D, toY(rec * 0.6) - toY(rec * 1.3));
        ctx.fillStyle = A.vz > rec * 1.3 ? '#ff5d5d' : A.vz < 0 ? '#ffb547' : '#f4f5f9'; ctx.fillRect(x0 - 4 * D, toY(Math.max(0, A.vz)) - 1.5 * D, 28 * D, 3 * D);
        ctx.fillStyle = '#c3c6d6'; ctx.font = `${10 * D}px 'JetBrains Mono', monospace`; ctx.fillText('m/s', x0, y0 - 8 * D); ctx.fillText(fr(A.vz, 1), x0, y0 + hh + 14 * D);
      }
      // jets de manœuvre visibles au bord de l'écran
      if (A.th) { ctx.fillStyle = 'rgba(230,240,255,.35)'; const pf = (x, y) => { if (bel) return B.halo(ctx, x, y, (34 + Math.random() * 16) * D, '#e6f2ff', 0.75); ctx.beginPath(); ctx.arc(x, y, (8 + Math.random() * 6) * D, 0, 7); ctx.fill(); };
        if (A.th.ax > 0) pf(10 * D, cy); if (A.th.ax < 0) pf(w - 10 * D, cy); if (A.th.ay > 0) pf(cx, h - 10 * D); if (A.th.ay < 0) pf(cx, 10 * D); if (A.th.az > 0) { pf(10 * D, 10 * D); pf(w - 10 * D, 10 * D); } if (A.th.az < 0) { pf(10 * D, h - 10 * D); pf(w - 10 * D, h - 10 * D); } }
      if (A.auto > 0 && A.dock == null) { ctx.fillStyle = `rgba(255,181,71,${(0.5 + 0.5 * Math.sin(t * 12)).toFixed(2)})`; ctx.font = `700 ${15 * D}px 'Chakra Petch', sans-serif`; ctx.textAlign = 'center'; ecrit('AUTO-FREIN · MUSKI RALENTIT', cx, bel ? Math.max(h * 0.18, 138 * D) : h * 0.18); ctx.textAlign = 'left'; }
      if (A.d < 8 && A.dock == null) { ctx.fillStyle = 'rgba(70,224,160,.9)'; ctx.font = `700 ${16 * D}px 'Chakra Petch', sans-serif`; ctx.textAlign = 'center'; ecrit(`CONTACT DANS ${fr(Math.max(0, A.d), 1)} m`, cx, h * 0.82); ctx.textAlign = 'left'; }
      // séquence d'arrimage : flash, anneau qui s'élargit, verrous verts
      if (bel && A.dock != null && A.dock < 2) { const k = A.dock, b = B.bouffee('#dfeaf4'); if (b) for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + i * 0.4, d = (60 + 250 * Math.sqrt(k) * (0.7 + (i % 4) * 0.15)) * D, r = (40 + 90 * k) * D; ctx.globalAlpha = Math.max(0, 0.5 * (1 - k / 2)); ctx.drawImage(b, cx + Math.cos(a) * d - r, cy + Math.sin(a) * d - r, r * 2, r * 2); } ctx.globalAlpha = 1; } // vapeur des verrous
      if (A.dock != null) { const k = A.dock; ctx.strokeStyle = `rgba(70,224,160,${Math.max(0, 1 - k / 1.5).toFixed(2)})`; ctx.lineWidth = 6 * D; ctx.beginPath(); ctx.arc(cx, cy, 30 * D + k * 260 * D, 0, 7); ctx.stroke();
        if (k < 0.5) { ctx.fillStyle = `rgba(255,255,255,${(0.5 - k).toFixed(2)})`; ctx.fillRect(0, 0, w, h); }
        ctx.fillStyle = '#46e0a0'; ctx.font = `700 ${34 * D}px 'Chakra Petch', sans-serif`; ctx.textAlign = 'center'; ctx.globalAlpha = Math.min(1, k * 2); ecrit('AMARRÉ !', cx, h * 0.3); ctx.font = `600 ${15 * D}px 'JetBrains Mono', monospace`; ecrit(`séquence ${A.g || ''} enregistrée`, cx, h * 0.3 + 28 * D); ctx.globalAlpha = 1; ctx.textAlign = 'left'; }
    }
    function drawNav(dt) {
      const D = dpr, w = W * D, h = H * D;
      if (Wd.nav === 'anneaux') return drawAnneaux(dt);
      if (Wd.nav === 'tempete') return drawTempete(dt);
      if (Wd.nav === 'amarrage') return drawAmarrage(dt);
      ctx.fillStyle = '#05070b'; ctx.fillRect(0, 0, w, h);
      if (Wd.nav === 'couloir') {
        const C = M.co, t = C ? C.t : 0;
        // fond : nébuleuse poussiéreuse, étoiles en parallaxe, rochers lointains, Ocre qui grossit
        { const ng = ctx.createRadialGradient(w * 0.7, h * 0.3, 0, w * 0.7, h * 0.3, w * 0.8); ng.addColorStop(0, 'rgba(160,70,40,.22)'); ng.addColorStop(0.5, 'rgba(90,40,60,.12)'); ng.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = ng; ctx.fillRect(0, 0, w, h); }
        STARS.forEach(([sx, sy, r], i) => { const l = i % 3, sp = [0.01, 0.03, 0.08][l]; ctx.globalAlpha = 0.25 + 0.25 * l; ctx.fillStyle = '#fff'; const x = (((sx - t * sp) % 1) + 1) % 1; ctx.fillRect(x * w, sy * h, r * D * (1 + l * 0.5), r * D * (1 + l * 0.5)); });
        ctx.globalAlpha = 1;
        for (let i = 0; i < 14; i++) { const sx2 = STARS[i][0], sy2 = STARS[i + 20][1], x = ((((sx2 * 3) - t * 0.045) % 1.2) + 1.2) % 1.2 - 0.1, rr = (6 + (i % 4) * 5) * D; ctx.globalAlpha = 0.55; const ok = F.beau && B.rocher(ctx, x * w, sy2 * h, rr, i + t * 0.05, '#4a2a26', i); ctx.globalAlpha = 1; if (ok) continue; ctx.fillStyle = 'rgba(60,30,28,.55)'; ctx.beginPath(); ctx.ellipse(x * w, sy2 * h, rr * 1.3, rr, i, 0, 7); ctx.fill(); }
        const pr = C ? Math.min(1, C.t / C.dur) : 0, orr = h * (0.12 + 0.3 * pr);
        { const hg = ctx.createRadialGradient(w + orr * 0.4, h * 0.5, orr * 0.9, w + orr * 0.4, h * 0.5, orr * 1.5); hg.addColorStop(0, 'rgba(240,163,94,.35)'); hg.addColorStop(1, 'rgba(240,163,94,0)'); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(w + orr * 0.4, h * 0.5, orr * 1.5, 0, 7); ctx.fill(); }
        const og = ctx.createRadialGradient(w + orr * 0.1, h * 0.42, orr * 0.2, w + orr * 0.4, h * 0.5, orr); og.addColorStop(0, '#f0a35e'); og.addColorStop(1, '#7a2e1f');
        if (!B.astre(ctx, 'ocre', w + orr * 0.4, h * 0.5, orr)) { ctx.fillStyle = og; ctx.beginPath(); ctx.arc(w + orr * 0.4, h * 0.5, orr, 0, 7); ctx.fill(); }
        if (!C) return;
        // boucliers à attraper (retours de test 5) : un écu doré qui pulse
        for (const c of C.ice) drawShieldPick(c.x * w, c.y * h, 0.024 * h, t);
        // rochers éclairés par le soleil d'en haut à gauche
        for (const a of C.ast) {
          const ax = a.x * w, ay = a.y * h, r = a.r * h;
          if (F.beau && B.rocher(ctx, ax, ay, r, a.a, ['#a85a3c', '#c26a44', '#dc8256'][Math.floor(a.z * 3)], a.sh.length + Math.round(a.sh[0] * 40))) continue;
          ctx.fillStyle = ['#5a2418', '#7a3420', '#94442a'][Math.floor(a.z * 3)];
          ctx.beginPath(); a.sh.forEach((k, j) => { const an = a.a + j / a.sh.length * Math.PI * 2; ctx[j ? 'lineTo' : 'moveTo'](ax + Math.cos(an) * r * k, ay + Math.sin(an) * r * k); }); ctx.closePath(); ctx.fill();
          ctx.save(); ctx.clip(); const lg = ctx.createRadialGradient(ax - r * 0.5, ay - r * 0.5, 0, ax - r * 0.5, ay - r * 0.5, r * 1.4); lg.addColorStop(0, 'rgba(255,190,130,.55)'); lg.addColorStop(1, 'rgba(255,190,130,0)'); ctx.fillStyle = lg; ctx.fillRect(ax - r * 1.5, ay - r * 1.5, r * 3, r * 3);
          ctx.fillStyle = 'rgba(30,10,8,.35)'; ctx.beginPath(); ctx.arc(ax + r * 0.25, ay + r * 0.1, r * 0.22, 0, 7); ctx.fill(); ctx.restore();
        }
        const sx = C.x * w, sy = C.y * h, sr = 0.022 * h;
        if (!(C.inv > 0 && Math.floor(C.inv * 12) % 2)) {
          const voy = C.near > 0.6 ? ((Math.floor(t * 10) % 2) ? '#ff5d5d' : '#5a1a1a') : C.near > 0.2 ? '#ffb547' : '#46e0a0';
          if (F.beau) { B.flamme(ctx, sx - sr, sy, Math.PI, sr * (2.6 + Math.random()), sr); B.capsule(ctx, sx, sy, sr * 1.02, 0, voy); }
          else {
          ctx.fillStyle = 'rgba(255,207,92,.6)'; ctx.beginPath(); ctx.moveTo(sx - sr, sy - sr * 0.4); ctx.lineTo(sx - sr * (2.2 + Math.random()), sy); ctx.lineTo(sx - sr, sy + sr * 0.4); ctx.fill();
          ctx.fillStyle = '#f4f5f9'; ctx.beginPath(); ctx.moveTo(sx + sr * 1.3, sy); ctx.lineTo(sx - sr, sy - sr * 0.7); ctx.lineTo(sx - sr, sy + sr * 0.7); ctx.closePath(); ctx.fill();
          // voyant de proximité dans le hublot : vert, puis ambre, puis rouge qui clignote
          ctx.fillStyle = C.near > 0.6 ? ((Math.floor(t * 10) % 2) ? '#ff5d5d' : '#5a1a1a') : C.near > 0.2 ? '#ffb547' : '#46e0a0'; ctx.beginPath(); ctx.arc(sx + sr * 0.2, sy, sr * 0.22, 0, 7); ctx.fill(); }
          { const lg2 = ctx.createRadialGradient(sx + sr * 2, sy, 0, sx + sr * 2, sy, sr * 7); lg2.addColorStop(0, 'rgba(255,240,200,.14)'); lg2.addColorStop(1, 'rgba(255,240,200,0)'); ctx.fillStyle = lg2; ctx.beginPath(); ctx.moveTo(sx + sr, sy); ctx.lineTo(sx + sr * 9, sy - sr * 3); ctx.lineTo(sx + sr * 9, sy + sr * 3); ctx.closePath(); ctx.fill(); }
        }
        if (C.sh) { ctx.strokeStyle = `rgba(255,207,92,${(0.45 + 0.2 * Math.sin(t * 6)).toFixed(2)})`; ctx.lineWidth = 2 * D; for (let k = 0; k < C.sh; k++) { ctx.beginPath(); ctx.arc(sx, sy, sr * (2.1 + k * 0.6), 0, 7); ctx.stroke(); } }
        for (const p of C.fx || []) { p.cx += p.vx * dt; p.cy += p.vy * dt; p.l -= dt; ctx.globalAlpha = Math.max(0, p.l); ctx.fillStyle = p.ice ? '#d6f4ff' : '#ff8a3d'; ctx.fillRect(p.cx * w, p.cy * h, 3 * D, 3 * D); }
        ctx.globalAlpha = 1;
        if (C.fx) C.fx = C.fx.filter(p => p.l > 0);
        // tempête de poussière : on voit clair autour de la capsule, de moins en moins loin devant
        if (C.zone === 2) {
          const dk = Math.min(1, (C.t - 60) / 6), fg = ctx.createRadialGradient(sx, sy, h * 0.12, sx, sy, w * 0.75);
          fg.addColorStop(0, 'rgba(120,60,35,0)'); fg.addColorStop(0.45, `rgba(120,60,35,${(0.55 * dk).toFixed(2)})`); fg.addColorStop(1, `rgba(90,45,28,${(0.9 * dk).toFixed(2)})`);
          ctx.fillStyle = fg; ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = 'rgba(230,170,120,.35)'; for (let i = 0; i < 60; i++) { const x = (((STARS[i][0] - t * (0.4 + (i % 3) * 0.2)) % 1) + 1) % 1; ctx.fillRect(x * w, STARS[i][1] * h, 6 * D, 1 * D); }
        }
        // nom de la zone
        if (C.zoneT > 0) { ctx.globalAlpha = Math.min(1, C.zoneT); ctx.fillStyle = '#ffb547'; ctx.font = `700 ${22 * D}px 'Chakra Petch', sans-serif`; ctx.textAlign = 'center'; ctx.fillText(CO_ZONES[C.zone][1], w / 2, h * 0.2); ctx.font = `500 ${12 * D}px 'JetBrains Mono', monospace`; ctx.fillText(`zone ${C.zone + 1} / 3`, w / 2, h * 0.2 + 20 * D); ctx.textAlign = 'left'; ctx.globalAlpha = 1; }
        return;
      }
      // fronde
      const s = Math.min(w, h) / 26, cx = w * 0.56, cy = h * 0.58, P = M.fr;
      const toS = (x, y) => [cx + x * s, cy - y * s];
      STARS.forEach(([sx, sy, r]) => { ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff'; ctx.fillRect(sx * w, sy * h, r * D, r * D); });
      ctx.globalAlpha = 1;
      // flèche vers Givre
      const ta = FR_TGT * Math.PI / 180, [g1x, g1y] = toS(Math.cos(ta) * 2.4, Math.sin(ta) * 2.4), [g2x, g2y] = toS(Math.cos(ta) * 11, Math.sin(ta) * 11);
      ctx.strokeStyle = 'rgba(159,227,255,.55)'; ctx.setLineDash([6 * D, 6 * D]); ctx.lineWidth = 2 * D; ctx.beginPath(); ctx.moveTo(g1x, g1y); ctx.lineTo(g2x, g2y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#9fe3ff'; ctx.beginPath(); ctx.arc(g2x, g2y, 0.35 * s, 0, 7); ctx.fill();
      ctx.font = `600 ${12 * D}px 'Chakra Petch', sans-serif`; ctx.fillText('GIVRE', g2x + 0.5 * s, g2y);
      // secteur accepté (±25°) et parfait (±4°)
      for (const [da, op] of [[25, 0.06], [12, 0.08], [4, 0.14]]) { ctx.fillStyle = `rgba(159,227,255,${op})`; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 11 * s, -(FR_TGT + da) * Math.PI / 180, -(FR_TGT - da) * Math.PI / 180); ctx.closePath(); ctx.fill(); }
      // Colosse
      const cg = ctx.createRadialGradient(cx - s * 0.3, cy - s * 0.3, s * 0.1, cx, cy, s); cg.addColorStop(0, '#f2b134'); cg.addColorStop(1, '#8a4f22');
      if (!B.astre(ctx, 'colosse', cx, cy, s)) { ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, s, 0, 7); ctx.fill(); }
      ctx.strokeStyle = 'rgba(255,93,93,.6)'; ctx.setLineDash([4 * D, 4 * D]); ctx.lineWidth = 1.5 * D; ctx.beginPath(); ctx.arc(cx, cy, FR_RMIN * s, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(242,177,52,.35)'; ctx.lineWidth = 2 * D; ctx.beginPath(); ctx.ellipse(cx, cy, s * 1.7, s * 0.3, -0.2, 0, 7); ctx.stroke();
      // limite de réglage
      const [lx] = toS(-4, 0); ctx.strokeStyle = 'rgba(255,181,71,.35)'; ctx.setLineDash([3 * D, 5 * D]); ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, h); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,181,71,.7)'; ctx.font = `${11 * D}px 'JetBrains Mono', monospace`; ctx.fillText('↑↓ RÉGLAGE', lx - 10 * s / 3, 24 * D);
      if (!P) return;
      // trajectoire prévue jusqu'au point le plus proche
      if (P.x < -4) {
        let x = -4, y = P.y, vx = 1, vy = 0, last = 99; ctx.strokeStyle = 'rgba(244,245,249,.3)'; ctx.lineWidth = 1.5 * D; ctx.beginPath(); ctx.moveTo(...toS(P.x, P.y)); ctx.lineTo(...toS(x, y));
        for (let i = 0; i < 2000; i++) { const [ax, ay] = frondeAcc(x, y), hh = 0.01; vx += ax * hh; vy += ay * hh; x += vx * hh; y += vy * hh; const r = Math.hypot(x, y); if (r > last || r < FR_RMIN) break; last = r; if (i % 6 === 0) ctx.lineTo(...toS(x, y)); }
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(70,224,160,.7)'; ctx.lineWidth = 2 * D; ctx.beginPath(); P.trail.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](...toS(x, y))); ctx.stroke();
      const [px, py] = toS(P.x, P.y); ctx.fillStyle = '#f4f5f9'; ctx.beginPath(); ctx.arc(px, py, 4 * D, 0, 7); ctx.fill();
    }
    /* La base vue du pas de tir, beau style : silos, monte-charge, hangar, tour de service. */
    function baseVol() {
      const z = zoom * dpr, R = (x, y, l, hh) => ctx.fillRect(wx(x), wy(y), l * z, hh * z), CS = ['#8f989f', '#c98a5a', '#5cc8f0', '#c3d2ca', '#f2b134', '#ff6a5a', '#b9a2f0', '#7be0c0', '#e8d44d', '#e0dccc'];
      for (let i = 0; i < 10; i++) { ctx.fillStyle = '#93a69d'; R(-330 + i * 9, 28, 7, 28); ctx.fillStyle = CS[i]; R(-330 + i * 9 + 1.2, 22, 4.6, 20); ctx.fillStyle = '#5c6f67'; R(-330 + i * 9, 29.5, 7, 2); }
      ctx.strokeStyle = '#b4c6bd'; ctx.lineWidth = Math.max(1, 1.2 * zoom) * dpr; ctx.beginPath(); ctx.moveTo(wx(-420), wy(0)); ctx.lineTo(wx(-405), wy(30)); ctx.lineTo(wx(-390), wy(0)); ctx.moveTo(wx(-412.5), wy(15)); ctx.lineTo(wx(-397.5), wy(15)); ctx.stroke(); ctx.fillStyle = '#ffb547'; ctx.beginPath(); ctx.arc(wx(-405), wy(30), 3 * z, 0, 7); ctx.fill();
      ctx.fillStyle = '#4f7486'; ctx.beginPath(); ctx.moveTo(wx(-260), wy(0)); ctx.quadraticCurveTo(wx(-250), wy(40), wx(-200), wy(42)); ctx.quadraticCurveTo(wx(-160), wy(40), wx(-156), wy(0)); ctx.fill();
      ctx.strokeStyle = 'rgba(10,22,30,.35)'; ctx.lineWidth = 0.6 * z; for (const x of [-240, -222, -186, -170]) { ctx.beginPath(); ctx.moveTo(wx(x), wy(0)); ctx.quadraticCurveTo(wx(x + 2), wy(26), wx(x + (x < -204 ? 8 : -8)), wy(37)); ctx.stroke(); }
      ctx.fillStyle = '#12304a'; R(-216, 24, 24, 24); ctx.fillStyle = '#ffb547'; R(-218, 26, 28, 1.6); B.halo(ctx, wx(-204), wy(14), 30 * z, '#5cc8f0', 0.25); for (const x of [-232, -176]) B.halo(ctx, wx(x), wy(20), 9 * z, '#ffcf5c', 0.7);
    }
    function tourVol() {
      const z = zoom * dpr, x0 = PAD + 4; ctx.fillStyle = 'rgba(20,32,30,.35)'; ctx.fillRect(wx(x0), wy(55), 6 * z, 55 * z);
      ctx.strokeStyle = '#8fa89d'; ctx.lineWidth = Math.max(1, 0.55 * zoom) * dpr; ctx.strokeRect(wx(x0), wy(55), 6 * z, 55 * z); ctx.lineWidth = Math.max(0.7, 0.3 * zoom) * dpr; ctx.beginPath(); for (let y = 0; y < 55; y += 5.5) { ctx.moveTo(wx(x0), wy(y)); ctx.lineTo(wx(x0 + 6), wy(y + 5.5)); ctx.moveTo(wx(x0 + 6), wy(y)); ctx.lineTo(wx(x0), wy(y + 5.5)); ctx.moveTo(wx(x0), wy(y)); ctx.lineTo(wx(x0 + 6), wy(y)); } ctx.stroke();
      ctx.fillStyle = '#ff8a5b'; ctx.fillRect(wx(x0 - 5), wy(38), 5 * z, 1.4 * z); ctx.fillRect(wx(x0 - 5), wy(20), 5 * z, 1.4 * z); B.halo(ctx, wx(x0 + 3), wy(56), 5 * z, '#ff5d5d', Math.floor(blink * 1.5) % 2 ? 1 : 0.25); B.halo(ctx, wx(x0 + 1), wy(30), 16 * z, '#ffe0a0', 0.3);
    }
    function draw() {
      // caméra
      const alt = Math.max(0, v.y - F.groundAt(v.x));
      const zt = Math.max(0.012, Math.min(5, (H * 0.55) / (alt + 70)));
      zoom += (zt - zoom) * 0.08;
      camX += (v.x - camX) * 0.15;
      const hv = height(v);
      const ct = Math.min(v.y + hv / 2, F.groundAt(v.x) + (H * 0.36) / zoom);
      camY += (Math.max(ct, v.y + hv * 0.3 - (H * 0.3) / zoom) - camY) * 0.15;
      // ciel
      const k = land ? 1 : Math.min(1, v.y / 22000);
      const mix = (a, b) => a.map((c, i) => Math.round(c + (b[i] - c) * k));
      const top = land ? L.sky[0] : F.beau ? mix([22, 58, 78], [3, 4, 10]) : mix([12, 29, 34], [3, 4, 8]), bot = land ? L.sky[1] : F.beau ? mix([120, 176, 160], [8, 14, 30]) : mix([28, 74, 72], [5, 7, 11]);
      const g = ctx.createLinearGradient(0, 0, 0, H * dpr); g.addColorStop(0, `rgb(${top})`); g.addColorStop(1, `rgb(${bot})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W * dpr, H * dpr);
      ctx.fillStyle = '#fff';
      for (const [sx, sy, r] of STARS) { ctx.globalAlpha = F.beau && !land ? 0.85 * Math.max(0, k * 1.4 - 0.4) : F.beau && env.rho0 ? 0.16 : 0.15 + 0.7 * k; ctx.fillRect(sx * W * dpr, sy * H * dpr, r * dpr, r * dpr); }
      ctx.globalAlpha = 1;
      // en altitude : soleil, lunes de Garock, Colosse au loin, et un vieux satellite de l'Aube qui passe
      if (!land && v.y > 5000) {
        const ks = Math.min(1, (v.y - 5000) / 15000), D2 = dpr;
        ctx.globalAlpha = ks;
        let sg = ctx.createRadialGradient(W * 0.84 * D2, H * 0.16 * D2, 0, W * 0.84 * D2, H * 0.16 * D2, 70 * D2); sg.addColorStop(0, 'rgba(255,246,214,1)'); sg.addColorStop(0.18, 'rgba(255,207,92,.9)'); sg.addColorStop(1, 'rgba(255,181,71,0)');
        ctx.fillStyle = sg; ctx.fillRect((W * 0.84 - 70) * D2, (H * 0.16 - 70) * D2, 140 * D2, 140 * D2);
        if (F.beau) { B.halo(ctx, W * 0.3 * D2, H * 0.5 * D2, W * 0.35 * D2, '#4a5cc0', 0.16); B.halo(ctx, W * 0.75 * D2, H * 0.4 * D2, W * 0.3 * D2, '#8a3a7a', 0.12); }
        if (!(F.beau && B.astre(ctx, 'colosse', W * 0.6 * D2, H * 0.12 * D2, 30 * D2, 0, true) && B.astre(ctx, 'opaline', W * 0.22 * D2, H * 0.2 * D2, 11 * D2) && B.astre(ctx, 'givre', W * 0.3 * D2, H * 0.32 * D2, 7 * D2))) {
        ctx.fillStyle = '#b8743a'; ctx.beginPath(); ctx.arc(W * 0.6 * D2, H * 0.1 * D2, 26 * D2, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(242,177,52,.6)'; ctx.fillRect((W * 0.6 - 26) * D2, (H * 0.1 - 4) * D2, 52 * D2, 5 * D2);
        ctx.fillStyle = '#9fb3aa'; ctx.beginPath(); ctx.arc(W * 0.22 * D2, H * 0.2 * D2, 9 * D2, 0, 7); ctx.fill(); ctx.fillStyle = '#6f8580'; ctx.beginPath(); ctx.arc((W * 0.22 + 2) * D2, (H * 0.2 - 2) * D2, 2.5 * D2, 0, 7); ctx.fill();
        ctx.fillStyle = '#c3b8ff'; ctx.beginPath(); ctx.arc(W * 0.3 * D2, H * 0.32 * D2, 5 * D2, 0, 7); ctx.fill(); }
        const satX = ((M.t * 22) % (W + 200)) - 100, satY = H * (0.26 + 0.05 * Math.sin(M.t * 0.05));
        ctx.fillStyle = '#dbe7e1'; ctx.fillRect((satX - 2) * D2, (satY - 1.5) * D2, 4 * D2, 3 * D2); ctx.fillStyle = '#2a5a8a'; ctx.fillRect((satX - 9) * D2, (satY - 1) * D2, 6 * D2, 2 * D2); ctx.fillRect((satX + 3) * D2, (satY - 1) * D2, 6 * D2, 2 * D2);
        if (Math.floor(blink * 2) % 2) { ctx.fillStyle = '#ff5d5d'; ctx.fillRect(satX * D2, (satY - 3) * D2, 1.5 * D2, 1.5 * D2); }
        ctx.globalAlpha = 1;
      }
      // horizon courbe en altitude
      if (land) { skyBody(); backdrop(); }
      else if (F.beau && v.y > 8000) B.horizon(ctx, W * dpr, H * dpr, dpr, H * dpr - H * 0.18 * dpr * Math.min(1, (v.y - 8000) / 15000), Math.max(W, H) * (3 - 2 * Math.min(1, (v.y - 8000) / 20000)) * dpr, M.t);
      else if (v.y > 8000) {
        const rr = Math.max(W, H) * (3 - 2 * Math.min(1, (v.y - 8000) / 20000)) * dpr;
        ctx.fillStyle = '#1d5e57'; ctx.beginPath(); ctx.arc(W / 2 * dpr, H * dpr + rr - H * 0.18 * dpr * Math.min(1, (v.y - 8000) / 15000), rr, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(127,209,199,.35)'; ctx.lineWidth = 6 * dpr; ctx.stroke();
      }
      // sol
      const gy0 = wy(0);
      if (F.beau && !land && v.y < 12000) { ctx.globalAlpha = 1 - Math.min(1, v.y / 12000); B.reliefs(vue(gy0), 'garock', [150, 196, 180]); ctx.globalAlpha = 1; }
      if (gy0 < H * dpr * 1.5 && zoom > 0.02) {
        const step = Math.max(2, 6 / zoom);
        const x0 = camX - W / 2 / zoom - step, x1 = camX + W / 2 / zoom + step;
        ctx.fillStyle = land ? L.ground[0] : '#3a3024'; ctx.beginPath(); ctx.moveTo(wx(x0), H * dpr);
        for (let x = x0; x <= x1; x += step) ctx.lineTo(wx(x), wy(F.groundAt(x)));
        ctx.lineTo(wx(x1), H * dpr); ctx.fill();
        ctx.strokeStyle = land ? L.ground[1] : '#6b5a42'; ctx.lineWidth = 2 * dpr; ctx.beginPath();
        for (let x = x0; x <= x1; x += step) ctx[x === x0 ? 'moveTo' : 'lineTo'](wx(x), wy(F.groundAt(x)));
        ctx.stroke();
        if (F.beau && !land) { B.solRoc(vue(0), '#a8835a', solChemin(x0, x1, step), wy(F.groundAt(camX)), 70); B.herbesVol(vue(0), x0, x1, F.groundAt, x => Math.abs(x) < PAD + 6 || (x > -430 && x < -150)); }
        if (land) {
          groundDress(x0, x1, step);
          const mk = L.mark, rgb = [1, 3, 5].map(i => parseInt(mk.slice(i, i + 2), 16)).join(',');
          // zone de pose (repère coloré) et petits cristaux
          ctx.fillStyle = `rgba(${rgb},.25)`; ctx.fillRect(wx(-PAD - 2), wy(0), (PAD * 2 + 4) * zoom * dpr, 2 * zoom * dpr);
          for (let i = 0; i < Math.floor(PAD / 3.5); i++) { const cx = -PAD + 4 + i * 7, hh = 1.5 + ((i * 37) % 5) * 0.5; if (cx > PAD - 2) break; ctx.fillStyle = mk; ctx.globalAlpha = i % 2 ? 1 : 0.6; ctx.beginPath(); ctx.moveTo(wx(cx - 1.2), wy(0)); ctx.lineTo(wx(cx), wy(hh)); ctx.lineTo(wx(cx + 1.2), wy(0)); ctx.fill(); }
          ctx.globalAlpha = 1;
          { const gg = ctx.createLinearGradient(0, wy(14), 0, wy(0)); gg.addColorStop(0, `rgba(${rgb},0)`); gg.addColorStop(1, `rgba(${rgb},.2)`); ctx.fillStyle = gg; ctx.fillRect(wx(-PAD), wy(14), PAD * 2 * zoom * dpr, 14 * zoom * dpr); }
          for (const sg of [-1, 1]) { ctx.fillStyle = mk; ctx.globalAlpha = (Math.floor(blink * 2) % 2) ? 1 : 0.3; ctx.beginPath(); ctx.arc(wx(sg * PAD), wy(1.5), Math.max(2, 0.8 * zoom) * dpr, 0, 7); ctx.fill(); }
          ctx.globalAlpha = 1;
          // Ocre : épaves des tentatives de l'Aube, couchées dans le sable
          (L.wrecks || []).forEach((x, i) => {
            const gy = F.groundAt(x); ctx.save(); ctx.translate(wx(x), wy(gy + 1)); ctx.rotate((i % 2 ? 1 : -1) * (0.9 + i * 0.25));
            ctx.fillStyle = '#3a1a12'; ctx.fillRect(-2.5 * zoom * dpr, -16 * zoom * dpr, 5 * zoom * dpr, 16 * zoom * dpr);
            ctx.beginPath(); ctx.moveTo(-2.5 * zoom * dpr, -16 * zoom * dpr); ctx.lineTo(0, -21 * zoom * dpr); ctx.lineTo(2.5 * zoom * dpr, -16 * zoom * dpr); ctx.fill();
            ctx.fillStyle = '#ffb547'; ctx.fillRect(-2.5 * zoom * dpr, -10 * zoom * dpr, 5 * zoom * dpr, 1 * zoom * dpr); ctx.restore();
          });
          // Brasier : fissures de lave qui palpitent
          if (L.lava) [-420, -260, -150, 95, 170, 310, 460].forEach((x, i) => {
            const gy = F.groundAt(x), a = 0.45 + 0.35 * Math.sin(M.t * 1.7 + i * 1.3);
            ctx.fillStyle = `rgba(255,107,53,${a.toFixed(2)})`; ctx.beginPath(); ctx.ellipse(wx(x), wy(gy - 0.5), (10 + (i % 3) * 6) * zoom * dpr, 1.6 * zoom * dpr, 0, 0, 7); ctx.fill();
            ctx.fillStyle = `rgba(255,205,117,${(a * 0.8).toFixed(2)})`; ctx.beginPath(); ctx.ellipse(wx(x), wy(gy - 0.4), (4 + (i % 3) * 2) * zoom * dpr, 0.7 * zoom * dpr, 0, 0, 7); ctx.fill();
          });
          // Givre : bouches des geysers, et colonne quand ils soufflent
          (L.geysers || []).forEach((gx, i) => {
            const gy = F.groundAt(gx);
            ctx.fillStyle = '#0e3a5c'; ctx.beginPath(); ctx.ellipse(wx(gx), wy(gy), 4 * zoom * dpr, 1.2 * zoom * dpr, 0, 0, 7); ctx.fill();
            const ph = ((M.t + i * 2.3) % 9);
            if (ph < 2.5) {
              const hh = 170 * Math.min(1, ph / 0.4) * (ph > 2 ? (2.5 - ph) / 0.5 : 1);
              const gg = ctx.createLinearGradient(0, wy(gy + hh), 0, wy(gy)); gg.addColorStop(0, 'rgba(159,227,255,0)'); gg.addColorStop(1, 'rgba(242,251,255,.75)');
              ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(wx(gx - 3), wy(gy)); ctx.lineTo(wx(gx - 14), wy(gy + hh)); ctx.lineTo(wx(gx + 14), wy(gy + hh)); ctx.lineTo(wx(gx + 3), wy(gy)); ctx.fill();
            } else if (ph > 8) { ctx.fillStyle = 'rgba(159,227,255,.5)'; ctx.fillRect(wx(gx - 1), wy(gy + 4 * (ph - 8)), 2 * zoom * dpr, 4 * (ph - 8) * zoom * dpr); }
          });
          // extracteurs déjà posés sur ce monde
          S.worlds[dest].ext.forEach((e, i) => {
            const ex = (i % 2 ? 1 : -1) * (PAD + 16 + Math.floor(i / 2) * 18), gy = F.groundAt(ex);
            ctx.fillStyle = L.ext[0]; ctx.fillRect(wx(ex - 3), wy(gy + 5), 6 * zoom * dpr, 5 * zoom * dpr);
            ctx.strokeStyle = L.ext[1]; ctx.lineWidth = Math.max(1, 0.6 * zoom) * dpr; ctx.beginPath(); ctx.moveTo(wx(ex), wy(gy + 5)); ctx.lineTo(wx(ex), wy(gy + 13)); ctx.stroke();
            ctx.fillStyle = mk; ctx.globalAlpha = (Math.floor(blink * 1.5 + i) % 2) ? 1 : 0.35; ctx.beginPath(); ctx.arc(wx(ex), wy(gy + 13.5), Math.max(1.5, 0.9 * zoom) * dpr, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
          });
          // Ocre : poussière portée par le vent
          if (L.gusts) { ctx.fillStyle = 'rgba(240,163,94,.35)'; for (let i = 0; i < 40; i++) { const sx = ((STARS[i][0] * W + M.t * env.wind * 6) % W + W) % W, sy = H * (0.4 + STARS[i][1] * 0.6); ctx.fillRect(sx * dpr, sy * dpr, (2 + Math.abs(env.wind) * 0.4) * dpr, 1 * dpr); } }
          airFx();
        } else {
        // base : silos, monte-charge, tour, pas de tir
        ctx.fillStyle = F.beau ? '#8fa39a' : '#0f1513';
        if (F.beau) baseVol(); else {
        for (let i = 0; i < 10; i++) ctx.fillRect(wx(-330 + i * 9), wy(28), 7 * zoom * dpr, 28 * zoom * dpr);
        ctx.strokeStyle = '#9fb3aa'; ctx.lineWidth = Math.max(1, 1.5 * zoom) * dpr;
        ctx.beginPath(); ctx.moveTo(wx(-420), wy(0)); ctx.lineTo(wx(-405), wy(30)); ctx.lineTo(wx(-390), wy(0)); ctx.stroke();
        ctx.fillStyle = '#1f2a28'; ctx.beginPath(); ctx.moveTo(wx(-260), wy(0)); ctx.quadraticCurveTo(wx(-250), wy(40), wx(-200), wy(42)); ctx.quadraticCurveTo(wx(-160), wy(40), wx(-156), wy(0)); ctx.fill(); }
        ctx.fillStyle = F.beau ? '#5c7468' : '#2f433b'; ctx.fillRect(wx(-PAD - 2), wy(0), (PAD * 2 + 4) * zoom * dpr, 3 * zoom * dpr);
        ctx.fillStyle = '#ffb547'; ctx.fillRect(wx(-PAD), wy(0.4), PAD * 2 * zoom * dpr, Math.max(1, 0.6 * zoom) * dpr);
        { const gg = ctx.createLinearGradient(0, wy(14), 0, wy(0)); gg.addColorStop(0, 'rgba(255,181,71,0)'); gg.addColorStop(1, 'rgba(255,181,71,.18)'); ctx.fillStyle = gg; ctx.fillRect(wx(-PAD), wy(14), PAD * 2 * zoom * dpr, 14 * zoom * dpr); }
        for (const sg of [-1, 1]) { ctx.fillStyle = (Math.floor(blink * 2) % 2) ? '#ffb547' : '#5b4a2a'; ctx.beginPath(); ctx.arc(wx(sg * PAD), wy(1.5), Math.max(2, 0.8 * zoom) * dpr, 0, 7); ctx.fill(); }
        if (F.beau) tourVol(); else {
        ctx.strokeStyle = '#4d6158'; ctx.lineWidth = Math.max(1, 0.8 * zoom) * dpr; ctx.strokeRect(wx(PAD + 4), wy(55), 6 * zoom * dpr, 55 * zoom * dpr); }
        }
      }
      // nuages de Garock (monde réel : on les traverse en montant)
      if (!land) for (const c of CLOUDS) {
        const cx = wx(c.x), cy = wy(c.y), cw = Math.max(18, c.w * zoom) * dpr;
        if (cx < -cw * 2 || cx > (W * dpr) + cw * 2 || cy < -cw || cy > H * dpr + cw) continue;
        if (F.beau) { const im = B.art('nuage' + (Math.floor(c.w) % 3)); if (im) { const fo = 1 - Math.max(0, Math.min(1, (v.y - 9000) / 11000)); if (fo <= 0) continue; ctx.globalAlpha = Math.min(0.95, c.a * 2.2) * fo; ctx.drawImage(im, cx - cw * 1.25, cy - cw * 0.55, cw * 2.5, cw * 1.015); continue; } }
        ctx.globalAlpha = Math.min(0.75, c.a * 1.6) * (1 - Math.min(1, v.y / 30000) * 0.5); ctx.fillStyle = '#eef6f3';
        ctx.beginPath(); ctx.ellipse(cx, cy, cw, cw * 0.28, 0, 0, 7); ctx.ellipse(cx - cw * 0.35, cy - cw * 0.12, cw * 0.45, cw * 0.25, 0, 0, 7); ctx.ellipse(cx + cw * 0.3, cy - cw * 0.16, cw * 0.38, cw * 0.24, 0, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // couloir idéal, anneaux et ballons-sondes (montée)
      if (!land && (M.phase === 'ascent' || M.phase === 'ready') && M.path) {
        if (M.firstFlight) { ctx.strokeStyle = 'rgba(92,200,240,.35)'; ctx.lineWidth = 2 * dpr; ctx.setLineDash([4 * dpr, 8 * dpr]); ctx.beginPath();
        M.path.pts.forEach((q, i) => { if (i % 2) return; ctx[i ? 'lineTo' : 'moveTo'](wx(q[0]), wy(q[1])); }); ctx.stroke(); ctx.setLineDash([]); }
        const nxt = M.rings.find(r => !r.got && !r.miss);
        for (const r of M.rings) {
          const R = Math.max(10, r.r * zoom) * dpr, pul = r === nxt ? 0.75 + 0.25 * Math.sin(blink * 6) : 0.45;
          ctx.save(); ctx.translate(wx(r.x), wy(r.y)); ctx.rotate(r.ang);
          ctx.strokeStyle = r.got ? 'rgba(70,224,160,.35)' : r.miss ? 'rgba(255,93,93,.25)' : `rgba(92,200,240,${pul.toFixed(2)})`; ctx.lineWidth = (r === nxt ? 4 : 2.5) * dpr;
          ctx.beginPath(); ctx.ellipse(0, 0, R, R * 0.32, 0, 0, 7); ctx.stroke(); ctx.restore();
        }
        for (const b of M.balloons) {
          if (b.got) continue;
          const bx = wx(b.x), by = wy(b.y), br2 = Math.max(6, 18 * zoom) * dpr;
          ctx.strokeStyle = 'rgba(255,207,92,.35)'; ctx.lineWidth = 1.5 * dpr; ctx.setLineDash([3 * dpr, 4 * dpr]); ctx.beginPath(); ctx.arc(bx, by, Math.max(br2 * 2, b.cr * zoom * dpr), 0, 7); ctx.stroke(); ctx.setLineDash([]);
          if (F.beau) B.halo(ctx, bx, by, br2 * 3, '#ffcf5c', 0.3);
          ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.arc(bx, by - br2 * 0.6, br2, 0, 7); ctx.fill();
          ctx.strokeStyle = '#9fb3aa'; ctx.lineWidth = 1 * dpr; ctx.beginPath(); ctx.moveTo(bx, by + br2 * 0.4); ctx.lineTo(bx, by + br2 * 1.4); ctx.stroke();
          ctx.fillStyle = (Math.floor(blink * 3) % 2) ? '#ffcf5c' : '#5b4a2a'; ctx.fillRect(bx - br2 * 0.3, by + br2 * 1.4, br2 * 0.6, br2 * 0.5);
        }
        if (nxt) edgeArrow(nxt.x, nxt.y, '#5cc8f0', 'anneau');
      }
      // balise du pas de tir / de la zone de pose (descente)
      if (M.phase === 'descent' || M.phase === 'booster') {
        const bc = land ? L.mark : '#ffb547', bx = wx(0), bw = Math.max(4 * dpr, PAD * 2 * zoom * dpr), top = wy(Math.min(4000, v.y + 400));
        const gg = ctx.createLinearGradient(0, top, 0, wy(0)); gg.addColorStop(0, 'rgba(255,181,71,0)'); gg.addColorStop(1, land ? 'rgba(255,255,255,.18)' : 'rgba(255,181,71,.22)');
        ctx.fillStyle = gg; ctx.fillRect(bx - bw / 2, top, bw, wy(0) - top);
        ctx.fillStyle = bc; ctx.globalAlpha = 0.9; ctx.fillRect(bx - 1 * dpr, wy(0) - Math.max(6, 3 * zoom) * dpr, 2 * dpr, Math.max(6, 3 * zoom) * dpr); ctx.globalAlpha = 1;
        edgeArrow(0, F.groundAt(0) + 2, bc, land ? 'zone' : 'pas de tir');
        // rentrée : croix rouge de l'impact prévu
        if (M.reentry && M.phase === 'descent' && M.reentry.pred != null && v.y > 2500) {
          const px = M.reentry.pred, gy = F.groundAt(px), cx = wx(px), cy = wy(gy), r = 7 * dpr;
          ctx.strokeStyle = '#ff5d5d'; ctx.lineWidth = 2.5 * dpr; ctx.beginPath(); ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r); ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r); ctx.stroke();
          edgeArrow(px, gy + 2, '#ff5d5d', 'impact', 34);
        }
      }
      // particules
      const sv = Math.max(zoom, Math.min(4, (H * 0.16) / Math.max(10, hv)) * Math.max(0.32, Math.min(1, 1 - (alt - 600) / 22000))); // même échelle que la fusée ; plus petite très haut
      for (const p of parts) {
        if (p.c === 'k') { // bouffée de fumée : chaude près de la tuyère, puis grise, puis dissipée
          const t = 1 - p.l / (p.l0 || 6), a2 = Math.max(0, (p.pyro ? 0.5 : 0.36) * Math.pow(Math.max(0, 1 - t), 1.4) * (p.g ?? 1));
          if (a2 < 0.005) continue;
          if (F.beau) { const ch = t < 0.06 && !p.pyro, r2 = Math.max(1.5, p.r * sv) * dpr * 1.45; ctx.globalAlpha = Math.min(1, a2 * 1.7); ctx.drawImage(B.bouffee(ch ? '#ffcf8a' : t < 0.3 ? '#dfe3e2' : '#aeb7ba'), wx(p.x) - r2, wy(p.y) - r2, r2 * 2, r2 * 2); continue; }
          ctx.globalAlpha = a2; ctx.fillStyle = t < 0.06 && !p.pyro ? '#ffe8b8' : t < 0.3 ? '#e4e8e6' : '#b4bcbd';
          ctx.beginPath(); ctx.arc(wx(p.x), wy(p.y), Math.max(1.5, p.r * sv) * dpr, 0, 7); ctx.fill(); continue;
        }
        ctx.globalAlpha = Math.max(0, Math.min(1, p.l));
        if (p.c === 'c' && F.beau) { const r2 = Math.max(2, p.r * zoom) * dpr * 1.5; ctx.globalAlpha = Math.max(0, Math.min(0.5, p.l * 0.2)); ctx.drawImage(B.bouffee('#c9d2cf'), wx(p.x) - r2, wy(p.y) - r2, r2 * 2, r2 * 2); continue; }
        if (p.c === 'c') { ctx.globalAlpha = Math.max(0, Math.min(0.3, p.l * 0.12)); ctx.fillStyle = '#c9d2cf'; ctx.beginPath(); ctx.arc(wx(p.x), wy(p.y), Math.max(2, p.r * zoom) * dpr, 0, 7); ctx.fill(); continue; }
        ctx.fillStyle = p.col || (p.c === 's' ? '#ffcf5c' : p.c === 'w' ? '#dbe7e1' : p.c === 'f' ? '#ff8a3d' : '#3a3d52');
        const s = Math.max(p.c === 'y' ? 2.5 : 1.5, (p.c === 's' ? 1.2 : 0.9) * zoom) * dpr;
        if (F.beau && (p.c === 's' || p.c === 'f')) { B.halo(ctx, wx(p.x), wy(p.y), s * 2.4, p.c === 's' ? '#ffcf5c' : '#ff8a3d', 0.9); continue; }
        ctx.fillRect(wx(p.x) - s / 2, wy(p.y) - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      // véhicule (taille minimale à l'écran)
      const s = sv; // retours de test 4 : la fusée rapetisse avec l'altitude, puis grossit à la descente
      if (land && L.heat && !v.dead && M.heat > 450) { const hk = Math.min(1, (M.heat - 450) / 500), rr = Math.max(14, hv * s * 0.9) * dpr, pg = ctx.createRadialGradient(wx(v.x), wy(v.y + hv / 2), 0, wx(v.x), wy(v.y + hv / 2), rr); pg.addColorStop(0, `rgba(255,107,53,${(0.55 * hk).toFixed(2)})`); pg.addColorStop(1, "rgba(255,107,53,0)"); ctx.fillStyle = pg; ctx.fillRect(wx(v.x) - rr, wy(v.y + hv / 2) - rr, rr * 2, rr * 2); }
      if (M.debris) for (const d of M.debris) { ctx.globalAlpha = Math.max(0, Math.min(1, (14 - d.t) / 3)); drawVehicle(d, s, false); ctx.globalAlpha = 1; }
      if (M.sepFlash) { const k = M.sepFlash.t / 0.4, rr = Math.max(18, width(v) * s * 4) * dpr * (1.4 - k * 0.4), fx = wx(M.sepFlash.x), fy = wy(M.sepFlash.y), fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, rr); fg.addColorStop(0, `rgba(255,250,230,${(0.9 * k).toFixed(2)})`); fg.addColorStop(0.35, `rgba(255,200,120,${(0.4 * k).toFixed(2)})`); fg.addColorStop(1, 'rgba(255,160,80,0)'); ctx.fillStyle = fg; ctx.fillRect(fx - rr, fy - rr, rr * 2, rr * 2); }
      drawVehicle(v, s, true);
      // arrivée : extracteur planté, antenne qui cherche Garock, module de remontée qui repart
      if (M.dp || M.upY != null) {
        const P = M.dp, gy = wy(F.groundAt(v.x)), u = Math.max(1.4, zoom) * dpr, k2 = s * dpr;
        if (!P || P.st !== 'drill' || P.prog > 0) { const ex = wx(v.x + width(v) * 0.9 + 3), hgt = (P && P.st === 'drill' ? P.prog : 1) * 4 * u; ctx.fillStyle = '#d4d8e4'; ctx.fillRect(ex - 1.2 * u, gy - hgt, 2.4 * u, hgt); ctx.fillStyle = '#ffb547'; ctx.fillRect(ex - 1.6 * u, gy - hgt - 0.6 * u, 3.2 * u, 0.6 * u); if (!P || P.st !== 'drill') { ctx.fillStyle = (Math.floor(M.t * 2) % 2) ? '#46e0a0' : '#1d5e57'; ctx.fillRect(ex - 0.4 * u, gy - hgt - 1.4 * u, 0.8 * u, 0.8 * u); } }
        const ax = wx(v.x - width(v) * 0.9 - 3), el = P && P.el != null ? P.el : 45, aa = -el * Math.PI / 180;
        ctx.strokeStyle = '#9aa0b4'; ctx.lineWidth = 0.4 * u; ctx.beginPath(); ctx.moveTo(ax, gy); ctx.lineTo(ax, gy - 3 * u); ctx.stroke();
        ctx.save(); ctx.translate(ax, gy - 3 * u); ctx.rotate(aa * (P && P.az < 0 ? -1 : 1) - (P && P.az < 0 ? Math.PI : 0)); ctx.strokeStyle = '#d4d8e4'; ctx.lineWidth = 0.5 * u; ctx.beginPath(); ctx.arc(0, 0, 1.8 * u, -Math.PI / 2, Math.PI / 2, true); ctx.stroke(); ctx.restore();
        if (P && (P.st === 'tx' || P.st === 'up')) { ctx.strokeStyle = 'rgba(70,224,160,.6)'; ctx.lineWidth = 1 * dpr; for (let i = 0; i < 3; i++) { const rr = ((M.t * 30 + i * 12) % 36) * u / 3; ctx.globalAlpha = 1 - rr / (12 * u); ctx.beginPath(); ctx.arc(ax, gy - 3 * u, rr, -Math.PI * 0.9, -Math.PI * 0.1); ctx.stroke(); } ctx.globalAlpha = 1; }
        if (M.upY > 0) { const mx = wx(v.x), my = wy(v.y + height(v) + M.upY), mw = Math.max(5 * dpr, width(v) * 0.5 * k2); ctx.fillStyle = 'rgba(255,207,92,.9)'; ctx.beginPath(); ctx.moveTo(mx - mw * 0.3, my); ctx.lineTo(mx, my + mw * (1.4 + Math.random())); ctx.lineTo(mx + mw * 0.3, my); ctx.fill(); ctx.fillStyle = '#f4f5f9'; ctx.beginPath(); ctx.moveTo(mx - mw / 2, my); ctx.lineTo(mx + mw / 2, my); ctx.lineTo(mx + mw * 0.3, my - mw); ctx.lineTo(mx - mw * 0.3, my - mw); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#46e0a0'; ctx.fillRect(mx - mw * 0.12, my - mw * 0.7, mw * 0.24, mw * 0.24); if (rnd() < 0.7) parts.push({ x: v.x + (rnd() - 0.5), y: v.y + height(v) + M.upY - 1, vx: (rnd() - 0.5) * 3, vy: -6 - rnd() * 6, l: 0.6, c: 'f' }); }
      }
      // effets d'air : cône de condensation à la montée, plasma de rentrée à la descente
      if (!v.dead && (!land || env.rho0)) {
        const rho = (env.rho0 ?? 1.2) * Math.exp(-alt / ATM_H), sp = Math.hypot(v.vx, v.vy), q = 0.5 * rho * sp * sp;
        const cx = wx(v.x + Math.sin(v.a) * hv * 0.55), cy = wy(v.y + Math.cos(v.a) * hv * 0.55), rr = Math.max(10, width(v) * s * 1.6) * dpr;
        if ((M.phase === 'descent' || M.phase === 'booster') && sp > 160 && q > 1500) {
          const k2 = Math.min(1, (sp - 160) / 300) * Math.min(1, q / 15000) * (M.reentry ? Math.min(1, M.heat / 350) : 1), dx = v.vx / sp, dy = v.vy / sp;
          const px = wx(v.x) + dx * rr * 0.8, py = wy(v.y) - dy * rr * 0.8, pg = ctx.createRadialGradient(px, py, 0, px, py, rr * 2.2);
          pg.addColorStop(0, `rgba(255,220,150,${(0.8 * k2).toFixed(2)})`); pg.addColorStop(0.4, `rgba(255,120,50,${(0.5 * k2).toFixed(2)})`); pg.addColorStop(1, 'rgba(255,80,30,0)');
          ctx.fillStyle = pg; ctx.fillRect(px - rr * 2.2, py - rr * 2.2, rr * 4.4, rr * 4.4);
          if (rnd() < k2) parts.push({ x: v.x - dx * 3, y: v.y - dy * 3, vx: v.vx * 0.7 + (rnd() - 0.5) * 20, vy: v.vy * 0.7 + (rnd() - 0.5) * 20, l: 0.5, c: 'f' });
        }
      }
      // traits de vitesse au-dessus de 10 km
      if (!land && M.phase === 'ascent' && v.y > 10000 && v.vx > 600) {
        ctx.strokeStyle = 'rgba(220,240,255,.12)'; ctx.lineWidth = 1 * dpr; const L3 = Math.min(140, v.vx / 14);
        for (let i = 0; i < 26; i++) { const sx = ((STARS[i][0] * W - M.t * v.vx * 0.25) % W + W) % W, sy = STARS[i][1] * H; ctx.beginPath(); ctx.moveTo(sx * dpr, sy * dpr); ctx.lineTo((sx + L3) * dpr, sy * dpr); ctx.stroke(); }
      }
      // point d'impact prévu (aide) en descente
      if ((M.phase === 'descent' || M.phase === 'booster') && env.stab) {
        let x = v.x, y = v.y, vx = v.vx, vy = v.vy;
        for (let i = 0; i < 800; i++) { vy -= gl * 0.05; x += vx * 0.05; y += vy * 0.05; if (y <= F.groundAt(x)) break; }
        ctx.fillStyle = '#ffb547'; ctx.beginPath(); const ix = wx(x), iy = wy(F.groundAt(x)); ctx.moveTo(ix, iy - 2 * dpr); ctx.lineTo(ix - 6 * dpr, iy - 12 * dpr); ctx.lineTo(ix + 6 * dpr, iy - 12 * dpr); ctx.fill();
      }
    }

    /* ---- tableau de bord ---- */
    const hudEl = $('fl-hud');
    function bar(p, cls) { return `<i class="fl-bar ${cls || ''}"><i style="width:${Math.max(0, Math.min(100, p * 100))}%"></i></i>`; }
    function hud() {
      objHud();
      if (M.phase === 'recine') { hudEl.innerHTML = '<div class="fl-big">20 km</div><small>RENTRÉE AUTOMATIQUE · MUSKI PILOTE</small><p class="note">À 20 km, tu reprends la main. Espace pour passer.</p>'; $('fl-say').textContent = M.say; return; }
      if (M.skimView) {
        const K = M.sk, C = Wd.skim, alt = K.h - skGround(K.t);
        hudEl.innerHTML = `<div class="fl-big">${fr(K.fill * 100)} %</div><small>CUVES DE L'ÉCOPE · COLOSSE</small>
          <dl><dt>Temps</dt><dd>${fr(K.t)} s · max ${fr(C.dur)} s</dd><dt>Aspiration</dt><dd class="${K.rate >= 1 ? 'good' : K.rate > 0 ? 'warn' : 'bad'}">${K.rate >= 1 ? 'à fond' : K.rate > 0.5 ? 'bonne' : K.rate > 0 ? 'faible' : 'nulle ↓'}</dd><dt>Au-dessus du relief</dt><dd class="${alt < 0.025 ? 'bad' : ''}">${fr(Math.max(0, alt) * 2000)} m</dd>
          <dt>Coque</dt><dd class="${K.heat > 850 ? 'bad' : K.heat > 650 ? 'warn' : 'good'}">${fr(K.heat)} °C${shield ? ' · bouclier' : ''}</dd><dt>Δv restant</dt><dd>${fr(F.dvLeft(v))} m/s</dd></dl>${bar(K.fill, 'cy')}
          <p class="note">${K.fill >= 1 ? '<b>Cuves pleines : Espace pour larguer le module.</b>' : `Pleines avant ${fr(C.min + 20)} s : Parfait · avant ${fr(C.min + 40)} s : Bon.`}</p>`;
        $('fl-say').textContent = M.say; return;
      }
      if (NAVP.includes(M.phase) || M.phase === 'navcard') {
        let h = `<div class="fl-big">${fr(F.dvLeft(v))} m/s</div><small>Δv RESTANT · ${esc(Wd.n.toUpperCase())}</small>`;
        if (NAVG[M.phase]) h += NAVG[M.phase].hud();
        if (M.phase === 'couloir') h += `<dl><dt>Traversée</dt><dd>${fr(M.co.t / M.co.dur * 100)} %</dd><dt>Chocs</dt><dd class="${M.co.hits >= CO_MAXHIT ? 'bad' : M.co.hits ? 'warn' : 'good'}">${M.co.hits} / ${CO_MAXHIT}</dd><dt>Boucliers</dt><dd class="${M.co.sh ? 'good' : ''}">${M.co.sh ? M.co.sh + ' en réserve' : 'aucun'}</dd><dt>Essai</dt><dd>${(M.navFails || 0) + 1} / 3</dd></dl>${bar(M.co.t / M.co.dur, 'cy')}`;
        if (M.phase === 'fronde') { const P = M.fr; h += `<dl><dt>Passage visé</dt><dd>${P.x < -4 ? fr(Math.abs(P.y), 2) + ' R' : 'verrouillé'}</dd><dt>Plus près</dt><dd class="${P.rmin < 1.3 ? 'warn' : ''}">${P.rmin < 50 ? fr(P.rmin, 2) + ' R' : '—'}</dd><dt>Cap actuel</dt><dd>${fr(Math.atan2(P.vy, P.vx) * 180 / Math.PI)}°</dd><dt>Cap de Givre</dt><dd>${FR_TGT}°</dd></dl><p class="note">R = rayon de Colosse. Sous ${fr(FR_RMIN, 2)} R, on tombe.</p>`; }
        hudEl.innerHTML = h; $('fl-say').textContent = M.say; return;
      }
      const alt = Math.max(0, v.y - F.groundAt(v.x)), vs = -v.vy, hs = v.vx, ang = v.a * 180 / Math.PI;
      const st = v.stages[0], fuelP = st && st.fuel0 ? st.fuel / st.fuel0 : 0;
      const m = mass(v), twr = thrustMax(v) / (m * gl);
      let h = `<div class="fl-big">${alt >= 10000 ? fr(alt / 1000, 1) + ' km' : fr(alt) + ' m'}</div><small>ALTITUDE${M.warp > 1 ? ' · temps ×' + M.warp : ''}</small>
        <dl><dt>V. verticale</dt><dd class="${(M.phase === 'descent' || M.phase === 'booster') ? (vs < 2 ? 'good' : vs < 4 ? '' : vs < 7 ? 'warn' : 'bad') : ''}">${vs > 0 ? '↓' : '↑'} ${fr(Math.abs(vs), 1)} m/s</dd>
        <dt>V. horizontale</dt><dd>${hs >= 0 ? '→' : '←'} ${fr(Math.abs(hs), 1)} m/s</dd>
        <dt>Assiette</dt><dd class="${Math.abs(ang) < 3 ? 'good' : Math.abs(ang) < 8 ? 'warn' : ''}"><span class="fl-att" style="transform:rotate(${ang}deg)">▲</span> ${fr(ang, 0)}°</dd>
        <dt>Poussée</dt><dd>${fr(v.thr * 100)} % <small>(réglée ${fr((v.set ?? 1) * 100)} %${v.lock ? " · bloquée" : ""})</small>${twr ? ` · P/P ${fr(twr * v.thr, 2)}` : ''}</dd>
        <dt>Ergol (étage)</dt><dd>${fr((st ? st.fuel : 0) / 1000, 2)} t</dd></dl>${bar(fuelP, fuelP < 0.15 ? 'bad' : fuelP < 0.35 ? 'warn' : '')}
        <dl><dt>Δv restant</dt><dd>${fr(F.dvLeft(v))} m/s</dd><dt>Étages</dt><dd>${v.stages.length}</dd></dl>`;
      // test final (« petit rappel qu'il faut appuyer sur E pour séparer ») : tant qu'il reste un étage à larguer, une touche E
      // affichée sous les jauges ; elle clignote quand l'étage du bas est presque vide
      if (v.stages.length > 1 && st && st.th) {
        const vide = fuelP < 0.08;
        h += `<div class="fl-sep${vide ? ' fl-sep-go' : ''}"><kbd>E</kbd> ${vide ? 'Étage vide : larguer maintenant !' : 'séparer l’étage quand il est vide'}</div>`;
      }
      if (M.phase === 'ascent' || M.phase === 'ready') {
        const tgt = Math.max(0, Math.min(83, (v.y - 500) / 14500 * 83));
        h += `<div class="fl-goal"><small>ORBITE : ${fr(ORB_ALT / 1000)} km et ${fr(VORB)} m/s de côté</small>${bar(v.y / ORB_ALT, 'cy')}${bar(Math.max(0, hs) / VORB, 'cy')}${env.stab ? `<small>Inclinaison conseillée : ${fr(tgt)}°</small>` : ''}</div>`;
      } else if (M.phase === 'descent' || M.phase === 'booster') {
        const am = thrustMax(v) / m * Math.max(0.2, Math.cos(v.a)) - gl, brake = vs > 0 && am > 0 ? vs * vs / (2 * am) : 0;
        const off = Math.abs(v.x) - PAD;
        if (!land && M.recDone && M.phase === 'descent') { const rec = recV(alt), ok = vs <= rec * 1.25 && vs >= rec * 0.4; h += `<div class="fl-goal fl-rec"><small>VITESSE CONSEILLÉE · <b>${fr(rec)} m/s</b> · toi : <b class="${vs > rec * 1.25 ? 'bad' : ok ? 'good' : 'warn'}">${fr(vs)} m/s</b></small>${bar(Math.min(1, vs / (rec * 2)), vs > rec * 1.25 ? 'bad' : ok ? 'cy' : 'warn')}<small>${vs > rec * 1.25 ? 'Trop vite : freine (Espace) ou parachute (P).' : vs < rec * 0.4 ? 'Tu peux descendre plus vite : ça économise l’ergol.' : 'Parfait, garde ce rythme.'}</small></div>`; }
        // retours de test 6 : rappels bien visibles pour le parachute (Brasier surtout) et les pieds
        if (M.phase === 'descent') {
          const spd = Math.hypot(v.vx, v.vy), cAlt = env.chuteAlt || CHUTE_ALT, air = !land || !!env.rho0;
          if (air && nChutes(v) && !v.chute && alt < cAlt && vs > 40) {
            const tooFast = spd > CHUTE_VMAX * (F.tk(S, 'chute') ? 1.31 : 1);
            h += `<div class="fl-remind ${tooFast ? 'bad' : ''}">${tooFast ? 'TROP VITE POUR LE PARACHUTE : freine sous 260 m/s, puis <b>P</b>' : 'TU TOMBES VITE : DÉPLOIE LE PARACHUTE · <b>P</b>'}</div>`;
            if (!M.saidChute && !tooFast) { M.saidChute = 1; say('On tombe trop vite ! Le parachute, vite : touche P !', true); }
          }
          if (hasLegs(v) && !v.legT && alt < 900) {
            h += `<div class="fl-remind">SORS LES PIEDS · <b>G</b></div>`;
            if (!M.saidLegs) { M.saidLegs = 1; say('Le sol approche : sors les pieds (G) !', true); }
          }
        }
        if (M.reentry && M.phase === 'descent') {
          const R = M.reentry, c = reAttitude(v), km = x => fr(Math.abs(x) / 1000, x && Math.abs(x) < 10000 ? 1 : 0) + ' km', hk = M.heat / HEAT_MAX;
          const pr = R.pred == null ? '<dd class="warn">pas de rentrée : freine</dd>' : Math.abs(R.pred) < 1500 ? '<dd class="good">sur le pas de tir</dd>' : `<dd class="${Math.abs(R.pred) < 8000 ? 'warn' : 'bad'}">${km(R.pred)} ${R.pred < 0 ? 'trop court' : 'trop loin'}</dd>`;
          h += `<dl>${alt > 6000 ? `<dt>Pas de tir</dt><dd>${v.x < 0 ? "→ " : "← "}${km(v.x)}</dd><dt>Impact prévu</dt>${pr}` : ""}
            <dt>Attitude</dt><dd class="${c > 0.85 ? 'good' : c > 0.3 ? 'warn' : 'bad'}">${c > 0.85 ? 'queue au vent' : c > 0.3 ? 'de biais' : c > -0.3 ? 'de travers' : 'nez en avant'}</dd>
            <dt>Coque</dt><dd class="${hk > 0.75 ? 'bad' : hk > 0.5 ? 'warn' : 'good'}">${fr(20 + M.heat)} °C</dd></dl>${bar(hk, hk > 0.75 ? 'bad' : hk > 0.5 ? 'warn' : '')}`;
        }
        const hiRe = M.reentry && M.phase === 'descent' && alt > 6000;
        if (hiRe) h += `<div class="fl-lights"><span class="${!hasLegs(v) ? 'off' : v.legs > 0.9 ? 'on' : v.legT ? 'blink' : ''}">PIEDS <kbd>G</kbd></span><span class="${!nChutes(v) ? 'off' : v.chute === 1 ? 'on' : v.chute === -1 ? 'bad' : ''}">PARA <kbd>P</kbd></span><span class="${env.stab ? 'on' : ''}">STAB <kbd>T</kbd></span></div>`;
        else h += `<dl><dt>Freinage plein gaz</dt><dd class="${am <= 0 ? '' : alt < brake * 1.15 ? 'bad' : alt < brake * 1.6 ? 'warn' : 'good'}">${am > 0 ? fr(brake) + ' m' : 'moteur trop faible'}</dd>
          ${land && L.heat ? `<dt>Coque</dt><dd class="${M.heat > 850 ? 'bad' : M.heat > 650 ? 'warn' : 'good'}">${fr(M.heat)} °C · +${fr(M.heatRate || 0, 1)}/s</dd>` : ''}${land && L.gusts ? `<dt>Vent</dt><dd class="${Math.abs(env.wind) > 12 ? 'warn' : ''}">${env.wind >= 0 ? '→' : '←'} ${fr(Math.abs(env.wind))} m/s</dd>` : ''}<dt>${land ? 'Zone de pose' : 'Pas de tir'}</dt><dd class="${off <= 0 ? 'good' : 'warn'}">${off <= 0 ? 'au-dessus' : (v.x < 0 ? '→ ' : '← ') + fr(off) + ' m'}</dd></dl>
          <div class="fl-lights"><span class="${!hasLegs(v) ? 'off' : v.legs > 0.9 ? 'on' : v.legT ? 'blink' : ''}">PIEDS <kbd>G</kbd></span><span class="${(land && !env.rho0) || !nChutes(v) ? 'off' : v.chute === 1 ? 'on' : v.chute === -1 ? 'bad' : ''}">PARA <kbd>P</kbd></span><span class="${env.stab ? 'on' : ''}">STAB <kbd>T</kbd></span></div>`;
      }
      hudEl.innerHTML = h;
      $('fl-say').textContent = M.phase === 'ready' ? SAY.ready : M.say;
    }
    /* ---- ordre de mission, étapes, bonus (retours de test 3) ---- */
    // conseils sans dévoiler ce qui est noté (retours de test 4 : le joueur découvre seul)
    const TIPS = ['Les anneaux bleus ne sont pas là pour décorer.', 'Muski note tout : un vol propre rapporte plus qu’un vol réussi de justesse.', 'Un peu d’ergol gardé en orbite, c’est un peu de liberté au retour.', 'Une montée franche vaut mieux qu’une longue hésitation.', 'Il paraît que de vieux ballons de l’Aube flottent encore là-haut.', 'Le pas de tir a une cible peinte au centre. Juste pour info.', 'Les derniers mètres se jouent tout en douceur.'];
    function briefLaunch() {
      const why = Wd ? `Cap sur <b>${esc(Wd.n)}</b>. Tous les voyages partent de l’orbite de Garock : on y monte d’abord, puis ${esc(NAVN[Wd.nav] ? NAVN[Wd.nav].toLowerCase() : 'navigation')} et voyage. Là-bas : ${esc(F.RES[Wd.res] ? F.RES[Wd.res].n.toLowerCase() : 'des ressources')} à extraire (pose un kit extracteur), et de la science.`
        : `<b>Pourquoi l’orbite de Garock ?</b> C’est la porte de tous les autres mondes : chaque voyage part de là. Chaque vol rapporte de la <b>science</b> (pour la Recherche), et un vol bien mené rapporte aussi des <b>matériaux</b>. Et Muski adore la vue.${!S.zero ? ' <b>Et puis</b> : depuis quelques jours, Muski capte un drôle de signal qui vient de là-haut. Allons voir.' : ''}`;
      overlay(`<div class="fl-card fl-brief"><div class="stamp">ORDRE DE MISSION</div><p>${why}</p>
        <div class="fl-target"><div><b>20 km</b><small>d’altitude</small></div><span>et</span><div><b>${fr(VORB)} m/s</b><small>de vitesse de côté</small></div></div>
        <p class="note">Monter ne suffit pas : c’est la vitesse de côté qui empêche de retomber. Pars tout droit, puis couche-toi peu à peu vers la droite. Des anneaux bleus jalonnent une belle montée.</p>
        <h3>Conseils de Muski</h3><ul class="fl-bl">${TIPS.slice().sort(() => rnd() - 0.5).slice(0, 3).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
        <p class="note">${Wd ? '' : 'Ensuite, le retour : parachute sous 5 km, pieds avant de toucher, et pose sur le pas de tir (la balise orange).'}</p>
        <button class="btn" type="button" data-fl="brief-ok">En piste !</button> <button class="btn g" type="button" data-fl="later">Pas maintenant</button></div>`);
    }
    function steps() {
      const L2 = [], booster = !M.zeroRocket && (v.stages.length > 1 || M.booster || M.boosterRes || M.mainV) && S.chantier && S.chantier.i >= 2;
      if (land) {
        if (!Wd.skim) {
          L2.push({ t: `Descendre vers la zone de pose (repère qui clignote)`, d: () => Math.abs(v.x) < PAD + 30 && v.y - F.groundAt(v.x) < 400 });
          if (env.rho0 && nChutes(v)) L2.push({ t: 'Parachute (P) quand l’air s’épaissit', d: () => v.chute === 1 });
          if (hasLegs(v)) L2.push({ t: 'Pieds (G) avant de toucher', d: () => v.legs > 0.9 });
          L2.push({ t: 'Se poser dans la zone, sous 4 m/s', d: () => !!M.landRes });
        }
        return L2;
      }
      L2.push({ t: 'Décoller : maintiens Espace (ou Z pour bloquer les gaz)', d: () => M.phase !== 'ready' });
      L2.push({ t: 'Passé 1 km, pencher vers la droite (→ ou D)', d: () => M.orbit || (v.y > 1500 && v.a > 0.12) });
      L2.push({ t: 'Monter jusqu’à 20 km', d: () => M.orbit || M.maxAlt >= ORB_ALT, p: () => M.maxAlt / ORB_ALT, f: () => M.orbitMiss });
      L2.push({ t: `Filer à ${fr(VORB)} m/s de côté : l’orbite !`, d: () => M.orbit, p: () => Math.max(0, v.vx) / VORB, f: () => M.orbitMiss });
      if (booster) L2.push({ t: 'Poser le booster sur le pas de tir', d: () => !!M.boosterRes, f: () => M.boosterRes && (M.boosterRes.g.startsWith('Crash') || M.boosterRes.g === 'Perdu') });
      if (Wd) { L2.push({ t: `Partir vers ${Wd.n}`, d: () => !!M.voyage }); return L2; }
      if (!M.orbitMiss) {
        L2.push({ t: 'Rentrée : Muski pilote (plasma, nuages)', d: () => !!M.recDone });
        L2.push({ t: 'À 20 km : suivre la vitesse conseillée', d: () => !!M.recDone && (v.y < 3000 || !!M.landRes) });
      }
      if (nChutes(v)) L2.push({ t: 'Parachute (P) sous 5 km et 260 m/s', d: () => v.chute === 1 || !!M.landRes });
      if (hasLegs(v)) L2.push({ t: 'Pieds (G) avant de toucher', d: () => v.legs > 0.9 || !!M.landRes });
      L2.push({ t: 'Se poser sur le pas de tir, sous 4 m/s', d: () => !!M.landRes && !M.landRes.g.startsWith('Crash'), f: () => !!M.landRes && M.landRes.g.startsWith('Crash') });
      return L2;
    }
    const objEl = $('fl-obj');
    function objHud() {
      if (M.skimView || NAVP.includes(M.phase) || ['navcard', 'window', 'station', 'deploy', 'recine'].includes(M.phase)) { objEl.hidden = true; return; }
      objEl.hidden = false;
      const L2 = steps(); let cur = -1;
      const li = L2.map((s, i) => {
        if (!M.stepDone[i] && s.d()) M.stepDone[i] = true;
        const fail = !M.stepDone[i] && s.f && s.f(), done = M.stepDone[i];
        if (!done && !fail && cur < 0) cur = i;
        const p = cur === i && s.p ? `<i class="fl-bar cy"><i style="width:${Math.max(0, Math.min(100, s.p() * 100))}%"></i></i>` : '';
        return `<li class="${done ? 'ok' : fail ? 'ko' : cur === i ? 'cur' : ''}">${done ? '✓' : fail ? '✗' : cur === i ? '▸' : '○'} ${esc(s.t)}${p}</li>`;
      }).join('');
      const rg = M.rings.length ? `<small>Anneaux ${M.rings.filter(r => r.got).length} / ${M.rings.length}</small>` : "";
      objEl.innerHTML = `<b>MISSION</b><ol>${li}</ol>${rg}`;
    }
    function sparkle(x, y, col) { for (let i = 0; i < 36; i++) { const a = rnd() * 6.28, s = 20 + rnd() * 80; parts.push({ x, y, vx: Math.cos(a) * s + v.vx * 0.6, vy: Math.sin(a) * s + v.vy * 0.6, l: 0.6 + rnd() * 0.6, c: 'y', col }); } }
    function collect() {
      for (const r of M.rings) {
        if (r.got || r.miss) continue;
        if (Math.hypot(v.x - r.x, v.y - r.y) < r.r) { r.got = true; F.Sfx.play('beep'); sparkle(r.x, r.y, '#5cc8f0'); say(`Anneau ${M.rings.filter(q => q.got).length} / ${M.rings.length} !`, true); }
        else if (v.y > r.y + r.r * 1.2) r.miss = true;
      }
      for (const b of M.balloons) if (!b.got && Math.hypot(v.x - b.x, v.y - b.y) < b.cr) { b.got = true; F.Sfx.play('good'); sparkle(b.x, b.y, '#ffcf5c'); event('Données du ballon-sonde récupérées.', 'good'); say('Bip bip ! Données aspirées.', true); }
    }
    // bouton rouge (pas d'explication : à découvrir)
    $('fl-sd').addEventListener('click', () => {
      if (!['ascent', 'descent'].includes(M.phase) || M.paused || v.dead || M.mainV) return;
      M.paused = true;
      overlay(`<div class="fl-card"><div class="stamp bad">CAPOT ROUGE</div><p>Sous le capot, un gros bouton rouge. Muski le fixe sans rien dire.</p><button class="btn bad" type="button" data-fl="sd-go">Appuyer</button> <button class="btn g" type="button" data-fl="sd-no">Refermer le capot</button></div>`);
    });
    hud();
    if (land) brief(); else briefLaunch();
    requestAnimationFrame(frame);
    FL.debug = () => ({ v, M, env, keys, tick, press, anCorr, skGround, navStep: dt => { if (M.phase === 'skim' && !M.paused) return skimStep(dt); if (NAVG[M.phase] && !M.paused) NAVG[M.phase].step(dt); else if (M.phase === 'couloir' && !M.paused) couloirStep(dt); if (M.phase === 'deploy') deployStep(dt); } }); // outil de test (scénarios, robot)
  };
})(window.F);
