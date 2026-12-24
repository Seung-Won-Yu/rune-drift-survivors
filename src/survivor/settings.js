// Sound and presentation choices: one owner for reading, saving and showing them.
import { loadPreferences, savePreferences, preferenceControls, reduceMotion } from './preferences.js';
import { createAudio } from './audio.js';
import { icon } from './icons.js';

const SOUND_KEY = 'ash-sound';

export function createSettings({ storage, soundButton, onReduced }) {
  const preferences = loadPreferences(storage), audio = createAudio();
  const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let sound = true, dialog = null;
  try { sound = storage.getItem(SOUND_KEY) !== 'off'; } catch { /* Private storage can be unavailable. */ }
  const reduced = () => reduceMotion(preferences, systemMotion.matches);
  function applyMotion() {
    document.body.classList.toggle('reduce-motion', reduced());
    if (reduced()) onReduced();
  }
  function showSound() {
    soundButton.innerHTML = icon(sound ? 'sound' : 'mute');
    soundButton.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기');
    soundButton.setAttribute('aria-pressed', String(sound));
  }
  // Browsers only allow sound after a gesture, so this runs from one.
  function wakeSound() {
    if (sound && !audio.unlock()) { sound = false; showSound(); }
  }
  function setVolume(control, key) {
    preferences[key] = Number(control.value);
    control.style.setProperty('--level', `${preferences[key] * 10}%`);
    control.setAttribute('aria-valuetext', `${preferences[key] * 10}%`);
    control.nextElementSibling.textContent = preferences[key] * 10;
    audio.setLevels({ [key]: preferences[key] });
    // A pause is silent, but a level can only be judged by ear.
    wakeSound();
    if (key === 'effects' && sound) audio.play('choose');
  }
  function setSound(enabled) {
    sound = enabled;
    let saved = false;
    try { storage.setItem(SOUND_KEY, sound ? 'on' : 'off'); saved = true; } catch { /* Kept for this window. */ }
    if (sound) wakeSound(); else audio.suspend();
    showSound();
    return saved;
  }
  function bind(root) {
    for (const control of root.querySelectorAll('input[type="range"][data-preference]')) control.oninput = () => setVolume(control, control.dataset.preference);
    for (const control of root.querySelectorAll('[data-preference]')) control.onchange = () => {
      const key = control.dataset.preference;
      let saved;
      if (key === 'sound') { saved = setSound(control.checked); control.checked = sound; }
      else {
        if (control.type !== 'range') preferences[key] = key === 'motion' ? control.value : control.checked;
        saved = savePreferences(storage, preferences); applyMotion();
      }
      root.querySelector('[data-preference-status]').textContent = saved ? '설정을 기억했어요. 다음 판에도 적용돼요.' : '이 창에 적용했어요. 브라우저 저장은 사용할 수 없어요.';
    };
  }
  function open(trigger) {
    if (dialog?.open) return;
    dialog = document.createElement('dialog');
    dialog.className = 'app-settings';
    dialog.setAttribute('aria-labelledby', 'app-settings-title');
    dialog.innerHTML = `<header><div><h2 id="app-settings-title">게임 설정</h2></div><button class="app-settings-close" aria-label="설정 닫기" autofocus>×</button></header>${preferenceControls(preferences, sound)}<p class="app-settings-hint">설정을 바꿔도 기록은 그대로예요.</p>`;
    dialog.querySelector('[data-preference-status]').textContent = '소리와 화면 표현을 편하게 맞춰보세요.';
    document.body.append(dialog);
    bind(dialog);
    dialog.querySelector('.app-settings-close').onclick = () => dialog.close();
    dialog.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      const controls = [...dialog.querySelectorAll('button,input,select')], first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    dialog.addEventListener('close', () => {
      dialog.remove(); dialog = null;
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    }, { once: true });
    dialog.showModal();
  }
  audio.setLevels({ music: preferences.music, effects: preferences.effects });
  applyMotion(); showSound();
  systemMotion.addEventListener('change', applyMotion);
  return {
    preferences, reduced, audio, wakeSound, bind, open,
    get sound() { return sound; },
    get isOpen() { return !!dialog?.open; },
    toggleSound: () => setSound(!sound)
  };
}
