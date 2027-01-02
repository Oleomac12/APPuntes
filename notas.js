// Calcular la nota de una asignatura. Se guarda en la propia asignatura: folder.marks = {goal, parts: [{id, name, w, n, min?}]}.
// w: lo que vale la parte, en %. n: una casilla por examen, entrega…; null = todavía sin nota. min: nota mínima para hacer media.
// v: cuánto vale cada casilla, si no valen todas lo mismo.
// t: el nombre de cada casilla (Parcial, Final…), si lo tiene. b: la casilla que puede contar sola: la parte vale lo mejor entre todas juntas y solo esa.
// Las cuentas (`reckon`, `tell`) no usan la pantalla: se prueban solas (pruebas/nota.mjs).
const ask = 1e-9, up = v => Math.ceil(v * 100 - ask) / 100, near = v => Math.round(v * 100) / 100;
export const say = v => String(near(v)).replace('.', ',');
// '' = vacío (null); algo que no es un número entre 0 y `max` = NaN.
export const read = (t, max = 10) => { t = t.trim().replace(',', '.'); if (!t) return null; const v = /^(\d+\.?\d*|\.\d+)$/.test(t) ? +t : NaN; return v <= max ? v : NaN; };
// Qué trozo de la parte es cada casilla (suman 1). Con `v` cuenta la proporción, así que vale ponerlo en % de la asignatura, en % de la parte o en puntos.
// Una casilla sin su valor cuenta como la media de las demás.
export function share(p) {
  const k = p.n.length, set = (p.v || []).filter(x => x !== null && x !== undefined), mid = set.length ? set.reduce((a, b) => a + b, 0) / set.length : 1;
  const v = p.n.map((_, i) => p.v?.[i] ?? mid), all = v.reduce((a, b) => a + b, 0); return all ? v.map(x => x / all) : v.map(() => 1 / k);
}
// Nombre de una casilla: el suyo o, si no tiene, «Examen 1», «Entrega 2»…
const UNIT = { exámenes: 'Examen', entregas: 'Entrega', prácticas: 'Práctica', trabajos: 'Trabajo' };
export const cellName = (p, k) => p.t?.[k]?.trim() || `${UNIT[p.name.trim().toLocaleLowerCase('es')] || 'Nota'} ${k + 1}`;
export const solo = p => Number.isInteger(p.b) && p.b < p.n.length && p.n.length > 1;
// Con la nota de la que puede contar sola ya puesta, lo que siga vacío cuenta como 0: quien no hizo el parcial se queda con el final.
const settled = p => solo(p) && p.n[p.b] !== null ? p.n.map(x => x ?? 0) : p.n;
// Nota de la parte entera, con `x` en todo lo que falta.
export function score(p, x = 0) { const s = share(p), n = settled(p).map(v => v ?? x), all = n.reduce((a, v, i) => a + s[i] * v, 0); return solo(p) ? Math.max(all, n[p.b]) : all; }
// Media de lo que ya tiene nota en una parte, o null.
export function mean(p) {
  const s = share(p), n = settled(p); if (!n.includes(null)) return score(p);
  let has = 0, sum = 0, some = false; n.forEach((x, i) => { if (x !== null) { some = true; has += s[i]; sum += s[i] * x; } }); return some ? has ? sum / has : n.find(x => x !== null) : null;
}
// «Si sigo así»: lo que queda de cada parte, con la media que se lleva en ella. Lo que aún no tiene ninguna nota se queda vacío.
export const going = m => ({ ...m, parts: m.parts.map(p => { const a = mean(p); return a === null ? p : { ...p, n: settled(p).map(x => x ?? a) }; }) });
export const canGo = m => m.parts.some(p => p.w && settled(p).includes(null) && mean(p) !== null);
// Qué hay que sacar en todo lo que falta para que f(x), que nunca baja, llegue a `to`: 0 si ya está, Infinity si ni con un 10.
function solve(f, to) { if (f(0) >= to - ask) return 0; if (f(10) < to - ask) return Infinity; let a = 0, b = 10; for (let i = 0; i < 60; i++) { const c = (a + b) / 2; f(c) >= to ? b = c : a = c; } return b; }
export function reckon({ goal = 5, parts = [] } = {}) {
  let total = 0, done = 0, got = 0; const low = [], wait = [], open = [];
  for (const p of parts) {
    const w = p.w || 0, s = share(p), n = settled(p), left = n.filter(x => x === null).length; let has = 0, sum = 0; n.forEach((x, i) => { if (x !== null) { has += s[i]; sum += s[i] * x; } });
    total += w; done += w * (left ? has : 1); got += w * (left ? sum : score(p));
    if (w && left) open.push({ p, left, at: n.indexOf(null) });
    if (!p.min || !w) continue;
    const need = solve(x => score(p, x), p.min); if (need === Infinity) low.push(p); else if (need > ask) wait.push({ p, left, need: up(need) });
  }
  const rest = 100 - done, gap = Math.max(0, 100 - total), all = x => parts.reduce((a, p) => a + (p.w || 0) * score(p, x), gap * x); // rest: lo que aún no tiene nota, también lo que falta por repartir
  return { goal, total: near(total), now: done > ask ? got / done : null, final: got / 100, rest, sure: all(0) / 100, best: all(10) / 100, need: rest > ask ? solve(all, goal * 100) : null, low, wait, open };
}
// Lo que se lee arriba: [frase principal, detalles, tono, frase para el inicio]. `plan`: contando con seguir así.
export function tell(marks, plan) {
  const r = reckon(plan ? going(marks) : marks), real = reckon(marks), g = say(r.goal), more = [], so = plan ? 'Si sigues así, ' : '', cap = t => so ? so + t : t[0].toUpperCase() + t.slice(1);
  const out = (head, rest, tone, tail = '') => [head, rest, tone, head + tail];
  if (!r.total) return out('', ['Añade lo que puntúa y cuánto vale cada cosa.'], '');
  if (r.total > 100) return out(`Los porcentajes suman ${say(r.total)} %`, [`Sobra un ${say(r.total - 100)} %. Baja alguno para que sumen 100.`], 'bad');
  const gap = r.total < 100 ? [`Falta por repartir un ${say(100 - r.total)} %.`] : [], now = real.now === null || real.rest <= ask ? [] : [`Hasta ahora llevas un ${say(real.now)} de media.`];
  for (const p of r.low) more.push(`En ${p.name} no llegas al ${say(p.min)} que hace falta para hacer media.`);
  if (r.rest <= ask) return out(plan ? `Si sigues así, acabarás con un ${say(r.final)}` : `Nota final: ${say(r.final)}`, [...more, ...now], r.low.length || near(r.final) < r.goal ? 'bad' : 'good', r.low.length ? ', pero sin llegar a un mínimo' : '');
  if (r.low.length) return out(plan ? 'Si sigues así, no haría media' : 'Así no haría media', [...more, ...now, ...gap], 'bad');
  if (r.need > 10 + ask) return out(cap(`ya no se llega al ${g}`), [`Como mucho, un ${say(Math.floor(r.best * 100 + 1e-7) / 100)}.`, ...now, ...gap], 'bad');
  // Si solo queda una parte, su mínimo ya va dentro de la nota que se pide.
  const one = !gap.length && r.open.length === 1 && r.open[0], floor = one && r.wait[0], need = Math.max(r.need, floor ? floor.need : 0), waits = floor ? [] : r.wait;
  for (const { p, left, need } of waits) more.push(`En ${p.name} necesitas al menos un ${say(need)}${left > 1 ? ' de media' : ''} para llegar al mínimo.`);
  if (floor && floor.need > r.need) more.push(`Es por el mínimo de ${one.p.name}.`);
  const tail = waits.map(x => ` y al menos un ${say(x.need)} en ${x.p.name}`).join('');
  if (need <= ask) return waits.length ? out(cap(`ya tienes puntos para el ${g}`), [...more, ...now, ...gap], '', waits.map(x => `, pero necesitas un ${say(x.need)} en ${x.p.name}`).join('')) : out(cap(`el ${g} ya lo tienes`), [...now, ...gap], 'good');
  return out(cap(`para ${r.goal === 5 ? 'aprobar' : `sacar un ${g}`} necesitas un ${say(up(need))}${one && one.left === 1 ? ` en ${one.p.name}${one.p.n.length > 1 ? ` (${cellName(one.p, one.at)})` : ''}` : one ? ` de media en ${one.p.name}` : ' de media en lo que queda'}`), [...more, ...now, ...gap], '', tail);
}
// Línea de la asignatura en el inicio, o '' si no hay nada que decir.
export const lineOf = f => f?.marks ? tell(f.marks)[3] : '';

