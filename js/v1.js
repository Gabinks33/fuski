/* Fuski · sortie de la V1 (décision de Gabin, 17/12/2026) : tout le monde repart d'un compte vierge.
   Chargé en tout premier, par index.html et par le Trait (minijeux/trait/index.html), avant que quoi que ce soit lise une partie.
   Une seule fois par navigateur : toutes les données de progression « fuski-… » (base, Confins, Trait, intro vue, copies de secours)
   sont retirées. Les réglages restent : son, 3D ou 2D, affichage. L'ancienne progression est gardée de côté, invisible, dans
   « fuski-avant-v1 » : rien dans le jeu ne la lit, mais elle pourrait être rendue si un jour on le décide.
   Chaque partie enregistrée par la V1 porte « epoque: 'v1' » (state.js, F.save). Une partie de base sans cette marque a été
   réécrite par un onglet resté ouvert sur l'ancienne version (qui ne cédait pas la place) : elle est retirée elle aussi. */
'use strict';
(function () {
  const EPOQUE = 'v1', CLE = 'fuski-epoque', COTE = 'fuski-avant-v1';
  const GARDE = ['fuski-son', 'fuski-son-v1', 'fuski-style', 'fuski-qualite', 'fuski-qualite-auto', 'fuski-reste-3d', CLE, COTE];
  try {
    const L = window.localStorage;
    // le son repart aussi de zéro, une fois (un ancien « muet », volume à 0 ou radio sur Silence privait la V1 de musique)
    if (!L.getItem('fuski-son-v1')) { L.removeItem('fuski-son'); L.setItem('fuski-son-v1', '1'); }
    // une vraie partie : fuski-save-v1, ou une partie de test fuski-save-v1-<case> (pas le verrou d'onglet ni les copies de secours)
    const ancienne = k => /^fuski-save-v1(-(?!onglet$|secours$)[^-]+)?$/.test(k) &&!/"epoque":"v1"/.test(L.getItem(k) || '');
    let revenue = false;
    for (let i = 0; i < L.length; i++) if (ancienne(L.key(i))) revenue = true;
    if (L.getItem(CLE) === EPOQUE && !revenue) return;   // déjà fait, et rien d'ancien n'est revenu
    const vieux = {};
    for (let i = 0; i < L.length; i++) { const k = L.key(i); if (k && k.startsWith('fuski-') && !GARDE.includes(k)) vieux[k] = L.getItem(k); }
    Object.keys(vieux).forEach(k => L.removeItem(k));
    // la première copie mise de côté reste celle qu'on garde (la plus complète)
    if (Object.keys(vieux).length && !L.getItem(COTE)) { try { L.setItem(COTE, JSON.stringify({ t: Date.now(), cles: vieux })); } catch (e) { /* pas de place : la partie neuve d'abord */ } }
    L.setItem(CLE, EPOQUE);
  } catch (e) { /* stockage bloqué : rien à effacer, le jeu le dit lui-même */ }
})();
