/* Fuski · son (jalon J6) : tout est généré en direct avec Web Audio, aucun fichier.
   Effets courts (F.Sfx.play), moteur de fusée qui suit les gaz (F.Sfx.engine), alertes de vol,
   bourdonnement de l'usine, et quatre musiques génératives : « usine », « nuit », « atelier » (radio du hangar) et « vol ». */
(function (F) {
  const KEY = 'fuski-son';
  const prefs = (() => { try { return Object.assign({ music: 0.45, sfx: 0.7, mute: false }, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { return { music: 0.45, sfx: 0.7, mute: false }; } })();
  const savePrefs = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) { } };

  let ac = null, master, gMusic, gSfx, noiseBuf, eng = null, hum = null, mus = null;
  const Sfx = F.Sfx = { prefs, ready: false };

  /* Le navigateur n'autorise le son qu'après un geste : on démarre au premier clic ou à la première touche. */
  function init() {
    if (ac) { if (ac.state !== 'running' && !Sfx.held) ac.resume(); return; } // « interrupted » : iPhone après un appel
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.connect(ac.destination);
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; comp.connect(master);
    gMusic = ac.createGain(); gMusic.connect(comp);
    gSfx = ac.createGain(); gSfx.connect(comp);
    // bruit blanc réutilisable (2 s)
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyPrefs();
    Sfx.ready = true;
    if (Sfx.wantMusic) Sfx.music(Sfx.wantMusic);
  }
  ['pointerdown', 'keydown'].forEach(t => addEventListener(t, init, { capture: true, passive: true }));
  Sfx.reveille = init; // version téléphone : le son n'est permis qu'au lever du doigt (minijeux/trait/js/telephone.js)

  function applyPrefs() {
    if (!ac) return;
    const t = ac.currentTime;
    master.gain.setTargetAtTime(prefs.mute ? 0 : 1, t, 0.05);
    if (Sfx.fin) return Sfx.finMode(true); // test 8 : la fin garde son propre mixage
    gMusic.gain.setTargetAtTime(prefs.music * 0.5, t, 0.1);
    gSfx.gain.setTargetAtTime(prefs.sfx, t, 0.05);
  }
  Sfx.set = (k, v) => { prefs[k] = v; savePrefs(); applyPrefs(); };
  /* Retours de test 8 : pendant le réveil et la cinématique de fin, seuls la musique de fin et la voix de Muski restent.
     Les autres sons du jeu (machines, effets, musique du monde) sont coupés, et la musique de fin passe plus fort. */
  let gFin = null;
  Sfx.finMode = on => {
    Sfx.fin = !!on; if (!ac) return;
    if (!gFin) { gFin = ac.createGain(); gFin.connect(master); }
    const t = ac.currentTime;
    gFin.gain.setTargetAtTime(on && prefs.music > 0 ? Math.max(0.55, prefs.music) * 1.1 : 0, t, 0.3);
    gSfx.gain.setTargetAtTime(on ? 0 : prefs.sfx, t, 0.3);
    gMusic.gain.setTargetAtTime(on ? 0 : prefs.music * 0.5, t, 0.3);
  };
  const finBus = () => (Sfx.fin && gFin ? gFin : null);
  Sfx.toggleMute = () => { Sfx.set('mute', !prefs.mute); return prefs.mute; };
  Sfx.state = () => (ac ? ac.state : 'off'); // pour les essais
  Sfx.level = () => { if (!ac) return 0; if (!Sfx._an) { Sfx._an = ac.createAnalyser(); master.connect(Sfx._an); } const d = new Float32Array(Sfx._an.fftSize); Sfx._an.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length); };

  /* ---------- briques ---------- */
  function env(g, t, a, peak, dec, sus = 0.0001) {
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sus), t + a + dec);
  }
  function tone(freq, { type = 'sine', t = 0, a = 0.005, d = 0.2, v = 0.3, glide = 0, out = gSfx, filt = 0 } = {}) {
    const t0 = ac.currentTime + t, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * glide), t0 + a + d);
    let n = o;
    if (filt) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filt; o.connect(f); n = f; }
    n.connect(g); g.connect(out);
    env(g, t0, a, v, d);
    o.start(t0); o.stop(t0 + a + d + 0.05);
  }
  function noise({ t = 0, a = 0.005, d = 0.3, v = 0.3, type = 'lowpass', f = 1200, f2 = 0, q = 0.7, out = gSfx } = {}) {
    const t0 = ac.currentTime + t, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; fl.type = type; fl.frequency.setValueAtTime(f, t0); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + a + d);
    s.connect(fl); fl.connect(g); g.connect(out);
    env(g, t0, a, v, d);
    s.start(t0, Math.random() * 1.5); s.stop(t0 + a + d + 0.05);
  }

  /* ---------- effets ---------- */
  const SFX = {
    click: () => tone(1400, { type: 'square', d: 0.035, v: 0.05, filt: 3000 }),
    open: () => { tone(660, { type: 'triangle', d: 0.06, v: 0.08 }); tone(990, { type: 'triangle', t: 0.05, d: 0.08, v: 0.06 }); },
    close: () => tone(520, { type: 'triangle', d: 0.07, v: 0.06, glide: 0.7 }),
    toast: () => { tone(1180, { type: 'sine', d: 0.12, v: 0.08 }); tone(1770, { type: 'sine', t: 0.07, d: 0.18, v: 0.06 }); },
    ok: () => [523, 659, 784].forEach((f, i) => tone(f, { type: 'triangle', t: i * 0.08, d: 0.35, v: 0.12 })),
    good: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', t: i * 0.09, d: 0.5, v: 0.13 })),
    bad: () => { tone(220, { type: 'sawtooth', d: 0.25, v: 0.08, filt: 900 }); tone(185, { type: 'sawtooth', t: 0.12, d: 0.35, v: 0.08, filt: 700 }); },
    deny: () => tone(150, { type: 'square', d: 0.12, v: 0.06, filt: 600 }),
    build: () => { noise({ d: 0.12, v: 0.25, f: 400 }); tone(110, { type: 'sine', d: 0.25, v: 0.25, glide: 0.6 }); tone(880, { type: 'square', t: 0.18, d: 0.05, v: 0.04, filt: 2500 }); },
    dig: () => { for (let i = 0; i < 3; i++) noise({ t: i * 0.11, d: 0.08, v: 0.18, type: 'bandpass', f: 700 + Math.random() * 500, q: 2 }); },
    sonar: () => { tone(880, { d: 0.6, v: 0.1, glide: 0.98 }); tone(880, { t: 0.35, d: 0.6, v: 0.05 }); },
    stage: () => { noise({ d: 0.25, v: 0.5, f: 300, f2: 80 }); tone(70, { d: 0.3, v: 0.4, glide: 0.5 }); noise({ t: 0.05, d: 0.5, v: 0.12, type: 'highpass', f: 3000 }); },
    chute: () => noise({ a: 0.05, d: 0.9, v: 0.25, type: 'bandpass', f: 1800, f2: 400, q: 1.2 }),
    legs: () => { tone(300, { type: 'square', a: 0.02, d: 0.4, v: 0.035, glide: 1.6, filt: 1200 }); tone(900, { type: 'square', t: 0.42, d: 0.04, v: 0.04, filt: 2000 }); },
    boom: () => { noise({ d: 1.6, v: 0.9, f: 900, f2: 60 }); tone(55, { d: 1.2, v: 0.6, glide: 0.4 }); noise({ t: 0.08, d: 0.9, v: 0.2, type: 'highpass', f: 2500, f2: 800 }); },
    land: () => { noise({ d: 0.18, v: 0.35, f: 250 }); tone(80, { d: 0.25, v: 0.3, glide: 0.7 }); },
    bounce: () => { tone(140, { d: 0.25, v: 0.25, glide: 1.8 }); noise({ d: 0.1, v: 0.15, f: 500 }); },
    hit: () => { noise({ d: 0.35, v: 0.6, f: 2200, f2: 200 }); tone(90, { d: 0.3, v: 0.35, glide: 0.5 }); },
    beep: () => tone(1660, { type: 'square', d: 0.07, v: 0.06, filt: 4000 }),
    couic: () => { tone(900, { type: 'square', d: 0.09, v: 0.05, glide: 1.6, filt: 2500 }); tone(1300, { type: 'square', t: 0.1, d: 0.08, v: 0.04, glide: 0.7, filt: 2500 }); },
    alarm: () => { tone(880, { type: 'square', d: 0.12, v: 0.05, filt: 3000 }); tone(660, { type: 'square', t: 0.14, d: 0.12, v: 0.05, filt: 3000 }); },
    orbit: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'sine', t: i * 0.12, d: 0.9, v: 0.12 })),
    inject: () => { noise({ a: 0.3, d: 1.4, v: 0.25, f: 200, f2: 1200 }); tone(110, { a: 0.3, d: 1.2, v: 0.2, glide: 2 }); },
    research: () => [659, 880, 1175, 1568].forEach((f, i) => tone(f, { type: 'sine', t: i * 0.07, d: 0.7, v: 0.09 })),
    defi: () => { [784, 988, 1175].forEach((f, i) => tone(f, { type: 'triangle', t: i * 0.06, d: 0.4, v: 0.1 })); tone(1568, { type: 'sine', t: 0.22, d: 0.8, v: 0.08 }); },
    // cinématique d'intro
    cnStatic: () => { for (let i = 0; i < 6; i++) noise({ t: i * 0.13 + Math.random() * 0.05, d: 0.09 + Math.random() * 0.1, v: 0.12, type: 'bandpass', f: 1500 + Math.random() * 2500, q: 0.9 }); },
    cnSignal: () => [0, 0.45, 0.9].forEach((t, i) => { tone(1320, { type: 'sine', t, a: 0.02, d: 0.9, v: 0.09 / (i + 1), glide: 0.94 }); tone(1980, { type: 'sine', t: t + 0.02, a: 0.02, d: 0.6, v: 0.03 / (i + 1), glide: 0.94 }); }),
    cnSputter: () => { for (let i = 0; i < 5; i++) noise({ t: i * 0.09, d: 0.06, v: 0.3 - i * 0.05, f: 300 }); tone(90, { t: 0.45, d: 0.6, v: 0.2, glide: 0.4 }); },
    cnSwell: () => [73.42, 110, 130.81, 164.81].forEach((f, i) => tone(f, { type: 'sawtooth', t: i * 0.4, a: 3, d: 8, v: 0.06, filt: 520 })),
    cnRumble: () => { noise({ a: 2.5, d: 4, v: 0.5, f: 180, f2: 900 }); tone(48, { a: 2.5, d: 4, v: 0.25, glide: 1.6 }); },
    cnTear: () => { noise({ d: 0.18, v: 0.35, type: 'highpass', f: 2500, f2: 900 }); noise({ t: 0.08, d: 0.25, v: 0.25, type: 'bandpass', f: 1600, q: 2 }); },
    cnClank: () => { tone(320 + Math.random() * 120, { type: 'square', d: 0.12, v: 0.06, filt: 2400 }); tone(1900 + Math.random() * 500, { type: 'triangle', d: 0.35, v: 0.05 }); noise({ d: 0.06, v: 0.2, type: 'bandpass', f: 3000, q: 3 }); },
    cnBoot: () => { tone(220, { type: 'square', a: 0.01, d: 0.25, v: 0.05, glide: 4, filt: 3000 }); tone(1320, { type: 'sine', t: 0.3, d: 0.4, v: 0.08 }); },
    cnPress: () => tone(900 + Math.random() * 700, { type: 'square', d: 0.05, v: 0.035, filt: 3000 }),
    cnTitle: () => { [293.66, 440, 587.33, 698.46, 880].forEach((f, i) => tone(f, { type: 'triangle', t: i * 0.11, a: 0.02, d: 2.4, v: 0.09 })); tone(146.83, { type: 'sine', a: 0.3, d: 3.5, v: 0.18 }); },
    type: () => tone(2200 + Math.random() * 400, { type: 'square', d: 0.012, v: 0.02, filt: 5000 }),
    // Les Confins (mode plateforme)
    pfSaut: () => tone(280, { type: 'square', d: 0.11, v: 0.045, glide: 2.3, filt: 2200 }),
    pfAtterrit: () => noise({ d: 0.06, v: 0.1, f: 450 }),
    pfBoulon: () => { tone(1568, { type: 'square', d: 0.05, v: 0.03, filt: 4200 }); tone(2093, { type: 'square', t: 0.05, d: 0.14, v: 0.028, filt: 4200 }); },
    pfEclat: () => { [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, { type: 'triangle', t: i * 0.07, d: 0.7, v: 0.09 })); tone(392, { type: 'sine', a: 0.05, d: 1.4, v: 0.12 }); },
    pfEcrase: () => { tone(240, { type: 'square', d: 0.1, v: 0.06, glide: 0.45, filt: 1500 }); noise({ d: 0.08, v: 0.16, f: 900 }); },
    pfAie: () => { tone(460, { type: 'sawtooth', d: 0.28, v: 0.07, glide: 0.4, filt: 1600 }); noise({ d: 0.16, v: 0.22, f: 1300 }); },
    pfBonus: () => [523, 784, 1047, 1568].forEach((f, i) => tone(f, { type: 'triangle', t: i * 0.055, d: 0.3, v: 0.1 })),
    pfTir: () => { tone(1300, { type: 'square', d: 0.07, v: 0.035, glide: 0.35, filt: 3200 }); noise({ d: 0.05, v: 0.08, type: 'highpass', f: 3000 }); },
    pfDash: () => noise({ a: 0.01, d: 0.2, v: 0.24, type: 'bandpass', f: 800, f2: 2600, q: 1.4 }),
    pfInter: () => { tone(660, { type: 'square', d: 0.06, v: 0.05, filt: 2500 }); tone(990, { type: 'square', t: 0.07, d: 0.09, v: 0.05, filt: 2500 }); },
    pfBorne: () => { [392, 523, 659, 784].forEach((f, i) => tone(f, { type: 'triangle', t: i * 0.07, d: 0.45, v: 0.1 })); tone(1568, { type: 'sine', t: 0.3, d: 0.9, v: 0.05 }); },
    pfCraque: () => { noise({ d: 0.1, v: 0.12, type: 'bandpass', f: 500, q: 2.5 }); noise({ t: 0.12, d: 0.08, v: 0.1, type: 'bandpass', f: 700, q: 2.5 }); },
    pfChute: () => noise({ d: 0.35, v: 0.18, f: 350, f2: 90 }),
    pfPorte: () => { noise({ a: 0.05, d: 0.7, v: 0.16, f: 320 }); tone(70, { a: 0.05, d: 0.6, v: 0.16, glide: 1.4 }); tone(1200, { type: 'square', t: 0.7, d: 0.05, v: 0.04, filt: 3000 }); },
    pfLaser: () => tone(1700, { type: 'sawtooth', d: 0.12, v: 0.012, filt: 5000 }),
    pfPlasma: () => tone(420, { type: 'sine', d: 0.2, v: 0.06, glide: 2 }),
    pfTonnerre: () => { noise({ a: 0.01, d: 2.2, v: 0.42, f: 700, f2: 70 }); tone(42, { a: 0.05, d: 1.8, v: 0.25, glide: 0.7 }); },
    pfRafale: () => noise({ a: 0.5, d: 1.6, v: 0.13, type: 'bandpass', f: 420, f2: 1200, q: 0.8 }),
    pfBoss: () => { tone(65, { type: 'sawtooth', a: 0.15, d: 1.4, v: 0.16, glide: 0.75, filt: 420 }); [0, 0.3, 0.6].forEach(t => tone(880, { type: 'square', t, d: 0.14, v: 0.04, filt: 2500 })); },
    pfBossTouche: () => { noise({ d: 0.3, v: 0.5, f: 2000, f2: 200 }); tone(110, { type: 'square', d: 0.3, v: 0.12, glide: 0.5, filt: 900 }); },
    pfSlam: () => { noise({ d: 0.45, v: 0.5, f: 320, f2: 60 }); tone(52, { d: 0.45, v: 0.38, glide: 0.5 }); },
    pfMort: () => [660, 523, 392, 262].forEach((f, i) => tone(f, { type: 'square', t: i * 0.11, d: 0.16, v: 0.05, filt: 2000 })),
    pfEtoile: () => { tone(1319, { type: 'triangle', d: 0.6, v: 0.1 }); tone(1976, { type: 'sine', t: 0.04, d: 0.8, v: 0.06 }); noise({ d: 0.15, v: 0.05, type: 'highpass', f: 6000 }); },
    pfBouclier: () => { tone(700, { type: 'sine', d: 0.45, v: 0.07, glide: 0.5 }); noise({ d: 0.2, v: 0.1, type: 'highpass', f: 2500 }); },
    pfVictoire: () => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, { type: 'triangle', t: i * 0.1, d: 0.5, v: 0.1 })); tone(131, { type: 'sine', a: 0.1, d: 1.6, v: 0.15 }); },
    pfAlerte: () => { [0, 0.32].forEach(t => { tone(880, { type: 'square', t, d: 0.13, v: 0.045, filt: 2600 }); tone(620, { type: 'square', t: t + 0.15, d: 0.13, v: 0.045, filt: 2600 }); }); }, // « INTRUS DÉTECTÉ » : deux bips d'alarme
    pfArmure: () => { tone(1900, { type: 'triangle', d: 0.12, v: 0.05, glide: 0.7 }); tone(950, { type: 'square', d: 0.06, v: 0.02, filt: 2500 }); }, // coup qui ricoche sur un bouclier
    pfPas: () => noise({ d: 0.05, v: 0.05, type: 'bandpass', f: 900, q: 1.2 }),   // pas de Muski (test Confins 1)
    pfPas2: () => noise({ d: 0.05, v: 0.045, type: 'bandpass', f: 1150, q: 1.2 }),
    // ambiances des Confins : petits bruits au hasard toutes les 3 à 7 s
    ambVent: () => noise({ a: 0.6, d: 1.6, v: 0.05, type: 'bandpass', f: 380, f2: 900, q: 1.5 }),
    ambCaillou: () => { [0, 0.11, 0.19].forEach((t, i) => noise({ t, d: 0.05, v: 0.05 - i * 0.012, type: 'bandpass', f: 1600 + i * 300, q: 3 })); },
    ambVerre: () => tone(2637 + Math.random() * 600, { type: 'sine', d: 0.9, v: 0.02 }),
    ambVerre2: () => { tone(1976, { type: 'triangle', d: 0.6, v: 0.015 }); tone(2960, { type: 'sine', t: 0.12, d: 0.7, v: 0.012 }); },
    ambSable: () => noise({ a: 0.4, d: 1.2, v: 0.05, type: 'highpass', f: 3500 }),
    ambLave: () => { tone(90 + Math.random() * 40, { type: 'sine', d: 0.25, v: 0.07, glide: 1.6 }); noise({ t: 0.08, d: 0.1, v: 0.04, f: 500 }); },
    ambLave2: () => noise({ a: 0.05, d: 0.5, v: 0.05, type: 'bandpass', f: 250, f2: 120, q: 2 }),
    ambGlace: () => { noise({ d: 0.04, v: 0.06, type: 'highpass', f: 4000 }); tone(3200, { type: 'sine', t: 0.02, d: 0.3, v: 0.012, glide: 0.6 }); },
    ambGlace2: () => tone(1400, { type: 'sine', d: 1.4, v: 0.015, glide: 0.5 }),
    ambMachine: () => { tone(110, { type: 'square', d: 0.5, v: 0.02, filt: 400 }); noise({ t: 0.3, d: 0.08, v: 0.04, type: 'bandpass', f: 2200, q: 4 }); },
    ambVapeur: () => noise({ a: 0.05, d: 0.8, v: 0.05, type: 'highpass', f: 2500 }),
    ambCrayon: () => { for (let i = 0; i < 4; i++) noise({ t: i * 0.09, d: 0.07, v: 0.03, type: 'bandpass', f: 3000 + i * 200, q: 2 }); },
    ambCouin: () => tone(900, { type: 'triangle', d: 0.18, v: 0.025, glide: 1.6 }),
    pfPret: () => { tone(880, { type: 'square', d: 0.07, v: 0.04, filt: 3000 }); tone(1320, { type: 'square', t: 0.12, d: 0.18, v: 0.04, filt: 3000 }); }
  };
  let lastPlay = {};
  Sfx.play = name => {
    if (!ac || prefs.mute || !SFX[name]) return;
    const now = ac.currentTime;
    if (lastPlay[name] && now - lastPlay[name] < 0.04) return; // pas deux fois le même son au même instant
    lastPlay[name] = now;
    try { SFX[name](); } catch (e) { }
  };

  /* ---------- moteur de fusée : grondement qui suit les gaz ; étouffé hors de l'air ---------- */
  Sfx.engine = (thr, air, big) => {
    if (!ac) return;
    if (!eng) {
      const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 200; lp.Q.value = 0.9;
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 42;
      const lo = ac.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = 120;
      const go = ac.createGain(); go.gain.value = 0.25;
      const g = ac.createGain(); g.gain.value = 0;
      s.connect(lp); lp.connect(g); o.connect(lo); lo.connect(go); go.connect(g); g.connect(gSfx);
      s.start(); o.start();
      eng = { s, lp, o, g };
    }
    const t = ac.currentTime, a = Math.max(0, Math.min(1, air));
    const v = thr > 0.01 ? (0.12 + 0.55 * thr) * (0.35 + 0.65 * a) * (big ? 1.15 : 1) : 0;
    eng.g.gain.setTargetAtTime(v, t, 0.08);
    eng.lp.frequency.setTargetAtTime(160 + (700 + 900 * thr) * a + 90 * thr, t, 0.1);
    eng.o.frequency.setTargetAtTime(34 + 26 * thr, t, 0.2);
  };
  Sfx.engineStop = () => {
    if (!eng) return;
    const e = eng; eng = null;
    e.g.gain.setTargetAtTime(0, ac.currentTime, 0.1);
    setTimeout(() => { try { e.s.stop(); e.o.stop(); } catch (x) { } }, 600);
  };

  /* ---------- bruits de la base ----------
     Test V1 : plus aucun bourdonnement ni souffle continu (« bruit blanc horrible »). Il ne reste que la musique, et de temps en temps
     un petit bruit court : goutte d'eau, caillou, tintement, grincement du monte-charge, sonar. Un toutes les 25 à 60 s, jamais deux fois le même. */
  Object.assign(SFX, {
    baseGoutte: () => [0, 0.16, 0.3].forEach((t, i) => tone(1250 - i * 90, { type: 'sine', t, d: 0.09, v: 0.05 / (i * 1.6 + 1), glide: 1.5 })),
    baseCaillou: () => [0, 0.11, 0.19].forEach((t, i) => tone(420 - i * 70, { type: 'triangle', t, d: 0.05, v: 0.045 - i * 0.012, glide: 0.6 })),
    baseTinte: () => { tone(1480, { type: 'triangle', d: 0.5, v: 0.022 }); tone(2210, { type: 'sine', t: 0.01, d: 0.7, v: 0.014 }); },
    baseGrince: () => { tone(290, { type: 'triangle', a: 0.08, d: 0.35, v: 0.03, glide: 1.35, filt: 1400 }); tone(380, { type: 'triangle', t: 0.45, a: 0.06, d: 0.3, v: 0.022, glide: 0.8, filt: 1400 }); },
    baseSonar: () => { tone(740, { type: 'sine', a: 0.02, d: 1.2, v: 0.025, glide: 0.99 }); tone(740, { type: 'sine', t: 0.7, a: 0.02, d: 1, v: 0.009 }); },
    baseOutil: () => [0, 0.22, 0.44].forEach(t => tone(620 + Math.random() * 60, { type: 'triangle', t, d: 0.1, v: 0.028, filt: 2200 }))
  });
  const BASE_BRUITS = ['baseGoutte', 'baseCaillou', 'baseTinte', 'baseGrince', 'baseSonar', 'baseOutil'];
  let bruitAt = 0, bruitDer = '';
  Sfx.hum = n => { // appelé chaque seconde par la base ; n = machines en marche (une base arrêtée reste silencieuse)
    if (!ac || prefs.mute || Sfx.fin) return;
    const t = ac.currentTime;
    if (!bruitAt) bruitAt = t + 20 + Math.random() * 25;
    if (!n || t < bruitAt) return;
    bruitAt = t + 25 + Math.random() * 35;
    const L = BASE_BRUITS.filter(k => k !== bruitDer); bruitDer = L[Math.floor(Math.random() * L.length)]; Sfx.play(bruitDer);
  };
  Sfx.humOff = () => { bruitAt = 0; };
  // test final : une nouvelle partie démarre toujours avec une musique (la radio laissée sur « Silence » repasse sur « Usine »)
  // V1 : et jamais muette ni à volume nul au départ dune partie neuve
  Sfx.radioNeuve = () => { if (!Sfx.station().id) prefs.station = 0; prefs.mute = false; if (!(prefs.music > 0.05)) prefs.music = 0.45; savePrefs(); applyPrefs(); };

  /* ---------- musique générative ----------
     Mode dorien sur ré, quatre accords qui tournent. « usine » : nappe lente et quelques notes de cloche.
     « vol » : même harmonie, basse pulsée et tic de charleston à 104 bpm. */
  const ROOT = 146.83; // ré
  const CH = [[0, 3, 7, 10], [-2, 2, 5, 9], [-4, 0, 3, 7], [-5, -1, 2, 5]];   // Rém7, Do, Si♭maj7, Lam(ish)
  const SCALE = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 17, 19];
  const hz = s => ROOT * Math.pow(2, s / 12);
  /* Radio du hangar : trois musiques de base et le silence. « usine » est la station choisie. */
  Sfx.STATIONS = [{ id: 'usine', n: 'Usine' }, { id: 'nuit', n: 'Nuit de Garock' }, { id: 'atelier', n: 'Atelier groove' }, { id: null, n: 'Silence' }];
  Sfx.station = () => Sfx.STATIONS[(prefs.station || 0) % Sfx.STATIONS.length];
  Sfx.radio = () => {
    prefs.station = ((prefs.station || 0) + 1) % Sfx.STATIONS.length; savePrefs();
    if (ac) { noise({ d: 0.25, v: 0.12, type: 'bandpass', f: 2500, q: 0.8 }); tone(1800, { type: 'square', t: 0.02, d: 0.03, v: 0.04, filt: 3000 }); }
    if (Sfx.wantMusic === 'usine' || Sfx.wantMusic === undefined) Sfx.music('usine');
    return Sfx.station();
  };
  Sfx.music = mode => {
    Sfx.wantMusic = mode;
    if (mode === 'usine') mode = Sfx.station().id;
    if (!ac) return;
    if (mus && mus.mode === mode) return;
    if (mus) stopMusic();
    if (!mode) return;
    mus = { mode, next: ac.currentTime + 0.1, step: 0, bus: ac.createGain(), voices: [] };
    mus.bus.gain.value = 0; mus.bus.connect(gMusic);
    mus.bus.gain.setTargetAtTime(mode === 'trait' ? 2.2 : 1, ac.currentTime, mode === 'trait' ? 0.4 : 1.5);
    mus.iv = setInterval(schedule, 200);
    schedule();
  };
  function stopMusic() {
    const m = mus; mus = null;
    clearInterval(m.iv);
    m.bus.gain.setTargetAtTime(0, ac.currentTime, 0.6);
    setTimeout(() => { try { m.bus.disconnect(); } catch (e) { } }, 3000);
  }
  function pad(freqs, t0, dur, out) {
    const g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 0.5;
    f.frequency.setValueAtTime(500, t0); f.frequency.linearRampToValueAtTime(1100, t0 + dur * 0.5); f.frequency.linearRampToValueAtTime(500, t0 + dur);
    g.connect(out); f.connect(g);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.07, t0 + 1.6); g.gain.setValueAtTime(0.07, t0 + dur - 1.4); g.gain.linearRampToValueAtTime(0.0001, t0 + dur + 0.6);
    freqs.forEach(fr => [-6, 6].forEach(det => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = det; o.connect(f); o.start(t0); o.stop(t0 + dur + 0.8); }));
  }
  function bell(fr, t0, v, out) {
    [1, 2.76].forEach((m, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = fr * m; o.connect(g); g.connect(out); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v / (i ? 4 : 1), t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (i ? 1.2 : 3)); o.start(t0); o.stop(t0 + 3.1); });
  }
  // « atelier » : petit groove en majeur, 84 bpm.
  const CH_ATEL = [[0, 4, 7, 11], [5, 9, 12, 16], [-3, 0, 4, 7], [2, 5, 9, 12]];
  // « nuit » : berceuse à la flûte douce, bourdon tremblant, grillons et vent. Ni nappe ni cloches, pour ne pas ressembler à « usine ».
  const NUIT_MEL = [
    [12, null, 15, null, 19, null, 17, 15, 12, null, null, null, 10, null, 12, null, 15, null, 19, null, 22, null, 19, 17, 15, null, null, null, null, null, null, null],
    [12, null, 15, null, 19, null, 17, 15, 12, null, null, null, 10, null, 7, null, 8, null, 10, null, 12, null, 10, 8, 7, null, null, null, null, null, null, null]];
  const NUIT_ROOT = [0, -4, 0, -5];
  function flute(fr, t0, dur, v, out) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
    o.type = 'sine'; o.frequency.value = fr; o2.type = 'triangle'; o2.frequency.value = fr * 2;
    lfo.frequency.value = 5.2; lg.gain.value = fr * 0.008; lfo.connect(lg); lg.connect(o.frequency);
    const g2 = ac.createGain(); g2.gain.value = 0.12; o2.connect(g2); g2.connect(g); o.connect(g); g.connect(out);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.09); g.gain.setValueAtTime(v * 0.8, t0 + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    [o, o2, lfo].forEach(x => { x.start(t0); x.stop(t0 + dur + 0.05); });
  }
  function drone(fr, t0, dur, out) {
    const g = ac.createGain(), trem = ac.createOscillator(), tg = ac.createGain();
    trem.frequency.value = 0.35; tg.gain.value = 0.02; trem.connect(tg); tg.connect(g.gain);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.045, t0 + 2); g.gain.setValueAtTime(0.045, t0 + dur - 1.5); g.gain.linearRampToValueAtTime(0.0001, t0 + dur + 0.5);
    g.connect(out);
    [fr, fr * 1.5].forEach(f => { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(g); o.start(t0); o.stop(t0 + dur + 0.6); });
    trem.start(t0); trem.stop(t0 + dur + 0.6);
  }
  function cricket(t0, out) {
    const f = 4200 + Math.random() * 900;
    for (let k = 0; k < 3; k++) { const o = ac.createOscillator(), g = ac.createGain(), tt = t0 + k * 0.07; o.frequency.value = f; o.connect(g); g.connect(out); g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.012, tt + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.045); o.start(tt); o.stop(tt + 0.05); }
  }
  function wind(t0, dur, out) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(300, t0); f.frequency.linearRampToValueAtTime(700 + Math.random() * 500, t0 + dur * 0.5); f.frequency.linearRampToValueAtTime(260, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.035, t0 + dur * 0.45); g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t0); s.stop(t0 + dur + 0.1);
  }
  function soft(fr, t0, dur, v, type, out) { // note douce (piano électrique simplifié)
    const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = type || 'triangle'; o.frequency.value = fr; f.type = 'lowpass'; f.frequency.value = 1800;
    o.connect(f); f.connect(g); g.connect(out);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function kick(t0, out) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(120, t0); o.frequency.exponentialRampToValueAtTime(42, t0 + 0.18);
    o.connect(g); g.connect(out); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
    o.start(t0); o.stop(t0 + 0.32);
  }
  function tick(t0, v, f0, out) {
    const n = ac.createBufferSource(), hf = ac.createBiquadFilter(), hg = ac.createGain(); n.buffer = noiseBuf;
    hf.type = 'highpass'; hf.frequency.value = f0; n.connect(hf); hf.connect(hg); hg.connect(out);
    hg.gain.setValueAtTime(0.0001, t0); hg.gain.exponentialRampToValueAtTime(v, t0 + 0.003); hg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
    n.start(t0, Math.random()); n.stop(t0 + 0.07);
  }
  /* Musiques des mondes (retours de test 4) : une par planète, dès le mini-jeu de trajet et jusqu'à la pose.
     root = fondamentale (Hz), ch = accords (demi-tons), beat = durée d'un pas (s). */
  const THEMES = {
    // Opaline : lune grise et silencieuse. Nappe de verre très lente, cloches lointaines en pentatonique, beaucoup d'air.
    opaline: { root: 164.81, beat: 0.55, ch: [[0, 7, 12, 16], [-3, 4, 9, 12], [-7, 0, 5, 9], [-5, 2, 7, 11]], mel: [0, 2, 4, 7, 9, 12, 14, 16] },
    // Ocre : désert rouillé. Tambour à main, cordes pincées en mode phrygien, vent de sable.
    ocre: { root: 110, beat: 60 / 96 / 2, ch: [[0, 7, 12, 15], [1, 8, 13, 17], [0, 7, 12, 15], [-2, 5, 10, 13]], mel: [0, 1, 4, 5, 7, 8, 10, 12] },
    // Givre : glace cristalline. Boîte à musique en lydien, nappe de sinus, scintillements aigus.
    givre: { root: 196, beat: 0.4, ch: [[0, 4, 7, 11], [2, 6, 9, 14], [-5, 2, 7, 11], [-3, 4, 7, 12]], mel: [0, 2, 4, 6, 7, 9, 11, 12, 14, 16] },
    // Brasier : forge. Basse qui martèle, grosse caisse à chaque temps, accords sombres, ça presse.
    brasier: { root: 82.41, beat: 60 / 126 / 2, ch: [[0, 7, 12, 15], [1, 8, 13, 16], [-2, 5, 10, 14], [0, 6, 12, 15]], mel: [0, 1, 3, 5, 7, 8, 10, 12] },
    // Colosse et l'Arche : majestueux. Bourdon grave, grandes nappes, timbale, thème de cuivres lent.
    colosse: { root: 98, beat: 0.6, ch: [[0, 7, 12, 16], [-4, 3, 8, 12], [-2, 5, 10, 14], [-7, 0, 5, 9]], mel: [0, 2, 4, 5, 7, 9, 11, 12] },
    // Les Confins : la carte (mystère calme), la Faille (aventure, ça avance), le Gardien (combat).
    confins: { root: 146.83, beat: 0.5, ch: [[0, 3, 7, 14], [-4, 3, 8, 12], [-2, 5, 9, 14], [-5, 2, 7, 10]], mel: [0, 2, 3, 7, 10, 12, 14, 15] },
    faille: { root: 110, beat: 60 / 112 / 2, ch: [[0, 3, 7, 10], [-4, 3, 8, 12], [-2, 5, 10, 14], [-5, 2, 7, 10]], mel: [0, 3, 5, 7, 10, 12, 15] },
    gardien: { root: 82.41, beat: 60 / 144 / 2, ch: [[0, 7, 12, 15], [1, 8, 13, 16], [-2, 5, 10, 13], [-4, 3, 8, 12]], mel: [0, 1, 3, 7, 8, 12] }
  };
  Sfx.THEMES = Object.keys(THEMES);
  /* Pour les mondes des Confins (js/confins/mondes/*.js) : ajouter un thème ou un son sans toucher à ce fichier.
     Sfx.ajouteTheme('opalineNiveau', { root, beat, ch, mel }) · Sfx.ajouteSon('pfGrappin', () => { Sfx.tone(…); Sfx.noise({…}); })
     Sfx.tone(freq, { type, t, a, d, v, glide, filt }) et Sfx.noise({ d, v, f, f2, type }) sont les briques de tous les sons. */
  /* Sfx.themeJeu(id, fn) : la partition d'un thème ajouté (sans elle, un thème ajouté reste muet). fn reçoit, à chaque pas :
     { t, s, b (pas dans la mesure de 16), beat, out, ch (accord en cours), h (demi-tons → Hz), R, melN, mel, et les instruments
     pad, bell, flute, drone, wind, soft, kick, tick, pluck, brass }. Les mondes qui jouent leur propre musique (M4, M5) n'en ont pas besoin. */
  Sfx.themeJeu = (id, fn) => { if (THEMES[id]) THEMES[id].jeu = fn; };
  Sfx.ajouteTheme = (id, t) => { THEMES[id] = t; if (!Sfx.THEMES.includes(id)) Sfx.THEMES.push(id); };
  Sfx.ajouteSon = (id, fn) => { SFX[id] = fn; };
  /* Test V1 : la musique du « trait de Muski ». Un air écrit (pas tiré au hasard), en do majeur, qui sifflote : on dirait quelqu'un qui
     dessine au tableau en chantonnant. Quatre couplets A A' B A de 64 croches : le sifflet seul, puis les clochettes, puis le piano, puis tous.
     Ukulélé à contretemps, basse pincée, un toc de craie par mesure. Elle joue dans la page de la base : elle ne coupe donc pas d'un écran à l'autre. */
  THEMES.trait = { root: 261.63, beat: 0.265, ch: [[0, 4, 7]], mel: [0] }; Sfx.THEMES.push('trait');
  const _ = null, TR_A = [7, _, 4, 7, _, 9, 7, _, 4, _, 0, 4, _, 5, 4, _, 5, _, 9, _, 12, _, 9, _, 7, _, _, 5, 2, _, _, _, 7, _, 4, 7, _, 9, 7, _, 12, _, 9, 7, _, 4, _, _, 5, _, 5, 7, _, 5, 2, _],
    TR_F1 = [0, _, _, _, _, _, _, _], TR_F2 = [0, _, 4, _, 7, _, 12, _],
    TR_B = [9, _, _, 12, _, _, 9, _, 11, _, _, 7, _, _, _, _, 7, _, _, 11, _, _, 7, _, 9, _, _, 4, _, _, _, _, 5, _, 7, _, 9, _, 12, _, 14, _, 12, _, 11, _, 7, _, 12, _, _, _, 7, _, 4, _, 5, _, 2, _, _, _, _, _];
  const TR_DO = [0, 4, 7], TR_LA = [-3, 0, 4], TR_FA = [-7, -3, 0], TR_SOL = [-5, -1, 2], TR_MI = [-8, -5, -1];
  const TR_CA = [TR_DO, TR_LA, TR_FA, TR_SOL, TR_DO, TR_LA, TR_SOL, TR_DO], TR_CB = [TR_FA, TR_SOL, TR_MI, TR_LA, TR_FA, TR_SOL, TR_DO, TR_SOL];
  const TR_MEL = [TR_A.concat(TR_F1), TR_A.concat(TR_F2), TR_B, TR_A.concat(TR_F1)];
  THEMES.trait.jeu = m => {
    const part = Math.floor(m.s / 64) % 4, i = m.s % 64, p = i % 8, ch = (part === 2 ? TR_CB : TR_CA)[i >> 3], mel = TR_MEL[part], n = mel[i], B = m.beat;
    const t = m.t + (i % 2 ? B * 0.12 : 0); // un léger balancement
    if (n != null) {
      let L = 1; while (i + L < 64 && mel[i + L] == null && L < 5) L++;
      if (part === 2) m.soft(m.h(n), t, B * (L + 1.5), 0.085, 'triangle', m.out); else m.flute(m.h(n + 12), t, B * (L + 0.4), 0.034, m.out);
      if (part === 1 || part === 3) { if (p === 0 || p === 4) m.bell(m.h(n + 12), t, 0.02, m.out); }
      if (part === 3) m.soft(m.h(n), t, B * (L + 1), 0.045, 'triangle', m.out);
    }
    if (p === 0) m.pluck(m.h(ch[0] - 12), t, 0.085, m.out);
    if (p === 4) m.pluck(m.h(ch[2] - 12), t, 0.06, m.out);
    if (p === 2 || p === 6 || (p === 7 && part === 3)) ch.forEach((x, k) => m.pluck(m.h(x + 12), t + k * 0.014, 0.02, m.out)); // ukulélé
    if (p === 6) m.tick(t, 0.018, 2600, m.out); // la craie qui tape
  };
  Sfx.tone = (f, o) => { if (ac) tone(f, o); };
  Sfx.noise = o => { if (ac) noise(o); };
  function pluck(fr, t0, v, out) { // corde pincée : dent de scie filtrée qui se referme vite
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = fr; f.type = 'lowpass'; f.frequency.setValueAtTime(2600, t0); f.frequency.exponentialRampToValueAtTime(300, t0 + 0.35);
    o.connect(f); f.connect(g); g.connect(out); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
    o.start(t0); o.stop(t0 + 0.65);
  }
  function brass(fr, t0, dur, v, out) { // cuivre doux : dent de scie qui s'ouvre lentement
    const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.value = fr; o2.frequency.value = fr; o2.detune.value = 8; f.type = 'lowpass';
    f.frequency.setValueAtTime(300, t0); f.frequency.linearRampToValueAtTime(1400, t0 + dur * 0.4); f.frequency.linearRampToValueAtTime(600, t0 + dur);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(out);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.25); g.gain.setValueAtTime(v, t0 + dur - 0.3); g.gain.linearRampToValueAtTime(0.0001, t0 + dur + 0.2);
    [o, o2].forEach(x => { x.start(t0); x.stop(t0 + dur + 0.25); });
  }
  function themeStep(T, mode, t, s, beat, out) {
    const h = st => T.root * Math.pow(2, st / 12), bar = 16, ch = T.ch[Math.floor(s / bar) % T.ch.length], b = s % bar, R = Math.random;
    const melN = () => T.mel[Math.floor(R() * T.mel.length)];
    if (mode === 'opaline') {
      if (b === 0) pad(ch.map(x => h(x - 12)), t, bar * beat, out);
      if (s % 32 === 0) wind(t, 32 * beat, out);
      if (R() < 0.12) { const n = h(melN() + 12); bell(n, t, 0.05, out); bell(n, t + beat * 3, 0.02, out); } // écho
    } else if (mode === 'ocre') {
      if (b === 0 || b === 6 || b === 10) kick(t, out);
      if (b % 4 === 2) tick(t, 0.05, 1800, out);
      if (b % 2 === 1 && R() < 0.6) tick(t, 0.02, 6000, out);
      if (b === 0) drone(h(ch[0] - 12), t, bar * beat, out);
      if (b % 2 === 0 && R() < 0.55) pluck(h(melN()), t, 0.07, out);
      if (s % 64 === 0) wind(t, 24 * beat, out);
    } else if (mode === 'givre') {
      if (b === 0) { const g = ac.createGain(); g.gain.value = 0.6; g.connect(out); pad(ch.map(x => h(x - 12)), t, bar * beat, g); }
      if (b % 2 === 0) soft(h(ch[(b >> 1) % 4] + 12), t, beat * 4, 0.05, 'sine', out); // boîte à musique
      if (R() < 0.08) bell(h(melN() + 24), t, 0.025, out);
      if (b % 4 === 3) tick(t, 0.012, 9000, out);
    } else if (mode === 'brasier') {
      if (b % 4 === 0) kick(t, out);
      if (b % 8 === 4) tick(t, 0.07, 1500, out);
      if (b % 2 === 1) tick(t, 0.03, 7000, out);
      const bo = ac.createOscillator(), bg = ac.createGain(), bf = ac.createBiquadFilter();
      bo.type = 'square'; bo.frequency.value = h(ch[0] - 12) * (b === 14 ? 2 : 1); bf.type = 'lowpass'; bf.frequency.value = 300 + (b % 4) * 60;
      bo.connect(bf); bf.connect(bg); bg.connect(out); bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(b % 4 === 0 ? 0.15 : 0.08, t + 0.008); bg.gain.exponentialRampToValueAtTime(0.0001, t + beat * 0.8); bo.start(t); bo.stop(t + beat);
      if (b === 0) pad(ch.map(x => h(x)), t, bar * beat, out);
      if (b === 8 || b === 12 || (b === 15 && R() < 0.5)) bell(h(ch[1] + 12), t, 0.04, out);
    } else if (mode === 'confins') {
      if (b === 0) pad(ch.map(x => h(x - 12)), t, bar * beat, out);
      if (s % 32 === 0) wind(t, 28 * beat, out);
      if (b % 4 === 2 && R() < 0.5) soft(h(melN() + 12), t, beat * 5, 0.04, 'sine', out);
      if (R() < 0.06) bell(h(melN() + 24), t, 0.025, out);
    } else if (mode === 'faille') {
      if (b === 0 || b === 8 || (b === 11 && R() < 0.5)) kick(t, out);
      if (b % 8 === 4) tick(t, 0.05, 1600, out);
      if (b % 2 === 1) tick(t, 0.016, 7500, out);
      if (b % 2 === 0) pluck(h(ch[b % 4 === 0 ? 0 : 1] - 12), t, 0.05, out);
      if (b === 0) pad(ch.map(x => h(x)), t, bar * beat, out);
      if ((b === 2 || b === 6 || b === 10 || b === 13) && R() < 0.7) soft(h(melN() + 12), t, beat * 2.2, 0.045, 'triangle', out);
      if (s % 64 === 48) wind(t, 16 * beat, out);
    } else if (mode === 'gardien') {
      if (b % 4 === 0) kick(t, out);
      if (b % 8 === 4) tick(t, 0.08, 1400, out);
      if (b % 2 === 1) tick(t, 0.03, 7000, out);
      const bo = ac.createOscillator(), bg = ac.createGain(), bf = ac.createBiquadFilter();
      bo.type = 'sawtooth'; bo.frequency.value = h(ch[0] - 12) * (b % 8 === 7 ? 2 : 1); bf.type = 'lowpass'; bf.frequency.value = 380;
      bo.connect(bf); bf.connect(bg); bg.connect(out); bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(0.1, t + 0.006); bg.gain.exponentialRampToValueAtTime(0.0001, t + beat * 0.9); bo.start(t); bo.stop(t + beat);
      if (b === 0 || b === 6 || b === 12) bell(h(ch[1] + 12), t, 0.035, out);
      if (b === 0) drone(h(ch[0] - 24), t, bar * beat, out);
    } else if (mode === 'colosse') {
      if (b === 0) { pad(ch.map(x => h(x - 12)), t, bar * beat, out); drone(h(ch[0] - 24), t, bar * beat, out); kick(t, out); }
      if (b === 8) kick(t, out);
      const ph = Math.floor(s / bar) % 4;
      if (ph !== 3 && (b === 0 || b === 6 || b === 10)) brass(h(T.mel[(Math.floor(s / bar) * 3 + b) % T.mel.length]), t, beat * (b === 10 ? 6 : 5), 0.05, out);
      if (R() < 0.05) bell(h(melN() + 24), t, 0.03, out);
    } else if (T.jeu) T.jeu({ t, s, b, bar, beat, out, ch, h, R, melN, mel: T.mel, pad, bell, flute, drone, wind, soft, kick, tick, pluck, brass }); // partition fournie par un monde (Sfx.themeJeu)
  }
  /* ---------- cinématique d'intro ----------
     Sfx.hold(true/false) : pause de tout le son (la cinématique se met en pause avec Espace).
     Sfx.robot(n) : voix de Muski, n syllabes de bips. Sfx.score('intro' | 'court') : musique écrite pour l'intro, calée sur son minutage. */
  Sfx.hold = on => { Sfx.held = !!on; if (ac) { if (on) ac.suspend(); else ac.resume(); } };
  Sfx.robot = (n, gap = 0.11) => {
    if (!ac || prefs.mute) return;
    let f = 700;
    for (let i = 0; i < n; i++) { f = Math.max(480, Math.min(1000, f + (Math.random() - 0.45) * 260)); tone(f, { type: 'square', t: i * gap, a: 0.004, d: 0.07, v: 0.035, filt: 2200, glide: i === n - 1 ? 0.8 : 1.04 }); }
  };
  let score = null;
  Sfx.scoreStop = () => {
    if (!score) return; const b = score; score = null;
    b.gain.cancelScheduledValues(ac.currentTime); b.gain.setTargetAtTime(0, ac.currentTime, 0.4);
    setTimeout(() => { try { b.disconnect(); } catch (e) { } }, 2500);
  };
  /* ---------- musique de fin (retours de test 9) ----------
     Toute autre musique que celle du jeu : une valse légère en mi majeur, sans aucune note grave (rien sous le si 247 Hz).
     Harpe en arpèges, nappe de verre en sinus, flûte qui chante à partir du 2e tour, clochettes au 3e.
     Elle tourne sans fin, du clic « Réveiller l'équipage » jusqu'à la fin de la cinématique : aucun changement au choix. */
  const FROOT = 329.63, fhz = n => FROOT * Math.pow(2, n / 12), FBEAT = 0.62;
  const FCH = [[0, 4, 7], [3, 6, 11], [1, 4, 9], [0, 5, 9], [2, 5, 9], [0, 5, 9], [4, 6, 11], [3, 6, 11]]; // mi, si, do♯m, la, fa♯m, la, si sus4, si
  const FMEL = [[16, null, 19], [24, null, null], [23, null, 19], [19, null, null], [21, null, 16], [21, null, 23], [24, null, 21], [17, null, null],
    [14, null, 17], [21, null, 17], [16, null, 17], [21, null, null], [19, null, 16], [17, null, 16], [14, null, null], [null, null, null]];
  const FARP = [[0, 2, 3, 4, 3, 2], [0, 2, 3, 5, 4, 3]];
  let fin = null;
  function finBar() {
    const b = fin.bar, t0 = fin.next, ch = FCH[Math.floor(b / 2) % FCH.length], cyc = Math.floor(b / 16), V = [...ch, ...ch.map(p => p + 12)], out = fin.bus;
    FARP[b % 2].forEach((k, i) => soft(fhz(V[k]), t0 + i * FBEAT / 2, 1.8, i === 0 ? 0.1 : 0.07, 'sine', out)); // harpe
    if (b % 2 === 0) ch.forEach(p => { const o = ac.createOscillator(), g = ac.createGain(), d = FBEAT * 6; o.type = 'sine'; o.frequency.value = fhz(p); o.connect(g); g.connect(out);
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.03, t0 + 1.2); g.gain.setValueAtTime(0.03, t0 + d - 0.8); g.gain.linearRampToValueAtTime(0.0001, t0 + d + 0.4); o.start(t0); o.stop(t0 + d + 0.5); }); // nappe de verre
    if (cyc >= 1) FMEL[b % 16].forEach((n, i, a) => { if (n == null) return; let L = 1; while (i + L < 3 && a[i + L] == null) L++; flute(fhz(n), t0 + i * FBEAT, FBEAT * (L + 0.6), 0.08, out); });
    if (cyc >= 2 && b % 4 === 3) bell(fhz(ch[2] + 24), t0 + FBEAT * 2, 0.035, out);
    fin.bar++; fin.next += FBEAT * 3;
  }
  Sfx.finale = on => {
    if (!ac) return;
    if (on) {
      if (fin) return;
      Sfx.scoreStop(); if (mus) stopMusic();
      fin = { bar: 0, next: ac.currentTime + 0.15, bus: ac.createGain() };
      fin.bus.connect(finBus() || gMusic); fin.bus.gain.setValueAtTime(0.0001, ac.currentTime); fin.bus.gain.linearRampToValueAtTime(1, ac.currentTime + 2);
      const sch = () => { if (!fin) return; while (fin.next < ac.currentTime + 1.2) finBar(); };
      fin.iv = setInterval(sch, 200); sch();
    } else if (fin) {
      const f = fin; fin = null; clearInterval(f.iv);
      f.bus.gain.cancelScheduledValues(ac.currentTime); f.bus.gain.setTargetAtTime(0, ac.currentTime, 0.6);
      setTimeout(() => { try { f.bus.disconnect(); } catch (e) { } }, 4000);
    }
  };
  Sfx.finaleOn = () => !!fin;
  Sfx.finaleChime = () => { if (!ac || !fin) return; const t = ac.currentTime + 0.05; [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => bell(fhz(n + 12), t + i * 0.18, 0.08, fin.bus)); };
  Sfx.score = name => {
    if (!ac) return;
    Sfx.scoreStop();
    const bus = ac.createGain(); bus.connect(finBus() || gMusic); score = bus;
    const T = ac.currentTime + 0.05, at = s => T + s;
    const melo = (notes, s0, beat, v) => notes.forEach((n, i) => { if (n != null) flute(hz(n), at(s0 + i * beat), beat * (notes[i + 1] == null ? 2.4 : 1.4), v, bus); });
    if (name === 'court') {
      pad([0, 3, 7, 10].map(x => hz(x - 12)), at(0), 7, bus);
      pad([-2, 2, 5, 9].map(x => hz(x - 12)), at(7), 8, bus);
      melo([12, null, 15, 19, null, 17, 15, null, 12, null, null, null], 5, 0.45, 0.05);
      [0, 7, 12, 19].forEach((n, i) => bell(hz(n + 12), at(10.5 + i * 0.12), 0.07, bus));
      bus.gain.setValueAtTime(1, at(13)); bus.gain.linearRampToValueAtTime(0.0001, at(15.5));
      return;
    }
    // 1) 0–9 s : calme, nappe et quelques cloches
    pad([0, 3, 7, 10].map(x => hz(x - 12)), at(0), 9.5, bus);
    [[1.5, 12], [3.2, 19], [5, 15], [7.1, 17]].forEach(([s, n]) => bell(hz(n), at(s), 0.05, bus));
    // 2) 9–19 s : le signal (motif de trois notes), puis tension qui accélère
    drone(hz(-24), at(9), 10, bus);
    [9.6, 11.6].forEach(s => [21, 26, 24].forEach((n, i) => bell(hz(n), at(s + i * 0.28), 0.045, bus)));
    for (let s = 13, g = 0.5; s < 19; s += g, g = Math.max(0.18, g * 0.93)) tick(at(s), 0.03, 5000, bus);
    // 3) 19–31 s : mystère, la caméra découvre Garock
    pad([-2, 2, 5, 9].map(x => hz(x - 24)), at(19), 6, bus);
    pad([-5, -1, 2, 5].map(x => hz(x - 24)), at(25), 6.5, bus);
    [20.5, 24.5, 28.5].forEach(s => [21, 26, 24].forEach((n, i) => bell(hz(n), at(s + i * 0.3), 0.04, bus)));
    // 4) 31–38,8 s : chute, battements de cœur qui s'accélèrent
    for (let s = 31, g = 0.8; s < 38; s += g, g = Math.max(0.3, g * 0.92)) kick(at(s), bus);
    { const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 500; o.frequency.setValueAtTime(55, at(31)); o.frequency.exponentialRampToValueAtTime(110, at(38)); g.gain.setValueAtTime(0.0001, at(31)); g.gain.linearRampToValueAtTime(0.06, at(37.6)); g.gain.linearRampToValueAtTime(0.0001, at(38)); o.connect(f); f.connect(g); g.connect(bus); o.start(at(31)); o.stop(at(38.2)); }
    // 5) 38–42 s : silence (ralenti, écran noir, redémarrage)
    // 6) 42–50 s : retour à la vie, mélodie à la flûte
    pad([0, 3, 7, 10].map(x => hz(x - 12)), at(42.5), 8, bus);
    melo([12, null, 15, null, 19, null, 17, 15, 12, null, null, null, 10, null, 12, null, 15, null, 19, 22, 19, null, null, null], 43.5, 0.3, 0.05);
    // 7) 50,5 s : le titre, accord plein qui tient jusqu'au fondu
    pad([-2, 2, 5, 9, 14].map(x => hz(x - 12)), at(50.5), 8, bus);
    drone(hz(-24 - 2), at(50.5), 8, bus);
    melo([14, null, 17, 21, null, 19, 17, null, 14, null, null, null], 54, 0.4, 0.04);
    bus.gain.setValueAtTime(1, at(57)); bus.gain.linearRampToValueAtTime(0.0001, at(59.5));
  };

  function schedule() {
    if (!mus) return;
    const ahead = 1.6; // assez large pour survivre à un onglet en arrière-plan (minuteries ralenties)
    const mode = mus.mode, fly = mode === 'vol', TH = THEMES[mode];
    const beat = TH ? TH.beat : fly ? 60 / 104 / 2 : mode === 'nuit' ? 0.42 : mode === 'atelier' ? 60 / 84 / 2 : 0.5;
    const bar = 16, CHS = mode === 'atelier' ? CH_ATEL : CH;
    while (mus.next < ac.currentTime + ahead) {
      const t = mus.next, s = mus.step, ci = Math.floor(s / bar) % CHS.length, ch = CHS[ci];
      if (TH) themeStep(TH, mode, t, s, beat, mus.bus);
      else if (mode === 'nuit') {
        const ph = Math.floor(s / 32), mel = NUIT_MEL[ph % 2], k = s % 32, nt = mel[k];
        if (s % 32 === 0) { drone(hz(NUIT_ROOT[ph % 4] - 24), t, 32 * beat, mus.bus); } // test V1 : plus de vent à la base
        if (nt != null && ph % 4 !== 3) flute(hz(nt), t, mel[(k + 1) % 32] == null ? beat * 3.2 : beat * 1.6, 0.06, mus.bus); // la 4e phrase se tait : juste le vent et les grillons
        if (Math.random() < 0.05) cricket(t, mus.bus);
      } else if (mode === 'atelier') {
        if (s % 8 === 0 || s % 16 === 11) kick(t, mus.bus);
        if (s % 8 === 4) tick(t, 0.05, 2500, mus.bus);
        if (s % 2 === 1) tick(t, 0.018, 8000, mus.bus);
        if (s % 4 === 0) soft(hz(ch[s % 8 === 0 ? 0 : 2] - 24), t, beat * 3.5, 0.13, 'sine', mus.bus);
        if (s % 8 === 2 || s % 8 === 7) ch.forEach((x, i) => soft(hz(x), t + i * 0.012, beat * 2.5, 0.035, 'triangle', mus.bus));
        if (s % 16 === 14 && Math.random() < 0.6) soft(hz(ch[3] + 12), t, beat * 2, 0.04, 'sine', mus.bus);
      } else {
        if (s % bar === 0) pad(ch.map(x => hz(x - 12)), t, bar * beat, mus.bus);
        if (fly) {
          // basse pulsée sur la fondamentale, accent au premier temps
          const bo = ac.createOscillator(), bg = ac.createGain(), bf = ac.createBiquadFilter();
          bo.type = 'square'; bo.frequency.value = hz(ch[0] - 24) * (s % 8 === 6 ? 1.5 : 1); bf.type = 'lowpass'; bf.frequency.value = 380;
          bo.connect(bf); bf.connect(bg); bg.connect(mus.bus);
          bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(s % 4 === 0 ? 0.16 : 0.09, t + 0.01); bg.gain.exponentialRampToValueAtTime(0.0001, t + beat * 0.9);
          bo.start(t); bo.stop(t + beat);
          if (s % 2 === 1) tick(t, 0.035, 7000, mus.bus); // charleston
          if (s % 4 === 2 || (s % 8 === 7 && Math.random() < 0.5)) bell(hz(ch[(s >> 1) % 4] + 12), t, 0.05, mus.bus); // arpège
        } else if (Math.random() < 0.09) {
          bell(hz(SCALE[Math.floor(Math.random() * SCALE.length)] + 12), t, 0.06, mus.bus);
        }
      }
      mus.step++; mus.next += beat;
    }
  }

  /* ---------- voix de Muski (retours de test 5) : babillage robot ----------
     Un petit bip mélodieux par syllabe (une lettre sur deux), hauteur tirée de la lettre sur une gamme pentatonique ;
     voyelles plus aiguës, ponctuation = silence. Une nouvelle réplique coupe la précédente.
     voice : 'muski' (aigu, rond) ou 'zero' (plus grave, plus grinçant) ou 'bobine' (aigu, métallique). */
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
  Sfx.babble = (text, voice = 'muski', max = 46) => { // max = 3 en jeu (test 6) : deux trois bips, puis le logo « parle »
    if (!ac || !Sfx.ready || prefs.mute || !text) return;
    const V = { muski: { f: 520, type: 'triangle', step: 0.062, v: 0.09, filt: 0 }, zero: { f: 300, type: 'square', step: 0.075, v: 0.05, filt: 1400 }, bobine: { f: 700, type: 'sine', step: 0.055, v: 0.08, filt: 0 } }[voice] || {};
    if (Sfx._bab) { try { Sfx._bab.gain.setTargetAtTime(0, ac.currentTime, 0.02); } catch (e) { } }
    const out = ac.createGain(); out.gain.value = 1; out.connect(finBus() || gSfx); Sfx._bab = out;
    const s = String(text).replace(/«|»|“|”/g, '').slice(0, 140);
    let t = 0.02, n = 0, i = 0;
    while (i < s.length && n < max) {
      const c = s[i];
      if (/[.!?…]/.test(c)) { t += 0.16; i++; continue; }
      if (/[,;:]/.test(c)) { t += 0.09; i++; continue; }
      if (/\s/.test(c)) { t += 0.035; i++; continue; }
      const low = c.toLowerCase(), vow = /[aeiouyàâéèêëîïôûù]/.test(low), code = low.charCodeAt(0);
      const semi = PENTA[code % PENTA.length] + (vow ? 5 : 0) + (s[i + 1] === '?' || s[i + 2] === '?' ? 7 : 0);
      tone(V.f * Math.pow(2, semi / 12), { type: V.type, t, a: 0.006, d: V.step * 0.8, v: V.v * (vow ? 1 : 0.75), glide: voice === 'zero' ? 0.92 : 1.04, out, filt: V.filt });
      t += V.step; n++; i += 2;
    }
  };
  Sfx.bipbip = () => { // blagues de Muski : deux bips simples, toujours les mêmes (retour après test 9)
    if (!ac || !Sfx.ready || prefs.mute) return;
    const out = ac.createGain(); out.gain.value = 1; out.connect(finBus() || gSfx);
    [0.02, 0.17].forEach(t => tone(880, { type: 'sine', t, a: 0.005, d: 0.08, v: 0.08, out }));
  };
})(window.F = window.F || {});
/* Logo « Muski parle » (retours de test 6) : trois points qui s'animent à côté de la réplique. */
(function (F) {
  F.talkFx = sel => { const e = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!e) return; e.classList.remove('talking'); void e.offsetWidth; e.classList.add('talking'); clearTimeout(e._tk); e._tk = setTimeout(() => e.classList.remove('talking'), 1600); };
})(window.F);
