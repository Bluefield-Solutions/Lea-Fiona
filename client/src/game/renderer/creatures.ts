import steps from '@assets/crew-steps10.webp';
import {KANGAROO_JUMP_INTERVAL} from '../constants';
import shells from '@assets/crew-shells8.webp';
import fauna from '@assets/crew-fauna8.webp';
import forest from '@assets/crew-beasts8.webp';
import magic from '@assets/crew-myths8.webp';
import type { Renderer } from '../renderer';
import type { Entity } from '../entities';
import {MOUSE_DIVE_FRAMES,MOUSE_POP_FRAMES} from '../constants';

// Tightly packed, equal cells. Restore each sprite's native aspect ratio.
const ratios=[
  1.03,1.27,3.03,1.02,1.35,2.12,1.13,1.04,1.55,1.53,1.07,1.55,1.17,1.23,.98,1.42,
  .88,.9,.84,1.03,.99,1.16,1.22,1.12,1.25,1.13,1.04,.96,1.01,.79,.99,1.06,
  .93,1.16,1.11,1.03,1.08,1.05,.95,.98,1.1,1.23,1.4,1.13,.79,.97,.96,.98,
  1.15,.97,1.13,.98,1.22,1.1,1.24,1.07,1.13,.92,1.05,.9,1.26,1.04,1.08,1.11,
  .93,.94,.95,.96,1.19,1.12,1.31,1.16,1.41,1.39,1.42,1.41,1.12,1.5,2.09,1.4
];
const sheets=[fauna,forest,magic,shells,steps].map(src=>{
  if(typeof Image==='undefined')return;
  const img=new Image();img.src=src;return img;
});
type Actor=Entity & {
  isShell?:boolean; shellMoving?:boolean; isDead?:boolean; animState?:number;
  windupTimer?:number; hp?:number; maxHp?:number; hitsTaken?:number; stunTimer?:number;
  isAngry?:boolean; hidden?:boolean; teleportAlpha?:number; castTimer?:number;
  webLength?:number; isLit?:boolean; fuseFraction?:number; roll?:number; rearing?:boolean;
  burrow?:number; burrowTimer?:number; charging?:boolean; blockFlash?:number;
  jumpTimer?:number; blueTongue?:boolean; hitStun?:number; deadTimer?:number;
};
const base:Partial<Record<Entity['type'],number>>={
  snake_boss:3, turtle:8, hornet:10, spider:11, jellyfish:14, deer:16, deer_brown:17,
  deer_boss:18, mouse:21, sheep:23, crab:24, seagull:25, ape:26, rat_boss:28,
  trash_can:29, chargin_chuck:30, yeti:32, lava_slime:33, big_boo:37, knight:38,
  wizard:39, mini_ufo:40, bomb_omb:44
};
const shellStyle:Record<string,number>={
  plush:48,forest:50,sky:52,volcano:54,ice:56,castle:58,trampoline:60,space:60
};
function skin(theme:string,e:Actor) {
  if(theme==='australia'){
    const footfall=Math.floor(e.frame/6)%4;
    if(e.type==='kangaroo'){
      if(!e.onGround)return e.velY < -3 ? 69 : e.velY < 3 ? 70 : 71;
      return (e.jumpTimer??0)>KANGAROO_JUMP_INTERVAL-7 ? 68 : 64+footfall;
    }
    if(e.type==='goomba')return 72+footfall;
    if(e.type==='banzai_bill')return 76+[0,1,2,3,2,1][Math.floor(e.frame/4)%6];
  }
  switch(e.type) {
    case 'goomba': return theme==='vacation'?31:undefined;
    case 'kangaroo': return 20;
    case 'snake': return e.blueTongue?5:2;
    case 'bat': return theme==='plush'?22:theme==='sky'||theme==='forest'?19:undefined;
    case 'koopa':
      if(theme==='jungle')return;
      if(theme==='australia')return e.isShell?62:7;
      if(theme==='bluefield')return e.isShell?61:42;
      return (shellStyle[theme]??8)+(e.isShell?1:0);
    case 'banzai_bill': return theme==='volcano'?34:theme==='ice'?35:
      theme==='beach'?25:theme==='sky'?19:41;
    case 'spike_ball': return theme==='volcano'?47:theme==='space'?46:45;
    case 'fish':return 13;
    case 'ghost':return theme==='space'?40:36;
    case 'boss':return theme==='bluefield'?43:undefined;
    case 'piranha':return theme==='cave'?27:undefined;
    default:return base[e.type];
  }
}

