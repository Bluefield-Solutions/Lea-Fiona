import type { Camera } from '../camera';
import type { ThemeName } from '../constants';
import { LOOKS } from './look';
import { palettes } from './scenery';

type Ctx=CanvasRenderingContext2D;
const hash=(i:number)=>{const v=Math.sin(i*37.31+8.41)*417.19;return v-Math.floor(v);};

/** Lay a painted band along the walking line. Flat runs are one piece, on hills
 *  the band is sheared in short pieces, so the slope is a line and not a stair. */
export function ribbon(c:Ctx,cam:Camera,img:CanvasImageSource,sx:number,sy:number,sw:number,sh:number,
  period:number,deep:number,soil:string,left:number,right:number,bottom:number,surface:(x:number)=>number,
  viewA=left,viewB=right){
  const unit=sw/period;
  right=Math.min(right,viewB);
  for(let x=Math.max(left,Math.floor(viewA/4)*4);x<right;){
    const y=surface(x),u=x%period,mirror=Math.floor(x/period)%2===1;
    const limit=Math.min(right-x,period-u);
    let span=Math.min(4,limit);
    if(surface(x+span)===y)while(span<limit&&surface(x+Math.min(limit,span+4))===y)span=Math.min(limit,span+4);
    const slope=(surface(x+span)-y)/span,h=bottom-y,d=Math.min(deep,h);
    // A hair of overlap closes the joint between two pieces.
    const over=x+span<right?.6:0,wide=Math.min(span+over,mirror?u+span+over:period);
    const from=mirror?Math.max(0,period-u-wide):u,cut=Math.min(wide,mirror?period-u:period-from);
    c.save();
    c.transform(1,slope,0,1,x-cam.x,y-cam.y);
    c.fillStyle=soil;
    if(h>d*2)c.fillRect(0,d*2-1,cut,h-d*2+1+Math.abs(slope*span));
    if(mirror){c.translate(cut,0);c.scale(-1,1);}
    c.drawImage(img,sx+from*unit,sy,cut*unit,sh*d/deep,0,0,cut,d);
    if(h>d){
      // Under a hill the strip goes on, folded back and ever darker.
      c.save();c.translate(0,d*2);c.scale(1,-1);
      c.drawImage(img,sx+from*unit,sy,cut*unit,sh*d/deep,0,0,cut,d+.6);c.restore();
      const dark=c.createLinearGradient(0,deep*.62,0,deep*1.75);
      dark.addColorStop(0,soil+'00');dark.addColorStop(.42,soil+'9c');dark.addColorStop(1,soil);
      c.fillStyle=dark;c.fillRect(0,deep*.62,cut,h-deep*.62+Math.abs(slope*span));
    }
    c.restore();
    x+=span;
  }
}

/** The soil sinks into the dark below the strip. */
export function sink(c:Ctx,cam:Camera,left:number,right:number,bottom:number,soil:string,high:number){
  const y=bottom-cam.y,g=c.createLinearGradient(0,y-high,0,y);
  g.addColorStop(0,soil+'00');g.addColorStop(1,soil);
  c.fillStyle=g;c.fillRect(left-cam.x,y-high,right-left,high);
}

/** The walking edge: bright on top, a dark contour below. Same in every world. */
export function edge(c:Ctx,theme:ThemeName,x0:number,x1:number,yAt:(x:number)=>number,viewA=x0,viewB=x1){
  const look=LOOKS[theme],kind=palettes[theme].material;
  const grown=theme==='jungle'||theme==='forest'||theme==='bluefield'||theme==='vacation';
  const a0=x0,b0=x1;
  // The first place of an even row that lies in the view.
  const from=(start:number,step:number)=>start+Math.max(0,Math.ceil((viewA-start)/step))*step;
  x0=from(x0,2);x1=Math.min(x1,viewB);
  const line=(off:number,width:number,color:string,alpha:number)=>{
    c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    for(let x=x0;x<=x1;x+=2){if(x===x0)c.moveTo(x,yAt(x)+off);else c.lineTo(x,yAt(x)+off);}
    c.lineTo(x1,yAt(x1)+off);c.stroke();
  };
  c.save();c.lineJoin='round';c.lineCap='butt';
  if(grown){
    // Blades of grass catch the light along the edge.
    line(4,7,look.edge,.16);line(1.6,3,look.edge,.42);
    for(const back of [true,false])for(let x=from(a0+2,back?2.6:3.7);x<Math.min(b0-2,viewB);x+=back?2.6:3.7){
      const a=hash(x+(back?.5:0)),y=yAt(x),high=2+a*(back?4.6:3.4),lean=(hash(x+9)-.5)*4;
      c.globalAlpha=back?.9:.95;c.fillStyle=back?look.line:a>.45?look.edge:'#8ccc3a';
      c.beginPath();c.moveTo(x-1.3,y+2.4);c.quadraticCurveTo(x+lean*.2,y-high*.4,x+lean,y-high+(back?-.6:.8));
      c.quadraticCurveTo(x+1.2+lean*.3,y-high*.2,x+1.3,y+2.4);c.fill();
    }
    line(7.4,1.6,look.line,.34);
  }else{
    line(7,9,look.edge,.13);
    // White clouds in front of white clouds: a stronger line, closer to the edge.
    if(look===LOOKS.sky)line(4.1,2.6,look.line,.8);else line(5.4,2.6,look.line,.5);line(1.3,2.6,look.edge,.96);
    for(let x=from(a0+6,9);x<Math.min(b0-6,viewB);x+=9){
      const a=hash(x),y=yAt(x);
      if(a<.52)continue;
      c.globalAlpha=.5+a*.4;c.fillStyle=look.edge;
      if(kind==='thread'){c.beginPath();c.ellipse(x,y-.6,3+a*3,1.8+a,0,0,Math.PI*2);c.fill();}
      else{c.beginPath();c.ellipse(x,y+3.4+a*3,1+a*1.6,.8,.2,0,Math.PI*2);c.fill();}
    }
  }
  c.restore();
}

/** The same edge on ledges, steps and moving platforms. */
export function lip(c:Ctx,theme:ThemeName,x:number,y:number,w:number,r=3){
  const look=LOOKS[theme];
  c.save();c.beginPath();c.roundRect(x,y,w,5.6,[r,r,0,0]);c.clip();
  c.fillStyle=look.edge;c.globalAlpha=.96;c.fillRect(x,y,w,2.5);
  c.globalAlpha=.2;c.fillRect(x,y+2.5,w,3);
  c.fillStyle=look.line;c.globalAlpha=.42;c.fillRect(x,y+3.9,w,1.4);
  c.restore();
}
