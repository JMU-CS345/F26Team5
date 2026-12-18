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
function drawTeamSwap(slot, benched, canSwap, picked) {
  const button = teamSwapRect(slot);
  push();
  drawWoodBox(button, canSwap && picked, PALETTE.woodDark);
  drawElementIcon(benched.element, button.x + 20, button.y + button.h / 2, 16);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(16);
  fill(...(!canSwap ? PALETTE.grey : picked ? PALETTE.highlight : PALETTE.parchment));
  text("Swap for " + benched.name, button.x + button.w / 2, button.y + button.h / 2);
  pop();
}

// canSwap is true out in the overworld, the only place the team can change. teamSlot is the card the
// keyboard is on.
function drawPartyTab(player, canSwap, teamSlot) {
  const [benched] = player.party.bench();
  player.party.members.forEach((member, i) => {
    drawPartyColumn(player, i);
    drawTeamSwap(i, benched, canSwap, i === teamSlot);
  });
  const buffs = getBuffLines(player);
  push();
  noStroke();
  fill(...PALETTE.parchment);
  textAlign(LEFT, TOP);
  textSize(15);
  text(buffs.length === 0 ? "No buffs running." : "Buffs: " + buffs.join("   "), 170, 604, 940);
  text("On the bench: " + benched.name + " (" + benched.element + "). "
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
    drawPartyTab(run.player, run.inOverworld() && !run.player.isDead(), ui.teamSlot);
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
