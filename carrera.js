// Notas de toda la carrera, por cuatrimestres, y sus estadísticas. Arriba, las cuentas (sin pantalla); abajo, la ventana.
// Todo va en la propia asignatura (folder): term = nº de cuatrimestre (1, 2, 3…), credits, final = nota final puesta a mano, marks = calculadora (notas.js),
// only = solo para la carrera, sin cuadernos · out = no cuenta en la carrera · gone = quitada (se guarda la marca para que no vuelva de otro dispositivo) · noted = cuándo se tocó algo de esto.
import { reckon, say, read, mean } from './notas.js';
export const CREDITS = 6;
const round = v => Math.round(v * 100) / 100;
// v: nota final, o null · live: lo que se lleva, si aún no ha acabado · low: no llega a un mínimo, así que está suspendida aunque la media dé.
export function grade(f) {
  if (typeof f.final === 'number') return { v: f.final, live: null, low: false };
  const r = f.marks && reckon(f.marks); if (!r || !r.total || r.total > 100) return { v: null, live: null, low: false };
  return r.rest > 1e-9 ? { v: null, live: r.now, low: false } : { v: r.low.length ? null : round(r.final), live: null, low: !!r.low.length };
}
const credits = f => f.credits || CREDITS, passed = f => { const { v } = grade(f); return v !== null && v >= 5; }, failed = f => { const { v, low } = grade(f); return low || v !== null && v < 5; };
// La media es la del expediente: solo lo aprobado, y cada asignatura cuenta según sus créditos.
export function average(list) { const l = list.filter(passed), c = l.reduce((a, f) => a + credits(f), 0); return c ? l.reduce((a, f) => a + grade(f).v * credits(f), 0) / c : null; }
export const BANDS = [['Suspenso', f => failed(f)], ['Aprobado', f => passed(f) && grade(f).v < 7], ['Notable', f => passed(f) && grade(f).v >= 7 && grade(f).v < 9], ['Sobresaliente', f => passed(f) && grade(f).v >= 9]];
export function stats(list) {
  const on = list.filter(f => f.term && !f.out), ok = on.filter(passed), sorted = [...ok].sort((a, b) => grade(b).v - grade(a).v), live = on.map(f => grade(f).live).filter(v => v !== null), kinds = new Map();
  const top = Math.max(0, ...on.map(f => f.term)), terms = Array.from({ length: top }, (_, i) => ({ term: i + 1, avg: average(on.filter(f => f.term === i + 1)) })).filter(t => t.avg !== null);
  // Media por tipo de prueba, juntando las partes que se llaman igual en varias asignaturas.
  for (const f of on) for (const p of f.marks?.parts || []) { const a = mean(p), k = p.name.trim().toLocaleLowerCase('es'); if (a === null) continue; const o = kinds.get(k) || { name: p.name.trim(), l: [] }; o.l.push(a); kinds.set(k, o); }
  return { count: on.length, avg: average(on), credits: ok.reduce((a, f) => a + credits(f), 0), passed: ok.length, failed: on.filter(failed).length, doing: on.filter(f => !passed(f) && !failed(f)).length, live: live.length ? live.reduce((a, b) => a + b, 0) / live.length : null,
    best: sorted[0] || null, worst: sorted.length > 1 ? sorted.at(-1) : null, terms, bands: BANDS.map(([name, is]) => ({ name, n: on.filter(is).length })), kinds: [...kinds.values()].map(k => ({ name: k.name, n: k.l.length, avg: k.l.reduce((a, b) => a + b, 0) / k.l.length })).sort((a, b) => b.avg - a.avg) };
}
export const termName = t => `${Math.ceil(t / 2)}.º curso, ${t % 2 ? '1.er' : '2.º'} cuatrimestre`;
const short = t => `${Math.ceil(t / 2)}.º ${t % 2 ? 'C1' : 'C2'}`, MOST = 16;

