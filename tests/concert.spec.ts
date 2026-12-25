import { test, expect, type Page } from '@playwright/test';

async function open(page:Page){
  await page.addInitScript(()=>{if(!localStorage.getItem('lea_fiona_v2'))localStorage.setItem('lea_fiona_v2',JSON.stringify({version:2,activeProfileId:'p',profiles:[{id:'p',name:'Kind',unlockedLevels:20,settings:{mathMode:false}}]}));});
  await page.goto('/');await page.waitForFunction(()=>!!(window as any).__game);
}
const start=(p:Page,n:number,grade:number)=>p.evaluate(([n,grade])=>{
  const w=window as any,g=w.__game;w.__storage.updateSettings({grades:{lea:grade}});g.selectedCharacter='lea';g.stop();g.startConcert(n);
},[n,grade]);
const until=(p:Page,how:string)=>p.evaluate(how=>{
  const g=(window as any).__game,s=g.gig.show;s.auto=how==='perfect';let most=0,last=g.player.x;
  for(let i=0;i<14000&&g.gig.after<112;i++){g.testStep(1);if(s.mode==='run')most=Math.max(most,Math.abs(g.player.x-last));last=g.player.x;}
  return{got:s.got,all:s.notes.length,stars:g.gig.stars,falls:s.falls,after:g.gig.after,lives:g.player.lives,most,state:g.state,coins:g.gig.coins};
},how);

test('a concert: every note counts, stars and coins are kept, nobody loses a life',async({page})=>{
  await open(page);
  await start(page,0,2);
  const lives=await page.evaluate(()=>(window as any).__game.player.lives);
  const end=await until(page,'perfect');
  expect(end).toMatchObject({got:end.all,stars:3,falls:0,lives});
  expect(end.coins).toBe(140);expect(end.most).toBeLessThan(7);
  expect(await page.evaluate(()=>(window as any).__storage.getConcert(0))).toEqual({stars:3,best:1});
  await page.evaluate(()=>(window as any).__game.start());
  await expect(page.getByTestId('concert-overlay')).toBeVisible();
  // The second time there are coins only for finishing.
  await page.getByTestId('button-concert-again').click();
  await expect(page.getByTestId('concert-overlay')).toBeHidden();
  await page.evaluate(()=>(window as any).__game.stop());
  expect((await until(page,'perfect')).coins).toBe(20);
  await page.evaluate(()=>(window as any).__game.start());
  await page.getByTestId('button-concert-map').click();
  await expect(page.getByTestId('title-overlay')).toBeVisible();
});
test('without a jump the smallest are carried on and still reach the end',async({page})=>{
  await open(page);
  await start(page,3,0);
  const end=await until(page,'idle');
  expect(end.after).toBeGreaterThan(110);expect(end.falls).toBeGreaterThan(5);expect(end.stars).toBe(1);
});
test('a fall rewinds to the start of the phrase, notes stay caught',async({page})=>{
  await open(page);
  await start(page,1,2);
  const r=await page.evaluate(()=>{
    const g=(window as any).__game,s=g.gig.show;let fell=0,before=0;
    for(let i=0;i<4000;i++){g.testStep(1);if(s.mode==='rewind'&&!fell){fell=s.b;before=s.got;}if(fell&&s.mode==='run')break;}
    return{fell,b:s.b,got:s.got,before,ground:g.player.onGround};
  });
  expect(r.fell).toBeGreaterThan(1);expect(r.b%8).toBeCloseTo(0,0);expect(r.b).toBeLessThan(r.fell);expect(r.got).toBe(r.before);
});
test('a tap anywhere jumps, pause and mute do not upset the concert',async({page})=>{
  // Real time on purpose: a busy computer without a graphics card needs far longer.
  test.setTimeout(90_000);
  await open(page);
  await page.evaluate(()=>{const g=(window as any).__game;g.selectedCharacter='lea';g.startConcert(0);});
  await expect(page.getByTestId('concert-bar')).toBeVisible();
  // The wait for the song passes at once, the rest runs in real time.
  await page.evaluate(()=>{const g=(window as any).__game;for(let i=0;i<260&&g.gig.show.mode==='wait';i++)g.testStep(1);});
  await page.getByTestId('concert-tap').click({position:{x:300,y:300}});
  await page.waitForFunction(()=>(window as any).__game.gig.show.air);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-overlay')).toBeVisible();
  const at=await page.evaluate(()=>(window as any).__game.gig.show.b);await page.waitForTimeout(700);
  expect(await page.evaluate(()=>(window as any).__game.gig.show.b)).toBe(at);
  await page.getByTestId('button-resume').click();
  await page.waitForFunction(b=>(window as any).__game.gig.show.b>b+2,at);
  expect(await page.evaluate(()=>(window as any).__game.gig.drift)).toBeLessThan(.4);
  await page.keyboard.press('Escape');await page.getByTestId('button-pause-levelselect').click();
  expect(await page.evaluate(()=>(window as any).__game.gig)).toBeNull();
});
test('the map opens the concerts one after another',async({page})=>{
  await open(page);
  await page.evaluate(()=>{const s=(window as any).__storage;s.updateSettings({unlockAllWorlds:false});});
  expect(await page.evaluate(async()=>{const m=await import('/src/game/concert.ts' as string);return[m.concertOpen(0,4,()=>false),m.concertOpen(0,5,()=>false),m.concertOpen(0,4,(i:number)=>i===3)];})).toEqual([false,true,true]);
});
test('nobody is sent back for ever: without a single jump every hero reaches the end, and from there the next world',async({page})=>{
  test.setTimeout(60000);
  await open(page);
  for(const grade of [1,2,3]){
    await start(page,3,grade);
    const end=await until(page,'idle');
    expect(end.after,'grade '+grade).toBeGreaterThan(110);
  }
  await page.evaluate(()=>(window as any).__game.start());
  await page.getByTestId('button-concert-next').click();
  await page.waitForFunction(()=>{const g=(window as any).__game;return!g.gig&&g.state==='playing'&&g.currentLevelIndex===19;});
});
test('the band starts at any moment without an error',async({page})=>{
  await open(page);await page.mouse.click(5,5);
  const wrong=await page.evaluate(async()=>{
    const a=(window as any).__audio;a.init();await a.ctx.resume();await a.music.get('concert4',1);
    const bad:string[]=[];
    for(let i=0;i<400;i++){const at=-1.7+i*.0137;try{a.music.cue('concert4',1,at);}catch(e){bad.push(at+' '+e);}a.music.stop();if(i%20===0)await new Promise(f=>setTimeout(f,3));}
    return bad.slice(0,3);
  });
  expect(wrong).toEqual([]);
});
