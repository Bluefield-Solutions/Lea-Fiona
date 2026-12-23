// The twenty friends: one lives in every world. All are painted here, round
// and with big eyes, about 40 pixels high, feet at 0,0, looking to the right.
type C=CanvasRenderingContext2D;
export interface Critter{name:string;kind:string;skin:string;deep:string;belly:string;likes:string}
export const critters:Critter[]=[
  {name:'Koko',kind:'Papagei',skin:'#ff6a4d',deep:'#b8242e',belly:'#ffd34f',likes:'ruft alles zweimal'},
  {name:'Knopf',kind:'Teddybär',skin:'#d9a066',deep:'#94602f',belly:'#f6ddb4',likes:'braucht viele Umarmungen'},
  {name:'Uli',kind:'Eule',skin:'#a9805a',deep:'#5f3f2b',belly:'#f0dcb8',likes:'ist nachts am liebsten wach'},
  {name:'Flatter',kind:'Fledermaus',skin:'#9072c9',deep:'#4d3583',belly:'#d8c6f5',likes:'schläft mit dem Kopf nach unten'},
  {name:'Wolli',kind:'Schäfchen',skin:'#ffffff',deep:'#b9c9e6',belly:'#ffd9c7',likes:'zählt sich selbst zum Einschlafen'},
  {name:'Panzi',kind:'Schildkröte',skin:'#7fce7b',deep:'#3d8a4b',belly:'#c98a4a',likes:'kommt an, nur etwas später'},
  {name:'Kimi',kind:'Koala',skin:'#aab4c4',deep:'#69748b',belly:'#f1f3f7',likes:'knabbert Eukalyptus'},
  {name:'Lodi',kind:'Feuersalamander',skin:'#ffb52e',deep:'#2f2740',belly:'#ffe08a',likes:'badet in heißem Wasser'},
  {name:'Pingo',kind:'Pinguin',skin:'#3d5678',deep:'#1f3049',belly:'#ffffff',likes:'rutscht auf dem Bauch'},
  {name:'Linchen',kind:'Gespenst',skin:'#f2f4ff',deep:'#a9b4e6',belly:'#ffffff',likes:'erschreckt sich vor sich selbst'},
  {name:'Okti',kind:'Krake',skin:'#ff85a9',deep:'#c23c74',belly:'#ffc7d9',likes:'winkt mit allen Armen'},
  {name:'Luna',kind:'Mondmaus',skin:'#d9deee',deep:'#8b95b8',belly:'#ffc5d6',likes:'sucht den Käsemond'},
  {name:'Stups',kind:'Igel',skin:'#e8bd8e',deep:'#6f4a31',belly:'#fbe6c8',likes:'hat immer einen Stift dabei'},
  {name:'Hopps',kind:'Frosch',skin:'#76d052',deep:'#36852f',belly:'#e4f7b0',likes:'springt vom Hochbalken'},
  {name:'Flitz',kind:'Eichhörnchen',skin:'#e5813e',deep:'#9c4517',belly:'#ffe6c4',likes:'kann nicht stillsitzen'},
  {name:'Bit',kind:'Roboter',skin:'#5fb4f0',deep:'#24608f',belly:'#dff3ff',likes:'rechnet beim Tanzen mit'},
  {name:'Smaragd',kind:'Drachenkind',skin:'#4fc98f',deep:'#1d7a5b',belly:'#f7ecab',likes:'kann noch kein Feuer spucken'},
  {name:'Mimi',kind:'Kätzchen',skin:'#ffb066',deep:'#c26a24',belly:'#fff3e2',likes:'schnurrt in jeder Tonart'},
  {name:'Rosalie',kind:'Flamingo',skin:'#ff94b8',deep:'#cf4a80',belly:'#ffd3e1',likes:'steht gern auf einem Bein'},
  {name:'Zapp',kind:'Alien',skin:'#a7e94f',deep:'#4f9420',belly:'#e2ffae',likes:'hat ein Auge auf alles'},
];
const line='#3a1c14';
const oval=(c:C,x:number,y:number,rx:number,ry:number,fill:string|CanvasGradient,stroke=true,turn=0)=>{
  c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,turn,0,7);c.fill();if(stroke)c.stroke();
};
const shape=(c:C,fill:string|CanvasGradient,draw:()=>void,stroke=true)=>{c.fillStyle=fill;c.beginPath();draw();c.closePath();c.fill();if(stroke)c.stroke();};
const round=(c:C,x:number,y:number,r:number,light:string,skin:string,deep:string)=>{
  const g=c.createRadialGradient(x-r*.3,y-r*.45,r*.1,x,y,r*1.25);g.addColorStop(0,light);g.addColorStop(.45,skin);g.addColorStop(1,deep);return g;
};
export interface Mood{/** Clock in ticks. */ t:number;/** Height above the floor. */ up?:number;/** 0 to 1. */ joy?:number;/** Moves the legs. */ walk?:number;dir?:number;/** Only the shape, in this colour. */ shade?:string}
const shades=new Map<string,HTMLCanvasElement>();
/** Friends who are still missing are shown as a shape only. */
function shape0(n:number,color:string){
  const id=n+color,old=shades.get(id);if(old)return old;
  const k=document.createElement('canvas');k.width=k.height=192;
  const c=k.getContext('2d')!;c.scale(3,3);critter(c,n,32,58,40,{t:20});
  c.globalCompositeOperation='source-in';c.fillStyle=color;c.fillRect(0,0,64,64);
  shades.set(id,k);return k;
}

