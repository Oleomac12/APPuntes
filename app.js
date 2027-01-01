import * as db from './db.js';
import * as D from './draw.js';
import * as F from './files.js';
import { GUIDE, VERSIONS } from './info.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const COVERS = ['#3f63e0', '#e5484d', '#f2a516', '#1f9d8b', '#8a4fd0', '#e0569b', '#3a3f55'];
const PASTELS = ['#f7a8b8', '#f9b9a4', '#fbcf9d', '#fbe59a', '#dcec9f', '#b5e3a8', '#a3e0c4', '#9fdfe0', '#a5d4f5', '#aebff5', '#c6b3f2', '#e3b0ea',
  '#fbd3dc', '#fcdccf', '#fde7cd', '#fdf2cc', '#edf6cf', '#daf1d3', '#d0f0e2', '#cfeff0', '#d2e9fa', '#d6dffa', '#e2d9f9', '#f1d7f4'];
const VIVID = ['#e5232e', '#f2600c', '#f5a300', '#f7d000', '#7cc520', '#12a150', '#00a3a3', '#0091ea', '#2447d8', '#6a35d9', '#b427c9', '#e0218a',
  '#000000', '#1c2140', '#4a5068', '#8a90a3', '#7a1620', '#7a3b0c', '#5e5208', '#0e4f2c', '#0b4a5e', '#14256e', '#43207f', '#701554'];
const INKS = ['#1c2140', '#2447d8', '#d92d20', '#12805c', '#8a3fd1', '#e07a00'];
const MARKS = ['#ffd60a', '#7ee04b', '#ff8fc0', '#62c8ff', '#ffa94d'];
const pref = (k, d) => { try { return JSON.parse(localStorage.getItem('ap-' + k)) ?? d; } catch { return d; } };
const setPref = (k, v) => { try { localStorage.setItem('ap-' + k, JSON.stringify(v)); } catch {} };

// Cuando hay dos cuadernos a la vez, el segundo es esta misma app dentro de un marco, con ?libro=…
const FRAME = window !== window.top && new URLSearchParams(location.search).get('libro');
if (FRAME) document.documentElement.classList.add('frame');
const cfg = { undo2: true, hide4: true, resume: true, order: 'reciente', side: 'izq', awake: false, remind: 7, ...pref('cfg', {}) };

// Imagen que acompaña a todos los avisos. Se carga al abrir para que salga al momento, también sin internet.
new Image().src = 'aviso.jpg';
const scene = () => el('img', { className: 'art', src: 'aviso.jpg', alt: '' });
const WARN = /espacio|no se ha podido|no se ha guardado|todavía no se|micrófono|está vacía|internet|no se puede|única página|ningún otro cuaderno|no se ha pegado|ninguna imagen ni texto/i;
let toastT;
function toast(msg, ms = 4500, bad = false) {
  const art = bad || WARN.test(msg);
  $('toast').replaceChildren(...(art ? [scene()] : []), el('span', { textContent: msg })); $('toast').classList.toggle('big', !!art); $('toast').hidden = false;
  clearTimeout(toastT); if (ms) toastT = setTimeout(() => { $('toast').hidden = true; }, ms);
}
const fail = e => { console.error(e); toast(/quota/i.test(e?.name) ? 'No queda espacio en el iPad. Libera espacio y vuelve a intentarlo.' : e?.message || 'Algo ha fallado.', 8000, true); };
const safe = f => (...a) => Promise.resolve().then(() => f(...a)).catch(fail);

