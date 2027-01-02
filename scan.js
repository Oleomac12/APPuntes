// Escanear una hoja: encontrar sus esquinas, enderezarla y limpiar las sombras.
const shrink = (cv, max) => { const k = Math.min(1, max / Math.max(cv.width, cv.height)), s = document.createElement('canvas'); s.width = Math.max(1, Math.round(cv.width * k)); s.height = Math.max(1, Math.round(cv.height * k)); s.getContext('2d').drawImage(cv, 0, 0, s.width, s.height); return s; };
const read = cv => cv.getContext('2d').getImageData(0, 0, cv.width, cv.height);
const lum = ({ data: d }) => { const o = new Float32Array(d.length / 4); for (let i = 0; i < o.length; i++) o[i] = .3 * d[i * 4] + .59 * d[i * 4 + 1] + .11 * d[i * 4 + 2]; return o; };

// Esquinas de la hoja (arriba izq., arriba dcha., abajo dcha., abajo izq.) de 0 a 1. Si no se distingue, casi toda la foto.
export function corners(cv) {
  const s = shrink(cv, 220), w = s.width, h = s.height, L = lum(read(s)), hist = new Array(256).fill(0), none = [[.04, .04], [.96, .04], [.96, .96], [.04, .96]];
  for (const v of L) hist[Math.min(255, v | 0)]++;
  let all = 0, sum = 0, n = 0, best = 0, cut = 128; hist.forEach((c, i) => { all += c * i; });
  for (let i = 0; i < 256; i++) { n += hist[i]; sum += hist[i] * i; const m = L.length - n; if (!n || !m) continue; const v = n * m * (sum / n - (all - sum) / m) ** 2; if (v > best) { best = v; cut = i; } }
  // La mancha clara más grande es la hoja.
  const seen = new Uint8Array(w * h); let big = [];
  for (let i = 0; i < L.length; i++) if (!seen[i] && L[i] > cut) {
    const blob = [i]; seen[i] = 1;
    for (let q = 0; q < blob.length; q++) { const a = blob[q], x = a % w; for (const b of [x ? a - 1 : -1, x < w - 1 ? a + 1 : -1, a - w, a + w]) if (b >= 0 && b < L.length && !seen[b] && L[b] > cut) { seen[b] = 1; blob.push(b); } }
    if (blob.length > big.length) big = blob;
  }
  const f = [(x, y) => x + y, (x, y) => y - x, (x, y) => -x - y, (x, y) => x - y], out = f.map(g => { let m = 1e9, p = 0; for (const a of big) { const v = g(a % w, a / w | 0); if (v < m) { m = v; p = a; } } return [(p % w + .5) / w, ((p / w | 0) + .5) / h]; });
  const area = Math.abs(out.reduce((a, [x, y], i) => { const [X, Y] = out[(i + 1) % 4]; return a + x * Y - X * y; }, 0)) / 2;
  return area < .15 ? none : out;
}
// Coeficientes que llevan el cuadrado 0-1 a los cuatro puntos.
function homography([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, a = x1 - x2, b = x3 - x2, c = y1 - y2, d = y3 - y2, q = a * d - b * c || 1e-9, g = (sx * d - b * sy) / q, h = (a * sy - sx * c) / q;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h];
}
// Devuelve la hoja enderezada, siempre en A4, de pie o tumbada. Casi todas lo son, y la foto inclinada engaña: si se parece, se ajusta justa.
// Si es claramente de otra forma (un tique, un cuadrado), va entera en el centro de un A4 blanco, sin deformarla. clean: quita sombras y deja el papel blanco.
export function straighten(cv, pts, clean) {
  const P = pts.map(([x, y]) => [x * cv.width, y * cv.height]), len = (i, j) => Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]);
  let W = Math.max(len(0, 1), len(3, 2), 40), H = Math.max(len(0, 3), len(1, 2), 40); const side = Math.max(W, H), r = side / Math.min(W, H) / Math.SQRT2, near = r > .8 && r < 1.25; if (near) W > H ? H = W / Math.SQRT2 : W = H / Math.SQRT2;
  const k = Math.min(1, 2400 / Math.max(W, H)); W = Math.round(W * k); H = Math.round(H * k);
  const src = read(cv), s = src.data, sw = cv.width, sh = cv.height, out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d'), img = g.createImageData(W, H), o = img.data, [a, b, c, d, e, f, m, n] = homography(P);
  for (let y = 0, t = 0; y < H; y++) for (let x = 0; x < W; x++, t += 4) {
    const u = (x + .5) / W, v = (y + .5) / H, z = m * u + n * v + 1, X = Math.max(0, Math.min(sw - 1.001, (a * u + b * v + c) / z - .5)), Y = Math.max(0, Math.min(sh - 1.001, (d * u + e * v + f) / z - .5));
    const i = X | 0, j = Y | 0, p = X - i, q = Y - j, r = (j * sw + i) * 4, r2 = r + sw * 4;
    for (let l = 0; l < 3; l++) o[t + l] = (s[r + l] * (1 - p) + s[r + 4 + l] * p) * (1 - q) + (s[r2 + l] * (1 - p) + s[r2 + 4 + l] * p) * q;
    o[t + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  if (clean) { whiten(out, img); g.putImageData(img, 0, 0); }
  if (near) return out;
  const a4 = document.createElement('canvas'), tall = Math.max(W, H, Math.min(W, H) * Math.SQRT2), low = tall / Math.SQRT2; a4.width = Math.round(W > H ? tall : low); a4.height = Math.round(W > H ? low : tall);
  const q = a4.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, a4.width, a4.height); q.drawImage(out, (a4.width - W) / 2, (a4.height - H) / 2); return a4;
}
// Cada punto se compara con el papel que tiene alrededor: las sombras desaparecen y la tinta se oscurece.
function whiten(cv, img) {
  const s = shrink(cv, 90), w = s.width, h = s.height, L = lum(read(s)), R = 5; let bg = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // claridad del papel: de lo más claro de alrededor
    const v = []; for (let j = Math.max(0, y - R); j <= Math.min(h - 1, y + R); j++) for (let i = Math.max(0, x - R); i <= Math.min(w - 1, x + R); i++) v.push(L[j * w + i]);
    v.sort((a, b) => a - b); bg[y * w + x] = Math.max(30, v[v.length * .8 | 0]);
  }
  const d = img.data, W = cv.width, H = cv.height;
  for (let y = 0, t = 0; y < H; y++) for (let x = 0; x < W; x++, t += 4) {
    const X = Math.max(0, Math.min(w - 1.001, (x + .5) / W * w - .5)), Y = Math.max(0, Math.min(h - 1.001, (y + .5) / H * h - .5)), i = X | 0, j = Y | 0, p = X - i, q = Y - j, r = j * w + i, r2 = Math.min(h - 1, j + 1) * w + i;
    const k = (bg[r] * (1 - p) + bg[r + (i < w - 1)] * p) * (1 - q) + (bg[r2] * (1 - p) + bg[r2 + (i < w - 1)] * p) * q;
    for (let l = 0; l < 3; l++) d[t + l] = Math.max(0, Math.min(255, (d[t + l] / k - .25) / .63 * 255));
  }
}
