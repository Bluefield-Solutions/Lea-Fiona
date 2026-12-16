// Offline playthrough. Each pair specifies grounded wait and jump hold in ticks.
// No warps, injected pickups, altered stats or level edits. Repeatable enemy timing.
import fs from 'node:fs';
import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const plans=[
  [[41,17],[0,13],[5,20],[5,15],[1,21],[9,26],[12,26],[1,24],[8,13],[1,22],[8,23],[13,11],[7,20],[11,26],[1,11],[9,11],[13,26],[13,12],[15,14],[7,19],[5,18],[6,14],[5,10],[14,21],[14,11],[12,25]],
  [[41,18],[11,14],[0,15],[12,14],[9,21],[0,21],[11,25],[5,15],[11,13],[6,20],[10,13],[15,24],[1,18],[14,18],[7,22],[0,23],[5,11],[10,15],[14,20]],
  [[41,20],[6,15],[11,11],[3,12],[1,22],[8,15],[11,24],[8,23],[13,13],[4,24],[12,14],[8,16],[9,10],[11,12],[8,23],[2,20],[3,12],[2,10],[1,10],[3,12],[0,21],[1,24],[0,19],[1,17]],
  [[41,22],[1,15],[5,24],[10,11],[9,23],[15,10],[11,23],[12,14],[0,13],[0,16],[9,17],[13,14],[12,25],[7,14],[7,25],[6,19],[11,23],[0,25],[8,22],[2,10],[8,13],[1,26],[2,10],[1,25]],
  [[15,11],[4,15],[12,26],[11,12],[11,13],[12,21],[2,21],[8,20],[5,26],[5,21],[15,19],[0,20],[0,20],[7,19],[5,24],[8,11],[10,24],[1,15],[5,22],[13,15],[15,20]],
  [[15,11],[4,25],[7,16],[11,15],[8,25],[9,25],[13,16],[10,22],[3,12],[4,14],[9,12],[15,19],[3,17],[0,23],[11,23],[1,12],[15,13],[0,16],[0,25],[6,17],[13,22],[15,22]],
  [[15,11],[4,19],[2,10],[0,21],[9,10],[12,23],[1,10],[3,10],[11,11],[9,10],[2,17],[10,20],[4,11],[9,14],[3,21],[10,16],[1,18],[14,10],[8,23],[15,17],[8,16],[1,13]],
  [[25,11],[11,19],[9,14],[11,25],[5,22],[6,22],[3,20],[3,21],[9,26],[0,23],[9,17],[7,11],[1,11],[14,24],[12,16],[4,18],[1,21],[10,24],[12,20],[12,15],[7,24],[1,23],[14,18]],
  [[14,12],[8,18],[11,19],[12,21],[2,11],[3,20],[6,12],[7,11],[8,10],[5,15],[9,23],[0,18],[12,17],[12,11],[8,22],[3,18],[4,19],[3,23],[13,13],[0,12],[11,21],[11,12],[11,24],[1,15]],
  [[14,14],[3,19],[5,15],[3,19],[13,12],[7,20],[5,13],[15,13],[11,10],[10,26],[0,21],[9,16],[15,13],[8,26],[5,23],[4,22],[1,20],[0,21],[6,26],[10,24],[2,15],[11,17],[6,10],[8,24]],
  [[14,15],[14,20],[0,11],[10,18],[2,13],[2,23],[8,18],[5,18],[12,20],[0,21],[10,12],[3,18],[10,18],[0,24],[5,19],[7,17],[0,21]],
  [[14,17],[9,20],[11,23],[1,16],[10,14],[9,18],[0,10],[4,24],[3,26],[14,16],[11,11],[4,26],[14,25],[1,20],[5,25],[15,13],[13,26],[5,15],[14,14]],
  [[14,18],[4,21],[5,19],[8,15],[2,15],[0,13],[7,16],[13,17],[6,16],[11,16],[13,18],[14,25],[13,25],[14,12],[12,18],[10,26],[6,14],[10,13],[3,12],[4,15],[1,13],[2,26],[9,10],[11,20]],
  [[23,20],[15,21],[0,15],[15,14],[11,16],[8,24],[7,15],[0,25],[8,16],[15,14],[8,11],[0,22],[6,10],[9,17],[11,26],[4,18],[7,13],[8,22],[2,18],[6,11],[2,16],[9,13],[4,21],[9,10]],
  [[14,21],[9,22],[11,10],[11,24],[4,15],[7,17],[0,26],[12,11],[10,19],[10,26],[10,24],[12,11],[10,24],[3,15],[14,12],[2,26],[6,10],[5,15],[6,17],[5,18],[2,10],[11,18]],
  [[23,23],[4,23],[5,23],[13,11],[11,18],[6,14],[6,14],[8,24],[13,16],[9,10],[14,13],[14,12],[3,14],[11,17],[3,15],[6,17],[4,11],[13,26],[13,20],[15,23],[8,23],[13,24],[8,21],[3,12],[13,25],[11,10],[12,15]],
  [[23,25],[15,23],[0,19],[4,26],[3,19],[13,25],[6,13],[11,15],[15,17],[14,25],[9,23],[9,13],[5,21],[4,14],[0,25],[0,19],[4,21],[3,25],[10,17]],
  [[31,21],[4,26],[1,11],[8,26],[14,10],[2,19],[8,23],[12,22],[1,11],[3,25],[6,10],[14,18],[0,14],[15,20],[7,19],[2,11],[0,10],[13,19],[8,10],[7,20],[6,21]],
  [[41,11],[5,25],[5,10],[1,23],[3,21],[12,15],[5,11],[3,13],[4,17],[0,22],[6,11],[10,13],[8,18],[0,11],[0,14],[7,14],[6,10],[10,23],[9,18],[1,11],[7,16],[10,11],[5,14],[1,22],[2,14],[11,25],[8,26]],
  [[59,22],[11,13],[15,15],[12,19],[10,17],[9,17],[5,14],[6,10],[13,24],[0,13],[6,25],[14,26],[4,16],[14,18],[10,15]]
];
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
const out=process.env.WORLD_CAPTURES;
if(out)fs.mkdirSync(out,{recursive:true});
try{
 const mobile=process.env.MOBILE_QA==='1';
 const page=await browser.newPage(mobile
   ? {viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:3}
   : {viewport:{width:864,height:456}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(process.argv[2]||'dist-standalone/index.html').href);
 await page.waitForFunction(()=>window.__game);
 await page.evaluate(()=>window.__game.stop());
 const results=[];
 // Optional character regression pass. Inject only the initial pickup, then
 // follow a recorded input route. Timers, damage and upgrades run normally.
 const matrix=process.env.HERO_QA==='1';
 const routes=matrix?JSON.parse(fs.readFileSync(new URL('./hero-routes.json',import.meta.url),'utf8')):{};
 const heroes=['stephan','fiona','lea','vio'];
 for(const form of matrix?['normal','gross','stern','grossStern','feuer','umhang']:['normal'])
 for(const selected of matrix?heroes:[null])
 for(let i=0;i<plans.length;i++){
   const result=await page.evaluate(async({i,plan,capture,who,form,matrix,mobile})=>{
     const g=window.__game,keys=g.input.keys;
     const random=Math.random;
     let state=456+i;
     Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
     if(mobile)g.input.resetTouchState();
     keys.clear();g.setCharacter(who);
     g.startLevelByIndex(i);g.testStep(16);
     const p=g.player,r=g.renderer;
     const draw=()=>{const saved=state;g.render();state=saved};
     if(form==='feuer')p.applyFire();
     if(form==='umhang')p.applyCape();
     if(form.startsWith('gross'))p.powerUp();
     if(form.toLowerCase().includes('stern'))p.applyStar();
     if(p.character!==who||p.isPoweredUp!==['feuer','umhang','gross','grossStern'].includes(form)||
        !!p.starTimer!==form.toLowerCase().includes('stern'))throw Error('wrong start '+who+' '+form);
     if(!matrix){draw();await new Promise(r=>setTimeout(r,160))}
     else draw();
     const frames=[];
     const snap=()=>frames.push(r.ctx.canvas.toDataURL('image/jpeg',.88).split(',')[1]);
     let maxY=0, drop=0,hold=0,delay=0,prev=-10,t=0,j=0;
     for(;t<3200&&g.state==='playing'&&!p.isDead;t++){
       keys.clear();keys.set('ArrowRight',true);keys.set('Shift',true);
       if(plan[j]&&p.onGround&&t-prev>6&&hold<=0){
         if(delay++>=plan[j][0]){hold=plan[j][1];prev=t;j++;delay=0}
       }
       if(hold-->0)keys.set('ArrowUp',true);
       if(i===13&&(p.isVineSwinging||p.isSwinging)){
          keys.delete('ArrowUp');
          if((p.vineVX>1.3&&p.vineTimer>5)||(p.isSwinging&&p.swingTimer%8===6))keys.set('ArrowUp',true);
       }
       if(i===15||i===16||i===19){
         let b=g.entities.find(e=>e.maxHp===3&&!e.isDead&&e.alive);
         if(b&&p.x/32>(i===15?268:i===19?137:139)){
           let delta=b.x+b.width/2-p.x-p.width/2+6*b.velX-4*p.velX;
           keys.clear();
           if(Math.abs(delta)>5)keys.set(delta>0?'ArrowRight':'ArrowLeft',true);
           if(Math.abs(delta)>80)keys.set('Shift',true);
           if(p.onGround||p.velY<0)keys.set('ArrowUp',true);
           if(p.velY>2&&p.y+p.height>b.y+8&&t%8===0)keys.set('ArrowUp',true);
           if(t%12===0)keys.set('q',true);
         }
       }
       if(t%12===0)keys.set('f',true);
       const oldX=p.x;
       // Replay the same route through the touch flags. Real pointer events
       // and menu interactions are covered separately in mobile-quality.mjs.
       if(mobile){
         const input=g.input;
         input.touchLeft=keys.has('ArrowLeft');
         input.touchRight=keys.has('ArrowRight');
         input.stickRun=keys.has('Shift');
         input.setJumpButton(keys.has('ArrowUp'));
         input.setAction('touchFire',keys.has('f'));
         input.setAction('touchSuper',keys.has('q'));
         keys.clear();
       }
       g.testStep(1);
       const height=p.isDucking?(p.isPoweredUp?63:60):(p.isPoweredUp?94:80);
       if(p.height!==height||p.width!==(p.isPoweredUp?61:52)||p.x<oldX-64)
         throw Error([i,who,form,t,'shape or rescue',p.x,p.height]);

       maxY=Math.max(maxY,p.y+p.height); if(p.y>32*((g.level.groundRow??g.level.height-2)+3))drop++;if(!Number.isFinite(p.x+p.y+g.camera.x+g.camera.y))throw Error('invalid movement');
       if(t%12===0&&!matrix){
         draw();
         if(capture&&p.x/g.level.flagPosition.x>[.09,.33,.61,.89][frames.length])snap();
       }
     }
     if(!matrix)draw();if(capture)snap();
     Math.random=random;
     return {who,form,maxY,drop,level:i+1,theme:g.level.theme,t,state:g.state,dead:p.isDead,col:Math.round(p.x/32),coins:g.coinsThisLevel,frames};
   },{i,plan:routes[form+i]??plans[i],capture:!!out&&!matrix,who:selected??heroes[i%4],form,matrix,mobile});
   const {frames,...info}=result;
   if(out)frames.forEach((f,j)=>fs.writeFileSync(out+'/'+(i+1)+'-'+j+'.jpg',Buffer.from(f,'base64')));
   results.push(info);if(matrix)console.log(JSON.stringify(info));else console.log(i+1,info.theme,info.state,info.col,info.t,Math.round(info.maxY),info.drop,info.dead?'dead':'');
 }
 assert.deepEqual(errors,[]);
 assert.deepEqual(results.filter(r=>r.state!=='level_complete'||r.drop>0),[]);
}finally{await browser.close()}
