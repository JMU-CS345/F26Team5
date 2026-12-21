// The game menu: a wooden panel with tabs for the inventory, the party, the map and the system
// actions. Reads the model, never changes it. Load after ui-manager.js, hotbar-view.js and
// inventory-view.js.

function drawMenuFrame(tab) {
  push();
  noStroke();
  fill(0, 0, 0, 170);
  rect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawWoodBox(MENU_PANEL, false, PALETTE.wood);
  // the darker board the tabs' contents sit on
  noStroke();
  fill(...PALETTE.woodDark);
  rect(MENU_PANEL.x + 12, 108, MENU_PANEL.w - 24, MENU_PANEL.y + MENU_PANEL.h - 120, 4);
  for (const header of menuTabRects()) {
    const shown = header.id === tab;
    drawWoodBox(header, shown, shown ? PALETTE.woodDark : PALETTE.wood);
    noStroke();
    fill(...(shown ? PALETTE.highlight : PALETTE.parchment));
    textAlign(CENTER, CENTER);
    textSize(22);
    text(header.label, header.x + header.w / 2, header.y + header.h / 2);
  }
  pop();
}

// One member's card on the party tab.
function drawPartyColumn(player, index) {
  const member = player.party.members[index];
  const box = partyColumnRect(index);
  const { x, y, w } = box;
  const abilities = CHARACTER_ABILITIES[member.id];
  push();
  drawWoodBox(box, index === player.party.activeIndex, PALETTE.wood);
  drawMemberPortrait(player, member, x + 14, y + 14, 64);
  noStroke();
  textAlign(LEFT, TOP);
  fill(...PALETTE.parchment);
  textSize(24);
  text(member.name, x + 90, y + 16);
  drawElementIcon(member.element, x + 98, y + 56, 16);
  noStroke();
  fill(...PALETTE.parchment);
  textSize(15);
  text(member.element + ", " + (member.weaponType === "melee" ? "melee weapons" : "staffs"),
    x + 114, y + 48);

  text(member.isDown() ? "Down" : "HP " + formatStat(member.health) + "/" + formatStat(member.maxHealth),
    x + 14, y + 92);
  text("Energy " + Math.floor(member.energy) + "/" + member.maxEnergy, x + 154, y + 92);

  drawItemSprite(member.weapon, x + 14, y + 122, 32);
  noStroke();
  fill(...PALETTE.parchment);
  text(member.weapon.name, x + 54, y + 120);
  text("Damage " + formatStat(weaponDamageFor(player, member.weapon, member)), x + 54, y + 140);

  const columns = [["Base", "base"], ["Levels", "levels"], ["Relics", "relics"], ["Buffs", "buffs"],
    ["Total", "total"]];
  const columnX = (i) => x + 92 + i * 47;
  textSize(13);
  textAlign(RIGHT, TOP);
  columns.forEach(([label], i) => {
    fill(...PALETTE.silver);
    text(label, columnX(i), y + 180);
  });
  getStatBreakdown(member).forEach((row, r) => {
    const rowY = y + 204 + r * 24;
    textAlign(LEFT, TOP);
    fill(...PALETTE.parchment);
    textSize(16);
    text(row.stat.toUpperCase(), x + 14, rowY);
    textAlign(RIGHT, TOP);
    columns.forEach(([, key], i) => {
      fill(...(key === "total" ? PALETTE.highlight : PALETTE.parchment));
      text(formatStat(row[key]), columnX(i), rowY);
    });
  });

  const worn = getSetBonus(member.loadout);
  textAlign(LEFT, TOP);
  fill(...PALETTE.parchment);
  textSize(15);
  text("Relic set " + worn.pieces + "/4", x + 14, y + 294);
  if (worn.pieces >= 2) {
    text("ATK +" + worn.atkPercent + "%" + (worn.ancestralEcho ? ", Ancestral Echo" : ""),
      x + 14, y + 314);
  }
  text("Skill: " + abilities.skill.name, x + 14, y + 352);
  text("Burst: " + abilities.burst.name + " (" + abilities.burst.cost + " energy)", x + 14, y + 374);
  pop();
}

