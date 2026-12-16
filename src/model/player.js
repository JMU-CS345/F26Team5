// Player model. No p5 drawing calls, so Jasmine can test it without a canvas.

const PLAYER_LENGTH = 16;
const PLAYER_WIDTH = 16;
const FIRE_COOLDOWN = 15; // frames between shots
const DEATH_FRAMES = 48; // death animation length (0.8 s at 60 fps)
const PLAYER_KNOCKBACK_SPEED = 3.5; // pixels per frame at the start of a shove
const PLAYER_KNOCKBACK_FRAMES = 8; // the player cannot steer for this long after a hit
const PLAYER_KNOCKBACK_DECAY = 0.8; // the shove keeps this much of its speed each frame
const PLAYER_FALL_FRAMES = 40; // how long the fall into a pit lasts before the respawn
const PIT_FALL_DAMAGE = 1; // health lost by falling into a pit
const PLAYER_IFRAMES = 45; // no more hits for this long after one lands
const MIN_HIT_DAMAGE = 0.5; // armor never takes a hit below this
const ARMOR_SCALE = 10; // a hit is multiplied by ARMOR_SCALE / (ARMOR_SCALE + defense)
const MELEE_BUFFER_FRAMES = 8; // a swing pressed this close to the end of one is remembered
const COMBO_WINDOW_FRAMES = 8; // how soon after a swing the next one still counts toward the combo
const COMBO_STEPS = 3;
const FINISHER_KNOCKBACK = 2; // the last swing of a combo shoves this many times as hard
const DASH_SPEED = 7; // pixels per frame
const DASH_FRAMES = 8;
const DASH_IFRAMES = 10;
const DASH_COOLDOWN = 40; // frames from the start of a dash to the next one
const CLASS_DAMAGE_BONUS = 1.25; // a weapon of the player's own element hits harder
const CLASS_DURATION_BONUS = 1.25; // and its effect lasts longer

class Player {
  // mageClass is "Fire", "Ice" or "Electric". It picks the starting stats (see player-stats.js).
  // appearance is the look from the customization screen (see appearance.js). Cosmetic only.
  constructor(x, y, mageClass = null, modelName = "Tall", appearance = DEFAULT_APPEARANCE, profile = new Profile()) {
    this.pos = new p5.Vector(x, y);
    this.mageClass = mageClass;
    // Both belong to the party once there is one: the aura to each member, the buffs to all.
    this.aura = new ElementalAura();
    this.partyBuffs = new PartyBuffs();
    this.lastReaction = null; // a reaction on the player that the run has not shown yet
    this.modelName = modelName;
    this.appearance = makeAppearance(appearance);
    this.length = PLAYER_LENGTH;
    this.width = PLAYER_WIDTH;
    this.blockedByNpcs = true; // the player cannot walk through townsfolk, see moveWithCollision
    this.profile = profile; // what carries over between runs: experience, levels, skills (profile.js)
    this.baseStats = getStatsForClass(mageClass); // class stats; levels and worn armor add to them
    this.inventory = new PlayerInventory(PLAYER_BAG_SIZE);
    giveStartingWeapons(this.inventory, mageClass);
    giveStartingArmor(this.inventory, mageClass);
    this._health = this.maxHealth; // after the armor, which can raise it
    this.deathFrames = 0; // frames spent dead
    this.fireCooldown = 0; // frames until the player can fire again
    this.vel = new p5.Vector(0, 0); // pixels moved by the last walk step, for enemies that lead shots
    this.knockback = new p5.Vector(0, 0); // pixels per frame, shrinks as the shove fades
    this.knockbackTimer = 0; // frames of shove left
    this.fallFrames = 0; // frames spent falling into a pit, 0 when not falling
    this.z = 0; // pixels above the ground while jumping (see height.js)
    this.vz = 0; // upward speed of the jump, in pixels per frame
    this.airFrames = 0; // frames since the jump began, for the jumping animation
    this.skillCooldowns = {}; // remaining cooldown frames, by skill id
    this.activeSkill = null; // the id of a skill with a duration that is going on now, or null
    this.skillTimer = 0; // frames left of the active skill
    this.skillRoom = null; // the room the active skill began in; it ends if the player leaves it
    this.skillEffectTimer = 0; // frames left of the burst the view draws for a skill just used
    this.skillEffectRadius = 0; // how far that burst reaches, in pixels
    this.basketballProjectile = null; // the basketball skill's projectile, while it is in play
    this.drillPhase = null; // while drilling: "burying", "under" or "surfacing" (the drill in skills.js)
    this.drillFrames = 0; // frames spent in that phase
    this.hypnoTimer = 0; // frames of reversed controls left
    this.moveIntent = new p5.Vector(0, 0); // where the walk keys point right now (the run sets it); a dash goes that way
    this.skillEffectKind = null; // which skill the burst is for: "flash" or "mend" (null when none has been used)

    // Animation state. The view reads these to pick a sprite frame.
    this.facing = "down"; // "down", "up", "left" or "right"
    this.walkFrames = 0; // frames spent walking, 0 when standing still
    this.holding = false; // a fire key is held
    this.chargeFrames = 0; // frames of charge built up (only once the key has been held a while), 0 when not charging
    this.holdFrames = 0; // frames the fire key has been held since the shot it started
    this.shotLatch = false; // true once this key press has shot, until the key is let go
    this.chargeDir = null; // the way the player was last aiming while charging
    this.activeSlot = "projectile"; // the weapon that is out: "projectile" or "melee". Q swaps.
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
    this.dashFrames = 0; // frames of dash left
    this.dashCooldown = 0; // frames until the player can dash again
    this.dashVel = new p5.Vector(0, 0); // pixels per frame while dashing
    this.burnBallAttack = false;
    this.burnBallDashDuration = 0;
    this.burnBallCooldown = 0;
    this.slashKind = "slash"; // which attack slashFrames is counting
    this.spinStart = "down"; // the way the player faced when a spin began
    this.swordCharge = 0; // frames the attack key has been held after a swing, charging the spin
    this.swordLatch = false; // true once this key press has swung the sword, until it is let go
  }

