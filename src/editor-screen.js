// Connects the room editor to the sketch: opening and closing it, the mouse and the keyboard, copying
// the export text, and Play Test. What the editor does is in editor-input.js; how it looks is in
// editor-view.js. Load this just before sketch.js.

let editorSession = null; // the editing session while the room editor is open
let editorPainting = null; // "paint" or "erase" while a mouse button is held down on the grid
let editorTest = null; // while Play Test runs: { run, room, template, previousRun, cleared }

// The editor opens from the title screen.
function openRoomEditor() {
  if (!game.openEditor()) {
    return;
  }
  editorSession = new EditorSession(getBrowserStorage());
  editorPainting = null;
}

function closeRoomEditor() {
  endEditorTest();
  freeEditorPreview();
  game.closeEditor();
  editorSession = null;
  editorPainting = null;
}

// ---- drawing

// One frame of the editor screen, or of Play Test.
function drawEditorFrame() {
  if (editorTest !== null) {
    updateEditorTest();
    return;
  }
  if (editorSession === null) {
    return;
  }
  editorSession.tick();
  const pointer = canvasPointer();
  if (editorSession.mode === "library") {
    drawEditorLibrary(editorSession, pointer);
  } else {
    editorSession.updateHover(editorPainting === null ? editorHit(editorLayout(editorSession), pointer.x, pointer.y) : null);
    drawEditorScreen(editorSession, pointer);
  }
}

// ---- mouse

function editorMousePressed() {
  if (editorTest !== null || editorSession === null) {
    return;
  }
  const session = editorSession;
  const pointer = canvasPointer();
  const rightButton = mouseButton === RIGHT;
  if (session.mode === "library") {
    const hit = editorLibraryHit(session, pointer.x, pointer.y);
    if (hit === "back") {
      session.mode = "edit";
    } else if (hit !== null) {
      session.libraryIndex = hit;
      if (rightButton) {
        session.deleteLibraryRow(hit);
      } else {
        session.openLibraryRow(hit);
      }
    }
    return;
  }
  const hit = editorHit(editorLayout(session), pointer.x, pointer.y);
  if (hit === null) {
    session.nameFocused = false;
  } else if (hit.type === "cell") {
    const char = session.editor.cellAt(hit.col, hit.row);
    if (session.pathMode || (!rightButton && !session.eraser && isPathingEnemyChar(char))) {
      session.patrolCell(hit.col, hit.row, rightButton);
    } else {
      session.pressCell(hit.col, hit.row, rightButton);
      editorPainting = rightButton ? "erase" : "paint";
    }
  } else if (!rightButton) {
    runEditorEffect(session.handleWidget(hit.id));
  }
}

function editorMouseDragged() {
  if (editorPainting === null || editorSession === null) {
    return;
  }
  const pointer = canvasPointer();
  const hit = editorHit(editorLayout(editorSession), pointer.x, pointer.y);
  if (hit !== null && hit.type === "cell") {
    editorSession.dragCell(hit.col, hit.row, editorPainting === "erase");
  }
}

function editorMouseReleased() {
  if (editorPainting !== null && editorSession !== null) {
    editorSession.releaseStroke();
  }
  editorPainting = null;
}

// ---- keyboard

// Returns true when the key meant something to the editor (so the page should leave it alone).
function editorKeyPressed(key, keyCode) {
  if (editorTest !== null) {
    return editorTestKey(key, keyCode);
  }
  if (editorSession === null) {
    return false;
  }
  const result = editorSession.handleKey({
    key,
    keyCode,
    ctrl: keyIsDown(CONTROL) || keyIsDown(91) || keyIsDown(93) || keyIsDown(224), // Ctrl, or Cmd on a Mac
    shift: keyIsDown(SHIFT)
  });
  runEditorEffect(result.effect);
  return result.handled;
}

// What the session asked the sketch to do: copy text, test the room, or go back to the title.
function runEditorEffect(effect) {
  if (!effect) {
    return;
  }
  if (effect.type === "back") {
    closeRoomEditor();
  } else if (effect.type === "copy") {
    copyEditorText(effect);
  } else if (effect.type === "test") {
    startEditorTest(effect.template, effect.loadout);
  }
}

// ---- copying the export text

// Puts text on the clipboard. Returns whether it worked (some pages may not use the clipboard).
async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (error) {
    // fall through to the older way
  }
  try {
    const box = document.createElement("textarea");
    box.value = text;
    box.style.cssText = "position:fixed;left:-1000px;top:0;opacity:0;";
    document.body.appendChild(box);
    box.select();
    const copied = document.execCommand("copy");
    box.remove();
    return copied;
  } catch (error) {
    return false;
  }
}

// Copies the export text, or saves it as a file when the clipboard is not allowed.
async function copyEditorText(effect) {
  const session = editorSession;
  const copied = await copyTextToClipboard(effect.text);
  if (copied) {
    session.say("Copied. Paste it into the ROOM_TEMPLATES list in room-templates.js.");
  } else {
    saveStrings(effect.text.split("\n"), effect.filename.replace(/\.txt$/, ""), "txt");
    session.say("The clipboard is not available, so it was saved as " + effect.filename + ".");
  }
}

// ---- Play Test

