import * as db from './db.js';
import * as D from './draw.js';
import * as F from './files.js';
import { corners, straighten } from './scan.js';
import { recognise, points, grips, pull, inside } from './formas.js';
import { GUIDE, VERSIONS } from './info.js';
import { FILMS, filmOf, filmUrl, filmSrc, sceneSrc } from './carteles.js';
import { PINS, TOPICS, pinOf, pinSrc, mosaic } from './dibujos.js';
import * as G from './guinos.js';
import { marksPanel, lineOf } from './notas.js';
import { career } from './carrera.js';
import { calendar, KINDS, soon as inDays, dayKey } from './cal.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
// Icono delante del texto de un botón: `lab` da las dos piezas y `put` las cambia en uno que ya existe. Los dibujos están en index.html.
const ico = id => el('template', { innerHTML: `<svg class="i"><use href="#i-${id}"/></svg>` }).content.firstChild;
const lab = (id, ...text) => [ico(id), ...text], put = (b, id, text) => b.replaceChildren(...lab(id, text));
// Por la clave de cada opción de `menu`, por el texto del botón de aceptar y por «grupo:valor» en las casillas de `choice`.
const ICON = { edit: 'pen', cover: 'color', star: 'star', dup: 'dup', copy: 'copy', pdf: 'share', old: 'clock', del: 'trash', arch: 'box', qs: 'help', ask: 'help', draft: 'note', scan: 'scan', split: 'split', two: 'two', audio: 'play',
  copies: 'clock', fold: 'folder', many: 'check', fit: 'fit', paper: 'p-rayado', clear: 'er', all: 'grid', page: 'page', fingers: 'hand', add: 'plus', new: 'plus', move: 'move', png: 'img', tpl: 'tpl', back: 'undo', ok: 'check', in: 'lasso', out: 'paste', pin: 'pin', prefs: 'gear', send: 'send', get: 'save', nb: 'plus', addpdf: 'pdf', sub: 'folder', parts: 'folder', shelf: 'box', trash: 'trash', tags: 'label', mix: 'join', join: 'join', cut: 'cut' };
const OKS = { Juntar: 'join', Separar: 'cut', Eliminar: 'trash', 'Eliminar todo': 'trash', Vaciar: 'trash', Crear: 'plus', 'Añadir': 'plus', 'Añadir hoja': 'plus', 'Guardar o compartir': 'share', 'Guardar archivo': 'save', Recuperar: 'undo', Restablecer: 'undo', Seguir: 'next', Quitar: 'trash', Mover: 'move', Enviar: 'send' };
const CHIP = { 'icon:': 'x', 'pat:': 'p-liso', 'pat:rayas': 'p-rayado', 'pat:diagonal': 'p-diagonal', 'pat:puntos': 'p-puntos', 'pat:cuadros': 'p-cuadricula', 'pat:ondas': 'p-ondas', 'pat:degradado': 'p-degradado', 'label:claro': 'tag', 'label:oscuro': 'tag-o', 'label:texto': 'text', 'band:si': 'book', 'band:no': 'vert',
  'turn:v': 'vert', 'turn:h': 'land', 'turn:inf': 'inf', 'as:pdf': 'pdf', 'as:img': 'img', 'back:liso': 'p-liso', 'back:app': 'p-puntos', 'which:all': 'grid', 'which:now': 'page', 'which:star': 'star', 'which:some': 'check', 'to:one': 'page', 'to:all': 'book', 'look:limpia': 'page', 'look:foto': 'img', ...Object.fromEntries(KINDS.map(([k, , i]) => ['kind:' + k, i])),
  ...Object.fromEntries(D.PAPERS.map(([k]) => ['paper:' + k, 'p-' + k])) };
const COVERS = ['#3f63e0', '#e5484d', '#f2a516', '#1f9d8b', '#8a4fd0', '#e0569b', '#3a3f55'];
const PASTELS = ['#f7a8b8', '#f9b9a4', '#fbcf9d', '#fbe59a', '#dcec9f', '#b5e3a8', '#a3e0c4', '#9fdfe0', '#a5d4f5', '#aebff5', '#c6b3f2', '#e3b0ea',
  '#fbd3dc', '#fcdccf', '#fde7cd', '#fdf2cc', '#edf6cf', '#daf1d3', '#d0f0e2', '#cfeff0', '#d2e9fa', '#d6dffa', '#e2d9f9', '#f1d7f4'];
const VIVID = ['#e5232e', '#f2600c', '#f5a300', '#f7d000', '#7cc520', '#12a150', '#00a3a3', '#0091ea', '#2447d8', '#6a35d9', '#b427c9', '#e0218a',
  '#000000', '#1c2140', '#4a5068', '#8a90a3', '#7a1620', '#7a3b0c', '#5e5208', '#0e4f2c', '#0b4a5e', '#14256e', '#43207f', '#701554'];
// Paletas ya hechas, de 12 colores como mucho: más no caben en la barra. El id se guarda: no cambiarlo.
const PALETTES = [['pastel', 'Pastel', PASTELS.slice(0, 12)], ['claro', 'Pastel claro', PASTELS.slice(12)], ['vivo', 'Vivos', VIVID.slice(0, 12)], ['oscuro', 'Oscuros', VIVID.slice(12)],
  ['mar', 'Mar', ['#03254c', '#1167b1', '#2a9df4', '#48bfe3', '#56cfc2', '#168aad']], ['bosque', 'Bosque', ['#1b4332', '#2d6a4f', '#52a675', '#a3b18a', '#7f5539', '#b08968']],
  ['ocaso', 'Atardecer', ['#3d1e6d', '#8a2a8c', '#d63a6a', '#f2683c', '#f9a03f', '#f7cf5b']], ['fluor', 'Flúor', ['#faff00', '#39ff14', '#00f0ff', '#ff3df2', '#ff6b00', '#ff2d55']]].map(([id, name, colors]) => ({ id, name, colors }));
const INKS = ['#1c2140', '#2447d8', '#d92d20', '#12805c', '#8a3fd1', '#e07a00'];
const MARKS = ['#ffd60a', '#7ee04b', '#ff8fc0', '#62c8ff', '#ffa94d'];
const pref = (k, d) => { try { return JSON.parse(localStorage.getItem('ap-' + k)) ?? d; } catch { return d; } };
const setPref = (k, v) => { try { localStorage.setItem('ap-' + k, JSON.stringify(v)); } catch {} };

// Cuando hay dos cuadernos a la vez, el segundo es esta misma app dentro de un marco, con ?libro=…
const FRAME = window !== window.top && new URLSearchParams(location.search).get('libro');
if (FRAME) document.documentElement.classList.add('frame');
// En el teléfono y en el ordenador la app es para leer (READER): la barra solo sale al tocar «Añadir nota» (`noting`). El iPad nunca entra aquí, ni con la ventana pequeña.
const { PHONE, DESK, DEV } = F, READER = PHONE || DESK;
let noting = false; window.apNoting = () => noting; const reading = () => READER && !(FRAME ? parent.apNoting() : noting), PAD = PHONE ? 6 : 16;
for (const [on, c] of [[PHONE, 'phone'], [DESK, 'desk'], [READER, 'reader']]) document.documentElement.classList.toggle(c, on);
const SERIE = { undo2: true, hide4: true, shapes: true, slide: false, slide2: false, resume: true, order: 'reciente', side: 'izq', awake: false, remind: 7, auto: true, winks: true, num: '', font: '', textFont: '', off: DESK ? ['split'] : [], theme: '', accent: '', wall: '', tiles: '', cal: true, newCover: '', eco: false, marks: true, career: true }; // los ajustes de serie
const cfg = { ...SERIE, ...pref('cfg', {}) };
// Colores de la interfaz: cada uno es un bloque [data-theme=…] de style.css. Un guion de index.html lo pone antes de pintar nada.
const THEMES = [['', 'Oscuro'], ['negro', 'Negro'], ['azul', 'Noche'], ['verde', 'Bosque'], ['morado', 'Ciruela'], ['cafe', 'Café'], ['claro', 'Claro'], ['crema', 'Crema']];
const tone = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const ACCENTS = [['', 'El del tema'], ['#ff7fb6', 'Rosa'], ['#ff8a5c', 'Naranja'], ['#f5c542', 'Amarillo'], ['#6fd08c', 'Verde'], ['#45cfd8', 'Turquesa'], ['#7fb2ff', 'Azul'], ['#b795ff', 'Morado']];
// Con el ahorro de batería la interfaz va en negro; el color elegido se guarda y vuelve al apagarlo.
function lookTheme() {
  const d = document.documentElement, t = cfg.eco ? 'negro' : THEMES.some(t => t[0] === cfg.theme) ? cfg.theme : '', c = ACCENTS.some(a => a[0] === cfg.accent) && cfg.accent, light = t === 'claro' || t === 'crema';
  d.dataset.theme = t; d.classList.toggle('eco', cfg.eco);
  for (const [k, v] of [['--accent', light ? `color-mix(in srgb,${c} 55%,#000)` : c], ['--on', light ? '#fff' : '#14101c']]) c ? d.style.setProperty(k, v) : d.style.removeProperty(k);
  document.querySelector('meta[name=theme-color]').content = tone('--bg');
}
lookTheme();

// Dibujo al azar que acompaña a cada aviso: una de las portadas, sin el hueco del título. No se repite ninguno hasta que han salido todos.
let { bag = [], last } = pref('avisos', {});
bag = bag.filter(filmOf);
function scene() {
  if (!bag.length) {
    bag = FILMS.map(f => f[0]);
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    if (bag.at(-1) === last) bag.unshift(bag.pop());
  }
  last = bag.pop(); setPref('avisos', { bag, last }); return el('img', { className: 'art', src: sceneSrc(last), alt: '' });
}
const WARN = /espacio|no se ha podido|no se ha guardado|todavía no se|está vacía|internet|no se puede|única página|ningún otro cuaderno|no se ha pegado|ninguna imagen ni texto/i;
// Un guiño va siempre aparte, debajo del texto que informa. Se apagan en Ajustes, junto con las imágenes.
const W = k => cfg.winks ? G.quip(k) : '', wink = t => t ? [el('small', { className: 'wink', textContent: t })] : [];
const hey = (msg, k, ms) => toast(msg, ms, false, W(k));
let toastT;
function toast(msg, ms = 4500, bad = false, extra = '') {
  const art = cfg.winks && (bad || WARN.test(msg));
  $('toast').replaceChildren(...(art ? [scene()] : []), el('span', {}, msg, ...wink(extra))); $('toast').classList.toggle('big', !!art); $('toast').hidden = false;
  clearTimeout(toastT); if (ms) toastT = setTimeout(() => { $('toast').hidden = true; }, ms);
}
const fail = e => { console.error(e); toast(/quota/i.test(e?.name) ? `No queda espacio en el ${DEV}. Libera espacio y vuelve a intentarlo.` : e?.message || 'Algo ha fallado.', 8000, true); };
const safe = f => (...a) => Promise.resolve().then(() => f(...a)).catch(fail);

