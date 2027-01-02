// Calcular la nota de una asignatura. Se guarda en la propia asignatura: folder.marks = {goal, parts: [{id, name, w, n, min?}]}.
// w: lo que vale la parte, en %. n: una casilla por examen, entrega…, todas valen lo mismo; null = todavía sin nota. min: nota mínima para hacer media.
// Las cuentas (`reckon`, `tell`) no usan la pantalla: se prueban solas (pruebas/nota.mjs).
const ask = 1e-9, up = v => Math.ceil(v * 100 - ask) / 100, near = v => Math.round(v * 100) / 100;
export const say = v => String(near(v)).replace('.', ',');
// '' = vacío (null); algo que no es un número entre 0 y `max` = NaN.
export const read = (t, max = 10) => { t = t.trim().replace(',', '.'); if (!t) return null; const v = /^(\d+\.?\d*|\.\d+)$/.test(t) ? +t : NaN; return v <= max ? v : NaN; };
export function reckon({ goal = 5, parts = [] } = {}) {
  let total = 0, done = 0, got = 0; const low = [], wait = [], open = [];
  for (const p of parts) {
    const w = p.w || 0, has = p.n.filter(v => v !== null), sum = has.reduce((a, b) => a + b, 0), left = p.n.length - has.length;
    total += w; done += w * has.length / p.n.length; got += w * sum / p.n.length;
    if (w && left) open.push({ p, left });
    if (!p.min || !w) continue;
    const need = left ? (p.min * p.n.length - sum) / left : 0;
    if (left ? need > 10 + ask : sum / p.n.length < p.min - ask) low.push(p); else if (left && need > ask) wait.push({ p, left, need: up(need) });
  }
  const rest = 100 - done; // lo que aún no tiene nota, también lo que falta por repartir
  return { goal, total: near(total), done, now: done ? got / done : null, final: got / 100, rest, best: (got + 10 * rest) / 100, need: rest > ask ? (goal * 100 - got) / rest : null, low, wait, open };
}
// Lo que se lee arriba: [frase principal, detalles, tono].
export function tell(marks) {
  const r = reckon(marks), g = say(r.goal), more = [];
  if (!r.total) return ['', ['Añade lo que puntúa y cuánto vale cada cosa.'], ''];
  if (r.total > 100) return [`Los porcentajes suman ${say(r.total)} %`, [`Sobra un ${say(r.total - 100)} %. Baja alguno para que sumen 100.`], 'bad'];
  const gap = r.total < 100 ? [`Falta por repartir un ${say(100 - r.total)} %.`] : [];
  for (const p of r.low) more.push(`En ${p.name} no llegas al ${say(p.min)} que hace falta para hacer media.`);
  if (r.rest <= ask) return [`Nota final: ${say(r.final)}`, more, r.low.length || near(r.final) < r.goal ? 'bad' : 'good'];
  const now = r.now === null ? [] : [`Hasta ahora llevas un ${say(r.now)} de media.`];
  if (r.low.length) return ['Así no haría media', [...more, ...now, ...gap], 'bad'];
  for (const { p, left, need } of r.wait) more.push(`En ${p.name} necesitas al menos un ${say(need)}${left > 1 ? ' de media' : ''} para llegar al mínimo.`);
  if (r.need > 10 + ask) return [`Ya no se llega al ${g}`, [`Como mucho, un ${say(Math.floor(r.best * 100 + ask) / 100)}.`, ...now, ...gap], 'bad'];
  if (r.need <= ask) return [r.wait.length ? `Ya tienes puntos para el ${g}` : `El ${g} ya lo tienes`, [...more, ...now, ...gap], 'good'];
  const one = !gap.length && r.open.length === 1 && r.open[0];
  return [`Necesitas un ${say(up(r.need))}${one && one.left === 1 ? ` en ${one.p.name}` : one ? ` de media en ${one.p.name}` : ' de media en lo que queda'}`, [...more, ...now, ...gap], ''];
}
// Nota que se lleva, para el menú de la asignatura.
export const soFar = f => { const r = f.marks && reckon(f.marks); return r && r.now !== null && r.total <= 100 ? say(r.now) : ''; };

