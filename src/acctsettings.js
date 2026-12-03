// Settings for the open account: its details, its lock (a curtain, or a vault that encrypts the projects) and its decorations.
// The lock itself is in src/vault.js; the account records are in src/accounts.js. Everything here stays on this computer.
(() => {
'use strict';
const I = window.SMA_ACCOUNTS_INT, V = window.SMA_VAULT; if (!I) return;
const h = I.h, KINDS = I.DECO_KINDS, CAP = I.DECO_CAP;
const cap = s => s[0].toUpperCase() + s.slice(1);
let ov = null, flash = '';

const field = (label, input) => h('label', { class: 'set-f' }, h('span', {}, label), input);
const pw = (kind, label) => h('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', 'aria-label': label, inputmode: kind === 'pin' ? 'numeric' : 'text', maxlength: 128 });

// ---------- Security ----------
function security(body) {
  const me = I.me(), state = V ? V.state() : 'none', msg = h('p', { class: 'set-msg', role: 'status' }, flash); flash = '';
  const say = (t, bad) => { msg.textContent = t; msg.className = 'set-msg' + (bad ? ' bad' : ''); };
  const repaint = () => { body.replaceChildren(); security(body); };
  const run = async (btns, fn) => { btns.forEach(b => { b.disabled = true; }); try { await fn(); } catch (e) { say(e && e.message || String(e), true); btns.forEach(b => { b.disabled = false; }); return false; } return true; };
  const progress = (i, n) => say(`Working on your projects… ${i} of ${n}`);
  if (!V || !V.usable()) { body.append(h('p', { class: 'set-note' }, 'Locks need the browser’s built-in encryption, which is not available here.')); return; }

  if (state === 'none') {
    let mode = 'none', kind = 'pin';
    const kindSel = h('select', { 'aria-label': 'Lock with' }, h('option', { value: 'pin' }, 'a PIN (numbers)'), h('option', { value: 'pass' }, 'a passcode (letters, numbers, anything)'));
    let p1 = pw('pin', 'New PIN'), p2 = pw('pin', 'Repeat'); const form = h('div', { class: 'set-form', hidden: true }), warn = h('p', { class: 'set-warn' }), apply = h('button', { type: 'button', class: 'pri', disabled: true }, 'Turn on');
    const opt = (v, title, text) => h('label', { class: 'set-opt' }, h('input', { type: 'radio', name: 'lockmode', value: v, checked: v === 'none', onchange: () => { mode = v; paint(); } }), h('span', {}, h('b', {}, title), h('small', {}, text)));
    const paint = () => {
      form.hidden = mode === 'none'; apply.disabled = mode === 'none'; kind = kindSel.value; p1 = pw(kind, kind === 'pin' ? 'New PIN' : 'New passcode'); p2 = pw(kind, 'Repeat it');
      form.replaceChildren(field('Lock with', kindSel), field(kind === 'pin' ? 'New PIN (4 or more digits)' : 'New passcode (6 or more characters)', p1), field('Repeat it', p2));
      warn.textContent = mode === 'vault' ? (kind === 'pin' ? 'A short PIN can be guessed by trying every combination, even though each try is slowed down. For a vault, 8 or more digits, or a passcode, is much stronger. ' : '') + 'There is no way to get your projects back if you forget this ' + (kind === 'pin' ? 'PIN' : 'passcode') + ': nobody, including the app, can open the vault without it.'
        : mode === 'curtain' ? 'This only hides your account while the app is open. It does not encrypt anything: someone who can open your files can still read your projects. Choose “lock and encrypt” if you want that.' : '';
    };
    kindSel.onchange = paint;
    apply.onclick = async () => {
      if (p1.value !== p2.value) return say('The two do not match.', true); const bad = V.checkPass(kind, p1.value); if (bad) return say(bad, true);
      if (mode === 'vault' && !confirm('Turn on the vault?\n\nYour projects will be encrypted with this ' + (kind === 'pin' ? 'PIN' : 'passcode') + '. If you forget it they CANNOT be recovered.\n\n(Your library of Sources and Assets is not encrypted.)')) return;
      say(mode === 'vault' ? 'Sealing your projects…' : 'Setting the lock…');
      if (await run([apply], () => V.enable(mode, kind, p1.value, progress))) { say(''); repaint(); }
    };
    body.append(h('p', { class: 'set-note' }, 'This account is not locked. Anyone who picks it can open it. You choose how much protection you want:'),
      opt('none', 'No lock', 'Anyone who opens Sudo Make Art can open this account.'),
      opt('curtain', 'Lock it with a PIN or passcode', 'Asked each time the account opens. Hides it from people nearby. Nothing is encrypted.'),
      opt('vault', 'Lock it and encrypt my projects in a vault', 'The passcode also seals your projects (AES-256), so they cannot be read without it. No recovery if you forget it.'),
      form, warn, h('div', { class: 'acct-btns' }, apply), msg);
    paint(); form.hidden = true; return;
  }

  const l = me.lock, isVault = state === 'vault', act = h('div', { class: 'set-form' });
  const word = l.kind === 'pin' ? 'PIN' : 'passcode';
  const form = (title, fields, okLabel, go, danger) => { const els = fields.map(f => h('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', 'aria-label': f.label, maxlength: 128, inputmode: f.pin ? 'numeric' : 'text' })), b = h('button', { type: 'button', class: danger ? 'danger' : 'pri' }, okLabel);
    b.onclick = async () => { say(''); if (await run([b], () => go(els.map(e => e.value)))) { flash = msg.textContent; repaint(); } };
    act.replaceChildren(h('b', {}, title), ...fields.map((f, i) => field(f.label, els[i])), isVault && go.long ? h('p', { class: 'set-note' }, 'This re-writes your projects, so it can take a moment.') : null, b); setTimeout(() => els[0] && els[0].focus(), 20); };
  const btn = (t, fn, cls) => h('button', { type: 'button', class: cls || '', onclick: fn }, t);
  body.append(h('div', { class: 'set-status ' + state }, h('b', {}, isVault ? '🔒 Locked, projects encrypted (vault)' : '🔒 Locked (curtain, projects not encrypted)'),
      h('small', {}, isVault ? 'Your projects are sealed with your ' + word + '. The library of Sources and Assets is not encrypted. If you forget the ' + word + ', the projects cannot be recovered.' : 'Your ' + word + ' hides the account while the app is open. Files on this computer are not encrypted.')),
    h('div', { class: 'acct-btns' },
      btn('Lock now', () => { if (V.state() === 'vault' || V.state() === 'curtain') V.lockNow(); }),
      btn('Change ' + word + '…', () => { form('Change ' + word, [{ label: 'Current ' + word, pin: l.kind === 'pin' }, { label: 'New ' + word, pin: false }, { label: 'Repeat the new one', pin: false }], 'Change it', async v => { if (v[1] !== v[2]) throw new Error('The two new ones do not match.'); await V.change(v[0], /^\d{4,32}$/.test(v[1]) ? 'pin' : 'pass', v[1]); say('Changed. Your projects did not need to be re-written.'); }); }),
      isVault ? btn('Keep the lock, stop encrypting…', () => form('Stop encrypting', [{ label: 'Your ' + word, pin: l.kind === 'pin' }], 'Decrypt my projects', Object.assign(async v => { await V.convert(v[0], 'curtain', progress); say('Your projects are readable again. The lock stays.'); }, { long: true }))) : btn('Also encrypt my projects…', () => form('Encrypt my projects', [{ label: 'Your ' + word, pin: l.kind === 'pin' }], 'Encrypt (no recovery)', Object.assign(async v => { if (!confirm('Encrypt your projects with this ' + word + '?\n\nIf you forget it they CANNOT be recovered.')) throw new Error('Cancelled.'); await V.convert(v[0], 'vault', progress); say('Your projects are sealed in the vault.'); }, { long: true }))),
      btn(isVault ? 'Turn off lock and encryption…' : 'Turn off the lock…', () => form(isVault ? 'Turn off the lock and decrypt my projects' : 'Turn off the lock', [{ label: 'Your ' + word, pin: l.kind === 'pin' }], isVault ? 'Decrypt and unlock' : 'Turn off', Object.assign(async v => { await V.disable(v[0], progress); say('The lock is off.'); }, { long: true }), true), 'danger')),
    act, msg);
}