// Plays the room as drawn: a real run in a room with no neighbors, with a throwaway profile, so
// nothing done here touches the saved experience, gold or game.
function startEditorTest(template, loadout = null) {
  // Trying again keeps the run that was there before the first test, to put back at the end.
  const previousRun = editorTest !== null ? editorTest.previousRun : run;
  if (editorTest !== null) {
    freeEditorTestPicture(editorTest.room);
  }
  const room = buildEditorTestRoom(template, ROOM_X, ROOM_Y);
  const testRun = new Run(
    { start: room, rooms: [room], entryPoint: () => room.getPlayerSpawn(), name: "Play Test" },
    game.selectedModel || PLAYER_MODEL_NAMES[0], game.appearance || makeAppearance(),
    null, null, null, new Profile()
  );
  const party = testRun.player.party;
  // Brings a character out, taking the last team slot first if they were on the bench.
  const bringOut = (member) => {
    if (!party.members.includes(member)) {
      party.replace(party.members.length - 1, member.id);
    }
    party.activeIndex = party.members.indexOf(member);
  };
  if (loadout && party.member(loadout.character)) {
    bringOut(party.member(loadout.character));
  }
  if (loadout && Object.hasOwn(WEAPON_DEFS, loadout.weapon)) {
    // The weapon goes to the chosen character, or to one who can use it, who then steps out.
    const weapon = createWeapon(loadout.weapon);
    const wielder = party.wielderFor(weapon);
    wielder.equip(weapon);
    bringOut(wielder);
    testRun.player.resetAttack();
  }
  if (template.role === "chest") {
    testRun.player.inventory.add(createKey("red")); // so the chest can be opened
  }
  editorTest = { run: testRun, room, template, previousRun, loadout, cleared: false };
  run = testRun; // the HUD and the draw code read the current run
  clearDyingEnemies();
  worldFrame = 0;
}

// Frees the picture of the room that was played, so tests do not pile up pictures.
function freeEditorTestPicture(room) {
  const cached = roomGraphics.get(room);
  if (cached) {
    cached.graphic.remove();
    roomGraphics.delete(room);
  }
}

// Back to the editor. The room's picture is freed, and the real run (if any) is put back.
function endEditorTest() {
  if (editorTest === null) {
    return;
  }
  freeEditorTestPicture(editorTest.room);
  run = editorTest.previousRun;
  editorTest = null;
  clearDyingEnemies();
}

// The keys of Play Test: Esc goes back to the editor, Enter tries again after dying, and the swap,
// jump and dodge keys work as in the game.
function editorTestKey(key, keyCode) {
  const testRun = editorTest.run;
  if (keyCode === 9) {
    return true; // the browser would move the focus off the game
  }
  if (keyCode === ESCAPE) {
    endEditorTest();
    return true;
  }
  if (testRun.player.showDeathScreen()) {
    if (keyCode === ENTER) {
      startEditorTest(editorTest.template, editorTest.loadout);
      return true;
    }
    return false;
  }
  const action = bindings.getAction(keyCode);
  if (MEMBER_ACTIONS.includes(action)) {
    testRun.player.swapCharacter(MEMBER_ACTIONS.indexOf(action));
  } else if (action === "jump") {
    testRun.player.jump();
  } else if (action === "dodge") {
    testRun.player.dodge(getMoveDirection(keyIsDown, bindings));
  } else {
    return false;
  }
  return true;
}

// One frame of Play Test: the same steps as the game's own loop, for a room on its own.
function updateEditorTest() {
  const testRun = editorTest.run;
  const dead = [];
  if (!testRun.player.showDeathScreen()) {
    const facing = testRun.player.facingVector();
    if (!testRun.feel.consumeHitstop()) {
      dead.push(...testRun.update({
        move: getMoveDirection(keyIsDown, bindings),
        fire: getFireDirection(keyIsDown, bindings, facing),
        melee: isAnyKeyDown(keyIsDown, bindings.keys.melee),
        strafe: isAnyKeyDown(keyIsDown, bindings.keys.strafe),
        skill: isAnyKeyDown(keyIsDown, bindings.keys.elementalSkill),
        burst: isAnyKeyDown(keyIsDown, bindings.keys.elementalBurst),
        frozen: false,
        halted: false
      }));
      for (const name of new Set(testRun.sounds)) {
        gameAudio.playSfx(name);
      }
      worldFrame++;
      testRun.effects.update();
    }
    testRun.feel.update();
  }
  for (const enemy of dead) {
    startEnemyDeath(enemy);
  }
  const center = testRun.player.getCenter();
  camera.follow(center.x, center.y, testRun.room);
  if (testRun.room.cleared) {
    editorTest.cleared = true;
  }
  drawRunScene(testRun, true);
  drawEditorTestOverlay(testRun);
}

// The words over Play Test: how to leave, and how it is going.
function drawEditorTestOverlay(testRun) {
  push();
  noStroke();
  textAlign(CENTER, CENTER);
  fill(...PALETTE.black, 170);
  rect(width / 2 - 250, HUD.strip.y - 36, 500, 28, 4); // just over the strip
  fill(PALETTE.hint);
  textSize(16);
  text("PLAY TEST   Esc: back to the editor", width / 2, HUD.strip.y - 22);
  if (testRun.player.showDeathScreen()) {
    fill(...PALETTE.black, 170);
    rect(0, height / 2 - 60, width, 120);
    fill(PALETTE.hurtRed);
    textSize(40);
    text("You died", width / 2, height / 2 - 20);
    fill(PALETTE.white);
    textSize(20);
    text("Enter: try the room again   Esc: back to the editor", width / 2, height / 2 + 30);
  } else if (editorTest.cleared) {
    fill(PALETTE.green);
    textSize(24);
    text("Room cleared!", width / 2, 90);
  }
  pop();
}
