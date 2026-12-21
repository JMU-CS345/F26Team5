// Each party member's elemental skill (E) and burst (Q), and the shots and areas they make. Every
// hit goes through Enemy's damage rules and then Run.recordHit, like a weapon's, so auras,
// reactions and Ancestral Echo work the same. No p5 drawing calls. Load after party-manager.js,
// projectile.js and energy-orb.js.

const SPARK_HOMING = 0.15; // radians per frame a spark can turn
const METEOR_AIM_RANGE = 180; // pixels the meteor looks for an enemy to fall on
const METEOR_AIM_AHEAD = 64; // and where it falls with none in range: this far ahead

// A circle on the floor that hurts every enemy in it, `delay` frames after it is made and then
// every `interval` frames (0 is only once) until it is `frames` old.
class AbilityArea {
  constructor({ kind, element, x, y, radius, damage, frames, delay = 0, interval = 0, push = 1,
    cast = null }) {
    this.kind = kind; // picks its picture: "ring", "meteor", "domain", "storm" or "rain" (ability-view.js)
    this.element = element;
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.damage = damage;
    this.frames = frames;
    this.delay = delay;
    this.interval = interval;
    this.push = push;
    this.cast = cast; // set for a skill's area, whose hits drop energy orbs
    this.age = 0;
  }

  isAlive() {
    return this.age < this.frames;
  }

  update(run) {
    const since = this.age - this.delay;
    if (since === 0 || (since > 0 && this.interval > 0 && since % this.interval === 0)) {
      this.pulse(run);
    }
    this.age++;
  }

  touches(enemy) {
    return enemy.getHurtboxes().some((box) => Math.hypot(
      this.x - Math.max(box.x, Math.min(this.x, box.x + box.w)),
      this.y - Math.max(box.y, Math.min(this.y, box.y + box.h))) <= this.radius);
  }

  pulse(run) {
    if (this.kind === "meteor") {
      run.effects.add("blast", this.x, this.y);
      run.feel.shake = Math.max(run.feel.shake, STOMP_SHAKE);
      run.sounds.push("widow_furnace_explosion");
    }
    for (const enemy of run.room.enemies) {
      if (enemy.isDead() || enemy.isDowned() || enemy.isSpawning()) {
        continue;
      }
      const center = enemy.getCenter();
      const away = new p5.Vector(center.x - this.x, center.y - this.y);
      const options = { push: this.push };
      const before = enemy.health;
      if (enemy.rig) {
        // a rigged boss is hit part by part, so it needs the area as a box
        const side = this.radius * 2;
        enemy.damageFromSlash({ x: this.x - this.radius, y: this.y - this.radius, w: side, h: side },
          this.damage, away, this.element, options);
      } else if (this.touches(enemy)) {
        enemy.takeDamage(this.damage, away, this.element, options);
      } else {
        continue;
      }
      run.recordHit(enemy, before - enemy.health, false);
      if (this.cast && before > enemy.health) {
        dropEnergyOrbs(run, this.cast, center);
      }
    }
  }
}

// The Frost and Water waves: wide across its way, and stopped only when its middle meets a wall, so casting
// beside one does not snuff it out.
class IceWave extends Projectile {
  constructor(x, y, dir, damage) {
    super(x, y, dir, damage, 4);
    const across = 44;
    const along = 12;
    const sideways = Math.abs(dir.x) > Math.abs(dir.y);
    this.length = sideways ? along : across;
    this.width = sideways ? across : along;
    this.pos.set(x - this.length / 2, y - this.width / 2);
    this.isIceWave = true;
    this.height = DEFAULT_ENEMY_HEIGHT; // taller than a shot, so a hop does not clear it
  }

  update(room) {
    this.age++;
    this.pos.add(this.vel);
    this.travelled += this.vel.mag();
    if (this.travelled >= this.range
        || room.isWallAt(this.pos.x + this.length / 2, this.pos.y + this.width / 2)) {
      this.alive = false;
    }
  }
}

