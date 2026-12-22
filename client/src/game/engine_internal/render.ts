import { middleGround, closeUp, footLight } from '../renderer/vista';
import { airBehind, airInFront } from '../renderer/weather';
import { race, wave } from '../renderer/race';
import { bridge } from '../journey';
import { festival, drawMelody } from '../renderer/festival';
import { drawFields, drawJourney } from '../journeyEffects';
import { edge } from '../renderer/ground';
import { column, gate as paintGate, lift, objectTile, put, skinAt, swingRope, turn, warnSign } from '../renderer/objects';
import { aura, bubble, wind } from '../renderer/scenery';
import { pipeMarker } from '../renderer/worldArt';
import { drawCreature } from '../renderer/creatures';
import { cockpit, keyboard, shieldLight, saucer, alienPilot } from '../renderer/cockpit';
import { lavaPool, ledge, worldBackdrop, worldGround, paintBank, bankTile, worldEnemy } from '../renderer/worldArt';
import { bonusGrotto, pool, jungleStar, jungleBrick, poolSurface, jungleLandmarks, jungleTimber, isCliff } from '../renderer/jungleRocks';
import { Art, jungleObject, jungleGround, paintJungleBank, jungleBackdrop, jungleForeground } from '../renderer/jungleArt';
// All canvas drawing for the active frame. Pulled out of engine.render()
// so the long per-entity-type switch + theme-ambient dispatch lives in
// its own file. Reads engine state but does NOT mutate gameplay state.
import { TILE_SIZE, GameState, TileType, EntityType, SWING_AMP, SWING_DRIVE, SEAGULL_DIVE_SPEED, SEAGULL_SPEED, ROPE_SWING_AMP, ROPE_SWING_DRIVE } from '../constants';
import {
  Coin, SpinningCoin, SpecialCoin, Goomba, Koopa, Boss, Bat, PowerUp, SpikeBall, Hornet, MovingPlatform, Spring, Crate, Switch, Door, FireBarrier,
  BombOmb, BombExplosion, PlayerFireball, Spider, Crab, Jellyfish,
  Kangaroo, DeerBoss, SnakeBoss, Rat, TrashCan, Geyser, RatBoss, Snake, Fireball, Ghost, Fish, Wizard, MagicBolt, PiranhaPlant,
  BanzaiBill, CharginChuck, BigBoo,
  Particle, FloatingText,
  Ape, Seagull, LavaSlime, Yeti, Knight, MiniUFO, BabyDragon, DragonEgg,
  Coconut, Snowball, UFOLaser,
} from '../entities';
import type { GameEngine } from '../engine';
import { isSolidForCollision, isOneWayPlatform, groundRowOf } from '../level';
import { smoothGroundY, isInHill } from '../terrain';
import { getSettings } from '../storage';
import { getGlowDisc, stampGlow } from '../gfx/glow';

// Module-scope scratch buffers for camera.worldToScreenInto. Reused by
// every runRender call so the per-frame projection no longer allocates
// a fresh {x,y} object for every entity / tile / particle.
const _s = { x: 0, y: 0 };
const _s2 = { x: 0, y: 0 };

// Owner-Wunsch (v460): Alle Tutorial-Schilder (Text-Tafeln UND Pfosten) global
// ausgeblendet — sauberer Look. Ein Schalter statt Dutzender Level-Edits; die
// SIGN-Tiles bleiben in den Daten (nicht-solide, kein Gameplay-Effekt), werden
// aber nicht mehr gezeichnet. Auf true setzen, um Schilder zurückzuholen.
const SHOW_TUTORIAL_SIGNS = false;
// Faires Telegraphing tödlichen Wassers (Gameplay-Audit „G-Wasser"): ein
// kleiner, schild-freier Gefahren-Marker (Warndreieck mit „!") schwebt an der
// Anlaufkante jeder tödlichen Wasserstelle. Für Nicht-Leser sofort lesbar,
// passt zum cleanen Look (kein Text-Schild) und gilt für ALLE Über-Welten mit
// tödlichem Wasser. Auf false setzen, um die Marker global abzuschalten.
const SHOW_WATER_HAZARD_WARN = true;
// Fix B-02: Tutorial-Schilder nennen fest Tastatur-Tasten (Shift/F). Auf
// Touch-/Mobilgeräten existieren diese nicht → übersetze die Hinweise auf die
// Touch-Bedienung. Nur bei isMobile aktiv; am Desktop bleiben die Tastentexte.
const _signCache = new Map<string, string[]>();
function adaptSignLines(lines: string[], isMobile: boolean): string[] {
  if (!isMobile) return lines;
  const key = lines.join('');
  const hit = _signCache.get(key);
  if (hit) return hit;
  const out = lines.map((l) =>
    l
      .replace(/Shift\s*=\s*Sprint/gi, '2× tippen = Rennen')
      .replace(/\bShift\b/g, '2× tippen')
      .replace(/\+\s*F\.?(?=\s|$)/g, '+ F-Knopf')
      .replace(/\bF-Taste\b/gi, 'F-Knopf'),
  );
  _signCache.set(key, out);
  return out;
}

export function runRender(engine: GameEngine): void {
  // Apply the DPR-aware base transform once per frame. All renderer
  // code continues to draw in CANVAS_WIDTH × CANVAS_HEIGHT logical
  // coordinates; this transform maps logical pixels onto the
  // (potentially high-DPR) backing store. Set every frame so any
  // ad-hoc setTransform during the previous frame's draws can't leak
  // into this one.
  engine.renderer.ctx.setTransform(engine.renderScaleX, 0, 0, engine.renderScaleY, 0, 0);
  engine.renderer.ctx.imageSmoothingEnabled = false;

  engine.renderer.stillScenery = engine.motionReduced() || engine.lowFx;
  engine.renderer.poseTime = engine.renderer.time - engine.renderLag;
  engine.renderer.clear();

  if (engine.state === GameState.TITLE) {
    engine.renderer.drawTitleScreen(engine.unlockedLevels);
    return;
  }

  engine.compositor.composite(engine, { world: renderWorldLayer, post: renderPostLayer });
}

// ===========================================================================
// WORLD-Layer (AP 0.2): Kamera-Shake, Parallax-Hintergrund, Tiles + Under-
// shadows, Tutorial-Signs, alle Entities, Shockwaves, Flagge/Checkpoint,
// Spieler (+ Bodenschatten), Partikel und das Theme-Ambient — alles bis vor
// dem finalen Color-Grade. Vom Compositor ausgeführt; Reihenfolge unverändert.
// ===========================================================================
function renderSurface(engine: GameEngine): void {
  // Publikums-Erregung (Turnhalle) an den Renderer geben, BEVOR der Hintergrund
  // (mit der jubelnden Tribüne) gezeichnet wird.
  engine.renderer.crowdExcite = engine.crowdExcite;
  const alien=engine.level.theme==='alien';
  if (alien) { cockpit(engine); worldGround('space'); }
  else if (engine.level.theme === 'jungle') {
    if (!jungleBackdrop(engine.renderer, engine.camera)) engine.renderer.drawBackground(engine.camera, engine.level.width);
  } else if (!worldBackdrop(engine.renderer,engine.camera)) {
    engine.renderer.drawBackground(engine.camera, engine.level.width);
    // Aerial-Perspective-Dunst für alle übrigen Welten (Jungle hat seinen
    // eigenen, bereits abgestimmten Haze oben).
    engine.renderer.drawAerialHaze(engine.renderer.viewportW, engine.renderer.viewportH);
  }

  middleGround(engine);
  airBehind(engine);
  festival(engine);
  drawFields(engine);
  engine.renderer.afterBackdrop?.();
  const startCol = Math.max(0, Math.floor(engine.camera.x / TILE_SIZE) - 1);
  const endCol = Math.min(engine.level.width - 1, Math.ceil((engine.camera.x + engine.camera.width) / TILE_SIZE) + 1);
  const startRow = Math.max(0, Math.floor(engine.camera.y / TILE_SIZE) - 1);
  const endRow = Math.min(engine.level.height - 1, Math.ceil((engine.camera.y + engine.camera.height) / TILE_SIZE) + 1);

  // Bodenband (Etappe 1): In Gras-Welten liefert die durchgehende Kurve die
  // Oberfläche; die oberste Boden-Reihe wird daher als reine Erde gezeichnet.
  const groundBaseRow = groundRowOf(engine.level);
  const jungle = engine.level.theme === 'jungle';
  const textured = !!worldGround(engine.level.theme);
  const grassBand = engine.level.theme === 'jungle' || engine.level.theme === 'beach' || engine.level.theme === 'australia' || engine.level.theme === 'bluefield' || engine.level.theme === 'forest';

  // Nahe Vegetation (Büsche) hinter dem Spielfeld, an die Bodenlinie gekoppelt.
  if (!alien && engine.level.theme !== 'jungle' && engine.renderer.quality !== 'low') {
    renderNearBushes(engine, startCol, endCol);
  }

  for (const entity of engine.entities) {
    if (!entity.alive) continue;
    if (!(entity instanceof PiranhaPlant)) continue;
    if (!engine.camera.isVisible(entity.x, entity.y, entity.width, entity.height)) continue;
    const screen = engine.camera.projectActor(entity, engine.renderLag, _s);
    const pipeScreen = engine.camera.worldToScreenInto(entity.pipeX, entity.pipeTopY, _s2);
    engine.renderer.enemyPose.sample(entity,engine.clockFrozen?0:engine.renderLag,engine.renderer.stillScenery);
    if(engine.level.theme==='cave'){
      const c=engine.renderer.ctx;
      c.save();c.beginPath();c.rect(screen.x-10,pipeScreen.y-48,entity.width+20,48);c.clip();
      const drawn=drawCreature(engine.renderer,entity,screen.x,screen.y);
      c.restore();if(drawn)continue;
    }
    const c=engine.renderer.ctx;
    c.save();
    engine.renderer.enemyPose.apply(c,screen.x,screen.y,entity.width,entity.height);
    engine.renderer.drawPiranhaPlant(screen.x, screen.y, entity.width, entity.height, entity.emergeOffset, entity.frame-engine.renderLag, pipeScreen.y);
    c.restore();
  }

  engine.renderer.enemyPose.active=false;
  for (let row = startRow; row <= endRow; row++) {
    for (let col = startCol; col <= endCol; col++) {
      const tile = engine.level.tiles[row][col];
      const q=engine.pursuit;
      if(q.enabled && row===q.row && col>=q.left && col<q.left+bridge.width+4 && tile===TileType.WOOD_PLATFORM)continue;
      if(alien) {
        if(row>=groundBaseRow)continue;
        shieldLight(engine.renderer.ctx,col*TILE_SIZE-engine.camera.x,row*TILE_SIZE-engine.camera.y,col,tile);
      }
      // Only hide solid ground owned by the terrain strip. Leave tunnels,
      // hazards and interactable blocks untouched.
      const gate=engine.level.bossGate;
      if (gate && col===gate.col && row>=gate.rowTop && row<=gate.rowBottom && tile===TileType.GROUND) {
        if (row===Math.max(startRow,gate.rowTop)) {
          const p=engine.camera.worldToScreenInto(col*TILE_SIZE,gate.rowTop*TILE_SIZE,_s);
          paintGate(engine.renderer.ctx,p.x,p.y,TILE_SIZE,(gate.rowBottom+1-gate.rowTop)*TILE_SIZE);
        }
        continue;
      }
      if (textured && row>=groundBaseRow && row<groundBaseRow+3 &&
          bankTile(engine.level.tiles[groundBaseRow][col]) && bankTile(tile)) continue;
      // Below the bank the earth is one calm dark mass; pits get one surface.
      if (textured && row>=groundBaseRow+3 && bankTile(tile) && bankTile(engine.level.tiles[row-1][col])) {
        const p=engine.camera.worldToScreenInto(col*TILE_SIZE,row*TILE_SIZE,_s),first=col;
        while(col<endCol && bankTile(engine.level.tiles[row][col+1]) && bankTile(engine.level.tiles[row-1][col+1]))col++;
        engine.renderer.ctx.fillStyle='#181529';
        engine.renderer.ctx.fillRect(p.x-.6,p.y-1.4,(col-first+1)*TILE_SIZE+1.2,TILE_SIZE+2);
        continue;
      }
      if (textured && isPool(tile)) {
        if (row!==groundBaseRow && tile===TileType.LAVA_TOP) {
          let first=col,last=col;
          while(engine.level.tiles[row][first-1]===tile)first--;
          while(engine.level.tiles[row][last+1]===tile)last++;
          const p=engine.camera.worldToScreenInto(first*TILE_SIZE,row*TILE_SIZE,_s);
          lavaPool(engine.renderer.ctx,p.x,p.y,(last-first+1)*TILE_SIZE,engine.renderer.time,
            engine.level.theme==='city' ? 'slime' : 'lava');
          col=last;
        } else if (row>groundBaseRow+2 && tile===TileType.WATER) {
          const p=engine.camera.worldToScreenInto(col*TILE_SIZE,row*TILE_SIZE,_s);
          engine.renderer.ctx.fillStyle='#152c40';
          engine.renderer.ctx.fillRect(p.x-.6,p.y-1.4,TILE_SIZE+1.2,TILE_SIZE+2);
        }
        continue;
      }
      // The floor of a room below ground gets the same painted edge.
      const sill=textured && row>groundBaseRow && bankTile(tile) && !bankTile(engine.level.tiles[row-1][col]);
      if (sill || textured && (tile===TileType.BRICK || tile===TileType.STONE ||
          tile===TileType.WOOD_PLATFORM || tile===TileType.PLATFORM) ||
          alien && tile!==TileType.QUESTION_BLOCK && tile!==TileType.QUESTION_BLOCK_USED &&
            (isSolidForCollision(tile) || tile===TileType.WOOD_PLATFORM)) {
        const p=engine.camera.worldToScreenInto(col*TILE_SIZE,row*TILE_SIZE,_s);
        let first=col, last=col;
        if (tile===TileType.WOOD_PLATFORM || sill) {
          const joins=(c:number)=>engine.level.tiles[row][c]===tile && (!sill || !bankTile(engine.level.tiles[row-1][c]));
          while (joins(last+1)) last++;
          while (joins(first-1)) first--;
          engine.camera.worldToScreenInto(first*TILE_SIZE,row*TILE_SIZE,p);
        }
        if (ledge(engine.renderer.ctx,skinAt(engine,first),p.x,p.y,(last-first+1)*TILE_SIZE,
            tile===TileType.WOOD_PLATFORM ? 16 : TILE_SIZE,first,tile===TileType.BRICK && row===groundBaseRow)) {
          col=last;
          continue;
        }
      }
      if (jungle) {
        if (isCliff(col,row,groundBaseRow)) continue;
        if (tile===TileType.BRICK || tile===TileType.STONE) {
          const p=engine.camera.worldToScreenInto(col*TILE_SIZE,row*TILE_SIZE,_s);
          if (jungleBrick(engine.renderer.ctx,p.x,p.y,tile===TileType.BRICK && row===groundBaseRow)) continue;
        }
        if (tile === TileType.WOOD_PLATFORM && row <= groundBaseRow) {
          let first = col, last = col;
          while (engine.level.tiles[row][first-1] === tile) first--;
          while (engine.level.tiles[row][last+1] === tile) last++;
          const p = engine.camera.worldToScreenInto(first*TILE_SIZE, row*TILE_SIZE, _s);
          if (jungleTimber(engine.renderer.ctx,p.x,p.y,(last-first+1)*TILE_SIZE,16)) {
            col = last;
            continue;
          }
        }
        // The contour band owns these three rows, including the bases of cliffs.
        const base = engine.level.tiles[groundBaseRow][col];
        if (jungleGround?.naturalWidth && row>=groundBaseRow && row<groundBaseRow+3 &&
          (base===TileType.GROUND || base===TileType.GROUND_TOP || base===TileType.MOSS_GROUND)
          && (tile===TileType.GROUND || tile===TileType.GROUND_TOP || tile===TileType.MOSS_GROUND)) continue;
      }
      // Schilder-Pfosten global ausgeblendet (Owner-Wunsch v460).
      if (tile === TileType.SIGN && !SHOW_TUTORIAL_SIGNS) continue;
      if (tile !== TileType.EMPTY) {
        const screen = engine.camera.worldToScreenInto(col * TILE_SIZE, row * TILE_SIZE, _s);
        const dip = tile === TileType.NOTE_BLOCK
          ? Math.sin((engine.noteBounceTimers.get(`${col},${row}`) ?? 0) / 10 * Math.PI) * 6 : 0;
        if (objectTile(engine, tile, screen.x, screen.y + dip, col, row)) continue;
        // Contact shadow under platform/overhang undersides (solid tile with
        // empty space below) so platforms lift off the background.
        const below = engine.level.tiles[row + 1]?.[col] ?? TileType.EMPTY;
        if (isSolidForCollision(tile) && below === TileType.EMPTY) {
          engine.renderer.drawTileUndershadow(screen.x, screen.y, tile);
        }
        // Note-Block-Einsack-Animation: kurz nach dem Absprung wippt der Block
        // nach unten und federt zurück (Sinus-Halbwelle über die Restdauer).
        let tileDip = 0;
        if (tile === TileType.NOTE_BLOCK && engine.noteBounceTimers.size > 0) {
          const tmr = engine.noteBounceTimers.get(`${col},${row}`) ?? 0;
          if (tmr > 0) tileDip = Math.sin((tmr / 10) * Math.PI) * 6;
        }
        // In Gras-Welten liefert das Bodenband Gras/Narbe — oberste Boden-Reihe
        // daher als reine Erde, sonst doppelte Oberfläche / Naht.
        let drawTileType = tile;
        if (grassBand && tile === TileType.GROUND_TOP && row === groundBaseRow) {
          drawTileType = TileType.GROUND;
        }
        engine.renderer.drawTile(drawTileType, screen.x, screen.y + tileDip, col, row);
        // Element-Tint (Audit P1): geteilte Bau-Elemente (Ziegel, Holz-/Plattform,
        // Röhre) nehmen den Welt-Farbton an — kein braunes/grünes Fremdkörper mehr
        // in kühlen/dunklen Welten. No-op in Welten ohne Theme-Tint.
        if (tile === TileType.BRICK || tile === TileType.WOOD_PLATFORM || tile === TileType.PLATFORM
          || tile === TileType.PIPE_TOP_LEFT || tile === TileType.PIPE_TOP_RIGHT
          || tile === TileType.PIPE_BODY_LEFT || tile === TileType.PIPE_BODY_RIGHT) {
          engine.renderer.tintThemeRect(screen.x, screen.y + tileDip, TILE_SIZE, TILE_SIZE);
        }
        // Kanten-bewusste Plastik-Schattierung freiliegender Erd-/Steinkanten
        // (Seitenwände + Unterseite) — aus den Nachbarn abgeleitet, alle Welten.
        if (engine.renderer.quality !== 'low' && isSolidForCollision(tile)) {
          const leftT = engine.level.tiles[row]?.[col - 1] ?? TileType.EMPTY;
          const rightT = engine.level.tiles[row]?.[col + 1] ?? TileType.EMPTY;
          const exL = !isSolidForCollision(leftT);
          const exR = !isSolidForCollision(rightT);
          const exB = !isSolidForCollision(below);
          if (exL || exR || exB) {
            // Gras-Überhang für erhöhte Gras-Top-Blöcke UND für Ufer-/Kanten-
            // Tiles der Grundzeile (freiliegende Seite an Wasser/Grube) — dort
            // hängt Gras über die Kante statt einer harten Erdwand ("schwebender
            // Wasserkasten"). Die Oberseite der Grundzeile liefert weiter das
            // Hügel-Band; der Überhang wirkt nur an freiliegenden Seitenkanten.
            const grassTopTile = tile === TileType.MOSS_GROUND || tile === TileType.GROUND_TOP || tile === TileType.GROUND;
            const grassOverhang = grassBand && grassTopTile
              && (tile === TileType.MOSS_GROUND
                || (row !== groundBaseRow && tile === TileType.GROUND_TOP)
                || (row === groundBaseRow && (exL || exR)));
            engine.renderer.drawTileEdgeShading(screen.x, screen.y + tileDip, tile, exL, exR, exB, grassOverhang);
          }
        }
        // Super-Blöcke (verleihen die Super-Kraft) deutlich hervorheben.
        if (tile === TileType.QUESTION_BLOCK && engine.isSuperBlock(col, row)) {
          engine.renderer.drawSuperBlockHighlight(screen.x, screen.y);
        }
        // Punkt 3: emissives Lava-Glühen über der Oberkante (quality-gated).
        if (tile === TileType.LAVA_TOP && engine.renderer.quality !== 'low') {
          engine.renderer.drawLavaGlow(screen.x, screen.y);
        }
      }
    }
  }

  // Glatte begehbare Hügel: gekrümmte Erd-Kurve über die flachen Boden-Tiles.
  // Perf-Paket 1: aus einem einmalig gerenderten Weltstreifen geblittet.
  if(alien)keyboard(engine,startCol,endCol);
  else drawTerrainBand(engine, startCol, endCol);
  if (!alien) wind(engine.renderer,engine.camera,engine.level.theme,startCol,endCol,
    groundBaseRow*TILE_SIZE, col => bankTile(engine.level.tiles[groundBaseRow][col]),
    x => smoothGroundY(engine.level.terrainHills,x),engine.player.x+engine.player.width/2,
    engine.player.y+engine.player.height,engine.player.velX);
  if (jungle) jungleLandmarks(engine.renderer,engine.camera,engine.level.tiles,groundBaseRow,startCol,endCol,engine.player.y,engine.level.journey);
  if (textured) {
    const tiles=engine.level.tiles, c=engine.renderer.ctx;
    const base=tiles[groundBaseRow], below=tiles[groundBaseRow+1];
    // Shade the inside of recessed coin pockets even after the lid breaks.
    // True gaps remain transparent all the way down.
    for(let col=startCol;col<=endCol;col++){
      const p=engine.camera.worldToScreenInto(col*TILE_SIZE,groundBaseRow*TILE_SIZE,_s);
      if (base[col]===TileType.LAVA_TOP || (base[col]===TileType.WATER_TOP && engine.physics.waterHazard)) {
        const start=col;
        let first=col;
        while(base[first-1]===base[start]) first--;
        while(base[col+1]===base[start]) col++;
        lavaPool(c,p.x-(start-first)*TILE_SIZE,p.y,(col-first+1)*TILE_SIZE,engine.renderer.time);
      } else if (base[col]===TileType.WATER_TOP) {
        const start=col;
        let first=col;
        while(base[first-1]===TileType.WATER_TOP) first--;
        while(base[col+1]===TileType.WATER_TOP) col++;
        // Continue the surrounding rock behind the translucent pool banks.
        const left=first*TILE_SIZE,right=(col+1)*TILE_SIZE,top=groundBaseRow*TILE_SIZE;
        paintBank(c,engine.camera,engine.level.theme,left,right,top+3*TILE_SIZE,()=>top);
        pool(c,p.x-(start-first)*TILE_SIZE,p.y,right-left,engine.renderer.time);
      } else if (below?.[col]===TileType.EMPTY && bankTile(tiles[groundBaseRow+2]?.[col])) {
        // The large gym recesses have an open back and a padded landing.
        if (engine.level.theme==='gym' && base[col]===TileType.EMPTY && col>=150) continue;
        if(base[col]===TileType.BRICK || base[col]===TileType.EMPTY) {
          const y=p.y+(base[col]===TileType.BRICK ? TILE_SIZE : 0);
          const shade=c.createLinearGradient(0,y,0,p.y+2*TILE_SIZE);
          shade.addColorStop(0,'#1b1426');shade.addColorStop(1,'#573335');
          c.fillStyle=shade;c.fillRect(p.x-.4,y,TILE_SIZE+.8,p.y+2*TILE_SIZE-y);
          ledge(c,engine.level.theme,p.x,p.y+2*TILE_SIZE,TILE_SIZE,TILE_SIZE,col);
        }
      }
    }
  }
  for(const {from} of engine.level.warpPipes??[]){
    if(from.row>=groundBaseRow||from.col<startCol-2||from.col>endCol)continue;
    const pos=engine.camera.worldToScreen((from.col+1)*TILE_SIZE,from.row*TILE_SIZE);
    pipeMarker(engine.renderer,pos.x,pos.y,(groundBaseRow-from.row)*TILE_SIZE);
  }

  // Gras-Überhang der Grundlinie liefert jetzt das Bodenband (renderTerrainHills,
  // oben aufgerufen). Boden-Deko (Blumen etc.) bleibt für alle Welten.
  // Welt 19: KEINE Boden-Deko-Steine — die grauen Felsen (ROCKPALS.cave, da vacation
  // keinen Palette-Eintrag hat) liegen sonst als Fremdkörper auf dem Foto-Sandweg.
  if (engine.renderer.quality !== 'low' && !textured && !alien && engine.level.theme !== 'jungle') {
    renderGroundDecor(engine, startCol, endCol, startRow, endRow);
  }

  // Gefahren-Marker vor tödlichem Wasser (schild-frei, siehe Konstante oben).
  if (SHOW_WATER_HAZARD_WARN && engine.physics?.waterHazard) {
    drawWaterHazardWarnings(engine, startCol, endCol);
  }

  // Things to swing on hang in several worlds, behind the figures.
  const {viewportW,viewportH}=engine.renderer;
  if(engine.level.theme==='gym')drawGymHoops(engine,viewportW,viewportH);
  drawGymSwingRings(engine,viewportW,viewportH);
  drawGymSwingRopes(engine,viewportW,viewportH);

  // Tutorial signs — drawn after the tile pass so the wooden text-board
  // floats above any tiles around the post. Purely visual, no collision.
  if (SHOW_TUTORIAL_SIGNS && engine.level.signs) {
    const signs = engine.level.signs;
    const playerCol = (engine.player.x + engine.player.width / 2) / TILE_SIZE;
    // v440: Schilder distanz-abhängig ein-/ausblenden und in dichten Clustern
    // (z.B. Bluefield-Marketing) nur das dem Spieler NÄCHSTE zeigen. Verhindert
    // überlappende Panels (die durch die Rand-Klemmung entstehen konnten) und
    // wirkt in weit gesetzten Welten praktisch unverändert (Schild fast voll
    // sichtbar, sobald es im Bild ist).
    const NEAR = 13, FAR = 26, MERGE = 16;
    for (const sign of signs) {
      if (sign.col < startCol - 6 || sign.col > endCol + 6) continue;
      const dist = Math.abs(sign.col - playerCol);
      // Von einem näheren Schild im selben Cluster verdeckt? → weglassen.
      let dominated = false;
      for (const other of signs) {
        if (other === sign) continue;
        if (Math.abs(other.col - sign.col) < MERGE && Math.abs(other.col - playerCol) < dist) { dominated = true; break; }
      }
      if (dominated) continue;
      let a = (FAR - dist) / (FAR - NEAR);
      a = Math.max(0, Math.min(1, a));
      if (a <= 0.01) continue;
      const screen = engine.camera.worldToScreenInto(sign.col * TILE_SIZE, sign.row * TILE_SIZE, _s);
      const prevA = engine.renderer.ctx.globalAlpha;
      engine.renderer.ctx.globalAlpha = prevA * a;
      // Fix B-02: Auf Touch-/Mobilgeräten gibt es keine Shift-/F-Taste — die
      // Schild-Hinweise werden auf die Touch-Bedienung übersetzt (2× tippen,
      // Feuer-Knopf). ↓ bleibt (entspricht dem ▼-Knopf des Steuerkreuzes).
      const lines = adaptSignLines(sign.lines, engine.input.isMobile);
      engine.renderer.drawSignText(screen.x, screen.y, lines);
      engine.renderer.ctx.globalAlpha = prevA;
    }
  }

}

