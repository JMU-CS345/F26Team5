// Player model: the body of whichever party member is out. Position, movement and the attack in
// progress live here; health, weapon, stats and aura come from party.active() (party-manager.js).
// No p5 drawing calls, so Jasmine can test it without a canvas.

const PLAYER_LENGTH = 16;
const PLAYER_WIDTH = 16;
const DEATH_FRAMES = 48; // death animation length (0.8 s at 60 fps)
const PLAYER_KNOCKBACK_SPEED = 3.5; // pixels per frame at the start of a shove
const PLAYER_KNOCKBACK_FRAMES = 8; // the player cannot steer for this long after a hit
const PLAYER_KNOCKBACK_DECAY = 0.8; // the shove keeps this much of its speed each frame
const PLAYER_FALL_FRAMES = 40; // how long the fall into a pit lasts before the respawn
const PIT_FALL_DAMAGE = 1; // health lost by falling into a pit
const PLAYER_IFRAMES = 45; // no more hits for this long after one lands
const MIN_HIT_DAMAGE = 0.5; // armor never takes a hit below this
const ARMOR_SCALE = 15; // a hit is multiplied by ARMOR_SCALE / (ARMOR_SCALE + DEF)
const MELEE_BUFFER_FRAMES = 8; // a swing pressed this close to the end of one is remembered
const COMBO_WINDOW_FRAMES = 8; // how soon after a swing the next one still counts toward the combo
const COMBO_STEPS = 3;
const FINISHER_KNOCKBACK = 2; // the last swing of a combo shoves this many times as hard
const BURN_BALL_IFRAMES = 10; // no hits land for this long after a Burn Ball charge starts

class Player {
  // appearance is the look from the customization screen (see appearance.js). Cosmetic only.
  constructor(x, y, modelName = "Tall", appearance = DEFAULT_APPEARANCE, profile = new Profile(),
    party = new PartyManager(profile)) {
    this.pos = new p5.Vector(x, y);
    this.party = party;
    this.lastReaction = null; // a reaction on the player that the run has not shown yet
    this.lastDowned = null; // a member who has just fallen, for the run to say so
    this.modelName = modelName;
    this.appearance = makeAppearance(appearance);
    this.length = PLAYER_LENGTH;
    this.width = PLAYER_WIDTH;
    this.blockedByNpcs = true; // the player cannot walk through townsfolk, see moveWithCollision
    this.profile = profile; // what carries over between runs: experience and levels (profile.js)
    this.inventory = new PlayerInventory(PLAYER_BAG_SIZE);
    this.attackWeapon = party.active().weapon; // the weapon the attack in progress was started with
    this.deathFrames = 0; // frames spent dead
    this.fireCooldown = 0; // frames until the player can fire again
    this.vel = new p5.Vector(0, 0); // pixels moved by the last walk step, for enemies that lead shots
    this.knockback = new p5.Vector(0, 0); // pixels per frame, shrinks as the shove fades
    this.knockbackTimer = 0; // frames of shove left
    this.fallFrames = 0; // frames spent falling into a pit, 0 when not falling
    this.z = 0; // pixels above the ground while jumping (see height.js)
    this.vz = 0; // upward speed of the jump, in pixels per frame
    this.airFrames = 0; // frames since the jump began, for the jumping animation
    this.hypnoTimer = 0; // frames of reversed controls left

    // Animation state. The view reads these to pick a sprite frame.
    this.facing = "down"; // "down", "up", "left" or "right"
    this.walkFrames = 0; // frames spent walking, 0 when standing still
    this.holding = false; // a fire key is held
    this.chargeFrames = 0; // frames of charge built up (only once the key has been held a while), 0 when not charging
    this.holdFrames = 0; // frames the fire key has been held since the shot it started
    this.shotLatch = false; // true once this key press has shot, until the key is let go
    this.chargeDir = null; // the way the player was last aiming while charging
    this.slashFrames = 0; // which frame of a sword swing it is (1 and up), 0 when not swinging
    this.slashBox = null; // this swing's Hitbox, made when it first reaches out (see hitbox.js)
    this.comboStep = 0; // which swing of the combo this one is, 1 to 3
    this.comboTimer = 0; // frames left to chain the next swing onto it
    this.swingBuffer = 0; // frames a swing pressed during a swing is still remembered
    this.swingDir = null; // and the way it was aimed
    this.stunFrames = 0;
    this.stunSource = null;
    this.invulnFrames = 0; // frames left in which hits do nothing
    this.shrineBuff = null; // { kind, frames } while a shrine's boost lasts (dungeon-hazards.js)
    this.dashFrames = 0; // frames left of the Burn Ball charge (the fire sword's dash)
    this.dashVel = new p5.Vector(0, 0); // pixels per frame while charging or dodging
    this.dodgeFrames = 0; // frames left in which a dodge keeps every hit off
    this.dodgeCooldown = 0; // frames until the player can dodge again
    this.potionCooldown = 0; // frames until anyone in the party can drink again
    this.burnBallAttack = false;
    this.burnBallDashDuration = 0;
    this.burnBallCooldown = 0;
    this.slashKind = "slash"; // which attack slashFrames is counting
    this.spinStart = "down"; // the way the player faced when a spin began
    this.swordCharge = 0; // frames the attack key has been held after a swing, charging the spin
    this.swordLatch = false; // true once this key press has swung the sword, until it is let go
  }

