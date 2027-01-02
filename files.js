// PDF (abrir y exportar), imágenes y copias de seguridad.
import * as db from './db.js';
import * as D from './draw.js';
import * as Y from './sync.js';
import { joinEvents } from './cal.js';

const V = new URL('./vendor/', import.meta.url).href;
let lib;
const pdfjs = () => lib ??= import('./vendor/pdf.min.mjs').then(m => {
  m.GlobalWorkerOptions.workerSrc = V + 'pdf.worker.min.mjs';
  return m;
}).catch(e => { lib = null; throw e; });
let plib;
const pdfLib = () => plib ??= new Promise((ok, ko) => {
  const s = document.createElement('script');
  s.src = V + 'pdf-lib.min.js'; s.onload = () => ok(window.PDFLib);
  s.onerror = () => { plib = null; ko(new Error('No se pudo cargar el exportador')); };
  document.head.append(s);
});

const openPdf = async data => (await pdfjs()).getDocument({
  data: new Uint8Array(data.slice(0)), isEvalSupported: false,
  cMapUrl: V + 'cmaps/', cMapPacked: true, standardFontDataUrl: V + 'standard_fonts/'
}).promise;

// Un solo PDF abierto a la vez: los PDF grandes ocupan mucha memoria.
let cur = { id: null, doc: null };
async function docOf(id) {
  if (cur.id !== id) {
    const old = cur.doc;
    const doc = db.get('blobs', id).then(b => { if (!b) throw new Error('Falta el PDF'); return openPdf(b.data); });
    cur = { id, doc };
    doc.catch(() => { if (cur.doc === doc) cur = { id: null, doc: null }; });
    old?.then(d => d.destroy()).catch(() => {});
  }
  return cur.doc;
}
// Pinta la página, o solo el trozo que empieza en (x,y). Devuelve false si se ha cancelado.
export async function renderPdfPage(ref, canvas, k, x = 0, y = 0, onTask) {
  const page = await (await docOf(ref.blob)).getPage(ref.n);
  const viewport = page.getViewport({ scale: k, offsetX: -x * k, offsetY: -y * k });
  const c = canvas.getContext('2d');
  const task = page.render({ canvasContext: c, viewport });
  onTask?.(task);
  try { await task.promise; } catch (e) { if (e?.name === 'RenderingCancelledException') return false; throw e; }
  page.cleanup();
  return true;
}

// Primera página de un PDF, para usarla de papel.
export async function pdfSheet(file) {
  const data = await file.arrayBuffer(); let doc;
  try { doc = await openPdf(data); } catch { throw new Error('No se ha podido abrir ese PDF.'); }
  const v = (await doc.getPage(1)).getViewport({ scale: 1 }), blob = db.uid(); doc.destroy();
  await db.put('blobs', { id: blob, type: 'application/pdf', data });
  return { w: v.width, h: v.height, paper: 'liso', pdf: { blob, n: 1 } };
}
export async function importPdf(file, folderId, color, part) {
  const data = await file.arrayBuffer();
  let doc;
  try { doc = await openPdf(data); }
  catch (e) { throw new Error(e?.name === 'PasswordException' ? 'Ese PDF tiene contraseña. Quítasela y vuelve a probar.' : 'No se ha podido abrir ese PDF.'); }
  const blob = db.uid(), id = db.uid(), now = Date.now(), ops = [['put', 'blobs', { id: blob, type: 'application/pdf', data }]], pageIds = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const v = (await doc.getPage(n)).getViewport({ scale: 1 }), pid = db.uid();
    pageIds.push(pid);
    ops.push(['put', 'pages', { id: pid, nb: id, w: v.width, h: v.height, paper: 'liso', pdf: { blob, n }, items: [] }]);
  }
  doc.destroy();
  const nb = { id, folderId, ...(part ? { part } : {}), name: file.name.replace(/\.pdf$/i, '') || 'PDF', color, paper: 'liso', isPdf: true, pageIds, created: now, updated: now };
  ops.push(['put', 'notebooks', nb]);
  await db.write(ops);
  return nb;
}

