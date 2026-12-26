// New design > Emojis & stickers: transparent canvases at the size each chat or video site wants for a custom emoji, emote, sticker or badge.
// Sizes marked "(typical)" are not published by the site (or have no custom emoji at all), so they are sensible sizes that scale down cleanly; items marked coming soon are listed but inactive until sizes are found:
// check the site's upload screen. A faint guide square shows a safe area and is never exported. Original code for this project.
(() => {
'use strict';
let n = 0; const uid = () => 'em' + (++n) + Math.random().toString(36).slice(2, 6);
const guide = (w, h) => { const m = Math.round(Math.min(w, h) * 0.06); return [{ id: uid(), type: 'shape', shape: 'rect', fill: 'none', rot: 0, opacity: 0.55, radius: Math.round(Math.min(w, h) * 0.12), stroke: '#ff2d87', sw: Math.max(1, Math.round(Math.min(w, h) / 64)), x: m, y: m, w: w - 2 * m, h: h - 2 * m, guide: true }]; };
const T = (name, w, h, extra, typical) => ({ name, note: `${w} × ${h} px, transparent${extra ? ' · ' + extra : ''}${typical ? ' · typical, check the upload screen' : ''}`, make: () => ({ w, h, bg: 'transparent', els: guide(w, h) }) });
const A = (t, sizes) => { t.also = sizes; return t; }; // the other sizes the site also wants of the same picture (a batch export can make them all)
const S = name => ({ name, soon: true, note: 'coming soon', make: null }); // listed but inactive until real sizes are found
window.SMA_NEWCATS = window.SMA_NEWCATS || {};
window.SMA_NEWCATS['Emojis & stickers'] = { batch: true, noun: 'emoji', what: 'emoji or sticker', groups: [
  { name: 'My other apps', items: [
    T('Anti-Social · Emoji', 128, 128, 'its import shrinks to fit 128, up to 256 KB for a GIF'),
    T('Anti-Social · Sticker (typical)', 320, 320, '', true),
    T('Desktop College Dorms · Emoji', 128, 128, 'up to 512 KB'),
    T('Desktop College Dorms · Sticker', 320, 320, 'up to 3 MB'),
  ] },
  { name: 'Live streaming', items: [
    A(T('Twitch · Emote', 112, 112, 'also made at 56 and 28; PNG or GIF, 1 MB'), [56, 28]),
    A(T('Twitch · Subscriber badge', 72, 72, 'also made at 36 and 18'), [36, 18]),
    T('YouTube · Member emoji', 48, 48, '48 up to 480 px, JPEG, PNG or GIF, under 1 MB, name 3 to 10 characters'),
    T('YouTube · Loyalty badge', 64, 64, 'at least 32 px, JPEG or PNG, under 1 MB, up to 9 badges'),
    T('Kick · Channel or subscriber emote', 500, 500, 'square, up to 500 × 500, PNG or GIF, 1 MB, 60 slots each'),
    T('Kick · Subscriber badge', 36, 36, 'square, PNG or JPG, 1 MB'),
    T('Rumble · Emote', 512, 512, 'square, up to 512 × 512, PNG or GIF, under 1 MB, 50 slots'),
    S('Rumble · Subscriber badge'),
    T('blaze.stream · Emote', 500, 500, 'square, up to 500 × 500, PNG or GIF, 1 MB, 60 slots'),
    S('blaze.stream · Badge'),
    S('Odysee · Emoji'),
    S('Trovo · Emote'),
    S('Facebook Gaming · Stickers'),
  ] },
  { name: 'Chat and messaging', items: [
    T('Discord · Emoji', 128, 128, 'PNG, JPG or GIF, 256 KB'),
    T('Discord · Sticker', 320, 320, 'PNG or APNG, 512 KB'),
    T('Slack · Emoji', 128, 128, 'PNG, JPG or GIF, 128 KB'),
    T('Telegram · Sticker', 512, 512, 'PNG or WebP, one side exactly 512'),
    T('Telegram · Custom emoji', 100, 100, 'PNG or WebP'),
    T('WhatsApp · Sticker', 512, 512, 'WebP, 100 KB'),
    T('WhatsApp · Sticker pack tray icon', 96, 96, 'PNG, 50 KB'),
    T('Signal · Sticker', 512, 512, 'PNG or APNG, 300 KB'),
    T('Fluxer · Emoji (typical)', 128, 128, 'PNG, JPEG or GIF, up to 512 KB, name 2 to 32 characters', true),
    T('Reddit · Community emoji', 128, 128, 'up to 64 KB, from an older guide', true),
    T('Mastodon · Custom emoji (typical)', 128, 128, 'up to 50 KB, shown at about 20 px', true),
    A(T('Steam · Emoticon', 54, 54, 'transparent PNG, also made at 18; for game developers'), [18]),
    S('Kloak · Emoji'),
    S('Stoat · Emoji'),
  ] },
  { name: 'Social sites without custom emoji (post it as a picture)', items: [
    T('X / Twitter · Sticker picture (typical)', 512, 512, 'X has no custom emoji upload', true),
    T('Instagram · Sticker picture (typical)', 512, 512, 'no custom emoji upload', true),
    S('Parler · Sticker picture'),
    S('Truth Social · Sticker picture'),
  ] },
  { name: 'Any size', items: [1024, 512, 256, 128, 64].map(s => T(`Emoji / sticker ${s} × ${s}`, s, s)) },
] };
})();
