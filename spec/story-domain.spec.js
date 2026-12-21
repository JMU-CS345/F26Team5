// Story domains, the way into one, who stands in the world in each act, and the job dialogue
// action. No fakeStorage.

describe("story domains", function () {
  let run;
  let worlds;
  const idle = { move: new p5.Vector(0, 0), fire: new p5.Vector(0, 0) };

  beforeEach(function () {
    worlds = createOverworlds(320, 160);
    run = new Run(null, PLAYER_MODEL_NAMES[0], makeAppearance(), worlds,
      (entrance, overworld) => generateDungeonFor(overworld.index,
        { seed: 20 + overworld.index, screenX: 320, screenY: 160 }),
      new FinalRoom(320, 160));
  });

  describe("STORY_DOMAINS", function () {
    it("builds every domain with a start room, its way out, waves of real enemies and a clear flag", function () {
      for (const [id, def] of Object.entries(STORY_DOMAINS)) {
        const domain = createStoryDomain(id, 320, 160);
        expect(domain.storyDomain).toBe(id);
        expect(domain.start.role).toBe("start");
        expect(domain.start.getOverworldExitEntry()).toBeTruthy();
        expect(isValidStoryFlags([def.clearFlag])).withContext(id).toBe(true);
        expect(def.waves.length).toBeGreaterThan(0);
        for (const wave of def.waves) {
          for (const type of wave) expect(ENEMY_TYPE_NAMES).withContext(id + " " + type).toContain(type);
        }
      }
    });

    it("ends the Grand Playhouse on the Brass Widow, reskinned as the Clockwork Patron", function () {
      const waves = STORY_DOMAINS["grand-playhouse"].waves;
      expect(waves[waves.length - 1]).toEqual(["BrassWidow"]);
      expect(createEnemy("BrassWidow", 0, 0) instanceof BrassWidow).toBe(true);
    });

    it("gives no domain for an unknown id", function () {
      expect(createStoryDomain("nowhere")).toBeNull();
      expect(createStoryDomain("toString")).toBeNull();
    });
  });

  describe("Run", function () {
    it("walks the player in, from the overworld only, and out again", function () {
      expect(run.inStoryDomain()).toBe(false);
      expect(run.enterStoryDomain("nowhere")).toBe(false);
      expect(run.enterStoryDomain("monastery")).toBe(true);
      expect(run.inStoryDomain()).toBe(true);
      expect(run.inStoryDomain("monastery")).toBe(true);
      expect(run.inStoryDomain("iron-keep")).toBe(false);
      expect(run.enterStoryDomain("iron-keep")).toBe(false); // not from inside one
      expect(run.leaveDungeon()).toBe(true);
      expect(run.inStoryDomain()).toBe(false);
      expect(run.inOverworld()).toBe(true);
    });

    it("is built new each time and raises its clear flag when the last wave is beaten", function () {
      run.enterStoryDomain("feral-tavern");
      const first = run.dungeon;
      expect(run.storyProgress.flags).not.toContain("feral-cleared");
      for (let frame = 0; frame < 6000 && !run.storyProgress.flags.includes("feral-cleared"); frame++) {
        run.room.enemies.forEach((enemy) => enemy.kill());
        run.update(idle);
      }
      expect(run.storyProgress.flags).toContain("feral-cleared");
      expect(run.autosavePending).toBe(true);
      run.leaveDungeon();
      run.enterStoryDomain("feral-tavern");
      expect(run.dungeon).not.toBe(first);
    });

    it("a wipe inside one leaves it behind at the waypoint", function () {
      run.enterStoryDomain("monastery");
      loneMember(run.player).takeDamage(run.player.maxHealth + 100);
      for (let i = 0; i < DEATH_FRAMES; i++) run.player.update();
      expect(run.respawnAtWaypoint()).toBe(true);
      expect(run.inStoryDomain()).toBe(false);
    });

    it("a cutscene's enterDomain effect takes the player in when it is committed", function () {
      const script = { id: "t-enter", steps: [{ type: "enterDomain", domain: "iron-keep" }] };
      const player = new CutscenePlayer();
      player.start(script, run);
      player.update(2000);
      commitCutscene(run, player.takeResult());
      expect(run.inStoryDomain("iron-keep")).toBe(true);
    });
  });

  describe("who stands in the world", function () {
    const mossaIn = (room) => room.npcs.some((npc) => npc.name === "Mossa");

    it("keeps Mossa through Act I and takes her away after it", function () {
      expect(mossaIn(worlds[0])).toBe(true);
      run.storyProgress.bossesBeaten = [0, 1, 2];
      run.storyProgress.mainRunCleared = true;
      run.storyProgress.flags = ["act1-done"];
      run.refreshNpcPresence();
      expect(mossaIn(worlds[0])).toBe(false);
      run.storyProgress.flags = [];
      run.refreshNpcPresence();
      expect(mossaIn(worlds[0])).toBe(true);
    });

    it("applies on entering a room, so the Watchtower in the third region is empty of her too", function () {
      run.storyProgress.bossesBeaten = [0, 1, 2];
      run.storyProgress.mainRunCleared = true;
      run.storyProgress.flags = ["act1-done"];
      const house = worlds[2].houses.find((h) => h.npcs.some((npc) => npc.name === "Mossa"));
      expect(house).toBeDefined();
      run.enterRoom(house);
      expect(mossaIn(house)).toBe(false);
    });

    it("leaves NPCs with no stages list in every act and keeps debug-spawned ones", function () {
      run.storyProgress.bossesBeaten = [0, 1, 2];
      run.storyProgress.mainRunCleared = true;
      run.storyProgress.flags = ["act1-done"];
      const spawned = new Npc(0, 0, "Elder", ["hi"]);
      run.room.npcs.push(spawned);
      run.refreshNpcPresence();
      expect(run.room.npcs).toContain(spawned);
      expect(run.room.npcs.some((npc) => npc.name === "Mentor")).toBe(true);
    });

    it("isNpcPresent follows the stages list", function () {
      expect(isNpcPresent({}, "legend")).toBe(true);
      expect(isNpcPresent({ stages: ["contract"] }, "contract")).toBe(true);
      expect(isNpcPresent({ stages: ["contract"] }, "monastery")).toBe(false);
      expect(isNpcPresent(null, "contract")).toBe(true);
    });

    it("a save made in Act II loads without Mossa", function () {
      run.storyProgress.bossesBeaten = [0, 1, 2];
      run.storyProgress.mainRunCleared = true;
      run.storyProgress.flags = ["act1-done"];
      const storage = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } };
      expect(saveGame(storage, run)).toBe(true);
      const loaded = runFromSave(loadSave(storage), createOverworlds(320, 160));
      expect(loaded.room.npcs.some((npc) => npc.name === "Mossa")).toBe(false);
    });
  });
});