// Reduce la imagen a un tamaño razonable y la pasa a JPG o PNG.
export async function storeImage(file, max = 3200) {
  const cv = await openImage(file, max);
  return storeCanvas(cv, file.type === 'image/png' ? 'image/png' : 'image/jpeg');
}
export async function openImage(file, max) {
  const url = URL.createObjectURL(file), im = new Image();
  im.src = url;
  try { await im.decode(); } catch { throw new Error('No se ha podido abrir esa imagen.'); } finally { URL.revokeObjectURL(url); }
  const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(im.naturalWidth * k)); cv.height = Math.max(1, Math.round(im.naturalHeight * k));
  cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
  return cv;
}
export async function storeCanvas(cv, type = 'image/jpeg') {
  const out = await new Promise(r => cv.toBlob(r, type, .92));
  if (!out) throw new Error('No se ha podido preparar esa imagen.');
  const id = db.uid();
  await db.put('blobs', { id, type: out.type, data: await out.arrayBuffer() });
  return { blob: id, w: cv.width, h: cv.height };
}

// ---- Exportar a PDF ----
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
// Pasa de la página tal como se ve a las coordenadas internas del PDF original (giros y recortes).
const toUser = (b, rot) => ({
  0: [1, 0, 0, 1, b.x, b.y], 90: [0, 1, -1, 0, b.x + b.width, b.y],
  180: [-1, 0, 0, -1, b.x + b.width, b.y + b.height], 270: [0, -1, 1, 0, b.x, b.y + b.height]
})[((rot % 360) + 360) % 360];

// El trazo como una sola figura rellena, igual que en la pantalla.
const n2 = v => Math.round(v * 1000) / 1000;
function fillOps(P, s, H, ops) {
  const M = (x, y) => ops.push(P.moveTo(n2(x), n2(H - y))), L = (x, y) => ops.push(P.lineTo(n2(x), n2(H - y))), C = (...a) => ops.push(P.appendBezierCurve(...a.map((v, i) => n2(i % 2 ? H - v : v))));
  D.shape(s, {
    quad(a, b, c, d, e, f, g, h) { M(a, b); L(c, d); L(e, f); L(g, h); ops.push(P.closePath()); },
    disc(x, y, r) { const k = r * .5523; M(x + r, y); C(x + r, y + k, x + k, y + r, x, y + r); C(x - k, y + r, x - r, y + k, x - r, y); C(x - r, y - k, x - k, y - r, x, y - r); C(x + k, y - r, x + r, y - k, x + r, y); ops.push(P.closePath()); }
  });
  ops.push(P.fill());
}

// El papel tal como se ve en la app. Los puntos son líneas discontinuas de extremos redondos: así una pizarra enorme no pesa.
function paperOps(P, pg, foot) {
  const H = pg.h, ops = [P.setFillingRgbColor(...hex(pg.tint || '#ffffff')), P.rectangle(0, 0, pg.w, H), P.fill()], { lines, dots, g, gx, gy } = D.paperMarks(pg.paper, pg.w, H, pg.at);
  if (foot) { const y = D.footLine(pg.paper, H); ops.push(P.rectangle(0, H - y, pg.w, y), P.clip(), P.endPath()); }
  ops.push(P.setStrokingRgbColor(...hex(D.LINE_COLOR)));
  for (const w of new Set(lines.map(l => l[4] || .6))) {
    ops.push(P.setLineWidth(w));
    for (const [a, b, c, d, n] of lines) if ((n || .6) === w) ops.push(P.moveTo(n2(a), n2(H - b)), P.lineTo(n2(c), n2(H - d)));
    ops.push(P.stroke());
  }
  if (dots.length) {
    ops.push(P.setStrokingRgbColor(...hex(D.DOT_COLOR)), P.setLineCap(1), P.setLineWidth(1.8), P.setDashPattern([.01, n2(g - .01)], 0));
    for (let y = gy; y < H; y += g) ops.push(P.moveTo(n2(gx), n2(H - y)), P.lineTo(pg.w, n2(H - y)));
    ops.push(P.stroke());
  }
  return ops;
}

