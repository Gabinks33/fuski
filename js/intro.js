/* Fuski · cinématique d'intro, dessinée en SVG et animée en direct, son et musique en Web Audio (js/sound.js).
   Version longue (≈ 60 s) à la première visite et dans Profil → « Revoir l'intro » ; version courte (≈ 15 s) pour les générations suivantes.
   F.Cine.play({ start, mode: 'long' | 'court', gen, last, log, onEnd }) ; Échap ou « Passer » coupe, Espace met en pause.
   Seul « déjà vue » est retenu (clé fuski-intro-vue). F.Cine.seek(s) saute à la seconde s (pour les essais).

   Minutage de la version longue :
     0–6     cockpit : Muski pianote sur le tableau de bord          6–11   dehors : croisière, soleil, reflet ; le Signal arrive
     11–15   cockpit : l'antenne s'allume, l'oscilloscope s'emballe, alarme     15–19  dehors : le moteur toussote et s'éteint
     19–31   la caméra glisse : Garock, Opaline, Colosse, une silhouette passe
     31–37   chute : plasma, une ailette puis l'antenne s'arrachent      37–38,8  surface : parachute déchiré, ralenti, impact
     40–42   écran noir : REDÉMARRAGE… MÉMOIRE 3 %, les yeux s'allument  42–50  Muski sort, s'ébroue, la bestiole, la réplique
     50,5–54 le titre s'assemble    54–57 la caméra descend, la coupe devient la grille de la base    57–59,5 fondu vers le jeu */
