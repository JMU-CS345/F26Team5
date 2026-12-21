// What a run has done so far, shown on the death screen. No p5 drawing calls.
// Load this after items.js and weapon-gen.js.

function makeRunStats() {
  return { roomsCleared: 0, kills: 0, bestItem: null };
}

// How good a find is. Rarity counts first, then weapons over artifacts over potions, then the numbers.
function itemWorth(item) {
  // main's own weapons have no rarity, so they count as common
  const rarity = Math.max(0, RARITIES.findIndex((r) => r.id === item.rarity));
  let kind = 0;
  if (item instanceof Weapon) {
    kind = 3;
  } else if (item instanceof ArtifactItem) {
    kind = 2;
  } else if (item instanceof Consumable) {
    kind = 1;
  }
  return rarity * 10000 + kind * 1000 + (item.damage || (item.artifact && item.artifact.level) || 0);
}

// Keeps item as the best find if it beats the one so far. Money does not count.
function recordFoundItem(stats, item) {
  if (item instanceof Gold) {
    return;
  }
  if (stats.bestItem === null || itemWorth(item) > itemWorth(stats.bestItem)) {
    stats.bestItem = item;
  }
}
