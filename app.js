import * as db from './db.js';
import * as D from './draw.js';
import * as F from './files.js';
import { GUIDE, VERSIONS } from './info.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const COVERS = ['#3f63e0', '#e5484d', '#f2a516', '#1f9d8b', '#8a4fd0', '#e0569b', '#3a3f55'];
const INKS = ['#1c2140', '#2447d8', '#d92d20', '#12805c', '#8a3fd1', '#e07a00'];
const MARKS = ['#ffd60a', '#7ee04b', '#ff8fc0', '#62c8ff', '#ffa94d'];
const pref = (k, d) => { try { return JSON.parse(localStorage.getItem('ap-' + k)) ?? d; } catch { return d; } };
const setPref = (k, v) => { try { localStorage.setItem('ap-' + k, JSON.stringify(v)); } catch {} };

// Cuando hay dos cuadernos a la vez, el segundo es esta misma app dentro de un marco, con ?libro=…
const FRAME = window !== window.top && new URLSearchParams(location.search).get('libro');
if (FRAME) document.documentElement.classList.add('frame');
const cfg = { undo2: true, hide4: true, resume: true, order: 'reciente', side: 'izq', awake: false, remind: 7, ...pref('cfg', {}) };

let toastT;
function toast(msg, ms = 4500) {
  $('toast').textContent = msg; $('toast').hidden = false;
  clearTimeout(toastT); if (ms) toastT = setTimeout(() => { $('toast').hidden = true; }, ms);
}
const fail = e => { console.error(e); toast(/quota/i.test(e?.name) ? 'No queda espacio en el iPad. Libera espacio y vuelve a intentarlo.' : e?.message || 'Algo ha fallado.', 8000); };
const safe = f => (...a) => Promise.resolve().then(() => f(...a)).catch(fail);

