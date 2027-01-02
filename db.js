// Guardado local en el dispositivo (IndexedDB).
// folders {id,name,color,parts?,created} · notebooks {id,folderId,part?,name,color,paper,pageIds,pdf?,created,updated}
// pages {id,nb,w,h,paper,pdf?:{blob,n},under?:[] (debajo de lo escrito: hoja escaneada o plantilla; la goma no lo toca),tpl?,tags?:[nombres],items[]} · blobs {id,type,data:ArrayBuffer}
const STORES = ['folders', 'notebooks', 'pages', 'blobs'];
let dbp;

export function open() {
  return dbp ??= new Promise((ok, ko) => {
    const r = indexedDB.open('apuntes', 1);
    r.onupgradeneeded = () => {
      for (const s of STORES) r.result.createObjectStore(s, { keyPath: 'id' });
      r.transaction.objectStore('pages').createIndex('nb', 'nb');
    };
    r.onsuccess = () => {
      r.result.onclose = () => { dbp = null; };
      r.result.onversionchange = () => { r.result.close(); dbp = null; };
      ok(r.result);
    };
    r.onerror = () => { dbp = null; ko(r.error); };
    r.onblocked = () => ko(new Error('La app está abierta en otra pestaña.'));
  });
}

const wrap = r => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
export const get = async (s, id) => wrap((await open()).transaction(s).objectStore(s).get(id));
export const all = async s => wrap((await open()).transaction(s).objectStore(s).getAll());
export const keys = async s => wrap((await open()).transaction(s).objectStore(s).getAllKeys());
export const pagesOf = async nb => wrap((await open()).transaction('pages').objectStore('pages').index('nb').getAll(nb));

// Varias escrituras en un solo paso: o se guardan todas o ninguna.
// ops: [['put', store, value] | ['del', store, id]]
export async function write(ops) {
  const db = await open();
  await new Promise((ok, ko) => {
    const t = db.transaction(STORES, 'readwrite');
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => ko(t.error || new Error('No se pudo guardar'));
    for (const [op, s, v] of ops) op === 'put' ? t.objectStore(s).put(v) : t.objectStore(s).delete(v);
  });
  link.tell(ops);
}
// Resumen de cada página, para no volver a leer todos los apuntes cada vez que se pasa por el inicio.
// Se hace una vez al abrir, por tandas, y luego lo ponen al día las propias escrituras (también las del segundo cuaderno).
let idx = null, job = null, late = null;
const brief = p => {
  const o = { id: p.id, nb: p.nb, trash: p.trash, tags: p.tags || [], n: p.items.length, ink: 0, table: 0, texts: [], qs: [], blobs: pageBlobs(p) };
  p.items.forEach((i, at) => { if (i.t === 's') o.ink++; else if (i.t === 't') o.texts.push(i.text); else if (i.t === 'g') o.table = 1; else if (i.t === 'q') o.qs.push({ i: { ...i }, at }); });
  return o;
};
export const note = ops => { if (!idx) return; for (const [op, s, v] of ops) if (s === 'pages') { const id = op === 'put' ? v.id : v; late?.add(id); op === 'put' ? idx.set(id, brief(v)) : idx.delete(id); } };
export const link = { tell: note };
export const indexed = () => !!idx && !job;
export function pageIndex() {
  if (job) return job; if (idx) return Promise.resolve(idx);
  idx = new Map(); late = new Set();
  return job = (async () => {
    for (let last = null; ;) {
      const some = await wrap((await open()).transaction('pages').objectStore('pages').getAll(last === null ? null : IDBKeyRange.lowerBound(last, true), 40));
      for (const p of some) if (!late.has(p.id)) idx.set(p.id, brief(p));
      if (some.length < 40) break; last = some.at(-1).id;
    }
    return idx;
  })().catch(e => { idx = null; throw e; }).finally(() => { job = late = null; });
}
export const put = (s, v) => write([['put', s, v]]);
export const uid = () => crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);

// Vacía de la papelera lo que lleve más de 30 días (o todo). Una página eliminada sigue guardada con `trash`, fuera de pageIds.
export async function purge(before = Date.now() - 30 * 864e5) {
  const [fs, ns, ix] = await Promise.all([all('folders'), all('notebooks'), pageIndex()]), ps = [...ix.values()], old = x => x.trash && x.trash < before, dead = new Set(ns.filter(old).map(n => n.id));
  const keep = new Set(ns.filter(n => !dead.has(n.id)).map(n => n.folderId));
  const ops = [...[...dead].map(id => ['del', 'notebooks', id]), ...ps.filter(p => dead.has(p.nb) || old(p)).map(p => ['del', 'pages', p.id]), ...fs.filter(f => old(f) && !keep.has(f.id)).map(f => ['del', 'folders', f.id])];
  if (ops.length) await write(ops);
}

