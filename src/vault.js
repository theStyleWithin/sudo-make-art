// Account locks and the project vault (set up in Settings, src/acctsettings.js). Two kinds of lock, and the choice is the person's:
//   curtain: a PIN or passcode is asked when the account opens. It hides the account from anyone sharing the screen or the computer,
//            but nothing is encrypted: whoever can read the files can still read the projects. Honest privacy, not security.
//   vault:   the passcode also encrypts the account's projects (AES-256-GCM). A random master key does the sealing; the passcode only
//            wraps that key (PBKDF2-SHA-256, 600,000 rounds), so changing the passcode never re-writes the projects. The key lives in
//            memory only: close the app (or "Lock now") and it is gone. There is no recovery: forget the passcode and the projects stay sealed.
// Only the project files are sealed (their contents, names and thumbnails). The kind of project and the date stay visible so the
// home screen can sort them. The library (Sources / Assets) is not encrypted in this version. Everything uses the browser's built-in
// WebCrypto: no libraries, nothing leaves the computer.
(() => {
'use strict';
const A = window.SMA_ACCOUNTS_INT; if (!A) return;
const subtle = window.crypto && window.crypto.subtle;
const enc = new TextEncoder(), dec = new TextDecoder();
const TAG = 'enc:v1:', VAULT_IT = 600000, CURTAIN_IT = 200000;
const rand = n => crypto.getRandomValues(new Uint8Array(n));
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const bits = async (pass, salt, it) => new Uint8Array(await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: it }, await subtle.importKey('raw', enc.encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']), 256));
const aes = (raw, use, extractable = false) => subtle.importKey('raw', raw, 'AES-GCM', extractable, use);

let key = null; // the vault's master key, in memory only
const lockOf = () => { const m = A.me(); return m && m.lock ? m.lock : null; };
const state = () => { const l = lockOf(); return l ? l.type : 'none'; };
const usable = () => !!subtle;

// ---------- sealing and opening text ----------
async function seal(text) { if (!key) throw new Error('The vault is locked.'); const iv = rand(12), ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text))); const o = new Uint8Array(12 + ct.length); o.set(iv); o.set(ct, 12); return TAG + b64(o); }
async function open(text) {
  if (typeof text !== 'string' || !text.startsWith(TAG)) return text; // not sealed (or sealed before the vault was turned on)
  if (!key) throw new Error('The vault is locked.');
  const o = unb64(text.slice(TAG.length)); return dec.decode(await subtle.decrypt({ name: 'AES-GCM', iv: o.subarray(0, 12) }, key, o.subarray(12)));
}

// ---------- checking and creating passcodes ----------
const checkPass = (kind, p) => { if (typeof p !== 'string') return 'Enter a passcode.'; if (kind === 'pin') return /^\d{4,32}$/.test(p) ? '' : 'A PIN is 4 to 32 digits.'; return p.length >= 6 && p.length <= 128 ? '' : 'A passcode is 6 to 128 characters.'; };
async function makeCurtain(kind, pass) { const salt = rand(16); return { type: 'curtain', kind, salt: b64(salt), it: CURTAIN_IT, hash: b64(await bits(pass, salt, CURTAIN_IT)) }; }
async function makeVault(kind, pass, raw) { const salt = rand(16), kek = await aes(await bits(pass, salt, VAULT_IT), ['encrypt', 'decrypt']), iv = rand(12), ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, kek, raw)); const w = new Uint8Array(12 + ct.length); w.set(iv); w.set(ct, 12); return { type: 'vault', kind, salt: b64(salt), it: VAULT_IT, wrap: b64(w) }; }
// returns the master key bytes of a vault lock, or null if the passcode is wrong
async function unwrap(l, pass) { try { const kek = await aes(await bits(pass, unb64(l.salt), l.it), ['decrypt']), w = unb64(l.wrap); return new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: w.subarray(0, 12) }, kek, w.subarray(12))); } catch (e) { return null; } }
// true if the passcode fits the current lock; for a vault this also opens it
async function verify(pass) {
  const l = lockOf(); if (!l || typeof pass !== 'string' || !pass) return false;
  if (l.type === 'curtain') return same(b64(await bits(pass, unb64(l.salt), l.it)), l.hash);
  const raw = await unwrap(l, pass); if (!raw) return false; key = await aes(raw, ['encrypt', 'decrypt']); return true;
}

