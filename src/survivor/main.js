import { choiceReceipt } from './choice-feedback.js';
import { openBranchPreview } from './branch-preview.js';
import { reuseCampScene } from './camp-presentation.js';
import { BURST, canBurst, burstCooldown } from './burst.js';
import { landingComboHint } from './landing-combo.js';
import { growthContext, fieldLoadout, upgradeRecipeHint, growthChoice, evolutionGuidance, goalGuidanceMarkup, specializationPreview } from './field-guide.js';
import { loadPreferences, savePreferences, preferenceControls, reduceMotion } from './preferences.js';
import { CHAMPIONS, championStatus } from './champions.js';
import { SIGNATURES, signatureState, canReleaseSignature } from './signature.js';
import { attackPose, isEvolvedWeapon, hurtFeedback, bossHealthTrail } from './impact.js';
import { GIANT } from './enemies.js';
import { combatPacing } from './pacing.js';
import { validExperiment, nextExperimentPlan, experimentProgress } from './experiments.js';
import { runPreparation, validInheritance, primaryBranches, canTakeVow, validGoal, goalFound } from './progression.js';
import { goalProgress, goalRelevant, goalChoiceLabel } from './goals.js';
import { canEquipKeepsake } from './journey.js';
import { specializationFor, SPECIALIZATIONS, RELICS, relicContext, relicEffect } from './expansion.js';
import { ENCOUNTERS, encounterDeadline, encounterTimeLeft, trackedEncounter, encounterDirection, encounterDistance, nearbyChest, openChest, closeChest, chooseCurse, chooseRelic, inspectEncounter, closeEncounterPreview } from './encounters.js';
import './style.css';
import './folio.css';
import './journey-ui.css';
import './combat-ui.css';
import './choice-ui.css';
import './journey-finish.css';
import './branch-preview.css';
import './app-shell.css';
import './night.css';
import { BOSS, bossAttackLabel } from './boss.js';
import { createGame, startGame, updateGame, chooseUpgrade, draftUpgrades, canReroll, rerollUpgrades, pauseGame, resumeGame, spawnEnemy, spawnBoss, orbitPositions, UPGRADE_META, upgradeChange, upgradePattern, xpForLevel, canEvolve, weaponName, EVOLUTIONS, RUN_SECONDS, LIMITS } from './game.js';
import { loadArt, prepareArt, createRenderer } from './render.js';
import { getCharacter, isUnlocked } from './characters.js';
import { loadProfile, saveProfile, recordRun } from './profile.js';
import { campScreen, resultDetails, formatTime, buildSummary, encounterRewardPreview, portrait } from './camp.js';
import { codexScreen, CODEX_GROUPS, codexEntries } from './codex.js';
import { collectionArt } from './collection-art.js';
import { weaponPresentation, weaponLoadout, weaponBeltKey } from './weapon-presentation.js';
import { createAudio, selectAudioEvents } from './audio.js';
import { nearestRecovery, RECOVERY } from './field.js';
const $ = id => document.getElementById(id);
const paths = {
  sword: 'M5 19 17 7M13 4l7-1-1 7-5 5-5-5zM4 14l6 6M3 21l3-3',
  ember: 'M13 2c1 5-3 6-2 10 2-1 3-3 4-4 4 5 6 13-3 14-10-1-10-8-5-13-1 4 1 5 2 5-1-5 3-6 4-12z',
  orbit: 'M12 7l3 5-3 5-3-5zM6 5c-5 4-4 12 2 15M18 19c5-4 4-12-2-15M4 5h3V2M20 19h-3v3',
  fleet: 'M14 3 5 14h7l-2 7 10-12h-8z',
  magnet: 'M5 3v9a7 7 0 0 0 14 0V3h-5v9a2 2 0 0 1-4 0V3zM5 7h5M14 7h5',
  heart: 'M12 21S2 14 2 7a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 7-10 14-10 14z',
  pause: 'M8 5v14M16 5v14',
  sound: 'M4 9h4l5-5v16l-5-5H4zM17 8c2 2 2 6 0 8M20 5c4 4 4 10 0 14',
  mute: 'M4 9h4l5-5v16l-5-5H4zM17 9l5 6M22 9l-5 6',
  star: 'm12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] ?? paths.star}"/></svg>`;
let storage;
// Local visual previews use a disposable profile, never the player's saved journey.
const previewScene = import.meta.env.DEV ? new URLSearchParams(location.search).get('preview') : null;
const visualPreview = [
  'upgrade', 'overflow', 'branch-sword', 'branch-ember', 'branch-orbit', 'recovery-choice', 'evolution', 'record-experiment', 'victory', 'survived', 'defeat', 'event-altar',
  'action-readability', 'projectile-readability', 'feel-sweep', 'feel-detonation', 'feel-horizon', 'boss-practice', 'field-practice', 'ember-coal', 'record-secondary', 'goal-comet', 'spectacle-blade', 'spectacle-flame', 'spectacle-rune', 'burst-lane', 'burst-harvest', 'landing-combo', 'march-front', 'pickup-chase', 'loot-cap', 'interrupt-giant', 'manual-ash', 'manual-ember', 'manual-grove', 'guardian-kills',
  'chain-three', 'chain-five', 'chain-growth-three', 'chain-growth-five',
  'chain-five-contact-first', 'chain-five-contact-second', 'chain-five-contact-third',
  'continuation-sword','continuation-ember','continuation-orbit',
  'growth-ember-three','growth-ember-five','growth-orbit-three','growth-orbit-five','motion-ember-five','motion-orbit-five'
].includes(previewScene);
try {
  storage = visualPreview ? { getItem: () => null, setItem: () => {} } : window.localStorage;
} catch {}
const loaded = loadProfile(storage);
const preferences = loadPreferences(storage);
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
function applyPreferences() {
  const reduced = reduceMotion(preferences, systemMotion.matches);
  document.body.classList.toggle('reduce-motion', reduced);
  if (reduced) for (const animation of $('panel')?.getAnimations({subtree:true}) ?? []) animation.cancel();
}
applyPreferences();
systemMotion.addEventListener('change', applyPreferences);
let profile = loaded.profile,
  storageWarning = loaded.warning;
function persist() {
  if (loaded.canSave && !saveProfile(storage, profile)) storageWarning = '기록을 저장하지 못했어요. 이 창을 닫기 전까지 기록과 해금이 유지돼요.';
}
let game = createGame(Date.now(), profile.selected, profile.keepsake, profile.experiment, runPreparation(profile)),
  renderer = null,
  lastPhase = null,
  lastHud = 0,
  noticeUntil = 0,
  last = 0,
  accumulator = 0;
let stick = {
    x: 0,
    y: 0,
    id: null
  },
  seed = Date.now(),
  sound = true;
const audio = createAudio();
const keys = new Set();
let burstRequest = null;
let signatureRequest = null;
let campView = 'prepare', campSection = 'prepare', codexFilter = 'all', codexSelection = null, preparation = 'inheritance';
let earnedReceipt = null, rerollFeedback = false, codexDetailOpen = false;
let resultReturn = null, pauseSection = 'equipment';
const campMemory = {scroll: {}, details: {}, returnFocus: '[data-open-codex]'};
let panelRoute = '';
let appDialog = null;
let branchDialog = null, previewArt = null;
const resultLayout = matchMedia('(min-width:681px) and (min-height:571px)');
resultLayout.addEventListener('change', placeResultPlan);
const campDetailSelectors = ['.companion-guide', '.mastery-board', '.journey-board', '.camp-records'];
function rememberCamp() {
  if (game.phase !== 'ready' || campView !== 'prepare') return;
  const key = campSection === 'journal' ? 'journal' : preparation;
  campMemory.scroll[key] = $('panel').querySelector(campSection === 'journal' ? '.camp-journal' : '.preparation-editor')?.scrollTop ?? 0;
  campMemory.details[key] = campDetailSelectors.filter(selector => $('panel').querySelector(selector)?.open);
}
function restoreCamp() {
  const key = campSection === 'journal' ? 'journal' : preparation;
  for (const selector of campMemory.details[key] ?? []) { const detail = $('panel').querySelector(selector); if (detail) detail.open = true; }
  const scroller = $('panel').querySelector(campSection === 'journal' ? '.camp-journal' : '.preparation-editor');
  if (scroller) scroller.scrollTop = campMemory.scroll[key] ?? 0;
}
let qaPilot = null;
// The camp opens at once; the battlefield finishes arriving behind it.
let artProgress = 0, departing = false;
try {
  sound = localStorage.getItem('ash-sound') !== 'off';
} catch {/* Private storage can be unavailable. */}
function resetInput() {
  keys.clear();
  burstRequest = null;
  signatureRequest = null;
  stick = {
    x: 0,
    y: 0,
    id: null
  };
  for (const name of ['--x', '--y', '--pad-x', '--pad-y']) $('touch').style.setProperty(name, '0px');
  $('touch').classList.remove('is-held');
}
function initAudio() {
  if (sound && !audio.unlock()) {
    sound = false;
    updateSound();
  }
}
function tone(event) {
  const weapon = ['swing', 'blade-impact'].includes(event) ? 'sword' : ['ember-shot', 'ember-impact'].includes(event) ? 'ember' : ['rune-hit', 'pulse'].includes(event) ? 'orbit' : null;
  if (sound) audio.play(event, weapon ? specializationFor(game, weapon) : null, isEvolvedWeapon(game, weapon));
}
function updateSound() {
  $('sound').innerHTML = icon(sound ? 'sound' : 'mute');
  $('sound').setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기');
  $('sound').setAttribute('aria-pressed', String(sound));
}
function requestBurst() {
  if(!canBurst(game))return;
  burstRequest={
    x:(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+stick.x,
    y:(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0)+stick.y
  };
}
function requestSignature() {
  if (!canReleaseSignature(game)) return;
  signatureRequest={
    x:(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+stick.x,
    y:(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0)+stick.y
  };
}
function notice(text) {
  $('notice').textContent = text;
  noticeUntil = performance.now() + 2600;
  $('notice').classList.add('show');
}
function showReceipt(receipt) {
  if (!receipt) return;
  earnedReceipt = {game, receipt, pendingChoice: game.xp >= game.xpNeed, until: game.time + (receipt.kind === 'evolution' || receipt.kind === 'relic' ? 4.5 : 3.2)};
  const node = $('reward-notice');
  node.dataset.kind = receipt.kind;
  node.innerHTML = `<span class="receipt-art" aria-hidden="true">${collectionArt(receipt.art)}</span><span><small>${receipt.label}</small><strong>${receipt.name}</strong><span>${receipt.detail}</span></span>`;
}
function showDeparture() {
  const button = $('start-game');
  if (!button) return;
  const waiting = departing && !renderer;
  button.toggleAttribute('data-waiting', waiting);
  button.setAttribute('aria-busy', String(waiting));
  button.style.setProperty('--art', String(artProgress));
  button.querySelector('.depart-label').textContent = waiting ? `숲길을 여는 중 ${Math.round(artProgress * 100)}%` : '숲에 들어가기';
}
function start() {
  if (!renderer) { departing = true; initAudio(); showDeparture(); return; }
  departing = false;
  earnedReceipt = null; rerollFeedback = false;
  $('reward-notice').hidden = true;
  $('reward-notice').textContent = '';
  resultReturn = null; pauseSection = 'equipment';
  game.runId ??= crypto.randomUUID();
  noticeUntil = 0;
  $('notice').textContent = '';
  $('notice').classList.remove('show');
  renderer?.clearCelebration();
  initAudio();
  resetInput();
  startGame(game);
  syncPhase();
}
function restart() {
  game = createGame(++seed, game.characterId, profile.keepsake, profile.experiment, runPreparation(profile, game.characterId));
  start();
  last = 0;
  accumulator = 0;
  lastHud = 0;
}
function focusCamp(selector, feedback = false) {
  if (game.phase !== 'ready' || campView !== 'prepare') return;
  const control = $('panel').querySelector(selector);
  control?.focus({preventScroll:true});
  if (control && feedback && !reduceMotion(preferences, systemMotion.matches)) {
    control.animate([{transform:'scale(.985)'},{transform:'none'}],{duration:140,easing:'ease-out'});
  }
}
function camp(focusSelector) {
  rememberCamp();
  resultReturn = null;
  campView = 'prepare';
  game = createGame(++seed, profile.selected, profile.keepsake, profile.experiment, runPreparation(profile));
  lastPhase = null;
  syncPhase();
  if (focusSelector) focusCamp(focusSelector, true);
  last = 0;
  accumulator = 0;
}
function selectCharacter(id) {
  if (game.phase !== 'ready' || !isUnlocked(profile, id)) return;
  if (profile.selected === id) { focusCamp(`[data-character="${id}"]`); return; }
  profile.selected = id;
  profile.inheritances[id] = runPreparation(profile, id).inheritance;
  profile.experiment = validExperiment(id, profile.experiment);
  persist();
  camp(`[data-character="${id}"]`);
}
function prepareExperiment(key) {
  const plan=nextExperimentPlan(game,profile);
  if (game.phase !== 'ended' || !isUnlocked(profile, game.characterId) || key !== plan?.key) return;
  profile.selected = game.characterId;
  profile.experiment = plan.inheritance ? null : validExperiment(game.characterId, key);
  profile.inheritances[game.characterId] = plan.inheritance;
  profile.goal = null;
  persist();
  campSection = 'prepare'; preparation = 'inheritance';
  camp();
  $('start-game').scrollIntoView({block: 'end'});
}
function clearExperiment() {
  if (game.phase !== 'ready') return;
  profile.experiment = null;
  persist();
  camp();
}
function selectInheritance(key, id = game.characterId) {
  if (game.phase !== 'ready' || key !== 'none' && !validInheritance(profile, id, key)) return;
  profile.selected = id; campView = 'prepare'; campSection = 'prepare'; preparation = 'inheritance';
  profile.inheritances[id] = key === 'none' ? null : key;
  profile.experiment = null;
  if (profile.goal?.startsWith('branch:') && primaryBranches(id).includes(profile.goal.slice(7))) profile.goal = null;
  persist(); camp(`[data-inheritance="${key}"]`);
}
function selectKeepsake(id) {
  if (game.phase !== 'ready' || !canEquipKeepsake(profile, id)) return;
  profile.keepsake = id;
  persist();
  camp(`[data-keepsake="${id}"]`);
}
function openCodex() {
  if (campView === 'codex') return;
  campMemory.returnFocus = document.activeElement?.matches('[data-open-entry]') ? '[data-open-entry]' : '[data-open-codex]';
  if (game.phase !== 'ready') return;
  rememberCamp();
  campView = 'codex';
  lastPhase = null; syncPhase();
}
function openCodexEntry(id) {
  const entry = codexEntries(profile).find(entry => entry.id === id);
  if (!entry || game.phase !== 'ready') return;
  codexFilter = entry.group; codexSelection = id; codexDetailOpen = true; openCodex();
  requestAnimationFrame(() => {
    if (game.phase !== 'ready' || campView !== 'codex') return;
    if (matchMedia('(max-width:680px)').matches) $('panel').querySelector('.codex-detail h2')?.focus({preventScroll:true});
    else { const card=$('panel').querySelector(`[data-codex-entry="${id}"]`); card?.scrollIntoView({block:'nearest'}); card?.focus({preventScroll:true}); }
  });
}
function changePreparation(section) {
  if (game.phase !== 'ready' || !['inheritance','keepsake','vow'].includes(section)) return;
  rememberCamp();
  preparation = section;
  for (const tab of $('panel').querySelectorAll('[data-preparation-tab]')) {
    const selected = tab.dataset.preparationTab === section;
    tab.setAttribute('aria-selected', String(selected)); tab.tabIndex = selected ? 0 : -1;
    $(tab.getAttribute('aria-controls')).hidden = !selected;
  }
  restoreCamp();
  focusCamp(`[data-preparation-tab="${section}"]`);
}
function bindPreparation() {
  const tabs = [...$('panel').querySelectorAll('[data-preparation-tab]')];
  tabs.forEach((button, index) => {
    button.onclick = () => changePreparation(button.dataset.preparationTab);
    button.onkeydown = event => {
      const next = event.key === 'ArrowRight' ? (index+1)%tabs.length : event.key === 'ArrowLeft' ? (index+tabs.length-1)%tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length-1 : null;
      if (next === null) return;
      event.preventDefault(); event.stopPropagation();
      changePreparation(tabs[next].dataset.preparationTab);
    };
  });
}
function setSound(enabled) {
  sound=enabled;
  let saved = false;
  try { storage.setItem('ash-sound', sound ? 'on' : 'off'); saved = true; } catch {}
  if (sound) initAudio(); else audio.suspend();
  updateSound();
  return saved;
}
function bindPreferences(root = $('panel')) {
  for (const control of root.querySelectorAll('[data-preference]')) control.onchange=()=>{
    const key=control.dataset.preference;
    let saved;
    if(key==='sound') { saved=setSound(control.checked); control.checked=sound; }
    else {
      preferences[key]=key==='motion' ? control.value : control.checked;
      saved=savePreferences(storage,preferences); applyPreferences();
    }
    root.querySelector('[data-preference-status]').textContent=saved ? '설정을 기억했어요. 다음 여정에도 적용돼요.' : '이 창에 적용했어요. 브라우저 저장은 사용할 수 없어요.';
  };
}
function syncFullscreenControl() {
  const button = $('panel').querySelector('[data-app-fullscreen]');
  if (!button) return;
  button.hidden = !document.fullscreenEnabled;
  const active = !!document.fullscreenElement;
  button.setAttribute('aria-pressed', String(active));
  button.setAttribute('aria-label', active ? '전체 화면 종료' : '전체 화면');
  button.title = button.getAttribute('aria-label');
}
document.addEventListener('fullscreenchange', syncFullscreenControl);
function bindAppTools() {
  syncFullscreenControl();
  $('panel').querySelector('[data-app-fullscreen]').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      const status = $('panel').querySelector('[data-app-status]');
      if (status) status.textContent = '이 브라우저에서 전체 화면을 열 수 없어요.';
    }
  };
  $('panel').querySelector('[data-app-settings]').onclick = event => {
    if (appDialog?.open) return;
    const trigger = event.currentTarget;
    appDialog = document.createElement('dialog');
    appDialog.className = 'app-settings';
    appDialog.setAttribute('aria-labelledby', 'app-settings-title');
    appDialog.innerHTML = `<header><div><p class="eyebrow">PREFERENCES</p><h2 id="app-settings-title">게임 설정</h2></div><button class="app-settings-close" aria-label="설정 닫기" autofocus>×</button></header>${preferenceControls(preferences, sound)}<p class="app-settings-hint">설정을 바꿔도 여정 기록은 그대로 유지돼요.</p>`;
    appDialog.querySelector('[data-preference-status]').textContent = '효과음과 화면 표현을 편하게 맞춰보세요.';
    document.body.append(appDialog);
    bindPreferences(appDialog);
    appDialog.querySelector('.app-settings-close').onclick = () => appDialog.close();
    appDialog.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      const controls = [...appDialog.querySelectorAll('button,input,select')];
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    appDialog.addEventListener('close', () => {
      appDialog.remove(); appDialog = null;
      if (trigger.isConnected) trigger.focus({preventScroll: true});
    }, {once: true});
    appDialog.showModal();
  };
}
function bindPauseTabs() {
  const tabs = [...$('panel').querySelectorAll('[data-pause-tab]')];
  const scroller = $('panel').querySelector('.folio-body'), positions = {};
  const select = tab => {
    positions[pauseSection] = scroller.scrollTop;
    pauseSection = tab.dataset.pauseTab;
    for (const button of tabs) {
      const selected = button === tab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      $(button.getAttribute('aria-controls')).hidden = !selected;
    }
    scroller.scrollTop = positions[pauseSection] ?? 0;
    tab.focus({preventScroll: true});
  };
  tabs.forEach((tab, index) => {
    tab.onclick = () => select(tab);
    tab.onkeydown = event => {
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
        : event.key === 'ArrowRight' ? (index + 1) % tabs.length
        : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length : null;
      if (next === null) return;
      event.preventDefault(); event.stopPropagation(); select(tabs[next]);
    };
  });
}
function selectVow(id) {
  if (game.phase !== 'ready' || !canTakeVow(profile, id)) return;
  profile.vow = id; persist(); camp(`[data-vow="${id}"]`);
}
function selectGoal(id) {
  if (game.phase !== 'ready' || id !== null && (!validGoal(id) || goalFound(profile, id))) return;
  const scroll = $('panel').scrollTop;
  const codexScroll = ['.codex-grid', '.codex-layout', '.codex-detail'].map(selector => [selector, $('panel').querySelector(selector)?.scrollTop ?? 0]);
  profile.goal = profile.goal === id ? null : id;
  if (profile.goal?.startsWith('branch:') && primaryBranches(game.characterId).includes(profile.goal.slice(7))) profile.inheritances[game.characterId] = null;
  profile.experiment = null;
  persist();
  game = createGame(++seed, profile.selected, profile.keepsake, null, runPreparation(profile));
  lastPhase = null; syncPhase();
  $('panel').scrollTop = scroll;
  for (const [selector, top] of codexScroll) { const element = $('panel').querySelector(selector); if (element) element.scrollTop = top; }
  requestAnimationFrame(() => $('panel').querySelector(campView === 'codex' ? '[data-codex-goal]' : '[data-open-codex]')?.focus({preventScroll: true}));
}
function closeCodex() {
  if (game.phase !== 'ready' || campView !== 'codex') return;
  if (resultReturn) {
    const previous = resultReturn;
    resultReturn = null; game = previous.game; campView = 'prepare';
    lastPhase = null; syncPhase();
    for (const selector of previous.details) $('panel').querySelector(selector)?.setAttribute('open', '');
    $('panel').querySelector('.result-body').scrollTop = previous.scroll;
    requestAnimationFrame(() => $('panel').querySelector(previous.focus)?.focus({preventScroll: true}));
    return;
  }
  campView = 'prepare';
  lastPhase = null; syncPhase();
  requestAnimationFrame(() => $('panel').querySelector(campMemory.returnFocus)?.focus({preventScroll: true}));
}
function changeCampSection(section) {
  if (game.phase !== 'ready' || !['prepare', 'journal'].includes(section)) return;
  rememberCamp();
  const inCamp = campView === 'prepare';
  campView = 'prepare'; resultReturn = null; campSection = section;
  if (inCamp) {
    $('panel').querySelector('.camp-controls').hidden = section !== 'prepare';
    $('panel').querySelector('.camp-journal').hidden = section !== 'journal';
    for (const tab of $('panel').querySelectorAll('.camp-tabs [data-camp-section]')) tab.setAttribute('aria-pressed',String(tab.dataset.campSection === section));
    panelRoute = `prepare:${section}`;
    restoreCamp();
  } else { lastPhase = null; syncPhase(); }
  focusCamp(`.camp-tabs [data-camp-section="${section}"]`);
}
function updateCodex(filter, entry) {
  if (game.phase !== 'ready' || campView !== 'codex') return;
  if (filter && !Object.hasOwn(CODEX_GROUPS, filter)) return;
  if (entry && !codexEntries(profile).some(e => e.id === entry)) return;
  const gridScroll = $('panel').querySelector('.codex-grid').scrollTop;
  const bodyScroll = $('panel').querySelector('.codex-layout').scrollTop;
  if (filter) { codexFilter = filter; codexSelection = null; codexDetailOpen = false; }
  if (entry) { codexSelection = entry; codexDetailOpen = true; }
  lastPhase = null; syncPhase();
  $('panel').querySelector('.codex-grid').scrollTop = filter ? 0 : gridScroll;
  $('panel').querySelector('.codex-layout').scrollTop = filter ? 0 : bodyScroll;
  requestAnimationFrame(() => {
    if (game.phase !== 'ready' || campView !== 'codex') return;
    if (entry && matchMedia('(max-width:680px)').matches) {
      $('panel').querySelector('.codex-detail h2')?.focus({preventScroll: true});
      $('panel').querySelector('.codex-layout').scrollTop = 0;
    } else $('panel').querySelector(filter ? `[data-codex-filter="${filter}"]` : `[data-codex-entry="${entry}"]`)?.focus({preventScroll: true});
  });
}
function pause() {
  if (pauseGame(game)) {
    audio.suspend();
    resetInput();
    syncPhase();
  }
}
function resume() {
  initAudio();
  resetInput();
  resumeGame(game);
  syncPhase();
  last = 0;
  accumulator = 0;
}
function closePreview() {
  if (!closeEncounterPreview(game)) return;
  initAudio(); resetInput(); last = 0; accumulator = 0;
  lastPhase = null; syncPhase();
}
function leaveChest() {
  if (!closeChest(game)) return;
  initAudio(); resetInput(); last = 0; accumulator = 0;
  lastPhase = null; syncPhase();
}
// Only the artwork moves. The valid choice takes effect immediately and input
// resumes through syncPhase; this never delays or replays a gameplay mutation.
function captureChoice(key) {
  if (reduceMotion(preferences, systemMotion.matches)) return null;
  const art = $('panel').querySelector(`[data-upgrade="${key}"], [data-relic="${key}"]`)?.querySelector('.upgrade-icon');
  if (!art) return null;
  return {art:art.innerHTML,from:art.getBoundingClientRect(),family:EVOLUTIONS[key]?.weapon ?? SPECIALIZATIONS[key]?.weapon ?? (['sword','ember','orbit'].includes(key) ? key : null),relic:game.phase === 'relic'};
}
function carryChoice(flight) {
  if (!flight || game.phase !== 'playing' || reduceMotion(preferences, systemMotion.matches)) return;
  const target = flight.family ? $('weapons').querySelector(`[data-weapon="${flight.family}"]`) : flight.relic ? document.querySelector('.health-pocket') : $('hp-bar');
  if (!target || target.hidden) return;
  const to = target.getBoundingClientRect();
  if (!to.width || !to.height) return;
  const node = document.createElement('span');
  node.className = 'choice-flight'; node.setAttribute('aria-hidden','true'); node.innerHTML = flight.art;
  const x = flight.from.x + flight.from.width / 2 - 25, y = flight.from.y + flight.from.height / 2 - 25;
  node.style.left = `${x}px`; node.style.top = `${y}px`; document.body.append(node);
  const animation = node.animate([{transform:'translate(0,0) scale(1)',opacity:1},{transform:`translate(${to.x + to.width / 2 - 25 - x}px,${to.y + to.height / 2 - 25 - y}px) scale(.4)`,opacity:0}],{duration:420,easing:'cubic-bezier(.22,.8,.25,1)'});
  animation.finished.then(()=>node.remove(),()=>node.remove());
}
function choose(key) {
  initAudio();
  const receipt = choiceReceipt(game, key);
  const flight = receipt ? captureChoice(key) : null;
  if (game.phase === 'relic') {
    if (chooseRelic(game, key)) { resetInput(); showReceipt(receipt); lastPhase = null; syncPhase(); carryChoice(flight); }
    return;
  }
  if (chooseUpgrade(game, key)) {
    if (EVOLUTIONS[key]) renderer?.celebrateEvolution(key, game.time);
    resetInput(); rerollFeedback = false;
    showReceipt(receipt);
    lastPhase = null;
    syncPhase();
    carryChoice(flight);
  }
}
function panel(html, compact = false) {
  const scene = game.phase === 'ready' && campView === 'prepare' ? $('panel').querySelector('.camp-scene') : null;
  $('panel').className = `panel phase-${game.phase}${compact ? ' is-compact' : ''}`;
  $('panel').innerHTML = html;
  if (scene) reuseCampScene(scene, $('panel').querySelector('.camp-scene'), () => reduceMotion(preferences, systemMotion.matches), () => game.phase === 'ready' && campView === 'prepare');
  const route = game.phase === 'ready' ? `${campView}:${campView === 'prepare' ? campSection : ''}` : game.phase;
  if (route !== panelRoute) $('panel').classList.add('is-entering');
  panelRoute = route;
  // Keep returning to combat reachable while long field notes scroll inside.
  const actions = $('panel').querySelector(':scope > .panel-actions');
  if (actions && ['paused', 'preview', 'event'].includes(game.phase)) {
    $('panel').classList.add('has-folio-body');
    if (!$('panel').querySelector(':scope > .folio-body')) {
      const body = document.createElement('div');
      body.className = 'folio-body';
      body.tabIndex = 0;
      body.setAttribute('aria-label', '여정 안내');
      while ($('panel').firstElementChild !== actions) body.append($('panel').firstElementChild);
      $('panel').prepend(body);
    }
  }
  if (['upgrade', 'relic'].includes(game.phase)) {
    // Cards scroll as one region; the decision header and reroll stay reachable.
    const grid = $('panel').querySelector('.upgrade-grid');
    grid.classList.add('choice-list');
    grid.tabIndex = 0;
    grid.setAttribute('aria-label', game.phase === 'upgrade' ? '성장 선택 목록' : '유물 선택 목록');
  }
  $('panel').scrollTop = 0;
  requestAnimationFrame(() => {
    if ($('overlay').hidden || game.phase === 'playing') return;
    // An early keyboard/tab action takes precedence over the default entry focus.
    if ($('panel').contains(document.activeElement)) return;
    const primary = $('panel').querySelector('#start-game, #restart-game, #resume-game');
    // Enter works at once; the ring appears when the keyboard is actually used.
    primary?.setAttribute('data-quiet-focus', '');
    (primary ?? $('panel').querySelector('[data-codex-filter][aria-pressed="true"]') ?? $('panel').querySelector('button:not(:disabled)'))?.focus({
      preventScroll: true
    });
  });
}
// Wide results have room for a next-run plan beside the loot. On phones,
// earned equipment comes first. Reparent the same control on rotation/resize.
function placeResultPlan() {
  if (game.phase !== 'ended' || !$('panel').classList.contains('is-result')) return;
  const plan = $('panel').querySelector('.next-experiment');
  if (!plan) return;
  const focused = plan.contains(document.activeElement) ? document.activeElement : null;
  if (resultLayout.matches) $('panel').querySelector('.result-caption').append(plan);
  else $('panel').querySelector('.result-ledger .run-notes').before(plan);
  focused?.focus({preventScroll:true});
}
// A number never breaks away from the words it belongs to.
const clauses = text => text.split(' · ').map((part, i, all) => `<span class="clause">${part}${i < all.length - 1 ? ' ·' : ''}</span>`).join(' ');
function buildGuide() {
  return `<details class="build-guide"><summary>무기 진화 조건 보기</summary>${Object.entries(EVOLUTIONS).map(([key, recipe]) => `<div><strong>${UPGRADE_META[key].name}</strong><span>${game.ranks[key] ? '진화 완료' : recipe.requirement}</span></div>`).join('')}</details>`;
}
function syncPhase() {
  if(branchDialog?.open && game.phase !== 'upgrade') branchDialog.close();
  if (game.phase === 'ended' && ['defeat', 'victory'].includes(game.outcome)) {
    game.endAt ??= performance.now();
    game.endAge = (performance.now() - game.endAt) / 1000;
    game.player.deathAge = game.endAge;
    // A won night holds long enough for the light to come back.
    if (game.endAge < (game.outcome === 'victory' ? 1.6 : .8)) {
      $('overlay').hidden = true;
      $('hud').inert = true;
      resetInput();
      return;
    }
  }
  if (lastPhase === game.phase) return;
  lastPhase = game.phase;
  document.body.dataset.phase = game.phase;
  $('overlay').dataset.screen = game.phase === 'ready' ? campView : game.phase;
  resetInput();
  accumulator = 0;
  const inPlay = game.phase === 'playing';
  $('overlay').hidden = inPlay;
  $('hud').hidden = game.phase === 'ready';
  $('hud').inert = !inPlay;
  if (inPlay) {
    document.activeElement?.blur();
    updateHud();
    return;
  }
  if (game.phase === 'ready') {
    panel(campView === 'codex' ? codexScreen(profile, codexFilter, codexSelection, !!resultReturn, codexDetailOpen) : campScreen(game, profile, storageWarning, campSection, preparation));
    $('panel').classList.toggle('is-codex', campView === 'codex');
    $('panel').classList.toggle('is-camp', campView === 'prepare');
    for (const button of $('panel').querySelectorAll('[data-camp-section]')) button.onclick = () => changeCampSection(button.dataset.campSection);
    $('panel').querySelectorAll('[data-inheritance]').forEach(button => button.onclick = () => selectInheritance(button.dataset.inheritance));
    $('panel').querySelector('[data-prepare-inheritance]')?.addEventListener('click', event => selectInheritance(event.currentTarget.dataset.prepareInheritance, event.currentTarget.dataset.heir));
    if (campView === 'prepare') restoreCamp();
    bindPreparation();
    bindAppTools();
    $('panel').querySelector('[data-open-entry]')?.addEventListener('click',event=>openCodexEntry(event.currentTarget.dataset.openEntry));
    $('start-game')?.addEventListener('click', start);
    showDeparture();
    $('panel').querySelector('[data-open-codex]')?.addEventListener('click', () => {
      codexDetailOpen = false;
      if (campView === 'codex') { lastPhase = null; syncPhase(); }
      else openCodex();
    });
    $('panel').querySelector('[data-close-codex]')?.addEventListener('click', closeCodex);
    for (const button of $('panel').querySelectorAll('[data-codex-filter]')) button.onclick = () => updateCodex(button.dataset.codexFilter);
    for (const button of $('panel').querySelectorAll('[data-codex-entry]')) button.onclick = () => updateCodex(null, button.dataset.codexEntry);
    $('panel').querySelector('[data-codex-list]')?.addEventListener('click', () => {
      codexDetailOpen = false; lastPhase = null; syncPhase();
      requestAnimationFrame(() => {
        const entry = $('panel').querySelector('[data-codex-entry][aria-pressed="true"]');
        entry?.scrollIntoView({block: 'center'}); entry?.focus({preventScroll: true});
      });
    });
    for (const button of document.querySelectorAll('[data-keepsake]')) button.onclick = () => selectKeepsake(button.dataset.keepsake);
    for (const button of $('panel').querySelectorAll('[data-vow]')) button.onclick = () => selectVow(button.dataset.vow);
    $('panel').querySelector('[data-codex-goal]')?.addEventListener('click', event => selectGoal(event.currentTarget.dataset.codexGoal));
    $('panel').querySelector('[data-goal-prepare]')?.addEventListener('click', () => {
      preparation = 'inheritance';
      changeCampSection('prepare');
      requestAnimationFrame(() => $('start-game')?.focus({preventScroll: true}));
    });
    $('panel').querySelector('[data-clear-goal]')?.addEventListener('click', () => selectGoal(null));
    for (const button of document.querySelectorAll('[data-character]')) button.onclick = () => selectCharacter(button.dataset.character);
    $('panel').querySelector('[data-clear-experiment]')?.addEventListener('click', clearExperiment);
  } else if (game.phase === 'upgrade') {
    const lowHealth = game.player.hp <= game.player.maxHp * .4;
    const recoveryOffered = game.choices.some(key => key === 'heal' || key === 'vitality');
    const choosingBranch = game.choices.some(key => SPECIALIZATIONS[key]);
    const upcomingBranch = game.choices.map(key=>specializationPreview(game,key)).find(path=>path && game.ranks[path.weapon] === 1);
    const previewBranches = choosingBranch ? game.choices.filter(key=>SPECIALIZATIONS[key]) : upcomingBranch?.branches;
    const previous = earnedReceipt?.game === game && earnedReceipt.pendingChoice ? earnedReceipt.receipt : null;
    panel(`<div class="upgrade-top"><div class="decision-companion" aria-hidden="true">${portrait(game.characterId, true)}</div><div><p class="eyebrow">${getCharacter(game.characterId).name} · 성장의 갈림길</p><h1 id="panel-title">어떤 힘을 키울까요?</h1><p class="panel-lead">하나의 힘을 골라 전투를 이어가세요.</p><p class="upgrade-health${lowHealth ? ' is-low' : ''}"><span>현재 체력</span><strong>${Math.ceil(game.player.hp)} / ${game.player.maxHp}</strong>${lowHealth ? `<small>${recoveryOffered ? '회복 선택 가능' : '체력 낮음'}</small>` : ''}</p></div><div class="level-medal"><small>레벨</small><b>${game.level}</b></div></div>${previous ? `<div class="previous-choice" role="status" data-kind="${previous.kind}"><span class="receipt-art" aria-hidden="true">${collectionArt(previous.art)}</span><span><small>방금 선택</small><strong>${previous.name}</strong><span>${previous.detail}</span></span><span class="receipt-check" aria-hidden="true">✓</span></div>` : ''}${choosingBranch ? '<p class="upgrade-commitment">전문화는 무기마다 이번 판에 한 갈래만 선택해요. 진화 후에도 유지돼요.</p>' : ''}<p class="choice-instruction"><span>${game.choices.length}개의 선택 · 전투 일시정지</span><span class="choice-shortcuts">키보드 <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></span></p><div class="upgrade-grid">${game.choices.map((key, i) => {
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
      return `<button class="upgrade-card${(key === game.experiment || goalRelevant(game, key)) ? ' is-experiment' : ''}${lowHealth && ['heal', 'vitality'].includes(key) ? ' is-recovery' : ''}" data-upgrade="${key}" data-choice-kind="${choice.kind}" data-growth="${["heal", "vitality"].includes(key) ? "recovery" : ["ember", "comet", "wildfire", "detonation"].includes(key) ? "flame" : ["orbit", "lunar", "bulwark", "horizon"].includes(key) ? "rune" : ["sword", "dawn", "sweep", "duelist", "might"].includes(key) ? "blade" : "support"}" data-weapon-art="${weapon?.art ?? key}" style="--tone:${m.color}">${(key === game.experiment || goalRelevant(game, key)) ? `<span class="experiment-badge">${goalChoiceLabel(game,key) || '이번 판의 목표'}</span>` : ''}<span class="choice-heading"><b>${pattern ? '공격 변화' : choice.label}</b><small>${choice.step}</small></span><span class="upgrade-icon">${collectionArt(weapon?.art ?? key) || icon(m.icon)}</span><strong>${m.name}</strong>${weapon?.branch ? `<span class="upgrade-path">${weapon.branchName} 유지</span>` : ''}<p>${key === 'comet' && game.ranks.wildfire ? '연소 전문화를 유지하며 불의 지속 피해를 강화해요.' : m.description}</p><span class="upgrade-change"><small>${pattern ? '공격이 달라져요' : '선택하면'}</small>${pattern ? `<span class="pattern-change" data-pattern-change>${pattern}</span><span class="pattern-stats">${clauses(numbers)}</span>` : clauses(fullChange)}${comboHint ? `<br><span data-combo-hint>${comboHint}</span>` : ''}</span>${recipe ? `<span class="recipe-link">${recipe}</span>` : ''}<span class="pick-label">${choice.action} <kbd>${i + 1}</kbd></span></button>`;
    }).join('')}</div>${growthContext(game)}<div class="reroll-row"><button class="secondary" data-reroll ${canReroll(game) ? '' : 'disabled'}>성장 다시 뽑기 · ${game.rerolls}회 남음</button>${previewBranches?.length ? `<button class="secondary" data-preview-branches>${choosingBranch ? '전투법 비교' : `${UPGRADE_META[upcomingBranch.weapon].name} 전투법 보기`}</button>` : ''}<p role="status">${rerollFeedback ? '후보가 바뀌었어요. ' : ''}${game.rerolls === 0 ? '이번 판의 기회를 모두 사용했어요' : '진화 후보는 유지돼요.'}</p></div>`);
    $('panel').querySelector('[data-preview-branches]')?.addEventListener('click',event=>{
      if(branchDialog?.open) return;
      const trigger=event.currentTarget;
      branchDialog=openBranchPreview({branches:previewBranches,characterId:game.characterId,art:previewArt,preferences,onClose:()=>{
        branchDialog=null;
        if(trigger.isConnected) trigger.focus({preventScroll:true});
      }});
    });
    $('panel').querySelector('[data-reroll]').onclick = () => {
      const previous = new Set(game.choices);
      if (!rerollUpgrades(game)) return;
      rerollFeedback = true;
      const freshChoice = game.choices.find(key => !previous.has(key)) ?? game.choices[0];
      lastPhase = null; syncPhase();
      requestAnimationFrame(() => $('panel').querySelector(`[data-upgrade="${freshChoice}"]`)?.focus());
    };
    for (const button of document.querySelectorAll('[data-upgrade]')) button.onclick = () => choose(button.dataset.upgrade);
  } else if (game.phase === 'relic') {
    panel(`<div class="upgrade-top relic-top"><div class="decision-companion" aria-hidden="true">${portrait(game.characterId, true)}</div><div><p class="eyebrow">${ENCOUNTERS[game.rewardFrom].name} 완료 · 숲이 남긴 선물</p><h1 id="panel-title">어떤 유물을 가져갈까요?</h1><p class="panel-lead">이번 판 내내 함께할 힘 하나를 고르세요.</p></div><span class="decision-earned" aria-hidden="true">${icon('star')}</span></div>${goalGuidanceMarkup(game)}<p class="choice-instruction"><span>하나를 획득 · 전투 일시정지</span><span class="choice-shortcuts">키보드 <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></span></p><div class="upgrade-grid">${game.relicChoices.map((key, i) => { const m = RELICS[key], context = relicContext(game, key); return `<button class="upgrade-card relic-card${goalRelevant(game, key) ? ' is-experiment' : ''}" data-relic="${key}" style="--tone:${m.color}">${goalRelevant(game, key) ? '<span class="experiment-badge">이번 판의 목표</span>' : ''}<small class="relic-fit is-${context.kind}">${context.label}</small><span class="upgrade-icon">${collectionArt(key) || icon(m.icon)}</span><strong>${m.name}</strong><p class="relic-decision">${context.detail}</p><span class="upgrade-change"><small>이번 여정의 효과</small>${relicEffect(game, key, true)}</span><span class="pick-label">이 유물 선택 <kbd>${i+1}</kbd></span></button>`; }).join('')}</div>`);
    for (const button of document.querySelectorAll('[data-relic]')) button.onclick = () => choose(button.dataset.relic);
  } else if (game.phase === 'preview') {
    const event = game.encounters.find(event => event.kind === game.previewEncounter);
    panel(`<p class="eyebrow">선택할 수 있는 보상</p><h1 id="panel-title">${ENCOUNTERS[event.kind].name}의 보상</h1><p class="panel-lead">${event.kind === 'altar' ? '원 안에서 총 10초 버티면 보상을 얻어요. 범위 밖에서는 진행이 멈춰요.' : '상자에 접근해 저주를 수락하면 18초간 일반 적의 이동 속도와 접촉 피해가 25% 증가해요.'}</p><p class="encounter-deadline">${encounterDeadline(game, event)}</p>${encounterRewardPreview(game, event)}<div class="panel-actions"><button id="close-preview" class="primary">전장으로 돌아가기</button></div><p class="controls-note">살펴보는 동안 전투와 사건의 시간이 멈춰요.</p>`);
    $('close-preview').onclick = closePreview;
  } else if (game.phase === 'event') {
    panel(`<p class="eyebrow">저주 상자의 계약</p><h1 id="panel-title">저주를 받아들일까요?</h1><p class="panel-lead">18초 동안 일반 적의 이동 속도와 접촉 피해가 25% 증가해요.</p><div class="curse-contract"><strong>살아남으면 아래 유물 중 하나 선택</strong><p>지금은 시간이 멈춰 있어요. 도전을 수락한 뒤부터 저주가 시작돼요.</p></div><p class="encounter-deadline">${encounterDeadline(game, nearbyChest(game))}</p>${encounterRewardPreview(game, nearbyChest(game))}<div class="panel-actions"><button id="accept-curse" class="primary">저주 받아들이기</button><button id="close-chest" class="secondary">나중에 결정하기</button></div><button id="decline-curse" class="decline-contract">이번 판의 상자 포기</button>`);
    $('close-chest').onclick = leaveChest;
    for (const [id, accept] of [['accept-curse',true],['decline-curse',false]]) $(id).onclick = () => { if (chooseCurse(game,accept)) { resetInput(); lastPhase=null; syncPhase(); } };
  } else if (game.phase === 'paused') {
    panel(`<header class="pause-heading"><p class="eyebrow">여정의 쉼표</p><h1 id="panel-title">잠시 쉬어가세요</h1><p class="panel-lead">${formatTime(game.time)} 경과 · ${game.kills} 처치 · 레벨 ${game.level}</p></header>
      <div class="pause-tabs" role="tablist" aria-label="일시정지 메뉴">${[['equipment','장비와 효과'],['settings','화면·소리']].map(([id, label]) => `<button id="pause-tab-${id}" role="tab" data-pause-tab="${id}" aria-controls="pause-${id}" aria-selected="${pauseSection === id}" tabindex="${pauseSection === id ? 0 : -1}">${label}</button>`).join('')}</div>
      <div class="folio-body" tabindex="0" aria-label="여정 안내"><section id="pause-equipment" role="tabpanel" aria-labelledby="pause-tab-equipment" ${pauseSection === 'equipment' ? '' : 'hidden'}>${fieldLoadout(game)}<details class="run-notes"><summary>이번 판의 효과와 성장 기록</summary>${buildSummary(game)}${buildGuide()}</details></section><section id="pause-settings" role="tabpanel" aria-labelledby="pause-tab-settings" ${pauseSection === 'settings' ? '' : 'hidden'}>${preferenceControls(preferences,sound)}</section></div>
      <div class="panel-actions"><button id="resume-game" class="primary">전투 계속하기</button></div><p class="controls-note">시간과 적의 움직임이 모두 정지되어 있어요.</p>`, true);
    $('resume-game').onclick = resume;
    bindPauseTabs(); bindPreferences();
  } else if (game.phase === 'ended') {
    const win = game.outcome === 'victory',
      survived = game.outcome === 'survived',
      record = game.kills > profile.bestKills;
    const saved = recordRun(profile, game);
    profile = saved.profile;
    if (saved.added) {
      game.resultRewards = { discoveries: saved.discoveries, unlocked: saved.unlocked, challenges: saved.challenges, mastery: saved.mastery, record };
      persist();
    }
    const rewards = game.resultRewards ?? saved;
    panel(`<div class="result-body" tabindex="0" aria-label="이번 여정의 결과" data-outcome="${game.outcome}"><section class="result-summary" aria-label="여정 요약"><img class="result-hero" src="${import.meta.env.BASE_URL}art/survivor/portrait-${game.characterId}-v1.webp" width="1024" height="1536" alt="" decoding="async">
      <div class="result-caption"><p class="result-outcome">${win ? '군주 격파' : survived ? '생존 완료' : '여정 종료'} · ${getCharacter(game.characterId).name}</p>
      <header class="result-heading"><h1 id="panel-title">${win ? '재의 군주를 쓰러뜨렸어요' : survived ? '끝까지 살아 돌아왔어요' : '잠시 쓰러졌을 뿐이에요'}</h1><p class="panel-lead">${win ? '숲에 다시 아침이 와요.' : survived ? '다음에는 남은 군주를 쓰러뜨려 보세요.' : '이번에 찾은 것은 모두 남아 있어요.'}</p></header>
      <div class="result-stats"><div><small>생존 시간</small><strong>${formatTime(game.time)}</strong></div><div><small>처치${rewards.record ? ' <b>새 기록</b>' : ''}</small><strong>${game.kills.toLocaleString('ko-KR')}</strong></div><div><small>도달 레벨</small><strong>${game.level}</strong></div></div></div>
      </section><section class="result-ledger" aria-label="발견과 여정 기록">${resultDetails(game, profile, rewards.unlocked, storageWarning, rewards.challenges, rewards.discoveries, rewards.mastery)}<p class="result-best">${rewards.record ? '새로운 처치 기록! · ' : ''}최고 기록 ${profile.bestKills.toLocaleString('ko-KR')} 처치</p></section>
    </div><div class="panel-actions"><button id="restart-game" class="primary" title="현재 선택한 동료와 출발 준비로 다시 시작">다시 숲으로 <span aria-hidden="true">→</span></button><button id="camp-game" class="secondary">출발 준비</button></div>`, true);
    $('panel').classList.add('is-result');
    placeResultPlan();
    $('restart-game').onclick = restart;
    const reviewEntry = (id, focus) => {
      const entry = codexEntries(profile).find(e => e.id === id);
      if (!entry) return;
      const previous = {game, focus, scroll: $('panel').querySelector('.result-body').scrollTop,
        details: ['.run-notes', '.battle-record'].filter(selector => $('panel').querySelector(selector)?.open)};
      campSection = 'prepare'; codexFilter = entry.group; codexSelection = id; codexDetailOpen = true;
      camp(); resultReturn = previous; openCodex();
      requestAnimationFrame(() => {
        if (game.phase !== 'ready' || campView !== 'codex') return;
        if (matchMedia('(max-width:680px)').matches) {
          $('panel').querySelector('.codex-detail h2')?.focus({preventScroll: true});
          $('panel').querySelector('.codex-layout').scrollTop = 0;
        } else {
          const card = $('panel').querySelector(`[data-codex-entry="${id}"]`);
          card?.scrollIntoView({block: 'nearest'}); card?.focus({preventScroll: true});
        }
      });
    };
    $('panel').querySelectorAll('[data-result-entry]').forEach(button => button.addEventListener('click', () => {
      const id = button.dataset.resultEntry;
      reviewEntry(id, `[data-result-entry="${id}"]`);
    }));
    $('panel').querySelectorAll('[data-result-preparation]').forEach(button => button.addEventListener('click', event => {
      const {resultPreparation: target, resultKeepsake: keepsake} = event.currentTarget.dataset;
      campSection = target === 'journal' ? 'journal' : 'prepare';
      if (target === 'keepsake') preparation = 'keepsake';
      camp();
      requestAnimationFrame(() => {
        const control = $('panel').querySelector(keepsake ? `[data-keepsake="${keepsake}"]` : '.camp-tabs [data-camp-section="journal"]');
        control?.scrollIntoView({block: 'nearest'}); control?.focus({preventScroll: true});
      });
    }));
    $('camp-game').onclick = () => { campSection = 'prepare'; camp(); };
    $('panel').querySelector('[data-experiment]')?.addEventListener('click', event => prepareExperiment(event.currentTarget.dataset.experiment));
  }
  updateHud();
}
let beltKey = '';
// One instruction at a time, in the order a first run needs them.
function coachLine(firstSkill) {
  const touch = matchMedia('(pointer:coarse)').matches;
  if (firstSkill) return touch ? '고유기 충전 완료 · 오른쪽 버튼을 눌러 보세요' : '고유기 충전 완료 · 방향을 정하고 E를 누르세요';
  if (game.time < 5) return touch ? '화면을 끌어 움직이세요 · 공격은 자동이에요' : 'WASD로 움직이세요 · 공격은 자동이에요';
  if (game.time < 11) return '쓰러진 적이 남긴 파란 조각을 모으세요';
  if (game.time < 16 && !game.burst.uses) return touch ? '둘러싸이면 돌파를 눌러 빠져나오세요' : '둘러싸이면 Space로 돌파하세요';
  return '';
}
function updateHud() {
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
  $('signature-control-state').textContent=skillReady?(matchMedia('(pointer:coarse)').matches?'발동':'E'):ability.state==='rest'?'회복 중':ability.state==='guard'?'보호 중':`${Math.floor(game.signature.charge*100)}%`;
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
    $('encounter-copy').textContent = ( encounter.kind === 'chest' && encounter.state === 'active' ? `저주 ${Math.ceil(meta.duration-encounter.progress)}초 · 일반 적 속도·접촉 피해 +25%` : encounter.kind === 'altar' && encounter.state === 'active' ? `봉인 ${Math.min(10,Math.floor(encounter.progress))}/10초 · ${distance <= meta.radius ? '범위 안에서 버티세요' : '제단으로 돌아가면 계속 진행'}` : encounter.kind === 'altar' ? `${Math.round(distance)} 거리 · 원 안에서 10초 버티면 유물` : `${Math.round(distance)} 거리 · 저주를 견디면 유물`) + deadline;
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
    $('boss-hp-loss').style.width = `${bossHealthTrail(boss, game.time, reduceMotion(preferences, systemMotion.matches)) / boss.maxHp * 100}%`;
    $('boss-health-value').textContent = `체력 ${Math.ceil(boss.hp / boss.maxHp * 100)}%`;
    $('boss-health').setAttribute('aria-valuenow', String(Math.round(boss.hp / boss.maxHp * 100)));
    $('boss-health').setAttribute('aria-valuetext', `${Math.ceil(boss.hp)} / ${boss.maxHp}`);
  }
  const recovery = nearestRecovery(game),
    needsRecovery = game.player.hp / game.player.maxHp < .6;
  $('recovery-hint').hidden = !needsRecovery || game.phase !== 'playing';
  $('recovery-hint').textContent = recovery ? `회복 열매 +${RECOVERY.amount} · ${recovery.direction} · 거리 ${Math.ceil(recovery.distance / 10) * 10}${recovery.remaining <= 10 ? ` · ${recovery.remaining}초 뒤 사라짐` : ''}` : '체력 위험 · 무리의 가장자리로 빠져나오세요';
  const p = game.player;
  const hurt = hurtFeedback(game, reduceMotion(preferences, systemMotion.matches));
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
  $('burst-state').textContent=remaining>0?`${remaining.toFixed(1)}초`:matchMedia('(pointer:coarse)').matches?'준비':'Space';
  burst.setAttribute('aria-label',ready?'돌파 · Space':`돌파 준비 중 · ${remaining.toFixed(1)}초`);
  const firstSkill=skillReady && game.signature.activations===0;
  const lesson = coachLine(firstSkill), coach = $('coach');
  if (lesson) coach.textContent = lesson;
  coach.hidden = !lesson || needsRecovery;
  const guidance = evolutionGuidance(game);
  const trackedGoal = goalProgress(game);
  // A recipe is noise at 0:00. It appears once the run has met part of it.
  const recipeStarted = guidance.kind !== 'progress' || guidance.progress.parts.some(part => part.done);
  $('evolution-hint').hidden = needsRecovery && game.phase === 'playing' || !trackedGoal && !recipeStarted;
  $('evolution-hint').classList.toggle('is-ready', trackedGoal ? trackedGoal.state === 'complete' : guidance.kind === 'progress' && guidance.progress.ready);
  $('evolution-hint').textContent = trackedGoal ? `목표 · ${trackedGoal.text}` : guidance.hint;
  const loadout = weaponLoadout(game);
  const signature = weaponBeltKey(loadout);
  if (signature !== beltKey) {
    beltKey = signature;
    $('weapons').innerHTML = loadout.map(w => w.rank ? `<button type="button" data-inspect-weapon="${w.family}" class="weapon-slot${w.branch ? ' is-specialized' : ''}${w.evolution ? ' is-evolved' : ''}${w.ready ? ' is-ready' : ''}" data-weapon="${w.family}" data-weapon-art="${w.art}" style="--tone:${w.color}" aria-label="${w.label}" title="${w.label} · 장비 살펴보기">${collectionArt(w.art)}${w.stageLabel ? `<small class="weapon-state" aria-hidden="true">${w.stageLabel}</small>` : ''}<span aria-hidden="true">${w.rank}</span></button>` : `<div class="weapon-slot is-empty" aria-label="빈 무기 슬롯"><span aria-hidden="true">+</span></div>`).join('');
  }
}
function tick(now) {
  if (qaPilot && game.phase === 'upgrade') {
    if (qaPilot.shouldReroll(game)) rerollUpgrades(game);
    choose(qaPilot.choose(game));
  }
  if (qaPilot && game.phase === 'relic') choose(qaPilot.relic(game));
  if (qaPilot && game.phase === 'playing' && nearbyChest(game)) { openChest(game); chooseCurse(game,true); }

  const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
  last = now;
  if (game.phase === 'playing') {
    accumulator += dt;
    const manualInput = {
      x: (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0) + stick.x,
      y: (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0) + stick.y
    };
    while (accumulator >= 1 / 60 && game.phase === 'playing') {
      let input = qaPilot ? qaPilot.move(game) : manualInput;
      if(!qaPilot&&burstRequest){input={...manualInput,burst:burstRequest};burstRequest=null;}
      if(!qaPilot&&signatureRequest){input={...input,signature:signatureRequest};signatureRequest=null;}
      updateGame(game, 1 / 60, input);
      accumulator -= 1 / 60;
    }
  }
  if (game.events.length) {
    const events = new Set(game.events);
    if (events.has('event-ready')) notice('숲의 사건 발견 · 방향 안내를 따라가 보세요');else if (events.has('event-expired')) notice('미완료 사건이 사라졌어요 · 다음 대결을 준비하세요');else if (events.has('curse')) notice('저주 시작 · 18초 동안 살아남으세요');else if (events.has('recovery-ready')) notice('숲의 열매가 열렸어요 · 가까이 가면 체력 +25');else if (events.has('boss-arrival')) notice('재의 군주 출현 · 공격 예고를 보고 빈틈을 노리세요');else if (events.has('elite')) notice(`${game.enemies.find(e => e.champion && e.hp > 0)?.name ?? '정예'} 출현 · ${CHAMPIONS.find(c => c.id === game.enemies.find(e => e.champion && e.hp > 0)?.champion)?.tip ?? '처치하면 체력 회복'}`);
    if (events.has('elite-break')) notice('정예 격파 · 체력 +15 · 주변 경험치가 모여요');
    else if (events.has('swarm-cleared')) notice('무리 돌파 · 경험치가 모여요 · 다음 전투를 준비하세요');
    else if (events.has('swarm-arrival') && !events.has('elite') && !events.has('boss-arrival')) notice(game.swarms.active?.marching ? '대열이 길을 가로막아요 · 틈으로 피하거나 공격으로 뚫으세요' : '무리가 몰려와요 · 빈 쪽으로 피하거나 한꺼번에 베어내세요');
    if (events.has('learn-spore')) notice('버섯의 포자 · 점선 원이 차오르면 밖으로 이동하세요');
    else if (events.has('learn-hound')) notice('사냥개 준비 · 옆으로 피하거나 몸을 향해 돌파해 끊으세요');
    else if (events.has('learn-giant')) notice('거인 준비 · 원 밖으로 피하거나 몸을 향해 돌파해 끊으세요');
    if (events.has('interrupt') && !events.has('boss-arrival') && !events.has('elite-break')) notice('공격 끊음 · 일반 적의 준비를 돌파로 끊었어요');
    if (events.has('signature-blocked')) notice('고유기 충전 유지 · 투사체가 지나간 뒤 다시 발동하세요');
    if (events.has('relic-ready')) events.add('evolve');
    for (const event of selectAudioEvents(events)) tone(event);
    if (events.has('xp')) tone('xp'); // Quiet, on its own lane, under the fight.
    game.events.length = 0;
  }
  syncPhase();
  if (renderer) renderer.render(game, now);
  if (now - lastHud > 100) {
    updateHud();
    lastHud = now;
  }
  $('reward-notice').hidden = !earnedReceipt || earnedReceipt.game !== game || game.phase !== 'playing' || game.time >= earnedReceipt.until;
  if (now > noticeUntil) $('notice').classList.remove('show');
  requestAnimationFrame(tick);
}
document.addEventListener('keydown', event => {
  if (appDialog?.open || branchDialog?.open) return; // Modal dialogs own their keyboard input.
  const key = event.key.toLowerCase();
  if (key === 'tab' && !$('overlay').hidden) {
    const buttons = [...$('panel').querySelectorAll('button,summary,a[href],input,select,[tabindex="0"]')].filter(el => !el.disabled && el.getClientRects().length > 0);
    if (buttons.length) {
      const first = buttons[0],
        end = buttons.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        end.focus();
      } else if (!event.shiftKey && document.activeElement === end) {
        event.preventDefault();
        first.focus();
      }
    }
    return;
  }
  // Native dropdown dismissal/typeahead must not resume the battlefield.
  if (event.target.closest?.('select,textarea,input:not([type="checkbox"])')) return;
  if (key === 'escape' && document.fullscreenElement && !event.repeat) {
    event.preventDefault();
    document.exitFullscreen().catch(() => {});
    return;
  }
  if ((key === 'escape' || key === 'p') && !event.repeat) {
    event.preventDefault();
    if (game.phase === 'ready' && campView === 'codex') { closeCodex(); return; }
    if (game.phase === 'preview') closePreview();else if (game.phase === 'event') leaveChest(); else if (game.phase === 'playing') pause();else if (game.phase === 'paused') resume();
    return;
  }
  if (['upgrade', 'relic'].includes(game.phase) && ['1', '2', '3'].includes(key) && !event.repeat) {
    event.preventDefault();
    choose((game.phase === 'relic' ? game.relicChoices : game.choices)[Number(key) - 1]);
    return;
  }
  // A breakthrough tap made as growth opens must not buy the focused card.
  // Choices still accept the advertised 1–3 keys, Enter and pointer input.
  if(['upgrade','relic'].includes(game.phase)&&key===' '&&event.target.closest?.('[data-upgrade],[data-relic]')){event.preventDefault();return;}
  if(game.phase==='playing'&&key===' '&&!event.repeat){
    if(event.target.closest?.('button')&&event.target!==$('burst'))return;
    event.preventDefault();requestBurst();return;
  }
  if(game.phase==='playing'&&key==='e'&&!event.repeat){event.preventDefault();requestSignature();return;}
  if (game.phase === 'playing' && ['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'].includes(key)) {
    event.preventDefault();
    keys.add(key);
  }
});
document.addEventListener('keyup', event => {
  keys.delete(event.key.toLowerCase());
  if(!appDialog?.open&&!branchDialog?.open&&['upgrade','relic'].includes(game.phase)&&event.key===' '&&event.target.closest?.('[data-upgrade],[data-relic]'))event.preventDefault();
});
window.addEventListener('blur', () => {
  resetInput();
  pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    audio.suspend();
    resetInput();
    pause();
  }
});
$('open-chest').onclick = () => { if (openChest(game)) { resetInput(); lastPhase=null; syncPhase(); } };
$('preview-rewards').onclick = () => { if (inspectEncounter(game)) { audio.suspend(); resetInput(); lastPhase=null; syncPhase(); } };
$('pause').onclick = pause;
$('burst').onclick = requestBurst;
$('release-signature').onclick = requestSignature;
$('pause').innerHTML = icon('pause');
$('sound').onclick = () => setSound(!sound);
$('weapons').onclick = event => {
  const button=event.target.closest('[data-inspect-weapon]');
  if(!button || game.phase!=='playing') return;
  pauseSection = 'equipment';
  pause();
  requestAnimationFrame(()=>{ const card=$('panel').querySelector(`[data-build-weapon="${button.dataset.inspectWeapon}"]`); card?.scrollIntoView({block:'nearest'}); card?.focus({preventScroll:true}); });
};
updateSound();
addEventListener('keydown', () => $('panel').querySelector('[data-quiet-focus]')?.removeAttribute('data-quiet-focus'), true);
// The pad rests at the lower left. A thumb landing anywhere else on the field
// brings the pad to itself, so nobody has to look for it mid-fight.
function moveStick(event) {
  if (event.pointerId !== stick.id) return;
  const dx = event.clientX - stick.ox, dy = event.clientY - stick.oy,
    d = Math.hypot(dx, dy), limit = 34;
  stick.x = dx / Math.max(d, limit);
  stick.y = dy / Math.max(d, limit);
  $('touch').style.setProperty('--x', `${stick.x * limit}px`);
  $('touch').style.setProperty('--y', `${stick.y * limit}px`);
}
function holdStick(event, floating) {
  if (game.phase !== 'playing' || stick.id !== null) return;
  event.preventDefault();
  const pad = $('touch'), rest = pad.getBoundingClientRect(),
    x = rest.left + rest.width / 2, y = rest.top + rest.height / 2;
  stick.id = event.pointerId;
  stick.ox = floating ? event.clientX : x;
  stick.oy = floating ? event.clientY : y;
  pad.style.setProperty('--pad-x', `${stick.ox - x}px`);
  pad.style.setProperty('--pad-y', `${stick.oy - y}px`);
  pad.classList.add('is-held');
  event.currentTarget.setPointerCapture(event.pointerId);
  moveStick(event);
}
$('touch').addEventListener('pointerdown', event => holdStick(event, false));
$('world').addEventListener('pointerdown', event => {
  if (event.pointerType !== 'mouse') holdStick(event, true);
});
for (const surface of [$('touch'), $('world')]) {
  surface.addEventListener('pointermove', moveStick);
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) surface.addEventListener(name, event => {
    if (event.pointerId === stick.id) resetInput();
  });
}
if (import.meta.env.DEV && (visualPreview || new URLSearchParams(location.search).has('qa'))) {
  window.__ASH_QA__ = {
    async prepareRun(character, route, runSeed = 42, preparation = {}) {
      qaPilot = (await import('./qa-pilot.js')).createPilot(route);
      game = createGame(runSeed, character, preparation.keepsake, null, preparation);
      lastPhase = null;
      syncPhase();
    },
    snapshot: () => ({
      preferences: {...preferences},
      reducedMotion: reduceMotion(preferences, systemMotion.matches),
      signature: {...game.signature},
      inheritance: game.inheritance,
      spores: structuredClone(game.spores),
      hunts: game.enemies.filter(e=>e.hunt).map(e=>({...e.hunt, enemyX:e.x, enemyY:e.y})),
      enemyLessons: [...game.enemyLessons],
      damageTaken: {...game.damageTaken},
      keepsake: game.keepsake,
      vow: game.vow,
      goal: game.goal,
      goalProgress: goalProgress(game),
      rerolls: game.rerolls,
      rerollsUsed: game.rerollsUsed,
      relics: [...game.relics],
      relicChoices: [...game.relicChoices],
      encounters: structuredClone(game.encounters),
      swarms: structuredClone(game.swarms),
      audio: audio.state(),
      supplies: game.supplies.map(s => ({
        ...s
      })),
      healing: {
        ...game.healing
      },
      remnants: game.remnants.length,
      gems: game.gems.length,
      characterId: game.characterId,
      experiment: game.experiment,
      experimentProgress: experimentProgress(game),
      profile: structuredClone(profile),
      storageWarning,
      outcome: game.outcome,
      phase: game.phase,
      time: game.time,
      pacing: combatPacing(game),
      kills: game.kills,
      eliteKills: game.eliteKills,
      championsDefeated: [...game.championsDefeated],
      boss: game.enemies.filter(e => e.boss).map(e => ({
        hp: e.hp,
        maxHp: e.maxHp,
        entrance: e.entrance,
        pattern: e.pattern ? {
          ...e.pattern
        } : null
      }))[0] ?? null,
      bossDefeated: game.bossDefeated,
      thorns: game.thorns.length,
      slams: game.enemies.filter(e => e.slam).map(e => ({
        ...e.slam
      })),
      crescents: game.shots.filter(s => s.kind === 'crescent').length,
      effects: game.effects.map(e => e.kind),
      eliteFinish: game.eliteFinish ? { ...game.eliteFinish } : null,
      attackPose: attackPose(game, reduceMotion(preferences, systemMotion.matches)),
      celebration: renderer?.celebration(game.time) ?? null,
      hurtFeedback: hurtFeedback(game, reduceMotion(preferences, systemMotion.matches)),
      impacts: game.enemies.filter(e => e.impact && game.time - e.impact.at < .18).map(e => ({ id: e.id, ...e.impact })),
      level: game.level,
      xp: game.xp,
      choices: [...game.choices],
      ranks: {
        ...game.ranks
      },
      player: {
        ...game.player
      },
      burst: {...game.burst,hitIds:[...game.burst.hitIds]},
      landingCombo:structuredClone(game.landingCombo),
      bladeChain: game.swing ? {age:game.swing.age, hitIds:[...(game.swing.hitIds ?? [])], followups:structuredClone(game.swing.followups ?? [])} : null,
      bladeTargets: game.enemies.filter(enemy=>enemy.chainTarget!==undefined).map(enemy=>({id:enemy.id,hp:enemy.hp,x:enemy.x,y:enemy.y})),
      orbitShape:{...game.orbitShape},
      orbitHeads:orbitPositions(game),
      emberHops:game.shots.filter(shot=>shot.hopsLeft!==undefined).map(shot=>({kind:shot.kind,x:shot.x,y:shot.y,life:shot.life,hitIds:[...shot.hitIds],hopsLeft:shot.hopsLeft})),
      growthResumeAt: game.growthResumeAt,
      enemies: game.enemies.length,
      shots: game.shots.length,
      damageDealt: {
        ...game.damageDealt
      }
    }),
    scenario(name) {
      resetInput();
      const character = name==='guardian-kills'?'grove':name.startsWith('manual-')?name.slice(7):['growth-ember-three','growth-ember-five','motion-ember-five','pickup-chase','loot-cap'].includes(name)?'ember'
        : ['growth-orbit-three','growth-orbit-five','motion-orbit-five','continuation-sword','continuation-ember'].includes(name)?'grove'
        : name.startsWith('character-') ? name.slice(10) : ['ember-coal','record-secondary','spectacle-flame'].includes(name) ? 'ember' : name === 'spectacle-rune' ? 'grove' : name === 'experiment-offer' ? game.characterId : 'ash';
      game = createGame(42, character, 'none', profile.experiment, runPreparation(profile, character));
      game.phase = 'playing';
      game.spawnClock = 999;
      game.player.invincible = 999;
      lastPhase = null;
      if (name === 'loot-cap') {
        game.nextElite=999;game.xpNeed=99999;game.emberClock=.8;
        game.gems=Array.from({length:LIMITS.gems},(_,i)=>({x:-2000+(i%20)*12,y:Math.floor(i/20)*12,value:2,age:30}));
        const enemy=spawnEnemy(game,0,false,{x:100,y:0});Object.assign(enemy,{hp:1,maxHp:1,speed:0,damage:0});
        game.phase='paused';
      } else if (name === 'guardian-kills') {
        for(const key of Object.keys(game.ranks))game.ranks[key]=0;
        Object.assign(game.ranks,{sword:3,dawn:1,orbit:1,bulwark:1});
        game.signature.charge=5/6;game.xpNeed=99999;game.nextElite=999;
        game.swordClock=1;game.emberClock=game.pulseClock=999;
        const enemy=spawnEnemy(game,0,false,{x:140,y:0});Object.assign(enemy,{speed:0,damage:0,hp:1,maxHp:1});
      } else if (name.startsWith('manual-')) {
        game.signature.charge=1;game.xpNeed=99999;game.nextElite=999;
        game.swordClock=game.emberClock=game.pulseClock=999;
        for(const [x,y] of character==='grove'?[[70,0],[125,0],[180,0]]:character==='ember'?[[180,55],[260,85],[300,100]]:[[180,0],[260,25],[300,-30]]) {
          const enemy=spawnEnemy(game,0,false,{x,y});Object.assign(enemy,{speed:0,damage:0,hp:50000,maxHp:50000});
        }
      } else if (name === 'goal-comet') {
        game.goal='evolution:comet';game.level=4;game.ranks.sword=3;game.ranks.ember=1;
        game.phase='upgrade';game.choices=['ember','fleet','sword'];
      } else if (name === 'ember-coal') {
        Object.assign(game.ranks,{ember:5,wildfire:1,comet:1,fleet:1});
        game.eliteKills=1;game.time=150;game.nextElite=999;
        game.phase='relic';game.rewardFrom='chest';game.relicChoices=['coal','fang','briar'];
      } else if (name === 'fractional-xp') {
        game.keepsake = 'bookmark';
        game.gems.push({x:0,y:0,value:8,age:0}); updateGame(game,1/60);
      } else if (name === 'experiment-offer') {
        game.level = 4; game.ranks[getCharacter(character).weapon] = 3;
        game.gems.push({x:0,y:0,value:9,age:0}); updateGame(game,1/60);
      } else if (name === 'interrupt-giant') {
        game.nextElite=999;game.xpNeed=99999;game.swordClock=999;game.player.invincible=0;
        const enemy=spawnEnemy(game,2,false,{x:90,y:0});enemy.hp=enemy.maxHp=999;
        enemy.slam={x:0,y:0,age:.2,hit:false,radius:GIANT.radius,windup:GIANT.windup};
        game.phase='paused';
      } else if (name === 'pickup-chase') {
        game.ranks.ember=0;game.ranks.fleet=4;game.nextElite=999;game.xpNeed=99999;
        game.gems=[{x:-63,y:0,value:5,age:0}];updateGame(game,1/60);game.phase='paused';
      } else if (name === 'march-front') {
        game.time=153.99;game.nextElite=999;game.spawnClock=999;game.xpNeed=99999;
        updateGame(game,1/30,{x:1,y:0});game.phase='paused';
      } else if (name === 'pacing-surge' || name === 'pacing-rest' || name === 'pacing-boss') {
        game.time = name === 'pacing-surge' ? 54 : name === 'pacing-rest' ? 82 : 239.9;
        game.nextElite = 999;
        game.xpNeed = 99999;
        game.spawnClock = 0;
        if (name === 'pacing-boss') game.evolutionBreatherUntil = 247;
      } else if (name === 'player-hurt' || name === 'player-hurt-lethal') {
        game.ranks.sword = 0; game.player.invincible = 0;
        if (name.endsWith('-lethal')) game.player.hp = 3;
        const e = spawnEnemy(game, 0, false, {x:-20,y:0}); e.speed = 0;
        updateGame(game, 1/60);
        game.enemies = [];
        if (game.phase !== 'ended') game.phase = 'paused';
      } else if (name.startsWith('attack-pose-')) {
        const stage = name.slice(12);
        game.swordClock = 0; game.player.invincible = 0;
        const e = spawnEnemy(game, 0, false, {x:65, y:0});e.speed=0;e.hp=999;
        for (let i=0; i<({windup:8,strike:14,recovery:28}[stage] ?? 8); i++) updateGame(game,1/60);
        game.phase = 'paused';
      } else if (name === 'elite-finish') {
        game.swordClock=0;game.player.invincible=0;game.player.hp=60;game.xpNeed=99999;
        const e=spawnEnemy(game,2,true,{x:65,y:0});e.speed=0;e.hp=1;e.attackClock=999;
      } else if (['impact-sword', 'impact-ember', 'impact-orbit', 'impact-evolved-sword', 'impact-evolved-ember', 'impact-evolved-orbit'].includes(name)) {
        const weapon = name.split('-').at(-1);
        if (name.includes('-evolved-')) game.ranks[{sword:'dawn',ember:'comet',orbit:'lunar'}[weapon]]=1;
        game.ranks.sword = 0; game.ranks[weapon] = 1; game.xpNeed = 99999;
        const e = spawnEnemy(game, 0, false, {x: weapon === 'ember' ? 145 : 65, y: 0});
        e.speed = 0; e.hp = e.maxHp = 999;
      } else if (name === 'recovery-choice' || name === 'recovery-choice-full') {
        game.level=12;game.player.hp=name.endsWith('-full')?100:27;game.ranks.vitality=0;
        game.phase='upgrade';game.choices=['sword','vitality','heal'];
      } else if (name === 'enemy-spores') {
        game.time=20;game.player.invincible=0;game.ranks.sword=0;
        game.spores=[{x:0,y:0,age:0}];
      } else if (name === 'enemy-hound' || name === 'enemy-giant') {
        game.ranks.sword=0;game.player.invincible=0;
        const e=spawnEnemy(game,name==='enemy-hound'?1:2,false,{x:-110,y:0});e.huntClock=e.attackClock=0;e.hp=e.maxHp=999;
      } else if (name === 'action-readability' || name === 'projectile-readability') {
        game.time = 65; game.phase = 'paused'; game.ranks.sword = 3; game.ranks.sweep = 1;
        const h = spawnEnemy(game, 1, false, {x:-150,y:-15}); h.hunt = {x:-150,y:-15,angle:.22,age:.55,hit:false};
        const g = spawnEnemy(game, 2, true, {x:20,y:-115}); g.slam = {x:35,y:70,age:.65,hit:false};
        game.spores = [{x:-120,y:130,age:1}];
        game.swing = {age:.24,angle:-.3,hit:true};
        game.effects.push({kind:'slash',x:0,y:0,angle:-.3,range:175,halfAngle:2.15,branch:'sweep',empowered:true,age:.06,life:.22});
        if (name === 'projectile-readability') {
          game.swing = null; game.effects = [];
          game.shots = [{x:95,y:-50,vx:260,vy:-90,life:1,damage:0},
            {x:145,y:15,vx:270,vy:45,life:1,damage:0,blast:true,empowered:true},
            {kind:'crescent',x:95,y:100,vx:310,vy:70,life:.65,damage:0,hitIds:[]}];
        }
      } else if (name === 'enemy-warnings') {
        game.time=100;game.ranks.sword=0;game.nextElite=999;
        game.spores=[{x:0,y:100,age:.35}];
        const h=spawnEnemy(game,1,false,{x:-160,y:0});h.hunt={x:-160,y:0,angle:0,age:.4,hit:false};
        const g=spawnEnemy(game,2,false,{x:120,y:50});g.slam={x:80,y:-40,age:.6,hit:false,radius:GIANT.radius,windup:GIANT.windup};
        game.phase='paused';
      } else if (name.startsWith('spectacle-')) {
        game.time=10;game.level=10;game.xpNeed=xpForLevel(10);game.nextElite=999;
        Object.assign(game.ranks,{sword:0,ember:0,orbit:0});
        if(name==='spectacle-blade') Object.assign(game.ranks,{sword:5,sweep:1,dawn:1});
        else if(name==='spectacle-flame') Object.assign(game.ranks,{ember:5,detonation:1,comet:1});
        else Object.assign(game.ranks,{orbit:5,horizon:1,lunar:1});
        game.signature.charge=1;game.swordClock=.05;game.emberClock=.1;
        for(let i=0;i<30;i++) {
          const a=name==='spectacle-rune'?i*Math.PI*2/10:(i%10-4.5)*.15;
          const radius=name==='spectacle-rune'?80+Math.floor(i/10)*60:85+Math.floor(i/10)*95;
          const e=spawnEnemy(game,0,false,{x:Math.cos(a)*radius,y:Math.sin(a)*radius});
          e.speed=12;e.hp=e.maxHp=35;
        }
      } else if (name.startsWith('feel-')) {
        const branch=name.slice(5); const weapon=['sweep','duelist'].includes(branch)?'sword':['wildfire','detonation'].includes(branch)?'ember':'orbit';
        game.ranks.sword=0; game.ranks[weapon]=3; game.ranks[branch]=1; game.xpNeed=99999;
        for(let i=0;i<18;i++){const a=i*Math.PI*2/18;const e=spawnEnemy(game, i%3, false,{x:Math.cos(a)*100,y:Math.sin(a)*100});e.speed=8;e.hp=e.maxHp=branch==='wildfire'?30:500;}
      } else if (name.startsWith('branch-')) {
        const weapon = name.slice(7); game.level = 4; game.ranks[weapon] = 3;
        game.gems.push({x:0,y:0,value:9,age:0}); updateGame(game,1/60);
      } else if (name.startsWith('strengthen-')) {
        const key = name.slice(11), weapon = SPECIALIZATIONS[key]?.weapon ?? EVOLUTIONS[key]?.weapon;
        if (!weapon) return;
        game.level = 5; game.ranks[weapon] = 3; game.ranks[key] = 1;
        if (EVOLUTIONS[key]) game.ranks[{dawn:'duelist',comet:'wildfire',lunar:'horizon'}[key]] = 1;
        game.phase = 'upgrade'; game.choices = [weapon, 'magnet', 'heal'];
      } else if (name === 'event-altar' || name === 'event-chest' || name === 'event-deadline') {
        const kind = name === 'event-altar' ? 'altar' : 'chest'; game.time = name === 'event-deadline' ? 224 : kind === 'altar' ? 45 : 135; game.nextElite = 999;
        game.encounters = [{kind, x:35, y:0, state:'available',progress:0}];
        if (kind === 'chest') game.encounters.unshift({kind:'altar',x:0,y:0,state:'completed',progress:10});
        if (name === 'event-deadline') openChest(game);
      } else if (name === 'upgrade' || name === 'overflow') {
        game.gems.push({
          x: 0,
          y: 0,
          value: name === 'overflow' ? 30 : 9,
          age: 0
        });
        updateGame(game, 1 / 60);
      } else if (name === 'grown') {
        Object.assign(game.ranks, {
          sword: 5,
          ember: 4,
          orbit: 4
        });
        game.time = 150;
        game.nextElite = 180;
        game.level = 12;
        game.xpNeed = xpForLevel(12);
        game.player.invincible = 0;
        for (let i = 0; i < 45; i++) {
          const a = i * 2.399;
          spawnEnemy(game, i % 3, i === 0, {
            x: Math.cos(a) * (110 + i * 7),
            y: Math.sin(a) * (110 + i * 7)
          });
        }
      } else if (name.startsWith('evolution-specialized-')) {
        const branch = name.slice(22), weapon = SPECIALIZATIONS[branch]?.weapon;
        if (!weapon) return;
        const evolution = Object.keys(EVOLUTIONS).find(key => EVOLUTIONS[key].weapon === weapon);
        game.level = 4; game.ranks[weapon] = 3; game.ranks[branch] = 1;
        game.ranks[EVOLUTIONS[evolution].support] = 1; game.eliteKills = 1;
        game.gems.push({x:0,y:0,value:9,age:0}); updateGame(game,1/60);
      } else if (name === 'evolution') {
        game.ranks.sword = 3;
        game.ranks.orbit = 1;
        game.eliteKills = 1;
        game.gems.push({
          x: 0,
          y: 0,
          value: 9,
          age: 0
        });
        updateGame(game, 1 / 60);
      } else if (name === 'slam') {
        game.player.invincible = 0;
        game.swordClock = 999;
        const enemy = spawnEnemy(game, 2, true, {
          x: 180,
          y: 0
        });
        enemy.attackClock = 0;
        updateGame(game, 1 / 60);
      } else if (name === 'evolved') {
        Object.assign(game.ranks, {
          sword: 3,
          orbit: 1,
          dawn: 1
        });
        game.player.invincible = 0;
        game.time = 80;
        game.nextElite = 120;
        game.xpNeed = 999;
        for (let i = 0; i < 22; i++) {
          const a = i * 2.399;
          spawnEnemy(game, i % 3, i === 0, {
            x: Math.cos(a) * (90 + i * 9),
            y: Math.sin(a) * (90 + i * 9)
          });
        }
      } else if (name === 'evolution-comet' || name === 'evolution-lunar') {
        const key = name.split('-')[1],
          path = EVOLUTIONS[key];
        game.ranks[path.weapon] = 3;
        game.ranks[path.support] = 1;
        game.eliteKills = 1;
        game.gems.push({
          x: 0,
          y: 0,
          value: 9,
          age: 0
        });
        updateGame(game, 1 / 60);
      } else if (name === 'comet' || name === 'lunar') {
        game.ranks[name] = 1;
        game.ranks[EVOLUTIONS[name].weapon] = 3;
        game.swordClock = 999;
        game.time = 80;
        game.nextElite = 120;
        game.xpNeed = 999;
        game.player.invincible = 0;
        game.pulseClock = .2;
        for (let i = 0; i < 18; i++) {
          const a = i * 2.399;
          const enemy = spawnEnemy(game, 2, false, {
            x: Math.cos(a) * (110 + i * 3),
            y: Math.sin(a) * (110 + i * 3)
          });
          enemy.speed = 0;
        }
      } else if (name === 'boss' || name === 'boss-thorns' || name === 'boss-kill' || name === 'boss-practice' || name === 'boss-hud-stack' || name === 'boss-hud-reward') {
        game.time = BOSS.arrival;
        game.ranks.sword = 3;
        game.ranks.ember = 2;
        const boss = spawnBoss(game);
        boss.x = 180;
        boss.y = 0;
        boss.entrance = 0;
        boss.attackClock = 0;
        if (name === 'boss-hud-stack' || name === 'boss-hud-reward') {
          // Layout fixture: simultaneous boss, accepted contract, damage and notice.
          game.player.hp = 25;
          game.encounters = [{kind:'altar',x:0,y:0,state:'completed',progress:10}, {kind:'chest',x:35,y:0,state:'active',progress:0}];
          notice('재의 군주가 깨어났어요');
          if (name === 'boss-hud-reward') { game.phase='upgrade'; game.choices=['sword','vitality','heal']; }
        }
        if (name === 'boss-thorns') boss.attackIndex = 1;
        if (name === 'boss-kill') {
          boss.hp = 1;
          boss.x = 62;
          boss.attackClock = 999;
        } else if (name === 'boss-practice') {
          // Manual developer playtest: real damage and normal weapon clocks.
          // Other boss fixtures keep their existing isolated test behavior.
          game.player.invincible = 0;
        } else game.swordClock = 999;
      } else if (name === 'record-secondary') {
        // A completed Ember run can discover a Grove specialization. Keep the
        // same recordRun path; a preview's disposable storage never writes saves.
        profile.selected='ember';profile.bestTime=300;profile.totalKills=800;profile.wins=1;
        profile.buildDiscoveries=['wildfire','detonation'];profile.discoveries=['comet','lunar'];
        profile.relicDiscoveries=['sail','dew'];profile.altarRuns=1;
        Object.assign(profile.characters.ember,{branches:['wildfire','detonation'],evolved:true,wins:1});
        game.runId=crypto.randomUUID();game.time=260;game.kills=731;game.level=18;
        Object.assign(game.ranks,{ember:5,comet:1,detonation:1,orbit:5,lunar:1,horizon:1});
        game.phase='ended';game.outcome='victory';game.bossDefeated=true;
      } else if (name === 'record-unlock' || name === 'record-journey' || name === 'record-experiment' || name === 'record-known-experiment') {
        if(name==='record-known-experiment') {
          profile.buildDiscoveries=['sweep','duelist'];profile.inheritances.ash='sweep';
          profile.goal='relic:bell';profile.experiment=null;
        }
        if (name === 'record-journey') { game.encounters = [{kind:'altar',state:'completed',progress:10,x:0,y:0}]; game.ranks.sweep=1; game.ranks.horizon=1; }
        if (name === 'record-experiment' || name === 'record-known-experiment') { game.ranks.sweep=1; game.ranks.dawn=1; game.ranks.sword=3; game.relics=['fang']; }
        game.runId = crypto.randomUUID();
        game.time = 65;
        game.kills = 200;
        game.damageDealt.sword = 560;
        game.damageTaken.contact = 100;
        game.phase = 'ended';
        game.outcome = 'defeat';
        game.player.hp = 0;
      } else if (name === 'victory') {
        game.bossDefeated = true;
        game.phase = 'ended';
        game.outcome = 'victory';
      } else if (name === 'survived') {
        game.time = RUN_SECONDS - .001;
        updateGame(game, 1 / 60);
      } else if (name === 'defeat') {
        game.player.hp = 0;
        game.phase = 'ended';
        game.outcome = 'defeat';
      } else if (name.startsWith('character-')) {
        game.xpNeed = 999;
        const enemy = spawnEnemy(game, 2, false, {
          x: 60,
          y: 0
        });
        enemy.hp = enemy.maxHp = 999;
        enemy.speed = 0;
      } else if (name === 'stress' || name === 'stress-expansion') {
        game.time = 240;
        game.nextElite = 999;
        game.xpNeed = 999999;
        for (let i = 0; i < 160; i++) {
          const a = i * 2.399,
            e = spawnEnemy(game, i % 3, false, {
              x: Math.cos(a) * (95 + i * 2),
              y: Math.sin(a) * (95 + i * 2)
            });
          e.hp = e.maxHp = 100000;
        }
        for (let i = 0; i < 240; i++) {
          const a = i * 2.399;
          game.gems.push({
            x: Math.cos(a) * 500,
            y: Math.sin(a) * 500,
            value: 2,
            age: 0
          });
        }
        for (let i = 0; i < 80; i++) {
          const a = i * 2.399;
          game.shots.push({
            x: Math.cos(a) * 400,
            y: Math.sin(a) * 400,
            vx: 0,
            vy: 0,
            targetId: null,
            life: 999,
            damage: 1
          });
        }
        Object.assign(game.ranks, {
          sword: 6,
          ember: 5,
          orbit: 5,
          dawn: 1,
          comet: 1,
          lunar: 1
        });
        if (name === 'stress-expansion') {
          Object.assign(game.ranks,{sweep:1,wildfire:1,horizon:1});game.relics=['coal','bell'];
          for (const enemy of game.enemies) { enemy.burn={until:999,next:game.time+.5,damage:33};enemy.slowUntil=999; }
        }
        const boss = spawnBoss(game);
        boss.hp = boss.maxHp = 100000;
      } else if (name === 'field-practice') {
        game.time = 151; game.nextRecovery = 2; game.nextElite = 999;
        game.encounters = [{kind:'altar',state:'completed',progress:10,x:0,y:0}, {kind:'chest',state:'declined',progress:0,x:0,y:0}];
        game.player.hp = 45; game.player.invincible = 0; game.xpNeed = 99999;
        game.ranks.sword = 3; game.ranks.ember = 2; game.ranks.orbit = 1;
        game.supplies = [{x:100,y:40,age:71}];
        game.spores = [{x:-70,y:95,age:.4}, {x:-150,y:80,age:1}];
        const giant = spawnEnemy(game, 2, false, {x:40,y:-100});
        giant.slam = {x:20,y:-15,age:.4,hit:false};
        game.phase = 'paused';
      } else if (name === 'recovery') {
        game.time = 74.99;
        game.nextElite = 999;
        game.player.hp = 40;
        updateGame(game, 1 / 60);
      } else if (name.startsWith('continuation-')) {
        const family=name.slice('continuation-'.length);
        for(const key of Object.keys(game.ranks))game.ranks[key]=0;
        Object.assign(game.ranks, family==='orbit' ? {sword:6,dawn:1,sweep:1,orbit:1} : {orbit:5,lunar:1,bulwark:1,vitality:1,[family]:1});
        game.time=95;game.level=12;game.eliteKills=1;game.phase='upgrade';
        game.weaponOfferCursor=family==='ember'?1:0;game.choices=draftUpgrades(game);
      } else if (name.startsWith('growth-') || name.startsWith('motion-')) {
        const family=name.includes('-ember-')?'ember':'orbit',rank=name.endsWith('five')?5:3;
        for(const key of Object.keys(game.ranks))game.ranks[key]=0;
        game.ranks[family]=rank;game.nextElite=999;game.xpNeed=99999;
        if(name.startsWith('growth-')) {
          game.ranks[family]=rank-1;game.phase='upgrade';game.choices=[family,'fleet','vitality'];
        } else if(family==='ember') {
          game.emberClock=.1;
          for(const [x,y] of [[80,0],[100,80],[210,40],[280,-50]]) {
            const enemy=spawnEnemy(game,0,false,{x,y});Object.assign(enemy,{speed:0,damage:0,hp:50000,maxHp:50000});
          }
        }
      } else if (name.startsWith('chain-')) {
        const rank = name.includes('five') ? 5 : 3;
        game.enemies=[];game.swordClock=.08;game.nextElite=999;game.xpNeed=99999;
        for(const key of Object.keys(game.ranks))game.ranks[key]=0;
        Object.assign(game.ranks,{sword:rank,duelist:1});
        for(const [index,[x,y]] of [[80,0],[60,95],[60,-95]].entries()) {
          const enemy=spawnEnemy(game,0,false,{x,y});
          Object.assign(enemy,{speed:0,damage:0,hp:50000,maxHp:50000,chainTarget:index});
        }
        if(name.includes('-growth-')) {
          game.ranks.sword=rank-1;game.phase='upgrade';game.choices=['sword','fleet','vitality'];
        }
        if(name.includes('-contact-')) {
          const frames={first:17,second:24,third:32}[name.split('-').at(-1)];
          for(let frame=0;frame<frames;frame++)updateGame(game,1/60);
          game.phase='paused';
        }
      } else if (name === 'landing-combo') {
        Object.assign(game.ranks,{sword:3,ember:3,orbit:3,horizon:1});
        game.swordClock=game.emberClock=game.pulseClock=game.nextElite=game.nextRecovery=999;
        game.xpNeed=99999;
        for(const [x,y] of [[230,0],[260,65],[290,-70],[120,105],[70,-105]]) {
          const enemy=spawnEnemy(game,0,false,{x,y});
          Object.assign(enemy,{speed:0,damage:0,hp:50000,maxHp:50000});
        }
      } else if (name === 'burst-harvest') {
        game.swordClock=999;game.nextElite=999;game.nextRecovery=999;
        for(const [x,y] of [[240,-60],[240,0],[240,60],[260,-30],[260,30],[270,0]])
          game.gems.push({x,y,value:2,age:0});
        for(const x of [35,80,125]) {
          const enemy=spawnEnemy(game,0,false,{x,y:0});enemy.speed=0;
        }
      } else if (name === 'burst-lane') {
        game.player.invincible=0;game.swordClock=999;game.xpNeed=99999;game.nextElite=999;
        for(const [x,y] of [[35,0],[80,0],[125,0],[80,110]]){
          const e=spawnEnemy(game,0,false,{x,y});e.speed=0;
        }
      } else if (name === 'combat') {
        spawnEnemy(game, 0, false, {
          x: 62,
          y: 0
        });
      }
      syncPhase();
      last = 0;
      accumulator = 0;
    }
  };
}
function openBattlefield(art) {
  previewArt = art;
  renderer = createRenderer($('world'), art, preferences);
  document.body.dataset.art = 'ready';
  if (import.meta.env.DEV) {
    if (visualPreview) {
      window.__ASH_QA__.scenario(previewScene);
      if (['action-readability', 'projectile-readability'].includes(previewScene) || previewScene.startsWith('chain-five-contact-')) $('overlay').style.visibility = 'hidden';
    }
    const scene = new URLSearchParams(location.search).get('scene');
    if (window.__ASH_QA__ && ['action-readability', 'projectile-readability', 'boss-practice'].includes(scene)) {
      window.__ASH_QA__.scenario(scene);
      if (scene !== 'boss-practice') $('overlay').style.visibility = 'hidden';
    }
  }
  // A departure pressed early leaves by itself; nobody has to press twice.
  if (departing && game.phase === 'ready' && campView === 'prepare') start();
  else { departing = false; showDeparture(); }
}
function loadBattlefield() {
  loadArt(import.meta.env.BASE_URL, (loaded, total) => { artProgress = loaded / total; showDeparture(); })
    .then(prepareArt).then(openBattlefield).catch(error => {
      document.body.dataset.art = 'failed';
      panel(`<p class="eyebrow">잠시 길이 끊겼어요</p><h1 id="panel-title">숲을 불러오지 못했어요</h1><p class="panel-lead">인터넷 연결을 확인한 뒤 다시 시도해 주세요.</p><div class="panel-actions"><button id="retry" class="primary">다시 불러오기</button></div>`, true);
      $('retry').onclick = () => location.reload();
      console.error(error);
    });
}
syncPhase();
requestAnimationFrame(tick);
// Let the camp painting, companion and lettering use the connection first.
if (document.readyState === 'complete') loadBattlefield();
else {
  let begun = false;
  const begin = () => { if (!begun) { begun = true; loadBattlefield(); } };
  window.addEventListener('load', begin, { once: true });
  setTimeout(begin, 4000);
}
