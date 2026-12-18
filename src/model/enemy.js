// Enemy model. No p5 drawing calls, so Jasmine can test it without a canvas.
// What each type is (stats, behaviors, art) lives in enemy-types.js.

const ENEMY_DAMAGE_COOLDOWN = 30; // frames at 60 fps
const ENEMY_HURT_FRAMES = 6; // how long the hit flash lasts
const ENEMY_PHASE_FLASH_FRAMES = 30; // how long the boss bar flashes after a phase change
const ENEMY_SWING_FRAMES = 10; // how long a melee swing can hit
const FROZEN_FRAMES = 300; // how long an Ice hit keeps a freezing enemy frozen
const FROZEN_SLIDE_SPEED = 2.6; // pixels per frame a frozen enemy slides once pushed
const ICICLE_RANGE = 160; // pixels an icicle flies before it melts
const ENEMY_KNOCKBACK_SPEED = 3; // pixels per frame at the start of a shove
const ENEMY_KNOCKBACK_FRAMES = 8;
const STUN_BOSS_FRACTION = 0.4; // a boss stays stunned this fraction as long as anything else
const ENEMY_KNOCKBACK_DECAY = 0.8; // the shove keeps this much of its speed each frame
const ENEMY_SPAWN_FRAMES = 30; // harmless while the spawn-in ring plays
const ENEMY_HIT_PAUSE_FRAMES = 12; // an enemy that just hurt the player stops steering this long
const ENEMY_ALERT_FRAMES = 90; // how long an enemy keeps hunting the last place it saw the player
const ENEMY_SEPARATION_FRACTION = 0.8; // enemies push apart when closer than this share of their size
const ENEMY_SEPARATION_SPEED = 0.6; // most pixels per frame an enemy gives way to a neighbor
const ENEMY_REPLAN_FRAMES = 20; // how often a walking enemy rebuilds its tile route
const ENEMY_WAKE_FRAMES = 60; // after the player walks in, enemies hold still and harmless this long
const ENEMY_LINE_ALERT_FRAMES = 360; // a line-of-sight hunter keeps running to the spot this long
const ENEMY_BLOCK_FRAMES = 8; // how long the shield flash lasts after a blocked hit
const ENEMY_BACK_COSINE = 0.5; // a weak spot on the back can be hit from within 60 degrees of straight behind
const ENEMY_FRONT_COSINE = Math.SQRT1_2; // a hit counts as head-on inside 45 degrees of the facing
const REVIVE_WAKE_FRAMES = 30; // how long a revived enemy stays still while it gets up
const SEGMENT_FOLLOW = 0.35; // share of the gap a body segment closes each frame, so the body flows
const SEGMENT_POP_FRAMES = 20; // how long the puff of a lost segment is shown
const SEGMENT_TRAIL_STEP = 1.5; // pixels the head must move before the trail remembers a new point
const SEGMENT_EPSILON = 0.000001; // health this small counts as none
const ENEMY_STOMP_ANIMATION_FRAME_TIME = 8; // Demon Knight's walk animation timing
const ENEMY_FACING_VECTORS = Object.freeze({
  down: [0, 1],
  up: [0, -1],
  left: [-1, 0],
  right: [1, 0]
});

// The body of a type with `segments`, stacked on the head's center until the head moves off.
function createSegments(type, center) {
  const config = type.segments;
  if (!config) {
    return [];
  }
  const segments = [];
  for (let i = 0; i < config.count; i++) {
    segments.push({ x: center.x, y: center.y, size: config.size, health: config.health,
      maxHealth: config.health, hurtTimer: 0 });
  }
  return segments;
}

class Enemy {
  // typeName is a key of ENEMY_TYPES. With no name it is a Jelly.
  constructor(x, y, typeName = "Jelly") {
    const type = ENEMY_TYPES[typeName];
    if (!type) {
      throw new Error("Unknown enemy type: " + typeName);
    }
    this.typeName = typeName;
    this.type = type; // read only, shared by every enemy of this type
    this.pos = new p5.Vector(x, y);
    this.length = type.length;
    this.width = type.width;
    this.speed = type.speed;
    this.maxHealth = type.maxHealth;
    this.health = type.maxHealth;
    this.detectionRange = type.detectionRange;
    this.contactDamage = type.contactDamage;
    this.frozenTimer = 0; // frames left frozen (only a type with freezes can be)
    this.burnTick = 0; // what the burn took last frame, for the run to show
    this.shockTick = 0; // what Electro-Charged took last frame, for the run to show and arc from
    this.downedTimer = 0; // frames left collapsed (only a type with revives can be): see goDownIfRevives
    this.slain = false; // true once a downed enemy was finished off, so it can never go down again
    this.slide = null; // the way a frozen enemy slides after a push, or null
    this.shattered = false; // true once it broke into icicles: the run throws them
    this.height = type.height === undefined ? DEFAULT_ENEMY_HEIGHT : type.height; // for the player's jump
    this.z = 0; // pixels off the ground while hopping or bouncing, set each update (see getAirHeight)
    this.vz = 0; // pixels per frame for pseudo-Z motion such as a falling Radish
    // Starts at zero so the enemy can damage the player on its first contact.
    this.damageCooldown = 0; // frames before this enemy may hurt the player again
    this.ramCooldown = 0; // frames before the player's outstretched sword can ram this enemy again
    this.recoverTimer = 0; // frames this enemy stays put after hurting the player
    this.attackTimer = 0; // frames until the next shot or swing
    if (type.attack) {
      this.attackTimer = type.attack.cooldown;
    }
    this.age = 0; // frames alive, for behaviors that wobble
    this.hurtTimer = 0; // frames left of the hit flash
    this.blockTimer = 0; // frames left of the shield flash after a hit was blocked
    this.phaseFlashTimer = 0; // frames left of the phase change flash
    this.state = "idle"; // idle, windup, attack or recover. A move behavior sets it.
    this.stateTimer = 0; // frames left in this state
    this.memory = {}; // what the move and attack behaviors remember between frames, emptied by resetMoveState
    this.knockback = new p5.Vector(0, 0); // pixels per frame, shrinks as the shove fades
    this.knockbackTimer = 0;
    this.spawnTimer = 0; // createEnemy can raise this so the enemy fades in harmless
    this.wakeTimer = 0; // frames left of holding still after the player entered the room
    this.stunTimer = 0; // frames left of being stunned: no moving, attacking or hurting (see stun)
    this.walkFrames = 0; // frames spent walking, like the player's, 0 when standing still
    this.fell = false; // true if it died by falling into a pit
    this.facingLeft = false;
    this.facingDir = "down"; // "down", "up", "left" or "right", the side the player is on
    this.facingAngle = Math.PI / 2; // radians toward the player, 0 is right and y grows down
    this.spinAngle = 0; // which way a spinner's front points: 0 is down, a quarter turn is right
    this.spinLevel = 0; // how wound up a spinner is, 0 is normal speed
    this.spinVelocity = null; // the way a spinner is travelling
    this.spinMomentum = 0; // how much of a spinner's movement speed remains, from 0 to 1
    this.spinDecelerationTimer = 0; // frames left before a spinner stops after hitting a spike
    this.fuse = 0; // frames a Bomb Bat's fuse has burned, 0 until it is lit
    this.selfDestructed = false;
    this.swingHit = false; // true once the current swing has hurt the player
    this.alertTimer = 0; // frames left of hunting the last place the player was seen
    this.statuses = new StatusEffects(); // aura, burn, slow and stun from elemental hits
    this.lastReaction = null; // set by a hit that set off a reaction, until the run handles it
    this.home = this.pos.copy(); // where it spawned, which a patrol route is measured from
    this.patrolPath = null; // this enemy's own patrol route, or null to use the type's
    this.patrolIndex = 0; // which stop of the route it is walking to
    this.lastKnown = null; // where the player was when last seen
    this.lastMoveName = null; // lets update() notice a phase swapping the move behavior
    this.route = null; // tiles still to walk, from findTilePath, or null when none is planned
    this.routeGoal = null; // the goal tile the route was planned for
    this.routeAge = 0; // frames since the route was planned
    this.rng = Math.random; // specs swap this out to control wandering
    // A type with `segments` has a body that trails the head (see type.segments in enemy-types.js).
    // Each segment is { x, y, size, health, maxHealth, hurtTimer }, x and y its center. They are
    // listed from the one behind the head to the tail.
    this.segments = createSegments(type, this.getCenter());
    this.segmentsAtStart = this.segments.length;
    this.sizeSegments();
    this.trail = []; // where the head's center has been, newest first, for the body to follow
    this.segmentPops = []; // { x, y, size, age } puffs where segments came off, for the view
  }

