import { test, expect } from '@playwright/test';

test('a swooping bird returns to its patrol without a teleport',async({page})=>{
  await page.goto('/');
  await page.waitForFunction(()=>!!(window as any).__game);
  const result=await page.evaluate(()=>{
    const g=(window as any).__game;g.stop();
    return [4,6,19].map(world=>{
      g.setCharacter('stephan');g.startLevelByIndex(world-1);
      const e=g.entities.find((a:any)=>a.habit==='swoop'),p=g.player;
      let largest=0,dives=0,back=true,last=0;
      for(let t=0;t<900;t++){
        const y=e.y;
        Object.assign(p,{x:e.x-110,y:e.startY+190,velX:0,velY:0,invincibleTimer:99});
        g.testStep(1);
        largest=Math.max(largest,Math.abs(e.y-y));
        if(e.strike>0&&!last){dives++;if(dives>1&&Math.abs(y-e.startY)>40)back=false;}
        last=e.strike;
      }
      return [world,largest<9,dives>1,back];
    });
  });
  expect(result).toEqual([[4,true,true,true],[6,true,true,true],[19,true,true,true]]);
});

test('each route has clear notes and a one-time reward in either direction',async({page})=>{
  test.setTimeout(80000);
  await page.goto('/');
  await page.waitForFunction(()=>!!(window as any).__game);
  const result=await page.evaluate(()=>{
    const g=(window as any).__game, issues:string[]=[],types=new Set();
    g.stop();g.setUiPaused(false);
    let min=Infinity, max=0;
    for(let i=0;i<20;i++)for(const hero of ['lea','fiona','vio','stephan']){
      g.selectedCharacter=hero;g.currentLevelIndex=i;g.restartCurrentLevel();
      const p=g.player,m=g.melody, count=m.phrases.length;
      const fail=(why:string)=>issues.push(g.level.theme+' '+hero+' '+why);
      min=Math.min(min,count);max=Math.max(max,count);
      if(!count){fail('no notes');continue;}
      types.add(m.festival);
      for(const a of m.phrases){
        for(const n of a.notes){
          if(g.entities.some((e:any)=>['coin','special_coin','star','wings'].includes(e.type) &&
              Math.abs(e.x+e.width/2-n.x)<e.width/2+18 && e.y+e.height>n.y-19 && e.y<n.y+25))
            fail('hidden pickup');
          const col=Math.floor(n.x/32),row=Math.floor(n.y/32);
          if(g.physics.isSolid(col,row)||g.physics.isHazard(col,row))fail('blocked');
        }
      }
      const a=m.phrases[0],start=p.score;
      for(const n of hero==='lea'?[...a.notes].reverse():a.notes){
        p.x=n.x-p.width/2;p.y=n.y-p.height/2;
        m.update(g);m.update(g);
      }
      if(a.count!==3 || !m.remaining || p.score!==start+700)fail('score or trigger');
      if(!({flight:p.magnetTimer,tide:p.shieldCharges,parade:p.superCharges,
          aurora:p.slowTimer,lanterns:g.time>0} as any)[m.festival])fail('reward');
      m.clearEffects();m.update(g);
      if(m.remaining || !a.notes.every((n:any)=>n.taken))fail('repeated');
    }
    return {issues,types:types.size,min,max};
  });
  expect(result.issues).toEqual([]);
  expect(result.types).toBe(5);
  console.log('Melodien pro Route',result.min,result.max);
});

test('deck carry uses the remaining tick, keeps riders on descent and respects obstacles',async({page})=>{
  await page.goto('/');
  await page.waitForFunction(()=>!!(window as any).__game);
  const result=await page.evaluate(()=>{
    const g=(window as any).__game;
    g.stop();g.startLevel(0);g.entities.length=0;
    const p=g.player;
    const deck={x:164,prevX:160,y:192,prevY:192,width:128,height:16,deltaX:4,deltaY:0,alive:true};
    p.x=170;p.y=196-p.height;p.velY=8;
    g.rideBridge(deck,188,false);
    const x=p.x;
    deck.y+=3;deck.deltaY=3;g.riding=null;
    g.rideBridge(deck,192,true);
    const feet=p.y+p.height;
    const stop=p.x+1;
    g.bodyFits=(x:number)=>x<=stop+p.footInset;
    deck.prevY=deck.y;deck.deltaY=0;g.riding=null;
    g.rideBridge(deck,195,true);
    return {x,feet,clearance:stop-p.x};
  });
  expect(result.x).toBeCloseTo(172);
  expect(result.feet).toBeCloseTo(195);
  expect(result.clearance).toBeGreaterThanOrEqual(0);
  expect(result.clearance).toBeLessThan(.1);
});
