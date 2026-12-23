import { test, expect, type Page } from '@playwright/test';

async function open(page:Page){
  await page.addInitScript(()=>{if(!localStorage.getItem('lea_fiona_v2'))localStorage.setItem('lea_fiona_v2',JSON.stringify({version:2,activeProfileId:'p',profiles:[{id:'p',name:'Kind',unlockedLevels:20,settings:{mathMode:false}}]}));});
  await page.goto('/');await page.waitForFunction(()=>!!(window as any).__game);
}
test('a friend waits in every world and every grade, one jump high',async({page})=>{
  await open(page);
  const bad=await page.evaluate(()=>{
    const w=window as any,g=w.__game,s=w.__storage,out:string[]=[];g.stop();
    for(let grade=0;grade<4;grade++){
      s.updateSettings({grades:{lea:grade}});g.selectedCharacter='lea';
      for(let i=0;i<20;i++){
        g.startLevelByIndex(i);
        const f=s.friend,p=g.player;
        if(f.mode!=='bubble'){out.push(`${i+1}/${grade}: ${f.mode}`);continue;}
        // Stand under it, jump on the spot.
        p.x=f.x-p.width/2;p.y=f.y+4.3*32-p.height;p.invincibleTimer=999;p.velX=0;p.onGround=true;
        g.entities=g.entities.filter((e:any)=>Math.abs(e.x-p.x)>400);g.camera.snapTo(p.x,p.y);
        g.testStep(6);const part=f.x/(g.level.width*32);
        if(part<.12||part>.9)out.push(`${i+1}/${grade}: bei ${part.toFixed(2)}`);
        if(f.mode!=='bubble'){out.push(`${i+1}/${grade}: schon vom Boden erreichbar`);}
        g.input.keys.set(' ',true);for(let k=0;k<70&&f.mode==='bubble';k++)g.testStep(1);g.input.keys.set(' ',false);
        if(f.mode!=='follow')out.push(`${i+1}/${grade}: nicht erreicht (${p.y.toFixed(0)} gegen ${f.y.toFixed(0)})`);
        s.getActiveProfile().friends.length=0;
      }
    }
    return out;
  });
  expect(bad).toEqual([]);
});
test('it follows, is kept, waits at the start next time and lives in the tree house',async({page})=>{
  await open(page);
  const r=await page.evaluate(()=>{
    const w=window as any,g=w.__game,f=w.__storage.friend;g.stop();g.selectedCharacter='lea';g.startLevelByIndex(0);
    const p=g.player;p.x=f.x-10;p.y=f.y;const before=w.__storage.getTotalCoins?.();g.testStep(1);
    const freed=f.mode,isNew=f.isNew;
    let far=0;p.invincibleTimer=9999;g.entities=[];g.testStep(90);g.input.keys.set('ArrowRight',true);for(let i=0;i<90;i++){g.testStep(1);far=Math.max(far,Math.hypot(f.x-p.x,f.y-p.y-p.height));}g.input.keys.set('ArrowRight',false);
    const list=[...w.__storage.getFriends()];g.startLevelByIndex(0);
    return{freed,isNew,far,list,again:f.mode,near:Math.abs(f.x-g.player.x),before};
  });
  expect(r).toMatchObject({freed:'follow',isNew:true,list:[0],again:'follow'});
  expect(r.far).toBeLessThan(320);expect(r.near).toBeLessThan(90);
  await page.evaluate(()=>{const g=(window as any).__game;g.returnToTitle();g.start();});
  await page.getByTestId('hero-lea').click();
  await page.getByTestId('button-treehouse').click();
  await expect(page.getByTestId('friends-count')).toHaveText('1 von 20 Freunden');
  await page.getByTestId('friend-0').click();
  await expect(page.locator('.lt-card')).toContainText('Koko');
  await page.getByTestId('friend-6').click();
  await expect(page.locator('.lt-card')).toContainText('Welt 7');
  await page.getByTestId('button-party').click();
  await page.getByTestId('button-treehouse-close').click();
  await expect(page.getByTestId('treehouse')).toBeHidden();
});
