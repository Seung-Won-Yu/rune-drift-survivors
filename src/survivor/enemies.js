import { CHAMPION_HUNT, CHAMPION_SPORE } from './champions.js';
import { OPENING, sweeps } from './openings.js';
export const huntRule = enemy => enemy.champion === 'fang' ? CHAMPION_HUNT : HOUND;
export const SPORE = { radius: 32, windup: .7, active: 1.6, damage: 6, limit: 4, interval: .6 };
// On the night of spores the ground stays closed longer; the warning is unchanged.
export const LASTING_SPORE = { ...SPORE, active: 2.8 };
export const sporeRule = spore => spore.royal ? CHAMPION_SPORE : spore.lasting ? LASTING_SPORE : SPORE;
export const HOUND = { windup: .8, duration: .4, recovery: 1.1, cooldown: 4.2, length: 150, width: 30, damage: 12, limit: 2 };
export const GIANT = { radius: 62, windup: 1.15, recovery: 1.5, cooldown: 4.4, damage: 18 };
// A champion's slam: wider and quicker to come down than an ordinary giant's.
export const SLAM = { radius: 76, windup: .95, recovery: 1.4, cooldown: 3.2, damage: 24 };
export const slamRule = enemy => enemy.elite ? SLAM : GIANT;
export const WAVES = [
  { until: 30, name: '숲의 가장자리', mushroom: 1, hound: 0 },
  { until: 90, name: '사냥개의 발소리', mushroom: .7, hound: .3 },
  { until: 150, name: '거인이 깨어난다', mushroom: .65, hound: .25 },
  { until: 210, name: '숲의 추격', mushroom: .5, hound: .35 },
  { until: 240, name: '거인의 행진', mushroom: .5, hound: .25 },
  { until: Infinity, name: '최후의 대결', mushroom: .7, hound: .25 }
];
export const waveAt = (time, waves = WAVES) => waves.find(w => time < w.until) ?? waves.at(-1);
export function enemyTypeAt(time, roll, waves) {
  const wave = waveAt(time, waves);
  return roll < wave.mushroom ? 0 : roll < wave.mushroom + wave.hound ? 1 : 2;
}
// One lesson at a time. A first lunge or slam is taught as it is prepared; the
// rest wait for a quiet line and are taught the next time they happen.
export const LESSON_GAP = 3;
export function teachEnemy(game, kind) {
  if (game.enemyLessons.includes(kind)) return;
  if (!['hound', 'giant'].includes(kind) && game.time - game.lessonAt < LESSON_GAP) return;
  game.lessonAt = game.time;
  game.enemyLessons.push(kind);
  game.events.push(`learn-${kind}`);
}
export function leaveSpores(game, enemy) {
  const { limit, interval, lasting = false } = game.night.spores ?? SPORE;
  if (enemy.type !== 0 || enemy.boss || game.time < 18 || game.time < game.nextSpore || game.spores.length >= limit) return;
  if (game.spores.some(s => Math.hypot(s.x-enemy.x,s.y-enemy.y) < SPORE.radius * 2 + 6)) return;
  game.spores.push({ x: enemy.x, y: enemy.y, age: 0, ...(lasting ? { lasting } : {}) });
  game.nextSpore = game.time + interval;
  teachEnemy(game, 'spore');
}
export function updateSpores(game, dt, hurt) {
  for (const s of game.spores) {
    const rule = sporeRule(s);
    s.age += dt;
    if (s.age >= rule.windup && s.age < rule.windup + rule.active && Math.hypot(game.player.x-s.x,game.player.y-s.y) <= rule.radius + 12) {
      hurt(game, rule.damage, 'spore', s);
      if (game.phase === 'ended') return;
    }
  }
  game.spores = game.spores.filter(s => s.age < sporeRule(s).windup + sporeRule(s).active);
}
const howMany = (list, test) => { let n = 0; for (const item of list) if (test(item)) n++; return n; };
export const activeThreats = game => howMany(game.enemies, e => e.hp > 0 && (e.hunt || e.slam));
export const hunters = game => howMany(game.enemies, e => e.hp > 0 && e.hunt);
export const slammers = game => howMany(game.enemies, e => e.hp > 0 && !e.elite && e.slam);
// Hounds circle just outside reach before they commit; mushrooms simply walk.
// The ring puts the crowd between hunter and prey, which is what a lunge hits.
export const PROWL = { ring: 145, reach: 225, seconds: 2.4, pace: 1.25 };
export function prowl(enemy, dx, dy, d, dt) {
  if (enemy.type !== 1 || enemy.elite || enemy.march || d > PROWL.reach) return null;
  enemy.prowl ??= PROWL.seconds;
  if (enemy.prowl <= 0) return null;
  enemy.prowl -= dt;
  const lean = Math.max(-1, Math.min(1, (d - PROWL.ring) / 55)), turn = Math.sqrt(1 - lean * lean) * (enemy.id % 2 ? 1 : -1);
  return { x: dx / d * lean - dy / d * turn, y: dy / d * lean + dx / d * turn };
}
export function updateHound(game, enemy, dt, hurt, strike) {
  if (enemy.type !== 1 || enemy.elite && enemy.champion !== 'fang') return false;
  const rule = huntRule(enemy);
  enemy.huntClock -= dt;
  if (!enemy.hunt && enemy.huntClock <= 0) {
    const d = Math.hypot(enemy.x-game.player.x,enemy.y-game.player.y);
    if (d > 55 && d < 240 && activeThreats(game) < 3 && hunters(game) < Math.max(rule.limit, game.night.hunts)) {
      enemy.hunt = { x: enemy.x, y: enemy.y, angle: Math.atan2(game.player.y-enemy.y,game.player.x-enemy.x), age: 0, hit: false, tally: { ids: [], fallen: 0 } };
      enemy.knockX = enemy.knockY = 0;
      teachEnemy(game, 'hound');
    }
  }
  const hunt = enemy.hunt;
  if (!hunt) return false;
  const before = hunt.age;
  const charging = before >= rule.windup && before < rule.windup + rule.duration;
  hunt.age += dt * (charging && enemy.slowUntil > game.time ? .7 : 1);
  const dash = age => Math.min(1, Math.max(0, (age-rule.windup)/rule.duration));
  const from = dash(before)*rule.length, to = dash(hunt.age)*rule.length;
  const c = Math.cos(hunt.angle), s = Math.sin(hunt.angle);
  enemy.x = hunt.x + c*to; enemy.y = hunt.y + s*to;
  if (!hunt.hit && to > from) {
    // Sweep the travelled segment, so a fast dash cannot tunnel through a player.
    const x=game.player.x-hunt.x, y=game.player.y-hunt.y;
    const along=x*c+y*s, across=-x*s+y*c;
    const nearest=Math.max(from,Math.min(to,along));
    if (Math.hypot(along-nearest,across) <= rule.width/2+12) {
      hunt.hit=true; hurt(game,rule.damage,'hunt',hunt);
    }
  }
  if (to > from) strike?.(enemy, enemy.champion ? 'fang' : 'hunt', { x: c, y: s }, other => sweeps(hunt, hunt.angle, from, to, rule.width / 2, other), hunt.tally);
  if (hunt.age >= rule.windup + rule.duration + rule.recovery) {
    enemy.hunt=null; enemy.huntClock=rule.cooldown; enemy.prowl=PROWL.seconds;
  }
  return true;
}

// A committed breakthrough can stop preparation, never an attack already released.
// Champions and the sovereign retain their own attack contracts.
export const preparing = enemy => !enemy.elite && !enemy.champion && !enemy.boss &&
  (enemy.type === 1 ? !!enemy.hunt && enemy.hunt.age < HOUND.windup : enemy.type === 2 && !!enemy.slam && !enemy.slam.hit && enemy.slam.age < GIANT.windup);
export function interruptWindup(game, enemy) {
  if (enemy.hp <= 0 || !preparing(enemy)) return false;
  enemy.hunt = enemy.slam = null;
  if (enemy.type === 1) enemy.huntClock = HOUND.cooldown; else enemy.attackClock = GIANT.cooldown;
  enemy.interruptedUntil = game.time + .35;
  enemy.openUntil = game.time + OPENING.cut;
  enemy.hit = Math.max(enemy.hit, .18);
  return true;
}
