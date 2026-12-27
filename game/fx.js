// Sparks, ripples and confetti. Purely decorative: the game works without it.
(function () {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  canvas.id = 'fx';
  document.body.appendChild(canvas);
  const c = canvas.getContext('2d');
  let bits = [], running = false;

  function size() {
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * scale;
    canvas.height = innerHeight * scale;
    c.setTransform(scale, 0, 0, scale, 0, 0);
  }
  addEventListener('resize', size);
  size();

  function frame() {
    c.clearRect(0, 0, innerWidth, innerHeight);
    bits = bits.filter(b => (b.life -= 1 / 60) > 0);
    for (const b of bits) {
      c.globalAlpha = Math.min(1, b.life * 2);
      c.strokeStyle = c.fillStyle = b.color;
      if (b.ring) {
        b.r += 4;
        c.lineWidth = 3;
        c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.stroke();
      } else {
        b.vy += b.gravity; b.x += b.vx; b.y += b.vy; b.angle += b.spin;
        c.save(); c.translate(b.x, b.y); c.rotate(b.angle);
        c.fillRect(-b.r / 2, -b.r / 4, b.r, b.r / 2);
        c.restore();
      }
    }
    c.globalAlpha = 1;
    running = bits.length > 0;
    if (running) requestAnimationFrame(frame);
    else c.clearRect(0, 0, innerWidth, innerHeight);
  }
  function add(list) {
    if (calm) return;
    bits.push(...list);
    if (bits.length > 400) bits.splice(0, bits.length - 400);
    if (!running) { running = true; requestAnimationFrame(frame); }
  }
  const centre = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; };
  const pick = list => list[Math.floor(Math.random() * list.length)];

  window.FX = {
    ripple(el) {
      const [x, y, r] = centre(el);
      add([{ ring: true, x, y, r: r * 0.9, life: 0.35, color: '#ffe6a3' }]);
    },
    burst(el, colors, count = 28) {
      const [x, y] = centre(el);
      add(Array.from({ length: count }, () => {
        const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 6;
        return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, gravity: 0.22, angle: a, spin: 0.2, r: 8 + Math.random() * 6, life: 0.5 + Math.random() * 0.4, color: pick(colors) };
      }));
    },
    confetti() {
      add(Array.from({ length: 160 }, () => ({
        x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * 0.5, vx: Math.random() * 2 - 1, vy: 2 + Math.random() * 3,
        gravity: 0.03, angle: Math.random() * 6, spin: Math.random() * 0.3 - 0.15, r: 9 + Math.random() * 8, life: 2.6 + Math.random(),
        color: pick(['#ffb347', '#ff6b5e', '#5cf08a', '#7ec8ff', '#ffe6a3']),
      })));
    },
    // Restart a CSS animation on an element.
    play(el, name) {
      el.classList.remove(name);
      void el.offsetWidth;
      el.classList.add(name);
    },
  };
})();
