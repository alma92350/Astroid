/* ===== ASTROID — Chiptune Audio Engine =====
   Pure Web Audio API. Square/triangle/noise voices, retro SFX,
   and looping 8-bit melodies that feel straight out of 1995. */

const Sound = (() => {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let sfxGain = null;
  let muted = false;

  // ---- note table (Hz) ----
  const N = {
    'C2':65.41,'D2':73.42,'E2':82.41,'F2':87.31,'G2':98.00,'A2':110.00,'B2':123.47,
    'C3':130.81,'D3':146.83,'E3':164.81,'F3':174.61,'G3':196.00,'A3':220.00,'B3':246.94,
    'C4':261.63,'Cs4':277.18,'D4':293.66,'Ds4':311.13,'E4':329.63,'F4':349.23,'Fs4':369.99,
    'G4':392.00,'Gs4':415.30,'A4':440.00,'As4':466.16,'B4':493.88,
    'C5':523.25,'Cs5':554.37,'D5':587.33,'Ds5':622.25,'E5':659.25,'F5':698.46,'Fs5':739.99,
    'G5':783.99,'A5':880.00,'B5':987.77,'C6':1046.50,'_':0
  };

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);

    musicGain = ctx.createGain();
    musicGain.gain.value = 0.22;
    musicGain.connect(master);

    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.55;
    sfxGain.connect(master);
  }

  function resume() {
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  // ---- low-level tone ----
  function tone(freq, t0, dur, type, peak, dest, detune = 0) {
    if (!freq) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (detune) o.detune.setValueAtTime(detune, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noiseBurst(t0, dur, peak, filterFreq, dest) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(filterFreq, t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(80, filterFreq * 0.25), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  // ================= SOUND EFFECTS =================
  function sfx(name) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    switch (name) {
      case 'fire': {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(880, t);
        o.frequency.exponentialRampToValueAtTime(180, t + 0.12);
        g.gain.setValueAtTime(0.3, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
        o.connect(g); g.connect(sfxGain);
        o.start(t); o.stop(t + 0.14);
        break;
      }
      case 'thrust':
        noiseBurst(t, 0.14, 0.16, 700, sfxGain);
        break;
      case 'bangLarge':
        noiseBurst(t, 0.5, 0.5, 1400, sfxGain);
        tone(70, t, 0.5, 'triangle', 0.4, sfxGain);
        break;
      case 'bangMedium':
        noiseBurst(t, 0.36, 0.42, 1800, sfxGain);
        tone(110, t, 0.34, 'triangle', 0.32, sfxGain);
        break;
      case 'bangSmall':
        noiseBurst(t, 0.24, 0.34, 2600, sfxGain);
        tone(180, t, 0.2, 'square', 0.22, sfxGain);
        break;
      case 'ufo': {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(420, t);
        o.frequency.linearRampToValueAtTime(640, t + 0.2);
        o.frequency.linearRampToValueAtTime(420, t + 0.4);
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
        o.connect(g); g.connect(sfxGain);
        o.start(t); o.stop(t + 0.44);
        break;
      }
      case 'powerup': {
        const seq = [N.C5, N.E5, N.G5, N.C6];
        seq.forEach((f, i) => tone(f, t + i * 0.07, 0.12, 'square', 0.28, sfxGain));
        break;
      }
      case 'hyperspace': {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(1200, t);
        o.frequency.exponentialRampToValueAtTime(120, t + 0.4);
        g.gain.setValueAtTime(0.25, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
        o.connect(g); g.connect(sfxGain);
        o.start(t); o.stop(t + 0.44);
        break;
      }
      case 'death': {
        const notes = [N.C5, N.G4, N.E4, N.C4, N.G3, N.C3];
        notes.forEach((f, i) =>
          tone(f, t + i * 0.12, 0.22, 'square', 0.3, sfxGain));
        noiseBurst(t, 0.7, 0.5, 1400, sfxGain);
        break;
      }
      case 'extraLife': {
        const seq = [N.C4, N.E4, N.G4, N.C5, N.G4, N.C5];
        seq.forEach((f, i) => tone(f, t + i * 0.09, 0.16, 'triangle', 0.3, sfxGain));
        break;
      }
      case 'levelup': {
        const seq = [N.C4, N.D4, N.E4, N.G4, N.C5, N.E5];
        seq.forEach((f, i) => {
          tone(f, t + i * 0.1, 0.2, 'square', 0.3, sfxGain);
          tone(f / 2, t + i * 0.1, 0.2, 'triangle', 0.18, sfxGain);
        });
        break;
      }
    }
  }

  // ================= MUSIC =================
  // Each level gets a melody (lead) + bassline. 8-bit two-voice loops.
  // Format: [note, beats]
  const TRACKS = [
    { // 1 — Asteroid Field (driving, heroic)
      tempo: 132,
      lead: [['E4',1],['G4',1],['A4',1],['B4',1],['A4',1],['G4',1],['E4',1],['D4',1],
             ['E4',1],['G4',1],['A4',1],['C5',1],['B4',2],['G4',2]],
      bass: [['E2',2],['E2',2],['A2',2],['A2',2],['C3',2],['C3',2],['G2',2],['G2',2]]
    },
    { // 2 — Meteor Storm (tense)
      tempo: 140,
      lead: [['A4',1],['A4',0.5],['G4',0.5],['A4',1],['C5',1],['B4',1],['A4',1],['G4',2],
             ['E4',1],['G4',1],['A4',2]],
      bass: [['A2',1],['A2',1],['E2',1],['E2',1],['F2',1],['F2',1],['G2',1],['G2',1]]
    },
    { // 3 — Ion Belt (mysterious)
      tempo: 120,
      lead: [['D4',1],['F4',1],['A4',1],['D5',1],['C5',1],['A4',1],['F4',2],
             ['E4',1],['G4',1],['B4',1],['E5',1],['D5',2]],
      bass: [['D2',2],['D2',2],['Bb2' in N?'Bb2':'A2',2],['F2',2],['G2',2],['A2',2]]
    },
    { // 4 — Comet Run (fast arpeggios)
      tempo: 150,
      lead: [['C5',0.5],['E5',0.5],['G5',0.5],['E5',0.5],['C5',0.5],['E5',0.5],['G5',0.5],['C6',0.5],
             ['B4',0.5],['D5',0.5],['G5',0.5],['B5',0.5],['A4',0.5],['C5',0.5],['E5',0.5],['A5',0.5]],
      bass: [['C3',1],['C3',1],['G2',1],['G2',1],['A2',1],['A2',1],['F2',1],['F2',1]]
    },
    { // 5 — Nebula Gate (epic)
      tempo: 128,
      lead: [['G4',2],['A4',1],['B4',1],['C5',2],['B4',1],['A4',1],['G4',2],['D5',2],
             ['C5',1],['B4',1],['A4',2]],
      bass: [['G2',2],['G2',2],['C3',2],['C3',2],['D3',2],['D3',2],['E3',2],['D3',2]]
    },
    { // 6 — Plasma Sea (groovy)
      tempo: 138,
      lead: [['E5',1],['D5',0.5],['E5',0.5],['B4',1],['D5',1],['C5',1],['A4',1],['B4',2],
             ['G4',1],['A4',1],['B4',1],['E5',1]],
      bass: [['E2',1],['B2',1],['A2',1],['E2',1],['F2',1],['C3',1],['G2',1],['B2',1]]
    },
    { // 7 — Quantum Rift (dark)
      tempo: 144,
      lead: [['A4',1],['C5',1],['E5',1],['A5',1],['Gs4'in N?'Gs4':'G4',1],['B4',1],['E5',1],['Gs4'in N?'Gs4':'G4',1],
             ['A4',2],['E5',2]],
      bass: [['A2',1],['A2',1],['E2',1],['E2',1],['F2',1],['F2',1],['E2',1],['E2',1]]
    },
    { // 8 — Black Hole (heavy)
      tempo: 126,
      lead: [['D4',1],['D4',0.5],['F4',0.5],['A4',1],['C5',1],['D5',2],['A4',1],['F4',1],
             ['D4',2],['A4',2]],
      bass: [['D2',1],['D2',1],['D2',1],['F2',1],['G2',1],['G2',1],['A2',1],['A2',1]]
    },
    { // 9 — Star Forge (triumphant)
      tempo: 150,
      lead: [['C5',1],['G4',1],['C5',1],['E5',1],['G5',1],['E5',1],['C5',1],['G4',1],
             ['F4',1],['A4',1],['C5',1],['F5',1],['G5',2]],
      bass: [['C3',1],['G2',1],['C3',1],['E3',1],['F2',1],['C3',1],['G2',1],['G2',1]]
    },
    { // 10 — Galactic Core (boss intensity)
      tempo: 160,
      lead: [['E5',0.5],['E5',0.5],['_',0.5],['E5',0.5],['_',0.5],['C5',0.5],['E5',0.5],['G5',0.5],
             ['G4',1],['_',1],['C5',1],['G4',0.5],['_',0.5],['E4',1],['A4',1],['B4',1],['As4'in N?'As4':'A4',0.5],['A4',1]],
      bass: [['E2',0.5],['E2',0.5],['E2',0.5],['E2',0.5],['C2'in N?'C2':'C3',0.5],['C2'in N?'C2':'C3',0.5],['G2',0.5],['G2',0.5]]
    },
    { // 11 — Supernova (frantic)
      tempo: 168,
      lead: [['A5',0.5],['G5',0.5],['A5',0.5],['E5',0.5],['F5',0.5],['E5',0.5],['D5',0.5],['C5',0.5],
             ['D5',0.5],['E5',0.5],['F5',0.5],['G5',0.5],['A5',1],['E5',1]],
      bass: [['A2',0.5],['A2',0.5],['E2',0.5],['E2',0.5],['F2',0.5],['F2',0.5],['G2',0.5],['G2',0.5]]
    },
    { // 12 — Final Frontier (victory march)
      tempo: 152,
      lead: [['C5',1],['C5',0.5],['D5',0.5],['E5',1],['C5',1],['E5',1],['G5',2],['F5',1],['E5',1],
             ['D5',1],['C5',1],['D5',1],['E5',1],['C5',2]],
      bass: [['C3',1],['G2',1],['A2',1],['E2',1],['F2',1],['C3',1],['G2',1],['G2',1]]
    }
  ];

  let musicTimer = null;
  let currentTrack = 0;

  function playTrack(idx) {
    if (!ctx) return;
    stopMusic();
    currentTrack = ((idx % TRACKS.length) + TRACKS.length) % TRACKS.length;
    const trk = TRACKS[currentTrack];
    const beat = 60 / trk.tempo;

    const leadDur = trk.lead.reduce((s, n) => s + n[1], 0) * beat;
    const bassDur = trk.bass.reduce((s, n) => s + n[1], 0) * beat;
    const loopDur = Math.max(leadDur, bassDur);

    let startAt = ctx.currentTime + 0.06;

    const schedule = () => {
      if (muted) { return; } // keep timer; will resume scheduling
      const base = ctx.currentTime + 0.05;
      // lead
      let t = base;
      for (const [note, b] of trk.lead) {
        const f = N[note] || 0;
        if (f) {
          tone(f, t, b * beat * 0.95, 'square', 0.22, musicGain);
          tone(f, t, b * beat * 0.95, 'triangle', 0.08, musicGain, 6);
        }
        t += b * beat;
      }
      // bass
      let tb = base;
      for (const [note, b] of trk.bass) {
        const f = N[note] || 0;
        if (f) tone(f, tb, b * beat * 0.9, 'triangle', 0.26, musicGain);
        tb += b * beat;
      }
    };

    schedule();
    musicTimer = setInterval(() => { if (ctx) schedule(); }, loopDur * 1000);
  }

  function stopMusic() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  function setMuted(m) {
    muted = m;
    if (master) master.gain.value = m ? 0 : 0.9;
  }
  function toggleMute() { setMuted(!muted); return muted; }

  return { init, resume, sfx, playTrack, stopMusic, setMuted, toggleMute,
           get muted() { return muted; }, get trackCount() { return TRACKS.length; } };
})();
