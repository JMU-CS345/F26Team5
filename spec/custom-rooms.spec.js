// The rooms saved from the room editor: names, problems, storage, dungeons and the export text.

// A stand-in for localStorage.
function fakeStorage() {
  return {
    data: {},
    getItem(key) { return key in this.data ? this.data[key] : null; },
    setItem(key, value) { this.data[key] = String(value); }
  };
}

// A built-in room under a new name, as a saved room would be.
function copyOfRoom(roomName, newName, stages = [true, true, true]) {
  const original = ROOM_TEMPLATES.find((t) => t.name === roomName);
  return { name: newName, role: original.role, rows: original.rows.slice(), stages };
}

describe("Custom rooms", function () {
  describe("cleanRoomName", function () {
    it("makes what was typed into an allowed name", function () {
      expect(cleanRoomName("My Room_2")).toBe("my-room-2");
      expect(cleanRoomName("  --Big!! Hall")).toBe("big-hall");
      expect(cleanRoomName("a".repeat(50)).length).toBe(30);
      expect(ROOM_NAME_PATTERN.test(cleanRoomName("Hello World"))).toBe(true);
    });
  });

  describe("roomProblems", function () {
    it("finds nothing wrong with a good room", function () {
      expect(roomProblems(copyOfRoom("pillars", "my-pillars"), ROOM_TEMPLATES.map((t) => t.name))).toEqual([]);
    });

    it("says so when the name is not allowed or is taken", function () {
      const room = copyOfRoom("pillars", "Bad Name!");
      expect(roomProblems(room)[0]).toContain("The name must be");
      expect(roomProblems(copyOfRoom("pillars", "pillars"), ["pillars"])[0]).toContain("already called pillars");
    });

    it("reports the validator's problems without the room's name in front", function () {
      const room = copyOfRoom("pillars", "broken");
      room.rows = room.rows.map((row) => row.replace(/\+/g, "#")); // no doors left
      const problems = roomProblems(room);
      expect(problems.some((p) => p.includes("at least one door"))).toBe(true);
      expect(problems.every((p) => !p.startsWith("broken"))).toBe(true);
      expect(problems.every((p) => p.endsWith("."))).toBe(true);
    });

    it("does not ask for a normal room, which is a rule for the whole list", function () {
      expect(roomProblems(copyOfRoom("boss-demon", "my-boss"))).toEqual([]);
    });

    it("wants a start room to have a way out and a boss room a next-area door", function () {
      const start = copyOfRoom("start-hall", "my-start");
      start.rows = start.rows.map((row) => row.replace(/=/g, "#"));
      expect(roomProblems(start).some((p) => p.includes("way out"))).toBe(true);
      const boss = copyOfRoom("boss-demon", "my-boss");
      boss.rows = boss.rows.map((row) => row.replace(/>/g, "#"));
      expect(roomProblems(boss).some((p) => p.includes("next area"))).toBe(true);
    });

    it("copes with a damaged room instead of throwing", function () {
      expect(roomProblems({ name: "x", role: "normal", rows: null }).length).toBeGreaterThan(0);
    });
  });

  describe("storage", function () {
    it("keeps rooms and reads them back", function () {
      const storage = fakeStorage();
      const rooms = [copyOfRoom("pillars", "one", [true, false, false]), copyOfRoom("ruins", "two")];
      expect(saveCustomRooms(storage, rooms)).toBe(true);
      const back = loadCustomRooms(storage);
      expect(back.map((r) => r.name)).toEqual(["one", "two"]);
      expect(back[0].rows).toEqual(rooms[0].rows);
      expect(back[0].stages).toEqual([true, false, false]);
    });

    it("gives an empty list for no storage, nothing saved or rubbish", function () {
      expect(loadCustomRooms(null)).toEqual([]);
      expect(loadCustomRooms(fakeStorage())).toEqual([]);
      const storage = fakeStorage();
      storage.setItem(CUSTOM_ROOMS_KEY, "{not json");
      expect(loadCustomRooms(storage)).toEqual([]);
      storage.setItem(CUSTOM_ROOMS_KEY, JSON.stringify({ rooms: "no" }));
      expect(loadCustomRooms(storage)).toEqual([]);
    });

    it("drops a damaged room and keeps the others", function () {
      const storage = fakeStorage();
      storage.setItem(CUSTOM_ROOMS_KEY, JSON.stringify({ rooms: [
        { name: 5 }, copyOfRoom("pillars", "fine"), { name: "x", role: "wizard", rows: ["#"] }
      ] }));
      expect(loadCustomRooms(storage).map((r) => r.name)).toEqual(["fine"]);
    });

    it("reports a failed save instead of throwing", function () {
      const full = { getItem: () => null, setItem() { throw new Error("quota"); } };
      expect(saveCustomRooms(full, [])).toBe(false);
      expect(saveCustomRooms(null, [])).toBe(false);
    });
  });

  describe("in dungeons", function () {
    it("offers a dungeon only the good rooms that are switched on for it", function () {
      const rooms = [
        copyOfRoom("pillars", "everywhere"),
        copyOfRoom("ruins", "only-first", [true, false, false]),
        copyOfRoom("zigzag", "never", [false, false, false]),
        { ...copyOfRoom("alcoves", "broken"), rows: ["#"] }
      ];
      expect(usableCustomTemplates(rooms, 0).map((t) => t.name)).toEqual(["everywhere", "only-first"]);
      expect(usableCustomTemplates(rooms, 1).map((t) => t.name)).toEqual(["everywhere"]);
    });

    it("never offers a room that shares a name with a built-in room or an earlier one", function () {
      const rooms = [copyOfRoom("pillars", "pillars"), copyOfRoom("ruins", "dup"), copyOfRoom("zigzag", "dup")];
      expect(usableCustomTemplates(rooms, 0).map((t) => t.name)).toEqual(["dup"]);
    });

    it("lets generateDungeonFor build with them, and they show up in dungeons", function () {
      const extra = usableCustomTemplates([copyOfRoom("pillars", "my-pillars")], 0);
      let seen = false;
      for (let seed = 1; seed <= 40 && !seen; seed++) {
        const dungeon = generateDungeonFor(0, { seed, extraTemplates: extra });
        expect(dungeon.rooms.length).toBe(DUNGEON_DEFINITIONS[0].roomCount);
        seen = dungeon.rooms.some((r) => r.template.name === "my-pillars");
      }
      expect(seen).toBe(true);
    });

    it("builds the same dungeon as before when there are no extra rooms", function () {
      const plain = generateDungeonFor(0, { seed: 7 });
      const none = generateDungeonFor(0, { seed: 7, extraTemplates: [] });
      expect(none.rooms.map((r) => r.template.name)).toEqual(plain.rooms.map((r) => r.template.name));
    });
  });

  describe("roomExportText", function () {
    // The text goes into the ROOM_TEMPLATES list, so it must read back as the same room.
    const read = (text) => new Function("return [" + text + "];")();

    it("is the room in the style of room-templates.js and reads back the same", function () {
      const room = copyOfRoom("pillars", "my-pillars", [true, false, true]);
      const [back] = read(roomExportText(room));
      expect(back).toEqual({ name: "my-pillars", role: "normal", rows: room.rows });
      expect(roomExportText(room)).toContain("dungeon 1");
      expect(roomExportText(room)).toContain("dungeon 3");
      expect(roomExportText(room)).not.toContain("dungeon 2");
    });

    it("keeps patrol routes", function () {
      const withRoute = ROOM_TEMPLATES.find((t) => t.patrols && t.patrols.length > 0);
      const [back] = read(roomExportText({ ...withRoute, name: "routed", stages: [] }));
      expect(back.patrols).toEqual(withRoute.patrols);
    });

    it("says how to use a room that is in no dungeon yet", function () {
      expect(roomExportText(copyOfRoom("pillars", "idle", [false, false, false]))).toContain("to use it");
    });

    it("exports every saved room, and every one passes the validator once pasted in", function () {
      const rooms = [copyOfRoom("pillars", "one"), copyOfRoom("ruins", "two")];
      const back = read(customRoomsExportText(rooms));
      expect(back.map((t) => t.name)).toEqual(["one", "two"]);
      expect(validateRoomTemplates([...ROOM_TEMPLATES, ...back])).toEqual([]);
    });
  });
});
