import { bladeMotion } from './blade-chain.js';

// Presentation only: never move collision bodies or delay simulation clocks.
export const IMPACT_LIFE = .18;
export const ELITE_FINISH_LIFE = .48;
export const HURT_FEEDBACK_LIFE = .95;
const BOSS_LOSS_LIFE = .75;

export function combatKick(game, reduced = false) {
  const impact = game.combatImpact, age = game.time - (impact?.at ?? -10);
  if (reduced || game.phase === 'ended' || !impact || age < 0 || age >= .16) return {x:0,y:0};
  const reach = Math.min(1,Math.max(0,impact.strength))*6*(1-age/.16);
  const x = Math.cos(age*75), y = Math.sin(age*59+1)*.55;
  const length = Math.max(1,Math.hypot(x,y));
  return {x:x/length*reach,y:y/length*reach};
}

// A blade that lands on several bodies leans the camera a few pixels along the
// cut. Ordinary single hits stay still; the amount never exceeds three pixels.
export function contactKick(game, reduced = false) {
  if (reduced || game.phase === 'ended') return {x:0,y:0};
  let x = 0, y = 0, count = 0, latest = -10;
  for (const enemy of game.enemies) {
    const hit = enemy.impact;
    if (hit?.source !== 'sword' || game.time - hit.at >= .11 || game.time < hit.at) continue;
    x += Math.cos(hit.angle); y += Math.sin(hit.angle); count++; latest = Math.max(latest, hit.at);
  }
  if (count < 2) return {x:0,y:0};
  const length = Math.max(1, Math.hypot(x, y)), reach = Math.min(3, .8 + count * .35) * (1 - (game.time - latest) / .11);
  return {x:x/length*reach,y:y/length*reach};
}

// Each hit expires on its own, so a stream of hits cannot hold the entire bar
// open. This bounded presentation history includes burn damage, not just poses.
export function recordBossDamage(boss, time, amount) {
  boss.healthLoss = (boss.healthLoss ?? []).filter(hit => time - hit.at < BOSS_LOSS_LIFE).slice(-31);
  boss.healthLoss.push({ at: time, amount });
}

export function bossHealthTrail(boss, time, reduced = false) {
  const hp = Math.max(0, boss.hp);
  if (reduced) return hp;
  const loss = (boss.healthLoss ?? []).reduce((sum, hit) => {
    const age = time - hit.at;
    return sum + (age < 0 ? 0 : hit.amount * Math.max(0, 1 - Math.max(0, age - .15) / .6));
  }, 0);
  return Math.min(boss.maxHp, hp + loss);
}
// Everything that can wound: its name in the fight, its name afterwards, and
// what to try next time. The run counts damage under the same keys.
export const WOUNDS = {
  contact: { label: '접촉', name: '적과 부딪힘', tip: '적의 무리 한가운데보다 가장자리를 따라 이동해 보세요.' },
  hunt: { label: '사냥개 돌진', name: '사냥개의 돌진', tip: '사냥개가 몸을 낮추면 달려오는 방향의 옆으로 피하세요.' },
  spore: { label: '포자', name: '버섯의 포자', tip: '버섯이 남긴 포자 원은 잠시 기다렸다 지나가세요.' },
  slam: { label: '내려찍기', name: '거인의 내려찍기', tip: '내려찍기 전에 원 밖으로 빠져나오고, 멈춘 거인의 빈틈을 노려보세요.' },
  charge: { label: '군주 돌진', name: '군주의 돌진', tip: '군주의 돌진 방향 옆으로 이동해 공격 뒤 빈틈을 노려보세요.' },
  thorns: { label: '가시', name: '군주의 가시', tip: '가시 사이의 빈 공간으로 조금씩 이동해 보세요.' },
  quake: { label: '군주 내려찍기', name: '군주의 내려찍기', tip: '군주의 원이 차오르기 전에 원 밖으로 빠져나오세요.' }
};
export const noWounds = () => Object.fromEntries(Object.keys(WOUNDS).map(kind => [kind, 0]));

// Only actual HP loss creates this record. No collision, timing or RNG changes.
export function recordPlayerImpact(game, beforeHp, source, origin) {
  const p = game.player;
  const dx = origin ? origin.x - p.x : 0, dy = origin ? origin.y - p.y : 0;
  return { at: game.time, beforeHp, amount: beforeHp - p.hp, source,
    angle: Math.hypot(dx, dy) > .01 ? Math.atan2(dy, dx) : null };
}

export function hurtFeedback(game, reduced = false) {
  const p = game.player, hit = p.impact;
  const age = hit ? game.time - hit.at : HURT_FEEDBACK_LIFE;
  if (!hit || age < 0 || age >= HURT_FEEDBACK_LIFE) return null;
  const recoil = reduced || game.outcome === 'defeat' ? 0 : Math.max(0, 1 - age / .24) ** 3;
  const strength = Math.min(10, 4 + hit.amount / 4);
  const fade = Math.max(0, 1 - age / .42);
  const loss = Math.max(0, 1 - Math.max(0, age - .2) / .55);
  return {
    ...hit, age, fade,
    label: WOUNDS[hit.source].label,
    trailHp: reduced ? p.hp : Math.max(p.hp, Math.min(p.maxHp, p.hp + Math.max(0, hit.beforeHp - p.hp) * loss)),
    pose: recoil ? { x: hit.angle === null ? 0 : -Math.cos(hit.angle) * strength * recoil,
      y: hit.angle === null ? 0 : -Math.sin(hit.angle) * strength * .6 * recoil,
      sx: 1 + .1 * recoil, sy: 1 - .12 * recoil } : {}
  };
}

