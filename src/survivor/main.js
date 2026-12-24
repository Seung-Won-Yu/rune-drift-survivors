// Shared ground first, then one sheet per screen.
import './base.css';
import './shell.css';
import './camp.css';
import './codex.css';
import './hud.css';
import './choice.css';
import './branch-preview.css';
import './pause.css';
import './result.css';
import { choiceReceipt } from './choice-feedback.js';
import { openBranchPreview } from './branch-preview.js';
import { reuseCampScene } from './camp-presentation.js';
import { canBurst } from './burst.js';
import { CHAMPIONS } from './champions.js';
import { canReleaseSignature } from './signature.js';
import { isEvolvedWeapon } from './impact.js';
import { validExperiment, nextExperimentPlan } from './experiments.js';
import { runPreparation, validInheritance, primaryBranches, canTakeVow, validGoal, goalFound } from './progression.js';
import { canEquipKeepsake } from './journey.js';
import { specializationFor, SPECIALIZATIONS } from './expansion.js';
import { nearbyChest, openChest, closeChest, chooseCurse, chooseRelic, inspectEncounter, closeEncounterPreview } from './encounters.js';
import { createGame, startGame, updateGame, chooseUpgrade, rerollUpgrades, pauseGame, resumeGame, EVOLUTIONS } from './game.js';
import { loadArt, prepareArt, createRenderer } from './render.js';
import { isUnlocked } from './characters.js';
import { loadProfile, saveProfile, recordRun } from './profile.js';
import { nightFor, SOVEREIGN_RITES } from './nights.js';
import { campScreen, CAMP_TITLES } from './camp.js';
import { codexScreen, CODEX_GROUPS, codexEntries } from './codex.js';
import { selectAudioEvents } from './audio.js';
import { moodOf } from './music.js';
import { combatPacing } from './pacing.js';
import { createInput } from './input.js';
import { createGamepad } from './gamepad.js';
import { moveFocus } from './focus.js';
import { createSettings } from './settings.js';
import { createHud } from './hud.js';
import { icon } from './icons.js';
import { growthScreen, relicScreen, rewardScreen, curseScreen, pauseScreen, resultScreen, branchesOnOffer } from './screens.js';
import { stageScene, describeRun } from './qa-scenes.js';
const $ = id => document.getElementById(id);
let storage;
// Local visual previews use a disposable profile, never the player's saved journey.
const previewScene = import.meta.env.DEV ? new URLSearchParams(location.search).get('preview') : null;
const visualPreview = previewScene && previewScene !== 'practice';
try {
  storage = visualPreview ? { getItem: () => null, setItem: () => {} } : window.localStorage;
} catch {}
const loaded = loadProfile(storage);
const settings = createSettings({ storage, soundButton: $('sound'), onReduced: () => { for (const animation of $('panel').getAnimations({ subtree: true })) animation.cancel(); } });
const audio = settings.audio, reduced = settings.reduced;
const hud = createHud(settings);
const input = createInput({ pad: $('touch'), field: $('world'), active: () => game.phase === 'playing' });
const gamepad = createGamepad();
let profile = loaded.profile,
  storageWarning = loaded.warning;
function persist() {
  if (loaded.canSave && !saveProfile(storage, profile)) storageWarning = '기록을 저장하지 못했어요. 이 창을 닫기 전까지 기록과 해금이 유지돼요.';
}
// Every departure carries the saved preparation and tonight's forest.
const setOut = (runSeed, id = profile.selected) => createGame(runSeed, id, profile.keepsake, profile.experiment, { ...runPreparation(profile, id), night: nightFor(profile) });
let game = setOut(Date.now()),
  renderer = null,
  lastPhase = null,
  phaseAt = 0,
  steering = false,
  pressedAt = 0,
  lastHud = 0,
  last = 0,
  accumulator = 0;
