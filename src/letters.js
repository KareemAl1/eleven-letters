// The shared skeleton. Every letter is worked out for the box it gets, so a squeezed letter keeps its weight, as a drawn narrow one would.
// Points are in box units (0,0 top left to w,h). Each letter is a list of outlines; the first is the body, the others are holes.
export function weight(w, h) {
  const stem = Math.min(0.31 * w, 0.25 * h);
  return { stem, bar: Math.min(stem * 0.9, 0.19 * h) };
}
const arc = (cx, cy, rx, ry, a, b, n = 18) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = a + ((b - a) * i) / n;
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
  });
export const shapes = {
  A(w, h) {
    const { stem, bar } = weight(w, h),
      top = Math.min(0.46 * w, stem * 1.5),
      xa = (w - top) / 2,
      foot = Math.min(stem * 1.02, 0.34 * w),
      low = h * 0.83,
      high = low - bar * 0.82,
      left = (y) => xa * (1 - y / h),
      peak = Math.max(h * 0.16, h * (1 - (w / 2 - foot) / xa));
    return [
      [
        [xa, 0],
        [w - xa, 0],
        [w, h],
        [w - foot, h],
        [w - left(low) - foot, low],
        [left(low) + foot, low],
        [foot, h],
        [0, h],
      ],
      [
        [w / 2, peak],
        [w - left(high) - foot, high],
        [left(high) + foot, high],
      ],
    ];
  },
  E(w, h) {
    const { stem, bar } = weight(w, h),
      m = (h - bar) / 2;
    return [
      [
        [0, 0],
        [w, 0],
        [w, bar],
        [stem, bar],
        [stem, m],
        [w * 0.92, m],
        [w * 0.92, m + bar],
        [stem, m + bar],
        [stem, h - bar],
        [w, h - bar],
        [w, h],
        [0, h],
      ],
    ];
  },
  L(w, h) {
    const { stem, bar } = weight(w, h);
    return [
      [
        [0, 0],
        [stem, 0],
        [stem, h - bar],
        [w, h - bar],
        [w, h],
        [0, h],
      ],
    ];
  },
  M(w, h) {
    const stem = weight(w, h).stem * 0.93,
      dip = h * 0.44,
      slope = dip / (w / 2 - stem * 1.08),
      thick = Math.min(h * 0.4, stem * 0.62 * Math.hypot(1, slope)),
      tip = dip + thick,
      arm = Math.max(h * 0.2, tip - slope * (w / 2 - stem));
    return [
      [
        [0, 0],
        [stem * 1.08, 0],
        [w / 2, dip],
        [w - stem * 1.08, 0],
        [w, 0],
        [w, h],
        [w - stem, h],
        [w - stem, arm],
        [w / 2, tip],
        [stem, arm],
        [stem, h],
        [0, h],
      ],
    ];
  },
  N(w, h) {
    const { stem } = weight(w, h);
    return [
      [
        [0, 0],
        [stem * 1.02, 0],
        [w - stem, h * 0.6],
        [w - stem, 0],
        [w, 0],
        [w, h],
        [w - stem * 1.02, h],
        [stem, h * 0.4],
        [stem, h],
        [0, h],
      ],
    ];
  },
  R(w, h) {
    const { stem, bar } = weight(w, h),
      waist = h * 0.6,
      rx = Math.min(w * 0.56, waist / 2),
      ry = waist / 2,
      ix = Math.max(rx - stem, rx * 0.3),
      iy = ry - bar;
    return [
      [[0, 0], [w - rx, 0], ...arc(w - rx, ry, rx, ry, -Math.PI / 2, Math.PI * 0.4), [w, h], [w - stem * 1.12, h], [w * 0.55, waist], [stem, waist], [stem, h], [0, h]],
      [[stem, bar], [w - rx, bar], ...arc(w - rx, ry, ix, iy, -Math.PI / 2, Math.PI / 2), [stem, waist - bar]],
    ];
  },
  // the M upside down
  W: (w, h) => shapes.M(w, h).map((o) => o.map(([x, y]) => [w - x, h - y])),
};
export function trace(ctx, outlines, dx = 0, dy = 0) {
  for (const o of outlines) {
    ctx.moveTo(o[0][0] + dx, o[0][1] + dy);
    for (let i = 1; i < o.length; i++) ctx.lineTo(o[i][0] + dx, o[i][1] + dy);
    ctx.closePath();
  }
}
export const fill = (ctx, outlines, colour, dx = 0, dy = 0) => {
  ctx.beginPath();
  trace(ctx, outlines, dx, dy);
  ctx.fillStyle = colour;
  ctx.fill('evenodd');
};
// how far a letter's one hard shadow falls
export const fall = (w, h) => Math.min(w * 0.11, h * 0.075);
export function inside(outlines, x, y) {
  let hit = false;
  for (const o of outlines)
    for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
      const [xi, yi] = o[i],
        [xj, yj] = o[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
  return hit;
}