// ---------- the project store, sealed when a vault is on ----------
const SEALED_NAME = 'Private project';
async function openMeta(m) { // the name and picture of a sealed project are packed into its thumbnail field
  if (!m || typeof m.thumb !== 'string' || !m.thumb.startsWith(TAG) || !key) return m;
  try { const p = JSON.parse(await open(m.thumb)); return { ...m, name: p.name || 'Untitled', thumb: p.thumb || null }; } catch (e) { return m; }
}
async function openRecord(r) { if (!r) return r; const m = await openMeta(r); return typeof r.data === 'string' && r.data.startsWith(TAG) ? { ...m, data: await open(r.data) } : m; }
async function sealRecord(r) {
  let pack = await seal(JSON.stringify({ name: r.name, thumb: r.thumb }));
  if (pack.length > 390000) pack = await seal(JSON.stringify({ name: r.name, thumb: null })); // the desktop file store keeps thumbnails under 400 KB
  return { ...r, name: SEALED_NAME, thumb: pack, data: await seal(r.data) };
}
function wrapStore(Raw) {
  const refuse = () => { throw new Error('This account’s vault is locked: unlock it first.'); };
  return {
    list: async () => { const l = await Raw.list(); return key ? Promise.all(l.map(openMeta)) : l; },
    get: async id => openRecord(await Raw.get(id)),
    put: async r => { if (state() === 'vault') { if (!key) refuse(); return openMeta(await Raw.put(await sealRecord(r))); } return Raw.put(r); },
    del: id => Raw.del(id),
    folder: Raw.folder,
  };
}
// rewrite every project sealed (toSealed) or plain, oldest first so the order on Home stays the same
async function rewriteAll(toSealed, progress) {
  const Raw = window.SMA && window.SMA.storeRaw; if (!Raw) return;
  const metas = (await Raw.list()).sort((a, b) => a.updated - b.updated);
  for (let i = 0; i < metas.length; i++) {
    const r = await openRecord(await Raw.get(metas[i].id)); if (!r) continue;
    const plain = { id: r.id, type: r.type, name: r.name, data: r.data, thumb: r.thumb };
    await Raw.put(toSealed ? await sealRecord(plain) : plain); if (progress) progress(i + 1, metas.length);
  }
}

// ---------- changing the lock ----------
const need = () => { if (!usable()) throw new Error('This browser has no built-in encryption (WebCrypto), so locks cannot be used here.'); };
const fail = m => { throw new Error(m); };
const save = l => { if (!A.update({ lock: l })) fail('Could not save the lock: the browser storage is full.'); };
async function enable(type, kind, pass, progress) {
  need(); if (state() !== 'none') fail('This account is already locked.'); const bad = checkPass(kind, pass); if (bad) fail(bad);
  if (type === 'curtain') { save(await makeCurtain(kind, pass)); return; }
  const raw = rand(32); save(await makeVault(kind, pass, raw)); key = await aes(raw, ['encrypt', 'decrypt']); // the key is safe in the account record before anything is re-written
  try { await rewriteAll(true, progress); } catch (e) { fail('Some projects could not be sealed (' + (e && e.message || e) + '). Your passcode is set; new saves are sealed, older ones are still readable. Try again from Settings.'); }
}
async function change(oldPass, kind, newPass) {
  need(); const l = lockOf(); if (!l) fail('This account is not locked.'); const bad = checkPass(kind, newPass); if (bad) fail(bad);
  if (!(await verify(oldPass))) fail('That is not the current passcode.');
  if (l.type === 'curtain') { save(await makeCurtain(kind, newPass)); return; }
  const raw = await unwrap(l, oldPass); if (!raw) fail('That is not the current passcode.'); save(await makeVault(kind, newPass, raw));
}
async function disable(pass, progress) {
  need(); const l = lockOf(); if (!l) return; if (!(await verify(pass))) fail('That is not the current passcode.');
  if (l.type === 'vault') await rewriteAll(false, progress); // every project is made readable again first; the lock goes last
  save(null); key = null;
}
// curtain <-> vault, keeping the same passcode
async function convert(pass, to, progress) {
  need(); const l = lockOf(); if (!l || l.type === to) return; if (!(await verify(pass))) fail('That is not the current passcode.');
  if (to === 'vault') { const raw = rand(32); save(await makeVault(l.kind, pass, raw)); key = await aes(raw, ['encrypt', 'decrypt']); await rewriteAll(true, progress); return; }
  await rewriteAll(false, progress); save(await makeCurtain(l.kind, pass)); key = null;
}
const lockNow = () => { key = null; location.reload(); };

