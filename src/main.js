import { panels, about } from './content.js';
import { Spring, clamp, lerp, smooth } from './spring.js';
import * as noise from './sound.js';
import Rope from './toys/rope.js';
import Soap from './toys/soap.js';
import Paper from './toys/paper.js';
import Tiles from './toys/tiles.js';
import Paint from './toys/paint.js';
import Brass from './toys/brass.js';
import Sun from './toys/sun.js';
import Dominoes from './toys/dominoes.js';
import Table from './toys/table.js';
import Apple from './toys/apple.js';
import Rule from './toys/rule.js';
import { MAIL } from './content.js';

const TOYS = [Rope, Soap, Paper, Tiles, Paint, Brass, Sun, Dominoes, Table, Apple, Rule],
  $ = (s, r = document) => r.querySelector(s),
  root = document.documentElement,
  wall = $('#wall'),
  stage = $('.stage'),
  canvas = $('canvas'),
  ctx = canvas.getContext('2d', { alpha: false }),
  gripper = $('.grip'),
  LAST = 11;
for (const T of TOYS) if (T.sounds) noise.teach(T.sounds);
const calm = () => root.dataset.motion === 'calm';

// ---- the panels
const cells = [...document.querySelectorAll('.panel')].map((el, i) => {
  const p = panels[i],
    c = { i, el, ground: p?.ground ?? about.ground, shade: p?.shade, x: 0, y: 0, w: 0, h: 0, f: 0, dirty: true, live: false };
  if (!p) return c;
  c.p = p;
  c.hint = $('.hint', el);
  c.story = $('.story', el);
  c.film = $('video', el);
  c.toy = new TOYS[i]({
    sound: (...a) => c.quiet || noise.sound(...a),
    // the line under the name says what just happened, then goes back to what you can do
    read: (t) => {
      if (c.quiet) return;
      c.hint.textContent = t || c.toy.hint;
      clearTimeout(c.back);
      if (t) c.back = setTimeout(() => (c.hint.textContent = c.toy.hint), 3500);
    },
    wake: () => ((c.dirty = true), wake()),
  });
  if (i === 10) c.toy.text = MAIL;
  c.hint.textContent = c.toy.hint;
  el.removeAttribute('id'); // or the browser scrolls to #taut by itself
  return c;
});
let W = 0,
  H = 0,
  cols = 6,
  rows = 2,
  tall = false,
  seg = 600,
  xs = [],
  ys = [],
  over = -1,
  jobs = 0.6,
  spare = 0, // how much height the introduction can do without
  open = 0; // the stop we are at: 0 the whole name, 1 to 11 a letter

// ---- which panel gets how much room
const track = (n) => Array.from({ length: n }, () => new Spring(1 / n, 256, 32));
let C = track(6),
  R = track(2);
const stop = (k) => {
  // the share of every column and row at stop k
  const c = Array(cols).fill(k ? 0 : 1 / cols),
    r = Array(rows).fill(k ? 0 : 1 / rows);
  if (!k && tall) r.forEach((_, i) => (r[i] = i === rows - 1 ? 0.295 : 0.235)); // the introduction needs the room
  if (k) ((c[(k - 1) % cols] = 1), (r[Math.floor((k - 1) / cols)] = 1));
  return [c, r];
};
const place = () => clamp(scrollY / seg, 0, LAST);
function aim() {
  let k = place();
  if (calm()) k = Math.round(k);
  const a = Math.floor(k),
    b = Math.min(LAST, a + 1),
    e = smooth((k - a - 0.1) / 0.8),
    [ca, ra] = stop(a),
    [cb, rb] = stop(b);
  for (let i = 0; i < cols; i++) C[i].to = lerp(ca[i], cb[i], e);
  for (let i = 0; i < rows; i++) R[i].to = lerp(ra[i], rb[i], e);
  // the panel under the pointer takes some room from the others
  if (k < 0.1 && over >= 0 && !calm()) {
    const gc = 0.075 * (6 / cols),
      gr = over < LAST + 1 - cols ? Math.min(0.09 * (2 / rows), spare) : 0.09 * (2 / rows),
      oc = over % cols,
      or = Math.floor(over / cols);
    // but not from the column with the introduction in it
    for (let i = 0; i < cols; i++) C[i].to += i === oc ? gc : oc < cols - 1 && i === cols - 1 ? 0 : -gc / (cols - (oc < cols - 1 ? 2 : 1));
    for (let i = 0; i < rows; i++) R[i].to += i === or ? gr : -gr / (rows - 1);
  }
  const now = Math.round(k);
  if (now !== open) arrive(now);
}
function lean(i) {
  if (i === over) return;
  over = i;
  cells.forEach((c) => c.el.classList.toggle('over', c.i === i));
  wake();
}
const pace = (k) => [...C, ...R].forEach((s) => ((s.k = k * k), (s.c = 2 * k)));
let jumping = false;

