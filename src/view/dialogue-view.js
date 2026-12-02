// Drawing code for the dialogue text box. Reads DialogueBox, never changes it.
// The box is laid out on the screen (the whole canvas), not on the room, so it is the same size
// and in the same place in a little house as it is out in the overworld.

const DIALOGUE_BOX = Object.freeze({
  maxWidth: 1040, // the widest the box gets, in pixels
  sideMargin: 80, // the least space left on each side of the screen
  bottomMargin: 40, // from the bottom of the screen to the bottom of the box
  padding: 28, // inside the box, from its edge to the writing
  nameSize: 28,
  textSize: 26,
  lineHeight: 36,
  promptSize: 18,
  footerHeight: 34 // room under the text for the Next / Close prompt
});

// Breaks text into lines no wider than maxWidth. measure(text) gives the width of a piece of text
// in pixels (p5's textWidth, once the text size is set). A word wider than a whole line gets a line
// to itself. Pure, so Jasmine can test it without a canvas.
function wrapTextLines(text, maxWidth, measure) {
  const lines = [];
  for (const paragraph of String(text).split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const tryLine = line === "" ? word : line + " " + word;
      if (line !== "" && measure(tryLine) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = tryLine;
      }
    }
    lines.push(line);
  }
  return lines;
}

// Where the box goes for this many lines of text on a screen of this size: { x, y, w, h }. It is
// as tall as the text needs, grows upward from the bottom, and is never wider than the screen.
function dialogueBoxRect(lineCount, screenWidth, screenHeight) {
  const b = DIALOGUE_BOX;
  const w = Math.min(b.maxWidth, screenWidth - 2 * b.sideMargin);
  const h = b.padding + b.nameSize + 14 + lineCount * b.lineHeight + b.footerHeight;
  return { x: (screenWidth - w) / 2, y: screenHeight - b.bottomMargin - h, w, h };
}

function drawDialogueBox(dialogue) {
  if (!dialogue || !dialogue.isActive()) {
    return;
  }
  const b = DIALOGUE_BOX;

  push();
  textStyle(NORMAL);
  textSize(b.textSize);
  const textWidthAvailable = Math.min(b.maxWidth, width - 2 * b.sideMargin) - 2 * b.padding;
  const lines = wrapTextLines(dialogue.getCurrentText(), textWidthAvailable, (t) => textWidth(t));
  const box = dialogueBoxRect(lines.length, width, height);

  // Dialogue box background
  stroke(220, 220, 240);
  strokeWeight(3);
  fill(18, 20, 30, 240);
  rect(box.x, box.y, box.w, box.h, 8);

  // Speaker name
  noStroke();
  fill(250, 220, 70);
  textSize(b.nameSize);
  textStyle(BOLD);
  textAlign(LEFT, TOP);
  text(dialogue.getSpeakerName(), box.x + b.padding, box.y + b.padding / 2 + 4);

  // Divider line under speaker name
  stroke(100, 110, 140, 180);
  strokeWeight(1);
  const dividerY = box.y + b.padding / 2 + b.nameSize + 10;
  line(box.x + b.padding, dividerY, box.x + box.w - b.padding, dividerY);

  // Dialogue text message, a line at a time so none of it can be cut off
  noStroke();
  fill(245);
  textSize(b.textSize);
  textStyle(NORMAL);
  textAlign(LEFT, TOP);
  lines.forEach((text_, i) => {
    text(text_, box.x + b.padding, dividerY + 10 + i * b.lineHeight);
  });

  // Advancement prompt at bottom right
  fill(180, 200, 230);
  textSize(b.promptSize);
  textAlign(RIGHT, BOTTOM);
  const interactKey = typeof bindings !== "undefined" ? bindings.getKeyName("interact") : "F";
  const promptText = dialogue.isLastPage() ? "[" + interactKey + "] Close ✕" : "[" + interactKey + "] Next ▼";
  text(promptText, box.x + box.w - b.padding, box.y + box.h - 10);

  pop();
}
