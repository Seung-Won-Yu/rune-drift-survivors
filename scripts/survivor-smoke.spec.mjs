import { test, expect } from '@playwright/test';
import { BOSS } from '../src/survivor/boss.js';

const pageErrors=new WeakMap();
test.afterEach(async({page})=>{expect(pageErrors.get(page)??[], 'browser runtime errors').toEqual([]);});

const snapshot = page => page.evaluate(() => window.__ASH_QA__.snapshot());
// The lobby opens first and the battlefield art follows; runs and scenes need both.
const artReady = page => page.waitForFunction(() => document.body.dataset.art === 'ready');
const reload = async page => { await page.reload(); await artReady(page); };
const scenario = (page, name) => page.evaluate(name => window.__ASH_QA__.scenario(name), name);

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]){
 test(`an earned next combat style starts through inheritance without repeating discovery at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'record-known-experiment');
  await expect(page.getByRole('button',{name:'이 전투법으로 준비',exact:true})).toBeVisible();
  const before=await snapshot(page);expect(before.profile.inheritances.ash).toBe('sweep');
  await expect(page.locator('.next-experiment')).toContainText('발견한 전투법');
  const action=page.getByRole('button',{name:'이 전투법으로 준비',exact:true});await action.click();
  const prepared=await snapshot(page);expect(prepared.phase).toBe('ready');
  expect(prepared.profile.selected).toBe('ash');expect(prepared.profile.inheritances.ash).toBe('duelist');
  expect(prepared.profile.experiment).toBeNull();expect(prepared.profile.goal).toBeNull();
  expect(prepared.profile.runs).toBe(before.profile.runs);expect(prepared.profile.totalKills).toBe(before.profile.totalKills);
  await expect(page.locator('[data-inheritance="duelist"]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.experiment-plan')).toHaveCount(0);
  await reload(page);await page.getByRole('button',{name:'숲에 들어가기',exact:true}).click();
  const fresh=await snapshot(page);
  expect(fresh.inheritance).toBe('duelist');expect(fresh.experiment).toBeNull();expect(fresh.goal).toBeNull();
  expect(Object.fromEntries(Object.entries(fresh.ranks).filter(([,rank])=>rank>0))).toEqual({sword:1,duelist:1});
  expect(fresh.level).toBe(1);expect(fresh.relics).toEqual([]);expect(fresh.profile.runs).toBe(before.profile.runs);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
 });
}
test('an earned next style remains usable in memory when its save fails',async({page})=>{
 await page.addInitScript(()=>{Storage.prototype.setItem=()=>{throw new Error('quota');};});
 await reload(page);await scenario(page,'record-known-experiment');
 await expect(page.getByRole('button',{name:'이 전투법으로 준비',exact:true})).toBeVisible();const before=await snapshot(page);
 await page.getByRole('button',{name:'이 전투법으로 준비',exact:true}).click();
 await expect(page.locator('.storage-note')).toContainText('기록을 저장하지 못했어요');
 expect((await snapshot(page)).profile.inheritances.ash).toBe('duelist');
 await page.getByRole('button',{name:'숲에 들어가기',exact:true}).click();const fresh=await snapshot(page);
 expect(fresh.inheritance).toBe('duelist');expect(fresh.ranks.duelist).toBe(1);
 expect(fresh.profile.runs).toBe(before.profile.runs);expect(fresh.relics).toEqual([]);
});

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]){
 test(`landing combinations join real secondary weapons and freeze with the field at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);if(viewport.width===740)await page.emulateMedia({reducedMotion:'reduce'});
  await scenario(page,'landing-combo');const before=await snapshot(page);
  await page.keyboard.press('Space');
  await expect.poll(async()=>(await snapshot(page)).landingCombo.orbitAngle,{intervals:[20]}).toBeGreaterThan(0);
  await page.keyboard.press('Escape');const frozen=await snapshot(page);
  expect(frozen.burst.uses).toBe(1);expect(frozen.burst.active).toBe(false);
  expect(frozen.orbitHeads.length).toBe(before.orbitHeads.length);expect(frozen.landingCombo.orbitRemaining).toBeGreaterThan(0);
  expect(frozen.ranks).toEqual(before.ranks);expect(frozen.profile).toEqual(before.profile);
  await page.waitForTimeout(120);const still=await snapshot(page);
  expect(still.landingCombo).toEqual(frozen.landingCombo);expect(still.orbitHeads).toEqual(frozen.orbitHeads);
  await page.keyboard.press('Escape');
  await expect.poll(async()=>{const s=await snapshot(page);return s.damageDealt.ember>0&&s.damageDealt.orbit>0;}).toBe(true);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
 });
}
for(const width of [320,740]){
 test(`a new secondary card explains its landing action without clipping at ${width}`,async({page})=>{
  await page.setViewportSize({width,height:width===740?360:568});await scenario(page,'upgrade');
  const card=page.locator('[data-upgrade="ember"]');await expect(card.locator('[data-combo-hint]')).toContainText('돌파 착지 방향으로 불씨 발사');
  await card.scrollIntoViewIfNeeded();await expect(card).toBeInViewport({ratio:.5});
  expect(await card.locator('.upgrade-change').evaluate(e=>e.scrollHeight<=e.clientHeight)).toBe(true);
  await page.screenshot({path:`output/playwright/survivor/landing-combo-card-${width}.png`});
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
 });
}
test.describe('touch landing combinations',()=>{
 test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 test('the existing thumb breakthrough launches its acquired secondary weapons',async({page})=>{
  await scenario(page,'landing-combo');await page.locator('#burst').tap();
  await expect.poll(async()=>(await snapshot(page)).damageDealt.ember).toBeGreaterThan(0);
  const s=await snapshot(page);expect(s.burst.uses).toBe(1);expect(s.damageDealt.orbit).toBeGreaterThan(0);
 });
});

test('a crowd stamps one crisp copy of each painting instead of shrinking it every frame',async({page})=>{
 await page.goto('/survivor/?qa');
 const result=await page.evaluate(async()=>{
  const {createShelf}=await import('/src/survivor/shelf.js');
  const painting=document.createElement('canvas');painting.width=painting.height=120;
  const paint=painting.getContext('2d');for(let i=0;i<120;i+=12){paint.fillStyle=i%24?'#fff':'#a22';paint.fillRect(i,0,12,120);}
  const screen=document.createElement('canvas');screen.width=screen.height=200;const ctx=screen.getContext('2d',{willReadFrequently:true});
  let made=0;const create=document.createElement.bind(document);document.createElement=(...args)=>{made++;return create(...args);};
  const shelf=createShelf();shelf.fit(1);
  const look=(x,y,lean=0,flip=1)=>{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,200,200);ctx.setTransform(flip,0,0,1,x,y);ctx.rotate(lean);
   shelf.stamp(ctx,painting,-20,-40,40,40);const after=ctx.getTransform();
   return {pixels:[...ctx.getImageData(Math.round(x)-20,Math.round(y)-40,40,40).data].join(),kept:Math.hypot(after.e-x,after.f-y)<1e-3&&ctx.imageSmoothingEnabled};};
  try{
   const whole=look(100,100),between=look(100.4,99.7),many=Array.from({length:60},(_,i)=>look(60+i*.37,90));const standing=made;
   const mirrored=look(100,100,0,-1);look(100,100,.05);look(100,100,-.04);const leaning=made;
   shelf.fit(1);look(100,100);const same=made;shelf.fit(1.5);look(100,100);
   return {same:whole.pixels===between.pixels,kept:[whole,between,mirrored,...many].every(v=>v.kept),painted:/[1-9]/.test(mirrored.pixels),standing,leaning,again:same,resized:made};
  }finally{document.createElement=create;}
 });
 // One copy for standing, one twice the size for leaning, and new ones only for a new window size.
 expect(result).toEqual({same:true,kept:true,painted:true,standing:1,leaning:2,again:2,resized:3});
});

test('a mark every enemy wears is painted once and lands on whole pixels',async({page})=>{
 await page.goto('/survivor/?qa');
 const result=await page.evaluate(async()=>{
  const {createShelf}=await import('/src/survivor/shelf.js');
  const screen=document.createElement('canvas');screen.width=screen.height=120;const ctx=screen.getContext('2d',{willReadFrequently:true});
  let painted=0;const shelf=createShelf();shelf.fit(1);
  const at=(x,y,name='shadow')=>{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,120,120);ctx.setTransform(1,0,0,1,x,y);
   shelf.mark(ctx,name,0,0,20,10,ink=>{painted++;ink.fillStyle='#000';ink.beginPath();ink.ellipse(0,0,10,5,0,0,7);ink.fill();});
   const after=ctx.getTransform(),box=ctx.getImageData(Math.round(x)-12,Math.round(y)-7,24,14).data;
   return {middle:box[(7*24+12)*4+3],kept:Math.hypot(after.e-x,after.f-y)<1e-3};};
  const whole=at(60,60),many=Array.from({length:20},(_,i)=>at(40+i*.37,50)),once=painted;at(60,60,'ring');const named=painted;shelf.fit(2);at(60,60);
  return {kept:[whole,...many].every(m=>m.kept&&m.middle===255),once,named,resized:painted};
 });
 expect(result).toEqual({kept:true,once:1,named:2,resized:3});
});

test('maximum rendered load keeps its budgets while landing combinations turn real rune heads',async({page},testInfo)=>{
 await scenario(page,'stress-expansion');
 const measurement=page.evaluate(()=>new Promise(resolve=>{
  const frames=[];let start=0,last=0;
  const sample=now=>{if(!start)start=now;if(last)frames.push(now-last);last=now;
   if(now-start<12000){requestAnimationFrame(sample);return;}
   frames.sort((a,b)=>a-b);resolve({frames:frames.length,p95:frames[Math.floor(frames.length*.95)]});};
  requestAnimationFrame(sample);
 }));
 await page.keyboard.press('Space');
 await expect.poll(async()=>(await snapshot(page)).landingCombo.orbitAngle,{intervals:[20]}).toBeGreaterThan(0);
 await page.waitForTimeout(4300);await page.keyboard.press('Space');
 await page.waitForTimeout(4300);await page.keyboard.press('Space');
 const timing=await measurement,s=await snapshot(page);
 console.log('landing combination stress',JSON.stringify({timing,burstUses:s.burst.uses}));
 await testInfo.attach('landing-combo-timing.json',{body:JSON.stringify({timing,burstUses:s.burst.uses}),contentType:'application/json'});
 expect(s.burst.uses).toBeGreaterThanOrEqual(2);expect(s.enemies).toBe(160);expect(s.shots).toBeLessThanOrEqual(80);
 expect(s.gems).toBeLessThanOrEqual(240);expect(s.remnants).toBeLessThanOrEqual(32);expect(s.phase).toBe('playing');
 expect(timing.p95).toBeLessThanOrEqual(50+1e-6);
});

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`landing harvest connects a real breakthrough to earned growth at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);
  if(viewport.width===740)await page.emulateMedia({reducedMotion:'reduce'});
  await scenario(page,'burst-harvest');await page.waitForTimeout(300);
  const before=await snapshot(page);expect(before.level).toBe(1);expect(before.xp).toBe(0);
  await expect(page.locator('#burst')).toHaveAttribute('title',/주변의 경험치/);
  await page.keyboard.press('Space');
  await expect.poll(async()=>(await snapshot(page)).phase,{timeout:4000}).toBe('upgrade');
  const earned=await snapshot(page);expect(earned.level).toBe(2);expect(earned.kills).toBe(3);
  expect(earned.burst.active).toBe(false);expect(earned.burst.uses).toBe(1);expect(earned.player.x).toBeCloseTo(120);
  expect(earned.player.hp).toBe(before.player.hp);expect(earned.profile).toEqual(before.profile);
  await page.keyboard.press('Space');await page.waitForTimeout(100);
  expect((await snapshot(page)).ranks).toEqual(earned.ranks);expect((await snapshot(page)).time).toBe(earned.time);
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
  await page.screenshot({path:`output/playwright/survivor/burst-harvest-growth-${viewport.width}.png`});
 });
}

test.describe('touch landing harvest',()=>{
 test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 test('a thumb breakthrough pulls existing loot into its next choice',async({page})=>{
  await scenario(page,'burst-harvest');await page.locator('#burst').tap();
  await expect.poll(async()=>(await snapshot(page)).phase).toBe('upgrade');
  const earned=await snapshot(page);expect(earned.level).toBe(2);expect(earned.burst.uses).toBe(1);
  expect(earned.kills).toBe(3);await expect(page.locator('[data-upgrade]')).toHaveCount(3);
 });
});

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 for(const [family,branches] of [['sword',['sweep','duelist']],['ember',['wildfire','detonation']],['orbit',['bulwark','horizon']]]) {
  test(`started secondary ${family} previews its next combat fork without buying it at ${viewport.width}`,async({page})=>{
   await page.setViewportSize(viewport);await scenario(page,`continuation-${family}`);
   const before=await snapshot(page),card=page.locator(`[data-upgrade="${family}"]`);
   expect(before.choices[0]).toBe(family);expect(before.ranks[family]).toBe(1);
   await expect(card.locator('.recipe-link')).toContainText('2단계 · 레벨 3부터 전투법 후보');
   const trigger=page.locator('[data-preview-branches]');await expect(trigger).toContainText('전투법 보기');
   await expect(trigger).toBeInViewport({ratio:1});await trigger.click();
   const dialog=page.getByRole('dialog',{name:'전투법 비교'});await expect(dialog).toBeVisible();
   expect(await dialog.locator('[data-demo-branch]').evaluateAll(els=>els.map(el=>el.dataset.demoBranch))).toEqual(branches);
   await dialog.getByRole('tab').last().click();await expect(dialog.locator('canvas')).toHaveAttribute('data-branch',branches[1]);
   await page.waitForTimeout(120);const unchanged=await snapshot(page);
   for(const key of ['phase','time','ranks','choices','xp','player','profile','rerolls'])expect(unchanged[key]).toEqual(before[key]);
   await page.keyboard.press('Escape');await expect(trigger).toBeFocused();
   expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
   await page.screenshot({path:`output/playwright/survivor/secondary-fork-${family}-${viewport.width}.png`});
   await card.scrollIntoViewIfNeeded();await card.press('Enter');
   const selected=await snapshot(page);expect(selected.ranks[family]).toBe(2);
   expect(branches.every(key=>selected.ranks[key]===0)).toBe(true);expect(selected.phase).toBe('playing');
  });
 }
}

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
 test(`ordinary opening choices lead into a breakable swarm and earned harvest at ${viewport.width}`,async({page})=>{
  test.setTimeout(90_000);
  await page.setViewportSize(viewport);
  await page.evaluate(()=>window.__ASH_QA__.prepareRun('ash','blade',42));
  await page.getByRole('button',{name:'숲에 들어가기',exact:true}).click();
  await expect.poll(async()=>!!(await snapshot(page)).swarms.active,{timeout:45_000}).toBe(true);
  const arrival=await snapshot(page);
  expect(arrival.time).toBeLessThan(25);expect(arrival.ranks.sweep).toBe(1);expect(arrival.ranks.sword).toBeGreaterThanOrEqual(2);
  await expect(page.locator('#phase-label')).toContainText('무리 돌파');
  // The pilot can open/resolve a growth choice between frames. The visible
  // pause control waits for the field to be interactive before clicking.
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  await expect(page.getByRole('button',{name:'전투 계속하기',exact:true})).toBeVisible();
  const paused=await snapshot(page);expect(paused.phase).toBe('paused');
  await page.waitForTimeout(150);const still=await snapshot(page);
  expect(still.time).toBe(paused.time);expect(still.swarms).toEqual(paused.swarms);
  await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
  await expect.poll(async()=>(await snapshot(page)).swarms.cleared,{timeout:40_000}).toBe(1);
  await expect(page.locator('#phase-label')).toContainText('경험치 수확');
  const cleared=await snapshot(page);expect(cleared.kills).toBeGreaterThanOrEqual(14);expect(cleared.swarms.active).toBeNull();
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
  await page.screenshot({path:`output/playwright/survivor/flow-harvest-${viewport.width}.png`});
 });
}

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 for(const [weapon,branches] of [['sword',['sweep','duelist']],['ember',['wildfire','detonation']],['orbit',['bulwark','horizon']]]) {
  test(`branch comparison demonstrates ${weapon} without choosing or advancing the run at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);await scenario(page,`branch-${weapon}`);
    const before=await snapshot(page),trigger=page.locator('[data-preview-branches]');
    await expect(trigger).toBeInViewport({ratio:1});await trigger.click();
    const dialog=page.getByRole('dialog',{name:'전투법 비교'});
    await expect(dialog).toBeVisible();await expect(dialog.getByRole('button',{name:'미리보기 닫기'})).toBeFocused();
    await expect(dialog.getByRole('button',{name:'선택 화면으로'})).toBeInViewport({ratio:1});
    const tabs=dialog.getByRole('tab');await expect(tabs).toHaveCount(2);
    const initialFrame=await dialog.locator('canvas').evaluate(el=>el.toDataURL());
    await page.waitForTimeout(250);
    expect(await dialog.locator('canvas').evaluate(el=>el.toDataURL())).not.toBe(initialFrame);
    for(let i=0;i<branches.length;i++) {
      await tabs.nth(i).click();await expect(tabs.nth(i)).toHaveAttribute('aria-selected','true');
      await expect(dialog.locator('canvas')).toHaveAttribute('data-branch',branches[i]);
      const size=await dialog.locator('canvas').boundingBox();expect(size.width).toBeGreaterThan(150);expect(size.height).toBeGreaterThanOrEqual(110);
      expect(await dialog.locator('canvas').evaluate(el=>el.width>0 && el.height>0)).toBe(true);
      if(viewport.width===320) {
        const scene=await dialog.locator('.branch-demo-scene').boundingBox(),copy=await dialog.locator('.branch-demo-copy').boundingBox();
        expect(scene.y+scene.height+8).toBeLessThanOrEqual(copy.y);
      }
    }
    await tabs.last().focus();await page.keyboard.press('ArrowRight');
    await expect(tabs.first()).toBeFocused();await expect(tabs.first()).toHaveAttribute('aria-selected','true');
    await page.keyboard.press('1');await page.keyboard.press('p');
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(200);
    const after=await snapshot(page);
    for(const key of ['phase','time','level','xp','ranks','choices','player','profile','rerolls']) expect(after[key]).toEqual(before[key]);
    expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
    await page.screenshot({path:`output/playwright/survivor/branch-preview-${weapon}-${viewport.width}.png`,animations:'disabled'});
    await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(trigger).toBeFocused();
    await trigger.press('Enter');await expect(dialog).toBeVisible();await expect(dialog.locator('canvas')).toHaveCount(1);
    await dialog.getByRole('button',{name:'선택 화면으로'}).click();await expect(trigger).toBeFocused();
    await page.locator(`[data-upgrade="${branches[0]}"]`).click();expect((await snapshot(page)).ranks[branches[0]]).toBe(1);
    await expect(page.locator('.branch-preview')).toHaveCount(0);
  });
 }
}

test('reduced motion keeps branch comparison still and restores the selection focus',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await scenario(page,'branch-ember');
 await page.locator('[data-preview-branches]').click();
 const dialog=page.getByRole('dialog',{name:'전투법 비교'});
 await expect(dialog).toContainText('정지 장면');
 const before=await dialog.locator('canvas').evaluate(el=>el.toDataURL());
 await page.waitForTimeout(250);
 expect(await dialog.locator('canvas').evaluate(el=>el.toDataURL())).toBe(before);
 await page.setViewportSize({width:740,height:360});
 await expect.poll(()=>dialog.locator('canvas').evaluate(el=>el.width===Math.round(el.clientWidth*Math.min(devicePixelRatio,2)) && el.height===Math.round(el.clientHeight*Math.min(devicePixelRatio,2)))).toBe(true);
 const rotated=await dialog.locator('canvas').evaluate(el=>el.toDataURL());
 await page.waitForTimeout(100);expect(await dialog.locator('canvas').evaluate(el=>el.toDataURL())).toBe(rotated);
 await page.keyboard.press('Shift+Tab');await expect(dialog.getByRole('button',{name:'선택 화면으로'})).toBeFocused();
 await page.keyboard.press('Tab');await expect(dialog.getByRole('button',{name:'미리보기 닫기'})).toBeFocused();
 await page.keyboard.press('Escape');await expect(page.locator('[data-preview-branches]')).toBeFocused();
 expect((await snapshot(page)).phase).toBe('upgrade');
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
 test(`pinned goal guides growth and pause without changing the offered build at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);
  await page.locator('[data-open-codex]').click();
  await page.locator('[data-codex-entry="evolution:comet"]').click();await page.locator('[data-codex-goal]').click();
  await page.locator('[data-close-codex]').click();await page.locator('#start-game').click();
  await scenario(page,'goal-comet');
  const before=await snapshot(page),guide=page.locator('.goal-guidance');
  await expect(guide).toContainText('잿불 혜성');await expect(guide).toContainText('추적 불씨 1/3');
  await expect(guide).toContainText('가벼운 발걸음 0/1');await expect(guide).toContainText('정예 처치 0/1');
  await expect(guide).not.toContainText('여명의 검');await expect(guide).toBeInViewport({ratio:1});
  await expect(page.locator('[data-upgrade="fleet"] .experiment-badge')).toHaveText('이번 판의 목표 · 재료');
  await expect(page.locator('[data-upgrade="sword"] .experiment-badge')).toHaveCount(0);
  expect(await page.locator('.choice-list').evaluate(el=>el.clientHeight)).toBeGreaterThanOrEqual(44);
  if(viewport.width===1280) for(const label of await page.locator('.pick-label').all()) await expect(label).toBeInViewport({ratio:1});
  await page.screenshot({path:`output/playwright/survivor/goal-guidance-${viewport.width}.png`,animations:'disabled'});
  await page.locator('[data-upgrade="fleet"]').click();await page.keyboard.press('Escape');
  const after=await snapshot(page);
  expect(after.ranks.fleet).toBe(1);expect(after.ranks.ember).toBe(before.ranks.ember);expect(after.profile.discoveries).toEqual(before.profile.discoveries);
  await expect(guide).toContainText('가벼운 발걸음 1/1');await expect(guide).toContainText('잿불 혜성');
  await expect(page.locator('#resume-game')).toBeInViewport({ratio:1});
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
  await page.locator('#resume-game').click();expect((await snapshot(page)).goal).toBe('evolution:comet');
  await scenario(page,'overflow');await page.locator('[data-upgrade]').first().click();
  await expect(page.locator('.previous-choice')).toBeVisible();
  await expect(page.locator('.goal-guidance')).toContainText('잿불 혜성');
  expect(await page.locator('.choice-list').evaluate(el=>el.clientHeight)).toBeGreaterThanOrEqual(44);
  await expect(page.locator('[data-reroll]')).toBeInViewport({ratio:1});
 });
}

test('a completed or changed target is explained in pause without promising another choice',async({page})=>{
 await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,goal:'branch:sweep'})));await reload(page);
 await scenario(page,'branch-sword');await expect(page.locator('.goal-guidance')).toContainText('지금 선택 가능');
 await page.locator('[data-upgrade="duelist"]').click();await page.keyboard.press('Escape');
 await expect(page.locator('.goal-guidance')).toContainText('다른 전투법 선택');
 await expect(page.locator('.goal-guidance')).toContainText('다음 판');
 await expect(page.locator('.goal-guidance .recipe-parts')).toHaveCount(0);
 await scenario(page,'branch-sword');await page.locator('[data-upgrade="sweep"]').click();await page.keyboard.press('Escape');
 await expect(page.locator('.goal-guidance')).toContainText('목표 달성');
 await expect(page.locator('.goal-guidance')).toContainText('한 판을 마치면 도감에 기록');
 expect((await snapshot(page)).profile.buildDiscoveries).toEqual([]);
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
  test(`departure comparisons match selected equipment and remain visible at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,selected:'grove',bestTime:300,totalKills:500,wins:1,altarRuns:1,buildDiscoveries:['sweep','wildfire'],discoveries:['dawn'],keepsake:'crown'})));
    await reload(page);
    const before=await snapshot(page), stat=key=>page.locator(`[data-departure-stat="${key}"]`);
    for(const [id,hp,speed] of [['ash',115,160],['ember',110,176],['grove',140,148]]) {
      await page.locator(`[data-character="${id}"]`).click();
      await expect(stat('hp')).toHaveText(String(hp));await expect(stat('speed')).toHaveText(String(speed));
      await expect(page.locator('.departure-stats')).toBeInViewport({ratio:1});
    }
    await page.locator('[data-preparation-tab="keepsake"]').click();
    const seed=page.locator('[data-keepsake="seed"]');
    await expect(seed).toContainText('140 → 115');await expect(seed).toContainText('148 → 156');await expect(seed).toContainText('64 → 92');
    await seed.click();await expect(seed).toBeFocused();
    await expect(seed.locator('.keepsake-comparison')).toHaveCount(0);
    await expect(stat('hp')).toHaveText('115');await expect(stat('magnet')).toHaveText('92');
    await expect(page.locator('[data-keepsake="crown"]')).toContainText('115 → 140');
    await page.screenshot({path:`output/playwright/survivor/preparation-comparison-${viewport.width}.png`,animations:'disabled'});
    await page.locator('[data-keepsake="bookmark"]').click();
    await page.locator('[data-preparation-tab="vow"]').click();
    await expect(page.locator('[data-vow="mist"] .vow-growth')).toContainText('첫 60초 획득 경험치 +35% · 이후 +15%');
    await page.locator('[data-vow="mist"]').click();
    await page.locator('[data-preparation-tab="keepsake"]').click();
    await expect(page.locator('[data-keepsake="bookmark"]')).toContainText('첫 60초 획득 경험치 +35% · 이후 +15%');
    await reload(page);
    expect((await snapshot(page)).profile.runs).toBe(before.profile.runs);
    expect((await snapshot(page)).profile.history).toEqual(before.profile.history);
    await expect(stat('hp')).toHaveText('125');
    await expect(page.locator('#start-game')).toBeInViewport({ratio:1});
    await expect(page.locator('.companion-roster')).toBeInViewport({ratio:1});
    expect(await page.locator('.preparation-editor').evaluate(el=>el.clientHeight)).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
    await page.locator('#start-game').click();
    const started=await snapshot(page);expect(started.phase).toBe('playing');expect(started.vow).toBe('mist');expect(started.keepsake).toBe('bookmark');
    expect(started.player.maxHp).toBe(125);expect(started.ranks.orbit).toBe(1);expect(started.level).toBe(1);
  });
}

