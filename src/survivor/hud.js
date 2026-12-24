// Everything laid over the fight: health, clock, goals, controls and brief news.
import { portrait, formatTime } from './camp.js';
import { signatureState, canReleaseSignature } from './signature.js';
import { getCharacter } from './characters.js';
import { icon } from './icons.js';
import { ENCOUNTERS, encounterTimeLeft, trackedEncounter, encounterDirection, encounterDistance, nearbyChest } from './encounters.js';
import { bossAttackLabel } from './boss.js';
import { bossHealthTrail, hurtFeedback } from './impact.js';
import { nearestRecovery, RECOVERY } from './field.js';
import { RUN_SECONDS } from './game.js';
import { combatPacing } from './pacing.js';
import { championStatus } from './champions.js';
import { BURST, canBurst, burstCooldown } from './burst.js';
import { evolutionGuidance } from './field-guide.js';
import { goalProgress } from './goals.js';
import { weaponLoadout, weaponBeltKey } from './weapon-presentation.js';
import { collectionArt } from './collection-art.js';

const $ = id => document.getElementById(id);

// What a goal still needs: a sign and a count each, with the words for assistive tech.
const recipe = (name, parts, chosen) => `<strong>${chosen ? '<small>목표</small> ' : ''}${name}</strong>${parts.map(part => `<span class="recipe-part${part.done ? ' is-done' : ''}" role="img" aria-label="${part.name} ${part.value}/${part.target}">${icon(part.sign)}<b>${part.done ? '✓' : `${part.value}/${part.target}`}</b></span>`).join('')}`;

