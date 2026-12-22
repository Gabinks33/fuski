/* Fuski · détection du téléphone (décision de Gabin, 22/12/2026).
   Sur un téléphone ou une tablette tactile, muski.eu ouvre « Le trait de Muski », version mobile (minijeux/trait/js/telephone.js) :
   son intro à lui, son menu, 20 niveaux debout, la cinématique du jeu PC, et une petite invitation à venir voir Fuski sur PC.
   Chargé tout au début par index.html (qui envoie vers le mini-jeu) et par le mini-jeu lui-même. Dans la base, sur PC, le mini-jeu
   est dans un cadre : jamais de version mobile. En local, ?mobile force la version téléphone pour la tester. */
'use strict';
(function (F) {
  const h = location.hostname, local = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]', ''].includes(h) || /^(192\.168|10)\.[\d.]+$/.test(h);
  const ua = navigator.userAgent, voit = q => matchMedia(q).matches;
  // un téléphone l'est toujours (certains Samsung annoncent une souris à cause de leur stylet) ; une tablette avec une souris joue à la version PC
  const telephone = /iPhone|iPod|Android.*Mobile/i.test(ua);
  const tactile = !voit('(any-pointer: fine)') && (voit('(pointer: coarse)') || /Android|iPad|Mobile/i.test(ua));
  const force = local && new URLSearchParams(location.search).has('mobile');
  F.MOBILE = window.parent === window && (force || telephone || tactile);
  if (F.MOBILE && !/\/minijeux\//.test(location.pathname)) {
    document.documentElement.style.visibility = 'hidden';
    location.replace('minijeux/trait/index.html' + (local ? location.search : ''));
  }
})(window.F = window.F || {});
