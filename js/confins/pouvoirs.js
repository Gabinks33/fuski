/* Fuski · Les Confins · les POUVOIRS.

   Règle de tous les mondes : Muski tient UN SEUL pouvoir à la fois, déclenché par Espace (aussi X J Maj C K,
   ou B / X / Y / gâchettes à la manette). Il le prend sur un socle (capsule permanente) ; un autre socle le
   remplace. Le pouvoir est gardé après un coup. Seuls le Turbo et le blindage (modules.js) s'y ajoutent.

   ===== COMMENT AJOUTER UN POUVOIR =====
   PF.pouvoir('id', {
     nom, c, aide      fiche : nom affiché, couleur, phrase du bandeau quand on le prend
     lettre            caractère des grilles de niveau qui pose son socle (ex. 'J'). Vérifier qu'il est libre
                       dans PF.LEGENDE (monde.js) et dans les autres pouvoirs.
     icone(ctx)        pictogramme, dessiné centré dans un carré de 20 × 20 (couleur déjà choisie : fillStyle / strokeStyle)
     appui(W, p, o)    à l'appui sur Espace (o.dir = -1 | 0 | 1, o.inp = commandes). Appelé avant la gravité.
     maj?(W, p, inp, dt)  à chaque pas de physique tant qu'il est tenu (pour un pouvoir « maintenu » : lire inp.pouvoir)
     prise?(W, p) / quitte?(W, p)  quand on le prend sur un socle / quand un autre le remplace
     charge?(p, W) → 0..1 anneau de recharge du HUD rond (sans : anneau plein)
     antenne?(p) → couleur de l'antenne de Muski (sans : la couleur c)
     dessin?(ctx, p, cx, bas, R)  effet sous Muski (halo…) ; dessinApres?(…) par-dessus (étincelle…), coordonnées du monde
   });
   Puis : poser sa lettre dans une grille, ajouter un panneau d'aide si besoin, et tester dans la salle d'essai
   (?scenario=confins-m1-pouvoir : un socle de chaque pouvoir déclaré y est posé automatiquement).
   Primitives utiles du moteur : PF.pousser(W, p, dir) (poussée du réacteur), PF.ajoute(W, type, spec),
   PF.ev(W, 'nom', {...}) (événement pour le son et les effets de rendu.js), W.PH (physique du niveau). */
(function (F) {
  const PF = F.PF, C = PF.COUL, D = PF.D;

  PF.pouvoir('reacteur', {
    nom: 'Réacteur', c: C.orange, lettre: 'J',
    aide: 'Espace : poussée, même en l’air · remplace ton pouvoir',
    icone(ctx) { ctx.fillRect(-4, -8, 8, 9); ctx.beginPath(); ctx.moveTo(-4, 3); ctx.quadraticCurveTo(0, 13, 4, 3); ctx.fill(); },
    appui(W, p, o) { PF.pousser(W, p, o.dir); }, // une poussée par saut, rechargée au sol
    charge: (p, W) => p.dashCd > 0 ? 1 - p.dashCd / (W.PH.dashCd + W.PH.dashT) : 1,
    antenne: p => p.dashCd > 0 ? '#7a4a30' : C.orange
  });

  PF.pouvoir('attaque', {
    nom: 'Arc à souder', c: C.cyan, lettre: 'A',
    aide: 'Espace : tirer · remplace ton pouvoir',
    icone(ctx) { D.poly(ctx, [[2, -9], [-5, 1], [0, 1], [-2, 9], [5, -1], [0, -1]]); ctx.fill(); },
    appui(W, p) { // trois arcs au plus à l'écran, un toutes les 0,26 s
      if (p.tirCd > 0 || W.ents.filter(e => e.type === 'tir').length >= 3) return;
      p.tirCd = 0.26;
      PF.ajoute(W, 'tir', { x: p.x + p.w / 2 + p.face * 12 - 7, y: p.y + 9, vx: p.face * 600, w: 14, h: 8, vie: 0.55, ephemere: true });
      PF.ev(W, 'tir', { x: p.x + p.w / 2 + p.face * 14, y: p.y + 12, dir: p.face });
    },
    dessin(ctx, p, cx, bas, R) { D.halo(ctx, cx + p.face * 14, bas - 12, 12, C.cyan, 0.3 + 0.2 * Math.sin(R.t * 30)); },
    dessinApres(ctx, p, cx, bas) { ctx.fillStyle = '#eaffff'; ctx.fillRect(cx + p.face * 13 - 1.5, bas - 14, 3, 3); } // étincelle au bras
  });
})(window.F);
