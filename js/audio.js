// ============================================================
// 鹈鹕兄弟 —— 8-bit 芯片音乐与音效（WebAudio 实时合成，原创旋律）
// ============================================================
'use strict';

const Audio = (() => {
  let ac = null, master = null, muted = false;
  let musicTimer = null, musicPos = 0, musicTrack = null;

  function unlock() {
    if (!ac) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain();
        master.gain.value = 0.35;
        master.connect(ac.destination);
      } catch (e) { /* 无音频环境则静音运行 */ }
    }
    if (ac && ac.state === 'suspended') ac.resume();
  }

  function tone(freq, dur, type = 'square', vol = 0.5, when = 0, slide = 0) {
    if (!ac || muted) return;
    const t0 = ac.currentTime + when;
    const o = ac.createOscillator(), gn = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    gn.gain.setValueAtTime(vol, t0);
    gn.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(gn); gn.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol = 0.4, when = 0) {
    if (!ac || muted) return;
    const t0 = ac.currentTime + when;
    const n = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ac.createBufferSource(); src.buffer = buf;
    const gn = ac.createGain(); gn.gain.value = vol;
    src.connect(gn); gn.connect(master); src.start(t0);
  }

  const SFX = {
    jump: () => tone(300, 0.18, 'square', 0.4, 0, 350),
    glide: () => tone(700, 0.12, 'triangle', 0.25, 0, -120),
    dive: () => tone(900, 0.15, 'sawtooth', 0.3, 0, -700),
    diveLand: () => { noise(0.15, 0.5); tone(120, 0.12, 'square', 0.4, 0, -60); },
    coin: () => { tone(988, 0.07, 'square', 0.4); tone(1319, 0.22, 'square', 0.4, 0.07); },
    life: () => { [659, 784, 988, 1175, 1319].forEach((f, i) => tone(f, 0.12, 'square', 0.4, i * 0.09)); },
    stomp: () => tone(220, 0.1, 'square', 0.5, 0, -140),
    kick: () => tone(500, 0.08, 'square', 0.5, 0, -300),
    shellSlide: () => tone(180, 0.05, 'triangle', 0.2, 0, 60),
    swallow: () => { tone(200, 0.12, 'sine', 0.5, 0, 500); tone(700, 0.08, 'sine', 0.3, 0.1, 200); },
    spit: () => tone(800, 0.08, 'sawtooth', 0.3, 0, -500),
    throw: () => tone(400, 0.1, 'sawtooth', 0.25, 0, -200),
    bump: () => tone(140, 0.08, 'square', 0.4, 0, -40),
    brick: () => { noise(0.12, 0.5); tone(160, 0.1, 'square', 0.3, 0, -80); },
    powerup: () => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.1, 'square', 0.4, i * 0.07)); },
    shrink: () => { [784, 659, 523, 392, 262].forEach((f, i) => tone(f, 0.09, 'square', 0.4, i * 0.07)); },
    star: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.09, 'square', 0.4, i * 0.08)); },
    pipe: () => tone(600, 0.25, 'square', 0.35, 0, -500),
    flag: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.11, 'triangle', 0.45, i * 0.1)); },
    bridge: () => { noise(0.4, 0.6); tone(100, 0.5, 'sawtooth', 0.3, 0, -60); },
    clear: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.15, 'square', 0.45, i * 0.13)); },
    die: () => { [523, 494, 440, 392, 330, 262].forEach((f, i) => tone(f, 0.14, 'square', 0.4, i * 0.13)); },
    hurry: () => tone(1245, 0.12, 'square', 0.5),
  };
  function sfx(name) { if (SFX[name]) SFX[name](); }

  // ---------- 原创芯片旋律 ----------
  // 每首：mel = [MIDI音高(0=休止), 十六分音符长度]；bass 同理
  const TRACKS = {
    over: {
      bpm: 140,
      mel: [[76, 2], [79, 2], [84, 2], [79, 2], [76, 2], [79, 4], [76, 2],
            [74, 2], [76, 2], [71, 4], [0, 2], [72, 2], [74, 2], [76, 2], [79, 4], [0, 2],
            [76, 2], [79, 2], [84, 2], [79, 2], [86, 4], [84, 4], [79, 2], [76, 2],
            [74, 2], [71, 2], [72, 4], [74, 2], [76, 4], [0, 4]],
      bass: [[40, 4], [47, 4], [40, 4], [47, 4], [38, 4], [45, 4], [38, 4], [45, 4],
             [40, 4], [47, 4], [40, 4], [47, 4], [43, 4], [50, 4], [43, 4], [50, 4]],
    },
    under: {
      bpm: 110,
      mel: [[45, 4], [48, 4], [52, 4], [48, 4], [45, 4], [43, 4], [45, 8],
            [41, 4], [45, 4], [48, 4], [45, 4], [41, 4], [40, 4], [41, 8]],
      bass: [[33, 8], [33, 8], [29, 8], [29, 8], [33, 8], [33, 8], [28, 8], [28, 8]],
    },
    water: {
      bpm: 120,
      mel: [[72, 3], [76, 3], [79, 6], [76, 3], [79, 3], [84, 6],
            [81, 3], [79, 3], [76, 6], [72, 3], [74, 3], [76, 6], [0, 6]],
      bass: [[36, 6], [43, 6], [40, 6], [43, 6], [38, 6], [45, 6], [43, 6], [36, 6]],
    },
    castle: {
      bpm: 100,
      mel: [[57, 2], [58, 2], [57, 2], [56, 2], [57, 4], [0, 2], [52, 2], [53, 2], [52, 2], [51, 2], [52, 4], [0, 4],
            [45, 2], [46, 2], [45, 2], [44, 2], [45, 4], [48, 4], [51, 4], [54, 4], [57, 8], [0, 8]],
      bass: [[33, 4], [33, 4], [34, 4], [34, 4], [29, 4], [29, 4], [31, 4], [31, 4]],
    },
  };
  function midi2f(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function playMusic(name) {
    stopMusic();
    unlock();
    if (!ac || muted || !TRACKS[name]) return;
    musicTrack = name; musicPos = 0;
    const stepDur = 60 / TRACKS[name].bpm / 4;
    let melI = 0, melT = 0, bassI = 0, bassT = 0;
    musicTimer = setInterval(() => {
      if (!ac || muted) return;
      const tr = TRACKS[musicTrack];
      if (melT <= 0) { const [m, l] = tr.mel[melI % tr.mel.length]; if (m) tone(midi2f(m), stepDur * l * 0.9, 'square', 0.28); melT = l; melI++; }
      if (bassT <= 0) { const [m, l] = tr.bass[bassI % tr.bass.length]; if (m) tone(midi2f(m), stepDur * l * 0.9, 'triangle', 0.35); bassT = l; bassI++; }
      melT--; bassT--;
    }, stepDur * 1000);
  }
  function stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM') { muted = !muted; if (muted) stopMusic(); }
  });

  return { unlock, sfx, playMusic, stopMusic };
})();