  // The party member who is out, and their element.
  get active() {
    return this.party.active();
  }

  get element() {
    return this.active.element;
  }

  get aura() {
    return this.active.aura;
  }

  get partyBuffs() {
    return this.party.buffs;
  }

  // The weapon in hand, as a sword (or other melee weapon) or as a staff: one of these is null.
  getMeleeWeapon() {
    return this.active.weaponType === "melee" ? this.active.weapon : null;
  }

  getRangedWeapon() {
    return this.active.weaponType === "staff" ? this.active.weapon : null;
  }

  isMeleeActive() {
    return this.getMeleeWeapon() !== null;
  }

  getActiveWeapon() {
    return this.active.weapon;
  }

  // Brings out the party member at index, where this one stands and moving as they were.
  // Returns false while dead, falling, held or during the swap cooldown.
  swapCharacter(index) {
    if (this.isDead() || this.isFalling() || this.isStunned() || !this.party.swapTo(index)) {
      return false;
    }
    this.resetAttack();
    return true;
  }

  // Forgets the swing, shot or charge in progress: it belonged to another weapon.
  resetAttack() {
    this.slashFrames = 0;
    this.slashBox = null;
    this.comboStep = 0;
    this.comboTimer = 0;
    this.swingBuffer = 0;
    this.swordCharge = 0;
    this.swordLatch = false;
    this.shotLatch = false;
    this.holding = false;
    this.cancelCharge();
    this.fireCooldown = 0;
    this.burnBallCooldown = 0;
    this.burnBallAttack = false;
    this.dashFrames = 0;
    this.attackWeapon = this.active.weapon;
  }

  // The weapon can change under an attack, on the inventory screen.
  syncWeapon() {
    if (this.attackWeapon !== this.active.weapon) {
      this.resetAttack();
    }
  }

  // When the member who is out has fallen, the next one steps in.
  leaveDownedMember() {
    const fallen = this.party.leaveDowned();
    if (fallen === null) {
      return;
    }
    this.lastDowned = fallen;
    this.stunFrames = 0;
    this.stunSource = null;
    this.invulnFrames = Math.max(this.invulnFrames, PLAYER_IFRAMES);
    this.resetAttack();
  }

  isCharging() {
    return this.chargeFrames > 0 || this.swordCharge > 0;
  }

  // How charged the shot or melee special is, from 0 to 1.
  getChargeRatio() {
    if (this.swordCharge > 0 && this.getMeleeWeapon() !== null) {
      const sword = this.getMeleeWeapon();
      const chargeFrames = sword.chargeAttack
        ? sword.chargeAttack.chargeFrames
        : sword.spin === null ? 0 : sword.spin.chargeFrames;
      if (chargeFrames === 0) {
        return 0;
      }
      return Math.min(1, this.swordCharge / chargeFrames);
    }
    const weapon = this.getRangedWeapon();
    if (weapon === null || weapon.charge === null || this.chargeFrames === 0) {
      return 0;
    }
    return Math.min(1, this.chargeFrames / weapon.charge.frames);
  }

  // The unit vector of the way the player faces.
  facingVector() {
    const vectors = { down: [0, 1], up: [0, -1], right: [1, 0], left: [-1, 0] };
    const v = vectors[this.facing];
    return new p5.Vector(v[0], v[1]);
  }

  isSlashing() {
    return this.slashFrames > 0;
  }

  // Starts a sword swing the way the player faces. Returns false (and does nothing) when there is
  // no sword, or the player is already swinging, dead, falling or in the air.
  startSlash() {
    const sword = this.getMeleeWeapon();
    if (sword === null || sword.swing === null || this.isSlashing()
        || this.isDead() || this.isFalling() || this.isAirborne()) {
      return false;
    }
    this.slashFrames = 1;
    this.slashKind = "slash";
    this.slashBox = null;
    if (this.comboTimer > 0) {
      this.comboStep = (this.comboStep % COMBO_STEPS) + 1;
    } else {
      this.comboStep = 1;
    }
    this.comboTimer = 0;
    return true;
  }

  // Starts a spin attack from the way the player faces now. Returns false when there is no sword
  // that can spin, or the player is already swinging, dead, falling or in the air.
  startSpin() {
    const sword = this.getMeleeWeapon();
    if (sword === null || sword.spin === null || this.isSlashing()
        || this.isDead() || this.isFalling() || this.isAirborne()) {
      return false;
    }
    this.slashFrames = 1;
    this.slashKind = "spin";
    this.spinStart = this.facing;
    this.facing = this.getSpinFacing(); // the very first frame already faces the next way round
    this.slashBox = null;
    this.comboStep = 0; // a spin is not part of the combo
    this.comboTimer = 0;
    return true;
  }

