/* Fuski · démarrage, boucle de jeu, actions du joueur, sauvegarde. */
(function (F) {
  const $ = id => document.getElementById(id);
  const UI = F.UI, esc = F.esc, fr = F.fr;
  const qs = F.Q;
  // téléphone ou tablette tactile : la page part vers la version mobile du Trait de Muski (js/mobile.js), la base ne démarre pas
  if (F.MOBILE) return;
  F.SPEED = Math.max(1, Math.min(600, +qs.get('vitesse') || (F.RAPIDE ? 10 : 1))); // ?vitesse=60 pour tester ; ?rapide = ×10
  F.SPEED_SHOWN = F.SPEED;
  if (F.RAPIDE) { document.title = 'Fuski · mode rapide'; const b = document.createElement('div'); b.id = 'rapide-badge'; b.textContent = 'MODE RAPIDE · ×' + F.SPEED + ' · coûts ÷2'; b.title = 'Partie à part : le temps va ' + F.SPEED + ' fois plus vite et tout coûte deux fois moins. Ta vraie partie n’est pas touchée.'; document.body.appendChild(b); }

  F.SCEN = (qs.get('scenario') || '').replace(/[^a-z0-9-]/g, '');
  let S = F.SCEN && F.scenario ? F.scenario(F.SCEN) : F.load(); // scénario de test : partie jetable, jamais sauvegardée
  if (F.SCEN) F.noSave = true;
  let fresh = false, away = 0;
  if (!S) { S = F.newGame(); fresh = true; if (F.Sfx.radioNeuve) F.Sfx.radioNeuve(); }

  const ARRIVE_SAY = {
    opaline: 'On est au-dessus d’Opaline. Ça brille, en bas. Du titane, je parie.',
    ocre: 'Ocre. Du sable rouge à perte de vue… et des carcasses. Ce sont des fusées de l’Aube. Le vent souffle fort.',
    givre: 'Givre. Colosse remplit tout le ciel. Ici, je pèse presque rien : doucement sur les gaz.',
    brasier: 'Brasier. Le soleil prend la moitié du ciel. Je sens mes soudures transpirer. On ne traîne pas.',
    colosse: 'Colosse. Des nuages grands comme des continents. Et là-haut… une lumière. Une coque. Le signal vient d’ici.'
  };
  const LANDED_SAY = { opaline: 'le titane', ocre: 'la glace', givre: 'la glace', brasier: 'le soufre', colosse: 'l’hydrogène' };
  let dirty = true;
  const ev = (type, data) => {
    dirty = true;
    if (type === 'file' && data.msg) { UI.toast(data.msg); UI.setSay(data.msg); }
    if (type === 'mission') { F.Sfx.play(data.mi && data.mi.type === 'creuser' ? 'dig' : 'ok'); if (data.msg) UI.setSay(data.msg); UI.idleAt = performance.now(); }
    if (type === 'chantier') F.Sfx.play('good'), UI.toast(`${data.le ? data.le[0].toUpperCase() + data.le.slice(1) : data.n} du pas de tir ${data.fin || 'terminé'} ! ${data.gain}`);
    if (type === 'arrive') { const n = F.CONQ[data.dest].n; UI.toast(`La capsule est en orbite ${F.de(n)} : à toi de la poser !`); UI.setSay(ARRIVE_SAY[data.dest] || `On est au-dessus ${F.de(n)}.`); }
    if (type === 'navette' && data.n) UI.toast(`Navette ${F.de(F.CONQ[data.id || 'opaline'].n)} posée sur le quai : +${data.n} ${F.RES[data.res || 'titane'].n.toLowerCase()}.`);
    if (type === 'tech') { F.Sfx.play('research'); UI.toast(`Recherche terminée : ${data.n}.`); UI.setSay(`${data.n} : c'est prêt. ${data.d}`); if (UI.modalKind === 'rs' && !$('modal').hidden) UI.modal(UI.researchHTML(S), 'rs'); }
    if (type === 'arche') { F.Sfx.play('good'); UI.toast(`${F.PARTS[data.mod].n} arrimé à l'Arche : ${F.archeGot(S)} / ${F.archeNeed()}.`); if (F.archeBuilt(S)) UI.setSay('L’Arche est complète ! Il reste à remplir ses cuves d’hydrogène.'); }
    if (type === 'rocket') F.Sfx.play('ok'), UI.toast(data.ph === 'pret' ? 'La fusée est prête sur le pas de tir !' : 'Fusée montée. Remplissage des réservoirs.');
  };

  /* ---------- Rendu ---------- */
  ['drawOrbite', 'drawSurface', 'drawSous'].forEach(n => F.B.habille(F, n)); // beau style : du volume sur les formes plates
  F.redraw = () => { dirty = true; };
  function drawAll(first) {
    fluid.dessine(() => {
      $('sec-orbite').innerHTML = F.drawOrbite(S);
      $('sec-surface').innerHTML = F.drawSurface(S);
      $('sec-sous').innerHTML = F.drawSous(S, UI.sel);
    });
    UI.drawHud(S);
    if (UI.sel && !UI.pressing) UI.drawPane(S);
    F.live(S); UI.liveHud(S);
    if (first) UI.drawAlti(); else UI.layoutAlti();
    dirty = false;
  }

  /* ---------- Actions ---------- */
  function act(a) {
    const sel = UI.sel, c = sel && sel.k === 'cell' ? F.cell(S, sel.r, sel.c) : null;
    const [k, p1, p2] = a.split(':'), nFile = (S.file || []).length;
    switch (k) {
      case 'close': UI.sel = null; UI.drawPane(S); dirty = true; return;
      case 'fouille': F.order(S, 'fouille', null); break;
      case 'autel': F.order(S, 'autel', null); break;
      case 'autel-b': { const r = F.autelPose(S, p1); if (!r) break; const n = F.MACH[p1].n.toLowerCase(); F.Sfx.play(r.pris ? 'good' : 'ok');
        UI.setSay(!r.pris ? `Bénédiction retirée : ${n}. Elle attend une autre machine.` : `L’autel veille sur : ${n}. +5 % de vitesse.${r.retire ? ` Elle a quitté : ${F.MACH[r.retire].n.toLowerCase()}.` : ''}`); break; }
      case 'probe': return probeClick();
      case 'defi-clics': return defiClics();
      case 'radio': { const st = F.Sfx.radio(); if (st.id) { S.radioHeard = S.radioHeard || {}; S.radioHeard[st.id] = 1; } UI.toast(st.id ? `Radio du hangar : « ${st.n} ».` : 'Radio éteinte : silence dans la base.'); UI.idleMk = 'x'; dirty = true; return; }
      case 'bete': { S.cnt = S.cnt || {}; S.cnt.bete = (S.cnt.bete || 0) + 1; F.amb.bete = null; F.Sfx.play('couic'); UI.setSay(F.BETE_SAY[Math.floor(Math.random() * F.BETE_SAY.length)]); dirty = true; return; }
      case 'shoot': F.amb.shoot = null; giveTrouv('meteorite'); dirty = true; return;
      case 'ver': giveTrouv('ver'); dirty = true; return;
      case 'dig': if (c && F.order(S, 'creuser', c) === true) F.Sfx.play('dig'); break;
      case 'sonder': if (c && F.order(S, 'sonder', c) === true) F.Sfx.play('sonar'); break;
      case 'pick': UI.rec = p2; break;
      case 'build': if (c && F.order(S, 'installer', c, { type: p1, rec: F.defRec(p1, UI.rec) }) === true) F.Sfx.play('build'); break;
      case 'degager': F.order(S, 'degager', null); break;
      case 'hangar': UI.hsel = null; UI.drawHangar(S); return;
      case 'hg-add': if (S.draft.length < F.MAX_PARTS) { S.draft.push(p1); UI.hsel = S.draft.length - 1; } return UI.drawHangar(S);
      case 'hg-sel': UI.hsel = UI.hsel === +p1 ? null : +p1; return UI.drawHangar(S);
      case 'hg-up': case 'hg-down': {
        const i = UI.hsel, j = i + (k === 'hg-up' ? 1 : -1);
        if (i != null && j >= 0 && j < S.draft.length) { [S.draft[i], S.draft[j]] = [S.draft[j], S.draft[i]]; UI.hsel = j; }
        return UI.drawHangar(S);
      }
      case 'hg-del': if (UI.hsel != null) { S.draft.splice(UI.hsel, 1); UI.hsel = S.draft.length ? Math.min(UI.hsel, S.draft.length - 1) : null; } return UI.drawHangar(S);
      case 'hg-clear': S.draft = []; UI.hsel = null; return UI.drawHangar(S);
      case 'hg-guide': S.draft = []; UI.hsel = null; UI.guide = 0; UI.setSay('Je te montre. Tu poses. On fait une bonne équipe.'); return UI.drawHangar(S);
      case 'hg-gnext': UI.guide = UI.guide >= 6 ? null : UI.guide + 1; return UI.drawHangar(S);
      case 'hg-gquit': UI.guide = null; return UI.drawHangar(S);
      case 'hg-build': if (F.assemble(S)) { UI.guide = null; UI.closeModal(); UI.sel = { k: 'rocket' }; UI.goStop(2); UI.setSay('On monte tout ça sur le pas de tir. Pièce par pièce.'); } break;
      case 'launch':
        if (S.rocket && S.rocket.ph === 'pret' && (p1 === 'arche' ? F.archeOpen(S) && F.modsOk(S.rocket.stack) : !S.mission)) {
          UI.sel = null; UI.drawPane(S); F.save(S);
          const nConv = S.arche.conv.length;
          F.Flight.open(S, flown => {
            dirty = true; F.save(S);
            if (p1 === 'arche') { UI.sel = { k: 'arche' }; UI.goStop(0, true); UI.drawPane(S); if (S.arche.conv.length > nConv) UI.setSay('Le module file vers l’Arche. Pendant ce temps, on prépare le suivant.'); else if (flown) UI.setSay('Pas de livraison cette fois. La prochaine sera la bonne.'); return; }
            if (S.mission) { const d = S.mission.dest; UI.sel = { k: 'world', id: d }; UI.goStop(0, true); UI.drawPane(S); UI.setSay(`La capsule file vers ${F.CONQ[d].n}. Pendant ce temps : une autre fusée, des machines, de quoi tenir le voyage.`); return; }
            UI.goStop(2, true);
            if (flown) UI.setSay(S.stats.orbits ? 'De retour à la base. La prochaine fusée se prépare à l\'atelier.' : 'On réessaiera. Chaque vol nous apprend un truc.');
          }, { dest: p1 === 'arche' ? 'arche' : F.CONQ[p1] && F.worldOpen(S, p1) ? p1 : 'garock' });
        }
        return;
      case 'land':
        if (S.mission && S.mission.left <= 0) {
          UI.sel = null; UI.drawPane(S); F.save(S);
          const d = S.mission.dest;
          F.Flight.open(S, flown => {
            dirty = true; F.save(S);
            UI.sel = { k: 'world', id: d }; UI.goStop(0, true); UI.drawPane(S);
            if (flown) UI.setSay(S.worlds[d].ext.length ? (S.quai ? `${d === 'colosse' ? 'L’écope' : 'L’extracteur'} tourne. Les navettes vont suivre.` : `${d === 'colosse' ? 'L’écope' : 'L’extracteur'} tourne. Il faut un quai d'arrivée pour ramener ${LANDED_SAY[d]}.`) : 'On n\'a rien pu installer. On retentera avec une autre capsule.');
          }, { land: true });
        }
        return;
      case 'quai': F.order(S, 'quai', null); break;
      case 'hg-scrap': if (F.scrap(S)) UI.toast('Fusée démontée : pièces rendues au hangar.'); break;
      case 'rec': if (c && c.m && !(F.PARTS[p1] && F.partLocked(S, p1))) { if (c.m.ld) F.refund(S, F.machIn(c.m)); c.m.rec = p1; c.m.ld = 0; c.m.p = 0; } break;
      case 'repair': if (c && c.m) F.order(S, 'reparer', c); break;
      case 'lvup': if (c && c.m) F.order(S, 'ameliorer', c); break;
      case 'dismantle': if (c && c.m) F.order(S, 'demonter', c); break;
      case 'cancel': F.cancelMission(S); F.suivant(S, ev); UI.setSay(S.mis ? 'D\'accord, j\'arrête. Matériaux rendus. Je passe à la suite de ma liste.' : 'D\'accord, j\'arrête. Les matériaux sont rendus.'); break;
      case 'file-x': { const o = F.retirerOrdre(S, +p1); if (o) UI.setSay('Ordre retiré de ma liste' + (o.paid ? ' : matériaux rendus.' : '.')); break; }
      case 'silo-up': if (F.upgradeSilos(S)) UI.toast(`Silos agrandis : ${fr(F.cap(S))} par ressource.`); break;
      case 'lift-up': { const r = F.liftNext(S); if (F.upgradeLift(S)) { F.Sfx.play('dig'); UI.setSay(`Je descends le monte-charge à ${F.LAYERS[r].d} m. Attention la tête en dessous.`); } break; }
      case 'ch-dep': { const n = F.chDeposit(S, p1); if (n) F.Sfx.play('ok'); break; }
      case 'ch-all': { const n = F.chDepositAll(S); F.Sfx.play(n ? 'ok' : 'deny'); if (!n) UI.toast('Rien à déposer : les silos sont vides pour ce tronçon.'); break; }
      case 'ch-ok': { const seg = F.chValidate(S); if (seg) { F.Sfx.play('build'); UI.setSay(`Au travail ! ${seg.n} : dix secondes de soudure et de boulons.`); } break; }
      case 'pause': if (c && c.m) { c.m.off = !c.m.off; c.m.st = c.m.off ? 'pause' : 'run'; } break;
      case 'reserve': if (c && c.m) { c.m.noRes = !c.m.noRes; UI.toast(c.m.noRes ? 'Cette machine peut maintenant vider le silo jusqu’au bout.' : 'Cette machine laisse de nouveau une petite réserve pour tes constructions.'); } break;
      case 'journal': if (S.vitrine && S.vitrine.canard) { F.Sfx.play('couic'); if (Math.random() < 0.3) UI.setSay('Couic ! (C’est Couic qui parle.)'); } UI.sel = { k: 'journal' }; break;
      case 'menu': return menu();
      case 'news': F.newsLu(S); UI.drawHud(S); return UI.modal(UI.newsHTML(), 'news-m');
      case 'chains': return UI.modal(UI.chainsHTML(S));
      case 'fusees': return UI.modal(UI.fuseesHTML());
      case 'style': if (!F.beau) return UI.modal(UI.avis3dHTML()); return passe3d(false);
      case 'research': return UI.modal(UI.researchHTML(S), 'rs');
      case 'tech': if (F.startTech(S, p1)) { UI.toast(`Recherche lancée : ${F.TECH[p1].n}.`); UI.setSay('Je range les notes de vol et je réfléchis. Ça va prendre un peu de temps.'); } dirty = true; return UI.modal(UI.researchHTML(S), 'rs');
      case 'tech-cancel': F.cancelTech(S); dirty = true; return UI.modal(UI.researchHTML(S), 'rs');
      case 'defi-swap': {
        const old = F.DEFI[p1] && F.DEFI[p1].n, at = S.defis.list.indexOf(p1);
        if (F.defiSwap(S, p1)) { F.Sfx.play('good'); const nw = F.DEFI[S.defis.list[at]]; UI.toast(`Défi « ${old} » remplacé par « ${nw.n} ».`); }
        else UI.toast('Pas d’autre défi disponible pour l’instant.');
        return UI.modalKeep(UI.researchHTML(S), 'rs');
      }
      // J8 : l'Arche
      case 'launch-auto': {
        const r = F.autoLaunch(S);
        if (r) { F.Sfx.play(r.ok ? 'inject' : 'boom'); UI.toast(r.ok ? `Vol automatique réussi : ${F.PARTS[r.mod].n} en route vers l'Arche.` : `Vol automatique raté : ${F.PARTS[r.mod].n} perdu.`); UI.setSay(r.ok ? 'Personne ne regardait, mais c’était très beau. Le module est en route.' : 'J’ai raté la fenêtre. Ne me regarde pas comme ça. Plus de Δv, et ça arrivera moins.'); UI.sel = { k: 'arche' }; }
        break;
      }
      case 'arche-fill': { const n = F.archeFill(S); if (n) { F.Sfx.play('ok'); UI.toast(`${fr(n)} hydrogène transféré dans les cuves de l'Arche.`); } break; }
      case 'arche-go':
        if (F.archeBuilt(S) && (S.arche.fuel || 0) >= F.ARCHE.fuel && !S.fin) { UI.closeModal(); if (F.Fin) return F.Fin.reveil(S, c => act('fin-' + c)); F.Sfx.play('orbit'); F.Sfx.music(null); return UI.modal(UI.finHTML(S, 'wake'), 'fin'); }
        return;
      case 'fin-reste': case 'fin-part':
        if (!S.fin && F.archeBuilt(S)) {
          S.fin = { choice: k === 'fin-reste' ? 'reste' : 'part', t: Date.now() };
          S.stats.fins = (S.stats.fins || 0) + 1;
          F.log(S, `L'Arche est partie rejoindre la Flottille. ${k === 'fin-reste' ? 'Muski est resté sur Garock pour garder le signal.' : 'Muski est parti avec l’équipage.'}`);
          F.save(S);
          UI.sel = { k: 'arche' }; UI.drawPane(S); dirty = true;
          const epi = () => { F.Sfx.play('defi'); setTimeout(() => F.Sfx.music('usine'), 4000); UI.modal(UI.finHTML(S, 'epi'), 'fin'); };
          UI.closeModal(); return F.Fin ? F.Fin.outro(S, S.fin.choice, epi) : epi();
        }
        return;
      case 'gen-new': if (S.fin) return UI.modal(UI.genConfirmHTML(S)); return;
      case 'gen-go':
        if (S.fin) { const N = F.nextGen(S); if (F.save(N)) { F.noSave = true; location.reload(); } else UI.closeModal(); } // pas enregistrée : on garde la partie actuelle
        return;
      case 'goto-epave': UI.sel = { k: 'epave' }; UI.goStop(2); break;
    }
    if ((S.file || []).length > nFile) { F.Sfx.play('ok'); UI.setSay(`${FILE_SAY[Math.floor(Math.random() * FILE_SAY.length)]} (${S.file.length} / ${F.FILE_MAX})`); }
    else if (S.mis && ['fouille', 'dig', 'sonder', 'build', 'repair', 'dismantle', 'degager', 'quai', 'lvup', 'autel'].includes(k)) UI.setSay(sayFor(S.mis));
    dirty = true;
    UI.drawPane(S);
  }
  /* ---------- Trouvailles de la vitrine ---------- */
  function giveTrouv(id) {
    S.vitrine = S.vitrine || {};
    if (S.vitrine[id]) return false;
    const o = id === 'craie' ? F.CRAIE : F.TROUV.find(x => x.id === id); if (!o) return false;
    S.vitrine[id] = 1;
    F.Sfx.play('good'); UI.toast(`Nouvelle trouvaille pour la vitrine : ${o.n}${o === F.CRAIE ? '' : ` (${F.VITRINE.filter(x => S.vitrine[x.id]).length} / ${F.VITRINE.length})`}.`);
    F.log(S, `Vitrine : ${o.n}.`); dirty = true; F.save(S);
    popQ.push(o); flushPop();
    return true;
  }
  // la fiche de découverte attend qu'aucune fenêtre ne soit ouverte et qu'on ne soit pas en vol
  const popQ = [];
  function flushPop() {
    if (!popQ.length || !$('modal').hidden || F.modePleinEcran()) return;
    const o = popQ.shift(); UI.objPop(S, o); UI.setSay(o.say);
  }
  F.giveTrouv = giveTrouv;
  // vérifiées chaque seconde : progression, options, jours de jeu
  const gl = F.gradeLanding; F.gradeLanding = v => { const r = gl(v); if (r && r.g === 'Parfait') F.perfectSeen = true; return r; };
  // Muski doré (vitrine complète) : une couleur posée sur la base, rien d'autre ne bouge
  const majOr = () => { const or = !!S.or; if (or !== majOr.v) { majOr.v = or; ['app', 'hud'].forEach(i => $(i).classList.toggle('mk-or', or)); dirty = true; } };
  function checkTrouv() {
    { const n = F.autelMondes(S) - (S.benVu || 0); if (n > 0) { S.benVu = (S.benVu || 0) + n; F.Sfx.play('good'); F.log(S, `Nouvelle planète : ${n} bénédiction${n > 1 ? 's' : ''} de plus à l’autel.`); UI.benPop(S, n); F.save(S); return; } }
    if (!S.or && F.VITRINE.every(o => (S.vitrine || {})[o.id])) { S.or = 1; majOr(); F.Sfx.play('good'); F.log(S, 'Vitrine complète : Muski est devenu doré.'); UI.orPop(); F.save(S); return; }
    { const m = F.palTick && F.palTick(S); if (m) { F.log(S, m); UI.setSay(m); F.Sfx.play('good'); dirty = true; } }
    if (F.routeCraie && !S.routeVue) { S.routeVue = 1; dirty = true; F.Sfx.play('good'); UI.toast(`Route de craie : tes navettes vont ${F.routeMax ? 25 : 15} % plus vite, pour toujours.`); if (F.routeMax) S.routeMaxVue = 1; UI.setSay('Regarde le ciel ! Et… qui c’est, celui-là ? Il me ressemble !'); F.log(S, 'La route de craie relie les mondes : navettes plus rapides. Un ami de craie se promène à la base.'); F.save(S); return; }
    if (F.routeMax && !S.routeMaxVue) { S.routeMaxVue = 1; dirty = true; F.Sfx.play('good'); UI.toast('300 étoiles : tes navettes vont maintenant 25 % plus vite, pour toujours.'); UI.setSay('Il change de couleur ! Il vole ! Il… glisse sur la route ? Moi aussi, je veux !'); F.log(S, '300 étoiles au Trait de Muski : navettes 25 % plus rapides. L’ami de craie sait voler.'); F.save(S); return; }
    const V = S.vitrine || {}, cnt = S.cnt || {};
    const today = new Date().toISOString().slice(0, 10);
    S.jours = S.jours || []; if (!S.jours.includes(today)) { S.jours.push(today); if (S.jours.length > 30) S.jours = S.jours.slice(-30); }
    const dug = S.grid.filter(c => c.dug && c.c !== 0);
    const tests = {
      oeuf: () => (cnt.bete || 0) >= 5,
      plume: () => (cnt.probe || 0) >= 3,
      fossile: () => { const c = F.cell(S, F.FOSS.r, F.FOSS.c); return c && c.dug; },
      cristal: () => dug.some(c => c.r === F.ROWS_MK1 - 1), // couche la plus profonde du Mk I (les couches des paliers viennent après)
      lampe: () => dug.length >= 20,
      badge: () => !!F.perfectSeen,
      cassette: () => ['usine', 'nuit', 'atelier'].every(k => (S.radioHeard || {})[k]),
      bouchons: () => !!F.Sfx.prefs.mute,
      photo: () => !!(S.profil && S.profil.pseudo),
      tasse: () => S.jours.length >= 7,
      craie: () => F.traitFini
    };
    for (const id in tests) if (!V[id] && tests[id]()) { giveTrouv(id); return; } // une à la fois
  }
  function probeClick() {
    const p = F.probe; if (!p) return;
    F.probe = null; dirty = true; S.cnt = S.cnt || {}; S.cnt.probe = (S.cnt.probe || 0) + 1;
    const P = F.PROBES.find(x => x.id === p.s) || F.PROBES[0];
    F.Sfx.play('ok');
    if (S.mis && S.mis.dur - S.mis.t > 4) {
      const gain = (S.mis.dur - S.mis.t) * 0.5; S.mis.t += gain;
      UI.toast(`${P.n} capté : Muski reçoit une carte du terrain : il lui reste deux fois moins de temps pour finir sa mission.`);
      UI.setSay('Merci, petite sonde ! Avec ce plan, je coupe au plus court.');
    } else {
      const have = F.STOCK.filter(k => S.silos[k] >= 1 && F.room(S, k) >= 1);
      if (!have.length) { UI.toast(`${P.n} capté… mais il n’y a rien à compléter dans les silos.`); return; }
      const k = have[Math.floor(Math.random() * have.length)], n = Math.max(1, Math.min(Math.floor(F.room(S, k)), Math.round(Math.max(5, F.cap(S) * 0.04))));
      S.silos[k] += n;
      UI.toast(`${P.n} capté : +${n} ${F.RES[k].n.toLowerCase()}.`);
      UI.setSay(['Une sonde ! Elle larguait un petit colis. On prend.', 'Quelqu’un, là-haut, pense à nous. Ou alors c’est un hasard. On prend quand même.', 'Bien visé ! Le colis est tombé pile dans le silo.'][Math.floor(Math.random() * 3)]);
    }
  }
  const FILE_SAY = ['C’est noté. Je fais ça juste après.', 'Dans ma liste ! J’ai une mémoire de robot, je n’oublie rien.', 'Ajouté. Je finis ça et j’enchaîne.', 'Ça marche. Tu peux aller te faire un chocolat chaud, je m’occupe de tout.'];
  /* ---------- Défi de clics : Muski en ×2 ----------
     Un seul défi par mission, tiré au sort. Écran minimal (retours du 21/12) : une barre qui se remplit à chaque clic,
     la durée du défi qui défile, un décompte 3 2 1 pour se préparer. À la fin : ses clics, en combien de secondes,
     et son classement personnel (meilleurs rythmes, gardés dans la sauvegarde). Raté = perdu pour cette mission. */
  F.CLIC_TOP = 10; // performances gardées par durée pour le classement
  function defiClics() {
    const mi = S.mis;
    if (!mi || !F.clicPossible(S)) return;
    const d = F.tirerDefi(mi), vir = x => x.toFixed(1).replace('.', ',');
    dirty = true; // le tirage est gardé dans la mission (sauvegardé)
    UI.modal(`<div class="cd-zone" id="cd-zone" role="button" aria-label="Zone de clics">
        <b class="cd-dec" id="cd-dec">3</b><div class="cd-barre"><i id="cd-p"></i></div><span class="cd-sec" id="cd-sec">${vir(d.s)} s</span></div>`, 'cd');
    const zone = $('cd-zone'); let n = 0, t0 = 0, fini = false, k = 3;
    const ouvert = () => $('cd-zone') === zone;
    const dec = setInterval(() => { // 3, 2, 1, puis c'est parti
      if (!ouvert()) return clearInterval(dec); // fenêtre fermée pendant le décompte : le défi attend
      k--;
      if (k > 0) { $('cd-dec').textContent = k; F.Sfx.play('click'); return; }
      clearInterval(dec); $('cd-dec').textContent = 'GO !'; zone.classList.add('go'); F.Sfx.play('ok');
      t0 = performance.now(); mi.essais = 1; dirty = true; requestAnimationFrame(tick);
    }, 800);
    const fin = ok => {
      if (fini) return; fini = true;
      const sec = Math.min(d.s, (performance.now() - t0) / 1000), cps = sec > 0 ? n / sec : 0;
      if (S.mis !== mi) { UI.modal(`<h2>Trop tard !</h2><p>Muski a fini sa mission avant toi.</p><div class="mlist"><button class="btn" type="button" data-act="m-close">D’accord</button></div>`, 'cd'); return; }
      // classement personnel, un par durée (20 défis différents) : les meilleurs rythmes
      const moi = { n, s: Math.round(sec * 10) / 10, cps: Math.round(cps * 100) / 100, t: Date.now() };
      S.clicPerf = S.clicPerf && !Array.isArray(S.clicPerf) ? S.clicPerf : {};
      const liste = S.clicPerf[d.s] = (S.clicPerf[d.s] || []).concat([moi]).sort((a, b) => b.cps - a.cps).slice(0, F.CLIC_TOP);
      S.clicNb = (S.clicNb || 0) + 1;
      const rang = liste.indexOf(moi) + 1;
      const top = liste.slice(0, 5).map((p, i) => `<li${p === moi ? ' class="moi"' : ''}><b>${i + 1}</b><span>${p.n} clics en ${vir(p.s)} s</span><small>${vir(p.cps)} /s</small></li>`).join('');
      if (ok) { mi.x2 = true; F.Sfx.play('good'); UI.setSay('Mode ×2 ! Je file.'); } else { F.Sfx.play('deny'); UI.setSay('Raté ! Pas grave, je fais ça à mon rythme.'); }
      dirty = true;
      UI.modal(`<div class="stamp ${ok ? 'good' : 'bad'}">${ok ? '×2' : 'PERDU'}</div>
        <h2>${n} clic${n > 1 ? 's' : ''} en ${vir(sec)} s</h2>
        <p class="cd-cps">${vir(cps)} clics par seconde</p>
        <p class="cd-rang">Défi de ${d.s} s : ${rang ? (rang === 1 ? (liste.length > 1 ? 'nouveau record !' : 'premier essai, premier record !') : `${rang}<sup>e</sup> de ton classement`) : 'hors classement'}</p>
        <ol class="cd-top">${top}</ol>
        <div class="mlist"><button class="btn" type="button" data-act="m-close">OK</button></div>`, 'cd');
    };
    const tick = () => {
      if (fini || !ouvert()) return;
      const t = (performance.now() - t0) / 1000;
      $('cd-sec').textContent = vir(Math.max(0, d.s - t)) + ' s';
      if (t >= d.s) return fin(n >= d.n);
      requestAnimationFrame(tick);
    };
    zone.addEventListener('pointerdown', e => {
      e.preventDefault(); if (fini || !t0) return; // pendant le décompte, les clics ne comptent pas
      n++; $('cd-p').style.width = Math.min(100, n / d.n * 100) + '%';
      zone.classList.remove('tap'); void zone.offsetWidth; zone.classList.add('tap');
      if (n >= d.n) { zone.classList.add('plein'); fin(true); } // but atteint : le défi s'arrête tout de suite (classement au rythme, clics par seconde)
    });
  }
  const sayFor = mi => ({ ameliorer: 'Je resserre, je graisse, je règle. Elle va filer.', autel: 'Une pierre, puis une autre. Je fais ça bien : c’est pour Muski-1.', fouille: 'J\'y vais. Si je ne reviens pas, c\'est que j\'ai trouvé un truc brillant.', creuser: 'Je creuse. Ne m\'attends pas pour dîner.', sonder: 'J\'écoute la roche…', installer: 'Je monte ça. Personne ne regarde mes soudures.', reparer: 'Un coup de clé, un coup de chiffon.', demonter: 'Je démonte, et je range. Promis.', degager: 'Je pousse le sable. Beaucoup de sable.', quai: 'Un quai pour des navettes. Je fais les plans dans ma tête.' })[mi.type] || '';

  document.addEventListener('pointerdown', () => { UI.pressing = true; });
  document.addEventListener('pointerup', () => { setTimeout(() => { UI.pressing = false; }, 0); });

  $('world').addEventListener('click', e => {
    const g = e.target.closest('[data-k]'); if (!g) return;
    if (g.dataset.k === 'probe') return act('probe');
    if (g.dataset.k === 'radio') return act('radio');

    if (g.dataset.k === 'bete' || g.dataset.k === 'shoot' || g.dataset.k === 'ver') return act(g.dataset.k);
    if (g.dataset.k === 'vitrine') return UI.modal(UI.vitrineHTML(S), 'vit');
    if (g.dataset.k === 'explore') return ouvrirConfins();
    if (g.dataset.k === 'trait') return ouvrirTrait();
    if (g.dataset.k === 'ami') { F.Sfx.play('ok'); return UI.setSay(['Bip ? Biip ! … Il parle comme moi, mais à la craie.', 'Il ne mange rien, il ne casse rien. Il a peur de la pluie, c’est tout.', 'On fait la même taille. J’ai vérifié. Deux fois.', 'Il sort tout droit de l’ardoise. C’est toi qui as fini le trait !'][Math.floor(Math.random() * 4)]); }
    const d = g.dataset;
    UI.sel = { k: d.k, r: d.r != null ? +d.r : undefined, c: d.c != null ? +d.c : undefined, i: d.i, id: d.id };
    if (d.k === 'cell') UI.rec = 'fer';
    UI.drawPane(S); dirty = true;
  });
  /* Étiquette au survol (silos, radio) : remplace l'infobulle du navigateur, aux couleurs du jeu. */
  const tip = document.createElement('div'); tip.id = 'tip'; tip.hidden = true; document.body.appendChild(tip);
  $('world').addEventListener('pointermove', e => {
    const g = e.target.closest('[data-k=silo], [data-tip]');
    if (!g || e.pointerType === 'touch') { tip.hidden = true; return; }
    if (g.dataset.k === 'silo') {
      const k = g.dataset.id, R = F.RES[k], n = Math.floor(S.silos[k] || 0), cap = F.cap(S), p = Math.min(100, n / cap * 100);
      tip.innerHTML = `<span class="tp-h"><span class="tp-dot" style="background:${R.c}"></span><b>${esc(R.n)}</b></span><span class="tp-n">${fr(n)} / ${fr(cap)}</span><span class="tp-bar"><i style="width:${p.toFixed(1)}%;background:${R.c}"></i></span>`;
    } else tip.innerHTML = `<span class="tp-h"><b>${esc(g.dataset.tip)}</b></span>`;
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.min(innerWidth - w - 8, e.clientX + 14) + 'px';
    tip.style.top = Math.max(8, e.clientY - h - 12) + 'px';
  });
  // test V1 : même étiquette dans les fiches (débits de l'autel)
  const tipPane = e => {
    const g = e.target.closest && e.target.closest('[data-prod]'), h = g && e.pointerType !== 'touch' ? UI.prodTip(S, g.dataset.prod) : '';
    if (!h) { tip.hidden = true; return; }
    tip.innerHTML = h; tip.hidden = false;
    const r = g.getBoundingClientRect(), w = tip.offsetWidth;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    tip.style.top = Math.max(8, r.top - tip.offsetHeight - 8) + 'px';
  };
  /* Bulles d'aide aux couleurs du jeu (demande de Gabin, 17/12/2026) : la bulle blanche du navigateur (attribut title) est
     remplacée par #tip. Le texte passe dans data-bulle ; un bouton sans texte lisible garde son nom pour les lecteurs d'écran. */
  const bulle = el => {
    if (el.hasAttribute('title')) {
      const t = el.getAttribute('title'); el.removeAttribute('title'); el.dataset.bulle = t;
      if (!el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', t);
    }
    return el.dataset.bulle;
  };
  let bulleDe = null;
  const montreBulle = (el, souris) => {
    const t = bulle(el); if (!t) return;
    bulleDe = el; tip.innerHTML = `<span class="tp-h"><b>${esc(t)}</b></span>`; tip.classList.add('tp-bouton'); tip.hidden = false;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    tip.style.top = (r.bottom + 8 + h < innerHeight ? r.bottom + 8 : Math.max(8, r.top - h - 8)) + 'px';
  };
  const cacheBulle = () => { if (bulleDe) { bulleDe = null; tip.hidden = true; tip.classList.remove('tp-bouton'); } };
  document.addEventListener('pointerover', e => {
    const el = e.target.closest && e.target.closest('[title]:not(iframe), [data-bulle]');
    if (el === bulleDe) return; cacheBulle();
    if (el && e.pointerType !== 'touch') montreBulle(el);
  }, true);
  document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[title]:not(iframe), [data-bulle]'); cacheBulle(); if (el && el.matches(':focus-visible')) montreBulle(el); }, true);
  ['pointerdown', 'keydown', 'focusout', 'scroll', 'resize'].forEach(t => addEventListener(t, cacheBulle, true));
  // la fiche ou la barre est redessinée sous la souris : la bulle suit le nouveau bouton, ou s'en va
  setInterval(() => { if (bulleDe && !bulleDe.isConnected) cacheBulle(); }, 300);  $('pane').addEventListener('pointerover', tipPane); $('pane').addEventListener('focusin', tipPane);
  $('pane').addEventListener('pointerleave', () => { tip.hidden = true; });
  $('world').addEventListener('pointerleave', () => { tip.hidden = true; });
  $('world').addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });
  $('world').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-k]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  ['pane', 'hud', 'modal'].forEach(id => $(id).addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) act(b.dataset.act); }));
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (b) F.Sfx.play(b.disabled ? 'deny' : 'click'); }, true);
  $('alti').addEventListener('click', e => { const b = e.target.closest('[data-stop]'); if (b) UI.goStop(+b.dataset.stop); });
  // M : couper ou remettre le son, partout (J6)
  addEventListener('keydown', e => { if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !(e.target.matches && e.target.matches('input, textarea, select'))) { const mu = F.Sfx.toggleMute(); UI.toast(mu ? 'Son coupé. M pour le remettre.' : 'Son remis.'); } });
  F.Sfx.music('usine');
  addEventListener('keydown', e => {
    if (F.modePleinEcran()) return;
    if (!$('modal').hidden) {
      if (e.key === 'Escape' && S.intro) UI.closeModal();
      else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('g[data-act]')) { e.preventDefault(); act(e.target.dataset.act); }
      return;
    }
    if (e.target.closest('input,textarea')) return;
    const n = +e.key; if (n >= 1 && n <= 5) UI.goStop(n - 1);
    if ((e.key === 'e' || e.key === 'E') && !e.ctrlKey && !e.metaKey && !e.altKey) { const el = document.querySelector('[data-k=explore]'), r = el && el.getBoundingClientRect(); if (r && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight) { e.preventDefault(); return ouvrirConfins(); } }
    if (e.key === 'Escape' && UI.sel) act('close');
  });
  addEventListener('resize', () => UI.layoutAlti());

  /* ---------- Les Confins (mode plateforme) : panneau « Explorer de ce côté » tout à droite de la surface, ou E ---------- */
  function ouvrirConfins() {
    if (!F.PF || F.modePleinEcran() || !$('modal').hidden) return;
    UI.sel = null; UI.drawPane(S); F.save(S); F.Sfx.humOff();
    F.PF.ouvrir({ onFin: () => { dirty = true; UI.goStop(2, true); UI.setSay(['De retour ! La Faille sent la rouille et le mystère.', 'J’ai vu une balise s’allumer. Il y en a d’autres, plus loin.', 'Les Confins, c’est grand. On y retournera.'][Math.floor(Math.random() * 3)]); } });
  }
  F.ouvrirConfins = ouvrirConfins;

  /* ---------- Le trait de Muski (mini-jeu de dessin) : l'ardoise tout à gauche de la surface ---------- */
  function ouvrirTrait() {
    if (!F.Trait || F.modePleinEcran() || !$('modal').hidden) return;
    UI.sel = null; UI.drawPane(S); F.save(S);
    F.Trait.ouvrir({ onFin: () => { F.traitRelire(); dirty = true; UI.setSay(['Une craie, une trappe, et hop.', 'J’ai encore de la craie sur les mains.', 'Dessiner, c’est presque aussi bien que creuser.'][Math.floor(Math.random() * 3)]); } });
  }
  F.ouvrirTrait = ouvrirTrait;

  /* ---------- Partie : sauvegarde, export, import ---------- */
  function menu(tab) { UI.modal(UI.profHTML(S, tab), 'prof'); }
  // Profil › Affichage : 2D, 3D Low (choix fluide), 3D Full (choix belle). Le style change tout de suite, le Profil reste ouvert.
  const qual = (beau, c) => () => { F.Qualite.oublie(); F.Qualite.choisir(c); F.setStyle(beau).then(() => { drawAll(); menu('profil'); const b = document.querySelector('[data-act="m-q-' + F.Qualite.vue() + '"]'); if (b) b.focus(); }); };
  // retour en 3D (beau style) : après l'avertissement ; retour en 2D : tout de suite
  const passe3d = b => { F.Qualite.oublie(); F.setStyle(b).then(() => { drawAll(); UI.toast(b ? 'Affichage 3D.' : 'Affichage 2D.'); const e = document.querySelector('[data-act="style"]'); if (e) e.focus(); }); };
  const mAct = { 'm-3d': () => { UI.closeModal(); passe3d(true); }, 'm-q-2d': qual(false, 'auto'), 'm-q-low': qual(true, 'fluide'), 'm-q-full': qual(true, 'belle'), 'm-close': () => UI.closeModal(), 'm-legal': () => UI.modal(UI.legalHTML(), 'legal-m'), 'm-autel': () => { UI.closeModal(); UI.sel = { k: 'epave' }; UI.goStop(2); UI.drawPane(S); dirty = true; }, 'm-chains': () => UI.modal(UI.chainsHTML(S)),
    'm-save': () => { F.garderStockage(); const ok = F.save(S); UI.closeModal(); UI.toast(ok ? 'Partie sauvegardée.' : 'Ton navigateur refuse d’enregistrer la partie.'); },
    'm-export': () => {
      F.garderStockage(); F.save(S);
      const blob = new Blob([JSON.stringify(F.exportPlus(S))], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = `fuski-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000); UI.closeModal();
    },
    'm-import': () => $('importf').click(),
    'm-reload': () => location.reload(),
    // ancienne partie qui ne s'ouvrait plus : téléchargée telle quelle, pour l'importer plus tard
    'm-rescue': () => {
      const raw = F.rescueRaw(); if (!raw) return;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
      a.download = `fuski-ancienne-partie-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
    'm-new': () => UI.modal(`<h2>Nouvelle partie ?</h2><p>La partie en cours sera effacée de ce navigateur. Exporte-la d'abord si tu veux la garder.</p><div class="mlist"><button class="btn g" type="button" data-act="m-close">Annuler</button><button class="btn" type="button" data-act="m-wipe" style="background:var(--re)">Effacer et recommencer</button></div>`),
    'm-wipe': () => { F.noSave = true; F.wipe(); location.reload(); },
    'm-start': () => {
      S.intro = true; UI.closeModal(); UI.setSay(F.GUIDE[0].say); UI.goStop(2); F.save(S); dirty = true;
      if (F.rescued) setTimeout(() => UI.toast('Ton ancienne partie ne s’ouvrait plus : elle est gardée de côté. Profil › Partie pour la récupérer.'), 1500);
      // premier objectif : un halo autour de l'épave de Muski-1
      if (S.guide === 0 && F.Cine) setTimeout(() => F.Cine.spot('[data-k="epave"]', 'Commence ici : clique l’épave'), 900);
    },
    'm-cine': () => { UI.closeModal(); F.Cine.play({ onEnd: () => F.Sfx.music('usine') }); }
  };
  $('modal').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && b.dataset.act.startsWith('m-tab:')) { e.stopPropagation(); return menu(b.dataset.act.slice(6)); } if (b && mAct[b.dataset.act]) { e.stopPropagation(); mAct[b.dataset.act](); } }, true);
  $('modal').addEventListener('input', e => { if (e.target.dataset && e.target.dataset.prof === 'pseudo') { S.profil = { ...(S.profil || {}), pseudo: e.target.value.trim().slice(0, 20) }; const hb = document.querySelector('[data-act="menu"]'); if (hb) hb.textContent = S.profil.pseudo || 'Profil'; return; } const k = e.target.dataset && e.target.dataset.snd; if (!k) return; F.Sfx.set(k, e.target.type === 'checkbox' ? e.target.checked : +e.target.value); if (k === 'sfx') F.Sfx.play('toast'); });
  $('importf').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      if (f.size > 5e6) throw new Error('taille'); // une vraie sauvegarde pèse quelques centaines de ko
      const j = JSON.parse(await f.text());
      if (j && typeof j.v === 'number' && j.v > F.VERSION) { UI.toast('Cette sauvegarde vient d\'une version plus récente du jeu : recharge la page, puis importe-la.'); return; }
      const s = F.deepen(F.widen(F.sanitize(F.upgrade(j))));
      if (!F.valid(s)) throw new Error('format');
      F.backup(); delete s._plus; F.importPlus(j._plus);
      S = F.migrate(s); S.mis = S.mis || null;
      const sec = (Date.now() - S.t) / 1000;
      if (sec > 5) F.awayCatchUp(S, sec, null, 0); // même règle qu’un retour d’absence (sans objet trouvé)
      const ok = F.save(S); UI.closeModal(); UI.sel = null; UI.drawPane(S); drawAll(false); UI.toast(ok ? 'Sauvegarde importée.' : 'Partie importée, mais ton navigateur refuse de l’enregistrer.');
    } catch (err) { UI.toast('Ce fichier n\'est pas une sauvegarde Fuski valide.'); }
  });
  const persist = () => { if (!F.noSave) F.save(S); };
  setInterval(persist, 10000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
  addEventListener('pagehide', persist);
  addEventListener('blur', persist); // une autre fenêtre de Fuski peut s'ouvrir : elle lira la partie à jour

  /* Partie ouverte dans un autre onglet : celui-ci s'arrête et n'enregistre plus. « Jouer ici » recharge, et c'est l'autre qui s'arrête. */
  F.couper = () => {
    if (F.inactif) return;
    F.inactif = true; F.noSave = true; F.Sfx.hold(true); annonceSauve(false);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const d = document.createElement('div'); d.className = 'ailleurs'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Fuski est ouvert ailleurs');
    d.innerHTML = '<div><h2>Fuski est ouvert ailleurs</h2><p>Ta partie continue dans un autre onglet. Celui-ci est en pause, pour ne rien effacer.</p><button class="btn" type="button">Jouer ici</button></div>';
    d.querySelector('button').addEventListener('click', () => location.reload());
    document.body.appendChild(d); d.querySelector('button').focus();
    ['keydown', 'keyup'].forEach(t => addEventListener(t, e => e.stopImmediatePropagation(), true));
  };
  const verifOnglet = () => { if (!F.SCEN && F.autreOnglet()) F.couper(); };
  addEventListener('storage', e => { if (e.key === F.CLE_ONGLET) verifOnglet(); });
  ['focus', 'pageshow'].forEach(t => addEventListener(t, verifOnglet));

  /* Le navigateur refuse d'enregistrer (stockage plein ou bloqué) : on le dit, et on propose le fichier. */
  let sauveKO = false, sauveTue = 0;
  function annonceSauve(voir) {
    let b = $('sauve-ko');
    if (!voir) { if (b) b.remove(); return; }
    if (b || F.modePleinEcran() || Date.now() < sauveTue) return;
    b = document.createElement('div'); b.id = 'sauve-ko'; b.setAttribute('role', 'alert');
    b.innerHTML = '<p><b>Ta partie n’est pas enregistrée.</b> Ton navigateur refuse : son stockage est plein ou bloqué. Exporte ta partie avant de fermer la page.</p><button class="btn" type="button">Exporter ma partie</button><button class="btn g" type="button">Plus tard</button>';
    const [x, y] = b.querySelectorAll('button');
    x.addEventListener('click', () => mAct['m-export']());
    y.addEventListener('click', () => { sauveTue = Date.now() + 300000; b.remove(); }); // redit dans 5 minutes
    document.body.appendChild(b);
  }
  F.sauveEtat = ok => { sauveKO = !ok; annonceSauve(!ok); };
  addEventListener('beforeunload', e => { if (sauveKO && !F.noSave) e.preventDefault(); }); // « quitter la page ? » seulement si rien n'est enregistré

  /* ---------- Intro et retour ---------- */
  function intro(afterCine) {
    UI.modal(`<h2>Fuski</h2>${afterCine ? '' : '<div class="crt" id="crt"></div>'}<div id="intro-after"${afterCine ? '' : ' hidden'}>${S.gen > 1 ? (S.legacy && S.legacy.last === 'reste'
      ? `<p>Génération ${S.gen}. « Ah, vous voilà ! Je vous attendais. J'ai gardé la maison : le hangar est dégagé, le pas de tir a son socle et sa rampe, et il y a des stocks. »</p><p>Muski a l'air content. Un peu rouillé, mais content. L'usine est à relancer, et les mondes à reconquérir.</p>`
      : `<p>Génération ${S.gen}. « Je connais cet endroit. Je me souviens de chaque veine de Garock. Le fer est là, le cuivre plus bas. » Muski est revenu avec la Flottille.</p><p>Cette fois, on sait où creuser. Et la science rapporte plus : Muski se souvient de tout.</p>`)
      : `<p>Je m'appelle <b>Muski</b>. Toi, tu es vivant. La fusée, beaucoup moins.</p><p>Il reste de la ferraille dans l'épave, et sous nos pieds, du fer. On a une planète à creuser… et un vieux pas de tir à remettre debout.</p>`}<button class="btn" type="button" data-act="m-start">Commencer</button></div><p class="note" style="margin-top:10px">Astuce : l'altimètre à gauche (touches 1 à 5) passe de l'orbite aux galeries.</p>`);
    if (afterCine) { $('intro-after').querySelector('button').focus(); return; }
    const el = $('crt'), txt = S.gen > 1 ? F.introGen(S) : F.INTRO; let i = 0;
    const end = () => { el.textContent = txt; document.querySelector('.mcard').classList.add('shake'); const f = document.createElement('div'); f.className = 'flash'; document.body.appendChild(f); setTimeout(() => f.remove(), 700); $('intro-after').hidden = false; $('intro-after').querySelector('button').focus(); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = txt; $('intro-after').hidden = false; return; }
    const iv = setInterval(() => { if (!el.isConnected) return clearInterval(iv); i += 2; el.textContent = txt.slice(0, i) + '▌'; if (i >= txt.length) { clearInterval(iv); setTimeout(end, 500); } }, 35);
  }
  function awaySummary(before, sec, notes, obj) {
    const rows = F.STOCK.map(k => [k, S.silos[k] - (before.silos[k] || 0)]).filter(([, d]) => Math.abs(d) >= 1);
    const segs = S.chantier.i - before.ch;
    if (obj) { F.Sfx.play('good'); UI.setSay(obj.say); dirty = true; }
    UI.modal(`<h2>Pendant ton absence</h2><p class="note">${esc(F.fmtDur(sec))} d’absence${sec >= F.OFFLINE_CAP ? ' (plafonnée à 8 h)' : ''}. Sans toi, la base tourne au ralenti : elle ne rapporte que ${Math.round(F.offRate(S) * 100)} % de sa production.</p>
      ${obj ? `<div class="opt obj-found"><b>Muski a trouvé quelque chose</b>${UI.objCard(S, obj, obj.fx)}</div>` : sec < F.OBJ_AFTER ? `<p class="note">Reste absent au moins 2 h : Muski aura le temps de fouiller et trouvera peut-être quelque chose.</p>` : ''}
      ${rows.length ? `<table class="silos"><tbody>${rows.map(([k, d]) => `<tr><td><span class="sw" style="background:${F.RES[k].c}"></span>${esc(F.RES[k].n)}</td><td class="${d > 0 ? 'good' : 'warn'}">${d > 0 ? '+' : ''}${fr(d)}</td></tr>`).join('')}</tbody></table>` : '<p>Rien n\'a bougé : aucune machine ne tournait.</p>'}
      ${segs > 0 ? `<p class="good">Chantier : ${segs} tronçon${segs > 1 ? 's' : ''} terminé${segs > 1 ? 's' : ''}.</p>` : ''}
      ${notes.length ? `<p><b>Muski :</b> ${esc(notes[notes.length - 1])}</p>` : ''}
      <button class="btn" type="button" data-act="m-close">Reprendre</button>`);
  }

  /* ---------- Boucle ---------- */
  let last = performance.now(), tLive = 0, tSlow = 0, prevSilos = { ...S.silos }, tRate = performance.now();
  function checkGuide() {
    const g = F.GUIDE[S.guide];
    if (g && g.ok(S)) {
      S.guide++;
      const n = F.GUIDE[S.guide];
      UI.toast(`Objectif atteint : ${g.t}`);
      UI.setSay(n ? n.say : F.GUIDE_END);
      UI.idleAt = performance.now();
      dirty = true;
    }
  }
  function frame(now) {
    if (F.inactif) return; // la partie continue dans un autre onglet
    let dt = (now - last) / 1000; last = now;
    if (dt > 5) {
      const before = { silos: { ...S.silos }, ch: S.chantier.i }, notes = [];
      const { sec, obj } = F.awayCatchUp(S, dt * F.SPEED, (t, d) => { if (t === 'mission' && d.msg) notes.push(d.msg); if (t === 'arrive') notes.push(`La capsule est arrivée en orbite ${F.de(F.CONQ[d.dest].n)}. Elle attend ton atterrissage.`); }, dt);
      dirty = true;
      if (dt > 60 && $('modal').hidden) awaySummary(before, sec, notes, obj);
    } else {
      let t = dt * F.SPEED;
      while (t > 0) { const d = Math.min(1, t); F.step(S, d, ev); t -= d; }
    }
    // décor recouvert (fenêtre, vol, Confins, Trait) : on ne le redessine pas, il le sera dès qu'on le revoit
    const couvert = fluid();
    F.Qualite.mesure(now, !couvert && S.intro);
    F.Qualite.mesureJeu(now, F.modePleinEcran() && !F.Trait.on);
    if (dirty && !UI.pressing && !couvert) drawAll(false);
    if (now - tLive > 200) { tLive = now; if (!couvert) { F.live(S); F.liveSky(); if (F.ambTick()) dirty = true; UI.liveAlti(S); } UI.liveHud(S); UI.livePane(S); }
    if (now - tSlow > 1000) {
      tSlow = now; checkGuide(); majOr(); if (S.intro && $('modal').hidden && !F.modePleinEcran()) { flushPop(); checkTrouv(); }
      if (!S.tablette && S.intro && $('modal').hidden) { const tc = F.cell(S, F.TAB.r, F.TAB.c); if (tc && tc.dug) { S.tablette = true; F.log(S, 'Une tablette de pierre trouvée à −20 m.'); F.Sfx.play('good'); UI.modal(UI.tabletHTML(S)); dirty = true; } }
      if (S.intro && !F.modePleinEcran()) {
        const tn = Date.now();
        if (!UI.probeNext) UI.probeNext = tn + (F.PROBE_EVERY[0] + Math.random() * (F.PROBE_EVERY[1] - F.PROBE_EVERY[0])) * 1000;
        if (F.probe && tn > F.probe.t0 + F.PROBE_DUR * 1000) { F.probe = null; dirty = true; }
        if (!F.probe && tn > UI.probeNext) { F.probe = { s: F.PROBES[Math.floor(Math.random() * F.PROBES.length)].id, t0: tn, y: 300 + Math.random() * 90, dir: Math.random() < 0.5 ? 1 : -1 }; UI.probeNext = tn + (F.PROBE_EVERY[0] + Math.random() * (F.PROBE_EVERY[1] - F.PROBE_EVERY[0])) * 1000; dirty = true; }
      }
      { const im = S.mis ? '' : F.idleMode(); if (im !== UI.idleMk) { if (UI.idleMk !== undefined && im && F.IDLE_SAY[im] && Math.random() < 0.5) UI.setSay(F.IDLE_SAY[im][Math.floor(Math.random() * F.IDLE_SAY[im].length)], null, true); UI.idleMk = im; dirty = true; } }
      if (UI.sel && (UI.sel.k === 'arche' || UI.sel.k === 'seg') && !UI.pressing && !(document.activeElement && document.activeElement.closest && document.activeElement.closest('#pane button'))) UI.drawPane(S);
      if (!F.modePleinEcran()) F.Sfx.hum(S.grid.filter(c => c.m && c.m.st === 'run').length, S.T.some(t => t > 55)); else F.Sfx.humOff();
      if (UI.modalKind === 'rs' && !$('modal').hidden) {
        const T = S.tech, it = T.cur && F.TECH[T.cur], st = (id, t) => { const e = $(id); if (e) e.textContent = t; };
        st('rs-sci', fr(S.science || 0)); if (it) { st('rs-left', F.fmtDur(Math.max(0, it.t - T.t) / F.SPEED_SHOWN)); const b = $('rs-bar'); if (b) b.style.width = (T.t / it.t * 100) + '%'; }
      }
      if (UI.modalKind === 'bp' && !$('modal').hidden) {
        const sig = JSON.stringify([S.parts, S.rocket && S.rocket.ph, S.chantier.i]);
        if (sig !== UI.bpSig) { UI.bpSig = sig; if (!$('modal').matches(':hover')) UI.drawHangar(S); }
      }
      if (!S.mis && S.intro && now - UI.idleAt > 60000) { UI.idleAt = now; UI.setSay(F.jokeLine(), null, true); if (!UI.finOn() && F.Sfx.bipbip) { F.Sfx.bipbip(); F.talkFx('.say'); } } // blagues : une par minute, avec un simple bip-bip
      if (UI.sel && !UI.pressing && ['cell', 'silo', 'lift', 'epave', 'seg', 'hangar', 'rocket', 'quai', 'world'].includes(UI.sel.k)) {
        const p = $('pane'); if (!p.matches(':hover') && !p.contains(document.activeElement)) UI.drawPane(S);
      }
    }
    if (now - tRate > 5000) {
      const el = (now - tRate) / 60000;
      F.STOCK.forEach(k => { UI.rates[k] = (S.silos[k] - (prevSilos[k] || 0)) / el; });
      prevSilos = { ...S.silos }; tRate = now;
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Fluidité (13/12/2026) ----------
     Le décor compte plus de 500 petites animations SVG (lampes, gouttes, reflets, nuages…), que le navigateur redessine
     sans la carte graphique. On ne fait tourner que celles qu'on voit : un étage hors de l'écran est mis en pause,
     et tout le décor s'arrête quand une fenêtre, le vol, les Confins ou la fin le recouvrent. */
  /* Étage endormi (17/12/2026) : une animation en pause reste vérifiée par le navigateur à chaque image. L'étage caché est donc
     retiré de l'affichage (content-visibility, style.css). Sa hauteur est figée : défilement et altimètre ne bougent pas.
     Navigateur trop ancien pour content-visibility : la simple pause d'avant continue de marcher. */
  const fluid = (() => {
    const secs = ['sec-orbite', 'sec-surface', 'sec-sous'].map($).filter(Boolean);
    const loin = new Set(); // étages hors de l'écran
    let pause = null, plein = false, pleinT = 0, clavier = false, taille = 0;
    const dort = (s, on) => {
      if (on === s.classList.contains('sommeil')) return;
      if (on) s.style.height = s.getBoundingClientRect().height + 'px';
      s.classList.toggle('sommeil', on);
      if (!on) s.style.height = '';
    };
    const regle = () => secs.forEach(s => dort(s, !taille && (plein || (loin.has(s) && !clavier))));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { es.forEach(e => { e.target.classList.toggle('anim-off', !e.isIntersecting); loin[e.isIntersecting ? 'delete' : 'add'](e.target); }); regle(); }, { root: $('world'), rootMargin: '200px 0px' });
      secs.forEach(s => io.observe(s));
    }
    // la touche Tab parcourt toute la base : on réveille les étages pour ne rien lui cacher ; la souris les rendort
    addEventListener('keydown', e => { if (e.key === 'Tab' && !clavier) { clavier = true; regle(); } }, true);
    addEventListener('pointerdown', () => { if (clavier) { clavier = false; regle(); } }, true);
    // fenêtre redimensionnée : les hauteurs figées ne valent plus rien, on les reprend une fois la taille stable
    addEventListener('resize', () => { clearTimeout(taille); taille = setTimeout(() => { taille = 0; regle(); }, 300); regle(); UI.layoutAlti(); });
    // la base est redessinée : un étage endormi dont le dessin change de taille doit être remesuré
    const forme = () => secs.map(s => { const v = s.querySelector('svg'); return v ? v.getAttribute('viewBox') : ''; });
    const fluid = () => {
      const ecran = F.modePleinEcran() || !!(F.Cine && F.Cine.on) || !!$('fin-ou'), off = ecran || !$('modal').hidden;
      if (off !== pause) { pause = off; document.body.classList.toggle('decor-pause', off); }
      // recouverte en entier : la base s'endort une fois le glissement fini (0,65 s) et se réveille tout de suite au retour
      if (!ecran) { pleinT = 0; if (plein) { plein = false; regle(); } }
      else if (!plein) { const n = performance.now(); if (!pleinT) pleinT = n; else if (n - pleinT > 900) { plein = true; regle(); } }
      return off;
    };
    fluid.dessine = f => { const a = forme(); f(); const b = forme(); secs.forEach((s, k) => { if (a[k] !== b[k] && s.classList.contains('sommeil')) { dort(s, false); dort(s, true); } }); };
    return fluid;
  })();

  /* ---------- Démarrage ---------- */
  drawAll(true);
  UI.goStop(2, true);
  addEventListener("load", () => { UI.layoutAlti(); if (!UI.sel) UI.goStop(2, true); });
  // sauvegarde plus récente que ces fichiers (vieille version gardée par le navigateur) : on ne joue pas, on ne l'écrase pas
  if (F.tooNew) UI.modal(`<h2>Nouvelle version de Fuski</h2><p>Ta partie a été enregistrée par une version plus récente du jeu. Recharge la page pour la retrouver (Ctrl + F5 si besoin). Rien n’a été effacé.</p><div class="mlist"><button class="btn" type="button" data-act="m-reload">Recharger</button></div>`);
  else if (F.SCEN && S.intro) { setTimeout(() => F.scenarioGo(F.SCEN, S, act, UI), 300); const b = document.createElement('div'); b.id = 'rapide-badge'; b.textContent = 'SCÉNARIO DE TEST · ' + F.SCEN + ' · rien n’est sauvegardé'; document.body.appendChild(b); }
  else if (fresh || !S.intro) {
    // première visite : la cinématique (écran « Commencer » pour le son), puis l'accueil de Muski sans le texte tapé
    // retours de test 9 : l'intro fait partie du jeu. Elle se joue à chaque nouvelle partie (avant : une seule fois par ordinateur,
    // et le scénario de test la marquait déjà vue, si bien qu'une vraie partie ne la montrait jamais).
    const after = () => { S.cineVu = true; F.Sfx.music('usine'); intro(true); };
    if ((S.gen || 1) === 1 && F.Cine) F.Cine.play({ start: true, onEnd: after });
    // génération suivante : version courte (Muski revient, ou nous attendait)
    else if ((S.gen || 1) > 1 && F.Cine) F.Cine.play({ start: true, mode: 'court', gen: S.gen, last: S.legacy && S.legacy.last, log: F.introGen(S), onEnd: after });
    else intro();
  }
  else {
    away = (Date.now() - S.t) / 1000;
    UI.setSay((F.GUIDE[S.guide] || {}).say || F.GUIDE_END);
    if (away > 30) {
      const before = { silos: { ...S.silos }, ch: S.chantier.i }, notes = [];
      const { sec, obj } = F.awayCatchUp(S, away, (t, d) => { if (t === 'mission' && d.msg) notes.push(d.msg); if (t === 'arrive') notes.push(`La capsule est arrivée en orbite ${F.de(F.CONQ[d.dest].n)}. Elle attend ton atterrissage.`); });
      drawAll(false);
      awaySummary(before, sec, notes, obj);
    }
    // partie commencée avant l'intro (ou sans l'avoir vue) : on la joue une fois, puis c'est noté dans la partie
    if (!S.cineVu && (S.gen || 1) === 1 && F.Cine && !F.SCEN) setTimeout(() => F.Cine.play({ start: true, onEnd: () => { S.cineVu = true; F.save(S); F.Sfx.music('usine'); } }), 300);
  }
  UI.idleAt = performance.now();
  requestAnimationFrame(frame);
  window.__fuski = () => S; // aide au test
  window.__fuskiReset = () => { F.noSave = true; F.wipe(); location.reload(); };
})(window.F);
