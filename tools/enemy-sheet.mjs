// Shows every enemy or every boss in its five states: rest, sign, attack, hit
// and defeat. The enemies act by themselves in the real game, nothing is posed.
//   node tools/enemy-sheet.mjs out.png [world,world|all] [hero] [--bosse]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const args=process.argv.slice(2),bosses=args.includes('--bosse');
const [out='enemies.png',which='all',hero='lea']=args.filter(a=>!a.startsWith('--'));
const worlds=which==='all'?[...Array(20).keys()]:which.split(',').map(n=>Number(n)-1);
const file=path.resolve(process.env.GAME_FILE??'dist-standalone/index.html');
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
const page=await browser.newPage({viewport:{width:1280,height:720}});
page.on('pageerror',e=>{console.error('PAGE',e.message);process.exitCode=1;});
await page.goto('file://'+file);
await page.waitForFunction(()=>window.__game);
await page.waitForTimeout(1500);
// The alien is loaded with its world.
if(worlds.includes(19)){await page.evaluate(()=>{const g=window.__game;g.stop();g.startLevelByIndex(19);const b=g.entities.find(e=>e.maxHp);g.player.x=b.x-200;g.camera.snapTo(b.x,b.y);g.testStep(2);g.render(0);});await page.waitForTimeout(500);}
const rows=await page.evaluate(async({worlds,hero,bosses})=>{
  const g=window.__game,rows=[];g.stop();
  const shoot=(e,note)=>{
    g.render(0);
    const src=g.renderer.ctx.canvas,k=src.width/g.camera.width,s=e.maxHp?250:112;
    const cv=document.createElement('canvas');cv.width=cv.height=220;
    const x=(e.x+e.width/2-g.camera.x-s/2)*k,y=(e.y+e.height-g.camera.y-s*.8)*k;
    cv.getContext('2d').drawImage(src,x,y,s*k,s*k,0,0,220,220);
    return {url:cv.toDataURL('image/webp',.92),note};
  };
  for(const w of worlds){
    g.setCharacter(hero);g.startLevelByIndex(w);g.testStep(2);
    const types=new Map();
    for(const e of g.entities)if('hitsTaken' in e && !!e.maxHp===bosses && !types.has(e.type+(e.habit??'')))types.set(e.type+(e.habit??''),e);
    for(const [,e] of types){
      if(e.type==='mouse')continue;
      const cells={};
      const p=g.player,floor=()=>{
        let r=Math.floor((e.y+e.height)/32);
        while(r<g.level.height-1&&!g.physics.isSolid(Math.floor(p.x/32),r))r++;
        return r*32;
      };
      const put=d=>{p.x=e.x+e.width/2-p.width/2+d;p.y=(e.maxHp?e.floor:Math.min(floor(),e.y+e.height+60))-p.height;p.velX=p.velY=0;p.invincibleTimer=999;p.isDead=false;
        // Ghosts only come when nobody looks.
        p.direction=(e.habit==='boo'||e.type==='big_boo')?(d<0?-1:1):(d<0?1:-1);};
      const all=g.entities;g.entities=[e];
      const dist=e.maxHp?210:({spider:60,wizard:200,ape:190,yeti:200}[e.type]??96);
      put(-dist);g.camera.snapTo(e.x,p.y);
      const run=(n,until)=>{for(let i=0;i<n;i++){
        put(e.type==='piranha'?-170:e.type==='bat'||e.type==='seagull'?e.direction*70:-dist);
        g.testStep(1);g.entities=g.entities.filter(o=>o===e);if(!e.alive)return false;
        if(until(e))return true;}return false;};
      const st=()=>e.isDead?'beaten':e.windupTimer>0||e.isLit?'ready':e.strike>0||e.act==='strike'?'strike':'rest';
      if(run(e.maxHp?260:40,e=>e.maxHp?e.act==='pace':st()==='rest'))cells.rest=shoot(e,e.habit??e.who?.name??'');
      const warn=run(900,()=>st()==='ready');
      if(warn){const n=e.windupTimer;run(Math.max(4,n*.62|0),()=>false);cells.ready=shoot(e,n+' Bilder');}
      if(run(500,()=>st()==='strike')){run(e.maxHp?24:12,()=>e.type==='bat'?false:st()!=='strike');cells.strike=shoot(e,e.move??e.habit??'');}
      if(e.maxHp){run(400,()=>e.act==='gap');run(8,()=>false);cells.gap=shoot(e,'Lücke '+e.clock);}
      if(e.stompable&&!e.armour){
        run(300,()=>!e.armour&&!e.ghost);
        if(e.hits>1||e.maxHp){e.stomp();}
        else e.stagger=16;
        run(3,()=>false);cells.hit=shoot(e,'');
      }
      run(80,()=>false);
      if(e.maxHp){while(!e.isDead){e.hitStun=0;e.stomp();}}else e.fall();
      run(e.deadFor*(e.maxHp?.5:.45)|0,()=>false);cells.beaten=shoot(e,'');
      run(e.deadFor*(e.maxHp?.38:.4)|0,()=>false);cells.away=shoot(e,'');
      g.entities=all.filter(o=>o!==e);
      rows.push({world:w+1,type:e.type,habit:e.habit??'',cells});
    }
  }
  return rows;
},{worlds,hero,bosses});
const cols=[['rest','Ruhe'],['ready','Ankündigung'],['strike','Angriff'],...bosses?[['gap','Lücke']]:[],['hit','Treffer'],['beaten','Niederlage'],['away','Abgang']];
const missing=rows.flatMap(r=>cols.filter(([k])=>!r.cells[k]).map(([,n])=>`Welt ${r.world} ${r.type}: ${n}`));
const html=`<style>body{margin:0;background:#20182c;color:#fff;font:600 13px system-ui;padding:12px;width:max-content}
 table{border-spacing:5px}td img{width:150px;border-radius:9px;display:block}td{text-align:center;color:#cbbfe0;font-size:11px}th{padding:2px}</style>
 <table><tr><th></th>${cols.map(c=>'<th>'+c[1]).join('')}</tr>${rows.map(r=>`<tr><th>Welt ${r.world}<br>${r.type}<br><small>${r.habit}</small></th>${cols.map(([k])=>`<td>${r.cells[k]?`<img src="${r.cells[k].url}">${r.cells[k].note}`:'–'}</td>`).join('')}</tr>`).join('')}</table>`;
const sheet=await browser.newPage({viewport:{width:1200,height:800},deviceScaleFactor:1.5});
await sheet.setContent(html);await sheet.waitForTimeout(300);
await (await sheet.$('table')).screenshot({path:out});
await browser.close();
console.log(rows.length+' Zeilen, '+out);
if(missing.length)console.log('Fehlt:\n  '+missing.join('\n  '));
