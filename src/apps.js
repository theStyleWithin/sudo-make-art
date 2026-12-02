// App switcher: the logo in the top-left is a button that swaps the whole app between its "sudo make …" flavours.
// Art and Video are built (they are modes of the same editor). The others show a plan page until they are built.
(() => {
'use strict';
const $ = s => document.querySelector(s);
const APPS = [
  { id: 'art', name: 'Sudo Make Art', tag: 'Designs, thumbnails, photos, conversion', ready: true, mode: 'home' },
  { id: 'video', name: 'Sudo Make Video', tag: 'Cut, caption and export videos', ready: true, mode: 'video' },
  { id: 'live', name: 'Sudo Make Live', tag: 'Livestream and record: scenes, cameras, screen capture, many servers at once', ready: true, mode: 'live' },
  { id: 'tcg', name: 'Sudo Make TCG', tag: 'Trading cards and whole decks: frames, art, stats, print sheets', ready: true, mode: 'tcg' },
  { id: 'manga', name: 'Sudo Make Manga', tag: 'Manga and comic pages: panels, bubbles, tones', ready: true, beta: true, mode: 'manga' },
  { id: 'avatar', name: 'Sudo Make Avatar Pose', tag: 'Pose VRM characters: angles, arms and legs, faces, clothes; save poses for Manga', ready: true, beta: true, mode: 'avatar' },
  { id: 'vtuber', name: 'Sudo Make VTuber', tag: 'Be a VTuber: camera and microphone drive a VRM avatar; use it as a source in Sudo Make Live', ready: true, beta: true, mode: 'vtuber' },
  { id: 'chara', name: 'Character Card Editor', tag: 'Create a profile for an AI chat bot and export it as a PNG or JSON card', ready: true, hidden: true, mode: 'chara' },
  { id: 'cad', name: 'Sudo Make CAD', tag: 'Design models for 3D printing: shapes, holes, combine, STL and OBJ export', ready: true, beta: true, mode: 'cad' },
  { id: 'house', name: 'Sudo Make House', tag: 'Draw house plans, add doors, windows and furniture, then walk through them in 3D', ready: true, beta: true, mode: 'house' },
  { id: 'write', name: 'Sudo Write Stuff', tag: 'Stories, notes and scripts: write, then export as PDF, Word, LibreOffice', ready: true, mode: 'write' },
  { id: 'tiles', name: 'Sudo Make Tiles', tag: 'Tilesets, maps and Game Boy tiles', ready: true, mode: 'tiles' },
  { id: 'pixels', name: 'Sudo Make Pixels', tag: 'Pixel art, sprites and animation', ready: true, mode: 'pixels' },
  { id: 'music', name: 'Sudo Make Music', tag: 'Chiptune tracker for retro handheld-style music', ready: true, mode: 'music' },
  { id: 'games', name: 'Sudo Make Games', tag: 'Game Boy-style games from your tiles, sprites and music', ready: true, mode: 'games' },
  { id: 'vn', name: 'Sudo Make Visual Novel', tag: 'Visual novels: scenes, characters, choices, music', ready: true, beta: true, mode: 'vn' },
];
const KEY = 'sma-app';
let cur = 'art';
const btn = $('#appsw'), menu = $('#appmenu');
const el = (tag, attrs = {}, text) => Object.assign(document.createElement(tag), attrs, text !== undefined ? { textContent: text } : {});

function build() {
  menu.textContent = '';
  APPS.filter(a => !a.hidden).forEach(a => {
    const b = el('button', { type: 'button', role: 'menuitemradio', className: 'app-item' + (a.id === cur ? ' on' : '') });
    b.setAttribute('aria-checked', String(a.id === cur));
    b.append(el('b', {}, a.name), el('small', {}, a.tag), el('span', { className: 'app-tag' }, a.ready ? (a.beta ? 'Beta' : '') : 'Coming soon'));
    b.onclick = () => { choose(a.id); close(); btn.focus(); };
    menu.append(b);
  });
}
function open() { build(); menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); (menu.querySelector('.on') || menu.firstChild).focus(); }
function close() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
function choose(id, quiet) {
  const a = APPS.find(x => x.id === id) || APPS[0]; cur = a.id;
  $('#appname').textContent = a.name + (a.beta ? ' (beta)' : ''); document.title = a.name;
  document.body.classList.toggle('app-soon', !a.ready);
  if (a.ready) { if (!(quiet && a.id === 'art')) window.SMA && window.SMA.setMode(a.mode); }
  else { $('#soon-name').textContent = a.name; $('#soon-tag').textContent = a.tag; const ul = $('#soon-plan'); ul.textContent = ''; (a.plan || []).forEach(t => ul.append(el('li', {}, t))); }
  try { localStorage.setItem(KEY, a.id); } catch (e) {}
}
btn.onclick = () => (menu.hidden ? open() : close());
document.addEventListener('click', e => { if (!menu.hidden && !e.target.closest('.appsw-wrap')) close(); });
document.addEventListener('keydown', e => {
  if (menu.hidden) return;
  if (e.key === 'Escape') { close(); btn.focus(); return; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const it = [...menu.querySelectorAll('.app-item')], i = it.indexOf(document.activeElement); it[(i + (e.key === 'ArrowDown' ? 1 : -1) + it.length) % it.length].focus(); }
});
$('#soon-back').onclick = () => choose('art');
window.SMA_apps = { choose };
let saved = 'art'; try { saved = localStorage.getItem(KEY) || 'art'; } catch (e) {}
if (saved !== 'art') setTimeout(() => choose(saved, true), 50); // after the editor has picked its first mode
})();
