import { Direction, EntityType, GRAVITY } from '../constants';
import type { ThemeName } from '../constants';
import type { Look } from './projectiles';
import { Foe } from './enemies';

export type Move='charge'|'leap'|'throw'|'rain'|'dive'|'shot'|'burrow'|'split';
export type Champion={
  name:string;win:string;
  /** Painted portrait, see renderer/creatures.ts. The dragon and the alien keep their own drawing. */
  art?:number;
  w:number;h:number;speed:number;
  /** Height of a flyer above the floor. */
  air?:number;
  look:Look;
  /** One list of attacks for each of the three phases. */
  moves:[Move[],Move[],Move[]];
  crown?:boolean;luggage?:boolean;
};
export const champions:Partial<Record<ThemeName,Champion>>={
  jungle:{name:'Bongo, der große Affe',win:'Bongo gibt auf!',art:26,w:80,h:84,speed:1.1,look:'coconut',moves:[['leap'],['throw','leap'],['charge','throw','leap']]},
  plush:{name:'Der Kuscheltier-König',win:'Der König ist müde!',art:20,w:74,h:86,speed:.9,look:'pillow',crown:true,moves:[['leap'],['leap','throw'],['rain','leap']]},
  forest:{name:'Der goldene Hirsch',win:'Der Hirsch verneigt sich!',art:18,w:92,h:88,speed:1.3,look:'leaf',moves:[['charge'],['leap','charge'],['rain','charge','leap']]},
  cave:{name:'Der Kristallwächter',win:'Der Kristall gehört dir!',art:56,w:92,h:80,speed:.8,look:'crystal',moves:[['rain'],['charge','rain'],['leap','rain','charge']]},
  sky:{name:'Die Gewitterwolke',win:'Der Himmel klart auf!',art:103,w:92,h:78,speed:1.2,air:128,look:'bolt',moves:[['dive'],['rain','dive'],['shot','dive','rain']]},
  beach:{name:'Käpt’n Zwick',win:'Käpt’n Zwick zieht ab!',art:24,w:98,h:80,speed:1.4,look:'pearl',moves:[['charge'],['burrow','charge'],['throw','burrow','charge']]},
  australia:{name:'Die Königsschlange',win:'Die Schlange schlängelt davon!',art:3,w:88,h:84,speed:1,look:'spark',moves:[['charge'],['shot','charge'],['burrow','shot','charge']]},
  volcano:{name:'Der Lavariese',win:'Der Riese kühlt ab!',art:106,w:92,h:88,speed:.9,look:'rock',moves:[['leap'],['throw','leap'],['rain','throw','leap']]},
  ice:{name:'Der Schneeriese',win:'Der Riese schmilzt dahin!',art:32,w:92,h:88,speed:.9,look:'snow',moves:[['throw'],['charge','throw'],['leap','rain','charge']]},
  castle:{name:'Meister Mirakulus',win:'Der Zauber ist gebrochen!',art:39,w:66,h:84,speed:1,look:'spark',moves:[['shot'],['split','shot'],['split','rain','shot']]},
  underwater:{name:'Hugo, der Hai',win:'Hugo taucht ab!',art:15,w:104,h:74,speed:1.5,air:104,look:'pearl',moves:[['dive'],['charge','dive'],['shot','charge','dive']]},
  space:{name:'Das Kometenschiff',win:'Das Schiff dreht ab!',art:40,w:102,h:76,speed:1.4,air:134,look:'rock',moves:[['dive'],['rain','dive'],['shot','rain','dive']]},
  school:{name:'Hausmeister 3000',win:'Schulschluss für 3000!',art:43,w:82,h:88,speed:1,look:'gear',moves:[['charge'],['throw','charge'],['rain','throw','charge']]},
  trampoline:{name:'Der Sprungmeister',win:'Sprungduell gewonnen!',art:30,w:80,h:82,speed:1.2,look:'pillow',moves:[['leap'],['leap','leap'],['leap','charge','leap']]},
  bluefield:{name:'Das Altsystem',win:'Altsystem abgeschaltet!',art:114,w:90,h:84,speed:.9,look:'gear',moves:[['shot'],['charge','shot'],['rain','charge','shot']]},
  dragon:{name:'Der grüne Drache',win:'Drache besiegt!',w:58,h:92,speed:1,look:'rock',moves:[['leap'],['charge','leap'],['leap','leap','charge']]},
  city:{name:'Der Rattenkönig',win:'Der Rattenkönig dankt ab!',art:28,w:84,h:84,speed:1.3,look:'trash',moves:[['charge'],['leap','charge'],['throw','leap','charge']]},
  vacation:{name:'Die Koffermöwe',win:'Das Gepäck ist wieder da!',art:25,w:92,h:74,speed:1.7,air:128,look:'case',luggage:true,moves:[['dive'],['rain','dive'],['charge','rain','dive']]},
  alien:{name:'Das Alien',win:'Alien besiegt!',w:64,h:112,speed:1,look:'spark',moves:[['leap'],['charge','leap'],['leap','leap','charge']]},
};

