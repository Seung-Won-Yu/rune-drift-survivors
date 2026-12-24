import { updateChampionBloom } from './champions.js';
import { createNight } from './nights.js';
import { WISP, flee, updateWisps } from './wisps.js';
import { BLADE_END, bladeFollowups, bladeGrowth } from './blade-chain.js';
import { emberHops, emberGrowth, continueEmber } from './ember-chain.js';
import { ORBIT_IDENTITY, advanceOrbitShape, orbitOffset, orbitGrowth } from './orbit-shape.js';
import { BURST, createBurst, startBurst, advanceBurst, burstDistance, refundBurst } from './burst.js';
import { createLandingCombo, queueLandingCombo, advanceLandingCombo, sweptOrbitHeads } from './landing-combo.js';
import { createSignature, advanceSignature, chargeBlade, chargeRune, consumeSignature, canReleaseSignature, absorbDamage } from './signature.js';
import { IMPACT_LIFE, ELITE_FINISH_LIFE, isEvolvedWeapon, recordPlayerImpact, recordBossDamage, noWounds } from './impact.js';
import { slamRule, enemyTypeAt, leaveSpores, sporeRule, updateSpores, updateHound, prowl, PROWL, activeThreats, slammers, teachEnemy, preparing, interruptWindup } from './enemies.js';
import { updateEncounters, curseActive } from './encounters.js';
import { SPECIALIZATIONS, SPECIALIZATION_RANK, SPECIALIZATION_LEVEL, specializationFor, specializationOffers, modifyBuildStats } from './expansion.js';
import { BOSS, updateBoss, updateThorns } from './boss.js';
import { OPENING, barkOf, blowDamage, openLeft } from './openings.js';
import { getCharacter } from './characters.js';
import { keepsakeStats, keepsakeXpMultiplier, KEEPSAKES } from './journey.js';
import { healPlayer, updateField } from './field.js';
import { EVOLUTION_BREATHER, spawnPlan } from './pacing.js';
import { validExperiment } from './experiments.js';
import { vowStats, validGoal, primaryBranches } from './progression.js';
import { createSwarms, spawnOpening, updateSwarms, recordSwarmKill } from './swarms.js';
export const RUN_SECONDS = 300;
export const LIMITS = {
  enemies: 160,
  gems: 240,
  shots: 80,
  effects: 120,
  remnants: 32
};
export const xpForLevel = level => level === 1 ? 8 : Math.round(8 + level * 3.7 + Math.max(0, level - 3) ** 2 * 1.3);
export const EVOLUTIONS = {
  dawn: {
    weapon: 'sword',
    support: 'orbit',
    requirement: '검 3 · 룬 1 · 정예 1'
  },
  comet: {
    weapon: 'ember',
    support: 'fleet',
    requirement: '불씨 3 · 발걸음 1 · 정예 1'
  },
  lunar: {
    weapon: 'orbit',
    support: 'vitality',
    requirement: '룬 3 · 심장 1 · 정예 1'
  }
};
export const canEvolve = (game, key = 'dawn') => !!EVOLUTIONS[key] && !game.ranks[key] && game.ranks[EVOLUTIONS[key].weapon] >= 3 && game.ranks[EVOLUTIONS[key].support] >= 1 && game.eliteKills >= 1;
export const weaponName = (game, key) => {
  const evolved = Object.keys(EVOLUTIONS).find(e => EVOLUTIONS[e].weapon === key && game.ranks[e]);
  return UPGRADE_META[evolved ?? key].name;
};
export function nextEvolution(game) {
  return Object.keys(EVOLUTIONS).filter(k => !game.ranks[k]).sort((a, b) => {
    const score = k => Math.min(3, game.ranks[EVOLUTIONS[k].weapon]) + Math.min(1, game.ranks[EVOLUTIONS[k].support]);
    const primary = getCharacter(game.characterId).weapon;
    return Number(game.ranks[EVOLUTIONS[b].weapon] > 0) - Number(game.ranks[EVOLUTIONS[a].weapon] > 0)
      || score(b) - score(a) || Number(EVOLUTIONS[b].weapon === primary) - Number(EVOLUTIONS[a].weapon === primary);
  })[0] ?? null;
}
export { SLAM } from './enemies.js';
export const UPGRADE_META = {
  ...Object.fromEntries(Object.entries(SPECIALIZATIONS).map(([key, value]) => [key, { ...value, max: 1, kind: '전투법 · 무기마다 하나' }])),
  dawn: {
    name: '여명의 검',
    icon: 'sword',
    color: '#ffe3a1',
    max: 1,
    kind: '무기 진화',
    description: '넓어진 검격 끝에서 관통하는 초승달 검기를 날려요.'
  },
  comet: {
    name: '잿불 혜성',
    icon: 'ember',
    color: '#ffb48b',
    max: 1,
    kind: '무기 진화',
    description: '적에게 닿은 불씨가 터져 주변 무리까지 휩쓸어요.'
  },
  lunar: {
    name: '월광 고리',
    icon: 'orbit',
    color: '#b6f1e4',
    max: 1,
    kind: '무기 진화',
    description: '룬이 늘어나고 주기적인 파동으로 가까운 적을 밀어내요.'
  },
  sword: {
    name: '황동 검',
    icon: 'sword',
    color: '#efbb70',
    max: 6,
    kind: '무기 강화',
    description: '더 넓게 베고, 더 많은 적을 쓰러뜨려요.'
  },
  ember: {
    name: '추적 불씨',
    icon: 'ember',
    color: '#ff9766',
    max: 5,
    kind: '자동 투사체',
    description: '가까운 적에게 불씨를 날려 먼 거리도 공격해요.'
  },
  orbit: {
    name: '회전 룬',
    icon: 'orbit',
    color: '#79d4bf',
    max: 5,
    kind: '주변 방어',
    description: '몸 주위를 도는 룬이 접근하는 적을 공격해요.'
  },
  fleet: {
    name: '가벼운 발걸음',
    icon: 'fleet',
    color: '#b5d08b',
    max: 4,
    kind: '이동',
    description: '무리 사이를 빠져나오고 경험치를 더 빨리 찾아가요.'
  },
  magnet: {
    name: '영혼의 손길',
    icon: 'magnet',
    color: '#89c6f1',
    max: 4,
    kind: '수집',
    description: '더 멀리 있는 경험치를 끌어당겨요.'
  },
  vitality: {
    name: '숲의 심장',
    icon: 'heart',
    color: '#e598a0',
    max: 4,
    kind: '생존',
    description: '최대 체력을 늘리고 체력을 회복해요.'
  },
  heal: {
    name: '생명의 숨결',
    icon: 'heart',
    color: '#e598a0',
    max: Infinity,
    kind: '회복',
    description: '지친 몸을 회복해 전투를 이어가요.'
  }
};
const ENEMY = [{
  name: '버섯 정령',
  hp: 15,
  speed: 42,
  radius: 13,
  size: 64,
  xp: 2,
  damage: 8
}, {
  name: '숲 사냥개',
  hp: 24,
  speed: 95,
  radius: 15,
  size: 72,
  xp: 3,
  damage: 10
}, {
  name: '나무 거인',
  hp: 95,
  speed: 33,
  radius: 22,
  size: 86,
  xp: 8,
  damage: 15
}];
export function seededRandom(seed = 1) {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let t = value;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function createGame(seed = 1, characterId = 'ash', keepsake = 'none', experiment = null, preparation = {}) {
  const character = getCharacter(characterId);
  const inheritance = primaryBranches(character.id).includes(preparation.inheritance) ? preparation.inheritance : null;
  keepsake = Object.hasOwn(KEEPSAKES, keepsake) ? keepsake : 'none';
  return {
    vow: preparation.vow === 'mist' ? 'mist' : 'none',
    goal: validGoal(preparation.goal),
    rerolls: preparation.rerolls === 2 ? 2 : 1,
    rerollsUsed: 0,
    inheritance,
    experiment: inheritance ? null : validExperiment(character.id, experiment),
    keepsake,
    signature: createSignature(),
    swarms: createSwarms(),
    nextWisp: 0,
    night: createNight(preparation.night, seededRandom(seed ^ 0x51ed)),
    weaponOfferCursor: 0,
    feedbackAt: {},
    combatImpact: null,
    pickup: null,
    impactStop: 0,
    spores: [],
    nextSpore: 0,
    enemyLessons: [],
    lessonAt: -10,
    encounters: [],
    relicChoices: [],
    rewardFrom: null,
    previewEncounter: null,
    relics: [],
    relicClock: 0,
    dewXp: 0,
    phase: 'ready',
    outcome: null,
    characterId: character.id,
    time: 0,
    level: 1,
    xp: 0,
    xpNeed: 8,
    growthResumeAt: 0,
    burst: createBurst(),
    kills: 0,
    eliteKills: 0,
    player: {
      x: 0,
      y: 0,
      hp: character.hp + keepsakeStats(keepsake).hp,
      maxHp: character.hp + keepsakeStats(keepsake).hp,
      invincible: 0,
      facing: 1,
      moving: false,
      moveX: 0,
      moveY: 0,
      walk: 0,
      hurt: 0,
      impact: null,
      cast: 0,
      castFacing: null
    },
    ranks: {
      ...Object.fromEntries(Object.keys(SPECIALIZATIONS).map(key => [key, 0])),
      sword: 0,
      ember: 0,
      orbit: 0,
      fleet: 0,
      magnet: 0,
      vitality: 0,
      heal: 0,
      dawn: 0,
      comet: 0,
      lunar: 0,
      [character.weapon]: 1,
      ...(inheritance ? {[inheritance]: 1} : {})
    },
    enemies: [],
    gems: [],
    shots: [],
    thorns: [],
    effects: [],
    events: [],
    choices: [],
    swing: null,
    bossSpawned: false,
    bossDefeated: false,
    supplies: [],
    nextRecovery: 0,
    recoveryFlash: null,
    eliteFinish: null,
    healing: {
      field: 0,
      elite: 0,
      upgrade: 0,
      relic: 0
    },
    remnants: [],
    damageTaken: noWounds(),
    // Kills the forest made for us, and the most from a single baited attack.
    lured: { kills: 0, best: 0, open: 0 },
    lastHurt: null,
    swordClock: 0.2,
    emberClock: 0.8,
    pulseClock: 1.2,
    orbitShape: {...ORBIT_IDENTITY},
    landingCombo: createLandingCombo(),
    spawnClock: 0.4,
    championBreatherUntil: 0,
    championsDefeated: [],
    evolutionBreatherUntil: 0,
    nextElite: 60,
    id: 0,
    damageDealt: {
      relic: 0,
      lure: 0,
      sword: 0,
      ember: 0,
      orbit: 0
    },
    rng: seededRandom(seed),
    flowRng: seededRandom(seed ^ 0x7A31B425),
    draftRng: seededRandom(seed ^ 0x3C6EF372),
    rewardRng: seededRandom(seed ^ 0x51F15EED),
    spawnRadius: 370
  };
}
export const stats = game => modifyBuildStats(game, {
  speed: getCharacter(game.characterId).speed * (1 + game.ranks.fleet * .08) + keepsakeStats(game.keepsake).speed,
  magnet: 64 + game.ranks.magnet * 28 + keepsakeStats(game.keepsake).magnet,
  swordDamage: 19 + (game.ranks.sword - 1) * 9 + (game.ranks.dawn ? 20 : 0),
  swordRange: 96 + (game.ranks.sword - 1) * 14 + (game.ranks.dawn ? 38 : 0),
  swordHalfAngle: game.ranks.dawn ? 1.92 : 1.28,
  swordCooldown: Math.max(.47, .95 - (game.ranks.sword - 1) * .065),
  emberDamage: 15 + game.ranks.ember * 7 + (game.ranks.comet ? 12 : 0),
  emberCount: 1 + Math.floor(game.ranks.ember / 2),
  orbitDamage: 11 + game.ranks.orbit * 6,
  orbitCount: 1 + Number(game.characterId === 'grove') + Math.floor(game.ranks.orbit / 2) + (game.ranks.lunar ? 1 : 0),
  orbitRadius: 53 + game.ranks.orbit * 7 + (game.ranks.lunar ? 12 : 0)
});
// Share the real rank thresholds with the choice view; this never grants a rank.
export function upgradePattern(game, key) {
  const next = game.ranks[key] + 1;
  return key === 'sword' ? bladeGrowth(next) : key === 'ember' ? emberGrowth(next)
    : key === 'orbit' ? orbitGrowth(next) : '';
}
export function upgradeChange(game, key) {
  if (SPECIALIZATIONS[key]) return key==='wildfire' && game.relics.includes('coal')
    ? SPECIALIZATIONS[key].change.replace('초당 12','초당 18') : SPECIALIZATIONS[key].change;
  const rank = game.ranks[key],
    s = stats(game);
  switch (key) {
    case 'dawn':
      return `검 피해 +${game.ranks.sweep ? 16 : game.ranks.duelist ? 33 : 20} · 범위 +38 · 관통 검기 추가${game.characterId === 'ash' ? ' · 충전 적중 시 5갈래 왕복' : ''}`;
    case 'comet':
      return game.ranks.wildfire ? `직격 피해 +8.4 · 연소 초당 ${game.relics.includes('coal') ? '18 → 33' : '12 → 22'}` : `불씨 피해 +${game.ranks.detonation ? 13.8 : 12} · 적중 시 반경 ${game.ranks.detonation ? 90 : 56} 폭발`;
    case 'lunar':
      return '룬 +1 · 2.8초마다 반경 130 밀어내기';
    case 'sword': {
      if (rank === 0) return '새 무기 · 자동 검격';
      const next = stats({...game, ranks: {...game.ranks, sword: rank + 1}});
      const seconds = value => (Math.round((value + Number.EPSILON) * 100) / 100).toFixed(2);
      const growth = bladeGrowth(rank + 1);
      return `피해 ${Math.round(s.swordDamage)} → ${Math.round(next.swordDamage)} · 범위 +14 · 공격 간격 ${seconds(s.swordCooldown)} → ${seconds(next.swordCooldown)}초${growth ? ` · ${growth}` : ''}`;
    }
    case 'ember': {
      const growth=emberGrowth(rank+1);
      return rank === 0 ? '새 무기 · 추적 불씨 1발' : `피해 ${Math.round(s.emberDamage)} → ${Math.round(s.emberDamage + 7 * (game.ranks.wildfire ? .7 : game.ranks.detonation ? 1.15 : 1))}${(rank + 1) % 2 === 0 ? ' · 투사체 +1' : ''}${growth?` · ${growth}`:''}`;
    }
    case 'orbit': {
      const growth=orbitGrowth(rank+1);
      return rank === 0 ? '새 무기 · 회전 룬 1개' : `피해 ${Math.round(s.orbitDamage)} → ${Math.round(s.orbitDamage + 6 * (game.ranks.horizon ? 1.35 : 1))}${(rank + 1) % 2 === 0 ? ' · 룬 +1' : game.ranks.bulwark ? ' · 근거리 결계 유지' : ' · 회전 반경 +7'}${growth?` · ${growth}`:''}`;
    }
    case 'fleet':
      return `이동 속도 ${Math.round(s.speed)} → ${Math.round(s.speed + getCharacter(game.characterId).speed * .08)}`;
    case 'magnet':
      return `수집 거리 ${s.magnet} → ${s.magnet + 28}`;
    case 'vitality':
      return `최대 체력 ${game.player.maxHp} → ${game.player.maxHp + 20} · 현재 체력 ${Math.ceil(game.player.hp)} → ${Math.ceil(Math.min(game.player.maxHp + 20, game.player.hp + 30))}`;
    default:
      return `체력 ${Math.ceil(game.player.hp)} → ${Math.ceil(Math.min(game.player.maxHp, game.player.hp + 40))} / ${game.player.maxHp}`;
  }
}
export function draftUpgrades(game) {
  const available = Object.keys(UPGRADE_META).filter(k => !SPECIALIZATIONS[k] && k !== 'heal' && game.ranks[k] < UPGRADE_META[k].max && (!EVOLUTIONS[k] || canEvolve(game, k)));
  const chosen = Object.keys(EVOLUTIONS).filter(k => canEvolve(game, k)).slice(0, 3);
  const branches = specializationOffers(game);
  const pick = pool => pool.length ? pool[Math.floor(game.draftRng() * pool.length)] : null;
  const unowned = ['sword', 'ember', 'orbit'].filter(key => game.ranks[key] === 0);
  const primary = getCharacter(game.characterId).weapon;
  const [evolution, recipe] = Object.entries(EVOLUTIONS).find(([,path]) => path.weapon === primary);
  // Rotate discovery across drafts. Skipping a new weapon does not hide the
  // other one, and committing to a weapon leaves a real survival alternative.
  const alternates = ['sword', 'ember', 'orbit'].filter(key => key !== primary);
  const ordered = alternates.map((_, offset) => alternates[(game.weaponOfferCursor + offset) % alternates.length]);
  // Once the main weapon is finished, keep a started second weapon within
  // reach of its first combat fork. This is an offer, never an automatic rank.
  const continuation = game.ranks[primary] >= UPGRADE_META[primary].max && game.ranks[evolution]
    ? ordered.find(key => game.ranks[key] === 1 && available.includes(key)) : null;
  const growth = game.ranks[primary] < UPGRADE_META[primary].max ? primary : game.ranks[recipe.support] === 0 ? recipe.support : continuation;
  const flank = ordered.find(key => available.includes(key)) ?? null;
  const utility = game.player.hp < game.player.maxHp * .5 && available.includes('vitality') ? 'vitality' : pick(available.filter(key => ['fleet', 'magnet', 'vitality'].includes(key)));
  if (branches.length && chosen.length <= 1) {
    for (const key of branches) if (chosen.length < 3) chosen.push(key);
    const alternative = continuation || flank || utility || growth;
    if (alternative && chosen.length < 3 && !chosen.includes(alternative)) chosen.push(alternative);
  }
  if (growth && chosen.length < 3 && !chosen.includes(growth)) chosen.push(growth);
  for (const key of [flank, utility]) if (key && chosen.length < 3 && !chosen.includes(key)) chosen.push(key);
  const remaining = available.filter(key => !chosen.includes(key) && (!unowned.includes(key) || key === flank));
  while (chosen.length < 3 && remaining.length) chosen.push(remaining.splice(Math.floor(game.draftRng() * remaining.length), 1)[0]);
  if (chosen.length < 3) chosen.push('heal');
  // Advance only after a real offer. Owned support weapons keep rotating too,
  // so skipping one draft cannot strand the other family behind repeated rolls.
  if (flank && chosen.includes(flank)) game.weaponOfferCursor = (alternates.indexOf(flank) + 1) % alternates.length;
  return chosen;
}
function rerollPool(game) {
  return Object.keys(UPGRADE_META).filter(key => {
    if (game.ranks[key] >= UPGRADE_META[key].max) return false;
    if (EVOLUTIONS[key]) return canEvolve(game, key);
    if (SPECIALIZATIONS[key]) return game.level >= SPECIALIZATION_LEVEL && game.ranks[SPECIALIZATIONS[key].weapon] >= SPECIALIZATION_RANK && !specializationFor(game, SPECIALIZATIONS[key].weapon);
    return true;
  });
}
export function canReroll(game) {
  const fixed = Object.keys(EVOLUTIONS).filter(key => canEvolve(game, key));
  return game.phase === 'upgrade' && game.rerolls > 0 && fixed.length < 3 && rerollPool(game).some(key => !game.choices.includes(key));
}
export function rerollUpgrades(game) {
  if (!canReroll(game)) return false;
  const chosen = Object.keys(EVOLUTIONS).filter(key => canEvolve(game, key)).slice(0, 3);
  const pool = rerollPool(game).filter(key => !chosen.includes(key));
  // Put a genuinely new option first; do not spend a charge on a shuffled copy.
  const fresh = pool.filter(key => !game.choices.includes(key));
  chosen.push(fresh[Math.floor(game.rewardRng() * fresh.length)]);
  const remaining = pool.filter(key => !chosen.includes(key));
  while (chosen.length < 3 && remaining.length) chosen.push(remaining.splice(Math.floor(game.rewardRng() * remaining.length), 1)[0]);
  game.choices = chosen;
  game.rerolls--;
  game.rerollsUsed++;
  return true;
}
function checkLevel(game) {
  if (game.burst.active || game.time < game.growthResumeAt || game.xp < game.xpNeed) return;
  game.xp -= game.xpNeed;
  game.level++;
  game.xpNeed = xpForLevel(game.level);
  game.impactStop = 0;
  game.combatImpact = null;
  game.pickup = null;
  game.phase = 'upgrade';
  game.choices = draftUpgrades(game);
  game.events.push('level');
}
export function chooseUpgrade(game, key) {
  if (game.phase !== 'upgrade' || !game.choices.includes(key) || game.ranks[key] >= UPGRADE_META[key]?.max) return false;
  if (SPECIALIZATIONS[key] && (game.level < SPECIALIZATION_LEVEL || game.ranks[SPECIALIZATIONS[key].weapon] < SPECIALIZATION_RANK || specializationFor(game, SPECIALIZATIONS[key].weapon))) return false;
  game.ranks[key]++;
  if (EVOLUTIONS[key]) {
    game.events.push('evolve');
    game.evolutionBreatherUntil = Math.min(BOSS.arrival, game.time + EVOLUTION_BREATHER);
  }
  if (key === 'vitality') {
    game.player.maxHp += 20;
    healPlayer(game, 30, 'upgrade');
  }
  if (key === 'heal') healPlayer(game, 40, 'upgrade');
  game.choices = [];
  game.phase = 'playing';
  game.player.invincible = Math.max(game.player.invincible, .8);
  game.events.push('choose');
  // Keep earned XP banked while the selected attack actually plays. This uses
  // combat time and grants no additional invulnerability or enemy relief.
  game.growthResumeAt = game.time + (EVOLUTIONS[key] ? 4 : 3);
  return true;
}
export function startGame(game) {
  if (game.phase === 'ready') {
    game.phase = 'playing';
    return true;
  }
  return false;
}
export function pauseGame(game) {
  if (game.phase === 'playing') {
    game.phase = 'paused';
    game.player.moving = false;
    return true;
  }
  return false;
}
export function resumeGame(game) {
  if (game.phase === 'paused') {
    game.phase = 'playing';
    return true;
  }
  return false;
}
function effect(game, value) {
  if (game.effects.length < LIMITS.effects) game.effects.push({
    age: 0,
    life: .45,
    ...value
  });
}
function buildFeedback(game, kind, value, cooldown = .09) {
  if (game.time < (game.feedbackAt[kind] ?? -1) + cooldown) return;
  game.feedbackAt[kind] = game.time;
  effect(game, { kind, life: .24, ...value });
}
export function spawnEnemy(game, type = 0, elite = false, position) {
  if (game.enemies.length >= LIMITS.enemies) return null;
  const meta = ENEMY[type] ?? ENEMY[0],
    angle = game.rng() * Math.PI * 2,
    radius = (game.time < 10 ? Math.min(game.spawnRadius, 220) : game.spawnRadius) + game.rng() * 80;
  const hp = meta.hp * (1 + game.time / 270) * (elite ? 5 : 1) * vowStats(game.vow).hp;
  const enemy = {
    ...meta,
    type,
    elite,
    id: game.id++,
    hp,
    maxHp: hp,
    x: position?.x ?? game.player.x + Math.cos(angle) * radius,
    y: position?.y ?? game.player.y + Math.sin(angle) * radius,
    speed: meta.speed * (1 + game.time / 1200),
    size: meta.size * (elite ? 1.45 : 1),
    radius: meta.radius * (elite ? 1.4 : 1),
    xp: meta.xp * (elite ? 6 : 1),
    damage: meta.damage * (elite ? 1.3 : 1),
    hit: 0,
    walk: 0,
    orbAt: -100,
    knockX: 0,
    knockY: 0,
    slam: null,
    hunt: null,
    huntClock: 1.5 + (game.id % 4) * .3,
    attackClock: 2.2,
    // Drawing reads this to fade ordinary arrivals in; the rules never do.
    ...(position ? {} : { bornAt: game.time })
  };
  game.enemies.push(enemy);
  if (elite) game.events.push('elite');
  return enemy;
}
// Neighbours are looked up by grid cell. One number per cell keeps a full field
// from building thousands of strings every frame.
const NOBODY = [], bucketOf = (x, y) => x * 0x200000 + y;
// The farthest creature that will not be missed leaves the field for a guest.
function giveWay(game, spare) {
  let farthest = null, reach = -1;
  for (const enemy of game.enemies) {
    const away = Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y);
    if (away > reach && spare(enemy)) { farthest = enemy; reach = away; }
  }
  if (farthest) game.enemies.splice(game.enemies.indexOf(farthest), 1);
  return !!farthest;
}
export function spawnChampion(game, index) {
  const rule = game.night.champions[index];
  if (!rule) return null;
  // Retry if all slots are already important enemies; never silently skip the minute encounter.
  if (game.enemies.length >= LIMITS.enemies) {
    if (!giveWay(game, e => !e.elite && !e.wisp && !(game.swarms.active && e.swarm === game.swarms.active.id))) return null;
  }
  const enemy = spawnEnemy(game, rule.type, true);
  Object.assign(enemy, {champion: rule.id, name: rule.name, hp: rule.hp * vowStats(game.vow).hp, maxHp: rule.hp * vowStats(game.vow).hp, speed: rule.speed, xp: 48, bloomClock: 2, bloomUntil: 0});
  return enemy;
}
export function spawnBoss(game) {
  if (game.bossSpawned) return null;
  // The final encounter must not be skipped when the normal enemy budget is full.
  if (game.enemies.length >= LIMITS.enemies) {
    giveWay(game, e => !e.elite && !e.wisp) || giveWay(game, e => !e.champion) || giveWay(game, () => true);
  }
  const boss = spawnEnemy(game, 2, false, {
    x: game.player.x + 260,
    y: game.player.y - 70
  });
  Object.assign(boss, {
    boss: true,
    name: '재의 군주',
    hp: BOSS.hp * vowStats(game.vow).hp,
    maxHp: BOSS.hp * vowStats(game.vow).hp,
    radius: BOSS.radius,
    size: BOSS.size,
    speed: BOSS.speed,
    damage: 18,
    entrance: BOSS.entrance,
    pattern: null,
    attackIndex: 0,
    attackClock: .8,
    enraged: false
  });
  game.bossSpawned = true;
  game.events.push('boss-arrival');
  return boss;
}
function addGem(game, x, y, value) {
  if (game.gems.length >= LIMITS.gems) {
    // A local unclaimed pile can represent another nearby kill. Never attach
    // new distant loot to a gem already flying toward the player.
    let nearby=null,distance=32*32;
    for (const gem of game.gems) {
      if (gem.attracted || gem.recalled) continue;
      const d=(gem.x-x)**2+(gem.y-y)**2;
      if (d<=distance) {nearby=gem;distance=d;}
    }
    if (nearby) {nearby.value+=value;return;}
    // Compact the closest old pair with matching pickup state, then leave the
    // fresh reward at its actual death position. At 240 gems four flag states
    // always contain a pair. This bounded search runs only on distant overflow.
    let left=0,right=1,best=Infinity;
    for(let i=0;i<game.gems.length-1;i++)for(let j=i+1;j<game.gems.length;j++) {
      const a=game.gems[i],b=game.gems[j];
      if (!!a.attracted!==!!b.attracted || !!a.recalled!==!!b.recalled) continue;
      const d=(a.x-b.x)**2+(a.y-b.y)**2;
      if(d<best) {best=d;left=i;right=j;}
    }
    const a=game.gems[left],b=game.gems[right],total=a.value+b.value;
    a.x=(a.x*a.value+b.x*b.value)/total;
    a.y=(a.y*a.value+b.y*b.value)/total;
    a.value=total;a.age=Math.min(a.age,b.age);
    game.gems.splice(right,1);
  }
  game.gems.push({x,y,value,age:0});
}
function hitEnemy(game, enemy, damage, source, nx = 0, ny = 0, periodic = false, impactAngle) {
  if (enemy.hp <= 0 || enemy.boss && enemy.entrance > 0) return 0;
  const open = source !== 'lure' && openLeft(enemy, game.time) > 0;
  if (open) {
    damage *= OPENING.damage;
    if (!periodic) teachEnemy(game, 'opening');
  } else if (source !== 'lure' && !periodic) damage *= barkOf(enemy); // Fire burns through bark.
  if (source === 'sword' && game.relics.includes('fang')) damage *= enemy.elite || enemy.boss ? 1.4 : .9;
  if (!periodic && source === 'ember' && (game.ranks.wildfire || game.relics.includes('coal'))) {
    const burnDamage = game.ranks.wildfire ? (game.ranks.comet ? 22 : 12) * (game.relics.includes('coal') ? 1.5 : 1) : 8;
    enemy.burn = { until: game.time + 3, next: enemy.burn?.next ?? game.time + .5, damage: burnDamage };
  }
  if (source === 'orbit' && game.relics.includes('bell') && !enemy.boss) enemy.slowUntil = game.time + 1.2;
  const actual = Math.min(enemy.hp, damage);
  if (!periodic && actual > 0) {
    const angle = impactAngle ?? (nx || ny ? Math.atan2(ny, nx) : Math.atan2(enemy.y - game.player.y, enemy.x - game.player.x));
    if (['sword', 'ember', 'orbit'].includes(source)) {
      const evolved = isEvolvedWeapon(game, source);
      enemy.impact = { at: game.time, angle, source, evolved };
      buildFeedback(game, `${source}-contact`, { x: enemy.x, y: enemy.y - enemy.size * .45, angle, life: IMPACT_LIFE, finishing: damage >= enemy.hp, evolved }, .035);
      if (source === 'sword') game.events.push('blade-impact');
      if (source === 'ember') game.events.push('ember-impact');
    }
    if (source === 'sword' && game.ranks.duelist) {
      buildFeedback(game, 'focused-impact', {x: enemy.x, y: enemy.y - 12, angle});
    }
    if (source === 'orbit' && (game.ranks.bulwark || game.ranks.horizon)) {
      buildFeedback(game, game.ranks.bulwark ? 'guard-impact' : 'star-impact', {x: enemy.x, y: enemy.y - 10, angle});
    }
  }
  if (enemy.boss && actual > 0) recordBossDamage(enemy, game.time, actual);
  enemy.hp -= damage;
  enemy.hit = .13;
  enemy.knockX += nx * 85;
  enemy.knockY += ny * 85;
  game.damageDealt[source] += actual;
  if (open) game.lured.open += actual;
  // Bodies felled by one baited attack share a single tally instead.
  if (source !== 'lure' || enemy.hp > 0) effect(game, {
    kind: 'damage',
    x: enemy.x,
    y: enemy.y - enemy.size * .9 - 8,
    text: Math.round(damage),
    tone: source === 'lure' ? '#ffb27a' : open ? '#fff6dc' : barkOf(enemy) < 1 && !periodic ? '#b3ab93' : source === 'orbit' ? '#8ee6d4' : '#ffe0a0',
    ...(open ? { open } : {}),
    life: .55
  });
  if (enemy.hp <= 0) {
    const directFinish = !periodic && ['sword', 'ember', 'orbit'].includes(source);
    if (enemy.wisp) game.events.push('wisp-caught');
    else leaveSpores(game, enemy);
    if (game.remnants.length >= LIMITS.remnants) game.remnants.shift();
    game.remnants.push({
      x: enemy.x,
      y: enemy.y,
      type: enemy.type,
      boss: !!enemy.boss,
      size: enemy.size,
      flip: enemy.x > game.player.x,
      age: 0,
      angle: !periodic && enemy.impact?.at === game.time && enemy.impact.source === source ? enemy.impact.angle : undefined,
      life: enemy.boss ? .7 : .42
    });
    if (enemy.burn && enemy.burn.until > game.time && game.ranks.wildfire) {
      const spread = game.enemies.filter(e => e.hp > 0 && e !== enemy && (!e.burn || e.burn.until <= game.time) && Math.hypot(e.x - enemy.x, e.y - enemy.y) <= 90).sort((a, b) => Math.hypot(a.x - enemy.x, a.y - enemy.y) - Math.hypot(b.x - enemy.x, b.y - enemy.y)).slice(0, 2);
      for (const next of spread) {
        next.burn = { ...enemy.burn, until: game.time + 3, next: game.time + .5 };
        buildFeedback(game, 'fire-link', {x: enemy.x, y: enemy.y - 18, toX: next.x, toY: next.y - 18, life: .32}, .06);
      }
      if (spread.length) game.events.push('fire-spread');
    }
    game.kills++;
    // Supporting weapons should help the guardian prepare its own power,
    // rather than starving it by finishing foes outside the ordinary orbit.
    if (!enemy.boss && game.time < RUN_SECONDS) chargeRune(game);
    if (enemy.boss) {
      game.bossDefeated = true;
      game.events.push('boss-defeated');
    }
    if (enemy.elite) {
      game.eliteKills++;
      if (enemy.champion) {
        game.championsDefeated.push(enemy.champion);
        game.championBreatherUntil = Math.min(BOSS.arrival, game.time + 6);
      }
      // A single slot stays visible even when the decorative effect budget is full.
      game.eliteFinish = { x: enemy.x, y: enemy.y - enemy.size * .45, labelY: enemy.y + 28, at: game.time, life: ELITE_FINISH_LIFE };
      game.events.push('elite-break');
    }
    addGem(game, enemy.x, enemy.y, enemy.xp);
    recordSwarmKill(game, enemy);
    if (enemy.champion || enemy.wisp) {
      for (const gem of game.gems) if (Math.hypot(gem.x - enemy.x, gem.y - enemy.y) <= (enemy.wisp ? 60 : 260)) gem.recalled = true;
    }
    effect(game, {
      kind: directFinish ? 'finish' : 'pop',
      source,
      angle: enemy.impact?.angle ?? 0,
      life: directFinish ? .18 : .45,
      x: enemy.x,
      y: enemy.y - (directFinish ? enemy.size * .3 : 0),
      tone: enemy.elite || enemy.boss ? '#efba68' : '#b4c990'
    });
    if (enemy.elite) healPlayer(game, 15, 'elite');
    game.events.push('kill');
  }
  return actual;
}
// An enemy's own attack lands on every other creature in its way. A moving body
// keeps one tally for its whole run, so it strikes each creature only once.
function strikeCrowd(game, attacker, kind, push, reaches, tally = null, from = attacker) {
  tally ??= { ids: [], fallen: 0 };
  let struck = 0;
  const before = game.kills;
  for (const enemy of game.enemies) {
    if (enemy === attacker || enemy.hp <= 0 || tally.ids.includes(enemy.id) || !reaches(enemy)) continue;
    tally.ids.push(enemy.id);
    teachEnemy(game, 'lure'); // Before the spores of the fallen ask for the same line.
    const dx = enemy.x - from.x, dy = enemy.y - from.y, d = Math.hypot(dx, dy) || 1;
    const nx = push?.x ?? dx / d, ny = push?.y ?? dy / d;
    if (hitEnemy(game, enemy, blowDamage(kind, game.time), 'lure', nx * 2.4, ny * 2.4) <= 0) continue;
    struck++;
    interruptWindup(game, enemy);
    if (enemy.hp > 0) enemy.openUntil = game.time + OPENING.struck;
  }
  if (!struck) return;
  const fallen = game.kills - before;
  tally.fallen += fallen;
  game.lured.kills += fallen;
  game.lured.best = Math.max(game.lured.best, tally.fallen);
  game.events.push('lure');
  if (tally.fallen >= 4 && fallen && game.time - (game.combatImpact?.at ?? -10) >= .6) {
    game.combatImpact = { at: game.time, strength: Math.min(1, tally.fallen / 8 + .25) };
    game.impactStop = .045;
    game.events.push('crowd-break');
  }
  if (fallen) {
    // One tally follows the attack instead of a number for every body.
    game.effects = game.effects.filter(e => !(e.kind === 'lure' && e.attacker === attacker.id));
    if (tally.fallen >= 2) effect(game, { kind: 'lure', attacker: attacker.id, x: from.x, y: from.y - 44, text: `유인 ${tally.fallen}`, tone: '#ffcf94', life: .9 });
  }
}
function nearestEnemy(game, maxDistance = Infinity) {
  let nearest = null,
    d = maxDistance;
  for (const enemy of game.enemies) {
    if (enemy.hp <= 0) continue;
    const next = Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y);
    if (next < d) {
      d = next;
      nearest = enemy;
    }
  }
  return nearest;
}
export function orbitPositions(game) {
  if (!game.ranks.orbit) return [];
  const s = stats(game);
  return Array.from({
    length: s.orbitCount
  }, (_, i) => {
    const a = game.time * 2.8 + game.landingCombo.orbitAngle + i * Math.PI * 2 / s.orbitCount;
    const shape=game.ranks.orbit>=3?game.orbitShape??ORBIT_IDENTITY:ORBIT_IDENTITY;
    const offset=orbitOffset(a,s.orbitRadius,shape);
    return {
      x: game.player.x + offset.x,
      y: game.player.y + offset.y,
      angle:a,radius:s.orbitRadius,shape,rushing:game.landingCombo.orbitRemaining>0 || game.landingCombo.orbitStep>0
    };
  });
}
function bladeSwing(game, angle, empowered = false) {
  return {age:0,angle,hit:false,hitIds:[],chargedHits:0,followups:bladeFollowups(game.ranks.sword),
    empowered};
}
function emberShot(game, s, angle, index, targetId, empowered = false) {
  return {
    ...(index>0 && emberHops(game.ranks.ember) ? {hopsLeft:emberHops(game.ranks.ember),hitIds:[]} : {}),
    empowered,x:game.player.x,y:game.player.y,vx:Math.cos(angle)*290,vy:Math.sin(angle)*290,targetId,life:2,
    damage:s.emberDamage*(empowered?1.45:1),
    blast:!game.ranks.wildfire && (empowered || !!game.ranks.comet || !!game.ranks.detonation),
    blastRadius:(game.ranks.detonation?(game.ranks.comet?90:72):56)+(empowered?18:0)
  };
}
// Help eight-direction keyboard aim without steering a projectile after launch.
// Prefer the smallest correction; a nearby side/rear enemy cannot steal the cast.
function signatureEmberAngle(game, angle) {
  let bestAngle=angle,bestError=Math.PI/8,bestDistance=Infinity;
  for (const enemy of game.enemies) {
    if (enemy.hp<=0) continue;
    const x=enemy.x-game.player.x,y=enemy.y-game.player.y,distance=Math.hypot(x,y);
    if (distance<1 || distance>420) continue;
    const candidate=Math.atan2(y,x),error=Math.abs(Math.atan2(Math.sin(candidate-angle),Math.cos(candidate-angle)));
    if (error>Math.PI/8) continue;
    if (error<bestError || (Math.abs(error-bestError)<1e-10 && distance<bestDistance)) {
      bestAngle=candidate;bestError=error;bestDistance=distance;
    }
  }
  return bestAngle;
}
function landingAttack(game, s) {
  const angle = queueLandingCombo(game);
  if (angle === null || game.shots.length >= LIMITS.shots) return;
  for (let i=0;i<s.emberCount && game.shots.length<LIMITS.shots;i++) {
    const aim=angle+(i-(s.emberCount-1)/2)*.26;
    game.shots.push(emberShot(game,s,aim,i,null,false));
  }
  game.events.push('ember-shot');
  game.player.cast=.4;
  game.player.castFacing=Math.cos(angle)>=0?1:-1;
  buildFeedback(game,'ember-launch',{x:game.player.x,y:game.player.y,angle,character:game.characterId,
    facing:Math.cos(angle)>=0?1:-1,empowered:false,evolved:!!game.ranks.comet,life:.12});
}
function releaseSignature(game, s) {
  const aim=game.signature.pending;
  if (!aim) return;
  game.signature.pending=null;
  if (!canReleaseSignature(game) || game.time >= RUN_SECONDS || game.bossDefeated) return;
  const id=game.characterId,p=game.player;
  // Keep a capped offensive pool from spending a charge without an attack.
  if (id !== 'grove' && game.shots.length >= LIMITS.shots) {
    game.events.push('signature-blocked'); return;
  }
  if (!consumeSignature(game,id)) return;
  const angle=Math.atan2(aim.y,aim.x);
  if (id === 'ash') {
    // An explicit strike takes priority over an unfinished automatic opening.
    game.swing=bladeSwing(game,angle,true);
    game.swordClock=s.swordCooldown;
    p.facing=aim.x>=0?1:-1;
  } else if (id === 'ember') {
    const fireAngle=signatureEmberAngle(game,angle);
    for (let i=0;i<s.emberCount && game.shots.length<LIMITS.shots;i++) {
      const spread=fireAngle+(i===0?0:(i%2?1:-1)*Math.ceil(i/2)*.26);
      game.shots.push(emberShot(game,s,spread,i,null,i===0));
    }
    // This is the chosen volley, so it also starts the ordinary cast interval.
    game.emberClock=game.ranks.detonation?1.25:.9;
    game.events.push('ember-shot');p.cast=.4;p.castFacing=Math.cos(fireAngle)>=0?1:-1;
    buildFeedback(game,'ember-launch',{x:p.x,y:p.y,angle:fireAngle,character:id,facing:p.castFacing,
      empowered:true,evolved:!!game.ranks.comet,life:.12});
  } else {
    Object.assign(game.signature,{guard:20,guardUntil:game.time+4,cooldownUntil:game.time+5});
    p.cast=.4;
    for (let i=0;i<8 && game.shots.length<LIMITS.shots;i++) {
      const a=angle+i*Math.PI/4,vx=Math.cos(a),vy=Math.sin(a);
      game.shots.push({kind:'rune-burst',x:p.x+vx*24,y:p.y+vy*24,vx:vx*260,vy:vy*260,
        life:1.2,turnAt:game.time+.4,damage:Math.round(s.orbitDamage*.45),hitIds:[]});
    }
  }
}
function updateWeapons(game, dt, s, beforeOrbit) {
  const p = game.player;
  game.swordClock -= dt;
  if (game.landingCombo.sword && !game.swing) {
    game.swing=bladeSwing(game,game.landingCombo.sword.angle);
    game.landingCombo.sword=null;
  }
  if (game.ranks.sword && !game.swing && game.swordClock <= 0) {
    const target = nearestEnemy(game, s.swordRange + 25);
    if (target) {
      const angle = Math.atan2(target.y - p.y, target.x - p.x);
      p.facing = Math.cos(angle) >= 0 ? 1 : -1;
      game.swing = bladeSwing(game,angle);
      game.swordClock = s.swordCooldown;
    }
  }
  if (game.swing) {
    const swing = game.swing;
    swing.age += dt;
    if (swing.age >= .18 && !swing.hit) {
      swing.hit = true;
      game.events.push('swing');
      const range = s.swordRange + (swing.empowered ? 25 : 0);
      const damage = s.swordDamage * (swing.empowered ? 1.6 : 1);
      let hits = 0;
      effect(game, {
        kind: 'slash',
        x: p.x,
        y: p.y,
        angle: swing.angle,
        range,
        empowered: swing.empowered,
        halfAngle: s.swordHalfAngle,
        branch: specializationFor(game, 'sword'),
        evolved: !!game.ranks.dawn,
        life: .22
      });
      for (const enemy of game.enemies) {
        const dx = enemy.x - p.x,
          dy = enemy.y - p.y,
          d = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx) - swing.angle;
        if (d <= range + enemy.radius && Math.cos(angle) > Math.cos(s.swordHalfAngle)) {
          const push = swing.empowered ? 2 : 1;
          if (hitEnemy(game, enemy, damage, 'sword', dx / (d || 1) * push, dy / (d || 1) * push) > 0) {
            hits++;
            swing.hitIds.push(enemy.id);
          }
        }
      }
      if (!swing.empowered) {
        swing.chargedHits = Math.min(3, hits);
        chargeBlade(game, swing.chargedHits);
      }
      const fan = swing.empowered;
      const angles = fan ? game.ranks.dawn ? [0, -.3, .3, -.6, .6] : [0, -.32, .32] : game.ranks.dawn ? [0] : [];
      for (const offset of angles) {
        if (game.shots.length >= LIMITS.shots) break;
        const vx = Math.cos(swing.angle + offset),
          vy = Math.sin(swing.angle + offset);
        game.shots.push({
          kind: 'crescent',
          x: p.x + vx * 40,
          y: p.y + vy * 40,
          vx: vx * (fan ? 380 : 330),
          vy: vy * (fan ? 380 : 330),
          life: fan && game.ranks.dawn ? 1.4 : .85,
          damage: Math.round(s.swordDamage * (fan && game.ranks.dawn ? .25 : .65)),
          hitIds: [],
          charged: fan,
          turnAt: fan && game.ranks.dawn ? game.time + .42 : null
        });
      }
    }
    for (const beat of swing.followups ?? []) {
      if (!beat.prepared && swing.age >= beat.prepareAt) {
        beat.prepared = true;
        const target = game.enemies.filter(enemy => {
          if (enemy.hp <= 0 || enemy.boss && enemy.entrance > 0 || swing.hitIds.includes(enemy.id)) return false;
          const dx = enemy.x - p.x, dy = enemy.y - p.y;
          return Math.hypot(dx, dy) <= s.swordRange + enemy.radius && Math.cos(Math.atan2(dy, dx) - swing.angle) >= 0;
        }).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
        if (target) {
          beat.targetId = target.id;
          beat.angle = Math.atan2(target.y - p.y, target.x - p.x);
          p.facing = Math.cos(beat.angle) >= 0 ? 1 : -1;
        }
      }
      if (!beat.resolved && swing.age >= beat.at) {
        beat.resolved = true;
        if (beat.targetId === null) continue;
        const target = game.enemies.find(enemy => enemy.id === beat.targetId);
        const halfAngle = Math.min(.38, s.swordHalfAngle);
        game.events.push('swing');
        effect(game, {kind: 'slash', x: p.x, y: p.y, angle: beat.angle,
          range: s.swordRange, halfAngle, precise: true, direction: beat.direction,
          evolved: !!game.ranks.dawn, life: .16});
        if (!target || target.hp <= 0 || swing.hitIds.includes(target.id)) continue;
        const dx = target.x - p.x, dy = target.y - p.y, distance = Math.hypot(dx, dy);
        // The aim locks during the visible regrip; a target can leave its path.
        if (distance > s.swordRange + target.radius || Math.cos(Math.atan2(dy, dx) - beat.angle) <= Math.cos(halfAngle)) continue;
        if (hitEnemy(game, target, s.swordDamage, 'sword', dx / (distance || 1), dy / (distance || 1)) > 0) {
          swing.hitIds.push(target.id);
          if (!swing.empowered && swing.chargedHits < 3) {
            swing.chargedHits++;
            chargeBlade(game, 1);
          }
        }
      }
    }
    if (swing.age > BLADE_END) game.swing = null;
  }
  if (game.ranks.ember) {
    game.emberClock -= dt * (game.relics.includes('sail') && p.moving ? 1.35 : 1);
    if (game.emberClock <= 0) {
      const targets = game.enemies.filter(e => e.hp > 0).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
      if (targets.length && game.shots.length < LIMITS.shots) {
        game.emberClock = game.ranks.detonation ? 1.25 : .9;
        game.events.push('ember-shot');
        p.cast = .4;
        p.castFacing = targets[0].x < p.x ? -1 : 1;
        if (!p.moving) p.facing = p.castFacing;
        for (let i = 0; i < s.emberCount && game.shots.length < LIMITS.shots; i++) {
          const target = targets[i % targets.length],
            a = Math.atan2(target.y - p.y, target.x - p.x);
          if (i === 0) buildFeedback(game, 'ember-launch', {
            x: p.x, y: p.y, angle: a, character: game.characterId, facing: p.castFacing,
            evolved: !!game.ranks.comet, life: .12
          });
          game.shots.push(emberShot(game,s,a,i,target.id));
        }
      }
    }
  }
  const fragments = [];
  for (const shot of game.shots) {
    if (shot.turnAt && game.time >= shot.turnAt) {
      if (!shot.returning) { shot.returning = true; shot.hitIds = []; }
      const dx = p.x - shot.x, dy = p.y - shot.y, distance = Math.hypot(dx, dy);
      if (distance <= 20) { shot.life = 0; continue; }
      shot.vx = dx / distance * 420; shot.vy = dy / distance * 420;
    }
    const target = shot.targetId == null ? null : game.enemies.find(e => e.id === shot.targetId && e.hp > 0);
    if (target) {
      const a = Math.atan2(target.y - shot.y, target.x - shot.x);
      const speed=shot.kind==='ember-hop'?360:290;
      shot.vx = Math.cos(a) * speed;
      shot.vy = Math.sin(a) * speed;
    }
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    shot.life -= dt;
    if (shot.life <= 0) continue;
    const wave = shot.kind === 'crescent', rune = shot.kind === 'rune-burst', piercing = wave || rune, girth = wave ? 22 : rune ? 14 : 7;
    for (const enemy of game.enemies) {
      // Most of the field is nowhere near; look closer only at what could touch.
      const reach = enemy.radius + girth;
      if (Math.abs(shot.x - enemy.x) >= reach || Math.abs(shot.y - enemy.y) >= reach) continue;
      if (enemy.hp > 0 && enemy.id !== shot.ignoreId && (shot.hopsLeft===undefined || !shot.hitIds.includes(enemy.id)) && (!piercing || shot.hitIds.length < (rune ? 3 : 8) && !shot.hitIds.includes(enemy.id)) && Math.hypot(shot.x - enemy.x, shot.y - enemy.y) < reach) {
        if (shot.blast) {
          effect(game, {
            kind: 'ember-burst',
            x: shot.x,
            y: shot.y,
            range: shot.blastRadius ?? 56,
            concentrated: !!game.ranks.detonation,
            life: .3
          });
          if (game.ranks.detonation) game.events.push('ember-impact');
          const victims=game.enemies.filter(other=>other.id!==shot.ignoreId && Math.hypot(other.x-shot.x,other.y-shot.y)<=(shot.blastRadius??56)+other.radius);
          if(shot.hopsLeft!==undefined)shot.hitIds.push(...victims.map(other=>other.id));
          for (const other of victims) {
            const dx = other.x - shot.x, dy = other.y - shot.y, distance = Math.hypot(dx, dy);
            if (distance > (shot.blastRadius ?? 56) + other.radius) continue;
            // A blast reacts away from its center. This is visual direction;
            // the existing area-damage attack still adds no physical knockback.
            const angle = distance > .01 ? Math.atan2(dy, dx) : Math.atan2(shot.vy, shot.vx);
            hitEnemy(game, other, shot.damage, 'ember', 0, 0, false, angle);
          }
        } else {
          const speed=wave?330:rune?260:shot.kind==='ember-hop'?360:290;
          if(shot.hopsLeft!==undefined)shot.hitIds.push(enemy.id);
          hitEnemy(game, enemy, shot.damage, rune ? 'orbit' : wave ? 'sword' : 'ember', shot.vx/speed,shot.vy/speed);
        }
        if (shot.empowered && !piercing) {
          const angle = Math.atan2(shot.vy, shot.vx);
          for (const offset of [0, -.55, .55]) {
            if (game.shots.length + fragments.length >= LIMITS.shots) break;
            const vx = Math.cos(angle + offset), vy = Math.sin(angle + offset);
            fragments.push({kind:'ember-splinter',x:shot.x+vx*18,y:shot.y+vy*18,vx:vx*360,vy:vy*360,life:.6,damage:shot.damage*.5,ignoreId:enemy.id,blast:!!game.ranks.comet&&!game.ranks.wildfire,blastRadius:48});
          }
        }
        if (shot.empowered && game.ranks.wildfire) {
          // Charged wildfire extends its burn; it keeps its damage-over-time identity.
          for (const other of game.enemies) if (other.hp > 0 && (!other.boss || other.entrance <= 0) && Math.hypot(other.x - shot.x, other.y - shot.y) <= 74 + other.radius) {
            other.burn = {until: game.time + 3, next: other.burn?.next ?? game.time + .5, damage: (game.ranks.comet ? 22 : 12) * (game.relics.includes('coal') ? 1.5 : 1)};
            buildFeedback(game, 'fire-link', {x: shot.x, y: shot.y - 18, toX: other.x, toY: other.y - 18, life: .32}, .02);
          }
          game.events.push('fire-spread');
        }
        if (piercing) {
          shot.hitIds.push(enemy.id);
          // A guard rune can strike three targets on each leg. Reaching that
          // cap turns it back early; returning never revisits the same victim.
          if (rune && shot.turnAt && shot.hitIds.length >= 3) {
            if (!shot.returning) shot.turnAt=game.time; else shot.life=0;
            break;
          }
          if (shot.turnAt || shot.hitIds.length < (rune ? 3 : 8)) continue;
        }
        if(continueEmber(game,shot))break;
        shot.life = 0;
        break;
      }
    }
  }
  const heads=orbitPositions(game);
  const arc=game.landingCombo.orbitStep>0?dt*2.8+game.landingCombo.orbitStep:0;
  for (const orb of sweptOrbitHeads(heads,beforeOrbit,p,arc)) {
    for (const enemy of game.enemies) {
      if (enemy.hp > 0 && game.time - enemy.orbAt > .4 && Math.hypot(orb.x - enemy.x, orb.y - enemy.y) < enemy.radius + 12) {
        const dx = enemy.x - p.x,
          dy = enemy.y - p.y,
          d = Math.hypot(dx, dy) || 1;
        enemy.orbAt = game.time;
        if (hitEnemy(game, enemy, s.orbitDamage, 'orbit', dx / d * (game.ranks.bulwark ? 3.24 : 1.8), dy / d * (game.ranks.bulwark ? 3.24 : 1.8)) > 0) {
          chargeRune(game);
          buildFeedback(game, 'rune-touch', { x: orb.x, y: orb.y, angle: Math.atan2(orb.y - p.y, orb.x - p.x) + Math.PI / 2,
            branch: specializationFor(game, 'orbit'), life: .14 }, .055);
        }
        game.events.push('rune-hit');
        if (game.characterId === 'grove' && p.cast <= 0) p.cast = .4;
      }
    }
  }
  if (game.ranks.lunar) {
    game.pulseClock -= dt;
    if (game.pulseClock <= 0) {
      game.pulseClock = 2.8;
      p.cast = .4;
      effect(game, {
        kind: 'lunar-pulse',
        x: p.x,
        y: p.y,
        range: 130,
        life: .35
      });
      game.events.push('pulse');
      for (const enemy of game.enemies) {
        const dx = enemy.x - p.x,
          dy = enemy.y - p.y,
          d = Math.hypot(dx, dy);
        if (d <= 130 + enemy.radius) {
          hitEnemy(game, enemy, Math.round(s.orbitDamage * .6), 'orbit', dx / (d || 1) * 3, dy / (d || 1) * 3);
        }
      }
    }
  }
  // Burn deals bounded half-second ticks; spread starts a new timer, never recursive damage.
  for (const enemy of game.enemies) {
    if (enemy.hp > 0 && enemy.burn && game.time <= enemy.burn.until && game.time >= enemy.burn.next) {
      enemy.burn.next += .5;
      hitEnemy(game, enemy, enemy.burn.damage * .5, 'ember', 0, 0, true);
    }
    if (enemy.burn && game.time > enemy.burn.until) enemy.burn = null;
  }
  game.shots = game.shots.filter(s => s.life > 0).concat(fragments);
  game.enemies = game.enemies.filter(e => e.hp > 0);
}
function hurtPlayer(game, damage, source = 'contact', origin) {
  const p = game.player;
  // The sovereign's fall ends the night; nothing in the same moment undoes it.
  if (game.bossDefeated || p.invincible > 0 || game.time < game.burst.iframesUntil) return;
  damage *= (1 - getCharacter(game.characterId).armor) * (game.ranks.bulwark ? .85 : 1) * vowStats(game.vow).damage;
  damage = absorbDamage(game, damage);
  if (damage <= 0) { p.invincible = .85; return; }
  const beforeHp = p.hp;
  p.hurt = .24;
  game.damageTaken[source] += Math.min(p.hp, damage);
  game.lastHurt = source;
  p.hp = Math.max(0, p.hp - damage);
  p.impact = recordPlayerImpact(game, beforeHp, source, origin);
  p.invincible = .85;
  game.events.push('hurt');
  if (p.hp <= 0) {
    game.phase = 'ended';
    game.outcome = 'defeat';
  } else if (game.relics.includes('briar') && game.time >= game.relicClock) {
    game.relicClock = game.time + 6;
    effect(game, { kind: 'briar-pulse', x: p.x, y: p.y, range: 110, life: .4 });
    game.events.push('pulse');
    for (const enemy of game.enemies) {
      const dx = enemy.x - p.x, dy = enemy.y - p.y, d = Math.hypot(dx, dy);
      if (d <= 110 + enemy.radius) hitEnemy(game, enemy, 35, 'relic', dx / (d || 1) * 3, dy / (d || 1) * 3);
    }
  }
  if (source === 'contact') recoil(game);
}
// Room to breathe after a touch, for a companion who fights from a distance.
function recoil(game) {
  const reach = getCharacter(game.characterId).recoil, p = game.player;
  if (!reach || game.phase !== 'playing') return;
  effect(game, { kind: 'ember-burst', x: p.x, y: p.y, range: reach * .75, life: .3 });
  for (const enemy of game.enemies) {
    const dx = enemy.x - p.x, dy = enemy.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d >= reach || enemy.boss || enemy.elite || enemy.hunt || enemy.slam) continue;
    // Knockback fades at twelve a second, so this carries each one to the edge.
    enemy.knockX = dx / d * (reach - d) * 12; enemy.knockY = dy / d * (reach - d) * 12;
  }
}
function updateSlam(game, enemy, dt, distance) {
  if (enemy.champion && enemy.champion !== 'root' || !enemy.elite && enemy.type !== 2) return false;
  const rule = slamRule(enemy);
  enemy.attackClock -= dt;
  if (!enemy.slam && enemy.attackClock <= 0 && distance < (enemy.elite ? 220 : 150) && (enemy.elite || activeThreats(game) < 3 && slammers(game) < game.night.slams)) {
    if (!enemy.elite) teachEnemy(game, 'giant');
    enemy.slam = {
      x: game.player.x,
      y: game.player.y,
      age: 0,
      hit: false
    };
    enemy.knockX = 0;
    enemy.knockY = 0;
    Object.assign(enemy.slam, { radius: rule.radius, windup: rule.windup, recovery: rule.recovery });
    game.events.push('warning');
  }
  if (!enemy.slam) return false;
  const slam = enemy.slam;
  slam.age += dt;
  if (slam.age >= rule.windup && !slam.hit) {
    slam.hit = true;
    game.events.push('slam');
    effect(game, {
      kind: 'slam',
      x: slam.x,
      y: slam.y,
      fromX: enemy.x,
      fromY: enemy.y,
      range: rule.radius,
      life: .38
    });
    strikeCrowd(game, enemy, enemy.elite ? 'root' : 'slam', null, other => Math.hypot(other.x - slam.x, other.y - slam.y) <= rule.radius + other.radius * .7, null, slam);
    if (Math.hypot(game.player.x - slam.x, game.player.y - slam.y) <= rule.radius + 12) hurtPlayer(game, rule.damage, 'slam', slam);
  }
  if (slam.age >= rule.windup + rule.recovery) {
    enemy.slam = null;
    enemy.attackClock = rule.cooldown;
  }
  return true;
}
export function updateGame(game, dt, input = {
  x: 0,
  y: 0
}) {
  if (game.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return;
  dt = Math.min(dt, 1 / 30);
  if (input.signature && canReleaseSignature(game)) {
    let x=Number.isFinite(input.signature.x)?input.signature.x:0,
      y=Number.isFinite(input.signature.y)?input.signature.y:0;
    if (Math.hypot(x,y)<.01) {x=game.burst.aimX;y=game.burst.aimY;}
    const length=Math.hypot(x,y)||1;
    game.signature.pending={x:x/length,y:y/length};
  }
  // A request made during the short contact stop remains a real queued action.
  if (input.burst) startBurst(game,input.burst);
  if (game.impactStop > 0) {
    const stopped = Math.min(dt, game.impactStop);
    game.impactStop -= stopped; dt -= stopped;
    if (dt < 1e-9) return;
  }
  const beforeOrbit=game.landingCombo.orbitRemaining>0 ? {
    x:game.player.x,y:game.player.y,heads:orbitPositions(game).map(head=>({...head,shape:{...head.shape}}))
  } : null;
  game.time = Math.min(RUN_SECONDS, game.time + dt);
  releaseSignature(game,stats(game));
  if (game.eliteFinish && game.time - game.eliteFinish.at >= game.eliteFinish.life) game.eliteFinish = null;
  const danger = curseActive(game) ? 1.25 : 1;
  const p = game.player,
    s = stats(game),
    length = Math.hypot(input.x, input.y) || 1;
  const ix = (Number.isFinite(input.x) ? input.x : 0) / Math.max(1, length),
    iy = (Number.isFinite(input.y) ? input.y : 0) / Math.max(1, length);
  if(Math.hypot(ix,iy)>.05&&!game.burst.active){game.burst.aimX=ix;game.burst.aimY=iy;}
  const burstStep=advanceBurst(game,dt);
  if(!burstStep){p.x += ix * s.speed * dt;p.y += iy * s.speed * dt;}
  const moveX=burstStep?.x??ix,moveY=burstStep?.y??iy;
  p.moving = !!burstStep || Math.hypot(ix, iy) > .05;
  // Travel and aim can differ while kiting; ground marks follow travel.
  p.moveX = moveX;
  p.moveY = moveY;
  advanceOrbitShape(game,dt,ix,iy,!!burstStep);
  advanceLandingCombo(game,dt);
  advanceSignature(game, burstStep ? 0 : Math.hypot(ix, iy) * s.speed * dt);
  // Animation follows travelled distance, including partial touch-stick input.
  if (p.moving) p.walk += (burstStep?.distance ?? Math.hypot(ix, iy) * s.speed * dt) / 168;
  if (Math.abs(moveX) > .05 && !game.swing) p.facing = moveX > 0 ? 1 : -1;
  p.invincible = Math.max(0, p.invincible - dt);
  p.hurt = Math.max(0, p.hurt - dt);
  p.cast = Math.max(0, p.cast - dt);
  if (!p.cast) p.castFacing = null;
  game.spawnClock -= dt;
  if (game.time >= BOSS.arrival && !game.bossSpawned) spawnBoss(game);
  updateSwarms(game, dt, spawnEnemy, LIMITS.enemies);
  updateWisps(game, dt, spawnEnemy);
  if (game.spawnClock <= 0) {
    spawnOpening(game, spawnEnemy);
    const { interval, count } = spawnPlan(game);
    game.spawnClock = interval;
    for (let i = 0; i < count; i++) {
      const roll = game.rng();
      spawnEnemy(game, enemyTypeAt(game.time, roll, game.night.waves));
    }
  }
  if (game.time >= game.nextElite && !game.bossSpawned && game.time >= game.championBreatherUntil && !game.enemies.some(e => e.champion && e.hp > 0)) {
    if (spawnChampion(game, Math.round(game.nextElite / 60) - 1)) game.nextElite += 60;
  }
  // Repel only neighbors in adjacent spatial buckets; retain individual silhouettes.
  const strike = (...blow) => strikeCrowd(game, ...blow);
  const buckets = new Map();
  for (const e of game.enemies) {
    const k = bucketOf(Math.floor(e.x / 56), Math.floor(e.y / 56)), near = buckets.get(k);
    if (near) near.push(e); else buckets.set(k, [e]);
  }
  for (const e of game.enemies) {
    if (e.hp <= 0) continue;
    const dx = p.x - e.x,
      dy = p.y - e.y,
      d = Math.hypot(dx, dy) || 1;
    let pushX = 0,
      pushY = 0;
    if (e.boss) {
      updateBoss(game, e, dt, hurtPlayer, effect, strike);
      e.hit = Math.max(0, e.hit - dt);
      if (game.phase === 'ended') return;
      continue;
    }
    const attacking = e.interruptedUntil > game.time || updateChampionBloom(game, e, dt) || updateHound(game, e, dt, hurtPlayer, strike) || updateSlam(game, e, dt, d);
    if (game.phase === 'ended') return;
    const gx = Math.floor(e.x / 56),
      gy = Math.floor(e.y / 56);
    for (let x = gx - 1; x <= gx + 1; x++) for (let y = gy - 1; y <= gy + 1; y++) for (const other of buckets.get(bucketOf(x, y)) ?? NOBODY) {
      if (e === other) continue;
      const ox = e.x - other.x,
        oy = e.y - other.y,
        od = Math.hypot(ox, oy),
        min = (e.radius + other.radius) * .85;
      if (od > 0 && od < min) {
        pushX += ox / od * (min - od) * 3;
        pushY += oy / od * (min - od) * 3;
      }
    }
    if (!attacking) {
      const fromX = e.x, fromY = e.y;
      if (e.march && game.time >= e.march.until) e.march = null;
      const circling = prowl(e, dx, dy, d, dt), direction = e.wisp ? flee(e, dx, dy, d, game.time) : e.march ?? circling ?? {x:dx/d,y:dy/d};
      const travelSpeed = e.wisp ? s.speed * WISP.pace : e.march ? e.march.speed : e.speed * (circling ? PROWL.pace : 1);
      e.x += (direction.x * travelSpeed * danger * (e.slowUntil > game.time ? .7 : 1) + pushX + e.knockX) * dt;
      e.y += (direction.y * travelSpeed * danger * (e.slowUntil > game.time ? .7 : 1) + pushY + e.knockY) * dt;
      e.walk = (e.walk ?? 0) + Math.hypot(e.x - fromX, e.y - fromY);
    }
    e.knockX *= Math.exp(-12 * dt);
    e.knockY *= Math.exp(-12 * dt);
    e.hit = Math.max(0, e.hit - dt);
    // Distant enemies return outside the active ring rather than consuming all slots.
    if (d > 1200) {
      const a = game.rng() * Math.PI * 2;
      e.x = p.x + Math.cos(a) * game.spawnRadius;
      e.y = p.y + Math.sin(a) * game.spawnRadius;
      e.march = null; e.hunt = null; e.slam = null; e.huntClock = 2; e.attackClock = 2.2;
    }
    if (!attacking && !e.wisp && Math.hypot(p.x - e.x, p.y - e.y) < e.radius + 12) {
      hurtPlayer(game, e.damage * danger, 'contact', e);
      if (game.phase === 'ended') return;
    }
  }
  updateSpores(game, dt, hurtPlayer);
  if (game.phase === 'ended') return;
  updateThorns(game, dt, hurtPlayer);
  if (game.phase === 'ended') return;
  const killsBefore = game.kills, elitesBefore = game.eliteKills;
  if (burstStep) {
    // The rush of air clears any spores it passes through.
    const spores = game.spores.length;
    game.spores = game.spores.filter(s => burstDistance(game.burst, s.x, s.y) > BURST.width + sporeRule(s).radius * .6);
    if (game.spores.length < spores) game.events.push('scatter');
    const source=getCharacter(game.characterId).weapon,b=game.burst;
    const damage=s[`${source}Damage`]*BURST.damage;
    for(const enemy of game.enemies) if(enemy.hp>0&&!b.hitIds.includes(enemy.id)&&burstDistance(b,enemy.x,enemy.y)<=BURST.width+enemy.radius) {
      const before=game.kills, caught=preparing(enemy);
      if(hitEnemy(game,enemy,damage,source,b.x*1.6,b.y*1.6)>0) {
        b.hitIds.push(enemy.id);
        // Felled mid-preparation is cut short too, however strong the blow was.
        if (game.time < RUN_SECONDS && (interruptWindup(game,enemy) || caught && enemy.hp<=0)) {
          b.interrupts++; refundBurst(game); game.events.push('interrupt');
          effect(game,{kind:'interrupt',x:enemy.x,y:enemy.y-enemy.size*.9-26,text:'끊음',tone:'#fff0c2',life:.5});
        }
      }
      b.kills+=game.kills-before;
    }
  }
  // Harvest the landing, once. Confirmed breakthrough kills have already
  // dropped their normal loot; automatic attacks below do not join this pulse.
  if (burstStep && !game.burst.active && !game.bossDefeated && game.time < RUN_SECONDS) {
    for (const gem of game.gems)
      if (Math.hypot(gem.x-p.x,gem.y-p.y) <= BURST.recallRadius) gem.recalled=true;
    landingAttack(game,s);
  }
  updateWeapons(game, dt, s, beforeOrbit);
  const burstKills = game.kills - killsBefore;
  if ((burstKills >= 5 || game.eliteKills > elitesBefore) && game.time - (game.combatImpact?.at ?? -10) >= .6) {
    game.combatImpact = {at:game.time,strength:Math.min(1,burstKills/8+.25)};
    game.impactStop = .045;
    game.events.push('crowd-break');
  }
  if (game.bossDefeated) {
    game.phase = 'ended';
    game.outcome = 'victory';
    game.thorns = [];
    game.spores = [];
    return;
  }
  updateField(game, dt);
  game.remnants.forEach(remnant => remnant.age += dt);
  game.remnants = game.remnants.filter(remnant => remnant.age < remnant.life);
  for (const gem of game.gems) {
    gem.age += dt;
    const dx = p.x - gem.x,
      dy = p.y - gem.y,
      d = Math.hypot(dx, dy);
    // Once ordinary pickup catches a gem, a fast build cannot strand it by
    // stepping outside the radius. This creates no new loot or wider pickup.
    if (d < s.magnet) gem.attracted = true;
    if (gem.recalled || gem.attracted) {
      const pull = Math.max(s.speed + 60, 220 + (s.magnet - d) * 5);
      const step = Math.min(d, (gem.recalled ? Math.max(500,pull) : pull) * dt);
      gem.x += dx / (d || 1) * step;
      gem.y += dy / (d || 1) * step;
    }
    if (Math.hypot(p.x - gem.x, p.y - gem.y) < 16) {
      // Bonuses add; round at hundredths so 15% never drifts across level thresholds.
      game.xp = Math.round((game.xp + gem.value * (keepsakeXpMultiplier(game) + vowStats(game.vow).xpBonus)) * 100) / 100;
      if (game.relics.includes('dew')) {
        game.dewXp += gem.value;
        const charges = Math.floor(game.dewXp / 30);
        game.dewXp %= 30;
        if (charges) healPlayer(game, charges * 3, 'relic');
      }
      gem.collected = true;
      game.pickup = { at: game.time, value: gem.value };
      game.events.push('xp');
    }
  }
  game.gems = game.gems.filter(g => !g.collected);
  game.effects.forEach(e => e.age += dt);
  game.effects = game.effects.filter(e => e.age < e.life);
  if (game.time >= RUN_SECONDS) {
    game.phase = 'ended';
    game.outcome = 'survived';
    return;
  }
  updateEncounters(game, dt);
  if (game.phase === 'playing') checkLevel(game);
}