  isDead() {
    return this.health <= 0 && !this.isDowned();
  }

  // True while an enemy with type.revives lies collapsed. It is not dead yet: it gets up when the
  // timer runs out, unless a melee hit finishes it first. Nothing else can hurt it meanwhile.
  isDowned() {
    return this.downedTimer > 0;
  }

  // An enemy with type.revives that has run out of health collapses instead of dying.
  goDownIfRevives() {
    if (!this.type.revives || this.health > 0 || this.isDowned() || this.slain) {
      return;
    }
    this.downedTimer = this.type.revives.frames;
    this.health = 0;
    this.statuses = new StatusEffects(); // no burn keeps ticking on a pile of bandages
    this.burnTick = 0; // and the run must not keep showing the last tick's number every frame
    this.shockTick = 0;
    this.knockbackTimer = 0;
    this.stunTimer = 0;
    this.recoverTimer = 0;
    this.slide = null;
    this.walkFrames = 0;
    this.resetMoveState();
    this.setState("idle", 0);
  }

  // Kills it outright, even a downed one (a debug kill, or the final boss taking its minions along).
  kill() {
    this.downedTimer = 0;
    this.slain = true;
    this.health = 0;
  }

  // A downed enemy gets back up with the share of its health that type.revives gives.
  revive() {
    this.downedTimer = 0;
    this.health = Math.max(1, Math.round(this.maxHealth * this.type.revives.health));
    this.hurtTimer = 0;
    this.startWakeDelay(REVIVE_WAKE_FRAMES);
  }

  // The active phase of the type, or null. The smallest matching below wins.
  getPhase() {
    const phases = this.type.phases;
    if (!phases) {
      return null;
    }
    const fraction = this.health / this.maxHealth;
    let active = null;
    for (const phase of phases) {
      if (fraction < phase.below && (!active || phase.below < active.below)) {
        active = phase;
      }
    }
    return active;
  }

  getMoveName() {
    const phase = this.getPhase();
    if (phase && phase.move) {
      return phase.move;
    }
    return this.type.move;
  }

  getAttack() {
    const phase = this.getPhase();
    if (phase && phase.attack) {
      return phase.attack;
    }
    return this.type.attack;
  }

  getSpeed() {
    let speed = this.speed;
    const phase = this.getPhase();
    if (phase && typeof phase.speed === "number") {
      speed = phase.speed;
    }
    return speed * this.getSegmentSpeedFactor() * this.statuses.getSpeedFactor();
  }

  // A segmented enemy gets faster the more of its body is gone (type.segments.speedup per segment).
  getSegmentSpeedFactor() {
    const config = this.type.segments;
    if (!config || !config.speedup) {
      return 1;
    }
    return 1 + config.speedup * (this.segmentsAtStart - this.segments.length);
  }

  justChangedPhase() {
    return this.phaseFlashTimer > 0;
  }

  setState(name, frames) {
    this.state = name;
    this.stateTimer = frames;
  }

  isSpawning() {
    return this.spawnTimer > 0;
  }

  // True during the pause after the player walks into the room. The enemy neither moves, attacks
  // nor hurts the player, so one standing by a door cannot hit the player the moment they arrive.
  isWaking() {
    return this.wakeTimer > 0;
  }

  // True while the enemy is stunned: it cannot move, attack or hurt anyone, though a hit still
  // damages and shoves it.
  isStunned() {
    return this.stunTimer > 0;
  }

  // Stuns the enemy for this many frames (a boss for STUN_BOSS_FRACTION of that), dropping whatever
  // attack or hop it was in the middle of. A longer stun is not cut short by a shorter one.
  stun(frames) {
    if (this.isDead() || frames <= 0) {
      return;
    }
    const length = Math.max(1, Math.round(frames * (this.type.boss ? STUN_BOSS_FRACTION : 1)));
    this.stunTimer = Math.max(this.stunTimer, length);
    this.recoverTimer = 0;
    this.resetMoveState();
  }

  // Starts the pause, and drops anything the enemy was in the middle of or hunting.
  startWakeDelay(frames = ENEMY_WAKE_FRAMES) {
    if (this.isDead()) {
      return;
    }
    this.wakeTimer = frames;
    this.knockbackTimer = 0;
    this.recoverTimer = 0;
    this.alertTimer = 0;
    this.lastKnown = null;
    this.resetMoveState();
    if (ENEMY_MOVES[this.getMoveName()].spinWhileWaking) {
      this.spinVelocity = null;
      this.spinMomentum = 0;
      this.spinDecelerationTimer = 0;
      this.spinLevel = 0;
    }
  }

  // True when a hit travelling along fromDir lands on the front of a shielded enemy (blocksFront).
  // A hit with no direction, or one that lands on a side or the back, is never blocked.
  blocksHit(fromDir) {
    if (this.type.weakSpot === "back") {
      return !this.hitsBack(fromDir);
    }
    if (!this.type.blocksFront || !fromDir || fromDir.magSq() === 0) {
      return false;
    }
    const front = ENEMY_FACING_VECTORS[this.facingDir];
    // The hit comes from the side it is travelling away from, so the front is hit when the hit
    // travels against the way the enemy faces.
    const headOn = -(fromDir.x * front[0] + fromDir.y * front[1]) / fromDir.mag();
    return headOn > ENEMY_FRONT_COSINE + 0.000001;
  }

  // True when a hit travelling along fromDir strikes the back of a spinner, which means it travels
  // the same way the front points. A hit with no direction misses the target.
  hitsBack(fromDir) {
    if (!fromDir || fromDir.magSq() === 0) {
      return false;
    }
    const along = fromDir.x * Math.sin(this.spinAngle) + fromDir.y * Math.cos(this.spinAngle);
    return along / fromDir.mag() > ENEMY_BACK_COSINE;
  }