export type Mark={x:number;t:number;span:number;r:number};
export type Act='sleep'|'intro'|'pace'|'ready'|'strike'|'gap';

/** The finale of a world. Its fight is run by engine_internal/fight.ts. */
export class Boss extends Foe {
  hp=3;maxHp=3;hitStun=0;
  act:Act='sleep';clock=0;step=0;turnIn=0;
  move:Move='leap';
  shots=0;hints=0;
  /** Where something is about to land. */
  marks:Mark[]=[];
  /** Mirror images of the wizard, as distances from the real one. */
  twins:number[]=[];
  homeX:number;floor:number;
  fromX=0;toX=0;rise=0;
  readonly art?:number;
  readonly crown:boolean;readonly luggage:boolean;
  constructor(centre:number,floor:number,readonly who:Champion){
    super(centre-who.w/2,floor-who.h,who.w,who.h,EntityType.BOSS,who.speed);
    this.homeX=this.x;this.floor=floor;this.art=who.art;
    this.crown=!!who.crown;this.luggage=!!who.luggage;
    this.grounded=false;this.tough=true;this.velX=0;this.deadFor=128;
    if(who.air)this.y-=who.air;
  }
  get phase(){return this.hp>=this.maxHp?1:this.hp<=1?3:2;}
  get animState(){return this.act==='ready'?1:this.act==='strike'?2:0;}
  get rearing(){return this.act==='intro';}
  /** Every phase makes it bigger, the last one much bigger. */
  size=1;roared=false;
  grow(){
    const most=[1,1.1,1.28][this.phase-1],want=Math.max(1,Math.min(most,122/this.who.h));
    if(this.size>=want||this.isDead)return false;
    const middle=this.x+this.width/2,foot=this.y+this.height,first=this.size===1||this.phase===3&&this.size<=1.1;
    this.size=Math.min(want,this.size+.007);
    this.width=this.who.w*this.size;this.height=this.who.h*this.size;this.x=middle-this.width/2;this.y=foot-this.height;
    return first&&this.phase===3;
  }
  /** Sees stars after an attack: only now a jump on its head counts. */
  get weak(){return this.act==='gap'&&this.hitStun<=0;}
  /** Jumps across overhead: only the landing hurts. */
  passing=false;
  /** The time in which a hero may stand next to it unharmed. */
  get open(){return this.act==='gap'||this.act==='sleep'||this.act==='intro'||this.hitStun>0||this.passing;}
  update(_dt:number){
    this.frame++;
    if(this.hitFlash>0)this.hitFlash--;
    if(this.stagger)this.stagger--;
    if(this.hitStun)this.hitStun--;
    if(!this.isDead)return;
    this.deadTimer++;this.velX=0;
    this.velY+=GRAVITY;this.y=Math.min(this.floor-this.height,this.y+this.velY);
    this.onGround=this.y>=this.floor-this.height;
    if(this.deadTimer>this.deadFor)this.alive=false;
  }
  stomp(){
    if(this.hitStun>0||this.isDead)return false;
    this.hp--;this.hitFlash=10;this.hitStun=62;this.stagger=14;
    this.marks.length=this.twins.length=0;
    this.windupTimer=this.strike=this.dizzy=0;this.ghost=false;this.sunk=0;
    this.act='pace';this.clock=0;
    if(this.hp>0)return false;
    this.isDead=true;this.deadTimer=0;this.velY=0;
    return true;
  }
  startle(){}
  face(x:number){this.direction=x<this.x+this.width/2?Direction.LEFT:Direction.RIGHT;}
}