export function drawCreature(r:Renderer,e:Actor,x:number,y:number,launch=0) {
  const id=skin(r.currentTheme,e);
  if(id===undefined)return false;
  const img=sheets[id>>4];
  if(!img?.naturalWidth)return false;
  if(e.burrow===2&&!launch)return true;
  const c=r.ctx,t=r.poseTime,w=e.width,h=e.height,dead=e.isDead&&!launch;
  const air=id>=76||[6,19,22,25,34,35,36,37,40,41].includes(id);
  const flying=air||e.type==='hornet'||e.type==='seagull';
  const walking=!dead&&!air&&e.onGround&&!e.isShell&&Math.abs(e.velX)>.1;
  // A change of speed must not abruptly rewind the walk cycle.
  const frame = e.frame - (r.time - t);
  const phase=frame*(e.type==='crab'?.32:.245);
  const glide=flying&&!dead&&!launch ? Math.sin(frame*.22)*1.8 : 0;
  const step=walking ? Math.sin(phase) : Math.sin(t*.14+e.x*.015);
  const push=walking ? Math.abs(Math.sin(phase)) : 0;
  const ready=e.animState===1||e.rearing||!!e.windupTimer||e.castTimer!==undefined&&e.castTimer<30;
  const roll=e.type==='spike_ball'||e.isShell&&e.shellMoving;
  const roo=id>=64&&id<72;
  const dh=h*(dead ? .32 : roo ? [1,.99,1,.96,.83,.94,.82,.86][id-64] :
    id>=76 ? 1.24/ratios[id] : 1.01+push*.045+(air ? .04 : .014)*step+(ready ? .07 : 0));
  const dw=id>=76?w*1.22:Math.min(w*(roo?1.78:1.39),Math.max(w*.93,dh*ratios[id]));
  const sink=e.burrow===1?1-(e.burrowTimer||0)/MOUSE_DIVE_FRAMES:
    e.burrow===3?(e.burrowTimer||0)/MOUSE_POP_FRAMES:0;
  const cx=x+w/2;
  c.save();
  c.imageSmoothingEnabled=true;
  c.imageSmoothingQuality='high';
  if(!launch&&e.onGround&&!air&&!sink)r.drawGroundShadow(cx,y+h,w,dead ? .25 : .84);
  if(!launch&&e.webLength){
    c.strokeStyle='#fffb';c.lineWidth=1.3;c.beginPath();c.moveTo(cx,y-e.webLength);c.lineTo(cx,y+6);c.stroke();
  }
  if(sink){c.beginPath();c.rect(x-w,y-12,3*w,h+12);c.clip()}
  if(!dead&&!launch&&r.quality==='high'){
    const dark=['dragon','cave','castle','volcano','space'].includes(r.currentTheme);
    c.shadowColor=dark?'#ffe9a988':'#1c102699';
    c.shadowBlur=dark?4:2.5;c.shadowOffsetY=dark?0:1;
  }
  c.globalAlpha*=e.hidden ? .36 : e.teleportAlpha??1;
  if(e.hitStun&&t%8<4)c.globalAlpha*=.55;
  if(e.isAngry||e.charging||e.isLit||e.blockFlash||e.isShell){
    c.shadowColor=e.isShell?'#5affff':'#ff421c';c.shadowBlur=9;
    if(e.isLit&&Math.sin(t*.6)>0)c.filter='brightness(1.7) sepia(1)';
  }
  c.save();
  c.translate(cx,(id>=76?y+h/2:y+h-dh/2+h*sink)-push*1.25+glide);
  c.rotate(launch|| (roll?e.roll??t*.29:e.animState===2?-.22*e.direction:step*(ready ? .12 : .048)));
  // Anticipation and recoil are anchored at the feet. No change to hitboxes.
  if (!dead && !launch && !roll && !r.stillScenery) {
    const recoil=Math.min(1,e.hitFlash/5);
    const brace=ready ? .065+.032*Math.sin(t*.38) : 0;
    const spring=flying ? .038*Math.sin(frame*.36) : walking ? .028*Math.sin(phase*2) : 0;
    const squash=brace+.15*recoil+spring;
    c.translate(-e.direction*recoil*w*.09,dh*.5);
    c.scale(1+squash*.65,1-squash);
    c.translate(0,-dh*.5);
  }
  if(e.direction>0)c.scale(-1,1);
  const u=(id%4)*256+4,v=((id>>2)%4)*256+4;
  // Keep the entire silhouette connected, especially shells, feet and tails.
  if(walking && id<64 && !roll && !launch){
    const ankle=dh*.46;
    c.translate(0,ankle);
    c.rotate(step*.056);
    c.translate(0,-ankle);
  }
  c.drawImage(img,u,v,248,248,-dw/2,-dh/2,dw,dh);
  c.restore();
  c.shadowBlur=0;c.shadowOffsetY=0;c.filter='none';
  if(!dead&&!launch){
    if(e.maxHp&&e.hp){
      const size=10;
      for(let j=0;j<e.maxHp;j++){
        c.beginPath();c.arc(cx+(j-(e.maxHp-1)/2)*size,y-13,4,0,Math.PI*2);
        c.fillStyle=j<e.hp?'#ff5362':'#2e2345';c.fill();c.strokeStyle='#fff2d6';c.lineWidth=1;c.stroke();
      }
    }
    if((ready&&id<76&&![6,19,25,30,34,35,41].includes(id))||e.isLit||e.stunTimer){
      c.textAlign='center';c.font='900 16px system-ui';c.fillStyle='#ffde44';c.strokeStyle='#632139';c.lineWidth=3;
      const msg=e.stunTimer?'✦':e.isLit?String(Math.max(1,Math.ceil((1-(e.fuseFraction??0))*3))):'!';
      const ty=y-(e.maxHp?22:5)-(r.stillScenery?0:Math.abs(Math.sin(t*.12))*3);
      c.strokeText(msg,cx,ty);c.fillText(msg,cx,ty);
    }
  }
  c.restore();return true;
}