  startIceStab() {
    const sword = this.getMeleeWeapon();
    if (sword === null || sword.chargeAttack === null || sword.chargeAttack.kind !== "iceStab"
        || this.isSlashing() || this.isDead() || this.isFalling() || this.isAirborne()) {
      return false;
    }
    this.slashFrames = 1;
    this.slashKind = "iceStab";
    this.slashBox = null;
    this.comboStep = 0;
    this.comboTimer = 0;
    return true;
  }

  startBurnBallDash() {
    const sword = this.getMeleeWeapon();
    if (sword === null || sword.chargeAttack === null || sword.chargeAttack.kind !== "fireDash"
        || this.chargeDir === null || this.isDead() || this.isFalling() || this.isAirborne()
        || this.burnBallCooldown > 0) {
      return false;
    }
    const attack = sword.chargeAttack;
    const chargeRatio = Math.min(1, this.swordCharge / attack.chargeFrames);
    this.burnBallDashDuration = Math.round(
      attack.minDashFrames + (attack.maxDashFrames - attack.minDashFrames) * chargeRatio
    );
    this.dashVel = this.chargeDir.copy().setMag(attack.speed);
    this.dashFrames = this.burnBallDashDuration;
    this.burnBallCooldown = attack.cooldown;
    this.invulnFrames = Math.max(this.invulnFrames, BURN_BALL_IFRAMES);
    this.burnBallAttack = true;
    this.slashFrames = 0;
    this.swingBuffer = 0;
    this.comboTimer = 0;
    this.swordCharge = 0;
    this.swordLatch = false;
    this.cancelCharge();
    return true;
  }

  isSpinning() {
    return this.isSlashing() && this.slashKind === "spin";
  }

  // The way the player faces on a frame of a spin. It turns counterclockwise (see SPIN_ORDER) a
  // quarter turn every framesPerDirection frames and starts with the next way round from where
  // the spin began, not the way it was already facing. Facing right, it goes up, left, down, then
  // right again at the end. For the recover it is back where it began.
  getSpinFacing() {
    const spin = this.getMeleeWeapon().spin;
    const turns = Math.floor((this.slashFrames - 1) / spin.framesPerDirection);
    if (turns > 3) {
      return this.spinStart;
    }
    return SPIN_ORDER[(SPIN_ORDER.indexOf(this.spinStart) + 1 + turns) % 4];
  }

  // "windup" (the turn), "active" (the sword can hurt), "recover", or null when not swinging.
  getSlashPhase() {
    const sword = this.getMeleeWeapon();
    if (!this.isSlashing() || sword === null) {
      return null;
    }
    if (this.slashKind === "spin") {
      return this.slashFrames <= sword.spin.framesPerDirection * 4 ? "spin" : "recover";
    }
    if (this.slashKind === "iceStab") {
      return this.slashFrames <= sword.chargeAttack.activeFrames ? "iceStab" : "recover";
    }
    const swing = sword.swing;
    if (this.slashFrames <= swing.windup) {
      return "windup";
    }
    if (this.slashFrames <= swing.windup + swing.reaches.length) {
      return "active";
    }
    return "recover";
  }

  // The area the sword hurts right now in front of the player, or null outside the active part
  // of a swing and the turning part of a spin.
  getSlashHitbox() {
    const phase = this.getSlashPhase();
    if (phase !== "active" && phase !== "spin" && phase !== "iceStab") {
      return null;
    }
    const sword = this.getMeleeWeapon();
    if (phase === "iceStab") {
      const attack = sword.chargeAttack;
      const c = this.getCenter();
      const half = attack.thickness / 2;
      switch (this.facing) {
        case "right": return { x: this.pos.x + this.length, y: c.y - half, w: attack.reach, h: attack.thickness };
        case "left": return { x: this.pos.x - attack.reach, y: c.y - half, w: attack.reach, h: attack.thickness };
        case "up": return { x: c.x - half, y: this.pos.y - attack.reach, w: attack.thickness, h: attack.reach };
        default: return { x: c.x - half, y: this.pos.y + this.width, w: attack.thickness, h: attack.reach };
      }
    }
    const swing = phase === "spin" ? sword.spin : sword.swing;
    const frame = phase === "spin"
      ? (this.slashFrames - 1) % swing.framesPerDirection
      : this.slashFrames - swing.windup - 1;
    const reach = swing.reaches[frame];
    const c = this.getCenter();
    const half = swing.thickness / 2;
    switch (this.facing) {
      case "right": return { x: this.pos.x + this.length, y: c.y - half, w: reach, h: swing.thickness };
      case "left": return { x: this.pos.x - reach, y: c.y - half, w: reach, h: swing.thickness };
      case "up": return { x: c.x - half, y: this.pos.y - reach, w: swing.thickness, h: reach };
      default: return { x: c.x - half, y: this.pos.y + this.width, w: swing.thickness, h: reach };
    }
  }

