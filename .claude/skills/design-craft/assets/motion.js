// Small motion helpers, no dependencies. See references/motion.md for when to use each.

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// A real spring that keeps its velocity when retargeted, so it can be grabbed and reversed mid-flight.
// damping 1 means no overshoot. response is roughly seconds to arrive, and is not a duration.
export function createSpring({ value = 0, response = .4, damping = 1, onUpdate = () => {}, onRest = () => {} } = {}) {
  let x = value, v = 0, target = value, raf = 0, last = 0;
  const k = (2 * Math.PI / response) ** 2, c = 2 * damping * Math.sqrt(k);

  const frame = now => {
    let dt = Math.min((now - last) / 1000, .1);  // real time, so slow machines finish on time too
    last = now;
    for (; dt > 0; dt -= 1 / 240) {            // small fixed steps stay stable at any frame rate
      const h = Math.min(dt, 1 / 240);
      v += (-k * (x - target) - c * v) * h;
      x += v * h;
    }
    if (Math.abs(x - target) < .01 && Math.abs(v) < .1) {
      x = target; v = 0; raf = 0; onUpdate(x); onRest(x);
      return;
    }
    onUpdate(x);
    raf = requestAnimationFrame(frame);
  };

  return {
    to(next, { velocity } = {}) {
      target = next;
      if (velocity !== undefined) v = velocity;
      if (calm()) { x = target; v = 0; onUpdate(x); onRest(x); return; }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    },
    set(next) { x = target = next; v = 0; onUpdate(x); },
    stop() { cancelAnimationFrame(raf); raf = 0; target = x; v = 0; },
    get value() { return x; },
    get velocity() { return v; },
  };
}

// Where a flick is heading, as scroll deceleration would carry it. Apple's form.
export const project = (velocity, rate = .998) => (velocity / 1000) * rate / (1 - rate);

// Resistance past an edge: the further past, the less it follows.
export const rubberband = (over, size, c = .55) => (over * size * c) / (size + c * Math.abs(over));

// Velocity in px/s from the last 100ms of pointer positions.
export function velocityTracker() {
  let log = [];
  return {
    reset() { log = []; },
    add(position) {
      const now = performance.now();
      log.push([position, now]);
      log = log.filter(e => now - e[1] < 100);
    },
    velocity() {
      if (log.length < 2) return 0;
      const [p0, t0] = log[0], [p1, t1] = log[log.length - 1];
      return t1 > t0 ? (p1 - p0) / (t1 - t0) * 1000 : 0;
    },
  };
}

// Samples a spring into a CSS linear() easing. Returns { easing, duration } in ms.
export function linearSpring({ response = .4, damping = 1, stops = 26 } = {}) {
  const w = 2 * Math.PI / response;
  const at = t => {
    if (damping >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
    const d = w * Math.sqrt(1 - damping * damping);
    return 1 - Math.exp(-damping * w * t) * (Math.cos(d * t) + (damping * w / d) * Math.sin(d * t));
  };
  let end = 0;
  for (let t = 0; t < 6 * response; t += .001) if (Math.abs(at(t) - 1) > .002) end = t;
  const points = Array.from({ length: stops }, (_, i) => +at(end * i / stops).toFixed(3));
  return { easing: `linear(${[...points, 1].join(', ')})`, duration: Math.round(end * 1000) };
}

// Adds .is-in once, as each element comes up from the bottom of the screen.
export function reveal(selector = '[data-reveal]', { margin = '0px 0px -12% 0px' } = {}) {
  const els = document.querySelectorAll(selector);
  if (!('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('is-in')); return; }
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { rootMargin: margin, threshold: .01 });
  els.forEach(e => io.observe(e));
}

// Runs a callback only while an element is on screen and the tab is visible. Returns stop().
export function whileVisible(el, start, stop) {
  let inView = false, running = false;
  const sync = () => {
    const should = inView && !document.hidden;
    if (should !== running) { running = should; should ? start() : stop(); }
  };
  const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); });
  io.observe(el);
  document.addEventListener('visibilitychange', sync);
  return () => { io.disconnect(); document.removeEventListener('visibilitychange', sync); if (running) stop(); };
}
