// What matters but is not on screen: a small token at the edge, pointing there.
import { nearestRecovery } from './field.js';

export const WAYS = {
  sovereign: { color: '#ff9a7c' },
  champion: { color: '#f3bd68' },
  altar: { color: '#93e2be', far: true },
  chest: { color: '#eaaefc', far: true },
  fruit: { color: '#ffd29a' },
  wisp: { color: '#ffe08a' }
};
export function destinations(game) {
  const list = [], p = game.player;
  for (const enemy of game.enemies) {
    if (enemy.hp <= 0) continue;
    if (enemy.boss) list.push({ kind: 'sovereign', x: enemy.x, y: enemy.y - 40 });
    else if (enemy.elite) list.push({ kind: 'champion', x: enemy.x, y: enemy.y - 20 });
    else if (enemy.wisp) list.push({ kind: 'wisp', x: enemy.x, y: enemy.y - 20 });
  }
  for (const event of game.encounters) if (['available', 'active'].includes(event.state)) list.push({ kind: event.kind, x: event.x, y: event.y - 16 });
  const fruit = p.hp / p.maxHp < .6 ? nearestRecovery(game) : null;
  if (fruit) list.push({ kind: 'fruit', x: fruit.x, y: fruit.y - 12 });
  return list.map(way => ({ ...way, distance: Math.hypot(way.x - p.x, way.y - p.y) }));
}
// Tokens ride a frame that stays clear of the health, messages and thumbs.
export function wayFrame(width, height) {
  if (height <= 570 && width > height) return { left: 150, right: width - 150, top: 104, bottom: height - 34 };
  if (width <= 680) return { left: 30, right: width - 30, top: Math.max(168, height * .29), bottom: height * .73 };
  return { left: 44, right: width - 44, top: 112, bottom: height - 118 };
}
export function edgeWays(game, { width, height, scale }) {
  const p = game.player, cx = width / 2, cy = height * .53, frame = wayFrame(width, height), placed = [];
  for (const way of destinations(game).sort((a, b) => a.distance - b.distance)) {
    const dx = (way.x - p.x) * scale, dy = (way.y - p.y) * scale;
    if (Math.abs(dx) < cx - 18 && cy + dy > 18 && cy + dy < height - 18) continue;
    const t = Math.min(
      dx > 0 ? (frame.right - cx) / dx : dx < 0 ? (frame.left - cx) / dx : Infinity,
      dy > 0 ? (frame.bottom - cy) / dy : dy < 0 ? (frame.top - cy) / dy : Infinity
    );
    const spot = { kind: way.kind, angle: Math.atan2(dy, dx), distance: way.distance, x: cx + dx * t, y: cy + dy * t };
    // Tokens for one direction line up along the side they share, nearest first.
    const axis = Math.abs(spot.x - frame.left) < 1 || Math.abs(spot.x - frame.right) < 1 ? 'y' : 'x', home = spot[axis];
    const inward = home < (axis === 'y' ? cy : cx) ? 1 : -1;
    for (let step = 0; step < 4 && placed.some(other => Math.hypot(other.x - spot.x, other.y - spot.y) < 46); step++) spot[axis] = home + inward * 50 * (step + 1);
    placed.push(spot);
    if (placed.length === 4) break;
  }
  return placed;
}
const GLYPHS = {
  sovereign(ink) { ink.moveTo(-7, 5); ink.lineTo(-8, -4); ink.lineTo(-3.4, 0); ink.lineTo(0, -7); ink.lineTo(3.4, 0); ink.lineTo(8, -4); ink.lineTo(7, 5); ink.closePath(); },
  champion(ink) { ink.moveTo(-7.5, -6); ink.quadraticCurveTo(-7, 0, -3, .5); ink.lineTo(0, 7); ink.lineTo(3, .5); ink.quadraticCurveTo(7, 0, 7.5, -6); ink.quadraticCurveTo(3, -4, 0, -3); ink.quadraticCurveTo(-3, -4, -7.5, -6); ink.closePath(); },
  altar(ink) { ink.moveTo(0, -8); ink.lineTo(5, 0); ink.lineTo(0, 8); ink.lineTo(-5, 0); ink.closePath(); },
  chest(ink) { ink.moveTo(-7, 5); ink.lineTo(-7, -2); ink.quadraticCurveTo(-6.5, -6, 0, -6); ink.quadraticCurveTo(6.5, -6, 7, -2); ink.lineTo(7, 5); ink.closePath(); },
  fruit(ink) { ink.rect(-2, -6.5, 4, 13); ink.rect(-6.5, -2, 13, 4); },
  wisp(ink) { ink.moveTo(-8, 0); ink.quadraticCurveTo(-7, -8, 0, -8); ink.quadraticCurveTo(7, -8, 8, 0); ink.closePath(); ink.rect(-2.5, 1.5, 5, 6); }
};
export function drawWays(ink, game, view, font, still) {
  for (const way of edgeWays(game, view)) {
    const { color, far } = WAYS[way.kind], beat = still ? 1 : 1 + .05 * Math.sin(game.time * 4.4);
    ink.save(); ink.translate(way.x, way.y);
    ink.save(); ink.rotate(way.angle);
    ink.fillStyle = color; ink.strokeStyle = '#08131cd9'; ink.lineWidth = 3; ink.lineJoin = 'round';
    ink.beginPath(); ink.moveTo(28 * beat, 0); ink.lineTo(19 * beat, -8); ink.lineTo(19 * beat, 8); ink.closePath(); ink.stroke(); ink.fill();
    ink.restore();
    ink.beginPath(); ink.arc(0, 0, 17, 0, Math.PI * 2); ink.fillStyle = '#0b1824ee'; ink.fill();
    ink.lineWidth = 1.75; ink.strokeStyle = color; ink.stroke();
    ink.beginPath(); GLYPHS[way.kind](ink); ink.fillStyle = color; ink.fill();
    if (way.kind === 'chest') { ink.fillStyle = '#0b1824'; ink.fillRect(-7, -1.4, 14, 1.6); }
    if (far) {
      const inward = Math.sin(way.angle) > .5 ? -27 : 35;
      ink.font = `700 12px ${font}`; ink.textAlign = 'center'; ink.lineWidth = 3.5; ink.strokeStyle = '#0b151bee'; ink.lineJoin = 'round';
      const text = String(Math.round(way.distance / 10) * 10);
      ink.strokeText(text, 0, inward); ink.fillStyle = '#f3ead5'; ink.fillText(text, 0, inward);
    }
    ink.restore();
  }
}