// ---- Ventanas ----
// Devuelve los valores del formulario, o null si se cancela.
function sheet({ title, text, body = [], ok = 'Aceptar', danger, cancel = 'Cancelar' }) {
  return new Promise(done => {
    const d = $('sheet'), f = d.firstElementChild;
    f.replaceChildren(el('h2', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []), ...body);
    const no = el('button', { type: 'button', textContent: cancel, onclick: () => d.close('') });
    f.append(el('div', { className: 'row' }, no, ...(ok ? [el('button', { textContent: ok, value: 'ok', className: danger ? 'danger' : 'main' })] : [])));
    d.returnValue = '';
    d.onclose = () => { const v = d.returnValue; done(v === 'ok' ? Object.fromEntries(new FormData(f)) : v || null); };
    d.showModal();
  });
}
const field = (label, name, value = '') => el('label', {}, label, el('input', { name, value, required: true, maxLength: 80, autocomplete: 'off' }));
const choice = (label, name, opts, value) => el('div', {}, el('p', { textContent: label }), el('div', { className: 'chips' }, ...opts.map(([v, t, c]) => {
  const s = el('span', { textContent: t }); if (c) s.style.setProperty('--c', c);
  return el('label', { ariaLabel: t || 'Color ' + v }, el('input', { type: 'radio', name, value: v, checked: v === value }), s);
})));
const colors = v => choice('Color', 'color', COVERS.map(c => [c, '', c]), v);
const folderPick = v => {
  const s = el('select', { name: 'folderId' }, ...folders.map(f => el('option', { value: f.id, textContent: f.name })));
  s.value = v || folders[0]?.id; return el('label', {}, 'Asignatura', s);
};
const menu = (title, items) => sheet({
  title, ok: null, cancel: 'Cerrar',
  body: [el('div', { className: 'list' }, ...items.map(([v, t, cls]) => el('button', { value: v, textContent: t, className: cls || '' })))]
});
// El iPad solo deja guardar archivos justo después de un toque, por eso se prepara primero y se ofrece después.
async function offer(blob, name, text) {
  const file = new File([blob], name, { type: blob.type });
  const r = await sheet({ title: 'Archivo listo', text, body: [el('p', { textContent: `${name} (${(blob.size / 1e6).toFixed(1)} MB)` })], ok: 'Guardar o compartir', cancel: 'Ahora no' });
  if (!r) return false;
  if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(file);
  el('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
const fileName = s => s.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'cuaderno';
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };

// ---- Inicio: asignaturas y cuadernos ----
let folders = [], books = [], here = pref('folder', null);
const cmp = (a, b) => a.name.localeCompare(b.name, 'es', { numeric: true });
async function home() {
  [folders, books] = await Promise.all([db.all('folders'), db.all('notebooks')]);
  folders.sort(cmp); books.sort(cfg.order === 'nombre' ? cmp : cfg.order === 'creado' ? (a, b) => b.created - a.created : (a, b) => b.updated - a.updated);
  if (!folders.some(f => f.id === here)) here = null;
  drawHome();
}
function drawHome() {
  const q = $('search').value.trim().toLocaleLowerCase('es'), f = folders.find(x => x.id === here);
  const tab = (id, name, color, n) => {
    const i = el('i'); i.style.background = color;
    const b = el('button', { onclick: () => { here = id; setPref('folder', id); $('search').value = ''; drawHome(); } }, i, el('span', { textContent: name }), el('small', { textContent: n }));
    b.setAttribute('aria-current', here === id);
    return el('div', {}, b);
  };
  const folderTab = x => {
    const t = tab(x.id, x.name, x.color, books.filter(b => b.folderId === x.id).length);
    t.append(el('button', { className: 'icon', ariaLabel: 'Opciones de ' + x.name, innerHTML: '<svg><use href="#i-more"/></svg>', onclick: safe(() => folderMenu(x)) }));
    return t;
  };
  $('folders').replaceChildren(tab(null, 'Todos los cuadernos', '#fff', books.length), ...folders.map(folderTab));
  $('folder-name').textContent = q ? 'Resultados' : f ? f.name : 'Todos los cuadernos';
  $('folder-more').hidden = !f || !!q;
  $('add-pdf').disabled = $('new-nb').disabled = !folders.length;
  const show = books.filter(b => q ? b.name.toLocaleLowerCase('es').includes(q) : !here || b.folderId === here);
  $('books').replaceChildren(...show.map(b => {
    const o = el('button', { className: 'open', onclick: safe(() => openBook(b.id)) }, ...(b.isPdf ? [el('em', { textContent: 'PDF' })] : []));
    dress(o, b);
    const n = b.pageIds.length;
    return el('div', { className: 'book' }, o, el('p', {}, `${n} ${n === 1 ? 'página' : 'páginas'}`, el('button', { className: 'icon', ariaLabel: 'Opciones de ' + b.name, innerHTML: '<svg><use href="#i-more"/></svg>', onclick: safe(() => bookMenu(b)) })));
  }));
  if (!show.length) $('books').append(el('div', { className: 'empty' }, ...(q ? [el('b', { textContent: 'No hay ningún cuaderno con ese nombre' })]
    : folders.length ? [el('b', { textContent: 'Aquí todavía no hay nada' }), 'Crea un cuaderno o añade un PDF.'] : [el('b', { textContent: 'Empieza por una asignatura' }), 'Crea la primera con «Nueva asignatura» y después añade cuadernos dentro.'])));
  const last = pref('backup', 0), newest = Math.max(0, ...books.map(b => b.updated)), days = Math.floor((Date.now() - last) / 864e5);
  const late = cfg.remind && books.length && newest > last && (!last || days >= cfg.remind);
  $('backup-info').className = late ? 'warn' : '';
  $('backup-info').textContent = !last ? (late ? 'Aún no tienes copia de seguridad. Tus apuntes solo están en este dispositivo.' : '') : `Última copia: ${days < 1 ? 'hace menos de un día' : days === 1 ? 'hace 1 día' : `hace ${days} días`}`;
}
// ---- Portadas ----
// cover: {pat: dibujo, img: foto, icon, label: 'claro' | 'oscuro' | 'texto', band: goma}. Sin cover, la de siempre.
const PATTERNS = [['', 'Liso'], ['rayas', 'Rayas'], ['diagonal', 'Diagonales'], ['puntos', 'Puntos'], ['cuadros', 'Cuadros'], ['ondas', 'Círculos'], ['degradado', 'Degradado']];
const ICONS = ['📐', '🧪', '⚛️', '🧬', '💻', '📈', '🌍', '⚖️', '🎨', '🎵', '📖', '✏️'];
const urls = new Map();
const coverUrl = id => { if (!urls.has(id)) urls.set(id, db.get('blobs', id).then(b => b ? URL.createObjectURL(new Blob([b.data], { type: b.type })) : null).catch(() => null)); return urls.get(id); };
function dress(o, b) {
  const c = b.cover || {};
  o.style.setProperty('--c', b.color); o.dataset.pat = c.img ? '' : c.pat || ''; o.dataset.label = c.label || 'claro'; o.classList.toggle('loose', c.band === false);
  o.style.removeProperty('--img');
  if (c.img) coverUrl(c.img).then(u => { if (u) o.style.setProperty('--img', `url(${u}) center/cover no-repeat`); });
  o.querySelectorAll('b,.ico').forEach(x => x.remove());
  o.prepend(el('b', { textContent: b.name }), ...(c.icon ? [el('span', { className: 'ico', textContent: c.icon })] : []));
  return o;
}
async function coverSheet(b) {
  const d = { color: b.color, cover: { ...b.cover } }, look = el('div', { className: 'open' }), show = () => dress(look, { ...b, ...d });
  const pick = (label, name, opts, value, set) => { const e = choice(label, name, opts, value); e.onchange = x => { set(x.target.value); show(); }; return e; };
  const cols = pick('Color', 'color', COVERS.map(c => [c, '', c]), b.color, v => { d.color = v; });
  const own = el('input', { type: 'color', value: b.color, ariaLabel: 'Otro color', oninput: e => { d.color = e.target.value; cols.querySelectorAll('[type=radio]').forEach(r => { r.checked = false; }); show(); } });
  cols.lastChild.append(el('label', { className: 'wheel' }, own, el('span')));
  const photo = el('button', { type: 'button' }), word = () => { photo.textContent = d.cover.img ? 'Quitar la foto' : 'Poner una foto'; };
  photo.onclick = () => { if (d.cover.img) { delete d.cover.img; word(); return show(); } $('f-cover').click(); };
  $('f-cover').onchange = safe(async () => { const [f] = take($('f-cover')); if (!f) return; d.cover.img = (await F.storeImage(f, 900)).blob; word(); show(); });
  const mine = el('input', { value: ICONS.includes(d.cover.icon) ? '' : d.cover.icon || '', maxLength: 8, autocomplete: 'off', oninput: e => { d.cover.icon = e.target.value.trim(); show(); } });
  word(); show();
  const r = await sheet({ title: 'Personalizar portada', ok: 'Guardar', body: [el('div', { className: 'book look' }, look), cols, pick('Dibujo', 'pat', PATTERNS, d.cover.pat || '', v => { d.cover.pat = v; }), photo,
    pick('Icono', 'icon', [['', 'Ninguno'], ...ICONS.map(i => [i, i])], d.cover.icon || '', v => { d.cover.icon = v; mine.value = ''; }), el('label', {}, 'Otro icono o unas letras', mine),
    pick('Título', 'label', [['claro', 'Etiqueta clara'], ['oscuro', 'Etiqueta oscura'], ['texto', 'Solo texto']], d.cover.label || 'claro', v => { d.cover.label = v; }),
    pick('Goma elástica', 'band', [['si', 'Con goma'], ['no', 'Sin goma']], d.cover.band === false ? 'no' : 'si', v => { d.cover.band = v === 'si'; })] });
  if (r) await db.put('notebooks', { ...b, color: d.color, cover: d.cover, updated: Date.now() });
}

// ---- Ajustes, información e historial ----
const setCfg = (k, v) => { cfg[k] = v; setPref('cfg', cfg); };
async function prefs(tab = 'ajustes') {
  const d = $('prefs'), sw = (label, help, on, set) => el('label', { className: 'opt' }, el('span', {}, el('b', { textContent: label }), ...(help ? [el('small', { textContent: help })] : [])), el('input', { type: 'checkbox', checked: on, onchange: e => set(e.target.checked) }));
  const list = (label, help, opts, v, set) => { const s = el('select', { ariaLabel: label, onchange: e => set(e.target.value) }, ...opts.map(([value, textContent]) => el('option', { value, textContent }))); s.value = v; return el('label', { className: 'opt' }, el('span', {}, el('b', { textContent: label }), ...(help ? [el('small', { textContent: help })] : [])), s); };
  const act = (label, f) => el('button', { textContent: label, onclick: () => { d.close(); f(); } });
  const group = (t, ...k) => el('section', {}, el('h3', { textContent: t }), ...k), body = el('div', { className: 'body' });
  if (tab === 'ajustes') {
    const room = el('p', { textContent: '' });
    navigator.storage?.estimate?.().then(e => { room.textContent = `Los cuadernos ocupan unos ${Math.max(.1, e.usage / 1e6).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB en este dispositivo.`; }).catch(() => {});
    body.append(
      group('Escribir',
        sw('Escribir también con el dedo', 'Si está apagado, el dedo mueve la página.', fingers, v => { fingers = v; setPref('fingers', v); }),
        sw('La goma borra trazos enteros', 'Si está apagado, borra solo lo que toca.', wholeErase, v => { wholeErase = v; setPref('whole', v); }),
        list('Papel de los cuadernos nuevos', '', D.PAPERS, pref('paper', 'rayado'), v => setPref('paper', v))),
      group('Gestos',
        sw('Deshacer con dos dedos', 'Dos toques seguidos.', cfg.undo2, v => setCfg('undo2', v)),
        sw('Ocultar la interfaz con cuatro dedos', '', cfg.hide4, v => setCfg('hide4', v))),
      group('Cuadernos',
        sw('Ver dos páginas juntas', '', two, v => { two = v; setPref('two', v); }),
        sw('Abrir por donde lo dejaste', 'Si está apagado, se abren por la primera página.', cfg.resume, v => setCfg('resume', v)),
        sw('Mantener la pantalla encendida', 'Mientras tengas un cuaderno abierto.', cfg.awake, v => setCfg('awake', v)),
        list('Barra de herramientas', '', [['izq', 'A la izquierda'], ['der', 'A la derecha']], cfg.side, v => { setCfg('side', v); dockSide(); }),
        list('Ordenar los cuadernos', '', [['reciente', 'Último usado'], ['nombre', 'Nombre'], ['creado', 'Más nuevo']], cfg.order, v => { setCfg('order', v); home().catch(fail); })),
      group('Tus apuntes', room,
        list('Recordar la copia de seguridad', '', [['7', 'Cada semana'], ['14', 'Cada dos semanas'], ['30', 'Cada mes'], ['0', 'Nunca']], String(cfg.remind), v => { setCfg('remind', +v); drawHome(); }),
        act('Hacer copia de seguridad', () => $('do-backup').click()), act('Recuperar una copia', () => $('f-bak').click())),
      group('Aplicación', act('Buscar una versión nueva', safe(async () => {
        const r = await navigator.serviceWorker?.getRegistration(); if (!r) return toast('No se puede comprobar ahora.');
        try { await r.update(); } catch { return toast('Necesitas internet para buscar una versión nueva.'); }
        toast(r.installing || r.waiting ? 'Hay una versión nueva. En unos segundos saldrá el botón para actualizar.' : $('update').hidden ? `Ya tienes la última versión, la ${VERSIONS[0][0]}.` : 'Ya puedes tocar el botón de actualizar.');
      }))));
  } else if (tab === 'info') for (const [t, items] of GUIDE) body.append(group(t, el('dl', {}, ...items.flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })]))));
  else for (const [n, date, what] of VERSIONS) body.append(group(`Versión ${n}`, el('small', { textContent: date }), el('ul', {}, ...what.map(textContent => el('li', { textContent })))));
  const bar = el('div', { className: 'bar' }, ...[['ajustes', 'Ajustes'], ['info', 'Información'], ['versiones', 'Versiones']].map(([k, textContent]) => { const b = el('button', { textContent, onclick: () => prefs(k) }); b.setAttribute('aria-pressed', k === tab); return b; }), el('button', { className: 'icon', textContent: '×', ariaLabel: 'Cerrar', onclick: () => d.close() }));
  d.replaceChildren(bar, body);
  if (!d.open) d.showModal();
  bar.querySelector('[aria-pressed=true]').focus();
}
$('settings').onclick = safe(() => prefs());
const dockSide = () => $('desk').classList.toggle('right', cfg.side === 'der');
dockSide();
$('search').oninput = drawHome;
$('new-folder').onclick = safe(async () => {
  const r = await sheet({ title: 'Nueva asignatura', body: [field('Nombre', 'name'), colors(COVERS[folders.length % COVERS.length])], ok: 'Crear' });
  if (!r?.name) return;
  const f = { id: db.uid(), name: r.name.trim() || 'Asignatura', color: r.color, created: Date.now() };
  await db.put('folders', f); here = f.id; setPref('folder', here); await home();
});
const wipe = async nbs => { const ops = []; for (const n of nbs) { ops.push(['del', 'notebooks', n.id]); for (const p of await db.pagesOf(n.id)) ops.push(['del', 'pages', p.id]); } return ops; };
$('folder-more').onclick = safe(() => folderMenu(folders.find(x => x.id === here)));
async function folderMenu(f) {
  const m = await menu(f.name, [['edit', 'Cambiar nombre o color'], ['del', 'Eliminar asignatura']]);
  if (m === 'edit') {
    const r = await sheet({ title: 'Asignatura', body: [field('Nombre', 'name', f.name), colors(f.color)], ok: 'Guardar' });
    if (r) await db.put('folders', { ...f, name: r.name.trim() || f.name, color: r.color });
  } else if (m === 'del') {
    const inside = books.filter(b => b.folderId === f.id);
    const n = inside.length, names = inside.slice(0, 6).map(b => el('li', { textContent: b.name }));
    if (n > 6) names.push(el('li', { textContent: `y ${n - 6} más` }));
    const r = await sheet({
      title: n ? `¡Atención! ${f.name} no está vacía` : `¿Eliminar ${f.name}?`,
      text: n ? `Si la eliminas, ${n === 1 ? 'se borrará también este cuaderno' : `se borrarán también estos ${n} cuadernos`} con todo lo escrito. No se puede deshacer.` : 'No tiene ningún cuaderno dentro.',
      body: n ? [el('ul', {}, ...names)] : [], ok: n ? 'Eliminar todo' : 'Eliminar', danger: true
    });
    if (r) await db.write([['del', 'folders', f.id], ...await wipe(inside)]);
  }
  await home();
}
$('new-nb').onclick = safe(async () => {
  const color = folders.find(f => f.id === here)?.color || COVERS[0];
  const r = await sheet({ title: 'Nuevo cuaderno', body: [field('Nombre', 'name'), folderPick(here), choice('Papel', 'paper', D.PAPERS, pref('paper', 'rayado')), colors(color)], ok: 'Crear' });
  if (!r) return;
  setPref('paper', r.paper);
  const now = Date.now(), id = db.uid(), p = blank(id, r.paper);
  await db.write([['put', 'notebooks', { id, folderId: r.folderId, name: r.name.trim() || 'Cuaderno', color: r.color, paper: r.paper, pageIds: [p.id], created: now, updated: now }], ['put', 'pages', p]]);
  await openBook(id);
});
const blank = (nb, paper, w = D.A4[0], h = D.A4[1]) => ({ id: db.uid(), nb, w, h, paper, items: [] });
async function bookMenu(b) {
  const m = await menu(b.name, [['edit', 'Cambiar nombre, asignatura o color'], ['cover', 'Personalizar portada'], ['pdf', 'Exportar a PDF'], ['del', 'Eliminar cuaderno']]);
  if (m === 'pdf') return doExport(b);
  if (m === 'cover') await coverSheet(b);
  if (m === 'edit') {
    const r = await sheet({ title: 'Cuaderno', body: [field('Nombre', 'name', b.name), folderPick(b.folderId), colors(b.color)], ok: 'Guardar' });
    if (r) await db.put('notebooks', { ...b, name: r.name.trim() || b.name, folderId: r.folderId, color: r.color, updated: Date.now() });
  } else if (m === 'del' && await sheet({ title: `¿Eliminar ${b.name}?`, text: 'Se borrará todo lo escrito en él. No se puede deshacer.', ok: 'Eliminar', danger: true })) await db.write(await wipe([b]));
  await home();
}
async function doExport(b) {
  toast('Preparando el PDF…', 0);
  const blob = await F.exportPdf(b, (i, n) => toast(`Preparando el PDF: página ${i} de ${n}`, 0));
  $('toast').hidden = true;
  await offer(blob, fileName(b.name) + '.pdf', 'Elige «Guardar en Archivos» para dejarlo en el iPad o en iCloud Drive.');
}
$('add-pdf').onclick = () => $('f-pdf').click();
const take = inp => { const f = [...inp.files]; inp.value = ''; return f; };
$('f-pdf').onchange = safe(async () => {
  const files = take($('f-pdf')); if (!files.length) return;
  let to = here;
  if (!to) { const r = await sheet({ title: '¿En qué asignatura lo guardo?', body: [folderPick()], ok: 'Añadir' }); if (!r) return; to = r.folderId; }
  const errs = [];
  for (const f of files) {
    toast(`Añadiendo ${f.name}…`, 0);
    try { await F.importPdf(f, to, folders.find(x => x.id === to).color); } catch (e) { console.error(e); errs.push(`${f.name}: ${e.message}`); }
  }
  errs.length ? toast(errs.join(' '), 9000) : toast(files.length > 1 ? 'PDF añadidos' : 'PDF añadido');
  await home();
});
$('do-backup').onclick = safe(async () => {
  toast('Preparando la copia…', 0);
  const at = Date.now(), blob = await F.makeBackup();
  $('toast').hidden = true;
  if (await offer(blob, `appuntes-${today()}.apuntes`, 'Guárdala fuera de la app, por ejemplo en iCloud Drive. Así podrás recuperarla si pierdes el iPad o borras la app.')) { setPref('backup', at); drawHome(); }
});
$('f-bak').onchange = safe(async () => {
  const [f] = take($('f-bak')); if (!f) return;
  const b = await F.readBackup(f), n = b.m.notebooks.length;
  const r = await sheet({ title: 'Recuperar copia', text: `Es del ${new Date(b.m.made).toLocaleDateString('es-ES')} y tiene ${n} ${n === 1 ? 'cuaderno' : 'cuadernos'}. No se borrará nada de lo que tienes: si un cuaderno ha cambiado, la versión de la copia se añade aparte.`, ok: 'Recuperar' });
  if (!r) return;
  toast('Recuperando…', 0);
  const x = await F.restoreBackup(b);
  toast(`Recuperados: ${x.added}. Añadidos aparte: ${x.copies}. Sin cambios: ${x.same}.`, 8000);
  await home();
});