const IDEAS = ['Exámenes', 'Entregas', 'Prácticas', 'Trabajo'];
// El contenido de la ventana. `save` recibe las notas enteras cada vez que cambia algo (o null si ya no hay nada).
export function marksPanel(marks, { el, lab, ico, uid, swap }, save) {
  const m = { goal: 5, ...marks, parts: (marks?.parts || []).map(p => ({ ...p, n: [...p.n], ...(p.v ? { v: [...p.v] } : {}), ...(p.t ? { t: [...p.t] } : {}) })) };
  const top = el('div', { className: 'sum' }), list = el('div', { className: 'scoreds' }), ideas = el('div', { className: 'ideas' }); let plan = false;
  const same = el('button', { type: 'button', onclick: () => { plan = !plan; show(); } });
  const goal = el('select', { ariaLabel: 'Nota que quieres sacar', onchange: () => { m.goal = +goal.value; done(); } }, ...[5, 6, 7, 8, 9, 10].map(v => el('option', { value: v, textContent: v, selected: v === m.goal })));
  // De 0 a 10: lo ganado, lo que queda por decidir y una raya en la nota que se quiere.
  const gauge = r => { const a = el('i'), b = el('i'), c = el('u'); a.style.width = `${r.sure * 10}%`; b.style.width = `${(r.best - r.sure) * 10}%`; c.style.left = `${r.goal * 10}%`;
    return [el('div', { className: 'gauge', ariaHidden: 'true' }, a, b, c), el('span', { textContent: r.rest > ask ? `Puntos seguros: ${say(r.sure)}. Máximo: ${say(Math.floor(r.best * 100 + 1e-7) / 100)}.` : '' })]; };
  const show = () => {
    if (!canGo(m)) plan = false; same.hidden = !canGo(m); same.setAttribute('aria-pressed', plan); same.replaceChildren(...lab(plan ? 'x' : 'next', plan ? 'Quitar la previsión' : 'Si sigo así'));
    for (const r of list.children) r.fill();
    const [head, rest, tone] = tell(m, plan), r = reckon(plan ? going(m) : m); top.dataset.tone = tone; top.replaceChildren(...(head ? [el('b', { textContent: head })] : []), ...rest.map(t => el('span', { textContent: t })), ...(r.total && r.total <= 100 && r.now !== null ? gauge(r) : []));
    want.hidden = !m.parts.length;
    const full = reckon(m).total >= 100, used = new Set(m.parts.map(p => p.name));
    ideas.replaceChildren(...(full ? [] : IDEAS.filter(n => !used.has(n))).concat('Otra cosa').map(n => el('button', { type: 'button', onclick: () => add(IDEAS.includes(n) ? n : '') }, ...lab('plus', n))));
  };
  const done = () => { show(); save(m.parts.length ? { goal: m.goal, parts: m.parts.map(({ open, t, ...p }) => ({ ...p, name: p.name.trim() || 'Sin nombre', ...(t?.some(x => x?.trim()) ? { t: t.map(x => x?.trim() || null) } : {}) })) } : null); };
  // Casilla para un número. Lo que no vale se marca en rojizo y no cuenta.
  const box = (label, v, max, set, hint = '–') => { const i = el('input', { className: 'num', value: v === null || v === undefined ? '' : say(v), ariaLabel: label, placeholder: hint, inputMode: 'decimal', autocomplete: 'off', maxLength: 5, onfocus: () => i.select(), oninput: () => { const x = read(i.value, max), bad = Number.isNaN(x); i.setAttribute('aria-invalid', bad); set(bad ? null : x); done(); } }); return i; };
  function add(name) { const p = { id: uid(), name, w: null, ...(name === 'Exámenes' ? { n: [null, null], t: ['Parcial', 'Final'] } : { n: [null] }) }; m.parts.push(p); const r = row(p); list.append(r); done(); r.querySelector(name ? '.pc input' : '.nm').focus(); r.scrollIntoView({ block: 'nearest' }); }
  function row(p) {
    const r = el('div', { className: 'scored' }); let cells = [], names = [], hint, avg, rule; const what = () => p.name || 'esta parte', exam = () => /ex[aá]m/i.test(p.name);
    const drop = k => { p.n.splice(k, 1); p.v?.splice(k, 1); p.t?.splice(k, 1); if (p.b === k) delete p.b; else if (p.b > k) p.b--; draw(); done(); };
    const draw = () => {
      const name = el('input', { className: 'nm', value: p.name === 'Sin nombre' ? '' : p.name, placeholder: 'Nombre', ariaLabel: 'Nombre', maxLength: 40, autocomplete: 'off', oninput: () => { p.name = name.value; done(); } });
      const dots = el('button', { type: 'button', className: 'icon', ariaLabel: `Opciones de ${what()}`, onclick: () => { p.open = !p.open; draw(); r.fill(); } }, ico(p.open ? 'check' : 'more')); dots.setAttribute('aria-expanded', !!p.open);
      cells = []; names = [];
      const cols = p.n.map((v, k) => {
        const c = box(`Nota ${k + 1} de ${what()}`, v, 10, x => { p.n[k] = x; }, 'Nota'), t = el('input', { className: 'tag', value: p.t?.[k] || '', ariaLabel: `Nombre de la nota ${k + 1} de ${what()}`, maxLength: 24, autocomplete: 'off', oninput: () => { p.t ??= p.n.map(() => null); p.t[k] = t.value; done(); } });
        cells.push(c); names.push(t); let sure = false;
        // Con las opciones abiertas, cada casilla se puede quitar. Si tiene nota, pide un segundo toque.
        const no = p.open && p.n.length > 1 && el('button', { type: 'button', className: 'off', ariaLabel: `Quitar ${cellName(p, k)}`, onclick: () => { if (p.n[k] !== null && !sure) { sure = true; no.classList.add('danger'); no.replaceChildren(ico('trash')); return; } drop(k); } }, ico('x'));
        return el('div', { className: 'cell' }, t, c, ...(p.v ? [el('label', {}, el('small', { textContent: 'vale' }), box(`Cuánto vale la nota ${k + 1} de ${what()}`, p.v[k], 100, x => { p.v[k] = x; }, '='))] : []), ...(no ? [no] : []));
      });
      const plus = el('button', { type: 'button', className: 'icon', ariaLabel: `Añadir otra nota a ${what()}`, onclick: () => { p.n.push(null); p.v?.push(null); p.t?.push(null); draw(); done(); cells.at(-1).focus(); } }, ico('plus'));
      rule = el('select', { ariaLabel: `Cómo cuenta ${what()}`, onchange: () => { if (rule.value) p.b = +rule.value; else delete p.b; done(); } }, el('option', { value: '', textContent: 'Todas las notas' }), ...p.n.map((_, k) => el('option', { value: k })));
      // En los exámenes la regla del máximo está a la vista; en lo demás, en las opciones.
      const way = el('label', { className: 'way' }, 'Cuenta', rule), seen = p.n.length > 1 && (exam() || solo(p));
      const extra = () => {
        let sure = false; const del = el('button', { type: 'button', className: 'danger', onclick: () => { if (!sure && p.n.some(v => v !== null)) { sure = true; del.replaceChildren(...lab('trash', 'Toca otra vez para eliminar')); return; } m.parts.splice(m.parts.indexOf(p), 1); r.remove(); done(); } }, ...lab('trash', 'Eliminar'));
        return el('div', { className: 'extra' }, ...(p.n.length > 1 && !seen ? [way] : []), ...(p.n.length > 1 || p.v ? [swap('No todas valen lo mismo', '', !!p.v, v => { if (v) p.v = p.n.map(() => null); else delete p.v; draw(); done(); })] : []),
          el('label', { className: 'way' }, 'Nota mínima para hacer media', box(`Nota mínima de ${what()}`, p.min, 10, x => { if (x) p.min = x; else delete p.min; }, 'No')), del);
      };
      r.replaceChildren(el('div', { className: 'head' }, el('div', {}, name, avg = el('small')), el('label', { className: 'pc' }, box(`Cuánto vale ${what()}, en porcentaje`, p.w, 100, x => { p.w = x; }, '0'), '%'), dots), el('div', { className: 'cells' }, ...cols, plus), ...(seen ? [way] : []), hint = el('small', { className: 'hint' }), ...(p.open ? [extra()] : []));
    };
    // Las notas que saldrían al seguir así van en azul dentro de las casillas vacías: no son notas ni se guardan.
    r.fill = () => {
      const a = mean(p), gone = solo(p) && p.n[p.b] !== null; cells.forEach((c, k) => { const on = plan && a !== null && p.n[k] === null && !gone; c.placeholder = on ? say(a) : 'Nota'; c.classList.toggle('guess', on); });
      names.forEach((t, k) => { t.placeholder = cellName({ ...p, t: null }, k); t.parentNode.style.width = `${Math.min(190, Math.max(88, (t.value || t.placeholder).length * 7.4 + (p.open ? 44 : 10)))}px`; }); p.n.forEach((_, k) => { rule.options[k + 1].textContent = `Lo mejor: todas o solo «${cellName(p, k)}»`; }); rule.value = solo(p) ? p.b : '';
      avg.hidden = a === null || p.n.length < 2; avg.textContent = a === null ? '' : p.n.includes(null) && !gone ? `Llevas un ${say(a)}` : `Nota: ${say(a)}`;
      const set = p.v?.every(x => x !== null), sum = set ? p.v.reduce((x, y) => x + y, 0) : 0, text = [];
      if (p.v && !(set && near(sum) === p.w)) text.push(set && p.w && sum ? `De la nota final: ${share(p).map(x => say(x * p.w) + ' %').join(', ')}.` : 'Pon lo que vale cada una, en % o en puntos. Si dejas alguna vacía, cuenta como la media de las demás.');
      if (gone) { const all = score({ ...p, n: p.n.map(x => x ?? 0), b: undefined }), own = p.n[p.b]; text.push(`Todas juntas dan un ${say(all)} y solo «${cellName(p, p.b)}», un ${say(own)}. Cuenta el ${say(Math.max(all, own))}.`, ...(p.n.includes(null) ? ['Lo que está vacío cuenta como 0.'] : [])); }
      else if (solo(p)) text.push(`Cuando pongas «${cellName(p, p.b)}», se queda lo que te salga mejor.`);
      hint.hidden = !text.length; hint.textContent = text.join(' ');
    };
    draw(); return r;
  }
  const want = el('label', {}, 'Quiero un', goal);
  list.append(...m.parts.map(row)); show();
  return el('div', { className: 'marks', onkeydown: e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); } } }, top, el('div', { className: 'goal' }, want, same), list, ideas);
}
