/* Fuski · interface : altimètre, HUD de Muski, fiches, fenêtres et messages. */
(function (F) {
  const $ = id => document.getElementById(id);
  const esc = F.esc, fr = F.fr;
  const UI = F.UI = { sel: null, say: '', idleAt: 0, rates: {}, pressing: false };

  F.fmtDur = sec => {
    sec = Math.max(0, Math.ceil(sec));
    if (sec < 60) return sec + ' s';
    const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    if (h) return `${h} h ${String(m).padStart(2, '0')}`;
    return s ? `${m} min ${String(s).padStart(2, '0')}` : `${m} min`;
  };
  const costHTML = (S, cost) => Object.entries(cost).map(([k, n]) => `<span class="cost${S.silos[k] >= n ? '' : ' lack'}">${fr(n)} ${esc(F.RES[k].n.toLowerCase())}</span>`).join(' + ');

  /* ---------- Altimètre ---------- */
  const STOPS = [
    { k: 'orbite', el: 'sec-orbite', f: 0, n: 'Orbite', a: '120 km', alt: 120000 },
    { k: 'ciel', el: 'sec-surface', f: 0, n: 'Ciel', a: '2 km', alt: 2000 },
    { k: 'surface', el: 'sec-surface', f: 0.62, n: 'Surface', a: '0 m', alt: 0 },
    { k: 'galeries', el: 'sec-sous', f: 0, n: 'Galeries', a: '−10 m', alt: -10 },
    { k: 'profond', el: 'sec-sous', f: 0.5, n: 'Profondeurs', a: '−55 m', alt: -55 }
  ];
  UI.docY = st => { const e = $(st.el); return e.offsetTop + e.offsetHeight * st.f; };
  UI.stopY = st => Math.max(0, UI.docY(st) - 80);
  UI.drawAlti = () => {
    $('alti').innerHTML = `<div class="alti-title">ALTIMÈTRE<b>FUSKI</b></div><div class="alti-in" id="ain"><div class="rail"><i id="amark"><span id="aval"></span></i></div>${STOPS.map((s, i) => `<button class="stop" type="button" data-stop="${i}" id="stop-${s.k}"><span class="vo" id="vo-${s.k}"></span><b>${esc(s.n)}<span class="k">${i + 1}</span></b><small>${esc(s.a)}</small></button>`).join('')}</div>`;
    UI.layoutAlti();
  };
  // fluidité (13/12/2026) : les positions des étages sont lues ici une fois (après un redessin ou un redimensionnement),
  // et l'aiguille de l'altimètre s'en sert 5 fois par seconde sans forcer le navigateur à recalculer la page.
  let altiTot = 1, altiYs = null;
  UI.layoutAlti = () => {
    const w = $('world'), tot = Math.max(1, w.scrollHeight), ys = STOPS.map(UI.docY);
    altiTot = tot; altiYs = ys;
    STOPS.forEach((s, i) => { const b = $('stop-' + s.k); if (b) b.style.top = (ys[i] / tot * 100) + '%'; });
  };
  const setCls = (id, c) => { const e = $(id); if (e && e.className !== c) e.className = c; };
  const setTxt = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
  UI.goStop = (i, instant) => {
    const w = $('world');
    if (instant) { w.style.scrollBehavior = 'auto'; w.scrollTop = UI.stopY(STOPS[i]); w.style.scrollBehavior = ''; }
    else w.scrollTo({ top: UI.stopY(STOPS[i]), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  UI.liveAlti = S => {
    const m = $('amark'); if (!m) return;
    if (!altiYs) UI.layoutAlti();
    const w = $('world'), tot = altiTot, ys = altiYs, y = w.scrollTop + w.clientHeight * 0.45;
    const top = (y / tot * 100).toFixed(2) + '%'; if (m.style.top !== top) m.style.top = top;
    let alt = STOPS[0].alt;
    for (let i = 0; i < STOPS.length - 1; i++) {
      if (y >= ys[i] && y <= ys[i + 1]) { const t = (y - ys[i]) / Math.max(1, ys[i + 1] - ys[i]); alt = STOPS[i].alt + (STOPS[i + 1].alt - STOPS[i].alt) * t; }
    }
    if (y > ys[ys.length - 1]) alt = -55 - (y - ys[ys.length - 1]) / 6;
    setTxt($('aval'), Math.abs(alt) >= 10000 ? `${fr(alt / 1000)} km` : `${alt > 0 ? '+' : ''}${fr(alt)} m`);
    const hot = r0 => S.T.some((T, r) => r >= r0[0] && r <= r0[1] && T > 55 && S.grid.some(c => c.r === r && c.m));
    setCls('vo-galeries', 'vo re' + (hot([0, 3]) ? ' on' : ''));
    setCls('vo-profond', 'vo re' + (hot([4, 6]) ? ' on' : ''));
    const ch = F.CHANTIER[S.chantier.i];
    setCls('vo-ciel', 'vo am' + (ch && (F.chReady(S) || !S.chantier.on) && S.guide >= 8 ? ' on' : ''));
    setCls('vo-orbite', 'vo am' + (S.mission && S.mission.left <= 0 ? ' on' : ''));
  };

  /* ---------- HUD ---------- */
  UI.drawHud = S => {
    const g = F.GUIDE[S.guide];
    $('hud').innerHTML = `<div class="hm"><button class="av" type="button" data-act="journal" aria-label="Rapports de Muski"><svg width="36" height="36"><use href="#muski"/></svg></button>
      <div style="flex:1;min-width:0"><b>Muski</b><span class="st" id="hm-st"></span><div class="pb"><i id="hm-pb"></i></div></div>
      <button class="btn g" type="button" data-act="cancel" id="hm-x" hidden title="Annuler la mission">✕</button>
      <button class="btn hm-defi" type="button" data-act="defi-clics" id="hm-d" hidden title="Un défi de clics : réussi, Muski travaille 2 fois plus vite">Défi ×2 : aider Muski</button>
      <div class="hm-file" id="hm-file" hidden></div></div>
      <div class="say"><small>MUSKI DIT</small><span id="say">${esc(UI.say)}</span></div>
      ${g ? `<div class="goal"><small>OBJECTIF ${S.guide + 1} / ${F.GUIDE.length}</small>${esc(g.t)}</div>` : ''}
      ${S.science || (S.stats && S.stats.flights) || S.tech.cur ? `<button class="hsci" type="button" data-act="research" title="Recherche et défis de vol"><small id="hsci-l">${S.tech.cur ? 'RECHERCHE' : 'SCIENCE'}</small><b id="hsci-n">${fr(S.science || 0)}</b><i id="hsci-p" style="width:${S.tech.cur ? S.tech.t / F.TECH[S.tech.cur].t * 100 : 0}%"></i></button>` : ''}
      <button class="hbtn" type="button" data-act="chains">Chaînes</button>
      <button class="hbtn hnews" type="button" data-act="fusees" style="margin-left:0" title="Les vraies fusées : muski.fr" aria-label="Les vraies fusées, sur le site muski.fr"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="7.6" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="6.4" r="1.2" fill="currentColor"/><path d="M10 9.2v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
      <button class="hbtn hnews h2d${F.beau ? ' on' : ''}" type="button" data-act="style" style="margin-left:0" aria-pressed="${F.beau}" title="${F.beau ? 'Revenir à l’affichage 2D, plus fluide' : 'Affichage 3D : demande un navigateur plus performant'}" aria-label="Affichage 3D">3D</button>
      <button class="hbtn hnews${F.newsNeuf(S) ? ' neuf' : ''}" type="button" data-act="news" style="margin-left:0" title="Nouveautés" aria-label="Nouveautés${F.newsNeuf(S) ? ' : il y a du nouveau' : ''}"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M3 4h11v12H5q-2 0-2-2zM14 8h3v6q0 2-2 2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M5.5 7h6M5.5 10h6M5.5 13h4" stroke="currentColor" stroke-width="1.4"/></svg></button>
      <button class="hbtn" type="button" data-act="menu" style="margin-left:0">${esc((S.profil && S.profil.pseudo) || 'Profil')}</button>`;
  };


  /* ---------- Recherche et défis de vol (J5) ---------- */
  UI.researchHTML = S => {
    const T = S.tech, cur = T.cur && F.TECH[T.cur];
    const tree = F.TECH_BR.map(b => `<div class="rs-br" style="--bc:${b.c}"><h3>${esc(b.n)}</h3>${b.items.map(it => {
      const st = F.techState(S, it.id), can = st === 'dispo' && !T.cur && (S.science || 0) >= it.sci;
      const lab = { fait: '✓ Acquise', encours: `En cours · ${F.fmtDur(Math.max(0, it.t - T.t) / F.SPEED_SHOWN)}`, bloque: 'Après la précédente', dispo: T.cur ? 'Une recherche à la fois' : (S.science || 0) < it.sci ? `Il manque ${fr(it.sci - (S.science || 0))} science` : 'Disponible' }[st];
      return `<div class="rs-it ${st}"><b>${esc(it.n)}</b><p>${esc(it.d)}</p><div class="rs-ft"><span class="sci">${fr(it.sci)} sci · ${F.fmtDur(it.t / F.SPEED_SHOWN)}</span>${can ? `<button class="btn" type="button" data-act="tech:${it.id}">Lancer</button>` : `<small>${esc(lab)}</small>`}</div>
        ${st === 'encours' ? `<div class="bar"><i id="rs-bar" style="width:${T.t / it.t * 100}%"></i></div>` : ''}</div>`;
    }).join('')}</div>`).join('');
    // pas d'autre défi possible pour l'instant (début du jeu : tous les défis ouverts sont déjà affichés) : bouton grisé
    const swl = F.defiSwapsLeft(S), noAlt = !F.defiPool(S).length, sw = swl <= 0 || noAlt;
    const swTip = swl <= 0 ? 'Plus de changement aujourd’hui : reviens demain.' : noAlt ? 'Aucun autre défi pour l’instant : d’autres s’ouvriront avec le pas de tir et les mondes.' : `Remplacer ce défi par un autre (encore ${swl} aujourd’hui).`;
    const defis = S.defis.list.map(id => { const d = F.DEFI[id]; return `<li><div><b>${esc(d.n)}</b><p>${esc(d.d)}</p><small class="sci">+${d.sci} science · ${Object.entries(d.gain).map(([k, n]) => `+${n} ${esc(F.RES[k].n.toLowerCase())}`).join(' · ')}</small></div>
      <span class="tipw" data-tip="${esc(swTip)}"><button class="btn g" type="button" data-act="defi-swap:${id}" ${sw ? 'disabled' : ''} aria-label="Changer ce défi. ${esc(swTip)}">Changer</button></span></li>`; }).join('');
    return `<div class="bp-head"><div><h2>Recherche</h2><div class="sub">Science disponible : <b class="sci" id="rs-sci">${fr(S.science || 0)}</b> · la science se gagne en vol et avec les défis</div></div><button class="btn g" type="button" data-act="m-close">Fermer</button></div>
      ${cur ? `<p class="note">En cours : <b>${esc(cur.n)}</b>, encore <span id="rs-left">${F.fmtDur(Math.max(0, cur.t - T.t) / F.SPEED_SHOWN)}</span>. Elle continue jeu fermé. <button class="btn g" type="button" data-act="tech-cancel">Annuler (science rendue)</button></p>` : ''}
      <div class="rs-tree">${tree}</div>
      <h3 class="rs-h">Défis de vol</h3>
      <p class="note">Trois défis à la fois. Réussis-en un pendant un vol : la science et les matériaux arrivent tout de suite, et un nouveau défi le remplace. Tu peux changer un défi <b>${F.DEFI_SWAP_DAY} fois par jour</b> : ${sw ? 'plus de changement aujourd’hui, reviens demain.' : `encore ${swl} aujourd’hui.`}</p>
      ${S.defis.list.length ? `<ul class="rs-defis">${defis}</ul>` : '<p class="note">Aucun défi pour l\'instant : il faut d\'abord une fusée et un premier vol.</p>'}
      <p class="note">Défis réussis : ${fr(S.stats.defis || 0)}.</p>`;
  };
  /* ---------- Chaînes de production ---------- */
  UI.chainsHTML = S => {
    const has = t => F.count(S, t) > 0;
    const step = (label, ok, where) => `<div class="ch-step${ok ? ' ok' : ''}"><b>${esc(label)}</b>${where ? `<small>${esc(where)}</small>` : ''}</div>`;
    const res = (k) => `<div class="ch-res"><span class="sw" style="background:${F.RES[k].c}"></span>${esc(F.RES[k].n)}<small>${fr(S.silos[k])}</small></div>`;
    const arrow = '<i class="ch-ar">→</i>';
    const fond = r => S.grid.some(c => c.m && c.m.type === 'fonderie' && c.m.rec === r);
    const row = (title, parts) => `<h3 class="ch-t">${esc(title)}</h3><div class="ch-row">${parts.join(arrow)}</div>`;
    return `<h2>Chaînes de production</h2>
      <p class="note">Chaque machine se pose en cliquant une <b>galerie creusée</b> dans la coupe. Sur une veine (marque colorée) : <b>foreuse</b> ou <b>pompe</b>. Dans une galerie sans veine (marque orange <b>+ LIBRE</b>) : <b>fonderie, presse, tréfilerie, atelier, raffinerie, radiateur</b>. Les cases vertes sont déjà construites.</p>
      ${row('Tôles', [step('Foreuse', has('foreuse') && S.grid.some(c => c.m && c.m.type === 'foreuse' && c.v === 'fer'), 'sur une veine de fer'), res('fer'), step('Fonderie · recette Fer', fond('fer'), 'galerie libre'), res('lfer'), step('Presse', has('presse'), 'galerie libre'), res('tole')])}
      ${row('Fils', [step('Foreuse', S.grid.some(c => c.m && c.m.type === 'foreuse' && c.v === 'cuivre'), 'veine de cuivre, vers −30 / −40 m'), res('cuivre'), step('Fonderie · recette Cuivre', fond('cuivre'), 'galerie libre'), res('lcuivre'), step('Tréfilerie', has('trefilerie'), 'galerie libre'), res('fil')])}
      ${row('Pièces de fusée', [res('tole'), res('fil'), step('Atelier de pièces', has('atelier'), 'galerie libre'), step('Hangar', S.hangar, 'épave de l\'Aube, surface')])}
      ${row('Ergol (kérolox)', [step('Foreuse', S.grid.some(c => c.m && c.m.type === 'foreuse' && c.v === 'carbone'), 'veine de carbone, −55 m'), res('carbone'), step('Pompe', has('pompe'), 'nappe d\'eau, −70 m'), res('eau'), step('Raffinerie', has('raffinerie'), 'galerie libre'), res('ergol')])}
      ${row('Titane (Opaline)', [step('Fusée + kit extracteur', S.worlds.opaline.landed > 0, 'atterrissage sur Opaline'), step('Extracteurs', S.worlds.opaline.ext.length > 0, `${S.worlds.opaline.ext.length} / ${F.OPALINE.extMax}`), step('Navettes', S.quai, 'toutes les 4 min'), step('Quai d\'arrivée', S.quai, 'au-dessus des silos'), res('titane')])}
      ${F.worldOpen(S, 'ocre') ? row('Glace (Ocre, Givre)', [step('Atterrir sur Ocre', S.worlds.ocre.landed > 0, 'couloir d\'astéroïdes'), step('Extracteurs', (S.worlds.ocre.ext.length + S.worlds.givre.ext.length) > 0, `Ocre ${S.worlds.ocre.ext.length} · Givre ${S.worlds.givre.ext.length}`), step('Quai d\'arrivée', S.quai, 'navettes'), res('glace')]) : ''}
      ${S.worlds.ocre.landed ? row('Méthalox', [res('carbone'), res('glace'), step('Réacteur Sabatier', has('sabatier'), 'galerie libre · 1 carbone + 2 glace'), res('methalox'), step('Méthane-R', S.worlds.ocre.landed > 0, 'moteur de l\'atelier')]) : ''}
      ${F.worldOpen(S, 'brasier') ? row('Soufre (Brasier)', [step('Atterrir sur Brasier', S.worlds.brasier.landed > 0, 'fenêtre serrée, coque < 1 000 °C'), step('Extracteurs', S.worlds.brasier.ext.length > 0, `${S.worlds.brasier.ext.length} / ${F.CONQ.brasier.extMax}`), step('Quai d’arrivée', S.quai, 'navettes'), res('soufre'), step('Bouclier · échangeur', S.worlds.brasier.landed > 0, 'atelier · roche chaude −90 m')]) : ''}
      ${S.worlds.brasier.landed ? row('Chaleur (−90 m)', [step('Veine de roche chaude', S.grid.some(c => c.dug && c.v === 'chaleur'), 'creuse jusqu’à −90 m'), step('Échangeur géothermique', has('echangeur'), `−25 °C · base +${fr((F.geoBonus(S) - 1) * 100)} %`)]) : ''}
      ${F.worldOpen(S, 'colosse') ? row('Hydrogène (Colosse)', [step('Écope à hydrogène', (S.stats.made.ecope || 0) > 0, 'atelier'), step('Rase-mottes', S.worlds.colosse.landed > 0, 'cuves pleines'), step('Quai d’arrivée', S.quai, 'navettes'), res('hydrogene'), step('L’Arche', F.archeBuilt(S), `${F.archeGot(S)} / ${F.archeNeed()} modules · cuves ${fr(S.arche.fuel || 0)} / ${fr(F.ARCHE.fuel)}`)]) : ''}
      ${F.PAL_IDS.map(p => { const ms = F.PAL_MACH.filter(t => F.MACH[t].pal === p), ore = F.VEINS_TIER.filter(([, t]) => F.VEIN[t].pal === p); if (!F.palOpen(S, p)) return `<h3 class="ch-t pal-off">Palier ${F.MK(p)} · ${esc(F.PAL[p].nom)}</h3><p class="note pal-off">${ore.map(([r, t]) => `${esc(F.VEIN[t].n)} (${F.LAYERS[r].d} m)`).join(' et ')} → ${ms.map(t => esc(F.MACH[t].n)).join(', ')} → <b>${esc(F.RES[F.PAL[p].mat].n)}</b>. ${esc(F.palMsg(p))}</p>`; return row(`Palier ${F.MK(p)} · ${F.RES[F.PAL[p].mat].n}`, [...ore.map(([r, t]) => step('Foreuse', S.grid.some(c => c.m && c.m.type === 'foreuse' && c.v === t), `${F.VEIN[t].n.toLowerCase()}, ${F.LAYERS[r].d} m`)), ...ms.map(t => step(F.MACH[t].n, has(t), F.MACH[t].d)), res(F.PAL[p].mat)]); }).join('')}
      ${row('Refroidir', [step('Pompe', has('pompe'), 'nappe d\'eau, −70 m'), res('eau'), step('Refroidisseur à eau', has('refroidisseur'), 'galerie libre · −35 °C')])}
      <p class="note" style="margin-top:12px">Les ressources remontent par le <b>monte-charge</b> jusqu'aux <b>silos</b>, puis le <b>chantier du pas de tir</b> s'y sert.</p>
      <button class="btn" type="button" data-act="m-close">Fermer</button>`;
  };
  UI.liveHud = S => {
    const st = $('hm-st'), pb = $('hm-pb'), x = $('hm-x');
    if (!st) return;
    if (S.mis) { st.textContent = `${F.misLabel(S.mis)} · ${F.fmtDur((S.mis.dur - S.mis.t) / (S.mis.x2 ? 2 : 1) / F.SPEED_SHOWN)}${S.mis.x2 ? ' · ×2' : ''}`; pb.style.width = (S.mis.t / S.mis.dur * 100) + '%'; x.hidden = false; }
    else { st.textContent = 'Disponible'; pb.style.width = '0'; x.hidden = true; }
    const dd = $('hm-d'); if (dd) dd.hidden = !F.clicPossible(S);
    const fl = $('hm-file');
    if (fl) { // la liste d'ordres : redessinée seulement quand elle change (sinon les clics se perdent)
      const f = S.file || [], sig = f.map(o => o.type + o.r + ',' + o.c).join('|');
      if (fl.dataset.sig !== sig) { fl.dataset.sig = sig; fl.hidden = !f.length; fl.innerHTML = f.length ? `<small>ENSUITE</small>${f.map((o, i) => `<button type="button" class="fo" data-act="file-x:${i}" title="Retirer cet ordre${o.paid ? ' (matériaux rendus)' : ''}">${i + 1}. ${esc(F.misLabel(o))} <i>✕</i></button>`).join('')}` : ''; }
    }
    const sn = $('hsci-n'); if (sn) { sn.textContent = fr(S.science || 0); $('hsci-l').textContent = S.tech.cur ? 'RECHERCHE' : 'SCIENCE'; $('hsci-p').style.width = (S.tech.cur ? S.tech.t / F.TECH[S.tech.cur].t * 100 : 0) + '%'; }
  };
  // retours de test 7 : Muski ne parle que quand il répond à une action. Pas de voix pour les phrases spontanées (quiet), ni derrière les écrans de fin.
  UI.finOn = () => !!(document.getElementById('fin-rv') || document.getElementById('fin-ou'));
  UI.setSay = (t, voice, quiet) => { const changed = t !== UI.say; UI.say = t; const e = $('say'); if (e) e.textContent = t; if (changed && t && !quiet && !UI.finOn() && !/^Scénario de test/.test(t) && F.Sfx.babble) { F.Sfx.babble(t, voice, 3); F.talkFx('.say'); } };

  /* ---------- Fiches ---------- */
  UI.select = (S, sel) => { UI.sel = sel; UI.drawPane(S); F.redraw && F.redraw(); };
  const busy = S => !S.mis ? '' : F.fileOuverte(S) ? `<p class="note">Muski est occupé : ${esc(F.misLabel(S.mis))}. Ce que tu lui demandes ici va dans <b>sa liste</b> (${(S.file || []).length} / ${F.FILE_MAX}) : il l’enchaînera tout seul.</p>` : `<p class="note warn">Muski est occupé et sa liste est pleine (${F.FILE_MAX} / ${F.FILE_MAX}). Attends qu’il avance, ou retire un ordre sous son nom, en haut.</p>`;
  // Muski occupé : le bouton ajoute l'ordre à sa liste (« + »), tant qu'il reste de la place
  const misBtn = (S, act, label, sec, extra = '') => `<button class="btn" type="button" data-act="${act}" ${!F.fileOuverte(S) || extra === 'off' ? 'disabled' : ''}${S.mis ? ' title="Ajouter à la liste de Muski"' : ''}>${S.mis ? '+ ' : ''}${esc(label)} · ${F.fmtDur(sec * F.misMul(S) / F.SPEED_SHOWN)}</button>`;

  UI.paneHTML = (S, sel) => {
    switch (sel.k) {
      case 'cell': return paneCell(S, F.cell(S, sel.r, sel.c));
      case 'epave': return paneEpave(S);
      case 'silo': return paneSilos(S);
      case 'lift': return paneLift(S);
      case 'hangar': return paneHangar(S);
      case 'rocket': return paneRocket(S);
      case 'seg': return paneSeg(S, +sel.i);
      case 'quai': return paneQuai(S);
      case 'arche': return paneArche(S);
      case 'world': { const w = F.WORLDS.find(x => x.id === sel.id); if (F.CONQ[w.id]) return paneConq(S, w); return `<h2>${esc(w.n)}</h2><div class="sub">${esc(w.d)}</div><p>Ce que sa conquête débloquera : <b>${esc(w.gain)}</b>.</p><p class="note">Ce voyage arrive avec un prochain jalon.</p>`; }
      case 'journal': return `<h2>Rapports de Muski</h2><div class="sub">${S.log.length} message${S.log.length > 1 ? 's' : ''}</div>${S.log.length ? `<ul class="log">${S.log.map(l => `<li><time>${new Date(l.t).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</time>${esc(l.m)}</li>`).join('')}</ul>` : '<p class="note">Rien pour l\'instant.</p>'}`;
    }
    return '';
  };
  function paneCell(S, c) {
    const L = F.LAYERS[c.r];
    const head = (t) => `<h2>${esc(t)}</h2><div class="sub">${L.d} m · ${esc(L.n)} · <span id="pn-temp">${fr(S.T[c.r])} °C</span></div>`;
    const V = c.v ? F.VEIN[c.v] : null;
    if (c.c === 0) return paneLift(S, c.r);
    if (!c.dug) {
      let h = head('Roche');
      h += c.seen && V ? `<p>Veine de <b style="color:${V.c}">${esc(V.n.toLowerCase())}</b> repérée ici.${F.veinLock(S, c.v) ? ` <span class="note">${esc(F.veinLock(S, c.v))}</span>` : ''}</p>` : F.isSurveyed(S, c) ? `<p class="note">Roche sondée${c.c === 1 ? ' (on l’entend depuis l’échelle)' : ''} : pas de veine ici. Une fois creusée, ce sera une galerie libre pour une machine.</p>` : '<p class="note">Roche non sondée. Sonde depuis une galerie proche pour voir les veines.</p>';
      if (F.prevues(S).includes(c)) h += `<p class="note">Muski va creuser ici : c’est ${S.mis && S.mis.r === c.r && S.mis.c === c.c ? 'sa mission en cours' : 'dans sa liste'}.</p>`;
      else if (F.canDig(S, c) || (S.mis && F.avecPrevu(S, () => F.canDig(S, c)))) h += busy(S) + `<div class="acts">${misBtn(S, 'dig', 'Envoyer Muski creuser', F.misDur('creuser', c))}</div><p class="note" style="margin-top:8px">Plus on descend, plus c'est long à creuser, et plus il fait chaud.</p>`;
      else if (F.layerLock(S, c.r)) h += `<p class="note warn">Couche barrée. ${esc(F.layerLock(S, c.r))}</p>`;
      else h += `<p class="note">${!F.etageOuvert(S, c.r) ? `Étage fermé. Descends d’abord le <b>monte-charge</b> à ${L.d} m : clique-le, à gauche.` : !F.isSurveyed(S, c) ? 'Roche pas encore sondée : Muski ne sait pas ce qu’il y a derrière. Sonde depuis une galerie à 2 cases ou moins, puis tu pourras creuser ici.' : 'Il faut une galerie voisine pour creuser ici.'}</p>`;
      return h;
    }
    if (c.c === 0) return head('Puits du monte-charge') + `<p>Le monte-charge remonte le minerai et l'eau vers les silos de la surface : ${fr(F.liftRate(S) * 60)} objets par minute.</p><p class="note">On ne pose pas de machine dans le puits. Creuse une galerie à côté (clique une case de roche voisine), puis installe la machine dans cette galerie.</p>${busy(S)}<p class="note">On ne sonde pas depuis l’échelle : le monte-charge fait trop de bruit. Sonde depuis une galerie.</p>`;
    if (!c.m) {
      let h = head('Galerie' + (V ? ' · veine de ' + V.n.toLowerCase() : ' vide'));
      let opts = [];
      if (!V) {
        opts = F.FREE_BUILD.filter(t => !F.machLocked(S, t));
        h += `<p>Galerie libre : choisis une machine à installer ici. Le minerai devient <b>lingot</b> à la fonderie, puis <b>tôle</b> à la presse.</p>`;
      } else if (F.veinLock(S, c.v) && V.pal) h += `<p>Cette veine de <b style="color:${V.c}">${esc(V.n.toLowerCase())}</b> servira plus tard, pour les fusées ${F.MK(V.pal)}.</p><p class="note">Termine ${esc(F.CHANTIER[F.PAL[V.pal].seg - 1].le)} du pas de tir pour pouvoir l’exploiter. Ta galerie reste ouverte en attendant.</p>`;
      else if (F.veinLock(S, c.v)) h += `<p class="note">${esc(F.veinLock(S, c.v))}</p>`;
      else if (V.mach) { opts = [V.mach]; h += `<p class="note">Sur la roche chaude, on pose un échangeur géothermique : il refroidit la couche et accélère toute la base.</p>`; }
      else {
        opts = [c.v === 'eau' ? 'pompe' : 'foreuse'];
        h += `<p class="note">Sur une veine, seule une ${c.v === 'eau' ? 'pompe' : 'foreuse'} peut être posée. Les fonderies, presses et tréfileries vont dans une galerie <b class="warn">+ LIBRE</b> (sans veine).</p>`;
      }
      h += busy(S);
      const missing = opts.length && !opts.some(t => F.has(S, F.costOf(S, F.MACH[t])));
      const fouilling = S.mis && S.mis.type === 'fouille';
      if (missing && !fouilling && !S.stats.fouilles && S.epave > 0) h += `<div class="opt" style="border-color:var(--am)"><b class="warn">Il te manque des matériaux</b><p>Les premières machines se paient en <b>ferraille</b>. Envoie Muski fouiller l'épave de Muski-1, à la surface : chaque fouille rapporte surtout de la ferraille.</p><button class="btn" type="button" data-act="goto-epave">Aller à l'épave</button></div>`;
      else if (missing && fouilling) h += `<p class="note">Muski rapporte de la ferraille de l'épave : les machines se débloqueront à son retour.</p>`;
      opts.forEach(t => {
        const d = F.MACH[t], cost = F.costOf(S, d), lock = t === 'atelier' && !S.hangar, ok = F.has(S, cost) && !lock;
        const rk = F.defRec(t, UI.rec);
        const recs = d.recipes ? `<div class="tabs${t === 'atelier' ? ' grid' : ''}" role="group" aria-label="Recette">${Object.entries(d.recipes).filter(([k]) => !F.PARTS[k] || !F.partLocked(S, k)).map(([k, r]) => `<button type="button" data-act="pick:${t}:${k}" aria-pressed="${rk === k}">${esc(t === 'atelier' ? r.n.replace('Moteur ', '').replace('Réservoir ', 'Rés. ') : r.n)}</button>`).join('')}</div>` : '';
        const out = t === 'foreuse' ? `${fr(60 / d.t)} ${F.RES[V.out].n.toLowerCase()} /min` : d.always ? '' : t === 'atelier' ? `Pièce choisie au départ : ${d.recipes[rk].n.toLowerCase()}, ${F.fmtDur(d.recipes[rk].t / F.SPEED_SHOWN)} et ${costHTML(S, d.recipes[rk].in)} par pièce ; tu pourras changer de pièce ensuite` : Object.entries(d.recipes ? d.recipes[rk].out : d.out || {}).map(([k, n]) => `${fr(60 / d.t * n)} ${F.RES[k].n.toLowerCase()} /min`).join(', ');
        h += `<div class="opt"><b>${esc(d.n)}</b><p>${esc(d.d)}${out ? ' ' + (t === 'atelier' ? out : esc(out)) + '.' : ''} ${d.heat > 0 ? `Chauffe +${d.heat} °C.` : `Refroidit sa couche de ${-d.heat} °C.`}</p>${recs}
          <div class="row"><span>${d.cost.length > 1 && cost !== d.cost[0] ? '<span class="note">ou </span>' : ''}${costHTML(S, cost)}</span>
          <button class="btn" type="button" data-act="build:${t}" ${!F.fileOuverte(S) || !ok ? 'disabled' : ''}>${ok ? `${S.mis ? '+ ' : ''}Installer · ${F.fmtDur(F.MIS.installer.t / F.SPEED_SHOWN)}` : lock ? 'Hangar à dégager' : 'Pas assez de matériaux'}</button></div>${lock ? '<p class="note warn" style="margin:6px 0 0">Les pièces se rangent dans le hangar : fais d\'abord dégager l\'épave de l\'Aube (surface, après le Socle).</p>' : ''}</div>`;
      });
      if (!V) h += F.PAL_IDS.filter(p => !F.palOpen(S, p)).map(p => `<div class="opt pal-off"><b>${F.MK(p)} · ${esc(F.PAL[p].nom)}</b><p>${F.PAL_MACH.filter(t => F.MACH[t].pal === p).map(t => esc(F.MACH[t].n)).join(', ')}.</p><p class="note">${esc(F.palMsg(p))}</p></div>`).join('');
      h += sonderBlock(S);
      return h;
    }
    const m = c.m, d = F.MACH[m.type];
    let h = head(d.n + (d.recipes ? ' · ' + (m.type === 'atelier' ? d.recipes[m.rec].n : d.recipes[m.rec].n.toLowerCase()) : ''));
    h += `<p id="pn-state"></p>`;
    const isAt = m.type === 'atelier';
    if (d.recipes) h += `${isAt ? '<p class="note">Pièce fabriquée en boucle (changer rend les matériaux de la pièce en cours). Le chiffre indique le stock au hangar.</p>' : ''}<div class="tabs${isAt ? ' grid' : ''}" role="group" aria-label="Recette">${Object.entries(d.recipes).filter(([k]) => !F.PARTS[k] || !F.partLocked(S, k)).map(([k, r]) => `<button type="button" data-act="rec:${k}" aria-pressed="${m.rec === k}">${esc(isAt ? r.n.replace('Moteur ', '').replace('Réservoir ', 'Rés. ') : r.n)}${isAt ? ` <small>${S.parts[k] || 0}</small>` : ''}</button>`).join('')}</div>`;
    if (isAt) {
      const r = d.recipes[m.rec], pt = F.PARTS[m.rec];
      h += `<p class="note">${esc(pt.d)}</p><dl class="kv"><dt>Coût</dt><dd>${costHTML(S, r.in)}</dd><dt>Durée</dt><dd>${F.fmtDur(r.t / F.SPEED_SHOWN)}</dd><dt>Au hangar</dt><dd>${S.parts[m.rec] || 0} / ${F.partCap(S)}</dd><dt>Avancement</dt><dd id="pn-prog"></dd><dt>Vitesse</dt><dd id="pn-speed"></dd><dt>Usure</dt><dd id="pn-wear"></dd><dt>Chaleur</dt><dd>+${d.heat} °C</dd></dl>`;
      h += lvBlock(S, m);
      h += `<p class="note">L'atelier s'arrête quand le hangar a ${F.partCap(S)} pièces de cette sorte.</p>`;
      h += busy(S) + `<div class="acts">${pauseBtn(S, m)}${misBtn(S, 'repair', 'Réparer', F.MIS.reparer.t, m.wear < 1 ? 'off' : '')}${misBtn(S, 'dismantle', 'Démonter', F.MIS.demonter.t).replace('class="btn"', 'class="btn g"')}</div>`;
      h += F.PAL_IDS.filter(p => !F.palOpen(S, p)).map(p => `<p class="note pal-off">Plaque ${F.MK(p).slice(3)} · ${F.PAL_PARTS.filter(k => F.PARTS[k].pal === p).map(k => esc(F.PARTS[k].n)).join(', ')}. ${esc(F.palMsg(p))}</p>`).join(''); // pièces à venir, tout en bas
      return h + (c.c > 0 ? sonderBlock(S) : "");
    }
    const inp = F.machIn(m), out = m.type === 'foreuse' ? { [V.out]: 1 } : (d.recipes ? d.recipes[m.rec].out : d.out || {});
    const rate = o => Object.entries(o).map(([k, n]) => `${fr(60 / d.t * n * F.lvMul(m), 1)} ${F.RES[k].n.toLowerCase()}`).join(', ') || '—';
    h += `<dl class="kv">${d.always ? '' : `<dt>Consomme</dt><dd>${rate(inp)} /min</dd><dt>Produit</dt><dd>${rate(out)} /min</dd><dt>Vitesse</dt><dd id="pn-speed"></dd><dt>Usure</dt><dd id="pn-wear"></dd>`}<dt>Chaleur</dt><dd>${d.heat > 0 ? '+' : ''}${fr(d.heat * F.lvMul(m), 1)} °C</dd></dl>`;
    h += lvBlock(S, m);
    h += `<p class="note">Au-dessus de 55 °C la couche tourne à 50 % et s'use deux fois plus vite ; au-dessus de 75 °C, à 25 %.</p>`;
    h += busy(S) + `<div class="acts">${pauseBtn(S, m)}${d.always ? '' : misBtn(S, 'repair', 'Réparer', F.MIS.reparer.t, m.wear < 1 ? 'off' : '')}${misBtn(S, 'dismantle', 'Démonter', F.MIS.demonter.t).replace('class="btn"', 'class="btn g"')}</div>`;
    return h + (c.c > 0 ? sonderBlock(S) : "");
  }
  function lvBlock(S, m) {
    const d = F.MACH[m.type]; if (d.always) return '';
    const lv = m.lv || 1, cost = F.lvCost(m);
    const pips = [1, 2, 3].map(i => `<i class="lvp${i <= lv ? ' on' : ''}"></i>`).join('');
    return `<div class="opt lvb"><div class="row"><b>Niveau ${lv} / ${F.LV_MAX}</b><span class="lvpips">${pips}</span></div><p>Cadence ${Math.round(F.lvMul(m) * 100)} %${cost ? ` → ${Math.round(F.LV[lv] * 100)} % au niveau ${lv + 1}. La chaleur et l'usure suivent la cadence.` : '. Niveau maximum.'}</p>${cost ? `<div class="row"><span>${costHTML(S, cost)}</span>${misBtn(S, 'lvup', 'Améliorer', F.MIS.ameliorer.t, F.has(S, cost) ? '' : 'off')}</div>` : ''}</div>`;
  }
  function paneEpave(S) {
    const debris = F.scrapBlocked(S) ? `<div class="opt"><b>Débris autour</b><p>Sans foreuse ni fonderie, Muski peut ratisser les débris de l’atterrissage : 30 ferraille.</p><div class="row"><span></span>${misBtn(S, 'fouille', 'Ramasser les débris', F.MIS.fouille.t)}</div></div>` : '';
    if (S.autel) {
      // test V1 : l'autel montre la production de chaque sorte de machine, dans la couleur de ce qu'elle fabrique
      const P = F.prodParMachine(S), L = F.autelL(S), max = F.autelMax(S), libre = max - L.length;
      const types = Object.keys(F.MACH).filter(t => P[t] || L.includes(t)), absents = Object.keys(F.MACH).filter(t => !P[t] && !L.includes(t) && !F.machLocked(S, t));
      const debit = v => (v >= 9.95 ? fr(Math.round(v)) : fr(Math.round(v * 10) / 10, v % 1 ? 1 : 0));
      const rows = types.map(t => {
        const p = P[t] || { n: 0, off: 0, wait: 0, out: {}, nb: {} }, d = F.MACH[t], ben = L.includes(t), ks = Object.keys(p.out), c0 = ks.length && F.RES[ks[0]] ? F.RES[ks[0]].c : t === 'radiateur' ? '#5cc8f0' : t === 'echangeur' ? '#ff6b35' : '#ffb547';
        const chips = ks.map(k => { const R = F.RES[k]; return R ? `<span class="ab-chip" tabindex="0" style="--c:${R.c}" data-prod="${t}:${k}">${debit(p.out[k])}/m</span>` : `<span class="ab-chip" tabindex="0" style="--c:#ffb547" data-prod="${t}:${k}">${debit(p.out[k] * 60)}/h</span>`; }).join('');
        const fixe = t === 'radiateur' || (t === 'refroidisseur' && p.n > p.wait + p.off) ? `<span class="ab-chip" style="--c:#5cc8f0">refroidit</span>` : t === 'echangeur' ? `<span class="ab-chip" style="--c:#ff6b35">+${Math.round((F.geoBonus(S) - 1) * 100)} % partout</span>` : '';
        const arret = p.off ? `${p.off} en pause` : p.wait ? `${p.wait} en attente` : '';
        return `<li class="${ben ? 'ben' : ''}" style="--c:${c0}"><div class="ab-l"><b>${esc(d.n)}</b><em>×${p.n}</em>${arret ? `<small class="warn">${arret}</small>` : ''}</div><div class="ab-d"><div class="ab-chips">${chips || fixe || '<span class="note">à l’arrêt</span>'}</div>${d.always ? '' : `<button type="button" class="ab-ben" data-act="autel-b:${t}" aria-pressed="${ben}" aria-label="${ben ? 'Retirer la bénédiction' : 'Bénir'} : ${esc(d.n)}">${ben ? '✦ +5 %' : 'Bénir'}</button>`}</div></li>`;
      }).join('');
      return `<h2>Autel de Muski-1</h2><div class="sub">Surface · là où tout a commencé</div>
        <div class="tablet-mini">${F.TABLET_TXT.map(esc).join('<br>')}</div>
        <div class="ab-slots"><span class="ab-st" aria-hidden="true">${Array.from({ length: 1 + F.CONQ_IDS.length }, (_, i) => `<i class="${i < L.length ? 'on' : i < max ? 'lib' : ''}">✦</i>`).join('')}</span><p><b>${L.length} / ${max} bénédiction${max > 1 ? 's' : ''}</b>${libre > 0 ? ` · <span class="good">${libre} à placer</span>` : ''}<br><span class="note">+5 % de vitesse pour une sorte de machine. Une de plus à chaque nouvelle planète.</span></p></div>
        ${rows ? `<ul class="ab-list">${rows}</ul><p class="note">Production par minute quand la machine tourne. Passe la souris sur un chiffre pour le détail.</p>` : '<p class="note">Aucune machine pour l’instant. L’autel attend.</p>'}
        ${absents.length ? `<p class="note">Pas encore installées : ${absents.map(t => F.MACH[t].n.toLowerCase()).join(', ')}.</p>` : ''}
        ${busy(S)}${debris}`;
    }
    let h = `<h2>Épave de Muski-1</h2><div class="sub">Ta fusée · surface</div>`;
    if (S.epave > 0) {
      h += `<p>Il reste <b>${S.epave}</b> débris récupérables dans l'épave. Chaque fouille en rapporte ${F.FOUILLE} : surtout de la ferraille, avec un peu de minerai, de lingots et de carbone. Si un silo est plein, Muski prend autre chose.</p>`;
      if (S.tablette) h += `<p class="note warn">La tablette de −20 m parle d’un autel. Mais d’abord, il faut finir de fouiller l’épave.</p>`;
      return h + `${busy(S)}<div class="acts">${misBtn(S, 'fouille', 'Envoyer Muski fouiller', F.MIS.fouille.t)}</div>`;
    }
    h += `<p>Il ne reste plus rien à récupérer. Le fer viendra des galeries.</p>`;
    if (S.tablette) h += `<div class="opt"><b>Construire l’autel</b><p>La tablette trouvée à −20 m le demande : un autel ici, à la place de Muski-1. Il tiendra les comptes de la production et bénira une sorte de machine (+5 % de vitesse), puis une de plus à chaque nouvelle planète.</p><div class="row"><span>${costHTML(S, F.AUTEL_COST)}</span>${misBtn(S, 'autel', 'Construire', F.MIS.autel.t, F.has(S, F.AUTEL_COST) ? '' : 'off')}</div></div>`;
    else h += `<p class="note">Muski a l’impression qu’on n’en a pas fini avec cette carcasse. Quelque chose, plus bas, attend d’être trouvé.</p>`;
    return h + busy(S) + debris;
  }
  function tabletSVG() {
    return `<svg viewBox="0 0 220 150" class="tablet" aria-hidden="true"><path d="M20 140L14 30Q14 8 40 6H180Q206 8 206 30L200 140z" fill="#5a5146" stroke="#2b241c" stroke-width="3"/><path d="M30 130L26 34Q26 18 44 17H176Q194 18 194 34L190 130z" fill="none" stroke="#3d362d" stroke-width="2"/>
      <g fill="none" stroke="#ffb547" stroke-width="2" opacity=".85"><path d="M110 34l-10 26h20z"/><path d="M100 60l-8 12M120 60l8 12"/><circle cx="110" cy="48" r="3"/></g>
      ${F.TABLET_TXT.map((t, i) => `<text x="110" y="${92 + i * 12}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.5" letter-spacing="1.5" fill="#e8dcc0" opacity=".8">${esc(t)}</text>`).join('')}
      <path d="M150 20l8 14l-5 8" stroke="#2b241c" stroke-width="1.5" fill="none"/></svg>`;
  }
  UI.tabletHTML = S => `<h2>Une tablette de pierre</h2><div class="sub">Trouvée à −20 m</div>${tabletSVG()}
    <p>Muski la retourne dans ses pinces. Une fusée gravée, et quatre lignes en vieux caractères de l’Aube.</p>
    <p class="say-q">« ${S.epave > 0 ? 'Un autel, murmure-t-elle ? Juste là où le cosmos nous lâche… Muski-1 veille-t-il dans le noir ? Achevons ce passage et fouillons l’épave !' : 'Elle parle d’un autel, à l’endroit où l’on tombe. L’épave de Muski-1 est vide : on peut construire l’autel à sa place. Clique l’épave.'} »</p>
    <div class="acts"><button class="btn" type="button" data-act="m-close">Compris</button></div>`;
  function pauseBtn(S, m) {
    const inp = F.machIn(m), garde = m.type !== 'atelier' && Object.keys(inp).some(k => F.reserveDe(S, k) > 0);
    return `<button class="btn${m.off ? '' : ' g'}" type="button" data-act="pause">${m.off ? 'Reprendre' : 'Mettre en pause'}</button>`
      + (garde ? `<button class="btn g" type="button" data-act="reserve" title="Par défaut, les machines laissent un peu de chaque matière utile dans les silos (100 au plus) pour que tes constructions restent payables.">${m.noRes ? 'Garder la réserve' : 'Utiliser la réserve'}</button>` : '');
  }
  function sonderBlock(S) {
    return `<div class="opt" style="margin-top:12px"><b>Sonder les alentours</b><p>La roche cache ses veines. Muski écoute le sol sur 2 cases autour de cette galerie, et les veines apparaissent en pointillés de couleur (fer, cuivre, carbone, eau). Ensuite tu sais où creuser, au lieu de creuser au hasard.</p>
      <div class="row"><span class="note">Ne coûte rien, seulement du temps.</span>${misBtn(S, 'sonder', 'Sonder', F.MIS.sonder.t).replace('class="btn"', 'class="btn g"')}</div></div>`;
  }
  /* ---------- Hangar et fusée ---------- */
  const PH = { montage: 'Montage', remplissage: 'Remplissage', pret: 'Prête au lancement' };
  const NAVW = { fenetre: 'fenêtre de tir', couloir: 'couloir d\'astéroïdes', anneaux: 'traversée des anneaux de Colosse', tempete: 'tempête solaire', amarrage: 'amarrage à l’Arche' };
  function rocketBlock(S) {
    const R = S.rocket;
    if (!R) return '';
    const rate = F.FILL_RATE * (S.chantier.i >= 6 ? 2 : 1) * (F.tk(S, 'remplir') ? 2 : 1), needM = R.needM || 0, fuelM = R.fuelM || 0;
    const left = R.ph === 'montage' ? R.dur - R.t : R.ph === 'remplissage' ? Math.max(R.need - needM - (R.fuel - fuelM), needM - fuelM) / rate : 0;
    const ok = R.ph === 'pret' && !S.mission;
    const open = F.CONQ_IDS.filter(id => F.worldOpen(S, id));
    return `<div class="opt"><b>Fusée sur le pas de tir</b><p>${R.stack.length} pièces · Δv ${fr(R.dv)} m/s · poussée/poids ${fr(R.twr, 2)}</p>
      <p id="pn-rk" class="${R.ph === 'pret' ? 'good' : ''}">${PH[R.ph]}${R.ph !== 'pret' ? ` · encore ${F.fmtDur(left / F.SPEED_SHOWN)}` : ''}</p>
      ${R.ph === 'remplissage' ? `<p class="note">Ergol : <span id="pn-fuel">${fr(R.fuel)} / ${fr(R.need)}</span> unités${needM ? `, dont ${fr(needM)} de méthalox (silo CH₄) pour les étages à Méthane-R` : ', pris dans le silo d\'ergol'}.${R.waitM ? ' <b class="warn">Le silo de méthalox est vide : il faut un réacteur Sabatier.</b>' : R.wait ? ' <b class="warn">Le silo d\'ergol est vide : la raffinerie ne suit pas.</b>' : ''}</p>` : ''}
      <div class="bar"><i id="pn-rkbar" style="width:${F.rocketProgress(R) * 100}%"></i></div>
      ${S.mission && R.ph === 'pret' ? `<p class="note warn">Une capsule est déjà partie vers ${esc(F.CONQ[S.mission.dest].n)} : un seul voyage à la fois. Pose-la d'abord.</p>` : ''}
      ${F.archeOpen(S) ? archeLaunch(S, R) : ''}
      ${R.ph === 'pret' && F.landWarnTxt(R.stack) ? `<p class="note warn">Muski : « ${esc(F.landWarnTxt(R.stack))} »</p>` : ''}
      ${ok && !R.stack.includes('kit') && !R.stack.includes('ecope') && !F.modOf(R.stack).length && R.dv >= 4500 ? '<p class="note"><b class="warn">Pas de kit extracteur à bord</b> : un monde peut être atteint, mais rien n\'y sera installé.</p>' : ''}
      <div class="acts"><button class="btn" type="button" data-act="launch" ${ok ? '' : 'disabled'}>Lancer · orbite de Garock</button>${open.map(id => `<button class="btn" type="button" data-act="launch:${id}" ${ok ? '' : 'disabled'} title="Conseillé : Δv ≥ ${fr(F.CONQ[id].dvPlan)} m/s">Lancer · ${esc(F.CONQ[id].n)}${R.dv < F.CONQ[id].dvPlan ? ' ⚠' : ''}</button>`).join('')}<button class="btn g" type="button" data-act="hg-scrap">Démonter la fusée</button></div>
      ${R.ph === 'pret' && open.length ? `<p class="note conf">${F.MK(F.rocketClass(R.stack))} · confiance : ${open.map(id => { const c = F.CONF[F.confiance(R, id, F.CONQ[id].dvPlan)], cs = F.conseil(id); return `${esc(F.CONQ[id].n)}${cs > 1 ? ` (conseillé ${F.MK(cs)})` : ''} <b style="color:${c[1]}">● ${c[0]}</b>`; }).join(' · ')}</p>${F.confSay(S, R, open) ? `<p class="note">Muski : « ${esc(F.confSay(S, R, open))} »</p>` : ''}` : ''}
      ${ok && open.some(id => R.dv < F.CONQ[id].dvPlan) ? `<p class="note">⚠ : Δv sous le conseil (${open.filter(id => R.dv < F.CONQ[id].dvPlan).map(id => `${F.CONQ[id].n} ${fr(F.CONQ[id].dvPlan)}`).join(', ')} m/s).</p>` : ''}</div>`;
  }
  /* ---------- L'Arche (J8) ---------- */
  function archeLaunch(S, R) {
    const ms = F.modOf(R.stack), okA = R.ph === 'pret' && F.modsOk(R.stack), A = F.ARCHE, pil = S.arche.piloted || 0, mx = F.modsPerLaunch(R.stack);
    return `<div class="opt" style="border-color:#f2b134"><b>Vers l'Arche</b><p>${ms.length && ms.length <= mx ? `${ms.length > 1 ? 'Modules' : 'Module'} à bord : <b>${ms.map(k => esc(F.PARTS[k].n)).join(' et ')}</b>${mx > 1 ? ' (soute double)' : ''}.` : ms.length ? (mx > 1 ? '<b class="warn">Deux modules au plus</b>, même avec la soute double.' : '<b class="warn">Un seul module par fusée</b> : l’arrimage n’en accepte qu’un (deux avec la soute double du Mk IV).') : 'Pas de module à bord (atelier, après Colosse).'} Conseillé : Δv ≥ ${fr(A.dest.dvPlan)} m/s. Les modules voyagent seuls, plusieurs à la fois, même si une capsule est en route.</p>
      <div class="acts"><button class="btn" type="button" data-act="launch:arche" ${okA ? '' : 'disabled'}>Lancer · l’Arche${R.dv < A.dest.dvPlan ? ' ⚠' : ''}</button>${pil >= A.auto ? `<button class="btn g" type="button" data-act="launch-auto" ${okA ? '' : 'disabled'}>Vol automatique · ${fr(F.autoChance(R) * 100)} % de réussite</button>` : `<span class="note">Vol automatique après ${A.auto} livraisons pilotées (${pil} / ${A.auto}).</span>`}</div></div>`;
  }
  function paneArche(S) {
    const A = F.ARCHE, got = F.archeGot(S), need = F.archeNeed(), built = F.archeBuilt(S), fuel = S.arche.fuel || 0;
    const art = `<svg class="arche-svg" viewBox="-160 -50 290 100" role="img" aria-label="L’Arche">${F.archeArt(S, F.archeOpen(S) || S.fin ? 'live' : 'ghost')}</svg>`;
    if (!F.archeOpen(S) && !S.fin) return `<h2>Signal inconnu</h2><div class="sub">Orbite basse de Colosse · ???</div>${art}
      <p>Une ombre immense tourne autour de Colosse. Elle ne renvoie aucune lumière, seulement un signal faible, toujours le même, depuis très longtemps.</p>
      <p class="note">Muski : « Je connais ce signal. Je ne sais pas d’où. Ça me gratte quelque part dans la mémoire. » · Pour s’en approcher : conquérir Colosse (après Brasier et Givre).</p>`;
    let h = `<h2>L'Arche</h2><div class="sub">Orbite basse de Colosse · ${S.fin ? 'partie rejoindre la Flottille' : 'équipage en sommeil'}</div>${art}`;
    if (!S.fin) h += `<div class="arche-quest"><b>DERNIÈRE QUÊTE</b><p>L’Arche est le vaisseau-monde de l’Aube. Son équipage dort dans les caissons depuis cent quarante ans, en attendant que quelqu’un la répare. Il lui manque soixante modules (dix par monde) et 3 000 hydrogène pour rejoindre la Flottille.</p>
      <p class="note">Muski : « Ce vaisseau sait quelque chose sur moi. Je le sens dans mes boulons. »</p></div>
      <details class="arche-how"><summary>COMMENT LIVRER UN MODULE</summary><ol>
        <li><b>Atelier</b> : fabrique un module (chaque section demande les ressources de son monde, voir le tableau).</li>
        <li><b>Assemblage</b> : un seul module par fusée, avec assez de Δv (conseillé ${fr(A.dest.dvPlan)} m/s).</li>
        <li><b>Pas de tir</b> : « Lancer · l’Arche », puis pilote l’<b>amarrage</b> au port de l’Arche.</li>
        <li>Le module voyage seul jusqu’à l’Arche (${F.fmtDur(A.dest.voyage / F.SPEED_SHOWN)}). Plusieurs peuvent être en route à la fois.</li>
        <li>Après ${A.auto} livraisons pilotées, le <b>vol automatique</b> s’ouvre. L’hydrogène se transfère ici, depuis les silos.</li></ol></details>`;
    if (S.fin) return h + `<p>L'Arche est partie. ${esc(S.fin.choice === 'reste' ? 'Muski est resté sur Garock pour garder le signal.' : 'Muski est parti avec l’équipage.')}</p><p class="note">${esc(F.FIN.gen)}</p><div class="acts"><button class="btn" type="button" data-act="gen-new">Génération ${S.gen + 1}</button></div>`;
    h += `<p>Modules arrimés : <b>${got} / ${need}</b>.</p><div class="bar"><i style="width:${got / need * 100}%"></i></div>
      <table class="silos"><tbody>${A.sec.map(s => { const g = Math.min(s.need, S.arche.got[s.id] || 0); return `<tr><td><span class="sw" style="background:${s.c}"></span>${esc(s.n)} <span class="note">· ${esc(s.w)}</span></td><td class="${g >= s.need ? 'good' : ''}">${g} / ${s.need}</td><td class="note">${S.parts[s.part] || 0} au hangar</td></tr>`; }).join('')}</tbody></table>`;
    if (S.arche.conv.length) h += `<p class="note">En route : ${S.arche.conv.map(c => `${esc(F.PARTS[c.mod].n.replace('Module · ', ''))} (${F.mmss(c.left / F.SPEED_SHOWN)})`).join(', ')}.</p>`;
    h += `<p>Cuves : <b>${fr(fuel)} / ${fr(A.fuel)}</b> hydrogène.</p><div class="bar"><i style="width:${fuel / A.fuel * 100}%"></i></div>`;
    if (fuel < A.fuel) h += `<div class="acts"><button class="btn g" type="button" data-act="arche-fill" ${S.silos.hydrogene >= 1 ? '' : 'disabled'}>Transférer l'hydrogène (${fr(Math.min(S.silos.hydrogene, A.fuel - fuel))})</button></div>`;
    h += `<p class="note">Livraisons pilotées : ${S.arche.piloted || 0}${(S.arche.piloted || 0) < A.auto ? ` / ${A.auto} (ensuite, vol automatique)` : ' · vol automatique débloqué'}.</p>`;
    if (built && fuel >= A.fuel) h += `<div class="opt" style="border-color:var(--am)"><b class="warn">Tout est prêt</b><p>Soixante modules, des cuves pleines, un équipage qui dort depuis cent quarante ans.</p><p class="note">Rien ne presse : tu peux continuer à jouer et revenir ici quand tu veux. Ce bouton termine l’histoire.</p><div class="acts"><button class="btn" type="button" data-act="arche-go">Réveiller l'équipage</button></div></div>`;
    return h;
  }
  UI.finHTML = (S, step) => {
    const Fi = F.FIN;
    const ship = `<svg viewBox="0 0 400 120" class="fin-ship" role="img" aria-label="L'Arche au-dessus de Colosse"><circle cx="330" cy="190" r="140" fill="#8a5a2a"/><circle cx="330" cy="190" r="140" fill="none" stroke="#f2b134" stroke-opacity=".4" stroke-width="4"/>
      <g class="${step === 'wake' ? '' : 'fin-go'}"><g transform="translate(170 58) scale(-.8 .8)">${F.archeArt(S, 'live').replace(/<text x="([\d.]+)"/g, (m, x) => `<text transform="translate(${2 * x} 0) scale(-1 1)" x="${x}"`)}</g></g></svg>`;
    if (step === 'wake') return `<h2>Le réveil</h2>${ship}<p>${esc(Fi.wake)}</p><p><b>Qui rallume le signal ?</b></p>
      <div class="fin-ch"><button class="btn" type="button" data-act="fin-reste"><b>${esc(Fi.reste.n)}</b><small>${esc(Fi.reste.d)}</small></button><button class="btn" type="button" data-act="fin-part"><b>${esc(Fi.part.n)}</b><small>${esc(Fi.part.d)}</small></button></div>`;
    const c = Fi[S.fin.choice];
    return `<h2>${esc(c.n)}</h2>${ship}<p>${esc(c.epi)}</p><p class="note">${esc(Fi.gen)}</p>
      <div class="mlist"><button class="btn" type="button" data-act="gen-new">Commencer la génération ${S.gen + 1}</button><button class="btn g" type="button" data-act="m-close">Rester dans cette partie</button></div>`;
  };
  UI.genConfirmHTML = S => `<h2>Génération ${S.gen + 1} ?</h2><p>La partie actuelle sera remplacée dans ce navigateur par une nouvelle colonie, avec les bonus permanents et l'héritage de Muski. Exporte-la d'abord (menu Partie) si tu veux la garder.</p>
    <div class="mlist"><button class="btn g" type="button" data-act="m-close">Annuler</button><button class="btn" type="button" data-act="gen-go">Commencer</button></div>`;
  /* ---------- Mondes à conquérir et quai d'arrivée ---------- */
  const LANDW = { opaline: 'Gravité faible, pas d\'air : tout se pose au moteur', ocre: 'Air très fin, rafales, zone étroite : parachute puis moteur', givre: 'Gravité minuscule et geysers : on rebondit si on touche fort', brasier: 'Air épais et brûlant : parachute dès 6 km, mais la coque chauffe jusqu’à 1 000 °C', colosse: 'Pas de sol : un rase-mottes près du relief pour remplir les cuves des écopes, puis larguer le module' };
  function paneConq(S, w) {
    const C = F.CONQ[w.id], O = S.worlds[w.id], Mi = S.mission && S.mission.dest === w.id ? S.mission : null, R = F.RES[C.res];
    const rate = O.ext.reduce((a, e) => a + e.q, 0) / C.cycle * 60 * (F.tk(S, 'extmk2') ? 1.3 : 1);
    let h = `<h2>${esc(w.n)}</h2><div class="sub">${esc(w.d)}</div>`;
    if (Mi) h += Mi.left > 0
      ? `<div class="opt"><b>Capsule en route</b><p>Arrivée dans <b id="pn-mis">${F.fmtDur(Mi.left / F.SPEED_SHOWN)}</b>. Le voyage continue même jeu fermé.</p></div>`
      : `<div class="opt" style="border-color:var(--am)"><b class="warn">Capsule en orbite ${esc(F.de(w.n))}</b><p>Elle attend. ${esc(LANDW[w.id])}, en une seule tentative.</p><div class="acts"><button class="btn" type="button" data-act="land">Atterrir sur ${esc(w.n)}</button></div></div>`;
    if (!O.landed) {
      h += `<p>Ressource : <b style="color:${R.c}">${esc(R.n.toLowerCase())}</b>. Ce que sa conquête débloquera : <b>${esc(w.gain)}</b>.</p>`;
      if (!F.worldOpen(S, w.id)) h += `<p class="note warn">Il faut d'abord conquérir ${esc(F.needTxt(S, w.id))}.</p>`;
      else if (!Mi) h += `<p class="note">Le trajet : une fusée${F.conseil(w.id) > 1 ? ` de classe ${F.MK(F.conseil(w.id))} (conseillé)` : ''} d'environ ${fr(C.dvPlan)} m/s de Δv avec ${C.kit ? `une <b>${esc(F.PARTS[C.kit].n.toLowerCase())}</b>` : "un <b>kit extracteur</b>"}, lancée avec « Lancer · ${esc(w.n)} ». En orbite de Garock : ${NAVW[C.nav]} ; ${F.fmtDur(C.voyage / F.SPEED_SHOWN)} de voyage, puis ${C.skim ? "le rase-mottes" : "l’atterrissage"}. ${esc(LANDW[w.id])}.</p>`;
      return h;
    }
    h += `<dl class="kv">${O.mk ? `<dt>Conquis en</dt><dd>${F.MK(O.mk)}</dd>` : ''}<dt>${C.skim ? "Écopes" : "Extracteurs"}</dt><dd>${O.ext.length} / ${C.extMax}${O.ext.length ? ` (${O.ext.map(e => '×' + fr(e.q, 1)).join(' ')})` : ''}</dd><dt>Production</dt><dd>${fr(rate, 1)} ${esc(R.n.toLowerCase())} /min</dd>
      <dt>Stock sur place</dt><dd id="pn-ostock">${fr(O.stock)} / ${fr(C.stockCap)}</dd><dt>Navettes</dt><dd id="pn-onav">${navTxt(S, w.id)}</dd><dt>Une navette</dt><dd>${fr(C.navLoad * (F.tk(S, 'navettes') ? 1.5 : 1))} toutes les ${F.fmtDur(F.navEvery(C) / F.SPEED_SHOWN)}</dd></dl>`;
    if (!S.quai) h += `<p class="note warn">Sans quai d'arrivée, la ${esc(R.n.toLowerCase())} s'entasse là-haut. Construis le quai au-dessus des silos (surface).</p>`.replace('la titane', 'le titane').replace('la soufre', 'le soufre').replace('la hydrogène', 'l’hydrogène');
    if (O.ext.length < C.extMax) h += `<p class="note">${C.skim ? 'Chaque nouvelle fusée avec une écope ajoute une écope. Plus le rase-mottes est propre, plus elle rend (×1,5 pour un rase-mottes parfait).' : 'Chaque nouvelle fusée avec un kit extracteur ajoute un extracteur. Plus la pose est douce, plus il rend (×1,5 pour une pose parfaite).'}</p>`;
    return h;
  }
  const navTxt = (S, id) => {
    const O = S.worlds[id], C = F.CONQ[id];
    if (!S.quai) return 'pas de quai';
    if (O.nav.length) return `${O.nav.length} en vol · arrivée dans ${F.mmss(O.nav[0].left / F.SPEED_SHOWN)}`;
    return O.stock >= 1 ? `départ dans ${F.mmss((F.navEvery(C) - O.navT) / F.SPEED_SHOWN)}` : 'en attente de chargement';
  };
  function paneQuai(S) {
    const got = F.CONQ_IDS.filter(id => S.worlds[id].landed);
    if (S.quai) return `<h2>Quai d'arrivée</h2><div class="sub">Surface · au-dessus des silos</div>
      <p>Les navettes automatiques des mondes conquis s'y posent et versent leur chargement directement dans les silos.</p>
      ${got.length ? `<table class="silos"><tbody>${got.map(id => { const C = F.CONQ[id], R = F.RES[C.res]; return `<tr><td><span class="sw" style="background:${R.c}"></span>${esc(C.n)} · ${esc(R.n.toLowerCase())}</td><td id="pn-onav-${id}">${navTxt(S, id)}</td><td class="note" id="pn-ostock-${id}">${fr(S.worlds[id].stock)} là-haut</td></tr>`; }).join('')}</tbody></table>` : '<p class="note">Aucun monde conquis pour l\'instant.</p>'}`;
    const ok = F.has(S, F.QUAI_COST);
    return `<h2>Quai d'arrivée</h2><div class="sub">À construire · au-dessus des silos</div>
      <p>Une plateforme où se posent les navettes automatiques des mondes conquis. Sans elle, leurs ressources restent là-haut.</p>
      ${busy(S)}<div class="acts"><span>${costHTML(S, F.QUAI_COST)}</span>${misBtn(S, 'quai', 'Construire', F.MIS.quai.t, ok ? '' : 'off')}</div>
      <p class="note" style="margin-top:8px">Les matériaux sont pris au départ, et rendus si tu annules.</p>`;
  }
  function paneHangar(S) {
    if (!S.hangar) {
      const ok = S.chantier.i >= 1;
      return `<h2>Épave de l'Aube</h2><div class="sub">Ancienne expédition · surface</div>
        <p>La coque de l'Expédition Aube, à moitié enterrée. Une fois dégagée, elle deviendra le <b>hangar d'assemblage</b> de tes fusées.</p>
        ${ok ? '' : '<p class="note warn">Il faut d\'abord le Socle du pas de tir : une fusée sans pas de tir, ça ne sert à rien.</p>'}
        ${busy(S)}<div class="acts">${misBtn(S, 'degager', 'Envoyer Muski dégager', F.MIS.degager.t, ok ? '' : 'off')}</div>
        <p class="note" style="margin-top:10px">Muski : « Je connais cet endroit. Je ne sais pas pourquoi. »</p>`;
    }
    const tot = Object.values(S.parts).reduce((a, n) => a + n, 0);
    return `<h2>Hangar d'assemblage</h2><div class="sub">Épave de l'Aube · ${tot} pièce${tot > 1 ? 's' : ''} en stock</div>
      <p>Les pièces viennent des <b>ateliers</b> des galeries. Sur la table, empile-les du bas vers le haut : la table calcule le <b>Δv</b> et la <b>poussée/poids</b>.</p>
      <div class="acts" style="margin-bottom:12px"><button class="btn" type="button" data-act="hangar">Ouvrir la table d'assemblage</button></div>
      ${rocketBlock(S)}
      <table class="silos"><tbody>${Object.entries(F.PARTS).filter(([k]) => !F.partLocked(S, k)).map(([k, p]) => `<tr><td>${esc(p.n)}</td><td>${S.parts[k] || 0} / ${F.partCap(S)}</td></tr>`).join('')}</tbody></table>`;
  }
  function paneRocket(S) {
    if (!S.rocket) return `<h2>Pas de tir</h2><p class="note">Aucune fusée.</p>`;
    return `<h2>Fusée</h2><div class="sub">Pas de tir</div>${rocketBlock(S)}<div class="acts"><button class="btn g" type="button" data-act="hangar">Voir le plan</button></div>`;
  }

  /* Tutoriel de la table d'assemblage : Muski explique et fait clignoter, le joueur pose.
     ok(D) : l'étape se valide toute seule ; sinon bouton Suivant. */
  const kindAt = (D, i) => D[i] && F.PARTS[D[i]].k;
  const GUIDE = [
    { hl: 'etincelle', ok: D => kindAt(D, 0) === 'moteur',
      say: () => 'Une fusée se monte <b>de bas en haut</b>, comme une pile d’assiettes. Tout en bas : le <b>moteur</b>. Clique le <b>Moteur Étincelle</b>, dans la colonne de gauche : petit, léger, parfait pour un premier vol.' },
    { hl: 'resM', ok: D => D.slice(1).some(k => F.PARTS[k].k === 'reservoir'),
      say: () => 'Au-dessus du moteur, un <b>réservoir</b> : il contient l’ergol que le moteur va boire. Le <b>Réservoir M</b> emporte 6 t d’ergol. Ajoute-le, il se posera sur le moteur.' },
    { hl: 'nacelle', ok: D => D.length > 1 && D[D.length - 1] === 'nacelle',
      say: () => 'Et tout en haut… moi ! La <b>nacelle</b>, c’est le poste de pilotage. Sans elle, personne aux commandes : elle doit toujours être au sommet.' },
    { hl: 'dv', say: (S, D, a) => `Regarde la colonne de droite : <b>Δv ${fr(a.dv)} m/s</b>. C’est la réserve de vitesse de la fusée. Plus d’ergol et moins de masse, c’est plus de Δv. L’orbite de Garock demande <b>3 400 m/s</b>. ${a.dv >= 3400 ? 'On y est, avec un peu de marge !' : `Il manque ${fr(3400 - a.dv)} m/s : ajoute un réservoir S sous la nacelle, ou retire une pièce lourde.`}` },
    { hl: 'twr', say: (S, D, a) => `<b>Poussée/poids ${fr(a.twr, 2)}</b> : le moteur pousse ${fr(a.twr, 2)} fois le poids de la fusée. Sous 1, elle reste collée au sol ; sous 1,15, elle monte péniblement et gaspille son ergol. ${a.twr >= 1.15 ? 'Ici, c’est bon.' : 'Ici, c’est trop juste : un moteur plus fort, ou moins de réservoirs.'} Retiens : un réservoir de plus donne du Δv… mais fait baisser la poussée/poids. Tout l’art est là.` },
    { hl: ['ailerons', 'coiffe', 'pieds', 'parachute', 'decoupleur'], say: () => 'Les autres pièces qui clignotent : <b>ailerons</b> (la fusée tient droit), <b>coiffe</b> (protège le sommet), <b>pieds</b> (pour se poser : sans eux, le retour casse et on perd 30 % des matériaux), <b>parachute</b>, <b>découpleur</b> (sépare deux étages). Chacune pèse : regarde le Δv quand tu en ajoutes une. Pour ce premier vol, l’orbite d’abord !' },
    { hl: 'build', say: (S, D, a, miss) => `${miss.length ? 'Les chiffres rouges, à gauche, sont des pièces pas encore fabriquées : l’atelier doit d’abord les finir. ' : ''}Quand tout est prêt, appuie sur <b>Monter sur le pas de tir</b>. Ensuite on remplit d’ergol, et on décolle. Je suis prêt. Enfin, je crois.` }
  ];
  UI.guide = null;
  /* Table d'assemblage (plein écran, plan bleu). S.draft = empilage du bas vers le haut. */
  UI.hsel = null;
  UI.hangarHTML = S => {
    const D = S.draft, a = F.analyze(D), miss = F.missingParts(S, D), need = F.need(D);
    const sel = UI.hsel != null && UI.hsel < D.length ? UI.hsel : null;
    // plan
    const sc = 2, VH = 560, base = VH - 40;
    const st = F.stackSVG(D, 160, base, sc, 'bp', { hit: true, sel });
    let svg = `<svg viewBox="0 0 320 ${VH}" class="bp-svg" role="group" aria-label="Plan de la fusée">
      <defs><pattern id="bpg" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="#7fc4ff" stroke-opacity=".12"/></pattern></defs>
      <rect width="320" height="${VH}" fill="url(#bpg)"/><line x1="20" y1="${base}" x2="300" y2="${base}" stroke="#cfe8ff" stroke-opacity=".5" stroke-dasharray="6 4"/>
      <text x="300" y="${base + 16}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="10" fill="#7fc4ff">SOCLE</text>`;
    if (st.h > base - 10) svg = svg.replace(`viewBox="0 0 320 ${VH}"`, `viewBox="0 ${base - st.h - 30} 320 ${st.h + 70}"`);
    // repères d'étages
    let y = base;
    a.stages.forEach((sg, i) => {
      const h = sg.parts.reduce((x, p) => x + p.h * sc, 0);
      svg += `<path d="M262 ${y - 2}V${y - h + 2}" stroke="#ffb547" stroke-opacity=".7"/><text x="268" y="${y - h / 2 + 4}" font-family="JetBrains Mono, monospace" font-size="10" fill="#ffb547">É${i + 1}</text>`;
      y -= h;
    });
    svg += st.s;
    if (!D.length) svg += `<text x="160" y="${base - 60}" text-anchor="middle" font-family="IBM Plex Sans, sans-serif" font-size="13" fill="#7fc4ff">Ajoute un moteur, puis un réservoir…</text>`;
    svg += `</svg>`;
    // tutoriel « Muski guide, tu poses » : avance tout seul quand la pièce est posée
    let gs = null;
    if (UI.guide != null) {
      while (UI.guide < GUIDE.length - 1 && GUIDE[UI.guide].ok && GUIDE[UI.guide].ok(D)) UI.guide++;
      gs = GUIDE[UI.guide];
    }
    const hl = new Set(gs ? [].concat(gs.hl) : []), hc = k => (hl.has(k) ? ' bp-hl' : '');
    // palette
    const pal = Object.entries(F.PARTS).filter(([k]) => !F.partLocked(S, k)).map(([k, p]) => {
      const have = S.parts[k] || 0, used = need[k] || 0;
      return `<button type="button" class="bp-part${hc(k)}" data-act="hg-add:${k}" title="${esc(p.d)}"><svg width="34" height="40" viewBox="0 0 34 40" aria-hidden="true">${F.partSVG(k, 17, 38, Math.min(1, 34 / (p.h + 4), 26 / p.w), 'bp')}</svg>
        <span><b>${esc(p.n)}</b><small>${fr(p.m, 2)} t${p.th ? ` · ${p.th} kN · ${p.isp} s` : ''}${p.f ? ` · ${p.f} t d'ergol` : ''}</small></span><em class="${have - used < 0 ? 'bad' : ''}">${have - used}</em></button>`;
    }).join('');
    // chiffres
    const bars = F.DV_PLAN.map(([n, v]) => `<div class="bp-goal"><span>${esc(n)}</span><div class="bar"><i style="width:${Math.min(100, a.dv / v * 100)}%;background:#7fc4ff"></i></div><small>${fr(v)}</small></div>`).join('');
    const stg = a.stages.map((s, i) => `<tr><td>É${i + 1}${s.fuelType === 'methalox' ? ' <small style="color:#7be0c3">CH₄</small>' : ''}</td><td>${fr(s.dv)} m/s</td><td>${fr(s.m0, 1)} t</td><td>${s.th ? fr(s.twr, 2) : '—'}</td></tr>`).join('');
    const pad = S.rocket ? '<p class="note warn">Une fusée occupe déjà le pas de tir : lance-la ou démonte-la d’abord.</p>' : S.chantier.i < 1 ? '<p class="note warn">Il faut le Socle du pas de tir.</p>' : '';
    const can = F.canAssemble(S, D);
    const dur = Math.round((15 * D.length + 8 * a.dry) * (F.tk(S, 'montage') ? 0.6 : 1)); // même calcul que le montage réel (sim.js)
    const gTxt = gs ? gs.say(S, D, a, miss) : '';
    if (gs && gTxt !== UI._gSaid) { UI._gSaid = gTxt; if (F.Sfx.babble && !UI.finOn()) F.Sfx.babble(gTxt.replace(/<[^>]+>/g, ''), 'muski', 3); } // Muski parle (test 5)
    const guideBox = gs ? `<div class="bp-guide" role="status"><svg viewBox="0 0 34 34" class="bp-gm" aria-hidden="true"><use href="#muski" width="34" height="34"/></svg>
        <div class="bp-gbub"><small>Muski · étape ${UI.guide + 1} / ${GUIDE.length}</small><p>« ${gTxt} »</p></div>
        <div class="bp-gact">${gs.ok ? '<span class="note">Pose la pièce qui clignote</span>' : `<button class="btn" type="button" data-act="hg-gnext">${UI.guide === GUIDE.length - 1 ? 'Terminer' : 'Suivant'}</button>`}<button class="btn g" type="button" data-act="hg-gquit">Seul, merci</button></div></div>` : '';
    const guideBtn = gs ? '' : `<button class="btn${(S.stats.flights || 0) ? ' g' : ''}" type="button" data-act="hg-guide">Être accompagné de Muski</button>`;
    return `<div class="bp-head"><div><h2>Table d'assemblage</h2><div class="sub">Hangar · Épave de l'Aube · du bas vers le haut</div></div><div class="acts" style="margin:0">${guideBtn}<button class="btn g" type="button" data-act="m-close">Fermer</button></div></div>
      ${guideBox}
      <div class="bp-grid">
        <div class="bp-col"><h3>Pièces <small>stock restant</small></h3><div class="bp-pal">${pal}</div><p class="note">Clic : ajoute la pièce en haut de la pile. On peut prévoir avec des pièces pas encore fabriquées (chiffre rouge).</p></div>
        <div class="bp-plan">${svg}
          <div class="acts bp-tools"><button class="btn g" type="button" data-act="hg-down" ${sel == null || sel === 0 ? 'disabled' : ''} aria-label="Descendre la pièce">↓</button><button class="btn g" type="button" data-act="hg-up" ${sel == null || sel >= D.length - 1 ? 'disabled' : ''} aria-label="Monter la pièce">↑</button><button class="btn g" type="button" data-act="hg-del" ${sel == null ? 'disabled' : ''}>Retirer</button><button class="btn g" type="button" data-act="hg-clear" ${D.length ? '' : 'disabled'}>Vider</button></div>
          <p class="note">${sel != null ? `Choisie : ${esc(F.PARTS[D[sel]].n)} (position ${sel + 1}).` : 'Clique une pièce de la pile pour la déplacer ou la retirer.'}</p></div>
        <div class="bp-col"><h3>Calcul</h3>
          <dl class="kv"><dt>Masse au décollage</dt><dd>${fr(a.m0, 1)} t</dd><dt>Ergol</dt><dd>${fr(a.fuel, 1)} t</dd><dt class="${hc('twr').trim()}">Poussée/poids</dt><dd class="${hc('twr').trim()}">${D.length ? fr(a.twr, 2) : '—'}</dd><dt class="${hc('dv').trim()}">Δv total</dt><dd class="${hc('dv').trim()}"><b>${fr(a.dv)} m/s</b></dd><dt>Classe</dt><dd>${D.length ? F.MK(F.rocketClass(D)) : '—'}</dd></dl>
          ${a.stages.length > 1 ? `<table class="silos bp-st"><thead><tr><td>Étage</td><td>Δv</td><td>Masse</td><td>P/P</td></tr></thead><tbody>${stg}</tbody></table>` : ''}
          ${bars}
          <p class="bp-need">Besoin : <b>capable de voler</b> · ${D.length && !a.err.length ? (a.fly ? 'oui' : 'non') : '—'}</p>
          <p class="note">Δv = Isp × 9,81 × ln(masse pleine ÷ masse vide), étage par étage. Le Δv dit jusqu’où la fusée peut aller : s’il manque pour un monde, la mission échoue, c’est tout. Assemblage libre : seules la nacelle et un moteur sont obligatoires. Les erreurs de conception se voient en vol.</p>
          ${a.err.map(e => `<p class="note">${esc(e)}</p>`).join('')}
          ${!a.err.length && F.landWarnTxt(D) ? `<p class="note warn">Muski : « ${esc(F.landWarnTxt(D))} »</p>` : ''}
          ${miss.length ? `<p class="note warn">À fabriquer : ${miss.map(([k, n]) => `${n} × ${esc(F.PARTS[k].n.toLowerCase())}`).join(', ')}.</p>` : ''}
          ${pad}
          <button class="btn bp-go${hc('build')}" type="button" data-act="hg-build" ${can ? '' : 'disabled'}>Monter sur le pas de tir${D.length ? ` · ${F.fmtDur(dur / F.SPEED_SHOWN)}` : ''}</button>
          <p class="note">Puis remplissage : ${fr(a.fuel * F.ERGOL_T)} unités d'ergol (1 unité = 100 kg).</p></div>
      </div>`;
  };

  function paneSilos(S) {
    const cap = F.cap(S), up = F.SILO_UP[S.siloLv];
    return `<h2>Silos</h2><div class="sub">Capacité ${fr(cap)} par ressource</div>
      <table class="silos"><tbody>${F.SILOS.map(k => `<tr><td><span class="sw" style="background:${F.RES[k].c}"></span>${esc(F.RES[k].n)}</td><td id="sv-${k}">${fr(S.silos[k])}</td><td id="sr-${k}" class="note"></td></tr>`).join('')}</tbody></table>
      ${F.PAL_IDS.map(p => F.palOpen(S, p) ? `<h3 class="ch-t">Cuves enterrées · ${F.MK(p)}</h3><table class="silos"><tbody>${F.cuvesOf(p).map(k => `<tr><td><span class="sw" style="background:${F.RES[k].c}"></span>${esc(F.RES[k].n)}</td><td id="sv-${k}">${fr(S.silos[k])}</td><td id="sr-${k}" class="note"></td></tr>`).join('')}</tbody></table>` : `<p class="note pal-off">Cuves enterrées ${F.MK(p)} (${F.cuvesOf(p).map(k => F.RES[k].n.toLowerCase()).join(', ')}) : fermées. ${esc(F.palMsg(p))}</p>`).join('')}
      ${up ? `<p>Agrandir les silos : ${fr(cap)} → ${fr(F.SILO_CAP[S.siloLv + 1] * F.siloMul(S))}.</p><div class="acts"><span>${costHTML(S, up)}</span><button class="btn" type="button" data-act="silo-up" ${F.has(S, up) ? '' : 'disabled'}>Agrandir</button></div>` : '<p class="note">Silos au maximum.</p>'}`;
  }
  function paneLift(S, vise) { // vise = la couche de la case cliquée dans le puits
    const nx = F.liftNext(S), et = F.liftEt(S), rate = Math.round(F.liftRate(S) * 60);
    const demand = S.grid.filter(c => c.m && F.MACH[c.m.type].lift).reduce((a, c) => a + 60 / F.MACH[c.m.type].t, 0);
    const marche = F.LAYERS.map((L, r) => {
      const ok = F.cell(S, r, 0).dug, next = r === nx, lock = F.layerLock(S, r), cost = F.LIFT_UP[r], dur = r ? F.misDur('creuser', F.cell(S, r, 0)) : 0;
      const enCours = next && S.mis && S.mis.type === 'creuser' && S.mis.c === 0, liste = next && (S.file || []).some(o => o.type === 'creuser' && o.c === 0);
      const etat = ok ? '<span class="good">Ouvert</span>' : enCours ? '<span class="warn">Travaux…</span>' : liste ? '<span class="warn">Dans la liste de Muski</span>' : lock ? `<span class="note">${esc(F.MK(L.pal))}</span>` : next ? '' : '<span class="note">Plus bas</span>';
      return `<li class="${ok ? 'ok' : next ? 'now' : 'off'}${vise === r ? ' vise' : ''}"><i>${r + 1}</i><div><div class="row"><b>${L.d} m · ${esc(L.n)}</b>${etat}</div>
        <span class="note">${ok ? '' : 'Remonte '}${fr(Math.round(F.liftMin(S, r + 1)))} objets /min</span>
        ${next && !enCours && !liste ? (lock ? `<p class="note warn">${esc(lock)}</p>` : `<div class="row"><span class="note">Coût</span><span>${costHTML(S, cost)}</span></div>${misBtn(S, 'lift-up', `Descendre à ${L.d} m`, dur, F.has(S, cost) ? '' : 'off')}`) : ''}</div></li>`;
    }).join('');
    return `<h2>Monte-charge</h2><div class="sub">Étage ${et} sur ${F.ROWS} · ${fr(rate)} objets /min</div>
      <p>Chaque étage ouvre une couche de roche à creuser, et le monte-charge remonte plus vite. Demande des foreuses : <b class="${demand > F.liftRate(S) * 60 ? 'bad' : 'good'}">${fr(demand)} /min</b>.</p>
      ${demand > F.liftRate(S) * 60 ? `<p class="note warn">Le monte-charge sature : certaines foreuses attendent (voyant bleu).${nx > 0 ? ' Ouvre l’étage suivant.' : ''}</p>` : ''}
      ${busy(S)}<ol class="etages">${marche}</ol>`;
  }
  function paneSeg(S, i) {
    const seg = F.CHANTIER[i], ch = S.chantier;
    const st = i < ch.i ? 'done' : i === ch.i ? 'now' : 'todo';
    let h = `<h2>${esc(seg.n)}</h2><div class="sub">Pas de tir · tronçon ${i + 1} / ${F.CHANTIER.length}</div><p>${esc(seg.gain)}</p>`;
    if (st === 'done') return h + '<p class="good">Terminé.</p>';
    if (st === 'todo') return h + `<p class="note">Se construit après : ${esc(F.CHANTIER[i - 1].n)}.</p><p class="note">Coût : ${Object.entries(seg.cost).map(([k, n]) => fr(n) + ' ' + F.RES[k].n.toLowerCase()).join(' + ')}</p>`;
    h += `<div class="bar"><i id="pn-segbar" style="width:${F.segProgress(S) * 100}%"></i></div>`;
    h += Object.entries(seg.cost).map(([k, n]) => { const have = ch.have[k] || 0, full = have >= n, can = Math.min(n - have, Math.floor(S.silos[k] || 0));
      return `<div class="opt ch-row" style="display:block"><div class="row"><b>${esc(F.RES[k].n)}</b><span id="pn-seg-${k}">${fr(have)} / ${fr(n)}</span></div><div class="bar"><i id="pn-segb-${k}" style="width:${Math.min(100, have / n * 100)}%"></i></div>
        <div class="row"><span class="note">${full ? 'Complet.' : `Silo : ${fr(S.silos[k] || 0)}`}</span><button class="btn g" type="button" data-act="ch-dep:${k}" ${full || can < 1 ? 'disabled' : ''}>${full ? 'Complet' : can < 1 ? 'Silo vide' : `Déposer ${fr(can)}`}</button></div></div>`; }).join('');
    if (ch.build) return h + `<p class="warn">Construction en cours…</p><div class="bar"><i id="pn-chbuild" style="width:${F.chBuildP(S) * 100}%"></i></div><p class="note">Muski et la grue assemblent le tronçon (${F.CH_BUILD} s).</p>`;
    const ready = F.chReady(S);
    h += `<p class="note">Muski prend dans les silos ce que tu lui dis de déposer. Quand toutes les jauges sont pleines, valide la construction.</p>`;
    h += `<div class="acts"><button class="btn g" type="button" data-act="ch-all">Tout déposer</button><button class="btn" type="button" data-act="ch-ok" ${ready ? '' : 'disabled'}>Valider la construction</button></div>`;
    return h;
  }
  UI.drawPane = S => {
    const p = $('pane');
    if (!UI.sel) { p.hidden = true; return; }
    const foc = document.activeElement && p.contains(document.activeElement) ? document.activeElement.getAttribute('data-act') : null;
    // test V1 : la fiche se redessine chaque seconde ; un bloc dépliant ouvert par le joueur reste ouvert (et un bloc fermé reste fermé)
    const key = JSON.stringify(UI.sel), dets = p.dataset.sel === key && !p.hidden ? [...p.querySelectorAll('details')].map(d => d.open) : null;
    const st = dets ? p.scrollTop : 0;
    p.innerHTML = `<button class="x" type="button" data-act="close" aria-label="Fermer">✕</button>` + UI.paneHTML(S, UI.sel);
    if (dets) [...p.querySelectorAll('details')].forEach((d, i) => { if (i < dets.length) d.open = dets[i]; });
    p.classList.toggle('pn-autel', UI.sel.k === 'epave' && !!S.autel);
    p.dataset.sel = key;
    p.hidden = false; if (dets) p.scrollTop = st;
    UI.livePane(S);
    if (foc) { const e = p.querySelector(`[data-act="${foc}"]`); if (e) e.focus(); }
  };
  const STATE = { pause: ['En pause', 'warn'], run: ['Tourne', 'good'], faim: ['En attente de matière', 'warn'], reserve: ['Garde une petite réserve pour tes constructions', 'warn'], plein: ['Silo plein : agrandis les silos', 'bad'], puits: ['Monte-charge saturé', 'warn'], casse: ['Usée à 100 % : arrêtée, fais-la réparer', 'bad'] };
  UI.livePane = S => {
    if (S.mis && S.mis.type === 'autel') { const e = document.querySelector('#ab-pct text'); if (e) e.textContent = `AUTEL · ${Math.round(Math.min(1, S.mis.t / Math.max(1, S.mis.dur)) * 100)} %`; } // test 6 : le % avance
    const sel = UI.sel; if (!sel) return;
    const set = (id, t) => { const e = $(id); if (e) e.textContent = t; };
    if (sel.k === 'cell') {
      const c = F.cell(S, sel.r, sel.c);
      set('pn-temp', fr(S.T[c.r]) + ' °C');
      if (c.m) {
        const st = (c.m.type === 'atelier' && c.m.st === 'plein') ? ['Hangar plein pour cette pièce : choisis-en une autre', 'warn'] : STATE[c.m.st] || ['—', ''];
        set('pn-prog', fr((c.m.p || 0) * 100) + ' %');
        const e = $('pn-state'); if (e) { e.textContent = st[0]; e.className = st[1]; }
        set('pn-speed', fr(F.machSpeed(S, c) * 100) + ' %');
        set('pn-wear', fr(c.m.wear) + ' %');
      }
    }
    if (sel.k === 'silo') F.STOCK.forEach(k => { if (!$('sv-' + k)) return; set('sv-' + k, `${fr(S.silos[k])} / ${fr(F.cap(S))}`); const r = UI.rates[k] || 0; set('sr-' + k, (r > 0 ? '+' : '') + fr(r, Math.abs(r) < 10 && r !== 0 ? 1 : 0) + ' /min'); });
    if ((sel.k === 'hangar' || sel.k === 'rocket') && S.rocket) {
      const b = $('pn-rkbar'); if (b) b.style.width = (F.rocketProgress(S.rocket) * 100) + '%';
      set('pn-fuel', `${fr(S.rocket.fuel)} / ${fr(S.rocket.need)}`);
    }
    if (sel.k === 'quai') F.CONQ_IDS.forEach(id => { set('pn-onav-' + id, navTxt(S, id)); set('pn-ostock-' + id, `${fr(S.worlds[id].stock)} là-haut`); });
    if (sel.k === 'world' && F.CONQ[sel.id]) {
      set('pn-onav', navTxt(S, sel.id));
      set('pn-ostock', `${fr(S.worlds[sel.id].stock)} / ${fr(F.CONQ[sel.id].stockCap)}`);
      if (S.mission && S.mission.left > 0) set('pn-mis', F.fmtDur(S.mission.left / F.SPEED_SHOWN));
    }
    if (sel.k === 'seg') {
      { const b = $('pn-chbuild'); if (b) b.style.width = (F.chBuildP(S) * 100) + '%'; if (b && !S.chantier.build) UI.drawPane(S); }
      const seg = F.CHANTIER[+sel.i];
      if (+sel.i === S.chantier.i) {
        const b = $('pn-segbar'); if (b) b.style.width = (F.segProgress(S) * 100) + '%';
        Object.entries(seg.cost).forEach(([k, n]) => set('pn-seg-' + k, `${fr(S.chantier.have[k] || 0)} / ${fr(n)}`));
        Object.entries(seg.cost).forEach(([k, n]) => { const e = $('pn-segb-' + k); if (e) e.style.width = Math.min(100, (S.chantier.have[k] || 0) / n * 100) + '%'; });
      }
    }
  };

  /* ---------- Messages ---------- */
  UI.toast = t => {
    F.Sfx.play('toast');
    const d = document.createElement('div'); d.className = 'toast'; d.textContent = t;
    $('toasts').appendChild(d); setTimeout(() => d.remove(), 5200);
  };
  // fiche de la vitrine (clic sur la vitrine du décor)
  // fiche de la vitrine : les 22 objets mélangés, et pour ceux qui manquent, juste un indice
  UI.vitrineHTML = S => {
    const V = S.vitrine || {}, n = F.VITRINE.filter(o => V[o.id]).length;
    const mix = []; for (let i = 0; i < Math.max(F.TROUV.length, F.OBJETS.length); i++) { if (F.TROUV[i]) mix.push(F.TROUV[i]); if (F.OBJETS[i]) mix.push(F.OBJETS[i]); }
    mix.push(F.CRAIE);
    const card = o => { const k = V[o.id] || 0; return `<div class="vo${k ? '' : ' off'}"><svg viewBox="-12 -12 24 24" aria-hidden="true">${k ? F.OBJ_ICON[o.id] : '<text x="0" y="5" text-anchor="middle" font-size="14" fill="#4d6158" font-family="Chakra Petch, sans-serif">?</text>'}</svg><div><b>${k ? esc(o.n) : '???'}</b>${k > 1 ? ` <small>×${k}</small>` : ''}<p>${k ? esc(o.d) : esc(o.h || F.OBJ_HINT)}</p></div></div>`; };
    return `<h2>Vitrine de Muski</h2><p class="note">${n} sur ${F.VITRINE.length}${V.craie ? ', et la craie de l’Aube' : ''}.</p><div class="vitrine">${mix.map(card).join('')}</div>`
      + `<div class="acts"><button class="btn" type="button" data-act="m-close">Fermer</button></div>`;
  };
  UI.modal = (html, cls) => { const m = $('modal'); if (m.hidden) F.Sfx.play('open'); UI.modalKind = cls || ''; m.innerHTML = `<div class="mcard${cls ? ' ' + cls : ''}" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; const b = m.querySelector('button'); if (b) b.focus(); };
  /* Fiche de découverte d'un objet de la vitrine : grande image, texte de Muski, effet éventuel. */
  UI.objCard = (S, o, fx) => {
    const n = F.VITRINE.filter(x => (S.vitrine || {})[x.id]).length, first = (S.vitrine || {})[o.id] === 1;
    return `<div class="obj-pop"><svg class="obj-big" viewBox="-16 -16 32 32" aria-hidden="true"><circle r="15" fill="#2a2420" stroke="#ffb547" stroke-width=".8"/><g class="obj-spin">${F.OBJ_ICON[o.id] || ''}</g></svg>
      <div><div class="sub">${first ? `Nouveau dans la vitrine${o === F.CRAIE ? '' : ` · ${n} / ${F.VITRINE.length}`}` : 'Encore un pour la vitrine'}</div><b>${esc(o.n)}</b><p>« ${esc(o.say)} »</p>${fx ? `<p class="good">${esc(fx)}</p>` : ''}</div></div>`;
  };
  /* Détail au survol d'un débit de l'autel (data-prod = « machine:ressource ») */
  UI.prodTip = (S, id) => {
    const [t, k] = id.split(':'), p = F.prodParMachine(S)[t]; if (!p || p.out[k] == null) return '';
    const nb = p.nb[k], nom = F.MACH[t].n.toLowerCase(), R = F.RES[k], l = x => `<span class="tp-n">${x}</span>`;
    if (!R) return `<span class="tp-h"><b>${esc(F.PARTS[k] ? F.PARTS[k].n : k)}</b></span>` + l(`${fr(p.out[k] * 60, 1)} par heure · ${nb} ${nom}`) + l(`${fr(S.parts[k] || 0)} au hangar`);
    const n = Math.floor(S.silos[k] || 0), cap = F.cap(S), tr = UI.rates && UI.rates[k];
    const sert = Object.keys(F.MACH).filter(m => !F.machLocked(S, m) && (F.MACH[m].recipes ? Object.values(F.MACH[m].recipes).some(r => r.in[k]) : (F.MACH[m].in || {})[k])).map(m => F.MACH[m].n.toLowerCase());
    return `<span class="tp-h"><span class="tp-dot" style="background:${R.c}"></span><b>${esc(R.n)}</b></span>` + l(`${fr(p.out[k], 1)} par minute · ${nb} ${nom}${nb > 1 && t !== 'presse' ? 's' : ''}`)
      + l(`Silo : ${fr(n)} / ${fr(cap)}`) + `<span class="tp-bar"><i style="width:${Math.min(100, n / cap * 100).toFixed(1)}%;background:${R.c}"></i></span>`
      + (tr ? l(`Bilan du silo : ${tr > 0 ? '+' : ''}${fr(tr, 1)} /min`) : '') + (sert.length ? l(`Sert à : ${esc(sert.slice(0, 4).join(', '))}`) : '');
  };
  /* Test V1 : une bénédiction de plus à chaque nouvelle planète */
  UI.benPop = (S, n) => {
    const der = F.CONQ_IDS.filter(id => S.worlds[id].landed > 0).map(id => F.CONQ[id].n), noms = n > 1 ? der.slice(-n).join(', ') : der[der.length - 1];
    UI.modal(`<h2>${n > 1 ? `${n} nouvelles bénédictions` : 'Nouvelle bénédiction'}</h2><div class="ben-pop"><svg viewBox="0 0 80 80" width="92" height="92" aria-hidden="true"><path d="M8 74h64l-6-10H14z" fill="#4a4238"/><path d="M20 64l-2-44q0-12 12-12h20q12 0 12 12l-2 44z" fill="#5a5146" stroke="#2b241c" stroke-width="2"/><circle cx="40" cy="34" r="15" fill="#3f382f" stroke="#ffb547" stroke-dasharray="3 2"/><path d="M40 22l3.4 8.6L52 34l-8.6 3.4L40 46l-3.4-8.6L28 34l8.6-3.4z" fill="#ffb547"/></svg>
      <div><p>${n > 1 ? 'Planètes conquises' : 'Nouvelle planète conquise'} : <b>${esc(noms)}</b>.</p><p>L’autel de Muski-1 peut bénir <b>${n > 1 ? n + ' sortes' : 'une sorte'} de machine de plus</b> : toutes celles de cette sorte tournent <b class="good">5 % plus vite</b>.</p></div></div>
      ${S.autel ? '<p class="note">Choisis la machine dans la fiche de l’autel, à la surface. Tu peux changer d’avis quand tu veux.</p>' : `<p class="note">L’autel n’est pas encore construit${S.tablette ? ' : il se bâtit à la place de l’épave de Muski-1, une fois vide' : ' : une tablette de pierre, à −20 m, dit comment faire'}. La bénédiction t’attend.</p>`}
      <div class="acts">${S.autel ? '<button class="btn" type="button" data-act="m-autel">Choisir la machine</button><button class="btn g" type="button" data-act="m-close">Plus tard</button>' : '<button class="btn" type="button" data-act="m-close">Compris</button>'}</div>`, 'objpop');
  };
  /* Test V1 : vitrine complète, Muski passe à l'or */
  UI.orPop = () => UI.modal(`<h2>Vitrine complète !</h2><div class="ben-pop mk-or"><svg viewBox="0 0 34 34" width="110" height="110" aria-hidden="true"><use href="#muski"/></svg>
      <div><p>« Les ${F.VITRINE.length} objets sont là. Tous. J’ai frotté la vitrine, puis je me suis frotté moi, et… regarde ! »</p><p><b>Muski devient doré</b>, à la base, pour toujours.</p></div></div>
      <div class="acts"><button class="btn" type="button" data-act="m-close">Il brille !</button></div>`, 'objpop');
  UI.objPop = (S, o, fx) => UI.modal(`<h2>Une trouvaille !</h2>${UI.objCard(S, o, fx)}<div class="acts"><button class="btn" type="button" data-act="m-close">Dans la vitrine !</button></div>`, 'objpop');
  // Remplace le contenu de la fenêtre ouverte sans la faire remonter ni déplacer le focus (ex. bouton « Changer » d'un défi).
  UI.modalKeep = (html, cls) => {
    const m = $('modal'), card = m.querySelector('.mcard');
    if (m.hidden || !card || UI.modalKind !== (cls || '')) return UI.modal(html, cls);
    const top = card.scrollTop, act = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.act : null;
    card.innerHTML = html; card.scrollTop = top;
    const b = act && card.querySelector(`[data-act="${act}"]:not([disabled])`); if (b) b.focus({ preventScroll: true });
  };
  UI.closeModal = () => { if (!$('modal').hidden) F.Sfx.play('close'); $('modal').hidden = true; $('modal').innerHTML = ''; UI.modalKind = ''; };
  /* Redessine la table d'assemblage sans perdre le focus ni le défilement de la palette. */
  UI.drawHangar = S => {
    const m = $('modal');
    if (UI.modalKind !== 'bp' || m.hidden) { UI.modal(UI.hangarHTML(S), 'bp'); return; }
    const foc = document.activeElement && m.contains(document.activeElement) ? document.activeElement.getAttribute('data-act') : null;
    const pal = m.querySelector('.bp-pal'), sy = pal ? pal.scrollTop : 0, card = m.querySelector('.mcard'), cy = card ? card.scrollTop : 0;
    card.innerHTML = UI.hangarHTML(S);
    const p2 = m.querySelector('.bp-pal'); if (p2) p2.scrollTop = sy; card.scrollTop = cy;
    if (foc) { const e = m.querySelector(`[data-act="${foc}"]`); if (e && !e.disabled) e.focus(); }
  };
})(window.F);
/* Profil local (remplace « Partie ») : pseudo, statistiques, génération, sauvegarde, son, aide sur les pièces. */
(function (F) {
  const UI = F.UI, esc = F.esc, fr = F.fr;
  const HELP = [
    ['nacelle', 'Obligatoire, une seule fois. C’est le poste de Muski : sans nacelle, pas de pilote.'],
    ['moteur', 'Obligatoire : au moins un. La poussée doit dépasser le poids, sinon la fusée ne décolle pas. L’Isp dit combien le moteur est économe.'],
    ['reservoir', 'L’ergol de l’étage. Plus de réservoirs = plus de Δv, mais aussi plus de poids à soulever.'],
    ['decoupleur', 'Sépare deux étages. L’étage du dessous tombe une fois vide : la fusée s’allège d’un coup.'],
    ['coiffe', 'Protège le sommet pendant la montée. Sans elle, l’air freine et chauffe la nacelle.'],
    ['ailerons', 'Stabilisent la montée. Sans eux, une fusée haute et lourde a tendance à partir en vrille.'],
    ['pieds', 'Pour se poser (touche G en vol). Sans pieds, l’atterrissage casse tout.'],
    ['parachute', 'Freine la descente là où il y a de l’air. Inutile sur une lune sans atmosphère.'],
    ['bouclier', 'Coque thermique : chauffe deux fois moins vite près d’un soleil ou dans une atmosphère dense.'],
    ['charge', 'Charge utile (kit extracteur, écope) : à poser sur un monde conquis. Lourde !'],
    ['module', 'Section de l’Arche, à envoyer en orbite de Colosse.']
  ];
  UI.avis3dHTML = () => `<h2>Passer en 3D ?</h2><p>La 3D est plus belle, mais elle demande <b>un navigateur et un ordinateur plus performants</b>. Le jeu peut devenir moins fluide.</p>
    <p class="note">Pour aider : ferme les onglets inutiles et vérifie que l’accélération matérielle est activée dans les réglages du navigateur. Tu peux revenir en 2D quand tu veux, avec le même bouton.</p>
    <div class="acts"><button class="btn" type="button" data-act="m-3d">Passer en 3D</button><button class="btn g" type="button" data-act="m-close">Rester en 2D</button></div>`;
  UI.profHTML = (S, tab) => {
    tab = tab || 'profil';
    const tabs = [['profil', 'Profil'], ['partie', 'Sauvegarde'], ['son', 'Son'], ['bonus', 'Bonus'], ['aide', 'Aide : pièces']];
    let h = `<h2>${esc((S.profil && S.profil.pseudo) || 'Pilote')}</h2><div class="tabs" role="group" aria-label="Profil">${tabs.map(([k, n]) => `<button type="button" data-act="m-tab:${k}" aria-pressed="${tab === k}">${n}</button>`).join('')}</div>`;
    if (tab === 'profil') {
      const st = S.stats || {}, made = st.made || {}, nm = S.grid.filter(c => c.m).length;
      const conq = F.CONQ_IDS.filter(id => S.worlds[id].landed).length;
      const rows = [
        ['Génération', S.gen || 1], ['Partie commencée', 'il y a ' + F.fmtDur((Date.now() - S.born) / 1000)],
        ['Machines en service', nm], ['Galeries creusées', S.grid.filter(c => c.dug && c.c > 0).length],
        ['Fouilles / sondages', `${st.fouilles || 0} / ${st.sondes || 0}`], ['Lingots de fer produits', fr(made.lfer || 0)], ['Tôles produites', fr(made.tole || 0)],
        ['Vols', st.flights || 0], ['Orbites atteintes', st.orbits || 0], ['Atterrissages réussis', st.landGood || 0], ['Boosters posés', st.boosters || 0],
        ['Défis réussis', st.defis || 0], ['Mondes conquis', `${conq} / ${F.CONQ_IDS.length}`], ['Science', fr(S.science || 0)]
      ];
      if (S.arche && F.archeGot) rows.push(['Modules de l’Arche', `${F.archeGot(S)} / ${F.archeNeed()}`]);
      h += `<label class="pf-ps">Pseudo <input type="text" maxlength="20" value="${esc((S.profil && S.profil.pseudo) || '')}" placeholder="Pilote" data-prof="pseudo"></label>
        <p class="note">Profil local : il reste dans ce navigateur, avec la sauvegarde. Aucun compte en ligne.</p>
        ${F.Qualite.html()}
        <dl class="kv pf-st">${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(String(b))}</dd>`).join('')}</dl>
        <div class="mlist"><button class="btn g" type="button" data-act="m-chains">Chaînes de production</button><button class="btn g" type="button" data-act="m-cine">▶ Revoir l’intro</button>${S.fin ? `<button class="btn" type="button" data-act="gen-new">Génération ${S.gen + 1} (bonus permanents)</button>` : ''}</div>${UI.piedHTML()}`;
    }
    if (tab === 'partie') h += `<p>Ta partie est gardée à chaque mise à jour du jeu. Elle vit <b>dans ce navigateur</b> : si tu vides ses données ou changes d’ordinateur, elle n’y est plus. <b>Exporte-la de temps en temps</b>, c’est ta copie de secours (base, Confins et Trait de Muski).</p><p class="note">Sauvegarde automatique toutes les 10 secondes.${F.SPEED > 1 ? ` <b class="warn">Mode test : vitesse ×${F.SPEED}.</b>` : ''}</p>
      <div class="mlist"><button class="btn" type="button" data-act="m-save">Sauvegarder maintenant</button>
      <button class="btn g" type="button" data-act="m-export">Exporter la sauvegarde (fichier)</button>
      <button class="btn g" type="button" data-act="m-import">Importer une sauvegarde</button>
      <button class="btn g" type="button" data-act="m-new" style="color:var(--re)">Nouvelle partie</button></div>
      ${F.rescueRaw && F.rescueRaw() ? `<p class="note">Une ancienne partie ne s’ouvrait plus : elle est gardée de côté dans ce navigateur. Récupère-la en fichier pour la garder ou la réimporter plus tard.</p><div class="mlist"><button class="btn g" type="button" data-act="m-rescue">Récupérer l’ancienne partie (fichier)</button></div>` : ''}`;
    if (tab === 'son') h += `<div class="snd"><label>Musique <input type="range" min="0" max="1" step="0.05" value="${F.Sfx.prefs.music}" data-snd="music"></label><label>Effets <input type="range" min="0" max="1" step="0.05" value="${F.Sfx.prefs.sfx}" data-snd="sfx"></label></div>`;
    if (tab === 'bonus') {
      const left = s => F.fmtDur(Math.max(0, s) / (F.SPEED_SHOWN || 1));
      const act = [];
      if (F.buff(S, 'prod')) act.push(`Clé à molette dorée : machines ×1,5 encore ${left(S.buffs.prod)}`);
      if (F.buff(S, 'froid')) act.push(`Thermos de l’Aube : couches −10 °C encore ${left(S.buffs.froid)}`);
      F.autelL(S).forEach(t => act.push(`Autel : ${F.MACH[t].n.toLowerCase()} +5 %`));
      const geo = Math.round((F.geoBonus(S) - 1) * 100); if (geo) act.push(`Échangeurs géothermiques : toutes les machines +${geo} %`);
      if ((S.gen || 1) > 1) act.push(`Génération ${S.gen} : machines +${Math.round((F.genSpeed(S) - 1) * 100)} %`);
      if (F.routeCraie) act.push(F.routeMax ? 'Route de craie, 300 étoiles : navettes 25 % plus rapides, pour toujours' : 'Route de craie : navettes 15 % plus rapides, pour toujours (25 % avec les 3 étoiles aux 100 niveaux du Trait)');
      const B = [
        ['Niveaux de machine', 'Niveau 1 : cadence ×1. Niveau 2 : ×1,5. Niveau 3 : ×2. La chaleur et l’usure suivent la cadence. Bouton « Améliorer » dans la fiche de la machine.'],
        ['Autel de Muski-1', 'Une bénédiction à la construction, puis une de plus par planète conquise. Chacune fait tourner une sorte de machine 5 % plus vite. On peut changer quand on veut.'],
        ['Échangeur géothermique', 'Sur une veine de roche chaude : toutes les machines de la base +8 % (jusqu’à 4 échangeurs, donc +32 %).'],
        ['Sondes spatiales', 'Une sonde traverse le ciel toutes les 5 à 15 minutes. Clique-la : si Muski est en mission, il lui reste deux fois moins de temps ; sinon, un petit colis d’une ressource déjà en silo (4 % de la capacité des silos, au moins 5).'],
        ['Objets trouvés', 'Après 2 h d’absence, Muski trouve un objet au retour (rangé dans la vitrine).'],
        ['Recherches', 'Foreuses et pompes, usines, atelier, monte-charge, silos, remplissage, voyages : voir le bouton Science en haut.'],
        ['Générations', 'Après la fin : machines +10 % et voyages −8 % par génération ; science +15 % si Muski est parti avec l’équipage.'],
        ['Malus à connaître', 'Au-dessus de 55 °C une couche tourne à 50 % (et s’use deux fois plus vite), au-dessus de 75 °C à 25 %. Machine usée à 80 % : cadence réduite d’un quart ; à 100 % : elle s’arrête jusqu’à la réparation. Pendant l’absence, la base ne rapporte que 10 % (20 % avec la recherche Base autonome).']
      ];
      h += `<h3>Actifs maintenant</h3>${act.length ? `<ul class="pf-act">${act.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="note">Aucun bonus actif.</p>'}`;
      h += `<h3>Tous les bonus</h3><dl class="kv pf-bon">${B.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`;
      h += `<p class="note">Les objets trouvés sont rangés dans la <b>vitrine</b> : contre le hangar (ou dans la caisse près du monte-charge tant qu’il n’est pas construit).</p>`;
    }
    if (tab === 'aide') {
      h += `<p>Une fusée s’assemble librement, de bas en haut. Deux seules règles : <b>au moins un moteur</b> et <b>la nacelle de Muski</b>. Tout le reste, c’est à toi de voir… et au vol de juger.</p><div class="help-parts">`;
      HELP.forEach(([kind, txt]) => {
        const ks = Object.keys(F.PARTS).filter(k => F.PARTS[k].k === kind), k = ks.find(x => !F.partLocked || !F.partLocked(S, x)) || ks[0];
        if (!k) return;
        const p = F.PARTS[k], sc = Math.min(1.6, 44 / p.h);
        h += `<div class="hp"><svg viewBox="0 0 80 80" aria-hidden="true"><rect width="80" height="80" rx="6" fill="#0d2a4a"/>${F.partSVG(k, 40, 40 + p.h * sc / 2, sc, 'bp')}</svg><div><b>${esc(kind === 'moteur' ? 'Moteurs' : kind === 'reservoir' ? 'Réservoirs' : p.n)}</b><p>${esc(txt)}</p></div></div>`;
      });
      h += `</div><p class="note">Un défaut de conception se voit en vol : moteur qui tousse, vrille, explosion. Tout crash fait perdre 30 % des matériaux de la fusée ; le reste retourne aux silos.</p>`;
    }
    return h + `<div class="mlist pf-close"><button class="btn g" type="button" data-act="m-close">Fermer</button></div>`;
  };
})(window.F);
