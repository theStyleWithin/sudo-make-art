// The headline on Home: one quote, picked when the app starts and kept for the whole session (like a loading-screen tip that stays put).
// Some are the author's own sayings (shown more often), some are playful, edgy or enlightening, a few are well-known lines with credit.
// Original code for this project.
(() => {
'use strict';
const MINE = [
  ['This is the world we live in, and the world we didn’t ask for.', 'coined by the author of Sudo Make Art'],
  ['Just because you look the part, dress the part, can do the part, act the part, does not mean you “mentally” are the part.', 'coined by the author of Sudo Make Art'],
  ['Some people are babies in adult bodies wearing black business suits.', 'coined by the author of Sudo Make Art'],
];
const OTHERS = [
  ['You know what people really love to see? Watching a hero fail, die trying.', 'Green Goblin'],
  ['With great power comes great responsibility.', 'Uncle Ben'],
  ['Let’s make some art.'],
  ['Your first draft is allowed to be terrible. That is what second drafts are for.'],
  ['Nobody ever finished a masterpiece by waiting to feel ready.'],
  ['Ctrl+Z is the closest thing humanity has to a time machine. Use it generously.'],
  ['The pixel you are agonising over is, statistically, not the one anybody will notice.'],
  ['Somewhere a very patient computer is rendering your bad idea. Be kind to it.'],
  ['Done is better than perfect, but perfect is better than “I’ll fix it in post”.'],
  ['Every great artist was once a person who stared at a blank canvas and pressed on anyway.'],
  ['Coffee is not a personality, but it does make the video export feel shorter.'],
  ['If it works on the first try, be suspicious.'],
  ['You are not behind. You are on a different timeline with better snacks.'],
  ['Make something weird today. The world has enough beige.'],
  ['Save early, save often, and name your files like you love your future self.'],
  ['The best tool is the one that gets out of your way.'],
  ['Be gentle with yourself. You are running on a brain that also has to remember passwords.'],
  ['Taste is a muscle. Make a lot of things and it gets stronger.'],
  ['Deleting the layer you love is the hardest and most useful edit there is.'],
  ['Your art does not need an audience to be real. But a cat helps.'],
  ['Be the kind of person your dog thinks you are, and your draft folder thinks you will become.'],
  ['Everything is a rough sketch until you decide to stop.'],
  ['Offline, private, and nobody’s product. Make whatever you want.'],
  ['The universe is under no obligation to make sense. Your design, however, is.'],
  ['Kindness is cheap to give and absurdly expensive to fake.'],
  ['You can’t please everyone. Please the person you were when you started drawing.'],
  ['Some bugs are features that have not met their audience yet.'],
  ['Be careful who you take advice from. A map drawn by someone who has never left home is still a map.'],
  ['A calm mind makes cleaner lines.'],
  ['Cats do not need undo. They push it off the table and call it a day.'],
  ['Rest is part of the work. The pencil needs sharpening too.'],
  ['Courage is making the first mark on the clean page.'],
  ['Anyone can follow a tutorial. Nobody else can follow your weird idea.'],
];
const pick = () => { let last = -1; try { last = +localStorage.getItem('sma-quote-last'); } catch (e) { /* storage may be unavailable */ }
  for (let t = 0; t < 8; t++) { const mine = Math.random() < 0.3, list = mine ? MINE : OTHERS, i = Math.floor(Math.random() * list.length), id = (mine ? 1000 : 0) + i; if (id === last && t < 7) continue; try { localStorage.setItem('sma-quote-last', String(id)); } catch (e) { /* ignore */ } return list[i]; } return OTHERS[0]; };
const q = pick(), h = document.getElementById('h-quote'), by = document.getElementById('h-by');
if (h) { h.textContent = q[0]; h.classList.toggle('long', q[0].length > 60); if (by) by.textContent = q[1] ? '— ' + q[1] : ''; }
window.SMA_QUOTES = { MINE, OTHERS };
})();
