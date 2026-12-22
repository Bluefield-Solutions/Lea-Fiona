import type { ThemeName } from '../constants';

// The look of each world in one place. The painted panorama steps back, the
// play surface keeps its full colour, and light comes from that world's lamps.
export type Weather='motes'|'petals'|'leaves'|'crystal'|'cloud'|'glitter'|'heat'|'embers'|'snow'|'dust'|
  'bubbles'|'stars'|'neon'|'pollen'|'mist'|'city';
/** One cut-out of the painting that stands in the middle distance.
 *  n: index in propTable, scale, twin: the side where the painting ended (mirrored there),
 *  hang: hangs from the ceiling, fly: floats freely, lamp: glow point and radius. */
export type Piece={n:number;size:number;twin?:'l'|'r';hang?:boolean;fly?:number;lamp?:[number,number,number];front?:boolean};
export type Look={
  /** haze over the distance and its strength in the sky / distance / near plane */
  haze:string;air:[number,number,number];
  /** how much colour the panorama gives up, and the tint it is multiplied with */
  calm:number;dim:string;
  /** light on top edges, contour below them, rim light of figures and finds */
  edge:string;line:string;rim:string;
  weather:Weather;fog?:string;
  gap:number;pieces:Piece[];
};
const f=(n:number,size:number,more:Partial<Piece>={}):Piece=>({n,size,...more});

