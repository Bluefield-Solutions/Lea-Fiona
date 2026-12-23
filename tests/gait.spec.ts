import { test, expect } from '@playwright/test';
import { HeroMotion, styles, strideDistance } from '../client/src/game/heroMotion';
import { legs, signature } from '../client/src/game/renderer/heroKinematics';
import { bones, posture, skeleton } from '../client/src/game/renderer/heroPosture';
import { columns, facing, forms, quarter, turned, views } from '../client/src/game/renderer/heroTurn';
import { advanceEnemy, EnemyPose } from '../client/src/game/enemyMotion';
import type { Player } from '../client/src/game/entities/player';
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

// Lea is a gymnast. The special move is a handstand on the spot and a
// cartwheel on the run; she ends on her feet, facing the way she did before.
const gymnast=()=>({character:'lea',x:0,y:0,width:52,height:80,velX:0,velY:0,direction:1,onGround:true,slope:0,score:0,
  wallContactDir:0,ropeCenterX:0,invincibleTimer:0,superMoveTimer:0,dashTimer:0,flipSpin:0,footing:''}) as unknown as Player;
const deg=(a:{x:number;y:number},b:{x:number;y:number})=>Math.atan2(b.x-a.x,b.y-a.y)*180/Math.PI;

test('the running jump of the gymnast is a full split',()=>{
  const m=new HeroMotion().current;
  m.air=1;m.leap=1;m.vertical=0;m.loft=1;
  for(m.fist=0;m.fist<2;m.fist++){
    const p=posture(m,styles.lea,0,signature(m,0,false,0,false));
    const front=deg(p.near.root,m.fist?p.near.joint:p.near.tip), rear=deg(p.far.root,p.far.joint);
    expect(front-rear).toBeGreaterThan(172);
    expect(front-rear).toBeLessThan(200);
  }
  // Nobody else does the splits.
  m.fist=0;
  const q=posture(m,styles.fiona,0,signature(m,1,false,0,false));
  expect(deg(q.near.root,q.near.tip)-deg(q.far.root,q.far.joint)).toBeLessThan(140);
});

