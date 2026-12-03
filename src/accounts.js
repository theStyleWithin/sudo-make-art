// Local accounts. Everyone who uses this computer can have their own account: a name, a picture, a colour and a private status note, and their
// own projects, library (Sources and Assets), folders and settings, kept apart from everyone else's. "Guest" is for anyone who does not want
// an account: a guest can use every tool, but nothing they make is kept, and a guest never owns anyone's data. Nothing is ever sent anywhere
// and there are no passwords: an account is a tidy place for one person's work, not a lock. Modelled on how Hop-tunes keeps its profiles.
//
// How the separation works: this file runs before the rest of the app. It picks a "namespace" for the account that is open and makes every
// localStorage key and every IndexedDB database the app uses carry it, so all the other scripts (and any added later) are separated without
// knowing about accounts. In the desktop app the main process is told the namespace too, so project files and the live-streaming
// settings go in the account's own folders. The first account may take over what the app held before accounts existed ("legacy"): it keeps
// using the old, unprefixed places, so nothing is copied or lost. Choosing, switching or removing an account reloads the page.
(() => {
'use strict';
const P = Storage.prototype, getI = P.getItem, setI = P.setItem, remI = P.removeItem, keyI = P.key;
const LKEY = 'sma-accounts', SKEY = 'sma-acct', WKEY = 'sma-wipe', GLOBAL = /^(sma-accounts|sma-wipe|sma-panel-w-)/;
const DB_BASES = ['sudo-make-art', 'sudo-make-art-projects', 'sma-vtuber'];
const COLORS = ['#8b5cf6', '#ec4899', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#ef4444'];
const rnd = () => Math.random().toString(36).slice(2, 10);
const sma = window.sma && window.sma.accounts;
let list = [];
const ls = (f, ...a) => f.apply(localStorage, a);
// Decorations for the account (made in New design > Profile decorations): an avatar decoration (wreath) round the picture, a nameplate behind the name and a banner on Home. Kept as small pictures.
const DECO_KINDS = { wreath: 'avatar decoration', plate: 'nameplate', banner: 'banner' }, DECO_CAP = { wreath: 300000, plate: 200000, banner: 700000 };
function cleanDeco(d) { const out = {}; if (d && typeof d === 'object') for (const k of Object.keys(DECO_KINDS)) { const v = d[k]; if (typeof v === 'string' && /^data:image\/(svg\+xml|png|jpeg|webp|gif)[;,]/.test(v) && v.length <= DECO_CAP[k]) out[k] = v; } return out; }
// A lock (set in Settings): 'curtain' = a passcode that hides the account (not encryption); 'vault' = the passcode also encrypts the projects (see src/vault.js).
const B64 = /^[A-Za-z0-9+\/=]{8,2000}$/;
function cleanLock(l) { if (!l || typeof l !== 'object' || !['curtain', 'vault'].includes(l.type) || !B64.test(l.salt || '')) return null; const it = +l.it; if (!(it >= 1000 && it <= 5000000)) return null; if (l.type === 'curtain' ? !B64.test(l.hash || '') : !B64.test(l.wrap || '')) return null; return { type: l.type, kind: l.kind === 'pin' ? 'pin' : 'pass', salt: l.salt, it, ...(l.type === 'curtain' ? { hash: l.hash } : { wrap: l.wrap }) }; }
function load() { try { const o = JSON.parse(ls(getI, LKEY) || 'null'); list = o && Array.isArray(o.list) ? o.list.filter(a => a && /^[a-z0-9]{4,20}$/.test(a.id)).map(a => ({ id: a.id, name: String(a.name || 'Account').slice(0, 40), color: COLORS.includes(a.color) ? a.color : COLORS[0], avatar: typeof a.avatar === 'string' && a.avatar.startsWith('data:image/') && a.avatar.length < 400000 ? a.avatar : '', status: String(a.status || '').slice(0, 300), legacy: !!a.legacy, created: +a.created || 0, deco: cleanDeco(a.deco), nameColor: /^#[0-9a-f]{6}$/i.test(a.nameColor || '') ? a.nameColor : '', lock: cleanLock(a.lock) })) : []; } catch (e) { list = []; } }
function save() { try { ls(setI, LKEY, JSON.stringify({ v: 1, list })); return true; } catch (e) { return false; } }
load();

// ---------- who is open ----------
let sel = null; try { sel = sessionStorage.getItem(SKEY); } catch (e) { /* no session storage */ }
if (!sel && sma && sma.auto) sel = sma.auto === 'guest' ? 'guest:' + rnd() : sma.auto; // for tests and kiosks: SMA_ACCOUNT=guest, or an account id
let mode = 'pick', acct = null, NS;
if (sel && sel.startsWith('guest:')) { mode = 'guest'; NS = 'guest-' + sel.slice(6).replace(/[^a-z0-9]/g, '').slice(0, 12); }
else if ((acct = list.find(a => a.id === sel))) { mode = 'account'; NS = acct.legacy ? '' : acct.id; }
else { NS = 'pick-' + rnd(); }
const temporary = mode !== 'account';
const prefix = () => (NS ? 'a:' + NS + ':' : '');
// ---------- every key and database carries the account's namespace ----------
const mine = (self, k) => self === localStorage && !GLOBAL.test(String(k));
P.getItem = function (k) { return mine(this, k) ? getI.call(this, prefix() + k) : getI.call(this, k); };
P.setItem = function (k, v) { return mine(this, k) ? setI.call(this, prefix() + k, v) : setI.call(this, k, v); };
P.removeItem = function (k) { return mine(this, k) ? remI.call(this, prefix() + k) : remI.call(this, k); };
const dbName = n => (NS && DB_BASES.includes(n) ? n + '@' + NS : n);
const idbOpen = IDBFactory.prototype.open, idbDel = IDBFactory.prototype.deleteDatabase;
IDBFactory.prototype.open = function (name, ...a) { return idbOpen.call(this, dbName(name), ...a); };
IDBFactory.prototype.deleteDatabase = function (name, ...a) { return idbDel.call(this, dbName(name), ...a); };
try { if (sma) sma.set(NS, temporary); } catch (e) { /* the page still works without it */ }
// guests and the picker's scratch space are thrown away: leftovers from earlier runs now, and this one when it ends
const isTemp = s => /^(guest|pick)-/.test(s);
function dropTemp(keep) {
  try { const gone = []; for (let i = 0; i < localStorage.length; i++) { const k = keyI.call(localStorage, i), m = /^a:((?:guest|pick)-[^:]+):/.exec(k || ''); if (m && m[1] !== keep) gone.push(k); } gone.forEach(k => remI.call(localStorage, k)); } catch (e) { /* nothing to do */ }
  try { if (indexedDB.databases) indexedDB.databases().then(ds => ds.forEach(d => { const m = /@((?:guest|pick)-.+)$/.exec(d.name || ''); if (m && m[1] !== keep) idbDel.call(indexedDB, d.name); })).catch(() => {}); } catch (e) { /* older engines */ }
}
dropTemp(isTemp(NS) ? NS : '');
// accounts that were removed while open are wiped at the next start, before anything opens their data
function wipeData(ns, legacy) { // ns '' (legacy) = the places used before accounts existed
  try { const gone = []; for (let i = 0; i < localStorage.length; i++) { const k = keyI.call(localStorage, i) || ''; if (GLOBAL.test(k)) continue; if (legacy ? !k.startsWith('a:') : k.startsWith('a:' + ns + ':')) gone.push(k); } gone.forEach(k => remI.call(localStorage, k)); } catch (e) { /* nothing to do */ }
  for (const b of DB_BASES) { try { idbDel.call(indexedDB, legacy ? b : b + '@' + ns); } catch (e) { /* not there */ } }
  try { if (sma) sma.wipe(ns); } catch (e) { /* not the desktop app */ }
}
try { const pend = JSON.parse(ls(getI, WKEY) || '[]'); if (Array.isArray(pend) && pend.length) { pend.forEach(p => { if (p && typeof p.ns === 'string' && p.ns !== NS) wipeData(p.ns, !!p.legacy); }); ls(remI, WKEY); } } catch (e) { /* none pending */ }
window.addEventListener('pagehide', () => { if (temporary && isTemp(NS)) { dropTemp(''); try { for (const b of DB_BASES) idbDel.call(indexedDB, b + '@' + NS); } catch (e) { /* gone anyway */ } try { if (sma) sma.wipe(NS); } catch (e) { /* ok */ } } });

// ---------- the pieces of the screen ----------
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v === true ? '' : v); } for (const kid of kids.flat()) if (kid != null) e.append(kid.nodeType ? kid : document.createTextNode(kid)); return e; };
const ncs = a => (a && a.nameColor ? 'color:' + a.nameColor : null); // the name colour this account chose (per account, never shared)
const initial = a => (a.name.trim()[0] || '?').toUpperCase();
function avatar(a, size) {
  const e = h('span', { class: 'acct-av', style: `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.46)}px;background:${a ? a.color : '#4b4e5c'}` }); if (a && a.avatar) e.style.backgroundImage = `url("${a.avatar}")`; else e.textContent = a ? initial(a) : '👤';
  if (a && a.deco && a.deco.wreath) { const w = Math.round(size * 1.44), off = Math.round((size - w) / 2); return h('span', { class: 'acct-wr', style: `width:${size}px;height:${size}px` }, e, h('img', { class: 'acct-over', src: a.deco.wreath, alt: '', style: `width:${w}px;height:${w}px;left:${off}px;top:${off}px` })); } // the decoration is 1.44 times the picture: its clear middle is the picture
  return e;
}
const plated = (a, el) => { if (a && a.deco && a.deco.plate) { el.classList.add('acct-plated'); el.style.backgroundImage = `url("${a.deco.plate}")`; } return el; };
function readPicture(file) { // a square 256 x 256 picture, cropped from the middle
  return new Promise((ok, no) => { if (!file || !/^image\//.test(file.type)) return no(new Error('Choose a picture file.')); const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { const s = Math.min(im.width, im.height), c = document.createElement('canvas'); c.width = c.height = 256; c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 256, 256); URL.revokeObjectURL(u); let d = c.toDataURL('image/png'); if (d.length > 150000) d = c.toDataURL('image/jpeg', 0.85); ok(d); }; im.onerror = () => { URL.revokeObjectURL(u); no(new Error('That picture could not be read.')); }; im.src = u; });
}
const fresh = () => { load(); };
function setSession(v) { try { if (v) sessionStorage.setItem(SKEY, v); else sessionStorage.removeItem(SKEY); } catch (e) { /* ok */ } location.reload(); }
const open = a => setSession(a.id), guest = () => setSession('guest:' + rnd());
const leave = () => setSession('');

// create or edit: calls done() with the saved account
function editor(existing, done, cancel) {
  const first = !existing && !list.some(a => a.legacy), state = existing ? { ...existing, deco: { ...(existing.deco || {}) } } : { name: '', color: COLORS[list.length % COLORS.length], avatar: '', status: '', legacy: false, deco: {} };
  const name = h('input', { type: 'text', maxlength: 40, value: state.name, placeholder: 'Your name', 'aria-label': 'Name' }), err = h('p', { class: 'acct-err', role: 'alert' });
  const prev = h('div', { class: 'acct-prev' }), sw = h('div', { class: 'acct-sw' });
  const paint = () => { prev.replaceChildren(h('div', { style: 'padding:18px' }, avatar({ ...state, name: name.value || '?' }, 88))); sw.replaceChildren(...COLORS.map(c => h('button', { type: 'button', class: 'acct-c' + (c === state.color ? ' on' : ''), style: 'background:' + c, 'aria-label': 'Colour ' + c, onclick: () => { state.color = c; paint(); } }))); };
  const ncIn = h('input', { type: 'color', value: state.nameColor || '#ffffff', 'aria-label': 'Name text colour' });
  const ncShow = () => { const c = state.nameColor || ''; name.style.color = c; };
  ncIn.oninput = () => { state.nameColor = ncIn.value; ncShow(); };
  const ncRow = h('div', { class: 'acct-btns' }, ncIn, h('button', { type: 'button', onclick: () => { state.nameColor = ''; ncIn.value = '#ffffff'; ncShow(); } }, 'Reset'));
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async ev => { try { state.avatar = await readPicture(ev.target.files[0]); err.textContent = ''; paint(); } catch (e) { err.textContent = e.message; } ev.target.value = ''; } });
  const decos = h('div', { class: 'acct-decos' });
  const paintDecos = () => { decos.replaceChildren(h('div', { class: 'acct-lbl' }, 'Decorations (optional)'), ...Object.keys(DECO_KINDS).map(k => h('div', { class: 'acct-deco' }, state.deco[k] ? h('img', { src: state.deco[k], alt: '', class: 'acct-dprev ' + k }) : h('span', { class: 'acct-dprev none' }, 'none'), h('span', {}, DECO_KINDS[k][0].toUpperCase() + DECO_KINDS[k].slice(1)), state.deco[k] ? h('button', { type: 'button', onclick: () => { delete state.deco[k]; paintDecos(); paint(); } }, 'Remove') : null)), h('p', { class: 'acct-hint left' }, 'Make your own in New design → Profile decorations, then press “Use on my Sudo Make Art account”.')); };
  const bring = first ? h('input', { type: 'checkbox', checked: true, id: 'acct-bring' }) : null;
  const box = h('div', { class: 'acct-card' }, h('h2', {}, existing ? 'Edit account' : 'New account'),
    h('div', { class: 'acct-edit' }, prev, h('div', { class: 'acct-fields' }, h('label', {}, 'Name', name), h('div', { class: 'acct-lbl' }, 'Name text colour (only on this account)'), ncRow, h('div', { class: 'acct-lbl' }, 'Picture background colour'), sw, h('div', { class: 'acct-btns' }, h('button', { type: 'button', onclick: () => file.click() }, state.avatar ? 'Change picture…' : 'Choose a picture…'), h('button', { type: 'button', onclick: () => { state.avatar = ''; paint(); } }, 'Remove picture')))),
    existing ? decos : null,
    first ? h('label', { class: 'acct-bring' }, bring, ' Bring in the projects and library I already have (they stay private to this account)') : null,
    h('p', { class: 'acct-hint' }, 'Accounts are not passwords: they just keep each person’s projects, library and settings apart. Everything stays on this computer.'), err, file,
    h('div', { class: 'acct-btns end' }, h('button', { type: 'button', onclick: () => cancel && cancel() }, 'Cancel'), h('button', { type: 'button', class: 'pri', onclick: () => {
      const n = name.value.trim().replace(/\s+/g, ' '); if (!n) { err.textContent = 'Give the account a name.'; name.focus(); return; }
      fresh(); let a; if (existing) { a = list.find(x => x.id === existing.id); if (!a) { err.textContent = 'That account is gone.'; return; } Object.assign(a, { name: n.slice(0, 40), color: state.color, avatar: state.avatar, nameColor: /^#[0-9a-f]{6}$/i.test(state.nameColor || '') ? state.nameColor : '', deco: cleanDeco(state.deco) }); }
      else { a = { id: 'a' + rnd().slice(0, 8), name: n.slice(0, 40), color: state.color, avatar: state.avatar, nameColor: /^#[0-9a-f]{6}$/i.test(state.nameColor || '') ? state.nameColor : '', status: '', legacy: !!(bring && bring.checked), created: Date.now() }; list.push(a); }
      if (!save()) { err.textContent = 'Could not save (the picture may be too big). Try a smaller one.'; if (!existing) list.pop(); return; } done(a); } }, existing ? 'Save' : 'Create account')));
  ncShow(); if (existing) paintDecos(); name.addEventListener('input', paint); name.addEventListener('keydown', ev => { if (ev.key === 'Enter') box.querySelector('.pri').click(); }); paint(); setTimeout(() => name.focus(), 30); return box;
}
function removeAccount(a, then) {
  if (!confirm(`Remove "${a.name}"?\n\nThis deletes the account and ALL of its projects, library, folders and settings from this computer. It cannot be undone.`)) return;
  fresh(); const was = list.find(x => x.id === a.id); if (!was) return; list = list.filter(x => x.id !== a.id); save();
  if (acct && acct.id === a.id) { try { const p = JSON.parse(ls(getI, WKEY) || '[]'); p.push({ ns: a.legacy ? '' : a.id, legacy: !!a.legacy }); ls(setI, WKEY, JSON.stringify(p)); } catch (e) { /* ok */ } leave(); return; }
  wipeData(a.legacy ? '' : a.id, !!a.legacy); then && then();
}

// ---------- the picker: "who's using Sudo Make Art?" ----------
function picker() {
  const ov = h('div', { id: 'acct-pick', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Who is using Sudo Make Art' }); document.body.append(ov);
  const show = () => {
    fresh(); const tiles = list.map(a => { const t = h('div', { class: 'acct-tilewrap' }, h('button', { type: 'button', class: 'acct-tile', title: 'Open ' + a.name, onclick: () => open(a) }, avatar(a, 96), h('b', { style: ncs(a) }, (a.lock ? '🔒 ' : '') + a.name), a.status ? h('small', {}, a.status.slice(0, 60)) : null), h('span', { class: 'acct-tm' }, h('button', { type: 'button', title: 'Edit', 'aria-label': 'Edit ' + a.name, onclick: () => form(a) }, '✎'), h('button', { type: 'button', title: 'Remove', 'aria-label': 'Remove ' + a.name, onclick: () => removeAccount(a, show) }, '×'))); return t; });
    ov.replaceChildren(h('div', { class: 'acct-wrap' }, h('h1', {}, list.length ? 'Who’s using Sudo Make Art?' : 'Welcome to Sudo Make Art'),
      list.length ? null : h('p', { class: 'acct-hint' }, 'Make an account to keep your own projects and library, or just carry on as a guest.'),
      h('div', { class: 'acct-tiles' }, tiles, h('div', { class: 'acct-tilewrap' }, h('button', { type: 'button', class: 'acct-tile add', onclick: () => form(null) }, h('span', { class: 'acct-av plus' }, '+'), h('b', {}, 'New account')))),
      h('button', { type: 'button', class: 'acct-guest', onclick: guest, title: 'Use every tool; nothing is saved when you leave' }, 'Continue as guest'), h('p', { class: 'acct-hint' }, 'A guest can use everything, but nothing is saved. Accounts keep each person’s work separate. Nothing leaves this computer.')));
  };
  const form = a => { ov.replaceChildren(h('div', { class: 'acct-wrap' }, editor(a, saved => { if (!a) open(saved); else show(); }, show))); };
  show();
}

// ---------- inside the app: the chip in the top bar, its card (with the private status note), and the status on Home ----------
let statusTimer = 0;
function saveStatus(t) { clearTimeout(statusTimer); statusTimer = setTimeout(() => { fresh(); const a = list.find(x => acct && x.id === acct.id); if (a) { a.status = t.slice(0, 300); save(); if (acct) acct.status = a.status; document.dispatchEvent(new CustomEvent('sma-status', { detail: a.status })); } }, 450); }
function statusBox(cls) {
  const t = h('textarea', { class: cls, rows: 2, maxlength: 300, spellcheck: false, placeholder: 'a thought, a plan, how you feel… only you see this', 'aria-label': 'Status note (only you see it)' }); t.value = acct ? acct.status : '';
  t.addEventListener('input', () => saveStatus(t.value)); t.addEventListener('blur', () => { saveStatus(t.value); }); t.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Escape') t.blur(); });
  document.addEventListener('sma-status', ev => { if (document.activeElement !== t && t.value !== ev.detail) t.value = ev.detail; }); return t;
}
function editCurrent() {
  const ov = h('div', { class: 'acct-modal' }); const close = () => ov.remove(); ov.append(h('div', { class: 'acct-wrap' }, editor(acct, a => { acct = a; close(); refreshUI(); }, close))); document.body.append(ov);
  if (acct) { const rm = h('button', { type: 'button', class: 'acct-remove', onclick: () => removeAccount(acct) }, 'Remove this account…'); ov.querySelector('.acct-card').append(rm); }
}
function chip() {
  for (const id of ['acct-chip', 'acct-card', 'h-acct']) { const old = document.getElementById(id); if (old) old.remove(); } // rebuilt when the account changes
  const top = document.getElementById('top'); if (!top) return;
  const me = mode === 'account' ? acct : null, label = me ? me.name : 'Guest';
  const b = h('button', { id: 'acct-chip', type: 'button', class: 'dz', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', title: me ? 'Your account: ' + me.name : 'You are a guest: nothing you make is saved' }, avatar(me, 22), h('span', { class: 'acct-name', style: ncs(me) }, label));
  const card = h('div', { id: 'acct-card', hidden: true, role: 'dialog', 'aria-label': 'Account' });
  card.append(...(me ? [h('div', { class: 'acct-cl' }, 'Status (only you see this)'), statusBox('acct-status')] : []), plated(me, h('div', { class: 'acct-me' }, avatar(me, 48), h('div', {}, h('b', { style: ncs(me) }, label), h('small', {}, me ? 'Your projects and library are private to this account.' : 'Nothing you make as a guest is saved.')))),
    h('div', { class: 'acct-btns' }, h('button', { type: 'button', onclick: leave }, 'Switch account'), me ? h('button', { type: 'button', onclick: () => { card.hidden = true; editCurrent(); } }, 'Edit account') : null, me ? h('button', { type: 'button', id: 'acct-settings', onclick: () => { card.hidden = true; if (window.SMA_SETTINGS) window.SMA_SETTINGS.open(); } }, 'Settings') : null));
  const toggle = v => { card.hidden = !v; b.setAttribute('aria-expanded', String(v)); };
  b.onclick = ev => { ev.stopPropagation(); toggle(card.hidden); }; document.addEventListener('click', ev => { if (!card.hidden && !card.contains(ev.target) && ev.target !== b) toggle(false); }); document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !card.hidden) toggle(false); });
  top.append(b); document.body.append(card);
  // the same status above the profile on the Home screen
  const hero = document.querySelector('.home-hero'); if (hero) { const home = h('div', { id: 'h-acct' }, me && me.deco && me.deco.banner ? h('div', { class: 'h-banner', style: `background-image:url("${me.deco.banner}")` }) : null, me ? statusBox('h-status') : null, plated(me, h('div', { class: 'h-acct-row' }, avatar(me, 40), h('b', { style: ncs(me) }, label), h('small', {}, me ? '' : 'guest: nothing is saved'))), h('button', { type: 'button', class: 'link', onclick: leave }, 'switch account')); hero.prepend(home); }
}
const refreshUI = () => { if (mode === 'account') chip(); };
// use a decoration made in the Profile decorations tool on this account (called from src/decoexport.js)
function setDeco(kind, url) {
  if (mode !== 'account' || !acct) return { ok: false, error: 'Open an account first: a guest keeps nothing.' };
  if (!DECO_KINDS[kind]) return { ok: false, error: 'That kind of decoration is not used for an account.' };
  if (typeof url !== 'string' || !/^data:image\//.test(url)) return { ok: false, error: 'That picture could not be used.' };
  if (url.length > DECO_CAP[kind]) return { ok: false, error: `That ${DECO_KINDS[kind]} is too big for an account (${Math.round(url.length / 1000)} KB; the limit is ${Math.round(DECO_CAP[kind] / 1000)} KB). Try a drawing, or a smaller picture.` };
  fresh(); const a = list.find(x => x.id === acct.id); if (!a) return { ok: false, error: 'That account is gone.' };
  const before = a.deco; a.deco = { ...(a.deco || {}), [kind]: url };
  if (!save()) { a.deco = before; return { ok: false, error: 'Could not save it: the browser storage is full. Remove another decoration first.' }; }
  acct = a; refreshUI(); return { ok: true, what: DECO_KINDS[kind] };
}
const start = () => { document.documentElement.dataset.account = mode; if (mode === 'pick') picker(); else { chip(); if (mode === 'account' && acct && acct.lock && window.SMA_GATE) window.SMA_GATE(); } };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
window.SMA_ACCOUNTS = { setDeco, deco: () => ({ ...((acct && acct.deco) || {}) }), mode: () => mode, current: () => (acct ? { id: acct.id, name: acct.name } : null), namespace: () => NS, lock: () => (acct && acct.lock ? acct.lock.type : 'none'), list: () => list.map(a => ({ id: a.id, name: a.name })), leave };
// what src/vault.js and src/acctsettings.js need (not for other scripts)
window.SMA_ACCOUNTS_INT = { ncs, h, avatar, plated, editCurrent, removeAccount: () => acct && removeAccount(acct), DECO_KINDS, DECO_CAP, cleanLock,
  me: () => (mode === 'account' ? acct : null),
  update(patch) { fresh(); const a = acct && list.find(x => x.id === acct.id); if (!a) return false; const before = { ...a }; Object.assign(a, patch); if (!save()) { Object.assign(a, before); return false; } acct = a; return true; },
  refresh: () => refreshUI() };
})();