const isPool = (t: TileType) => t===TileType.WATER_TOP || t===TileType.WATER || t===TileType.LAVA_TOP || t===TileType.LAVA;

// Project the contact shadow onto the first supporting surface, never into a pit.
function heroShadow(engine: GameEngine, x: number, y: number, ground: number) {
  const {player:p, level:l, renderer:r, camera:cam} = engine;
  if (p.isDead || p.inPool) return;
  const cx=x+p.width/2, bottom=y+p.height;
  if (p.onGround) {
    if (p.slope) {
      r.ctx.save();
      r.ctx.translate(cx,bottom);
      r.ctx.rotate(Math.atan(p.slope));
      r.drawGroundShadow(0,1,p.width*1.16,1.45);
      r.ctx.restore();
    } else r.drawGroundShadow(cx,bottom+1,p.width*1.16,1.45);
    return;
  }
  const wx=cx+cam.x, col=Math.floor(wx/TILE_SIZE), feet=bottom+cam.y;
  let gap=155;
  for(const actor of engine.entities) {
    if(!(actor instanceof MovingPlatform || actor instanceof Crate) || !actor.alive) continue;
    const support=cam.projectActor(actor,engine.renderLag,_s2);
    if(cx<support.x || cx>support.x+actor.width || support.y<bottom) continue;
    gap=Math.min(gap,support.y-bottom);
  }
  for(let row=Math.max(0,Math.floor(feet/TILE_SIZE)); row<l.height && row*TILE_SIZE-feet<180;row++){
    const tile=l.tiles[row]?.[col];
    if(tile==null || !(isSolidForCollision(tile)||isOneWayPlatform(tile)))continue;
    const floor=row===ground ? smoothGroundY(l.terrainHills,wx)??row*TILE_SIZE : row*TILE_SIZE;
    if (floor>=feet-3) gap=Math.min(gap,floor-feet);
    break;
  }
  if (gap<155) {
    const f=1-Math.max(0,gap)/155;
    r.drawGroundShadow(cx,bottom+gap+1,p.width*(.62+.54*f),1.35*f);
  }
}