// ---- sizes
let dpr = 1,
  scale = 1,
  sharp = 1,
  soft = true,
  budget = 2.7e6; // dots a frame may have while something moves: this many a processor can draw on its own
// is there a graphics card? Asking takes a moment, so it waits until the wall has opened
function ask() {
  try {
    const g = document.createElement('canvas').getContext('webgl2'),
      x = g?.getExtension('WEBGL_debug_renderer_info');
    soft = !g || /swiftshader|basic render|llvmpipe|software/i.test(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER));
    g?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    soft = true;
  }
  if (!soft) budget = 9e6;
}
function measure() {
  const w = stage.clientWidth,
    h = stage.clientHeight;
  if (w === W && Math.abs(h - H) < 1) return;
  const at = place();
  W = w;
  H = h;
  tall = W / H < 1.05;
  const n = tall ? 3 : 6;
  if (n !== cols) {
    cols = n;
    rows = 12 / n;
    C = track(cols);
    R = track(rows);
  }
  seg = Math.max(380, Math.round(H * 0.72));
  wall.style.height = `calc(var(--bar) + ${H + LAST * seg}px)`;
  dpr = Math.min(2, devicePixelRatio || 1);
  sharp = Math.min(dpr, Math.sqrt(9e6 / (W * H)));
  const s = wall.style,
    side = tall ? 0 : Math.round(W * 0.44),
    top = tall ? Math.round(H * 0.4) : 0;
  s.setProperty('--sx', side + 'px');
  s.setProperty('--sy', top + 'px');
  s.setProperty('--sw', W - side + 'px');
  s.setProperty('--sh', H - top + 'px');
  jobs = clamp(500 / H, 0.6, 0.76); // on a phone the job needs more room than a film does
  for (const [k, v] of [
    ['--sy', H * (1 - jobs)],
    ['--sh', H * jobs],
  ])
    tall ? cells[9].el.style.setProperty(k, Math.round(v) + 'px') : cells[9].el.style.removeProperty(k);
  s.setProperty('--mw', Math.ceil(W / cols) + 'px');
  if (at) scrollTo(0, at * seg);
  fit();
  dots(sharp);
  aim();
  for (const t of [...C, ...R]) t.set(t.to);
  layout();
}
// the introduction says less until it fits its panel
function fit() {
  const me = $('.me'),
    room = stop(0)[1][rows - 1];
  me.className = 'me';
  me.style.height = 'auto';
  for (let i = 1; i < 6 && me.offsetHeight > room * H; i++) me.classList.add('t' + i);
  spare = clamp(room - me.offsetHeight / H, 0, 0.09);
  me.style.height = '';
}
function dots(q) {
  scale = q;
  canvas.width = Math.round(W * q);
  canvas.height = Math.round(H * q);
  all();
}
const all = () => cells.forEach((c) => (c.dirty = true));