for (const width of [1280,320]) {
  test(`ember build rewards and next evolution stay truthful at ${width}px`, async ({page}) => {
    await page.setViewportSize({width,height:720});await scenario(page,'ember-coal');
    const before=await snapshot(page);
    const coal=page.locator('[data-relic="coal"]');
    await expect(coal).toContainText('22 → 33');
    expect(await coal.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(2);
    await coal.click();
    await expect(page.locator('#reward-notice')).toContainText('22 → 33');
    await expect(page.locator('#evolution-hint')).toContainText('보유 무기 진화 완료');
    await expect(page.locator('#evolution-hint')).not.toHaveClass(/is-ready/);
    await page.keyboard.press('Escape');
    await page.getByText('이번 판의 효과와 성장 기록',{exact:true}).click();
    await expect(page.locator('#pause-equipment')).toContainText('연소 초당 33');
    const after=await snapshot(page);
    expect(after.ranks).toEqual(before.ranks);
    expect(after.relics).toContain('coal');
    expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
  });
}

for (const viewport of [{width:1280,height:720},{width:320,height:568},{width:640,height:360}]) {
  test(`app settings stay modal, persistent and separate from progression at ${viewport.width}`, async ({page}) => {
    await page.setViewportSize(viewport);
    const before = await snapshot(page);
    await page.locator('[data-app-settings]').click();
    const dialog = page.getByRole('dialog', {name:'게임 설정'});
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button',{name:'설정 닫기'})).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(()=>!!document.activeElement.closest('dialog'))).toBe(true);
    await dialog.locator('[data-preference="damageNumbers"]').uncheck();
    await dialog.locator('[data-preference="motion"]').selectOption('reduced');
    await expect(dialog.locator('[data-preference-status]')).toContainText('기억했어요');
    await expect(page.locator('body')).toHaveClass(/reduce-motion/);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('[data-app-settings]')).toBeFocused();
    expect((await snapshot(page)).profile).toEqual(before.profile);
    expect((await snapshot(page)).phase).toBe('ready');
    await page.locator('[data-open-codex]').click();
    await page.locator('[data-app-settings]').click();
    await expect(dialog.locator('[data-preference="damageNumbers"]')).not.toBeChecked();
    await dialog.getByRole('button',{name:'설정 닫기'}).click();
    await expect(page.locator('.is-codex')).toBeVisible();
    await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
    await page.locator('#start-game').click();
    await page.keyboard.press('Escape');
    await page.locator('[data-pause-tab="settings"]').click();
    await expect(page.locator('[data-preference="damageNumbers"]')).not.toBeChecked();
    await expect(page.locator('[data-preference="motion"]')).toHaveValue('reduced');
    expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
  });
}
test('app navigation preserves mission focus and distinct editor disclosure state', async ({page}) => {
  await page.locator('.companion-guide summary').click();
  await page.locator('[data-preparation-tab="keepsake"]').click();
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await page.locator('.journey-board summary').click();
  await page.locator('[data-open-codex]').click();
  await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
  await expect(page.locator('#prepare-keepsake')).toBeVisible();
  await page.locator('[data-preparation-tab="inheritance"]').click();
  await expect(page.locator('.companion-guide')).toHaveAttribute('open','');
  await page.locator('.camp-mission').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.camp-mission')).toBeFocused();
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await expect(page.locator('.mastery-board')).toHaveAttribute('open','');
  await expect(page.locator('.journey-board')).not.toHaveAttribute('open','');
});
test('app fullscreen reflects browser state and handles a rejected request', async ({page}) => {
  const button=page.locator('[data-app-fullscreen]');
  test.skip(!await button.isVisible(), 'Fullscreen is unavailable in this browser.');
  await button.click();
  await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(true);
  await expect(button).toHaveAttribute('aria-label','전체 화면 종료');
  await button.click();
  await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(false);
  await expect(button).toHaveAttribute('aria-pressed','false');
  await page.locator('[data-open-codex]').click();
  await button.click();
  await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(false);
  await expect(page.locator('.is-codex')).toBeVisible();
  await page.evaluate(()=>{ document.documentElement.requestFullscreen=()=>Promise.reject(new Error('Unavailable')); });
  await button.click();
  await expect(page.locator('[data-app-status]')).toContainText('열 수 없어요');
  await expect(button).toHaveAttribute('aria-pressed','false');
});

test.describe('rendered combat priorities',()=>{
  test.use({deviceScaleFactor:2});
  test('a wide sword strike reaches through the crowd while leaving the sector mostly open',async({page})=>{
    const result=await page.evaluate(async()=>{
      const {createRenderer,createArt}=await import('/src/survivor/render.js'),{createGame}=await import('/src/survivor/game.js');
      const canvas=document.createElement('canvas');canvas.style.cssText='width:800px;height:680px';document.body.append(canvas);
      const renderer=createRenderer(canvas,await createArt('/').rest()),g=createGame(42);g.phase='paused';
      const ctx=canvas.getContext('2d',{willReadFrequently:true});renderer.render(g);const beforePixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      g.effects=[{kind:'slash',x:0,y:0,angle:0,range:240,halfAngle:2.15,branch:'sweep',empowered:true,life:.22,age:.06}];
      const before=JSON.stringify(g),{scale}=renderer.render(g),after=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let radius=0,count=0;const ratio=canvas.width/800;
      for(let i=0;i<after.length;i+=4)if(Math.abs(after[i]-beforePixels[i])+Math.abs(after[i+1]-beforePixels[i+1])+Math.abs(after[i+2]-beforePixels[i+2])>8){
        count++;const x=(i/4)%canvas.width,y=Math.floor(i/4/canvas.width);
        radius=Math.max(radius,Math.hypot((x-canvas.width/2)/ratio/scale,(y-canvas.height*.53)/ratio/scale+28));
      }
      canvas.remove();return {radius,count,coverage:count/(ratio*scale)**2/(Math.PI*240**2),unchanged:before===JSON.stringify(g)};
    });
    expect(result.count).toBeGreaterThan(30);expect(result.radius).toBeGreaterThan(170);expect(result.radius).toBeLessThan(242);
    expect(result.coverage).toBeLessThan(.15);expect(result.unchanged).toBe(true);
  });
  test('authored poses decode, keep planted feet and give a distinct leap and grounded death',async({page})=>{
    const result=await page.evaluate(async()=>{
      const {createArt}=await import('/src/survivor/render.js');
      const arrived=[],art=await createArt('/',key=>arrived.push(key)).rest(),draw=art.actor;
      const canvas=document.createElement('canvas');canvas.width=400;canvas.height=300;const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const capture=(key,index,flip=false,flash=false)=>{
        ctx.clearRect(0,0,400,300);draw(ctx,key,index,200,250,{flip,flash});
        const data=ctx.getImageData(0,0,400,300).data;let hash=0,bottom=0,top=300,left=400,right=0,light=0,count=0;
        for(let y=0;y<300;y++)for(let x=0;x<400;x++){const p=(y*400+x)*4;if(data[p+3]<128)continue;
          hash=(Math.imul(hash,31)+data[p]+data[p+1]*3+data[p+2]*7)>>>0;light+=data[p]+data[p+1]+data[p+2];count++;bottom=Math.max(bottom,y);top=Math.min(top,y);left=Math.min(left,x);right=Math.max(right,x);}
        return {hash,bottom,top,left,right,light:light/count};
      };
      let allocations=0;const create=document.createElement.bind(document);
      document.createElement=(...args)=>{allocations++;return create(...args);};
      try {
        for(const key of Object.keys(art.motion))for(let index=0;index<24;index++) {
          if(key==='ash'&&[12,13].includes(index))continue;
          draw(ctx,key,index,200,250,{flash:true});
        }
      } finally { document.createElement=create; }
      return {arrived,allocations,cacheBytes:draw.cacheBytes(),actors:Object.keys(art.motion).map(key=>({key,walk:Array.from({length:key==='boss'?4:8},(_,i)=>capture(key,i)),death:capture(key,23),ready:capture(key,0),flip:capture(key,0,true),hit:capture(key,0,false,true)})),leap:capture('hound',12)};
    });
    expect(result.arrived).toEqual(['ground','props','mushroom','hound','giant','ash','ember','grove','boss']);
    expect(result.allocations,'all pose canvases are ready before combat').toBe(0);
    expect(result.cacheBytes,'all six actors fit the retained RGBA pose budget').toBeLessThan(50*1024**2);
    console.log('authored pose cache MiB',(result.cacheBytes/1024**2).toFixed(2));
    for(const actor of result.actors){
      expect(new Set(actor.walk.map(p=>p.hash)).size,actor.key).toBeGreaterThanOrEqual(actor.key==='boss'?4:6);
      expect(Math.max(...actor.walk.map(p=>p.bottom))-Math.min(...actor.walk.map(p=>p.bottom)),actor.key).toBeLessThanOrEqual(2);
      expect(actor.death.bottom-actor.death.top,actor.key).toBeLessThan(actor.ready.bottom-actor.ready.top);
      expect(Math.abs(actor.ready.left+actor.flip.right-399),actor.key).toBeLessThanOrEqual(1);
      expect(actor.hit.light,actor.key).toBeGreaterThan(actor.ready.light+20);
      expect([actor.hit.left,actor.hit.right,actor.hit.top,actor.hit.bottom],actor.key).toEqual([actor.ready.left,actor.ready.right,actor.ready.top,actor.ready.bottom]);
      expect(actor.death.left).toBeGreaterThan(80);expect(actor.death.right).toBeLessThan(320);
    }
    expect(result.leap.bottom).toBeLessThan(247);
  });
  for(const viewport of [{width:1280,height:720},{width:320,height:740}]){
    test(`player body survives front-row enemies and friendly effects at ${viewport.width}px`,async({page})=>{
      await page.setViewportSize(viewport);
      const result=await page.evaluate(async()=>{
        const {createRenderer,createArt}=await import('/src/survivor/render.js');
        const {createGame,spawnEnemy}=await import('/src/survivor/game.js');
        const canvas=document.createElement('canvas');canvas.style.cssText=`width:${innerWidth}px;height:${innerHeight}px;position:absolute;left:0;top:0`;
        document.body.append(canvas);const renderer=createRenderer(canvas,await createArt('/').rest());
        const g=createGame(42);g.phase='paused';g.player.invincible=0;
        const capture=()=>{const {scale}=renderer.render(g);const dpr=canvas.width/innerWidth;
          return [...canvas.getContext('2d').getImageData(Math.round(canvas.width/2),Math.round(canvas.height*.53-65*scale*dpr),4,4).data];};
        const clear=capture();const e=spawnEnemy(g,2,false,{x:0,y:12});e.speed=0;
        g.effects.push({kind:'ember-burst',x:0,y:-65,range:90,age:.1,life:.4});
        const before=JSON.stringify(g),overlap=capture();canvas.remove();
        return {clear,overlap,unchanged:before===JSON.stringify(g)};
      });
      expect(result.overlap).toEqual(result.clear);expect(result.unchanged).toBe(true);
    });
    test(`area and boss danger edges remain above occluding actors and effects at ${viewport.width}px`,async({page})=>{
      await page.setViewportSize(viewport);
      const checks=await page.evaluate(async()=>{
        const {createRenderer,createArt}=await import('/src/survivor/render.js');
        const {createGame,spawnEnemy,spawnBoss,spawnChampion,SLAM}=await import('/src/survivor/game.js');
        const {CHAMPION_SPORE}=await import('/src/survivor/champions.js');
        const {GIANT,SPORE}=await import('/src/survivor/enemies.js');const {BOSS}=await import('/src/survivor/boss.js');
        const canvas=document.createElement('canvas');canvas.style.cssText=`width:${innerWidth}px;height:${innerHeight}px;position:absolute;left:0;top:0`;
        document.body.append(canvas);const renderer=createRenderer(canvas,await createArt('/').rest()),ctx=canvas.getContext('2d'),checks=[];
        for(const kind of ['giant','elite','spore','royal-spore','charge','thorns']){
          const g=createGame(42);g.phase='paused';g.player.invincible=0;let point;
          if(kind==='giant'||kind==='elite'){
            const rule=kind==='elite'?SLAM:GIANT,e=spawnEnemy(g,2,kind==='elite',{x:-140,y:-90});
            e.slam={x:0,y:0,age:rule.windup*.65,hit:false};point={x:rule.radius,y:0};
          }else if(kind==='spore'||kind==='royal-spore'){const rule=kind==='spore'?SPORE:CHAMPION_SPORE;g.spores=[{x:90,y:0,age:rule.windup*.65,royal:kind==='royal-spore'}];point={x:90+rule.radius,y:0};}
          else{
            const boss=spawnBoss(g);Object.assign(boss,{x:-200,y:-150,entrance:0,pattern:{kind,x:0,y:0,angle:0,age:BOSS.windup*.65}});
            point={x:100,y:kind==='charge'?BOSS.chargeWidth/2:0};
          }
          const patch=()=>{const {scale}=renderer.render(g),dpr=canvas.width/innerWidth;
            return [...ctx.getImageData(Math.round(canvas.width/2+point.x*scale*dpr)-4,Math.round(canvas.height*.53+point.y*scale*dpr)-4,9,9).data];};
          const clear=patch();let brightest=0;
          for(let i=0;i<clear.length;i+=4)if(clear[i]+clear[i+1]+clear[i+2]>clear[brightest]+clear[brightest+1]+clear[brightest+2])brightest=i;
          const e=spawnEnemy(g,2,false,{x:point.x,y:point.y+20});e.speed=0;
          g.effects.push({kind:'ember-burst',...point,range:90,age:.1,life:.4});
          const before=JSON.stringify(g),overlap=patch();
          checks.push({kind,error:Math.max(...[0,1,2].map(c=>Math.abs(clear[brightest+c]-overlap[brightest+c]))),unchanged:before===JSON.stringify(g)});
        }
        canvas.remove();return checks;
      });
      for(const check of checks){expect(check.error,check.kind).toBeLessThanOrEqual(3);expect(check.unchanged,check.kind).toBe(true);}
    });
  }
  test('number clutter stays bounded after clearing a crowd and keeps small hit groups intact',async({page})=>{
    const result=await page.evaluate(async()=>{
      const {createRenderer,createArt}=await import('/src/survivor/render.js');const {createGame,spawnEnemy}=await import('/src/survivor/game.js');
      const canvas=document.createElement('canvas');canvas.style.cssText='width:800px;height:680px;position:absolute;left:0;top:0';document.body.append(canvas);
      const renderer=createRenderer(canvas,await createArt('/').rest()),ctx=canvas.getContext('2d'),draw=ctx.fillText.bind(ctx);let numbers=[];
      ctx.fillText=(text,...args)=>{if(/^\d+$/.test(String(text)))numbers.push(Number(text));return draw(text,...args);};
      const g=createGame(42);g.phase='paused';
      for(let i=0;i<20;i++)g.effects.push({kind:'damage',x:i*4,y:0,text:i+1,tone:'#ffe0a0',age:.1,life:.55});
      renderer.render(g);const sparse=[...numbers];numbers=[];
      for(let i=0;i<12;i++)spawnEnemy(g,0,false,{x:i*3,y:80});
      const before=JSON.stringify(g);renderer.render(g);const crowded=[...numbers],unchanged=before===JSON.stringify(g);
      g.enemies=[];numbers=[];renderer.render(g);const restored=[...numbers];
      g.effects=g.effects.slice(0,3);numbers=[];renderer.render(g);const few=[...numbers];
      canvas.remove();return {sparse,crowded,restored,few,unchanged};
    });
    expect(result.sparse).toEqual([1,2,3,4,5,6,7,8]);expect(result.crowded).toEqual(result.sparse);
    expect(result.restored).toEqual(result.sparse);expect(result.unchanged).toBe(true);
    expect(result.few).toEqual([1,2,3]);
  });
});

test.beforeEach(async ({ page }) => {
  const errors=[];pageErrors.set(page,errors);page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/survivor/?qa');
  await expect(page.getByRole('button', { name: '숲에 들어가기' })).toBeVisible();
  await artReady(page);
});

for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
  test(`discovered inheritance is selectable, saved per companion and ready at departure ${viewport.width}`, async ({page}) => {
    await page.setViewportSize(viewport);
    await expect(page.locator('[data-inheritance="sweep"]')).toBeDisabled();
    await page.evaluate(() => localStorage.setItem('ash-profile-v1', JSON.stringify({version:1,bestTime:90,totalKills:230,buildDiscoveries:['sweep','wildfire']})));
    await reload(page);
    await page.locator('[data-inheritance="sweep"]').click();
    await expect(page.locator('[data-inheritance="sweep"]')).toHaveAttribute('aria-pressed','true');
    expect((await snapshot(page)).ranks.sweep).toBe(1);
    await reload(page);expect((await snapshot(page)).inheritance).toBe('sweep');
    await page.locator('[data-character="ember"]').click();expect((await snapshot(page)).inheritance).toBeNull();
    await page.locator('[data-open-codex]').click();
    await page.locator('[data-codex-entry="branch:wildfire"]').click();
    await page.locator('[data-prepare-inheritance="wildfire"]').click();
    expect((await snapshot(page)).inheritance).toBe('wildfire');
    await expect(page.locator('[data-preparation-tab="inheritance"]')).toContainText('번지는 불꽃');
    await page.locator('[data-character="ash"]').click();expect((await snapshot(page)).inheritance).toBe('sweep');
    const layout=await page.evaluate(()=>({outer:document.documentElement.scrollHeight-innerHeight,start:document.getElementById('start-game').getBoundingClientRect().bottom,height:innerHeight}));
    expect(layout.outer).toBeLessThanOrEqual(1);expect(layout.start).toBeLessThanOrEqual(layout.height);
    await page.screenshot({path:`output/playwright/survivor/rhythm-camp-${viewport.width}.png`});
    await page.getByRole('button',{name:'숲에 들어가기'}).click();
    await expect(page.locator('#signature-control-name')).toHaveText('결의 검격');
    await expect(page.locator('#signature-control-state')).toHaveText(/^\d+%$/);
    await page.screenshot({path:`output/playwright/survivor/rhythm-hud-${viewport.width}.png`});
    await page.getByRole('button',{name:'일시정지',exact:true}).click();
    const frozen=await snapshot(page);await page.waitForTimeout(250);expect((await snapshot(page)).signature).toEqual(frozen.signature);
    await page.screenshot({path:`output/playwright/survivor/rhythm-${viewport.width}.png`});
  });
}

test('codex goal persists, marks eligible growth, records on defeat and completes companion mastery', async ({page}) => {
  await page.evaluate(() => localStorage.setItem('ash-profile-v1', JSON.stringify({version:1, wins:1, bestTime:280, totalKills:400, characters:{ash:{wins:1, branches:['duelist'], evolved:true}}, buildDiscoveries:['duelist'], discoveries:['dawn']})));
  await reload(page);
  await page.locator('[data-open-codex]').click();
  await page.locator('[data-codex-entry="branch:sweep"]').click();
  await page.locator('[data-codex-goal]').focus(); await page.keyboard.press('Enter');
  await expect(page.locator('[data-codex-goal]')).toHaveAttribute('aria-pressed', 'true');
  expect((await snapshot(page)).profile.goal).toBe('branch:sweep');
  await page.locator('[data-close-codex]').click();
  await expect(page.locator('.experiment-plan')).toContainText('반월 검법');
  await reload(page); expect((await snapshot(page)).goal).toBe('branch:sweep');
  await page.getByRole('button', {name:'숲에 들어가기'}).click();
  await scenario(page, 'branch-sword');
  await expect(page.locator('[data-upgrade="sweep"] .experiment-badge')).toContainText('이번 판의 목표');
  await expect(page.locator('[data-upgrade="duelist"] .experiment-badge')).toHaveCount(0);
  await page.locator('[data-upgrade="sweep"]').click();
  await expect(page.locator('#evolution-hint')).toContainText('반월 검법 달성');
  await scenario(page, 'record-experiment');
  await expect(page.locator('[data-result-preparation="journal"]')).toContainText('숙련 완료');
  const result = await snapshot(page);
  expect(result.profile.goal).toBeNull(); expect(result.profile.characters.ash.branches).toEqual(['duelist', 'sweep']);
  await page.getByRole('button',{name:'출발 준비',exact:true}).click();
  await expect(page.locator('.mastery-board summary')).toContainText('3/3'); expect((await snapshot(page)).rerolls).toBe(2);
  await page.locator('[data-preparation-tab="vow"]').click(); await page.locator('[data-vow="mist"]').click(); expect((await snapshot(page)).vow).toBe('mist');
  await reload(page); expect((await snapshot(page)).vow).toBe('mist'); expect((await snapshot(page)).rerolls).toBe(2);
});

test('tracked relic highlights only its promised offer and stays unrecorded until the journey ends', async ({page}) => {
  await scenario(page, 'event-altar');
  await page.getByRole('button', {name:'보상 보기'}).click();
  const promised = (await snapshot(page)).encounters[0].rewards;
  const key = promised.find(id => ['dew', 'briar'].includes(id)); expect(key).toBeTruthy();
  await scenario(page, 'record-unlock');
  await page.getByRole('button', {name:'출발 준비',exact:true}).click();
  await page.locator('[data-open-codex]').click();
  await page.locator(`[data-codex-entry="relic:${key}"]`).click(); await page.locator('[data-codex-goal]').click();
  await page.locator('[data-close-codex]').click();
  await page.getByRole('button', {name:'숲에 들어가기'}).click(); await scenario(page, 'event-altar');
  await expect(page.locator('[data-relic]')).toHaveCount(3, {timeout:15000});
  expect((await snapshot(page)).relicChoices).toEqual(promised);
  await expect(page.locator('.goal-guidance')).toContainText('지금 선택 가능');
  await expect(page.locator('.goal-guidance')).toHaveAttribute('data-goal-offered','true');
  await expect(page.locator(`[data-relic="${key}"] .experiment-badge`)).toContainText('이번 판의 목표');
  await expect(page.locator('[data-relic] .experiment-badge')).toHaveCount(1);
  await page.locator(`[data-relic="${key}"]`).click();
  const selected = await snapshot(page); expect(selected.goalProgress.state).toBe('complete');
  expect(selected.profile.goal).toBe(`relic:${key}`); expect(selected.profile.relicDiscoveries).toEqual([]);
  await page.keyboard.press('Escape'); await expect(page.locator('.build-summary')).toContainText('한 판을 마치면 도감에 기록');
});

for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
  test(`reroll and collection controls remain usable inside fixed panels at ${viewport.width}px`, async ({page}) => {
    await page.setViewportSize(viewport);
    await expect(page.locator('[data-vow="mist"]')).toBeDisabled();
    await page.locator('[data-open-codex]').click();
    await page.locator('[data-codex-entry="evolution:dawn"]').click();
    await page.locator('[data-codex-goal]').click();
    await expect(page.locator('[data-codex-goal]')).toHaveAttribute('aria-pressed','true');
    await page.locator('[data-close-codex]').click();
    await expect(page.locator('.experiment-plan')).toContainText('여명의 검');
    await page.getByRole('button', {name:'숲에 들어가기'}).click();
    await scenario(page, 'upgrade'); const before = await snapshot(page);
    await page.locator('[data-reroll]').click(); const after = await snapshot(page);
    expect(after.choices.some(key => !before.choices.includes(key))).toBe(true);
    expect(after.phase).toBe('upgrade'); expect(after.time).toBe(before.time); expect(after.player.hp).toBe(before.player.hp); expect(after.ranks).toEqual(before.ranks);
    expect(after.rerolls).toBe(0); await expect(page.locator('[data-reroll]')).toBeDisabled();
    await expect(page.locator(`[data-upgrade="${after.choices.find(key => !before.choices.includes(key))}"]`)).toBeFocused();
    await expect(page.locator(`[data-upgrade="${after.choices.find(key => !before.choices.includes(key))}"]`)).toBeInViewport({ratio:.5});
    await expect(page.locator('.reroll-row [role="status"]')).toContainText('후보가 바뀌었어요');
    const bounds = await page.evaluate(() => {const p=document.querySelector('#panel').getBoundingClientRect();return {outer:document.documentElement.scrollHeight-innerHeight, horizontal:document.documentElement.scrollWidth-innerWidth, top:p.top,bottom:p.bottom,height:innerHeight};});
    expect(bounds.outer).toBeLessThanOrEqual(1); expect(bounds.horizontal).toBeLessThanOrEqual(1); expect(bounds.top).toBeGreaterThanOrEqual(0); expect(bounds.bottom).toBeLessThanOrEqual(bounds.height);
    await page.locator('[data-upgrade]').first().focus(); await page.keyboard.press('Enter');
    expect((await snapshot(page)).phase).toBe('playing');
  });
}

test('reroll focuses a genuinely changed candidate while preserving ready evolution', async ({page}) => {
  await scenario(page, 'evolution');
  const before = await snapshot(page);
  expect(before.choices).toContain('dawn');
  await page.locator('[data-reroll]').click();
  const after = await snapshot(page);
  expect(after.choices).toContain('dawn');
  const fresh = after.choices.find(key => !before.choices.includes(key));
  expect(fresh).toBeTruthy();
  await expect(page.locator(`[data-upgrade="${fresh}"]`)).toBeFocused();
  expect(after.ranks).toEqual(before.ranks); expect(after.time).toBe(before.time);
  await page.keyboard.press('Enter');
  expect((await snapshot(page)).phase).toBe('playing');
  expect((await snapshot(page)).ranks.dawn).toBe(before.ranks.dawn);
});