// Lo que necesita de app.js llega en `o`. list(): todas las asignaturas, también las que no tienen cuadernos · save(f, cambios): undefined quita el campo.
export function career({ el, ico, lab, sheet, field, safe, box, list, real, save, create, calc, canCalc, count, setCount }) {
  let tab = 'notas';
  // Un aviso de la app quedaría tapado por la ventana: los números que no valen los señala el propio formulario.
  const num = (label, name, v, hint, pattern, title) => el('label', {}, label, el('input', { name, pattern, title, value: v === undefined || v === null ? '' : say(v), placeholder: hint, inputMode: 'decimal', autocomplete: 'off', maxLength: 5 }));
  const placed = () => list().filter(f => f.term && !f.out), loose = () => list().filter(f => !f.term && !f.out), terms = () => Math.min(MOST, Math.max(count(), ...placed().map(f => f.term)));
  const form = (f, term) => {
    const pick = el('select', { name: 'term' }, ...(term ? [] : [el('option', { value: '', textContent: 'Sin elegir' })]), ...Array.from({ length: Math.min(MOST, terms() + 1) }, (_, i) => el('option', { value: i + 1, textContent: termName(i + 1) }))); pick.value = term || '';
    return [field('Nombre', 'name', f?.name || ''), el('label', {}, 'Cuatrimestre', pick), el('div', { className: 'pair' }, num('Nota final', 'final', f?.final, 'Aún no', ' *([0-9]([.,][0-9]*)?|10([.,]0*)?) *', 'Un número de 0 a 10'), num('Créditos', 'credits', f?.credits, String(CREDITS), ' *[0-9]{1,2}([.,][0-9]*)? *', 'Un número, como 6 o 4,5'))];
  };
  const taken = r => { const final = read(r.final), c = read(r.credits, 99);
    return { ...(r.name.trim() ? { name: r.name.trim() } : {}), term: +r.term || undefined, final: final ?? undefined, credits: c || undefined, out: undefined }; };
  async function add(term) {
    // Las que ya tiene para cuadernos y no están en ningún cuatrimestre se ponen con un toque.
    const own = list().filter(f => (!f.term || f.out) && real(f)), r = await sheet({ title: 'Añadir asignatura', ok: 'Añadir', body: [...(own.length ? [el('p', { textContent: 'De las que ya tienes:' }), el('div', { className: 'picks' }, ...own.map(f => el('button', { type: 'button', onclick: e => e.currentTarget.closest('dialog').close('f' + f.id) }, ...lab('folder', f.name)))), el('p', { textContent: 'O una nueva, sin cuadernos:' })] : []), ...form(null, term)] });
    if (!r) return; if (typeof r === 'string') await save(list().find(f => 'f' + f.id === r), { term, out: undefined }); else await create(taken(r)); draw();
  }
  async function edit(f) {
    const shut = (v, check) => e => { if (!check || e.currentTarget.form.reportValidity()) e.currentTarget.closest('dialog').close(v); }, own = real(f), inputs = form(f, f.term);
    const r = await sheet({ title: f.name, ok: 'Guardar', body: [...inputs, ...(f.marks || canCalc() ? [el('p', { className: 'sub', textContent: f.marks ? 'Si dejas vacía la nota final, sale de la calculadora.' : 'Si aún no tienes la final, puedes calcularla con exámenes, entregas…' })] : []), el('div', { className: 'picks' },
      ...(canCalc() ? [el('button', { type: 'button', onclick: shut('calc', true) }, ...lab('calc', 'Calcular la nota'))] : []), ...(own ? [] : [el('button', { type: 'button', onclick: shut('book', true) }, ...lab('book', 'Usarla también para cuadernos'))]), el('button', { type: 'button', className: 'danger', onclick: shut('del') }, ...lab('trash', 'Quitar de la carrera')))] });
    if (!r) return;
    if (r === 'del') {
      if (!await sheet({ title: `¿Quitar ${f.name} de la carrera?`, text: own ? 'La asignatura y sus cuadernos siguen igual. Se quitan el cuatrimestre, los créditos y la nota final.' : 'Se borran su nota y lo que hayas puesto en la calculadora. No se puede deshacer.', ok: 'Quitar', danger: true })) return;
      await save(f, { term: undefined, final: undefined, credits: undefined, ...(own ? { out: 1 } : { marks: undefined, only: 1, gone: 1 }) }); return draw();
    }
    // Al ir a la calculadora tampoco se pierde lo que se acaba de escribir.
    const get = n => inputs.map(i => i.querySelector(`[name=${n}]`)).find(Boolean)?.value || '', v = taken(typeof r === 'string' ? { name: get('name'), term: get('term'), final: get('final'), credits: get('credits') } : r);
    await save(f, { ...v, ...(r === 'book' ? { only: undefined } : {}) });
    if (r === 'book') await sheet({ title: `${v.name || f.name} ya está en el inicio`, text: 'Ahí puedes crear sus cuadernos.', ok: null, cancel: 'Entendido' });
    if (r === 'calc') await calc(list().find(x => x.id === f.id));
    draw();
  }
  const row = f => {
    const { v, live, low } = grade(f), bad = failed(f), b = el('button', { className: 'gline', onclick: safe(() => edit(f)) }, el('span', {}, el('b', { textContent: f.name }), ...(v === null || bad ? [el('small', { textContent: low ? 'Suspendida: no llega a un mínimo' : bad ? 'Suspendida' : live !== null ? `En curso: llevas un ${say(live)}` : 'Sin nota todavía' })] : [])), el('em', { textContent: v === null ? '–' : say(v) }));
    if (bad) b.dataset.bad = 1; return b;
  };
  const byName = (a, b) => a.name.localeCompare(b.name, 'es', { numeric: true });
  function notes() {
    const on = placed(), s = stats(list()), rest = loose().sort(byName);
    const cards = Array.from({ length: terms() }, (_, i) => { const t = i + 1, l = on.filter(f => f.term === t).sort(byName), a = average(l); return el('section', { className: 'term' }, el('header', {}, el('h3', { textContent: termName(t) }), ...(a === null ? [] : [el('b', { textContent: say(a), title: 'Media de las aprobadas' })])), ...l.map(row), el('button', { className: 'more', onclick: safe(() => add(t)) }, ...lab('plus', 'Añadir asignatura'))); });
    return [...(s.avg === null ? [] : [el('p', { className: 'lead' }, el('b', { textContent: say(s.avg) }), ` de media · ${say(s.credits)} créditos aprobados`)]), el('div', { className: 'terms' }, ...cards),
      ...(terms() < MOST ? [el('button', { className: 'ghost', onclick: () => { setCount(terms() + 1); draw(); box.querySelector('.term:last-child').scrollIntoView({ block: 'nearest' }); } }, ...lab('plus', 'Añadir cuatrimestre'))] : []),
      ...(rest.length ? [el('details', { className: 'unset', open: !on.length }, el('summary', { textContent: `Sin cuatrimestre (${rest.length})` }), el('p', { textContent: 'Toca una para decir de qué cuatrimestre es.' }), ...rest.map(row))] : [])];
  }
  // Gráficas de un solo color y con su número escrito: no hace falta tocar nada para leerlas.
  const tile = (label, value, sub) => el('div', { className: 'stat' }, el('small', { textContent: label }), el('b', { textContent: value }), ...(sub ? [el('span', { textContent: sub })] : []));
  const panel = (title, sub, ...kids) => el('section', { className: 'panel' }, el('h3', { textContent: title }), ...(sub ? [el('small', { textContent: sub })] : []), ...kids);
  const bars = (l, max) => el('div', { className: 'bars' }, ...l.flatMap(([name, v, text]) => { const i = el('i'); i.style.width = `${v / max * 100}%`; return [el('span', { textContent: name }), el('div', {}, i, el('b', { textContent: text }))]; }));
  function charts() {
    const s = stats(list()); if (!s.count || s.avg === null && !s.failed && s.live === null) return [el('p', { className: 'blank', textContent: 'Pon alguna nota en «Notas» y aquí saldrá el resumen.' })];
    const cols = el('div', { className: 'cols', role: 'img', ariaLabel: s.terms.map(t => `${termName(t.term)}: ${say(t.avg)}`).join('. ') }, ...s.terms.map(t => { const i = el('i'), c = el('div', { title: `${termName(t.term)}: ${say(t.avg)}` }, el('div', {}, el('b', { textContent: say(t.avg) }), i), el('small', { textContent: short(t.term) })); i.style.height = `calc((100% - 22px) * ${t.avg / 10})`; return c; }));
    return [el('div', { className: 'stats' }, tile('Media de la carrera', s.avg === null ? '–' : say(s.avg), 'Solo aprobadas, según sus créditos'), tile('Créditos aprobados', say(s.credits), `En ${s.passed} ${s.passed === 1 ? 'asignatura' : 'asignaturas'}`), ...(s.failed ? [tile('Suspendidas', s.failed)] : []), ...(s.doing ? [tile('Sin acabar', s.doing, s.live === null ? '' : `Llevas un ${say(s.live)} de media`)] : []),
      ...(s.best ? [tile('Mejor nota', say(grade(s.best).v), s.best.name)] : []), ...(s.worst ? [tile('Aprobada más justa', say(grade(s.worst).v), s.worst.name)] : [])),
    el('div', { className: 'panels' }, ...(s.terms.length > 1 ? [panel('Media por cuatrimestre', 'Solo aprobadas. C1 y C2 son los cuatrimestres de cada curso.', cols)] : []), ...(s.passed + s.failed ? [panel('Cuántas de cada nota', '', bars(s.bands.map(b => [b.name, b.n, String(b.n)]), Math.max(1, ...s.bands.map(b => b.n))))] : []),
      ...(s.kinds.length > 1 ? [panel('En qué sacas mejor nota', 'De lo que has puesto en la calculadora, sobre 10.', bars(s.kinds.slice(0, 8).map(k => [k.name, k.avg, say(k.avg)]), 10))] : []))];
  }
  function draw() {
    const body = box.querySelector('.body'), at = body?.scrollTop || 0;
    const bar = el('div', { className: 'bar' }, ...[['notas', 'Notas', 'cap'], ['stats', 'Estadísticas', 'chart']].map(([k, t, i]) => { const b = el('button', { onclick: () => { if (tab === k) return; tab = k; draw(); box.querySelector('.body').scrollTop = 0; } }, ...lab(i, t)); b.setAttribute('aria-pressed', k === tab); return b; }), el('button', { className: 'icon', ariaLabel: 'Cerrar', textContent: '×', onclick: () => box.close() }));
    box.replaceChildren(bar, el('div', { className: 'body' }, ...(tab === 'notas' ? notes() : charts()))); box.querySelector('.body').scrollTop = at;
  }
  return { open() { tab = 'notas'; box.replaceChildren(); draw(); if (!box.open) box.showModal(); } };
}
