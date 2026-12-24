// Development only. Staged moments for tests and captures, and a readable copy of
// a run. main.js reaches this behind import.meta.env.DEV, so no build ships it.
import { attackPose, hurtFeedback } from './impact.js';
import { GIANT, HOUND } from './enemies.js';
import { CHAMPION_HUNT } from './champions.js';
import { combatPacing } from './pacing.js';
import { experimentProgress } from './experiments.js';
import { runPreparation } from './progression.js';
import { goalProgress } from './goals.js';
import { SPECIALIZATIONS } from './expansion.js';
import { openChest } from './encounters.js';
import { BOSS } from './boss.js';
import { createGame, updateGame, draftUpgrades, spawnEnemy, spawnBoss, orbitPositions, xpForLevel, EVOLUTIONS, RUN_SECONDS, LIMITS } from './game.js';
import { getCharacter } from './characters.js';

// Returns a fresh run already standing in the named moment.
export function stageScene(name, previous, profile, notice = () => {}) {
  const character = name==='guardian-kills'?'grove':name.startsWith('manual-')?name.slice(7):['growth-ember-three','growth-ember-five','motion-ember-five','pickup-chase','loot-cap'].includes(name)?'ember'
    : ['growth-orbit-three','growth-orbit-five','motion-orbit-five','continuation-sword','continuation-ember'].includes(name)?'grove'
    : name.startsWith('character-') ? name.slice(10) : ['ember-coal','record-secondary','spectacle-flame'].includes(name) ? 'ember' : name === 'spectacle-rune' ? 'grove' : name === 'experiment-offer' ? previous.characterId : 'ash';
  const game = createGame(42, character, 'none', profile.experiment, runPreparation(profile, character));
  game.phase = 'playing';
  game.spawnClock = 999;
  game.player.invincible = 999;
  if (name === 'loot-cap') {
    game.nextElite=999;game.xpNeed=99999;game.emberClock=.8;
    game.gems=Array.from({length:LIMITS.gems},(_,i)=>({x:-2000+(i%20)*12,y:Math.floor(i/20)*12,value:2,age:30}));
    const enemy=spawnEnemy(game,0,false,{x:100,y:0});Object.assign(enemy,{hp:1,maxHp:1,speed:0,damage:0});
    game.phase='paused';
  } else if (name === 'guardian-kills') {
    for(const key of Object.keys(game.ranks))game.ranks[key]=0;
    Object.assign(game.ranks,{sword:3,dawn:1,orbit:1,bulwark:1});
    game.signature.charge=5/6;game.xpNeed=99999;game.nextElite=999;
    game.swordClock=1;game.emberClock=game.pulseClock=999;
    const enemy=spawnEnemy(game,0,false,{x:140,y:0});Object.assign(enemy,{speed:0,damage:0,hp:1,maxHp:1});
  } else if (name.startsWith('manual-')) {
    game.signature.charge=1;game.xpNeed=99999;game.nextElite=999;
    game.swordClock=game.emberClock=game.pulseClock=999;
    for(const [x,y] of character==='grove'?[[70,0],[125,0],[180,0]]:character==='ember'?[[180,55],[260,85],[300,100]]:[[180,0],[260,25],[300,-30]]) {
      const enemy=spawnEnemy(game,0,false,{x,y});Object.assign(enemy,{speed:0,damage:0,hp:50000,maxHp:50000});
    }
  } else if (['lure', 'openings', 'quake', 'wisp'].includes(name)) {
    game.time = 100; game.nextElite = 999; game.xpNeed = 99999;
    if (name === 'lure') {
      // The club is about to land where the player stood a moment ago.
      Object.assign(game.player, { x: 118, y: 24 });
      const giant = spawnEnemy(game, 2, false, { x: 0, y: -84 });
      Object.assign(giant, { speed: 0, slam: { x: 0, y: 0, age: GIANT.windup - .35, hit: false, radius: GIANT.radius, windup: GIANT.windup, recovery: GIANT.recovery } });
      for (let i = 0; i < 9; i++) spawnEnemy(game, i % 4 === 3 ? 1 : 0, false, { x: Math.cos(i * 2.4) * (12 + i * 5), y: Math.sin(i * 2.4) * (10 + i * 4) }).speed = 0;
    } else if (name === 'openings') {
      const giant = spawnEnemy(game, 2, false, { x: 92, y: 6 }), hound = spawnEnemy(game, 1, false, { x: -88, y: 34 }), fang = spawnEnemy(game, 1, true, { x: 20, y: -120 });
      giant.slam = { x: 40, y: 10, age: GIANT.windup + .1, hit: true, radius: GIANT.radius, windup: GIANT.windup, recovery: GIANT.recovery };
      hound.hunt = { x: -230, y: 34, angle: 0, age: HOUND.windup + HOUND.duration + .1, hit: true, tally: { ids: [], fallen: 0 } };
      Object.assign(fang, { champion: 'fang', name: '가시 송곳니', hp: 730, maxHp: 730, bornAt: game.time - 30, hunt: { x: -200, y: -120, angle: 0, age: CHAMPION_HUNT.windup + CHAMPION_HUNT.duration + .1, hit: true, tally: { ids: [], fallen: 0 } } });
    } else if (name === 'quake') {
      game.time = 262; game.night.sovereign = 'giant';
      const boss = spawnBoss(game);
      Object.assign(boss, { x: 170, y: -40, entrance: 0, hp: boss.maxHp * .4, enraged: true, attackIndex: 2, attackClock: 0 });
    } else {
      game.night.wisps = [game.time];
      for (let i = 0; i < 6; i++) spawnEnemy(game, 0, false, { x: Math.cos(i) * 170, y: Math.sin(i) * 130 });
    }
  } else if (name === 'goal-comet') {
    game.goal='evolution:comet';game.level=4;game.ranks.sword=3;game.ranks.ember=1;
    game.phase='upgrade';game.choices=['ember','fleet','sword'];
  } else if (name === 'ember-coal') {
    Object.assign(game.ranks,{ember:5,wildfire:1,comet:1,fleet:1});
    game.eliteKills=1;game.time=150;game.nextElite=999;
    game.phase='relic';game.rewardFrom='chest';game.relicChoices=['coal','fang','briar'];
  } else if (name === 'fractional-xp') {
    game.keepsake = 'bookmark';
    game.gems.push({x:0,y:0,value:8,age:0}); updateGame(game,1/60);
  } else if (name === 'experiment-offer') {
    game.level = 4; game.ranks[getCharacter(character).weapon] = 3;
    game.gems.push({x:0,y:0,value:9,age:0}); updateGame(game,1/60);
  } else if (name === 'interrupt-giant') {
    game.nextElite=999;game.xpNeed=99999;game.swordClock=999;game.player.invincible=0;
    const enemy=spawnEnemy(game,2,false,{x:90,y:0});enemy.hp=enemy.maxHp=999;
    enemy.slam={x:0,y:0,age:.2,hit:false,radius:GIANT.radius,windup:GIANT.windup};
    game.phase='paused';
  } else if (name === 'pickup-chase') {
    game.ranks.ember=0;game.ranks.fleet=4;game.nextElite=999;game.xpNeed=99999;
    game.gems=[{x:-63,y:0,value:5,age:0}];updateGame(game,1/60);game.phase='paused';
  } else if (name === 'march-front') {
    game.time=153.99;game.nextElite=999;game.spawnClock=999;game.xpNeed=99999;
    updateGame(game,1/30,{x:1,y:0});game.phase='paused';
  } else if (name === 'pacing-surge' || name === 'pacing-rest' || name === 'pacing-boss') {
    game.time = name === 'pacing-surge' ? 54 : name === 'pacing-rest' ? 82 : 239.9;
    game.nextElite = 999;
    game.xpNeed = 99999;
    game.spawnClock = 0;
    if (name === 'pacing-boss') game.evolutionBreatherUntil = 247;
  } else if (name === 'player-hurt' || name === 'player-hurt-lethal') {
    game.ranks.sword = 0; game.player.invincible = 0;
    if (name.endsWith('-lethal')) game.player.hp = 3;
    const e = spawnEnemy(game, 0, false, {x:-20,y:0}); e.speed = 0;
    updateGame(game, 1/60);
    game.enemies = [];
    if (game.phase !== 'ended') game.phase = 'paused';
  } else if (name.startsWith('attack-pose-')) {
    const stage = name.slice(12);
    game.swordClock = 0; game.player.invincible = 0;
    const e = spawnEnemy(game, 0, false, {x:65, y:0});e.speed=0;e.hp=999;
    for (let i=0; i<({windup:8,strike:14,recovery:28}[stage] ?? 8); i++) updateGame(game,1/60);
    game.phase = 'paused';
  } else if (name === 'elite-finish') {
    game.swordClock=0;game.player.invincible=0;game.player.hp=60;game.xpNeed=99999;
    const e=spawnEnemy(game,2,true,{x:65,y:0});e.speed=0;e.hp=1;e.attackClock=999;
  } else if (['impact-sword', 'impact-ember', 'impact-orbit', 'impact-evolved-sword', 'impact-evolved-ember', 'impact-evolved-orbit'].includes(name)) {
    const weapon = name.split('-').at(-1);
    if (name.includes('-evolved-')) game.ranks[{sword:'dawn',ember:'comet',orbit:'lunar'}[weapon]]=1;
    game.ranks.sword = 0; game.ranks[weapon] = 1; game.xpNeed = 99999;
    const e = spawnEnemy(game, 0, false, {x: weapon === 'ember' ? 145 : 65, y: 0});
    e.speed = 0; e.hp = e.maxHp = 999;
  } else if (name === 'recovery-choice' || name === 'recovery-choice-full') {
    game.level=12;game.player.hp=name.endsWith('-full')?100:27;game.ranks.vitality=0;
    game.phase='upgrade';game.choices=['sword','vitality','heal'];
  } else if (name === 'enemy-spores') {
    game.time=20;game.player.invincible=0;game.ranks.sword=0;
    game.spores=[{x:0,y:0,age:0}];
  } else if (name === 'enemy-hound' || name === 'enemy-giant') {
    game.ranks.sword=0;game.player.invincible=0;
    const e=spawnEnemy(game,name==='enemy-hound'?1:2,false,{x:-110,y:0});e.huntClock=e.attackClock=0;e.hp=e.maxHp=999;
  } else if (name === 'action-readability' || name === 'projectile-readability') {
    game.time = 65; game.phase = 'paused'; game.ranks.sword = 3; game.ranks.sweep = 1;
    const h = spawnEnemy(game, 1, false, {x:-150,y:-15}); h.hunt = {x:-150,y:-15,angle:.22,age:.55,hit:false};
    const g = spawnEnemy(game, 2, true, {x:20,y:-115}); g.slam = {x:35,y:70,age:.65,hit:false};
    game.spores = [{x:-120,y:130,age:1}];
    game.swing = {age:.24,angle:-.3,hit:true};
    game.effects.push({kind:'slash',x:0,y:0,angle:-.3,range:175,halfAngle:2.15,branch:'sweep',empowered:true,age:.06,life:.22});
    if (name === 'projectile-readability') {
      game.swing = null; game.effects = [];
      game.shots = [{x:95,y:-50,vx:260,vy:-90,life:1,damage:0},
        {x:145,y:15,vx:270,vy:45,life:1,damage:0,blast:true,empowered:true},
        {kind:'crescent',x:95,y:100,vx:310,vy:70,life:.65,damage:0,hitIds:[]}];
    }
  } else if (name === 'enemy-warnings') {
    game.time=100;game.ranks.sword=0;game.nextElite=999;
    game.spores=[{x:0,y:100,age:.35}];
    const h=spawnEnemy(game,1,false,{x:-160,y:0});h.hunt={x:-160,y:0,angle:0,age:.4,hit:false};
    const g=spawnEnemy(game,2,false,{x:120,y:50});g.slam={x:80,y:-40,age:.6,hit:false,radius:GIANT.radius,windup:GIANT.windup};
    game.phase='paused';
  } else if (name.startsWith('spectacle-')) {
    game.time=10;game.level=10;game.xpNeed=xpForLevel(10);game.nextElite=999;
    Object.assign(game.ranks,{sword:0,ember:0,orbit:0});
    if(name==='spectacle-blade') Object.assign(game.ranks,{sword:5,sweep:1,dawn:1});
    else if(name==='spectacle-flame') Object.assign(game.ranks,{ember:5,detonation:1,comet:1});
    else Object.assign(game.ranks,{orbit:5,horizon:1,lunar:1});
    game.signature.charge=1;game.swordClock=.05;game.emberClock=.1;
    for(let i=0;i<30;i++) {
      const a=name==='spectacle-rune'?i*Math.PI*2/10:(i%10-4.5)*.15;
      const radius=name==='spectacle-rune'?80+Math.floor(i/10)*60:85+Math.floor(i/10)*95;
      const e=spawnEnemy(game,0,false,{x:Math.cos(a)*radius,y:Math.sin(a)*radius});
      e.speed=12;e.hp=e.maxHp=35;
    }
  } else if (name.startsWith('feel-')) {
    const branch=name.slice(5); const weapon=['sweep','duelist'].includes(branch)?'sword':['wildfire','detonation'].includes(branch)?'ember':'orbit';
    game.ranks.sword=0; game.ranks[weapon]=3; game.ranks[branch]=1; game.xpNeed=99999;
    for(let i=0;i<18;i++){const a=i*Math.PI*2/18;const e=spawnEnemy(game, i%3, false,{x:Math.cos(a)*100,y:Math.sin(a)*100});e.speed=8;e.hp=e.maxHp=branch==='wildfire'?30:500;}
  } else if (name.startsWith('branch-')) {
    const weapon = name.slice(7); game.level = 4; game.ranks[weapon] = 3;
    game.gems.push({x:0,y:0,value:9,age:0}); updateGame(game,1/60);
  } else if (name.startsWith('strengthen-')) {
    const key = name.slice(11), weapon = SPECIALIZATIONS[key]?.weapon ?? EVOLUTIONS[key]?.weapon;
    if (!weapon) return game;
    game.level = 5; game.ranks[weapon] = 3; game.ranks[key] = 1;
    if (EVOLUTIONS[key]) game.ranks[{dawn:'duelist',comet:'wildfire',lunar:'horizon'}[key]] = 1;
    game.phase = 'upgrade'; game.choices = [weapon, 'magnet', 'heal'];
  } else if (name === 'event-altar' || name === 'event-chest' || name === 'event-deadline') {
    const kind = name === 'event-altar' ? 'altar' : 'chest'; game.time = name === 'event-deadline' ? 224 : kind === 'altar' ? 45 : 135; game.nextElite = 999;
    game.encounters = [{kind, x:35, y:0, state:'available',progress:0}];
    if (kind === 'chest') game.encounters.unshift({kind:'altar',x:0,y:0,state:'completed',progress:10});
    if (name === 'event-deadline') openChest(game);
  } else if (name === 'upgrade' || name === 'overflow') {
    game.gems.push({
      x: 0,
      y: 0,
      value: name === 'overflow' ? 30 : 9,
      age: 0
    });
    updateGame(game, 1 / 60);
  } else if (name === 'grown') {
    Object.assign(game.ranks, {
      sword: 5,
      ember: 4,
      orbit: 4
    });
    game.time = 150;
    game.nextElite = 180;
    game.level = 12;
    game.xpNeed = xpForLevel(12);
    game.player.invincible = 0;
    for (let i = 0; i < 45; i++) {
      const a = i * 2.399;
      spawnEnemy(game, i % 3, i === 0, {
        x: Math.cos(a) * (110 + i * 7),
        y: Math.sin(a) * (110 + i * 7)
      });
    }
  } else if (name.startsWith('evolution-specialized-')) {
    const branch = name.slice(22), weapon = SPECIALIZATIONS[branch]?.weapon;
    if (!weapon) return game;
    const evolution = Object.keys(EVOLUTIONS).find(key => EVOLUTIONS[key].weapon === weapon);
    game.level = 4; game.ranks[weapon] = 3; game.ranks[branch] = 1;
    game.ranks[EVOLUTIONS[evolution].support] = 1; game.eliteKills = 1;
    game.gems.push({x:0,y:0,value:9,age:0}); updateGame(game,1/60);
  } else if (name === 'evolution') {
    game.ranks.sword = 3;
    game.ranks.orbit = 1;
    game.eliteKills = 1;
    game.gems.push({
      x: 0,
      y: 0,
      value: 9,
      age: 0
    });
    updateGame(game, 1 / 60);
  } else if (name === 'slam') {
    game.player.invincible = 0;
    game.swordClock = 999;
    const enemy = spawnEnemy(game, 2, true, {
      x: 180,
      y: 0
    });
    enemy.attackClock = 0;
    updateGame(game, 1 / 60);
  } else if (name === 'evolved') {
    Object.assign(game.ranks, {
      sword: 3,
      orbit: 1,
      dawn: 1
    });
    game.player.invincible = 0;
    game.time = 80;
    game.nextElite = 120;
    game.xpNeed = 999;
    for (let i = 0; i < 22; i++) {
      const a = i * 2.399;
      spawnEnemy(game, i % 3, i === 0, {
        x: Math.cos(a) * (90 + i * 9),
        y: Math.sin(a) * (90 + i * 9)
      });
    }
  } else if (name === 'evolution-comet' || name === 'evolution-lunar') {
    const key = name.split('-')[1],
      path = EVOLUTIONS[key];
    game.ranks[path.weapon] = 3;
    game.ranks[path.support] = 1;
    game.eliteKills = 1;
    game.gems.push({
      x: 0,
      y: 0,
      value: 9,
      age: 0
    });
    updateGame(game, 1 / 60);
  } else if (name === 'comet' || name === 'lunar') {
    game.ranks[name] = 1;
    game.ranks[EVOLUTIONS[name].weapon] = 3;
    game.swordClock = 999;
    game.time = 80;
    game.nextElite = 120;
    game.xpNeed = 999;
    game.player.invincible = 0;
    game.pulseClock = .2;
    for (let i = 0; i < 18; i++) {
      const a = i * 2.399;
      const enemy = spawnEnemy(game, 2, false, {
        x: Math.cos(a) * (110 + i * 3),
        y: Math.sin(a) * (110 + i * 3)
      });
      enemy.speed = 0;
    }
  } else if (name === 'sovereign-arrival') {
    game.time = 239.6; game.level = 12; game.xpNeed = 1e9;
    Object.assign(game.ranks, { sword: 4, ember: 2, orbit: 2 });
    for (let i = 0; i < 9; i++) spawnEnemy(game, i % 3, false, { x: Math.cos(i * 2.4) * (150 + i * 16), y: Math.sin(i * 2.4) * (130 + i * 14) });
  } else if (name === 'distant-ways') {
    // Everything worth walking to is beyond the edges of the screen.
    game.time = 100; game.player.hp = 45; game.nextElite = Infinity; game.spawnClock = Infinity; game.xpNeed = 1e9;
    spawnEnemy(game, 2, true, { x: 1150, y: 240 }).speed = 0; game.swarms.pending = null;
    game.encounters.push({ kind: 'altar', state: 'available', x: -1000, y: -420, progress: 0 }, { kind: 'chest', state: 'available', x: 260, y: 980, progress: 0 });
    game.supplies = [{ x: 40, y: -900, age: 0 }];
  } else if (name === 'boss' || name === 'boss-thorns' || name === 'boss-kill' || name === 'boss-practice' || name === 'boss-hud-stack' || name === 'boss-hud-reward') {
    game.time = BOSS.arrival;
    game.ranks.sword = 3;
    game.ranks.ember = 2;
    const boss = spawnBoss(game);
    boss.x = 180;
    boss.y = 0;
    boss.entrance = 0;
    boss.attackClock = 0;
    if (name === 'boss-hud-stack' || name === 'boss-hud-reward') {
      // Layout fixture: simultaneous boss, accepted contract, damage and notice.
      game.player.hp = 25;
      game.encounters = [{kind:'altar',x:0,y:0,state:'completed',progress:10}, {kind:'chest',x:35,y:0,state:'active',progress:0}];
      notice('재의 군주가 깨어났어요');
      if (name === 'boss-hud-reward') { game.phase='upgrade'; game.choices=['sword','vitality','heal']; }
    }
    if (name === 'boss-thorns') boss.attackIndex = 1;
    if (name === 'boss-kill') {
      boss.hp = 1;
      boss.x = 62;
      boss.attackClock = 999;
    } else if (name === 'boss-practice') {
      // Manual developer playtest: real damage and normal weapon clocks.
      // Other boss fixtures keep their existing isolated test behavior.
      game.player.invincible = 0;
    } else game.swordClock = 999;
  } else if (name === 'record-secondary') {
    // A completed Ember run can discover a Grove specialization. Keep the
    // same recordRun path; a preview's disposable storage never writes saves.
    profile.selected='ember';profile.bestTime=300;profile.totalKills=800;profile.wins=1;
    profile.buildDiscoveries=['wildfire','detonation'];profile.discoveries=['comet','lunar'];
    profile.relicDiscoveries=['sail','dew'];profile.altarRuns=1;
    Object.assign(profile.characters.ember,{branches:['wildfire','detonation'],evolved:true,wins:1});
    game.runId=crypto.randomUUID();game.time=260;game.kills=731;game.level=18;
    Object.assign(game.ranks,{ember:5,comet:1,detonation:1,orbit:5,lunar:1,horizon:1});
    game.phase='ended';game.outcome='victory';game.bossDefeated=true;
  } else if (name === 'record-unlock' || name === 'record-journey' || name === 'record-experiment' || name === 'record-known-experiment') {
    if(name==='record-known-experiment') {
      profile.buildDiscoveries=['sweep','duelist'];profile.inheritances.ash='sweep';
      profile.goal='relic:bell';profile.experiment=null;
    }
    if (name === 'record-journey') { game.encounters = [{kind:'altar',state:'completed',progress:10,x:0,y:0}]; game.ranks.sweep=1; game.ranks.horizon=1; }
    if (name === 'record-experiment' || name === 'record-known-experiment') { game.ranks.sweep=1; game.ranks.dawn=1; game.ranks.sword=3; game.relics=['fang']; }
    game.runId = crypto.randomUUID();
    game.time = 65;
    game.kills = 200;
    game.damageDealt.sword = 560;
    game.damageTaken.contact = 100;
    game.phase = 'ended';
    game.outcome = 'defeat';
    game.player.hp = 0;
  } else if (name === 'victory') {
    game.bossDefeated = true;
    game.phase = 'ended';
    game.outcome = 'victory';
  } else if (name === 'survived') {
    game.time = RUN_SECONDS - .001;
    updateGame(game, 1 / 60);
  } else if (name === 'lured-result') {
    Object.assign(game.damageDealt, { sword: 2400, lure: 600 });
    Object.assign(game, { lured: { kills: 14, best: 6, open: 820 }, kills: 180, time: 150, phase: 'ended', outcome: 'defeat' });
    game.player.hp = 0; game.damageTaken.quake = 40;
  } else if (name === 'defeat') {
    game.player.hp = 0;
    game.phase = 'ended';
    game.outcome = 'defeat';
  } else if (name.startsWith('character-')) {
    game.xpNeed = 999;
    const enemy = spawnEnemy(game, 2, false, {
      x: 60,
      y: 0
    });
    enemy.hp = enemy.maxHp = 999;
    enemy.speed = 0;
  } else if (['stress', 'stress-open', 'stress-expansion'].includes(name)) {
    game.time = 240;
    game.nextElite = 999;
    game.xpNeed = 999999;
    for (let i = 0; i < 160; i++) {
      const a = i * 2.399,
        e = spawnEnemy(game, i % 3, false, {
          x: Math.cos(a) * (95 + i * 2),
          y: Math.sin(a) * (95 + i * 2)
        });
      e.hp = e.maxHp = 100000;
      if (name === 'stress-open') { e.openUntil = Infinity; e.type = i % 8 === 0 ? 2 : i % 8 === 1 ? 1 : 0; }
    }
    for (let i = 0; i < 240; i++) {
      const a = i * 2.399;
      game.gems.push({
        x: Math.cos(a) * 500,
        y: Math.sin(a) * 500,
        value: 2,
        age: 0
      });
    }
    for (let i = 0; i < 80; i++) {
      const a = i * 2.399;
      game.shots.push({
        x: Math.cos(a) * 400,
        y: Math.sin(a) * 400,
        vx: 0,
        vy: 0,
        targetId: null,
        life: 999,
        damage: 1
      });
    }
    Object.assign(game.ranks, {
      sword: 6,
      ember: 5,
      orbit: 5,
      dawn: 1,
      comet: 1,
      lunar: 1
    });
    if (name === 'stress-expansion') {
      Object.assign(game.ranks,{sweep:1,wildfire:1,horizon:1});game.relics=['coal','bell'];
      for (const enemy of game.enemies) { enemy.burn={until:999,next:game.time+.5,damage:33};enemy.slowUntil=999; }
    }
    const boss = spawnBoss(game);
    boss.hp = boss.maxHp = 100000;
  } else if (name === 'field-practice') {
    game.time = 151; game.nextRecovery = 2; game.nextElite = 999;
    game.encounters = [{kind:'altar',state:'completed',progress:10,x:0,y:0}, {kind:'chest',state:'declined',progress:0,x:0,y:0}];
    game.player.hp = 45; game.player.invincible = 0; game.xpNeed = 99999;
    game.ranks.sword = 3; game.ranks.ember = 2; game.ranks.orbit = 1;
    game.supplies = [{x:100,y:40,age:71}];
    game.spores = [{x:-70,y:95,age:.4}, {x:-150,y:80,age:1}];
    const giant = spawnEnemy(game, 2, false, {x:40,y:-100});
    giant.slam = {x:20,y:-15,age:.4,hit:false};
    game.phase = 'paused';
  } else if (name === 'recovery') {
    game.time = 74.99;
    game.nextElite = 999;
    game.player.hp = 40;
    updateGame(game, 1 / 60);
  } else if (name.startsWith('continuation-')) {
    const family=name.slice('continuation-'.length);
    for(const key of Object.keys(game.ranks))game.ranks[key]=0;
    Object.assign(game.ranks, family==='orbit' ? {sword:6,dawn:1,sweep:1,orbit:1} : {orbit:5,lunar:1,bulwark:1,vitality:1,[family]:1});
    game.time=95;game.level=12;game.eliteKills=1;game.phase='upgrade';
    game.weaponOfferCursor=family==='ember'?1:0;game.choices=draftUpgrades(game);
  } else if (name.startsWith('growth-') || name.startsWith('motion-')) {
    const family=name.includes('-ember-')?'ember':'orbit',rank=name.endsWith('five')?5:3;
    for(const key of Object.keys(game.ranks))game.ranks[key]=0;
    game.ranks[family]=rank;game.nextElite=999;game.xpNeed=99999;
    if(name.startsWith('growth-')) {
      game.ranks[family]=rank-1;game.phase='upgrade';game.choices=[family,'fleet','vitality'];
    } else if(family==='ember') {
      game.emberClock=.1;
      for(const [x,y] of [[80,0],[100,80],[210,40],[280,-50]]) {
        const enemy=spawnEnemy(game,0,false,{x,y});Object.assign(enemy,{speed:0,damage:0,hp:50000,maxHp:50000});
      }
    }
  } else if (name.startsWith('chain-')) {
    const rank = name.includes('five') ? 5 : 3;
    game.enemies=[];game.swordClock=.08;game.nextElite=999;game.xpNeed=99999;
    for(const key of Object.keys(game.ranks))game.ranks[key]=0;
    Object.assign(game.ranks,{sword:rank,duelist:1});
    for(const [index,[x,y]] of [[80,0],[60,95],[60,-95]].entries()) {
      const enemy=spawnEnemy(game,0,false,{x,y});
      Object.assign(enemy,{speed:0,damage:0,hp:50000,maxHp:50000,chainTarget:index});
    }
    if(name.includes('-growth-')) {
      game.ranks.sword=rank-1;game.phase='upgrade';game.choices=['sword','fleet','vitality'];
    }
    if(name.includes('-contact-')) {
      const frames={first:17,second:24,third:32}[name.split('-').at(-1)];
      for(let frame=0;frame<frames;frame++)updateGame(game,1/60);
      game.phase='paused';
    }
  } else if (name === 'landing-combo') {
    Object.assign(game.ranks,{sword:3,ember:3,orbit:3,horizon:1});
    game.swordClock=game.emberClock=game.pulseClock=game.nextElite=game.nextRecovery=999;
    game.xpNeed=99999;
    for(const [x,y] of [[230,0],[260,65],[290,-70],[120,105],[70,-105]]) {
      const enemy=spawnEnemy(game,0,false,{x,y});
      Object.assign(enemy,{speed:0,damage:0,hp:50000,maxHp:50000});
    }
  } else if (name === 'burst-harvest') {
    game.swordClock=999;game.nextElite=999;game.nextRecovery=999;
    for(const [x,y] of [[240,-60],[240,0],[240,60],[260,-30],[260,30],[270,0]])
      game.gems.push({x,y,value:2,age:0});
    for(const x of [35,80,125]) {
      const enemy=spawnEnemy(game,0,false,{x,y:0});enemy.speed=0;
    }
  } else if (name === 'burst-lane') {
    game.player.invincible=0;game.swordClock=999;game.xpNeed=99999;game.nextElite=999;
    for(const [x,y] of [[35,0],[80,0],[125,0],[80,110]]){
      const e=spawnEnemy(game,0,false,{x,y});e.speed=0;
    }
  } else if (name === 'combat') {
    spawnEnemy(game, 0, false, {
      x: 62,
      y: 0
    });
  }
  return game;
}

