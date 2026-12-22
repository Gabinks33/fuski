/* Fuski · accès au mini-jeu « Le trait de Muski » depuis la base.
   L'ardoise posée tout à gauche de la surface (render.js, traitSVG) l'ouvre : la base glisse vers la droite et le mini-jeu
   arrive par la gauche, en plein écran. « Retour à la base » (ou Échap) fait le chemin inverse.
   Le mini-jeu tourne dans un cadre (minijeux/trait/index.html) avec sa propre sauvegarde : rien n'est donné à la base. */
'use strict';
(function () {
  const F = window.F = window.F || {};
  const T = F.Trait = { on: false };
  const DUREE = 650;   // ms, la même dans style.css

  // pendant le mini-jeu, les touches de la base (altimètre, E, M…) ne doivent rien faire
  const avant = F.modePleinEcran || (() => false);
  F.modePleinEcran = () => avant() || T.on;

  let ecran = null, fin = null;

  T.ouvrir = function (opts = {}) {
    if (T.on) return;
    T.on = true; fin = opts.onFin || null;
    ecran = document.createElement('div'); ecran.id = 'trait-ecran';
    ecran.innerHTML = `<div class="tr-barre"><button type="button" class="tr-retour" aria-label="Retour à la base">◀ Retour à la base</button>
      <span class="tr-titre">MINI-JEU · LE TRAIT DE MUSKI</span><span class="tr-note">Échap : retour</span></div>
      <iframe title="Le trait de Muski" src="minijeux/trait/index.html"></iframe>`;
    document.body.appendChild(ecran);
    ecran.querySelector('.tr-retour').addEventListener('click', T.fermer);
    const app = document.getElementById('app');
    void ecran.offsetWidth;   // départ de l'animation
    ecran.classList.add('ouvert'); if (app) app.classList.add('glisse-trait');
    try { F.Sfx.humOff(); F.Sfx.music('trait'); } catch (e) { /* son pas encore prêt */ }
    // le cadre reçoit le clavier tout de suite (Espace, Z, R… du mini-jeu)
    const fr = ecran.querySelector('iframe');
    fr.addEventListener('load', () => {
      try { fr.contentWindow.focus(); fr.contentWindow.addEventListener('keydown', echap); } catch (e) { /* même origine attendue */ }
    });
  };

  T.fermer = function () {
    if (!T.on || !ecran) return;
    const e = ecran, app = document.getElementById('app');
    e.classList.remove('ouvert'); if (app) app.classList.remove('glisse-trait');
    setTimeout(() => { e.remove(); }, DUREE + 50);
    ecran = null; T.on = false;
    try { F.Sfx.music('usine'); } catch (er) { /* son pas encore prêt */ }
    const f = fin; fin = null; if (f) f();
  };

  // Échap ramène à la base, sauf si le mini-jeu a une fiche ouverte qui l'utilise (il n'en a pas aujourd'hui)
  function echap(e) { if (e.key === 'Escape' && T.on && !e.defaultPrevented) { e.preventDefault(); T.fermer(); } }
  addEventListener('keydown', echap);
})();