  // Damage of a sword hit, always Physical. A spin hits harder.
  getSlashDamage() {
    const sword = this.getMeleeWeapon();
    if (sword === null) {
      return 0;
    }
    const damage = this.getWeaponDamage(sword);
    if (this.isSpinning()) {
      return damage * sword.spin.damageMultiplier;
    }
    return this.slashKind === "iceStab" ? damage * sword.chargeAttack.damageMultiplier : damage;
  }

  // How hard this swing shoves, as a multiple of a normal shove.
  getSlashKnockback() {
    if (!this.isSpinning() && this.comboStep === COMBO_STEPS) {
      return FINISHER_KNOCKBACK;
    }
    return 1;
  }

  isStunned() { return this.stunFrames > 0; }
  applyStun(frames, source) {
    if (this.isDead() || this.isFalling()) return false;
    this.stunFrames = Math.max(this.stunFrames, frames);
    this.stunSource = source;
    this.invulnFrames = Math.max(this.invulnFrames, frames + 15);
    this.knockbackTimer = this.dashFrames = this.slashFrames = this.swingBuffer = this.swordCharge = 0;
    this.burnBallAttack = false;
    this.slashBox = null;
    this.cancelCharge();
    this.holding = false;
    this.vel.set(0, 0);
    return true;
  }
  clearStun(source) {
    if (source !== undefined && source !== this.stunSource) return;
    this.stunFrames = 0;
    this.stunSource = null;
  }

  isDashing() {
    return this.dashFrames > 0;
  }

  isDodging() {
    return this.dodgeFrames > 0;
  }

  // A quick move toward dir (the way the player faces when dir is zero) that no hit can touch. It
  // breaks off a swing or a charge. Returns false while it is cooling down, while already dashing,
  // or while the player is stunned, shoved, in the air, dead or falling.
  dodge(dir) {
    if (this.dodgeCooldown > 0 || this.isDashing() || this.isStunned() || this.isDead()
        || this.isFalling() || this.isAirborne() || this.isKnockedBack()) {
      return false;
    }
    if (this.isSpinning()) {
      this.facing = this.spinStart;
    }
    const { speed, frames, iframes, cooldown } = BALANCE.dodge;
    if (dir.magSq() > 0) {
      // hypnosis reverses this key as it does the walk keys
      const way = this.isHypnotized() ? dir.copy().mult(-1) : dir.copy();
      this.faceToward(way);
      this.dashVel = way.setMag(speed);
    } else {
      this.dashVel = this.facingVector().mult(speed);
    }
    this.dashFrames = frames;
    this.dodgeFrames = iframes;
    this.dodgeCooldown = cooldown;
    this.invulnFrames = Math.max(this.invulnFrames, iframes);
    this.burnBallAttack = false;
    this.slashFrames = 0;
    this.swingBuffer = 0;
    this.comboTimer = 0;
    this.swordCharge = 0;
    this.cancelCharge();
    return true;
  }

  // Sets facing from a direction vector. On an exact diagonal, faces up/down.
  faceToward(dir) {
    if (Math.abs(dir.x) > Math.abs(dir.y)) {
      this.facing = dir.x > 0 ? "right" : "left";
    } else {
      this.facing = dir.y > 0 ? "down" : "up";
    }
  }

  // The weapon is raised while a fire key is held and for the cooldown after a shot.
  isArmUp() {
    return !this.isAirborne() && (this.holding || this.fireCooldown > 0);
  }

  // Attacks toward dir with the weapon in hand. A melee weapon turns the player and starts a
  // swing, and returns null. A staff shoots a normal shot as soon as the key is pressed,
  // and only once per press, so there is no rapid fire. One with a charge also builds up if the key
  // is then held on, and shoots a second, charged shot when the key is let go with a full charge.
  // A weapon with a count above 1 returns an array of shots instead of one.
  // melee is true while the melee key is held. It attacks toward dir, or the way the player faces
  // when dir is zero, with a sword or a staff alike.
  fire(dir, melee = false) {
    this.syncWeapon();
    const sword = this.getMeleeWeapon();
    if (sword === null && melee && dir.magSq() === 0) {
      dir = this.facingVector();
    }
    const aiming = dir.magSq() > 0;
    const latched = this.shotLatch; // did this key press already shoot?
    if (!aiming) {
      this.shotLatch = false;
    }
    if (this.isStunned() || this.isDead() || this.isFalling() || this.isDashing()) {
      this.holding = false;
      this.cancelCharge();
      this.swordCharge = 0;
      return null; // can't attack, so don't turn either
    }
    if (this.isAirborne()) {
      // A held attack key through a jump does not trigger on landing; release and press again.
      this.holding = false;
      this.cancelCharge();
      this.swordCharge = 0;
      this.shotLatch = aiming;
      this.swordLatch = aiming;
      return null;
    }
    if (sword !== null) {
      this.cancelCharge();
      const swordHeld = melee || aiming;
      this.useSword(aiming ? dir : this.facingVector(), swordHeld);
      // The sword stays out, and the player cannot turn, from the swing until the key is let go. The
      // run moves the player before it reads the attack key, so this has to be true on the very
      // frame the swing ends, before the charge has started.
      this.holding = swordHeld && (this.swordLatch || this.swordCharge > 0);
      return null;
    }
    this.swordCharge = 0;
    this.holding = aiming;
    if (this.isSlashing()) {
      this.cancelCharge();
      return null;
    }
    const weapon = this.getRangedWeapon();
    if (weapon.charge !== null) {
      return this.chargeShot(dir, weapon, latched);
    }
    if (!aiming || this.fireCooldown > 0) {
      return null; // can't shoot yet, so don't turn either
    }
    this.faceToward(dir);
    this.fireCooldown = weapon.cooldown;
    return this.makeShots(dir, weapon);
  }

