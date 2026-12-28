// Each particle follows a continuous path from the solar limb to its own star.
function createSky(canvas, random) {
  const ctx = canvas.getContext('2d');
  const tau = 2 * Math.PI;
  const stars = [];
  let visibleCount = 0;
  let width, height, unit, scale;
  const cx = 243.25;

  function resize(bounds) {
    unit = bounds.width / 907;
    width = innerWidth + Math.abs(bounds.left * 2 + bounds.width - innerWidth) + 2;
    height = innerHeight + Math.abs(bounds.top * 2 + bounds.height - innerHeight) + 2;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    const ratio = Math.min(devicePixelRatio, 2, 2200 / Math.max(width, height));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    scale = ratio * unit;
    const distance = Math.hypot(width / (2 * unit) + cx, height / (2 * unit));
    const count = Math.min(5800, Math.floor((distance * distance) / 445));
    while (stars.length < count) {
      const a = random() * tau;
      stars.push({
        angle: a + 0.087 * Math.sin(7 * a),
        orbit: random() * 0.6 + 0.67,
        radius: Math.sqrt(190 ** 2 + stars.length * 445),
        delay: random() * 0.077 + 0.031 * (1 - Math.cos(a)),
        brightness: random(),
        tint: random(),
        thickness: 1.1 + random() * 2.7,
      });
    }
    // Truncate the visible range without reseeding when the window grows again.
    visibleCount = count;
  }

  // Reuse soft-edged comet sprites instead of blurring thousands of paths per frame.
  const shades = [
    '#ffcd80',
    '#ff9756',
    '#ff6252',
    '#fa4977',
    '#e568b1',
    '#ac77ea',
    '#888cff',
    '#a4c7ff',
  ];
  const streaks = shades.map((color) => {
    const sprite = document.createElement('canvas');
    sprite.width = 96;
    sprite.height = 16;
    const g = sprite.getContext('2d');
    const fade = g.createLinearGradient(0, 0, 96, 0);
    fade.addColorStop(0, color + '00');
    fade.addColorStop(0.7, color);
    fade.addColorStop(0.9, color);
    fade.addColorStop(1, color + '00');
    g.fillStyle = fade;
    g.fillRect(0, 0, 96, 16);
    g.globalCompositeOperation = 'destination-in';
    const falloff = g.createLinearGradient(0, 0, 0, 16);
    falloff.addColorStop(0, 'transparent');
    falloff.addColorStop(0.5, '#000');
    falloff.addColorStop(1, 'transparent');
    g.fillStyle = falloff;
    g.fillRect(0, 0, 96, 16);
    return sprite;
  });

  const lights = ['#abccff', '#ffddb1'].map((color) => {
    const star = document.createElement('canvas');
    star.width = star.height = 96;
    const g = star.getContext('2d');
    const glow = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    for (const [t, c] of [
      [0, 'white'],
      [0.035, 'white'],
      [0.07, color + '55'],
      [0.18, color + '18'],
      [0.6, color + '06'],
      [1, color + '00'],
    ]) {
      glow.addColorStop(t, c);
    }
    g.fillStyle = glow;
    g.fillRect(0, 0, 96, 96);
    g.fillStyle = color + '13';
    g.fillRect(21, 47.5, 54, 1);
    g.fillRect(47.5, 28, 1, 40);
    return star;
  });

  function draw(progress, returning) {
    const w = width / unit,
      h = height / unit;
    const ox = canvas.width / 2,
      oy = canvas.height / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    ctx.clearRect(-w / 2, -h / 2, w, h);
    if (progress <= 0) return;
    const rest = smooth(0.67, 1, progress);
    const cool = smooth(0.1, 0.8, progress);
    const settled = smooth(0.48, 0.97, progress);
    ctx.globalCompositeOperation = returning ? 'source-over' : 'lighter';
    for (let i = 0; i < visibleCount; i++) {
      const { angle, radius, orbit, delay, tint, thickness, brightness } = stars[i];
      const age = (progress - delay) / (1 - delay);
      if (age <= 0) continue;
      const expand = 1 - (1 - age) ** 2.6;
      const r = 170 + (radius - 170) * expand;
      const theta = angle - orbit * (5.1 * age - 2.55 * age * age);
      const cos = Math.cos(theta),
        sin = Math.sin(theta);
      const x = cx + cos * r,
        y = sin * r;
      if (Math.abs(x) > w / 2 + 80 || Math.abs(y) > h / 2 + 80) continue;
      const dx = Math.max(0, Math.abs(x) - cx);
      const inside = dx * dx + y * y < 216 * 216;
      const visible = (1 - settled * (brightness < 0.57 ? 1 : 0)) * (1 - (inside ? rest : 0));
      if (visible <= 0) continue;
      if (rest < 1) {
        const radial = (radius - 170) * 2.6 * (1 - age) ** 1.6;
        const angular = r * orbit * 5.1 * (1 - age);
        const speed = Math.sqrt(radial * radial + angular * angular);
        const length = 3 + speed * 0.024 * (0.45 + brightness * 0.6) * (1 - rest);
        const color = Math.max(0, Math.min(7, Math.floor(cool * 6.9 + (tint - 0.5) * (1.8 + 4 * cool))));
        const breadth = thickness * (1.85 - cool * 0.52);
        // Align the sprite with its velocity in a single canvas transform.
        const vx = ((cos * radial + sin * angular) * scale) / speed;
        const vy = ((sin * radial - cos * angular) * scale) / speed;
        ctx.setTransform(vx, vy, -vy, vx, ox + scale * x, oy + scale * y);
        ctx.globalAlpha = visible * (1 - rest) * (0.64 + brightness * 0.36) * smooth(0, 0.026, age);
        ctx.drawImage(streaks[color], -length * 0.7, -breadth / 2, length, breadth);
      }
      if (rest > 0 && brightness > 0.57) {
        if (rest < 1) ctx.setTransform(scale, 0, 0, scale, ox, oy);
        ctx.globalAlpha = visible * rest * (brightness - 0.51) * 2;
        if (brightness > 0.983) {
          const diameter = 42 + tint * 38;
          ctx.drawImage(
            lights[tint < 0.35 ? 1 : 0],
            x - diameter / 2,
            y - diameter / 2,
            diameter,
            diameter,
          );
        } else {
          ctx.fillStyle = '#a3b2ca';
          ctx.globalAlpha *= 0.61;
          ctx.beginPath();
          ctx.arc(x, y, thickness * 0.42, 0, tau);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  return { resize, draw };
}
