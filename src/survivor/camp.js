import { SIGNATURES, signatureDescription } from './signature.js';
import { SPECIALIZATIONS, SPECIALIZATION_RANK, SPECIALIZATION_LEVEL, RELICS, relicContext, relicEffect } from './expansion.js';
import { CHALLENGES, KEEPSAKES, challengeProgress, completedChallenges, canEquipKeepsake, keepsakeStats } from './journey.js';
import { codexEntries, codexIcon, inheritanceHint } from './codex.js';
import { CHARACTERS, getCharacter, isUnlocked, unlockProgress } from './characters.js';
import { UPGRADE_META, EVOLUTIONS, weaponName } from './game.js';
import { nextExperimentPlan, experimentProgress } from './experiments.js';
import { primaryBranches, validInheritance, masteryProgress, masteryCount, VOWS, canTakeVow, vowStats } from './progression.js';
import { goalMeta, goalProgress } from './goals.js';
import { collectionArt } from './collection-art.js';
import { weaponLoadout } from './weapon-presentation.js';
import { NIGHTS, nightFor, nightIds } from './nights.js';
import { appHeader, appNavigation } from './app-shell.js';
import { preparationPreview, experiencePreview, keepsakeComparison } from './preparation-preview.js';
export const formatTime = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const outcomeName = {
  victory: '군주 격파',
  survived: '생존',
  defeat: '쓰러짐'
};
const companionRhythm = {
  ash: '검을 맞혀 충전한 뒤, E로 무리를 관통하세요.',
  ember: '움직여 충전한 뒤, E로 무리가 모인 곳을 겨냥하세요.',
  grove: '룬 적중과 처치로 충전한 뒤, E로 위험한 순간을 버티세요.'
};
export function portrait(id, large = false) {
  const c = getCharacter(id);
  return `<div class="${large ? 'hero-art' : 'companion-art'}" role="img" aria-label="${c.name}" style="--portrait-ratio:${313 / (id === 'grove' ? 480 : 440)};background-image:url('${import.meta.env.BASE_URL}art/survivor/${c.art}')"></div>`;
}
// One target serves departure, journal and results; explicit collection goals win.
export function campMission(profile) {
  const entries = codexEntries(profile);
  const entryMission = (entry, label) => ({id: entry.id, title: entry.name, detail: entry.hint, label});
  const explicit = entries.find(e => e.id === profile.goal) ?? entries.find(e => e.id === `branch:${profile.experiment}`);
  if (explicit) return entryMission(explicit, '이번 판 목표');
  const companion = entries.find(e => e.group === 'companions' && !e.found);
  if (companion) return {...entryMission(companion, '다음 해금'), title: `${companion.name} 합류`, detail: unlockProgress(profile, companion.id.split(':')[1])};
  const challenge = CHALLENGES.find(c => challengeProgress(profile, c) < c.target);
  if (challenge) return {id: `keepsake:${challenge.reward}`, title: KEEPSAKES[challenge.reward].name, detail: `${challenge.name} ${challengeProgress(profile, challenge)}/${challenge.target} · ${challenge.description}`, label: '다음 보상'};
  const missing = entries.find(e => !e.found);
  return missing ? entryMission(missing, '도감 추천') : {id:`companion:${profile.selected}`,title:'동료의 숙련 인장',detail:'다른 동료로 전투법·진화·군주 격파에 도전하세요.',label:'다음 목표'};
}
export function nextGoal(profile) {
  const mission = campMission(profile);
  return `${mission.title} · ${mission.detail}`;
}
function preparationLinks(game, profile, active) {
  const tabs = [
    ['inheritance', '전투법', game.inheritance ? SPECIALIZATIONS[game.inheritance].name : '자유로운 출발'],
    ['keepsake', '기념품', KEEPSAKES[profile.keepsake].name],
    ['vow', '서약', vowStats(game.vow).name]
  ];
  return `<nav class="preparation-links" role="tablist" aria-label="출발 장비 선택">${tabs.map(([id,label,value])=>`<button id="prepare-tab-${id}" role="tab" data-preparation-tab="${id}" aria-selected="${active === id}" aria-controls="prepare-${id}" tabindex="${active === id ? 0 : -1}"><small>${label}</small><strong>${value}</strong></button>`).join('')}</nav>`;
}
export function storageNotice(warning) {
  return warning ? `<p class="storage-note" role="status">${warning}</p>` : '';
}
export function relicContextMarkup(game, key, showLabel = true) {
  const context = relicContext(game, key);
  return `<span class="relic-context is-${context.kind}">${showLabel ? `<b>${context.label}</b>` : ''}<span>${context.detail}</span></span>`;
}
export function encounterRewardPreview(game, event) {
  return `<div class="reward-preview-list">${(event?.rewards ?? []).map(key => `<article data-preview-relic="${key}" style="--tone:${RELICS[key].color}"><strong>${RELICS[key].name}</strong><p>${relicEffect(game, key, true)}</p>${relicContextMarkup(game, key)}</article>`).join('')}</div><p class="record-line">완료하면 이 후보 중 하나를 선택해요. 살펴보기로 보상이 바뀌지는 않아요.</p>`;
}
export function experimentPlan(game) {
  const progress = experimentProgress(game);
  if (!progress) return '';
  const target = SPECIALIZATIONS[progress.key];
  return `<section class="experiment-plan" aria-label="이번 판의 목표"><small>이번 판의 목표</small><strong>${target.name}</strong><p>${target.description}</p><p class="record-line">${UPGRADE_META[target.weapon].name} ${SPECIALIZATION_RANK}단계 · 레벨 ${SPECIALIZATION_LEVEL}부터 선택 후보로 등장해요. 다른 전투법을 골라도 괜찮아요.</p><button class="secondary" data-clear-experiment>목표 지우기</button></section>`;
}
export function nextExperimentCard(game, profile) {
  const plan=nextExperimentPlan(game,profile),key=plan?.key;
  if (!key || !isUnlocked(profile, game.characterId)) return '';
  const target = SPECIALIZATIONS[key],inherited=!!plan.inheritance;
  const label=inherited?'다음 판의 전투법':'다음 판에 해볼 것';
  const preparation=inherited
    ? `${getCharacter(game.characterId).name} · 고른 전투법을 처음부터 써요. 시작 무기는 1단계이며 진화는 다시 준비해요.${profile.goal?' 기존 도감 목표는 해제해요.':''}`
    : `${getCharacter(game.characterId).name} · 전투법 없이 출발해 ${UPGRADE_META[target.weapon].name} ${SPECIALIZATION_RANK}단계 · 레벨 ${SPECIALIZATION_LEVEL}부터 선택 후보를 기다려요.${profile.goal?' 기존 도감 목표를 이 목표로 바꿔요.':''}`;
  return `<section class="next-experiment" aria-label="${label}"><small>${label} · ${inherited?'발견한 전투법':'아직 안 써 본 전투법'}</small><strong>${target.name}</strong><p>${target.description}</p><p class="experiment-change">${target.change}</p><button class="secondary" data-experiment="${key}">${inherited?'이 전투법으로 준비':'다음 판에 써 보기'}</button><p class="record-line">${preparation}</p></section>`;
}
export function journeyScreen(profile) {
  const completed = completedChallenges(profile);
  const next = CHALLENGES.find(c => !completed.includes(c));
  return `<details class="journey-board" open><summary>숲의 도전 <span>${completed.length}/${CHALLENGES.length} 완료 · 기념품 해금</span></summary><p class="record-line">한 판을 마치면 도전이 기록돼요. 해금한 기념품은 출발 준비에서 선택하세요.</p><div class="challenge-list">${CHALLENGES.map(c => {
    const progress = challengeProgress(profile, c), done = progress === c.target;
    return `<article class="challenge-row ${done ? 'complete' : ''}" data-challenge="${c.id}"><strong>${c.name} <span>${done ? '완료' : `${progress}/${c.target}`}</span></strong><p>${c.description}</p><small>보상 · ${KEEPSAKES[c.reward].name}</small><progress value="${progress}" max="${c.target}" aria-label="${c.name} 진행도"></progress></article>`;
  }).join('')}</div></details><p class="journey-preview">${next ? `다음 도전 · ${next.name} ${challengeProgress(profile, next)}/${next.target} · 보상: ${KEEPSAKES[next.reward].name}` : `숲의 도전 ${CHALLENGES.length}개 완료 · 해금한 기념품은 출발 준비에서 선택하세요.`}</p>`;
}
function inheritanceSelection(game, profile) {
  const branches = primaryBranches(game.characterId);
  return `<section data-preparation-section="inheritance" class="inheritance-selection" aria-labelledby="inheritance-title"><div class="companion-heading"><h2 id="inheritance-title">출발할 때 쓸 전투법</h2><span>하나만 골라요</span></div><div class="inheritance-grid" role="group" aria-label="시작 전투법"><button class="inheritance-card" data-inheritance="none" aria-pressed="${!game.inheritance}">${collectionArt(getCharacter(game.characterId).weapon)}<span class="inheritance-copy"><strong>자유로운 출발</strong><span>싸우면서 둘 중 하나 선택</span></span><b class="selection-mark" aria-hidden="true">${!game.inheritance ? '✓' : '○'}</b></button>${branches.map(key => {
    const item = SPECIALIZATIONS[key], unlocked = !!validInheritance(profile, game.characterId, key);
    return `<button class="inheritance-card" data-inheritance="${key}" aria-pressed="${game.inheritance === key}" ${unlocked ? '' : 'disabled'}>${collectionArt(key, !unlocked)}<span class="inheritance-copy"><strong>${item.name}</strong><span>${unlocked ? item.change : `${UPGRADE_META[item.weapon].name} ${SPECIALIZATION_RANK}단계 · 레벨 ${SPECIALIZATION_LEVEL}부터 성장 선택에서 발견`}</span><small>${game.inheritance === key ? '1단계부터 이 전투법으로 시작' : unlocked ? '골라서 출발' : '미발견'}</small></span>${game.inheritance === key ? '<b class="selection-mark" aria-hidden="true">✓</b>' : ''}</button>`;
  }).join('')}</div><p class="record-line">고른 전투법은 한 판 내내 유지돼요. 무기는 1단계부터 키워요.</p></section>`;
}
function companionRoster(game, profile) {
  return `<div class="companion-roster"><div class="companion-heading"><h2>숲에 함께할 동료</h2><span>${Object.keys(CHARACTERS).filter(id => isUnlocked(profile, id)).length} / 3</span></div><div class="companion-grid" role="group" aria-label="동료 선택">${Object.values(CHARACTERS).map(char => {
    const unlocked = isUnlocked(profile, char.id), selected = game.characterId === char.id;
    return `<button class="companion-card" data-character="${char.id}" aria-pressed="${selected}" ${unlocked ? '' : 'disabled'} style="--tone:${char.color}">${portrait(char.id)}<span class="companion-copy"><strong>${char.name}</strong><small>${UPGRADE_META[char.weapon].name} 시작</small><span>${unlocked ? selected ? '선택한 동료' : char.title : unlockProgress(profile, char.id)}</span></span></button>`;
  }).join('')}</div></div>`;
}
function departureKit(game, profile) {
  return `<section data-preparation-section="keepsake" class="departure-kit" aria-labelledby="keepsake-title"><div class="companion-heading"><h2 id="keepsake-title">출발 기념품</h2><span id="keepsake-compare-note">하나를 선택 · 화살표는 현재 준비와 비교</span></div><div class="keepsake-grid" role="group" aria-label="출발 기념품">${Object.entries(KEEPSAKES).map(([id, item]) => {
    const unlocked = canEquipKeepsake(profile, id), challenge = CHALLENGES.find(c => c.reward === id);
    const selected = profile.keepsake === id, comparison = unlocked && !selected ? keepsakeComparison(game,id) : [];
    return `<button class="keepsake-card" data-keepsake="${id}" aria-pressed="${selected}" aria-describedby="keepsake-compare-note" ${unlocked ? '' : 'disabled'}><span class="keepsake-art">${collectionArt(id, !unlocked)}</span><span class="keepsake-copy"><strong>${item.name}</strong><span>${item.xpSeconds ? experiencePreview(game,id) : item.change}</span>${comparison.length ? `<span class="keepsake-comparison">${comparison.map(row=>`<span class="is-${row.after > row.before ? 'gain' : 'cost'}">${row.label} <b>${row.before} → ${row.after}</b></span>`).join('')}</span>` : ''}<small>${unlocked ? selected ? '이번 출발에 선택됨' : '선택하기' : `${challenge.name} ${challengeProgress(profile, challenge)}/${challenge.target}`}</small></span>${selected ? '<b class="selection-mark" aria-hidden="true">✓</b>' : ''}</button>`;
  }).join('')}</div></section>`;
}
function masteryBoard(game, profile) {
  const c = getCharacter(game.characterId), count = masteryCount(profile, c.id);
  return `<details class="mastery-board" open><summary>${c.name}의 숙련 <span>${count}/3 인장 · 성장 다시 뽑기 ${game.rerolls}회</span></summary><p class="record-line">이 동료로 달성한 기록이 남아요. 인장 3개를 모으면 이 동료의 다시 뽑기가 매 판 1회 늘어나요.</p><div class="mastery-seals">${masteryProgress(profile, c.id).map(seal => `<article class="${seal.current >= seal.target ? 'complete' : ''}"><strong>${seal.name}</strong><span>${seal.current}/${seal.target}</span></article>`).join('')}</div><p class="record-line">${UPGRADE_META[c.weapon].name}의 두 전투법을 서로 다른 판에서 선택 · ${UPGRADE_META[c.evolution].name} 진화 · 군주 격파</p>${profile.characters[c.id].vowWins ? `<p class="record-line">짙은 안개 군주 격파 ${profile.characters[c.id].vowWins}회</p>` : ''}</details>`;
}
function vowSelection(game, profile) {
  return `<section data-preparation-section="vow" class="vow-selection" aria-label="숲의 서약"><div class="companion-heading"><h2>숲의 서약</h2><span>첫 군주 격파 후 도전 해금</span></div><div class="vow-options" role="group" aria-label="난이도">${Object.entries(VOWS).map(([id, vow]) => `<button class="secondary" data-vow="${id}" aria-pressed="${game.vow === id}" ${canTakeVow(profile, id) ? '' : 'disabled'}><strong>${vow.name}</strong><span>${vow.change}</span><small class="vow-growth">${experiencePreview(game,game.keepsake,id)}${game.keepsake === 'bookmark' ? ' · 책갈피 포함' : ''}</small>${canTakeVow(profile, id) ? '' : '<small>군주를 한 번 쓰러뜨리면 열려요</small>'}</button>`).join('')}</div><p class="record-line">도전 격파 기록은 동료별로 남아요. 경험치 보너스는 기념품과 합산해요.</p></section>`;
}
function goalPlan(game, profile) {
  const meta = goalMeta(game.goal);
  if (!meta) return '';
  const entry = codexEntries(profile).find(e => e.id === game.goal);
  return `<section class="experiment-plan" aria-label="도감 수집 목표"><small>이번 판의 도감 목표</small><strong>${meta.name}</strong><p>${entry.hint}</p><p class="record-line">얻은 뒤 한 판을 마치면 기록돼요. 쓰러져도 발견은 남아요.</p><button class="secondary" data-clear-goal>수집 목표 지우기</button></section>`;
}
// The first night is the taught one, so a new player meets no extra term.
function tonight(profile) {
  const night = NIGHTS[nightFor(profile)];
  return night ? `<p class="camp-night"><small>오늘 밤</small><strong>${night.name}</strong><span>${night.line}</span></p>` : '';
}
export const CAMP_TITLES = { prepare: '잿빛의 숲', journal: '숙련과 기록' };
export function campScreen(game, profile, warning, section = 'prepare', preparation = 'inheritance') {
  const c = getCharacter(game.characterId), record = profile.characters[c.id];
  const entries = codexEntries(profile), found = entries.filter(e => e.found).length;
  const k = keepsakeStats(profile.keepsake), mastery = masteryCount(profile, c.id), mission = campMission(profile);
  const prepared = preparationPreview(game);
  return `${appHeader(CAMP_TITLES[section])}${appNavigation(section, found, entries.length, profile)}
  <div class="camp-content"><aside class="camp-stage" aria-label="선택한 동료와 전투 방식"><div class="camp-scene" aria-hidden="true"><div class="camp-stage-light"></div><img class="hero-art camp-portrait" src="${import.meta.env.BASE_URL}art/survivor/portrait-${c.id}-v1.webp" width="1024" height="1536" alt="" decoding="async"></div>${tonight(profile)}<div class="camp-stage-caption"><small>${UPGRADE_META[c.weapon].name} · 1단계로 출발</small><strong>${c.name}</strong><span>${c.title}</span><dl class="departure-stats" aria-label="현재 출발 능력">${[['hp','체력'],['speed','이동'],['magnet','수집']].map(([key,label])=>`<div><dt>${label}</dt><dd data-departure-stat="${key}">${prepared[key]}</dd></div>`).join('')}</dl></div>${companionRoster(game, profile)}<button class="camp-mastery-link" data-camp-section="journal">숙련 인장 ${mastery}/3 <span>다시 뽑기 ${game.rerolls}회 →</span></button>
  <div class="camp-stage-note"><p>${companionRhythm[c.id]}</p></div></aside>
  <section class="camp-controls camp-section" aria-label="출발 준비" ${section === 'prepare' ? '' : 'hidden'}>
  ${preparationLinks(game, profile, preparation)}<div class="preparation-editor" tabindex="0" role="region" aria-label="준비 선택 목록">
  <div id="prepare-inheritance" role="tabpanel" aria-labelledby="prepare-tab-inheritance" ${preparation === 'inheritance' ? '' : 'hidden'}>${inheritanceSelection(game, profile)}<details class="companion-detail companion-guide"><summary>${c.name}의 전투 방식</summary><strong>${SIGNATURES[c.id].name} <span>${UPGRADE_META[c.weapon].name} · ${c.trait}</span></strong><p class="companion-signature">${companionRhythm[c.id]}</p><p>${c.description}</p><p>${signatureDescription(game)}</p></details></div>
  <div id="prepare-keepsake" role="tabpanel" aria-labelledby="prepare-tab-keepsake" ${preparation === 'keepsake' ? '' : 'hidden'}>${departureKit(game, profile)}</div>
  <div id="prepare-vow" role="tabpanel" aria-labelledby="prepare-tab-vow" ${preparation === 'vow' ? '' : 'hidden'}>${vowSelection(game, profile)}</div>
  ${game.goal || game.experiment ? `<div class="camp-objective">${goalPlan(game, profile)}${experimentPlan(game)}</div>` : ''}</div></section>
  <section class="camp-journal camp-section" aria-label="숙련과 기록" ${section === 'journal' ? '' : 'hidden'}><div class="journal-heading"><h2>지난 판이 다음 판의 힘이 돼요</h2><p>발견과 해금은 쓰러져도 남아요.</p></div>${masteryBoard(game, profile)}${journeyScreen(profile)}
  <details class="camp-records"><summary>지난 기록 <span>${profile.runs}회 도전 · ${profile.wins}회 군주 격파</span></summary><p class="next-goal">${nextGoal(profile)}</p><p class="record-line">전투법 발견 ${profile.buildDiscoveries.length}/6 · 유물 발견 ${profile.relicDiscoveries.length}/6</p><p class="record-line" data-night-record>군주를 쓰러뜨린 밤 ${profile.nightWins.length}/${nightIds.length}${profile.nightWins.length ? ` · ${profile.nightWins.map(id => NIGHTS[id].name).join(', ')}` : ''}</p><p class="record-line">${c.name} · 최고 ${record.bestKills} 처치 · 최장 ${formatTime(record.bestTime)}${record.fastestWin === null ? '' : ` · 최단 격파 ${formatTime(record.fastestWin)}`}</p><div class="discoveries">${Object.keys(EVOLUTIONS).map(id => `<span class="${profile.discoveries.includes(id) ? 'found' : ''}">${profile.discoveries.includes(id) ? '발견' : '미발견'} · ${UPGRADE_META[id].name}</span>`).join('')}</div>${profile.history.length ? `<ol class="run-history">${profile.history.map(row => `<li><span>${getCharacter(row.character).name} · ${outcomeName[row.outcome]}${row.vow === 'mist' ? ' · 짙은 안개' : ''}</span><span>${formatTime(row.time)} · ${row.kills} 처치</span></li>`).join('')}</ol>` : '<p class="record-line">첫 판을 마치면 기록이 남아요.</p>'}</details></section></div>${storageNotice(warning)}
  <footer class="camp-departure"><button class="camp-mission" data-open-entry="${mission.id}"><span>${mission.label}</span><strong>${mission.title}</strong><small>${mission.detail}</small><b aria-hidden="true">→</b></button><p class="departure-summary"><strong>${c.name} · 체력 ${game.player.maxHp} · 이동 ${c.speed + k.speed}</strong><span>${game.inheritance ? SPECIALIZATIONS[game.inheritance].name : '자유로운 출발'} · ${k.name}</span></p><div><button id="start-game" class="primary"><span class="depart-label">숲에 들어가기</span> <span aria-hidden="true">→</span></button><p class="controls-note"><span class="keyboard-copy">WASD 이동 · E 고유기 · Space 돌파 · Esc 일시정지</span><span class="touch-copy">왼쪽 스틱 이동 · 오른쪽 고유기 / 돌파 · 기본 공격 자동</span></p></div></footer>`;
}
export function buildSummary(game) {
  const branches = Object.keys(SPECIALIZATIONS).filter(key => game.ranks[key]);
  const progress = experimentProgress(game), collectionGoal = goalProgress(game);
  const k = keepsakeStats(game.keepsake);
  const growth = k.xpSeconds ? ` · ${game.time < k.xpSeconds ? `효과 ${Math.ceil(k.xpSeconds - game.time)}초 남음` : '경험치 강화 종료'}` : '';
  return `<div class="build-summary">${collectionGoal ? `<p class="experiment-progress is-${collectionGoal.state}"><strong>도감 목표</strong> ${game.phase === 'ended' && collectionGoal.state === 'complete' ? `${collectionGoal.name} 달성 · 도감 기록 완료` : collectionGoal.text}</p>` : ''}<p><strong>오늘 밤</strong> ${game.night.name} · ${game.night.line}</p><p><strong>숲의 서약</strong> ${vowStats(game.vow).name} · ${vowStats(game.vow).change}</p><p><strong>성장 다시 뽑기</strong> ${game.rerollsUsed}회 사용 · ${game.rerolls}회 남음</p>${progress ? `<p class="experiment-progress is-${progress.state}"><strong>이번 판의 목표</strong> ${progress.text}</p>` : ''}<p><strong>출발 기념품</strong> ${k.name} · ${k.change}${growth}</p><p><strong>이번 판의 전투법</strong> ${branches.length ? branches.map(key => SPECIALIZATIONS[key].name).join(' · ') : `무기 ${SPECIALIZATION_RANK}단계 · 레벨 ${SPECIALIZATION_LEVEL}부터 선택할 수 있어요`}</p><p><strong>숲의 유물 ${game.relics.length}/2</strong> ${game.relics.length ? game.relics.map(key => RELICS[key].name).join(' · ') : '제단 또는 저주 상자를 완료하면 얻어요'}</p>${branches.map(key => `<small>${SPECIALIZATIONS[key].name} · ${SPECIALIZATIONS[key].change}</small>`).join('')}${game.relics.map(key => `<small>${RELICS[key].name} · ${relicEffect(game, key)}</small>`).join('')}</div>`;
}
// Present only the deltas returned by recordRun, never everything already owned.
export function resultTakeaway(game, profile, rewards = {}) {
  const discoveries = rewards.discoveries ?? {};
  const entries = codexEntries(profile);
  const counts = [
    {label: '새 발견', value: ['branches', 'evolutions', 'relics'].reduce((n, key) => n + (discoveries[key]?.length ?? 0), 0)},
    {label: '동료 합류', value: rewards.unlocked?.length ?? 0},
    {label: '기념품 해금', value: rewards.challenges?.length ?? 0},
    {label: '숙련 인장', value: rewards.mastery?.length ?? 0}
  ].filter(row => row.value);
  const keepsake = CHALLENGES.find(c => rewards.challenges?.includes(c.id))?.reward;
  const discovery = discoveries.branches?.[0] ? `branch:${discoveries.branches[0]}` :
    discoveries.evolutions?.[0] ? `evolution:${discoveries.evolutions[0]}` :
      discoveries.relics?.[0] ? `relic:${discoveries.relics[0]}` : null;
  const id = keepsake ? `keepsake:${keepsake}` :
    rewards.unlocked?.[0] ? `companion:${rewards.unlocked[0]}` : discovery;
  const entry = entries.find(e => e.id === id);
  let feature;
  if (entry) {
    feature = {
      id, title: entry.name, detail: entry.change || entry.description,
      label: keepsake ? '다음 출발에 가져갈 수 있어요' : id.startsWith('companion:') ? '새로운 시작 무기가 열렸어요' : game.outcome === 'defeat' ? '쓰러져도 이 발견은 남아요' : '이번 발견을 도감에 남겼어요',
      action: keepsake ? '기념품 준비하기' : id.startsWith('companion:') ? '새 동료 살펴보기' : '발견한 도감 펼치기',
      preparation: keepsake ? 'keepsake' : null, keepsake
    };
  } else if (rewards.mastery?.length) {
    const count = masteryCount(profile, game.characterId);
    feature = {title: `${getCharacter(game.characterId).name}의 숙련`, label: '새 숙련 인장을 얻었어요',
      detail: count === 3 ? '인장 3개 완성 · 다음 출발부터 성장 다시 뽑기 2회' : `인장 ${count}/3 · 모두 모으면 성장 다시 뽑기 +1회`,
      action: '숙련 기록 살펴보기', preparation: 'journal'};
  } else {
    const mission = campMission(profile);
    feature = {...mission, detail: mission.detail, action: '목표와 발견 방법 보기'};
  }
  const tips = {
    hunt: '사냥개가 몸을 낮추면 달려오는 방향의 옆으로 피하세요.',
    spore: '버섯이 남긴 포자 원은 잠시 기다렸다 지나가세요.',
    contact: '적의 무리 한가운데보다 가장자리를 따라 이동해 보세요.',
    slam: '내려찍기 전에 원 밖으로 빠져나오고, 멈춘 거인의 빈틈을 노려보세요.',
    quake: '군주의 원이 차오르기 전에 원 밖으로 빠져나오세요.',
    charge: '군주의 돌진 방향 옆으로 이동해 공격 뒤 빈틈을 노려보세요.',
    thorns: '가시 사이의 빈 공간으로 조금씩 이동해 보세요.'
  };
  const dominant = Object.entries(game.damageTaken).sort((a, b) => b[1] - a[1])[0];
  const tip = game.outcome === 'defeat' && dominant?.[1] > 0 ? tips[dominant[0]] : null;
  const wounds = Object.values(game.damageTaken).reduce((sum, n) => sum + n, 0);
  const cause = tip ? {name: WOUNDS[dominant[0]], share: Math.round(dominant[1] / wounds * 100)} : null;
  const names = [
    [...(discoveries.branches ?? []).map(k => SPECIALIZATIONS[k].name),
      ...(discoveries.evolutions ?? []).map(k => UPGRADE_META[k].name),
      ...(discoveries.relics ?? []).map(k => RELICS[k].name)],
    (rewards.unlocked ?? []).map(k => CHARACTERS[k].name),
    (rewards.challenges ?? []).map(k => KEEPSAKES[CHALLENGES.find(c => c.id === k).reward].name),
    masteryProgress(profile, game.characterId).filter(s => rewards.mastery?.includes(s.id)).map(s => s.name)
  ];
  const earned = ['새 발견', '동료 합류', '기념품 해금', '숙련 인장']
    .map((label, i) => ({label, names: names[i]})).filter(row => row.names.length);
  const ids = [
    ...(discoveries.branches ?? []).map(key => `branch:${key}`),
    ...(discoveries.evolutions ?? []).map(key => `evolution:${key}`),
    ...(discoveries.relics ?? []).map(key => `relic:${key}`),
    ...(rewards.unlocked ?? []).map(key => `companion:${key}`),
    ...(rewards.challenges ?? []).map(key => `keepsake:${CHALLENGES.find(c => c.id === key).reward}`)
  ];
  const items = ids.map(id => {
    const entry = entries.find(e => e.id === id);
    return {id, title:entry.name, kind:entry.kind, detail:id.startsWith('branch:') ? inheritanceHint(profile,id.slice(7)) : entry.change};
  });
  if (rewards.mastery?.length) items.push({id:`mastery:${game.characterId}`,kind:'숙련 인장',
    title: names[3].join(' · '), preparation:'journal',
    detail: masteryCount(profile,game.characterId) === 3 ? '숙련 완료 · 다음 출발부터 성장 다시 뽑기 2회' : `숙련 ${masteryCount(profile,game.characterId)}/3 · 인장 3개로 다시 뽑기 +1회`});
  feature.note = feature.id?.startsWith('branch:') ? inheritanceHint(profile,feature.id.slice(7)) :
    feature.preparation === 'journal' ? `획득 인장 · ${names[3].join(' · ')}` : '';
  const remaining = items.filter(item => feature.preparation === 'journal' ? !item.preparation : item.id !== feature.id);
  return {counts, feature, tip, cause, earned, remaining};
}
const resultAction = item => item.preparation ? `data-result-preparation="${item.preparation}"${item.keepsake ? ` data-result-keepsake="${item.keepsake}"` : ''}` : `data-result-entry="${item.id}"`;
const rewardArt = id => id?.startsWith('companion:') ? portrait(id.split(':')[1]) : collectionArt(id) || codexIcon('book');
export function resultOverview(game, profile, rewards) {
  const {counts, feature, tip, cause, remaining} = resultTakeaway(game, profile, rewards);
  return `<section class="result-takeaway" aria-label="이번에 얻은 것"><div class="result-earned"><h2>${counts.length ? '이번에 얻은 것' : '다음 목표'}</h2>${counts.length ? `<ul class="earned-tokens">${counts.map((row,i) => `<li style="--reveal:${i * 70}ms"><small>${row.label} <b>${row.value}</b></small></li>`).join('')}</ul>` : '<p>새 발견은 없지만 기록은 남았어요.</p>'}</div><div class="result-next-step"><div class="result-reward-art" aria-hidden="true">${rewardArt(feature.id)}</div><div><small>${feature.label}</small><h3>${feature.title}</h3><p>${feature.detail}</p>${feature.note ? `<p class="reward-use">${feature.note}</p>` : ''}<button class="secondary" ${resultAction(feature)}>${feature.action} <span aria-hidden="true">→</span></button></div></div>${tip ? `<p class="result-coaching"><strong>가장 아팠던 공격 · ${cause.name} ${cause.share}%</strong> ${tip}</p>` : ''}${remaining.length ? `<ul class="earned-rewards" aria-label="함께 얻은 보상">${remaining.map(item => `<li><button class="earned-reward" ${resultAction(item)}><span class="earned-reward-art" aria-hidden="true">${rewardArt(item.id)}</span><span class="earned-reward-copy"><small>${item.kind}</small><strong>${item.title}</strong><span>${item.detail}</span></span><span class="earned-reward-link">${item.preparation ? '기록' : '도감'} <span aria-hidden="true">›</span></span></button></li>`).join('')}</ul>` : ''}</section>`;
}
const WOUNDS = {hunt: '사냥개의 돌진', spore: '버섯의 포자', contact: '적과 부딪힘', slam: '거인의 내려찍기', charge: '군주의 돌진', thorns: '군주의 가시', quake: '군주의 내려찍기'};
// Which weapon carried the run, in one bar.
export function damageShare(game) {
  const total = Object.values(game.damageDealt).reduce((sum, dealt) => sum + dealt, 0);
  if (total < 1) return '';
  const rows = weaponLoadout(game).filter(weapon => weapon.rank && game.damageDealt[weapon.family] > 0)
    .map(weapon => ({...weapon, name: weaponName(game, weapon.family), share: Math.round(game.damageDealt[weapon.family] / total * 100), tone: UPGRADE_META[weapon.family].color}))
    .sort((a, b) => b.share - a.share);
  // Damage the creatures dealt each other because we stood in the right place.
  if (game.damageDealt.lure > 0) rows.push({ name: '유인', share: Math.round(game.damageDealt.lure / total * 100), tone: '#f0a070' });
  return `<section class="result-share" aria-label="무기별로 준 피해"><h2>무기별 피해</h2><div class="share-bar" aria-hidden="true">${rows.map(row => `<i style="--share:${row.share};--tone:${row.tone}"></i>`).join('')}</div><ul>${rows.map(row => `<li style="--tone:${row.tone}">${row.art ? collectionArt(row.art) : ''}<span>${row.name}</span><b>${row.share}%</b></li>`).join('')}</ul></section>`;
}
export function resultDetails(game, profile, unlocked, warning, challenges = [], discoveries = null, mastery = []) {
  const total = Object.values(game.damageDealt).reduce((sum, n) => sum + n, 0);
  return `${storageNotice(warning)}${resultOverview(game, profile, {unlocked, challenges, discoveries, mastery})}${game.outcome === 'victory' && game.vow === 'mist' ? `<p class="vow-victory">짙은 안개 격파 · ${getCharacter(game.characterId).name}의 도전 기록 ${profile.characters[game.characterId].vowWins}회</p>` : ''}
  ${damageShare(game)}${nextExperimentCard(game, profile)}<details class="run-notes"><summary>이번 판의 장비와 성장 기록</summary>${buildSummary(game)}</details>
  <details class="battle-record"><summary>무기가 활약한 기록</summary><p class="record-line">${SIGNATURES[game.characterId].name} ${game.signature.activations}회 발동${game.signature.absorbed ? ` · 보호막으로 피해 ${Math.round(game.signature.absorbed)} 흡수` : ''}${game.inheritance ? ` · ${SPECIALIZATIONS[game.inheritance].name} 전투법으로 출발` : ''}</p><p class="record-line">받은 피해 ${Math.round(Object.values(game.damageTaken).reduce((a, b) => a + b, 0))} · 회복한 체력 ${Math.round(Object.values(game.healing).reduce((a, b) => a + b, 0))}</p>${['sword', 'ember', 'orbit'].filter(k => game.ranks[k] > 0).map(k => {
    const percent = total ? Math.round(game.damageDealt[k] / total * 100) : 0;
    return `<div class="damage-row"><span>${weaponName(game, k)}</span><b>${Math.round(game.damageDealt[k]).toLocaleString('ko-KR')} <small>(${percent}%)</small></b><i style="--share:${percent}%;--tone:${UPGRADE_META[k].color}"></i></div>`;
  }).join('')}${game.lured.kills ? `<p class="record-line">유인해 쓰러뜨린 적 ${game.lured.kills} · 한 번에 최고 ${game.lured.best}</p>` : ''}${game.lured.open >= 1 ? `<p class="record-line">빈틈에 준 피해 ${Math.round(game.lured.open).toLocaleString('ko-KR')}</p>` : ''}${game.damageDealt.relic ? `<p class="record-line">가시 심장 피해 ${Math.round(game.damageDealt.relic)}</p>` : ''}</details>`;
}
