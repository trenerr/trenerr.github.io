/* Веб-компоненты сайта Trenerr (без библиотек). Уровень сайта — класс rich/lite на <html> (ПРАВИЛА.md). */
import { ADS } from './ads.js?v=86fff083';
const H = document.documentElement;
export const rich = () => H.classList.contains('rich');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* загрузить <picture>: в lite — 1x, в rich — 1x/2x/3x */
export function loadPic(pic) {
  const t = rich() ? 'rich' : 'lite';
  pic.querySelectorAll('source, img').forEach(el => {
    const v = el.dataset[t] || el.dataset.lite; if (!v) return;
    if (el.tagName === 'SOURCE' || t === 'rich') { if (el.getAttribute('srcset') !== v) el.srcset = v; }
    if (el.tagName === 'IMG' && !el.getAttribute('src')) el.src = el.dataset.lite;
  });
  pic.dataset.loaded = '1';
}
export function fps(ms, cb) {
  let n = 0; const s = performance.now();
  const f = now => { n++; if (now - s < ms) requestAnimationFrame(f); else cb(n * 1000 / (now - s)); };
  requestAnimationFrame(f);
}

/* рамка iPhone (вид — в CSS) */
customElements.define('tr-phone', class extends HTMLElement {});

/* шаги инструкции: снимок + кружок «куда нажать» слоем; кружок / «Дальше» / смахнуть / ← → */
const ALL_STEPS = new Set();
const near = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { near.unobserve(e.target); e.target.wake(); }
}), { rootMargin: '250px 0px' }) : null;

