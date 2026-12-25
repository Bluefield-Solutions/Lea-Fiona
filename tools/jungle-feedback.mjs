import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
try{
const page=await b.newPage({viewport:{width:1180,height:620}});
page.on('pageerror',e=>console.log(e.message));
await page.goto(pathToFileURL(process.argv[2]||"dist-standalone/index.html").href);
await page.waitForFunction(()=>window.__game);
await page.getByTestId('hero-vio').click();
await page.getByTestId('button-level-0').click();
await page.waitForFunction(()=>window.__game.state==="playing");
await page.evaluate(()=>window.__game.stop());
await page.getByTestId('level-intro-card').waitFor({state:'hidden',timeout:5000});
await page.evaluate(()=>{let g=window.__game;g.testStep(50);g.levelIntroFramesRemaining=0;g.render()});
// Isolate each reported location. Normal game input and fixed ticks after setup.
const results=await page.evaluate(()=>{
 const g=window.__game, deck=g.entities.find(e=>e.axis==='h'), p=g.player, keys=g.input.keys;
 const checks={}, G=g.level.groundRow, F=G*32;
 function place(cx,feet,power=false){
   keys.clear();
   Object.assign(p,{width:power?p.poweredWidth:p.normalWidth,height:power?p.poweredHeight:p.normalHeight,isPoweredUp:power,isDead:false,
    velX:0,velY:0,onGround:true,isDucking:false,isSliding:false,invincibleTimer:0});
   p.x=cx*32-p.width/2; p.y=feet-p.height;
 }
 const lives=p.lives, safe=()=>!p.isDead && p.lives===lives && p.invincibleTimer===0;
 for(const power of [false,true]){
   for(const direction of [1,-1]){
     const col=direction===1?49.85:53.4;
     const feet=F-40-40*Math.cos((col-46)*Math.PI/10);
     place(col,feet,power);
     keys.set(direction>0?'ArrowRight':'ArrowLeft',true);
     let grounded=true;
     for(let i=0;i<55;i++){
       g.testStep(1);
       const center=(p.x+p.width/2)/32;
       if (!p.onGround || !g.physics.canFitAt(p.x,p.y,p.width,p.height)) grounded=false;
       if(direction>0?center>=53.4:center<=49.85)break;
     }
     const x=(p.x+p.width/2)/32;
     checks['walk '+power+' '+direction]=safe()&&grounded&&(direction>0?x>=53.4:x<=49.85);
   }
   place(20,F,power);
   keys.set('ArrowDown',true);
   g.testStep(6);
   checks['duck '+power]=p.isDucking&&p.height<=(power?p.poweredDuckHeight:p.duckHeight)&&p.y+p.height===F;
   keys.clear();g.testStep(7);
   checks['stand '+power]=!p.isDucking&&p.height===(power?p.poweredHeight:p.normalHeight)&&p.y+p.height===F;
 }
 // Only the right bank is within reach of the raft, the left one never.
 checks['left bank']=deck.x-1.6*32>104*32-1||deck.x>=104*32;
 for(const dir of [1]){
   deck.dir=dir;
   deck.x=(dir>0?108.6:103.3)*32; // the banks of the basin: 112 and 104
   place(dir>0?111.6+p.width/64:103.3-p.width/64,F);
   const from=p.x;
   g.testStep(16);
   checks['nudge '+dir]=safe()&&(p.x-from)*dir>8&&p.onGround;
 }
 deck.dir=-1;deck.x=109.5*32;
 place(111,deck.y-4);p.onGround=false;p.velY=5;
 let riding=true;
 g.testStep(1); // touches down; from here on the deck has to carry the hero
 const seat=p.x-deck.x;
 for(let i=0;i<400;i++){
   g.testStep(1);
   if(!safe()||!p.onGround||p.y+p.height!==deck.y||Math.abs(p.x-deck.x-seat)>.05 || Math.abs(seat+p.width/2-48)>1) {riding=false;break}
 }
 checks.ride=riding;
 keys.set('ArrowUp',true);g.testStep(2);
 checks.jump=safe()&&p.velY<0&&p.y+p.height<deck.y;
 for(const [a,n] of [[88,4],[94,5],[100,4]]) {
   let solid=true;
   for(let c=a;c<a+3;c++)for(let r=G-n;r<=G;r++)solid&&=g.physics.isSolid(c,r);
   checks['rock '+a]=solid;
 }
 // All hill blocks allow a powered character along the actual contour.
 for(const coord of [...g.level.magnetBlocks,...g.level.heartBlocks,...g.level.shieldBlocks,...g.level.fireBlocks]){
   const [c,r]=coord.split(',').map(Number);
   if(r>G)continue; // in a secret room, see rooms.mjs
   let clear=true;
   for(let x=c*32-31;x<=(c+1)*32+31;x++){
     place(x/32,F,true);
     g.physics.resolveSmoothHills(p,true);
     if (p.y<(r+1)*32) clear=false;
   }
   checks['clear '+coord]=clear;
 }
 return checks;
});
console.log(results);
assert.deepEqual(Object.keys(results).filter(k=>!results[k]),[]);
}finally{await b.close()}
