import { test, expect } from '@playwright/test';
import { HeroMotion, styles, strideDistance } from '../client/src/game/heroMotion';
import { legs, signature } from '../client/src/game/renderer/heroKinematics';
import { advanceEnemy, EnemyPose } from '../client/src/game/enemyMotion';
import { Entity } from '../client/src/game/entities/base';
import { EntityType } from '../client/src/game/constants';

test('walking and sprinting preserve leg lengths, knee direction and sole contact',()=>{
  const names=['lea','fiona','stephan','vio'] as const;
  for(const [row,name] of names.entries())for(const pace of [.18,.52,1]){
    const m=new HeroMotion().current;
    m.pace=pace;m.gait=1;
    const style=styles[name],period=strideDistance(style.period,pace);
    const len=row>=2?13.35:12.45;
    let previous=NaN,maxStep=0,maxReach=0,minClearance=100,maxError=0,minFlex=1;
    for(let i=0;i<=400;i++){
      m.cycle=i/400;
      const frame=legs(m,style,row>=2,0,signature(m,row,false,0,false));
      if(i)maxStep=Math.max(maxStep,Math.abs(frame.hip.y-previous));
      previous=frame.hip.y;
      for(const q of [frame.near,frame.far]){
        const ax=q.joint.x-q.root.x,ay=q.joint.y-q.root.y;
        const bx=q.tip.x-q.joint.x,by=q.tip.y-q.joint.y;
        minFlex=Math.min(minFlex,(ax*by-ay*bx)/(len*len));
        maxReach=Math.max(maxReach,q.tip.x);
        maxError=Math.max(maxError,Math.abs(Math.hypot(ax,ay)-len),Math.abs(Math.hypot(bx,by)-len));
        minClearance=Math.min(minClearance,-5.6-q.tip.y);
      }
      if(m.cycle*period<4)maxError=Math.max(maxError,Math.abs(frame.near.tip.x+m.cycle*period));
    }
    expect(maxError).toBeLessThan(.001);
    expect(minClearance).toBeGreaterThan(-.001);
    expect(minFlex).toBeGreaterThan(.1);
    expect(maxStep).toBeLessThan(.16);
    expect(maxReach).toBeLessThan(11);
  }
});

test('a split requires a real takeoff and each signature move finishes cleanly',()=>{
  const m=new HeroMotion().current;
  m.air=1;
  expect(signature(m,0,true,0,false).split).toBe(0);
  m.leap=1;m.vertical=-1;
  expect(signature(m,0,true,0,false).split).toBe(1);
  m.air=m.leap=0;
  expect(signature(m,0,true,.5,false).wheel).toBe(1);
  expect(signature(m,1,true,.5,false).hop).toBe(1);
  for(let row=0;row<4;row++){
    const pose=legs(m,styles.lea,row>=2,0,signature(m,row,true,.5,false));
    if(row===2)expect(pose.far.tip.x-pose.near.tip.x).toBeGreaterThan(16);
    if(row===3)expect(pose.near.tip.y).toBeLessThan(-12);
    expect(signature(m,row,true,1,true).action).toBe(0);
  }
});

test('enemy feet follow distance in either direction and pause at rest',()=>{
  const e=new Entity(50,0,32,28,EntityType.GOOMBA),m=new EnemyPose();
  e.onGround=true;
  const step=(dx:number)=>{
    const x=e.x;e.x+=dx;
    advanceEnemy(e,x);m.sample(e,0,false);
    return m.phase;
  };
  const initial=step(0),forward=step(2),still=step(0),back=step(-2);
  expect(forward).toBeGreaterThan(initial);
  expect(still).toBe(forward);
  expect(back-still).toBeCloseTo(forward-initial,8);
  m.sample(e,.5,false);
  expect(m.phase).toBeCloseTo((back+still)*.5,8);
});
