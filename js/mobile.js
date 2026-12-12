/* Fuski · version téléphone (demande du 12/12/2026).
   Le jeu se joue au clavier et à la souris : sur un téléphone ou une tablette tactile, on ne lance pas la partie.
   On joue l'intro (F.Cine), puis un écran invite à venir sur ordinateur, avec « En savoir plus » qui ouvre
   la vidéo de présentation (media/fuski-promo.mp4, copie 720p de Video/Fuski-promo-longue.mp4).
   Rien n'est sauvegardé sur le téléphone. Sur ton PC, ?mobile force cet écran pour le tester (F.Q : local seulement). */
(function (F) {
  const fine = matchMedia('(any-pointer: fine)').matches, coarse = matchMedia('(pointer: coarse)').matches;
  const touchUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  F.MOBILE = F.Q.has('mobile') || (!fine && (coarse || touchUA));
  if (!F.MOBILE) return;

  const URL_JEU = 'muski.eu';
  let box = null;

  function videoOuvrir() {
    const v = document.createElement('div');
    v.className = 'mob-video'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Vidéo de présentation de Fuski');
    v.innerHTML = `<button class="mob-x" type="button" aria-label="Fermer la vidéo">✕</button>
      <video src="media/fuski-promo.mp4" poster="media/fuski-promo.jpg" controls playsinline preload="metadata"></video>`;
    document.body.appendChild(v);
    const vid = v.querySelector('video');
    const fermer = () => { vid.pause(); v.remove(); };
    v.querySelector('.mob-x').addEventListener('click', fermer);
    vid.addEventListener('ended', fermer);
    vid.play().catch(() => { /* lecture refusée : le joueur appuie sur Lecture */ });
  }

  async function partager(btn) {
    const lien = 'https://' + URL_JEU + '/';
    try {
      if (navigator.share) { await navigator.share({ title: 'Fuski', text: 'Fuski, à essayer sur ordinateur :', url: lien }); return; }
      await navigator.clipboard.writeText(lien); btn.textContent = 'Lien copié ✓';
    } catch (e) { /* partage annulé */ }
  }

  function ecran() {
    if (box) box.remove();
    box = document.createElement('main');
    box.className = 'mob';
    box.innerHTML = `
      <div class="mob-carte">
        <h1>FUSKI</h1>
        <p class="mob-pitch">Creuse une usine sous la planète, construis tes fusées et pose-les sur des mondes lointains, avec Muski, ton robot.</p>
        <div class="mob-pc">
          <svg viewBox="0 0 64 44" aria-hidden="true"><rect x="6" y="4" width="52" height="30" rx="3"/><path d="M2 40h60M24 34l-2 6M40 34l2 6"/></svg>
          <p><b>Fuski se joue sur ordinateur</b>, au clavier et à la souris : on pilote les fusées à la main.</p>
        </div>
        <p class="mob-invite">Viens l'essayer sur ton PC : <b>${URL_JEU}</b><br><span>Gratuit, sans inscription, directement dans le navigateur.</span></p>
        <div class="mob-btns">
          <button class="btn" type="button" id="mob-plus">▶ En savoir plus</button>
          <button class="btn g" type="button" id="mob-part">Envoyer le lien</button>
          <button class="btn g" type="button" id="mob-intro">Revoir l'intro</button>
        </div>
      </div>`;
    document.body.appendChild(box);
    document.getElementById('mob-plus').addEventListener('click', videoOuvrir);
    document.getElementById('mob-part').addEventListener('click', e => partager(e.currentTarget));
    document.getElementById('mob-intro').addEventListener('click', () => { box.remove(); box = null; intro(); });
  }

  function intro() {
    if (F.Cine && F.Cine.play) F.Cine.play({ start: true, onEnd: ecran });
    else ecran();
  }

  F.Mobile = {
    start() {
      document.body.classList.add('is-mobile');
      document.title = 'Fuski · à jouer sur ordinateur';
      intro();
    }
  };
})(window.F = window.F || {});
