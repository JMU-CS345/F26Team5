// The state of the shop screen: whether it is open, whose shop it is, which row is highlighted and
// what the shopkeeper last said. No p5 drawing calls, so Jasmine can test it without a canvas.
// Load after shop.js. The sketch opens it when a conversation with a shopkeeper ends.

// What the shopkeeper says after a purchase, from the result of Shopkeeper.buy.
function shopResultMessage(result) {
  if (result.success) {
    return "Bought " + result.item.name + " for " + result.price + " gold.";
  }
  if (result.reason === "gold") {
    return "Not enough gold. That costs " + result.price + ".";
  }
  if (result.reason === "bagFull") {
    return "Your bag is full.";
  }
  return "Sold out.";
}

// What the shopkeeper says after the player sells something.
function shopSellMessage(result) {
  if (result.success) {
    return "Sold " + result.item.name + " for " + result.price + " gold.";
  }
  return "I have no use for that.";
}

// The two halves of the shop screen.
const SHOP_MODES = Object.freeze({ BUY: "buy", SELL: "sell" });

class ShopMenu {
  constructor() {
    this.active = false;
    this.shopkeeper = null;
    this.mode = SHOP_MODES.BUY;
    this.index = 0; // which row is highlighted
    this.message = "";
  }

  isActive() {
    return this.active;
  }

  isSelling() {
    return this.active && this.mode === SHOP_MODES.SELL;
  }

  // Opens the shop of a shopkeeper, on the Buy side. Returns false for anyone else.
  open(shopkeeper) {
    if (!(shopkeeper instanceof Shopkeeper)) {
      return false;
    }
    this.active = true;
    this.shopkeeper = shopkeeper;
    this.mode = SHOP_MODES.BUY;
    this.index = 0;
    this.message = "";
    return true;
  }

  close() {
    this.active = false;
    this.shopkeeper = null;
    this.mode = SHOP_MODES.BUY;
    this.index = 0;
    this.message = "";
  }

  // Switches between buying and selling, with the highlight back on the first row.
  toggleMode() {
    if (!this.active) {
      return false;
    }
    this.mode = this.isSelling() ? SHOP_MODES.BUY : SHOP_MODES.SELL;
    this.index = 0;
    this.message = "";
    return true;
  }

  // The rows on show: [{ item, quantity, price }]. On the Buy side that is the shelves; on the Sell
  // side it is the player's bag (seller), with what the shopkeeper would pay.
  getRows(seller = null) {
    if (!this.active) {
      return [];
    }
    if (this.isSelling()) {
      return seller === null ? [] : this.shopkeeper.getBuyable(seller);
    }
    return this.shopkeeper.getForSale();
  }

  getSpeakerName() {
    return this.active ? this.shopkeeper.name : "";
  }

  getHighlightedRow(seller = null) {
    const rows = this.getRows(seller);
    return rows.length === 0 ? null : rows[Math.min(this.index, rows.length - 1)];
  }

  // Moves the highlight by step (-1 up, 1 down), wrapping round at the ends. Returns false when
  // there is nothing to move over.
  moveCursor(step, seller = null) {
    const count = this.getRows(seller).length;
    if (count === 0) {
      return false;
    }
    this.index = (((this.index + step) % count) + count) % count;
    this.message = "";
    return true;
  }

  // Keeps the highlight on a real row after a row has gone (the last one sold out or sold off).
  _clampIndex(seller) {
    this.index = Math.min(this.index, Math.max(0, this.getRows(seller).length - 1));
  }

  // Buys one of the highlighted item for the buyer (a PlayerInventory). Returns the result of
  // Shopkeeper.buy, and keeps its message to show.
  buyHighlighted(buyer) {
    const row = this.shopkeeper === null ? null : this.shopkeeper.getForSale()[this.index] || null;
    if (row === null) {
      this.message = shopResultMessage({ success: false, reason: "soldOut" });
      return { success: false, reason: "soldOut", item: null, price: 0 };
    }
    const result = this.shopkeeper.buy(buyer, row.item.id);
    this.message = shopResultMessage(result);
    this._clampIndex(buyer);
    return result;
  }

  // Sells one of the highlighted item from the seller's bag (a PlayerInventory).
  sellHighlighted(seller) {
    const row = this.getHighlightedRow(seller);
    if (row === null) {
      this.message = shopSellMessage({ success: false });
      return { success: false, reason: "notWanted", item: null, price: 0 };
    }
    const result = this.shopkeeper.sell(seller, row.item.id);
    this.message = shopSellMessage(result);
    this._clampIndex(seller);
    return result;
  }

  // What Space does: buys on the Buy side, sells on the Sell side.
  confirmHighlighted(player) {
    return this.isSelling() ? this.sellHighlighted(player) : this.buyHighlighted(player);
  }
}
