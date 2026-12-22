/* Fuski · Nouveautés, lien vers muski.fr, informations légales, et tout ce que contient le fichier de sauvegarde (test V1).
   F.NEWS : la liste du bouton « Nouveautés », la plus récente en haut. Une ligne par ajout de jeu (contenu, règle, musique…) ;
   jamais les corrections ni la technique. d = date de mise en ligne (AAAA-MM-JJ), t = ce qui arrive. */
(function (F) {
  const UI = F.UI, esc = F.esc;
  F.NEWS = [
    { d: '2026-12-22', t: 'Fuski arrive sur téléphone : ouvre muski.eu sur ton mobile pour jouer au Trait de Muski. 20 niveaux faits exprès, à dessiner au doigt.' },
    { d: '2026-12-22', t: 'Le Trait de Muski est complet : 100 niveaux ! Cinq nouveaux mondes : Colosse et ses astres qui attirent, la station de Zéro, l’Arche, le Signal dans le noir, et le Brouillon qui mélange tout.' },
    { d: '2026-12-22', t: 'Le Trait de Muski : deux nouvelles craies, l’aimantée et la lourde, et une étoile d’économie plus difficile à gagner. Celles que tu as déjà restent à toi.' },
    { d: '2026-12-22', t: 'Le Trait de Muski cache un secret pour ceux qui trouvent tous les Éclats. Et un autre pour ceux qui gagnent toutes les étoiles…' },
    { d: '2026-12-21', t: 'Le Trait de Muski : un cinquième monde, Givre. Dix niveaux qui glissent, avec des stalactites, de l’eau et une craie de glace.' },
    { d: '2026-12-21', t: 'Le Trait de Muski : un quatrième monde, Brasier. Dix niveaux avec de la lave, des geysers et une craie qui résiste à la chaleur.' },
    { d: '2026-12-21', t: 'Le Trait de Muski : un troisième monde, Ocre. Dix niveaux avec du vent, du sable mou et de vieilles cuves à pousser.' },
    { d: '2026-12-21', t: 'Muski a une liste d’ordres : pendant qu’il travaille, donne-lui jusqu’à 3 missions de plus. Il les enchaîne tout seul, même quand tu n’es pas là.' },
    { d: '2026-12-21', t: 'Défi ×2 : pendant une mission, relève le défi de clics : 3, 2, 1… remplis la barre avant la fin du temps (1 à 20 secondes). Un seul essai : réussi, Muski travaille 2 fois plus vite jusqu’au bout. Et bats tes records, un classement par durée.' },
    { d: '2026-12-17', t: 'Sortie de la V1 ! Pour l’occasion, tout le monde repart d’une partie neuve.' },
    { d: '2026-12-17', t: 'Nouveau dessin en 3D. Si ton ordinateur rame, le jeu te propose la 2D.' },
    { d: '2026-12-17', t: 'Voyages plus courts : de 20 à 40 minutes selon la planète. Les navettes rapportent plus à chaque passage.' },
    { d: '2026-12-17', t: 'Fusées plus vite prêtes : grosses pièces plus rapides à fabriquer, remplissage accéléré, 6 pièces de chaque sorte au hangar.' },
    { d: '2026-12-17', t: 'Réacteur Sabatier : 3 méthalox au lieu de 2. Et pendant ton absence, les machines s’usent beaucoup moins. Une machine très usée ne perd plus qu’un quart de sa cadence.' },
    { d: '2026-12-17', t: 'Monte-charge à neuf étages : chaque amélioration ouvre une couche de roche et remonte plus vite.' },
    { d: '2026-12-17', t: 'Autel de Muski-1 : la production de chaque machine, et une bénédiction de plus à chaque nouvelle planète.' },
    { d: '2026-12-17', t: 'Vitrine complète : Muski devient doré.' },
    { d: '2026-12-17', t: 'Le Trait de Muski a sa musique.' },
    { d: '2026-12-17', t: 'Les Confins : nouveaux temps objectifs pour la troisième étoile.' }
  ];
  const date = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const der = F.NEWS[0].d + '#' + F.NEWS.length;
  F.newsNeuf = S => S.newsVu !== der;
  F.newsLu = S => { S.newsVu = der; };
  UI.newsHTML = () => {
    const jours = [...new Set(F.NEWS.map(n => n.d))];
    return `<h2>Nouveautés</h2><div class="news">${jours.map(d => `<h3>${esc(date(d))}</h3><ul>${F.NEWS.filter(n => n.d === d).map(n => `<li>${esc(n.t)}</li>`).join('')}</ul>`).join('')}</div>
      <p class="note">Ta partie est gardée à chaque mise à jour.</p><div class="acts"><button class="btn" type="button" data-act="m-close">Retour à la base</button></div>`;
  };

  /* Lien discret vers l'autre site : un bouton « i » à côté de « Chaînes », et une ligne en bas du Profil. */
  F.LIEN_FUSEES = 'https://muski.fr/';
  const lien = t => `<a href="${F.LIEN_FUSEES}" target="_blank" rel="noopener">${t}</a>`;
  UI.fuseesHTML = () => `<h2>Les vraies fusées</h2><p>Ici, on invente. Pour les vraies fusées, celles qui décollent pour de bon, il y a un autre site, fait par la même personne : ${lien('muski.fr')}.</p>
    <div class="acts"><a class="btn" href="${F.LIEN_FUSEES}" target="_blank" rel="noopener">Ouvrir muski.fr</a><button class="btn g" type="button" data-act="m-close">Rester sur Garock</button></div>`;
  UI.piedHTML = () => `<p class="pf-pied">${lien('Les vraies fusées : muski.fr')} · <button type="button" data-act="m-legal">Informations légales</button></p>`;

  /* Informations légales. F.CONTACT : adresse publique de contact, à remplir si l'éditeur en choisit une (vide = ligne absente). */
  F.CONTACT = '';
  UI.legalHTML = () => `<h2>Informations légales</h2><div class="legal">
    <h3>Éditeur</h3><p>Fuski est un jeu gratuit, édité par un particulier, à titre non professionnel. Comme le permet l’article 1-1, II de la loi n° 2004-575 du 21 juin 2004 (LCEN), son identité n’est pas affichée ici : elle est connue de l’hébergeur.${F.CONTACT ? ` Contact : ${esc(F.CONTACT)}.` : ''}</p>
    <h3>Hébergeur</h3><p>Hostinger International Limited, 61 Lordou Vironos, 6023 Larnaca, Chypre. <a href="https://www.hostinger.com/contacts" target="_blank" rel="noopener">Contact de l’hébergeur</a>.</p>
    <h3>Tes données</h3><p>Pas de compte, pas de publicité, pas de mesure d’audience, aucun cookie. Aucun service de Google ni d’un autre site n’est chargé par la page. Ta partie, ton pseudo et tes réglages sont rangés dans la mémoire de ton navigateur et ne sont envoyés nulle part. C’est nécessaire pour jouer, donc on ne te demande pas d’accord. Pour tout effacer, vide les données du site dans ton navigateur.</p>
    <p>Comme tout serveur web, celui de l’hébergement note quelques jours l’adresse IP et l’heure des visites, pour la sécurité et les pannes. Tu as un droit d’accès et d’effacement, et tu peux saisir la <a href="https://www.cnil.fr/" target="_blank" rel="noopener">CNIL</a>.</p>
    <h3>Contenu</h3><p>Le jeu, ses textes, ses dessins et ses musiques sont protégés par le droit d’auteur. Les polices sont sous licence libre SIL OFL.</p></div>
    <div class="acts"><button class="btn" type="button" data-act="m-tab:profil">Retour au Profil</button></div>`;

  /* ---------- Fichier de sauvegarde complet ----------
     L'export ne contenait que la base : les étoiles des Confins et du Trait restaient dans le navigateur. Elles voyagent maintenant avec,
     dans S._plus. À l'import, tout est reconstruit champ par champ (un fichier vient de n'importe qui), et on garde toujours le meilleur
     des deux : importer ne peut pas faire perdre une étoile. */
  const KC = () => F.PF.CLE, KT = 'fuski-trait-v1';
  const lire = k => { try { const o = JSON.parse(localStorage.getItem(k)); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } };
  F.exportPlus = S => ({ ...S, _plus: { confins: lire(KC()), trait: lire(KT) } });
  F.importPlus = plus => {
    if (!plus || typeof plus !== 'object' || F.Q.get('scenario')) return;
    const num = x => (Number.isFinite(x) && x >= 0 ? x : null), obj = o => (o && typeof o === 'object' ? o : {});
    if (plus.confins) {
      const A = lire(KC()) || { v: 1, niveaux: {} }, B = plus.confins; A.niveaux = obj(A.niveaux);
      ['introVue', 'outroVue', 'bonusFroid', 'annonceVue'].forEach(k => { if (B[k]) A[k] = true; });
      const neuf = !!B.obj2; A.obj2 = 1;
      Object.keys(F.PF.OBJ_AVANT).forEach(id => {
        const b = obj(B.niveaux)[id]; if (!b || typeof b !== 'object') return;
        const a = Object.assign({ fini: false, etoiles: 0, temps: null, eclats: [0, 0, 0], sansDegat: false, essais: 0 }, obj(A.niveaux[id])), tb = num(b.temps);
        a.fini = !!(a.fini || b.fini); a.sansDegat = !!(a.sansDegat || b.sansDegat); a.essais = Math.max(a.essais || 0, num(b.essais) || 0);
        a.eclats = [0, 1, 2].map(i => ((a.eclats || [])[i] || (Array.isArray(b.eclats) && b.eclats[i]) ? 1 : 0));
        if (tb != null && (a.temps == null || tb < a.temps)) a.temps = tb;
        if (b.tempsOk || (!neuf && tb != null && tb <= F.PF.OBJ_AVANT[id])) a.tempsOk = 1;
        A.niveaux[id] = a;
      });
      try { localStorage.setItem(KC(), JSON.stringify(A)); } catch (e) { /* stockage plein */ }
      F.PF.relire();
    }
    if (plus.trait) {
      const A = lire(KT) || { niv: {} }, nb = obj(plus.trait.niv); A.niv = obj(A.niv);
      for (let n = 1; n <= 101; n++) {
        const b = nb[n]; if (!b || typeof b !== 'object') continue;
        const a = obj(A.niv[n]), r = { ...a };
        Object.keys(b).forEach(k => { if (!/^[a-z0-9]{1,12}$/i.test(k)) return; const v = b[k]; if (v === true || v === 1) r[k] = r[k] || v; else if (r[k] == null && num(v) != null) r[k] = v; });
        A.niv[n] = r;
      }
      try { localStorage.setItem(KT, JSON.stringify(A)); F.traitRelire(); } catch (e) { /* stockage plein */ }
    }
  };
  // demande au navigateur de ne pas effacer la partie quand il manque de place (sans fenêtre sur Chrome, Edge et Safari)
  F.garderStockage = () => { try { if (navigator.storage && navigator.storage.persist && !/firefox/i.test(navigator.userAgent)) navigator.storage.persist(); } catch (e) { /* pas disponible */ } };
})(window.F);
