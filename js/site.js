/* Trenerr — сайт: уровень lite/rich, переключатель, ленивые блоки, предложение языка, работа без интернета. */
import { rich, loadPic, loadStrips, fps, pickMoves, runCounts } from './components.js?v=2ca51dcd';
const D = document, H = D.documentElement;
const save = t => { try { sessionStorage.setItem('tier', t); } catch (e) {} };

function setTier(t, remember) {
  H.classList.toggle('rich', t === 'rich'); H.classList.toggle('lite', t !== 'rich'); H.dataset.tier = t;
  if (remember) save(t);
  if (t === 'rich') { D.querySelectorAll('picture[data-loaded]').forEach(loadPic); D.querySelectorAll('[data-seen]').forEach(loadStrips); }   /* чёткие снимки и полоски — только уже показанным */
  pickMoves(); runCounts();
  D.querySelectorAll('[data-tier-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tierSet === t)));
  navigator.serviceWorker?.controller?.postMessage({ tier: t });
}
/* скорость загрузки картинок, КБ/с */
function speed() {
  let b = 0, t = 0;
  performance.getEntriesByType('resource').forEach(e => {
    if (e.initiatorType !== 'img' || !e.responseEnd) return;
    const size = e.encodedBodySize || e.transferSize || 0, dt = e.responseEnd - (e.responseStart || e.startTime);
    if (size > 4000 && dt > 0) { b += size; t += dt; }
  });
  return t ? b / t : 0;
}
D.addEventListener('tr-slow', () => setTier('lite', true));
D.querySelectorAll('[data-tier-set]').forEach(b => b.addEventListener('click', () => setTier(b.dataset.tierSet, true)));

/* картинки уже показанных снимков (первые шаги) помечаем, чтобы rich их уточнил */
D.querySelectorAll('picture img[src]').forEach(im => im.closest('picture').dataset.loaded = '1');

/* ленивые блоки (лента «куда ставить телефон»): грузятся, когда близко */
const show = el => { el.dataset.seen = '1'; el.querySelectorAll('picture').forEach(loadPic); loadStrips(el); pickMoves(); };
const lazy = [...D.querySelectorAll('[data-lazy]')];
const lio = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { lio.unobserve(e.target); show(e.target); }
}), { rootMargin: '250px 0px' }) : null;
lazy.forEach(el => lio ? lio.observe(el) : show(el));

/* решение об уровне */
const t0 = H.dataset.tier;
if (t0 === 'probe') {
  setTier('lite', false);
  addEventListener('load', () => setTimeout(() => fps(500, f => setTier(f >= 50 && speed() > 150 ? 'rich' : 'lite', true)), 300));
} else if (t0 === 'rich') {
  if (D.readyState === 'complete') setTier('rich', false); else addEventListener('load', () => setTier('rich', false));
} else setTier('lite', false);

/* «Поделиться»: окно телефона; где его нет — копируем ссылку */
D.querySelectorAll('.share').forEach(b => {
  if (!navigator.share && !navigator.clipboard) return; b.hidden = false; const s = b.querySelector('span'), was = s.textContent;
  b.addEventListener('click', async () => {
    const { url, text, done } = b.dataset;
    try {
      if (navigator.share) return await navigator.share({ title: 'Trenerr', text, url });
      await navigator.clipboard.writeText(url); s.textContent = done; setTimeout(() => { s.textContent = was; }, 2500);
    } catch (e) {}   // закрыл окно — ничего не делаем
  });
});

/* ненавязчиво предложить язык браузера (без переадресации) */
try {
  const offer = JSON.parse(D.querySelector('meta[name="tr-offer"]').content);
  const alts = {}; D.querySelectorAll('link[rel="alternate"][hreflang]').forEach(l => { alts[l.hreflang] = l.href; });
  const want = (navigator.languages || [navigator.language]).map(l => l.slice(0, 2)).find(l => alts[l]);
  if (want && want !== H.lang && !sessionStorage.getItem('lang-no')) {
    const bar = D.createElement('div'); bar.className = 'offer'; bar.lang = want;
    const a = D.createElement('a'); a.href = alts[want]; a.textContent = offer[want]; a.className = 'pill';
    const no = D.createElement('button'); no.type = 'button'; no.textContent = offer.no; no.lang = H.lang;
    no.onclick = () => { sessionStorage.setItem('lang-no', '1'); bar.remove(); };
    bar.append(a, no); D.body.prepend(bar);
  }
} catch (e) {}

if (/iPhone|iPad|iPod/.test(navigator.userAgent)) H.classList.add('ios');   /* в плавающей — кнопка для iPhone, не RuStore */
/* плавающая кнопка «Сообщить о выходе» — когда первый экран ушёл и пока не видна последняя */
const sticky = D.querySelector('.sticky'), hero = D.querySelector('.hero'), fin = D.querySelector('.final');
if (sticky && hero && 'IntersectionObserver' in window) {
  const vis = new Map();
  const io = new IntersectionObserver(es => { es.forEach(e => vis.set(e.target, e.isIntersecting)); sticky.hidden = !!(vis.get(hero) || vis.get(fin)); });
  io.observe(hero); if (fin) io.observe(fin);
}

/* работа без интернета. На своём компьютере (предпросмотр) кэш не ставим и старый снимаем: видна всегда последняя сборка; проверить сам кэш — /?sw */
if ('serviceWorker' in navigator) {
  const local = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  if (local && !/[?&]sw\b/.test(location.search)) {
    navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
    if (window.caches) caches.keys().then(ks => ks.filter(k => k.startsWith('trenerr')).forEach(k => caches.delete(k))).catch(() => {});
  } else if (local || location.protocol === 'https:') {
    navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then(r => r.active?.postMessage({ tier: H.dataset.tier === 'rich' ? 'rich' : 'lite' })).catch(() => {});
  }
}
