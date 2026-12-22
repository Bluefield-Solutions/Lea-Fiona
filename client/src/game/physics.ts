import { TILE_SIZE, TileType, EntityType, NOTE_BLOCK_BOUNCE_FORCE } from './constants';
import { Entity } from './entities';
import { isSolidForCollision, isOneWayPlatform, isSlopeTile, slopeSurfaceY } from './level';
import { smoothGroundY, isInHill, type HillSpec } from './terrain';

export class Physics {
  tiles: TileType[][];
  worldWidth: number;
  worldHeight: number;
  terrainHills: HillSpec[] = [];
  // Jungle pools and the swimming level opt out of water damage.
  waterHazard = false;

  constructor(tiles: TileType[][], worldWidth: number, worldHeight: number) {
    this.tiles = tiles;
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
  }

  /** Number of rows in the mirror image of the world, 0 = the right way up. */
  mirror = 0;

  getTile(col: number, row: number): TileType {
    if (this.mirror) row = this.mirror-1-row;
    if (row < 0 || row >= this.tiles.length || col < 0 || col >= this.tiles[0].length) {
      return TileType.EMPTY;
    }
    return this.tiles[row][col];
  }

  setTile(col: number, row: number, type: TileType) {
    if (row >= 0 && row < this.tiles.length && col >= 0 && col < this.tiles[0].length) {
      this.tiles[row][col] = type;
    }
  }

  isSolid(col: number, row: number): boolean {
    return isSolidForCollision(this.getTile(col, row));
  }

  isOneWay(col: number, row: number): boolean {
    return !this.mirror && isOneWayPlatform(this.getTile(col, row));
  }

  isSlope(col: number, row: number): boolean {
    return isSlopeTile(this.getTile(col, row));
  }

  isIce(col: number, row: number): boolean {
    const t = this.getTile(col, row);
    return t === TileType.ICE || t === TileType.ICE_TOP;
  }

  isHazard(col: number, row: number): boolean {
    const t = this.getTile(col, row);
    if (t === TileType.LAVA || t === TileType.LAVA_TOP || t === TileType.SPIKE) return true;
    // Oberflächen-Wasser als Gefahr (außer im Unterwasser-Level).
    if (this.waterHazard && (t === TileType.WATER_TOP || t === TileType.WATER)) return true;
    return false;
  }

