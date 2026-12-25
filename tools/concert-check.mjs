// Rehearses all concerts without pictures and sound: every dance has the right
// length, the hero that keeps time catches every note, and a hero who is up to
// 90 ms early or late still gets through. `node tools/concert-check.mjs`
import { build } from 'esbuild';
const r=await build({stdin:{contents:"export {CONCERTS,Show,pace} from './client/src/game/concert'",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node',logLevel:'error',
  loader:{'.webp':'empty','.png':'empty','.jpg':'empty','.woff2':'empty','.json':'json'},alias:{'@assets':process.cwd()+'/attached_assets'},define:{'import.meta.env.DEV':'false'}});
globalThis.window??={localStorage:undefined,addEventListener(){},setTimeout,clearTimeout};globalThis.document??={addEventListener(){},createElement:()=>({getContext:()=>null,style:{}})};globalThis.Image??=class{};globalThis.Path2D??=class{addPath(){}moveTo(){}lineTo(){}closePath(){}arc(){}rect(){}bezierCurveTo(){}quadraticCurveTo(){}ellipse(){}};
const {CONCERTS,Show,pace}=await import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].text).toString('base64'));
let bad=0;const fail=t=>{bad++;console.log('  FEHLER '+t);};
for(const plan of CONCERTS){
  for(let rank=0;rank<4;rank++){
    const probe=new Show(plan,rank),per=probe.per;
    if(!rank)plan.dance.forEach((d,i)=>{const bars=d.split('|');if(bars.length!==8||bars.some(b=>b.length!==per))fail(`${plan.name}, Tanz ${i+1}: ${bars.map(b=>b.length)}`);});
    for(const l of probe.leaps)if('_-^'.includes(probe.cells[l.to]))fail(`${plan.name}: Sprung bei Takt ${1+Math.floor(l.cell/per)} landet im Leeren`);
    const play=late=>{const s=new Show(plan,rank);s.auto=true;s.late=late;s.mode='run';let bumps=0,n=0;const db=probe.song.bpm*pace[rank]/3600,falls=[];
      while(s.mode!=='end'&&++n<20000)for(const e of s.tick(db,false,false)){if(e.what==='bump')bumps++;if(e.what==='fall')falls.push((s.b/per*2+1).toFixed(2));}
      return{share:s.share,bumps,falls,left:s.notes.filter(k=>k.got<=-9).map(k=>(k.beat/per*2+1).toFixed(2))};};
    const best=play(()=>0);
    if(best.share<1||best.falls.length||best.bumps)fail(`${plan.name}, Stufe ${rank}: ideal ${(best.share*100).toFixed(1)} %, Stürze ${best.falls}, Stöße ${best.bumps}, fehlend ${best.left.slice(0,8)}`);
    let seed=5+rank;const dice=()=>((seed=Math.imul(seed^seed>>>15,0x2c1b3c6d)+0x9e3779b9|0)>>>0)/4294967296;
    // Doing nothing or hammering the button must be worth clearly less: from the
    // second grade on it leads to the end with help, and that is one star.
    const lazy=every=>{const s=new Show(plan,rank);s.mode='run';let n=0;while(s.mode!=='end'&&++n<40000)s.tick(probe.song.bpm*pace[rank]/3600,every>0&&n%every===0,false);return rank&&s.helped&&s.stars===1&&s.mode==='end'?.3:s.share;};
    const idle=lazy(0),mash=[7,9,11,13,17].map(lazy).reduce((a,b)=>a+b)/5;
    if(idle>[.7,.4,.4,.4][rank]||rank&&mash>.7)fail(`ohne Können zu viel: stehen ${(idle*100).toFixed(0)} %, hämmern ${(mash*100).toFixed(0)} %`);
    const spb=60/(probe.song.bpm*pace[rank]),loose=play(()=>(dice()*2-1)*.09/spb);
    console.log(plan.name.padEnd(26),'Stufe',rank,(probe.end*spb).toFixed(0)+' s',probe.notes.length+' Töne',`ideal ${(best.share*100).toFixed(0)} %`,`±90 ms: ${(loose.share*100).toFixed(0)} %, ${loose.falls.length} Stürze, ${loose.bumps} Stöße`,`| ohne Sprung ${(idle*100).toFixed(0)} %, Hämmern ${(mash*100).toFixed(0)} %`);
    if(loose.share<[.9,.88,.75,.6][rank])fail('ungenaues Spiel trifft zu wenig');
  }
}
console.log(bad?bad+' Fehler':'Konzerte in Ordnung');process.exit(bad?1:0);