  // One frame of the attack key with a melee weapon out. Pressing starts a swing or special move;
  // some weapons charge after a swing, and weapons marked repeatWhileHeld start another swing.
  useSword(dir, aiming) {
    const sword = this.getMeleeWeapon();
    const chargeAttack = sword === null ? null : sword.chargeAttack;
    if (aiming) {
      if (!this.swordLatch) {
        if (this.isSlashing()) {
          this.swingBuffer = MELEE_BUFFER_FRAMES;
          this.swingDir = dir.copy();
          return;
        }
        this.faceToward(dir);
        if (chargeAttack !== null && chargeAttack.kind === "fireDash") {
          if (this.burnBallCooldown === 0) {
            this.chargeDir = dir.copy();
            this.swordCharge = 1;
            this.swordLatch = true;
            this.swingBuffer = 0;
          }
        } else if (this.startSlash()) {
          this.swordLatch = true;
          this.swingBuffer = 0;
        }
      } else if (!this.isSlashing() && chargeAttack !== null && chargeAttack.kind === "fireDash"
          && this.burnBallCooldown === 0) {
        this.swordCharge = Math.min(this.swordCharge + 1, chargeAttack.chargeFrames);
      } else if (!this.isSlashing() && (sword.spin !== null || chargeAttack !== null)) {
        // The player cannot turn while the spin charges: it starts from the way the swing went.
        const chargeFrames = chargeAttack === null ? sword.spin.chargeFrames : chargeAttack.chargeFrames;
        this.swordCharge = Math.min(this.swordCharge + 1, chargeFrames);
      } else if (!this.isSlashing() && sword.repeatWhileHeld) {
        this.startSlash();
      }
      return;
    }
    if (chargeAttack !== null && chargeAttack.kind === "fireDash" && this.swordCharge > 0) {
      this.startBurnBallDash();
    } else if (chargeAttack !== null && chargeAttack.kind === "iceStab"
        && this.swordCharge >= chargeAttack.chargeFrames) {
      this.startIceStab();
    } else if (sword !== null && sword.spin !== null && this.swordCharge >= sword.spin.chargeFrames) {
      this.startSpin();
    }
    this.swordCharge = 0;
    this.swordLatch = false;
    if (this.swingBuffer > 0) {
      if (this.isSlashing()) {
        this.swingBuffer--;
      } else {
        this.swingBuffer = 0;
        this.faceToward(this.swingDir);
        this.startSlash();
      }
    }
  }

  // One frame of a charge weapon. Pressing the key shoots a normal shot at once (once the cooldown
  // allows: a press during the cooldown waits for it). Holding the key on after that builds the
  // charge, but only after holding for charge.delay frames, so a tap never shows a bar. Letting go
  // with a full charge shoots the charged shot, with the weapon's effect. Letting go early shoots
  // nothing more.
  chargeShot(dir, weapon, latched) {
    const charge = weapon.charge;
    if (dir.magSq() > 0) {
      if (!latched) {
        if (this.fireCooldown === 0) {
          this.faceToward(dir);
          this.chargeDir = dir.copy(); // the charged shot goes this way, whatever is pressed later
          this.shotLatch = true;
          this.fireCooldown = weapon.cooldown;
          return this.makeShots(dir, weapon);
        }
        return null;
      }
      // Held on after the shot: the player cannot turn now, and the charge keeps the shot's way.
      this.holdFrames++;
      if (this.holdFrames > charge.delay) {
        this.chargeFrames = Math.min(this.chargeFrames + 1, charge.frames);
      }
      return null;
    }
    let shot = null;
    if (latched && this.chargeFrames >= charge.frames && this.fireCooldown === 0) {
      shot = this.makeShots(this.chargeDir, weapon);
      for (const one of [].concat(shot)) {
        applyChargeEffect(one, charge.effect);
      }
      this.fireCooldown = weapon.cooldown;
    }
    this.cancelCharge();
    return shot;
  }

  // Throws away the charge built up so far.
  cancelCharge() {
    this.chargeFrames = 0;
    this.holdFrames = 0;
  }

