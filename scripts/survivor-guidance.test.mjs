import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, startGame, spawnEnemy, spawnBoss } from '../src/survivor/game.js';
import { edgeWays, wayFrame, destinations } from '../src/survivor/wayfinding.js';
import { createGamepad } from '../src/survivor/gamepad.js';
import { nearestBox } from '../src/survivor/focus.js';
import { moodOf, songOf } from '../src/survivor/music.js';
import { combatPacing } from '../src/survivor/pacing.js';
import { loudness } from '../src/survivor/audio.js';
import { entranceFrame, tremble, ENTRANCE_LIFE } from '../src/survivor/sovereign-entrance.js';
import { goalProgress } from '../src/survivor/goals.js';
import { damageShare } from '../src/survivor/camp.js';

const field = () => { const game = createGame(7, 'ash'); startGame(game); return game; };

test('edge tokens name only living, unfinished destinations that are off screen', () => {
  const game = field(), view = { width: 1440, height: 900, scale: 1.3 };
  assert.deepEqual(edgeWays(game, view), []);
  spawnEnemy(game, 0, true, { x: 1500, y: 0 });
  spawnEnemy(game, 0, false, { x: -1500, y: 0 });
  game.encounters.push({ kind: 'altar', state: 'available', x: 0, y: -1400 }, { kind: 'chest', state: 'completed', x: 0, y: 1400 });
  assert.deepEqual(edgeWays(game, view).map(way => way.kind).sort(), ['altar', 'champion']);
  game.enemies[0].hp = 0;
  assert.deepEqual(edgeWays(game, view).map(way => way.kind), ['altar']);
  game.encounters[0].y = -100;
  assert.deepEqual(edgeWays(game, view), []);
});
test('a recovery fruit is pointed out only while it is needed', () => {
  const game = field();
  game.supplies = [{ x: 0, y: 2000, age: 0 }];
  assert.equal(destinations(game).some(way => way.kind === 'fruit'), false);
  game.player.hp = 40;
  assert.equal(destinations(game).some(way => way.kind === 'fruit'), true);
});
test('tokens stay inside the clear frame and never cover each other', () => {
  for (const [width, height, scale] of [[1440, 900, 1.3], [390, 844, .74], [320, 568, .74], [375, 553, .74], [740, 360, .74]]) {
    const frame = wayFrame(width, height);
    for (let turn = 0; turn < 24; turn++) {
      const game = field(), angle = turn / 24 * Math.PI * 2, at = (far, off) => ({ x: Math.cos(angle + off) * far, y: Math.sin(angle + off) * far });
      const boss = spawnBoss(game); Object.assign(boss, at(3000, 0));
      spawnEnemy(game, 0, true, at(3100, .01));
      game.encounters.push({ kind: 'altar', state: 'available', ...at(3200, -.01) });
      const ways = edgeWays(game, { width, height, scale });
      assert.equal(ways.length, 3);
      for (const way of ways) assert.ok(way.x >= frame.left - 100 && way.x <= frame.right + 100 && way.y >= 18 && way.y <= height - 18, `${width}x${height} ${turn}`);
      // An upright phone keeps its tokens at the sides, clear of the hero.
      if (width < height) for (const way of ways) assert.ok(Math.hypot(way.x - width / 2, way.y - height * .53) > 80, `${width}x${height} ${turn}`);
      for (const a of ways) for (const b of ways) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 34, `${width}x${height} turn ${turn}`);
    }
  }
});
test('a controller reports one press per push and repeats a held direction in menus', () => {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false })), pad = { connected: true, mapping: 'standard', axes: [0, 0], buttons };
  const reader = createGamepad(() => [null, pad]);
  assert.equal(reader.read(0).used, false);
  buttons[0].pressed = true;
  assert.deepEqual([...reader.read(16).pressed], ['confirm']);
  assert.deepEqual([...reader.read(32).pressed], []);
  buttons[0].pressed = false; pad.axes = [.1, .1];
  assert.deepEqual([reader.read(48).x, reader.read(48).y], [0, 0]);
  pad.axes = [0, 1];
  assert.equal(reader.read(100).step, 'down');
  assert.equal(reader.read(200).step, '');
  assert.equal(reader.read(441).step, 'down');
  assert.equal(reader.read(500).step, '');
  assert.equal(reader.read(572).step, 'down');
  pad.connected = false;
  assert.equal(reader.read(600), null);
});
test('arrow focus prefers the neighbour in line over a closer one aside', () => {
  const box = (left, top, width = 100, height = 60) => ({ left, top, width, height, right: left + width, bottom: top + height });
  const from = box(0, 0), row = [box(400, 0), box(130, 200), box(0, 90)];
  assert.equal(nearestBox(from, row, 'right'), 0);
  assert.equal(nearestBox(from, row, 'down'), 2);
  assert.equal(nearestBox(from, row, 'left'), -1);
});
test('the score follows the run without touching it', () => {
  const game = createGame(3, 'ash');
  assert.equal(moodOf(game, combatPacing(game)), 'camp');
  startGame(game); const before = JSON.stringify(game.enemies);
  assert.equal(moodOf(game, combatPacing(game)), 'rest');
  game.time = 30; assert.equal(moodOf(game, combatPacing(game)), 'fight');
  game.time = 50; assert.equal(moodOf(game, combatPacing(game)), 'surge');
  game.time = 85; assert.equal(moodOf(game, combatPacing(game)), 'rest');
  spawnEnemy(game, 0, true); assert.equal(moodOf(game, combatPacing(game)), 'surge');
  game.enemies = []; game.time = 241; assert.equal(moodOf(game, combatPacing(game)), 'sovereign');
  game.phase = 'ended'; game.outcome = 'victory'; assert.equal(songOf(moodOf(game, combatPacing(game))), 'dawn');
  game.outcome = 'defeat'; assert.equal(moodOf(game, combatPacing(game)), 'fallen');
  assert.equal(JSON.stringify(game.enemies), before);
  assert.deepEqual([loudness(0), loudness(10)], [0, 1]);
});
test('the sovereign entrance is brief, still under reduced motion and never outlives itself', () => {
  assert.equal(entranceFrame(null, 5), null);
  assert.equal(entranceFrame(240, 239), null);
  assert.equal(entranceFrame(240, 240 + ENTRANCE_LIFE), null);
  assert.ok(entranceFrame(240, 241).title > .9);
  assert.ok(Math.abs(tremble(entranceFrame(240, 241.45)).x) <= 9);
  for (let t = 240; t < 243; t += .1) assert.deepEqual(tremble(entranceFrame(240, t, true)), { x: 0, y: 0 });
});
test('a chosen goal lists its remaining materials as signs and counts', () => {
  const game = field(); game.goal = 'evolution:dawn'; game.ranks.sword = 2;
  assert.deepEqual(goalProgress(game).parts.map(part => [part.sign, part.value, part.target, part.done]), [['sword', 2, 3, false], ['orbit', 0, 1, false], ['horns', 0, 1, false]]);
  game.goal = 'relic:coal'; assert.equal(goalProgress(game).parts, undefined);
});
test('the damage bar shows only weapons that dealt damage, largest first', () => {
  const game = field();
  assert.equal(damageShare(game), '');
  game.ranks.ember = 2; game.damageDealt.sword = 100; game.damageDealt.ember = 300;
  const html = damageShare(game);
  assert.deepEqual([...html.matchAll(/<b>(\d+)%<\/b>/g)].map(match => +match[1]), [75, 25]);
});