  // The way a back hit sends a spinner. Dead center sends it along the hit; the further off center,
  // the more it angles away from that side, up to 45 degrees. This is how the player aims.
  launchDirection(fromDir, at) {
    const length = fromDir.mag();
    let x = fromDir.x / length;
    let y = fromDir.y / length;
    if (at) {
      const center = this.getCenter();
      // how far his middle is to one side of the line of the hit, from -1 to 1
      const side = (center.x - at.x) * -y + (center.y - at.y) * x;
      const bend = Math.max(-1, Math.min(1, side / (this.length / 2)));
      [x, y] = [x - y * bend, y + x * bend];
    }
    const size = Math.hypot(x, y);
    return { x: x / size, y: y / size };
  }

  // How many times faster than normal a spinner is going.
  getSpinFactor() {
    return 1 + this.spinLevel * (this.type.spinBoost || 0);
  }

  // fromDir is the direction the hit travels. Leave it out for damage with no shove.
  // element is "Fire", "Ice", "Electric" or "Water" for an elemental hit: the damage is doubled if this enemy is
  // weak to it and halved if it resists (see weakTo and resists in enemy-types.js). Leave it out
  // for a neutral hit.
  // push is how hard the shove is and duration how long the status effect lasts, 1 is normal.
  // statusElement can differ from element, which still controls elemental damage modifiers.
  // Returns false when the source is not allowed or a shield blocked the hit, so it did nothing, and
  // true otherwise.
  // part says which part of a segmented body the hit landed on (see hitPart): a segment's index, or
  // "head". While any segment is left the body armors the head: it takes only type.segments.headArmor
  // of the damage. Leave part out for damage that is not aimed, like a burn or a keg, which wears
  // the body down from the tail.
  takeDamage(amount, fromDir, element = null, {
    push = 1,
    duration = 1,
    statusElement = element,
    source = "player",
    reflected = false,
    at = null, // { x, y }: the middle of what struck, for aiming a spinner
    part,
    melee = false, // true for a sword slash or ram: it can finish a downed enemy and break ice
    finisher = false // true for Marin's water wave, which can also finish a downed enemy
  } = {}) {
    if (this.isDowned()) {
      if (!(melee || finisher) || amount <= 0) {
        return false; // a pile of bandages shrugs off everything but a blow up close
      }
      this.downedTimer = 0;
      this.slain = true;
      this.hurtTimer = ENEMY_HURT_FRAMES;
      return true;
    }
    if (this.type.reflectOnly && !reflected) {
      this.blockTimer = ENEMY_BLOCK_FRAMES; // only its own shot, sent back, hurts it
      return false;
    }
    if (this.type.damageOnlyFrom === "wallSpikes" && source === "player") {
      if (amount <= 0 || !this.hitsBack(fromDir)) {
        return false;
      }
      this.hurtTimer = ENEMY_HURT_FRAMES;
      this.spinLevel = Math.min(this.type.maxSpinLevel, this.spinLevel + 1);
      this.spinVelocity = this.launchDirection(fromDir, at);
      this.spinMomentum = 1;
      this.spinDecelerationTimer = 0;
      return true;
    }
    if (this.type.damageOnlyFrom && source !== this.type.damageOnlyFrom) {
      return false;
    }
    if (this.isFrozen() && amount > 0) {
      this.shatter(); // any hit breaks a frozen enemy, whatever health it has left
      return true;
    }
    if (amount > 0 && this.blocksHit(fromDir)) {
      this.blockTimer = ENEMY_BLOCK_FRAMES;
      return false;
    }
    if (melee && amount > 0 && this.statuses.isIced()) {
      amount += BALANCE.reactions.shatterDamage; // added before armor, like the rest of the blow
      this.statuses.thaw();
      this.stunTimer = 0;
      this.lastReaction = { reaction: "shatter", element: "Ice", aoe: null };
    }
    amount *= getElementMultiplier(this.type, element);
    if (part === "head" && this.segments.length > 0) {
      amount *= this.type.segments.headArmor;
    }
    // Armor reduces direct hits; burn ticks use loseHealth and ignore this multiplier.
    amount *= 1 - (this.type.damageResist || 0);
    if (amount > 0) {
      this.hurtTimer = ENEMY_HURT_FRAMES;
    }
    if (amount > 0 && fromDir) {
      this.applyKnockback(fromDir, ENEMY_KNOCKBACK_SPEED * push);
    }
    if (amount > 0 && !this.type.boss) {
      this.interrupt(); // a hit breaks a windup or a dash. Bosses are heavy and keep going.
    }
    if (amount > 0) {
      const reaction = this.statuses.apply(statusElement, duration, element);
      if (reaction !== null) {
        amount *= reaction.multiplier;
        this.lastReaction = reaction; // Run.recordHit shows it and does the rest
        if (reaction.reaction === "freeze") {
          this.freezeSolid();
        }
      }
    }
    if (amount > 0 && this.type.spinRate && source === "player") {
      this.spinLevel = Math.min(this.type.maxSpinLevel, this.spinLevel + 1);
    }
    if (typeof part === "number") {
      this.hitSegment(part, amount);
    } else if (part === "head" && this.segments.length > 0) {
      this.hitArmoredHead(amount);
    } else {
      this.loseHealth(amount);
    }
    this.goDownIfRevives();
    if (amount > 0 && this.type.freezes && statusElement === "Ice" && this.statuses.has("Ice") && !this.isDead()) {
      this.freeze();
    }
    return true;
  }

  // The Freeze reaction: held still and harmless for a while (a boss for much less). This is not
  // freeze() below, where any hit kills: see StatusEffects.isIced. It is set straight on stunTimer
  // because stun() would cut a boss's time again.
  freezeSolid() {
    const { freezeFrames, bossFreezeFrames } = BALANCE.reactions;
    const frames = this.type.boss ? bossFreezeFrames : freezeFrames;
    this.statuses.freeze(frames);
    this.stunTimer = Math.max(this.stunTimer, frames);
    this.recoverTimer = 0;
    this.knockbackTimer = 0;
    this.resetMoveState();
  }

  isFrozen() {
    return this.frozenTimer > 0;
  }

  // Freezes it solid where it stands. It forgets what it was doing.
  freeze() {
    this.frozenTimer = FROZEN_FRAMES;
    this.slide = null;
    this.knockbackTimer = 0;
    this.resetMoveState();
  }

  // A push sends a frozen enemy sliding along dir until it hits something and shatters.
  pushFrozen(dir) {
    if (!this.isFrozen() || this.slide || dir.magSq() === 0) {
      return;
    }
    this.slide = dir.copy().setMag(FROZEN_SLIDE_SPEED);
  }

  // Breaks into icicles: it dies, and the run throws them (see icicleShots).
  shatter() {
    this.shattered = true;
    this.frozenTimer = 0;
    this.slide = null;
    this.health = 0;
  }