test('fresh lobby codex shows collection goals without writing records and Escape restores preparation', async ({page}) => {
  const raw=await page.evaluate(()=>localStorage.getItem('ash-profile-v1'));
  await expect(page.locator('[data-keepsake="bookmark"]')).toBeDisabled();
  await expect(page.locator('.codex-door')).toContainText('1 / 22');
  await expect(page.locator('.codex-door')).toHaveAttribute('title',/전투 발견 3개를 모으면/);
  await page.locator('[data-open-codex]').focus();await page.keyboard.press('Enter');
  await expect(page.getByRole('heading',{name:'숲의 도감',exact:true})).toBeVisible();
  await expect(page.locator('.codex-card')).toHaveCount(22);
  await expect(page.locator('.codex-card.is-found')).toHaveCount(1);
  await page.locator('[data-codex-filter="weapons"]').click();
  await expect(page.locator('.codex-card')).toHaveCount(9);
  await page.locator('[data-codex-entry="evolution:dawn"]').click();
  await expect(page.locator('.codex-detail')).toContainText('검 3 · 룬 1 · 정예 1');
  await page.locator('.codex-detail').focus();await page.keyboard.press('End');
  await expect.poll(async()=>page.locator('.codex-detail').evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  expect(await page.locator('#overlay').evaluate(el=>el.scrollTop)).toBe(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-open-codex]')).toBeFocused();
  expect((await snapshot(page)).phase).toBe('ready');expect((await snapshot(page)).time).toBe(0);
  expect(await page.evaluate(()=>localStorage.getItem('ash-profile-v1'))).toBe(raw);
});

test('three real run discoveries unlock an equippable growth keepsake and its selection survives reload',async({page})=>{
  // The ended-run fixture has a branch, an evolution and a relic; recordRun owns the unlock.
  await scenario(page,'record-experiment');
  await expect(page.locator('.result-takeaway')).toContainText('첫빛의 책갈피');
  await page.getByRole('button',{name:'출발 준비',exact:true}).click();
  await expect(page.locator('[data-keepsake="bookmark"]')).toBeEnabled();
  await page.locator('[data-preparation-tab="keepsake"]').click(); await page.locator('[data-keepsake="bookmark"]').click();
  await expect(page.locator('[data-keepsake="bookmark"][aria-pressed="true"]')).toContainText('첫 60초 획득 경험치 +20%');
  await reload(page);await expect(page.locator('[data-keepsake="bookmark"]')).toHaveAttribute('aria-pressed','true');
  await page.locator('[data-open-codex]').click();
  await page.locator('[data-codex-filter="keepsakes"]').click();
  await expect(page.locator('[data-codex-entry="keepsake:bookmark"]')).toHaveClass(/is-found/);
  await page.locator('[data-close-codex]').click();
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  const state=await snapshot(page);expect(state.keepsake).toBe('bookmark');expect(state.player.maxHp).toBe(100);
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  await expect(page.locator('.build-summary')).toContainText('첫빛의 책갈피');
  await expect(page.locator('.build-summary')).toContainText('효과');
});

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
  test(`codex collection, inspection and return fit ${viewport.width}px`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,bestTime:60,buildDiscoveries:['sweep','wildfire'],relicDiscoveries:['dew']})));
    await reload(page);
    await page.locator('[data-preparation-tab="keepsake"]').click(); await page.locator('[data-keepsake="bookmark"]').click();
    // Capture preparation separately; the codex is checked at the actual viewport below.
    if(viewport.width===1280) await page.setViewportSize({width:1280,height:1000});
    await page.locator('#overlay').evaluate(el=>el.scrollTop=0);
    await page.screenshot({path:`output/playwright/survivor/preparation-${viewport.width}.png`,animations:'disabled'});
    await page.setViewportSize(viewport);
    await page.locator('[data-open-codex]').click();
    if(viewport.width<=680) await expect(page.locator('.codex-detail')).toBeHidden();
    const headingBefore=await page.locator('.codex-heading').boundingBox();
    // Inspect the final collection card: only the internal body may scroll.
    await page.locator('[data-codex-entry="keepsake:bookmark"]').click();
    await expect(page.locator('.codex-detail')).toBeVisible();
    await expect(page.locator('.codex-detail')).toContainText('첫 60초 획득 경험치 +20%');
    if(viewport.width<=680) await page.locator('[data-codex-list]').click();
    await expect(page.locator('[data-codex-entry="keepsake:bookmark"]')).toBeInViewport();
    const headingAfter=await page.locator('.codex-heading').boundingBox();
    expect(headingAfter.y).toBeCloseTo(headingBefore.y,0);
    const internal=await page.evaluate(()=>{
      const outer=document.getElementById('overlay'),panel=document.getElementById('panel');
      const list=document.querySelector('.codex-grid'),body=document.querySelector('.codex-layout');
      const r=panel.getBoundingClientRect();
      return {outer:outer.scrollTop,outerOverflow:outer.scrollHeight-outer.clientHeight,panelOverflow:panel.scrollHeight-panel.clientHeight,
        scrolled:Math.max(list.scrollTop,body.scrollTop)>0,fits:r.top>=0&&r.bottom<=innerHeight,documentFits:document.documentElement.scrollHeight<=innerHeight};
    });
    expect(internal).toEqual({outer:0,outerOverflow:0,panelOverflow:0,scrolled:true,fits:true,documentFits:true});
    await page.locator('[data-codex-filter="relics"]').click();
    await expect(page.locator('.codex-card')).toHaveCount(6);
    await page.locator('[data-codex-entry="relic:dew"]').click();
    await expect(page.locator('.codex-detail')).toContainText('경험치 30 수집마다 체력 3 회복');
    if(viewport.width<=680) {
      await expect(page.locator('.codex-detail h2')).toBeFocused();
      await expect(page.locator('.codex-detail h2')).toBeInViewport();
      await page.locator('[data-codex-list]').click();
      await expect(page.locator('[data-codex-entry="relic:dew"]')).toBeFocused();
      await expect(page.locator('[data-codex-entry="relic:dew"]')).toBeInViewport();
    } else await expect(page.locator('[data-codex-entry="relic:dew"]')).toBeFocused();
    const fits=await page.locator('[data-codex-entry], [data-close-codex]').evaluateAll(nodes=>nodes.every(el=>{
      const r=el.getBoundingClientRect();return r.x>=0&&r.right<=innerWidth&&r.height>=44;
    }));expect(fits).toBe(true);
    expect(await page.locator('[data-codex-filter]').evaluateAll(nodes=>nodes.every(el=>el.getBoundingClientRect().height>=44))).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    if(viewport.width<=680) await page.locator('.codex-layout').evaluate(el=>el.scrollTop=0);
    await page.screenshot({path:`output/playwright/survivor/codex-${viewport.width}.png`,animations:'disabled'});
    await page.locator('[data-close-codex]').click();
    await expect(page.locator('[data-open-codex]')).toBeFocused();
    await page.getByRole('button',{name:'숲에 들어가기'}).click();expect((await snapshot(page)).phase).toBe('playing');
  });
}

for (const viewport of [{width:1280,height:720}, {width:320,height:740}, {width:740,height:360}]) {
  test(`new discoveries lead into an optional saved experiment at ${viewport.width}px`, async ({page}) => {
    await page.setViewportSize(viewport);
    await scenario(page, 'record-experiment');
    await expect(page.locator('.result-takeaway')).toContainText('반월 검법');
    await expect(page.locator('.result-takeaway')).toContainText('여명의 검');
    await expect(page.locator('.result-takeaway')).toContainText('왕을 노리는 송곳니');
    await expect(page.locator('.earned-rewards [data-result-entry^="branch:"], .earned-rewards [data-result-entry^="evolution:"], .earned-rewards [data-result-entry^="relic:"]')).toHaveCount(3);
    await expect(page.locator('[data-experiment]')).toHaveAttribute('data-experiment', 'duelist');
    await page.locator('.next-experiment').scrollIntoViewIfNeeded();
    const box = await page.locator('.next-experiment').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    await page.screenshot({path:`output/playwright/survivor/next-experiment-${viewport.width}.png`});
    await page.getByRole('button', {name:'다음 판에 써 보기'}).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.experiment-plan')).toContainText('일점 검법');
    await expect(page.getByRole('button', {name:'숲에 들어가기'})).toBeInViewport();
    await reload(page);
    await expect(page.locator('.experiment-plan')).toContainText('일점 검법');
    expect((await snapshot(page)).profile.runs).toBe(1);
    await page.locator('.experiment-plan').scrollIntoViewIfNeeded();
    await page.screenshot({path:`output/playwright/survivor/experiment-plan-${viewport.width}.png`});
    await page.getByRole('button', {name:'숲에 들어가기'}).click();
    let fresh = await snapshot(page);
    expect(fresh.experiment).toBe('duelist'); expect(fresh.ranks.sword).toBe(1);
    expect(fresh.ranks.duelist).toBe(0); expect(fresh.ranks.sweep).toBe(0); expect(fresh.ranks.dawn).toBe(0); expect(fresh.relics).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.locator('.experiment-progress')).toContainText('1/2단계');
    await scenario(page, 'experiment-offer');
    await expect(page.locator('[data-upgrade="duelist"] .experiment-badge')).toHaveText('이번 판의 목표');
    await expect(page.locator('[data-upgrade="sweep"]')).toBeEnabled();
    await page.locator('[data-upgrade="duelist"]').scrollIntoViewIfNeeded();
    await page.screenshot({path:`output/playwright/survivor/experiment-offer-${viewport.width}.png`});
    await page.locator('[data-upgrade="duelist"]').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('.experiment-progress.is-complete')).toContainText('일점 검법 선택 완료');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await scenario(page, 'defeat');
    await page.getByRole('button', {name:'다시 숲으로'}).click();
    fresh = await snapshot(page);
    expect(fresh.experiment).toBe('duelist'); expect(fresh.ranks.duelist).toBe(0); expect(fresh.ranks.sword).toBe(1);
  });
}

test('an experiment allows another branch and can be cleared before departure', async ({page}) => {
  await scenario(page, 'record-experiment');
  await page.getByRole('button', {name:'다음 판에 써 보기'}).click();
  await scenario(page, 'experiment-offer');
  await page.locator('[data-upgrade="sweep"]').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.experiment-progress.is-changed')).toContainText('반월 검법으로 방향을 바꿨어요');
  expect((await snapshot(page)).ranks.duelist).toBe(0);
  await scenario(page, 'defeat');
  await page.getByRole('button', {name:'출발 준비',exact:true}).click();
  await page.getByRole('button', {name:'목표 지우기'}).click();
  await expect(page.locator('.experiment-plan')).toHaveCount(0);
  await reload(page); expect((await snapshot(page)).profile.experiment).toBeNull();
});

test('selecting another companion clears an incompatible experiment and saves that choice', async ({page}) => {
  await scenario(page, 'record-experiment');
  await page.getByRole('button', {name:'다음 판에 써 보기'}).click();
  await page.locator('[data-character="ember"]').click();
  await expect(page.locator('.experiment-plan')).toHaveCount(0);
  await reload(page); const state = await snapshot(page);
  expect(state.characterId).toBe('ember'); expect(state.experiment).toBeNull(); expect(state.profile.experiment).toBeNull();
});

test('keepsake selection preserves the experiment without granting its specialization', async ({page}) => {
  await scenario(page, 'record-journey');
  await page.getByRole('button', {name:'다음 판에 써 보기'}).click();
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await expect(page.locator('.journey-board')).toHaveAttribute('open','');
  await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
  await page.locator('[data-preparation-tab="keepsake"]').click(); await page.locator('[data-keepsake="seed"]').click();
  await expect(page.locator('.experiment-plan')).toContainText('일점 검법');
  await reload(page); await page.getByRole('button', {name:'숲에 들어가기'}).click();
  const state = await snapshot(page);
  expect(state.keepsake).toBe('seed'); expect(state.player.maxHp).toBe(90); expect(state.experiment).toBe('duelist'); expect(state.ranks.duelist).toBe(0);
});

test('a failed save keeps the experiment usable in memory and reports its limit', async ({page}) => {
  await page.addInitScript(() => {Storage.prototype.setItem = () => {throw new Error('quota');};});
  await reload(page); await scenario(page, 'record-experiment');
  await page.getByRole('button', {name:'다음 판에 써 보기'}).click();
  await expect(page.locator('.storage-note')).toHaveCount(1);
  await expect(page.locator('.storage-note')).toContainText('기록을 저장하지 못했어요');
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await expect(page.locator('.storage-note')).toBeVisible();
  await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
  await expect(page.locator('.experiment-plan')).toContainText('일점 검법');
  await page.getByRole('button', {name:'숲에 들어가기'}).click();
  expect((await snapshot(page)).experiment).toBe('duelist');
});

test('already discovered choices and unrecorded scenes do not announce new discoveries', async ({page}) => {
  await scenario(page, 'record-experiment');
  await expect(page.locator('.result-takeaway')).toBeVisible();
  await scenario(page, 'record-experiment');
  await expect(page.locator('.result-earned')).toContainText('새 발견은 없지만');
  expect((await snapshot(page)).profile.runs).toBe(2);
  await scenario(page, 'defeat');
  await expect(page.locator('.result-earned')).toContainText('새 발견은 없지만');
  expect((await snapshot(page)).profile.runs).toBe(2);
});

test('start, keyboard movement, pause, mute and resume', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.screenshot({ path: 'output/playwright/survivor/start-desktop.png', animations: 'disabled' });
  await page.getByRole('button', { name: '숲에 들어가기' }).click();
  await page.keyboard.down('d');
  await expect.poll(async () => (await snapshot(page)).player.x).toBeGreaterThan(40);
  await page.keyboard.up('d');
  await page.getByRole('button', { name: '일시정지', exact: true }).click();
  const paused = await snapshot(page);
  await page.waitForTimeout(200);
  expect((await snapshot(page)).time).toBe(paused.time);
  await page.getByRole('button', { name: '전투 계속하기' }).click();
  await page.waitForTimeout(200);
  expect((await snapshot(page)).player.x).toBe(paused.player.x);
  await page.getByRole('button', { name: '소리 끄기' }).click();
  await expect(page.getByRole('button', { name: '소리 켜기' })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  expect((await snapshot(page)).phase).toBe('paused');
  expect(errors).toEqual([]);
});

test('auto attack drops XP that can be collected through movement', async ({ page }) => {
  await scenario(page, 'combat');
  await expect.poll(async () => (await snapshot(page)).kills).toBe(1);
  await page.keyboard.down('d');
  await expect.poll(async () => (await snapshot(page)).xp).toBe(2);
  await page.keyboard.up('d');
});

test('upgrade resumes real combat before a banked level opens fresh choices', async ({ page }) => {
  await scenario(page, 'overflow');
  const paused = await snapshot(page);
  await expect(page.locator('[data-upgrade]')).toHaveCount(3);
  await page.waitForTimeout(200);
  expect((await snapshot(page)).time).toBe(paused.time);
  await expect(page.locator('[data-upgrade="ember"]')).toHaveAttribute('data-choice-kind','new');
  await page.locator('[data-upgrade="ember"]').click();
  expect((await snapshot(page)).phase).toBe('playing');
  await expect(page.locator('#reward-notice')).toBeVisible();
  const resumed=await snapshot(page);
  await page.keyboard.down('d');
  await expect.poll(async()=>(await snapshot(page)).player.x).toBeGreaterThan(resumed.player.x+5);
  await page.keyboard.up('d');
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  const resting=await snapshot(page);await page.waitForTimeout(150);expect((await snapshot(page)).time).toBe(resting.time);
  await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
  await expect(page.locator('.level-medal b')).toHaveText('3');
  await expect(page.locator('.previous-choice')).toContainText('추적 불씨');
  await expect(page.locator('#reward-notice')).toBeHidden();
  await expect(page.locator('[data-upgrade="orbit"]')).toBeVisible();
  const queued = await snapshot(page), first = queued.choices[0];
  expect(queued.time-paused.time).toBeGreaterThanOrEqual(2.98);
  await expect(page.locator('[data-upgrade]').first()).toHaveAttribute('data-upgrade', first);
  await page.screenshot({ path: 'output/playwright/survivor/upgrade-desktop.png', animations: 'disabled' });
  await page.keyboard.press('1');
  const chosen = await snapshot(page);
  expect(chosen.ranks[first]).toBe(queued.ranks[first] + 1);
  for (const key of Object.keys(queued.ranks).filter(key => key !== first)) expect(chosen.ranks[key]).toBe(queued.ranks[key]);
  expect((await snapshot(page)).phase).toBe('playing');
  await expect(page.locator('#overlay')).toBeHidden();
});

test('grown loadout attacks, victory and defeat restart cleanly', async ({ page }) => {
  await scenario(page, 'grown');
  await expect.poll(async () => (await snapshot(page)).damageDealt.ember).toBeGreaterThan(0);
  await expect.poll(async () => (await snapshot(page)).damageDealt.orbit).toBeGreaterThan(0);
  await expect(page.locator('#overlay')).toBeHidden();
  await page.screenshot({ path: 'output/playwright/survivor/combat-desktop.png', animations: 'disabled' });
  for (const outcome of ['victory', 'survived', 'defeat']) {
    await scenario(page, outcome);
    await expect(page.getByRole('heading', { name: outcome === 'victory' ? '재의 군주를 쓰러뜨렸어요' : outcome === 'survived' ? '살아 돌아왔어요' : '잠시 쓰러졌을 뿐' })).toBeVisible();
    await page.getByRole('button', { name: '다시 숲으로' }).click();
    const fresh = await snapshot(page);
    expect(fresh.phase).toBe('playing');
    expect(fresh.kills).toBe(0);
    expect(fresh.ranks.ember).toBe(0);
    expect(fresh.player.hp).toBe(100);
    expect(fresh.time).toBeLessThan(1);
  }
});

test('earned evolution changes the weapon belt and produces piercing crescents', async ({ page }) => {
  await scenario(page, 'evolution');
  await expect(page.locator('#weapons [data-weapon="sword"]')).toHaveClass(/is-ready/);
  await expect(page.locator('#weapons [data-weapon="sword"] .weapon-state')).toHaveText('진화 가능');
  await expect(page.locator('[data-upgrade]').first()).toHaveAttribute('data-upgrade','dawn');
  await expect(page.locator('[data-upgrade="dawn"]')).toHaveAttribute('data-choice-kind','evolution');
  await expect(page.locator('[data-upgrade="dawn"] .pick-label')).toContainText('지금 진화하기');
  await expect(page.locator('.growth-recipe')).toContainText('조건 완성');
  await page.screenshot({ path: 'output/playwright/survivor/evolution-choice.png', animations: 'disabled' });
  await page.locator('[data-upgrade="dawn"]').click();
  await expect(page.locator('#phase-label')).toContainText('진화의 여세');
  expect((await snapshot(page)).pacing.kind).toBe('evolution');
  await expect(page.locator('#weapons .is-evolved')).toHaveAttribute('aria-label','여명의 검 3단계');
  await expect(page.locator('#weapons [data-weapon="sword"]')).not.toHaveClass(/is-ready/);
  await expect(page.locator('#evolution-hint')).toContainText('월광 고리 진화');
  expect((await snapshot(page)).ranks.dawn).toBe(1);
  await scenario(page, 'evolved');
  await expect.poll(async () => (await snapshot(page)).crescents).toBeGreaterThan(0);
  await page.screenshot({ path: 'output/playwright/survivor/evolved-combat.png', animations: 'disabled' });
  await scenario(page, 'defeat');
  await page.getByRole('button', {name:'다시 숲으로'}).click();
  expect((await snapshot(page)).ranks.dawn).toBe(0);
  expect((await snapshot(page)).pacing.kind).toBe('build');
  await expect(page.locator('#weapons .is-evolved')).toHaveCount(0);
});

for(const [key,name,effect] of [['comet','잿불 혜성','ember-burst'],['lunar','월광 고리','lunar-pulse']]){
  test(`${name} evolution changes the weapon and performs its distinct attack`,async({page})=>{
    await page.setViewportSize({width:390,height:844});
    await scenario(page,`evolution-${key}`);
    await expect(page.locator(`[data-upgrade="${key}"]`)).toBeVisible();
    await page.locator(`[data-upgrade="${key}"]`).click();
    await expect(page.locator('#phase-label')).toContainText('진화의 여세');
    await expect(page.locator('#weapons .is-evolved')).toHaveAttribute('aria-label',`${name} 3단계`);
    await scenario(page,key);
    await page.waitForFunction(effect=>window.__ASH_QA__.snapshot().effects.includes(effect),effect);
    await page.screenshot({path:`output/playwright/survivor/evolution-${key}.png`,animations:'disabled'});
    await page.getByRole('button',{name:'일시정지',exact:true}).click();
    await page.locator('.run-notes summary').first().click(); await page.locator('.build-guide summary').click();
    await expect(page.locator('.build-guide')).toContainText('진화 완료');
    await expect(page.locator('.build-guide')).toContainText('여명의 검');
    await expect(page.locator('.build-guide')).toContainText('잿불 혜성');
    await expect(page.locator('.build-guide')).toContainText('월광 고리');
    await page.getByRole('button',{name:'전투 계속하기'}).click();
    expect((await snapshot(page)).phase).toBe('playing');
  });
}

for (const reduced of [false,true]) test(`boss damage meter follows real HP and freezes on pause, reduced motion ${reduced}`,async({page})=>{
  await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
  await scenario(page,'boss-practice');
  await page.waitForFunction(()=>{
    const current=parseFloat(document.querySelector('#boss-health i').style.width);
    return current>0 && current<100;
  });
  await page.keyboard.press('Escape');
  const paused=await snapshot(page);
  const widths=()=>page.locator('#boss-health i').evaluateAll(nodes=>nodes.map(n=>parseFloat(n.style.width)));
  const frozen=await widths();
  expect(frozen[0]).toBeCloseTo(paused.boss.hp/paused.boss.maxHp*100,5);
  if (reduced) expect(frozen[1]).toBe(frozen[0]);else expect(frozen[1]).toBeGreaterThan(frozen[0]);
  await expect(page.locator('#boss-health-value')).toHaveText(`체력 ${Math.ceil(paused.boss.hp/paused.boss.maxHp*100)}%`);
  await page.waitForTimeout(300);expect(await widths()).toEqual(frozen);
  await page.getByRole('button',{name:'전투 계속하기'}).click();
  await scenario(page,'boss');
  await expect.poll(widths).toEqual([100,100]);
});

test('manual boss practice keeps real damage, weapon clocks and the pause controls',async({page})=>{
  await page.goto('/survivor/?qa&scene=boss-practice');await artReady(page);
  await expect(page.locator('#boss-hud')).toBeVisible();
  await page.waitForFunction(()=>window.__ASH_QA__?.snapshot().hurtFeedback?.source==='charge');
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  const paused=await snapshot(page);
  expect(paused.player.hp).toBe(72);
  expect(paused.boss.hp).toBeLessThan(paused.boss.maxHp);
  expect(paused.phase).toBe('paused');
  await page.waitForTimeout(150);
  expect((await snapshot(page)).time).toBe(paused.time);
  await page.getByRole('button',{name:'전투 계속하기'}).click();
  expect((await snapshot(page)).phase).toBe('playing');
});

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
  test(`expiring fruit guidance stays readable and pause-safe at ${viewport.width}px`,async({page})=>{
    await page.setViewportSize(viewport);await scenario(page,'field-practice');
    await page.locator('#resume-game').click();
    const hint=page.locator('#recovery-hint');
    await expect(hint).toContainText('회복 열매 +25 · 오른쪽 · 거리 110');
    await expect(hint).toContainText('초 뒤 사라짐');
    const boxes=await page.locator('#recovery-hint, #weapons, #touch').evaluateAll(elements=>elements.map(el=>el.getBoundingClientRect().toJSON()).filter(b=>b.width&&b.height));
    for(let i=0;i<boxes.length;i++) {
      const a=boxes[i];expect(a.x).toBeGreaterThanOrEqual(0);expect(a.right).toBeLessThanOrEqual(viewport.width);
      expect(a.y).toBeGreaterThanOrEqual(0);expect(a.bottom).toBeLessThanOrEqual(viewport.height);
      for(const b of boxes.slice(i+1))expect(a.x>=b.right||b.x>=a.right||a.y>=b.bottom||b.y>=a.bottom).toBe(true);
    }
    await page.screenshot({path:`output/playwright/survivor/field-guidance-${viewport.width}.png`});
    await page.keyboard.press('Escape');const paused=await snapshot(page);
    await page.waitForTimeout(250);expect((await snapshot(page)).supplies).toEqual(paused.supplies);
    await page.locator('#resume-game').click();
    await page.keyboard.down('d');await page.waitForTimeout(590);await page.keyboard.up('d');
    await page.keyboard.down('s');
    await expect.poll(async()=> (await snapshot(page)).healing.field).toBe(25);
    await page.keyboard.up('s');
    await expect(hint).not.toContainText('초 뒤 사라짐');
    expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
  });
}

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]){
  test(`boss patterns and HUD are readable at ${viewport.width}x${viewport.height}`,async({page})=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.setViewportSize(viewport);await scenario(page,'boss');
    await expect(page.locator('#boss-hud')).toBeVisible();
    await expect(page.locator('#boss-caption')).toContainText('돌진 예고');
    await page.screenshot({path:`output/playwright/survivor/boss-charge-${viewport.width}.png`,animations:'disabled'});
    const box=await page.locator('#boss-hud').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(viewport.width);
    for(const selector of ['.clock-pocket','.health-pocket','.hud-actions']) {
      const other=await page.locator(selector).boundingBox();
      expect(box.x>=other.x+other.width || other.x>=box.x+box.width || box.y>=other.y+other.height || other.y>=box.y+box.height,`boss does not overlap ${selector}`).toBe(true);
    }
    await page.getByRole('button',{name:'일시정지',exact:true}).click();
    const paused=await snapshot(page);await page.waitForTimeout(150);
    expect((await snapshot(page)).boss.pattern).toEqual(paused.boss.pattern);
    await page.getByRole('button',{name:'전투 계속하기'}).click();
    await scenario(page,'boss-thorns');
    await expect.poll(async()=>(await snapshot(page)).thorns).toBeGreaterThan(0);
    await expect(page.locator('#boss-caption')).toContainText('가시 잔류');
    await page.screenshot({path:`output/playwright/survivor/boss-thorns-${viewport.width}.png`,animations:'disabled'});
    await scenario(page,'boss-kill');
    await expect(page.getByRole('heading',{name:'재의 군주를 쓰러뜨렸어요'})).toBeVisible();
    expect((await snapshot(page)).bossDefeated).toBe(true);
    await expect(page.locator('#boss-hud')).toBeHidden();
    await page.getByRole('button',{name:'다시 숲으로'}).click();
    expect((await snapshot(page)).boss).toBeNull();
    expect((await snapshot(page)).thorns).toBe(0);expect(errors).toEqual([]);
  });
}

for (const width of [1280,390]) {
  test(`elite telegraph is avoidable and matches impact timing at ${width}px`, async ({ page }) => {
    await page.setViewportSize({width,height:width===390?844:720});
    await scenario(page,'slam');
    await expect.poll(async () => (await snapshot(page)).slams[0]?.age).toBeGreaterThan(.2);
    await page.screenshot({ path:`output/playwright/survivor/slam-${width}.png`,animations:'disabled' });
    // Capture has variable latency. Start a fresh attack to measure a 250ms reaction.
    await scenario(page,'slam');
    await page.waitForFunction(()=>window.__ASH_QA__.snapshot().slams[0]?.age>=.25);
    await page.keyboard.down('a');
    await expect.poll(async () => (await snapshot(page)).slams[0]?.hit).toBe(true);
    await page.keyboard.up('a');
    expect((await snapshot(page)).player.hp).toBe(100);
    await scenario(page,'slam');
    await expect.poll(async () => (await snapshot(page)).player.hp).toBe(76);
    await page.getByRole('button',{name:'일시정지',exact:true}).click();
    const paused=await snapshot(page);await page.waitForTimeout(150);
    expect((await snapshot(page)).slams).toEqual(paused.slams);
  });
}

