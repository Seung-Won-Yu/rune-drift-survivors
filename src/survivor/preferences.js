export const PREFERENCES_KEY = 'ash-preferences-v1';
// Volumes are kept as slider steps from 0 to 10. Older saves have neither.
const volumeStep = (value, usual) => Number.isInteger(value) && value >= 0 && value <= 10 ? value : usual;
export function normalizePreferences(value) {
  return {
    motion: value?.motion === 'reduced' ? 'reduced' : 'system', damageNumbers: value?.damageNumbers !== false, haptics: value?.haptics !== false,
    music: volumeStep(value?.music, 6), effects: volumeStep(value?.effects, 10)
  };
}
export function loadPreferences(storage) {
  try { return normalizePreferences(JSON.parse(storage?.getItem(PREFERENCES_KEY) ?? 'null')); }
  catch { return normalizePreferences(null); }
}
export function savePreferences(storage, preferences) {
  try { storage.setItem(PREFERENCES_KEY, JSON.stringify(normalizePreferences(preferences))); return true; }
  catch { return false; }
}
export const reduceMotion = (preferences, systemReduced) => preferences.motion === 'reduced' || systemReduced;
const volumeControl = (key, name, value) => `<label class="volume-preference"><span>${name}</span><input type="range" min="0" max="10" step="1" value="${value}" data-preference="${key}" style="--level:${value * 10}%" aria-valuetext="${value * 10}%"><output>${value * 10}</output></label>`;
// iPhones offer pages no motor, so the choice appears there only with a controller.
const canShake = () => matchMedia('(pointer: coarse)').matches && 'vibrate' in navigator || [...navigator.getGamepads?.() ?? []].some(pad => pad?.vibrationActuator);
export function preferenceControls(preferences, sound) {
  return `<div class="play-preferences"><p class="preference-intro">설정은 바로 적용되며 이 브라우저에 기억해요.</p><div class="preference-options"><label><span>소리<small>음악과 효과음 전체</small></span><input type="checkbox" data-preference="sound" ${sound ? 'checked' : ''}></label>${volumeControl('music', '음악', preferences.music)}${volumeControl('effects', '효과음', preferences.effects)}<label><span>피해 숫자<small>적에게 준 피해량 표시</small></span><input type="checkbox" data-preference="damageNumbers" ${preferences.damageNumbers ? 'checked' : ''}></label>${canShake() ? `<label><span>진동<small>맞거나 돌파할 때 손에 전해요</small></span><input type="checkbox" data-preference="haptics" ${preferences.haptics ? 'checked' : ''}></label>` : ''}<label class="motion-preference"><span>움직임 표현<small>공격 예고와 실제 판정은 유지</small></span><select data-preference="motion" aria-label="움직임 표현"><option value="system" ${preferences.motion==='system'?'selected':''}>기기 설정 따르기</option><option value="reduced" ${preferences.motion==='reduced'?'selected':''}>모션 줄이기</option></select></label></div><p class="preference-note" data-preference-status role="status"><span class="keyboard-copy">WASD / 방향키 이동 · Esc / P 계속하기 · 1–3 성장 선택</span><span class="touch-copy">왼쪽 조이스틱 이동 · 무기 아이콘으로 장비 확인</span></p></div>`;
}