  // The icicles of a shattered enemy, one along each of the eight directions.
  icicleShots() {
    const center = this.getCenter();
    const { damage, speed } = this.type.shatter;
    const shots = [];
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const shot = new Projectile(center.x, center.y, p5.Vector.fromAngle(angle), damage, speed);
      shot.shooter = this.typeName;
      shot.targetsEnemies = true;
      shot.range = ICICLE_RANGE;
      shots.push(shot);
    }
    return shots;
  }

  // Takes health off and reacts to a phase change. Burn damage comes straight here, so it does not
  // flash, shove or interrupt. A segmented enemy loses it from the tail first, then the head.
  loseHealth(amount) {
    if (this.isDowned()) {
      return;
    }
    const phaseBefore = this.getPhase();
    if (this.segments.length > 0) {
      this.drainSegments(amount);
    } else {
      this.health = Math.max(0, this.health - amount);
    }
    this.goDownIfRevives();
    this.notePhaseChange(phaseBefore);
  }

  notePhaseChange(phaseBefore) {
    if (this.getPhase() !== phaseBefore) {
      this.phaseFlashTimer = ENEMY_PHASE_FLASH_FRAMES;
      const attack = this.getAttack();
      if (attack) {
        // A faster attack should start soon, but a phase change never delays a shot.
        this.attackTimer = Math.min(this.attackTimer, attack.cooldown);
      }
    }
  }

  // Hurts one segment. Damage past what it has left is lost, so a big hit takes off one segment.
  // The segment pops when it is out of health and the ones behind it close up the gap.
  hitSegment(index, amount) {
    const segment = this.segments[index];
    if (!segment) {
      this.loseHealth(amount);
      return;
    }
    const phaseBefore = this.getPhase();
    const taken = Math.max(0, Math.min(amount, segment.health));
    segment.health -= taken;
    segment.hurtTimer = ENEMY_HURT_FRAMES;
    this.health = Math.max(0, this.health - taken);
    if (segment.health <= SEGMENT_EPSILON) {
      this.popSegment(index);
    }
    this.notePhaseChange(phaseBefore);
  }

  // The health the head has of its own: what is left of the whole after the segments' share.
  getHeadHealth() {
    return Math.max(0, this.health - this.segments.reduce((sum, segment) => sum + segment.health, 0));
  }

  // A hit on the head while the body is up. It wears the head's own health down, and if that runs
  // out the wyrm dies, body and all.
  hitArmoredHead(amount) {
    const phaseBefore = this.getPhase();
    if (amount >= this.getHeadHealth() - SEGMENT_EPSILON) {
      while (this.segments.length > 0) {
        this.popSegment(this.segments.length - 1);
      }
      this.health = 0;
    } else {
      this.health = Math.max(0, this.health - amount);
    }
    this.notePhaseChange(phaseBefore);
  }

  drainSegments(amount) {
    let left = amount;
    while (left > 0 && this.segments.length > 0) {
      const index = this.segments.length - 1;
      const tail = this.segments[index];
      const taken = Math.min(left, tail.health);
      tail.health -= taken;
      tail.hurtTimer = ENEMY_HURT_FRAMES;
      this.health = Math.max(0, this.health - taken);
      left -= taken;
      if (tail.health <= SEGMENT_EPSILON) {
        this.popSegment(index);
      }
    }
    if (left > 0) {
      this.health = Math.max(0, this.health - left);
    }
  }

  // Takes a segment off the body. The ones behind it move up a place, so the body closes the gap.
  popSegment(index) {
    const [gone] = this.segments.splice(index, 1);
    this.segmentPops.push({ x: gone.x, y: gone.y, size: gone.size, age: 0 });
    this.sizeSegments();
  }

  // Tapers the body from the first segment to the tail, however many are left.
  sizeSegments() {
    const config = this.type.segments;
    if (!config) {
      return;
    }
    const last = this.segments.length - 1;
    this.segments.forEach((segment, i) => {
      segment.size = last <= 0 ? config.size : config.size + (config.tailSize - config.size) * (i / last);
    });
  }

  // Moves the body after the head: each segment eases toward the spot on the head's trail that is
  // spacing pixels farther back than the one in front. Call once per frame, after the head moves.
  updateSegments() {
    const config = this.type.segments;
    if (!config) {
      return;
    }
    const center = this.getCenter();
    const newest = this.trail[0];
    if (!newest || Math.hypot(center.x - newest.x, center.y - newest.y) >= SEGMENT_TRAIL_STEP) {
      this.trail.unshift({ x: center.x, y: center.y });
      const keep = Math.ceil((this.segmentsAtStart + 2) * config.spacing / SEGMENT_TRAIL_STEP) + 4;
      if (this.trail.length > keep) {
        this.trail.length = keep;
      }
    }
    this.segments.forEach((segment, i) => {
      const target = this.getTrailPoint((i + 1) * config.spacing, center);
      segment.x += (target.x - segment.x) * SEGMENT_FOLLOW;
      segment.y += (target.y - segment.y) * SEGMENT_FOLLOW;
      segment.hurtTimer = Math.max(0, segment.hurtTimer - 1);
    });
  }

  // The point on the head's trail this many pixels back along it, or its oldest point when the
  // trail is shorter. The trail starts at the head's present center.
  getTrailPoint(distance, center = this.getCenter()) {
    let from = center;
    let left = distance;
    for (const point of this.trail) {
      const step = Math.hypot(point.x - from.x, point.y - from.y);
      if (step >= left && step > 0) {
        const t = left / step;
        return { x: from.x + (point.x - from.x) * t, y: from.y + (point.y - from.y) * t };
      }
      left -= step;
      from = point;
    }
    return { x: from.x, y: from.y };
  }

  // Every box that can be hit or can hurt the player: the head, then each segment as { part, x, y,
  // w, h }. part is "head" or the segment's index.
  getHurtboxes() {
    const boxes = this.segments.map((segment, i) => ({
      part: i,
      x: segment.x - segment.size / 2,
      y: segment.y - segment.size / 2,
      w: segment.size,
      h: segment.size
    }));
    boxes.push({ part: "head", ...this.getBounds() });
    return boxes;
  }

  // Which part of the enemy a rectangle touches: a segment's index (the one nearest the head if it
  // touches several), "head", or null for a miss. A plain enemy is all head.
  hitPart(rect) {
    for (const box of this.getHurtboxes()) {
      if (rectsOverlap(box, rect)) {
        return box.part;
      }
    }
    return null;
  }

  // Shoves the enemy along dir (any length). Bosses are heavy and move half as far.
  applyKnockback(dir, speed = ENEMY_KNOCKBACK_SPEED) {
    if (!dir || dir.magSq() === 0 || this.type.noKnockback) {
      return;
    }
    this.knockback = dir.copy().setMag(this.type.boss ? speed / 2 : speed);
    this.knockbackTimer = ENEMY_KNOCKBACK_FRAMES;
    this.route = null; // a shove knocks it off its route
  }

  // Cancels a windup (a swing or a telegraphed shot) or a dash. A swing already out is not cut
  // short. What it does to each is up to the attack or move behavior.
  interrupt() {
    if (this.state === "windup") {
      const attack = this.getAttack();
      if (attack) {
        ENEMY_ATTACKS[attack.kind].interrupt(this, attack);
      } else {
        this.setState("idle", 0);
      }
    }
    const move = ENEMY_MOVES[this.getMoveName()];
    if (move.interrupt) {
      move.interrupt(this);
    }
  }

  // Puts the enemy back to idle and makes it forget what its behaviors were remembering. Used
  // when a phase swaps the move behavior mid-state.
  resetMoveState() {
    this.setState("idle", 0);
    this.swingHit = false;
    this.route = null;
    this.memory = {};
  }

  // True for hoppers and bouncers, which go straight at the player and ignore walls and sight.
  isDirectMover() {
    return ENEMY_MOVES[this.getMoveName()].direct === true;
  }

  // True while winding up an attack, or while its swing or aftermath plays out. Walkers stand
  // still for it, so the attack is telegraphed.
  isPlanted() {
    return (this.state === "windup" || this.state === "attack" || this.state === "recover"
      || this.state === "swing") && !this.isDirectMover();
  }

  // True for enemies that face the way they walk (type.facing) instead of turning to the player.
  facesTravel() {
    return this.type.facing === "travel";
  }

  // The speed while the player is in sight: type.sightSpeed when it has one, else the normal speed.
  getSightSpeed() {
    const sightSpeed = (this.type.sightSpeed || 0) * this.statuses.getSpeedFactor();
    return Math.max(this.getSpeed(), sightSpeed);
  }

  getBounds() {
    return { x: this.pos.x, y: this.pos.y, w: this.length, h: this.width };
  }

  // The pound attack it is in the air for right now, or null. A pound is the enemy's own attack or
  // a slam attached to its shot.
  getPoundJump() {
    const attack = this.getAttack();
    const pound = attack && (attack.kind === "pound"
      ? attack
      : attack.slam && this.memory.activeAttack === "slam" ? attack.slam : null);
    return pound && this.state === "attack" ? pound : null;
  }

  // How far off the ground it is right now: ordinary hops and bounces, or a pound attack.
  getAirHeight() {
    const pound = this.getPoundJump();
    if (pound) {
      return poundHeight(pound, this.stateTimer);
    }
    const peak = this.type.hopHeight || 0;
    if (peak === 0) {
      return 0;
    }
    if (this.type.move === "hop" && this.state === "hop") {
      const total = this.type.hopFrames;
      return hopArc((total - this.stateTimer) / total, peak);
    }
    if (this.type.move === "bounce" && this.state === "bounce") {
      const period = this.type.bouncePeriod || 30;
      return hopArc((this.age % period) / period, peak);
    }
    return 0;
  }

  getCenter() {
    return new p5.Vector(this.pos.x + this.length / 2, this.pos.y + this.width / 2);
  }

  // True when the player is inside detection range and, if a room is given, no wall is between.
  // Works on plain numbers because it runs several times per enemy per frame.
  canSee(player, room) {
    if (this.usesLineVision()) {
      return this.seesAlongFacing(player, room);
    }
    const ex = this.pos.x + this.length / 2;
    const ey = this.pos.y + this.width / 2;
    const px = player.pos.x + player.length / 2;
    const py = player.pos.y + player.width / 2;
    const dx = px - ex;
    const dy = py - ey;
    if (dx * dx + dy * dy > this.detectionRange * this.detectionRange) {
      return false;
    }
    if (room && !this.isDirectMover() && typeof room.hasLineOfSight === "function") {
      return room.hasLineOfSight(ex, ey, px, py);
    }
    return true;
  }

  // True for enemies that only see along the row or column of tiles they face (type.vision).
  usesLineVision() {
    return this.type.vision === "line";
  }

  // Line vision: true when the player stands in the same tile row or column the enemy faces, ahead
  // of it, within detection range, with no wall in between.
  seesAlongFacing(player, room) {
    const ts = room ? room.tileSize : TILE_SIZE;
    const originX = room ? room.x : 0;
    const originY = room ? room.y : 0;
    const from = this.getCenter();
    const to = player.getCenter();
    const ahead = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[this.facingDir];
    const horizontal = ahead[1] === 0;
    const myLane = Math.floor(((horizontal ? from.y : from.x) - (horizontal ? originY : originX)) / ts);
    const theirLane = Math.floor(((horizontal ? to.y : to.x) - (horizontal ? originY : originX)) / ts);
    if (myLane !== theirLane) {
      return false;
    }
    const distance = horizontal ? (to.x - from.x) * ahead[0] : (to.y - from.y) * ahead[1];
    if (distance <= 0 || distance > this.detectionRange) {
      return false;
    }
    if (!room || typeof room.hasLineOfSight !== "function") {
      return true;
    }
    return horizontal
      ? room.hasLineOfSight(from.x, from.y, to.x, from.y)
      : room.hasLineOfSight(from.x, from.y, from.x, to.y);
  }

  // How far a straight line from `from` toward (dx, dy), a unit direction, runs before it meets a
  // wall, up to the detection range. Checks the same way Room.hasLineOfSight does.
  sightRayLength(room, from, dx, dy) {
    const range = this.detectionRange;
    if (!room || typeof room.isWallAt !== "function") {
      return range;
    }
    const step = room.tileSize / 4;
    for (let d = step; d <= range; d += step) {
      if (room.isWallAt(from.x + dx * d, from.y + dy * d)) {
        return d - step;
      }
    }
    return range;
  }

  // The strips this enemy can actually see or shoot along, for the debug overlay. Each strip is a
  // list of four { x, y } corners. Two kinds of enemy have them:
  //  - line vision (type.vision "line"): the tile row or column it faces, ahead of it, up to the
  //    detection range or the first wall (the same test as seesAlongFacing).
  //  - an inLine shooter (attack.inLine with aimSteps): one strip along each direction it can aim,
  //    as wide as the player has to be inside for the shot to hit (the same test as
  //    playerInShotLine). playerWidth is the player's hitbox width.
  //  - an inLine zap: the four bolt boxes (the same test as playerInZapLine).
  // Any other enemy has none, and sees in a circle of detection range.
  getSightLanes(room, playerWidth = TILE_SIZE) {
    const from = this.getCenter();
    const lanes = [];
    if (this.usesLineVision()) {
      const ts = room ? room.tileSize : TILE_SIZE;
      const ahead = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[this.facingDir];
      const horizontal = ahead[1] === 0;
      const length = this.sightRayLength(room, from, ahead[0], ahead[1]);
      const origin = room ? (horizontal ? room.y : room.x) : 0;
      const across = horizontal ? from.y : from.x;
      const start = origin + Math.floor((across - origin) / ts) * ts; // edge of the tile row or column
      const near = horizontal ? from.x : from.y;
      const far = near + (horizontal ? ahead[0] : ahead[1]) * length;
      lanes.push(
        horizontal
          ? [{ x: near, y: start }, { x: far, y: start }, { x: far, y: start + ts }, { x: near, y: start + ts }]
          : [{ x: start, y: near }, { x: start + ts, y: near }, { x: start + ts, y: far }, { x: start, y: far }]
      );
    }
    const attack = this.getAttack();
    if (attack && attack.kind === "zap" && attack.inLine) {
      const boxes = this.getZapBoxes(attack);
      for (const side of ["right", "down", "left", "up"]) {
        const b = boxes[side];
        lanes.push([{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y }, { x: b.x + b.w, y: b.y + b.h }, { x: b.x, y: b.y + b.h }]);
      }
    }
    if (attack && attack.kind === "shoot" && attack.inLine && attack.aimSteps) {
      const half = (playerWidth + PROJECTILE_WIDTH) / 2 - ENEMY_LINE_MARGIN;
      for (let k = 0; k < attack.aimSteps; k++) {
        const angle = (k * 2 * Math.PI) / attack.aimSteps;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        const length = this.sightRayLength(room, from, dx, dy);
        const nx = -dy * half; // sideways, across the strip
        const ny = dx * half;
        lanes.push([
          { x: from.x + nx, y: from.y + ny },
          { x: from.x + dx * length + nx, y: from.y + dy * length + ny },
          { x: from.x + dx * length - nx, y: from.y + dy * length - ny },
          { x: from.x - nx, y: from.y - ny }
        ]);
      }
    }
    return lanes;
  }

  // True when the player is inside detection range, walls or not. An enemy hears the player
  // through a wall and walks around it. Shooting and sight speed still need canSee. Line vision
  // enemies are only ever aware of a player they can see along their facing.
  isAware(player, room) {
    if (this.usesLineVision()) {
      return this.canSee(player, room);
    }
    const dx = player.pos.x + player.length / 2 - (this.pos.x + this.length / 2);
    const dy = player.pos.y + player.width / 2 - (this.pos.y + this.width / 2);
    return dx * dx + dy * dy <= this.detectionRange * this.detectionRange;
  }

  // Remembers where the player was while within range, and counts the memory down once the player
  // is out of range. Returns whether the enemy is aware of the player right now.
  senseTarget(player, room) {
    if (this.isAware(player, room)) {
      this.alertTimer = this.usesLineVision() ? ENEMY_LINE_ALERT_FRAMES : ENEMY_ALERT_FRAMES;
      this.lastKnown = player.getCenter();
      return true;
    }
    if (this.alertTimer > 0) {
      this.alertTimer--;
      const spot = this.lastKnown;
      // Arrived when the walk along the tile route to the spot's tile is finished, or, with no tile
      // map to route over, when it is standing close enough to the spot.
      const routeDone =
        spot && room && this.route !== null && this.route.length === 0 && this.routeGoal === this.tileKey(spot, room);
      const closeEnough = spot && spot.dist(this.getCenter()) < Math.max(2, this.getSpeed());
      if (routeDone || closeEnough) {
        this.alertTimer = 0;
      }
    }
    if (this.alertTimer === 0) {
      this.lastKnown = null;
    }
    return false;
  }

  // The point to move toward: the player while within range, else the last place they were
  // noticed, else null.
  getTarget(player, room) {
    if (this.isAware(player, room)) {
      return player.getCenter();
    }
    if (this.alertTimer > 0 && this.lastKnown) {
      return this.lastKnown.copy();
    }
    return null;
  }

  // Direction from this enemy to the player, never zero.
  directionTo(player) {
    const dir = player.getCenter().sub(this.getCenter());
    if (dir.magSq() === 0) {
      return p5.Vector.fromAngle(this.facingAngle);
    }
    return dir;
  }

  // Call once per frame. Counts the timers down and runs the type's move behavior.
  update(player, room) {
    if (this.isDead()) {
      return;
    }
    if (this.isDowned()) {
      this.burnTick = 0;
      this.shockTick = 0;
      this.age++;
      this.hurtTimer = Math.max(0, this.hurtTimer - 1);
      this.downedTimer--;
      if (this.downedTimer <= 0) {
        this.revive();
      }
      return;
    }
    this.age++;
    this.segmentPops = this.segmentPops.filter((pop) => ++pop.age < SEGMENT_POP_FRAMES);
    const burn = this.statuses.update();
    this.burnTick = burn; // what the burn took this frame, for the run to show
    this.shockTick = this.statuses.shockDue;
    if (burn + this.shockTick > 0) {
      this.loseHealth(burn + this.shockTick);
      if (this.isDead()) {
        return;
      }
    }
    if (this.isSpawning()) {
      this.spawnTimer--;
      this.walkFrames = 0;
      return;
    }
    if (this.isWaking()) {
      const move = ENEMY_MOVES[this.getMoveName()];
      if (move.spinWhileWaking) {
        move.run(this, player, room);
      }
      this.wakeTimer--;
      this.walkFrames = 0;
      return;
    }
    this.damageCooldown = Math.max(0, this.damageCooldown - 1);
    this.ramCooldown = Math.max(0, this.ramCooldown - 1);
    this.attackTimer = Math.max(0, this.attackTimer - 1);
    this.hurtTimer = Math.max(0, this.hurtTimer - 1);
    this.blockTimer = Math.max(0, this.blockTimer - 1);
    this.phaseFlashTimer = Math.max(0, this.phaseFlashTimer - 1);
    this.recoverTimer = Math.max(0, this.recoverTimer - 1);
    this.stateTimer = Math.max(0, this.stateTimer - 1);
    if (this.state === "swing" && this.stateTimer === 0) {
      this.setState("idle", 0);
      this.facingDir = this.facingBeforeSwing;
    }
    if (this.type.move === "radish") {
      if (!this.radishLanded) {
        if (stepHeight(this)) {
          this.radishLanded = true;
        }
      }
    } else {
      this.z = this.getAirHeight();
    }
    if (this.isFrozen()) {
      this.frozenTimer--;
      if (this.slide) {
        const before = this.pos.copy();
        moveWithCollision(this, this.slide.x, this.slide.y, room);
        if (Math.abs(this.pos.x - before.x - this.slide.x) >= 0.01
            || Math.abs(this.pos.y - before.y - this.slide.y) >= 0.01) {
          this.shatter(); // it hit something
        }
      }
      if (this.frozenTimer === 0) {
        this.slide = null; // thawed
      }
      this.walkFrames = 0;
      return;
    }
    const moveName = this.getMoveName();
    if (this.lastMoveName !== null && moveName !== this.lastMoveName) {
      this.resetMoveState(); // a phase swapped the move, so the old state means nothing now
    }
    this.lastMoveName = moveName;
    const before = this.pos.copy();
    const aware = this.senseTarget(player, room);
    if (aware && this.state !== "attack" && !this.usesLineVision() && !this.facesTravel()) {
      this.faceToward(player); // the facing is locked while a swing is out
    }
    if (this.knockbackTimer > 0) {
      moveWithCollision(this, this.knockback.x, this.knockback.y, room);
      this.knockback.mult(ENEMY_KNOCKBACK_DECAY);
      this.knockbackTimer--;
    } else if (this.stunTimer === 0 && this.recoverTimer === 0 && !this.isPlanted() && !this.statuses.isStunned()) {
      ENEMY_MOVES[moveName].run(this, player, room);
      this.separate(room);
    }
    if (moveName === "stomp") {
      const period = this.type.stompFrames + this.type.stompRest;
      const phase = (this.age - 1) % period;
      if (phase < this.type.stompFrames) {
        const cycle = Math.floor((this.age - 1) / period) % 2;
        const sequenceFrame = Math.floor(phase * 4 / this.type.stompFrames);
        this.walkFrames = (sequenceFrame + cycle * 4) * ENEMY_STOMP_ANIMATION_FRAME_TIME;
      } else {
        this.walkFrames = 0;
      }
    } else {
      this.walkFrames = this.pos.dist(before) > 0.01 ? this.walkFrames + 1 : 0;
    }
    this.updateSegments();
    // A shove can carry it over a pit. Fliers and bosses stay up.
    // One in the air for a pound is over the pit, not in it.
    if (!this.type.flies && !this.type.boss && !this.getPoundJump()
        && room && typeof room.isPitAt === "function") {
      const center = this.getCenter();
      if (room.isPitAt(center.x, center.y)) {
        this.fall();
      }
    }
    // Counted down last, so a stun of 20 frames holds the enemy for all 20 of them.
    this.stunTimer = Math.max(0, this.stunTimer - 1);
  }

  // True while the enemy keeps out of pits. A flier crosses them, and a shoved enemy goes wherever
  // the shove takes it. moveWithCollision reads this.
  get avoidsPits() {
    return !this.type.flies && this.knockbackTimer <= 0 && !this.getPoundJump();
  }

  // Drops into a pit and dies there. The room treats it like any other kill.
  fall() {
    this.health = 0;
    this.fell = true;
    this.knockbackTimer = 0;
  }

  // Gives way to overlapping neighbors so a group does not collapse into one blob.
  // Turrets stay put, and a dash keeps its line.
  separate(room) {
    const move = ENEMY_MOVES[this.getMoveName()];
    if (!room || !room.enemies || move.stationary || (move.spinWhileWaking && !this.spinVelocity)
        || (move.dashState && this.state === move.dashState)) {
      return;
    }
    const mine = this.getCenter();
    for (const other of room.enemies) {
      if (other === this || other.isDead() || other.isDowned() || other.isSpawning()) {
        continue;
      }
      const theirs = other.getCenter();
      let dx = mine.x - theirs.x;
      let dy = mine.y - theirs.y;
      const minDist = ((this.length + other.length) / 2) * ENEMY_SEPARATION_FRACTION;
      if (dx * dx + dy * dy >= minDist * minDist) {
        continue;
      }
      if (dx === 0 && dy === 0) {
        dx = room.enemies.indexOf(this) > room.enemies.indexOf(other) ? 1 : -1; // exact overlap
      }
      const dist = Math.hypot(dx, dy);
      const push = Math.min(ENEMY_SEPARATION_SPEED, minDist - dist);
      moveWithCollision(this, (dx / dist) * push, (dy / dist) * push, room);
    }
  }

  // Remembers which way the player is. The art picks its direction from these.
  faceToward(player) {
    const toPlayer = player.getCenter().sub(this.getCenter());
    this.faceDirection(toPlayer.x, toPlayer.y);
  }

  // Turns to face the way (dx, dy) points. Used for walking and for looking at the player.
  faceDirection(dx, dy) {
    this.facingLeft = dx < 0;
    this.facingAngle = Math.atan2(dy, dx);
    this.facingDir = this.sideToward(dx, dy);
  }

  // Which of the four sides ("up", "down", "left" or "right") the way (dx, dy) points toward most.
  // Changes nothing: faceDirection turns the enemy to it, and a zap checks it before turning.
  sideToward(dx, dy) {
    if (Math.abs(dy) > Math.abs(dx)) {
      return dy > 0 ? "down" : "up";
    }
    return dx < 0 ? "left" : "right";
  }

  // A label for the tile a pixel point is on, to tell whether a route's goal has moved.
  tileKey(point, room) {
    const ts = room.tileSize;
    return Math.floor((point.x - room.x) / ts) + "," + Math.floor((point.y - room.y) / ts);
  }

  // Follows the tiles toward the player while within range, then toward where they were last noticed.
  moveAlongTiles(player, room, speed = this.getSpeed()) {
    const target = this.getTarget(player, room);
    if (target) {
      this.walkTileRoute(target, room, speed);
    }
  }

  // Walks one frame toward a point along whole tiles, in straight horizontal and vertical lines
  // and around walls. The route is rebuilt every ENEMY_REPLAN_FRAMES frames, when the goal moves
  // to another tile, and after a shove. It first lines up with the row or column it is about to
  // run along, so it ends up on the tile grid.
  walkTileRoute(target, room, speed = this.getSpeed()) {
    if (this.isDead() || !target) {
      return;
    }
    if (!room || typeof room.findTilePath !== "function") {
      const step = target.copy().sub(this.getCenter()); // no tile map, so just head straight there
      if (step.magSq() >= 1) {
        step.setMag(speed);
        moveWithCollision(this, step.x, step.y, room);
      }
      return;
    }
    const ts = room.tileSize;
    const goal = this.tileKey(target, room);
    this.routeAge++;
    if (!this.route || goal !== this.routeGoal || this.routeAge >= ENEMY_REPLAN_FRAMES) {
      const startCol = Math.round((this.pos.x - room.x) / ts);
      const startRow = Math.round((this.pos.y - room.y) / ts);
      const fw = Math.ceil(this.length / ts);
      const fh = Math.ceil(this.width / ts);
      const found = room.findTilePath(startCol, startRow, fw, fh, target.x, target.y);
      if (found === null) {
        this.alertTimer = 0; // no way there, so stop hunting that spot
      }
      this.route = found || [];
      this.routeGoal = goal;
      this.routeAge = 0;
    }
    const tiny = 0.000001;
    let remaining = speed;
    while (remaining > tiny && this.route.length > 0) {
      const next = this.route[0];
      const dx = room.x + next.col * ts - this.pos.x;
      const dy = room.y + next.row * ts - this.pos.y;
      if (Math.abs(dx) < tiny && Math.abs(dy) < tiny) {
        this.route.shift();
        continue;
      }
      // Line up across the lane first, then run along it.
      const alongX = next.horizontal ? Math.abs(dy) < tiny : Math.abs(dx) >= tiny;
      const delta = alongX ? dx : dy;
      const move = Math.sign(delta) * Math.min(Math.abs(delta), remaining);
      const startX = this.pos.x;
      const startY = this.pos.y;
      moveWithCollision(this, alongX ? move : 0, alongX ? 0 : move, room);
      const moved = Math.abs(this.pos.x - startX) + Math.abs(this.pos.y - startY);
      if (moved < tiny) {
        this.routeAge = ENEMY_REPLAN_FRAMES; // blocked, so plan again next frame
        return;
      }
      remaining -= moved;
      if (this.usesLineVision() || this.facesTravel()) {
        this.faceDirection(alongX ? move : 0, alongX ? 0 : move); // look where it is going
      }
    }
  }

  // Moves straight toward the player while within range, then toward where they were last noticed.
  // Ignores the tile grid, for anything that flies or dashes.
  moveToward(player, room) {
    if (this.isDead()) {
      return;
    }
    const target = this.getTarget(player, room);
    if (!target) {
      return;
    }
    const step = target.sub(this.getCenter());
    if (step.magSq() < 1) {
      return; // already standing on the last known spot
    }
    step.setMag(this.getSpeed());
    moveWithCollision(this, step.x, step.y, room);
  }

  // Returns an array of new projectiles. Empty for enemies with no attack.
  tryAttack(player, room) {
    const attack = this.getAttack();
    if (this.isDead() || this.isSpawning() || this.isWaking() || this.isStunned() || !attack) {
      return [];
    }
    if (this.statuses.isStunned()) {
      return [];
    }
    return ENEMY_ATTACKS[attack.kind].run(this, player, room);
  }

  // Melee hit: while in the attack state, hurts a player inside a reach box in front of us.
  // A zap (short range lightning) is hit the same way, with a thinner box.
  meleeHit(player) {
    const attack = this.getAttack();
    if (this.isDead() || player.isFalling() || !attack || (attack.kind !== "melee" && attack.kind !== "zap")) {
      return false;
    }
    if (this.statuses.isStunned()) {
      return false;
    }
    if (this.state !== "attack" || this.swingHit || this.damageCooldown > 0) {
      return false;
    }
    if (!rectsOverlap(this.getSwingBox(attack.reach, attack.thickness, attack.sideRaise, attack.verticalRaise), player.getBounds())) {
      return false;
    }
    player.takeDamage(attack.damage, this.directionTo(player), { element: attack.element });
    this.damageCooldown = ENEMY_DAMAGE_COOLDOWN;
    this.recoverTimer = ENEMY_HIT_PAUSE_FRAMES;
    this.swingHit = true; // one hit per swing, and the sword stays out
    return true;
  }

  // The box the sword (or bolt) covers, on the side the enemy faces. It reaches `reach` pixels
  // from the enemy's center and is `thickness` wide, which is `reach` for a sword, so a sword
  // covers a square. Matches the four way swing art. `raise` lifts a box that points left or right
  // that many pixels, for an enemy whose hands are above its middle. `verticalRaise` does the same
  // for a box that points up or down: the whole box moves up that many pixels. `facing` is the side
  // to take the box for, the side the enemy faces unless another is given.
  getSwingBox(reach, thickness = reach, raise = 0, verticalRaise = 0, facing = this.facingDir) {
    const c = this.getCenter();
    if (facing === "left") {
      return { x: c.x - reach, y: c.y - thickness / 2 - raise, w: reach, h: thickness };
    }
    if (facing === "right") {
      return { x: c.x, y: c.y - thickness / 2 - raise, w: reach, h: thickness };
    }
    if (facing === "up") {
      return { x: c.x - thickness / 2, y: c.y - reach - verticalRaise, w: thickness, h: reach };
    }
    return { x: c.x - thickness / 2, y: c.y - verticalRaise, w: thickness, h: reach };
  }

  // The four sides' bolt boxes of a zap attack, keyed by side. They are the boxes meleeHit hurts
  // the player in, with the raises, so they are where a zap can land.
  getZapBoxes(attack) {
    const boxes = {};
    for (const side of ["right", "down", "left", "up"]) {
      boxes[side] = this.getSwingBox(attack.reach, attack.thickness, attack.sideRaise, attack.verticalRaise, side);
    }
    return boxes;
  }

  // True when a zap toward the side the player is nearest to would land on them: the player is
  // inside that side's bolt box. For attack.inLine, so the zap never starts when it would miss.
  playerInZapLine(player, attack) {
    const toPlayer = this.directionTo(player);
    const side = this.sideToward(toPlayer.x, toPlayer.y);
    const box = this.getSwingBox(attack.reach, attack.thickness, attack.sideRaise, attack.verticalRaise, side);
    return rectsOverlap(box, player.getBounds());
  }
  isTouching(player) {
    const bounds = player.getBounds();
    return this.getHurtboxes().some((box) => rectsOverlap(box, bounds));
  }

  damagePlayer(player) {
    if (this.isDead() || player.isFalling() || this.isSpawning() || this.isWaking() || this.isStunned()
        || this.isFrozen() || this.isDowned() || this.damageCooldown > 0) {
      return false;
    }
    if (!this.isTouching(player)) {
      return false;
    }
    if (!overlapsInHeight(player, this)) {
      return false; // the player is jumping over it
    }
    const away = this.directionTo(player); // from this enemy toward the player
    player.takeDamage(this.contactDamage, away);
    this.applyKnockback(away.copy().mult(-1)); // and the enemy recoils the other way
    if (this.state !== "windup") {
      this.interrupt(); // running into the player ends a dash (a windup carries on)
    }
    this.damageCooldown = ENEMY_DAMAGE_COOLDOWN;
    this.recoverTimer = ENEMY_HIT_PAUSE_FRAMES;
    return true;
  }

  // Returns whether this enemy overlaps a projectile.
  isTouchingProjectile(projectile) {
    return this.hitPart(projectile.getBounds()) !== null
      && overlapsInHeight(this, projectile);
  }

  canDeflect(projectile) {
    return Boolean(this.type.deflects) && this.stunTimer === 0 && !this.statuses.isStunned();
  }

  deflect(projectile) {
    if (this.state !== "swing") {
      this.facingBeforeSwing = this.facingDir;
    }
    this.faceDirection(-projectile.vel.x, -projectile.vel.y);
    this.state = "swing";
    this.stateTimer = this.type.swingFrames;
    projectile.vel.mult(-1);
    projectile.reflected = true;
    projectile.damage = 1;
    projectile.homing = 0;
    projectile.returns = false;
    projectile.range = 0;
  }

  damageFromProjectile(projectile) {
    if (projectile.reflected) {
      return false;
    }
    if (this.isDead() || (this.isDowned() && !projectile.finishes) || this.isSpawning() || !projectile.alive || projectile.fallingIntoPit) {
      return false; // a downed enemy lets shots fly over it
    }
    if (projectile.hitEnemies.includes(this) || !this.isTouchingProjectile(projectile)) {
      return false;
    }
    if (this.canDeflect(projectile)) {
      this.deflect(projectile);
      return false;
    }
    const statusElement = projectile.statusElement === undefined
      ? projectile.element
      : projectile.statusElement;
    const hurt = this.takeDamage(projectile.damage, projectile.vel, projectile.element,
      { duration: projectile.statusBonus, statusElement, part: this.hitPart(projectile.getBounds()),
        finisher: projectile.finishes === true,
        at: rectMiddle({ x: projectile.pos.x, y: projectile.pos.y, w: projectile.length, h: projectile.width }) });
    if (hurt && projectile.pierce > 0) {
      projectile.pierce--; // passes through, and will not hurt this enemy again
      projectile.hitEnemies.push(this);
    } else {
      projectile.alive = false;
    }
    return true;
  }

  // The player walks into the enemy with the sword out. If it overlaps the ram area ({ x, y, w, h })
  // it is hurt and shoved along dir, once per cooldown frames. Returns whether it was touched,
  // even when a shield blocked the damage, so the player can be shoved back either way.
  damageFromRam(hitbox, amount, dir, element, cooldown, duration = 1, statusElement = element,
    attacker = null) {
    const part = this.hitPart(hitbox);
    if (this.isDead() || this.isSpawning() || this.ramCooldown > 0 || part === null
        || (attacker && !overlapsInHeight(this, attacker))) {
      return false;
    }
    this.takeDamage(amount, dir, element, { duration, statusElement, part, at: rectMiddle(hitbox), melee: true });
    this.ramCooldown = cooldown;
    return true;
  }

  // Hurts the enemy if it overlaps a sword's hitbox ({ x, y, w, h }). dir is the way the swing
  // goes, which shoves the enemy. Returns whether it was touched, so the caller can count one hit
  // per swing.
  damageFromSlash(hitbox, amount, dir, element = null, options = {}) {
    const part = this.hitPart(hitbox);
    if (this.isDead() || this.isSpawning() || part === null
        || (options.attacker && !overlapsInHeight(this, options.attacker))) {
      return false;
    }
    this.takeDamage(amount, dir, element, { ...options, part, at: rectMiddle(hitbox), melee: true });
    return true;
  }
}

function rectMiddle(rect) {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

// Drops dead enemies from the room and returns them, so loot or a boss exit can react once.
function removeDeadEnemies(room) {
  const dead = room.enemies.filter((enemy) => enemy.isDead());
  if (dead.length === 0) {
    return dead; // the usual frame: nothing to drop, so no new array
  }
  for (const enemy of dead) if (enemy.onRemoved) enemy.onRemoved();
  room.enemies = room.enemies.filter((enemy) => !enemy.isDead());
  return dead;
}

// Returns only the bosses from a list of dead enemies, like the one removeDeadEnemies returns.
function findDeadBosses(deadEnemies) {
  return deadEnemies.filter((enemy) => enemy.type.boss);
}
