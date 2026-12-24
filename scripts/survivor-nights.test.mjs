import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, startGame, updateGame, spawnEnemy, spawnChampion, seededRandom } from '../src/survivor/game.js';
import { NIGHTS, createNight, nightFor, nightIds } from '../src/survivor/nights.js';
import { CHAMPIONS } from '../src/survivor/champions.js';
import { SWARMS } from '../src/survivor/swarms.js';
import { GIANT, HOUND, LASTING_SPORE, SPORE, WAVES, enemyTypeAt, leaveSpores, sporeRule } from '../src/survivor/enemies.js';
import { ENCOUNTER_DEADLINE } from '../src/survivor/encounters.js';
import { nightSky } from '../src/survivor/forest-light.js';
import { PROFILE_KEY, createProfile, loadProfile, normalizeProfile, recordRun, saveProfile } from '../src/survivor/profile.js';

const under = (night, seed = 7) => createGame(seed, 'ash', 'none', null, { night });
const share = (night, type) => Array.from({ length: 220 }, (_, second) => second + 10)
  .reduce((sum, time) => sum + Array.from({ length: 50 }, (_, i) => enemyTypeAt(time, (i + .5) / 50, night.waves)).filter(t => t === type).length, 0) / (220 * 50);

test('a run without a chosen night keeps the taught timetable exactly', () => {
  for (const seed of [1, 42, 999]) {
    const { night } = createGame(seed);
    assert.deepEqual(night.swarms, SWARMS); assert.equal(night.waves, WAVES);
    assert.deepEqual(night.champions, CHAMPIONS); assert.deepEqual(night.events, { altar: 45, chest: 135 });
  }
  assert.deepEqual(under('nonsense').night, createGame().night);
  assert.deepEqual(under('constructor').night, createGame().night);
});
test('the calendar teaches first, visits every night in four runs and never repeats one', () => {
  assert.equal(nightFor(createProfile()), null); assert.equal(nightFor(undefined), null);
  const seen = Array.from({ length: 200 }, (_, i) => nightFor({ runs: i + 1 }));
  for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1], `run ${i + 1}`);
  for (let i = 3; i + 4 <= seen.length; i += 4) assert.deepEqual([...seen.slice(i, i + 4)].sort(), [...nightIds].sort());
  assert.ok(nightIds.includes(nightFor({ runs: 1e9 })));
});
test('each night leans on its own creature, pack and champion order', () => {
  const base = under('moon').night;
  assert.ok(share(under('hunt').night, 1) > share(base, 1) * 1.4);
  assert.ok(share(under('spore').night, 0) > share(base, 0) * 1.25);
  assert.ok(share(under('giant').night, 2) > share(base, 2) * 1.4);
  assert.ok(under('hunt').night.swarms.every(beat => beat.type === 1));
  assert.ok(under('giant').night.swarms.every(beat => beat.type === 2));
  assert.equal(new Set(nightIds.map(id => NIGHTS[id].champions.join())).size, nightIds.length);
  for (const id of nightIds) assert.deepEqual([...NIGHTS[id].champions].sort(), CHAMPIONS.map(c => c.id).sort());
});
test('drift stays small, seeded and clear of the sovereign', () => {
  for (const id of nightIds) {
    const starts = new Set();
    for (let seed = 1; seed <= 60; seed++) {
      const night = under(id, seed).night; starts.add(JSON.stringify([night.swarms.map(b => b.at), night.events]));
      assert.deepEqual(night, under(id, seed).night);
      night.swarms.forEach((beat, i) => { assert.ok(Math.abs(beat.at - NIGHTS[id].swarms[i].at) <= 4); assert.ok(beat.at < 230); if (i) assert.ok(beat.at > night.swarms[i - 1].at + 8); });
      for (const at of Object.values(night.events)) assert.ok(at >= 30 && at < ENCOUNTER_DEADLINE - 40);
    }
    assert.ok(starts.size > 20, `${id} should not be a script`);
  }
});
test('a champion takes its strength from the minute and its manners from its kind', () => {
  for (const id of nightIds) {
    const g = under(id);
    NIGHTS[id].champions.forEach((kind, i) => {
      const e = spawnChampion(g, i);
      assert.equal(e.champion, kind); assert.equal(e.maxHp, CHAMPIONS[i].hp); assert.equal(e.speed, CHAMPIONS.find(c => c.id === kind).speed);
    });
  }
});
test('a pack arrives as the night describes it and pays out like any other', () => {
  for (const id of nightIds) {
    const g = under(id), beat = g.night.swarms[0]; startGame(g);
    g.time = beat.at - .01; g.spawnClock = 999; g.nextElite = 999; g.xpNeed = 1e9; g.player.invincible = 99; g.player.moveX = 1;
    g.events = []; updateGame(g, 1 / 60, { x: 1, y: 0 });
    const pack = g.enemies.filter(e => e.swarm === beat.at);
    assert.equal(pack.length, beat.count, id); assert.ok(pack.every(e => e.type === (beat.type ?? 0) && e.xp > 0));
    assert.equal(pack.every(e => !!e.march), !!beat.march); assert.ok(g.events.includes('swarm-arrival'));
    if (beat.march) assert.ok(pack.every(e => e.march.speed === (beat.pace ?? 140)));
  }
});
test('spores outstay their welcome only on their own night and warn just as long', () => {
  for (const id of nightIds) {
    const g = under(id); g.time = 60;
    for (let i = 0; i < 12; i++) { g.time += 1; leaveSpores(g, { type: 0, x: i * 200, y: 0 }); }
    assert.equal(g.spores.length, id === 'spore' ? 8 : SPORE.limit);
    assert.ok(g.spores.every(s => sporeRule(s) === (id === 'spore' ? LASTING_SPORE : SPORE)));
  }
  assert.equal(LASTING_SPORE.windup, SPORE.windup); assert.equal(LASTING_SPORE.damage, SPORE.damage); assert.equal(LASTING_SPORE.radius, SPORE.radius);
});
test('three hounds or two giants may commit together, never more than three warnings', () => {
  const most = (id, type, field) => {
    const g = under(id); startGame(g); g.time = 40; g.spawnClock = g.nextElite = 999; g.night.swarms = []; g.encounters = [{ kind: 'altar', state: 'declined' }, { kind: 'chest', state: 'declined' }]; g.swordClock = 999;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; Object.assign(spawnEnemy(g, type, false, { x: Math.cos(a) * 120, y: Math.sin(a) * 120 }), { speed: 0, huntClock: 0, attackClock: 0 }); }
    let peak = 0; for (let i = 0; i < 120; i++) { g.player.invincible = 9; g.swordClock = 999; updateGame(g, 1 / 60); peak = Math.max(peak, g.enemies.filter(e => e[field]).length); }
    return peak;
  };
  assert.equal(most('moon', 1, 'hunt'), HOUND.limit); assert.equal(most('hunt', 1, 'hunt'), 3);
  assert.equal(most('moon', 2, 'slam'), 1); assert.equal(most('giant', 2, 'slam'), 2);
  assert.ok(GIANT.windup > 1);
});
test('moonlight differs by night, keeps its brightness and still ends in the same dawn', () => {
  const light = sky => sky.reduce((a, b) => a + b, 0), base = createGame();
  for (const time of [0, 100, 239, 299]) {
    base.time = time; const plain = nightSky(base), tones = new Set();
    for (const id of nightIds) { const g = under(id); g.time = time; const sky = nightSky(g); tones.add(sky.join()); assert.ok(sky.every(v => v >= 0 && v <= 255)); assert.ok(light(sky) >= light(plain) * .97, `${id} at ${time}`); }
    assert.equal(tones.size, nightIds.length);
  }
  for (const id of nightIds) { const g = under(id); g.outcome = 'victory'; assert.deepEqual(nightSky(g, 2), [255, 226, 190]); }
});
test('won nights are remembered once, survive a reload and never disturb an older save', () => {
  let profile = createProfile(); const finish = (night, outcome, runId) => { const g = under(night); Object.assign(g, { phase: 'ended', outcome, time: 280, runId }); profile = recordRun(profile, g).profile; };
  finish('hunt', 'survived', 'a'); assert.deepEqual(profile.nightWins, []);
  finish('giant', 'victory', 'b'); finish('hunt', 'victory', 'c'); finish('giant', 'victory', 'd'); finish(undefined, 'victory', 'e');
  assert.deepEqual(profile.nightWins, ['moon', 'hunt', 'giant']);
  const store = new Map(), storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.ok(saveProfile(storage, profile)); assert.deepEqual(loadProfile(storage).profile.nightWins, ['moon', 'hunt', 'giant']);
  const old = JSON.parse(store.get(PROFILE_KEY)); delete old.nightWins;
  const loaded = normalizeProfile(old); assert.deepEqual(loaded.nightWins, []); assert.equal(loaded.wins, 4); assert.equal(loaded.runs, 5);
  assert.deepEqual(normalizeProfile({ ...old, nightWins: ['hunt', 'hunt', 'dream', 3] }).nightWins, ['hunt']);
});
test('createNight draws only from the generator it is given', () => {
  let calls = 0; const counted = seed => { const r = seededRandom(seed); return () => { calls++; return r(); }; };
  createNight(null, counted(1)); assert.equal(calls, 0);
  createNight('hunt', counted(1)); assert.equal(calls, NIGHTS.hunt.swarms.length + 2 + 2, 'packs, two events and two lantern mushrooms');
});
