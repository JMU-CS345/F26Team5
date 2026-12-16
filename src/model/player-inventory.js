// The party's shared storage: the bag and the gold. What each character wears is on the character
// (party-manager.js); equip and unequip move items between the two.

const PLAYER_BAG_SIZE = 16; // the slots the inventory screen shows

class PlayerInventory extends Inventory {
  constructor(capacityOrOptions = {}) {
    super(capacityOrOptions);
    if (this.acceptedType !== Item) {
      throw new TypeError("a player bag must accept all Item types");
    }
    this._goldSlot = new InventorySlot(Gold, { hidden: true });
  }

  get gold() {
    return this._goldSlot.empty ? 0 : this._goldSlot._stack.quantity;
  }

  get goldQuantity() {
    return this.gold;
  }

  contents(options = {}) {
    const bagContents = super.contents(options);
    if (options.includeHidden !== true || this._goldSlot.empty) {
      return bagContents;
    }
    return Object.freeze([...bagContents, Object.freeze({
      slotIndex: "gold",
      item: this._goldSlot._stack.item,
      quantity: this._goldSlot._stack.quantity,
      hidden: true
    })]);
  }

  findAvailableSpace(item) {
    if (item instanceof Gold) {
      return this._goldSlot.empty
        ? Infinity
        : this._goldSlot._stack.spaceRemaining;
    }
    return super.findAvailableSpace(item);
  }

  canAdd(itemOrStack, quantity) {
    const item = itemOrStack instanceof ItemStack ? itemOrStack.item : itemOrStack;
    if (item instanceof Gold) {
      try {
        const normalized = this._normalizeItemAndQuantity(itemOrStack, quantity);
        return normalized.item instanceof Gold;
      } catch (error) {
        return false;
      }
    }
    return super.canAdd(itemOrStack, quantity);
  }

  add(itemOrStack, quantity) {
    const normalized = this._normalizeItemAndQuantity(itemOrStack, quantity);
    if (!(normalized.item instanceof Gold)) {
      return super.add(normalized.item, normalized.quantity);
    }
    const stack = new ItemStack(normalized.item, normalized.quantity);
    this._goldSlot.insert(stack);
    return true;
  }

  quantityOf(itemOrId) {
    const goldMatches = !this._goldSlot.empty
      && this._matches(this._goldSlot._stack.item, itemOrId);
    return super.quantityOf(itemOrId)
      + (goldMatches ? this._goldSlot._stack.quantity : 0);
  }

  remove(itemOrId, quantity = 1) {
    const goldMatches = !this._goldSlot.empty
      && this._matches(this._goldSlot._stack.item, itemOrId);
    if (!goldMatches) {
      return super.remove(itemOrId, quantity);
    }
    requirePositiveQuantity(quantity);
    if (quantity > this._goldSlot._stack.quantity) {
      throw new RangeError("the inventory does not contain enough matching items");
    }
    return this._goldSlot.remove(quantity);
  }

  findByType(itemType) {
    const matches = [...super.findByType(itemType)];
    if (!this._goldSlot.empty && this._goldSlot._stack.item instanceof itemType) {
      matches.push(Object.freeze({
        slotIndex: "gold",
        item: this._goldSlot._stack.item,
        quantity: this._goldSlot._stack.quantity,
        hidden: true
      }));
    }
    return Object.freeze(matches);
  }

  findById(id) {
    const matches = [...super.findById(id)];
    if (!this._goldSlot.empty && this._goldSlot._stack.item.id === id) {
      matches.push(Object.freeze({
        slotIndex: "gold",
        item: this._goldSlot._stack.item,
        quantity: this._goldSlot._stack.quantity,
        hidden: true
      }));
    }
    return Object.freeze(matches);
  }

  // Gold lives in its own hidden slot, never in the bag.
  placeInSlot(index, item, quantity = 1) {
    if (item instanceof Gold) {
      throw new TypeError("gold goes in the gold slot, not the bag");
    }
    return super.placeInSlot(index, item, quantity);
  }