function layout() {
  const edge = (list, size) => {
    const sum = list.reduce((a, s) => a + Math.max(0, s.x), 0),
      o = [0];
    let at = 0;
    for (const s of list) o.push(Math.round(((at += Math.max(0, s.x)) / sum) * size * dpr) / dpr);
    return o;
  };
  xs = edge(C, W);
  ys = edge(R, H);
  for (const c of cells) {
    const col = c.i % cols,
      row = Math.floor(c.i / cols),
      x = xs[col],
      y = ys[row],
      w = xs[col + 1] - x,
      h = ys[row + 1] - y;
    if (x === c.x && y === c.y && w === c.w && h === c.h && c.set) continue;
    const e = c.el,
      on = w > 1 && h > 1;
    Object.assign(c, { x, y, w, h, set: true, dirty: true });
    const f = smooth((Math.min((w / W - 1 / cols) / (1 - 1 / cols), (h / H - 1 / rows) / (1 - 1 / rows)) - 0.12) / 0.88);
    c.f = f;
    if (on !== c.on) e.classList.toggle('on', (c.on = on));
    if (!on) continue;
    e.style.transform = `translate(${x}px,${y}px)`;
    e.style.width = w + 'px';
    e.style.height = h + 'px';
    if (c.toy) box(c);
  }
}
// where the letter stands in its panel
function box(c) {
  const { w, h, f } = c,
    small = W < 700,
    rw = tall ? w : w - f * W * 0.56 * (w / W), // room left beside the story
    rh = tall ? h - f * H * (c.i === 9 ? jobs : 0.6) * (h / H) : h,
    mx = lerp(clamp(w * 0.1, 8, 60), clamp(W * 0.045, 24, 130), f),
    mt = lerp(clamp(h * 0.09, 12, 80), clamp(rh * 0.1, 20, 130), f),
    mb = lerp(small ? 38 : clamp(h * 0.09, 12, 50) + 50, small ? 40 : clamp(rh * 0.11, 74, 140), f),
    bh = Math.max(10, rh - mt - mb),
    bw = Math.max(6, Math.min(rw - 2 * mx, bh * 1.12)),
    bx = (rw - bw) / 2;
  c.b = { x: bx, y: mt, w: bw, h: bh, right: rw - bw - bx, under: rh - mt - bh, ground: c.ground, shade: c.shade, scale, W: w, H: h };
  if (c.i === 10 && f > 0) c.b.flat = lerp(w * 0.9, rw * 0.94, f);
  const tx = Math.round(c.toy.clear?.(c.b) ?? lerp(clamp(w * 0.06, 9, 26), clamp(W * 0.02, 16, 44), f)),
    ty = Math.round(lerp(small ? 10 : clamp(h * 0.04, 12, 26), small ? 8 : clamp(H * 0.03, 14, 36), f)) + (tall ? h - rh : 0);
  if (tx !== c.tx || ty !== c.ty) {
    c.el.style.setProperty('--tx', (c.tx = tx) + 'px');
    c.el.style.setProperty('--ty', (c.ty = ty) + 'px');
  }
}

// ---- drawing
function draw() {
  for (const c of cells) {
    if (!c.dirty || !c.on) continue;
    c.dirty = false;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(c.x, c.y, c.w, c.h);
    ctx.clip();
    ctx.fillStyle = c.ground;
    ctx.fillRect(c.x, c.y, c.w, c.h);
    if (c.toy) {
      ctx.translate(c.x + c.b.x, c.y + c.b.y);
      c.b.scale = scale;
      c.toy.draw(ctx, c.b);
    }
    ctx.restore();
  }
}

// ---- the clock runs only while something moves
let ticking = false,
  sliding = false, // panels on their way
  before = 0,
  rested = 0,
  late = 0,
  count = 0,
  strikes = 0;
