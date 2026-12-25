import type { ThemeName } from '../constants';
import type { Act } from './kit';
import * as A from './acts';

export type Plan={name:string;raise?:number;chase?:boolean;acts:Act[]};
const {chase,vines,hoops,cannons,bouncers,ride,traffic,ferry,beat,circuits,crumbling,growing,tower,flood,canopy,mountain,winds,floats,
  ebb,flipped,lamps,balls,stamps,sleeper,hills,vaults,stairs,dash,springs,gates,keys,belts,wonder,leaps,loops,points,cableway,tubes}=A;

// One idea carries each world: shown calmly, then harder, then turned round.
export const plans:Record<ThemeName,Plan>={
  jungle:{name:'Tal der Lianen',raise:7,chase:true,acts:[chase(),cannons(),vines(),tower('shelf'),canopy(),leaps('log'),cannons('air',1),
    wonder({text:'Riesengroß!',end:'Wieder normal!',tint:'#ffb52a',coins:'arcs',giant:true})]},
  plush:{name:'Kissenparade',raise:6,acts:[beat('beat'),springs(),tower('beat'),loops('wagon','air',1),bouncers(),
    wonder({text:'Alles hüpft!',end:'Ausgehüpft!',tint:'#ff7ac0',coins:'arcs',bounce:true},2)]},
  forest:{name:'Wipfelpfad',raise:7,acts:[growing('leaf'),hills(),tower('leaf',1),ferry(),points('log','water'),growing('leaf',1),
    wonder({text:'Glühwürmchennacht!',end:'Guten Morgen!',tint:'#b8ff5a',coins:'fountain',night:true})]},
  cave:{name:'Kristallstollen',raise:6,acts:[lamps(),stamps(),ride('cart'),tower('lifts'),loops('cart','lava'),crumbling('rock','lava'),
    wonder({text:'Spring, dann regnet es Schätze!',end:'Schatz geborgen!',tint:'#b06aff',coins:'land'},1)]},
  sky:{name:'Wolkenregatta',raise:8,acts:[winds('wind'),crumbling('cloud'),tower('wind',2),ferry('air',1),cableway(),winds('wind','air',1),
    wonder({text:'Halte Springen: Du fliegst!',end:'Gelandet!',tint:'#8ad8ff',coins:'arcs',fly:true},2)]},
  beach:{name:'Muschelbucht',acts:[ebb(),hills(1),traffic('shell','water'),ebb(1),tubes('water'),dash('water'),
    wonder({text:'Riesenwelle!',end:'Trocken gelandet!',tint:'#3ad8ff',coins:'river',fast:true},1)]},
  australia:{name:'Roter Canyon',raise:6,chase:true,acts:[chase(),ride('roo',0,'air',3),mountain(),tower('crumble'),balls(),
    wonder({text:'Schattenspiel!',end:'Vorhang zu!',tint:'#ff9a3a',coins:'river',shadow:true})]},
  volcano:{name:'Lavakessel',raise:7,chase:true,acts:[chase(),crumbling('rock','lava',1),flood(),leaps('cart','lava',1),stamps(),cannons('lava',2),flood(1),
    wonder({text:'Die Lava schläft!',end:'Sie erwacht!',tint:'#5ac8ff',coins:'fountain',gravity:.55},1)]},
  ice:{name:'Polarlichtpass',raise:7,acts:[crumbling('ice'),leaps('sled'),tower('ice',2),dash(),crumbling('ice','air',1),
    wonder({text:'Polarlicht!',end:'Es verblasst!',tint:'#6affc8',coins:'arcs',night:true},2)]},
  castle:{name:'Spiegelgalerie',raise:7,acts:[beat('jump','lava'),balls(1),gates(),tower('swap'),points('cart','air',1),stamps(0,1),beat('jump','lava',1),
    wonder({text:'Geistertanz!',end:'Es schlägt eins!',tint:'#a88aff',coins:'river',party:true})]},
  underwater:{name:'Perlenriff',raise:4,acts:[winds('water'),floats(),mountain(1),tubes('air',1),growing('star'),winds('water','air',1),
    wonder({text:'Blasenflug!',end:'Aufgetaucht!',tint:'#5affea',coins:'fountain',gravity:.4},1)]},
  space:{name:'Kometengürtel',raise:4,chase:true,acts:[chase(),flipped(),floats('air',1),ride('comet',1),flipped(1),
    wonder({text:'Sternschnuppen!',end:'Wunsch erfüllt?',tint:'#ffd85a',coins:'rain',night:true,gravity:.6},2)]},
  school:{name:'Pausenhof',raise:6,acts:[beat('beat','air',1),stairs(),gates(),tower('beat',1),tubes('air',1),vaults(),
    wonder({text:'Hitzefrei!',end:'Die Schule beginnt!',tint:'#ffe04a',coins:'river',fast:true},1)]},
  gym:{name:'Ringstaffel',raise:5,acts:[hoops(),vaults(),vines('air',true),balls(1),springs(),tower('ropes'),
    wonder({text:'Konfetti!',end:'Applaus!',tint:'#ff6ab8',coins:'fountain',bounce:true})]},
  trampoline:{name:'Sprungfestival',raise:7,acts:[bouncers(),tower('bounce'),floats(),loops('wagon','air',1),cannons('air',2),springs(1),
    wonder({text:'Superfly! Halte Springen!',end:'Gelandet!',tint:'#a06aff',coins:'arcs',fly:true},2)]},
  bluefield:{name:'Schaltzentrale',raise:5,acts:[belts(),circuits(),stamps(1),tubes(),tower('lifts'),circuits(1),traffic('cart','air',1),
    wonder({text:'Roboterdisco!',end:'Sicherung wieder drin!',tint:'#4ac8ff',coins:'arcs',party:true},1)]},
  dragon:{name:'Drachenhort',raise:4,chase:true,acts:[chase(),sleeper(),loops('cart','lava'),mountain(),sleeper(1),
    wonder({text:'Groß wie ein Drache!',end:'Psst, er schläft wieder!',tint:'#ffb03a',coins:'fountain',giant:true})]},
  city:{name:'Nachtlinie',raise:5,chase:true,acts:[chase(),traffic('cart','lava'),ride('wagon',1),stairs(),traffic('wagon','lava',1),
    wonder({text:'Schattentheater!',end:'Licht an!',tint:'#ff5ad8',coins:'river',shadow:true},2)]},
  vacation:{name:'Inselhüpfen',raise:5,acts:[tower('shelf',2),ride('balloon',2),ebb(),canopy(),traffic('log','water',1),winds('sand','water'),
    wonder({text:'Polonaise!',end:'Koffer packen!',tint:'#ffa04a',coins:'fountain',party:true})]},
  alien:{name:'Sternenklavier',acts:[keys(),flipped(),floats('air',2),loops('comet'),beat('beat','air'),keys(1),
    wonder({text:'Jeder Sprung ein Funkenregen!',end:'Schlussakkord!',tint:'#7affd8',coins:'land',night:true},2)]},
};
