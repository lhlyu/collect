const button = document.querySelector('button');
const stage = document.querySelector('main');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x) => Math.max(0, Math.min(1, x));
const mix = (a, b, t) => a + (b - a) * t;
function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// Keep the same craters and constellations on each visit.
let seed = 9128;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const moon = createMoon(document.querySelector('.moon'), random);
const sky = createSky(document.querySelector('.sky'), random);
const rgb = (a, b, t, alpha = 1) =>
  'rgba(' + a.map((v, i) => Math.round(mix(v, b[i], t))).join(',') + ',' + alpha + ')';
const css = (key, value) => button.style.setProperty('--' + key, value);
const day = { p: 0, dusk: 0, halo: 0, stars: 0, flash: 0, ember: 0 };
const night = { p: 1, dusk: 1, halo: 0.49, stars: 1, flash: 0, ember: 0 };
let dark = false;
try {
  dark = localStorage.getItem('eclipse-theme') === 'dark';
} catch {}
let current = dark ? night : day;
let frame,
  drag,
  bounds,
  suppressClick = false;
let lastMoon = '',
  lastSky = '';

function paintTrack(state) {
  const { p, dusk: d, ember } = state;
  const light = 1 - smooth(0.52, 1, d);
  const glow = (1 - smooth(0.86, 1, p)) * (1 - 0.52 * d);
  const ambient =
    d < 0.55
      ? rgb([225, 225, 226], [112, 124, 154], d / 0.55)
      : rgb([112, 124, 154], [16, 17, 22], (d - 0.55) / 0.45);
  const warm = rgb([242, 193, 132], [255, 125, 46], d, 0.49 * glow);
  const center = rgb([255, 255, 248], [255, 137, 60], d, glow);
  const reach = bounds.width;
  const x = bounds.left + reach * 0.7682;
  const y = bounds.top + bounds.height / 2;
  stage.style.setProperty(
    '--sky',
    'radial-gradient(circle ' +
      reach * (0.93 - 0.39 * d) +
      'px at ' +
      x +
      'px ' +
      y +
      'px,' +
      center +
      ' 15%, ' +
      rgb([251, 245, 236], [248, 132, 67], d, (0.84 - 0.24 * d) * glow) +
      ' 46%, transparent),' +
      'radial-gradient(ellipse 90% 58%,transparent 29%,' +
      rgb([245, 236, 227], [18, 18, 23], d, 0.6) +
      '),' +
      ambient,
  );

  css(
    'trough',
    'linear-gradient(102deg,' +
      rgb([0, 0, 10], [0, 0, 5], d, 0.036 + d * 0.25) +
      ' 28%, ' +
      rgb([255, 240, 222], [0, 0, 5], d, 0.24) +
      ' 73%, transparent)',
  );
  css('shade', rgb([35, 32, 34], [0, 0, 0], d, 0.32));
  css('shine', rgb([255, 255, 255], [40, 41, 50], d, 0.63 - 0.37 * d));
  css('edge', rgb([255, 255, 255], [16, 17, 22], d, 0.55 * (1 - d)));
  css('core', rgb([253, 253, 241], [179, 73, 23], ember));
  css('gold', rgb([253, 253, 223], [178, 76, 29], ember));
  css('rim', rgb([255, 248, 165], [139, 58, 19], ember));
  css('lip', rgb([255, 215, 107], [112, 45, 19], ember));
  css('bloom', warm);
  css('sunlight', light);
  css('roll', 7 + p * 127.2 + '%');
  css('shadow', rgb([112, 74, 39], [0, 0, 0], d, 0.21 * (1 - d)));
  css('contact', rgb([88, 48, 6], [0, 0, 0], d, 0.09 * (1 - d)));
  css('glint', 44.6 + p * 53.07 + '%');
}

