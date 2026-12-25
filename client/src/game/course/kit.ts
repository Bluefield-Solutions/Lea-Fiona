import { EntityType as E, TileType as T, TILE_SIZE as U } from '../constants';
import type { LevelData } from '../level';
import type { Field, Journey } from '../journey';
import { Barrel, Bloom, Bumper, Convoy, Crumble, Dark, Flail, Flip, Ride, Stamp, Stream, Swap, Tide, Tube, Watcher, Wonder,
  type Cell, type Line, type Loop, type Skin, type WonderPlan } from './devices';

/** An act: its length in tiles and what stands in it. */
export type Act=[length:number,build:(k:Kit)=>void];
/** A point of a line of rails, see Kit.line. */
export type Stop=[x:number,h:number]|[x:number,h:number,how:'leap',arc:number]|['loop',number];
/** How far the rail lies below the floor of the car, in widths of the car. */
export const depth:Partial<Record<Skin,number>>={cart:.45,wagon:.4,cuddle:.37,log:.26,comet:.34,gondola:-.62};
type Liquid='water'|'lava'|'air';

/** Tools to furnish one act. x counts from its first column, h upwards from the floor. */
export class Kit {
  constructor(readonly l:LevelData,readonly j:Journey,readonly base:number,readonly g:number,readonly long:number,readonly index:number){}
  get r(){return this.j.rank;}
  /** A value for each hero, the easiest first. */
  by<V>(...v:[V,V,V,V]){return v[this.r];}
  px(x:number){return (this.base+x)*U;}
  py(h:number){return (this.g-h)*U;}
  tile(x:number,h:number,t:T){const row=this.l.tiles[this.g-h];if(row)row[this.base+x]=t;}
  shelf(x:number,h:number,w:number,t=T.WOOD_PLATFORM){for(let i=0;i<w;i++)this.tile(x+i,h,t);}
  /** A piece of rock, h is its lowest row. */
  block(x:number,h:number,w:number,high:number,hang=false){
    for(let i=0;i<high;i++)this.shelf(x,h+i,w,T.CLIFF);
    this.j.walls.push({c:this.base+x,r:this.g-h-high+1,w,h:high,hang});
  }
  pillar(x:number,h:number,w=2){this.block(x,1,w,h);}
  item(type:E,x:number,h:number,more={}){this.l.entities.push({type,x:this.px(x),y:this.py(h),...more});}
  coins(x:number,h:number,n:number,arc=0){
    for(let i=0;i<n;i++)this.item(E.COIN,x+i+.18,h+.8+arc*Math.sin(Math.PI*i/Math.max(1,n-1)));
  }
  /** Coins along a straight way. */
  trail(x0:number,h0:number,x1:number,h1:number,n:number){
    for(let i=0;i<n;i++){const u=(i+.5)/n;this.item(E.COIN,x0+(x1-x0)*u-.32,h0+(h1-h0)*u+.32);}
  }
  gem(x:number,h:number){this.j.gems.push({x:this.px(x+.5),y:this.py(h+1.25),taken:false});}
  secret(x:number,h:number){const list=this.l.specialCoins;if(list?.length===3)list[1]=(this.base+x)+','+(this.g-h-1);}
  field(kind:Field['kind'],x:number,w:number,h:number){this.j.fields.push({kind,x:this.px(x),width:w*U,y:this.py(h),height:h*U});
    if(kind==='float')for(let i=0;i<w;i++)for(let y=2;y<h;y+=3)this.step(x+i,y);}
  gap(x:number,w:number,liquid:Liquid='air'){
    const {l,g}=this;
    for(let i=0;i<w;i++)for(let y=g;y<l.height;y++)
      l.tiles[y][this.base+x+i]=liquid==='water'?(y===g?T.WATER_TOP:T.WATER):liquid==='lava'?(y===g?T.LAVA_TOP:T.LAVA):T.EMPTY;
  }
  /** Lowers the floor. */
  dig(x:number,w:number,deep:number){for(let i=0;i<w;i++)for(let d=0;d<deep;d++)this.l.tiles[this.g+d][this.base+x+i]=T.EMPTY;}
  ladder(x:number,h:number){for(let i=1;i<=h;i++){this.tile(x,i,T.ROPE);this.step(x,i);}}
  pad(x:number,h=0){this.item(E.SPRING_STONE,x,h);for(let i=1;i<=6;i++)this.step(x,h+i);}
  deck(x:number,h:number,vertical:boolean,amp=2,w=0){
    (this.l.movingPlatforms??=[]).push({centerCol:this.base+x,centerRow:this.g-h,widthTiles:w||(this.r<2?4:3),
      amplitudeTiles:amp,path:vertical?'vertical':'horizontal',speed:.8+this.r*.28});
  }
  hill(x:number,w:number,h:number,skew=.12){
    (this.l.terrainHills??=[]).push({startCol:this.base+x,endCol:this.base+x+w-1,peakTiles:h,baseRow:this.g,skew});
    this.shelf(x,0,w,T.GROUND);
  }
  rope(x:number,h=11,len=184){(this.l.swingRopes??=[]).push({col:this.base+x,row:this.g-h,len,phase:this.index+x*.37});for(let i=-4;i<=4;i++)this.step(Math.round(x)+i,4);}
  ring(x:number,h=11,len=166){(this.l.swingRings??=[]).push({col:this.base+x,row:this.g-h,len});for(let i=-2;i<=2;i++)this.step(Math.round(x)+i,4);}
  gift(x:number,h:number,kind:'shieldBlocks'|'magnetBlocks'|'clockBlocks'|'fireBlocks'|'superBlocks'|'starBlocks'|'heartBlocks'){
    this.tile(x,h,T.QUESTION_BLOCK);(this.l[kind]??=[]).push((this.base+x)+','+(this.g-h));
  }
  checkpoint(x:number,h=0){this.j.checkpoints.push({col:this.base+x,row:this.g-h});}
  /** Clear floor on which nobody may stand. */
  quiet(x:number,w:number){this.j.quiet.push([this.base+x,this.base+x+w]);}
  cells(list:[x:number,h:number,w:number,group:number][]):Cell[]{
    const out:Cell[]=[];
    for(const [x,h,w,g] of list)for(let i=0;i<w;i++){out.push({c:this.base+x+i,r:this.g-h,g,t:0});this.step(x+i,h);}
    return out;
  }
  /** A place to stand on that is no tile when the level begins. */
  step(x:number,h:number){this.j.steps.push([this.base+x,this.g-h]);}
  add<D extends Journey['devices'][number]>(d:D){this.j.devices.push(d);return d;}