// number(página): el número que lleva abajo, o nada. paper: con el papel de la app detrás; si no, fondo liso.
export async function exportPdf(nb, onStep = () => {}, number = () => '', where = 'der', paper = false) {
  const P = await pdfLib(), out = await P.PDFDocument.create();
  const font = await out.embedFont(P.StandardFonts.Helvetica), bold = await out.embedFont(P.StandardFonts.HelveticaBold);
  const srcs = new Map(), pics = new Map(), backs = new Map();
  out.setTitle(nb.name);
  const pages = new Map((await db.pagesOf(nb.id)).map(p => [p.id, p]));
  let done = 0;
  for (const pid of nb.pageIds) {
    const own = pages.get(pid); if (!own) continue;
    const cut = own.inf ? D.crop(own) : own, pg = { ...cut, items: D.printed(cut) };
    let page, ctm = null;
    if (pg.pdf) {
      if (!srcs.has(pg.pdf.blob)) {
        const b = await db.get('blobs', pg.pdf.blob);
        srcs.set(pg.pdf.blob, await P.PDFDocument.load(b.data).catch(() => null));
      }
      const src = srcs.get(pg.pdf.blob);
      if (src) try {
        [page] = await out.copyPages(src, [pg.pdf.n - 1]);
        out.addPage(page);
        ctm = toUser(page.getCropBox(), page.getRotation().angle);
      } catch { page = null; }
      if (!page) { // PDF protegido o raro: se exporta como imagen
        const cv = document.createElement('canvas'), k = 2;
        cv.width = Math.floor(pg.w * k); cv.height = Math.floor(pg.h * k);
        await renderPdfPage(pg.pdf, cv, k);
        page = out.addPage([pg.w, pg.h]);
        page.drawImage(await out.embedJpg(cv.toDataURL('image/jpeg', .85)), { x: 0, y: 0, width: pg.w, height: pg.h });
        cv.width = 0;
      }
    } else page = out.addPage([pg.w, pg.h]);

    const H = pg.h, op = (...o) => page.pushOperators(...o);
    op(P.pushGraphicsState());
    if (ctm) op(P.concatTransformationMatrix(...ctm));
    // El papel es solo una guía para escribir: no sale si no se pide. Las páginas iguales comparten el mismo.
    if (paper && D.hasPaper(pg)) {
      const key = pg.inf ? pid : [pg.paper, pg.tint, pg.w, pg.h].join();
      if (!backs.has(key)) backs.set(key, out.context.register(out.context.formXObject(paperOps(P, pg, where && !pg.inf), { BBox: [0, 0, pg.w, H] })));
      op(P.drawObject(page.node.newXObject('Papel', backs.get(key))));
    }
    for (const layer of D.layers(pg.items)) {
    if (layer[0]?.t === 'n') for (const [f, x, y, w, h] of D.noteRects(layer[0])) op(P.setFillingRgbColor(...hex(f)), P.moveTo(x, H - y), P.lineTo(x + w, H - y), P.lineTo(x + w, H - y - h), P.lineTo(x, H - y - h), P.closePath(), P.fill());
    for (const i of layer) if (i.t === 'i') {
      if (!pics.has(i.blob)) {
        const b = await db.get('blobs', i.blob);
        pics.set(i.blob, b && await (b.type === 'image/png' ? out.embedPng(b.data) : out.embedJpg(b.data)));
      }
      const im = pics.get(i.blob);
      if (im) page.drawImage(im, { x: i.x, y: H - i.y - i.h, width: i.w, height: i.h });
    }
    for (const t of layer) if (t.t === 'g') {
      op(P.setStrokingRgbColor(...hex(t.c)), P.setLineCap(2), P.setLineWidth(t.size));
      for (const [a, b, x, y] of D.tableLines(t)) op(P.moveTo(a, H - b), P.lineTo(x, H - y));
      op(P.stroke());
    }
    for (const s of layer) if (D.filled(s)) {
      const gs = page.node.newExtGState('GS', out.context.obj({ Type: 'ExtGState', ca: D.FILL, BM: 'Multiply' })), ops = [];
      for (let i = 0; i < s.p.length; i += 3) ops.push((i ? P.lineTo : P.moveTo)(s.p[i], H - s.p[i + 1]));
      op(P.pushGraphicsState(), P.setGraphicsState(gs), P.setFillingRgbColor(...hex(s.bg)), ...ops, P.closePath(), P.fill(), P.popGraphicsState());
    }
    for (const s of layer) if (s.t === 's') {
      const col = hex(s.c);
      if (s.hl) {
        // Grupo transparente: dentro todo es opaco y se mezcla con la página una sola vez.
        const ops = [P.setFillingRgbColor(...col)];
        fillOps(P, s, H, ops);
        const form = out.context.register(out.context.formXObject(ops, { BBox: [0, 0, pg.w, H], Group: { Type: 'Group', S: 'Transparency', I: true, CS: 'DeviceRGB' } }));
        const gs = page.node.newExtGState('GS', out.context.obj({ Type: 'ExtGState', ca: .35, CA: .35, BM: 'Multiply' }));
        op(P.pushGraphicsState(), P.setGraphicsState(gs), P.drawObject(page.node.newXObject('HL', form)), P.popGraphicsState());
      } else {
        const ops = [P.setFillingRgbColor(...col)]; fillOps(P, s, H, ops);
        if (s.k === 'grafito') { // el PDF no lleva el grano: un solo tono, algo más claro
          const gs = page.node.newExtGState('GS', out.context.obj({ Type: 'ExtGState', ca: .78 }));
          op(P.pushGraphicsState(), P.setGraphicsState(gs)); ops.push(P.popGraphicsState());
        }
        for (const o of ops) op(o);
      }
    }
    for (const t of layer) if (t.t === 't') {
      const lines = D.textLines(t).map(l => l.trimEnd().replace(/\t/g, '    '));
      let ok = !t.f; // las demás letras van como imagen: el PDF no las tiene
      try { lines.forEach(l => font.encodeText(l)); } catch { ok = false; }
      if (ok) lines.forEach((l, n) => l && page.drawText(l, { x: t.x, y: H - D.baseline(t, n), size: t.size, font: t.b ? bold : font, color: P.rgb(...hex(t.c)) }));
      else { // símbolos o emojis que la letra del PDF no tiene: van como imagen
        const k = 4, pad = 4, h = D.textHeight(t) + pad * 2, w = t.w + pad * 2, cv = document.createElement('canvas');
        cv.width = w * k; cv.height = h * k;
        const c = cv.getContext('2d');
        c.scale(k, k); c.translate(pad - t.x, pad - t.y); D.drawText(c, t);
        page.drawImage(await out.embedPng(cv.toDataURL('image/png')), { x: t.x - pad, y: H - t.y - h + pad, width: w, height: h });
      }
    }
    }
    const no = String(number(own) || '');
    if (no) { const w = font.widthOfTextAtSize(no, 9); page.drawText(no, { x: where === 'cen' ? (pg.w - w) / 2 : pg.w - D.NUM_X - w, y: D.NUM_Y, size: 9, font, color: P.rgb(.54, .565, .64) }); }
    op(P.popGraphicsState());
    onStep(++done, nb.pageIds.length);
    await new Promise(r => setTimeout(r));
  }
  return new Blob([await out.save()], { type: 'application/pdf' });
}

