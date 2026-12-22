// The headline on Home: one quote, picked when the app starts and kept for the whole session (like a loading-screen tip that stays put).
// Some are the author's own sayings (shown more often), some are playful, edgy or enlightening, a few are well-known lines with credit.
// Original code for this project.
(() => {
'use strict';
const MINE = [
  ['This is the world we live in, and the world we didn’t ask for.', 'coined by the author of Sudo Make Art'],
  ['Just because you look the part, dress the part, can do the part, act the part, does not mean you “mentally” are the part.', 'coined by the author of Sudo Make Art'],
  ['Some people are babies in adult bodies wearing black business suits.', 'coined by the author of Sudo Make Art'],
  ['Price of existing, ain’t it? You’re born into this world and become a profit margin for it.', 'coined by the author of Sudo Make Art'],
];
const OTHERS = [
  ['You know what people really love to see? Watching a hero fail, die trying.', 'Green Goblin', 'edgy'],
  ['With great power comes great responsibility.', 'Uncle Ben', 'famous'],
  ['Let’s make some art.', '', 'fun'],
  ['Your first draft is allowed to be terrible. That is what second drafts are for.', '', 'deep'],
  ['Nobody ever finished a masterpiece by waiting to feel ready.', '', 'deep'],
  ['Ctrl+Z is the closest thing humanity has to a time machine. Use it generously.', '', 'fun'],
  ['The pixel you are agonising over is, statistically, not the one anybody will notice.', '', 'fun'],
  ['Somewhere a very patient computer is rendering your bad idea. Be kind to it.', '', 'fun'],
  ['Done is better than perfect, but perfect is better than “I’ll fix it in post”.', '', 'fun'],
  ['Every great artist was once a person who stared at a blank canvas and pressed on anyway.', '', 'deep'],
  ['Coffee is not a personality, but it does make the video export feel shorter.', '', 'fun'],
  ['If it works on the first try, be suspicious.', '', 'fun'],
  ['You are not behind. You are on a different timeline with better snacks.', '', 'fun'],
  ['Make something weird today. The world has enough beige.', '', 'fun'],
  ['Save early, save often, and name your files like you love your future self.', '', 'fun'],
  ['The best tool is the one that gets out of your way.', '', 'deep'],
  ['Be gentle with yourself. You are running on a brain that also has to remember passwords.', '', 'deep'],
  ['Taste is a muscle. Make a lot of things and it gets stronger.', '', 'deep'],
  ['Just because you can doesn’t mean you should.', 'the author of Sudo Make Art’s mom’s favorite quote', 'deep'],
  ['Deleting the layer you love is the hardest and most useful edit there is.', '', 'deep'],
  ['Your art does not need an audience to be real. But a cat helps.', '', 'fun'],
  ['Be the kind of person your dog thinks you are, and your draft folder thinks you will become.', '', 'fun'],
  ['Everything is a rough sketch until you decide to stop.', '', 'deep'],
  ['Offline, private, and nobody’s product. Make whatever you want.', '', 'fun'],
  ['The universe is under no obligation to make sense. Your design, however, is.', '', 'deep'],
  ['Kindness is cheap to give and absurdly expensive to fake.', '', 'deep'],
  ['You can’t please everyone. Please the person you were when you started drawing.', '', 'deep'],
  ['Some bugs are features that have not met their audience yet.', '', 'fun'],
  ['Be careful who you take advice from. A map drawn by someone who has never left home is still a map.', '', 'edgy'],
  ['A calm mind makes cleaner lines.', '', 'deep'],
  ['Cats do not need undo. They push it off the table and call it a day.', '', 'fun'],
  ['Rest is part of the work. The pencil needs sharpening too.', '', 'deep'],
  ['Courage is making the first mark on the clean page.', '', 'deep'],
  ['Anyone can follow a tutorial. Nobody else can follow your weird idea.', '', 'edgy'],
  ['Hustle culture is just anxiety with a LinkedIn account.', '', 'edgy'],
  ['Your inner critic has zero qualifications and a lot of confidence.', '', 'edgy'],
  ['Not everything needs to be monetised. Some things are just yours.', '', 'edgy'],
  ['Opinions are free, and you are getting what you paid for.', '', 'edgy'],
  ['Nobody is coming to save your project. Good thing you are already here.', '', 'edgy'],
];

// ---------- what the person chose (kept on this device) ----------
const CATS = [['fun', 'Playful and funny'], ['deep', 'Meaningful and enlightening'], ['edgy', 'Edgy'], ['famous', 'Well-known lines (with credit)'], ['mine', 'Sayings coined by the author of Sudo Make Art'], ['custom', 'My own quotes']];
const DEF = () => ({ on: true, cats: { fun: true, deep: true, edgy: true, famous: true, mine: true, custom: true }, custom: [] });
function cfg() {
  const d = DEF(); try { const j = JSON.parse(localStorage.getItem('sma-quote-cfg') || 'null'); if (j && typeof j === 'object') { d.on = j.on !== false; for (const [k] of CATS) if (j.cats && j.cats[k] === false) d.cats[k] = false; if (Array.isArray(j.custom)) d.custom = j.custom.slice(0, 200).filter(q => q && typeof q.t === 'string' && q.t.trim()).map(q => ({ t: q.t.slice(0, 300), by: String(q.by || '').slice(0, 60) })); } } catch (e) { /* storage may be unavailable or hold junk */ }
  return d;
}
let mem = null; const save = c => { mem = c; try { localStorage.setItem('sma-quote-cfg', JSON.stringify(c)); } catch (e) { /* kept for this session only */ } };
const get = () => mem || cfg();
function pool(c) { const mineL = c.cats.mine ? MINE : [], custL = c.cats.custom ? c.custom.map(q => [q.t, q.by]) : [], rest = OTHERS.filter(q => c.cats[q[2]]); return { rest, mineL, custL }; }
const pick = c => { c = c || get(); const { rest, mineL, custL } = pool(c); if (!c.on || !(rest.length + mineL.length + custL.length)) return null;
  let last = ''; try { last = localStorage.getItem('sma-quote-last') || ''; } catch (e) { /* ok */ }
  let q = null; for (let t = 0; t < 8; t++) { // the author's and the person's own lines show more often (30% each when they are on)
    const r = Math.random(); let list = rest; if (custL.length && r < 0.3) list = custL; else if (mineL.length && r < (custL.length ? 0.6 : 0.3)) list = mineL; if (!list.length) list = rest.length ? rest : mineL.length ? mineL : custL;
    q = list[Math.floor(Math.random() * list.length)]; if (q[0] !== last) break; }
  try { localStorage.setItem('sma-quote-last', q[0]); } catch (e) { /* ok */ } return q; };
const h = document.getElementById('h-quote'), by = document.getElementById('h-by');
function show(c) { if (!h) return; const q = pick(c) || ['Let’s make some art']; h.textContent = q[0]; h.classList.toggle('long', q[0].length > 60); if (by) by.textContent = q[1] ? '— ' + q[1] : ''; }
show();

// ---------- the settings panel ----------
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k.startsWith('on')) e[k] = v; else if (k === 'class') e.className = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat().filter(x => x != null)); return e; };
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
function render(body) {
  const c = get(), say = el('p', { class: 'q-note', role: 'status' }, ''); let list;
  const apply = () => { save(c); show(c); };
  const row = (label, checked, onch, sub) => el('label', { class: 'q-row' }, el('input', { type: 'checkbox', checked, onchange: e => onch(e.target.checked) }), el('span', {}, el('b', {}, label), sub ? el('small', {}, sub) : null));
  const cats = el('div', { class: 'q-cats' });
  const drawCats = () => { cats.replaceChildren(...CATS.map(([k, name]) => row(name, c.cats[k], v => { c.cats[k] = v; apply(); drawNote(); }, k === 'custom' ? c.custom.length + ' saved' : k === 'mine' ? plural(MINE.length, 'saying') : plural(OTHERS.filter(q => q[2] === k).length, 'quote')))); cats.classList.toggle('off', !c.on); };
  const drawNote = () => { const n = pool(c); say.textContent = !c.on ? 'Random quotes are off: Home shows “Let’s make some art”.' : (n.rest.length + n.mineL.length + n.custL.length) ? '' : 'Every kind is turned off, so Home shows “Let’s make some art”.'; };
  const txt = el('textarea', { maxlength: 300, rows: 2, placeholder: 'Type a quote of your own' }), who = el('input', { type: 'text', maxlength: 60, placeholder: 'Who said it (optional)' }); txt.onkeydown = who.onkeydown = e => e.stopPropagation();
  const drawList = () => { list.replaceChildren(...(c.custom.length ? c.custom.map((q, i) => el('div', { class: 'q-mine' }, el('span', {}, '“' + q.t + '”' + (q.by ? ' — ' + q.by : '')), el('button', { type: 'button', 'aria-label': 'Remove this quote', onclick: () => { c.custom.splice(i, 1); apply(); drawList(); drawCats(); drawNote(); } }, '✕'))) : [el('p', { class: 'q-note' }, 'Nothing here yet. Quotes you add are remembered on this computer and used next time.')])); };
  list = el('div', { class: 'q-list' });
  body.append(row('Show a random quote on Home', c.on, v => { c.on = v; apply(); drawCats(); drawNote(); }, 'Off: Home always says “Let’s make some art”.'), cats, say,
    el('h3', { class: 'q-h' }, 'Add your own'), txt, who, el('div', { class: 'q-btns' }, el('button', { type: 'button', class: 'pri', onclick: () => { const t = txt.value.trim().replace(/\s+/g, ' '); if (!t) return; if (c.custom.length >= 200) { say.textContent = 'That is 200 quotes. Remove some first.'; return; } c.custom.push({ t: t.slice(0, 300), by: who.value.trim().slice(0, 60) }); c.cats.custom = true; txt.value = who.value = ''; apply(); drawList(); drawCats(); drawNote(); } }, 'Add quote'), el('button', { type: 'button', onclick: () => show(c) }, 'Show another now')), list);
  drawCats(); drawList(); drawNote();
}
let ov = null; const close = () => { if (ov) { ov.remove(); ov = null; } document.removeEventListener('keydown', onKey, true); }, onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
function open() { close(); const body = el('div', { class: 'q-body' }); ov = el('div', { class: 'q-modal', id: 'q-dlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Home quotes' }, el('div', { class: 'q-card' }, el('div', { class: 'q-head' }, el('h2', {}, 'Home quotes'), el('button', { type: 'button', 'aria-label': 'Close', onclick: close }, '✕')), body));
  ov.addEventListener('mousedown', e => { if (e.target === ov) close(); }); document.addEventListener('keydown', onKey, true); document.body.append(ov); render(body); const f = ov.querySelector('input'); if (f) f.focus(); }
const gear = document.getElementById('h-qset'); if (gear) gear.onclick = open;
// the Settings window (when it exists) lists every tab registered here
(window.SMA_SETTINGS_TABS = window.SMA_SETTINGS_TABS || []).push({ id: 'quotes', label: 'Home quotes', render });
window.SMA_QUOTES = { MINE, OTHERS, CATS, open, pick, render };
})();