let seed = Date.now(), burstRequest = null, signatureRequest = null;
let campView = 'prepare', campSection = 'prepare', codexFilter = 'all', codexSelection = null, preparation = 'inheritance';
let rerollFeedback = false, codexDetailOpen = false;
let resultReturn = null, pauseSection = 'equipment';
const campMemory = {scroll: {}, details: {}, returnFocus: '[data-open-codex]'};
let panelRoute = '';
let branchDialog = null, previewArt = null;
const resultLayout = matchMedia('(min-width:681px) and (min-height:571px)');
resultLayout.addEventListener('change', placeResultPlan);
const campDetails = () => campSection === 'journal' ? ['.mastery-board', '.journey-board', '.camp-records'] : ['.companion-guide'];
function rememberCamp() {
  if (game.phase !== 'ready' || campView !== 'prepare') return;
  const key = campSection === 'journal' ? 'journal' : preparation;
  campMemory.scroll[key] = $('panel').querySelector(campSection === 'journal' ? '.camp-journal' : '.preparation-editor')?.scrollTop ?? 0;
  campMemory.details[key] = campDetails().filter(selector => $('panel').querySelector(selector)?.open);
}
function restoreCamp() {
  const key = campSection === 'journal' ? 'journal' : preparation;
  const opened = campMemory.details[key];
  if (opened) for (const selector of campDetails()) { const detail = $('panel').querySelector(selector); if (detail) detail.open = opened.includes(selector); }
  const scroller = $('panel').querySelector(campSection === 'journal' ? '.camp-journal' : '.preparation-editor');
  if (scroller) scroller.scrollTop = campMemory.scroll[key] ?? 0;
}
let qaPilot = null;
// The camp opens at once; the battlefield finishes arriving behind it.
let artProgress = 0, departing = false;
function resetInput() {
  input.reset();
  burstRequest = signatureRequest = null;
}
function tone(event) {
  const weapon = ['swing', 'blade-impact'].includes(event) ? 'sword' : ['ember-shot', 'ember-impact'].includes(event) ? 'ember' : ['rune-hit', 'pulse'].includes(event) ? 'orbit' : null;
  if (settings.sound) audio.play(event, weapon ? specializationFor(game, weapon) : null, isEvolvedWeapon(game, weapon));
}
function requestBurst() { if (canBurst(game)) burstRequest = input.vector(); }
function requestSignature() { if (canReleaseSignature(game)) signatureRequest = input.vector(); }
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
  if (!renderer) { departing = true; settings.wakeSound(); showDeparture(); return; }
  departing = false;
  hud.clear(); rerollFeedback = false;
  resultReturn = null; pauseSection = 'equipment';
  game.runId ??= crypto.randomUUID();
  renderer?.clearCelebration();
  settings.wakeSound();
  resetInput();
  startGame(game);
  syncPhase();
  if (profile.runs) hud.notice(`${game.night.name} · ${game.night.line}`);
}
function restart() {
  game = setOut(++seed, game.characterId);
  start();
  last = 0;
  accumulator = 0;
  lastHud = 0;
}
function focusCamp(selector, feedback = false) {
  if (game.phase !== 'ready' || campView !== 'prepare') return;
  const control = $('panel').querySelector(selector);
  control?.focus({preventScroll:true});
  if (control && feedback && !reduced()) {
    control.animate([{transform:'scale(.985)'},{transform:'none'}],{duration:140,easing:'ease-out'});
  }
}
function camp(focusSelector) {
  rememberCamp();
  resultReturn = null;
  campView = 'prepare';
  game = setOut(++seed);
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
  $('panel').querySelector('[data-app-settings]').onclick = event => settings.open(event.currentTarget);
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
  game = setOut(++seed);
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
    $('panel-title').textContent = CAMP_TITLES[section];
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
  settings.wakeSound();
  resetInput();
  resumeGame(game);
  syncPhase();
  last = 0;
  accumulator = 0;
}
function closePreview() {
  if (!closeEncounterPreview(game)) return;
  settings.wakeSound(); resetInput(); last = 0; accumulator = 0;
  lastPhase = null; syncPhase();
}
function leaveChest() {
  if (!closeChest(game)) return;
  settings.wakeSound(); resetInput(); last = 0; accumulator = 0;
  lastPhase = null; syncPhase();
}
// Only the artwork moves. The valid choice takes effect immediately and input
// resumes through syncPhase; this never delays or replays a gameplay mutation.
function captureChoice(key) {
  if (reduced()) return null;
  const art = $('panel').querySelector(`[data-upgrade="${key}"], [data-relic="${key}"]`)?.querySelector('.upgrade-icon');
  if (!art) return null;
  return {art:art.innerHTML,from:art.getBoundingClientRect(),family:EVOLUTIONS[key]?.weapon ?? SPECIALIZATIONS[key]?.weapon ?? (['sword','ember','orbit'].includes(key) ? key : null),relic:game.phase === 'relic'};
}
function carryChoice(flight) {
  if (!flight || game.phase !== 'playing' || reduced()) return;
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
  settings.wakeSound();
  const receipt = choiceReceipt(game, key);
  const flight = receipt ? captureChoice(key) : null;
  if (game.phase === 'relic') {
    if (chooseRelic(game, key)) { resetInput(); hud.showReceipt(game, receipt); lastPhase = null; syncPhase(); carryChoice(flight); }
    return;
  }
  if (chooseUpgrade(game, key)) {
    if (EVOLUTIONS[key]) renderer?.celebrateEvolution(key, game.time);
    resetInput(); rerollFeedback = false;
    hud.showReceipt(game, receipt);
    lastPhase = null;
    syncPhase();
    carryChoice(flight);
  }
}
function panel(html, compact = false) {
  const scene = game.phase === 'ready' && campView === 'prepare' ? $('panel').querySelector('.camp-scene') : null;
  $('panel').className = `panel phase-${game.phase}${compact ? ' is-compact' : ''}`;
  $('panel').innerHTML = html;
  if (scene) reuseCampScene(scene, $('panel').querySelector('.camp-scene'), reduced, () => game.phase === 'ready' && campView === 'prepare');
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
      body.setAttribute('aria-label', '안내');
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
  lastPhase = game.phase; phaseAt = performance.now();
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
    hud.update(game);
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
    const { previewBranches } = branchesOnOffer(game);
    panel(growthScreen(game, { previous: hud.previousChoice(game), rerolled: rerollFeedback }));
    $('panel').querySelector('[data-preview-branches]')?.addEventListener('click',event=>{
      if(branchDialog?.open) return;
      const trigger=event.currentTarget;
      branchDialog=openBranchPreview({branches:previewBranches,characterId:game.characterId,art:previewArt,preferences:settings.preferences,onClose:()=>{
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
    panel(relicScreen(game));
    for (const button of document.querySelectorAll('[data-relic]')) button.onclick = () => choose(button.dataset.relic);
  } else if (game.phase === 'preview') {
    panel(rewardScreen(game));
    $('close-preview').onclick = closePreview;
  } else if (game.phase === 'event') {
    panel(curseScreen(game));
    $('close-chest').onclick = leaveChest;
    for (const [id, accept] of [['accept-curse',true],['decline-curse',false]]) $(id).onclick = () => { if (chooseCurse(game,accept)) { settings.wakeSound(); resetInput(); lastPhase=null; syncPhase(); } };
  } else if (game.phase === 'paused') {
    panel(pauseScreen(game, { section: pauseSection, preferences: settings.preferences, sound: settings.sound }), true);
    $('resume-game').onclick = resume;
    bindPauseTabs(); settings.bind($('panel'));
  } else if (game.phase === 'ended') {
    const record = game.kills > profile.bestKills;
    const saved = recordRun(profile, game);
    profile = saved.profile;
    if (saved.added) {
      game.resultRewards = { discoveries: saved.discoveries, unlocked: saved.unlocked, challenges: saved.challenges, mastery: saved.mastery, record };
      persist();
    }
    const rewards = game.resultRewards ?? saved;
    panel(resultScreen(game, profile, { rewards, storageWarning }), true);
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
  hud.update(game);
}
// The score steps back behind these while the player reads.
const CHOOSING = ['upgrade', 'relic', 'event', 'preview', 'paused'];
function tick(now) {
  if (qaPilot && game.phase === 'upgrade') {
    if (qaPilot.shouldReroll(game)) rerollUpgrades(game);
    choose(qaPilot.choose(game));
  }
  if (qaPilot && game.phase === 'relic') choose(qaPilot.relic(game));
  if (qaPilot && game.phase === 'playing' && nearbyChest(game)) { openChest(game); chooseCurse(game,true); }

  readGamepad(now);
  const dt = last ? Math.min(.1, (now - last) / 1000) : 0;
  last = now;
  if (game.phase === 'playing') {
    accumulator += dt;
    const steer = input.vector();
    while (accumulator >= 1 / 60 && game.phase === 'playing') {
      const command = qaPilot ? qaPilot.move(game) : { ...steer };
      if (!qaPilot && burstRequest) { command.burst = burstRequest; burstRequest = null; }
      if (!qaPilot && signatureRequest) { command.signature = signatureRequest; signatureRequest = null; }
      updateGame(game, 1 / 60, command);
      accumulator -= 1 / 60;
    }
  }
  if (game.events.length) {
    const events = new Set(game.events);
    if (events.has('event-ready')) hud.notice('숲의 사건 발견 · 방향 안내를 따라가 보세요', true);else if (events.has('event-expired')) hud.notice('미완료 사건이 사라졌어요 · 다음 대결을 준비하세요');else if (events.has('curse')) hud.notice('저주 시작 · 18초 동안 살아남으세요', true);else if (events.has('recovery-ready')) hud.notice('숲의 열매가 열렸어요 · 가까이 가면 체력 +25');else if (events.has('boss-arrival')) hud.notice('재의 군주 출현 · 공격 예고를 보고 빈틈을 노리세요', true);else if (events.has('elite')) hud.notice(`${game.enemies.find(e => e.champion && e.hp > 0)?.name ?? '정예'} 출현 · ${CHAMPIONS.find(c => c.id === game.enemies.find(e => e.champion && e.hp > 0)?.champion)?.tip ?? '처치하면 체력 회복'}`, true);
    if (events.has('elite-break')) hud.notice('정예 격파 · 체력 +15 · 주변 경험치가 모여요');
    else if (events.has('swarm-cleared')) hud.notice('무리 돌파 · 경험치가 모여요 · 다음 전투를 준비하세요');
    else if (events.has('swarm-arrival') && !events.has('elite') && !events.has('boss-arrival')) hud.notice(game.night.arrival ?? (game.swarms.active?.marching ? '대열이 길을 가로막아요 · 틈으로 피하거나 공격으로 뚫으세요' : '무리가 몰려와요 · 빈 쪽으로 피하거나 한꺼번에 베어내세요'));
    if (events.has('wisp')) hud.notice('등불 버섯 발견 · 달아나기 전에 처치하면 경험치가 많아요', true);
    else if (events.has('wisp-caught')) hud.notice('등불 버섯 처치 · 경험치가 모여요');
    else if (events.has('wisp-gone')) hud.notice('등불 버섯이 숲으로 사라졌어요');
    if (events.has('boss-rite')) hud.notice(SOVEREIGN_RITES[game.night.sovereign], true);
    if (events.has('learn-spore')) hud.notice('버섯의 포자 · 점선 원이 차오르면 밖으로 이동하세요');
    else if (events.has('learn-hound')) hud.notice('사냥개 준비 · 옆으로 피하거나 몸을 향해 돌파해 끊으세요');
    else if (events.has('learn-giant')) hud.notice('거인 준비 · 원 밖으로 피하거나 몸을 향해 돌파해 끊으세요');
    else if (events.has('learn-lure')) hud.notice('적의 공격에는 다른 적도 맞아요 · 적들 사이로 유인해 보세요', true);
    else if (events.has('learn-opening')) hud.notice('빈틈 · 금빛 고리가 있는 적은 피해를 더 받아요', true);
    if (events.has('interrupt') && !events.has('boss-arrival') && !events.has('elite-break')) hud.notice('공격 끊음 · 빈틈이 생기고 돌파가 더 빨리 돌아와요');
    if (events.has('signature-blocked')) hud.notice('고유기 충전 유지 · 투사체가 지나간 뒤 다시 발동하세요');
    if (events.has('relic-ready')) events.add('evolve');
    for (const event of selectAudioEvents(events)) tone(event);
    if (events.has('xp')) tone('xp'); // Quiet, on its own lane, under the fight.
    game.events.length = 0;
  }
  syncPhase();
  if (renderer) renderer.render(game, now);
  if (now - lastHud > 100) {
    hud.update(game);
    if (settings.sound) audio.follow(moodOf(game, combatPacing(game)), { quiet: CHOOSING.includes(game.phase) });
    lastHud = now;
  }
  hud.retire(game, now);
  requestAnimationFrame(tick);
}
// Esc, P and the controller share one way out of whatever is open.
function stepBack() {
  if (game.phase === 'ready' && campView === 'codex') closeCodex();
  else if (game.phase === 'preview') closePreview();
  else if (game.phase === 'event') leaveChest();
  else if (game.phase === 'playing') pause();
  else if (game.phase === 'paused') resume();
}
function readGamepad(now) {
  const pad = gamepad.read(now);
  if (!pad) { input.lean(0, 0); return; }
  if (pad.used) document.body.dataset.input = 'pad';
  const dialog = document.querySelector('dialog[open]');
  if (game.phase === 'playing' && !dialog) {
    input.lean(pad.x, pad.y); steering = true;
    if (pad.pressed.has('start')) pause();
    else if (pad.pressed.has('confirm') && nearbyChest(game)) $('open-chest').click();
    else if (pad.pressed.has('confirm') || pad.pressed.has('burst')) requestBurst();
    else if (pad.pressed.has('skill')) requestSignature();
    return;
  }
  input.lean(0, 0);
  const root = dialog ?? $('panel');
  // The stick that was steering when growth opened chooses nothing until it rests.
  steering &&= !!(pad.x || pad.y);
  if (pad.step && !steering) moveFocus(root, pad.step);
  // The same button breaks through in a fight: a press that lands as growth
  // opens must not buy the focused card.
  if (pad.pressed.has('confirm') && now - phaseAt > 450) {
    if (root.contains(document.activeElement) && document.activeElement.matches('button,summary,a,input')) document.activeElement.click();
    else moveFocus(root, 'down');
  } else if (pad.pressed.has('back')) { if (dialog) dialog.close(); else if (game.phase !== 'ready' || campView === 'codex') stepBack(); }
  else if (pad.pressed.has('start') && game.phase === 'paused') resume();
}
const ARROWS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
for (const [type, device] of [['keydown', 'keys'], ['pointerdown', 'pointer']]) addEventListener(type, event => {
  document.body.dataset.input = device;
  if (!event.repeat) pressedAt = performance.now();
  // Browsers do not take a controller button as leave to play sound; this is.
  if (settings.sound && audio.state() === 'suspended' && ['ready', 'playing', 'ended'].includes(game.phase)) settings.wakeSound();
}, true);
addEventListener('gamepadconnected', () => { document.body.dataset.input = 'pad'; if (game.phase === 'playing') hud.notice('게임패드 연결 · A 돌파 · X 고유기 · Start 일시정지'); });
// A controller that drops out mid-fight must not leave the hero standing alone.
addEventListener('gamepaddisconnected', () => { input.lean(0, 0); if (document.body.dataset.input === 'pad') pause(); });
// Letters are read from the key's position: a Korean input mode reports ㄷ or
// 'Process' where the player pressed E.
const pressed = event => ({ KeyE: 'e', KeyP: 'p', Digit1: '1', Digit2: '2', Digit3: '3', Numpad1: '1', Numpad2: '2', Numpad3: '3' })[event.code] ?? event.key.toLowerCase();
document.addEventListener('keydown', event => {
  if (settings.isOpen || branchDialog?.open) return; // Modal dialogs own their keyboard input.
  const key = pressed(event);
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
  // Cards and panels answer to arrows by position. Tabs keep their own arrows.
  if (['upgrade', 'relic'].includes(game.phase) && ARROWS[event.code] && !event.target.closest?.('[role="tab"]')) {
    event.preventDefault();
    if (!event.repeat || pressedAt > phaseAt) moveFocus($('panel'), ARROWS[event.code]);
    return;
  }
  // Native dropdown dismissal/typeahead must not resume the battlefield.
  if (event.target.closest?.('select,textarea,input:not([type="checkbox"],[type="range"])')) return;
  if (key === 'escape' && document.fullscreenElement && !event.repeat) {
    event.preventDefault();
    document.exitFullscreen().catch(() => {});
    return;
  }
  if ((key === 'escape' || key === 'p') && !event.repeat) {
    event.preventDefault();
    stepBack();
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
  if (game.phase === 'playing' && input.hold(event)) event.preventDefault();
});
document.addEventListener('keyup', event => {
  input.release(event);
  if(!settings.isOpen&&!branchDialog?.open&&['upgrade','relic'].includes(game.phase)&&event.key===' '&&event.target.closest?.('[data-upgrade],[data-relic]'))event.preventDefault();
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
  } else if (['ready', 'ended'].includes(game.phase) && audio.state() === 'suspended') settings.wakeSound();
});
$('open-chest').onclick = () => { if (openChest(game)) { resetInput(); lastPhase=null; syncPhase(); } };
$('preview-rewards').onclick = () => { if (inspectEncounter(game)) { audio.suspend(); resetInput(); lastPhase=null; syncPhase(); } };
$('pause').onclick = pause;
$('burst').onclick = requestBurst;
$('release-signature').onclick = requestSignature;
$('pause').innerHTML = icon('pause');
$('sound').onclick = settings.toggleSound;
$('weapons').onclick = event => {
  const button=event.target.closest('[data-inspect-weapon]');
  if(!button || game.phase!=='playing') return;
  pauseSection = 'equipment';
  pause();
  requestAnimationFrame(()=>{ const card=$('panel').querySelector(`[data-build-weapon="${button.dataset.inspectWeapon}"]`); card?.scrollIntoView({block:'nearest'}); card?.focus({preventScroll:true}); });
};
addEventListener('keydown', () => $('panel').querySelector('[data-quiet-focus]')?.removeAttribute('data-quiet-focus'), true);
if (import.meta.env.DEV && (visualPreview || new URLSearchParams(location.search).has('qa'))) {
  window.__ASH_QA__ = {
    async prepareRun(character, route, runSeed = 42, preparation = {}) {
      qaPilot = (await import('./qa-pilot.js')).createPilot(route);
      game = createGame(runSeed, character, preparation.keepsake, null, preparation);
      lastPhase = null;
      syncPhase();
    },
    snapshot: () => describeRun({ game, profile, storageWarning, preferences: settings.preferences, reduced: reduced(), audio: audio.state(), celebration: renderer?.celebration(game.time) ?? null }),
    scenario(name) {
      resetInput();
      game = stageScene(name, game, profile, hud.notice);
      lastPhase = null;
      syncPhase();
      last = 0;
      accumulator = 0;
    }
  };
}
function openBattlefield(art) {
  previewArt = art;
  renderer = createRenderer($('world'), art, settings.preferences);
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
