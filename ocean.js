// The opening sea: four translucent swells drawn back to front in WebGL.
// Returns null when WebGL is missing, and the page falls back to its SVG wave.
window.makeOcean = (canvas, columns) => {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;

  const shared = `
    precision highp float;
    uniform vec2 size;      // stage in px
    uniform float time, layer, churn, flatten, night;
    varying float X, D, crest;
  `;
  const vert = shared + `
    attribute vec2 at;      // 0..1 across, 1 = above the surface, 0 = sea bed
    attribute float rest;   // resting surface from the Figma curve, in stage heights
    uniform vec2 cover;     // how far the tide has come in: by scroll, by the opening
    float ez(float t) { t = clamp(t, 0., 1.); return t * t * (3. - 2. * t); }
    // Peaked crests and long flat troughs, like open water
    float swell(float k, float w, float p) { return exp(sin(X * k - time * w + p) - 1.) * 1.58 - .73; }
    void main() {
      float u = at.x, far = 3. - layer;
      X = u * size.x / size.y;
      float up = ez(cover.x * (1. + far * .07) * 1.3 - u * .3);
      float opening = ez(cover.y * (1. + far * .07) * 1.3 - (1. - u) * .3);
      float p = layer * 2.4, slow = 1. - far * .14;
      float wave = .55 * swell(4.6 + layer * .9, .95 * slow, p) + .3 * swell(9.7 - layer * .6, 1.35 * slow, p * 1.7) + .15 * swell(17., 2.1 * slow, p * 2.3);
      crest = wave;
      // the opening leaves the crests in view along the top; scrolling takes them right off it
      float y = mix(mix(rest - far * .026, .135 - far * .036, opening), -.2, up) - wave * (.038 + .01 * churn);
      float top = y - .05;
      float Y = mix(layer > 2.5 ? 1.02 : min(1.02, y + .3), top, at.y);   // far swells only need the strip the next one leaves showing
      D = Y - y;
      gl_Position = vec4(u * 2. - 1., 1. - Y * 2., 0., 1.);
    }`;
  const frag = shared + `
    const vec3 PINK = vec3(.961, .902, .914), SKY = vec3(.18, .627, .867), SEA = vec3(.0902, .3137, .5843), CRIMSON = vec3(.537, .071, .145), NAVY = vec3(0., 0., .302);
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .29 + noise(p * 4.3 + 3.) * .16; }
    void main() {
      float px = 1. / size.y;
      if (D > .5) {                                   // open deep water: no surface detail to work out
        gl_FragColor = vec4(mix(mix(SEA, NAVY, .62), CRIMSON, flatten), 1.);
        return;
      }
      float drift = X - time * (.03 + layer * .012) + layer * 5.;
      float n = fbm(vec2(drift * 17., D * 34. + time * .22));
      float d = D + (n - .5) * .009 * (1. + churn);
      float alpha = smoothstep(-px, px, d);
      if (alpha <= 0.) discard;

      // Far water is pale and hazy, near water is deep blue; every swell sinks to navy
      // By night the haze is dark blue instead, and the light on the water is moonlight
      vec3 dusk = vec3(.027, .027, .11), haze = mix(mix(NAVY, PINK, .66), mix(dusk, SEA, .62), night);
      vec3 air = mix(PINK, dusk, night), glow = mix(PINK, vec3(.62, .8, .97), night), bright = mix(SKY, vec3(.11, .42, .72), night);
      vec3 body = layer < .5 ? mix(haze, air, .38) : layer < 1.5 ? mix(haze, bright, .36) : layer < 2.5 ? mix(bright, haze, .14) : mix(SEA, mix(SEA, NAVY, .35), night);
      vec3 deep = layer < 2.5 ? mix(body, mix(SEA, NAVY, .3), .7) : mix(SEA, NAVY, .62);
      float peak = clamp(crest * .75 + .42, 0., 1.);
      vec3 lit = mix(body, glow, (layer < 2.5 ? .5 : .34) * (1. - .45 * night));
      // Light comes through the thin top of a wave and dies out below it, in broad soft patches
      float patches = fbm(vec2(drift * 3.2, D * 10. - time * .06));
      vec3 c = mix(body, lit, (.2 + .8 * peak) * (1. - smoothstep(0., .03 + .07 * peak, d)));
      c = mix(c, deep, smoothstep(.0, .36, d + (patches - .5) * .16));

      // Sunlight catching short ripples on the face of the swell
      float ripple = noise(vec2(drift * 24., D * 150. - crest * 7. + time * .55));
      float where = smoothstep(.42, .74, noise(vec2(drift * 3.6 + 9., D * 13. + time * .16)));
      c = mix(c, mix(glow, body, .15), smoothstep(.66, .86, ripple) * where * exp(-max(d, 0.) * 9.) * .4);

      // Foam: a solid lip at the crest that breaks into lace behind it
      float band = .007 + .034 * peak * peak + .04 * churn, q = max(d, 0.) / band;
      float foam = smoothstep(q * .34 + .16, q * .34 + .4, n) * exp(-q * .4);
      float web = 1. - abs(2. * fbm(vec2(drift * 30., D * 62. + time * .1)) - 1.);
      foam = max(foam, smoothstep(.86, .97, web) * exp(-q * .62) * smoothstep(.42, .66, patches + .3 * churn + .22 * (peak - .5)) * .85);
      c = mix(c, mix(PINK, vec3(1.), .6), foam * (.62 + .11 * layer) * (1. - flatten));

      c = mix(c, CRIMSON, flatten);   // the blue sea turns into the crimson chart as it covers the screen
      gl_FragColor = vec4(c, 1.) * alpha;
    }`;

  const compile = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, vert), fs = compile(gl.FRAGMENT_SHADER, frag);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const u = Object.fromEntries(['size', 'time', 'layer', 'churn', 'flatten', 'night', 'cover'].map(n => [n, gl.getUniformLocation(prog, n)]));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const at = gl.getAttribLocation(prog, 'at'), restAt = gl.getAttribLocation(prog, 'rest');
  gl.enableVertexAttribArray(at); gl.enableVertexAttribArray(restAt);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 12, 0);
  gl.vertexAttribPointer(restAt, 1, gl.FLOAT, false, 12, 8);

  const ocean = {
    lost: false,
    resize(W, H, rest) {
      const ratio = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1.7e6 / (W * H)));
      canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.size, W, H);
      const data = new Float32Array((columns + 1) * 6);
      for (let i = 0; i <= columns; i++) data.set([i / columns, 1, rest[i], i / columns, 0, rest[i]], i * 6);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    },
    draw(t, scrolled, opening, churn, flatten, night) {
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(u.time, t); gl.uniform2f(u.cover, scrolled, opening);
      gl.uniform1f(u.churn, churn); gl.uniform1f(u.flatten, flatten); gl.uniform1f(u.night, night);
      for (let i = 0; i < 4; i++) { gl.uniform1f(u.layer, i); gl.drawArrays(gl.TRIANGLE_STRIP, 0, (columns + 1) * 2); }
    }
  };
  canvas.addEventListener('webglcontextlost', () => { ocean.lost = true; });
  return ocean;
};