// ---------- Decorations ----------
const readText = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error('That file could not be read.')); r.readAsText(f); });
const readURL = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error('That file could not be read.')); r.readAsDataURL(f); });
const svgURL = svg => 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
const loadImg = url => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('That picture could not be opened.')); im.src = url; });
// a picture over the account's size limit is shrunk (a drawing/SVG cannot be, and says so)
async function fit(kind, url) {
  if (url.length <= CAP[kind]) return { url, shrunk: false };
  if (/^data:image\/svg/.test(url)) throw new Error(`That drawing is too big for a ${KINDS[kind]} (${Math.round(url.length / 1000)} KB; the limit is ${Math.round(CAP[kind] / 1000)} KB). Simplify it, or use a picture instead.`);
  const im = await loadImg(url);
  for (const sc of [1, 0.75, 0.55, 0.4, 0.28]) {
    const c = document.createElement('canvas'); c.width = Math.max(8, Math.round(im.naturalWidth * sc)); c.height = Math.max(8, Math.round(im.naturalHeight * sc)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    for (const q of [0.92, 0.8, 0.65]) { const o = c.toDataURL('image/webp', q); if (o.startsWith('data:image/webp') && o.length <= CAP[kind]) return { url: o, shrunk: true }; }
  }
  throw new Error(`That picture is too big for a ${KINDS[kind]} even when shrunk. Try a smaller one.`);
}
// the usable items of an .asdeco pack: { kind, name, url }
async function packItems(text) {
  let o; try { o = JSON.parse(text); } catch (e) { throw new Error('That file is not a decoration pack (it is not valid JSON).'); }
  if (!o || o.format !== 'anti-social-decorations' || !Array.isArray(o.items)) throw new Error('That file is not a .asdeco decoration pack.');
  const out = [], skipped = [];
  for (const it of o.items.slice(0, 200)) {
    if (!it || !KINDS[it.kind]) continue; const name = String(it.name || KINDS[it.kind]).replace(/[\u0000-\u001f<>]/g, ' ').slice(0, 40);
    if (typeof it.art === 'string' && /^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(it.art)) out.push({ kind: it.kind, name, url: svgURL(it.art) });
    else if (typeof it.image === 'string' && /^data:image\/(png|jpeg|webp|gif)[;,]/.test(it.image)) out.push({ kind: it.kind, name, url: it.image });
    else skipped.push(name);
  }
  return { items: out, skipped, name: String(o.name || 'Decoration pack').slice(0, 60) };
}

function decorations(body) {
  const msg = h('p', { class: 'set-msg', role: 'status' }), list = h('div', { class: 'set-packs' });
  const say = (t, bad) => { msg.textContent = t; msg.className = 'set-msg' + (bad ? ' bad' : ''); };
  const apply = async (kind, url, label) => {
    try { const f = await fit(kind, url), r = window.SMA_ACCOUNTS.setDeco(kind, f.url); if (!r.ok) throw new Error(r.error); say(`${cap(r.what)} set${label ? ': ' + label : ''}.${f.shrunk ? ' It was shrunk to fit (a moving picture becomes still).' : ''}`); list.replaceChildren(); paint(); }
    catch (e) { say(e.message, true); }
  };
  const showPack = (items, skipped, name) => {
    list.replaceChildren(h('b', {}, name), items.length ? null : h('p', { class: 'set-note' }, 'Nothing in that pack can be used here.'),
      ...items.map(it => h('div', { class: 'set-pack' }, h('img', { src: it.url, alt: '', class: 'acct-dprev ' + it.kind }), h('span', {}, `${it.name} · ${KINDS[it.kind]}`), h('button', { type: 'button', onclick: () => apply(it.kind, it.url, it.name) }, 'Use'))),
      skipped.length ? h('p', { class: 'set-note' }, `Skipped ${skipped.length} that this app cannot show here (for example videos): ${skipped.slice(0, 5).join(', ')}.`) : null);
  };
  const take = async (file, kind) => {
    if (!file) return; say('');
    try {
      if (/\.(asdeco|json)$/i.test(file.name) || file.type === 'application/json') { const p = await packItems(await readText(file)); const mine = kind ? p.items.filter(i => i.kind === kind) : p.items; showPack(mine.length ? mine : p.items, p.skipped, p.name); if (!p.items.length) say('Nothing in that pack can be used here.', true); else say('Pick one to use.'); return; }
      if (!kind) throw new Error('Choose the kind of decoration first, then add the picture.');
      if (!/^image\//.test(file.type) && !/\.(png|jpe?g|webp|gif|svg)$/i.test(file.name)) throw new Error('Choose a picture (PNG, JPG, WebP, GIF or SVG) or a .asdeco pack.');
      const url = await readURL(file); const t = file.type || (/\.svg$/i.test(file.name) ? 'image/svg+xml' : ''); await apply(kind, /^data:image\//.test(url) ? url : url.replace(/^data:[^;,]*/, 'data:' + t), file.name);
    } catch (e) { say(e.message, true); }
  };
  const mkInput = kind => h('input', { type: 'file', accept: '.png,.jpg,.jpeg,.webp,.gif,.svg,.asdeco,.json,image/*', hidden: true, onchange: ev => { take(ev.target.files[0], kind); ev.target.value = ''; } });
  const rows = h('div', { class: 'set-decos' });
  const paint = () => {
    const cur = window.SMA_ACCOUNTS.deco();
    rows.replaceChildren(...Object.keys(KINDS).map(k => { const inp = mkInput(k); return h('div', { class: 'set-deco' }, cur[k] ? h('img', { src: cur[k], alt: '', class: 'acct-dprev ' + k }) : h('span', { class: 'acct-dprev none' }, 'none'), h('b', {}, cap(KINDS[k])),
      h('span', { class: 'set-grow' }), inp, h('button', { type: 'button', onclick: () => inp.click() }, cur[k] ? 'Replace…' : 'Add from a file…'),
      cur[k] ? h('button', { type: 'button', onclick: () => { const r = I.update({ deco: Object.fromEntries(Object.entries(cur).filter(([x]) => x !== k)) }); if (r) { I.refresh(); say(cap(KINDS[k]) + ' removed.'); paint(); } else say('Could not remove it.', true); } }, 'Remove') : null); }));
  };
  const pack = mkInput(null);
  body.append(h('p', { class: 'set-note' }, 'Add your own: pictures for the border round your avatar, the plate behind your name and the banner on Home. Use a PNG, JPG, WebP, GIF or SVG, or a .asdeco pack (the same packs Anti-Social imports). Nothing is uploaded.'),
    rows, h('div', { class: 'acct-btns' }, pack, h('button', { type: 'button', onclick: () => pack.click() }, 'Open a .asdeco pack…')), list, msg,
    h('p', { class: 'acct-hint left' }, 'To draw one, use New design → Profile decorations, then “Use on my Sudo Make Art account”. Pictures over the size limit are shrunk to fit.'));
  paint();
}

// ---------- Account ----------
function nameColour(me) {
  const cur = () => I.me() && I.me().nameColor || '', msg = h('small', { class: 'set-msg', role: 'status' });
  const pick = h('input', { type: 'color', value: cur() || '#ffffff', 'aria-label': 'Display name colour' });
  const apply = v => { if (!I.update({ nameColor: v })) { msg.textContent = 'Could not save it (storage is full).'; return; } msg.textContent = v ? 'Name colour saved for this account only.' : 'Back to the normal colour.'; document.querySelectorAll('.acct-name,#acct-card .acct-me b,#h-acct b,.set-body .acct-me b').forEach(e => { e.style.color = v; }); };
  pick.oninput = () => apply(pick.value);
  return h('div', { class: 'set-f' }, h('span', {}, 'Display name colour'), h('div', { class: 'acct-btns' }, pick, h('button', { type: 'button', onclick: () => { pick.value = '#ffffff'; apply(''); } }, 'Reset')), h('small', {}, 'Only for this account. It is never shared or exported.'), msg);
}
function account(body) {
  const me = I.me();
  body.append(I.plated(me, h('div', { class: 'acct-me' }, I.avatar(me, 56), h('div', {}, h('b', { style: I.ncs(me) }, me.name), h('small', {}, 'Created ' + (me.created ? new Date(me.created).toLocaleDateString() : 'before accounts existed') + '. Everything here stays on this computer.')))),
    h('div', { class: 'acct-btns' }, h('button', { type: 'button', onclick: () => { close(); I.editCurrent(); } }, 'Edit name, picture and colours'), h('button', { type: 'button', onclick: () => { close(); window.SMA_ACCOUNTS.leave(); } }, 'Switch account'), h('button', { type: 'button', class: 'danger', onclick: () => { close(); I.removeAccount(); } }, 'Remove this account…')),
    nameColour(me),
    h('p', { class: 'acct-hint left' }, 'Each account has its own projects, library, folders and settings. Removing an account deletes all of them from this computer.'));
}

// ---------- Gallery: the nameplates, avatar decorations and banners from the author's Anti-Social app (src/decolib.js, loaded when this tab opens) ----------
function gallery(body) {
  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let animate = !reduce, D = null; const cache = {}, msg = h('p', { class: 'set-msg', role: 'status' }), box = h('div', { class: 'gal' });
  const say = (t, bad) => { msg.textContent = t; msg.className = 'set-msg' + (bad ? ' bad' : ''); };
  const uri = svg => 'data:image/svg+xml,' + encodeURIComponent(svg);
  const art = () => cache[animate] || (cache[animate] = D.buildArt(animate));
  const load = () => D ? Promise.resolve() : new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'src/decolib.js'; sc.onload = () => { D = window.SMA_DECOLIB; D ? res() : rej(new Error('The gallery did not load.')); }; sc.onerror = () => rej(new Error('The gallery could not be loaded.')); document.head.append(sc); });
  const KIND = { plate: 'plate', wreath: 'wreath', bg: 'banner' }, LISTS = () => ({ plate: D.PLATES, wreath: D.WREATHS, bg: D.BACKGROUNDS });
  const use = (kind, svg, label) => { const r = window.SMA_ACCOUNTS.setDeco(kind, uri(svg)); if (!r.ok) { say(r.error, true); return false; } say(`${cap(r.what)} set: ${label}.`); return true; };
  const tile = (k, id, locked, season) => {
    const info = LISTS()[k].find(x => x.id === id) || { name: id, blurb: '' }, svg = k === 'bg' ? art().bg[id] : art()[k][id]; if (!svg) return null;
    const pic = k === 'wreath' ? h('span', { class: 'gal-av' }, h('span', { class: 'gal-face' }), h('img', { src: uri(svg), alt: '', class: 'gal-wr' })) : h('img', { src: uri(svg), alt: '', class: 'gal-' + k });
    return h('div', { class: 'gal-tile ' + k + (locked ? ' locked' : ''), title: info.blurb || '' }, pic, h('b', {}, info.name), h('small', {}, locked ? '\u{1F512} Opens ' + D.opensLabel(season) : (info.blurb || '')),
      h('button', { type: 'button', disabled: locked, onclick: () => use(KIND[k], svg, info.name) }, 'Use'));
  };
  const section = (se, open) => {
    const lockS = se.season && !D.isOpen(se.season), det = h('details', { class: 'gal-series' }, h('summary', {}, h('b', {}, se.name), h('small', {}, ' ' + se.blurb + (lockS ? ' \u{1F512} Opens ' + D.opensLabel(se.season) : ''))));
    if (open) det.open = true; let done = false;
    const fill = () => { if (done) return; done = true;
      for (const t of D.THEMES.filter(t => D.seriesOfTheme(t.id) === se.id)) { const lk = !D.isOpen(t.season); det.append(h('button', { type: 'button', class: 'gal-set', disabled: lk, title: t.blurb, onclick: () => { const a = art(); if (use('plate', a.plate[t.plate], t.name) && use('wreath', a.wreath[t.wreath], t.name) && use('banner', a.bg[t.bg], t.name)) say(`Wearing the whole set: ${t.name}.`); } }, lk ? `\u{1F512} ${t.name} · opens ${D.opensLabel(t.season)}` : `Wear the whole set: ${t.name}`)); }
      for (const g of se.groups) { const season = g.season || se.season, lk = !!season && !D.isOpen(season); if (g.name) det.append(h('h5', {}, g.name, lk ? h('span', { class: 'gal-lock' }, ' \u{1F512} Opens ' + D.opensLabel(season)) : null));
        for (const k of ['plate', 'wreath', 'bg']) if (g[k] && g[k].length) det.append(h('div', { class: 'gal-row ' + k }, ...g[k].map(id => tile(k, id, lk, season)).filter(Boolean))); } };
    det.addEventListener('toggle', () => { if (det.open) fill(); }); if (open) fill(); return det;
  };
  const plain = () => { const det = h('details', { class: 'gal-series' }, h('summary', {}, h('b', {}, 'Plain gradients'), h('small', {}, ' Simple colour banners.'))); let done = false;
    det.addEventListener('toggle', () => { if (!det.open || done) return; done = true; det.append(h('div', { class: 'gal-row bg' }, ...D.BANNERS.map(b => { const svg = D.bannerSvg(b.id); return h('div', { class: 'gal-tile bg' }, h('img', { src: uri(svg), alt: '', class: 'gal-bg' }), h('b', {}, b.name), h('button', { type: 'button', onclick: () => use('banner', svg, b.name) }, 'Use')); }))); }); return det; };
  const paint = () => { box.replaceChildren(...D.SERIES.map((se, i) => section(se, i === 0)), plain()); };
  const anim = h('input', { type: 'checkbox', checked: animate, onchange: e => { animate = e.target.checked; if (D) paint(); } });
  body.append(h('p', { class: 'set-note' }, 'The whole lineup of nameplates, avatar decorations and banners from Anti-Social, ready to wear on this account. Pick one and press Use, or wear a whole set at once. Sets for Thanksgiving, Christmas and Hanukkah open on their dates.'),
    h('label', { class: 'set-opt' }, anim, h('span', {}, h('b', {}, 'Moving pictures'), h('small', {}, reduce ? 'Off because your device asks for less motion.' : 'Turn off to see them standing still.'))), msg, box);
  load().then(() => { const nx = D.nextOpening(); if (nx) body.insertBefore(h('p', { class: 'set-note' }, '✨ Next up: ' + nx.name + ' · opens ' + D.opensLabel(nx.season)), msg); paint(); }).catch(e => say(e.message, true));
}

const TABS = [['account', 'Account', account], ['security', 'Security', security], ['decos', 'Decorations', decorations], ['gallery', 'Decoration gallery', gallery]];
const onKey = ev => { if (ev.key === 'Escape' && ov) { ev.stopPropagation(); close(); } };
function close() { document.removeEventListener('keydown', onKey, true); if (ov) { ov.remove(); ov = null; } }
function openSettings(tab) {
  if (!I.me()) return; close();
  const ALL = TABS.concat((window.SMA_SETTINGS_TABS || []).map(t => [t.id, t.label, b => t.render(b)])); // other modules (such as Home quotes) add their own tabs
  const body = h('div', { class: 'set-body' }), bar = h('div', { class: 'set-tabs', role: 'tablist' });
  const show = id => { [...bar.children].forEach(b => { const on = b.dataset.tab === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); }); body.replaceChildren(); (ALL.find(t => t[0] === id) || ALL[0])[2](body); };
  ALL.forEach(([id, label]) => bar.append(h('button', { type: 'button', role: 'tab', 'data-tab': id, onclick: () => show(id) }, label)));
  ov = h('div', { class: 'acct-modal', id: 'acct-settings-dlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Settings' }, h('div', { class: 'acct-wrap' }, h('div', { class: 'acct-card set-card' }, h('div', { class: 'set-head' }, h('h2', {}, 'Settings'), h('button', { type: 'button', class: 'set-x', 'aria-label': 'Close settings', onclick: close }, '✕')), bar, body)));
  ov.addEventListener('mousedown', ev => { if (ev.target === ov) close(); }); document.addEventListener('keydown', onKey, true);
  document.body.append(ov); show(tab || 'account'); const f = bar.querySelector('.on'); if (f) f.focus();
}
window.SMA_SETTINGS = { open: openSettings, close };
})();
