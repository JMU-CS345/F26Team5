// A keyboard menu. No p5 drawing calls, so Jasmine can test it without a canvas.

// Several menus side by side with one showing, such as the tabs of the settings screen. It answers
// like a Menu (items, selected, move, adjust, confirm, back) for the shown tab.
class TabbedMenu {
  // tabs is a list of { name, menu }. The first one shows.
  constructor(tabs) {
    this.tabs = tabs;
    this.tab = 0;
  }

  get current() {
    return this.tabs[this.tab].menu;
  }

  get items() {
    return this.current.items;
  }

  get selected() {
    return this.current.selected;
  }

  getSelected() {
    return this.current.getSelected();
  }

  move(step) {
    this.current.move(step);
  }

  adjust(step) {
    this.current.adjust(step);
  }

  confirm() {
    this.current.confirm();
  }

  back() {
    this.current.back();
  }

  // Shows the next (1) or previous (-1) tab, wrapping around.
  switchTab(step) {
    const count = this.tabs.length;
    this.tab = (this.tab + step + count) % count;
  }

  // Shows tab index, and returns false for one that does not exist.
  setTab(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.tabs.length) {
      return false;
    }
    this.tab = index;
    return true;
  }
}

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
