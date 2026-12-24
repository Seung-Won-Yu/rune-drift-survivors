// The last fight announces itself. Presentation only: the sovereign already
// waits out its own harmless entrance, and the player keeps control throughout.
import { BOSS } from './boss.js';

export const ENTRANCE_LIFE = 3;
const ease = t => 1 - (1 - t) ** 3;
const clamp = value => Math.max(0, Math.min(1, value));

export function entranceFrame(at, time, reduced = false) {
  const age = time - at;
  if (!Number.isFinite(at) || age < 0 || age >= ENTRANCE_LIFE) return null;
  const leaving = clamp((ENTRANCE_LIFE - age) / .7), landed = age - BOSS.entrance;
  return {
    age, dusk: Math.min(clamp(age / .5), leaving),
    title: Math.min(clamp((age - .35) / .4), leaving), spread: reduced ? 1 : ease(clamp((age - .35) / 1.1)),
    // The roar: one short tremor and a ring of ash as the sovereign stands.
    tremor: reduced || landed < 0 ? 0 : Math.max(0, 1 - landed / .55) ** 2,
    ring: landed < 0 || landed > .8 ? null : ease(landed / .8)
  };
}
export function tremble(frame) {
  if (!frame?.tremor) return { x: 0, y: 0 };
  return { x: Math.sin(frame.age * 71) * 9 * frame.tremor, y: Math.sin(frame.age * 93) * 6 * frame.tremor };
}
// In the world: ash thrown outward from the feet of the sovereign.
export function drawRoar(ink, frame, boss, reduced) {
  if (!boss || frame?.ring == null) return;
  const fade = 1 - frame.ring, reach = reduced ? 120 : 50 + frame.ring * 250;
  ink.save(); ink.translate(boss.x, boss.y); ink.globalAlpha = fade;
  ink.strokeStyle = '#ffb08a'; ink.lineWidth = 2 + 9 * fade;
  ink.beginPath(); ink.ellipse(0, 0, reach, reach * .46, 0, 0, Math.PI * 2); ink.stroke();
  if (!reduced) for (let i = 0; i < 22; i++) {
    const angle = i * 2.399, far = 34 + frame.ring * (110 + i * 37 % 130), size = 1.5 + (i * 13 % 5) * .8;
    ink.fillStyle = i % 3 ? '#ff9a6a' : '#ffe0b0';
    ink.beginPath(); ink.arc(Math.cos(angle) * far, Math.sin(angle) * far * .5 - frame.ring * (40 + i * 29 % 70), size * (.4 + fade), 0, Math.PI * 2); ink.fill();
  }
  ink.restore();
}
// Over the world, under the interface: dusk at the edges and the name.
export function drawEntrance(ink, frame, { width, height }, font) {
  if (!frame) return;
  ink.save(); ink.globalAlpha = frame.dusk;
  const reach = Math.hypot(width, height) / 2, dusk = ink.createRadialGradient(width / 2, height * .53, reach * .3, width / 2, height * .53, reach);
  dusk.addColorStop(0, '#12060900'); dusk.addColorStop(.6, '#14070ba0'); dusk.addColorStop(1, '#0c0407f0');
  ink.fillStyle = dusk; ink.fillRect(0, 0, width, height);
  // A sideways phone has no room above the hero, and its health bar names him.
  if (frame.title > 0 && height > 570) {
    const size = Math.max(38, Math.min(68, width * .06)), y = height * .29;
    ink.globalAlpha = frame.title; ink.textAlign = 'center';
    ink.font = `800 ${size}px ${font}`;
    ink.shadowColor = '#ff6a3d'; ink.shadowBlur = 26 * frame.title;
    ink.fillStyle = '#fff1df'; ink.fillText('재의 군주', width / 2, y);
    ink.shadowBlur = 0;
    const half = size * 2.6 * frame.spread, rule = ink.createLinearGradient(width / 2 - half, 0, width / 2 + half, 0);
    rule.addColorStop(0, '#ff9a6a00'); rule.addColorStop(.5, '#ffb48c'); rule.addColorStop(1, '#ff9a6a00');
    ink.fillStyle = rule; ink.fillRect(width / 2 - half, y + size * .42, half * 2, 2);
    ink.font = `600 ${Math.max(14, size * .27)}px ${font}`; ink.fillStyle = '#f0cdb4';
    ink.fillText('이 밤의 마지막 대결', width / 2, y + size * .42 + Math.max(26, size * .52));
  }
  ink.restore();
}
