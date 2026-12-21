// Each party member's own look, skill and burst pictures and sounds.
describe("Party identity", function () {
  const ALL_IDS = CHARACTER_DEFS.map((def) => def.id);
  // The first four have sounds of their own; the later batches borrow (see roster.spec.js).
  const IDS = CHARACTER_DEFS.filter((def) => def.unlock === "starter").map((def) => def.id);

  // Loads a picture the way the game does, so a missing file or a wrong case fails.
  function loadPicture(path) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not load " + path));
      img.src = path;
    });
  }

  for (const model of PLAYER_MODEL_NAMES) {
    it("has a body-sized sheet for each member on the " + model + " model", async function () {
      const art = PLAYER_ART[model];
      expect(Object.keys(art.partySheets).sort()).toEqual([...ALL_IDS].sort());
      expect(new Set(Object.values(art.partySheets)).size).toBe(ALL_IDS.length);
      const body = await loadPicture(art.sheet);
      for (const id of ALL_IDS) {
        const path = art.partySheets[id];
        expect(path).toMatch(/^assets\/player\/party\/[a-z]+-[a-z]+\.png$/);
        const sheet = await loadPicture(path);
        expect([sheet.width, sheet.height]).toEqual([body.width, body.height]);
      }
    });
  }

  it("draws a member's own layer over the shirt and under the eyes", function () {
    const globals = { image: window.image, tint: window.tint, noTint: window.noTint };
    const drawn = [];
    window.image = (picture) => drawn.push(picture);
    window.tint = () => {};
    window.noTint = () => {};
    playerSheets.Tall = "body";
    appearanceLayers.Tall = { pants: "pants", shirt: "shirt", eyes: "eyes" };
    partyLayers.Tall = { volt: "volt" };
    try {
      drawPlayerSprite("Tall", DEFAULT_APPEARANCE, 0, 0, 0, 0, 16, 32, 255, "volt");
      expect(drawn).toEqual(["body", "pants", "shirt", "volt", "eyes"]);
      drawn.length = 0;
      drawPlayerSprite("Tall", DEFAULT_APPEARANCE, 0, 0, 0, 0, 16, 32);
      expect(drawn).toEqual(["body", "pants", "shirt", "eyes"]);
    } finally {
      Object.assign(window, globals);
      delete playerSheets.Tall;
      delete appearanceLayers.Tall;
      delete partyLayers.Tall;
    }
  });

  // The files themselves are not loaded here: headless Chrome's virtual clock runs out before
  // audio does.
  it("gives each skill and burst its own sound file", function () {
    const names = IDS.flatMap((id) => [CHARACTER_ABILITIES[id].skill.sound,
      CHARACTER_ABILITIES[id].burst.sound]);
    expect(names).toEqual(["pyra_skill", "pyra_burst", "frost_skill", "frost_burst",
      "volt_skill", "volt_burst", "marin_skill", "marin_burst"]);
    for (const name of names) {
      expect(SFX[name]).toBe("assets/audio/" + name.replace("_", "-") + ".wav");
    }
  });

  describe("casting", function () {
    const still = new p5.Vector(0, 0);
    let run;

    beforeEach(function () {
      const room = new NormalRoom(0, 0, 640, 400);
      room.getPlayerSpawn = () => ({ x: 208, y: 208 });
      run = new Run({ start: room, rooms: [room] }, PLAYER_MODEL_NAMES[0], makeAppearance());
    });

    for (const id of IDS) {
      it("plays " + id + "'s own sounds and draws their own burst", function () {
        run.player.party.setTeam([id, ...IDS.filter((other) => other !== id).slice(0, 2)]);
        const member = useMember(run.player, id);
        member.energy = member.maxEnergy;
        run.update({ move: still, fire: still, skill: true });
        expect(run.sounds).toContain(id + "_skill");
        expect(run.sounds).not.toContain("shoot");
        const skillAreas = [...run.abilityAreas];
        run.update({ move: still, fire: still, burst: true });
        expect(run.sounds).toContain(id + "_burst");
        const areas = [...skillAreas, ...run.abilityAreas];
        expect(areas.length).toBeGreaterThan(0);
        for (const area of areas) {
          expect(typeof AREA_PICTURES[area.kind]).toBe("function");
        }
        expect(run.projectiles.filter((p) => p.isSpark).length).toBe(id === "volt" ? 3 : 0);
      });
    }
  });
});
