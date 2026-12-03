/* Small sounds for taps, made by the browser, so there are no audio files to load.
   sound("name") plays one. If several are asked for in the same moment, the last named one wins,
   which lets a button's own sound replace the plain tap.                                          */
const sound = (() => {
  const KEY = "plumkin2-sound", VOLUME = .5;
  let on = true, ctx, out, next = null;
  try { on = localStorage.getItem(KEY) !== "off"; } catch { /* private browsing: sound stays on */ }

  // A note that can slide from one pitch to another, with a quick start and a soft end.
  function note(c, to, at, from, till, long, loud, type = "sine") {
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + .01 + at;
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(till, t + long * .7);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(loud, t + .006);
    g.gain.exponentialRampToValueAtTime(.0001, t + long);
    o.connect(g).connect(to);
    o.start(t); o.stop(t + long + .02);
  }
  // A wooden toy xylophone bar: the note plus a short, higher knock.
  function bar(c, to, at, pitch, loud = .3) {
    note(c, to, at, pitch, pitch, .38, loud);
    note(c, to, at, pitch * 4, pitch * 4, .07, loud * .3);
  }
  // Paper: a short rush of filtered noise.
  function rustle(c, to, at, long, loud, pitch) {
    const size = Math.ceil(c.sampleRate * long), b = c.createBuffer(1, size, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < size; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / size) ** 2;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = "bandpass"; f.frequency.value = pitch; f.Q.value = .8; g.gain.value = loud;
    s.connect(f).connect(g).connect(to);
    s.start(c.currentTime + at);
  }
  // Steel: a hard knock with a few high tones that don't belong to one chord, gone almost at once.
  function ratchet(c, to, at, loud = 1) {
    const k = 1 + (Math.random() - .5) * .08; // no two teeth sound quite the same
    rustle(c, to, at + .01, .012, .25 * loud, 4200 * k);
    [[1870, .13], [3140, .1], [5230, .06]].forEach(([f, v]) => note(c, to, at, f * k, f * k * .98, .032, v * loud, "triangle"));
    note(c, to, at, 240 * k, 150, .03, .2 * loud);
  }
  // The cylinder dropping into place: a heavy knock, then the catch.
  function lock(c, to, at) {
    note(c, to, at, 190, 85, .09, .6);
    rustle(c, to, at + .01, .03, .6, 1500);
    [[820, .16], [1310, .12], [2650, .08]].forEach(([f, v]) => note(c, to, at, f, f * .97, .08, v, "triangle"));
    ratchet(c, to, at + .045, 1.1);
  }
  const SOUNDS = {
    tap: (c, o) => note(c, o, 0, 420, 760, .09, .28),
    close: (c, o) => note(c, o, 0, 620, 330, .11, .24),
    click: (c, o, loud = 1) => ratchet(c, o, 0, loud),
    lock: (c, o) => lock(c, o, 0),
    pop: (c, o) => { const p = 300 + Math.random() * 260; note(c, o, 0, p, p * 3.4, .075, .4); rustle(c, o, 0, .03, .35, 3200); },
    love: (c, o) => { bar(c, o, 0, 659); bar(c, o, .09, 988); },
    remove: (c, o) => { bar(c, o, 0, 523, .24); bar(c, o, .09, 392, .24); },
    more: (c, o) => bar(c, o, 0, 784, .24),
    less: (c, o) => bar(c, o, 0, 587, .24),
    add: (c, o) => [523, 659, 784].forEach((p, i) => bar(c, o, i * .075, p)),
    done: (c, o) => [523, 659, 784, 1047].forEach((p, i) => bar(c, o, i * .1, p)),
    arrow: (c, o, way = 1) => { note(c, o, 0, way > 0 ? 440 : 660, way > 0 ? 660 : 440, .13, .26); bar(c, o, .05, way > 0 ? 784 : 587, .2); },
    peg: (c, o, fast = 0) => { note(c, o, 0, 900 + fast * 700, 700 + fast * 500, .035, .1 + fast * .12, "triangle"); rustle(c, o, 0, .02, .12 + fast * .15, 2600); },
    error: (c, o) => { note(c, o, 0, 247, 233, .16, .3, "triangle"); note(c, o, .15, 208, 196, .22, .3, "triangle"); },
    paper: (c, o) => [0, .38, .76].forEach((t, i) => rustle(c, o, t, .26, .5, 1700 + i * 500)),
  };
  function wire(c) {
    const g = c.createGain();
    g.gain.value = VOLUME;
    g.connect(c.destination);
    return g;
  }
  // Moving products: a rush of air that gets louder, higher and quicker with their speed (0 to 1).
  // It is asked for on every frame, and fades by itself as soon as the asking stops.
  const airs = {};
  function sway(who, fast, side = 0) {
    if (!on || !ctx || ctx.state !== "running") return;
    let a = airs[who];
    if (!a) {
      if (fast < .02) return;
      const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      a = airs[who] = { s: ctx.createBufferSource(), f: ctx.createBiquadFilter(), g: ctx.createGain(), p: ctx.createStereoPanner?.() };
      a.s.buffer = b; a.s.loop = true; a.f.type = "bandpass"; a.f.Q.value = 1.6; a.f.frequency.value = 300; a.g.gain.value = 0;
      a.s.connect(a.f).connect(a.g);
      if (a.p) a.g.connect(a.p).connect(out); else a.g.connect(out);
      a.s.start();
    }
    const t = ctx.currentTime, v = Math.min(1, fast);
    a.g.gain.cancelScheduledValues(t);
    a.g.gain.setTargetAtTime(v < .02 ? 0 : v * .55, t, .04);
    a.g.gain.setTargetAtTime(0, t + .15, .06);
    a.f.frequency.setTargetAtTime(260 + v * 1300, t, .05);
    a.p?.pan.setTargetAtTime(Math.max(-.6, Math.min(.6, side)), t, .08);
  }
  // A clothes peg clicking past, for each product that goes by.
  const peg = fast => { if (on && ctx?.state === "running") SOUNDS.peg(ctx, out, Math.min(1, fast)); };
  // The size tape rolls like a revolver: quick clicks that slow down, then the lock.
  let rolling = null;
  function roll(clicks, secs) {
    if (!wake()) return;
    rolling?.gain.setTargetAtTime(0, ctx.currentTime, .005); // a new roll takes over from the last
    const to = rolling = ctx.createGain();
    to.connect(out);
    for (let i = 0; i < clicks; i++) ratchet(ctx, to, secs * (1 - Math.sqrt(1 - i / clicks)), .45 + .4 * i / clicks);
    lock(ctx, to, secs);
  }
  function wake() { // true when there is something to play through
    if (!on || navigator.userActivation?.hasBeenActive === false) return false; // browsers stay silent until the first tap
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!ctx && Audio) { ctx = new Audio(); out = wire(ctx); }
    if (!ctx) return on = false;
    if (ctx.state !== "running") ctx.resume().catch(() => {}); // browsers need this inside the tap itself
    return true;
  }
  function play(name, n) {
    if (!wake()) return;
    if (!next) setTimeout(() => {
      const { name, n } = next, asked = performance.now();
      next = null;
      if (!on) return; // that tap was the one that turned sounds off
      const go = () => { if (performance.now() - asked < 400) SOUNDS[name](ctx, out, n); };
      if (ctx.state === "running") go(); else ctx.resume().then(go, () => {});
    });
    if (!next || name !== "tap") next = { name, n };
  }
  play.isOn = () => on;
  play.turn = yes => { on = yes; try { localStorage.setItem(KEY, yes ? "on" : "off"); } catch { /* not remembered */ } };
  play.roll = roll; play.sway = sway; play.peg = peg; play.SOUNDS = SOUNDS; play.wire = wire;

  // Anything that can be pressed makes a plain tap unless the shop names a better sound.
  document.addEventListener("click", e => {
    const b = e.target.closest?.("button, a[href], summary, .check, .size-opts label, .slide");
    if (b && !b.disabled) {
      const way = b.dataset.turn || b.dataset.spin || b.dataset.turnOffer;
      if (way) play("arrow", +way); else play(b.matches("[data-close]") ? "close" : "tap");
    }
  }, true);
  document.addEventListener("change", e => { if (e.target.matches("select")) play("tap"); }, true);
  return play;
})();