export const LOOKS:Record<ThemeName,Look>={
  jungle:{haze:'#bdf3e6',air:[.06,.2,.12],calm:.12,dim:'#eefaf6',edge:'#e9ff8a',line:'#0d3a22',rim:'#fff3a8',
    weather:'motes',gap:420,pieces:[]},
  plush:{haze:'#ffe3f0',air:[.12,.3,.26],calm:.26,dim:'#f1e2f4',edge:'#ffe9f4',line:'#7a1f4e',rim:'#fff6df',
    weather:'petals',gap:330,pieces:[f(0,.62,{twin:'l'}),f(1,.72,{twin:'r'}),f(0,.8,{twin:'l',front:true}),f(1,.95,{twin:'r',front:true})]},
  forest:{haze:'#e8f2c4',air:[.05,.2,.14],calm:.16,dim:'#e6ecdc',edge:'#f0ff9a',line:'#1b2c12',rim:'#fff2b0',
    weather:'leaves',gap:350,pieces:[f(0,.62,{lamp:[.5,.42,70]}),f(1,.62,{lamp:[.6,.4,66]}),f(2,.55,{twin:'l'}),f(2,.9,{twin:'l',front:true})]},
  cave:{haze:'#5a48a8',air:[.08,.22,.16],calm:.14,dim:'#cfc6ee',edge:'#e6d2ff',line:'#140a34',rim:'#dff3ff',
    weather:'crystal',gap:380,pieces:[f(0,.7,{lamp:[.34,.2,110]}),f(1,.78,{lamp:[.6,.5,90]}),f(3,.9,{lamp:[.55,.35,64]}),f(2,.75,{front:true}),f(0,.95,{front:true})]},
  sky:{haze:'#e4f1ff',air:[.08,.24,.2],calm:.18,dim:'#e3ecfa',edge:'#ffffff',line:'#3767b4',rim:'#fffbe0',
    weather:'cloud',fog:'#ffffff',gap:470,pieces:[f(0,.62,{fly:.36,lamp:[.5,.86,60]}),f(1,.6,{fly:.5}),f(2,.8,{fly:.24})]},
  beach:{haze:'#dcf8ff',air:[.06,.2,.14],calm:.14,dim:'#e6f1f2',edge:'#fff6c8',line:'#8a5a1c',rim:'#fffbe0',
    weather:'glitter',gap:400,pieces:[f(1,.55,{twin:'l'}),f(2,.9),f(0,.55,{twin:'r'}),f(1,.85,{twin:'l',front:true})]},
  australia:{haze:'#ffd9b0',air:[.06,.2,.12],calm:.16,dim:'#efdcd6',edge:'#ffe0a2',line:'#5a1a10',rim:'#fff0c0',
    weather:'heat',gap:380,pieces:[f(2,.95),f(1,.7),f(0,.55),f(1,1.1,{front:true}),f(0,.8,{front:true})]},
  volcano:{haze:'#a8445a',air:[.04,.12,.06],calm:.12,dim:'#cfb0c0',edge:'#ffd48a',line:'#1c0b18',rim:'#ffdd9a',
    weather:'embers',fog:'#7a2c3c',gap:360,pieces:[f(0,.95,{lamp:[.5,1,96]}),f(2,1.2,{lamp:[.5,1,80]}),f(1,.95,{lamp:[.4,1,96]}),f(1,1.2,{front:true}),f(0,1.3,{front:true})]},
  ice:{haze:'#b9dcff',air:[.05,.2,.14],calm:.14,dim:'#cfdcf4',edge:'#ffffff',line:'#17408e',rim:'#f2ffff',
    weather:'snow',fog:'#dcefff',gap:350,pieces:[f(0,1),f(1,.75),f(2,.8,{lamp:[.5,.5,80]}),f(0,1.5,{front:true})]},
  castle:{haze:'#4a3a86',air:[.1,.24,.1],calm:.22,dim:'#c4b8dc',edge:'#ffd9f6',line:'#1a0830',rim:'#ffe6b0',
    weather:'dust',gap:330,pieces:[f(0,.72,{lamp:[.42,.18,120]}),f(2,.9,{hang:true}),f(1,1.1,{lamp:[.5,.25,90]})]},
  underwater:{haze:'#4fc8dc',air:[.06,.26,.12],calm:.16,dim:'#c4dfe8',edge:'#fff2b4',line:'#064054',rim:'#f0ffe8',
    weather:'bubbles',gap:360,pieces:[f(2,.55),f(0,.5,{twin:'l'}),f(1,.62,{twin:'r'}),f(2,.8,{front:true}),f(0,.7,{twin:'l',front:true})]},
  space:{haze:'#5a54b0',air:[.02,.2,.12],calm:.12,dim:'#cfcbf0',edge:'#e8ecff',line:'#141238',rim:'#f2eaff',
    weather:'stars',gap:430,pieces:[f(2,.8,{lamp:[.5,.96,60]}),f(0,.45,{twin:'l'}),f(1,.5,{twin:'r'}),f(0,.75,{twin:'l',front:true})]},
  school:{haze:'#fff0dc',air:[.2,.3,.3],calm:.3,dim:'#efe6e4',edge:'#fff1c4',line:'#5c2c10',rim:'#fffbe8',
    weather:'dust',gap:300,pieces:[f(2,1),f(3,.9)]},
  gym:{haze:'#fff2e2',air:[.2,.28,.24],calm:.28,dim:'#efe8ea',edge:'#d6e6ff',line:'#101a5c',rim:'#fffbe8',
    weather:'dust',gap:310,pieces:[f(0,.62),f(1,1,{hang:true,lamp:[.5,.9,90]}),f(2,.9)]},
  trampoline:{haze:'#6a3bb0',air:[.14,.26,.2],calm:.2,dim:'#c9b8e6',edge:'#ffe2b8',line:'#3a0a5a',rim:'#f4e6ff',
    weather:'neon',gap:330,pieces:[f(2,.55),f(1,1,{hang:true,lamp:[.5,.86,100]}),f(0,.55),f(0,.8,{front:true})]},
  bluefield:{haze:'#e2f6ff',air:[.06,.24,.22],calm:.2,dim:'#e4eef4',edge:'#efff9e',line:'#0f3f2a',rim:'#fbfff0',
    weather:'pollen',gap:350,pieces:[f(0,.55,{twin:'l'}),f(2,.75),f(1,.6,{twin:'r'}),f(3,1)]},
  dragon:{haze:'#123c30',air:[.06,.2,.06],calm:.14,dim:'#b9cdbc',edge:'#ffe39a',line:'#0b0d12',rim:'#ffe9a8',
    weather:'mist',fog:'#1f6a50',gap:350,pieces:[f(2,.8,{hang:true,lamp:[.5,.3,120]}),f(0,.6),f(1,.9,{lamp:[.5,.5,60]}),f(0,.95,{front:true})]},
  city:{haze:'#ffc9b8',air:[.08,.22,.2],calm:.2,dim:'#dccbd8',edge:'#ffe0b8',line:'#4a1420',rim:'#fff0d0',
    weather:'city',gap:340,pieces:[f(0,.85),f(2,.8,{lamp:[.5,.12,100]}),f(1,.95)]},
  vacation:{haze:'#e6f7ff',air:[.05,.2,.16],calm:.14,dim:'#e8f0ee',edge:'#fdffc0',line:'#2c4a1c',rim:'#fffbe4',
    weather:'glitter',gap:400,pieces:[]},
  alien:{haze:'#32246a',air:[0,0,0],calm:0,dim:'#ffffff',edge:'#d8fff8',line:'#0d0a2e',rim:'#e8fff8',
    weather:'stars',gap:500,pieces:[]},
};

// Three stops of the holiday trip: the Alps, the South Sea and the coast.
export const HOLIDAY:Piece[][]=[
  [f(0,.62)],[f(1,.5,{twin:'l'})],[f(2,.5,{twin:'r'}),f(3,.48,{twin:'l'})],
];
