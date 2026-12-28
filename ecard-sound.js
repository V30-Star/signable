/*
 * ecard-sound.js — suara kartu Tahun Baru, dibuat langsung dengan Web Audio (tanpa file audio).
 *
 *  - Buka kartu : 3 denting jam → kembang api → melodi "Auld Lang Syne" (lagu tradisional, domain publik)
 *  - Ulangi     : kembang api + melodi diputar lagi
 *  - Tutup      : melodi berhenti pelan
 *  - Tombol 🔊/🔇 di kiri atas untuk menyalakan/mematikan suara (diingat di browser).
 *
 * Ubah volume di SOUND.volume, tempo di SOUND.bpm.
 */
(function () {
  "use strict";
  var SOUND = { volume: 0.55, bpm: 88 };
  var KEY = "ecard.sound.muted";
  var muted = false;
  try {
    muted = localStorage.getItem(KEY) === "1";
  } catch (e) {}

  var ctx = null,
    master = null,
    music = null,
    timers = [];

  function ac() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : SOUND.volume;
      var comp = ctx.createDynamicsCompressor();
      master.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function later(fn, ms) {
    timers.push(setTimeout(fn, ms));
  }
  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  // ---------- bunyi dasar ----------
  var noiseBuf = null;
  function noise() {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    var s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    return s;
  }
  function env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }

  // Denting jam besar: beberapa parsial tak harmonis.
  function bell(t, f, vol) {
    [1, 2.0, 2.76, 4.07, 5.4].forEach(function (m, k) {
      var o = ctx.createOscillator(),
        g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f * m;
      env(g, t, 0.005, (vol || 0.35) / (k + 1), 2.6 / (1 + k * 0.6));
      o.connect(g);
      g.connect(master);
      o.start(t);
      o.stop(t + 3);
    });
  }

  // Kembang api: desis naik → letusan → kretek-kretek.
  function firework(t, pitch) {
    var p = pitch || 1;
    // desis naik
    var w = ctx.createOscillator(),
      wg = ctx.createGain();
    w.type = "sine";
    w.frequency.setValueAtTime(500 * p, t);
    w.frequency.exponentialRampToValueAtTime(2100 * p, t + 0.75);
    wg.gain.setValueAtTime(0.0001, t);
    wg.gain.exponentialRampToValueAtTime(0.06, t + 0.1);
    wg.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    w.connect(wg);
    wg.connect(master);
    w.start(t);
    w.stop(t + 0.85);
    // letusan
    var b = t + 0.8,
      n = noise(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    f.type = "lowpass";
    f.frequency.setValueAtTime(2600, b);
    f.frequency.exponentialRampToValueAtTime(180, b + 0.6);
    env(g, b, 0.004, 0.9, 0.7);
    n.connect(f);
    f.connect(g);
    g.connect(master);
    n.start(b);
    n.stop(b + 0.9);
    var thump = ctx.createOscillator(),
      tg = ctx.createGain();
    thump.frequency.setValueAtTime(140, b);
    thump.frequency.exponentialRampToValueAtTime(40, b + 0.3);
    env(tg, b, 0.003, 0.5, 0.35);
    thump.connect(tg);
    tg.connect(master);
    thump.start(b);
    thump.stop(b + 0.4);
    // kretek
    for (var i = 0; i < 26; i++) {
      var c = b + 0.15 + Math.random() * 1.1,
        cn = noise(),
        cf = ctx.createBiquadFilter(),
        cg = ctx.createGain();
      cf.type = "bandpass";
      cf.frequency.value = 2500 + Math.random() * 4000;
      cf.Q.value = 3;
      env(cg, c, 0.001, 0.18 * Math.random() + 0.05, 0.04);
      cn.connect(cf);
      cf.connect(cg);
      cg.connect(master);
      cn.start(c, Math.random());
      cn.stop(c + 0.06);
    }
  }

  // Nada kotak musik.
  function note(t, freq, dur, vol, out) {
    var o = ctx.createOscillator(),
      o2 = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = "sine";
    o2.type = "triangle";
    o.frequency.value = freq;
    o2.frequency.value = freq * 2;
    var g2 = ctx.createGain();
    g2.gain.value = 0.18;
    o2.connect(g2);
    g2.connect(g);
    o.connect(g);
    env(g, t, 0.006, vol, Math.max(0.35, dur * 1.6));
    g.connect(out);
    o.start(t);
    o2.start(t);
    o.stop(t + dur * 1.6 + 0.5);
    o2.stop(t + dur * 1.6 + 0.5);
  }
  var NOTE = { C4: 261.63, D4: 293.66, F4: 349.23, G4: 392, A4: 440, Bb4: 466.16, C5: 523.25, D5: 587.33, F2: 87.31, C3: 130.81, Bb2: 116.54, G2: 98 };
  // "Auld Lang Syne" (melodi tradisional Skotlandia, domain publik), nada F mayor. [nada, ketukan]
  var MELODY = [
    ["C4", 1],
    ["F4", 1.5], ["F4", 0.5], ["F4", 1], ["A4", 1],
    ["G4", 1.5], ["F4", 0.5], ["G4", 1], ["A4", 1],
    ["F4", 1.5], ["F4", 0.5], ["A4", 1], ["C5", 1],
    ["D5", 3], ["D5", 1],
    ["C5", 1.5], ["A4", 0.5], ["A4", 1], ["F4", 1],
    ["G4", 1.5], ["F4", 0.5], ["G4", 1], ["A4", 0.5], ["G4", 0.5],
    ["F4", 1.5], ["D4", 0.5], ["D4", 1], ["C4", 1],
    ["F4", 3],
  ];
  // akord bass per birama (mulai setelah ketukan pembuka)
  var BASS = ["F2", "C3", "F2", "Bb2", "F2", "C3", "Bb2", "F2"];

  function playMelody(t0) {
    stopMelody(0);
    music = ctx.createGain();
    music.gain.value = 1;
    music.connect(master);
    var beat = 60 / SOUND.bpm,
      t = t0;
    MELODY.forEach(function (n) {
      note(t, NOTE[n[0]], n[1] * beat, 0.32, music);
      t += n[1] * beat;
    });
    BASS.forEach(function (b, k) {
      var bt = t0 + beat * (1 + k * 4);
      note(bt, NOTE[b], beat * 3, 0.22, music);
      note(bt + beat * 2, NOTE[b] * 1.5, beat * 1.5, 0.1, music);
    });
    // kilau penutup
    [1046.5, 1318.5, 1568, 2093].forEach(function (f, k) {
      note(t + 0.1 + k * 0.09, f, 0.4, 0.12, music);
    });
  }
  function stopMelody(fade) {
    if (!music) return;
    var m = music;
    music = null;
    var now = ctx.currentTime;
    m.gain.setValueAtTime(m.gain.value, now);
    m.gain.linearRampToValueAtTime(0, now + (fade == null ? 0.8 : fade) + 0.01);
    setTimeout(function () {
      try {
        m.disconnect();
      } catch (e) {}
    }, 1500);
  }

  // ---------- urutan ----------
  function onOpen() {
    if (!ac() || muted) return;
    clearTimers();
    var t = ctx.currentTime + 0.05;
    bell(t, 196, 0.32);
    bell(t + 0.7, 196, 0.28);
    bell(t + 1.4, 196, 0.34);
    firework(t + 1.8, 1);
    firework(t + 2.5, 1.2);
    firework(t + 3.3, 0.9);
    playMelody(t + 4.0);
  }
  function onEncore() {
    if (!ac() || muted) return;
    clearTimers();
    var t = ctx.currentTime + 0.05;
    firework(t, 1.1);
    firework(t + 0.5, 0.9);
    firework(t + 1.1, 1.25);
    playMelody(t + 2.2);
  }
  function onClose() {
    if (!ctx) return;
    clearTimers();
    stopMelody(1.2);
    if (!muted) bell(ctx.currentTime + 0.05, 261.63, 0.12);
  }

  // ---------- tombol suara ----------
  function setMuted(m) {
    muted = m;
    try {
      localStorage.setItem(KEY, m ? "1" : "0");
    } catch (e) {}
    if (ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(m ? 0 : SOUND.volume, ctx.currentTime, 0.05);
      if (m) stopMelody(0.2);
    }
    render();
  }
  var btn;
  function render() {
    if (!btn) return;
    btn.innerHTML = (muted ? "🔇" : "🔊") + "<span>" + (muted ? "Suara mati" : "Suara") + "</span>";
    btn.setAttribute("aria-pressed", muted ? "false" : "true");
    btn.setAttribute("aria-label", muted ? "Nyalakan suara" : "Matikan suara");
  }
  function mount() {
    var top = document.getElementById("top");
    if (!top) return;
    btn = document.createElement("button");
    btn.id = "sound";
    btn.className = "pill";
    btn.style.cssText = "margin-left:auto;margin-right:8px";
    btn.addEventListener("click", function () {
      ac();
      setMuted(!muted);
      if (!muted) bell(ctx.currentTime + 0.02, 392, 0.15);
    });
    var how = document.getElementById("how");
    top.insertBefore(btn, how);
    render();
    var st = document.createElement("style");
    st.textContent =
      "#sound span{font-size:13px}@media (max-width:560px){#sound span{display:none}#sound{padding:8px}}";
    document.head.appendChild(st);

    var open = document.getElementById("b-open"),
      enc = document.getElementById("b-encore"),
      close = document.getElementById("b-close");
    open && open.addEventListener("click", onOpen);
    enc && enc.addEventListener("click", onEncore);
    close && close.addEventListener("click", onClose);
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", mount) : mount();
  window.ECARD_SOUND = { config: SOUND, open: onOpen, encore: onEncore, close: onClose, setMuted: setMuted };
})();
