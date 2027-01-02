// Calendario: exámenes, entregas y otras fechas. Arriba, las cuentas (sin pantalla); abajo, la ventana.
// Cada cosa: {id, day:'2027-01-20', kind, name?, folderId?, time?:'09:30', note?, done?, updated}. Al eliminarla queda {id, gone:1, updated},
// para que al unir con otro dispositivo no vuelva. Se guardan en 'apuntes-mas' > events (db.js).
export const KINDS = [['examen', 'Examen', 'cup'], ['entrega', 'Entrega', 'send'], ['otro', 'Otro', 'star']];
const two = n => String(n).padStart(2, '0'), MAX = 2;
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const utc = k => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); }; // en UTC, para que el cambio de hora no quite ni ponga un día
const show = (k, o) => new Date(utc(k)).toLocaleDateString('es-ES', { timeZone: 'UTC', ...o });
export const daysTo = (k, now = dayKey()) => Math.round((utc(k) - utc(now)) / 864e5);
export const soon = (k, now) => { const n = daysTo(k, now); return n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : n > 0 ? `en ${n} días` : `hace ${-n} días`; };
export const order = (a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : !a.done !== !b.done ? (a.done ? 1 : -1) : (a.time || '99') < (b.time || '99') ? -1 : (a.time || '99') > (b.time || '99') ? 1 : a.id < b.id ? -1 : 1;
export const coming = (list, now = dayKey()) => list.filter(e => !e.gone && !e.done && e.day >= now).sort(order);
// Días que se ven de un mes ('2027-01'), de lunes a domingo y por semanas enteras.
export function weeks(month) {
  const first = utc(month + '-01'), from = first - (new Date(first).getUTCDay() + 6) % 7 * 864e5, [y, m] = month.split('-').map(Number), n = Math.ceil(((first - from) / 864e5 + new Date(Date.UTC(y, m, 0)).getUTCDate()) / 7) * 7;
  return Array.from({ length: n }, (_, i) => new Date(from + i * 864e5).toISOString().slice(0, 10));
}
const shift = (month, n) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
// Une lo de aquí con lo que llega: de cada cosa se queda lo último que se hizo. Da igual el orden o recibirlo dos veces.
// put: lo que cambia aquí · news: aquí hay algo que el otro no tiene
export function joinEvents(mine, far) {
  const a = new Map(mine.map(e => [e.id, e])), b = new Map(far.map(e => [e.id, e])), text = e => JSON.stringify(Object.entries(e).sort(([x], [y]) => x < y ? -1 : 1));
  const wins = (x, y) => !y || x.updated > y.updated || x.updated === y.updated && text(x) > text(y);
  return { put: far.filter(e => wins(e, a.get(e.id))), news: mine.some(e => wins(e, b.get(e.id)) && !(e.gone && !b.has(e.id))) };
}

// Lo que necesita de app.js llega en `o`: piezas para pintar, la base de datos y las asignaturas.
export function calendar({ el, ico, lab, sheet, field, choice, swap, safe, db, box, subjects, subject, wink, changed }) {
  let list = [], month = '', day = null;
  const load = async () => { list = (await db.events()).filter(e => !e.gone); };
  const of = e => e.folderId && subject(e.folderId), kind = e => KINDS.find(k => k[0] === e.kind) || KINDS[2];
  const title = e => e.name || (of(e) ? `${kind(e)[1]} de ${of(e).name}` : kind(e)[1]), color = e => of(e)?.color || 'var(--edge)';
  const paint = (b, e) => { b.style.setProperty('--c', color(e)); b.dataset.kind = e.kind; if (e.done) b.classList.add('done'); return b; };

  async function edit(e) {
    const more = el('details', { open: !!(e?.time || e?.note) }, el('summary', { textContent: 'Hora y notas' }),
      el('label', {}, 'Hora', el('input', { type: 'time', name: 'time', value: e?.time || '' })), el('label', {}, 'Notas', el('textarea', { name: 'note', rows: 3, maxLength: 2000, value: e?.note || '' })));
    const name = field('Nombre (opcional)', 'name', e?.name || ''); Object.assign(name.querySelector('input'), { required: false, placeholder: 'Por ejemplo: tema 3' });
    const lost = e?.folderId && !of(e), own = of(e || {}), all = [...subjects(), ...(own && !subjects().includes(own) ? [own] : [])]; // una asignatura archivada sigue saliendo en lo suyo
    const pick = el('select', { name: 'folderId' }, el('option', { value: '', textContent: 'Ninguna' }), ...all.map(f => el('option', { value: f.id, textContent: f.name }))); pick.value = own?.id || '';
    const r = await sheet({ title: e ? title(e) : 'Añadir al calendario', ok: e ? 'Guardar' : 'Añadir', body: [
      choice('Tipo', 'kind', KINDS.map(k => k.slice(0, 2)), e?.kind || 'examen'), el('label', {}, 'Día', el('input', { type: 'date', name: 'day', value: e?.day || day || dayKey(), required: true })),
      ...(all.length ? [el('label', {}, 'Asignatura', pick)] : []), name, more,
      ...(e ? [swap('Hecho', 'Deja de salir como pendiente.', !!e.done, null, 'done'), el('button', { type: 'button', className: 'danger del', onclick: ev => ev.currentTarget.closest('dialog').close('del') }, ...lab('trash', 'Eliminar'))] : [])] });
    if (!r) return;
    const now = Math.max(Date.now(), (e?.updated || 0) + 1);
    if (r === 'del') { if (!await sheet({ title: `¿Eliminar «${title(e)}»?`, text: 'No se puede deshacer.', ok: 'Eliminar', danger: true })) return edit(e); await db.putEvents([{ id: e.id, gone: 1, updated: now }]); }
    else {
      const n = { id: e?.id || db.uid(), day: r.day, kind: r.kind, updated: now }, f = r.folderId || (lost ? e.folderId : '');
      for (const [k, v] of [['name', r.name.trim()], ['folderId', f], ['time', r.time], ['note', r.note.trim()], ['done', r.done ? 1 : 0]]) if (v) n[k] = v;
      await db.putEvents([n]); if (day) day = n.day; month = n.day.slice(0, 7);
    }
    await load(); draw(); changed();
  }
  const row = e => paint(el('button', { className: 'ev', onclick: safe(() => edit(e)) }, el('span', {}, el('b', { textContent: title(e) }),
    el('small', { textContent: [e.done ? 'Hecho' : '', e.name ? [kind(e)[1], of(e)?.name].filter(Boolean).join(' de ') : '', day ? '' : show(e.day, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '').replace(/ /g, '\u00a0'), e.time].filter(Boolean).join(' · ') }), ...(e.note ? [el('small', { className: 'nt', textContent: e.note })] : [])), ...(day ? [] : [el('em', { textContent: soon(e.day) })])), e);

  function draw() {
    const now = dayKey(), by = new Map(); for (const e of [...list].sort(order)) by.set(e.day, [...by.get(e.day) || [], e]);
    const go = (n, label, id) => { const b = el('button', { className: 'icon', ariaLabel: label, onclick: () => { month = shift(month, n); day = null; draw(); } }, ico(id)); return b; };
    const bar = el('div', { className: 'bar' }, go(-1, 'Mes anterior', 'back'), el('h2', { textContent: `${show(month + '-01', { month: 'long' })} ${month.slice(0, 4)}` }), go(1, 'Mes siguiente', 'fwd'),
      ...(month === now.slice(0, 7) ? [] : [el('button', { className: 'now', onclick: () => { month = now.slice(0, 7); day = null; draw(); } }, ...lab('cal', 'Hoy'))]),
      el('button', { className: 'main', ariaLabel: 'Añadir', onclick: safe(() => edit()) }, ico('plus'), el('span', { textContent: 'Añadir' })), el('button', { className: 'icon', ariaLabel: 'Cerrar', textContent: '×', onclick: () => box.close() }));
    const grid = el('div', { className: 'month' }, ...'LMXJVSD'.split('').map(textContent => el('i', { textContent })), ...weeks(month).map(k => {
      const l = by.get(k) || [], n = l.length > MAX ? MAX - 1 : MAX;
      const b = el('button', { className: k.slice(0, 7) === month ? '' : 'out', ariaLabel: show(k, { weekday: 'long', day: 'numeric', month: 'long' }) + (l.length ? ': ' + l.map(title).join(', ') : ''), onclick: () => { day = day === k ? null : k; draw(); } },
        el('u', { textContent: +k.slice(8) }), ...l.slice(0, n).map(e => paint(el('span', { textContent: title(e) }), e)), ...(l.length > n ? [el('small', { textContent: `+${l.length - n}` })] : []));
      b.dataset.day = k; b.setAttribute('aria-pressed', k === day); if (k === now) b.setAttribute('aria-current', 'date'); return b;
    }));
    const l = day ? by.get(day) || [] : coming(list);
    const side = el('div', { className: 'next' }, el('h3', { textContent: day ? show(day, { weekday: 'long', day: 'numeric', month: 'long' }) : 'Próximo' }),
      ...(l.length ? l.map(row) : [el('p', {}, day ? 'Nada este día.' : 'No tienes nada pendiente.', ...(day ? [] : wink()))]));
    box.replaceChildren(bar, el('div', { className: 'two-up' }, grid, side));
  }
  return {
    load, title, any: () => list.length > 0,
    next: (max = 7) => { const e = coming(list)[0]; return e && daysTo(e.day) <= max ? e : null; },
    async open(at) { await load(); month = (at || dayKey()).slice(0, 7); day = at || null; draw(); if (!box.open) box.showModal(); }
  };
}
