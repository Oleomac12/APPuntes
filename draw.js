// Dibujo de páginas. Todas las medidas van en puntos PDF (A4 = 595 x 842).
import * as db from './db.js';
export const A4 = [595, 842], LH = 1.3, FONT = 'Helvetica, Arial, sans-serif';
// Letras que trae el iPad. La primera es la de siempre; un texto sin `f` la usa.
export const FONTS = [['', 'Helvetica', FONT], ['avenir', 'Avenir', '"Avenir Next", Avenir, "Segoe UI", sans-serif'], ['futura', 'Futura', 'Futura, "Century Gothic", sans-serif'], ['georgia', 'Georgia', 'Georgia, serif'], ['palatino', 'Palatino', 'Palatino, "Palatino Linotype", serif'], ['times', 'Times', '"Times New Roman", Times, serif'],
  ['maquina', 'Máquina de escribir', '"American Typewriter", "Courier New", monospace'], ['codigo', 'Código', 'Menlo, Consolas, monospace'], ['tiza', 'Tiza', '"Chalkboard SE", "Comic Sans MS", cursive'], ['mano', 'A mano', 'Noteworthy, "Segoe Print", cursive']];
export const family = id => FONTS.find(f => f[0] === id)?.[2] || FONT;
export const GRID = 18, LINE = 24;
export const PAPERS = [['liso', 'Liso'], ['rayado', 'Rayado'], ['cuadricula', 'Cuadriculado'], ['puntos', 'Con puntos'], ['cornell', 'Cornell'], ['pentagrama', 'Pentagrama'], ['milimetrado', 'Milimetrado'], ['isometrico', 'Isométrico']];
export const TINTS = [['', 'Blanco'], ['#fdf6e3', 'Crema'], ['#eef5ec', 'Verde claro'], ['#eaf2fb', 'Azul claro']];

// Geometría del papel, común a la pantalla y al PDF exportado.
// `at` = dónde cae el origen del dibujo y cada cuánto se repite: hace falta en una pizarra recortada.
export function paperMarks(kind, w, h, at) {
  const lines = [], dots = [], g = at?.u || GRID, from = o => ((o || 0) % g + g) % g || g, gx = from(at?.x), gy = from(at?.y);
  if (kind === 'rayado') for (let y = LINE * 3; y < h - 20; y += LINE) lines.push([0, y, w, y]);
  if (kind === 'cuadricula') {
    for (let x = gx; x < w; x += g) lines.push([x, 0, x, h]);
    for (let y = gy; y < h; y += g) lines.push([0, y, w, y]);
  }
  if (kind === 'cornell') { // apuntes a la derecha, ideas a la izquierda y resumen abajo
    const x = Math.round(w * .28), b = h - 150;
    for (let y = LINE * 3; y < b - 6; y += LINE) lines.push([x, y, w, y]);
    for (const l of [[x, LINE * 2, x, b], [0, LINE * 2, w, LINE * 2], [0, b, w, b]]) lines.push([...l, 1.4]);
  }
  if (kind === 'pentagrama') for (let y = 60; y + 28 < h - 30; y += 70) for (let k = 0; k < 5; k++) lines.push([36, y + k * 7, w - 36, y + k * 7]);
  if (kind === 'milimetrado') { const u = 72 / 25.4; // un cuadrito es un milímetro
    for (let i = 1; i * u < w; i++) lines.push([i * u, 0, i * u, h, i % 10 ? i % 5 ? .25 : .5 : .9]);
    for (let i = 1; i * u < h; i++) lines.push([0, i * u, w, i * u, i % 10 ? i % 5 ? .25 : .5 : .9]);
  }
  if (kind === 'isometrico') { const u = 18, t = Math.tan(Math.PI / 6);
    for (let x = u; x < w; x += u) lines.push([x, 0, x, h]);
    for (let c = -w * t; c < h + w * t; c += 2 * u * t) { lines.push([0, c, w, c + w * t]); lines.push([0, c, w, c - w * t]); }
  }
  if (kind === 'puntos') for (let y = gy; y < h; y += g) for (let x = gx; x < w; x += g) dots.push([x, y]);
  return { lines, dots, g, gx, gy };
}
export const LINE_COLOR = '#cfd6e6', DOT_COLOR = '#aab3c8';

