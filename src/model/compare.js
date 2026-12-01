// Weapons lying on the floor that the player picks up by choice: standing on one shows how it
// compares with the equipped weapon, and interact swaps them. No p5 drawing calls.
// Load after item-drop.js and player-inventory.js.

// A weapon on the floor that is never picked up by walking over it.
function makeWeaponDrop(x, y, weapon) {
  const drop = new ItemDrop(x, y, weapon);
  drop.collectible = false; // pickupItemDrops leaves it alone
  return drop;
}

// The weapon drop the player is standing on, or null.
function findChoiceDrop(player, room) {
  const drop = room.items.find((d) => d.item instanceof Weapon && d.collectible === false
    && rectsOverlap(player.getBounds(), d.getBounds()));
  return drop || null;
}

function weaponSlotName(weapon) {
  if (weapon instanceof MeleeWeapon) {
    return "melee";
  }
  return "projectile";
}

// The numbers shown for a weapon, as [label, value, whether lower is better].
function weaponStatList(weapon) {
  if (weapon instanceof MeleeWeapon) {
    return [
      ["Damage", weapon.damage, false],
      ["Recovery", weapon.swing.recover, true],
      ["Reach", Math.max(...weapon.swing.reaches), false]
    ];
  }
  let range = weapon.range;
  if (range === 0) {
    range = Infinity; // 0 means no limit
  }
  return [
    ["Damage", weapon.damage, false],
    ["Cooldown", weapon.cooldown, true],
    ["Shot speed", weapon.projectileSpeed, false],
    ["Range", range, false],
    ["Shots", weapon.count, false],
    ["Pierce", weapon.pierce, false]
  ];
}

// Rows of { label, value, change }, where change is 1 when the candidate is better than the
// equipped weapon, -1 when worse and 0 when the same. Both must be the same kind. With nothing
// equipped (null) every row is better.
function compareWeapons(candidate, equipped) {
  let old = null;
  if (equipped !== null) {
    old = weaponStatList(equipped);
  }
  return weaponStatList(candidate).map(([label, value, lowerIsBetter], i) => {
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

// Equips the drop's weapon and leaves the old one, if any, lying where it was.
function swapWeapon(player, room, drop) {
  const inventory = player.inventory;
  const old = inventory.getEquipped(weaponSlotName(drop.item));
  inventory.add(drop.item);
  inventory.equip(drop.item); // the old weapon goes to the bag
  room.items = room.items.filter((d) => d !== drop);
  if (old !== null) {
    inventory.remove(old);
    room.items.push(makeWeaponDrop(drop.x, drop.y, old));
  }
  player.cancelCharge(); // a charge built with the old weapon does not carry over
}
