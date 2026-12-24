import test from 'node:test';
import assert from 'node:assert/strict';
import { noticesFor, createNoticeLine, LINE } from '../src/survivor/notices.js';
import { knockFor, createHaptics } from '../src/survivor/haptics.js';
import { createGame } from '../src/survivor/game.js';

const texts = (...events) => noticesFor(new Set(events), createGame(1)).map(line => line.text);

test('one line speaks for each kind of news, and the strongest comes first', () => {
  assert.deepEqual(texts('xp', 'kill'), []);
  assert.equal(texts('event-ready', 'curse', 'elite').length, 1);
  assert.match(texts('elite-break', 'swarm-cleared')[0], /정예 격파/);
  assert.equal(texts('elite', 'learn-hound').length, 2);
});

test('an arrival or a kill is not talked over by a smaller line', () => {
  assert.deepEqual(texts('swarm-arrival', 'boss-arrival').filter(line => /무리|대열/.test(line)), []);
  assert.deepEqual(texts('interrupt', 'elite-break').filter(line => /공격 끊음/.test(line)), []);
  assert.match(texts('interrupt')[0], /공격 끊음/);
});

test('a knock follows the strongest event, on the device in the hand, never twice at once', () => {
  assert.equal(knockFor(new Set(['swing', 'kill'])), null);
  assert.equal(knockFor(new Set(['burst', 'hurt'])).ms, 70);
  let clock = 1000, hand = 'pointer', on = true; const phone = [], rumble = [];
  const pad = { connected: true, vibrationActuator: { playEffect: (kind, effect) => { rumble.push(effect.duration); return Promise.resolve(); } } };
  const knock = createHaptics({ enabled: () => on, device: () => hand, now: () => clock, vibrate: ms => phone.push(ms), pads: () => [null, pad] });
  assert.equal(knock(new Set(['hurt'])), true); assert.equal(knock(new Set(['hurt'])), false);
  clock += 400; hand = 'pad'; knock(new Set(['burst']));
  clock += 400; hand = 'keys'; assert.equal(knock(new Set(['hurt'])), false);
  clock += 400; hand = 'pointer'; on = false; assert.equal(knock(new Set(['hurt'])), false);
  assert.deepEqual(phone, [70]); assert.deepEqual(rumble, [18]);
});

test('important lines take turns and a tip returns after the news that covered it', () => {
  const shown = [], line = createNoticeLine(text => shown.push(text));
  line.say('요령'); line.say('정예 등장', true); line.say('군주 등장', true);
  assert.deepEqual(shown, ['요령', '정예 등장']);
  line.pass(LINE.hold); assert.equal(shown.at(-1), '군주 등장');
  line.pass(LINE.hold); assert.equal(shown.at(-1), '요령');
  line.pass(LINE.linger + 1); assert.equal(shown.at(-1), null);
});
test('a crowded queue drops tips before news, and stale lines never appear', () => {
  const shown = [], line = createNoticeLine(text => shown.push(text));
  line.say('가', true); for (const [text, news] of [['팁 1'], ['나', true], ['팁 2'], ['다', true]]) line.say(text, news);
  line.pass(LINE.hold); assert.equal(shown.at(-1), '나');
  line.clear(); assert.equal(shown.at(-1), null);
  line.say('라', true); line.say('늦은 팁'); line.pass(LINE.stale + 1); assert.equal(shown.at(-1), null); assert.ok(!shown.includes('늦은 팁'));
});