  // The shots of one press: a single shot, or an array of them fanned evenly across the weapon's
  // spread (radians, the whole fan) when its count is above 1. A weapon's onFire hook may then
  // change the shots or add more.
  makeShots(dir, weapon) {
    const shots = [];
    if (weapon.count <= 1) {
      shots.push(this.makeShot(dir, weapon));
    } else {
      for (let i = 0; i < weapon.count; i++) {
        const turn = weapon.spread * (i / (weapon.count - 1) - 0.5);
        const angle = Math.atan2(dir.y, dir.x) + turn;
        shots.push(this.makeShot(new p5.Vector(Math.cos(angle), Math.sin(angle)), weapon));
      }
    }
    if (weapon.onFire) {
      weapon.onFire(shots, this, dir, weapon);
    }
    if (shots.length === 1) {
      return shots[0];
    }
    return shots;
  }

  // A new shot from the player toward dir. The staff decides its damage and speed; its element
  // (and so its picture) is the character's.
  makeShot(dir, weapon) {
    const shot = new Projectile(
      this.pos.x + this.length / 2,
      this.pos.y + this.width / 2,
      dir,
      this.getWeaponDamage(weapon),
      weapon.projectileSpeed
    );
    shot.element = this.element;
    shot.art = RANGED_LOOKS[this.element].art;
    shot.range = weapon.range;
    shot.pierce = weapon.pierce;
    shot.lifeSteal = weapon.lifeSteal || 0;
    return shot;
  }

  // The stats of the member who is out.
  get stats() {
    return this.active.stats;
  }

  get speed() {
    return this.stats.speed * this.shrineFactor("speed");
  }

  // How much a shrine's boost multiplies a stat ("damage" or "speed") by: 1 without one.
  shrineFactor(stat) {
    if (this.shrineBuff === null) {
      return 1;
    }
    return SHRINES[this.shrineBuff.kind][stat];
  }

  get maxHealth() {
    return this.active.maxHealth;
  }

  get health() {
    return this.active.health;
  }

  set health(value) {
    this.active.health = value;
  }

  // Damage of an attack of an element (null is Physical) by a party member: their attack, the set's
  // Ancestral Echo, a shrine's boost and, for Physical, Superconduct's buff.
  getDamage(baseDamage, element, member = this.active) {
    let damage = scaleDamage(baseDamage, member.stats.atk) * member.getDamageMultiplier()
      * this.shrineFactor("damage");
    if (!element) {
      damage *= this.partyBuffs.getPhysicalMultiplier();
    }
    return damage;
  }

  // What one hit of a weapon does in a member's hands. Melee hits are always Physical; a staff's
  // shots carry its holder's element.
  getWeaponDamage(weapon, member = this.active) {
    if (weapon instanceof ProjectileWeapon) {
      return this.getDamage(weapon.damage * STAFF_POWER, member.element, member);
    }
    return this.getDamage(weapon.damage, null, member);
  }

  getDefense() {
    return this.stats.def;
  }

  // Gives back health, up to the maximum. The dead stay dead.
  heal(amount) {
    this.active.heal(amount);
  }

  isDead() {
    return this.health <= 0;
  }

  // Enemies and hazards should call this instead of changing health directly.
  // fromDir is the direction the hit travels. Leave it out for damage with no shove.
  // Armor lowers the damage, and after a hit the player cannot be hit again for a short while.
  // options.element is the element of an elemental hit, which leaves an aura or sets off a reaction.
  takeDamage(amount, fromDir, options = {}) {
    if (amount <= 0 || this.invulnFrames > 0 || this.isDead()) {
      return;
    }
    const reaction = this.aura.apply(options.element);
    let knockback = 1;
    if (reaction.reaction !== null) {
      amount *= reaction.multiplier;
      if (reaction.aoe !== null) {
        amount += reaction.aoe.playerDamage;
        knockback = reaction.aoe.knockback;
      }
      this.lastReaction = reaction; // the run shows it
    }
    const bypassArmor = options.bypassArmor === true;
    const reduced = bypassArmor
      ? amount
      : amount * ARMOR_SCALE / (ARMOR_SCALE + this.getDefense());
    const through = this.partyBuffs.absorb(reduced); // Crystallize's shield
    const left = this.health - (through <= 0 ? 0 : Math.max(MIN_HIT_DAMAGE, through));
    this.health = Math.max(0, Math.round(left * 100) / 100); // two decimals, so no stray slivers
    this.invulnFrames = PLAYER_IFRAMES;
    this.cancelCharge(); // a hit breaks the charge
    this.swordCharge = 0;
    this.leaveDownedMember();
    this.shove(fromDir, knockback);
  }

  // An already-landed grab can apply scheduled damage during its own stun.
  // Only the stun owner may do this; do not bypass ordinary hit i-frames or shove.
  takeHeldDamage(amount, source) {
    if (amount <= 0 || !source || this.stunSource !== source || !this.isStunned()
        || this.isDead() || this.isFalling()) return false;
    const before = this.health;
    // DEF comes off each tick whole, so a grab wears a member down and does not finish them at once.
    this.health = Math.max(0, this.health - Math.max(MIN_HIT_DAMAGE, amount - this.getDefense()));
    const hurt = this.health < before;
    this.leaveDownedMember();
    return hurt;
  }

