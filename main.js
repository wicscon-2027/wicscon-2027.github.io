{
  // Bachelor's degrees in computer and information sciences, NCES Digest 2023, table 325.35.
  // [year, women, all graduates]
  const DATA = [
    [1965, 4, 87], [1966, 13, 89], [1967, 24, 222], [1968, 55, 459],
    [1969, 121, 933], [1970, 199, 1544], [1971, 324, 2388], [1972, 461, 3402],
    [1973, 640, 4304], [1974, 780, 4756], [1975, 953, 5033], [1976, 1118, 5652],
    [1977, 1531, 6407], [1978, 1852, 7201], [1979, 2447, 8719], [1980, 3372, 11154],
    [1981, 4919, 15121], [1982, 7049, 20267], [1983, 8924, 24565], [1984, 12023, 32439],
    [1985, 14384, 39121], [1986, 15129, 42337], [1987, 13805, 39767], [1988, 11237, 34651],
    [1989, 9417, 30560], [1990, 8188, 27347], [1991, 7388, 25159], [1992, 7136, 24821],
    [1993, 6913, 24519], [1994, 6999, 24527], [1995, 7053, 24737], [1996, 6749, 24506],
    [1997, 6895, 25422], [1998, 7457, 27829], [1999, 8263, 30552], [2000, 10603, 37788],
    [2001, 12219, 44142], [2002, 13903, 50365], [2003, 15483, 57433], [2004, 14903, 59488],
    [2005, 11986, 54111], [2006, 9797, 47702], [2007, 7826, 42164], [2008, 6792, 38523],
    [2009, 6779, 37992], [2010, 7179, 39593], [2011, 7589, 43066], [2012, 8610, 47406],
    [2013, 9087, 50961], [2014, 9951, 55271], [2015, 10742, 59586], [2016, 12072, 64402],
    [2017, 13653, 71416], [2018, 15894, 79597], [2019, 18316, 88638], [2020, 20717, 97054],
    [2021, 22957, 104883], [2022, 24542, 108503],
  ];

  const $ = s => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const FIRST = DATA[0][0], LAST = DATA[DATA.length - 1][0], SPAN = LAST - FIRST;
  const share = DATA.map(([, w, all]) => w / all);

  /* ---------- the Figma wave, sampled so it can move ---------- */
  const N = 285; // five points per year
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

  // Smooth curve through every yearly value
  const shareAt = year => {
    const t = clamp(year - FIRST, 0, SPAN), i = Math.min(Math.floor(t), SPAN - 1), f = t - i;
    const p = k => share[clamp(k, 0, SPAN)];
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  };

  const chartCurve = Array.from({ length: N + 1 }, (_, i) => shareAt(FIRST + i / N * SPAN));

  /* ---------- scroll script, in screens scrolled ---------- */
  const FULL = .95, DOWN = 1.75;
  const KEYS = [[2, 1965], [3, 1984], [3.45, 1984], [4.55, 2011], [5, 2011], [5.6, 2022]];
  const yearAt = s => {
    for (let i = 1; i < KEYS.length; i++) {
      const [s0, y0] = KEYS[i - 1], [s1, y1] = KEYS[i];
      if (s < s1) return mix(y0, y1, ease(clamp((s - s0) / (s1 - s0))));
    }
    return LAST;
  };
  const stepAt = s => s < 2.35 ? 0 : s < 3.6 ? 1 : s < 5.1 ? 2 : 3;

  const stage = $('.stage'), story = $('.story'), h1 = $('h1'), tides = $('.tides'), airs = document.querySelectorAll('.bubbles');
  const front = $('.front'), back = $('.back'), trail = $('.trail'), buoy = $('.buoy');
  const half = $('.half'), ticks = $('.ticks'), intro = $('.intro'), read = $('.read');
  const yearEl = $('.year'), shareEl = $('.share'), steps = [...document.querySelectorAll('.steps p')];
  let W, H, tall, scale, base;

  const TICKS = [1965, 1984, 2011, 2022];
  ticks.innerHTML = TICKS.map(y => `<line/><text>${y}</text>`).join('');

  const water = $('.water'), deep = $('.deep-bubbles');
  let ocean = makeOcean(water, N);
  const bubbles = makeBubbles($('.bubbles.behind'), $('.bubbles.infront'), deep);

  const layout = () => {
    W = stage.clientWidth; H = stage.clientHeight;
    tall = matchMedia('(max-width: 720px), (max-aspect-ratio: 4/5)').matches;
    scale = tall ? 1.1 : 1.64;                 // height of 100%, in stage heights
    // where the hero wave meets the left edge: always clear of the headline
    base = Math.min(.7, Math.max(tall ? .47 : .57, (h1.offsetTop + h1.offsetHeight) / H + (ocean ? .12 : .075)));

    const y50 = H * (1 - .5 * scale), g = parseFloat(getComputedStyle(h1).left);
    half.firstChild.setAttribute('x2', W);
    half.firstChild.setAttribute('y1', y50); half.firstChild.setAttribute('y2', y50);
    half.lastChild.setAttribute('x', g); half.lastChild.setAttribute('y', y50 + 26);

    TICKS.forEach((y, i) => {
      const x = (y - FIRST) / SPAN * W, line = ticks.children[i * 2], text = ticks.children[i * 2 + 1];
      const end = i === TICKS.length - 1;
      line.setAttribute('x1', x); line.setAttribute('x2', x);
      line.setAttribute('y1', H * (1 - shareAt(y) * scale)); line.setAttribute('y2', i && !end ? H - 42 : H);
      const tight = W < 640 && y === 2011;   // keep clear of the 2022 label on phones
      text.setAttribute('x', !i ? Math.min(g, 24) : end ? W - 16 : tight ? x + 4 : x);
      text.setAttribute('y', H - 18);
      text.setAttribute('text-anchor', !i ? 'start' : end || tight ? 'end' : 'middle');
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

  let shownYear, shownStep;
  const draw = now => {
    const s = follow(now);
    const t = calm.matches ? 0 : now / 1000;
    const year = yearAt(s), chart = ease(clamp((s - FULL) / (DOWN - FULL)));
    const chop = calm.matches ? 0 : H * .009 * (1 - chart) * (1 + 1.2 * clamp(s * 2));
    const fronts = [], backs = [];

    // WebGL draws the sea until it covers the screen; from there the flat SVG shape takes over as the chart
    if (ocean?.lost) ocean = null;
    const sea = ocean && s < FULL;
    const turn = ease(clamp((s / FULL - .68) / .28));   // blue sea to crimson chart
    water.style.visibility = sea ? 'visible' : 'hidden';
    front.style.visibility = back.style.visibility = sea ? 'hidden' : 'visible';
    if (sea) {
      const opening = openingAt(now, s), tide = Math.max(s / FULL, opening), dt = Math.max(1, now - before);
      const rush = clamp(Math.abs(tide - tideWas) / dt * 1400);     // faster water makes more foam
      churn += (rush - churn) * (1 - Math.exp(-dt / 320));
      tideWas = tide; before = now;
      ocean.draw(t, s / FULL, opening, calm.matches ? 0 : churn, turn);
    }

    if (!sea) for (let i = 0; i <= N; i++) {
      const u = i / N;
      const swell = chop * (Math.sin(u * 7 - t * .9) + .6 * Math.sin(u * 13 + t * .6));
      const rest = H * (base + heroCurve[i] * (tall ? .75 : .9));
      let y, lift;
      if (s < FULL) {
        const up = ease(clamp(s / FULL * 1.3 - u * .3));   // comes in from the left
        y = mix(rest, -H * .1, up); lift = H * .05;
      } else {
        const dn = ease(clamp((s - FULL) / (DOWN - FULL) * 1.3 - (1 - u) * .3));
        y = mix(-H * .1, H * (1 - chartCurve[i] * scale), dn); lift = H * .05 * (1 - dn);
      }
      const x = (u * W).toFixed(1);
      fronts.push(x + ' ' + (y + swell).toFixed(1));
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

    // Headline and chart swap while the water covers the screen
    const under = s >= FULL;
    h1.style.visibility = under ? 'hidden' : 'visible';
    airs.forEach(el => { el.style.visibility = h1.style.visibility; });
    deep.style.opacity = clamp(1 - s * 2.6);
    if (!under) bubbles.draw(t, calm.matches);
    read.style.visibility = half.style.visibility = under ? 'visible' : 'hidden';
    intro.style.opacity = clamp(1 - s * 2.6);
    intro.style.visibility = s > .4 ? 'hidden' : 'visible';
    if (!under) tides.style.transform = `translateY(${(Math.sin(t * .9) * .022).toFixed(4)}em) rotate(${(Math.sin(t * .9 + 1) * 1.1).toFixed(3)}deg)`;

    // Buoy, trail and year labels arrive once the chart has settled
    const shown = clamp((s - DOWN) / .15);
    ticks.style.opacity = trail.style.opacity = buoy.style.opacity = shown;
    if (shown) {
      const end = (year - FIRST) / SPAN, pts = [];
      const at = u => (u * W).toFixed(1) + ' ' + (H * (1 - shareAt(FIRST + u * SPAN) * scale)).toFixed(1);
      for (let i = 0; i / N < end; i++) pts.push((i / N * W).toFixed(1) + ' ' + (H * (1 - chartCurve[i] * scale)).toFixed(1));
      pts.push(at(end));
      trail.setAttribute('d', 'M' + pts.join('L'));
      const [bx, by] = at(end).split(' ');
      buoy.setAttribute('cx', clamp(+bx, 14, W - 14));
      buoy.setAttribute('cy', by - (calm.matches ? 0 : Math.sin(t * 2) * 1.5));
    }

    const y = Math.round(year), step = stepAt(s);
    if (y !== shownYear) {
      shownYear = y; yearEl.textContent = y;
      shareEl.textContent = (share[y - FIRST] * 100).toFixed(1) + '%';
    }
    if (step !== shownStep) { shownStep = step; steps.forEach((p, i) => p.classList.toggle('on', i === step)); }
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

  /* ---------- the two classes, one bubble per 1,000 graduates ---------- */
  const cluster = (id, women, all) => {
    const R = Math.sqrt(all) + .6;
    const svg = $(id);
    svg.setAttribute('viewBox', `${-R} ${-R} ${2 * R} ${2 * R}`);
    svg.innerHTML = Array.from({ length: all }, (_, i) => {
      const r = Math.sqrt(i + .5), a = i * 2.399963;
      return `<circle class="${i < women ? 'w' : 'm'}" cx="${(r * Math.cos(a)).toFixed(2)}" cy="${(r * Math.sin(a)).toFixed(2)}" r=".74"/>`;
    }).join('');
  };
  cluster('#c1984', 12, 32);
  cluster('#c2022', 25, 109);

  $('#rows').innerHTML = DATA.map(([y, w, all]) =>
    `<tr><td>${y}</td><td>${w.toLocaleString('en-US')}</td><td>${all.toLocaleString('en-US')}</td><td>${(w / all * 100).toFixed(1)}%</td></tr>`).join('');
}