test('the special move is a handstand on the spot and a wheel on the run',()=>{
  for(const speed of [0,3,6.8]){
    const motion=new HeroMotion(), p=gymnast();
    let most=0,upside=0,jump=0,last=0,done=0;
    for(let t=0;t<150;t++){
      p.x+=speed;p.velX=speed;p.superMoveTimer=t>=20&&t<70?70-t:0;
      motion.advance(p,speed,false,0);
      const m=motion.current;
      const step=Math.abs(m.over-last);
      if(step<Math.PI)jump=Math.max(jump,step);
      last=m.over;most=Math.max(most,Math.abs(m.over));
      if(Math.abs(Math.abs(m.over)-Math.PI)<.2)upside++;
      if(m.over)done=t;
    }
    expect(most).toBeGreaterThan(3.1);
    expect(upside).toBeGreaterThan(speed?1:18);
    expect(jump).toBeLessThan(.36);
    expect(done).toBeLessThan(92);
    for(const k of ['over','gym','open'] as const)expect(Math.abs(motion.current[k])).toBeLessThan(.02);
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

const painted=[{style:styles.lea,toe:7.4},{style:styles.fiona,toe:7.4},{style:styles.stephan,toe:10.2},{style:styles.vio,toe:10.6}].map((p,row)=>({...p,row}));

// Same demands on the painted heroes: the planted shoe follows the ground,
// nothing sinks in, both feet leave the floor at a sprint and no joint jumps.
test('painted heroes run without sliding, sinking or snapping',()=>{
  for(const {row,style,toe} of painted)for(const pace of [.18,.52,1]){
    const m=new HeroMotion().current;
    m.pace=pace;m.gait=m.nearStep=m.farStep=1;
    const period=strideDistance(style.period,pace);
    let slide=0,sink=0,flight=0,jump=0,before:number[]=[];
    for(let i=0;i<=400;i++){
      m.cycle=i/400;
      const p=posture(m,style,0,signature(m,row,false,0,false),toe);
      if(m.cycle*period<4)slide=Math.max(slide,Math.abs(p.near.tip.x+m.cycle*period));
      const low=Math.max(p.near.tip.y,p.far.tip.y)+bones.sole;
      sink=Math.max(sink,low);
      flight=Math.max(flight,-low);
      const now=[p.hip.y,p.near.tip.x,p.near.tip.y,p.far.tip.x,p.far.tip.y,p.near.joint.x,p.near.joint.y];
      if(i)now.forEach((v,j)=>{jump=Math.max(jump,Math.abs(v-before[j]));});
      before=now;
    }
    expect(slide).toBeLessThan(.6);
    expect(sink).toBeLessThan(.05);
    if(pace===1)expect(flight).toBeGreaterThan(3);
    expect(jump).toBeLessThan(1.3);
  }
});

test('painted heroes blend continuously through a whole jump and into the landing',()=>{
  for(const {row,style,toe} of painted){
  const m=new HeroMotion().current;
  let before:number[]|undefined,worst=0;
  const steps=300;
  for(let i=0;i<=steps;i++){
    const t=i/steps, v=-11+22*t;
    m.air=Math.min(1,t*12);m.leap=t<.6?1:Math.max(0,1-(t-.6)*8);m.vertical=v;
    m.brace=Math.max(0,(t-.9)*10);
    const p=posture(m,style,0,signature(m,row,false,0,false),toe);
    const now=[p.tilt*20,p.near.tip.x,p.near.tip.y,p.far.tip.x,p.far.tip.y];
    if(before)now.forEach((v,j)=>{worst=Math.max(worst,Math.abs(v-before![j]));});
    before=now;
  }
  // Into the split the feet travel half as far again, at an even speed.
  expect(worst).toBeLessThan(row?1.4:2.1);
  }
});

// A course with a run, a jump with its trick, a landing, a turn, a crouch and
// a stop. Every change has to be a movement: a joint may speed up quickly, but
// it never jumps to another place from one frame to the next.
test('painted heroes change from one movement to the next without a jerk',()=>{
  const names=['lea','fiona','stephan','vio'] as const;
  for(const [row,name] of names.entries()){
    const motion=new HeroMotion(), style=styles[name];
    const p={character:name,x:0,y:0,width:52,height:80,velX:0,velY:0,direction:1,onGround:true,slope:0,score:0,
      wallContactDir:0,ropeCenterX:0,invincibleTimer:0,superMoveTimer:0,dashTimer:0,flipSpin:0,footing:'',
    } as unknown as Player & Record<string,number|boolean|string>;
    let track:number[][]=[],hip=0,hand=0,turns=0,fingers=0,grip:number[]=[];
    for(let t=0;t<330;t++){
      const right=t>10&&t<150, left=t>=150&&t<190;
      p.velX+=((right?6.4:left?-6.4:0)-p.velX)*.12;
      if(right||left)p.direction=right?1:-1;
      p.jumpedThisFrame=t===60;p.doubleJumpedThisFrame=t===78;
      if(t===60||t===78)p.velY=-11;
      p.isDucking=t>230&&t<260;
      const fall=p.velY;
      p.x+=p.velX;p.y=Math.min(0,p.y+p.velY);p.onGround=p.y===0&&p.velY>=0;
      p.velY=p.onGround?0:fall+.6;
      motion.advance(p,p.onGround?Math.abs(p.velX):0,false,0,p.onGround?0:-p.y);
      const m=motion.current;
      turns=Math.max(turns,Math.abs(m.flip),Math.abs(m.spin));
      const q=skeleton(m,style,signature(m,row,false,0,false),0,0,true,{toe:7.4,spine:22});
      // The same hand on the screen, whichever picture of the hero shows it.
      const view=views(quarter*facing(m.yaw)+m.spin)[0], w=turned(q,.5+.5*facing(m.yaw),view);
      const [one,two]=view.side*p.direction>0?[w.nearArm,w.farArm]:[w.farArm,w.nearArm];
      track=[...track.slice(-2),[w.hip,w.neck,one.tip,two.tip].flatMap(v=>[v.x*view.side*p.direction,v.y])];
      const open=[one.open,two.open];
      if(grip.length)open.forEach((v,j)=>{fingers=Math.max(fingers,Math.abs(v-grip[j]));});
      grip=open;
      if(track.length<3)continue;
      const jerk=(i:number)=>Math.hypot(...[i,i+1].map(k=>track[2][k]-2*track[1][k]+track[0][k]));
      hip=Math.max(hip,jerk(0),jerk(2));hand=Math.max(hand,jerk(4),jerk(6));
    }
    expect(turns).toBeGreaterThan(4);
    expect(hip).toBeLessThan(5.4);
    expect(hand).toBeLessThan(7);
    expect(fingers).toBeLessThan(.6);
    // Every turn has unwound: the hero stands straight and faces the way it looks.
    for(const k of ['yaw','spin','flip','tuck','twirl','salto','over'] as const)expect(Math.abs(motion.current[k])).toBeLessThan(.02);
  }
});

// Letting go of the button: the foot in the air is set down, the other one
// follows, and nothing stands still from one frame to the next.
test('painted heroes run out into the stand one foot after the other',()=>{
  for(const {style,row} of painted)for(let at=40;at<60;at+=3){
    const name=(['lea','fiona','stephan','vio'] as const)[row], motion=new HeroMotion();
    const p={character:name,x:0,y:0,width:52,height:80,velX:0,velY:0,direction:1,onGround:true,slope:0,score:0,
      wallContactDir:0,ropeCenterX:0,invincibleTimer:0,superMoveTimer:0,dashTimer:0,flipSpin:0,footing:'',
    } as unknown as Player;
    let track:number[][]=[], jolt=0, run=0;
    for(let t=0;t<at+40;t++){
      p.velX=t<at?Math.min(3.5,p.velX+.62):p.velX*.58;
      if(p.velX<.5&&t>=at)p.velX=0;
      p.x+=p.velX;
      motion.advance(p,p.velX,false,0,0);
      const m=motion.current, q=skeleton(m,style,signature(m,row,false,0,false),0,0,true,{toe:7.4,spine:22});
      track=[...track.slice(-2),[q.near.tip.x,q.near.tip.y,q.far.tip.x,q.far.tip.y]];
      if(t>20)for(const k of [0,2]){
        const now=Math.hypot(...[k,k+1].map(i=>track[2][i]-2*track[1][i]+track[0][i]));
        if(t<at)run=Math.max(run,now);else jolt=Math.max(jolt,now);
      }
      expect(Math.max(q.near.tip.y,q.far.tip.y)+bones.sole).toBeLessThan(.05);
    }
    // Stopping is never rougher than the hurried run itself.
    expect(jolt).toBeLessThan(Math.max(2,run));
    // At the end both shoes stand flat on the floor.
    for(const i of [1,3])expect(track[2][i]+bones.sole).toBeGreaterThan(-.35);
  }
});

// A turn leads through the front view. The body keeps its width, nothing
// changes sides at once, and at the end the hero looks exactly as painted.
test('painted heroes turn around their own axis instead of being squeezed',()=>{
  for(const {row,style,toe} of painted){
    const m=new HeroMotion().current;
    let before:number[]|undefined, narrow=99, step=0;
    for(let i=0;i<=200;i++){
      m.yaw=Math.PI*(1-i/200);
      const q=skeleton(m,style,signature(m,row,false,0,false),0,0,true,{toe,spine:22});
      const view=views(quarter*facing(m.yaw))[0], w=turned(q,.5+.5*facing(m.yaw),view);
      const [one,two]=view.side>0?[w.nearArm,w.farArm]:[w.farArm,w.nearArm];
      narrow=Math.min(narrow,Math.abs(one.root.x-two.root.x));
      const now=[one.root,one.tip,two.root,two.tip,w.neck].flatMap(v=>[v.x*view.side,v.y]);
      if(before)now.forEach((v,j)=>{step=Math.max(step,Math.abs(v-before![j]));});
      before=now;
      if(i<200)continue;
      for(const k of ['near','far','nearArm','farArm'] as const){
        expect(w[k].tip.x).toBeCloseTo(q[k].tip.x,3);expect(w[k].tip.y).toBeCloseTo(q[k].tip.y,3);
      }
    }
    expect(narrow).toBeGreaterThan(11);
    expect(step).toBeLessThan(.6);
  }
  // Ear, eyes and nose keep their order from the front to the profile.
  for(const {head} of Object.values(forms))for(let g=0;g<=1.45;g+=.05){
    const {to}=columns(head,60,g);
    for(let i=1;i<to.length;i++)expect(to[i]).toBeGreaterThan(to[i-1]);
  }
});

// Speed is the same for all four and stays as it is. What has to look hurried
// is the run itself: quick steps, high knees, both feet off the floor.
test('the heroes hurry: quick steps and high knees already at normal speed',()=>{
  for(const [row,name] of (['lea','fiona','stephan','vio'] as const).entries())for(const [speed,steps] of [[3.5,2.2],[6.8,2.9]]){
    const motion=new HeroMotion(), p={...gymnast(),character:name} as unknown as Player;
    let from=0,knee=-99,flight=0;
    for(let t=0;t<120;t++){
      p.x+=speed;p.velX=speed;motion.advance(p,speed,false,0,0);
      const m=motion.current;
      if(t===59)from=m.cycle;
      if(t<60)continue;
      const q=skeleton(m,styles[name],signature(m,row,false,0,false),0,0,true,{toe:7.4,spine:22});
      knee=Math.max(knee,(q.near.joint.x-q.near.root.x)/Math.hypot(q.near.joint.x-q.near.root.x,q.near.joint.y-q.near.root.y));
      flight=Math.max(flight,-(Math.max(q.near.tip.y,q.far.tip.y)+bones.sole));
    }
    expect(motion.current.cycle-from).toBeGreaterThan(steps);
    expect(knee).toBeGreaterThan(.95);
    expect(flight).toBeGreaterThan(3);
  }
});
