// Boss patterns use world-space geometry shared by combat and rendering.
export const BOSS = {
  arrival: 240,
  hp: 3200,
  radius: 34,
  size: 174,
  speed: 44,
  approachRange: 90,
  entrance: 1.4,
  windup: 1,
  recovery: 1.1,
  cooldown: 2.4,
  chargeLength: 270,
  chargeOvershoot: 72,
  chargeWidth: 64,
  chargeDuration: .65,
  chargeDamage: 28,
  thornDamage: 16,
  thornSpeed: 150,
  thornRadius: 8,
  maxThorns: 96,
  quakeRadius: 62,
  quakeDamage: 18,
  quakeStep: .32,
  quakeSpan: .64
};
export const bossChargeLength = pattern => pattern?.length ?? BOSS.chargeLength;
// When the last blow of an attack has landed, and the sovereign starts to rest.
export const strikeEnd = pattern => BOSS.windup + ({ charge: BOSS.chargeDuration, quake: BOSS.quakeSpan }[pattern.kind] ?? 0);
export function bossAttackLabel(boss, thornsActive = false) {
  if (!boss) return '';
  if (boss.entrance > 0) return '재의 군주가 깨어나요';
  // Recovery of the caster does not make its travelling projectiles safe.
  if ((!boss.pattern || boss.pattern.age >= BOSS.windup) && thornsActive &&
    !(boss.pattern?.kind === 'charge' && boss.pattern.age < BOSS.windup + BOSS.chargeDuration)) return '가시 잔류 · 탄 사이로 이동하세요';
  if (!boss.pattern) return boss.hp <= boss.maxHp / 2 ? '격노 · 다음 공격 대비' : '다음 공격 대비';
  if (boss.pattern.kind === 'quake' && boss.pattern.age < strikeEnd(boss.pattern)) return '내려찍기 예고 · 원 밖으로 이동하세요';
  if (boss.pattern.age >= BOSS.windup) return boss.pattern.kind === 'charge'
    ? boss.pattern.age < strikeEnd(boss.pattern) ? '돌진 중 · 경로에서 벗어나세요' : '돌진 후 빈틈 · 지금 공격하세요'
    : '공격 후 빈틈';
  return boss.pattern.kind === 'charge' ? '돌진 예고 · 선 옆으로 피하세요' : '가시 예고 · 탄 사이로 이동하세요';
}
// Below half health the sovereign borrows the manners of the night it rules:
// it charges twice, leaves spores where it ran, or brings the ground down.
export function nextPattern(game, boss) {
  const rite = boss.enraged ? game.night?.sovereign : null;
  if (rite === 'hunt' && boss.again) { boss.again = false; return 'charge'; }
  const turn = boss.attackIndex++ % (rite === 'giant' ? 3 : 2);
  if (rite === 'hunt' && turn === 0) boss.again = true;
  return ['charge', 'thorns', 'quake'][turn];
}
export function updateBoss(game, boss, dt, hurt, effect, strike) {
  if (boss.entrance > 0) {
    boss.entrance = Math.max(0, boss.entrance - dt);
    return;
  }
  const p = game.player;
  const dx = p.x - boss.x,
    dy = p.y - boss.y,
    distance = Math.hypot(dx, dy) || 1;
  if (!boss.enraged && boss.hp <= boss.maxHp / 2) {
    boss.enraged = true;
    if (game.night?.sovereign) game.events.push('boss-rite');
  }
  boss.attackClock -= dt;
  if (!boss.pattern && boss.attackClock <= 0 && distance < 430) {
    const kind = nextPattern(game, boss);
    boss.pattern = {
      kind,
      x: boss.x,
      y: boss.y,
      angle: Math.atan2(dy, dx),
      age: 0,
      fired: false
    };
    if (kind === 'quake') {
      // One circle where the player stands and one to either side of the way out.
      const side = boss.pattern.angle + Math.PI / 2;
      boss.pattern.spots = [0, 118, -118].map((off, i) => ({ x: p.x + Math.cos(side) * off, y: p.y + Math.sin(side) * off, at: BOSS.windup + i * BOSS.quakeStep, hit: false }));
    }
    if(kind==='charge')boss.pattern.length=Math.min(BOSS.chargeLength,distance+BOSS.chargeOvershoot);
    game.events.push('boss-warning');
  }
  const pattern = boss.pattern;
  if (!pattern) {
    const speed = distance > BOSS.approachRange ? BOSS.speed : 0;
    boss.x += dx / distance * speed * dt;
    boss.y += dy / distance * speed * dt;
    boss.walk = (boss.walk ?? 0) + speed * dt;
    return;
  }
  const previousAge = pattern.age;
  pattern.age += dt;
  if (pattern.age < BOSS.windup) return;
  if (pattern.kind === 'quake') {
    pattern.fired = true;
    for (const spot of pattern.spots) if (!spot.hit && pattern.age >= spot.at) {
      spot.hit = true;
      game.events.push('slam');
      effect(game, { kind: 'slam', x: spot.x, y: spot.y, fromX: boss.x, fromY: boss.y, range: BOSS.quakeRadius, life: .38 });
      strike?.(boss, 'quake', null, other => Math.hypot(other.x - spot.x, other.y - spot.y) <= BOSS.quakeRadius + other.radius * .7, pattern.tally ??= { ids: [], fallen: 0 }, spot);
      if (Math.hypot(p.x - spot.x, p.y - spot.y) <= BOSS.quakeRadius + 12) hurt(game, BOSS.quakeDamage, 'quake', spot);
      if (game.phase === 'ended') return;
    }
  } else if (pattern.kind === 'charge') {
    const progress = Math.min(1, (pattern.age - BOSS.windup) / BOSS.chargeDuration);
    boss.x = pattern.x + Math.cos(pattern.angle) * bossChargeLength(pattern) * progress;
    boss.y = pattern.y + Math.sin(pattern.angle) * bossChargeLength(pattern) * progress;
    if (previousAge < BOSS.windup + BOSS.chargeDuration && Math.hypot(p.x - boss.x, p.y - boss.y) < BOSS.chargeWidth / 2 + 12) hurt(game, BOSS.chargeDamage, 'charge', boss);
    if (previousAge < BOSS.windup + BOSS.chargeDuration) strike?.(boss, 'charge', { x: Math.cos(pattern.angle), y: Math.sin(pattern.angle) },
      other => Math.hypot(other.x - boss.x, other.y - boss.y) <= BOSS.chargeWidth / 2 + other.radius * .7, pattern.tally ??= { ids: [], fallen: 0 });
    if (!pattern.fired) {
      pattern.fired = true;
      game.events.push('boss-charge');
    }
  } else if (!pattern.fired) {
    pattern.fired = true;
    const count = boss.enraged ? 11 : 7;
    for (let i = 0; i < count && game.thorns.length < BOSS.maxThorns; i++) {
      const angle = pattern.angle + (i - (count - 1) / 2) * .24;
      game.thorns.push({
        x: boss.x,
        y: boss.y,
        vx: Math.cos(angle) * BOSS.thornSpeed,
        vy: Math.sin(angle) * BOSS.thornSpeed,
        age: 0,
        life: 3.8
      });
    }
    effect(game, {
      kind: 'boss-cast',
      x: boss.x,
      y: boss.y,
      angle: pattern.angle,
      life: .4
    });
    game.events.push('boss-thorns');
  }
  if (pattern.age >= strikeEnd(pattern) + BOSS.recovery) {
    if (pattern.kind === 'charge' && boss.enraged && game.night?.sovereign === 'spore') for (const part of [.2, .6, 1])
      game.spores.push({ x: pattern.x + Math.cos(pattern.angle) * bossChargeLength(pattern) * part, y: pattern.y + Math.sin(pattern.angle) * bossChargeLength(pattern) * part, age: 0, royal: true });
    boss.pattern = null;
    // A sidestep opens a short attack window, then a fresh, fully warned aim.
    // The longer rest belongs to the end of the whole charge/thorn pair.
    boss.attackClock = pattern.kind === 'charge' ? 0 : BOSS.cooldown * (boss.enraged ? .7 : 1);
  }
}
export function updateThorns(game, dt, hurt) {
  for (const thorn of game.thorns) {
    thorn.age += dt;
    thorn.life -= dt;
    thorn.x += thorn.vx * dt;
    thorn.y += thorn.vy * dt;
    if (thorn.life > 0 && Math.hypot(thorn.x - game.player.x, thorn.y - game.player.y) < BOSS.thornRadius + 12) {
      hurt(game, BOSS.thornDamage, 'thorns', {x: game.player.x - thorn.vx, y: game.player.y - thorn.vy});
      thorn.life = 0;
      if (game.phase === 'ended') return;
    }
  }
  game.thorns = game.thorns.filter(t => t.life > 0);
}
