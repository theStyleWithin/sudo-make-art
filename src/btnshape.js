// Settings > Tool buttons: pick the shape of the artist's tool shed buttons (the Text, Styles, Pens... buttons in Design, in the panel and in floating
// toolboxes): square, circle, octagon or hexagon. Remembered for this account on this device. Original code for this project.
(() => {
'use strict';
const KEY = 'sma-btnshape', CKEY = 'sma-btncorner', SHAPES = [['square', 'Square'], ['circle', 'Circle'], ['octagon', 'Octagon'], ['hexagon', 'Hexagon']];
const get = () => { try { const v = localStorage.getItem(KEY); return SHAPES.some(s => s[0] === v) ? v : 'square'; } catch (e) { return 'square'; } };
const tip = () => document.querySelectorAll('#tools button').forEach(b => { if (!b.title) { const t = b.querySelector('small'); if (t) b.title = t.textContent; } }); // names stay readable on hover when a shape hides the label
const getC = () => { try { return localStorage.getItem(CKEY) === 'sharp' ? 'sharp' : 'curved'; } catch (e) { return 'curved'; } };
const setC = v => { try { v === 'curved' ? localStorage.removeItem(CKEY) : localStorage.setItem(CKEY, v); } catch (e) { /* not remembered */ } document.body.dataset.btncorner = v; };
const CK = 'sma-tbcolor', DEFC = { bg: '#32343f', fg: '#e8e9ee', on: '#8b5cf6' };
const PRESETS = [['Default', null], ['Violet', { bg: '#4c3a8a', fg: '#ffffff', on: '#c084fc' }], ['Mint', { bg: '#1f4d45', fg: '#e8fff8', on: '#34d399' }], ['Sunset', { bg: '#6b2d3a', fg: '#fff0e8', on: '#fb923c' }], ['Paper', { bg: '#e8e6df', fg: '#222222', on: '#8b5cf6' }], ['Night', { bg: '#0f1117', fg: '#9aa0b4', on: '#38bdf8' }],
  ['Bold red', { bg: '#e11d48', fg: '#ffffff', on: '#fde047' }], ['Bold blue', { bg: '#1d4ed8', fg: '#ffffff', on: '#fde047' }], ['Bold yellow', { bg: '#facc15', fg: '#111111', on: '#dc2626' }], ['Bold green', { bg: '#16a34a', fg: '#ffffff', on: '#fde047' }],
  ['Glass', { bg: '#ffffff', fg: '#ffffff', on: '#8b5cf6', a: 0.18 }], ['Clear', { bg: '#000000', fg: '#ffffff', on: '#8b5cf6', a: 0 }]];
const getCol = () => { try { const j = JSON.parse(localStorage.getItem(CK) || 'null'); if (j && (j.a === undefined || (j.a >= 0 && j.a <= 1)) && /^#[0-9a-f]{6}$/i.test(j.bg) && /^#[0-9a-f]{6}$/i.test(j.fg) && /^#[0-9a-f]{6}$/i.test(j.on)) return j; } catch (e) { /* default */ } return null; };
const paintCol = c => { const b = document.body; if (c) { b.dataset.tbcolor = '1'; const a = c.a === undefined ? 1 : c.a, rgb = [1, 3, 5].map(i => parseInt(c.bg.slice(i, i + 2), 16)).join(','); b.style.setProperty('--tb-bg', a >= 1 ? c.bg : `rgba(${rgb},${a})`); b.dataset.tbclear = a < 1 ? '1' : ''; b.style.setProperty('--tb-line', c.fg + '59'); b.style.setProperty('--tb-fg', c.fg); b.style.setProperty('--tb-on', c.on); } else { delete b.dataset.tbcolor; delete b.dataset.tbclear; ['--tb-bg', '--tb-fg', '--tb-on', '--tb-line'].forEach(k => b.style.removeProperty(k)); } };
const setCol = c => { try { c ? localStorage.setItem(CK, JSON.stringify(c)) : localStorage.removeItem(CK); } catch (e) { /* not remembered */ } paintCol(c); };
const apply = v => { paintCol(getCol()); document.body.dataset.btnshape = v; document.body.dataset.btncorner = getC(); tip(); window.dispatchEvent(new Event('resize')); };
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
  const cbox = el('div', { class: 'bs-colors' }), pre = el('div', { class: 'bs-presets' });
  const drawCol = () => { const c = getCol() || DEFC; cbox.replaceChildren(...[['bg', 'Button colour'], ['fg', 'Icon and text'], ['on', 'Selected tool']].map(([k, label]) => el('label', { class: 'bs-pick' }, el('input', { type: 'color', value: c[k], oninput: e => { setCol({ ...(getCol() || DEFC), [k]: e.target.value }); }, onchange: drawCol }), el('span', {}, label))), el('label', { class: 'bs-pick bs-see' }, el('input', { type: 'range', min: 0, max: 95, step: 5, value: Math.round((1 - (c.a === undefined ? 1 : c.a)) * 100), oninput: e => { setCol({ ...(getCol() || DEFC), a: 1 - e.target.value / 100 }); e.target.nextSibling.textContent = e.target.value + '% see-through'; } }), el('span', {}, Math.round((1 - (c.a === undefined ? 1 : c.a)) * 100) + '% see-through')));
    pre.replaceChildren(...PRESETS.map(([n, v]) => el('button', { type: 'button', class: 'bs-pre', title: n, onclick: () => { setCol(v); drawCol(); } }, el('i', { style: `background:${(v || DEFC).bg};color:${(v || DEFC).fg};box-shadow:inset 0 -3px 0 ${(v || DEFC).on}` }, 'T'), el('small', {}, n)))); };
  drawCol();
  row.addEventListener('change', paintC); paintC(); body.append(el('h3', { class: 'q-h' }, 'Corners'), note, crow, el('h3', { class: 'q-h' }, 'Colours'), el('p', { class: 'set-note' }, 'Pick a ready-made set, or choose your own colours. The Default set puts everything back.'), pre, cbox);
}
(window.SMA_SETTINGS_TABS = window.SMA_SETTINGS_TABS || []).push({ id: 'toolbuttons', label: 'Tool buttons', render });
window.SMA_BTNSHAPE = { get, set };
})();