// What one hit of an ability does in a member's hands: the number is for attack 10 (ATK_BASE).
function abilityDamage(run, member, base) {
  return run.player.getDamage(base, member.element, member);
}

function addArea(run, member, options) {
  const center = run.player.getCenter();
  run.abilityAreas.push(new AbilityArea({ element: member.element, x: center.x, y: center.y,
    ...options, damage: abilityDamage(run, member, options.damage) }));
}

// The middle of the nearest enemy within reach of the player, or else a spot ahead of them.
function meteorTarget(run) {
  const center = run.player.getCenter();
  const nearest = nearestEnemy(run.room.enemies, { pos: center });
  if (nearest !== null) {
    const at = nearest.getCenter();
    if (Math.hypot(at.x - center.x, at.y - center.y) <= METEOR_AIM_RANGE) {
      return { x: at.x, y: at.y };
    }
  }
  const ahead = run.player.facingVector().mult(METEOR_AIM_AHEAD);
  return { x: center.x + ahead.x, y: center.y + ahead.y };
}

// ---------- builders for the wider roster ----------
// Each makes a skill or burst out of the same pieces the first four use (AbilityArea kinds, IceWave
// and homing sparks), so a new character is a few numbers. sound is a name in SFX (view/audio.js).

// A circle around the caster that hurts once.
function ringSkill(name, cooldown, sound, { radius, damage, push = 1, frames = 20 }) {
  return Object.freeze({
    name, cooldown, sound,
    cast(run, member, cast) {
      addArea(run, member, { kind: "ring", radius, damage, frames, push, cast });
    }
  });
}

// A wide wave that runs ahead of the caster.
function waveSkill(name, cooldown, sound, { damage, range, finishes = false }) {
  return Object.freeze({
    name, cooldown, sound,
    cast(run, member, cast) {
      const center = run.player.getCenter();
      const wave = new IceWave(center.x, center.y, run.player.facingVector(),
        abilityDamage(run, member, damage));
      wave.element = member.element;
      wave.range = range;
      wave.pierce = Infinity;
      wave.cast = cast;
      wave.finishes = finishes;
      run.projectiles.push(wave);
    }
  });
}

// A fan of homing sparks. turns is the angle of each one from the way the caster faces.
function sparkSkill(name, cooldown, sound, { damage, turns, range = 320 }) {
  return Object.freeze({
    name, cooldown, sound,
    cast(run, member, cast) {
      const center = run.player.getCenter();
      const facing = run.player.facingVector();
      for (const turn of turns) {
        const angle = Math.atan2(facing.y, facing.x) + turn;
        const spark = new Projectile(center.x, center.y,
          new p5.Vector(Math.cos(angle), Math.sin(angle)), abilityDamage(run, member, damage), 4);
        spark.element = member.element;
        spark.art = RANGED_LOOKS[member.element].art;
        spark.homing = SPARK_HOMING;
        spark.isSpark = true;
        spark.range = range;
        spark.cast = cast;
        run.projectiles.push(spark);
      }
    }
  });
}

// A burst that drops a meteor-style blast on the nearest enemy.
function blastBurst(name, cost, sound, { radius, damage, push = 2 }) {
  return Object.freeze({
    name, cost, sound,
    cast(run, member) {
      addArea(run, member, { kind: "meteor", ...meteorTarget(run), radius, damage, delay: 40,
        frames: 60, push });
    }
  });
}

// A burst that leaves a field (kind: "domain", "storm" or "rain") pulsing around the caster.
function fieldBurst(name, cost, sound, { kind, radius, damage, interval, frames }) {
  return Object.freeze({
    name, cost, sound,
    cast(run, member) {
      addArea(run, member, { kind, radius, damage, interval, frames, push: 0 });
    }
  });
}

