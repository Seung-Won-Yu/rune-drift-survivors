// A connected controller, read once a frame. Standard layout: A 0, B 1, X 2, Y 3.
const BUTTONS = { 0: 'confirm', 1: 'back', 2: 'skill', 3: 'skill', 4: 'burst', 5: 'skill', 7: 'burst', 9: 'start' };
const DEAD = .24, FIRST_REPEAT = 340, REPEAT = 130;

export function createGamepad(source = () => navigator.getGamepads?.() ?? []) {
  let down = new Set(), heading = '', repeatAt = 0;
  return {
    read(now) {
      const pad = [...source()].find(p => p?.connected && p.mapping === 'standard');
      if (!pad) { down.clear(); heading = ''; return null; }
      const held = index => !!pad.buttons[index]?.pressed;
      let x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0;
      const push = Math.hypot(x, y);
      if (push < DEAD) x = y = 0;
      else { const eased = Math.min(1, (push - DEAD) / (.92 - DEAD)); x = x / push * eased; y = y / push * eased; }
      if (held(12) || held(13) || held(14) || held(15)) { x = held(15) - held(14); y = held(13) - held(12); }
      const pressed = new Set(), next = new Set();
      for (const [index, name] of Object.entries(BUTTONS)) if (held(index)) { next.add(index); if (!down.has(index)) pressed.add(name); }
      down = next;
      // Menus move one item per tilt, then repeat while it is held.
      const toward = Math.hypot(x, y) < .5 ? '' : Math.abs(x) > Math.abs(y) ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up';
      let step = '';
      if (toward !== heading) { heading = step = toward; repeatAt = now + FIRST_REPEAT; }
      else if (toward && now >= repeatAt) { step = toward; repeatAt = now + REPEAT; }
      return { x, y, pressed, step, used: !!(x || y || next.size) };
    }
  };
}
