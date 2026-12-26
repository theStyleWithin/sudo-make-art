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
const GRADS = [['Sunrise', '#ff9a8b', '#ff6a88'], ['Ocean', '#2193b0', '#6dd5ed'], ['Aurora', '#00c9ff', '#92fe9d'], ['Dusk', '#614385', '#516395'], ['Peach', '#ed4264', '#ffedbc'], ['Lagoon', '#43cea2', '#185a9d'], ['Ember', '#f12711', '#f5af19'], ['Plum', '#8e2de2', '#4a00e0'],
  ['Slate', '#232526', '#414345'], ['Mint', '#11998e', '#38ef7d'], ['Candy', '#ff6a95', '#7f7fd5'], ['Night sky', '#0f2027', '#2c5364'], ['Forest floor', '#134e5e', '#71b280'], ['Rosewood', '#42275a', '#734b6d'], ['Gold hour', '#f7971e', '#ffd200'], ['Berry', '#c33764', '#1d2671'],
  ['Steel', '#485563', '#29323c'], ['Meadow', '#56ab2f', '#a8e063'], ['Blush', '#ee9ca7', '#ffdde1'], ['Deep sea', '#0b486b', '#f56217'], ['Twilight', '#1a2a6c', '#b21f1f'], ['Frost', '#e0eafc', '#cfdef3'], ['Cocoa', '#3e2723', '#8d6e63'], ['Neon', '#12c2e9', '#f64f59']];
