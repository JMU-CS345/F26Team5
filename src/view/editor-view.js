// Drawing for the room editor. Reads the session, never changes it (see editor-input.js). The room,
// the enemies, the chests and the player are drawn with the game's own art and drawing code, so what
// is drawn is what the player will see. Where the art is not loaded the tiles are flat colors and
// letters instead. Colors come from PALETTE.

// The color of each character where there is no art, and for the swatch on a button.
const EDITOR_CHAR_COLORS = Object.freeze({
  "#": PALETTE.slate,
  ".": PALETTE.night,
  o: PALETTE.black,
  x: PALETTE.grey,
  "+": PALETTE.gold,
  "=": PALETTE.sky,
  ">": PALETTE.hurtRed,
  "@": PALETTE.green,
  C: PALETTE.amber,
  k: PALETTE.highlight,
  $: PALETTE.red,
  J: PALETTE.leaf,
  M: PALETTE.leaf,
  b: PALETTE.peach,
  q: PALETTE.hurtRed,
  "^": PALETTE.silver,
  [WALL_SPIKE_TOOL]: PALETTE.silver,
  "!": PALETTE.orange,
  F: PALETTE.hurtRed,
  W: PALETTE.sky,
  N: PALETTE.green,
  Z: PALETTE.stone,
  S: PALETTE.silver,
  B: PALETTE.mist,
  E: PALETTE.pink,
  K: PALETTE.orange,
  T: PALETTE.peach,
  L: PALETTE.frost,
  P: PALETTE.violet,
  Y: PALETTE.highlight,
  G: PALETTE.green,
  D: PALETTE.red,
  U: PALETTE.gold,
  R: PALETTE.hurtRed,
  A: PALETTE.frost,
  O: PALETTE.red
});

// Tiles that are just the ground or a wall, drawn without a letter when there is no art.
const EDITOR_PLAIN_CHARS = Object.freeze(["#", ".", "o", "x", "+", "=", ">"]);

const EDITOR_ICON_SIZE = 28; // the picture on a palette button
const EDITOR_TOOLTIP_WIDTH = 350;

function editorColor(char) {
  return EDITOR_CHAR_COLORS[char] || PALETTE.grey;
}

// Black or white lettering, whichever shows on this color.
function editorTextColor(color) {
  const brightness = 0.3 * color[0] + 0.59 * color[1] + 0.11 * color[2];
  return brightness > 140 ? PALETTE.black : PALETTE.white;
}

function editorPointerIn(pointer, box) {
  return pointer.x >= box.x && pointer.y >= box.y && pointer.x < box.x + box.w && pointer.y < box.y + box.h;
}

// ---- the game's art

// True once the tile pictures are loaded (they load in setup(), before the title screen).
function editorArtReady() {
  return typeof tileImages !== "undefined" && Boolean(tileImages.floor && tileImages.door && tileImages.pit);
}

// The player model and look the editor draws: the ones chosen for the last run, or the defaults.
function editorPlayerLook() {
  const chosen = typeof game !== "undefined" && game.selectedModel ? game.selectedModel : PLAYER_MODEL_NAMES[0];
  const look = typeof game !== "undefined" && game.appearance ? game.appearance : makeAppearance();
  return { modelName: chosen, appearance: look };
}

// The player standing still, facing the viewer, on the tile whose top left corner is x, y (a tile is
// TILE_SIZE across in whatever scale is set). Does nothing if the player art is not loaded.
function drawEditorPlayer(x, y) {
  const { modelName, appearance } = editorPlayerLook();
  const model = PLAYER_ART[modelName];
  if (!playerSheets[modelName] || !appearanceLayers[modelName]) {
    return false;
  }
  drawPlayerSprite(modelName, appearance, 0, 0, x + (TILE_SIZE - model.spriteW) / 2,
    y + TILE_SIZE - model.spriteH, model.spriteW, model.spriteH);
  return true;
}

