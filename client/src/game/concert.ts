// Concerts: levels in which the way is the song. The hero runs by herself at
// the speed of the band, every obstacle lies on a beat and every coin plays a
// note of the tune. Whoever misses coins hears the gaps, nobody loses a life.
import type { GameEngine } from './engine';
import type { LevelData } from './level';
import { TILE_SIZE as U, TileType as T, type ThemeName } from './constants';
import { SONGS, type SongName } from './music/score';
import { getConcert, getSettings, recordConcert } from './storage';
import { audio } from './audio';
import { funkel, helperCatch, together } from './helper';
import { bonus } from './satchel';

export interface ConcertPlan{
  name:string;theme:ThemeName;song:SongName;
  /** Opens when this world (counted from 0) is done. */ after:number;
  /** Five dances of eight bars, one sign per eighth note:
   *  . floor   j short jump (lands two signs later)   J long jump (three)
   *  o drum that throws on   x grumbler to jump on
   *  below a jump: _ pit   ^ thing to jump over   - floor              */
  dance:string[];
  /** Height of the floor in tiles, one digit per bar. */
  floor:string[];
}
export const CONCERTS:ConcertPlan[]=[
  {name:'Trommelfest im Dschungel',theme:'jungle',song:'concert1',after:3,dance:[
    '........|....j-..|........|..j_..j_|......j_|..j_..j-|....j^..|........',
    '......j^|..j_..j_|....j_j_|..J__...|......j-|x-..j-x-|..j_o_o_|........',
    '..j_o_o_|o_o_....|..j^..j^|..J__.j_|..j_o_o_|o_o_o_..|..j-x-x-|..j_....',
    '..j_..j_|o_o_..j_|..J__.j_|..j_o_..|..j-x-..|..j^..J_|_.j_..j_|o___....',
    '..j_o___|o___..j_|..j_..j-|x-x-..j_|..j_o_o_|o_o___o_|__..j_..|........'],
   floor:['00000110','00001100','00001100','00110000','00110000']},
  {name:'Strandparade',theme:'beach',song:'concert2',after:8,dance:[
    '......j_|..j_..j-|....j^..|..j_j_..|....J__.|..j_..j_|..j^..j-|x-......',
    '..j_..j_|..j_o_o_|..J__.j_|..j_j_j_|..j-x-x-|..j_o___|..j_..j^|..J__...',
    '..j_o___|o___o___|o_o_o_o_|........|..j_o___|o_o_o___|..j^..j^|..j_j_..',
    '..J__J__|..j_o_..|..j-x-..|j_j_j_..|..j_o_o_|..J__.j_|..j_..j_|o_o_....',
    '..j_o_o_|o___..j^|..J__J__|..j_o___|..j-x-x-|x-..j_j_|..j_o_o_|o___....'],
   floor:['00001100','00110011','00000110','00110000','00110000']},
  {name:'Geisterball im Schloss',theme:'castle',song:'concert3',after:13,dance:[
    '....j_|..j-..|....j^|..J__.|....j_|..j_..|..j_j_|......',
    '..j_o_|o_..j_|..j^..|..j_j_|..j-x-|..J__.|..j_o_|o_....',
    '..j_o_|o_o_o_|....J_|_.j_..|..j_o_|o___o_|..j^j_|......',
    '..j_j_|..j-x-|x-..j_|o_o_..|..J__.|..j_o_|..j^..|..j_j_',
    '..j_o_|o_o_..|..J__J|__j_..|..j-x-|x-x-..|..j_o_|o___..'],
   floor:['00001100','00110000','00001100','00110000','00110000']},
  {name:'Sternenrock',theme:'space',song:'concert4',after:18,dance:[
    '..j_..j_|..J__.j^|..j_j_..|..j-x-..|..j_..j_|o_o_....|..J__J__|..j_....',
    '..j_o_o_|o___..j^|..J__.j_|..j_j_j_|..j-x-x-|x-..j_..|..j^j_..|..J__...',
    '..j_o___|o___o___|o___o_o_|o_o_....|..j_o___|o_o_o___|..j_o_o_|o___....',
    '..J__J__|J__J__..|..j-x-x-|x-x-..j_|..j_o_o_|..j^j^..|..J__.j_|..j_j_..',
    '..j_j_j_|j_j_..j^|..j_o_o_|o_o_o___|..J__J__|..j-x-x-|..j_o___|o_o_....'],
   floor:['00001100','00110000','00000011','00110000','00110000']},
];
export const lead=6, perBeat=4*U, home=40*U, ground=10;
/** Speed of the band for each grade. */
export const pace=[.84,.92,1,1.06];
const snapOn=[.55,.42,.24,.16], lenient=[.18,.16,.13,.1], reach=[52,50,46,42];

