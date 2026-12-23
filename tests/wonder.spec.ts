import { test, expect, type Page } from '@playwright/test';

async function open(page:Page){
  await page.addInitScript(()=>{if(!localStorage.getItem('lea_fiona_v2'))localStorage.setItem('lea_fiona_v2',JSON.stringify({version:2,activeProfileId:'p',profiles:[{id:'p',name:'Kind',unlockedLevels:20,friends:[1,2,4,5],settings:{mathMode:false}}]}));});
  await page.goto('/');await page.waitForFunction(()=>!!(window as any).__game);
}
const enter=(page:Page,world:number)=>page.evaluate(world=>{
  const g=(window as any).__game;g.stop();g.selectedCharacter='lea';g.startLevelByIndex(world);
  const d=g.level.journey.devices.find((d:any)=>'glow' in d),p=g.player;(window as any).__d=d;
  p.x=d.x-20;p.y=d.y-30;g.camera.snapTo(d.x,d.y);g.testStep(4);return d.state;
},world);

test('no rule of the wonders is used more than four times',async({page})=>{
  await open(page);
  const all=await page.evaluate(()=>{const g=(window as any).__game,n:Record<string,number>={};g.stop();g.selectedCharacter='lea';
    for(let i=0;i<20;i++){g.startLevelByIndex(i);const w=g.level.journey.devices.find((d:any)=>'glow' in d).plan;for(const k of ['giant','fly','shadow','party','fast','bounce','night','gravity'])if(w[k])n[k]=(n[k]??0)+1;if(w.coins==='land')n.land=(n.land??0)+1;}return n;});
  expect(Object.keys(all).length).toBe(9);expect(Math.max(...Object.values(all))).toBeLessThanOrEqual(4);
});
test('a giant hero sweeps enemies away without a scratch',async({page})=>{
  await open(page);expect(await enter(page,0)).toBe('on');
  const r=await page.evaluate(()=>{const g=(window as any).__game,p=g.player;p.invincibleTimer=0;
    const foe=g.entities.find((e:any)=>'windupTimer' in e&&!e.maxHp&&!e.isDead);foe.x=p.x+60;foe.y=p.y+10;const lives=p.lives,big=p.isPoweredUp;g.testStep(6);return{dead:foe.isDead,lives:p.lives===lives,big:p.isPoweredUp===big,hit:p.invincibleTimer};});
  expect(r).toEqual({dead:true,lives:true,big:true,hit:0});
});
test('holding jump flies, letting go sinks, the hero stays in the picture',async({page})=>{
  await open(page);expect(await enter(page,4)).toBe('on');
  const r=await page.evaluate(()=>{const g=(window as any).__game,p=g.player;const y0=p.y;g.input.keys.set(' ',true);g.testStep(80);const y1=p.y,top=p.y-g.camera.y;g.input.keys.set(' ',false);g.testStep(50);return{rise:y0-y1,top,sink:p.y-y1};});
  expect(r.rise).toBeGreaterThan(140);expect(r.top).toBeGreaterThan(0);expect(r.sink).toBeGreaterThan(40);
});
test('dancing enemies do not bite',async({page})=>{
  await open(page);expect(await enter(page,9)).toBe('on');
  const r=await page.evaluate(()=>{const g=(window as any).__game,p=g.player;p.invincibleTimer=0;const foe=g.entities.find((e:any)=>'windupTimer' in e&&!e.maxHp&&!e.isDead);
    const lives=p.lives;for(let i=0;i<40;i++){foe.x=p.x+4;foe.y=p.y+6;g.testStep(1);}return{lives:p.lives===lives,hit:p.invincibleTimer,alive:!foe.isDead};});
  expect(r).toMatchObject({lives:true,hit:0});
});
test('a boss grows with every phase and stays beatable from above',async({page})=>{
  await open(page);
  const r=await page.evaluate(()=>{const g=(window as any).__game;g.stop();g.selectedCharacter='lea';const out=[];
    for(let w=0;w<20;w++){g.startLevelByIndex(w);const b=g.entities.find((e:any)=>e.maxHp&&e.who);if(!b)continue;const p=g.player,h0=b.height;
      p.x=b.homeX-200;p.y=b.floor-90;p.invincibleTimer=9999;g.camera.snapTo(p.x,p.y);g.testStep(20);b.hp=1;g.testStep(90);out.push([w+1,h0,Math.round(b.height),Math.round(Math.max(0,b.y+b.height-b.floor))]);}
    return out;});
  expect(r.length).toBeGreaterThan(17);
  for(const [w,from,to,under] of r){expect(to,`Welt ${w}`).toBeGreaterThan(from);expect(to,`Welt ${w}`).toBeLessThanOrEqual(123);expect(under,`Welt ${w}`).toBe(0);}
});
test('one counter instead of a text for every coin, friends come to the flag',async({page})=>{
  await open(page);
  const n=await page.evaluate(()=>{const g=(window as any).__game;g.stop();g.selectedCharacter='lea';g.startLevelByIndex(0);const p=g.player;for(let i=0;i<8;i++){g.gainCoin(p.x,p.y);g.testStep(2);}
    return g.particles.filter((q:any)=>q.text==='+100').length;});
  expect(n).toBe(0);
  await page.evaluate(()=>{const g=(window as any).__game;g.entities=g.entities.filter((e:any)=>!e.maxHp);const p=g.player;p.x=g.level.flagPosition.x-200;p.y=g.floorY-p.height-4;g.camera.snapTo(p.x,p.y);g.testStep(3);g.input.keys.set('ArrowRight',true);for(let i=0;i<200&&g.state==='playing';i++)g.testStep(1);g.input.keys.clear();g.start();});
  await expect(page.getByTestId('levelcomplete-overlay')).toBeHidden();
  await expect(page.getByTestId('levelcomplete-overlay')).toBeVisible();
  await expect(page.getByTestId('level-friend')).toContainText('wartet noch');
});
