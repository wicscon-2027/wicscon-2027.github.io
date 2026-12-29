{
  // Fill this in once the 2027 date is fixed, e.g. '2027-03-20'. The page then shows the date and counts down to it.
  const START = '';

  // [year, date] for each edition the wave visits
  const EDITIONS = [[2024, '27 April'], [2025, '29 March'], [2026, '21 and 22 March'], [2027, 'Dates to come']];

  const $ = s => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const FIRST = EDITIONS[0][0], LAST = EDITIONS.at(-1)[0];

  /* ---------- the Figma wave, sampled so it can move ---------- */
  const N = 240;
  const heroCurve = (() => {
    const path = document.createElementNS(NS, 'path');
    // Vector 1 from the frame, surface only, left to right
    path.setAttribute('d', 'M0.5 0.715C97.677 -1.119 306 8.796 381.193 29.719C473.299 55.348 479.372 101.727 781.922 179.237C1023.96 241.245 1422 213.796 1597 218.796C1832.5 225.524 1911.14 290.584 1923.5 311.753');
    const len = path.getTotalLength(), pts = [];
    for (let i = 0; i <= 600; i++) pts.push(path.getPointAtLength(len * i / 600));
    const out = [];
    for (let i = 0, j = 0; i <= N; i++) {
      const x = 0.5 + 1923 * i / N;
      while (j < 599 && pts[j + 1].x < x) j++;
      const a = pts[j], b = pts[j + 1];
      out.push(mix(a.y, b.y, clamp((x - a.x) / (b.x - a.x || 1))) / 1080);
    }
    return out;
  })();

  /* ---------- scroll script, in screens scrolled ---------- */
  const FULL = .95, DOWN = 1.75;
  const KEYS = [[2.3, 2024], [3.1, 2025], [3.5, 2025], [4.3, 2026], [4.7, 2026], [5.5, 2027]];
  const yearAt = s => {
    for (let i = 1; i < KEYS.length; i++) {
      const [s0, y0] = KEYS[i - 1], [s1, y1] = KEYS[i];
      if (s < s1) return mix(y0, y1, ease(clamp((s - s0) / (s1 - s0))));
    }
    return LAST;
  };

  const stage = $('.stage'), story = $('.story'), h1 = $('h1'), tides = $('.tides'), airs = document.querySelectorAll('.bubbles');
  const front = $('.front'), back = $('.back'), buoy = $('.buoy');
  const ticks = $('.ticks'), intro = $('.intro'), read = $('.read');
  const yearEl = $('.year'), whenEl = $('.when'), captions = $('.steps'), steps = [...captions.children];
  let W, H, tall, base, level, edge;

  ticks.innerHTML = EDITIONS.map(([y]) => `<line/><text>${y}</text>`).join('');
  const berth = year => mix(edge, W - edge, (year - FIRST) / (LAST - FIRST));   // where an edition sits across the screen

  const water = $('.water'), deep = $('.deep-bubbles');
  let ocean = makeOcean(water, N);
  const bubbles = makeBubbles($('.bubbles.behind'), $('.bubbles.infront'), deep);

  const layout = () => {
    W = stage.clientWidth; H = stage.clientHeight;
    tall = matchMedia('(max-width: 720px), (max-aspect-ratio: 4/5)').matches;
    level = H * (tall ? .74 : .66);              // the sea once it has settled
    edge = tall ? 48 : W * .12;
    // where the hero wave meets the left edge: always clear of the headline
    base = Math.min(.7, Math.max(tall ? .47 : .57, (h1.offsetTop + h1.offsetHeight) / H + (ocean ? .12 : .075)));

    EDITIONS.forEach(([y], i) => {
      const line = ticks.children[i * 2], text = ticks.children[i * 2 + 1];
      line.setAttribute('x1', berth(y)); line.setAttribute('x2', berth(y)); line.setAttribute('y2', H - 58);
      text.setAttribute('x', berth(y)); text.setAttribute('y', H - 28);
    });

    tides.style.transform = '';
    const r = tides.getBoundingClientRect(), s = stage.getBoundingClientRect();
    const rest = heroCurve.map(v => base + v * (tall ? .75 : .9));
    ocean?.resize(W, H, rest);
    bubbles.layout({
      W, H, em: parseFloat(getComputedStyle(h1).fontSize),
      word: { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height },
      waterAt: u => H * rest[Math.round(clamp(u) * N)]
    });
  };

  // The page scrolls natively; the drawing glides after it, so wheel ticks don't show as jumps.
  const GLIDE = 140;                           // ms to close about two thirds of the gap
  let glide = null, last = 0;
  const follow = now => {
    const target = clamp(-story.getBoundingClientRect().top / H, 0, 6);
    if (glide === null || calm.matches) glide = target;
    else glide += (target - glide) * (1 - Math.exp(-Math.max(0, now - last) / GLIDE));
    if (Math.abs(target - glide) < .0004) glide = target;
    last = now;
    return glide;
  };

  // The page opens under water and the tide goes out. Skipped if the reader is already further down.
  const OPENING = 3200;
  let opened = null, tideWas = 0, churn = 0, before = 0;
  const openingAt = (now, s) => {
    if (opened === null) opened = calm.matches || s > .05 ? -OPENING : now;
    const k = clamp((now - opened) / OPENING);
    return 1 - (1 - Math.pow(1 - k, 2.2)) * ease(clamp(k * 3));
  };

  let shownStep, night = 0;
  const draw = now => {
    const s = follow(now);
    const t = calm.matches ? 0 : now / 1000;
    const year = yearAt(s), settled = ease(clamp((s - FULL) / (DOWN - FULL)));
    const chop = calm.matches ? 0 : H * .009 * (1 + 1.2 * clamp(s * 2) * (1 - settled));
    const fronts = [], backs = [];
    const slosh = u => chop * (Math.sin(u * 7 - t * .9) + .6 * Math.sin(u * 13 + t * .6));
    // The swell that carries the buoy from one edition to the next
    const at = berth(year) / W, wide = tall ? .3 : .17;
    const crest = u => level - H * .1 * Math.exp(-(((u - at) / wide) ** 2)) + H * .012 * Math.sin(u * 5 + 1);

    // WebGL draws the sea until it covers the screen; from there the flat SVG shape takes over
    if (ocean?.lost) ocean = null;
    const sea = ocean && s < FULL;
    const turn = ease(clamp((s / FULL - .68) / .28));   // blue sea to crimson
    water.style.visibility = sea ? 'visible' : 'hidden';
    front.style.visibility = back.style.visibility = sea ? 'hidden' : 'visible';
    if (sea) {
      const opening = openingAt(now, s), tide = Math.max(s / FULL, opening), dt = Math.max(1, now - before);
      const rush = clamp(Math.abs(tide - tideWas) / dt * 1400);     // faster water makes more foam
      churn += (rush - churn) * (1 - Math.exp(-dt / 320));
      tideWas = tide; before = now;
      ocean.draw(t, s / FULL, opening, calm.matches ? 0 : churn, turn, night);
    }

    if (!sea) for (let i = 0; i <= N; i++) {
      const u = i / N;
      const rest = H * (base + heroCurve[i] * (tall ? .75 : .9));
      let y, lift;
      if (s < FULL) {
        const up = ease(clamp(s / FULL * 1.3 - u * .3));   // comes in from the left
        y = mix(rest, -H * .1, up); lift = H * .05;
      } else {
        const dn = ease(clamp((s - FULL) / (DOWN - FULL) * 1.3 - (1 - u) * .3));
        y = mix(-H * .1, crest(u), dn); lift = H * mix(.05, .022, dn);
      }
      const x = (u * W).toFixed(1);
      fronts.push(x + ' ' + (y + slosh(u)).toFixed(1));
      backs.push(x + ' ' + (y - lift + chop * Math.sin(u * 9 + t * .7 + 2) * 1.2).toFixed(1));
    }
    const close = `L${W} ${H + 2}L0 ${H + 2}Z`;
    if (!sea) {
      const fill = (red, blue) => turn < 1 ? `color-mix(in srgb, var(${red}) ${turn * 100}%, var(${blue}))` : '';
      front.style.fill = fill('--red-wicscon', '--water');
      back.style.fill = fill('--red-wics', '--bubble-line');
      front.setAttribute('d', 'M' + fronts.join('L') + close);
      back.setAttribute('d', 'M' + backs.join('L') + close);
    }

    // Headline and editions swap while the water covers the screen
    const under = s >= FULL;
    h1.style.visibility = under ? 'hidden' : 'visible';
    airs.forEach(el => { el.style.visibility = h1.style.visibility; });
    deep.style.opacity = clamp(1 - s * 2.6);
    if (!under) bubbles.draw(t, calm.matches);
    read.style.visibility = under ? 'visible' : 'hidden';
    captions.style.opacity = clamp((s - 1.5) / .15);   // wait for the water to clear the words
    intro.style.opacity = clamp(1 - s * 2.6);
    intro.style.visibility = s > .4 ? 'hidden' : 'visible';
    if (!under) tides.style.transform = `translateY(${(Math.sin(t * .9) * .022).toFixed(4)}em) rotate(${(Math.sin(t * .9 + 1) * 1.1).toFixed(3)}deg)`;

    // Buoy and year labels arrive once the water has settled
    const shown = clamp((s - DOWN) / .15);
    ticks.style.opacity = buoy.style.opacity = shown;
    if (shown) {
      EDITIONS.forEach(([y], i) => { const u = berth(y) / W; ticks.children[i * 2].setAttribute('y1', crest(u) + slosh(u)); });
      const slope = (crest(at + .01) + slosh(at + .01) - crest(at - .01) - slosh(at - .01)) / (.02 * W);
      buoy.setAttribute('cx', at * W + slope * 6);
      buoy.setAttribute('cy', crest(at) + slosh(at) - 5);
    }

    const step = Math.round(year) - FIRST;
    if (step !== shownStep) {
      shownStep = step;
      [yearEl.textContent, whenEl.textContent] = EDITIONS[step];
      steps.forEach((p, i) => p.classList.toggle('on', i === step));
      ticks.querySelectorAll('text').forEach((el, i) => el.classList.toggle('on', i === step));
    }
  };

  let onScreen = true, queued = false;
  const frame = now => { queued = false; draw(now); if (onScreen && !calm.matches) queue(); };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; queue(); }).observe(story);
  new ResizeObserver(() => { layout(); queue(); }).observe(stage);
  addEventListener('scroll', queue, { passive: true });
  document.fonts?.ready.then(() => { layout(); queue(); });

  $('.start').addEventListener('click', e => {
    e.preventDefault();
    const from = scrollY, to = story.getBoundingClientRect().top + from + H * 1.95;
    if (calm.matches) return scrollTo(0, to);
    // Slow enough to watch the tide come in and go out; any input from the reader stops it.
    const stop = new AbortController(), t0 = performance.now(), TIME = 2600;
    for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(type, () => stop.abort(), { signal: stop.signal, passive: true });
    const go = now => {
      if (stop.signal.aborted) return;
      const k = clamp((now - t0) / TIME);
      scrollTo(0, mix(from, to, ease(k)));
      k < 1 ? requestAnimationFrame(go) : stop.abort();
    };
    requestAnimationFrame(go);
  });

  /* ---------- the bar at the top: out of the way while the water rises, solid after that ---------- */
  const bar = $('.bar'), menu = $('.menu');
  const place = () => {
    const s = scrollY / innerHeight;
    bar.classList.toggle('away', s > .2 && s < 1.6);
    bar.classList.toggle('solid', s >= 1.6);
  };
  addEventListener('scroll', place, { passive: true });
  place();
  const open = on => { menu.setAttribute('aria-expanded', on); bar.classList.toggle('open', on); };
  menu.addEventListener('click', () => open(menu.getAttribute('aria-expanded') !== 'true'));
  $('nav').addEventListener('click', e => { if (e.target.closest('a')) open(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && bar.classList.contains('open')) { open(false); menu.focus(); } });

  /* ---------- light and dark. The page opens light; the reader's choice is remembered ---------- */
  const root = document.documentElement, theme = $('.theme');
  const dress = () => {
    const dark = root.dataset.theme === 'dark';
    night = dark ? 1 : 0;
    theme.setAttribute('aria-pressed', dark);
    $('meta[name="theme-color"]').content = dark ? '#07071c' : '#f5e6e9';
  };
  dress();
  theme.addEventListener('click', () => {
    const swap = () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.theme = root.dataset.theme; } catch {}
      dress();
      if (onScreen) draw(performance.now());
    };
    if (calm.matches || !document.startViewTransition) return swap();
    document.startViewTransition(swap).ready.catch(() => {});   // skipped when pressed twice quickly
  });

  /* ---------- the date, once there is one ---------- */
  if (START) {
    const day = new Date(START + 'T00:00:00+05:30');
    const text = day.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
    const left = Math.ceil((day - Date.now()) / 864e5);
    $('.date').textContent = text + '.';
    $('.date-big').textContent = text;
    $('.tba').textContent = 'Speakers';
    $('.count').textContent = left > 1 ? `${left} days to go.` : left === 1 ? 'Tomorrow.' : left === 0 ? 'Today.' : 'Thank you for coming.';
    EDITIONS[3][1] = day.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
  }
}