  swap(list:[number,number,number,number][],mode:'beat'|'jump'|'pad',period=96,pads:[number,number][]=[]){
    return this.add(new Swap(this.cells(list),mode,period,pads.map(([x,h])=>({x:this.px(x),y:this.py(h),t:0}))));
  }
  bloom(x:number,h:number,list:[number,number,number][],skin:Bloom['skin'],pace=7,life=0,lamp=false){
    return this.add(new Bloom(this.px(x),this.py(h),this.cells(list.map(([a,b,w],i)=>[a,b,w,i])),skin,pace,life,lamp));
  }
  crumble(list:[number,number,number][],skin:Crumble['skin'],patience=this.by(46,36,27,20)){
    return this.add(new Crumble(this.cells(list.map(([a,b,w])=>[a,b,w,0])),skin,patience));
  }
  /** A chain of barrels. The last point is where the hero comes down. */
  barrels(way:[x:number,h:number,swing?:number][]){
    for(let i=0;i<way.length-1;i++){
      const [a,b]=[way[i],way[i+1]];
      const wild=(a[2]??0)*this.by(0,.6,1,1.25);
      this.add(new Barrel(this.px(a[0]),this.py(a[1]),this.px(b[0]),this.py(b[1]),wild,this.by(38,34,30,26)));
      this.trail(a[0],a[1],b[0],b[1],Math.max(2,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])*.55)));
      const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3);
      for(let q=0;q<=n;q++)this.step(Math.round(a[0]+(b[0]-a[0])*q/n),Math.round(a[1]+(b[1]-a[1])*q/n));
    }
  }
  ride(way:[number,number][],tiles:number,skin:Skin,pace=this.by(2.5,2.9,3.4,3.9),hop=0){
    this.j.rides.push(new Ride(way.map(([x,h])=>[this.px(x),this.py(h)] as [number,number]),tiles,skin,pace,hop*U));
    for(let i=1;i<way.length;i++){
      const [a,b]=[way[i-1],way[i]],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2);
      for(let q=0;q<=n;q++)for(let t=0;t<tiles;t++)this.step(Math.round(a[0]+(b[0]-a[0])*q/n)+t,Math.round(a[1]+(b[1]-a[1])*q/n));
    }
  }
  /** One line of rails: hills run softly, [x,h,'leap',arc] flies over broken rails, ['loop',radius] turns over. */
  line(stops:Stop[],tiles:number,skin:Skin):Line{
    const way:[number,number][]=[],bare=new Set<number>(),loops:Loop[]=[],tilt:number[]=[],deep=depth[skin]??.4,H=tiles*U*deep;
    let [x,h]=stops[0] as [number,number];
    const push=(a:number,b:number,lean=0)=>{way.push([this.px(a),this.py(b)]);tilt.push(lean);};
    push(x,h);
    for(const stop of stops.slice(1)){
      if(stop[0]==='loop'){
        const r=stop[1]*U,n=36,drift=2.2*U,cx=this.px(x)+tiles*U/2,cy=this.py(h)+H-r,from=way.length-1;
        for(let i=1;i<=n;i++){
          const f=i/n*Math.PI*2;
          way.push([cx+drift*i/n+(r-H)*Math.sin(f)-tiles*U/2,cy+(r-H)*Math.cos(f)]);tilt.push(-f);
        }
        loops.push({from,to:from+n,x:cx,y:cy,r,drift});
        // The next leg starts upright again.
        x+=drift/U;way.push([this.px(x),this.py(h)]);tilt.push(0);
        // A ring of coins round the middle, at the height of the head.
        for(let i=1;i<9;i++){const f=i/9*Math.PI*2;this.l.entities.push({type:E.COIN,x:cx+drift*i/9+(r-H-42)*Math.sin(f)-10,y:cy+(r-H-42)*Math.cos(f)-10});}
        continue;
      }
      const [to,high,how,arc=0]=stop as [number,number,'leap'?,number?],n=how?12:8;
      for(let i=1;i<=n;i++){
        const u=i/n,e=how?u:(1-Math.cos(Math.PI*u))/2;
        if(how)bare.add(way.length-1);
        push(x+(to-x)*u,h+(high-h)*e+(how?arc*4*u*(1-u):0));
      }
      [x,h]=[to,high];
    }
    return {way,bare,loops,tilt};
  }
  /** A ride on rails. With a second line, a lamp above the first one sets the points. */
  rails(stops:Stop[],tiles:number,skin:Skin,other?:{stops:Stop[];fork:number;lamp:[number,number]},drop=false){
    const lines=[this.line(stops,tiles,skin)];
    if(other)lines.push(this.line(other.stops,tiles,skin));
    const r=new Ride(lines[0].way,tiles,skin,this.by(2.7,3.1,3.6,4.1),0,16,lines);
    if(other){
      // Both lines share their beginning up to the points.
      const n=lines[0].way.findIndex(q=>q[0]>=this.px(other.fork));
      r.fork=r.lengths.slice(0,n).reduce((a,b)=>a+b,0);
      r.lamp={x:this.px(other.lamp[0]),y:this.py(other.lamp[1])};
    }
    if(drop)r.drop=this.by(84,64,50,40);
    this.j.rides.push(r);
    for(const q of lines)for(const [x,y] of q.way)for(let t=0;t<tiles;t++)this.step(Math.round(x/U)-this.base+t,this.g-Math.round(y/U));
    return r;
  }
  /** Coins over a stretch of rails, one jump high in the middle. */
  overRails(r:Ride,line:number,from:number,to:number,n:number,arc=0){
    const way=r.lines[line].way,w=r.width/2;
    for(let i=0;i<n;i++){
      const u=(i+.5)/n,x=this.px(from+(to-from)*u),k=Math.max(1,way.findIndex(q=>q[0]>=x)),[a,b]=[way[k-1],way[k]];
      const v=(x-a[0])/Math.max(1,b[0]-a[0]);
      this.l.entities.push({type:E.COIN,x:x+w-10,y:a[1]+(b[1]-a[1])*v-54-arc*U*Math.sin(u*Math.PI)});
    }
  }
  /** A tube through the given points, rounded off. Coins roll in it. */
  tube(points:[number,number][],coins=1){
    const q=points.map(([x,h])=>[this.px(x),this.py(h)] as [number,number]),way:[number,number][]=[];
    for(let i=0;i<q.length-1;i++){
      const a=q[i-1]??q[i],b=q[i],c=q[i+1],d=q[i+2]??c;
      for(let n=0;n<14;n++){
        const t=n/14,f=(k:0|1)=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t**3);
        way.push([f(0),f(1)]);
      }
    }
    way.push(q[q.length-1]);
    const t=this.add(new Tube(way)),n=Math.round(t.total/70*coins);
    for(let i=1;i<n;i++){const [x,y]=t.spot(t.total*i/n);this.l.entities.push({type:E.COIN,x:x-10,y:y-10});}
    for(const [x,y] of [way[0],way[way.length-1]])this.step(Math.round(x/U)-this.base,this.g-Math.round(y/U));
    return t;
  }
  /** n platforms that run from x to x+w and come round again. */
  convoy(x:number,w:number,h:number,n:number,tiles:number,skin:Skin,pace:number){
    for(let i=0;i<n;i++)this.j.rides.push(new Convoy(this.px(x)+i*w*U/n,this.py(h),tiles,skin,this.px(x),this.px(x+w),pace));
    for(let i=0;i<w;i++)this.step(x+i,h);
  }
  stream(x:number,w:number,from:number,to:number,push:number,period=0,skin:Stream['skin']='wind'){
    return this.add(new Stream(this.px(x),this.px(x+w),this.py(to),this.py(from),push,period,skin));
  }
  tide(x:number,w:number,low:number,high:number,period:number){return this.add(new Tide(this.px(x),this.px(x+w),this.py(low),this.py(high),period,'water'));}
  lava(x:number,w:number,high:number,pace:number,gate:[number,number,number][]=[]){
    const t=this.add(new Tide(this.px(x),this.px(x+w),this.py(-.55),this.py(high),0,'lava',pace));
    t.gate=gate.flatMap(([a,h,n])=>Array.from({length:n},(_,i)=>[this.base+a,this.g-h-i] as [number,number]));
    return t;
  }
  dark(x:number,w:number,depth=.86,tint?:string){return this.add(new Dark(this.px(x),this.px(x+w),depth,tint));}
  flip(x:number,w:number,ceiling:number){
    this.block(x,ceiling,w,2,true);
    for(let i=0;i<w;i++)this.step(x+i,Math.min(ceiling-1,4));
    return this.add(new Flip(this.px(x),this.px(x+w)+12,(this.g-Math.floor(ceiling/2))*U));
  }
  /** Over a gap the hub is no block: whoever jumped onto it out of a cart would sit there for good. */
  flail(x:number,h:number,len:number,arc=0,speed=this.by(.026,.034,.042,.05),phase=x){
    if(![T.EMPTY,T.WATER_TOP,T.LAVA_TOP].includes(this.l.tiles[this.g][this.base+x]))this.block(x,h,1,1);
    return this.add(new Flail(this.px(x+.5),this.py(h-.5),len*U,arc,arc?speed*1.35:speed,phase));
  }
  stamp(x:number,top:number,floor=0,phase=0){return this.add(new Stamp(this.px(x),this.py(top),this.py(floor),this.by(210,186,168,150),phase));}
  bumper(x:number,h:number,kick?:number){this.step(Math.round(x),Math.round(h));this.step(Math.round(x),Math.round(h)+3);
    return this.add(new Bumper(this.px(x),this.py(h),kick));}
  watcher(x:number,w:number,h:number){return this.add(new Watcher(this.px(x),this.px(x+w),this.py(h),this.by(170,150,128,108),this.by(56,66,74,82)));}
  wonder(x:number,h:number,end:number,plan:WonderPlan){
    this.quiet(x-3,end-x+3);
    return this.add(new Wonder(this.px(x),this.py(h),this.px(end),plan));
  }
}