// ---- Copia de seguridad ----
// Formato: "APUNTES1" + longitud del índice (uint32) + índice JSON + archivos uno detrás de otro.
const MAGIC = 'APUNTES1';
export async function makeBackup() {
  const [folders, notebooks, pages, ids, templates, sync, events] = await Promise.all([db.all('folders'), db.all('notebooks'), db.all('pages'), db.keys('blobs'), db.templates(), db.syncs(), db.events()]);
  const prefs = Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('ap-') && k !== 'ap-icon')); // gustos: colores, barra, ajustes
  return pack(MAGIC, { made: Date.now(), folders, notebooks, pages, templates, prefs, sync, events }, ids);
}
async function pack(magic, m, ids) {
  const blobs = [], parts = [];
  for (const id of ids) {
    const b = await db.get('blobs', id); if (!b) continue;
    blobs.push({ id, type: b.type, size: b.data.byteLength });
    parts.push(new Blob([b.data]));
  }
  const head = new TextEncoder().encode(JSON.stringify({ ...m, blobs }));
  return new Blob([magic, new Uint32Array([head.length]), head, ...parts], { type: 'application/octet-stream' });
}
// Sirve para los dos archivos de la app: la copia de seguridad y el envío entre dispositivos (`pass`).
export async function readBackup(file) {
  const bad = () => new Error('Ese archivo no es de APPuntes, o está dañado.'), magic = await file.slice(0, 8).text(), pass = magic === PASS;
  if (magic !== MAGIC && !pass) throw bad();
  const n = new Uint32Array(await file.slice(8, 12).arrayBuffer())[0];
  let m;
  try { m = JSON.parse(await file.slice(12, 12 + n).text()); } catch { throw bad(); }
  let at = 12 + n;
  for (const b of m.blobs) { b.at = at; at += b.size; }
  if (at !== file.size) throw bad();
  if (pass && m.v > 3) throw new Error('Ese archivo es de una versión más nueva de APPuntes. Actualiza la app y vuelve a probar.');
  return { m, file, pass };
}
// Nunca pisa apuntes: si un cuaderno ha cambiado respecto al de la copia, la versión de la copia entra aparte.
export async function restoreBackup({ m, file }) {
  const have = new Map((await db.all('notebooks')).map(n => [n.id, n])), blobs = new Set(await db.keys('blobs'));
  const folders = new Set((await db.all('folders')).filter(f => !f.trash).map(f => f.id)); // una asignatura que está en la papelera se recupera
  const ops = m.folders.filter(f => !folders.has(f.id)).map(f => ['put', 'folders', f]), need = new Set();
  const day = new Date(m.made).toLocaleDateString('es-ES');
  let added = 0, copies = 0, same = 0;
  const byNb = Map.groupBy ? Map.groupBy(m.pages, p => p.nb) : m.pages.reduce((a, p) => a.set(p.nb, [...(a.get(p.nb) || []), p]), new Map());
  for (const nb of m.notebooks) {
    const mine = have.get(nb.id);
    if (mine?.trash && !nb.trash && mine.updated === nb.updated) { const { trash, ...back } = mine; ops.push(['put', 'notebooks', back]); added++; continue; }
    if (mine && mine.updated === nb.updated) { same++; continue; }
    let n = nb, pages = byNb.get(nb.id) || [];
    if (mine) {
      const ids = new Map(pages.map(p => [p.id, db.uid()]));
      n = { ...nb, id: db.uid(), name: `${nb.name} (copia del ${day})`, pageIds: nb.pageIds.map(i => ids.get(i)).filter(Boolean) };
      pages = pages.map(p => ({ ...p, id: ids.get(p.id), nb: n.id }));
      copies++;
    } else added++;
    ops.push(['put', 'notebooks', n]);
    if (n.cover?.img) need.add(n.cover.img);
    for (const a of n.audio || []) need.add(a.blob);
    for (const p of pages) {
      ops.push(['put', 'pages', p]);
      for (const b of db.pageBlobs(p)) need.add(b);
    }
  }
  const mine = new Set((await db.templates()).map(t => t.id)), tpls = (m.templates || []).filter(t => !mine.has(t.id));
  for (const t of tpls) for (const b of db.pageBlobs({ items: [], ...t })) need.add(b);
  for (const b of m.blobs) if (need.has(b.id) && !blobs.has(b.id))
    await db.put('blobs', { id: b.id, type: b.type, data: await file.slice(b.at, b.at + b.size).arrayBuffer() });
  await db.write(ops);
  for (const t of tpls) await db.putTemplate(t);
  // Del calendario vuelve también lo que se había eliminado; lo que se eliminó en la copia no borra nada aquí.
  const cal = new Map((await db.events()).map(e => [e.id, e])), days = (m.events || []).filter(e => !e.gone).flatMap(e => { const a = cal.get(e.id); return !a || !a.gone && e.updated > a.updated ? [e] : a.gone ? [{ ...e, updated: Math.max(Date.now(), a.updated + 1) }] : []; });
  if (days.length) await db.putEvents(days);
  const put = new Set(ops.filter(o => o[1] === 'notebooks').map(o => o[2].id)), known = new Set((await db.syncs()).map(s => s.id));
  await db.putSync((m.sync || []).filter(s => put.has(s.id) && !known.has(s.id) && !have.has(s.id)));
  const fresh = !have.size && !!m.prefs; // app recién instalada: vuelven también los ajustes
  if (fresh) for (const [k, v] of Object.entries(m.prefs)) if (/^ap-/.test(k) && typeof v === 'string') localStorage.setItem(k, v);
  return { added, copies, same, fresh };
}