// cooldown and cost: frames between skills, and the energy a burst takes (the member's maxEnergy).
// sound is the cast's name in SFX (view/audio.js).
// cast makes the thing; a skill's gets `cast`, which its hits share so one cast drops orbs once.
const CHARACTER_ABILITIES = Object.freeze({
  pyra: Object.freeze({
    skill: Object.freeze({
      name: "Flame Ring",
      cooldown: 360,
      sound: "pyra_skill",
      cast(run, member, cast) {
        addArea(run, member, { kind: "ring", radius: 52, damage: 4, frames: 20, cast });
      }
    }),
    burst: Object.freeze({
      name: "Meteor",
      cost: 60,
      sound: "pyra_burst",
      cast(run, member) {
        addArea(run, member, { kind: "meteor", ...meteorTarget(run), radius: 72, damage: 14,
          delay: 40, frames: 60, push: 2 });
      }
    })
  }),
  frost: Object.freeze({
    skill: Object.freeze({
      name: "Frost Wave",
      cooldown: 300,
      sound: "frost_skill",
      cast(run, member, cast) {
        const center = run.player.getCenter();
        const wave = new IceWave(center.x, center.y, run.player.facingVector(),
          abilityDamage(run, member, 5));
        wave.element = member.element;
        wave.range = 150;
        wave.pierce = Infinity;
        wave.cast = cast;
        run.projectiles.push(wave);
      }
    }),
    burst: Object.freeze({
      name: "Frozen Domain",
      cost: 60,
      sound: "frost_burst",
      cast(run, member) {
        // each pulse slows them again (the Ice status effect)
        addArea(run, member, { kind: "domain", radius: 88, damage: 3, interval: 60, frames: 240,
          push: 0 });
      }
    })
  }),
  volt: Object.freeze({
    skill: Object.freeze({
      name: "Homing Sparks",
      cooldown: 420,
      sound: "volt_skill",
      cast(run, member, cast) {
        const center = run.player.getCenter();
        const facing = run.player.facingVector();
        for (const turn of [-0.6, 0, 0.6]) {
          const angle = Math.atan2(facing.y, facing.x) + turn;
          const spark = new Projectile(center.x, center.y,
            new p5.Vector(Math.cos(angle), Math.sin(angle)), abilityDamage(run, member, 2), 4);
          spark.element = member.element;
          spark.art = RANGED_LOOKS[member.element].art;
          spark.homing = SPARK_HOMING;
          spark.isSpark = true; // its own picture, not the staff's (ability-view.js)
          spark.range = 320;
          spark.cast = cast;
          run.projectiles.push(spark);
        }
      }
    }),
    burst: Object.freeze({
      name: "Storm Field",
      cost: 80,
      sound: "volt_burst",
      cast(run, member) {
        // five pulses over five seconds
        addArea(run, member, { kind: "storm", radius: 80, damage: 3, interval: 60, frames: 300,
          push: 0 });
      }
    })
  }),
  marin: Object.freeze({
    skill: Object.freeze({
      name: "Water Wave",
      cooldown: 330,
      sound: "marin_skill",
      cast(run, member, cast) {
        const center = run.player.getCenter();
        const wave = new IceWave(center.x, center.y, run.player.facingVector(),
          abilityDamage(run, member, 4));
        wave.element = member.element;
        wave.range = 160;
        wave.pierce = Infinity;
        wave.cast = cast;
        wave.finishes = true; // stands in for a sword on a team without one:
        wave.reflects = true; // see Enemy.damageFromProjectile and Run.reflectShots
        run.projectiles.push(wave);
      }
    }),
    burst: Object.freeze({
      name: "Rain Field",
      cost: 70,
      sound: "marin_burst",
      cast(run, member) {
        // six pulses, each leaving Water on everything caught in it
        addArea(run, member, { kind: "rain", radius: 90, damage: 2, interval: 45, frames: 270,
          push: 0 });
      }
    })
  }),
  // Batch 1 of the wider roster. Sounds are borrowed from the first four until these have their own.
  zephra: Object.freeze({
    skill: sparkSkill("Gust Darts", 360, "marin_skill", { damage: 2, turns: [-0.9, -0.3, 0.3, 0.9] }),
    burst: fieldBurst("Cyclone Field", 70, "volt_burst",
      { kind: "storm", radius: 84, damage: 3, interval: 45, frames: 270 })
  }),
  aerin: Object.freeze({
    skill: ringSkill("Slipstream", 300, "frost_skill", { radius: 56, damage: 4, push: 2 }),
    burst: blastBurst("Updraft", 60, "frost_burst", { radius: 80, damage: 12, push: 3 })
  }),
  terrak: Object.freeze({
    skill: ringSkill("Stone Ring", 330, "pyra_skill", { radius: 50, damage: 5 }),
    burst: blastBurst("Mountainfall", 60, "widow_crush", { radius: 70, damage: 15 })
  }),
  onyxa: Object.freeze({
    skill: sparkSkill("Shard Volley", 390, "pyra_skill", { damage: 2, turns: [-0.4, 0, 0.4] }),
    burst: fieldBurst("Quake Field", 70, "widow_crush",
      { kind: "domain", radius: 92, damage: 3, interval: 50, frames: 250 })
  }),
  ashka: Object.freeze({
    skill: ringSkill("Cinder Ring", 330, "pyra_skill", { radius: 56, damage: 5, frames: 24 }),
    burst: fieldBurst("Ember Rain", 60, "pyra_burst",
      { kind: "storm", radius: 84, damage: 3, interval: 50, frames: 250 })
  }),
  nivara: Object.freeze({
    skill: waveSkill("Rime Wave", 300, "frost_skill", { damage: 5, range: 170 }),
    burst: fieldBurst("Whiteout", 70, "frost_burst",
      { kind: "domain", radius: 96, damage: 3, interval: 60, frames: 240 })
  }),
  brontel: Object.freeze({
    skill: ringSkill("Static Burst", 330, "volt_skill", { radius: 54, damage: 4 }),
    burst: fieldBurst("Thunderhead", 80, "volt_burst",
      { kind: "storm", radius: 76, damage: 4, interval: 50, frames: 250 })
  }),
  merrow: Object.freeze({
    skill: waveSkill("Tide Song", 330, "marin_skill", { damage: 4, range: 160 }),
    burst: fieldBurst("Downpour", 70, "marin_burst",
      { kind: "rain", radius: 96, damage: 2, interval: 40, frames: 240 })
  })
});

// Casting needs both hands and both feet.
function canCast(player) {
  return !player.isDead() && !player.isStunned() && !player.isFalling() && !player.isAirborne()
    && !player.isDashing();
}

// The skill of the member who is out. Returns false while it is cooling down or cannot be cast.
function castSkill(run) {
  const member = run.player.active;
  if (!canCast(run.player) || member.skillCooldown > 0) {
    return false;
  }
  const { skill } = CHARACTER_ABILITIES[member.id];
  skill.cast(run, member, { element: member.element, orbsDropped: false });
  member.skillCooldown = skill.cooldown;
  run.sounds.push(skill.sound);
  return true;
}

// The burst of the member who is out. Returns false without the energy for it.
function castBurst(run) {
  const member = run.player.active;
  const { burst } = CHARACTER_ABILITIES[member.id];
  if (!canCast(run.player) || !member.spendEnergy(burst.cost)) {
    return false;
  }
  burst.cast(run, member);
  run.sounds.push(burst.sound);
  return true;
}

// Pulses the areas and drops the ones that are over. Call once per frame.
function updateAbilityAreas(run) {
  for (const area of run.abilityAreas) {
    area.update(run);
  }
  run.abilityAreas = run.abilityAreas.filter((area) => area.isAlive());
}
