// Unir el mismo cuaderno de dos dispositivos sin perder nada. Sin pantalla ni base de datos: se prueba solo (pruebas/sync.mjs).
// Cada cosa escrita se reconoce por su contenido (`keys`), así que los cuadernos de antes valen tal cual.
// De cada cuaderno se recuerda {live, dead}: lo que había en el último intercambio y lo que se ha quitado desde siempre.
// Con eso se distingue «no lo tengo porque lo borré» de «no lo tengo porque no lo he visto», sin importar el orden
// en que lleguen los archivos, si llegan dos veces o si son antiguos. Cambiar algo = quitar lo viejo y poner lo nuevo.
// Si algo borrado vuelve (deshacer, versión anterior), lleva una marca nueva detrás de «~» para que no se borre otra vez.
// st: {id, pages:{live,dead}, order:[momento, ids], f:{campo:[valor, momento]}, pg:{página:{live,dead,f}}}

const canon = v => Array.isArray(v) ? `[${v.map(x => x === undefined ? 'null' : canon(x)).join()}]` : v && typeof v === 'object' ? `{${Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join()}}` : JSON.stringify(v) ?? 'null';
function hash(text, nums = []) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  const add = c => { a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); a ^= b >>> 15; };
  for (let i = 0; i < text.length; i++) add(text.charCodeAt(i));
  for (const n of nums) add(n | 0);
  a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
