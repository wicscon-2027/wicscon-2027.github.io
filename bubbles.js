// Realistic bubbles: each sprite is shaded per pixel as a thin glassy sphere
// (edge reflection, soap-film colour, a window highlight and its inverted twin).
window.makeBubbles = (behind, infront, deep) => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const lerp = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const PINK = [245, 230, 233], RED = [195, 18, 46], NAVY = [0, 0, 77], SKY = [69, 155, 235], WHITE = [255, 255, 255];

  const sprite = (film, seed, under) => {
    const S = 192, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), img = g.createImageData(S, S);
    // A soft-edged window, seen in a curved mirror
    const pane = (x, y, cx, cy, turn, w, h) => {
      const a = Math.atan2(y - cy, x - cx) - turn, r = Math.hypot(x - cx, y - cy);
      const da = Math.atan2(Math.sin(a), Math.cos(a));
      return smooth(w, w * .72, Math.abs(da)) * smooth(h, h * .5, Math.abs(r - .72));
    };
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = (i + .5) / S * 2.04 - 1.02, y = (j + .5) / S * 2.04 - 1.02, r = Math.hypot(x, y);
      if (r > 1.01) continue;
      const nz = Math.sqrt(Math.max(0, 1 - r * r)), rim = Math.pow(1 - nz, 1.75);
      // Film thickness drains downward and swirls, so colour bands bend round the edge
      const f = (y * 1.1 + r * r * 2.2 + .35 * Math.sin(x * 3.1 + seed) + .22 * Math.sin(y * 5.3 - x * 2.2 + seed * 2)) * 1.15 + seed;
      const k = (f % film.length + film.length) % film.length, n = Math.floor(k);
      let col = lerp(film[n], film[(n + 1) % film.length], smooth(0, 1, k - n));
      let a = (under ? .1 : .15) + .85 * rim;
      a *= .72 + .28 * smooth(-.9, .7, y * .8 + x * .3);           // light from the upper left thins that edge
      const shine = Math.max(
        pane(x, y, 0, 0, -2.36, .62, .17),                         // the window, upper left
        .5 * pane(x, y, 0, 0, .78, .42, .1),                       // its reflection off the far wall
        .95 * smooth(.1, .02, Math.hypot(x + .3, y + .36)),        // a hard little glint
        .55 * smooth(.985, .955, r) * smooth(.9, .945, r) * smooth(-.2, .9, -(x + y) * .7));
      col = lerp(col, WHITE, shine); a = Math.max(a, shine * .94);
      a *= smooth(1.0, .972, r);
      img.data.set([col[0], col[1], col[2], a * 255], (j * S + i) * 4);
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL();
  };

  const rose = lerp(RED, PINK, .25), violet = lerp(NAVY, RED, .38), pale = lerp(SKY, WHITE, .2);
  const SPRITES = [sprite([SKY, violet, rose, pale], .4), sprite([rose, SKY, RED, pale], 1.7), sprite([violet, SKY, pale, rose], 2.9)];
  const UNDER = sprite([PINK, pale, rose, PINK], 1.1, true);
  const burst = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); g.translate(64, 64); g.lineCap = 'round';
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * 6.283 + Math.sin(i * 7) * .2, r = 46 + Math.sin(i * 13) * 7;
      g.strokeStyle = g.fillStyle = i % 3 ? '#459beb' : '#c3122e'; g.globalAlpha = .8;
      g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 1.6 + (i % 3) * .8, 0, 7); g.fill();
      g.globalAlpha = .35; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 54, a, a + .3); g.stroke();
    }
    return c.toDataURL();
  })();

  // x across the word "tides" (0..1), size in headline ems, where it pops (0 = top of the word, 1 = its foot), seconds to rise
  const AIR = [
    [-.13, .20, .30, 9.5], [-.05, .09, .75, 7.4], [.04, .06, -.05, 6.6], [.10, .13, 1.15, 8.2], [.21, .05, -.12, 6.1], [.30, .08, .95, 7.0],
    [.38, .16, -.16, 9.0], [.47, .05, .55, 6.3], [.55, .10, 1.2, 7.7], [.62, .06, -.10, 6.8], [.71, .12, .9, 8.0], [.79, .05, .1, 6.0],
    [.88, .09, -.14, 7.2], [.97, .27, .62, 10.5], [1.05, .07, .05, 6.7], [1.10, .14, -.02, 8.6], [1.00, .05, 1.05, 6.2], [.02, .05, 1.1, 6.4]
  ];
  // x across the stage, size in px, seconds
  const SEA = Array.from({ length: 13 }, (_, i) => [.5 + ((i * .618) % 1) * .46, 7 + (i * 7 % 15), 5.5 + (i * 3 % 5)]);

  const add = (parent, src) => { const el = new Image(); el.src = src; el.alt = ''; el.decoding = 'async'; parent.append(el); return el; };
  const air = AIR.map(([x, size, pop, life], i) => {
    const parent = size > .11 || i % 2 ? infront : behind;
    return { x, size, pop, life, seed: i * 2.399, el: add(parent, SPRITES[i % 3]), ring: add(parent, burst) };
  });
  const sea = SEA.map(([x, size, life], i) => ({ x, size, life, seed: i * 1.9, el: add(deep, UNDER) }));

  let word, em, H, W, waterAt;
  return {
    // word: rect of "tides" within the stage; waterAt(u): resting surface in px
    layout(o) {
      ({ word, em, H, W, waterAt } = o);
      for (const b of air) {
        b.px = Math.max(9, b.size * em * 1.5);
        b.el.style.width = b.el.style.height = b.ring.style.width = b.ring.style.height = b.px + 'px';
        b.left = clamp(word.x + b.x * word.w, b.px * .6, W - b.px * .7);
      }
      for (const b of sea) b.el.style.width = b.el.style.height = b.size + 'px';
    },
    draw(t, still) {
      for (const b of air) {
        const k = still ? .62 + .3 * ((b.seed * .37) % 1) : (t / b.life + b.seed * .618) % 1, LAST = .965;
        const from = waterAt(b.left / W) + b.px, to = word.y + word.h * b.pop;
        const p = clamp(k / LAST), y = from + (to - from) * (p * (1.4 - .4 * p));
        const s = t * 1.7 + b.seed * 3, sway = Math.sin(s * .8) * .5 + Math.sin(s * 1.43) * .22;
        const wob = Math.sin(s * 3.6) * .045 * Math.exp(-p * 1.2) + Math.sin(s * 2.1) * .014;   // jelly wobble, settling as it rises
        const grow = .72 + .28 * p, popped = k > LAST;
        const x = b.left + sway * b.px * .55 - b.px / 2;
        b.el.style.transform = `translate3d(${x.toFixed(2)}px,${(y - b.px / 2).toFixed(2)}px,0) rotate(${(sway * 9).toFixed(2)}deg) scale(${(grow * (1 + wob)).toFixed(4)},${(grow * (1 - wob)).toFixed(4)})`;
        b.el.style.opacity = popped ? 0 : 1;
        const q = clamp((k - LAST) / (1 - LAST));
        b.ring.style.opacity = popped ? (1 - q).toFixed(3) : 0;
        if (popped) b.ring.style.transform = `translate3d(${x.toFixed(2)}px,${(y - b.px / 2).toFixed(2)}px,0) scale(${(.95 + q * .5).toFixed(3)})`;
      }
      for (const b of sea) {
        const k = still ? (b.seed * .37) % 1 : (t / b.life + b.seed * .618) % 1;
        const u = b.x + Math.sin(t * 1.3 + b.seed) * .004, top = waterAt(u) + H * .05;
        const bed = W < 640 ? H * .73 : H * 1.02;                  // on phones, start above the intro text
        b.el.style.transform = `translate3d(${(u * W).toFixed(2)}px,${(bed + (top - bed) * k).toFixed(2)}px,0) scale(${(.6 + .4 * k).toFixed(3)})`;
        b.el.style.opacity = (smooth(0, .15, k) * smooth(1, .86, k) * .8).toFixed(3);
      }
    }
  };
};