function wake() {
  if (ticking) return;
  ticking = true;
  before = 0;
  requestAnimationFrame(tick);
}
function tick(t) {
  const gap = before ? (t - before) / 1000 : 1 / 60,
    dt = Math.min(0.034, gap);
  const before0 = before;
  before = t;
  aim();
  let moving = false;
  for (const s of [...C, ...R]) {
    if (calm()) s.x !== s.to && (s.set(s.to), (moving = true));
    else moving = s.step(dt) || moving;
  }
  sliding = moving;
  if (moving) layout();
  else if (jumping) ((jumping = false), pace(16));
  let play = false;
  for (const c of cells) {
    if (!c.toy || !c.on || !c.live) continue;
    c.live = c.toy.step(dt);
    c.dirty = true;
    const g = c.toy.tint?.(c.ground);
    if (g && g !== c.tint) for (const e of [c.el, chips[c.i]]) e.style.setProperty('--bg', (c.tint = g));
    play = c.live || play;
  }
  // full sharpness while the computer keeps up. If it can't, fewer dots while things move, and all of them again once they stand still
  const big = moving || play;
  if (big) {
    rested = 0;
    if (before0 && t > 1800) ((late += Math.min(50, gap * 1000)), count++);
    if (count === 10) {
      strikes = late > 205 ? strikes + 1 : 0;
      if (strikes > 1 && budget > 1.1e6) ((budget = Math.max(1.1e6, scale * scale * W * H * 0.62)), (strikes = 0));
      late = count = 0;
    }
    const q = Math.min(sharp, Math.sqrt(budget / (W * H)));
    if (q < scale * 0.97) dots(q);
  } else {
    late = count = 0;
    if (scale !== sharp) ((rested += gap), rested > (soft ? 0.45 : 0.2) ? dots(sharp) : (play = true));
  }
  draw();
  if (moving || play || scale !== sharp || cells.some((c) => c.dirty && c.on)) requestAnimationFrame(tick);
  else ((ticking = false), grip()); // now that it stands still, the place for a finger is final
}
const stir = (c) => {
  c.live = true;
  wake();
};

