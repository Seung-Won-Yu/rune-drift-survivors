// The score is synthesized like the cues: no files, no requests. One slow
// progression plays under the whole visit and layers join as the fight grows.
export const BPM = 84;
const STEP = 60 / BPM / 4, BAR = 16, AHEAD = .32;
const D2 = 73.416;
const hz = semitone => D2 * 2 ** (semitone / 12);

// Semitones above a low D. Night: D minor with an open ninth. Sovereign: the
// same root pressed by its flat second. Dawn: the same bars turned to major.
const NIGHT = [[0, 7, 12, 15, 26], [-4, 3, 12, 15, 19], [3, 10, 15, 19, 22], [-2, 5, 14, 17, 22], [0, 7, 12, 15, 26], [-4, 3, 12, 15, 19], [-7, 5, 12, 15, 20], [-5, 7, 14, 17, 19]];
const SOVEREIGN = [[0, 7, 12, 15, 19], [1, 8, 13, 17, 20], [0, 7, 12, 15, 19], [-4, 3, 8, 15, 20]];
const DAWN = [[0, 7, 12, 16, 19], [5, 12, 17, 21, 24], [-2, 5, 14, 17, 22], [0, 7, 14, 16, 21]];
const SONGS = { night: NIGHT, sovereign: SOVEREIGN, dawn: DAWN };
// Which chord tone each eighth plucks; -1 rests. Four phrases keep five minutes from looping audibly.
const PHRASES = [[4, -1, 2, 3, -1, 2, 4, -1], [2, 3, -1, 4, 3, -1, 2, -1], [4, -1, -1, 3, 2, -1, 3, 4], [-1, 2, 4, -1, 3, 2, -1, 3]];
export const LAYERS = ['pad', 'pluck', 'bass', 'drum', 'drive'];
const MIX = {
  camp: { pad: .85, pluck: .6, bass: 0, drum: 0, drive: 0 },
  rest: { pad: 1, pluck: .75, bass: .35, drum: 0, drive: 0 },
  fight: { pad: .85, pluck: 1, bass: .8, drum: .5, drive: 0 },
  surge: { pad: .75, pluck: 1, bass: 1, drum: 1, drive: .6 },
  sovereign: { pad: 1, pluck: .55, bass: 1, drum: 1, drive: 1 },
  dawn: { pad: 1, pluck: .9, bass: .3, drum: 0, drive: 0 },
  fallen: { pad: .8, pluck: .25, bass: 0, drum: 0, drive: 0 }
};

// What the moment asks of the score. Reads the run and never changes it.
export function moodOf(game, pacing) {
  if (game.phase === 'ready') return 'camp';
  if (game.phase === 'ended') return game.outcome === 'defeat' ? 'fallen' : 'dawn';
  if (pacing.kind === 'boss') return 'sovereign';
  if (['surge', 'swarm'].includes(pacing.kind) || game.enemies.some(enemy => enemy.elite && enemy.hp > 0)) return 'surge';
  return pacing.kind === 'build' && game.time > 8 ? 'fight' : 'rest';
}
export const songOf = mood => mood === 'sovereign' ? 'sovereign' : mood === 'dawn' ? 'dawn' : 'night';

