// Thematic re-export barrel for the game's entity classes.
  //
  // The implementation now lives under `./entities/`, split into family
  // modules so each file is small enough to navigate quickly:
  //   - base.ts        AABB interface + Entity base class
  //   - player.ts      Player class (movement, power-ups, abilities)
  //   - pickups.ts     Coin, SpinningCoin, PowerUp + PowerUpKind
  //   - enemies.ts     Goombas, Koopas, Bats, Piranhas, Bombs, etc.
  //   - champion.ts   The boss of each finale
  //   - projectiles.ts Fireballs, MagicBolts, Wizard, PlayerFireball
  //   - fx.ts          Particle, FloatingText (visual feedback)
  //
  // All public types/classes are re-exported here so existing
  // `import { ... } from './entities'` call sites keep working unchanged.

  export type { AABB } from './entities/base';
  export { Entity } from './entities/base';
  export { Player } from './entities/player';
  export { Coin, SpinningCoin, SpecialCoin, PowerUp } from './entities/pickups';
  export type { PowerUpKind } from './entities/pickups';
  export {
    Foe, Goomba, Koopa, Bat, PiranhaPlant, Spider, Crab, Kangaroo,
    Deer, BrownDeer, Sheep, Turtle, Mouse, Rat, TrashCan, Geyser,
    Snake, Ghost, Fish, BombOmb, BombExplosion, SpikeBall,
    BanzaiBill, CharginChuck, BigBoo, Ape, Seagull, LavaSlime, Yeti, Knight,
    BabyDragon, DragonEgg,
  } from './entities/enemies';
  export { Boss } from './entities/champion';
  export {
    Fireball, Wizard, MagicBolt, PlayerFireball, Coconut, Snowball, Missile,
  } from './entities/projectiles';
  export { Particle, FloatingText, MovingPlatform, Spring, Crate, Switch, Door, FireBarrier } from './entities/fx';