export function describeRun({ game, profile, preferences, reduced, audio, storageWarning, celebration }) {
  return {
  preferences: {...preferences},
  reducedMotion: reduced,
  signature: {...game.signature},
  inheritance: game.inheritance,
  spores: structuredClone(game.spores),
  hunts: game.enemies.filter(e=>e.hunt).map(e=>({...e.hunt, enemyX:e.x, enemyY:e.y})),
  enemyLessons: [...game.enemyLessons],
  damageTaken: {...game.damageTaken},
  keepsake: game.keepsake,
  vow: game.vow,
  night: game.night.id,
  lured: {...game.lured},
  wisps: game.enemies.filter(e => e.wisp).length,
  goal: game.goal,
  goalProgress: goalProgress(game),
  rerolls: game.rerolls,
  rerollsUsed: game.rerollsUsed,
  relics: [...game.relics],
  relicChoices: [...game.relicChoices],
  encounters: structuredClone(game.encounters),
  swarms: structuredClone(game.swarms),
  audio,
  supplies: game.supplies.map(s => ({
    ...s
  })),
  healing: {
    ...game.healing
  },
  remnants: game.remnants.length,
  gems: game.gems.length,
  characterId: game.characterId,
  experiment: game.experiment,
  experimentProgress: experimentProgress(game),
  profile: structuredClone(profile),
  storageWarning,
  outcome: game.outcome,
  phase: game.phase,
  time: game.time,
  pacing: combatPacing(game),
  kills: game.kills,
  eliteKills: game.eliteKills,
  championsDefeated: [...game.championsDefeated],
  boss: game.enemies.filter(e => e.boss).map(e => ({
    hp: e.hp,
    maxHp: e.maxHp,
    entrance: e.entrance,
    pattern: e.pattern ? {
      ...e.pattern
    } : null
  }))[0] ?? null,
  bossDefeated: game.bossDefeated,
  thorns: game.thorns.length,
  slams: game.enemies.filter(e => e.slam).map(e => ({
    ...e.slam
  })),
  crescents: game.shots.filter(s => s.kind === 'crescent').length,
  effects: game.effects.map(e => e.kind),
  eliteFinish: game.eliteFinish ? { ...game.eliteFinish } : null,
  attackPose: attackPose(game, reduced),
  celebration,
  hurtFeedback: hurtFeedback(game, reduced),
  impacts: game.enemies.filter(e => e.impact && game.time - e.impact.at < .18).map(e => ({ id: e.id, ...e.impact })),
  level: game.level,
  xp: game.xp,
  choices: [...game.choices],
  ranks: {
    ...game.ranks
  },
  player: {
    ...game.player
  },
  burst: {...game.burst,hitIds:[...game.burst.hitIds]},
  landingCombo:structuredClone(game.landingCombo),
  bladeChain: game.swing ? {age:game.swing.age, hitIds:[...(game.swing.hitIds ?? [])], followups:structuredClone(game.swing.followups ?? [])} : null,
  bladeTargets: game.enemies.filter(enemy=>enemy.chainTarget!==undefined).map(enemy=>({id:enemy.id,hp:enemy.hp,x:enemy.x,y:enemy.y})),
  orbitShape:{...game.orbitShape},
  orbitHeads:orbitPositions(game),
  emberHops:game.shots.filter(shot=>shot.hopsLeft!==undefined).map(shot=>({kind:shot.kind,x:shot.x,y:shot.y,life:shot.life,hitIds:[...shot.hitIds],hopsLeft:shot.hopsLeft})),
  growthResumeAt: game.growthResumeAt,
  enemies: game.enemies.length,
  shots: game.shots.length,
  damageDealt: {
    ...game.damageDealt
  }
  };
}