export function createMusic(context, output) {
  const master = context.createGain(), dip = context.createGain(), veil = context.createBiquadFilter();
  veil.type = 'lowpass'; veil.frequency.value = 9000; veil.Q.value = .4;
  master.gain.value = 0;
  // Two soft echoes stand in for a hall of trees.
  const echo = context.createDelay(1), feedback = context.createGain(), damp = context.createBiquadFilter(), wet = context.createGain();
  echo.delayTime.value = STEP * 3; feedback.gain.value = .42; wet.gain.value = .34; damp.type = 'lowpass'; damp.frequency.value = 2100;
  echo.connect(damp).connect(feedback).connect(echo); damp.connect(wet).connect(veil);
  veil.connect(dip).connect(master).connect(output);
  const layers = Object.fromEntries(LAYERS.map(name => {
    const gain = context.createGain(); gain.gain.value = 0; gain.connect(veil);
    if (name !== 'bass' && name !== 'drum') gain.connect(echo);
    return [name, gain];
  }));
  const noise = context.createBuffer(1, Math.ceil(context.sampleRate * .25), context.sampleRate);
  const grain = noise.getChannelData(0);
  for (let i = 0; i < grain.length; i++) grain[i] = Math.sin(i * 91.7 + 3.1) * 24634.6345 % 1;

  let step = 0, next = 0, wanted = 'camp', playing = null, bar = 0, volume = 0, veiled = false;

  function voice(layer, type, from, to, at, attack, length, level) {
    const tone = context.createOscillator(), gain = context.createGain();
    tone.type = type; tone.frequency.setValueAtTime(from, at);
    if (to !== from) tone.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, at + length);
    tone.connect(gain).connect(layers[layer]);
    tone.start(at); tone.stop(at + length + .02);
    tone.onended = () => { tone.disconnect(); gain.disconnect(); };
  }
  function brush(layer, at, length, frequency, level) {
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
    source.buffer = noise; filter.type = 'bandpass'; filter.frequency.value = frequency; filter.Q.value = .8;
    gain.gain.setValueAtTime(level, at); gain.gain.exponentialRampToValueAtTime(.0001, at + length);
    source.connect(filter).connect(gain).connect(layers[layer]);
    source.start(at); source.stop(at + length);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  }
  function turn(mood, at) {
    if (playing && songOf(playing) !== songOf(mood)) bar = 0;
    playing = mood;
    for (const name of LAYERS) layers[name].gain.setTargetAtTime(MIX[mood][name], at, mood === 'sovereign' ? .25 : .8);
  }
  function schedule(at) {
    const place = step % BAR;
    // Layers and songs only change on a bar line, so a new wave never cuts a phrase.
    if (place === 0 && wanted !== playing) turn(wanted, at);
    const song = SONGS[songOf(playing)], chord = song[bar % song.length], sovereign = playing === 'sovereign';
    if (place === 0) {
      const long = STEP * BAR * 1.25;
      for (const [i, tone] of chord.entries()) if (i < 4) {
        voice('pad', i < 2 ? 'triangle' : 'sine', hz(tone + 12) * (i % 2 ? 1.003 : .997), hz(tone + 12) * (i % 2 ? 1.003 : .997), at, .9, long, i < 2 ? .016 : .013);
      }
      voice('pad', 'sine', hz(chord[0]), hz(chord[0]), at, .5, long, .03);
    }
    if (place % 2 === 0) {
      const phrase = PHRASES[(bar + (bar >> 2)) % PHRASES.length], pick = phrase[place / 2];
      if (pick >= 0) {
        const tone = hz(chord[pick] + 24), soft = place % 8 ? .7 : 1;
        voice('pluck', 'sine', tone, tone, at, .006, .75, .026 * soft);
        voice('pluck', 'sine', tone * 3.01, tone * 3, at, .004, .16, .006 * soft);
      }
    }
    if (sovereign ? place % 4 !== 2 && place % 2 === 0 : [0, 6, 8, 14].includes(place)) voice('bass', 'triangle', hz(chord[0]), hz(chord[0]), at, .012, sovereign ? .24 : .34, .05);
    if (place === 0 || place === 8 || (sovereign && [3, 6, 11].includes(place))) voice('drum', 'sine', 118, 44, at, .005, .26, place === 0 ? .1 : .072);
    if (place === 4 || place === 12) { brush('drum', at, .13, 900, .05); voice('drum', 'triangle', 190, 95, at, .004, .1, .02); }
    if (sovereign && bar % 4 === 3 && place >= 12) voice('drum', 'sine', 150 - (place - 12) * 16, 60, at, .005, .2, .07);
    brush('drive', at, place % 4 === 0 ? .06 : .03, 5200, place % 4 === 0 ? .013 : .007);
    if (sovereign && place % 2 === 0) voice('drive', 'triangle', hz(chord[place % 4 ? 1 : 2] + 12), hz(chord[place % 4 ? 1 : 2] + 12), at, .006, .13, .014);
    if (++step % BAR === 0) bar++;
  }
  return {
    // Called while the page is drawing. Notes are placed on the audio clock a
    // little ahead, so an uneven frame never bends the beat.
    follow(mood, { quiet = false } = {}) {
      wanted = mood;
      if (next < context.currentTime) next = context.currentTime + .06;
      while (next < context.currentTime + AHEAD) { schedule(next); next += STEP; }
      if (quiet !== veiled) {
        veiled = quiet;
        veil.frequency.setTargetAtTime(quiet ? 620 : 9000, context.currentTime, .12);
      }
    },
    // Warnings and wounds stay in front; the player's own volume is untouched.
    duck() {
      const now = context.currentTime;
      dip.gain.cancelScheduledValues(now);
      dip.gain.setTargetAtTime(.4, now, .02);
      dip.gain.setTargetAtTime(1, now + .3, .22);
    },
    level(value) {
      volume = value;
      master.gain.setTargetAtTime(value, context.currentTime, .12);
    },
    state: () => ({ mood: playing, wanted, bar, step, volume, veiled })
  };
}
