// Every run is one night, and the night decides what the forest sends and when:
// which creatures roam, how the packs arrive, the order of the champions, when
// the altar and the chest appear, and the colour of the moonlight. Minutes, the
// sovereign and the fruit stay fixed so a run keeps its shape.
import { CHAMPIONS } from './champions.js';
import { ENCOUNTERS } from './encounters.js';
import { WAVES } from './enemies.js';
import { SWARMS } from './swarms.js';

const HOUND = 1, GIANT = 2; // enemy types; mushrooms are the default
export const NIGHTS = {
  moon: {
    name: '달밤', line: '숲의 적이 고르게 나와요.',
    swarms: SWARMS, waves: WAVES, champions: ['root', 'fang', 'bloom'],
    events: { altar: 45, chest: 135 }
  },
  hunt: {
    name: '사냥개의 밤', line: '작은 사냥개 무리가 자주 달려들어요.',
    arrival: '사냥개 무리가 달려와요 · 옆으로 피하거나 돌파로 끊으세요',
    // Five small, quick packs instead of four crowds.
    swarms: [
      { at: 24, count: 6, speed: 84, type: HOUND, hp: 14 },
      { at: 84, count: 9, speed: 88, type: HOUND, hp: 19 },
      { at: 106, count: 9, speed: 90, type: HOUND, hp: 21, march: true },
      { at: 150, count: 13, speed: 94, type: HOUND, hp: 24, march: true },
      { at: 208, count: 17, speed: 98, type: HOUND, hp: 28, march: true }
    ],
    waves: [
      { until: 24, name: '숲의 가장자리', mushroom: 1, hound: 0 },
      { until: 90, name: '멀리서 들리는 울음', mushroom: .55, hound: .45 },
      { until: 150, name: '사냥개의 길목', mushroom: .5, hound: .42 },
      { until: 210, name: '뒤따르는 발소리', mushroom: .42, hound: .5 },
      { until: 240, name: '포위하는 무리', mushroom: .45, hound: .43 },
      { until: Infinity, name: '최후의 대결', mushroom: .6, hound: .37 }
    ],
    hunts: 3, sovereign: 'hunt',
    champions: ['fang', 'bloom', 'root'],
    events: { chest: 40, altar: 128 }, sky: [.82, 1, 1.24]
  },
  spore: {
    name: '포자의 밤', line: '버섯이 숲을 채우고 포자가 오래 남아요.',
    arrival: '버섯이 사방에서 몰려와요 · 포자 사이로 길을 내세요',
    // Three great crowds, further apart, over ground that keeps closing.
    swarms: [
      { at: 28, count: 18, speed: 60 },
      { at: 100, count: 30, speed: 66 },
      { at: 200, count: 42, speed: 72 }
    ],
    waves: [
      { until: 45, name: '숲의 가장자리', mushroom: 1, hound: 0 },
      { until: 90, name: '피어나는 버섯', mushroom: .9, hound: .1 },
      { until: 150, name: '포자가 내린다', mushroom: .84, hound: .08 },
      { until: 210, name: '버섯의 숲', mushroom: .78, hound: .12 },
      { until: 240, name: '포자 안개', mushroom: .76, hound: .1 },
      { until: Infinity, name: '최후의 대결', mushroom: .85, hound: .1 }
    ],
    spores: { limit: 8, interval: .4, lasting: true }, sovereign: 'spore',
    champions: ['bloom', 'root', 'fang'],
    events: { altar: 70, chest: 150 }, sky: [.86, 1.17, .92]
  },
  giant: {
    name: '거인의 밤', line: '나무 거인이 일찍 깨어나 줄지어 걸어요.',
    arrival: '거인들이 줄지어 다가와요 · 틈으로 지나가세요',
    // Few bodies, wide gaps and heavy steps; every one is worth the fight.
    swarms: [
      { at: 34, count: 3, speed: 36, type: GIANT, hp: 40, march: true, pace: 78, step: 66 },
      { at: 98, count: 4, speed: 38, type: GIANT, hp: 62, march: true, pace: 84, step: 66 },
      { at: 164, count: 5, speed: 40, type: GIANT, hp: 88, march: true, pace: 90, step: 66 },
      { at: 214, count: 6, speed: 42, type: GIANT, hp: 112, march: true, pace: 96, step: 66 }
    ],
    waves: [
      { until: 26, name: '숲의 가장자리', mushroom: 1, hound: 0 },
      { until: 90, name: '땅이 울린다', mushroom: .85, hound: .06 },
      { until: 150, name: '일어서는 나무들', mushroom: .78, hound: .08 },
      { until: 210, name: '거인의 숲', mushroom: .75, hound: .08 },
      { until: 240, name: '무거운 발걸음', mushroom: .73, hound: .08 },
      { until: Infinity, name: '최후의 대결', mushroom: .75, hound: .08 }
    ],
    slams: 2, sovereign: 'giant',
    champions: ['root', 'bloom', 'fang'],
    events: { altar: 52, chest: 112 }, sky: [1.42, 1.06, .86]
  }
};
// Told once, when the sovereign falls below half health.
export const SOVEREIGN_RITES = {
  hunt: '군주가 쉬지 않고 두 번 돌진해요 · 한 번 더 피하세요',
  spore: '군주가 달린 자리에 포자가 피어요 · 길에서 벗어나세요',
  giant: '군주가 땅을 세 번 내려찍어요 · 원 밖으로 이동하세요'
};
export const nightIds = Object.keys(NIGHTS);
export const validNight = id => typeof id === 'string' && Object.hasOwn(NIGHTS, id) ? id : null;

// A champion's strength belongs to its minute, its manners to its kind.
function championOrder(ids) {
  return ids.map((id, i) => ({ ...CHAMPIONS.find(c => c.id === id), at: CHAMPIONS[i].at, hp: CHAMPIONS[i].hp }));
}
// `drift` moves packs and events a few seconds so the same night is never a script.
export function createNight(id, random) {
  const known = validNight(id), night = NIGHTS[known ?? 'moon'];
  const drift = seconds => known ? Math.round((random() * 2 - 1) * seconds) : 0;
  return {
    id: known ?? 'moon', name: night.name, line: night.line, arrival: night.arrival ?? null,
    waves: night.waves, sky: night.sky ?? null,
    // How many hounds may lunge and ordinary giants may slam at the same moment.
    spores: night.spores ?? null, hunts: night.hunts ?? 0, slams: night.slams ?? 1,
    // What the sovereign borrows from this night below half health.
    sovereign: known ? night.sovereign ?? null : null,
    swarms: night.swarms.map(beat => ({ ...beat, at: beat.at + drift(4) })),
    champions: championOrder(night.champions),
    // Lantern mushrooms cross the quieter minutes. The taught first run has none.
    wisps: known ? [78, 198].map(at => at + drift(5)) : [],
    events: Object.fromEntries(Object.keys(ENCOUNTERS).map(kind => [kind, night.events[kind] + drift(6)]))
  };
}
// The first run is always the taught one. After that every four finished runs
// visit all four nights, and no night follows itself, even when the list wraps.
const CALENDAR = [
  'moon', 'hunt', 'spore', 'giant', 'hunt', 'moon', 'giant', 'spore',
  'moon', 'giant', 'hunt', 'spore', 'giant', 'moon', 'spore', 'hunt'
];
export const nightFor = profile => profile?.runs > 0 ? CALENDAR[profile.runs % CALENDAR.length] : null;
