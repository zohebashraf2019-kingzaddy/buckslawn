const PHONE = '+17754704584';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
$('#yr').textContent = new Date().getFullYear();

/* ---------- Hero lawn ---------- */
const hero = $('.hero'), hint = $('#hint'), canvas = $('#lawn');
let lawn = null;
const go = matchMedia('(pointer: coarse)').matches ? 'Drag' : 'Move';
const hints = {
  summer: `${go} across the grass to mow it.`,
  fall: `${go} across the yard to clear the leaves.`,
  winter: `${go} across the yard to clear the snow.`,
};
hint.textContent = hints.summer;
if (calm) hint.hidden = true;
import('./lawn.js').then(({ startLawn }) => {
  lawn = startLawn(canvas, hero, { still: calm });
  hero.classList.add('ready');
  const picked = $('.seasons [aria-pressed="true"]').dataset.season;
  if (picked !== 'summer') lawn.setSeason(picked);
}).catch(() => { hero.classList.add('no-gl'); });
hero.addEventListener('steered', () => { hint.classList.add('done'); });
$$('.seasons button').forEach((b) => b.addEventListener('click', () => {
  $$('.seasons button').forEach((o) => o.setAttribute('aria-pressed', o === b));
  const s = b.dataset.season;
  hero.dataset.season = s; hint.textContent = hints[s]; hint.classList.remove('done');
  pause(false);
  lawn?.setSeason(s);
}));
const pauseBtn = $('#pause');
if (calm) pauseBtn.hidden = true;
function pause(v) {
  pauseBtn.setAttribute('aria-pressed', v);
  pauseBtn.setAttribute('aria-label', v ? 'Play the animation' : 'Pause the animation');
  lawn?.setPaused(v);
}
pauseBtn.addEventListener('click', () => pause(pauseBtn.getAttribute('aria-pressed') !== 'true'));

/* ---------- Header and dock ---------- */
new IntersectionObserver(([e]) => document.body.classList.toggle('past-hero', !e.isIntersecting), { rootMargin: '-90px 0px 0px' }).observe(hero);

/* ---------- Muted loop plays only on screen ---------- */
if (!calm) {
  const io = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause())), { threshold: .3 });
  $$('video[data-loop]').forEach((v) => io.observe(v));
}

/* ---------- Clips with sound ---------- */
$$('.reel').forEach((r) => {
  const v = $('video', r), b = $('.play', r);
  b.addEventListener('click', () => {
    $$('.reel video').forEach((o) => o !== v && o.pause());
    v.controls = true; v.play(); r.classList.add('playing'); v.focus();
  });
  v.addEventListener('ended', () => { v.controls = false; r.classList.remove('playing'); v.load(); });
});

/* ---------- Fence: each photo is put up one picket at a time ---------- */
const fence = $('.fence'), stage = $('.stage');
if (!calm) {
  fence.classList.add('live');
  const n = innerWidth < 760 ? 9 : 16;
  const sets = $$('.slats').map((s) => Array.from({ length: n }, (_, i) => {
    const d = document.createElement('i'), im = new Image();
    im.src = s.dataset.src; im.alt = ''; im.style.width = `${n * 100}%`; im.style.left = `${-i * 100}%`;
    d.style.left = `${i / n * 100}%`; d.style.width = `calc(${100 / n}% + 1px)`;
    d.append(im); s.append(d); return d;
  }));
  const items = $$('.fence li');
  let queued = false;
  const paint = () => {
    queued = false;
    const r = fence.getBoundingClientRect(), run = r.height - innerHeight;
    if (r.top > innerHeight || r.bottom < 0) return;
    const p = Math.min(1, Math.max(0, -r.top / run));
    const parts = [(p - .1) / .32, (p - .55) / .32];
    sets.forEach((set, k) => set.forEach((d, i) => {
      const t = Math.min(1, Math.max(0, (parts[k] * (1 + .5) - i / n) / .5));
      d.style.transform = `translateY(${(1 - (1 - (1 - t) ** 3)) * 102}%)`;
    }));
    const at = parts[1] > .5 ? 2 : parts[0] > .5 ? 1 : 0;
    items.forEach((li, i) => li.classList.toggle('on', i === at));
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); paint();
} else {
  $$('.slats').forEach((s) => { const im = new Image(); im.src = s.dataset.src; im.alt = s.getAttribute('aria-label'); im.loading = 'lazy'; s.replaceWith(im); });
}

/* ---------- Yard calendar ---------- */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const rows = $$('.year-row').map((el) => ({ el, name: el.dataset.name, spans: el.dataset.spans.split(';').map((s) => s.split('-').map(Number)) }));
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')}, and ${a.at(-1)}`);
function month(m) {
  $$('.year-months button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.m === m));
  const now = rows.filter((r) => { const hit = r.spans.some(([a, z]) => m >= a && m <= z); r.el.classList.toggle('off', !hit); return hit; });
  $('.year-grid').style.setProperty('--m', m - 1);
  $('#year-now').textContent = `In ${MONTHS[m - 1]}: ${list(now.map((r, i) => (i ? r.name.toLowerCase() : r.name)))}.`;
}
$$('.year-months button').forEach((b) => b.addEventListener('click', () => month(+b.dataset.m)));
month(new Date().getMonth() + 1);

/* ---------- Quote request ---------- */
const form = $('#request'), boxes = $$('input[name="svc"]'), status = $('#status');
const picks = () => boxes.filter((b) => b.checked).map((b) => b.value);
function message() {
  const f = new FormData(form), g = (k) => (f.get(k) || '').toString().trim(), jobs = picks();
  const name = g('name'), where = g('where'), note = g('note');
  return [
    `Hi Kacey${name ? `, this is ${name}` : ''}. I'd like a quote${jobs.length ? ' for:' : '.'}`,
    ...jobs.map((j) => `- ${j}`),
    where && `Where: ${where}`,
    `When: ${g('when')}`,
    note && `Notes: ${note}`,
  ].filter(Boolean).join('\n');
}
function sync() {
  const jobs = picks(), box = $('#picked');
  $('#preview').textContent = message();
  $('#dock-go').textContent = jobs.length ? `Get a quote (${jobs.length})` : 'Get a quote';
  document.body.classList.toggle('has-picks', jobs.length > 0);
  box.replaceChildren(...(jobs.length ? jobs.map((j) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = j; b.setAttribute('aria-label', `Remove ${j}`);
    b.addEventListener('click', () => { boxes.find((x) => x.value === j).checked = false; sync(); });
    return b;
  }) : [Object.assign(document.createElement('a'), { href: '#services', textContent: 'None yet. Choose from the list of services.' })]));
}
form.addEventListener('input', sync);
boxes.forEach((b) => b.addEventListener('change', sync));
$$('[data-add]').forEach((a) => a.addEventListener('click', () => { boxes.find((x) => x.value === a.dataset.add).checked = true; sync(); }));
form.addEventListener('submit', (e) => {
  e.preventDefault();
  location.href = `sms:${PHONE}?&body=${encodeURIComponent(message())}`;
  status.textContent = 'Your messages app should open now. If it doesn\'t, copy the message and text it to (775) 470-4584.';
});
$('#copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(message()); status.textContent = 'Copied. Text it to (775) 470-4584.'; }
  catch { status.textContent = 'Copying is blocked in this browser. Call or text (775) 470-4584 instead.'; }
});
sync();
