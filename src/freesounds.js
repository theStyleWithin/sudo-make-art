// Free sounds (desktop): find royalty-free music and sound effects and add one to your video's media. Original code for this project.
// The network part lives in the main process (electron/freesounds.js): only CC0 / public domain by default, CC BY if you tick the box,
// one click per download, and every file keeps its licence next to it.
(() => {
'use strict';
const api = window.sma && window.sma.freesounds; if (!api) return;
const $ = s => document.querySelector(s), dlg = $('#fsdlg'), btn = $('#v-free');
if (!dlg || !btn) return;
const el = (tag, attrs = {}, text) => Object.assign(document.createElement(tag), attrs, text !== undefined ? { textContent: text } : {});
const clean = e => String(e && e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const stat = t => { $('#fs-stat').textContent = t || ''; };
const dur = s => s ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : '';
let kind = 'sfx', busy = false;
btn.hidden = false; btn.onclick = () => { dlg.showModal(); $('#fs-q').focus(); };
$('#fs-close').onclick = () => { api.cancel(); dlg.close(); };
document.querySelectorAll('#fsdlg .mh-tabs button').forEach(b => { b.onclick = () => { kind = b.dataset.kind; document.querySelectorAll('#fsdlg .mh-tabs button').forEach(x => x.classList.toggle('on', x === b)); $('#fs-list').textContent = ''; stat(''); }; });

function row(it) {
  const r = el('div', { className: 'fs-item' }), t = el('div', { className: 'fs-t' });
  t.append(el('b', {}, it.title), el('small', {}, [it.creator && 'by ' + it.creator, it.source, dur(it.seconds)].filter(Boolean).join(' · ')));
  const lic = el('span', { className: 'fs-lic' + (it.credit ? ' credit' : ''), title: it.credit ? 'You must credit the author. The credit is saved for you.' : 'No credit needed' }, it.licenseLabel);
  const page = el('button', { type: 'button' }, 'Page'); page.onclick = () => api.open(it.page);
  const get = el('button', { type: 'button', className: 'pri' }, 'Download'); if (!it.downloadable) { get.disabled = true; get.title = 'This one cannot be downloaded here. Open its page instead.'; }
  get.onclick = async () => {
    if (busy) return; busy = true; get.disabled = true; stat('Downloading “' + it.title + '”…');
    try { const d = await api.download(it); SMA.addFiles([new File([d.bytes], d.name, { type: d.mime })]); stat('Added to your media: ' + d.name + ' (' + d.info.licenseLabel + ')' + (d.info.credit ? ' · credit saved, use Copy credits' : '')); }
    catch (e) { stat('Could not download: ' + clean(e)); get.disabled = !it.downloadable; } finally { busy = false; }
  };
  r.append(t, lic, page, get); return r;
}
async function search() {
  const q = $('#fs-q').value.trim(); if (!q || busy) return; busy = true; stat('Searching…'); const list = $('#fs-list'); list.textContent = '';
  try { const d = await api.search(q, kind, $('#fs-by').checked, 1); d.results.forEach(it => list.append(row(it))); stat(d.results.length ? d.results.length + ' of ' + d.total + ' shown' : 'Nothing found. Try another word' + ($('#fs-by').checked ? '.' : ', or tick CC BY to see more.')); }
  catch (e) { stat('Search failed: ' + clean(e)); } finally { busy = false; }
}
$('#fs-go').onclick = search; $('#fs-q').onkeydown = e => { if (e.key === 'Enter') search(); };
$('#fs-credits').onclick = async () => { const t = await api.credits(); if (!t) { stat('You have not downloaded anything yet.'); return; } try { await navigator.clipboard.writeText(t); stat('Credits copied. Paste them in your video description.'); } catch (e) { stat('Could not copy. They are saved in the folder.'); } };
$('#fs-folder').onclick = () => api.folder();
})();