// ---- Pasar cuadernos de un dispositivo a otro ----
// Mismo formato que la copia, con otra cabecera. De la unión se encarga sync.js.
// En qué dispositivo está la app. El iPad dice que es un Mac, pero con pantalla táctil.
export const DESK = /Windows|CrOS/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && !navigator.maxTouchPoints, PHONE = !DESK && Math.min(screen.width, screen.height) < 500;
export const DEV = DESK ? 'ordenador' : PHONE ? 'iPhone' : 'iPad';
const PASS = 'APPASAR1', tool = { place: D.place, height: D.textHeight };
const blobsOf = (nb, pages) => [...(nb.cover?.img ? [nb.cover.img] : []), ...(nb.audio || []).map(a => a.blob), ...pages.flatMap(db.pageBlobs)];
const inOrder = (nb, pages) => { const by = new Map(pages.map(p => [p.id, p])); return nb.pageIds.map(i => by.get(i)).filter(Boolean); };
// Tiene algo de la calculadora o de la carrera, aunque sea la marca de haberla quitado.
export const graded = f => !!(f.marks || f.only || f.term || f.final !== undefined);
// Devuelve el archivo. Sirve igual para cualquiera de los otros dispositivos.
// `whole`: van todos los cuadernos, y con ellos el calendario y las asignaturas con notas aunque no tengan cuadernos.
export async function makePass(nbs, whole) {
  const now = Date.now(), all = new Map((await db.syncs()).map(s => [s.id, s])), books = [], pages = [], ids = new Set(), save = [];
  for (const nb of nbs) {
    const ps = await db.pagesOf(nb.id), st = { ...Y.stamp(nb, ps, all.get(nb.id), now), name: nb.name }, live = inOrder(nb, ps); save.push(st);
    const { sent, asked, via, at, name, ...s } = st; books.push({ nb: { ...nb, pageIds: live.map(p => p.id) }, st: s }); pages.push(...live); for (const b of blobsOf(nb, live)) ids.add(b);
  }
  const events = whole ? await db.events() : null, dated = new Set((events || []).map(e => e.folderId));
  const use = new Set(nbs.map(n => n.folderId)), folders = (await db.all('folders')).filter(f => use.has(f.id) || !f.trash && (dated.has(f.id) || whole && graded(f))).map(({ trash, ...f }) => f), fs = all.get('*')?.f || {}, f = { ...fs };
  for (const x of folders) f[x.id] = Y.stampFolder(x, fs[x.id], now);
  // Los cuadernos que ya se habían pasado y aquí se han eliminado: el otro dispositivo pregunta qué hacer con ellos.
  // `at` distingue una eliminación de otra; si aquí se eliminó por aceptar la de otro, sigue siendo la misma y el tercero no la pregunta dos veces.
  const mine = new Map((await db.all('notebooks')).map(n => [n.id, n])), gone = [...all.values()].filter(s => s.id !== '*' && (!mine.has(s.id) || mine.get(s.id).trash)).map(s => { const t = mine.get(s.id)?.trash; return { s, at: (t && s.via === t ? s.asked : t) || s.at || 1 }; });
  save.push(...gone.map(({ s, at }) => ({ ...s, at })));
  await db.putSync([...save, { id: '*', f }]);
  const blob = await pack(PASS, { v: 3, from: DEV, made: now, ...(events ? { events } : {}), books, pages, folders, f: Object.fromEntries(folders.map(x => [x.id, f[x.id]])), gone: gone.map(({ s, at }) => ({ id: s.id, name: mine.get(s.id)?.name || s.name, at })) }, ids);
  return blob;
}
// Lo que hay que preguntar antes de recibir: cuadernos que están aquí en la papelera y cuadernos que se han eliminado en el otro lado.
export async function askPass({ m }) {
  const mine = new Map((await db.all('notebooks')).map(n => [n.id, n])), st = new Map((await db.syncs()).map(s => [s.id, s]));
  return {
    back: m.books.filter(({ nb }) => mine.has(nb.id) ? mine.get(nb.id).trash : st.has(nb.id)).map(({ nb }) => nb),
    gone: m.gone.filter(g => mine.has(g.id) && !mine.get(g.id).trash && st.has(g.id) && mine.get(g.id).updated < m.made && st.get(g.id).asked !== g.at)
  };
}
// Une lo que llega con lo que hay. `back`: ids de la papelera que se recuperan. Antes de tocar un cuaderno se guarda en «Versiones anteriores».
export async function applyPass({ m, file }, back = new Set(), onStep = () => {}) {
  const now = Date.now(), blobs = new Set(await db.keys('blobs')), by = new Map(), res = []; for (const p of m.pages) by.set(p.nb, [...by.get(p.nb) || [], p]);
  const store = new Map(m.blobs.map(b => [b.id, b])), own = new Map((await db.all('folders')).map(f => [f.id, f])), fs = { ...(await db.syncOf('*'))?.f }, fops = []; let got = false, more = false; // notas que llegan y notas que el otro no tiene
  for (const f of m.folders) {
    const a = own.get(f.id); if (!a) { own.set(f.id, f); fs[f.id] = m.f[f.id]; fops.push(f); if (graded(f) && !f.gone) got = true; continue; }
    const r = Y.joinFolder(a, Y.stampFolder(a, fs[f.id], now), f, m.f[f.id]); fs[f.id] = r.f; got ||= r.marks; more ||= r.news; if (r.got) { own.set(f.id, r.folder); fops.push(r.folder); }
  }
  for (const [n, { nb: far, st: fst }] of m.books.entries()) {
    onStep(n + 1, m.books.length);
    const here = await db.get('notebooks', far.id), old = await db.syncOf(far.id), fp = by.get(far.id) || [];
    if ((here ? here.trash : old) && !back.has(far.id)) { res.push({ name: far.name, how: 'bin' }); continue; }
    for (const id of blobsOf(far, fp)) { const b = store.get(id); if (b && !blobs.has(id)) { await db.put('blobs', { id, type: b.type, data: await file.slice(b.at, b.at + b.size).arrayBuffer() }); blobs.add(id); } }
    let nb = far, st = fst, news = false, how = 'new', ops = fp.map(p => ['put', 'pages', p]);
    if (here) {
      const { trash, ...a } = here, pages = await db.pagesOf(a.id), r = Y.join({ nb: a, pages, st: Y.stamp(a, pages, old, now) }, { nb: far, pages: fp, st: fst }, { ...tool, now });
      how = trash ? 'new' : r.changed ? 'upd' : 'same'; nb = r.nb; st = r.st; news = r.news;
      if (r.changed) await db.keepVersion(a, inOrder(a, pages), now);
      ops = [...[...r.put, ...r.bin].map(p => ['put', 'pages', p]), ...r.wipe.map(i => ['del', 'pages', i])]; if (!r.changed && !trash) ops = null;
    }
    const f = own.get(nb.folderId) || own.get(far.folderId); if (f && f.id !== nb.folderId) nb = { ...nb, folderId: f.id };
    if (f?.trash) { const { trash, ...x } = f; own.set(f.id, x); fops.push(x); }
    if (ops) await db.write([['put', 'notebooks', nb], ...ops, ...fops.splice(0).map(x => ['put', 'folders', x])]);
    await db.putSync([{ ...st, name: nb.name }]); res.push({ name: nb.name, how, news });
  }
  if (fops.length) await db.write(fops.map(x => ['put', 'folders', x]));
  await db.putSync([{ id: '*', f: fs }]);
  if (got || more) res.push({ name: 'Notas de las asignaturas', how: got ? 'upd' : 'same', news: more });
  if (m.events) { const { put, news } = joinEvents(await db.events(), m.events); if (put.length) await db.putEvents(put); if (put.length || news) res.push({ name: 'Calendario', how: put.length ? 'upd' : 'same', news }); }
  return res;
}
// Respuesta sobre los eliminados en el otro lado: no se vuelve a preguntar por lo mismo.
export async function answerGone(list, drop) {
  const trash = Date.now(), l = []; for (const g of list) l.push({ ...await db.syncOf(g.id), asked: g.at, ...(drop ? { via: trash } : {}) }); await db.putSync(l);
  if (drop) await db.write((await db.all('notebooks')).filter(n => list.some(g => g.id === n.id)).map(n => ['put', 'notebooks', { ...n, trash }]));
}
