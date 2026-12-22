/* Le trait de Muski · version téléphone (plan validé par Gabin le 22/12/2026).
   1. « Touche pour commencer » : le navigateur n'autorise le son qu'après un geste.
   2. L'intro à la craie (9 s) : un trait se dessine, Muski tombe, glisse, et sa glissade fait apparaître le titre. Un appui la passe.
      Sa dernière image est le fond du menu.
   3. Le menu : Jouer, Les 20 niveaux, Revoir l'intro, Son, « Fuski sur PC ».
   4. En jeu : l'ardoise prend tout l'écran, les boutons passent sur les côtés, une loupe montre ce que le doigt cache.
   5. Après le 20e niveau : la cinématique du jeu PC (cine.html, dans un cadre), puis « La suite se joue sur PC ».
   L'intro et le menu marchent debout ou couché ; les niveaux se jouent debout. Les 100 niveaux couchés ne sont que sur PC (décision de Gabin, 22/12/2026).
   Ne fait rien sur PC. Pour tester sur PC : minijeux/trait/index.html?mobile (et &tout=1 pour ouvrir tous les niveaux). */
'use strict';
(function () {
  const F = window.F || {}, TJ = window.TRAIT_JEU;
  if (!F.MOBILE || !TJ) return;
  const $ = id => document.getElementById(id), racine = document.documentElement;
  const POLICE = '"Segoe Print", "Bradley Hand", "Chalkboard SE", "Comic Sans MS", cursive';
  const borne = x => Math.max(0, Math.min(1, x)), doux = x => { x = borne(x); return x * x * (3 - 2 * x); };
  racine.classList.add('tel');
  document.title = 'Le trait de Muski';

  // La musique du Trait est dans le son de la base (js/sound.js) ; même numéro de version que ce fichier
  const v = (document.currentScript.src.split('?')[1] || '');
  { const s = document.createElement('script'); s.src = '../../js/sound.js' + (v ? '?' + v : ''); s.onload = () => { majSon(); if (ecran === 'menu' || ecran === 'jeu') musique(true); }; document.head.appendChild(s); }
  const musique = on => { if (F.Sfx) F.Sfx.music(on ? 'trait' : null); };
  function reveille() { // au lever du doigt : seul moment où un téléphone permet de démarrer le son
    if (F.Sfx) F.Sfx.reveille();
    const a = TJ.son(); if (a && a.state !== 'running') a.resume();
  }
  ['pointerup', 'click'].forEach(t => addEventListener(t, reveille, true));
  document.addEventListener('visibilitychange', () => { // appel, autre appli : silence
    const a = TJ.son(); if (F.Sfx) F.Sfx.hold(document.hidden);
    if (a) document.hidden ? a.suspend() : a.resume();
  });

  // =====================================================================
  //  Les écrans
  // =====================================================================
  const boite = document.createElement('div'); boite.id = 'tel';
  boite.innerHTML = `
    <canvas id="telCv" aria-hidden="true"></canvas>
    <button type="button" id="telTouche" class="craie"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M26 40V16a5 5 0 0 1 10 0v16l12 3c4 1 5 4 4 8l-3 11c-1 3-3 4-6 4H31c-3 0-5-1-7-4l-8-12c-2-4 3-7 6-4z"/><path d="M20 20a12 12 0 1 1 22 0" stroke-dasharray="4 5"/></svg><span>Touche pour commencer</span></button>
    <h1 class="telCache">Le trait de Muski</h1>
    <nav id="telMenu" aria-label="Menu">
      <button type="button" id="telJouer" class="btn"><b>JOUER</b><small></small></button>
      <button type="button" id="telVingt" class="btn g">Les 20 niveaux</button>
      <p id="telScore"></p>
    </nav>
    <div id="telBas">
      <button type="button" id="telIntro">Revoir l'intro</button>
      <button type="button" id="telSon"></button>
      <button type="button" id="telPC"><svg viewBox="0 0 64 48" aria-hidden="true"><rect x="7" y="4" width="50" height="30" rx="3"/><path d="M3 42h58"/></svg>Fuski sur PC ›</button>
    </div>
    <div id="telListe">
      <div class="tete"><button type="button" class="ico" aria-label="Retour au menu">‹</button><b class="craie">Les 20 niveaux</b><span></span></div>
      <div class="grille"></div>
      <button type="button" class="btn g" id="telRevoir">▶ Revoir la cinématique</button>
    </div>
    <div id="telFin">
      <div class="avant"><p class="craie">Les 20 niveaux, finis !</p><p>Mais au fait, comment Muski est-il arrivé là ?</p><button type="button" class="btn" id="telCine" disabled>Ça charge…</button><small>Une minute, avec le son. Couche ton téléphone pour la voir en grand.</small></div>
      <div class="cadreCine"></div>
      <div class="apres"><p class="craie">La suite se joue sur PC</p><p>Muski s'est écrasé, et tout est à reconstruire : creuse ta base, fabrique ta fusée, pars explorer les planètes. C'est gratuit et sans inscription.</p><strong>muski.eu</strong><p class="petit">à ouvrir sur un ordinateur</p>
        <button type="button" class="btn" id="telLien2">Envoyer le lien</button><div class="choix"><button type="button" class="lien" id="telEncore">Revoir la cinématique</button><button type="button" class="lien" id="telFinMenu">Menu</button></div></div>
    </div>
    <div id="telFiche" role="dialog" aria-modal="true" aria-label="Fuski sur PC" hidden>
      <div class="fiche">
        <button type="button" class="telX" aria-label="Fermer">✕</button>
        <b>Muski a tout un monde sur PC</b>
        <p>Une usine à creuser, des fusées à piloter et des planètes à explorer. Gratuit, sans inscription, sur ordinateur : <strong>muski.eu</strong></p>
        <div class="choix"><button type="button" class="btn" id="telVideo">▶ Voir la vidéo</button><button type="button" class="btn g" id="telLien">Envoyer le lien</button></div>
      </div>
    </div>`;
  document.body.appendChild(boite);
  const tourne = document.createElement('div'); tourne.id = 'telTourne';
  tourne.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true"><g><rect x="38" y="16" width="44" height="88" rx="7"/><path d="M54 95h12"/></g></svg><p class="craie"></p><button type="button" class="btn g">Retour au menu</button>`;
  document.body.appendChild(tourne);

  let ecran = '';
  const debout = () => innerHeight > innerWidth, vertical = () => !!(TJ.jeu && TJ.debout(TJ.jeu.n));
  function etat() { // un niveau debout veut le téléphone droit, tout le reste du jeu le veut couché
    const faux = ecran === 'jeu' && debout() !== vertical(); TJ.pause = ecran !== 'jeu' || faux;
    if (faux) { racine.dataset.tourne = vertical() ? 'droit' : 'couche'; tourne.querySelector('p').textContent = vertical() ? 'Remets ton téléphone droit' : 'Tourne ton téléphone'; } else delete racine.dataset.tourne;
  }
  function va(e) { ecran = e; racine.dataset.ecran = e; etat(); }

  // ----- Le menu -----
  const vingtFinis = () => !!TJ.rec(220).fini;
  function prochain() { // le premier des 20 niveaux pas encore fini
    for (let n = 201; n <= 220; n++) if (TJ.unlocked(n) && !TJ.rec(n).fini) return n;
    return null;
  }
  function majSon() { const m = F.Sfx && F.Sfx.prefs.mute; $('telSon').textContent = m ? 'Son : non' : 'Son : oui'; $('telSon').setAttribute('aria-pressed', String(!m)); }
  function menu() {
    const n = prochain();
    $('telJouer').lastElementChild.textContent = n ? 'Niveau ' + (TJ.debout(n) ? n - 200 : n) + ' · ' + TJ.levelOf(n).nom : 'Choisis un niveau';
    let e = 0; for (let k = 201; k <= 220; k++) e += TJ.starsOf(k);
    $('telScore').innerHTML = `<b>★ ${e}</b> / 60`;
    majSon(); va('menu'); musique(true);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  function pleinEcran(sens) { // Android : plein écran, dans le bon sens tout seul. iPhone : ne sait pas le faire, on demande de tourner.
    if (!matchMedia('(pointer: coarse)').matches || !racine.requestFullscreen) return;
    const tient = () => (sens ? screen.orientation.lock(sens) : screen.orientation.unlock());
    (document.fullscreenElement ? Promise.resolve() : racine.requestFullscreen({ navigationUI: 'hide' })).then(tient).catch(() => {});
  }
  const avance = () => { if (ecran === 'menu') history.pushState({ tel: 1 }, ''); };   // un seul pas d'historique au-dessus du menu
  function entre(n) {
    pleinEcran('portrait');
    TJ.startLevel(n);
    avance(); va('jeu'); musique(true);
  }
  // ----- La liste des 20 niveaux -----
  function liste() {
    let tot = 0, h = '';
    for (let n = 201; n <= 220; n++) { const e = TJ.starsOf(n), ok = TJ.unlocked(n); tot += e; h += `<button type="button" data-n="${n}"${ok ? '' : ' disabled'} aria-label="Niveau ${n - 200}, ${TJ.levelOf(n).nom}, ${ok ? e + ' étoiles sur 3' : 'fermé'}"><b>${n - 200}</b><small>${ok ? '<i>' + '★'.repeat(e) + '</i>' + '★'.repeat(3 - e) : '···'}</small></button>`; }
    $('telListe').querySelector('.grille').innerHTML = h; $('telListe').querySelector('.tete span').textContent = '★ ' + tot + ' / 60';
    $('telRevoir').hidden = !vingtFinis() && !/[?&]tout\b/.test(location.search);   // ?tout=1 : toujours là, pour les tests
    TJ.showCarte(); avance(); va('liste');
  }
  TJ.surListe = liste;
  $('telListe').addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b && !b.disabled) entre(+b.dataset.n); });
  $('telListe').querySelector('.ico').onclick = () => history.back();
  $('telVingt').onclick = liste;
  // ----- La fin : la cinématique du jeu PC, puis « La suite se joue sur PC » -----
  let cine = null;
  const etape = e => { $('telFin').dataset.etape = e; };
  function fermeCine() { if (cine) { cine.remove(); cine = null; } }
  function fin() { // le cadre charge pendant que le joueur lit la question
    fermeCine(); TJ.showCarte(); avance(); etape('avant'); va('fin');
    const b = $('telCine'); b.disabled = true; b.textContent = 'Ça charge…';
    const c = cine = document.createElement('iframe'); c.title = 'La cinématique de Fuski'; c.src = '../../cine.html' + (v ? '?' + v : ''); $('telFin').querySelector('.cadreCine').append(c);
    const rate = setTimeout(() => { if (cine === c && b.disabled) { fermeCine(); etape('apres'); } }, 20000);   // réseau trop lent : on ne bloque pas le joueur
    c.addEventListener('load', async () => { try { await c.contentWindow.PRET; } catch (e) { return; } if (cine !== c) return; clearTimeout(rate); b.disabled = false; b.textContent = '▶ Regarder'; });
  }
  $('telCine').onclick = () => { // dans le geste du joueur : c'est lui qui autorise le son
    musique(false); pleinEcran(null); etape('film'); const c = cine;
    c.contentWindow.joue(() => { if (cine !== c) return; fermeCine(); etape('apres'); musique(true); });
  };
  TJ.surFin = fin;
  $('telRevoir').onclick = $('telEncore').onclick = fin;
  $('telFinMenu').onclick = () => history.back();
  // le bouton « retour » du téléphone : niveau → carte → menu, au lieu de quitter la page
  addEventListener('popstate', () => {
    fermeCine();
    if (ecran === 'liste' || ecran === 'fin') { menu(); return; }
    if (ecran !== 'jeu') return;
    if (vertical()) { liste(); history.pushState({ tel: 1 }, ''); } else if (TJ.jeu && !debout()) { TJ.showCarte(); history.pushState({ tel: 1 }, ''); } else { TJ.showCarte(); menu(); }
  });
  const versMenu = () => { TJ.showCarte(); history.back(); };
  $('telJouer').onclick = () => { const n = prochain(); if (n) entre(n); else liste(); };
  $('telIntro').onclick = () => { musique(false); lanceIntro(); };
  $('telSon').onclick = () => { if (F.Sfx) { F.Sfx.toggleMute(); majSon(); } };
  tourne.querySelector('button').onclick = versMenu;

  // ----- L'invitation à venir sur PC -----
  const fiche = $('telFiche'), fermeFiche = () => { fiche.hidden = true; $('telPC').focus(); };
  $('telPC').onclick = () => { fiche.hidden = false; $('telLien').textContent = 'Envoyer le lien'; $('telVideo').focus(); };
  fiche.onclick = e => { if (e.target === fiche || e.target.closest('.telX')) fermeFiche(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && !fiche.hidden) fermeFiche(); });
  $('telLien').onclick = $('telLien2').onclick = async e => {
    const url = 'https://muski.eu/', b = e.currentTarget;
    try {
      if (navigator.share) { await navigator.share({ title: 'Fuski', text: 'Fuski, à essayer sur ordinateur :', url }); return; }
      await navigator.clipboard.writeText(url); b.textContent = 'Lien copié ✓';
    } catch (e) { if (e.name !== 'AbortError') b.textContent = 'muski.eu'; }
  };
  $('telVideo').onclick = () => {
    const d = document.createElement('div'); d.id = 'telFilm';
    d.innerHTML = '<button type="button" class="telX" aria-label="Fermer la vidéo">✕</button><video src="../../media/fuski-promo.mp4" poster="../../media/fuski-promo.jpg" controls playsinline preload="metadata"></video>';
    document.body.appendChild(d); musique(false);
    const film = d.querySelector('video'), ferme = () => { film.pause(); d.remove(); musique(true); };
    d.querySelector('.telX').onclick = ferme; film.onended = ferme;
    film.play().catch(() => { /* lecture refusée : le joueur appuie sur Lecture */ });
  };

  // =====================================================================
  //  En jeu : les boutons sur les côtés, l'ardoise au milieu
  // =====================================================================
  const bouton = (id, txt, nom) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'ico'; b.textContent = txt; b.setAttribute('aria-label', nom); return b; };
  const col = id => { const d = document.createElement('div'); d.id = id; d.className = 'telCol'; return d; };
  const G = col('telG'), D = col('telD'), zone = document.querySelector('.ecran'), cadre = $('cadre');
  const bMenu = bouton('telRetour', '‹', 'Retour au menu'), bAide = bouton('telAide', '?', 'Relire la consigne');
  bMenu.classList.add('seulCarte'); bAide.classList.add('seulNiveau');
  bMenu.onclick = versMenu; bAide.onclick = () => TJ.indice();
  for (const id of ['bNiveaux', 'bUndo', 'bReset', 'bRetry']) $(id).classList.add('seulNiveau');
  $('bGo').classList.add('seulNiveau');
  G.append(bMenu, $('bNiveaux'), bAide, $('bUndo'), $('bReset'), $('bRetry'));
  D.append(document.querySelector('.score'), $('craie'), $('encres'), document.querySelector('.nav'), $('bGo'));
  const titres = document.querySelector('.titres'); titres.classList.add('seulCarte');
  zone.append(titres, $('noteCarte'), $('msg'));
  cadre.prepend(G); cadre.append(D);
  document.querySelectorAll('#encres small').forEach(s => { if (/^\d$/.test(s.textContent)) s.remove(); }); // numéros de touches

  // la consigne : une bulle en bas de l'ardoise, qui s'efface toute seule ou dès qu'on dessine
  let msgT = 0;
  TJ.surMsg = () => {
    const m = $('msg'); clearTimeout(msgT); m.classList.toggle('voit', !!m.textContent);
    msgT = setTimeout(() => m.classList.remove('voit'), Math.min(8000, 1600 + m.textContent.length * 48));
  };
  $('c').addEventListener('pointerdown', () => $('msg').classList.remove('voit'), true);

  // la loupe : ce que le doigt cache, dans le coin d'en face
  const loupe = document.createElement('canvas'), lx = loupe.getContext('2d'), COTE = 216; loupe.id = 'telLoupe'; loupe.width = loupe.height = COTE; zone.append(loupe);
  TJ.surImage = (cv, jeu) => {
    const cur = jeu && jeu.cur; loupe.classList.toggle('voit', !!cur); if (!cur) return;
    const p = cur.pts[cur.pts.length - 1], k = cv.width / TJ.larg, t = 110 * k;          // 110 unités du niveau dans la loupe
    if (p.x < TJ.larg * 0.42) loupe.classList.add('droite'); else if (p.x > TJ.larg * 0.58) loupe.classList.remove('droite');
    lx.fillStyle = '#1c2622'; lx.fillRect(0, 0, COTE, COTE);
    lx.drawImage(cv, p.x * k - t / 2, p.y * k - t / 2, t, t, 0, 0, COTE, COTE);
  };

  // =====================================================================
  //  L'intro et le fond du menu
  // =====================================================================
  const cv = $('telCv'), g = cv.getContext('2d');
  let w = 0, h = 0, S = null, motif = {}, fond = null, t0 = 0, sonA = 0, derniere = 0;
  const T_TRAIT = [0.3, 1.8], T_TRAPPE = 1.7, T_LACHE = 2.7;
  function craie(c) { // couleur trouée, avec du grain
    if (motif[c]) return motif[c];
    const k = document.createElement('canvas'); k.width = k.height = 64; const q = k.getContext('2d'); q.fillStyle = c; q.fillRect(0, 0, 64, 64);
    const d = q.getImageData(0, 0, 64, 64); for (let i = 3; i < d.data.length; i += 4) { const a = Math.random(); d.data[i] = a < 0.16 ? 40 : Math.round(135 + 120 * a); }
    q.putImageData(d, 0, 0); return (motif[c] = g.createPattern(k, 'repeat'));
  }
  // La scène, pour la taille d'écran du moment : la courbe, le titre, et toute la glissade calculée d'avance
  function scene() {
    const dpr = Math.min(2, devicePixelRatio || 1), haut = innerHeight > innerWidth;
    w = innerWidth; h = innerHeight; cv.width = w * dpr; cv.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); motif = {};
    const P = (haut ? [[.1, .31], [.17, .40], [.32, .475], [.52, .49], [.74, .44], [.95, .345]] : [[.09, .36], [.135, .56], [.2, .72], [.29, .775], [.45, .74], [.7, .6], [.96, .4]]).map(([x, y]) => [x * w, y * h]);
    const C = []; for (let i = 0; i < P.length - 1; i++) { const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c;
      for (let k = 0; k < 40; k++) { const u = k / 40, f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u); C.push([f(0), f(1)]); } }
    C.push(P[P.length - 1]);
    const L = [0]; for (let i = 1; i < C.length; i++) L.push(L[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1]));
    const long = L[L.length - 1], r = Math.max(13, Math.min(24, Math.min(w, h) * 0.056));
    const en = s => { let i = 1; while (i < L.length - 1 && L[i] < s) i++; const u = (s - L[i - 1]) / (L[i] - L[i - 1]), a = C[i - 1], b = C[i], e = L[i] - L[i - 1]; return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, tx: (b[0] - a[0]) / e, ty: (b[1] - a[1]) / e }; };
    const sur = s => { const p = en(s); return { x: p.x + p.ty * r, y: p.y - p.tx * r, a: Math.atan2(p.ty, p.tx) }; };
    // la physique : chute, un rebond, puis glissade dans la cuvette ; elle se calme après l'aller
    const film = [], dt = 1 / 120, G0 = Math.min(w, h) * 2.6, s0 = long * 0.03, dep = sur(s0), trappe = { x: dep.x, y: Math.max(r + 14, dep.y - h * (haut ? 0.1 : 0.2)) };
    let y = trappe.y, vy = 0, choc = 0, s = s0, vs = 0, retour = false, calme = 0, chocs = [];
    for (let i = 0; i < 120 * 9 && calme < 0.12; i++) {
      if (choc < 2) { vy += G0 * dt; y += vy * dt; if (y >= dep.y) { y = dep.y; vy *= -0.34; choc++; chocs.push(i * dt); } film.push({ x: dep.x, y, a: choc ? dep.a * 0.5 : 0, v: 0 }); continue; }
      const p = en(s); vs += (G0 * p.ty - vs * (!retour ? 0.12 : p.ty < -0.1 ? 0.3 : 4)) * dt; s = Math.max(s0, Math.min(long - r, s + vs * dt)); if (vs < 0) retour = true;
      const m = sur(s); film.push({ x: m.x, y: m.y, a: m.a, v: vs });
      calme = retour && Math.abs(vs) < Math.min(w, h) * 0.09 && Math.abs(p.ty) < 0.1 ? calme + dt : 0;
    }
    const loin = Math.max(...film.map(m => m.x));
    // le titre : une ligne couché, deux lignes debout
    const lignes = haut ? ['Le trait', 'de Muski'] : ['Le trait de Muski']; g.font = '100px ' + POLICE;
    const large = Math.max(...lignes.map(l => g.measureText(l).width)), taille = Math.min(100 * w * (haut ? 0.8 : 0.7) / large, h * (haut ? 0.105 : 0.2));
    g.font = taille + 'px ' + POLICE; const lettres = [];
    lignes.forEach((l, k) => { const x0 = (w - g.measureText(l).width) / 2; [...l].forEach((c, i) => { if (c !== ' ') lettres.push({ c, x: x0 + g.measureText(l.slice(0, i)).width, y: haut ? h * 0.13 + k * taille * 1.12 : h * 0.235 }); }); });
    const tx0 = Math.min(...lettres.map(l => l.x)), tx1 = Math.max(...lettres.map(l => l.x));
    // chaque lettre s'écrit quand Muski passe dessous, à l'aller
    lettres.forEach(l => { const but = dep.x + (loin - dep.x) * (0.04 + 0.92 * (l.x - tx0) / (tx1 - tx0)); l.t = T_LACHE + dt * film.findIndex(m => m.x >= but); });
    // l'ardoise : dégradé, traces d'éponge, poussière
    fond = document.createElement('canvas'); fond.width = cv.width; fond.height = cv.height; const q = fond.getContext('2d'); q.setTransform(dpr, 0, 0, dpr, 0, 0);
    const gr = q.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h / 2, Math.max(w, h) * 0.75); gr.addColorStop(0, '#33403b'); gr.addColorStop(1, '#18201d'); q.fillStyle = gr; q.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) { const x = Math.random() * w, y1 = Math.random() * h, R = 50 + Math.random() * 130, e = q.createRadialGradient(x, y1, 0, x, y1, R); e.addColorStop(0, 'rgba(255,255,255,.035)'); e.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = e; q.fillRect(x - R, y1 - R, R * 2, R * 2); }
    for (let i = 0; i < 500; i++) { q.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`; q.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
    S = { C, L, long, r, film, dt, trappe, lettres, taille, chocs, tr: C.map(() => [(Math.random() - .5) * 1.6, (Math.random() - .5) * 1.6]), fin: T_LACHE + film.length * dt + 0.5, bas: Math.max(...lettres.map(l => l.y)), tx0, tx1: tx1 + taille * 0.4 };
  }
  function dessinMuski(m, t, r) {
    const cligne = (t % 3.4) < 0.13 ? 0.15 : 1, regard = Math.max(-1, Math.min(1, m.v / (w * 0.4)));
    g.save(); g.translate(m.x, m.y); g.rotate(m.a * 0.55);
    g.strokeStyle = '#cfd9d5'; g.lineWidth = r * 0.12; g.beginPath(); g.moveTo(0, -r); g.lineTo(-regard * r * 0.3, -r * 1.5); g.stroke();
    g.fillStyle = '#ffb547'; g.beginPath(); g.arc(-regard * r * 0.3, -r * 1.55, r * 0.17, 0, 7); g.fill();
    const c = g.createRadialGradient(-r * .4, -r * .45, r * .1, 0, 0, r); c.addColorStop(0, '#fff'); c.addColorStop(.45, '#d5dfe2'); c.addColorStop(.8, '#93a3a8'); c.addColorStop(1, '#4c5b61');
    g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.strokeStyle = craie('#ffffff'); g.lineWidth = 2; g.stroke();
    g.fillStyle = '#1a2422'; g.beginPath(); g.roundRect(-r * .72, -r * .36, r * 1.44, r * .74, r * .3); g.fill();
    g.fillStyle = '#6fe3ff'; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * r * .29 + regard * r * .16, 0, r * .14, r * .16 * cligne, 0, 0, 7); g.fill(); }
    g.restore();
  }
  function dessine(t) {
    const { C, L, long, r, film, trappe } = S, q = doux((t - T_TRAIT[0]) / (T_TRAIT[1] - T_TRAIT[0])), apres = doux((t - S.fin + 0.3) / 0.8);
    g.globalAlpha = 1; g.drawImage(fond, 0, 0, w, h); g.lineCap = g.lineJoin = 'round';
    // le trait, puis son morceau de craie
    if (q > 0) {
      let n = 1; while (n < C.length - 1 && L[n] < long * q) n++;
      g.globalAlpha = 1 - 0.62 * apres; g.strokeStyle = craie('#ffffff'); g.lineWidth = Math.max(4, r * 0.32);
      for (const k of [0, 1]) { g.beginPath(); for (let i = 0; i <= n; i++) { const d = S.tr[(i + k * 7) % S.tr.length]; g.lineTo(C[i][0] + d[0], C[i][1] + d[1]); } g.stroke(); }
      g.globalAlpha = 1;
      if (q < 1) { const [x, y] = C[n]; g.save(); g.translate(x, y); g.rotate(-0.9); g.fillStyle = '#f4f6f1'; g.beginPath(); g.roundRect(0, -r * .28, r * 2, r * .56, 3); g.fill(); g.restore(); }
    }
    // la trappe : elle descend, s'ouvre, puis s'efface
    const tr = doux((t - T_TRAPPE) / 0.4) * (1 - doux((t - T_LACHE - 1.2) / 0.5)), m = film[Math.max(0, Math.min(film.length - 1, Math.round((t - T_LACHE) / S.dt)))];
    if (tr > 0) {
      const y = trappe.y - (1 - doux((t - T_TRAPPE) / 0.4)) * r * 4, l = r * 1.7, o = t > T_LACHE ? r * 0.8 : 0, b = y + r * 1.25;
      g.globalAlpha = tr; g.strokeStyle = craie('#e6e9e4'); g.lineWidth = 2.5; g.beginPath(); g.moveTo(trappe.x, 0); g.lineTo(trappe.x, y - r * 1.9); g.moveTo(trappe.x - l, b); g.lineTo(trappe.x - l, y - r * 1.9); g.lineTo(trappe.x + l, y - r * 1.9); g.lineTo(trappe.x + l, b); g.stroke();
      g.strokeStyle = '#ff9a55'; g.lineWidth = 4; g.beginPath(); g.moveTo(trappe.x - l * .9 - o, b); g.lineTo(trappe.x - l * .12 - o, b); g.moveTo(trappe.x + l * .12 + o, b); g.lineTo(trappe.x + l * .9 + o, b); g.stroke();
      if (t < T_LACHE) { g.globalAlpha = tr; dessinMuski({ x: trappe.x, y, a: 0, v: 0 }, t, r); }
      g.globalAlpha = 1;
    }
    // le titre, lettre par lettre
    g.font = S.taille + 'px ' + POLICE; g.textBaseline = 'alphabetic';
    for (const l of S.lettres) { const u = borne((t - l.t) / 0.3); if (!u) continue; g.globalAlpha = u; g.fillStyle = 'rgba(255,255,255,.28)'; const y = l.y + (1 - doux(u)) * S.taille * 0.25; g.fillText(l.c, l.x, y); g.fillStyle = craie('#ffffff'); g.fillText(l.c, l.x, y); }
    const u = doux((t - S.fin + 0.5) / 0.5); // le soulignement ambre
    if (u) { const x0 = S.tx0, x1 = x0 + (S.tx1 - x0) * u, y = S.bas + S.taille * 0.3; g.globalAlpha = 0.9; g.strokeStyle = craie('#ffb547'); g.lineWidth = 4; g.beginPath(); g.moveTo(x0, y); g.quadraticCurveTo((x0 + x1) / 2, y + 7, x1, y - 3); g.stroke(); }
    g.globalAlpha = 1;
    if (t >= T_LACHE) { // Muski, et la poussière de craie derrière lui ; arrivé, il fait un petit saut
      const v = Math.abs(m.v); if (v > w * 0.12) for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(255,255,255,${0.5 * Math.random()})`; g.fillRect(m.x - Math.sign(m.v) * (r + Math.random() * r * 2.5), m.y + r * (0.9 - Math.random() * 0.9), 2, 2); }
      const saut = t > S.fin - 0.5 && t < S.fin ? Math.sin((t - S.fin + 0.5) / 0.5 * Math.PI) * r * 0.9 : 0, souffle = t > S.fin ? Math.sin((t - S.fin) * 2.2) * 1.2 : 0;
      dessinMuski({ x: m.x, y: m.y - saut - Math.max(0, souffle), a: m.a * (1 - apres), v: t > S.fin ? w * 0.3 * Math.sin((t - S.fin) * 0.6) : m.v }, t, r);
    }
  }
  // Les sons de l'intro : [temps, son]
  const sons = () => [[0.3, 'ecrit'], [0.95, 'ecrit'], [T_TRAPPE, 'bouton'], [2.2, 'bip'], [T_LACHE, 'lacher'], ...S.chocs.map(c => [T_LACHE + c, 'choc']), [T_LACHE + S.chocs[1] + 0.1, 'file'], [S.fin - 0.5, 'saute'], [S.fin, 'gagne']];
  let piste = [];
  function lanceIntro() { va('intro'); scene(); piste = sons(); sonA = 0; t0 = performance.now(); }
  function image(now) {
    requestAnimationFrame(image);
    if (ecran === 'jeu' || ecran === 'liste' || ecran === 'fin' || !S || document.hidden) return;
    if (ecran !== 'intro' && now - derniere < 32) return; derniere = now;      // le menu : 30 images par seconde suffisent
    const t = (now - t0) / 1000;
    if (ecran === 'touche') { dessine(0); return; }
    if (ecran === 'intro') { while (sonA < piste.length && t >= piste[sonA][0]) { const n = piste[sonA++][1]; if (t - piste[sonA - 1][0] < 0.3) TJ.SND[n](n === 'choc' ? 400 : undefined); } if (t >= S.fin + 0.3) menu(); }
    dessine(t);
  }
  $('telCv').addEventListener('click', () => { if (ecran === 'intro' && performance.now() - t0 > 400) { t0 = performance.now() - (S.fin + 1) * 1000; menu(); } });
  $('telTouche').onclick = lanceIntro;

  let retaille = 0;
  addEventListener('resize', () => { etat(); clearTimeout(retaille); retaille = setTimeout(() => { // la scène se refait à la nouvelle taille, au même moment de l'intro
    if (innerWidth === w && innerHeight === h) return; const fin = S.fin; scene();
    if (ecran !== 'intro') t0 = performance.now() - Math.max(S.fin + 1, 0) * 1000; else { piste = sons(); if (fin !== S.fin) sonA = piste.findIndex(p => p[0] > (performance.now() - t0) / 1000); if (sonA < 0) sonA = piste.length; }
  }, 120); });

  scene();
  if (TJ.direct) { va('jeu'); history.pushState({ tel: 1 }, ''); } else va('touche'); // ?niveau=N : test direct d'un niveau
  requestAnimationFrame(image);
  window.TRAIT_TEL = { get ecran() { return ecran; }, get scene() { return S; }, dessine, menu, liste, fin };   // pour les tests
})();
