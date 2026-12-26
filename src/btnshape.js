// Settings > Tool buttons: pick the shape of the artist's tool shed buttons (the Text, Styles, Pens... buttons in Design, in the panel and in floating
// toolboxes): square, circle, octagon or hexagon. Remembered for this account on this device. Original code for this project.
(() => {
'use strict';
const KEY = 'sma-btnshape', CKEY = 'sma-btncorner', SHAPES = [['square', 'Square'], ['circle', 'Circle'], ['octagon', 'Octagon'], ['hexagon', 'Hexagon']];
const get = () => { try { const v = localStorage.getItem(KEY); return SHAPES.some(s => s[0] === v) ? v : 'square'; } catch (e) { return 'square'; } };
const tip = () => document.querySelectorAll('#tools button').forEach(b => { if (!b.title) { const t = b.querySelector('small'); if (t) b.title = t.textContent; } }); // names stay readable on hover when a shape hides the label
const getC = () => { try { return localStorage.getItem(CKEY) === 'sharp' ? 'sharp' : 'curved'; } catch (e) { return 'curved'; } };
const setC = v => { try { v === 'curved' ? localStorage.removeItem(CKEY) : localStorage.setItem(CKEY, v); } catch (e) { /* not remembered */ } document.body.dataset.btncorner = v; };
const apply = v => { document.body.dataset.btnshape = v; document.body.dataset.btncorner = getC(); tip(); window.dispatchEvent(new Event('resize')); };
const set = v => { try { v === 'square' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, v); } catch (e) { /* not remembered */ } apply(v); };
apply(get()); document.addEventListener('sma-rail-ready', tip);
const el = (t, a, ...k) => { const e = document.createElement(t); for (const n in a || {}) n === 'class' ? e.className = a[n] : e[n] = a[n]; e.append(...k.filter(Boolean)); return e; };
function render(body) {
  body.append(el('p', { class: 'set-note' }, 'Choose the shape of the tool buttons in Design: the Text, Styles, Pens, Shapes buttons and the floating toolboxes you make from them.'));
  const row = el('div', { class: 'bs-row' }), paint = () => { const cur = get(); row.replaceChildren(...SHAPES.map(([id, name]) => el('label', { class: 'bs-opt' + (id === cur ? ' on' : '') },
    el('input', { type: 'radio', name: 'btnshape', value: id, checked: id === cur, onchange: () => { set(id); paint(); } }),
    el('span', { class: 'bs-sample', 'data-shape': id }, el('i', {}, 'T'), el('small', {}, 'Text')), el('b', {}, name)))); };
  paint(); body.append(row);
  const note = el('p', { class: 'set-note' }), crow = el('div', { class: 'bs-row bs-two' });
  const paintC = () => { const cur = getC(), sq = get() === 'square'; note.textContent = sq ? 'Curved is the usual rounded look. Sharp makes square corners.' : 'Corner style applies to square buttons. Circles are round, and octagons and hexagons already have straight edges.'; crow.classList.toggle('off', !sq);
    crow.replaceChildren(...[['curved', 'Curved corners'], ['sharp', 'Sharp corners']].map(([id, name]) => el('label', { class: 'bs-opt' + (id === cur ? ' on' : '') },
      el('input', { type: 'radio', name: 'btncorner', value: id, checked: id === cur, onchange: () => { setC(id); paintC(); } }), el('span', { class: 'bs-sample', 'data-shape': 'square', 'data-corner': id }, el('i', {}, 'T'), el('small', {}, 'Text')), el('b', {}, name)))); };
  row.addEventListener('change', paintC); paintC(); body.append(el('h3', { class: 'q-h' }, 'Corners'), note, crow);
}
(window.SMA_SETTINGS_TABS = window.SMA_SETTINGS_TABS || []).push({ id: 'toolbuttons', label: 'Tool buttons', render });
window.SMA_BTNSHAPE = { get, set };
})();
