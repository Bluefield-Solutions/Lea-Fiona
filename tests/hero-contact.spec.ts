import { test, expect } from '@playwright/test';

test('resolve a single contact at corners, springs, walls and ramp seams', async ({page})=>{
  await page.goto('/');
  await page.waitForFunction(()=>!!(window as any).__game);
  const errors=await page.evaluate(()=>{
    const g=(window as any).__game;
    g.stop();
    g.startLevel(0);
    const p=g.player, world=g.physics;
    const issues:string[]=[];
    const check=(ok:boolean,name:string)=>{if(!ok)issues.push(name);};
    world.terrainHills=[];
    const clear=()=>{for(const r of world.tiles)r.fill(0);};
    const place=(center:number,feet:number,vx:number,vy:number,ground=false)=>{
      Object.assign(p,{x:center-p.width/2,y:feet-p.height,velX:vx,velY:vy,onGround:ground,dropThrough:false});
    };
    for(const powered of [false,true]){
      if(powered)p.powerUp();
      const half=p.width/2-p.footInset;
      clear();
      world.setTile(10,4,8);
      world.setTile(11,4,10);
      place(351,161+p.height,0,-46);
      const contact=world.moveEntity(p);
      check(contact.headCol===10 && contact.headRow===4 && p.y===160 && p.velY===0,'head seam');
      clear();
      world.setTile(10,4,1);
      place(320-half+2,161+p.height,0,-11);
      check(!world.moveEntity(p).hitCeiling && p.y===150,'slide past bare corner');
      world.setTile(10,4,8);
      place(320-half+2,161+p.height,0,-11);
      check(world.moveEntity(p).hitCeiling && p.y===160,'question corner');
      world.setTile(10,4,20);
      place(336,161+p.height,0,-11);
      check(!world.moveEntity(p).hitCeiling,'jump through');
      place(336,114,0,49);
      check(world.moveEntity(p).hitFloor && p.y+p.height===128,'one way');
      place(336,126,0,8);
      p.dropThrough=true;
      check(!world.moveEntity(p).hitFloor,'drop through');
      world.setTile(10,4,34);
      place(336,126,0,8);
      world.moveEntity(p);
      check(p.velY<0 && !p.onGround,'spring impulse');
      for(const dir of [-1,1]){
        clear();
        for(let r=1;r<10;r++)world.setTile(10,r,1);
        place(dir>0?316-p.width/2:356+p.width/2,185,dir*8,1.5);
        for(let i=0;i<6;i++){
          p.velX=dir*8;
          p.isWallSliding=true;
          p.applyGravity();
          const hit=world.moveEntity(p);
          check(hit.wallDir===dir && Math.abs(p.velY-1.5)<.001 && !p.onGround,'wall '+dir);
        }
        p.isWallSliding=false;
        clear();
        world.setTile(10,6,dir>0?39:38);
        const x=dir>0?320:352;
        for(let j=0;j<4;j++)world.setTile(10-dir*(1+j),6,1);
        for(let j=6;j<15;j++)world.setTile(j,7,1);
        place(x-dir*8,192,dir*4,1,true);
        for(let n=0;n<12;n++){
          p.velY=1;
          world.moveEntity(p);
          const target=192+Math.min(32,Math.max(0,(n+1)*4-8));
          check(p.onGround && Math.abs(p.y+p.height-target)<.01 && p.velX===dir*4,'downhill '+dir+' step '+n);
        }
        p.velX=-dir*4;
        for(let n=0;n<12;n++){
          p.velY=1;
          world.moveEntity(p);
          const target=192+Math.min(32,Math.max(0,40-(n+1)*4));
          check(p.onGround && Math.abs(p.y+p.height-target)<.01 && p.velX===-dir*4,'uphill '+dir+' step '+n);
        }
        clear();
        world.setTile(10,6,39);
        place(336,229,0,2);
        check(!world.moveEntity(p).hitFloor,'ramp underside');
      }
    }
    return issues;
  });
  expect(errors).toEqual([]);
});

