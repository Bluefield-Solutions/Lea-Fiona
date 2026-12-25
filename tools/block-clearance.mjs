// Isolated collision comparison on the ground route. Use WORLD_CAPTURES to save views.
import fs from 'node:fs'; import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
try{
const page=await b.newPage({viewport:{width:900,height:480}});
page.on('pageerror',e=>console.log(e.message));
await page.goto(pathToFileURL(process.argv[2]||"dist-standalone/index.html").href);
await page.waitForFunction(()=>window.__game);
await page.evaluate(()=>window.__game.stop());
const data=await page.evaluate(async()=>{
const g=window.__game,keys=g.input.keys,shots=[],stats=[],blocked=[],issues=[];
let count=0,runs=0;
function start(i){keys.clear();g.setCharacter(['stephan','fiona','lea','vio'][i%4]);g.startLevelByIndex(i);g.testStep(16);return g.player}
async function shot(name){
 g.render();await new Promise(r=>setTimeout(r,140));g.render();shots.push([name,g.renderer.ctx.canvas.toDataURL('image/jpeg',.94).split(',')[1]]);
}
function floor(x) {
 const l=g.level;let y=(l.groundRow??l.height-2)*32;
 for(const a of l.terrainHills??[])if(x>=a.startCol*32 && x<=(a.endCol+1)*32){
 const u=(x/32-a.startCol)/(a.endCol+1-a.startCol),m=.5+Math.min(.45,Math.max(-.45,a.skew??0))/2;
 y=Math.min(y,(a.baseRow-a.peakTiles*.5*(1-Math.cos(Math.PI*(u<m?u/m:(1-u)/(1-m)))))*32)
 }
 return y;
}
function place(p,x,feet=floor(x)){Object.assign(p,{x:x-p.width/2,y:feet-p.height,onGround:true,velX:0,velY:0});g.camera.snapTo(x,p.y+p.height/2)}
for(let i=0;i<20;i++){
 const p=start(i),l=g.level,ph=g.physics;
 if(g.devBlockWarnings.length)issues.push([l.theme,g.devBlockWarnings]);
 for(let row=1;row<l.height;row++)for(let col=0;col<l.width;col++){
   if(l.tiles[row][col]!==8)continue;
   count++;
   for(let size of [p.normalHeight,p.poweredHeight])for(let dir of [1,-1])for(let used of [false,true]){
    p.isPoweredUp=size===p.poweredHeight;p.width=p.isPoweredUp?p.poweredWidth:p.normalWidth;p.height=size;
    const cx=col*32+16;
    runs++;
    // Compare the same motion with and without the selected block.
    // Nearby springs, pipes and pits affect both runs equally.
    function traverse(tile){
    const hero=Object.assign(Object.create(Object.getPrototypeOf(p)),p);
    place(hero,cx-dir*32);
    ph.setTile(col,row,tile);
    const trace=[];
    for(let n=0;n<16;n++){
      hero.velX=4*dir;hero.velY=.68;
      const res=ph.moveEntity(hero);
      trace.push([hero.x,hero.y,res.hitWall,res.hitCeiling]);
    }
    return JSON.stringify(trace);
    }
    if(traverse(used?9:8)!==traverse(0))blocked.push([l.theme,col,row,dir,size,used]);
    ph.setTile(col,row,8);
   }
 }
}
let p=start(5);
place(p,124*32);await shot('pocket');place(p,52*32);await shot('beach');
place(p,57*32);await shot('bank');
const sea=p.y+p.height;
// The last basin of the coast, close to its right bank.
const water=g.level.tiles[g.level.groundRow],bank=water.lastIndexOf(17)+1;place(p,(bank-1.6)*32,sea+1);g.testStep(32);stats.push(['pool',p.inPool,Math.round(p.y+p.height-sea)]);
keys.set('ArrowDown',true);g.testStep(9);stats.push(['dip',p.inPool,Math.round(p.y+p.height-sea)]);
keys.clear();g.testStep(10);await shot('swim');
keys.set('ArrowRight',true);g.testStep(55);stats.push(['exit',p.inPool,p.isDead,p.x/32]);
p=start(19);const boss=g.entities.find(e=>e.type==='boss');place(p,boss.x-124);g.testStep(5);await shot('boss');
p=start(6);place(p,9*32);await shot('kangaroo');
return {shots,stats,count,runs,issues,blocked};
});
const {shots,blocked,...info}=data;
const out=process.env.WORLD_CAPTURES;
if(out){
 fs.mkdirSync(out,{recursive:true});
 for(const [k,v] of shots)fs.writeFileSync(out+'/'+k+'10.jpg',Buffer.from(v,'base64'));
}
console.log(info,blocked.length,blocked.slice(0,10));
assert.ok(info.runs===8*info.count&&info.count>0);
assert.deepEqual(blocked,[]);assert.deepEqual(info.issues,[]);assert.ok(info.stats[0][1]&&info.stats[1][2]>info.stats[0][2]&&!info.stats[2][1]&&!info.stats[2][2]);
}finally{await b.close()}