// Margen de abajo para el número de página: unos 2 cm sin dibujo del papel, y el número a 1,3 cm del borde
// (1,5 cm del lado), donde cualquier impresora llega. En puntos: 72 = 2,54 cm.
const FOOT = 56; export const NUM_X = 43, NUM_Y = 37; // el CSS de .page::before usa los mismos
export const footLine = (kind, h) => { const u = { cuadricula: GRID, milimetrado: 720 / 25.4 }[kind]; return u ? Math.floor((h - FOOT) / u) * u + .5 : h - FOOT; };
// ¿Se ve algo detrás de lo escrito, aparte del blanco?
export const hasPaper = p => !p.pdf && !!(p.tint || p.paper && p.paper !== 'liso');
export function drawPaper(c, page, foot) {
  c.fillStyle = page.tint || '#fff'; c.fillRect(0, 0, page.w, page.h); c.save();
  if (foot) { c.beginPath(); c.rect(0, 0, page.w, footLine(page.paper, page.h)); c.clip(); }
  const { lines, dots } = paperMarks(page.paper, page.w, page.h, page.at);
  c.strokeStyle = LINE_COLOR;
  for (const w of new Set(lines.map(l => l[4] || .6))) {
    c.lineWidth = w; c.beginPath();
    for (const [a, b, d, e, n] of lines) if ((n || .6) === w) { c.moveTo(a, b); c.lineTo(d, e); }
    c.stroke();
  }
  c.fillStyle = DOT_COLOR; c.beginPath();
  for (const [x, y] of dots) { c.moveTo(x + .9, y); c.arc(x, y, .9, 0, 7); }
  c.fill(); c.restore();
}

