// A mushroom that carries a lantern light. It never attacks: it runs, weaving
// through the others, and is gone before long. Catching it is worth half a
// level, so it asks the player to leave a safe circle and choose a line.
export const WISP = { life: 15, start: 215, sight: 330, pace: .8, hp: 44, reward: .5 };

export function updateWisps(game, dt, spawn) {
  if (game.bossSpawned) { game.enemies = game.enemies.filter(e => !e.wisp); return; }
  const due = game.night.wisps[game.nextWisp];
  if (due !== undefined && game.time >= due) {
    const angle = game.flowRng() * Math.PI * 2;
    const wisp = spawn(game, 0, false, { x: game.player.x + Math.cos(angle) * WISP.start, y: game.player.y + Math.sin(angle) * WISP.start });
    if (wisp) {
      const hp = WISP.hp * (1 + game.time / 90);
      Object.assign(wisp, { wisp: true, name: '등불 버섯', leavesAt: game.time + WISP.life, hp, maxHp: hp, damage: 0, xp: Math.round(game.xpNeed * WISP.reward), bornAt: game.time });
      game.nextWisp++;
      game.events.push('wisp');
    }
  }
  if (game.enemies.some(e => e.wisp && e.hp > 0 && game.time >= e.leavesAt)) {
    game.enemies = game.enemies.filter(e => !e.wisp || game.time < e.leavesAt);
    game.events.push('wisp-gone');
  }
}
// Away from the player, bending from side to side so it can be cut off.
export function flee(enemy, dx, dy, d, time) {
  const bend = Math.sin(time * 1.7 + enemy.id) * .75, away = d < WISP.sight ? 1 : .15;
  const x = -dx / d * away - dy / d * bend, y = -dy / d * away + dx / d * bend, length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}
