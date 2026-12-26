// Settings > Look: colours for the whole app. Pick a ready-made theme or your own colours, give every app (Design, Video, Manga...) its own colour,
// add a soft glow, make the panels see-through, or put one of your pictures behind everything (the picture is not copied: the app remembers
// where it is). Remembered for this account on this device. Original code for this project.
(() => {
'use strict';
const KEY = 'sma-look';
const APPS = [['home', 'Home'], ['design', 'Design'], ['video', 'Video'], ['convert', 'Convert images'], ['vconvert', 'Convert videos'], ['vtrim', 'Trim video'], ['atrim', 'Trim audio'], ['live', 'Live'], ['tcg', 'TCG'], ['manga', 'Manga'],
  ['avatar', 'Avatar Pose'], ['vtuber', 'VTuber'], ['cad', 'CAD'], ['house', 'House'], ['write', 'Write'], ['tiles', 'Tiles'], ['pixels', 'Pixels'], ['music', 'Music'], ['games', 'Games'], ['vn', 'Visual Novel']];
// when "each app its own colour" is on and you have not picked one, the app's colour is the theme turned round the colour wheel by this much
const TURN = { home: 0, design: 20, video: 150, convert: 35, vconvert: 55, vtrim: 175, atrim: 195, live: 340, tcg: 300, manga: 15, avatar: 280, vtuber: 320, cad: 205, house: 95, write: 45, tiles: 120, pixels: 260, music: 225, games: 130, vn: 330 };
const DEF = { bg: '#1e1f26', panel: '#272932', acc: '#8b5cf6', fg: '#e8e9ee' };
const THEMES = [['midnight', 'Midnight (the original)', DEF], ['ocean', 'Ocean', { bg: '#0f1b27', panel: '#162739', acc: '#38bdf8', fg: '#e6f1fb' }], ['forest', 'Forest', { bg: '#101b15', panel: '#17271f', acc: '#4ade80', fg: '#e5f4ea' }],
  ['sunset', 'Sunset', { bg: '#231318', panel: '#321b23', acc: '#fb923c', fg: '#fdebe3' }], ['berry', 'Berry', { bg: '#1e1126', panel: '#2b1737', acc: '#e879f9', fg: '#f7e8fb' }], ['coffee', 'Coffee', { bg: '#1c1612', panel: '#2a211a', acc: '#f5a524', fg: '#f6ece1' }],
  ['graphite', 'Graphite', { bg: '#141517', panel: '#202226', acc: '#60a5fa', fg: '#e9eaec' }], ['rose', 'Rose', { bg: '#21121a', panel: '#311a26', acc: '#fb7185', fg: '#fde8ee' }], ['teal', 'Deep teal', { bg: '#0d1d1f', panel: '#143034', acc: '#2dd4bf', fg: '#e2f6f4' }], ['ink', 'Ink', { bg: '#0b0b10', panel: '#15151d', acc: '#a78bfa', fg: '#ececf4' }]];
const HEX = /^#[0-9a-f]{6}$/i, clampN = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
const blank = () => ({ theme: 'midnight', custom: { ...DEF }, perApp: false, apps: {}, glow: 'none', see: 0, pic: null, dim: 65 });
function get() {
  let o = blank(); try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && typeof j === 'object') {
    o.theme = j.theme === 'custom' || THEMES.some(t => t[0] === j.theme) ? j.theme : 'midnight';
    for (const k of Object.keys(DEF)) if (j.custom && HEX.test(j.custom[k])) o.custom[k] = j.custom[k];
    o.perApp = !!j.perApp; for (const [id] of APPS) if (j.apps && HEX.test(j.apps[id])) o.apps[id] = j.apps[id];
    o.glow = ['none', 'soft', 'diag'].includes(j.glow) ? j.glow : 'none'; o.see = clampN(j.see, 0, 35, 0); o.dim = clampN(j.dim, 0, 90, 65);
    if (j.pic && typeof j.pic.path === 'string' && typeof j.pic.name === 'string') o.pic = { path: j.pic.path, name: j.pic.name.slice(0, 120) };
  } } catch (e) { /* default */ }
  return o;
}
let S = get();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* not remembered */ } paint(); repaintPanels(); };