  // The equipped sword (or other melee weapon) and ranged weapon, or null.
  getMeleeWeapon() {
    const slot = this.inventory.equipment.melee;
    return slot === null ? null : slot.item;
  }

  getRangedWeapon() {
    const slot = this.inventory.equipment.projectile;
    return slot === null ? null : slot.item;
  }

  // True when the melee weapon is the one out (and the player actually has one).
  isMeleeActive() {
    return this.activeSlot === "melee" && this.getMeleeWeapon() !== null;
  }

  // The weapon that is out, or null when the player has none.
  getActiveWeapon() {
    return this.isMeleeActive() ? this.getMeleeWeapon() : this.getRangedWeapon();
  }

  // Swaps between the melee weapon and the projectile weapon. Does nothing (and returns false)
  // unless both are equipped, or in the middle of a sword swing, dead or falling.
  switchWeapon() {
    if (this.getMeleeWeapon() === null || this.getRangedWeapon() === null
        || this.isSlashing() || this.isDead() || this.isFalling()) {
      return false;
    }
    this.activeSlot = this.isMeleeActive() ? "projectile" : "melee";
    this.holding = false;
    this.cancelCharge();
    this.swordCharge = 0;
    this.swingBuffer = 0;
    return true;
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
        || this.isDead() || this.isFalling() || this.isAirborne() || this.isDrilling()) {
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
        || this.isDead() || this.isFalling() || this.isAirborne() || this.isDrilling()) {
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
        || this.isSlashing() || this.isDead() || this.isFalling() || this.isAirborne()
        || this.isDrilling()) {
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
        || this.isDrilling() || this.burnBallCooldown > 0) {
      return false;
    }
    const attack = sword.chargeAttack;
    const chargeRatio = Math.min(1, this.swordCharge / attack.chargeFrames);
    this.burnBallDashDuration = Math.round(
      attack.minDashFrames + (attack.maxDashFrames - attack.minDashFrames) * chargeRatio
    );
    this.dashVel = this.chargeDir.copy().setMag(attack.speed);
    this.dashFrames = this.burnBallDashDuration;
    this.dashCooldown = DASH_COOLDOWN;
    this.burnBallCooldown = attack.cooldown;
    this.invulnFrames = Math.max(this.invulnFrames, DASH_IFRAMES);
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

