import { test, expect } from '@playwright/test';

test('courses keep safe respawns, crystal rewards and a playable finale for every hero', async ({page})=>{
  test.setTimeout(80000);
  await page.goto('/');
  await page.waitForFunction(()=>!!(window as any).__game);
  const problems=await page.evaluate(()=>{
    const g=(window as any).__game;
    g.stop();
    g.setUiPaused(false);
    const issues:string[]=[];
    const heroes=['fiona','lea','vio','stephan'];
    for(let i=0;i<20;i++)for(let rank=0;rank<4;rank++){
      g.selectedCharacter=heroes[rank];
      g.currentLevelIndex=i;
      g.restartCurrentLevel();
      const p=g.player,l=g.level,j=l.journey, ground=l.groundRow??l.height-2;
      const check=(ok:boolean,why:string)=>{if(!ok) issues.push(l.theme+' '+p.character+' '+why);};
      const route=(l.flagPosition.x-l.playerStart.x)/32;
      const ratio=route/(route-j.length);
      check(ratio>=2&&ratio<=3.2,'route '+ratio);
      check(l.tiles.every((row:number[])=>row.length===l.width),'grid');
      check(j.rank===rank && p.lives===6-rank,'difficulty');
      check(j.gems.length>=5 && g.checkpoints.length>=3,'missing objectives');
      for(const actor of g.entities) {
        if(typeof actor.maxHp==='number')check(actor.maxHp===[3,3,4,5][rank],'boss');
      }
      for(const cp of g.checkpoints){
        const y=cp.y+cp.poleHeight;
        check(g.physics.canFitAt(cp.x+p.footInset,y-p.height,p.width-2*p.footInset,p.height),'headroom '+cp.x/32);
        const col=Math.floor((cp.x+p.width/2)/32);
        check(g.physics.isSolid(col,y/32)||g.physics.isOneWay(col,y/32),'no floor '+col);
        p.x=cp.x;
        g.checkCheckpointActivation();
        check(g.checkpointSpawn.x===cp.x,'checkpoint '+col);
      }
      g.respawnPlayer();
      check(p.x===g.checkpoints.at(-1).x && p.y+p.height===ground*32,'respawn');

      g.entities.length=0;
      for(const field of j.fields) {
        g.input.keys.clear();g.input.previousKeys.clear();
        p.x=field.x+32;p.y=ground*32-p.height;p.onGround=true;p.velX=p.velY=0;
        g.input.keys.set('ArrowRight',true);
        if(field.kind==='float')g.input.keys.set('ArrowUp',true);
        g.testStep(5);
        check(field.kind==='rush' ? p.velX>7 : p.velY<0,field.kind);
      }
      g.input.keys.clear();
      for(const gem of j.gems) {
        p.x=gem.x-p.width/2;p.y=gem.y-p.height/2;
        p.velX=p.velY=0;p.onGround=false;g.testStep(1);
        check(gem.taken,'crystal '+Math.floor(gem.x/32));
      }
      g.testStep(1);
      check(j.collected===j.gems.length && p.lives===7-rank,'reward');
      p.x=l.flagPosition.x-20;p.y=ground*32-p.height;p.velY=0;
      g.routine.opened=true;
      g.checkBossGate();
      g.checkFlagCollision();check(g.state==='level_complete','flag');
    }
    return issues;
  });
  expect(problems).toEqual([]);
});
