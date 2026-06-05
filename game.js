/* ===== ASTROID — Neon Blaster '95 =====
   Vector shoot-'em-up. 12 levels, splitting asteroids, UFOs,
   powerups, particles, hyperspace and a whole lot of neon. */

(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;

  // ---------- Level design ----------
  const LEVELS = [
    { name: 'ASTEROID FIELD',  rocks: 4,  rockSpeed: 0.6, ufo: 0,    ufoSpeed: 1.3, color: '#00f0ff' },
    { name: 'METEOR STORM',    rocks: 5,  rockSpeed: 0.7, ufo: 0,    ufoSpeed: 1.4, color: '#39ff14' },
    { name: 'ION BELT',        rocks: 5,  rockSpeed: 0.8, ufo: 0.25, ufoSpeed: 1.4, color: '#9d00ff' },
    { name: 'COMET RUN',       rocks: 6,  rockSpeed: 0.9, ufo: 0.3,  ufoSpeed: 1.6, color: '#ff2bd6' },
    { name: 'NEBULA GATE',     rocks: 6,  rockSpeed: 1.0, ufo: 0.35, ufoSpeed: 1.7, color: '#fff200' },
    { name: 'PLASMA SEA',      rocks: 7,  rockSpeed: 1.05,ufo: 0.4,  ufoSpeed: 1.8, color: '#00ffa1' },
    { name: 'QUANTUM RIFT',    rocks: 7,  rockSpeed: 1.15,ufo: 0.5,  ufoSpeed: 2.0, color: '#ff5e00' },
    { name: 'BLACK HOLE',      rocks: 8,  rockSpeed: 1.2, ufo: 0.55, ufoSpeed: 2.1, color: '#ff0066' },
    { name: 'STAR FORGE',      rocks: 8,  rockSpeed: 1.3, ufo: 0.6,  ufoSpeed: 2.3, color: '#00f0ff' },
    { name: 'GALACTIC CORE',   rocks: 9,  rockSpeed: 1.4, ufo: 0.7,  ufoSpeed: 2.4, color: '#ff2bd6' },
    { name: 'SUPERNOVA',       rocks: 10, rockSpeed: 1.5, ufo: 0.8,  ufoSpeed: 2.6, color: '#fff200' },
    { name: 'FINAL FRONTIER',  rocks: 11, rockSpeed: 1.65,ufo: 0.95, ufoSpeed: 2.9, color: '#39ff14' },
  ];

  // ---------- State ----------
  const State = { TITLE: 0, BANNER: 1, PLAY: 2, PAUSE: 3, OVER: 4, WIN: 5, DEAD: 6 };
  let state = State.TITLE;

  let ship, bullets, asteroids, ufos, ufoBullets, particles, powerups, stars;
  let level = 0, score = 0, lives = 3, hiscore = +(localStorage.getItem('astroid_hi') || 0);
  let bannerTimer = 0, deadTimer = 0, newGamePlus = 0;
  let weaponLevel = 1, weaponTimer = 0, shieldTimer = 0;
  let ufoSpawnTimer = 0;
  let frame = 0;

  const keys = {};

  // ---------- Helpers ----------
  const rand = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;
  function wrap(o) {
    if (o.x < 0) o.x += W; else if (o.x > W) o.x -= W;
    if (o.y < 0) o.y += H; else if (o.y > H) o.y -= H;
  }
  function dist2(a, b) { const dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; }

  // ---------- Starfield ----------
  function makeStars() {
    stars = [];
    for (let i = 0; i < 110; i++) {
      stars.push({ x: rand(0, W), y: rand(0, H), z: rand(0.3, 1.6),
                   c: ['#ffffff','#00f0ff','#ff2bd6','#fff200'][i % 4] });
    }
  }

  // ---------- Entities ----------
  function newShip() {
    return { x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2,
             r: 12, thrusting: false, invuln: 120, alive: true, blink: 0 };
  }

  function spawnAsteroids(n, sizeLvl, speed) {
    for (let i = 0; i < n; i++) {
      // keep away from ship at spawn
      let x, y;
      do { x = rand(0, W); y = rand(0, H); }
      while (ship && dist2({ x, y }, ship) < 160 * 160);
      asteroids.push(makeAsteroid(x, y, sizeLvl, speed));
    }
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

  function makeUFO(speed) {
    const big = Math.random() < 0.45;
    const r = big ? 22 : 13;
    const fromLeft = Math.random() < 0.5;
    return { x: fromLeft ? -30 : W + 30, y: rand(60, H - 60),
             vx: (fromLeft ? 1 : -1) * speed, vy: 0, r, big,
             fireTimer: rand(40, 90), zig: rand(0, TAU) };
  }

  function makePowerup(x, y) {
    const types = ['spread', 'rapid', 'shield', 'life'];
    const weights = [0.34, 0.34, 0.22, 0.10];
    let r = Math.random(), t = 'spread';
    for (let i = 0; i < types.length; i++) { if (r < weights[i]) { t = types[i]; break; } r -= weights[i]; }
    return { x, y, vx: rand(-0.4, 0.4), vy: rand(-0.4, 0.4), r: 12, type: t, life: 600, pulse: 0 };
  }

  function burst(x, y, color, count, spd) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), s = rand(0.5, spd);
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
                       life: rand(20, 50), max: 50, color });
    }
  }

  // ---------- Game flow ----------
  function resetGame(plus = 0) {
    score = 0; lives = 3; level = 0; newGamePlus = plus;
    weaponLevel = 1; weaponTimer = 0; shieldTimer = 0;
    bullets = []; asteroids = []; ufos = []; ufoBullets = [];
    particles = []; powerups = [];
    ship = newShip();
    makeStars();
    startLevel(0);
  }

  function startLevel(idx) {
    level = idx;
    const L = LEVELS[level];
    bullets = []; asteroids = []; ufos = []; ufoBullets = []; powerups = [];
    ship = newShip();
    ufoSpawnTimer = rand(360, 600);
    const extra = newGamePlus; // new game+ adds rocks
    spawnAsteroids(L.rocks + extra, 3, L.rockSpeed * (1 + newGamePlus * 0.15));
    showBanner();
    Sound.playTrack(level);
  }

  function showBanner() {
    state = State.BANNER;
    bannerTimer = 110;
    const L = LEVELS[level];
    document.getElementById('level-title').textContent =
      'LEVEL ' + (level + 1) + (newGamePlus ? '+' + newGamePlus : '');
    document.getElementById('level-name').textContent = L.name;
    document.getElementById('level-name').style.color = L.color;
    show('level-banner');
  }

  function nextLevel() {
    Sound.sfx('levelup');
    if (level + 1 >= LEVELS.length) {
      win();
    } else {
      startLevel(level + 1);
    }
  }

  function win() {
    state = State.WIN;
    saveHi();
    document.getElementById('win-score').textContent = score;
    Sound.stopMusic();
    Sound.sfx('extraLife');
    show('win-screen');
  }

  function gameOver() {
    state = State.OVER;
    saveHi();
    document.getElementById('final-score').textContent = score;
    document.getElementById('final-msg').textContent =
      'REACHED ' + LEVELS[level].name;
    Sound.stopMusic();
    Sound.sfx('death');
    show('gameover-screen');
  }

  function saveHi() {
    if (score > hiscore) { hiscore = score; localStorage.setItem('astroid_hi', hiscore); }
  }

  function addScore(n) {
    const before = score;
    score += n;
    // extra life every 10000
    if (Math.floor(score / 10000) > Math.floor(before / 10000)) {
      lives++; Sound.sfx('extraLife');
    }
  }

  // ---------- Overlay helpers ----------
  const overlays = ['title-screen','level-banner','gameover-screen','win-screen','pause-screen'];
  function show(id) {
    overlays.forEach(o => document.getElementById(o).classList.toggle('hidden', o !== id));
  }
  function hideOverlays() { overlays.forEach(o => document.getElementById(o).classList.add('hidden')); }

  // ---------- Input ----------
  function fire() {
    if (!ship || !ship.alive) return;
    const tip = { x: ship.x + Math.cos(ship.a) * ship.r, y: ship.y + Math.sin(ship.a) * ship.r };
    const speed = 7;
    const mk = (ang) => bullets.push({
      x: tip.x, y: tip.y,
      vx: Math.cos(ang) * speed + ship.vx, vy: Math.sin(ang) * speed + ship.vy,
      life: 60, r: 2 });
    if (weaponLevel >= 3) {
      mk(ship.a - 0.22); mk(ship.a); mk(ship.a + 0.22);
    } else if (weaponLevel === 2) {
      mk(ship.a - 0.12); mk(ship.a + 0.12);
    } else {
      mk(ship.a);
    }
    Sound.sfx('fire');
  }

  function hyperspace() {
    if (!ship || !ship.alive) return;
    Sound.sfx('hyperspace');
    burst(ship.x, ship.y, '#9d00ff', 18, 4);
    ship.x = rand(40, W - 40); ship.y = rand(40, H - 40);
    ship.vx = ship.vy = 0; ship.invuln = 60;
    // small chance of mishap = retro authenticity
    if (Math.random() < 0.08) killShip();
  }

  let fireHeld = false, fireCooldown = 0;

  window.addEventListener('keydown', (e) => {
    if (e.repeat && e.code !== 'Space') return;
    keys[e.code] = true;

    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))
      e.preventDefault();

    Sound.resume();

    if (e.code === 'KeyM') {
      const m = Sound.toggleMute();
      flashMsg(m ? 'MUTED' : 'SOUND ON');
      return;
    }

    if (state === State.TITLE) {
      if (e.code === 'Enter' || e.code === 'Space') begin();
      return;
    }
    if (state === State.OVER) {
      if (e.code === 'Enter') { hideOverlays(); resetGame(0); }
      return;
    }
    if (state === State.WIN) {
      if (e.code === 'Enter') { hideOverlays(); resetGame(newGamePlus + 1); }
      return;
    }
    if (state === State.PLAY || state === State.PAUSE) {
      if (e.code === 'KeyP') { togglePause(); return; }
    }
    if (state === State.PLAY) {
      if (e.code === 'Space') { fireHeld = true; if (fireCooldown <= 0) { fire(); fireCooldown = weaponLevel >= 2 ? 7 : 10; } }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') hyperspace();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'Space') fireHeld = false;
  });

  function begin() {
    Sound.init(); Sound.resume();
    hideOverlays();
    resetGame(0);
  }

  function togglePause() {
    if (state === State.PLAY) { state = State.PAUSE; show('pause-screen'); Sound.stopMusic(); }
    else if (state === State.PAUSE) { state = State.PLAY; hideOverlays(); Sound.playTrack(level); }
  }

  // small transient HUD message
  let msg = '', msgTimer = 0;
  function flashMsg(t) { msg = t; msgTimer = 90; }

  // ---------- Touch ----------
  function setupTouch() {
    if (!('ontouchstart' in window)) return;
    const tc = document.getElementById('touch-controls');
    tc.classList.remove('hidden');
    tc.querySelectorAll('button').forEach(btn => {
      const code = btn.dataset.key;
      const down = (e) => { e.preventDefault(); Sound.resume();
        keys[code] = true;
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
    // tap canvas to start
    canvas.addEventListener('touchstart', (e) => {
      Sound.resume();
      if (state === State.TITLE) begin();
      else if (state === State.OVER) { hideOverlays(); resetGame(0); }
      else if (state === State.WIN) { hideOverlays(); resetGame(newGamePlus + 1); }
    });
  }

  // ---------- Collisions / damage ----------
  function killShip() {
    if (!ship.alive || ship.invuln > 0 || shieldTimer > 0) return;
    ship.alive = false;
    burst(ship.x, ship.y, '#00f0ff', 30, 5);
    burst(ship.x, ship.y, '#ff2bd6', 20, 4);
    Sound.sfx('death');
    lives--;
    weaponLevel = 1; weaponTimer = 0;
    state = State.DEAD;
    deadTimer = 80;
  }

  function splitAsteroid(a, idx) {
    const pts = { 3: 20, 2: 50, 1: 100 };
    addScore(pts[a.sizeLvl]);
    burst(a.x, a.y, LEVELS[level].color, 14, 3.5);
    Sound.sfx(a.sizeLvl === 3 ? 'bangLarge' : a.sizeLvl === 2 ? 'bangMedium' : 'bangSmall');
    if (a.sizeLvl > 1) {
      const L = LEVELS[level];
      for (let i = 0; i < 2; i++)
        asteroids.push(makeAsteroid(a.x, a.y, a.sizeLvl - 1, L.rockSpeed * 1.3));
    } else {
      if (Math.random() < 0.16) powerups.push(makePowerup(a.x, a.y));
    }
    asteroids.splice(idx, 1);
  }

  function collectPowerup(p) {
    Sound.sfx('powerup');
    burst(p.x, p.y, '#fff200', 16, 3);
    switch (p.type) {
      case 'spread': weaponLevel = 3; weaponTimer = 900; flashMsg('SPREAD SHOT!'); break;
      case 'rapid':  weaponLevel = Math.max(weaponLevel, 2); weaponTimer = 900; flashMsg('RAPID FIRE!'); break;
      case 'shield': shieldTimer = 600; flashMsg('SHIELD UP!'); break;
      case 'life':   lives++; flashMsg('1-UP!'); Sound.sfx('extraLife'); break;
    }
  }

  // ---------- Update ----------
  function update() {
    frame++;
    if (fireCooldown > 0) fireCooldown--;
    if (msgTimer > 0) msgTimer--;

    if (state === State.BANNER) {
      if (--bannerTimer <= 0) { state = State.PLAY; hideOverlays(); }
      updateParticles();
      return;
    }
    if (state === State.DEAD) {
      updateParticles();
      updateAsteroids(); updateUFOs(); updateBullets();
      if (--deadTimer <= 0) {
        if (lives <= 0) gameOver();
        else { ship = newShip(); state = State.PLAY; }
      }
      return;
    }
    if (state !== State.PLAY) return;

    // timers
    if (weaponTimer > 0 && --weaponTimer <= 0) weaponLevel = 1;
    if (shieldTimer > 0) shieldTimer--;

    // ----- ship -----
    if (ship.alive) {
      if (keys['ArrowLeft'] || keys['KeyA']) ship.a -= 0.072;
      if (keys['ArrowRight'] || keys['KeyD']) ship.a += 0.072;
      ship.thrusting = keys['ArrowUp'] || keys['KeyW'];
      if (ship.thrusting) {
        ship.vx += Math.cos(ship.a) * 0.14;
        ship.vy += Math.sin(ship.a) * 0.14;
        if (frame % 3 === 0) {
          particles.push({ x: ship.x - Math.cos(ship.a) * ship.r,
                           y: ship.y - Math.sin(ship.a) * ship.r,
                           vx: -Math.cos(ship.a) * 2 + rand(-0.5,0.5),
                           vy: -Math.sin(ship.a) * 2 + rand(-0.5,0.5),
                           life: 16, max: 16, color: '#ff5e00' });
          Sound.sfx('thrust');
        }
      }
      // friction + cap
      ship.vx *= 0.992; ship.vy *= 0.992;
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > 7) { ship.vx *= 7 / sp; ship.vy *= 7 / sp; }
      ship.x += ship.vx; ship.y += ship.vy;
      wrap(ship);
      if (ship.invuln > 0) ship.invuln--;

      // held fire (rapid)
      if (fireHeld && fireCooldown <= 0) { fire(); fireCooldown = weaponLevel >= 2 ? 6 : 10; }
    }

    updateBullets();
    updateAsteroids();
    updateUFOs();
    updateParticles();

    // ----- powerups -----
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      p.x += p.vx; p.y += p.vy; wrap(p); p.pulse += 0.15;
      if (--p.life <= 0) { powerups.splice(i, 1); continue; }
      if (ship.alive && dist2(p, ship) < (p.r + ship.r) ** 2) {
        collectPowerup(p); powerups.splice(i, 1);
      }
    }

    // ----- bullet vs asteroid -----
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      let hit = false;
      for (let j = asteroids.length - 1; j >= 0; j--) {
        if (dist2(b, asteroids[j]) < asteroids[j].r ** 2) {
          splitAsteroid(asteroids[j], j);
          bullets.splice(i, 1); hit = true; break;
        }
      }
      if (hit) continue;
      // bullet vs ufo
      for (let j = ufos.length - 1; j >= 0; j--) {
        if (dist2(b, ufos[j]) < ufos[j].r ** 2) {
          addScore(ufos[j].big ? 200 : 500);
          burst(ufos[j].x, ufos[j].y, '#39ff14', 22, 4);
          Sound.sfx('bangMedium');
          if (Math.random() < 0.5) powerups.push(makePowerup(ufos[j].x, ufos[j].y));
          ufos.splice(j, 1); bullets.splice(i, 1); break;
        }
      }
    }

    // ----- ship vs asteroid -----
    if (ship.alive) {
      for (let j = 0; j < asteroids.length; j++) {
        if (dist2(ship, asteroids[j]) < (ship.r + asteroids[j].r * 0.8) ** 2) {
          if (shieldTimer > 0 || ship.invuln > 0) {
            if (shieldTimer > 0) { splitAsteroid(asteroids[j], j); shieldTimer = Math.max(0, shieldTimer - 120); }
          } else { killShip(); }
          break;
        }
      }
      // ship vs ufo & ufo bullets
      for (let j = 0; j < ufos.length; j++)
        if (dist2(ship, ufos[j]) < (ship.r + ufos[j].r) ** 2) { killShip(); break; }
      for (let j = ufoBullets.length - 1; j >= 0; j--)
        if (ship.alive && dist2(ship, ufoBullets[j]) < (ship.r + 3) ** 2) {
          if (shieldTimer <= 0 && ship.invuln <= 0) killShip();
          ufoBullets.splice(j, 1);
        }
    }

    // ----- UFO spawning -----
    const L = LEVELS[level];
    if (L.ufo > 0 && ufos.length < 2) {
      if (--ufoSpawnTimer <= 0) {
        if (Math.random() < L.ufo) { ufos.push(makeUFO(L.ufoSpeed)); Sound.sfx('ufo'); }
        ufoSpawnTimer = rand(300, 600);
      }
    }

    // ----- level clear -----
    if (asteroids.length === 0 && ufos.length === 0) nextLevel();
  }

  function updateBullets() {
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx; b.y += b.vy; wrap(b);
      if (--b.life <= 0) bullets.splice(i, 1);
    }
    for (let i = ufoBullets.length - 1; i >= 0; i--) {
      const b = ufoBullets[i];
      b.x += b.vx; b.y += b.vy; wrap(b);
      if (--b.life <= 0) ufoBullets.splice(i, 1);
    }
  }

  function updateAsteroids() {
    for (const a of asteroids) { a.x += a.vx; a.y += a.vy; a.a += a.va; wrap(a); }
  }

  function updateUFOs() {
    const L = LEVELS[level];
    for (let i = ufos.length - 1; i >= 0; i--) {
      const u = ufos[i];
      u.zig += 0.05;
      u.x += u.vx;
      u.y += Math.sin(u.zig) * 1.4;
      if (u.x < -50 || u.x > W + 50) { ufos.splice(i, 1); continue; }
      if (--u.fireTimer <= 0 && ship && ship.alive) {
        u.fireTimer = rand(50, 110);
        let ang;
        if (u.big) ang = rand(0, TAU); // big = dumb
        else ang = Math.atan2(ship.y - u.y, ship.x - u.x) + rand(-0.2, 0.2);
        const s = 3.4 + level * 0.06;
        ufoBullets.push({ x: u.x, y: u.y, vx: Math.cos(ang) * s, vy: Math.sin(ang) * s, life: 110, r: 3 });
        Sound.sfx('ufo');
      }
    }
  }

  function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy; p.vx *= 0.97; p.vy *= 0.97;
      if (--p.life <= 0) particles.splice(i, 1);
    }
  }

  // ---------- Render ----------
  function draw() {
    ctx.fillStyle = 'rgba(6,1,15,0.42)'; // motion-trail fade
    ctx.fillRect(0, 0, W, H);

    drawStars();

    if (state === State.TITLE) { drawTitleField(); return; }

    drawParticles();
    drawPowerups();
    drawAsteroids();
    drawUFOs();
    drawBullets();
    if ((state === State.PLAY || state === State.BANNER || state === State.PAUSE) && ship && ship.alive)
      drawShip();
    drawHUD();
  }

  function drawStars() {
    for (const s of stars) {
      // gentle parallax drift
      s.x -= 0.05 * s.z;
      if (s.x < 0) s.x += W;
      ctx.globalAlpha = 0.4 + 0.5 * (s.z / 1.6);
      ctx.fillStyle = s.c;
      ctx.fillRect(s.x, s.y, s.z, s.z);
    }
    ctx.globalAlpha = 1;
  }

  function drawTitleField() {
    // floating demo asteroids behind the title
    if (!asteroids || asteroids.length === 0) { asteroids = []; ufos = []; particles = []; bullets = []; spawnAsteroids(5, 3, 0.5); }
    updateAsteroids(); drawAsteroids();
    document.getElementById('title-hiscore').textContent = String(hiscore).padStart(6, '0');
  }

  function neonStroke(color, width = 2, blur = 12) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
  }

  function drawShip() {
    const s = ship;
    if (s.invuln > 0 && Math.floor(frame / 4) % 2 === 0) { /* blink */ }
    else {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.a);
      neonStroke('#00f0ff', 2.2, 14);
      ctx.beginPath();
      ctx.moveTo(s.r, 0);
      ctx.lineTo(-s.r * 0.8, -s.r * 0.7);
      ctx.lineTo(-s.r * 0.5, 0);
      ctx.lineTo(-s.r * 0.8, s.r * 0.7);
      ctx.closePath();
      ctx.stroke();
      // thrust flame
      if (s.thrusting && Math.floor(frame / 2) % 2 === 0) {
        neonStroke('#ff5e00', 2, 12);
        ctx.beginPath();
        ctx.moveTo(-s.r * 0.5, 0);
        ctx.lineTo(-s.r * 1.4, 0);
        ctx.stroke();
      }
      ctx.restore();
    }
    // shield
    if (shieldTimer > 0) {
      ctx.save();
      const a = shieldTimer < 120 ? (Math.floor(frame / 4) % 2 ? 0.25 : 0.6) : 0.55;
      ctx.globalAlpha = a;
      neonStroke('#39ff14', 2, 16);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r + 8 + Math.sin(frame * 0.2) * 2, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  function drawAsteroids() {
    const color = LEVELS[level] ? LEVELS[level].color : '#00f0ff';
    neonStroke(color, 2, 10);
    for (const a of asteroids) {
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.a);
      ctx.beginPath();
      for (let i = 0; i <= a.n; i++) {
        const ang = (i % a.n) / a.n * TAU;
        const rr = a.r * a.verts[i % a.n];
        const x = Math.cos(ang) * rr, y = Math.sin(ang) * rr;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  function drawUFOs() {
    for (const u of ufos) {
      ctx.save();
      ctx.translate(u.x, u.y);
      neonStroke('#39ff14', 2, 14);
      const r = u.r;
      ctx.beginPath();
      ctx.moveTo(-r, 0); ctx.lineTo(-r * 0.5, -r * 0.5);
      ctx.lineTo(r * 0.5, -r * 0.5); ctx.lineTo(r, 0);
      ctx.lineTo(r * 0.5, r * 0.4); ctx.lineTo(-r * 0.5, r * 0.4);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, -r * 0.5);
      ctx.lineTo(-r * 0.25, -r); ctx.lineTo(r * 0.25, -r); ctx.lineTo(r * 0.5, -r * 0.5);
      ctx.stroke();
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  function drawBullets() {
    neonStroke('#fff200', 2, 12);
    ctx.fillStyle = '#fff200';
    for (const b of bullets) {
      ctx.beginPath(); ctx.arc(b.x, b.y, 2.4, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#ff2bd6'; ctx.shadowColor = '#ff2bd6';
    for (const b of ufoBullets) {
      ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, TAU); ctx.fill();
    }
    ctx.shadowBlur = 0;
  }

  function drawPowerups() {
    const colors = { spread: '#ff2bd6', rapid: '#fff200', shield: '#39ff14', life: '#00f0ff' };
    const labels = { spread: 'S', rapid: 'R', shield: '◇', life: '♥' };
    for (const p of powerups) {
      const c = colors[p.type];
      const pulse = 1 + Math.sin(p.pulse) * 0.18;
      const fade = p.life < 120 && Math.floor(frame / 5) % 2 === 0 ? 0.3 : 1;
      ctx.save();
      ctx.globalAlpha = fade;
      neonStroke(c, 2, 14);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * pulse, 0, TAU); ctx.stroke();
      ctx.fillStyle = c; ctx.font = '12px "Press Start 2P", monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(labels[p.type], p.x, p.y + 1);
      ctx.restore();
    }
    ctx.shadowBlur = 0;
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color; ctx.shadowBlur = 8;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  }

  function drawHUD() {
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '14px "Press Start 2P", monospace';
    // score
    ctx.fillStyle = '#00f0ff'; ctx.shadowColor = '#00f0ff'; ctx.shadowBlur = 8;
    ctx.fillText(String(score).padStart(6, '0'), 16, 14);
    // hiscore center
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff2bd6'; ctx.shadowColor = '#ff2bd6';
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillText('HI ' + String(Math.max(hiscore, score)).padStart(6, '0'), W / 2, 16);
    // level
    ctx.fillStyle = '#fff200'; ctx.shadowColor = '#fff200';
    ctx.fillText('LV ' + (level + 1) + (newGamePlus ? '+' + newGamePlus : ''), W / 2, 34);

    // lives (ship icons)
    ctx.shadowBlur = 10; ctx.shadowColor = '#00f0ff';
    ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 2;
    for (let i = 0; i < lives; i++) {
      const x = W - 26 - i * 26, y = 26;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(9, 0); ctx.lineTo(-7, -6); ctx.lineTo(-4, 0); ctx.lineTo(-7, 6);
      ctx.closePath(); ctx.stroke(); ctx.restore();
    }

    // weapon / shield timers bar
    ctx.textAlign = 'left';
    ctx.font = '9px "Press Start 2P", monospace';
    let bx = 16, by = H - 22;
    if (weaponLevel > 1) {
      ctx.fillStyle = weaponLevel >= 3 ? '#ff2bd6' : '#fff200';
      ctx.shadowColor = ctx.fillStyle;
      ctx.fillText((weaponLevel >= 3 ? 'SPREAD' : 'RAPID') + ' ' + Math.ceil(weaponTimer / 60), bx, by);
      bx += 150;
    }
    if (shieldTimer > 0) {
      ctx.fillStyle = '#39ff14'; ctx.shadowColor = '#39ff14';
      ctx.fillText('SHIELD ' + Math.ceil(shieldTimer / 60), bx, by);
    }

    // transient message
    if (msgTimer > 0) {
      ctx.textAlign = 'center';
      ctx.font = '18px "Press Start 2P", monospace';
      ctx.fillStyle = '#39ff14'; ctx.shadowColor = '#39ff14'; ctx.shadowBlur = 16;
      ctx.globalAlpha = Math.min(1, msgTimer / 20);
      ctx.fillText(msg, W / 2, H / 2 - 60);
      ctx.globalAlpha = 1;
    }

    ctx.shadowBlur = 0;
  }

  // ---------- Loop ----------
  function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
  }

  // ---------- Boot ----------
  document.getElementById('title-hiscore').textContent = String(hiscore).padStart(6, '0');
  asteroids = []; bullets = []; ufos = []; ufoBullets = []; particles = []; powerups = [];
  makeStars();
  setupTouch();
  show('title-screen');
  loop();
})();