export const sign = v => hash(canon(v));
// Nombre de cada cosa de la página. Las pizarras se desplazan al crecer (page.ox, page.oy): se descuenta para que no parezca otra.
export function keys(page) {
  const seen = new Map(), X = page.ox || 0, Y = page.oy || 0, n = v => Math.round(v * 1000);
  return page.items.map(i => {
    const { p, x, y, ...rest } = i, nums = p ? p.map((v, k) => n(k % 3 === 0 ? v - X : k % 3 === 1 ? v - Y : v)) : [n(x - X), n(y - Y)];
    const h = hash(canon(rest), nums), c = (seen.get(h) || 0) + 1; seen.set(h, c); return c > 1 ? `${h}.${c}` : h;
  });
}
const base = t => t.split('~')[0], fresh = k => `${k}~${Math.random().toString(36).slice(2, 9)}`, none = () => ({ live: [], dead: [] });
// `bin`: página en la papelera; lo que el otro lado ya había borrado de ella no cuenta como vuelto a poner.
function stampSet(ks, old = none(), bin) {
  const had = new Map(old.live.map(t => [base(t), t])), gone = new Set(old.dead.map(base)), live = ks.filter(k => !bin || had.has(k) || !gone.has(k)).map(k => had.get(k) ?? (gone.has(k) ? fresh(k) : k)), now = new Set(live);
  return { live, dead: [...new Set([...old.dead, ...old.live.filter(t => !now.has(t))])] };
}
function joinSet(a = none(), b = none()) {
  const dead = new Set([...a.dead, ...b.dead]), by = new Map();
  for (const t of [...a.live, ...b.live]) {
    if (dead.has(t)) continue;
    const k = base(t), o = by.get(k); if (o === undefined || o === t) { by.set(k, t); continue; }
    dead.add(o < t ? t : o); by.set(k, o < t ? o : t);
  }
  // Con tres dispositivos, cada uno puede haber descartado la marca del otro: si los dos lo tienen puesto, se queda.
  const other = new Set(b.live.map(base)); for (const t of a.live) { const k = base(t); if (!by.has(k) && other.has(k)) by.set(k, fresh(k)); }
  return { by, dead };
}
// Lo que no es una lista: nombre, portada, papel… Gana el cambio más reciente.
const pickOut = (o, skip) => Object.fromEntries(Object.entries(o).filter(([k, v]) => v !== undefined && !skip.includes(k)));
const SHEET = ['w', 'h', 'paper', 'tint', 'tpl', 'under', 'pdf', 'inf'];
const bookF = nb => pickOut(nb, ['id', 'pageIds', 'created', 'updated', 'trash']);
const pageF = p => ({ sheet: Object.fromEntries(SHEET.filter(k => p[k] !== undefined && !(p.inf && (k === 'w' || k === 'h'))).map(k => [k, p[k]])), ...pickOut(p, [...SHEET, 'id', 'nb', 'items', 'trash', 'at', 'auto', 'ox', 'oy']) });
function stampF(now, old, t) {
  const f = {}; for (const k of new Set([...Object.keys(now), ...Object.keys(old || {})])) { const h = sign(now[k] ?? null), o = old?.[k]; f[k] = o ? o[0] === h ? o : [h, Math.max(o[1] + 1, t)] : [h, old ? t : 0]; }
  return f;
}
// Devuelve los valores, sus marcas y si ha cambiado algo de `a` o queda algo de `a` que `b` no tiene.
function joinF(va, fa, vb, fb, bNewer) {
  const v = {}, f = {}; let got = false, kept = false;
  for (const k of new Set([...Object.keys(fa), ...Object.keys(fb)])) {
    const a = fa[k], b = fb[k], diff = a?.[0] !== b?.[0], useB = !a || b && (b[1] > a[1] || b[1] === a[1] && diff && (bNewer ?? b[0] > a[0]));
    f[k] = useB ? b : a; const x = (useB ? vb : va)[k]; if (x !== undefined) v[k] = x;
    if (diff && useB) got = true; if (diff && !useB) kept = true;
  }
  return { v, f, got, kept };
}
// Las notas de una asignatura (folder.marks, ver notas.js) se reparten en trozos, para que una nota puesta en cada dispositivo no pise la del otro:
// m:goal, m:order, m:<parte> = [nombre], y de cada parte w, min, b (la casilla que puede contar sola), d (no todas valen lo mismo), n:<casilla> = [nota], v:<casilla> = [lo que vale] y t:<casilla> = [nombre].
// Un trozo nuevo obliga a subir `v` en makePass: una app que no lo conozca lo perdería y lo daría por quitado.
function spread({ marks, ...f }) {
  if (!marks) return f;
  f['m:goal'] = marks.goal; f['m:order'] = marks.parts.map(p => p.id);
  for (const p of marks.parts) { const k = `m:${p.id}`; Object.assign(f, { [k]: [p.name], [k + ':w']: p.w, [k + ':min']: p.min, [k + ':b']: p.b, [k + ':d']: p.v ? 1 : undefined }); p.n.forEach((x, n) => { f[`${k}:n:${n}`] = [x]; if (p.v) f[`${k}:v:${n}`] = [p.v[n] ?? null]; if (p.t?.[n]) f[`${k}:t:${n}`] = [p.t[n]]; }); }
  return f;
}
function gather(v, at) {
  const f = {}, m = {}; for (const [k, x] of Object.entries(v)) k.startsWith('m:') ? m[k.slice(2)] = x : f[k] = x;
  const own = Object.keys(m).filter(k => !k.includes(':') && k !== 'goal' && k !== 'order'), order = [...(m.order || []).filter(i => own.includes(i)), ...own.filter(i => !m.order?.includes(i)).sort()];
  if (!order.length) return f;
  const parts = order.map(id => {
    const ks = Object.keys(m).filter(k => k.startsWith(id + ':n:')).map(k => +k.split(':')[2]).sort((a, b) => a - b), get = (t, k) => m[`${id}:${t}:${k}`]?.[0] ?? null;
    return { id, name: m[id][0], w: m[id + ':w'] ?? null, n: ks.length ? ks.map(k => get('n', k)) : [null], ...(m[id + ':min'] ? { min: m[id + ':min'] } : {}), ...(Number.isInteger(m[id + ':b']) ? { b: m[id + ':b'] } : {}), ...(ks.some(k => get('t', k)) ? { t: ks.map(k => get('t', k)) } : {}), ...(m[id + ':d'] ? { v: ks.length ? ks.map(k => get('v', k)) : [null] } : {}) };
  });
  return { ...f, marks: { goal: m.goal ?? 5, parts, at } };
}
// Las notas llevan la hora a la que se cambiaron (marks.at, y `noted` para lo de la carrera); lo demás, la del envío.
const CAREER = ['term', 'credits', 'final', 'only', 'out', 'gone'], noteKey = k => k.startsWith('m:') || CAREER.includes(k);
export function stampFolder(f, old, now) {
  const v = pickOut(spread(f), ['id', 'created', 'trash', 'noted']), all = stampF(v, old, now); if (!old) return all;
  const then = t => t ? stampF(v, old, Math.min(t, now)) : all, m = then(f.marks?.at || f.noted), c = then(f.noted); for (const k of Object.keys(all)) if (noteKey(k)) all[k] = (k.startsWith('m:') ? m : c)[k]; return all;
}
// got: ha cambiado algo aquí · marks: han cambiado las notas · news: aquí hay notas que el otro no tiene
export function joinFolder(a, fa, b, fb) {
  const A = spread(a), r = joinF(A, fa, spread(b), fb), ks = Object.keys(r.f).filter(noteKey), noted = Math.max(a.noted || 0, b.noted || 0), differ = o => ks.some(k => o[k]?.[0] !== r.f[k][0] && (o[k] || r.f[k][0] !== sign(null)));
  return { folder: { ...gather({ ...pickOut(A, Object.keys(r.f)), ...r.v }, Math.max(a.marks?.at || 0, b.marks?.at || 0)), ...(noted ? { noted } : {}) }, f: r.f, got: r.got, marks: differ(fa), news: differ(fb) };
}