const editorIconEnemies = {}; // letter -> an enemy kept just to be drawn
const editorIconChests = {}; // letter -> a chest kept just to be drawn
const editorIconProps = {}; // barrel and keg pictures kept for the palette
let editorExitIcon = null; // the way-out tile, drawn once
let editorKeyIcon = null; // a key kept just to be drawn

// A red key standing still on the floor at 0, 0, with nothing bobbing it up and down.
function editorIconKey() {
  if (editorKeyIcon === null) {
    editorKeyIcon = new ItemDrop(0, 0, createKey("red"));
    editorKeyIcon.bobOffset = 0;
    editorKeyIcon.z = 0;
  }
  return editorKeyIcon;
}

// The enemy for a letter, standing still with its feet at 0, 0 and fully there (not fading in).
function editorIconEnemy(char) {
  if (!editorIconEnemies[char]) {
    const enemy = createEnemy(ENEMY_CHARS[char], 0, 0);
    enemy.spawnTimer = 0;
    enemy.pos.x = -enemy.length / 2;
    enemy.pos.y = -enemy.width;
    editorIconEnemies[char] = enemy;
  }
  return editorIconEnemies[char];
}

function editorIconProp(char) {
  if (!editorIconProps[char]) {
    const graphic = createGraphics(TILE_SIZE, TILE_SIZE);
    graphic.noSmooth();
    drawBarrelTile(graphic, 0, 0, char === "q" ? TILE.KEG : TILE.BARREL);
    editorIconProps[char] = graphic;
  }
  return editorIconProps[char];
}

// How many pixels the enemy's picture covers on its longer side, which sets how far it is shrunk.
function editorEnemyPictureSize(enemy) {
  const art = ENEMY_ART[enemy.typeName];
  if (!art || !art.sprite) {
    return Math.max(enemy.length, enemy.width);
  }
  const frame = enemySpriteFrame(enemy, art.sprite, 0);
  const pixelSize = art.sprite.scale || enemy.length / ENEMY_SPRITE_SIZE;
  return Math.max((frame.w || ENEMY_SPRITE_SIZE) * pixelSize, (frame.h || ENEMY_SPRITE_SIZE) * pixelSize);
}

// One thing from the palette as the game draws it, fitted into a size x size square at x, y.
function drawEditorIcon(char, x, y, size) {
  if (!editorArtReady()) {
    drawEditorFlatSwatch(char, x, y, size, 255);
    return;
  }
  if (char === "b" || char === "q") {
    image(editorIconProp(char), x, y, size, size);
  } else if (char === "^" || char === "!") {
    push();
    translate(x, y);
    scale(size / TILE_SIZE);
    drawTrapTile(char === "^" ? "spikes" : "fire", "active", 0, 0, frameCount);
    pop();
  } else if (char === WALL_SPIKE_TOOL) {
    push();
    translate(x, y);
    scale(size / TILE_SIZE);
    image(tileImages.ceiling, 0, 0);
    drawWallSpikes({ x: 0, y: 0, tileSize: TILE_SIZE, wallSpikes: [{ side: "N", col: 0, row: 0 }] });
    pop();
  } else if (SHRINE_CHARS[char] !== undefined) {
    push();
    translate(x + size / 2, y + size / 2);
    scale(size / TILE_SIZE);
    drawShrine({
      kind: SHRINE_CHARS[char],
      x: TILE_SIZE / 2,
      y: TILE_SIZE / 2,
      used: false
    }, frameCount);
    pop();
  } else if (ENEMY_CHARS[char] !== undefined) {
    const enemy = editorIconEnemy(char);
    push();
    translate(x + size / 2, y + size - 1);
    scale(size / editorEnemyPictureSize(enemy));
    drawEnemy(enemy);
    pop();
  } else if (char === PLAYER_START_CHAR) {
    push();
    translate(x, y);
    scale(size / (TILE_SIZE * 2));
    // the tall player rises above the tile it stands on, so the tile is the bottom half of the square
    if (!drawEditorPlayer(TILE_SIZE / 2, TILE_SIZE)) {
      drawEditorFlatSwatch(char, 0, 0, TILE_SIZE * 2, 255);
    }
    pop();
  } else if (char === KEY_CHAR) {
    const key = editorIconKey();
    push();
    translate(x, y);
    scale(size / key.size);
    drawItemDrop(key);
    pop();
  } else if (char === CHEST_CHAR || char === LOCKED_CHEST_CHAR) {
    if (chestSheet === null) {
      drawEditorFlatSwatch(char, x, y, size, 255);
      return;
    }
    if (!editorIconChests[char]) {
      editorIconChests[char] = new Chest(0, 0, char === LOCKED_CHEST_CHAR ? "red" : null);
    }
    push();
    translate(x, y);
    scale(size / editorIconChests[char].size);
    drawChestSprite(editorIconChests[char]);
    pop();
  } else {
    drawEditorTileIcon(char, x, y, size);
  }
}