// Trazo: p = [x, y, presión, x, y, presión, ...]
// u:1 = grosor uniforme, sin presión. d:1 = discontinuo.
export const width = (s, pr) => s.hl || s.u ? s.w : s.w * (.45 + 1.1 * pr);
// Pluma y pincel: el grosor de cada punto se calcula al escribir y se guarda donde va la presión.
// Así el trazo guardado es uno normal y lo demás (goma, lazo, PDF) no cambia.
export const NIB = { fuente: 1.2, grafito: 1.15, pincel: 2 };
export function nib(s, p) {
  const n = p.length / 3, q = w => (w - .45) / 1.1; if (s.k !== 'fuente' && s.k !== 'pincel') return p;
  const o = [...p];
  if (s.k === 'fuente') for (let i = 0; i < n; i++) { // plumín plano a 45°: fino hacia arriba a la derecha, grueso hacia abajo
    const a = Math.max(0, i - 3) * 3, b = Math.min(n - 1, i + 3) * 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], l = Math.hypot(x, y);
    o[i * 3 + 2] = q(.28 + .95 * (l ? Math.abs(x + y) / l * .707 : .6) + .3 * (p[i * 3 + 2] - .5));
  } else {
    const d = [0]; for (let i = 1; i < n; i++) d.push(d[i - 1] + Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 1] - p[i * 3 - 2]));
    const all = d[n - 1], T = Math.max(.01, Math.min(s.w * 2.5, all / 3));
    for (let i = 0; i < n; i++) o[i * 3 + 2] = q((.14 + 1.3 * Math.max(0, p[i * 3 + 2]) ** 1.4) * (n < 2 ? 1 : .15 + .85 * Math.sqrt(Math.min(1, d[i] / T, (all - d[i]) / T))));
  }
  return o;
}
// Grano del lápiz: un azulejo que se repite, sujeto al papel.
const grains = new Map();
function grain(c, color) {
  let t = grains.get(color);
  if (!t) {
    const N = 128; t = document.createElement('canvas'); t.width = t.height = N; const g = t.getContext('2d'), d = g.createImageData(N, N), rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)); let r = 7;
    for (let i = 0; i < N * N; i++) { r = r * 16807 % 2147483647; const v = r / 2147483647; d.data.set([...rgb, v < .16 ? 40 : 130 + 110 * v], i * 4); }
    g.putImageData(d, 0, 0); if (grains.size > 30) grains.clear(); grains.set(color, t);
  }
  const f = c.createPattern(t, 'repeat'); f.setTransform(new DOMMatrix().scale(.45)); return f;
}
// Parte una curva en rectas cortas.
export function* bits([ax, ay, x, y, bx, by], step = 1.2) {
  const n = Math.ceil(Math.max(Math.hypot(x - ax, y - ay), Math.hypot(bx - x, by - y)) / step) || 1;
  for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; yield [u * u * ax + 2 * u * t * x + t * t * bx, u * u * ay + 2 * u * t * y + t * t * by]; }
}
// Un trazo es una sola figura rellena: un tramo que se ensancha o estrecha poco a poco entre cada dos puntos
// y un círculo en las puntas y en los giros. Pintar los tramos por separado dejaba una marca en cada vértice.
// Todas las piezas giran en el mismo sentido: así las zonas solapadas se suman y nunca se anulan (huecos en iPad).
// G = { quad(8 números), disc(x, y, r) }. Con area solo salen las piezas que la tocan.
export function shape(s, G, area) {
  if (s.d) { for (const p of dashes(s)) shape({ ...s, d: 0, l: 1, p }, G, area); return; }
  const p = s.l ? s.p : flat(s), n = p.length / 3, out = (x0, y0, x1, y1, r) => area && (Math.max(x0, x1) + r < area[0] || Math.min(x0, x1) - r > area[2] || Math.max(y0, y1) + r < area[1] || Math.min(y0, y1) - r > area[3]);
  let ax = p[0], ay = p[1], ar = width(s, p[2]) / 2, ux = 0, uy = 0;
  if (!out(ax, ay, ax, ay, ar + 1)) G.disc(ax, ay, ar);
  for (let i = 1; i < n; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], r = width(s, p[i * 3 + 2]) / 2, dx = x - ax, dy = y - ay, l = Math.hypot(dx, dy);
    if (!l) { if (r > ar) { ar = r; G.disc(x, y, r); } continue; }
    const vx = dx / l, vy = dy / l;
    if (i > 1) { // en un giro, un círculo; si va casi recto, basta con solapar un poco los tramos para que no asome una costura
      if (ar * Math.hypot(vx - ux, vy - uy) <= .03) { ax -= vx * .3; ay -= vy * .3; }
      else if (!out(ax, ay, ax, ay, ar + 1)) G.disc(ax, ay, ar);
    }
    if (!out(ax, ay, x, y, Math.max(ar, r) + 1)) G.quad(ax + vy * ar, ay - vx * ar, x + vy * r, y - vx * r, x - vy * r, y + vx * r, ax - vy * ar, ay + vx * ar);
    ax = x; ay = y; ar = r; ux = vx; uy = vy;
  }
  if (n > 1 && !out(ax, ay, ax, ay, ar + 1)) G.disc(ax, ay, ar);
}
// Trozos de un trazo discontinuo.
function dashes(s) {
  const p = s.l ? s.p : flat(s), on = Math.max(5, s.w * 2.4), off = Math.max(5, s.w * 2.8), out = []; let run = [p[0], p[1], p[2]], left = on, ink = true;
  for (let i = 3; i < p.length; i += 3) {
    let [x, y, q] = p.slice(i - 3, i); const X = p[i], Y = p[i + 1], Q = p[i + 2]; let l = Math.hypot(X - x, Y - y);
    while (l > left) { const t = left / l; x += (X - x) * t; y += (Y - y) * t; q += (Q - q) * t; l -= left; if (ink) { run.push(x, y, q); out.push(run); } run = [x, y, q]; ink = !ink; left = ink ? on : off; }
    left -= l; if (ink) run.push(X, Y, Q);
  }
  if (ink && run.length > 2) out.push(run);
  return out;
}
// Lo ya escrito guarda su figura hecha y así repintar al mover o acercar la página es más rápido (`forget` la suelta con la página).
const figs = new WeakMap();
const trace = (c, s, area) => shape(s, { quad(a, b, d, e, f, g, h, i) { c.moveTo(a, b); c.lineTo(d, e); c.lineTo(f, g); c.lineTo(h, i); c.closePath(); }, disc(x, y, r) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 2 * Math.PI); c.closePath(); } }, area);
export const forget = items => { for (const i of items) figs.delete(i); };
function fillStroke(c, s, area, solid) {
  if (solid || s.p.length > 3000) { c.beginPath(); trace(c, s, area); return c.fill(); } // el que se está escribiendo cambia a cada instante
  let f = figs.get(s);
  if (!f) { let a = 1e9, b = 1e9, d = -1e9, e = -1e9; for (let i = 0; i < s.p.length; i += 3) { a = Math.min(a, s.p[i]); d = Math.max(d, s.p[i]); b = Math.min(b, s.p[i + 1]); e = Math.max(e, s.p[i + 1]); } const w = s.w * 2 + 1; f = { box: [a - w, b - w, d + w, e + w] }; figs.set(s, f); }
  const o = f.box; if (area && (o[0] < area[0] || o[1] < area[1] || o[2] > area[2] || o[3] > area[3])) { c.beginPath(); trace(c, s, area); return c.fill(); } // solo se ve un trozo
  if (!f.path) trace(f.path = new Path2D(), s); c.fill(f.path);
}
// Quita los puntos que no cambian el dibujo (menos de 0,015 puntos de desvío, invisible aun con
// el zoom máximo). Un trazo pasa de cientos de puntos a unos pocos: menos que pintar y que guardar.
export function simplify(p, tol = .015, tp = .02) {
  const n = p.length / 3; if (n < 3) return p;
  const on = new Uint8Array(n), todo = [[0, n - 1]]; on[0] = on[n - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop(), ax = p[a * 3], ay = p[a * 3 + 1], ap = p[a * 3 + 2], dx = p[b * 3] - ax, dy = p[b * 3 + 1] - ay, dp = p[b * 3 + 2] - ap, l = dx * dx + dy * dy;
    let worst = 1, at = 0;
    for (let i = a + 1; i < b; i++) {
      const ex = p[i * 3] - ax, ey = p[i * 3 + 1] - ay, t = l ? Math.max(0, Math.min(1, (ex * dx + ey * dy) / l)) : 0;
      const e = Math.max(Math.hypot(ex - t * dx, ey - t * dy) / tol, Math.abs(p[i * 3 + 2] - ap - t * dp) / tp);
      if (e > worst) { worst = e; at = i; }
    }
    if (at) { on[at] = 1; todo.push([a, at], [at, b]); }
  }
  const o = []; for (let i = 0; i < n; i++) if (on[i]) o.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
  return o;
}
// Los trazos con `l` ya son líneas rectas entre puntos. Los de versiones anteriores eran curvas: se convierten una vez.
const flats = new WeakMap(), boxes = new WeakMap();
export function toLines(s) {
  if (s.l || s.p.length < 9) return s.p;
  const o = [s.p[0], s.p[1], s.p[2]], n = s.p.length / 3; let pr = s.p[2];
  for (let k = 1; k < n; k++) {
    const p = s.p, last = k === n - 1, ax = o[o.length - 3], ay = o[o.length - 2], x = p[k * 3 - 3], y = p[k * 3 - 2];
    const bx = last ? p[k * 3] : (x + p[k * 3]) / 2, by = last ? p[k * 3 + 1] : (y + p[k * 3 + 1]) / 2, np = (p[k * 3 - 1] + p[k * 3 + 2]) / 2;
    const q = [...bits([ax, ay, x, y, bx, by], .6)]; q.forEach(([u, v], j) => o.push(u, v, pr + (np - pr) * (j + 1) / q.length)); pr = np;
  }
  return o;
}
function flat(s) { let p = flats.get(s); if (!p) flats.set(s, p = simplify(toLines(s))); return p; }
// Rectángulo que ocupa un trazo, [x0, y0, x1, y1].
export function bounds(s) {
  let b = boxes.get(s);
  if (!b) {
    b = [1e9, 1e9, -1e9, -1e9]; const m = s.w * .8 + 1;
    for (let i = 0; i < s.p.length; i += 3) { const x = s.p[i], y = s.p[i + 1]; if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; }
    b = [b[0] - m, b[1] - m, b[2] + m, b[3] + m]; boxes.set(s, b);
  }
  return b;
}
export const meet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
let pad;
// solid: el marcador se pinta opaco (la capa en la que se escribe ya es transparente). area: pinta solo lo que cae dentro.
export function drawStroke(c, s, solid, area) {
  c.save(); c.fillStyle = s.k === 'grafito' ? grain(c, s.c) : s.c;
  if (!s.hl || solid) fillStroke(c, s, area, solid);
  else {
    // El marcador se pinta opaco en un lienzo aparte y se pasa transparente de una vez: color uniforme.
    const t = c.getTransform(), k = t.a, q = bounds(s), z = area ? [Math.max(q[0], area[0]), Math.max(q[1], area[1]), Math.min(q[2], area[2]), Math.min(q[3], area[3])] : q;
    const X = Math.max(0, Math.floor(z[0] * k + t.e)), Y = Math.max(0, Math.floor(z[1] * k + t.f));
    const W = Math.min(c.canvas.width, Math.ceil(z[2] * k + t.e)) - X, H = Math.min(c.canvas.height, Math.ceil(z[3] * k + t.f)) - Y;
    if (W > 0 && H > 0) {
      pad ??= document.createElement('canvas');
      if (pad.width < W || pad.height < H) { pad.width = Math.max(pad.width, W); pad.height = Math.max(pad.height, H); }
      const g = pad.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
      g.setTransform(k, 0, 0, k, t.e - X, t.f - Y); g.fillStyle = s.c; fillStroke(g, s, area);
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = .35; c.globalCompositeOperation = 'multiply';
      c.drawImage(pad, 0, 0, W, H, X, Y, W, H);
      if (pad.width * pad.height > 6e6) pad.width = pad.height = 0;
    }
  }
  c.restore();
}

