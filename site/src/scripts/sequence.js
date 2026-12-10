// Scroll-scrubbed image sequence rendered to canvas (cover fit).
// Frames load progressively: first frame, then coarse-to-fine passes,
// so scrubbing works immediately and sharpens as frames arrive.
import { gsap, ScrollTrigger, reduced } from './core.js';

export class Sequence {
  constructor(canvas, { base, count, ext = 'webp', onProgress, onReady } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.count = count;
    this.frames = new Array(count);
    this.loaded = new Uint8Array(count);
    this.current = 0;
    this.base = base;
    this.ext = ext;
    this.onProgress = onProgress;
    this.onReady = onReady;
    this.loadedCount = 0;
    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize);
    this.resize();
  }

  src(i) {
    const small = window.innerWidth < 900;
    return `${this.base}/${small ? 'm' : 'd'}/${String(i + 1).padStart(3, '0')}.${this.ext}`;
  }

  load(i) {
    if (this.frames[i]) return this.frames[i].p;
    const img = new Image();
    img.decoding = 'async';
    const p = new Promise((res) => {
      img.onload = () => {
        this.loaded[i] = 1;
        this.loadedCount++;
        this.onProgress?.(this.loadedCount / this.count);
        if (i === this.current || (!this.loaded[this.current] && Math.abs(i - this.current) < 8)) this.draw(this.current);
        res();
      };
      img.onerror = res;
    });
    img.src = this.src(i);
    this.frames[i] = { img, p };
    return p;
  }

  async preload() {
    await this.load(0);
    this.draw(0);
    this.onReady?.();
    const passes = [16, 8, 4, 2, 1];
    for (const step of passes) {
      const batch = [];
      for (let i = 0; i < this.count; i += step) if (!this.frames[i]) batch.push(this.load(i));
      // limit concurrency per pass
      for (let k = 0; k < batch.length; k += 12) await Promise.all(batch.slice(k, k + 12));
    }
  }

  nearestLoaded(i) {
    if (this.loaded[i]) return i;
    for (let d = 1; d < this.count; d++) {
      if (i - d >= 0 && this.loaded[i - d]) return i - d;
      if (i + d < this.count && this.loaded[i + d]) return i + d;
    }
    return -1;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.round(r.width * dpr);
    this.canvas.height = Math.round(r.height * dpr);
    this.draw(this.current, true);
  }

  draw(i, force = false) {
    const idx = this.nearestLoaded(i);
    if (idx < 0) return;
    if (!force && idx === this.drawn) return;
    this.drawn = idx;
    const img = this.frames[idx].img;
    const { width: cw, height: ch } = this.canvas;
    const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    const w = img.naturalWidth * s;
    const h = img.naturalHeight * s;
    this.ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
  }

  set(progress) {
    const i = Math.min(this.count - 1, Math.max(0, Math.round(progress * (this.count - 1))));
    this.current = i;
    this.draw(i);
  }
}

// Declarative: <div data-seq="/seq/v-hero" data-frames="120"><canvas/></div>
// Scrubs across the nearest [data-seq-track] ancestor (or the element itself).
export function initSequences() {
  document.querySelectorAll('[data-seq]').forEach((wrap) => {
    const canvas = wrap.querySelector('canvas');
    if (!canvas) return;
    const track = wrap.closest('[data-seq-track]') || wrap;
    const seq = new Sequence(canvas, {
      base: wrap.dataset.seq,
      count: parseInt(wrap.dataset.frames, 10),
      onProgress: (p) => wrap.style.setProperty('--load', p.toFixed(3)),
      onReady: () => wrap.classList.add('is-ready'),
    });
    const start = () => {
      seq.preload();
      if (reduced) { seq.set(1); return; }
      ScrollTrigger.create({
        trigger: track,
        start: wrap.dataset.start || 'top top',
        end: wrap.dataset.end || 'bottom bottom',
        scrub: true,
        onUpdate: (self) => seq.set(self.progress),
      });
    };
    // defer loading until near the viewport
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); start(); }
    }, { rootMargin: '150% 0px' });
    io.observe(track);
    wrap._seq = seq;
  });
}

export { gsap };