// ---- Editor ----
let nb = null, views = [], S = 1, past = [], future = [], sel = null, edit = null, draw = null, io = null;
let tool = 'pen', fingers = pref('fingers', false), wholeErase = pref('whole', true), smooth = [100, 70, 50].find(x => pref('smooth2', 50) >= x) || 50;
let two = pref('two', false), touched = null; // touched: última página usada, para saber cuál de las dos que se ven es la actual
const size = { pen: 1.6, hl: 14, er: 8, text: 16, tab: 1.2, ...pref('size', {}) }, color = { pen: INKS[0], hl: MARKS[0], text: INKS[0], tab: INKS[0], ...pref('color', {}) };
const SIZES = { pen: [.9, 1.6, 2.8, 5, 8], hl: [8, 14, 22, 32], er: [4, 8, 18], text: [12, 16, 22, 32], tab: [.7, 1.2, 2] };
const TOOLS = [['pen', 'Bolígrafo'], ['hl', 'Subrayador'], ['er', 'Goma'], ['text', 'Texto con teclado'], ['sel', 'Mover imágenes, tablas y textos']];
// Paleta: los últimos colores usados. Uno nuevo ocupa el sitio del que lleva más tiempo sin usarse; los demás no se mueven.
// Los colores de serie solo rellenan los huecos mientras no haya bastantes usados.
let pal = pref('pal', null);
const palette = k => k === 'hl' ? 'hl' : 'ink', fresh = () => ({ ink: INKS.map((c, i) => ({ c, t: -i })), hl: MARKS.map((c, i) => ({ c, t: -i })) });
function useColor(k, c, t = Date.now()) {
  const l = (pal ??= fresh())[palette(k)], e = l.find(x => x.c === c);
  if (e) e.t = t; else l[l.reduce((m, x, i) => x.t < l[m].t ? i : m, 0)] = { c, t };
  setPref('pal', pal);
}
// La primera vez se sacan de lo que ya hay escrito, del cuaderno más reciente al más antiguo.
async function seedColors() {
  if (pal) return;
  const nbs = (await db.all('notebooks')).sort((a, b) => b.updated - a.updated), pages = new Map((await db.all('pages')).map(p => [p.id, p])), seen = { ink: [], hl: [] };
  const add = (k, c) => { const s = seen[palette(k)]; if (c && !s.includes(c)) s.push(c); };
  for (const k of ['pen', 'hl', 'text']) if (pref('color', null)) add(k, color[k]);
  for (const n of nbs) for (const id of [...n.pageIds].reverse()) for (const i of [...pages.get(id)?.items || []].reverse()) if (i.t === 's' || i.t === 't') add(i.hl ? 'hl' : 'pen', i.c);
  const now = Date.now(), fill = (used, d) => [...used, ...d.filter(c => !used.includes(c))].slice(0, d.length).map((c, i) => ({ c, t: i < used.length ? now - i : -i }));
  if (pal) return;
  pal = { ink: fill(seen.ink, INKS), hl: fill(seen.hl, MARKS) }; setPref('pal', pal);
  if (nb) drawTools();
}
const inking = () => tool === 'pen' || tool === 'hl' || tool === 'er';
const view = id => views.find(v => v.page.id === id);

async function openBook(id) {
  const b = await db.get('notebooks', id), by = new Map((await db.pagesOf(id)).map(p => [p.id, p]));
  nb = { ...b, pageIds: b.pageIds.filter(i => by.has(i)) };
  past = []; future = []; sel = edit = draw = touched = null;
  $('home').hidden = true; $('editor').hidden = false; $('editor').classList.remove('bare');
  $('nb-name').textContent = nb.name; $('status').textContent = ''; $('status').className = '';
  io?.disconnect();
  io = new IntersectionObserver(es => { for (const e of es) { const v = views.find(x => x.el === e.target); if (!v) continue; v.on = e.isIntersecting; v.on ? paint(v) : unpaint(v); } }, { root: $('scroll'), rootMargin: '60% 0px' });
  views = nb.pageIds.map(i => mk(by.get(i)));
  $('pages').replaceChildren(...views.map(v => v.el), addBtn);
  S = fit(); layout(); $('scroll').scrollTo(0, 0);
  const go = cfg.resume && views[pref('pos', {})[id] || 0]; if (go && go !== views[0]) go.el.scrollIntoView({ block: 'start' });
  for (const v of views) io.observe(v.el);
  drawTools(); counter(); stayAwake();
  if (!FRAME) { if (!tabs.includes(id)) tabs = [...tabs, id].slice(-8); await drawTabs(); }
}
// Recuerda la página en la que estabas.
function savePos() { if (!nb || !views.length) return; const p = pref('pos', {}); p[nb.id] = views.indexOf(here_()); setPref('pos', p); }
// Guarda y cierra el cuaderno abierto. Devuelve false si no se ha podido guardar.
async function closeBook() {
  if (!nb) return true;
  endEdit(); unselect(); if (draw) endDraw();
  savePos(); await flush();
  if (dirty.size) { toast('Todavía no se ha podido guardar. No cierres la app.', 8000); return false; }
  io.disconnect(); for (const v of views) { v.on = false; unpaint(v); }
  views = []; nb = null; $('pages').replaceChildren(); stayAwake();
  return true;
}

// ---- Pestañas y segundo cuaderno ----
let tabs = pref('tabs', []), busy = false, side = null;
const once = f => safe(async (...a) => { if (busy) return; busy = true; try { await f(...a); } finally { busy = false; } });
async function drawTabs() {
  const all = new Map((await db.all('notebooks')).map(b => [b.id, b]));
  tabs = tabs.filter(t => all.has(t)); setPref('tabs', tabs);
  $('tabs').replaceChildren(...tabs.map(t => {
    const b = all.get(t), on = t === nb?.id, e = el('div', {}, el('button', { textContent: b.name, onclick: once(() => goTo(t)) }), el('button', { className: 'icon', textContent: '×', ariaLabel: `Cerrar ${b.name}`, onclick: once(() => closeTab(t)) }));
    e.style.setProperty('--c', b.color); if (on) { e.setAttribute('aria-current', 'true'); requestAnimationFrame(() => e.scrollIntoView({ inline: 'nearest', block: 'nearest' })); }
    return e;
  }), el('button', { className: 'icon', textContent: '+', ariaLabel: 'Abrir otro cuaderno', onclick: once(async () => { const id = await bookPick('Abrir cuaderno', [nb?.id]); if (id) await goTo(id); }) }));
}
async function goTo(id) {
  if (id === nb?.id) return;
  if (side?.id === id && !await closeSide()) return;
  if (await closeBook()) await openBook(id);
}
async function closeTab(id) {
  const i = tabs.indexOf(id), next = tabs[i + 1] || tabs[i - 1];
  if (id === nb?.id) { if (!next) { if (await leaveBook()) { tabs = []; setPref('tabs', tabs); } return; } await goTo(next); if (nb?.id === id) return; }
  tabs = tabs.filter(t => t !== id); setPref('tabs', tabs); await drawTabs();
}
async function bookPick(title, skip) {
  const [fs, bs] = await Promise.all([db.all('folders'), db.all('notebooks')]), list = bs.filter(b => !skip.includes(b.id)).sort((a, b) => b.updated - a.updated);
  if (!list.length) { toast('No tienes ningún otro cuaderno.'); return null; }
  const name = new Map(fs.map(f => [f.id, f.name]));
  return menu(title, list.map(b => [b.id, `${b.name} · ${name.get(b.folderId) || ''}`]));
}
// Cambia el espacio de la página sin perder el sitio por el que ibas. Si estaba ajustada al ancho, se vuelve a ajustar.
function reflow(change) {
  const spot = () => { const s = sc.getBoundingClientRect(); return [s.left + s.width / 2, s.top]; };
  const fitted = Math.abs(S - fit()) < .01, v = here_(), [x, y] = spot(), r = v.el.getBoundingClientRect(), px = (x - r.left) / S, py = (y - r.top) / S;
  change();
  if (fitted) S = fit();
  layout();
  const q = v.el.getBoundingClientRect(), [X, Y] = spot();
  sc.scrollLeft += q.left + px * S - X; sc.scrollTop += q.top + py * S - Y;
  for (const o of views) if (o.on) paint(o);
  if (edit) placeArea(); placeSel(); counter();
}
$('split').onclick = once(async () => {
  if (side) return void await closeSide();
  const id = await bookPick('Abrir al lado', [nb.id]); if (!id || !nb) return;
  const f = el('iframe', { title: 'Segundo cuaderno', src: './?libro=' + encodeURIComponent(id), allow: 'clipboard-read; clipboard-write; web-share; screen-wake-lock' });
  side = { id, f }; $('split').setAttribute('aria-pressed', true);
  reflow(() => { document.body.append(f); document.body.classList.add('split'); });
});
async function closeSide() {
  if (!side) return true;
  const w = side.f.contentWindow;
  if (w?.apClose && !await w.apClose()) { toast('El otro cuaderno todavía no se ha guardado.', 8000); return false; }
  const f = side.f; side = null; $('split').setAttribute('aria-pressed', false);
  const change = () => { f.remove(); document.body.classList.remove('split'); };
  nb ? reflow(change) : change();
  return true;
}
window.apCloseSide = once(closeSide);
if (FRAME) { window.apClose = closeBook; $('close-side').hidden = false; $('close-side').onclick = () => parent.apCloseSide(); }