// ---- Ventanas ----
// Devuelve los valores del formulario, o null si se cancela.
function sheet({ title, text, art, body = [], ok = 'Aceptar', danger, cancel = 'Cancelar' }) {
  return new Promise(done => {
    const d = $('sheet'), f = d.firstElementChild;
    f.replaceChildren(...(art ? [el('div', { className: 'scene' }, scene())] : []), el('h2', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []), ...body);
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
async function offer(files, text) {
  const r = await sheet({ title: files.length > 1 ? 'Archivos listos' : 'Archivo listo', text, body: [el('p', { textContent: `${files.length > 1 ? `${files.length} archivos` : files[0].name} (${(files.reduce((a, f) => a + f.size, 0) / 1e6).toFixed(1)} MB)` })], ok: 'Guardar o compartir', cancel: 'Ahora no' });
  if (!r) return false;
  if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files })) {
    try { await navigator.share({ files }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  for (const f of files) {
    const url = URL.createObjectURL(f);
    el('a', { href: url, download: f.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000); if (files.length > 1) await new Promise(ok => setTimeout(ok, 250));
  }
  return true;
}
const fileName = s => s.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'cuaderno';
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };

// ---- Inicio: asignaturas y cuadernos ----
let folders = [], books = [], texts = [], here = pref('folder', null);
const cmp = (a, b) => a.name.localeCompare(b.name, 'es', { numeric: true });
async function home() {
  const [fs, ns, ps] = await Promise.all([db.all('folders'), db.all('notebooks'), db.all('pages')]), live = new Set(ns.filter(n => !n.trash).map(n => n.id));
  folders = fs.filter(f => !f.trash); books = ns.filter(n => !n.trash);
  const gone = ns.length - books.length + ps.filter(p => p.trash && live.has(p.nb)).length;
  $('trash').hidden = !gone; $('trash').textContent = `Papelera (${gone})`;
  // Textos escritos con el teclado, para encontrarlos con el buscador.
  const no = new Map(books.flatMap(b => b.pageIds.map((id, i) => [id, [b.id, i]])));
  texts = ps.flatMap(p => p.trash || !no.has(p.id) ? [] : p.items.filter(i => i.t === 't').map(i => ({ nb: no.get(p.id)[0], n: no.get(p.id)[1], text: i.text })));
  folders.sort(cmp); books.sort(cfg.order === 'nombre' ? cmp : cfg.order === 'creado' ? (a, b) => b.created - a.created : (a, b) => b.updated - a.updated);
  books.sort((a, b) => !!b.star - !!a.star);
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
  const found = new Map(); if (q) for (const t of texts) if (!found.has(t.nb) && t.text.toLocaleLowerCase('es').includes(q)) found.set(t.nb, t);
  const show = books.filter(b => q ? b.name.toLocaleLowerCase('es').includes(q) || found.has(b.id) : !here || b.folderId === here);
  $('books').replaceChildren(...show.map(b => {
    const o = el('button', { className: 'open', onclick: once(() => openBook(b.id, found.get(b.id)?.n)) }, ...(b.star ? [el('i', { className: 'star', textContent: '★', ariaLabel: 'Favorito' })] : []), ...(b.isPdf ? [el('em', { textContent: 'PDF' })] : []));
    dress(o, b);
    const n = b.pageIds.length;
    return el('div', { className: 'book' }, o, el('p', {}, el('span', { textContent: found.has(b.id) ? `En la página ${found.get(b.id).n + 1}` : b.board ? 'Pizarra' : plural(n, 'página', 'páginas') }), el('button', { className: 'icon', ariaLabel: 'Opciones de ' + b.name, innerHTML: '<svg><use href="#i-more"/></svg>', onclick: safe(() => bookMenu(b)) })));
  }));
  if (!show.length) $('books').append(el('div', { className: 'empty' }, ...(q ? [el('b', { textContent: 'No hay ningún cuaderno con ese nombre ni ese texto' })]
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
  const cols = pick('Color', 'color', [...COVERS, ...PASTELS.slice(0, 12)].map(c => [c, '', c]), b.color, v => { d.color = v; });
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
        sw('La goma borra trazos enteros', 'Si está apagado, borra solo lo que toca.', wholeErase, v => { wholeErase = v; onlyHl = false; setPref('whole', v); setPref('onlyhl', false); }),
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
const bin = nbs => { const trash = Date.now(); return nbs.map(n => ['put', 'notebooks', { ...n, trash }]); };
$('trash').onclick = safe(async () => {
  const [fs, ns, ps] = await Promise.all([db.all('folders'), db.all('notebooks'), db.all('pages')]), by = new Map(ns.map(n => [n.id, n])), days = t => plural(Math.max(1, 30 - Math.floor((Date.now() - t) / 864e5)), 'día', 'días');
  const m = await menu('Papelera', [...ns.filter(n => n.trash).sort((a, b) => b.trash - a.trash).map(n => ['n' + n.id, `${n.name} · quedan ${days(n.trash)}`]),
    ...ps.filter(p => p.trash && by.get(p.nb) && !by.get(p.nb).trash).sort((a, b) => b.trash - a.trash).map(p => ['p' + p.id, `Página de ${by.get(p.nb).name} · quedan ${days(p.trash)}`]), ['all', 'Vaciar la papelera', 'danger']]);
  if (!m) return;
  if (m === 'all') { if (await sheet({ title: '¿Vaciar la papelera?', art: true, text: 'Se borrará todo lo que hay en ella. No se puede deshacer.', ok: 'Vaciar', danger: true })) await db.purge(Infinity); return home(); }
  const id = m.slice(1), n = m[0] === 'n' && by.get(id), p = m[0] === 'p' && ps.find(x => x.id === id);
  const a = await menu(n ? n.name : 'Página eliminada', [['back', 'Recuperar'], ['del', 'Eliminar para siempre', 'danger']]);
  if (a === 'back') {
    const { trash, at, ...x } = n || p;
    if (n) { const f = fs.find(f => f.id === n.folderId), ops = [['put', 'notebooks', x]]; if (f?.trash) { const { trash, ...g } = f; ops.push(['put', 'folders', g]); } await db.write(ops); }
    else { const b = by.get(p.nb), ids = [...b.pageIds]; ids.splice(Math.min(at ?? ids.length, ids.length), 0, id); await db.write([['put', 'pages', x], ['put', 'notebooks', { ...b, pageIds: ids, updated: Date.now() }]]); }
    toast(n ? 'Cuaderno recuperado.' : `Página recuperada en ${by.get(p.nb).name}.`);
  } else if (a === 'del' && await sheet({ title: '¿Eliminar para siempre?', art: true, text: 'No se puede deshacer.', ok: 'Eliminar', danger: true })) await db.write(n ? await wipe([n]) : [['del', 'pages', id]]);
  await home();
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
      art: true, title: n ? `¡Atención! ${f.name} no está vacía` : `¿Eliminar ${f.name}?`,
      text: n ? `Si la eliminas, ${n === 1 ? 'irá también a la papelera este cuaderno' : `irán también a la papelera estos ${n} cuadernos`}. Podrás recuperarlos durante 30 días.` : 'No tiene ningún cuaderno dentro.',
      body: n ? [el('ul', {}, ...names)] : [], ok: n ? 'Eliminar todo' : 'Eliminar', danger: true
    });
    if (r) await db.write([n ? ['put', 'folders', { ...f, trash: Date.now() }] : ['del', 'folders', f.id], ...bin(inside)]);
  }
  await home();
}
$('new-nb').onclick = safe(async () => {
  const color = folders.find(f => f.id === here)?.color || COVERS[0];
  const papers = choice('Papel', 'paper', D.PAPERS, pref('paper', 'rayado')), turn = choice('Hoja', 'turn', [['v', 'Vertical'], ['h', 'Horizontal'], ['inf', 'Pizarra sin límite']], 'v');
  turn.onchange = e => { // en la pizarra solo caben los papeles que se repiten en todas direcciones
    const inf = e.target.value === 'inf', all = [...papers.querySelectorAll('input')], fits = i => !inf || BOARD.some(b => b[0] === i.value);
    for (const i of all) i.parentNode.hidden = !fits(i); if (!fits(all.find(i => i.checked))) all.find(i => i.value === 'puntos').checked = true;
  };
  const r = await sheet({ title: 'Nuevo cuaderno', body: [field('Nombre', 'name'), folderPick(here), turn, papers, choice('Color del papel', 'tint', D.TINTS, pref('tint', '')), colors(color)], ok: 'Crear' });
  if (!r) return;
  const inf = r.turn === 'inf'; if (!inf) setPref('paper', r.paper); setPref('tint', r.tint);
  const now = Date.now(), id = db.uid(), p = { ...blank(id, r.paper, ...(r.turn === 'h' ? [...D.A4].reverse() : D.A4)), ...(r.tint ? { tint: r.tint } : {}), ...(inf ? { inf: 1 } : {}) };
  await db.write([['put', 'notebooks', { ...(inf ? { board: 1 } : {}), id, folderId: r.folderId, name: r.name.trim() || 'Cuaderno', color: r.color, paper: r.paper, pageIds: [p.id], created: now, updated: now }], ['put', 'pages', p]]);
  await openBook(id);
});
const blank = (nb, paper, w = D.A4[0], h = D.A4[1]) => ({ id: db.uid(), nb, w, h, paper, items: [] });
async function bookMenu(b) {
  const m = await menu(b.name, [['edit', 'Cambiar nombre, asignatura o color'], ['cover', 'Personalizar portada'], ['star', b.star ? 'Quitar de favoritos' : 'Añadir a favoritos'], ['dup', 'Duplicar'], ['pdf', 'Exportar'], ['del', 'Eliminar cuaderno']]);
  if (m === 'pdf') return exportSheet(b);
  if (m === 'cover') await coverSheet(b);
  if (m === 'star') await db.put('notebooks', { ...b, star: !b.star });
  if (m === 'dup') {
    const id = db.uid(), now = Date.now(), by = new Map((await db.pagesOf(b.id)).map(p => [p.id, p])), ps = b.pageIds.filter(i => by.has(i)).map(i => ({ ...by.get(i), id: db.uid(), nb: id }));
    await db.write([['put', 'notebooks', { ...b, id, name: `${b.name} (copia)`, star: false, pageIds: ps.map(p => p.id), created: now, updated: now }], ...ps.map(p => ['put', 'pages', p])]);
  }
  if (m === 'edit') {
    const r = await sheet({ title: 'Cuaderno', body: [field('Nombre', 'name', b.name), folderPick(b.folderId), colors(b.color)], ok: 'Guardar' });
    if (r) await db.put('notebooks', { ...b, name: r.name.trim() || b.name, folderId: r.folderId, color: r.color, updated: Date.now() });
  } else if (m === 'del' && await sheet({ title: `¿Eliminar ${b.name}?`, art: true, text: 'Irá a la papelera. Podrás recuperarlo durante 30 días.', ok: 'Eliminar', danger: true })) await db.write(bin([b]));
  await home();
}
// Exportar: todas las páginas, la que se está viendo, las marcadas o las que se elijan; en PDF o como imágenes.
const FORMATS = [['pdf', 'PDF'], ['img', 'Imagen']];
async function exportSheet(b, now) {
  const by = new Map((await db.pagesOf(b.id)).map(p => [p.id, p])), all = b.pageIds.filter(i => by.has(i)), star = all.filter(i => by.get(i).star);
  const opts = [['all', `Todas (${all.length})`], ...(now ? [['now', `Solo la ${all.indexOf(now) + 1}`]] : []), ...(star.length ? [['star', `Las marcadas (${star.length})`]] : []), ['some', 'Elegir páginas']];
  const r = await sheet({ title: 'Exportar', body: [choice('Formato', 'as', FORMATS, 'pdf'), ...(all.length > 1 ? [choice('Páginas', 'which', opts, 'all')] : [])], ok: 'Seguir' });
  if (!r) return;
  if (r.which === 'some') { if (nb?.id !== b.id) await openBook(b.id); picked = new Set(); pickAs = r.as; return overview(); }
  await doExport(b, r.which === 'now' ? [now] : r.which === 'star' ? star : all, r.as);
}
async function doExport(b, ids, as) {
  const name = fileName(b.name), files = [];
  if (as === 'pdf') {
    toast('Preparando el PDF…', 0);
    files.push(new File([await F.exportPdf({ ...b, pageIds: ids }, (i, n) => toast(`Preparando el PDF: página ${i} de ${n}`, 0))], name + '.pdf', { type: 'application/pdf' }));
  } else for (const [n, id] of ids.entries()) {
    toast(ids.length > 1 ? `Preparando la imagen ${n + 1} de ${ids.length}` : 'Preparando la imagen…', 0);
    const p = await db.get('pages', id); if (p) files.push(new File([await pageImage(p)], b.board ? name + '.png' : `${name} - página ${b.pageIds.indexOf(id) + 1}.png`, { type: 'image/png' }));
  }
  $('toast').hidden = true;
  await offer(files, as === 'pdf' ? 'Elige «Guardar en Archivos» para dejarlo en el iPad o en iCloud Drive.' : 'Puedes guardarlo en Fotos o enviarlo.');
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
  errs.length ? toast(errs.join(' '), 9000, true) : toast(files.length > 1 ? 'PDF añadidos' : 'PDF añadido');
  await home();
});
$('do-backup').onclick = safe(async () => {
  toast('Preparando la copia…', 0);
  const at = Date.now(), blob = await F.makeBackup();
  $('toast').hidden = true;
  if (await offer([new File([blob], `appuntes-${today()}.apuntes`, { type: blob.type })], 'Guárdala fuera de la app, por ejemplo en iCloud Drive. Así podrás recuperarla si pierdes el iPad o borras la app.')) { setPref('backup', at); drawHome(); }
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
let tool = 'pen', fingers = pref('fingers', false), wholeErase = pref('whole', true), onlyHl = pref('onlyhl', false), smooth = [100, 70, 50].find(x => pref('smooth2', 50) >= x) || 50;
const BOARD = D.PAPERS.filter(p => ['liso', 'cuadricula', 'puntos'].includes(p[0]));
let two = pref('two', false), touched = null; // touched: última página usada, para saber cuál de las dos que se ven es la actual
const size = { pen: 1.6, hl: 14, er: 8, text: 16, ...pref('size', {}) }, color = { pen: INKS[0], hl: MARKS[0], text: INKS[0], tape: PASTELS[3], ...pref('color', {}) };
const SIZES = { pen: [.9, 1.6, 2.8, 5, 8], hl: [8, 14, 22, 32], er: [4, 8, 18], text: [12, 16, 22, 32], tab: [.9, 1.6, 2.8, 5, 8] };
let style = pref('style', 'pluma'); // trazo del bolígrafo: con presión, uniforme o discontinuo
const STYLES = [['pluma', 'Trazo con presión'], ['boli', 'Trazo uniforme'], ['raya', 'Trazo discontinuo']];
const TOOLS = [['pen', 'Bolígrafo'], ['hl', 'Subrayador'], ['er', 'Goma'], ['text', 'Texto con teclado'], ['lasso', 'Lazo para seleccionar'], ['tape', 'Cinta para tapar'], ['laser', 'Puntero láser']];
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

async function openBook(id, page) {
  const b = await db.get('notebooks', id), by = new Map((await db.pagesOf(id)).map(p => [p.id, p]));
  nb = { ...b, pageIds: b.pageIds.filter(i => by.has(i)) };
  past = []; future = []; sel = edit = draw = touched = null; two = !nb.board && pref('two', false);
  $('editor').classList.toggle('board', !!nb.board); $('pages').classList.toggle('board', !!nb.board);
  const look = nb.board && trim(by);
  $('home').hidden = true; $('editor').hidden = false; $('editor').classList.remove('bare'); document.body.classList.remove('clear');
  $('nb-name').textContent = nb.name; $('status').textContent = ''; $('status').className = '';
  io?.disconnect();
  io = new IntersectionObserver(es => { for (const e of es) { const v = views.find(x => x.el === e.target); if (!v) continue; v.on = e.isIntersecting; v.on ? paint(v) : unpaint(v); } }, { root: $('scroll'), rootMargin: '60% 0px' });
  views = nb.pageIds.map(i => mk(by.get(i)));
  $('pages').replaceChildren(...views.map(v => v.el), addBtn);
  S = fit(); layout(); $('scroll').scrollTo(0, 0); if (look) openBoard(look);
  const go = !look && views[page ?? (cfg.resume && pref('pos', {})[id] || 0)]; if (go && go !== views[0]) go.el.scrollIntoView({ block: 'start' });
  for (const v of views) io.observe(v.el);
  drawTools(); counter(); stayAwake();
  if (!FRAME) { if (!tabs.includes(id)) tabs = [...tabs, id].slice(-8); await drawTabs(); }
}
// Recuerda la página en la que estabas.
function savePos() { if (!nb || !views.length) return; if (nb.board) return saveSpot(); const p = pref('pos', {}); p[nb.id] = views.indexOf(here_()); setPref('pos', p); }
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
  const all = new Map((await db.all('notebooks')).filter(b => !b.trash).map(b => [b.id, b]));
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
  const [fs, bs] = await Promise.all([db.all('folders'), db.all('notebooks')]), list = bs.filter(b => !b.trash && !skip.includes(b.id)).sort((a, b) => b.updated - a.updated);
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
  const id = await bookPick('Abrir al lado', [nb.id, rec?.nb]); if (!id || !nb) return;
  const f = el('iframe', { title: 'Segundo cuaderno', src: './?libro=' + encodeURIComponent(id), allow: 'clipboard-read; clipboard-write; web-share; screen-wake-lock' });
  side = { id, f }; $('split').setAttribute('aria-pressed', true);
  reflow(() => { document.body.append(f); document.body.classList.add('split'); });
});
async function closeSide() {
  if (!side) return true;
  const w = side.f.contentWindow;
  if (w?.apClose && !await w.apClose()) { toast('El otro cuaderno todavía no se ha guardado.', 8000); return false; }
  const f = side.f; activate(false); side = null; $('split').setAttribute('aria-pressed', false);
  const change = () => { f.remove(); document.body.classList.remove('split'); };
  nb ? reflow(change) : change();
  if (nb) drawTools();
  return true;
}
window.apCloseSide = once(closeSide);
if (FRAME) { window.apClose = closeBook; $('close-side').hidden = false; $('close-side').onclick = () => parent.apCloseSide(); }

// Pantalla encendida mientras hay un cuaderno abierto, si está activado en Ajustes.
let lock = null;
function stayAwake() {
  const want = (cfg.awake || rec) && nb && !document.hidden;
  if (want && !lock) navigator.wakeLock?.request('screen').then(l => { lock = l; l.onrelease = () => { lock = null; }; if (!nb) l.release(); }).catch(() => {});
  if (!want && lock) lock.release().catch(() => {});
}
const addBtn = el('button', { id: 'add-page', textContent: 'Añadir página', onclick: safe(() => addPage(views.length)) });
const mk = page => ({ page, el: el('div', { className: 'page' }), on: false, tick: 0 });
// Ancho de la columna izquierda y de la derecha cuando se ven dos páginas.
const cols = () => { const m = k => Math.max(0, ...views.filter((_, i) => i % 2 === k).map(v => v.page.w)), a = m(0); return [a, m(1) || a]; };
const fit = () => nb?.board ? 1 : Math.min(1.7, ($('scroll').clientWidth - 32) / Math.max(two ? cols()[0] + cols()[1] : Math.max(...views.map(v => v.page.w)), 100));
let fitS = 0, wide = 0; // ajuste y ancho de la última vez, para saber si al girar hay que volver a ajustar
// Medidas enteras en pantalla: así los píxeles del lienzo caen justo sobre los del iPad.
function layout() { for (const v of views) { v.el.style.width = Math.round(v.page.w * S) + 'px'; v.el.style.height = Math.round(v.page.h * S) + 'px'; }
  $('pages').classList.toggle('two', two); $('two').setAttribute('aria-pressed', two);
  $('pages').style.gridTemplateColumns = two ? cols().map(w => Math.round(w * S) + 'px').join(' ') : '';
  if (nb.board) views[0].el.style.cssText += paperCss(views[0].page);
  addBtn.classList.toggle('alone', views.length % 2 === 0); fitS = fit(); wide = sc.clientWidth;
}
// La página entera se pinta con la definición de la pantalla mientras quepa en memoria.
// Con más zoom queda de fondo una versión más ligera y encima va un recorte nítido de lo que se ve.
const full = () => S * (devicePixelRatio || 1);
const res = p => p.inf ? Math.min(full(), Math.sqrt(6e6 / (p.w * p.h))) : full() ** 2 * p.w * p.h <= 7e6 ? full() : Math.sqrt(3e6 / (p.w * p.h));
function dropHd(v) { v.hdTick = (v.hdTick || 0) + 1; v.job?.cancel?.(); v.job = null; if (v.hd) { for (const c of [v.hd.bg, v.hd.ink]) c.width = 0; v.hd.el.remove(); v.hd = null; } }
let hdT; const hdSoon = () => { clearTimeout(hdT); hdT = setTimeout(() => { if (draw || pinch) return hdSoon(); for (const v of views) if (v.on) sharpen(v).catch(fail); }, 110); };
function hdCss(hd, page, W, H) {
  const { a, b, c, d } = hd; hd.css = `left:${a / W * 100}%;top:${b / H * 100}%;width:${(c - a) / W * 100}%;height:${(d - b) / H * 100}%`;
  hd.el.style.cssText = hd.css + (page.inf ? ';' + paperCss(page, a, b) : '');
}
async function sharpen(v) {
  const k = full(), s = sc.getBoundingClientRect(), r = v.el.getBoundingClientRect(), W = r.width, H = r.height;
  const see = m => { const mx = s.width * m, my = s.height * m; return [Math.max(0, Math.floor(s.left - r.left - mx)), Math.max(0, Math.floor(s.top - r.top - my)), Math.min(W, Math.ceil(s.right - r.left + mx)), Math.min(H, Math.ceil(s.bottom - r.top + my))]; };
  const [a, b, c, d] = see(0);
  if (k <= res(v.page) * 1.01 || c <= a || d <= b) return dropHd(v);
  const o = v.hd;
  if (o && o.k === k && o.a <= a && o.b <= b && o.c >= c && o.d >= d) return;
  const [x0, y0, x1, y1] = see(v.page.inf ? .2 : .12), dpr = k / S, t = v.hdTick = (v.hdTick || 0) + 1;
  const hd = { k, a: x0, b: y0, c: x1, d: y1, x: x0 / S, y: y0 / S, el: el('div', { className: 'hd' }) };
  const make = () => el('canvas', { width: Math.round((x1 - x0) * dpr), height: Math.round((y1 - y0) * dpr) });
  hd.bg = v.page.inf ? el('canvas', { width: 0, height: 0 }) : make(); hd.ink = make(); hd.el.append(hd.bg, hd.ink);
  hdCss(hd, v.page, W, H);
  v.job?.cancel?.(); v.job = null;
  if (v.page.pdf) { if (!await F.renderPdfPage(v.page.pdf, hd.bg, k, hd.x, hd.y, j => { if (t === v.hdTick) v.job = j; else j.cancel(); })) return; }
  else if (!v.page.inf) { const g = hd.bg.getContext('2d'); aim(g, hd); D.drawPaper(g, v.page); }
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
  D.drawItems(g, v.page.items, pics, v.hide || (edit?.v === v ? new Set([edit.item]) : null), area || full);
  g.restore();
}
function unpaint(v) {
  v.tick++; v.bgK = 0;
  for (const c of [v.bg, v.ink]) if (c) { c.width = c.height = 0; c.remove(); }
  v.bg = v.ink = null; dropHd(v);
}
function paint(v) {
  const k = res(v.page);
  if (v.bgK !== k && !v.page.inf) { v.bgK = k; paintBg(v, k).catch(e => { v.bgK = 0; fail(e); }); }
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
function hist() { if (FRAME) return parent.ap.hist(); const [p, f] = target().steps(); $('undo').disabled = !p; $('redo').disabled = !f; }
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
$('undo').onclick = () => target().undo();
$('redo').onclick = () => target().redo();

// ---- Barra de herramientas ----
// Con dos cuadernos a la vez hay una sola barra, la del principal. Cada lado ofrece estas funciones y la barra actúa
// sobre el lado que se tocó por última vez; herramienta, colores y grosores son los mismos en los dos.
let active = false; // true: el lado del marco
const mine = {
  kind: () => kind(), item: () => edit?.item || sel?.item, restyle: p => restyle(p), steps: () => [past.length, future.length],
  undo: () => step(past, future, 'a'), redo: () => step(future, past, 'b'), clean: () => { endEdit(); unselect(); }, erased: () => erasedAt,
  table: () => addTable(), images: f => addImages(f), text: t => addText(t), clip: () => pasteClip(), busy: () => !!draw,
  set: o => { ({ tool, style, smooth, wholeErase, onlyHl, pal } = o); Object.assign(size, o.size); Object.assign(color, o.color); },
  bare: on => setBare(on), turnBare: () => bare(), pick: t => pick(t), draw: () => drawTools(), hist: () => hist(), activate: on => activate(on)
};
window.ap = mine;
const other = () => side?.f.contentWindow?.ap, target = () => active && other() || mine, sides = () => [mine, other()].filter(Boolean);
function activate(on) {
  if (!side) on = false;
  document.body.classList.toggle('at-side', on); if (active === on) return;
  (active ? other() : mine)?.clean(); active = on; drawTools();
}
const kind = () => { const i = edit?.item || sel?.item; return i?.t === 't' ? 'text' : i?.t === 'g' && tool === 'lasso' ? 'tab' : tool === 'lasso' ? sel?.items ? 'mix' : null : tool === 'laser' ? null : tool; };
function drawTools() {
  if (FRAME) return parent.ap.draw();
  other()?.set({ tool, style, smooth, wholeErase, onlyHl, pal, size, color });
  const T = target();
  const press = (b, on) => { b.setAttribute('aria-pressed', on); b.onpointerdown = e => e.preventDefault(); return b; };
  // Estos botones no se vuelven a crear: puede haber un dedo apoyado en uno.
  if (!$('tool-list').firstChild) $('tool-list').append(...TOOLS.map(([t, label]) => { const b = el('button', { className: 'icon', ariaLabel: label, title: label, innerHTML: `<svg><use href="#i-${t}"/></svg>`, onclick: () => pick(t) }); b.dataset.t = t; return b; }));
  for (const b of $('tool-list').children) press(b, b.dataset.t === tool);
  const k = T.kind(), it = T.item();
  $('sizes').replaceChildren(...(SIZES[k] || []).map((s, i) => {
    const u = el(k === 'text' ? 'span' : 'u');
    if (k === 'text') { u.textContent = 'A'; u.style.fontSize = 13 + i * 5 + 'px'; } else u.style.width = u.style.height = 5 + i * 5 + 'px';
    return press(el('button', { ariaLabel: `Tamaño ${i + 1}`, onclick: () => { if (k !== 'tab') { size[k] = s; setPref('size', size); } T.restyle({ size: s }); drawTools(); } }, u), s === (it?.size || size[k]));
  }));
  if (k === 'er') { // un solo botón que va cambiando: todo el trazo, solo lo que se toca, o solo el subrayador
    const m = onlyHl ? 2 : wholeErase ? 0 : 1, set = (w, h) => { wholeErase = w; onlyHl = h; setPref('whole', w); setPref('onlyhl', h); };
    $('sizes').append(press(el('button', { textContent: ['Trazo entero', 'Solo la parte', 'Solo marcador'][m], className: 'word', onclick: () => { set(...[[false, false], [false, true], [true, false]][m]); drawTools(); } }), true));
  }
  const list = k && k !== 'er' ? (pal || fresh())[palette(k)].map(x => x.c) : [], now = it?.c || color[k];
  const setC = c => { if (k !== 'tab' && k !== 'mix') { color[k] = c; setPref('color', color); } useColor(k, c); T.restyle({ c }); drawTools(); };
  $('colors').replaceChildren(...list.map(c => { const b = press(el('button', { ariaLabel: 'Color ' + c, onclick: () => setC(c) }), c === now); b.style.setProperty('--c', c); return b; }));
  if (list.length) $('colors').append(press(el('button', { className: 'wheel', ariaLabel: 'Más colores', onclick: safe(async () => { const c = await colorSheet(now); if (c) setC(c); }) }), !!now && !list.includes(now)));
  $('smooths').replaceChildren(...(k === 'pen' || k === 'hl' ? [50, 70, 100] : []).map(n => press(el('button', { textContent: n + '%', ariaLabel: `Suavidad ${n} %`, onclick: () => { smooth = n; setPref('smooth2', n); drawTools(); } }), n === smooth)));
  const st = STYLES.findIndex(x => x[0] === style);
  $('styles').replaceChildren(...(k === 'pen' ? [el('button', { className: 'icon', ariaLabel: `${STYLES[st][1]}. Tocar para cambiar`, innerHTML: `<svg><use href="#i-${style}"/></svg>`, onclick: () => { const n = STYLES[(st + 1) % 3]; style = n[0]; setPref('style', style); drawTools(); toast(n[1], 1500); } })]
    : k === 'text' ? [press(el('button', { className: 'icon', textContent: 'N', ariaLabel: 'Negrita', style: 'font-weight:800', onclick: () => { const b = it ? !it.b : !bold; if (!it) bold = b; T.restyle({ b: b ? 1 : 0 }); drawTools(); } }), it ? !!it.b : bold)] : []));
  $('options').hidden = !k;
  hist();
}
let bold = false;
// Colores pastel, vivos o cualquiera.
async function colorSheet(now) {
  const d = $('sheet'), grid = (t, list) => [el('p', { textContent: t }), el('div', { className: 'swatches' }, ...list.map(c => { const b = el('button', { value: c, ariaLabel: 'Color ' + c }); b.style.setProperty('--c', c); if (c === now) b.setAttribute('aria-current', 'true'); return b; }))];
  const own = el('input', { type: 'color', value: now || '#000000', ariaLabel: 'Elegir otro color', onchange: e => d.close(e.target.value) });
  const r = await sheet({ title: 'Colores', ok: null, cancel: 'Cerrar', body: [...grid('Pastel', PASTELS), ...grid('Vivos y oscuros', VIVID), el('label', { className: 'any' }, 'Cualquier otro', own)] });
  return /^#[0-9a-f]{6}$/i.test(r || '') ? r : null;
}
// Con el lápiz o la palma apoyados en la pantalla, Safari no envía el «clic» de un segundo dedo.
// Por eso la barra responde al levantar el dedo y descarta el clic que pueda llegar después.
// Imagen y pegar necesitan el clic de verdad.
let tapAt = 0, erasedAt = 0;
$('tools').addEventListener('pointerdown', e => {
  const b = e.target.closest('button');
  if (!b || e.pointerType === 'mouse' || b.id === 'add-img' || b.id === 'paste') return;
  // Goma rápida: mientras se mantiene apretada borra, y al soltarla vuelve lo que hubiera. Con un toque corto se queda puesta.
  const back = b.dataset.t === 'er' && tool !== 'er' ? tool : null, t0 = Date.now();
  if (back) pick('er');
  const off = () => { removeEventListener('pointerup', up, true); removeEventListener('pointercancel', no, true); };
  const release = () => { tapAt = Date.now(); if (tool === 'er' && (tapAt - t0 > 400 || Math.max(...sides().map(a => a.erased())) > t0)) pick(back); };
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
function pick(t) { if (FRAME) return parent.ap.pick(t); for (const a of sides()) a.clean(); tool = t; drawTools(); }
function restyle(p) {
  if (edit) { change(edit, p); placeArea(); queueText(); }
  else if (sel?.items) {
    if (!p.c) return;
    const was = sel.v.page.items, map = new Map(sel.items.map(i => [i, i.t === 'i' ? i : { ...i, c: p.c }]));
    setItems(sel.v, was.map(i => map.get(i) || i)); sel.items = [...map.values()]; commit(sel.v, was); soon(sel.v);
  }
  else if (sel && (sel.item.t === 't' || kind() === 'tab')) { const b = sel.v.page.items; change(sel, p); commit(sel.v, b); soon(sel.v); placeSel(); }
}
function change(h, p) { const n = { ...h.item, ...p }; setItems(h.v, h.v.page.items.map(i => i === h.item ? n : i)); h.item = n; }

// ---- Lápiz, dedo y ratón ----
for (const x of [$('scroll'), document.querySelector('#editor header')]) x.addEventListener('pointerdown', () => P.ap.activate(!!FRAME), true);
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
    endPinch();
  }
  if (!v || tool === 'text' || draw || pinch || e.button > 0) return;
  if (e.pointerType === 'touch' && (!fingers || Date.now() - penAt < 800)) return;
  e.preventDefault(); unselect();
  try { sc.setPointerCapture(e.pointerId); } catch {}
  const before = v.page.items; if (tool === 'er') erasedAt = Date.now();
  draw = { id: e.pointerId, v, before, type: e.pointerType };
  if (tool === 'lasso' || tool === 'tape' || tool === 'laser') {
    draw.as = tool; draw.p = []; draw.cv = tool === 'laser' ? el('canvas') : live; draw.ctx = lay(draw.cv, v, false);
  } else if (tool !== 'er') {
    draw.s = { t: 's', c: color[tool], w: size[tool], p: [] }; if (tool === 'hl') draw.s.hl = 1; else if (style !== 'pluma') { draw.s.u = 1; if (style === 'raya') draw.s.d = 1; }
    draw.raw = []; draw.ctx = lay(live, v, draw.s.hl);
  }
  feed(e);
});
// Coloca el lienzo de escritura sobre una página. (ox, oy): dónde empieza esa página respecto a la del trazo.
function lay(cv, v, hl, ox = 0, oy = 0) {
    const o = v.hd, k = o ? o.k : res(v.page), g = cv.getContext('2d');
    // El lienzo se reutiliza entre trazos: crear uno nuevo en cada letra era lo más lento.
    const w = o ? o.ink.width : Math.round(v.page.w * k), h = o ? o.ink.height : Math.round(v.page.h * k);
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
  if (d.as) return guide(d, x, y);
  if (!d.s) {
    const can = i => i.t === 's' && (!onlyHl || i.hl), r = size.er / 2, [lx, ly] = d.last || [x, y], n = Math.max(1, Math.ceil(Math.hypot(x - lx, y - ly) / Math.max(1.5, r)));
    let items = d.v.page.items, area = null; const was = items;
    for (let q = 1; q <= n; q++) {
      const ex = lx + (x - lx) * q / n, ey = ly + (y - ly) * q / n;
      if (items.some(i => can(i) && D.touches(i, ex, ey, r))) items = items.flatMap(i => can(i) && D.touches(i, ex, ey, r) ? (wholeErase ? [] : D.cut(i, ex, ey, r)) : [i]);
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
// Lazo, cinta y puntero: se ven mientras se dibujan, pero no son trazos.
function guide(d, x, y) {
  const p = d.p, n = p.length, c = d.ctx; if (n && Math.hypot(x - p[n - 2], y - p[n - 1]) * S < 1) return;
  p.push(x, y); c.save();
  if (d.as === 'tape') {
    c.clearRect(-9, -9, d.v.page.w + 18, d.v.page.h + 18); c.fillStyle = color.tape; c.globalAlpha = .8; c.fillRect(...tapeBox(p));
  } else {
    const red = d.as === 'laser'; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = red ? '#ff2d2d' : '#2f6fe0'; c.lineWidth = (red ? 4 : 1.6) / S; if (!red) c.setLineDash([6 / S, 5 / S]);
    c.clearRect(-9, -9, d.v.page.w + 18, d.v.page.h + 18); c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); if (n < 2) c.lineTo(x + .01, y);
    if (red) { c.shadowColor = '#ff2d2d'; c.shadowBlur = 12; } c.stroke(); if (red) { c.shadowBlur = 0; c.strokeStyle = '#fff'; c.lineWidth = 1.4 / S; c.stroke(); }
  }
  c.restore();
}
// Una pasada horizontal del lápiz da una cinta del alto de una línea; en diagonal, el rectángulo entero.
function tapeBox(p) { const a = p[0], b = p[1], x = p.at(-2), y = p.at(-1), h = Math.abs(y - b); return h < 14 ? [Math.min(a, x), b - 11, Math.abs(x - a), 22] : [Math.min(a, x), Math.min(b, y), Math.abs(x - a), h]; }
let guideAt = 0;
function endGuide(d, cancel) {
  const { v, p } = d; guideAt = Date.now();
  if (d.as === 'laser') { const cv = d.cv; cv.classList.add('fade'); setTimeout(() => { cv.width = 0; cv.remove(); }, 1500); return; }
  d.ctx.clearRect(-9, -9, v.page.w + 18, v.page.h + 18); if (cancel) return;
  let r = 0; for (let i = 2; i < p.length; i += 2) r = Math.max(r, Math.hypot(p[i] - p[0], p[i + 1] - p[1]));
  if (r * S < 9) return tapAtPage(v, p[0], p[1]); // ha sido un toque
  if (d.as === 'tape') {
    const [x, y, w, h] = tapeBox(p), was = v.page.items; setItems(v, [...was, { t: 'k', x: r2(x), y: r2(y), w: r2(w), h: r2(h), c: color.tape }]); commit(v, was); return soon(v);
  }
  const L = v.page.items.filter(i => D.inLasso(i, p)); if (L.length) selectAny(v, L);
}
// Un toque: levanta o baja la cinta; con el lazo, selecciona lo que hay debajo.
function tapAtPage(v, x, y) {
  const k = v.page.items.findLast(i => i.t === 'k' && x > i.x && x < i.x + i.w && y > i.y && y < i.y + i.h);
  if (k && tool !== 'lasso') { setItems(v, v.page.items.map(i => i === k ? { ...k, o: k.o ? 0 : 1 } : i)); save(v); soon(v); return true; }
  if (tool !== 'lasso') return false;
  const i = k || hit(v, x, y) || v.page.items.findLast(i => i.t === 's' && D.touches(i, x, y, 6 / S)); if (i) selectAny(v, [i]);
  return true;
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
  if (d.as) return endGuide(d, cancel);
  if (d.s) wipeLive(d);
  if (cancel) { setItems(d.v, d.before); soon(d.v); return; }
  if (d.s) {
    d.s.p = D.smoothStroke(d.raw, reach(), Math.max(1.5 / S, reach() / 3.5)); d.s = { ...d.s, p: D.simplify(D.toLines(d.s)).map(r2), l: 1 };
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
// Quita o pone las barras, en los dos lados si hay dos cuadernos.
function bare() {
  if (FRAME) return parent.ap.turnBare(); if (!nb) return;
  const on = !ed.classList.contains('bare');
  document.body.classList.toggle('clear', on); for (const a of sides()) a.bare(on);
  if (on) toast('Toca con cuatro dedos para volver a ver la interfaz.', 2500); else $('toast').hidden = true;
}
function setBare(on) { if (nb && ed.classList.contains('bare') !== on) reflow(() => ed.classList.toggle('bare', on)); }
const onPages = e => [...e.touches].filter(t => sc.contains(t.target));
const stylus = e => [...e.changedTouches].some(t => t.touchType === 'stylus');
sc.addEventListener('touchstart', e => {
  if (e.target.closest('textarea,.sel')) return;
  const pen = stylus(e);
  if (tool !== 'text' && (pen || draw?.type === 'pen' || Date.now() - penAt < 250 || (fingers && e.target.closest('.page') && !e.target.closest('button')))) e.preventDefault();
  const ts = onPages(e);
  if (ts.length === 1) hold(false);
  if (ts.length === 2 && !pinch && !pen && draw?.type !== 'pen' && Date.now() - penAt > 300) { e.preventDefault(); if (draw) endDraw(true); startPinch(ts); }
}, { passive: false });
sc.addEventListener('touchmove', e => {
  if (draw && e.cancelable) e.preventDefault();
  if (!pinch) { if (held && e.cancelable) e.preventDefault(); return; }
  if (e.cancelable) e.preventDefault();
  const ts = pinch.ids.map(i => [...e.touches].find(t => t.identifier === i)); if (!ts[0] || !ts[1]) return;
  const m = mid(ts);
  if (!pinch.go) { if (tap && !tap.moved) return; startPinch(ts); pinch.go = true; } // hasta que no se mueven puede ser un toque y no un zoom
  const p = pinch, s = sc.getBoundingClientRect(), k = p.k = Math.max(low() / S, Math.min(6 / S, m.d / p.d)), cw = sc.clientWidth;
  p.mx = m.x; p.my = m.y;
  // Los mismos topes que tendrá la página al soltar: así no se recoloca sola al levantar los dedos.
  const wide = p.pw * k + 32, left = s.left + p.bx, top = s.top + p.by, side = (p.w - p.pw) / 2 * k - 16;
  if (nb.board) { $('pages').style.transform = `translate(${m.x - p.ox * k - left}px,${m.y - p.oy * k - top}px) scale(${k})`; return; }
  const x = wide <= cw ? s.left + (cw - p.w * k) / 2 : Math.max(s.left + cw - wide - side, Math.min(s.left - side, m.x - p.ox * k));
  const y = Math.max(s.top + sc.clientHeight - p.pad - (p.h - p.pad) * k, Math.min(s.top, m.y - p.oy * k));
  $('pages').style.transform = `translate(${x - left}px,${y - top}px) scale(${k})`;
}, { passive: false });
// Mientras dura el gesto se para el desplazamiento de Safari, que con su inercia se llevaba la página a otro sitio.
let held = false;
function hold(on) { if (held !== on) { held = on; sc.style.overflow = on ? 'hidden' : ''; } }
function startPinch(ts) {
  hold(true);
  const m = mid(ts), g = $('pages'), r = g.getBoundingClientRect(), s = sc.getBoundingClientRect(), pw = two ? cols()[0] + cols()[1] : Math.max(...views.map(v => v.page.w));
  pinch = { ids: ts.map(t => t.identifier), d: m.d || 1, k: 1, mx: m.x, my: m.y, ox: m.x - r.left, oy: m.y - r.top, bx: r.left - s.left, by: r.top - s.top, w: r.width, h: r.height, pw: pw * S, pad: parseFloat(getComputedStyle(g).paddingBottom) };
}
// Se queda exactamente lo que se estaba viendo: se mide con la página todavía ampliada.
function endPinch() {
  if (!pinch) return; const p = pinch; pinch = null;
  if (!p.go) return;
  const a = spotAt(p.mx, p.my, S * p.k); $('pages').style.transform = ''; zoom(S * p.k, p.mx, p.my, a);
}
const unpinch = e => {
  const ts = onPages(e);
  if (pinch && !pinch.ids.every(i => ts.some(t => t.identifier === i))) { endPinch(); if (ts.length > 1 && !stylus(e)) { startPinch(ts); pinch.go = true; } }
  if (!ts.length) hold(false);
};
sc.addEventListener('touchend', unpinch); sc.addEventListener('touchcancel', unpinch);
for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, e => e.preventDefault());

// Página y punto de la página que hay en un sitio de la pantalla, con el tamaño k al que se ve.
function spotAt(x, y, k) {
  const [v, r] = views.map(v => [v, v.el.getBoundingClientRect()]).sort((a, b) => gap(a[1], y) - gap(b[1], y) || gapX(a[1], x) - gapX(b[1], x))[0];
  return [v, (x - r.left) / k, (y - r.top) / k];
}
const low = () => nb.board ? .1 : .4;
// Cambia el zoom sin mover lo que hay en (x, y).
function zoom(ns, x, y, spot = spotAt(x, y, S)) {
  let [v, px, py] = spot; const was = held; endEdit(); hold(true);
  S = Math.max(low(), Math.min(6, ns));
  if (nb.board) { const s = sc.getBoundingClientRect(), a = px - (x - s.left) / S, b = py - (y - s.top) / S, [L, T] = room(v, [a, b, a + s.width / S, b + s.height / S]); px += L; py += T; }
  layout();
  const q = v.el.getBoundingClientRect();
  sc.scrollLeft += q.left + px * S - x; sc.scrollTop += q.top + py * S - y;
  if (!was) hold(false);
  for (const o of views) if (o.on) paint(o);
  hdSoon(); placeSel(); counter();
}

// ---- Pizarra sin límite ----
// Es una sola página que crece por el lado al que te acercas. Siempre sobra alrededor una pantalla entera de papel.
// Al crecer por la izquierda o por arriba se desplaza todo lo escrito, también lo que hay en deshacer y rehacer.
// Los saltos son múltiplos de 576 (= 18 × 32) para que la cuadrícula no se mueva.
const STEP = 576;
let fingersOn = 0, roomT;
for (const t of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(t, e => { fingersOn = e.touches.length; }, { capture: true, passive: true });
const shownRect = v => { const r = v.el.getBoundingClientRect(), s = sc.getBoundingClientRect(), x = (s.left - r.left) / S, y = (s.top - r.top) / S; return [x, y, x + s.width / S, y + s.height / S]; };
function roomSoon() {
  clearTimeout(roomT); if (nb?.board) roomT = setTimeout(() => {
    if (!nb?.board) return; if (draw || pinch || edit || sel?.held || fingersOn) return roomSoon();
    const v = views[0], [L, T] = room(v, shownRect(v)); if (L === null) return;
    hold(true); layout(); sc.scrollLeft += L * S; sc.scrollTop += T * S; hold(false); paint(v); placeSel(); hdSoon();
  }, 160);
}
// Hace sitio alrededor de lo que se ve. Devuelve lo que se ha movido todo, o [null] si no hacía falta.
function room(v, [x0, y0, x1, y1]) {
  const mx = x1 - x0, my = y1 - y0, p = v.page, need = (gap, m) => gap < m * .5 ? Math.ceil((m - gap) / STEP) * STEP : 0;
  const L = need(x0, mx), T = need(y0, my), R = need(p.w - x1, mx), B = need(p.h - y1, my);
  if (!L && !T && !R && !B) return [null, null];
  const items = L || T ? shifted(L, T, p.id) : p.items;
  v.page = { ...p, w: p.w + L + R, h: p.h + T + B, items };
  const o = v.hd; v.hdTick = (v.hdTick || 0) + 1; // un recorte a medio hacer ya no vale
  if (o) { const q = o.k / (devicePixelRatio || 1); o.a += L * q; o.c += L * q; o.b += T * q; o.d += T * q; o.x += L; o.y += T; hdCss(o, v.page, v.page.w * q, v.page.h * q); }
  v.area = null; return [L, T];
}
function shifted(L, T, id) {
  const one = new Map(), lists = new Map(), v = views[0];
  const mv = i => { let n = one.get(i); if (!n) one.set(i, n = D.place(i, L, T)); return n; }, all = a => { let n = lists.get(a); if (!n) lists.set(a, n = a.map(mv)); return n; };
  const out = all(v.page.items);
  for (const h of [...past, ...future]) { h.a = all(h.a); h.b = all(h.b); }
  if (sel) { if (sel.items) sel.items = sel.items.map(mv); else sel.item = mv(sel.item); }
  return out;
}
// Al abrir se quita el papel sobrante y se vuelve al sitio donde se dejó.
function trim(by) {
  const id = nb.pageIds[0], p = by.get(id), b = p.items.length ? D.boxOf(p.items) : [0, 0, STEP, STEP], L = -Math.floor(b[0] / STEP) * STEP, T = -Math.floor(b[1] / STEP) * STEP;
  const q = { ...p, items: L || T ? p.items.map(i => D.place(i, L, T)) : p.items, w: Math.ceil(b[2] + L), h: Math.ceil(b[3] + T) }; by.set(id, q);
  return { x: b[0] + L, y: b[1] + T, at: pref('spot', {})[id] };
}
function openBoard({ x, y, at }) {
  const v = views[0], W = sc.clientWidth, H = sc.clientHeight; if (at) S = Math.max(.1, Math.min(6, at[2]));
  const a = x + (at ? at[0] : -40), b = y + (at ? at[1] : -40), [L, T] = room(v, [a, b, a + W / S, b + H / S]);
  layout(); sc.scrollTo((a + L) * S, (b + T) * S);
}
function saveSpot() {
  const v = views[0], p = pref('spot', {}), b = v.page.items.length ? D.boxOf(v.page.items) : null, [x, y] = shownRect(v);
  if (b) p[v.page.id] = [r2(x - b[0]), r2(y - b[1]), S]; else delete p[v.page.id]; setPref('spot', p);
}
function seeAll() {
  const v = views[0], r = sc.getBoundingClientRect(); if (!v.page.items.length) return toast('La pizarra está en blanco.');
  const b = D.boxOf(v.page.items), k = Math.min(1.5, (r.width - 60) / (b[2] - b[0]), (r.height - 60) / (b[3] - b[1]));
  zoom(k, r.left + r.width / 2, r.top + r.height / 2, [v, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2]);
}
// El papel de la pizarra lo repite el propio navegador: siempre nítido y sin gastar memoria.
function paperCss(p, x = 0, y = 0) {
  let u = D.GRID * S; while (u < 9) u *= 2;
  const dots = p.paper === 'puntos', l = Math.max(.6, .6 * S), m = dots ? u / 2 : 0, c = [`background-color:${p.tint || '#fff'}`];
  if (dots) c.push(`background-image:radial-gradient(circle at center,${D.DOT_COLOR} ${Math.max(.7, .9 * S)}px,transparent ${Math.max(.7, .9 * S) + .6}px)`);
  if (p.paper === 'cuadricula') c.push(`background-image:linear-gradient(90deg,${D.LINE_COLOR} ${l}px,transparent 0),linear-gradient(${D.LINE_COLOR} ${l}px,transparent 0)`);
  c.push(`background-size:${u}px ${u}px;background-position:${-((x + m) % u)}px ${-((y + m) % u)}px`);
  return c.join(';');
}
const gap = (r, y) => y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
const gapX = (r, x) => Math.max(0, r.left - x, x - r.right);
const center = k => { const r = sc.getBoundingClientRect(); zoom(S * k, r.left + r.width / 2, r.top + r.height / 2); };
$('zoom-in').onclick = () => center(1.25); $('zoom-out').onclick = () => center(.8);
// Al girar el iPad se reajusta solo si estaba ajustada al ancho; si habías ampliado, se respeta tu zoom.
let rsT; addEventListener('resize', () => { if (!nb || edit) return; clearTimeout(rsT); rsT = setTimeout(() => {
  if (!nb || edit || draw || pinch) return; if (sc.clientWidth === wide) return hdSoon();
  const r = sc.getBoundingClientRect(); zoom(Math.abs(S - fitS) < .01 ? fit() : S, r.left + r.width / 2, r.top);
}, 150); });

// ---- Textos e imágenes ----
const box = i => i.t === 't' ? [i.x, i.y, i.w, D.textHeight(i)] : [i.x, i.y, i.w, i.h];
const hit = (v, x, y) => { const f = t => v.page.items.findLast(i => { if (i.t !== t) return false; const [a, b, w, h] = box(i); return x > a - 6 && x < a + w + 6 && y > b - 6 && y < b + h + 6; }); return f('t') || f('i') || f('g'); };
const CLONE = x => P.structuredClone(x), P = FRAME ? parent : window;
sc.addEventListener('click', e => {
  if (e.target.closest('.sel,textarea,#add-page') || Date.now() - guideAt < 600) return;
  if (tool !== 'text') { const pe = e.target.closest('.page'), v = pe && views.find(x => x.el === pe); if (tool === 'lasso') unselect(); if (v && (tool === 'lasso' || !['mouse', 'pen'].includes(e.pointerType))) tapAtPage(v, ...at(v, e)); return; }
  const was = !!(edit || sel); endEdit(); unselect();
  const pe = e.target.closest('.page'), v = pe && views.find(x => x.el === pe); if (!v) return;
  const [x, y] = at(v, e), i = hit(v, x, y);
  if (i?.t === 't') return startEdit(v, i, v.page.items);
  if (was) return;
  const before = v.page.items, sz = size.text, t = { t: 't', x: r2(Math.min(x, v.page.w - 80)), y: r2(Math.max(0, y - sz * .65)), w: 0, text: '', size: sz, c: color.text, ...(bold ? { b: 1 } : {}) };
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
  a.style.cssText = `left:${i.x * S}px;top:${i.y * S}px;width:${i.w * S + 2}px;font-size:${i.size * S}px;color:${i.c};font-weight:${i.b ? 700 : 400};height:0`;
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
  bar.append(...selTools());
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
// ---- Selección con el lazo ----
const chosen = () => sel.items || [sel.item];
const selTools = () => [['Copiar', copySel], ['Duplicar', dupSel], ['Eliminar', removeSel]].map(([textContent, onclick]) => el('button', { textContent, onclick }));
function removeSel() { const v = sel.v, L = new Set(chosen()), was = v.page.items; unselect(); setItems(v, was.filter(i => !L.has(i))); commit(v, was); soon(v); }
function copySel() { P.apClip = { items: CLONE(chosen()), page: sel.v.page.id, n: 0, away: false }; toast('Copiado. Toca «Pegar» en la página donde lo quieras.', 2500); }
function dupSel() { putItems(sel.v, CLONE(chosen()).map(i => D.place(i, 16, 16))); }
function putItems(v, L) { const was = v.page.items; unselect(); setItems(v, [...was, ...L]); commit(v, was); soon(v); if (tool !== 'lasso') pick('lasso'); selectAny(v, L); }
function pasteClip() {
  const c = P.apClip, v = here_(), b = D.boxOf(c.items), { w: W, h: H } = v.page, w = b[2] - b[0], h = b[3] - b[1], k = Math.min(1, (W - 20) / w, (H - 20) / h);
  const o = 16 * ++c.n, r = v.el.getBoundingClientRect(), s = sc.getBoundingClientRect(), cy = ((Math.max(r.top, s.top) + Math.min(r.bottom, s.bottom)) / 2 - r.top) / S;
  const [x, y] = c.page === v.page.id ? [b[0] + o, b[1] + o] : [midX(v) - w * k / 2 + o - 16, cy - h * k / 2 + o - 16];
  putItems(v, CLONE(c.items).map(i => D.place(i, Math.max(4, Math.min(W - w * k - 4, x)) - b[0], Math.max(4, Math.min(H - h * k - 4, y)) - b[1], k, b[0], b[1])));
}
document.addEventListener('visibilitychange', () => { if (document.hidden && window.apClip) window.apClip.away = true; });
function selectAny(v, L) {
  if (L.length === 1 && L[0].t !== 's' && L[0].t !== 'k') return select(v, L[0]);
  unselect();
  const b = el('div', { className: 'sel' }), g = el('span', { className: 'grip' }); b.append(el('div', {}, ...selTools()), g);
  sel = { v, items: L, b }; v.el.append(b); placeSel(); drawTools();
  haul(b, sel, false); haul(g, sel, true);
}
// Mover o agrandar lo seleccionado. Mientras se arrastra se mueve una sola imagen de ello; al soltar se cambia de verdad.
function haul(handle, h, size) {
  handle.onpointerdown = async e => {
    if (e.target.closest('button') || h.held) return;
    e.preventDefault(); e.stopPropagation(); handle.setPointerCapture(e.pointerId); h.held = true;
    const v = h.v, [x0, y0, x1, y1] = D.boxOf(h.items), w = x1 - x0, H = y1 - y0, W = v.page.w, M = v.page.h, lift = el('canvas', { className: 'lift' });
    let dx = 0, dy = 0, k = 1, done = false;
    const show = () => { h.b.style.left = (x0 + dx) * S + 'px'; h.b.style.top = (y0 + dy) * S + 'px'; h.b.style.width = w * k * S + 'px'; h.b.style.height = H * k * S + 'px'; };
    handle.onpointermove = m => {
      if (m.pointerId !== e.pointerId) return;
      const mx = (m.clientX - e.clientX) / S, my = (m.clientY - e.clientY) / S;
      if (size) k = Math.max(12 / Math.max(w, H), Math.min((W - x0) / w, (M - y0) / H, Math.max((w + mx) / w, (H + my) / H)));
      else { dx = Math.max(15 - x1, Math.min(W - 15 - x0, mx)); dy = Math.max(15 - y1, Math.min(M - 15 - y0, my)); }
      show();
    };
    handle.onpointerup = handle.onpointercancel = async u => {
      if (u.pointerId !== e.pointerId) return;
      handle.onpointermove = handle.onpointerup = handle.onpointercancel = null; done = true;
      const was = v.page.items, moved = Math.hypot(dx, dy) * S > 2 || Math.abs(k - 1) > .005, map = new Map(h.items.map(i => [i, D.place(i, dx, dy, k, x0, y0)])); v.hide = null;
      if (moved) { setItems(v, was.map(i => map.get(i) || i)); h.items = [...map.values()]; commit(v, was); }
      h.held = false; await paintInk(v); lift.remove(); lift.width = 0; if (sel === h) placeSel();
    };
    const pics = await picsOf(v), q = Math.min(full(), Math.sqrt(5e6 / Math.max(1, w * H))); if (done) return;
    lift.width = Math.max(1, Math.ceil(w * q)); lift.height = Math.max(1, Math.ceil(H * q));
    const c = lift.getContext('2d'); c.setTransform(q, 0, 0, q, -x0 * q, -y0 * q); D.drawItems(c, v.page.items.filter(i => h.items.includes(i)), pics, null, null);
    h.b.prepend(lift); v.hide = new Set(h.items); soon(v);
  };
}
function unselect() { if (!sel) return; sel.b.remove(); sel = null; drawTools(); }
function placeSel() {
  if (!sel) return;
  const q = sel.items && D.boxOf(sel.items), [x, y, w, h] = q ? [q[0], q[1], q[2] - q[0], q[3] - q[1]] : box(sel.item);
  sel.b.style.cssText = `left:${x * S}px;top:${y * S}px;width:${w * S}px;height:${h * S}px`;
  sel.b.classList.toggle('low', y * S < 60);
  const bar = sel.b.querySelector('div'), W = sel.v.el.clientWidth; bar.style.left = Math.max(-x * S, Math.min(0, W - x * S - bar.offsetWidth - 4)) + 'px';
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
$('add-table').onclick = () => target().table();
const addTable = safe(async () => {
  if (draw) return;
  endEdit(); unselect();
  const v = here_(), last = pref('table', { rows: 4, cols: 3 }), t = await tablePicker('Nueva tabla', last.rows, last.cols, 'Poner tabla');
  if (!t || !view(v.page.id)) return;
  setPref('table', t);
  // Las casillas siguen las líneas o cuadros del papel.
  const { w: W, h: H, paper } = v.page, ruled = paper === 'rayado' || paper === 'cornell', u = ruled ? D.LINE : D.GRID, sq = !ruled, snap = n => Math.round(n / u) * u;
  const rh = Math.min(sq ? u * 2 : u, (H - 2 * u) / t.rows), cw = Math.min(Math.max(sq ? u * 5 : 90, 0), (W - 4 * u) / t.cols), w = cw * t.cols, h = rh * t.rows;
  const r = v.el.getBoundingClientRect(), s = sc.getBoundingClientRect(), cy = ((Math.max(r.top, s.top) + Math.min(r.bottom, s.bottom)) / 2 - r.top) / S;
  const x = midX(v) - w / 2, y = Math.max(u, Math.min(Math.floor((H - h) / u) * u, snap(cy - h / 2)));
  const g = { t: 'g', x: r2(sq ? Math.max(u, snap(x)) : x), y: r2(y), w: r2(w), h: r2(h), ...t, size: size.pen, c: color.pen }, was = v.page.items;
  setItems(v, [...was, g]); commit(v, was); soon(v);
  if (!inking()) pick('lasso');
  select(v, g);
});
async function addImages(files) {
  const v = here_(), before = v.page.items; let last, n = 0;
  const r = v.el.getBoundingClientRect(), s = sc.getBoundingClientRect();
  const cy = (Math.max(r.top, s.top) + Math.min(r.bottom, s.bottom)) / 2 - r.top;
  const add = [], [W, H] = nb.board ? D.A4 : [v.page.w, v.page.h];
  for (const f of files) {
    const m = await F.storeImage(f), k = Math.min(1, W * .6 / m.w, H * .5 / m.h), w = r2(m.w * k), h = r2(m.h * k), o = 14 * n++;
    last = { t: 'i', blob: m.blob, x: r2(midX(v) - w / 2 + o), y: r2(Math.max(0, Math.min(v.page.h - h, cy / S - h / 2 + o))), w, h };
    add.push(last);
  }
  if (!last || !view(v.page.id)) return;
  const was = v.page.items; setItems(v, [...was, ...add]); commit(v, was);
  pick('lasso'); await paintInk(v); select(v, last);
}
function addText(text) {
  const v = here_(), was = v.page.items, r = v.el.getBoundingClientRect(), s = sc.getBoundingClientRect();
  const [X, , X2] = nb.board ? shownRect(v) : [0, 0, v.page.w];
  const t = { t: 't', x: r2(X + 60), y: r2(Math.max(40, (s.top - r.top) / S + 60)), w: r2(Math.max(80, Math.min(nb.board ? 475 : 1e9, X2 - X - 120))), text: text.replace(/\r\n?/g, '\n').slice(0, 20000), size: size.text, c: color.text };
  setItems(v, [...was, t]); commit(v, was); pick('lasso'); soon(v); select(v, t);
}
let imgTo = mine;
$('add-img').onclick = () => { imgTo = target(); imgTo.clean(); $('f-img').click(); };
$('f-img').onchange = safe(async () => { const f = take($('f-img')); if (f.length && nb) await imgTo.images(f); });
$('paste').onclick = safe(async () => {
  const T = target(); T.clean();
  if (window.apClip) { // lo copiado con el lazo; si has salido de la app, quizá quieras lo de fuera
    const m = window.apClip.away ? await menu('¿Qué quieres pegar?', [['in', 'Lo copiado con el lazo'], ['out', 'Lo copiado en otra app']]) : 'in';
    if (m === 'in') return T.clip(); if (m !== 'out') return;
  }
  if (!navigator.clipboard?.read) throw new Error('Este navegador no deja pegar desde aquí.');
  let items;
  try { items = await navigator.clipboard.read(); } catch { return toast('No se ha pegado nada. Copia una imagen o un texto y acepta «Pegar» cuando el iPad lo pregunte.', 7000); }
  for (const it of items) {
    const type = it.types.find(t => t.startsWith('image/'));
    if (type) return T.images([await it.getType(type)]);
  }
  for (const it of items) if (it.types.includes('text/plain')) { const t = await (await it.getType('text/plain')).text(); if (t.trim()) return T.text(t); }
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
const midX = v => { if (!nb.board) return v.page.w / 2; const [a, , b] = shownRect(v); return (a + b) / 2; };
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
  if (nb.board) return; const v = here_(); two = !two; setPref('two', two);
  S = fit(); layout();
  for (const x of views) if (x.on) paint(x);
  v.el.scrollIntoView({ block: 'start' }); counter();
};
let cT; sc.addEventListener('scroll', () => { cT ??= setTimeout(() => { cT = null; counter(); }, 120); hdSoon(); if (nb?.board) roomSoon(); }, { passive: true });
function addPage(i, page) {
  endEdit(); unselect();
  const ref = views[Math.max(0, i - 1)].page, p = page || { ...blank(nb.id, ref.pdf ? 'liso' : ref.paper, ref.w, ref.h), ...(ref.tint ? { tint: ref.tint } : {}) }, v = mk(p);
  views.splice(i, 0, v); i < views.length - 1 ? views[i + 1].el.before(v.el) : addBtn.before(v.el);
  nb.pageIds = views.map(x => x.page.id); layout(); io.observe(v.el); save(v); touched = v;
  v.el.scrollIntoView({ block: 'start' }); counter();
}
function movePage(from, to) {
  const [v] = views.splice(from, 1); views.splice(to, 0, v);
  v.el.remove(); to < views.length - 1 ? views[to + 1].el.before(v.el) : addBtn.before(v.el);
  nb.pageIds = views.map(x => x.page.id); layout(); saveNb(); counter();
}
// La página eliminada se guarda 30 días en la papelera.
async function delPage(v) {
  const no = views.indexOf(v) + 1;
  if (views.length === 1) { toast('Es la única página. Puedes eliminar el cuaderno desde la pantalla de inicio.'); return false; }
  if (!await sheet({ title: `¿Eliminar la página ${no}?`, art: true, text: 'Irá a la papelera. Podrás recuperarla durante 30 días.', ok: 'Eliminar', danger: true })) return false;
  io.unobserve(v.el); v.on = false; unpaint(v); v.el.remove(); views = views.filter(x => x !== v);
  past = past.filter(h => h.id !== v.page.id && h.more?.id !== v.page.id); future = future.filter(h => h.id !== v.page.id && h.more?.id !== v.page.id);
  nb.pageIds = views.map(x => x.page.id); layout();
  dirty.set('p' + v.page.id, ['put', 'pages', { ...v.page, trash: Date.now(), at: no - 1 }]); saveNb(); hist(); counter();
  return true;
}
async function pageImage(page) {
  const p = page.inf ? D.crop(page) : page, k = p.inf ? Math.min(3, 8000 / Math.max(p.w, p.h), Math.sqrt(16e6 / (p.w * p.h))) : Math.min(3, 4000 / Math.max(p.w, p.h)), cv = el('canvas', { width: Math.round(p.w * k), height: Math.round(p.h * k) }), c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
  if (p.pdf) await F.renderPdfPage(p.pdf, cv, k);
  c.setTransform(k, 0, 0, k, 0, 0); D.drawItems(c, p.items.filter(i => i.t !== 'k'), await picsOf({ page: p }));
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')); cv.width = 0;
  if (!blob) throw new Error('No se ha podido preparar esa imagen.');
  return blob;
}
// Todas las páginas en pequeño: ir, marcar, mover, duplicar y eliminar.
let starred = false, thumbs = null, picked = null, pickAs = 'pdf'; // picked: páginas elegidas para exportar
async function overview() {
  endEdit(); unselect(); thumbs?.disconnect();
  const d = $('over'), now = views.indexOf(here_()), list = views.map((v, i) => [v, i]).filter(([v]) => picked || !starred || v.page.star), todo = []; let working = false;
  const work = async () => { if (working) return; working = true; while (todo.length && d.open) { const [v, cv] = todo.shift(); await thumb(v, cv).catch(console.error); } working = false; };
  thumbs = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { thumbs.unobserve(e.target); todo.push([e.target.v, e.target]); } work(); }, { root: d, rootMargin: '200px' });
  const tiles = list.map(([v, i]) => {
    const cv = el('canvas'); cv.v = v; cv.style.aspectRatio = `${v.page.w}/${v.page.h}`; thumbs.observe(cv);
    const go = el('button', { className: 'go', ariaLabel: `Ir a la página ${i + 1}`, onclick: () => { d.close(); v.el.scrollIntoView({ block: 'start' }); touched = v; counter(); } }, cv); if (i === now && !picked) go.setAttribute('aria-current', 'true');
    if (picked) return pickTile(v, i, go);
    const star = el('button', { className: 'icon', textContent: v.page.star ? '★' : '☆', ariaLabel: v.page.star ? 'Quitar marca' : 'Marcar página', onclick: () => { v.page = { ...v.page, star: v.page.star ? 0 : 1 }; save(v); star.textContent = v.page.star ? '★' : '☆'; } });
    return el('div', { className: 'tile' }, go, el('p', {}, star, el('span', { textContent: i + 1 }), el('button', { className: 'icon', ariaLabel: `Opciones de la página ${i + 1}`, innerHTML: '<svg><use href="#i-more"/></svg>', onclick: safe(async () => {
      const m = await menu(`Página ${i + 1}`, [['add', 'Añadir página después'], ['dup', 'Duplicar'], ...(views.length > 1 ? [['move', 'Mover a otra posición']] : []), ['png', 'Exportar como imagen'], ['del', 'Eliminar', 'danger']]);
      if (m === 'add') addPage(i + 1);
      if (m === 'dup') addPage(i + 1, { ...v.page, id: db.uid(), star: 0 });
      if (m === 'move') { const r = await sheet({ title: `Mover la página ${i + 1}`, body: [el('label', {}, `Nueva posición, de 1 a ${views.length}`, el('input', { name: 'n', type: 'number', min: 1, max: views.length, value: i + 1, inputMode: 'numeric', required: true }))], ok: 'Mover' }); if (r) movePage(i, r.n - 1); }
      if (m === 'png') { await flush(); return doExport(nb, [v.page.id], 'img'); }
      if (m === 'del') await delPage(v);
      if (m) await overview();
    }) })));
  });
  const all = el('button', { textContent: starred ? 'Ver todas' : 'Solo marcadas', onclick: () => { starred = !starred; overview(); } });
  const top = d.scrollTop;
  if (picked) d.replaceChildren(pickBar(list.map(([v]) => v)), el('div', { className: 'tiles' }, ...tiles));
  else d.replaceChildren(el('div', { className: 'bar' }, el('h2', { textContent: nb.name }), all, el('button', { className: 'main', textContent: 'Añadir página', onclick: () => { d.close(); addPage(views.length); } }), el('button', { className: 'icon', textContent: '×', ariaLabel: 'Cerrar', onclick: () => d.close() })),
    el('div', { className: 'tiles' }, ...(tiles.length ? tiles : [el('p', { textContent: 'Todavía no has marcado ninguna página. Toca la estrella de una para marcarla.' })])));
  if (d.open) d.scrollTop = top; else { d.showModal(); d.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' }); }
}
async function thumb(v, cv) {
  const k = 320 / v.page.w; cv.width = 320; cv.height = Math.round(v.page.h * k); const c = cv.getContext('2d');
  if (v.page.pdf) await F.renderPdfPage(v.page.pdf, cv, k); else { c.setTransform(k, 0, 0, k, 0, 0); D.drawPaper(c, v.page); }
  c.setTransform(k, 0, 0, k, 0, 0); D.drawItems(c, v.page.items, await picsOf(v));
}
$('over').onclose = () => { thumbs?.disconnect(); picked = null; $('over').replaceChildren(); };
function pickTile(v, i, go) {
  const show = () => { const on = picked?.has(v.page.id); go.setAttribute('aria-pressed', !!on); n.textContent = on ? `✓ ${i + 1}` : i + 1; }, n = el('span');
  go.ariaLabel = `Elegir la página ${i + 1}`; go.onclick = () => { const id = v.page.id; picked.has(id) ? picked.delete(id) : picked.add(id); show(); $('over').count(); }; show();
  return el('div', { className: 'tile pick' }, go, el('p', {}, n));
}
function pickBar(list) {
  const title = el('h2'), every = el('button', { onclick: () => { picked = new Set(picked.size < list.length ? list.map(v => v.page.id) : []); overview(); } });
  const ok = el('button', { className: 'main', textContent: 'Exportar', onclick: safe(async () => { const ids = nb.pageIds.filter(i => picked.has(i)); $('over').close(); await flush(); await doExport(nb, ids, pickAs); }) });
  const count = $('over').count = () => { title.textContent = picked.size ? `${picked.size} ${picked.size > 1 ? 'páginas elegidas' : 'página elegida'}` : 'Toca las páginas que quieras'; every.textContent = picked.size < list.length ? 'Todas' : 'Ninguna'; ok.disabled = !picked.size; };
  count(); return el('div', { className: 'bar' }, title, every, ok, el('button', { className: 'icon', textContent: '×', ariaLabel: 'Cerrar', onclick: () => $('over').close() }));
}
$('page-no').onclick = safe(overview);

// ---- Grabaciones ----
// Cada minuto se guarda lo que va grabado: si la app se cierra, no se pierde la clase.
let rec = null;
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
async function editNb(id, f) { if (nb?.id === id) { nb = f(nb); saveNb(); } else { const b = await db.get('notebooks', id); if (b) await db.put('notebooks', f(b)); } }
async function keepAudio(r) { const b = new Blob(r.parts, { type: r.type }); await db.put('blobs', { id: r.blob, type: r.type, data: await b.arrayBuffer() }); const dur = (Date.now() - r.t0) / 1000; await editNb(r.nb, n => ({ ...n, audio: (n.audio || []).map(a => a.blob === r.blob ? { ...a, dur } : a) })); }
async function startRec() {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Este dispositivo no deja grabar desde la app.');
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { throw new Error('No hay permiso para usar el micrófono. Actívalo en los ajustes del iPad para esta app.'); }
  const mime = ['audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t)), m = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 64000 });
  const r = rec = { nb: nb.id, blob: db.uid(), type: (m.mimeType || mime || 'audio/mp4').split(';')[0], parts: [], t0: Date.now(), m, last: Date.now() };
  await editNb(r.nb, n => ({ ...n, audio: [...(n.audio || []), { blob: r.blob, made: r.t0, dur: 0 }] }));
  await keepAudio(r);
  m.ondataavailable = e => { if (e.data.size) r.parts.push(e.data); if (rec === r && Date.now() - r.last > 60000) { r.last = Date.now(); keepAudio(r).catch(fail); } };
  r.end = new Promise(ok => { m.onstop = async () => { clearInterval(r.tick); stream.getTracks().forEach(t => t.stop()); if (rec === r) rec = null; micLook(); await keepAudio(r).catch(fail); ok(); }; });
  stream.getTracks()[0].onended = () => { if (m.state !== 'inactive') m.stop(); };
  m.start(5000); r.tick = setInterval(micLook, 1000); micLook(); stayAwake();
}
async function stopRec() { const r = rec; if (!r) return; if (r.m.state !== 'inactive') r.m.stop(); await r.end; stayAwake(); }
function micLook() { $('mic').classList.toggle('on', !!rec); $('rec-time').hidden = !rec; $('mic').ariaLabel = rec ? 'Parar la grabación' : 'Grabaciones'; if (rec) $('rec-time').textContent = clock((Date.now() - rec.t0) / 1000); }
$('mic').onclick = once(async () => {
  if (rec) { await stopRec(); return toast('Grabación guardada en el cuaderno.'); }
  const open = [], list = (nb.audio || []).map((a, i) => {
    const box = el('div', { className: 'take' }), play = el('button', { type: 'button', textContent: 'Escuchar', onclick: safe(async () => {
      const b = await db.get('blobs', a.blob); if (!b?.data.byteLength) return toast('Esa grabación está vacía.');
      const u = URL.createObjectURL(new Blob([b.data], { type: b.type })), au = el('audio', { controls: true, src: u }); open.push(u); play.replaceWith(au); au.play().catch(() => {});
    }) });
    box.append(el('b', { textContent: `Grabación ${i + 1}` }), el('small', { textContent: `${new Date(a.made).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${clock(a.dur)}` }), play, el('button', { value: 'x' + a.blob, className: 'icon', textContent: '×', ariaLabel: `Eliminar la grabación ${i + 1}` }));
    return box;
  });
  const r = await sheet({ title: 'Grabaciones', text: list.length ? '' : 'Graba la clase mientras tomas apuntes. Mantén la app abierta y la pantalla encendida.', body: list, ok: 'Grabar', cancel: 'Cerrar' });
  open.forEach(u => URL.revokeObjectURL(u));
  if (typeof r === 'string' && r[0] === 'x') { if (await sheet({ title: '¿Eliminar la grabación?', art: true, text: 'No se puede deshacer.', ok: 'Eliminar', danger: true })) await editNb(nb.id, n => ({ ...n, audio: n.audio.filter(a => a.blob !== r.slice(1)) })); }
  else if (r) await startRec();
});
$('more').onclick = safe(async () => {
  endEdit(); unselect();
  const v = here_(), no = views.indexOf(v) + 1;
  const hand = ['fingers', fingers ? 'Dejar de escribir con el dedo' : 'Escribir también con el dedo'];
  const m = await menu(nb.name, nb.board ? [['fit', 'Ver toda la pizarra'], ['paper', 'Cambiar el papel'], ['pdf', 'Exportar'], hand, ['clear', 'Borrar toda la pizarra']]
    : [['all', 'Ver todas las páginas'], ['add', `Añadir página después de la ${no}`], ['star', v.page.star ? 'Quitar la marca de esta página' : 'Marcar esta página'], ...(v.page.pdf ? [] : [['paper', 'Cambiar el papel']]), ['pdf', 'Exportar'], ['fit', 'Ajustar al ancho'],
      hand, ['clear', 'Borrar todo lo escrito en la página'], ['del', `Eliminar la página ${no}`]]);
  if (m === 'add') addPage(no);
  if (m === 'all') await overview();
  if (m === 'star') { v.page = { ...v.page, star: v.page.star ? 0 : 1 }; save(v); toast(v.page.star ? 'Página marcada. La verás con una estrella en la vista de páginas.' : 'Marca quitada.'); }
  if (m === 'clear' && v.page.items.length) { const was = v.page.items; setItems(v, []); commit(v, was); soon(v); toast(nb.board ? 'Pizarra vacía. Puedes deshacerlo.' : 'Página vacía. Puedes deshacerlo.'); }
  if (m === 'pdf') { await flush(); await exportSheet(nb, v.page.id); }
  if (m === 'fit' && nb.board) seeAll();
  else if (m === 'fit') { const r = sc.getBoundingClientRect(); zoom(fit(), r.left + r.width / 2, r.top); }
  if (m === 'fingers') { fingers = !fingers; setPref('fingers', fingers); toast(fingers ? 'Ahora el dedo también escribe. Usa dos dedos para hacer zoom.' : 'El dedo vuelve a mover la página.'); }
  if (m === 'paper') {
    const r = await sheet({ title: 'Papel', body: [choice('Dibujo', 'paper', nb.board ? BOARD : D.PAPERS, v.page.paper), choice('Color', 'tint', D.TINTS, v.page.tint || ''), ...(nb.board ? [] : [choice('Aplicar a', 'to', [['one', 'Esta página'], ['all', 'Todo el cuaderno']], 'one')])], ok: 'Cambiar' });
    if (r) for (const x of r.to === 'all' ? views : [v]) if (!x.page.pdf) { x.page = { ...x.page, paper: r.paper, tint: r.tint }; x.bgK = 0; dropHd(x); if (nb.board) layout(); if (x.on) paint(x); save(x); }
  }
  if (m === 'del') await delPage(v);
});
async function leaveBook() {
  await stopRec();
  if (!await closeSide() || !await closeBook()) return false;
  $('editor').hidden = true; $('home').hidden = false;
  await home(); return true;
}
$('back').onclick = once(leaveBook);
// Al salir de la app se guarda lo que estuviera a medias.
const leave = () => { if (!nb) return; if (draw) endDraw(); if (edit) save(edit.v); savePos(); flush(); if (rec) keepAudio(rec).catch(() => {}); };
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
else safe(async () => { await home(); await seedColors(); await db.purge(); await db.sweep(); })();