  // Pushes the player along fromDir (any length) with no damage, and takes the steering away until
  // the shove fades. Nothing happens for a zero direction or a dead player.
  shove(fromDir, strength = 1) {
    if (fromDir && fromDir.magSq() > 0 && !this.isDead()) {
      this.knockback = fromDir.copy().setMag(PLAYER_KNOCKBACK_SPEED * strength);
      this.knockbackTimer = PLAYER_KNOCKBACK_FRAMES;
    }
  }

  // True while a melee weapon is held out in front: from the first active frame of a swing or
  // special move to its end, and while a charge builds. Not during the turn before a swing.
  isSwordOutstretched() {
    const phase = this.getSlashPhase();
    return this.getMeleeWeapon() !== null && (
      phase === "active" || phase === "spin" || phase === "iceStab"
        || phase === "recover" || this.swordCharge > 0
    );
  }

  // The area in front of an outstretched melee weapon, or null when it cannot ram or is not in use.
  getRamHitbox() {
    const sword = this.getMeleeWeapon();
    if (sword === null || sword.ram === null || this.isDead() || this.isFalling()) {
      return null;
    }
    const fireDash = this.burnBallAttack && this.dashFrames > 0;
    if (!fireDash && (!this.isSwordOutstretched() || this.vel.magSq() === 0)) {
      return null;
    }
    const { reach, thickness } = fireDash ? sword.chargeAttack : sword.ram;
    const c = this.getCenter();
    const half = thickness / 2;
    switch (this.facing) {
      case "right": return { x: this.pos.x + this.length, y: c.y - half, w: reach, h: thickness };
      case "left": return { x: this.pos.x - reach, y: c.y - half, w: reach, h: thickness };
      case "up": return { x: c.x - half, y: this.pos.y - reach, w: thickness, h: reach };
      default: return { x: c.x - half, y: this.pos.y + this.width, w: thickness, h: reach };
    }
  }

  // Damage of ramming an enemy with the outstretched melee weapon.
  getRamDamage() {
    const sword = this.getMeleeWeapon();
    if (sword === null || sword.ram === null) {
      return 0;
    }
    return this.getWeaponDamage(sword) * sword.ram.damageMultiplier;
  }

  isKnockedBack() {
    return this.knockbackTimer > 0;
  }

  isFalling() {
    return this.fallFrames > 0;
  }

  // True from the moment a jump starts until the player lands.
  isAirborne() {
    return this.z > 0 || this.vz > 0;
  }

  // Experience points not spent yet. They live in the profile, so they carry over to the next run.
  get xp() {
    return this.profile.xp;
  }

  // Adds experience points, a whole number of them. Returns the new total.
  gainXp(amount) {
    return this.profile.gainXp(amount);
  }

  hypnotize(frames) {
    this.hypnoTimer = Math.max(this.hypnoTimer, frames);
  }

  isHypnotized() {
    return this.hypnoTimer > 0;
  }

  // How tall the player is, from their feet up: 32 pixels for the tall model, 16 for the short one.
  get height() {
    return PLAYER_MODEL_HEIGHTS[this.modelName];
  }

  // How far through the jump the player is, from 0 at takeoff to just under 1 at landing. The
  // jumping animation spreads its frames over this.
  getJumpProgress() {
    return Math.min(this.airFrames / JUMP_FRAMES, 0.999);
  }

  // A jump needs the player standing on the ground, free to move: not dead, falling, shoved or
  // in the middle of a sword swing.
  canJump() {
    return !this.isStunned() && !this.isDead() && !this.isFalling() && !this.isKnockedBack()
      && !this.isSlashing() && !this.isAirborne() && !this.isDodging();
  }

  // Starts a jump. Returns false when the player cannot jump right now.
  jump() {
    if (!this.canJump()) {
      return false;
    }
    this.vz = JUMP_VELOCITY;
    return true;
  }

  // Starts falling into a pit. It costs health. While falling the player cannot steer, shoot or be
  // hit. When it is over, hasFinishedFalling() is true and the game calls respawnAt.
  startFall() {
    if (this.isDead() || this.isFalling()) {
      return;
    }
    // A pit is not a hit: neither armor nor the safe time after a hit saves the player from it.
    this.health = Math.max(0, this.health - PIT_FALL_DAMAGE);
    this.cancelCharge();
    this.swordCharge = 0;
    this.swingBuffer = 0;
    this.dashFrames = 0;
    this.dodgeFrames = 0;
    this.burnBallAttack = false;
    this.fallFrames = 1;
    this.z = 0;
    this.vz = 0;
    this.airFrames = 0;
    this.knockbackTimer = 0;
    this.slashFrames = 0;
    this.vel.set(0, 0);
    this.walkFrames = 0;
    this.leaveDownedMember(); // the next one finishes the fall and climbs out
  }

  hasFinishedFalling() {
    return this.fallFrames >= PLAYER_FALL_FRAMES;
  }

