import { perform, type Take } from './band';
import { chordAt, SCALES, SONGS, type SongName } from './score';

type Track='base'|'lead'|'drums'|'drive';
const TRACKS:Track[]=['base','lead','drums','drive'], RATE=22050, LOUD=1.4;

let worker:Worker|null|undefined, asked=0;
const waiting=new Map<number,(t:Take)=>void>();
// The song is played beside the game, so no picture is late because of it.
function play(name:SongName,pace=1):Promise<Take>{
  const song={...SONGS[name],bpm:SONGS[name].bpm*pace}, steps=SCALES[song.scale];
  if(worker===undefined)try{
    const code=`const f=${perform.toString()};onmessage=e=>{const[i,s,n,r]=e.data,t=f(s,n,r);postMessage([i,t],[...t.base,...t.lead,...t.drums,...t.drive].map(a=>a.buffer));};`;
    worker=new Worker(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));
    worker.onmessage=e=>{const[i,t]=e.data;waiting.get(i)?.(t);waiting.delete(i);};
    worker.onerror=()=>{worker=null;for(const[,done]of waiting)done(null as unknown as Take);waiting.clear();};
  }catch{worker=null;}
  const here=()=>perform(song,steps,RATE);
  if(!worker)return new Promise(done=>setTimeout(()=>done(here()),60));
  const id=++asked;
  return new Promise<Take>(done=>{waiting.set(id,done);worker!.postMessage([id,song,steps,RATE]);}).then(t=>t??here());
}

export class MusicPlayer {
  name:SongName|null=null;
  /** Clock time of the first beat, 0 until the song is ready. */ start=0;
  private sources:AudioBufferSourceNode[]=[];
  private gains:Partial<Record<Track,GainNode>>={};
  private filter:BiquadFilterNode;private bus:GainNode;
  private ready=new Map<string,Record<Track,AudioBuffer>>();private asked=new Set<string>();
  private level=0;private wet=false;private held=false;

  constructor(private ctx:AudioContext,out:AudioNode){
    this.filter=ctx.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=18000;
    this.bus=ctx.createGain();this.filter.connect(this.bus);this.bus.connect(out);
    for(const t of TRACKS){const g=this.gains[t]=ctx.createGain();g.gain.value=t==='drive'?0:1;g.connect(this.filter);}
  }
  private async get(name:SongName,pace=1){
    const id=pace===1?name:name+'@'+pace, old=this.ready.get(id);
    if(old){this.ready.delete(id);this.ready.set(id,old);return old;}
    const take=await play(name,pace), set={} as Record<Track,AudioBuffer>;
    for(const t of TRACKS){
      const b=set[t]=this.ctx.createBuffer(take[t].length,take[t][0].length,take.rate);
      take[t].forEach((ch,i)=>b.getChannelData(i).set(ch));
    }
    this.ready.set(id,set);
    // Two songs are kept, older ones are played anew when they are needed.
    for(const k of this.ready.keys()){if(this.ready.size<=2)break;if(k!==id&&k!==this.name)this.ready.delete(k);}
    return set;
  }
  play(name:SongName){
    if(this.name===name){this.hold(false);return;}
    this.stop();
    this.gains.lead!.gain.cancelScheduledValues(0);this.gains.lead!.gain.value=1;
    this.name=name;this.level=0;this.wet=false;this.held=false;
    this.gains.drive!.gain.value=0;
    this.shape(.01);
    this.get(name).then(set=>{
      if(this.name!==name||this.sources.length)return;
      const at=this.ctx.currentTime+.06;
      this.start=at;
      this.bus.gain.cancelScheduledValues(at);this.bus.gain.setValueAtTime(0,this.ctx.currentTime);
      this.bus.gain.linearRampToValueAtTime(this.held?.35*LOUD:LOUD,at+.12);
      for(const t of TRACKS){
        const s=this.ctx.createBufferSource();
        s.buffer=set[t];s.loop=true;s.connect(this.gains[t]!);s.start(at);this.sources.push(s);
      }
    }).catch(()=>{});
  }
  stop(){
    this.name=null;this.start=0;
    const old=this.sources, now=this.ctx.currentTime;
    this.sources=[];
    if(!old.length)return;
    this.bus.gain.cancelScheduledValues(now);this.bus.gain.setTargetAtTime(0,now,.03);
    for(const s of old)try{s.stop(now+.14);}catch{/* never started */}
  }
  // ---- Concerts: the game asks for the song at an exact place.
  prepare(name:SongName,pace:number){
    this.stop();this.held=this.wet=false;this.level=0;this.shape(.01);
    const id=name+'@'+pace;
    if(!this.asked.has(id)){this.asked.add(id);this.get(name,pace).catch(()=>{}).finally(()=>this.asked.delete(id));}
  }
  has(name:SongName,pace:number){return this.ctx.state==='running'&&this.ready.has(pace===1?name:name+'@'+pace);}
  /** Starts the song at a second, which may lie a moment ahead. */
  cue(name:SongName,pace:number,at:number){
    const set=this.ready.get(pace===1?name:name+'@'+pace), now=this.ctx.currentTime;
    if(!set||this.ctx.state!=='running')return;
    this.stop();
    const when=now+Math.max(.03,-at), 
      // Rounding may leave a hair below zero, and a browser refuses to start there.
      from=Math.max(0,Math.max(0,at)+(when-now-Math.max(0,-at)));
    this.start=when-from;
    this.bus.gain.cancelScheduledValues(now);this.bus.gain.setValueAtTime(0,now);this.bus.gain.linearRampToValueAtTime(LOUD,when+.02);
    for(const t of TRACKS){
      const s=this.ctx.createBufferSource(), long=set[t].duration;
      s.buffer=set[t];s.loop=true;s.connect(this.gains[t]!);s.start(when,from%long);this.sources.push(s);
    }
  }
  /** Seconds of the song that can be heard right now, null when it is silent. */
  position(){return this.start&&this.sources.length&&this.ctx.state==='running'?this.ctx.currentTime-Math.min(.12,this.ctx.outputLatency||this.ctx.baseLatency||0)-this.start:null;}
  /** The tune is heard only while its notes are caught. */
  gate(open:boolean){const g=this.gains.lead!.gain,now=this.ctx.currentTime;g.cancelScheduledValues(now);g.setTargetAtTime(open?1.25:.07,now,open?.006:.05);}
  get playing(){return this.start>0;}
  /** Soft and far away while the game is paused. */
  hold(on:boolean){if(this.held===on)return;this.held=on;this.shape(.12);if(this.playing)this.bus.gain.setTargetAtTime(on?.35*LOUD:LOUD,this.ctx.currentTime,.12);}
  /** 0 calm, .4 running, 1 chase, boss or last minute. */
  drive(v:number){if(Math.abs(v-this.level)<.05)return;this.level=v;this.gains.drive!.gain.setTargetAtTime(v,this.ctx.currentTime,v>this.level?.25:.6);}
  /** Muffled under water. */
  dive(on:boolean){if(on===this.wet)return;this.wet=on;this.shape(.09);}
  private shape(soon:number){this.filter.frequency.setTargetAtTime(this.held?520:this.wet?760:18000,this.ctx.currentTime,soon);}
  beatSeconds(name:SongName){return 60/SONGS[name].bpm;}
  chord(name:SongName,beat:number){return chordAt(SONGS[name],beat);}
}