// Relleno de un rectángulo o un círculo: el trazo lleva `bg`, su color. Es transparente y va debajo de todos los trazos, así que no tapa lo escrito ni el PDF.
export const FILL = .45, filled = i => i.t === 's' && !!i.bg && (i.f === 'r' || i.f === 'o');
function drawFill(c, s) {
  c.save(); c.globalAlpha = FILL; c.globalCompositeOperation = 'multiply'; c.fillStyle = s.bg; c.beginPath();
  for (let i = 0; i < s.p.length; i += 3) c.lineTo(s.p[i], s.p[i + 1]);
  c.fill(); c.restore();
}
// Alisa un trazo ya sin retraso: cada punto se promedia con los que tiene antes y después.
// raw = [x, y, presión, ...]; sigma = alcance del alisado; h = separación entre puntos del resultado.
export function smoothStroke(raw, sigma, h) {
  const n = raw.length / 3;
  if (n < 3 || !sigma) return raw;
  // 0. En los trazos rápidos los puntos del lápiz están muy separados y cada uno trae su propio temblor:
  // se promedia con sus vecinos (también compensado), sin tocar el principio ni el final.
  const near = a => a.map((v, i) => i < 3 || i >= a.length - 3 ? v : (a[i - 3] + 2 * v + a[i + 3]) / 4), one = near(raw), twice = near(one);
  raw = raw.map((_, i) => 2 * one[i] - twice[i]);
  // 1. Curva que pasa por todos los puntos, a distancias iguales.
  const P = (i, j) => raw[Math.max(0, Math.min(n - 1, i)) * 3 + j], q = [raw[0], raw[1], raw[2]];
  let [lx, ly, lp] = q, left = h, total = 0;
  for (let i = 0; i < n - 1; i++) {
    const m = Math.max(1, Math.ceil(Math.hypot(P(i + 1, 0) - P(i, 0), P(i + 1, 1) - P(i, 1)) / h));
    for (let k = 1; k <= m; k++) {
      const t = k / m, v = [0, 1].map(j => { const a = P(i - 1, j), b = P(i, j), c = P(i + 1, j), d = P(i + 2, j); return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); });
      const p = P(i, 2) + (P(i + 1, 2) - P(i, 2)) * t;
      let d = Math.hypot(v[0] - lx, v[1] - ly); total += d;
      while (d >= left) { const f = left / d; lx += (v[0] - lx) * f; ly += (v[1] - ly) * f; lp += (p - lp) * f; q.push(lx, ly, lp); d -= left; left = h; }
      left -= d; lx = v[0]; ly = v[1]; lp = p;
    }
  }
  q.push(P(n - 1, 0), P(n - 1, 1), P(n - 1, 2));
  // 2. Filtro gaussiano compensado (2G - G²): quita el temblor sin encoger la letra.
  const N = q.length / 3, s = Math.min(sigma, total / 8) / h, R = Math.ceil(3 * s);
  if (N < 4 || s < .3) return q;
  const K = Array.from({ length: R + 1 }, (_, i) => Math.exp(-i * i / (2 * s * s))), sum = K.reduce((a, b) => a + b) * 2 - 1;
  const blur = a => {
    const o = new Float64Array(a.length);
    for (let j = 0; j < 3; j++) {
      const at = i => i < 0 ? 2 * a[j] - a[Math.min(N - 1, -i) * 3 + j] : i >= N ? 2 * a[(N - 1) * 3 + j] - a[Math.max(0, 2 * N - 2 - i) * 3 + j] : a[i * 3 + j];
      for (let i = 0; i < N; i++) { let v = K[0] * a[i * 3 + j]; for (let r = 1; r <= R; r++) v += K[r] * (at(i - r) + at(i + r)); o[i * 3 + j] = v / sum; }
    }
    return o;
  };
  const g = blur(q), gg = blur(g);
  return q.map((_, i) => { const v = 2 * g[i] - gg[i]; return i % 3 === 2 ? Math.max(0, Math.min(1, v)) : v; });
}

