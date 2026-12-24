// Movement from the keyboard and the touch pad, read as one direction.
// Keys are matched by position, so a Korean input mode moves the hero as well.
const MOVES = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0]
};
const REACH = 34;

export function createInput({ pad, field, active }) {
  const held = new Set();
  let stick = { x: 0, y: 0, id: null }, lean = { x: 0, y: 0 };
  function reset() {
    held.clear();
    stick = { x: 0, y: 0, id: null };
    for (const name of ['--x', '--y', '--pad-x', '--pad-y']) pad.style.setProperty(name, '0px');
    pad.classList.remove('is-held');
  }
  // Two keys for one direction count once.
  function vector() {
    let up = 0, down = 0, left = 0, right = 0;
    for (const code of held) {
      const [x, y] = MOVES[code];
      if (x < 0) left = 1; else if (x > 0) right = 1; else if (y < 0) up = 1; else down = 1;
    }
    return { x: right - left + stick.x + lean.x, y: down - up + stick.y + lean.y };
  }
  function moveStick(event) {
    if (event.pointerId !== stick.id) return;
    const dx = event.clientX - stick.ox, dy = event.clientY - stick.oy, d = Math.hypot(dx, dy);
    stick.x = dx / Math.max(d, REACH);
    stick.y = dy / Math.max(d, REACH);
    pad.style.setProperty('--x', `${stick.x * REACH}px`);
    pad.style.setProperty('--y', `${stick.y * REACH}px`);
  }
  // The pad rests at the lower left. A thumb landing anywhere else on the field
  // brings the pad to itself, so nobody has to look for it mid-fight.
  function holdStick(event, floating) {
    if (!active() || stick.id !== null) return;
    event.preventDefault();
    const rest = pad.getBoundingClientRect(), x = rest.left + rest.width / 2, y = rest.top + rest.height / 2;
    stick.id = event.pointerId;
    stick.ox = floating ? event.clientX : x;
    stick.oy = floating ? event.clientY : y;
    pad.style.setProperty('--pad-x', `${stick.ox - x}px`);
    pad.style.setProperty('--pad-y', `${stick.oy - y}px`);
    pad.classList.add('is-held');
    event.currentTarget.setPointerCapture(event.pointerId);
    moveStick(event);
  }
  pad.addEventListener('pointerdown', event => holdStick(event, false));
  field.addEventListener('pointerdown', event => { if (event.pointerType !== 'mouse') holdStick(event, true); });
  for (const surface of [pad, field]) {
    surface.addEventListener('pointermove', moveStick);
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) surface.addEventListener(name, event => {
      if (event.pointerId === stick.id) reset();
    });
  }
  return {
    reset, vector,
    // The controller reports where its stick is every frame, so nothing is held over.
    lean(x, y) { lean = { x, y }; },
    hold(event) { if (!MOVES[event.code]) return false; held.add(event.code); return true; },
    release(event) { held.delete(event.code); }
  };
}