// ---- Versiones anteriores y plantillas ----
// Van en una base de datos aparte: la de los apuntes no cambia de formato.
// sync {id: cuaderno, ...} = lo que recuerda sync.js para unir cuadernos de dos dispositivos; con id '*', las asignaturas
// events {id, day, kind, …} = el calendario (cal.js)
// versions {id:[cuaderno, momento, nº de páginas], nb, pages} · refs {id, blobs: archivos que usa esa versión, got?: cuándo se guardó por recibir ese cuaderno de otro dispositivo} · templates {id,name,w,h,paper,tint,pdf,under}
let xp;
const extra = () => xp ??= new Promise((ok, ko) => {
  const r = indexedDB.open('apuntes-mas', 3);
  r.onupgradeneeded = () => { for (const s of ['versions', 'refs', 'templates', 'sync', 'events']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); };
  r.onsuccess = () => { r.result.onclose = () => { xp = null; }; r.result.onversionchange = () => { r.result.close(); xp = null; }; ok(r.result); };
  r.onerror = () => { xp = null; ko(r.error); };
  r.onblocked = () => { xp = null; ko(new Error('La app está abierta en otra pestaña.')); };
});
const xtx = async (stores, f) => { const t = (await extra()).transaction(stores, 'readwrite'); return new Promise((ok, ko) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => ko(t.error || new Error('No se pudo guardar')); f(t); }); };
const xall = async (s, range) => wrap((await extra()).transaction(s).objectStore(s).getAll(range));
export const templates = () => xall('templates');
export const putTemplate = t => xtx(['templates'], x => x.objectStore('templates').put(t));
export const delTemplate = id => xtx(['templates'], x => x.objectStore('templates').delete(id));
export const syncs = () => xall('sync');
export const syncOf = async id => wrap((await extra()).transaction('sync').objectStore('sync').get(id));
export const putSync = list => xtx(['sync'], x => { for (const s of list) x.objectStore('sync').put(s); });
export const events = () => xall('events');
export const putEvents = list => xtx(['events'], x => { for (const e of list) x.objectStore('events').put(e); });
const ofBook = nb => IDBKeyRange.bound([nb], [nb, []]);
// Momentos guardados de un cuaderno, del más nuevo al más antiguo.
export const versionsOf = async nb => (await wrap((await extra()).transaction('versions').objectStore('versions').getAllKeys(ofBook(nb)))).sort((a, b) => b[1] - a[1]);
export const version = async id => wrap((await extra()).transaction('versions').objectStore('versions').get(id));
export const pageBlobs = p => [...(p.pdf ? [p.pdf.blob] : []), ...[...p.items, ...p.under || []].flatMap(i => i.blob ? [i.blob] : [])];
// Se guardan las 4 últimas y, de antes, una por día, hasta 12 por cuaderno.
// Las que se guardan al recibir un cuaderno (`got`) están además en la papelera, y esa semana no las quita nadie.
const WEEK = 7 * 864e5, recent = r => r.got > Date.now() - WEEK;
export async function keepVersion(nb, pages, got) {
  if (!pages.some(p => p.items.length)) return;
  const refs = await xall('refs', ofBook(nb.id)), same = refs.find(r => r.id[1] === nb.updated);
  if (same) { if (got) await xtx(['refs'], t => t.objectStore('refs').put({ ...same, got })); return; }
  const id = [nb.id, nb.updated, pages.length], safe = refs.filter(recent).map(r => r.id);
  const days = new Set(), all = [id, ...refs.map(r => r.id)].sort((a, b) => b[1] - a[1]), stay = all.filter((k, i) => { const d = new Date(k[1]).toDateString(), first = !days.has(d); days.add(d); return i < 4 || first; }).slice(0, 12);
  await xtx(['versions', 'refs'], t => {
    t.objectStore('versions').put({ id, nb, pages }); t.objectStore('refs').put({ id, blobs: [...new Set(pages.flatMap(pageBlobs))], ...(got ? { got } : {}) });
    for (const k of all) if (!stay.includes(k) && !safe.includes(k) && !(got && k === id)) for (const s of ['versions', 'refs']) t.objectStore(s).delete(k);
  });
}
// Las copias de la papelera, de la más nueva a la más antigua.
export const copies = async () => (await xall('refs')).filter(recent).sort((a, b) => b.got - a.got);
export const dropVersions = ids => xtx(['versions', 'refs'], t => { for (const k of ids) for (const s of ['versions', 'refs']) t.objectStore(s).delete(k); });

// Borra imágenes y PDF que ya no usa ninguna página. Solo se llama al arrancar,
// cuando todavía no hay historial de deshacer que pueda necesitarlos.
export async function sweep() {
  const used = new Set();
  for (const p of (await pageIndex()).values()) for (const b of p.blobs) used.add(b);
  const nbs = await all('notebooks'), ids = new Set(nbs.map(n => n.id)), refs = await xall('refs'), lost = refs.filter(r => !ids.has(r.id[0]));
  if (lost.length) await xtx(['versions', 'refs'], t => { for (const r of lost) for (const s of ['versions', 'refs']) t.objectStore(s).delete(r.id); });
  for (const r of refs) if (ids.has(r.id[0])) for (const b of r.blobs) used.add(b);
  for (const t of await templates()) for (const b of pageBlobs({ items: [], ...t })) used.add(b);
  for (const n of nbs) { if (n.cover?.img) used.add(n.cover.img); for (const a of n.audio || []) used.add(a.blob); }
  const dead = (await keys('blobs')).filter(k => !used.has(k));
  if (dead.length) await write(dead.map(k => ['del', 'blobs', k]));
}
