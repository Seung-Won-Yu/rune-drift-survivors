import { createMusic } from './music.js';
const IMPORTANT = ['hurt', 'guard-block', 'boss-arrival', 'boss-warning', 'boss-charge', 'boss-thorns', 'boss-defeated', 'elite-break', 'crowd-break', 'evolve', 'wisp-caught', 'lure', 'signature-ash', 'signature-ember', 'signature-grove', 'burst', 'level', 'heal', 'choose', 'slam', 'warning', 'elite', 'boss-rite', 'wisp'];
const IMPACTS = ['blade-impact', 'ember-impact', 'rune-hit', 'pulse'];

export function selectAudioEvents(events) {
  const has = event => events.has(event);
  const important = IMPORTANT.find(has);
  const impact = IMPACTS.find(has);
  // One foreground cue plus one contact, never one voice per enemy.
  if (important === 'hurt' || important === 'elite-break' || important === 'crowd-break') return [important];
  if (important) return impact ? [important, impact] : [important];
  if (impact) return [impact];
  const other = ['scatter', 'fire-spread', 'ember-shot', 'swing', 'xp', 'kill'].find(has);
  return other ? [other] : [];
}

// Cues that must be heard over the score.
const URGENT = ['hurt', 'boss-arrival', 'boss-warning', 'boss-charge', 'boss-thorns', 'warning'];
// Voices are written small so many can sound together. The mix is raised once,
// and only stacked peaks are rounded off instead of clipping.
const RAISE = 6;
function finish(context) {
  const raise = context.createGain(), round = context.createWaveShaper(), curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = i / 1024 - 1, size = Math.abs(x);
    curve[i] = Math.sign(x) * (size < .7 ? size : .7 + .24 * Math.tanh((size - .7) / .24));
  }
  raise.gain.value = RAISE; round.curve = curve;
  raise.connect(round).connect(context.destination);
  return raise;
}
// A slider position reads as loudness, so its gain follows the square.
export const loudness = level => (level / 10) ** 2;