// ---- arriving at a stop
const still = (c) => c.film && (c.film.poster ||= c.film.dataset.still);
const chips = [...document.querySelectorAll('.bar nav a')];
let first = true;
function arrive(k) {
  open = k;
  cells.forEach((c, i) => {
    const here = i === k - 1;
    c.el.classList.toggle('open', here);
    if (c.story) c.story.inert = !here;
    if (!c.film) return;
    if (here) still(c);
    if (here && !calm()) {
      if (!c.film.src) {
        c.film.src = c.film.dataset.src;
        c.film.currentTime = +c.film.dataset.from;
      }
      c.film.preload = 'auto';
      c.film.play().catch(() => {});
    } else c.film.pause();
  });
  chips.forEach((a, i) => (i === k - 1 ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  lean(-1);
  clearTimeout(arrive.t);
  arrive.t = setTimeout(() => {
    const id = k ? '#' + cells[k - 1].p.id : location.pathname + location.search;
    if ((location.hash || '') !== (k ? id : '')) history.replaceState(null, '', id);
    grip();
  }, 300);
  idle(k ? 1300 : 2600);
}
function grip() {
  const c = cells[open - 1],
    g = open && c.toy.grip?.(c.b);
  gripper.classList.toggle('on', !!g);
  if (g) Object.assign(gripper.style, { left: c.x + c.b.x + g[0] - g[2] + 'px', top: c.y + c.b.y + g[1] - g[2] + 'px', width: 2 * g[2] + 'px', height: 2 * g[2] + 'px' });
}
function go(k) {
  stopGlide();
  jumping = true;
  pace(8.5);
  scrollTo(0, Math.round(k * seg));
  wake();
}

// ---- a letter nobody touches shows its trick now and then
let resting,
  turn = 0;
const ORDER = [0, 9, 3, 7, 5, 1, 8, 4, 6, 2, 10];
function idle(ms = 2600) {
  clearTimeout(resting);
  resting = setTimeout(() => {
    if (!document.hidden && !calm() && !hand && !(open ? sliding : ticking)) {
      const c = open ? cells[open - 1] : cells[ORDER[turn++ % 11]];
      if (!open || !c.shown) {
        c.shown = open > 0;
        c.quiet = true;
        c.toy.demo(c.b);
        stir(c);
        setTimeout(() => (c.quiet = false), 1900);
      }
    }
    if (!open) idle(soft ? 2600 : 1700);
    else if (sliding && !cells[open - 1].shown) idle(250); // the panel is still opening
  }, ms);
}

// ---- scrolling settles on the nearest stop
let glide = 0,
  waiting,
  from = 0;
const stopGlide = () => (cancelAnimationFrame(glide), (glide = 0));
function settle() {
  if (calm() || hand || touching || glide) return;
  const k = place(),
    was = from,
    n = Math.abs(k - was) < 0.16 ? was : k > was ? Math.ceil(k - 0.16) : Math.floor(k + 0.16),
    a = scrollY,
    b = Math.round(clamp(n, 0, LAST) * seg);
  from = clamp(n, 0, LAST);
  if (Math.abs(a - b) < 2) return;
  const t0 = performance.now(),
    d = 380 + Math.abs(b - a) * 0.5,
    run = (t) => {
      const e = clamp((t - t0) / d);
      scrollTo(0, a + (b - a) * (1 - (1 - e) ** 3));
      glide = e < 1 ? requestAnimationFrame(run) : 0;
    };
  glide = requestAnimationFrame(run);
}
let touching = false,
  lastY = scrollY;
addEventListener(
  'scroll',
  () => {
    const d = scrollY - lastY;
    lastY = scrollY;
    const s = cells[2];
    if (s.on && !calm() && Math.abs(d) < 600) (s.toy.wind(clamp(d * 0.012, -1.2, 1.2)), (s.live = true));
    clearTimeout(waiting);
    waiting = setTimeout(settle, 170);
    wake();
  },
  { passive: true },
);
for (const e of ['wheel', 'touchstart', 'keydown']) addEventListener(e, stopGlide, { passive: true });
addEventListener('touchstart', () => (touching = true), { passive: true });
for (const e of ['touchend', 'touchcancel']) addEventListener(e, () => ((touching = false), clearTimeout(waiting), (waiting = setTimeout(settle, 170))), { passive: true });

// ---- hands
let hand = null,
  ghost = null;
const at = (e) => {
    const r = stage.getBoundingClientRect(),
      x = e.clientX - r.left,
      y = e.clientY - r.top,
      c = cells.find((q) => q.on && x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h);
    return { c, x, y };
  },
  near = (c, x, y) => [x - c.x - c.b.x, y - c.y - c.b.y, c.b];
stage.addEventListener('pointerdown', (e) => {
  noise.start();
  if (e.button || e.target.closest('.story, .me')) return;
  const { c, x, y } = at(e);
  if (!c?.toy) return;
  c.quiet = false;
  const took = c.toy.down(...near(c, x, y));
  hand = { c, x, y, t: performance.now(), far: 0, took, id: e.pointerId };
  if (e.pointerType === 'mouse' || e.target === gripper) stage.setPointerCapture(e.pointerId);
  stage.classList.add('held');
  stir(c);
});
stage.addEventListener('pointermove', (e) => {
  const { c, x, y } = at(e),
    t = performance.now();
  if (hand) {
    if (e.pointerId !== hand.id) return;
    hand.far = Math.max(hand.far, Math.hypot(x - hand.x, y - hand.y));
    if (hand.took) hand.c.toy.move(...near(hand.c, x, y));
    stir(hand.c);
    return;
  }
  if (e.pointerType !== 'mouse') return;
  const on = c && !e.target.closest('.story') ? c : null;
  if (ghost && ghost.c !== on) (ghost.c?.toy?.leave?.(), ghost.c?.toy && stir(ghost.c));
  if (!open && on && over !== on.i) lean(on.i);
  if (on?.toy) {
    if (ghost?.c === on && t - ghost.t < 120) {
      const k = 1000 / Math.max(4, t - ghost.t);
      on.quiet = false;
      on.toy.brush?.(x - on.x - on.b.x, y - on.y - on.b.y, (x - ghost.x) * k, (y - ghost.y) * k, on.b);
      stir(on);
    }
    idle(3200);
  }
  ghost = { c: on, x, y, t };
});
function release(e, cancel) {
  if (!hand || e.pointerId !== hand.id) return;
  const { c, far, t, x, y } = hand;
  hand = null;
  stage.classList.remove('held');
  c.toy.up();
  stir(c);
  const tap = !cancel && far < 7 && performance.now() - t < 260;
  if (tap && !open) go(c.i + 1);
  else if (tap) (c.toy.tap?.(...near(c, x, y)), stir(c));
  idle(3400);
}
stage.addEventListener('pointerup', (e) => release(e));
stage.addEventListener('pointercancel', (e) => release(e, true));
stage.addEventListener('pointerleave', () => {
  if (over >= 0) lean(-1);
  ghost?.c?.toy?.leave?.();
  if (ghost?.c?.toy) stir(ghost.c);
  ghost = null;
});
stage.addEventListener('dragstart', (e) => e.preventDefault());
stage.addEventListener('contextmenu', (e) => e.target.closest('.story') || e.preventDefault());

// ---- links, keys and switches
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  e.preventDefault();
  if (a.closest('.stage') && e.detail) return; // the hand has already dealt with it
  const k = cells.findIndex((c) => c.p && '#' + c.p.id === a.hash) + 1;
  go(k === open && a.closest('.bar') ? 0 : k);
});
addEventListener('keydown', (e) => {
  noise.start();
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1, PageDown: 1, PageUp: -1 }[e.key];
  if (d) {
    e.preventDefault();
    go(clamp(open + d, 0, LAST));
    from = clamp(open + d, 0, LAST);
  } else if (e.key === 'Escape') go(0);
  // the space bar plays with the open letter
  else if (e.key === ' ' && open && !e.target.closest?.('button')) {
    const c = cells[open - 1];
    e.preventDefault();
    c.quiet = false;
    if (c.toy.tap) c.toy.tap(c.b.w / 2, c.b.h / 2, c.b);
    else if (!calm()) c.toy.demo(c.b);
    stir(c);
  }
});
// a link that gets the keyboard brings its panel with it
stage.addEventListener('focusin', (e) => {
  const c = cells.find((q) => q.el.contains(e.target));
  if (!c?.p) return;
  if (e.target.closest('.tag') && !open) lean(c.i);
});
const press = (el, v) => el.setAttribute('aria-pressed', v);
const sb = $('#sound'),
  mb = $('#motion');
