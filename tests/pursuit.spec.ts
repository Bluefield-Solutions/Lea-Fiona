import { test,expect } from '@playwright/test';
import { Bat,Goomba } from '../client/src/game/entities/enemies';

test('guards commit after a warning and evasive bats return to their flight path',()=>{
  const guard=new Goomba(20,0,[0,160]);
  guard.onGround=true;guard.notice(125,28,1);
  expect(guard.windupTimer).toBe(0);
  guard.notice(125,28,3);
  const warning=guard.windupTimer;
  expect(warning).toBeGreaterThan(15);
  for(let i=0;i<warning;i++){guard.update(1);expect(guard.velX).toBe(0);}
  guard.update(1);expect(guard.charging).toBe(true);
  for(let i=0;i<20;i++)guard.update(1);
  expect(guard.charging).toBe(false);
  const bat=new Bat(80,80),control=new Bat(80,80);
  bat.activate(10);control.activate(10);bat.evade(10,80);
  for(let i=0;i<40;i++){
    bat.update(1);control.update(1);
    if(i===18)expect(control.y-bat.y).toBeGreaterThan(24);
  }
  expect(bat.y).toBeCloseTo(control.y);
});

test('both lanes, collapse, recovery and finish work on every route',async({page})=>{
  test.setTimeout(80000);
  await page.goto('/');await page.waitForFunction(()=>!!(window as any).__game);
  const failures=await page.evaluate(()=>{
    const g=(window as any).__game, issues:string[]=[];
    g.stop();g.setUiPaused(false);
    for(let i=0;i<20;i++)for(const hero of ['fiona','lea','vio','stephan']){
      g.selectedCharacter=hero;g.currentLevelIndex=i;g.restartCurrentLevel();
      const p=g.player,q=g.pursuit,base=q.row*32;
      const check=(v:boolean,why:string)=>{if(!v)issues.push(g.level.theme+' '+hero+' '+why);};
      for(let j=0;j<q.panels.length;j++){
        check(g.physics.isOneWay(q.left+j,q.row),'bridge');
        check(g.physics.isSolid(q.left+j,q.ground),'floor');
      }
      p.x=q.left*32+16-p.width/2;p.y=base-p.height;p.onGround=true;
      for(let k=0;k<q.delay;k++)q.update(g);
      check(!g.physics.isOneWay(q.left,q.row),'collapse');
      p.y=q.ground*32-p.height;
      for(let k=0;k<300;k++)q.update(g);
      check(g.physics.isOneWay(q.left,q.row)&&q.state==='caught'&&!p.isDead,'fallback');
      q.reset(g,true);
      p.y=base-p.height;
      for(let k=0;k<=155;k++){p.x=q.start+k*6-p.width/2;q.update(g);}
      check(q.bells.every(Boolean)&&q.state==='won','finish');
      const score=p.score;
      q.reset(g,true);p.x=q.start;q.update(g);p.x=q.finish;q.update(g);
      check(p.score===score,'duplicate');
    }
    return issues;
  });
  expect(failures).toEqual([]);
});

test('a normal sprint and one jump beat the clock in the jungle',async({page})=>{
  await page.goto('/');await page.waitForFunction(()=>!!(window as any).__game);
  const result=await page.evaluate(()=>{
    const g=(window as any).__game;
    g.stop();g.setUiPaused(false);g.selectedCharacter='stephan';g.startLevel(0);
    const p=g.player,q=g.pursuit,keys=g.input.keys;
    p.x=q.start-132-p.width/2;p.y=q.ground*32-p.height;p.onGround=true;
    g.camera.snapTo(p.x,p.y);keys.set('ArrowRight',true);keys.set('Shift',true);
    let broken=false,stand=false;
    for(let k=0;k<200&&q.state!=='won';k++){
      if(k===24)keys.set('ArrowUp',true);
      if(k===46)keys.delete('ArrowUp');
      g.testStep(1);
      broken ||= q.panels.some((n:number)=>n<0);
      stand ||= p.onGround&&Math.abs(p.y+p.height-q.row*32)<.1;
    }
    return [q.state,broken,stand,p.isDead];
  });
  expect(result).toEqual(['won',true,true,false]);
});

test('later boss phases warn, pulse twice and reward a jump only once per wave',async({page})=>{
  await page.goto('/');await page.waitForFunction(()=>!!(window as any).__game);
  const result=await page.evaluate(()=>{
    const g=(window as any).__game;
    g.stop();g.startLevel(16);
    const p=g.player,d=g.duel,e=g.entities.find((a:any)=>a.type==='boss');
    e.onGround=true;e.hp=e.maxHp=3;
    p.x=e.x+e.width/2+80-p.width/2;p.y=e.y+e.height-p.height-56;p.onGround=false;
    const score=p.score;
    d.observe(g,e);const phase=d.phase;
    e.hp=2;d.observe(g,e);const warn=d.wait;
    e.hp=1;d.observe(g,e);
    for(let i=0;i<160;i++)d.update(g);
    return [phase,warn>20,d.phase,d.active,p.score-score];
  });
  expect(result).toEqual([1,true,3,false,300]);
});