// A wall, floor, pit, interior wall, door or exit tile, cut from the game's tile pictures.
function drawEditorTileIcon(char, x, y, size) {
  const ts = TILE_SIZE;
  if (char === "#") {
    image(tileImages.ceiling, x, y, size, size);
  } else if (char === ".") {
    image(tileImages.floor, x, y, size, size);
  } else if (char === "x") {
    image(tileImages.interiorWall, x, y, size, size);
  } else if (char === "o") {
    image(tileImages.pit, x, y, size, size, 0, 0, ts, ts); // the first column is pit all round
  } else if (char === DOOR_CHAR || char === ONWARD_DOOR_CHAR) {
    const [col, row] = doorArtCell({ side: "N", closed: char === ONWARD_DOOR_CHAR, index: 0 });
    image(tileImages.door, x, y, size, size, col * ts, row * ts, ts, ts);
  } else if (char === OVERWORLD_EXIT_CHAR) {
    if (editorExitIcon === null) {
      editorExitIcon = createGraphics(ts, ts);
      editorExitIcon.noSmooth();
      editorExitIcon.noStroke();
      drawOverworldExitTile(editorExitIcon, { tileSize: ts, overworldExit: { side: "S" } }, 0, 0);
    }
    image(editorExitIcon, x, y, size, size);
  } else {
    drawEditorFlatSwatch(char, x, y, size, 255);
  }
}

// A flat colored square with a letter, for where there is no art.
function drawEditorFlatSwatch(char, x, y, size, alpha) {
  const color = editorColor(char);
  push();
  stroke(...PALETTE.black, alpha);
  strokeWeight(1);
  fill(...color, alpha);
  rect(x, y, size, size);
  noStroke();
  if (!EDITOR_PLAIN_CHARS.includes(char)) {
    fill(...editorTextColor(color), alpha);
    textAlign(CENTER, CENTER);
    textSize(Math.max(8, Math.floor(size * 0.55)));
    text(char, x + size / 2, y + size / 2 + 1);
  }
  pop();
}

// The room as the game would draw it, kept until the room changes. tint is the tile color of the
// dungeon it is for (or null). room is null when the room could not be built, and the grid then
// falls back to flat colors.
let editorPreview = null;

function freeEditorPreview() {
  if (editorPreview !== null && editorPreview.graphic) {
    editorPreview.graphic.remove();
  }
  editorPreview = null;
}

function getEditorPreview(editor, tint) {
  // A new room starts counting its versions again, so the picture must also know which room it is of.
  const key = editor.version + "|" + (tint ? tint.join(",") : "");
  if (editorPreview !== null && editorPreview.editor === editor && editorPreview.key === key) {
    return editorPreview;
  }
  freeEditorPreview();
  try {
    const room = new TemplateRoom(0, 0, parseRoomTemplate(editor.toTemplate()));
    room.tileTint = tint;
    for (const door of room.doors) {
      room.openDoor(door, 0, 0); // shown open, so a door looks like a door and not a wall
    }
    room.spawnEnemies();
    for (const enemy of room.enemies) {
      enemy.spawnTimer = 0;
    }
    addChestAtSpot(room, "red"); // a dungeon gives the color; red stands in for it here
    addKeyAtSpot(room, "red");
    for (const drop of room.items) {
      drop.bobOffset = 0;
      drop.z = 0;
    }
    editorPreview = { editor, key, room, graphic: buildRoomGraphic(room) };
  } catch (error) {
    editorPreview = { editor, key, room: null, graphic: null };
  }
  return editorPreview;
}

