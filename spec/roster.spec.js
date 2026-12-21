// The wider roster: Wind and Earth, characters the player owns or does not, the roster picker and
// saves from before there were more than four characters. Shared helpers live in helpers.js.
describe("Wind and Earth", function () {
  const dummy = () => {
    const enemy = new Enemy(100, 100);
    enemy.type = { ...enemy.type, weakTo: [], resists: [] };
    enemy.health = enemy.maxHealth = 100;
    return enemy;
  };

  it("has colors, labels and no aura of its own", function () {
    for (const element of ["Wind", "Earth"]) {
      expect(ELEMENTS).toContain(element);
      expect(getElementColor(element).length).toBe(3);
      const aura = new ElementalAura();
      expect(aura.apply(element).reaction).toBeNull();
      expect(aura.element).toBeNull();
    }
    expect(REACTION_LABELS.swirl).toBe("Swirl");
    expect(REACTION_LABELS.crystallize).toBe("Crystallize");
  });

  it("swirls any aura on, taking it up and naming it", function () {
    for (const aura of ["Fire", "Ice", "Electric", "Water"]) {
      const result = ElementalSystem.react(aura, "Wind");
      expect(result.reaction).toBe("swirl");
      expect(result.consumes).toBe(true);
      expect(result.aoe.spreads).toBe(aura);
      expect(result.aoe.damage).toBeGreaterThan(0);
      expect(result.aoe.physicalBuff).toBe(false);
    }
  });

  it("crystallizes any aura, with no area", function () {
    for (const aura of ["Fire", "Ice", "Electric", "Water"]) {
      const result = ElementalSystem.react(aura, "Earth");
      expect(result.reaction).toBe("crystallize");
      expect(result.consumes).toBe(true);
      expect(result.aoe).toBeNull();
    }
  });

  it("does nothing with no aura, or with each other", function () {
    for (const [aura, incoming] of [[null, "Wind"], [null, "Earth"], ["Wind", "Earth"],
      ["Earth", "Wind"], ["Wind", "Wind"]]) {
      expect(ElementalSystem.react(aura, incoming).reaction).toBeNull();
    }
  });

  it("leaves the old reactions alone", function () {
    expect(ElementalSystem.react("Ice", "Fire").reaction).toBe("melt");
    expect(ElementalSystem.react("Fire", "Electric").reaction).toBe("overload");
    expect(ElementalSystem.react("Water", "Fire").reaction).toBe("reverseVaporize");
    expect(ElementalSystem.react("Fire", "Water").reaction).toBe("vaporize");
  });

  it("uses an enemy's aura up when it is swirled, and on one that has none leaves nothing", function () {
    const enemy = dummy();
    enemy.takeDamage(1, null, "Fire");
    expect(enemy.statuses.aura.element).toBe("Fire");
    enemy.takeDamage(1, null, "Wind");
    expect(enemy.lastReaction.reaction).toBe("swirl");
    expect(enemy.statuses.aura.element).toBeNull();
    enemy.lastReaction = null;
    enemy.takeDamage(1, null, "Earth");
    expect(enemy.statuses.aura.element).toBeNull();
    expect(enemy.lastReaction).toBeNull();
  });

  describe("in a run", function () {
    let room;
    let run;
    beforeEach(function () {
      room = new NormalRoom(0, 0, 640, 400);
      room.getPlayerSpawn = () => ({ x: 208, y: 208 });
      run = new Run({ start: room, rooms: [room] }, PLAYER_MODEL_NAMES[0], makeAppearance());
    });

    it("carries a swirled aura to the enemies around, not back to the one it came from", function () {
      const source = dummy();
      const near = new Enemy(120, 100);
      near.type = { ...near.type, weakTo: [], resists: [] };
      near.health = near.maxHealth = 100;
      const far = new Enemy(500, 300);
      far.type = { ...far.type, weakTo: [], resists: [] };
      far.health = far.maxHealth = 100;
      room.enemies.push(source, near, far);
      source.takeDamage(1, null, "Fire");
      const before = source.health;
      source.takeDamage(1, null, "Wind");
      run.recordHit(source, before - source.health, false);
      expect(near.statuses.aura.element).toBe("Fire");
      expect(near.health).toBeLessThan(100);
      expect(source.statuses.aura.element).toBeNull();
      expect(far.statuses.aura.element).toBeNull();
      expect(far.health).toBe(100);
    });

    it("gives the party a shield on Crystallize that soaks damage and runs out", function () {
      const enemy = dummy();
      room.enemies.push(enemy);
      enemy.takeDamage(1, null, "Ice");
      const before = enemy.health;
      enemy.takeDamage(1, null, "Earth");
      run.recordHit(enemy, before - enemy.health, false);
      const buffs = run.player.partyBuffs;
      expect(buffs.shield).toBe(CRYSTAL_SHIELD);
      const health = run.player.health;
      run.player.takeDamage(1, new p5.Vector(1, 0));
      expect(run.player.health).toBe(health); // soaked whole
      expect(buffs.shield).toBeLessThan(CRYSTAL_SHIELD);
      buffs.grantShield(100);
      expect(buffs.shield).toBe(CRYSTAL_SHIELD_MAX);
      for (let i = 0; i < CRYSTAL_SHIELD_FRAMES; i++) {
        buffs.update();
      }
      expect(buffs.shield).toBe(0);
      expect(buffs.absorb(5)).toBe(5);
    });
  });
});

