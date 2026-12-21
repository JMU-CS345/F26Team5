// Weapons and gear lying on the floor that the player picks up by choice: standing on one shows how it
// compares with the equipped weapon, and interact stores it in the bag. No p5 drawing calls.
// Load after item-drop.js and player-inventory.js.

// A weapon on the floor that is never picked up by walking over it.
function makeChoiceDrop(x, y, item) {
  const drop = new ItemDrop(x, y, item);
  drop.collectible = false; // pickupItemDrops leaves it alone
  return drop;
}

// The weapon drop the player is standing on, or null.
function findChoiceDrop(player, room) {
  const drop = room.items.find((d) => (d.item instanceof Weapon || d.item instanceof ArtifactItem)
    && d.collectible === false
    && rectsOverlap(player.getBounds(), d.getBounds()));
  return drop || null;
}

// A number as the player reads it: one decimal at most, so 4.4799999999999995 is 4.5 and 4 stays 4.
function formatStat(value) {
  if (value === Infinity) {
    return "No limit";
  }
  return String(Math.round(value * 10) / 10);
}

// What one hit of the weapon does in the hands of the party member who would hold it (see
// Player.getWeaponDamage), before a charge or a spin. Without a player that can work it out, the
// weapon's own (base) damage.
function weaponDamageFor(player, weapon, member = null) {
  if (player !== null && player !== undefined && typeof player.getWeaponDamage === "function") {
    const wielder = member !== null && member.canEquip(weapon)
      ? member
      : player.party.wielderFor(weapon);
    return player.getWeaponDamage(weapon, wielder);
  }
  return weapon.damage;
}

// Damage a second, with every shot landing and no charge: damage a swing or a volley over the
// frames it takes (60 frames to the second).
function weaponDamagePerSecond(weapon, damage) {
  if (weapon instanceof MeleeWeapon) {
    if (weapon.swing === null) {
      const attack = weapon.chargeAttack;
      if (attack === null) {
        return 0;
      }
      const interval = attack.kind === "fireDash"
        ? attack.chargeFrames + attack.cooldown
        : attack.chargeFrames + attack.activeFrames + attack.recover;
      return damage / interval * 60;
    }
    const swing = weapon.swing;
    return damage / ((swing.windup || 0) + swing.reaches.length + swing.recover) * 60;
  }
  return damage * weapon.count / weapon.cooldown * 60;
}

// The weapon's damage lines for an info box: what it does for this player, with the base in
// brackets when the player's stats change it, and the damage a second.
function weaponDamageLines(weapon, player = null, member = null) {
  const base = formatStat(weapon.damage);
  const lines = [];
  if (player === null || player === undefined || typeof player.getWeaponDamage !== "function") {
    lines.push("Damage: " + base);
    return lines;
  }
  const damage = weaponDamageFor(player, weapon, member);
  const actual = formatStat(damage);
  lines.push("Damage: " + (actual === base ? base : actual + " (base " + base + ")"));
  lines.push("Damage/sec: " + formatStat(weaponDamagePerSecond(weapon, damage)));
  return lines;
}

// The numbers shown for a weapon, as [label, value, whether lower is better]. With a player the
// damage is what the weapon does in their hands, so weapons of different elements compare fairly.
function weaponStatList(weapon, player = null) {
  const damage = weaponDamageFor(player, weapon);
  const perSecond = ["Damage/sec", weaponDamagePerSecond(weapon, damage), false];
  if (weapon instanceof MeleeWeapon) {
    if (weapon.swing === null) {
      const attack = weapon.chargeAttack;
      return [
        ["Damage", damage, false],
        ["Recovery", attack.chargeFrames + attack.cooldown, true],
        ["Reach", attack.reach, false],
        perSecond
      ];
    }
    return [
      ["Damage", damage, false],
      ["Recovery", weapon.swing.recover, true],
      ["Reach", Math.max(...weapon.swing.reaches), false],
      perSecond
    ];
  }
  let range = weapon.range;
  if (range === 0) {
    range = Infinity; // 0 means no limit
  }
  return [
    ["Damage", damage, false],
    ["Cooldown", weapon.cooldown, true],
    ["Shot speed", weapon.projectileSpeed, false],
    ["Range", range, false],
    ["Shots", weapon.count, false],
    ["Pierce", weapon.pierce, false],
    perSecond
  ];
}

// Rows of { label, value, change }, where change is 1 when the candidate is better than the
// equipped weapon, -1 when worse and 0 when the same. Both must be the same kind. With nothing
// equipped (null) every row is better. Give the player to compare the damage they would deal.
function compareWeapons(candidate, equipped, player = null) {
  let old = null;
  if (equipped !== null) {
    old = weaponStatList(equipped, player);
  }
  return weaponStatList(candidate, player).map(([label, value, lowerIsBetter], i) => {
    let change = 1;
    if (old !== null) {
      const other = old[i][1];
      change = Number(value > other) - Number(value < other);
      if (lowerIsBetter) {
        change = Number(value < other) - Number(value > other);
      }
    }
    return { label, value, change };
  });
}

// Like compareWeapons, for an artifact against the one worn in its slot: one row per stat either
// of them gives.
function compareArtifacts(candidate, equipped) {
  const totals = (item) => {
    const result = {};
    if (item !== null) {
      const artifact = item.artifact;
      result[artifact.main] = getMainStatValue(artifact);
      for (const sub of artifact.subs) {
        result[sub.stat] = sub.value;
      }
    }
    return result;
  };
  const mine = totals(candidate);
  const old = totals(equipped);
  return ARTIFACT_SUBSTATS.filter((stat) => stat in mine || stat in old).map((stat) => ({
    label: ARTIFACT_STAT_LABELS[stat],
    value: mine[stat] || 0,
    change: Math.sign((mine[stat] || 0) - (old[stat] || 0))
  }));
}

// Stores a choice drop in the bag without changing equipped gear.
function storeChoiceDrop(player, room, drop) {
  if (!room.items.includes(drop) || !player.inventory.canAdd(drop.item, drop.quantity)) {
    return false;
  }
  player.inventory.add(drop.item, drop.quantity);
  room.items = room.items.filter((d) => d !== drop);
  return true;
}
