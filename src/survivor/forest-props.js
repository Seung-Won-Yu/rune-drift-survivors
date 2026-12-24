// Painted scenery cut from this repository's own forest paintings. Placement is
// a pure function of the world cell, so the forest is identical on every visit.
// Scenery never collides, blocks shots or marks an objective.
const ART = {
  ring: [4, 4, 632, 287, 344], boulder: [4, 297, 231, 97, 108], pillar: [241, 297, 113, 156, 54],
  block: [360, 297, 78, 92, 40], stone: [444, 297, 105, 68, 52], rock: [555, 297, 80, 36, 38],
  slab: [4, 459, 77, 35, 38], lantern: [87, 459, 85, 214, 44], flowers: [178, 459, 84, 71, 34]
};
// The lamp glass relative to the foot of its post.
const LAMP = { x: -18, y: -57 };
export const CELL = 330;
export const noise = (x, y) => {
  const t = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return t - Math.floor(t);
};
const cells = new Map();
function cell(gx, gy) {
  const key = `${gx},${gy}`;
  if (cells.has(key)) return cells.get(key);
  const items = [];
  const n = salt => noise(gx * 1.7 + salt * 13.1, gy * 2.3 - salt * 7.7);
  const x = gx * CELL + n(1) * 150, y = gy * CELL + n(2) * 150;
  const put = (kind, dx, dy, flip = n(9) > .5) => items.push({ kind, x: x + dx, y: y + dy, flip });
  // Leave the arrival plaza open; its two lamps are placed by hand below.
  if (Math.hypot(x, y) > 300) {
    const pick = n(3);
    if (pick < .17) { put('lantern', 0, 0, n(4) > .5); put('slab', 34, 6); put('flowers', -36, 10); }
    else if (pick < .34) { put('boulder', 0, 0); put('flowers', 62, 12); }
    else if (pick < .5) { put('pillar', 0, 0); put('block', 58, 14); put('rock', -46, 12); }
    else if (pick < .66) { put('stone', 0, 0); put('rock', 48, 16); }
    else if (pick < .82) { put('flowers', 0, 0); put('flowers', 44, 26, true); }
    else put('slab', 0, 0);
    if (n(5) > .45) put(n(6) > .5 ? 'rock' : 'flowers', 150 + n(7) * 60, 130 + n(8) * 60);
  }
  if (cells.size > 400) cells.clear();
  cells.set(key, items);
  return items;
}
const PLAZA = [
  { kind: 'ring', x: 0, y: 86, flip: false },
  { kind: 'lantern', x: -186, y: -26, flip: true }, { kind: 'lantern', x: 192, y: -34, flip: false },
  { kind: 'pillar', x: -236, y: 4, flip: false }, { kind: 'block', x: 246, y: -6, flip: true },
  { kind: 'flowers', x: 158, y: 92, flip: false }, { kind: 'flowers', x: -168, y: 84, flip: true }
];
/** Scenery touching the view, back to front. */
export function sceneryIn(left, top, right, bottom) {
  const found = PLAZA.filter(p => p.x > left - 200 && p.x < right + 200 && p.y > top - 60 && p.y < bottom + 160);
  for (let gx = Math.floor((left - 260) / CELL); gx <= (right + 60) / CELL; gx++)
    for (let gy = Math.floor((top - 260) / CELL); gy <= (bottom + 120) / CELL; gy++) found.push(...cell(gx, gy));
  return found.sort((a, b) => (a.kind === 'ring' ? -1e9 : a.y) - (b.kind === 'ring' ? -1e9 : b.y));
}
export const lampOf = prop => prop.kind === 'lantern'
  ? { x: prop.x + (prop.flip ? -LAMP.x : LAMP.x), y: prop.y + LAMP.y, foot: prop.y } : null;
/** Each painting on its own sheet, so it can be copied without its neighbours. */
export function cutScenery(atlas) {
  return Object.fromEntries(Object.entries(ART).map(([kind, [x, y, w, h]]) => {
    const sheet = document.createElement('canvas'); sheet.width = w; sheet.height = h;
    sheet.getContext('2d').drawImage(atlas, x, y, w, h, 0, 0, w, h);
    return [kind, sheet];
  }));
}
export function drawScenery(ctx, sheets, prop, stamp) {
  const [, , sw, sh, width] = ART[prop.kind], height = width * sh / sw;
  if (prop.kind !== 'ring' && prop.kind !== 'flowers') {
    ctx.fillStyle = '#050d1259'; ctx.beginPath();
    ctx.ellipse(prop.x, prop.y - 2, width * .56, Math.max(5, width * .13), 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save(); ctx.translate(prop.x, prop.y);
  if (prop.flip) ctx.scale(-1, 1);
  // The post, not the hanging lamp, stands on the marked spot.
  const anchor = prop.kind === 'lantern' ? .74 : .5;
  stamp(ctx, sheets[prop.kind], -width * anchor, -height, width, height);
  ctx.restore();
}
