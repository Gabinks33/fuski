/* Fuski · simulation : production, chaleur, usure, monte-charge, chantier, missions de Muski. */
(function (F) {
  F.siloMul = S => (F.tk(S, 'silos') ? 1.5 : 1) * (F.tk(S, 'silos2') ? 1.5 : 1);
  F.misMul = S => (F.tk(S, 'agile') ? 0.7 : 1);
  // réserve (retours de test 3) : les machines qui transforment ne vident jamais un silo de produits sous 10 % de sa capacité,
  // pour que les constructions restent payables sans devoir mettre une presse en pause
  F.RESERVE_RES = ['lfer', 'lcuivre', 'tole', 'fil'];
  // équilibrage avant la V1 : la réserve s'arrête à 100 (10 % d'un grand silo bloquait tout), et les matières rares en gardent aussi un peu
  // (sinon les machines mangent tout, et le kit, les parachutes ou les modules attendent une heure)
  F.reserve = S => Math.min(100, Math.round(F.cap(S) * 0.1));
  F.RESERVE_RARE = { glace: 60, alliage: 40, puce: 10, neodyme: 10 };
  F.reserveDe = (S, k) => (F.RESERVE_RES.includes(k) ? F.reserve(S) : k === 'carbone' ? (S.worlds && S.worlds.opaline.landed ? 40 : 0) : F.RESERVE_RARE[k] || 0);
  F.keepsReserve = (S, inp) => Object.entries(inp).every(([k, n]) => { const r = F.reserveDe(S, k); return !r || S.silos[k] - n >= r; });
  F.offRate = S => (F.tk(S, 'veille') ? 0.2 : F.OFFLINE_RATE);
  F.cap = S => F.SILO_CAP[S.siloLv] * F.siloMul(S);
  // monte-charge : étages ouverts (le premier l'est au départ), et prochain étage à ouvrir (−1 : tout est ouvert)
  F.liftNext = S => { for (let r = 1; r < F.ROWS; r++) if (!F.cell(S, r, 0).dug) return r; return -1; };
  F.liftEt = S => { const n = F.liftNext(S); return n < 0 ? F.ROWS : n; };
  F.liftMin = (S, et) => Math.max(F.LIFT_ET[et - 1], F.LIFT[S.liftLv] || 0) * (F.tk(S, 'monte') ? 1.5 : 1); // objets /min avec « et » étages
  F.liftRate = S => F.liftMin(S, F.liftEt(S)) / 60;
  // une couche s'ouvre avec son étage de monte-charge (une couche déjà entamée dans une ancienne partie reste ouverte)
  F.etageOuvert = (S, r) => r === 0 || F.cell(S, r, 0).dug || S.grid.some(c => c.r === r && c.dug);
  // vitesse d'une machine, tous bonus compris
  F.machSpeed = (S, c) => { const m = c.m; return F.speedT(S.T[c.r]) * F.speedW(m.wear) * F.techSpeed(S, m.type) * F.geoBonus(S) * F.genSpeed(S) * F.lvMul(m) * F.autelBonus(S, m.type) * (F.buff(S, 'prod') ? 1.5 : 1); };
  // l'autel tient les comptes : production par minute, sorte de machine par sorte de machine { n, off, wait, out: { ressource: /min } }
  F.prodParMachine = S => {
    const P = {};
    for (const c of S.grid) {
      const m = c.m; if (!m) continue;
      const p = P[m.type] = P[m.type] || { n: 0, off: 0, wait: 0, out: {}, nb: {} }; p.n++;
      if (F.MACH[m.type].always) continue;
      if (m.off) { p.off++; continue; }
      if (m.st !== 'run') p.wait++;
      const k = 60 / F.machT(m) * F.machSpeed(S, c);
      Object.entries(F.machOut(m, c)).forEach(([x, n]) => { p.out[x] = (p.out[x] || 0) + n * k; p.nb[x] = (p.nb[x] || 0) + 1; });
    }
    return P;
  };
  F.speedT = T => (T > 75 ? 0.25 : T > 55 ? 0.5 : 1);
  F.speedW = w => (w >= 100 ? 0 : w >= 80 ? 0.75 : 1); // usure : 80 % → −25 % (équilibrage avant la V1 : c'était −50 %, trop dur quand on répare tard), 100 % → arrêt
  F.has = (S, cost) => Object.entries(cost).every(([k, n]) => S.silos[k] >= n - 1e-9);
  F.pay = (S, cost) => { for (const [k, n] of Object.entries(cost)) S.silos[k] = Math.max(0, S.silos[k] - n); };
  F.refund = (S, cost) => { for (const [k, n] of Object.entries(cost || {})) S.silos[k] = Math.min(F.cap(S), S.silos[k] + n); };
  F.room = (S, k) => F.cap(S) - S.silos[k];
  F.costOf = (S, def) => def.cost.find(c => F.has(S, c)) || def.cost[0];
  F.count = (S, t) => S.grid.filter(c => c.m && c.m.type === t).length;
  F.machT = m => { const d = F.MACH[m.type]; return (d.recipes && d.recipes[m.rec] && d.recipes[m.rec].t) || d.t; };
  F.defRec = (t, r) => { const d = F.MACH[t]; return d.recipes ? (d.recipes[r] ? r : Object.keys(d.recipes)[0]) : null; };
  /* Place restante pour une sortie : silo, ou rayonnage du hangar pour une pièce. */
  F.roomFor = (S, k) => (F.PARTS[k] ? F.partCap(S) - (S.parts[k] || 0) : F.room(S, k));

  F.machIn = m => { const d = F.MACH[m.type]; return d.recipes ? d.recipes[m.rec].in : (d.in || {}); };
  F.machOut = (m, cell) => {
    const d = F.MACH[m.type];
    if (m.type === 'foreuse') return { [F.VEIN[cell.v].out]: 1 };
    return d.recipes ? d.recipes[m.rec].out : (d.out || {});
  };

  /* Un pas de simulation de dt secondes. ev(type, data) signale les événements à l'interface. */
  F.step = function (S, dt, ev) {
    F.applyTech(S); F.tickBuffs(S, dt);
    const lent = F.ralenti || 1; // absence : seules les machines et les extracteurs ralentissent (voir F.awayCatchUp)
    // recherche en cours
    const Tq = S.tech;
    if (Tq && Tq.cur) {
      Tq.t += dt;
      const it = F.TECH[Tq.cur];
      if (Tq.t >= it.t) { Tq.done[it.id] = 1; Tq.cur = null; Tq.t = 0; F.applyTech(S); F.log(S, `Recherche terminée : ${it.n}. ${it.d}`); ev && ev('tech', it); }
    }
    if (S.defis) F.defisFill(S);
    const lr = F.liftRate(S);
    S.lift = Math.min(Math.max(2, lr * 5), S.lift + lr * dt);

    const tgt = F.LAYERS.map((_, i) => F.baseT(i));
    for (const c of S.grid) {
      if (!c.m) continue;
      const d = F.MACH[c.m.type];
      if (!c.m.off && (d.always || c.m.st === 'run')) tgt[c.r] += d.heat * F.lvMul(c.m);
    }
    const k = Math.min(1, dt / 30);
    if (F.buff(S, 'froid')) for (let i = 0; i < tgt.length; i++) tgt[i] -= 10;
    for (let i = 0; i < tgt.length; i++) S.T[i] += (tgt[i] - S.T[i]) * k;

    for (const c of S.grid) {
      const m = c.m;
      if (!m) continue;
      const d = F.MACH[m.type];
      if (m.off) { m.st = 'pause'; continue; }
      if (d.always) { m.st = 'run'; continue; }
      if (!m.ld) {
        const inp = F.machIn(m);
        if (!F.has(S, inp)) { m.st = 'faim'; continue; }
        // test final : « la presse se met en pause alors qu'il y a du fer dans les silos » → la réserve est dite (état « réserve »)
        // et chaque machine peut être autorisée à la prendre (bouton « Utiliser la réserve »)
        if (m.type !== 'atelier' && !m.noRes && !F.keepsReserve(S, inp)) { m.st = 'reserve'; continue; }
        F.pay(S, inp); m.ld = 1; m.p = 0;
      }
      if (m.p < 1 && m.wear >= 100) { m.st = 'casse'; continue; }
      if (m.p < 1) {
        const sp = F.machSpeed(S, c);
        m.p = Math.min(1, m.p + dt * lent * sp / F.machT(m));
        m.st = 'run';
        m.wear = Math.min(100, m.wear + d.wear * F.lvMul(m) / 60 * dt * lent * (S.T[c.r] > 55 ? 2 : 1) * (F.tk(S, 'lubrif') ? 0.5 : 1));
      }
      if (m.p >= 1) {
        const out = F.machOut(m, c);
        const ks = Object.keys(out);
        if (ks.some(x => F.roomFor(S, x) < out[x])) { m.st = 'plein'; continue; }
        if (d.lift) { if (S.lift < 1) { m.st = 'puits'; continue; } S.lift -= 1; }
        ks.forEach(x => { if (F.PARTS[x]) S.parts[x] = (S.parts[x] || 0) + out[x]; else S.silos[x] += out[x]; S.stats.made[x] = (S.stats.made[x] || 0) + out[x]; });
        m.ld = 0; m.p = 0;
      }
    }

    // chantier : plus d'alimentation automatique (voir F.chDeposit / F.chValidate) ; les 10 s de travaux après validation
    F.chTick(S, dt, ev);

    const R = S.rocket;
    if (R && R.ph === 'montage') {
      R.t += dt;
      if (R.t >= R.dur) { R.ph = 'remplissage'; R.t = 0; F.log(S, 'Fusée montée sur le pas de tir. Remplissage des réservoirs.'); ev && ev('rocket', R); }
    } else if (R && R.ph === 'remplissage') {
      // deux lignes de remplissage : kérolox (silo d'ergol) et méthalox (étages à moteur Méthane-R)
      const rate = F.FILL_RATE * (S.chantier.i >= 6 ? 2 : 1) * (F.tk(S, 'remplir') ? 2 : 1);
      const needM = R.needM || 0, fuelM = R.fuelM || 0;
      const aE = Math.max(0, Math.min(R.need - needM - (R.fuel - fuelM), rate * dt, S.silos.ergol));
      const aM = Math.max(0, Math.min(needM - fuelM, rate * dt, S.silos.methalox));
      R.fuel += aE + aM; R.fuelM = fuelM + aM; S.silos.ergol -= aE; S.silos.methalox -= aM;
      const leftE = R.need - needM - (R.fuel - R.fuelM) > 1e-6, leftM = needM - R.fuelM > 1e-6;
      R.wait = (leftE && aE < rate * dt * 0.5) || (leftM && aM < rate * dt * 0.5);
      R.waitM = leftM && aM < rate * dt * 0.5;
      if (!leftE && !leftM) { R.fuel = R.need; R.ph = 'pret'; R.wait = R.waitM = false; F.log(S, 'Réservoirs pleins. La fusée est prête au lancement.'); ev && ev('rocket', R); }
    }

    // voyage de la capsule vers un monde
    const Mi = S.mission;
    if (Mi && Mi.left > 0) {
      Mi.left -= dt;
      if (Mi.left <= 0) { Mi.left = 0; F.log(S, `La capsule est en orbite ${F.de(F.CONQ[Mi.dest].n)}. Elle attend ton atterrissage.`); ev && ev('arrive', Mi); }
    }
    // modules en route vers l'Arche (J8) : plusieurs à la fois, arrimés à l'arrivée
    if (S.arche && S.arche.conv.length) {
      for (const c of S.arche.conv) c.left -= dt;
      S.arche.conv = S.arche.conv.filter(c => {
        if (c.left > 0) return true;
        const sec = F.ARCHE.bySec[c.mod];
        if (sec) S.arche.got[sec.id] = (S.arche.got[sec.id] || 0) + 1;
        F.log(S, `${F.PARTS[c.mod].n} arrimé à l'Arche (${F.archeGot(S)} / ${F.archeNeed()}).`);
        ev && ev('arche', c);
        return false;
      });
    }
    // mondes conquis : extracteurs, puis navettes vers le quai d'arrivée
    for (const id of F.CONQ_IDS) {
      const O = S.worlds && S.worlds[id], C = F.CONQ[id];
      if (!O || !O.ext.length) continue;
      const rate = O.ext.reduce((a, e) => a + e.q, 0) / C.cycle * (F.tk(S, 'extmk2') ? 1.3 : 1);
      O.stock = Math.min(C.stockCap, O.stock + rate * dt * lent);
      if (S.quai) {
        O.navT += dt;
        if (O.navT >= F.navEvery(C) && O.stock >= 1) {
          O.navT = 0;
          const n = Math.floor(Math.min(C.navLoad * (F.tk(S, 'navettes') ? 1.5 : 1), O.stock));
          O.stock -= n; O.nav.push({ left: F.navT(C), n });
        }
      }
      for (const nv of O.nav) nv.left -= dt;
      while (O.nav.length && O.nav[0].left <= 0) {
        const nv = O.nav.shift();
        const a = Math.min(nv.n, Math.max(0, Math.floor(F.room(S, C.res))));
        S.silos[C.res] += a; S.stats.made[C.res] = (S.stats.made[C.res] || 0) + a;
        O.stock = Math.min(C.stockCap, O.stock + nv.n - a); // ce qui ne rentre pas repart sur le monde
        ev && ev('navette', { n: a, id, res: C.res });
      }
    }

    if (S.mis) {
      S.mis.t += dt * (S.mis.x2 ? 2 : 1); // défi de clics réussi : Muski travaille 2 fois plus vite
      if (S.mis.t >= S.mis.dur) { const mi = S.mis; S.mis = null; F.finishMission(S, mi, ev); F.suivant(S, ev); }
    } else if (S.file && S.file.length) F.suivant(S, ev);
  };

  /* Rattrapage hors ligne, plafonné. Renvoie la durée réellement simulée. */
  F.catchUp = function (S, sec, ev) {
    sec = Math.min(sec, F.OFFLINE_CAP);
    let left = sec;
    while (left > 0) { const dt = Math.min(2, left); F.step(S, dt, ev); left -= dt; }
    return sec;
  };

  /* ---------- Missions ---------- */
  /* Sondage : une case de roche n'est creusable que si elle a été sondée (rayon 2 autour d'une galerie sondée).
     Les cases voisines du puits s'entendent depuis l'échelle : elles sont connues dès le début. */
  F.SOND_R = 2;
  F.isSurveyed = (S, c) => c.c <= 1 || !!c.sd;
  // les cases voisines du puits sont « sondées » d'office : leurs veines se voient dès que l'étage est ouvert
  F.ecouteEchelle = S => { for (const o of S.grid) if (o.c === 1 && o.v && !o.seen && F.etageOuvert(S, o.r)) o.seen = true; };
  F.markSurvey = (S, c) => { for (const o of S.grid) if (Math.abs(o.r - c.r) <= F.SOND_R && Math.abs(o.c - c.c) <= F.SOND_R) o.sd = true; };
  // filet de sécurité : sans foreuse ou sans fonderie, et sans de quoi en payer une, Muski trouve toujours de la ferraille
  F.scrapBlocked = S => (F.count(S, 'foreuse') === 0 || F.count(S, 'fonderie') === 0) && S.silos.ferraille < 30 && S.silos.lfer < 20 && S.epave <= 0;
  F.canDig = (S, c) => {
    if (c.dug) return false;
    if (F.layerLock && F.layerLock(S, c.r)) return false; // couche d'un palier pas encore ouvert
    if (c.c === 0) return c.r > 0 && F.cell(S, c.r - 1, 0).dug;
    if (!F.isSurveyed(S, c) || !F.etageOuvert(S, c.r)) return false;
    return [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => {
      const r = c.r + a, cc = c.c + b;
      return r >= 0 && r < F.ROWS && cc >= 0 && cc < F.COLS && F.cell(S, r, cc).dug;
    });
  };
  F.misDur = (type, cell) => (type === 'creuser' ? Math.round(F.MIS.creuser.t * (1 + cell.r * 0.3)) : F.MIS[type].t);
  F.misLabel = mi => {
    const L = mi.r != null ? F.LAYERS[mi.r].d + ' m' : '';
    switch (mi.type) {
      case 'fouille': return 'Fouille l\'épave';
      case 'creuser': return (mi.c === 0 ? 'Descend le monte-charge à ' : 'Creuse à ') + L;
      case 'sonder': return 'Sonde à ' + L;
      case 'installer': return 'Installe : ' + F.MACH[mi.x.type].n.toLowerCase();
      case 'reparer': return 'Répare à ' + L;
      case 'demonter': return 'Démonte à ' + L;
      case 'ameliorer': return 'Améliore à ' + L;
      case 'autel': return 'Construit l’autel de Muski-1';
      case 'degager': return 'Dégage l\'épave de l\'Aube';
      case 'quai': return 'Construit le quai d\'arrivée';
    }
    return '';
  };

  // prepaid : matériaux déjà pris quand l'ordre est entré dans la liste de Muski
  F.startMission = function (S, type, cell, x, prepaid) {
    if (S.mis) return false;
    x = x || null;
    const ok = cost => !cost || prepaid || F.has(S, cost);
    const take = cost => { if (cost && !prepaid) F.pay(S, cost); return prepaid || cost; };
    if (type === 'installer') {
      const def = F.MACH[x.type];
      if (x.type === 'atelier' && !S.hangar) return false;
      if (F.machLocked(S, x.type)) return false;
      const cost = F.costOf(S, def);
      if (!ok(cost)) return false;
      x.cost = take(cost);
    }
    if (type === 'creuser' && cell && cell.c === 0) { // un étage du monte-charge : les matériaux sont pris au départ
      const cost = F.LIFT_UP[cell.r];
      if (!F.canDig(S, cell) || !ok(cost)) return false;
      if (cost || prepaid) x = { cost: take(cost) };
    }
    if (type === 'autel') {
      if (!S.tablette || S.epave > 0 || S.autel || !ok(F.AUTEL_COST)) return false;
      x = { cost: take(F.AUTEL_COST) };
    }
    if (type === 'ameliorer') {
      const cost = cell && cell.m && F.lvCost(cell.m);
      if (!cost || !ok(cost)) return false;
      x = { cost: take(cost) };
    }
    if (type === 'fouille' && S.epave <= 0 && !F.scrapBlocked(S)) return false;
    if (type === 'degager' && (S.hangar || S.chantier.i < 1)) return false;
    if (type === 'quai') {
      if (S.quai || !S.hangar || !ok(F.QUAI_COST)) return false;
      x = { cost: take(F.QUAI_COST) };
    }
    S.mis = { type, r: cell ? cell.r : null, c: cell ? cell.c : null, t: 0, dur: F.misDur(type, cell) * F.misMul(S), x };
    return true;
  };
  F.cancelMission = S => {
    if (!S.mis) return;
    if (['installer', 'quai', 'ameliorer', 'autel', 'creuser'].includes(S.mis.type) && S.mis.x) F.refund(S, S.mis.x.cost);
    S.mis = null;
  };

  /* ---------- Liste d'ordres de Muski (21/12/2026) ----------
     Pendant une mission, on peut lui donner jusqu'à 3 ordres de plus : il les enchaîne seul, même hors ligne.
     Muski ne va pas plus vite ; il ne perd plus de temps entre deux missions. Les matériaux d'un ordre sont pris
     tout de suite (réservés), et rendus si l'ordre est retiré ou devient impossible. */
  F.FILE_MAX = 3;
  F.ORDRES = ['fouille', 'creuser', 'sonder', 'installer', 'reparer', 'demonter', 'ameliorer', 'autel', 'degager', 'quai'];
  const memeOrdre = (o, type, cell) => o.type === type && (cell ? o.r === cell.r && o.c === cell.c : o.r == null);
  F.enFile = (S, type, cell) => type !== 'fouille' && ((S.mis && memeOrdre(S.mis, type, cell)) || (S.file || []).some(o => memeOrdre(o, type, cell)));
  F.fileOuverte = S => !S.mis || (S.file || []).length < F.FILE_MAX;
  // les cases que Muski va creuser (mission en cours et liste) comptent comme déjà creusées pour préparer la suite
  F.prevues = S => [S.mis, ...(S.file || [])].filter(o => o && o.type === 'creuser' && o.r != null).map(o => F.cell(S, o.r, o.c)).filter(c => !c.dug);
  F.avecPrevu = (S, fn) => { const pl = F.prevues(S); pl.forEach(c => { c.dug = true; }); try { return fn(); } finally { pl.forEach(c => { c.dug = false; }); } };
  F.peutOrdre = (S, type, cell, x) => {
    switch (type) {
      case 'creuser': return !!cell && F.canDig(S, cell);
      case 'sonder': return !!cell && cell.dug && cell.c > 0;
      case 'installer': return !!cell && !!x && !!F.MACH[x.type] && cell.dug && cell.c > 0 && !cell.m && !(S.file || []).some(o => o.type === 'installer' && o.r === cell.r && o.c === cell.c) && !(S.mis && S.mis.type === 'installer' && S.mis.r === cell.r && S.mis.c === cell.c) && !F.machLocked(S, x.type) && (x.type !== 'atelier' || S.hangar);
      case 'reparer': case 'demonter': return !!(cell && cell.m);
      case 'ameliorer': return !!(cell && cell.m && F.lvCost(cell.m));
      case 'fouille': return S.epave > 0 || F.scrapBlocked(S);
      case 'degager': return !S.hangar && S.chantier.i >= 1;
      case 'autel': return !!S.tablette && S.epave <= 0 && !S.autel;
      case 'quai': return !S.quai && S.hangar;
    }
    return false;
  };
  F.ordreCout = (S, type, cell, x) => type === 'installer' ? F.costOf(S, F.MACH[x.type]) : type === 'ameliorer' ? F.lvCost(cell.m) : type === 'autel' ? F.AUTEL_COST : type === 'quai' ? F.QUAI_COST : type === 'creuser' && cell.c === 0 ? F.LIFT_UP[cell.r] || null : null;
  // Donner un ordre : tout de suite si Muski est libre, sinon dans sa liste. Renvoie false, true (commencé) ou 'file'.
  F.order = (S, type, cell, x) => {
    cell = cell || null; x = x || null;
    if (!S.mis) return F.peutOrdre(S, type, cell, x) && F.startMission(S, type, cell, x);
    S.file = S.file || [];
    if (S.file.length >= F.FILE_MAX || F.enFile(S, type, cell)) return false;
    if (!F.avecPrevu(S, () => F.peutOrdre(S, type, cell, x))) return false;
    // une machine posée sur une case encore pleine attend que la case soit creusée : son coût est réservé aussi
    const cost = F.ordreCout(S, type, cell, x);
    if (cost && !F.has(S, cost)) return false;
    if (cost) F.pay(S, cost);
    S.file.push({ type, r: cell ? cell.r : null, c: cell ? cell.c : null, x: x ? { type: x.type, rec: x.rec || null } : null, paid: cost || null });
    return 'file';
  };
  F.retirerOrdre = (S, i) => { const o = (S.file || [])[i]; if (!o) return null; S.file.splice(i, 1); if (o.paid) F.refund(S, o.paid); return o; };
  F.ordreLabel = o => F.misLabel(o).replace(/^./, ch => ch.toLowerCase());
  /* Défi de clics (21/12/2026, revu deux fois le même soir) : un seul défi par mission, tout au hasard et CACHÉ.
     Durée tirée entre 1 et 20 s (secondes entières), rythme demandé tiré entre 5 et 13 clics par seconde (de « normal » à
     « impossible » à la souris). Le joueur ne voit qu'une barre qui se remplit à chaque clic : ni le nombre de clics,
     ni le temps, ni la difficulté. Tout est révélé à la fin. Réussi : la mission va 2 fois plus vite jusqu'au bout.
     Raté : le défi est perdu pour cette mission (rien d'autre). Le tirage est gardé dans la mission. */
  F.CLIC_CPS = [5, 13];
  F.CLIC_DUREES = 20; // 1 à 20 s, en secondes entières : 20 défis différents, chacun avec son classement
  F.CLIC_NIV = [ // seulement pour nommer le défi une fois fini
    { max: 6.5, n: 'Normal', c: 'good' },
    { max: 8.5, n: 'Difficile', c: 'warn' },
    { max: 10.5, n: 'Très difficile', c: 'bad' },
    { max: 99, n: 'Impossible', c: 'bad' }
  ];
  F.clicNiv = cps => F.CLIC_NIV.find(v => cps <= v.max);
  F.CLIC_MARGE = 5; // secondes en plus du défi (décompte 3 2 1 compris) pour que Muski n'ait pas fini avant
  F.tirerDefi = mi => {
    if (mi.cd) return mi.cd;
    const s = 1 + Math.floor(Math.random() * F.CLIC_DUREES), cps = F.CLIC_CPS[0] + Math.random() ** 2 * (F.CLIC_CPS[1] - F.CLIC_CPS[0]); // au carré : plus souvent faisable, parfois impossible
    mi.cd = { s, n: Math.max(3, Math.ceil(cps * s)) };
    return mi.cd;
  };
  // le défi est tiré dès la mission ; il n'est proposé que s'il reste le temps du décompte, du défi et une marge
  F.clicPossible = S => !!S.mis && !S.mis.x2 && !S.mis.essais && S.mis.dur - S.mis.t >= F.tirerDefi(S.mis).s + F.CLIC_MARGE;
  // Muski passe à l'ordre suivant ; un ordre devenu impossible est retiré (matériaux rendus) et on prévient
  F.suivant = (S, ev) => {
    while (!S.mis && S.file && S.file.length) {
      const o = S.file.shift(), cell = o.r != null ? F.cell(S, o.r, o.c) : null;
      const go = F.peutOrdre(S, o.type, cell, o.x) && F.startMission(S, o.type, cell, o.x ? { ...o.x } : null, o.paid || null);
      if (!go) { if (o.paid) F.refund(S, o.paid); ev && ev('file', { msg: `Je saute un ordre de ma liste : ${F.ordreLabel(o)}, ce n’est plus possible.${o.paid ? ' Matériaux rendus.' : ''}` }); }
      else ev && ev('file', { go: o });
    }
  };

  F.finishMission = function (S, mi, ev) {
    const c = mi.r != null ? F.cell(S, mi.r, mi.c) : null;
    let msg = '';
    switch (mi.type) {
      case 'fouille': {
        if (S.epave <= 0) { // épave vide mais base bloquée : on ratisse les débris autour
          const a = Math.min(30, Math.max(0, Math.floor(F.room(S, 'ferraille'))));
          S.silos.ferraille += a; S.stats.fouilles++;
          msg = `+${a} ferraille ramassée autour de l'épave. De quoi relancer une foreuse ou une fonderie.`;
          break;
        }
        const want = Math.min(F.FOUILLE, S.epave), got = {};
        let left = want;
        // l'épave rend surtout de la ferraille, avec un peu de tout ; ce qui ne rentre pas est remplacé par autre chose
        for (const pass of [0, 1]) for (const [k, n] of F.FOUILLE_MIX) {
          if (left <= 0) break;
          const a = Math.min(pass ? left : n, left, Math.max(0, Math.floor(F.room(S, k))));
          if (a > 0) { S.silos[k] += a; got[k] = (got[k] || 0) + a; left -= a; }
        }
        const taken = want - left;
        S.epave -= taken; S.stats.fouilles++;
        msg = taken ? `${Object.entries(got).map(([k, n]) => `+${n} ${F.RES[k].n.toLowerCase()}`).join(', ')}. Il reste ${S.epave} débris dans l'épave.` : 'Tous les silos utiles sont pleins, je n\'ai rien pu ranger.';
        break;
      }
      case 'creuser': {
        c.dug = true;
        if (c.v) c.seen = true;
        if (c.c === 0) F.ecouteEchelle(S); // nouvel étage : ses cases voisines du puits s'entendent
        if (c.redig || (c.v && F.VEIN[c.v].pal)) { delete c.redig; c.pop = Date.now(); } // veine de palier découverte : éclat
        msg = c.c === 0 ? (F.LAYERS[c.r].say || `Étage ${c.r + 1} ouvert : le monte-charge descend à ${F.LAYERS[c.r].d} m et remonte ${Math.round(F.liftRate(S) * 60)} objets par minute.`) : c.v ? (F.palFound && F.palFound(S, c.v)) || `Galerie creusée. Il y a ${F.VEIN[c.v].n.toLowerCase()} ici !` : 'Galerie creusée. Rien de spécial, mais de la place.';
        // débris de l'Aube dans la roche : une galerie sur deux rend un peu de ferraille
        const h = (S.seed * 7 + c.r * 31 + c.c * 17) % 10;
        if (c.c > 0 && h < 5) { const a = Math.min(4 + h * 2, Math.max(0, Math.floor(F.room(S, 'ferraille')))); if (a) { S.silos.ferraille += a; msg += ` +${a} ferraille (débris dans la roche).`; } }
        // palier du puits : en descendant, Muski rapporte un peu de ce que contient la couche
        if (c.c === 0) { const k = F.PALIER_RES[c.r], a = Math.min(F.PALIER_N[c.r], Math.max(0, Math.floor(F.room(S, k)))); if (a) { S.silos[k] += a; msg += ` Au passage, +${a} ${F.RES[k].n.toLowerCase()}.`; } }
        break;
      }
      case 'sonder': {
        const found = new Set();
        let n = 0;
        for (const o of S.grid) {
          if (Math.abs(o.r - c.r) <= 2 && Math.abs(o.c - c.c) <= 2 && o.v && !o.seen) { o.seen = true; n++; found.add(F.VEIN[o.v].n.toLowerCase()); }
        }
        F.markSurvey(S, c);
        S.stats.sondes = (S.stats.sondes || 0) + 1;
        msg = n ? `Sondage : ${n} case${n > 1 ? 's' : ''} de veine (${[...found].join(', ')}).` : 'Sondage : rien de neuf autour. La roche est vide.';
        break;
      }
      case 'installer':
        if (c.m || !c.dug) { F.refund(S, mi.x.cost); msg = 'La place était prise, matériaux rendus.'; break; }
        c.m = { type: mi.x.type, rec: mi.x.rec || null, p: 0, ld: 0, wear: 0, st: 'faim', cost: mi.x.cost };
        msg = `${F.MACH[mi.x.type].n} installée à ${F.LAYERS[c.r].d} m.`;
        break;
      case 'reparer':
        if (c.m) { c.m.wear = 0; msg = 'Réparée. Comme neuve, ou presque.'; }
        break;
      case 'autel':
        S.autel = { l: [] };
        msg = `L’autel est debout, là où Muski-1 s’est écrasée. Clique-le : il tient les comptes de la base, et il peut bénir ${F.autelMax(S) > 1 ? F.autelMax(S) + ' sortes' : 'une sorte'} de machine.`;
        break;
      case 'ameliorer':
        if (c.m) { c.m.lv = Math.min(F.LV_MAX, (c.m.lv || 1) + 1); c.m.cost = { ...c.m.cost }; Object.entries(mi.x.cost).forEach(([k, n]) => { c.m.cost[k] = (c.m.cost[k] || 0) + n; }); msg = `${F.MACH[c.m.type].n} passée au niveau ${c.m.lv} : ${Math.round(F.lvMul(c.m) * 100)} % de cadence.`; } else { F.refund(S, mi.x.cost); msg = 'Plus de machine ici, matériaux rendus.'; }
        break;
      case 'demonter':
        if (c.m) { F.refund(S, c.m.cost); c.m = null; msg = 'Démontée, matériaux rendus.'; }
        break;
      case 'quai':
        S.quai = true;
        msg = 'Le quai d\'arrivée est prêt, juste au-dessus des silos. Il ne manque plus que des navettes. Et une planète conquise.';
        break;
      case 'degager':
        S.hangar = true;
        msg = 'L\'épave de l\'Aube est dégagée : c\'est notre hangar. Il y a une vieille table de traçage dedans. Elle s\'est allumée quand je suis passé. Bizarre.';
        break;
    }
    if (msg) F.log(S, msg);
    ev && ev('mission', { mi, msg });
  };

  /* ---------- Fusée : analyse d'un empilage (liste du bas vers le haut) ---------- */
  F.analyze = function (stack) {
    const P = stack.map(k => F.partEff(k));
    const err = [];
    // étages : coupés au-dessus de chaque découpleur (le découpleur tombe avec l'étage du dessous)
    const stages = [[]];
    P.forEach(p => { stages[stages.length - 1].push(p); if (p.k === 'decoupleur') stages.push([]); });
    if (!stages[stages.length - 1].length) stages.pop();
    const mass = arr => arr.reduce((a, p) => a + p.m + (p.f || 0), 0);
    const out = [];
    let above = 0;
    for (let i = stages.length - 1; i >= 0; i--) {
      const st = stages[i], fuel = st.reduce((a, p) => a + (p.f || 0), 0);
      const eng = st.filter(p => p.th), th = eng.reduce((a, p) => a + p.th, 0) * (eng.length && st.some(p => p.k === 'turbo') ? 1.2 : 1); // turbopompe (Mk IV)
      const fuels = new Set(eng.map(p => p.fuel || 'ergol')), fuelType = fuels.has('methalox') ? 'methalox' : 'ergol';

      const isp = th ? th / eng.reduce((a, p) => a + p.th / p.isp, 0) : 0;
      const m0 = above + mass(st), mf = m0 - fuel;
      const dv = th && fuel ? isp * F.G0 * Math.log(m0 / mf) : 0;
      out.unshift({ parts: st, fuel, th, isp, m0, mf, dv, twr: th / (m0 * F.G0), fuelType });
      above = m0;
    }
    const m0 = above, dry = P.reduce((a, p) => a + p.m, 0), fuel = P.reduce((a, p) => a + (p.f || 0), 0);
    const dv = out.reduce((a, s) => a + s.dv, 0), twr = out.length ? out[0].twr : 0;
    // Assemblage libre : seules règles, la nacelle et au moins un moteur. Le reste, ce sont des défauts… qui se voient en vol.
    const ni = stack.indexOf('nacelle'), def = [];
    const D = (id, txt) => def.push({ id, txt });
    if (!P.length) err.push('La table est vide : ajoute des pièces, du bas vers le haut.');
    else {
      if (ni < 0) err.push('Il manque la nacelle de Muski.');
      if (!P.some(p => p.th)) err.push('Il faut au moins un moteur.');
      if (P.length > F.MAX_PARTS) err.push(`Trop de pièces : ${F.MAX_PARTS} au maximum sur la table.`);
      // du plus simple au plus complexe
      if (out[0] && !out[0].th) D('noEng', 'L’étage du bas n’a pas de moteur : rien ne pousse la fusée vers le haut.');
      else if (out[0] && !out[0].fuel) D('noFuel', 'L’étage du bas n’a pas de réservoir : le moteur s’allume… et s’éteint aussitôt.');
      else if (twr < F.TWR_FLY) D('twr', `Poussée/poids de ${F.fr(twr, 2)} : la fusée pèse plus lourd que ce que ses moteurs soulèvent. Il faut plus de poussée ou moins de masse.`);
      out.forEach((sg, i) => {
        const e = sg.parts.findIndex(p => p.th);
        if (e > 0 && sg.parts.slice(0, e).some(p => !['ailerons', 'pieds', 'turbo'].includes(p.k))) D('engBelow', `Étage ${i + 1} : une pièce est sous le moteur. Sa flamme la brûle dès l’allumage.`);
      });
      out.forEach((sg, i) => { if (new Set(sg.parts.filter(p => p.th).map(p => p.fuel || 'ergol')).size > 1) D('mixFuel', `Étage ${i + 1} : un moteur au méthane et un moteur au kérolox boivent dans les mêmes réservoirs. Ils toussent.`); });
      if (ni >= 0 && stack.slice(ni + 1).filter(k => !['parachute', 'coiffe'].includes(F.PARTS[k].k)).reduce((m, k) => m + F.PARTS[k].m + (F.PARTS[k].f || 0), 0) > 0.3) D('aboveNac', 'Des pièces lourdes au-dessus de la nacelle : le centre de masse est trop haut, la fusée part en vrille.');
    }
    const fly = !def.some(d => ['noEng', 'noFuel', 'twr'].includes(d.id));
    return { stages: out, m0, dry, fuel, dv, twr, err, def, fly };
  };

  /* Avis de Muski : le moteur du dernier étage peut-il freiner la capsule sur chaque monde atteignable ?
     Masse à l'arrivée : l'injection a bu de l'ergol (on garde le Δv restant, au moins 1 200 m/s, comme en vraie partie).
     Ce n'est jamais une interdiction (assemblage libre) : juste un conseil, pour les fusées qui veulent se poser. */
  F.landWarn = stack => {
    if (!stack || !stack.length || !(stack.includes('pieds') || stack.includes('piedsAm') || stack.includes('kit'))) return [];
    const st = F.mkStages(stack), top = st[st.length - 1], dv = F.analyze(stack).dv;
    if (!top || !top.th) return [];
    const ve = top.isp * 9.81, dvCap = ve * Math.log((top.dry + top.fuel) / top.dry);
    return F.CONQ_IDS.filter(id => F.CONQ[id].land && dv >= F.CONQ[id].dvPlan * 0.9).map(id => {
      const keep = Math.max(1200, dvCap - F.CONQ[id].transfer), fuel = Math.min(top.fuel, top.dry * (Math.exp(keep / ve) - 1));
      return { id, n: F.CONQ[id].n, twr: top.th / ((top.dry + fuel) * F.CONQ[id].land.g) };
    }).filter(w => w.twr < 1.05);
  };
  F.landWarnTxt = stack => {
    const L = F.landWarn(stack); if (!L.length) return '';
    const w = L.sort((a, b) => a.twr - b.twr)[0], eng = F.mkStages(stack).slice(-1)[0].keys.filter(k => F.PARTS[k].th).map(k => F.PARTS[k].n);
    return `Pour me poser sur ${L.map(x => x.n).join(' et ')}, le moteur du haut (${eng.join(', ')}) est trop faible : poussée/poids ${F.fr(w.twr, 2)} là-bas. On tombera, même avec un parachute. Mets un moteur plus fort en haut (Étincelle, Rafale), ou deux.`;
  };

  /* ---------- Recherche et défis de vol (J5) ---------- */
  F.techState = (S, id) => {
    const it = F.TECH[id];
    if (S.tech.done[id]) return 'fait';
    if (S.tech.cur === id) return 'encours';
    if (it.prev && !S.tech.done[it.prev]) return 'bloque';
    return 'dispo';
  };
  F.startTech = (S, id) => {
    const it = F.TECH[id];
    if (!it || S.tech.cur || F.techState(S, id) !== 'dispo' || (S.science || 0) < it.sci) return false;
    S.science -= it.sci; S.tech.cur = id; S.tech.t = 0;
    F.log(S, `Recherche lancée : ${it.n} (−${it.sci} science).`);
    return true;
  };
  F.cancelTech = S => {
    const it = F.TECH[S.tech.cur]; if (!it) return false;
    S.science += it.sci; S.tech.cur = null; S.tech.t = 0;
    F.log(S, `Recherche annulée : ${it.n}. Science rendue.`);
    return true;
  };
  F.defiPool = S => F.DEFIS.filter(d => (!d.need || d.need(S)) && !S.defis.list.includes(d.id));
  F.defisFill = (S, avoid) => {
    const L = S.defis.list;
    while (L.length < F.DEFI_N) {
      let pool = F.defiPool(S);
      const av = [].concat(avoid || []), alt = pool.filter(d => !av.includes(d.id));
      if (alt.length) pool = alt;
      if (!pool.length) break;
      L.push(pool[Math.floor(Math.random() * pool.length)].id);
    }
  };
  // changements de défi : 3 par jour réel au plus (compteur remis à zéro chaque jour)
  F.today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  F.defiSwapsLeft = S => { const w = S.defis.sw || {}; return w.day === F.today() ? Math.max(0, F.DEFI_SWAP_DAY - w.n) : F.DEFI_SWAP_DAY; };
  F.defiSwap = (S, id) => {
    const L = S.defis.list, i = L.indexOf(id);
    if (i < 0 || F.defiSwapsLeft(S) <= 0 || !F.defiPool(S).length) return false;
    const day = F.today(), w = S.defis.sw && S.defis.sw.day === day ? S.defis.sw : { day, n: 0 };
    w.n++; S.defis.sw = w;
    L.splice(i, 1); F.defisFill(S, id);
    if (L.length === F.DEFI_N) L.splice(i, 0, L.pop()); // le nouveau défi prend la place de l'ancien
    return true;
  };
  /* Après un vol : R = résumé du vol. Renvoie les défis réussis (déjà payés). */
  F.defisCheck = (S, R) => {
    const won = [];
    for (const id of S.defis.list.slice()) {
      const d = F.DEFI[id];
      let ok = false; try { ok = !!d.ok(R); } catch (e) { ok = false; }
      if (!ok) continue;
      won.push(d);
      S.science = (S.science || 0) + d.sci;
      Object.entries(d.gain).forEach(([k, n]) => { S.silos[k] = Math.min(F.cap(S), S.silos[k] + n); });
      S.stats.defis = (S.stats.defis || 0) + 1;
      S.defis.list.splice(S.defis.list.indexOf(id), 1);
      F.log(S, `Défi réussi : ${d.n}. +${d.sci} science, ${Object.entries(d.gain).map(([k, n]) => `+${n} ${F.RES[k].n.toLowerCase()}`).join(', ')}.`);
    }
    F.defisFill(S, won.map(d => d.id));
    return won;
  };
  F.need = stack => { const n = {}; stack.forEach(k => { n[k] = (n[k] || 0) + 1; }); return n; };
  F.missingParts = (S, stack) => Object.entries(F.need(stack)).filter(([k, n]) => (S.parts[k] || 0) < n).map(([k, n]) => [k, n - (S.parts[k] || 0)]);
  F.canAssemble = (S, stack) => S.hangar && S.chantier.i >= 1 && !S.rocket && !F.analyze(stack).err.length && !F.missingParts(S, stack).length;
  F.assemble = function (S) {
    const stack = S.draft.slice();
    if (!F.canAssemble(S, stack)) return false;
    Object.entries(F.need(stack)).forEach(([k, n]) => { S.parts[k] -= n; });
    const a = F.analyze(stack);
    const fuelM = a.stages.filter(s => s.fuelType === 'methalox').reduce((x, s) => x + s.fuel, 0);
    S.rocket = { stack, ph: 'montage', t: 0, dur: Math.round((15 * stack.length + 8 * a.dry) * (F.tk(S, 'montage') ? 0.6 : 1)) /* test final : montage deux fois plus court (beaucoup d'échecs au début) */, need: Math.round(a.fuel * F.ERGOL_T), needM: Math.round(fuelM * F.ERGOL_T), fuel: 0, fuelM: 0, dv: Math.round(a.dv), twr: a.twr, m0: a.m0 };
    S.stats.rockets = (S.stats.rockets || 0) + 1;
    F.log(S, `Montage d'une fusée de ${stack.length} pièces (Δv ${F.fr(a.dv)} m/s).`);
    return true;
  };
  /* Démonter la fusée du pas de tir : pièces rendues au hangar, ergol rendu au silo dans la limite de la place. */
  F.scrap = function (S) {
    const R = S.rocket; if (!R) return false;
    R.stack.forEach(k => { S.parts[k] = (S.parts[k] || 0) + 1; });
    S.silos.ergol = Math.min(F.cap(S), S.silos.ergol + R.fuel - (R.fuelM || 0));
    S.silos.methalox = Math.min(F.cap(S), S.silos.methalox + (R.fuelM || 0));
    S.rocket = null;
    F.log(S, 'Fusée démontée : pièces rangées au hangar.');
    return true;
  };

  F.upgradeSilos = S => { const c = F.SILO_UP[S.siloLv]; if (!c || !F.has(S, c)) return false; F.pay(S, c); S.siloLv++; return true; };
  F.upgradeLift = S => { const r = F.liftNext(S); return r > 0 && F.order(S, 'creuser', F.cell(S, r, 0)); }; // étage suivant (Muski y travaille)

  /* ---------- L'Arche (J8) ---------- */
  // Transfère l'hydrogène du silo dans les cuves de l'Arche. Renvoie la quantité versée.
  F.archeFill = S => {
    const n = Math.floor(Math.min(S.silos.hydrogene, F.ARCHE.fuel - (S.arche.fuel || 0)));
    if (n <= 0) return 0;
    S.silos.hydrogene -= n; S.arche.fuel = (S.arche.fuel || 0) + n;
    F.log(S, `${n} hydrogène transféré dans les cuves de l'Arche (${S.arche.fuel} / ${F.ARCHE.fuel}).`);
    return n;
  };
  F.canAuto = S => !!(S.rocket && S.rocket.ph === 'pret' && F.archeOpen(S) && (S.arche.piloted || 0) >= F.ARCHE.auto && F.modsOk(S.rocket.stack));
  // Vol automatique vers l'Arche : la fusée est consommée ; si tout va bien, le module part en voyage.
  F.autoLaunch = (S, rnd = Math.random) => {
    if (!F.canAuto(S)) return null;
    const R = S.rocket, mods = F.modOf(R.stack), mod = mods[0], p = F.autoChance(R), ok = rnd() < p;
    S.rocket = null; S.stats.flights = (S.stats.flights || 0) + 1;
    if (ok) {
      const left = F.ARCHE.dest.voyage * F.voyMul(S) * F.genVoyage(S);
      mods.forEach(md => S.arche.conv.push({ mod: md, left, auto: true })); // soute double (Mk IV) : deux modules
      S.science = (S.science || 0) + 10;
      F.log(S, `Vol automatique vers l'Arche : réussi. ${F.PARTS[mod].n} en route (${F.fmtDur(left / (F.SPEED_SHOWN || 1))}). +10 science.`);
    } else F.log(S, `Vol automatique vers l'Arche : raté (fenêtre manquée, ${Math.round((1 - p) * 100)} % de risque). ${F.PARTS[mod].n} perdu.`);
    return { ok, mod, p };
  };
})(window.F);

