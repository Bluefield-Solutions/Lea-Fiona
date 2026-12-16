// Run from the project root after build:standalone. Follow each main route
// until the approach, then steer with keys to the entrance or upper ledge.
import fs from 'node:fs'; import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
try{
const mobile=process.env.MOBILE_QA==='1';
const page=await b.newPage(mobile
  ? {viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:2}
  : {viewport:{width:864,height:456}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const out=process.env.WORLD_CAPTURES;if(out)fs.mkdirSync(out,{recursive:true});
const target=process.argv[2]||"dist-standalone/index.html";
await page.goto(target.startsWith('https://')?target:pathToFileURL(target).href);

await page.waitForFunction(()=>window.__game);
await page.evaluate(()=>window.__game.stop());
if(mobile)assert.equal(await page.evaluate(()=>window.__game.renderer.viewportH),300,'mobile camera at 1.6x');
const plans=JSON.parse('['+fs.readFileSync('tools/world-playthrough.mjs','utf8').split('const plans=[')[1].split('];')[0].trim()+']');
for(const i of [0,3,4,5,6,8,12,13,14,15]){
 const result=await page.evaluate(async({i,plan})=>{
 const g=window.__game,keys=g.input.keys;
 let save=Math.random,state=456+i;
 Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 keys.clear();g.setCharacter(['stephan','fiona','lea','vio'][i%4]);g.startLevelByIndex(i);g.testStep(16);
 const p=g.player,r=g.renderer;
 const [entry,exit]=g.level.warpPipes;
 const draw=()=>{const saved=state;g.render();state=saved};
 draw();await new Promise(r=>setTimeout(r,80));
 let hold=0,delay=0,prev=-10,t=0,j=0,room=-1,enterCoins=0,snap,exitTick=0,stuck=0;
 const trace=[];
 for(;t<2300&&g.state==='playing'&&!p.isDead;t++){
  keys.clear();const inside=g.inBonusRoom;
  if(inside&&room<0){room=t;enterCoins=g.coinsThisLevel}
  if(!inside&&room>=0){exitTick=t;break}
  const wp=inside?exit:entry, target=(wp.from.col+1)*32;
  const d=target-p.x-p.width/2,f=p.y+p.height-wp.from.row*32;
  if(!inside&&d>(i===4?137:178)&&stuck===0){
    keys.set('ArrowRight',true);keys.set('Shift',true);
    if(plan[j]&&p.onGround&&t-prev>6&&hold<=0){
      if(delay++>=plan[j][0]){hold=plan[j][1];prev=t;j++;delay=0}
    }
    if(hold-->0)keys.set('ArrowUp',true);
    if(t%12===0)keys.set('f',true);
  }else{
    if(t%12===0)trace.push([t,Math.round(d),Math.round(f),p.onGround?1:0,g.warpCooldown]);
    if(p.onGround&&Math.abs(f)<1&&Math.abs(d)<21&&g.warpCooldown<=1)keys.set('ArrowDown',true);
    else{
      const dx=d-p.velX*(p.onGround?2:5);
      if(Math.abs(dx)>5)keys.set(dx>0?'ArrowRight':'ArrowLeft',true);
      if(p.onGround&&(f>3||(!inside&&Math.abs(d)>40))&&Math.abs(d)<193&&hold<-2&&t-prev>16){hold=inside?9:14;prev=t}
      if(hold-->0)keys.set('ArrowUp',true);
      if(!inside&&p.onGround&&f< -16&&Math.abs(d)<40&&p.onOneWayGround){keys.set('ArrowDown',true);keys.set('ArrowUp',true)}
    }
    if(inside&&t-room===33){draw();snap=r.ctx.canvas.toDataURL('image/jpeg',.92).split(',')[1]}
    if(++stuck>360){draw();snap=r.ctx.canvas.toDataURL('image/jpeg',.92).split(',')[1];break;}
  }
  g.testStep(1);
 }
 Math.random=save;
 return {name:g.level.theme,col:Math.round(p.x/32),room,exitTick,coins:g.coinsThisLevel-enterCoins,trace:exitTick?[]:trace.slice(-6),snap}
 },{i,plan:plans[i]});
 const {snap,...info}=result;console.log(JSON.stringify(info));
 assert.ok(info.room>0&&info.exitTick>info.room&&info.coins>0,info.name);
 if(snap&&out)fs.writeFileSync(out+'/room10-'+i+'.jpg',Buffer.from(snap,'base64'));
}
for(const i of [0,3,4,5,6,7,8,9,10,11]){
 const result=await page.evaluate(async({i,plan})=>{
 const g=window.__game,keys=g.input.keys;
 let save=Math.random,state=456+i;
 Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 keys.clear();g.setCharacter(['stephan','fiona','lea','vio'][i%4]);g.startLevelByIndex(i);g.testStep(16);
 const p=g.player,r=g.renderer;
 const ground=g.level.groundRow??g.level.height-2;const col=g.level.tiles[ground-1].findIndex((tile,c)=>tile===34&&g.level.tiles[ground-6][c]===20);const target=(col+.5)*32;
 const draw=()=>{const saved=state;g.render();state=saved};
 draw();await new Promise(r=>setTimeout(r,80));
 let hold=0,delay=0,prev=-10,t=0,j=0,room=-1,enterCoins=0,snap,exitTick=0,stuck=0;
 const trace=[];
 for(;t<2300&&g.state==='playing'&&!p.isDead;t++){
  keys.clear();const d=target-p.x-p.width/2,f=p.y+p.height-(ground-6)*32;
  if(Math.abs(d)<54&&Math.abs(f)<1.5&&p.onGround){exitTick=t;draw();snap=r.ctx.canvas.toDataURL('image/jpeg',.92).split(',')[1];break}
  if(d>(i===10?340:176)&&stuck===0){
    keys.set('ArrowRight',true);keys.set('Shift',true);
    if(plan[j]&&p.onGround&&t-prev>6&&hold<=0){
      if(delay++>=plan[j][0]){hold=plan[j][1];prev=t;j++;delay=0}
    }
    if(hold-->0)keys.set('ArrowUp',true);
    if(t%12===0)keys.set('f',true);
  }else{
    if(t%12===0)trace.push([t,Math.round(d),Math.round(f),p.onGround?1:0,g.warpCooldown]);
    const dx=d-p.velX*(p.onGround?2:6);
    if(Math.abs(dx)>5)keys.set(dx>0?'ArrowRight':'ArrowLeft',true);
    if(i===10&&f>6&&p.velY>=0&&hold<-2){hold=6;prev=t}
    else if(p.onGround&&f>3&&hold<-2&&t-prev>16){hold=15;prev=t}
    if(hold-->0)keys.set('ArrowUp',true);
    if(t%12===0)keys.set('f',true);
    if(++stuck>360){draw();snap=r.ctx.canvas.toDataURL('image/jpeg',.92).split(',')[1];break;}
  }
  g.testStep(1);
 }
 Math.random=save;
 return {name:g.level.theme,col:Math.round(p.x/32),room,exitTick,coins:g.coinsThisLevel-enterCoins,trace:exitTick?[]:trace.slice(-6),snap}
 },{i,plan:plans[i]});
 const {snap,...info}=result;console.log(JSON.stringify(info));
 assert.ok(info.exitTick>0,info.name);
 if(snap&&out)fs.writeFileSync(out+'/high10-'+i+'.jpg',Buffer.from(snap,'base64'));
}
// Repeat the perimeter test independently of the route, including the
// narrow landing beyond the exit pipe. Only the starting pose is staged.
const count=await page.evaluate(()=>{
 const g=window.__game,keys=g.input.keys;
 let cases=0;
 for(let i=0;i<20;i++){
   g.startLevelByIndex(i);
   if(!g.level.warpPipes?.length)continue;
   for(const hero of ['lea','fiona','vio','stephan'])for(const big of [false,true]){
     keys.clear();g.input.resetTouchState();g.setCharacter(hero);g.startLevelByIndex(i);g.testStep(16);
     const p=g.player, {from}=g.level.warpPipes[0];
     if(big)p.powerUp();
     p.x=(from.col+1)*32-p.width/2;p.y=from.row*32-p.height;p.onGround=true;
     p.velX=p.velY=0;
     g.input.touchDown=true;g.testStep(1);g.input.touchDown=false;
     const fail=msg=>{throw Error([g.level.theme,hero,big,msg,p.x,p.y,p.width,p.height].join(' '))};
     if(!g.inBonusRoom)fail('entry');
     const {left,right,top,bottom}=g.bonusRoom;
     for(let row=top/32;row<bottom/32;row++)
       if(!g.physics.isSolid(left/32-1,row)||!g.physics.isSolid(right/32,row))fail('open wall');
     for(let col=left/32;col<right/32;col++)
       if(!g.physics.isSolid(col,top/32-1)||!g.physics.isSolid(col,bottom/32))fail('open ceiling/floor');
     for(let t=0;t<245;t++){
       g.input.touchLeft=t<70;g.input.touchRight=t>=70;g.input.stickRun=true;
       g.input.setJumpButton(t>=109&&t<126);
       g.input.setAction('touchDash',t===47||t===209);
       g.testStep(1);
       if(!g.inBonusRoom||p.isDead||p.x<left||p.x+p.width>right||p.y<top||p.y+p.height>bottom)fail('escaped');
       if(t===68&&p.x!==left)fail('left stop');
     }
     if(p.x+p.width!==right||p.velX!==0||p.isPoweredUp!==big)fail('right stop');
     g.input.resetTouchState();cases++;
   }
 }
 // World 14 has a three-tile vaulting box. Cross a face in one
 // tick from each side, without a chamber boundary to stop the player.
 for(const big of [false,true])for(const direction of [-1,1]){
   g.startLevelByIndex(13);
   const p=g.player;
   if(big)p.powerUp();
   const face=(direction===1?95:98)*32, stop=direction===1?face-p.width:face;
   p.x=stop-direction*41;p.y=13*32-p.height;p.velX=direction*75;p.velY=0;
   const hit=g.physics.moveEntity(p);
   if(p.x!==stop||p.velX!==0||hit.wallDir!==direction)throw Error('Vaulting box side collision');
 }
 return cases;
});
console.log('Wall checks passed',count);assert.equal(count,80);
assert.deepEqual(errors,[]);
}finally{await b.close()}
