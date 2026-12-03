// The saved game: one slot, kept in localStorage. Model code: no p5 drawing calls. Load after
// items.js, weapons.js, weapon-gen.js, legendaries.js and run.js.

// Items hold functions (a weapon's onHit, an affix's apply), so a save cannot keep them as they
// are. It keeps a small plain object for each one and builds the item again on load:
//   { kind: "weapon", name }                  one of WEAPON_DEFS, like the starting weapons
//   { kind: "legendary", id }                 one of LEGENDARIES
//   { kind: "generated", base, rarity, stats, affixes }
//                                            a rolled weapon: its base id, rarity id, the stats it
//                                            rolled and its affix names, built with no rolling
//   { kind: "armor", slot, id, name, value, defense, description }
//   { kind: "consumable", id, name, value, maxStackSize, healthRestore, description }
// Armor and potions are plain data, so their fields are kept as they are.

const SAVE_ARMOR_TYPES = Object.freeze({ head: Helmet, body: ChestArmor, legs: LegArmor });

// The plain object a save keeps for an item, or null for an item a save cannot hold (gold is kept
// as a number instead, see runToSave).
function itemToSave(item) {
  if (item instanceof Weapon) {
    return weaponToSave(item);
  }
  if (item instanceof Armor) {
    const slot = Object.keys(SAVE_ARMOR_TYPES).find((s) => item.constructor === SAVE_ARMOR_TYPES[s]);
    if (slot === undefined) {
      return null;
    }
    const { id, name, value, defense, description } = item;
    return { kind: "armor", slot, id, name, value, defense, description };
  }
  if (item instanceof Consumable && Number.isFinite(item.maxStackSize)) {
    const { id, name, value, maxStackSize, healthRestore, description } = item;
    return { kind: "consumable", id, name, value, maxStackSize, healthRestore, description };
  }
  return null;
}

function weaponToSave(weapon) {
  if (weapon.legendaryId !== undefined) {
    return { kind: "legendary", id: weapon.legendaryId };
  }
  if (weapon.baseId !== undefined) {
    return {
      kind: "generated",
      base: weapon.baseId,
      rarity: weapon.rarity,
      stats: { ...weapon.baseStats },
      affixes: weapon.affixes.slice()
    };
  }
  const name = Object.keys(WEAPON_DEFS).find((n) => WEAPON_DEFS[n].options.id === weapon.id);
  return name === undefined ? null : { kind: "weapon", name };
}

// The item a saved object stands for, built new, or null when the object is not one a save makes
// (unknown kind, base, affix or id, or bad numbers). Never throws.
function itemFromSave(entry) {
  if (entry === null || typeof entry !== "object") {
    return null;
  }
  try {
    switch (entry.kind) {
      case "weapon":
        return Object.hasOwn(WEAPON_DEFS, entry.name) ? createWeapon(entry.name) : null;
      case "legendary":
        return LEGENDARIES.some((l) => l.id === entry.id) ? createLegendary(entry.id) : null;
      case "generated":
        return generatedWeaponFromSave(entry);
      case "armor": {
        const type = Object.hasOwn(SAVE_ARMOR_TYPES, entry.slot) ? SAVE_ARMOR_TYPES[entry.slot] : null;
        if (type === null) {
          return null;
        }
        const { id, name, value, defense, description } = entry;
        return new type({ id, name, value, defense, description });
      }
      case "consumable": {
        const { id, name, value, maxStackSize, healthRestore, description } = entry;
        return new Consumable({ id, name, value, maxStackSize, healthRestore, description });
      }
      default:
        return null;
    }
  } catch (error) {
    return null; // the item classes throw on bad fields
  }
}

function generatedWeaponFromSave(entry) {
  const base = WEAPON_BASES.find((b) => b.id === entry.base);
  const rarity = RARITIES.find((r) => r.id === entry.rarity);
  if (base === undefined || rarity === undefined || !Array.isArray(entry.affixes)) {
    return null;
  }
  const allAffixes = AFFIXES.concat(UNIQUE_AFFIXES);
  const affixes = entry.affixes.map((name) => allAffixes.find((a) => a.name === name));
  if (affixes.includes(undefined)) {
    return null;
  }
  const stats = {};
  for (const stat of WEAPON_BASE_STATS[base.kind]) {
    const value = entry.stats === null || typeof entry.stats !== "object" ? undefined : entry.stats[stat];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return null;
    }
    stats[stat] = value;
  }
  return buildGeneratedWeapon(base, rarity, stats, affixes);
}