// Pantalla encendida mientras hay un cuaderno abierto, si está activado en Ajustes.
let lock = null;
function stayAwake() {
  const want = cfg.awake && nb && !document.hidden;
  if (want && !lock) navigator.wakeLock?.request('screen').then(l => { lock = l; l.onrelease = () => { lock = null; }; if (!nb) l.release(); }).catch(() => {});
  if (!want && lock) lock.release().catch(() => {});
}
const addBtn = el('button', { id: 'add-page', textContent: 'Añadir página', onclick: safe(() => addPage(views.length)) });
const mk = page => ({ page, el: el('div', { className: 'page' }), on: false, tick: 0 });
// Ancho de la columna izquierda y de la derecha cuando se ven dos páginas.
const cols = () => { const m = k => Math.max(0, ...views.filter((_, i) => i % 2 === k).map(v => v.page.w)), a = m(0); return [a, m(1) || a]; };
const fit = () => Math.min(1.7, ($('scroll').clientWidth - 32) / Math.max(two ? cols()[0] + cols()[1] : Math.max(...views.map(v => v.page.w)), 100));
// Medidas enteras en pantalla: así los píxeles del lienzo caen justo sobre los del iPad.
function layout() { for (const v of views) { v.el.style.width = Math.round(v.page.w * S) + 'px'; v.el.style.height = Math.round(v.page.h * S) + 'px'; }
  $('pages').classList.toggle('two', two); $('two').setAttribute('aria-pressed', two);
  $('pages').style.gridTemplateColumns = two ? cols().map(w => Math.round(w * S) + 'px').join(' ') : '';
  addBtn.classList.toggle('alone', views.length % 2 === 0);
}
// La página entera se pinta con la definición de la pantalla mientras quepa en memoria.
// Con más zoom queda de fondo una versión más ligera y encima va un recorte nítido de lo que se ve.
const full = () => S * (devicePixelRatio || 1);
const res = p => full() ** 2 * p.w * p.h <= 7e6 ? full() : Math.sqrt(3e6 / (p.w * p.h));
function dropHd(v) { v.hdTick = (v.hdTick || 0) + 1; v.job?.cancel?.(); v.job = null; if (v.hd) { for (const c of [v.hd.bg, v.hd.ink]) c.width = 0; v.hd.el.remove(); v.hd = null; } }
let hdT; const hdSoon = () => { clearTimeout(hdT); hdT = setTimeout(() => { if (draw || pinch) return hdSoon(); for (const v of views) if (v.on) sharpen(v).catch(fail); }, 110); };
async function sharpen(v) {
  const k = full(), s = sc.getBoundingClientRect(), r = v.el.getBoundingClientRect(), W = r.width, H = r.height;
  const see = m => { const mx = s.width * m, my = s.height * m; return [Math.max(0, Math.floor(s.left - r.left - mx)), Math.max(0, Math.floor(s.top - r.top - my)), Math.min(W, Math.ceil(s.right - r.left + mx)), Math.min(H, Math.ceil(s.bottom - r.top + my))]; };
  const [a, b, c, d] = see(0);
  if (k <= res(v.page) * 1.01 || c <= a || d <= b) return dropHd(v);
  const o = v.hd;
  if (o && o.k === k && o.a <= a && o.b <= b && o.c >= c && o.d >= d) return;
  const [x0, y0, x1, y1] = see(.12), dpr = k / S, t = v.hdTick = (v.hdTick || 0) + 1;
  const hd = { k, a: x0, b: y0, c: x1, d: y1, x: x0 / S, y: y0 / S, el: el('div', { className: 'hd' }) };
  const make = () => el('canvas', { width: Math.round((x1 - x0) * dpr), height: Math.round((y1 - y0) * dpr) });
  hd.bg = make(); hd.ink = make(); hd.el.append(hd.bg, hd.ink);
  hd.css = `left:${x0 / W * 100}%;top:${y0 / H * 100}%;width:${(x1 - x0) / W * 100}%;height:${(y1 - y0) / H * 100}%`;
  hd.el.style.cssText = hd.css;
  v.job?.cancel?.(); v.job = null;
  if (v.page.pdf) { if (!await F.renderPdfPage(v.page.pdf, hd.bg, k, hd.x, hd.y, j => { if (t === v.hdTick) v.job = j; else j.cancel(); })) return; }
  else { const g = hd.bg.getContext('2d'); aim(g, hd); D.drawPaper(g, v.page); }
  const pics = await picsOf(v);
  if (t !== v.hdTick || !v.on) { hd.bg.width = hd.ink.width = 0; return; }
  const was = v.hd;
  if (was?.k === k && !queued.has(v) && !edit && was.a < x1 && was.c > x0 && was.b < y1 && was.d > y0) {
    // Lo que ya se veía se copia; solo se dibuja la franja que acaba de aparecer.
    hd.ink.getContext('2d').drawImage(was.ink, Math.round((was.a - x0) * dpr), Math.round((was.b - y0) * dpr));
    const [l, u, rr, d2] = [Math.max(x0, was.a), Math.max(y0, was.b), Math.min(x1, was.c), Math.min(y1, was.d)];
    for (const [p, q, m, n] of [[x0, y0, x1, u], [x0, d2, x1, y1], [x0, u, l, d2], [rr, u, x1, d2]])
      if (m > p && n > q) inkTo(hd.ink, hd, v, pics, [p / S, q / S, m / S, n / S]);
  } else inkTo(hd.ink, hd, v, pics);
  v.hd = hd; v.job = null; v.el.append(hd.el);
  if (was) { was.el.remove(); was.bg.width = was.ink.width = 0; }
}
const aim = (g, { k, x = 0, y = 0 }) => g.setTransform(k, 0, 0, k, -x * k, -y * k);
const picsOf = async v => v.page.items.some(i => i.t === 'i') ? D.loadImages(v.page.items) : new Map();
// Con `area` ([x0, y0, x1, y1]) solo se repinta ese trozo.
function inkTo(cv, where, v, pics, area) {
  const g = cv.getContext('2d'), { k, x = 0, y = 0 } = where, full = [x, y, x + cv.width / k, y + cv.height / k];
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  if (area) {
    const X = Math.floor((area[0] - x) * k + 1e-4), Y = Math.floor((area[1] - y) * k + 1e-4), W = Math.ceil((area[2] - x) * k - 1e-4) - X, H = Math.ceil((area[3] - y) * k - 1e-4) - Y;
    g.beginPath(); g.rect(X, Y, W, H); g.clip(); g.clearRect(X, Y, W, H); area = [X / k + x, Y / k + y, (X + W) / k + x, (Y + H) / k + y];
  } else g.clearRect(0, 0, cv.width, cv.height);
  aim(g, where);
  D.drawItems(g, v.page.items, pics, edit?.v === v ? edit.item : null, area || full);
  g.restore();
}
function unpaint(v) {
  v.tick++; v.bgK = 0;
  for (const c of [v.bg, v.ink]) if (c) { c.width = c.height = 0; c.remove(); }
  v.bg = v.ink = null; dropHd(v);
}
function paint(v) {
  const k = res(v.page);
  if (v.bgK !== k) { v.bgK = k; paintBg(v, k).catch(e => { v.bgK = 0; fail(e); }); }
  hdSoon();
  if (!v.ink || v.inkK !== k) return paintInk(v); // mismo tamaño: lo pintado sigue sirviendo
}
async function paintBg(v, k) {
  const c = el('canvas', { width: Math.round(v.page.w * k), height: Math.round(v.page.h * k) }), t = ++v.tick;
  if (v.page.pdf) await F.renderPdfPage(v.page.pdf, c, k);
  else { const x = c.getContext('2d'); x.scale(k, k); D.drawPaper(x, v.page); }
  if (t !== v.tick || !v.on) { c.width = 0; return; }
  if (v.bg) { v.bg.replaceWith(c); v.bg.width = 0; } else v.el.prepend(c);
  c.className = 'bg'; v.bg = c;
}
async function paintInk(v) {
  const pics = await picsOf(v);
  if (!v.on) return;
  const area = v.area; v.area = null;
  if (v.hd) inkTo(v.hd.ink, v.hd, v, pics, area);
  const k = v.inkK = res(v.page), w = Math.round(v.page.w * k), h = Math.round(v.page.h * k);
  if (!v.ink) { v.ink = el('canvas'); v.bg ? v.bg.after(v.ink) : v.el.prepend(v.ink); }
  if (v.ink.width !== w || v.ink.height !== h) { v.ink.width = w; v.ink.height = h; return inkTo(v.ink, { k }, v, pics); }
  inkTo(v.ink, { k }, v, pics, area);
}
const queued = new Set();
function soon(v, area) {
  // Se juntan las zonas pedidas antes del siguiente fotograma; sin zona, se repinta todo.
  const a = v.area; v.area = !area ? null : !queued.has(v) ? area : a && [Math.min(a[0], area[0]), Math.min(a[1], area[1]), Math.max(a[2], area[2]), Math.max(a[3], area[3])];
  if (!queued.has(v)) { queued.add(v); requestAnimationFrame(() => { queued.delete(v); paintInk(v).catch(fail); }); } }

