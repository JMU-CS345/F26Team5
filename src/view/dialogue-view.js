// Drawing code for the dialogue text box. Reads DialogueBox, never changes it.
// The box is laid out on the screen (the whole canvas), not on the room, so it is the same size
// and in the same place in a little house as it is out in the overworld.

const DIALOGUE_BOX = Object.freeze({
  maxWidth: 576,
  sideMargin: 32,
  bottomMargin: 16,
  padding: 16,
  textSize: 11,
  textTop: 32,
  lineHeight: 13,
  minLines: 3
});

// bottomInset lifts the box, to clear a bar along the bottom edge.
function dialogueBoxRect(lineCount, roomWidth, roomHeight, choiceCount = 0, bottomInset = 0) {
  const width = Math.min(DIALOGUE_BOX.maxWidth, Math.max(0, roomWidth - 2 * DIALOGUE_BOX.sideMargin));
  const height = DIALOGUE_BOX.textTop
    + Math.max(DIALOGUE_BOX.minLines, lineCount + choiceCount) * DIALOGUE_BOX.lineHeight + 18;
  return {
    x: (roomWidth - width) / 2,
    y: roomHeight - height - DIALOGUE_BOX.bottomMargin - bottomInset,
    w: width,
    h: height
  };
}

// Draws the box anchored at the bottom-center of the area given (the zoomed view).
// interactKey is the key name shown in the hint, from bindings.getKeyName("interact").
function drawDialogueBox(dialogue, roomX, roomY, roomWidth, roomHeight, interactKey = "E", bottomInset = 0) {
  if (!dialogue || !dialogue.isActive()) {
    return;
  }

  const boxWidth = Math.min(DIALOGUE_BOX.maxWidth, Math.max(0, roomWidth - 2 * DIALOGUE_BOX.sideMargin));
  const textWidthMax = boxWidth - DIALOGUE_BOX.padding * 2;

  // Lay out the whole page first, so the typewriter never makes a word jump to the next line.
  push();
  textSize(DIALOGUE_BOX.textSize);
  textStyle(NORMAL);
  const lines = wrapDialogueText(dialogue.getCurrentText(), textWidthMax, (s) => textWidth(s));
  pop();
  const shown = revealDialogueLines(lines, dialogue.getVisibleLength());
  const choices = dialogue.getChoices();

  // Sized for the choices from the start, so the box does not jump when they appear.
  const box = dialogueBoxRect(lines.length, roomWidth, roomHeight, dialogue.getChoiceCount(), bottomInset);
  const boxHeight = box.h;
  const boxX = roomX + box.x;
  const boxY = roomY + box.y;

  push();
  // Box background
  stroke(...PALETTE.mist);
  strokeWeight(2);
  fill(...PALETTE.panel, 235);
  rect(boxX, boxY, box.w, boxHeight, 6);

  // Speaker name
  noStroke();
  fill(...PALETTE.nameYellow);
  textSize(13);
  textStyle(BOLD);
  textAlign(LEFT, TOP);
  text(dialogue.getSpeakerName(), boxX + DIALOGUE_BOX.padding, boxY + 10);

  // Divider line under speaker name
  stroke(...PALETTE.slate, 180);
  strokeWeight(1);
  line(boxX + DIALOGUE_BOX.padding, boxY + 26, boxX + box.w - DIALOGUE_BOX.padding, boxY + 26);

  // The page text, as far as the typewriter has got
  noStroke();
  fill(...PALETTE.offWhite);
  textSize(DIALOGUE_BOX.textSize);
  textStyle(NORMAL);
  textAlign(LEFT, TOP);
  for (let i = 0; i < shown.length; i++) {
    text(shown[i], boxX + DIALOGUE_BOX.padding, boxY + DIALOGUE_BOX.textTop + i * DIALOGUE_BOX.lineHeight);
  }

  // Choices under the text, the highlighted one marked
  const choicesTop = boxY + DIALOGUE_BOX.textTop + lines.length * DIALOGUE_BOX.lineHeight;
  const selected = dialogue.getSelectedChoice();
  for (let i = 0; i < choices.length; i++) {
    const isSelected = i === selected;
    fill(...(isSelected ? PALETTE.highlight : PALETTE.hint));
    const label = (isSelected ? "> " : "  ") + choices[i];
    text(label, boxX + DIALOGUE_BOX.padding + 8, choicesTop + i * DIALOGUE_BOX.lineHeight);
  }

  // Hint at bottom right
  fill(...PALETTE.frost);
  textSize(10);
  textAlign(RIGHT, BOTTOM);
  text(dialogueHint(dialogue, interactKey), boxX + box.w - DIALOGUE_BOX.padding, boxY + boxHeight - 6);

  pop();
}

// What the interact key will do next, for the hint in the corner of the box.
function dialogueHint(dialogue, interactKey) {
  const key = "[" + interactKey + "] ";
  if (!dialogue.isPageRevealed()) {
    return key + "Skip";
  }
  if (dialogue.hasChoices()) {
    return "[W/S] Pick  " + key + "Choose";
  }
  return dialogue.isLastPage() ? key + "Close" : key + "Next";
}
