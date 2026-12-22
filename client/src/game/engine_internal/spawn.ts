import { difficulties } from '../journey';
// Builds the live entities[] for a freshly-loaded level by mapping the
// level's EntitySpawn records onto concrete entity instances. Pulled out
// of engine.startLevel() so the (long) per-type spawn switch lives in
// its own file and reads top-to-bottom.
import { EntityType, TILE_SIZE, Direction } from '../constants';
import {
  Goomba, Koopa, Boss, Bat, Coin, PiranhaPlant, Spider, Crab, Kangaroo, Deer, BrownDeer, Sheep, Turtle, Mouse,
  Rat, TrashCan, Geyser, Snake, Fireball, Ghost, Fish, Wizard, BombOmb, SpikeBall, BanzaiBill, CharginChuck, BigBoo,
  Ape, Seagull, LavaSlime, Yeti, Knight, MovingPlatform, Spring, Crate, Switch, Door, FireBarrier,
  PowerUp, BabyDragon, DragonEgg,
} from '../entities';
import { Foe, respite } from '../entities/enemies';
import { champions } from '../entities/champion';
import { nativeHabit } from './habits';
import type { GameEngine } from '../engine';

export function spawnLevelEntities(engine: GameEngine): void {
  const theme = engine.level.theme;
  // Hornets, jellyfish and small saucers were taken out on request. Old level
  // data still names some of them; no case below creates them.
  for (const spawn of engine.level.entities) {
    switch (spawn.type) {
      case EntityType.GOOMBA:
        {
        const native = new Goomba(spawn.x, spawn.y, spawn.patrol);
        native.habit = nativeHabit(theme);
        engine.entities.push(native);
      }
        break;
      case EntityType.DEER:
        engine.entities.push(new Deer(spawn.x, spawn.y));
        break;
      case EntityType.DEER_BROWN:
        engine.entities.push(new BrownDeer(spawn.x, spawn.y));
        break;
      case EntityType.SHEEP:
        engine.entities.push(new Sheep(spawn.x, spawn.y));
        break;
      case EntityType.TURTLE:
        engine.entities.push(new Turtle(spawn.x, spawn.y));
        break;
      case EntityType.MOUSE:
        engine.entities.push(new Mouse(spawn.x, spawn.y));
        break;
      case EntityType.RAT:
        engine.entities.push(new Rat(spawn.x, spawn.y));
        break;
      case EntityType.TRASH_CAN:
        engine.entities.push(new TrashCan(spawn.x, spawn.y));
        break;
      case EntityType.GEYSER:
        engine.entities.push(new Geyser(spawn.x, spawn.y));
        break;
      case EntityType.DRAGON_EGG:
        engine.entities.push(new DragonEgg(spawn.x, spawn.y));
        break;
      case EntityType.BABY_DRAGON:
        engine.entities.push(new BabyDragon(spawn.x, spawn.y));
        break;
      case EntityType.STAR: {
        const star=new PowerUp(spawn.x,spawn.y,'star');
        star.emerging=false;
        star.anchored=true;
        engine.entities.push(star);
        break;
      }
      case EntityType.WINGS: {
        // Direkt platzierte, ruhende Flügel-Fähigkeit (Paket 2). Emergiert
        // nicht aus einem Block, sondern schwebt an Ort und Stelle als
        // einsammelbare Belohnung.
        const wings = new PowerUp(spawn.x, spawn.y, 'wings');
        wings.emerging = false;
        wings.emergeTimer = 30;
        wings.startY = spawn.y;
        engine.entities.push(wings);
        break;
      }
      case EntityType.KOOPA:
        engine.entities.push(new Koopa(spawn.x, spawn.y));
        break;
      case EntityType.BOSS: {
        // Spawn: middle of the arena, feet on the floor.
        const who = champions[theme];
        if (who) engine.entities.push(new Boss(spawn.x, spawn.y, who));
        break;
      }
      case EntityType.BAT: {
        const bat = new Bat(spawn.x, spawn.y);
        if (theme === 'plush') bat.calm();   // sanfter Flatter-Dino fürs Kinderlevel
        engine.entities.push(bat);
        break;
      }
      case EntityType.PIRANHA:
        engine.entities.push(new PiranhaPlant(
          Math.floor(spawn.x / TILE_SIZE),
          Math.floor(spawn.y / TILE_SIZE),
        ));
        break;
      case EntityType.SPIDER:
        engine.entities.push(new Spider(spawn.x, spawn.y));
        break;
      case EntityType.CRAB:
        engine.entities.push(new Crab(spawn.x, spawn.y));
        break;
      case EntityType.KANGAROO: {
        const k = new Kangaroo(spawn.x, spawn.y);
        if (theme === 'plush') k.calm();   // sanfter Hüpf-Dino fürs Kinderlevel
        engine.entities.push(k);
        break;
      }
      case EntityType.SNAKE: {
        const snake=new Snake(spawn.x, spawn.y);
        snake.blueTongue=theme==='australia' && spawn.x>=70*TILE_SIZE;
        engine.entities.push(snake);
        break;
      }
      case EntityType.COIN:
        engine.entities.push(new Coin(spawn.x, spawn.y));
        break;
      case EntityType.FIREBALL: {
        const variant = theme === 'ice' ? 'ice'
          : theme === 'space' ? 'plasma'
          : 'fire';
        engine.entities.push(new Fireball(spawn.x, spawn.y, variant));
        break;
      }
      case EntityType.GHOST: {
        const variant = theme === 'space' ? 'space' : 'castle';
        engine.entities.push(new Ghost(spawn.x, spawn.y, variant));
        break;
      }
      case EntityType.FISH:
        engine.entities.push(new Fish(spawn.x, spawn.y));
        break;
      case EntityType.WIZARD:
        engine.entities.push(new Wizard(spawn.x, spawn.y));
        break;
      case EntityType.BOMB_OMB:
        engine.entities.push(new BombOmb(spawn.x, spawn.y));
        break;
      case EntityType.SPIKE_BALL:
        engine.entities.push(new SpikeBall(spawn.x, spawn.y));
        break;
      case EntityType.BANZAI_BILL: {
        // Spawn-Richtung steckt im optionalen `dir`-Property der
        // Level-Definition. Default: nach links (klassisches SMW).
        const dir = (spawn as { dir?: 'left' | 'right' }).dir === 'right'
          ? Direction.RIGHT : Direction.LEFT;
        engine.entities.push(new BanzaiBill(spawn.x, spawn.y, dir));
        break;
      }
      case EntityType.CHARGIN_CHUCK:
        engine.entities.push(new CharginChuck(spawn.x, spawn.y));
        break;
      case EntityType.BIG_BOO:
        engine.entities.push(new BigBoo(spawn.x, spawn.y));
        break;
      case EntityType.APE:
        engine.entities.push(new Ape(spawn.x, spawn.y));
        break;
      case EntityType.SEAGULL:
        engine.entities.push(new Seagull(spawn.x, spawn.y));
        break;
      case EntityType.LAVA_SLIME:
        engine.entities.push(new LavaSlime(spawn.x, spawn.y));
        break;
      case EntityType.YETI:
        engine.entities.push(new Yeti(spawn.x, spawn.y));
        break;
      case EntityType.KNIGHT:
        engine.entities.push(new Knight(spawn.x, spawn.y));
        break;
      case EntityType.SPRING_STONE: {
        // Oberkante bündig auf die angegebene Boden-/Ziel-Kante setzen.
        const sp = new Spring(spawn.x, spawn.y);
        sp.y = spawn.y - sp.height;
        engine.entities.push(sp);
        break;
      }
      case EntityType.CRATE: {
        // Unterkante auf die angegebene Boden-/Ziel-Kante setzen, zentriert.
        const cr = new Crate(spawn.x, spawn.y);
        cr.x = spawn.x + 1;
        cr.y = spawn.y - cr.height;
        engine.entities.push(cr);
        break;
      }
      case EntityType.P_SWITCH: {
        const sw = new Switch(spawn.x, spawn.y, spawn.group ?? 0);
        sw.y = spawn.y - sw.height;   // Oberkante bündig auf den Boden
        engine.entities.push(sw);
        break;
      }
      case EntityType.DOOR: {
        const h = spawn.hTiles ?? 3;
        const dr = new Door(spawn.x, spawn.y - h * TILE_SIZE, h, spawn.group ?? 0);
        engine.entities.push(dr);
        break;
      }
      case EntityType.FIRE_BARRIER: {
        // Unterkante auf spawn.y (Bodenkante), wächst nach oben.
        const h = spawn.hTiles ?? 3;
        const fb = new FireBarrier(spawn.x, spawn.y - h * TILE_SIZE, h);
        engine.entities.push(fb);
        break;
      }
    }
  }

  const rank=engine.level.journey?.rank??0;
  for(const actor of engine.entities){
    if(actor instanceof Boss)actor.hp=actor.maxHp=difficulties[engine.selectedCharacter].bossHits;
    // Not everybody starts on the same foot.
    if(actor instanceof Foe && !(actor instanceof Boss)){
      actor.frame=Math.floor(Math.abs(actor.x*.7))%90;
      actor.rest=respite[rank]>>2;
    }
  }

  // Bewegliche Plattformen aus der Level-Spec erzeugen: jede pendelt um
  // ihren Anker (centerCol/centerRow) auf der gewählten Achse. Startpunkt
  // ist ein Pendel-Ende, die volle Strecke ist 2×Amplitude.
  for (const spec of engine.level.movingPlatforms || []) {
    const axis: 'h' | 'v' = spec.path === 'horizontal' ? 'h' : 'v';
    const amp = spec.amplitudeTiles * TILE_SIZE;
    const cx = spec.centerCol * TILE_SIZE;
    const cy = spec.centerRow * TILE_SIZE;
    const startX = axis === 'h' ? cx - amp : cx;
    const startY = axis === 'v' ? cy - amp : cy;
    engine.entities.push(new MovingPlatform(startX, startY, spec.widthTiles, axis, 2 * amp, spec.speed ?? 1));
  }
}