const sameOrder = (a, b) => { const A = new Set(a), B = new Set(b); return a.filter(x => B.has(x)).join() === b.filter(x => A.has(x)).join(); };
// Pone al día lo que se recuerda de un cuaderno. `pages`: todas sus páginas guardadas, también las de la papelera.
export function stamp(nb, pages, st, now = Date.now()) {
  const have = new Set(pages.map(p => p.id)), ids = nb.pageIds.filter(i => have.has(i)), t = st ? nb.updated || now : 0, pg = { ...st?.pg };
  for (const p of pages) pg[p.id] = { ...stampSet(keys(p), pg[p.id], p.trash), f: stampF(pageF(p), pg[p.id]?.f, t) };
  const order = st?.order && sameOrder(st.order[1], ids) ? [st.order[0], ids] : [st?.order ? Math.max(st.order[0] + 1, t) : 0, ids];
  return { ...st, id: nb.id, pages: stampSet(ids, st?.pages), order, f: stampF(bookF(nb), st?.f, t), pg };
}
// Mete en `list` lo que falta de `extra`, cada cosa detrás de la que llevaba delante.
function weave(list, extra) {
  const out = [...list]; let prev = null;
  for (const x of extra) { if (!out.includes(x)) out.splice(prev === null ? 0 : out.indexOf(prev) + 1, 0, x); prev = x; }
  return out;
}
function joinPage(id, pa, sa, pb, sb, bNewer, { place, height }) {
  const set = joinSet(sa, sb), A = pa || { ...pb, items: [] }, dx = (A.ox || 0) - (pb?.ox || 0), dy = (A.oy || 0) - (pb?.oy || 0);
  const ka = pa ? keys(pa) : [], kb = pb ? keys(pb) : [], mine = new Map(ka.map((k, n) => [k, pa.items[n]]));
  const his = new Map(kb.map((k, n) => [k, pb.items[n]])), at = k => mine.get(k) || (dx || dy ? place(his.get(k), dx, dy) : his.get(k));
  // El orden es el de la versión más reciente; lo que solo está en la otra va detrás, encima de lo demás.
  const order = [...new Set((bNewer ? [...kb, ...ka] : [...ka, ...kb]).filter(k => set.by.has(k)))];
  let list = order.map(k => ({ k, i: at(k), tag: set.by.get(k) }));
  // El mismo texto cambiado en los dos sitios: quedan los dos, uno debajo del otro.
  const knows = s => new Set([...s?.live || [], ...s?.dead || []]), inA = knows(sa), inB = knows(sb), texts = list.filter(x => x.i.t === 't');
  let moved = false;
  for (const x of texts) for (const y of texts) if (x !== y && Math.abs(x.i.x - y.i.x) < 2 && Math.abs(x.i.y - y.i.y) < 2 && inA.has(x.tag) && !inB.has(x.tag) && inB.has(y.tag) && !inA.has(y.tag)) {
    const [up, low] = order.indexOf(x.k) < order.indexOf(y.k) ? [x, y] : [y, x]; low.i = place(low.i, 0, height(up.i) + 6); set.dead.add(low.tag); low.tag = null; moved = true;
  }
  const f = joinF(pa ? pageF(pa) : {}, pa ? sa.f : {}, pb ? pageF(pb) : {}, pb ? sb.f : {}, bNewer), { sheet, ...rest } = f.v;
  const page = { id, nb: A.nb, ...sheet, ...rest, items: list.map(x => x.i) }; for (const k of ['ox', 'oy', 'auto']) if (A[k] !== undefined) page[k] = A[k];
  if (page.inf) { page.w = Math.max(pa?.w || 0, (pb?.w || 0) + dx); page.h = Math.max(pa?.h || 0, (pb?.h || 0) + dy); }
  if (moved) { const ks = keys(page); list.forEach((x, n) => { x.tag ??= fresh(ks[n]); }); }
  const live = list.map(x => x.tag), all = new Set(live), b = new Set(sb?.live || []);
  const same = !moved && pa && !f.got && ka.length === order.length && ka.every((k, n) => k === order[n]);
  return { page: same ? pa : page, st: { live, dead: [...set.dead], f: f.f }, got: !same, kept: f.kept || live.some(t => !b.has(t)) || [...b].some(t => !all.has(t)) };
}
// Une `b`, lo que llega, con `a`, lo de aquí. Los dos: {nb, pages, st}, con `st` recién puesto al día.
// Devuelve cuaderno, páginas que cambian, páginas que van a la papelera, `changed` (ha llegado algo) y `news` (aquí hay algo que el otro no tiene).
export function join(a, b, tool) {
  const A = new Map(a.pages.map(p => [p.id, p])), B = new Map(b.pages.map(p => [p.id, p])), now = tool.now || Date.now();
  const bNewer = b.nb.updated > a.nb.updated || b.nb.updated === a.nb.updated && canon(bookF(b.nb)) > canon(bookF(a.nb));
  const set = joinSet(a.st.pages, b.st.pages), la = new Map(a.st.pages.live.map(t => [base(t), t])), lb = new Map(b.st.pages.live.map(t => [base(t), t]));
  // Una página quitada en un sitio y escrita en el otro se queda.
  const revive = id => { set.by.set(id, fresh(id)); };
  for (const id of new Set([...la.keys(), ...lb.keys()])) {
    if (set.by.has(id) || la.has(id) && lb.has(id)) continue;
    const [own, far] = la.has(id) ? [a, b] : [b, a], k = far.st.pg[id], known = new Set([...k?.live || [], ...k?.dead || []]);
    if (own.st.pg[id]?.live.some(t => !known.has(t))) revive(id);
  }
  const order = { a: a.st.order[1].filter(i => set.by.has(i)), b: b.st.order[1].filter(i => set.by.has(i)) };
  if (!order.a.length && !order.b.length && a.nb.pageIds[0]) { revive(a.nb.pageIds[0]); order.a = [a.nb.pageIds[0]]; } // nunca queda sin páginas
  const useB = b.st.order[0] > a.st.order[0] || b.st.order[0] === a.st.order[0] && (b.nb.updated === a.nb.updated ? order.b.join() > order.a.join() : bNewer), when = Math.max(a.st.order[0], b.st.order[0]);
  let ids = useB ? weave(order.b, order.a) : weave(order.a, order.b);
  const pg = { ...b.st.pg, ...a.st.pg }, pages = new Map(); let changed = false, news = false;
  for (const id of ids) pages.set(id, joinPage(id, A.get(id), a.st.pg[id], B.get(id), b.st.pg[id], bNewer, tool));
  // Las páginas automáticas que nadie ha usado no se acumulan: sobran si vienen de un solo lado y no son la última.
  const both = id => (la.has(id) || a.st.pages.dead.some(t => base(t) === id)) && (lb.has(id) || b.st.pages.dead.some(t => base(t) === id)), blank = id => { const p = pages.get(id)?.page; return p?.auto && !p.items.length && !p.star && !p.tags?.length; };
  for (let n = ids.length - 1; n >= 0; n--) if (blank(ids[n]) && !both(ids[n]) && (n < ids.length - 1 || n && blank(ids[n - 1]))) { const id = ids[n]; set.dead.add(set.by.get(id)); set.by.delete(id); pages.delete(id); ids.splice(n, 1); }
  const put = [], bin = [], wipe = [];
  // De una página que ya no está en ninguno de los dos se recuerda todo lo que tuvo, para que un archivo antiguo no la devuelva.
  for (const id of Object.keys(pg)) if (!pages.has(id)) { const x = a.st.pg[id], y = b.st.pg[id]; if (!x || !y) continue; const dead = new Set([...x.dead, ...y.dead, ...y.live.filter(t => !x.live.includes(t))]); pg[id] = { ...x, live: x.live.filter(t => !dead.has(t)), dead: [...dead] }; }
  for (const [id, r] of pages) { pg[id] = r.st; const back = A.get(id)?.trash; if (r.got || back) { const { trash, at, ...p } = { ...r.page, nb: a.nb.id }; put.push(p); changed = true; } if (r.kept) news = true; }
  a.nb.pageIds.forEach((id, at) => { const p = A.get(id); if (!p || pages.has(id)) return; changed = true; p.auto && !p.items.length ? wipe.push(id) : bin.push({ ...p, trash: now, at }); });
  const f = joinF(bookF(a.nb), a.st.f, bookF(b.nb), b.st.f, bNewer);
  if (f.got || ids.join() !== a.nb.pageIds.join()) changed = true;
  if (f.kept || ids.join() !== b.st.order[1].join() || ids.some(i => set.by.get(i) !== lb.get(i))) news = true;
  const last = Math.max(a.nb.updated, b.nb.updated), updated = changed && last <= a.nb.updated ? a.nb.updated + 1 : last;
  const nb = { ...f.v, id: a.nb.id, created: Math.min(a.nb.created, b.nb.created), pageIds: ids, updated };
  return { nb: changed ? nb : a.nb, put, bin, wipe, changed, news, st: { ...a.st, pages: { live: ids.map(i => set.by.get(i)), dead: [...set.dead] }, order: [when, ids], f: f.f, pg } };
}
