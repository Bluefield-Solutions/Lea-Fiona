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
const checks=await page.evaluate(()=>{
 const g=window.__game, keys=g.input.keys, tests={}, F=g.level.groundRow*32;
 function setup(cx,feet,power=false){
   keys.clear();g.startLevel(0);g.testStep(3);
   const p=g.player;
   if(power)p.powerUp();
   Object.assign(p,{x:cx*32-p.width/2,y:feet-p.height,velX:0,velY:0,onGround:true,invincibleTimer:0});
   return p;
 }
 // Pool centres come from the level: later sections move with the layout.
 g.startLevel(0);
 const water=g.level.tiles[g.level.groundRow??g.level.height-2], surface=water[27], pools=[];
 for(let c=0,from=-1;c<=water.length;c++){
   if(water[c]===surface){if(from<0)from=c}
   else if(from>=0){if(c-from>=8&&c-from<=9)pools.push([from,c]);from=-1}
 }
 // Two basins to swim and dive in, no puddles: every stretch of water is wide.
 tests.pools=pools.length===2;
 const deep=c=>{let n=0;while(g.level.tiles[g.level.groundRow+1+n]?.[c]===18)n++;return n;};
 tests.deep=pools.every(([a,b])=>deep((a+b)>>1)===2);
 for(const big of [false,true]){
   for(const [col,feet] of [[104,F-128],[103.43,F-128],[104.57,F-128],[6.5,F-128],[73.5,F-128]]){
     const p=setup(col,feet,big);
     g.testStep(4);
     tests['fall '+col+' '+big]=!p.onGround&&p.y+p.height>feet+3;
   }
   for(const dir of [-1,1]){
     const p=setup(dir===1?102.6:105.4,F-128,big);
     keys.set(dir===1?'ArrowRight':'ArrowLeft',true);
     let fell=false;
     for(let i=0;i<26;i++){g.testStep(1); if(!p.onGround&&p.y+p.height>F-124){fell=true;break}}
     tests['leave '+dir+' '+big]=fell;
   }
   for(const [a,b] of pools){
     for(const dir of [-1,1]){
       const c=dir<0?a+1.6:b-1.6,p=setup(c,F-4,big);
       p.onGround=false;g.testStep(40);
       const wet=p.inPool&&p.onGround&&p.y+p.height>F+16&&p.y+p.height<F+56; // the waterline moves
       keys.set(dir===1?'ArrowRight':'ArrowLeft',true);
       g.testStep(30);
       tests['wade '+c+' '+dir+' '+big]=wet&&!p.inPool&&!p.isDead&&!p.invincibleTimer&&p.y+p.height<=F+.1;
     }
   }
 }
 let p=setup(27,F-6);p.onGround=false;g.testStep(20);keys.set('ArrowUp',true);g.testStep(6);
 const bottom=()=>p.y+p.height;
 tests.swimJump=p.velY<0&&!p.inPool;
 // Down leads to the floor of the basin, letting go brings the hero up again.
 p=setup(25,F-6);p.onGround=false;g.testStep(20);keys.set('ArrowDown',true);g.testStep(50);const low=bottom();keys.clear();g.testStep(60);
 tests.dive=low>F+80&&bottom()<F+56&&!p.isDead;
 p=setup(9,F);keys.set('ArrowRight',true);
 for(let i=0;i<45&&!p.starTimer;i++)g.testStep(1);
 tests.star=p.starTimer===480;
 const mob=g.entities.find(e=>e.type==='goomba');
 p.x=mob.x;p.y=mob.y+mob.height-p.height;keys.clear();g.testStep(1);
 tests.starContact=!mob.alive&&!p.isDead;
 g.testStep(485);
 tests.starEnds=p.starTimer===0;
 p=setup(72.5,F);keys.set('ArrowUp',true);g.testStep(12);keys.clear();
 keys.set('ArrowDown',true);g.testStep(46);
 tests.chamber=g.level.tiles[g.level.groundRow].slice(71,74).every(v=>v===0)&&p.y+p.height>F+54&&g.coinsThisLevel>=1; // p.coins starts again at 100
 for(const d of [1,-1]){
   const c=12.5+d*.55, feet=F-24*(1+Math.cos((c-12.5)*Math.PI/3.5));
   p=setup(c,feet);p.velX=d*3.5;
   g.entities=g.entities.filter(e=>e.kind!=='star');
   const enemy=g.entities.find(e=>e.type==='goomba');
   enemy.x=(c+d*2.6)*32;enemy.y=F-enemy.height;
   keys.set('ArrowDown',true);keys.set(d===1?'ArrowRight':'ArrowLeft',true);
   g.testStep(9);
   tests['accelerate '+d]=p.isSliding&&p.velX*d>3.75; // pushed at 3.5
   g.testStep(20);
   tests['slideHit '+d]=!p.isDead&&!enemy.alive&&!p.invincibleTimer&&!p.starTimer;
 }
 p=setup(54,F);
 p.velX=6;keys.set('ArrowDown',true);
 const box=g.entities.find(e=>e.type==='crate'&&e.x>55*32);
 g.testStep(16);
 tests.crate=!!box&&!box.alive&&p.isSliding&&p.velY===0;
 p=setup(10.3,F-12);g.testStep(1);g.render();
 tests.chef=p.character==='vio'&&p.starTimer===480;
 return tests;
});
console.log(Object.keys(checks).length,'cases, failed',Object.keys(checks).filter(k=>!checks[k]));
assert.ok(Object.values(checks).every(Boolean));
await page.getByTestId('star-time').filter({hasText:/Superköchin · 8 s/}).waitFor({timeout:3000});
await page.getByTestId('button-pause').click();
await page.getByText('Kräfte und Tricks im Dschungel').click();
await page.getByText('Smaragdstern',{exact:true}).waitFor({timeout:3000});
await page.getByTestId('button-resume').click();
await page.evaluate(()=>window.__game.testStep(500));
await page.getByTestId('star-time').waitFor({state:'hidden',timeout:3000});
console.log('Pause guide and countdown OK');
}finally{await b.close()}