  // Puts the player's center at (x, y) and ends the fall.
  respawnAt(x, y) {
    this.pos.set(x - this.length / 2, y - this.width / 2);
    this.fallFrames = 0;
    this.z = 0;
    this.vz = 0;
    this.airFrames = 0;
    this.knockbackTimer = 0;
    this.vel.set(0, 0);
  }

  // Call once per frame. Counts the death animation and the fire cooldown, and slides the
  // player along a shove. Pass the room so the shove stops at walls.
  update(room) {
    this.leaveDownedMember();
    if (this.isDead() || this.isFalling()) this.clearStun();
    if (this.stunFrames > 0 && --this.stunFrames === 0) this.clearStun();
    this.party.update();
    if (this.isDead()) {
      this.deathFrames = Math.min(this.deathFrames + 1, DEATH_FRAMES);
      this.knockbackTimer = 0;
      this.slashFrames = 0;
      this.dashFrames = 0;
    }
    if (this.fireCooldown > 0) {
      this.fireCooldown--;
    }
    if (this.invulnFrames > 0) {
      this.invulnFrames--;
    }
    if (this.shrineBuff !== null) {
      this.shrineBuff.frames--;
      if (this.shrineBuff.frames <= 0) {
        this.shrineBuff = null;
      }
    }
    if (this.burnBallCooldown > 0) {
      this.burnBallCooldown--;
    }
    if (this.dodgeFrames > 0) {
      this.dodgeFrames--;
    }
    if (this.dodgeCooldown > 0) {
      this.dodgeCooldown--;
    }
    if (this.potionCooldown > 0) {
      this.potionCooldown--;
    }
    if (this.dashFrames > 0) {
      if (room) {
        moveWithCollision(this, this.dashVel.x, this.dashVel.y, room);
      }
      this.dashFrames--;
    }
    if (this.dashFrames === 0) {
      this.burnBallAttack = false;
    }
    if (this.slashFrames === 0 && this.comboTimer > 0) {
      this.comboTimer--;
    }
    if (this.slashFrames > 0) {
      const sword = this.getMeleeWeapon();
      let total = 0;
      if (sword !== null) {
        if (this.slashKind === "spin") {
          total = sword.spin.framesPerDirection * 4 + sword.spin.recover;
        } else if (this.slashKind === "iceStab") {
          total = sword.chargeAttack.activeFrames + sword.chargeAttack.recover;
        } else {
          total = sword.swing.windup + sword.swing.reaches.length + sword.swing.recover;
        }
      }
      this.slashFrames = this.slashFrames >= total ? 0 : this.slashFrames + 1;
      if (this.slashFrames === 0 && this.slashKind === "slash") {
        this.comboTimer = COMBO_WINDOW_FRAMES;
      }
      if (this.slashKind === "spin") {
        this.facing = this.slashFrames > 0 ? this.getSpinFacing() : this.spinStart; // turns as it spins
      }
    }
    if (this.isFalling()) {
      this.fallFrames = Math.min(this.fallFrames + 1, PLAYER_FALL_FRAMES);
      this.knockbackTimer = 0;
    }
    if (this.knockbackTimer > 0) {
      if (room) {
        moveWithCollision(this, this.knockback.x, this.knockback.y, room);
      }
      this.knockback.mult(PLAYER_KNOCKBACK_DECAY);
      this.knockbackTimer--;
    }
    if (this.isAirborne()) {
      this.airFrames++;
      if (stepHeight(this)) {
        this.airFrames = 0;
      }
    }
    // Whoever ends up with their middle over a pit falls in, however they got there. Not while
    // jumping: the player falls if they come down on one.
    if (room && typeof room.isPitAt === "function" && !this.isDead() && !this.isFalling() && !this.isAirborne()) {
      const center = this.getCenter();
      if (room.isPitAt(center.x, center.y)) {
        this.startFall();
      }
    }
  }

  // The death screen shows after the animation finishes.
  showDeathScreen() {
    return this.deathFrames >= DEATH_FRAMES;
  }

  // strafe keeps the player facing the same way while walking.
  move(dir, room, strafe = false) {
    this.syncWeapon();
    this.vel.set(0, 0);
    if (this.isStunned() || this.isDead() || this.isFalling() || this.isKnockedBack() || this.isDashing()
        || dir.magSq() === 0) {
      this.walkFrames = 0; // a shove takes the steering away until it fades
      return;
    }
    if (!strafe && !this.isArmUp() && !this.isSlashing()) {
      this.faceToward(dir); // keep the shot or swing direction while the arm is up
    }
    this.walkFrames++;
    const step = dir.copy().setMag(this.speed);
    const startX = this.pos.x;
    const startY = this.pos.y;
    moveWithCollision(this, step.x, step.y, room);
    this.vel.set(this.pos.x - startX, this.pos.y - startY);
  }

  getBounds() {
    return { x: this.pos.x, y: this.pos.y, w: this.length, h: this.width };
  }

  getCenter() {
    return new p5.Vector(this.pos.x + this.length / 2, this.pos.y + this.width / 2);
  }
}