// The tile color of the first dungeon the room is ticked for, so it shows in that dungeon's colors.
function editorPreviewTint(session) {
  const stage = session.stages.findIndex((on) => on);
  return stage >= 0 ? DUNGEON_DEFINITIONS[stage].tileTint || null : null;
}

// The preview, scaled to the grid: tiles, then chests, the player and the enemies on top.
function drawEditorPreview(preview, grid) {
  push();
  translate(grid.x, grid.y);
  scale(grid.cell / TILE_SIZE);
  image(preview.graphic, 0, 0);
  drawWallSpikes(preview.room);
  preview.room.hazardFrame = frameCount; // so the traps cycle: warn, fire, rest
  drawRoomFeatures(preview.room);
  for (const chest of preview.room.chests) {
    drawChestSprite(chest);
  }
  for (const drop of preview.room.items) {
    drawItemDrop(drop);
  }
  const start = preview.room.template.player;
  if (start) {
    drawEditorPlayer(start.col * TILE_SIZE, start.row * TILE_SIZE);
  }
  for (const enemy of preview.room.enemies) {
    drawEnemy(enemy);
  }
  pop();
}

// ---- buttons

// One button. A disabled one is dimmed, one that is on is lit, the main one is green.
function drawEditorButton(widget, pointer) {
  const hover = !widget.disabled && editorPointerIn(pointer, widget);
  push();
  stroke(widget.on || widget.focused ? PALETTE.highlight : PALETTE.slate);
  strokeWeight(widget.on || widget.focused ? 2 : 1);
  let fillColor = PALETTE.charcoal;
  if (widget.primary) {
    fillColor = PALETTE.green;
  } else if (widget.on || hover) {
    fillColor = PALETTE.darkGrey;
  }
  fill(...fillColor, widget.disabled ? 110 : 255);
  rect(widget.x, widget.y, widget.w, widget.h, 4);
  noStroke();
  fill(...(widget.primary ? PALETTE.black : PALETTE.white), widget.disabled ? 110 : 255);
  textAlign(CENTER, CENTER);
  textSize(widget.h >= 40 ? 18 : 16);
  text(widget.label, widget.x + widget.w / 2, widget.y + widget.h / 2);
  pop();
}

// A palette button: the thing as the game draws it, and its name.
function drawEditorPaletteButton(widget, pointer) {
  const hover = !widget.disabled && editorPointerIn(pointer, widget);
  const alpha = widget.disabled ? 90 : 255;
  push();
  stroke(widget.on ? PALETTE.highlight : PALETTE.slate);
  strokeWeight(widget.on ? 3 : 1);
  fill(...(hover ? PALETTE.darkGrey : PALETTE.charcoal), alpha);
  rect(widget.x, widget.y, widget.w, widget.h, 4);
  pop();
  const iconX = widget.x + 4;
  const iconY = widget.y + 6;
  drawEditorIcon(widget.char, iconX, iconY, EDITOR_ICON_SIZE);
  push();
  noStroke();
  if (widget.disabled) {
    fill(...PALETTE.charcoal, 170); // dims the picture too
    rect(iconX, iconY, EDITOR_ICON_SIZE, EDITOR_ICON_SIZE);
  }
  fill(...PALETTE.white, alpha);
  textAlign(LEFT, TOP);
  textSize(10);
  text(widget.label, widget.x + 34, widget.y + 6, 44, 32);
  pop();
}