// ---- colour maths (hex <-> hsl) ----
const toHsl = hex => { const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s * 100, l * 100]; };
const toHex = (h, s, l) => { h = ((h % 360) + 360) % 360; s = Math.min(100, Math.max(0, s)) / 100; l = Math.min(100, Math.max(0, l)) / 100; const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
const shiftL = (hex, d) => { const [h, s, l] = toHsl(hex); return toHex(h, s, l + d); };
const turn = (hex, deg) => { const [h, s, l] = toHsl(hex); return toHex(h + deg, s, l); };
// the five colours you choose become the whole set (buttons, borders and the dark "wells" behind pictures follow the panel colour)
const full = b => ({ '--bg': b.bg, '--panel': b.panel, '--line': shiftL(b.panel, 9), '--btn': shiftL(b.panel, 5), '--hov': shiftL(b.panel, 3), '--well': shiftL(b.bg, -4), '--fg': b.fg, '--acc': b.acc, panelHex: b.panel });
function base() { if (S.theme === 'custom') return { ...S.custom }; const t = THEMES.find(x => x[0] === S.theme); return { ...(t ? t[2] : DEF) }; }
function forApp(id) { // the colours this app uses
  const b = base(); if (!S.perApp) return b;
  const pick = S.apps[id];
  if (pick) { const [ph] = toHsl(pick), [bh] = toHsl(b.acc), d = ph - bh; return { bg: turn(b.bg, d), panel: turn(b.panel, d), fg: b.fg, acc: pick }; }
  const d = TURN[id] || 0; return { bg: turn(b.bg, d), panel: turn(b.panel, d), fg: b.fg, acc: turn(b.acc, d) };
}
const vars = (b, see) => { const f = full(b); const o = []; for (const k in f) if (k.startsWith('--')) o.push(k + ':' + ((k === '--panel' || k === '--well') && see > 0 ? `color-mix(in srgb, ${f[k]} ${100 - see}%, transparent)` : f[k])); return o.join(';'); };
const sel = id => id === 'design' ? 'body:not([class*="-mode"])' : 'body.' + id + '-mode';
function picUrl() { return window.sma && window.sma.linked && S.pic ? window.sma.linked.url('lookbg') : ''; }
function css() {
  const plain = S.theme === 'midnight' && !S.perApp && S.glow === 'none' && !S.see && !S.pic;
  if (plain) return '';
  const out = [`:root{${vars(base(), S.see)}}`];
  if (S.perApp) APPS.forEach(([id]) => out.push(`${sel(id)}{${vars(forApp(id), S.see)}}`));
  const layers = [], url = picUrl();
  if (url) { const [h, s, l] = toHsl(base().bg), dm = (S.dim / 100).toFixed(2); const c = `hsla(${Math.round(h)},${Math.round(s)}%,${Math.max(2, Math.round(l - 4))}%,${dm})`; layers.push(`linear-gradient(${c},${c})`, `url("${url}") center/cover no-repeat`); }
  if (S.glow === 'soft') layers.push('radial-gradient(1100px 650px at 12% -8%, color-mix(in srgb, var(--acc) 22%, transparent), transparent 62%)', 'radial-gradient(900px 600px at 100% 100%, color-mix(in srgb, var(--acc) 13%, transparent), transparent 58%)');
  if (S.glow === 'diag') layers.push('linear-gradient(135deg, color-mix(in srgb, var(--acc) 20%, var(--bg)), var(--bg) 55%, color-mix(in srgb, var(--acc) 9%, var(--bg)))');
  if (layers.length) out.push(`body{background:${layers.join(',')},var(--bg)!important;background-attachment:fixed!important}`);
  return out.join('\n');
}
function paint() { let st = document.getElementById('sma-look-css'); if (!st) { st = document.createElement('style'); st.id = 'sma-look-css'; document.head.append(st); } st.textContent = css(); }
async function boot() { if (S.pic && window.sma && window.sma.linked) { try { const st = await window.sma.linked.link('lookbg', S.pic.path); if (!st) { S.pic = null; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } } } catch (e) { /* ignore */ } } paint(); }
// ---- a colour for one single panel (right-click a panel's hand tab > Colour of this panel) ----
const PK = 'sma-panelcolors'; let PC = {};
try { const j = JSON.parse(localStorage.getItem(PK) || '{}') || {}; for (const k in j) if (HEX.test(j[k])) PC[k] = j[k]; } catch (e) { /* none */ }
const reg = new Map(); // panel key -> its element
const lum = hex => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
function paintPanel(node, key) {
  const names = ['--panel', '--line', '--btn', '--hov', '--well', '--fg', 'color']; names.forEach(n => node.style.removeProperty(n)); const c = PC[key]; if (!c) return;
  const light = lum(c) > 0.55, k = light ? -1 : 1;
  node.style.setProperty('--panel', S.see > 0 ? `color-mix(in srgb, ${c} ${100 - S.see}%, transparent)` : c); node.style.setProperty('--line', shiftL(c, 9 * k)); node.style.setProperty('--btn', shiftL(c, 5 * k)); node.style.setProperty('--hov', shiftL(c, 3 * k)); node.style.setProperty('--well', shiftL(c, -5 * k));
  if (light) { node.style.setProperty('--fg', '#1b1c22'); node.style.setProperty('color', '#1b1c22'); }
}
function repaintPanels() { reg.forEach((node, key) => paintPanel(node, key)); }
function setPanel(key, c) { if (c) PC[key] = c; else delete PC[key]; try { Object.keys(PC).length ? localStorage.setItem(PK, JSON.stringify(PC)) : localStorage.removeItem(PK); } catch (e) { /* not remembered */ } const n = reg.get(key); if (n) paintPanel(n, key); }
function choosePanel(key) {
  const n = reg.get(key), cur = PC[key] || (n ? (c => { const m = /^rgb\((\d+), (\d+), (\d+)/.exec(c); return m ? '#' + [m[1], m[2], m[3]].map(x => (+x).toString(16).padStart(2, '0')).join('') : DEF.panel; })(getComputedStyle(n).backgroundColor) : DEF.panel);
  const i = Object.assign(document.createElement('input'), { type: 'color', value: HEX.test(cur) ? cur : DEF.panel }); i.style.cssText = 'position:fixed;left:50%;top:40%;width:2px;height:2px;opacity:0;border:0;padding:0';
  document.body.append(i); i.oninput = () => setPanel(key, i.value); i.onchange = () => { setPanel(key, i.value); i.remove(); }; i.onblur = () => setTimeout(() => i.remove(), 300); try { i.showPicker(); } catch (e) { i.click(); }
}
window.SMA_PANELCOLOR = {
  register(node, key) { if (!node) return; reg.set(key, node); paintPanel(node, key); },
  items: key => [{ label: 'Colour of this panel…', hint: '🎨', fn: () => choosePanel(key) }, ...(PC[key] ? [{ label: 'Use the theme colour for this panel', fn: () => setPanel(key, null) }] : [])],
  set: setPanel, resetAll: () => { PC = {}; try { localStorage.removeItem(PK); } catch (e) { /* ignore */ } repaintPanels(); }, any: () => Object.keys(PC).length > 0,
};
paint(); boot();

// ---- the settings tab ----
const el = (t, a, ...k) => { const e = document.createElement(t); for (const n in a || {}) n === 'class' ? e.className = a[n] : n === 'style' ? e.style.cssText = a[n] : e[n] = a[n]; e.append(...k.filter(Boolean)); return e; };
function render(body) {
  const sw = el('div', { class: 'lk-themes' }), custom = el('div', { class: 'bs-colors' }), apps = el('div', { class: 'lk-apps' }), glow = el('div', { class: 'bs-row' }), picBox = el('div', { class: 'lk-pic' });
  const drawThemes = () => sw.replaceChildren(...THEMES.map(([id, name, c]) => el('button', { type: 'button', class: 'lk-th' + (S.theme === id ? ' on' : ''), title: name, onclick: () => { S.theme = id; S.custom = { ...c }; save(); drawAll(); } },
    el('i', { style: `background:${c.bg};box-shadow:inset 0 -14px 0 ${c.panel},inset 0 -18px 0 ${c.acc}` }), el('small', {}, name))));
  const drawCustom = () => { const c = S.theme === 'custom' ? S.custom : base(); custom.replaceChildren(...[['bg', 'Background'], ['panel', 'Panels and bars'], ['acc', 'Highlight'], ['fg', 'Text']].map(([k, label]) => el('label', { class: 'bs-pick' },
    el('input', { type: 'color', value: c[k], oninput: e => { if (S.theme !== 'custom') { S.custom = { ...base() }; S.theme = 'custom'; } S.custom[k] = e.target.value; save(); drawThemes(); drawApps(); } }), el('span', {}, label)))); };
  const drawApps = () => { apps.hidden = !S.perApp; apps.replaceChildren(...APPS.map(([id, name]) => el('label', { class: 'bs-pick' }, el('input', { type: 'color', value: S.apps[id] || forApp(id).acc, oninput: e => { S.apps[id] = e.target.value; save(); } }), el('span', {}, name))),
    el('button', { type: 'button', onclick: () => { S.apps = {}; save(); drawApps(); } }, 'Reset app colours')); };
  const drawGlow = () => glow.replaceChildren(...[['none', 'Flat colour'], ['soft', 'Soft glow'], ['diag', 'Diagonal blend']].map(([id, name]) => el('label', { class: 'bs-opt' + (S.glow === id ? ' on' : '') },
    el('input', { type: 'radio', name: 'lkglow', checked: S.glow === id, onchange: () => { S.glow = id; save(); drawGlow(); } }), el('b', {}, name))));
  const drawPic = () => { const L = window.sma && window.sma.linked; picBox.replaceChildren();
    if (!L) { picBox.append(el('p', { class: 'set-note' }, 'Background pictures are available in the desktop app.')); return; }
    const f = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { const file = f.files[0]; if (!file) return; const p = L.pathFor(file); const st = p && await L.link('lookbg', p); if (!st) { alert('Could not use that picture.'); return; } S.pic = { path: p, name: file.name }; save(); drawPic(); } });
    picBox.append(f, el('button', { type: 'button', onclick: () => f.click() }, S.pic ? 'Choose a different picture…' : 'Choose a picture…'), ...(S.pic ? [el('button', { type: 'button', onclick: () => { S.pic = null; L.unlink('lookbg'); save(); drawPic(); } }, 'Remove picture'), el('small', {}, ' ' + S.pic.name + ' (kept where it is, not copied)'),
      el('label', { class: 'lk-sl' }, 'Darken the picture ', el('input', { type: 'range', min: 0, max: 90, value: S.dim, oninput: e => { S.dim = +e.target.value; save(); } }))] : [])); };
  const drawAll = () => { drawThemes(); drawCustom(); drawApps(); drawGlow(); drawPic(); };
  body.append(el('p', { class: 'set-note' }, 'Choose how Sudo Make Art looks. Everything below applies straight away and is remembered for this account.'),
    el('h3', { class: 'q-h' }, 'Theme'), sw, el('h3', { class: 'q-h' }, 'Your own colours'), el('p', { class: 'set-note' }, 'Change any colour and the other parts of the look follow it.'), custom,
    el('h3', { class: 'q-h' }, 'Every app its own colour'),
    el('label', { class: 'lk-chk' }, el('input', { type: 'checkbox', checked: S.perApp, onchange: e => { S.perApp = e.target.checked; save(); drawApps(); } }), el('span', {}, 'Give each app (Design, Video, Manga, Music...) its own colour')), apps,
    el('h3', { class: 'q-h' }, 'Background style'), glow,
    el('h3', { class: 'q-h' }, 'See-through panels'), el('label', { class: 'lk-sl' }, 'How much of the background shows through the bars and side panels ', el('input', { type: 'range', min: 0, max: 35, value: S.see, oninput: e => { S.see = +e.target.value; save(); } })),
    el('h3', { class: 'q-h' }, 'One colour per panel'), el('p', { class: 'set-note' }, 'Right-click the little hand tab on any side panel or bar and choose Colour of this panel. Every panel can have its own colour, even in the same app.'),
    el('button', { type: 'button', onclick: () => window.SMA_PANELCOLOR.resetAll() }, 'Put every panel back to the theme colour'),
    el('h3', { class: 'q-h' }, 'Background picture'), picBox, el('p', { class: 'set-note' }, ''),
    el('button', { type: 'button', onclick: () => { if (window.sma && window.sma.linked) window.sma.linked.unlink('lookbg'); S = blank(); save(); window.SMA_PANELCOLOR.resetAll(); drawAll(); } }, 'Put the original look back'));
  drawAll();
}
(window.SMA_SETTINGS_TABS = window.SMA_SETTINGS_TABS || []).push({ id: 'look', label: 'Look', render });
window.SMA_LOOK = { get: () => S, reset: () => { S = blank(); save(); } };
})();