/* Chantier manuel : Muski dépose ce qu'il y a dans les silos, puis le joueur valide. */
(function () {
  const F = window.F;
  F.chDeposit = (S, x) => {
    const seg = F.CHANTIER[S.chantier.i]; if (!seg || !(x in seg.cost)) return 0;
    const h = S.chantier.have[x] || 0, a = Math.floor(Math.min(seg.cost[x] - h, S.silos[x] || 0));
    if (a <= 0) return 0;
    S.chantier.have[x] = h + a; S.silos[x] -= a; S.chantier.on = true;
    return a;
  };
  F.chDepositAll = S => { const seg = F.CHANTIER[S.chantier.i]; return seg ? Object.keys(seg.cost).reduce((t, x) => t + F.chDeposit(S, x), 0) : 0; };
  F.chReady = S => { const seg = F.CHANTIER[S.chantier.i]; return !!seg && !S.chantier.build && Object.entries(seg.cost).every(([x, n]) => (S.chantier.have[x] || 0) >= n); };
  // test final (« une animation de construction de 10 s par pièce ») : valider lance 10 s de travaux (temps réel), puis le tronçon est fini
  F.CH_BUILD = 10;
  F.chValidate = S => {
    const seg = F.CHANTIER[S.chantier.i]; if (!seg || !F.chReady(S)) return null;
    S.chantier.build = { t: 0 };
    return seg;
  };
  F.chBuildP = S => (S.chantier.build ? Math.min(1, S.chantier.build.t / F.CH_BUILD) : 0);
  F.chTick = (S, dt, ev) => {
    const b = S.chantier.build; if (!b) return;
    b.t += dt / (F.SPEED || 1);
    if (b.t < F.CH_BUILD) return;
    const seg = F.CHANTIER[S.chantier.i];
    S.chantier.build = null; S.chantier.i++; S.chantier.have = {};
    if (seg) { F.log(S, `${seg.le ? seg.le[0].toUpperCase() + seg.le.slice(1) : seg.n} du pas de tir ${seg.fin || 'terminé'}. ${seg.gain}`); ev && ev('chantier', seg); }
  };
})();

