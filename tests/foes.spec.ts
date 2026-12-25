import { test, expect, type Page } from '@playwright/test';

const boot=async(page:Page)=>{
  await page.goto('/');
  await page.waitForFunction(()=>!!(window as any).__game);
  await page.evaluate(()=>(window as any).__game.stop());
};

// Walks the hero up to every enemy of a world and watches it for a while.
// An attack counts as announced when its sign was up long enough to react.
for(const [hero,least] of [['fiona',55],['stephan',30]] as const)
  test('no enemy attacks without a sign: '+hero,async({page})=>{
    test.setTimeout(120000);
    await boot(page);
    const result=await page.evaluate(({hero,least})=>{
      const g=(window as any).__game,bad=new Set<string>(),seen=new Set<string>();
      let attacks=0;
      for(let world=0;world<20;world++){
        g.setCharacter(hero);g.startLevelByIndex(world);
        const p=g.player;
        const foes=g.entities.filter((e:any)=>'windupTimer' in e&&'strike' in e&&!e.maxHp);
        const done=new Set<string>();
        for(const e of foes){
          const kind=g.level.theme+' '+e.type+' '+(e.habit??'');
          if(done.has(kind)||!e.alive)continue;
          done.add(kind);seen.add(e.type);
          let sign=0,last=0;
          for(let t=0;t<330&&e.alive&&!e.isDead;t++){
            // Beside the enemy, unhurt, facing away so that ghosts dare to come.
            Object.assign(p,{x:e.x-150,y:e.y+e.height-p.height,velX:0,velY:0,direction:-1,invincibleTimer:99});
            g.testStep(1);
            if(e.windupTimer>0)sign++;
            if(e.strike>0&&!last){attacks++;if(sign<least)bad.add(kind+' '+sign);}
            if(e.strike>0)sign=0;
            last=e.strike;
          }
        }
      }
      return {bad:[...bad],attacks,kinds:seen.size};
    },{hero,least});
    expect(result.bad).toEqual([]);
    expect(result.attacks).toBeGreaterThan(40);
    expect(result.kinds).toBeGreaterThan(20);
  });

test('every world has a finale and every boss shows three phases with signs and gaps',async({page})=>{
  test.setTimeout(90000);
  await boot(page);
  const issues=await page.evaluate(()=>{
    const g=(window as any).__game,out:string[]=[];
    for(let world=0;world<20;world++)for(const hero of ['fiona','stephan']){
      g.setCharacter(hero);g.startLevelByIndex(world);
      let p=g.player,a=g.level.arena,name=g.level.theme+' '+hero;
      let b=g.entities.find((e:any)=>typeof e.maxHp==='number');
      if(!a||!g.level.bossGate){out.push(name+' no stage');continue;}
      Object.assign(p,{x:g.level.flagPosition.x,y:a.row*32-p.height,velX:0,velY:0});
      g.testStep(2);
      if(g.state!=='playing')out.push(name+' flag before finale');
      g.setCharacter(hero);g.startLevelByIndex(world);
      p=g.player;a=g.level.arena;b=g.entities.find((e:any)=>typeof e.maxHp==='number');
      if(!b){if(g.level.theme!=='gym'||g.routine.hoops.length!==5)out.push(name+' no finale');continue;}
      let sign=0,gap=0,act='';
      for(const phase of [1,2,3]){
        b.hp=phase===1?b.maxHp:phase===2?2:1;
        const moves=new Set<string>();
        for(let t=0;t<1400;t++){
          Object.assign(p,{x:(a.left+2)*32,y:a.row*32-p.height,velX:0,velY:0,invincibleTimer:99,superMoveTimer:0});
          g.testStep(1);
          if(b.act==='ready')sign++;
          if(b.act==='gap')gap++;
          if(b.act==='strike'&&act!=='strike'){moves.add(b.move);if(sign<30)out.push(name+' '+b.move+' sign '+sign);sign=0;}
          if(b.act==='pace'&&act==='gap'){if(gap<45)out.push(name+' '+b.move+' gap '+gap);gap=0;}
          act=b.act;
        }
        if(b.phase!==phase)out.push(name+' phase '+b.phase+' for '+phase);
        if(!moves.size)out.push(name+' idle in phase '+phase);
        if(b.x<a.left*32-1||b.x+b.width>(a.right+1)*32+1)out.push(name+' left the stage');
      }
    }
    return out;
  });
  expect(issues).toEqual([]);
});

test('a jump on the head hurts a boss at any time, and small enemies stay off the stage',async({page})=>{
  await boot(page);
  const result=await page.evaluate(()=>{
    const g=(window as any).__game;
    g.setCharacter('lea');g.startLevelByIndex(6);
    const p=g.player,a=g.level.arena,b=g.entities.find((e:any)=>e.maxHp);
    const drop=()=>{Object.assign(p,{x:b.x+b.width/2-p.width/2,y:b.y-p.height+4,velX:0,velY:6,onGround:false,invincibleTimer:0});g.testStep(1);};
    p.x=(a.left+3)*32;p.y=a.row*32-p.height;g.camera.snapTo(p.x,p.y);
    for(let t=0;t<400&&b.act!=='pace';t++){p.invincibleTimer=99;p.x=(a.left+3)*32;g.testStep(1);}
    drop();
    const guarded=b.hp,alive=!p.isDead;
    for(let t=0;t<900&&b.act!=='gap';t++){Object.assign(p,{x:(a.left+3)*32,y:a.row*32-p.height,velY:0,invincibleTimer:99});g.testStep(1);}
    drop();
    const struck=b.hp;
    let foe=g.testSpawnGoomba((a.left-4)*32,a.row*32-60),reached=0;
    foe.direction=1;
    for(let t=0;t<300;t++){Object.assign(p,{x:(a.left+3)*32,y:a.row*32-p.height,velY:0,invincibleTimer:99});g.testStep(1);reached=Math.max(reached,foe.x+foe.width);}
    return [b.maxHp-guarded,alive,b.maxHp-struck,reached<=(a.left-1)*32];
  });
  expect(result).toEqual([1,true,2,true]);
});
