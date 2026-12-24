// One rule joins every fight: an enemy's attack strikes whatever stands in it,
// not only the player. A creature that has just finished an attack, had one cut
// short, or been struck by another is open for a moment, and every weapon cuts
// deeper. Dodging therefore aims the forest at itself instead of only escaping.
import { huntRule } from './enemies.js';
import { BOSS } from './boss.js';

export const OPENING = { damage: 1.75, struck: 1.6, cut: 1.2 };
// Bark turns weapons aside until its wearer is open. It is why a slam is worth
// waiting for, and why cutting blindly at a giant is slow work.
export const BARK = .65;
export const barkOf = enemy => enemy.type === 2 && !enemy.boss ? BARK : 1;
// Damage dealt to other creatures. It grows with the minute as their health does.
export const BLOW = { hunt: 20, fang: 60, slam: 70, root: 110, charge: 120, quake: 90 };
export const blowDamage = (kind, time) => BLOW[kind] * (1 + time / 270);

// Seconds left of the opening, or 0. Drawing and damage read the same answer.
export function openLeft(enemy, time) {
  let left = (enemy.openUntil ?? 0) - time;
  const { hunt, slam, pattern } = enemy;
  if (hunt) {
    const rule = huntRule(enemy), landed = rule.windup + rule.duration;
    if (hunt.age >= landed) left = Math.max(left, landed + rule.recovery - hunt.age);
  }
  if (slam?.hit) left = Math.max(left, slam.windup + slam.recovery - slam.age);
  if (enemy.champion === 'bloom') left = Math.max(left, enemy.bloomUntil - time);
  if (enemy.boss && pattern) {
    const landed = BOSS.windup + (pattern.kind === 'charge' ? BOSS.chargeDuration : pattern.kind === 'quake' ? BOSS.quakeSpan : 0);
    if (pattern.age >= landed) left = Math.max(left, landed + BOSS.recovery - pattern.age);
  }
  return Math.max(0, left);
}
// A strip swept by a body moving from `from` to `to` along `angle`.
export function sweeps(origin, angle, from, to, half, target) {
  const x = target.x - origin.x, y = target.y - origin.y, c = Math.cos(angle), s = Math.sin(angle);
  const along = x * c + y * s, across = -x * s + y * c;
  return Math.hypot(along - Math.max(from, Math.min(to, along)), across) <= half + target.radius * .7;
}