export function critter(c:C,n:number,x:number,y:number,size:number,m:Mood){
  if(m.shade){
    const f=size/40;c.save();c.translate(x,y-(m.up??0));c.scale(m.dir??1,1);c.drawImage(shape0(n,m.shade),-32*f,-58*f,64*f,64*f);c.restore();return;
  }
  const k=critters[n],{t}=m,joy=m.joy??0,walk=m.walk??0,up=m.up??0,f=size/40;
  c.save();c.translate(x,y);
  c.save();c.scale(f,f);c.fillStyle='rgba(12,8,30,.24)';c.beginPath();c.ellipse(0,0,12*Math.max(.4,1-up*.012),3,0,0,7);c.fill();c.restore();
  // Squash and stretch: long in the air, broad on the floor.
  const breathe=Math.sin(t*.07+n)*.02,tall=1+(up?Math.min(.12,up*.006):-.05*joy*Math.abs(Math.sin(t*.2)))+breathe;
  c.scale(f*(m.dir??1)/Math.sqrt(tall),f*tall);c.translate(0,-up/f);
  c.lineWidth=1.7;c.strokeStyle=line;c.lineJoin=c.lineCap='round';
  paint(c,n,k,t,joy,walk,up>1);
  c.restore();
}
function eyes(c:C,x:number,y:number,gap:number,t:number,n:number,r=3.4,look=.9){
  const shut=(t+n*37)%190<6;
  for(const s of [-1,1]){
    const ex=x+s*gap;
    if(shut){c.beginPath();c.arc(ex,y,r*.8,.2,Math.PI-.2);c.stroke();continue;}
    oval(c,ex,y,r,r*1.18,'#fff',false);oval(c,ex+look,y+.3,r*.66,r*.86,'#2b1430',false);oval(c,ex+look+r*.22,y-r*.4,r*.24,r*.24,'#fff',false);
  }
}
function mouth(c:C,x:number,y:number,joy:number,w=3){
  if(joy>.3)shape(c,'#7a1d33',()=>{c.moveTo(x-w,y);c.quadraticCurveTo(x,y+w*1.9,x+w,y);});
  else{c.beginPath();c.moveTo(x-w*.8,y);c.quadraticCurveTo(x,y+w*.9,x+w*.8,y);c.stroke();}
}
const blush=(c:C,x:number,y:number,gap:number)=>{for(const s of [-1,1])oval(c,x+s*gap,y,2.2,1.3,'rgba(255,110,130,.5)',false);};
const feet=(c:C,color:string,w:number,walk:number,gap=5)=>{for(const s of [-1,1])oval(c,s*gap+1,-2.4-Math.max(0,s*Math.sin(walk))*3.4,w,2.7,color);};
const arms=(c:C,color:string,y:number,gap:number,joy:number,t:number,len=7)=>{
  for(const s of [-1,1]){c.save();c.translate(s*gap,y);c.rotate(s*(-.35-joy*(1.75+.35*Math.sin(t*.35+s))));oval(c,0,len*.6,2.9,len*.72,color);c.restore();}
};

