// A rotating sphere. Bake the terrain once in longitude / latitude coordinates.
function createMoon(canvas, random) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const image = ctx.createImageData(size, size);
  const pixels = image.data;
  const width = 2048,
    height = width / 2,
    scale = width / (2 * Math.PI);
  const terrain = new Float32Array(width * height);
  const slopeX = new Float32Array(terrain.length);
  const slopeY = new Float32Array(terrain.length);
  const ease = (t) => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;

  // Soft basalt patches and fine variations in the regolith.
  for (let n = 16; n <= 1024; n *= 2) {
    const field = Float32Array.from({ length: n * (n / 2 + 1) }, () => random() - 0.5);
    const weight = 43 * Math.pow(16 / n, 0.82);
    const step = width / n;
    const fraction = Array.from({ length: step }, (_, i) => ease(i / step));
    for (let y = 0; y < height; y++) {
      const row = Math.floor(y / step) * n;
      const v = fraction[y % step];
      for (let x = 0; x < width; x++) {
        const col = Math.floor(x / step);
        const a = row + col,
          b = row + ((col + 1) % n);
        terrain[y * width + x] +=
          weight *
          mix(mix(field[a], field[a + n], v), mix(field[b], field[b + n], v), fraction[x % step]);
      }
    }
  }

  function crater(lon, lat, radius) {
    const cx = width / 2 + lon * scale,
      cy = height / 2 + lat * scale;
    const aspect = Math.cos(lat);
    const r = radius * scale;
    const span = Math.ceil((1.4 * r) / aspect);
    for (let y = Math.floor(cy - r * 1.4); y < cy + r * 1.4; y++) {
      if (y < 0 || y >= height) continue;
      for (let x = Math.floor(cx - span); x <= cx + span; x++) {
        const u = ((x - cx) * aspect) / r,
          v = (y - cy) / r;
        const d = Math.hypot(u, v);
        if (d >= 1.4) continue;
        const i = y * width + ((x + width) % width);
        const rim = Math.exp(-22 * (d - 0.92) ** 2);
        const slope = 1.6 * Math.exp(-9 * (d - 0.63) ** 2) - 0.5 * Math.exp(-28 * (d - 1.05) ** 2);
        slopeX[i] += u * slope;
        slopeY[i] += v * slope;
        terrain[i] += 5 * rim - 10 * Math.max(0, 1 - d);
      }
    }
  }

  for (let i = 0; i < 280; i++) {
    crater(
      random() * Math.PI * 2 - Math.PI,
      Math.asin(random() * 1.96 - 0.98),
      0.011 + 0.053 * random() ** 4,
    );
  }
  // Landmark craters on the near side.
  for (const [x, y, r] of [
    [-0.51, 0.025, 0.082],
    [-0.27, 0.1, 0.047],
    [-0.05, 0.073, 0.029],
    [-0.27, 0.31, 0.027],
    [-0.3, 0.56, 0.077],
    [-0.06, 0.76, 0.115],
    [0.51, -0.33, 0.097],
    [0.37, -0.28, 0.041],
    [0.41, -0.21, 0.031],
    [0.45, -0.58, 0.036],
    [0.37, 0.15, 0.031],
    [0.58, 0.31, 0.04],
  ]) {
    crater(Math.asin(x / Math.sqrt(1 - y * y)), Math.asin(y), r);
  }

  // Cache the projection and the diffuse sky light for every visible surface point.
  const sphere = new Float32Array(size * size * 7);
  let count = 0;
  for (let row = 0; row < size; row++) {
    const y = ((row + 0.5) * 2) / size - 1;
    const line = Math.floor(height / 2 + Math.asin(y) * scale) * width;
    for (let col = 0; col < size; col++) {
      const x = ((col + 0.5) * 2) / size - 1;
      const z2 = 1 - x * x - y * y;
      if (z2 <= 0) continue;
      const z = Math.sqrt(z2);
      const light = 153 + 42 * z - 39 * y - 11 * x - 13 * y * y;
      const index = (row * size + col) * 4;
      pixels[index + 3] = 255;
      sphere[count++] = index;
      sphere[count++] = line;
      sphere[count++] = width / 2 + Math.atan2(x, z) * scale;
      sphere[count++] = x;
      sphere[count++] = z;
      sphere[count++] = light;
      sphere[count++] = (1 - z) ** 4;
    }
  }

  return function render(position, dusk, halo) {
    const shift = position * 2.42 * scale;
    const night = ease(Math.min(1, dusk * 1.07));
    const sky = 1 - 0.92 * night;
    const threshold = 0.4 + position * 0.95;
    const sun = 1 - ease(Math.max(0, (position - 0.79) / 0.21));
    const blue = 4 * dusk * (1 - dusk);
    for (let k = 0; k < count; k += 7) {
      const i = sphere[k],
        base = sphere[k + 1],
        u = sphere[k + 2] - shift;
      const x = sphere[k + 3],
        z = sphere[k + 4];
      const column = Math.floor(u);
      const a = base + (column & (width - 1));
      const b = base + ((column + 1) & (width - 1));
      const f = u - column;
      const rock = mix(terrain[a], terrain[b], f);
      const dx = mix(slopeX[a], slopeX[b], f);
      const dy = mix(slopeY[a], slopeY[b], f);
      const value = sphere[k + 5] + rock + (dy * 15 + dx * 7) * z;
      const rim = sphere[k + 6] * halo * 95;
      const baseLight = value * sky + rim - night * (x * 7 + dx * 3 - (sphere[k + 5] - 148) * 0.085);
      const edge = x - threshold * z - dx * 0.23 + rock * 0.001;
      const direct = ease(Math.min(1, Math.max(0, edge * 1.7 + 0.2))) * sun * (1 - night * 0.96);
      pixels[i] = baseLight - 14 * blue + direct * 135;
      pixels[i + 1] = baseLight - 7 * blue + direct * 109 + night;
      pixels[i + 2] = baseLight + 6 * blue + direct * 75 + 3 * (1 - direct) + 4 * night;
    }
    ctx.putImageData(image, 0, 0);
  };
}
