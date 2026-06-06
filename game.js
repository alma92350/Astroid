/* ===== ASTROID — Neon Blaster '95 =====
   Vector shoot-'em-up in an INFINITE wrap-around cosmos.
   Camera-follow world, gravity wells (planets / black holes / pulsars),
   per-level objectives, an exit portal, and a radar minimap. */

(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;

  // ---------- Tunables ----------
  const G = 0.05;                 // gravity constant
  const MAX_AST_SPEED = 4.4;
  const MAX_SHIP_SPEED = 7.5;

  // ---------- Gravity-well archetypes ----------
  const WELL_DEFS = {
    planet:    { mass: 95000,  core: 56, reach: 540, color: '#46c8ff', lethal: 'surface' },
    blackhole: { mass: 235000, core: 30, reach: 780, color: '#b06bff', lethal: 'core'    },
    pulsar:    { mass: -90000, core: 30, reach: 520, color: '#ffe14d', lethal: 'surface' },
  };
  const TOPO_NAME = {
    planet: 'GRAVITY WELL: PLANET', blackhole: 'WARNING: BLACK HOLE',
    pulsar: 'PULSAR: REPULSION FIELD',
  };

  // ---------- Objective archetypes ----------
  const OBJ_TEXT = {
    clear:   () => 'DESTROY EVERY ASTEROID',
    collect: (o) => 'COLLECT ' + o.need + ' ION CRYSTALS',
    rescue:  (o) => 'RESCUE ' + o.need + ' STRANDED PODS',
    survive: (o) => 'SURVIVE ' + o.need + ' SECONDS',
    destroy: () => 'DESTROY THE ENEMY REACTOR',
    reach:   () => 'NAVIGATE TO THE EXIT',
  };

  // ---------- Level design ----------
  const LEVELS = [
    { name:'ASTEROID FIELD', world:[2200,1700], rocks:5,  rockSpeed:0.6,  ufo:0,    ufoSpeed:1.3, color:'#00f0ff',
      objective:{type:'clear'}, wells:[] },
    { name:'METEOR STORM',   world:[2400,1850], rocks:6,  rockSpeed:0.7,  ufo:0,    ufoSpeed:1.4, color:'#39ff14',
      objective:{type:'collect', count:5}, wells:[] },
    { name:'ION BELT',       world:[2600,1950], rocks:7,  rockSpeed:0.8,  ufo:0.25, ufoSpeed:1.5, color:'#9d00ff',
      objective:{type:'clear'}, wells:[] },
    { name:'TWIN MOON',      world:[2800,2050], rocks:7,  rockSpeed:0.9,  ufo:0.3,  ufoSpeed:1.6, color:'#ff2bd6',
      objective:{type:'collect', count:6}, wells:['planet'] },
    { name:'NEBULA GATE',    world:[3000,2150], rocks:8,  rockSpeed:1.0,  ufo:0.35, ufoSpeed:1.7, color:'#fff200',
      objective:{type:'rescue', count:4}, wells:['planet'] },
    { name:'PLASMA SEA',     world:[3200,2250], rocks:8,  rockSpeed:1.05, ufo:0.4,  ufoSpeed:1.8, color:'#00ffa1',
      objective:{type:'survive', time:35}, wells:['pulsar'] },
    { name:'QUANTUM RIFT',   world:[3400,2350], rocks:9,  rockSpeed:1.15, ufo:0.5,  ufoSpeed:2.0, color:'#ff5e00',
      objective:{type:'collect', count:7}, wells:['planet','pulsar'] },
    { name:'BLACK HOLE',     world:[3600,2450], rocks:9,  rockSpeed:1.2,  ufo:0.55, ufoSpeed:2.1, color:'#ff0066',
      objective:{type:'reach'}, wells:['blackhole'] },
    { name:'STAR FORGE',     world:[3800,2550], rocks:10, rockSpeed:1.3,  ufo:0.6,  ufoSpeed:2.3, color:'#00f0ff',
      objective:{type:'destroy'}, wells:['planet','blackhole'] },
    { name:'GALACTIC CORE',  world:[4000,2650], rocks:10, rockSpeed:1.4,  ufo:0.7,  ufoSpeed:2.4, color:'#ff2bd6',
      objective:{type:'rescue', count:6}, wells:['blackhole','pulsar'] },
    { name:'SUPERNOVA',      world:[4200,2750], rocks:11, rockSpeed:1.5,  ufo:0.8,  ufoSpeed:2.6, color:'#fff200',
      objective:{type:'survive', time:45}, wells:['pulsar','pulsar'] },
    { name:'FINAL FRONTIER', world:[4600,3000], rocks:12, rockSpeed:1.65, ufo:0.95, ufoSpeed:2.9, color:'#39ff14',
      objective:{type:'destroy'}, wells:['blackhole','planet','pulsar'] },
  ];

  // ---------- State ----------
  const State = { TITLE:0, BANNER:1, PLAY:2, PAUSE:3, OVER:4, WIN:5, DEAD:6 };
  let state = State.TITLE;

  let WORLD_W = 2200, WORLD_H = 1700;
  let cam = { x: WORLD_W / 2, y: WORLD_H / 2 };

  let ship, bullets, asteroids, ufos, ufoBullets, particles, powerups, stars;
  let wells, collectibles, pods, target, exitPortal, obj;
  let level = 0, score = 0, lives = 3, hiscore = +(localStorage.getItem('astroid_hi') || 0);
  let bannerTimer = 0, deadTimer = 0, newGamePlus = 0;
  let weaponLevel = 1, weaponTimer = 0, shieldTimer = 0;
  let ufoSpawnTimer = 0, waveTimer = 0;
  let frame = 0;
  let shipStart = { x: WORLD_W / 2, y: WORLD_H / 2 };

  const keys = {};

  // ---------- Math helpers ----------
  const rand = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;
  const mod = (n, m) => ((n % m) + m) % m;

  function wrapDelta(d, size) { d = mod(d, size); if (d > size / 2) d -= size; return d; }
  function sub(a, b) { return { x: wrapDelta(a.x - b.x, WORLD_W), y: wrapDelta(a.y - b.y, WORLD_H) }; }
  function wdist2(a, b) { const d = sub(a, b); return d.x * d.x + d.y * d.y; }
  function worldWrap(o) { o.x = mod(o.x, WORLD_W); o.y = mod(o.y, WORLD_H); }
  function toScreen(o) { const d = sub(o, cam); return { x: W / 2 + d.x, y: H / 2 + d.y }; }
  function onScreen(s, m = 60) { return s.x > -m && s.x < W + m && s.y > -m && s.y < H + m; }

  // ---------- Starfield (parallax) ----------
  function makeStars() {
    stars = [];
    for (let i = 0; i < 140; i++) {
      stars.push({ bx: rand(0, W), by: rand(0, H), z: rand(0.08, 0.5),
                   c: ['#ffffff','#00f0ff','#ff2bd6','#fff200'][i % 4],
                   s: rand(0.6, 1.8) });
    }
  }

  // ---------- Entities ----------
  function newShip(x, y) {
    return { x, y, vx: 0, vy: 0, a: -Math.PI / 2,
             r: 12, thrusting: false, invuln: 120, alive: true };
  }

  function makeAsteroid(x, y, sizeLvl, speed) {
    const radii = { 3: 46, 2: 26, 1: 15 };
    const r = radii[sizeLvl];
    const verts = [];
    const n = Math.floor(rand(9, 14));
    for (let i = 0; i < n; i++) verts.push(rand(0.72, 1.18));
    const ang = rand(0, TAU);
    const sp = speed * rand(0.5, 1.2) * (4 - sizeLvl) * 0.7;
    return { x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
             a: rand(0, TAU), va: rand(-0.04, 0.04), r, sizeLvl, verts, n };
  }

  // pick a world spot a min distance from ship start and away from well cores
  function findSpot(minFromShip, avoidWells = true) {
    for (let t = 0; t < 60; t++) {
      const p = { x: rand(0, WORLD_W), y: rand(0, WORLD_H) };
      if (wdist2(p, shipStart) < minFromShip * minFromShip) continue;
      if (avoidWells && wells.some(w => wdist2(p, w) < (w.reach * 0.55) ** 2)) continue;
      return p;
    }
    return { x: rand(0, WORLD_W), y: rand(0, WORLD_H) };
  }

  function findSafeSpot(cx, cy) {
    for (let t = 0; t < 80; t++) {
      const ang = rand(0, TAU), d = t < 1 ? 0 : rand(120, 900);
      const p = { x: mod(cx + Math.cos(ang) * d, WORLD_W), y: mod(cy + Math.sin(ang) * d, WORLD_H) };
      if (wells.some(w => wdist2(p, w) < (w.reach * 0.6) ** 2)) continue;
      if (asteroids.some(a => wdist2(p, a) < (a.r + 90) ** 2)) continue;
      if (target && wdist2(p, target) < 260 ** 2) continue;
      return p;
    }
    return { x: cx, y: cy };
  }

  function spawnAsteroids(n, speed) {
    for (let i = 0; i < n; i++) {
      const p = findSpot(360);
      asteroids.push(makeAsteroid(p.x, p.y, 3, speed));
    }
  }

  function makeUFO(speed) {
    const big = Math.random() < 0.45;
    const r = big ? 22 : 13;
    const ang = rand(0, TAU), d = 720;
    const x = mod(ship.x + Math.cos(ang) * d, WORLD_W);
    const y = mod(ship.y + Math.sin(ang) * d, WORLD_H);
    const heading = ang + Math.PI + rand(-0.6, 0.6);
    return { x, y, vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed,
             r, big, fireTimer: rand(40, 90), zig: rand(0, TAU) };
  }

  function makePowerup(x, y) {
    const types = ['spread', 'rapid', 'shield', 'life'];
    const weights = [0.34, 0.34, 0.22, 0.10];
    let r = Math.random(), t = 'spread';
    for (let i = 0; i < types.length; i++) { if (r < weights[i]) { t = types[i]; break; } r -= weights[i]; }
    return { x, y, vx: rand(-0.3, 0.3), vy: rand(-0.3, 0.3), r: 12, type: t, life: 700, pulse: 0 };
  }

  function burst(x, y, color, count, spd) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), s = rand(0.5, spd);
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
                       life: rand(20, 50), max: 50, color });
    }
  }

  // ---------- Gravity ----------
  // returns null | 'core' | 'surface' if the body is consumed/crashes
  function applyGravity(b) {
    for (const w of wells) {
      const d = sub(w, b);                 // vector from body toward well
      const r2 = d.x * d.x + d.y * d.y;
      if (r2 > w.reach * w.reach) continue;
      const r = Math.sqrt(r2) || 0.0001;
      if (r < w.core) return w.type === 'blackhole' ? 'core' : 'surface';
      const f = G * w.mass / Math.max(r2, w.core * w.core);
      b.vx += (d.x / r) * f;
      b.vy += (d.y / r) * f;
    }
    return null;
  }

  // ---------- Level flow ----------
  function instantiateWells(defs) {
    wells = [];
    for (const type of defs) {
      const def = WELL_DEFS[type];
      const w = { type, color: def.color, core: def.core, reach: def.reach,
                  mass: def.mass * (1 + level * 0.03), spin: rand(0, TAU), x: 0, y: 0 };
      // place away from ship start and other wells
      for (let t = 0; t < 60; t++) {
        const p = { x: rand(0, WORLD_W), y: rand(0, WORLD_H) };
        if (wdist2(p, shipStart) < 560 ** 2) continue;
        if (wells.some(o => wdist2(p, o) < (o.reach + w.reach) ** 2 * 0.4)) continue;
        w.x = p.x; w.y = p.y; break;
      }
      if (w.x === 0 && w.y === 0) { w.x = rand(0, WORLD_W); w.y = rand(0, WORLD_H); }
      wells.push(w);
    }
  }

  function setupObjective(L) {
    obj = { type: L.objective.type, have: 0, need: 0, time: 0, complete: false };
    collectibles = []; pods = []; target = null;
    const od = L.objective;
    switch (obj.type) {
      case 'collect':
        obj.need = od.count;
        for (let i = 0; i < od.count; i++) {
          const p = findSpot(420); collectibles.push({ x: p.x, y: p.y, r: 11, pulse: rand(0, TAU) });
        }
        break;
      case 'rescue':
        obj.need = od.count;
        for (let i = 0; i < od.count; i++) {
          const p = findSpot(420); pods.push({ x: p.x, y: p.y, r: 13, pulse: rand(0, TAU), blink: rand(0, TAU) });
        }
        break;
      case 'survive':
        obj.need = od.time; obj.time = od.time * 60; waveTimer = 90;
        break;
      case 'destroy': {
        obj.need = 1;
        const p = findSpot(700);
        target = { x: p.x, y: p.y, vx: rand(-0.3, 0.3), vy: rand(-0.3, 0.3),
                   r: 42, hp: 26 + level * 5, maxhp: 26 + level * 5, fireTimer: 60, spin: 0 };
        break;
      }
      case 'clear': obj.need = asteroids.length; break;
    }
    // exit portal placement (active immediately only for 'reach')
    const ep = findSpot(obj.type === 'reach' ? 900 : 520);
    exitPortal = { x: ep.x, y: ep.y, r: 34, active: obj.type === 'reach', spin: 0 };
  }

  function resetGame(plus = 0) {
    score = 0; lives = 3; level = 0; newGamePlus = plus;
    startLevel(0);
  }

  function startLevel(idx) {
    level = idx;
    const L = LEVELS[level];
    WORLD_W = L.world[0]; WORLD_H = L.world[1];
    shipStart = { x: WORLD_W / 2, y: WORLD_H / 2 };
    weaponLevel = 1; weaponTimer = 0; shieldTimer = 0;
    bullets = []; ufos = []; ufoBullets = []; particles = []; powerups = []; asteroids = [];
    instantiateWells(L.wells);
    const extra = newGamePlus;
    spawnAsteroids(L.rocks + extra, L.rockSpeed * (1 + newGamePlus * 0.15));
    setupObjective(L);
    ship = newShip(shipStart.x, shipStart.y);
    cam = { x: ship.x, y: ship.y };
    ufoSpawnTimer = rand(360, 600);
    makeStars();
    showBanner();
    Sound.playTrack(level);
  }

  function showBanner() {
    state = State.BANNER;
    bannerTimer = 140;
    const L = LEVELS[level];
    document.getElementById('level-title').textContent =
      'LEVEL ' + (level + 1) + (newGamePlus ? '+' + newGamePlus : '');
    const nm = document.getElementById('level-name');
    nm.textContent = L.name; nm.style.color = L.color;
    document.getElementById('level-objective').textContent = '◎ ' + OBJ_TEXT[obj.type](obj);
    const topo = L.wells.length
      ? [...new Set(L.wells)].map(t => TOPO_NAME[t]).join('  •  ')
      : '';
    document.getElementById('level-topology').textContent = topo;
    show('level-banner');
  }

  function nextLevel() {
    Sound.sfx('levelup');
    if (level + 1 >= LEVELS.length) win();
    else startLevel(level + 1);
  }

  function win() {
    state = State.WIN; saveHi();
    document.getElementById('win-score').textContent = score;
    Sound.stopMusic(); Sound.sfx('extraLife');
    show('win-screen');
  }

  function gameOver() {
    state = State.OVER; saveHi();
    document.getElementById('final-score').textContent = score;
    document.getElementById('final-msg').textContent = 'REACHED ' + LEVELS[level].name;
    Sound.stopMusic(); Sound.sfx('death');
    show('gameover-screen');
  }

  function saveHi() { if (score > hiscore) { hiscore = score; localStorage.setItem('astroid_hi', hiscore); } }

  function addScore(n) {
    const before = score; score += n;
    if (Math.floor(score / 10000) > Math.floor(before / 10000)) { lives++; Sound.sfx('extraLife'); }
  }

  // ---------- Overlays ----------
  const overlays = ['title-screen','level-banner','gameover-screen','win-screen','pause-screen'];
  function show(id) { overlays.forEach(o => document.getElementById(o).classList.toggle('hidden', o !== id)); }
  function hideOverlays() { overlays.forEach(o => document.getElementById(o).classList.add('hidden')); }

  // ---------- Input ----------
  function fire() {
    if (!ship || !ship.alive) return;
    const tip = { x: ship.x + Math.cos(ship.a) * ship.r, y: ship.y + Math.sin(ship.a) * ship.r };
    const speed = 7.5;
    const mk = (ang) => bullets.push({
      x: tip.x, y: tip.y,
      vx: Math.cos(ang) * speed + ship.vx, vy: Math.sin(ang) * speed + ship.vy,
      life: 70, r: 2 });
    if (weaponLevel >= 3) { mk(ship.a - 0.22); mk(ship.a); mk(ship.a + 0.22); }
    else if (weaponLevel === 2) { mk(ship.a - 0.12); mk(ship.a + 0.12); }
    else mk(ship.a);
    Sound.sfx('fire');
  }

  function hyperspace() {
    if (!ship || !ship.alive) return;
    Sound.sfx('hyperspace');
    burst(ship.x, ship.y, '#9d00ff', 18, 4);
    const p = findSafeSpot(rand(0, WORLD_W), rand(0, WORLD_H));
    ship.x = p.x; ship.y = p.y; ship.vx = ship.vy = 0; ship.invuln = 60;
    if (Math.random() < 0.08) killShip(true);
  }

  let fireHeld = false, fireCooldown = 0;

  window.addEventListener('keydown', (e) => {
    if (e.repeat && e.code !== 'Space') return;
    keys[e.code] = true;
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
    Sound.resume();

    if (e.code === 'KeyM') { const m = Sound.toggleMute(); flashMsg(m ? 'MUTED' : 'SOUND ON'); return; }

    if (state === State.TITLE) { if (e.code === 'Enter' || e.code === 'Space') begin(); return; }
    if (state === State.OVER)  { if (e.code === 'Enter') { hideOverlays(); resetGame(0); } return; }
    if (state === State.WIN)   { if (e.code === 'Enter') { hideOverlays(); resetGame(newGamePlus + 1); } return; }
    if (state === State.PLAY || state === State.PAUSE) { if (e.code === 'KeyP') { togglePause(); return; } }
    if (state === State.PLAY) {
      if (e.code === 'Space') { fireHeld = true; if (fireCooldown <= 0) { fire(); fireCooldown = weaponLevel >= 2 ? 7 : 10; } }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') hyperspace();
    }
  });

  window.addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'Space') fireHeld = false; });

  function begin() { Sound.init(); Sound.resume(); hideOverlays(); resetGame(0); }

  function togglePause() {
    if (state === State.PLAY) { state = State.PAUSE; show('pause-screen'); Sound.stopMusic(); }
    else if (state === State.PAUSE) { state = State.PLAY; hideOverlays(); Sound.playTrack(level); }
  }

  let msg = '', msgTimer = 0;
  function flashMsg(t) { msg = t; msgTimer = 100; }

  // ---------- Touch ----------
  function setupTouch() {
    if (!('ontouchstart' in window)) return;
    const tc = document.getElementById('touch-controls');
    tc.classList.remove('hidden');
    tc.querySelectorAll('button').forEach(btn => {
      const code = btn.dataset.key;
      const down = (e) => { e.preventDefault(); Sound.resume(); keys[code] = true;
        if (code === 'Space') { fireHeld = true; if (state === State.PLAY && fireCooldown <= 0) { fire(); fireCooldown = 8; } }
        if (state === State.TITLE) begin();
        else if (state === State.OVER) { hideOverlays(); resetGame(0); }
        else if (state === State.WIN) { hideOverlays(); resetGame(newGamePlus + 1); }
      };
      const up = (e) => { e.preventDefault(); keys[code] = false; if (code === 'Space') fireHeld = false; };
      btn.addEventListener('touchstart', down, { passive: false });
      btn.addEventListener('touchend', up, { passive: false });
      btn.addEventListener('touchcancel', up, { passive: false });
    });
    canvas.addEventListener('touchstart', () => { Sound.resume();
      if (state === State.TITLE) begin();
      else if (state === State.OVER) { hideOverlays(); resetGame(0); }
      else if (state === State.WIN) { hideOverlays(); resetGame(newGamePlus + 1); }
    });
  }

  // ---------- Damage / interactions ----------
  function killShip(ignoreShield) {
    if (!ship.alive || ship.invuln > 0) return;
    if (shieldTimer > 0 && !ignoreShield) {
      shieldTimer = Math.max(0, shieldTimer - 180);
      burst(ship.x, ship.y, '#39ff14', 12, 3);
      Sound.sfx('bangSmall'); flashMsg('SHIELD HIT');
      return;
    }
    ship.alive = false;
    burst(ship.x, ship.y, '#00f0ff', 30, 5);
    burst(ship.x, ship.y, '#ff2bd6', 20, 4);
    Sound.sfx('death');
    lives--; weaponLevel = 1; weaponTimer = 0;
    state = State.DEAD; deadTimer = 80;
  }

  function splitAsteroid(a, idx) {
    const pts = { 3: 20, 2: 50, 1: 100 };
    addScore(pts[a.sizeLvl]);
    burst(a.x, a.y, LEVELS[level].color, 14, 3.5);
    Sound.sfx(a.sizeLvl === 3 ? 'bangLarge' : a.sizeLvl === 2 ? 'bangMedium' : 'bangSmall');
    if (a.sizeLvl > 1) {
      for (let i = 0; i < 2; i++) asteroids.push(makeAsteroid(a.x, a.y, a.sizeLvl - 1, LEVELS[level].rockSpeed * 1.3));
    } else if (Math.random() < 0.16) powerups.push(makePowerup(a.x, a.y));
    asteroids.splice(idx, 1);
  }

  function collectPowerup(p) {
    Sound.sfx('powerup'); burst(p.x, p.y, '#fff200', 16, 3);
    switch (p.type) {
      case 'spread': weaponLevel = 3; weaponTimer = 900; flashMsg('SPREAD SHOT!'); break;
      case 'rapid':  weaponLevel = Math.max(weaponLevel, 2); weaponTimer = 900; flashMsg('RAPID FIRE!'); break;
      case 'shield': shieldTimer = 600; flashMsg('SHIELD UP!'); break;
      case 'life':   lives++; flashMsg('1-UP!'); Sound.sfx('extraLife'); break;
    }
  }

  function checkObjective() {
    if (obj.complete) return;
    let done = false;
    switch (obj.type) {
      case 'collect': case 'rescue': done = obj.have >= obj.need; break;
      case 'survive': done = obj.time <= 0; break;
      case 'destroy': done = !target; break;
      case 'clear':   done = asteroids.length === 0; break;
      case 'reach':   return; // completed by entering exit
    }
    if (done) {
      obj.complete = true; exitPortal.active = true;
      flashMsg('EXIT ONLINE — GET TO THE PORTAL!'); Sound.sfx('levelup');
    }
  }

  // ---------- Update ----------
  function update() {
    frame++;
    if (fireCooldown > 0) fireCooldown--;
    if (msgTimer > 0) msgTimer--;

    if (state === State.BANNER) { if (--bannerTimer <= 0) { state = State.PLAY; hideOverlays(); } updateParticles(); return; }
    if (state === State.DEAD) {
      updateParticles(); updateAsteroids(); updateUFOs(); updateBullets(); updateTarget();
      if (--deadTimer <= 0) {
        if (lives <= 0) gameOver();
        else { const p = findSafeSpot(cam.x, cam.y); ship = newShip(p.x, p.y); state = State.PLAY; }
      }
      return;
    }
    if (state !== State.PLAY) return;

    if (weaponTimer > 0 && --weaponTimer <= 0) weaponLevel = 1;
    if (shieldTimer > 0) shieldTimer--;
    for (const w of wells) w.spin += w.type === 'pulsar' ? 0.12 : (w.type === 'blackhole' ? 0.08 : 0.01);
    if (exitPortal) exitPortal.spin += 0.05;

    // ----- ship -----
    if (ship.alive) {
      if (keys['ArrowLeft'] || keys['KeyA']) ship.a -= 0.072;
      if (keys['ArrowRight'] || keys['KeyD']) ship.a += 0.072;
      ship.thrusting = keys['ArrowUp'] || keys['KeyW'];
      if (ship.thrusting) {
        ship.vx += Math.cos(ship.a) * 0.14; ship.vy += Math.sin(ship.a) * 0.14;
        if (frame % 3 === 0) {
          particles.push({ x: ship.x - Math.cos(ship.a) * ship.r, y: ship.y - Math.sin(ship.a) * ship.r,
                           vx: -Math.cos(ship.a) * 2 + rand(-0.5,0.5), vy: -Math.sin(ship.a) * 2 + rand(-0.5,0.5),
                           life: 16, max: 16, color: '#ff5e00' });
          Sound.sfx('thrust');
        }
      }
      const g = applyGravity(ship);
      if (g === 'core') killShip(true);
      else if (g === 'surface') killShip(false);
      ship.vx *= 0.992; ship.vy *= 0.992;
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > MAX_SHIP_SPEED) { ship.vx *= MAX_SHIP_SPEED / sp; ship.vy *= MAX_SHIP_SPEED / sp; }
      ship.x += ship.vx; ship.y += ship.vy; worldWrap(ship);
      if (ship.invuln > 0) ship.invuln--;
      if (fireHeld && fireCooldown <= 0) { fire(); fireCooldown = weaponLevel >= 2 ? 6 : 10; }
      // camera follows ship
      cam.x = ship.x; cam.y = ship.y;
    }

    updateBullets();
    updateAsteroids();
    updateUFOs();
    updateTarget();
    updateParticles();

    // survive waves
    if (obj.type === 'survive' && !obj.complete) {
      obj.time--;
      if (--waveTimer <= 0) {
        waveTimer = Math.max(40, 130 - level * 4);
        const ang = rand(0, TAU), d = 760;
        asteroids.push(makeAsteroid(mod(ship.x + Math.cos(ang) * d, WORLD_W),
                                    mod(ship.y + Math.sin(ang) * d, WORLD_H), 2, LEVELS[level].rockSpeed * 1.2));
      }
    }

    // powerups
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i]; p.x += p.vx; p.y += p.vy; worldWrap(p); p.pulse += 0.15;
      if (--p.life <= 0) { powerups.splice(i, 1); continue; }
      if (ship.alive && wdist2(p, ship) < (p.r + ship.r) ** 2) { collectPowerup(p); powerups.splice(i, 1); }
    }

    // collectibles / pods
    if (ship.alive) {
      for (let i = collectibles.length - 1; i >= 0; i--) {
        const c = collectibles[i]; c.pulse += 0.12;
        if (wdist2(c, ship) < (c.r + ship.r + 4) ** 2) {
          collectibles.splice(i, 1); obj.have++; addScore(150);
          Sound.sfx('powerup'); burst(c.x, c.y, '#00f0ff', 14, 3); flashMsg('CRYSTAL ' + obj.have + '/' + obj.need);
        }
      }
      for (let i = pods.length - 1; i >= 0; i--) {
        const pod = pods[i]; pod.pulse += 0.1; pod.blink += 0.2;
        if (wdist2(pod, ship) < (pod.r + ship.r + 6) ** 2) {
          pods.splice(i, 1); obj.have++; addScore(250);
          Sound.sfx('extraLife'); burst(pod.x, pod.y, '#39ff14', 16, 3); flashMsg('RESCUED ' + obj.have + '/' + obj.need);
        }
      }
    }

    // bullets vs things
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i]; let used = false;
      for (let j = asteroids.length - 1; j >= 0; j--) {
        if (wdist2(b, asteroids[j]) < asteroids[j].r ** 2) { splitAsteroid(asteroids[j], j); bullets.splice(i, 1); used = true; break; }
      }
      if (used) continue;
      for (let j = ufos.length - 1; j >= 0; j--) {
        if (wdist2(b, ufos[j]) < ufos[j].r ** 2) {
          addScore(ufos[j].big ? 200 : 500); burst(ufos[j].x, ufos[j].y, '#39ff14', 22, 4); Sound.sfx('bangMedium');
          if (Math.random() < 0.5) powerups.push(makePowerup(ufos[j].x, ufos[j].y));
          ufos.splice(j, 1); bullets.splice(i, 1); used = true; break;
        }
      }
      if (used) continue;
      if (target && wdist2(b, target) < target.r ** 2) {
        target.hp--; burst(b.x, b.y, '#ff5e00', 6, 3); bullets.splice(i, 1);
        Sound.sfx('bangSmall');
        if (target.hp <= 0) {
          addScore(3000); burst(target.x, target.y, '#ff2bd6', 40, 6); burst(target.x, target.y, '#fff200', 30, 5);
          Sound.sfx('bangLarge'); Sound.sfx('death'); target = null; flashMsg('REACTOR DESTROYED!');
        }
      }
    }

    // ship collisions
    if (ship.alive) {
      for (let j = 0; j < asteroids.length; j++) {
        if (wdist2(ship, asteroids[j]) < (ship.r + asteroids[j].r * 0.8) ** 2) {
          if (shieldTimer > 0 && ship.invuln <= 0) { splitAsteroid(asteroids[j], j); shieldTimer = Math.max(0, shieldTimer - 120); }
          else killShip(false);
          break;
        }
      }
      for (let j = 0; j < ufos.length; j++) if (wdist2(ship, ufos[j]) < (ship.r + ufos[j].r) ** 2) { killShip(false); break; }
      if (target && wdist2(ship, target) < (ship.r + target.r) ** 2) killShip(false);
      for (let j = ufoBullets.length - 1; j >= 0; j--)
        if (ship.alive && wdist2(ship, ufoBullets[j]) < (ship.r + 3) ** 2) { killShip(false); ufoBullets.splice(j, 1); }
    }

    // UFO spawn
    const L = LEVELS[level];
    if (L.ufo > 0 && ufos.length < 2 && --ufoSpawnTimer <= 0) {
      if (Math.random() < L.ufo) { ufos.push(makeUFO(L.ufoSpeed)); Sound.sfx('ufo'); }
      ufoSpawnTimer = rand(300, 600);
    }

    checkObjective();

    // reach the exit
    if (exitPortal && exitPortal.active && ship.alive &&
        wdist2(ship, exitPortal) < (exitPortal.r + ship.r) ** 2) {
      burst(ship.x, ship.y, '#39ff14', 30, 5); nextLevel();
    }
  }

  function updateBullets() {
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      if (applyGravity(b)) { bullets.splice(i, 1); continue; }
      b.x += b.vx; b.y += b.vy; worldWrap(b);
      if (--b.life <= 0) bullets.splice(i, 1);
    }
    for (let i = ufoBullets.length - 1; i >= 0; i--) {
      const b = ufoBullets[i];
      if (applyGravity(b)) { ufoBullets.splice(i, 1); continue; }
      b.x += b.vx; b.y += b.vy; worldWrap(b);
      if (--b.life <= 0) ufoBullets.splice(i, 1);
    }
  }

  function updateAsteroids() {
    for (let i = asteroids.length - 1; i >= 0; i--) {
      const a = asteroids[i];
      const g = applyGravity(a);
      if (g) { burst(a.x, a.y, '#888', 6, 2); asteroids.splice(i, 1); continue; }
      const sp = Math.hypot(a.vx, a.vy);
      if (sp > MAX_AST_SPEED) { a.vx *= MAX_AST_SPEED / sp; a.vy *= MAX_AST_SPEED / sp; }
      a.x += a.vx; a.y += a.vy; a.a += a.va; worldWrap(a);
    }
  }

  function updateUFOs() {
    for (let i = ufos.length - 1; i >= 0; i--) {
      const u = ufos[i]; u.zig += 0.05;
      u.x += u.vx; u.y += u.vy + Math.sin(u.zig) * 1.0; worldWrap(u);
      if (wdist2(u, ship) > 1500 ** 2) { ufos.splice(i, 1); continue; }
      if (--u.fireTimer <= 0 && ship && ship.alive) {
        u.fireTimer = rand(50, 110);
        const d = sub(ship, u);
        const ang = u.big ? rand(0, TAU) : Math.atan2(d.y, d.x) + rand(-0.2, 0.2);
        const s = 3.4 + level * 0.06;
        ufoBullets.push({ x: u.x, y: u.y, vx: Math.cos(ang) * s, vy: Math.sin(ang) * s, life: 130, r: 3 });
        Sound.sfx('ufo');
      }
    }
  }

  function updateTarget() {
    if (!target) return;
    target.spin += 0.02;
    target.x += target.vx; target.y += target.vy; worldWrap(target);
    if (state === State.PLAY && ship && ship.alive && --target.fireTimer <= 0) {
      target.fireTimer = rand(45, 80);
      const d = sub(ship, target);
      const base = Math.atan2(d.y, d.x);
      for (const off of [-0.25, 0, 0.25]) {
        const s = 3.6;
        ufoBullets.push({ x: target.x, y: target.y, vx: Math.cos(base + off) * s, vy: Math.sin(base + off) * s, life: 150, r: 3 });
      }
      Sound.sfx('ufo');
    }
  }

  function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.x += p.vx; p.y += p.vy; p.vx *= 0.97; p.vy *= 0.97;
      if (--p.life <= 0) particles.splice(i, 1);
    }
  }

  // ---------- Render ----------
  function draw() {
    ctx.fillStyle = 'rgba(6,1,15,0.42)';
    ctx.fillRect(0, 0, W, H);
    drawStars();

    if (state === State.TITLE) { drawTitleField(); return; }

    drawWells();
    drawParticles();
    drawExit();
    drawCollectibles();
    drawPods();
    drawPowerups();
    drawAsteroids();
    drawTarget();
    drawUFOs();
    drawBullets();
    if ((state === State.PLAY || state === State.BANNER || state === State.PAUSE) && ship && ship.alive) drawShip();
    drawRadar();
    drawHUD();
  }

  function drawStars() {
    for (const s of stars) {
      const sx = mod(s.bx - cam.x * s.z, W), sy = mod(s.by - cam.y * s.z, H);
      ctx.globalAlpha = 0.35 + s.z;
      ctx.fillStyle = s.c; ctx.fillRect(sx, sy, s.s, s.s);
    }
    ctx.globalAlpha = 1;
  }

  function drawTitleField() {
    if (!asteroids || asteroids.length === 0) { asteroids = []; wells = []; spawnAsteroids(6, 0.5); }
    updateAsteroids(); drawAsteroids();
    document.getElementById('title-hiscore').textContent = String(hiscore).padStart(6, '0');
  }

  function neon(color, width = 2, blur = 12) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.shadowColor = color; ctx.shadowBlur = blur; }

  function drawWells() {
    for (const w of wells) {
      const s = toScreen(w);
      // influence field (faint pulsing ring) — only if near view
      const dpad = w.reach + 80;
      if (s.x < -dpad || s.x > W + dpad || s.y < -dpad || s.y > H + dpad) continue;
      ctx.save();
      // field
      ctx.globalAlpha = 0.10 + 0.04 * Math.sin(frame * 0.05);
      ctx.fillStyle = w.color; ctx.shadowColor = w.color; ctx.shadowBlur = 30;
      ctx.beginPath(); ctx.arc(s.x, s.y, w.reach, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;

      if (w.type === 'planet') {
        const grd = ctx.createRadialGradient(s.x - w.core * 0.3, s.y - w.core * 0.3, w.core * 0.2, s.x, s.y, w.core);
        grd.addColorStop(0, '#bfeaff'); grd.addColorStop(0.5, w.color); grd.addColorStop(1, '#0a2a44');
        ctx.fillStyle = grd; ctx.shadowColor = w.color; ctx.shadowBlur = 26;
        ctx.beginPath(); ctx.arc(s.x, s.y, w.core, 0, TAU); ctx.fill();
        neon(w.color, 2, 18);
        ctx.beginPath(); ctx.arc(s.x, s.y, w.core, 0, TAU); ctx.stroke();
        // surface bands
        ctx.globalAlpha = 0.5;
        for (let k = -2; k <= 2; k++) {
          ctx.beginPath();
          ctx.arc(s.x, s.y + k * w.core * 0.3, w.core * 0.9, 0, TAU);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (w.type === 'blackhole') {
        // accretion disk
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(w.spin);
        for (let k = 0; k < 3; k++) {
          neon(['#b06bff','#ff2bd6','#00f0ff'][k], 3 - k, 22);
          ctx.globalAlpha = 0.8 - k * 0.2;
          ctx.beginPath(); ctx.ellipse(0, 0, w.core * (1.7 + k * 0.5), w.core * (0.7 + k * 0.2), 0, 0, TAU); ctx.stroke();
        }
        ctx.restore();
        // event horizon
        ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.shadowColor = '#b06bff'; ctx.shadowBlur = 40;
        ctx.beginPath(); ctx.arc(s.x, s.y, w.core, 0, TAU); ctx.fill();
        neon('#b06bff', 2, 26);
        ctx.beginPath(); ctx.arc(s.x, s.y, w.core, 0, TAU); ctx.stroke();
      } else { // pulsar
        ctx.save(); ctx.translate(s.x, s.y);
        // sweeping beams
        ctx.rotate(w.spin);
        neon('#fff200', 3, 24); ctx.globalAlpha = 0.6;
        for (const ba of [0, Math.PI]) {
          ctx.beginPath(); ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ba) * w.reach * 0.9, Math.sin(ba) * w.reach * 0.9);
          ctx.stroke();
        }
        ctx.restore();
        ctx.globalAlpha = 1;
        const grd = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, w.core);
        grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, w.color);
        ctx.fillStyle = grd; ctx.shadowColor = w.color; ctx.shadowBlur = 30;
        ctx.beginPath(); ctx.arc(s.x, s.y, w.core, 0, TAU); ctx.fill();
        // repulsion rings
        neon(w.color, 1.5, 16); ctx.globalAlpha = 0.4;
        const rr = (frame * 2) % (w.reach);
        ctx.beginPath(); ctx.arc(s.x, s.y, rr, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  function drawExit() {
    if (!exitPortal) return;
    const s = toScreen(exitPortal);
    if (!onScreen(s, 80)) return;
    const active = exitPortal.active;
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(exitPortal.spin);
    const col = active ? '#39ff14' : '#335544';
    for (let k = 0; k < 4; k++) {
      neon(active ? ['#39ff14','#00f0ff','#fff200','#ff2bd6'][k] : col, active ? 3 : 1.5, active ? 20 : 6);
      ctx.globalAlpha = active ? 0.9 - k * 0.15 : 0.4;
      ctx.beginPath();
      ctx.arc(0, 0, exitPortal.r - k * 6, k * 0.5, k * 0.5 + Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    if (active) {
      ctx.fillStyle = '#39ff14'; ctx.shadowColor = '#39ff14'; ctx.shadowBlur = 10;
      ctx.font = '9px "Press Start 2P", monospace'; ctx.textAlign = 'center';
      ctx.fillText('EXIT', s.x, s.y - exitPortal.r - 10);
      ctx.shadowBlur = 0;
    }
  }

  function drawCollectibles() {
    for (const c of collectibles) {
      const s = toScreen(c); if (!onScreen(s)) continue;
      const p = 1 + Math.sin(c.pulse) * 0.25;
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(c.pulse * 0.5);
      neon('#00f0ff', 2, 16); ctx.fillStyle = 'rgba(0,240,255,0.25)';
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; const r = c.r * p * (i % 2 ? 0.5 : 1);
        const x = Math.cos(a) * c.r * p, y = Math.sin(a) * c.r * p; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  function drawPods() {
    for (const pod of pods) {
      const s = toScreen(pod); if (!onScreen(s)) continue;
      ctx.save(); ctx.translate(s.x, s.y);
      neon('#39ff14', 2, 14);
      ctx.beginPath(); ctx.arc(0, 0, pod.r, 0, TAU); ctx.stroke();
      // SOS blink
      if (Math.floor(pod.blink) % 2 === 0) { ctx.fillStyle = '#ff2bd6'; ctx.shadowColor = '#ff2bd6'; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  function drawTarget() {
    if (!target) return;
    const s = toScreen(target); if (!onScreen(s, 60)) return;
    ctx.save(); ctx.translate(s.x, s.y);
    ctx.rotate(target.spin);
    neon('#ff2bd6', 3, 20);
    // fortress: octagon + inner core
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const x = Math.cos(a) * target.r, y = Math.sin(a) * target.r; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath(); ctx.stroke();
    neon('#fff200', 2, 16);
    ctx.beginPath(); ctx.arc(0, 0, target.r * 0.45 + Math.sin(frame * 0.2) * 3, 0, TAU); ctx.stroke();
    ctx.restore();
    // HP bar
    ctx.shadowBlur = 0;
    const bw = 70, hp = target.hp / target.maxhp;
    ctx.fillStyle = '#330011'; ctx.fillRect(s.x - bw / 2, s.y - target.r - 16, bw, 6);
    ctx.fillStyle = '#ff2bd6'; ctx.shadowColor = '#ff2bd6'; ctx.shadowBlur = 8;
    ctx.fillRect(s.x - bw / 2, s.y - target.r - 16, bw * hp, 6);
    ctx.shadowBlur = 0;
  }

  function drawShip() {
    const s = toScreen(ship);
    if (!(ship.invuln > 0 && Math.floor(frame / 4) % 2 === 0)) {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(ship.a);
      neon('#00f0ff', 2.2, 14);
      ctx.beginPath(); ctx.moveTo(ship.r, 0);
      ctx.lineTo(-ship.r * 0.8, -ship.r * 0.7); ctx.lineTo(-ship.r * 0.5, 0); ctx.lineTo(-ship.r * 0.8, ship.r * 0.7);
      ctx.closePath(); ctx.stroke();
      if (ship.thrusting && Math.floor(frame / 2) % 2 === 0) {
        neon('#ff5e00', 2, 12); ctx.beginPath(); ctx.moveTo(-ship.r * 0.5, 0); ctx.lineTo(-ship.r * 1.4, 0); ctx.stroke();
      }
      ctx.restore();
    }
    if (shieldTimer > 0) {
      ctx.save();
      ctx.globalAlpha = shieldTimer < 120 ? (Math.floor(frame / 4) % 2 ? 0.25 : 0.6) : 0.55;
      neon('#39ff14', 2, 16);
      ctx.beginPath(); ctx.arc(s.x, s.y, ship.r + 8 + Math.sin(frame * 0.2) * 2, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  function drawAsteroids() {
    const color = LEVELS[level] ? LEVELS[level].color : '#00f0ff';
    neon(color, 2, 10);
    for (const a of asteroids) {
      const s = toScreen(a); if (!onScreen(s, a.r + 10)) continue;
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(a.a);
      ctx.beginPath();
      for (let i = 0; i <= a.n; i++) {
        const ang = (i % a.n) / a.n * TAU, rr = a.r * a.verts[i % a.n];
        const x = Math.cos(ang) * rr, y = Math.sin(ang) * rr;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath(); ctx.stroke(); ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  function drawUFOs() {
    for (const u of ufos) {
      const s = toScreen(u); if (!onScreen(s, 30)) continue;
      ctx.save(); ctx.translate(s.x, s.y); neon('#39ff14', 2, 14);
      const r = u.r;
      ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(-r * 0.5, -r * 0.5); ctx.lineTo(r * 0.5, -r * 0.5);
      ctx.lineTo(r, 0); ctx.lineTo(r * 0.5, r * 0.4); ctx.lineTo(-r * 0.5, r * 0.4); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.5); ctx.lineTo(-r * 0.25, -r); ctx.lineTo(r * 0.25, -r); ctx.lineTo(r * 0.5, -r * 0.5); ctx.stroke();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  function drawBullets() {
    neon('#fff200', 2, 12); ctx.fillStyle = '#fff200';
    for (const b of bullets) { const s = toScreen(b); if (!onScreen(s, 6)) continue; ctx.beginPath(); ctx.arc(s.x, s.y, 2.4, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#ff2bd6'; ctx.shadowColor = '#ff2bd6';
    for (const b of ufoBullets) { const s = toScreen(b); if (!onScreen(s, 6)) continue; ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, TAU); ctx.fill(); }
    ctx.shadowBlur = 0;
  }

  function drawPowerups() {
    const colors = { spread: '#ff2bd6', rapid: '#fff200', shield: '#39ff14', life: '#00f0ff' };
    const labels = { spread: 'S', rapid: 'R', shield: '◇', life: '♥' };
    for (const p of powerups) {
      const s = toScreen(p); if (!onScreen(s, 20)) continue;
      const c = colors[p.type], pulse = 1 + Math.sin(p.pulse) * 0.18;
      const fade = p.life < 120 && Math.floor(frame / 5) % 2 === 0 ? 0.3 : 1;
      ctx.save(); ctx.globalAlpha = fade; neon(c, 2, 14);
      ctx.beginPath(); ctx.arc(s.x, s.y, p.r * pulse, 0, TAU); ctx.stroke();
      ctx.fillStyle = c; ctx.font = '12px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(labels[p.type], s.x, s.y + 1); ctx.restore();
    }
    ctx.shadowBlur = 0; ctx.textBaseline = 'top';
  }

  function drawParticles() {
    for (const p of particles) {
      const s = toScreen(p); if (!onScreen(s, 8)) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 8;
      ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  }

  // ---------- Radar minimap ----------
  function drawRadar() {
    const R = 74, cx = W - R - 18, cy = H - R - 18;
    const range = 1500; const scale = R / range;
    ctx.save();
    // dish
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = 'rgba(2,10,18,0.7)';
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    neon('#00f0ff', 1.5, 8); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 0.25;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.5, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
    // sweep line
    ctx.globalAlpha = 0.4;
    const sweep = frame * 0.04;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sweep) * R, cy + Math.sin(sweep) * R); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;

    const refp = ship && ship.alive ? ship : cam;

    const blip = (obj2, color, size, important) => {
      const d = sub(obj2, refp);
      let rx = d.x * scale, ry = d.y * scale;
      const dd = Math.hypot(rx, ry);
      if (dd > R) {
        if (!important) return;
        rx = rx / dd * (R - 3); ry = ry / dd * (R - 3); // clamp to rim → "find it" arrow
      }
      ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 8;
      const sz = (important && dd > R) ? size + 1.5 : size;
      ctx.beginPath(); ctx.arc(cx + rx, cy + ry, sz, 0, TAU); ctx.fill();
    };

    // wells
    for (const w of wells) blip(w, w.color, 3, true);
    // asteroids (dim)
    ctx.globalAlpha = 0.6;
    for (const a of asteroids) blip(a, '#9aa', 1.4, false);
    ctx.globalAlpha = 1;
    // objectives
    for (const c of collectibles) blip(c, '#00f0ff', 2.4, true);
    for (const p of pods) blip(p, '#39ff14', 2.4, true);
    if (target) blip(target, '#ff2bd6', 3.2, true);
    // exit
    if (exitPortal) {
      const c = exitPortal.active ? (Math.floor(frame / 6) % 2 ? '#39ff14' : '#aaffaa') : '#446655';
      blip(exitPortal, c, exitPortal.active ? 3.4 : 2, exitPortal.active);
    }
    // ship at center
    ctx.fillStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.arc(cx, cy, 2.4, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
    // label
    ctx.fillStyle = '#00f0ff'; ctx.font = '7px "Press Start 2P", monospace'; ctx.textAlign = 'center';
    ctx.fillText('RADAR', cx, cy - R - 10);
  }

  // ---------- HUD ----------
  function objectiveLine() {
    switch (obj.type) {
      case 'clear':   return 'ASTEROIDS LEFT: ' + asteroids.length;
      case 'collect': return 'CRYSTALS: ' + obj.have + '/' + obj.need;
      case 'rescue':  return 'PODS: ' + obj.have + '/' + obj.need;
      case 'survive': { const t = Math.max(0, Math.ceil(obj.time / 60)); return 'SURVIVE: ' + t + 's'; }
      case 'destroy': return target ? 'REACTOR HP: ' + Math.max(0, target.hp) : 'REACTOR DOWN';
      case 'reach':   return 'FIND THE EXIT';
    }
    return '';
  }

  function drawHUD() {
    ctx.shadowBlur = 0; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '14px "Press Start 2P", monospace';
    ctx.fillStyle = '#00f0ff'; ctx.shadowColor = '#00f0ff'; ctx.shadowBlur = 8;
    ctx.fillText(String(score).padStart(6, '0'), 16, 14);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff2bd6'; ctx.shadowColor = '#ff2bd6';
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillText('HI ' + String(Math.max(hiscore, score)).padStart(6, '0'), W / 2, 12);
    ctx.fillStyle = '#fff200'; ctx.shadowColor = '#fff200';
    ctx.fillText('LV ' + (level + 1) + (newGamePlus ? '+' + newGamePlus : '') + '  ' + LEVELS[level].name, W / 2, 28);

    // objective banner
    const oc = obj.complete ? '#39ff14' : '#fff200';
    ctx.fillStyle = oc; ctx.shadowColor = oc; ctx.shadowBlur = 10;
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillText('◎ ' + (obj.complete ? 'REACH THE EXIT →' : objectiveLine()), W / 2, 46);

    // lives
    ctx.shadowBlur = 10; ctx.shadowColor = '#00f0ff'; ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 2;
    for (let i = 0; i < lives; i++) {
      const x = 24 + i * 24, y = 44;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-7, -6); ctx.lineTo(-4, 0); ctx.lineTo(-7, 6); ctx.closePath(); ctx.stroke();
      ctx.restore();
    }

    // weapon / shield
    ctx.textAlign = 'left'; ctx.font = '9px "Press Start 2P", monospace';
    let bx = 16, by = H - 22;
    if (weaponLevel > 1) {
      ctx.fillStyle = weaponLevel >= 3 ? '#ff2bd6' : '#fff200'; ctx.shadowColor = ctx.fillStyle;
      ctx.fillText((weaponLevel >= 3 ? 'SPREAD' : 'RAPID') + ' ' + Math.ceil(weaponTimer / 60), bx, by); bx += 150;
    }
    if (shieldTimer > 0) {
      ctx.fillStyle = '#39ff14'; ctx.shadowColor = '#39ff14';
      ctx.fillText('SHIELD ' + Math.ceil(shieldTimer / 60), bx, by);
    }

    if (msgTimer > 0) {
      ctx.textAlign = 'center'; ctx.font = '16px "Press Start 2P", monospace';
      ctx.fillStyle = '#39ff14'; ctx.shadowColor = '#39ff14'; ctx.shadowBlur = 16;
      ctx.globalAlpha = Math.min(1, msgTimer / 20);
      ctx.fillText(msg, W / 2, H / 2 - 70); ctx.globalAlpha = 1;
    }
    ctx.shadowBlur = 0;
  }

  // ---------- Loop ----------
  function loop() { update(); draw(); requestAnimationFrame(loop); }

  // ---------- Boot ----------
  document.getElementById('title-hiscore').textContent = String(hiscore).padStart(6, '0');
  asteroids = []; bullets = []; ufos = []; ufoBullets = []; particles = []; powerups = [];
  wells = []; collectibles = []; pods = []; target = null; exitPortal = null;
  obj = { type: 'clear', have: 0, need: 0, complete: false };
  makeStars();
  setupTouch();
  show('title-screen');
  loop();
})();
