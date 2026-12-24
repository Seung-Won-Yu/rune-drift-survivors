import { reduceMotion } from './preferences.js';
import { drawBurst } from './burst-art.js';
import { SIGNATURES } from './signature.js';
import { impactPose, companionActionPose, hurtFeedback, companionFacing, combatKick, contactKick } from './impact.js';
import { sporeRule } from './enemies.js';
import { enemyMotion } from './motion.js';
import { drawEnemyGround, drawEnemyWarnings, drawOpening } from './enemy-render.js';
import { openLeft } from './openings.js';
import { ENCOUNTERS } from './encounters.js';
import { orbitPositions } from './game.js';
import { BOSS } from './boss.js';
import { recoveryTimeLeft, RECOVERY } from './field.js';
import { evolutionFeedback, evolutionFrame } from './evolution-feedback.js';
import { entranceFrame, tremble, drawRoar, drawEntrance } from './sovereign-entrance.js';
import { drawWays } from './wayfinding.js';
import { drawWeaponMotif } from './weapon-motifs.js';
import { drawFootfall, drawMaterialHit, drawChampionCrest } from './combat-ink.js';
import { companionFrame, creatureFrame, remnantFrame, bossFrame, bossRemnantFrame } from './actor-animation.js';
import { drawBossThorn, drawBossRelease } from './boss-ink.js';
import { createActorPainter, ACTOR_ART } from './actor-art.js';
import { drawSlash, drawProjectile, drawOrbitWake, drawSlamImpact, drawEmberBurst, drawLaunch, drawRuneTouch, drawFinish, actionEffectFrame } from './combat-vfx.js';
import { createForestLight, nightSky } from './forest-light.js';
import { sceneryIn, cutScenery, drawScenery, lampOf, noise } from './forest-props.js';
import { createGems, drawPickup } from './gem-art.js';
import { createShelf } from './shelf.js';
import { drawKillSparks } from './kill-art.js';
const BATTLE_ART = {
  ground: 'forest-ground-v1', props: 'forest-props-v1', mushroom: 'mushroom-v1', hound: 'hound-motion-v1', giant: 'giant-motion-v1',
  ash: 'hero-ash-motion-v1', ember: 'hero-ember-motion-v1', grove: 'hero-grove-motion-v1', boss: 'ash-sovereign-motion-v1'
};
const FIELD = ['ground', 'props', 'mushroom', 'hound', 'giant'];
// A run opens with the forest, its common creatures and one companion. The other
// companions and the sovereign, who comes four minutes in, follow behind it.
export function createArt(base, onArrive = () => {}) {
  const motion = {}, art = { motion, actor: createActorPainter(motion) }, coming = new Map(), here = new Set();
  const fetchImage = (key, retry = true) => new Promise((resolve, reject) => {
    const image = new Image();
    // Unpacked away from the fight, so its first drawing costs nothing extra.
    image.onload = () => image.decode().catch(() => {}).then(() => resolve(image));
    // One dropped request on a weak connection should not end the visit.
    image.onerror = () => retry ? fetchImage(key, false).then(resolve, reject) : reject(new Error(`${BATTLE_ART[key]} 이미지를 불러오지 못했어요.`));
    image.src = `${base}art/survivor/${BATTLE_ART[key]}.webp`;
  });
  async function fetchArt(key) {
    const image = await fetchImage(key);
    if (ACTOR_ART[key]) { motion[key] = image; await art.actor.prepare(key); }
    else art[key] = image;
    here.add(key); onArrive(key);
  }
  function bring(key) {
    if (!coming.has(key)) coming.set(key, fetchArt(key).catch(error => { coming.delete(key); throw error; }));
    return coming.get(key);
  }
  const needs = hero => [...FIELD, hero];
  return Object.assign(art, {
    open: hero => Promise.all(needs(hero).map(bring)),
    has: hero => needs(hero).every(key => here.has(key)),
    share: hero => needs(hero).filter(key => here.has(key)).length / needs(hero).length,
    // One at a time, so nothing competes with the companion the player picks.
    // One that fails does not keep the others waiting; asking again retries it.
    async rest() {
      let lost = null;
      for (const key of Object.keys(BATTLE_ART)) await bring(key).catch(error => { lost = error; });
      if (lost) throw lost;
      return art;
    }
  });
}
const GROUND_UNITS = 512;
// The painting does not quite meet itself. Dissolve a strip of each far edge
// over the near one, so no straight joins run across the forest floor.
function bakeGround(image, tile) {
  const size = tile.width, join = Math.round(size / 12), whole = size + join;
  const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const strip = (from, w, h, sx, sy, dx, dy) => {
    const cut = sheet(w, h), ink = cut.getContext('2d'), fade = ink.createLinearGradient(0, 0, dx, dy);
    ink.drawImage(from, sx, sy, w, h, 0, 0, w, h);
    fade.addColorStop(0, '#000'); fade.addColorStop(1, '#0000');
    ink.globalCompositeOperation = 'destination-in'; ink.fillStyle = fade; ink.fillRect(0, 0, w, h);
    return cut;
  };
  const full = sheet(whole, whole), paint = full.getContext('2d'); paint.imageSmoothingQuality = 'high';
  paint.drawImage(image, 0, 0, whole, whole);
  paint.drawImage(strip(full, join, whole, size, 0, join, 0), 0, 0);
  const ink = tile.getContext('2d');
  ink.drawImage(full, 0, 0);
  ink.drawImage(strip(full, size, join, 0, size, 0, join), 0, 0);
}
const FONT = '"Ash Interface", "Ash Interface Extra", system-ui, sans-serif';
// Four walking poses for the mushroom, the only creature without a motion atlas.
function createMushroom(image, stamp) {
  const frames = new Map(), cell = image.naturalWidth / 4;
  for (const size of [64, 64 * 1.45]) for (let col = 0; col < 4; col++) for (const flash of [false, true]) {
    const frame = document.createElement('canvas'); frame.width = frame.height = Math.ceil(size * 3);
    const ink = frame.getContext('2d'); ink.imageSmoothingQuality = 'high';
    if (flash) ink.filter = 'brightness(1.5)';
    ink.drawImage(image, col * cell, 0, cell, image.naturalHeight, 0, 0, frame.width, frame.height);
    if (flash) { ink.filter = 'none'; ink.globalCompositeOperation = 'source-atop'; ink.fillStyle = '#fff3dc99'; ink.fillRect(0, 0, frame.width, frame.height); }
    frames.set(`${size > 64}:${col}:${flash}`, frame);
  }
  return (ctx, col, x, y, size, { flip = false, flash = false, pose = {} } = {}) => {
    ctx.save();
    ctx.translate(x + (pose.x || 0), y + (pose.y || 0));
    ctx.scale(flip ? -1 : 1, 1); ctx.rotate(pose.tilt || 0); ctx.scale(pose.sx || 1, pose.sy || 1);
    stamp(ctx, frames.get(`${size > 64}:${col}:${flash}`), -size * .48, -size * .89, size, size);
    ctx.restore();
  };
}
export function createRenderer(canvas, art, preferences = {motion: 'system', damageNumbers: true}) {
  const ctx = canvas.getContext('2d', {
    alpha: false
  });
  let width = 0,
    height = 0,
    dpr = 1,
    scale = 1;
  const shelf = createShelf(), { stamp } = shelf;
  // Should the sovereign arrive before its painting does, a towering giant stands in.
  const actor = (ctx, key, index, x, y, options) => art.motion[key] || key !== 'boss' ? art.actor(ctx, key, index, x, y, { ...options, stamp })
    : art.actor(ctx, 'giant', 0, x, y, { ...options, factor: 2 * (options?.factor ?? 1), stamp });
  const mushroom = createMushroom(art.mushroom, stamp), props = cutScenery(art.props);
  const light = createForestLight(), gems = createGems(stamp);
  const groundTile = document.createElement('canvas');
  let evolution = null, sovereignAt = null, pattern = null, detail = 3, slow = 0, seen = 0, lastFrame = 0;
  const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = {get matches() { return reduceMotion(preferences, systemMotion.matches); }};
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    dpr = Math.min(devicePixelRatio || 1, detail);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    scale = Math.min(1.5, Math.max(.74, Math.min(width / 800, height / 680)));
    shelf.fit(scale * dpr);
    // Bake the painted floor at exactly one source pixel per screen pixel, so it
    // is never shrunk to a thumbnail first and enlarged again on dense screens.
    // Where the painting runs out it repeats a little sooner; it is not enlarged.
    const size = Math.max(256, Math.min(art.ground.naturalWidth, Math.round(GROUND_UNITS * scale * dpr)));
    if (groundTile.width !== size || !pattern) {
      groundTile.width = groundTile.height = size;
      bakeGround(art.ground, groundTile);
      pattern = ctx.createPattern(groundTile, 'repeat');
    }
  }
  // Start at the screen's own density. Only a device that keeps missing frames
  // falls back, and never below the former limit of two.
  function watchPace(now) {
    const gap = now - lastFrame; lastFrame = now;
    if (dpr <= 2 || !(gap > 0) || gap > 250) return;
    seen++; if (gap > 26) slow++;
    if (seen < 120) return;
    if (slow > 60) { detail = 2; resize(); }
    seen = slow = 0;
  }
  const dangerEdge = document.createElement('canvas'); dangerEdge.width = dangerEdge.height = 128;
  {
    const ink = dangerEdge.getContext('2d'), rim = ink.createRadialGradient(64, 64, 54, 64, 64, 90);
    rim.addColorStop(0, '#b8282800'); rim.addColorStop(.5, '#c02c2a40'); rim.addColorStop(1, '#d23a34'); ink.fillStyle = rim; ink.fillRect(0, 0, 128, 128);
  }
  // A few pale motes drift over the dark. They are warm and tiny, never the
  // cyan of experience or the red of a threat.
  function drawFireflies(game, left, top, w, h) {
    const cell = 210;
    for (let gx = Math.floor(left / cell); gx <= (left + w) / cell; gx++) for (let gy = Math.floor(top / cell); gy <= (top + h) / cell; gy++) {
      const n = noise(gx + 7, gy - 3); if (n < .42) continue;
      const t = game.time * (.25 + n * .3) + n * 40, beat = Math.max(0, Math.sin(t * 2.2));
      if (beat < .05) continue;
      const x = (gx + noise(gy, gx)) * cell + Math.sin(t) * 34, y = (gy + n) * cell + Math.cos(t * .8) * 22 - 30;
      light.halo(ctx, x, y, 11, beat * .5); ctx.globalAlpha = beat * .9; ctx.fillStyle = '#ffeeb0'; ctx.fillRect(x - .8, y - .8, 1.6, 1.6);
    }
  }
  function shadow(x, y, rx, ry) {
    shelf.mark(ctx, `shadow ${rx} ${ry}`, x, y, rx * 2, ry * 2, ink => {
      ink.fillStyle = '#06171070'; ink.beginPath(); ink.ellipse(0, 0, rx, ry, 0, 0, 7); ink.fill();
    });
  }
  // Labels keep a readable size when a phone shows the world smaller.
  const lettering = (size, least = 12) => `700 ${Math.max(size, least / scale)}px ${FONT}`;
  function label(text, x, y, color, size = 13, least = 12, edge = '#0b151bee') {
    ctx.font = lettering(size, least); ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ctx.strokeStyle = edge; ctx.lineWidth = Math.max(3.5, 3 / scale);
    ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
  }
  function drawPlayer(game, hurt) {
    const p = game.player;
    const facing = companionFacing(game);
    drawBurst(ctx,game,reduced.matches);
    shadow(p.x, p.y, 20, 7);
    drawFootfall(ctx, game, reduced.matches);
    ctx.strokeStyle = '#b7e5c887';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 1, 19, 8, 0, 0, 7);
    ctx.stroke();
    // Keep the player visible during escape; protection is a steady foot marker.
    if (p.invincible > 0 && game.phase !== 'ended') {
      ctx.strokeStyle = '#ffe5bd'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, 23, 10, 0, 0, Math.PI * 2); ctx.stroke();
    }
    const recoil = hurt?.pose ?? {};
    const pose = p.hurt > 0 ? { x: (recoil.x ?? 0) * .45, y: (recoil.y ?? 0) * .45 } : companionActionPose(game, reduced.matches);
    actor(ctx, game.characterId, companionFrame(game, reduced.matches), p.x, p.y, { flip: facing < 0, flash: p.hurt > .16, pose });
    ctx.globalAlpha = 1;
  }
  // Everything that gives light, in the same camera as the world.
  function gatherLight(game, sky, scenery, camera, view) {
    const p = game.player, near = (o, reach) => Math.abs(o.x - p.x) < view.w / 2 + reach && Math.abs(o.y - p.y) < view.h / 2 + reach;
    const flicker = (id, depth) => reduced.matches ? 1 : 1 - depth + depth * Math.sin(game.time * 5.3 + id) * Math.sin(game.time * 3.1 + id * 2);
    light.begin(width, height, sky);
    light.camera(...camera);
    light.add('lantern', p.x, p.y - 20, 360, .72 * flicker(0, .025));
    for (const prop of scenery) {
      const lamp = lampOf(prop);
      if (lamp) light.add('lantern', lamp.x, lamp.y + 24, 210, .78 * flicker(prop.x, .07));
    }
    for (const gem of game.gems) if (near(gem, 30)) light.add('loot', gem.x, gem.y, gem.value >= 8 ? 54 : 34, .85);
    for (const s of game.supplies) light.add('fire', s.x, s.y, 120, .7);
    for (const e of game.encounters) if (['available', 'active'].includes(e.state) && near(e, 200)) light.add(e.kind === 'altar' ? 'moss' : 'blood', e.x, e.y - 16, 190, .75);
    // Damage areas warm the floor beneath actors; their edges are drawn later.
    for (const s of game.spores) light.add('moss', s.x, s.y, sporeRule(s).radius * 1.35, .4);
    let glows = 0; // A felled pack can leave dozens open; a dozen of them light the ground.
    for (const e of game.enemies) {
      if (e.wisp) light.add('lantern', e.x, e.y - 26, 170, .95 * flicker(e.id, .12));
      else if (glows < 12 && near(e, 60) && openLeft(e, game.time) > 0 && ++glows) light.add('lantern', e.x, e.y - 18, e.boss ? 190 : 105, .8);
      if (e.boss) light.add('blood', e.x, e.y - 40, 270, .9 * flicker(1, .06));
      else if (e.elite) light.add('fire', e.x, e.y - 20, 130, .5);
      else if (e.burn?.until > game.time && near(e, 60)) light.add('fire', e.x, e.y - 20, 70, .55);
      if (e.slam && !e.slam.hit) light.add('blood', e.slam.x, e.slam.y, (e.slam.radius ?? 80) * 1.4, .55);
    }
    for (const s of game.shots) if (near(s, 90)) light.add(s.kind === 'crescent' ? 'blade' : s.kind === 'rune-burst' ? 'rune' : 'fire', s.x, s.y, s.charged || s.blast ? 120 : 84, .8);
    for (const t of game.thorns) light.add('blood', t.x, t.y, 70, .7);
    for (const r of game.remnants) if (near(r, 90)) light.add(r.boss ? 'blood' : 'fire', r.x, r.y - 16, r.boss ? 330 : 86, .8 * Math.max(0, 1 - r.age / r.life));
    light.apply(ctx, dpr);
  }
  function render(game, now = 0) {
    watchPace(now);
    if (width !== canvas.clientWidth || height !== canvas.clientHeight) resize();
    const p = game.player;
    const hurt = hurtFeedback(game, reduced.matches);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    ctx.save();
    const crowdKick = combatKick(game, reduced.matches), bladeKick = contactKick(game, reduced.matches);
    const sovereign = game.enemies.find(e => e.boss && e.hp > 0);
    if (!sovereign) sovereignAt = null;
    else if (sovereign.entrance > 0) sovereignAt ??= game.time;
    const entrance = entranceFrame(sovereignAt, game.time, reduced.matches), roar = tremble(entrance);
    // The world lands on whole screen pixels, so the painted floor is copied
    // rather than resampled and nothing shimmers while the camera follows.
    // The companion's own spot is a whole pixel too, or it would tremble in place.
    const settle = (place, centre) => Math.round(place * dpr) - Math.round(centre * scale * dpr);
    const originX = settle(width / 2 + crowdKick.x + bladeKick.x + roar.x, p.x), originY = settle(height * .53 + crowdKick.y + bladeKick.y + roar.y, p.y);
    const camera = [originX / dpr + p.x * scale, originY / dpr + p.y * scale, scale, p.x, p.y];
    ctx.setTransform(1, 0, 0, 1, originX, originY);
    ctx.imageSmoothingEnabled = false; ctx.fillStyle = pattern;
    ctx.fillRect(-originX, -originY, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(camera[0], camera[1]);
    ctx.scale(scale, scale);
    ctx.translate(-p.x, -p.y);
    const viewW = width / scale,
      viewH = height / scale,
      left = p.x - viewW / 2,
      top = p.y - viewH * .53;
    const crowded = game.enemies.filter(e => (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < 240 ** 2).length >= 12;
    // A cleared crowd must not reveal a wall of numbers from the same hit.
    const pendingDamage = game.effects.filter(e => e.kind === 'damage');
    const damageLabels = crowded || pendingDamage.length > 8 ? new Set(pendingDamage
      .sort((a, b) => (a.x - p.x) ** 2 + (a.y - p.y) ** 2 - ((b.x - p.x) ** 2 + (b.y - p.y) ** 2)).slice(0, 8)) : null;
    const visible = (o, x = 120, y = 150) => Math.abs(o.x - p.x) <= viewW / 2 + x && Math.abs(o.y - p.y) <= viewH / 2 + y;
    const scenery = sceneryIn(left, top, left + viewW, top + viewH);
    for (const prop of scenery) drawScenery(ctx, props, prop, stamp);
    drawEnemyGround(ctx, game);
    for (const gem of game.gems) if (visible(gem, 20, 40)) gems.draw(ctx, gem, reduced.matches);
    for (const event of game.encounters) {
      if (!['available', 'active'].includes(event.state)) continue;
      const meta = ENCOUNTERS[event.kind];
      if (Math.abs(event.x-p.x) > viewW/2+120 || Math.abs(event.y-p.y) > viewH/2+120) continue;
      ctx.save(); ctx.translate(event.x, event.y);
      ctx.strokeStyle = meta.color; ctx.lineWidth = 2;
      ctx.fillStyle = event.kind === 'altar' ? '#8bd7b412' : '#d79cc51a';
      ctx.setLineDash([3, 9]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, meta.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      if (event.state === 'active') { ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, meta.radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, event.progress / meta.duration)); ctx.stroke(); }
      if (event.kind === 'altar') {
        drawScenery(ctx, props, { kind: 'pillar', x: -52, y: 10, flip: false }, stamp); drawScenery(ctx, props, { kind: 'pillar', x: 52, y: 10, flip: true }, stamp);
        drawScenery(ctx, props, { kind: 'slab', x: 0, y: 12, flip: false }, stamp);
      } else {
        // A bound chest: curved lid, iron bands and light leaking from the seam.
        shadow(0, 6, 36, 12);
        ctx.lineJoin = 'round'; ctx.strokeStyle = '#17101c'; ctx.lineWidth = 4;
        ctx.fillStyle = '#5b3a34'; ctx.beginPath(); ctx.rect(-28, -20, 56, 24); ctx.stroke(); ctx.fill();
        ctx.fillStyle = '#74493c'; ctx.beginPath(); ctx.moveTo(-30, -20); ctx.quadraticCurveTo(-29, -44, 0, -45); ctx.quadraticCurveTo(29, -44, 30, -20); ctx.closePath(); ctx.stroke(); ctx.fill();
        ctx.fillStyle = '#8f7a63'; for (const x of [-20, 14]) { ctx.fillRect(x, -41, 6, 21); ctx.fillRect(x, -18, 6, 22); }
        ctx.fillStyle = '#f3b6ff'; ctx.fillRect(-29, -21, 58, 3);
        ctx.fillStyle = '#e8c274'; ctx.beginPath(); ctx.arc(0, -17, 6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#2b1a28'; ctx.fillRect(-1, -19, 2, 5);
      }
      ctx.restore();
    }
    for (const supply of game.supplies) {
      shadow(supply.x, supply.y + 3, 17, 6);
      ctx.save();
      ctx.translate(supply.x, supply.y - 12);
      ctx.strokeStyle = '#f5d69b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 12, 22, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#e4a26e';
      ctx.strokeStyle = '#423429';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-5, 0, 9, 0, Math.PI * 2);
      ctx.arc(5, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#a8d29a';
      ctx.beginPath();
      ctx.ellipse(4, -12, 9, 4, -.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff0c9';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.moveTo(0, -4);
      ctx.lineTo(0, 4);
      ctx.stroke();
      ctx.restore();
    }
    for (const remnant of game.remnants) {
      const age = remnant.boss && game.outcome === 'victory' ? game.endAge ?? 0 : remnant.age;
      const progress = Math.min(1, age / remnant.life);
      if (remnant.boss) {
        ctx.globalAlpha = Math.min(1, (1 - progress) * 3) * .85;
        actor(ctx, 'boss', bossRemnantFrame({ ...remnant, age }, reduced.matches), remnant.x, remnant.y,
          { flip: remnant.flip, factor: remnant.size / BOSS.size });
        ctx.globalAlpha = 1; continue;
      }
      // One bright frame at the killing blow, then a throw along its direction.
      const flash = remnant.age < .05, slide = reduced.matches || remnant.angle === undefined ? 0 : 1 - (1 - progress) ** 2;
      const x = slide * Math.cos(remnant.angle ?? 0) * 30, y = slide * Math.sin(remnant.angle ?? 0) * 18;
      if (remnant.type === 1 || remnant.type === 2) {
        ctx.globalAlpha = Math.min(1, (1 - progress) * 3) * .9;
        actor(ctx, remnant.type === 1 ? 'hound' : 'giant', remnantFrame(remnant, reduced.matches), remnant.x, remnant.y,
          { flip: remnant.flip, flash, factor: remnant.size / (remnant.type === 1 ? 72 : 86), pose: { x, y } });
      } else {
        ctx.globalAlpha = 1 - progress ** 2;
        mushroom(ctx, 2, remnant.x, remnant.y, remnant.size, { flip: remnant.flip, flash, pose: {
          x: x * 1.2, y: y * 1.2 - (reduced.matches ? 0 : Math.sin(progress * Math.PI) * 12),
          sy: reduced.matches ? 1 : 1 - progress * .45, sx: reduced.matches ? 1 : 1 + progress * .2, tilt: reduced.matches ? 0 : progress * .4 * (remnant.flip ? -1 : 1)
        } });
      }
      ctx.globalAlpha = 1;
    }
    const actors = game.enemies.filter(a => visible(a)).sort((a, b) => a.y - b.y);
    const distance = a => (a.x - p.x) ** 2 + (a.y - p.y) ** 2;
    // Ordinary arrivals step out of the dark instead of appearing on the spot.
    const arrival = a => a.bornAt === undefined || reduced.matches ? 1 : Math.min(1, Math.max(0, (game.time - a.bornAt) / .55));
    for (const a of actors) {
      const distanceSq = distance(a);
      ctx.globalAlpha = arrival(a);
      shadow(a.x, a.y + 2, a.radius * 1.15, a.radius * .43);
      if (a.slowUntil > game.time) shelf.mark(ctx, `frost ${a.radius}`, a.x, a.y + 2, a.radius * 2 + 14, 18, ink => {
        ink.strokeStyle = '#afdfff'; ink.lineWidth = 2; ink.setLineDash([3, 5]); ink.beginPath(); ink.ellipse(0, 0, a.radius + 6, 8, 0, 0, 7); ink.stroke();
      });
      if (a.boss) {
        const pattern = a.pattern;
        ctx.strokeStyle = a.enraged ? '#ed8979' : '#e9bd78aa';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(a.x, a.y, a.radius + 9, 19, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = a.entrance > 0 ? .45 + .55 * (1 - a.entrance / BOSS.entrance) : 1;
        actor(ctx, 'boss', bossFrame(a, game.time, reduced.matches), a.x, a.y,
          { flip: pattern ? Math.cos(pattern.angle) < 0 : a.x > p.x, flash: a.hit > 0, factor: a.size / BOSS.size });
        ctx.globalAlpha = 1;
        continue;
      }
      const near = distanceSq < (a.radius + 53) ** 2;
      if (a.elite || near) {
        const reach = a.radius + 5;
        shelf.mark(ctx, `ring ${a.elite} ${reach}`, a.x, a.y + 1, reach * 2 + 2, reach * 1.2 + 2, ink => {
          ink.strokeStyle = a.elite ? '#f3b66eaa' : '#ec987888'; ink.lineWidth = a.elite ? 2 : 1.5; ink.setLineDash(a.elite ? [] : [4, 5]);
          ink.beginPath(); ink.ellipse(0, 0, reach, reach * .6, 0, 0, 7); ink.stroke();
        });
      }
      const pose = impactPose(a, game.time, reduced.matches), flash = a.hit > 0;
      if (a.type === 1 || a.type === 2) actor(ctx, a.type === 1 ? 'hound' : 'giant', creatureFrame(a, game.time, reduced.matches), a.x, a.y,
        { flip: a.hunt ? Math.cos(a.hunt.angle) < 0 : a.slam ? a.slam.x < a.x : a.x > p.x, flash,
          factor: a.size / (a.type === 1 ? 72 : 86), pose });
      else mushroom(ctx, reduced.matches ? 0 : Math.floor(game.time * 5 + a.id) % 4, a.x, a.y, a.size, { flip: a.x > p.x, flash, pose: { ...enemyMotion(a, game.time, reduced.matches), ...pose } });
      ctx.globalAlpha = 1;
    }
    const sky = nightSky(game, game.endAge ?? 0);
    gatherLight(game, sky, scenery, camera, { w: viewW, h: viewH });
    // From here on, everything is either a light itself or something the player
    // must read: it stays at full brightness above the night.
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const prop of scenery) { const lamp = lampOf(prop); if (lamp) light.halo(ctx, lamp.x, lamp.y, 58, .62); }
    for (const a of actors) if (a.wisp) light.halo(ctx, a.x, a.y - a.size * .42, 40, .75);
    if (!reduced.matches) drawFireflies(game, left, top, viewW, viewH);
    for (const gem of game.gems) if (visible(gem, 30, 40)) gems.glow(ctx, gem, p, light, reduced.matches);
    const fallen = game.remnants.filter(remnant => remnant.age < .16).length, share = Math.min(1, 3.2 / Math.max(1, fallen));
    for (const remnant of game.remnants) if (visible(remnant)) drawKillSparks(ctx, remnant, light, reduced.matches, !crowded || distance(remnant) < 220 ** 2, share);
    drawPickup(ctx, game, light, reduced.matches);
    ctx.restore(); ctx.globalAlpha = 1;
    for (const a of actors) {
      drawOpening(ctx, a, game.time);
      const distanceSq = distance(a);
      if (a.burn && a.burn.until > game.time) for (const side of crowded && distanceSq > 160 ** 2 ? [0] : [-1, 0, 1]) {
        const lift = reduced.matches ? 0 : Math.sin(game.time * 8 + side) * 3, x = a.x + side * 11, y = a.y - 28, tall = 17 + lift - Math.abs(side) * 5;
        for (const [color, size] of [['#f07a3d', 1], ['#ffd98a', .55]]) {
          ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x - 5 * size, y);
          ctx.quadraticCurveTo(x - 6 * size, y - tall * .5 * size, x, y - tall * size); ctx.quadraticCurveTo(x + 6 * size, y - tall * .5 * size, x + 5 * size, y); ctx.fill();
        }
      }
      drawMaterialHit(ctx, a, game.time, reduced.matches, a.boss || !crowded || distanceSq < 160 ** 2);
      if (a.boss) continue;
      const above = a.y - a.size * .69;
      if (a.elite || a.hp < a.maxHp * .9) {
        const bar = a.elite ? 52 : 26, tall = a.elite ? 5 : 3.5;
        ctx.fillStyle = '#0b1319d9'; ctx.fillRect(a.x - bar / 2 - 1, above - 1, bar + 2, tall + 2);
        ctx.fillStyle = a.elite ? '#f0b862' : '#e8937a'; ctx.fillRect(a.x - bar / 2, above, bar * Math.max(0, a.hp / a.maxHp), tall);
      }
      if (a.elite) { drawChampionCrest(ctx, a); label(a.champion ? a.name : '정예', a.x, above - 8, '#ffdf9f', 12, 11); }
    }
    const signs = [];
    for (const event of game.encounters) {
      if (!['available', 'active'].includes(event.state) || !visible(event)) continue;
      const meta = ENCOUNTERS[event.kind], float = reduced.matches ? 0 : Math.sin(game.time * 2) * 4;
      if (event.kind === 'altar') {
        // The seal itself floats above the stones and stays lit from afar.
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; light.halo(ctx, event.x, event.y - 44 + float, 62, .85, true); ctx.restore();
        for (const [color, w, h] of [['#0d3530', 15, 25], ['#8ff0cf', 12, 21], ['#eafff6', 4, 12]]) {
          ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(event.x, event.y - 44 + float - h); ctx.lineTo(event.x + w, event.y - 44 + float);
          ctx.lineTo(event.x, event.y - 44 + float + h); ctx.lineTo(event.x - w, event.y - 44 + float); ctx.fill();
        }
      }
      const y = event.y + meta.radius + 20;
      label(event.state === 'active' ? `${meta.name} · ${Math.ceil(meta.duration - event.progress)}초` : meta.name, event.x, y, meta.color, 14);
      signs.push({ x: event.x, y });
    }
    for (const supply of game.supplies) {
      const remaining = recoveryTimeLeft(supply);
      // Fruit lying where a place already wears its name says its piece above.
      const under = supply.y + 24, taken = signs.some(sign => Math.abs(sign.x - supply.x) < 90 && Math.abs(sign.y - under) < 20);
      label(`+${RECOVERY.amount}${remaining <= 10 ? ` · ${remaining}초` : ''}`, supply.x, taken ? supply.y - 34 : under, '#ffe2ae', 14);
    }
    for (const shot of game.shots) drawProjectile(ctx, shot, reduced.matches, !!game.ranks.comet);
    for (const orb of orbitPositions(game)) {
      drawOrbitWake(ctx, orb, p, reduced.matches, !!game.ranks.lunar, !!game.ranks.horizon);
      ctx.save();
      ctx.translate(orb.x, orb.y - 12);
      ctx.rotate(game.ranks.bulwark ? Math.atan2(orb.y-p.y,orb.x-p.x) : game.time * 2);
      ctx.fillStyle = game.ranks.horizon ? '#badbff' : '#a9eed7';
      ctx.strokeStyle = '#437b6d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (game.ranks.bulwark) {
        ctx.moveTo(7,-11);ctx.lineTo(11,0);ctx.lineTo(7,11);ctx.lineTo(-5,7);ctx.lineTo(-5,-7);
      } else if (game.ranks.horizon) {
        for(let i=0;i<8;i++){ const a=i*Math.PI/4, r=i%2?4:12; if(i)ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);else ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r); }
      } else {
        ctx.moveTo(0, -10);ctx.lineTo(6, 0);ctx.lineTo(0, 10);ctx.lineTo(-6, 0);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (game.ranks.lunar) drawWeaponMotif(ctx, 'lunar', 9);
      ctx.restore();
    }
    for (const effect of game.effects) {
      const e = ['finish', 'rune-touch'].includes(effect.kind) ? actionEffectFrame(effect, game) : effect;
      if (!e) continue;
      if (e.kind === 'ember-launch') continue; // Small release mark sits in front of the hand.
      if (e.kind === 'damage' && (!preferences.damageNumbers || damageLabels && !damageLabels.has(e))) continue;
      const progress = e.age / e.life;
      ctx.globalAlpha = 1 - progress;
      if (e.kind === 'rune-touch') {
        drawRuneTouch(ctx, e, reduced.matches);
      } else if (e.kind === 'finish') {
        drawFinish(ctx, e, reduced.matches);
      } else if (['sword-contact', 'ember-contact', 'orbit-contact'].includes(e.kind)) {
        const reach = (e.finishing ? 34 : 25) * (e.evolved ? 1.2 : 1) * (reduced.matches ? .75 : .65 + progress * .7);
        const tone = e.kind === 'sword-contact' ? '#ffd897' : e.kind === 'ember-contact' ? '#ff9b59' : '#98e9d0';
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.angle);
        ctx.lineCap = 'round';
        ctx.strokeStyle = tone;
        ctx.lineWidth = 3 * (1 - progress) + 1;
        if (e.kind === 'sword-contact') {
          // A sharp contact star at the victim, separate from the attack arc.
          ctx.fillStyle = tone;
          ctx.beginPath();
          ctx.moveTo(-reach, -reach * .65); ctx.lineTo(0, -3);
          ctx.lineTo(reach, reach * .65); ctx.lineTo(3, 1);
          ctx.lineTo(reach * .55, -reach); ctx.lineTo(0, -2);
          ctx.lineTo(-reach * .55, reach); ctx.lineTo(-3, 1);
          ctx.closePath(); ctx.fill();
        } else {
          ctx.beginPath();
          if (e.kind === 'ember-contact') ctx.arc(0, 0, reach * .6, 0, Math.PI * 2);
          else { ctx.moveTo(-reach, 0); ctx.lineTo(0, -reach * .65); ctx.lineTo(reach, 0); ctx.lineTo(0, reach * .65); ctx.closePath(); }
          ctx.stroke();
        }
        if (e.evolved) {
          ctx.strokeStyle = '#fff7da';
          ctx.lineWidth = 2 * (1 - progress) + 1;
          ctx.beginPath();
          if (e.kind === 'sword-contact') {
            for (const side of [-1, 1]) { ctx.moveTo(-reach * .7, side * 7); ctx.lineTo(reach * 1.1, side * 7); }
          } else if (e.kind === 'ember-contact') {
            for (let i = 0; i < 3; i++) {
              const angle = i * Math.PI * 2 / 3;
              ctx.moveTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
              ctx.arc(0, 0, reach, angle, angle + 1.1);
            }
          } else {
            ctx.moveTo(-reach * .6, 0); ctx.lineTo(0, -reach * .35); ctx.lineTo(reach * .6, 0); ctx.lineTo(0, reach * .35); ctx.closePath();
          }
          ctx.stroke();
        }
        ctx.fillStyle = '#fff4d8';
        ctx.beginPath(); ctx.arc(0, 0, Math.max(1, (e.finishing ? 6 : 4) * (1 - progress)), 0, Math.PI * 2); ctx.fill();
        if (!reduced.matches) {
          for (let i = 0; i < 4; i++) {
            const a = (i - 1.5) * .65;
            ctx.strokeStyle = i % 2 ? tone : '#fff0c9';
            ctx.lineWidth = 2 * (1 - progress);
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * reach, Math.sin(a) * reach);
            ctx.lineTo(Math.cos(a) * (reach + 8 * (1 - progress)), Math.sin(a) * (reach + 8 * (1 - progress)));
            ctx.stroke();
          }
        }
        ctx.restore();
      } else if (e.kind === 'slash') {
        drawSlash(ctx, e, reduced.matches);
      } else if (e.kind === 'fire-link') {
        // A fixed connection identifies the actual transfer; no new particles.
        ctx.strokeStyle='#ffb56f';ctx.lineWidth=3*(1-progress)+1;ctx.beginPath();
        ctx.moveTo(e.x,e.y);ctx.quadraticCurveTo((e.x+e.toX)/2,(e.y+e.toY)/2-14,e.toX,e.toY);ctx.stroke();
        ctx.fillStyle='#ffe0a4';ctx.beginPath();ctx.arc(e.toX,e.toY,4,0,Math.PI*2);ctx.fill();
      } else if (['focused-impact','guard-impact','star-impact'].includes(e.kind)) {
        ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.angle);
        const reach=reduced.matches?18:12+progress*18;
        ctx.strokeStyle=e.kind==='focused-impact'?'#ffddbd':e.kind==='guard-impact'?'#aee9c4':'#c6e4ff';ctx.lineWidth=3*(1-progress)+1;
        ctx.beginPath();
        if(e.kind==='guard-impact') {ctx.arc(-10,0,reach,-1.15,1.15);ctx.moveTo(0,-9);ctx.lineTo(10,0);ctx.lineTo(0,9);}
        else {for(let i=0;i<4;i++){const a=i*Math.PI/2;ctx.moveTo(Math.cos(a)*4,Math.sin(a)*4);ctx.lineTo(Math.cos(a)*reach*(i%2? .65:1),Math.sin(a)*reach*(i%2?.65:1));}}
        ctx.stroke();ctx.restore();
      } else if (e.kind === 'slam') {
        drawSlamImpact(ctx, e, reduced.matches);
      } else if (e.kind === 'boss-cast') {
        drawBossRelease(ctx, e, reduced.matches);
      } else if (e.kind === 'ember-burst') {
        drawEmberBurst(ctx, e, reduced.matches, !!game.ranks.comet);
      } else if (e.kind === 'lunar-pulse') {
        ctx.save();ctx.translate(e.x,e.y-12);
        const radius=e.range*(reduced.matches ? .85 : .35+progress*.75);
        for(let i=0;i<8;i++) {
          ctx.save();ctx.rotate(i*Math.PI/4+(reduced.matches?0:progress*.32));
          ctx.fillStyle=i%2?'#bff8eb':'#79cbbf';ctx.strokeStyle='#edfff1';ctx.lineWidth=2;
          ctx.beginPath();ctx.moveTo(radius-28,-5);ctx.quadraticCurveTo(radius+5,-19,radius+14,0);ctx.quadraticCurveTo(radius-4,12,radius-28,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
        }
        ctx.restore();
      } else if (e.kind === 'briar-pulse') {
        ctx.strokeStyle = '#edb7d9';
        ctx.lineWidth = 5 * (1 - progress) + 1;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.range * (.6 + progress * .4), 0, Math.PI * 2);
        ctx.stroke();
      } else if (['damage', 'interrupt', 'lure'].includes(e.kind)) {
        // Bigger blows print bigger, land with a short pop and drift apart.
        const weight = e.kind === 'interrupt' ? 3 : e.kind === 'lure' ? 8 : Math.min(9, Math.sqrt(Math.max(0, Number(e.text) || 0)) * .7) + (e.open ? 3 : 0);
        const pop = reduced.matches ? 1 : 1 + .45 * Math.max(0, 1 - e.age / .11);
        ctx.globalAlpha = Math.min(1, (1 - progress) * 2.4);
        label(e.text, e.x + (reduced.matches ? 0 : (noise(e.x, e.y) - .5) * 26 * progress), e.y - (1 - (1 - progress) ** 2) * 26, e.tone, (13 + weight) * pop, 12 + weight * .5);
      } else if (e.kind === 'pop') {
        for (let i = 0; i < 5; i++) {
          const a = i * Math.PI * 2 / 5 + .4;
          ctx.fillStyle = e.tone;
          ctx.fillRect(e.x + Math.cos(a) * progress * 25, e.y - 10 + Math.sin(a) * progress * 25, 3 * (1 - progress) + 1, 3 * (1 - progress) + 1);
        }
      }
    }
    ctx.globalAlpha = 1;
    if (game.eliteFinish) {
      const finish = game.eliteFinish;
      const progress = Math.min(1, (game.time - finish.at) / finish.life);
      const reach = reduced.matches ? 34 : 24 + 32 * (1 - (1 - progress) ** 3);
      ctx.save(); ctx.translate(finish.x, finish.y);
      ctx.globalAlpha = 1 - progress;
      ctx.fillStyle = '#f9ce83';
      // Broken rays read as a defeated shield, not another circular danger zone.
      for (let i = 0; i < 4; i++) {
        ctx.save(); ctx.rotate(Math.PI / 4 + i * Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(reach * .5, -4); ctx.lineTo(reach, 0); ctx.lineTo(reach * .5, 4); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      label('정예 격파', 0, finish.labelY - finish.y, '#ffe6b5', 18, 15);
      ctx.restore();
    }
    const celebration = evolutionFrame(evolution, game.time, reduced.matches);
    if (celebration) {
      ctx.save(); ctx.translate(p.x, p.y - 30); ctx.globalAlpha = celebration.alpha;
      ctx.fillStyle = celebration.color; ctx.strokeStyle = '#16291e'; ctx.lineWidth = 2;
      for (let i = 0; i < celebration.shards; i++) {
        ctx.save(); ctx.rotate(i * Math.PI / 4 + Math.PI / 8);
        const r = celebration.reach, length = 9 * (1 - celebration.progress) + 3;
        ctx.beginPath(); ctx.moveTo(r - length, 0); ctx.lineTo(r, -3); ctx.lineTo(r + length, 0); ctx.lineTo(r, 3); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
      }
      // A small banner above the actor, not a full-screen flash or danger circle.
      ctx.font = lettering(15, 13); ctx.textAlign = 'center';
      const title = `${celebration.name} · 진화`, labelWidth = ctx.measureText(title).width + 28;
      ctx.fillStyle = '#192a21ee'; ctx.fillRect(-labelWidth / 2, -87, labelWidth, 25);
      ctx.strokeStyle = celebration.color; ctx.lineWidth = 1; ctx.strokeRect(-labelWidth / 2, -87, labelWidth, 25);
      ctx.fillStyle = '#f8e5be'; ctx.fillText(title, 0, -69); ctx.restore();
    }
    // Six small marks communicate readiness independently of color, behind the actor.
    const ability = game.signature, abilityMeta = SIGNATURES[game.characterId];
    if (game.phase !== 'ready') {
      ctx.save(); ctx.translate(p.x, p.y);
      const filled = Math.floor(ability.charge * 6 + 1e-8);
      for (let i = 0; i < 6; i++) {
        const x = (i - 2.5) * 7;
        ctx.fillStyle = i < filled ? abilityMeta.color : '#10271ed9';
        ctx.strokeStyle = '#e3ce9970'; ctx.lineWidth = 1;
        ctx.fillRect(x - 2, 15, 4, 3); ctx.strokeRect(x - 2, 15, 4, 3);
      }
      if (ability.guard > 0 && game.time < ability.guardUntil) {
        ctx.strokeStyle = game.time - ability.blockedAt < .2 ? '#f0ffe9' : '#a1e4ce';
        ctx.lineWidth = game.time - ability.blockedAt < .2 ? 4 : 2;
        ctx.beginPath(); ctx.moveTo(0,-83); ctx.lineTo(34,-62);ctx.lineTo(31,-14);ctx.lineTo(0,7);ctx.lineTo(-31,-14);ctx.lineTo(-34,-62);ctx.closePath();ctx.stroke();
      }
      const activated = game.time - ability.activatedAt;
      if (activated >= 0 && activated < .7) {
        ctx.globalAlpha = 1 - activated / .7;
        label(game.characterId === 'ash' ? '결의 검격' : game.characterId === 'ember' ? '강화 불씨' : '보호막 +20',
          0, -96 - (reduced.matches ? 0 : activated * 12), abilityMeta.color, 15, 13);
      }
      ctx.restore();
    }
    // The companion is drawn once, above friendly effects and front-row enemies.
    drawPlayer(game, hurt);
    for (const e of game.effects) if (e.kind === 'ember-launch') {
      const frame = actionEffectFrame(e, game);
      if (frame) drawLaunch(ctx, frame, reduced.matches);
    }
    if (hurt?.fade > 0) {
      // Broken contact marks point toward the actual source, never a new hazard circle.
      ctx.save(); ctx.translate(p.x, p.y - 27);
      ctx.globalAlpha = hurt.fade;
      ctx.strokeStyle = '#ffd4bb'; ctx.lineWidth = 3;
      ctx.fillStyle = '#ed795f';
      const angles = hurt.angle === null ? [-Math.PI / 2, 0, Math.PI / 2, Math.PI] : [hurt.angle - .3, hurt.angle, hurt.angle + .3];
      const reach = reduced.matches ? 36 : 31 + 12 * (1 - hurt.fade);
      for (const angle of angles) {
        ctx.save(); ctx.rotate(angle); ctx.beginPath();
        ctx.moveTo(reach - 8, 0); ctx.lineTo(reach + 6, -4); ctx.lineTo(reach + 4, 4); ctx.closePath();
        ctx.stroke(); ctx.fill(); ctx.restore();
      }
      ctx.restore();
    }
    drawEnemyWarnings(ctx, game, reduced.matches);
    // Enemy thorns stay above decorative player effects at their live positions.
    for (const thorn of game.thorns) drawBossThorn(ctx, thorn, reduced.matches);
    drawRoar(ctx, entrance, sovereign, reduced.matches);
    if (game.recoveryFlash) {
      const flash = game.recoveryFlash,
        progress = flash.age / .8;
      ctx.globalAlpha = 1 - progress;
      ctx.strokeStyle = '#c2e6a6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 24 + progress * 18, 12 + progress * 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      label(`+${Math.round(flash.amount)}`, p.x, p.y - 92 - progress * 20, '#d9f4be', 18, 15);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    drawEntrance(ctx, entrance, { width, height }, FONT);
    if (game.phase === 'playing') drawWays(ctx, game, { width, height, scale }, FONT, reduced.matches);
    if (p.hp / p.maxHp < .3 && game.phase === 'playing') {
      // Danger closes in from the edges; the middle stays clear to steer by.
      ctx.globalAlpha = reduced.matches ? .6 : .5 + .15 * Math.sin(game.time * 5);
      ctx.drawImage(dangerEdge, 0, 0, width, height); ctx.globalAlpha = 1;
    }
    return {
      scale,
      width,
      height
    };
  }
  resize();
  return {
    render,
    resize,
    celebrateEvolution(key, time) { evolution = evolutionFeedback(key, time); return !!evolution; },
    clearCelebration() { evolution = null; },
    celebration(time) { return evolutionFrame(evolution, time, reduced.matches); }
  };
}