test.describe('touch viewports', () => {
test.use({ hasTouch: true });
for (const viewport of [{ width: 320, height: 640 }, { width: 390, height: 844 }, { width: 740, height: 360 }]) {
  test(`touch, HUD and upgrade layout at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.getByRole('button', { name: '숲에 들어가기' }).click();
    const stick = page.locator('#touch');
    const bounds = await stick.boundingBox();
    expect(bounds).not.toBeNull();
    await page.mouse.move(bounds.x + bounds.width * .8, bounds.y + bounds.height / 2);
    await page.mouse.down();
    await expect.poll(async () => (await snapshot(page)).player.x).toBeGreaterThan(25);
    await page.mouse.up();
    await page.waitForTimeout(100);
    const stopped = (await snapshot(page)).player.x;
    await page.waitForTimeout(100);
    expect((await snapshot(page)).player.x).toBe(stopped);
    for (const selector of ['.health-pocket', '.clock-pocket', '.hud-actions', '#weapons']) {
      const box = await page.locator(selector).boundingBox();
      expect(box.x, selector).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, selector).toBeLessThanOrEqual(viewport.width);
    }
    await scenario(page, 'grown');
    await page.waitForTimeout(150);
    await page.screenshot({ path: `output/playwright/survivor/combat-${viewport.width}.png`, animations: 'disabled' });
    await scenario(page, 'upgrade');
    await expect(page.locator('[data-upgrade]')).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('[data-upgrade]').last().scrollIntoViewIfNeeded();
    const card = await page.locator('[data-upgrade]').last().boundingBox();
    expect(card.x + card.width).toBeLessThanOrEqual(viewport.width);
    await page.screenshot({ path: `output/playwright/survivor/upgrade-${viewport.width}.png`, animations: 'disabled' });
    await page.locator('[data-upgrade]').last().click();
    expect((await snapshot(page)).phase).toBe('playing');
  });
}
});

test('touch cancellation clears movement and reduced motion keeps controls usable', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(new URL('/survivor/?qa', test.info().project.use.baseURL).href);
  await artReady(page);
  await page.getByRole('button', { name: '숲에 들어가기' }).tap();
  const session = await context.newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 128, y: 750 }] });
  await expect.poll(async () => (await snapshot(page)).player.x).toBeGreaterThan(10);
  await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  const x = (await snapshot(page)).player.x;
  await page.waitForTimeout(150);
  expect((await snapshot(page)).player.x).toBe(x);
  await page.getByRole('button', { name: '일시정지', exact: true }).tap();
  await expect(page.getByRole('button', { name: '전투 계속하기' })).toBeVisible();
  expect(errors).toEqual([]);
  await context.close();
});

test('earned companions, selection and journey records survive reload without duplicate results',async({page})=>{
  await expect(page.locator('[data-character="ember"]')).toBeDisabled();
  await expect(page.locator('[data-character="grove"]')).toBeDisabled();
  await scenario(page,'record-unlock');
  await expect(page.locator('.result-takeaway')).toContainText('불씨술사');
  await expect(page.locator('.result-takeaway')).toContainText('룬 수호자');
  await page.locator('.battle-record summary').click();
  await expect(page.locator('.damage-row')).toContainText('560');
  await page.getByRole('button',{name:'출발 준비',exact:true}).click();
  await expect(page.locator('[data-character="ember"]')).toBeEnabled();
  await page.locator('[data-character="ember"]').click();
  await expect(page.locator('[data-character="ember"]')).toBeFocused();
  await reload(page);
  await expect(page.locator('[data-character="ember"]')).toHaveAttribute('aria-pressed','true');
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await page.locator('.camp-records summary').click();
  await expect(page.locator('.run-history li')).toHaveCount(1);
  expect((await snapshot(page)).profile.runs).toBe(1);
  await page.screenshot({path:'output/playwright/survivor/companions-desktop.png',animations:'disabled'});
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  const fresh=await snapshot(page);expect(fresh.characterId).toBe('ember');expect(fresh.player.hp).toBe(95);expect(fresh.ranks.sword).toBe(0);expect(fresh.ranks.ember).toBe(1);
  await expect(page.locator('#hero-name')).toHaveText('불씨술사');
});

test('the record is kept the moment a run ends, before the closing scene', async ({page}) => {
  const now = await page.evaluate(() => {
    window.__ASH_QA__.scenario('record-unlock');
    return {profile: JSON.parse(localStorage.getItem('ash-profile-v1')), resultHidden: document.getElementById('overlay').hidden};
  });
  expect(now.resultHidden).toBe(true); expect(now.profile.runs).toBe(1); expect(now.profile.totalKills).toBe(200);
  await expect(page.locator('.result-takeaway')).toBeVisible();
  const later = await page.evaluate(() => JSON.parse(localStorage.getItem('ash-profile-v1')));
  expect([later.runs, later.totalKills]).toEqual([1, 200]);
});

test('a breakthrough pressed a moment early leaves when it is ready; one pressed long before does not', async ({page}) => {
  await scenario(page, 'burst-lane');
  const uses = async () => (await snapshot(page)).burst.uses, start = await uses();
  await page.locator('#burst').dispatchEvent('pointerdown');
  await expect.poll(uses).toBe(start + 1);
  await page.locator('#burst').dispatchEvent('pointerdown'); // seconds too early
  await page.waitForTimeout(500); expect(await uses()).toBe(start + 1);
  await page.evaluate(() => new Promise(resolve => {
    const look = () => { const s = window.__ASH_QA__.snapshot(), left = s.burst.readyAt - s.time;
      if (left < .15) { document.getElementById('burst').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})); resolve(left); } else requestAnimationFrame(look); };
    look();
  }));
  await expect.poll(uses, {timeout: 1000}).toBe(start + 2);
});

test.describe('a phone that can shake', () => {
  test.use({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  test('the vibration setting appears there and silences the knock', async ({page}) => {
    await page.evaluate(() => { window.knocks = []; Object.defineProperty(navigator, 'vibrate', {configurable: true, value: pattern => { window.knocks.push(pattern); return true; }}); });
    const hurt = () => page.evaluate(() => window.__ASH_QA__.scenario('character-ash')).then(() => page.locator('#burst').dispatchEvent('pointerdown'));
    await page.evaluate(() => { document.body.dataset.input = 'touch'; });
    await hurt(); await expect.poll(() => page.evaluate(() => window.knocks.length)).toBeGreaterThan(0);
    await page.locator('#pause').click(); await page.getByRole('tab', {name: '화면·소리'}).click();
    const box = page.locator('[data-preference="haptics"]'); await expect(box).toBeChecked(); await box.uncheck();
    await page.evaluate(() => { window.knocks = []; });
    await hurt(); await page.waitForTimeout(400); expect(await page.evaluate(() => window.knocks.length)).toBe(0);
  });
});

test('storage write failure keeps earned companions available in the current session',async({page})=>{
  await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='ash-profile-v1')throw new DOMException('Unavailable','QuotaExceededError');return original.call(this,key,value);};});
  await scenario(page,'record-unlock');
  await expect(page.locator('.storage-note')).toContainText('이 창을 닫기 전까지');
  await page.getByRole('button',{name:'출발 준비',exact:true}).click();
  await page.locator('[data-character="grove"]').click();
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  const fresh=await snapshot(page);expect(fresh.characterId).toBe('grove');expect(fresh.player.hp).toBe(125);expect(fresh.ranks.sword).toBe(0);expect(fresh.ranks.orbit).toBe(1);
});

for(const viewport of [{width:320,height:640},{width:390,height:844},{width:740,height:360}]){
  test(`camp and unlocked results stay accessible at ${viewport.width}px`,async({page})=>{
    await page.setViewportSize(viewport);
    for(const selector of ['.companion-grid','.companion-detail','#start-game']){const box=await page.locator(selector).boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(viewport.width);}
    await page.screenshot({path:`output/playwright/survivor/camp-${viewport.width}.png`,animations:'disabled'});
    await scenario(page,'record-unlock');
    await expect(page.locator('.result-takeaway')).toBeVisible();
    await page.getByRole('button',{name:'출발 준비',exact:true}).scrollIntoViewIfNeeded();
    await page.screenshot({path:`output/playwright/survivor/result-unlock-${viewport.width}.png`,animations:'disabled'});
    await page.getByRole('button',{name:'출발 준비',exact:true}).click();
    await page.locator('[data-character="grove"]').click();
    await page.getByRole('button',{name:'숲에 들어가기'}).click();
    expect((await snapshot(page)).characterId).toBe('grove');
  });
}

test('all companion atlases render in combat and defeat presentation freezes simulation',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const [id,weapon] of [['ash','sword'],['ember','ember'],['grove','orbit']]){
    await scenario(page,`character-${id}`);
    await expect.poll(async()=>(await snapshot(page)).damageDealt[weapon]).toBeGreaterThan(0);
    await page.screenshot({path:`output/playwright/survivor/hero-${id}-combat.png`,animations:'disabled'});
  }
  await scenario(page,'defeat');
  await expect(page.locator('#overlay')).toBeHidden();
  const ended=await snapshot(page);
  await expect(page.getByRole('heading',{name:'잠시 쓰러졌을 뿐'})).toBeVisible();
  expect((await snapshot(page)).time).toBe(ended.time);
  expect(errors).toEqual([]);
});

test('failed art loading offers a recoverable reload instead of broken play',async({page})=>{
  await page.route('**/art/survivor/mushroom-v1.webp',route=>route.abort());
  await page.reload();
  await expect(page.getByRole('heading',{name:'숲을 불러오지 못했어요'})).toBeVisible();
  await page.unroute('**/art/survivor/mushroom-v1.webp');
  await page.getByRole('button',{name:'다시 불러오기'}).click();
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  // Pressed before the art is back, the departure waits and then leaves by itself.
  await expect.poll(async()=>(await snapshot(page)).phase,{timeout:15_000}).toBe('playing');
});

for (const heldImage of ['forest-ground-v1','hero-ash-motion-v1','hound-motion-v1','giant-motion-v1']) test(`departure waits for ${heldImage} without hiding the outpost`, async ({page}) => {
  let releaseGround;
  const held = new Promise(resolve => { releaseGround = resolve; });
  await page.route(`**/art/survivor/${heldImage}.webp`, async route => { await held; await route.continue(); });
  await page.reload({waitUntil:'domcontentloaded'});
  try {
    await expect(page.locator('#start-game')).toHaveText(/숲에 들어가기/);
    await page.locator('#start-game').click();
    await expect(page.locator('#start-game')).toHaveText(/숲길을 여는 중 \d+%/);
    expect((await snapshot(page)).phase).toBe('ready');
  } finally { releaseGround(); }
  await expect.poll(async () => (await snapshot(page)).phase).toBe('playing');
  await page.evaluate(() => document.fonts.ready);
  // Engines serialize CSS family names with or without surrounding quotes.
  expect(await page.evaluate(() => [...document.fonts].some(font => font.family.replace(/^["']|["']$/g,'') === 'Ash Interface' && font.status === 'loaded'))).toBe(true);
});

for (const heldImage of ['hero-ember-motion-v1','ash-sovereign-motion-v1']) test(`a run leaves before ${heldImage} arrives and the painting joins it on the way`, async ({page}) => {
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route(`**/art/survivor/${heldImage}.webp`, async route => { await held; await route.continue(); });
  await page.reload({waitUntil:'domcontentloaded'});
  try {
    await page.locator('#start-game').click();
    await expect.poll(async () => (await snapshot(page)).phase).toBe('playing');
    expect(await page.evaluate(() => document.body.dataset.art)).toBeUndefined();
  } finally { release(); }
  await artReady(page);
  expect((await snapshot(page)).phase).toBe('playing');
});

test('a companion chosen before their painting arrives still leaves by one press', async ({page}) => {
  await page.evaluate(() => localStorage.setItem('ash-profile-v1', JSON.stringify({version:1, bestTime:90, totalKills:230})));
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route('**/art/survivor/hero-ember-motion-v1.webp', async route => { await held; await route.continue(); });
  await page.reload({waitUntil:'domcontentloaded'});
  try {
    await page.locator('[data-character="ember"]').click();
    await page.locator('#start-game').click();
    await expect(page.locator('#start-game')).toHaveText(/숲길을 여는 중 \d+%/);
    expect((await snapshot(page)).phase).toBe('ready');
  } finally { release(); }
  await expect.poll(async () => (await snapshot(page)).phase).toBe('playing');
  expect((await snapshot(page)).characterId).toBe('ember');
});

test('a departure waiting for a painting is called off by another companion, the settings or another window', async ({page}) => {
  await page.evaluate(() => localStorage.setItem('ash-profile-v1', JSON.stringify({version:1, bestTime:90, totalKills:230})));
  const gates = {};
  const hold = async name => { let open; const gate = new Promise(resolve => { open = resolve; }); gates[name] = open; await page.route(`**/art/survivor/${name}.webp`, async route => { await gate; await route.continue(); }); };
  const waiting = page.locator('#start-game[data-waiting]'), phase = async () => (await snapshot(page)).phase;
  await hold('hero-ember-motion-v1'); await hold('hero-grove-motion-v1');
  await page.reload({waitUntil:'domcontentloaded'});
  try {
    // The companion who is here takes over: the button is an ordinary one again.
    await page.locator('[data-character="ember"]').click(); await page.locator('#start-game').click(); await expect(waiting).toBeVisible();
    await page.locator('[data-character="ash"]').click(); await expect(waiting).toHaveCount(0);
    // Looking away while it waits.
    await page.locator('[data-character="ember"]').click(); await page.locator('#start-game').click(); await expect(waiting).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await expect(waiting).toHaveCount(0);
    // The settings are open when the painting arrives.
    await page.locator('#start-game').click(); await expect(waiting).toBeVisible();
    await page.locator('[data-app-settings]').click();
    gates['hero-ember-motion-v1'](); await page.waitForTimeout(700); expect(await phase()).toBe('ready');
    await page.keyboard.press('Escape'); await expect(waiting).toHaveCount(0);
  } finally { Object.values(gates).forEach(open => open()); }
  await artReady(page); expect(await phase()).toBe('ready');
  await page.locator('#start-game').click(); await expect.poll(phase).toBe('playing');
});

test('a painting that never comes neither ends a run nor holds back the others', async ({page}) => {
  await page.evaluate(() => localStorage.setItem('ash-profile-v1', JSON.stringify({version:1, bestTime:90, totalKills:230})));
  const asked = []; page.on('request', request => asked.push(request.url()));
  let lose; const lost = new Promise(resolve => { lose = resolve; });
  await page.route('**/art/survivor/hero-ember-motion-v1.webp', async route => { await lost; await route.abort(); });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('[data-character="ember"]').click(); await page.locator('#start-game').click();
  await expect(page.locator('#start-game[data-waiting]')).toBeVisible();
  await page.locator('[data-character="ash"]').click(); await page.locator('#start-game').click();
  await expect.poll(async () => (await snapshot(page)).phase).toBe('playing');
  lose();
  await expect.poll(() => asked.some(url => url.includes('ash-sovereign-motion-v1'))).toBe(true);
  expect((await snapshot(page)).phase).toBe('playing'); await expect(page.locator('#retry')).toHaveCount(0);
});

test('short landscape keeps combat return and reroll controls visible without scrolling', async ({page}) => {
  await page.setViewportSize({width:740,height:360});
  const inside = async selector => {
    // Measured once the panel has settled: mid-entrance a 44px button reads 43.99998.
    await page.locator(selector).evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect.getComputedTiming().endTime !== Infinity).map(a => a.finished.catch(() => {}))));
    const box = await page.locator(selector).boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(360);
    expect(box.height).toBeGreaterThanOrEqual(44);
  };
  await page.locator('#start-game').click();
  await page.locator('#pause').click();
  await inside('#resume-game');
  await page.locator('#resume-game').click();
  expect((await snapshot(page)).phase).toBe('playing');
  await scenario(page,'recovery-choice');
  await inside('[data-reroll]');
  await page.locator('[data-reroll]').click();
  expect((await snapshot(page)).rerolls).toBe(0);
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]){
  test(`recovery fruit is readable, pause-safe and collected by movement at ${viewport.width}px`,async({page})=>{
    await page.setViewportSize(viewport);await scenario(page,'recovery');
    await expect(page.locator('#recovery-hint')).toContainText('회복 열매 +25');
    const box=await page.locator('#recovery-hint').boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(viewport.width);
    await page.screenshot({path:`output/playwright/survivor/recovery-${viewport.width}.png`,animations:'disabled'});
    await page.getByRole('button',{name:'일시정지',exact:true}).click();const paused=await snapshot(page);await page.waitForTimeout(150);expect((await snapshot(page)).supplies).toEqual(paused.supplies);
    await page.getByRole('button',{name:'전투 계속하기'}).click();
    await page.keyboard.down('d');await page.keyboard.down('s');
    await expect.poll(async()=>(await snapshot(page)).healing.field).toBe(25);
    await page.keyboard.up('d');await page.keyboard.up('s');expect((await snapshot(page)).player.hp).toBe(65);
    await expect(page.locator('#recovery-hint')).toBeHidden();
  });
}

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]){
test(`late-game entity caps remain stable under a sustained rendered load at ${viewport.width}px`,async({page},testInfo)=>{
  await page.setViewportSize(viewport);await scenario(page,'stress-expansion');
  const timing=await page.evaluate(()=>new Promise(resolve=>{
    const frames=[];let begin=0,last=0;
    function sample(now){if(!begin)begin=now;if(last)frames.push(now-last);last=now;if(now-begin<12000){requestAnimationFrame(sample);return;}frames.sort((a,b)=>a-b);resolve({frames:frames.length,elapsed:now-begin,p50:frames[Math.floor(frames.length*.5)],p95:frames[Math.floor(frames.length*.95)],over50:frames.filter(n=>n>50).length});}
    requestAnimationFrame(sample);
  }));
  const state=await snapshot(page);
  await testInfo.attach('frame-timing.json',{body:JSON.stringify({timing,state:{time:state.time,enemies:state.enemies,gems:state.gems,shots:state.shots}}),contentType:'application/json'});
  console.log('survivor stress timing',JSON.stringify({viewport,...timing}));
  expect(state.enemies).toBe(160);expect(state.gems).toBeLessThanOrEqual(240);expect(state.shots).toBeLessThanOrEqual(80);expect(state.remnants).toBeLessThanOrEqual(32);
  expect(state.phase).toBe('playing');expect(state.time).toBeGreaterThan(250);
  // Match over50: the budget includes 50ms; allow only timestamp roundoff.
  expect(timing.p95).toBeLessThanOrEqual(50 + 1e-6);
  await page.screenshot({path:`output/playwright/survivor/stress-${viewport.width}.png`,animations:'disabled'});
  await page.getByRole('button',{name:'일시정지',exact:true}).click();await expect(page.getByRole('button',{name:'전투 계속하기'})).toBeVisible();
});

}

test('audio starts from a gesture, plays caster cues, and suspends on mute and pause',async({page})=>{
  expect((await snapshot(page)).audio).toBe('uninitialized');
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  await expect.poll(async()=>(await snapshot(page)).audio).toBe('running');
  await scenario(page,'character-ember');
  await expect.poll(async()=>(await snapshot(page)).damageDealt.ember).toBeGreaterThan(0);
  await page.getByRole('button',{name:'소리 끄기'}).click();
  await expect.poll(async()=>(await snapshot(page)).audio).toBe('suspended');
  await page.getByRole('button',{name:'소리 켜기'}).click();
  await expect.poll(async()=>(await snapshot(page)).audio).toBe('running');
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  await expect.poll(async()=>(await snapshot(page)).audio).toBe('suspended');
  await page.getByRole('button',{name:'전투 계속하기'}).click();
  await expect.poll(async()=>(await snapshot(page)).audio).toBe('running');
});

test('a short desktop keeps departure visible while the journal scrolls inside its own workspace',async({page})=>{
  await page.setViewportSize({width:1280,height:600});
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await page.locator('.camp-records summary').scrollIntoViewIfNeeded();
  await expect(page.locator('.camp-records summary')).toBeVisible();
  expect(await page.locator('.camp-journal').evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  expect(await page.locator('#panel').evaluate(el=>el.scrollTop)).toBe(0);
  expect(await page.locator('#overlay').evaluate(el=>el.scrollTop)).toBe(0);
  await expect(page.locator('#start-game')).toBeInViewport();
  const panel=await page.locator('#panel').boundingBox();expect(panel.y+panel.height).toBeLessThanOrEqual(600);
  await expect(page.getByRole('heading',{name:'숙련과 기록',exact:true})).toBeInViewport();
});

test('dense combat retains hero and telegraph silhouettes with reduced motion and grayscale',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});
  await scenario(page,'stress-expansion');await page.waitForTimeout(1500);
  await page.screenshot({path:'output/playwright/survivor/readability-color.png',animations:'disabled'});
  await page.locator('#world').evaluate(canvas=>{canvas.style.filter='grayscale(1)';});
  await page.screenshot({path:'output/playwright/survivor/readability-gray.png',animations:'disabled'});
  await page.locator('#world').evaluate(canvas=>{canvas.style.filter='';});
  await expect(page.locator('#boss-hud')).toBeVisible();
});

for (const [weapon, first, second] of [['sword','sweep','duelist'],['ember','wildfire','detonation'],['orbit','bulwark','horizon']]) {
  test(`specialization ${weapon} offers a real exclusive choice and records selection in pause`, async ({page})=>{
    await scenario(page,`branch-${weapon}`);
    await expect(page.locator(`[data-upgrade="${first}"]`)).toBeVisible();
    await expect(page.locator(`[data-upgrade="${second}"]`)).toBeVisible();
    const time=(await snapshot(page)).time;await page.waitForTimeout(150);expect((await snapshot(page)).time).toBe(time);
    await page.screenshot({path:`output/playwright/survivor/branch-${weapon}.png`});
    await page.locator(`[data-upgrade="${second}"]`).click();
    expect((await snapshot(page)).ranks[second]).toBe(1);expect((await snapshot(page)).ranks[first]).toBe(0);
    await page.keyboard.press('Escape');await expect(page.locator('.build-summary')).toContainText('이번 판의 전투법');
    await expect(page.locator('.build-summary')).not.toContainText('무기 3단계부터');
    await expect(page.locator('.build-summary')).toContainText({duelist:'재사용 +0.12초',detonation:'발사 간격 1.25초',horizon:'회전 반경 +48'}[second]);
  });
}

for (const [weapon, branch, evolution] of [['sword','duelist','dawn'],['ember','wildfire','comet'],['orbit','horizon','lunar']]) {
  test(`weapon identity ${weapon} shows a chosen fork, its actual evolution combination and fresh retry`, async ({page}) => {
    await page.setViewportSize(weapon === 'sword' ? {width:1280,height:720} : weapon === 'ember' ? {width:320,height:640} : {width:740,height:360});
    await scenario(page, `branch-${weapon}`);
    await expect(page.locator('.upgrade-commitment')).toContainText('하나만');
    await expect(page.locator('.upgrade-commitment')).toContainText('진화한 뒤에도 유지');
    await page.locator(`[data-upgrade="${branch}"]`).click();
    const slot = page.locator(`[data-weapon="${weapon}"]`);
    await expect(slot).toHaveAttribute('data-weapon-art', branch);
    await expect(slot).toHaveClass(/is-specialized/);
    await expect(slot.locator('.collection-illustration')).toHaveCount(1);
    await expect(slot.locator('.weapon-state')).toHaveText('전투법');
    await expect(slot).toHaveAttribute('aria-label', new RegExp({duelist:'일점 검법',wildfire:'번지는 불꽃',horizon:'별자리 궤도'}[branch]));
    const bounds = await slot.boundingBox(), viewport = page.viewportSize();
    expect(bounds.x).toBeGreaterThanOrEqual(0); expect(bounds.x+bounds.width).toBeLessThanOrEqual(viewport.width);
    expect(bounds.y+bounds.height).toBeLessThanOrEqual(viewport.height);
    const stateBounds = await slot.locator('.weapon-state').boundingBox(), rankBounds = await slot.locator('span').boundingBox();
    const labelsSeparated = stateBounds.x+stateBounds.width < rankBounds.x || rankBounds.x+rankBounds.width < stateBounds.x || stateBounds.y+stateBounds.height < rankBounds.y || rankBounds.y+rankBounds.height < stateBounds.y;
    expect(labelsSeparated, 'weapon stage and rank must not overlap with any platform font').toBe(true);
    await page.screenshot({path:`output/playwright/survivor/growth-identity-${weapon}.png`,animations:'disabled'});
    // A second fixture supplies earned prerequisites while keeping this same branch.
    // The evolution itself is selected through the real card and chooseUpgrade path.
    await scenario(page, `evolution-specialized-${branch}`);
    expect((await snapshot(page)).ranks[branch]).toBe(1);
    await page.locator(`[data-upgrade="${evolution}"]`).click();
    await expect(slot).toHaveAttribute('data-weapon-art', evolution);
    await expect(slot.locator('.weapon-state')).toHaveText('진화');
    expect((await snapshot(page)).ranks[branch]).toBe(1);
    await expect(slot).toHaveAttribute('aria-label', new RegExp({duelist:'일점 검법',wildfire:'번지는 불꽃',horizon:'별자리 궤도'}[branch]));
    await scenario(page, 'defeat');
    await page.getByRole('button', {name:'다시 숲으로'}).click();
    await expect(page.locator('#weapons .is-specialized, #weapons .is-evolved')).toHaveCount(0);
    await expect(page.locator('[data-weapon="sword"]')).toHaveAttribute('data-weapon-art', 'sword');
  });
}

for (const [art, family, branch] of [['duelist','sword','일점 검법'],['wildfire','ember','번지는 불꽃'],['horizon','orbit','별자리 궤도'],['dawn','sword','일점 검법'],['comet','ember','번지는 불꽃'],['lunar','orbit','별자리 궤도']]) {
  test(`growth card ${art} retains chosen art and specialization when strengthening it`, async ({page}) => {
    await page.setViewportSize(['horizon','lunar'].includes(art) ? {width:740,height:360} : art === 'wildfire' ? {width:320,height:640} : art === 'comet' ? {width:390,height:844} : {width:1280,height:720});
    await scenario(page, `strengthen-${art}`);
    const card = page.locator(`[data-upgrade="${family}"]`);
    await expect(card).toHaveAttribute('data-weapon-art', art);
    await expect(card.locator('.collection-illustration')).toHaveCount(1);
    await expect(card.locator('.upgrade-path')).toHaveText(`${branch} 유지`);
    await expect(card).toContainText('4단계');
    if (art === 'duelist') await expect(card).toContainText('좁은 방향');
    if (art === 'comet') { await expect(card).toContainText('지속 피해'); await expect(card).not.toContainText('터져'); }
    expect(await page.evaluate(()=>document.documentElement.scrollHeight === innerHeight && document.documentElement.scrollWidth === innerWidth)).toBe(true);
    await card.scrollIntoViewIfNeeded();
    await page.screenshot({path:`output/playwright/survivor/growth-upgrade-${art}.png`,animations:'disabled'});
    await page.keyboard.press('1');
    expect((await snapshot(page)).ranks[family]).toBe(4);
    await expect(page.locator(`[data-weapon="${family}"]`)).toHaveAttribute('data-weapon-art', art);
  });
}

test('evolved attacks keep distinct flame cores and ornaments without simulation changes and freeze while paused', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  const result = await page.evaluate(async () => {
    const {createRenderer, createArt} = await import('/src/survivor/render.js');
    const {createGame} = await import('/src/survivor/game.js');
    const canvas = document.createElement('canvas'); canvas.style.cssText='width:800px;height:680px;position:absolute;left:0;top:0';
    document.body.append(canvas);
    // Repeated pixel reads must not switch Chrome's canvas between GPU and CPU rasterization.
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true}), renderer=createRenderer(canvas, await createArt('/').rest());
    const results=[];
    for (const [key,family,kind] of [['dawn','sword','slash'],['comet','ember','ember-burst'],['comet','ember','projectile'],['lunar','orbit','lunar-pulse']]) {
      const game=createGame(42); game.phase='paused'; game.time=60; game.ranks[family]=3;
      game.effects=[{kind,x:130,y:80,range:60,angle:0,halfAngle:1.28,age:.06,life:.3,evolved:false}];
      // Lunar's pulse only exists after evolution; compare to the same scene without that pulse.
      if (key==='lunar') game.effects=[];
      if (kind==='projectile') {
        game.effects=[];
        game.shots=[{x:130,y:80,vx:290,vy:80,life:1,blast:true}];
      }
      const patch=()=>{const {scale}=renderer.render(game), dpr=canvas.width/800;
        const x=key==='dawn'?169:130, y=key==='lunar'?55:80;
        return [...ctx.getImageData(Math.round((400+x*scale)*dpr)-24,Math.round((680*.53+y*scale)*dpr)-24,48,48).data];};
      const basic=patch(); game.ranks[key]=1;
      game.effects=kind==='projectile'?[]:[{kind,x:130,y:80,range:60,angle:0,halfAngle:1.28,age:.06,life:.3,evolved:true}];
      const before=JSON.stringify(game), evolved=patch(), repeat=patch();
      results.push({key:`${key}:${kind}`, changed:evolved.some((v,i)=>v!==basic[i]), frozen:JSON.stringify(evolved)===JSON.stringify(repeat), pure:JSON.stringify(game)===before});
    }
    canvas.remove(); return results;
  });
  for (const row of result) { expect(row.changed,row.key).toBe(true); expect(row.frozen,row.key).toBe(true); expect(row.pure,row.key).toBe(true); }
});
test('altar completes through real time, rewards once, and relic choice resumes input',async({page})=>{
  await scenario(page,'event-altar');await expect(page.locator('#encounter-hud')).toContainText('봉인 제단');
  await page.getByRole('button',{name:'보상 보기'}).click();
  const promised=(await snapshot(page)).encounters[0].rewards;
  await expect(page.locator('[data-preview-relic]')).toHaveCount(3);
  await page.getByRole('button',{name:'전장으로 돌아가기'}).click();
  await expect(page.locator('[data-relic]')).toHaveCount(3,{timeout:15000});
  expect(await page.locator('[data-relic]').evaluateAll(nodes=>nodes.map(n=>n.dataset.relic))).toEqual(promised);
  const before=await snapshot(page);expect(before.encounters[0].state).toBe('completed');await page.waitForTimeout(150);expect((await snapshot(page)).time).toBe(before.time);
  await page.screenshot({path:'output/playwright/survivor/relic-desktop.png'});
  await page.keyboard.press('1');expect((await snapshot(page)).relics).toHaveLength(1);
  await page.keyboard.down('d');await expect.poll(async()=>(await snapshot(page)).player.x).toBeGreaterThan(25);await page.keyboard.up('d');
  await page.keyboard.press('Escape');await expect(page.locator('.build-summary')).toContainText('숲의 유물 1/2');
});
test('chest consent can be declined and accepted curse completes in ordinary time',async({page})=>{
  await scenario(page,'event-chest');
  for(const [width,height] of [[1440,900],[390,844],[740,360]]){await page.setViewportSize({width,height});
   expect(await page.locator('#open-chest').evaluate(button=>button.scrollWidth-button.clientWidth),`${width}px chest button holds its words`).toBeLessThanOrEqual(0);}
  await page.setViewportSize({width:1280,height:720});
  await page.getByRole('button',{name:'저주 상자 살펴보기'}).click();
  await expect(page.getByRole('heading',{name:'저주를 받아들일까요?'})).toBeVisible();
  await expect(page.locator('[data-preview-relic]')).toHaveCount(3);
  const time=(await snapshot(page)).time;await page.waitForTimeout(150);expect((await snapshot(page)).time).toBe(time);
  const heldOffer=(await snapshot(page)).encounters.find(e=>e.kind==='chest').rewards;
  for (const key of ['Escape', 'p']) {
    await page.keyboard.press(key);
    expect((await snapshot(page)).phase).toBe('playing');
    expect((await snapshot(page)).encounters.find(e=>e.kind==='chest').state).toBe('available');
    await page.locator('#open-chest').click();
    expect((await snapshot(page)).encounters.find(e=>e.kind==='chest').rewards).toEqual(heldOffer);
  }
  await page.getByRole('button',{name:'나중에 결정하기'}).click();
  await page.locator('#open-chest').click();
  await page.getByRole('button',{name:'이번 판의 상자 포기'}).click();
  expect((await snapshot(page)).encounters.find(e=>e.kind==='chest').state).toBe('declined');
  await scenario(page,'event-chest');await page.getByRole('button',{name:'저주 상자 살펴보기'}).click();
  const promised=(await snapshot(page)).encounters.find(e=>e.kind==='chest').rewards;
  await page.getByRole('button',{name:'저주 받아들이기'}).click();await expect(page.locator('#encounter-hud')).toContainText('접촉 피해 +25%');
  await page.keyboard.press('Escape');const paused=await snapshot(page);await page.waitForTimeout(150);expect((await snapshot(page)).encounters).toEqual(paused.encounters);
  await page.getByRole('button',{name:'전투 계속하기'}).click();await expect(page.locator('[data-relic]')).toHaveCount(3,{timeout:22000});
  expect(await page.locator('[data-relic]').evaluateAll(nodes=>nodes.map(n=>n.dataset.relic))).toEqual(promised);
  expect((await snapshot(page)).encounters.find(e=>e.kind==='chest').state).toBe('completed');
  await page.locator('[data-relic]').nth(2).click();expect((await snapshot(page)).relics).toHaveLength(1);
});
for(const viewport of [{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
  test(`expansion objectives and choice cards fit ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);await scenario(page,'event-chest');
    const hud=await page.locator('#encounter-hud').boundingBox(),touch=await page.locator('#touch').boundingBox();
    expect(hud.x).toBeGreaterThanOrEqual(0);expect(hud.x+hud.width).toBeLessThanOrEqual(viewport.width);
    if(touch)expect(hud.y+hud.height).toBeLessThan(touch.y);
    await page.screenshot({path:`output/playwright/survivor/event-${viewport.width}.png`});
    await page.getByRole('button',{name:'저주 상자 살펴보기'}).click();await page.getByRole('button',{name:'이번 판의 상자 포기'}).click();
    await scenario(page,'branch-ember');await page.locator('[data-upgrade="wildfire"]').scrollIntoViewIfNeeded();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:`output/playwright/survivor/branch-${viewport.width}.png`});
    await page.locator('[data-upgrade="wildfire"]').click();expect((await snapshot(page)).ranks.wildfire).toBe(1);
  });
}

