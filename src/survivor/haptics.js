// A short knock in the hand for the moments that matter: the phone's own motor
// or the controller's. The strongest event of a frame speaks alone.
const KNOCKS = [
  ['boss-defeated', { ms: 220, strong: 1, weak: .6 }],
  ['hurt', { ms: 70, strong: .75, weak: .3 }],
  ['boss-arrival', { ms: 160, strong: .6, weak: .5 }],
  ['elite-break', { ms: 90, strong: .6, weak: .5 }],
  ['interrupt', { ms: 45, strong: .45, weak: .6 }],
  ['signature-ash', { ms: 40, strong: .3, weak: .5 }],
  ['signature-ember', { ms: 40, strong: .3, weak: .5 }],
  ['signature-grove', { ms: 40, strong: .3, weak: .5 }],
  ['burst', { ms: 18, strong: 0, weak: .45 }]
];
const REST = 90;
export const knockFor = events => KNOCKS.find(([event]) => events.has(event))?.[1] ?? null;

export function createHaptics({ enabled, device, now = () => performance.now(), vibrate = ms => navigator.vibrate?.(ms), pads = () => navigator.getGamepads?.() ?? [] }) {
  let quietUntil = 0;
  return events => {
    const knock = knockFor(events), hand = device();
    // Keys and a mouse have nothing to shake.
    if (!knock || !enabled() || hand === 'keys' || now() < quietUntil) return false;
    quietUntil = now() + knock.ms + REST;
    if (hand === 'pad') {
      const pad = [...pads()].find(p => p?.connected && p.vibrationActuator);
      pad?.vibrationActuator.playEffect?.('dual-rumble', { duration: knock.ms, strongMagnitude: knock.strong, weakMagnitude: knock.weak })?.catch?.(() => {});
    } else vibrate(knock.ms);
    return true;
  };
}
