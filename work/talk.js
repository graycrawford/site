// Talk pages: one player for the whole talk. Clicking a part, a moment in it, or a paragraph of the
// script plays from there. #script shows the full script in place of the moments.
//   <body data-media="folder">   the talk's own file and frames on the media host: the player moves
//                                into each part's frame.
//   <body data-youtube="id">     a recording on someone else's channel, no frames of it: the player
//                                stays beside the parts. data-from, data-to: where the talk is in it (s).
// Swap data-youtube for data-media once a talk's file and frames are uploaded; the rest is the same.
import { MEDIA } from '/stage/media.js';
const { media, youtube, from = 0, to } = document.body.dataset;
function mode() {
  document.body.classList.toggle('full-script', location.hash === '#script');
  for (const a of document.querySelectorAll('.modes a')) a.classList.toggle('on', a.getAttribute('href') === (location.hash || '#'));
}
addEventListener('hashchange', mode);
mode();
// The moment (or paragraph) playing is marked.
function mark(time) {
  for (const sel of ['.beat', '.script p']) {
    const all = [...document.querySelectorAll(sel)];
    const now = all.filter(b => +b.dataset.at <= time).pop();
    all.forEach(b => b.classList.toggle('on', b === now));
  }
}
const playAt = youtube ? youtubePlayer() : filePlayer();
document.addEventListener('click', e => {
  const t = e.target.closest('[data-at]');
  if (!t || e.target.tagName === 'VIDEO') return;
  playAt(+t.dataset.at, t.closest('section')?.querySelector('.screen') ?? document.querySelector('.screen'));
});

function filePlayer() {
  const base = `${MEDIA}${media}/`;
  for (const img of document.querySelectorAll('img[data-frame]')) {
    Object.assign(img, { src: `${base}frames/${img.dataset.frame}.avif`, decoding: 'async', loading: 'lazy' });
  }
  const video = Object.assign(document.createElement('video'), { controls: true, playsInline: true, preload: 'none', src: `${base}talk.mp4` });
  video.addEventListener('timeupdate', () => mark(video.currentTime));
  let shown = null; // the frame the player is standing in for
  return (at, screen) => {
    if (shown !== screen) {
      shown?.replaceChildren(shown.still);
      screen.still = screen.firstElementChild;
      screen.replaceChildren(video);
      shown = screen;
    }
    video.currentTime = at;
    video.play().catch(() => {});
  };
}

function youtubePlayer() {
  const HOST = 'https://www.youtube-nocookie.com';
  const src = (at, play) => `${HOST}/embed/${youtube}?enablejsapi=1&playsinline=1&rel=0&start=${Math.floor(at)}${to ? `&end=${to}` : ''}${play ? '&autoplay=1' : ''}&origin=${location.origin}`;
  const f = Object.assign(document.createElement('iframe'), { title: 'Recording of the talk', allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', src: src(from) });
  const player = Object.assign(document.createElement('div'), { className: 'player' });
  const parts = Object.assign(document.createElement('div'), { className: 'parts' });
  const watch = Object.assign(document.createElement('div'), { className: 'watch' });
  player.append(f);
  document.querySelector('header').after(watch);
  parts.append(...document.querySelectorAll('body > section'));
  watch.append(player, parts);
  const send = msg => f.contentWindow?.postMessage(JSON.stringify(msg), '*');
  f.addEventListener('load', () => send({ event: 'listening' })); // asks it to report its time
  let live = false; // it has answered, so it takes commands
  let started = false; // time reported before it plays marks nothing
  addEventListener('message', e => {
    if (e.origin !== HOST || e.source !== f.contentWindow) return;
    live = true;
    let info;
    try { info = JSON.parse(e.data).info; } catch { return; }
    if (info?.playerState === 1) started = true;
    if (started && info?.currentTime != null) mark(info.currentTime);
  });
  return at => {
    if (live) {
      send({ event: 'command', func: 'seekTo', args: [at, true] });
      send({ event: 'command', func: 'playVideo', args: [] });
    } else f.src = src(at, true);
  };
}
