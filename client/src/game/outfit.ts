// What a hero wears. Everything in here is plain data: the shop sells it, the
// save keeps it, renderer/dresser.ts turns it into a painted figure.
export type Hero='lea'|'fiona'|'stephan'|'vio';
export const HEROES:Hero[]=['lea','fiona','stephan','vio'];     // row of the renderer

// A garment comes from one of the painted sheets (see dresser.ts) and can be
// dyed with one or two colours and a print. Nothing set: as painted.
export interface Dye { piece?:string; a?:string; b?:string; print?:string }
export type DyeSlot='hair'|'top'|'bottom'|'shoes';
export type WearSlot='hat'|'glasses'|'neck'|'back';
export type Outfit=Partial<Record<DyeSlot,Dye>>&Partial<Record<WearSlot,string>>;
export const DYE_SLOTS:DyeSlot[]=['hair','top','bottom','shoes'];
export const WEAR_SLOTS:WearSlot[]=['hat','glasses','neck','back'];

export interface Ware { id:string; name:string; price:number; stars?:number; hint?:string }
export interface Garment extends Ware { slot:DyeSlot; sheet:number; for:Hero[]; own?:Hero }

const kids:Hero[]=['lea','fiona'], all=HEROES;
// Every hero owns their painted clothes from the start.
export const GARMENTS:Garment[]=[
  {id:'top-lea',name:'Punktebluse',slot:'top',sheet:0,price:60,for:kids,own:'lea'},
  {id:'top-fiona',name:'Katzenshirt',slot:'top',sheet:1,price:60,for:kids,own:'fiona'},
  {id:'top-stephan',name:'Jeansjacke',slot:'top',sheet:2,price:0,for:['stephan'],own:'stephan'},
  {id:'top-vio',name:'V-Shirt',slot:'top',sheet:3,price:0,for:['vio'],own:'vio'},
  {id:'top-turn',name:'Turnjacke',slot:'top',sheet:4,price:90,for:all},
  {id:'top-bonbon',name:'Bonbonkleid',slot:'top',sheet:5,price:110,for:kids},
  {id:'top-anzug',name:'Anzugjacke',slot:'top',sheet:6,price:110,for:['stephan','lea','fiona']},
  {id:'top-koch',name:'Kochschürze',slot:'top',sheet:7,price:110,for:['vio']},
  {id:'hose-lea',name:'Pünktchenhose',slot:'bottom',sheet:0,price:50,for:kids,own:'lea'},
  {id:'hose-fiona',name:'Kurze Hose',slot:'bottom',sheet:1,price:50,for:kids,own:'fiona'},
  {id:'hose-stephan',name:'Stoffhose',slot:'bottom',sheet:2,price:60,for:['stephan','vio'],own:'stephan'},
  {id:'hose-vio',name:'Jeans',slot:'bottom',sheet:3,price:60,for:all,own:'vio'},
  {id:'hose-turn',name:'Turnhose',slot:'bottom',sheet:4,price:80,for:all},
  {id:'hose-rock',name:'Bonbonrock',slot:'bottom',sheet:5,price:120,for:kids},
  {id:'hose-anzug',name:'Anzughose',slot:'bottom',sheet:6,price:80,for:['stephan','lea','fiona']},
  {id:'schuh-lea',name:'Schnürschuhe',slot:'shoes',sheet:0,price:40,for:kids,own:'lea'},
  {id:'schuh-fiona',name:'Clogs',slot:'shoes',sheet:1,price:40,for:all,own:'fiona'},
  {id:'schuh-stephan',name:'Stiefel',slot:'shoes',sheet:2,price:50,for:all,own:'stephan'},
  {id:'schuh-vio',name:'Turnschuhe',slot:'shoes',sheet:3,price:40,for:all,own:'vio'},
  {id:'schuh-weiss',name:'Hallenschuhe',slot:'shoes',sheet:4,price:50,for:all},
  {id:'schuh-anzug',name:'Lederschuhe',slot:'shoes',sheet:6,price:60,for:all},
  {id:'haar-lea',name:'Offen',slot:'hair',sheet:0,price:0,for:['lea'],own:'lea'},
  {id:'haar-fiona',name:'Offen',slot:'hair',sheet:1,price:0,for:['fiona'],own:'fiona'},
  {id:'haar-stephan',name:'Kurz',slot:'hair',sheet:2,price:0,for:['stephan'],own:'stephan'},
  {id:'haar-vio',name:'Offen',slot:'hair',sheet:3,price:0,for:['vio'],own:'vio'},
  {id:'haar-zopf',name:'Pferdeschwanz',slot:'hair',sheet:4,price:70,for:['lea']},
];
const garment=new Map(GARMENTS.map(g=>[g.id,g]));
export const garmentOf=(id?:string)=>id?garment.get(id):undefined;
export const ownGarment=(hero:Hero,slot:DyeSlot)=>GARMENTS.find(g=>g.own===hero&&g.slot===slot)!;
export const garmentsFor=(hero:Hero,slot:DyeSlot)=>GARMENTS.filter(g=>g.slot===slot&&g.for.includes(hero))
  .sort((a,b)=>+(b.own===hero)-+(a.own===hero)||a.price-b.price);

