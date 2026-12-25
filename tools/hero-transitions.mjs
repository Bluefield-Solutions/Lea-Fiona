import fs from 'node:fs'; import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
try{
const page=await b.newPage({viewport:{width:864,height:456}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(pathToFileURL(process.argv[2]||"dist-standalone/index.html").href);
await page.waitForFunction(()=>window.__game);
await page.evaluate(()=>window.__game.stop());
const data=await page.evaluate(()=>{
 const g=window.__game,keys=g.input.keys;
 let checks=0,rooms=0;
 const issues=[];
 for(const who of ['lea','fiona','vio','stephan']){
   let p;
   function start(i){
     keys.clear();g.setCharacter(who);g.startLevelByIndex(i);g.testStep(16);p=g.player;
   }
   function check(ok,action){checks++;if(!ok) issues.push([who,g.level.theme,action,p.x,p.y,p.height])}
   const foot=()=>p.y+p.height;
   const centre=()=>p.x+p.width/2;
   const fits=()=>g.physics.canFitAt(p.x+p.footInset,p.y,p.width-2*p.footInset,p.height);
   // Exact edge contact in either direction and a low tunnel on a test copy.
   for(const sign of [-1,1]){
     start(0);
     const row=g.level.groundRow;
     g.physics.setTile(5,row-1,10);
     p.x=(sign===1?160-11:192+11)-p.width/2;p.y=row*32-p.height;
     p.powerUp();check(fits()&&foot()===row*32,'wall '+sign);
   }
   start(0);
   const row=g.level.groundRow;
   keys.set('ArrowDown',true);g.testStep(3);
   const bottom=foot(),cx=centre(),col=Math.floor(cx/32);
   check(p.isDucking&&p.height===p.duckHeight,'duck');
   g.physics.setTile(col,row-3,10);
   p.powerUp();keys.clear();g.testStep(8);
   check(fits()&&p.isDucking&&p.height===p.poweredDuckHeight&&bottom===foot(),'stay low');
   g.physics.setTile(col,row-3,0);g.testStep(9);
   check(!p.isDucking&&p.height===p.poweredHeight&&bottom===foot()&&centre()===cx,'stand again');
   p.applyCape();p.applyFire();p.applyShield();p.applyStar();p.invincibleTimer=0;g.playerHit();
   check(p.shieldCharges===1&&p.hasFire&&p.hasCape,'star protection');
   p.starTimer=0;
   for(const tier of ['shield','fire','cape','size']){
     p.invincibleTimer=0;g.playerHit();
     const state=[p.shieldCharges,p.hasFire,p.hasCape,p.isPoweredUp].map(Number).join('');
     check(state===({shield:'0111',fire:'0011',cape:'0001',size:'0000'})[tier]&&!p.isDead&&bottom===foot(),tier);
   }
   for(const big of [false,true]){
     start(0);if(big)p.powerUp();
     p.velX=6;keys.set('ArrowDown',true);g.testStep(1);
     check(p.isSliding&&p.isDucking&&p.height===(big?p.poweredDuckHeight:p.duckHeight),'slide');
     keys.clear();g.testStep(7);check(!p.isSliding&&p.height===(big?p.poweredHeight:p.normalHeight),'slide exit');
     for(let i=0;i<20;i++){
       start(i);if(!g.level.warpPipes?.length)continue;
       if(big)p.powerUp();p.applyStar();
       for(const [j,wp] of g.level.warpPipes.entries()){
         p.x=(wp.from.col+1)*32-p.width/2;p.y=wp.from.row*32-p.height;
         p.onGround=true;p.velX=p.velY=0;g.warpCooldown=0;
         keys.set('ArrowDown',true);g.testStep(1);keys.clear();g.testStep(7);
         check(g.inBonusRoom===(j===0)&&p.isPoweredUp===big&&p.starTimer>0&&fits()&&!p.isDead,'warp '+j);
       }
       rooms++;
     }
   }
 }
 return {checks,rooms,issues};
});
console.log(data.checks,data.rooms,data.issues.length,data.issues.slice(0,12));
assert.deepEqual(errors,[]);assert.deepEqual(data.issues,[]);
}finally{await b.close()}
