// Dibujo de páginas. Todas las medidas van en puntos PDF (A4 = 595 x 842).
import * as db from './db.js';
export const A4 = [595, 842], LH = 1.3, FONT = 'Helvetica, Arial, sans-serif';
export const GRID = 18, LINE = 24;
export const PAPERS = [['liso', 'Liso'], ['rayado', 'Rayado'], ['cuadricula', 'Cuadriculado'], ['puntos', 'Con puntos']];

// Geometría del papel, común a la pantalla y al PDF exportado.
export function paperMarks(kind, w, h) {
  const lines = [], dots = [];
  if (kind === 'rayado') for (let y = LINE * 3; y < h - 20; y += LINE) lines.push([0, y, w, y]);
  if (kind === 'cuadricula') {
    for (let x = GRID; x < w; x += GRID) lines.push([x, 0, x, h]);
    for (let y = GRID; y < h; y += GRID) lines.push([0, y, w, y]);
  }
  if (kind === 'puntos') for (let y = GRID; y < h; y += GRID) for (let x = GRID; x < w; x += GRID) dots.push([x, y]);
  return { lines, dots };
}
export const LINE_COLOR = '#cfd6e6', DOT_COLOR = '#aab3c8';

export function drawPaper(c, page) {
  c.fillStyle = '#fff'; c.fillRect(0, 0, page.w, page.h);
  const { lines, dots } = paperMarks(page.paper, page.w, page.h);
  c.strokeStyle = LINE_COLOR; c.lineWidth = .6; c.beginPath();
  for (const [a, b, d, e] of lines) { c.moveTo(a, b); c.lineTo(d, e); }
  c.stroke();
  c.fillStyle = DOT_COLOR; c.beginPath();
  for (const [x, y] of dots) { c.moveTo(x + .9, y); c.arc(x, y, .9, 0, 7); }
  c.fill();
}

// Trazo: p = [x, y, presión, x, y, presión, ...]
export const width = (s, pr) => s.hl ? s.w : s.w * (.45 + 1.1 * pr);
export function* segments(s) {
  const p = s.p, n = p.length / 3;
  let ax = p[0], ay = p[1], w0 = width(s, p[2]);
  for (let i = 1; i < n; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], last = i === n - 1;
    const px = p[i * 3 - 3], py = p[i * 3 - 2];
    const bx = last ? x : (px + x) / 2, by = last ? y : (py + y) / 2;
    const w1 = width(s, (p[i * 3 - 1] + p[i * 3 + 2]) / 2);
    yield* taper(ax, ay, px, py, bx, by, w0, w1);
    ax = bx; ay = by; w0 = w1;
  }
}
// Parte una curva en trocitos para que el grosor cambie poco a poco y no a escalones.
export function* taper(ax, ay, x, y, bx, by, w0, w1) {
  const n = Math.min(8, Math.ceil(Math.abs(w1 - w0) / .08)) || 1;
  for (let k = 0; k < n; k++) {
    const t = 1 / (n - k), cx = ax + (x - ax) * t, cy = ay + (y - ay) * t, dx = x + (bx - x) * t, dy = y + (by - y) * t;
    const ex = cx + (dx - cx) * t, ey = cy + (dy - cy) * t;
    yield [ax, ay, cx, cy, ex, ey, w0 + (w1 - w0) * (k + 1) / n];
    ax = ex; ay = ey; x = dx; y = dy;
  }
}
// Parte una curva en rectas cortas.
export function* bits([ax, ay, x, y, bx, by]) {
  const n = Math.ceil(Math.max(Math.hypot(x - ax, y - ay), Math.hypot(bx - x, by - y)) / 1.2) || 1;
  for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; yield [u * u * ax + 2 * u * t * x + t * t * bx, u * u * ay + 2 * u * t * y + t * t * by]; }
}
// Recorre un trazo como tramos rectos sueltos [x1, y1, x2, y2, grosor].
// Cada tramo se pinta por separado, con las puntas redondas: en un solo camino grueso que gira
// sobre sí mismo, el motor gráfico de Apple puede anular zonas solapadas y dejar huecos.
export function* pieces(s) {
  if (s.p.length === 3) return yield [s.p[0], s.p[1], s.p[0], s.p[1], width(s, s.p[2])];
  for (const g of segments(s)) { let [x, y] = g; for (const [u, v] of bits(g)) { yield [x, y, u, v, g[6]]; x = u; y = v; } }
}
const line = (c, a, b, x, y, w) => { c.lineWidth = w; c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); };
let pad;
export function drawStroke(c, s, solid) {
  c.save(); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = s.c;
  if (s.p.length === 3 && !s.hl) { c.beginPath(); c.arc(s.p[0], s.p[1], width(s, s.p[2]) / 2, 0, 7); c.fill(); }
  else if (!s.hl) for (const g of segments(s)) {
    const [ax, ay, x, y, bx, by, w] = g;
    if (w > 3) { let u = ax, v = ay; for (const [m, n] of bits(g)) { line(c, u, v, m, n, w); u = m; v = n; } }
    else { c.lineWidth = w; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(x, y, bx, by); c.stroke(); }
  } else if (solid) for (const [a, b, x, y, w] of pieces(s)) line(c, a, b, x, y + (a === x && b === y ? .01 : 0), w);
  else {
    // El marcador se pinta opaco en un lienzo aparte y se pasa transparente de una vez: color uniforme.
    const t = c.getTransform(), k = t.a, r = s.w / 2 + 2 / k;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < s.p.length; i += 3) { x0 = Math.min(x0, s.p[i]); x1 = Math.max(x1, s.p[i]); y0 = Math.min(y0, s.p[i + 1]); y1 = Math.max(y1, s.p[i + 1]); }
    const X = Math.max(0, Math.floor((x0 - r) * k + t.e)), Y = Math.max(0, Math.floor((y0 - r) * k + t.f));
    const W = Math.min(c.canvas.width, Math.ceil((x1 + r) * k + t.e)) - X, H = Math.min(c.canvas.height, Math.ceil((y1 + r) * k + t.f)) - Y;
    if (W > 0 && H > 0) {
      pad ??= document.createElement('canvas');
      const g = pad.getContext('2d');
      if (pad.width < W || pad.height < H || pad.width * pad.height > 4 * W * H + 1e6) { pad.width = W; pad.height = H; }
      else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); }
      g.setTransform(k, 0, 0, k, t.e - X, t.f - Y); g.lineCap = 'round'; g.strokeStyle = s.c;
      for (const [a, b, x, y, w] of pieces(s)) line(g, a, b, x, y + (a === x && b === y ? .01 : 0), w);
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = .35; c.globalCompositeOperation = 'multiply';
      c.drawImage(pad, 0, 0, W, H, X, Y, W, H);
    }
  }
  c.restore();
}