// ---------- the screen that asks for the passcode ----------
function gate() {
  const l = lockOf(), me = A.me(); if (!l || !me) return;
  const h = A.h, kids = [...document.body.children]; kids.forEach(k => k.setAttribute('inert', ''));
  const pass = h('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', 'aria-label': l.kind === 'pin' ? 'PIN' : 'Passcode', placeholder: l.kind === 'pin' ? 'PIN' : 'Passcode', inputmode: l.kind === 'pin' ? 'numeric' : 'text', maxlength: 128 });
  const err = h('p', { class: 'acct-err', role: 'alert' }), go = h('button', { type: 'button', class: 'pri' }, 'Unlock');
  let fails = 0, busy = false;
  const ov = h('div', { id: 'acct-gate', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Unlock ' + me.name },
    h('div', { class: 'acct-wrap' }, A.plated(me, h('div', { class: 'acct-gt' }, A.avatar(me, 96), h('h1', { style: A.ncs(me) }, me.name))),
      h('p', { class: 'acct-hint' }, l.type === 'vault' ? 'This account’s projects are sealed in a vault. Enter your ' + (l.kind === 'pin' ? 'PIN' : 'passcode') + ' to open them.' : 'This account is locked. Enter your ' + (l.kind === 'pin' ? 'PIN' : 'passcode') + ' to open it.'),
      h('div', { class: 'acct-gf' }, pass, go), err,
      h('button', { type: 'button', class: 'acct-guest', onclick: () => window.SMA_ACCOUNTS.leave() }, 'Switch account')));
  document.body.append(ov); setTimeout(() => pass.focus(), 30);
  const attempt = async () => {
    if (busy || !pass.value) return; busy = true; go.disabled = true; err.textContent = l.type === 'vault' ? 'Opening the vault…' : '';
    await new Promise(r => setTimeout(r, 30)); let ok = false; try { ok = await verify(pass.value); } catch (e) { ok = false; }
    if (ok) { kids.forEach(k => k.removeAttribute('inert')); ov.remove(); document.dispatchEvent(new CustomEvent('sma-unlocked')); return; }
    fails++; pass.value = ''; err.textContent = 'That is not right.';
    const wait = fails >= 3 ? Math.min(60, (fails - 2) * 5) : 0; // slows down guessing at the keyboard
    for (let s = wait; s > 0; s--) { err.textContent = `That is not right. Try again in ${s} s.`; await new Promise(r => setTimeout(r, 1000)); }
    err.textContent = fails >= 3 ? 'That is not right.' : err.textContent; busy = false; go.disabled = false; pass.focus();
  };
  go.onclick = attempt; pass.addEventListener('keydown', ev => { if (ev.key === 'Enter') attempt(); });
}

window.SMA_GATE = gate;
window.SMA_VAULT = { state, usable, unlocked: () => !!key, checkPass, enable, change, disable, convert, verify, lockNow, wrapStore, seal, open, VAULT_IT };
})();
