// Drawing code for the dialogue text box. Reads DialogueBox, never changes it.
// The box is laid out on the screen (the whole canvas), not on the room, so it is the same size
// and in the same place in a little house as it is out in the overworld.

const DIALOGUE_TEXT_SIZE = 11;
const DIALOGUE_LINE_HEIGHT = 13;
const DIALOGUE_PAD = 16; // space between the box edge and its text
const DIALOGUE_TEXT_TOP = 32; // below the speaker name and divider
const DIALOGUE_MIN_LINES = 3; // the box keeps this height even for one short line

// Draws the box anchored at the bottom-center of the area given (the zoomed view).
// interactKey is the key name shown in the hint, from bindings.getKeyName("interact").
function drawDialogueBox(dialogue, roomX, roomY, roomWidth, roomHeight, interactKey = "E") {
  if (!dialogue || !dialogue.isActive()) {
    return;
  }

  const boxWidth = roomWidth - 64;
  const textWidthMax = boxWidth - DIALOGUE_PAD * 2;

  // Lay out the whole page first, so the typewriter never makes a word jump to the next line.
  push();
  textSize(DIALOGUE_TEXT_SIZE);
  textStyle(NORMAL);
  const lines = wrapDialogueText(dialogue.getCurrentText(), textWidthMax, (s) => textWidth(s));
  pop();
  const shown = revealDialogueLines(lines, dialogue.getVisibleLength());
  const choices = dialogue.getChoices();

  // sized for the choices from the start, so the box does not jump when they appear
  const bodyLines = Math.max(DIALOGUE_MIN_LINES, lines.length + dialogue.getChoiceCount());
  const boxHeight = DIALOGUE_TEXT_TOP + bodyLines * DIALOGUE_LINE_HEIGHT + 18;
  const boxX = roomX + 32;
  const boxY = roomY + roomHeight - boxHeight - 16;

  push();
  // Box background
  stroke(...PALETTE.mist);
  strokeWeight(2);
  fill(...PALETTE.panel, 235);
  rect(boxX, boxY, boxWidth, boxHeight, 6);

  // Speaker name
  noStroke();
  fill(...PALETTE.nameYellow);
  textSize(13);
  textStyle(BOLD);
  textAlign(LEFT, TOP);
  text(dialogue.getSpeakerName(), boxX + DIALOGUE_PAD, boxY + 10);

  // Divider line under speaker name
  stroke(...PALETTE.slate, 180);
  strokeWeight(1);
  line(boxX + DIALOGUE_PAD, boxY + 26, boxX + boxWidth - DIALOGUE_PAD, boxY + 26);

  // The page text, as far as the typewriter has got
  noStroke();
  fill(...PALETTE.offWhite);
  textSize(DIALOGUE_TEXT_SIZE);
  textStyle(NORMAL);
  textAlign(LEFT, TOP);
  for (let i = 0; i < shown.length; i++) {
    text(shown[i], boxX + DIALOGUE_PAD, boxY + DIALOGUE_TEXT_TOP + i * DIALOGUE_LINE_HEIGHT);
  }

  // Choices under the text, the highlighted one marked
  const choicesTop = boxY + DIALOGUE_TEXT_TOP + lines.length * DIALOGUE_LINE_HEIGHT;
  const selected = dialogue.getSelectedChoice();
  for (let i = 0; i < choices.length; i++) {
    const isSelected = i === selected;
    fill(...(isSelected ? PALETTE.highlight : PALETTE.hint));
    const label = (isSelected ? "> " : "  ") + choices[i];
    text(label, boxX + DIALOGUE_PAD + 8, choicesTop + i * DIALOGUE_LINE_HEIGHT);
  }

  // Hint at bottom right
  fill(...PALETTE.frost);
  textSize(10);
  textAlign(RIGHT, BOTTOM);
  text(dialogueHint(dialogue, interactKey), boxX + boxWidth - DIALOGUE_PAD, boxY + boxHeight - 6);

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