export type Thing={kind:'drum'|'foe'|'block';cell:number;x:number;y:number;hit:number;hue:number};
export type Note={beat:number;x:number;y:number;step:number;got:number;lost:boolean};
type Leap={cell:number;to:number;long:boolean};
export type Beat={what:'jump'|'land'|'drum'|'stomp'|'bump'|'note'|'fall'|'back'|'tick'|'perfect'|'end'|'missed';x:number;y:number;n?:number};

const hop=(d:number)=>84*d**.6;

/** The show itself. It knows nothing of pictures and sound, so it can also be
 *  rehearsed without them: that is how the coins get their places. */
export class Show{
  readonly song;readonly cells:string;readonly per:number;readonly end:number;
  /** Row of the floor for every tile of the way, -1 above a pit. */ rows:number[]=[];
  things:Thing[]=[];notes:Note[]=[];leaps:Leap[]=[];
  b=-lead;y=0;v=0;g=0;air=false;
  mode:'wait'|'run'|'rewind'|'bubble'|'end'='wait';
  pressed=-9;gone=-9;dazed=-9;falls=0;perfects=0;streak=0;
  private raw=false;/** Ran over an edge without a jump. */private slipped=false;private used=new Set<number>();private back=0;private from=0;private t=0;
  /** The hero that never errs. */ auto=false;/** Beats by which it is late, for tests. */ late=()=>0;
  private due:number|null=null;private dueAt=0;private keep=0;
  constructor(readonly plan:ConcertPlan,readonly rank:number,notes=true){
    this.song=SONGS[plan.song];this.per=this.song.bar;
    this.cells=plan.dance.map(d=>d.split('|').join('')).join('')+'.'.repeat(16);
    this.end=5*8*this.per/2;
    this.build();
    this.y=this.floorAt(this.x)!;
    if(notes)this.score();
  }
  get x(){return home+this.b*perBeat;}
  xOf(beat:number){return home+beat*perBeat;}
  private next(c:number){for(let i=c+1;;i++)if(!'_-^'.includes(this.cells[i]??'.'))return i;}
  private levels:number[]=[];
  private build(){
    const s=this.cells,rises=this.plan.floor.join('');let now=0,free=true;
    for(let c=0;c<s.length;c++){
      // The floor changes only where the hero has both feet on it.
      if(s[c]==='.'&&free)now=+(rises[Math.floor(c/this.per)]??0);
      free=s[c]==='.';
      this.levels.push(now);
    }
    const lay=(tile:number,row:number)=>{this.rows[tile]=row;};
    for(let i=0;i<40;i++)lay(i,ground);
    for(let c=0;c<s.length;c++)for(const k of [0,1])lay(40+c*2+k,ground-this.levels[c]);
    for(let i=0;i<34;i++)this.rows.push(ground);
    for(let c=0;c<s.length;c++){
      const ch=s[c];if(!'jJox'.includes(ch))continue;
      const to=ch==='j'?c+2:ch==='J'?c+3:this.next(c);
      if(ch==='j'||ch==='J')this.leaps.push({cell:c,to,long:ch==='J'});
      const x=this.xOf(c/2),y=this.level(c);
      if(ch==='o')this.things.push({kind:'drum',cell:c,x,y,hit:-9,hue:this.things.length%4});
      if(ch==='x')this.things.push({kind:'foe',cell:c,x,y:y-24,hit:-9,hue:this.things.length%3});
      if(s[c+1]==='^')this.things.push({kind:'block',cell:c+1,x:this.xOf((c+1)/2),y:y-26,hit:-9,hue:this.things.length%3});
      if(s[c+1]!=='_')continue;
      const chain=ch==='o'||s[to]==='o';
      const [a,z]=chain?[ch==='o'?2*c-1:2*c+1,s[to]==='o'?2*to+1:2*to-2]:ch==='j'?[2*c+1,2*c+2]
        :[[2*c+1,2*c+3],[2*c+1,2*c+3],[2*c+1,2*c+4],[2*c+1,2*c+4]][this.rank];
      for(let k=2*c+1;k<2*to;k++)lay(40+k,ground-this.levels[k<=a?c:to]);
      for(let k=a;k<=z;k++)lay(40+k,-1);
    }
  }
  private level(c:number){return (ground-this.levels[c])*U;}
  private surface(c:number){return this.level(c)-(this.cells[c]==='x'?24:0);}
  floorAt(x:number){
    let best:number|null=null;
    for(const d of [-9,9]){const r=this.rows[Math.floor((x+d)/U)]??ground;if(r>=0&&(best===null||r*U<best))best=r*U;}
    return best;
  }
  /** Coins lie exactly where the hero is when the note sounds. */
  private score(){
    const twin=new Show(this.plan,this.rank,false),beats:[number,number][]=[];
    twin.auto=true;twin.mode='run';
    [this.song.tune,this.song.tune,this.song.bridge,this.song.tune,this.song.tune].forEach((text,part)=>{
      text.split(/[\s|]+/).forEach((s,i)=>{const m=/^#?([1-7])([',]*)/.exec(s);if(m)beats.push([(part*8*this.per+i)/2,+m[1]+7*(m[2].includes("'")?1:m[2].includes(',')?-1:0)]);});
    });
    let i=0;
    while(i<beats.length&&twin.b<this.end){
      const y=twin.y;twin.tick(1/64,false,false);
      while(i<beats.length&&twin.b>=beats[i][0]){const [beat,step]=beats[i++];this.notes.push({beat,x:this.xOf(beat),y:(y+twin.y)/2-30,step,got:-9,lost:false});}
    }
  }
  get got(){let n=0;for(const k of this.notes)if(k.got>-9)n++;return n;}
  get share(){return this.notes.length?this.got/this.notes.length:0;}
  get stars(){return this.helped&&this.rank>0?1:this.share>=.95?3:this.share>=.75?2:1;}

  private arc(to:number){
    const d=Math.max(.3,to/2-this.b),h=hop(d),y1=this.surface(to);
    this.g=8*h/d/d;this.v=this.g*d/2-(y1-this.y)/d;this.air=true;this.raw=false;
  }
  tick(db:number,press:boolean,held:boolean):Beat[]{
    const out:Beat[]=[],say=(what:Beat['what'],n?:number)=>out.push({what,x:this.x,y:this.y,n}),rank=this.rank;
    this.t++;
    if(this.mode==='wait'||this.mode==='end')return out;
    if(this.mode==='rewind'){
      const k=Math.min(1,++this.back/44),e=k*k*(3-2*k);
      this.b=this.from+(this.goal-this.from)*e;
      const f=this.floorAt(this.x)??this.y;this.y+=(Math.min(f,ground*U)-46*Math.sin(Math.PI*k)-this.y)*.2;
      if(k===1){this.mode='run';this.air=false;this.y=this.floorAt(this.x)!;this.pressed=-9;this.used.clear();for(const q of this.things)q.hit=-9;say('back');}
      return out;
    }
    const old=this.b;
    this.b+=db;
    if(Math.floor(this.b)>Math.floor(old))say('tick',Math.floor(this.b));
    if(this.mode==='bubble'){
      const c=Math.floor(this.b*2),f=this.level(Math.max(0,c+1));
      this.y+=(f-74-this.y)*.12;
      if(this.b>=this.goal){this.mode='run';this.air=this.raw=true;this.slipped=false;this.v=0;this.g=500;}
      return out;
    }
    if(this.b>=this.end){this.mode='end';this.air=false;this.y=this.floorAt(this.x)!;say('end');return out;}
    if(this.auto){
      const leap=this.leaps.find(l=>l.cell/2>=old-.3&&!this.used.has(l.cell));
      if(leap&&this.due!==leap.cell){this.due=leap.cell;this.dueAt=leap.cell/2+this.late();}
      press=!!leap&&this.b>=this.dueAt&&this.pressed<this.dueAt;
      if(press)this.keep=leap!.long?1.6:.1;
      held=(this.keep-=db)>0;
    }
    if(press)this.pressed=this.b;

    const before=this.y;
    if(this.air){
      if(this.raw)this.g=held&&this.v>-200?448:672;
      this.y-=this.v*db-this.g*db*db/2;this.v-=this.g*db;
      if(this.v<0)for(const q of this.things){
        if(q.kind==='block'||q.hit>-9||Math.abs(q.x-this.x)>(q.kind==='drum'?40:32)||before>q.y+6||this.y<q.y)continue;
        q.hit=this.b;this.y=q.y;
        this.arc(this.next(q.cell));say(q.kind==='drum'?'drum':'stomp',q.hue);
        if(this.b-this.pressed<.24){this.perfects++;this.pressed=-9;say('perfect');}
        break;
      }
      const f=this.floorAt(this.x);
      if(this.air&&f!==null&&this.v<=0&&this.y>=f&&before<=f+(this.slipped?5:30)){this.y=f;this.air=false;say('land');}
      else if(this.y>ground*U+78)this.drop(say);
    }else{
      const f=this.floorAt(this.x);
      if(f===null){if(this.gone<0)this.gone=this.b;else if(this.b-this.gone>lenient[rank]){this.air=this.raw=this.slipped=true;this.v=0;this.g=672;}}
      else{this.gone=-9;this.y+=Math.max(-9,Math.min(9,f-this.y));}
    }
    if(!this.air&&this.b-this.pressed<(rank<2?.24:.17)&&this.mode==='run'){
      this.pressed=-9;this.gone=-9;this.slipped=false;
      const leap=this.leaps.find(l=>Math.abs(l.cell/2-this.b)<snapOn[rank]&&!this.used.has(l.cell));
      // On the beat the band carries the jump to its end.
      if(leap&&(!leap.long||rank<2||held)){this.used.add(leap.cell);this.arc(leap.to);}
      else{if(leap)this.used.add(leap.cell);this.v=336;this.g=672;this.air=this.raw=true;}
      say('jump');
    }
    for(const q of this.things){
      if(q.kind==='drum'||q.hit>-9||this.dazed>this.b)continue;
      const wide=q.kind==='foe'?20:15;
      if(Math.abs(q.x-this.x)<wide&&this.y>q.y+(q.kind==='foe'?14:8)){q.hit=this.b;this.dazed=this.b+1;this.streak=0;say('bump');}
    }
    for(const n of this.notes){
      if(n.got>-9||n.beat<this.b-1)continue;
      if(n.beat>this.b+.4)break;
      if(this.dazed<=this.b&&Math.abs(n.x-this.x)<26&&Math.abs(n.y+30-this.y)<reach[rank]){n.got=this.b;n.lost=false;this.streak++;say('note',n.step);}
      else if(!n.lost&&n.x<this.x-26){n.lost=true;this.streak=0;say('missed');}
    }
    return out;
  }
  /** Where a fall leads back to. */ goal=0;
  carried=false;
  /** How often the hero has fallen on the way to the same spot. */
  private again=0;private spot=-1;
  /** Was carried on at a hard spot. That way everybody gets to the end, but for one star. */ helped=false;
  private drop(say:(w:Beat['what'])=>void){
    this.falls++;this.streak=0;say('fall');
    const at=Math.floor(this.b/(this.per/2));
    this.again=at<=this.spot?this.again+1:0;this.spot=Math.max(this.spot,at);
    // Nobody is sent back to the same place for ever: the third fall carries on,
    // and once help was needed the second.
    if(this.rank===0||this.carried||this.again>=(this.helped?1:2)){
      this.helped||=this.again>0;this.again=0;
      // Carried on to the next safe spot, the song simply goes on.
      let c=Math.ceil(this.b*2)+1;while(!(this.cells[c]==='.'&&this.cells[c+1]==='.'))c++;
      this.goal=c/2;this.mode='bubble';this.air=true;
    }else{
      const bars=this.rank<3?2:4,len=bars*this.per/2;
      this.goal=Math.max(0,Math.floor(this.b/len)*len);this.from=this.b;this.back=0;this.mode='rewind';
    }
  }
}

/** The way as a level, so that ground, scenery and camera work as usual. */
export function concertLevel(plan:ConcertPlan,show:Show):LevelData{
  const width=show.rows.length,height=ground+4;
  const tiles=Array.from({length:height},(_,r)=>Array.from({length:width},(_,c)=>{
    const f=show.rows[c];
    if(f<0||r<f)return T.EMPTY;
    if(f<ground&&r===f)return T.BRICK;
    return r<ground?T.EMPTY:r===ground?T.GROUND_TOP:T.GROUND;
  }));
  return{name:plan.name,theme:plan.theme,width,height,groundRow:ground,tiles,entities:[],
    playerStart:{x:home-lead*perBeat-20,y:(ground-2)*U},flagPosition:{x:-4000,y:0}} as LevelData;
}

export interface Gig{n:number;plan:ConcertPlan;show:Show;speed:number;/** Ticks since the start and since the end. */ clock:number;after:number;stars:number;fresh:boolean;coins:number;/** Largest distance between picture and sound in seconds. */ drift:number;big:{text:string;age:number};flash:number}
export const newGig=(n:number,grade:number):Gig=>({n,plan:CONCERTS[n],show:new Show(CONCERTS[n],grade),speed:pace[grade]*getSettings().assistGameSpeed,clock:0,after:0,stars:0,fresh:false,coins:0,drift:0,big:{text:'',age:99},flash:0});
export const gigSpan=(g:Gig)=>60/(g.show.song.bpm*g.speed);

/** Once per tick. Returns the way the hero has covered. */
export function stepConcert(g:GameEngine,q:Gig){
  const s=q.show,p=g.player,beat=gigSpan(q),was=s.x,sound=audio.gig;
  q.clock++;q.big.age++;q.flash*=.9;
  if(q.clock===1)sound.prepare(q.plan.song,q.speed);
  if(s.mode==='wait'&&q.clock>40&&(sound.ready(q.plan.song,q.speed)||q.clock>240))s.mode='run';
  let db=1/60/beat;
  if(s.mode==='run'||s.mode==='bubble'){
    // The band leads. Small differences are caught up unseen, big ones (a
    // slow device, a pause) by starting the song at the right place.
    const heard=sound.position();
    if(heard===null){if(s.b>-1.4)sound.cue(q.plan.song,q.speed,s.b*beat);}
    else{
      const off=heard/beat-s.b;
      if(s.b>.5)q.drift=Math.max(q.drift,Math.abs(off*beat));
      if(Math.abs(off)>.6)sound.cue(q.plan.song,q.speed,s.b*beat);
      else db*=1+Math.max(-.07,Math.min(.07,off*.5));
    }
    sound.drive(s.b>=s.end*.6?.8:0);
  }
  s.carried=together();
  const events=s.tick(db,g.input.jumpPressed,g.input.jump);
  if(funkel.idle<150&&together())for(const n of s.notes)if(n.got<=-9&&Math.hypot(n.x-funkel.x,n.y-funkel.y)<34&&n.beat>s.b-1){n.got=s.b;funkel.joy=1;events.push({what:'note',x:n.x,y:n.y,n:n.step});}
  const goal=s.mode==='end'?Math.min(2,(q.after+1)/50*1.1):0;
  p.landedThisFrame=p.jumpedThisFrame=false;
  for(const e of events)react(g,q,e);
  const x=s.x+goal*perBeat*(2-goal)*.9;
  p.velX=s.mode==='rewind'?-9:x-(p.x+p.width/2);
  p.x=x-p.width/2;p.y=s.y-p.height;
  p.velY=s.air?-s.v*db:0;p.onGround=!s.air&&s.mode!=='rewind';p.isJumping=s.air;p.direction=1;
  if(p.flipSpin>0)p.flipSpin=p.onGround?0:p.flipSpin-1;
  if(p.invincibleTimer>0)p.invincibleTimer--;
  if(s.mode==='end')finish(g,q);
  return Math.abs(x-was)<40?Math.abs(p.velX):0;
}
const colors=['#ff6f7d','#ffb13d','#ffe45c','#7be07b','#5fd0ff','#8f9bff','#e08bff'];
export const hueOf=(step:number)=>colors[((step-1)%7+7)%7];

function react(g:GameEngine,q:Gig,e:Beat){
  const p=g.player,s=q.show,sound=audio.gig,say=(t:string)=>g.particles.push(g.acquireFloatingText(e.x,e.y-70,t,1.1));
  const burst=(n:number,color:string,power=2.4)=>{if(!g.motionReduced())for(let i=0;i<n;i++){const a=Math.PI*(1+i/(n-1||1));g.particles.push(g.acquireParticle(e.x,e.y,Math.cos(a)*power*(1+i%3*.3),Math.sin(a)*power*1.3,color,3+i%2,24));}};
  switch(e.what){
    case'jump':p.jumpedThisFrame=true;p.flipSpin=0;audio.playSfx('jump');g.spawnDust(e.x,e.y,-1);break;
    case'land':p.landedThisFrame=true;p.landingSpeed=6;g.spawnDust(e.x,e.y,-1);g.spawnDust(e.x,e.y,1);break;
    case'drum':audio.drum(e.n??0);q.flash=1;burst(8,['#ffd34f','#ff7ab0','#66d9ff','#9bea6a'][e.n??0]);
      if(s.v/s.g>.6){p.flipSpin=p.flipTotal=Math.round(s.v/s.g*1.6*60*gigSpan(q));p.flipDir=1;}break;
    case'stomp':audio.playSfx('stomp');q.flash=1;burst(9,'#c9a3ff');g.spawnStarParticles(e.x,e.y);break;
    case'perfect':say('Genau im Takt!');g.spawnStarParticles(e.x,e.y);q.flash=1.6;break;
    case'bump':audio.playSfx('hurt');sound.gate(false);p.invincibleTimer=50;g.shakeCamera(2.4,8);break;
    case'note':sound.gate(true);if(g.coinPops.length<24)g.coinPops.push({x:e.x+8,y:e.y-34,age:0,max:12,combo:Math.min(14,s.streak)});
      if(s.streak&&s.streak%25===0){say(s.streak+' Töne am Stück!');g.spawnStarParticles(e.x,e.y-40);}g.emitEvent('hud');break;
    case'missed':sound.gate(false);break;
    case'fall':
      if(s.mode==='rewind'){sound.stop();audio.playSfx('skid');q.big={text:'Zurückspulen',age:-20};}
      else{audio.playSfx('shieldBlock');helperCatch(g);}
      break;
    case'back':g.camera.snapTo(s.x,s.y-30);break;
    case'tick':{
      const n=e.n!,last=s.per===6?3:4;
      if(n<0&&n>=-last){audio.click(n===-last);q.big={text:String(n+last+1),age:0};}
      if(n===0)q.big={text:'Los!',age:0};
      break;}
    case'end':sound.stop();sound.gate(true);audio.applause();g.scheduleFanfare();break;
  }
}
function finish(g:GameEngine,q:Gig){
  const s=q.show,t=++q.after;
  if(t>40)g.player.motion.celebrate();
  if(t%14===1&&t<150&&!g.motionReduced())for(let i=0;i<6;i++)g.particles.push(g.acquireParticle(s.x+140+(Math.random()-.5)*420,s.y-190,(Math.random()-.5)*2,1+Math.random(),colors[Math.floor(Math.random()*7)],4,80));
  if(t!==110)return;
  q.stars=s.stars;
  const old=getConcert(q.n);
  q.fresh=s.share>old.best;
  // Coins for finishing, more for every star that is new.
  q.coins=20+Math.max(0,q.stars-old.stars)*40;
  recordConcert(q.n,q.stars,s.share);
  bonus(g,q.coins);
  g.emitEvent('hud');
}
export const concertOpen=(n:number,unlocked:number,done:(world:number)=>boolean)=>unlocked>CONCERTS[n].after+1||done(CONCERTS[n].after);
