// Specs for the round minimap's pure parts (what it marks, the name under it), the menu icons' hit
// test and click meaning, and the sheet they are drawn from (view/minimap-view.js,
// view/hud-icons-art.js). Nothing here draws.
describe("HUD minimap and menu icons", function () {
  describe("minimapThings", function () {
    it("marks live enemies, chests that are still shut, npcs and doors inside the room, in tiles", function () {
      const room = new Room(100, 200, 640, 400);
      const live = new Enemy(100 + 5 * TILE_SIZE, 200 + 7 * TILE_SIZE, "Jelly");
      const dead = new Enemy(100, 200, "Jelly");
      dead.health = 0;
      room.enemies.push(live, dead);
      const shut = new Chest(100 + 10 * TILE_SIZE, 200 + 3 * TILE_SIZE);
      const open = new Chest(100, 200);
      open.opened = true;
      room.chests.push(shut, open);
      room.exits.push({ side: "E", tiles: [{ col: 39, row: 12 }, { col: 39, row: 13 }] });

      const things = minimapThings(room);
      expect(things.enemies.length).toBe(1);
      expect(things.enemies[0].col).toBeGreaterThan(5);
      expect(things.enemies[0].col).toBeLessThan(6.5);
      expect(things.enemies[0].row).toBeGreaterThan(7);
      expect(things.chests.length).toBe(1);
      expect(things.chests[0].col).toBeCloseTo(10.4, 0);
      expect(things.doors).toEqual([{ col: 39.5, row: 12.5 }, { col: 39.5, row: 13.5 }]);
      expect(things.waypoint).toBeNull();
    });

    it("marks the overworld's waypoint and its npcs", function () {
      const world = new Overworld(0, 0);
      const things = minimapThings(world);
      const spot = world.getWaypointSpot();
      if (world.template.waypoint) {
        expect(things.waypoint.col * TILE_SIZE).toBeCloseTo(spot.x, 3);
        expect(things.waypoint.row * TILE_SIZE).toBeCloseTo(spot.y, 3);
      }
      expect(things.npcs.length).toBe(world.npcs.length);
    });

    it("works on a room with no exits, chests or enemies", function () {
      const room = new Room(0, 0, 160, 160);
      expect(minimapThings(room)).toEqual({ enemies: [], npcs: [], chests: [], doors: [], waypoint: null });
    });
  });

  describe("minimapAreaName", function () {
    it("uses the overworld's name, tidied", function () {
      const world = new Overworld(0, 0);
      expect(minimapAreaName(world, null)).toBe(world.getDisplayName());
      expect(minimapAreaName(world, null)).not.toContain("-");
    });

    it("uses the dungeon's name for a room in it, and the room's own name otherwise", function () {
      const room = new Room(0, 0, 160, 160);
      room.name = "final-arena";
      const dungeon = { name: "Mossy Cellars", rooms: [room] };
      expect(minimapAreaName(room, dungeon)).toBe("Mossy Cellars");
      expect(minimapAreaName(room, null)).toBe("Final Arena");
      expect(minimapAreaName(new Room(0, 0, 160, 160), null)).toBe("");
      expect(minimapAreaName(null, null)).toBe("");
    });
  });

  describe("menu icons", function () {
    it("finds the icon under a point, and nothing off them", function () {
      for (const icon of hudTopIcons()) {
        expect(hudIconAt(icon.cx, icon.cy)).toBe(icon.id);
        expect(hudIconAt(icon.cx + icon.r - 2, icon.cy)).toBe(icon.id);
      }
      expect(hudIconAt(0, 0)).toBeNull();
      expect(hudIconAt(640, 360)).toBeNull();
    });

    it("does not count the corner of an icon's box, which is outside the circle", function () {
      const icon = hudTopIcons()[0];
      expect(hudIconAt(icon.cx - icon.r + 1, icon.cy - icon.r + 1)).toBeNull();
    });

    it("opens the menu when it is shut, closes it on the tab already open, and switches otherwise", function () {
      expect(hudIconAction("map", false, null)).toBe("open");
      expect(hudIconAction("map", true, "map")).toBe("close");
      expect(hudIconAction("map", true, "party")).toBe("switch");
    });

    it("has an icon for every menu tab, in the tab order", function () {
      expect(hudTopIcons().map((i) => i.id)).toEqual(MENU_TABS.map((t) => t.id));
    });
  });

  describe("the icon sheet", function () {
    function loadSize(path) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve([img.width, img.height]);
        img.onerror = () => reject(new Error("could not load " + path));
        img.src = path;
      });
    }

    it("is as big as the layout expects: four icons across, three states, and the ring under them", async function () {
      expect(await loadSize(HUD_ICON_SHEET)).toEqual([
        HUD_ICON_ART * HUD_ICON_ORDER.length,
        HUD_ICON_ART * HUD_ICON_STATES.length + HUD_RING_ART.size
      ]);
    });

    it("finds every icon in every state on the sheet, and null for the unknown", function () {
      expect(hudIconPiece("inventory", "normal")).toEqual({ sx: 0, sy: 0, s: 20 });
      expect(hudIconPiece("system", "hover")).toEqual({ sx: 60, sy: 40, s: 20 });
      for (const id of HUD_ICON_ORDER) {
        for (const state of HUD_ICON_STATES) {
          const piece = hudIconPiece(id, state);
          expect(piece.sx + piece.s).toBeLessThanOrEqual(80);
          expect(piece.sy + piece.s).toBeLessThanOrEqual(HUD_RING_ART.y);
        }
      }
      expect(hudIconPiece("bag", "normal")).toBeNull();
      expect(hudIconPiece("map", "pressed")).toBeNull();
    });

    it("draws the ring at twice its size over the whole minimap", function () {
      expect(HUD_RING_ART.size * 2).toBe(2 * HUD.minimap.r);
      expect(HUD_ICON_ART * 2).toBe(2 * HUD.topIcons.r);
    });
  });
});
