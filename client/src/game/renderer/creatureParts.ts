import type { EnemyPose } from '../enemyMotion';
import { drawFace, type Mood } from './creatureFaces';

type Ctx=CanvasRenderingContext2D;
type Joint='foot'|'wing'|'tail'|'fin'|'claw'|'jaw'|'ear'|'hand'|'coil';
type Cut=[Joint,number,number,number,number,string];
type Rect=[number,number,number,number];
const foot=(x:number,y:number,side:number,left:number,right:number):Cut=>
  ['foot',x,y,side,.24,'M'+left+' '+y+'H'+right+'V101H'+left+'Z'];
const pair=(a:number,b:number,y:number,split=50):Cut[]=>[
  foot(a,y,1,-1,split),foot(b,y,-1,split,101)
];
const paws=pair(32,70,80);
const claws:Cut[]=[
  ['claw',17,57,1,.22,'M0 0H44L35 35L20 58H0Z'],
  ['claw',82,55,-1,.22,'M56 0H101V60H81L64 36Z'],
];
const bat:Cut[]=[
  ['wing',26,44,1,.37,'M0 0H28L20 32L25 48L19 67H0Z'],
  ['wing',63,46,-1,.43,'M53 0H101V72H68L58 43Z']
];
const bird:Cut[]=[['wing',58,52,-1,.5,'M44 0H101V56L65 64L49 45Z']];
const tail:Cut[]=[['fin',74,54,1,.29,'M68 0H101V101H67L74 57Z']];
const dragon:Cut[]=[['wing',69,43,-1,.29,'M55 0H101V61L79 56L67 40Z'],...pair(34,66,85)];
const walker=pair(32,69,76);
const skitter:Cut[]=[foot(17,69,1,0,31),foot(42,72,-1,31,53),
  foot(65,71,1,53,75),foot(85,67,-1,75,101)];
const plant:Cut[]=[['jaw',53,46,-1,.18,'M0 41L44 46L57 43L60 57L48 69H0Z']];
const coil:Cut[]=[['coil',27,61,1,.12,'M0 0H101V47L65 54L41 49L28 63H0Z']];
const runner:Cut[]=[foot(28,70,1,0,46),foot(65,71,-1,46,101)];
const plans:Record<number,Cut[]>={
  2:[['tail',77,57,-1,.12,'M72 0H101V101H72Z']],3:coil,
  5:skitter,7:paws,8:paws,10:[['wing',65,38,-1,.53,'M39 0H101V28L75 41L51 31Z']],
  11:skitter,13:tail,14:[['fin',63,55,1,.17,'M40 43L72 39H101V101H51Z']],
  16:pair(31,74,73),17:pair(32,75,72),18:paws,19:bird,20:walker,21:paws,22:bat,
  23:pair(33,71,78),24:claws,25:bird,26:[['hand',71,31,-1,.38,'M50 0H101V47L68 38Z'],...paws],
  27:plant,28:paws,29:walker,30:runner,31:paws,32:paws,34:bird,35:bird,
  36:[['tail',59,48,1,.18,'M56 0H101V101H54L62 43Z']],
  38:runner,39:[['hand',35,49,1,.26,'M0 0H29L38 53L19 67H0Z'],...paws],
  41:[['wing',25,54,1,.18,'M0 17L21 29V75H0Z'],['wing',77,54,-1,.18,'M81 22L101 12V74H78Z']],
  42:skitter,43:[['hand',19,65,1,.38,'M0 32L23 43V91H0Z'],['hand',80,67,-1,.38,'M78 40H101V100H77Z']],
  44:walker,48:paws,50:paws,52:paws,54:paws,56:paws,58:paws,60:skitter,
  // World portraits 100–117, jungle portraits 120–124.
  100:[['ear',32,29,1,.15,'M0 0H42L34 20L19 35H0Z'],
    ['ear',67,24,-1,.19,'M56 0H101V34L73 29L57 17Z'],...paws],
  101:[['tail',70,66,-1,.24,'M61 0H101V69L77 74L65 58Z'],...paws],
  102:bat,103:walker,104:[['claw',20,54,1,.16,'M0 31H34L29 69H0Z'],
    ['claw',77,54,-1,.16,'M60 26H101V54L65 55Z'],...pair(36,66,84)],
  105:paws,106:walker,107:paws,108:[['tail',61,52,1,.22,'M55 0H101V101H48L63 59Z']],109:tail,
  110:walker,111:paws,112:runner,113:runner,114:skitter,115:dragon,
  116:[['tail',75,73,-1,.16,'M79 32H101V101H65L77 77Z'],...pair(37,63,82,49)],
  117:paws,120:pair(28,72,76),121:paws,123:bat,124:plant
};
type Layer={cut:Cut;canvas:HTMLCanvasElement};
type Rig={body:HTMLCanvasElement;layers:Layer[]};
const rigs=new Map<number,Rig>();
const size=160;