function renderWorldLayer(engine: GameEngine): void {
  const alien = engine.level.theme === 'alien';
  const groundBaseRow = groundRowOf(engine.level);
  const room = engine.bonusRoom;
  engine.renderer.heroLight=0;
  if (room) bonusGrotto(engine.renderer, engine.camera, room);
  else renderSurface(engine);

  for (const entity of engine.entities) {
    if (room && (entity.y + entity.height <= room.top || entity.y >= room.bottom ||
        entity.x + entity.width <= room.left || entity.x >= room.right)) continue;
    if (!entity.alive) continue;
    if (entity instanceof PiranhaPlant) continue;
    if (!engine.camera.isVisible(entity.x, entity.y, entity.width, entity.height)) continue;

    const screen = engine.camera.projectActor(entity, engine.renderLag, _s);

    // Treffer-Aufblitzen: getroffene (aber überlebende) Gegner kurz weiß tinten.
    // W2.1 · Glow um Leuchtelemente: gebackene additive Discs (safari-sicher,
    // Ersatz für den Vollbild-Bloom). Vor der Element-Zeichnung, damit der
    // Schein dahinter liegt.
    {
      const gc = engine.renderer.ctx;
      const gcx = screen.x + entity.width / 2, gcy = screen.y + entity.height / 2;
      if (entity instanceof Coin || entity instanceof SpinningCoin) {
        stampGlow(gc, getGlowDisc(48, 255, 224, 130, 0.33), gcx, gcy, entity.width / 22);
      } else if (entity instanceof SpecialCoin) {
        stampGlow(gc, getGlowDisc(48, 150, 210, 255, 0.4), gcx, gcy, entity.width / 20);
      } else if (entity instanceof PowerUp) {
        stampGlow(gc, getGlowDisc(48, 255, 214, 150, 0.31), gcx, gcy, entity.width / 20);
      } else if (entity instanceof PlayerFireball || entity instanceof Fireball) {
        stampGlow(gc, getGlowDisc(48, 255, 170, 80, 0.4), gcx, gcy, entity.width / 15);
      } else if (entity instanceof MagicBolt) {
        stampGlow(gc, getGlowDisc(48, 255, 90, 70, 0.42), gcx, gcy, entity.width / 15);
      }
    }
    if (entity.hitFlash > 0 && !(alien && entity instanceof Boss)) engine.renderer.ctx.filter = 'brightness(0) invert(1)';

    const pose=engine.renderer.enemyPose;
    pose.sample(entity,engine.clockFrozen && engine.isFreezableEnemy(entity)?0:engine.renderLag,engine.renderer.stillScenery);
    if (alien && entity instanceof Boss) {
      if(entity.onGround)engine.renderer.drawGroundShadow(screen.x+entity.width/2,screen.y+entity.height,entity.width,.85);
      engine.renderer.ctx.save();
      pose.apply(engine.renderer.ctx,screen.x,screen.y,entity.width,entity.height);
      alienPilot(engine.renderer.ctx,screen.x,screen.y,entity.width,entity.height,entity.hp,entity.maxHp,entity.direction,entity.hitFlash,entity.frame-engine.renderLag,entity.velY);
      engine.renderer.ctx.restore();
    } else if (drawCreature(engine.renderer,entity,screen.x,screen.y)) {
      // Keep shared hit flashes and warnings below the draw pass.
    } else if (entity instanceof Coin) {
      engine.renderer.jungleCoinPhase = entity.x * .019 + entity.y * .006;
      engine.renderer.drawCoin(screen.x, screen.y, entity.width, engine.renderer.poseTime);
    } else if (entity instanceof MovingPlatform) {
      lift(engine, screen.x, screen.y, entity.width, entity.height, Math.floor(entity.x / TILE_SIZE));
    } else if (entity instanceof Spring) {
      engine.renderer.drawSpring(screen.x, screen.y, entity.width, entity.height, entity.compress);
    } else if (entity instanceof Crate) {
      engine.renderer.drawCrate(screen.x, screen.y, entity.width, entity.height);
    } else if (entity instanceof Switch) {
      engine.renderer.drawSwitch(screen.x, screen.y, entity.width, entity.height, entity.pressed);
    } else if (entity instanceof Door) {
      engine.renderer.drawDoor(screen.x, screen.y, entity.width, entity.height, entity.open, entity.openTimer);
    } else if (entity instanceof FireBarrier) {
      engine.renderer.drawFireBarrier(screen.x, screen.y, entity.width, entity.height, entity.burn, engine.renderer.time, entity.swayPhase);
    } else if (entity instanceof SpinningCoin) {
      engine.renderer.drawSpinningCoin(screen.x, screen.y, entity.width, engine.renderer.time);
    } else if (entity instanceof SpecialCoin) {
      engine.renderer.drawSpecialCoin(screen.x, screen.y, entity.width, entity.height, engine.renderer.time, entity.slotIndex);
    } else if (entity instanceof Goomba) {
      engine.renderer.drawGroundShadow(screen.x + entity.width / 2, screen.y + entity.height, entity.width, entity.isDead ? 0.3 : 1);
      engine.renderer.drawGoomba(screen.x, screen.y, entity.width, entity.height, entity.frame-engine.renderLag, entity.isDead, entity.direction);
    } else if (entity instanceof Boss) {
      engine.renderer.drawGroundShadow(screen.x + entity.width / 2, screen.y + entity.height, entity.width, entity.isDead ? 0.3 : 1);
      engine.renderer.ctx.save();
      pose.apply(engine.renderer.ctx,screen.x,screen.y,entity.width,entity.height);
      engine.renderer.drawBoss(screen.x, screen.y, entity.width, entity.height, entity.direction, entity.frame-engine.renderLag, entity.hp, entity.maxHp, entity.isDead, entity.windupTimer);
      engine.renderer.ctx.restore();
    } else if (entity instanceof Koopa) {
      engine.renderer.drawGroundShadow(screen.x + entity.width / 2, screen.y + entity.height, entity.width);
      engine.renderer.drawKoopa(screen.x, screen.y, entity.width, entity.height, entity.direction, entity.frame, entity.isShell);
    } else if (entity instanceof Bat) {
      engine.renderer.drawBat(screen.x, screen.y, entity.width, entity.height, entity.frame, entity.direction);
    } else if (entity instanceof PowerUp) {
      if (entity.kind === 'star') {
        if (!jungleStar(engine.renderer.ctx,screen.x,screen.y,engine.renderer.time)) {
          engine.renderer.drawStar(screen.x, screen.y, entity.width, entity.height, engine.renderer.time);
        }
      } else if (entity.kind === 'fire') {
        engine.renderer.drawFireFlower(screen.x, screen.y, entity.width, entity.height, engine.renderer.time);
      } else if (entity.kind === 'magnet') {
        engine.renderer.drawCoinMagnet(screen.x, screen.y, entity.width, entity.height, engine.renderer.time);
      } else if (entity.kind === 'cape') {
        engine.renderer.drawCape(screen.x, screen.y, entity.width, entity.height, engine.renderer.time);
      } else if (entity.kind === 'wings') {
        engine.renderer.drawWings(screen.x, screen.y, entity.width, entity.height, engine.renderer.time);
      } else if (entity.kind === 'shield') {
        if(alien)saucer(engine.renderer.ctx,screen.x+12,screen.y+11,15,engine.renderer.time);
        else engine.renderer.drawShield(screen.x, screen.y, entity.width, entity.height, engine.renderer.time);
      } else if (entity.kind === 'clock') {
        engine.renderer.drawClock(screen.x, screen.y, entity.width, entity.height, engine.renderer.time);
      } else if (entity.kind === 'super') {
        engine.renderer.drawSuperStar(screen.x, screen.y, entity.width, entity.height, engine.renderer.time);
      } else {
        engine.renderer.drawCandy(screen.x, screen.y, entity.width, entity.height, engine.renderer.time, entity.emerging);
      }
    } else if (entity instanceof SpikeBall) {
      engine.renderer.drawSpikeBall(screen.x, screen.y, entity.width, entity.height, entity.roll, entity.isDead);
    } else if (entity instanceof Hornet) {
      engine.renderer.drawHornet(screen.x, screen.y, entity.width, entity.height, entity.direction, entity.diving, engine.renderer.time, entity.isDead);
    } else if (entity instanceof BanzaiBill) {
      engine.renderer.drawBanzaiBill(screen.x, screen.y, entity.width, entity.height, entity.direction, entity.isDead, engine.renderer.time);
    } else if (entity instanceof CharginChuck) {
      engine.renderer.drawGroundShadow(screen.x + entity.width / 2, screen.y + entity.height, entity.width, entity.isDead ? 0.3 : 1);
      engine.renderer.drawCharginChuck(screen.x, screen.y, entity.width, entity.height, entity.direction, entity.charging, entity.hitsTaken, entity.stunTimer > 0, entity.isDead, engine.renderer.time);
    } else if (entity instanceof BigBoo) {
      engine.renderer.drawBigBoo(screen.x, screen.y, entity.width, entity.height, entity.direction, entity.hidden, engine.renderer.time);
    } else if (entity instanceof BombOmb) {
      engine.renderer.drawBombOmb(
        screen.x, screen.y, entity.width, entity.height,
        entity.direction, entity.isLit, entity.fuseFraction, engine.renderer.time,
      );
    } else if (entity instanceof BombExplosion) {
      engine.renderer.drawBombExplosion(
        screen.x, screen.y, entity.width, entity.height, entity.progress,
      );
    } else if (entity instanceof PlayerFireball) {
      engine.renderer.drawPlayerFireball(
        screen.x, screen.y, entity.width, entity.height, entity.direction, engine.renderer.time,
      );
    } else if (entity instanceof Spider) {
      engine.renderer.drawSpider(screen.x, screen.y, entity.width, entity.height, entity.startY, entity.webLength, entity.frame);
    } else if (entity instanceof Crab) {
      engine.renderer.drawCrab(screen.x, screen.y, entity.width, entity.height, entity.frame, entity.isDead, entity.isAngry);
    } else if (entity instanceof Jellyfish) {
      engine.renderer.drawJellyfish(screen.x, screen.y, entity.width, entity.height, entity.frame);
    } else if (entity instanceof Kangaroo) {
      engine.renderer.drawKangaroo(screen.x, screen.y, entity.width, entity.height, entity.frame, entity.isDead, entity.direction);
    } else if (entity instanceof Rat) {
      engine.renderer.drawGroundShadow(screen.x + entity.width / 2, screen.y + entity.height, entity.width, entity.isDead ? 0.3 : 1);
      engine.renderer.drawRat(screen.x, screen.y, entity.width, entity.height, entity.frame, entity.isDead, entity.direction);
    } else if (entity instanceof TrashCan) {
      engine.renderer.drawGroundShadow(screen.x + entity.width / 2, screen.y + entity.height, entity.width, entity.isDead ? 0.3 : 1);
      engine.renderer.drawTrashCan(screen.x, screen.y, entity.width, entity.height, entity.frame, entity.isDead, entity.direction);
    } else if (entity instanceof Geyser) {
      engine.renderer.drawGeyser(screen.x, screen.y, entity.width, entity.height, entity.phase, entity.blastH, engine.renderer.time);
    } else if (entity instanceof RatBoss) {
      engine.renderer.drawGroundShadow(screen.x + entity.width / 2, screen.y + entity.height, entity.width, entity.isDead ? 0.3 : 1);
      engine.renderer.drawRatBoss(screen.x, screen.y, entity.width, entity.height, entity.frame, entity.isDead, entity.direction, entity.velY, entity.onGround, entity.hp, entity.maxHp, entity.rearing);
    } else if (entity instanceof Snake) {
      engine.renderer.drawSnake(screen.x, screen.y, entity.width, entity.height, entity.frame, entity.isDead, entity.direction);
    } else if (entity instanceof Fireball) {
      engine.renderer.drawFireball(screen.x, screen.y, entity.width, entity.height, entity.variant, engine.renderer.time, Math.atan2(entity.velY, entity.velX));
    } else if (entity instanceof Ghost) {
      engine.renderer.drawGhost(screen.x, screen.y, entity.width, entity.height, entity.direction, entity.variant, engine.renderer.time);
    } else if (entity instanceof Fish) {
      engine.renderer.drawFish(screen.x, screen.y, entity.width, entity.height, entity.direction, engine.renderer.time);
    } else if (entity instanceof Wizard) {
      engine.renderer.drawWizard(
        screen.x, screen.y, entity.width, entity.height,
        entity.direction, entity.frame,
        entity.castTimer < 30 && entity.active && !entity.isDead,
        entity.isDead, entity.teleportAlpha,
      );
    } else if (entity instanceof MagicBolt) {
      engine.renderer.drawMagicBolt(screen.x, screen.y, entity.width, entity.height, entity.frame);
    } else if (entity instanceof Ape) {
      engine.renderer.drawApe(screen.x, screen.y, entity.width, entity.height, entity.direction, entity.isDead, engine.renderer.time, entity.windupTimer);
    } else if (entity instanceof Seagull) {
      engine.renderer.drawSeagull(screen.x, screen.y, entity.width, entity.height, entity.direction, entity.diving, entity.isDead, engine.renderer.time);
    } else if (entity instanceof LavaSlime) {
      engine.renderer.drawGroundShadow(screen.x + entity.width / 2, screen.y + entity.height, entity.width, entity.isDead ? 0.3 : 1);
      engine.renderer.drawLavaSlime(screen.x, screen.y, entity.width, entity.height, entity.squish, entity.isDead, engine.renderer.time);
    } else if (entity instanceof Yeti) {
      engine.renderer.drawGroundShadow(screen.x + entity.width / 2, screen.y + entity.height, entity.width, entity.isDead ? 0.3 : 1);
      engine.renderer.drawYeti(screen.x, screen.y, entity.width, entity.height, entity.direction, entity.hitsTaken, entity.stunTimer > 0, entity.isDead, engine.renderer.time, entity.windupTimer);
    } else if (entity instanceof Knight) {
      engine.renderer.drawKnight(screen.x, screen.y, entity.width, entity.height, entity.direction, entity.hitsTaken, entity.stunTimer > 0, entity.blockFlash > 0, entity.isDead, engine.renderer.time);
    } else if (entity instanceof DragonEgg) {
      engine.renderer.drawDragonEgg(screen.x, screen.y, entity.width, entity.height, entity.cracking, entity.crackTimer, engine.renderer.time);
    } else if (entity instanceof BabyDragon) {
      engine.renderer.drawGroundShadow(screen.x + entity.width / 2, screen.y + entity.height, entity.width, entity.isDead ? 0.3 : 1);
      engine.renderer.drawBabyDragon(screen.x, screen.y, entity.width, entity.height, entity.direction, entity.isDead, entity.hatchPop, engine.renderer.time);
    } else if (entity instanceof MiniUFO) {
      engine.renderer.drawMiniUFO(screen.x, screen.y, entity.width, entity.height, entity.direction, entity.isDead, engine.renderer.time);
    } else if (entity instanceof Coconut) {
      engine.renderer.drawCoconut(screen.x, screen.y, entity.width, entity.height, entity.spin);
    } else if (entity instanceof Snowball) {
      engine.renderer.drawSnowball(screen.x, screen.y, entity.width, entity.height, entity.spin);
    } else if (entity instanceof UFOLaser) {
      engine.renderer.drawUFOLaser(screen.x, screen.y, entity.width, entity.height, engine.renderer.time);
    }
    if(pose.active && !engine.renderer.stillScenery && pose.landing>.12 &&
        (entity instanceof Boss || entity instanceof DeerBoss || entity instanceof RatBoss ||
        entity instanceof Yeti || entity instanceof Kangaroo)){
      const c=engine.renderer.ctx, size=1-pose.landing;
      c.save();c.globalAlpha=pose.landing*.7;c.fillStyle='#ffedcd';
      for(let side=-1;side<=1;side+=2)for(let k=0;k<3;k++){
        const dx=(.38+.08*k)*entity.width+size*(14+9*k);
        c.beginPath();c.ellipse(screen.x+entity.width/2+side*dx,
          screen.y+entity.height-size*(8+k*3),5+k,3+k,0,0,Math.PI*2);c.fill();
      }
      c.restore();
    }
    pose.active=false;
    if (entity.hitFlash > 0) engine.renderer.ctx.filter = 'none';

    // Telegraphing (Audit D1): schnelle Angreifer holen sichtbar aus. Solange
    // windupTimer > 0 läuft, schwebt ein pulsierendes Warn-„!" über dem Gegner
    // — faires Vorwarn-Fenster für Kinder, bevor Sturz/Sprint/Abschuss startet.
    if ((entity instanceof Goomba || entity instanceof Hornet || entity instanceof Seagull
         || entity instanceof BanzaiBill || entity instanceof CharginChuck)
        && !entity.isDead && entity.windupTimer > 0) {
      drawEnemyTelegraph(engine.renderer.ctx, screen.x+entity.width/2,screen.y,engine.renderer.stillScenery?0:pose.time);
      const dx=engine.player.x+engine.player.width/2-entity.x-entity.width/2;
      const dy=engine.player.y+engine.player.height/2-entity.y-entity.height/2;
      const angle=entity instanceof Hornet?Math.atan2(Math.max(1,dy),dx):
        entity instanceof Seagull?Math.atan2(SEAGULL_DIVE_SPEED,Math.sign(dx)*SEAGULL_SPEED*1.6):entity.direction<0?Math.PI:0;
      markAttack(engine,screen.x+entity.width/2,screen.y+entity.height/2,angle,entity.width*.5);
    }else if(entity instanceof SnakeBoss && entity.animState===1 && !entity.isDead){
      markAttack(engine,screen.x+entity.width/2,screen.y+entity.height*.76,entity.direction<0?Math.PI:0,entity.width*.45);
    }
  }

  // Ground-pound shockwaves: drawn AFTER entities so they overlay them.
  for (const s of engine.shockwaves) {
    const sw = engine.camera.worldToScreenInto(s.x, s.y, _s);
    engine.renderer.drawShockwave(sw.x, sw.y, s.age, s.max, s.radius);
  }

  // Flügelschlag-Puffs (Doppelsprung) — über den Entities.
  for (const f of engine.wingFlutters) {
    const fs = engine.camera.worldToScreenInto(f.x, f.y, _s);
    engine.renderer.drawWingFlutter(fs.x, fs.y, f.age, f.max, f.dir);
  }

  // Feinschliff: Coin-Pop-Ringe — über den Entities, am Sammelpunkt.
  for (const c of engine.coinPops) {
    const cs = engine.camera.worldToScreenInto(c.x, c.y, _s);
    engine.renderer.drawCoinPop(cs.x, cs.y, c.age, c.max, c.combo);
  }

  {
    const flagScreen = engine.camera.worldToScreenInto(engine.level.flagPosition.x, engine.level.flagPosition.y, _s);
    const poleHeight = groundRowOf(engine.level) * TILE_SIZE - engine.level.flagPosition.y;
    engine.renderer.drawFlag(flagScreen.x, flagScreen.y, poleHeight, engine.renderer.time);
  }

  // Mid-Level-Checkpoint-Flagge (Task #29). Säule + Wimpel; Farbe
  // wechselt von Stahlblau (inaktiv) auf Goldgelb (aktiviert).
  for(let i=0;i<engine.checkpoints.length;i++){
    const cp=engine.checkpoints[i];
    if(!engine.camera.isVisible(cp.x-48,cp.y,100,cp.poleHeight))continue;
    const cpScreen = engine.camera.worldToScreenInto(cp.x, cp.y, _s);
    engine.renderer.drawCheckpoint(
      cpScreen.x, cpScreen.y, cp.poleHeight,
      i<=engine.checkpointIndex, engine.renderer.time,
    );
  }
  race(engine);
  wave(engine);
  drawJourney(engine);
  drawMelody(engine);

  if (!engine.player.isDead || engine.player.deathTimer < 90) {
    const playerScreen = engine.camera.projectActor(engine.player, engine.renderLag, _s);
    heroShadow(engine,playerScreen.x,playerScreen.y,groundBaseRow);
    footLight(engine,playerScreen.x,playerScreen.y);
    // Time-Attack-Geist: interpolierte, durchsichtige Figur der Bestzeit-Spur.
    if (engine.ghostPlay && getSettings().showGhost) {
      const gp = engine.ghostPlay;
      const sf = engine.levelFrame / 2;      // float Sample-Position
      const k0 = Math.floor(sf);
      const t = sf - k0;                     // Interpolationsfaktor
      const i0 = k0 * 2, i1 = (k0 + 1) * 2;
      if (i1 + 1 < gp.length) {
        const gx = gp[i0] + (gp[i1] - gp[i0]) * t;
        const gy = gp[i0 + 1] + (gp[i1 + 1] - gp[i0 + 1]) * t;
        const pw = engine.player.width, ph = engine.player.height;
        const gsc = { x: 0, y: 0 };
        const gs = engine.camera.worldToScreenInto(gx + pw / 2, gy + ph / 2, gsc);
        const gctx = engine.renderer.ctx;
        gctx.save();
        gctx.globalAlpha = 0.3;
        gctx.fillStyle = '#7fbcff';
        gctx.beginPath();
        gctx.ellipse(gs.x, gs.y + ph * 0.12, pw * 0.3, ph * 0.32, 0, 0, Math.PI * 2);
        gctx.fill();
        gctx.beginPath();
        gctx.arc(gs.x, gs.y - ph * 0.26, pw * 0.24, 0, Math.PI * 2);
        gctx.fill();
        gctx.globalAlpha = 0.6;
        gctx.fillStyle = 'rgba(255,255,255,0.78)';
        gctx.font = 'bold 9px sans-serif';
        gctx.textAlign = 'center';
        gctx.fillText('BEST', gs.x, gs.y - ph * 0.52);
        gctx.restore();
      }
    }
    // Greifhaken: Seil + Haken-Spitze vom Spieler zum Anker (fährt schnell aus).
    if (engine.player.grappleActive) {
      const gctx = engine.renderer.ctx;
      const pw = engine.player.width, ph = engine.player.height;
      const held=engine.renderer.heroAnchor;
      const gpx = playerScreen.x + pw / 2 + (held.handY ? held.handX : 0), gpy = playerScreen.y + (held.handY || ph * 0.4);
      const gScratch = { x: 0, y: 0 };
      const gs = engine.camera.worldToScreenInto(engine.player.grappleX, engine.player.grappleY, gScratch);
      const prog = Math.min(1, engine.player.grappleAnim / 3);
      const ex = gpx + (gs.x - gpx) * prog, ey = gpy + (gs.y - gpy) * prog;
      gctx.save();
      gctx.strokeStyle = 'rgba(70,78,92,0.95)';
      gctx.lineWidth = 2.5; gctx.lineCap = 'round';
      gctx.beginPath(); gctx.moveTo(gpx, gpy); gctx.lineTo(ex, ey); gctx.stroke();
      gctx.fillStyle = '#aab0bc';
      gctx.beginPath(); gctx.arc(ex, ey, 4.5, 0, Math.PI * 2); gctx.fill();
      gctx.restore();
    }
    // Ship-it-Dash: faint Nachzieh-Silhouetten (Afterimage) hinter der Figur.
    if (engine.player.dashTrail.length > 0) {
      const dctx = engine.renderer.ctx;
      const pw = engine.player.width, ph = engine.player.height;
      const scratch = { x: 0, y: 0 };
      dctx.save();
      const n = engine.player.dashTrail.length;
      for (let i = n - 1; i >= 0; i--) {
        const tp = engine.player.dashTrail[i];
        const s = engine.camera.worldToScreenInto(tp.x, tp.y, scratch);
        dctx.globalAlpha = 0.26 * (1 - i / n);
        dctx.fillStyle = '#8fb8ff';
        dctx.beginPath();
        dctx.roundRect(s.x + pw * 0.2, s.y + ph * 0.08, pw * 0.6, ph * 0.9, 6);
        dctx.fill();
      }
      dctx.restore();
    }
    // Salto-Drehwinkel (rein visuell) für den Trampolin-Absprung.
    engine.renderer.playerFlipAngle = engine.player.flipSpin > 0
      ? (1 - engine.player.flipSpin / engine.player.flipTotal) * Math.PI * 2 * engine.player.flipDir
      : 0;
    // Tarzan-Absprung-„Wusch": goldene Bewegungs-Spur (0..1) + Richtung.
    engine.renderer.playerVineFling = engine.player.vineFlingTimer / 16;
    engine.renderer.playerVineFlingDir = engine.player.vineReleaseDir;
    const hero=engine.player;
    engine.renderer.heroPose=hero.motion.sample(engine.renderLag);
    engine.renderer.heroFacing=hero.direction;
    engine.renderer.heroAnchor.active=false;
    engine.renderer.heroAnchor.handY=0;
    const standing=hero.isPoweredUp?hero.poweredHeight:hero.normalHeight;
    engine.renderer.lowCeiling=hero.isDucking && !engine.physics.canFitAt(
      hero.x+hero.footInset,hero.y+hero.height-standing,hero.width-2*hero.footInset,standing);
    const drawPlayerSprite = () => engine.renderer.drawPlayer(
      playerScreen.x, playerScreen.y,
      engine.player.width, engine.player.height,
      engine.player.direction, engine.player.frame,
      engine.player.jungleControls ? !engine.player.onGround : engine.player.isJumping, engine.player.isRunning,
      engine.player.velY, engine.player.isDead,
      engine.player.invincibleTimer,
      engine.player.isDucking, engine.player.velX,
      // Mario-feel poses + P-meter shimmer
      engine.player.isSkidding, engine.player.isSliding,
      engine.player.isWallSliding, engine.player.isPCharged,
      // Star + ground-pound flags
      engine.player.starTimer, engine.player.starTotal,
      engine.player.isGroundPounding,
      // Landing-squash window — non-zero just after touchdown, larger
      // value (12) on hard falls, smaller (6) on regular hops.
      engine.player.landingFrame,
      // Form: Fiona (small) vs Lea (powered).
      engine.player.isPoweredUp,
      // Superkraft-Move (Radschlag / Einbein-Hüpfer) Fortschritt.
      engine.player.superMoveTimer, engine.player.superMoveTotal,
      // Charakterwahl: Lea-Sprite statt Fiona-Sprite.
      engine.player.character === 'lea',
      // Feuerblume-Zustand (Plüsch-Welt: Elefant-Form + Wasserspritzer).
      engine.player.hasFire,
      // Charakterwahl: Stephan-Sprite (echte Frames) global statt Lea/Fiona.
      engine.player.character === 'stephan',
      engine.player.character === 'vio',
      engine.player.hasCape, engine.player.isGliding,
    );
    if (!hero.isDead) aura(engine.renderer,playerScreen.x,playerScreen.y,hero.width,hero.height,
      hero.starTimer>0,hero.hasFire,hero.isPCharged);
    drawPlayerSprite();
    if(engine.player.shieldCharges>0) {
      const p=engine.player;
      if(alien)saucer(engine.renderer.ctx,playerScreen.x+p.width/2,playerScreen.y+p.height/2,p.height*.61,engine.renderer.time);
      else {
        bubble(engine.renderer,playerScreen.x+p.width/2,playerScreen.y+p.height/2,p.width*1.02,p.height*.64);
      }
    }
    if (engine.player.inPool) {
      let col=Math.floor((engine.player.x+engine.player.width/2)/TILE_SIZE);
      const row=engine.level.tiles[groundBaseRow];
      while (row[col-1]===TileType.WATER_TOP) col--;
      let count=0;
      while (row[col+count]===TileType.WATER_TOP) count++;
      const bank=engine.camera.worldToScreenInto(col*TILE_SIZE,groundBaseRow*TILE_SIZE,_s2);
      if (count) poolSurface(engine.renderer.ctx,bank.x,bank.y,count*TILE_SIZE,engine.renderer.time);
    }

    // Kuschel-Shop: gekaufter Kosmetik-Hut über dem Kopf (rein visuell).
    const anchor=engine.renderer.heroAnchor;
    const showWearables=!engine.player.isDead && !engine.renderer.playerFlipAngle &&
      engine.player.superMoveTimer<=0;
    // Hat and glasses turn with the head, around its middle.
    const withHead = (cx:number, draw:()=>void) => {
      const c=engine.renderer.ctx, y=playerScreen.y+anchor.eyeY;
      c.save();
      if(anchor.active){c.translate(cx,y);c.rotate(anchor.tilt);c.scale(anchor.turn,1);c.translate(-cx,-y);}
      draw();c.restore();
    };
    if (engine.player.cosmetic && showWearables) {
      const pw = engine.player.width, ph = engine.player.height;
      const facing = engine.player.direction >= 0 ? 1 : -1;
      // Kopf-Oberkante; beim Ducken sitzt der Kopf tiefer.
      const headTop = playerScreen.y + ph * (engine.player.isDucking && !engine.player.jungleControls ? 0.42 : 0.06);
      const cx = playerScreen.x + pw / 2 + (anchor.active ? anchor.headX : 0);
      // Sanfte Idle-Wippe synchron zur Figur.
      const bob = engine.player.onGround && !engine.player.isRunning
        ? Math.sin(engine.renderer.time * 0.08) * 0.6 : 0;
      withHead(cx, () => drawCosmeticHat(engine.renderer.ctx, engine.player.cosmetic!, cx, anchor.active ? playerScreen.y+anchor.crownY : headTop + bob, pw, facing));
    }

    // Boutique (E3): angelegte Brille als Gesichts-Overlay über den Augen.
    if (engine.player.cosmeticGlasses && showWearables) {
      const pw = engine.player.width, ph = engine.player.height;
      const facing = engine.player.direction >= 0 ? 1 : -1;
      // Augen-Höhe (beim Ducken sitzt der Kopf tiefer); leichte Idle-Wippe wie beim Hut.
      const eyeY = playerScreen.y + ph * (engine.player.isDucking ? (engine.player.jungleControls ? 0.39 : 0.52) : 0.20);
      const cx = playerScreen.x + pw / 2 + (anchor.active ? anchor.headX : 0);
      const bob = engine.player.onGround && !engine.player.isRunning
        ? Math.sin(engine.renderer.time * 0.08) * 0.6 : 0;
      withHead(cx, () => drawCosmeticGlasses(engine.renderer.ctx, engine.player.cosmeticGlasses!, cx, anchor.active ? playerScreen.y+anchor.eyeY : eyeY + bob, pw, facing));
    }

    // Boutique (E3): angelegtes Hals-Accessoire (Schal/Kette) am Hals.
    if (engine.player.cosmeticAccessory && showWearables) {
      const pw = engine.player.width, ph = engine.player.height;
      const facing = engine.player.direction >= 0 ? 1 : -1;
      const neckY = playerScreen.y + ph * (engine.player.isDucking ? 0.62 : 0.34);
      const cx = playerScreen.x + pw / 2 + (anchor.active ? anchor.headX : 0);
      const bob = engine.player.onGround && !engine.player.isRunning
        ? Math.sin(engine.renderer.time * 0.08) * 0.6 : 0;
      drawCosmeticAccessory(engine.renderer.ctx, engine.player.cosmeticAccessory, cx, anchor.active ? playerScreen.y+anchor.neckY : neckY + bob, pw, facing);
    }

    // Stadt: Regenschirm-Figur — bei kräftigem Regen öffnet die Spielerin im
    // Stehen automatisch einen kleinen Schirm (rein visuell). Der Öffnungsgrad
    // wird weich geführt, damit der Schirm sanft auf-/zugeht statt zu poppen.
    if (engine.level.theme === 'city') {
      const rain = cityRainIntensity(engine);
      const standing = engine.player.onGround && !engine.player.isDead
        && !engine.player.isDucking && !engine.player.isJumping
        && Math.abs(engine.player.velX) < 0.4;
      // Ziel: nur bei ordentlichem Regen UND ruhigem Stehen offen. Schwelle so
      // gewählt, dass der Schirm im Sturm-Zentrum (Default-Regen 0.6) voll
      // aufgeht, bei leichtem Niesel/Regler-unten aber geschlossen bleibt.
      const target = (standing && rain > 0.4) ? Math.min(1, (rain - 0.4) / 0.2) : 0;
      const u = engine.renderer.cityUmbrella;
      engine.renderer.cityUmbrella = u + (target - u) * 0.12;
      if (engine.renderer.cityUmbrella > 0.02) {
        drawUmbrella(
          engine,
          playerScreen.x + engine.player.width / 2,
          playerScreen.y,
          engine.renderer.cityUmbrella,
        );
      }
    }

    // „Super-Sammlerin"-Krone: sichtbare Belohnung über dem Kopf, sobald in
    // JEDER Welt alle Sonder-Münzen gesammelt sind. Sanftes Schweben + Glanz.
    if (engine.showCrown && !engine.player.isDead) {
      const ctx = engine.renderer.ctx;
      const t = engine.renderer.time;
      const cx = playerScreen.x + engine.player.width / 2;
      const cw = Math.max(18, engine.player.width * 0.5);
      const ch = cw * 0.62;
      const baseY = playerScreen.y - 5 + Math.sin(t * 0.12) * 1.8;
      const bx = cx - cw / 2, by = baseY, bw = cw, bh = ch;
      ctx.save();
      // weicher Glanz-Halo
      const glow = ctx.createRadialGradient(cx, by - bh * 0.4, 1, cx, by - bh * 0.4, cw);
      glow.addColorStop(0, 'rgba(255,236,150,0.5)');
      glow.addColorStop(1, 'rgba(255,236,150,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(cx, by - bh * 0.4, cw, 0, Math.PI * 2); ctx.fill();
      // Kronen-Körper (Gold-Verlauf)
      const grad = ctx.createLinearGradient(0, by - bh, 0, by + 2);
      grad.addColorStop(0, '#fff2ab'); grad.addColorStop(0.5, '#ffd23f'); grad.addColorStop(1, '#e0961a');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#a9740c'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx, by - bh * 0.4);
      ctx.lineTo(bx + bw * 0.2, by - bh * 1.0);      // Zacke links
      ctx.lineTo(bx + bw * 0.35, by - bh * 0.4);
      ctx.lineTo(bx + bw * 0.5, by - bh * 1.12);     // Zacke Mitte (höher)
      ctx.lineTo(bx + bw * 0.65, by - bh * 0.4);
      ctx.lineTo(bx + bw * 0.8, by - bh * 1.0);      // Zacke rechts
      ctx.lineTo(bx + bw, by - bh * 0.4);
      ctx.lineTo(bx + bw, by);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Edelsteine auf den Zacken
      const gems = ['#ff5d7a', '#5db6ff', '#7be08a'];
      const tips = [bx + bw * 0.2, bx + bw * 0.5, bx + bw * 0.8];
      const tipY = [by - bh * 1.0, by - bh * 1.12, by - bh * 1.0];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = gems[i];
        ctx.beginPath(); ctx.arc(tips[i], tipY[i] + bh * 0.14, Math.max(1.6, cw * 0.09), 0, Math.PI * 2); ctx.fill();
      }
      // Funkeln
      const spk = 0.5 + 0.5 * Math.sin(t * 0.2);
      ctx.fillStyle = `rgba(255,255,255,${0.5 + 0.4 * spk})`;
      ctx.beginPath(); ctx.arc(bx + bw * 0.32, by - bh * 0.5, 1.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  for (const p of engine.particles) {
    if (!p.alive) continue;
    const screen = engine.camera.projectActor(p, engine.renderLag, _s);

    if (p instanceof Particle) {
      engine.renderer.drawParticle(screen.x, screen.y, p.size, p.color, p.alpha);
    } else if (p instanceof FloatingText) {
      // Fix B-04: Punkte-Popups nicht in die obere HUD-Leiste steigen lassen
      // (dort wurden sie abgeschnitten). Untere Grenze knapp unter dem HUD.
      const py = Math.max(engine.renderer.viewportH * 0.12, screen.y);
      engine.renderer.drawFloatingText(screen.x, py, p.text, p.alpha, p.scale);
    }
  }

  if (room) return; // weather, sun rays and foreground plants stay outside
  const theme = engine.level.theme;
  if (theme !== 'jungle') for (const fx of engine.launched) {
    const t=fx.age, r=engine.renderer;
    const pos=engine.camera.worldToScreenInto(fx.x+fx.dir*t*8,fx.y-t*8+.22*t*t,_s);
    r.ctx.save();
    r.ctx.globalAlpha*=Math.min(1,(32-t)/12);
    if(drawCreature(r,fx.entity,pos.x,pos.y,t*.2*fx.dir)){r.ctx.restore();continue}
    if (fx.shell) r.drawKoopa(pos.x,pos.y,32,28,fx.dir,t,true);
    else worldEnemy(r,pos.x,pos.y,32,28,fx.dir,t,false,t*.2*fx.dir);
    r.ctx.restore();
  }
  if (theme === 'jungle') {
    for (const fx of engine.launched) {
      const t=fx.age, r=engine.renderer;
      const pos=engine.camera.worldToScreenInto(fx.x+fx.dir*t*8,fx.y-t*8+.22*t*t,_s);
      r.ctx.save();
      r.ctx.globalAlpha*=Math.min(1,(32-t)/12);
      jungleObject(r,fx.shell ? Art.Shell : Art.Boar,pos.x,pos.y,32,28,fx.dir,t*.2*fx.dir);
      r.ctx.restore();
    }
    jungleForeground(engine.renderer, engine.camera);
  }
  // Nothing full-screen lies over the play surface: figures, ground and finds
  // keep their own colours. Only a few near particles and low plants pass by.
  closeUp(engine);
  airInFront(engine);

  // Phase 3: dynamisches Licht/Dunkelheit in dunklen Welten (experimentell,
  // abschaltbar, ab 'mid'). Die Spielerin trägt eine wandernde Lichtquelle;
  // die Szene wird ringsum gedämpft abgedunkelt.
  const DARK: Partial<Record<string, number>> = { cave: 0.6, castle: 0.5, space: 0.66, underwater: 0.46 };
  const darkness = DARK[theme];
  if (darkness !== undefined && engine.renderer.quality !== 'low' && getSettings().dynamicLight) {
    const p = engine.player;
    const ps = engine.camera.projectActor(p,engine.renderLag,_s);
    engine.renderer.drawDynamicLighting([{ x: ps.x+p.width/2, y: ps.y+p.height/2, r: 150 }], darkness);
  }

}


// Stadt: Dachdeko (Antennen, Klimaanlagen, Wassertanks, Wäscheleinen, Neon)
// an den Dachkanten — welt-fest, stabil per Hash platziert, hinter den Figuren.
function cityHash(n: number): number { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }


// Stadt: Regen-Intensität aus Fortschritts-Kurve × Benutzer-Regler (0..1).
// Zentrale Quelle, damit Regen-Overlay UND Regenschirm-Figur dieselbe Stärke
// verwenden. dichte=0 → komplett trocken (kein Regen, kein Schirm).
function cityRainIntensity(engine: GameEngine): number {
  const span = Math.max(1, (engine.camera.worldWidth || engine.camera.width) - engine.camera.width);
  const prog = Math.max(0, Math.min(1, engine.camera.x / span));
  const peak = Math.exp(-Math.pow((prog - 0.6) / 0.24, 2));   // 0..1
  const base = 0.32 + 0.68 * peak;                             // 0.32..1
  const dichte = getSettings().regenDichte;                    // 0..1 (Default 0.6)
  return base * dichte;                                        // 0..1
}
// Stadt: leichter Regen (screen-space, diagonal, animiert über renderer.time).
function drawCityRain(engine: GameEngine, VW: number, VH: number) {
  const ctx = engine.renderer.ctx;
  const t = engine.renderer.time;
  const fx = getSettings().stadtEffekte;                       // Effekt-Regler
  const low = engine.renderer.quality === 'low';               // Low-End-Gating
  const dropK = low ? 0.55 : 1;                                // weniger Tropfen auf 'low'
  let intensity = cityRainIntensity(engine);                   // 0..1
  if (cityBossActive(engine)) intensity = Math.min(1, intensity + 0.25); // P12: Sturm im Finale
  if (intensity < 0.02) return;                                // Regler ganz unten → trocken
  // P6 · Böe: langsam schwankender Wind kippt Winkel & Tempo des Regens.
  const gust = Math.sin(t * 0.012) * 0.5 + Math.sin(t * 0.031 + 1.3) * 0.25; // -0.75..0.75
  const slant = 0.14 + gust * 0.16;
  ctx.save();
  // FERN-Ebene: viele kleine, blasse, langsame Tropfen (Tiefe).
  const NF = Math.round((20 + intensity * 46) * dropK);
  ctx.strokeStyle = `rgba(190,208,232,${(0.08 + intensity * 0.12).toFixed(3)})`;
  ctx.lineWidth = 0.8;
  for (let i = 0; i < NF; i++) {
    const sx = cityHash(i * 1.7) * (VW + 40) - 20;
    const speed = 4 + cityHash(i * 2.3) * 3;
    const len = 6 + cityHash(i * 3.1) * 5;
    const y = ((cityHash(i * 4.9) * VH) + t * speed) % (VH + len) - len;
    const x = sx + y * slant * 0.7;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * slant, y + len); ctx.stroke();
  }
  // NAH-Ebene: wenige große, kräftige, schnelle Tropfen.
  const NN = Math.round((14 + intensity * 40) * dropK);
  ctx.strokeStyle = `rgba(210,226,245,${(0.18 + intensity * 0.26).toFixed(3)})`;
  ctx.lineWidth = 1.3;
  for (let i = 0; i < NN; i++) {
    const sx = cityHash(i * 5.1 + 3) * (VW + 60) - 30;
    const speed = 9 + cityHash(i * 2.9) * 6;
    const len = 12 + cityHash(i * 3.7) * 10;
    const y = ((cityHash(i * 6.3) * VH) + t * speed) % (VH + len) - len;
    const x = sx + y * slant;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * slant, y + len); ctx.stroke();
  }
  ctx.restore();

  // P6 · Aufschlag-Spritzer auf der Dachfläche (kleine V-Ticks). Deko → auf 'low' aus.
  if (engine.level.groundRow !== undefined && intensity > 0.12 && !low) {
    const roofY = engine.camera.worldToScreenInto(engine.camera.x, engine.level.groundRow * TILE_SIZE, _s).y;
    if (roofY > 4 && roofY < VH - 2) {
      ctx.save();
      ctx.lineWidth = 0.8;
      const NS = Math.round(6 + intensity * 16);
      for (let i = 0; i < NS; i++) {
        const period = 26;
        const raw = t * 1.3 + i * 11;
        const ph = (raw % period) / period;
        const a = (1 - ph) * 0.5 * Math.min(1, intensity * 1.4);
        if (a <= 0.02) continue;
        const cyc = Math.floor(raw / period);
        const sx = cityHash(i * 7.7 + cyc * 2.3) * VW;
        const spread = ph * 4;
        ctx.strokeStyle = `rgba(212,228,246,${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(sx - spread, roofY - spread * 0.5);
        ctx.lineTo(sx, roofY);
        ctx.lineTo(sx + spread, roofY - spread * 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // P6 · Nebelschwaden: langsame, breite, blasse Bänder → Atmosphäre/Tiefe.
  // Deko → auf 'low' aus und mit Effekt-Regler skaliert.
  if (!low && fx > 0.02) {
    ctx.save();
    for (let i = 0; i < 2; i++) {
      const my = VH * (0.48 + i * 0.2);
      const mx = ((t * 0.3 + i * 320) % (VW + 420)) - 210;
      const g = ctx.createLinearGradient(mx, 0, mx + 320, 0);
      g.addColorStop(0, 'rgba(150,165,196,0)');
      g.addColorStop(0.5, `rgba(150,165,196,${((0.05 + intensity * 0.05) * fx).toFixed(3)})`);
      g.addColorStop(1, 'rgba(150,165,196,0)');
      ctx.fillStyle = g;
      ctx.fillRect(mx, my, 320, 32);
    }
    ctx.restore();
  }
}

// P12 · Ist die Monsterratte gesichtet (Boss-Kampf aktiv)?
function cityBossActive(engine: GameEngine): boolean {
  for (const e of engine.entities) {
    if (e.type === EntityType.RAT_BOSS) {
      const b = e as unknown as { sighted?: boolean; isDead?: boolean; dead?: boolean };
      if (b.sighted && !b.isDead && !b.dead) return true;
    }
  }
  return false;
}

// P12 · Boss-Arena-Overlay: roter Vignette-Rand + zwei schwenkende Scheinwerfer.
function drawCityBossArena(engine: GameEngine, VW: number, VH: number): void {
  const ctx = engine.renderer.ctx;
  const t = engine.renderer.time;
  ctx.save();
  const vg = ctx.createRadialGradient(VW / 2, VH * 0.5, VH * 0.28, VW / 2, VH * 0.5, VW * 0.72);
  vg.addColorStop(0, 'rgba(130,12,22,0)');
  vg.addColorStop(1, 'rgba(130,12,22,0.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VW, VH);
  // Scheinwerfer: Deko → auf 'low' aus, mit Effekt-Regler skaliert. Der rote
  // Vignette-Rand bleibt immer (trägt die Finale-Stimmung, ist billig).
  const fx = getSettings().stadtEffekte;
  if (engine.renderer.quality !== 'low' && fx > 0.05) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 2; i++) {
      const bx = VW * (0.35 + i * 0.3) + Math.sin(t * 0.03 + i * 2.1) * 42;
      const bg = ctx.createLinearGradient(bx, 0, bx, VH * 0.72);
      bg.addColorStop(0, `rgba(255,238,196,${(0.12 * fx).toFixed(3)})`);
      bg.addColorStop(1, 'rgba(255,238,196,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(bx - 6, 0); ctx.lineTo(bx - 42, VH * 0.72); ctx.lineTo(bx + 42, VH * 0.72); ctx.lineTo(bx + 6, 0);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

// Stadt: kleiner Regenschirm über dem Kopf der Figur (rein visuell). `open`
// (0..1) skaliert Höhe/Breite, damit der Schirm weich aufgeht. `cx` = Kopf-
// Mitte (Screen), `topY` = obere Sprite-Kante, `dir` = Blickrichtung.
function drawUmbrella(engine: GameEngine, cx: number, topY: number, open: number) {
  if (!Number.isFinite(cx) || !Number.isFinite(topY)) return;
  const o = Math.max(0, Math.min(1, open));
  const ctx = engine.renderer.ctx;
  const t = engine.renderer.time;
  const rw = 20 * o;                         // halbe Schirm-Breite
  const rh = 11 * o;                          // Kuppel-Höhe
  const sway = Math.sin(t * 0.06) * 1.4 * o;  // leichtes Wippen
  const domeY = topY - 12 - rh;               // Kuppel sitzt über dem Kopf
  const tipX = cx + sway;
  ctx.save();
  // Griff (dünner Stab + kleiner J-Haken) vom Kopf zur Kuppel.
  ctx.strokeStyle = '#6b4a2e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, topY - 2);
  ctx.lineTo(tipX, domeY + rh);
  ctx.stroke();
  // Schirmkuppel: rot-weiße Segmente als Halbkreis-Fächer.
  const segs = 6;
  for (let i = 0; i < segs; i++) {
    const a0 = Math.PI + (i / segs) * Math.PI;
    const a1 = Math.PI + ((i + 1) / segs) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(tipX, domeY + rh);
    ctx.arc(tipX, domeY + rh, rw, a0, a1, false);
    ctx.closePath();
    ctx.fillStyle = (i % 2 === 0) ? '#e5484d' : '#fbe9ea';
    ctx.fill();
  }
  // Randbogen + kleine Spitze oben.
  ctx.strokeStyle = '#b8353a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(tipX, domeY + rh, rw, Math.PI, Math.PI * 2, false);
  ctx.stroke();
  ctx.fillStyle = '#b8353a';
  ctx.beginPath();
  ctx.ellipse(tipX, domeY + rh - 1, 1.4 * o, 2.4 * o, 0, 0, Math.PI * 2);
  ctx.fill();
  // Sanfte Tropfen, die vom Schirmrand abperlen (nur bei fast offenem Schirm).
  if (o > 0.7) {
    ctx.fillStyle = 'rgba(200,220,240,0.5)';
    for (let i = 0; i < 3; i++) {
      const dphase = ((t * 0.9 + i * 40) % 60) / 60;
      const dx = tipX + (i === 1 ? rw : -rw) * (i === 2 ? 0 : 1);
      const dy = domeY + rh + dphase * 14;
      ctx.beginPath(); ctx.ellipse(dx, dy, 0.9, 1.6, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}



// ---------------------------------------------------------------------------
// Gefahren-Marker vor tödlichem Wasser (Gameplay-Audit „G-Wasser").
// Findet je Wasserstelle die linke ANLAUFKANTE (fester, begehbarer Boden direkt
// links von tödlichem Wasser — genau die Kante, an der ein von links nach rechts
// laufendes Kind ungewarnt hineinfällt) und zeichnet dort ein sanft wippendes
// gelbes Warndreieck mit „!". Kein Text → auch für Nicht-Leser sofort lesbar.
// Die Anlaufkante (nicht jede Wasser-Spalte) bekommt den Marker, damit der Look
// ruhig bleibt. Rein visuell, keine Kollision, kein Gameplay-Effekt.
const _deadlyWater = (t: TileType): boolean =>
  t === TileType.WATER_TOP || t === TileType.WATER;

// Oberste tödliche-Wasser-Reihe einer Spalte (oder -1). Nur „Oberflächen"-Wasser
// nahe der Bodenlinie ist relevant — tiefes Deko-Wasser bleibt außen vor.
function _waterSurfaceRow(level: GameEngine['level'], col: number): number {
  const H = level.height;
  for (let r = 0; r < H; r++) {
    if (_deadlyWater(level.tiles[r]?.[col])) return r;
  }
  return -1;
}

function drawWaterHazardWarnings(engine: GameEngine, startCol: number, endCol: number): void {
  const level = engine.level;
  const ctx = engine.renderer.ctx;
  const TS = TILE_SIZE;
  const t = engine.renderer.time;
  // Etwas über den sichtbaren Rand hinaus prüfen, damit ein Marker am Bildrand
  // nicht plötzlich auftaucht/verschwindet.
  const from = Math.max(1, startCol - 1);
  const to = Math.min(level.width - 1, endCol + 1);
  for (let c = from; c <= to; c++) {
    const wsr = _waterSurfaceRow(level, c);
    if (wsr < 0) continue;                       // Spalte c hat kein tödliches Wasser
    // Linke Anlaufkante: c-1 ist an der Wasseroberfläche fester, begehbarer Boden.
    const lipT = level.tiles[wsr]?.[c - 1] ?? TileType.EMPTY;
    if (!isSolidForCollision(lipT)) continue;    // links ist selbst Wasser/Luft → keine Kante
    if (_deadlyWater(lipT)) continue;
    // Marker über der Bodenkante (Tile c-1), leicht Richtung Wasser gerückt.
    const gx = (c - 1) * TS;
    const gy = wsr * TS;
    const screen = engine.camera.worldToScreenInto(gx, gy, _s);
    const bob = Math.sin(t * 0.12 + c) * 2.2;
    const cx = screen.x + TS * 0.86;             // an die rechte (Wasser-)Kante des Lip-Tiles
    const cy = screen.y - 15 + bob;              // über dem Boden schwebend
    drawCautionTriangle(ctx, cx, cy, 15);
  }
}

// ---------------------------------------------------------------------------
// Telegraphing (Audit D1): pulsierendes Warn-„!" über einem schnellen
// Angreifer, solange er ausholt. (cx, topY) = Kopf-Oberkante-Mitte.
function markAttack(g:GameEngine,x:number,y:number,angle:number,offset:number){
  const c=g.renderer.ctx;
  c.save();c.translate(x,y);c.rotate(angle);
  const t=g.renderer.stillScenery?0:(g.renderer.enemyPose.time*.4)%5;
  c.lineCap=c.lineJoin='round';
  for(let i=0;i<3;i++){
    const u=offset+7+i*10+t;
    c.globalAlpha=.96-i*.19;
    c.beginPath();c.moveTo(u,-4);c.lineTo(u+4,0);c.lineTo(u,4);
    c.strokeStyle='#632139';c.lineWidth=5;c.stroke();
    c.strokeStyle='#ffdc70';c.lineWidth=2.5;c.stroke();
  }
  c.restore();
}

function drawEnemyTelegraph(ctx: CanvasRenderingContext2D, cx: number, topY: number, t: number): void {
  const pulse = 0.55 + 0.45 * Math.sin(t * 0.5);
  const bob = Math.sin(t * 0.5) * 1.6;
  const y = topY - 13 + bob;
  ctx.save();
  // expandierender Warn-Ring
  const ringR = 8 + pulse * 5;
  ctx.strokeStyle = `rgba(255,70,70,${0.5 * (1 - pulse)})`;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, y, ringR, 0, Math.PI * 2); ctx.stroke();
  // roter Kreis mit weißem „!"
  ctx.fillStyle = '#ff3b3b';
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, y, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.fillRect(cx - 1.1, y - 4, 2.2, 5);
  ctx.beginPath(); ctx.arc(cx, y + 3.4, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Kuschel-Shop: prozedurale Kosmetik-Hüte über dem Kopf der Figur (F1).
// (cx, topY) = Kopf-Oberkante-Mitte; w = Spielerbreite (Skalierung); facing = ±1.
// Alle Hüte zeichnen von topY nach OBEN, sitzen also auf dem Kopf. Keine Assets.
export function drawCosmeticHat(
  ctx: CanvasRenderingContext2D, id: string, cx: number, topY: number, w: number, facing: number,
): void {
  const u = w / 24; // Referenz: Spielerbreite ~24px
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const outline = (lw: number, col: string) => { ctx.lineWidth = lw; ctx.strokeStyle = col; };
  switch (id) {
    case 'blume': {
      // Blümchen seitlich am Kopf (Richtung Blickseite).
      const fx = cx + facing * 6 * u, fy = topY + 2 * u, r = 3.1 * u;
      ctx.fillStyle = '#ff8fc4';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * r, fy + Math.sin(a) * r, 2.2 * u, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.arc(fx, fy, 2.1 * u, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'schleife': {
      // Große Schleife obendrauf.
      const by = topY - 1 * u, wing = 5.2 * u, hh = 3.6 * u;
      ctx.fillStyle = '#ff5fa2'; outline(1.4, '#b33071');
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, by);
        ctx.lineTo(cx + s * wing, by - hh);
        ctx.lineTo(cx + s * wing, by + hh);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.arc(cx, by, 1.9 * u, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'cap': {
      // Schirmmütze: Kuppel + Schirm in Blickrichtung.
      const baseY = topY + 1.5 * u, r = 6.2 * u;
      ctx.fillStyle = '#2f7bd6'; outline(1.3, '#1c4f8f');
      ctx.beginPath(); ctx.arc(cx, baseY, r, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Schirm
      ctx.beginPath();
      ctx.moveTo(cx + facing * 1 * u, baseY);
      ctx.quadraticCurveTo(cx + facing * 9 * u, baseY + 0.5 * u, cx + facing * 10.5 * u, baseY + 2.4 * u);
      ctx.quadraticCurveTo(cx + facing * 8 * u, baseY + 2.2 * u, cx + facing * 1 * u, baseY + 1.6 * u);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#eef4ff';
      ctx.beginPath(); ctx.arc(cx, baseY - r * 0.62, 1.5 * u, 0, Math.PI * 2); ctx.fill(); // Knopf
      break;
    }
    case 'party': {
      // Spitzer Kegel-Hut mit Streifen + Bommel.
      const baseY = topY + 2 * u, apexY = topY - 12 * u, half = 5.4 * u;
      const grd = ctx.createLinearGradient(cx - half, apexY, cx + half, baseY);
      grd.addColorStop(0, '#ff6b6b'); grd.addColorStop(0.5, '#ffd23f'); grd.addColorStop(1, '#4fc3f7');
      ctx.fillStyle = grd; outline(1.3, '#7a3d9c');
      ctx.beginPath();
      ctx.moveTo(cx, apexY); ctx.lineTo(cx + half, baseY); ctx.lineTo(cx - half, baseY);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Bommel
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(cx, apexY, 2 * u, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'zylinder': {
      // Zylinder: Krempe + hoher Zylinder + Band.
      const brimY = topY + 1.5 * u;
      ctx.fillStyle = '#2b2b33'; outline(1.3, '#000');
      ctx.beginPath(); ctx.ellipse(cx, brimY, 8 * u, 2.2 * u, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillRect(cx - 5 * u, topY - 11 * u, 10 * u, 12.5 * u);
      ctx.strokeRect(cx - 5 * u, topY - 11 * u, 10 * u, 12.5 * u);
      ctx.fillStyle = '#e0413f';
      ctx.fillRect(cx - 5 * u, brimY - 3.4 * u, 10 * u, 2.6 * u); // Band
      break;
    }
    case 'krone': {
      // Goldkrone mit Zacken + Edelsteinen.
      const baseY = topY + 1 * u, topZ = topY - 6.5 * u, half = 6.4 * u;
      ctx.fillStyle = '#ffcf33'; outline(1.3, '#b8860b');
      ctx.beginPath();
      ctx.moveTo(cx - half, baseY);
      ctx.lineTo(cx - half, topZ + 2 * u);
      ctx.lineTo(cx - half * 0.5, baseY - 3 * u);
      ctx.lineTo(cx, topZ);
      ctx.lineTo(cx + half * 0.5, baseY - 3 * u);
      ctx.lineTo(cx + half, topZ + 2 * u);
      ctx.lineTo(cx + half, baseY);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      const gems: [number, string][] = [[-half * 0.5, '#ff5fa2'], [0, '#4fc3f7'], [half * 0.5, '#7cf29b']];
      for (const [dx, col] of gems) {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(cx + dx, baseY - 1.4 * u, 1.5 * u, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'stern': {
      // Haarreif mit leuchtendem Stern.
      const arcY = topY + 2 * u;
      outline(1.8 * u, '#c9a0ff');
      ctx.beginPath(); ctx.arc(cx, arcY, 6.2 * u, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      const sx = cx, sy = topY - 6 * u;
      // Glühen
      const gl = ctx.createRadialGradient(sx, sy, 0, sx, sy, 6 * u);
      gl.addColorStop(0, 'rgba(255,240,150,0.9)'); gl.addColorStop(1, 'rgba(255,240,150,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(sx, sy, 6 * u, 0, Math.PI * 2); ctx.fill();
      // Fünfzackiger Stern
      ctx.fillStyle = '#ffe45e'; outline(1.1, '#d9a400');
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const rr = i % 2 === 0 ? 4 * u : 1.7 * u;
        const px = sx + Math.cos(a) * rr, py = sy + Math.sin(a) * rr;
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    }
    default: break;
  }
  ctx.restore();
}

/**
 * Kosmetik-Brille über den Augen (Gesichts-Overlay). Anker (cx, eyeY) = Augen-
 * mitte, Skalierung `w` = Referenz-Körperbreite (u = w/24), analog drawCosmeticHat.
 */
export function drawCosmeticGlasses(
  ctx: CanvasRenderingContext2D, id: string, cx: number, eyeY: number, w: number, _facing: number,
): void {
  const u = w / 24;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  switch (id) {
    case 'sonnenbrille': {
      const off = 2.6 * u, lw = 2.5 * u, lh = 2.2 * u;
      // Bügel zu den Ohren.
      ctx.strokeStyle = '#20242e'; ctx.lineWidth = 1.1 * u;
      ctx.beginPath(); ctx.moveTo(cx - off - lw * 0.7, eyeY - 0.2 * u); ctx.lineTo(cx - off - lw * 1.5, eyeY - 0.7 * u); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + off + lw * 0.7, eyeY - 0.2 * u); ctx.lineTo(cx + off + lw * 1.5, eyeY - 0.7 * u); ctx.stroke();
      // Steg.
      ctx.beginPath(); ctx.moveTo(cx - 0.9 * u, eyeY); ctx.lineTo(cx + 0.9 * u, eyeY); ctx.stroke();
      for (const s of [-1, 1]) {
        const lx = cx + s * off;
        ctx.fillStyle = '#1b2531';
        ctx.beginPath(); ctx.ellipse(lx, eyeY, lw, lh, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#0e1218'; ctx.lineWidth = 1.0 * u; ctx.stroke();
        ctx.fillStyle = 'rgba(160,205,255,0.55)';
        ctx.beginPath(); ctx.ellipse(lx - lw * 0.32, eyeY - lh * 0.34, lw * 0.34, lh * 0.24, -0.5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'herzbrille': {
      const off = 2.7 * u, r = 1.5 * u;
      ctx.strokeStyle = '#e0413f'; ctx.lineWidth = 1.0 * u;
      ctx.beginPath(); ctx.moveTo(cx - 0.9 * u, eyeY); ctx.lineTo(cx + 0.9 * u, eyeY); ctx.stroke();
      for (const s of [-1, 1]) {
        const lx = cx + s * off;
        ctx.fillStyle = '#ff5fa2';
        // Herz aus zwei Bögen + Spitze.
        ctx.beginPath();
        ctx.arc(lx - r * 0.55, eyeY - r * 0.2, r * 0.7, Math.PI, 0);
        ctx.arc(lx + r * 0.55, eyeY - r * 0.2, r * 0.7, Math.PI, 0);
        ctx.lineTo(lx, eyeY + r * 1.3);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'nerdbrille': {
      // Runde schwarze Nerd-Gläser mit dickem Rahmen + hellem Glas.
      const off = 2.5 * u, rr = 1.9 * u;
      // Bügel zu den Ohren.
      ctx.strokeStyle = '#20242e'; ctx.lineWidth = 1.0 * u;
      ctx.beginPath(); ctx.moveTo(cx - off - rr, eyeY - 0.2 * u); ctx.lineTo(cx - off - rr * 1.7, eyeY - 0.7 * u); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + off + rr, eyeY - 0.2 * u); ctx.lineTo(cx + off + rr * 1.7, eyeY - 0.7 * u); ctx.stroke();
      // Steg.
      ctx.beginPath(); ctx.moveTo(cx - 0.7 * u, eyeY - 0.3 * u); ctx.lineTo(cx + 0.7 * u, eyeY - 0.3 * u); ctx.stroke();
      for (const s of [-1, 1]) {
        const lx = cx + s * off;
        ctx.fillStyle = 'rgba(200,230,255,0.6)';
        ctx.beginPath(); ctx.arc(lx, eyeY, rr, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#1a1d24'; ctx.lineWidth = 1.4 * u;
        ctx.beginPath(); ctx.arc(lx, eyeY, rr, 0, Math.PI * 2); ctx.stroke();
        // Glanzpunkt.
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath(); ctx.arc(lx - rr * 0.35, eyeY - rr * 0.35, rr * 0.28, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'sternbrille': {
      // Verspielte Stern-Gläser (fünfzackig), sonnengelb mit Rahmen.
      const off = 2.7 * u, R = 2.2 * u;
      ctx.strokeStyle = '#f5a623'; ctx.lineWidth = 1.0 * u;
      ctx.beginPath(); ctx.moveTo(cx - 0.9 * u, eyeY); ctx.lineTo(cx + 0.9 * u, eyeY); ctx.stroke();
      for (const s of [-1, 1]) {
        const lx = cx + s * off;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const ang = -Math.PI / 2 + k * Math.PI / 5;
          const rad = k % 2 === 0 ? R : R * 0.45;
          const px = lx + Math.cos(ang) * rad, py = eyeY + Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = '#ffd23f'; ctx.fill();
        ctx.strokeStyle = '#c8871a'; ctx.lineWidth = 0.9 * u; ctx.stroke();
      }
      break;
    }
    default: break;
  }
  ctx.restore();
}

/**
 * Kosmetik-Accessoire am Hals (Front-Overlay). Anker (cx, neckY) = Halsmitte,
 * Skalierung `w` = Referenz-Körperbreite (u = w/24).
 */
export function drawCosmeticAccessory(
  ctx: CanvasRenderingContext2D, id: string, cx: number, neckY: number, w: number, facing: number,
): void {
  const u = w / 24;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  switch (id) {
    case 'schal': {
      const band = 4.4 * u, h = 1.9 * u;
      ctx.fillStyle = '#e0413f';
      ctx.fillRect(cx - band, neckY - h / 2, band * 2, h);
      ctx.strokeStyle = '#9e2b28'; ctx.lineWidth = 1 * u;
      ctx.strokeRect(cx - band, neckY - h / 2, band * 2, h);
      const ex = cx + facing * 1.6 * u; // hängendes Ende vorne, Blickrichtung
      ctx.fillStyle = '#e0413f';
      ctx.fillRect(ex - 1.2 * u, neckY + h / 2, 2.4 * u, 5 * u);
      ctx.strokeRect(ex - 1.2 * u, neckY + h / 2, 2.4 * u, 5 * u);
      ctx.fillStyle = '#fff3b0'; // Streifen + Fransen
      ctx.fillRect(cx - band, neckY - 0.3 * u, band * 2, 0.6 * u);
      ctx.fillRect(ex - 1.2 * u, neckY + h / 2 + 3.6 * u, 2.4 * u, 0.7 * u);
      break;
    }
    case 'kette': {
      ctx.strokeStyle = '#ffcf33'; ctx.lineWidth = 1.1 * u; // Goldkette
      ctx.beginPath(); ctx.arc(cx, neckY - 2.5 * u, 4 * u, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      const py = neckY + 2.2 * u, r = 1.6 * u; // Herz-Anhänger
      ctx.fillStyle = '#ff5fa2';
      ctx.beginPath();
      ctx.arc(cx - r * 0.5, py - r * 0.2, r * 0.55, Math.PI, 0);
      ctx.arc(cx + r * 0.5, py - r * 0.2, r * 0.55, Math.PI, 0);
      ctx.lineTo(cx, py + r); ctx.closePath(); ctx.fill();
      break;
    }
    case 'schleife': {
      // Elegante Fliege am Hals: zwei Dreiecks-Flügel + Mittelknoten.
      const wing = 3.0 * u, hh = 1.9 * u;
      ctx.fillStyle = '#7b3ff2'; ctx.strokeStyle = '#5326b0'; ctx.lineWidth = 0.9 * u;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, neckY);
        ctx.lineTo(cx + s * wing, neckY - hh);
        ctx.lineTo(cx + s * wing, neckY + hh);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      // Mittelknoten.
      ctx.fillStyle = '#4a1f9e';
      ctx.fillRect(cx - 0.9 * u, neckY - 1.3 * u, 1.8 * u, 2.6 * u);
      break;
    }
    case 'blume': {
      // Blüte auf der Brust: fünf Blütenblätter + gelbe Mitte.
      const py = neckY + 1.2 * u, pr = 1.35 * u, ring = 1.9 * u;
      ctx.fillStyle = '#ff7eb6';
      for (let k = 0; k < 5; k++) {
        const ang = -Math.PI / 2 + k * (Math.PI * 2 / 5);
        const bx = cx + Math.cos(ang) * ring, by = py + Math.sin(ang) * ring;
        ctx.beginPath(); ctx.arc(bx, by, pr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.arc(cx, py, 1.35 * u, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e0a800'; ctx.lineWidth = 0.6 * u; ctx.stroke();
      break;
    }
    default: break;
  }
  ctx.restore();
}

// Ein kompaktes Warndreieck (gelb, dunkler Rand, „!") — zentriert auf (cx, cy),
// `s` = Höhe in px. Bewusst simpel & flach, damit es zum Tile-Look passt.
function drawCautionTriangle(ctx: CanvasRenderingContext2D, cx: number, cy: number, _s: number): void {
  warnSign(ctx, cx, cy);
}


// Welt 19: Palmwedel-Cluster in den oberen Ecken als Vordergrund-Occluder
// (Tiefe). Nur ab dem Tropen-Abschnitt, leichtes Wiegen, auf 'low'/Regler-0 aus.
// #2: gemischte Tiefen (dunkle vorne / hellere dahinter), mehr Wedel, zwei
// versetzte Wiege-Phasen → lebendigeres, weicheres Blätterdach.
const _PALM_DEEP = 'rgba(13,38,19,0.94)', _PALM_DEEPL = 'rgba(20,54,28,0.86)';
const _PALM_LITE = 'rgba(30,66,34,0.80)', _PALM_LITEL = 'rgba(48,90,46,0.72)';
// Welt 19 (#3): Etappen-Banner. Beim Betreten einer neuen Etappe (Alpen → Tropen →
// Küste, je ein Drittel der Strecke) blendet oben kurz ein dezentes Banner ein. Modul-
// State merkt sich die aktuelle Etappe; wechselt sie (auch beim Neustart, wenn der
// Spieler zurück auf Etappe 1 springt), startet die Einblendung neu.
let _vacStage = -1;
let _vacBannerT = -1e9;
const VAC_STAGE_NAMES = ['Alpen', 'Tropen-Lagune', 'Küste'];
function drawVacationStageBanner(engine: GameEngine, VW: number): void {
  const t = engine.renderer.time;
  const col = engine.player.x / TILE_SIZE;
  const stage = Math.min(2,Math.floor(col*3/engine.level.width));
  if (stage !== _vacStage) { _vacStage = stage; _vacBannerT = t; }
  const age = t - _vacBannerT;
  const DUR = 165, FIN = 20, FOUT = 45;
  if (age < 0 || age > DUR) return;
  let a = 1;
  if (age < FIN) a = age / FIN;
  else if (age > DUR - FOUT) a = (DUR - age) / FOUT;
  a = Math.max(0, Math.min(1, a));
  if (a <= 0.02) return;
  const ctx = engine.renderer.ctx;
  const label = `Etappe ${stage + 1}: ${VAC_STAGE_NAMES[stage]}`;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(label).width;
  const padX = 16, h = 24, w = tw + padX * 2 + 14;
  const x = Math.round((VW - w) / 2);
  const y = Math.round(38 + (1 - a) * -6);   // leichter Slide-Down bei Einblendung
  // Pille
  ctx.beginPath();
  const r = 12;
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  ctx.fillStyle = 'rgba(24,20,14,0.74)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,238,198,0.55)'; ctx.lineWidth = 1; ctx.stroke();
  // kleines Kompass-/Reise-Icon (Pfeil im Kreis)
  const ix = x + padX + 1, iy = y + h / 2;
  ctx.strokeStyle = '#ffe6a6'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(ix, iy, 4.5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffe6a6';
  ctx.beginPath(); ctx.moveTo(ix - 2.4, iy + 2.4); ctx.lineTo(ix + 3, iy - 3); ctx.lineTo(ix + 1, iy + 0.4); ctx.closePath(); ctx.fill();
  // Text
  ctx.fillStyle = '#fff3da'; ctx.textAlign = 'left';
  ctx.fillText(label, x + padX + 13, iy + 0.5);
  ctx.restore();
}





function renderPostLayer(engine: GameEngine): void {
  if (!engine.bonusRoom) renderSurfaceEffects(engine);
  const VW = engine.renderer.viewportW, VH = engine.renderer.viewportH;
  drawWarpFlash(engine, VW, VH);
}

function renderSurfaceEffects(engine: GameEngine): void {
  const theme = engine.level.theme;
  const VW = engine.renderer.viewportW;
  const VH = engine.renderer.viewportH;

  if (theme === 'vacation') drawVacationStageBanner(engine, VW);

  // P12 · Boss-Arena: sobald die Monsterratte gesichtet ist, legt sich eine
  // dramatische Bühne über die Szene (roter Vignette-Rand + schwenkende
  // Scheinwerfer). Unter Regen/Vordergrund gezeichnet.
  if (theme === 'city' && cityBossActive(engine)) drawCityBossArena(engine, VW, VH);

  // Stadt: Blitz-Aufhellung (Screen-Space) — dezenter Schein über der ganzen
  // Szene. Bewusst schwach gehalten, damit die Skyline-Silhouette (Backlight im
  // Hintergrund) nicht überstrahlt wird; der Haupt-Effekt sitzt im Himmel.
  if (theme === 'city' && engine.renderer.cityFlash > 0.01) {
    const ctx = engine.renderer.ctx;
    ctx.save();
    ctx.globalAlpha = Math.min(0.22, engine.renderer.cityFlash * 0.22);
    ctx.fillStyle = '#e2ebff';
    ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
  }
  // Stadt: Nieselregen als Screen-Space-Overlay (über allem, unter HUD).
  if (theme === 'city') drawCityRain(engine, VW, VH);
}

function drawWarpFlash(engine: GameEngine, VW:number, VH:number) {
  // Warp-Flash: kurzes helles Aufblenden beim Röhren-Teleport (Screen-Space).
  if (engine.warpFlash > 0) {
    const ctx = engine.renderer.ctx;
    ctx.save();
    ctx.globalAlpha = (engine.warpFlash / 14) * 0.9;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
  }

  // HUD (lives/coins/score/time) and the pause/game-over/level-complete
  // dialogs are now owned exclusively by the React DOM overlay in
  // pages/game.tsx. The canvas only draws gameplay so we don't get a
  // double-rendered UI on top of the DOM overlay.
}

// ===========================================================================
// AP 1.4: Interaktives Gras. Zeichnet an freien Boden-Oberkanten (solides
// Tile mit leerem Raum darüber) ein paar Halme, die sich im Wind wiegen und
// sich vom Spieler-Fußpunkt wegbiegen, wenn er nah vorbeiläuft. Deterministisch
// über einen Positions-Hash, damit das Gras zwischen Frames stabil steht.
// ===========================================================================
function grassHash(a: number, b: number): number {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}


// Boden-Deko: streut an ~20% der freien Boden-Oberkanten ein größeres,
// abwechslungsreiches Objekt (Farn, Busch oder Blume) — deterministisch per
// Hash, damit es beim Scrollen stabil bleibt. Ergänzt den Gras-Überhang.
// Turn-Reifen (Turnhalle) im Vordergrund: farbige Ringe auf dünnen Ständern,
// die die Figur beim Durchspringen umrahmen (im Zentrum liegt eine Bonus-Münze).
// Positionen sind fest auf das Turnen-Level abgestimmt.
function drawGymHoops(engine: GameEngine, VW: number, _VH: number): void {
  const ctx = engine.renderer.ctx;
  const t = engine.renderer.time;
  const HOOPS: [number, number, boolean][] = [[82, 10, false], [112, 10, true]];
  for (const [original, row, blue] of HOOPS) {
    const j=engine.level.journey;
    const col=j && original>=j.start ? original+j.length : original;
    const p = engine.camera.worldToScreenInto(col * TILE_SIZE + TILE_SIZE / 2, row * TILE_SIZE + TILE_SIZE / 2, _s);
    if (!Number.isFinite(p.x) || p.x < -70 || p.x > VW + 70) continue;
    const R = 27;
    const foot = engine.camera.worldToScreenInto(col * TILE_SIZE + TILE_SIZE / 2, 13 * TILE_SIZE, _s2);
    column(ctx, 'pole', p.x - 6, p.y + R, foot.y - p.y - R - 4);
    put(ctx, 'foot', p.x - 18, foot.y - 14.6);
    turn(ctx, blue ? 'hoopBlue' : 'hoop', p.x, p.y, 0, 1 + Math.sin(t * .08 + col) * .02);
  }
}

// Schwing-Ringe (Turnhalle): Pendel-Ringe an Riemen von der Decke, gezeichnet an
// ihrer aktuellen Schwingposition (gleiche Formel wie die Physik in engine.ts).
function drawGymSwingRings(engine: GameEngine, VW: number, _VH: number): void {
  const rings = engine.level.swingRings;
  if (!rings || !rings.length) return;
  const ctx = engine.renderer.ctx;
  const clock = engine.levelFrame;
  for (let i = 0; i < rings.length; i++) {
    const ring = rings[i];
    const pivotWX = ring.col * TILE_SIZE + TILE_SIZE / 2;
    const pivotWY = ring.row * TILE_SIZE;
    const ang = SWING_AMP * Math.sin(clock * SWING_DRIVE + i * 1.3);
    const rwx = pivotWX + ring.len * Math.sin(ang);
    const rwy = pivotWY + ring.len * Math.cos(ang);
    const piv = engine.camera.worldToScreenInto(pivotWX, pivotWY, _s);
    const rp = engine.camera.worldToScreenInto(rwx, rwy, _s2);
    if (!Number.isFinite(rp.x) || rp.x < -60 || rp.x > VW + 60) continue;
    swingRope(ctx, piv.x, piv.y, rp.x, rp.y, 0);
    turn(ctx, 'ring', rp.x, rp.y + 8, -ang);
  }
}

// Tarzan-Schwingseile (Turnhalle): lange, geflochtene Kletterseile, die als
// Pendel von der Decke schwingen (gleiche Formel wie die Physik in engine.ts).
// Gezeichnet als leicht gebogenes, geflochtenes Seil mit Griff-Knoten am Ende.
function drawGymSwingRopes(engine: GameEngine, VW: number, _VH: number): void {
  const ropes = engine.level.swingRopes;
  if (!ropes || !ropes.length) return;
  const ctx = engine.renderer.ctx;
  const clock = engine.levelFrame;
  for (let i = 0; i < ropes.length; i++) {
    const v = ropes[i];
    const pivotWX = v.col * TILE_SIZE + TILE_SIZE / 2;
    const pivotWY = v.row * TILE_SIZE;
    let ang = ROPE_SWING_AMP * Math.sin(clock * ROPE_SWING_DRIVE + (v.phase ?? i * 1.1));
    // Nachschwingen nach einem Absprung: abklingender „Twang" auf den Winkel.
    const kf = engine.vineKickFrame[i];
    if (kf !== undefined) {
      const el = clock - kf;
      if (el >= 0 && el < 48) ang += 0.3 * Math.exp(-el * 0.07) * Math.sin(el * 0.42);
    }
    const endWX = pivotWX + v.len * Math.sin(ang);
    const endWY = pivotWY + v.len * Math.cos(ang);
    const piv = engine.camera.worldToScreenInto(pivotWX, pivotWY, _s);
    const end = engine.camera.worldToScreenInto(endWX, endWY, _s2);
    if (!Number.isFinite(end.x) || (end.x < -60 && piv.x < -60) || (end.x > VW + 60 && piv.x > VW + 60)) continue;
    swingRope(ctx, piv.x, piv.y, end.x, end.y, Math.sin(ang) * 10, engine.level.theme === 'jungle' ? 'vine' : 'rope');
    turn(ctx, 'knot', end.x, end.y + 5, -ang);
  }
}


function renderGroundDecor(
  engine: GameEngine,
  startCol: number, endCol: number, startRow: number, endRow: number,
): void {
  const ctx = engine.renderer.ctx;
  const theme = engine.level.theme;
  const isGrass = theme === 'jungle' || theme === 'beach' || theme === 'australia' || theme === 'bluefield';
  const isDry = theme === 'australia' || theme === 'beach';
  const BUSHPALS: Record<string, string[]> = {
    jungle:    ['#1d6a26', '#2a8f34', '#54c45e'],
    // Strand/Outback: trockene Dünen-/Steppengras-Töne statt lush Grün, damit die
    // Deko-Büschel zum sandigen Boden passen (v473).
    beach:     ['#86924a', '#a4ac64', '#c6c98a'],
    australia: ['#8a6f30', '#a88f42', '#c9b25e'],
    bluefield: ['#1e3a8a', '#2d52c4', '#4a7be0'],
  };
  // Stein-/Akzent-Paletten je Nicht-Gras-Welt.
  const ROCKPALS: Record<string, string[]> = {
    cave:       ['#4a4a5a', '#6a6a7e', '#8c8ca0'],
    volcano:    ['#3a241e', '#56362c', '#74493a'],
    ice:        ['#bcd8ee', '#d8ecf8', '#ffffff'],
    castle:     ['#5e5870', '#7e7890', '#9c96ac'],
    space:      ['#44445e', '#62627e', '#82829e'],
    underwater: ['#2a6470', '#3a8490', '#52a2ae'],
    sky:        ['#cfd6e4', '#e2e8f2', '#ffffff'],
    // Innen-Böden (v455): school/trampoline hatten keinen Eintrag und fielen auf
    // die dunkelgraue Höhlen-Palette zurück → dunkle "Stein"-Flecken auf hellem
    // Schulboden. Warm-helle bzw. bühnenfarbene Töne fügen die Boden-Deko ein.
    school:     ['#c4a878', '#d8c298', '#efe0bc'],
    trampoline: ['#3a3552', '#4e4874', '#6a6298'],
    // Turnhalle: warme Parkett-/Matten-Töne für die Bodendeko (statt Höhlengrau).
    gym:        ['#c69a5e', '#dcb87e', '#f0dca8'],
    // Plüsch-Traumland: weiche Pastell-Töne (Teppich/Patchwork) statt Höhlengrau.
    plush:      ['#e8b7c8', '#f3cfa0', '#cfe0c0'],
  };
  const pal = isGrass ? BUSHPALS[theme] : (ROCKPALS[theme] || ROCKPALS.cave);
  const FLOWERS = theme === 'bluefield'
    ? ['#9fc0ff', '#ffffff', '#ffe680', '#c9d8ff', '#bcd0ff']   // Wiesen-Töne: Kornblume, Gänseblümchen, sanftes Gelb
    : ['#ff6b9d', '#ffd24a', '#ff8c42', '#c77dff', '#ffffff', '#ff5e5e'];
  const density = theme === 'bluefield' ? 0.66 : 0.82;          // bluefield dichter (~34% statt ~18%)
  ctx.save();
  ctx.lineCap = 'round';
  for (let row = startRow; row <= endRow; row++) {
    for (let col = startCol; col <= endCol; col++) {
      const tile = engine.level.tiles[row][col];
      if (tile === TileType.EMPTY || !isSolidForCollision(tile)) continue;
      const above = engine.level.tiles[row - 1]?.[col] ?? TileType.EMPTY;
      if (above !== TileType.EMPTY) continue;
      // Unter Hügeln kein Ebenen-Gras — sonst steht eine Gras-Linie auf
      // Ebenen-Höhe unter dem Hügel (das Bodenband liefert dort das Gras).
      if (isInHill(engine.level.terrainHills, col * TILE_SIZE + TILE_SIZE / 2)) continue;
      if (theme !== 'bluefield' && grassHash(col * 2 + 1, row * 3 + 2) <= density) continue;
      const screen = engine.camera.worldToScreenInto(col * TILE_SIZE, row * TILE_SIZE, _s);
      const bx = screen.x + TILE_SIZE / 2;
      const by = screen.y + 1;
      const pick = grassHash(col * 7, row * 5);
      if (isGrass) {
        if (theme === 'bluefield') {
          // Halme kommen jetzt aus EINER Quelle (Bodenband) → Ebene = Hügel.
          if (grassHash(col * 5, row * 9) > 0.9) decorFlower(ctx, bx, by, FLOWERS, col, row);
        } else if (isDry) {
          // Trockene Welten: überwiegend Grasbüschel + Trockenstrauch, nur
          // vereinzelt eine Blume (gedämpfter Stiel statt saftigem Grün).
          if (pick < 0.55) decorFern(ctx, bx, by, pal);
          else if (pick < 0.86) decorBush(ctx, bx, by, pal);
          else decorFlower(ctx, bx, by, FLOWERS, col, row, '#9a8340', '#b09a4e');
        } else if (pick < 0.4) decorFern(ctx, bx, by, pal);
        else if (pick < 0.72) decorBush(ctx, bx, by, pal);
        else decorFlower(ctx, bx, by, FLOWERS, col, row);
      } else if (theme === 'underwater') {
        if (pick < 0.55) decorSeaweed(ctx, bx, by, pal);
        else decorRock(ctx, bx, by, pal);
      } else if (theme === 'cave' || theme === 'space' || theme === 'ice') {
        if (pick < 0.6) decorRock(ctx, bx, by, pal);
        else decorCrystal(ctx, bx, by, pal, theme);
      } else {
        decorRock(ctx, bx, by, pal); // volcano, castle, sky
      }
    }
  }
  ctx.restore();
}

function decorFern(ctx: CanvasRenderingContext2D, bx: number, by: number, pal: string[]): void {
  const fronds = 6;
  for (let f = 0; f < fronds; f++) {
    const ang = -Math.PI / 2 + (f - (fronds - 1) / 2) * 0.34;
    const len = 13 + (f % 2) * 5;
    const ex = bx + Math.cos(ang) * len;
    const ey = by + Math.sin(ang) * len;
    ctx.strokeStyle = pal[1];
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + Math.cos(ang) * len * 0.5, by + Math.sin(ang) * len * 0.5 - 3, ex, ey);
    ctx.stroke();
    ctx.strokeStyle = pal[2];
    ctx.lineWidth = 0.9;
    for (let s = 0.35; s < 0.95; s += 0.28) {
      const sx = bx + Math.cos(ang) * len * s;
      const sy = by + Math.sin(ang) * len * s - 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy); ctx.lineTo(sx - 3, sy - 2.5);
      ctx.moveTo(sx, sy); ctx.lineTo(sx + 3, sy - 2.5);
      ctx.stroke();
    }
  }
}

function decorBush(ctx: CanvasRenderingContext2D, bx: number, by: number, pal: string[]): void {
  const lumps: [number, number, number][] = [[0, 0, 9], [-7, 2, 7], [7, 1, 7], [-3, -4, 6], [4, -3, 6]];
  for (const [dx, dy, r] of lumps) {
    ctx.fillStyle = pal[0];
    ctx.beginPath(); ctx.ellipse(bx + dx, by - r * 0.6 + dy, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
  }
  for (const [dx, dy, r] of lumps) {
    ctx.fillStyle = pal[1];
    ctx.beginPath(); ctx.ellipse(bx + dx, by - r * 0.6 + dy - 1, r * 0.7, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = pal[2];
  ctx.beginPath(); ctx.ellipse(bx - 2, by - 9, 3, 2, 0, 0, Math.PI * 2); ctx.fill();
}

function decorFlower(ctx: CanvasRenderingContext2D, bx: number, by: number, colors: string[], col: number, row: number, stemCol = '#2e7d32', leafCol = '#3a9d42'): void {
  ctx.strokeStyle = stemCol;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 12); ctx.stroke();
  ctx.fillStyle = leafCol;
  ctx.beginPath(); ctx.ellipse(bx + 3, by - 6, 3, 1.5, 0.5, 0, Math.PI * 2); ctx.fill();
  const fy = by - 13;
  const color = colors[Math.floor(grassHash(col * 3, row * 9) * colors.length) % colors.length];
  ctx.fillStyle = color;
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    ctx.beginPath(); ctx.ellipse(bx + Math.cos(a) * 3, fy + Math.sin(a) * 3, 2.2, 2.2, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffd54a';
  ctx.beginPath(); ctx.arc(bx, fy, 1.8, 0, Math.PI * 2); ctx.fill();
}

function decorRock(ctx: CanvasRenderingContext2D, bx: number, by: number, pal: string[]): void {
  const rocks: [number, number, number, number][] = [[0, 0, 8, 7], [-6, 1, 5, 4]];
  for (const [dx, dy, rw, rh] of rocks) {
    ctx.fillStyle = pal[0];
    ctx.beginPath();
    ctx.moveTo(bx + dx - rw, by + dy);
    ctx.lineTo(bx + dx - rw * 0.5, by + dy - rh);
    ctx.lineTo(bx + dx + rw * 0.3, by + dy - rh * 0.9);
    ctx.lineTo(bx + dx + rw, by + dy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal[2];
    ctx.beginPath();
    ctx.moveTo(bx + dx - rw * 0.5, by + dy - rh);
    ctx.lineTo(bx + dx + rw * 0.3, by + dy - rh * 0.9);
    ctx.lineTo(bx + dx, by + dy - rh * 0.4);
    ctx.closePath(); ctx.fill();
  }
}

function decorCrystal(ctx: CanvasRenderingContext2D, bx: number, by: number, _pal: string[], theme: string): void {
  const glow = theme === 'space' ? '#5be0ff' : theme === 'ice' ? '#bfeeff' : '#4fc7c0';
  const spikes: [number, number, number][] = [[0, 14, 3], [-5, 9, 2.5], [5, 10, 2.5]];
  for (const [dx, h, w] of spikes) {
    ctx.fillStyle = glow;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(bx + dx - w, by);
    ctx.lineTo(bx + dx, by - h);
    ctx.lineTo(bx + dx + w, by);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(bx + dx, by - h);
    ctx.lineTo(bx + dx - w * 0.4, by - h * 0.4);
    ctx.lineTo(bx + dx + w * 0.4, by - h * 0.4);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function decorSeaweed(ctx: CanvasRenderingContext2D, bx: number, by: number, pal: string[]): void {
  for (let b = 0; b < 4; b++) {
    const off = (b - 1.5) * 4;
    const h = 15 + (b % 2) * 6;
    ctx.strokeStyle = b % 2 === 0 ? pal[1] : pal[2];
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(bx + off, by);
    ctx.quadraticCurveTo(bx + off + 6, by - h * 0.5, bx + off - 2, by - h);
    ctx.stroke();
  }
}


// A full route now exceeds the texture width on many phones. Reuse a few
// viewport-adjacent strips; the next one is painted before it is needed. Each one is painted in world coordinates
// with the same border sampling, so a join never cuts a slope or a gap.
const stripCols=8, stripWidth=stripCols*TILE_SIZE, seam=2;
// Filled up front: a camera cut may use any slot first.
const strips=Array.from({length:8},()=>({canvas:null as HTMLCanvasElement|null,index:-1,scale:0,parts:0}));
// The strip ahead is painted in quarters, one every few frames: in one piece it
// took as long as a whole frame and could be felt at a sprint.
const quarters=4;
let terrainFrame=0;
let terrainToken='';
const TERRAIN_CACHE_THEMES = new Set(['jungle','beach','australia','bluefield','sky','ice','forest']);

function drawTerrainBand(engine: GameEngine, startCol:number, endCol:number) {
  const level=engine.level,cam=engine.camera,r=engine.renderer;
  const texture=level.theme==='jungle' ? jungleGround : worldGround(level.theme);
  if(!texture && !TERRAIN_CACHE_THEMES.has(level.theme)){
    renderTerrainHills(engine,startCol,endCol);
    return;
  }
  const token=[level.theme,level.width,level.journey?.rank,texture && texture.naturalWidth].join('/');
  if(terrainToken!==token){
    terrainToken=token;
    for(const slot of strips)slot.index=-1;
  }
  const floor=groundRowOf(level)*TILE_SIZE;
  // No taller than the highest hill of the level, plus room for grass and flowers.
  const peak=(level.terrainHills??[]).reduce((m,q)=>Math.max(m,q.peakTiles),0);
  const top=Math.max(0,floor-Math.min(8,Math.ceil(peak)+2)*TILE_SIZE);
  const height=floor+3*TILE_SIZE+6-top;
  const origin=cam.worldToScreenInto(0,top,_s);
  const left=Math.max(0,-origin.x), right=Math.min(level.width*TILE_SIZE,left+r.viewportW+2);
  // One texel per device pixel. A hair of overlap hides the joints.
  const scale=Math.min(2.6,Math.max(1,r.baseDeviceScale));
  let busy=false;
  terrainFrame++;
  const from=Math.floor(left/stripWidth),to=Math.ceil(right/stripWidth),end=Math.ceil(level.width/stripCols);
  // First what is in view. Then, if nothing was missing, one strip of the way ahead or back.
  for(const i of [...Array.from({length:to-from},(_,n)=>from+n),to,from-1]){
    const ahead=i>=to||i<from;
    if(i<0||i>=end||ahead&&(busy||to-from+2>strips.length))continue;
    const x=i*stripWidth;
    const cached=strips[i%strips.length];
    const cv=cached.canvas??=document.createElement('canvas');
    if(cached.index!==i||cached.scale!==scale){
      cached.index=i;cached.scale=scale;cached.parts=0;
      cv.width=Math.ceil((stripWidth+seam*2)*scale);cv.height=Math.ceil(height*scale);
    }
    if(cached.parts<quarters&&!(ahead&&terrainFrame%3)){
      busy=true;
      const ctx=cv.getContext('2d');
      if(!ctx){renderTerrainHills(engine,startCol,endCol);return;}
      const old=r.ctx, cols=stripCols/quarters;
      r.ctx=ctx;
      engine.camera={
        x,y:top,width:stripWidth,height,worldWidth:cam.worldWidth,worldHeight:cam.worldHeight,
        worldToScreenInto(wx:number,wy:number,out:{x:number;y:number}){
          out.x=wx-x;out.y=wy-top;return out;
        },
      } as typeof cam;
      try{
        do{
          // Cut on whole pixels, so the quarters join without a line.
          const n=cached.parts++, edge=(q:number)=>q===0?0:q===quarters?cv.width:Math.round((q*cols*TILE_SIZE+seam)*scale);
          ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.beginPath();ctx.rect(edge(n),0,edge(n+1)-edge(n),cv.height);ctx.clip();
          ctx.setTransform(scale,0,0,scale,seam*scale,0);
          renderTerrainHills(engine,Math.max(0,i*stripCols+n*cols-1),Math.min(level.width-1,i*stripCols+(n+1)*cols));
          ctx.restore();
        }while(!ahead&&cached.parts<quarters);
      }finally{r.ctx=old;engine.camera=cam;}
    }
    if(ahead)continue;
    const a=Math.max(x-(i?seam/2:0),left),w=Math.min(x+stripWidth+seam/2,right)-a;
    // Over flat ground most of a strip is empty air, which need not be copied.
    const hill=(level.terrainHills??[]).reduce((m,q)=>q.startCol<=(i+1)*stripCols&&q.endCol>=i*stripCols-1?Math.max(m,q.peakTiles):m,0);
    const air=Math.max(0,floor-(Math.ceil(hill)+2)*TILE_SIZE-top), p=cam.worldToScreenInto(a,top+air,_s);
    r.ctx.imageSmoothingEnabled=true;
    r.ctx.drawImage(cv,(a-x+seam)*scale,air*scale,w*scale,(height-air)*scale,p.x,p.y,w,height-air);
  }
}

function renderTerrainHills(
  engine: GameEngine, startCol: number, endCol: number,
): void {
  const ctx = engine.renderer.ctx;
  const theme = engine.level.theme;
  const isGrassWorld = theme === 'jungle' || theme === 'beach' || theme === 'australia' || theme === 'bluefield' || theme === 'forest';
  const isDry = theme === 'australia' || theme === 'beach'; // Sandkruste statt Gras (Outback/Strand)
  const isCloud = theme === 'sky';
  const isIce = theme === 'ice';
  if (!isGrassWorld && !isCloud && !isIce && !worldGround(theme)) return; // Gras-Welten + Wolken + Eis
  const hills = engine.level.terrainHills ?? [];
  // Erd- und Gras-Töne exakt wie drawGroundTile / renderJungleGrass, damit der
  // Hügel in Farbe UND Textur (Kiesel, struppiges Gras) mit dem Boden verschmilzt.
  const PAL: Record<string, { soilBot: string; soil: string[]; narbe: string[]; pebble: string[]; grass: { deep: string; base: string; mid: string; hi: string } }> = {
    jungle: {
      soilBot: '#331a0c',
      soil: ['#7a5033', '#6b4226', '#5e3822', '#52301c', '#4a2818', '#3d1f10', '#331a0c'],
      narbe: ['#5cb848', '#4a9e3a', '#3d8a30', '#357a28', '#7a5033'],
      pebble: ['#8a7a6a', '#7a6a5a', '#6a5a4a', '#9a8a7a'],
      grass: { deep: '#2c6a22', base: '#3d8a30', mid: '#54b441', hi: '#83db66' },
    },
    beach: {
      // Strand: goldener Sand statt grüner Wiese. Sandkruste obenauf, passend
      // zum sandigen Kachelboden (drawBeachGroundTile).
      soilBot: '#684e26',
      soil: ['#caa86a', '#bd9a5c', '#a8854a', '#967340', '#806030', '#745628', '#684e26'],
      narbe: ['#eaddb0', '#dcc78c', '#c8ac6c', '#b0904e', '#caa86a'],
      pebble: ['#e0c890', '#cab078', '#f0dca8'],
      grass: { deep: '#a8844a', base: '#c2a062', mid: '#dcc088', hi: '#f0e0b8' },
    },
    australia: {
      // Outback: KEINE grüne Wiese. Rot-sandige Erde mit einer trockenen
      // Sandkruste obenauf (narbe/grass in Sand-/Ocker-Tönen statt Grün).
      soilBot: '#4e2c14',
      soil: ['#b5723a', '#a5642f', '#8e5226', '#7a441e', '#653819', '#582f16', '#4e2c14'],
      narbe: ['#d68a54', '#c2763f', '#a85f30', '#8e4e26', '#b0793f'],
      pebble: ['#d8ac72', '#c2925a', '#ecc38a'],
      grass: { deep: '#7a4a24', base: '#9c6030', mid: '#c08a4e', hi: '#e0b477' },
    },
    bluefield: {
      soilBot: '#1b3472',
      soil: ['#2d52c4', '#2a4cb6', '#2646a6', '#234096', '#213c8a', '#1e387e', '#1b3472'],
      narbe: ['#4a7be0', '#3a64c8', '#2d52b0', '#264596', '#2a3a5a'],
      pebble: ['#5a6a8a', '#4a5a7a', '#3a4a6a', '#6a7a9a'],
      grass: { deep: '#1e3a8a', base: '#2d52c4', mid: '#3f6fe0', hi: '#6b9bf5' },
    },
    forest: {
      // Waldboden: warme, dunkle Erde + sattes Moosgrün (etwas tiefer als Dschungel).
      soilBot: '#2e1b0e',
      soil: ['#6f4a2e', '#623f26', '#573620', '#4c2e1a', '#432814', '#382010', '#2e1b0e'],
      narbe: ['#4e9e3e', '#3f8a32', '#347a2a', '#2c6a24', '#6f4a2e'],
      pebble: ['#8a7a6a', '#7a6a5a', '#6a5a4a', '#9a8a7a'],
      grass: { deep: '#25601e', base: '#367e2a', mid: '#4aa23a', hi: '#74c85a' },
    },
  };
  const pal = PAL[theme] ?? PAL.jungle;
  const hexToRGB = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  // Erd-Stops (7): Boden-Vereinheitlichung (v395) — GENAU dieselbe front-lastige
  // Verteilung wie drawGroundTile (Ebene), damit die Erde am Hügel gleich schnell
  // abdunkelt (dünner heller Streifen) statt einen breiten hellen Verlauf zu
  // zeigen. Bluefield nutzt (wie sein Ebenen-Tile) gleichmäßige Stops.
  const SOIL_FR = theme === 'bluefield'
    ? [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1]
    : [0, 0.15, 0.35, 0.55, 0.75, 0.9, 1];
  const soilRGB: [number, [number, number, number]][] = pal.soil.map((h, i) => [SOIL_FR[i] ?? i / (pal.soil.length - 1), hexToRGB(h)]);
  const narbeRGB: [number, [number, number, number]][] = pal.narbe.map((h, i) => [i / (pal.narbe.length - 1), hexToRGB(h)]);
  const step = 5;
  const baseRow = groundRowOf(engine.level);
  const tiles = engine.level.tiles;
  const RENDER_DROP = 2.5;
  // Begehbarer Grundboden: baseRow ist Naturboden (GROUND/GROUND_TOP). Was
  // darauf steht (Blöcke, Pipes), unterbricht die Linie nicht.
  const isGroundCol = (c: number): boolean => {
    if (c < 0 || c >= engine.level.width) return false;
    const t = tiles[baseRow][c];
    if (theme!=='jungle' && worldGround(theme)) return bankTile(t);
    return t === TileType.GROUND || t === TileType.GROUND_TOP || t === TileType.ICE || t === TileType.ICE_TOP
      || (theme === 'jungle' && (t === TileType.MOSS_GROUND || t === TileType.WATER_TOP));
  };
  // Zusammenhängende Boden-Segmente im erweiterten Sichtbereich (echte Grenzen
  // an Wasser/Abgründen). Eine durchgehende Kurve pro Segment, Hügel inklusive.
  // A painted bank only draws what is asked for, but knows where it begins,
  // so grass and texture run on from one strip to the next.
  const whole = theme === 'jungle' || !!worldGround(theme);
  const scanA = whole ? 0 : Math.max(0, startCol - 40);
  const scanB = whole ? engine.level.width - 1 : Math.min(engine.level.width - 1, endCol + 40);
  const viewA = (startCol - .5) * TILE_SIZE, viewB = (endCol + 1.5) * TILE_SIZE;
  const segments: { a: number; b: number }[] = [];
  {
    let s = -1;
    for (let c = scanA; c <= scanB; c++) {
      if (isGroundCol(c)) { if (s < 0) s = c; }
      else if (s >= 0) { segments.push({ a: s, b: c - 1 }); s = -1; }
    }
    if (s >= 0) segments.push({ a: s, b: scanB });
  }

  ctx.save(); // Gesamtes Bodenband kapseln, damit kein Clip/Alpha-State leakt.
  for (const seg of segments) {
    if (seg.b < startCol - 2 || seg.a > endCol + 2) continue;
    const x0 = seg.a * TILE_SIZE;
    const x1 = (seg.b + 1) * TILE_SIZE;
    const bottomWorldY = (baseRow + 3) * TILE_SIZE;
    const EDGE = 0; // Segmente enden an echten Grenzen; kein Überlapp über Lücken
    const x0e = x0 - EDGE;
    const x1e = x1 + EDGE;
    const surfY = (wx: number) => (smoothGroundY(hills, wx) ?? baseRow * TILE_SIZE) + RENDER_DROP;

    // Hilfsfunktion: gefülltes Band entlang der Kurve (top/bot = px-Abstand
    // unter der Oberfläche; bot < 0 ⇒ bis zum unteren Rand).
    const curveBandPath = (top: number, bot: number) => {
      ctx.beginPath();
      let f = true;
      for (let wx = x0e; wx <= x1e; wx += step) {
        const p = engine.camera.worldToScreenInto(wx, surfY(wx) + top, _s);
        if (f) { ctx.moveTo(p.x, p.y); f = false; } else ctx.lineTo(p.x, p.y);
      }
      for (let wx = x1e; wx >= x0e; wx -= step) {
        const yy = bot < 0 ? bottomWorldY : surfY(wx) + bot;
        const p = engine.camera.worldToScreenInto(wx, yy, _s);
        ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
    };

    const surface = (wx:number) => surfY(wx)-RENDER_DROP;
    const painted = theme === 'jungle'
      ? paintJungleBank(ctx,engine.camera,x0,x1,bottomWorldY,surface,viewA,viewB)
      : paintBank(ctx,engine.camera,theme,x0,x1,bottomWorldY,surface,viewA,viewB);
    if (painted) {
      const at=engine.camera.worldToScreenInto(0,0,_s);
      ctx.save();ctx.translate(at.x,at.y);
      edge(ctx,theme,x0,x1,surface,viewA,viewB);
      ctx.restore();
      continue;
    }

    // Wolken-Hügel (Sky): weiche weiße Masse mit hellblauen Unterschatten und
    // fluffiger Bogen-Oberkante statt Erde/Gras.
    if (isCloud) {
      // a) Hellblauer Unterschatten über die ganze Hügelform (Volumen).
      curveBandPath(0, -1);
      ctx.fillStyle = '#b9cde6';
      ctx.fill();
      // b) Weiche weiße Wolkenmasse (oberer Bereich).
      curveBandPath(0, 46);
      ctx.fillStyle = '#eef4fc';
      ctx.fill();
      // c) Reines Weiß im Sonnenlicht ganz oben.
      curveBandPath(0, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      // d) Fluffige Wölkchen-Bögen entlang der Oberkante.
      const lobe = 24;
      for (let wx = x0e; wx <= x1e; wx += lobe) {
        const sy = surfY(wx);
        const r = 11 + grassHash(Math.round(wx * 0.5), baseRow) * 7;
        const p = engine.camera.worldToScreenInto(wx + lobe / 2, sy + 3, _s);
        if (!Number.isFinite(p.x)) continue;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(150,178,214,0.22)';
        ctx.beginPath();
        ctx.arc(p.x, p.y + 3, r, Math.PI * 1.08, Math.PI * 1.92);
        ctx.fill();
      }
      // e) Weiße Glanz-Tupfer auf der Kuppe.
      for (let wx = x0 + 12; wx <= x1 - 12; wx += 32) {
        const sy = surfY(wx);
        const p = engine.camera.worldToScreenInto(wx, sy - 3, _s);
        if (!Number.isFinite(p.x)) continue;
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, 6, 3.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      continue; // Gras-Logik überspringen
    }

    // Eis-Hügel (Ice): glatte, glänzende blaue Form mit weißer Eiskante statt
    // Erde/Gras.
    if (isIce) {
      // a) Tiefes Eisblau über die ganze Form (Volumen/Schatten).
      curveBandPath(0, -1);
      ctx.fillStyle = '#5e9ccc';
      ctx.fill();
      // b) Mittleres Eisblau (oberer Bereich).
      curveBandPath(0, 44);
      ctx.fillStyle = '#9ccbe8';
      ctx.fill();
      // c) Heller Glanz auf der Kuppe.
      curveBandPath(0, 14);
      ctx.fillStyle = '#d6edfa';
      ctx.fill();
      // d) Diagonale Eis-Schlieren (glänzende Bänder), auf die Form geclippt.
      ctx.save();
      curveBandPath(0, -1);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      for (let wx = x0e - 60; wx <= x1e; wx += 26) {
        const a = engine.camera.worldToScreenInto(wx, surfY(wx) + 4, _s);
        const b = engine.camera.worldToScreenInto(wx + 40, surfY(wx + 40) + 44, _s2);
        if (!Number.isFinite(a.x) || !Number.isFinite(b.x)) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
      // e) Weiße Eiskante als glatte Oberkanten-Linie.
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      let fIce = true;
      for (let wx = x0e; wx <= x1e; wx += step) {
        const p = engine.camera.worldToScreenInto(wx, surfY(wx), _s);
        if (fIce) { ctx.moveTo(p.x, p.y); fIce = false; } else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      // f) Funkelnde Glanzpunkte.
      for (let wx = x0 + 14; wx <= x1 - 14; wx += 30) {
        const p = engine.camera.worldToScreenInto(wx, surfY(wx) + 10 + grassHash(wx, baseRow) * 14, _s);
        if (!Number.isFinite(p.x)) continue;
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      continue;
    }

    // 1) Untere Erdschicht: ganze Hügel-Form in der dunklen Ebenen-Erdfarbe.
    curveBandPath(0, -1);
    ctx.fillStyle = pal.soilBot;
    ctx.fill();

    // Ab hier auf die Hügel-Form geclippt.
    ctx.save();
    ctx.clip();

    // 2) Schichtung exakt wie der Ebenen-Boden:
    //    - grüne Grasnarbe (oberste ~10 px, wie drawGroundTile)
    //    - darunter Erd-Gradient, der erst ab der Narbentiefe (soilStart) startet
    //    - feine Bänder für einen glatten, der Hügelform folgenden Verlauf
    const soilStart = Math.floor(TILE_SIZE * 0.28); // = 8, identisch zur Ebene
    const LAYER = TILE_SIZE - soilStart;            // = 24, Erd-Höhe eines Tiles
    const NB = 14;
    for (let i = 0; i < NB; i++) {
      const frac = i / NB;
      let c: [number, number, number] = soilRGB[0][1];
      for (let s = 0; s < soilRGB.length - 1; s++) {
        const [f0, c0] = soilRGB[s];
        const [f1, c1] = soilRGB[s + 1];
        if (frac >= f0 && frac <= f1) {
          const t = (frac - f0) / (f1 - f0);
          c = [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t];
          break;
        }
      }
      curveBandPath(soilStart + frac * LAYER, soilStart + LAYER);
      ctx.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
      ctx.fill();
    }

    // Grüne Grasnarbe über der obersten Erde (überdeckt sie wie in der Ebene).
    const NN = 6;
    for (let i = 0; i < NN; i++) {
      const frac = i / NN;
      let c: [number, number, number] = narbeRGB[0][1];
      for (let s = 0; s < narbeRGB.length - 1; s++) {
        const [f0, c0] = narbeRGB[s];
        const [f1, c1] = narbeRGB[s + 1];
        if (frac >= f0 && frac <= f1) {
          const t = (frac - f0) / (f1 - f0);
          c = [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t];
          break;
        }
      }
      curveBandPath(frac * (soilStart + 2), soilStart + 2);
      ctx.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
      ctx.fill();
    }

    // === Plastizität (schlank & performant): wenige Fills statt Pro-Pixel-Loop. ===
    // a) Hügel-Volumen: pro Hügel EIN gerichteter Gradient (Sonne von links →
    //    linke Flanke heller, rechte dunkler). Auf die Hügelbreite geclippt.
    for (const h of (theme === 'bluefield' ? [] : hills)) {
      const hStartX = h.startCol * TILE_SIZE;
      const hEndX = (h.endCol + 1) * TILE_SIZE;
      if (hEndX < x0e || hStartX > x1e) continue;
      const lx = engine.camera.worldToScreenInto(hStartX, baseRow * TILE_SIZE, _s).x;
      const rx = engine.camera.worldToScreenInto(hEndX, baseRow * TILE_SIZE, _s2).x;
      if (!Number.isFinite(lx) || !Number.isFinite(rx) || rx - lx < 2) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(lx, 0, rx - lx, engine.renderer.viewportH);
      ctx.clip();
      // Neutrale Hell/Dunkel-Schattierung (kein warmer Creme-Ton), damit die
      // Hügel-Erde DIESELBE Farbe hat wie die Ebene (nur Volumen-Licht) —
      // sonst entsteht an der Hügelkante eine Farb-Naht (v395). Sanft an den
      // Rändern eingeblendet, damit keine harte Kante bei hStartX/hEndX steht.
      const grad = ctx.createLinearGradient(lx, 0, rx, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0.0)');
      grad.addColorStop(0.12, 'rgba(255,255,255,0.09)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
      grad.addColorStop(0.88, 'rgba(0,0,0,0.11)');
      grad.addColorStop(1, 'rgba(0,0,0,0.0)');
      curveBandPath(0, soilStart + LAYER);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    }
    // b) Tiefenschatten unter der Grasnarbe (AO): ein Band, hebt das Gras ab.
    curveBandPath(soilStart + 1, soilStart + 9);
    ctx.fillStyle = theme === 'bluefield' ? 'rgba(10,18,44,0.13)' : 'rgba(14,8,4,0.13)';
    ctx.fill();
    // c) Licht von oben: feiner Schimmer auf der Erd-Oberkante.
    curveBandPath(0, 3);
    ctx.fillStyle = theme === 'bluefield' ? 'rgba(150,190,255,0.10)' : 'rgba(255,250,224,0.10)';
    ctx.fill();

    // 3) Erd-Schichtlinien — exakt die vier Ebenen-Farben, über die sichtbare
    //    Erdhöhe wiederholt (gleiche Dichte wie der Tile-Boden).
    const layerColors = theme === 'bluefield'
      ? ['rgba(30,50,120,0.16)', 'rgba(20,36,88,0.13)', 'rgba(45,72,180,0.11)', 'rgba(30,52,130,0.09)']
      : ['rgba(90,55,25,0.15)', 'rgba(60,35,15,0.12)', 'rgba(110,70,35,0.1)', 'rgba(80,45,20,0.08)'];
    let li = 0;
    if (theme !== 'bluefield') for (let off = soilStart + 3; off <= soilStart + 2 * TILE_SIZE; off += 6, li++) {
      ctx.strokeStyle = layerColors[li % 4];
      ctx.lineWidth = 1;
      ctx.beginPath();
      let f2 = true;
      for (let wx = x0e; wx <= x1e; wx += step) {
        const wob = Math.sin(wx * 0.4 + li * 2.1) * 1.2 + Math.sin(wx * 0.9 + li) * 0.5;
        const p = engine.camera.worldToScreenInto(wx, surfY(wx) + off + wob, _s);
        if (f2) { ctx.moveTo(p.x, p.y); f2 = false; } else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }

    // 3b) Wurzel-Striche („Haar" im Boden), wie im Ebenen-Boden, verteilt.
    //     Bluefield: blau + dichter → die Erde wird selbst zur blauen Wiese.
    ctx.strokeStyle = theme === 'bluefield' ? 'rgba(42, 74, 176, 0.22)' : 'rgba(50, 30, 10, 0.18)';
    ctx.lineWidth = 0.8;
    const rootStep = theme === 'bluefield' ? 9 : 19;
    for (let wx = Math.ceil((x0 + 6) / rootStep) * rootStep; wx <= x1 - 6; wx += rootStep) {
      const sy = surfY(wx);
      const h0 = grassHash(wx, baseRow * 5);
      const rx = wx + (h0 - 0.5) * 8;
      const p0 = engine.camera.worldToScreenInto(rx, sy + soilStart + 4, _s);
      const p1 = engine.camera.worldToScreenInto(rx + (h0 - 0.5) * 4, sy + soilStart + 12, _s);
      const p2 = engine.camera.worldToScreenInto(rx + (h0 - 0.5) * 7, sy + soilStart + 22, _s);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(p0.x + (h0 - 0.5) * 4, (p0.y + p1.y) / 2, p1.x, p1.y);
      ctx.quadraticCurveTo(p1.x + (h0 - 0.5) * 3, (p1.y + p2.y) / 2, p2.x, p2.y);
      ctx.stroke();
    }

    // 4) Kiesel (helle Punkte) verteilt über die Hügel-Fläche.
    if (theme !== 'bluefield') for (let wx = x0 + 4; wx <= x1 - 4; wx += 11) {
      const sy = surfY(wx);
      const depth = baseRow * TILE_SIZE + 2 * TILE_SIZE - sy; // verfügbare Erdhöhe
      const n = 2 + Math.floor(grassHash(wx, baseRow) * 3);
      for (let k = 0; k < n; k++) {
        const hsh = grassHash(wx * 3 + k * 7, 26 + k);
        const py = sy + 12 + hsh * Math.max(10, depth - 14);
        const px = wx + (grassHash(wx + k, k * 5) - 0.5) * 9;
        const r = 1.2 + grassHash(wx + k * 2, 9) * 1.3;
        const p = engine.camera.worldToScreenInto(px, py, _s);
        ctx.fillStyle = pal.pebble[k % pal.pebble.length];
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, r, r * 0.7, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.beginPath();
        ctx.arc(p.x - 0.3, p.y - 0.3, r * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // 5) Gras-Wulst entlang der Kurve (v130-Optik): Büschel-Oberkante in drei
    //    Grünschichten, zu den Rändern hin ausgedünnt.
    const g = pal.grass;
    const rawPts: { x: number; y: number; wx: number }[] = [];
    for (let wx = Math.ceil(x0e / 6) * 6; wx <= x1e; wx += 6) {
      const p = engine.camera.worldToScreenInto(wx, surfY(wx), _s);
      rawPts.push({ x: p.x, y: p.y, wx });
    }
    // Die begehbare Oberfläche (surfY) taucht an Gruben/Abgründen senkrecht ab.
    // Wird das Gras-Band als EINE durchgehende Linie gezeichnet, „tropft" es die
    // Kante hinunter → senkrechte grüne Linie an jeder Tile/Hügel-Grenze. Daher:
    // die Oberfläche an senkrechten Sprüngen (Δy groß) in Läufe trennen und jeden
    // Lauf für sich begrasen. So endet das Gras sauber an der Kante.
    const CLIFF = 40;
    const runs: { x: number; y: number; wx: number }[][] = [];
    {
      let cur: { x: number; y: number; wx: number }[] = [];
      for (let i = 0; i < rawPts.length; i++) {
        if (i > 0 && Math.abs(rawPts[i].y - rawPts[i - 1].y) > CLIFF) {
          if (cur.length) runs.push(cur);
          cur = [];
        }
        cur.push(rawPts[i]);
      }
      if (cur.length) runs.push(cur);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const pts of runs) {
      if (pts.length < 2) continue;
      const tops = pts.map((p, i) => {
        const edgeFade = Math.min(1, Math.min(i, pts.length - 1 - i) / 6);
        const lump = (4 + grassHash(Math.round(p.wx * 0.7), baseRow) * 7) * edgeFade;
        return { x: p.x, y: p.y - lump };
      });
      const fillBand = (color: string, lift: number, overlap: number) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y + overlap);
        for (let i = 0; i < tops.length; i++) ctx.lineTo(tops[i].x, tops[i].y + lift);
        for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].y + overlap);
        ctx.closePath();
        ctx.fill();
      };
      fillBand(g.deep, 2.5, 5);   // dunkle Tiefe
      fillBand(g.base, 0.5, 3);   // Hauptfarbe
      fillBand(g.mid, -1.5, 1);   // Mittelton
      if (isDry) {
        // Outback: trockene Sandkruste. Helle Sand-Oberkante + nur SPARSE,
        // kurze Spinifex-Büschel in Ocker/Stroh statt dichter grüner Halm-Kamm.
        ctx.strokeStyle = g.hi;                 // heller Sandsaum (Ocker)
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i < tops.length; i++) {
          if (i === 0) ctx.moveTo(tops[i].x, tops[i].y); else ctx.lineTo(tops[i].x, tops[i].y);
        }
        ctx.stroke();
        // Vereinzelte Trockengras-Büschel (jeder ~4. Punkt), strohig, kurz.
        const dryStep = engine.renderer.quality === 'low' ? 6 : 4;
        for (let i = 0; i < tops.length; i += dryStep) {
          const hsh = grassHash(Math.round(pts[i].wx) * 3, baseRow);
          if (hsh < 0.35) continue;             // nicht überall — karge Vegetation
          const blades = 3;
          for (let k = 0; k < blades; k++) {
            const h2 = grassHash(Math.round(pts[i].wx) + k * 5, baseRow + k);
            const gh = 3 + h2 * 5;              // 3..8 px, kurz
            const bx = tops[i].x + (k - 1) * 2.2;
            const bend = (h2 - 0.5) * 3.5;
            // Ocker/Stroh-Töne (hue ~42°), gedämpft — trockenes Spinifex.
            const lit = 44 + Math.floor(h2 * 16);
            ctx.strokeStyle = `hsl(${40 + Math.floor(h2 * 12)}, 46%, ${lit}%)`;
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(bx, tops[i].y);
            ctx.quadraticCurveTo(bx + bend * 0.5, tops[i].y - gh * 0.6, bx + bend, tops[i].y - gh);
            ctx.stroke();
          }
        }
      } else if (theme !== 'bluefield') {
        // Boden-Vereinheitlichung (v395): Hügel-Gras bekommt dieselbe helle
        // Oberkante + dichte feine Halm-Textur wie der Ebenen-Boden
        // (drawGroundTile), statt sparse Highlight-Striche.
        ctx.strokeStyle = '#8aef75';           // wie drawGroundTile-Topline
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i < tops.length; i++) {
          if (i === 0) ctx.moveTo(tops[i].x, tops[i].y); else ctx.lineTo(tops[i].x, tops[i].y);
        }
        ctx.stroke();
        // Dichte feine Halme entlang der Kuppe (Kamm-Textur wie die Ebene).
        const sub = engine.renderer.quality === 'low' ? [0] : [0, 2, 4];
        for (let i = 0; i < tops.length; i++) {
          for (const dx of sub) {
            const hsh = grassHash(Math.round(pts[i].wx) * 3 + dx, baseRow);
            const gh = 3 + hsh * 6;                 // 3..9 px wie Ebene
            const bend = (hsh - 0.5) * 3.0;
            const hue = 105 + Math.floor(hsh * 30);
            const sat = 52 + Math.floor(hsh * 22);
            const lit = 30 + Math.floor(hsh * 18);
            ctx.strokeStyle = `hsl(${hue}, ${sat}%, ${lit}%)`;
            ctx.lineWidth = 1.0;
            const bx = tops[i].x + dx, by = tops[i].y;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.quadraticCurveTo(bx + bend * 0.5, by - gh * 0.5, bx + bend, by - gh);
            ctx.stroke();
          }
        }
      } else {
        ctx.strokeStyle = g.hi;
        ctx.lineWidth = 1.4;
        for (let i = 0; i < tops.length; i += 2) {
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y);
          ctx.lineTo(tops[i].x, tops[i].y - 1);
          ctx.stroke();
        }
        // Bluefield: einzelne dünne Halme über die ganze Oberfläche.
        const sway = Math.sin(engine.renderer.time * 0.03) * 1.0;
        for (let i = 0; i < pts.length; i++) {
          const hh = grassHash(Math.round(pts[i].wx), baseRow);
          const len = 16 + hh * 10;                  // 16..26 (Ebene + Hügel identisch)
          const lean = (hh - 0.5) * 4 + sway * (0.5 + hh);
          const w = 1.5;
          const px = pts[i].x, py = pts[i].y;
          ctx.fillStyle = hh > 0.55 ? g.hi : (hh > 0.28 ? g.mid : g.base);
          ctx.beginPath();
          ctx.moveTo(px - w, py);
          ctx.quadraticCurveTo(px - w * 0.3 + lean * 0.5, py - len * 0.6, px + lean, py - len);
          ctx.quadraticCurveTo(px + w * 0.3 + lean * 0.5, py - len * 0.6, px + w, py);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore(); // Hügel-Block sauber abschließen.
}

// Detaillierter Busch im Stil der Baumkronen: vier geschichtete Cluster-Lagen
// (dunkel/groß unten → hell/klein oben), helle Blattspitzen, Blüten, einzelne
// Randblätter und Bodengräser. Variante C aus dem Design-Audit.
function drawDetailBush(ctx: CanvasRenderingContext2D, cx: number, baseY: number, sc: number, seed: number): void {
  const pal = ['#0c421a', '#10551f', '#1c6e2c', '#2a8f34'];
  const hh = (a: number, b: number) => grassHash(seed * 7 + a, b);
  const vsh = (hh(1, 1) - 0.5) * 8;
  const layers = [
    { color: pal[0], yOff: 6, rScale: 1.1 },
    { color: pal[1], yOff: 2, rScale: 1.0 },
    { color: pal[2], yOff: -3, rScale: 0.82 },
    { color: pal[3], yOff: -7, rScale: 0.6 },
  ];
  for (const layer of layers) {
    const clusters = [
      { dx: 0 + vsh * 0.2, dy: 0, r: 22 }, { dx: -15 + vsh, dy: 3, r: 17 }, { dx: 15 + vsh * 0.6, dy: 2, r: 16 },
      { dx: -8 - vsh * 0.4, dy: -5, r: 14 }, { dx: 9 + vsh * 0.3, dy: -4, r: 15 }, { dx: -18 + vsh, dy: 7, r: 12 }, { dx: 18 + vsh, dy: 6, r: 12 },
    ];
    ctx.fillStyle = layer.color;
    for (const cl of clusters) {
      const clx = cx + cl.dx * sc;
      const cly = baseY - 16 * sc + (cl.dy + layer.yOff) * sc;
      const r = cl.r * sc * layer.rScale;
      ctx.beginPath();
      ctx.ellipse(clx, cly, r, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Bodenanschluss (volle Basis)
  ctx.fillStyle = pal[0];
  ctx.fillRect(cx - 38 * sc, baseY - 10 * sc, 76 * sc, 12 * sc);
  // helle Blattspitzen (Sonnenlicht)
  ctx.fillStyle = '#43a038';
  for (let k = 0; k < 14; k++) {
    const x = cx + (hh(k, 2) - 0.5) * 70 * sc;
    const y = baseY - 30 * sc - hh(k, 5) * 22 * sc;
    ctx.beginPath();
    ctx.ellipse(x, y, 3 * sc, 4 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#62c850';
  for (let k = 0; k < 7; k++) {
    const x = cx + (hh(k + 20, 2) - 0.5) * 60 * sc;
    const y = baseY - 26 * sc - hh(k + 20, 5) * 22 * sc;
    ctx.beginPath();
    ctx.ellipse(x, y, 2 * sc, 2.5 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // vereinzelte Blüten
  ctx.fillStyle = '#f0c850';
  for (let k = 0; k < 4; k++) {
    const x = cx + (hh(k + 40, 2) - 0.5) * 55 * sc;
    const y = baseY - 22 * sc - hh(k + 40, 5) * 20 * sc;
    ctx.beginPath();
    ctx.arc(x, y, 2 * sc, 0, Math.PI * 2);
    ctx.fill();
  }
  // einzelne herausstehende Randblätter (spitze Dreiecke)
  ctx.fillStyle = pal[2];
  for (let k = 0; k < 10; k++) {
    const ang = hh(k + 60, 3) * Math.PI - Math.PI;
    const rad = 40 * sc;
    const x = cx + Math.cos(ang) * rad;
    const y = baseY - 22 * sc + Math.sin(ang) * 20 * sc;
    const bx = cx + Math.cos(ang) * rad * 0.72;
    const by = baseY - 22 * sc + Math.sin(ang) * 20 * sc * 0.72;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(x - 2, y - 3);
    ctx.lineTo(x + 2, y + 3);
    ctx.closePath();
    ctx.fill();
  }
  // Bodengräser davor
  ctx.strokeStyle = pal[3];
  ctx.lineWidth = 1.6 * sc;
  ctx.lineCap = 'round';
  for (let k = 0; k < 8; k++) {
    const x = cx - 38 * sc + k * 10 * sc;
    ctx.beginPath();
    ctx.moveTo(x, baseY + 2);
    ctx.lineTo(x + 2, baseY - 9 * sc);
    ctx.stroke();
  }
}

// Nahe Vegetation: detaillierte Büsche an deterministischen Boden-Positionen,
// an die Bodenkurve gekoppelt (folgt Hügeln), hinter dem Spielfeld gezeichnet.
function renderNearBushes(engine: GameEngine, startCol: number, endCol: number): void {
  if (engine.level.theme !== 'jungle') return; // erstmal nur jungle
  const ctx = engine.renderer.ctx;
  const baseRow = groundRowOf(engine.level);
  const tiles = engine.level.tiles;
  const hills = engine.level.terrainHills ?? [];
  const isGround = (c: number): boolean => {
    if (c < 0 || c >= engine.level.width) return false;
    const t = tiles[baseRow][c];
    return t === TileType.GROUND || t === TileType.GROUND_TOP;
  };
  ctx.save();
  for (let col = startCol - 4; col <= endCol + 4; col++) {
    if (grassHash(col * 13, 7) > 0.14) continue;           // ~14% der Spalten
    if (!isGround(col) || !isGround(col - 1) || !isGround(col + 1)) continue;
    const wx = col * TILE_SIZE + TILE_SIZE / 2;
    if (isInHill(hills, wx) || isInHill(hills, wx - 1.5 * TILE_SIZE) || isInHill(hills, wx + 1.5 * TILE_SIZE)) continue; // nicht auf/an Hügeln
    const wy = smoothGroundY(hills, wx) ?? baseRow * TILE_SIZE;
    const p = engine.camera.worldToScreenInto(wx, wy, _s);
    const sc = 0.8 + grassHash(col, 3) * 0.45;
    drawDetailBush(ctx, p.x, p.y, sc, col);
  }
  ctx.restore();
}