  // Moves an item from the bag onto a character. What was in its slot goes back to the bag.
  equip(itemOrId, member) {
    const matchingSlot = this._slots.find((slot) => (
      !slot.empty && this._matches(slot._stack.item, itemOrId)
    ));
    if (matchingSlot === undefined) {
      throw new RangeError("the item is not in the player bag");
    }
    const item = matchingSlot._stack.item;
    if (!member.canEquip(item)) {
      throw new TypeError(member.name + " cannot equip that");
    }
    super.remove(item, 1); // this frees a slot, so what comes off always fits
    const previous = member.equip(item);
    if (previous !== null) {
      super.add(previous);
    }
    return item;
  }

  // Moves what a character wears in a slot to the bag. Returns it, or null when there is nothing
  // to take off, it is a weapon (see Character.unequip) or the bag is full.
  unequip(slotName, member) {
    const item = member.gear[slotName];
    if (!item || slotName === "weapon" || !super.canAdd(item)) {
      return null;
    }
    member.unequip(slotName);
    super.add(item);
    return item;
  }

  // Buys one level for a relic in the bag or worn by the member, out of the gold. Returns the
  // levelled relic that took its place, or null when nothing was bought.
  levelArtifact(item, member, rng = Math.random) {
    const bought = item instanceof ArtifactItem ? buyLevel(item.artifact, this.gold, rng) : null;
    if (bought === null) {
      return null;
    }
    const held = this._slots.find((slot) => !slot.empty && slot._stack.item === item);
    const worn = member.gear[item.artifact.slot] === item;
    if (!worn && held === undefined) {
      return null;
    }
    const levelled = new ArtifactItem(bought.artifact);
    if (worn) {
      member.gear[item.artifact.slot] = levelled;
    } else {
      held._stack = new ItemStack(levelled);
    }
    this.remove("gold", bought.cost);
    return levelled;
  }

  consume(itemOrId, target) {
    const matchingSlot = this._slots.find((slot) => (
      !slot.empty && this._matches(slot._stack.item, itemOrId)
    ));
    if (matchingSlot === undefined || !(matchingSlot._stack.item instanceof Consumable)) {
      return false;
    }
    const item = matchingSlot._stack.item;
    if (!item.canUse(target) || target.potionCooldown > 0) {
      return false;
    }

    const state = this._captureState();
    const previousHealth = target.health;
    try {
      super.remove(item, 1);
      if (!item.applyTo(target)) {
        throw new Error("the consumable effect could not be applied");
      }
      if (target.potionCooldown !== undefined) {
        target.potionCooldown = BALANCE.potionCooldown;
      }
      return true;
    } catch (error) {
      this._restoreState(state);
      target.health = previousHealth;
      return false;
    }
  }

  transferTo(destination, itemOrId, quantity = 1) {
    const goldMatches = !this._goldSlot.empty
      && this._matches(this._goldSlot._stack.item, itemOrId);
    if (!goldMatches) {
      return super.transferTo(destination, itemOrId, quantity);
    }
    if (!(destination instanceof Inventory)) {
      throw new TypeError("destination must be an Inventory");
    }
    requirePositiveQuantity(quantity);
    if (this.gold < quantity || !destination.canAdd(this._goldSlot._stack.item, quantity)) {
      return false;
    }

    const sourceState = this._captureState();
    const destinationState = destination._captureState();
    const item = this._goldSlot._stack.item;
    try {
      this.remove(itemOrId, quantity);
      destination.add(item, quantity);
      return true;
    } catch (error) {
      this._restoreState(sourceState);
      destination._restoreState(destinationState);
      return false;
    }
  }

  _captureState() {
    const state = super._captureState();
    state.goldSlot = this._goldSlot.clone();
    return state;
  }

  _restoreState(state) {
    super._restoreState(state);
    if (state.goldSlot !== undefined) {
      this._goldSlot = state.goldSlot.clone();
    }
  }
}
