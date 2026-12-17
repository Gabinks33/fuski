/* Fuski · qualité d'affichage (demande de Gabin, 17/12/2026 : « que ce soit fluide sur tous les navigateurs »).
   Le choix du joueur (Profil › Affichage) : 'auto' (d'origine), 'belle' ou 'fluide'. Gardé par ordinateur, à part de la partie.
   Ce que la page applique, <html data-q> (règles à la fin de style.css) :
     belle   tout est animé ;
     leger   lampes, gouttes, reflets, étoiles, herbes et nuages ne bougent plus ; machines, Muski et alertes continuent ;
     fluide  les machines aussi sont figées (leurs voyants et leurs barres vivent toujours).
   Un seul élément qui bouge fait repeindre tout l'étage : c'est cela qui coûte, en 2D comme en 3D. Firefox y est trois à cinq
   fois plus lent que Chrome : même un bon ordinateur y a besoin du niveau fluide sur une grande base.
   En auto, la page mesure sa vitesse quand la base est visible. Trop lente deux fois de suite, elle descend d'un niveau (de deux si
   elle est très lente), le dit en une ligne, et s'en souvient 7 jours ; puis elle retente.
   Alerte « passer en 2D » (demande de Gabin, 17/12/2026) : seulement en 3D, quand ça rame en vol ou dans les Confins, ou sur la base
   malgré l'allègement. Elle ne prend jamais le clavier. « Rester en 3D » la fait taire pour de bon sur cet ordinateur. */