const HEX = /^#[0-9a-f]{6}$/i, clampN = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
const HOME0 = { mode: 'theme', c: '#2b2750', g: 0, ang: 180, pat: 'none', patc: '#ffffff', patop: 12, pic: null, dim: 35, fit: 'cover' };
const blank = () => ({ theme: 'midnight', custom: { ...DEF }, perApp: false, apps: {}, glow: 'none', see: 0, pic: null, dim: 65, home: { ...HOME0 } });
function get() {
  let o = blank(); try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && typeof j === 'object') {
    o.theme = j.theme === 'custom' || THEMES.some(t => t[0] === j.theme) ? j.theme : 'midnight';
    for (const k of Object.keys(DEF)) if (j.custom && HEX.test(j.custom[k])) o.custom[k] = j.custom[k];
    o.perApp = !!j.perApp; for (const [id] of APPS) if (j.apps && HEX.test(j.apps[id])) o.apps[id] = j.apps[id];
    o.glow = ['none', 'soft', 'diag'].includes(j.glow) ? j.glow : 'none'; o.see = clampN(j.see, 0, 35, 0); o.dim = clampN(j.dim, 0, 90, 65);
    if (j.home && typeof j.home === 'object') { const h = j.home; o.home = { mode: ['theme', 'colour', 'gradient', 'picture'].includes(h.mode) ? h.mode : 'theme', c: HEX.test(h.c) ? h.c : HOME0.c, g: clampN(h.g, 0, GRADS.length - 1, 0), ang: [45, 90, 135, 180].includes(+h.ang) ? +h.ang : 180,
      pat: ['none', 'dots', 'grid', 'lines', 'diamonds', 'checker'].includes(h.pat) ? h.pat : 'none', patc: HEX.test(h.patc) ? h.patc : '#ffffff', patop: clampN(h.patop, 3, 60, 12), pic: h.pic && typeof h.pic.path === 'string' ? { path: h.pic.path, name: String(h.pic.name || '').slice(0, 120) } : null, dim: clampN(h.dim, 0, 90, 35), fit: ['cover', 'contain', 'tile'].includes(h.fit) ? h.fit : 'cover' }; }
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
// ---- big colour palette and gradient list (used for single panels and for the Home background) ----
const HUES = [0, 22, 45, 65, 100, 140, 170, 195, 218, 250, 280, 320];
const SWATCHES = (() => { const out = []; [[14, 55], [24, 60], [36, 62], [48, 70], [60, 78], [74, 82], [88, 85]].forEach(([l, sa]) => HUES.forEach(h => out.push(toHex(h, sa, l))));
  HUES.forEach(h => out.push(toHex(h, 22, 34))); for (let i = 0; i < 12; i++) out.push(toHex(0, 0, Math.round(i * 100 / 11))); return out; })();
const PATTERNS = [['none', 'No pattern'], ['dots', 'Dots'], ['grid', 'Grid'], ['lines', 'Diagonal lines'], ['diamonds', 'Diamonds'], ['checker', 'Checkerboard']];
const rgba = (hex, a) => `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;
function patternLayers(h) { const c = rgba(h.patc, (h.patop / 100).toFixed(2));
  return { dots: [`radial-gradient(circle, ${c} 1.6px, transparent 1.8px) 0 0/22px 22px`], grid: [`linear-gradient(${c} 1px, transparent 1px) 0 0/30px 30px`, `linear-gradient(90deg, ${c} 1px, transparent 1px) 0 0/30px 30px`],
    lines: [`repeating-linear-gradient(45deg, ${c} 0 1px, transparent 1px 14px)`], diamonds: [`repeating-linear-gradient(45deg, ${c} 0 1px, transparent 1px 20px)`, `repeating-linear-gradient(-45deg, ${c} 0 1px, transparent 1px 20px)`],
    checker: [`conic-gradient(${c} 25%, transparent 0 50%, ${c} 0 75%, transparent 0) 0 0/44px 44px`] }[h.pat] || []; }
function homeBg() { // the Home screen's own background (the big area behind your projects)
  const h = S.home; if (h.mode === 'theme' && h.pat === 'none') return '';
  const layers = [...patternLayers(h)];
  if (h.mode === 'colour') layers.push(`linear-gradient(${h.c},${h.c})`);
  else if (h.mode === 'gradient') { const g = GRADS[h.g] || GRADS[0]; layers.push(`linear-gradient(${h.ang}deg, ${g[1]}, ${g[2]})`); }
  else if (h.mode === 'picture' && homePicUrl()) { const c = rgba('#000000', (h.dim / 100).toFixed(2)); layers.push(`linear-gradient(${c},${c})`, `url("${homePicUrl()}") ` + (h.fit === 'tile' ? '0 0/auto repeat' : h.fit === 'contain' ? 'center/contain no-repeat' : 'center/cover no-repeat'), `linear-gradient(${base().bg},${base().bg})`); }
  else layers.push(S.theme === 'midnight' ? 'linear-gradient(180deg,#2b2750,var(--bg) 260px)' : 'linear-gradient(180deg,color-mix(in srgb,var(--acc) 22%,var(--bg)),var(--bg) 260px)');
  return layers.join(',');
}
const sel = id => id === 'design' ? 'body:not([class*="-mode"])' : 'body.' + id + '-mode';
function homePicUrl() { return window.sma && window.sma.linked && S.home.pic ? window.sma.linked.url('lookhome') : ''; }
function picUrl() { return window.sma && window.sma.linked && S.pic ? window.sma.linked.url('lookbg') : ''; }
function css() {
  const plain = S.theme === 'midnight' && !S.perApp && S.glow === 'none' && !S.see && !S.pic && !homeBg();
  if (plain) return '';
  const out = [`:root{${vars(base(), S.see)}}`];
  if (S.perApp) APPS.forEach(([id]) => out.push(`${sel(id)}{${vars(forApp(id), S.see)}}`));
  const layers = [], url = picUrl();
  if (url) { const [h, s, l] = toHsl(base().bg), dm = (S.dim / 100).toFixed(2); const c = `hsla(${Math.round(h)},${Math.round(s)}%,${Math.max(2, Math.round(l - 4))}%,${dm})`; layers.push(`linear-gradient(${c},${c})`, `url("${url}") center/cover no-repeat`); }
  if (S.glow === 'soft') layers.push('radial-gradient(1100px 650px at 12% -8%, color-mix(in srgb, var(--acc) 22%, transparent), transparent 62%)', 'radial-gradient(900px 600px at 100% 100%, color-mix(in srgb, var(--acc) 13%, transparent), transparent 58%)');
  if (S.glow === 'diag') layers.push('linear-gradient(135deg, color-mix(in srgb, var(--acc) 20%, var(--bg)), var(--bg) 55%, color-mix(in srgb, var(--acc) 9%, var(--bg)))');
  if (layers.length) out.push(`body{background:${layers.join(',')},var(--bg)!important;background-attachment:fixed!important}`);
  const hb = homeBg(); if (hb) { const H = S.home, avg = H.mode === 'colour' ? lum(H.c) : H.mode === 'gradient' ? (lum((GRADS[H.g] || GRADS[0])[1]) + lum((GRADS[H.g] || GRADS[0])[2])) / 2 : 0;
    out.push(`body.home-mode{--home-bg:${hb}}`); if (avg > 0.6) out.push('body.home-mode #home{color:#1b1c22}'); }
  return out.join('\n');
}
function paint() { let st = document.getElementById('sma-look-css'); if (!st) { st = document.createElement('style'); st.id = 'sma-look-css'; document.head.append(st); } st.textContent = css(); }
async function boot() { if (S.home.pic && window.sma && window.sma.linked) { try { const st = await window.sma.linked.link('lookhome', S.home.pic.path); if (!st) { S.home.pic = null; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } } } catch (e) { /* ignore */ } }
  if (S.pic && window.sma && window.sma.linked) { try { const st = await window.sma.linked.link('lookbg', S.pic.path); if (!st) { S.pic = null; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } } } catch (e) { /* ignore */ } } paint(); }
// ---- a colour for one single panel (right-click a panel's hand tab > Colour of this panel) ----
const PK = 'sma-panelcolors'; let PC = {};
const normP = v => { if (typeof v === 'string') return HEX.test(v) ? { c: v } : null; if (!v || typeof v !== 'object') return null; const see = v.see === undefined ? undefined : clampN(v.see, 0, 80, 0);
  if (HEX.test(v.a) && HEX.test(v.b)) return { a: v.a, b: v.b, ang: [45, 90, 135, 180].includes(+v.ang) ? +v.ang : 135, ...(see !== undefined ? { see } : {}) }; return HEX.test(v.c) ? { c: v.c, ...(see !== undefined ? { see } : {}) } : null; };
try { const j = JSON.parse(localStorage.getItem(PK) || '{}') || {}; for (const k in j) { const v = normP(j[k]); if (v) PC[k] = v; } } catch (e) { /* none */ }
const reg = new Map(); // panel key -> its element
const lum = hex => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
function paintPanel(node, key) {
  const names = ['--panel', '--line', '--btn', '--hov', '--well', '--fg', 'color']; names.forEach(n => node.style.removeProperty(n)); const v = PC[key]; if (!v) return;
  const c = v.a || v.c, see = v.see === undefined ? S.see : v.see, mx = x => see > 0 ? `color-mix(in srgb, ${x} ${100 - see}%, transparent)` : x;
  const light = (v.a ? (lum(v.a) + lum(v.b)) / 2 : lum(c)) > 0.55, k = light ? -1 : 1;
  node.style.setProperty('--panel', v.a ? `linear-gradient(${v.ang}deg, ${mx(v.a)}, ${mx(v.b)})` : mx(c)); node.style.setProperty('--line', shiftL(c, 9 * k)); node.style.setProperty('--btn', shiftL(c, 5 * k)); node.style.setProperty('--hov', shiftL(c, 3 * k)); node.style.setProperty('--well', shiftL(c, -5 * k));
  if (light) { node.style.setProperty('--fg', '#1b1c22'); node.style.setProperty('color', '#1b1c22'); }
}
function repaintPanels() { reg.forEach((node, key) => paintPanel(node, key)); }
function setPanel(key, c) { const v = normP(c); if (v) PC[key] = v; else delete PC[key]; try { Object.keys(PC).length ? localStorage.setItem(PK, JSON.stringify(PC)) : localStorage.removeItem(PK); } catch (e) { /* not remembered */ } const n = reg.get(key); if (n) paintPanel(n, key); }
let lastPt = [200, 200]; document.addEventListener('contextmenu', ev => { lastPt = [ev.clientX, ev.clientY]; }, true);
const mk = (t, a, ...k) => { const e = document.createElement(t); for (const n in a || {}) n === 'class' ? e.className = a[n] : n === 'style' ? e.style.cssText = a[n] : e[n] = a[n]; e.append(...k.filter(Boolean)); return e; };
// a grid of colour squares; pick(hex)
const swatchGrid = (pick, cur) => mk('div', { class: 'pc-sw' }, ...SWATCHES.map(h => mk('button', { type: 'button', class: h === cur ? 'on' : '', title: h, style: 'background:' + h, onclick: () => pick(h) })));
const gradGrid = (pick, curIdx) => mk('div', { class: 'pc-gr' }, ...GRADS.map((g, i) => mk('button', { type: 'button', class: i === curIdx ? 'on' : '', title: g[0], style: `background:linear-gradient(135deg,${g[1]},${g[2]})`, onclick: () => pick(i) }, mk('small', {}, g[0]))));
let popEl = null;
function closePop() { if (popEl) { popEl.remove(); popEl = null; document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', escPop, true); } }
const outside = ev => { if (popEl && !popEl.contains(ev.target)) closePop(); }, escPop = ev => { if (ev.key === 'Escape') closePop(); };
function choosePanel(key) {
  closePop(); const n = reg.get(key);
  const compute = () => { const m = /^rgba?\((\d+), (\d+), (\d+)/.exec(n ? getComputedStyle(n).backgroundColor : ''); return m ? '#' + [m[1], m[2], m[3]].map(x => (+x).toString(16).padStart(2, '0')).join('') : DEF.panel; };
  let v = PC[key] || { c: compute() }, tab = v.a ? 'gradient' : 'colour', ang = v.ang || 135;
  const pop = popEl = mk('div', { class: 'pc-pop' }), body = mk('div', { class: 'pc-body' }), tabs = mk('div', { class: 'pc-tabs' });
  const apply = nv => { v = nv; setPanel(key, nv); draw(); };
  const place = () => { const r = pop.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, lastPt[0] + 6)) + 'px'; pop.style.top = Math.max(8, Math.min(innerHeight - r.height - 8, lastPt[1] + 6)) + 'px'; };
  const draw = () => {
    tabs.replaceChildren(...[['colour', 'Colours'], ['gradient', 'Gradients'], ['custom', 'Any colour']].map(([id, name]) => mk('button', { type: 'button', class: tab === id ? 'on' : '', onclick: () => { tab = id; draw(); } }, name)));
    const see = v.see === undefined ? S.see : v.see, cc = mk('label', { class: 'lk-sl' }, 'See-through ', mk('input', { type: 'range', min: 0, max: 80, value: see, oninput: e => { v = { ...v, see: +e.target.value }; setPanel(key, v); } }));
    const content = tab === 'colour' ? swatchGrid(h => apply({ c: h, ...(v.see !== undefined ? { see: v.see } : {}) }), v.c)
      : tab === 'gradient' ? mk('div', {}, gradGrid(i => apply({ a: GRADS[i][1], b: GRADS[i][2], ang, ...(v.see !== undefined ? { see: v.see } : {}) }), v.a ? GRADS.findIndex(g => g[1] === v.a && g[2] === v.b) : -1),
        mk('label', { class: 'lk-sl' }, 'Direction ', mk('select', { onchange: e => { ang = +e.target.value; if (v.a) apply({ ...v, ang }); } }, ...[[135, '↘ diagonal'], [180, '↓ down'], [90, '→ across'], [45, '↗ up and across']].map(([d, t]) => mk('option', { value: d, selected: d === ang }, t)))))
      : mk('div', { class: 'lk-pic' }, mk('label', { class: 'bs-pick' }, mk('input', { type: 'color', value: v.c || v.a || DEF.panel, oninput: e => { v = { c: e.target.value, ...(v.see !== undefined ? { see: v.see } : {}) }; setPanel(key, v); } }), mk('span', {}, 'Pick any colour')),
        mk('label', { class: 'bs-pick' }, mk('input', { type: 'color', value: v.b || '#3b1d6b', oninput: e => { v = { a: v.a || v.c || DEF.panel, b: e.target.value, ang, ...(v.see !== undefined ? { see: v.see } : {}) }; setPanel(key, v); } }), mk('span', {}, 'Second colour (makes a gradient)')));
    body.replaceChildren(content, cc, mk('div', { class: 'pc-foot' }, mk('button', { type: 'button', onclick: () => { setPanel(key, null); closePop(); } }, 'Use the theme colour'), mk('button', { type: 'button', class: 'pri', onclick: closePop }, 'Done'))); if (pop.isConnected) place();
  };
  pop.append(mk('b', {}, 'Colour of this panel'), tabs, body); document.body.append(pop); draw();
  place();
  setTimeout(() => { document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', escPop, true); }, 0);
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
  const sw = el('div', { class: 'lk-themes' }), custom = el('div', { class: 'bs-colors' }), apps = el('div', { class: 'lk-apps' }), glow = el('div', { class: 'bs-row' }), picBox = el('div', { class: 'lk-pic' }), homeBox = el('div', { class: 'lk-home' });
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
  const homePic = (H, chg) => { const L = window.sma && window.sma.linked; if (!L) return el('p', { class: 'set-note' }, 'Home pictures are available in the desktop app.');
    const use = async file => { if (!file) return; if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type) && !/\.(png|jpe?g|webp|gif)$/i.test(file.name)) { alert('Please choose a PNG or JPG picture.'); return; } const p = L.pathFor(file); const st = p && await L.link('lookhome', p); if (!st) { alert('Could not use that picture.'); return; } S.home.pic = { path: p, name: file.name }; save(); drawHome(); };
    const f = el('input', { type: 'file', accept: '.png,.jpg,.jpeg,.webp,.gif,image/png,image/jpeg', hidden: true, onchange: () => use(f.files[0]) });
    const box = el('div', { class: 'lk-drop' + (H.pic ? ' has' : ''), tabindex: 0 }, f, el('b', {}, H.pic ? H.pic.name : 'Drop a PNG or JPG here'), el('small', {}, H.pic ? '(kept where it is, not copied)' : 'or'), el('button', { type: 'button', onclick: () => f.click() }, H.pic ? 'Choose a different picture…' : 'Choose a picture…'), ...(H.pic ? [el('button', { type: 'button', onclick: () => { L.unlink('lookhome'); chg({ pic: null }); } }, 'Remove')] : []));
    box.ondragover = e => { e.preventDefault(); box.classList.add('over'); }; box.ondragleave = () => box.classList.remove('over'); box.ondrop = e => { e.preventDefault(); box.classList.remove('over'); use(e.dataTransfer.files[0]); };
    return el('div', {}, box, ...(H.pic ? [el('label', { class: 'lk-sl' }, 'Fit ', el('select', { onchange: e => chg({ fit: e.target.value }) }, ...[['cover', 'Fill the screen'], ['contain', 'Show all of it'], ['tile', 'Repeat it']].map(([v, t]) => el('option', { value: v, selected: v === H.fit }, t)))), el('label', { class: 'lk-sl' }, 'Darken it ', el('input', { type: 'range', min: 0, max: 90, value: H.dim, oninput: e => { S.home.dim = +e.target.value; save(); } }))] : [])); };
  const drawHome = () => { const H = S.home, chg = o => { S.home = { ...S.home, ...o }; save(); drawHome(); };
    const modes = [['theme', 'As the theme'], ['colour', 'One colour'], ['gradient', 'Gradient'], ['picture', 'My picture']];
    const mrow = el('div', { class: 'bs-row' }, ...modes.map(([id, name]) => el('label', { class: 'bs-opt' + (H.mode === id ? ' on' : '') }, el('input', { type: 'radio', name: 'lkhome', checked: H.mode === id, onchange: () => chg({ mode: id }) }), el('b', {}, name))));
    const more = H.mode === 'colour' ? el('div', {}, swatchGrid(c => chg({ c }), H.c), el('label', { class: 'bs-pick' }, el('input', { type: 'color', value: H.c, oninput: e => { S.home.c = e.target.value; save(); } }), el('span', {}, 'Any colour')))
      : H.mode === 'gradient' ? el('div', {}, gradGrid(g => chg({ g }), H.g), el('label', { class: 'lk-sl' }, 'Direction ', el('select', { onchange: e => chg({ ang: +e.target.value }) }, ...[[180, '↓ down'], [135, '↘ diagonal'], [90, '→ across'], [45, '↗ up and across']].map(([d, t]) => el('option', { value: d, selected: d === H.ang }, t)))))
      : H.mode === 'picture' ? homePic(H, chg) : null;
    const prow = el('div', { class: 'lk-pic' }, el('label', { class: 'lk-sl' }, 'Pattern on top ', el('select', { onchange: e => chg({ pat: e.target.value }) }, ...PATTERNS.map(([id, n]) => el('option', { value: id, selected: id === H.pat }, n)))),
      ...(H.pat !== 'none' ? [el('label', { class: 'bs-pick' }, el('input', { type: 'color', value: H.patc, oninput: e => { S.home.patc = e.target.value; save(); } }), el('span', {}, 'Pattern colour')), el('label', { class: 'lk-sl' }, 'Strength ', el('input', { type: 'range', min: 3, max: 60, value: H.patop, oninput: e => { S.home.patop = +e.target.value; save(); } }))] : []));
    homeBox.replaceChildren(mrow, ...(more ? [more] : []), prow); };
  const drawAll = () => { drawThemes(); drawCustom(); drawApps(); drawGlow(); drawPic(); drawHome(); };
  body.append(el('p', { class: 'set-note' }, 'Choose how Sudo Make Art looks. Everything below applies straight away and is remembered for this account.'),
    el('h3', { class: 'q-h' }, 'Theme'), sw, el('h3', { class: 'q-h' }, 'Your own colours'), el('p', { class: 'set-note' }, 'Change any colour and the other parts of the look follow it.'), custom,
    el('h3', { class: 'q-h' }, 'Every app its own colour'),
    el('label', { class: 'lk-chk' }, el('input', { type: 'checkbox', checked: S.perApp, onchange: e => { S.perApp = e.target.checked; save(); drawApps(); } }), el('span', {}, 'Give each app (Design, Video, Manga, Music...) its own colour')), apps,
    el('h3', { class: 'q-h' }, 'Background style'), glow,
    el('h3', { class: 'q-h' }, 'See-through panels'), el('label', { class: 'lk-sl' }, 'How much of the background shows through the bars and side panels ', el('input', { type: 'range', min: 0, max: 35, value: S.see, oninput: e => { S.see = +e.target.value; save(); } })),
    el('h3', { class: 'q-h' }, 'One colour per panel'), el('p', { class: 'set-note' }, 'Right-click the little hand tab on any side panel or bar and choose Colour of this panel. Every panel can have its own colour, even in the same app.'),
    el('button', { type: 'button', onclick: () => window.SMA_PANELCOLOR.resetAll() }, 'Put every panel back to the theme colour'),
    el('h3', { class: 'q-h' }, 'Home background'), el('p', { class: 'set-note' }, 'The big area behind your projects on the Home screen can have its own look.'), homeBox,
    el('h3', { class: 'q-h' }, 'Background picture'), picBox, el('p', { class: 'set-note' }, ''),
    el('button', { type: 'button', onclick: () => { if (window.sma && window.sma.linked) { window.sma.linked.unlink('lookbg'); window.sma.linked.unlink('lookhome'); } S = blank(); save(); window.SMA_PANELCOLOR.resetAll(); drawAll(); } }, 'Put the original look back'));
  drawAll();
}
(window.SMA_SETTINGS_TABS = window.SMA_SETTINGS_TABS || []).push({ id: 'look', label: 'Look', render });
window.SMA_LOOK = { swatches: SWATCHES, get: () => S, repaint: paint, reset: () => { S = blank(); save(); } };
})();