  // Damage of a sword hit, scaled by the stat for the sword's element (a plain sword has none). A
  // spin hits harder.
  getSlashDamage() {
    const sword = this.getMeleeWeapon();
    if (sword === null) {
      return 0;
    }
    const damage = this.getDamage(sword.damage, sword.element);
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
    if (this.isDead() || this.isFalling() || this.isUntouchable()) return false;
    this.stunFrames = Math.max(this.stunFrames, frames);
    this.stunSource = source;
    this.invulnFrames = Math.max(this.invulnFrames, frames + 15);
    this.knockbackTimer = this.dashFrames = this.slashFrames = this.swingBuffer = this.swordCharge = 0;
    this.burnBallAttack = false;
    this.slashBox = null;
    this.cancelCharge();
    this.holding = false;
    this.vel.set(0, 0);
    this.moveIntent.set(0, 0);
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

  // Starts a quick move toward dir (the way the player faces when dir is zero), which hits cannot
  // touch. It breaks off a swing or a charge. Returns false while it is cooling down, or the player
  // is shoved, dead or falling. (The dash skill in skills.js calls this.)
  dash(dir) {
    if (this.isStunned() || this.dashCooldown > 0 || this.isDead() || this.isFalling() || this.isKnockedBack()) {
      return false;
    }
    if (this.isSpinning()) {
      this.facing = this.spinStart;
    }
    if (dir.magSq() > 0) {
      this.faceToward(dir);
      this.dashVel = dir.copy().setMag(DASH_SPEED);
    } else {
      this.dashVel = this.facingVector().mult(DASH_SPEED);
    }
    this.dashFrames = DASH_FRAMES;
    this.dashCooldown = DASH_COOLDOWN;
    this.invulnFrames = Math.max(this.invulnFrames, DASH_IFRAMES);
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
    return !this.isAirborne() && !this.isDrilling() && (this.holding || this.fireCooldown > 0);
  }

  // Attacks toward dir with the weapon that is out. A melee weapon turns the player and starts a
  // swing, and returns null. A projectile weapon shoots a normal shot as soon as the key is pressed,
  // and only once per press, so there is no rapid fire. One with a charge also builds up if the key
  // is then held on, and shoots a second, charged shot when the key is let go with a full charge.
  // A weapon with a count above 1 returns an array of shots instead of one.
  // melee is true while the melee key is held. It swings the sword whichever weapon is out, toward
  // dir, or the way the player faces when dir is zero.
  fire(dir, melee = false) {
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
    if (this.isAirborne() || this.isDrilling()) {
      // A held attack key through a jump does not trigger on landing; release and press again.
      this.holding = false;
      this.cancelCharge();
      this.swordCharge = 0;
      this.shotLatch = aiming;
      this.swordLatch = aiming;
      return null;
    }
    // Keep the sword in use until its swing and charge are over.
    if (melee || this.isMeleeActive() || this.swordLatch || this.swingBuffer > 0) {
      this.cancelCharge();
      let swordHeld = melee;
      if (this.isMeleeActive() && aiming) {
        swordHeld = true;
      }
      let swordDir = dir;
      if (!aiming) {
        swordDir = this.facingVector();
      }
      this.useSword(swordDir, swordHeld);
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
    if (weapon !== null && weapon.charge !== null) {
      return this.chargeShot(dir, weapon, latched);
    }
    if (!aiming || this.fireCooldown > 0) {
      return null; // can't shoot yet, so don't turn either
    }
    this.faceToward(dir);
    this.fireCooldown = weapon === null ? FIRE_COOLDOWN : weapon.cooldown;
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
    if (weapon === null) {
      return this.makeShot(dir, weapon);
    }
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

  // A new shot from the player toward dir. The equipped ranged weapon decides its damage, speed,
  // element and picture. With none, the class shoots a plain bolt.
  makeShot(dir, weapon) {
    const shot = new Projectile(
      this.pos.x + this.length / 2,
      this.pos.y + this.width / 2,
      dir,
      weapon === null
        ? this.getDamage(PROJECTILE_DAMAGE, this.mageClass)
        : this.getDamage(weapon.damage, weapon.element),
      weapon === null ? PROJECTILE_SPEED : weapon.projectileSpeed
    );
    shot.element = weapon === null ? this.mageClass : weapon.element;
    shot.statusElement = this.matchesClass(shot.element) ? shot.element : null;
    shot.art = weapon === null ? null : weapon.art;
    shot.statusBonus = this.getStatusBonus(shot.element);
    if (weapon !== null) {
      shot.range = weapon.range;
      shot.pierce = weapon.pierce;
      shot.lifeSteal = weapon.lifeSteal || 0;
    }
    return shot;
  }

  // Stats combine class values, profile levels and the bonuses of currently worn armor.
  get stats() {
    const worn = ["head", "body", "legs"].map((slot) => this.inventory.getEquipped(slot));
    const leveled = applyStatLevels(this.baseStats, this.profile.statLevels);
    return applyStatBonuses(leveled, worn.filter((piece) => piece !== null));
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
    return this.stats.health;
  }

  // Health never shows above max health: taking off armor that gave health trims it down.
  get health() {
    if (this._health > this.maxHealth) {
      this._health = this.maxHealth;
    }
    return this._health;
  }

  set health(value) {
    this._health = value;
  }

  // Damage is scaled by the matching stat, with a bonus for the player's own element.
  getDamage(baseDamage, element) {
    let damage = scaleDamage(baseDamage, element, this.stats) * this.shrineFactor("damage");
    if (!element) {
      damage *= this.partyBuffs.getPhysicalMultiplier(); // no element is Physical damage
    }
    if (this.matchesClass(element)) {
      return damage * CLASS_DAMAGE_BONUS;
    }
    return damage;
  }

  matchesClass(element) {
    return element !== null && element === this.mageClass;
  }

  // How much longer than normal an element's effect lasts when this player causes it.
  getStatusBonus(element) {
    if (this.matchesClass(element)) {
      return CLASS_DURATION_BONUS;
    }
    return 1;
  }

  // The defense of the armor worn, added up.
  getDefense() {
    let defense = 0;
    for (const name of ["head", "body", "legs"]) {
      const slot = this.inventory.equipment[name];
      if (slot !== null) {
        defense += slot.item.defense;
      }
    }
    return defense;
  }

  // Gives back health, up to the maximum. The dead stay dead.
  heal(amount) {
    if (!this.isDead() && amount > 0) {
      this.health = Math.min(this.maxHealth, this.health + amount);
    }
  }

  isDead() {
    return this.health <= 0;
  }

  // Enemies and hazards should call this instead of changing health directly.
  // fromDir is the direction the hit travels. Leave it out for damage with no shove.
  // Armor lowers the damage, and after a hit the player cannot be hit again for a short while.
  // options.element is the element of an elemental hit, which leaves an aura or sets off a reaction.
  takeDamage(amount, fromDir, options = {}) {
    if (this.isUntouchable()) {
      return; // underground
    }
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
    const left = this.health - Math.max(MIN_HIT_DAMAGE, reduced);
    this.health = Math.max(0, Math.round(left * 100) / 100); // two decimals, so no stray slivers
    this.invulnFrames = PLAYER_IFRAMES;
    this.cancelCharge(); // a hit breaks the charge
    this.swordCharge = 0;
    this.shove(fromDir, knockback);
  }

  // An already-landed grab can apply scheduled damage during its own stun.
  // Only the stun owner may do this; do not bypass ordinary hit i-frames or shove.
  takeHeldDamage(amount, source) {
    if (amount <= 0 || !source || this.stunSource !== source || !this.isStunned()
        || this.isDead() || this.isFalling() || this.isUntouchable()) return false;
    const before = this.health;
    this.health = Math.max(0, this.health - Math.max(MIN_HIT_DAMAGE, amount - this.getDefense()));
    return this.health < before;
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
    return this.getDamage(sword.damage, sword.element) * sword.ram.damageMultiplier;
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

  // The skill on the E key: its id, or null when there is none (or the profile names one this
  // game does not have).
  getEquippedSkill() {
    const id = this.profile.equippedSkill;
    return id !== null && Object.prototype.hasOwnProperty.call(SKILL_DEFS, id) ? id : null;
  }

  getSkillCooldown(skillId = this.getEquippedSkill()) {
    return skillId === null ? 0 : this.skillCooldowns[skillId] || 0;
  }

  // True while drilling underground. The walls inside a room do not stop the player, nothing can
  // hit them and they cannot attack (see skills.js).
  isDrilling() {
    return this.activeSkill === "drill";
  }

  // True once the player is fully buried: they are not drawn then, only the dirt and an arrow.
  isUnderground() {
    return this.isDrilling() && this.drillPhase === "under";
  }

  // How deep the drill has taken the player: 0 on the surface, 1 when fully buried. It grows as
  // they spin down, and shrinks as they spin back up.
  getDrillDepth() {
    if (!this.isDrilling()) {
      return 0;
    }
    if (this.drillPhase === "burying") {
      return Math.min(this.drillFrames / SKILL_DEFS.drill.buryFrames, 1);
    }
    if (this.drillPhase === "surfacing") {
      return 1 - Math.min(this.drillFrames / SKILL_DEFS.drill.surfaceFrames, 1);
    }
    return 1;
  }

  // How much of their walking speed the player has while a skill is going on (the drill is slow).
  getSkillSpeedFactor() {
    return this.activeSkill !== null ? SKILL_DEFS[this.activeSkill].speedFactor || 1 : 1;
  }

  hypnotize(frames) {
    this.hypnoTimer = Math.max(this.hypnoTimer, frames);
  }

  isHypnotized() {
    return this.hypnoTimer > 0;
  }

  // True when attacks and shots go through the player without hurting them.
  isUntouchable() {
    return this.isDrilling();
  }

  // A skill needs one equipped and ready, and the player free to act: not dead, falling, shoved,
  // swinging the sword or already using a skill, and whatever the skill itself asks for.
  canUseSkill() {
    if (this.isStunned()) return false;
    const id = this.getEquippedSkill();
    if (id === null || this.getSkillCooldown(id) > 0 || this.activeSkill !== null) {
      return false;
    }
    if (this.isDead() || this.isFalling() || this.isKnockedBack()) {
      return false;
    }
    const def = SKILL_DEFS[id];
    if (this.isSlashing() && !def.interruptsSwing) {
      return false; // only the dash breaks off a swing
    }
    return def.canUse === undefined || def.canUse(this);
  }

  // Uses the skill on the E key, in this room. Returns false when it cannot be used right now.
  // Pressing it again while a skill is going on does what that skill does on a second press (the
  // drill digs the player back up), or nothing.
  useSkill(room) {
    if (this.isStunned()) return false;
    if (this.activeSkill !== null) {
      const active = SKILL_DEFS[this.activeSkill];
      return active.reuse !== undefined && active.reuse(this, room) === true;
    }
    if (!this.canUseSkill()) {
      return false;
    }
    const id = this.getEquippedSkill();
    const def = SKILL_DEFS[id];
    if (!def.cooldownFromEnd) {
      this.skillCooldowns[id] = def.cooldown;
    }
    if (def.duration > 0) {
      this.activeSkill = id;
      this.skillTimer = def.duration;
      this.skillRoom = room;
    }
    def.start(this, room);
    return true;
  }

  // Moves the E key on to the next skill the player knows, going round. Returns false when there
  // is nothing to switch to, or a skill is going on right now.
  switchSkill() {
    if (this.activeSkill !== null) {
      return false;
    }
    const known = this.profile.unlockedSkills.filter((id) => Object.prototype.hasOwnProperty.call(SKILL_DEFS, id));
    if (known.length < 2) {
      return false;
    }
    const next = known[(known.indexOf(this.getEquippedSkill()) + 1) % known.length];
    return this.profile.equipSkill(next);
  }

  // Ends the active skill. A skill that cannot end yet (the drill, with its middle in the rock)
  // is held on a frame at a time until it can.
  endSkill(room) {
    const def = SKILL_DEFS[this.activeSkill];
    if (def.end !== undefined && room && def.end(this, room) === false) {
      this.skillTimer = 1;
      return;
    }
    if (def.cooldownFromEnd) {
      this.skillCooldowns[this.activeSkill] = def.cooldown; // the recharge starts when it ends
    }
    this.activeSkill = null;
    this.skillTimer = 0;
    this.skillRoom = null;
  }

  // Counts the cooldown down and runs the active skill. Called every frame from update.
  updateSkill(room) {
    for (const id of Object.keys(this.skillCooldowns)) {
      this.skillCooldowns[id] = Math.max(0, this.skillCooldowns[id] - 1);
    }
    this.skillEffectTimer = Math.max(0, this.skillEffectTimer - 1);
    if (this.activeSkill === null) {
      return;
    }
    if (this.isDead() || (this.skillRoom !== null && room !== this.skillRoom)) {
      this.endSkill(room);
      return;
    }
    this.skillTimer--;
    if (this.skillTimer <= 0) {
      this.endSkill(room);
      return;
    }
    const def = SKILL_DEFS[this.activeSkill];
    if (def.update !== undefined) {
      def.update(this, room);
    }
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
      && !this.isSlashing() && !this.isAirborne() && !this.isDrilling();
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
    this.burnBallAttack = false;
    this.fallFrames = 1;
    this.z = 0;
    this.vz = 0;
    this.airFrames = 0;
    this.knockbackTimer = 0;
    this.slashFrames = 0;
    this.vel.set(0, 0);
    this.walkFrames = 0;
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
    if (this.isDead() || this.isFalling()) this.clearStun();
    if (this.stunFrames > 0 && --this.stunFrames === 0) this.clearStun();
    this.aura.update();
    this.partyBuffs.update();
    this.updateSkill(room);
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
    if (this.dashCooldown > 0) {
      this.dashCooldown--;
    }
    if (this.burnBallCooldown > 0) {
      this.burnBallCooldown--;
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
    if (room && typeof room.isPitAt === "function" && !this.isDead() && !this.isFalling() && !this.isAirborne() && !this.isDrilling()) {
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
    this.forgetRemovedWeapons();
    this.vel.set(0, 0);
    if (this.isStunned() || this.isDead() || this.isFalling() || this.isKnockedBack() || this.isDashing()
        || dir.magSq() === 0) {
      this.walkFrames = 0; // a shove takes the steering away until it fades
      return;
    }
    if (this.isDrilling() && !this.isUnderground()) {
      this.walkFrames = 0; // spinning down into the ground, or back up: no walking yet
      return;
    }
    if (!strafe && !this.isArmUp() && !this.isSlashing()) {
      this.faceToward(dir); // keep the shot or swing direction while the arm is up
    }
    this.walkFrames++;
    const step = dir.copy().setMag(this.speed * this.getSkillSpeedFactor());
    const startX = this.pos.x;
    const startY = this.pos.y;
    moveWithCollision(this, step.x, step.y, room);
    this.vel.set(this.pos.x - startX, this.pos.y - startY);
  }

  // The inventory can take a weapon away halfway through its swing or charge.
  forgetRemovedWeapons() {
    if (this.getMeleeWeapon() === null) {
      this.slashFrames = 0;
      this.swordCharge = 0;
      this.swordLatch = false;
      this.swingBuffer = 0;
    }
    if (this.getRangedWeapon() === null) {
      this.cancelCharge();
    }
  }

  getBounds() {
    return { x: this.pos.x, y: this.pos.y, w: this.length, h: this.width };
  }

  getCenter() {
    return new p5.Vector(this.pos.x + this.length / 2, this.pos.y + this.width / 2);
  }
}