test('solid objects distinguish top, bottom and side contacts and block standing up',async ({page})=>{
  await page.goto('/');
  await page.waitForFunction(()=>!!(window as any).__game);
  const hits=await page.evaluate(()=>{
    const g=(window as any).__game;
    g.stop();
    const actors=new Map();
    for(let i=0;i<20 && actors.size<3;i++){
      g.startLevel(i);
      for(const actor of g.entities)if(g.solidActor(actor))actors.set(actor.type,actor);
    }
    const p=g.player;
    for(const row of g.physics.tiles)row.fill(0);
    const results=[];
    for(const [type,e] of actors){
      Object.assign(e,{x:320,y:160,beforeFall:160});
      g.entities=[e];
      const bottom=e.y+e.height;
      Object.assign(p,{x:336-p.width/2,y:bottom-4,velY:-8,onGround:false});
      const head=g.contactActor(e,336,bottom+4+p.height);
      const stopped=head && p.y===bottom && p.velY===0 && !p.onGround;
      const blocked=!g.bodyFits(325,bottom-5,22,80);
      Object.assign(p,{y:165-p.height,velY:8});
      g.contactActor(e,336,157);
      const landed=p.y+p.height===160 && p.onGround && p.velY===0;
      const half=p.width/2-p.footInset;
      Object.assign(p,{x:320-half+2-p.width/2,y:164-p.height,velX:4,velY:0});
      g.contactActor(e,320-half-2,164);
      const side=Math.abs(p.x+p.width-p.footInset-e.x)<.001 && p.y===164-p.height;
      if(stopped && blocked && landed && side)results.push(type);
    }
    return results.sort();
  });
  expect(hits).toEqual(['crate','door','fire_barrier']);
});

test('both forms pass signs, leave shallow overlaps and respawn free of stale attachments',async ({page})=>{
  await page.goto('/');
  await page.waitForFunction(()=>!!(window as any).__game);
  const errors=await page.evaluate(()=>{
    const g=(window as any).__game;
    g.stop();
    const issues:string[]=[];
    for (const hero of ['fiona','lea','vio','stephan']) {
      g.selectedCharacter=hero;
      g.startLevel(0);
      const p=g.player,w=g.physics;
      g.entities=[];
      w.terrainHills=[];
      for(const row of w.tiles)row.fill(0);
      w.tiles[8].fill(1);
      const place=(center:number,vx:number,feet=256)=>{
        Object.assign(p,{x:center-p.width/2,y:feet-p.height,velX:vx,velY:1,onGround:true});
      };
      for (const powered of [false,true]) {
        if(powered)p.powerUp();
        const half=p.width/2-p.footInset;
        for(const dir of [-1,1]){
          w.setTile(10,7,33);
          place(336-60*dir,dir*6);
          for(let t=0;t<20;t++){
            p.velY=1;
            const result=w.moveEntity(p);
            if(result.hitWall || !p.onGround)issues.push(hero+' sign');
          }
          if(p.x+p.width/2!==336+60*dir)issues.push(hero+' sign travel');
          w.setTile(10,7,1);
          place(dir>0 ? 352+half-2 : 320-half+2,dir);
          const old=p.x;
          const result=w.moveEntity(p);
          if(result.hitWall || p.x!==old+dir || p.velX!==dir)issues.push(hero+' separation '+dir);
          w.setTile(10,7,0);
          place(336,dir,258);
          if(w.moveEntity(p).hitWall || p.y+p.height!==256)issues.push(hero+' floor seam');
        }
        Object.assign(p,{isVineSwinging:true,isClimbing:true,isSwinging:true,dropThrough:true,
          isWallSliding:true,grappleActive:true,dashTimer:7,wallContactDir:-1,jumpBufferTimer:5});
        g.riding={};
        if(powered)g.softRescue();else g.respawnPlayer();
        if(g.riding || p.isVineSwinging || p.isClimbing || p.isSwinging || p.dropThrough ||
           p.grappleActive || p.dashTimer || p.wallContactDir || p.jumpBufferTimer || p.isPoweredUp!==powered)
          issues.push(hero+' respawn');
      }
    }
    return issues;
  });
  expect(errors).toEqual([]);
});