// The button under a team card. picked is where the keyboard is.
function drawTeamSwap(slot, benched, canSwap, picked, benchCount = 1) {
  const button = teamSwapRect(slot);
  push();
  drawWoodBox(button, canSwap && picked, PALETTE.woodDark);
  drawElementIcon(benched.element, button.x + 20, button.y + button.h / 2, 16);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(16);
  fill(...(!canSwap ? PALETTE.grey : picked ? PALETTE.highlight : PALETTE.parchment));
  text(benchCount > 1 ? "Change (" + benchCount + " on the bench)" : "Swap for " + benched.name,
    button.x + button.w / 2, button.y + button.h / 2);
  pop();
}

// The roster picker: the bench as a paged grid, so four characters or sixty fit. picker is
// { slot, cursor } (see UIManager.openPicker).
function drawRosterPicker(player, bench, picker) {
  const page = rosterPageOf(picker.cursor);
  const pages = rosterPageCount(bench.length);
  push();
  noStroke();
  fill(0, 0, 0, 190);
  rect(MENU_PANEL.x + 12, 108, MENU_PANEL.w - 24, MENU_PANEL.h - 120, 4);
  fill(...PALETTE.highlight);
  textAlign(LEFT, TOP);
  textSize(24);
  text("Who takes " + player.party.members[picker.slot].name + "'s place?", 190, 118);
  for (let cell = 0; cell < ROSTER_PER_PAGE; cell++) {
    const index = page * ROSTER_PER_PAGE + cell;
    if (index >= bench.length) {
      break;
    }
    const member = bench[index];
    const box = rosterCellRect(cell);
    drawWoodBox(box, index === picker.cursor, PALETTE.wood);
    drawMemberPortrait(player, member, box.x + 8, box.y + 8, 48);
    drawElementIcon(member.element, box.x + box.w - 22, box.y + 22, 16);
    noStroke();
    fill(...PALETTE.parchment);
    textAlign(LEFT, TOP);
    textSize(17);
    text(member.name, box.x + 8, box.y + 62, box.w - 12);
    textSize(13);
    text(member.element + ", " + (member.weaponType === "melee" ? "melee" : "staff"), box.x + 8, box.y + 86);
  }
  const buttons = rosterPageButtons();
  for (const [key, label] of [["prev", "< Page"], ["next", "Page >"]]) {
    drawWoodBox(buttons[key], false, PALETTE.woodDark);
    noStroke();
    fill(...PALETTE.parchment);
    textAlign(CENTER, CENTER);
    textSize(16);
    text(label, buttons[key].x + buttons[key].w / 2, buttons[key].y + buttons[key].h / 2);
  }
  textAlign(CENTER, CENTER);
  textSize(15);
  text("Page " + (page + 1) + " of " + pages + "   Arrows move, Q/E turn the page, Enter picks, Esc goes back",
    MENU_PANEL.x + MENU_PANEL.w / 2, rosterPageButtons().prev.y + 17);
  pop();
}

// canSwap is true out in the overworld, the only place the team can change. teamSlot is the card the
// keyboard is on.
function drawPartyTab(player, canSwap, teamSlot, picker = null) {
  const bench = player.party.bench();
  const [benched] = bench;
  player.party.members.forEach((member, i) => {
    drawPartyColumn(player, i);
    if (benched) {
      drawTeamSwap(i, benched, canSwap, i === teamSlot, bench.length);
    }
  });
  if (picker !== null) {
    drawRosterPicker(player, bench, picker);
    return;
  }
  const buffs = getBuffLines(player);
  push();
  noStroke();
  fill(...PALETTE.parchment);
  textAlign(LEFT, TOP);
  textSize(15);
  text(buffs.length === 0 ? "No buffs running." : "Buffs: " + buffs.join("   "), 170, 604, 940);
  text((benched ? "On the bench: " + (bench.length > 1 ? bench.length + " characters. " : benched.name
    + " (" + benched.element + "). ") : "Nobody is on the bench. ")
    + (canSwap ? "W/S pick a card, Enter or click swaps." : "Change the team in the overworld."),
  170, 626, 940);
  pop();
}

