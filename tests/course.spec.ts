import { test, expect } from '@playwright/test';

// Every machine of the courses does its work and ends in a safe state.
test('barrels, rides, moving blocks, tides, gravity and wonders do their work',async({page})=>{
  test.setTimeout(80000);
  await page.goto('/');await page.waitForFunction(()=>!!(window as any).__game);
  const issues=await page.evaluate(()=>{
    const g=(window as any).__game,U=32,out:string[]=[];
    g.stop();g.setUiPaused(false);
    const keys=(...k:string[])=>{g.input.keys.clear();for(const a of k)g.input.keys.set(a,true);};
    const run=(n:number,...k:string[])=>{for(let i=0;i<n;i++){keys(...k);g.testStep(1);}};
    const seen=new Set<string>();
    for(let w=0;w<20;w++)for(const hero of ['fiona','stephan']){
      g.setCharacter(hero);g.startLevelByIndex(w);
      const p=g.player,l=g.level,j=l.journey,floor=l.groundRow*U,theme=l.theme+' '+hero+' ';
      const check=(ok:boolean,why:string)=>{if(!ok)out.push(theme+why);};
      // Nobody else takes part.
      const clear=()=>{g.entities=g.entities.filter((e:any)=>'way' in e||'pace' in e);p.invincibleTimer=0;p.lives=9;};
      const put=(x:number,y:number)=>{p.resetMovement();p.x=x-p.width/2;p.y=y-p.height;p.velX=p.velY=0;p.isDead=false;g.camera.snapTo(p.x,p.y);clear();};
      check(new Set(j.acts.map((a:any)=>a[1]-a[0])).size>1&&j.acts.length>=5,'acts');
      for(const d of j.devices){
        const kind='swing' in d&&'aim' in d?'barrel':'plan' in d?'wonder':'axis' in d?'flip':'stare' in d?'watcher':'patience' in d?'crumble':
          'mode' in d?'swap':'pace' in d&&'cells' in d?'bloom':'low' in d?'tide':'';
        if(!kind||seen.has(kind+w+hero)&&kind!=='barrel')continue;
        seen.add(kind+w+hero);
        if(kind==='barrel'){
          put(d.x,d.y+p.height/2);run(2);
          check(p.concealed&&!p.flight,'barrel catches');
          for(let i=0;i<260&&d.inside;i++)run(1);
          check(!d.inside,'barrel shoots');
          for(let i=0;i<d.ticks+3&&p.flight;i++)run(1);
          const miss=Math.hypot(p.x+p.width/2-d.tx,p.y+p.height/2-d.ty);
          check(p.concealed||miss<70,'barrel arrives '+Math.round(miss));
          p.concealed=false;p.flight=null;for(const q of j.devices)if('inside' in q)q.reset(g);
        }else if(kind==='wonder'){
          put(d.x,d.y+20);run(3);check(d.state==='on','wonder begins');
          put(d.x+300,floor);run(200,'ArrowRight');check(d.bits.length>0||d.caught>0,'wonder coins');
          put(d.end+40,floor);run(3);check(d.state==='over'&&!d.bits.length,'wonder ends');
        }else if(kind==='flip'){
          put(d.left+60,floor-90);run(90);
          check(p.gravityAxis===d.axis&&p.onGround&&p.y<d.axis,'stands on the ceiling');
          const y=p.y;run(12,'ArrowUp');check(p.y>y+20,'jumps down from the ceiling');
          put(d.right+90,floor);run(4);check(!p.gravityAxis&&!g.physics.mirror,'gravity comes back');
        }else if(kind==='watcher'){
          put(d.left+200,floor);d.clock=0;run(d.calm+30);const x=p.x;run(d.stare);check(!d.caught&&p.x===x,'stillness is safe');
          d.clock=d.calm+40;d.caught=0;run(40,'ArrowRight');check(d.caught>0&&!p.isDead,'moving is noticed');
        }else if(kind==='crumble'){
          const c=d.cells[1];put(c.c*U+16,c.r*U);run(d.patience+6);
          check(g.physics.getTile(c.c,c.r)===0,'gives way');put(d.left-60,floor);run(d.back+4);
          check(g.physics.isOneWay(c.c,c.r),'grows back');
        }else if(kind==='swap'){
          const n=(a:number)=>d.cells.filter((c:any)=>c.g===a&&g.physics.isOneWay(c.c,c.r)).length;
          const a=n(0),b=n(1);d.turn(g);check((a>0)!==(n(0)>0)&&(b>0)!==(n(1)>0),'blocks change');d.reset(g);
        }else if(kind==='bloom'){
          put(d.x,d.y+20);run(20+d.pace*Math.max(...d.cells.map((c:any)=>c.g)));
          check(d.cells.every((c:any)=>g.physics.isOneWay(c.c,c.r)),'steps grow');
        }else if(kind==='tide'&&d.once){
          put(d.left+100,d.low-60);run(120);check(d.y<d.low||d.going>0,'lava rises');d.reset(g);
          check(d.y===d.low&&d.gate.every(([c,r]:any)=>!g.physics.isSolid(c,r)),'lava falls back');
        }else if(kind==='tide'){
          const seen:number[]=[];put(d.left-80,floor);for(let i=0;i<d.period;i+=10){run(10);seen.push(d.y);}
          check(Math.max(...seen)-Math.min(...seen)>U*3,'tide moves');
        }
      }
      for(const r of j.rides)if('way' in r&&!r.hop){
        put(r.x+r.width*.5,r.y);let t=0;
        for(;t<1500&&!r.done&&!r.sinking;t++){run(1);if(p.isDead)break;p.invincibleTimer=99;}
        const end=r.way.at(-1);
        check(!p.isDead&&(r.done>0||r.sinking>0)&&Math.abs(p.x-end[0])<r.width+20,'ride carries to the end');
        r.home();
      }
      // The youngest never lose a life to a gap. Upside down nobody falls in.
      const over=j.devices.filter((d:any)=>'axis' in d);
      const gap=j.acts.flatMap((a:any)=>Array.from({length:a[1]-a[0]},(_,i)=>a[0]+i)).find((c:number)=>l.tiles[l.groundRow][c]===0&&l.tiles[l.groundRow+3]?.[c]===0&&!over.some((d:any)=>(c+1)*U>d.left&&c*U<d.right));
      if(gap){
        g.startLevelByIndex(w);clear();const q=g.player,lives=q.lives;
        q.x=(gap+.5)*U;q.y=floor+20;q.velY=4;g.safe.x=g.level.playerStart.x+60;g.safe.y=floor;g.entities=[];
        run(260);
        check(hero==='fiona'?q.lives===lives&&!q.isDead:q.isDead||q.lives<lives,'gap');
      }
    }
    return out;
  });
  expect(issues).toEqual([]);
});