// A tick box with a name, for a dungeon the room may be used in.
function drawEditorCheckbox(widget, pointer) {
  const hover = editorPointerIn(pointer, widget);
  push();
  stroke(PALETTE.slate);
  strokeWeight(1);
  fill(...(hover ? PALETTE.darkGrey : PALETTE.charcoal));
  rect(widget.x, widget.y, widget.w, widget.h, 4);
  fill(...(widget.on ? PALETTE.green : PALETTE.black));
  rect(widget.x + 6, widget.y + 6, 16, 16, 2);
  noStroke();
  fill(PALETTE.white);
  textAlign(LEFT, CENTER);
  textSize(15);
  text(widget.label, widget.x + 30, widget.y + widget.h / 2);
  pop();
}

function drawEditorWidgets(layout, pointer) {
  for (const widget of layout.widgets) {
    if (widget.id.startsWith("pal:")) {
      drawEditorPaletteButton(widget, pointer);
    } else if (widget.checkbox) {
      drawEditorCheckbox(widget, pointer);
    } else {
      drawEditorButton(widget, pointer);
    }
  }
}

function drawEditorTestLoadout(session, layout, pointer) {
  push();
  fill(...PALETTE.black, 220);
  noStroke();
  rect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const x = 300;
  const y = 170;
  const w = 680;
  const h = 392;
  fill(PALETTE.panel);
  stroke(PALETTE.slate);
  strokeWeight(2);
  rect(x, y, w, h, 8);
  noStroke();
  fill(PALETTE.white);
  textAlign(LEFT, CENTER);
  textStyle(BOLD);
  textSize(24);
  text("PLAY TEST LOADOUT", x + 24, y + 28);
  textStyle(NORMAL);
  textSize(15);
  fill(PALETTE.hint);
  text("Class", x + 24, y + 62);
  text("Weapon", x + 24, y + 130);
  drawEditorWidgets({
    widgets: layout.widgets.filter((widget) =>
      widget.id === "test-loadout-close"
      || widget.id.startsWith("test-class:")
      || widget.id.startsWith("test-weapon:")
      || widget.id === "test-all-skills")
  }, pointer);
  pop();
}

// ---- the room

// The room, as the game draws it when it can, otherwise as flat colors with letters.
function drawEditorGrid(session, grid, pointer) {
  const { editor } = session;
  push();
  const preview = editorArtReady() ? getEditorPreview(editor, editorPreviewTint(session)) : null;
  if (preview !== null && preview.room !== null) {
    drawEditorPreview(preview, grid);
  } else {
    noStroke();
    for (let row = 0; row < grid.rows; row++) {
      for (let col = 0; col < grid.cols; col++) {
        drawEditorFlatSwatch(editor.grid[row][col], grid.x + col * grid.cell, grid.y + row * grid.cell, grid.cell, 255);
      }
    }
  }
  // an enemy route, in the order its pathing enemy walks it
  stroke(PALETTE.frost);
  strokeWeight(2);
  for (const route of editor.validPatrols()) {
    for (let i = 1; i < route.length; i++) {
      line(grid.x + (route[i - 1].col + 0.5) * grid.cell, grid.y + (route[i - 1].row + 0.5) * grid.cell,
        grid.x + (route[i].col + 0.5) * grid.cell, grid.y + (route[i].row + 0.5) * grid.cell);
    }
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(Math.max(8, Math.floor(grid.cell * 0.35)));
    route.forEach((stop, i) => {
      const x = grid.x + (stop.col + 0.5) * grid.cell;
      const y = grid.y + (stop.row + 0.5) * grid.cell;
      fill(...PALETTE.black, 190);
      ellipse(x, y, grid.cell * 0.52, grid.cell * 0.52);
      fill(PALETTE.frost);
      text(String(i + 1), x, y);
    });
    stroke(PALETTE.frost);
    strokeWeight(2);
  }
  if (session.pathStart !== null) {
    noFill();
    stroke(PALETTE.highlight);
    strokeWeight(3);
    ellipse(grid.x + (session.pathStart.col + 0.5) * grid.cell,
      grid.y + (session.pathStart.row + 0.5) * grid.cell, grid.cell * 0.85, grid.cell * 0.85);
  }
  // faint lines between the tiles, so it is easy to see where a click will land
  if (grid.cell >= 14) {
    stroke(...PALETTE.black, 45);
    strokeWeight(1);
    for (let col = 1; col < grid.cols; col++) {
      line(grid.x + col * grid.cell, grid.y, grid.x + col * grid.cell, grid.y + grid.rows * grid.cell);
    }
    for (let row = 1; row < grid.rows; row++) {
      line(grid.x, grid.y + row * grid.cell, grid.x + grid.cols * grid.cell, grid.y + row * grid.cell);
    }
  }
  // the outline of the room, and the placement footprint under the mouse
  noFill();
  stroke(PALETTE.slate);
  strokeWeight(2);
  rect(grid.x, grid.y, grid.cols * grid.cell, grid.rows * grid.cell);
  const col = Math.floor((pointer.x - grid.x) / grid.cell);
  const row = Math.floor((pointer.y - grid.y) / grid.cell);
  if (pointer.x >= grid.x && pointer.y >= grid.y && col < grid.cols && row < grid.rows) {
    const footprint = session.eraser || session.pathMode
      ? { cols: 1, rows: 1 }
      : editorPlacementFootprint(session.selected);
    const w = footprint.cols * grid.cell;
    const h = footprint.rows * grid.cell;
    noFill();
    stroke(PALETTE.white);
    strokeWeight(2);
    rect(grid.x + (col + 0.5) * grid.cell - w / 2,
      grid.y + (row + 0.5) * grid.cell - h / 2, w, h);
  }
  pop();
}