export function createHud(settings) {
  let earned = null, noticeUntil = 0, newsUntil = 0, waiting = '';
  let beltKey = '', hintShown = '';
  const coarse = matchMedia('(pointer:coarse)');
  const hand = () => document.body.dataset.input === 'pad' ? 'pad' : coarse.matches ? 'touch' : 'keys';
  // One instruction at a time, in the order a first run needs them.
  function coachLine(game, firstSkill) {
    if (firstSkill) return { touch: '고유기 충전 완료 · 오른쪽 버튼을 눌러 보세요', pad: '고유기 충전 완료 · 방향을 정하고 X를 누르세요', keys: '고유기 충전 완료 · 방향을 정하고 E를 누르세요' }[hand()];
    if (game.time < 5) return { touch: '화면을 끌어 움직이세요 · 공격은 자동이에요', pad: '왼쪽 스틱으로 움직이세요 · 공격은 자동이에요', keys: 'WASD로 움직이세요 · 공격은 자동이에요' }[hand()];
    if (game.time < 11) return '쓰러진 적이 남긴 파란 조각을 모으세요';
    if (game.time < 16 && !game.burst.uses) return { touch: '둘러싸이면 돌파를 눌러 빠져나오세요', pad: '둘러싸이면 A로 돌파하세요', keys: '둘러싸이면 Space로 돌파하세요' }[hand()];
    return '';
  }
  function update(game) {
    const heroMark = document.querySelector('.hero-mark');
    if (heroMark.dataset.portrait !== game.characterId) {
      heroMark.dataset.portrait = game.characterId;
      heroMark.setAttribute('aria-hidden', 'true');
      heroMark.innerHTML = portrait(game.characterId);
    }
    const ability = signatureState(game);
    $('signature').dataset.state = ability.state;
    $('signature').style.setProperty('--signature-color', ability.color);
    $('signature-name').textContent = ability.name;
    $('signature-state').textContent = ability.label;
    $('signature-meter').firstElementChild.style.width = `${ability.value * 100}%`;
    $('signature-meter').setAttribute('aria-valuenow', String(Math.round(ability.value * 100)));
    $('signature-meter').setAttribute('aria-valuetext', `${ability.name} · ${ability.label} · ${ability.action}`);
    $('signature').title = ability.description;
    const skill=$('release-signature'),skillReady=canReleaseSignature(game);
    skill.disabled=!skillReady;skill.classList.toggle('is-ready',skillReady);
    skill.style.setProperty('--signature-color',ability.color);
    skill.style.setProperty('--burst-ready',String(game.signature.charge));
    $('signature-control-name').textContent=ability.control;
    $('signature-control-state').textContent=skillReady?{touch:'발동',pad:'X',keys:'E'}[hand()]:ability.state==='rest'?'회복 중':ability.state==='guard'?'보호 중':`${Math.floor(game.signature.charge*100)}%`;
    const skillWeapon=getCharacter(game.characterId).weapon;
    if(skill.dataset.signatureWeapon!==skillWeapon){$('signature-control-icon').innerHTML=icon(skillWeapon);skill.dataset.signatureWeapon=skillWeapon;}
    skill.title=ability.description;
    skill.setAttribute('aria-label',skillReady?`고유기 · ${ability.control} · E`:`${ability.control} 충전 중 · ${Math.floor(game.signature.charge*100)}%`);
    const encounter = trackedEncounter(game);
    $('encounter-hud').hidden = !encounter || game.phase !== 'playing';
    if (encounter) {
      const meta = ENCOUNTERS[encounter.kind], distance = encounterDistance(game, encounter);
      $('encounter-name').textContent = `${encounterDirection(game, encounter)} ${meta.name}`;
      $('encounter-hud').classList.toggle('is-cursed', encounter.kind === 'chest' && encounter.state === 'active');
      const deadline = encounter.kind === 'chest' && encounter.state === 'active' ? '' : ` · 마감 ${encounterTimeLeft(game)}초`;
      $('encounter-copy').textContent = ( encounter.kind === 'chest' && encounter.state === 'active' ? `저주 ${Math.ceil(meta.duration-encounter.progress)}초 · 일반 적 속도·접촉 피해 +25%` : encounter.kind === 'altar' && encounter.state === 'active' ? `봉인 ${Math.min(10,Math.floor(encounter.progress))}/10초 · ${distance <= meta.radius ? '범위 안에서 버티세요' : '제단으로 돌아가면 계속 진행'}` : encounter.kind === 'altar' ? '10초 버티면 유물' : '저주를 견디면 유물') + deadline;
    }
    $('open-chest').hidden = !nearbyChest(game);
    $('preview-rewards').hidden = !encounter || !!nearbyChest(game) || (encounter.kind === 'chest' && encounter.state === 'active');
    const boss = game.enemies.find(e => e.boss && e.hp > 0);
    $('boss-hud').hidden = !boss;
    document.body.classList.toggle('has-boss', !!boss);
    if (boss) {
      $('boss-name').textContent = boss.enraged ? '재의 군주 · 격노' : '재의 군주';
      $('boss-caption').textContent = bossAttackLabel(boss, game.thorns.some(t => t.life > 0));
      $('boss-health').firstElementChild.style.width = `${boss.hp / boss.maxHp * 100}%`;
      $('boss-hp-loss').style.width = `${bossHealthTrail(boss, game.time, settings.reduced()) / boss.maxHp * 100}%`;
      $('boss-health-value').textContent = `체력 ${Math.ceil(boss.hp / boss.maxHp * 100)}%`;
      $('boss-health').setAttribute('aria-valuenow', String(Math.round(boss.hp / boss.maxHp * 100)));
      $('boss-health').setAttribute('aria-valuetext', `${Math.ceil(boss.hp)} / ${boss.maxHp}`);
    }
    const recovery = nearestRecovery(game),
      needsRecovery = game.player.hp / game.player.maxHp < .6;
    $('recovery-hint').hidden = !needsRecovery || game.phase !== 'playing';
    $('recovery-hint').textContent = recovery ? `회복 열매 +${RECOVERY.amount} · ${recovery.direction} · 거리 ${Math.ceil(recovery.distance / 10) * 10}${recovery.remaining <= 10 ? ` · ${recovery.remaining}초 뒤 사라짐` : ''}` : '체력 위험 · 무리의 가장자리로 빠져나오세요';
    const p = game.player;
    const hurt = hurtFeedback(game, settings.reduced());
    const damage = hurt ? Math.round(hurt.amount * 10) / 10 : 0;
    $('hero-name').textContent = hurt ? `−${damage} · ${hurt.label}` : getCharacter(game.characterId).name;
    $('hero-name').classList.toggle('is-hurt', !!hurt);
    $('hp-text').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
    $('hp-bar').firstElementChild.style.width = `${p.hp / p.maxHp * 100}%`;
    $('hp-loss').style.width = `${(hurt?.trailHp ?? p.hp) / p.maxHp * 100}%`;
    $('hp-bar').classList.toggle('is-low', p.hp / p.maxHp < .3);
    $('hp-bar').setAttribute('aria-valuenow', String(Math.round(p.hp / p.maxHp * 100)));
    $('hp-bar').setAttribute('aria-valuetext', `${Math.ceil(p.hp)} / ${p.maxHp}`);
    $('level-badge').textContent = `LV ${game.level}`;
    $('clock').textContent = formatTime(Math.max(0, RUN_SECONDS - game.time));
    $('kills').textContent = game.kills;
    $('xp-label').textContent = `${game.xp >= game.xpNeed ? '성장 준비' : '다음 성장'} · LV ${game.level + 1}`;
    $('xp-text').textContent = `${Math.round(game.xp * 10) / 10} / ${game.xpNeed}`;
    $('xp-bar').classList.toggle('is-fed', game.time - (game.pickup?.at ?? -1) < .22);
    $('xp-bar').firstElementChild.style.width = `${Math.min(100, game.xp / game.xpNeed * 100)}%`;
    $('xp-bar').setAttribute('aria-valuenow', String(Math.round(Math.min(100, game.xp / game.xpNeed * 100))));
    $('xp-bar').setAttribute('aria-valuetext', `${Math.round(game.xp * 10) / 10} / ${game.xpNeed} · 다음 레벨 ${game.level + 1}`);
    const pacing = combatPacing(game);
    $('phase-label').textContent = championStatus(game) ?? (['rest', 'evolution', 'surge', 'champion', 'harvest'].includes(pacing.kind) ? `${pacing.label} · ${Math.ceil(pacing.remaining)}초` : pacing.label);
    $('phase-label').dataset.pacing = pacing.kind;
    const remaining=burstCooldown(game),ready=canBurst(game),burst=$('burst');
    burst.disabled=!ready;burst.classList.toggle('is-ready',ready);
    burst.style.setProperty('--burst-ready',String(1-Math.min(1,remaining/BURST.cooldown)));
    $('burst-state').textContent=remaining>0?`${remaining.toFixed(1)}초`:{touch:'준비',pad:'A',keys:'Space'}[hand()];
    burst.setAttribute('aria-label',ready?'돌파 · Space':`돌파 준비 중 · ${remaining.toFixed(1)}초`);
    const firstSkill=skillReady && game.signature.activations===0;
    const lesson = coachLine(game, firstSkill), coach = $('coach');
    if (lesson) coach.textContent = lesson;
    coach.hidden = !lesson || needsRecovery;
    const guidance = evolutionGuidance(game);
    const trackedGoal = goalProgress(game);
    // A recipe is noise at 0:00. It appears once the run has met part of it.
    const recipeStarted = guidance.kind !== 'progress' || guidance.progress.parts.some(part => part.done);
    $('evolution-hint').hidden = needsRecovery && game.phase === 'playing' || !trackedGoal && !recipeStarted;
    $('evolution-hint').classList.toggle('is-ready', trackedGoal ? trackedGoal.state === 'complete' : guidance.kind === 'progress' && guidance.progress.ready);
    const parts = trackedGoal ? trackedGoal.parts : guidance.kind === 'progress' && !guidance.progress.ready ? guidance.progress.parts : null;
    const hint = parts ? recipe(trackedGoal ? trackedGoal.name : `${guidance.progress.name} 진화`, parts, !!trackedGoal)
      : trackedGoal ? `목표 · ${trackedGoal.text}` : guidance.hint;
    if (hint !== hintShown) { hintShown = hint; $('evolution-hint').innerHTML = hint; }
    const loadout = weaponLoadout(game);
    const signature = weaponBeltKey(loadout);
    if (signature !== beltKey) {
      beltKey = signature;
      $('weapons').innerHTML = loadout.map(w => w.rank ? `<button type="button" data-inspect-weapon="${w.family}" class="weapon-slot${w.branch ? ' is-specialized' : ''}${w.evolution ? ' is-evolved' : ''}${w.ready ? ' is-ready' : ''}" data-weapon="${w.family}" data-weapon-art="${w.art}" style="--tone:${w.color}" aria-label="${w.label}" title="${w.label} · 장비 살펴보기">${collectionArt(w.art)}${w.stageLabel ? `<small class="weapon-state" aria-hidden="true">${w.stageLabel}</small>` : ''}<span aria-hidden="true">${w.rank}</span></button>` : `<div class="weapon-slot is-empty" aria-label="빈 무기 슬롯"><span aria-hidden="true">+</span></div>`).join('');
    }
  }
  // News of the run (who arrived, what opened) holds the line for a moment;
  // a tip that lands on top of it follows instead of replacing it.
  function notice(text, news = false) {
    const now = performance.now();
    if (!news && now < newsUntil) { waiting = text; return; }
    $('notice').textContent = text; waiting = '';
    noticeUntil = now + 2600; newsUntil = news ? now + 1500 : 0;
    $('notice').classList.add('show');
  }
  function showReceipt(game, receipt) {
    if (!receipt) return;
    earned = {game, receipt, pendingChoice: game.xp >= game.xpNeed, until: game.time + (receipt.kind === 'evolution' || receipt.kind === 'relic' ? 4.5 : 3.2)};
    const node = $('reward-notice');
    node.dataset.kind = receipt.kind;
    node.innerHTML = `<span class="receipt-art" aria-hidden="true">${collectionArt(receipt.art)}</span><span><small>${receipt.label}</small><strong>${receipt.name}</strong><span>${receipt.detail}</span></span>`;
  }
  function clear() {
    earned = null; noticeUntil = newsUntil = 0; waiting = '';
    $('reward-notice').hidden = true;
    $('reward-notice').textContent = '';
    $('notice').textContent = '';
    $('notice').classList.remove('show');
  }
  // Brief messages retire on their own clock, every frame.
  function retire(game, now) {
    $('reward-notice').hidden = !earned || earned.game !== game || game.phase !== 'playing' || game.time >= earned.until;
    if (waiting && now >= newsUntil) notice(waiting);
    else if (now > noticeUntil) $('notice').classList.remove('show');
  }
  return {
    update, notice, showReceipt, clear, retire,
    // The choice just made, while another one is already waiting.
    previousChoice: game => earned?.game === game && earned.pendingChoice ? earned.receipt : null
  };
}