const mc = document.createElement('canvas').getContext('2d');
const font = t => `${t.b ? 'bold ' : ''}${t.size}px ${family(t.f)}`;
export function textLines(t) {
  mc.font = font(t);
  const out = [];
  for (const para of t.text.split('\n')) {
    let line = '';
    for (let word of para.split(/(?<=\s)/)) {
      if (line && mc.measureText((line + word).trimEnd()).width > t.w) { out.push(line); line = ''; }
      while (mc.measureText(word.trimEnd()).width > t.w && word.length > 1) {
        let k = word.length - 1;
        while (k > 1 && mc.measureText(word.slice(0, k)).width > t.w) k--;
        out.push(word.slice(0, k)); word = word.slice(k);
      }
      line += word;
    }
    out.push(line);
  }
  return out;
}
export const textHeight = t => textLines(t).length * t.size * LH;
// Cada letra tiene su altura: se mide para que el texto no se mueva al dejar de escribir.
const rise = new Map();
function ascent(t) {
  if (!t.f) return .87; let a = rise.get(t.f);
  if (!a) { mc.font = font({ f: t.f, size: 100 }); const m = mc.measureText('x'); rise.set(t.f, a = (1 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 100) / 2); }
  return a;
}
export const baseline = (t, i) => t.y + t.size * (LH * i + (LH - 1) / 2 + ascent(t));
// Número de página, pequeño y gris, en el margen de abajo. where: 'der' o 'cen'.
export function drawNumber(c, { w, h }, n, where) { c.save(); c.font = `9px ${FONT}`; c.fillStyle = '#8a90a3'; c.textBaseline = 'alphabetic'; c.textAlign = where === 'cen' ? 'center' : 'right'; c.fillText(n, where === 'cen' ? w / 2 : w - NUM_X, h - NUM_Y); c.restore(); }
export function drawText(c, t) {
  c.font = font(t); c.fillStyle = t.c; c.textBaseline = 'alphabetic';
  textLines(t).forEach((l, i) => c.fillText(l, t.x, baseline(t, i)));
}

