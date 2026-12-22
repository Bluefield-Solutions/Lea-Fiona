import type { Song } from './score';

export interface Take{rate:number;beats:number;
  /** Bass and chords, tune, drums, and what joins in when it gets exciting. */
  base:Float32Array[];lead:Float32Array[];drums:Float32Array[];drive:Float32Array[]}

// Plays a song into four sound tracks. This runs inside a worker, made from
// the source text of this function: it must not use anything from outside.
export function perform(song:Song,steps:number[],rate:number):Take{
  const TAU=Math.PI*2, SIN=new Float32Array(4097);
  for(let i=0;i<4097;i++)SIN[i]=Math.sin(TAU*i/4096);
  let seed=7;
  const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const hz=(m:number)=>440*2**((m-69)/12);
  const eighth=30/song.bpm, bars=24, per=song.bar;
  const length=Math.round(bars*per*eighth*rate), beats=bars*per/2;
  const track=(n:number)=>Array.from({length:n},()=>new Float32Array(length));
  const base=track(2),lead=track(2),drums=track(1),drive=track(1);
  // Where eighth number n begins; every second one may come late.
  const at=(n:number)=>(n+((n%2)*(song.swing??0)*2))*eighth;
  const sixteenth=(n:number)=>{const e=Math.floor(n/2);return at(e)+(n%2)*(at(e+1)-at(e))/2;};

  // ---- Instruments: partials [multiple, strength, fall per second].
  type Kit={p:number[][];a:number;r:number;v?:number;air?:number;wide?:number;bend?:number;gain:number;hold?:number};
  const saw=(n:number,soft:number)=>Array.from({length:n},(_,i)=>[i+1,1/(i+1)**soft,0]);
  const odd=(n:number,soft:number)=>Array.from({length:n},(_,i)=>[2*i+1,1/(2*i+1)**soft,0]);
  const kits:Record<string,Kit>={
    marimba:{p:[[1,1,5],[4,.32,14],[9.2,.1,30]],a:.002,r:.12,gain:.5},
    xylo:{p:[[1,.9,8],[3,.42,15],[6,.16,26]],a:.001,r:.08,gain:.44},
    kalimba:{p:[[1,1,3.6],[2,.12,6],[5.4,.2,18]],a:.002,r:.25,gain:.44},
    musicbox:{p:[[1,.9,2.6],[3,.3,5],[5.4,.16,9],[8.9,.05,14]],a:.001,r:.5,gain:.34},
    glock:{p:[[1,1,3],[2.76,.36,6],[5.4,.16,12]],a:.001,r:.45,gain:.32},
    vibes:{p:[[1,1,1.8],[4,.2,7],[10,.05,20]],a:.002,r:.3,v:.0016,gain:.42},
    glass:{p:[[1,.9,1.6],[2,.24,2.4],[3.01,.24,3],[4.2,.08,6]],a:.012,r:.5,v:.002,gain:.36},
    steelpan:{p:[[1,.9,4],[2,.6,3.4],[3,.24,6],[4.1,.13,9]],a:.003,r:.2,v:.0012,gain:.38},
    harp:{p:[[1,1,3.2],[2,.42,4.6],[3,.2,6.6],[4,.1,9],[5,.05,12]],a:.002,r:.35,gain:.34},
    guitar:{p:[[1,.8,4.4],[2,.6,5],[3,.34,6.4],[4,.2,8.5],[5,.12,11],[6,.07,13]],a:.002,r:.1,gain:.3},
    harpsi:{p:[[1,.5,3.4],[2,.55,3.6],[3,.4,4.4],[4,.34,5],[5,.24,6],[6,.18,7],[8,.1,9]],a:.001,r:.07,gain:.22},
    epiano:{p:[[1,1,2],[2,.2,3],[3,.09,5],[7,.13,13],[14,.05,20]],a:.003,r:.16,v:.0008,gain:.36},
    flute:{p:[[1,1,0],[2,.2,0],[3,.07,0]],a:.045,r:.09,v:.006,air:.05,gain:.33},
    whistle:{p:[[1,1,0],[2,.06,0]],a:.03,r:.07,v:.009,air:.03,bend:.03,gain:.32},
    clarinet:{p:[[1,.9,0],[2,.05,0],[3,.42,0],[4,.04,0],[5,.2,0],[7,.09,0],[9,.04,0]],a:.022,r:.06,v:.003,gain:.27},
    harmonica:{p:[[1,.6,0],[2,.5,0],[3,.42,0],[4,.24,0],[5,.2,0],[6,.1,0],[7,.07,0]],a:.03,r:.07,v:.006,wide:.002,gain:.22},
    brass:{p:saw(9,1.15),a:.022,r:.07,v:.003,wide:.0016,bend:.015,gain:.22},
    horn:{p:saw(7,1.6),a:.05,r:.12,v:.0024,wide:.001,gain:.31},
    lead:{p:odd(6,1.15),a:.008,r:.07,v:.004,wide:.003,gain:.22},
    organ:{p:[[1,.7,0],[2,.5,0],[3,.22,0],[4,.24,0],[6,.08,0]],a:.012,r:.05,v:.002,gain:.17},
    theremin:{p:[[1,1,0],[2,.22,0],[3,.08,0]],a:.06,r:.12,v:.013,bend:.05,gain:.3},
    bubble:{p:[[1,1,11],[2,.2,20]],a:.004,r:.05,bend:-.35,gain:.42},
    strings:{p:saw(8,1.35),a:.14,r:.35,v:.0028,wide:.0036,gain:.15},
    choir:{p:[[1,.7,0],[2,.62,0],[3,.34,0],[4,.08,0],[5,.05,0],[6,.09,0],[7,.05,0]],a:.18,r:.4,v:.0045,wide:.004,gain:.17},
    synthpad:{p:saw(6,1.2),a:.2,r:.45,wide:.0062,gain:.13},
    upright:{p:[[1,1,3],[2,.44,4.4],[3,.16,7],[4,.06,10]],a:.004,r:.07,gain:.62},
    electric:{p:[[1,1,1.7],[2,.42,2.8],[3,.24,4],[4,.1,6]],a:.004,r:.05,gain:.54},
    synth:{p:saw(6,1.3),a:.004,r:.05,gain:.4},
    tuba:{p:saw(6,1.5),a:.02,r:.07,gain:.44},
    drone:{p:[[1,.8,0],[2,.5,0],[3,.42,0],[4,.18,0],[5,.24,0],[6,.08,0],[7,.12,0]],a:.05,r:.1,v:.002,gain:.3},
  };
  // Every note is made once and reused wherever it comes again.
  const made=new Map<string,Float32Array>();
  const note=(kit:string,midi:number,secs:number)=>{
    const ticks=Math.max(1,Math.round(secs*40)), id=kit+midi+'/'+ticks, old=made.get(id);
    if(old)return old;
    const k=kits[kit], f=hz(midi), ring=k.p[0][2]>0, dur=ticks/40;
    const n=Math.ceil((dur+k.r+(ring?.25:0))*rate), out=new Float32Array(n), fine=k.wide?[1-k.wide,1+k.wide]:[1];
    const end=dur+(ring?.25:0);
    for(const tune of fine)for(const[m,s,fall]of k.p){
      if(f*m>rate*.45)continue;
      let ph=rnd()*4096*(k.wide?1:0), amp=s*k.gain/fine.length;
      const inc=f*m*tune*4096/rate, drop=Math.exp(-fall/rate);
      if(!k.v&&!k.bend)for(let i=0;i<n;i++){out[i]+=SIN[ph|0]*amp;amp*=drop;ph+=inc;if(ph>=4096)ph-=4096*Math.floor(ph/4096);}
      else{
        let bend=1;
        for(let i=0;i<n;i++){
          // Pitch wavers a little later than the note begins, as with a real player.
          if(i%32===0){const t=i/rate;bend=1+(k.bend?-k.bend*Math.exp(-t*22):0)+(k.v?k.v*Math.min(1,t*3)*SIN[((t*5.4)%1*4096)|0]:0);}
          out[i]+=SIN[ph|0]*amp;amp*=drop;ph+=inc*bend;if(ph>=4096)ph-=4096*Math.floor(ph/4096);
        }
      }
    }
    if(k.air){let lp=0;for(let i=0;i<n;i++){lp+=(rnd()*2-1-lp)*.35;out[i]+=lp*k.air*k.gain;}}
    for(let i=0;i<n;i++){
      const t=i/rate;
      let e=t<k.a?t/k.a:1;
      if(!ring&&!k.wide)e*=.82+.18*Math.exp(-t*5);
      if(t>end)e*=Math.max(0,1-(t-end)/(n/rate-end));
      out[i]*=e;
    }
    made.set(id,out);
    return out;
  };
  const mix=(to:Float32Array[],src:Float32Array,secs:number,gain:number,pan:number)=>{
    let j=Math.round(secs*rate)%length;
    const l=gain*Math.cos((pan+1)*Math.PI/4), r=gain*Math.sin((pan+1)*Math.PI/4), L=to[0], R=to[1];
    if(!R){for(let i=0;i<src.length;i++){L[j]+=src[i]*gain*.74;if(++j===length)j=0;}return;}
    for(let i=0;i<src.length;i++){L[j]+=src[i]*l;R[j]+=src[i]*r;if(++j===length)j=0;}
  };

  // ---- Reading the notes.
  const pitch=(step:number)=>steps[((step%7)+7)%7]+12*Math.floor(step/7);
  type N={at:number;len:number;step:number;sharp:number};
  const read=(text:string)=>{
    const out:N[]=[];let n=0;
    for(const s of text.split(/[\s|]+/)){
      if(!s)continue;
      if(s==='-'){if(out.length)out[out.length-1].len++;}
      else if(s!=='.'){
        const m=/^(#?)([1-7])([',]*)$/.exec(s)!;
        let oct=0;for(const c of m[3])oct+=c==="'"?1:-1;
        out.push({at:n,len:1,step:+m[2]-1+7*oct,sharp:m[1]?1:0});
      }
      n++;
    }
    return out;
  };
  type C={root:number;major:boolean};
  const chords=(text:string)=>text.split(' ').map(b=>b.split('/').map(c=>({root:+c[0]-1,major:c.endsWith('M')} as C)));
  const A=read(song.tune),B=read(song.bridge),cA=chords(song.chords),cB=chords(song.bridgeChords);
  const harmony=[...cA,...cA,...cB];
  const chordAt=(e:number)=>{const b=harmony[Math.floor(e/per)%bars];return b[b.length>1&&e%per>=per/2?1:0];};
  // Notes of the chord as distance from the key note, built from thirds.
  const tones=(c:C)=>[0,2,4].map((d,i)=>pitch(c.root+d)+(i===1&&c.major?1:0));

  // ---- Tune: first alone, then with a second voice, then the middle part.
  const top=song.key+12*(song.high??2);
  const sing=(notes:N[],from:number,kit:string,gain:number,pan:number,shift=0)=>{
    for(const n of notes){
      const strong=n.at%per===0?1:n.at%2===0?.92:.82;
      mix(lead,note(kit,top+pitch(n.step)+n.sharp+shift,(at(from+n.at+n.len)-at(from+n.at))*.94),at(from+n.at),gain*strong,pan);
    }
  };
  sing(A,0,song.lead,1,0);
  sing(A,8*per,song.lead,1,-.12);
  sing(B,16*per,song.lead,.95,0);
  // The second voice keeps to the notes of the chord below the tune.
  const below=(n:N,from:number)=>{
    const c=chordAt(from+n.at), t=pitch(n.step)+n.sharp, set=tones(c);
    let best=-99;
    for(const s of set)for(let o=-3;o<4;o++){const v=s+12*o;if(v<=t-3&&v>best)best=v;}
    return best;
  };
  for(const n of A)if(n.len>1||n.at%2===0){
    const v=below(n,8*per);
    mix(lead,note(song.answer,top+v,(at(n.at+n.len)-at(n.at))*.94),at(8*per+n.at),.5,.34);
  }
  // In the middle part it answers in the pauses and holds long notes.
  for(let b=0;b<8;b++){
    const set=tones(chordAt(16*per+b*per)), v=set[(b*2+1)%3];
    mix(lead,note(song.answer,top+v-(v>4?12:0),per*eighth*.9),at((16+b)*per),.36,.4);
  }

  // ---- Bass and chords.
  const bassline=song.bassline.split(' ');
  for(let e=0;e<bars*per;e++){
    const s=bassline[e%per];
    if(s==='-'||s==='.')continue;
    let len=1;while(e%per+len<per&&bassline[e%per+len]==='-')len++;
    const c=chordAt(e), set=tones(c);
    let v=s==='1'?set[0]:s==='3'?set[1]:s==='5'?set[2]:s==='8'?set[0]+12:pitch(c.root+6);
    if(set[0]>7)v-=12;
    // Leads over to the next chord at the end of every fourth bar.
    if(e%(per*4)===per*4-1&&s!=='-'){const next=tones(chordAt((e+1)%(bars*per)))[0];v=(next>7?next-12:next)-(next>set[0]?1:-2);}
    let m=song.key+v;while(m>50)m-=12;while(m<28)m+=12;
    mix(base,note(song.bass,m,(at(e+len)-at(e))*.9),at(e),.62,0);
  }
  const voicing=(c:C)=>{
    // Keeps the chord in one place, so it moves as little as possible.
    const mid=song.key+12+(song.key>46?0:7);
    return tones(c).map(t=>{let m=song.key+t;while(m<mid)m+=12;while(m>=mid+12)m-=12;return m;}).sort((a,b)=>a-b);
  };
  const cells=per*2;
  for(let s=0;s<bars*cells;s++){
    const x=song.strum[s%cells];
    if(!x||x==='.')continue;
    const v=voicing(chordAt(Math.floor(s/2))), loud=x==='o'?.24:.36, t=sixteenth(s);
    if(x==='x'||x==='o')v.forEach((m,i)=>mix(base,note(song.comp,m,eighth*.9),t+i*(song.comp==='guitar'?.012:.002),loud,-.42+i*.12));
    else{const i=+x-1;mix(base,note(song.comp,i===3?v[0]+12:v[i],eighth*1.7),t,.34,-.45+i*.24);}
  }
  for(let b=0;b<bars;b++){
    const list=harmony[b];
    list.forEach((c,i)=>{
      const len=per/list.length;
      voicing(c).forEach((m,k)=>mix(base,note(song.pad,m,len*eighth),at(b*per+i*len),b<8?.3:.42,k?(k-1.5)*1.1:.1));
    });
  }

  // ---- Drums.
  const hit=(name:string)=>{
    const old=made.get(name);if(old)return old;
    const dur=({kick:.26,snare:.2,brush:.16,hat:.05,open:.2,shaker:.07,conga:.2,low:.3,tom:.32,clap:.18,wood:.07,triangle:.9,tamb:.14,timpani:.8,stick:.05} as Record<string,number>)[name];
    const n=Math.ceil(dur*rate), out=new Float32Array(n);
    let ph=0,hp=0,lp=0,last=0;
    for(let i=0;i<n;i++){
      const t=i/rate, w=rnd()*2-1;
      hp=.86*(hp+w-last);last=w;lp+=(w-lp)*.3;
      const drop=(from:number,to:number,k:number)=>{ph+=TAU*(to+(from-to)*Math.exp(-t*k))/rate;return Math.sin(ph);};
      let v=0;
      switch(name){
        case'kick':v=drop(150,48,34)*Math.exp(-t*15)*.95+(t<.004?w*.3:0);break;
        case'snare':v=(drop(240,180,40)*.4*Math.exp(-t*26)+hp*.55*Math.exp(-t*20))*.8;break;
        case'brush':v=hp*.34*Math.min(1,t*40)*Math.exp(-t*22);break;
        case'hat':v=hp*.3*Math.exp(-t*90);break;
        case'open':v=hp*.26*Math.exp(-t*18);break;
        case'shaker':v=hp*.26*Math.min(1,t*90)*Math.exp(-Math.max(0,t-.012)*70);break;
        case'conga':v=drop(330,250,50)*.62*Math.exp(-t*20)+lp*.4*Math.exp(-t*90);break;
        case'low':v=drop(210,160,40)*.66*Math.exp(-t*14);break;
        case'tom':v=drop(190,96,12)*.8*Math.exp(-t*10);break;
        case'clap':{const u=t<.024?(t%.008)*1.2:t-.024;v=(hp*.5+lp*.5)*Math.exp(-u*(t<.024?160:26))*.62;break;}
        case'wood':v=(Math.sin(TAU*860*t)+.5*Math.sin(TAU*1290*t))*.36*Math.exp(-t*64);break;
        case'stick':v=(Math.sin(TAU*1750*t)*.4+hp*.14)*Math.exp(-t*110)*.7;break;
        case'triangle':v=(Math.sin(TAU*3950*t)+.7*Math.sin(TAU*6120*t)+.4*Math.sin(TAU*8010*t))*.075*Math.exp(-t*5);break;
        case'tamb':v=(hp*.24+Math.sin(TAU*6900*t)*.05)*Math.exp(-t*26);break;
        case'timpani':v=(drop(92,82,20)*.8+Math.sin(TAU*123*t)*.24)*Math.exp(-t*5);break;
      }
      out[i]=v*Math.min(1,(n-i)/120);
    }
    made.set(name,out);
    return out;
  };
  const place:Record<string,number>={hat:.3,open:.3,shaker:-.42,conga:.36,low:.24,wood:-.34,stick:-.3,triangle:.5,tamb:.4,tom:-.16,brush:.1};
  for(const[name,line]of Object.entries(song.drums))for(let s=0;s<bars*cells;s++){
    const x=line![s%cells], bar=Math.floor(s/cells);
    if(x==='.'||!x)continue;
    // The first round starts lightly, a fill leads into every new part.
    if(bar<4&&(name==='conga'||name==='open'||name==='tamb'||name==='clap'))continue;
    if(bar%8===7&&s%cells>=cells-4&&(name==='kick'||name==='snare'||name==='hat'))continue;
    mix(drums,hit(name),sixteenth(s),(x==='o'?.42:.85)*(.9+rnd()*.2),place[name]??0);
  }
  if(song.drums.kick)for(const b of[7,15,23])for(let i=0;i<4;i++)
    mix(drums,hit(song.drums.snare?(i<2?'snare':'tom'):'low'),sixteenth((b+1)*cells-4+i),.4+i*.11,-.3+i*.2);

  // ---- When it gets exciting: driving toms, running bass, chords on top.
  for(let e=0;e<bars*per;e++){
    const c=chordAt(e), set=tones(c), v=voicing(c);
    let m=song.key+set[0];while(m>47)m-=12;while(m<35)m+=12;
    mix(drive,note('synth',m+(e%2?12:0),eighth*.5),at(e),.3,0);
    mix(drive,hit(e%2?'shaker':'tom'),at(e),e%2?.5:.42,e%4?.3:-.3);
    mix(drive,hit('hat'),at(e)+eighth/2,.5,.4);
    mix(drive,note('xylo',v[[0,1,2,1][e%4]]+12,eighth*.8),at(e),.2,e%2?-.6:.6);
  }

  // ---- A room for everybody: echoes that run on across the end of the loop.
  const room=(t:Float32Array[],wet:number)=>{
    t.forEach((ch,side)=>{
      const dry=ch.slice();let low=0;
      for(const[ms,back]of[[29.7,.74],[37.1,.72],[41.1,.7],[43.7,.68]]){
        const d=Math.round((ms+side*1.3)*rate/1000), line=new Float32Array(d);let p=0;low=0;
        const lead=Math.min(length,rate|0);
        for(let i=-lead;i<length;i++){
          const x=dry[i<0?i+length:i], y=line[p];
          low+=(y-low)*.55;line[p]=x+low*back;if(++p===d)p=0;
          if(i>=0)ch[i]+=y*wet;
        }
      }
    });
  };
  room(lead,.075);room(base,.045);room(drums,.022);

  // The same balance and loudness in every song, a soft limit instead of hard edges.
  const level=(t:Float32Array[],want:number,most=9)=>{
    let sum=0,n=0;
    for(const ch of t)for(let i=0;i<length;i+=5){sum+=ch[i]*ch[i];n++;}
    const gain=Math.min(most,want/Math.sqrt(sum/n+1e-9));
    for(const ch of t)for(let i=0;i<length;i++)ch[i]=Math.tanh(ch[i]*gain);
  };
  level(base,.082);level(lead,.088);level(drums,.07,.9);level(drive,.05);
  return{rate,beats,base,lead,drums,drive};
}
