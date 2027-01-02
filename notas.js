// Calcular la nota de una asignatura. Se guarda en la propia asignatura: folder.marks = {goal, parts: [{id, name, w, n, min?}]}.
// w: lo que vale la parte, en %. n: una casilla por examen, entrega…; null = todavía sin nota. min: nota mínima para hacer media.
// v: cuánto vale cada casilla, si no valen todas lo mismo.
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
// Media de lo que ya tiene nota en una parte, o null.
export function mean(p) { const s = share(p); let has = 0, sum = 0, some = false; p.n.forEach((x, i) => { if (x !== null) { some = true; has += s[i]; sum += s[i] * x; } }); return some ? has ? sum / has : p.n.find(x => x !== null) : null; }
// «Si sigo así»: lo que queda de cada parte, con la media que se lleva en ella. Lo que aún no tiene ninguna nota se queda vacío.
export const going = m => ({ ...m, parts: m.parts.map(p => { const a = mean(p); return a === null ? p : { ...p, n: p.n.map(x => x ?? a) }; }) });
export const canGo = m => m.parts.some(p => p.w && p.n.includes(null) && mean(p) !== null);
export function reckon({ goal = 5, parts = [] } = {}) {
  let total = 0, done = 0, got = 0; const low = [], wait = [], open = [];
  for (const p of parts) {
    const w = p.w || 0, s = share(p), left = p.n.filter(x => x === null).length; let has = 0, sum = 0; p.n.forEach((x, i) => { if (x !== null) { has += s[i]; sum += s[i] * x; } });
    total += w; done += w * has; got += w * sum;
    if (w && left) open.push({ p, left });
    if (!p.min || !w) continue;
    const need = left && 1 - has > ask ? (p.min - sum) / (1 - has) : 0;
    if (need ? need > 10 + ask : sum < p.min - ask) low.push(p); else if (need > ask) wait.push({ p, left, need: up(need) });
  }
  const rest = 100 - done; // lo que aún no tiene nota, también lo que falta por repartir
  return { goal, total: near(total), now: done > ask ? got / done : null, final: got / 100, rest, best: (got + 10 * rest) / 100, need: rest > ask ? (goal * 100 - got) / rest : null, low, wait, open };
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
  if (r.need > 10 + ask) return out(cap(`ya no se llega al ${g}`), [`Como mucho, un ${say(Math.floor(r.best * 100 + ask) / 100)}.`, ...now, ...gap], 'bad');
  // Si solo queda una parte, su mínimo ya va dentro de la nota que se pide.
  const one = !gap.length && r.open.length === 1 && r.open[0], floor = one && r.wait[0], need = Math.max(r.need, floor ? floor.need : 0), waits = floor ? [] : r.wait;
  for (const { p, left, need } of waits) more.push(`En ${p.name} necesitas al menos un ${say(need)}${left > 1 ? ' de media' : ''} para llegar al mínimo.`);
  if (floor && floor.need > r.need) more.push(`Es por el mínimo de ${one.p.name}.`);
  const tail = waits.map(x => ` y al menos un ${say(x.need)} en ${x.p.name}`).join('');
  if (need <= ask) return waits.length ? out(cap(`ya tienes puntos para el ${g}`), [...more, ...now, ...gap], '', waits.map(x => `, pero necesitas un ${say(x.need)} en ${x.p.name}`).join('')) : out(cap(`el ${g} ya lo tienes`), [...now, ...gap], 'good');
  return out(cap(`para ${r.goal === 5 ? 'aprobar' : `sacar un ${g}`} necesitas un ${say(up(need))}${one && one.left === 1 ? ` en ${one.p.name}` : one ? ` de media en ${one.p.name}` : ' de media en lo que queda'}`), [...more, ...now, ...gap], '', tail);
}
// Línea de la asignatura en el inicio, o '' si no hay nada que decir.
export const lineOf = f => f?.marks ? tell(f.marks)[3] : '';
// Nota que se lleva, para el menú de la asignatura.
export const soFar = f => { const r = f.marks && reckon(f.marks); return r && r.now !== null && r.total <= 100 ? say(r.now) : ''; };