function paint(c:C,n:number,k:Critter,t:number,joy:number,walk:number,air:boolean){
  const wave=Math.sin(t*.16+n),flap=air||joy>.3?Math.sin(t*.8):wave*.25;
  const body=(x:number,y:number,rx:number,ry:number)=>oval(c,x,y,rx,ry,round(c,x,y,Math.max(rx,ry),k.belly,k.skin,k.deep));
  switch(n){
    case 0:{ // parrot
      shape(c,k.deep,()=>{c.moveTo(-6,-10);c.lineTo(-17,-1+wave);c.lineTo(-13,1);c.lineTo(-3,-6);});
      feet(c,'#f0a030',2.8,walk,3.5);body(0,-15,10,12);oval(c,3,-11,6,7.6,k.belly,false);
      c.save();c.translate(-3,-17);c.rotate(.5-flap*.8);oval(c,-5,3,8,4.4,'#2fae7d',true,.6);c.restore();
      body(2,-27,9.4,9);for(let i=0;i<3;i++)shape(c,['#ffd34f','#2fae7d','#4aa3ff'][i],()=>{c.moveTo(-1-i*2.6,-34);c.quadraticCurveTo(-6-i*4,-44+i*2+wave,-9-i*3,-39+i*3);c.lineTo(-4-i*2,-32);});
      oval(c,5,-28,6,6.4,'#fff',false);eyes(c,4,-28.5,3.4,t,n,3);shape(c,'#f7b733',()=>{c.moveTo(9,-29);c.quadraticCurveTo(18,-28,13,-20);c.quadraticCurveTo(11,-23,8,-23);});break;}
    case 1:{ // teddy
      feet(c,k.deep,4.4,walk);arms(c,k.skin,-16,9,joy,t);body(0,-11,10,9.6);oval(c,1,-10,6,6.4,k.belly,false);
      for(const s of [-1,1]){body(s*8.6,-34,4.6,4.6);oval(c,s*8.6,-33.6,2.4,2.4,k.belly,false);}
      body(0,-26,11.6,10.4);oval(c,2.5,-22.4,5.4,4.2,k.belly,false);eyes(c,1.5,-27.6,5,t,n,2.7);oval(c,2.8,-24.4,2,1.5,line,false);mouth(c,2.8,-21.6,joy,2.4);blush(c,2,-23,8.4);
      shape(c,'#e8455a',()=>{c.moveTo(0,-15);c.lineTo(-6,-18.5);c.lineTo(-6,-12);c.lineTo(0,-15);c.lineTo(6,-12);c.lineTo(6,-18.5);});break;}
    case 2:{ // owl
      feet(c,'#e6962e',3,walk,4);for(const s of [-1,1]){c.save();c.translate(s*10,-20);c.rotate(s*(-.15-Math.abs(flap)*.9*(joy>.3||air?1:.1)));oval(c,s*1.4,7,4,9.6,k.deep);c.restore();}
      body(0,-17,12,15.6);oval(c,0,-10.5,7.4,8,k.belly,false);c.strokeStyle='#c9a26d';for(let r=0;r<3;r++)for(let i=-1;i<2;i++){c.beginPath();c.arc(i*4,-14+r*3.6,1.7,.3,2.8);c.stroke();}c.strokeStyle=line;
      for(const s of [-1,1])shape(c,k.deep,()=>{c.moveTo(s*3,-31);c.lineTo(s*11.4,-38);c.lineTo(s*11,-27);});
      for(const s of [-1,1])oval(c,s*5,-24,5.6,5.8,k.belly);eyes(c,0,-24,5,t,n,3.6);shape(c,'#f0a030',()=>{c.moveTo(-2.2,-21);c.lineTo(2.2,-21);c.lineTo(0,-16.6);});break;}
    case 3:{ // bat
      for(const s of [-1,1]){c.save();c.translate(s*7,-20);c.rotate(s*(-.1+flap*.55));shape(c,k.deep,()=>{c.moveTo(0,-3);c.quadraticCurveTo(s*13,-14,s*19,-3);c.quadraticCurveTo(s*14,-3,s*13,3);c.quadraticCurveTo(s*8,-.5,s*6,6);c.lineTo(0,6);});c.restore();}
      feet(c,k.deep,2.6,walk,3.4);body(0,-16,9.6,11.6);oval(c,1,-12,5.6,6.4,k.belly,false);
      for(const s of [-1,1])shape(c,k.skin,()=>{c.moveTo(s*2,-28);c.lineTo(s*8.4,-39);c.lineTo(s*10,-25);});body(0,-25,10,8.8);
      eyes(c,1,-26,4.4,t,n);mouth(c,1.6,-20.8,joy,2.8);shape(c,'#fff',()=>{c.moveTo(3,-20.4);c.lineTo(4.6,-20.6);c.lineTo(4,-18);},false);blush(c,1,-21.6,7);break;}
    case 4:{ // lamb
      feet(c,'#6b5a66',2.6,walk,5.4);const puff=(x:number,y:number,r:number)=>oval(c,x,y,r,r,round(c,x,y,r,'#ffffff',k.skin,k.deep));
      for(const [x,y,r] of [[-11,-13,6],[-7,-8,5.4],[7,-8,5.4],[10,-14,5.6],[-6,-20,6.4],[4,-20,6.4]])puff(x,y,r);oval(c,0,-14,11,8.6,'#fdfdff',false);
      oval(c,-3.6,-26,4.4,2.6,k.belly,true,-.5);oval(c,15.5,-26,4.4,2.6,k.belly,true,.5);oval(c,6,-24.4,8.2,8.6,round(c,6,-24,9,'#fff0e6',k.belly,'#e6a893'));
      for(const [x,y,r] of [[1,-32,4],[6,-34,4.4],[11,-32,4]])puff(x,y,r);eyes(c,7,-25,3.6,t,n,2.9);mouth(c,7.4,-19.4,joy,2);blush(c,7,-20.6,5.8);break;}
    case 5:{ // turtle
      feet(c,k.deep,3.6,walk,7);shape(c,k.skin,()=>{c.moveTo(-12,-6);c.lineTo(-18,-3+wave*.5);c.lineTo(-11,-2);});
      body(12,-19,7.6,7.6);eyes(c,13.4,-20.6,3,t,n,2.8);mouth(c,14.6,-15.6,joy,2);
      shape(c,round(c,-2,-15,15,'#efc07a',k.belly,'#7a4a22'),()=>{c.moveTo(-15,-6);c.bezierCurveTo(-16,-30,12,-30,12,-6);c.quadraticCurveTo(-2,-2,-15,-6);});
      c.strokeStyle='#7a4a22';c.beginPath();c.moveTo(-2,-23.6);c.lineTo(-7,-15);c.lineTo(-3,-8);c.lineTo(4,-8);c.lineTo(7,-15);c.closePath();c.moveTo(-7,-15);c.lineTo(-13,-13);c.moveTo(7,-15);c.lineTo(11,-13);c.stroke();c.strokeStyle=line;break;}
    case 6:{ // koala
      feet(c,k.deep,4,walk);arms(c,k.skin,-16,9,joy,t);body(0,-11.4,9.6,9.4);oval(c,1,-10,5.8,6.6,k.belly,false);
      for(const s of [-1,1]){body(s*11,-31,6.6,6.4);oval(c,s*11,-30.4,3.8,3.8,'#f7c6cf',false);}body(0,-25.4,11,10);
      eyes(c,1.4,-27,5.2,t,n,2.7);oval(c,2.4,-23.4,2.9,3.9,'#33303f',false);oval(c,1.8,-25,1,1.2,'#7f7b90',false);mouth(c,2.4,-18.8,joy,2.2);blush(c,1.6,-21.6,8);
      c.strokeStyle='#3d8a4b';c.beginPath();c.moveTo(6,-18);c.lineTo(12,-20);c.stroke();c.strokeStyle=line;oval(c,14,-21,3.4,1.7,'#6fc25e',true,-.4);break;}
    case 7:{ // salamander
      shape(c,k.deep,()=>{c.moveTo(-6,-9);c.quadraticCurveTo(-18,-8,-17,-18+wave*2);c.quadraticCurveTo(-13,-12,-5,-3);});
      feet(c,k.deep,3.4,walk,6);arms(c,k.deep,-14,9,joy,t,6);body(0,-12,9.4,10);oval(c,1.4,-10,5.4,6.8,k.belly,false);
      shape(c,'#ff6a2a',()=>{c.moveTo(-6,-32);c.quadraticCurveTo(-7,-42+wave,0,-41);c.quadraticCurveTo(1,-45,6,-41);c.quadraticCurveTo(8,-36,5,-32);});
      oval(c,0,-26,12,9.4,round(c,0,-26,13,'#ffe08a',k.skin,'#d4701a'));for(const [x,y,r] of [[-7,-31,2.4],[-9,-24,1.9],[-3,-33.4,1.7]])oval(c,x,y,r,r*.8,k.deep,false);
      eyes(c,3,-28,5,t,n,3.4);mouth(c,4,-21.4,joy,3.6);blush(c,3.4,-22.8,8);break;}
    case 8:{ // penguin
      feet(c,'#f5a031',4,walk,4.6);for(const s of [-1,1]){c.save();c.translate(s*10,-20);c.rotate(s*(-.25-joy*1.3-Math.abs(flap)*.4*joy));oval(c,0,6.4,3,8.4,k.deep);c.restore();}
      body(0,-17,11.4,15.4);oval(c,2,-12.6,8,10.4,k.belly,false);oval(c,-1.4,-24.6,5,5.4,k.belly,false);oval(c,6.4,-24.6,4.8,5.4,k.belly,false);
      eyes(c,2.6,-25.4,3.8,t,n,2.7);shape(c,'#f5a031',()=>{c.moveTo(1,-22);c.lineTo(8.6,-20.4);c.lineTo(1.4,-18.2);});blush(c,2.6,-19.4,7);
      shape(c,'#e8455a',()=>{c.moveTo(-10.6,-16.4);c.quadraticCurveTo(1,-12,11.4,-16.6);c.lineTo(11.6,-13.4);c.quadraticCurveTo(1,-9,-10.8,-13);});shape(c,'#e8455a',()=>{c.moveTo(-7,-12.8);c.lineTo(-11,-4+wave);c.lineTo(-6,-3.6+wave);c.lineTo(-3.4,-11.6);});break;}
    case 9:{ // ghost
      const sway=wave*1.4;shape(c,round(c,0,-22,17,'#ffffff',k.skin,k.deep),()=>{c.moveTo(-12,-4);c.bezierCurveTo(-14,-26,-10,-38,1,-38);c.bezierCurveTo(12,-38,14,-24,12,-4);c.quadraticCurveTo(9+sway,-9,6,-3);c.quadraticCurveTo(3+sway,-8,0,-3);c.quadraticCurveTo(-3+sway,-8,-6,-3);c.quadraticCurveTo(-9+sway,-9,-12,-4);});
      for(const s of [-1,1]){c.save();c.translate(s*11,-19);c.rotate(s*(-1.2-joy*.9+wave*.12));oval(c,0,3.4,2.7,5,k.skin);c.restore();}
      eyes(c,1.6,-26.6,4.4,t,n,3.6);oval(c,2,-18.6,2.2,joy>.3?3.4:1.8,'#7a1d33',false);blush(c,1.6,-20.6,7.6);shape(c,'#ff85a9',()=>{c.moveTo(-5,-36);c.lineTo(-11,-40.6);c.lineTo(-11.6,-33);c.lineTo(-5,-36);c.lineTo(-1,-33);c.lineTo(-.4,-40.4);});break;}
    case 10:{ // octopus
      for(let i=0;i<6;i++){const x=-10+i*4,b=Math.sin(t*.2+i*1.1+walk)*2.4;c.lineWidth=6.4;c.beginPath();c.moveTo(x*.75,-12);c.quadraticCurveTo(x*1.2,-5,x*1.34+b,-2.6);c.stroke();c.strokeStyle=k.skin;c.lineWidth=3.6;c.stroke();c.strokeStyle=line;c.lineWidth=1.7;}
      if(joy>.3)for(const s of [-1,1]){c.lineWidth=6;c.beginPath();c.moveTo(s*9,-15);c.quadraticCurveTo(s*17,-16,s*(16+wave*2),-28);c.stroke();c.strokeStyle=k.skin;c.lineWidth=3.2;c.stroke();c.strokeStyle=line;c.lineWidth=1.7;}
      body(0,-23,13,13.6);eyes(c,1.6,-24,5,t,n,3.8);mouth(c,2,-16.6,joy,3);blush(c,1.6,-18.6,8.8);for(const [x,y] of [[-6,-32],[-1,-34],[-9,-28]])oval(c,x,y,1.4,1.1,k.belly,false);break;}
    case 11:{ // moon mouse
      c.lineWidth=2.2;c.strokeStyle='#e08ba6';c.beginPath();c.moveTo(-8,-6);c.quadraticCurveTo(-19,-4,-17,-16+wave*2);c.stroke();c.strokeStyle=line;c.lineWidth=1.7;
      feet(c,k.belly,3.4,walk,4.4);arms(c,k.skin,-15,7.4,joy,t,6);body(0,-10.6,8.4,8.8);
      for(const s of [-1,1]){body(s*9.6,-33,7,7);oval(c,s*9.6,-32.6,4.6,4.6,k.belly,false);}body(0,-23.6,10,8.8);eyes(c,2,-25,4.4,t,n,3);oval(c,8.6,-21.4,1.8,1.5,'#e0567f');mouth(c,4,-19,joy,2.2);
      c.strokeStyle='rgba(210,240,255,.9)';c.fillStyle='rgba(180,225,255,.14)';c.beginPath();c.arc(0,-26,17,0,7);c.fill();c.stroke();c.strokeStyle='#fff';c.beginPath();c.arc(0,-26,13.6,3.6,4.5);c.stroke();c.strokeStyle=line;break;}
    case 12:{ // hedgehog
      shape(c,round(c,-4,-18,18,'#a57550',k.deep,'#43281a'),()=>{c.moveTo(4,-34);for(let i=0;i<=9;i++){const a=-1.25-i*.36,r=i%2?17:21.5;c.lineTo(-1+Math.cos(a)*r,-16+Math.sin(a)*r*.95);}c.lineTo(4,-4);});
      feet(c,k.skin,3.4,walk,4.4);body(3,-11,8.4,8.8);shape(c,round(c,5,-23,11,'#fff0d8',k.skin,'#b9834f'),()=>{c.moveTo(-3,-29);c.quadraticCurveTo(5,-36,10,-27);c.quadraticCurveTo(12,-23.4,17,-22);c.quadraticCurveTo(12,-16,3,-16);c.quadraticCurveTo(-5,-20,-3,-29);});
      oval(c,16.8,-22,2.1,1.9,line,false);eyes(c,5.6,-25.4,3.4,t,n,2.9);mouth(c,8.6,-18.8,joy,2.2);arms(c,k.skin,-14,7.4,joy,t,5.4);
      c.save();c.translate(-8,-31);c.rotate(-.5);shape(c,'#ffd34f',()=>c.rect(-1.8,-9,3.6,11));shape(c,'#f6ddb4',()=>{c.moveTo(-1.8,-9);c.lineTo(1.8,-9);c.lineTo(0,-13);});c.restore();break;}
    case 13:{ // frog
      const knee=air?6:0;for(const s of [-1,1]){oval(c,s*9,-5-knee*.4,5,5.4+knee*.4,k.skin);oval(c,s*(9+knee*.6),-2.2,5.6,2.4,k.deep);}arms(c,k.skin,-12,8,joy,t,6);
      body(0,-11,9.4,9.4);oval(c,0,-9,6.2,6.6,k.belly,false);body(0,-22,12,8.4);for(const s of [-1,1])body(s*6.4,-29,5.4,5.4);eyes(c,0,-29.4,6.4,t,n,3.7,.7);
      c.beginPath();c.moveTo(-6,-20.4);c.quadraticCurveTo(1,-14.6-joy,8,-20.4);if(joy>.3){c.closePath();c.fillStyle='#7a1d33';c.fill();}c.stroke();blush(c,.6,-20.4,9);
      shape(c,'#4aa3ff',()=>c.rect(-11.4,-27.6,22.8,2.6));break;}
    case 14:{ // squirrel
      shape(c,round(c,-13,-20,14,'#ffc48a',k.skin,k.deep),()=>{c.moveTo(-5,-4);c.bezierCurveTo(-19,-4,-21,-20,-16,-29+wave);c.bezierCurveTo(-13,-40+wave,-1,-37,-5,-30);c.bezierCurveTo(-9,-24,-4,-18,-3,-10);});
      feet(c,k.deep,3.8,walk,4.4);arms(c,k.skin,-15,7.6,joy,t,6);body(1,-11,8.6,9);oval(c,2.4,-9.6,5.2,6.4,k.belly,false);
      for(const s of [-1,1])shape(c,k.skin,()=>{c.moveTo(2+s*2.6,-31);c.lineTo(2+s*8.6,-40);c.lineTo(2+s*9,-28);});body(2,-24.6,10,8.8);oval(c,5.4,-20.8,5.6,4,k.belly,false);eyes(c,4,-26,4.2,t,n,3.2);oval(c,6.4,-22.6,1.7,1.3,line,false);mouth(c,6.2,-20,joy,2.2);
      shape(c,'#fff',()=>c.rect(5,-19.6,2.6,2.4),false);break;}
    case 15:{ // robot
      for(const s of [-1,1]){const l=Math.max(0,s*Math.sin(walk))*3;shape(c,k.deep,()=>c.roundRect(s*5-3,-6-l,7,5.6,2));}arms(c,'#c7d6e4',-15,10.4,joy,t,6);
      shape(c,round(c,0,-14,14,k.belly,k.skin,k.deep),()=>c.roundRect(-9.6,-20,19.2,15.4,4));for(let i=0;i<3;i++)oval(c,-4.4+i*4.4,-11,1.5,1.5,['#ff5f6d','#ffd34f','#66e08a'][(i+Math.floor(t/14))%3],false);
      c.beginPath();c.moveTo(0,-37);c.lineTo(0,-42);c.stroke();oval(c,0,-43,2.4,2.4,t%50<25?'#ffd34f':'#ff8b3d');
      shape(c,round(c,0,-29,16,k.belly,k.skin,k.deep),()=>c.roundRect(-13,-38,26,17,6));shape(c,'#12263f',()=>c.roundRect(-9.6,-35,19.6,10.8,4));
      const shut=(t+90)%180<6;for(const s of [-1,1])oval(c,1+s*4.4,-30,2.3,shut?.5:3,'#7ff0ff',false);c.strokeStyle='#7ff0ff';c.beginPath();c.arc(1,-27.8,joy>.3?3:2,.3,2.84);c.stroke();c.strokeStyle=line;break;}
    case 16:{ // little dragon
      shape(c,k.skin,()=>{c.moveTo(-6,-8);c.quadraticCurveTo(-16,-6,-19,-14+wave*2);c.lineTo(-14,-14+wave);c.quadraticCurveTo(-12,-12,-5,-13);});
      c.save();c.translate(-6,-19);c.rotate(-.3+flap*.6);shape(c,'#ffb84f',()=>{c.moveTo(0,0);c.quadraticCurveTo(-6,-14,-15,-12);c.quadraticCurveTo(-10,-7,-12,-2);c.quadraticCurveTo(-7,-4,0,4);});c.restore();
      feet(c,k.deep,4,walk);arms(c,k.skin,-14,8.4,joy,t,5.4);body(0,-11.6,9.6,9.8);oval(c,1.6,-10,6,7,k.belly,false);
      for(let i=0;i<4;i++)shape(c,'#ffb84f',()=>{const y=-35+i*5,x=-8.6-i*.8+(i?0:3);c.moveTo(x,y-1);c.lineTo(x-5,y+1);c.lineTo(x+.6,y+4);});for(const s of [-1,1])shape(c,k.belly,()=>{c.moveTo(1+s*4-1.6,-33);c.lineTo(1+s*5.6,-39);c.lineTo(1+s*4+2,-32);});
      body(1,-25.4,10.8,9.2);oval(c,7,-21.8,5.6,4.4,k.skin,false);eyes(c,3.4,-27.6,4.6,t,n,3.5);for(const s of [0,3])oval(c,8+s,-23.6,.8,1,k.deep,false);mouth(c,7,-20.2,joy,3);break;}
    case 17:{ // kitten
      c.lineWidth=6.4;c.beginPath();c.moveTo(-7,-7);c.quadraticCurveTo(-18,-7,-15,-21+wave*3);c.stroke();c.strokeStyle=k.skin;c.lineWidth=3.4;c.stroke();c.strokeStyle=line;c.lineWidth=1.7;
      feet(c,k.belly,3.6,walk,4.4);arms(c,k.skin,-15,7.8,joy,t,6);body(0,-11,8.8,9);oval(c,1.4,-9.6,5,6.4,k.belly,false);
      for(const s of [-1,1])shape(c,k.skin,()=>{c.moveTo(s*2.6,-32);c.lineTo(s*10.4,-39.6);c.lineTo(s*11.4,-25);});body(0,-24.6,11.4,9.4);c.strokeStyle=k.deep;for(const x of [-3,0,3]){c.beginPath();c.moveTo(x,-33.4);c.lineTo(x,-30.4);c.stroke();}c.strokeStyle=line;
      oval(c,2,-20.4,5.6,3.8,k.belly,false);eyes(c,1.6,-26,4.8,t,n,3.3);oval(c,2.2,-22.6,1.5,1.1,'#e0567f',false);mouth(c,2.2,-20.8,joy,2.2);c.lineWidth=1;for(const s of [-1,1])for(const d of [0,2.4]){c.beginPath();c.moveTo(2+s*6,-21+d);c.lineTo(2+s*13,-22.4+d*1.8);c.stroke();}c.lineWidth=1.7;
      shape(c,'#4aa3ff',()=>c.roundRect(-6.6,-17.4,14,2.8,1.4));oval(c,1,-14,1.9,1.9,'#ffd34f');break;}
    case 18:{ // flamingo
      c.lineWidth=2.6;c.strokeStyle=k.deep;const l=Math.sin(walk)*3;c.beginPath();c.moveTo(-1,-16);c.lineTo(l,-1.4);c.lineTo(l+4,-1.4);c.moveTo(1,-16);if(walk||joy>.3){c.lineTo(4-l,-8);c.lineTo(1-l,-3);}else{c.lineTo(6,-9);c.lineTo(0,-7);}c.stroke();
      c.strokeStyle=line;c.lineWidth=7.4;c.beginPath();c.moveTo(6,-20);c.bezierCurveTo(16,-22,4,-31,9,-36);c.stroke();c.strokeStyle=k.skin;c.lineWidth=4.4;c.stroke();c.strokeStyle=line;c.lineWidth=1.7;
      body(-1,-20,10.4,7.8);c.save();c.translate(-3,-21);c.rotate(-.1-flap*.5);oval(c,-3,1,8.4,4.8,k.deep,true,.2);c.restore();body(10,-37,6.4,6);eyes(c,11,-38,2.4,t,n,2.4,.6);
      shape(c,'#fff1e0',()=>{c.moveTo(14.6,-39);c.quadraticCurveTo(22,-37,19,-30);c.quadraticCurveTo(17,-34,13.6,-33.6);});oval(c,18.8,-32,1.7,2.4,line,false);shape(c,'#ffd34f',()=>{c.moveTo(5,-42);c.quadraticCurveTo(10,-48,15,-42);c.closePath();});break;}
    default:{ // alien
      feet(c,k.deep,3.8,walk);arms(c,k.skin,-15,8.4,joy,t,7);body(0,-11.4,8.8,9.2);oval(c,1,-9.8,5.4,6.4,k.belly,false);
      for(const s of [-1,1]){c.beginPath();c.moveTo(s*4,-34);c.quadraticCurveTo(s*5,-41,s*9+wave,-42);c.stroke();oval(c,s*9+wave,-43,2.6,2.6,'#ff7ad0');}
      body(0,-26,12.4,10.4);const shut=(t+40)%200<6;if(shut){c.beginPath();c.arc(1.4,-27,6,.2,2.94);c.stroke();}else{oval(c,1.4,-27.6,6.6,7,'#fff');oval(c,2.8,-27.2,3.8,4.6,'#6a35c9',false);oval(c,3,-27,2,2.8,'#22103d',false);oval(c,4.2,-29.2,1.3,1.3,'#fff',false);}
      mouth(c,2,-19,joy,3.2);blush(c,1.4,-21,9);for(const [x,y] of [[-9,-31],[-7,-34.4],[-10.6,-27.4]])oval(c,x,y,1.3,1.1,k.deep,false);}
  }
}
