// Markup for every pause in the fight. Each function reads a run and returns the
// panel's HTML; main.js puts it on screen and wires the buttons.
import { getCharacter } from './characters.js';
import { NIGHTS, nightFor } from './nights.js';
import { portrait, resultDetails, formatTime, buildSummary, encounterRewardPreview } from './camp.js';
import { collectionArt } from './collection-art.js';
import { icon } from './icons.js';
import { growthContext, fieldLoadout, upgradeRecipeHint, growthChoice, goalGuidanceMarkup, specializationPreview } from './field-guide.js';
import { goalRelevant, goalChoiceLabel } from './goals.js';
import { landingComboHint } from './landing-combo.js';
import { SPECIALIZATIONS, RELICS, relicContext, relicEffect } from './expansion.js';
import { ENCOUNTERS, encounterDeadline, nearbyChest } from './encounters.js';
import { canReroll, UPGRADE_META, upgradeChange, upgradePattern, EVOLUTIONS } from './game.js';
import { preferenceControls } from './preferences.js';
import { weaponPresentation } from './weapon-presentation.js';

// A number never breaks away from the words it belongs to.
const clauses = text => text.split(' · ').map((part, i, all) => `<span class="clause">${part}${i < all.length - 1 ? ' ·' : ''}</span>`).join(' ');
function buildGuide(game) {
  return `<details class="build-guide"><summary>무기 진화 조건 보기</summary>${Object.entries(EVOLUTIONS).map(([key, recipe]) => `<div><strong>${UPGRADE_META[key].name}</strong><span>${game.ranks[key] ? '진화 완료' : recipe.requirement}</span></div>`).join('')}</details>`;
}

