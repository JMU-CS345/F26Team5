// Player-specific storage built from the generic inventory and slot models.

const PLAYER_EQUIPMENT_TYPES = Object.freeze({
  melee: MeleeWeapon,
  projectile: ProjectileWeapon,
  head: Helmet,
  body: ChestArmor,
  legs: LegArmor
});

const PLAYER_BAG_SIZE = 16; // the slots the inventory screen shows

class PlayerInventory extends Inventory {
  constructor(capacityOrOptions = {}) {
    super(capacityOrOptions);
    if (this.acceptedType !== Item) {
      throw new TypeError("a player bag must accept all Item types");
    }
    this._equipmentSlots = {};
    for (const [name, acceptedType] of Object.entries(PLAYER_EQUIPMENT_TYPES)) {
      this._equipmentSlots[name] = new InventorySlot(acceptedType);
    }
    this._goldSlot = new InventorySlot(Gold, { hidden: true });
  }

  get gold() {
    return this._goldSlot.empty ? 0 : this._goldSlot._stack.quantity;
  }

  get goldQuantity() {
    return this.gold;
  }

  get equipment() {
    const inspected = {};
    for (const [name, slot] of Object.entries(this._equipmentSlots)) {
      inspected[name] = slot.inspect();
    }
    return Object.freeze(inspected);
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

  // Puts an item straight into an empty equipment slot, with no need for room in the bag. A saved
  // game uses this. Throws for an unknown or full slot, the wrong kind of item, or an item the
  // player already has.
  placeEquipped(equipmentName, item) {
    const slot = Object.hasOwn(this._equipmentSlots, equipmentName)
      ? this._equipmentSlots[equipmentName]
      : undefined;
    if (slot === undefined) {
      throw new TypeError("unknown equipment slot");
    }
    if (!slot.empty) {
      throw new RangeError("that equipment slot is not empty");
    }
    const stack = new ItemStack(item);
    const worn = Object.values(this._equipmentSlots).some((s) => !s.empty && s._stack.item === item);
    if (worn || this._containsInstance(item)) {
      throw new RangeError("the item is already in the inventory");
    }
    slot.insert(stack);
    return item;
  }

  _equipmentNameFor(item) {
    for (const [name, itemType] of Object.entries(PLAYER_EQUIPMENT_TYPES)) {
      if (item instanceof itemType) {
        return name;
      }
    }
    return null;
  }

  equip(itemOrId) {
    const matchingSlot = this._slots.find((slot) => (
      !slot.empty && this._matches(slot._stack.item, itemOrId)
    ));
    if (matchingSlot === undefined) {
      throw new RangeError("the item is not in the player bag");
    }
    const item = matchingSlot._stack.item;
    const equipmentName = this._equipmentNameFor(item);
    if (equipmentName === null) {
      throw new TypeError("that item cannot be equipped");
    }

    const state = this._captureState();
    try {
      super.remove(item, 1);
      const equipmentSlot = this._equipmentSlots[equipmentName];
      if (!equipmentSlot.empty) {
        const previous = equipmentSlot.remove();
        super.add(previous);
      }
      equipmentSlot.insert(new ItemStack(item));
      return item;
    } catch (error) {
      this._restoreState(state);
      throw error;
    }
  }

  unequip(equipmentName) {
    const slot = this._equipmentSlots[equipmentName];
    if (slot === undefined) {
      throw new TypeError("unknown equipment slot");
    }
    if (slot.empty) {
      return null;
    }
    const item = slot._stack.item;
    if (!super.canAdd(item)) {
      return null;
    }

    const state = this._captureState();
    try {
      slot.remove();
      super.add(item);
      return item;
    } catch (error) {
      this._restoreState(state);
      return null;
    }
  }

  // Equips an item from outside the bag and hands back the one it replaces (or null), so a full
  // bag does not stop a swap.
  replaceEquipped(item) {
    const slot = this._equipmentSlots[this._equipmentNameFor(item)];
    let previous = null;
    if (!slot.empty) {
      previous = slot._stack.item;
      slot.remove();
    }
    slot.insert(new ItemStack(item));
    return previous;
  }

  getEquipped(equipmentName) {
    const slot = this._equipmentSlots[equipmentName];
    if (slot === undefined) {
      throw new TypeError("unknown equipment slot");
    }
    return slot.empty ? null : slot._stack.item;
  }

  // Takes the item out of an equipment slot altogether, without putting it in the bag. Returns
  // it, or null when the slot is empty.
  removeEquipped(equipmentName) {
    const item = this.getEquipped(equipmentName);
    if (item !== null) {
      this._equipmentSlots[equipmentName].remove();
    }
    return item;
  }

  consume(itemOrId, target) {
    const matchingSlot = this._slots.find((slot) => (
      !slot.empty && this._matches(slot._stack.item, itemOrId)
    ));
    if (matchingSlot === undefined || !(matchingSlot._stack.item instanceof Consumable)) {
      return false;
    }
    const item = matchingSlot._stack.item;
    if (!item.canUse(target)) {
      return false;
    }

    const state = this._captureState();
    const previousHealth = target.health;
    try {
      super.remove(item, 1);
      if (!item.applyTo(target)) {
        throw new Error("the consumable effect could not be applied");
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
    state.equipmentSlots = {};
    for (const [name, slot] of Object.entries(this._equipmentSlots)) {
      state.equipmentSlots[name] = slot.clone();
    }
    state.goldSlot = this._goldSlot.clone();
    return state;
  }

  _restoreState(state) {
    super._restoreState(state);
    if (state.equipmentSlots !== undefined) {
      this._equipmentSlots = {};
      for (const [name, slot] of Object.entries(state.equipmentSlots)) {
        this._equipmentSlots[name] = slot.clone();
      }
    }
    if (state.goldSlot !== undefined) {
      this._goldSlot = state.goldSlot.clone();
    }
  }
}