describe("The roster", function () {
  const NEW_IDS = ["zephra", "aerin", "terrak", "onyxa", "ashka", "nivara", "brontel", "merrow"];

  it("has the four starters and eight locked newcomers", function () {
    expect(CHARACTER_DEFS.length).toBe(12);
    const starters = CHARACTER_DEFS.filter((def) => def.unlock === "starter").map((d) => d.id);
    expect(starters).toEqual([...DEFAULT_OWNED_CHARACTERS]);
    expect(CHARACTER_DEFS.filter((def) => def.unlock === "gacha").map((d) => d.id)).toEqual(NEW_IDS);
    expect(new Set(CHARACTER_DEFS.map((d) => d.id)).size).toBe(CHARACTER_DEFS.length);
  });

  it("gives the batch two Wind, two Earth and one each of the others", function () {
    const count = (element) => CHARACTER_DEFS.filter((d) => d.unlock === "gacha"
      && d.element === element).length;
    expect([count("Wind"), count("Earth"), count("Fire"), count("Ice"), count("Electric"),
      count("Water")]).toEqual([2, 2, 1, 1, 1, 1]);
  });

  it("gives every def a weapon it can hold, abilities with real sounds, sheets and a look", function () {
    for (const def of CHARACTER_DEFS) {
      const weapon = createWeapon(def.weapon);
      const holds = def.weaponType === "melee" ? weapon instanceof MeleeWeapon
        : weapon instanceof ProjectileWeapon;
      expect(holds).toBe(true, def.id);
      const { skill, burst } = CHARACTER_ABILITIES[def.id];
      expect(burst.cost).toBe(def.maxEnergy, def.id);
      for (const sound of [skill.sound, burst.sound]) {
        expect(SFX[sound]).toBeDefined(def.id + " " + sound);
      }
      expect(typeof skill.cast).toBe("function");
      expect(typeof burst.cast).toBe("function");
      expect(RANGED_LOOKS[def.element]).toBeDefined();
      for (const model of ["Tall", "Short"]) {
        expect(PLAYER_ART[model].partySheets[def.id]).toBe(
          "assets/player/party/" + def.id + "-" + model.toLowerCase() + ".png");
      }
      if (def.unlock === "gacha") {
        expect(CHARACTER_LOOKS[def.id]).toBeDefined();
        expect(typeof def.lore).toBe("string");
      }
    }
  });

  it("casts every newcomer's skill and burst with their element", function () {
    for (const id of NEW_IDS) {
      const room = new NormalRoom(0, 0, 640, 400);
      room.getPlayerSpawn = () => ({ x: 208, y: 208 });
      const run = new Run({ start: room, rooms: [room] }, PLAYER_MODEL_NAMES[0], makeAppearance());
      run.player.profile.grantCharacter(id);
      const party = run.player.party;
      expect(party.replace(0, id)).toBe(true);
      party.activeIndex = 0;
      run.player.facing = "right";
      const enemy = new Enemy(240, 200);
      enemy.type = { ...enemy.type, weakTo: [], resists: [], contactDamage: 0 };
      enemy.health = enemy.maxHealth = 300;
      enemy.speed = 0;
      enemy.update = () => {};
      room.enemies.push(enemy);
      expect(castSkill(run)).toBe(true, id);
      for (let i = 0; i < 60; i++) {
        run.update({ move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) });
      }
      expect(enemy.health).toBeLessThan(300, id + " skill");
      const member = run.player.active;
      member.energy = member.maxEnergy;
      expect(castBurst(run)).toBe(true, id);
      expect(member.energy).toBe(0);
    }
  });

  describe("owning", function () {
    let profile;
    let party;
    beforeEach(function () {
      profile = new Profile();
      party = new PartyManager(profile);
    });

    it("starts owning the original four", function () {
      expect(profile.ownedCharacters).toEqual(["pyra", "frost", "volt", "marin"]);
      expect(party.owned().map((m) => m.id)).toEqual(["pyra", "frost", "volt", "marin"]);
      expect(party.bench().map((m) => m.id)).toEqual(["marin"]);
      expect(party.members.map((m) => m.id)).toEqual(["pyra", "frost", "volt"]);
    });

    it("refuses a locked character on the team until they are granted", function () {
      expect(party.setTeam(["pyra", "frost", "zephra"])).toBe(false);
      expect(party.replace(2, "zephra")).toBe(false);
      expect(profile.grantCharacter("zephra")).toBe(true);
      expect(profile.grantCharacter("zephra")).toBe(false);
      expect(party.bench().map((m) => m.id)).toEqual(["marin", "zephra"]);
      expect(party.setTeam(["pyra", "frost", "zephra"])).toBe(true);
    });

    it("does not let an item go to a locked wielder", function () {
      party.setTeam(["pyra", "volt", "marin"]);
      const sword = createWeapon("DefaultSword");
      expect(party.wielderFor(sword).id).toBe("frost"); // owned, on the bench
      profile.ownedCharacters = ["pyra", "volt", "marin"];
      expect(party.wielderFor(sword)).toBeNull(); // Aerin and the rest are locked
    });

    it("ignores bad owned lists when a profile is read, and keeps the starters", function () {
      for (const bad of [undefined, null, 5, "pyra", {}, [1, null, ""]]) {
        const read = Profile.fromJSON({ ownedCharacters: bad });
        expect(read.ownedCharacters).toEqual([...DEFAULT_OWNED_CHARACTERS]);
      }
      const read = Profile.fromJSON({ ownedCharacters: ["zephra", "zephra", 3, "terrak"] });
      expect(read.ownedCharacters).toEqual(["pyra", "frost", "volt", "marin", "zephra", "terrak"]);
      expect(Profile.fromJSON({ ownedCharacters: ["zephra"] }).toJSON().ownedCharacters)
        .toContain("zephra");
    });

    it("goes back to the starters on a reset, and is not shared between profiles", function () {
      profile.grantCharacter("aerin");
      expect(new Profile().owns("aerin")).toBe(false);
      profile.reset();
      expect(profile.owns("aerin")).toBe(false);
    });
  });

  describe("saves", function () {
    function runWith(profile) {
      const room = new NormalRoom(0, 0, 640, 400);
      room.getPlayerSpawn = () => ({ x: 208, y: 208 });
      return new Run({ start: room, rooms: [room] }, PLAYER_MODEL_NAMES[0], makeAppearance(), null,
        null, null, profile);
    }

    it("loads a save that holds only the original four into the bigger roster", function () {
      const run = runWith(new Profile());
      const data = { party: { active: 0, team: ["pyra", "frost", "volt"],
        members: run.player.party.roster.slice(0, 4).map((m) => ({ id: m.id, health: 5, energy: 3,
          weapon: { kind: "weapon", name: m.weapon.name === "Default Sword" ? "DefaultSword"
            : m.id === "pyra" ? "Fireballer" : m.id === "volt" ? "Dreamcatcher" : "Tidecaller" },
          artifacts: loadoutToSave(createLoadout()) })) } };
      const party = partyFromSave(data, new Profile());
      expect(party).not.toBeNull();
      expect(party.member("pyra").health).toBe(5);
      expect(party.member("zephra").health).toBe(party.member("zephra").maxHealth);
      expect(party.member("zephra").energy).toBe(0);
    });

    it("refuses a save with an unknown or repeated member", function () {
      const entry = (id) => ({ id, health: 5, energy: 0, weapon: { kind: "weapon", name: "Fireballer" },
        artifacts: loadoutToSave(createLoadout()) });
      const base = { active: 0, team: ["pyra", "frost", "volt"] };
      expect(partyFromSave({ party: { ...base, members: [entry("nobody")] } })).toBeNull();
      expect(partyFromSave({ party: { ...base, members: [entry("pyra"), entry("pyra")] } })).toBeNull();
    });

    it("keeps a team of unlocked characters and grants them to the profile", function () {
      const profile = new Profile();
      profile.grantCharacter("zephra");
      const run = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), createOverworlds(320, 160),
        null, null, profile);
      run.player.party.setTeam(["pyra", "frost", "zephra"]);
      const saved = runToSave(run, 0);
      expect(saved.party.team).toEqual(["pyra", "frost", "zephra"]);
      expect(saved.party.members.length).toBe(CHARACTER_DEFS.length);
      const fresh = new Profile(); // the profile came apart from the save
      const party = partyFromSave(saved, fresh);
      expect(party.members.map((m) => m.id)).toEqual(["pyra", "frost", "zephra"]);
      expect(fresh.owns("zephra")).toBe(true);
    });
  });

  describe("the roster picker", function () {
    it("pages by 18 and finds the cell under a point", function () {
      expect(ROSTER_PER_PAGE).toBe(18);
      expect(rosterPageCount(0)).toBe(1);
      expect(rosterPageCount(18)).toBe(1);
      expect(rosterPageCount(19)).toBe(2);
      expect(rosterPageCount(57)).toBe(4);
      expect(rosterPageOf(17)).toBe(0);
      expect(rosterPageOf(18)).toBe(1);
      for (const count of [4, 60]) {
        for (let cell = 0; cell < Math.min(count, ROSTER_PER_PAGE); cell++) {
          const box = rosterCellRect(cell);
          expect(uiPointInRect(box.x + box.w, box.y + box.h, MENU_PANEL)).toBe(true);
          expect(rosterIndexAt(box.x + 3, box.y + 3, 0, count)).toBe(cell);
        }
      }
      const second = rosterCellRect(1);
      expect(rosterIndexAt(second.x + 3, second.y + 3, 2, 60)).toBe(37);
      expect(rosterIndexAt(second.x + 3, second.y + 3, 0, 1)).toBe(-1); // no such character
      expect(rosterIndexAt(0, 0, 0, 60)).toBe(-1);
    });

    it("moves a cursor over 60 characters and turns pages", function () {
      const ui = new UIManager();
      expect(ui.openPicker(0, 0)).toBe(false);
      expect(ui.openPicker(1, 60)).toBe(true);
      ui.movePicker(-1, 0, 60);
      expect(ui.picker.cursor).toBe(0);
      ui.movePicker(0, 1, 60);
      expect(ui.picker.cursor).toBe(ROSTER_PICKER.cols);
      ui.turnPickerPage(1, 60);
      expect(ui.picker.cursor).toBe(ROSTER_PER_PAGE + ROSTER_PICKER.cols);
      ui.turnPickerPage(1, 60);
      ui.turnPickerPage(1, 60);
      ui.turnPickerPage(1, 60); // past the last page stays on it
      expect(rosterPageOf(ui.picker.cursor)).toBe(3);
      ui.movePicker(0, 10, 60);
      expect(ui.picker.cursor).toBe(59);
      ui.close();
      expect(ui.picker).toBeNull();
    });

    describe("on the party tab", function () {
      let run;
      beforeEach(function () {
        const profile = new Profile();
        for (const id of ["zephra", "aerin", "terrak"]) {
          profile.grantCharacter(id);
        }
        const room = new NormalRoom(0, 0, 640, 400);
        room.getPlayerSpawn = () => ({ x: 208, y: 208 });
        run = new Run({ start: room, rooms: [room] }, PLAYER_MODEL_NAMES[0], makeAppearance(), null,
          null, null, profile);
        run.inOverworld = () => true;
      });

      it("opens on Enter with several on the bench and swaps the one picked", function () {
        const ui = new UIManager();
        ui.teamSlot = 2;
        expect(run.player.party.bench().length).toBe(4);
        expect(handleTeamKey(13, ui, run)).toBe("picker");
        expect(ui.picker.slot).toBe(2);
        expect(handleTeamKey(68, ui, run)).toBe("move"); // D
        expect(handleTeamKey(68, ui, run)).toBe("move");
        const chosen = run.player.party.bench()[2].id;
        expect(handleTeamKey(13, ui, run)).toBe("swap");
        expect(ui.picker).toBeNull();
        expect(run.player.party.members[2].id).toBe(chosen);
      });

      it("goes back on Escape without changing the team", function () {
        const ui = new UIManager();
        handleTeamKey(13, ui, run);
        expect(handleTeamKey(27, ui, run)).toBe("picker");
        expect(ui.picker).toBeNull();
        expect(run.player.party.members.map((m) => m.id)).toEqual(["pyra", "frost", "volt"]);
      });

      it("swaps a named character and refuses one who is locked or on the team", function () {
        expect(run.swapTeamMember(0, "nivara")).toBe(false);
        expect(run.swapTeamMember(0, "frost")).toBe(false);
        expect(run.swapTeamMember(0, "terrak")).toBe(true);
        expect(run.player.party.members[0].id).toBe("terrak");
      });
    });
  });
});

describe("Generated party art", function () {
  it("has a valid look for every newcomer", async function () {
    const { validateLookSpec, buildLook } = await import("../tools/party-looks.mjs").catch(() => ({}));
    if (!validateLookSpec) {
      pending("the art tool is not loadable from a page");
      return;
    }
    for (const spec of Object.values(CHARACTER_LOOKS)) {
      expect(validateLookSpec(spec)).toEqual([]);
      expect(buildLook(spec).tall.down[0].rows.every((row) => row.length === 16)).toBe(true);
    }
  });
});
