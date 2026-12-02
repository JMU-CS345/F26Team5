// A keyboard menu. No p5 drawing calls, so Jasmine can test it without a canvas.

class Menu {
  // items is a list of { label, action, disabled, adjust }. action runs on confirm, adjust(step)
  // runs on left (-1) and right (1), and onBack runs on back. All but the label can be left out.
  constructor(items, onBack = null) {
    this.items = items;
    this.onBack = onBack;
    // The highlighted row. -1 when nothing can be picked.
    this.selected = items.findIndex((item) => !item.disabled);
  }

  // The highlighted item, or null.
  getSelected() {
    const item = this.items[this.selected];
    if (!item || item.disabled) {
      return null;
    }
    return item;
  }

  // Moves the highlight up (-1) or down (1), wrapping around and skipping disabled items.
  move(step) {
    const count = this.items.length;
    let index = this.selected;
    for (let tries = 0; tries < count; tries++) {
      index = (index + step + count) % count;
      if (!this.items[index].disabled) {
        this.selected = index;
        return;
      }
    }
  }

  confirm() {
    const item = this.getSelected();
    if (item && item.action) {
      item.action();
    }
  }

  adjust(step) {
    const item = this.getSelected();
    if (item && item.adjust) {
      item.adjust(step);
    }
  }

  back() {
    if (this.onBack) {
      this.onBack();
    }
  }
}
