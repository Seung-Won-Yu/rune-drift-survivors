export const CHARACTERS = {
  ash: {
    id: 'ash',
    name: '잿빛 검사',
    title: '검으로 길을 여는 균형형',
    weapon: 'sword',
    evolution: 'dawn',
    hp: 100,
    speed: 168,
    armor: 0,
    trait: '체력 100 · 이동 168',
    color: '#e9bd78',
    art: 'companion-ash-v1.webp',
    unlock: '처음부터 함께해요',
    description: '넓게 베는 황동 검으로 시작해요. 검격을 진화시켜 무리를 관통하세요.'
  },
  ember: {
    id: 'ember',
    name: '불씨술사',
    title: '거리를 지키는 원거리형',
    weapon: 'ember',
    evolution: 'comet',
    hp: 95,
    speed: 184,
    armor: 0,
    // Touched, the caster flares and everything close is thrown this far off.
    recoil: 145,
    trait: '체력 95 · 부딪히면 주위를 밀어내요',
    color: '#efab83',
    art: 'companion-ember-v1.webp',
    unlock: '한 판에서 60초 생존',
    description: '빠른 발걸음과 추적 불씨로 시작해요. 거리를 벌리고 폭발로 무리를 정리하세요.'
  },
  grove: {
    id: 'grove',
    name: '룬 수호자',
    title: '접근을 버티는 근접 방어형',
    weapon: 'orbit',
    evolution: 'lunar',
    hp: 125,
    speed: 156,
    armor: .15,
    trait: '회전 룬 +1 · 받는 피해 −15%',
    color: '#a2d5c6',
    art: 'companion-grove-v1.webp',
    unlock: '누적 200마리 처치',
    description: '체력 125와 두 개의 회전 룬으로 시작해요. 적의 예고를 피하며 가까운 공간을 지키세요.'
  }
};
export const getCharacter = id => Object.hasOwn(CHARACTERS, id) ? CHARACTERS[id] : CHARACTERS.ash;
export function isUnlocked(profile, id) {
  return id === 'ash' || id === 'ember' && profile.bestTime >= 60 || id === 'grove' && profile.totalKills >= 200;
}
export function unlockProgress(profile, id) {
  if (isUnlocked(profile, id)) return '함께할 수 있어요';
  return id === 'ember' ? `최장 생존 ${Math.floor(profile.bestTime)} / 60초` : `누적 처치 ${Math.min(200, profile.totalKills)} / 200`;
}
