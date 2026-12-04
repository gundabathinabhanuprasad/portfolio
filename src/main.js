// Core UI. No heavy dependencies here, so text and buttons work before the 3D loads.
import { initConstellation } from './constellation.js';

const root = document.documentElement;
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

// Email is assembled at runtime so simple scrapers don't find it in the HTML.
const EMAIL = ['gundabathinabhanuprasad', 'gmail.com'].join('@');
$$('.email-link').forEach((a) => { a.href = `mailto:${EMAIL}`; a.textContent = EMAIL; });

// ---- Mobile menu ----
const toggle = $('#menu-toggle');
const links = $('#nav-links');
const setMenu = (open) => {
  links.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
};
toggle.addEventListener('click', () => setMenu(!links.classList.contains('open')));
links.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('click', (e) => { if (!e.target.closest('#navbar')) setMenu(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && links.classList.contains('open')) { setMenu(false); toggle.focus(); }
});

// ---- Scroll: navbar, progress bar, back to top (one rAF-throttled listener) ----
let ticking = false;
const onScroll = () => {
  const max = root.scrollHeight - innerHeight;
  $('#navbar').classList.toggle('scrolled', scrollY > 40);
  $('#progress').style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  $('#to-top').classList.toggle('show', scrollY > innerHeight);
  ticking = false;
};
addEventListener('scroll', () => {
  if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
}, { passive: true });
onScroll();
$('#to-top').addEventListener('click', () => $('.logo').click());

// ---- Active section ----
const sectionObserver = new IntersectionObserver((entries) => {
  entries.filter((e) => e.isIntersecting).forEach(({ target }) => {
    $$('#nav-links a:not(.btn)').forEach((a) => a.classList.toggle('active', a.hash === `#${target.id}`));
    window.currentSection = target.id;
    dispatchEvent(new CustomEvent('section', { detail: target.id }));
  });
}, { rootMargin: '-50% 0px -50% 0px' });
$$('main > section').forEach((s) => sectionObserver.observe(s));

// ---- Reveal on scroll ----
if (!reduceMotion) {
  root.classList.add('observe');
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); }
    });
  }, { threshold: 0.12 });
  $$('.reveal').forEach((el) => reveal.observe(el));
}

// ---- Tilt, magnetic buttons, cursor (mouse only) ----
if (finePointer && !reduceMotion) {
  const follow = (selector, move, reset) => $$(selector).forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      move(el, (e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
    });
    el.addEventListener('pointerleave', () => reset.forEach((p) => el.style.removeProperty(p)));
  });
  follow('.tilt', (el, x, y) => {
    el.style.setProperty('--rx', `${-y * 5}deg`);
    el.style.setProperty('--ry', `${x * 6}deg`);
  }, ['--rx', '--ry']);
  follow('.magnetic', (el, x, y) => {
    el.style.setProperty('--mx', `${x * 10}px`);
    el.style.setProperty('--my', `${y * 8}px`);
  }, ['--mx', '--my']);

  const cursor = $('#cursor');
  addEventListener('pointermove', (e) => {
    cursor.classList.add('on');
    cursor.classList.toggle('big', !!e.target.closest?.('a, button'));
    cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  });
}

// ---- Intro video: never plays with sound unless asked ----
const video = $('#intro-video');
const playBtn = $('#play-btn');
const soundBtn = $('#sound-btn');
const syncVideoUI = () => {
  playBtn.textContent = video.paused ? (video.ended ? '↻ Replay' : '▶ Play intro') : '❚❚ Pause';
  soundBtn.textContent = video.muted ? 'Sound off' : 'Sound on';
  soundBtn.setAttribute('aria-pressed', String(!video.muted));
};
const play = () => video.play().catch(() => {});
playBtn.addEventListener('click', () => (video.paused ? play() : video.pause()));
soundBtn.addEventListener('click', () => {
  video.muted = !video.muted;
  if (!video.muted && video.paused) play();
  syncVideoUI();
});
['play', 'pause', 'ended'].forEach((n) => video.addEventListener(n, syncVideoUI));

// ---- Contact form ----
const form = $('#contact-form');
const status = $('#form-status');
const button = $('#send-btn');
const messages = {
  name: 'Please enter your name.',
  email: 'Please enter a valid email address.',
  message: 'Please write a message.',
};
const validate = (field) => {
  const ok = field.value.trim() !== '' && field.checkValidity();
  field.setAttribute('aria-invalid', String(!ok));
  $(`#e-${field.name}`).textContent = ok ? '' : messages[field.name];
  return ok;
};
const fields = Object.keys(messages).map((n) => form.elements[n]);
fields.forEach((f) => f.addEventListener('input', () => {
  if (f.getAttribute('aria-invalid') === 'true') validate(f);
}));

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const invalid = fields.filter((f) => !validate(f));
  if (invalid.length) { invalid[0].focus(); return; }
  if (form.elements._honey.value) return; // bot

  button.disabled = true;
  button.textContent = 'SENDING…';
  status.textContent = '';
  status.className = 'form-status';
  try {
    const res = await fetch(`https://formsubmit.co/ajax/${EMAIL}`, {
      method: 'POST',
      body: new FormData(form),
      headers: { Accept: 'application/json' },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || String(data.success) !== 'true') throw new Error('Send failed');
    form.reset();
    fields.forEach((f) => f.removeAttribute('aria-invalid'));
    status.textContent = 'Message sent. Thank you!';
    status.classList.add('ok');
    dispatchEvent(new CustomEvent('form-sent'));
  } catch {
    status.textContent = `Sending failed. Please email me at ${EMAIL}.`;
    status.classList.add('fail');
  } finally {
    button.disabled = false;
    button.textContent = 'SEND MESSAGE';
  }
});

initConstellation($('#constellation'), $('#skill-grid'), reduceMotion);

// ---- 3D layer: loaded after first paint, skipped for reduced motion ----
if (!reduceMotion) {
  const load = () => import('./scene.js')
    .then((m) => m.initScene())
    .catch(() => { root.classList.add('no-webgl'); $('#boot').hidden = true; });
  if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 1500 });
  else setTimeout(load, 300);
}