'use strict';
(function (F) {
  const CLE = 'fuski-qualite', CLE_AUTO = 'fuski-qualite-auto', CLE_3D = 'fuski-reste-3d', JOURS = 7, NIV = ['belle', 'leger', 'fluide'];
  const lit = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const ecrit = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* stockage bloqué : le choix tient jusqu'à la fermeture */ } };
  const Q = F.Qualite = { SEUIL: 45, SEUIL_BAS: 25, FENETRE: 2500, CALME: 2500 };
  Q.choix = ['belle', 'fluide'].includes(lit(CLE)) ? lit(CLE) : 'auto';
  // niveau trouvé par la mesure, gardé sous la forme « niveau:date »
  let auto = 0;
  { const m = /^([12]):(\d+)$/.exec(lit(CLE_AUTO) || ''), age = m ? Date.now() - m[2] : -1; if (age >= 0 && age < JOURS * 864e5) auto = +m[1]; }
  Q.niveau = () => Q.choix === 'auto' ? NIV[auto] : Q.choix;
  const applique = () => { document.documentElement.dataset.q = Q.niveau(); };
  applique();

  // écrans très fins : dessiner les vols et les Confins à la taille normale coûte jusqu'à quatre fois moins
  Q.dpr = () => Q.niveau() === 'belle' ? Math.min(2, window.devicePixelRatio || 1) : 1;

  Q.choisir = c => {
    Q.choix = c; ecrit(CLE, c === 'auto' ? null : c);
    if (c === 'auto') { auto = 0; ecrit(CLE_AUTO, null); }        // on remesure depuis le début
    applique(); raz(0);
  };

  /* ---------- Mesure ---------- */
  let avant = 0, debut = 0, t = 0, n = 0, lents = 0;
  function raz(now) { avant = 0; debut = now; t = 0; n = 0; lents = 0; }
  // appelée à chaque image par main.js ; visible = la base est à l'écran, sans fenêtre ni vol par-dessus
  Q.mesure = (now, visible) => {
    if (visible && attente && !document.hidden) alerte();            // vue en vol, pas encore répondue : on la repose ici, au calme
    if ((Q.choix === 'belle' || Q.niveau() === 'fluide') && (!F.beau || reste) || !visible || document.hidden) { if (debut) raz(0); return; }
    if (!debut) { raz(now); return; }
    if (now - debut < Q.CALME) { avant = now; return; }           // arrivée sur la base, retour d'un vol : on laisse passer
    const d = now - avant; avant = now;
    if (d > 1000) { raz(now); return; }                           // onglet caché, PC en veille
    t += Math.min(d, 150); n++;                                   // un arrêt isolé (un redessin) ne compte pas pour une lenteur
    if (t < Q.FENETRE) return;
    const ips = n * 1000 / t; t = 0; n = 0; Q.ips = Math.round(ips);
    if (ips >= Q.SEUIL) { lents = 0; return; }
    if (++lents < 2) return;
    if (Q.niveau() === 'fluide' || Q.choix === 'belle') { raz(now); alerte(); return; }   // 3D Full choisie : on ne fige rien, on propose la 2D
    auto = ips < Q.SEUIL_BAS ? 2 : auto + 1;
    ecrit(CLE_AUTO, auto + ':' + Date.now()); applique(); raz(now);
    if (F.UI && F.UI.toast) F.UI.toast('Affichage allégé pour rester fluide. Réglage dans le Profil.');
  };

  // la même mesure en vol et dans les Confins : trois fois de suite, une explosion ou un chargement ne compte pas
  let jA = 0, jD = 0, jT = 0, jN = 0, jL = 0;
  Q.mesureJeu = (now, joue) => {
    if (!joue || !F.beau || reste || document.hidden) { if (jD) { jD = 0; ote(); } return; }
    if (!jD) { jD = now; jT = jN = jL = 0; ote(); return; }
    if (now - jD < Q.CALME) { jA = now; return; }
    const d = now - jA; jA = now;
    if (d > 1000) { jD = 0; return; }
    jT += Math.min(d, 150); jN++;
    if (jT < Q.FENETRE) return;
    const ips = jN * 1000 / jT; jT = 0; jN = 0; Q.ipsJeu = Math.round(ips);
    if (ips >= Q.SEUIL) { jL = 0; return; }
    if (++jL === 3) { attente = true; alerte(15000); }
  };

  /* ---------- L'alerte « passer en 2D » ---------- */
  let reste = !!lit(CLE_3D), attente = false, minuteur = 0;
  function ote() { clearTimeout(minuteur); const b = document.getElementById('alerte-2d'); if (b) b.remove(); }
  function alerte(duree) {
    if (!F.beau || reste || document.getElementById('alerte-2d') || document.getElementById('sauve-ko')) return;
    const b = document.createElement('div'); b.id = 'alerte-2d'; b.setAttribute('role', 'status');
    b.innerHTML = '<p><b>Le jeu ralentit ?</b> La 3D demande un navigateur plus performant. La 2D est plus fluide, et tu peux revenir en 3D quand tu veux.</p><button class="btn" type="button">Passer en 2D</button><button class="btn g" type="button">Rester en 3D</button>';
    // en vol ou dans les Confins, Espace et Entrée restent au jeu : un clic ne donne jamais le clavier à l'alerte
    ['pointerdown', 'mousedown', 'touchstart'].forEach(t => b.addEventListener(t, e => { e.stopPropagation(); if (t === 'mousedown') e.preventDefault(); }));
    const [oui, non] = b.querySelectorAll('button');
    if (duree) { oui.tabIndex = non.tabIndex = -1; minuteur = setTimeout(ote, duree); }
    oui.addEventListener('click', e => { e.stopPropagation(); attente = false; ote(); F.setStyle(false).then(() => { F.redraw(); F.UI.toast('Affichage 2D. Le bouton 3D, en haut, permet de revenir.'); }); });
    non.addEventListener('click', e => { e.stopPropagation(); attente = false; reste = true; ecrit(CLE_3D, '1'); ote(); });
    document.body.appendChild(b);
  }
  Q.oublie = () => { attente = false; ote(); };   // le joueur a changé de style lui-même

  /* ---------- Le réglage, dans le Profil ---------- */
  /* Demande de Gabin (17/12) : 2D, 3D Low (décors et machines figés), 3D Full (tout animé).
     Sans choix du joueur (auto), la 3D Full s'allège seule en 3D Low si le jeu ralentit. */
  Q.vue = () => !F.beau ? '2d' : Q.niveau() === 'belle' ? 'full' : 'low';
  const TX = {
    '2d': () => 'Dessin simple, le plus fluide.',
    low: () => '3D avec décors et machines figés à l’image. La production ne change pas.',
    full: () => Q.choix === 'belle' ? '3D, tout est animé. Si le jeu ralentit, il te propose la 2D.' : '3D, tout est animé. Si le jeu ralentit, il passe tout seul en 3D Low.'
  };
  Q.html = () => { const v = Q.vue(); return `<div class="pf-q"><span id="pf-q-t">Affichage</span><div class="tabs" role="group" aria-labelledby="pf-q-t">${[['2d', '2D'], ['low', '3D Low'], ['full', '3D Full']].map(([k, nom]) => `<button type="button" data-act="m-q-${k}" aria-pressed="${v === k}">${nom}</button>`).join('')}</div></div><p class="note">${TX[v]()}</p>`; };
})(window.F);