press(sb, noise.isOn());
press(mb, !calm());
sb.onclick = () => {
  noise.start();
  noise.set(!noise.isOn());
  press(sb, noise.isOn());
};
mb.onclick = () => {
  const to = calm() ? 'full' : 'calm';
  root.dataset.motion = to;
  try {
    localStorage.setItem('letters-motion', to);
  } catch {}
  press(mb, to === 'full');
  if (to === 'full') for (const s of [...C, ...R]) s.v = 0;
  arrive(open);
  wake();
};
addEventListener('popstate', () => byHash());
addEventListener('hashchange', () => byHash());
function byHash() {
  const k = cells.findIndex((c) => c.p && '#' + c.p.id === location.hash) + 1;
  if (k !== open) go(k);
}
document.addEventListener('visibilitychange', () => (document.hidden ? clearTimeout(resting) : idle()));
new ResizeObserver(() => (measure(), wake())).observe(stage);

// ---- begin
history.scrollRestoration = 'manual';
measure();
pace(16);
const startAt = cells.findIndex((c) => c.p && '#' + c.p.id === location.hash) + 1;
if (startAt) {
  scrollTo(0, startAt * seg);
  from = startAt;
  aim();
  for (const s of [...C, ...R]) s.set(s.to);
  layout();
} else if (!calm()) {
  // the wall opens like a fan
  pace(5.2);
  jumping = true;
  C.forEach((s, i) => (s.x = [2.6, 1.5, 0.9, 0.55, 0.3, 0.15][i] / 6));
  R.forEach((s, i) => (s.x = [1.5, 0.5, 0.35, 0.2][i] / rows));
  layout();
  cells.forEach((c, i) => c.toy && [0, 3, 7, 8, 5].includes(i) && setTimeout(() => ((c.quiet = true), c.toy.demo(c.b), stir(c), setTimeout(() => (c.quiet = false), 1600)), 250 + i * 90));
}
document.fonts.load('800 40px Archivo', 'K1').then(() => (fit(), all(), wake()));
arrive(open);
wake();
setTimeout(() => (ask(), cells.forEach(still)), 1700);
if (import.meta.env.DEV || location.search.includes('test'))
  window.wallTest = {
    cells,
    go,
    get open() {
      return open;
    },
    get ticking() {
      return ticking;
    },
    get soft() {
      return soft;
    },
    get scale() {
      return scale;
    },
    C,
    R,
  };