// Guardado: los cambios van al disco en cuanto paras un instante, y siempre al salir; si falla, se reintenta y se avisa.
const dirty = new Map(); let saving = null, retry, saveT;
function save(v) { dirty.set('p' + v.page.id, ['put', 'pages', v.page]); saveNb(); }
function saveNb() { nb = { ...nb, updated: Date.now() }; dirty.set('n' + nb.id, ['put', 'notebooks', nb]); clearTimeout(saveT); saveT = setTimeout(flush, 350); }
function flush() {
  return saving ??= (async () => {
    clearTimeout(retry); clearTimeout(saveT);
    while (dirty.size) {
      const batch = new Map(dirty); dirty.clear();
      $('status').textContent = 'Guardando…';
      try { await db.write([...batch.values()]); $('status').textContent = 'Guardado'; $('status').className = ''; }
      catch (e) {
        for (const [k, op] of batch) if (!dirty.has(k)) dirty.set(k, op);
        $('status').textContent = 'Sin guardar'; $('status').className = 'bad'; fail(e);
        retry = setTimeout(flush, 3000); break;
      }
    }
  })().finally(() => { saving = null; });
}
const setItems = (v, items) => { v.page = { ...v.page, items }; };
function commit(v, before) {
  if (before === v.page.items) return;
  past.push({ id: v.page.id, a: before, b: v.page.items }); if (past.length > 200) past.shift();
  future = []; save(v); hist();
}
function hist() { $('undo').disabled = !past.length; $('redo').disabled = !future.length; }
function step(from, to, key) {
  if (draw) return; // a mitad de un trazo no se deshace nada
  endEdit(); unselect();
  const h = from.pop(), v = h && view(h.id);
  if (!v) return hist();
  to.push(h);
  for (const x of h.more ? [h, h.more] : [h]) { const w = view(x.id); if (w) { setItems(w, x[key]); soon(w); save(w); } }
  hist();
  const r = v.el.getBoundingClientRect(), s = $('scroll').getBoundingClientRect();
  if (r.bottom < s.top || r.top > s.bottom) v.el.scrollIntoView({ block: 'center' });
}
$('undo').onclick = () => step(past, future, 'a');
$('redo').onclick = () => step(future, past, 'b');

// ---- Barra de herramientas ----
const kind = () => { const i = edit?.item || sel?.item; return i?.t === 't' ? 'text' : i?.t === 'g' && tool === 'sel' ? 'tab' : tool === 'sel' ? null : tool; };
function drawTools() {
  const press = (b, on) => { b.setAttribute('aria-pressed', on); b.onpointerdown = e => e.preventDefault(); return b; };
  // Estos botones no se vuelven a crear: puede haber un dedo apoyado en uno.
  if (!$('tool-list').firstChild) $('tool-list').append(...TOOLS.map(([t, label]) => { const b = el('button', { className: 'icon', ariaLabel: label, title: label, innerHTML: `<svg><use href="#i-${t}"/></svg>`, onclick: () => pick(t) }); b.dataset.t = t; return b; }));
  for (const b of $('tool-list').children) press(b, b.dataset.t === tool);
  const k = kind(), it = edit?.item || sel?.item;
  $('sizes').replaceChildren(...(SIZES[k] || []).map((s, i) => {
    const u = el(k === 'text' ? 'span' : 'u');
    if (k === 'text') { u.textContent = 'A'; u.style.fontSize = 13 + i * 5 + 'px'; } else u.style.width = u.style.height = 5 + i * 5 + 'px';
    return press(el('button', { ariaLabel: `Tamaño ${i + 1}`, onclick: () => { size[k] = s; setPref('size', size); restyle({ size: s }); drawTools(); } }, u), s === (it?.size || size[k]));
  }));
  if (k === 'er') $('sizes').append(press(el('button', { textContent: 'Trazo entero', className: 'word', onclick: () => { wholeErase = !wholeErase; setPref('whole', wholeErase); drawTools(); } }), wholeErase));
  const list = k && k !== 'er' ? (pal || fresh())[palette(k)].map(x => x.c) : [], now = it?.c || color[k];
  const setC = c => { color[k] = c; useColor(k, c); setPref('color', color); restyle({ c }); drawTools(); };
  $('colors').replaceChildren(...list.map(c => { const b = press(el('button', { ariaLabel: 'Color ' + c, onclick: () => setC(c) }), c === now); b.style.setProperty('--c', c); return b; }));
  if (list.length) { const l = el('label', { ariaLabel: 'Otro color' }, el('input', { type: 'color', value: now, onchange: e => setC(e.target.value) })); l.setAttribute('aria-pressed', !list.includes(now)); $('colors').append(l); }
  $('smooths').replaceChildren(...(k === 'pen' || k === 'hl' ? [50, 70, 100] : []).map(n => press(el('button', { textContent: n + '%', ariaLabel: `Suavidad ${n} %`, onclick: () => { smooth = n; setPref('smooth2', n); drawTools(); } }), n === smooth)));
  $('options').hidden = !k;
  hist();
}
// Con el lápiz o la palma apoyados en la pantalla, Safari no envía el «clic» de un segundo dedo.
// Por eso la barra responde al levantar el dedo y descarta el clic que pueda llegar después.
// Imagen, pegar y «Otro color» necesitan el clic de verdad.
let tapAt = 0, erasedAt = 0;
$('tools').addEventListener('pointerdown', e => {
  const b = e.target.closest('button');
  if (!b || e.pointerType === 'mouse' || b.id === 'add-img' || b.id === 'paste') return;
  // Goma rápida: mientras se mantiene apretada borra, y al soltarla vuelve lo que hubiera. Con un toque corto se queda puesta.
  const back = b.dataset.t === 'er' && tool !== 'er' ? tool : null, t0 = Date.now();
  if (back) pick('er');
  const off = () => { removeEventListener('pointerup', up, true); removeEventListener('pointercancel', no, true); };
  const release = () => { tapAt = Date.now(); if (tool === 'er' && (tapAt - t0 > 400 || erasedAt > t0)) pick(back); };
  const no = u => { if (u.pointerId === e.pointerId) { off(); if (back) release(); } };
  const up = u => {
    if (u.pointerId !== e.pointerId) return;
    off(); if (back) return release(); if (Math.hypot(u.clientX - e.clientX, u.clientY - e.clientY) > 24) return;
    tapAt = Date.now(); b.click();
  };
  addEventListener('pointerup', up, true); addEventListener('pointercancel', no, true);
});
$('tools').addEventListener('click', e => {
  if (e.isTrusted && Date.now() - tapAt < 600 && e.target.closest('button:not(#add-img,#paste)')) { e.stopPropagation(); e.preventDefault(); }
}, true);
function pick(t) { endEdit(); unselect(); tool = t; drawTools(); }
function restyle(p) {
  if (edit) { change(edit, p); placeArea(); queueText(); }
  else if (sel && (sel.item.t === 't' || kind() === 'tab')) { const b = sel.v.page.items; change(sel, p); commit(sel.v, b); soon(sel.v); placeSel(); }
}
function change(h, p) { const n = { ...h.item, ...p }; setItems(h.v, h.v.page.items.map(i => i === h.item ? n : i)); h.item = n; }