// Alisa un trazo ya sin retraso: cada punto se promedia con los que tiene antes y después.
// raw = [x, y, presión, ...]; sigma = alcance del alisado; h = separación entre puntos del resultado.
export function smoothStroke(raw, sigma, h) {
  const n = raw.length / 3;
  if (n < 3 || !sigma) return raw;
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
export function textLines(t) {
  mc.font = `${t.size}px ${FONT}`;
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
export const baseline = (t, i) => t.y + t.size * (LH * i + (LH - 1) / 2 + .87);
export function drawText(c, t) {
  c.font = `${t.size}px ${FONT}`; c.fillStyle = t.c; c.textBaseline = 'alphabetic';
  textLines(t).forEach((l, i) => c.fillText(l, t.x, baseline(t, i)));
}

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
export async function loadImages(items) {
  const m = new Map();
  for (const i of items) if (i.t === 'i') m.set(i.blob, await image(i.blob));
  return m;
}
export function drawItems(c, items, pics, skip) {
  for (const i of items) if (i.t === 'i' && i !== skip) {
    const im = pics.get(i.blob);
    if (im) c.drawImage(im, i.x, i.y, i.w, i.h);
    else { c.fillStyle = '#e8ebf3'; c.fillRect(i.x, i.y, i.w, i.h); }
  }
  for (const i of items) if (i.t === 's') drawStroke(c, i);
  for (const i of items) if (i.t === 't' && i !== skip) drawText(c, i);
}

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
// Devuelve lo que queda del trazo al pasar la goma por (x,y).
export function cut(s, x, y, r) {
  const dense = [], p = s.p, R = (r + s.w / 2) ** 2;
  for (let i = 0; i < p.length; i += 3) {
    if (i) {
      const n = Math.ceil(Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2]) / 2);
      for (let k = 1; k < n; k++) for (let j = 0; j < 3; j++) dense.push(+(p[i - 3 + j] + (p[i + j] - p[i - 3 + j]) * k / n).toFixed(2));
    }
    dense.push(p[i], p[i + 1], p[i + 2]);
  }
  const out = []; let cur = [];
  for (let i = 0; i < dense.length; i += 3) {
    if ((dense[i] - x) ** 2 + (dense[i + 1] - y) ** 2 < R) { if (cur.length > 3) out.push({ ...s, p: cur }); cur = []; }
    else cur.push(dense[i], dense[i + 1], dense[i + 2]);
  }
  if (cur.length > 3) out.push({ ...s, p: cur });
  return out;
}