// Masks refer to the unmirrored portrait in percent. Keep a small cuff
// on each joint, so the two layers still overlap at full extension.
function assemble(source:HTMLImageElement,rect:Rect,plan:Cut[]):Rig{
  function canvas(){
    const cv=document.createElement('canvas');
    cv.width=cv.height=size;
    const c=cv.getContext('2d')!;
    c.scale(size/100,size/100);
    return c;
  }
  const body=canvas();
  body.drawImage(source,...rect,0,0,100,100);
  const layers:Layer[]=[];
  for(const cut of plan){
    const path=new Path2D(cut[5]);
    body.save();
    body.globalCompositeOperation='destination-out';
    body.fill(path);
    body.restore();
    // Extend into the socket. Only the covered interior is duplicated.
    const inset=canvas();
    inset.fill(path);
    inset.globalCompositeOperation='destination-over';
    inset.strokeStyle='#000';
    inset.lineWidth=7;
    inset.stroke(path);
    inset.globalCompositeOperation='source-in';
    inset.drawImage(source,...rect,0,0,100,100);
    layers.push({cut,canvas:inset.canvas});
  }
  return {body:body.canvas,layers};
}

// The lamp of the world catches the outline: one flat silhouette in its
// colour, a little wider than the figure and nudged towards the light.
const rims=new WeakMap<object,Map<string,HTMLCanvasElement>>();
function rimOf(key:object,name:string,color:string,w:number,paint:(c:Ctx)=>void){
  // About one unit wide on small and on large figures.
  const wide=Math.max(1.4,Math.min(rimPad-1,Math.round(size/w*2)/2));
  name+=wide;
  let set=rims.get(key);
  if(!set)rims.set(key,set=new Map());
  let cv=set.get(name+color);
  if(cv)return cv;
  if(set.size>40)set.clear();
  const flat=document.createElement('canvas');flat.width=flat.height=size;
  const f=flat.getContext('2d')!;f.save();f.scale(size/100,size/100);paint(f);f.restore();
  f.globalCompositeOperation='source-in';f.fillStyle=color;f.fillRect(0,0,size,size);
  cv=document.createElement('canvas');cv.width=cv.height=size+rimPad*2;
  const c=cv.getContext('2d')!;
  for(let i=0;i<12;i++){const a=i*Math.PI/6;c.globalAlpha=.55-.27*Math.sin(a);c.drawImage(flat,rimPad+Math.cos(a)*wide,rimPad+Math.sin(a)*wide);}
  set.set(name+color,cv);return cv;
}
const rimPad=8;
const lay=(c:Ctx,cv:HTMLCanvasElement,x:number,y:number,w:number,h:number)=>{
  const a=rimPad/size;
  c.drawImage(cv,x-w*a,y-h*a-.5,w*(1+2*a),h*(1+2*a));
};
export function paintParts(c:Ctx,id:number,source:HTMLImageElement,rect:Rect,w:number,h:number,m:EnemyPose,rim?:string,mood:Mood='calm',lid=0){
  const plan=plans[id];
  if(!m.active || !plan){
    if(rim)lay(c,rimOf(source,id+'/'+rect[0]+'/'+rect[1],rim,w,q=>q.drawImage(source,...rect,0,0,100,100)),-w/2,-h/2,w,h);
    c.drawImage(source,...rect,-w/2,-h/2,w,h);
    if(lid>.03||mood!=='calm'){c.save();c.translate(-w/2,-h/2);drawFace(c,id,w,h,lid,mood,m.time);c.restore();}
    return;
  }
  let rig=rigs.get(id);
  if(!rig){rig=assemble(source,rect,plan);rigs.set(id,rig);}
  c.save();
  c.translate(-w/2,-h/2);
  // First the light behind all parts, then the parts themselves.
  for(let pass=rim?0:1;pass<2;pass++){
  const part=(cv:HTMLCanvasElement,x:number,y:number)=>pass?c.drawImage(cv,x,y,w,h):
    lay(c,rimOf(cv,'',rim!,w,q=>q.drawImage(cv,0,0,100,100)),x,y,w,h);
  part(rig.body,0,0);
  for(const {cut,canvas} of rig.layers){
    const [kind,px,py,sign,amount]=cut;
    const x=px*w/100,y=py*h/100;
    let a=0,raise=0;
    switch(kind){
      case 'foot':
        a=m.step;
        raise=Math.max(0,sign*Math.cos(m.phase))*m.gait*h*.055;
        break;
      case 'wing':a=m.flap+.48*m.drive;break;
      case 'fin':a=Math.sin(m.time*.25)+m.sway;break;
      case 'claw':a=.64*Math.sin(m.phase*2+sign)+m.drive;break;
      case 'hand':a=Math.sin(m.time*.17)*.45+m.drive;break;
      case 'ear':a=.5*m.step+Math.sin(m.time*.24)*.39+m.sway*2.2;break;
      case 'tail':a=Math.sin(m.time*.14)+.46*m.step+m.sway*1.8;break;
      case 'jaw':a=.53+.48*Math.sin(m.time*.24);break;
      case 'coil':a=Math.sin(m.time*.12)+1.2*m.drive+m.sway;break;
    }
    c.save();c.translate(x,y-raise);c.rotate(a*amount*sign);
    part(canvas,-x,-y);c.restore();
  }
  if(pass)drawFace(c,id,w,h,lid,mood,m.time);
  }
  c.restore();
}