// Cuts text into lines that fit in a width, with the text size set already.
function wrapEditorText(content, maxWidth) {
  const lines = [];
  let line = "";
  for (const word of content.split(" ")) {
    const attempt = line === "" ? word : line + " " + word;
    if (line !== "" && textWidth(attempt) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = attempt;
    }
  }
  if (line !== "") {
    lines.push(line);
  }
  return lines;
}

// The problems with the room (red), then the tips (yellow), one after another down the panel.
function drawEditorProblems(session, x, y, w) {
  const problems = session.problems();
  const tips = session.tips();
  push();
  noStroke();
  textAlign(LEFT, TOP);
  let lineY = y;
  textSize(16);
  if (problems.length === 0) {
    fill(PALETTE.green);
    text("No problems. This room can be used.", x, lineY, w, 40);
    lineY += 44;
  } else {
    fill(PALETTE.hurtRed);
    text(problems.length === 1 ? "1 problem" : problems.length + " problems", x, lineY);
    lineY += 24;
    lineY = drawEditorNotes(problems, x, lineY, w, PALETTE.silver);
  }
  if (tips.length > 0) {
    fill(PALETTE.prompt);
    textSize(16);
    text(tips.length === 1 ? "1 tip" : tips.length + " tips", x, lineY + 4);
    drawEditorNotes(tips, x, lineY + 28, w, PALETTE.silver);
  }
  pop();
}

// Each note wrapped under the one before, stopping at the bottom of the panel. Returns the next y.
function drawEditorNotes(notes, x, y, w, color) {
  textSize(13);
  fill(color);
  let lineY = y;
  for (const note of notes) {
    const lines = wrapEditorText(note, w - 4);
    if (lineY + lines.length * 15 > 650) {
      text("...", x, lineY);
      return lineY + 15;
    }
    for (const line of lines) {
      text(line, x, lineY);
      lineY += 15;
    }
    lineY += 5;
  }
  return lineY;
}

// ---- help