// ---- Lápiz, dedo y ratón ----
const live = el('canvas'), live2 = el('canvas'), sc = $('scroll'); // live2: la página de al lado, si el trazo pasa a ella
const at = (v, e) => { const r = v.el.getBoundingClientRect(); return [(e.clientX - r.left) / S, (e.clientY - r.top) / S]; };
const r2 = n => Math.round(n * 100) / 100;
let penAt = 0, pinch = null;
sc.addEventListener('pointerdown', e => {
  if (e.target.closest('.sel,textarea,#add-page')) return;
  const pe = e.target.closest('.page'), v = pe && views.find(x => x.el === pe);
  if (e.pointerType === 'pen') penAt = Date.now();
  if (v) touched = v;
  if (e.pointerType === 'pen') { // el lápiz manda sobre la palma: ni un zoom ni un trazo del dedo lo dejan sin escribir
    if (draw && (draw.via || draw.type === 'touch')) endDraw(draw.type === 'touch');
    if (pinch) { pinch = null; $('pages').style.transform = ''; }
  }
  if (!v || !inking() || draw || pinch || e.button > 0) return;
  if (e.pointerType === 'touch' && (!fingers || Date.now() - penAt < 800)) return;
  e.preventDefault(); unselect();
  try { sc.setPointerCapture(e.pointerId); } catch {}
  const before = v.page.items; if (tool === 'er') erasedAt = Date.now();
  draw = { id: e.pointerId, v, before, type: e.pointerType };
  if (tool !== 'er') {
    draw.s = { t: 's', c: color[tool], w: size[tool], p: [] }; if (tool === 'hl') draw.s.hl = 1;
    draw.raw = []; draw.ctx = lay(live, v, draw.s.hl);
  }
  feed(e);
});
// Coloca el lienzo de escritura sobre una página. (ox, oy): dónde empieza esa página respecto a la del trazo.
function lay(cv, v, hl, ox = 0, oy = 0) {
    const o = v.hd, k = o ? o.k : res(v.page), g = cv.getContext('2d');
    // El lienzo se reutiliza entre trazos: crear uno nuevo en cada letra era lo más lento.
    const w = o ? o.bg.width : Math.round(v.page.w * k), h = o ? o.bg.height : Math.round(v.page.h * k);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const cls = hl ? 'live hl' : 'live', css = o ? o.css : '';
    if (cv.className !== cls) cv.className = cls;
    if (cv.at !== css) { cv.at = css; cv.style.cssText = css; }
    aim(g, { k, x: ox + (o?.x || 0), y: oy + (o?.y || 0) });
    if (cv.parentNode !== v.el) v.el.append(cv);
    return g;
}
function feed(e) {
  const d = draw, [x, y] = at(d.v, e);
  if (!d.s) {
    const r = size.er / 2, [lx, ly] = d.last || [x, y], n = Math.max(1, Math.ceil(Math.hypot(x - lx, y - ly) / Math.max(1.5, r)));
    let items = d.v.page.items, area = null; const was = items;
    for (let q = 1; q <= n; q++) {
      const ex = lx + (x - lx) * q / n, ey = ly + (y - ly) * q / n;
      if (items.some(i => i.t === 's' && D.touches(i, ex, ey, r))) items = items.flatMap(i => i.t === 's' && D.touches(i, ex, ey, r) ? (wholeErase ? [] : D.cut(i, ex, ey, r)) : [i]);
    }
    d.last = [x, y];
    if (items !== was) {
      const left = new Set(items);
      for (const i of was) if (!left.has(i)) { const b = D.bounds(i); area = area ? [Math.min(area[0], b[0]), Math.min(area[1], b[1]), Math.max(area[2], b[2]), Math.max(area[3], b[3])] : b; }
      setItems(d.v, items); soon(d.v, area);
    }
    return;
  }
  const p = d.raw, n = p.length, last = e.type === 'pointerup';
  let pr = e.pointerType === 'mouse' ? .5 : e.pressure || (n ? p[n - 1] : .3);
  if (n) { if (Math.hypot(x - p[n - 3], y - p[n - 2]) * S < (last ? .1 : .4)) return; pr = p[n - 1] * .6 + pr * .4; }
  p.push(x, y, pr);
  if (!n) showLive(d);
}
// La suavidad es 50, 70 o 100; el alcance se mide en pantalla, así que con zoom se alisa igual lo que ves.
const reach = () => 18 * (smooth / 100) ** 1.5 / S;
// Solo se borra y se repinta la parte del trazo que ha cambiado: el alisado afecta nada más que al final.
function showLive(d) {
  const r = d.raw, n = r.length, σ = reach(), h = Math.max(1.5 / S, σ / 3.5), old = d.s.p, p = d.s.p = D.smoothStroke(r, σ, h);
  let i = 0; // primer punto que ya no coincide con lo pintado
  while (i < old.length && i < p.length && Math.abs(old[i] - p[i]) < .02) i++;
  const from = Math.max(0, Math.floor(i / 3) - 3) * 3, m = d.s.w * .8 + 1.5, a = [1e9, 1e9, -1e9, -1e9];
  for (const q of [old, p]) for (let j = from; j < q.length; j += 3) { a[0] = Math.min(a[0], q[j]); a[1] = Math.min(a[1], q[j + 1]); a[2] = Math.max(a[2], q[j]); a[3] = Math.max(a[3], q[j + 1]); }
  if (a[0] > a[2]) return;
  a[0] -= m; a[1] -= m; a[2] += m; a[3] += m;
  d.all = d.all ? [Math.min(d.all[0], a[0]), Math.min(d.all[1], a[1]), Math.max(d.all[2], a[2]), Math.max(d.all[3], a[3])] : a;
  const l = D.toLines(d.s), ink = (c, a) => {
  c.save(); c.beginPath(); c.rect(a[0], a[1], a[2] - a[0], a[3] - a[1]); c.clip(); c.clearRect(a[0], a[1], a[2] - a[0], a[3] - a[1]);
  D.drawStroke(c, { ...d.s, p: l, l: 1 }, true, a); c.restore(); };
  ink(d.ctx, a);
  if (two && !d.o && (a[2] > d.v.page.w || a[0] < 0)) { // el trazo ha llegado a la otra página
    const i = views.indexOf(d.v), o = views[i ^ 1];
    if (o?.on && (i % 2 ? a[0] < 0 : a[2] > d.v.page.w)) {
      const p = d.v.el.getBoundingClientRect(), q = o.el.getBoundingClientRect();
      d.o = o; d.ox = (q.left - p.left) / S; d.oy = (q.top - p.top) / S; d.ctx2 = lay(live2, o, d.s.hl, d.ox, d.oy); return ink(d.ctx2, d.all);
    }
  }
  if (d.ctx2) ink(d.ctx2, a);
}
// Parte de un trazo que cae en una página de w × h, en tantos trozos como haga falta.
function within(s, w, h, ox, oy) {
  const p = s.p.map((v, i) => i % 3 === 0 ? r2(v - ox) : i % 3 === 1 ? r2(v - oy) : v), n = p.length / 3, m = s.w, out = []; let run = [];
  const inside = i => i >= 0 && i < n && p[i * 3] > -m && p[i * 3] < w + m && p[i * 3 + 1] > -m && p[i * 3 + 1] < h + m;
  for (let i = 0; i < n; i++) {
    if (inside(i) || inside(i - 1) || inside(i + 1)) run.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    if (run.length && !inside(i) && !inside(i + 1)) { out.push({ ...s, p: run }); run = []; }
  }
  if (run.length) out.push({ ...s, p: run });
  return out;
}
function wipeLive(d) { if (d.all) { const [a, b, x, y] = d.all; for (const c of [d.ctx, d.ctx2]) c?.clearRect(a - 1, b - 1, x - a + 2, y - b + 2); } }
sc.addEventListener('pointermove', e => {
  if (e.pointerType === 'pen') penAt = Date.now();
  if (draw?.id !== e.pointerId) return;
  const all = e.getCoalescedEvents?.() || [];
  for (const q of all.length ? all : [e]) feed(q);
  if (draw.s) showLive(draw);
});
function endDraw(cancel) {
  const d = draw; if (!d) return; draw = null;
  if (d.s) wipeLive(d);
  if (cancel) { setItems(d.v, d.before); soon(d.v); return; }
  if (d.s) {
    d.s.p = D.smoothStroke(d.raw, reach(), Math.max(1.5 / S, reach() / 3.5));
    d.s = { ...d.s, p: D.simplify(D.toLines(d.s)).map(r2), l: 1 };
    if (d.o) {
      const o = d.o, was = o.page.items, mine = within(d.s, d.v.page.w, d.v.page.h, 0, 0), his = within(d.s, o.page.w, o.page.h, d.ox, d.oy);
      setItems(d.v, [...d.v.page.items, ...mine]); setItems(o, [...was, ...his]); soon(d.v); soon(o);
      past.push({ id: d.v.page.id, a: d.before, b: d.v.page.items, more: { id: o.page.id, a: was, b: o.page.items } }); if (past.length > 200) past.shift();
      future = []; save(d.v); save(o); return hist();
    }
    setItems(d.v, [...d.v.page.items, d.s]);
    const put = (cv, where) => { const c = cv.getContext('2d'); aim(c, where); D.drawStroke(c, d.s); };
    if (d.v.ink) put(d.v.ink, { k: d.v.inkK });
    if (d.v.hd) put(d.v.hd.ink, d.v.hd);
    if (!d.v.ink) soon(d.v);
  }
  commit(d.v, d.before);
}
sc.addEventListener('pointerup', e => { if (draw?.id === e.pointerId) { feed(e); endDraw(); } });
// Si Safari da por terminado el lápiz aunque siga apoyado (pasa cuando se mueve la palma), el trazo sigue con los toques.
const wait = d => { clearTimeout(d.end); d.end = setTimeout(() => { if (draw === d) endDraw(); }, 200); };
sc.addEventListener('pointercancel', e => { if (draw?.id !== e.pointerId) return; if (draw.type !== 'pen') return endDraw(draw.type === 'touch'); draw.via = true; wait(draw); });
const rest = e => {
  const t = draw?.via && [...e.changedTouches].find(t => t.touchType === 'stylus'); if (!t) return;
  if (e.type === 'touchcancel') return;
  const d = draw; feed({ clientX: t.clientX, clientY: t.clientY, pressure: t.force, pointerType: 'pen', type: e.type === 'touchend' ? 'pointerup' : 'pointermove' });
  if (e.type === 'touchend') { clearTimeout(d.end); return endDraw(); }
  if (d.s) showLive(d); wait(d);
};
for (const t of ['touchmove', 'touchend']) sc.addEventListener(t, rest, { passive: true });

// Safari desplaza la página también con el lápiz: aquí se le impide solo al lápiz.
// Mientras escribes, los toques de la palma tampoco mueven nada.
const mid = t => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2, d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) });
// Solo cuentan los dedos que están sobre las páginas, no los de la barra de la izquierda.
// Gestos: dos toques seguidos con dos dedos deshacen; un toque con cuatro dedos oculta o muestra la interfaz.
let tap = null, twoAt = 0;
const ed = $('editor'), opt = { capture: true, passive: true };
ed.addEventListener('touchstart', e => {
  if (!tap || e.touches.length === e.changedTouches.length) tap = { t: Date.now(), n: 0, moved: false, bad: false, at: new Map() };
  for (const t of e.changedTouches) { tap.at.set(t.identifier, [t.clientX, t.clientY]); if (!sc.contains(t.target)) tap.out = true; }
  tap.n = Math.max(tap.n, e.touches.length);
  if (stylus(e) || draw?.type === 'pen' || Date.now() - penAt < 500) tap.bad = true;
}, opt);
ed.addEventListener('touchmove', e => {
  if (tap) for (const t of e.changedTouches) { const a = tap.at.get(t.identifier); if (a && Math.hypot(t.clientX - a[0], t.clientY - a[1]) > 12) tap.moved = true; }
}, opt);
ed.addEventListener('touchend', e => {
  if (!tap || e.touches.length) return;
  const g = tap, now = Date.now(); tap = null;
  const good = !g.bad && !g.moved && now - g.t < (g.n === 4 ? 600 : 350);
  if (good && g.n === 4) { twoAt = 0; if (cfg.hide4) bare(); return; }
  if (!good || g.n !== 2 || g.out || !cfg.undo2) { twoAt = 0; return; }
  if (now - twoAt < 500) { twoAt = 0; if (draw) endDraw(true); step(past, future, 'a'); } else twoAt = now;
}, opt);
ed.addEventListener('touchcancel', () => { tap = null; twoAt = 0; }, opt);
// Quita o pone las barras.
function bare() {
  if (!nb) return;
  reflow(() => ed.classList.toggle('bare'));
  if (ed.classList.contains('bare')) toast('Toca con cuatro dedos para volver a ver la interfaz.', 2500); else $('toast').hidden = true;
}
const onPages = e => [...e.touches].filter(t => sc.contains(t.target));
const stylus = e => [...e.changedTouches].some(t => t.touchType === 'stylus');
sc.addEventListener('touchstart', e => {
  if (e.target.closest('textarea,.sel')) return;
  const pen = stylus(e);
  if (inking() && (pen || draw?.type === 'pen' || Date.now() - penAt < 250 || (fingers && e.target.closest('.page') && !e.target.closest('button')))) e.preventDefault();
  const ts = onPages(e);
  if (ts.length === 2 && !pen && draw?.type !== 'pen' && Date.now() - penAt > 300) {
    e.preventDefault(); if (draw) endDraw(true);
    const m = mid(ts); pinch = { ...m, k: 1, mx: m.x, my: m.y };
    const r = $('pages').getBoundingClientRect(); pinch.ox = m.x - r.left; pinch.oy = m.y - r.top;
  }
}, { passive: false });
sc.addEventListener('touchmove', e => {
  if (draw && e.cancelable) e.preventDefault();
  const ts = onPages(e);
  if (!pinch || ts.length < 2) return;
  if (e.cancelable) e.preventDefault();
  const m = mid(ts);
  if (tap && !tap.moved) return; // todavía puede ser un toque y no un zoom
  if (!pinch.go) { const r = $('pages').getBoundingClientRect(); pinch = { ...m, k: 1, mx: m.x, my: m.y, ox: m.x - r.left, oy: m.y - r.top, go: true }; }
  pinch.k = Math.max(.4 / S, Math.min(6 / S, m.d / pinch.d)); pinch.mx = m.x; pinch.my = m.y;
  $('pages').style.transform = `translate(${m.x - pinch.x + pinch.ox * (1 - pinch.k)}px,${m.y - pinch.y + pinch.oy * (1 - pinch.k)}px) scale(${pinch.k})`;
}, { passive: false });
const unpinch = e => {
  if (!pinch || onPages(e).length > 1) return;
  const p = pinch; pinch = null; $('pages').style.transform = '';
  if (!p.go) return;
  zoom(S * p.k, p.x, p.y, p.mx, p.my);
};
sc.addEventListener('touchend', unpinch); sc.addEventListener('touchcancel', unpinch);
for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, e => e.preventDefault());

