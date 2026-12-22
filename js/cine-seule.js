/* Fuski · la cinématique seule (cine.html), pour la version téléphone du Trait de Muski (22/12/2026).
   PRET : promesse tenue quand les dessins sont là. joue(fin) : à appeler dans un appui du joueur, sinon le téléphone garde le son coupé. */
'use strict';
(function (F) {
  // les dessins partagés (le symbole de Muski, les dégradés) vivent dans index.html : on les y prend, pour n'en avoir qu'une version
  window.PRET = fetch('index.html').then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(t => {
    const s = new DOMParser().parseFromString(t, 'text/html').querySelector('body > svg'); if (s) document.body.prepend(document.importNode(s, true));
  }).catch(() => { /* sans eux, la cinématique se joue quand même */ });
  window.joue = fin => { F.Sfx.reveille(); F.Cine.play({ mode: 'long', onEnd: fin }); };
  addEventListener('pointerup', () => F.Sfx.reveille());
})(window.F = window.F || {});
