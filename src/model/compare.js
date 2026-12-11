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
  const drop = room.items.find((d) => (d.item instanceof Weapon || d.item instanceof Armor) && d.collectible === false
    && rectsOverlap(player.getBounds(), d.getBounds()));
  return drop || null;
}

function equipSlotName(item) {
  if (item instanceof Armor) {
    return equipmentNameForItem(item); // head, body or legs
  }
  if (item instanceof MeleeWeapon) {
    return "melee";
  }
  return "projectile";
}

// A number as the player reads it: one decimal at most, so 4.4799999999999995 is 4.5 and 4 stays 4.
function formatStat(value) {
  if (value === Infinity) {
    return "No limit";
  }
  return String(Math.round(value * 10) / 10);
}

// What one hit of the weapon does in this player's hands: its damage with the player's stats and class
// bonus for its element (see Player.getDamage), before a charge or a spin. Without a player that can
// work it out, the weapon's own (base) damage.
function weaponDamageFor(player, weapon) {
  if (player !== null && player !== undefined && typeof player.getDamage === "function") {
    return player.getDamage(weapon.damage, weapon.element);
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
function weaponDamageLines(weapon, player = null) {
  const base = formatStat(weapon.damage);
  const lines = [];
  if (player === null || player === undefined || typeof player.getDamage !== "function") {
    lines.push("Damage: " + base);
    return lines;
  }
  const damage = weaponDamageFor(player, weapon);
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

// Like compareWeapons, for a piece of gear against the one worn in its slot.
function compareArmor(candidate, equipped) {
  const list = (piece) => piece === null ? [0, 0, 0, 0, 0] : [piece.defense,
    ...["resolve", "constitution", "intelligence", "speed"].map((s) => piece.statBonuses[s] || 0)];
  const old = list(equipped);
  const labels = ["Defense", "Resolve", "Constitution", "Intelligence", "Speed"];
  return list(candidate).map((value, i) => (
    { label: labels[i], value, change: Math.sign(value - old[i]) }
  ));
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