// Tabla: {t:'g', x, y, w, h, rows, cols, size: grosor, c: color}. Líneas [x1, y1, x2, y2], comunes a la pantalla y al PDF.
export function tableLines({ x, y, w, h, rows, cols }) {
  const o = [];
  for (let i = 0; i <= rows; i++) o.push([x, y + h * i / rows, x + w, y + h * i / rows]);
  for (let i = 0; i <= cols; i++) o.push([x + w * i / cols, y, x + w * i / cols, y + h]);
  return o;
}
function drawTable(c, t) {
  c.save(); c.strokeStyle = t.c; c.lineWidth = t.size; c.lineCap = 'square'; c.beginPath();
  for (const [a, b, x, y] of tableLines(t)) { c.moveTo(a, b); c.lineTo(x, y); }
  c.stroke(); c.restore();
}

// ---- Mover y cambiar de tamaño cualquier cosa de la página ----
export const itemBox = i => i.t === 's' ? bounds(i) : [i.x, i.y, i.x + i.w, i.y + (i.t === 't' ? textHeight(i) : i.h)];
export const boxOf = items => items.map(itemBox).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
const r2 = n => Math.round(n * 100) / 100;
// Cada punto (x, y) pasa a (ox + (x - ox) * k + dx, oy + (y - oy) * k + dy).
export function place(i, dx, dy, k = 1, ox = 0, oy = 0) {
  const X = x => r2(ox + (x - ox) * k + dx), Y = y => r2(oy + (y - oy) * k + dy);
  if (i.t === 's') return { ...i, w: r2(i.w * k), p: i.p.map((v, n) => n % 3 === 0 ? X(v) : n % 3 === 1 ? Y(v) : v) };
  const n = { ...i, x: X(i.x), y: Y(i.y), w: r2(i.w * k) };
  if (i.t === 't') n.size = r2(i.size * k); else n.h = r2(i.h * k);
  return n;
}
// Pizarra sin límite: para exportarla se recorta a lo que hay escrito. 14000 puntos es casi lo máximo que admite un PDF.
export function crop(page) {
  if (!page.items.length) return { ...page, w: A4[0], h: A4[1] };
  const m = 24, [a, b, c, d] = boxOf(page.items), k = Math.min(1, 14000 / Math.max(c - a, d - b));
  return { ...page, w: Math.ceil((c - a) * k + 2 * m), h: Math.ceil((d - b) * k + 2 * m), at: { x: m - a * k, y: m - b * k, u: GRID * k }, items: page.items.map(i => place(i, m - a, m - b, k, a, b)) };
}
// ¿Está dentro del lazo? Un trazo cuenta si lo está más de la mitad; lo demás, si lo está su centro.
export function inLasso(i, loop) {
  const inside = (x, y) => { let c = false; for (let a = 0, b = loop.length - 2; a < loop.length; b = a, a += 2) if (loop[a + 1] > y !== loop[b + 1] > y && x < (loop[b] - loop[a]) * (y - loop[a + 1]) / (loop[b + 1] - loop[a + 1]) + loop[a]) c = !c; return c; };
  if (i.t === 'n') return [[.2, .2], [.8, .2], [.8, .8], [.2, .8]].every(([a, b]) => inside(i.x + i.w * a, i.y + i.h * b)); // un pósit, solo si se rodea casi entero
  if (i.t !== 's') { const [a, b, c, d] = itemBox(i); return inside((a + c) / 2, (b + d) / 2); }
  let n = 0, yes = 0; const p = i.p, add = (x, y) => { n++; if (inside(x, y)) yes++; };
  add(p[0], p[1]);
  for (let k = 3; k < p.length; k += 3) { const m = Math.ceil(Math.hypot(p[k] - p[k - 3], p[k + 1] - p[k - 2]) / 4) || 1; for (let j = 1; j <= m; j++) add(p[k - 3] + (p[k] - p[k - 3]) * j / m, p[k - 2] + (p[k + 1] - p[k - 2]) * j / m); }
  return yes > n / 2;
}
// Cinta para estudiar: {t:'k', x, y, w, h, c, o: 1 si está levantada}. Tapa lo que hay debajo.
function drawTape(c, i) {
  c.save(); c.beginPath(); c.roundRect ? c.roundRect(i.x, i.y, i.w, i.h, 3) : c.rect(i.x, i.y, i.w, i.h);
  c.fillStyle = c.strokeStyle = i.c;
  if (i.o) { c.globalAlpha = .18; c.fill(); c.globalAlpha = .8; c.lineWidth = 1; c.setLineDash([4, 3]); c.stroke(); }
  else { c.fill(); c.clip(); c.globalAlpha = .28; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); for (let x = i.x - i.h; x < i.x + i.w; x += 11) { c.moveTo(x, i.y + i.h); c.lineTo(x + i.h, i.y); } c.stroke(); }
  c.restore();
}