/* Absence : 10 % des gains, et un objet trouvé par Muski après 2 h. Bonus temporaires dans S.buffs (secondes de jeu). */
(function () {
  const F = window.F;
  F.buff = (S, id) => !!(S.buffs && S.buffs[id] > 0);
  F.tickBuffs = (S, dt) => { if (S.buffs) for (const k in S.buffs) { S.buffs[k] -= dt / (F.SPEED || 1); // en temps réel, même en mode rapide
 if (S.buffs[k] <= 0) delete S.buffs[k]; } };
  F.awayCatchUp = (S, sec, ev, realSec) => {
    // Test V1 : la base tourne vraiment au ralenti (machines, extracteurs et usure), au lieu de rogner le résultat à la fin.
    // Ce qui n'est pas de la production (navettes, missions, remplissage de la fusée, trajets) est donc reçu et payé en entier.
    let done; F.ralenti = F.offRate(S);
    try { done = F.catchUp(S, sec, ev); } finally { F.ralenti = 0; }
    const obj = (realSec == null ? sec : realSec) >= F.OBJ_AFTER ? F.findObject(S) : null;
    return { sec: done, obj };
  };
  F.findObject = (S, id) => {
    const pool = F.OBJETS;
    const o = id ? F.OBJETS.find(x => x.id === id) : pool[Math.floor(Math.random() * pool.length)];
    S.buffs = S.buffs || {}; S.vitrine = S.vitrine || {};
    S.vitrine[o.id] = (S.vitrine[o.id] || 0) + 1;
    let fx = o.d;
    switch (o.id) {
      case 'cle': S.buffs.prod = 600; break;
      case 'thermos': S.buffs.froid = 900; break;
      case 'huile': S.grid.forEach(c => { if (c.m) c.m.wear = c.m.wear / 2; }); break;
      case 'carte': S.science = (S.science || 0) + 20; break;
      case 'aimant': { const g = []; F.STOCK.forEach(k => { if (S.silos[k] >= 1) { const a = Math.min(Math.floor(S.silos[k] * 0.05), Math.floor(F.room(S, k))); if (a > 0) { S.silos[k] += a; g.push(`+${a} ${F.RES[k].n.toLowerCase()}`); } } }); fx = g.length ? g.join(', ') + '.' : 'Rien à attirer : les silos sont vides ou pleins.'; break; }
      case 'plan': { const cand = S.grid.filter(c => !c.sd && c.c > 1); if (cand.length) { const c = cand[Math.floor(Math.random() * cand.length)]; F.markSurvey(S, c); S.grid.forEach(x => { if (x.sd && x.v) x.seen = true; }); fx = `Zone sondée autour de ${F.LAYERS[c.r].d} m.`; } else fx = 'Tout est déjà sondé : il le garde en souvenir.'; break; }
      case 'disquette': { const T = S.tech, it = T && T.cur && F.TECH[T.cur]; if (it) { T.t = Math.min(it.t, T.t + it.t * 0.15); fx = `Recherche « ${it.n} » : +15 %.`; } else { S.science = (S.science || 0) + 15; fx = 'Pas de recherche en cours : +15 science.'; } break; }
    }
    F.log(S, `Muski a trouvé : ${o.n}.`);
    return { ...o, fx };
  };
})();
