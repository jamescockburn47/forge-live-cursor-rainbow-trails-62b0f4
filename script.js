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

  const BURST_MIN = 7;
  const BURST_MAX = 11;
  const FADE_ALPHA = 0.07;       // exponential fade per frame
  const HUE_STEP = 1.6;          // global hue increment per frame
  const HUE_X_GAIN = 0.35;       // horizontal hue offset multiplier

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
  window.addEventListener('pointermove', function (e) {
    spawnBurst(e.clientX, e.clientY);
  }, { passive: true });

  // A tap or click also paints a burst so stationary input still does something.
  window.addEventListener('pointerdown', function (e) {
    spawnBurst(e.clientX, e.clientY);
  }, { passive: true });

  function tick() {
    // Exponential fade: semi-transparent black wash on top of the previous frame.
    ctx.fillStyle = 'rgba(0, 0, 0, ' + FADE_ALPHA + ')';
    ctx.fillRect(0, 0, w, h);

    globalHue = (globalHue + HUE_STEP) % 360;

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

    requestAnimationFrame(tick);
  }

  // Kick things off with a deep black frame so the very first fade is correct.
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  requestAnimationFrame(tick);
})();