const IDEAS = ['Exámenes', 'Entregas', 'Prácticas', 'Trabajo'];
// El contenido de la ventana. `save` recibe las notas enteras cada vez que cambia algo (o null si ya no hay nada).
export function marksPanel(marks, { el, lab, ico, uid }, save) {
  const m = { goal: 5, ...marks, parts: (marks?.parts || []).map(p => ({ ...p, n: [...p.n], ...(p.v ? { v: [...p.v] } : {}) })) };
  const top = el('div', { className: 'sum' }), list = el('div', { className: 'scoreds' }), ideas = el('div', { className: 'ideas' }); let plan = false;
  const same = el('button', { type: 'button', onclick: () => { plan = !plan; show(); } });
  const goal = el('select', { ariaLabel: 'Nota que quieres sacar', onchange: () => { m.goal = +goal.value; done(); } }, ...[5, 6, 7, 8, 9, 10].map(v => el('option', { value: v, textContent: v, selected: v === m.goal })));
  const show = () => {
    if (!canGo(m)) plan = false; same.hidden = !canGo(m); same.setAttribute('aria-pressed', plan); same.replaceChildren(...lab(plan ? 'x' : 'next', plan ? 'Quitar la previsión' : 'Si sigo así'));
    for (const r of list.children) r.fill();
    const [head, rest, tone] = tell(m, plan); top.dataset.tone = tone; top.replaceChildren(...(head ? [el('b', { textContent: head })] : []), ...rest.map(t => el('span', { textContent: t })));
    want.hidden = !m.parts.length;
    const full = reckon(m).total >= 100, used = new Set(m.parts.map(p => p.name));
    ideas.replaceChildren(...(full ? [] : IDEAS.filter(n => !used.has(n))).concat('Otra cosa').map(n => el('button', { type: 'button', onclick: () => add(IDEAS.includes(n) ? n : '') }, ...lab('plus', n))));
  };
  const done = () => { show(); save(m.parts.length ? { goal: m.goal, parts: m.parts.map(({ open, ...p }) => ({ ...p, name: p.name.trim() || 'Sin nombre' })) } : null); };
  // Casilla para un número. Lo que no vale se marca en rojizo y no cuenta.
  const box = (label, v, max, set, hint = '–') => { const i = el('input', { value: v === null || v === undefined ? '' : say(v), ariaLabel: label, placeholder: hint, inputMode: 'decimal', autocomplete: 'off', maxLength: 5, onfocus: () => i.select(), oninput: () => { const x = read(i.value, max), bad = Number.isNaN(x); i.setAttribute('aria-invalid', bad); set(bad ? null : x); done(); } }); return i; };
  function add(name) { const p = { id: uid(), name, w: null, n: [null] }; m.parts.push(p); const r = row(p); list.append(r); done(); r.querySelector(name ? '.pc input' : '.nm').focus(); r.scrollIntoView({ block: 'nearest' }); }
  function row(p) {
    const r = el('div', { className: 'scored' }); let cells = [], hint; const what = () => p.name || 'esta parte';
    const draw = () => {
      const name = el('input', { className: 'nm', value: p.name === 'Sin nombre' ? '' : p.name, placeholder: 'Nombre', ariaLabel: 'Nombre', maxLength: 40, autocomplete: 'off', oninput: () => { p.name = name.value; done(); } });
      const dots = el('button', { type: 'button', className: 'icon', ariaLabel: `Opciones de ${what()}`, onclick: () => { p.open = !p.open; draw(); r.fill(); } }, ico('more')); dots.setAttribute('aria-expanded', !!p.open);
      cells = p.n.map((v, k) => box(`Nota ${k + 1} de ${what()}`, v, 10, x => { p.n[k] = x; if (less) less.disabled = !spare(); }, 'Nota'));
      const plus = el('button', { type: 'button', className: 'icon', ariaLabel: `Añadir otra nota a ${what()}`, onclick: () => { p.n.push(null); p.v?.push(null); draw(); done(); cells.at(-1).focus(); } }, ico('plus'));
      const spare = () => p.n.length > 1 && p.n.includes(null);
      let less, sure = false;
      const extra = () => {
        less = el('button', { type: 'button', disabled: !spare(), onclick: () => { const k = p.n.lastIndexOf(null); p.n.splice(k, 1); p.v?.splice(k, 1); draw(); done(); } }, ...lab('x', 'Quitar una casilla vacía'));
        // Si ya hay notas puestas, pide un segundo toque.
        const del = el('button', { type: 'button', className: 'danger', onclick: () => { if (!sure && p.n.some(v => v !== null)) { sure = true; del.replaceChildren(...lab('trash', 'Toca otra vez para eliminar')); return; } m.parts.splice(m.parts.indexOf(p), 1); r.remove(); done(); } }, ...lab('trash', 'Eliminar'));
        return el('div', { className: 'extra' }, el('label', {}, 'Nota mínima para hacer media', box(`Nota mínima de ${what()}`, p.min, 10, x => { if (x) p.min = x; else delete p.min; }, 'No')),
          el('label', {}, 'No todas valen lo mismo', el('input', { type: 'checkbox', className: 'tick', checked: !!p.v, onchange: e => { if (e.target.checked) p.v = p.n.map(() => null); else delete p.v; draw(); done(); } })), less, del);
      };
      r.replaceChildren(el('div', { className: 'head' }, name, el('label', { className: 'pc' }, box(`Cuánto vale ${what()}, en porcentaje`, p.w, 100, x => { p.w = x; }, '0'), '%'), dots), el('div', { className: 'cells' }, ...cells.map((c, k) => p.v ? el('div', { className: 'two-up' }, c, el('label', {}, el('small', { textContent: 'vale' }), box(`Cuánto vale la nota ${k + 1} de ${what()}`, p.v[k], 100, x => { p.v[k] = x; }, '='))) : c), plus), hint = el('small', { className: 'hint' }), ...(p.open ? [extra()] : []));
    };
    // Las notas que saldrían al seguir así van en gris dentro de las casillas vacías: no son notas ni se guardan.
    r.fill = () => {
      const a = plan ? mean(p) : null; cells.forEach((c, k) => { const on = a !== null && p.n[k] === null; c.placeholder = on ? say(a) : 'Nota'; c.classList.toggle('guess', on); });
      const set = p.v?.every(x => x !== null), sum = set ? p.v.reduce((x, y) => x + y, 0) : 0; hint.hidden = !p.v || set && near(sum) === p.w;
      hint.textContent = set && p.w && sum ? `De la nota final: ${share(p).map(x => say(x * p.w) + ' %').join(', ')}.` : 'Pon lo que vale cada una, en % o en puntos. Si dejas alguna vacía, cuenta como la media de las demás.';
    };
    draw(); return r;
  }
  const want = el('label', {}, 'Quiero sacar un', goal);
  list.append(...m.parts.map(row)); show();
  const all = el('div', { className: 'marks', onkeydown: e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); } } }, top, el('div', { className: 'goal' }, want, same), list, ideas);
  return all;
}