const IDEAS = ['Exámenes', 'Entregas', 'Prácticas', 'Trabajo'];
// El contenido de la ventana. `save` recibe las notas enteras cada vez que cambia algo (o null si ya no hay nada).
export function marksPanel(marks, { el, lab, ico, uid }, save) {
  const m = { goal: 5, ...marks, parts: (marks?.parts || []).map(p => ({ ...p, n: [...p.n] })) };
  const top = el('div', { className: 'sum' }), list = el('div', { className: 'parts' }), ideas = el('div', { className: 'ideas' });
  const goal = el('select', { ariaLabel: 'Nota que quieres sacar', onchange: () => { m.goal = +goal.value; done(); } }, ...[5, 6, 7, 8, 9, 10].map(v => el('option', { value: v, textContent: v, selected: v === m.goal })));
  const show = () => {
    const [head, rest, tone] = tell(m); top.dataset.tone = tone; top.replaceChildren(...(head ? [el('b', { textContent: head })] : []), ...rest.map(t => el('span', { textContent: t })));
    want.hidden = !m.parts.length;
    const full = reckon(m).total >= 100, used = new Set(m.parts.map(p => p.name));
    ideas.replaceChildren(...(full ? [] : IDEAS.filter(n => !used.has(n))).concat('Otra cosa').map(n => el('button', { type: 'button', onclick: () => add(IDEAS.includes(n) ? n : '') }, ...lab('plus', n))));
  };
  const done = () => { show(); save(m.parts.length ? { goal: m.goal, parts: m.parts.map(({ open, ...p }) => ({ ...p, name: p.name.trim() || 'Sin nombre' })) } : null); };
  // Casilla para un número. Lo que no vale se marca en rojizo y no cuenta.
  const box = (label, v, max, set, hint = '–') => { const i = el('input', { value: v === null || v === undefined ? '' : say(v), ariaLabel: label, placeholder: hint, inputMode: 'decimal', autocomplete: 'off', maxLength: 5, onfocus: () => i.select(), oninput: () => { const x = read(i.value, max), bad = Number.isNaN(x); i.setAttribute('aria-invalid', bad); set(bad ? null : x); done(); } }); return i; };
  function add(name) { const p = { id: uid(), name, w: null, n: [null] }; m.parts.push(p); const r = row(p); list.append(r); done(); r.querySelector(name ? '.pc input' : '.nm').focus(); r.scrollIntoView({ block: 'nearest' }); }
  function row(p) {
    const r = el('div', { className: 'part' }), what = () => p.name || 'esta parte';
    const draw = () => {
      const name = el('input', { className: 'nm', value: p.name === 'Sin nombre' ? '' : p.name, placeholder: 'Nombre', ariaLabel: 'Nombre', maxLength: 40, autocomplete: 'off', oninput: () => { p.name = name.value; done(); } });
      const dots = el('button', { type: 'button', className: 'icon', ariaLabel: `Opciones de ${what()}`, onclick: () => { p.open = !p.open; draw(); } }, ico('more')); dots.setAttribute('aria-expanded', !!p.open);
      const cells = p.n.map((v, k) => box(`Nota ${k + 1} de ${what()}`, v, 10, x => { p.n[k] = x; if (less) less.disabled = !spare(); }, 'Nota'));
      const plus = el('button', { type: 'button', className: 'icon', ariaLabel: `Añadir otra nota a ${what()}`, onclick: () => { p.n.push(null); draw(); done(); r.querySelectorAll('.cells input')[p.n.length - 1].focus(); } }, ico('plus'));
      const spare = () => p.n.length > 1 && p.n.includes(null);
      let less, sure = false;
      const extra = () => {
        less = el('button', { type: 'button', disabled: !spare(), onclick: () => { p.n.splice(p.n.lastIndexOf(null), 1); draw(); done(); } }, ...lab('x', 'Quitar una casilla vacía'));
        // Si ya hay notas puestas, pide un segundo toque.
        const del = el('button', { type: 'button', className: 'danger', onclick: () => { if (!sure && p.n.some(v => v !== null)) { sure = true; del.replaceChildren(...lab('trash', 'Toca otra vez para eliminar')); return; } m.parts.splice(m.parts.indexOf(p), 1); r.remove(); done(); } }, ...lab('trash', 'Eliminar'));
        return el('div', { className: 'extra' }, el('label', {}, 'Nota mínima para hacer media', box(`Nota mínima de ${what()}`, p.min, 10, x => { if (x) p.min = x; else delete p.min; }, 'No')), less, del);
      };
      r.replaceChildren(el('div', { className: 'head' }, name, el('label', { className: 'pc' }, box(`Cuánto vale ${what()}, en porcentaje`, p.w, 100, x => { p.w = x; }, '0'), '%'), dots), el('div', { className: 'cells' }, ...cells, plus), ...(p.open ? [extra()] : []));
    };
    draw(); return r;
  }
  const want = el('label', { className: 'goal' }, 'Quiero sacar un', goal);
  list.append(...m.parts.map(row)); show();
  const all = el('div', { className: 'marks', onkeydown: e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); } } }, top, want, list, ideas);
  return all;
}
