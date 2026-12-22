// Plays every song, checks the notes against the chords, measures loudness and
// the seam of the loop. `node tools/music-check.mjs [folder for WAV files] [names]`
import { build } from 'esbuild';
import { writeFileSync, mkdirSync } from 'node:fs';
const [dir,...only]=process.argv.slice(2);
const r=await build({stdin:{contents:"export * from './client/src/game/music/score';export * from './client/src/game/music/band';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const {SONGS,SCALES,perform}=await import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].text).toString('base64'));
if(dir&&dir!=='-')mkdirSync(dir,{recursive:true});
const bad=[];
for(const[name,s]of Object.entries(SONGS)){
  if(only.length&&!only.includes(name))continue;
  const say=t=>bad.push(name+': '+t);
  const cells={bassline:s.bassline.split(' ').length===s.bar,strum:s.strum.length===s.bar*2};
  for(const[k,v]of Object.entries(cells))if(!v)say(k+' hat die falsche Länge');
  for(const[k,v]of Object.entries(s.drums))if(v.length!==s.bar*2)say(k+' hat die falsche Länge');
  let hit=0,all=0;
  for(const[t,c]of[[s.tune,s.chords],[s.bridge,s.bridgeChords]]){
    const bars=t.split('|'),ch=c.split(' ');
    if(bars.length!==8||ch.length!==8)say('nicht 8 Takte: '+bars.length+'/'+ch.length);
    bars.forEach((b,i)=>{
      const n=b.trim().split(/\s+/);if(n.length!==s.bar)say(`Takt ${i+1} hat ${n.length} Schläge`);
      const parts=ch[i].split('/');
      const tones=p=>[0,2,4].map(d=>(SCALES[s.scale][(+p[0]-1+d)%7]+(d===2&&p.endsWith('M')?1:0))%12);
      n.forEach((x,j)=>{const m=/^(#?)([1-7])/.exec(x);if(!m||j%2||(j%(s.bar/2)&&n[j+1]!=='-'))return;
        const set=tones(parts[parts.length>1&&j>=s.bar/2?1:0]);all++;if(set.includes((SCALES[s.scale][m[2]-1]+(m[1]?1:0))%12))hit++;else if(j===0&&n[1]==='-'&&n[2]==='-')say(`Takt ${i+1} beginnt lang neben dem Akkord (${x} über ${ch[i]})`);});
    });
  }
  const t0=performance.now(),t=perform(s,SCALES[s.scale],22050),ms=performance.now()-t0,L=t.base[0].length;
  const rms=a=>Math.sqrt(a.reduce((q,v)=>q+v*v,0)/a.length);
  let peak=0,seam=0;const out=[0,1].map(c=>{const o=new Float32Array(L);for(let i=0;i<L;i++){o[i]=t.base[c][i]+t.lead[c][i]+t.drums[0][i];peak=Math.max(peak,Math.abs(o[i]));}return o;});
  let step=0;for(let i=1;i<L;i+=11)step=Math.max(step,Math.abs(out[0][i]-out[0][i-1]));
  seam=Math.abs(out[0][0]-out[0][L-1]);
  if(seam>step)say('Knacken am Übergang');
  if(hit/all<.7)say('Melodie passt nur zu '+Math.round(hit/all*100)+' % zu den Akkorden');
  console.log(name.padEnd(11),(L/22050).toFixed(1)+' s',ms.toFixed(0)+' ms','Akkordtöne '+Math.round(hit/all*100)+' %','Spitze '+peak.toFixed(2),
    'Begleitung '+rms(t.base[0]).toFixed(3),'Melodie '+rms(t.lead[0]).toFixed(3),'Trommeln '+rms(t.drums[0]).toFixed(3),'Antrieb '+rms(t.drive[0]).toFixed(3));
  if(dir&&dir!=='-'){const b=Buffer.alloc(44+L*4);b.write('RIFF');b.writeUInt32LE(36+L*4,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(22050,24);b.writeUInt32LE(88200,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(L*4,40);
    for(let i=0;i<L;i++)for(const c of[0,1])b.writeInt16LE(Math.max(-1,Math.min(1,out[c][i]*.8))*32767,44+i*4+c*2);writeFileSync(`${dir}/${name}.wav`,b);}
}
console.log(bad.length?bad.join('\n'):'Musik in Ordnung');
process.exit(bad.length?1:0);