function drawMapTab(run) {
  const story = run.storyProgress;
  push();
  noStroke();
  textAlign(LEFT, TOP);
  fill(...PALETTE.highlight);
  textSize(26);
  text("Regions", 190, 136);
  text("Endgame", 670, 136);
  run.getRegions().forEach((region, i) => {
    const box = { x: 190, y: 184 + i * 84, w: 420, h: 72 };
    drawWoodBox(box, region.current, PALETTE.wood);
    noStroke();
    fill(...(region.unlocked ? PALETTE.parchment : PALETTE.grey));
    textSize(22);
    text(region.unlocked ? region.name : "Locked region", box.x + 16, box.y + 12);
    textSize(15);
    const boss = story.bossesBeaten.includes(region.index) ? "Boss beaten" : "Boss alive";
    let status = "Beat the boss before it to unlock";
    if (region.unlocked) {
      status = boss + (region.current ? "   You are here" : "   Travel from a waypoint");
    }
    text(status, box.x + 16, box.y + 44);
  });

  fill(...PALETTE.parchment);
  textSize(18);
  text(story.mainRunCleared ? "The Archmage is beaten." : "The Archmage still waits.", 670, 184);
  fill(...PALETTE.highlight);
  textSize(22);
  text("Chaos Spire", 670, 230);
  fill(...PALETTE.parchment);
  textSize(18);
  if (!story.mainRunCleared) {
    text("Locked. Beat the Archmage to open it.", 670, 266);
  } else {
    SPIRE_FLOORS.forEach((def, i) => {
      const stars = getSpireStars(story, i + 1);
      text("Floor " + (i + 1) + "   " + "★".repeat(stars) + "☆".repeat(SPIRE_MAX_STARS - stars),
        670, 266 + i * 34);
    });
    text("Enter it from the first region.", 670, 376);
  }
  pop();
}

// menu is the Menu of system actions, and message a line under it, such as how a save went.
function drawSystemTab(menu, message) {
  push();
  textAlign(CENTER, CENTER);
  menu.items.forEach((item, i) => {
    const row = systemRowRect(i);
    const picked = i === menu.selected;
    drawWoodBox(row, picked, PALETTE.wood);
    noStroke();
    fill(...(item.disabled ? PALETTE.grey : picked ? PALETTE.highlight : PALETTE.parchment));
    textSize(24);
    text(item.label, row.x + row.w / 2, row.y + row.h / 2);
  });
  noStroke();
  fill(...PALETTE.parchment);
  textSize(18);
  text(message, CANVAS_WIDTH / 2, systemRowRect(menu.items.length).y + 16);
  pop();
}

// view is what drawInventoryTab takes, plus systemMenu and message.
function drawMenuOverlay(run, view) {
  const { ui } = view;
  drawMenuFrame(ui.tab);
  if (ui.tab === "inventory") {
    drawInventoryTab(run.player.inventory, run.player, view);
  } else if (ui.tab === "party") {
    drawPartyTab(run.player, run.inOverworld() && !run.player.isDead(), ui.teamSlot, ui.picker);
  } else if (ui.tab === "map") {
    drawMapTab(run);
  } else {
    drawSystemTab(view.systemMenu, view.message);
  }
  push();
  noStroke();
  fill(...PALETTE.parchment);
  textAlign(RIGHT, BOTTOM);
  textSize(13);
  text("Q/E: tabs   Tab or Esc: close", MENU_PANEL.x + MENU_PANEL.w - 24, MENU_PANEL.y + MENU_PANEL.h - 14);
  pop();
  drawMenuIcons(ui.tab, { x: view.pointerX, y: view.pointerY });
}
