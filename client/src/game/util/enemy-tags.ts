// What can beat whom. Every enemy is a Foe and answers for itself, so a new
// one needs no entry here.
import {
  Entity, Boss, BanzaiBill, BigBoo, BombOmb, CharginChuck, Coconut, Fireball, Ghost, LavaSlime,
  MagicBolt, Missile, PiranhaPlant, Snowball, SpikeBall, Wizard,
} from '../entities';
import { Foe } from '../entities/enemies';

type Ctor = new (...args: any[]) => Entity;
const any = (e: Entity, list: Ctor[]) => list.some(C => e instanceof C);
const shots: Ctor[] = [Fireball, MagicBolt, Coconut, Snowball, Missile];
const foe = (e: Entity): e is Foe => e instanceof Foe && !(e instanceof Boss);

/** Killable by ground-pound shockwave / bomb. Bombs are lit instead. */
export const isAoeKillable = (e: Entity) => foe(e) && (!e.tough || e instanceof SpikeBall) && !(e instanceof BombOmb);
/** Stands still while the clock runs. */
export const isFreezable = (e: Entity) => foe(e) || any(e, shots);
/** Destroyed on contact by the star, the dash and the special move. */
export const isStarKillable = (e: Entity) => foe(e) || any(e, shots);
/** Mowed down by a kicked shell: whatever a shell on the floor can reach. */
export const isShellKillable = (e: Entity) => foe(e) && (!e.tough || e instanceof Ghost)
  && !any(e, [PiranhaPlant, Wizard, BombOmb, BanzaiBill, CharginChuck, BigBoo]);
/** Destroyed by a fireball. A bomb is lit, BigBoo lets it shatter. */
export const isFireKillable = (e: Entity) => foe(e) && !any(e, [Ghost, PiranhaPlant, LavaSlime, BigBoo]);