// Short synthesized cues keep the game self-contained. No media requests or autoplay.
export function createAudio() {
  let context = null, noiseBuffer = null, effects = null, music = null;
  let levels = { music: 6, effects: 10 };
  const lastLane = new Map();
  const lastEvent = new Map();
  let dangerUntil = 0, streak = 0, streakAt = -10;
  function unlock() {
    try {
      if (!context) {
        context = new (window.AudioContext || window.webkitAudioContext)();
        const out = finish(context);
        effects = context.createGain(); effects.connect(out);
        music = createMusic(context, out);
        setLevels(levels);
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }
  function setLevels(next) {
    levels = { ...levels, ...next };
    if (!context) return;
    effects.gain.setTargetAtTime(loudness(levels.effects), context.currentTime, .05);
    music.level(loudness(levels.music));
  }
  function note(hz, end, type, time, duration, volume) {
    const voice = context.createOscillator(),
      gain = context.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(hz, time);
    voice.frequency.exponentialRampToValueAtTime(end, time + duration);
    gain.gain.setValueAtTime(.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
    voice.connect(gain).connect(effects);
    voice.start(time);
    voice.stop(time + duration + .01);
    voice.onended = () => {
      voice.disconnect();
      gain.disconnect();
    };
  }
  function transient(time, duration, volume, frequency) {
    // Reuse a small deterministic noise texture; no combat RNG or media download.
    if (!noiseBuffer) {
      noiseBuffer = context.createBuffer(1, Math.ceil(context.sampleRate * .2), context.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = (Math.sin(i * 127.1 + 19.7) * 43758.5453 % 1);
    }
    const voice = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
    voice.buffer = noiseBuffer;
    filter.type = 'bandpass'; filter.frequency.value = frequency; filter.Q.value = .7;
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
    voice.connect(filter).connect(gain).connect(effects);
    voice.start(time); voice.stop(time + duration);
    voice.onended = () => { voice.disconnect(); filter.disconnect(); gain.disconnect(); };
  }
  function play(event, variant, evolved = false) {
    if (context?.state !== 'running') return;
    const now = context.currentTime;
    const lane = event === 'xp' ? 'pickup' : IMPACTS.includes(event) ? 'impact' : IMPORTANT.includes(event) ? 'important' : 'background';
    // A short foreground window separates being hit from dealing damage in a crowd.
    if (event !== 'hurt' && lane !== 'important' && now < dangerUntil) return;
    const cooldown = lane === 'impact' ? .085 : event === 'xp' ? .055 : event === 'kill' || event === 'lure' ? .16 : .06;
    if ((event !== 'hurt' && now - (lastLane.get(lane) ?? -1) < (lane === 'impact' ? .085 : .045)) || now - (lastEvent.get(event) ?? -1) < cooldown) return;
    lastLane.set(lane, now);
    lastEvent.set(event, now);
    if (URGENT.includes(event)) music.duck();
    if (event === 'xp') {
      // Crystals gathered in one sweep climb a pentatonic scale, then reset.
      streak = now - streakAt < .8 ? Math.min(12, streak + 1) : 0; streakAt = now;
      const hz = 587 * 2 ** (([0, 2, 4, 7, 9][streak % 5] + 12 * Math.floor(streak / 5)) / 12);
      note(hz, hz * 1.01, 'sine', now, .13, .017); note(hz * 2, hz * 2.02, 'sine', now + .012, .07, .006);
    } else if (event === 'hurt') {
      dangerUntil = now + .18;
      transient(now, .075, .08, 950);
      note(145, 42, 'triangle', now, .2, .06);
      note(72, 38, 'sine', now + .015, .22, .035);
    } else if (event === 'boss-arrival') {
      // A door of the forest closing, then a low call a tritone wide.
      note(92, 28, 'sine', now, 1.1, .12); transient(now, .2, .09, 240);
      note(110, 104, 'triangle', now + .5, 1.6, .045); note(156, 147, 'triangle', now + .56, 1.5, .03); note(55, 52, 'sine', now + .5, 1.7, .06);
      note(70, 30, 'sine', now + 1.4, .9, .11); transient(now + 1.4, .18, .08, 380);
    } else if (event === 'lure') {
      // Wood on bone: a creature struck by its own kind.
      note(88, 30, 'triangle', now, .24, .06); transient(now, .09, .085, 520);
      note(196, 98, 'sine', now + .03, .14, .024);
    } else if (event === 'scatter') {
      transient(now, .16, .03, 3200); note(520, 260, 'sine', now, .12, .01);
    } else if (event === 'wisp') {
      [0, 4, 9].forEach((step, i) => note(880 * 2 ** (step / 12), 890 * 2 ** (step / 12), 'sine', now + i * .09, .22, .016));
    } else if (event === 'boss-rite') {
      note(104, 46, 'triangle', now, .7, .06); note(147, 139, 'sine', now + .08, .8, .03); transient(now, .16, .07, 300);
    } else if (event === 'burst') {
      transient(now,.09,.035,1400);
      note(180,420,'triangle',now,.1,.025);
    } else if (event === 'guard-block') {
      note(390, 810, 'sine', now, .13, .03);
      transient(now, .04, .035, 2400);
    } else if (event.startsWith('signature-')) {
      const hz = event === 'signature-ash' ? 180 : event === 'signature-ember' ? 300 : 530;
      note(hz, hz * 2, 'triangle', now, .16, .035);
      note(hz * 2, hz * 3, 'sine', now + .05, .16, .022);
    } else if (event === 'elite-break') {
      note(110, 38, 'triangle', now, .18, .045);
      transient(now, .07, .06, 1100);
      note(660, 990, 'sine', now + .045, .2, .018);
    } else if (event === 'crowd-break') {
      note(105, 34, 'triangle', now, .22, .055);
      transient(now, .075, .06, 850);
      note(440, 880, 'sine', now + .035, .18, .022);
    } else if (event === 'blade-impact') {
      note(170, 42, 'triangle', now, .14, .06);
      note(1650, 520, 'sine', now, .045, .016);
      transient(now, .055, .075, 2100);
      if (evolved) note(2200, 1100, 'sine', now, .08, .012);
    } else if (event === 'ember-impact') {
      note(95, 36, 'triangle', now, .2, .035);
      note(240, 70, 'sine', now, .16, .024);
      transient(now, .11, .065, 650);
      if (evolved) note(65, 32, 'triangle', now, .2, .018);
    } else if (event === 'fire-spread') {
      note(380, 790, 'sine', now, .1, .016);
    } else if (event === 'swing') {
      note(variant === 'duelist' ? 180 : 310, 65, 'triangle', now, variant === 'sweep' ? .14 : .09, .032);
      note(1000, 210, 'sine', now, .045, .012);
    } else if (event === 'ember-shot') {
      note(variant === 'detonation' ? 130 : 240, variant === 'wildfire' ? 420 : 720, 'sine', now, variant === 'detonation' ? .15 : .09, .023);
      note(150, 75, 'triangle', now + .025, .09, .018);
    } else if (event === 'rune-hit' || event === 'pulse') {
      note(variant === 'bulwark' ? 390 : variant === 'horizon' ? 660 : 520, variant === 'horizon' ? 880 : 490, 'sine', now, .18, .022);
      note(780, 735, 'sine', now + .03, .18, .012);
      note(120, 60, 'triangle', now, .065, .026);
      if (evolved) note(1040, 880, 'sine', now, .2, .012);
    } else if (event === 'heal' || event === 'level' || event === 'evolve' || event === 'wisp-caught' || event === 'boss-defeated') {
      const base = event === 'heal' ? 440 : event === 'boss-defeated' ? 330 : event === 'wisp-caught' ? 740 : 550;
      [1, 1.25, 1.5].forEach((ratio, i) => note(base * ratio, base * ratio, 'sine', now + i * .07, .2, .023));
    } else {
      const hz = {
        kill: 230,
        choose: 880,
        hurt: 100,
        elite: 120,
        warning: 200,
        slam: 70,
        'boss-warning': 220,
        'boss-charge': 75,
        'boss-thorns': 380
      }[event] ?? 300;
      note(hz, hz * .55, event === 'hurt' ? 'triangle' : 'sine', now, event === 'hurt' ? .15 : .1, event === 'hurt' ? .045 : .02);
    }
  }
  function follow(mood, options) {
    if (context?.state === 'running') music.follow(mood, options);
  }
  // Existing tails are brief; suspend immediately when muting or leaving the page.
  function suspend() {
    if (context?.state === 'running') context.suspend().catch(() => {});
  }
  return {
    unlock,
    play,
    suspend,
    follow,
    setLevels,
    score: () => music?.state() ?? null,
    state: () => context?.state ?? 'uninitialized'
  };
}