// ---- Ventanas ----
// El último botón tocado fuera de la ventana: los menús (`near`) salen a su lado. Si no está claro cuál es, salen en el centro.
let from = null, fromAt = 0;
document.addEventListener('click', e => {
  const b = e.target.closest?.('button'); if (b?.closest('#sheet')) { fromAt = Date.now(); return; }
  if (!b) from = null; else if (b.offsetParent) { from = b; fromAt = Date.now(); }
}, true);
document.addEventListener('touchstart', () => {}, { passive: true }); // sin esto, Safari no marca el botón que se está tocando
const beside = () => from?.isConnected && from.offsetParent && Date.now() - fromAt < 2500 ? from : null;
function place(d, b) {
  const r = b.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight, bar = b.closest('#tools'), top = $('edge').offsetHeight + 8;
  const x = bar ? (cfg.side === 'der' ? r.left - w - 10 : r.right + 10) : r.left + r.width / 2 > innerWidth / 2 ? r.right - w : r.left;
  const y = bar ? r.top : r.bottom + 6 + h < innerHeight - 8 ? r.bottom + 6 : r.top - h - 6;
  d.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + 'px'; d.style.top = Math.max(top, Math.min(innerHeight - h - 8, y)) + 'px';
}
// Tocar fuera cierra la ventana. El toque tiene que empezar también fuera, para que no cuente el mismo que la ha abierto.
function tapOut(d, can) {
  let out = false;
  const away = e => { const r = d.getBoundingClientRect(); return e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
  d.addEventListener('pointerdown', e => { out = away(e); });
  d.addEventListener('click', e => { if (out && away(e) && can()) d.close(''); out = false; });
}
let free = false; tapOut($('sheet'), () => free); tapOut($('prefs'), () => true);
addEventListener('resize', () => { const d = $('sheet'); if (d.open && d.classList.contains('near')) from?.offsetParent ? place(d, from) : d.classList.remove('near'); });
// Devuelve los valores del formulario, o null si se cancela. Solo se cierra tocando fuera si no hay nada que aceptar.
function sheet({ title, text, wink: k, art, body = [], ok = 'Aceptar', danger, cancel = 'Cancelar', near }) {
  return new Promise(done => {
    const d = $('sheet'), f = d.firstElementChild, by = near && beside(); free = !ok;
    f.replaceChildren(...(art && cfg.winks ? [el('div', { className: 'scene' }, scene())] : []), el('h2', { textContent: title }), ...(text ? [el('p', { textContent: text })] : []), ...(k ? wink(W(k)) : []), ...body);
    const no = el('button', { type: 'button', onclick: () => d.close('') }, ...lab(/^(Entendido|Seguir)$/.test(cancel) ? 'check' : 'x', cancel));
    if (!by) f.append(el('div', { className: 'row' }, no, ...(ok ? [el('button', { value: 'ok', className: danger ? 'danger' : 'main' }, ...lab(OKS[ok] || 'check', ok))] : [])));
    d.returnValue = '';
    d.onclose = () => { const v = d.returnValue; done(v === 'ok' ? Object.fromEntries(new FormData(f)) : v || null); };
    d.classList.toggle('near', !!by); d.style.left = d.style.top = ''; d.showModal(); d.scrollTop = 0; if (by) place(d, by);
  });
}
const field = (label, name, value = '', k) => el('label', {}, label, el('input', { name, value, placeholder: k && cfg.winks ? 'Por ejemplo: ' + G.quip(k) : '', required: true, maxLength: 80, autocomplete: 'off' }));
const choice = (label, name, opts, value) => el('div', {}, el('p', { textContent: label }), el('div', { className: 'chips' }, ...opts.map(([v, t, c]) => {
  const k = t && (CHIP[name + ':' + v] || (/^tpl:/.test(v) ? 'tpl' : '')), s = el('span', {}, ...(k ? lab(k, t) : name === 'tint' ? [el('i', { className: 'i dot', style: `background:${v || '#fff'}` }), t] : [t])); if (c) s.style.setProperty('--c', c);
  return el('label', { ariaLabel: t || 'Color ' + v }, el('input', { type: 'radio', name, value: v, checked: v === value }), s);
})));
const swap = (label, help, on, set, name) => el('label', { className: 'opt' }, el('span', {}, el('b', { textContent: label }), ...(help ? [el('small', { textContent: help })] : [])), el('input', { type: 'checkbox', checked: on, ...(name ? { name } : {}), onchange: e => set?.(e.target.checked) }));
const colors = v => choice('Color', 'color', COVERS.map(c => [c, '', c]), v);
// Galería de dibujos o portadas, con buscador y temas. Cada miniatura se pinta al llegar a verse.
// list: [id, nombre, tema, palabras]; `none`: texto de no poner ninguno, o nada si no se puede.
const near1 = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { near1.unobserve(e.target); e.target.style.backgroundImage = `url("${e.target.src_()}")`; } }, { rootMargin: '150px' });
function gallery(list, src, value, set, none, cls = '') {
  const all = list.map(([id, name, topic, words]) => { const b = el('button', { type: 'button', ariaLabel: name, title: name, onclick: () => choose(id) }); b.dataset.art = id; b.src_ = () => src(id); near1.observe(b); return { id, b, topic, text: bareWords(`${name} ${words} ${TOPICS.find(t => t[0] === topic)[1]}`) }; });
  const mark = () => { for (const x of all) x.b.setAttribute('aria-pressed', x.id === value); no?.setAttribute('aria-pressed', !value); }, choose = id => { value = id; mark(); set(id); };
  const find = el('input', { type: 'search', placeholder: 'Buscar', ariaLabel: 'Buscar un dibujo', autocomplete: 'off', oninput: () => show(), onkeydown: e => { if (e.key === 'Enter') e.preventDefault(); } });
  const topic = el('select', { ariaLabel: 'Tema', onchange: () => show() }, el('option', { value: '', textContent: 'Todo' }), ...TOPICS.map(([value, textContent]) => el('option', { value, textContent })));
  const no = none && el('button', { type: 'button', onclick: () => choose('') }, ...lab('x', none)), any = el('button', { type: 'button', onclick: () => { const l = all.filter(x => !x.b.hidden && x.id !== value); if (l.length) choose(l[Math.floor(Math.random() * l.length)].id); } }, ...lab('dice', 'Al azar')), lost = el('p', { textContent: 'No hay ninguno con ese nombre.', hidden: true });
  const show = () => { const q = bareWords(find.value).split(/\s+/).filter(Boolean); let n = 0; for (const x of all) n += !(x.b.hidden = !!(topic.value && x.topic !== topic.value) || !q.every(w => x.text.includes(w))); lost.hidden = !!n; any.disabled = !n; };
  const box = el('div', { className: 'gal' }, el('div', { className: 'row' }, find, topic), el('div', { className: 'row' }, ...(no ? [no] : []), any), el('div', { className: 'rack' }, el('div', { className: 'reel ' + cls }, ...all.map(x => x.b)), lost));
  mark(); box.clear = () => { value = ''; mark(); }; return box;
}
const filmList = FILMS.map(f => [f[0], f[1], f[4], f[5]]);
// En la interfaz los dibujos van sin fondo, con el contorno según el color elegido.
const pinUi = id => pinSrc(id, 432, !['claro', 'crema'].includes(document.documentElement.dataset.theme));
const pinGallery = (value, set, none) => gallery(PINS, pinUi, value, set, none, 'pins');
const fold = (title, open, ...kids) => el('details', { open }, el('summary', { textContent: title }), ...kids);
// El dibujo de una asignatura, dentro de un formulario.
const artPick = (v = '') => { const i = el('input', { type: 'hidden', name: 'art', value: v }); return fold('Dibujo', !!v, pinGallery(v, id => { i.value = id; }, 'Ninguno'), i); };
const withArt = (o, art) => { const { art: _, ...r } = o; return art ? { ...r, art } : r; };
const folderPick = (v, part) => {
  const own = shelf.find(f => f.id === v), s = el('select', { name: 'folderId' }, ...[...folders, ...(own ? [own] : [])].map(f => el('option', { value: f.id, textContent: f.name })));
  s.value = v || folders[0]?.id;
  // El apartado solo sale si la asignatura elegida está dividida.
  const ps = el('select', { name: 'part' }), pl = el('label', {}, 'Apartado', ps), fill = () => { const l = partsOf(subject(s.value)); pl.hidden = ps.disabled = !l.length; ps.replaceChildren(...['', ...l].map(n => el('option', { value: n, textContent: n || LOOSE }))); };
  fill(); ps.value = partsOf(subject(s.value)).includes(part) ? part : ''; s.onchange = fill;
  return el('div', { className: 'where' }, el('label', {}, 'Asignatura', s), pl);
};
// ---- Apartados de una asignatura ----
// folder.parts: nombres, en orden. notebook.part: nombre del suyo. Van por nombre, y no por id, para que al juntar lo de
// varios dispositivos un cuaderno nunca se quede en un apartado que no existe: el que use alguno sale siempre.
const LOOSE = 'Sin apartado';
const partsOf = f => f ? [...new Set([...f.parts || [], ...books.filter(b => b.folderId === f.id && b.part).map(b => b.part)])] : [];
const withPart = ({ part: _, ...b }, part) => part ? { ...b, part } : b;
// Crear, cambiar de nombre y quitar apartados, todo en la misma ventana. La primera vez propone teoría y problemas.
async function partSheet(f) {
  const had = partsOf(f), list = el('div', { className: 'parts' });
  const row = (old, name) => { const r = el('div', {}, el('input', { value: name, required: true, maxLength: 40, autocomplete: 'off', ariaLabel: 'Nombre del apartado' }), el('button', { type: 'button', className: 'icon', ariaLabel: 'Quitar apartado', innerHTML: '<svg><use href="#i-x"/></svg>', onclick: () => r.remove() })); r.old = old; list.append(r); return r; };
  if (had.length) for (const n of had) row(n, n); else for (const n of ['Teoría', 'Problemas']) row(null, n);
  const r = await sheet({ title: `Apartados de ${f.name}`, text: had.length ? 'Si quitas un apartado, sus cuadernos siguen en la asignatura.' : '', body: [list, el('button', { type: 'button', onclick: () => row(null, '').firstChild.focus() }, ...lab('plus', 'Añadir apartado'))], ok: 'Guardar' });
  if (!r) return;
  const parts = [], to = new Map(); // dos con el mismo nombre se juntan en uno
  for (const x of list.children) { const n = x.firstChild.value.trim(); if (!n) continue; const same = parts.find(p => p.toLocaleLowerCase('es') === n.toLocaleLowerCase('es')); if (!same) parts.push(n); if (x.old) to.set(x.old, same || n); }
  const { parts: _, ...g } = f, mine = (await db.all('notebooks')).filter(b => b.folderId === f.id); // también los de la papelera
  await db.write([['put', 'folders', parts.length ? { ...g, parts } : g], ...mine.filter(b => b.part && to.get(b.part) !== b.part).map(b => ['put', 'notebooks', withPart(b, to.get(b.part))])]);
  if (!had.length && parts.length) { here = f.id; setPref('folder', here); if (mine.some(b => !b.trash)) toast('Para repartir los cuadernos que ya tienes: en los tres puntos de la asignatura, «Seleccionar cuadernos».', 7000); }
}
// `base`: icono de las opciones que son cosas de David (cuadernos, plantillas…), que no están en ICON.
// Lo que borra va en rojizo.
const menu = (title, items, k, base = 'page') => sheet({
  title, wink: k, ok: null, cancel: 'Cerrar', near: true,
  body: [el('div', { className: 'list' }, ...items.map(([v, t, cls, now, sub]) => el('button', { value: v, className: cls || (/^(del|clear)$/.test(v) ? 'danger' : ''), onclick: now || null }, ico(cls === 'danger' ? 'trash' : ICON[v.split(':')[0]] || (base.call ? base(v) : base)), el('span', {}, t, ...wink(sub)))))]
});
// El iPad solo deja guardar archivos justo después de un toque, por eso se prepara primero y se ofrece después.
async function offer(files, text, wink, title, more = []) {
  const r = await sheet({ title: title || (files.length > 1 ? 'Archivos listos' : 'Archivo listo'), text, wink, body: [...more, el('p', { textContent: `${files.length > 1 ? `${files.length} archivos` : files[0].name} (${(files.reduce((a, f) => a + f.size, 0) / 1e6).toFixed(1)} MB)` })], ok: DESK ? 'Guardar archivo' : title ? 'Enviar' : 'Guardar o compartir', cancel: 'Ahora no' });
  if (!r || r === 'all') return r || false;
  // En el ordenador se elige la carpeta, y la próxima vez se abre en la misma. Si el navegador no sabe, va a Descargas.
  if (DESK && files.length === 1 && window.showSaveFilePicker) {
    try { const w = await (await window.showSaveFilePicker({ id: 'appuntes', suggestedName: files[0].name })).createWritable(); await w.write(files[0]); await w.close(); return true; }
    catch (e) { if (e.name === 'AbortError') return false; console.error(e); }
  }
  if (!DESK && navigator.maxTouchPoints > 0 && navigator.canShare?.({ files })) {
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
let folders = [], shelf = [], degree = [], books = [], texts = [], doubts = [], tagged = [], // shelf: asignaturas archivadas
  here = pref('folder', null);
const cmp = (a, b) => a.name.localeCompare(b.name, 'es', { numeric: true });
// degree: todas las de la carrera (carrera.js), también las que no tienen cuadernos. Una con `only` sale en el inicio solo si algún cuaderno la usa.
let used = new Set(); const real = f => !f.only || used.has(f.id);
const subject = id => [...folders, ...shelf].find(f => f.id === id), kept = b => shelf.some(f => f.id === b.folderId);
async function home() {
  const [fs, ns] = await Promise.all([db.all('folders'), db.all('notebooks'), agenda.load()]), live = new Set(ns.filter(n => !n.trash).map(n => n.id));
  books = ns.filter(n => !n.trash); used = new Set(books.map(b => b.folderId)); degree = fs.filter(f => !f.trash && (!f.gone || used.has(f.id)));
  folders = degree.filter(f => !f.arch && real(f)); shelf = degree.filter(f => f.arch && real(f)).sort(cmp);
  $('shelf').hidden = !shelf.length; put($('shelf'), 'box', `Archivadas (${shelf.length})`);
  folders.sort(cmp); books.sort(cfg.order === 'nombre' ? cmp : cfg.order === 'creado' ? (a, b) => b.created - a.created : (a, b) => b.updated - a.updated);
  books.sort((a, b) => !!b.star - !!a.star);
  if (!subject(here)) here = null;
  if (!db.indexed()) drawHome(); // los cuadernos salen ya; lo que depende de mirar dentro, en cuanto se pueda
  const ps = [...(await db.pageIndex()).values()], gone = (await db.copies()).filter(r => live.has(r.id[0])).length + ns.length - ns.filter(n => live.has(n.id)).length + ps.filter(p => p.trash && live.has(p.nb)).length;
  $('trash').hidden = !gone; put($('trash'), 'trash', `Papelera (${gone})`);
  // Textos escritos con el teclado, para encontrarlos con el buscador, y dudas.
  const no = new Map(ns.filter(n => live.has(n.id)).flatMap(b => b.pageIds.map((id, i) => [id, [b.id, i]]))), seen = ps.filter(p => !p.trash && no.has(p.id));
  texts = seen.flatMap(p => p.texts.map(text => ({ nb: no.get(p.id)[0], n: no.get(p.id)[1], text })));
  tagged = seen.filter(p => p.tags.length).map(p => ({ nb: no.get(p.id)[0], n: no.get(p.id)[1], page: p.id, tags: p.tags }));
  texts.push(...tagged.map(t => ({ ...t, text: t.tags.join(' ') }))); // el buscador también encuentra etiquetas
  doubts = seen.flatMap(p => p.qs.map(q => ({ nb: no.get(p.id)[0], n: no.get(p.id)[1], page: p.id, ...q }))).sort((a, b) => a.n - b.n);
  drawHome();
  G.review({ folders: [...folders, ...shelf], books, pages: ps }); praise();
}
// ---- Calendario ---- (cal.js). En el inicio, solo un botón; debajo del buscador sale lo primero que haya en los próximos 7 días.
const agenda = calendar({ el, ico, lab, sheet, field, choice, swap, safe, db, box: $('cal'), subjects: () => folders, subject, wink: () => wink(W('cal')), changed: () => drawNext() });
// Lo que también se puede enviar aunque no haya ningún cuaderno: el calendario y las notas.
const extras = () => agenda.any() || degree.some(F.graded);
// ---- Notas de la carrera ---- (carrera.js)
const noteDown = async (f, o) => { const x = { ...(await db.get('folders', f.id) || f), ...o, noted: Date.now() }; for (const k in x) if (x[k] === undefined) delete x[k]; await db.put('folders', x); await home(); };
const grades = career({ el, ico, lab, sheet, field, safe, box: $('degree'), list: () => degree, real, save: noteDown, create: v => noteDown({ id: db.uid(), name: 'Asignatura', color: COVERS[degree.length % COVERS.length], created: Date.now(), only: 1 }, v), calc: async f => { await marksSheet(f); await home(); }, canCalc: () => cfg.marks, count: () => pref('terms', 2), setCount: n => setPref('terms', n) });
$('career').onclick = safe(() => grades.open()); tapOut($('degree'), () => true);
let nextDay = '';
function drawNext() {
  const e = cfg.cal && agenda.next(), b = $('next-up'); nextDay = dayKey(); $('calendar').hidden = !cfg.cal; $('career').hidden = !cfg.career; $('send').hidden = !books.length && !extras(); b.hidden = !e; if (!e) return;
  b.replaceChildren(ico('cal'), el('span', { textContent: agenda.title(e) }), el('b', { textContent: inDays(e.day) })); b.onclick = safe(() => agenda.open(e.day));
}
$('calendar').onclick = safe(() => agenda.open()); tapOut($('cal'), () => true);
document.addEventListener('visibilitychange', () => { if (!document.hidden && nextDay !== dayKey()) drawNext(); }); // ha cambiado el día con la app abierta
// Los logros se enseñan solo en el inicio, para no interrumpir mientras se escribe, y cuando no hay otro aviso ni ventana.
let praiseT;
function praise() {
  clearTimeout(praiseT); if (FRAME || $('home').hidden) return;
  if (!$('toast').hidden || document.querySelector('dialog[open]')) { praiseT = setTimeout(praise, 900); return; }
  const l = G.newAwards(); if (!l.length || !cfg.winks) return;
  l.length > 1 ? toast(`★ Ya tienes ${l.length} logros secretos.`, 6000, false, 'Míralos en Ajustes, en «Extras».') : toast(`★ ${l[0][1]}`, 6000, false, `Logro secreto: ${l[0][2].toLowerCase()}`);
}
async function awardSheet() {
  const w = G.awards(), n = G.AWARDS.filter(([id]) => w[id]).length;
  await sheet({ title: `Logros secretos: ${n} de ${G.AWARDS.length}`, ok: null, cancel: 'Cerrar', body: [el('div', { className: 'awards' }, ...[...G.AWARDS].sort((a, b) => !!w[b[0]] - !!w[a[0]]).map(([id, name, what, hint]) => el('p', { className: w[id] ? 'won' : '' }, el('b', { textContent: w[id] ? name : 'Secreto' }), el('small', { textContent: w[id] ? what : hint }))))] });
}
// La frase de un sitio vacío no cambia mientras se sigue viendo ese sitio.
let many = null; // cuadernos elegidos, cuando se están eligiendo varios
let still = {}; const stay = k => still[k] ??= W(k);
function drawHome() {
  drawNext();
  const q = $('search').value.trim().toLocaleLowerCase('es'), f = subject(here), now = books.filter(b => !kept(b));
  const tab = (id, name, color, n, art) => {
    const i = pinOf(art) ? el('img', { className: 'mini', src: pinUi(art), alt: '' }) : el('i'); if (!pinOf(art)) i.style.background = color;
    const b = el('button', { onclick: () => { here = id; setPref('folder', id); $('search').value = ''; drawHome(); } }, i, el('span', { textContent: name }), el('small', { textContent: n }));
    b.setAttribute('aria-current', here === id);
    return el('div', {}, b);
  };
  const folderTab = x => {
    const t = tab(x.id, x.name, x.color, books.filter(b => b.folderId === x.id).length, x.art);
    t.append(el('button', { className: 'icon', ariaLabel: 'Opciones de ' + x.name, innerHTML: '<svg><use href="#i-more"/></svg>', onclick: safe(() => folderMenu(x)) }));
    return t;
  };
  $('folders').replaceChildren(tab(null, PHONE ? 'Todos' : 'Todos los cuadernos', '#fff', now.length), ...folders.map(folderTab));
  $('folder-name').textContent = q ? 'Resultados' : f ? f.name : READER ? 'Tus cuadernos' : 'Todos los cuadernos'; if (!q && pinOf(f?.art)) $('folder-name').prepend(el('img', { className: 'mini', src: pinUi(f.art), alt: '' }));
  const wall = !cfg.eco && TOPICS.some(t => t[0] === cfg.wall) ? cfg.wall : '', desk = document.querySelector('#home section'); if (desk.dataset.wall !== wall) { desk.dataset.wall = wall; desk.style.setProperty('--wall', wall ? `url("${mosaic(wall)}")` : 'none'); } $('books').dataset.size = cfg.tiles;
  $('new-nb').disabled = !folders.length;
  const found = new Map(); if (q) for (const t of texts) if (!found.has(t.nb) && t.text.toLocaleLowerCase('es').includes(q)) found.set(t.nb, t);
  const show = books.filter(b => q ? b.name.toLocaleLowerCase('es').includes(q) || found.has(b.id) : here ? b.folderId === here : !kept(b));
  if (many) many = new Set([...many].filter(id => books.some(b => b.id === id))); $('home').classList.toggle('many', !!many);
  $('folder-more').hidden = many || q || !f && !show.length && !READER; for (const id of ['add-pdf', 'new-nb']) $(id).hidden = !!many; for (const id of ['many-all', 'many-do', 'many-x']) $(id).hidden = !many;
  if (many) {
    const all = show.length && show.every(b => many.has(b.id));
    $('folder-name').textContent = many.size ? `${many.size} ${many.size > 1 ? 'elegidos' : 'elegido'}` : 'Toca los cuadernos'; $('many-do').disabled = !many.size;
    put($('many-all'), all ? 'x' : 'check', all ? 'Ninguno' : 'Todos'); $('many-all').onclick = () => { for (const b of show) all ? many.delete(b.id) : many.add(b.id); drawHome(); };
  }
  $('calc').hidden = !cfg.marks || !f || !!q || !!many; $('calc').onclick = safe(async () => { await marksSheet(f); await home(); });
  const line = cfg.marks && f && !q && !many ? lineOf(f) : ''; $('mark-line').hidden = !line; if (line) { put($('mark-line'), 'calc', line); $('mark-line').onclick = safe(async () => { await marksSheet(f); await home(); }); }
  const go = now.find(b => b.id === pref('last', null)) || [...now].sort((a, b) => b.updated - a.updated)[0];
  $('resume').hidden = !go || !!many; if (go) { $('resume').replaceChildren(ico('next'), el('span', {}, 'Continuar con ', el('b', { textContent: go.name }))); $('resume').onclick = once(() => openBook(go.id)); }
  const tile = b => {
    const o = el('button', { className: 'open', onclick: once(() => openBook(b.id, found.get(b.id)?.n)) }, ...(b.star ? [el('i', { className: 'star', textContent: '★', ariaLabel: 'Favorito' })] : []), ...(b.isPdf ? [el('em', { textContent: 'PDF' })] : []));
    dress(o, b); if (many) { o.onclick = () => { many.has(b.id) ? many.delete(b.id) : many.add(b.id); drawHome(); }; o.setAttribute('aria-pressed', many.has(b.id)); }
    const n = b.pageIds.length;
    return el('div', { className: 'book' }, o, el('p', {}, el('span', {}, ...(b.cover?.img && b.cover.full ? [el('strong', { textContent: b.name })] : []), found.has(b.id) ? `En la página ${found.get(b.id).n + 1}` : b.board ? 'Pizarra' : plural(n, 'página', 'páginas')), ...(many ? [] : [el('button', { className: 'icon', ariaLabel: 'Opciones de ' + b.name, innerHTML: '<svg><use href="#i-more"/></svg>', onclick: safe(() => bookMenu(b)) })])));
  };
  // Con apartados, cada uno lleva su título, que se pliega al tocarlo. Al elegir varios salen todos abiertos.
  const parts = q ? [] : partsOf(f), shut = pref('shut', []), group = n => {
    const l = show.filter(b => (b.part || '') === n), key = `${f.id}/${n}`, open = !!many || !shut.includes(key); if (!n && !l.length) return [];
    const h = el('button', { className: 'part', disabled: !!many, onclick: () => { setPref('shut', open ? [...shut, key] : shut.filter(k => k !== key)); drawHome(); } }, ...lab('book', el('span', { textContent: n || LOOSE }), el('small', { textContent: l.length })));
    h.setAttribute('aria-expanded', open); return [h, ...(open ? l.map(tile) : [])];
  };
  $('books').replaceChildren(...(parts.length ? [...parts, ''].flatMap(group) : show.map(tile)));
  const bare = show.length || parts.length ? '' : q ? 'lost' : 'empty'; if (!still[bare]) still = {};
  if (bare) $('books').append(el('div', { className: 'empty' }, ...(cfg.winks ? [el('img', { src: pinUi(still.art ??= PINS[Math.floor(Math.random() * PINS.length)][0]), alt: '' })] : []), ...(q ? [el('b', { textContent: 'No hay ningún cuaderno con ese nombre ni ese texto' })]
    : READER && !books.length ? [el('b', { textContent: 'Trae tus cuadernos' }), `En el iPad, abajo a la izquierda, toca «Enviar a otro dispositivo». Después, aquí, ${DESK ? 'pulsa «Recibir» y elige ese archivo, o arrástralo a esta ventana.' : 'toca «Recibir» y elige ese archivo.'} También puedes empezar con un PDF.`] : folders.length ? [el('b', { textContent: 'Aquí todavía no hay nada' }), 'Crea un cuaderno o añade un PDF.'] : [el('b', { textContent: 'Empieza por una asignatura' }), 'Crea la primera con «Nueva asignatura» y después añade cuadernos dentro. También puedes empezar con un PDF.']), ...wink(stay(bare))));
  // La copia de seguridad solo sale en el inicio cuando toca hacerla; el resto del tiempo está en Ajustes.
  const last = pref('backup', 0), newest = Math.max(0, ...books.map(b => b.updated)), days = Math.floor((Date.now() - last) / 864e5);
  const late = cfg.remind && books.length && newest > last && (!last || days >= cfg.remind);
  $('backup').hidden = !late; 
  if (late) $('backup-info').replaceChildren(last ? lastCopy() : 'Aún no tienes copia de seguridad. Tus apuntes solo están en este dispositivo.', ...wink(lateWink ||= W('late')));
}
let lateWink = '';
const lastCopy = () => { const t = pref('backup', 0), n = Math.floor((Date.now() - t) / 864e5); return t ? `Última copia: ${n < 1 ? 'hace menos de un día' : n === 1 ? 'hace 1 día' : `hace ${n} días`}.` : 'Aún no tienes copia de seguridad.'; };
// Mantener el dedo en un cuaderno o una asignatura abre sus opciones, como sus tres puntos.
for (const [box, item] of [['books', '.book'], ['folders', 'nav>div']]) {
  let t, x, y, held = false; const off = () => clearTimeout(t);
  $(box).addEventListener('pointerdown', e => {
    off(); held = false; const b = e.target.closest(item)?.querySelector('.icon'); if (!b || e.button || e.target.closest('.icon')) return;
    x = e.clientX; y = e.clientY; t = setTimeout(() => { if ($('home').hidden || document.querySelector('dialog[open]')) return; held = true; b.click(); }, 500);
  });
  $(box).addEventListener('pointermove', e => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) off(); });
  for (const k of ['pointerup', 'pointercancel', 'pointerleave']) $(box).addEventListener(k, off);
  $(box).addEventListener('click', e => { if (held && e.isTrusted) { held = false; e.stopPropagation(); e.preventDefault(); } }, true); // el toque que lo ha abierto no abre además el cuaderno
}
// ---- Portadas ----
// cover: {film: cartel de carteles.js, art: dibujo de dibujos.js en vez de icono, pat: dibujo, img: foto, full: la foto es toda la portada, icon, label: 'claro' | 'oscuro' | 'texto', band: goma}. Sin cover, la de siempre.
const PATTERNS = [['', 'Liso'], ['rayas', 'Rayas'], ['diagonal', 'Diagonales'], ['puntos', 'Puntos'], ['cuadros', 'Cuadros'], ['ondas', 'Círculos'], ['degradado', 'Degradado']];
const ICONS = ['📐', '🧪', '⚛️', '🧬', '💻', '📈', '🌍', '⚖️', '🎨', '🎵', '📖', '✏️'];
const urls = new Map();
const coverUrl = id => { if (!urls.has(id)) urls.set(id, db.get('blobs', id).then(b => b ? URL.createObjectURL(new Blob([b.data], { type: b.type })) : null).catch(() => null)); return urls.get(id); };
function dress(o, b) {
  const c = b.cover || {}, film = !c.img && c.film && filmOf(c.film);
  o.style.setProperty('--c', b.color); o.dataset.pat = c.img ? '' : c.pat || ''; o.dataset.label = c.label || 'claro'; o.classList.toggle('loose', c.band === false);
  o.classList.toggle('full', !!(c.img && c.full)); o.style.removeProperty('--img');
  o.classList.toggle('film', !!film); if (film) o.style.setProperty('--img', filmUrl(c.film) + ' center/cover no-repeat');
  if (c.img) coverUrl(c.img).then(u => { if (u) o.style.setProperty('--img', `url(${u}) center/cover no-repeat`); });
  o.querySelectorAll('b,.ico').forEach(x => x.remove());
  const name = el('b', { textContent: b.name }); if (film) { name.style.cssText = film[2]; name.classList.add(b.name.length < 13 ? 'big' : b.name.length < 30 ? 'mid' : 'long'); }
  o.prepend(name, ...(film ? [] : pinOf(c.art) ? [el('span', { className: 'ico' }, el('img', { src: pinSrc(c.art), alt: '' }))] : c.icon ? [el('span', { className: 'ico', textContent: c.icon })] : []));
  return o;
}
async function coverSheet(b) {
  const d = { color: b.color, cover: { ...b.cover } }, look = el('div', { className: 'open' }), show = () => dress(look, { ...b, ...d });
  const pick = (label, name, opts, value, set) => { const e = choice(label, name, opts, value); e.onchange = x => { set(x.target.value); show(); }; return e; };
  const cols = pick('Color', 'color', [...COVERS, ...PASTELS.slice(0, 12)].map(c => [c, '', c]), b.color, v => { d.color = v; });
  const own = el('input', { type: 'color', value: b.color, ariaLabel: 'Otro color', oninput: e => { d.color = e.target.value; cols.querySelectorAll('[type=radio]').forEach(r => { r.checked = false; }); show(); } });
  cols.lastChild.append(el('label', { className: 'wheel' }, own, el('span')));
  const photo = el('button', { type: 'button' }), word = () => { put(photo, d.cover.img ? 'trash' : 'img', d.cover.img ? 'Quitar la foto' : 'Poner una foto'); photo.className = d.cover.img ? 'danger' : ''; whole.hidden = !d.cover.img; for (const e of rest) e.hidden = !!(d.cover.img ? d.cover.full : d.cover.film); if (!d.cover.film) films.clear(); };
  // Carteles: guardados tras un desplegable. El título es el nombre del cuaderno.
  const films = gallery(filmList, filmSrc, d.cover.film || '', id => { if (id) { d.cover.film = id; delete d.cover.img; delete d.cover.full; } else delete d.cover.film; word(); show(); }, 'Ninguna');
  const reel = fold('Portadas ilustradas', !!d.cover.film, films);
  photo.onclick = () => { if (d.cover.img) { delete d.cover.img; delete d.cover.full; word(); return show(); } $('f-cover').click(); };
  $('f-cover').onchange = safe(async () => { const [f] = take($('f-cover')); if (!f) return; d.cover.img = (await F.storeImage(f, 900)).blob; d.cover.full = true; delete d.cover.film; whole.querySelector('[value=si]').checked = true; word(); show(); });
  const mine = el('input', { value: ICONS.includes(d.cover.icon) ? '' : d.cover.icon || '', maxLength: 8, autocomplete: 'off', oninput: e => { d.cover.icon = e.target.value.trim(); noArt(); show(); } });
  const whole = pick('La foto', 'full', [['si', 'Es toda la portada'], ['no', 'Con título encima']], d.cover.full ? 'si' : 'no', v => { d.cover.full = v === 'si'; word(); });
  const noArt = () => { if (d.cover.icon) { delete d.cover.art; pins.clear(); } };
  const pins = pinGallery(d.cover.art || '', id => { if (id) { d.cover.art = id; d.cover.icon = mine.value = ''; rest[3].querySelector('[name=icon]').checked = true; } else delete d.cover.art; show(); }, 'Ninguno');
  const rest = [cols, pick('Estampado', 'pat', PATTERNS, d.cover.pat || '', v => { d.cover.pat = v; }), fold('Dibujo en el centro', !!d.cover.art, pins), fold('Icono, título y goma', false, pick('Icono', 'icon', [['', 'Ninguno'], ...ICONS.map(i => [i, i])], d.cover.icon || '', v => { d.cover.icon = v; mine.value = ''; noArt(); }), el('label', {}, 'Otro icono o unas letras', mine),
    pick('Título', 'label', [['claro', 'Etiqueta clara'], ['oscuro', 'Etiqueta oscura'], ['texto', 'Solo texto']], d.cover.label || 'claro', v => { d.cover.label = v; }),
    pick('Goma elástica', 'band', [['si', 'Con goma'], ['no', 'Sin goma']], d.cover.band === false ? 'no' : 'si', v => { d.cover.band = v === 'si'; }))];
  word(); show();
  const r = await sheet({ title: 'Personalizar portada', ok: 'Guardar', body: [el('div', { className: 'book look' }, look), photo, reel, whole, ...rest] });
  if (r) await db.put('notebooks', { ...b, color: d.color, cover: d.cover, updated: Date.now() });
}

