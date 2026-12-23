import { wonderOf } from '../course/devices';
import type { GameEngine } from '../engine';
import { Direction, ENEMY_KILL_SCORE, PLAYER_SPEED, STOMP_FORGIVENESS } from '../constants';
import { BabyDragon, BombOmb, Boss, Koopa, Knight, Mouse, PiranhaPlant } from '../entities';
import type { Foe } from '../entities/enemies';
import { audio } from '../audio';
import { applyStompCombo, isStompHit, playerBounceFromStomp, playerHit } from './player_collisions';
import { scare } from './habits';

/** Hero meets enemy. One set of rules for all of them. */
export function touchFoe(g:GameEngine,e:Foe){
  const p=g.player;
  if(e.isDead||e.ghost||!e.awake||!p.intersects(e))return;
  if(e instanceof Boss)return touchBoss(g,e);
  if(e instanceof Mouse && e.burrow!==0)return;
  let stomp=isStompHit(g,e);
  if(e instanceof PiranhaPlant){
    if(!e.isExposed||e.playerNear)return;
    // Only from clearly above, or with a real slide.
    stomp=p.velY>0 && p.y+p.height-STOMP_FORGIVENESS<e.y+e.height/3 ||
      p.isSliding && Math.abs(p.velX)>PLAYER_SPEED*.6;
  }
  const pan=g.panForWorldX(e.x+e.width/2);
  // Slides carry through, only a fall bounces.
  const rebound=()=>{
    const high=p.velY>0?playerBounceFromStomp(g):false;
    if(p.velY<0 && (e.habit==='bounce'||e.habit==='roll')){p.velY*=1.16;p.noJumpCutTimer=8;}
    audio.playSfx(high?'bounceBoost':'stomp',pan);
  };
  if(e instanceof Koopa && (e.isShell||!stomp)){
    const away=p.x<e.x?Direction.RIGHT:Direction.LEFT;
    if(stomp){
      e.stomp();rebound();
      if(e.shellMoving)e.kick(away);
    }else if(e.shellMoving){
      if(e.kickGrace<=0)playerHit(g,e);
    }else{
      if(!e.isShell)e.stomp();
      e.kick(away);
      audio.playSfx('kick',pan);
      p.addScore(ENEMY_KILL_SCORE);g.carryStats.score=p.score;
    }
    return;
  }
  if(stomp && e.stompable){
    if(e.armour){
      // Glowing, puffed up or hidden: a harmless bounce, nothing more.
      rebound();
      g.spawnSparks(e.x+e.width/2,e.y);
      if(e.frame%3===0||e.stagger===0)g.particles.push(g.acquireFloatingText(e.x-4,e.y-16,e.glow?'Heiß!':'Prall!',.9));
      e.stagger=2;
      return;
    }
    if(e instanceof BombOmb){e.light();rebound();applyStompCombo(g,ENEMY_KILL_SCORE,e);return;}
    const before=e.hitsTaken,down=e.stomp();
    rebound();
    if(down)applyStompCombo(g,ENEMY_KILL_SCORE*e.worth,e);
    else if(e.hitsTaken>before){
      p.addScore(ENEMY_KILL_SCORE/2);g.carryStats.score=p.score;
      g.spawnStompParticles(e.x+e.width/2,e.y);
    }
    if(down)scare(g,e.x,e.y,e);
    return;
  }
  if(wonderOf(g)?.plan.party){if(e.stagger<1){e.stagger=1;g.spawnStarParticles(e.x+e.width/2,e.y);}return;}
  // Who sees stars or shakes with fright does not bite.
  if(e.dizzy||e.stunTimer||e.stagger>5||e instanceof BabyDragon && e.hatchPop>0)return;
  if(e instanceof Knight && e.isShieldedFrom(p.x+p.width/2)&&!e.strike){
    e.blockFlash=12;
    p.velX=(p.x+p.width/2<e.x+e.width/2?-1:1)*5;
    p.invincibleTimer=Math.max(p.invincibleTimer,12);
    audio.playSfx('shieldBlock',pan);g.shakeCamera(2,6);
    return;
  }
  playerHit(g,e);
}

function touchBoss(g:GameEngine,b:Boss){
  const p=g.player,x=b.x+b.width/2,pan=g.panForWorldX(x);
  if(b.act==='sleep'||b.act==='intro'){
    if(p.velY>0 && isStompHit(g,b)){playerBounceFromStomp(g);audio.playSfx('bounceBoost',pan);}
    return;
  }
  // A special move lands one hit, never more.
  const special=p.superMoveTimer>0 && !p.superHitLanded && b.hitStun<=0;
  // Falling onto the upper third always counts as from above.
  const above=p.velY>0 && (isStompHit(g,b)||p.y+p.height<b.y+b.height*.36);
  if(!special && !above){
    // The body that hurts is smaller than the painted one.
    const near=p.x+p.width-9>b.x+b.width*.15 && p.x+9<b.x+b.width*.85 && p.y+p.height>b.y+b.height*.32;
    if(near && !b.open)playerHit(g,b);
    return;
  }
  if(!special && !b.weak){
    // Bounces off. A word tells what to wait for, but not every time.
    playerBounceFromStomp(g);
    audio.playSfx('shieldBlock',pan);g.spawnSparks(p.x+p.width/2,b.y);
    if(b.hitStun<=0 && b.hints++%3===0)g.particles.push(g.acquireFloatingText(x-60,b.y-44,'Warte auf die Sterne!',1.05));
    return;
  }
  if(special)p.superHitLanded=true;
  const down=b.stomp();
  if(p.velY>0)playerBounceFromStomp(g);
  audio.playSfx('bossHit',pan);audio.duckMusic();
  g.shakeCamera(down?9:6,down?22:12);g.addImpactZoom(down?.07:.05);
  g.spawnStompParticles(p.x+p.width/2,b.y);g.spawnSparks(p.x+p.width/2,b.y);
  if(!down)return;
  applyStompCombo(g,ENEMY_KILL_SCORE*6,b);
  b.hitFlash=10;
  g.hitStopFrames=Math.max(g.hitStopFrames,8);
  for(const m of g.entities)if('look' in m)m.alive=false;
  g.spawnStarParticles(x,b.y+b.height*.4);
  g.announce(b.who.win);
  audio.playSfx('oneUp');
}