// The help for the button the mouse has rested on, in a box beside the mouse.
function drawEditorTooltip(session, layout, pointer) {
  const id = session.tooltipId();
  if (id === null) {
    return;
  }
  const widget = layout.widgets.find((w) => w.id === id);
  if (!widget) {
    return;
  }
  const isItem = id.startsWith("pal:");
  let title;
  let paragraphs;
  if (isItem) {
    const help = editorItemHelp(widget.char);
    title = help.title;
    paragraphs = [[help.what, PALETTE.white], ["How to use it: " + help.use, PALETTE.silver], ...help.facts.map((f) => [f, PALETTE.prompt])];
    if (widget.disabled) {
      paragraphs.unshift([widget.disabledReason, PALETTE.hurtRed]);
    }
  } else {
    const help = editorWidgetHelp(id);
    title = help.title;
    paragraphs = [[help.text, PALETTE.white]];
  }
  const w = EDITOR_TOOLTIP_WIDTH;
  const inner = w - 24;
  const textLeft = isItem ? 64 : 12;
  push();
  textSize(13);
  const wrapped = paragraphs.map(([content, color]) => [wrapEditorText(content, inner), color]);
  let h = 14 + 26 + (isItem ? 12 : 0);
  for (const [lines] of wrapped) {
    h += lines.length * 16 + 6;
  }
  h += 8;
  let x = pointer.x + 18;
  if (x + w > 1272) {
    x = pointer.x - w - 14;
  }
  const y = Math.max(8, Math.min(pointer.y + 14, 712 - h));
  stroke(PALETTE.highlight);
  strokeWeight(1);
  fill(...PALETTE.panel, 247);
  rect(x, y, w, h, 6);
  noStroke();
  if (isItem) {
    fill(...PALETTE.black, 120);
    rect(x + 10, y + 10, 46, 46, 4);
    drawEditorIcon(widget.char, x + 12, y + 12, 42);
  }
  fill(PALETTE.highlight);
  textAlign(LEFT, TOP);
  textStyle(BOLD);
  textSize(17);
  text(title, x + textLeft, y + 12);
  textStyle(NORMAL);
  textSize(13);
  let lineY = y + (isItem ? 62 : 40);
  for (const [lines, color] of wrapped) {
    fill(color);
    for (const line of lines) {
      text(line, x + 12, lineY);
      lineY += 16;
    }
    lineY += 6;
  }
  pop();
}

// ---- the screens

function drawEditorScreen(session, pointer) {
  const layout = editorLayout(session);
  const { editor } = session;
  push();
  background(...PALETTE.panel);
  if (session.testLoadoutOpen) {
    drawEditorTestLoadout(session, layout, pointer);
    pop();
    return;
  }
  noStroke();
  fill(PALETTE.white);
  textAlign(LEFT, CENTER);
  textStyle(BOLD);
  textSize(18);
  text("ROOM EDITOR", 12, 28);
  textStyle(NORMAL);

  // the name box, with the name highlighted when the next key replaces it, or a blinking cursor
  const nameBox = layout.widgets.find((w) => w.id === "name");
  stroke(session.nameFocused ? PALETTE.highlight : PALETTE.slate);
  strokeWeight(session.nameFocused ? 2 : 1);
  fill(PALETTE.black);
  rect(nameBox.x, nameBox.y, nameBox.w, nameBox.h, 4);
  noStroke();
  fill(PALETTE.white);
  textSize(20);
  textAlign(LEFT, CENTER);
  if (session.nameSelected) {
    fill(...PALETTE.blue, 180); // the whole name is selected: typing replaces it
    rect(nameBox.x + 6, nameBox.y + 6, Math.min(nameBox.w - 12, textWidth(editor.name) + 8), nameBox.h - 12, 2);
    fill(PALETTE.white);
  }
  const caret = session.nameFocused && !session.nameSelected && Math.floor(frameCount / 30) % 2 === 0 ? "|" : "";
  text(editor.name + caret, nameBox.x + 10, nameBox.y + nameBox.h / 2);

  fill(PALETTE.hint);
  textSize(15);
  textAlign(CENTER, CENTER);
  text(editor.cols + " wide", 806, 28);
  text(editor.rows + " tall", 942, 28);
  textAlign(LEFT, TOP);
  textSize(16);
  text("Use in dungeons:", 1056, 308);
  if (session.isDirty()) {
    fill(PALETTE.prompt);
    textAlign(RIGHT, CENTER);
    textSize(15);
    text("unsaved changes", 1268, 28);
  }

  drawEditorGrid(session, layout.grid, pointer);
  drawEditorWidgets(layout, pointer);
  drawEditorProblems(session, 1056, 470, 212);

  noStroke();
  textAlign(CENTER, CENTER);
  if (session.message !== "") {
    fill(PALETTE.prompt);
    textSize(18);
    text(session.message, 612, 688);
  } else if (session.pathMode) {
    fill(PALETTE.hint);
    textSize(15);
    text("Enemy path: click walkable tiles in order. Click another pathing enemy to switch; right-click one to clear. Esc: finish.",
      612, 688);
  } else {
    fill(PALETTE.hint);
    textSize(15);
    text("Click or drag to paint   Click a pathing enemy to draw its path   Right-click or E: erase   Ctrl+Z / Ctrl+Y: undo, redo   Ctrl+S: save   Esc: back",
      612, 688);
  }
  drawEditorTooltip(session, layout, pointer);
  pop();
}

