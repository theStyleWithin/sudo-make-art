// New design > Emojis & stickers: transparent canvases at the size each chat or video site wants for a custom emoji, emote, sticker or badge.
// Sizes marked "(typical)" are not published by the site (or have no custom emoji at all), so they are sensible sizes that scale down cleanly:
// check the site's upload screen. A faint guide square shows a safe area and is never exported. Original code for this project.
(() => {
'use strict';
let n = 0; const uid = () => 'em' + (++n) + Math.random().toString(36).slice(2, 6);
const guide = (w, h) => { const m = Math.round(Math.min(w, h) * 0.06); return [{ id: uid(), type: 'shape', shape: 'rect', fill: 'none', rot: 0, opacity: 0.55, radius: Math.round(Math.min(w, h) * 0.12), stroke: '#ff2d87', sw: Math.max(1, Math.round(Math.min(w, h) / 64)), x: m, y: m, w: w - 2 * m, h: h - 2 * m, guide: true }]; };
const T = (name, w, h, extra, typical) => ({ name, note: `${w} × ${h} px, transparent${extra ? ' · ' + extra : ''}${typical ? ' · typical, check the upload screen' : ''}`, make: () => ({ w, h, bg: 'transparent', els: guide(w, h) }) });
window.SMA_NEWCATS = window.SMA_NEWCATS || {};
window.SMA_NEWCATS['Emojis & stickers'] = { groups: [
  { name: 'My other apps', items: [
    T('Anti-Social · Emoji', 128, 128, 'its import shrinks to fit 128, up to 256 KB for a GIF'),
    T('Anti-Social · Sticker (typical)', 320, 320, '', true),
    T('Desktop College Dorms · Emoji', 128, 128, 'up to 512 KB'),
    T('Desktop College Dorms · Sticker', 320, 320, 'up to 3 MB'),
  ] },
  { name: 'Live streaming', items: [
    T('Twitch · Emote', 112, 112, 'also made at 56 and 28; PNG or GIF, 1 MB'),
    T('Twitch · Subscriber badge', 72, 72, 'also made at 36 and 18'),
    T('YouTube · Channel emoji', 48, 48, 'PNG, JPG or GIF'),
    T('Kick · Emote (typical)', 128, 128, '', true),
    T('Rumble · Emote (typical)', 128, 128, '', true),
    T('Odysee · Sticker (typical)', 512, 512, '', true),
    T('Kamtape · Emote (typical)', 128, 128, '', true),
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
    T('Fluxer · Emoji (typical)', 128, 128, '', true),
    T('Kloak · Emoji (typical)', 128, 128, '', true),
    T('Stoat · Emoji (typical)', 128, 128, '', true),
  ] },
  { name: 'Social sites without custom emoji (post it as a picture)', items: [
    T('X / Twitter · Sticker picture (typical)', 512, 512, 'X has no custom emoji upload', true),
    T('Instagram · Sticker picture (typical)', 512, 512, 'no custom emoji upload', true),
    T('Parler · Sticker picture (typical)', 512, 512, 'no custom emoji upload', true),
    T('Truth Social · Sticker picture (typical)', 512, 512, 'no custom emoji upload', true),
  ] },
  { name: 'Any size', items: [1024, 512, 256, 128, 64].map(s => T(`Emoji / sticker ${s} × ${s}`, s, s)) },
] };
})();