export function isEvolvedWeapon(game, weapon) {
  return !!game.ranks[{ sword: 'dawn', ember: 'comet', orbit: 'lunar' }[weapon]];
}

// While kiting, the caster looks toward the shot without changing movement.
// Sword, hurt and defeat retain their own presentation priorities.
export function companionFacing(game) {
  const p = game.player;
  return game.characterId === 'ember' && p.cast > 0 && p.castFacing !== null && p.castFacing !== undefined
    && !game.swing && !p.hurt && game.outcome !== 'defeat' ? p.castFacing : p.facing;
}

export function attackPose(game, reduced = false) {
  const p = game.player;
  if (reduced || p.hurt > 0 || game.outcome === 'defeat') return {};
  if (game.swing) {
    const weight = (game.ranks.dawn ? 1.15 : 1) * (game.characterId === 'grove' ? .9 : game.characterId === 'ember' ? .92 : 1);
    const motion = bladeMotion(game.swing);
    if (motion.regrip) {
      const from = bladePose(motion.regrip.age, motion.regrip.angle, weight, motion.regrip.direction);
      const to = bladePose(.18 - 1e-8, motion.angle, weight, motion.direction);
      const t = motion.regrip.progress, blend = t * t * (3 - 2 * t);
      return Object.fromEntries(Object.keys(from).map(key => [key, from[key] + (to[key] - from[key]) * blend]));
    }
    return bladePose(motion.age, motion.angle, weight, motion.direction);
  }
  if (p.cast > 0) {
    // Casting already emits at the start of this clock; animate the release, not a delayed windup.
    const release = (p.cast / .4) ** 2;
    if (game.characterId === 'grove') return { y: 2 * release, tilt: -.035 * release, sx: 1 + .09 * release, sy: 1 - .065 * release };
    if (game.characterId === 'ember') return { x: companionFacing(game) * 6 * release, y: -4 * release, tilt: .13 * release, sx: 1 - .025 * release, sy: 1 + .065 * release };
    return { x: p.facing * 4 * release, y: -1.5 * release, tilt: .075 * release, sx: 1 + .02 * release, sy: 1 + .025 * release };
  }
  if(game.burst?.active)return {y:-2,tilt:.12*game.burst.x,sx:1.03,sy:.97};
  return {};
}

function bladePose(age, angle, weight, direction = 1) {
  if (age < .18) {
    const tension = (age / .18) ** 2;
    return {x: -Math.cos(angle) * 8 * tension, y: -Math.sin(angle) * 5 * tension + 2 * tension,
      tilt: -.14 * tension * direction, sx: 1 + .06 * tension, sy: 1 - .07 * tension};
  }
  const smooth = t => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); };
  const contact = age < .26;
  const release = contact ? 1 - .07 * smooth((age - .18) / .08)
    : age < .4 ? .93 - .77 * smooth((age - .26) / .14)
    : .16 * (1 - smooth((age - .4) / .15));
  return {x: Math.cos(angle) * 14 * release * weight, y: Math.sin(angle) * 8 * release * weight,
    tilt: (contact ? .19 : .16) * release * direction, sx: 1 - .05 * release, sy: 1 + .05 * release};
}

// Authored frames already move the limbs; add body weight, not a second gait.
export function companionActionPose(game, reduced = false) {
  const pose = attackPose(game, reduced);
  if (!Object.keys(pose).length) return {};
  return { x: (pose.x ?? 0) * .8, y: (pose.y ?? 0) * .7,
    tilt: (pose.tilt ?? 0) * .3,
    sx: 1 + ((pose.sx ?? 1) - 1) * .5, sy: 1 + ((pose.sy ?? 1) - 1) * .5 };
}

export function impactPose(enemy, time, reduced = false) {
  const impact = enemy.impact;
  if (reduced || !impact || enemy.hunt || enemy.slam || enemy.boss) return {};
  const age = time - impact.at;
  if (age < 0 || age >= IMPACT_LIFE) return {};
  // Hold the compressed pose briefly, then release with a fast ease-out.
  const kick = (1 - Math.max(0, age - .035) / (IMPACT_LIFE - .035)) ** 3;
  const weight = (enemy.elite ? .55 : 1) * (enemy.type === 2 ? .7 : 1);
  return {
    x: Math.cos(impact.angle) * 5 * kick * weight,
    y: (Math.sin(impact.angle) * 3 - 2) * kick * weight,
    sx: 1 + .16 * kick * weight,
    sy: 1 - .18 * kick * weight
  };
}