export interface Paint extends Ware { hex:string }
// One pot of paint colours everything, for every hero.
export const PAINTS:Paint[]=[
  {id:'rot',name:'Rot',hex:'#d8303c',price:0},
  {id:'gelb',name:'Gelb',hex:'#f6be2c',price:0},
  {id:'gruen',name:'Grün',hex:'#3fa650',price:0},
  {id:'blau',name:'Blau',hex:'#2f63d6',price:0},
  {id:'orange',name:'Orange',hex:'#f2802a',price:15},
  {id:'mint',name:'Mint',hex:'#86dcb8',price:15},
  {id:'tuerkis',name:'Türkis',hex:'#1fb4b8',price:15},
  {id:'hellblau',name:'Hellblau',hex:'#74bdf2',price:15},
  {id:'braun',name:'Braun',hex:'#8a5230',price:15},
  {id:'weiss',name:'Weiß',hex:'#eee9e2',price:20},
  {id:'schwarz',name:'Schwarz',hex:'#36323e',price:20},
  {id:'rosa',name:'Rosa',hex:'#f7a3c2',price:20},
  {id:'pink',name:'Pink',hex:'#ec3f90',price:25},
  {id:'flieder',name:'Flieder',hex:'#b394ea',price:25},
  {id:'lila',name:'Lila',hex:'#7b3ec6',price:25},
  {id:'blond',name:'Blond',hex:'#e6bd68',price:25},
  {id:'silber',name:'Silber',hex:'#b4bccb',price:60},
  {id:'gold',name:'Gold',hex:'#e3aa2e',price:80},
];
export const PRINTS:Ware[]=[
  {id:'streifen',name:'Streifen',price:25},
  {id:'punkte',name:'Punkte',price:25},
  {id:'karo',name:'Karo',price:35},
  {id:'verlauf',name:'Farbverlauf',price:35},
  {id:'herzen',name:'Herzen',price:45},
  {id:'sterne',name:'Sterne',price:45},
  {id:'blitze',name:'Blitze',price:45},
  {id:'leo',name:'Leopard',price:60},
  {id:'glitzer',name:'Glitzer',price:80},
  {id:'regenbogen',name:'Regenbogen',price:100,stars:10},
];

export interface Wear extends Ware { slot:WearSlot; old?:string }
// old: the id under which earlier versions of the game saved it.
export const WEARS:Wear[]=[
  {id:'hut-blume',old:'blume',name:'Blümchen',slot:'hat',price:15},
  {id:'hut-schleife',old:'schleife',name:'Schleife',slot:'hat',price:25},
  {id:'hut-cap',old:'cap',name:'Kappe',slot:'hat',price:40},
  {id:'hut-muetze',name:'Bommelmütze',slot:'hat',price:45},
  {id:'hut-stroh',name:'Strohhut',slot:'hat',price:50},
  {id:'hut-party',old:'party',name:'Partyhut',slot:'hat',price:60},
  {id:'hut-katze',name:'Katzenohren',slot:'hat',price:70},
  {id:'hut-zylinder',old:'zylinder',name:'Zylinder',slot:'hat',price:85},
  {id:'hut-pirat',name:'Piratenhut',slot:'hat',price:90},
  {id:'hut-hexe',name:'Zauberhut',slot:'hat',price:100},
  {id:'hut-einhorn',name:'Einhorn',slot:'hat',price:110},
  {id:'hut-krone',old:'krone',name:'Krönchen',slot:'hat',price:120,stars:20},
  {id:'hut-stern',old:'stern',name:'Sternenreif',slot:'hat',price:160,stars:35},
  {id:'brille-sonne',old:'sonnenbrille',name:'Sonnenbrille',slot:'glasses',price:30},
  {id:'brille-rund',old:'nerdbrille',name:'Runde Brille',slot:'glasses',price:35},
  {id:'brille-herz',old:'herzbrille',name:'Herzbrille',slot:'glasses',price:45},
  {id:'brille-stern',old:'sternbrille',name:'Sternbrille',slot:'glasses',price:55},
  {id:'hals-schal',old:'schal',name:'Schal',slot:'neck',price:35},
  {id:'hals-kette',old:'kette',name:'Herzkette',slot:'neck',price:40},
  {id:'hals-fliege',old:'schleife',name:'Fliege',slot:'neck',price:45},
  {id:'hals-blumen',old:'blume',name:'Blumenkette',slot:'neck',price:50},
  {id:'hals-medaille',name:'Goldmedaille',slot:'neck',price:90,stars:12},
  {id:'ruecken-umhang',name:'Heldenumhang',slot:'back',price:80},
  {id:'ruecken-rucksack',name:'Rucksack',slot:'back',price:60},
  {id:'ruecken-fee',name:'Feenflügel',slot:'back',price:130},
  {id:'ruecken-drache',name:'Drachenflügel',slot:'back',price:140},
];