// The list of rooms: yours first, then the ones that come with the game.
function drawEditorLibrary(session, pointer) {
  const layout = editorLibraryLayout(session);
  const rows = session.libraryRows();
  push();
  background(...PALETTE.panel);
  noStroke();
  fill(PALETTE.white);
  textAlign(LEFT, CENTER);
  textStyle(BOLD);
  textSize(28);
  text("Rooms", EDITOR_LIBRARY_AREA.x, 60);
  textStyle(NORMAL);
  textSize(15);
  fill(PALETTE.hint);
  text("Yours can be changed. A room that comes with the game opens as a copy.", EDITOR_LIBRARY_AREA.x + 110, 62);

  for (const place of layout.rows) {
    const row = rows[place.index];
    const chosen = place.index === session.libraryIndex;
    const hover = editorPointerIn(pointer, place);
    stroke(chosen ? PALETTE.highlight : PALETTE.slate);
    strokeWeight(chosen ? 2 : 1);
    fill(...(chosen || hover ? PALETTE.darkGrey : PALETTE.charcoal));
    rect(place.x, place.y, place.w, place.h, 4);
    noStroke();
    textAlign(LEFT, CENTER);
    textSize(18);
    fill(PALETTE.white);
    text(row.name, place.x + 14, place.y + place.h / 2);
    textSize(15);
    fill(PALETTE.hint);
    text(row.role, place.x + 330, place.y + place.h / 2);
    text(row.size, place.x + 420, place.y + place.h / 2);
    if (row.source === "mine") {
      fill(PALETTE.green);
      text("yours", place.x + 500, place.y + place.h / 2);
      const used = row.stages.map((on, i) => (on ? "D" + (i + 1) : null)).filter((label) => label !== null);
      fill(PALETTE.silver);
      text(used.length > 0 ? "in " + used.join(" ") : "in no dungeon", place.x + 580, place.y + place.h / 2);
      if (!row.usable) {
        fill(PALETTE.hurtRed);
        text("has problems", place.x + 730, place.y + place.h / 2);
      }
    } else {
      fill(PALETTE.slate);
      text("built in", place.x + 500, place.y + place.h / 2);
    }
  }
  if (rows.length > layout.rows.length) {
    fill(PALETTE.hint);
    textAlign(RIGHT, CENTER);
    textSize(14);
    text((session.libraryIndex + 1) + " of " + rows.length, EDITOR_LIBRARY_AREA.x + EDITOR_LIBRARY_AREA.w, 92);
  }
  drawEditorButton({ ...layout.back, label: "Back to editor" }, pointer);

  textAlign(CENTER, CENTER);
  noStroke();
  if (session.message !== "") {
    fill(PALETTE.prompt);
    textSize(18);
    text(session.message, 612, 688);
  } else {
    fill(PALETTE.hint);
    textSize(15);
    text("Up/Down or click: choose   Enter or click: open   Delete or right-click: delete yours   Esc: back", 612, 688);
  }
  pop();
}
