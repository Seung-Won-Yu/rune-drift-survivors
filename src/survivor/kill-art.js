import { noise } from './forest-props.js';

// A fallen creature breaks into embers: one bright snap, then sparks thrown
// along the blow. Every spark is derived from the remnant itself, so pausing,
// replaying and testing draw the same frame. `share` splits the snap of light
// between bodies that fall together, so a cleared crowd never whites out.
const TONE = [['#ffd9e4', '#f28fa8'], ['#ffd7a1', '#f0824d'], ['#f1f0b4', '#c2ce6a']];
export function drawKillSparks(ctx, remnant, light, reduced, detailed = true, share = 1) {
  if (remnant.boss) return;
  const life = .42, age = remnant.age;
  if (age >= life) return;
  const t = age / life, fade = 1 - t, [core, warm] = TONE[remnant.type] ?? TONE[0];
  const y = remnant.y - remnant.size * .36, large = remnant.size > 90;
  if (age < .16) light.halo(ctx, remnant.x, y, (large ? 92 : 50) * (.7 + t), (large ? 1 : .8 * share) * (1 - age / .16));
  if (reduced) return;
  const out = 1 - (1 - t) ** 3, count = !detailed ? 3 : large ? 14 : 7, aim = remnant.angle;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const n = noise(remnant.x + i * 3.7, remnant.y - i * 1.9), m = noise(remnant.y + i * 5.3, remnant.x + i);
    // With a known blow most sparks follow it; otherwise they open evenly.
    const angle = aim === undefined ? (i + n) / count * Math.PI * 2 : aim + (n - .5) * (i % 3 ? 1.5 : 4.6);
    const reach = (large ? 40 : 24) + m * (large ? 74 : 44);
    const x = remnant.x + Math.cos(angle) * reach * out, py = y + Math.sin(angle) * reach * .72 * out - Math.sin(t * Math.PI) * 12 * m;
    const tail = (6 + m * 9) * fade;
    ctx.globalAlpha = fade; ctx.strokeStyle = i % 3 ? warm : core; ctx.lineWidth = (large ? 3.4 : 2.6) * fade + .6;
    ctx.beginPath(); ctx.moveTo(x, py); ctx.lineTo(x - Math.cos(angle) * tail, py - Math.sin(angle) * tail * .72); ctx.stroke();
  }
}
