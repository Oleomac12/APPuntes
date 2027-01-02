// Formas perfectas: reconoce una línea, un rectángulo o un círculo hechos a mano. Sin pantalla: se puede probar suelto.
// Una forma se guarda como un trazo normal (así la goma, el lazo, el PDF y las versiones de antes la entienden) con f: 'l' línea, 'r' rectángulo, 'o' círculo o elipse.
// Se maneja por sus puntos de agarre, C: los dos extremos de la línea, o las cuatro esquinas de la caja, en orden.
const r2 = n => Math.round(n * 100) / 100, len = ([x, y]) => Math.hypot(x, y), sub = (a, b) => [a[0] - b[0], a[1] - b[1]], dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const avg = l => l.reduce((a, b) => a + b, 0) / l.length, RAD = Math.PI / 180;

// Puntos a distancias iguales: si no, pesaría más lo que se dibuja despacio.
// El temblor no cuenta: los puntos pegados al anterior se saltan, o alargarían el recorrido (sobre todo con el lápiz quieto al final).
function even(raw, n, gap) {
  const P = [[raw[0], raw[1]]], m = raw.length; for (let i = 3; i < m; i += 3) if (len(sub([raw[i], raw[i + 1]], P.at(-1))) > gap) P.push([raw[i], raw[i + 1]]);
  if (P.length < 2) P.push([raw[m - 3], raw[m - 2]]);
  const d = [0]; for (let i = 1; i < P.length; i++) d.push(d[i - 1] + len(sub(P[i], P[i - 1])));
  const L = d.at(-1), out = []; let j = 1;
  for (let i = 0; i < n; i++) { const t = L * i / (n - 1); while (j < P.length - 1 && d[j] < t) j++; const k = (t - d[j - 1]) / (d[j] - d[j - 1] || 1); out.push([0, 1].map(a => P[j - 1][a] + (P[j][a] - P[j - 1][a]) * k)); }
  return { P: out, L };
}
// Una línea casi horizontal o casi vertical se endereza.
export function straight(a, b) {
  const [dx, dy] = sub(b, a), t = Math.tan(3 * RAD);
  return Math.abs(dy) < Math.abs(dx) * t ? [b[0], a[1]] : Math.abs(dx) < Math.abs(dy) * t ? [a[0], b[1]] : b;
}
// Una línea: cualquier trazo abierto que vaya de un sitio a otro sin hacer nada raro, aunque haga un arco de casi media vuelta.
// Solo se descarta lo que se cierra, vuelve atrás, da vueltas o hace esquina. Va de donde se empezó a donde está el lápiz.
function asLine(P, min) {
  const e = sub(P.at(-1), P[0]), l = len(e); if (l < min * .7) return null;
  const u = [e[0] / l, e[1] / l], v = [-u[1], u[0]], T = P.map(p => dot(sub(p, P[0]), u)), D = P.map(p => dot(sub(p, P[0]), v)), wide = l => Math.max(...l) - Math.min(...l);
  if (wide(D) > l * .62 + min * .2 || wide(T) > l * 1.3 + min * .4) return null;
  let back = 0, fine = 0; for (let i = 1; i < P.length; i++) { back += Math.max(0, T[i - 1] - T[i]); fine += len(sub(P[i], P[i - 1])); }
  if (back > l * .3 + min * .7 || fine > l * 1.95 + min * .8) return null; // letra seguida, zigzag
  const w = 12; for (let i = 24; i < P.length - 24; i++) { const a = sub(P[i], P[i - w]), b = sub(P[i + w], P[i]); if (dot(a, b) < .4 * len(a) * len(b) && Math.min(len(sub(P[i], P[0])), len(sub(P.at(-1), P[i]))) > min * .75) return null; } // esquina, no un gancho al parar
  return { f: 'l', C: [P[0], straight(P[0], P.at(-1))] };
}
// raw = [x, y, presión, …]; min = tamaño más pequeño que cuenta. Devuelve { f, C } o null si no se parece a nada.
export function recognise(raw, min) {
  if (raw.length < 6) return null;
  const { P, L } = even(raw, 96, min * .14), l = len(sub(P.at(-1), P[0]));
  const line = asLine(P, min); if (line) return line;
  // La caja más pequeña que lo rodea, probando giros.
  let best = null;
  for (let g = -45; g < 45; g += 1.5) {
    const u = [Math.cos(g * RAD), Math.sin(g * RAD)], v = [-u[1], u[0]], X = P.map(p => dot(p, u)), Y = P.map(p => dot(p, v)), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), area = (x1 - x0) * (y1 - y0);
    if (!best || area < best.area) best = { g, area };
  }
  const fit = g => {
    const u = [Math.cos(g * RAD), Math.sin(g * RAD)], v = [-u[1], u[0]], Q = P.map(p => [dot(p, u), dot(p, v)]), X = Q.map(q => q[0]), Y = Q.map(q => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    return { u, v, Q, box: [x0, y0, x1, y1], w: x1 - x0, h: y1 - y0 };
  };
  let F = fit(Math.abs(best.g) < 12 ? 0 : best.g), size = (F.w + F.h) / 2;
  if (Math.max(F.w, F.h) < min || Math.min(F.w, F.h) < min * .3 || l > .4 * Math.max(F.w, F.h) || L > 3.4 * (F.w + F.h)) return null;
  const back = (F, [x, y]) => [0, 1].map(i => F.u[i] * x + F.v[i] * y), corners = (F, [x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(q => back(F, q));
  // Tiene que dar la vuelta entera: ni una U ni una C.
  const mid = F => [(F.box[0] + F.box[2]) / 2, (F.box[1] + F.box[3]) / 2], m = mid(F), A = F.Q.map(q => Math.atan2((q[1] - m[1]) / F.h, (q[0] - m[0]) / F.w)).sort((a, b) => a - b);
  if (A.some((t, i) => (i ? t - A[i - 1] : t + 2 * Math.PI - A.at(-1)) > 1.35)) return null;
  // Rectángulo: cada lado pasa por la media de sus puntos, sin contar las esquinas.
  const near = ([x0, y0, x1, y1], [x, y]) => [Math.abs(x - x0), Math.abs(y - y0), Math.abs(x - x1), Math.abs(y - y1)], R = [...F.box];
  for (let s = 0; s < 4; s++) { const k = s % 2, o = 1 - k, side = F.Q.filter(q => { const d = near(F.box, q); return d[s] === Math.min(...d) && q[o] > F.box[o] + .15 * (F.box[o + 2] - F.box[o]) && q[o] < F.box[o + 2] - .15 * (F.box[o + 2] - F.box[o]); }); if (side.length > 2) R[s] = avg(side.map(q => q[k])); }
  const off = F.Q.map(q => Math.min(...near(R, q)) / size), er = avg(off);
  const eo = avg(F.Q.map(q => { const x = q[0] - m[0], y = q[1] - m[1], ρ = Math.hypot(x / F.w, y / F.h) * 2; return Math.hypot(x, y) * Math.abs(1 - 1 / (ρ || 1)); })) / size;
  if (er / .05 < eo / .06) {
    if (er > .07 || Math.max(...off) > .15) return null; // un triángulo se queda como está
    return { f: 'r', C: corners(F, R) };
  }
  if (eo > .08) return null;
  if (Math.min(F.w, F.h) > .8 * Math.max(F.w, F.h)) { // casi redondo: círculo
    F = fit(0); const c = mid(F), r = avg(F.Q.map(q => len(sub(q, c)))); return { f: 'o', C: corners(F, [c[0] - r, c[1] - r, c[0] + r, c[1] + r]) };
  }
  return { f: 'o', C: corners(F, F.box) };
}
// Los puntos del trazo, todos con el mismo grosor.
export function points(f, C, pr) {
  const out = [], add = (x, y) => out.push(r2(x), r2(y), r2(pr));
  if (f === 'l') C.forEach(c => add(...c));
  else if (f === 'r') [...C, C[0]].forEach(c => add(...c));
  else {
    const c = [0, 1].map(i => (C[0][i] + C[2][i]) / 2), A = sub(C[1], C[0]).map(v => v / 2), B = sub(C[3], C[0]).map(v => v / 2), r = Math.max(len(A), len(B), 1);
    const n = 4 * Math.max(6, Math.min(60, Math.ceil(Math.PI / Math.acos(1 - .02 / r) / 4))); // de sobra para que no se noten los lados
    for (let i = 0; i <= n; i++) { const t = 2 * Math.PI * (i % n) / n, x = Math.cos(t), y = Math.sin(t); add(c[0] + A[0] * x + B[0] * y, c[1] + A[1] * x + B[1] * y); }
  }
  return out;
}
// Al revés: los puntos de agarre de una forma ya guardada.
export function grips({ f, p }) {
  const at = i => [p[i * 3], p[i * 3 + 1]], n = p.length / 3 - 1;
  if (f === 'l') return [at(0), at(1)];
  if (f === 'r') return [0, 1, 2, 3].map(at);
  const c = [0, 1].map(i => (at(0)[i] + at(n / 2)[i]) / 2), A = sub(at(0), c), B = sub(at(n / 4), c);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [0, 1].map(i => c[i] + a * A[i] + b * B[i]));
}
// ¿Está (x, y) dentro de un rectángulo o un círculo?
export function inside(s, x, y) {
  const C = grips(s), a = sub(C[1], C[0]), b = sub(C[3], C[0]), d = sub([x, y], C[0]), u = dot(d, a) / (dot(a, a) || 1), v = dot(d, b) / (dot(b, b) || 1);
  return s.f === 'o' ? (2 * u - 1) ** 2 + (2 * v - 1) ** 2 < 1 : u > 0 && u < 1 && v > 0 && v < 1;
}
// Lleva el agarre k a (x, y): el contrario no se mueve, los ángulos siguen rectos y un círculo sigue siendo círculo.
export function pull(f, C, k, [x, y], min = 8) {
  if (f === 'l') { const o = C[1 - k], e = straight(o, [x, y]); return len(sub(e, o)) < min ? C : k ? [o, e] : [e, o]; }
  const O = C[(k + 2) % 4], p = C[(k + 1) % 4], q = C[(k + 3) % 4], e1 = sub(p, O), e2 = sub(q, O), l1 = len(e1) || 1, l2 = len(e2) || 1, d = sub([x, y], O);
  let a = Math.max(min, dot(d, e1) / l1), b = Math.max(min, dot(d, e2) / l2); if (f === 'o' && Math.abs(l1 - l2) < .1 + .004 * l1) a = b = (a + b) / 2;
  const u = e1.map(v => v / l1 * a), w = e2.map(v => v / l2 * b), out = []; out[(k + 2) % 4] = O; out[(k + 1) % 4] = [O[0] + u[0], O[1] + u[1]]; out[(k + 3) % 4] = [O[0] + w[0], O[1] + w[1]]; out[k] = [O[0] + u[0] + w[0], O[1] + u[1] + w[1]];
  return out;
}
