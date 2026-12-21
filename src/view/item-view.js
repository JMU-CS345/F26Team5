// Shared item sprite rendering for world drops, inventory slots, and dragged items.
// Replace this placeholder implementation when real item sprites are available.

const ITEM_SPRITE_COLORS = {
  weapon: [220, 80, 70],
  artifact: [80, 150, 230],
  consumable: [80, 210, 110],
  gold: [245, 195, 45]
};

const itemSprites = {};
const keyIcons = {}; // color -> picture of that key, cut from the chest sheet by loadChestSprite (loot-view.js)

async function loadItemSprites() {
  const potionSheet = await loadImageFile("assets/item/Potions.png");
  itemSprites.consumable = potionSheet.get(0, 0, 16, 16);
  itemSprites.normalPotion = potionSheet.get(16, 0, 16, 16);
  itemSprites.weapon = await loadImageFile("assets/item/weapon.png");
  itemSprites.artifact = await loadImageFile("assets/item/armor.png");
}

function itemSpriteImage(item) {
  if (item instanceof Weapon && item.art !== null && weaponIcons[item.art]) {
    return weaponIcons[item.art]; // weapons with their own icon (see weapon-art.js)
  }
  if (item instanceof Key && keyIcons[item.color]) {
    return keyIcons[item.color];
  }
  if (item instanceof Weapon) {
    return itemSprites.weapon;
  }
  if (item instanceof ArtifactItem) {
    return itemSprites.artifact;
  }
  if (item instanceof Gold) {
    return goldIconImage(); // the coin from the money sheet (money-art.js)
  }
  if (item instanceof Consumable) {
    if (item.id === "normal-potion") {
      return itemSprites.normalPotion;
    }
    return itemSprites.consumable;
  }
  return null;
}

function itemSpriteColor(item) {
  if (item instanceof Weapon) {
    return ITEM_SPRITE_COLORS.weapon;
  }
  if (item instanceof ArtifactItem) {
    return ITEM_SPRITE_COLORS.artifact;
  }
  if (item instanceof Consumable) {
    return ITEM_SPRITE_COLORS.consumable;
  }
  return ITEM_SPRITE_COLORS.gold;
}

function drawItemSprite(item, x, y, size) {
  const sprite = itemSpriteImage(item);
  if (sprite !== null) {
    const art = item instanceof Weapon ? WEAPON_ART[item.art] : null;
    const frame = art && art.iconFrame ? art.iconFrame : { frameW: sprite.width, frameH: sprite.height };
    const scale = Math.min(size / frame.frameW, size / frame.frameH);
    const drawWidth = Math.max(1, Math.round(frame.frameW * scale));
    const drawHeight = Math.max(1, Math.round(frame.frameH * scale));
    const drawX = Math.round(x + (size - drawWidth) / 2);
    const drawY = Math.round(y + (size - drawHeight) / 2);
    image(sprite, drawX, drawY, drawWidth, drawHeight, 0, 0, frame.frameW, frame.frameH);
    return;
  }

  push();
  fill(...itemSpriteColor(item));
  stroke(255, 255, 255, 150);
  strokeWeight(1);
  rect(x, y, size, size);
  pop();
}
