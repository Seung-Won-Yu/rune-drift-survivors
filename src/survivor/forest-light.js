// The run is one night: dusk at departure, deep night in the middle, an ember
// sky while the sovereign stands, and dawn when the run is survived. Lights are
// gathered in a quarter-size map and multiplied over the finished world once.
// Presentation only: the map reads the simulation and never changes it.
const SKY = [
  // [seconds, r, g, b] - what the moon still shows outside every lamp.
  [0, 118, 130, 184], [45, 98, 114, 176], [120, 80, 100, 170], [200, 72, 94, 164], [238, 70, 88, 156],
  [246, 128, 92, 112], [285, 134, 98, 112], [300, 168, 132, 122]
];
const DAWN = [255, 226, 190];
export function nightSky(game, ended = 0) {
  let row = SKY[SKY.length - 1];
  for (let i = 1; i < SKY.length; i++) if (game.time < SKY[i][0]) {
    const a = SKY[i - 1], b = SKY[i], t = Math.max(0, (game.time - a[0]) / (b[0] - a[0]));
    row = a.map((v, k) => v + (b[k] - v) * t); break;
  }
  const tint = game.night?.sky ?? [1, 1, 1];
  const dawn = ['victory', 'survived'].includes(game.outcome) ? Math.min(1, ended / 1.1) : 0;
  return [1, 2, 3].map(k => {
    const moon = Math.min(255, row[k] * tint[k - 1]);
    return Math.round(moon + (DAWN[k - 1] - moon) * dawn);
  });
}
const REDUCTION = 4;
function lamp(tone, core = .34) {
  const size = 128, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'), light = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, alpha] of [[0, 1], [core, .82], [.62, .34], [.84, .08], [1, 0]]) light.addColorStop(at, `rgba(${tone},${alpha})`);
  ctx.fillStyle = light; ctx.fillRect(0, 0, size, size);
  return canvas;
}
export function createForestLight() {
  const map = document.createElement('canvas'), ctx = map.getContext('2d', { alpha: false });
  const tones = {
    lantern: lamp('255,214,150'), fire: lamp('255,158,84', .2), blade: lamp('255,226,164', .2),
    rune: lamp('150,236,214', .2), loot: lamp('96,176,214', .1), blood: lamp('255,104,78', .2), moss: lamp('176,232,180', .2)
  };
  // Post-map halo for things that burn, so they stay brighter than what they light.
  const halo = lamp('255,176,92', .08), coolHalo = lamp('130,222,226', .08);
  let width = 0, height = 0;
  return {
    begin(w, h, sky) {
      if (w !== width || h !== height) {
        width = w; height = h; map.width = Math.ceil(w / REDUCTION); map.height = Math.ceil(h / REDUCTION);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.fillStyle = `rgb(${sky})`; ctx.fillRect(0, 0, map.width, map.height);
    },
    // Use the same camera as the world so a light never slides off its source.
    camera(x, y, scale, px, py) {
      ctx.setTransform(scale / REDUCTION, 0, 0, scale / REDUCTION, (x - px * scale) / REDUCTION, (y - py * scale) / REDUCTION);
      ctx.globalCompositeOperation = 'lighter';
    },
    add(tone, x, y, radius, strength = 1) {
      ctx.globalAlpha = Math.max(0, Math.min(1, strength));
      ctx.drawImage(tones[tone], x - radius, y - radius, radius * 2, radius * 2);
    },
    // Laid over the finished picture in screen space, outside the camera.
    apply(target, density) {
      target.save(); target.setTransform(density, 0, 0, density, 0, 0); target.globalCompositeOperation = 'multiply'; target.globalAlpha = 1;
      // The map is already soft; the costlier filter took 10ms a frame on a large screen.
      target.imageSmoothingQuality = 'low';
      target.drawImage(map, 0, 0, map.width, map.height, 0, 0, map.width * REDUCTION, map.height * REDUCTION);
      target.restore();
    },
    halo(target, x, y, radius, strength, cool = false) {
      target.globalAlpha = Math.max(0, Math.min(1, strength));
      target.imageSmoothingQuality = 'low';
      target.drawImage(cool ? coolHalo : halo, x - radius, y - radius, radius * 2, radius * 2);
    }
  };
}
