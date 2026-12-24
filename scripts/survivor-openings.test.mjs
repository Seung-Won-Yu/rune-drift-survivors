import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, startGame, updateGame, spawnEnemy, spawnChampion, spawnBoss, stats, SLAM, LIMITS } from '../src/survivor/game.js';
import { OPENING, BARK, blowDamage, openLeft } from '../src/survivor/openings.js';
import { GIANT, HOUND, PROWL, LESSON_GAP, leaveSpores, teachEnemy } from '../src/survivor/enemies.js';
import { CHAMPION_HUNT } from '../src/survivor/champions.js';
import { BURST } from '../src/survivor/burst.js';
import { BOSS, nextPattern } from '../src/survivor/boss.js';
import { CHAMPION_STAGE } from '../src/survivor/swarms.js';
import { WISP } from '../src/survivor/wisps.js';
import { NIGHTS, SOVEREIGN_RITES } from '../src/survivor/nights.js';

const run = (id = 'ash', night) => { const g = createGame(42, id, 'none', null, { night }); startGame(g); Object.assign(g, { spawnClock: 999, nextElite: 999, xpNeed: 99999, swordClock: 999, emberClock: 999, pulseClock: 999 }); g.ranks.orbit = 0; g.swarms.opening = true; g.night.swarms = []; g.night.wisps = []; return g; };
const frames = (g, n, input = { x: 0, y: 0 }) => { for (let i = 0; i < n; i++) updateGame(g, 1 / 60, input); };
const still = (g, type, x, y, hp = 1000) => Object.assign(spawnEnemy(g, type, false, { x, y }), { speed: 0, damage: 0, hp, maxHp: hp, huntClock: 999, attackClock: 999 });