for (const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`journey reward selection persists and starts a fresh run at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await expect(page.locator('.journey-board')).toHaveAttribute('open','');
  await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
  await expect(page.locator('[data-keepsake="seed"]')).toBeDisabled();
  await scenario(page,'record-journey');
  await expect(page.locator('.result-takeaway')).toContainText('제단의 씨앗');
  await expect(page.locator('.result-takeaway')).toContainText('갈림길의 리본');
  await page.getByRole('button',{name:'출발 준비',exact:true}).click();
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await expect(page.locator('.journey-board')).toHaveAttribute('open','');
  await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
  await expect(page.locator('[data-challenge="altar"]')).toContainText('완료');
  await page.locator('[data-preparation-tab="keepsake"]').click(); await page.locator('[data-keepsake="seed"]').click();
  await expect(page.locator('[data-keepsake="seed"]')).toBeFocused();
  await expect(page.locator('[data-keepsake="seed"]')).toBeInViewport();
  await expect(page.locator('[data-keepsake="seed"]')).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:`output/playwright/survivor/journey-${viewport.width}.png`,animations:'disabled'});
  await reload(page);
  await expect(page.locator('[data-preparation-tab="keepsake"]')).toContainText('제단의 씨앗');
  await expect(page.locator('.journey-preview')).toContainText('보상: 재의 왕관 조각');
  expect((await snapshot(page)).profile.runs).toBe(1);
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  expect((await snapshot(page)).keepsake).toBe('seed');expect((await snapshot(page)).player.maxHp).toBe(90);
  await page.getByRole('button',{name:'일시정지',exact:true}).click();await expect(page.locator('.build-summary')).toContainText('수집 거리 +28');
  await page.getByRole('button',{name:'전투 계속하기'}).click();
  await scenario(page,'defeat');await page.getByRole('button',{name:'다시 숲으로'}).click();
  expect((await snapshot(page)).player.maxHp).toBe(90);expect((await snapshot(page)).relics).toEqual([]);
 });
}

test('legacy earned rewards and storage failure keep optional loadout usable',async({page})=>{
 await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,wins:1,buildDiscoveries:['duelist','wildfire']})));
 await reload(page);await page.locator('.camp-tabs [data-camp-section="journal"]').click();await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
 await expect(page.locator('[data-keepsake="crown"]')).toBeEnabled();
 await expect(page.locator('[data-keepsake="seed"]')).toBeDisabled();
 await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Quota','QuotaExceededError');};});
 await page.locator('[data-preparation-tab="keepsake"]').click(); await page.locator('[data-keepsake="crown"]').click();
 await expect(page.locator('.storage-note')).toBeVisible();
 await page.getByRole('button',{name:'숲에 들어가기'}).click();expect((await snapshot(page)).player.maxHp).toBe(115);
});

test('spores warn before damage, freeze on pause and disappear after expiry',async({page})=>{
 await scenario(page,'enemy-spores');expect((await snapshot(page)).player.hp).toBe(100);
 await page.getByRole('button',{name:'일시정지',exact:true}).click();const paused=await snapshot(page);
 await page.waitForTimeout(250);expect((await snapshot(page)).spores).toEqual(paused.spores);
 await page.getByRole('button',{name:'전투 계속하기'}).click();
 await expect.poll(async()=> (await snapshot(page)).damageTaken.spore).toBeGreaterThan(0);
 await page.keyboard.down('d');await expect.poll(async()=> (await snapshot(page)).player.x).toBeGreaterThan(80);await page.keyboard.up('d');
 const hp=(await snapshot(page)).player.hp;await expect.poll(async()=> (await snapshot(page)).spores.length).toBe(0);
 expect((await snapshot(page)).player.hp).toBe(hp);
});
test('hound warning stays fixed while lateral movement dodges the dash',async({page})=>{
 await scenario(page,'enemy-hound');await expect.poll(async()=> (await snapshot(page)).hunts.length).toBe(1);
 const angle=(await snapshot(page)).hunts[0].angle;
 await page.keyboard.down('s');await expect.poll(async()=> (await snapshot(page)).player.y).toBeGreaterThan(100);await page.keyboard.up('s');
 expect((await snapshot(page)).hunts[0].angle).toBe(angle);
 await expect.poll(async()=> (await snapshot(page)).hunts.length).toBe(0);
 expect((await snapshot(page)).damageTaken.hunt).toBe(0);
});
test('ordinary giant warns then deals its distinct slam damage',async({page})=>{
 await scenario(page,'enemy-giant');await expect.poll(async()=> (await snapshot(page)).slams.length).toBe(1);
 expect((await snapshot(page)).slams[0].radius).toBe(62);
 await expect.poll(async()=> (await snapshot(page)).damageTaken.slam).toBe(18);
});
for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
 test(`new enemy warnings render with reduced motion at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await page.emulateMedia({reducedMotion:'reduce'});await scenario(page,'enemy-warnings');
  await page.getByRole('button',{name:'전투 계속하기'}).click();await page.getByRole('button',{name:'일시정지',exact:true}).click();
  const state=await snapshot(page);expect(state.spores.length).toBe(1);expect(state.hunts.length).toBe(1);expect(state.slams.length).toBe(1);
  const pixels=await page.locator('#world').evaluate(c=>c.toDataURL());
  await test.info().attach('enemy-warnings.png',{body:Buffer.from(pixels.split(',')[1],'base64'),contentType:'image/png'});
  const {writeFile}=await import('node:fs/promises');await writeFile(`output/playwright/survivor/enemy-warnings-${viewport.width}.png`,Buffer.from(pixels.split(',')[1],'base64'));
 });
}

for (const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`recovery choices show current and resulting health without forcing a selection at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'recovery-choice');
  await expect(page.locator('.upgrade-health')).toContainText('27 / 100');
  await expect(page.locator('.upgrade-health')).toContainText('회복 선택 가능');
  await expect(page.locator('.upgrade-card')).toHaveCount(3);await expect(page.locator('.is-recovery')).toHaveCount(2);
  await expect(page.locator('[data-upgrade="sword"]')).toBeFocused();
  await expect(page.locator('[data-upgrade="vitality"] .upgrade-change')).toContainText('최대 체력 100 → 120 · 현재 체력 27 → 57');
  await expect(page.locator('[data-upgrade="heal"] .upgrade-change')).toContainText('체력 27 → 67 / 100');
  const before=await snapshot(page);await page.waitForTimeout(150);expect((await snapshot(page)).time).toBe(before.time);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:`output/playwright/survivor/recovery-choice-${viewport.width}.png`,animations:'disabled'});
  await page.locator('[data-upgrade="vitality"]').click();const result=await snapshot(page);expect(result.player.hp).toBe(57);expect(result.player.maxHp).toBe(120);expect(result.phase).toBe('playing');
  await scenario(page,'recovery-choice');await page.keyboard.press('3');expect((await snapshot(page)).player.hp).toBe(67);
  await scenario(page,'recovery-choice-full');await expect(page.locator('.upgrade-health')).toContainText('100 / 100');
  await expect(page.locator('.is-recovery')).toHaveCount(0);await expect(page.locator('[data-upgrade="heal"] .upgrade-change')).toContainText('체력 100 → 100 / 100');
 });
}

for (const weapon of ['sword','ember','orbit']) test(`basic ${weapon} contact renders and freezes with pause`,async({page})=>{
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  // Observe actual Web Audio nodes, including the contact transient, after a gesture.
  await page.evaluate(()=>{
    window.__contactAudio=[];
    const proto=AudioBufferSourceNode.prototype, original=proto.start;
    proto.start=function(...args){window.__contactAudio.push(this.context.currentTime);return original.apply(this,args);};
  });
  await scenario(page,`impact-${weapon}`);
  await page.waitForFunction(kind=>window.__ASH_QA__.snapshot().effects.includes(kind),`${weapon}-contact`,{polling:'raf'});
  expect((await snapshot(page)).damageDealt[weapon]).toBeGreaterThan(0);
  // Pause within an actual contact so its presentation must use simulation time.
  await page.evaluate(kind=>new Promise(resolve=>{
    const check=()=>{
      if(window.__ASH_QA__.snapshot().effects.includes(kind)){
        document.querySelector('#pause').click();resolve();
      }else requestAnimationFrame(check);
    };check();
  }),`${weapon}-contact`);
  const paused=await snapshot(page);
  expect(paused.phase).toBe('paused');expect(paused.impacts.length).toBeGreaterThan(0);
  await page.waitForTimeout(220);expect((await snapshot(page)).impacts).toEqual(paused.impacts);
  // Hide only the pause dialog for the visual fixture; simulation stays paused.
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='hidden';});
  await page.screenshot({path:`output/playwright/survivor/impact-${weapon}.png`});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:`output/playwright/survivor/impact-${weapon}-reduced-mobile.png`});
  expect((await snapshot(page)).time).toBe(paused.time);
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='';});
  if(weapon!=='orbit') expect(await page.evaluate(()=>window.__contactAudio.length)).toBeGreaterThan(0);
  await page.getByRole('button',{name:'계속하기'}).click();
  await expect.poll(async()=>(await snapshot(page)).time).toBeGreaterThan(paused.time);
});

test('sword animation reads as windup, strike and recovery while pause and reduced motion stay stable',async({page})=>{
  const poses={};
  for(const stage of ['windup','strike','recovery']){
    await scenario(page,`attack-pose-${stage}`);
    const state=await snapshot(page);expect(state.phase).toBe('paused');poses[stage]=state.attackPose;
    await page.locator('#overlay').evaluate(el=>{el.style.visibility='hidden';});
    await page.screenshot({path:`output/playwright/survivor/weight-${stage}.png`});
    await page.waitForTimeout(100);expect((await snapshot(page)).attackPose).toEqual(state.attackPose);
    await page.locator('#overlay').evaluate(el=>{el.style.visibility='';});
  }
  expect(poses.windup.x).toBeLessThan(0);expect(poses.strike.x).toBeGreaterThan(10);
  expect(poses.recovery.x).toBeLessThan(poses.strike.x*.1);
  await page.emulateMedia({reducedMotion:'reduce'});
  expect((await snapshot(page)).attackPose).toEqual({});
});

for(const [weapon,hz] of [['sword',2200],['ember',65],['orbit',1040]]) test(`evolved ${weapon} adds its contact ornament and sound layer`,async({page})=>{
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  await page.evaluate(()=>{
    window.__weightNotes=[];const original=AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime=function(value,...args){window.__weightNotes.push(value);return original.call(this,value,...args);};
  });
  await scenario(page,`impact-evolved-${weapon}`);
  await page.waitForFunction(hz=>window.__weightNotes.includes(hz),hz);
  await page.evaluate(()=>new Promise(resolve=>{
    const check=()=>{
      if(window.__ASH_QA__.snapshot().impacts.some(e=>e.evolved)){document.querySelector('#pause').click();resolve();}
      else requestAnimationFrame(check);
    };check();
  }));
  expect((await snapshot(page)).impacts.some(e=>e.evolved)).toBe(true);
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='hidden';});
  await page.screenshot({path:`output/playwright/survivor/weight-evolved-${weapon}.png`});
  await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:`output/playwright/survivor/weight-evolved-${weapon}-mobile.png`});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

for(const viewport of [{width:1280,height:720},{width:390,height:844}]) test(`elite finish is visible, pause-safe and expires at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'elite-finish');
  await page.evaluate(()=>new Promise(resolve=>{
    const check=()=>{
      if(window.__ASH_QA__.snapshot().eliteFinish){document.querySelector('#pause').click();resolve();}
      else requestAnimationFrame(check);
    };check();
  }));
  const paused=await snapshot(page);expect(paused.phase).toBe('paused');expect(paused.eliteKills).toBe(1);expect(paused.player.hp).toBe(75);
  await page.waitForTimeout(150);expect((await snapshot(page)).eliteFinish).toEqual(paused.eliteFinish);
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='hidden';});
  await page.screenshot({path:`output/playwright/survivor/weight-elite-${viewport.width}.png`});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.screenshot({path:`output/playwright/survivor/weight-elite-${viewport.width}-reduced.png`});
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='';});
  await page.getByRole('button',{name:'계속하기'}).click();
  await expect.poll(async()=>(await snapshot(page)).eliteFinish).toBe(null);
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568}]) test(`player damage direction, loss trail and recovery remain readable at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);
  await scenario(page,'player-hurt');
  await expect(page.locator('#hero-name')).toHaveText('−8 · 접촉');
  expect((await snapshot(page)).hurtFeedback.pose.x).toBeGreaterThan(0);
  expect((await snapshot(page)).player.hp).toBe(92);
  await expect(page.locator('#hp-loss')).toHaveAttribute('style',/100%/);
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='hidden';});
  await page.screenshot({path:`output/playwright/survivor/hurt-${viewport.width}.png`});
  const state=await snapshot(page);await page.waitForTimeout(150);
  expect((await snapshot(page)).hurtFeedback).toEqual(state.hurtFeedback);
  await page.emulateMedia({reducedMotion:'reduce'});
  expect((await snapshot(page)).hurtFeedback.pose).toEqual({});
  await expect(page.locator('#hp-loss')).toHaveAttribute('style',/92%/);
  await page.screenshot({path:`output/playwright/survivor/hurt-reduced-${viewport.width}.png`});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='';});
  await page.getByRole('button',{name:'전투 계속하기'}).click();
  await page.keyboard.down('d');
  await expect.poll(async()=>(await snapshot(page)).player.x).toBeGreaterThan(35);
  await page.keyboard.up('d');
  await expect.poll(async()=>(await snapshot(page)).hurtFeedback).toBeNull();
  await expect(page.locator('#hero-name')).toHaveText('잿빛 검사');
  await scenario(page,'combat');expect((await snapshot(page)).player.impact).toBeNull();
});

test('hurt sound cuts through foreground cooldown and briefly reserves contact audio',async({page})=>{
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  const record=await page.evaluate(async()=>{
    const {createAudio}=await import('/src/survivor/audio.js');
    const NativeContext=window.AudioContext,context=new NativeContext(),notes=[];
    let audio;
    // Isolate this emitter; observing every AudioParam also observes the game.
    try {
      window.AudioContext=function(){return context;};
      audio=createAudio();audio.unlock();
    } finally { window.AudioContext=NativeContext; }
    try {
      for(let i=0;i<20&&audio.state()!=='running';i++)await new Promise(r=>setTimeout(r,20));
      if(audio.state()!=='running')throw new Error('Audio context did not unlock');
      const createOscillator=context.createOscillator.bind(context);
      context.createOscillator=()=>{
        const voice=createOscillator(),set=voice.frequency.setValueAtTime.bind(voice.frequency);
        voice.frequency.setValueAtTime=(value,...args)=>{notes.push(value);return set(value,...args);};
        return voice;
      };
      // The hardware clock can advance during native node creation on a busy
      // runner. Verify the gate's time boundaries, not that setup took <180ms.
      const start=context.currentTime;let now=start;
      Object.defineProperty(context,'currentTime',{configurable:true,get:()=>now});
      audio.play('level');audio.play('hurt');
      await new Promise(r=>setTimeout(r,220)); // Wall time alone cannot expire this clock's window.
      audio.play('blade-impact');const immediate=[...notes];
      now=start+.179;audio.play('blade-impact');const reserved=[...notes];
      now=start+.181;audio.play('blade-impact');const resumed=[...notes];
      return {immediate,reserved,resumed};
    } finally { await context.close(); }
  });
  expect(record.immediate).toContain(145);expect(record.immediate).toContain(72);
  expect(record.immediate).not.toContain(170);expect(record.reserved).not.toContain(170);expect(record.resumed).toContain(170);
});

test('long player damage labels fit the narrow HUD',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await scenario(page,'enemy-hound');
  await page.waitForFunction(()=>window.__ASH_QA__.snapshot().hurtFeedback?.source==='hunt');
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  await expect(page.locator('#hero-name')).toHaveText('−12 · 사냥개 돌진');
  const fits=await page.evaluate(()=>{
    const box=selector=>document.querySelector(selector).getBoundingClientRect();
    const text=box('#hero-name'),clear=other=>text.right<=other.left||other.right<=text.left||text.bottom<=other.top||other.bottom<=text.top;
    const label=document.querySelector('#hero-name');
    return text.left>=0&&label.scrollWidth<=label.clientWidth&&['#level-badge','.health','#weapons','.clock-pocket'].every(name=>clear(box(name)));
  });
  expect(fits).toBe(true);
  await page.locator('#overlay').evaluate(el=>{el.style.visibility='hidden';});
  await page.screenshot({path:'output/playwright/survivor/hurt-hound-320.png'});
});

for (const viewport of [{width:1280,height:720},{width:320,height:740},{width:740,height:360}]) {
  test(`combat pacing countdown freezes and stays readable at ${viewport.width}x${viewport.height}`, async ({page}) => {
    await page.setViewportSize(viewport);
    for (const [name, kind, label] of [['pacing-surge','surge','밀려오는 무리'],['pacing-rest','rest','숨 고르기']]) {
      await scenario(page, name);
      await expect(page.locator('#phase-label')).toContainText(label);
      await expect(page.locator('#phase-label')).toHaveAttribute('data-pacing',kind);
      const bounds = await page.locator('#phase-label').boundingBox();
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.getByRole('button',{name:'일시정지',exact:true}).click();
      const paused = await snapshot(page);
      await page.waitForTimeout(150);
      expect((await snapshot(page)).pacing.remaining).toBe(paused.pacing.remaining);
      await page.getByRole('button',{name:'전투 계속하기'}).click();
      await expect.poll(async () => (await snapshot(page)).pacing.remaining).toBeLessThan(paused.pacing.remaining);
      await page.screenshot({path:`output/playwright/survivor/${name}-${viewport.width}.png`});
    }
    await scenario(page,'pacing-boss');
    await expect(page.locator('#phase-label')).toHaveText('최후의 대결');
    expect((await snapshot(page)).boss).not.toBeNull();
  });
}

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`reward preview freezes the objective, fits and resumes without a grant at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'event-altar');
  await page.getByRole('button',{name:'보상 보기'}).click();
  await expect(page.getByRole('heading',{name:'봉인 제단의 보상'})).toBeVisible();
  await expect(page.locator('[data-preview-relic]')).toHaveCount(3);
  await expect(page.locator('.relic-context.is-future')).toContainText('무기 필요');
  const before=await snapshot(page);await page.waitForTimeout(150);
  expect((await snapshot(page)).time).toBe(before.time);
  expect((await snapshot(page)).encounters).toEqual(before.encounters);
  await page.keyboard.press('1');expect((await snapshot(page)).phase).toBe('preview');
  expect((await snapshot(page)).relics).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:`output/playwright/survivor/reward-preview-${viewport.width}.png`});
  await page.getByRole('button',{name:'전장으로 돌아가기'}).click();
  await expect.poll(async()=>(await snapshot(page)).time).toBeGreaterThan(before.time);
  await page.getByRole('button',{name:'보상 보기'}).click();
  expect((await snapshot(page)).encounters[0].rewards).toEqual(before.encounters[0].rewards);
  await page.keyboard.press('Escape');expect((await snapshot(page)).phase).toBe('playing');
 });
}

for (const viewport of [{width:1280,height:720},{width:1280,height:600},{width:390,height:844},{width:320,height:568},{width:640,height:360},{width:740,height:360}]) {
  test(`departure stays visible across workspaces and scrolling at ${viewport.width}x${viewport.height}`, async ({page}) => {
    await page.setViewportSize(viewport);
    await page.locator('#panel').evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
    const before = await page.locator('#start-game').boundingBox();
    await expect(page.locator('#start-game')).toBeInViewport();
    await page.locator('[data-preparation-tab="keepsake"]').click(); await page.locator('[data-keepsake="bookmark"]').scrollIntoViewIfNeeded();
    const after = await page.locator('#start-game').boundingBox();
    expect(after).toEqual(before);
    await page.locator('.camp-tabs [data-camp-section="journal"]').focus(); await page.keyboard.press('Enter');
    await expect(page.locator('.camp-journal')).toBeVisible(); await expect(page.locator('.camp-controls')).toBeHidden();
    await page.locator('.camp-records summary').scrollIntoViewIfNeeded();
    await expect(page.locator('#start-game')).toBeInViewport();
    await page.locator('[data-open-codex]').click(); await page.keyboard.press('Escape');
    await expect(page.locator('.camp-journal')).toBeVisible(); await expect(page.locator('[data-open-codex]')).toBeFocused();
    await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
    await page.locator('[data-character="ash"]').click();
    await expect(page.locator('[data-character="ash"]')).toBeFocused();
    expect(await page.evaluate(() => ({y:document.documentElement.scrollHeight-innerHeight,x:document.documentElement.scrollWidth-innerWidth,panel:document.querySelector('#panel').scrollTop}))).toEqual({y:0,x:0,panel:0});
    await expect(page.locator('#start-game')).toBeInViewport();
    const roster = page.locator('.companion-roster');
    await expect(roster).toBeInViewport({ratio:1});
    for (const id of ['ash','ember','grove']) await expect(roster.locator(`[data-character="${id}"]`)).toBeInViewport({ratio:1});
    await page.locator('[data-preparation-tab="inheritance"]').click();
    const readable = await page.locator('.companion-signature').evaluate(el => {
      const channels=value=>value.match(/[\d.]+/g).map(Number);
      const foreground=channels(getComputedStyle(el).color),surface=channels(getComputedStyle(el.closest('.camp-controls')).backgroundColor),alpha=surface[3]??1;
      // A white backing is the least favorable backdrop for this light text
      // on a translucent dark panel; no exact palette value is required.
      const background=surface.slice(0,3).map(c=>c*alpha+255*(1-alpha));
      const luminance=rgb=>rgb.slice(0,3).map(c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;}).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
      const light=luminance(foreground),dark=luminance(background);
      return {size:parseFloat(getComputedStyle(el).fontSize),contrast:(Math.max(light,dark)+.05)/(Math.min(light,dark)+.05)};
    });
    expect(readable.size).toBeGreaterThanOrEqual(12);
    expect(readable.contrast).toBeGreaterThanOrEqual(4.5);
    if(viewport.width>680) {
      const hero=await page.locator('.camp-scene .hero-art').boundingBox(),caption=await page.locator('.camp-stage-caption').boundingBox();
      expect(Math.min(hero.x+hero.width,caption.x+caption.width)-Math.max(hero.x,caption.x)<=0||Math.min(hero.y+hero.height,caption.y+caption.height)-Math.max(hero.y,caption.y)<=0).toBe(true);
    } else if(viewport.height>viewport.width) {
      const caption=await page.locator('.camp-stage-caption').boundingBox(), rosterBox=await roster.boundingBox();
      expect(caption.y+caption.height).toBeLessThanOrEqual(rosterBox.y+1);
    }
    await page.screenshot({path:`output/playwright/survivor/polish-preparation-${viewport.width}x${viewport.height}.png`,animations:'disabled'});
    await page.locator('#start-game').click(); expect((await snapshot(page)).phase).toBe('playing');
  });
}

