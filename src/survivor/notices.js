// What the forest tells the player, from the events of one frame. In each
// group the first match speaks; a later group speaks over an earlier one.
import { CHAMPIONS } from './champions.js';
import { SOVEREIGN_RITES } from './nights.js';

const championLine = game => {
  const champion = game.enemies.find(e => e.champion && e.hp > 0);
  return `${champion?.name ?? '정예'} 출현 · ${CHAMPIONS.find(c => c.id === champion?.champion)?.tip ?? '처치하면 체력 회복'}`;
};
const swarmLine = game => game.night.arrival ?? (game.swarms.active?.marching
  ? '대열이 길을 가로막아요 · 틈으로 피하거나 공격으로 뚫으세요'
  : '무리가 몰려와요 · 빈 쪽으로 피하거나 한꺼번에 베어내세요');

// [event, line, news, unless]: news holds the line for a moment, and a line
// gives way to any event named in its last column.
const GROUPS = [
  [
    ['event-ready', '숲의 사건 발견 · 방향 안내를 따라가 보세요', true],
    ['event-expired', '미완료 사건이 사라졌어요 · 다음 대결을 준비하세요'],
    ['curse', '저주 시작 · 18초 동안 살아남으세요', true],
    ['recovery-ready', '숲의 열매가 열렸어요 · 가까이 가면 체력 +25'],
    ['boss-arrival', '재의 군주 출현 · 공격 예고를 보고 빈틈을 노리세요', true],
    ['elite', championLine, true]
  ], [
    ['elite-break', '정예 격파 · 체력 +15 · 주변 경험치가 모여요'],
    ['swarm-cleared', '무리 돌파 · 경험치가 모여요 · 다음 전투를 준비하세요'],
    ['swarm-arrival', swarmLine, false, ['elite', 'boss-arrival']]
  ], [
    ['wisp', '등불 버섯 발견 · 달아나기 전에 처치하면 경험치가 많아요', true],
    ['wisp-caught', '등불 버섯 처치 · 경험치가 모여요'],
    ['wisp-gone', '등불 버섯이 숲으로 사라졌어요']
  ], [
    ['boss-rite', game => SOVEREIGN_RITES[game.night.sovereign], true]
  ], [
    ['learn-spore', '버섯의 포자 · 점선 원이 차오르면 밖으로 이동하세요'],
    ['learn-hound', '사냥개 준비 · 옆으로 피하거나 몸을 향해 돌파해 끊으세요'],
    ['learn-giant', '거인 준비 · 원 밖으로 피하거나 몸을 향해 돌파해 끊으세요'],
    ['learn-lure', '적의 공격에는 다른 적도 맞아요 · 적들 사이로 유인해 보세요', true],
    ['learn-opening', '빈틈 · 금빛 고리가 있는 적은 피해를 더 받아요', true]
  ], [
    ['interrupt', '공격 끊음 · 빈틈이 생기고 돌파가 더 빨리 돌아와요', false, ['boss-arrival', 'elite-break']]
  ], [
    ['signature-blocked', '고유기 충전 유지 · 투사체가 지나간 뒤 다시 발동하세요']
  ]
];

export function noticesFor(events, game) {
  const lines = [];
  for (const group of GROUPS) {
    const spoken = group.find(([event]) => events.has(event));
    if (!spoken) continue;
    const [, line, news = false, unless = []] = spoken;
    if (!unless.some(event => events.has(event))) lines.push({ text: typeof line === 'function' ? line(game) : line, news });
  }
  return lines;
}

// The one line under the clock. Every message keeps its turn long enough to be
// read. News takes the place of a tip at once and the tip comes back after it;
// anything else waits, unless it has gone stale by the time it is due.
export const LINE = { hold: 1500, linger: 2600, stale: 5000, waiting: 3 };
export function createNoticeLine(show) {
  let clock = 0, line = null;
  const queue = [];
  const put = entry => { line = { ...entry, since: clock }; show(entry.text); };
  return {
    say(text, news = false) {
      const entry = { text, news, at: clock };
      if (line?.text === text) { line.since = clock; return; }
      if (queue.some(waiting => waiting.text === text)) return;
      if (!line || clock >= line.since + LINE.hold) return put(entry);
      const tips = queue.findIndex(waiting => !waiting.news), front = tips < 0 ? queue.length : tips;
      if (news && !line.news) { queue.splice(front, 0, { ...line, at: clock }); put(entry); }
      else queue.splice(news ? front : queue.length, 0, entry);
      // Past the limit the last in line goes, which is a tip whenever one waits.
      if (queue.length > LINE.waiting) queue.pop();
    },
    pass(ms) {
      clock += ms;
      if (!line || clock < line.since + LINE.hold) return;
      let next;
      do next = queue.shift(); while (next && clock - next.at > LINE.stale);
      if (next) put(next);
      else if (clock > line.since + LINE.linger) { line = null; show(null); }
    },
    clear() { line = null; queue.length = 0; show(null); }
  };
}
