// The colour of a soap film, worked out from its thickness and nothing else.
//
// Light reflects from the front and from the back of the film. The two reflections are half a wave apart to begin with, plus the extra way through the
// film, so each wavelength is strengthened or cancelled by a different amount: R(l) for a slab of soapy water in air (Airy's formula). That
// spectrum, lit by daylight (CIE D65) and seen by the standard eye (CIE 1931), is the colour. Everything on the page takes its colour from TABLE.

// CIE standard illuminant D65, 380 to 780 nm in steps of 10
const D65 = [
  49.98, 54.65, 82.75, 91.49, 93.43, 86.68, 104.86, 117.01, 117.81, 114.86, 115.92, 108.81, 109.35, 107.8, 104.79, 107.69, 104.41, 104.05,
  100, 96.33, 95.79, 88.69, 90.01, 89.6, 87.7, 83.29, 83.7, 80.03, 80.21, 82.28, 78.28, 69.72, 71.61, 74.35, 61.6, 69.89, 75.09, 63.59, 46.42,
  66.81, 63.38,
];
// The standard observer as sums of lopsided bells: Wyman, Sloan and Shirley, JCGT 2 (2), 2013
const bell = (l, m, a, b) => Math.exp(-0.5 * ((l - m) / (l < m ? a : b)) ** 2),
  eye = (l) => [
    1.056 * bell(l, 599.8, 37.9, 31) + 0.362 * bell(l, 442, 16, 26.7) - 0.065 * bell(l, 501.1, 20.4, 26.2),
    0.821 * bell(l, 568.8, 46.9, 40.5) + 0.286 * bell(l, 530.9, 16.3, 31.1),
    1.217 * bell(l, 437, 11.8, 36) + 0.681 * bell(l, 459, 26, 13.8),
  ];
// refractive index of water at 20 C with its dispersion (Cauchy fit), raised a touch for the soap in it
export const index = (l) => 1.3265 + 3080 / (l * l);

// share of light of wavelength l (nm) sent back by a film h nm thick, seen straight on; path: cosine of the angle inside the film
export function reflect(l, h, path = 1) {
  const n = index(l),
    r = ((n - 1) / (n + 1)) ** 2,
    s = Math.sin((2 * Math.PI * n * h * path) / l) ** 2;
  return (4 * r * s) / ((1 - r) ** 2 + 4 * r * s);
}

const STEP = 2,
  RAYS = [];
{
  let white = 0;
  for (let l = 380; l <= 780; l += STEP) {
    const k = (l - 380) / 10,
      i = Math.min(39, k | 0),
      d = D65[i] + (D65[i + 1] - D65[i]) * (k - i),
      e = eye(l).map((v) => v * d);
    white += e[1];
    RAYS.push([l, ...e]);
  }
  for (const r of RAYS) for (let i = 1; i < 4; i++) r[i] /= white;
}
// X, Y, Z of a film, where a perfect mirror has Y = 1
export function xyz(h, path = 1) {
  let X = 0,
    Y = 0,
    Z = 0;
  for (const [l, x, y, z] of RAYS) {
    const R = reflect(l, h, path);
    X += R * x;
    Y += R * y;
    Z += R * z;
  }
  return [X, Y, Z];
}
const linear = ([X, Y, Z]) => [
  3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z,
  -0.969266 * X + 1.8760108 * Y + 0.041556 * Z,
  0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z,
];
// linear screen colour. A few films are purer than a screen can show; those are mixed with grey of the same brightness until they fit
export function rgb(h, path = 1) {
  const c = xyz(h, path),
    y = c[1],
    v = linear(c),
    low = Math.min(...v);
  if (low >= 0) return v;
  const k = y / (y - low);
  return v.map((q) => Math.max(0, y + (q - y) * k));
}

// how thick a film the table covers, in nm, and in how many steps
export const DEEP = 2048,
  SIZE = 1024;
// The brightest film, about 103 nm, sends back 7.6% of the light. The page is a dark room with one big lamp, so that is shown as nearly white
export const GAIN = 11.5;
export function table() {
  const t = new Float32Array(SIZE * 4);
  for (let i = 0; i < SIZE; i++) {
    const c = rgb(((i + 0.5) * DEEP) / SIZE);
    for (let k = 0; k < 3; k++) t[i * 4 + k] = c[k] * GAIN;
    t[i * 4 + 3] = 1;
  }
  return t;
}