// ---- Ajustes, información e historial ----
const setCfg = (k, v) => { cfg[k] = v; setPref('cfg', cfg); told(); };
// Lo que cambia en Ajustes se aplica también al cuaderno abierto, y al de al lado si hay dos.
const told = () => { if (!FRAME) side?.f.contentWindow?.apCfg?.(); };
function refresh(paper) { lookTheme(); stayAwake(); if (!FRAME) drawHome(); if (!nb) return; if (!paper) watch(); for (const v of views) { if (paper) v.bgK = 0; dropHd(v); } layout(); for (const v of views) if (v.on) paint(v); if (two && !paper) placeSel(); }
if (FRAME) window.apCfg = () => { const was = { ...cfg }; Object.assign(cfg, SERIE, pref('cfg', {})); fingers = pref('fingers', false); if (was.theme !== cfg.theme || was.accent !== cfg.accent) lookTheme(); if (was.font !== cfg.font) lookFont(); if (was.eco !== cfg.eco || was.num !== cfg.num) refresh(was.eco === cfg.eco); stayAwake(); };
else window.apPrefs = () => prefs().catch(fail);
async function prefs(tab = 'ajustes') {
  const d = $('prefs'), sw = swap;
  const list = (label, help, opts, v, set) => { const s = el('select', { ariaLabel: label, onchange: e => set(e.target.value) }, ...opts.map(([value, textContent]) => el('option', { value, textContent }))); s.value = v; return el('label', { className: 'opt' }, el('span', {}, el('b', { textContent: label }), ...(help ? [el('small', { textContent: help })] : [])), s); };
  const act = (icon, label, f, stay) => el('button', { onclick: () => { if (!stay) d.close(); f(); } }, ...lab(icon, label));
  const body = el('div', { className: 'body' });
  if (tab === 'ajustes') {
    const room = el('p', { textContent: lastCopy() });
    navigator.storage?.estimate?.().then(e => { room.append(` Los cuadernos ocupan unos ${Math.max(.1, e.usage / 1e6).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB en este dispositivo.`); }).catch(() => {});
    // Cada ajuste puede llevar detrás otras palabras con las que encontrarlo en el buscador.
    body.append(...folds([
      ['Aspecto', [
        [themePick(), 'tema modo apariencia fondo'],
        [accentPick(), 'acento destacar'],
        [list('Letra de la app', '', [['', 'Redondeada'], ...D.FONTS.slice(1).map(f => f.slice(0, 2))], cfg.font, v => { setCfg('font', v); lookFont(); }), 'fuente tipografia'],
        [list('Barra de herramientas', '', [['izq', 'A la izquierda'], ['der', 'A la derecha']], cfg.side, v => { setCfg('side', v); dockSide(); }), 'zurdo lado'],
        [act('eye', 'Elegir qué botones se ven', safe(barSheet), true), 'ocultar quitar interfaz']]],
      ['Inicio y portadas', [
        [list('Fondo del inicio', '', [['', 'Liso'], ...TOPICS], cfg.wall, v => { setCfg('wall', v); drawHome(); }), 'dibujos pop papel pared'],
        [list('Tamaño de las portadas', '', [['s', 'Pequeñas'], ['', 'Medianas'], ['l', 'Grandes']], cfg.tiles, v => { setCfg('tiles', v); drawHome(); }), 'cuadernos'],
        [list('Portada de los cuadernos nuevos', '', [['', 'De color'], ['art', 'Con un dibujo al azar'], ['film', 'Ilustrada al azar']], cfg.newCover, v => setCfg('newCover', v)), 'dibujos']]],
      ['Batería', [
        [sw('Ahorro de batería', 'Interfaz en negro, sin animaciones, menos nitidez en pantalla y la pantalla se apaga sola. Lo que guardas y exportas sale igual.', cfg.eco, v => { setCfg('eco', v); refresh(); prefs(); }), 'bateria energia consumo optimizar rendimiento']]],
      ['Escribir', [
        [sw('Escribir también con el dedo', 'Si está apagado, el dedo mueve la página.', fingers, v => { fingers = v; setPref('fingers', v); told(); })],
        [sw('Formas perfectas', 'Mantén el lápiz quieto al acabar una línea, un rectángulo o un círculo.', cfg.shapes, v => setCfg('shapes', v)), 'recta cuadrado circulo elipse figura geometria'],
        [sw('Suavizado con barra deslizante', 'En la barra de herramientas, en lugar de los cuatro botones.', cfg.slide, v => { setCfg('slide', v); fitSmooth(); if (nb) drawTools(); }), 'suavidad porcentaje alisar temblor trazo'],
        [sw('Grosor con barra deslizante', 'Para el bolígrafo, el subrayador, la goma y las tablas, en lugar de los botones.', cfg.slide2, v => { setCfg('slide2', v); fitSizes(); if (nb) drawTools(); }), 'tamaño ancho punta pincel lapiz trazo'],
        [sw('La goma borra trazos enteros', 'Si está apagado, borra solo lo que toca.', wholeErase, v => { wholeErase = v; onlyHl = false; setPref('whole', v); setPref('onlyhl', false); if (nb) drawTools(); })],
        [list('Letra de los textos', 'Para lo que escribas con el teclado desde ahora.', D.FONTS.map(f => f.slice(0, 2)), cfg.textFont, v => setCfg('textFont', v)), 'fuente tipografia']]],
      ['Gestos', [
        [sw('Deshacer con dos dedos', 'Un toque con dos dedos sobre la página.', cfg.undo2, v => setCfg('undo2', v))],
        [sw('Ocultar la interfaz con cuatro dedos', '', cfg.hide4, v => setCfg('hide4', v))]]],
      ['Papel y páginas', [
        [list('Papel de los cuadernos nuevos', '', D.PAPERS, pref('paper', 'rayado'), v => setPref('paper', v)), 'hoja'],
        [act('tpl', 'Tus plantillas de papel', safe(templateSheet))],
        [sw('Página nueva automática', 'Al escribir al final de la última página se añade otra.', cfg.auto, v => setCfg('auto', v))],
        [list('Número de página', 'Dentro del margen de abajo, listo para imprimir.', [['', 'No'], ['der', 'Abajo a la derecha'], ['cen', 'Abajo en el centro']], cfg.num, v => { setCfg('num', v); refresh(true); }), 'numerar']]],
      // Cada función que se puede apagar. Apagarla solo la quita de la vista: no borra nada.
      ['Funciones', [
        [sw('Calendario', 'Si lo apagas, desaparece del inicio. Lo apuntado se conserva.', cfg.cal, v => { setCfg('cal', v); drawNext(); }), 'examenes entregas fechas activar desactivar'],
        [sw('Calculadora de notas', 'Su botón está junto al nombre de cada asignatura. Si la apagas, las notas que hayas puesto se conservan.', cfg.marks, v => { setCfg('marks', v); drawHome(); }), 'nota media examen entrega practica porcentaje aprobar desactivar activar ocultar quitar'],
        [sw('Notas de la carrera', 'Si las apagas, desaparecen del inicio. Lo que hayas puesto se conserva.', cfg.career, v => { setCfg('career', v); drawNext(); }), 'expediente universidad cuatrimestre estadisticas creditos media activar desactivar']]],
      ['Cuadernos', [
        [sw('Ver dos páginas juntas', '', pref('two', false), v => { setPref('two', v); if (!nb) two = v; else if (!nb.board && two !== v) reflow(() => { two = v; }); })],
        [sw('Abrir por donde lo dejaste', 'Si está apagado, se abren por la primera página.', cfg.resume, v => setCfg('resume', v))],
        [sw('Mantener la pantalla encendida', 'Mientras tengas un cuaderno abierto.', cfg.awake, v => { setCfg('awake', v); stayAwake(); }), 'apagar bloquear'],
        [list('Ordenar los cuadernos', '', [['reciente', 'Último usado'], ['nombre', 'Nombre'], ['creado', 'Más nuevo']], cfg.order, v => { setCfg('order', v); if (!nb) home().catch(fail); })]]],
      ['Pasar a otro dispositivo', [
        [act('send', 'Enviar todos los cuadernos', safe(async () => { if (!nb || await leaveBook()) await sendBooks(); })), 'sincronizar compartir airdrop icloud movil telefono ordenador pc'],
        [act('save', 'Recibir cuadernos', pickFile), 'sincronizar actualizar airdrop icloud movil telefono ordenador pc']]],
      ['Copia de seguridad', [
        [room, 'espacio tamaño memoria'],
        [list('Recordar la copia de seguridad', '', [['7', 'Cada semana'], ['14', 'Cada dos semanas'], ['30', 'Cada mes'], ['0', 'Nunca']], String(cfg.remind), v => { setCfg('remind', +v); drawHome(); }), 'aviso'],
        [act('save', 'Hacer copia de seguridad', safe(backup)), 'guardar exportar icloud'], [act('load', 'Recuperar una copia', () => $('f-bak').click()), 'restaurar icloud']]],
      ['Extras', [
        [sw('Gilipolleces', '', cfg.winks, v => { setCfg('winks', v); still = {}; lateWink = ''; drawHome(); }), 'frases imagenes guiños'],
        [act('cup', 'Logros secretos', safe(awardSheet), true)],
        [act('sync', 'Buscar una versión nueva', safe(async () => {
          const r = await navigator.serviceWorker?.getRegistration(); if (!r) return toast('No se puede comprobar ahora.');
          try { await r.update(); } catch { return toast('Necesitas internet para buscar una versión nueva.'); }
          toast(r.installing || r.waiting ? 'Hay una versión nueva. En unos segundos saldrá en el inicio el botón para actualizar.' : $('update').hidden ? `Ya tienes la última versión, la ${VERSIONS[0][4]}.` : 'Ya puedes tocar en el inicio el botón de actualizar.', 4500, false, r.installing || r.waiting ? '' : W('current'));
        })), 'actualizar aplicacion']]]
    ].map(([t, rows]) => [t, rows.filter(([row]) => !READER || !(PHONE ? /^(Barra de herr|Suavizado con|Elegir qué|Escribir también|Ver dos|Ocultar la)/ : /^(Escribir también|Deshacer con|Ocultar la)/).test(row.textContent)).map(([row, more = '']) => ({ row, text: `${row.textContent} ${more}` }))]), 'Buscar en los ajustes', unfolded, { row: act('undo', 'Dejar todo por defecto', safe(factory), true), text: 'dejar todo por defecto restablecer reiniciar ajustes de serie fabrica' }));
  } else if (tab === 'info') body.append(...folds(GUIDE.map(([t, items]) => [t, items.map(([a, b]) => ({ text: `${a} ${b}`, row: el('div', { className: 'tip' }, el('b', { textContent: a }), el('p', { textContent: b })) }))]), 'Buscar en la información'));
  else body.append(...VERSIONS.map(([n, date, what, name, label = `de prueba ${n}`], i) => el('details', { open: !i }, el('summary', { textContent: `Versión ${label}` }), el('small', { textContent: cfg.winks ? `${date} · Capítulo ${n}: ${name}` : date }), el('ul', {}, ...what.map(textContent => el('li', { textContent }))))));
  const bar = el('div', { className: 'bar' }, ...[['ajustes', 'Ajustes', 'gear'], ['info', 'Información', 'info'], ['versiones', 'Versiones', 'clock']].map(([k, t, i]) => { const b = el('button', { onclick: () => prefs(k) }, ...lab(i, t)); b.setAttribute('aria-pressed', k === tab); return b; }), el('button', { className: 'icon', textContent: '×', ariaLabel: 'Cerrar', onclick: () => d.close() }));
  d.replaceChildren(bar, body);
  if (!d.open) d.showModal();
  bar.querySelector('[aria-pressed=true]').focus();
}
// Color de la interfaz. Cada muestra lleva su propio data-theme y por eso se pinta con sus colores.
function themePick() {
  const all = THEMES.map(([id, name]) => { const b = el('button', { type: 'button', onclick: () => { setCfg('theme', id); lookTheme(); mark(); if (!nb) drawHome(); } }, el('i', { className: 'i dot' }), name); b.dataset.theme = id; return b; });
  const mark = () => all.forEach(b => { b.disabled = cfg.eco; b.setAttribute('aria-pressed', b.dataset.theme === document.documentElement.dataset.theme); }); mark();
  return el('div', { className: 'themes' }, el('b', { textContent: 'Color de la interfaz' }), el('div', {}, ...all));
}
function accentPick() {
  const all = ACCENTS.map(([c, name]) => { const b = el('button', { type: 'button', ariaLabel: name, title: name, onclick: () => { setCfg('accent', c); lookTheme(); mark(); } }); b.dataset.c = c; if (c) b.style.setProperty('--c', c); return b; });
  const mark = () => all.forEach(b => b.setAttribute('aria-pressed', b.dataset.c === cfg.accent)); mark();
  return el('div', { className: 'accents' }, el('b', { textContent: 'Color de los botones' }), el('div', {}, ...all));
}
// Deja como de serie lo que se elige en Ajustes, y nada más: ni cuadernos, ni portadas, ni logros, ni la fecha de la copia, ni los lápices.
async function factory() {
  const r = await sheet({ title: '¿Dejar todo por defecto?', text: 'Los ajustes, el color de la interfaz y los botones a la vista vuelven a estar como al principio. Tus cuadernos, portadas, plantillas, logros y copias no se tocan.', ok: 'Restablecer' }); if (!r) return;
  Object.assign(cfg, SERIE, { off: [] }); setPref('cfg', cfg);
  fingers = false; wholeErase = true; onlyHl = false; const flat = () => { two = false; }; nb && two ? reflow(flat) : flat();
  for (const [k, v] of [['fingers', fingers], ['whole', wholeErase], ['onlyhl', onlyHl], ['two', two], ['paper', 'rayado']]) setPref(k, v);
  fitSmooth(); fitSizes(); told(); lookFont(); dockSide(); barLook(); still = {}; lateWink = ''; $('prefs').close(); refresh(); refresh(true); if (nb) drawTools(); else await home(); toast('Ajustes por defecto. Tus cuadernos siguen igual.');
}
// Ajustes e Información: un desplegable por tema. Al buscar quedan abiertos solo los temas con resultados, sin distinguir tildes ni plurales.
// `keep` recuerda los que se dejan abiertos; `end` es lo que va suelto al final.
const bareWords = t => t.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, ''), unfolded = new Set();
function folds(groups, hint, keep = new Set(), end) {
  const none = el('p', { textContent: 'No hay nada con esas palabras. Prueba con otra.', hidden: true });
  const all = groups.map(([t, rows]) => {
    const box = el('details', { open: keep.has(t) }, el('summary', { textContent: t, onclick: () => { if (!find.value.trim()) box.open ? keep.delete(t) : keep.add(t); } }), ...rows.map(r => r.row));
    return { t, box, rows: rows.map(r => ({ row: r.row, text: bareWords(`${t} ${r.text}`) })) };
  });
  const find = el('input', { type: 'search', placeholder: hint, ariaLabel: hint, autocomplete: 'off', oninput: () => {
    const q = bareWords(find.value).split(/\s+/).filter(Boolean).map(w => w.length > 4 ? w.replace(/(es|s)$/, '') : w), hit = text => q.every(w => text.includes(w)); let any = false;
    for (const { t, rows, box } of all) { let n = 0; for (const { text, row } of rows) if (!(row.hidden = !hit(text))) n++; box.hidden = !n; box.open = q.length ? !!n : keep.has(t); any ||= !!n; }
    if (end) any = !(end.row.hidden = !hit(bareWords(end.text))) || any;
    none.hidden = any;
  } });
  return [el('div', { className: 'find' }, find), ...all.map(x => x.box), ...(end ? [end.row] : []), none];
}
$('settings').onclick = safe(() => prefs());
// Botones que se pueden quitar de la vista. Los de la barra pasan a «Más»; los de arriba, a los tres puntos.
const BAR = () => [...TOOLS.slice(1).map(([id, name]) => [id, name]), ['add-note', 'Poner un pósit'], ['add-table', 'Añadir tabla'], ['add-img', 'Añadir imagen'], ['paste', 'Pegar']];
const HEAD = [['split', 'Abrir otro cuaderno al lado'], ['two', 'Ver dos páginas'], ['zoom', 'Acercar y alejar']];
async function barSheet() {
  const row = ([id, name]) => swap(name, '', !cfg.off.includes(id), null, id);
  const r = await sheet({ title: 'Botones a la vista', text: 'Lo que apagues no se pierde: queda en «Más» o en los tres puntos.', body: [el('h3', { textContent: 'Barra de herramientas' }), ...BAR().map(row), el('h3', { textContent: 'Arriba' }), ...HEAD.map(row)], ok: 'Guardar' });
  if (r) { setCfg('off', [...BAR(), ...HEAD].map(x => x[0]).filter(id => !r[id])); barLook(); }
}
function barLook() {
  const off = id => cfg.off.includes(id);
  for (const id of ['add-note', 'add-table', 'add-img', 'paste', 'split', 'two']) $(id).hidden = off(id);
  $('zoom-in').hidden = $('zoom-out').hidden = off('zoom');
}
const tap_ = id => () => { $('sheet').close(''); $(id).click(); };
$('rest').onclick = () => {
  const row = ([id, name]) => { const t = TOOLS.some(x => x[0] === id), ic = t ? id : { 'add-note': 'posit', 'add-table': 'table', 'add-img': 'img', paste: 'paste' }[id]; return el('button', { type: 'button', className: 'with', innerHTML: `<svg><use href="#i-${ic}"/></svg>`, onclick: t ? () => { $('sheet').close(''); pick(id); } : tap_(id) }, name); };
  sheet({ title: 'Más', ok: null, near: true, cancel: 'Cerrar', body: [el('div', { className: 'list' }, ...BAR().filter(x => cfg.off.includes(x[0])).map(row))] });
};
// ---- Plantillas: una página, una imagen o un PDF tuyos como papel ----
let tpls = []; const loadTpls = async () => tpls = (await db.templates()).sort(cmp);
const papersWith = list => [...list, ...tpls.map(t => ['tpl:' + t.id, t.name])];
// Lo que una página toma de la plantilla. `under` no se puede borrar con la goma.
const fromTpl = t => ({ w: t.w, h: t.h, paper: t.paper, tint: t.tint || '', ...(t.pdf ? { pdf: t.pdf } : {}), ...(t.under?.length ? { under: t.under } : {}), tpl: t.id });
async function addTemplate(t, name) { const r = await sheet({ title: 'Guardar como plantilla', text: 'Saldrá con los demás papeles al crear un cuaderno o cambiar el papel.', body: [field('Nombre', 'name', name)], ok: 'Guardar' }); if (!r) return; await db.putTemplate({ id: db.uid(), name: r.name.trim() || 'Plantilla', ...t }); hey('Plantilla guardada.', 'tpl'); }
async function templateSheet() {
  await loadTpls();
  const m = await menu('Tus plantillas de papel', [...tpls.map(t => [t.id, t.name]), ['new', 'Añadir una imagen o un PDF', 'main', () => $('f-tpl').click()]], 'tpls', 'tpl');
  const t = tpls.find(x => x.id === m); if (!t) return;
  if (await sheet({ title: `¿Eliminar la plantilla ${t.name}?`, art: true, wink: 'gone', text: 'Las páginas que ya la usan no cambian.', ok: 'Eliminar', danger: true })) await db.delTemplate(t.id);
}
$('f-tpl').onchange = safe(async () => {
  const [f] = take($('f-tpl')); if (!f) return; let t;
  if (/pdf/.test(f.type) || /\.pdf$/i.test(f.name)) t = await F.pdfSheet(f);
  else { const m = await F.storeImage(f, 2400), k = D.A4[1] / Math.max(m.w, m.h), w = r2(m.w * k), h = r2(m.h * k); t = { w, h, paper: 'liso', under: [{ t: 'i', blob: m.blob, x: 0, y: 0, w, h }] }; }
  await addTemplate(t, f.name.replace(/\.\w+$/, '').slice(0, 80));
});
const lookFont = () => cfg.font ? document.documentElement.style.setProperty('--font', D.family(cfg.font)) : document.documentElement.style.removeProperty('--font');
lookFont();
const dockSide = () => $('desk').classList.toggle('right', cfg.side === 'der');
dockSide();
// Algunas palabras del buscador esconden algo. Se espera a que se deje de escribir, para no saltar a mitad de otra palabra.
let spellT;
$('search').oninput = () => {
  drawHome(); G.hush(); clearTimeout(spellT);
  spellT = setTimeout(() => {
    if ($('home').hidden) return; const now = books.filter(b => !kept(b)), line = G.secret($('search').value, { books: now.length, names: now.slice(0, 3).map(b => b.name), roman: 'XV' },
      () => { if (!document.querySelector('#books .book')) { $('search').value = ''; drawHome(); } }); // sin resultados, vuelven los cuadernos
    if (line !== null) { if (line) toast(line, 4500, false); praise(); }
  }, 700);
};
let taps = []; // siete toques en el título
document.querySelector('#top h1').addEventListener('pointerup', () => { const t = Date.now(); taps = [...taps.filter(x => t - x < 3000), t]; if (taps.length >= 7) { taps = []; toast(G.lives(), 4000, false); praise(); } });
$('new-folder').onclick = safe(async () => {
  const r = await sheet({ title: 'Nueva asignatura', body: [field('Nombre', 'name', '', 'subject'), colors(COVERS[folders.length % COVERS.length]), artPick()], ok: 'Crear' });
  if (!r?.name) return;
  const f = { id: db.uid(), name: r.name.trim() || 'Asignatura', color: r.color, created: Date.now(), ...(r.art ? { art: r.art } : {}) };
  await db.put('folders', f); here = f.id; setPref('folder', here); await home();
});
const bin = nbs => { const trash = Date.now(); return nbs.map(n => ['put', 'notebooks', { ...n, trash }]); };
$('trash').onclick = safe(async () => {
  const [fs, ns, ix] = await Promise.all([db.all('folders'), db.all('notebooks'), db.pageIndex()]), ps = [...ix.values()], by = new Map(ns.map(n => [n.id, n])), old = (await db.copies()).filter(r => by.get(r.id[0]) && !by.get(r.id[0]).trash), days = (t, max = 30) => plural(Math.max(1, max - Math.floor((Date.now() - t) / 864e5)), 'día', 'días');
  const m = await menu('Papelera', [...ns.filter(n => n.trash).sort((a, b) => b.trash - a.trash).map(n => ['n' + n.id, `${n.name} · quedan ${days(n.trash)}`]),
    ...ps.filter(p => p.trash && by.get(p.nb) && !by.get(p.nb).trash).sort((a, b) => b.trash - a.trash).map(p => ['p' + p.id, `Página de ${by.get(p.nb).name} · quedan ${days(p.trash)}`]), ...(old.length ? [['copies', `Copias de antes de recibir (${old.length})`]] : []), ['all', 'Vaciar la papelera', 'danger']], 'trash', v => v[0] === 'n' ? 'book' : v === 'copies' ? 'clock' : 'page');
  if (!m) return;
  if (m === 'copies') return oldCopies(old, by, days);
  if (m === 'all') { if (await sheet({ title: '¿Vaciar la papelera?', art: true, wink: 'gone', text: 'Se borrará todo lo que hay en ella. No se puede deshacer.', ok: 'Vaciar', danger: true })) { await db.purge(Infinity); await db.dropVersions(old.map(r => r.id)); } return home(); }
  const id = m.slice(1), n = m[0] === 'n' && by.get(id), p = m[0] === 'p' && ps.find(x => x.id === id);
  const a = await menu(n ? n.name : 'Página eliminada', [['back', 'Recuperar'], ['del', 'Eliminar para siempre', 'danger']]);
  if (a === 'back') {
    const { trash, at, ...x } = n || await db.get('pages', id);
    if (n) { const f = fs.find(f => f.id === n.folderId), ops = [['put', 'notebooks', x]]; if (f?.trash) { const { trash, ...g } = f; ops.push(['put', 'folders', g]); } await db.write(ops); }
    else { const b = by.get(p.nb), ids = [...b.pageIds]; ids.splice(Math.min(at ?? ids.length, ids.length), 0, id); await db.write([['put', 'pages', x], ['put', 'notebooks', { ...b, pageIds: ids, updated: Date.now() }]]); }
    G.award('fenix'); hey(n ? 'Cuaderno recuperado.' : `Página recuperada en ${by.get(p.nb).name}.`, 'back');
  } else if (a === 'del' && await sheet({ title: '¿Eliminar para siempre?', art: true, wink: 'gone', text: 'No se puede deshacer.', ok: 'Eliminar', danger: true })) await db.write(n ? await wipe([n]) : [['del', 'pages', id]]);
  await home();
});
// Cómo estaban los cuadernos justo antes de ponerse al día con lo recibido. Son «Versiones anteriores» que se quedan seguro una semana.
async function oldCopies(old, by, days) {
  const m = await menu('Copias de antes de recibir', old.map((r, i) => ['c' + i, `${by.get(r.id[0]).name} · ${dayOf(r.got)} · quedan ${days(r.got, 7)}`]), '', 'book'), r = m && old[m.slice(1)]; if (!r) return;
  const b = by.get(r.id[0]), how = await menu(`${b.name}, antes de recibir`, [['copy', 'Abrirla como un cuaderno aparte'], ['back', 'Volver a esta copia'], ['del', 'Eliminar para siempre']]); if (!how) return;
  if (how === 'del') { if (await sheet({ title: '¿Eliminar para siempre?', art: true, wink: 'gone', text: 'Se borra solo esta copia; el cuaderno sigue igual.', ok: 'Eliminar', danger: true })) await db.dropVersions([r.id]); }
  else await useOld(b, r.id, how);
  await home(); if (openOld) { const id = openOld; openOld = null; await openBook(id); }
}
const wipe = async nbs => { const ops = []; for (const n of nbs) { ops.push(['del', 'notebooks', n.id]); for (const p of await db.pagesOf(n.id)) ops.push(['del', 'pages', p.id]); } return ops; };
$('folder-more').onclick = safe(async () => { if (subject(here)) return folderMenu(subject(here)); 
  const m = await menu(READER ? 'Tus cuadernos' : 'Todos los cuadernos', [...(PHONE && (books.length || extras()) ? [['send', 'Enviar todos los cuadernos']] : []), ...(READER ? [] : [['get', 'Recibir cuadernos', '', pickFile]]), ...(tagged.length ? [['tags', 'Ver etiquetas']] : []), ...(books.length ? [['many', 'Seleccionar cuadernos']] : []),
    ...(READER ? [...(folders.length ? [['nb', 'Nuevo cuaderno']] : []), ['sub', 'Nueva asignatura'], ...['shelf', 'trash'].filter(i => !$(i).hidden).map(i => [i, $(i).textContent, ''])] : [])]);
  if (m === 'many') choose(); if (m === 'tags') tagView(); if (m === 'send') await sendBooks(); const b = { nb: 'new-nb', sub: 'new-folder', shelf: 'shelf', trash: 'trash' }[m]; if (b) $(b).click();
});
// ---- Varios cuadernos a la vez ----
function choose(...ids) { many = new Set(ids); drawHome(); }
$('many-x').onclick = () => { many = null; drawHome(); };
$('many-do').onclick = safe(async () => {
  const L = books.filter(b => many?.has(b.id)), n = L.length, t = plural(n, 'cuaderno', 'cuadernos'), star = L.every(b => b.star), now = Date.now(); if (!n) return;
  const m = await menu(t, [['fold', 'Cambiar de asignatura o apartado'], ['star', star ? 'Quitar de favoritos' : 'Añadir a favoritos'], ['dup', 'Duplicar'], ...(n > 1 && !L.some(b => b.board) ? [['join', 'Juntar en uno']] : []), ['pdf', 'Exportar en PDF'], ['send', 'Enviar a otro dispositivo'], ['del', 'Eliminar']]); if (!m) return;
  if (m === 'send' && !await sendBooks(L)) return;
  if (m === 'join' && !await joinBooks([...many].map(id => L.find(b => b.id === id)).filter(Boolean))) return; // en el orden en que se han tocado
  if (m === 'fold') { const r = await sheet({ title: `Mover ${t}`, body: [folderPick(here)], ok: 'Mover' }); if (!r) return; await db.write(L.map(b => ['put', 'notebooks', { ...withPart(b, r.part), folderId: r.folderId, updated: now }])); toast(`${t} en ${subject(r.folderId).name}${r.part ? `, ${r.part}` : ''}.`); }
  if (m === 'star') await db.write(L.map(b => ['put', 'notebooks', { ...b, star: !star }]));
  if (m === 'dup') { if (n > 1) hey('Duplicando…', 'load', 0); for (const b of L) await dupBook(b); toast(n > 1 ? `${t} duplicados.` : 'Cuaderno duplicado.'); }
  if (m === 'pdf') {
    const files = [], used = new Set(), ps = new Map(); for (const b of L) ps.set(b.id, await db.pagesOf(b.id));
    const r = await askBack(`Exportar ${t}`, [...ps.values()].flat()); if (!r) return;
    for (const b of L) { let name = fileName(b.name); for (let k = 2; used.has(name.toLowerCase()); k++) name = `${fileName(b.name)} (${k})`; used.add(name.toLowerCase()); files.push(...await render(b, pagesOut(b, ps.get(b.id)), 'pdf', r.back, name)); }
    if (!await handOver(files, 'pdf')) return; // si no se guarda, siguen elegidos
  }
  if (m === 'del') {
    const names = L.slice(0, 6).map(b => el('li', { textContent: b.name })); if (n > 6) names.push(el('li', { textContent: `y ${n - 6} más` }));
    if (!await sheet({ title: `¿Eliminar ${t}?`, art: true, wink: 'bin', text: n > 1 ? 'Irán a la papelera. Podrás recuperarlos durante 30 días.' : 'Irá a la papelera. Podrás recuperarlo durante 30 días.', body: [el('ul', {}, ...names)], ok: 'Eliminar', danger: true })) return;
    await db.write(bin(L));
  }
  many = null; await home();
});
async function dupBook(b) {
  const id = db.uid(), now = Date.now(), by = new Map((await db.pagesOf(b.id)).map(p => [p.id, p])), ps = b.pageIds.filter(i => by.has(i)).map(i => ({ ...by.get(i), id: db.uid(), nb: id }));
  await db.write([['put', 'notebooks', { ...b, id, name: `${b.name} (copia)`, star: false, pageIds: ps.map(p => p.id), created: now, updated: now }], ...ps.map(p => ['put', 'pages', p])]);
}
$('shelf').onclick = safe(async () => { const id = await menu('Asignaturas archivadas', shelf.map(f => [f.id, f.name]), '', 'folder'); if (id) { here = id; $('search').value = ''; drawHome(); } });
// ---- Juntar y dividir cuadernos ----
// Las páginas pasan como copias con otro id y las de antes se quedan en su cuaderno (en la papelera) o en «Versiones anteriores»:
// así, si en otro dispositivo había cambios sin pasar, sync.js los conserva en vez de pisarlos.
const spare = p => p.auto && !p.items.length && !p.star && !p.tags?.length; // la que se añadió sola y sigue vacía
async function joinBooks(L) {
  const [to, ...rest] = L, r = await sheet({ title: `Juntar ${L.length} cuadernos`, text: `En este orden. Después, ${rest.length > 1 ? 'los demás van' : `«${rest[0].name}» va`} a la papelera, 30 días.`, body: [el('ol', {}, ...L.map(b => el('li', { textContent: `${b.name} · ${plural(b.pageIds.length, 'página', 'páginas')}` }))), field('Nombre', 'name', to.name)], ok: 'Juntar' });
  if (!r) return false;
  const now = Date.now(), sets = []; for (const b of L) { const by = new Map((await db.pagesOf(b.id)).map(p => [p.id, p])); sets.push(b.pageIds.map(i => by.get(i)).filter(Boolean)); }
  const more = sets.slice(1).flat().filter(p => !spare(p)).map(p => ({ ...p, id: db.uid(), nb: to.id })), used = sets[0].filter(p => !spare(p)), own = used.length || more.length ? used : sets[0].slice(0, 1), audio = L.flatMap(b => b.audio || []);
  await db.keepVersion(to, sets[0]);
  await db.write([['put', 'notebooks', { ...to, name: r.name.trim() || to.name, ...(audio.length ? { audio } : {}), pageIds: [...own, ...more].map(p => p.id), updated: now }], ...more.map(p => ['put', 'pages', p]), ...sets[0].filter(p => !own.includes(p)).map(p => ['del', 'pages', p.id]), ...bin(rest)]);
  toast(`Todo junto en «${r.name.trim() || to.name}».`); return true;
}
// Desde el cuaderno abierto: las páginas `L` pasan a un cuaderno nuevo de la misma asignatura.
async function splitOut(L) {
  if (L.length === views.length) { await sheet({ title: 'Tiene que quedar una página', text: 'Deja al menos una sin elegir.', ok: null, cancel: 'Entendido' }); return false; }
  const split = partsOf(subject(nb.folderId)).length, r = await sheet({ title: `Separar ${plural(L.length, 'página', 'páginas')}`, text: `${L.length > 1 ? 'Pasan' : 'Pasa'} a un cuaderno nuevo${split ? '' : ' en la misma asignatura'}.`, body: [field('Nombre', 'name', `${nb.name} (2)`.slice(-80)), ...(split ? [folderPick(nb.folderId, nb.part)] : [])], ok: 'Separar' }); if (!r) return false;
  await flush(); if (dirty.size) throw new Error('Todavía no se ha podido guardar. Vuelve a intentarlo.');
  const now = Date.now(), id = db.uid(), out = new Set(L), ps = L.map(v => ({ ...v.page, id: db.uid(), nb: id })), { isPdf: was, ...look } = split ? { ...withPart(nb, r.part), folderId: r.folderId } : nb, name = r.name.trim() || nb.name, left = { ...nb, pageIds: views.filter(v => !out.has(v)).map(v => v.page.id), updated: now };
  await db.keepVersion(nb, views.map(v => v.page));
  await db.write([['put', 'notebooks', { ...look, ...(was && ps.every(p => p.pdf) ? { isPdf: true } : {}), id, name, star: false, audio: [], pageIds: ps.map(p => p.id), created: now, updated: now }], ...ps.map(p => ['put', 'pages', p]), ['put', 'notebooks', left], ...L.map(v => ['del', 'pages', v.page.id])]);
  nb = left; dropViews(L);
  if (!FRAME) { tabs = [...tabs, id].slice(-8); if (!tabs.includes(nb.id)) tabs = [nb.id, ...tabs.slice(1)]; await drawTabs(); }
  toast(`${plural(L.length, 'página', 'páginas')} en el cuaderno nuevo «${name}».`, 6000); return true;
}
// ---- Etiquetas ----
// page.tags = nombres. No hay lista aparte: una etiqueta existe mientras la lleve alguna página.
window.apIndex = () => db.pageIndex();
async function tagPick(L) {
  await flush(); const known = new Map(), learn = t => { const k = bareWords(t); if (!known.has(k)) known.set(k, t); }, of = v => v.page.tags || [];
  for (const v of views) of(v).forEach(learn); for (const p of (await P.apIndex()).values()) if (!p.trash) p.tags.forEach(learn); ['Examen', 'Fórmulas'].forEach(learn);
  const all = [...known.values()].sort((a, b) => a.localeCompare(b, 'es')), had = t => L.every(v => of(v).includes(t));
  const r = await sheet({ title: L.length > 1 ? `Etiquetas de ${L.length} páginas` : 'Etiquetas', body: [el('div', { className: 'chips' }, ...all.map((t, i) => el('label', {}, el('input', { type: 'checkbox', name: 't' + i, checked: had(t) }), el('span', {}, ...lab('label', t))))), el('label', {}, 'Otra', el('input', { name: 'new', maxLength: 30, autocomplete: 'off' }))], ok: 'Guardar' });
  if (!r) return false;
  const on = all.filter((t, i) => r['t' + i] && !had(t)), off = all.filter((t, i) => !r['t' + i] && had(t)), name = r.new.trim(); if (name) on.push(known.get(bareWords(name)) || name);
  for (const v of L) {
    const old = of(v), tags = [...new Set([...old.filter(t => !off.includes(t)), ...on])]; if (tags.join('\n') === old.join('\n')) continue;
    const { tags: _, ...p } = v.page; v.page = tags.length ? { ...p, tags } : p; save(v);
  }
  if (on.length) toast('Etiqueta puesta. Las verás juntas en el inicio, en los tres puntos de arriba.', 5000); return true;
}
// Todas las páginas con etiqueta, de cualquier cuaderno o solo de una asignatura.
function tagView(f, cur = pref('tag', '')) {
  const book = new Map(books.filter(b => !f || b.folderId === f.id).map(b => [b.id, b])), all = tagged.filter(t => book.has(t.nb)), names = [...new Set(all.flatMap(t => t.tags))].sort((a, b) => a.localeCompare(b, 'es')); if (!names.length) return;
  if (!names.includes(cur)) cur = names[0]; setPref('tag', cur);
  const d = $('over'), list = all.filter(t => t.tags.includes(cur)).sort((a, b) => cmp(book.get(a.nb), book.get(b.nb)) || (a.nb < b.nb ? -1 : a.nb > b.nb ? 1 : a.n - b.n)), todo = []; let working = false;
  const work = async () => { if (working) return; working = true; while (todo.length && d.open) { const [id, cv] = todo.shift(), p = await db.get('pages', id); if (p) await thumb({ page: p.inf ? D.crop(p) : p }, cv).catch(console.error); } working = false; };
  thumbs?.disconnect(); thumbs = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { thumbs.unobserve(e.target); todo.push([e.target.page, e.target]); } work(); }, { root: d, rootMargin: '200px' });
  const tiles = list.map(t => { const cv = el('canvas'), b = book.get(t.nb), where = b.board ? b.name : `${b.name} · ${t.n + 1}`; cv.page = t.page; thumbs.observe(cv); return el('div', { className: 'tile' }, el('button', { className: 'go', ariaLabel: 'Ir a ' + where, onclick: once(async () => { d.close(); await openBook(t.nb, t.n); }) }, cv), el('p', {}, el('span', { textContent: where }))); });
  const chips = names.map(t => { const b = el('button', { onclick: () => tagView(f, t) }, ...lab('label', `${t} (${all.filter(x => x.tags.includes(t)).length})`)); b.setAttribute('aria-pressed', t === cur); return b; });
  d.replaceChildren(el('div', { className: 'bar' }, el('h2', { textContent: f ? `Etiquetas de ${f.name}` : 'Etiquetas' }), el('button', { className: 'icon', textContent: '×', ariaLabel: 'Cerrar', onclick: () => d.close() })), el('div', { className: 'tags' }, ...chips), el('div', { className: 'tiles' }, ...tiles));
  if (!d.open) d.showModal(); d.scrollTop = 0;
}
// Un trozo de una página, con su papel, a la escala k.
async function piece(page, cv, k, x = 0, y = 0) {
  const c = cv.getContext('2d'), at = { k, x, y }; aim(c, at);
  if (page.pdf) await F.renderPdfPage(page.pdf, cv, k, x, y); else { c.fillStyle = page.tint || '#fff'; if (page.inf) c.fillRect(x, y, cv.width / k, cv.height / k); else D.drawPaper(c, page, cfg.num); }
  for (const items of [page.under, page.items]) if (items) { const pics = await D.loadImages(items); aim(c, at); D.drawItems(c, items, pics); }
}
// Dudas de una asignatura, todas juntas. Al tocar una se abre por su sitio.
async function doubtSheet(f) {
  const name = new Map(books.filter(b => b.folderId === f.id).map(b => [b.id, b.name])), list = doubts.filter(d => name.has(d.nb));
  const cards = list.map((d, n) => { const cv = el('canvas', { width: 640 }), w = Math.max(240, d.i.w + 50), x = d.i.x + d.i.w / 2 - w / 2, h = Math.min(d.i.h + 40, w * .8); cv.height = Math.round(640 * h / w); d.draw = async () => { const p = await db.get('pages', d.page); if (p) await piece(p, cv, 640 / w, x, d.i.y - 20); }; return el('button', { className: 'doubt', value: 'd' + n }, cv, el('span', { textContent: `${name.get(d.nb)} · página ${d.n + 1}` })); });
  const open = sheet({ title: `Dudas de ${f.name}`, wink: 'doubts', text: 'Toca una para ir a ella.', ok: null, cancel: 'Cerrar', body: cards });
  (async () => { for (const d of list) { if (!$('sheet').open) return; await d.draw(); } })().catch(console.error);
  const d = list[(await open)?.slice(1)]; if (!d) return false;
  await openBook(d.nb, d.n); const v = views.find(v => v.page.id === d.page), i = v?.page.items[d.at], s = sc.getBoundingClientRect();
  if (i) zoom(S, s.left + s.width / 2, s.top + s.height * .25, [v, i.x + i.w / 2, i.y]); return true;
}
// Lo que puntúa en una asignatura. Se guarda solo, en orden, sobre lo último que haya guardado de ella.
async function marksSheet(f) {
  let busy = Promise.resolve();
  const save = marks => { busy = busy.then(async () => { const { marks: _, ...o } = await db.get('folders', f.id) || f; await db.put('folders', { ...o, ...(marks ? { marks: { ...marks, at: Date.now() } } : {}), noted: Date.now() }); }).catch(fail); };
  await sheet({ title: `Nota de ${f.name}`, ok: null, cancel: 'Cerrar', body: [marksPanel(f.marks, { el, lab, ico, uid: db.uid, swap }, save)] });
  await busy;
}
async function folderMenu(f) {
  const qs = doubts.filter(d => books.some(b => b.id === d.nb && b.folderId === f.id)).length;
  const m = await menu(f.name, [...(qs ? [['qs', `Ver tus dudas (${qs})`]] : []), ...(tagged.some(t => books.some(b => b.id === t.nb && b.folderId === f.id)) ? [['tags', 'Ver etiquetas']] : []), ['edit', 'Cambiar nombre, color o dibujo'], ['parts', partsOf(f).length ? 'Cambiar apartados' : 'Dividir en apartados'], ['arch', f.arch ? 'Sacar del archivo' : 'Archivar'], ...(books.some(b => b.folderId === f.id) ? [['send', 'Enviar a otro dispositivo'], ['many', 'Seleccionar cuadernos']] : []), ['del', 'Eliminar asignatura']]);
  if (m === 'send') return sendBooks(books.filter(b => b.folderId === f.id), f.name);
  if (m === 'many') { here = f.id; setPref('folder', here); $('search').value = ''; return choose(); }
  if (m === 'tags') return tagView(f);
  if (m === 'qs' && await doubtSheet(f)) return;
  if (m === 'parts') await partSheet(f);
  if (m === 'arch') { await db.put('folders', { ...f, arch: f.arch ? 0 : 1 }); if (!f.arch && here === f.id) here = null; hey(f.arch ? `${f.name} vuelve a estar a la vista.` : `${f.name} está archivada. La tienes abajo a la izquierda, en «Archivadas».`, f.arch ? 'unarch' : 'arch', 6000); }
  if (m === 'edit') {
    const r = await sheet({ title: 'Asignatura', body: [field('Nombre', 'name', f.name), colors(f.color), artPick(f.art)], ok: 'Guardar' });
    if (r) await db.put('folders', withArt({ ...f, name: r.name.trim() || f.name, color: r.color }, r.art));
  } else if (m === 'del') {
    const inside = books.filter(b => b.folderId === f.id);
    const n = inside.length, names = inside.slice(0, 6).map(b => el('li', { textContent: b.name }));
    if (n > 6) names.push(el('li', { textContent: `y ${n - 6} más` }));
    const r = await sheet({
      art: true, wink: 'bin', title: n ? `¡Atención! ${f.name} no está vacía` : `¿Eliminar ${f.name}?`,
      text: n ? `Si la eliminas, ${n === 1 ? 'irá también a la papelera este cuaderno' : `irán también a la papelera estos ${n} cuadernos`}. Podrás recuperarlos durante 30 días.` : `No tiene ningún cuaderno dentro.`,
      body: F.graded(f) ? [...(n ? [el('ul', {}, ...names)] : []), el('p', { textContent: 'Su nota seguirá en las notas de la carrera.' })] : n ? [el('ul', {}, ...names)] : [], ok: n ? 'Eliminar todo' : 'Eliminar', danger: true
    });
    if (r) await db.write([F.graded(f) ? ['put', 'folders', { ...f, only: 1, noted: Date.now() }] : n ? ['put', 'folders', { ...f, trash: Date.now() }] : ['del', 'folders', f.id], ...bin(inside)]);
  }
  await home();
}
$('new-nb').onclick = safe(async () => {
  await loadTpls(); const color = subject(here)?.color || COVERS[0];
  const papers = choice('Papel', 'paper', papersWith(D.PAPERS), pref('paper', 'rayado')), turn = choice('Hoja', 'turn', [['v', 'Vertical'], ['h', 'Horizontal'], ['inf', 'Pizarra sin límite']], 'v');
  turn.onchange = e => { // en la pizarra solo caben los papeles que se repiten en todas direcciones
    const inf = e.target.value === 'inf', all = [...papers.querySelectorAll('input')], fits = i => !inf || BOARD.some(b => b[0] === i.value);
    for (const i of all) i.parentNode.hidden = !fits(i); if (!fits(all.find(i => i.checked))) all.find(i => i.value === 'puntos').checked = true;
  };
  const r = await sheet({ title: 'Nuevo cuaderno', body: [field('Nombre', 'name', '', 'name'), folderPick(here), turn, papers, choice('Color del papel', 'tint', D.TINTS, pref('tint', '')), colors(color)], ok: 'Crear' });
  if (!r) return;
  const inf = r.turn === 'inf', tp = !inf && tpls.find(t => 'tpl:' + t.id === r.paper); if (tp) r.paper = tp.paper; else if (!inf) setPref('paper', r.paper); setPref('tint', r.tint);
  const now = Date.now(), id = db.uid(), p = { ...blank(id, r.paper, ...(r.turn === 'h' ? [...D.A4].reverse() : D.A4)), ...(r.tint ? { tint: r.tint } : {}), ...(inf ? { inf: 1 } : {}), ...(tp ? fromTpl(tp) : {}) };
  await db.write([['put', 'notebooks', { ...(inf ? { board: 1 } : {}), id, folderId: r.folderId, ...(r.part ? { part: r.part } : {}), name: r.name.trim() || 'Cuaderno', color: r.color, ...firstCover(), paper: r.paper, pageIds: [p.id], created: now, updated: now }], ['put', 'pages', p]]);
  await openBook(id); const line = cfg.winks && G.named(r.name); if (line) toast(line, 4000, false);
});
// La portada con la que nace un cuaderno, según Ajustes.
const firstCover = () => { const one = l => l[Math.floor(Math.random() * l.length)][0]; return cfg.newCover === 'film' ? { cover: { film: one(FILMS) } } : cfg.newCover === 'art' ? { cover: { art: one(PINS) } } : {}; };
const blank = (nb, paper, w = D.A4[0], h = D.A4[1]) => ({ id: db.uid(), nb, w, h, paper, items: [] });
async function bookMenu(b) {
  let m = await menu(b.name, [['edit', `Cambiar nombre, ${partsOf(subject(b.folderId)).length ? 'apartado' : 'asignatura'} o color`], ['cover', 'Personalizar portada'], ['star', b.star ? 'Quitar de favoritos' : 'Añadir a favoritos'], ['dup', 'Duplicar'], ...(b.board ? [] : [b.pageIds.length > 1 ? ['mix', 'Juntar o dividir'] : ['join', 'Juntar con otro']]), ['pdf', 'Exportar'], ['send', 'Enviar a otro dispositivo'], ['old', 'Versiones anteriores'], ['many', 'Seleccionar varios'], ['del', 'Eliminar cuaderno']]);
  if (m === 'send') return sendBooks([b]);
  if (m === 'mix') m = await menu(b.name, [['join', 'Juntar con otro cuaderno'], ['cut', 'Separar páginas en otro cuaderno']]);
  if (m === 'join') { const id = await bookPick('Añadir al final', [b.id, ...books.filter(x => x.board).map(x => x.id)]), x = books.find(x => x.id === id); if (!x || !await joinBooks([b, x])) return; }
  if (m === 'cut') { await openBook(b.id); picked = new Set(); pickAs = 'cut'; return overview(); }
  if (m === 'pdf') return exportSheet(b);
  if (m === 'cover') await coverSheet(b);
  if (m === 'old') await oldSheet(b);
  if (m === 'star') await db.put('notebooks', { ...b, star: !b.star });
  if (m === 'dup') await dupBook(b);
  if (m === 'many') return choose(b.id);
  if (m === 'edit') {
    const r = await sheet({ title: 'Cuaderno', body: [field('Nombre', 'name', b.name), folderPick(b.folderId, b.part), colors(b.color)], ok: 'Guardar' });
    if (r) await db.put('notebooks', { ...withPart(b, r.part), name: r.name.trim() || b.name, folderId: r.folderId, color: r.color, updated: Date.now() });
  } else if (m === 'del' && await sheet({ title: `¿Eliminar ${b.name}?`, art: true, wink: 'bin', text: 'Irá a la papelera. Podrás recuperarlo durante 30 días.', ok: 'Eliminar', danger: true })) await db.write(bin([b]));
  await home(); if (openOld) { const id = openOld; openOld = null; await openBook(id); }
}
// Versiones anteriores: cómo estaba el cuaderno antes de cada rato de escritura.
const dayOf = t => new Date(t).toLocaleString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
async function oldSheet(b) {
  const list = (await db.versionsOf(b.id)).filter(k => k[1] !== b.updated); if (!list.length) return toast('Este cuaderno aún no tiene versiones anteriores. Se guardan solas cada vez que escribes en él.');
  const m = await menu('Versiones anteriores', list.map((k, i) => ['v' + i, `${dayOf(k[1])} · ${plural(k[2], 'página', 'páginas')}`, '', null, cfg.winks && G.chapter(k[1], list.length - i)]), 'old', 'clock'), id = m && list[m.slice(1)]; if (!id) return;
  const how = await menu(`Cómo estaba el ${dayOf(id[1])}`, [['copy', 'Abrirla como un cuaderno aparte'], ['back', 'Volver a esta versión']]); if (how) await useOld(b, id, how);
}
async function useOld(b, id, how) {
  const v = await db.version(id), now = Date.now(); if (!v) return;
  if (how === 'copy') {
    const nid = db.uid(), ps = v.pages.map(p => ({ ...p, id: db.uid(), nb: nid }));
    await db.write([['put', 'notebooks', { ...withPart(v.nb, b.part), folderId: b.folderId, id: nid, name: `${b.name} (versión anterior)`, star: false, audio: [], pageIds: ps.map(p => p.id), created: now, updated: now }], ...ps.map(p => ['put', 'pages', p])]);
    return openOld = nid;
  }
  // Antes de volver atrás se guarda lo de ahora, para poder arrepentirse; las páginas que sobran van a la papelera.
  const cur = (await db.pagesOf(b.id)).filter(p => b.pageIds.includes(p.id)), stay = new Set(v.pages.map(p => p.id)), by = new Map(cur.map(p => [p.id, p]));
  await db.keepVersion(b, b.pageIds.map(i => by.get(i)).filter(Boolean));
  await db.write([['put', 'notebooks', { ...b, pageIds: v.pages.map(p => p.id), updated: now }], ...v.pages.map(p => ['put', 'pages', p]), ...cur.filter(p => !stay.has(p.id)).map(p => ['put', 'pages', { ...p, trash: now, at: b.pageIds.indexOf(p.id) }])]);
  G.award('delorean'); hey('Hecho. Lo que había también queda en «Versiones anteriores».', 'oldBack', 6000);
}
let openOld = null;
// Exportar: todas las páginas, la que se está viendo, las marcadas o las que se elijan; en PDF o como imágenes.
const FORMATS = [['pdf', 'PDF'], ['img', 'Imagen']];
// El fondo solo se pregunta si alguna página tiene papel o color. `askBack` es para lo que no pregunta nada más.
const backPick = ps => ps.some(D.hasPaper) ? [choice('Fondo', 'back', [['liso', 'Liso'], ['app', 'Como en la app']], 'liso')] : [];
async function askBack(title, ps) { const body = backPick(ps); return body.length ? sheet({ title, body, ok: 'Seguir' }) : {}; }
// Las páginas que salen: todas menos la que se añadió sola y sigue vacía.
const pagesOut = (b, ps, now) => { const by = new Map(ps.map(p => [p.id, p])); return b.pageIds.filter(i => by.has(i) && (i === now || !by.get(i).auto || by.get(i).items.length)); };
async function exportSheet(b, now) {
  const ps = await db.pagesOf(b.id), by = new Map(ps.map(p => [p.id, p])), all = pagesOut(b, ps, now), star = all.filter(i => by.get(i).star);
  const opts = [['all', `Todas (${all.length})`], ...(now ? [['now', `Solo la ${all.indexOf(now) + 1}`]] : []), ...(star.length ? [['star', `Las marcadas (${star.length})`]] : []), ['some', 'Elegir páginas']];
  const r = await sheet({ title: 'Exportar', body: [choice('Formato', 'as', FORMATS, 'pdf'), ...(all.length > 1 ? [choice('Páginas', 'which', opts, 'all')] : []), ...backPick(all.map(i => by.get(i)))], ok: 'Seguir' });
  if (!r) return;
  if (r.which === 'some') { if (nb?.id !== b.id) await openBook(b.id); picked = new Set(); pickAs = r.as; pickBack = r.back; return overview(); }
  await doExport(b, r.which === 'now' ? [now] : r.which === 'star' ? star : all, r.as, r.back);
}
const doExport = async (b, ids, as, back) => handOver(await render(b, ids, as, back), as);
async function render(b, ids, as, back, name = fileName(b.name)) {
  const files = [], line = W('load');
  if (as === 'pdf') {
    toast('Preparando el PDF…', 0, false, line);
    files.push(new File([await F.exportPdf({ ...b, pageIds: ids }, (i, n) => toast(`Preparando el PDF: página ${i} de ${n}`, 0, false, line), p => cfg.num ? numberOf(p, b.pageIds.indexOf(p.id)) : '', cfg.num, back === 'app')], name + '.pdf', { type: 'application/pdf' }));
  } else for (const [n, id] of ids.entries()) {
    toast(ids.length > 1 ? `Preparando la imagen ${n + 1} de ${ids.length}` : 'Preparando la imagen…', 0, false, line);
    const p = await db.get('pages', id); if (p) files.push(new File([await pageImage(p, numberOf(p, b.pageIds.indexOf(id)), back === 'app')], b.board ? name + '.png' : `${name} - página ${b.pageIds.indexOf(id) + 1}.png`, { type: 'image/png' }));
  }
  return files;
}
async function handOver(files, as) {
  $('toast').hidden = true;
  const sent = await offer(files, DESK ? 'Elige dónde guardarlo.' : as === 'pdf' ? `Elige «Guardar en Archivos» para dejarlo en el ${DEV} o en iCloud Drive.` : 'Puedes guardarlo en Fotos o enviarlo.', 'export');
  if (sent) { G.award('paquete'); praise(); } return sent;
}
$('add-pdf').onclick = () => $('f-pdf').click();
const take = inp => { const f = [...inp.files]; inp.value = ''; return f; };
const isPdf = f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf';
$('f-pdf').onchange = safe(() => { const files = take($('f-pdf')); return addPdfs(files); });
// Cada PDF pasa a ser un cuaderno. Si es uno solo, se abre. Sin ninguna asignatura todavía, se crea «PDF».
async function addPdfs(files) {
  if (!files.length) return;
  let to = subject(here) ? here : '', part = '';
  if (to ? partsOf(subject(to)).length : folders.length) { const r = await sheet({ title: to ? '¿En qué apartado lo guardo?' : '¿En qué asignatura lo guardo?', body: [folderPick(to)], ok: 'Añadir' }); if (!r) return; to = r.folderId; part = r.part; }
  const errs = [], done = [];
  for (const f of files) {
    hey(`Añadiendo ${f.name}…`, 'load', 0);
    try {
      const own = to ? subject(to) : { id: db.uid(), name: 'PDF', color: COVERS[0], created: Date.now() }, n = await F.importPdf(f, own.id, own.color, part); done.push(n);
      if (!to) { await db.put('folders', own); folders.push(own); to = own.id; }
    } catch (e) { console.error(e); errs.push(`${f.name}: ${e.message}`); }
  }
  errs.length ? toast(errs.join(' '), 9000, true) : hey(files.length > 1 ? 'PDF añadidos' : 'PDF añadido', 'pdf');
  await home(); if (files.length === 1 && done.length) await openBook(done[0].id);
}
const settle = async () => { await flush(); await side?.f.contentWindow?.apFlush?.(); };
const backup = async () => {
  await settle();
  hey('Preparando la copia…', 'load', 0);
  const at = Date.now(), blob = await F.makeBackup();
  $('toast').hidden = true;
  if (await offer([new File([blob], `appuntes-${today()}.apuntes`, { type: blob.type })], `Guárdala fuera de la app, por ejemplo en iCloud Drive. Así podrás recuperarla si pierdes el ${DEV} o borras la app.`)) { setPref('backup', at); drawHome(); if (cfg.winks) G.alertMark(); hey('Copia de seguridad hecha.', 'saved'); G.award('hoguera'); praise(); }
};
$('do-backup').onclick = safe(backup);
$('f-bak').onchange = safe(() => openFiles(take($('f-bak'))));
// Copias y envíos, vengan del selector, arrastrados a la ventana o abiertos con doble clic: de uno en uno y sin quitar de en medio otra ventana.
let turn = Promise.resolve();
const openFiles = files => turn = turn.then(async () => { const free = async () => { while ($('sheet').open) await new Promise(ok => setTimeout(ok, 200)); }, pdfs = files.filter(isPdf); if (pdfs.length) { await free(); await settle(); await addPdfs(pdfs).catch(fail); } for (const f of files) {
  if (isPdf(f)) continue; while ($('sheet').open) await new Promise(ok => setTimeout(ok, 200)); await openFile(f).catch(fail); } });
