// Moves focus by where things are on screen, for arrow keys and controllers.
const REACHABLE = 'button,summary,a[href],input,select';
const TURN = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const middle = box => [box.left + box.width / 2, box.top + box.height / 2];

// Picks the closest box in one direction; straying sideways costs more than distance.
export function nearestBox(from, boxes, direction) {
  const [dx, dy] = TURN[direction], [fx, fy] = middle(from);
  let best = -1, least = Infinity;
  boxes.forEach((box, index) => {
    const [x, y] = middle(box), along = (x - fx) * dx + (y - fy) * dy;
    if (along < 6) return;
    const gap = dx ? Math.max(0, box.top - from.bottom, from.top - box.bottom) : Math.max(0, box.left - from.right, from.left - box.right);
    const aside = Math.abs(dx ? y - fy : x - fx), cost = along + gap * 4 + aside * .6;
    if (cost < least) { least = cost; best = index; }
  });
  return best;
}
export function moveFocus(root, direction) {
  const items = [...root.querySelectorAll(REACHABLE)].filter(item => !item.disabled && item.getClientRects().length && !item.closest('[inert]'));
  if (!items.length) return null;
  const current = items.includes(document.activeElement) ? document.activeElement : null;
  if (current && ['left', 'right'].includes(direction) && adjust(current, direction)) return current;
  const others = items.filter(item => item !== current);
  const next = current ? others[nearestBox(current.getBoundingClientRect(), others.map(item => item.getBoundingClientRect()), direction)]
    : root.querySelector('.primary:not(:disabled)') ?? items[0];
  next?.focus({ preventScroll: true });
  next?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return next ?? null;
}
// Sliders and lists change in place, as they do under a keyboard.
function adjust(control, direction) {
  const by = direction === 'right' ? 1 : -1;
  if (control.type === 'range') by > 0 ? control.stepUp() : control.stepDown();
  else if (control.tagName === 'SELECT') control.selectedIndex = Math.max(0, Math.min(control.options.length - 1, control.selectedIndex + by));
  else return false;
  for (const name of ['input', 'change']) control.dispatchEvent(new Event(name, { bubbles: true }));
  return true;
}