test('all illustrated companions load, follow selection and keep motion optional', async ({page}) => {
  await page.evaluate(() => localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,bestTime:90,totalKills:230})));
  await reload(page);
  for (const id of ['ash','ember','grove']) {
    await page.locator(`[data-character="${id}"]`).click();
    const portrait = page.locator('.camp-portrait');
    await expect(portrait).toHaveAttribute('src',`/art/survivor/portrait-${id}-v1.webp`);
    await expect.poll(() => portrait.evaluate(img => img.complete && img.naturalWidth === 1024 && img.naturalHeight === 1536)).toBe(true);
    expect((await snapshot(page)).characterId).toBe(id);
    await page.screenshot({path:`output/playwright/survivor/illustrated-${id}.png`,animations:'disabled'});
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('[data-character="ash"]').click();
  expect(await page.locator('.camp-portrait').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
  await page.locator('.companion-guide summary').click();
  await expect(page.locator('.companion-guide')).toContainText('검 적중 6회로 충전');
  await expect(page.locator('.companion-guide')).toContainText('E 또는 고유기 버튼');
  await page.locator('#start-game').click();expect((await snapshot(page)).characterId).toBe('ash');
});

test('original collection art reveals real discoveries and the result links to the recorded page', async ({page}) => {
  await page.locator('[data-open-codex]').click();
  await expect(page.locator('.collection-illustration.is-silhouette')).toHaveCount(19);
  await page.locator('[data-codex-entry="relic:bell"]').click();
  await expect(page.locator('.codex-detail .collection-illustration')).toHaveClass(/is-silhouette/);
  await page.screenshot({path:'output/playwright/survivor/polish-codex-locked.png',animations:'disabled'});
  await page.keyboard.press('Escape');
  await scenario(page,'record-experiment');
  await expect(page.locator('.earned-rewards [data-result-entry^="branch:"], .earned-rewards [data-result-entry^="evolution:"], .earned-rewards [data-result-entry^="relic:"]')).toHaveCount(3);
  await expect(page.locator('.earned-rewards .collection-illustration.is-silhouette')).toHaveCount(0);
  await page.screenshot({path:'output/playwright/survivor/polish-discovery-result.png',animations:'disabled'});
  await page.locator('[data-result-entry="branch:sweep"]').click();
  await expect(page.locator('[data-codex-entry="branch:sweep"]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('[data-codex-entry="branch:sweep"]')).toBeFocused();
  await expect(page.locator('.codex-detail .collection-illustration')).not.toHaveClass(/is-silhouette/);
  expect((await snapshot(page)).profile.runs).toBe(1);
  await page.screenshot({path:'output/playwright/survivor/polish-codex-discovered.png',animations:'disabled'});
  await page.keyboard.press('Escape'); await page.locator('#restart-game').click();
  expect((await snapshot(page)).ranks.sweep).toBe(0);
});

for (const [name,key] of [['evolution','dawn'],['evolution-comet','comet'],['evolution-lunar','lunar']]) {
  test(`real ${key} choice celebrates without changing pause, reduced motion or retry`, async ({page}) => {
    await scenario(page,name); await page.locator(`[data-upgrade="${key}"]`).click();
    await expect.poll(async()=>(await snapshot(page)).celebration?.key).toBe(key);
    await page.getByRole('button',{name:'일시정지',exact:true}).click();
    const frozen = await snapshot(page);
    await page.waitForTimeout(150); expect((await snapshot(page)).celebration).toEqual(frozen.celebration);
    await page.locator('#overlay').evaluate(el=>el.style.visibility='hidden');
    await page.screenshot({path:`output/playwright/survivor/polish-evolution-${key}.png`});
    await page.emulateMedia({reducedMotion:'reduce'});
    // MediaQueryList updates may reach existing objects on the next frame (WebKit/Firefox).
    await expect.poll(async()=>(await snapshot(page)).celebration?.shards).toBe(0);
    expect((await snapshot(page)).time).toBe(frozen.time);
    await page.locator('#overlay').evaluate(el=>el.style.visibility='');
    await page.getByRole('button',{name:'계속하기'}).click();
    await expect.poll(async()=>(await snapshot(page)).celebration).toBeNull();
    await scenario(page,'defeat'); await page.locator('#restart-game').click();
    expect((await snapshot(page)).celebration).toBeNull();
  });
}

for (const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`new discovery results keep retry and preparation visible at ${viewport.width}px`, async ({page}) => {
  await page.setViewportSize(viewport); await scenario(page,'record-experiment');
  await expect(page.locator('#restart-game')).toBeInViewport(); await expect(page.locator('#camp-game')).toBeInViewport();
  if(viewport.width===1280) {
    const summary=await page.locator('.result-summary').boundingBox(), ledger=await page.locator('.result-ledger').boundingBox();
    expect(summary.x+summary.width).toBeLessThanOrEqual(ledger.x+1);
    expect(Math.abs(summary.y-ledger.y)).toBeLessThan(2);
  }
  await page.locator('.battle-record summary').scrollIntoViewIfNeeded();
  await expect(page.locator('#restart-game')).toBeInViewport(); await expect(page.locator('#camp-game')).toBeInViewport();
  expect(await page.locator('#panel').evaluate(el=>el.scrollTop)).toBe(0);
  expect(await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight)).toBe(0);
  await page.locator('[data-result-entry="branch:sweep"]').click();
  if(viewport.width<=680) await expect(page.locator('.codex-detail h2')).toBeFocused();
  else await expect(page.locator('[data-codex-entry="branch:sweep"]')).toBeFocused();
  await page.keyboard.press('Escape'); await page.locator('#restart-game').click();
  expect((await snapshot(page)).phase).toBe('playing'); expect((await snapshot(page)).ranks.sweep).toBe(0);
 });
}

for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
 test(`earned result highlights lead to unequipped preparation at ${viewport.width}px`, async ({page}) => {
  await page.setViewportSize(viewport); await scenario(page,'record-experiment');
  await expect(page.locator('.result-earned')).toContainText('새 발견 3');
  await expect(page.locator('.result-earned')).toContainText('동료 합류 2');
  await expect(page.locator('.result-earned')).toContainText('기념품 해금 1');
  await expect(page.locator('.result-earned')).toContainText('숙련 인장 1');
  await expect(page.locator('.earned-rewards')).toContainText('반월 검법');
  await expect(page.locator('.earned-rewards')).toContainText('불씨술사');
  await expect(page.locator('[data-result-preparation="keepsake"]')).toBeInViewport({ratio:1});
  await expect(page.locator('#restart-game')).toBeInViewport({ratio:1});
  await expect(page.locator('#camp-game')).toBeInViewport({ratio:1});
  await page.screenshot({path:`output/playwright/survivor/earned-result-${viewport.width}.png`,animations:'disabled'});
  const before=await snapshot(page);
  await page.locator('[data-result-preparation="keepsake"]').click();
  await expect(page.locator('#prepare-tab-keepsake')).toHaveAttribute('aria-selected','true');
  await expect(page.locator('[data-keepsake="bookmark"]')).toBeFocused();
  await expect(page.locator('[data-keepsake="bookmark"]')).toBeInViewport({ratio:1});
  const after=await snapshot(page);
  expect(after.profile.runs).toBe(before.profile.runs);
  expect(after.profile.keepsake).toBe('none'); expect(after.keepsake).toBe('none');
  expect(await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight)).toBe(0);
  await page.locator('[data-keepsake="bookmark"]').press('Enter');
  await reload(page);
  expect((await snapshot(page)).profile.keepsake).toBe('bookmark');
 });
}

test('result companion shortcut opens its actual codex group without selecting or granting twice',async({page})=>{
 await page.setViewportSize({width:740,height:360});
 await scenario(page,'record-unlock');
 await expect(page.locator('[data-result-entry="companion:ember"]')).toHaveAttribute('data-result-entry','companion:ember');
 await expect(page.locator('[data-result-entry="companion:ember"]')).toBeInViewport({ratio:1});
 const before=await snapshot(page);
 await page.locator('[data-result-entry="companion:ember"]').click();
 await expect(page.locator('[data-codex-filter="companions"]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.codex-detail h2')).toHaveText('불씨술사');
 expect((await snapshot(page)).profile.runs).toBe(before.profile.runs);
 expect((await snapshot(page)).characterId).toBe('ash');
 await page.keyboard.press('Escape'); await page.locator('#restart-game').click();
 expect((await snapshot(page)).phase).toBe('playing');
});

test('no new rewards honestly show a next goal and keep detailed battle records optional',async({page})=>{
 await page.setViewportSize({width:320,height:568}); await scenario(page,'defeat');
 await expect(page.locator('.result-earned')).toContainText('새 발견은 없지만');
 await expect(page.locator('.result-earned li')).toHaveCount(0);
 await expect(page.locator('.result-next-step')).toContainText('불씨술사 합류');
 await expect(page.locator('.run-notes')).not.toHaveAttribute('open','');
 await expect(page.locator('[data-result-entry]')).toBeInViewport({ratio:1});
 await page.locator('[data-result-entry]').click();
 await expect(page.locator('.codex-detail h2')).toBeFocused();
 await expect(page.locator('.codex-detail h2')).toHaveText('불씨술사');
 await page.keyboard.press('Escape'); await expect(page.locator('[data-result-entry]')).toBeFocused();
});

test('starting another journey clears the previous combat announcement',async({page})=>{
 await scenario(page,'recovery-choice'); await page.locator('[data-upgrade="vitality"]').click();
 await expect(page.locator('#reward-notice')).toBeVisible();
 await expect(page.locator('#reward-notice')).toContainText('27 → 57');
 await scenario(page,'defeat'); await page.locator('#restart-game').click();
 await expect(page.locator('#notice')).toHaveText('');
 await expect(page.locator('#notice')).not.toHaveClass(/show/);
 await expect(page.locator('#reward-notice')).toBeHidden();
 await expect(page.locator('#reward-notice')).toHaveText('');
});

for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
 test(`choice list scrolls internally and keeps reroll reachable at ${viewport.width}px`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'branch-sword');
  const frozen=await snapshot(page);
  for (const card of await page.locator('[data-upgrade]').all()) {
    expect(await card.evaluate(el=>el.scrollHeight-el.clientHeight), 'choice content must not be clipped').toBeLessThanOrEqual(2);
  }
  await expect(page.locator('[data-reroll]')).toBeInViewport({ratio:1});
  await page.locator('[data-upgrade]').last().scrollIntoViewIfNeeded();
  await expect(page.locator('[data-reroll]')).toBeInViewport({ratio:1});
  expect(await page.locator('#panel').evaluate(el=>el.scrollTop)).toBe(0);
  expect(await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight)).toBe(0);
  expect((await snapshot(page)).time).toBe(frozen.time);
  await page.screenshot({path:`output/playwright/survivor/choices-polish-${viewport.width}.png`,animations:'disabled'});
  await page.locator('[data-reroll]').click();
  await expect(page.locator('.reroll-row')).toContainText('후보가 바뀌었어요.');
 });
}

test('reward feedback survives a pause and leaves the field after active play',async({page})=>{
 await scenario(page,'recovery-choice');await page.locator('[data-upgrade="vitality"]').click();
 await expect(page.locator('#reward-notice')).toBeVisible();
 await expect(page.locator('#reward-notice')).toContainText('27 → 57');
 await page.getByRole('button',{name:'일시정지',exact:true}).click();
 const paused=await snapshot(page);await page.waitForTimeout(3300);
 expect((await snapshot(page)).time).toBe(paused.time);
 await expect(page.locator('#reward-notice')).toBeHidden();
 await page.locator('#resume-game').click();
 await expect(page.locator('#reward-notice')).toBeVisible();
 await expect(page.locator('#reward-notice')).toBeHidden({timeout:5000});
});


test('a saved alternate inheritance yields to a branch goal when switching companions', async ({page}) => {
  await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,selected:'ash',bestTime:90,buildDiscoveries:['detonation'],inheritances:{ember:'detonation'}})));
  await reload(page);await page.locator('[data-open-codex]').click();
  await page.locator('[data-codex-entry="branch:wildfire"]').click();await page.locator('[data-codex-goal]').click();
  await page.locator('[data-close-codex]').click();await page.locator('[data-character="ember"]').click();
  const state=await snapshot(page);expect(state.goal).toBe('branch:wildfire');expect(state.inheritance).toBeNull();expect(state.ranks.detonation).toBe(0);
  expect(state.profile.inheritances.ember).toBeNull();
  await reload(page);expect((await snapshot(page)).inheritance).toBeNull();
  await expect(page.locator('[data-inheritance="none"]')).toHaveAttribute('aria-pressed','true');
});

test('actual flame release is visible while kiting in both directions and stays compact',async({page})=>{
  const result=await page.evaluate(async()=>{
    const {createRenderer,createArt}=await import('/src/survivor/render.js');
    const {createGame,startGame,spawnEnemy,updateGame}=await import('/src/survivor/game.js');
    const canvas=document.createElement('canvas');canvas.style.cssText='width:800px;height:680px';document.body.append(canvas);
    // Fix the readback backend before renderer creation; repeated pixel reads must not switch rasterizers.
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true}),renderer=createRenderer(canvas,await createArt('/').rest());
    const reports=[];
    for(const facing of [-1,1]) {
      const g=createGame(42,'ember');startGame(g);g.spawnClock=999;g.emberClock=0;
      const e=spawnEnemy(g,0,false,{x:facing*180,y:0});e.speed=0;
      updateGame(g,1/60,{x:-facing,y:0});g.phase='paused';
      const launch=g.effects.find(e=>e.kind==='ember-launch');
      renderer.render(g); // The first frame fills the scenery caches.
      const before=JSON.stringify(g),{scale}=renderer.render(g),ratio=canvas.width/800;const lit=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      g.effects=g.effects.filter(e=>e!==launch);renderer.render(g);const base=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let count=0,reach=0,meanX=0;
      // Measure the bright cue, above low-contrast edge rasterization differences.
      for(let i=0;i<base.length;i+=4)if(Math.abs(lit[i]-base[i])+Math.abs(lit[i+1]-base[i+1])+Math.abs(lit[i+2]-base[i+2])>50){
        count++;const x=((i/4)%canvas.width-canvas.width/2)/ratio/scale,y=(Math.floor(i/4/canvas.width)-canvas.height*.53)/ratio/scale;
        meanX+=x;reach=Math.max(reach,Math.hypot(x,y));
      }
      g.effects.push(launch);const stable=JSON.stringify(g);renderer.render(g);
      reports.push({facing,count,reach,meanX:meanX/(count||1),stable:stable===JSON.stringify(g),emitted:JSON.parse(before).shots.length});
    }
    canvas.remove();return reports;
  });
  for(const r of result){expect(r.emitted).toBeGreaterThan(0);expect(r.count).toBeGreaterThan(15);expect(r.reach).toBeLessThan(76);expect(r.meanX*r.facing).toBeGreaterThan(18);expect(r.stable).toBe(true);}
});

for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
  test(`preparation tabs and next mission stay reachable at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);
    const before=(await snapshot(page)).profile;
    for(const section of ['keepsake','vow','inheritance']) {
      await page.locator(`[data-preparation-tab="${section}"]`).click();
      await expect(page.locator(`[data-preparation-tab="${section}"]`)).toBeFocused();
      await expect(page.locator(`[data-preparation-tab="${section}"]`)).toHaveAttribute('aria-selected','true');
      await expect(page.locator('[role="tabpanel"]:visible')).toHaveCount(1);
      await expect(page.locator(`[data-preparation-section="${section}"]`)).toBeVisible();
      await expect(page.locator(`[data-preparation-section="${section}"] button`).first()).toBeInViewport({ratio:.5});
      await expect(page.locator('#start-game')).toBeInViewport({ratio:1});
      await expect(page.locator('.camp-mission')).toBeInViewport({ratio:1});
    }
    await page.locator('.camp-mission').click();
    await expect(page.locator('.codex-detail h2')).toHaveText('불씨술사');
    if(viewport.width<=680) await expect(page.locator('.codex-detail h2')).toBeFocused();
    expect((await snapshot(page)).profile).toEqual(before);
    await page.keyboard.press('Escape');
    expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
    await expect(page.locator('#start-game')).toBeInViewport({ratio:1});
  });
  test(`journey equipment inspection freezes the run and keeps resume visible at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.locator('#start-game').click();
    await page.locator('[data-inspect-weapon="sword"]').click();
    await expect(page.locator('[data-build-weapon="sword"]')).toBeFocused();
    const before=await snapshot(page);
    await page.locator('[data-pause-tab="settings"]').click();
    await page.locator('[data-preference="damageNumbers"]').uncheck();
    await page.locator('[data-preference="motion"]').selectOption('reduced');
    await page.locator('[data-preference="motion"]').press('p');
    await page.locator('[data-preference="motion"]').press('Escape');
    expect((await snapshot(page)).phase).toBe('paused');
    await expect(page.locator('body')).toHaveClass(/reduce-motion/);
    await expect(page.locator('#resume-game')).toBeInViewport({ratio:1});
    const after=await snapshot(page);
    expect(after.time).toBe(before.time); expect(after.ranks).toEqual(before.ranks); expect(after.profile).toEqual(before.profile);
    expect(after.phase).toBe('paused');
    await page.screenshot({path:`output/playwright/survivor/journey-settings-${viewport.width}.png`});
    await page.locator('#resume-game').click();
    await expect.poll(async()=>(await snapshot(page)).time).toBeGreaterThan(before.time);
    await reload(page);
    expect((await snapshot(page)).preferences).toEqual({motion:'reduced',damageNumbers:false,haptics:true,music:6,effects:10});
    expect((await snapshot(page)).profile).toEqual(before.profile);
  });
}

test('journey growth context reflects current ranks and a ready evolution',async({page})=>{
  await scenario(page,'recovery-choice');
  await expect(page.locator('.growth-recipe')).toContainText('황동 검 1/3');
  await expect(page.locator('.growth-recipe')).toContainText('여명의 검');
  await expect(page.locator('[data-upgrade="sword"] .recipe-link')).toContainText('2단계 · 레벨 3부터 전투법 후보');
  await expect(page.locator('[data-upgrade="sword"] .recipe-link')).toContainText('반월 검법 · 일점 검법');
  await scenario(page,'evolution');
  await expect(page.locator('.growth-recipe')).toContainText('조건 완성 · 이번 선택에서 진화하세요');
  await expect(page.locator('.growth-recipe .recipe-parts')).toHaveCount(0);
  await expect(page.locator('[data-upgrade="dawn"] .pick-label')).toContainText('지금 진화하기');
  await page.screenshot({path:'output/playwright/survivor/journey-growth.png'});
  await page.locator('[data-upgrade="dawn"]').click();
  await page.locator('[data-inspect-weapon="sword"]').click();
  await expect(page.locator('[data-build-weapon="sword"]')).toContainText('진화 완료');
});

test('journey damage-number preference keeps impact rendering and the simulation intact',async({page})=>{
  const result=await page.evaluate(async()=>{
    const {createRenderer,createArt}=await import('/src/survivor/render.js'),{createGame}=await import('/src/survivor/game.js');
    const canvas=document.createElement('canvas');canvas.style.cssText='width:800px;height:680px';document.body.append(canvas);
    const preferences={damageNumbers:true,motion:'system'},renderer=createRenderer(canvas,await createArt('/').rest(),preferences),g=createGame(42);
    g.phase='paused';g.effects=[{kind:'damage',x:160,y:0,text:42,tone:'#ffe0a0',age:.1,life:.55},{kind:'slash',x:0,y:0,angle:0,range:130,halfAngle:1.2,life:.22,age:.06}];
    const ctx=canvas.getContext('2d'),draw=ctx.fillText.bind(ctx);let numbers=[];
    ctx.fillText=(text,...args)=>{if(String(text)==='42')numbers.push(text);return draw(text,...args);};
    const before=JSON.stringify(g); renderer.render(g);const withNumbers=numbers.length;numbers=[];
    preferences.damageNumbers=false;renderer.render(g);const withoutNumbers=numbers.length;
    const impacted=ctx.getImageData(0,0,canvas.width,canvas.height).data.slice();const unchanged=before===JSON.stringify(g);
    g.effects=[];renderer.render(g);const clear=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    const visibleImpact=impacted.some((v,i)=>v!==clear[i]);canvas.remove();return {withNumbers,withoutNumbers,unchanged,visibleImpact};
  });
  expect(result.withNumbers).toBeGreaterThan(0);expect(result.withoutNumbers).toBe(0);
  expect(result.unchanged).toBe(true);expect(result.visibleImpact).toBe(true);
});


test('preparation tabs preserve choice, support arrow keys and return from the codex', async ({page}) => {
  const saved=(await snapshot(page)).profile;
  await page.locator('[data-preparation-tab="inheritance"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-preparation-tab="keepsake"]')).toBeFocused();
  await expect(page.locator('#prepare-keepsake')).toBeVisible();
  await page.locator('[data-keepsake="none"]').click();
  await expect(page.locator('[data-keepsake="none"]')).toBeFocused();
  await expect(page.locator('[data-preparation-tab="keepsake"]')).toHaveAttribute('aria-selected','true');
  await page.locator('[data-open-codex]').click(); await page.keyboard.press('Escape');
  await expect(page.locator('#prepare-keepsake')).toBeVisible();
  await expect(page.locator('[data-open-codex]')).toBeFocused();
  await page.locator('[data-preparation-tab="keepsake"]').focus(); await page.keyboard.press('End');
  await expect(page.locator('[data-preparation-tab="vow"]')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-preparation-tab="inheritance"]')).toBeFocused();
  expect((await snapshot(page)).profile).toEqual(saved);
});
for(const viewport of [{width:320,height:568},{width:740,height:360}]) {
  test(`growth decisions stay accessible without page scrolling at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);
    await scenario(page,'recovery-choice');
    await expect(page.locator('[data-upgrade="sword"]')).toHaveAttribute('data-choice-kind','upgrade');
    await expect(page.locator('[data-upgrade="heal"]')).toHaveAttribute('data-choice-kind','recovery');
    await expect(page.locator('[data-upgrade="sword"] .choice-heading')).toContainText('1 → 2단계');
    await page.locator('[data-upgrade="heal"]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-upgrade="heal"]')).toBeInViewport();
    expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
    await page.screenshot({path:`output/playwright/survivor/benchmark-growth-${viewport.width}.png`,animations:'disabled'});
    await page.locator('[data-upgrade="heal"]').click();
    expect((await snapshot(page)).phase).toBe('playing');
  });
}


test('fractional XP stays precise while its HUD text stays readable',async({page})=>{
  await scenario(page,'fractional-xp');
  const before=await snapshot(page);
  expect(before.xp).toBeCloseTo(1.6,10);
  await expect(page.locator('#xp-bar')).toHaveAttribute('aria-valuetext',/^1\.6 \/ 15 /);
  await page.locator('[data-upgrade]').first().click();
  await page.locator('#pause').click();
  expect((await snapshot(page)).xp).toBe(before.xp);
});
test('keyboard can scroll locked preparation choices without moving the page',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.locator('[data-preparation-tab="keepsake"]').click();
  await expect(page.locator('[data-preparation-tab="keepsake"]')).toBeFocused();
  await page.locator('.preparation-editor').focus();
  await page.keyboard.press('End');
  await expect.poll(()=>page.locator('.preparation-editor').evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  await expect(page.locator('[data-keepsake="bookmark"]')).toBeInViewport();
  await expect(page.locator('#start-game')).toBeInViewport({ratio:1});
  expect(await page.evaluate(()=>document.documentElement.scrollTop)).toBe(0);
});


test.describe('combined combat HUD priorities', () => {
  test.use({hasTouch: true});
  for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
    test(`boss, curse, notice and recovery remain distinct at ${viewport.width}px`, async ({page}) => {
      await page.setViewportSize(viewport); await scenario(page, 'boss-hud-stack');
      await expect(page.locator('#encounter-hud')).toContainText('접촉 피해 +25%');
      // Where the field is short, the running contract outranks a toast.
      if (viewport.width === 320 || viewport.height < 571) await expect(page.locator('#notice')).toBeHidden();
      else await expect(page.locator('#notice')).toBeVisible();
      await expect(page.locator('#recovery-hint')).toBeVisible();
      await expect(page.locator('#evolution-hint')).toBeHidden();
      await expect(page.locator('#coach')).toBeHidden();
      await expect(page.locator('#preview-rewards')).toBeHidden();
      // Read geometry atomically before the brief notice expires.
      const boxes = await page.evaluate(() => {
        const selectors = ['.health-pocket','.clock-pocket','.hud-actions','.xp-pocket','#boss-hud','#encounter-hud','#notice','#recovery-hint','#weapons','#touch'];
        return selectors.flatMap(selector => {
          const e=document.querySelector(selector), b=e.getBoundingClientRect();
          return b.width && b.height ? [{selector,x:b.x,y:b.y,right:b.right,bottom:b.bottom}] : [];
        });
      });
      for (let i=0;i<boxes.length;i++) {
        const a=boxes[i];
        expect(a.x,a.selector).toBeGreaterThanOrEqual(0);expect(a.right,a.selector).toBeLessThanOrEqual(viewport.width);
        expect(a.y,a.selector).toBeGreaterThanOrEqual(0);expect(a.bottom,a.selector).toBeLessThanOrEqual(viewport.height);
        for (const b of boxes.slice(i+1)) expect(a.x>=b.right || b.x>=a.right || a.y>=b.bottom || b.y>=a.bottom,`${a.selector} vs ${b.selector}`).toBe(true);
      }
      const progress = await snapshot(page);
      await expect(page.locator('#xp-bar')).toHaveAttribute('aria-valuetext',new RegExp(`다음 레벨 ${progress.level + 1}$`));
      if (viewport.width === 320) {
        const messages = await page.locator('.combat-messages').boundingBox();
        expect(messages.y + messages.height, 'warnings leave the central player visible').toBeLessThan(viewport.height * .43);
      }
      await page.screenshot({path:`output/playwright/survivor/hud-stack-${viewport.width}.png`});
      await page.locator('#pause').click();
      const paused=await snapshot(page);await page.waitForTimeout(150);
      expect((await snapshot(page)).time).toBe(paused.time);
    });
  }
});

for (const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`result codex returns to the same expanded result without another reward at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport); await scenario(page,'record-experiment');
  await page.locator('.battle-record summary').click();
  const before=await snapshot(page);
  await page.locator('[data-result-entry="branch:sweep"]').scrollIntoViewIfNeeded();
  const scroll=await page.locator('.result-body').evaluate(el=>el.scrollTop);
  for(let i=0;i<2;i++) {
   await page.locator('[data-result-entry="branch:sweep"]').click();
   await expect(page.locator('[data-close-codex]')).toContainText('결과로 돌아가기');
   if(i===0) await page.keyboard.press('Escape'); else await page.locator('[data-close-codex]').click();
   await expect(page.locator('[data-result-entry="branch:sweep"]')).toBeFocused();
   await expect(page.locator('.battle-record')).toHaveAttribute('open','');
   expect(Math.abs(await page.locator('.result-body').evaluate(el=>el.scrollTop)-scroll)).toBeLessThan(2);
   const after=await snapshot(page);
   expect(after.profile).toEqual(before.profile); expect(after.ranks).toEqual(before.ranks);
   expect(after.time).toBe(before.time); expect(after.phase).toBe('ended');
   await expect(page.locator('#restart-game')).toBeInViewport({ratio:1});
  }
  await page.locator('#camp-game').click(); await page.locator('[data-open-codex]').click();
  await expect(page.locator('[data-close-codex]')).toContainText('출발 준비');
 });
 test(`camp remembers opened records and reading position at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport); await scenario(page,'record-experiment');
  await page.locator('#camp-game').click();
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await page.locator('.mastery-board summary').click(); await page.locator('.camp-records summary').click();
  await page.locator('.run-history').scrollIntoViewIfNeeded();
  const before=await snapshot(page), scroll=await page.locator('.camp-journal').evaluate(el=>el.scrollTop);
  expect(scroll).toBeGreaterThan(0);
  await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  for(const selector of ['.journey-board','.camp-records']) await expect(page.locator(selector)).toHaveAttribute('open','');
  await expect(page.locator('.mastery-board')).not.toHaveAttribute('open','');
  expect(Math.abs(await page.locator('.camp-journal').evaluate(el=>el.scrollTop)-scroll)).toBeLessThan(2);
  await page.locator('[data-open-codex]').click(); await page.keyboard.press('Escape');
  expect(Math.abs(await page.locator('.camp-journal').evaluate(el=>el.scrollTop)-scroll)).toBeLessThan(2);
  expect((await snapshot(page)).profile).toEqual(before.profile);
  expect(await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight)).toBe(0);
 });
}

test('deferred chest explains the actual deadline and announces expiry once',async({page})=>{
 await scenario(page,'event-deadline');
 await expect(page.locator('.encounter-deadline')).toHaveText('상자 수락까지 1초 남음 · 전투 경과 3:45에 사라져요.');
 const before=await snapshot(page); await page.waitForTimeout(150);
 expect((await snapshot(page)).time).toBe(before.time);
 await page.locator('#close-chest').click();
 await expect(page.locator('#encounter-copy')).toContainText('마감 1초');
 await expect.poll(async()=>(await snapshot(page)).encounters.find(e=>e.kind==='chest').state).toBe('expired');
 await expect(page.locator('#notice')).toHaveText('미완료 사건이 사라졌어요 · 다음 대결을 준비하세요');
 await expect(page.locator('#open-chest')).toBeHidden(); await expect(page.locator('#encounter-hud')).toBeHidden();
 expect((await snapshot(page)).relics).toEqual([]);
});

test('pause tabs are keyboard operable and sound reports unavailable persistence',async({page})=>{
 await page.addInitScript(()=>{ const original=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){ if(k==='ash-sound')throw new Error('storage unavailable');return original.call(this,k,v); }; });
 await reload(page); await page.locator('#start-game').click(); await page.keyboard.press('Escape');
 await page.locator('[data-pause-tab="equipment"]').focus(); await page.keyboard.press('ArrowRight');
 await expect(page.locator('[data-pause-tab="settings"]')).toBeFocused();
 await expect(page.locator('#pause-settings')).toBeVisible(); await expect(page.locator('#pause-equipment')).toBeHidden();
 const before=await snapshot(page);
 await page.locator('[data-preference="sound"]').uncheck();
 await expect(page.locator('[data-preference-status]')).toContainText('브라우저 저장은 사용할 수 없어요');
 await expect(page.locator('#sound')).toHaveAttribute('aria-pressed','false');
 expect((await snapshot(page)).time).toBe(before.time); expect((await snapshot(page)).profile).toEqual(before.profile);
 await page.locator('[data-pause-tab="settings"]').press('Home');
 await expect(page.locator('#pause-equipment')).toBeVisible();
 await page.locator('#resume-game').click(); await page.locator('[data-inspect-weapon="sword"]').click();
 await expect(page.locator('[data-build-weapon="sword"]')).toBeFocused();
});

for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
 test(`earned feedback respects simultaneous boss and contract warnings at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'boss-hud-reward');
  await page.locator('[data-upgrade="vitality"]').click();
  await expect(page.locator('#boss-hud')).toBeVisible();await expect(page.locator('#encounter-hud')).toBeVisible();
  if(viewport.width===320) await expect(page.locator('#reward-notice')).toBeHidden();
  else {
   await expect(page.locator('#reward-notice')).toBeVisible();
   const boxes=await page.locator('#reward-notice, #boss-hud, #encounter-hud, #notice.show, #weapons, #recovery-hint').evaluateAll(elements=>elements.map(el=>el.getBoundingClientRect().toJSON()).filter(b=>b.width&&b.height));
   for(let i=0;i<boxes.length;i++) for(const b of boxes.slice(i+1)){
    const a=boxes[i];expect(a.x>=b.right||b.x>=a.right||a.y>=b.bottom||b.y>=a.bottom).toBe(true);
   }
  }
 });
}