async function openFile(f) {
  await settle(); const b = await F.readBackup(f); if (b.pass) return receive(b); const n = b.m.notebooks.length;
  const r = await sheet({ title: 'Recuperar copia', text: `Es del ${new Date(b.m.made).toLocaleDateString('es-ES')} y tiene ${n} ${n === 1 ? 'cuaderno' : 'cuadernos'}. No se borrará nada de lo que tienes: si un cuaderno ha cambiado, la versión de la copia se añade aparte.`, ok: 'Recuperar' });
  if (!r) return;
  hey('Recuperando…', 'load', 0);
  const x = await F.restoreBackup(b);
  if (x.fresh) { setPref('backup', b.m.made); await sheet({ title: 'Copia recuperada', text: `Ya tienes aquí ${plural(x.added, 'cuaderno', 'cuadernos')} y tus ajustes.`, ok: null, cancel: 'Seguir' }); return location.reload(); }
  toast(`Recuperados: ${x.added}. Añadidos aparte: ${x.copies}. Sin cambios: ${x.same}.`, 8000);
  await home();
}

// ---- Pasar cuadernos entre el iPad, el iPhone y el ordenador ----
// iOS no deja que una web instalada reciba archivos de «Compartir» ni que se abran con ella: se eligen desde «Recibir».
const pickFile = () => $('f-bak').click();
// Sin lista van todos, y el mismo archivo vale para cualquier dispositivo: no hay que elegir a cuál ni recordar qué tiene cada uno. Con lista van esos (un cuaderno, varios o la asignatura `name`).
async function sendBooks(list, name) {
  await settle(); const now = list || books; if (!now.length && (list || !extras())) return false;
  hey('Preparando el envío…', 'load', 0); const blob = await F.makePass(now, !list); $('toast').hidden = true;
  const d = new Date(), what = list && (name || now.length === 1 && now[0].name), safeName = what ? ' ' + what.replace(/[\\/:*?"<>|\n]+/g, ' ').trim().slice(0, 40) : '', file = `APPuntes${safeName} ${today()} ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}.apuntes`;
  return !!await offer([new File([blob], file, { type: blob.type })], `Guárdalo en iCloud Drive${DESK ? '' : ', o mándalo por AirDrop si es un iPad o un iPhone'}. Después, en el otro dispositivo, abre APPuntes y toca «Recibir».`, '', `Enviar ${what || (now.length ? plural(now.length, 'cuaderno', 'cuadernos') : 'el calendario y las notas')}`);
}
$('send').onclick = safe(() => sendBooks());
async function receive(b) {
  const sender = b.m.from && b.m.from !== DEV ? 'el ' + b.m.from : 'el otro dispositivo', At = b.m.from && b.m.from !== DEV ? 'En ' + sender : 'En el otro dispositivo';
  if (nb && !await leaveBook()) return;
  const ask = await F.askPass(b), back = new Set(), names = l => el('ul', {}, ...l.slice(0, 8).map(x => el('li', { textContent: x.name })), ...(l.length > 8 ? [el('li', { textContent: `y ${l.length - 8} más` })] : []));
  if (ask.back.length && await sheet({ title: ask.back.length > 1 ? 'Estos cuadernos los eliminaste aquí' : 'Este cuaderno lo eliminaste aquí', text: `Vienen en el envío. ¿Quieres ${ask.back.length > 1 ? 'recuperarlos' : 'recuperarlo'}?`, body: [names(ask.back)], ok: 'Recuperar', cancel: 'No' })) for (const n of ask.back) back.add(n.id);
  const l = await F.applyPass(b, back, (i, n) => hey(`Actualizando: ${i} de ${n}`, 'load', 0)); $('toast').hidden = true; await home();
  const how = { new: 'nuevo', upd: 'actualizado', same: 'ya estaba al día', bin: 'sigue eliminado' }, news = l.filter(x => x.news).length;
  await sheet({ title: l.some(x => x.how === 'new' || x.how === 'upd') ? 'Todo al día' : 'Ya lo tenías todo', text: news ? `Aquí tienes cosas que aún no están en ${sender}. Para pasarlas, envíalas de vuelta.` : '', body: [el('ul', {}, ...l.sort((a, b) => (a.how === 'same') - (b.how === 'same')).slice(0, 12).map(x => el('li', { textContent: `${x.name}: ${how[x.how]}` })), ...(l.length > 12 ? [el('li', { textContent: `y ${l.length - 12} más` })] : []))], ok: null, cancel: 'Entendido' });
  if (ask.gone.length) {
    const g = ask.gone, r = await sheet({ title: `${At} eliminaste ${plural(g.length, 'cuaderno', 'cuadernos')}`, text: `¿${g.length > 1 ? 'Los' : 'Lo'} elimino también aquí? ${g.length > 1 ? 'Irían' : 'Iría'} a la papelera, 30 días.`, body: [names(g)], ok: 'Eliminar', cancel: 'Conservar', danger: true });
    await F.answerGone(g, !!r); await home();
  }
}

// ---- Editor ----
let nb = null, views = [], S = 1, past = [], future = [], sel = null, edit = null, draw = null, io = null;
let tool = 'pen', fingers = !READER && pref('fingers', false), wholeErase = pref('whole', true), onlyHl = pref('onlyhl', false), smooth = 50;
const SMOOTH = [20, 50, 70, 100];
// Con botones solo valen sus cuatro valores; con la barra deslizante, cualquiera.
function fitSmooth() { const v = Math.max(0, Math.min(100, +pref('smooth2', 50) || 0)); smooth = cfg.slide ? v : SMOOTH.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a); }
fitSmooth();
const BOARD = D.PAPERS.filter(p => ['liso', 'cuadricula', 'puntos'].includes(p[0]));
let two = pref('two', false), touched = null; // touched: última página usada, para saber cuál de las dos que se ven es la actual
const size = { pen: 1.6, hl: 14, er: 8, text: PHONE ? 22 : 16, ...pref('size', {}) }, color = { pen: INKS[0], hl: MARKS[0], text: INKS[0], ...pref('color', {}) };
const SIZES = { pen: [.9, 1.6, 2.1, 2.8, 5, 8], hl: [8, 14, 22, 32], er: [4, 8, 18], text: [12, 16, 22, 32], tab: [.9, 1.6, 2.1, 2.8, 5, 8] };
const SPAN = { pen: [.5, 12], hl: [4, 40], er: [2, 40], tab: [.5, 12] }; // con barra deslizante, del más fino al más grueso
const DOTS = [5, 9, 12, 16, 21, 26]; // el punto de cada grosor en la barra
// Al volver a los botones, cada herramienta se queda con el más parecido.
function fitSizes() { const was = JSON.stringify(size); if (cfg.slide2) return; for (const k in SPAN) if (size[k]) size[k] = SIZES[k].reduce((a, b) => Math.abs(b - size[k]) < Math.abs(a - size[k]) ? b : a); if (JSON.stringify(size) !== was) setPref('size', size); }
let style = pref('style', 'pluma');
const STYLES = [['pluma', 'Trazo con presión'], ['boli', 'Trazo uniforme'], ['raya', 'Trazo discontinuo'], ['fuente', 'Pluma'], ['grafito', 'Lápiz'], ['pincel', 'Pincel']];
const inkOf = (c, w) => ({ t: 's', c, w: r2(w * (D.NIB[style] || 1)), ...(D.NIB[style] ? { k: style } : style === 'pluma' ? {} : { u: 1, ...(style === 'raya' ? { d: 1 } : {}) }) });
const TOOLS = [['pen', 'Bolígrafo'], ['hl', 'Subrayador'], ['er', 'Goma'], ['text', 'Texto con teclado'], ['lasso', 'Lazo para seleccionar'], ['laser', 'Puntero láser']];
// Paleta: los últimos colores usados. Uno nuevo ocupa el sitio del que lleva más tiempo sin usarse; los demás no se mueven.
// Los colores de serie solo rellenan los huecos mientras no haya bastantes usados.
let pal = pref('pal', null);
const palette = k => k === 'hl' ? 'hl' : 'ink', fresh = () => ({ ink: INKS.map((c, i) => ({ c, t: -i })), hl: MARKS.map((c, i) => ({ c, t: -i })) });
function useColor(k, c, t = Date.now()) {
  const l = (pal ??= fresh())[palette(k)], e = l.find(x => x.c === c);
  if (e) e.t = t; else l[l.reduce((m, x, i) => x.t < l[m].t ? i : m, 0)] = { c, t };
  setPref('pal', pal);
}
// En la barra salen los recientes o una paleta fija, a elegir en «Colores»; una elección para escribir y otra para subrayar.
let myPals = pref('palettes', []);
const palettes = () => [...myPals, ...PALETTES], barPal = k => palettes().find(p => p.id === pref('bar', {})[palette(k)]);
const setBar = (k, id) => setPref('bar', { ...pref('bar', {}), [palette(k)]: id });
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
  past = []; future = []; sel = edit = draw = touched = null; two = !PHONE && !nb.board && pref('two', false); if (READER && !FRAME) { noting = fingers = false; tool = 'pen'; ed.classList.remove('noting'); }
  $('editor').classList.toggle('board', !!nb.board); $('pages').classList.toggle('board', !!nb.board);
  const look = nb.board && trim(by); base = { b: nb, ps: nb.pageIds.map(i => by.get(i)) }; snapAt = Date.now(); if (!FRAME) setPref('last', id);
  $('home').hidden = true; $('editor').hidden = false; $('editor').classList.remove('bare'); document.body.classList.remove('clear');
  $('nb-name').textContent = nb.name; $('status').textContent = ''; $('status').className = '';
  io?.disconnect();
  views = nb.pageIds.map(i => mk(by.get(i)));
  $('pages').replaceChildren(...views.map(v => v.el), addBtn);
  S = fit(); layout(); $('scroll').scrollTo(0, 0); if (look) openBoard(look);
  const go = !look && views[page ?? (cfg.resume && pref('pos', {})[id] || 0)]; if (go && go !== views[0]) go.el.scrollIntoView({ block: 'start' });
  watch(); drawTools(); counter(); stayAwake();
  if (!FRAME) { if (!tabs.includes(id)) tabs = [...tabs, id].slice(-8); await drawTabs(); }
}
// Solo están pintadas las páginas que se ven y las de al lado.
function watch() {
  io?.disconnect(); const by = new Map(views.map(v => [v.el, v]));
  io = new IntersectionObserver(es => { for (const e of es) { const v = by.get(e.target) || views.find(x => x.el === e.target); if (!v || !views.includes(v)) continue; v.on = e.isIntersecting; v.on ? paint(v) : unpaint(v); } }, { root: $('scroll'), rootMargin: cfg.eco ? '12% 0px' : '60% 0px' });
  for (const v of views) io.observe(v.el);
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
  const [fs, bs] = await Promise.all([db.all('folders'), db.all('notebooks')]), hid = new Set(fs.filter(f => f.arch).map(f => f.id)), list = bs.filter(b => !b.trash && !hid.has(b.folderId) && !skip.includes(b.id)).sort((a, b) => b.updated - a.updated);
  if (!list.length) { toast('No tienes ningún otro cuaderno.'); return null; }
  const name = new Map(fs.map(f => [f.id, f.name]));
  return menu(title, list.map(b => [b.id, `${b.name} · ${name.get(b.folderId) || ''}${b.part ? `, ${b.part}` : ''}`]), '', 'book');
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
  G.award('grindhouse'); side = { id, f }; $('split').setAttribute('aria-pressed', true);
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
if (FRAME) { window.apClose = closeBook; window.apFlush = flush; $('close-side').hidden = false; $('close-side').onclick = () => parent.apCloseSide(); }

// Pantalla encendida mientras hay un cuaderno abierto, si está activado en Ajustes.
let lock = null;
function stayAwake() {
  const want = cfg.awake && !cfg.eco && nb && !document.hidden;
  if (want && !lock) navigator.wakeLock?.request('screen').then(l => { lock = l; l.onrelease = () => { lock = null; }; if (!nb) l.release(); }).catch(() => {});
  if (!want && lock) lock.release().catch(() => {});
}
const addBtn = el('button', { id: 'add-page', onclick: safe(() => addPage(views.length)) }, ...lab('plus', 'Añadir página'));
const mk = page => ({ page, el: el('div', { className: 'page' }), on: false, tick: 0 });
// Ancho de la columna izquierda y de la derecha cuando se ven dos páginas.
const cols = () => { const m = k => Math.max(0, ...views.filter((_, i) => i % 2 === k).map(v => v.page.w)), a = m(0); return [a, m(1) || a]; };
const fit = () => nb?.board ? 1 : Math.min(1.7, ($('scroll').clientWidth - 2 * PAD) / Math.max(two ? cols()[0] + cols()[1] : Math.max(...views.map(v => v.page.w)), 100));
// Los PDF añadidos no llevan número: suelen traer el suyo.
const numberOf = (p, i) => p.inf || p.pdf && !p.tpl ? '' : i + 1;
let fitS = 0, wide = 0; // ajuste y ancho de la última vez, para saber si al girar hay que volver a ajustar
// Medidas enteras en pantalla: así los píxeles del lienzo caen justo sobre los del iPad.
function layout() { for (const v of views) { v.el.style.width = Math.round(v.page.w * S) + 'px'; v.el.style.height = Math.round(v.page.h * S) + 'px'; }
  $('pages').classList.toggle('two', two); $('two').setAttribute('aria-pressed', two);
  $('pages').style.gridTemplateColumns = two ? cols().map(w => Math.round(w * S) + 'px').join(' ') : '';
  $('pages').dataset.num = nb.board ? '' : cfg.num; $('pages').style.setProperty('--s', S); views.forEach((v, i) => { v.el.dataset.n = numberOf(v.page, i); });
  if (nb.board) views[0].el.style.cssText += paperCss(views[0].page);
  addBtn.classList.toggle('alone', views.length % 2 === 0); fitS = fit(); wide = sc.clientWidth;
}
// La página entera se pinta con la definición de la pantalla mientras quepa en memoria.
// Con más zoom queda de fondo una versión más ligera y encima va un recorte nítido de lo que se ve.
// Píxeles por punto: con el ahorro de batería se pintan bastantes menos.
const dots = () => Math.min(devicePixelRatio || 1, cfg.eco ? 1.5 : 9);
const full = () => S * dots();
const res = p => p.inf ? Math.min(full(), Math.sqrt(6e6 / (p.w * p.h))) : full() ** 2 * p.w * p.h <= 7e6 ? full() : Math.sqrt(3e6 / (p.w * p.h));
function dropHd(v) { v.hdTick = (v.hdTick || 0) + 1; v.job?.cancel?.(); v.job = null; if (v.hd) { for (const c of [v.hd.bg, v.hd.ink]) c.width = 0; v.hd.el.remove(); v.hd = null; } }
let hdT; const hdSoon = () => { clearTimeout(hdT); hdT = setTimeout(() => { if (draw || pinch) return hdSoon(); for (const v of views) if (v.on) sharpen(v).catch(fail); }, cfg.eco ? 260 : 110); };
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
  else if (!v.page.inf) { const g = hd.bg.getContext('2d'); aim(g, hd); D.drawPaper(g, v.page, cfg.num); }
  if (v.page.under) await under(hd.bg, hd, v.page);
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
// Lo que va debajo de lo escrito: una hoja escaneada o una plantilla.
async function under(cv, where, page) { const pics = await D.loadImages(page.under), g = cv.getContext('2d'); aim(g, where); D.drawItems(g, page.under, pics); }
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
  v.tick++; v.bgK = 0; D.forget(v.page.items);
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
  else { const x = c.getContext('2d'); x.scale(k, k); D.drawPaper(x, v.page, cfg.num); }
  if (v.page.under) await under(c, { k }, v.page);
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
// Antes del primer cambio de cada rato se guarda una versión del cuaderno, y luego otra cada 15 minutos.
let base = null, snapAt = 0;
function snap() {
  const now = Date.now(); let s = base; if (!s && now - snapAt > 9e5) s = { b: nb, ps: views.map(v => v.page) };
  if (s) { base = null; snapAt = now; db.keepVersion(s.b, s.ps).catch(console.error); }
}
const dirty = new Map(); let undos = 0, saving = null, retry, saveT;
function save(v) { dirty.set('p' + v.page.id, ['put', 'pages', v.page]); saveNb(); }
function saveNb() { nb = { ...nb, updated: Date.now() }; dirty.set('n' + nb.id, ['put', 'notebooks', nb]); clearTimeout(saveT); saveT = setTimeout(flush, cfg.eco ? 1000 : 350); }
function flush() {
  return saving ??= (async () => {
    clearTimeout(retry); clearTimeout(saveT);
    while (dirty.size) {
      const batch = new Map(dirty); dirty.clear();
      $('status').textContent = 'Guardando…'; $('status').className = 'busy';
      try { await db.write([...batch.values()]); $('status').textContent = 'Guardado'; $('status').className = ''; if (nb) snap(); }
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
  G.wrote(); undos = 0; past.push({ id: v.page.id, a: before, b: v.page.items }); if (past.length > 200) past.shift();
  future = []; save(v); hist(); if (v.page.items.length > before.length) grow(v);
}
// Página nueva automática: al escribir en la parte de abajo de la última.
function grow(v) {
  if (!cfg.auto || tool === 'er' || nb.board || v !== views.at(-1) || D.itemBox(v.page.items.at(-1))[3] < v.page.h * .75) return;
  const n = mk({ ...next(v.page), auto: 1 }); views.push(n); addBtn.before(n.el); nb.pageIds = views.map(x => x.page.id); layout(); io.observe(n.el); save(n); counter();
}
// Una página en blanco como otra: mismo tamaño, papel y plantilla. Detrás de un PDF, el papel de la última página propia o el de los cuadernos nuevos.
const ownPaper = () => { const o = views.findLast(v => !v.page.pdf && !v.page.under)?.page, k = pref('paper', 'rayado'); return o ? { paper: o.paper, tint: o.tint } : { paper: D.PAPERS.some(x => x[0] === k) ? k : 'rayado' }; };
const next = (p, { paper, tint } = p.pdf && !p.tpl ? ownPaper() : p) => ({ ...blank(nb.id, paper, p.w, p.h), ...(tint ? { tint } : {}), ...(p.tpl ? { tpl: p.tpl, ...(p.pdf ? { pdf: p.pdf } : {}), ...(p.under ? { under: p.under } : {}) } : {}) });
function hist() { if (FRAME) return parent.ap.hist(); const [p, f] = target().steps(); $('undo').disabled = !p; $('redo').disabled = !f; }
function step(from, to, key) {
  if (draw) return; // a mitad de un trazo no se deshace nada
  endEdit(); unselect();
  const h = from.pop(), v = h && view(h.id);
  if (!v) return hist();
  to.push(h); undos = key === 'a' ? undos + 1 : 0; if (undos >= 20) G.award('bucle');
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
  undo: () => step(past, future, 'a'), redo: () => step(future, past, 'b'), clean: () => { endEdit(); unselect(); }, hold: on => { if (edit) { edit.held = on; if (!on) edit.a.focus({ preventScroll: true }); } }, erased: () => erasedAt,
  table: () => addTable(), note: () => addNote(), images: f => addImages(f), text: t => addText(t), clip: () => pasteClip(), busy: () => !!draw,
  set: o => { ({ tool, style, smooth, wholeErase, onlyHl, pal } = o); Object.assign(size, o.size); Object.assign(color, o.color); },
  bare: on => setBare(on), turnBare: () => bare(), pick: t => pick(t), draw: () => drawTools(), hist: () => hist(), activate: on => activate(on),
  adopt: i => {
    tool = i.hl ? 'hl' : 'pen'; color[tool] = i.c; size[tool] = r2(i.w / (D.NIB[i.k] || 1)); if (!i.hl) { style = D.NIB[i.k] ? i.k : i.d ? 'raya' : i.u ? 'boli' : 'pluma'; setPref('style', style); }
    setPref('color', color); setPref('size', size); useColor(tool, i.c); drawTools(); G.award('ripley'); hey('Color y grosor copiados.', 'style', 2200);
  }
};
window.ap = mine; window.apWrote = db.note; if (FRAME) db.link.tell = ops => parent.apWrote(ops); // el inicio se entera de lo que se escribe en el otro lado
const other = () => side?.f.contentWindow?.ap, target = () => active && other() || mine, sides = () => [mine, other()].filter(Boolean);
function activate(on) {
  if (!side) on = false;
  document.body.classList.toggle('at-side', on); if (active === on) return;
  (active ? other() : mine)?.clean(); active = on; drawTools();
}
const kind = () => { const i = edit?.item || sel?.item; return i?.t === 't' ? 'text' : i?.t === 'g' && tool === 'lasso' ? 'tab' : tool === 'lasso' ? sel?.items && !noteOf(sel.items) ? 'mix' : null : tool === 'laser' ? null : tool; };
function drawTools() {
  barLook();
  if (FRAME) return parent.ap.draw();
  other()?.set({ tool, style, smooth, wholeErase, onlyHl, pal, size, color });
  const T = target();
  const press = (b, on) => { b.setAttribute('aria-pressed', on); b.onpointerdown = e => e.preventDefault(); return b; };
  // Estos botones no se vuelven a crear: puede haber un dedo apoyado en uno.
  if (!$('tool-list').firstChild) $('tool-list').append(...TOOLS.map(([t, label]) => { const b = el('button', { className: 'icon', ariaLabel: label, title: label, innerHTML: `<svg><use href="#i-${t}"/></svg>`, onclick: () => pick(t) }); b.dataset.t = t; return b; }));
  for (const b of $('tool-list').children) { press(b, b.dataset.t === tool); b.hidden = cfg.off.includes(b.dataset.t); }
  const far = cfg.off.includes(tool); $('rest').hidden = !BAR().some(x => cfg.off.includes(x[0])); press($('rest'), far); $('rest').querySelector('use').setAttribute('href', far ? '#i-' + tool : '#i-more');
  const k = T.kind(), it = T.item();
  const setSize = s => { if (k !== 'tab') { size[k] = s; setPref('size', size); } T.restyle({ size: s }); drawTools(); }, had = $('sizes').firstChild;
  if (cfg.slide2 && SPAN[k]) { const b = had?.k === k ? had : sizeSlider(k); if (b !== had) $('sizes').replaceChildren(b); else while (b.nextSibling) b.nextSibling.remove(); b.pick = setSize; b.at(it?.size || size[k] || size.pen); }
  else $('sizes').replaceChildren(...(SIZES[k] || []).map((s, i) => {
    const u = el(k === 'text' ? 'span' : 'u');
    if (k === 'text') { u.textContent = 'A'; u.style.fontSize = 13 + i * 5 + 'px'; } else u.style.width = u.style.height = (SIZES[k].length > 5 ? DOTS[i] : 5 + i * 5) + 'px';
    return press(el('button', { ariaLabel: `Tamaño ${i + 1}`, onclick: () => setSize(s) }, u), s === (it?.size || size[k]));
  }));
  if (k === 'er') { // un solo botón que va cambiando: todo el trazo, solo lo que se toca, o solo el subrayador
    const m = onlyHl ? 2 : wholeErase ? 0 : 1, set = (w, h) => { wholeErase = w; onlyHl = h; setPref('whole', w); setPref('onlyhl', h); };
    $('sizes').append(press(el('button', { textContent: ['Trazo entero', 'Solo la parte', 'Solo marcador'][m], className: 'word', onclick: () => { set(...[[false, false], [false, true], [true, false]][m]); drawTools(); } }), true));
  }
  const list = k && k !== 'er' ? inksOf(k) : [], now = it?.c || color[k];
  const setC = c => { if (k !== 'tab' && k !== 'mix') { color[k] = c; setPref('color', color); } useColor(k, c); T.restyle({ c }); drawTools(); };
  $('colors').classList.toggle('dense', list.length > 7); $('colors').replaceChildren(...list.map(c => { const b = press(el('button', { ariaLabel: 'Color ' + c, onclick: () => setC(c) }), c === now); b.style.setProperty('--c', c); return b; }));
  if (list.length) $('colors').append(press(el('button', { className: 'wheel', ariaLabel: 'Más colores', onclick: safe(async () => { T.hold(true); const c = await colorSheet(now, k); if (c) setC(c); T.hold(false); }) }), !!now && !list.includes(now)));
  const soft = k === 'pen' || k === 'hl'; if (soft && cfg.slide) { if (!$('smooths').querySelector('.slide')) $('smooths').replaceChildren(softSlider()); $('smooths').firstChild.show(); }
  else $('smooths').replaceChildren(...(soft ? SMOOTH : []).map(n => press(el('button', { textContent: n + '%', ariaLabel: `Suavidad ${n} %`, onclick: () => { smooth = n; setPref('smooth2', n); drawTools(); } }), n === smooth)));
  $('styles').replaceChildren(...(k === 'pen' ? [el('button', { className: 'icon', ariaLabel: `${STYLES.find(x => x[0] === style)[1]}. Tocar para cambiar`, innerHTML: `<svg><use href="#i-${style}"/></svg>`, onclick: safe(styleSheet) })]
    : k === 'text' ? [press(el('button', { className: 'icon', textContent: 'N', ariaLabel: 'Negrita', style: 'font-weight:800', onclick: () => { const b = it ? !it.b : !bold; if (!it) bold = b; T.restyle({ b: b ? 1 : 0 }); drawTools(); } }), it ? !!it.b : bold)] : []));
  $('options').hidden = !k;
  hist();
}
let bold = false;
// Barra deslizante para la suavidad y el grosor: se arrastra con el dedo, el lápiz o el ratón. get y put van de 0 a 100; by es el salto.
function slider({ label, get, put, done, text, by, dot }) {
  const ball = dot && el('u'), tag = el('b'), track = el('div', { className: 'track' }, el('i')), box = el('div', { className: 'slide', role: 'slider', tabIndex: 0, ariaLabel: label, ariaValueMin: 0, ariaValueMax: 100 }, ...(ball ? [el('span', {}, ball)] : []), tag, track);
  box.show = () => { const v = get(); tag.textContent = box.ariaValueText = text(); track.style.setProperty('--v', v + '%'); box.ariaValueNow = Math.round(v); if (ball) ball.style.width = ball.style.height = Math.max(2, Math.min(28, dot())) + 'px'; };
  const to = v => { put(Math.max(0, Math.min(100, Math.round(v / by) * by))); box.show(); };
  let id = null; const move = e => { const r = track.getBoundingClientRect(); to(100 * (r.width > r.height ? (e.clientX - r.left) / r.width : (r.bottom - e.clientY) / r.height)); };
  box.onpointerdown = e => { if (id !== null || e.button > 0) return; e.preventDefault(); id = e.pointerId; try { box.setPointerCapture(id); } catch {} move(e); };
  box.onpointermove = e => { if (e.pointerId === id) move(e); };
  box.onpointerup = box.onpointercancel = e => { if (e.pointerId === id) { id = null; done(); } };
  box.onkeydown = e => { const d = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); to(get() + d); done(); } };
  return box;
}
const softSlider = () => slider({ label: 'Suavidad del trazo', by: 5, get: () => smooth, put: v => { smooth = v; }, text: () => smooth + '%', done: () => { setPref('smooth2', smooth); drawTools(); } });
// El grosor crece más deprisa hacia arriba: abajo es donde hace falta afinar. El punto sale al tamaño que tendrá en la página.
function sizeSlider(k) {
  const [a, b] = SPAN[k]; let v = 0;
  const box = slider({ label: 'Grosor', by: 1, get: () => Math.max(0, Math.min(100, 100 * Math.log(v / a) / Math.log(b / a))), put: p => { v = Math.round(a * (b / a) ** (p / 100) * 10) / 10; }, text: () => String(v).replace('.', ','), dot: () => v * S, done: () => box.pick(v) });
  box.k = k; box.at = s => { v = s; box.show(); }; return box;
}
// Tipos de lápiz, cada uno con una muestra de verdad.
async function styleSheet() {
  const was = style, rows = STYLES.map(([id, name]) => {
    const cv = el('canvas', { width: 360, height: 88 }), c = cv.getContext('2d'); style = id;
    const s = inkOf(tone('--text'), 2.6), raw = Array.from({ length: 60 }, (_, i) => [8 + i * 1.75, 22 + 11 * Math.sin(i / 5.2), .5 + .32 * Math.sin(i / 7)]).flat();
    c.scale(3, 2.95); c.translate(0, -7); D.drawStroke(c, { ...s, p: D.nib(s, raw), l: 1 }); const b = el('button', { value: id }, el('span', { textContent: name }), cv); if (id === was) b.setAttribute('aria-current', 'true'); return b;
  });
  style = was; const r = await sheet({ title: 'Tipo de lápiz', ok: null, near: true, cancel: 'Cerrar', body: [el('div', { className: 'list pens' }, ...rows)] });
  if (STYLES.some(x => x[0] === r)) { style = r; setPref('style', r); drawTools(); }
}
// Colores: qué sale en la barra, las paletas (las tuyas primero) y cualquier otro.
const colorDots = (list, now, more = {}) => el('div', { className: 'swatches' }, ...list.map(c => { const b = el('button', { value: c, ariaLabel: 'Color ' + c, ...more }); b.style.setProperty('--c', c); if (c === now) b.setAttribute('aria-current', 'true'); return b; }));
// Los colores que salen en la barra para una herramienta.
const inksOf = k => barPal(k)?.colors || (pal || fresh())[palette(k)].map(x => x.c);
// Letra y color del texto que se está escribiendo. Sale junto al cuadro y no es una ventana, para que no se vaya el teclado. Lo elegido vale también para los textos siguientes.
window.apText = {
  colors: () => inksOf('text'), font: f => { setCfg('textFont', f); target().restyle({ f: f || undefined }); },
  color: c => { color.text = c; setPref('color', color); useColor('text', c); target().restyle({ c }); drawTools(); },
  more: async now => { const T = target(); T.hold(true); const c = await colorSheet(now, 'text'); if (c) P.apText.color(c); T.hold(false); }
};
let look = null; const closeLook = () => { look?.remove(); look = null; };
function textLook(btn) {
  if (look) return closeLook(); const X = P.apText, d = look = el('div', { id: 'look', role: 'group', ariaLabel: 'Letra y color' });
  const stay = e => e.preventDefault(); d.onpointerdown = d.onmousedown = stay; // así el cuadro no pierde el teclado
  const show = () => {
    const i = edit.item, mark = (b, on) => { b.setAttribute('aria-pressed', on); return b; };
    d.replaceChildren(el('div', { className: 'fonts' }, ...D.FONTS.map(([id, name]) => { const b = mark(el('button', { textContent: name, onclick: () => { X.font(id); show(); } }), (i.f || '') === id); b.style.fontFamily = D.family(id); return b; })),
      el('div', { className: 'inks' }, ...X.colors().map(c => { const b = mark(el('button', { ariaLabel: 'Color ' + c, onclick: () => { X.color(c); show(); } }), c === i.c); b.style.setProperty('--c', c); return b; }), el('button', { className: 'wheel', ariaLabel: 'Más colores', onclick: safe(async () => { closeLook(); await X.more(i.c); }) })));
  };
  show(); document.body.append(d);
  // En el iPad el teclado tapa la mitad de abajo: se coloca en lo que queda a la vista.
  const r = btn.getBoundingClientRect(), vv = visualViewport, top = vv?.offsetTop || 0, H = vv?.height || innerHeight, h = d.offsetHeight, w = d.offsetWidth, low = edit.a.getBoundingClientRect().bottom;
  const y = r.top - h - 8 >= top + 8 ? r.top - h - 8 : Math.max(r.bottom, low) + 10;
  d.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px'; d.style.top = Math.max(top + 8, Math.min(top + H - h - 8, y)) + 'px';
}
async function colorSheet(now, kind) {
  const d = $('sheet'), own = el('input', { type: 'color', value: now || '#000000', ariaLabel: 'Elegir otro color', onchange: e => d.close(e.target.value) });
  const inBar = el('select', { ariaLabel: 'En la barra', onchange: e => { setBar(kind, e.target.value); drawTools(); } }, el('option', { value: '', textContent: 'Colores recientes' }), ...palettes().map(p => el('option', { value: p.id, textContent: p.name }))); inBar.value = barPal(kind)?.id || '';
  const r = await sheet({ title: 'Colores', ok: null, near: true, cancel: 'Cerrar', body: [el('label', { className: 'any' }, 'En la barra', inBar),
    el('div', { className: 'pals' }, ...palettes().map(p => el('div', { className: p.colors.length > 6 ? '' : 'half' }, el('p', { className: 'pal' }, el('span', { textContent: p.name }), ...(p.own ? [el('button', { className: 'icon', value: 'edit:' + p.id, ariaLabel: 'Cambiar la paleta ' + p.name, innerHTML: '<svg><use href="#i-pen"/></svg>' })] : [])), colorDots(p.colors, now)))),
    el('label', { className: 'any' }, 'Cualquier otro', own), el('button', { value: 'new' }, ...lab('plus', 'Nueva paleta'))] });
  if (r === 'new') return palSheet(null, kind); if (r?.startsWith('edit:')) return palSheet(myPals.find(p => p.id === r.slice(5)), kind);
  return /^#[0-9a-f]{6}$/i.test(r || '') ? r : null;
}
// Crear o cambiar una paleta: se tocan los colores que se quieren. Una nueva pasa directamente a la barra.
const PAL_MAX = 12;
async function palSheet(p, kind) {
  let list = [...p?.colors || []]; const mine = el('div', { className: 'swatches mine' }), count = el('small');
  const put = c => { if (list.includes(c)) list = list.filter(x => x !== c); else if (list.length < PAL_MAX) list.push(c); show(); };
  const tap = e => { const b = e.target.closest('button'); if (b) put(b.value); }, grids = PALETTES.map(q => { const g = colorDots(q.colors, null, { type: 'button' }); g.onclick = tap; if (q.colors.length < 7) g.classList.add('half'); return g; });
  const show = () => {
    mine.replaceChildren(...colorDots(list, null, { type: 'button' }).children, ...Array.from({ length: PAL_MAX - list.length }, () => el('i'))); count.textContent = `${list.length} de ${PAL_MAX}. Toca un color para añadirlo o quitarlo.`;
    for (const g of grids) for (const b of g.children) b.toggleAttribute('aria-current', list.includes(b.value)); const ok = $('sheet').querySelector('button[value=ok]'); if (ok) ok.disabled = !list.length;
  };
  mine.onclick = tap; const own = el('input', { type: 'color', value: '#3366cc', ariaLabel: 'Añadir otro color', onchange: e => { if (!list.includes(e.target.value)) put(e.target.value); } });
  const wait = sheet({ title: p ? 'Cambiar paleta' : 'Nueva paleta', ok: 'Guardar', body: [field('Nombre', 'name', p?.name || `Mi paleta ${myPals.length + 1}`), mine, count, el('div', { className: 'pals' }, ...grids), el('label', { className: 'any' }, 'Cualquier otro', own), ...(p ? [el('button', { type: 'button', className: 'danger', onclick: () => $('sheet').close('del') }, ...lab('trash', 'Eliminar paleta'))] : [])] });
  show(); const r = await wait; if (!r) return null;
  if (r === 'del') { if (!await sheet({ title: `¿Eliminar «${p.name}»?`, text: 'Lo que ya has escrito con sus colores no cambia.', ok: 'Eliminar', danger: true })) return null; myPals = myPals.filter(x => x.id !== p.id); }
  else { const q = { id: p?.id || db.uid(), name: r.name.trim() || 'Mi paleta', colors: list, own: 1 }; myPals = p ? myPals.map(x => x.id === p.id ? q : x) : [...myPals, q]; if (!p) setBar(kind, q.id); }
  setPref('palettes', myPals); drawTools(); if (!p) hey('Paleta guardada. Ya la tienes en la barra.', 'saved'); return null;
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
function pick(t) { if (FRAME) return parent.ap.pick(t); window.apAsk = null; for (const a of sides()) a.clean(); tool = t; drawTools(); }
function restyle(p) {
  if (edit) { change(edit, p); placeArea(); queueText(); }
  else if (sel?.items) {
    if (!p.c || inking() && formOf(sel.items)) return; // con el lápiz en la mano, el color es para lo siguiente
    const was = sel.v.page.items, map = new Map(sel.items.map(i => [i, ['i', 'q', 'n'].includes(i.t) ? i : { ...i, c: p.c }]));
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
  if (v) touched = v; if (reading()) return;
  if (e.pointerType === 'pen') { // el lápiz manda sobre la palma: ni un zoom ni un trazo del dedo lo dejan sin escribir
    if (draw && (draw.via || draw.type === 'touch')) endDraw(draw.type === 'touch');
    endPinch();
  }
  // El pósit se arrastra por su franja, con el dedo o el lápiz y con cualquier herramienta; si está elegido, con el dedo vale todo él.
  if (v && !draw && !pinch && !sel?.held && !P.apAsk && e.button <= 0 && !(e.pointerType === 'touch' && Date.now() - penAt < 800)) {
    const [x, y] = at(v, e), n = gripAt(v, x, y) || e.pointerType === 'touch' && !fingers && sel?.v === v && noteAt(v, x, y);
    if (e.pointerType === 'touch' && !fingers && sel?.v === v && formOf(sel.items) && ((b, m) => x > b[0] - m && x < b[2] + m && y > b[1] - m && y < b[3] + m)(D.boxOf(sel.items), 8 / S)) { e.preventDefault(); return (sel.b.querySelector('.move') || sel.b).onpointerdown(e); } // una forma elegida se mueve con el dedo
    if (n && (gripAt(v, x, y) || noteOf(sel.items) === n)) { e.preventDefault(); endEdit(); if (noteOf(sel?.items) !== n) selectAny(v, D.noteGroup(v.page.items, n)); return (sel.b.querySelector('.move') || sel.b).onpointerdown(e); }
  }
  if (!v || tool === 'text' || draw || pinch || e.button > 0) return;
  if (e.pointerType === 'touch' && (!fingers || Date.now() - penAt < 800)) return;
  e.preventDefault(); unselect();
  try { sc.setPointerCapture(e.pointerId); } catch {}
  const before = v.page.items; if (tool === 'er') erasedAt = Date.now();
  draw = { id: e.pointerId, v, before, type: e.pointerType };
  if (tool === 'lasso' || tool === 'laser') {
    draw.as = tool; draw.p = []; draw.cv = tool === 'laser' ? el('canvas') : live; draw.ctx = lay(draw.cv, v, false);
  } else if (tool !== 'er') {
    draw.s = tool === 'hl' ? { t: 's', c: color.hl, w: size.hl, p: [], hl: 1 } : { ...inkOf(color.pen, size.pen), p: [] };
    draw.raw = []; draw.ctx = lay(live, v, draw.s.hl);
  }
  feed(e); if (draw?.s) { const d = draw; setTimeout(() => copyStyle(d), 600); }
});
// Lápiz quieto sobre un trazo: se coge su color, su grosor y su tipo.
function copyStyle(d) {
  const [x, y] = d.raw, v = d.v; if (draw !== d) return;
  for (let i = 3; i < d.raw.length; i += 3) if (Math.hypot(d.raw[i] - x, d.raw[i + 1] - y) * S > 6) return;
  const hid = D.covers(v.page.items), i = v.page.items.findLast(i => i.t === 's' && D.touches(i, x, y, 3 / S) && !hid(i, x, y)); if (i) { endDraw(true); P.ap.adopt(i); }
}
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
      const hid = D.covers(items), on = i => can(i) && D.touches(i, ex, ey, r) && !hid(i, ex, ey); // lo tapado por un pósit no se borra
      if (items.some(on)) items = items.flatMap(i => on(i) ? (wholeErase ? [] : D.cut(i, ex, ey, r)) : [i]);
    }
    d.last = [x, y];
    if (items !== was) {
      const left = new Set(items);
      for (const i of was) if (!left.has(i)) { const b = D.bounds(i); area = area ? [Math.min(area[0], b[0]), Math.min(area[1], b[1]), Math.max(area[2], b[2]), Math.max(area[3], b[3])] : b; }
      setItems(d.v, items); soon(d.v, area);
    }
    return;
  }
  if (d.form) { // ya es una forma perfecta: sin levantar el lápiz se ajusta
    const [hx, hy] = d.hold; if (!d.pulled && Math.hypot(x - hx, y - hy) * S < 10) return; d.pulled = true;
    const c = d.form.C[d.grip], m = d.o ? 1e5 : 0, { w: W, h: H } = d.v.page, to = d.from ??= d.form.f === 'l' ? [0, 0] : [c[0] - hx, c[1] - hy];
    d.form = { ...d.form, C: pull(d.form.f, d.form.C, d.grip, [Math.max(-m, Math.min(W + m, x + to[0])), Math.max(0, Math.min(H, y + to[1]))]) }; return;
  }
  if (cfg.shapes && (!d.still || Math.hypot(x - d.still[0], y - d.still[1]) * S > 13)) { d.still = [x, y]; d.stillAt = performance.now(); d.stillN = d.raw.length; d.watch ||= setTimeout(() => holding(d), 280); }
  const p = d.raw, n = p.length, last = e.type === 'pointerup';
  let pr = e.pointerType === 'mouse' ? .5 : e.pressure || (n ? p[n - 1] : .3);
  if (n) { if (Math.hypot(x - p[n - 3], y - p[n - 2]) * S < (last ? .1 : .4)) return; pr = p[n - 1] * .6 + pr * .4; }
  p.push(x, y, pr);
  if (!n) showLive(d);
}
// ---- Formas perfectas ----
// Al dejar quieto el lápiz al final de un trazo, si parece una línea, un rectángulo o un círculo, se convierte en uno.
// Un trazo que acaba lejos de donde empezó no es una letra: se espera menos, porque al acabar una línea larga el lápiz se levanta antes.
const HOLD = 450, rush = ({ raw: r, still: [x, y] }) => Math.hypot(x - r[0], y - r[1]) * S > 90 ? 280 : HOLD;
function holding(d) {
  d.watch = 0; if (draw !== d || d.form) return;
  const left = rush(d) - (performance.now() - d.stillAt); if (left > 5) { d.watch = setTimeout(() => holding(d), left); return; }
  const form = recognise(d.raw.slice(0, Math.max(6, d.stillN + 3)), 36 / S); if (!form) return; // lo que se mueve la mano mientras espera no cuenta
  const n = d.raw.length, x = d.raw[n - 3], y = d.raw[n - 2], pr = D.nib(d.s, d.raw).filter((_, i) => i % 3 === 2), far = c => Math.hypot(c[0] - x, c[1] - y);
  d.own = d.s; d.form = form; d.hold = [x, y]; d.pr = pr.reduce((a, b) => a + b, 0) / pr.length;
  d.grip = form.f === 'l' ? 1 : form.C.reduce((a, c, i) => far(c) < far(form.C[a]) ? i : a, 0); showForm(d);
}
function showForm(d) {
  wipeLive(d); d.s = { ...d.own, p: points(d.form.f, d.form.C, d.pr), l: 1, f: d.form.f }; d.all = D.bounds(d.s);
  for (const c of [d.ctx, d.ctx2]) if (c) D.drawStroke(c, d.s, true);
}
// Si lo elegido es una sola forma que sigue entera, la devuelve.
const formOf = L => { const s = L?.length === 1 && L[0].t === 's' && L[0].f && L[0], p = s?.p, n = p?.length; return s && (s.f === 'l' ? n === 6 : p[0] === p[n - 3] && p[1] === p[n - 2] && (s.f === 'r' ? n === 15 : n > 24 && (n / 3 - 1) % 4 === 0)) ? s : null; };
// Los puntos azules de una forma: los extremos de la línea o las cuatro esquinas.
function mold(handle, h, k) {
  handle.onpointerdown = e => {
    e.preventDefault(); e.stopPropagation(); if (h.held) return; handle.setPointerCapture(e.pointerId);
    const v = h.v, was = v.page.items, C = grips(h.items[0]), { w: W, h: H } = v.page;
    handle.onpointermove = m => {
      if (m.pointerId !== e.pointerId) return;
      const a = h.items[0], to = [Math.max(0, Math.min(W, C[k][0] + (m.clientX - e.clientX) / S)), Math.max(0, Math.min(H, C[k][1] + (m.clientY - e.clientY) / S))], n = { ...a, p: points(a.f, pull(a.f, C, k, to), a.p[2]) };
      setItems(v, v.page.items.map(i => i === a ? n : i)); h.items = [n]; soon(v); placeSel();
    };
    handle.onpointerup = handle.onpointercancel = u => { if (u.pointerId !== e.pointerId) return; handle.onpointermove = handle.onpointerup = handle.onpointercancel = null; commit(v, was); };
  };
}
// Lazo y puntero: se ven mientras se dibujan, pero no son trazos.
function guide(d, x, y) {
  const p = d.p, n = p.length, c = d.ctx; if (n && Math.hypot(x - p[n - 2], y - p[n - 1]) * S < 1) return;
  p.push(x, y); c.save();
  const red = d.as === 'laser'; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = red ? '#ff2d2d' : '#2f6fe0'; c.lineWidth = (red ? 4 : 1.6) / S; if (!red) c.setLineDash([6 / S, 5 / S]);
    c.clearRect(-9, -9, d.v.page.w + 18, d.v.page.h + 18); c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); if (n < 2) c.lineTo(x + .01, y);
    if (red) { c.shadowColor = '#ff2d2d'; c.shadowBlur = 12; } c.stroke(); if (red) { c.shadowBlur = 0; c.strokeStyle = '#fff'; c.lineWidth = 1.4 / S; c.stroke(); }
  c.restore();
}
let guideAt = 0;
function endGuide(d, cancel) {
  const { v, p } = d; guideAt = Date.now();
  if (d.as === 'laser') { G.award('sable'); const cv = d.cv; cv.classList.add('fade'); setTimeout(() => { cv.width = 0; cv.remove(); }, 1500); return; }
  d.ctx.clearRect(-9, -9, v.page.w + 18, v.page.h + 18); if (cancel) return;
  let r = 0; for (let i = 2; i < p.length; i += 2) r = Math.max(r, Math.hypot(p[i] - p[0], p[i + 1] - p[1]));
  if (d.as === 'lasso' && P.apAsk) { // la siguiente vuelta del lazo marca una duda
    const back = P.apAsk; P.apAsk = null; const X = p.filter((_, i) => !(i % 2)), Y = p.filter((_, i) => i % 2), m = r * S < 9 ? [60, 20] : [4, 4], a = Math.max(2, Math.min(...X) - m[0]), b = Math.max(10, Math.min(...Y) - m[1]), was = v.page.items;
    setItems(v, [...was, { t: 'q', x: r2(a), y: r2(b), w: r2(Math.max(24, Math.min(v.page.w - 10, Math.max(...X) + m[0]) - a)), h: r2(Math.max(18, Math.min(v.page.h - 2, Math.max(...Y) + m[1]) - b)) }]); commit(v, was); soon(v); pick(back);
    return hey('Duda marcada. Las verás juntas en los tres puntos de la asignatura.', 'doubt', 4000);
  }
  if (r * S < 9) return tapAtPage(v, p[0], p[1]); // ha sido un toque
  const all = v.page.items, hid = D.covers(all), mid = i => { const [a, b, c, e] = D.itemBox(i); return [(a + c) / 2, (b + e) / 2]; }, in_ = new Set(all.filter(i => D.inLasso(i, p) && !hid(i, ...mid(i))));
  for (const n of all) if (n.t === 'n' && in_.has(n)) for (const i of D.noteGroup(all, n)) in_.add(i);
  const L = all.filter(i => in_.has(i)); if (L.length) selectAny(v, L);
}
// Un toque: levanta o baja una cinta (las de antes de la versión 14); con el lazo, selecciona lo que hay debajo.
function tapAtPage(v, x, y) {
  const k = v.page.items.findLast(i => i.t === 'k' && x > i.x && x < i.x + i.w && y > i.y && y < i.y + i.h);
  if (k && tool !== 'lasso') { setItems(v, v.page.items.map(i => i === k ? { ...k, o: k.o ? 0 : 1 } : i)); save(v); soon(v); return true; }
  if (reading()) return false;
  if (tool !== 'lasso') {
    const q = v.page.items.findLast(i => i.t === 'q' && Math.hypot(x - i.x - i.w, y - i.y) < Math.max(14, 20 / S)); // la interrogación
    const can = !q && inking() && !fingers && Date.now() - penAt > 800, g = can && v.page.items.findLast(i => formOf([i]) && (D.touches(i, x, y, 8 / S) || D.filled(i) && inside(i, x, y)) && !D.covers(v.page.items)(i, x, y)); if (g) { selectAny(v, [g]); return true; } // con el dedo, una forma
    const n = can && noteAt(v, x, y); if (n) { selectAny(v, D.noteGroup(v.page.items, n)); return true; } // con el dedo, un pósit
    if (!q) return false;
    from = null; menu('Duda', [['ok', 'Ya lo entiendo: quitar la marca']]).then(m => { if (m && view(v.page.id) === v) { const was = v.page.items; setItems(v, was.filter(i => i !== q)); commit(v, was); soon(v); } }); return true;
  }
  const i = k || v.page.items.findLast(i => i.t === 'q' && Math.hypot(x - i.x - i.w, y - i.y) < Math.max(14, 20 / S)) || hit(v, x, y) || noteAt(v, x, y) || v.page.items.findLast(i => i.t === 's' && D.touches(i, x, y, 6 / S)) || v.page.items.findLast(i => D.filled(i) && formOf([i]) && inside(i, x, y)); if (i) selectAny(v, i.t === 'n' ? D.noteGroup(v.page.items, i) : [i]);
  return true;
}
// La suavidad va de 0 a 100; el alcance se mide en pantalla, así que con zoom se alisa igual lo que ves. A partir de 70 crece mucho más deprisa.
const reach = () => (18 * (smooth / 100) ** 1.5 + 34 * Math.max(0, (smooth - 70) / 30) ** 1.5) / S;
const pace = () => Math.max(1.5 / S, Math.min(reach() / 3.5, 5 / S)); // separación entre puntos: más daría esquinas
// Solo se borra y se repinta la parte del trazo que ha cambiado: el alisado afecta nada más que al final.
function showLive(d) {
  if (d.form) return showForm(d);
  const r = d.raw, n = r.length, σ = reach(), h = pace(), old = d.s.p, p = d.s.p = D.nib(d.s, D.smoothStroke(r, σ, h));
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
  for (const q of out) if (q.p.length !== s.p.length) delete q.f;
  return out;
}
function wipeLive(d) { if (d.all) { const [a, b, x, y] = d.all; for (const c of [d.ctx, d.ctx2]) c?.clearRect(a - 1, b - 1, x - a + 2, y - b + 2); } }
sc.addEventListener('pointermove', e => {
  if (e.pointerType === 'pen') penAt = Date.now();
  if (draw?.id !== e.pointerId) return;
  const all = e.getCoalescedEvents?.() || [];
  for (const q of all.length ? all : [e]) feed(q);
  if (draw.s) inkSoon(draw);
});
// Con el ahorro de batería el trazo se repinta unas 60 veces por segundo como mucho, en vez de 120.
let inkAt = 0;
function inkSoon(d) {
  const now = performance.now(); if (!cfg.eco || now - inkAt > 15) { inkAt = now; return showLive(d); }
  d.late ??= setTimeout(() => { d.late = null; if (draw === d) { inkAt = performance.now(); showLive(d); } }, 15);
}
function endDraw(cancel) {
  const d = draw; if (!d) return; draw = null;
  if (d.as) return endGuide(d, cancel);
  if (d.s) wipeLive(d);
  if (cancel) { setItems(d.v, d.before); soon(d.v); return; }
  if (d.s) {
    const byHand = s => { s = { ...s, p: D.nib(s, D.smoothStroke(d.raw, reach(), pace())) }; return { ...s, p: D.simplify(D.toLines(s)).map(r2), l: 1 }; };
    if (!d.form) d.s = byHand(d.s);
    else if (!d.o) setItems(d.v, [...d.before, byHand(d.own)]), commit(d.v, d.before), setItems(d.v, d.before); // deshacer una vez devuelve el trazo hecho a mano
    if (d.o) {
      const o = d.o, was = o.page.items, whole = d.form ? { ...d.s, p: D.dense(d.s.p) } : d.s, slim = l => d.form ? l.map(s => ({ ...s, p: D.simplify(s.p) })) : l, mine = slim(within(whole, d.v.page.w, d.v.page.h, 0, 0)), his = slim(within(whole, o.page.w, o.page.h, d.ox, d.oy));
      if (his.length) for (const s of mine) delete s.f; for (const s of his) delete s.f; // partida entre dos páginas ya no es una forma
      setItems(d.v, [...d.v.page.items, ...mine]); setItems(o, [...was, ...his]); soon(d.v); soon(o);
      past.push({ id: d.v.page.id, a: d.before, b: d.v.page.items, more: { id: o.page.id, a: was, b: o.page.items } }); if (past.length > 200) past.shift();
      future = []; save(d.v); save(o); return hist();
    }
    setItems(d.v, [...d.v.page.items, d.s]);
    const put = (cv, where) => { const c = cv.getContext('2d'); aim(c, where); D.drawStroke(c, d.s); };
    if (d.v.ink) put(d.v.ink, { k: d.v.inkK });
    if (d.v.hd) put(d.v.hd.ink, d.v.hd);
    if (!d.v.ink) soon(d.v);
    if (d.form) { commit(d.v, past.at(-1).b); return selectAny(d.v, [d.s]); }
  }
  commit(d.v, d.before);
}
sc.addEventListener('pointerup', e => { if (draw?.id === e.pointerId) { feed(e); endDraw(); } });
// Si Safari da por terminado el lápiz aunque siga apoyado (pasa cuando se mueve la palma), el trazo sigue con los toques.
const wait = d => { clearTimeout(d.end); d.end = setTimeout(() => { if (draw === d) endDraw(); }, 900); }; // con margen para dejar quieto el lápiz (formas)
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
// Gestos: un toque con dos dedos deshace; con cuatro oculta o muestra la interfaz.
let tap = null;
const ed = $('editor'), opt = { capture: true, passive: true };
ed.addEventListener('touchstart', e => {
  if (!tap || e.touches.length === e.changedTouches.length) tap = { t: Date.now(), n: 0, moved: false, bad: false, at: new Map() };
  for (const t of e.changedTouches) { tap.at.set(t.identifier, [t.clientX, t.clientY]); if (!sc.contains(t.target)) tap.out = true; }
  tap.n = Math.max(tap.n, e.touches.length);
  if (stylus(e) || draw?.type === 'pen' || Date.now() - penAt < 500 || [...e.changedTouches].some(t => t.radiusX > 45)) tap.bad = true; // ni el lápiz ni la palma, que deja una mancha grande
}, opt);
ed.addEventListener('touchmove', e => {
  if (tap) for (const t of e.changedTouches) { const a = tap.at.get(t.identifier); if (a && Math.hypot(t.clientX - a[0], t.clientY - a[1]) > 12) tap.moved = true; }
}, opt);
ed.addEventListener('touchend', e => {
  if (!tap || e.touches.length) return;
  const g = tap, now = Date.now(); tap = null;
  const good = !g.bad && !g.moved && now - g.t < (g.n === 4 ? 600 : 350);
  if (good && g.n === 4) { if (cfg.hide4) bare(); return; }
  if (good && g.n === 2 && !g.out && cfg.undo2) { if (draw) endDraw(true); step(past, future, 'a'); }
}, opt);
ed.addEventListener('touchcancel', () => { tap = null; }, opt);
// Quita o pone las barras, en los dos lados si hay dos cuadernos.
function bare() {
  if (FRAME) return parent.ap.turnBare(); if (!nb) return;
  const on = !ed.classList.contains('bare');
  document.body.classList.toggle('clear', on); for (const a of sides()) a.bare(on);
  if (on) G.award('sigilo'), hey('Toca con cuatro dedos para volver a ver la interfaz.', 'bare', 3000); else $('toast').hidden = true;
}
function setBare(on) { if (nb && ed.classList.contains('bare') !== on) reflow(() => ed.classList.toggle('bare', on)); }
const onPages = e => [...e.touches].filter(t => sc.contains(t.target));
const stylus = e => [...e.changedTouches].some(t => t.touchType === 'stylus');
sc.addEventListener('touchstart', e => {
  if (e.target.closest('textarea,.sel')) return;
  const pen = stylus(e);
  if (tool !== 'text' && (pen || draw?.type === 'pen' || Date.now() - penAt < 250 || (fingers && e.target.closest('.page') && !e.target.closest('button')))) e.preventDefault();
  const ts = onPages(e);
  if (sel?.held) { e.preventDefault(); if (ts.length < 2 || Date.now() - penAt < 300) return; sel.stop?.(); } // se está arrastrando un pósit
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
  const wide = p.pw * k + 2 * PAD, left = s.left + p.bx, top = s.top + p.by, side = (p.w - p.pw) / 2 * k - PAD;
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
const low = () => nb.board ? .1 : PHONE ? Math.min(.4, fit()) : .4;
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
  v.page = { ...p, w: p.w + L + R, h: p.h + T + B, items, ox: (p.ox || 0) + L, oy: (p.oy || 0) + T }; // ox, oy: lo que se ha desplazado en total (sync.js)
  const o = v.hd; v.hdTick = (v.hdTick || 0) + 1; // un recorte a medio hacer ya no vale
  if (o) { const q = o.k / dots(); o.a += L * q; o.c += L * q; o.b += T * q; o.d += T * q; o.x += L; o.y += T; hdCss(o, v.page, v.page.w * q, v.page.h * q); }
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
  const q = { ...p, items: L || T ? p.items.map(i => D.place(i, L, T)) : p.items, w: Math.ceil(b[2] + L), h: Math.ceil(b[3] + T), ox: (p.ox || 0) + L, oy: (p.oy || 0) + T }; by.set(id, q);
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
  const v = views[0], r = sc.getBoundingClientRect(); if (!v.page.items.length) return hey('La pizarra está en blanco.', 'board');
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
// El pósit cuya franja está en ese punto, con algo de margen para acertar con el dedo.
const gripAt = (v, x, y) => v.page.items.findLast(n => n.t === 'n' && x > n.x && x < n.x + n.w && y > n.y - 8 / S && y < n.y + D.STRIP + 2 && noteAt(v, x, Math.max(y, n.y + 1)) === n);
const noteAt = (v, x, y) => v.page.items.findLast(i => i.t === 'n' && D.onNote(i, x, y));
const hit = (v, x, y) => { const hid = D.covers(v.page.items), f = t => v.page.items.findLast(i => { if (i.t !== t || hid(i, x, y)) return false; const [a, b, w, h] = box(i); return x > a - 6 && x < a + w + 6 && y > b - 6 && y < b + h + 6; }); return f('t') || f('i') || f('g'); };
const CLONE = x => P.structuredClone(x), P = FRAME ? parent : window;
sc.addEventListener('click', e => {
  if (e.target.closest('.sel,textarea,#add-page') || Date.now() - guideAt < 600) return;
  if (tool !== 'text') { const pe = e.target.closest('.page'), v = pe && views.find(x => x.el === pe); if (tool === 'lasso') unselect(); if (v && (tool === 'lasso' || reading() && Date.now() - movedAt > 300 || !['mouse', 'pen'].includes(e.pointerType))) tapAtPage(v, ...at(v, e)); return; }
  const was = !!(edit || sel && !noteOf(sel.items)); endEdit(); unselect();
  const pe = e.target.closest('.page'), v = pe && views.find(x => x.el === pe); if (!v) return;
  const [x, y] = at(v, e), i = hit(v, x, y);
  if (i?.t === 't') return startEdit(v, i, v.page.items);
  if (was) return;
  const before = v.page.items, sz = size.text, t = { t: 't', x: r2(Math.min(x, v.page.w - 80)), y: r2(Math.max(0, y - sz * .65)), w: 0, text: '', size: sz, c: color.text, ...(bold ? { b: 1 } : {}), ...(cfg.textFont ? { f: cfg.textFont } : {}) };
  t.w = r2(Math.min(360, v.page.w - t.x - 16));
  const o = noteAt(v, x, y); if (o) { t.x = r2(Math.max(o.x + 6, Math.min(t.x, o.x + o.w - 40))); t.w = r2(Math.max(30, o.x + o.w - t.x - 6)); } // dentro del pósit
  const hid = D.covers(before), g = before.findLast(i => i.t === 'g' && x > i.x && x < i.x + i.w && y > i.y && y < i.y + i.h && !hid(i, x, y));
  if (g) { const cw = g.w / g.cols, right = g.x + cw * (Math.floor((x - g.x) / cw) + 1) - 4; t.x = r2(Math.max(g.x + 4, Math.min(t.x, right - Math.min(40, cw - 8)))); t.w = r2(right - t.x); } // dentro de su casilla
  setItems(v, [...before, t]); startEdit(v, t, before);
});
const MOVE = '<svg class="i"><use href="#i-move"/></svg>Mover';
function startEdit(v, item, before) {
  unselect();
  const a = el('textarea', { value: item.text, spellcheck: true, ariaLabel: 'Texto' });
  const b = el('div', { className: 'sel edit' }), mv = el('button', { className: 'move', innerHTML: MOVE }), g = el('span', { className: 'grip' });
  const lk = el('button', { onpointerdown: e => e.preventDefault(), onmousedown: e => e.preventDefault(), onclick: () => textLook(lk) }, ...lab('color', PHONE ? 'Letra' : 'Letra y color'));
  b.append(el('div', {}, mv, lk, el('button', { className: 'danger', onpointerdown: e => e.preventDefault(), onclick: () => { a.value = ''; a.oninput(); endEdit(); } }, ...lab('trash', 'Eliminar'))), g);
  edit = { v, item, before, a, b, orig: item };
  grab(mv, edit, false); grab(g, edit, true);
  a.onpointerdown = closeLook; a.oninput = () => { closeLook(); change(edit, { text: a.value }); placeArea(); queueText(); };
  a.onblur = () => setTimeout(() => { if (edit?.a === a && !edit.held && document.activeElement !== a && document.hasFocus()) endEdit(); }, 250);
  v.el.append(a, b); placeArea(); a.focus({ preventScroll: false }); soon(v); drawTools();
}
const queueText = () => { if (edit) save(edit.v); };
function placeArea() {
  const { a, item: i } = edit;
  a.style.cssText = `left:${i.x * S}px;top:${i.y * S}px;width:${i.w * S + 2}px;font-size:${i.size * S}px;color:${i.c};font-weight:${i.b ? 700 : 400};height:0`; a.style.fontFamily = D.family(i.f);
  a.style.height = Math.max(a.scrollHeight, i.size * S * D.LH) + 'px';
  edit.b.style.cssText = `left:${i.x * S}px;top:${i.y * S}px;width:${i.w * S}px;height:${a.style.height}`;
  edit.b.classList.toggle('low', i.y * S < 60);
  const bar = edit.b.firstChild; bar.style.left = Math.max(-i.x * S + 4, Math.min(0, (edit.v.page.w - i.x) * S - bar.offsetWidth - 4)) + 'px'; // que los botones no se salgan de la página
}
function endEdit() {
  const e = edit; if (!e) return; edit = null; closeLook();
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
  if (item.t === 'g') bar.append(el('button', { onclick: safe(async () => {
    const h = sel, i = h.item, r = await tablePicker('Cambiar la tabla', i.rows, i.cols, 'Cambiar');
    if (!r || sel !== h) return;
    const was = h.v.page.items;
    change(h, { ...r, w: r2(Math.min(i.w / i.cols * r.cols, h.v.page.w - Math.max(0, i.x) - 8)), h: r2(Math.min(i.h / i.rows * r.rows, h.v.page.h - Math.max(0, i.y) - 8)) });
    commit(h.v, was); soon(h.v); placeSel();
  }) }, ...lab('table', 'Filas y columnas')));
  if (item.t === 't') bar.append(el('button', { onclick: () => startEdit(sel.v, sel.item, sel.v.page.items) }, ...lab('pen', 'Editar')));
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
const selTools = () => [['copy', 'Copiar', copySel], ['dup', 'Duplicar', dupSel], ['trash', 'Eliminar', removeSel]].map(([i, t, onclick]) => el('button', { className: i === 'trash' ? 'danger' : '', onclick }, ...lab(i, t)));
function removeSel() { const v = sel.v, L = new Set(chosen()), was = v.page.items; unselect(); setItems(v, was.filter(i => !L.has(i))); commit(v, was); soon(v); }
function copySel() { P.apClip = { items: CLONE(chosen()), page: sel.v.page.id, n: 0, away: false }; hey('Copiado. Toca «Pegar» en la página donde lo quieras.', 'copy', 3500); }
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
  if (L.length === 1 && !['s', 'k', 'q', 'n'].includes(L[0].t)) return select(v, L[0]);
  unselect();
  // Un pósit se mueve con lo que lleva encima. Con el lápiz en la mano se puede escribir dentro sin más, como en las tablas.
  const note = noteOf(L), form = formOf(L), free = (note || form) && tool !== 'lasso', mv = free && el('button', { className: 'move', innerHTML: MOVE });
  const b = el('div', { className: (free ? 'sel edit' : 'sel') + (form ? ' form' : '') }), g = form ? [] : [el('span', { className: 'grip' })]; if (form) grips(form).forEach(() => g.push(el('span', { className: 'grip' }))); b.append(el('div', {}, ...(mv ? [mv] : []), ...(note ? [el('button', { onclick: safe(noteColor) }, ...lab('color', 'Personalizar'))] : []), ...(form && form.f !== 'l' ? [el('button', { onclick: safe(fillColor) }, ...lab('fill', 'Rellenar'))] : []), ...selTools()), ...g);
  sel = { v, items: L, b }; v.el.append(b); placeSel(); drawTools();
  haul(mv || b, sel, false); if (form) g.forEach((x, k) => mold(x, sel, k)); else note ? stretch(g[0], sel) : haul(g[0], sel, true);
}
// ---- Pósits ----
// Si lo elegido es un pósit con lo suyo, devuelve el pósit.
const noteOf = L => L?.[0]?.t === 'n' && D.noteGroup(L, L[0]).length === L.length ? L[0] : null;
$('add-note').onclick = () => target().note();
function addNote() {
  if (draw) return; endEdit(); unselect();
  const v = here_(), was = v.page.items, { w: W, h: H } = v.page, r = v.el.getBoundingClientRect(), s = sc.getBoundingClientRect(), cy = ((Math.max(r.top, s.top) + Math.min(r.bottom, s.bottom)) / 2 - r.top) / S;
  const a = Math.min(150, W * .6, H * .6); let x = midX(v) - a / 2, y = Math.max(8, Math.min(H - a - 8, cy - a / 2));
  while (was.some(i => i.t === 'n' && Math.hypot(i.x - x, i.y - y) < 8) && x + a + 18 < W && y + a + 18 < H) { x += 18; y += 18; } // no justo encima de otro
  const c = pref('note', D.NOTES[0][0]), n = { t: 'n', x: r2(x), y: r2(y), w: r2(a), h: r2(a), c };
  setItems(v, [...was, n]); commit(v, was); soon(v); if (!inking() && tool !== 'text') pick('lasso'); selectAny(v, [v.page.items.at(-1)]);
}
async function noteColor() {
  const h = sel, n = noteOf(h.items), c = await sheet({ title: 'Personalizar pósit', ok: null, cancel: 'Cerrar', near: true, body: [el('div', { className: 'swatches six' }, ...D.NOTES.map(([c, name]) => { const b = el('button', { value: c, ariaLabel: name }); b.style.setProperty('--c', c); if (c === n.c) b.setAttribute('aria-current', 'true'); return b; })), el('button', { value: 'pin' }, ...lab('pin', 'Ponerle un dibujo'))] });
  if (c === 'pin') return notePin(h);
  if (!D.NOTES.some(x => x[0] === c) || sel !== h) return; setPref('note', c);
  const was = h.v.page.items, m = { ...noteOf(h.items), c }; setItems(h.v, was.map(i => i === h.items[0] ? m : i)); h.items = [m, ...h.items.slice(1)]; commit(h.v, was); soon(h.v);
}
// ---- Relleno de rectángulos y círculos ----
async function fillColor() {
  const h = sel, s = formOf(h.items), all = [...new Set([...inksOf('hl'), ...inksOf('pen')])]; if (!s) return;
  let c = await sheet({ title: 'Rellenar', ok: null, cancel: 'Cerrar', near: true, body: [el('div', { className: 'swatches six' }, ...all.map(c => { const b = el('button', { value: c, ariaLabel: 'Color ' + c }); b.style.setProperty('--c', c); if (c === s.bg) b.setAttribute('aria-current', 'true'); return b; })), el('button', { value: 'more' }, ...lab('color', 'Más colores')), ...(s.bg ? [el('button', { value: 'none' }, ...lab('x', 'Sin relleno'))] : [])] });
  if (c === 'more') c = await colorSheet(s.bg || all[0], 'hl');
  if (!c || sel !== h || h.items[0] !== s || c === s.bg) return;
  const was = h.v.page.items, { bg, ...n } = s; if (c !== 'none') n.bg = c; setItems(h.v, was.map(i => i === s ? n : i)); h.items = [n]; commit(h.v, was); soon(h.v);
}
// ---- Pegatinas ----
// Una pegatina es una imagen normal de la página, así que se mueve, se exporta y se copia igual, y no cambia aunque cambie el dibujo.
const STUCK = 2; // 2: sin el borde blanco de la versión 1.0
async function sticker(id) {
  const blob = 'pin-' + id, old = await db.get('blobs', blob); if (old?.v === STUCK) return blob; // el mismo dibujo se guarda una sola vez
  const N = 640, pad = 22, im = new Image(), c = el('canvas', { width: N, height: N }); im.src = pinSrc(id, N); await im.decode(); c.getContext('2d').drawImage(im, pad, pad, N - 2 * pad, N - 2 * pad);
  const b = await new Promise(r => c.toBlob(r, 'image/png')); c.width = 0; if (!b) throw new Error('No se ha podido poner ese dibujo.');
  await db.put('blobs', { id: blob, type: 'image/png', data: await b.arrayBuffer(), v: STUCK }); D.unload(blob); return blob;
}
// Las pegatinas ya puestas también pierden el borde blanco.
async function cleanPins() { for (const k of await db.keys('blobs')) if (typeof k === 'string' && k.startsWith('pin-') && pinOf(k.slice(4))) await sticker(k.slice(4)); }
const pinSheet = async title => { const g = pinGallery('', id => $('sheet').close(id)); g.querySelector('button').autofocus = true; const r = await sheet({ title, ok: null, cancel: 'Cerrar', body: [g] }); // sin esto, el buscador abre el teclado solo
  return pinOf(r) ? r : null; };
async function addPin() {
  const id = await pinSheet('Pegatinas'), v = id && nb && here_(); if (!v) return;
  const blob = await sticker(id); if (!view(v.page.id)) return; const was = v.page.items, { w: W, h: H } = v.page, r = v.el.getBoundingClientRect(), s = sc.getBoundingClientRect(), cy = ((Math.max(r.top, s.top) + Math.min(r.bottom, s.bottom)) / 2 - r.top) / S, a = Math.min(110, W * .5, H * .5);
  let x = midX(v) - a / 2, y = Math.max(4, Math.min(H - a - 4, cy - a / 2)); while (was.some(i => i.t === 'i' && Math.hypot(i.x - x, i.y - y) < 8) && x + a + 18 < W && y + a + 18 < H) { x += 18; y += 18; }
  const i = { t: 'i', blob, x: r2(x), y: r2(y), w: a, h: a }; setItems(v, [...was, i]); commit(v, was); pick('lasso'); await paintInk(v); if (v.page.items.includes(i)) select(v, i);
}
// En un pósit va en la esquina de abajo, justo encima de él en la lista, y se mueve con él.
async function notePin(h) {
  const id = await pinSheet('Dibujo del pósit'); if (!id) return;
  const blob = await sticker(id), v = h.v, n = v.page.items.find(i => i === noteOf(h.items)); if (!n || !view(v.page.id)) return;
  const was = v.page.items, a = r2(Math.min(n.w, n.h - D.STRIP) * .48), i = { t: 'i', blob, x: r2(n.x + n.w - a - 4), y: r2(n.y + n.h - a - 4), w: a, h: a }, k = was.indexOf(n) + 1;
  setItems(v, [...was.slice(0, k), i, ...was.slice(k)]); commit(v, was); unselect(); await paintInk(v); if (v.page.items.includes(n)) selectAny(v, D.noteGroup(v.page.items, n));
}
// El punto azul cambia el tamaño del papel; lo escrito se queda como está y no puede quedar fuera.
function stretch(handle, h) {
  handle.onpointerdown = e => {
    e.preventDefault(); e.stopPropagation(); handle.setPointerCapture(e.pointerId);
    const v = h.v, was = v.page.items, n0 = h.items[0], ink = h.items.length > 1 ? D.boxOf(h.items.slice(1)) : [0, 0, 0, 0], lim = (d, size, pos, far, max) => r2(Math.max(40, Math.min(far - pos, size), Math.min(Math.max(max - pos, size), size + d)));
    handle.onpointermove = m => {
      if (m.pointerId !== e.pointerId) return;
      const a = h.items[0], n = { ...a, w: lim((m.clientX - e.clientX) / S, n0.w, n0.x, ink[2] + 4, v.page.w), h: lim((m.clientY - e.clientY) / S, n0.h, n0.y, ink[3] + 4, v.page.h) };
      setItems(v, v.page.items.map(i => i === a ? n : i)); h.items = [n, ...h.items.slice(1)]; soon(v); placeSel();
    };
    handle.onpointerup = handle.onpointercancel = u => { if (u.pointerId !== e.pointerId) return; handle.onpointermove = handle.onpointerup = handle.onpointercancel = null; commit(v, was); };
  };
}
// Mover o agrandar lo seleccionado. Mientras se arrastra se mueve una sola imagen de ello; al soltar se cambia de verdad.
function haul(handle, h, size) {
  handle.onpointerdown = async e => {
    if (!handle.matches('button') && e.target.closest('button') || h.held) return;
    e.preventDefault(); e.stopPropagation(); handle.setPointerCapture(e.pointerId); h.held = true;
    const v = h.v, [x0, y0, x1, y1] = D.boxOf(h.items), w = x1 - x0, H = y1 - y0, W = v.page.w, M = v.page.h, lift = el('canvas', { className: 'lift' });
    let dx = 0, dy = 0, k = 1, done = false;
    h.stop = () => { handle.onpointermove = handle.onpointerup = handle.onpointercancel = h.stop = null; done = true; h.held = false; v.hide = null; lift.remove(); soon(v); if (sel === h) placeSel(); }; // se deja a medias: vuelve a su sitio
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
      handle.onpointermove = handle.onpointerup = handle.onpointercancel = h.stop = null; done = true;
      const was = v.page.items, moved = Math.hypot(dx, dy) * S > 2 || Math.abs(k - 1) > .005, map = new Map(h.items.map(i => [i, D.place(i, dx, dy, k, x0, y0)])); v.hide = null;
      // Un pósit movido queda encima de todo lo que ya hubiera en el sitio nuevo.
      if (moved) { setItems(v, h.items.some(i => i.t === 'n') ? [...was.filter(i => !map.has(i)), ...was.filter(i => map.has(i)).map(i => map.get(i))] : was.map(i => map.get(i) || i)); h.items = [...map.values()]; commit(v, was); }
      h.held = false; await paintInk(v); lift.remove(); lift.width = 0; if (sel === h) placeSel();
    };
    const pics = await picsOf(v), q = Math.min(full(), Math.sqrt(5e6 / Math.max(1, w * H))); if (done) return;
    lift.width = Math.max(1, Math.ceil(w * q)); lift.height = Math.max(1, Math.ceil(H * q));
    const c = lift.getContext('2d'); c.setTransform(q, 0, 0, q, -x0 * q, -y0 * q); D.drawItems(c, v.page.items.filter(i => h.items.includes(i)), pics, null, null);
    h.b.prepend(lift); v.hide = new Set(h.items); soon(v);
  };
}
function unselect() { if (!sel) return; const h = sel; sel = null; h.stop?.(); h.b.remove(); drawTools(); }
function placeSel() {
  if (!sel) return;
  const q = sel.items && D.boxOf(sel.items), [x, y, w, h] = q ? [q[0], q[1], q[2] - q[0], q[3] - q[1]] : box(sel.item);
  sel.b.style.cssText = `left:${x * S}px;top:${y * S}px;width:${w * S}px;height:${h * S}px`;
  const f = formOf(sel.items); if (f) { const G = sel.b.querySelectorAll('.grip'); grips(f).forEach((c, k) => { G[k].style.left = (c[0] - x) * S - 22 + 'px'; G[k].style.top = (c[1] - y) * S - 22 + 'px'; }); }
  sel.b.classList.toggle('low', y * S < (f ? 84 : 60));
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
  const t = { t: 't', x: r2(X + 60), y: r2(Math.max(40, (s.top - r.top) / S + 60)), w: r2(Math.max(80, Math.min(nb.board ? 475 : 1e9, X2 - X - 120))), text: text.replace(/\r\n?/g, '\n').slice(0, 20000), size: size.text, c: color.text, ...(cfg.textFont ? { f: cfg.textFont } : {}) };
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
  const ref = views[Math.max(0, i - 1)].page, p = page || next(ref), v = mk(p);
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
async function delPages(L) {
  const no = views.indexOf(L[0]) + 1, n = L.length;
  if (views.length === n && n > 1) { await sheet({ title: 'Tiene que quedar una página', text: 'Deja al menos una sin elegir. El cuaderno entero se elimina desde la pantalla de inicio.', ok: null, cancel: 'Entendido' }); return false; }
  if (views.length === 1) { hey('Es la única página. Puedes eliminar el cuaderno desde la pantalla de inicio.', 'only'); return false; }
  if (!await sheet({ title: n > 1 ? `¿Eliminar ${n} páginas?` : `¿Eliminar la página ${no}?`, art: true, wink: 'bin', text: n > 1 ? `Son las páginas ${L.map(v => views.indexOf(v) + 1).join(', ')}. Irán a la papelera. Podrás recuperarlas durante 30 días.` : 'Irá a la papelera. Podrás recuperarla durante 30 días.', ok: 'Eliminar', danger: true })) return false;
  const trash = Date.now(); for (const v of L) dirty.set('p' + v.page.id, ['put', 'pages', { ...v.page, trash, at: views.indexOf(v) }]);
  dropViews(L); saveNb(); return true;
}
// Quita páginas de la pantalla, del cuaderno y del historial de deshacer.
function dropViews(L) {
  const ids = new Set(L.map(v => v.page.id)), keep = h => !ids.has(h.id) && !ids.has(h.more?.id);
  for (const v of L) { io.unobserve(v.el); v.on = false; unpaint(v); v.el.remove(); }
  views = views.filter(v => !ids.has(v.page.id)); past = past.filter(keep); future = future.filter(keep);
  nb.pageIds = views.map(x => x.page.id); layout(); hist(); counter();
}
const delPage = v => delPages([v]);
const asTemplate = p => addTemplate({ w: p.w, h: p.h, paper: p.paper, tint: p.tint || '', ...(p.pdf ? { pdf: p.pdf } : {}), under: D.printed(p) }, nb.name);
async function pageImage(page, n, paper) {
  const p = page.inf ? D.crop(page) : page, k = p.inf ? Math.min(3, 8000 / Math.max(p.w, p.h), Math.sqrt(16e6 / (p.w * p.h))) : Math.min(3, 4000 / Math.max(p.w, p.h)), cv = el('canvas', { width: Math.round(p.w * k), height: Math.round(p.h * k) }), c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
  if (p.pdf) await F.renderPdfPage(p.pdf, cv, k);
  else if (paper) { if (p.at) while (p.at.u * k < 9) p.at.u *= 2; c.setTransform(k, 0, 0, k, 0, 0); D.drawPaper(c, p, !p.inf && cfg.num); }
  const L = D.printed(p), pics = await D.loadImages(L); c.setTransform(k, 0, 0, k, 0, 0); D.drawItems(c, L, pics); if (cfg.num && n) D.drawNumber(c, p, n, cfg.num);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')); cv.width = 0;
  if (!blob) throw new Error('No se ha podido preparar esa imagen.');
  return blob;
}
// Todas las páginas en pequeño: ir, marcar, mover, duplicar y eliminar.
let starred = false, thumbs = null, picked = null, pickAs = '', pickBack = ''; // picked: páginas elegidas; pickAs: 'pdf' o 'img' si se eligen solo para exportar, 'cut' para separarlas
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
      const m = await menu(`Página ${i + 1}`, [['add', 'Añadir página después'], ['tags', 'Etiquetas'], ['dup', 'Duplicar'], ...(views.length > 1 ? [['move', 'Mover a otra posición']] : []), ...(i ? [['cut', 'Dividir el cuaderno desde aquí']] : []), ['png', 'Exportar como imagen'], ['tpl', 'Usar como plantilla'], ['del', 'Eliminar', 'danger']]);
      if (m === 'add') addPage(i + 1);
      if (m === 'dup') addPage(i + 1, { ...v.page, id: db.uid(), star: 0 });
      if (m === 'move') { const r = await sheet({ title: `Mover la página ${i + 1}`, body: [el('label', {}, `Nueva posición, de 1 a ${views.length}`, el('input', { name: 'n', type: 'number', min: 1, max: views.length, value: i + 1, inputMode: 'numeric', required: true }))], ok: 'Mover' }); if (r) movePage(i, r.n - 1); }
      if (m === 'png') { await flush(); const r = await askBack('Exportar como imagen', [v.page]); return r && doExport(nb, [v.page.id], 'img', r.back); }
      if (m === 'del') await delPage(v);
      if (m === 'tags') await tagPick([v]);
      if (m === 'cut') await splitOut(views.slice(i));
      if (m === 'tpl') await asTemplate(v.page);
      if (m) await overview();
    }) })));
  });
  const all = el('button', { onclick: () => { starred = !starred; overview(); } }, ...(starred ? lab('grid', 'Ver todas') : lab('star', 'Solo marcadas')));
  const some = el('button', { onclick: () => { picked = new Set(); pickAs = ''; overview(); } }, ...lab('check', 'Seleccionar'));
  const top = d.scrollTop;
  if (picked) d.replaceChildren(pickBar(list.map(([v]) => v)), el('div', { className: 'tiles' }, ...tiles));
  else d.replaceChildren(el('div', { className: 'bar' }, el('h2', { textContent: nb.name }), ...(views.length > 1 ? [some] : []), all, el('button', { className: 'main', onclick: () => { d.close(); addPage(views.length); } }, ...lab('plus', 'Añadir página')), el('button', { className: 'icon', textContent: '×', ariaLabel: 'Cerrar', onclick: () => d.close() })),
    el('div', { className: 'tiles' }, ...(tiles.length ? tiles : [el('p', { textContent: 'Todavía no has marcado ninguna página. Toca la estrella de una para marcarla.' }), ...wink(W('noStar'))])));
  if (d.open) d.scrollTop = top; else { d.showModal(); d.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' }); }
}
async function thumb(v, cv) {
  const k = 320 / v.page.w; cv.width = 320; cv.height = Math.round(v.page.h * k); await piece(v.page, cv, k);
}
$('over').onclose = () => { thumbs?.disconnect(); picked = null; $('over').replaceChildren(); };
function pickTile(v, i, go) {
  const show = () => { const on = picked?.has(v.page.id); go.setAttribute('aria-pressed', !!on); n.textContent = on ? `✓ ${i + 1}` : i + 1; }, n = el('span');
  go.ariaLabel = `Elegir la página ${i + 1}`; go.onclick = () => { const id = v.page.id; picked.has(id) ? picked.delete(id) : picked.add(id); show(); $('over').count(); }; show();
  return el('div', { className: 'tile pick' }, go, el('p', {}, n));
}
function pickBar(list) {
  const title = el('h2'), every = el('button', { onclick: () => { picked = new Set(picked.size < list.length ? list.map(v => v.page.id) : []); overview(); } });
  const ok = pickAs === 'cut' ? el('button', { className: 'main', onclick: safe(async () => { if (await splitOut(views.filter(v => picked.has(v.page.id)))) $('over').close(); }) }, ...lab('cut', 'Separar')) : !pickAs ? el('button', { className: 'main', onclick: safe(pagesMenu) }, ...lab('more', 'Opciones')) : el('button', { className: 'main', onclick: safe(async () => { const ids = nb.pageIds.filter(i => picked.has(i)); $('over').close(); await flush(); await doExport(nb, ids, pickAs, pickBack); }) }, ...lab('share', 'Exportar'));
  const count = $('over').count = () => { title.textContent = picked.size ? `${picked.size} ${picked.size > 1 ? 'páginas elegidas' : 'página elegida'}` : 'Toca las páginas que quieras'; picked.size < list.length ? put(every, 'check', 'Todas') : put(every, 'x', 'Ninguna'); ok.disabled = !picked.size; };
  count(); return el('div', { className: 'bar' }, title, every, ok, el('button', { className: 'icon', textContent: '×', ariaLabel: pickAs ? 'Cerrar' : 'Dejar de seleccionar', onclick: () => { if (pickAs) return $('over').close(); picked = null; overview(); } }));
}
// Lo que se puede hacer con varias páginas a la vez. Si se cancela, siguen elegidas.
async function pagesMenu() {
  const L = views.filter(v => picked.has(v.page.id)), n = L.length, t = plural(n, 'página', 'páginas'), star = L.every(v => v.page.star), own = L.filter(v => v.page.tpl || !v.page.pdf && !v.page.under); if (!n) return;
  const m = await menu(t, [['pdf', 'Exportar'], ['star', star ? 'Quitar la marca' : 'Marcar'], ['tags', 'Etiquetas'], ['dup', 'Duplicar'], ...(n < views.length ? [['cut', 'Separar en otro cuaderno']] : []), ...(n < views.length ? [['move', 'Mover a otra posición']] : []), ...(own.length ? [['paper', 'Cambiar el papel']] : []), ['del', 'Eliminar']]); if (!m) return;
  if (m === 'pdf') { const r = await sheet({ title: `Exportar ${t}`, body: [choice('Formato', 'as', FORMATS, 'pdf'), ...backPick(L.map(v => v.page))], ok: 'Seguir' }); if (!r) return; const ids = L.map(v => v.page.id); $('over').close(); await flush(); return doExport(nb, ids, r.as, r.back); }
  if (m === 'star') for (const v of L) { v.page = { ...v.page, star: star ? 0 : 1 }; save(v); }
  if (m === 'dup') { let i = views.indexOf(L.at(-1)) + 1; for (const v of L) addPage(i++, { ...v.page, id: db.uid(), star: 0 }); }
  if (m === 'move') {
    const max = views.length - n + 1, r = await sheet({ title: `Mover ${t}`, body: [el('label', {}, `Posición de la primera, de 1 a ${max}`, el('input', { name: 'n', type: 'number', min: 1, max, value: Math.min(max, views.indexOf(L[0]) + 1), inputMode: 'numeric', required: true }))], ok: 'Mover' }); if (!r) return;
    const rest = views.filter(v => !L.includes(v)); rest.splice(r.n - 1, 0, ...L); views = rest; for (const v of views) addBtn.before(v.el);
    nb.pageIds = views.map(v => v.page.id); layout(); saveNb(); counter();
  }
  if (m === 'tags' && !await tagPick(L)) return;
  if (m === 'cut' && !await splitOut(L)) return;
  if (m === 'paper' && !await paperSheet(own[0], own)) return;
  if (m === 'del' && !await delPages(L)) return;
  picked = null; await overview();
}
$('page-no').onclick = safe(overview);