// Which fighting styles this growth choice offers now, or will offer next.
export function branchesOnOffer(game) {
  const choosingBranch = game.choices.some(key => SPECIALIZATIONS[key]);
  const upcomingBranch = game.choices.map(key => specializationPreview(game, key)).find(path => path && game.ranks[path.weapon] === 1);
  return { choosingBranch, upcomingBranch, previewBranches: choosingBranch ? game.choices.filter(key => SPECIALIZATIONS[key]) : upcomingBranch?.branches };
}
export function growthScreen(game, { previous, rerolled }) {
  const lowHealth = game.player.hp <= game.player.maxHp * .4;
  const recoveryOffered = game.choices.some(key => key === 'heal' || key === 'vitality');
  const { choosingBranch, upcomingBranch, previewBranches } = branchesOnOffer(game);
  return `<div class="upgrade-top"><div class="decision-companion" aria-hidden="true">${portrait(game.characterId, true)}</div><div><p class="eyebrow">${getCharacter(game.characterId).name} · 성장의 갈림길</p><h1 id="panel-title">어떤 힘을 키울까요?</h1><p class="panel-lead">하나의 힘을 골라 전투를 이어가세요.</p><p class="upgrade-health${lowHealth ? ' is-low' : ''}"><span>현재 체력</span><strong>${Math.ceil(game.player.hp)} / ${game.player.maxHp}</strong>${lowHealth ? `<small>${recoveryOffered ? '회복 선택 가능' : '체력 낮음'}</small>` : ''}</p></div><div class="level-medal"><small>레벨</small><b>${game.level}</b></div></div>${previous ? `<div class="previous-choice" role="status" data-kind="${previous.kind}"><span class="receipt-art" aria-hidden="true">${collectionArt(previous.art)}</span><span><small>방금 선택</small><strong>${previous.name}</strong><span>${previous.detail}</span></span><span class="receipt-check" aria-hidden="true">✓</span></div>` : ''}${choosingBranch ? '<p class="upgrade-commitment">전투법은 무기마다 하나만 고르고, 진화한 뒤에도 유지돼요.</p>' : ''}<p class="choice-instruction"><span>${game.choices.length}개의 선택 · 전투 일시정지</span><span class="choice-shortcuts">키보드 <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></span></p><div class="upgrade-grid">${game.choices.map((key, i) => {
    const weapon = weaponPresentation(game, key), choice = growthChoice(game, key), path = specializationPreview(game,key);
    const comboHint=game.ranks[key]===0?landingComboHint(game,key):'';
    const pattern = upgradePattern(game,key), fullChange = upgradeChange(game,key);
    const numbers = pattern && fullChange.endsWith(` · ${pattern}`) ? fullChange.slice(0,-pattern.length-3) : fullChange;
    const recipe = path ? `${path.requirement} <span>${path.names}</span>` : upgradeRecipeHint(game,key);
    const m = ['sword', 'ember', 'orbit'].includes(key) ? {
      ...UPGRADE_META[key],
      name: weapon.name,
      color: weapon.color,
      description: weapon.description
    } : UPGRADE_META[key];
    return `<button class="upgrade-card${(key === game.experiment || goalRelevant(game, key)) ? ' is-experiment' : ''}${lowHealth && ['heal', 'vitality'].includes(key) ? ' is-recovery' : ''}" data-upgrade="${key}" data-choice-kind="${choice.kind}" data-growth="${["heal", "vitality"].includes(key) ? "recovery" : ["ember", "comet", "wildfire", "detonation"].includes(key) ? "flame" : ["orbit", "lunar", "bulwark", "horizon"].includes(key) ? "rune" : ["sword", "dawn", "sweep", "duelist", "might"].includes(key) ? "blade" : "support"}" data-weapon-art="${weapon?.art ?? key}" style="--tone:${m.color}">${(key === game.experiment || goalRelevant(game, key)) ? `<span class="experiment-badge">${goalChoiceLabel(game,key) || '이번 판의 목표'}</span>` : ''}<span class="choice-heading"><b>${pattern ? '공격 변화' : choice.label}</b><small>${choice.step}</small></span><span class="upgrade-icon">${collectionArt(weapon?.art ?? key) || icon(m.icon)}</span><strong>${m.name}</strong>${weapon?.branch ? `<span class="upgrade-path">${weapon.branchName} 유지</span>` : ''}<p>${key === 'comet' && game.ranks.wildfire ? '불이 붙는 전투법을 유지하고 지속 피해를 키워요.' : m.description}</p><span class="upgrade-change"><small>${pattern ? '공격이 달라져요' : '선택하면'}</small>${pattern ? `<span class="pattern-change" data-pattern-change>${pattern}</span><span class="pattern-stats">${clauses(numbers)}</span>` : clauses(fullChange)}${comboHint ? `<br><span data-combo-hint>${comboHint}</span>` : ''}</span>${recipe ? `<span class="recipe-link">${recipe}</span>` : ''}<span class="pick-label">${choice.action} <kbd>${i + 1}</kbd></span></button>`;
  }).join('')}</div>${growthContext(game)}<div class="reroll-row"><button class="secondary" data-reroll ${canReroll(game) ? '' : 'disabled'}>성장 다시 뽑기 · ${game.rerolls}회 남음</button>${previewBranches?.length ? `<button class="secondary" data-preview-branches>${choosingBranch ? '전투법 비교' : `${UPGRADE_META[upcomingBranch.weapon].name} 전투법 보기`}</button>` : ''}<p role="status">${rerolled ? '후보가 바뀌었어요. ' : ''}${game.rerolls === 0 ? '이번 판의 기회를 모두 사용했어요' : '진화 후보는 유지돼요.'}</p></div>`;
}
export function relicScreen(game) {
  return `<div class="upgrade-top relic-top"><div class="decision-companion" aria-hidden="true">${portrait(game.characterId, true)}</div><div><p class="eyebrow">${ENCOUNTERS[game.rewardFrom].name} 완료 · 숲이 남긴 선물</p><h1 id="panel-title">어떤 유물을 가져갈까요?</h1><p class="panel-lead">이번 판 내내 함께할 힘 하나를 고르세요.</p></div><span class="decision-earned" aria-hidden="true">${icon('star')}</span></div>${goalGuidanceMarkup(game)}<p class="choice-instruction"><span>하나를 획득 · 전투 일시정지</span><span class="choice-shortcuts">키보드 <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></span></p><div class="upgrade-grid">${game.relicChoices.map((key, i) => { const m = RELICS[key], context = relicContext(game, key); return `<button class="upgrade-card relic-card${goalRelevant(game, key) ? ' is-experiment' : ''}" data-relic="${key}" style="--tone:${m.color}">${goalRelevant(game, key) ? '<span class="experiment-badge">이번 판의 목표</span>' : ''}<small class="relic-fit is-${context.kind}">${context.label}</small><span class="upgrade-icon">${collectionArt(key) || icon(m.icon)}</span><strong>${m.name}</strong><p class="relic-decision">${context.detail}</p><span class="upgrade-change"><small>이번 판의 효과</small>${relicEffect(game, key, true)}</span><span class="pick-label">이 유물 선택 <kbd>${i+1}</kbd></span></button>`; }).join('')}</div>`;
}
export function rewardScreen(game) {
  const event = game.encounters.find(event => event.kind === game.previewEncounter);
  return `<p class="eyebrow">선택할 수 있는 보상</p><h1 id="panel-title">${ENCOUNTERS[event.kind].name}의 보상</h1><p class="panel-lead">${event.kind === 'altar' ? '원 안에서 총 10초 버티면 보상을 얻어요. 범위 밖에서는 진행이 멈춰요.' : '상자에 접근해 저주를 수락하면 18초간 일반 적의 이동 속도와 접촉 피해가 25% 증가해요.'}</p><p class="encounter-deadline">${encounterDeadline(game, event)}</p>${encounterRewardPreview(game, event)}<div class="panel-actions"><button id="close-preview" class="primary">전장으로 돌아가기</button></div><p class="controls-note">살펴보는 동안 전투와 사건의 시간이 멈춰요.</p>`;
}
export function curseScreen(game) {
  return `<p class="eyebrow">저주 상자의 계약</p><h1 id="panel-title">저주를 받아들일까요?</h1><p class="panel-lead">18초 동안 일반 적의 이동 속도와 접촉 피해가 25% 증가해요.</p><div class="curse-contract"><strong>살아남으면 아래 유물 중 하나 선택</strong><p>지금은 시간이 멈춰 있어요. 도전을 수락한 뒤부터 저주가 시작돼요.</p></div><p class="encounter-deadline">${encounterDeadline(game, nearbyChest(game))}</p>${encounterRewardPreview(game, nearbyChest(game))}<div class="panel-actions"><button id="accept-curse" class="primary">저주 받아들이기</button><button id="close-chest" class="secondary">나중에 결정하기</button></div><button id="decline-curse" class="decline-contract">이번 판의 상자 포기</button>`;
}
export function pauseScreen(game, { section: pauseSection, preferences, sound }) {
  return `<header class="pause-heading"><h1 id="panel-title">잠시 쉬어가세요</h1><p class="panel-lead">${formatTime(game.time)} 경과 · ${game.kills} 처치 · 레벨 ${game.level}</p></header>
    <div class="pause-tabs" role="tablist" aria-label="일시정지 메뉴">${[['equipment','장비와 효과'],['settings','화면·소리']].map(([id, label]) => `<button id="pause-tab-${id}" role="tab" data-pause-tab="${id}" aria-controls="pause-${id}" aria-selected="${pauseSection === id}" tabindex="${pauseSection === id ? 0 : -1}">${label}</button>`).join('')}</div>
    <div class="folio-body" tabindex="0" aria-label="장비와 설정"><section id="pause-equipment" role="tabpanel" aria-labelledby="pause-tab-equipment" ${pauseSection === 'equipment' ? '' : 'hidden'}>${fieldLoadout(game)}<details class="run-notes"><summary>이번 판의 효과와 성장 기록</summary>${buildSummary(game)}${buildGuide(game)}</details></section><section id="pause-settings" role="tabpanel" aria-labelledby="pause-tab-settings" ${pauseSection === 'settings' ? '' : 'hidden'}>${preferenceControls(preferences,sound)}</section></div>
    <div class="panel-actions"><button id="resume-game" class="primary">전투 계속하기</button></div><p class="controls-note">시간과 적의 움직임이 모두 정지되어 있어요.</p>`;
}
export function resultScreen(game, profile, { rewards, storageWarning }) {
  const win = game.outcome === 'victory', survived = game.outcome === 'survived';
  const nextNight = NIGHTS[nightFor(profile)];
  return `<div class="result-body" tabindex="0" aria-label="이번 판의 결과" data-outcome="${game.outcome}"><section class="result-summary" aria-label="결과 요약"><img class="result-hero" src="${import.meta.env.BASE_URL}art/survivor/portrait-${game.characterId}-v1.webp" width="1024" height="1536" alt="" decoding="async">
    <div class="result-caption"><p class="result-outcome">${win ? '군주 격파' : survived ? '생존 완료' : '이번 판 끝'} · ${getCharacter(game.characterId).name}</p>
    <header class="result-heading"><h1 id="panel-title">${win ? '재의 군주를 쓰러뜨렸어요' : survived ? '끝까지 살아 돌아왔어요' : '잠시 쓰러졌을 뿐이에요'}</h1><p class="panel-lead">${win ? '숲에 다시 아침이 와요.' : survived ? '다음에는 남은 군주를 쓰러뜨려 보세요.' : '이번에 찾은 것은 모두 남아 있어요.'}${nextNight ? ` ${nextNight.name}이 기다려요.` : ''}</p></header>
    <div class="result-stats"><div><small>생존 시간</small><strong>${formatTime(game.time)}</strong></div><div><small>처치${rewards.record ? ' <b>새 기록</b>' : ''}</small><strong>${game.kills.toLocaleString('ko-KR')}</strong></div><div><small>도달 레벨</small><strong>${game.level}</strong></div></div></div>
    </section><section class="result-ledger" aria-label="발견과 기록">${resultDetails(game, profile, rewards.unlocked, storageWarning, rewards.challenges, rewards.discoveries, rewards.mastery)}<p class="result-best">${rewards.record ? '새로운 처치 기록! · ' : ''}최고 기록 ${profile.bestKills.toLocaleString('ko-KR')} 처치</p></section>
  </div><div class="panel-actions"><button id="restart-game" class="primary" title="현재 선택한 동료와 출발 준비로 다시 시작">다시 숲으로 <span aria-hidden="true">→</span></button><button id="camp-game" class="secondary">출발 준비</button></div>`;
}