// Cambia el zoom dejando bajo (tx,ty) el punto que estaba en (fx,fy).
function zoom(ns, fx, fy, tx = fx, ty = fy) {
  ns = Math.max(.4, Math.min(6, ns)); endEdit();
  const near = views.map(v => [v, v.el.getBoundingClientRect()]).sort((a, b) => gap(a[1], fy) - gap(b[1], fy) || gapX(a[1], fx) - gapX(b[1], fx))[0];
  const [v, r] = near, px = (fx - r.left) / S, py = (fy - r.top) / S;
  S = ns; layout();
  const q = v.el.getBoundingClientRect();
  sc.scrollLeft += q.left + px * S - tx; sc.scrollTop += q.top + py * S - ty;
  for (const x of views) if (x.on) paint(x);
  hdSoon(); placeSel(); counter();
}
const gap = (r, y) => y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
const gapX = (r, x) => Math.max(0, r.left - x, x - r.right);
const center = k => { const r = sc.getBoundingClientRect(); zoom(S * k, r.left + r.width / 2, r.top + r.height / 2); };
$('zoom-in').onclick = () => center(1.25); $('zoom-out').onclick = () => center(.8);
let rsT; addEventListener('resize', () => { if (!nb || edit) return; clearTimeout(rsT); rsT = setTimeout(() => { if (nb && !edit && !draw) zoom(fit(), innerWidth / 2, sc.getBoundingClientRect().top); }, 150); });

// ---- Textos e imágenes ----
const box = i => i.t === 't' ? [i.x, i.y, i.w, D.textHeight(i)] : [i.x, i.y, i.w, i.h];
const hit = (v, x, y) => { const f = t => v.page.items.findLast(i => { if (i.t !== t) return false; const [a, b, w, h] = box(i); return x > a - 6 && x < a + w + 6 && y > b - 6 && y < b + h + 6; }); return f('t') || f('i') || f('g'); };
sc.addEventListener('click', e => {
  if (inking() || e.target.closest('.sel,textarea,#add-page')) return;
  const was = !!(edit || sel); endEdit(); unselect();
  const pe = e.target.closest('.page'), v = pe && views.find(x => x.el === pe); if (!v) return;
  const [x, y] = at(v, e), i = hit(v, x, y);
  if (tool === 'sel') { if (i) select(v, i); return; }
  if (i?.t === 't') return startEdit(v, i, v.page.items);
  if (was) return;
  const before = v.page.items, sz = size.text, t = { t: 't', x: r2(Math.min(x, v.page.w - 80)), y: r2(Math.max(0, y - sz * .65)), w: 0, text: '', size: sz, c: color.text };
  t.w = r2(Math.min(360, v.page.w - t.x - 16));
  const g = before.findLast(i => i.t === 'g' && x > i.x && x < i.x + i.w && y > i.y && y < i.y + i.h);
  if (g) { const cw = g.w / g.cols, right = g.x + cw * (Math.floor((x - g.x) / cw) + 1) - 4; t.x = r2(Math.max(g.x + 4, Math.min(t.x, right - Math.min(40, cw - 8)))); t.w = r2(right - t.x); } // dentro de su casilla
  setItems(v, [...before, t]); startEdit(v, t, before);
});
const MOVE = '<svg viewBox="0 0 24 24"><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/></svg>Mover';
function startEdit(v, item, before) {
  unselect();
  const a = el('textarea', { value: item.text, spellcheck: true, ariaLabel: 'Texto' });
  const b = el('div', { className: 'sel edit' }), mv = el('button', { className: 'move', innerHTML: MOVE }), g = el('span', { className: 'grip' });
  b.append(el('div', {}, mv, el('button', { textContent: 'Eliminar', onpointerdown: e => e.preventDefault(), onclick: () => { a.value = ''; a.oninput(); endEdit(); } })), g);
  edit = { v, item, before, a, b, orig: item };
  grab(mv, edit, false); grab(g, edit, true);
  a.oninput = () => { change(edit, { text: a.value }); placeArea(); queueText(); };
  a.onblur = () => setTimeout(() => { if (edit?.a === a && !edit.held && document.activeElement !== a && document.hasFocus()) endEdit(); }, 250);
  v.el.append(a, b); placeArea(); a.focus({ preventScroll: false }); soon(v); drawTools();
}
const queueText = () => { if (edit) save(edit.v); };
function placeArea() {
  const { a, item: i } = edit;
  a.style.cssText = `left:${i.x * S}px;top:${i.y * S}px;width:${i.w * S + 2}px;font-size:${i.size * S}px;color:${i.c};height:0`;
  a.style.height = Math.max(a.scrollHeight, i.size * S * D.LH) + 'px';
  edit.b.style.cssText = `left:${i.x * S}px;top:${i.y * S}px;width:${i.w * S}px;height:${a.style.height}`;
  edit.b.classList.toggle('low', i.y * S < 60);
}
function endEdit() {
  const e = edit; if (!e) return; edit = null;
  e.a.onblur = null; e.a.remove(); e.b.remove();
  if (!e.item.text.trim()) setItems(e.v, e.v.page.items.filter(i => i !== e.item));
  if (!e.before.includes(e.orig) && !e.item.text.trim()) { setItems(e.v, e.before); save(e.v); }
  else if (e.item !== e.orig) commit(e.v, e.before);
  soon(e.v); drawTools();
}
function select(v, item) {
  unselect();
  // Con el lápiz en la mano, una tabla recién puesta se ajusta con sus botones y se puede escribir dentro sin más.
  const free = item.t === 'g' && inking(), b = el('div', { className: free ? 'sel edit' : 'sel' }), bar = el('div'), mv = free && el('button', { className: 'move', innerHTML: MOVE });
  if (mv) bar.append(mv);
  if (item.t === 'g') bar.append(el('button', { textContent: 'Filas y columnas', onclick: safe(async () => {
    const h = sel, i = h.item, r = await tablePicker('Cambiar la tabla', i.rows, i.cols, 'Cambiar');
    if (!r || sel !== h) return;
    const was = h.v.page.items;
    change(h, { ...r, w: r2(Math.min(i.w / i.cols * r.cols, h.v.page.w - Math.max(0, i.x) - 8)), h: r2(Math.min(i.h / i.rows * r.rows, h.v.page.h - Math.max(0, i.y) - 8)) });
    commit(h.v, was); soon(h.v); placeSel();
  }) }));
  if (item.t === 't') bar.append(el('button', { textContent: 'Editar', onclick: () => startEdit(sel.v, sel.item, sel.v.page.items) }));
  bar.append(el('button', { textContent: 'Eliminar', onclick: () => { const { v, item } = sel, was = v.page.items; unselect(); setItems(v, was.filter(i => i !== item)); commit(v, was); soon(v); } }));
  const g = el('span', { className: 'grip' }); b.append(bar, g);
  sel = { v, item, b }; v.el.append(b); placeSel(); drawTools();
  grab(mv || b, sel, false); grab(g, sel, true);
}
// Arrastrar para mover o cambiar el tamaño, tanto lo seleccionado como el texto que se está escribiendo.
function grab(handle, h, size) {
  handle.onpointerdown = e => {
    if (h === sel && !handle.matches('button') && e.target.closest('button')) return;
    e.preventDefault(); e.stopPropagation(); handle.setPointerCapture(e.pointerId); h.held = true;
    const i0 = h.item, before = h.v.page.items, W = h.v.page.w, H = h.v.page.h, [, , bw, bh] = box(i0);
    handle.onpointermove = m => {
      if (m.pointerId !== e.pointerId) return;
      const dx = (m.clientX - e.clientX) / S, dy = (m.clientY - e.clientY) / S;
      if (!size) change(h, { x: r2(Math.max(20 - bw, Math.min(W - 20, i0.x + dx))), y: r2(Math.max(20 - bh, Math.min(H - 20, i0.y + dy))) }), h.item.t === 't' && change(h, { w: r2(Math.max(60, Math.min(i0.w, W - h.item.x - 12))) });
      else if (i0.t === 't') change(h, { w: r2(Math.max(40, i0.w + dx)) });
      else if (i0.t === 'g') change(h, { w: r2(Math.max(i0.cols * 10, Math.min(W - i0.x, i0.w + dx))), h: r2(Math.max(i0.rows * 8, Math.min(H - i0.y, i0.h + dy))) });
      else { const k = Math.max(24 / Math.min(i0.w, i0.h), (i0.w + dx) / i0.w, .02); change(h, { w: r2(i0.w * k), h: r2(i0.h * k) }); }
      if (h === edit) placeArea(); else { soon(h.v); placeSel(); }
    };
    handle.onpointerup = handle.onpointercancel = u => {
      if (u.pointerId !== e.pointerId) return;
      handle.onpointermove = handle.onpointerup = handle.onpointercancel = null; h.held = false;
      if (h === edit) { save(h.v); h.a.focus({ preventScroll: true }); } else if (h === sel) commit(h.v, before);
    };
  };
}
function unselect() { if (!sel) return; sel.b.remove(); sel = null; drawTools(); }
function placeSel() {
  if (!sel) return;
  const [x, y, w, h] = box(sel.item);
  sel.b.style.cssText = `left:${x * S}px;top:${y * S}px;width:${w * S}px;height:${h * S}px`;
  sel.b.classList.toggle('low', y * S < 60);
}
// ---- Tablas ----
// Se toca o se arrastra sobre la cuadrícula; con − y + se puede pasar de ahí.
async function tablePicker(title, rows, cols, ok) {
  const MAX = { rows: 30, cols: 15 }, N = 8, v = { rows, cols }, out = {}, cells = Array.from({ length: N * N }, () => el('i'));
  const grid = el('div', { className: 'tgrid' }, ...cells);
  const show = () => { cells.forEach((c, i) => c.classList.toggle('on', i % N < v.cols && Math.floor(i / N) < v.rows)); for (const k in out) { out[k].n.value = v[k]; out[k].t.textContent = v[k]; } };
  const line = (k, label) => {
    const n = el('input', { type: 'hidden', name: k }), t = el('output'), b = (s, d, w) => el('button', { type: 'button', className: 'icon', textContent: s, ariaLabel: `${w} ${label.toLowerCase()}`, onclick: () => { v[k] = Math.max(1, Math.min(MAX[k], v[k] + d)); show(); } });
    out[k] = { n, t }; return el('div', { className: 'count' }, el('b', { textContent: label }), b('−', -1, 'Menos'), t, b('+', 1, 'Más'), n);
  };
  const at = e => { const r = grid.getBoundingClientRect(), f = (p, a, s) => Math.max(1, Math.min(N, Math.ceil((p - a) / s * N))); v.cols = f(e.clientX, r.left, r.width); v.rows = f(e.clientY, r.top, r.height); show(); };
  grid.onpointerdown = e => { e.preventDefault(); grid.setPointerCapture(e.pointerId); at(e); grid.onpointermove = at; };
  grid.onpointerup = grid.onpointercancel = () => { grid.onpointermove = null; };
  const body = [grid, line('rows', 'Filas'), line('cols', 'Columnas')]; show();
  const r = await sheet({ title, body, ok });
  return r && { rows: +r.rows, cols: +r.cols };
}
$('add-table').onclick = safe(async () => {
  if (draw) return;
  endEdit(); unselect();
  const v = here_(), last = pref('table', { rows: 4, cols: 3 }), t = await tablePicker('Nueva tabla', last.rows, last.cols, 'Poner tabla');
  if (!t || !view(v.page.id)) return;
  setPref('table', t);
  // Las casillas siguen las líneas o cuadros del papel.
  const { w: W, h: H, paper } = v.page, u = paper === 'rayado' ? D.LINE : D.GRID, sq = paper !== 'rayado', snap = n => Math.round(n / u) * u;
  const rh = Math.min(sq ? u * 2 : u, (H - 2 * u) / t.rows), cw = Math.min(Math.max(sq ? u * 5 : 90, 0), (W - 4 * u) / t.cols), w = cw * t.cols, h = rh * t.rows;
  const r = v.el.getBoundingClientRect(), s = sc.getBoundingClientRect(), cy = ((Math.max(r.top, s.top) + Math.min(r.bottom, s.bottom)) / 2 - r.top) / S;
  const x = (W - w) / 2, y = Math.max(u, Math.min(Math.floor((H - h) / u) * u, snap(cy - h / 2)));
  const g = { t: 'g', x: r2(sq ? Math.max(u, snap(x)) : x), y: r2(y), w: r2(w), h: r2(h), ...t, size: size.tab, c: color.tab }, was = v.page.items;
  setItems(v, [...was, g]); commit(v, was); soon(v);
  if (!inking()) pick('sel');
  select(v, g);
});
async function addImages(files) {
  const v = here_(), before = v.page.items; let last, n = 0;
  const r = v.el.getBoundingClientRect(), s = sc.getBoundingClientRect();
  const cy = (Math.max(r.top, s.top) + Math.min(r.bottom, s.bottom)) / 2 - r.top;
  const add = [];
  for (const f of files) {
    const m = await F.storeImage(f), k = Math.min(1, v.page.w * .6 / m.w, v.page.h * .5 / m.h), w = r2(m.w * k), h = r2(m.h * k), o = 14 * n++;
    last = { t: 'i', blob: m.blob, x: r2((v.page.w - w) / 2 + o), y: r2(Math.max(0, Math.min(v.page.h - h, cy / S - h / 2 + o))), w, h };
    add.push(last);
  }
  if (!last || !view(v.page.id)) return;
  const was = v.page.items; setItems(v, [...was, ...add]); commit(v, was);
  pick('sel'); await paintInk(v); select(v, last);
}
function addText(text) {
  const v = here_(), was = v.page.items, r = v.el.getBoundingClientRect(), s = sc.getBoundingClientRect();
  const t = { t: 't', x: 60, y: r2(Math.max(40, (s.top - r.top) / S + 60)), w: r2(v.page.w - 120), text: text.replace(/\r\n?/g, '\n').slice(0, 20000), size: size.text, c: color.text };
  setItems(v, [...was, t]); commit(v, was); pick('sel'); soon(v); select(v, t);
}
$('add-img').onclick = () => { endEdit(); $('f-img').click(); };
$('f-img').onchange = safe(async () => { const f = take($('f-img')); if (f.length && nb) await addImages(f); });
$('paste').onclick = safe(async () => {
  endEdit();
  if (!navigator.clipboard?.read) throw new Error('Este navegador no deja pegar desde aquí.');
  let items;
  try { items = await navigator.clipboard.read(); } catch { return toast('No se ha pegado nada. Copia una imagen o un texto y acepta «Pegar» cuando el iPad lo pregunte.', 7000); }
  for (const it of items) {
    const type = it.types.find(t => t.startsWith('image/'));
    if (type) return addImages([await it.getType(type)]);
  }
  for (const it of items) if (it.types.includes('text/plain')) { const t = await (await it.getType('text/plain')).text(); if (t.trim()) return addText(t); }
  toast('No hay ninguna imagen ni texto copiado.');
});
document.addEventListener('paste', safe(async e => {
  if (!nb || $('sheet').open) return;
  const pics = [...e.clipboardData.files].filter(f => f.type.startsWith('image/'));
  if (pics.length) { e.preventDefault(); endEdit(); return addImages(pics); }
  if (!edit) { const t = e.clipboardData.getData('text/plain'); if (t.trim()) { e.preventDefault(); addText(t); } }
}));
document.addEventListener('keydown', e => {
  if (!nb || $('sheet').open) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !edit) { e.preventDefault(); e.shiftKey ? $('redo').click() : $('undo').click(); }
  if (e.key === 'Escape') { endEdit(); unselect(); }
  if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !edit) { e.preventDefault(); sel.b.querySelector('button:last-child').click(); }
});