// ---- Grabaciones antiguas ----
// Ya no se puede grabar; las que se hicieron antes se siguen pudiendo escuchar o eliminar.
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
async function oldAudio() {
  const open = [], list = nb.audio.map((a, i) => {
    const box = el('div', { className: 'take' }), play = el('button', { type: 'button', onclick: safe(async () => {
      const b = await db.get('blobs', a.blob); if (!b?.data.byteLength) return toast('Esa grabación está vacía.');
      const u = URL.createObjectURL(new Blob([b.data], { type: b.type })), au = el('audio', { controls: true, src: u }); open.push(u); play.replaceWith(au); au.play().catch(() => {});
    }) }, ...lab('play', 'Escuchar'));
    box.append(el('b', { textContent: `Grabación ${i + 1}` }), el('small', { textContent: `${new Date(a.made).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${clock(a.dur)}` }), play, el('button', { value: 'x' + a.blob, className: 'icon danger', textContent: '×', ariaLabel: `Eliminar la grabación ${i + 1}` }));
    return box;
  });
  const r = await sheet({ title: 'Grabaciones antiguas', body: list, ok: null, cancel: 'Cerrar' });
  open.forEach(u => URL.revokeObjectURL(u));
  if (r?.[0] === 'x' && await sheet({ title: '¿Eliminar la grabación?', art: true, wink: 'gone', text: 'No se puede deshacer.', ok: 'Eliminar', danger: true })) { nb = { ...nb, audio: nb.audio.filter(a => a.blob !== r.slice(1)) }; saveNb(); }
}
$('more').onclick = safe(async () => {
  endEdit(); unselect();
  const v = here_(), no = views.indexOf(v) + 1, lastTool = tool;
  let hand = ['fingers', fingers ? 'Dejar de escribir con el dedo' : 'Escribir también con el dedo'], off = HEAD.filter(([id]) => cfg.off.includes(id) && id !== 'zoom' && !(FRAME && id === 'split') && !(nb.board && id === 'two')).map(([id, t]) => [id, id === 'two' && two ? 'Ver una sola página' : t, '', tap_(id)]);
  const extra = [['ask', 'Marcar una duda'], ['draft', 'Hoja de borrador'], ['scan', 'Escanear una hoja', '', () => $('f-scan').click()], ['pin', 'Poner una pegatina']];
  if (READER) { setNoting(false); extra.splice(0, 9, ...(PHONE ? [['scan', 'Escanear una hoja', '', () => $('f-scan').click()]] : [])); if (PHONE) off.length = 0; hand = null; }
  const send = FRAME ? [] : [['send', 'Enviar a otro dispositivo']]; hand = [...send, ...(hand ? [hand] : [])];
  if (nb.audio?.length) off.push(['audio', 'Grabaciones antiguas']);
  let m = await menu(nb.name, [...extra, ...off, ...(nb.board ? [['fit', 'Ver toda la pizarra'], ['tags', 'Etiquetas'], ['paper', 'Cambiar el papel'], ['pdf', 'Exportar'], ...hand, ['prefs', 'Ajustes'], ['clear', 'Borrar toda la pizarra']]
    : [['all', 'Ver todas las páginas'], ['page', `Opciones de la página ${no}`], ['pdf', 'Exportar'], ['fit', 'Ajustar al ancho'], ...hand, ['prefs', 'Ajustes']])]);
  if (m === 'page') m = await menu(`Página ${no}`, [['add', 'Añadir página después'], ['star', v.page.star ? 'Quitar la marca' : 'Marcar esta página'], ['tags', 'Etiquetas'], ...((v.page.pdf || v.page.under) && !v.page.tpl ? [] : [['paper', 'Cambiar el papel']]), ['tpl', 'Usar como plantilla'], ['clear', 'Borrar todo lo escrito'], ['del', 'Eliminar la página']]);
  if (!nb) return;
  if (m === 'ask') { pick('lasso'); P.apAsk = lastTool; hey('Rodea con el lápiz lo que no entiendas.', 'ask', 3500); }
  if (m === 'draft') P.apDraft();
  if (m === 'pin') await addPin();
  if (m === 'prefs') P.apPrefs();
  if (m === 'audio') await oldAudio();
  if (m === 'tpl') await asTemplate(v.page);
  if (m === 'tags') await tagPick([v]);
  if (m === 'add') addPage(no);
  if (m === 'all') await overview();
  if (m === 'star') { v.page = { ...v.page, star: v.page.star ? 0 : 1 }; save(v); v.page.star ? hey('Página marcada. La verás con una estrella en la vista de páginas.', 'star') : toast('Marca quitada.'); }
  if (m === 'clear' && v.page.items.length) { const was = v.page.items; setItems(v, []); commit(v, was); soon(v); G.award('chasquido'); hey(nb.board ? 'Pizarra vacía. Puedes deshacerlo.' : 'Página vacía. Puedes deshacerlo.', 'clear'); }
  if (m === 'pdf') { await flush(); await exportSheet(nb, v.page.id); }
  if (m === 'fit' && nb.board) seeAll();
  else if (m === 'fit') { const r = sc.getBoundingClientRect(); zoom(fit(), r.left + r.width / 2, r.top); }
  if (m === 'fingers') { fingers = !fingers; setPref('fingers', fingers); fingers ? hey('Ahora el dedo también escribe. Usa dos dedos para hacer zoom.', 'fingers') : toast('El dedo vuelve a mover la página.'); }
  if (m === 'send') { const b = nb; if (await leaveBook()) await sendBooks([books.find(x => x.id === b.id)]); return; }
  if (m === 'paper') await paperSheet(v);
  if (m === 'del') await delPage(v);
});
// Con `L`, el papel cambia en esas páginas; si no, se pregunta si en esta o en todas.
async function paperSheet(v, L) {
    await loadTpls();
    const r = await sheet({ title: 'Papel', body: [choice('Dibujo', 'paper', nb.board ? BOARD : papersWith(D.PAPERS), v.page.tpl ? 'tpl:' + v.page.tpl : v.page.paper), choice('Color', 'tint', D.TINTS, v.page.tint || ''), ...(nb.board || L ? [] : [choice('Aplicar a', 'to', [['one', 'Esta página'], ['all', 'Todo el cuaderno']], 'one')])], ok: 'Cambiar' });
    if (r?.paper) for (const x of L || (r.to === 'all' ? views : [v])) if (x.page.tpl || !x.page.pdf && !x.page.under) { x.page = repaper(x.page, r); x.bgK = 0; dropHd(x); if (nb.board) layout(); if (x.on) paint(x); save(x); }
    return r;
}
// Cambia el papel de una página. Si la plantilla tiene otro tamaño, lo escrito se ajusta a él.
function repaper(p, { paper, tint }) {
  const t = tpls.find(t => 'tpl:' + t.id === paper); if (paper.startsWith('tpl:') && !t) return p;
  const { pdf, under, tpl, ...q } = p; if (!p.tpl) Object.assign(q, pdf ? { pdf } : {}, under ? { under } : {}); if (!t) return { ...q, paper, tint };
  const n = { ...q, ...fromTpl(t) }, k = Math.min(t.w / p.w, t.h / p.h);
  if (Math.abs(t.w - p.w) > 1 || Math.abs(t.h - p.h) > 1) { n.items = p.items.map(i => D.place(i, 0, 0, k)); const mine = h => h.id !== p.id && h.more?.id !== p.id; past = past.filter(mine); future = future.filter(mine); hist(); requestAnimationFrame(() => { layout(); counter(); }); }
  return n;
}
// ---- Escanear ----
$('f-scan').onchange = safe(async () => {
  for (const f of take($('f-scan'))) {
    const cv = await F.openImage(f, 3000), pts = corners(cv), r = await scanSheet(cv, pts); if (!r || !nb) return;
    hey('Enderezando la hoja…', 'scanning', 0); await new Promise(ok => setTimeout(ok, 30));
    const out = straighten(cv, pts, r.look === 'limpia'); cv.width = 0;
    if (nb.board) { const b = await new Promise(ok => out.toBlob(ok, 'image/jpeg', .9)); $('toast').hidden = true; await addImages([new File([b], 'hoja.jpg', { type: 'image/jpeg' })]); continue; }
    const m = await F.storeCanvas(out), k = D.A4[1] / Math.max(m.w, m.h), w = r2(m.w * k), h = r2(m.h * k), v = here_();
    addPage(views.indexOf(v) + 1, { ...blank(nb.id, 'liso', w, h), under: [{ t: 'i', blob: m.blob, x: 0, y: 0, w, h }] }); G.award('mejora'); hey('Hoja añadida.', 'scan', 3000);
  }
});
function scanSheet(cv, pts) {
  const small = el('canvas'), k = Math.min(1, 1100 / Math.max(cv.width, cv.height)); small.width = cv.width * k; small.height = cv.height * k; small.getContext('2d').drawImage(cv, 0, 0, small.width, small.height);
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), line = document.createElementNS(NS, 'polygon'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.append(line);
  const box = el('div', { className: 'scan' }, small, svg); box.style.aspectRatio = `${cv.width}/${cv.height}`; box.style.width = `min(100%, calc(52vh * ${cv.width / cv.height}))`;
  const dots = pts.map((_, n) => { const g = el('span', { className: 'dot' }); g.onpointerdown = e => { e.preventDefault(); g.setPointerCapture(e.pointerId); g.onpointermove = m => { const r = box.getBoundingClientRect(); pts[n] = [(m.clientX - r.left) / r.width, (m.clientY - r.top) / r.height].map(v => Math.max(0, Math.min(1, v))); show(); }; }; g.onpointerup = g.onpointercancel = () => { g.onpointermove = null; }; return g; });
  const show = () => { dots.forEach((g, i) => { g.style.left = pts[i][0] * 100 + '%'; g.style.top = pts[i][1] * 100 + '%'; }); line.setAttribute('points', pts.map(p => p.map(v => v * 100).join()).join(' ')); };
  box.append(...dots); show();
  return sheet({ title: 'Ajusta las esquinas', body: [box, choice('Aspecto', 'look', [['limpia', 'Papel blanco'], ['foto', 'Como en la foto']], 'limpia')], ok: 'Añadir hoja' });
}
// ---- Hoja de borrador ----
// Ventana flotante para hacer cuentas. Se guarda en el dispositivo hasta que se vacía; no forma parte de ningún cuaderno.
let draft = null;
window.apDraft = () => {
  if (draft) return closeDraft();
  const at0 = pref('draftbox', null), cv = el('canvas'), list = pref('draft', []); let cur = null, pen = false, k = 1;
  const clean = el('button', { className: 'danger', onclick: () => { list.length = 0; keep(); paint(); } }, ...lab('trash', 'Vaciar')), undo = el('button', { className: 'icon', ariaLabel: 'Deshacer en el borrador', innerHTML: '<svg><use href="#i-undo"/></svg>', onclick: () => { list.pop(); keep(); paint(); } });
  const head = el('div', { className: 'bar' }, el('b', { textContent: 'Borrador' }), undo, clean, el('button', { className: 'icon', textContent: '×', ariaLabel: 'Cerrar el borrador', onclick: () => closeDraft() })), grip = el('i'), d = draft = el('div', { id: 'draft' }, head, cv, grip);
  const keep = () => setPref('draft', list), put = (w, h, x, y) => { w = Math.max(280, Math.min(innerWidth - 16, w)); h = Math.max(200, Math.min(innerHeight - 60, h)); x = Math.max(8, Math.min(innerWidth - w - 8, x)); y = Math.max(40, Math.min(innerHeight - h - 8, y)); Object.assign(d.style, { width: w + 'px', height: h + 'px', left: x + 'px', top: y + 'px' }); };
  const paint = () => { k = dots(); const w = Math.round(cv.clientWidth * k), h = Math.round(cv.clientHeight * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.setTransform(k, 0, 0, k, 0, 0); for (const s of list) D.drawStroke(c, s); if (cur) D.drawStroke(c, { ...cur, p: D.smoothStroke(cur.p, 3, 1.5), l: 1 }); };
  const drag = (h, f) => { h.onpointerdown = e => { if (e.target.closest('button')) return; e.preventDefault(); h.setPointerCapture(e.pointerId); const r = d.getBoundingClientRect(); h.onpointermove = m => f(r, m.clientX - e.clientX, m.clientY - e.clientY); h.onpointerup = h.onpointercancel = () => { h.onpointermove = null; const q = d.getBoundingClientRect(); setPref('draftbox', [q.width, q.height, q.left, q.top]); paint(); }; }; };
  drag(head, (r, x, y) => put(r.width, r.height, r.left + x, r.top + y)); drag(grip, (r, x, y) => { put(r.width + x, r.height + y, r.left, r.top); paint(); });
  const add = e => { const r = cv.getBoundingClientRect(); for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const x = q.clientX - r.left, y = q.clientY - r.top, p = cur.p; if (!p.length || Math.hypot(x - p.at(-3), y - p.at(-2)) > .5) p.push(r2(x), r2(y), q.pointerType === 'mouse' ? .5 : q.pressure || .3); } };
  cv.onpointerdown = e => { e.preventDefault(); if (e.pointerType === 'pen') pen = true; if (cur || e.pointerType === 'touch' && (pen || !fingers)) return; cv.setPointerCapture(e.pointerId); cur = { t: 's', c: color.pen, w: Math.max(1.6, size.pen), p: [], id: e.pointerId }; add(e); paint(); };
  cv.onpointermove = e => { if (cur?.id === e.pointerId) { add(e); paint(); } };
  cv.onpointerup = cv.onpointercancel = e => { if (cur?.id !== e.pointerId) return; const { id, ...s } = cur; cur = null; list.push({ ...s, p: D.simplify([...D.smoothStroke(s.p, 3, 1.5)], .05).map(r2), l: 1 }); keep(); paint(); };
  d.addEventListener('touchstart', e => { if (!e.target.closest('button')) e.preventDefault(); }, { passive: false });
  document.body.append(d); put(...(at0 || [400, 320, innerWidth - 420, innerHeight - 340])); paint();
};
function closeDraft() { draft?.remove(); draft = null; }
async function leaveBook() {
  closeDraft();
  if (!await closeSide() || !await closeBook()) return false;
  $('editor').hidden = true; $('home').hidden = false;
  await home(); return true;
}
$('back').onclick = once(leaveBook);
// En el teléfono y en el ordenador: pasar de leer a escribir y volver.
function setNoting(on) { if (!READER || FRAME || !nb || noting === on) return; endEdit(); unselect(); reflow(() => { noting = fingers = on; ed.classList.toggle('noting', on); }); pick('pen'); }
$('note-on').onclick = () => { setNoting(true); if (!pref('noted', 0)) { setPref('noted', 1); toast(DESK ? 'Escribe con el ratón, o elige en la barra el texto con teclado. «Listo» vuelve a la lectura.' : 'Escribe con el dedo. Con dos dedos mueves la página y haces zoom.'); } };
$('note-off').onclick = () => setNoting(false);
$('get').onclick = pickFile;
// ---- Ordenador: ratón, teclado y archivos ----
let movedAt = 0;
if (DESK) {
  for (const b of document.querySelectorAll('.icon[aria-label]')) b.title = b.ariaLabel;
  const busyUp = () => edit || ['sheet', 'prefs', 'over'].some(i => $(i).open);
  // Ctrl y la rueda (o pellizcar en el panel táctil) acerca; si no se frena, el navegador agranda toda la ventana.
  let turnBy = 1, at_ = null;
  addEventListener('wheel', e => {
    if (!e.ctrlKey) return; e.preventDefault(); if (!nb || draw || busyUp() || !e.target.closest('#scroll')) return;
    turnBy *= Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (Math.abs(e.deltaY) < 30 ? .01 : .003)); if (!at_) requestAnimationFrame(() => { const [x, y] = at_, k = turnBy; at_ = null; turnBy = 1; if (nb) zoom(S * k, x, y); }); at_ = [e.clientX, e.clientY];
  }, { passive: false });
  // Leyendo, arrastrar con el ratón mueve la página.
  sc.addEventListener('pointerdown', e => {
    if (!reading() || e.pointerType !== 'mouse' || e.button || e.offsetX > sc.clientWidth && e.target === sc) return;
    let { clientX: x, clientY: y } = e, far = 0;
    const mv = m => { far += Math.abs(m.clientX - x) + Math.abs(m.clientY - y); sc.scrollLeft -= m.clientX - x; sc.scrollTop -= m.clientY - y; x = m.clientX; y = m.clientY; if (far > 6) { movedAt = Date.now(); sc.classList.add('grab'); } };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); sc.classList.remove('grab'); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  addEventListener('keydown', e => {
    if (!nb || busyUp() || e.altKey || e.target.closest?.('input,textarea,select')) return; const k = e.key, go = (x, y) => sc.scrollBy(x, y), H = sc.clientHeight * .9;
    const turnPage = d => { const n = views.indexOf(here_()) + d * (two ? 2 : 1); touched = null; views[Math.max(0, Math.min(views.length - 1, n))].el.scrollIntoView({ block: 'start' }); };
    const act = e.ctrlKey || e.metaKey ? { '+': () => center(1.25), '=': () => center(1.25), '-': () => center(.8), 0: () => { const r = sc.getBoundingClientRect(); nb.board ? seeAll() : zoom(fit(), r.left + r.width / 2, r.top); } }[k]
      : { ArrowDown: () => go(0, 90), ArrowUp: () => go(0, -90), PageDown: () => go(0, H), PageUp: () => go(0, -H), ArrowRight: () => nb.board ? go(90, 0) : turnPage(1), ArrowLeft: () => nb.board ? go(-90, 0) : turnPage(-1), ' ': e.target.closest?.('button') ? null : () => go(0, e.shiftKey ? -H : H), Home: nb.board ? null : () => sc.scrollTo(0, 0), End: nb.board ? null : () => views.at(-1).el.scrollIntoView({ block: 'start' }) }[k];
    if (act && !draw && !sel) { e.preventDefault(); act(); }
  });
  // Soltar un archivo en la ventana es lo mismo que «Recibir».
  const open = files => (FRAME ? parent.apOpen : openFiles)(files); window.apOpen = openFiles; let over = 0;
  const veil = on => document.documentElement.classList.toggle('drop', on), files = e => [...e.dataTransfer?.types || []].includes('Files');
  addEventListener('dragenter', e => { if (files(e)) { over++; veil(true); } }); addEventListener('dragleave', e => { if (files(e) && --over <= 0) { over = 0; veil(false); } });
  addEventListener('dragover', e => { if (files(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  addEventListener('drop', e => { if (!files(e)) return; e.preventDefault(); over = 0; veil(false); open([...e.dataTransfer.files]); });
  // Instalar con un botón, cuando el navegador lo ofrece (Edge y Chrome).
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); const note = $('install'); note.hidden = false;
    note.replaceChildren(el('span', { textContent: 'Instala APPuntes para tenerla con su icono y abrir los cuadernos con doble clic.' }), el('button', { className: 'main', onclick: () => { e.prompt(); e.userChoice.then(() => { note.hidden = true; }); } }, ...lab('save', 'Instalar')));
  });
}
// Al salir de la app se guarda lo que estuviera a medias.
const leave = () => { if (!nb) return; if (draw) endDraw(); if (edit) save(edit.v); savePos(); flush(); };
addEventListener('pagehide', leave);
document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); stayAwake(); });

// ---- Arranque ----
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
function installNote() {
  $('install').hidden = installed || !(navigator.standalone === false && navigator.maxTouchPoints > 1);
}
installNote(); localStorage.removeItem('ap-icon'); // hasta la versión 17 se podía elegir el icono
if ('serviceWorker' in navigator && !FRAME) {
  const sw = navigator.serviceWorker, had = !!sw.controller;
  sw.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden && !cfg.eco) r.update().catch(() => {}); })).catch(e => console.error(e));
  sw.addEventListener('controllerchange', () => { if (had) $('update').hidden = false; });
}
$('update').onclick = () => location.reload();
navigator.storage?.persist?.().catch(() => {});
if (FRAME) safe(() => openBook(FRAME))();
else safe(async () => { await home(); if (DESK) window.launchQueue?.setConsumer(safe(async p => { if (p.files?.length) openFiles(await Promise.all(p.files.map(h => h.getFile()))); })); await seedColors(); await cleanPins(); await db.purge(); await db.sweep(); const line = cfg.winks && $('home').hidden === false && G.dayLine(); if (line) toast(line, 7000, false); })();
