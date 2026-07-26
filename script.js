(function () {
  'use strict';

  const canvas = document.getElementById('trails');
  const ctx = canvas.getContext('2d', { alpha: false });

  let dpr = window.devicePixelRatio || 1;
  let w = window.innerWidth;
  let h = window.innerHeight;

  function resize() {
    dpr = window.devicePixelRatio || 1;
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // After a resize the backing store is cleared by the browser;
    // paint a black background so the fade math behaves the same.
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });

  // Particles: { x, y, vx, vy, r, life, decay, xSeed }
  const particles = [];
  let globalHue = 0;

  // Pointer state. We only spawn bursts once per frame from the latest position,
  // so a flood of pointermove events can never blow up the particle array.
  let pointerActive = false;
  let pointerX = 0;
  let pointerY = 0;
  let lastSpawnX = -9999;
  let lastSpawnY = -9999;

  const BURST_MIN = 7;
  const BURST_MAX = 11;
  const MAX_PARTICLES = 900;    // hard cap on the particle pool
  const SPAWN_MIN_DIST = 2;     // px the pointer must travel before another burst
  const FADE_ALPHA = 0.07;      // exponential fade per frame
  const HUE_STEP = 1.6;         // global hue increment per frame
  const HUE_X_GAIN = 0.35;      // horizontal hue offset multiplier

  function spawnBurst(x, y) {
    const count = BURST_MIN + Math.floor(Math.random() * (BURST_MAX - BURST_MIN + 1));
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 1.8 + 0.4;
      particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.2,
        r: Math.random() * 2.4 + 1.4,
        life: 1.0,
        decay: Math.random() * 0.018 + 0.010,
        xSeed: x
      });
    }
  }

  // Pointer Events cover mouse, pen and touch in one listener.
  // We just record the latest position; the per-frame loop decides when to spawn.
  window.addEventListener('pointermove', function (e) {
    pointerX = e.clientX;
    pointerY = e.clientY;
    pointerActive = true;
  }, { passive: true });

  // Hide the custom cursor when the pointer leaves the window.
  window.addEventListener('pointerleave', function () {
    pointerActive = false;
  }, { passive: true });
  window.addEventListener('pointerout', function (e) {
    if (!e.relatedTarget) pointerActive = false;
  }, { passive: true });

  // A tap or click still spawns a burst directly so it feels responsive.
  window.addEventListener('pointerdown', function (e) {
    pointerX = e.clientX;
    pointerY = e.clientY;
    pointerActive = true;
    spawnBurst(pointerX, pointerY);
    lastSpawnX = pointerX;
    lastSpawnY = pointerY;
  }, { passive: true });

  function tick() {
    // Exponential fade: semi-transparent black wash on top of the previous frame.
    ctx.fillStyle = 'rgba(0, 0, 0, ' + FADE_ALPHA + ')';
    ctx.fillRect(0, 0, w, h);

    globalHue = (globalHue + HUE_STEP) % 360;

    // Spawn at most one burst per frame, only if the pointer actually moved.
    if (pointerActive) {
      const dx = pointerX - lastSpawnX;
      const dy = pointerY - lastSpawnY;
      if (dx * dx + dy * dy >= SPAWN_MIN_DIST * SPAWN_MIN_DIST) {
        spawnBurst(pointerX, pointerY);
        lastSpawnX = pointerX;
        lastSpawnY = pointerY;
      }
    }

    // Iterate backwards so splice is safe.
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];

      // Integrate motion with mild drag and a whisper of gravity.
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.965;
      p.vy = p.vy * 0.965 + 0.015;
      p.r *= 0.987;
      p.life -= p.decay;

      if (p.life <= 0 || p.r < 0.25) {
        particles.splice(i, 1);
        continue;
      }

      // Hue: global cycle plus a per-particle offset based on its origin x,
      // so neighbouring particles read as a smooth rainbow gradient.
      const hue = (globalHue + p.xSeed * HUE_X_GAIN) % 360;
      const alpha = Math.max(0, Math.min(1, p.life)) * 0.9;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'hsla(' + hue + ', 95%, 62%, ' + alpha.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Enforce the hard cap by dropping the oldest particles first.
    if (particles.length > MAX_PARTICLES) {
      particles.splice(0, particles.length - MAX_PARTICLES);
    }

    // Custom cursor: CSS hides the native pointer, so we draw one here.
    if (pointerActive) {
      const hue = (globalHue + pointerX * HUE_X_GAIN) % 360;

      // Outer additive glow that matches the trail palette.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createRadialGradient(pointerX, pointerY, 0, pointerX, pointerY, 18);
      grad.addColorStop(0, 'hsla(' + hue + ', 100%, 70%, 0.55)');
      grad.addColorStop(1, 'hsla(' + hue + ', 100%, 70%, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pointerX, pointerY, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Crisp white ring so the cursor stays visible over bright trails.
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pointerX, pointerY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'hsla(' + hue + ', 100%, 70%, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pointerX, pointerY, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    requestAnimationFrame(tick);
  }

  // Kick things off with a deep black frame so the very first fade is correct.
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  requestAnimationFrame(tick);
})();