test('a giant strikes every creature in its circle and leaves the survivors open, the player unharmed outside it', () => {
  const g = run(); g.player.x = 200;
  const giant = still(g, 2, 0, -90), inside = still(g, 0, 20, 0), hound = still(g, 1, -20, 10), outside = still(g, 0, 0, 140), weak = still(g, 0, -10, -20, 5);
  hound.hunt = { x: hound.x, y: hound.y, angle: Math.PI, age: .1, hit: false, tally: { ids: [], fallen: 0 } };
  giant.slam = { x: 0, y: 0, age: GIANT.windup - .01, hit: false, radius: GIANT.radius, windup: GIANT.windup, recovery: GIANT.recovery };
  frames(g, 1);
  assert.ok(Math.abs(1000 - inside.hp - blowDamage('slam', g.time)) < 1e-6);
  assert.equal(outside.hp, 1000); assert.equal(giant.hp, 1000); assert.equal(g.player.hp, 100);
  assert.equal(weak.hp <= 0, true); assert.deepEqual([g.kills, g.lured.kills, g.lured.best], [1, 1, 1]);
  assert.equal(hound.hunt, null, 'a struck creature loses the attack it was preparing');
  assert.ok(openLeft(inside, g.time) > OPENING.struck - .1); assert.equal(openLeft(outside, g.time), 0);
  assert.ok(openLeft(giant, g.time) > GIANT.recovery - .1, 'the attacker is open while its club is down');
  assert.ok(g.enemyLessons.includes('lure')); assert.ok(g.damageDealt.lure > 0);
});
test('a lunge runs down each creature on its line once and grants the ordinary loot', () => {
  const g = run(); g.player.y = 160;
  const hound = still(g, 1, -150, 0), near = still(g, 0, -90, 4), far = still(g, 0, -20, -6), beside = still(g, 0, -90, 70), prey = still(g, 0, -60, 0, 1);
  hound.hunt = { x: -150, y: 0, angle: 0, age: HOUND.windup - .01, hit: false, tally: { ids: [], fallen: 0 } };
  frames(g, 30);
  for (const e of [near, far]) assert.ok(Math.abs(1000 - e.hp - blowDamage('hunt', 0)) < .1, 'one blow only');
  assert.equal(beside.hp, 1000); assert.equal(g.kills, 1); assert.equal(g.gems.reduce((sum, gem) => sum + gem.value, 0), prey.xp);
  assert.equal(g.player.hp, 100);
});
test('weapons cut deeper into an opening, bark turns them aside otherwise, and fire ignores bark', () => {
  const blow = (type, prepare = () => {}) => {
    const g = run(), e = still(g, type, 60, 0); prepare(e, g);
    updateGame(g, 1 / 60, { x: 0, y: 0, burst: { x: 1, y: 0 } }); frames(g, 14);
    return { dealt: (1000 - e.hp) / (stats(g).swordDamage * BURST.damage), g };
  };
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
  near(blow(0).dealt, 1); near(blow(2).dealt, BARK);
  const opened = blow(2, (e, g) => { e.openUntil = g.time + 5; });
  near(opened.dealt, OPENING.damage); near(opened.g.lured.open, 1000 - opened.g.enemies[0].hp);
  assert.ok(opened.g.enemyLessons.includes('opening'));
  const burnt = type => { const g = run('ember'), e = still(g, type, 300, 0); e.burn = { until: 9, next: 0, damage: 10 }; frames(g, 2); return 1000 - e.hp; };
  assert.ok(burnt(2) > 0); near(burnt(2), burnt(0));
});
test('champions and the sovereign are open only after they commit', () => {
  const at = (enemy, left) => assert.ok(Math.abs(openLeft(enemy, 10) - left) < 1e-9, JSON.stringify(enemy));
  at({ champion: 'fang', hunt: { age: CHAMPION_HUNT.windup } }, 0);
  at({ champion: 'fang', hunt: { age: CHAMPION_HUNT.windup + CHAMPION_HUNT.duration } }, CHAMPION_HUNT.recovery);
  at({ champion: 'bloom', bloomUntil: 11 }, 1); at({ champion: 'root', slam: { age: .5, hit: false } }, 0);
  at({ champion: 'root', slam: { age: SLAM.windup, hit: true, windup: SLAM.windup, recovery: SLAM.recovery } }, SLAM.recovery);
  at({ boss: true, pattern: { kind: 'charge', age: BOSS.windup } }, 0);
  at({ boss: true, pattern: { kind: 'charge', age: BOSS.windup + BOSS.chargeDuration } }, BOSS.recovery);
  at({ boss: true, pattern: { kind: 'quake', age: BOSS.windup + .1 } }, 0);
});
test('cutting a warning short returns the breakthrough sooner and its rush clears spores', () => {
  const g = run(), giant = still(g, 2, 70, 0);
  giant.slam = { x: 300, y: 300, age: .2, hit: false, radius: GIANT.radius, windup: GIANT.windup, recovery: GIANT.recovery };
  g.spores = [{ x: 60, y: 10, age: 0 }, { x: 60, y: 200, age: 0 }];
  updateGame(g, 1 / 60, { x: 0, y: 0, burst: { x: 1, y: 0 } }); frames(g, 14);
  assert.equal(g.burst.interrupts, 1); assert.ok(openLeft(giant, g.time) > 0);
  assert.ok(Math.abs(g.burst.readyAt - g.burst.startedAt - (BURST.cooldown - BURST.refund)) < 1e-9);
  assert.equal(g.spores.length, 1); assert.equal(g.spores[0].y, 200);
});
test('hounds circle outside reach before they commit while mushrooms walk straight in', () => {
  const g = run(), hound = spawnEnemy(g, 1, false, { x: 200, y: 0 }), mushroom = spawnEnemy(g, 0, false, { x: -200, y: 0 });
  hound.huntClock = 99; g.player.invincible = 999;
  frames(g, 110); const d = Math.hypot(hound.x, hound.y);
  assert.ok(d > PROWL.ring - 30 && d < PROWL.reach, `${d}`); assert.ok(Math.abs(hound.y) > 60, 'it moves around, not in');
  assert.ok(Math.abs(mushroom.y) < 1e-6 && mushroom.x > -150);
  frames(g, 150); assert.ok(Math.hypot(hound.x, hound.y) < 90, 'the ring always ends in an approach');
});
test('a champion left alive holds the stage for a while, never the whole night', () => {
  for (const [age, arrives] of [[CHAMPION_STAGE - 1, false], [CHAMPION_STAGE + 1, true]]) {
    const g = run(); g.time = 100; g.night.swarms = [{ at: 100.01, count: 6, speed: 60 }];
    const champion = spawnChampion(g, 0); champion.bornAt = g.time - age; champion.x = 900;
    frames(g, 2); assert.equal(!!g.swarms.active, arrives, `${age}`);
  }
});
test('the sovereign keeps its two attacks until half health, then borrows the manners of its night', () => {
  const order = (sovereign, enraged) => { const boss = { attackIndex: 0, enraged }; return Array.from({ length: 6 }, () => nextPattern({ night: { sovereign } }, boss)).join(' '); };
  const plain = 'charge thorns charge thorns charge thorns';
  for (const rite of [null, 'hunt', 'spore', 'giant']) assert.equal(order(rite, false), plain);
  assert.equal(order(null, true), plain); assert.equal(order('spore', true), plain);
  assert.equal(order('hunt', true), 'charge charge thorns charge charge thorns');
  assert.equal(order('giant', true), 'charge thorns quake charge thorns quake');
  assert.deepEqual(Object.keys(NIGHTS).map(id => createGame(1, 'ash', 'none', null, { night: id }).night.sovereign), [null, 'hunt', 'spore', 'giant']);
  assert.equal(createGame(1).night.sovereign, null); assert.deepEqual(Object.keys(SOVEREIGN_RITES), ['hunt', 'spore', 'giant']);
});
test('sovereign rites use full warnings, hurt only where they are drawn and trample the crowd', () => {
  const arena = sovereign => { const g = run(); g.time = 250; g.night.sovereign = sovereign; const boss = spawnBoss(g); Object.assign(boss, { x: 200, y: 0, entrance: 0, attackClock: 0, hp: boss.maxHp * .4 }); return { g, boss }; };
  const quake = arena('giant'); quake.boss.attackIndex = 2; frames(quake.g, 1);
  assert.equal(quake.g.events.includes('boss-rite'), true); assert.equal(quake.boss.pattern.spots.length, 3);
  frames(quake.g, Math.round(BOSS.windup * 60) - 3); assert.equal(quake.g.player.hp, 100);
  frames(quake.g, 6); assert.equal(quake.g.damageTaken.quake, BOSS.quakeDamage);
  const dodge = arena('giant'); dodge.boss.attackIndex = 2; frames(dodge.g, 1); frames(dodge.g, 110, { x: -1, y: 0 });
  assert.equal(dodge.g.damageTaken.quake, 0); assert.ok(dodge.boss.pattern.spots.every(s => s.hit));
  const spore = arena('spore'), crowd = still(spore.g, 0, 100, 0); frames(spore.g, Math.round((BOSS.windup + BOSS.chargeDuration + BOSS.recovery) * 60) + 3, { x: 0, y: 1 });
  assert.equal(spore.g.spores.filter(s => s.royal).length, 3); assert.ok(1000 - crowd.hp > BOSS.chargeDamage, 'the charge strikes whatever stands in its lane');
});
test('a lantern mushroom runs, never harms, pays half a level when caught and leaves on its own', () => {
  const g = run('ash', 'moon'); g.night.wisps = [0]; g.xpNeed = 60; frames(g, 1);
  const wisp = g.enemies.find(e => e.wisp); assert.ok(wisp); assert.equal(wisp.xp, 30); assert.ok(g.events.includes('wisp'));
  const before = Math.hypot(wisp.x, wisp.y); frames(g, 60); assert.ok(Math.hypot(wisp.x, wisp.y) > before, 'it keeps away');
  Object.assign(wisp, { x: g.player.x, y: g.player.y }); frames(g, 1); assert.equal(g.player.hp, 100);
  wisp.x = g.player.x + 40; wisp.hp = 1; updateGame(g, 1 / 60, { x: 0, y: 0, burst: { x: 1, y: 0 } }); frames(g, 40);
  assert.ok(g.events.includes('wisp-caught')); assert.ok(g.xp >= 30 || g.level > 1); assert.equal(g.spores.length, 0);
  const away = run('ash', 'moon'); away.night.wisps = [0]; frames(away, Math.ceil(WISP.life * 60) + 2);
  assert.equal(away.enemies.some(e => e.wisp), false); assert.ok(away.events.includes('wisp-gone'));
  assert.deepEqual(createGame(3).night.wisps, []); assert.equal(createGame(3, 'ash', 'none', null, { night: 'hunt' }).night.wisps.length, 2);
  assert.ok(away.enemies.length <= LIMITS.enemies);
});
test('lessons take turns: a slam that fells mushrooms explains the lure and leaves the spores for later', () => {
  const g = run(); g.time = 100; g.player.x = 200;
  const giant = still(g, 2, 0, -90); for (let i = 0; i < 4; i++) still(g, 0, i * 12 - 20, 0, 5);
  giant.slam = { x: 0, y: 0, age: GIANT.windup - .01, hit: false, radius: GIANT.radius, windup: GIANT.windup, recovery: GIANT.recovery };
  frames(g, 1); assert.ok(g.spores.length > 0, 'the fallen leave spores in the same instant');
  assert.deepEqual(g.enemyLessons, ['lure']); assert.equal(g.events.filter(e => e.startsWith('learn-')).length, 1);
  leaveSpores(g, { type: 0, x: 400, y: 0 }); assert.deepEqual(g.enemyLessons, ['lure'], 'too soon for another');
  g.time += LESSON_GAP + .1; leaveSpores(g, { type: 0, x: 600, y: 0 }); assert.deepEqual(g.enemyLessons, ['lure', 'spore']);
  g.time += .1; teachEnemy(g, 'giant'); assert.deepEqual(g.enemyLessons, ['lure', 'spore', 'giant'], 'a warning never waits');
});
test('a touch throws ordinary creatures clear of the ember caster only, never a champion or one already attacking', () => {
  const touch = id => {
    const g = run(id), toucher = still(g, 0, 14, 0), near = still(g, 0, -40, 0), winding = still(g, 1, 0, 50), champion = spawnChampion(g, 0);
    Object.assign(toucher, { damage: 8 }); Object.assign(champion, { x: 0, y: -100, speed: 0, attackClock: 999 });
    winding.hunt = { x: 0, y: 50, angle: Math.PI / 2, age: .1, hit: false, tally: { ids: [], fallen: 0 } };
    frames(g, 30); return { g, reach: Math.hypot(near.x, near.y), winding, champion };
  };
  const ember = touch('ember'), ash = touch('ash');
  assert.ok(ember.g.damageTaken.contact > 0); assert.ok(ember.reach > 120 && ember.reach < 160, `${ember.reach}`); assert.ok(ash.reach < 60);
  assert.ok(Math.abs(ember.winding.y - 50) < 1e-6, 'a warning stays where it was drawn'); assert.ok(Math.abs(ember.champion.y + 100) < 12);
});
test('the spore crown keeps blooming among ordinary spores and waits only for its own flowers', () => {
  const g = run('ash', 'spore'), crown = spawnChampion(g, g.night.champions.findIndex(c => c.id === 'bloom'));
  Object.assign(crown, { x: 200, y: 0, speed: 0, bloomClock: 0 });
  g.spores.push(...[0, 1, 2, 3].map(i => ({ x: 400 + i * 40, y: 400, age: 0 })));
  frames(g, 1); assert.equal(g.spores.filter(s => s.royal).length, 3);
  crown.bloomClock = 0; frames(g, 1); assert.equal(g.spores.filter(s => s.royal).length, 3);
});
test('three falling circles are counted as one lure', () => {
  const g = run(); g.time = 250; g.night.sovereign = 'giant'; g.player.x = -400;
  const boss = Object.assign(spawnBoss(g), { x: 300, y: 0, entrance: 0, attackClock: 999 });
  const spots = [0, 200, 400].map((x, i) => ({ x, y: 0, at: BOSS.windup + i * .3, hit: false }));
  boss.pattern = { kind: 'quake', x: 300, y: 0, angle: 0, age: BOSS.windup - .02, spots };
  for (const spot of spots) still(g, 0, spot.x, 6, 1);
  frames(g, 60); assert.ok(spots.every(spot => spot.hit)); assert.deepEqual([g.lured.kills, g.lured.best], [3, 3]);
});
test('nothing that lands with the sovereign\'s fall takes the night back', () => {
  const g = run(); g.time = 250; const boss = Object.assign(spawnBoss(g), { x: 40, y: 0, entrance: 0, attackClock: 999, hp: 1 });
  g.player.hp = 1; g.bossDefeated = true; boss.hp = 0;
  const giant = still(g, 2, 60, 0); giant.slam = { x: 0, y: 0, age: GIANT.windup - .001, hit: false };
  frames(g, 1); assert.equal(g.outcome, 'victory'); assert.equal(g.player.hp, 1);
});
test('a guest arriving at a full field replaces a creature nobody will miss', () => {
  const full = () => { const g = run(); while (g.enemies.length < LIMITS.enemies) still(g, 0, 300 + g.enemies.length, 0); return g; };
  const g = full(); Object.assign(g.enemies[159], { wisp: true, x: 9000 }); assert.ok(spawnChampion(g, 0));
  assert.equal(g.enemies.length, LIMITS.enemies); assert.ok(g.enemies.some(e => e.wisp));
  const late = full(); Object.assign(late.enemies[159], { wisp: true, x: 9000 }); Object.assign(late.enemies[158], { elite: true, champion: 'root', x: 8000 });
  assert.ok(spawnBoss(late)); assert.ok(late.enemies.some(e => e.champion === 'root')); assert.ok(late.enemies.some(e => e.wisp)); assert.equal(late.enemies.length, LIMITS.enemies);
});
