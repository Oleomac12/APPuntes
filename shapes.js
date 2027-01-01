// Convierte un trazo hecho a mano en una forma exacta: recta, triángulo, rectángulo, cuadrado, polígono, elipse o círculo.
// Devuelve { kind, p } con p = [x, y, presión, …], o null si no se parece a ninguna.
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const toSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const spin = (q, t) => { const c = Math.cos(t), s = Math.sin(t); return q.map(([x, y]) => [x * c + y * s, y * c - x * s]); };
const flat = (q, close) => [...q, ...(close ? [q[0]] : [])].flatMap(([x, y]) => [x, y, .5]);
const ends = (q, k) => [Math.min(...q.map(p => p[k])), Math.max(...q.map(p => p[k]))];

// Recta entre dos puntos; si va casi horizontal o vertical, se endereza.
export function line(a, b) {
  const g = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0])) * 180 / Math.PI, near = 4;
  if (g < near || g > 180 - near) b = [b[0], a[1]]; else if (Math.abs(g - 90) < near) b = [a[0], b[1]];
  return flat([a, b]);
}
function corners(q, tol) { // vértices de un contorno cerrado
  const c = [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length];
  const far = o => q.reduce((m, p, i) => dist(p, o) > dist(q[m], o) ? i : m, 0), i0 = far(c), r = [...q.slice(i0), ...q.slice(0, i0), q[i0]];
  const rdp = (a, b) => { let w = tol, m = 0; for (let i = a + 1; i < b; i++) { const d = toSeg(r[i], r[a], r[b]); if (d > w) { w = d; m = i; } } return m ? [...rdp(a, m), ...rdp(m, b)] : [r[a]]; };
  const i1 = r.reduce((m, p, i) => dist(p, r[0]) > dist(r[m], r[0]) ? i : m, 0);
  let v = [...rdp(0, i1), ...rdp(i1, r.length - 1)];
  for (let go = true; go && v.length > 3;) { // fuera los vértices casi rectos o demasiado juntos
    go = false;
    for (let i = 0; i < v.length; i++) {
      const a = v[(i + v.length - 1) % v.length], b = v[i], d = v[(i + 1) % v.length];
      const t = Math.abs(Math.atan2((b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0]), (b[0] - a[0]) * (d[0] - b[0]) + (b[1] - a[1]) * (d[1] - b[1])));
      if (t < .42 || dist(a, b) < tol * 1.6) { v.splice(i, 1); go = true; break; }
    }
  }
  return v;
}
export function recognise(raw) {
  const s = []; for (let i = 0; i < raw.length; i += 3) s.push([raw[i], raw[i + 1]]);
  if (s.length < 3) return null;
  const len = s.slice(1).reduce((t, p, i) => t + dist(p, s[i]), 0), A = s[0], B = s.at(-1), chord = dist(A, B);
  const [x0, x1] = ends(s, 0), [y0, y1] = ends(s, 1), diag = Math.hypot(x1 - x0, y1 - y0);
  if (diag < 14) return null;
  if (len < chord * 1.18 && Math.max(...s.map(p => toSeg(p, A, B))) < Math.max(2.5, chord * .06)) return { kind: 'recta', p: line(A, B), a: A };
  if (chord > len * .2) return null;
  // Puntos a distancias iguales, con el contorno cerrado.
  const q = [], loop = [...s, A], N = 96, total = len + chord; let at = 0, next = 0;
  for (let i = 1; i < loop.length; i++) { const d = dist(loop[i], loop[i - 1]); while (d && next <= at + d && q.length < N) { const t = (next - at) / d; q.push([loop[i - 1][0] + (loop[i][0] - loop[i - 1][0]) * t, loop[i - 1][1] + (loop[i][1] - loop[i - 1][1]) * t]); next += total / N; } at += d; }
  // Elipse: el giro que mejor encaja.
  let el = { e: 9 };
  for (let g = -45; g < 45; g += 3) {
    const t = g * Math.PI / 180, r = spin(q, t), [a0, a1] = ends(r, 0), [b0, b1] = ends(r, 1), a = (a1 - a0) / 2, b = (b1 - b0) / 2, cx = (a0 + a1) / 2, cy = (b0 + b1) / 2;
    const e = r.reduce((m, p) => m + Math.abs(Math.hypot((p[0] - cx) / a, (p[1] - cy) / b) - 1), 0) / N + Math.abs(g) * .0004;
    if (e < el.e) el = { e, t, a, b, cx, cy };
  }
  const v = corners(q, diag * .075), R = diag / 2.4, pe = q.reduce((m, p) => m + Math.min(...v.map((a, i) => toSeg(p, a, v[(i + 1) % v.length]))), 0) / N / R;
  if (v.length >= 3 && v.length <= 6 && pe < el.e * .9 && pe < .07) {
    if (v.length === 4) {
      const square = v.every((b, i) => { const a = v[(i + 3) % 4], c = v[(i + 1) % 4], k = ((a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1])) / dist(a, b) / dist(b, c); return Math.abs(k) < .33; });
      if (square) {
        let t = Math.atan2(v[1][1] - v[0][1], v[1][0] - v[0][0]); t -= Math.round(t / (Math.PI / 2)) * Math.PI / 2; if (Math.abs(t) < .17) t = 0;
        const r = spin(v, t), side = k => { const a = r.map(p => p[k]).sort((m, n) => m - n); return [(a[0] + a[1]) / 2, (a[2] + a[3]) / 2]; };
        let [l, rr] = side(0), [u, d] = side(1); const w = rr - l, h = d - u;
        if (Math.abs(w - h) < .12 * Math.max(w, h)) { const m = (w + h) / 4, cx = (l + rr) / 2, cy = (u + d) / 2; l = cx - m; rr = cx + m; u = cy - m; d = cy + m; }
        return { kind: 'rectángulo', p: flat(spin([[l, u], [rr, u], [rr, d], [l, d]], -t), true) };
      }
    }
    return { kind: 'polígono', p: flat(v, true) };
  }
  if (el.e > .13) return null;
  let { a, b, t, cx, cy } = el; if (Math.min(a, b) > .86 * Math.max(a, b)) { a = b = (a + b) / 2; } if (Math.abs(t) < .16) { const [[mx, my]] = spin([[cx, cy]], -t); t = 0; cx = mx; cy = my; }
  return { kind: 'elipse', p: flat(spin(Array.from({ length: 72 }, (_, i) => [cx + a * Math.cos(i * Math.PI / 36), cy + b * Math.sin(i * Math.PI / 36)]), -t), true) };
}