// ---- Páginas ----
function here_() {
  const r = sc.getBoundingClientRect(), y = r.top + r.height * .4;
  let best = views[0], d = Infinity;
  for (const v of views) { const g = gap(v.el.getBoundingClientRect(), y); if (g < d) { d = g; best = v; } else if (g > d && !two) break; }
  if (two && touched && views.includes(touched) && row(touched) === row(best)) return touched;
  return best;
}
const row = v => Math.floor(views.indexOf(v) / 2);
function counter() {
  if (!nb) return;
  const v = here_(), a = row(v) * 2 + 1, n = views.length;
  $('page-no').textContent = `${two && a < n ? `${a}-${a + 1}` : views.indexOf(v) + 1} / ${n}`;
}
$('two').onclick = () => {
  if (draw) return;
  endEdit(); unselect();
  const v = here_(); two = !two; setPref('two', two);
  S = fit(); layout();
  for (const x of views) if (x.on) paint(x);
  v.el.scrollIntoView({ block: 'start' }); counter();
};
let cT; sc.addEventListener('scroll', () => { cT ??= setTimeout(() => { cT = null; counter(); }, 120); hdSoon(); }, { passive: true });
function addPage(i) {
  endEdit(); unselect();
  const ref = views[Math.max(0, i - 1)].page, p = blank(nb.id, ref.pdf ? 'liso' : ref.paper, ref.w, ref.h), v = mk(p);
  views.splice(i, 0, v); i < views.length - 1 ? views[i + 1].el.before(v.el) : addBtn.before(v.el);
  nb.pageIds = views.map(x => x.page.id); layout(); io.observe(v.el); save(v); touched = v;
  v.el.scrollIntoView({ block: 'start' }); counter();
}
$('page-no').onclick = safe(async () => {
  const n = el('input', { name: 'n', type: 'number', min: 1, max: views.length, value: views.indexOf(here_()) + 1, inputMode: 'numeric', required: true });
  const r = await sheet({ title: 'Ir a la página', body: [el('label', {}, `Número, de 1 a ${views.length}`, n)], ok: 'Ir' });
  if (r) views[r.n - 1]?.el.scrollIntoView({ block: 'start' });
});
$('more').onclick = safe(async () => {
  endEdit(); unselect();
  const v = here_(), no = views.indexOf(v) + 1;
  const m = await menu(nb.name, [['add', `Añadir página después de la ${no}`], ...(v.page.pdf ? [] : [['paper', 'Cambiar el papel']]), ['pdf', 'Exportar a PDF'], ['fit', 'Ajustar al ancho'],
    ['fingers', fingers ? 'Dejar de escribir con el dedo' : 'Escribir también con el dedo'], ['del', `Eliminar la página ${no}`]]);
  if (m === 'add') addPage(no);
  if (m === 'pdf') { await flush(); await doExport(nb); }
  if (m === 'fit') { const r = sc.getBoundingClientRect(); zoom(fit(), r.left + r.width / 2, r.top); }
  if (m === 'fingers') { fingers = !fingers; setPref('fingers', fingers); toast(fingers ? 'Ahora el dedo también escribe. Usa dos dedos para hacer zoom.' : 'El dedo vuelve a mover la página.'); }
  if (m === 'paper') {
    const r = await sheet({ title: 'Papel', body: [choice('', 'paper', D.PAPERS, v.page.paper), choice('Aplicar a', 'to', [['one', 'Esta página'], ['all', 'Todo el cuaderno']], 'one')], ok: 'Cambiar' });
    if (r) for (const x of r.to === 'all' ? views : [v]) if (!x.page.pdf) { x.page = { ...x.page, paper: r.paper }; x.bgK = 0; dropHd(x); if (x.on) paint(x); save(x); }
  }
  if (m === 'del') {
    if (views.length === 1) return toast('Es la única página. Puedes borrar el cuaderno desde la pantalla de inicio.');
    if (!await sheet({ title: `¿Eliminar la página ${no}?`, text: 'Se borrará todo lo que tiene. No se puede deshacer.', ok: 'Eliminar', danger: true })) return;
    io.unobserve(v.el); v.on = false; unpaint(v); v.el.remove(); views = views.filter(x => x !== v);
    past = past.filter(h => h.id !== v.page.id); future = future.filter(h => h.id !== v.page.id);
    nb.pageIds = views.map(x => x.page.id); layout();
    dirty.set('p' + v.page.id, ['del', 'pages', v.page.id]); saveNb(); hist(); counter();
  }
});
async function leaveBook() {
  if (!await closeSide() || !await closeBook()) return false;
  $('editor').hidden = true; $('home').hidden = false;
  await home(); return true;
}
$('back').onclick = once(leaveBook);
// Al salir de la app se guarda lo que estuviera a medias.
const leave = () => { if (!nb) return; if (draw) endDraw(); if (edit) save(edit.v); savePos(); flush(); };
addEventListener('pagehide', leave);
document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); stayAwake(); });

// ---- Arranque ----
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
$('install').hidden = installed || !(navigator.standalone === false && navigator.maxTouchPoints > 1);
if ('serviceWorker' in navigator && !FRAME) {
  const sw = navigator.serviceWorker, had = !!sw.controller;
  sw.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(e => console.error(e));
  sw.addEventListener('controllerchange', () => { if (had) $('update').hidden = false; });
}
$('update').onclick = () => location.reload();
navigator.storage?.persist?.().catch(() => {});
if (FRAME) safe(() => openBook(FRAME))();
else safe(async () => { await home(); await seedColors(); await db.sweep(); })();
