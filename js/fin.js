/* Fuski · la fin (retours de test 5).
   F.Fin.reveil(S, pick) : écran partagé. En haut l'Arche qui s'allume, en bas Garock et ses bestioles, Muski au milieu
     qui lève et baisse la tête. Survoler une moitié l'éclaire et Muski se penche vers elle ; un clic choisit : pick('part' | 'reste').
   F.Fin.outro(S, choice, onEnd) : 45 s de cinématique dans le style de l'intro (Échap passe, Espace met en pause). */
(function (F) {
  const Fin = F.Fin = {};
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const ease = p => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const segE = (t, a, b) => ease(seg(t, a, b));
  const lerp = (a, b, p) => a + (b - a) * p;
  const rng = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4242);
  const snd = n => F.Sfx && F.Sfx.play && F.Sfx.play(n);
  const talk = (t, v = 'muski') => F.Sfx && F.Sfx.babble && F.Sfx.babble(t, v);

  const stars = (n, w, h, r, op) => { let s = ''; for (let i = 0; i < n; i++) s += `<circle cx="${(rng() * w).toFixed(0)}" cy="${(rng() * h).toFixed(0)}" r="${(rng() * r + 0.4).toFixed(1)}" fill="#fff" opacity="${(rng() * op + 0.1).toFixed(2)}"${i % 6 === 0 ? ` class="cn-tw" style="animation-delay:-${(rng() * 3).toFixed(1)}s"` : ''}/>`; return s; };
  const BETE = `<g class="cn-legs"><path d="M-4 2l-2 3M0 2v3M4 2l2 3" stroke="#1a1410" stroke-width="1"/></g><ellipse cx="0" cy="0" rx="6" ry="3.6" fill="#7a5a8a" stroke="#2b1f30" stroke-width=".8"/><path d="M0 -3.6v7" stroke="#2b1f30" stroke-width=".6"/><circle cx="6.5" cy="-.5" r="2" fill="#3a2a40"/><circle cx="7.3" cy="-1" r=".6" fill="#ffcf5c"/><path d="M8 -2l3 -3M8 -1.5l3.5 -1.5" stroke="#3a2a40" stroke-width=".6"/>`;
  // Muski, pieds en (0,0), tête mobile (classe rv-head) et yeux mobiles (rv-eyes)
  const MUSKI = (arm = '') => `<g class="rv-head"><line x1="0" y1="-32" x2="0" y2="-26" stroke="#dbe7e1" stroke-width="1.5"/><circle class="rv-ball" cx="0" cy="-31" r="2.4" fill="#ffb547"/>
      <rect x="-14" y="-26" width="28" height="22" rx="6" fill="#dbe7e1" stroke="#9fb3aa" stroke-width=".6"/><rect x="-10" y="-21" width="20" height="9" rx="4" fill="#0f1513"/>
      <g class="rv-eyes"><circle cx="-4" cy="-16.5" r="2" fill="#46e0a0"/><circle cx="4" cy="-16.5" r="2" fill="#46e0a0"/></g></g>${arm}
      <rect x="-8" y="-4" width="5" height="4" rx="1" fill="#9fb3aa"/><rect x="3" y="-4" width="5" height="4" rx="1" fill="#9fb3aa"/>`;
  // Garock au crépuscule : sol, base, balise, bestioles (largeur 1000, sol à y = gy)
  function garockScene(gy, o = {}) {
    let s = `<defs><linearGradient id="${o.id}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1430"/><stop offset=".7" stop-color="#7a3a2a"/><stop offset="1" stop-color="#e08a4a"/></linearGradient></defs>
      <rect x="-200" y="${gy - 600}" width="1400" height="600" fill="url(#${o.id}-sky)"/>${o.stars ? `<g opacity=".7">${stars(40, 1000, gy - 120, 1.1, 0.6)}</g>` : ''}
      <path d="M-200 ${gy - 40}L60 ${gy - 70}L130 ${gy - 52}L260 ${gy - 90}L340 ${gy - 60}L520 ${gy - 75}L640 ${gy - 48}L800 ${gy - 95}L900 ${gy - 64}L1200 ${gy - 80}V${gy}H-200z" fill="#5a3424"/>
      <rect x="-200" y="${gy}" width="1400" height="400" fill="#8a5a2a"/><rect x="-200" y="${gy}" width="1400" height="400" fill="url(#rock)"/><path d="M-200 ${gy}H1200" stroke="#b07a3a" stroke-width="2"/>`;
    // base : silos, usine, pas de tir
    s += `<g fill="#2a1d18" stroke="#1a120e">`;
    for (let i = 0; i < 3; i++) s += `<rect x="${120 + i * 30}" y="${gy - 58}" width="24" height="58" rx="10"/>`;
    s += `<rect x="240" y="${gy - 40}" width="80" height="40"/><rect x="290" y="${gy - 70}" width="12" height="32"/><path d="M700 ${gy}L712 ${gy - 110}H722L734 ${gy}z"/><rect x="690" y="${gy - 6}" width="60" height="6"/></g>`;
    s += `<g fill="#ffcf5c">${[[130, 20], [160, 30], [190, 22], [252, 16], [276, 16], [300, 16], [717, 60], [717, 90]].map(([x, d], i) => `<rect class="cn-blink" style="animation-delay:-${i * 0.37}s" x="${x}" y="${gy - d - 4}" width="4" height="3"/>`).join('')}</g>`;
    // balise
    s += `<g transform="translate(${o.bx || 880} ${gy})"><path d="M-10 0L-3 -60H3L10 0z" fill="#3a2a24"/><circle cx="0" cy="-64" r="5" fill="${o.beacon ? '#ffb547' : '#5d4a3a'}" ${o.beaconId ? `id="${o.beaconId}"` : ''}/>
      ${o.beacon !== false ? `<g ${o.waveId ? `id="${o.waveId}"` : ''}><circle class="cn-wave" cx="0" cy="-64" r="16" fill="none" stroke="#ffb547" stroke-width="2"/><circle class="cn-wave sm" style="animation-delay:-1.4s" cx="0" cy="-64" r="16" fill="none" stroke="#ffb547" stroke-width="2"/></g>` : ''}</g>`;
    // bestioles
    [[380, 1.6, 0], [450, 1.3, 1], [560, 1.8, 0], [610, 1.2, 1], [820, 1.5, 0]].forEach(([x, k, f], i) => {
      s += `<g transform="translate(${x} ${gy - 3}) scale(${k * (o.bk || 1)})"><g class="rv-bete" style="animation-delay:-${i * 1.3}s;animation-duration:${6 + i}s"><g transform="scale(${f ? -1 : 1} 1)">${BETE}</g></g></g>`;
    });
    return s;
  }

  /* ================= le réveil : écran partagé ================= */
  const LINES = {
    part: ['Là-haut… je crois que c’est chez moi.', 'Ces caissons… je les ai déjà vus. De l’intérieur ?', 'La Flottille. Elle m’attend depuis longtemps.'],
    reste: ['Et les bestioles ? Qui leur dira bonjour ?', 'Ma balise. Mes silos. Mon sable.', 'Quelqu’un doit garder la maison.']
  };
  let rv = null;
  Fin.reveil = (S, pick) => {
    if (rv) return;
    const Fi = F.FIN;
    rv = document.createElement('div'); rv.id = 'fin-rv'; rv.className = 'rv'; rv.setAttribute('role', 'dialog'); rv.setAttribute('aria-label', 'Le réveil : le choix de Muski');
    const top = `<svg viewBox="0 0 1000 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect x="-200" y="-200" width="1400" height="800" fill="#04060a"/>${stars(110, 1000, 320, 1.3, 0.8)}
      <circle cx="930" cy="430" r="260" fill="#8a5a2a"/><circle cx="930" cy="430" r="260" fill="none" stroke="#f2b134" stroke-opacity=".35" stroke-width="6"/><ellipse cx="930" cy="430" rx="330" ry="40" fill="none" stroke="#f2b134" stroke-opacity=".3" stroke-width="3" transform="rotate(-12 930 430)"/>
      <g class="rv-arche" transform="translate(470 150) scale(1.45)">${F.archeArt(S, 'live')}
        <g class="rv-lights">${Array.from({ length: 14 }, (_, i) => `<circle cx="${F.beau ? -14.6 + (i >> 1) * 16 : -80 + i * 13}" cy="${(i % 2 ? -6 : 6) * (F.beau ? 2 : 1)}" r="2.2" fill="#fff3c4" style="animation-delay:${(0.4 + i * 0.22).toFixed(2)}s"/>`).join('')}</g></g></svg>`;
    const bot = `<svg viewBox="0 0 1000 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${garockScene(250, { id: 'rvg', stars: true, beacon: true })}</svg>`;
    rv.innerHTML = F.B.cine(`<div class="rv-intro" id="rv-intro"><h2>Le réveil</h2><p id="rv-wake"></p><button class="btn" type="button" id="rv-next">Continuer</button></div>
      <button type="button" class="rv-half top" data-c="part" aria-label="${esc(Fi.part.n)} : ${esc(Fi.part.d)}">${top}<span class="rv-lab"><b>${esc(Fi.part.n)}</b><small>${esc(Fi.part.d)}</small></span></button>
      <button type="button" class="rv-half bot" data-c="reste" aria-label="${esc(Fi.reste.n)} : ${esc(Fi.reste.d)}">${bot}<span class="rv-lab"><b>${esc(Fi.reste.n)}</b><small>${esc(Fi.reste.d)}</small></span></button>
      <div class="rv-mid" aria-hidden="true"><svg viewBox="-40 -50 80 60"><g class="rv-mu">${MUSKI()}</g></svg><div class="rv-bub" id="rv-bub"></div></div>
      <div class="rv-q">Qui rallume le signal ?</div>`, 'garock', 'reveil');
    document.body.appendChild(rv);
    if (F.Sfx && F.Sfx.music) F.Sfx.music(null);
    if (F.Sfx && F.Sfx.finMode) F.Sfx.finMode(true); // test 8 : plus que la musique de fin et Muski
    if (F.Sfx && F.Sfx.finale) F.Sfx.finale(true); // test 9 : une seule musique, du clic jusqu'au générique
    // 1) le texte du réveil, puis l'écran partagé
    const wake = $('rv-wake'); let n = 0, auto = false; const txt = Fi.wake;
    const typer = setInterval(() => { n = Math.min(txt.length, n + 1); wake.textContent = txt.slice(0, n); if (n >= txt.length) clearInterval(typer); }, 48); // test 6 : défile plus lentement
    const go = () => { clearInterval(typer); rv.classList.add('rv-on'); auto = true; rv.querySelector('.rv-half.top').focus(); auto = false; snd('orbit'); }; // test 7 : le focus automatique ne fait pas parler Muski
    $('rv-next').addEventListener('click', () => { if (n < txt.length) { n = txt.length; wake.textContent = txt; clearInterval(typer); } else go(); });
    $('rv-next').focus();
    // 2) survol : la moitié s'éclaire, Muski se penche, une petite phrase
    let cur = '', li = { part: 0, reste: 0 }; // auto : déclaré plus haut
    const hov = c => {
      if (c === cur || !rv.classList.contains('rv-on')) return; cur = c; rv.dataset.h = c;
      if (!c) return;
      const t = LINES[c][li[c]++ % LINES[c].length], b = $('rv-bub'); b.textContent = t; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); talk(t);
    };
    rv.querySelectorAll('.rv-half').forEach(h => {
      h.addEventListener('pointerenter', () => hov(h.dataset.c)); h.addEventListener('focus', () => { if (!auto) hov(h.dataset.c); });
      h.addEventListener('pointerleave', () => hov(''));
      h.addEventListener('click', () => { if (!rv.classList.contains('rv-on')) return; const c = h.dataset.c; rv.remove(); rv = null; pick(c); });
    });
  };

  /* ================= l'outro (45 s) ================= */
  const DUR = 45;
  let el = null, raf = 0, T = 0, last = 0, paused = false, opts = {}, fired = 0, EV = [];
  function build(S, ch) {
    const part = ch === 'part';
    return `<svg id="ou-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g id="ou-space"><rect x="-400" y="-400" width="2400" height="1700" fill="#04060a"/>
        <g id="ou-stars">${stars(260, 2400, 1300, 1.4, 0.8)}</g>
        <g id="ou-warp" opacity="0">${Array.from({ length: 60 }, () => { const y = (rng() * 900).toFixed(0), x = (rng() * 1600).toFixed(0); return `<line x1="${x}" y1="${y}" x2="${+x + 1}" y2="${y}" stroke="#cfe6ff" stroke-width="${(rng() * 1.6 + 0.4).toFixed(1)}" stroke-linecap="round"/>`; }).join('')}</g>
        <g id="ou-col"><circle cx="1260" cy="1250" r="620" fill="#8a5a2a"/><path d="M640 1150Q1260 1050 1880 1150" stroke="#b07a3a" stroke-width="22" fill="none" opacity=".5"/><path d="M660 1230Q1260 1140 1870 1230" stroke="#5a3424" stroke-width="14" fill="none" opacity=".5"/>
          <circle cx="1260" cy="1250" r="620" fill="none" stroke="#f2b134" stroke-opacity=".35" stroke-width="10"/><ellipse cx="1260" cy="1250" rx="800" ry="90" fill="none" stroke="#f2b134" stroke-opacity=".28" stroke-width="5" transform="rotate(-10 1260 1250)"/></g>
        <g id="ou-ar"><ellipse id="ou-fl" cx="-124" cy="0" rx="40" ry="12" fill="#7fc4ff" opacity="0"/><ellipse id="ou-fl2" cx="-130" cy="0" rx="20" ry="6" fill="#e8f6ff" opacity="0"/>${F.archeArt(S, 'live')}
          <g id="ou-lights">${Array.from({ length: 14 }, (_, i) => `<circle cx="${F.beau ? -14.6 + (i >> 1) * 16 : -80 + i * 13}" cy="${(i % 2 ? -6 : 6) * (F.beau ? 2 : 1)}" r="${F.beau ? 1.7 : 2}" fill="#fff3c4" opacity="0"/>`).join('')}</g>
          ${part ? `<g id="ou-mw" opacity="0" transform="translate(104 3) scale(.22)">${MUSKI()}</g>` : ''}
          <g id="ou-pod" opacity="0"><path d="M-8 -5H6Q12 -5 13 0Q12 5 6 5H-8z" fill="#e6e8ef" stroke="#2b2d42" stroke-width=".8"/><circle cx="6" cy="0" r="2" fill="#46e0a0"/></g></g>
      </g>
      <g id="ou-surf" opacity="0"><g transform="scale(1.6)">${garockScene(450, { id: 'oug', stars: true, beacon: !part, beaconId: 'ou-bc', waveId: 'ou-wave', bk: 1.4, bx: 900 })}</g>
        <circle id="ou-glow" cx="0" cy="0" r="16" fill="#7fc4ff" opacity=".25"/><circle id="ou-dot" cx="0" cy="0" r="4" fill="#e8f6ff"/><path id="ou-trail" d="" stroke="#cfe6ff" stroke-width="2" fill="none" opacity=".5"/>
        ${!part ? `<g id="ou-mu" transform="translate(1330 720) scale(3.4)"><g class="rv-mu up">${MUSKI('<g id="ou-arm"><rect x="12" y="-18" width="10" height="3.4" rx="1.7" fill="#9fb3aa"/></g>')}</g></g>` : ''}
      </g></svg>
      <div class="ou-cap" id="ou-cap"></div><div class="ou-bub" id="ou-bub"></div>
      <div class="cn-title ou-title" id="ou-title"><h1>FUSKI</h1><p id="ou-sub"></p><p class="ou-thx" id="ou-thx">Merci d’avoir joué</p></div>
      <div class="cn-black" id="ou-black"></div><div class="cn-pause" id="ou-pause" hidden>PAUSE · Espace pour reprendre</div>
      <button type="button" class="cn-skip" id="ou-skip">Passer <small>Échap</small></button><div class="cn-prog"><i id="ou-prog"></i></div>`;
  }
  const cap = t => { const c = $('ou-cap'); if (!c) return; c.textContent = t; c.classList.remove('on'); void c.offsetWidth; if (t) c.classList.add('on'); };
  const bub = t => { const c = $('ou-bub'); if (!c) return; c.textContent = t; c.classList.remove('on'); void c.offsetWidth; if (t) { c.classList.add('on'); talk(t); } };
  function events(S, ch) {
    const part = ch === 'part';
    return [
      [0.6, () => cap('Orbite de Colosse. Les soixante modules ronronnent.')],
      [4.5, () => cap('Un à un, les caissons s’ouvrent. Cent quarante ans de sommeil.')],
      [8, () => bub(part ? 'Poste de copilote : réservé. Par moi. J’ai mis mon nom dessus.' : 'Je redescends. Quelqu’un doit garder la maison.')],
      [11.5, () => { cap(''); snd('orbit'); }],
      [13, () => bub(part ? 'Moteurs chauds, cuves pleines. Je n’ai rien oublié, cette fois.' : 'Bon vent, l’Arche. Ne m’oubliez pas. Moi, je ne vous oublierai plus.')],
      [18, () => cap(part ? 'Derrière eux, Garock rapetisse, ses usines encore allumées.' : 'L’Arche prend de la vitesse. Une petite capsule, elle, redescend vers Garock.')],
      [23, () => { cap(''); bub(''); }],
      [26.5, () => cap('Garock, le soir.')],
      [29, () => bub(part ? 'Tu sais ce qui est bien, maintenant ? Je me souviens de tout. Même de mes erreurs.' : 'Je garde la maison. Je fais la poussière. Enfin, le sable.')],
      [33, () => { if (!part) snd('ok'); bub(part ? 'Les bestioles, gardez la balise allumée. On reviendra.' : 'Le signal part. Un jour, quelqu’un l’entendra.'); }],
      [36.5, () => { bub(''); cap(''); }],
      [37.5, () => { if (F.Sfx && F.Sfx.finaleChime) F.Sfx.finaleChime(); }]
    ];
  }
  function draw(t) {
    const part = opts.choice === 'part', A = $('ou-ar');
    // espace (0–26 s)
    const go = segE(t, 14, 26), shake = t > 11.5 && t < 15 ? Math.sin(t * 60) * 2 * (1 - seg(t, 13, 15)) : 0;
    const ax = lerp(640, 1950, Math.pow(go, 1.6)) + shake, ay = lerp(430, 260, go), sc = lerp(2.6, 0.6, go) * (1 + 0.03 * Math.sin(t * 0.6));
    if (A) A.setAttribute('transform', `translate(${ax.toFixed(1)} ${ay.toFixed(1)}) scale(${sc.toFixed(3)})`);
    $('ou-col').setAttribute('transform', `translate(${(lerp(0, -900, go) - t * 3).toFixed(1)} ${lerp(0, 420, go).toFixed(1)})`);
    $('ou-stars').setAttribute('transform', `translate(${(-t * 8 - 600 * go).toFixed(1)} ${(-200 + 40 * go).toFixed(1)})`);
    const warp = seg(t, 17, 24) * (1 - seg(t, 25, 26.5));
    const W = $('ou-warp'); W.setAttribute('opacity', warp.toFixed(2)); W.querySelectorAll('line').forEach((l, i) => l.setAttribute('x2', (+l.getAttribute('x1') - 1 - warp * (60 + (i % 7) * 30)).toFixed(0)));
    // lumières des caissons (4–11 s) et moteurs (11,5 s +)
    $('ou-lights').querySelectorAll('circle').forEach((c, i) => c.setAttribute('opacity', (seg(t, 4 + i * 0.4, 4.6 + i * 0.4) * (0.6 + 0.4 * Math.sin(t * 3 + i))).toFixed(2)));
    const ig = seg(t, 11.5, 14), fl = ig * (1 + 0.12 * Math.sin(t * 40));
    $('ou-fl').setAttribute('rx', (30 + 90 * fl).toFixed(1)); $('ou-fl').setAttribute('cx', (-124 - 60 * fl).toFixed(1)); $('ou-fl').setAttribute('opacity', (0.75 * ig).toFixed(2));
    $('ou-fl2').setAttribute('rx', (12 + 40 * fl).toFixed(1)); $('ou-fl2').setAttribute('cx', (-118 - 30 * fl).toFixed(1)); $('ou-fl2').setAttribute('opacity', (0.9 * ig).toFixed(2));
    if (part) { const mw = $('ou-mw'); mw.setAttribute('opacity', seg(t, 6.5, 7.5).toFixed(2)); }
    else { const p = seg(t, 9, 22), pod = $('ou-pod'); pod.setAttribute('opacity', (p > 0 && p < 1 ? 1 : 0).toString()); pod.setAttribute('transform', `translate(${lerp(-20, -150, p).toFixed(1)} ${lerp(14, 140, p * p).toFixed(1)}) rotate(${(140 * p).toFixed(0)})`); }
    // surface (26 s +)
    const sf = seg(t, 25.5, 27);
    $('ou-surf').setAttribute('opacity', sf.toFixed(2)); $('ou-space').setAttribute('opacity', (1 - sf).toFixed(2));
    if (sf > 0) {
      const d = seg(t, 26.5, 37.5), dx = lerp(1500, 120, d), dy = 430 - Math.sin(d * Math.PI) * 130;
      const dot = $('ou-dot'), gl = $('ou-glow'); dot.setAttribute('cx', dx.toFixed(1)); dot.setAttribute('cy', dy.toFixed(1)); gl.setAttribute('cx', dx.toFixed(1)); gl.setAttribute('cy', dy.toFixed(1)); gl.setAttribute('opacity', (0.3 * (1 - seg(t, 35, 37.5))).toFixed(2)); dot.setAttribute('r', (6.5 * (1 - seg(t, 35, 37.5)) + 0.5).toFixed(1)); dot.setAttribute('opacity', (1 - seg(t, 36.5, 38)).toFixed(2));
      let tr = ''; for (let k = 0; k <= 10; k++) { const dd = Math.max(0, d - k * 0.012); tr += `${k ? 'L' : 'M'}${lerp(1500, 120, dd).toFixed(0)} ${(430 - Math.sin(dd * Math.PI) * 130).toFixed(0)}`; }
      $('ou-trail').setAttribute('d', tr); $('ou-trail').setAttribute('opacity', (0.5 * (1 - seg(t, 35.5, 37.5))).toFixed(2));
      if (!part) {
        const arm = $('ou-arm'); if (arm) arm.setAttribute('transform', `rotate(${(-60 + 25 * Math.sin(t * 9)).toFixed(1)} 12 -16)`);
        const bc = $('ou-bc'), on = t > 33; if (bc) bc.setAttribute('fill', on ? '#ffb547' : '#5d4a3a'); const wv = $('ou-wave'); if (wv) wv.setAttribute('opacity', on ? 1 : 0);
      }
    }
    // titre (37,5 s +) et fondus
    const ti = seg(t, 37.5, 39.5); $('ou-title').style.opacity = ti.toFixed(2); $('ou-title').style.transform = `translate(-50%, ${(20 * (1 - ti)).toFixed(1)}px)`;
    $('ou-thx').style.opacity = seg(t, 40, 41.5).toFixed(2); $('ou-sub').style.opacity = seg(t, 38.5, 39.8).toFixed(2);
    $('ou-black').style.opacity = Math.max(1 - seg(t, 0, 1.6), seg(t, 43.4, 45), t > 25 && t < 26.5 ? 0.6 * Math.sin(seg(t, 25, 26.5) * Math.PI) : 0).toFixed(2);
    const lb = Math.min(1, t / 1.5) * 7; document.querySelectorAll('#fin-ou .cn-lb').forEach(b => { b.style.height = lb + 'vh'; });
  }
  function tick(now) {
    if (!el) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!paused) T += dt;
    while (fired < EV.length && EV[fired][0] <= T) { try { EV[fired][1](); } catch (e) { } fired++; }
    draw(T);
    $('ou-prog').style.width = (100 * clamp(T / DUR)).toFixed(2) + '%';
    if (T >= DUR) return finish();
    raf = requestAnimationFrame(tick);
  }
  function setPause(on) { paused = on; if (F.Sfx && F.Sfx.hold) F.Sfx.hold(on); const p = $('ou-pause'); if (p) p.hidden = !on; }
  function onKey(e) {
    if (!el) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); finish(); return; }
    if (e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); setPause(!paused); return; }
    if (!(e.key === 'Enter' || e.key === 'Tab' || e.key === 'm' || e.key === 'M')) e.stopImmediatePropagation();
  }
  function finish() {
    if (!el) return;
    cancelAnimationFrame(raf); if (paused) setPause(false);
    if (F.Sfx && F.Sfx.finale) F.Sfx.finale(false);
    el.remove(); el = null; removeEventListener('keydown', onKey, true);
    if (F.Sfx && F.Sfx.finMode) F.Sfx.finMode(false); // retour aux sons du jeu pour l'épilogue
    const cb = opts.onEnd; opts = {}; if (cb) cb();
  }
  Fin.outro = (S, choice, onEnd) => {
    if (el) return;
    opts = { choice, onEnd }; EV = events(S, choice); fired = 0; T = 0; paused = false;
    el = document.createElement('div'); el.id = 'fin-ou'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Cinématique de fin');
    el.innerHTML = `<div class="cn-lb top"></div><div class="cn-lb bot"></div>` + F.B.cine(build(S, choice), 'garock', 'fin');
    document.body.appendChild(el);
    $('ou-sub').textContent = `FIN · GÉNÉRATION ${S.gen || 1}`;
    $('ou-skip').addEventListener('click', finish);
    addEventListener('keydown', onKey, true);
    if (F.Sfx && F.Sfx.music) F.Sfx.music(null);
    if (F.Sfx && F.Sfx.finMode) F.Sfx.finMode(true);
    if (F.Sfx && F.Sfx.finale) F.Sfx.finale(true); // continue si elle joue déjà depuis le réveil
    last = performance.now(); raf = requestAnimationFrame(tick);
  };
  Fin.seek = s => { if (!el) return; T = s; fired = EV.findIndex(e => e[0] > s); if (fired < 0) fired = EV.length; };
  Fin.skip = () => finish();
})(window.F);