  // Returns true if any tile in the entity's hitbox is a hazard tile,
  // OR if a hazard sits on the entity's swept path between (x,y) and
  // (x-velX, y-velY). The swept check guarantees that a fast entity
  // (e.g. a player diving onto a spike at MAX_FALL_SPEED) cannot
  // "tunnel" through a single-tile-wide hazard between frames.
  intersectsHazard(entity: Entity): boolean {
    if (this.hazardAt(entity.x, entity.y, entity.width, entity.height)) return true;
    // Sweep along the *previous* trajectory. Splits the velocity into
    // sub-tile chunks and tests each intermediate AABB. Cheap because
    // we only enter the loop when velocity exceeds half a tile.
    const vx = entity.velX;
    const vy = entity.velY;
    const maxComp = Math.max(Math.abs(vx), Math.abs(vy));
    const half = TILE_SIZE / 2;
    if (maxComp <= half) return false;
    const steps = Math.ceil(maxComp / half);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const sx = entity.x - vx * t;
      const sy = entity.y - vy * t;
      if (this.hazardAt(sx, sy, entity.width, entity.height)) return true;
    }
    return false;
  }

  private hazardAt(x: number, y: number, w: number, h: number): boolean {
    // skin=0: any pixel of overlap registers. We err on the side of
    // detection here because the previous skin=1 forgiveness allowed
    // a player landing on a spike-tile boundary to walk away unharmed.
    const leftCol = Math.floor(x / TILE_SIZE);
    const rightCol = Math.floor((x + w - 0.01) / TILE_SIZE);
    const topRow = Math.floor(y / TILE_SIZE);
    const bottomRow = Math.floor((y + h - 0.01) / TILE_SIZE);
    for (let row = topRow; row <= bottomRow; row++) {
      for (let col = leftCol; col <= rightCol; col++) {
        if (this.isHazard(col, row)) return true;
      }
    }
    return false;
  }

  // Speeds are in pixels per 60 Hz gameplay tick. Integrate contacts twice
  // per tick (120 Hz), further subdividing fast motion to stay below half a
  // tile. Controls, timers, enemy AI and animation events still run once.
  moveEntity(entity: Entity, bounds?: {left: number; right: number} | null, gravityDelta = 0) {
    let hitWall = false, hitCeiling = false, hitFloor = false;
    let wallDir: -1 | 0 | 1 = 0;
    let headCol=-1,headRow=-1;
    const wasOnGround = entity.onGround;
    const vx = entity.velX, vy = entity.velY;
    const steps = 2 * Math.max(1, Math.ceil(Math.max(Math.abs(vx),Math.abs(vy))/TILE_SIZE));
    const dx = vx / steps;
    let supported = wasOnGround;
    for (let i=0; i<steps; i++) {
      // Centre acceleration about the original tick displacement to preserve
      // the tuned jump envelope. Stop the blocked component on first contact.
      const dy = hitCeiling ? 0 : hitFloor ? .04
        : (vy + gravityDelta * ((i+.5)/steps-.5)) / steps;
      const preFeet=entity.y+entity.height;
      const deltaX=hitWall ? 0 : dx;
      const r=this.moveStep(entity,deltaX,dy,supported);
      if(r.hitCeiling){
        headCol=r.headCol;
        headRow=r.headRow;
      }
      hitWall ||= r.hitWall;
      hitCeiling ||= r.hitCeiling;
      hitFloor ||= r.hitFloor;
      if (r.wallDir !== 0) wallDir = r.wallDir;
      if (!hitCeiling && entity.velY>=0 &&
          (this.resolveSlopeCollision(entity,supported,preFeet,deltaX) ||
           this.resolveSmoothHills(entity,supported,preFeet,deltaX))) hitFloor=true;
      supported = entity.onGround;
      // Preserve a spring impulse. A second floor probe must not consume it.
      if (hitFloor && entity.velY<0) break;
    }

    const CORNER_FALL_KICK = 2.0;
    if (
      wasOnGround && !entity.onGround &&
      entity.velY >= 0 && entity.velY < CORNER_FALL_KICK &&
      Math.abs(entity.velX) > 0.5 &&
      (entity as Entity & { cornerCorrect?: boolean }).cornerCorrect === true
    ) {
      entity.velY = CORNER_FALL_KICK;
    }

    // Edge-detection (robust window): for ground enemies that walk off pits,
    // sample a small look-ahead window (the front foot AND one tile further
    // in the movement direction) so the enemy turns BEFORE its center
    // crosses the edge. This avoids the brittle single-pixel probe that
    // missed pits when velX was small / the foot straddled a tile boundary.
    let edgeDetected = false;
    let onIce = false;
    if (entity.onGround && entity.velX !== 0) {
      const dir = entity.velX < 0 ? -1 : 1;
      const skin = 0.5;
      const frontX = dir < 0
        ? entity.x + skin
        : entity.x + entity.width - skin - 0.01;
      const frontCol = Math.floor(frontX / TILE_SIZE);
      const lookAheadCol = frontCol + dir;
      const belowRow = Math.floor((entity.y + entity.height + 2) / TILE_SIZE);
      if (!this.isSolid(frontCol, belowRow) && !this.isSolid(lookAheadCol, belowRow)) {
        // In einer Hügel-Zone trägt die glatte Kurve den Boden — kein Abgrund,
        // auch wenn dort kein solides Tile liegt. Sonst dreht der Gegner am
        // Hügelfuß fälschlich um.
        const frontInHill = isInHill(this.terrainHills, (frontCol + 0.5) * TILE_SIZE);
        const aheadInHill = isInHill(this.terrainHills, (lookAheadCol + 0.5) * TILE_SIZE);
        if (!frontInHill && !aheadInHill) {
          edgeDetected = true;
        }
      }
    }

    if (entity.onGround) {
      const inset = (entity as Entity & {footInset?:number}).footInset ?? 0;
      const leftCol = Math.floor((entity.x + inset + .5) / TILE_SIZE);
      const rightCol = Math.floor((entity.x + entity.width - inset - .51) / TILE_SIZE);
      const belowRow = Math.floor((entity.y + entity.height + 1) / TILE_SIZE);
      if (this.isIce(leftCol, belowRow) || this.isIce(rightCol, belowRow)) {
        onIce = true;
      }
    }

    // At closed boundaries the full body stops, even though only the
    // narrower shoes support landings on ledges and one-way platforms.
    const left = bounds?.left ?? 0;
    const right = bounds?.right ?? this.worldWidth * TILE_SIZE;
    if (entity.x < left) {
      entity.x = left;
      entity.velX = 0;
      hitWall = true;
      wallDir = -1;
    }
    if (entity.x + entity.width > right) {
      entity.x = right - entity.width;
      entity.velX = 0;
      hitWall = true;
      wallDir = 1;
    }

    return { hitWall, hitCeiling, hitFloor, edgeDetected, onIce, wallDir, headCol, headRow };
  }

  private moveStep(entity: Entity, dx: number, dy: number, wasOnGround = false) {
    let headCol=-1,headRow=-1;
    let hitWall = false;
    let hitCeiling = false;
    let hitFloor = false;
    let wallDir: -1 | 0 | 1 = 0;
    // Keep the shoe footprint for ledges, overhead blocks and landings.
    // Test full-height side faces separately, only when crossing their edge.
    const inset = (entity as Entity & {footInset?:number}).footInset ?? 0;
    const skinWidth = inset + 0.5;

    // Capture state BEFORE the horizontal move so an opt-in auto-step
    // (≤ 4 px) can rescue the move when the entity slams into a tiny
    // floor seam while grounded. Without this, micro-bumps between
    // adjacent tiles can momentarily zero a sprint.
    const startY = entity.y;
    const startVelX = entity.velX;
    const startOnGround = entity.onGround;

    let bodyStopped = false;
    const startX = entity.x;
    const desiredX = startX + dx;
    // The solid fill at the high end of a ramp can be under one shoe
    // before the centre passes the seam. It is not a vertical wall.
    const center=desiredX+entity.width/2;
    const rampCol=Math.floor(center/TILE_SIZE);
    const rampRow=Math.floor((startY+entity.height+.01)/TILE_SIZE);
    const ramp=this.getTile(rampCol,rampRow);
    const onRamp=isSlopeTile(ramp) && Math.abs(startY+entity.height-
      slopeSurfaceY(ramp,rampCol,rampRow,center-rampCol*TILE_SIZE))<=Math.abs(dx)+1;
    const highNeighbor=rampCol+(ramp===TileType.SLOPE_RIGHT_45?1:-1);
    // A solid wall across both shin and torso stops the entire sprite. Only
    // sweep the leading edge, so falling past a ledge never pushes us back
    // onto it. A single block at head height cannot snag the swinging arms.
    if (inset > 0 && dx !== 0) {
      const edge = entity.x + (dx > 0 ? entity.width : 0);
      // Growth can leave a fractional overlap at a wall. Accept the same
      // half pixel of skin here as in the narrow body collision.
      const face=(dx>0?Math.ceil((edge-.5)/TILE_SIZE):Math.floor((edge+.5)/TILE_SIZE))*TILE_SIZE;
      if ((face-edge)*Math.sign(dx)<=Math.abs(dx)) {
        const col = face / TILE_SIZE - (dx < 0 ? 1 : 0);
        const shin = Math.floor((entity.y + entity.height - TILE_SIZE / 2) / TILE_SIZE);
        // While rising past the lip, keep the same clearance as a normal
        // jump. The narrow footprint still resolves any actual collision.
        const risingPastLip = entity.velY < 0 && !this.isSolid(col, Math.floor(entity.y / TILE_SIZE));
        if (!risingPastLip && this.isSolid(col, shin) && this.isSolid(col, shin - 1)) {
          bodyStopped = true;
          dx = face - edge;
          entity.velX = 0;
          wallDir = desiredX > entity.x ? 1 : -1;
          hitWall = true;
        }
      }
    }
    entity.x += dx;

    {
      const leftCol = Math.floor((entity.x + skinWidth) / TILE_SIZE);
      const rightCol = Math.floor((entity.x + entity.width - skinWidth - 0.01) / TILE_SIZE);
      const topRow = Math.floor((entity.y + .5) / TILE_SIZE);
      const bottomRow = Math.floor((entity.y + entity.height - .51) / TILE_SIZE);
      // In Hügel-Zonen trägt die glatte Kurve den Boden. Eine solide Kachel,
      // deren Oberkante AUF oder UNTER der Hügelkurve liegt, ist Hügel-Untergrund
      // und darf horizontal NICHT blockieren — sonst bleibt die Figur beim
      // Bergab-Laufen an der Untergrund-Kachel hängen, bevor resolveSmoothHills
      // sie vertikal auf die Kurve hebt. Kacheln ÜBER der Kurve (echte
      // Hindernisse) wirken weiterhin als Wand.
      const hillSurfaceY = this.terrainHills.length
        ? smoothGroundY(this.terrainHills, entity.x + entity.width / 2)
        : null;
      for (let row = topRow; row <= bottomRow; row++) {
        for (let col = leftCol; col <= rightCol; col++) {
          if (this.isSolid(col, row)) {
            if(onRamp && col===highNeighbor && row===rampRow)continue;
            if (hillSurfaceY !== null && startY+entity.height<=hillSurfaceY+TILE_SIZE &&
                row*TILE_SIZE>=hillSurfaceY-.01 && row*TILE_SIZE<hillSurfaceY+5*TILE_SIZE &&
                [TileType.GROUND,TileType.GROUND_TOP,TileType.ICE_TOP,TileType.ICE,TileType.MOSS_GROUND].includes(this.getTile(col,row))) continue;
            if (inset > 0) {
              // A moving object, growth or a seam can leave a shoe just
              // inside a tile. Never resolve that contact to its far face.
              const left = col*TILE_SIZE, top = row*TILE_SIZE;
              const fromLeft = startX + entity.width - inset - left;
              const fromRight = left + TILE_SIZE - startX - inset;
              const overlap = Math.min(fromLeft, fromRight);
              if (overlap > .5) {
                const floor = startY + entity.height - top, ceiling = top + TILE_SIZE - startY;
                const lift = floor < ceiling ? -floor : ceiling;
                if (Math.abs(lift) <= Math.min(4, overlap) &&
                    this.canFitAt(entity.x + inset, startY + lift, entity.width - 2*inset, entity.height)) {
                  entity.y = startY + lift;
                  continue;
                }
                // Allow separation even while the next substep still overlaps.
                if (dx === 0 || (dx > 0 ? fromRight < fromLeft : fromLeft < fromRight)) continue;
              }
            }
            if (dx > 0) {
              entity.x = col * TILE_SIZE - entity.width + inset;
              hitWall = true;
              wallDir = 1;
            } else if (dx < 0) {
              entity.x = (col + 1) * TILE_SIZE - inset;
              hitWall = true;
              wallDir = -1;
            }
            entity.velX = 0;
          }
        }
      }
    }

    // Auto-step: opt-in via entity.autoStep. Only kicks in when grounded
    // and the obstacle is short enough that lifting the AABB by ≤ 4 px
    // clears it. We keep the original horizontal velocity so the player
    // doesn't perceive a stall.
    if (
      hitWall &&
      !bodyStopped &&
      startOnGround &&
      dx !== 0 &&
      (entity as Entity & { autoStep?: boolean }).autoStep === true
    ) {
      for (let stepH = 1; stepH <= 4; stepH++) {
        const liftedY = startY - stepH;
        if (this.canFitAt(desiredX+inset, liftedY, entity.width-inset*2, entity.height)) {
          entity.x = desiredX;
          entity.y = liftedY;
          entity.velX = startVelX;
          hitWall = false;
          wallDir = 0;
          break;
        }
      }
    }

    const preFeetY = entity.y + entity.height; // feet position before this Y move
    entity.y += dy;
    entity.onGround = false;

    // Bumped-head corner correction: BEFORE resolving a ceiling hit, if the
    // entity is rising and only a small sliver of its head clips a block
    // corner, nudge it sideways so it slips past instead of having its jump
    // killed. Opt-in via entity.cornerCorrect (player only).
    if (dy < 0 && (entity as Entity & { cornerCorrect?: boolean }).cornerCorrect === true) {
      this.tryHeadCornerCorrect(entity);
    }
    // Landing edge forgiveness: while descending, if the feet just barely
    // miss a solid ledge (within a few px), nudge onto it so a near-miss
    // landing still connects. Same opt-in flag (player only).
    if (dy > 0 && !wasOnGround && !startOnGround && (entity as Entity & { cornerCorrect?: boolean }).cornerCorrect === true) {
      this.tryLedgeLandCorrect(entity,preFeetY,inset);
    }

    // Substeps are shorter than half a tile. Only the leading face can
    // cross a new row. Resolve one support, even when straddling a seam.
    if(dy!==0){
      const rising=dy<0;
      const row=Math.floor((rising?entity.y:entity.y+entity.height-.0001)/TILE_SIZE);
      const plane=(row+(rising?1:0))*TILE_SIZE;
      const crossed=rising ? preFeetY-entity.height>=plane-.001 : preFeetY<=plane+.001;
      if(crossed){
        const left=Math.floor((entity.x+skinWidth)/TILE_SIZE);
        const right=Math.floor((entity.x+entity.width-skinWidth-.01)/TILE_SIZE);
        const middle=entity.x+entity.width*.5;
        const drop=(entity as Entity & {dropThrough?:boolean}).dropThrough;
        let best=Infinity, contact=-1;
        for(let col=left;col<=right;col++){
          if(!rising && onRamp && row===rampRow && col===highNeighbor)continue;
          if(!this.isSolid(col,row) && (rising || drop || !this.isOneWay(col,row)))continue;
          const tile=this.getTile(col,row);
          const bump=rising && (tile===TileType.QUESTION_BLOCK || tile===TileType.BRICK);
          const score=Math.abs((col+.5)*TILE_SIZE-middle)-(bump?TILE_SIZE:0);
          if(score<best){best=score;contact=col;}
        }
        if(contact!==-1){
          entity.velY=0;
          if(rising){
            entity.y=plane;
            hitCeiling=true;
            headCol=contact;
            headRow=row;
          }else{
            entity.y=plane-entity.height;
            hitFloor=true;
            if(this.getTile(contact,row)===TileType.NOTE_BLOCK && entity.type===EntityType.PLAYER){
              const shelf=this.isOneWay(contact,row-5);
              const player=entity as Entity & {noJumpCutTimer:number;noteBounceThisFrame:boolean;noteBounceCol:number;noteBounceRow:number};
              player.velY=shelf?-15.7:NOTE_BLOCK_BOUNCE_FORCE;
              if(shelf)player.noJumpCutTimer=26;
              player.noteBounceThisFrame=true;
              player.noteBounceCol=contact;
              player.noteBounceRow=row;
            }else entity.onGround=true;
          }
        }
      }
    }
    return { hitWall, hitCeiling, hitFloor, wallDir,headCol,headRow };
  }

  // Bumped-head corner correction. When `entity` is moving up and only a
  // small horizontal sliver of its head clips a block corner (every other
  // head column is open), nudge it sideways past the corner so the jump
  // continues — the classic "you clearly meant to make that gap" fairness.
  // Guarded by canFitAt so we never nudge into a wall. Returns true if a
  // nudge was applied.
  private tryHeadCornerCorrect(entity: Entity): boolean {
    const inset = (entity as Entity & {footInset?: number}).footInset ?? 0;
    const skin = inset + .5;
    const MAX = inset ? 4 : 10; // Keep the assist small with a narrow footprint.
    const headRow = Math.floor(entity.y / TILE_SIZE);
    const leftX = entity.x + skin;
    const rightX = entity.x + entity.width - skin - 0.01;
    const leftCol = Math.floor(leftX / TILE_SIZE);
    const rightCol = Math.floor(rightX / TILE_SIZE);
    if (leftCol === rightCol) return false; // fully under one tile → real ceiling

    const leftSolid = this.isSolid(leftCol, headRow);
    const rightSolid = this.isSolid(rightCol, headRow);

    // Münz-/Ziegel-Blöcke NICHT wegkorrigieren: sie sollen angestoßen werden,
    // sobald der Kopf sie berührt — auch wenn die Figur nicht exakt mittig
    // darunter steht (mehr Toleranz beim Block-Anstoß, User-Wunsch).
    const bumpable = (t: TileType) => t === TileType.QUESTION_BLOCK || t === TileType.BRICK;
    if ((leftSolid && bumpable(this.getTile(leftCol, headRow))) ||
        (rightSolid && bumpable(this.getTile(rightCol, headRow)))) {
      return false;
    }

    // Left corner clipped, everything to its right open → slip right.
    if (leftSolid && !rightSolid) {
      let interiorClear = true;
      for (let c = leftCol + 1; c <= rightCol; c++) {
        if (this.isSolid(c, headRow)) { interiorClear = false; break; }
      }
      if (interiorClear) {
        const penetration = (leftCol + 1) * TILE_SIZE - leftX;
        if (penetration > 0 && penetration <= MAX) {
          const newX = entity.x + penetration + 0.01;
          if (this.canFitAt(newX+inset, entity.y, entity.width-2*inset, entity.height)) {
            entity.x = newX;
            return true;
          }
        }
      }
    }

    // Right corner clipped, everything to its left open → slip left.
    if (rightSolid && !leftSolid) {
      let interiorClear = true;
      for (let c = leftCol; c <= rightCol - 1; c++) {
        if (this.isSolid(c, headRow)) { interiorClear = false; break; }
      }
      if (interiorClear) {
        const penetration = rightX - rightCol * TILE_SIZE;
        if (penetration > 0 && penetration <= MAX) {
          const newX = entity.x - penetration - 0.01;
          if (this.canFitAt(newX+inset, entity.y, entity.width-2*inset, entity.height)) {
            entity.x = newX;
            return true;
          }
        }
      }
    }

    return false;
  }

  // Landing edge forgiveness (mirror of the head correction, for the feet).
  // While descending, if the feet would just barely miss a solid ledge to
  // one side (gap ≤ SNAP px) while sitting over empty space, nudge onto the
  // ledge so a near-miss landing connects. Guarded by canFitAt on the body
  // ABOVE the landing surface, so it never shoves into a wall. Returns true
  // if a nudge was applied.
  private tryLedgeLandCorrect(entity: Entity, previousFeet: number, inset: number) {
    const feet = entity.y + entity.height;
    const row = Math.floor((feet-.01)/TILE_SIZE);
    const top = row*TILE_SIZE;
    // Only on crossing the top from above. Never pull a falling player
    // through the side of a wall or back onto the ledge just walked off.
    if (previousFeet>top+.01 || Math.abs(entity.velX)<.1) return;
    const left = entity.x+inset+.5, right = entity.x+entity.width-inset-.51;
    const first = Math.floor(left/TILE_SIZE), last = Math.floor(right/TILE_SIZE);
    const drop = (entity as Entity & {dropThrough?:boolean}).dropThrough;
    for (let col=first; col<=last; col++) {
      if (this.isSolid(col,row) || (!drop && this.isOneWay(col,row))) return;
    }
    const dir = Math.sign(entity.velX);
    const col = dir>0 ? last+1 : first-1;
    const gap = dir>0 ? col*TILE_SIZE-right : left-(col+1)*TILE_SIZE;
    if (gap<0 || gap>4 || this.isHazard(col,row) || this.isHazard(col,row-1)) return;
    if (!this.isSolid(col,row) && (drop || !this.isOneWay(col,row))) return;
    const target = entity.x+dir*(gap+.1);
    if (this.canFitAt(target+inset,top-entity.height,entity.width-2*inset,entity.height)) entity.x=target;
  }

  // Snap only through the vertical distance actually traversed, plus
  // the change in surface height during this substep. This prevents a
  // falling body underneath a ramp being pulled through its underside.
  private followGround(e:Entity,surface:number,grounded:boolean,previousFeet:number,dx:number){
    const feet=e.y+e.height;
    const reach=Math.abs(dx)+.65;
    if(previousFeet>surface+reach || feet<surface-(grounded?reach:0))return false;
    if(e.onGround && feet<surface-.01)return false;
    if(surface<previousFeet){
      const inset=(e as Entity & {footInset?:number}).footInset??0;
      if(!this.canFitAt(e.x+inset,surface-e.height,e.width-2*inset,previousFeet-surface))return false;
    }
    e.y=surface-e.height;
    e.velY=0;
    e.onGround=true;
    return true;
  }

  private resolveSlopeCollision(e:Entity,grounded:boolean,previousFeet:number,dx:number) {
    const center=e.x+e.width*.5;
    const col=Math.floor(center/TILE_SIZE);
    const feetRow=Math.floor((e.y+e.height)/TILE_SIZE);
    // At the lower seam the last ramp sample may be a substep above
    // level ground. Snap only onto a solid continuation at that exact
    // height, never across an empty ledge or onto a spring.
    const prevCol=Math.floor((center-dx)/TILE_SIZE);
    if(grounded && col!==prevCol){
      const row=Math.floor(previousFeet/TILE_SIZE);
      const previous=this.getTile(prevCol,row);
      const descend=dx>0?TileType.SLOPE_LEFT_45:TileType.SLOPE_RIGHT_45;
      if(previous===descend && this.isSolid(col,row+1) && this.getTile(col,row+1)!==TileType.NOTE_BLOCK &&
          !this.isSlope(col,row) && this.followGround(e,(row+1)*TILE_SIZE,true,previousFeet,dx))return true;
    }
    for(let i=0;i<3;i++){
      const row=feetRow+(i===0?0:i===1?1:-1);
      const tile=this.getTile(col,row);
      if(!isSlopeTile(tile))continue;
      const surface=slopeSurfaceY(tile,col,row,center-col*TILE_SIZE);
      if(this.followGround(e,surface,grounded,previousFeet,dx))return true;
    }
    return false;
  }

  private resolveSmoothHills(e:Entity,grounded:boolean,previousFeet:number,dx:number) {
    if(!this.terrainHills.length)return false;
    const center=e.x+e.width/2;
    const surface=smoothGroundY(this.terrainHills,center);
    if(surface===null)return false;
    // Smooth hills can be steeper than a 45 degree tile. Use the actual
    // height difference instead of a fixed snap radius.
    const delta=grounded ? Math.abs((smoothGroundY(this.terrainHills,center-dx)??surface)-surface) : 0;
    return this.followGround(e,surface,grounded,previousFeet,Math.max(delta,Math.abs(dx)));
  }

  checkTileAt(x: number, y: number): TileType {
    const col = Math.floor(x / TILE_SIZE);
    const row = Math.floor(y / TILE_SIZE);
    return this.getTile(col, row);
  }

  // Returns true if the given AABB does NOT overlap any solid tile.
  // Used by the player to refuse to un-duck under a low ceiling.
  canFitAt(x: number, y: number, width: number, height: number): boolean {
    const skin = 0.5;
    const leftCol = Math.floor((x + skin) / TILE_SIZE);
    const rightCol = Math.floor((x + width - skin - 0.01) / TILE_SIZE);
    const topRow = Math.floor(y / TILE_SIZE);
    const bottomRow = Math.floor((y + height - 0.01) / TILE_SIZE);
    for (let row = topRow; row <= bottomRow; row++) {
      for (let col = leftCol; col <= rightCol; col++) {
        if (this.isSolid(col, row)) return false;
      }
    }
    return true;
  }
}