customElements.define('tr-steps', class extends HTMLElement {
  connectedCallback() {
    if (this.ready) return; this.ready = true; ALL_STEPS.add(this);
    this.pics = [...this.querySelectorAll('.scr')]; this.i = 0; this.awake = !this.hasAttribute('lazy');
    if (this.pics.length === 1) this.classList.add('one');
    this.tap = this.querySelector('.tap'); this.cap = this.querySelector('.cap'); this.dots = this.querySelectorAll('.pdots i');
    this.list = [...(this.closest('.pstage')?.querySelectorAll('.slist button') || [])];   // список шагов рядом (широкий экран)
    this.list.forEach((b, k) => b.addEventListener('click', () => this.show(k, k >= this.i ? 1 : -1)));
    this.tap.addEventListener('click', e => { e.stopPropagation(); this.go(1); });
    const scr = this.querySelector('tr-phone'); let x0 = null, moved = false;
    /* шаг без кружка — нажать можно в любое место экрана */
    scr.addEventListener('click', () => { if (!moved && !this.pics[this.i].dataset.x && this.pics.length > 1) this.go(1); });
    scr.addEventListener('pointerdown', e => { x0 = e.clientX; moved = false; });
    scr.addEventListener('pointerup', e => {
      if (x0 === null) return; let dx = e.clientX - x0; x0 = null;
      if (getComputedStyle(this).direction === 'rtl') dx = -dx;
      if (Math.abs(dx) > 40) { moved = true; this.go(dx < 0 ? 1 : -1); }
    });
    scr.addEventListener('pointercancel', () => { x0 = null; });
    if (!this.awake) { if (near) near.observe(this); else this.wake(); }
    this.show(0, 0);
  }
  wake() { this.awake = true; this.load(this.i); this.load(this.i + 1); }
  load(k) { const p = this.pics[k]; if (p && this.awake) loadPic(p); }
  go(d) { const n = this.pics.length; this.show(this.i + d >= n ? 0 : this.i + d, d); }
  show(k, dir) {
    if (k < 0) return;
    const old = this.pics[this.i], nw = this.pics[k];
    this.load(k); this.load(k + 1);
    if (nw !== old) {
      nw.classList.add('instant'); nw.classList.toggle('back', dir < 0); void nw.offsetWidth; nw.classList.remove('instant');
      old.classList.remove('on'); old.classList.toggle('back', dir > 0);
      nw.classList.remove('back');
    }
    nw.classList.add('on'); this.i = k;
    this.cap.textContent = nw.dataset.cap;
    this.dots.forEach((d, j) => d.classList.toggle('on', j === k));
    this.list.forEach((b, j) => { if (j === k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    this.classList.toggle('open', !nw.dataset.x && this.pics.length > 1);
    const hint = this.querySelector('.hint'); if (hint) hint.textContent = nw.dataset.x ? this.dataset.hintTap : this.dataset.hintScreen;
    if (nw.dataset.x) {
      this.tap.hidden = false; this.tap.style.left = nw.dataset.x + '%'; this.tap.style.top = nw.dataset.y + '%';
      this.tap.classList.remove('pulse'); void this.tap.offsetWidth; this.tap.classList.add('pulse');
    } else this.tap.hidden = true;
    if (rich() && dir) fps(500, f => { if (f < 30) document.dispatchEvent(new CustomEvent('tr-slow')); });
  }
});
document.addEventListener('keydown', e => {
  if ((e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || e.altKey || e.metaKey || e.ctrlKey) return;
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '')) return;
  let best = null, bv = 0; const vh = innerHeight;
  ALL_STEPS.forEach(s => { const r = s.getBoundingClientRect(), v = Math.min(r.bottom, vh) - Math.max(r.top, 0); if (v > bv) { bv = v; best = s; } });
  if (!best) return;
  const fwd = (e.key === 'ArrowRight') !== (getComputedStyle(best).direction === 'rtl');
  best.go(fwd ? 1 : -1); e.preventDefault();
});

/* движущийся человек: только в rich, только на экране, не больше двух сразу */
const MOVES = new Set(), seen = new Map();
let mio = null, hot = null;
export function pickMoves() {
  const best = [...MOVES].filter(m => (seen.get(m) || 0) > 0.5).sort((a, b) => (b === hot) - (a === hot) || seen.get(b) - seen.get(a)).slice(0, 2);
  MOVES.forEach(m => m.play(rich() && !reduce && best.includes(m)));
}
customElements.define('tr-move', class extends HTMLElement {
  connectedCallback() {
    if (this.ready) return; this.ready = true; MOVES.add(this);
    this.img = this.querySelector('img'); this.src0 = this.img.dataset.lite || this.img.getAttribute('src'); this.source = this.querySelector('source');
    if (!this.hasAttribute('anim')) { MOVES.delete(this); return; }
    this.addEventListener('pointerenter', () => { hot = this; pickMoves(); });
    if ('IntersectionObserver' in window) {
      mio = mio || new IntersectionObserver(es => { es.forEach(e => seen.set(e.target, e.intersectionRatio)); pickMoves(); }, { threshold: [0, .5, .75, 1] });
      mio.observe(this);
    }
  }
  play(on) {
    if (on === this.on || (on && !this.img.getAttribute('src'))) return; this.on = on;
    if (this.source) this.source.media = on ? 'not all' : '';
    this.img.src = on ? this.getAttribute('anim') : this.src0;
  }
});

/* «камера» на первом экране: человек отжимается, счёт растёт в конце каждого повтора.
   Полоска кадров двигается через CSS steps() (только transform); повтор = событие animationiteration — счёт всегда совпадает. */
const COUNTS = new Set();
export function runCounts() { COUNTS.forEach(c => c.update()); }
customElements.define('tr-count', class extends HTMLElement {
  connectedCallback() {
    if (this.ready) return; this.ready = true; COUNTS.add(this); this.num = this.querySelector('.num'); this.seen = false;
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { this.seen = es[0].isIntersecting; this.update(); }, { threshold: .3 }).observe(this);
    this.update();
  }
  update() {
    /* счёт — главная приманка: идёт и в lite, но только после загрузки страницы и не при экономии трафика / очень медленной сети */
    const c = navigator.connection || {};
    if (document.readyState !== 'complete') { if (!this.wait) { this.wait = 1; addEventListener('load', () => this.update(), { once: true }); } return; }
    const on = !reduce && this.seen && (rich() || !(c.saveData || /2g/.test(c.effectiveType || '')));
    if (on && !this.strip) {
      const n = +this.getAttribute('frames'), box = document.createElement('div'); box.className = 'strip';
      const im = new Image(); im.alt = ''; im.decoding = 'async'; im.style.inlineSize = n * 100 + '%';
      im.style.animationDuration = this.getAttribute('ms') + 'ms'; im.style.animationTimingFunction = `steps(${n})`;
      im.onload = () => { const go = () => { this.classList.add('run'); this.num.textContent = '0'; }; im.decode ? im.decode().then(go, go) : go(); };   // сначала раскодировать: иначе на миг пусто
      im.addEventListener('animationiteration', () => {
        const k = (+this.num.textContent % 12) + 1; this.num.textContent = k;
        this.classList.remove('say'); void this.offsetWidth; this.classList.add('say');
        this.num.classList.remove('pop'); void this.num.offsetWidth; this.num.classList.add('pop');
      });
      im.src = this.getAttribute(!rich() ? 'strip1' : innerWidth >= 700 ? 'strip2' : 'strip'); box.append(im);   /* lite — полегче, большой экран в rich — кадры крупнее */
      this.querySelector('.fig').append(box); this.strip = im;
    }
    this.classList.toggle('paused', !on);
  }
});

/* рассказ и гора: сцена видна наполовину (или заняла пол-экрана — телефон лёжа) — играет один раз в своём темпе; ушла с экрана — в начало, вернулась — снова */
function playSeen(box) {
  if (!box || box.dataset.play || reduce || !('IntersectionObserver' in window)) return; box.dataset.play = '1'; box.classList.add('arm');
  new IntersectionObserver(es => { const r = es[es.length - 1]; if (!r.isIntersecting) box.classList.remove('go'); else if (r.intersectionRatio >= .5 || r.intersectionRect.height >= innerHeight / 2) box.classList.add('go'); }, { threshold: [0, .1, .2, .3, .4, .5] }).observe(box);
}

/* полоски кадров сцен (рассказ, медали, альпинист): только в rich и только у блоков, до которых дошли */
export function loadStrips(root) {
  if (!rich()) return;
  if (document.readyState !== 'complete') { addEventListener('load', () => loadStrips(root), { once: true }); return; }   // сначала первый экран
  root.querySelectorAll('[data-strip]:not([data-st])').forEach(el => {
    el.dataset.st = '1'; el.style.setProperty('--f', el.dataset.frames);
    const im = new Image(); im.alt = ''; im.decoding = 'async'; im.className = 'st';
    im.onload = () => { const on = () => { el.classList.add('on'); playSeen(el.closest('.story-stage, .mount-pic')); }; im.decode ? im.decode().then(on, on) : on(); }; im.src = el.dataset.strip; el.append(im);
  });
}

/* медаль: наклон за указателем (только мышь, только rich) */
customElements.define('tr-medal', class extends HTMLElement {
  connectedCallback() {
    if (this.ready || !matchMedia('(hover: hover)').matches) return; this.ready = true;
    this.addEventListener('pointermove', e => {
      if (!rich() || reduce) return; const r = this.getBoundingClientRect();
      this.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 34 + 'deg');
      this.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 26 + 'deg');
    });
    this.addEventListener('pointerleave', () => { this.style.removeProperty('--rx'); this.style.removeProperty('--ry'); });
  }
});

/* место под рекламу: скрыто, пока в ads.js нет записи для него */
customElements.define('tr-ad', class extends HTMLElement {
  connectedCallback() {
    const a = ADS[this.getAttribute('slot')]; if (!a || this.ready) return; this.ready = true;
    const link = document.createElement('a'); link.href = a.href; link.rel = 'sponsored noopener'; link.target = '_blank';
    const im = document.createElement('img'); Object.assign(im, { src: a.img, alt: a.alt || '', width: a.w, height: a.h, loading: 'lazy' });
    link.append(im); this.append(link); this.hidden = false;
  }
});