// Duda: {t:'q', x, y, w, h}. Un marco con una interrogación; no sale al exportar.
function drawDoubt(c, i) {
  c.save(); c.beginPath(); c.roundRect ? c.roundRect(i.x, i.y, i.w, i.h, 6) : c.rect(i.x, i.y, i.w, i.h);
  c.fillStyle = '#ff8a0014'; c.fill(); c.strokeStyle = '#f07800'; c.lineWidth = 1.4; c.setLineDash([5, 4]); c.stroke();
  const x = i.x + i.w, y = i.y; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fillStyle = '#f07800'; c.fill();
  c.fillStyle = '#fff'; c.font = `bold 13px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', x, y + .5); c.restore();
}
// Lo que se exporta de una página: sin cintas ni dudas, y con lo que va debajo.
export const printed = p => [...p.under || [], ...p.items].filter(i => i.t !== 'k' && i.t !== 'q');

// Imágenes ya abiertas, para no leerlas otra vez en cada redibujado.
const imgs = new Map();
export function image(id) {
  if (!imgs.has(id)) {
    if (imgs.size > 40) imgs.delete(imgs.keys().next().value);
    const job = (async () => {
      const b = await db.get('blobs', id);
      if (!b) return null;
      const url = URL.createObjectURL(new Blob([b.data], { type: b.type })), i = new Image();
      i.src = url;
      try { await i.decode(); return i; } catch { return null; } finally { URL.revokeObjectURL(url); }
    })();
    imgs.set(id, job);
    job.catch(() => imgs.delete(id));
  }
  return imgs.get(id);
}
export const unload = id => imgs.delete(id);
export async function loadImages(items) {
  const m = new Map();
  for (const i of items) if (i.t === 'i') m.set(i.blob, await image(i.blob));
  return m;
}
// Pósit: {t:'n', x, y, w, h, c}. Es opaco: tapa lo que va antes en la lista y lo que va después queda escrito encima.
export const NOTES = [['#fff09a', 'Amarillo'], ['#ffc4d3', 'Rosa'], ['#c2e4ff', 'Azul'], ['#cff2b6', 'Verde'], ['#ffd6a6', 'Naranja'], ['#e2d0ff', 'Lila']];
export const STRIP = 20; // la franja pegada, algo más oscura: por ella se arrastra
// Rectángulos del pósit, comunes a la pantalla y al PDF: [color, x, y, w, h].
export const noteRects = ({ x, y, w, h, c }) => [[c, x, y, w, h], ['#' + [1, 3, 5].map(k => Math.round(parseInt(c.slice(k, k + 2), 16) * .94).toString(16).padStart(2, '0')).join(''), x, y, w, Math.min(STRIP, h)]];
function drawNote(c, n) {
  c.fillStyle = '#00000024'; c.fillRect(n.x + 1, n.y + 1.5, n.w + .6, n.h + .8);
  for (const [f, ...r] of noteRects(n)) { c.fillStyle = f; c.fillRect(...r); }
}
export const onNote = (n, x, y) => x > n.x && x < n.x + n.w && y > n.y && y < n.y + n.h;
// Un pósit y lo que lleva escrito encima, en su orden.
export function noteGroup(items, n) {
  const { x, y, w, h } = n, edge = [x, y, x + w, y, x + w, y + h, x, y + h], k = items.indexOf(n);
  return items.filter((i, j) => i === n || j > k && inLasso(i, edge));
}
// Función que dice si algo de la lista queda tapado en (x, y) por un pósit puesto después.
export function covers(items) {
  const N = items.flatMap((n, j) => n.t === 'n' ? [[n, j]] : []); if (!N.length) return () => false;
  return (i, x, y) => { const k = items.indexOf(i); return N.some(([n, j]) => j > k && onNote(n, x, y)); };
}
// Capas de la página: lo de antes del primer pósit, y luego cada pósit con lo que va después de él.
export function layers(items) {
  if (!items.some(i => i.t === 'n')) return [items];
  const out = [[]]; for (const i of items) { if (i.t === 'n') out.push([]); out.at(-1).push(i); } return out;
}
export function drawItems(c, all, pics, skip, area) { for (const items of layers(all)) {
  if (items[0]?.t === 'n' && !skip?.has(items[0])) drawNote(c, items[0]);
  for (const i of items) if (i.t === 'i' && !skip?.has(i)) {
    const im = pics.get(i.blob);
    if (im) c.drawImage(im, i.x, i.y, i.w, i.h);
    else { c.fillStyle = '#e8ebf3'; c.fillRect(i.x, i.y, i.w, i.h); }
  }
  for (const i of items) if (i.t === 'g' && !skip?.has(i)) drawTable(c, i);
  for (const i of items) if (filled(i) && !skip?.has(i) && (!area || meet(bounds(i), area))) drawFill(c, i);
  for (const i of items) if (i.t === 's' && !skip?.has(i) && (!area || meet(bounds(i), area))) drawStroke(c, i, false, area);
  for (const i of items) if (i.t === 't' && !skip?.has(i)) drawText(c, i);
  for (const i of items) if (i.t === 'k' && !skip?.has(i)) drawTape(c, i);
  for (const i of items) if (i.t === 'q' && !skip?.has(i)) drawDoubt(c, i);
} }

// ---- Goma ----
const d2seg = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const k = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return (px - ax - k * dx) ** 2 + (py - ay - k * dy) ** 2;
};
export function touches(s, x, y, r) {
  const p = s.p, R = (r + s.w / 2) ** 2;
  if (p.length === 3) return d2seg(x, y, p[0], p[1], p[0], p[1]) < R;
  for (let i = 3; i < p.length; i += 3) if (d2seg(x, y, p[i - 3], p[i - 2], p[i], p[i + 1]) < R) return true;
  return false;
}
// Los mismos puntos y otros entre medias, cada 2 como mucho.
export function dense(p) {
  const out = [];
  for (let i = 0; i < p.length; i += 3) {
    if (i) {
      const n = Math.ceil(Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2]) / 2);
      for (let k = 1; k < n; k++) for (let j = 0; j < 3; j++) out.push(+(p[i - 3 + j] + (p[i + j] - p[i - 3 + j]) * k / n).toFixed(2));
    }
    out.push(p[i], p[i + 1], p[i + 2]);
  }
  return out;
}
// Devuelve lo que queda del trazo al pasar la goma por (x,y).
export function cut({ f, bg, ...s }, x, y, r) { // una forma a medio borrar ya es un trazo cualquiera
  const R = (r + s.w / 2) ** 2, p = dense(s.p);
  const out = []; let cur = [];
  for (let i = 0; i < p.length; i += 3) {
    if ((p[i] - x) ** 2 + (p[i + 1] - y) ** 2 < R) { if (cur.length > 3) out.push({ ...s, p: s.l ? simplify(cur) : cur }); cur = []; }
    else cur.push(p[i], p[i + 1], p[i + 2]);
  }
  if (cur.length > 3) out.push({ ...s, p: s.l ? simplify(cur) : cur });
  return out;
}
