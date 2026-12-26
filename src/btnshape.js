// Settings > Tool buttons: pick the shape of the artist's tool shed buttons (the Text, Styles, Pens... buttons in Design, in the panel and in floating
// toolboxes): square, circle, octagon or hexagon. Remembered for this account on this device. Original code for this project.
(() => {
'use strict';
const KEY = 'sma-btnshape', SHAPES = [['square', 'Square'], ['circle', 'Circle'], ['octagon', 'Octagon'], ['hexagon', 'Hexagon']];
const get = () => { try { const v = localStorage.getItem(KEY); return SHAPES.some(s => s[0] === v) ? v : 'square'; } catch (e) { return 'square'; } };
const tip = () => document.querySelectorAll('#tools button').forEach(b => { if (!b.title) { const t = b.querySelector('small'); if (t) b.title = t.textContent; } }); // names stay readable on hover when a shape hides the label
const apply = v => { document.body.dataset.btnshape = v; tip(); window.dispatchEvent(new Event('resize')); };
const set = v => { try { v === 'square' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, v); } catch (e) { /* not remembered */ } apply(v); };
apply(get()); document.addEventListener('sma-rail-ready', tip);
const el = (t, a, ...k) => { const e = document.createElement(t); for (const n in a || {}) n === 'class' ? e.className = a[n] : e[n] = a[n]; e.append(...k.filter(Boolean)); return e; };
function render(body) {
  body.append(el('p', { class: 'set-note' }, 'Choose the shape of the tool buttons in Design: the Text, Styles, Pens, Shapes buttons and the floating toolboxes you make from them.'));
  const row = el('div', { class: 'bs-row' }), paint = () => { const cur = get(); row.replaceChildren(...SHAPES.map(([id, name]) => el('label', { class: 'bs-opt' + (id === cur ? ' on' : '') },
    el('input', { type: 'radio', name: 'btnshape', value: id, checked: id === cur, onchange: () => { set(id); paint(); } }),
    el('span', { class: 'bs-sample', 'data-shape': id }, el('i', {}, 'T'), el('small', {}, 'Text')), el('b', {}, name)))); };
  paint(); body.append(row);
}
(window.SMA_SETTINGS_TABS = window.SMA_SETTINGS_TABS || []).push({ id: 'toolbuttons', label: 'Tool buttons', render });
window.SMA_BTNSHAPE = { get, set };
})();
