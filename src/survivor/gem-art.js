import { noise } from './forest-props.js';

// Experience reads as a lit crystal on the night floor: a baked gem on the
// ground, a halo above it, and a streak once it starts flying to the player.
function crystal(size, tone) {
  const canvas = document.createElement('canvas'), density = 4;
  canvas.width = canvas.height = (size * 2 + 6) * density;
  const ctx = canvas.getContext('2d'); ctx.scale(density, density); ctx.translate(size + 3, size + 3);
  const w = size * .74, top = -size, bottom = size, waist = -size * .24;
  const face = (points, color) => { ctx.fillStyle = color; ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); };
  ctx.lineJoin = 'round'; ctx.strokeStyle = '#0c2836'; ctx.lineWidth = 2.6; ctx.beginPath();
  ctx.moveTo(0, top); ctx.lineTo(w, waist); ctx.lineTo(0, bottom); ctx.lineTo(-w, waist); ctx.closePath(); ctx.stroke();
  face([[0, top], [w, waist], [0, waist + size * .16]], tone[1]);
  face([[0, top], [-w, waist], [0, waist + size * .16]], tone[0]);
  face([[-w, waist], [0, waist + size * .16], [0, bottom]], tone[1]);
  face([[w, waist], [0, waist + size * .16], [0, bottom]], tone[2]);
  face([[-w * .2, top + size * .34], [-w * .56, waist - size * .02], [-w * .28, waist + size * .04]], '#ffffff');
  return { canvas, reach: size + 3 };
}
export function createGems(stamp) {
  const small = crystal(7, ['#d6fbff', '#7fdcf2', '#3f9fc6']), large = crystal(11, ['#f4ffff', '#a5edff', '#54a8e6']);
  const pick = gem => gem.value >= 8 ? large : small;
  const height = (gem, reduced) => {
    if (reduced) return 5;
    // A dropped crystal hops out of the fallen enemy, then rests and breathes.
    const hop = gem.age < .34 ? Math.sin(gem.age / .34 * Math.PI) * 20 : 0;
    return 5 + hop + Math.sin(gem.age * 3) * 1.6;
  };
  return {
    draw(ctx, gem, reduced) {
      const art = pick(gem), grow = reduced ? 1 : Math.min(1, .35 + gem.age * 3.6), reach = art.reach * grow, y = gem.y - height(gem, reduced);
      ctx.fillStyle = '#04101680'; ctx.beginPath(); ctx.ellipse(gem.x, gem.y + 4, art.reach * .62, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      // While it grows out of a fallen enemy its size changes every frame.
      if (grow < 1) { ctx.imageSmoothingQuality = 'low'; ctx.drawImage(art.canvas, gem.x - reach, y - reach, reach * 2, reach * 2); }
      else stamp(ctx, art.canvas, gem.x - reach, y - reach, reach * 2, reach * 2);
    },
    glow(ctx, gem, player, light, reduced) {
      const y = gem.y - height(gem, reduced), flying = gem.attracted || gem.recalled;
      light.halo(ctx, gem.x, y, gem.value >= 8 ? 30 : 19, gem.age < .3 ? .95 : .5, true);
      if (!flying || reduced) return;
      const dx = gem.x - player.x, dy = gem.y - player.y, d = Math.hypot(dx, dy) || 1, reach = Math.min(46, 16 + d * .3);
      ctx.globalAlpha = .75; ctx.strokeStyle = '#8fe6ff'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(gem.x, y); ctx.lineTo(gem.x + dx / d * reach, y + dy / d * reach); ctx.stroke();
    }
  };
}
// The moment experience lands: a small lift of light at the companion's feet.
export function drawPickup(ctx, game, light, reduced) {
  const age = game.time - (game.pickup?.at ?? -10), life = .3;
  if (age < 0 || age >= life) return;
  const p = game.player, t = age / life;
  light.halo(ctx, p.x, p.y - 22, 46 + t * 16, .5 * (1 - t), true);
  if (reduced) return;
  ctx.fillStyle = '#c9f6ff';
  for (let i = 0; i < 4; i++) {
    const side = noise(i + 1, game.pickup.at) * 44 - 22, rise = 10 + t * (34 + i * 7), size = 2.4 * (1 - t);
    ctx.globalAlpha = 1 - t; ctx.beginPath(); ctx.ellipse(p.x + side, p.y - rise, size * .6, size * 1.6, 0, 0, Math.PI * 2); ctx.fill();
  }
}
