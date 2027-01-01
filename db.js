// Guardado local en el dispositivo (IndexedDB).
// folders {id,name,color,created} · notebooks {id,folderId,name,color,paper,pageIds,pdf?,created,updated}
// pages {id,nb,w,h,paper,pdf?:{blob,n},items[]} · blobs {id,type,data:ArrayBuffer}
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
  return new Promise((ok, ko) => {
    const t = db.transaction(STORES, 'readwrite');
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => ko(t.error || new Error('No se pudo guardar'));
    for (const [op, s, v] of ops) op === 'put' ? t.objectStore(s).put(v) : t.objectStore(s).delete(v);
  });
}
export const put = (s, v) => write([['put', s, v]]);
export const uid = () => crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);

// Borra imágenes y PDF que ya no usa ninguna página. Solo se llama al arrancar,
// cuando todavía no hay historial de deshacer que pueda necesitarlos.
export async function sweep() {
  const used = new Set();
  for (const p of await all('pages')) {
    if (p.pdf) used.add(p.pdf.blob);
    for (const i of p.items) if (i.blob) used.add(i.blob);
  }
  for (const n of await all('notebooks')) if (n.cover?.img) used.add(n.cover.img);
  const dead = (await keys('blobs')).filter(k => !used.has(k));
  if (dead.length) await write(dead.map(k => ['del', 'blobs', k]));
}
