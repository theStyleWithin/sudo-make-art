// Text Grab: freeze the screen, drag over any text, and it is read right here on this computer (OCR in electron/ocr.js, no
// network). The result opens in a small window where it can be fixed, copied, or sent to Sudo Write Stuff: a new document
// or one you already have (picked from a drop-down). Original code for this project.
(() => {
'use strict';
const sma = window.sma, pin = sma && sma.pinpoint, ocr = sma && sma.ocr, tg = sma && sma.textgrab, $ = s => document.querySelector(s);
if (!pin || !ocr || !tg) return;
const el = (tag, attrs = {}, text) => { const e = Object.assign(document.createElement(tag), attrs); if (text !== undefined) e.textContent = text; return e; };
const clean = e => String(e && e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
function toast(t) { const n = el('div', { className: 'toast' }, t); document.body.append(n); setTimeout(() => n.remove(), 6000); }
const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' days ago'; };
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };

async function sendToWrite(text, id) { // id null = new document
  const W = window.SMA_write, apps = window.SMA_apps; if (!W) throw new Error('Sudo Write Stuff is not ready yet.');
  if (id) { const r = await window.SMA.store.get(id); if (!r) throw new Error('That document could not be found.'); W.load(r.data); W.setPid(r.id); }
  else { W.reset(); W.setName('Text grab ' + stamp()); }
  apps.choose('write'); W.append(text); W.show();
  return W.getName();
}

let dlg = null;
function showResult(res, opts = {}) {
  if (dlg) dlg.remove();
  dlg = el('dialog', { id: 'tg-dlg' });
  const ta = el('textarea', { id: 'tg-text', spellcheck: false, rows: 10, value: res.text, placeholder: 'No text was found in that area. Try again with a tighter box around the text.' });
  const info = el('p', { className: 'hint', id: 'tg-info' }, res.text ? (res.confidence == null ? 'Edit, copy or send it.' : `Read with ${res.confidence}% confidence. It is copied to your clipboard and kept in your Text Grab queue. Fix anything wrong before you use it.`) : 'No text found.');
  const copy = el('button', { type: 'button' }, 'Copy'), keep = el('button', { type: 'button', title: 'Keep this text in Assets on the home screen for later' }, opts.saved ? 'Update asset' : 'Save to Assets'), again = el('button', { type: 'button' }, 'Grab again'), close = el('button', { type: 'button' }, 'Close');
  const send = el('button', { type: 'button', id: 'tg-send', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, 'Send to Write Stuff ▾'), menu = el('div', { id: 'tg-menu', role: 'menu', hidden: true });
  const wrap = el('span', { className: 'tg-wrap' }, ''); wrap.append(send, menu);
  const row = el('div', { className: 'tg-row' }); row.append(copy, keep, wrap, el('span', { className: 'sp' }), again, close);
  dlg.append(el('h3', {}, 'Text Grab'), ta, info, row); document.body.append(dlg); dlg.showModal(); ta.focus(); ta.select();
  const text = () => ta.value.trim();
  const done = m => { info.textContent = m; info.className = 'hint'; };
  copy.onclick = async () => { if (!text()) return; await ocr.copy(ta.value); if (opts.entry) { opts.entry.text = ta.value; tg.update(opts.entry.id, ta.value).catch(() => {}); } done('Copied to the clipboard.'); };
  keep.onclick = async () => { if (!text()) return; const base = opts.saved ? opts.saved.name : 'Text grab ' + stamp().replace(':', '.') + '.txt';
    try { if (opts.saved) await window.SMA.delSource(opts.saved.id); const f = new File([ta.value], base, { type: 'text/plain' }); const rec = await window.SMA.addFiles([f]); opts.saved = (window.SMA.getSources().find(x => x.name === base && x.kind === 'text')) || opts.saved; keep.textContent = 'Update asset'; done('Saved to Assets as "' + base + '". Find it on the home screen under Assets.'); } catch (e) { info.textContent = clean(e); info.className = 'mh-bad'; } };
  close.onclick = () => dlg.close();
  again.onclick = () => { dlg.close(); grab(); };
  const hide = () => { menu.hidden = true; send.setAttribute('aria-expanded', 'false'); };
  const choose = async (id, label) => {
    hide(); if (!text()) return;
    try { await ocr.copy(ta.value); const name = await sendToWrite(text(), id); dlg.close(); toast(`Added to "${name}" in Sudo Write Stuff. It is also on your clipboard.`); }
    catch (e) { info.textContent = clean(e); info.className = 'mh-bad'; }
  };
  send.onclick = async () => {
    if (!menu.hidden) return hide();
    menu.textContent = ''; menu.hidden = false; send.setAttribute('aria-expanded', 'true');
    const mk = (t, sub, fn, cls) => { const b = el('button', { type: 'button', role: 'menuitem', className: cls || '' }); b.append(el('b', {}, t)); if (sub) b.append(el('small', {}, sub)); b.onclick = fn; menu.append(b); return b; };
    mk('➕ New document', 'Start a fresh page with this text', () => choose(null), 'tg-new');
    menu.append(el('div', { className: 'tg-h' }, 'Add to an existing document'));
    const hold = el('div', { className: 'tg-none' }, 'Loading…'); menu.append(hold);
    let items = []; try { items = (await window.SMA.store.list()).filter(i => i.type === 'write').sort((a, b) => b.updated - a.updated); } catch (e) {}
    hold.remove();
    if (!items.length) menu.append(el('div', { className: 'tg-none' }, 'No documents yet. Pick New document.'));
    items.slice(0, 60).forEach(i => mk(i.name || 'Untitled', ago(i.updated), () => choose(i.id)));
  };
  dlg.addEventListener('click', e => { if (!menu.hidden && !wrap.contains(e.target)) hide(); });
  dlg.addEventListener('close', () => { dlg.remove(); dlg = null; });
}

let busy = false;
// The grab itself (frozen screen, box, offline reading, clipboard, and the queue) is done by the app's main side (electron/textgrab.js), so it also
// works from the tray and from the shortcut while this window is hidden. Every grab is kept in the queue and copied to the clipboard at once.
async function grab(opts) {
  if (busy) return; busy = true;
  try {
    toast('Draw a box around the text…');
    const r = await tg.grab(); document.querySelectorAll('.toast').forEach(n => { if (n.textContent === 'Draw a box around the text…') n.remove(); });
    if (!r) return;
    if (r.empty) { showResult({ text: '' }); return; }
    const e = r.entry;
    if (opts && opts.target === 'here' && document.body.classList.contains('write-mode')) { window.SMA_write.append(e.text); toast('Added to this document. It is also on your clipboard and in your Text Grab queue.'); }
    else showResult({ text: e.text, confidence: e.confidence }, { entry: e });
  } catch (e) { toast(clean(e)); } finally { busy = false; await count(); }
}
// ---- the queue: everything grabbed stays here (even after the app is closed) until you delete it ----
let qn = 0; const qbtn = () => $('#h-tgqueue');
async function count() { try { qn = (await tg.list()).length; } catch (e) { qn = 0; } const b = qbtn(); if (b) b.textContent = 'Text Grab queue' + (qn ? ' (' + qn + ')' : ''); }
let qdlg = null;
async function showQueue() {
  if (qdlg) qdlg.remove();
  qdlg = el('dialog', { id: 'tg-qdlg' }); const form = el('div', { className: 'tg-q' }); form.append(el('h3', {}, 'Text Grab queue'));
  const items = await tg.list(), here = document.body.classList.contains('write-mode');
  form.append(el('p', { className: 'hint' }, 'Everything you grab is copied to the clipboard and kept here until you delete it, so you can paste it into a document later. Grab from anywhere: the Text Grab button, the tray menu, or Ctrl+Alt+G (where your system allows a shortcut).'));
  const list = el('div', { className: 'tg-qlist' }); form.append(list);
  if (!items.length) list.append(el('p', { className: 'hint' }, 'Nothing grabbed yet.'));
  items.forEach(i => {
    const row = el('div', { className: 'tg-qrow' }), txt = el('div', { className: 'tg-qtxt', title: i.text }, i.text.length > 240 ? i.text.slice(0, 240) + '…' : i.text);
    const bar = el('div', { className: 'tg-qbar' }, ''); bar.append(el('small', {}, ago(i.t)));
    const mk = (label, fn, title) => { const b = el('button', { type: 'button', title: title || '' }, label); b.onclick = async () => { try { await fn(b); } catch (e) { toast(clean(e)); } }; bar.append(b); return b; };
    mk('Copy', async b => { await ocr.copy(i.text); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1200); });
    if (here) mk('Insert here', async () => { await ocr.copy(i.text); window.SMA_write.append(i.text); qdlg.close(); toast('Added to this document.'); }, 'Add it to the document you have open');
    mk('New document', async () => { await ocr.copy(i.text); const name = await sendToWrite(i.text, null); qdlg.close(); toast(`Added to "${name}" in Sudo Write Stuff.`); });
    mk('Edit', async () => { qdlg.close(); showResult({ text: i.text, confidence: i.confidence }, { entry: i }); });
    mk('Delete', async () => { await tg.remove(i.id); await count(); showQueue(); });
    row.append(txt, bar); list.append(row);
  });
  const foot = el('div', { className: 'tg-row' }), grabBtn = el('button', { type: 'button' }, 'Grab text'), clr = el('button', { type: 'button' }, 'Clear all'), close = el('button', { type: 'button' }, 'Close');
  grabBtn.onclick = () => { qdlg.close(); grab(); }; clr.onclick = async () => { if (items.length && confirm('Delete all ' + items.length + ' grabbed texts?')) { await tg.clear(); await count(); showQueue(); } }; close.onclick = () => qdlg.close();
  foot.append(grabBtn, clr, el('span', { className: 'sp' }), close); form.append(foot); qdlg.append(form); document.body.append(qdlg); qdlg.showModal();
  qdlg.addEventListener('close', () => { qdlg.remove(); qdlg = null; });
}
tg.onAdded(e => { count(); if (!busy && !document.hidden) toast('Text grabbed and copied: ' + e.text.replace(/\s+/g, ' ').slice(0, 80)); if (qdlg) showQueue(); });
const queueBtn = el('button', { id: 'h-tgqueue', title: 'Everything you grabbed stays here until you delete it' }, 'Text Grab queue'); queueBtn.onclick = showQueue;
const home = el('button', { id: 'h-textgrab', title: 'Freeze the screen, drag over some text, and copy it or send it to Sudo Write Stuff' }, 'Text Grab'); $('#h-shot').after(home, queueBtn); home.onclick = () => grab(); count();
const src = el('button', { id: 'srctext', title: 'Text Grab: read text from anywhere on your screen' }, '🔤 Grab text'); $('#srcshot').after(src); src.onclick = () => grab();
async function viewText(sr) { showResult({ text: await sr.blob.text(), confidence: null }, { saved: sr }); $('#tg-info').textContent = 'Saved asset "' + sr.name + '". Edit it, copy it or send it to Write Stuff.'; }
window.SMA_textgrab = { grab, showResult, sendToWrite, viewText, showQueue };
})();