(function (F) {
  const KEY = 'fuski-intro-vue';
  const Cine = F.Cine = { on: false };
  Cine.seen = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
  const markSeen = () => { try { localStorage.setItem(KEY, '1'); } catch (e) { } };

  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = p => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const seg = (t, a, b) => clamp((t - a) / (b - a));      // 0 → 1 entre a et b
  const segE = (t, a, b) => ease(seg(t, a, b));
  const bell = (t, a, b) => Math.sin(seg(t, a, b) * Math.PI); // 0 → 1 → 0
  const lerp = (a, b, p) => a + (b - a) * p;
  const rng = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(777);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const snd = n => F.Sfx && F.Sfx.play(n);
  const RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);
  const set = (id, k, v) => { const e = $(id); if (e) e.setAttribute(k, v); };
  const css = (id, k, v) => { const e = $(id); if (e) e.style[k] = v; };
  const vis = (id, on) => css(id, 'display', on ? '' : 'none');

  /* ---------- dessins ---------- */
  function stars(n, w, h, rMax, op) {
    let s = '';
    for (let i = 0; i < n; i++) s += `<circle cx="${(rng() * w).toFixed(0)}" cy="${(rng() * h).toFixed(0)}" r="${(rng() * rMax + 0.4).toFixed(1)}" fill="#fff" opacity="${(rng() * op + 0.1).toFixed(2)}"${i % 7 === 0 ? ' class="cn-tw" style="animation-delay:-' + (rng() * 3).toFixed(1) + 's"' : ''}/>`;
    return s;
  }
  const BODY = 'M-46 -14H22Q52 -14 60 0Q52 14 22 14H-46z', FIN1 = 'M-40 -14L-50 -26H-34L-26 -14z', FIN2 = 'M-40 14L-50 26H-34L-26 14z';
  // la capsule Muski-1, nez à droite, ~110 × 36 autour de (0,0) ; p = préfixe des id
  const capsule = p => `<g id="${p}-cap">
      <g id="${p}-flame"><path d="M-58 -9Q-96 0 -58 9z" fill="#ffb547"/><path d="M-58 -5Q-80 0 -58 5z" fill="#fff3c4"/></g>
      <path d="M-58 -16L-46 -11V11L-58 16z" fill="#3a3d52" stroke="#2b2d42" stroke-width="1.5"/>
      <g id="${p}-ant"><line x1="4" y1="-14" x2="-4" y2="-30" stroke="#9fb3aa" stroke-width="2"/><circle cx="-4" cy="-31" r="2.5" fill="#ff5d5d"/></g>
      <clipPath id="${p}-clip"><path d="${BODY}"/></clipPath>
      <path d="${BODY}" fill="#e6e8ef" stroke="#2b2d42" stroke-width="1.5"/>
      <rect x="-30" y="-14" width="6" height="28" fill="#ff8a5b"/>
      <g clip-path="url(#${p}-clip)"><rect id="${p}-shine" x="-200" y="-20" width="12" height="40" fill="#fff" opacity=".7" transform="skewX(-25)"/></g>
      <path id="${p}-fin1" d="${FIN1}" fill="#3a3d52" stroke="#2b2d42" stroke-width="1.2"/>
      <path d="${FIN2}" fill="#3a3d52" stroke="#2b2d42" stroke-width="1.2"/>
      <circle cx="16" cy="0" r="9" fill="#0f1513" stroke="#9fb3aa" stroke-width="2"/>
      <g id="${p}-eyes"><circle cx="13" cy="0" r="1.8" fill="#46e0a0"/><circle cx="19" cy="0" r="1.8" fill="#46e0a0"/></g>
      <circle id="${p}-alarm" cx="-12" cy="-16" r="3" fill="#ff5d5d" opacity="0"/>
      <text x="-8" y="5" font-family="Chakra Petch, sans-serif" font-weight="700" font-size="9" fill="#2b2d42" text-anchor="middle">M-1</text>
    </g>`;
  // Muski, pieds en (0,0), 34 de haut ; antenne, yeux et bras animables
  const muskiArt = (p, arm) => `<g transform="translate(-17 -34)">
      <g id="${p}-ant"><line x1="17" y1="2" x2="17" y2="8" stroke="#dbe7e1" stroke-width="1.5"/><circle id="${p}-halo" cx="17" cy="3" r="7" fill="#ffb547" opacity="0"/><circle id="${p}-ball" cx="17" cy="3" r="2.2" fill="#ffb547"/></g>
      ${arm ? `<g id="${p}-arm"><rect x="28" y="18" width="10" height="3.4" rx="1.7" fill="#9fb3aa"/></g>` : ''}
      <rect x="3" y="8" width="28" height="22" rx="6" fill="#dbe7e1"/>
      <rect x="7" y="13" width="20" height="9" rx="4" fill="#0f1513"/>
      <g id="${p}-eyes"><circle cx="13" cy="17.5" r="2" fill="#46e0a0"/><circle cx="21" cy="17.5" r="2" fill="#46e0a0"/></g>
      <clipPath id="${p}-vclip"><rect x="7" y="13" width="20" height="9" rx="4"/></clipPath>
      <g clip-path="url(#${p}-vclip)"><rect id="${p}-glint" x="-20" y="10" width="3" height="16" fill="#fff" opacity=".35" transform="skewX(-30)"/></g>
      <rect x="9" y="30" width="5" height="4" rx="1" fill="#9fb3aa"/><rect x="20" y="30" width="5" height="4" rx="1" fill="#9fb3aa"/>
    </g>`;
  // la bestiole de Garock (même dessin que dans le jeu), tête à droite
  const BETE = `<g class="cn-legs"><path d="M-4 2l-2 3M0 2v3M4 2l2 3" stroke="#1a1410" stroke-width="1"/></g><ellipse cx="0" cy="0" rx="6" ry="3.6" fill="#7a5a8a" stroke="#2b1f30" stroke-width=".8"/><path d="M0 -3.6v7" stroke="#2b1f30" stroke-width=".6"/><circle cx="6.5" cy="-.5" r="2" fill="#3a2a40"/><circle cx="7.3" cy="-1" r=".6" fill="#ffcf5c"/><path d="M8 -2l3 -3M8 -1.5l3.5 -1.5" stroke="#3a2a40" stroke-width=".6"/>`;
  // bulle arrondie, pointe courbe vers le bas en k (hauteur 70, pointe à y = 94)
  const bubblePath = (w, k = 190) => `M26 0H${w - 26}Q${w} 0 ${w} 26V44Q${w} 70 ${w - 26} 70H${k + 20}Q${k + 4} 72 ${k - 6} 94Q${k - 2} 78 ${k - 16} 70H26Q0 70 0 44V26Q0 0 26 0z`;
  // tête de Muski en gros plan : petits bruits de bouche en notes de musique
  const NOTES = [0.8, 1.6, 2.5, 4.0, 4.8];

  function build(M) {
    const sun = [230, 150], C = [800, 450];
    const flares = [[0.6, 22, '#ffb547', 0.14], [1.0, 8, '#fff3c4', 0.25], [1.35, 40, '#7fc4ff', 0.08], [1.8, 14, '#ffb547', 0.16]]
      .map(([k, r, c, o]) => `<circle cx="${lerp(sun[0], C[0], k).toFixed(0)}" cy="${lerp(sun[1], C[1], k).toFixed(0)}" r="${r}" fill="${c}" opacity="${o}"/>`).join('');
    // grille de la base (16 colonnes) qui se dessine sur la coupe
    let grid = '';
    for (let i = 0; i <= 16; i++) grid += `<line class="cn-gl" x1="${i * 100}" y1="700" x2="${i * 100}" y2="1600" pathLength="1"/>`;
    for (let j = 0; j <= 9; j++) grid += `<line class="cn-gl" x1="0" y1="${700 + j * 100}" x2="1600" y2="${700 + j * 100}" pathLength="1"/>`;
    const DUG = [[1, 0], [1, 1], [1, 2], [2, 0], [3, 0], [4, 0], [2, 1], [3, 1], [1, 3], [5, 0]];
    let cells = DUG.map(([c, r]) => `<g class="cn-cell" opacity="0"><rect x="${c * 100 + 3}" y="${703 + r * 100}" width="94" height="94" fill="#0b0e0d"/><circle cx="${c * 100 + 50}" cy="${718 + r * 100}" r="4" fill="#ffcf5c"/><circle cx="${c * 100 + 50}" cy="${718 + r * 100}" r="16" fill="#ffcf5c" opacity=".12"/></g>`).join('');
    cells += `<g class="cn-cell" opacity="0">${Array.from({ length: 16 }, (_, k) => `<line x1="132" y1="${710 + k * 25}" x2="168" y2="${710 + k * 25}" stroke="#6b5a42" stroke-width="3"/>`).join('')}<line x1="132" y1="700" x2="132" y2="1100" stroke="#6b5a42" stroke-width="3"/><line x1="168" y1="700" x2="168" y2="1100" stroke="#6b5a42" stroke-width="3"/></g>`;

    const s = `<svg id="cn-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid meet" overflow="visible">
      <defs>
        <radialGradient id="cn-gar" cx=".45" cy=".3" r=".75"><stop offset="0" stop-color="#3fa596"/><stop offset=".55" stop-color="#1d5e57"/><stop offset="1" stop-color="#0b2724"/></radialGradient>
        <radialGradient id="cn-col" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#f2c48a"/><stop offset=".6" stop-color="#b86b3a"/><stop offset="1" stop-color="#4a2618"/></radialGradient>
        <radialGradient id="cn-opa" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#eef0f6"/><stop offset="1" stop-color="#6d7180"/></radialGradient>
        <radialGradient id="cn-plasma" cx=".3" cy=".5" r=".7"><stop offset="0" stop-color="#fff3c4"/><stop offset=".4" stop-color="#ffb547" stop-opacity=".8"/><stop offset="1" stop-color="#ff5d2b" stop-opacity="0"/></radialGradient>
        <radialGradient id="cn-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb547" stop-opacity=".5"/><stop offset="1" stop-color="#ffb547" stop-opacity="0"/></radialGradient>
        <radialGradient id="cn-sunglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff3c4" stop-opacity=".55"/><stop offset=".3" stop-color="#ffb547" stop-opacity=".18"/><stop offset="1" stop-color="#ffb547" stop-opacity="0"/></radialGradient>
        <linearGradient id="cn-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070a14"/><stop offset=".6" stop-color="#1a1530"/><stop offset="1" stop-color="#5a3a3a"/></linearGradient>
        <linearGradient id="cn-bubg"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
        <clipPath id="cn-winclip"><circle cx="800" cy="330" r="250"/></clipPath>
        <clipPath id="cn-oscclip"><rect x="1010" y="640" width="320" height="130"/></clipPath>
      </defs>
      <rect x="-1600" y="-900" width="4800" height="2700" fill="#04060a"/>

      <!-- ===== ESPACE ===== -->
      <g id="cn-space">
        <g id="cn-st1"><g transform="translate(-900 -300)">${stars(260, 4400, 1500, 0.8, 0.35)}</g></g>
        <g id="cn-st2"><g transform="translate(-900 -300)">${stars(110, 4800, 1500, 1.4, 0.6)}</g></g>
        <g id="cn-sun"><circle cx="${sun[0]}" cy="${sun[1]}" r="170" fill="url(#cn-sunglow)"/><circle cx="${sun[0]}" cy="${sun[1]}" r="26" fill="#fff7df"/>${flares}</g>
        <g id="cn-world">
          <g transform="translate(2670 200)">
            <g>${[0, 1, 2, 3].map(i => `<circle class="cn-wave" style="animation-delay:${-i * 0.9}s" r="150" fill="none" stroke="#ffb547" stroke-width="2"/>`).join('')}</g>
            <ellipse rx="230" ry="34" fill="none" stroke="#c9a27a" stroke-opacity=".35" stroke-width="10" transform="rotate(-14)"/>
            <circle r="130" fill="url(#cn-col)"/>
            <path d="M-122 -30Q0 -50 124 -20M-128 20Q0 0 126 34M-100 70Q0 56 96 84" fill="none" stroke="#7a3d22" stroke-opacity=".45" stroke-width="7"/>
            <circle class="cn-blink" cx="0" cy="-150" r="5" fill="#ffb547"/>
            <g id="cn-arche" opacity="0">${F.archeArt ? F.archeArt({}, 'ghost') : ''}</g>
            <text id="cn-coltxt" y="190" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="18" letter-spacing="4" fill="#ffb547" opacity="0">SIGNAL · ORIGINE INCONNUE</text>
          </g>
          <circle cx="1960" cy="250" r="44" fill="url(#cn-opa)"/>
          <text id="cn-opatxt" x="1960" y="320" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="15" letter-spacing="3" fill="#b9bdcb" opacity="0">OPALINE</text>
          <circle cx="2520" cy="1240" r="720" fill="#7fd1c7" opacity=".08"/>
          <circle cx="2520" cy="1240" r="690" fill="url(#cn-gar)"/>
          <path d="M1900 900Q2200 760 2500 790T3100 820" fill="none" stroke="#7fd1c7" stroke-opacity=".18" stroke-width="16"/>
          <path d="M2000 1000Q2400 880 2900 960" fill="none" stroke="#0b2724" stroke-opacity=".5" stroke-width="22"/>
          <text id="cn-gartxt" x="2400" y="640" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="20" letter-spacing="5" fill="#7fd1c7" opacity="0">GAROCK</text>
          <g id="cn-capw">
            <ellipse id="cn-pl" cx="60" cy="0" rx="120" ry="40" fill="url(#cn-plasma)" opacity="0"/>
            <g id="cn-smoke"></g>
            <g id="cn-debris"></g>
            ${capsule('a')}
          </g>
          <g id="cn-sigrings"></g>
        </g>
      </g>

      <!-- ===== COCKPIT ===== -->
      <g id="cn-cock" style="display:none">
        <rect x="-1600" y="-900" width="4800" height="2700" fill="#0d1214"/>
        ${[[60, 60, 400, 420], [1140, 60, 400, 420]].map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="#111a1c" stroke="#1c2628" stroke-width="3"/><line x1="${x + 20}" y1="${y + h / 2}" x2="${x + w - 20}" y2="${y + h / 2}" stroke="#1c2628" stroke-width="2"/>`).join('')}
        <circle cx="800" cy="330" r="250" fill="#04060a"/>
        <g clip-path="url(#cn-winclip)">
          <g id="cn-wstars">${stars(90, 2400, 700, 1.3, 0.6)}</g>
          <circle cx="1180" cy="190" r="70" fill="url(#cn-glow)"/>
          <g id="cn-wrings"></g>
        </g>
        <circle cx="800" cy="330" r="262" fill="none" stroke="#3a4548" stroke-width="26"/>
        ${Array.from({ length: 12 }, (_, i) => `<circle cx="${(800 + 262 * Math.cos(i * Math.PI / 6)).toFixed(0)}" cy="${(330 + 262 * Math.sin(i * Math.PI / 6)).toFixed(0)}" r="5" fill="#5a6568"/>`).join('')}
        <g id="cn-nut"><path d="M-14 0L-7 -12H7L14 0L7 12H-7z" fill="#9fb3aa" stroke="#5a6568" stroke-width="2"/><circle r="5.5" fill="#0d1214"/></g>
        <g id="cn-mk" transform="translate(800 720) scale(7)">${muskiArt('k', true)}</g>
        <g id="cn-notes"></g>
        <path d="M-1600 1800V700H0Q800 640 1600 700H3200V1800z" fill="#1a2224"/>
        <path d="M-1600 700H0Q800 640 1600 700H3200" fill="none" stroke="#3a4548" stroke-width="4"/>
        ${Array.from({ length: 18 }, (_, i) => { const x = 150 + (i % 6) * 70 + (i > 11 ? 0 : 0), y = 730 + Math.floor(i / 6) * 50; const c = ['#46e0a0', '#ffb547', '#5cc8f0', '#ff5d5d'][i % 4]; return `<rect class="cn-blink" style="animation-delay:-${(i * 0.37).toFixed(2)}s;animation-duration:${(0.8 + (i % 5) * 0.35).toFixed(2)}s" x="${x}" y="${y}" width="44" height="20" rx="4" fill="${c}" opacity=".75"/>`; }).join('')}
        <rect x="1000" y="630" width="340" height="150" rx="8" fill="#041a10" stroke="#2f433b" stroke-width="4"/>
        <g clip-path="url(#cn-oscclip)"><path d="M1010 705H1330M1170 640V770" stroke="#0f3a26" stroke-width="2"/><polyline id="cn-osc" fill="none" stroke="#46e0a0" stroke-width="3" points=""/></g>
        <text x="1015" y="660" font-family="JetBrains Mono, monospace" font-size="15" fill="#46e0a0" opacity=".7">RADIO</text>
        <text id="cn-oscpct" x="1325" y="765" text-anchor="end" font-family="JetBrains Mono, monospace" font-weight="700" font-size="22" fill="#ffb547">0,0 %</text>
        <text id="cn-alerttxt" x="800" y="805" text-anchor="middle" font-family="Chakra Petch, sans-serif" font-weight="700" font-size="34" letter-spacing="8" fill="#ff5d5d" opacity="0">ALERTE</text>
        <rect id="cn-cockred" width="1600" height="900" fill="#ff2020" opacity="0" pointer-events="none"/>
      </g>

      <!-- ===== SURFACE ===== -->
      <g id="cn-surf" style="display:none">
        <g id="cn-surfcam">
          <rect x="-1600" y="-1400" width="4800" height="2100" fill="url(#cn-sky)"/>
          <g transform="translate(-900 -300)">${stars(160, 3400, 800, 1, 0.5)}</g>
          <circle cx="1240" cy="170" r="60" fill="url(#cn-glow)"/>
          <g transform="translate(1240 170)">${[0, 1, 2].map(i => `<circle class="cn-wave sm" style="animation-delay:${-i}s" r="40" fill="none" stroke="#ffb547" stroke-width="1.5"/>`).join('')}<circle class="cn-blink" r="4" fill="#ffb547"/></g>
          <path d="M-1600 700V610Q-900 540 -200 620Q100 520 380 600T820 580T1260 610T1800 560Q2500 520 3200 600V700z" fill="#163633"/>
          <!-- silhouettes : la carcasse de l'Aube et le vieux pas de tir -->
          <g fill="#0c1d1b">
            <path d="M190 640L230 560L330 548L360 520L400 548L470 556L520 600L500 640z"/>
            <path d="M262 556L250 500L270 498L284 552z M420 552L452 470L470 474L446 556z"/>
            <rect x="1200" y="470" width="14" height="170"/><rect x="1256" y="470" width="14" height="170"/>
            <path d="M1206 480L1264 520M1264 480L1206 520M1206 520L1264 560M1264 520L1206 560M1206 560L1264 600M1264 560L1206 600" stroke="#0c1d1b" stroke-width="6"/>
            <rect x="1170" y="630" width="130" height="14"/><rect x="1198" y="460" width="74" height="12"/>
          </g>
          <circle class="cn-blink" cx="1235" cy="452" r="4" fill="#ff5d5d"/>
          <path d="M-1600 700V650Q-800 620 -200 660Q200 610 500 650T1100 640T1800 650Q2500 630 3200 660V700z" fill="#1f3f3a"/>
          <!-- coupe sous la surface -->
          ${F.LAYERS ? F.LAYERS.map((L, i) => `<rect x="-1600" y="${700 + i * 150}" width="4800" height="150" fill="${L.c}"/><text x="330" y="${740 + i * 150}" font-family="JetBrains Mono, monospace" font-size="16" letter-spacing="2" fill="#9fb3aa" opacity=".5">${L.d} M · ${L.n.toUpperCase()}</text>`).join('') : ''}
          <rect x="-1600" y="700" width="4800" height="1100" fill="url(#rock)" opacity=".8"/>
          <g>${Array.from({ length: 40 }, () => `<circle cx="${(rng() * 1600).toFixed(0)}" cy="${(760 + rng() * 1000).toFixed(0)}" r="${(3 + rng() * 5).toFixed(0)}" fill="${['#ffb547', '#c97a4a', '#9fb3aa', '#5cc8f0'][Math.floor(rng() * 4)]}" opacity=".55"/>`).join('')}</g>
          <g id="cn-grid">${grid}${cells}</g>
          <rect x="-1600" y="700" width="4800" height="6" fill="#6b5a42"/>
          <!-- crash -->
          <g id="cn-trail" opacity="0"><path id="cn-trailp" d="" fill="none" stroke="#ffb547" stroke-width="10" stroke-linecap="round" opacity=".5"/></g>
          <g id="cn-crater" opacity="0"><ellipse cx="900" cy="704" rx="120" ry="16" fill="#1a1510"/></g>
          <g id="cn-wreck" opacity="0" transform="translate(900 690) scale(2.6)">
            <g transform="rotate(68)"><path d="M-7 -26h14v34q0 10 -7 14q-7 -4 -7 -14z" fill="#e6e8ef" stroke="#2b2d42"/><rect x="-7" y="-12" width="14" height="3" fill="#ff8a5b"/><path d="M-7 -26l-6 -8h26l-6 8z" fill="#3a3d52"/></g>
          </g>
          <g id="cn-fall" opacity="0">
            <g id="cn-chute" opacity="0">
              <path d="M-58 -10L-150 -42M-58 10L-150 42" stroke="#dbe7e1" stroke-width="1.5"/>
              <path d="M-150 -46Q-218 0 -150 46Z" fill="#ff8a5b" stroke="#b8552e" stroke-width="2"/>
              <path d="M-150 -46Q-180 0 -150 46" fill="none" stroke="#b8552e" stroke-width="2"/>
            </g>
            <path id="cn-half1" d="M-150 -46Q-210 -20 -190 -2L-150 0Z" fill="#ff8a5b" stroke="#b8552e" stroke-width="2" opacity="0"/>
            <path id="cn-half2" d="M-150 46Q-210 20 -190 2L-150 0Z" fill="#ff8a5b" stroke="#b8552e" stroke-width="2" opacity="0"/>
            <ellipse id="cn-fallpl" rx="70" ry="22" fill="url(#cn-plasma)"/>
            ${capsule('b')}
          </g>
          <g id="cn-dust"></g>
          <g id="cn-bete" opacity="0"><g id="cn-beteb">${BETE}</g></g>
          <text id="cn-beteq" font-family="Chakra Petch, sans-serif" font-weight="700" font-size="30" fill="#ffcf5c" opacity="0" text-anchor="middle">?</text>
          <g id="cn-muski" opacity="0" style="cursor:pointer"><g id="cn-muskib">${muskiArt('s', false)}</g></g>
          <g id="cn-bubble" opacity="0">
            <path id="cn-bubsh" d="${bubblePath(446)}" fill="#000" opacity=".35" transform="translate(4 6)"/>
            <path id="cn-bubp" d="${bubblePath(446)}" fill="#0f1513" stroke="#46e0a0" stroke-width="2.5" stroke-linejoin="round"/>
            <mask id="cn-bubm" maskUnits="userSpaceOnUse" x="-50" y="-20" width="2000" height="140"><rect id="cn-bubm1" x="0" y="0" width="0" height="70" fill="#fff"/><rect id="cn-bubm2" x="0" y="0" width="60" height="70" fill="url(#cn-bubg)"/></mask>
            <text id="cn-bubt" x="26" y="44" font-family="IBM Plex Sans, sans-serif" font-size="25" fill="#dbe7e1" mask="url(#cn-bubm)">${esc(CFGsay())}</text>
          </g>
        </g>
      </g>
    </svg>
    <div class="cn-vig" id="cn-red"></div>
    <div class="cn-log" id="cn-log"></div>
    <div class="cn-title" id="cn-title"><h1>${'FUSKI'.split('').map((c, i) => `<span id="cn-l${i}">${c}</span>`).join('')}</h1><p id="cn-sub">${M === 'court' ? 'GÉNÉRATION ' + (opts.gen || 2) : 'Creuse Garock · Reconstruis le pas de tir · Suis le signal'}</p></div>
    <div class="cn-black" id="cn-black"></div>
    <div class="cn-boot" id="cn-boot"><div id="cn-boott"></div><div class="cn-beyes" id="cn-beyes"><i></i><i></i></div></div>
    <div class="cn-white" id="cn-white"></div>
    <div class="cn-lb top" id="cn-lb1"></div><div class="cn-lb bot" id="cn-lb2"></div>
    <div class="cn-pause" id="cn-pause" hidden>❚❚ PAUSE<small>Espace pour reprendre</small></div>
    <div class="cn-prog" id="cn-prog"><i id="cn-progi"></i></div>
    <button type="button" class="cn-skip" id="cn-skip">Passer ›<small>Échap · Espace : pause</small></button>`;
    return s;
  }

  /* ---------- journal, sons, réplique : version longue ---------- */
  const LONG = {
    dur: 59.5,
    log: [
      [1.0, '> JOURNAL DE BORD · MUSKI-1'],
      [2.8, '> Croisière. Tout est calme.'],
      [7.6, '> Réception : signal inconnu…', 'amb'],
      [14.0, '> ALERTE · Moteur principal : HORS SERVICE', 'red'],
      [21.0, '> Planète en vue : GAROCK'],
      [25.5, '> Gravité : capture de la capsule', 'amb'],
      [31.5, '> Trajectoire : Garock, surface', 'red'],
      [34.5, '> Impact dans 3… 2… 1…', 'red']
    ],
    logEnd: 37,
    say: '« Bon. Il va falloir une fusée. »', sayAt: 47.8, sayEnd: 50,
    titleAt: 50.5, titleGap: 0.3, titleOut: [55.5, 56.3], subAt: 52.4,
    sounds: [
      [0.05, () => F.Sfx.score && F.Sfx.score('intro')],
      ...[1.5, 1.9, 2.6, 3.9, 4.3, 5.1].map(s => [s, () => snd('cnPress')]),
      [6.9, () => snd('cnStatic')], [8.2, () => snd('cnSignal')], [10, () => snd('cnStatic')],
      [11.3, () => snd('cnSignal')], [12.3, () => snd('beep')], [12.7, () => snd('beep')], [13.1, () => snd('beep')],
      [14, () => snd('alarm')], [14.6, () => snd('alarm')], [15.4, () => snd('cnSputter')], [15.8, () => snd('alarm')], [16.6, () => snd('alarm')],
      [31, () => snd('cnRumble')], [33, () => snd('hit')], [34.6, () => snd('hit')], [35.2, () => snd('alarm')], [36.2, () => snd('alarm')],
      [37.3, () => snd('chute')], [37.7, () => snd('cnTear')],
      [38.8, () => snd('boom')],
      [41.3, () => snd('cnBoot')],
      [42.8, () => snd('couic')], [43.4, () => snd('land')], [43.9, () => snd('dig')], [45.2, () => snd('cnSignal')],
      [46.9, () => snd('beep')], [47.7, () => snd('couic')],
      [47.8, () => F.Sfx.robot && F.Sfx.robot(9, 0.17)],
      ...[0, 1, 2, 3, 4].map(i => [50.5 + i * 0.3 + 0.32, () => snd('cnClank')]),
      [55, () => snd('dig')]
    ]
  };
  /* ---------- version courte (nouvelle génération) ---------- */
  function shortCfg() {
    const reste = opts.last === 'reste';
    return {
      dur: 15.5,
      log: (opts.log || '').split('\n').filter(Boolean).map((l, i) => [0.5 + i * 1.1, l, i === 3 ? 'amb' : '']),
      logEnd: 5.2,
      say: reste ? '« Ah, vous voilà ! Je vous attendais. »' : '« Je connais cet endroit. »',
      sayAt: 10.5, sayEnd: 13.4,
      titleAt: 11.6, titleGap: 0.15, titleOut: [14, 14.6], subAt: 12.6,
      sounds: [
        [0.05, () => F.Sfx.score && F.Sfx.score('court')],
        [2.6, () => snd('cnRumble')], [9, () => snd('land')],
        ...(reste ? [] : [[9.6, () => snd('couic')], [10.2, () => snd('land')]]),
        [10.5, () => F.Sfx.robot && F.Sfx.robot(reste ? 10 : 7, 0.15)],
        ...[0, 1, 2, 3, 4].map(i => [11.6 + i * 0.15 + 0.32, () => snd('cnClank')])
      ]
    };
  }

  /* ---------- état ---------- */
  let el = null, raf = 0, last = 0, T = 0, paused = false, fired = 0, opts = {}, CFG = LONG, MODE = 'long';
  let smoke = [], dust = [], logSig = '', logChars = 0, clickT = -9, gridEls = [], cellEls = [], bubW = 0;
  function CFGsay() { return CFG.say; }
  const TITLE_FROM = [[-700, -260, -90], [0, -520, 40], [700, -300, 120], [-560, 380, -60], [560, 340, 80]];

  function drawLog(t) {
    const box = $('cn-log'); if (!box) return;
    const shown = CFG.log.filter(l => l[0] <= t).slice(-4);
    let n = 0;
    const html = shown.map(([s, txt, cls]) => { const k = Math.min(txt.length, Math.floor((t - s) / 0.032)); n += k; return `<div class="${cls || ''}">${esc(txt.slice(0, k))}${k < txt.length ? '▌' : ''}</div>`; }).join('');
    if (html !== logSig) { box.innerHTML = html; logSig = html; if (n > logChars && n % 2) snd('type'); logChars = n; }
    box.style.opacity = t < CFG.logEnd && !(MODE === 'long' && (t < 6 || (t >= 11 && t < 15.2))) ? 1 : 0;
  }
  function drawTitle(t) {
    const fade = 1 - seg(t, CFG.titleOut[0], CFG.titleOut[1]);
    css('cn-title', 'opacity', fade.toFixed(2));
    for (let i = 0; i < 5; i++) {
      const p = seg(t, CFG.titleAt + i * CFG.titleGap, CFG.titleAt + i * CFG.titleGap + 0.32), q = 1 - ease(p), [dx, dy, r] = TITLE_FROM[i];
      const e = $('cn-l' + i); if (!e) continue;
      e.style.opacity = p > 0 ? 1 : 0;
      e.style.transform = RM() ? '' : `translate(${(dx * q).toFixed(0)}px, ${(dy * q).toFixed(0)}px) rotate(${(r * q).toFixed(0)}deg)`;
      e.classList.toggle('hit', p >= 1 && t < CFG.titleAt + i * CFG.titleGap + 0.7);
    }
    css('cn-sub', 'opacity', seg(t, CFG.subAt, CFG.subAt + 0.8).toFixed(2));
  }
  /* Bulle : pousse depuis sa pointe (petit rebond), flotte doucement, le texte se dévoile en fondu de gauche à droite. */
  const backOut = p => { const c = 1.7; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
  function drawBubble(t, mx) {
    const pin = seg(t, CFG.sayAt - 0.35, CFG.sayAt), pout = seg(t, CFG.sayEnd, CFG.sayEnd + 0.45);
    if (pin <= 0 || pout >= 1) { css('cn-bubble', 'opacity', 0); if (t < CFG.sayAt - 0.4) drawBubble.said = 0; return; }
    if (!drawBubble.said && t >= CFG.sayAt) { drawBubble.said = 1; F.Sfx.babble && F.Sfx.babble(CFG.say); } // voix de Muski (test 5)
    if (!bubW) { const bt = $('cn-bubt'); bubW = Math.round((bt && bt.getComputedTextLength ? bt.getComputedTextLength() : CFG.say.length * 12.4) + 52); }
    const w = bubW, bx = Math.min(mx - 190, 1390 - w), k = clamp(mx - bx, 44, w - 34);
    const d = bubblePath(w, k);
    set('cn-bubp', 'd', d); set('cn-bubsh', 'd', d);
    const s = RM() ? 1 : backOut(pin) * (1 - 0.08 * ease(pout));
    const by = 470 + Math.sin(t * 2.2) * 3 - 14 * ease(pout);
    css('cn-bubble', 'opacity', (Math.min(1, pin * 2) * (1 - ease(pout))).toFixed(3));
    set('cn-bubble', 'transform', `translate(${bx.toFixed(1)} ${by.toFixed(1)}) translate(${k - 6} 94) scale(${s.toFixed(3)}) translate(${-(k - 6)} -94)`);
    const rv = 26 + (w - 26 + 60) * seg(t, CFG.sayAt, CFG.sayAt + 1.6);
    set('cn-bubm1', 'width', Math.max(0, rv - 60).toFixed(1)); set('cn-bubm2', 'x', (rv - 60).toFixed(1));
  }
  function drawDust(t, add) {
    const du = $('cn-dust'); if (!du) return;
    if (add && !paused) add.forEach(p => dust.push(p));
    dust = dust.filter(p => t - p.b < p.L && t >= p.b);
    du.innerHTML = dust.map(p => {
      const a = t - p.b, x = p.x + p.vx * a, y = Math.min(p.y + p.vy * a + p.g * a * a, 702);
      return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(p.r + p.gr * a).toFixed(1)}" fill="${p.c}" opacity="${(p.o * (1 - a / p.L)).toFixed(2)}"/>`;
    }).join('');
  }
  const puff = (t, x, y, n, big) => Array.from({ length: n }, () => ({ b: t, x, y, vx: (Math.random() - 0.5) * (big ? 420 : 160), vy: -(big ? 120 : 40) - Math.random() * (big ? 300 : 80), g: big ? 260 : 120, r: big ? 4 + Math.random() * 10 : 3 + Math.random() * 4, gr: 0, L: big ? 1.6 : 0.8, o: 0.8, c: Math.random() < (big ? 0.3 : 0) ? '#ffb547' : '#8a7a62' }));
  const smokeP = (t, x, y) => ({ b: t, x, y, vx: 10 + Math.random() * 20, vy: -40 - Math.random() * 20, g: 0, r: 8, gr: 10, L: 4, o: 0.35, c: '#9fb3aa' });

  /* Bandes de cinéma, seulement autour du crash (36,4 → 43,5 s) : elles glissent par-dessus la scène, sans la réduire ;
     k = 1 bandes pleines (10 % de la hauteur chacune), 0 = ouvertes. */
  function bars(k) {
    const h = (10 * k) + 'vh';
    css('cn-lb1', 'height', h); css('cn-lb2', 'height', h);
  }

  /* ========== version longue ========== */
  function drawLong(t) {
    const cock = t < 6 || (t >= 11 && t < 15.2), space = !cock && t < 37, surf = t >= 37;
    vis('cn-cock', cock); vis('cn-space', space); vis('cn-surf', surf);
    // coupes franches : un clignement de noir
    let blk = t < 2 ? 1 - seg(t, 0, 2) : 0;
    [6, 11, 15.2, 37].forEach(c => { blk = Math.max(blk, 1 - Math.abs(t - c) / 0.18); });
    blk = Math.max(blk, t < 42 ? seg(t, 39.6, 40) : 0, t >= 42 ? 1 - seg(t, 42, 42.5) : 0);
    css('cn-black', 'opacity', clamp(blk).toFixed(2));
    el.style.opacity = t > 57.5 ? String(1 - seg(t, 57.5, CFG.dur)) : '1';
    const lb = segE(t, 36.4, 37) * (1 - segE(t, 42.5, 43.5)); // bandes de cinéma juste pour le crash
    bars(lb);
    drawLog(t);

    /* --- cockpit --- */
    if (cock) {
      set('cn-wstars', 'transform', `translate(${(-(t * 14) % 800).toFixed(1)} 0)`);
      const tap = t > 1.3 && t < 5.6 ? Math.max(0, Math.sin(t * 9)) : 0;
      set('k-arm', 'transform', `rotate(${(25 * tap).toFixed(1)} 29 19.7)`);
      // gros plan : Muski flotte un peu (apesanteur), respire, et sursaute à l'alarme
      const alarmOn = t > 14;
      const floatY = Math.sin(t * 1.4) * 5 + 3 * tap, sway = Math.sin(t * 0.9) * 1.4 + (alarmOn ? (Math.random() - 0.5) * 3 : 0);
      const breath = 1 + 0.012 * Math.sin(t * 2.6), jump = 14 * bell(t, 11.3, 11.7) + 18 * bell(t, 14, 14.35);
      set('cn-mk', 'transform', `translate(800 ${(720 + floatY - jump).toFixed(1)}) rotate(${sway.toFixed(2)}) scale(${(7 / breath).toFixed(3)} ${(7 * breath).toFixed(3)})`);
      // les yeux : la fenêtre, le tableau de bord, un coup d'œil vers nous, puis la fenêtre et l'oscilloscope
      let ex, ey;
      if (t < 1.2) { ex = -2; ey = -1.5; }
      else if (t < 3.1) { ex = 0; ey = 1.2; }
      else if (t < 3.8) { ex = 0; ey = 0; }
      else if (t < 11) { ex = 0; ey = 1.2; }
      else if (t < 12.2) { ex = lerp(0, 2.5, seg(t, 11.2, 11.6)); ey = -1.2; }
      else { ex = 3; ey = 1; }
      if (alarmOn) { ex += (Math.random() - 0.5) * 0.8; ey += (Math.random() - 0.5) * 0.8; }
      // clignements, yeux écarquillés à la surprise
      const blink = Math.max(bell(t, 2.2, 2.4), bell(t, 3.5, 3.65), bell(t, 5.1, 5.3), bell(t, 12.8, 13));
      const wide = 1 + 0.35 * Math.max(segE(t, 11.3, 11.45) * (1 - seg(t, 12, 12.4)), seg(t, 14, 14.15));
      set('k-eyes', 'transform', `translate(${ex.toFixed(2)} ${ey.toFixed(2)}) translate(17 17.5) scale(${wide.toFixed(2)} ${(wide * (1 - 0.9 * blink)).toFixed(2)}) translate(-17 -17.5)`);
      // reflet qui glisse sur la visière
      const gl = t < 6 ? lerp(-8, 34, seg(t % 3.4, 0.4, 1.1)) : lerp(-8, 34, seg(t, 11.9, 12.5));
      set('k-glint', 'x', gl.toFixed(1));
      // petites notes qu'il fredonne en pianotant (avant le signal)
      let nh = '';
      NOTES.forEach((s0, i) => { const a = t - s0; if (a < 0 || a > 1.8) return; nh += `<text x="${(870 + i % 2 * 30 + Math.sin(a * 5) * 10).toFixed(0)}" y="${(500 - a * 90).toFixed(0)}" font-size="${34 + (i % 2) * 6}" fill="#ffb547" opacity="${(Math.min(1, a * 4) * (1 - a / 1.8)).toFixed(2)}" font-family="IBM Plex Sans, sans-serif">${i % 2 ? '♫' : '♪'}</text>`; });
      const ne = $('cn-notes'); if (ne) ne.innerHTML = nh;
      // un écrou qui flotte dans la cabine, et que l'alarme secoue
      const nx = t < 6 ? lerp(380, 600, t / 6) : lerp(1250, 1100, seg(t, 11, 15.2)), ny = t < 6 ? 260 + Math.sin(t * 1.1) * 30 : 320 + Math.sin(t * 1.3) * 25;
      const nj = alarmOn ? (Math.random() - 0.5) * 10 : 0;
      set('cn-nut', 'transform', `translate(${(nx + nj).toFixed(1)} ${(ny + nj).toFixed(1)}) rotate(${(t * 40).toFixed(0)})`);
      // l'antenne frétille et s'allume au signal
      const sig = t > 11.3;
      const wob = sig ? 14 * Math.sin((t - 11.3) * 22) * (1 - seg(t, 11.3, 13)) : 0;
      set('k-ant', 'transform', `rotate(${wob.toFixed(1)} 17 8)`);
      css('k-halo', 'opacity', sig ? (0.35 + 0.25 * Math.sin(t * 8)).toFixed(2) : 0);
      set('k-ball', 'fill', sig ? '#fff3c4' : '#6b5a42');
      // anneaux du signal dans la fenêtre
      let rg = '';
      if (t > 11 && t < 15) for (let i = 0; i < 3; i++) { const p = (t - 11 - i * 0.8); if (p < 0 || p > 2.6) continue; rg += `<circle cx="1180" cy="190" r="${(30 + p * 260).toFixed(0)}" fill="none" stroke="#ffb547" stroke-width="3" opacity="${(0.6 * (1 - p / 2.6)).toFixed(2)}"/>`; }
      const wr = $('cn-wrings'); if (wr) wr.innerHTML = rg;
      // oscilloscope
      const amp = t < 11.3 ? 2 : 6 + 46 * seg(t, 11.3, 13.5);
      let pts = '';
      for (let x = 0; x <= 320; x += 8) pts += `${1010 + x},${(705 + Math.sin(x * 0.07 + t * 9) * amp * (0.7 + 0.3 * Math.sin(x * 0.023 + t)) + (Math.random() - 0.5) * 3).toFixed(1)} `;
      set('cn-osc', 'points', pts);
      const pct = t < 11.3 ? 0 : 0.1 + 0.2 * seg(t, 11.5, 13.5);
      const pe = $('cn-oscpct'); if (pe) pe.textContent = pct.toFixed(1).replace('.', ',') + ' %';
      // alarme
      const al = t > 14 ? (Math.floor(t * 3) % 2 ? 1 : 0.2) : 0;
      css('cn-cockred', 'opacity', (0.18 * al).toFixed(2));
      css('cn-alerttxt', 'opacity', al.toFixed(2));
    }

    /* --- espace --- */
    if (space) {
      const pan = segE(t, 19, 28), camX = 1340 * pan;
      const dive = seg(t, 31, 37), zoom = 1 + 1.6 * dive * dive;
      const drift = Math.sin(t * 0.9) * 6;
      const cx = 640 + t * 4 - 230 * pan, cy = 430 + drift + 60 * segE(t, 25, 31);
      let rot = -4 + Math.sin(t * 0.6) * 2 + 18 * segE(t, 25, 31);
      if (t > 15.4) rot += Math.sin((t - 15.4) * 11) * 3 * (1 - seg(t, 15.4, 19));
      const wx0 = camX + cx, wy0 = cy, tx = 2300, ty = 560;
      const wx = lerp(wx0, tx, Math.pow(dive, 1.6)), wy = lerp(wy0, ty, Math.pow(dive, 1.6));
      rot = lerp(rot, 32, ease(dive));
      set('cn-capw', 'transform', `translate(${wx.toFixed(1)} ${wy.toFixed(1)}) rotate(${rot.toFixed(2)}) scale(1.6)`);
      const fx = lerp(800, wx - camX, ease(dive)), fy = lerp(450, wy, ease(dive));
      set('cn-world', 'transform', `translate(${(fx - (fx + camX) * zoom).toFixed(1)} ${(fy - fy * zoom).toFixed(1)}) scale(${zoom.toFixed(3)})`);
      set('cn-st1', 'transform', `translate(${(-camX * 0.15).toFixed(1)} 0)`);
      set('cn-st2', 'transform', `translate(${(-camX * 0.4).toFixed(1)} 0)`);
      set('cn-sun', 'transform', `translate(${(-camX * 0.3).toFixed(1)} 0)`);
      // reflet du soleil qui glisse sur la coque
      const sh = t > 6.4 && t < 10.5 ? lerp(-70, 80, seg(t, 6.4, 10.5)) : t > 17 && t < 20.5 ? lerp(-70, 80, seg(t, 17, 20.5)) : -200;
      set('a-shine', 'x', sh.toFixed(1));
      // moteur : régulier, toussote, s'éteint
      const fl = t < 15.4 ? 0.85 + Math.sin(t * 30) * 0.15 : t < 16.1 ? (Math.random() < 0.5 ? 1 : 0.1) : 0;
      css('a-flame', 'opacity', fl.toFixed(2));
      set('a-flame', 'transform', `scale(${(0.8 + 0.2 * fl).toFixed(2)} 1)`);
      const look = segE(t, 8.3, 9);
      set('a-eyes', 'transform', `translate(${lerp(-3, 3, look).toFixed(1)} ${lerp(-1, 0, look).toFixed(1)})`);
      css('a-alarm', 'opacity', t > 14 ? (Math.floor(t * 3) % 2 ? 1 : 0.15) : 0);
      // ondes du Signal (7,5 → 11 s)
      let h = '';
      if (t > 7.5 && t < 11) for (let i = 0; i < 3; i++) { const p = t - 7.5 - i * 0.9; if (p < 0 || p > 3) continue; h += `<circle cx="${(camX + 1800).toFixed(0)}" cy="300" r="${(80 + p * 520).toFixed(0)}" fill="none" stroke="#ffb547" stroke-width="3" opacity="${(0.55 * (1 - p / 3)).toFixed(2)}"/>`; }
      const sg = $('cn-sigrings'); if (sg) sg.innerHTML = h;
      // fumée de la panne
      const sm = $('cn-smoke');
      if (sm) {
        if (!paused && t > 15.4 && t < 36 && Math.random() < 0.25) smoke.push({ b: t, y: (Math.random() - 0.5) * 8 });
        smoke = smoke.filter(p => t - p.b < 2.2 && t >= p.b);
        sm.innerHTML = smoke.map(p => { const a = t - p.b; return `<circle cx="${(-60 - a * 40).toFixed(0)}" cy="${(p.y - a * 6).toFixed(0)}" r="${(4 + a * 9).toFixed(1)}" fill="#9fb3aa" opacity="${(0.35 * (1 - a / 2.2)).toFixed(2)}"/>`; }).join('');
      }
      // débris arrachés : une ailette (33 s), puis l'antenne (34,6 s)
      vis('a-fin1', t < 33); vis('a-ant', t < 34.6);
      let db = '';
      [[33, `<path d="${FIN1}" fill="#3a3d52" stroke="#2b2d42" stroke-width="1.2"/>`, -32, -20], [34.6, '<line x1="4" y1="-14" x2="-4" y2="-30" stroke="#9fb3aa" stroke-width="2"/><circle cx="-4" cy="-31" r="2.5" fill="#ff5d5d"/>', 0, -22]].forEach(([s0, art, ox, oy]) => {
        const a = t - s0; if (a < 0 || a > 1.6) return;
        db += `<g transform="translate(${(ox - a * 280).toFixed(0)} ${(oy - a * 70).toFixed(0)}) rotate(${(a * 520).toFixed(0)}) translate(${-ox} ${-oy})" opacity="${(1 - a / 1.6).toFixed(2)}">${art}</g>`;
      });
      const dbe = $('cn-debris'); if (dbe) dbe.innerHTML = db;
      css('cn-pl', 'opacity', (seg(t, 32, 36) * (0.8 + Math.random() * 0.2)).toFixed(2));
      // une silhouette passe devant Colosse (25,5 → 29 s)
      const ap = seg(t, 25.5, 29);
      css('cn-arche', 'opacity', (bell(t, 25.5, 29) * 0.95).toFixed(2));
      set('cn-arche', 'transform', `translate(${lerp(-420, 420, ap).toFixed(0)} 30) scale(.6)`);
      css('cn-gartxt', 'opacity', (seg(t, 21, 22.5) * (1 - seg(t, 29.5, 31))).toFixed(2));
      css('cn-opatxt', 'opacity', (seg(t, 22, 23.5) * (1 - seg(t, 29.5, 31))).toFixed(2));
      css('cn-coltxt', 'opacity', (seg(t, 23.5, 25) * (1 - seg(t, 29.5, 31))).toFixed(2));
    }
    // vignette rouge
    css('cn-red', 'opacity', t > 14 && t < 18 ? ((0.25 + 0.35 * Math.max(0, Math.sin((t - 14) * 5))) * (1 - seg(t, 16.5, 18))).toFixed(2) : t > 31 && t < 38.8 ? (0.2 + 0.25 * Math.max(0, Math.sin(t * 6))).toFixed(2) : 0);

    /* --- surface --- */
    let mx = 1060;
    if (surf) {
      // chute : rapide, puis ralenti (38 → 38,8 s), impact à 38,8 s
      const fp = t < 38 ? 0.88 * Math.pow(seg(t, 37, 38), 1.3) : lerp(0.88, 1, seg(t, 38, 38.8));
      const x0 = 120, y0 = -80, x1 = 900, y1 = 690, px = lerp(x0, x1, fp), py = lerp(y0, y1, fp);
      const hit = t >= 38.8;
      css('cn-fall', 'opacity', hit ? 0 : 1);
      set('cn-fall', 'transform', `translate(${px.toFixed(0)} ${py.toFixed(0)}) rotate(44.6) scale(1.4)`);
      vis('b-fin1', false); vis('b-ant', false); css('b-flame', 'opacity', 0);
      css('cn-fallpl', 'opacity', t < 37.3 ? 1 : 0.3);
      // parachute : s'ouvre (37,3 s) puis se déchire (37,7 s)
      const op = segE(t, 37.3, 37.45);
      css('cn-chute', 'opacity', t >= 37.3 && t < 37.7 ? 1 : 0);
      set('cn-chute', 'transform', `translate(-58 0) scale(${op.toFixed(2)}) translate(58 0)`);
      const ta = t - 37.7;
      css('cn-half1', 'opacity', ta > 0 && ta < 0.9 ? (1 - ta / 0.9).toFixed(2) : 0);
      css('cn-half2', 'opacity', ta > 0 && ta < 0.9 ? (1 - ta / 0.9).toFixed(2) : 0);
      set('cn-half1', 'transform', `translate(${(-ta * 140).toFixed(0)} ${(-ta * 160).toFixed(0)}) rotate(${(-ta * 120).toFixed(0)} -150 0)`);
      set('cn-half2', 'transform', `translate(${(-ta * 190).toFixed(0)} ${(ta * 40).toFixed(0)}) rotate(${(ta * 140).toFixed(0)} -150 0)`);
      css('cn-trail', 'opacity', t < 40 ? (1 - seg(t, 38.8, 40)).toFixed(2) : 0);
      set('cn-trailp', 'd', `M${x0} ${y0}L${px.toFixed(0)} ${py.toFixed(0)}`);
      css('cn-wreck', 'opacity', hit ? 1 : 0); css('cn-crater', 'opacity', hit ? 1 : 0);
      // ralenti : couleurs passées et léger zoom
      const slow = t >= 38 && t < 38.8;
      css('cn-svg', 'filter', slow ? 'saturate(.35) contrast(1.15)' : '');
      const sz = 1 + 0.07 * bell(t, 37.9, 38.9);
      // la caméra descend sous la surface (54 → 57 s)
      const down = segE(t, 54, 57);
      set('cn-surfcam', 'transform', `translate(${(900 - 900 * sz).toFixed(1)} ${(690 - 690 * sz - 600 * down).toFixed(1)}) scale(${sz.toFixed(3)})`);
      // la coupe devient la grille de la base
      gridEls.forEach((g, i) => { g.style.strokeDashoffset = (1 - seg(t, 54.4 + i * 0.05, 55.2 + i * 0.05)).toFixed(3); });
      cellEls.forEach((c, i) => c.setAttribute('opacity', seg(t, 55.6 + i * 0.12, 55.9 + i * 0.12).toFixed(2)));
      // poussière, fumée de l'épave, ébrouement
      const add = [];
      if (hit && !dust.some(p => p.burst)) add.push(...puff(38.8, 930, 690, 26, true).map(p => ({ ...p, burst: 1 })));
      if (hit && Math.random() < 0.2) add.push(smokeP(t, 930, 660));
      if (t > 43.8 && t < 44.6 && Math.random() < 0.5) add.push(...puff(t, mx + (Math.random() - 0.5) * 60, 690, 1, false));
      drawDust(t, add);
      // Muski : sort (42,8 s), se pose (43,4 s), s'ébroue (43,8 s), regarde le signal (45 s) ; antenne tordue
      const hop = seg(t, 42.8, 43.4);
      mx = lerp(940, 1060, hop);
      let my = 700 - Math.sin(hop * Math.PI) * 90;
      const ck = t - clickT; if (ck > 0 && ck < 0.45) my -= 45 * Math.sin(ck / 0.45 * Math.PI);
      const squash = t > 43.4 && t < 43.7 ? 1 - 0.18 * Math.sin(seg(t, 43.4, 43.7) * Math.PI) : 1;
      const shake = t > 43.8 && t < 44.8 ? 11 * Math.sin((t - 43.8) * 42) * (1 - seg(t, 43.8, 44.8)) : 0;
      const tilt = -12 * segE(t, 45, 45.8) + Math.sin(t * 2) * (t > 46 ? 1.2 : 0);
      css('cn-muski', 'opacity', t > 42.8 ? 1 : 0);
      set('cn-muski', 'transform', `translate(${mx.toFixed(0)} ${my.toFixed(0)}) scale(${(2.6 / squash).toFixed(2)} ${(2.6 * squash).toFixed(2)})`);
      set('cn-muskib', 'transform', `rotate(${(tilt + shake).toFixed(1)})`);
      set('s-ant', 'transform', 'rotate(28 17 8)');
      css('s-halo', 'opacity', t > 45.2 ? (0.3 + 0.2 * Math.sin(t * 6)).toFixed(2) : 0);
      set('s-eyes', 'transform', t > 46.9 && t < 47.7 ? 'translate(2.5 1.5)' : t > 45 ? 'translate(0 -1.2)' : '');
      // la bestiole de Garock : arrive, s'arrête, regarde Muski, repart
      const b1 = seg(t, 46, 46.9), b3 = seg(t, 47.7, 48.6), walking = (t > 46 && t < 46.9) || (t > 47.7 && t < 48.6);
      const bx = t < 47.7 ? lerp(1720, 1230, b1) : lerp(1230, 1760, b3), dir = t < 47.7 ? -1 : 1;
      css('cn-bete', 'opacity', t > 46 && t < 48.6 ? 1 : 0);
      set('cn-bete', 'transform', `translate(${bx.toFixed(0)} 696) scale(${4 * dir} 4)`);
      set('cn-beteb', 'class', walking ? 'cn-walk' : '');
      css('cn-beteq', 'opacity', t > 47 && t < 47.6 ? 1 : 0);
      set('cn-beteq', 'x', bx.toFixed(0)); set('cn-beteq', 'y', (660 - 6 * Math.sin(t * 10)).toFixed(0));
      drawBubble(t, mx);
      // flash de l'impact
      css('cn-white', 'opacity', hit && !RM() ? (1 - seg(t, 38.8, 39.6)).toFixed(2) : 0);
    } else { css('cn-white', 'opacity', 0); css('cn-svg', 'filter', ''); }

    // écran noir : redémarrage de Muski
    css('cn-boot', 'opacity', t > 40 && t < 42.2 ? 1 : 0);
    const bootTxt = 'REDÉMARRAGE…\nMÉMOIRE : 3 %', bn = Math.floor(seg(t, 40.1, 40.1 + bootTxt.length * 0.045) * bootTxt.length);
    const bte = $('cn-boott'); if (bte && bte.dataset.n !== String(bn)) { if (bn > (+bte.dataset.n || 0) && bn % 2) snd('type'); bte.dataset.n = bn; bte.textContent = bootTxt.slice(0, bn) + (bn < bootTxt.length && t > 40.1 ? '▌' : ''); }
    css('cn-beyes', 'opacity', t > 41.3 ? (t < 41.45 ? 0.3 : 1).toString() : 0);

    drawTitle(t);
    // secousses d'écran
    let sh = 0;
    if (t > 14 && t < 14.6) sh = 6;
    if (t > 15.4 && t < 16) sh = 5;
    if (t > 32 && t < 37) sh = 2 + 10 * seg(t, 32, 37);
    if (t > 38.8 && t < 39.8) sh = 26 * (1 - seg(t, 38.8, 39.8));
    if (RM() || paused) sh = 0;
    css('cn-svg', 'transform', sh ? `translate(${((Math.random() - 0.5) * sh).toFixed(1)}px, ${((Math.random() - 0.5) * sh).toFixed(1)}px)` : '');
  }

  /* ========== version courte (génération suivante) ========== */
  function drawShort(t) {
    const reste = opts.last === 'reste', space = t < 5.2, surf = !space;
    vis('cn-cock', false); vis('cn-space', space); vis('cn-surf', surf);
    css('cn-black', 'opacity', clamp(Math.max(t < 1.2 ? 1 - seg(t, 0, 1.2) : 0, 1 - Math.abs(t - 5.2) / 0.18)).toFixed(2));
    el.style.opacity = t > 14 ? String(1 - seg(t, 14, CFG.dur)) : '1';
    const lb = 0;
    bars(lb);
    drawLog(t);
    if (space) {
      const camX = 1340, p = segE(t, 0.3, 5.2), zoom = 1 + 0.8 * Math.pow(seg(t, 3, 5.2), 2);
      const wx = lerp(1560, 2300, p), wy = lerp(170, 560, p);
      set('cn-capw', 'transform', `translate(${wx.toFixed(1)} ${wy.toFixed(1)}) rotate(32) scale(1.6)`);
      const fx = wx - camX, fy = wy;
      set('cn-world', 'transform', `translate(${(fx - (fx + camX) * zoom).toFixed(1)} ${(fy - fy * zoom).toFixed(1)}) scale(${zoom.toFixed(3)})`);
      set('cn-st1', 'transform', `translate(${(-camX * 0.15).toFixed(1)} 0)`); set('cn-st2', 'transform', `translate(${(-camX * 0.4).toFixed(1)} 0)`);
      set('cn-sun', 'transform', `translate(${(-camX * 0.3).toFixed(1)} 0)`);
      css('a-flame', 'opacity', (0.85 + Math.sin(t * 30) * 0.15).toFixed(2));
      css('cn-pl', 'opacity', (seg(t, 3, 5) * 0.8).toFixed(2));
      set('a-shine', 'x', lerp(-70, 80, seg(t, 0.5, 3.5)).toFixed(1));
      set('a-eyes', 'transform', 'translate(3 1)');
      css('cn-red', 'opacity', 0);
    }
    if (surf) {
      // pose propulsée, bien droite cette fois
      const lp = 1 - Math.pow(1 - seg(t, 5.2, 9), 2.2), py = lerp(-160, 619, lp), landed = t >= 9;
      css('cn-fall', 'opacity', 1);
      set('cn-fall', 'transform', `translate(640 ${py.toFixed(0)}) rotate(-90) scale(1.4)`);
      vis('b-fin1', true); vis('b-ant', true);
      css('cn-fallpl', 'opacity', 0); css('cn-chute', 'opacity', 0);
      const fl = landed ? Math.max(0, 1 - (t - 9) / 0.3) : 0.75 + Math.sin(t * 30) * 0.25;
      css('b-flame', 'opacity', fl.toFixed(2)); set('b-flame', 'transform', `scale(${(0.7 + 0.5 * fl).toFixed(2)} 1)`);
      set('b-eyes', 'transform', 'translate(0 -2)');
      css('cn-wreck', 'opacity', 1); css('cn-crater', 'opacity', 0); css('cn-trail', 'opacity', 0);
      set('cn-surfcam', 'transform', '');
      const add = [];
      if (landed && !dust.some(p => p.burst)) add.push(...puff(9, 640, 700, 18, true).map(p => ({ ...p, burst: 1, c: '#8a7a62' })));
      drawDust(t, add);
      // Muski : déjà là (il a gardé la base) ou sort de la capsule
      let mx, my = 700, alpha = 1;
      if (reste) { mx = 1150; my -= Math.abs(Math.sin(t * 4)) * (t > 9.2 && t < 10.4 ? 14 : 0); }
      else { const hop = seg(t, 9.6, 10.2); mx = lerp(660, 790, hop); my -= Math.sin(hop * Math.PI) * 80; alpha = t > 9.6 ? 1 : 0; }
      const ck = t - clickT; if (ck > 0 && ck < 0.45) my -= 45 * Math.sin(ck / 0.45 * Math.PI);
      css('cn-muski', 'opacity', alpha);
      set('cn-muski', 'transform', `translate(${mx.toFixed(0)} ${my.toFixed(0)}) scale(2.6)`);
      set('cn-muskib', 'transform', reste ? `rotate(${(Math.sin(t * 3) * 3).toFixed(1)})` : '');
      set('s-ant', 'transform', reste ? 'rotate(28 17 8)' : '');
      set('s-eyes', 'transform', reste && t < 10.4 ? 'translate(-3 0)' : '');
      drawBubble(t, mx);
      css('cn-white', 'opacity', 0);
    }
    drawTitle(t);

  }

  function tick(now) {
    if (!el) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!paused) T += dt;
    const t = T;
    while (fired < CFG.sounds.length && CFG.sounds[fired][0] <= t) { try { CFG.sounds[fired][1](); } catch (e) { } fired++; }
    if (MODE === 'court') drawShort(t); else drawLong(t);
    css('cn-progi', 'width', (100 * clamp(t / CFG.dur)).toFixed(2) + '%');
    if (t >= CFG.dur) return finish();
    raf = requestAnimationFrame(tick);
  }

  function startAnim() {
    el.innerHTML = F.B.cine(build(MODE), "intro");
    $('cn-skip').addEventListener('click', finish);
    $('cn-muski').addEventListener('click', () => { if (T - clickT > 0.5) { clickT = T; snd('couic'); } });
    gridEls = [...el.querySelectorAll('.cn-gl')]; cellEls = [...el.querySelectorAll('.cn-cell')]; bubW = 0;
    fired = 0; smoke = []; dust = []; logSig = ''; logChars = 0; clickT = -9; T = 0; paused = false;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }
  function setPause(on) {
    paused = on; if (F.Sfx && F.Sfx.hold) F.Sfx.hold(on);
    const p = $('cn-pause'); if (p) p.hidden = !on;
  }

  function onKey(e) {
    if (!el) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); finish(); return; }
    if (e.key === 'm' || e.key === 'M') return; // M coupe toujours le son
    if (e.key === ' ' && $('cn-svg')) { e.preventDefault(); e.stopImmediatePropagation(); setPause(!paused); return; }
    if (!(e.key === 'Enter' || e.key === ' ' || e.key === 'Tab')) e.stopImmediatePropagation();
  }

  function finish() {
    if (!el) return;
    cancelAnimationFrame(raf);
    if (paused) setPause(false);
    if (F.Sfx && F.Sfx.scoreStop) F.Sfx.scoreStop();
    el.remove(); el = null; Cine.on = false;
    removeEventListener('keydown', onKey, true);
    markSeen();
    const cb = opts.onEnd; opts = {};
    if (cb) cb();
  }

  /* start : écran « Commencer » d'abord (le navigateur n'autorise le son qu'après un clic). */
  Cine.play = (o = {}) => {
    if (el) return;
    opts = o; MODE = o.mode === 'court' ? 'court' : 'long'; CFG = MODE === 'court' ? shortCfg() : LONG; Cine.on = true;
    el = document.createElement('div'); el.id = 'cine'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Animation d’introduction de Fuski');
    document.body.appendChild(el);
    addEventListener('keydown', onKey, true);
    if (F.Sfx && F.Sfx.music) F.Sfx.music(null);
    if (o.start) {
      el.innerHTML = `<div class="cn-start"><h1>FUSKI</h1>${MODE === 'court' ? `<p class="cn-gen">GÉNÉRATION ${o.gen || 2}</p>` : ''}<svg class="cn-snd" viewBox="0 0 64 40" role="img" aria-label="Avec le son"><path d="M6 15h8l10-8v26l-10-8H6z" fill="#dbe7e1"/><path class="w1" d="M31 14q5 6 0 12" fill="none" stroke="#ffb547" stroke-width="3" stroke-linecap="round"/><path class="w2" d="M37 9q10 11 0 22" fill="none" stroke="#ffb547" stroke-width="3" stroke-linecap="round"/><path class="w3" d="M43 4q15 16 0 32" fill="none" stroke="#ffb547" stroke-width="3" stroke-linecap="round"/></svg><button type="button" class="btn" id="cn-go">▶ Commencer</button><button type="button" class="cn-skip2" id="cn-no">Passer l'intro</button></div>`;
      $('cn-go').addEventListener('click', startAnim);
      $('cn-no').addEventListener('click', finish);
      $('cn-go').focus();
    } else startAnim();
  };
  Cine.skip = finish;
  Cine.seek = s => { // aide au test : sauter à la seconde s (les sons d'avant ne sont pas rejoués)
    T = s; fired = CFG.sounds.findIndex(x => x[0] > s); if (fired < 0) fired = CFG.sounds.length; dust = []; smoke = [];
  };
  Cine.pause = setPause;

  /* Après l'intro : un halo ambré autour de l'épave de Muski-1 (le premier objectif), pendant quelques secondes. */
  Cine.spot = (sel, label, ms = 8000) => {
    const tg = document.querySelector(sel); if (!tg) return;
    const r = tg.getBoundingClientRect(); if (!r.width) return;
    const d = document.createElement('div'); d.className = 'cn-spot';
    const R = Math.max(r.width, r.height) * 0.75 + 24;
    Object.assign(d.style, { left: (r.left + r.width / 2 - R) + 'px', top: (r.top + r.height / 2 - R) + 'px', width: 2 * R + 'px', height: 2 * R + 'px' });
    if (label) d.innerHTML = `<span>${label}</span>`;
    document.body.appendChild(d);
    const kill = () => d.remove();
    setTimeout(kill, ms); tg.addEventListener('click', kill, { once: true });
    const w = document.getElementById('world'); if (w) w.addEventListener('scroll', kill, { once: true, passive: true });
  };
})(window.F = window.F || {});
