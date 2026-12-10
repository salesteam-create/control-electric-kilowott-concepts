import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, SplitText);

export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isTouch = window.matchMedia('(hover: none)').matches;

let lenis = null;

export function getLenis() { return lenis; }

function initScroll() {
  if (reduced) return;
  lenis = new Lenis({ duration: 1.15, easing: (t) => 1 - Math.pow(1 - t, 4), smoothWheel: true, syncTouch: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // in-page anchors through Lenis
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    lenis.scrollTo(el, { offset: -72 });
  });
}

/* ------------------------------------------------------------------ */
function initHeader() {
  const header = document.querySelector('[data-header]');
  if (!header) return;
  let last = 0;
  const onScroll = () => {
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 40);
    header.classList.toggle('is-hidden', y > 400 && y > last && !document.body.classList.contains('menu-open'));
    last = y;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // theme switch: header adapts to paper sections underneath
  document.querySelectorAll('.on-paper').forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec,
      start: 'top 36px',
      end: 'bottom 36px',
      onToggle: (self) => header.classList.toggle('is-light', self.isActive),
    });
  });

  const btn = document.querySelector('[data-menu-btn]');
  const menu = document.querySelector('[data-menu]');
  if (btn && menu) {
    const links = menu.querySelectorAll('[data-menu-item]');
    const tl = gsap.timeline({ paused: true })
      .set(menu, { visibility: 'visible' })
      .fromTo(menu, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.8, ease: 'expo.inOut' })
      .from(links, { yPercent: 110, duration: 0.8, stagger: 0.05, ease: 'expo.out' }, '-=0.35');
    btn.addEventListener('click', () => {
      const open = !document.body.classList.contains('menu-open');
      document.body.classList.toggle('menu-open', open);
      btn.setAttribute('aria-expanded', String(open));
      if (open) { lenis?.stop(); tl.timeScale(1).play(); }
      else { lenis?.start(); tl.timeScale(1.6).reverse(); }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) btn.click(); });
  }
}

/* ------------------------------------------------------------------ */
function initClock() {
  const el = document.querySelectorAll('[data-clock]');
  if (!el.length) return;
  const fmt = new Intl.DateTimeFormat('en-AU', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Australia/Sydney' });
  const tick = () => el.forEach((n) => (n.textContent = fmt.format(new Date())));
  tick();
  setInterval(tick, 15000);
}

/* ------------------------------------------------------------------ */
function initReveals() {
  if (reduced) return;

  // headings split into masked lines
  document.querySelectorAll('[data-split]').forEach((el) => {
    const split = SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'split-line' });
    const hero = el.hasAttribute('data-split-now');
    gsap.from(split.lines, {
      yPercent: 105,
      duration: 1.25,
      ease: 'expo.out',
      stagger: 0.08,
      delay: hero ? 0.15 : 0,
      scrollTrigger: hero ? undefined : { trigger: el, start: 'top 88%' },
    });
  });

  // statement text: words light up with scroll
  document.querySelectorAll('[data-scrub-words]').forEach((el) => {
    const split = SplitText.create(el, { type: 'words', wordsClass: 'word' });
    gsap.fromTo(split.words, { opacity: 0.16 }, {
      opacity: 1,
      ease: 'none',
      stagger: 0.1,
      scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true },
    });
  });

  ScrollTrigger.batch('[data-reveal="fade"]', {
    start: 'top 90%',
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08, overwrite: true }),
  });
  ScrollTrigger.batch('[data-reveal="clip"]', {
    start: 'top 92%',
    onEnter: (els) => gsap.to(els, { clipPath: 'inset(0% 0 0 0)', duration: 1.4, ease: 'expo.inOut', stagger: 0.1 }),
  });
  ScrollTrigger.batch('[data-reveal="rule"]', {
    start: 'top 95%',
    onEnter: (els) => gsap.to(els, { scaleX: 1, duration: 1.4, ease: 'expo.inOut', stagger: 0.06 }),
  });

  // parallax media
  document.querySelectorAll('[data-parallax]').forEach((el) => {
    const amt = parseFloat(el.dataset.parallax) || 12;
    gsap.fromTo(el, { yPercent: -amt / 2 }, {
      yPercent: amt / 2, ease: 'none',
      scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });

  // counters
  document.querySelectorAll('[data-count]').forEach((el) => {
    const end = parseFloat(el.dataset.count);
    const from = parseFloat(el.dataset.from || (end > 1000 ? end - 60 : 0));
    const obj = { v: from };
    el.textContent = Math.round(from);
    gsap.to(obj, {
      v: end, duration: 2.2, ease: 'expo.out',
      scrollTrigger: { trigger: el, start: 'top 90%' },
      onUpdate: () => (el.textContent = Math.round(obj.v)),
    });
  });
}

/* ------------------------------------------------------------------ */
function initMagnetic() {
  if (isTouch || reduced) return;
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
    el.addEventListener('mousemove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * 0.25);
      yTo((e.clientY - r.top - r.height / 2) * 0.35);
    });
    el.addEventListener('mouseleave', () => { xTo(0); yTo(0); });
  });
}

/* ------------------------------------------------------------------ */
function initPageTransition() {
  const curtain = document.querySelector('[data-curtain]');
  if (!curtain || reduced) return;
  gsap.to(curtain, { scaleY: 0, transformOrigin: 'top', duration: 0.9, ease: 'expo.inOut', delay: 0.05 });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname === location.pathname || a.hasAttribute('download')) return;
    if (url.pathname.match(/\.(pdf|jpg|png|webp|mp4)$/)) return;
    e.preventDefault();
    gsap.fromTo(curtain, { scaleY: 0, transformOrigin: 'bottom' }, {
      scaleY: 1, duration: 0.6, ease: 'expo.inOut',
      onComplete: () => (location.href = url.href),
    });
  });
  window.addEventListener('pageshow', (e) => { if (e.persisted) gsap.set(curtain, { scaleY: 0 }); });
}

/* ------------------------------------------------------------------ */
export function boot() {
  document.documentElement.classList.add('js');
  initScroll();
  initHeader();
  initClock();
  initMagnetic();
  initPageTransition();
  // wait for fonts so line splits are measured correctly
  (document.fonts?.ready || Promise.resolve()).then(() => {
    initReveals();
    ScrollTrigger.refresh();
  });
  window.addEventListener('load', () => ScrollTrigger.refresh());
}

export { gsap, ScrollTrigger };