for (const preview of ['record-experiment','record-secondary']) test(`visual result preview ${preview} leaves the saved profile untouched`,async({page})=>{
  const saved={version:1,bestTime:91,totalKills:245,selected:'ember'};
  await page.evaluate(data=>localStorage.setItem('ash-profile-v1',JSON.stringify(data)),saved);
  await page.goto(`/?preview=${preview}`);await artReady(page);
  await expect(page.locator('.result-earned')).toContainText(preview === 'record-secondary' ? '새 발견 1' : '새 발견 3');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('ash-profile-v1')))).toEqual(saved);
  await page.locator('#camp-game').click();
  await page.goto('/?qa');await artReady(page);await page.locator('#start-game').waitFor();
  expect((await snapshot(page)).profile.selected).toBe('ember');
  expect((await snapshot(page)).profile.runs).toBe(0);
});

for (const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`secondary discovery names its heir and prepares only that companion at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport); await scenario(page,'record-secondary');
  await expect(page.locator('.result-earned')).toContainText('새 발견 1');
  const before=await snapshot(page), reward=page.locator('[data-result-entry="branch:horizon"]');
  expect(before.characterId).toBe('ember');
  await expect(page.locator('.result-next-step h3')).toHaveText('별자리 궤도');
  await expect(page.locator('.reward-use')).toHaveText('룬 수호자의 출발 전투법이 돼요.');
  await expect(page.locator('.earned-rewards')).toHaveCount(0);
  await expect(reward).toHaveCount(1);
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
  await page.screenshot({path:`output/playwright/survivor/result-secondary-${viewport.width}.png`});
  await reward.click();
  await expect(page.locator('.codex-detail h2')).toHaveText('별자리 궤도');
  expect((await snapshot(page)).profile).toEqual(before.profile);
  await page.locator('[data-close-codex]').click(); await expect(reward).toBeFocused();
  expect((await snapshot(page)).phase).toBe('ended');
  await reward.click(); await page.locator('[data-prepare-inheritance="horizon"]').click();
  await expect(page.locator('[data-inheritance="horizon"]')).toHaveAttribute('aria-pressed','true');
  const prepared=await snapshot(page);
  expect(prepared.characterId).toBe('grove');expect(prepared.inheritance).toBe('horizon');
  expect(prepared.profile).toEqual({...before.profile,selected:'grove',inheritances:{...before.profile.inheritances,grove:'horizon'}});
  await page.locator('#start-game').click(); await page.keyboard.press('Escape');
  const started=await snapshot(page);
  expect(started.ranks.orbit).toBe(1);expect(started.ranks.horizon).toBe(1);
  expect(started.ranks.ember).toBe(0);expect(started.ranks.lunar).toBe(0);
  expect(started.rerolls).toBe(1);expect(started.keepsake).toBe(before.keepsake);
 });
 test(`each remaining reward opens its exact record and restores its place at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport); await scenario(page,'record-experiment');
  await expect(page.locator('.result-earned')).toContainText('새 발견 3');
  const before=await snapshot(page);
  const rewards=[['branch:sweep','반월 검법'],['evolution:dawn','여명의 검'],['relic:fang','왕을 노리는 송곳니'],['companion:grove','룬 수호자']];
  await page.screenshot({path:`output/playwright/survivor/result-ledger-${viewport.width}.png`});
  for(const [id,name] of rewards) {
   const item=page.locator(`.earned-rewards [data-result-entry="${id}"]`);
   await expect(item).toHaveCount(1);await item.scrollIntoViewIfNeeded();
   expect((await item.boundingBox()).height).toBeGreaterThanOrEqual(44);
   const scroll=await page.locator('.result-body').evaluate(el=>el.scrollTop);
   await item.click();await expect(page.locator('.codex-detail h2')).toHaveText(name);
   expect((await snapshot(page)).profile).toEqual(before.profile);
   await page.locator('[data-close-codex]').click();await expect(item).toBeFocused();
   expect(Math.abs(await page.locator('.result-body').evaluate(el=>el.scrollTop)-scroll)).toBeLessThan(2);
   expect((await snapshot(page)).profile).toEqual(before.profile);
   await expect(page.locator('#restart-game')).toBeInViewport({ratio:1});
  }
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
  await page.locator('.earned-rewards [data-result-preparation="journal"]').click();
  await expect(page.locator('.camp-journal')).toBeVisible();
  expect((await snapshot(page)).profile).toEqual(before.profile);
 });
}

for (const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
  test(`codex explains an inheritance change before goal selection at ${viewport.width}px`, async ({page}) => {
    await page.setViewportSize(viewport);
    await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,selected:'grove',bestTime:300,totalKills:500,wins:1,altarRuns:1,buildDiscoveries:['sweep','duelist','wildfire','detonation','bulwark'],discoveries:['dawn','comet','lunar'],relicDiscoveries:['coal','fang','bell','sail','dew','briar'],inheritances:{grove:'bulwark'}})));
    await reload(page);
    await expect(page.locator('.camp-mission')).toContainText('도감 추천');
    await page.locator('.camp-mission').click();
    await expect(page.locator('.codex-target')).toContainText('수호 결계 전투법을 풀고');
    await expect(page.locator('[data-codex-goal]')).toHaveText('전투법 풀고 목표 지정');
    expect((await snapshot(page)).inheritance).toBe('bulwark');
    await page.locator('[data-codex-goal]').focus(); await page.keyboard.press('Enter');
    await expect(page.locator('.codex-target')).toContainText('이번 판 목표 · 추적 중');
    await expect(page.locator('[data-codex-entry="branch:horizon"] .codex-state')).toHaveText('이번 판 목표');
    const selected=await snapshot(page);
    expect(selected.goal).toBe('branch:horizon'); expect(selected.inheritance).toBeNull();
    expect(selected.profile.buildDiscoveries).not.toContain('horizon');
    await expect(page.locator('[data-codex-goal]')).toBeFocused();
    await page.keyboard.press('Tab'); await expect(page.locator('[data-goal-prepare]')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#start-game')).toBeFocused();
    await expect(page.locator('[data-inheritance="none"]')).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('.camp-mission')).toContainText('이번 판 목표');
    expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
    await reload(page); expect((await snapshot(page)).goal).toBe('branch:horizon');
    await page.locator('#start-game').click(); await page.keyboard.press('Escape');
    const started=await snapshot(page);
    expect(started.goal).toBe('branch:horizon'); expect(started.ranks.orbit).toBe(1);
    expect(started.ranks.bulwark).toBe(0); expect(started.ranks.horizon).toBe(0);
  });
}

test('codex keeps compatible inheritance and explains a secondary weapon goal',async({page})=>{
  await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,selected:'grove',totalKills:300,buildDiscoveries:['bulwark'],inheritances:{grove:'bulwark'}})));
  await reload(page); await page.locator('[data-open-codex]').click();
  await page.locator('[data-codex-entry="branch:sweep"]').click();
  await expect(page.locator('.codex-target')).toContainText('필요한 무기: 황동 검');
  await expect(page.locator('.codex-target')).toContainText('룬 수호자 · 수호 결계');
  await page.locator('[data-codex-entry="relic:dew"]').click();
  await expect(page.locator('[data-codex-goal]')).toHaveText('이번 판의 목표로 지정');
  await page.locator('[data-codex-goal]').click();
  expect((await snapshot(page)).inheritance).toBe('bulwark');
  await page.locator('[data-codex-goal]').click();
  await expect(page.locator('[data-goal-prepare]')).toHaveCount(0);
  const state=await snapshot(page); expect(state.goal).toBeNull(); expect(state.inheritance).toBe('bulwark');
});

test('a goal selected from results goes to preparation without reviving the finished run',async({page})=>{
  await scenario(page,'record-experiment'); await page.locator('[data-result-entry="branch:sweep"]').click();
  await page.locator('[data-codex-entry="branch:duelist"]').click();
  await page.locator('[data-codex-goal]').click(); await page.locator('[data-goal-prepare]').click();
  const state=await snapshot(page);expect(state.phase).toBe('ready');expect(state.goal).toBe('branch:duelist');
  await page.locator('[data-open-codex]').click();
  await expect(page.locator('[data-close-codex]')).toHaveText('← 출발 준비');
  await page.locator('[data-close-codex]').click();
  expect((await snapshot(page)).phase).toBe('ready');
});

test('codex previews replacing a prepared experiment and another collection goal',async({page})=>{
  await scenario(page,'record-experiment'); await page.locator('[data-experiment]').click();
  await page.locator('[data-open-codex]').click(); await page.locator('[data-codex-entry="relic:dew"]').click();
  await expect(page.locator('.goal-replacement')).toHaveText('기존 ‘일점 검법’ 목표를 이 목표로 바꿔요.');
  await expect(page.locator('[data-codex-goal]')).toHaveText('이 목표로 바꾸기');
  expect((await snapshot(page)).experiment).toBe('duelist');
  await page.locator('[data-codex-goal]').click();
  const state=await snapshot(page);expect(state.experiment).toBeNull();expect(state.goal).toBe('relic:dew');
  expect(state.profile.relicDiscoveries).not.toContain('dew');
  await page.locator('[data-codex-entry="evolution:lunar"]').click();
  await expect(page.locator('.goal-replacement')).toContainText('기존 ‘이슬 씨앗’ 목표');
  await expect(page.locator('.codex-target')).toContainText('필요한 무기: 회전 룬');
});

for (const viewport of [{width:1280,height:720},{width:390,height:844}]) for (const [name,selector,key] of [['upgrade','data-upgrade','sword'],['ember-coal','data-relic','coal']]) {
 test(`field selection carries artwork without delaying input and respects reduced motion: ${name} at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await scenario(page,name);
  await page.screenshot({path:`output/playwright/survivor/field-choice-${name}-${viewport.width}.png`,animations:'disabled'});
  const before=await snapshot(page);
  await page.locator(`[${selector}="${key}"]`).click();
  const chosen=await snapshot(page);
  expect(chosen.phase).toBe('playing');
  if(selector==='data-relic') expect(chosen.relics).toEqual(['coal']);
  else expect(chosen.ranks[key]).toBe(before.ranks[key]+1);
  await expect(page.locator('.choice-flight')).toHaveCount(1);
  await expect(page.locator('.choice-flight')).toHaveAttribute('aria-hidden','true');
  expect(await page.locator('.choice-flight').evaluate(el=>getComputedStyle(el).pointerEvents)).toBe('none');
  const destination=await page.locator('.choice-flight').evaluate(el=>{
   const frame=el.getAnimations()[0].effect.getKeyframes().at(-1),matrix=new DOMMatrix(frame.transform);
   return {x:parseFloat(el.style.left)+25+matrix.m41,y:parseFloat(el.style.top)+25+matrix.m42};
  });
  const target=await page.locator(selector==='data-relic'?'.health-pocket':'[data-weapon="sword"]').boundingBox();
  expect(target.width).toBeGreaterThan(0);expect(target.height).toBeGreaterThan(0);
  expect(destination.x).toBeGreaterThanOrEqual(target.x);expect(destination.x).toBeLessThanOrEqual(target.x+target.width);
  expect(destination.y).toBeGreaterThanOrEqual(target.y);expect(destination.y).toBeLessThanOrEqual(target.y+target.height);
  await page.keyboard.down('d');
  await expect.poll(async()=>(await snapshot(page)).player.x).toBeGreaterThan(chosen.player.x+2);
  await page.keyboard.up('d');
  await expect(page.locator('.choice-flight')).toHaveCount(0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator('body')).toHaveClass(/reduce-motion/);
  await scenario(page,name);
  await page.locator(`[${selector}="${key}"]`).click();
  expect((await snapshot(page)).phase).toBe('playing');
  await expect(page.locator('.choice-flight')).toHaveCount(0);
 });
}
for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
 test(`next build keeps earned rewards first on phones and prepares a fresh run at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport); await scenario(page,'record-experiment');
  const plan=page.locator(`${viewport.width===1280 ? '.result-summary' : '.result-ledger'} .next-experiment`);
  await expect(plan).toHaveCount(1); await expect(page.locator('.next-experiment')).toHaveCount(1);
  const result=await snapshot(page);
  if(viewport.width===1280) await expect(plan.locator('[data-experiment]')).toBeInViewport();
  await page.screenshot({path:`output/playwright/survivor/field-result-${viewport.width}.png`,animations:'disabled'});
  await plan.locator('[data-experiment]').click();
  const ready=await snapshot(page);expect(ready.phase).toBe('ready');expect(ready.experiment).toBe('duelist');expect(ready.ranks.duelist).toBe(0);
  expect(ready.profile.runs).toBe(result.profile.runs); expect(ready.profile.history).toEqual(result.profile.history);
  await expect(page.locator('#start-game')).toBeInViewport();
 });
}
test('resizing a result keeps one next-build control, keyboard focus and the same earned run',async({page})=>{
 await scenario(page,'record-experiment');
 const control=page.locator('.result-summary [data-experiment]');await control.focus();
 const before=await snapshot(page);
 await page.setViewportSize({width:320,height:568});
 await expect(page.locator('.next-experiment')).toHaveCount(1);
 await expect(page.locator('.result-ledger [data-experiment]')).toBeFocused();
 await page.setViewportSize({width:1280,height:720});
 await expect(control).toBeFocused();await expect(control).toBeInViewport();
 expect((await snapshot(page)).profile).toEqual(before.profile);
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:640,height:360},{width:320,height:568}]) {
 test(`outpost lobby keeps navigation clear of settings and departure reachable at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);
  await expect(page.locator('#start-game')).toBeInViewport({ratio:1});
  const geometry=await page.evaluate(()=>{
   const box=selector=>document.querySelector(selector).getBoundingClientRect().toJSON();
   return {nav:box('.app-navigation'),tools:box('.app-tools'),start:box('#start-game'),outer:[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight]};
  });
  const {nav,tools,start}=geometry;
  expect(Math.min(nav.right,tools.right)-Math.max(nav.left,tools.left)<=0||Math.min(nav.bottom,tools.bottom)-Math.max(nav.top,tools.top)<=0).toBe(true);
  expect(start.height).toBeGreaterThanOrEqual(44);expect(geometry.outer).toEqual([0,0]);
  await expect(page.locator('[data-character="ash"]')).toHaveAttribute('aria-pressed','true');
  await page.screenshot({path:`output/playwright/survivor/outpost-lobby-${viewport.width}.png`,animations:'disabled'});
  const before=await snapshot(page);
  await page.locator('[data-open-codex]').click();
  await expect(page.locator('.codex-workspace')).toBeVisible();
  await page.screenshot({path:`output/playwright/survivor/outpost-codex-${viewport.width}.png`,animations:'disabled'});
  await page.locator('[data-close-codex]').click();
  expect((await snapshot(page)).profile).toEqual(before.profile);
  await expect(page.locator('#start-game')).toBeInViewport({ratio:1});
 });
}

for (const viewport of [{width:1280,height:720},{width:390,height:844}]) {
 test(`camp preparation stays in place through equipment and journal selection at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);
  await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,bestTime:300,totalKills:500,wins:1,altarRuns:1,buildDiscoveries:['sweep','wildfire'],discoveries:['dawn'],goal:'evolution:lunar'})));
  await reload(page);
  await expect.poll(()=>page.locator('.camp-portrait').evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
  const scene=await page.locator('.camp-scene').elementHandle(), art=await page.locator('.camp-portrait').elementHandle();
  await page.locator('[data-preparation-tab="keepsake"]').click();
  await page.locator('[data-keepsake="bookmark"]').scrollIntoViewIfNeeded();
  const scroll=await page.locator('.preparation-editor').evaluate(el=>el.scrollTop);
  await page.locator('[data-keepsake="bookmark"]').click();
  await expect(page.locator('[data-keepsake="bookmark"]')).toBeFocused();
  expect(await scene.evaluate(el=>el===document.querySelector('.camp-scene'))).toBe(true);
  expect(await art.evaluate(el=>el===document.querySelector('.camp-portrait'))).toBe(true);
  const position=await page.locator('.preparation-editor').evaluate(el=>({top:el.scrollTop,max:el.scrollHeight-el.clientHeight}));
  expect(Math.abs(position.top-Math.min(scroll,position.max))).toBeLessThanOrEqual(1);
  const tab=await page.locator('[data-preparation-tab="keepsake"]').elementHandle();
  await page.locator('[data-preparation-tab="vow"]').click();
  await page.locator('[data-preparation-tab="keepsake"]').click();
  expect(await tab.evaluate(el=>el===document.activeElement)).toBe(true);
  expect(await page.locator('.preparation-editor').evaluate(el=>el.scrollTop)).toBe(position.top);
  await page.locator('.camp-tabs [data-camp-section="journal"]').click();
  await page.locator('.camp-tabs [data-camp-section="prepare"]').click();
  expect(await scene.evaluate(el=>el===document.querySelector('.camp-scene'))).toBe(true);
  expect(await art.evaluate(el=>el===document.querySelector('.camp-portrait'))).toBe(true);
  if(viewport.width===1280) {
   const hint=await page.locator('.camp-mission small').evaluate(el=>({width:el.scrollWidth,client:el.clientWidth}));
   expect(hint.width).toBeLessThanOrEqual(hint.client+1);
  }
  await page.screenshot({path:`output/playwright/survivor/camp-selection-${viewport.width}.png`,animations:'disabled'});
 });
}

test('a delayed portrait keeps the current stage and cannot undo a later companion choice',async({page})=>{
 await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,bestTime:90,totalKills:300})));
 await reload(page);
 await expect.poll(()=>page.locator('.camp-portrait').evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
 const art=await page.locator('.camp-portrait').elementHandle();
 let held;
 await page.route('**/portrait-ember-v1.webp',route=>{held=route;});
 try {
  await page.locator('[data-character="ember"]').click();
  await expect.poll(()=>!!held).toBe(true);
  await expect(page.locator('[data-character="ember"]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('[data-character="ember"]')).toBeFocused();
  expect(await art.evaluate(el=>el===document.querySelector('.camp-portrait'))).toBe(true);
  await expect(page.locator('.camp-scene')).toHaveAttribute('data-loading','true');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('[data-character="grove"]').click();
  await expect(page.locator('.camp-portrait')).toHaveAttribute('src','/art/survivor/portrait-grove-v1.webp');
  expect(await page.locator('.camp-scene').evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);
  const response=page.waitForResponse('**/portrait-ember-v1.webp');
  await held.continue();held=null;await response;
  // Give the older response time to decode; it must not repaint the new choice.
  await page.waitForTimeout(300);
  await expect(page.locator('.camp-portrait')).toHaveAttribute('src','/art/survivor/portrait-grove-v1.webp');
  expect((await snapshot(page)).characterId).toBe('grove');
  await expect(page.locator('[data-character="grove"]')).toBeFocused();
 } finally {if(held)await held.abort();}
});

test('a failed large portrait falls back to the selected companion without blocking departure',async({page})=>{
 await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,bestTime:90,totalKills:300})));
 await reload(page);
 await page.route('**/portrait-grove-v1.webp',route=>route.abort());
 await page.locator('[data-character="grove"]').click();
 await expect(page.locator('.camp-fallback')).toBeVisible();
 expect(await page.locator('.camp-fallback').evaluate(el=>getComputedStyle(el).backgroundImage)).toContain('companion-grove-v1.webp');
 await expect(page.locator('[data-character="grove"]')).toBeFocused();
 await page.locator('#start-game').click();
 const started=await snapshot(page);expect(started.phase).toBe('playing');expect(started.characterId).toBe('grove');expect(started.ranks.orbit).toBe(1);
});

