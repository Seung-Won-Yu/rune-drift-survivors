import { GIANT, sporeRule, huntRule } from './enemies.js';
import { BOSS, bossChargeLength } from './boss.js';
import { SLAM } from './game.js';
import { openLeft, OPENING } from './openings.js';

function warningStroke(ctx, color, width = 2) {
  ctx.strokeStyle = '#15231fee'; ctx.lineWidth = width + 4; ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}
function quietBoundary(ctx, color, width = 1.5) {
  ctx.strokeStyle = '#15231f'; ctx.lineWidth = width + 2; ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}

// An opening is a gold ring that closes as the moment passes. Everything that
// can be punished wears it, and nothing else on the field is drawn this way.
// Mushrooms wear a thin one, so a felled pack never buries the giant behind it.
export function drawOpening(ctx, enemy, time) {
  const left = openLeft(enemy, time);
  if (left <= 0) return;
  const reach = enemy.radius + (enemy.boss ? 16 : 10), share = Math.min(1, left / (enemy.elite || enemy.boss ? 1.5 : OPENING.struck));
  ctx.save(); ctx.translate(enemy.x, enemy.y + 1); ctx.scale(1, .6); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, reach, -Math.PI / 2 - Math.PI * share, -Math.PI / 2 + Math.PI * share);
  const small = enemy.type === 0 && !enemy.elite && !enemy.boss;
  if (small) ctx.globalAlpha = .55;
  else { ctx.strokeStyle = '#1a1206c0'; ctx.lineWidth = 7; ctx.stroke(); }
  ctx.strokeStyle = '#ffd377'; ctx.lineWidth = small ? 1.75 : 3.5; ctx.stroke();
  ctx.restore();
}
export function drawEnemyGround(ctx, game) {
  ctx.save();
  for (const s of game.spores) {
    const rule = sporeRule(s);
    const active=s.age>=rule.windup;
    ctx.fillStyle=active?'#b8a16b38':'#b6a06d12';
    ctx.beginPath();ctx.arc(s.x,s.y,rule.radius,0,Math.PI*2);ctx.fill();
  }
  for (const enemy of game.enemies) {
    const hunt = huntRule(enemy);
    if (enemy.hunt && enemy.hunt.age < hunt.windup) {
      ctx.save(); ctx.translate(enemy.hunt.x, enemy.hunt.y); ctx.rotate(enemy.hunt.angle);
      ctx.strokeStyle = '#c6a5741c'; ctx.lineWidth = hunt.width; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(hunt.length, 0); ctx.stroke(); ctx.restore();
    }
    if (enemy.slam && !enemy.slam.hit) {
      const rule = enemy.elite ? SLAM : GIANT;
      const progress = Math.min(1, enemy.slam.age / rule.windup);
      ctx.fillStyle = `rgba(207, 126, 78, ${.045 + progress * .085})`; ctx.beginPath();
      ctx.arc(enemy.slam.x, enemy.slam.y, rule.radius, 0, Math.PI * 2); ctx.fill();
    }
    const pattern = enemy.boss && enemy.pattern;
    if (pattern?.kind === 'quake') for (const spot of pattern.spots) if (!spot.hit) {
      ctx.fillStyle = `rgba(214, 122, 74, ${.1 + Math.min(1, pattern.age / spot.at) * .16})`; ctx.beginPath();
      ctx.arc(spot.x, spot.y, BOSS.quakeRadius, 0, Math.PI * 2); ctx.fill();
    }
    if (pattern?.kind === 'charge' && pattern.age < BOSS.windup) {
      ctx.save(); ctx.translate(pattern.x, pattern.y); ctx.rotate(pattern.angle);
      ctx.strokeStyle = '#cf70443b'; ctx.lineWidth = BOSS.chargeWidth; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(bossChargeLength(pattern), 0); ctx.stroke(); ctx.restore();
    }
  }
  ctx.restore();
}
// Every damaging warning is above actors and friendly effects. Area fills remain on the floor.
export function drawEnemyWarnings(ctx, game, reduced) {
  ctx.save();
  for (const enemy of game.enemies) {
    const hunt = huntRule(enemy);
    if (enemy.boss) {
      const pattern = enemy.pattern;
      if (pattern?.kind === 'quake') for (const spot of pattern.spots) if (!spot.hit) {
        const urgency = Math.max(0, Math.min(1, (pattern.age / spot.at - .65) / .35));
        ctx.beginPath(); ctx.arc(spot.x, spot.y, BOSS.quakeRadius, 0, Math.PI * 2); quietBoundary(ctx, urgency ? '#ffc68f' : '#f0b48a', 2 + urgency * 1.5);
      }
      if (enemy.entrance > 0) {
        ctx.beginPath(); ctx.arc(enemy.x, enemy.y, 55 + enemy.entrance / BOSS.entrance * 22, 0, Math.PI * 2);
        warningStroke(ctx, '#e9bd78', 3);
      }
      if (!pattern || pattern.age >= BOSS.windup || pattern.kind === 'quake') continue;
      const progress = pattern.age / BOSS.windup;
      ctx.save(); ctx.translate(pattern.x, pattern.y); ctx.rotate(pattern.angle);
      if (pattern.kind === 'charge') {
        const length=bossChargeLength(pattern);
        const half=BOSS.chargeWidth/2;
        ctx.beginPath();ctx.moveTo(0,-half);ctx.lineTo(length,-half);
        ctx.arc(length,0,half,-Math.PI/2,Math.PI/2);ctx.lineTo(0,half);
        ctx.arc(0,0,half,Math.PI/2,Math.PI*1.5);ctx.closePath();
        warningStroke(ctx, '#f4c59a');
        ctx.setLineDash([8, 9]); ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(length * progress, 0); warningStroke(ctx, '#ffb57a', 3); ctx.setLineDash([]);
        ctx.fillStyle = '#ffe4bc'; ctx.beginPath();
        ctx.moveTo(length + 10, 0); ctx.lineTo(length - 8, -9); ctx.lineTo(length - 8, 9);
        ctx.closePath(); warningStroke(ctx, '#15231f', 3); ctx.fill();
      } else {
        const count = enemy.enraged ? 11 : 7;
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          const angle = (i - (count - 1) / 2) * .24;
          ctx.moveTo(Math.cos(angle) * 45, Math.sin(angle) * 45);
          ctx.lineTo(Math.cos(angle) * (80 + progress * 70), Math.sin(angle) * (80 + progress * 70));
        }
        warningStroke(ctx, '#eaa389');
      }
      ctx.restore();
    }
    if (enemy.slam && !enemy.slam.hit) {
      const slam = enemy.slam, rule = enemy.elite ? SLAM : GIANT;
      // The same footprint warms once as the club reaches release. It never
      // grows, blinks or introduces a second range/target diagram.
      const urgency = Math.max(0, Math.min(1, (slam.age / rule.windup - .65) / .35));
      const color = `rgb(${216 + Math.round(39 * urgency)}, ${171 + Math.round(27 * urgency)}, ${134 + Math.round(9 * urgency)})`;
      ctx.beginPath(); ctx.arc(slam.x, slam.y, rule.radius, 0, Math.PI * 2); quietBoundary(ctx, color, 1.5 + urgency * 1.5);
    }
  }
  for (const s of game.spores) {
    const rule = sporeRule(s);
    const active=s.age>=rule.windup;
    ctx.beginPath();ctx.arc(s.x,s.y,rule.radius,0,Math.PI*2);quietBoundary(ctx,active?'#e0bf83':'#9aab7e',active?2:1.5);
    if (active) {
      // Small actual spore plumes replace the ambiguous "three idle dots"
      // silhouette on activation. All motion uses the hazard's frozen clock.
      const size = rule.radius / 32;
      for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * 2 / 5;
        const rise = reduced ? 0 : Math.sin((s.age - rule.windup) * 3 + i) * 2;
        ctx.fillStyle = i % 2 ? '#b7a66b50' : '#d5c08b60';
        ctx.beginPath(); ctx.ellipse(s.x + Math.cos(angle) * 12 * size, s.y + (Math.sin(angle) * 10 - rise) * size,
          10 * size, 8 * size, angle, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle=active?'#d3c992':'#9aab7e';
    for(let i=0;i<3;i++){const a=i*Math.PI*2/3;ctx.beginPath();ctx.arc(s.x+Math.cos(a)*12,s.y+Math.sin(a)*9-(active&&!reduced?Math.sin(game.time*3+i)*2:0),2.5,0,7);ctx.fill();}
  }
  for (const enemy of game.enemies) {
    const hunt = huntRule(enemy);
    const h=enemy.hunt;
    if (!h || h.age<hunt.windup || h.age>=hunt.windup+hunt.duration || reduced) continue;
    // Once launched, a short wake follows the actual hound. The full lane is
    // no longer painted over the action; its crouch and floor cue warned first.
    ctx.save();ctx.translate(enemy.x,enemy.y-12);ctx.rotate(h.angle);
    ctx.strokeStyle='#ddc397a0';ctx.lineWidth=2;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(-30,-5);ctx.lineTo(-10,-5);ctx.moveTo(-25,5);ctx.lineTo(-8,5);ctx.stroke();ctx.restore();
  }
  ctx.restore();
}