function render(state, returning = false) {
  const { p, dusk: d, halo, stars } = state;
  if (state.p !== current.p || d !== current.dusk || state.ember !== current.ember || !lastSky) {
    paintTrack(state);
  }
  current = state;
  css('halo', halo);
  css('flash', state.flash);
  const moonKey = [p, d, halo].join();
  if (moonKey !== lastMoon) {
    moon(p, d, halo);
    lastMoon = moonKey;
  }
  const skyKey = [stars, returning].join();
  if (skyKey !== lastSky) {
    sky.draw(stars, returning);
    lastSky = skyKey;
  }
}

// One uninterrupted slide in either direction. The sky settles independently.
const slideMs = 720;
const eclipseMs = 1740;
const dawnMs = 1220;

function eclipse(t) {
  return {
    p: smooth(0, slideMs, t),
    ember: 0,
    dusk: smooth(170, slideMs, t),
    stars: clamp((t - 320) / (eclipseMs - 320)),
    halo: smooth(560, slideMs, t) - 0.51 * smooth(900, eclipseMs, t),
    flash: smooth(490, 625, t) - smooth(625, 760, t),
  };
}
function dawn(t) {
  return {
    p: 1 - smooth(0, slideMs, t),
    ember: 1 - smooth(0, 590, t),
    dusk: 1 - smooth(55, 820, t),
    stars: 1 - clamp(t / dawnMs),
    halo: 0.49 * (1 - smooth(0, 140, t)),
    flash: 0,
  };
}

function announce() {
  button.setAttribute('aria-checked', String(dark));
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

function toggle(toDark, settle = false) {
  const from = current;
  const to = toDark ? night : day;
  const interrupted = !!frame || settle;
  cancelAnimationFrame(frame);
  dark = toDark;
  announce();
  try {
    localStorage.setItem('eclipse-theme', document.documentElement.dataset.theme);
  } catch {}
  const duration = interrupted
    ? 260 + 680 * Math.max(Math.abs(to.p - from.p), Math.abs(to.stars - from.stars))
    : dark
      ? eclipseMs
      : dawnMs;
  const start = performance.now();
  function step(now) {
    const t = Math.max(0, now - start);
    if (t >= duration || reduced.matches) {
      frame = 0;
      render(to);
      return;
    }
    if (interrupted) {
      const state = {};
      for (const k in to)
        state[k] = mix(from[k], to[k], smooth(0, k === 'stars' ? duration : duration * 0.7, t));
      render(state, !dark);
    } else {
      render(dark ? eclipse(t) : dawn(t), !dark);
    }
    frame = requestAnimationFrame(step);
  }
  step(start);
}

button.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !e.isPrimary) return;
  suppressClick = false;
  drag = { id: e.pointerId, x: e.clientX, moved: false, span: button.offsetWidth * 0.5307 };
  button.setPointerCapture(e.pointerId);
});
button.addEventListener('pointermove', (e) => {
  if (drag?.id !== e.pointerId) return;
  const dx = e.clientX - drag.x;
  if (!drag.moved && Math.abs(dx) < 5) return;
  if (!drag.moved) {
    drag.moved = true;
    drag.p = current.p;
    cancelAnimationFrame(frame);
    frame = 0;
  }
  const p = clamp(drag.p + dx / drag.span);
  render(
    {
      p,
      dusk: smooth(0.32, 1, p),
      halo: 0.49 * smooth(0.91, 1, p),
      stars: reduced.matches ? Math.round(p) : smooth(0.4, 1, p),
      flash: 0,
      ember: dark ? smooth(0.2, 0.84, p) : 0,
    },
    dark,
  );
});
function release(e) {
  if (drag?.id !== e.pointerId) return;
  suppressClick = drag.moved;
  if (drag.moved) toggle(e.type === 'pointercancel' ? dark : current.p > 0.5, true);
  drag = null;
}
button.addEventListener('pointerup', release);
button.addEventListener('pointercancel', release);
button.addEventListener('click', (e) => {
  if (!suppressClick || !e.detail) toggle(!dark);
  suppressClick = false;
});
function resize() {
  bounds = button.getBoundingClientRect();
  sky.resize(bounds);
  lastSky = '';
  render(current, !!frame && !dark);
}
window.addEventListener('resize', resize);
announce();
resize();