export interface Gadget extends Ware { hint:string }
// One gadget goes along into a level. No level needs one.
export const GADGETS:Gadget[]=[
  {id:'magnet',name:'Münzmagnet',price:80,hint:'Münzen in der Nähe fliegen zu dir.'},
  {id:'blase',name:'Schutzblase',price:90,hint:'Fängt am Anfang jedes Levels einen Treffer ab.'},
  {id:'ballon',name:'Rettungs-Ballon',price:100,hint:'Hebt dich zweimal je Level aus einem Abgrund.'},
  {id:'schirm',name:'Federschirm',price:110,hint:'Springen gedrückt halten: Du schwebst langsam herab.'},
  {id:'herz',name:'Herzrucksack',price:120,hint:'Ein Leben mehr in jedem Level.'},
  {id:'klee',name:'Glücksklee',price:130,hint:'Jede zweite Münze zählt doppelt.'},
  {id:'kompass',name:'Schatzkompass',price:140,hint:'Zeigt dir den Weg zu den großen Münzen.'},
];
export const PETS:Gadget[]=[
  {id:'falter',name:'Flatterling',price:70,hint:'Ein bunter Falter tanzt um dich herum.'},
  {id:'wolke',name:'Wölkchen',price:90,hint:'Schwebt gemütlich hinter dir her.'},
  {id:'sternchen',name:'Sternchen',price:120,hint:'Leuchtet dir auf dem Weg.'},
  {id:'drache',name:'Minidrache',price:180,stars:15,hint:'Klein, grün und sehr mutig.'},
];

export const paintOf=(id?:string)=>PAINTS.find(p=>p.id===id);
export const wearOf=(id?:string|null)=>WEARS.find(w=>w.id===id);
const wares=new Map<string,Ware>([...GARMENTS.map(g=>[g.id,g] as const),...PAINTS.map(p=>['farbe-'+p.id,p] as const),
  ...PRINTS.map(p=>['muster-'+p.id,p] as const),...WEARS.map(w=>[w.id,w] as const),
  ...GADGETS.map(w=>['ding-'+w.id,w] as const),...PETS.map(w=>['tier-'+w.id,w] as const)]);
/** The article under the id that the save keeps. */
export const wareOf=(id:string)=>wares.get(id);

/** Everything an outfit needs that is not owned yet, as ids of the save. */
export function wanted(outfit:Outfit,hero:Hero,owns:(id:string)=>boolean){
  const need=new Set<string>();
  const ask=(id:string)=>{const w=wares.get(id);if(w&&w.price>0&&!owns(id))need.add(id);};
  for(const slot of DYE_SLOTS){
    const d=outfit[slot];
    if(!d)continue;
    const g=garmentOf(d.piece);
    if(g&&g.own!==hero)ask(g.id);
    if(d.a)ask('farbe-'+d.a);
    if(d.print){ask('muster-'+d.print);if(d.b)ask('farbe-'+d.b);}
  }
  for(const slot of WEAR_SLOTS)if(outfit[slot])ask(outfit[slot]!);
  return [...need];
}

/** Keeps what is known and fits this hero. */
export function cleanOutfit(v:unknown,hero:Hero):Outfit{
  const o=(v&&typeof v==='object')?v as Record<string,unknown>:{}, out:Outfit={};
  for(const slot of DYE_SLOTS){
    const d=o[slot] as Dye|undefined;
    if(!d||typeof d!=='object')continue;
    const g=garmentOf(d.piece), dye:Dye={};
    if(g&&g.slot===slot&&g.for.includes(hero)&&g.own!==hero)dye.piece=g.id;
    if(paintOf(d.a))dye.a=d.a;
    if(paintOf(d.b))dye.b=d.b;
    if(PRINTS.some(p=>p.id===d.print))dye.print=d.print;
    if(Object.keys(dye).length)out[slot]=dye;
  }
  for(const slot of WEAR_SLOTS){const w=wearOf(o[slot] as string);if(w?.slot===slot)out[slot]=w.id;}
  return out;
}
export const outfitKey=(o:Outfit|null|undefined)=>o?DYE_SLOTS.map(s=>{const d=o[s];return d?[d.piece,d.a,d.b,d.print].join(','):'';}).join('|')+'|'+(o.hat?1:0):'';