test('departure takes the latest choice immediately while portrait loading cannot steal combat focus',async({page})=>{
 await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,bestTime:90,totalKills:300})));
 await reload(page);
 let held;
 await page.route('**/portrait-ember-v1.webp',route=>{held=route;});
 try {
  await page.locator('[data-character="ember"]').click();
  await expect.poll(()=>!!held).toBe(true);
  await page.evaluate(()=>document.querySelector('#start-game').click());
  const started=await snapshot(page);
  expect(started.phase).toBe('playing');expect(started.characterId).toBe('ember');expect(started.ranks.ember).toBe(1);expect(started.level).toBe(1);
  await held.continue();held=null;
  await page.waitForTimeout(300);
  expect(await page.locator('#overlay').evaluate(el=>el.contains(document.activeElement))).toBe(false);
  expect((await snapshot(page)).profile.runs).toBe(0);
 } finally {if(held)await held.abort();}
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:640,height:360}]) {
 test(`Space breakthrough moves, hits and waits through pause at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'burst-lane');
  await expect(page.locator('#burst')).toBeInViewport({ratio:1});await expect(page.locator('#burst')).toBeEnabled();
  const before=await snapshot(page);
  await page.keyboard.press('Space');
  await expect.poll(async()=>(await snapshot(page)).burst.uses).toBe(1);
  await expect.poll(async()=>(await snapshot(page)).burst.active).toBe(false);
  const after=await snapshot(page);
  expect(after.player.x-before.player.x).toBeCloseTo(120,2);expect(after.kills).toBe(3);expect(after.burst.hitIds).toHaveLength(3);
  expect(after.damageDealt.sword).toBe(45);expect(after.player.hp).toBe(100);
  await expect(page.locator('#burst')).toBeDisabled();await page.keyboard.press('Space');
  expect((await snapshot(page)).burst.uses).toBe(1);
  await page.getByRole('button',{name:'일시정지',exact:true}).click();
  const paused=await snapshot(page);await page.waitForTimeout(150);
  expect((await snapshot(page)).time).toBe(paused.time);expect((await snapshot(page)).burst).toEqual(paused.burst);
  await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
  await expect(page.locator('#burst')).toBeEnabled({timeout:6000});
  expect((await snapshot(page)).burst.uses).toBe(1);
  await page.screenshot({path:`output/playwright/survivor/breakthrough-ready-${viewport.width}.png`,animations:'disabled'});
 });
}

test('Space on another HUD button keeps its native action instead of consuming breakthrough',async({page})=>{
 await scenario(page,'burst-lane');
 await page.getByRole('button',{name:'일시정지',exact:true}).focus();await page.keyboard.press('Space');
 expect((await snapshot(page)).phase).toBe('paused');expect((await snapshot(page)).burst.uses).toBe(0);
 await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
 await page.locator('#burst').focus();await page.keyboard.press('Space');
 await expect.poll(async()=>(await snapshot(page)).burst.uses).toBe(1);
});

test('a breakthrough key tap cannot accidentally buy a growth or relic choice',async({page})=>{
 for(const name of ['upgrade','ember-coal']) {
  await scenario(page,name);const before=await snapshot(page);
  await page.locator('[data-upgrade],[data-relic]').first().focus();
  await page.keyboard.press('Space');
  const after=await snapshot(page);expect(after.phase).toBe(before.phase);expect(after.ranks).toEqual(before.ranks);expect(after.relics).toEqual(before.relics);
  if(name==='upgrade') {
   await page.getByRole('button',{name:/성장 다시 뽑기/}).focus();await page.keyboard.press('Space');
   await expect.poll(async()=>(await snapshot(page)).rerollsUsed).toBe(before.rerollsUsed+1);
   expect((await snapshot(page)).ranks).toEqual(before.ranks);
   await page.locator('[data-upgrade]').first().focus();
  }
  await page.keyboard.press('Enter');
  expect((await snapshot(page)).phase).toBe('playing');
 }
});

test.describe('explicit touch breakthrough',()=>{
 test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 test('a thumb tap activates a separate action with a reachable target',async({page})=>{
  await scenario(page,'burst-lane');
  const button=page.locator('#burst'),box=await button.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);
  await expect(button).toBeInViewport({ratio:1});await expect(page.locator('#touch')).toBeVisible();
  const stick=await page.locator('#touch').boundingBox();expect(stick.x+stick.width).toBeLessThan(box.x);
  await button.tap();await expect.poll(async()=>(await snapshot(page)).burst.uses).toBe(1);
  await expect.poll(async()=>(await snapshot(page)).kills).toBe(3);
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
 });
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:740,height:360}]) {
 for(const [stage,rank,count] of [['three',3,1],['five',5,2]]) {
  test(`blade growth ${rank} discloses fresh-target continuation and stays selectable at ${viewport.width}`,async({page})=>{
   await page.setViewportSize(viewport);await scenario(page,`chain-growth-${stage}`);
   const card=page.locator('[data-upgrade="sword"]'),text=`새 적 ${count}명까지 이어 베기`;
   await expect(card.locator('.upgrade-change')).toContainText(text);
   await expect(card.locator('[data-pattern-change]')).toContainText(text);
   await expect(card.locator('.choice-heading b')).toHaveText('공격 변화');
   await expect(card.locator('.pattern-stats')).toContainText('피해');
   expect(await card.locator('.upgrade-change').evaluate(el=>el.querySelector('[data-pattern-change]').getBoundingClientRect().bottom <= el.querySelector('.pattern-stats').getBoundingClientRect().top)).toBe(true);
   await card.scrollIntoViewIfNeeded();await expect(card).toBeInViewport({ratio:.5});
   expect(await card.locator('.upgrade-change').evaluate(el=>el.scrollHeight===el.clientHeight)).toBe(true);
   expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
   await page.screenshot({path:`output/playwright/survivor/blade-growth-${rank}-${viewport.width}.png`});
   await card.press('Enter');expect((await snapshot(page)).ranks.sword).toBe(rank);
   expect((await snapshot(page)).phase).toBe('playing');await expect(page.locator('#reward-notice')).toContainText(text);
   await page.keyboard.press('Escape');const paused=await snapshot(page);await page.waitForTimeout(80);expect((await snapshot(page)).time).toBe(paused.time);
  });
 }
}

test('authored blade contact scenes show actual fresh-target damage and pause-safe continuation state',async({page})=>{
 for(const [stage,count] of [['first',1],['second',2],['third',3]]) {
  await scenario(page,`chain-five-contact-${stage}`);const contact=await snapshot(page);
  expect(contact.phase).toBe('paused');expect(contact.bladeTargets.filter(e=>e.hp<50000)).toHaveLength(count);
  const damage=contact.bladeTargets.filter(e=>e.hp<50000).map(e=>50000-e.hp);
  expect(new Set(damage).size).toBe(1);
  expect(contact.signature.charge).toBeCloseTo(count/6,8);
  await page.waitForTimeout(80);expect((await snapshot(page)).bladeChain).toEqual(contact.bladeChain);
 }
});

for(const width of [1280,390,320,740]) for(const family of ['ember','orbit']) for(const [stage,rank] of [['three',3],['five',5]]) {
 test(`secondary growth ${family} ${rank} exposes its action and tradeoff at ${width}`,async({page})=>{
  await page.setViewportSize({width,height:width===740?360:width===320?568:720});await scenario(page,`growth-${family}-${stage}`);
  const card=page.locator(`[data-upgrade="${family}"]`);
  const text=family==='ember'?(rank===3?'1회 도약':'1 → 2회'):(rank===3?'옆으로 -25%':'옆으로 -40%');
  await expect(card.locator('.upgrade-change')).toContainText(text);
   await expect(card.locator('[data-pattern-change]')).toContainText(text);
   await expect(card.locator('.choice-heading b')).toHaveText('공격 변화');
   await expect(card.locator('.pattern-stats')).toContainText('피해');
   expect(await card.locator('.upgrade-change').evaluate(el=>el.querySelector('[data-pattern-change]').getBoundingClientRect().bottom <= el.querySelector('.pattern-stats').getBoundingClientRect().top)).toBe(true);
  await card.scrollIntoViewIfNeeded();await expect(card).toBeInViewport({ratio:.5});
  expect(await card.locator('.upgrade-change').evaluate(el=>el.clientHeight===el.scrollHeight)).toBe(true);
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
  await page.screenshot({path:`output/playwright/survivor/secondary-growth-${family}-${rank}-${width}.png`});
  await card.press('Enter');expect((await snapshot(page)).ranks[family]).toBe(rank);await expect(page.locator('#reward-notice')).toContainText(text);
  await page.keyboard.press('Escape');await expect(page.locator('.field-loadout')).toContainText(family==='ember'?'도약마다 피해는 절반':'멈추면 원형');
 });
}

test('moving rune heads use the physical stretched geometry and freeze with the pause journal',async({page})=>{
 await scenario(page,'motion-orbit-five');await page.keyboard.down('d');
 await expect.poll(async()=>(await snapshot(page)).orbitShape.xx).toBeGreaterThan(1.4);
 await page.keyboard.up('d');await page.keyboard.press('Escape');
 const frozen=await snapshot(page);expect(frozen.orbitShape.yy).toBeLessThan(.75);expect(frozen.orbitHeads).toHaveLength(4);
 await page.waitForTimeout(80);expect((await snapshot(page)).orbitHeads).toEqual(frozen.orbitHeads);
 await page.screenshot({path:'output/playwright/survivor/moving-rune-physical.png'});
 await page.keyboard.press('Escape');await expect.poll(async()=>(await snapshot(page)).orbitShape.xx).toBeLessThan(1.02);
});

test('flame leap is a real moving continuation with a visited target and pause-safe lifetime',async({page})=>{
 await scenario(page,'motion-ember-five');
 await expect.poll(async()=>(await snapshot(page)).emberHops.some(s=>s.kind==='ember-hop'&&s.hitIds.length>0),{intervals:[20],timeout:3000}).toBe(true);
 await page.keyboard.press('Escape');const frozen=await snapshot(page);expect(frozen.emberHops.some(s=>s.kind==='ember-hop')).toBe(true);
 await page.waitForTimeout(80);expect((await snapshot(page)).emberHops).toEqual(frozen.emberHops);
});

for(const viewport of [{width:1280,height:720},{width:320,height:568},{width:740,height:360}]) {
 test(`boss pair shows a recovery cue then re-aims a fully warned thorn followup at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);if(viewport.width===740)await page.emulateMedia({reducedMotion:'reduce'});
  await scenario(page,'boss');await page.keyboard.down('s');await page.waitForTimeout(900);await page.keyboard.up('s');
  await expect(page.locator('#boss-caption')).toContainText('돌진 후 빈틈 · 지금 공격하세요');
  await page.keyboard.press('Escape');const recovery=await snapshot(page);
  expect(recovery.boss.pattern.kind).toBe('charge');expect(recovery.boss.pattern.age).toBeGreaterThanOrEqual(1.65);
  await page.waitForTimeout(80);expect((await snapshot(page)).boss.pattern).toEqual(recovery.boss.pattern);
  await page.keyboard.press('Escape');
  await expect.poll(async()=>(await snapshot(page)).boss.pattern?.kind,{intervals:[30],timeout:1500}).toBe('thorns');
  await expect(page.locator('#boss-caption')).toContainText('가시 예고');
  await page.keyboard.press('Escape');const followup=await snapshot(page);
  // The rest after a charge, then a fifth of a second before the thorns are aimed.
  expect(followup.time-recovery.time).toBeLessThanOrEqual(BOSS.recovery + .2 + 1e-9);expect(followup.boss.pattern.age).toBeLessThan(1);
  expect(Math.abs(followup.boss.pattern.angle-recovery.boss.pattern.angle)).toBeGreaterThan(.5);
  expect(followup.thorns).toBe(0);
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
  await page.screenshot({path:`output/playwright/survivor/boss-pair-warning-${viewport.width}.png`});
  await page.keyboard.press('Escape');await expect.poll(async()=>(await snapshot(page)).thorns).toBeGreaterThan(0);
  await expect(page.locator('#boss-caption')).toContainText('가시 잔류');
 });
}

for(const viewport of [{width:1280,height:720},{width:390,height:844}]) {
 test(`late marching front freezes and resumes through the real field at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'march-front');
  const before=await snapshot(page);expect(before.swarms.active.marching).toBe(true);
  await expect(page.getByRole('button',{name:'전투 계속하기',exact:true})).toBeVisible();
  await page.waitForTimeout(150);expect((await snapshot(page)).time).toBe(before.time);
  await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
  await expect(page.locator('#phase-label')).toContainText('무리 돌파');
  await page.waitForTimeout(300);
  expect((await snapshot(page)).time).toBeGreaterThan(before.time);
  await page.screenshot({path:`output/playwright/survivor/march-front-${viewport.width}.png`});
  await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'전투 계속하기',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
 });
}

test('a caught gem follows a fast character through real movement and pause',async({page})=>{
 await scenario(page,'pickup-chase');await expect(page.getByRole('button',{name:'전투 계속하기',exact:true})).toBeVisible();
 const before=await snapshot(page);expect(before.gems).toBe(1);expect(before.xp).toBe(0);
 await page.waitForTimeout(100);expect((await snapshot(page)).time).toBe(before.time);
 await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
 await page.keyboard.down('d');
 try{await expect.poll(async()=>(await snapshot(page)).gems).toBe(0);}finally{await page.keyboard.up('d');}
 const collected=await snapshot(page);expect(collected.xp).toBe(5);expect(collected.level).toBe(before.level);expect(collected.kills).toBe(0);
 await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'전투 계속하기',exact:true})).toBeVisible();
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]){
 test(`a deliberate breakthrough stops an ordinary preparation at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'interrupt-giant');
  const before=await snapshot(page);expect(before.slams).toHaveLength(1);expect(before.burst.interrupts).toBe(0);
  await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
  await page.locator('#burst').click();await expect.poll(async()=>(await snapshot(page)).burst.interrupts).toBe(1);
  await expect(page.locator('#notice')).toContainText('공격 끊음');
  const hit=await snapshot(page);expect(hit.slams).toHaveLength(0);expect(hit.kills).toBe(0);expect(hit.xp).toBe(0);expect(hit.burst.uses).toBe(1);
  await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'전투 계속하기',exact:true})).toBeVisible();
  const paused=await snapshot(page);await page.waitForTimeout(150);expect((await snapshot(page)).time).toBe(paused.time);
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
 });
}

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}])for(const character of ['ash','ember','grove']) {
 test(`manual signature ${character} holds charge and accepts a distinct action at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,`manual-${character}`);
  const skill=page.locator('#release-signature');await expect(skill).toBeEnabled();
  expect(await skill.getAttribute('data-weapon')).toBeNull();
  await expect(page.locator(`[data-weapon="${character==='ash'?'sword':character==='ember'?'ember':'orbit'}"]`)).toHaveCount(1);
  const held=await snapshot(page);await page.waitForTimeout(120);
  expect((await snapshot(page)).signature.activations).toBe(0);
  await expect(page.locator('#coach')).toContainText('고유기 충전 완료');
  if(character==='ember')await expect(skill).toHaveAttribute('title',/발사각만 보정.*발사 뒤 직진/);
  const box=await skill.boundingBox(),burst=await page.locator('#burst').boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.y+box.height<=burst.y || box.x+box.width<=burst.x).toBe(true);
  await expect(skill).toBeInViewport({ratio:1});
  if(viewport.width===1280)await page.keyboard.press('e');else await skill.click();
  await expect.poll(async()=>(await snapshot(page)).signature.activations).toBe(1);
  expect((await snapshot(page)).burst.uses).toBe(held.burst.uses);
  if(character==='grove')expect((await snapshot(page)).signature.guard).toBe(20);
  else await expect.poll(async()=>(await snapshot(page)).damageDealt[character==='ash'?'sword':'ember']).toBeGreaterThan(0);
  await page.keyboard.press('Escape');const paused=await snapshot(page);
  await page.keyboard.press('e');await page.waitForTimeout(80);
  expect((await snapshot(page)).signature).toEqual(paused.signature);expect((await snapshot(page)).time).toBe(paused.time);
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
  await page.screenshot({path:`output/playwright/survivor/manual-signature-${character}-${viewport.width}.png`});
 });
}
for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
 test(`full loot capacity keeps a fresh kill collectible at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'loot-cap');
  await page.getByRole('button',{name:'전투 계속하기',exact:true}).click();
  await expect.poll(async()=>(await snapshot(page)).kills).toBe(1);
  const drop=await snapshot(page);expect(drop.gems).toBe(240);expect(drop.xp).toBe(0);
  await page.keyboard.down('d');
  try{await expect.poll(async()=>(await snapshot(page)).xp).toBe(2);}finally{await page.keyboard.up('d');}
  await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'전투 계속하기',exact:true})).toBeVisible();
  const collected=await snapshot(page);expect(collected.gems).toBe(239);expect(collected.level).toBe(drop.level);
  await page.waitForTimeout(80);expect((await snapshot(page)).xp).toBe(2);
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
  await page.screenshot({path:`output/playwright/survivor/local-loot-cap-${viewport.width}.png`});
 });
}
test.describe('manual signature touch input',()=>{
 test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 test('the signature thumb target fires independently of movement and breakthrough',async({page})=>{
  await scenario(page,'manual-ember');const skill=page.locator('#release-signature');
  const stick=await page.locator('#touch').boundingBox(),box=await skill.boundingBox();
  expect(stick.x+stick.width).toBeLessThan(box.x);
  await skill.tap();await expect.poll(async()=>(await snapshot(page)).signature.activations).toBe(1);
  expect((await snapshot(page)).burst.uses).toBe(0);await expect(skill).toBeDisabled();
  await page.keyboard.press('Escape');
 });
});

for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]) {
 test(`a real support-weapon kill readies held guardian power at ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await scenario(page,'guardian-kills');
  await expect(page.locator('#release-signature')).toHaveAttribute('title',/적 처치/);
  await expect.poll(async()=>(await snapshot(page)).kills).toBe(1);
  await expect(page.locator('#release-signature')).toBeEnabled();
  const ready=await snapshot(page);expect(ready.damageDealt.sword).toBeGreaterThan(0);expect(ready.damageDealt.orbit).toBe(0);
  expect(ready.signature.activations).toBe(0);expect(ready.xp).toBe(0);
  await page.locator('#release-signature').click();
  await expect.poll(async()=>(await snapshot(page)).signature.activations).toBe(1);
  expect((await snapshot(page)).signature.guard).toBe(20);
  await page.keyboard.press('Escape');const paused=await snapshot(page);await page.waitForTimeout(80);
  expect((await snapshot(page)).signature).toEqual(paused.signature);
  expect(await page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}))).toEqual({x:0,y:0});
 });
}

test('letter controls work while the keyboard is in Korean input mode',async({page})=>{
  await page.getByRole('button',{name:'숲에 들어가기'}).click();
  await expect.poll(async()=>(await snapshot(page)).phase).toBe('playing');
  const from=(await snapshot(page)).player.x;
  await page.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ㅇ',code:'KeyD',bubbles:true})));
  await expect.poll(async()=>(await snapshot(page)).player.x).toBeGreaterThan(from+20);
  await page.evaluate(()=>{document.body.dispatchEvent(new KeyboardEvent('keyup',{key:'ㅇ',code:'KeyD',bubbles:true}));document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Process',code:'KeyP',bubbles:true}));});
  await expect.poll(async()=>(await snapshot(page)).phase).toBe('paused');
});

test('arrow keys move between growth cards in reading order',async({page})=>{
  await scenario(page,'recovery-choice');
  const cards=page.locator('#panel [data-upgrade]');await expect(cards.first()).toBeVisible();
  await cards.nth(0).focus();
  const [a,b]=[await cards.nth(0).boundingBox(),await cards.nth(1).boundingBox()],step=b.y>a.y+a.height/2?['ArrowDown','ArrowUp']:['ArrowRight','ArrowLeft'];
  await page.keyboard.press(step[0]);await expect(cards.nth(1)).toBeFocused();
  await page.keyboard.press(step[1]);await expect(cards.nth(0)).toBeFocused();
  expect((await snapshot(page)).phase).toBe('upgrade');
});

test('music and effects keep separate levels across a reload',async({page})=>{
  await page.locator('[data-app-settings]').click();
  const music=page.locator('[data-preference="music"]'),effects=page.locator('[data-preference="effects"]');
  await expect(music).toHaveValue('6');await expect(effects).toHaveValue('10');
  await music.focus();for(let i=0;i<6;i++)await page.keyboard.press('ArrowLeft');
  await effects.focus();await page.keyboard.press('ArrowLeft');
  await expect(music).toHaveAttribute('aria-valuetext','0%');
  expect((await snapshot(page)).preferences).toMatchObject({music:0,effects:9});
  await reload(page);expect((await snapshot(page)).preferences).toMatchObject({music:0,effects:9});
});

test('a controller departs, moves, breaks through and pauses',async({page})=>{
  await page.addInitScript(()=>{
    const pad={connected:true,mapping:'standard',index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    window.__pad=pad;navigator.getGamepads=()=>[pad];
  });
  await reload(page);
  const press=async index=>{await page.evaluate(i=>{window.__pad.buttons[i].pressed=true;},index);await page.waitForTimeout(80);await page.evaluate(i=>{window.__pad.buttons[i].pressed=false;},index);await page.waitForTimeout(80);};
  await page.locator('#start-game').focus();await page.waitForTimeout(500);await press(0);
  await expect.poll(async()=>(await snapshot(page)).phase).toBe('playing');
  const from=await snapshot(page);
  await page.evaluate(()=>{window.__pad.axes=[1,0,0,0];});
  await expect.poll(async()=>(await snapshot(page)).player.x).toBeGreaterThan(from.player.x+20);
  await press(0);await expect.poll(async()=>(await snapshot(page)).burst.uses).toBe(from.burst.uses+1);
  await expect(page.locator('body')).toHaveAttribute('data-input','pad');
  await page.evaluate(()=>{window.__pad.axes=[0,0,0,0];});await press(9);
  await expect.poll(async()=>(await snapshot(page)).phase).toBe('paused');
  await page.locator('[data-pause-tab="settings"]').click();
  await page.locator('[data-preference="music"]').focus();
  await page.evaluate(()=>{window.__pad.axes=[-1,0,0,0];});await page.waitForTimeout(120);await page.evaluate(()=>{window.__pad.axes=[0,0,0,0];});
  await expect.poll(async()=>(await snapshot(page)).preferences.music).toBe(5);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('ash-preferences-v1')).music)).toBe(5);
  await press(9);await expect.poll(async()=>(await snapshot(page)).phase).toBe('playing');
});

test('news of the sovereign holds its place, and a tip that lands on it follows',async({page})=>{
  await page.addInitScript(()=>{
    const shown=window.__shown=[];
    document.addEventListener('DOMContentLoaded',()=>new MutationObserver(()=>{const text=document.querySelector('#notice').textContent;if(text&&shown.at(-1)?.text!==text)shown.push({text,at:performance.now()});}).observe(document.querySelector('#notice'),{childList:true,characterData:true,subtree:true}));
  });
  await reload(page);await scenario(page,'sovereign-arrival');
  const seen=()=>page.evaluate(()=>window.__shown);
  await expect.poll(async()=>{const list=await seen(),i=list.findIndex(n=>n.text.includes('재의 군주 출현'));return i>=0&&list.length>i+1;},{timeout:12_000}).toBe(true);
  const list=await seen(),i=list.findIndex(n=>n.text.includes('재의 군주 출현'));
  expect(list[i+1].at-list[i].at).toBeGreaterThan(1300);
});

test('a direction held from the fight does not move the choice when growth opens',async({page})=>{
  await scenario(page,'recovery-choice');
  const cards=page.locator('#panel [data-upgrade]');await expect(cards.first()).toBeVisible();await cards.nth(0).focus();
  // The key went down before this screen opened: only its repeats arrive here.
  await page.evaluate(()=>{for(let i=0;i<4;i++)document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',code:'ArrowRight',repeat:true,bubbles:true,cancelable:true}));});
  await expect(cards.nth(0)).toBeFocused();
  await page.keyboard.press('ArrowRight');await expect(cards.nth(1)).toBeFocused();
});

const NIGHTS={hunt:'사냥개의 밤',spore:'포자의 밤',giant:'거인의 밤',moon:'달밤'};
for(const viewport of [{width:1440,height:900},{width:1280,height:720},{width:900,height:700},{width:390,height:844},{width:320,height:568},{width:740,height:360}]){
  test(`tonight's forest is written clear of everything else in camp at ${viewport.width}×${viewport.height}`,async({page})=>{
    await page.setViewportSize(viewport);
    await expect(page.locator('.camp-night')).toHaveCount(0);
    await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,runs:3,bestTime:120,totalKills:400})));await reload(page);
    const note=page.locator('.camp-night');await expect(note).toContainText(NIGHTS.giant);await expect(note).toBeInViewport({ratio:1});
    const crossed=await page.evaluate(()=>{const n=document.querySelector('.camp-night').getBoundingClientRect();return ['.camp-stage-caption','.companion-roster','.camp-controls','.camp-departure','.camp-stage-note'].filter(s=>{const e=document.querySelector(s);if(!e||!e.offsetParent)return false;const r=e.getBoundingClientRect();return r.left<n.right-1&&r.right>n.left+1&&r.top<n.bottom-1&&r.bottom>n.top+1;});});
    expect(crossed).toEqual([]);
  });
}
test('a companion change keeps tonight, and leaving meets the night that was promised',async({page})=>{
  await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,runs:2,bestTime:120,totalKills:400})));await reload(page);
  await expect(page.locator('.camp-night strong')).toHaveText(NIGHTS.spore);
  await page.locator('[data-character="ember"]').click();await expect(page.locator('.camp-night strong')).toHaveText(NIGHTS.spore);
  await page.locator('#start-game').click();
  await expect(page.locator('#notice')).toContainText(NIGHTS.spore);
  expect((await snapshot(page)).night).toBe('spore');
});
test('finishing a run names the next night and going again enters it',async({page})=>{
  await page.evaluate(()=>localStorage.setItem('ash-profile-v1',JSON.stringify({version:1,runs:1,wins:1,nightWins:['hunt'],bestTime:120,totalKills:400})));await reload(page);
  await scenario(page,'record-experiment');
  await expect.poll(async()=>(await snapshot(page)).profile.runs).toBe(2);expect((await snapshot(page)).profile.nightWins).toContain('hunt');
  await expect(page.locator('.result-heading')).toContainText(`${NIGHTS.spore}이 기다려요`);
  await page.locator('#restart-game').click();
  await expect.poll(async()=>(await snapshot(page)).night).toBe('spore');
});

const overflow=page=>page.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,y:document.documentElement.scrollHeight-innerHeight}));
// How much of the field is painted in the gold that only an opening wears.
const goldPaint=page=>page.evaluate(()=>{const c=document.querySelector('canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(Math.abs(d[i]-255)<10&&Math.abs(d[i+1]-211)<12&&Math.abs(d[i+2]-119)<16)n++;return n;});
// How many opening rings one whole frame draws, whatever else on the field is gold.
const goldRings=page=>page.evaluate(()=>new Promise(resolve=>{
  const ink=CanvasRenderingContext2D.prototype,stroke=ink.stroke;let rings=0;
  requestAnimationFrame(()=>{ink.stroke=function(...args){if(this.strokeStyle==='#ffd377')rings++;return stroke.apply(this,args);};
    requestAnimationFrame(()=>requestAnimationFrame(()=>{ink.stroke=stroke;resolve(rings);}));});
}));
for(const viewport of [{width:1280,height:720},{width:390,height:844},{width:740,height:360}]){
  test(`a baited slam fells the crowd, says so once and leaves its giant open at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);if(viewport.width===740)await page.emulateMedia({reducedMotion:'reduce'});
    await scenario(page,'lure');
    await expect.poll(async()=>(await snapshot(page)).lured.kills).toBe(9);
    await expect(page.locator('#notice')).toContainText('적의 공격에는 다른 적도 맞아요');
    const after=await snapshot(page);expect(after.player.hp).toBe(after.player.maxHp);expect(after.kills).toBe(9);expect(after.lured.best).toBe(9);
    expect(await overflow(page)).toEqual({x:0,y:0});
    await page.screenshot({path:`output/playwright/survivor/lure-${viewport.width}.png`});
  });
  test(`openings wear a gold ring that closes when the moment is over at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);if(viewport.width===740)await page.emulateMedia({reducedMotion:'reduce'});
    await scenario(page,'openings');expect(await goldRings(page)).toBeGreaterThan(0);await expect.poll(()=>goldPaint(page)).toBeGreaterThan(120);
    await page.screenshot({path:`output/playwright/survivor/openings-${viewport.width}.png`});
    await expect.poll(()=>goldRings(page),{timeout:6000}).toBe(0);
  });
  test(`the sovereign of the giants' night warns before it brings the ground down at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);await scenario(page,'quake');
    await expect(page.locator('#boss-caption')).toContainText('내려찍기 예고');
    await expect.poll(async()=>(await snapshot(page)).boss.pattern?.kind).toBe('quake');
    const warned=await snapshot(page);expect(warned.damageTaken.quake).toBe(0);expect(warned.boss.pattern.spots).toHaveLength(3);
    await page.screenshot({path:`output/playwright/survivor/quake-${viewport.width}.png`});expect(await overflow(page)).toEqual({x:0,y:0});
  });
  test(`a lantern mushroom announces itself and freezes with the rest of the forest at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);await scenario(page,'wisp');
    await expect.poll(async()=>(await snapshot(page)).wisps).toBe(1);
    await expect(page.locator('#notice')).toContainText('등불 버섯 발견');
    await page.screenshot({path:`output/playwright/survivor/wisp-${viewport.width}.png`});expect(await overflow(page)).toEqual({x:0,y:0});
  });
  test(`the result counts what was lured and what fell into an opening at ${viewport.width}`,async({page})=>{
    await page.setViewportSize(viewport);await scenario(page,'lured-result');
    await expect(page.locator('.result-share')).toContainText('유인');await expect(page.locator('.result-share li').last()).toContainText('20%');
    await page.locator('.battle-record summary').click();
    await expect(page.locator('.battle-record')).toContainText('유인해 쓰러뜨린 적 14 · 한 번에 최고 6');
    await expect(page.locator('.battle-record')).toContainText('빈틈에 준 피해 820');expect(await overflow(page)).toEqual({x:0,y:0});
  });
}