describe("the job dialogue action", function () {
  const pages = [{ id: "ask", text: "A job?", choices: [
    { label: "Take it", action: "job", job: "feral-tavern" },
    { label: "No", action: "end" }
  ] }];

  it("hands the domain to the sketch once, when the conversation ends", function () {
    const box = new DialogueBox();
    box.start({ name: "Hank", markTalked() {} }, pages);
    box.update(100);
    box.advance();
    expect(box.completed).toBe(true);
    expect(box.takeJob()).toBe("feral-tavern");
    expect(box.takeJob()).toBeNull();
    expect(box.takeAction()).toBe("job");
  });

  it("gives no job for another choice, and forgets one when cancelled", function () {
    const box = new DialogueBox();
    box.start({ name: "Hank", markTalked() {} }, pages);
    box.update(100);
    box.moveChoice(1);
    box.advance();
    expect(box.takeJob()).toBeNull();
    box.start({ name: "Hank", markTalked() {} }, pages);
    box.job = "monastery";
    box.cancel();
    expect(box.takeJob()).toBeNull();
  });

  it("findDialogueProblems wants a known story domain", function () {
    expect(findDialogueProblems(pages)).toEqual([]);
    const bad = [{ id: "a", text: "x", choices: [{ label: "Go", action: "job", job: "nowhere" }] }];
    expect(findDialogueProblems(bad)).toEqual(["job needs a known story domain"]);
    const none = [{ id: "a", text: "x", choices: [{ label: "Go", action: "job" }] }];
    expect(findDialogueProblems(none).length).toBe(1);
  });
});
