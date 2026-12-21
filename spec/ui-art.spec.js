// Specs for where the HUD and effect art sits on its sheets (view/ui-art.js), and for the sprite
// helpers that fall back to shapes when a sheet is missing (view/ui-sprite-view.js).
describe("UI art positions", function () {
  const SIZES = { elements: [64, 24], hud: [80, 24], particles: [96, 64] };

  function loadSize(path) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve([img.width, img.height]);
      img.onerror = () => reject(new Error("could not load " + path));
      img.src = path;
    });
  }

  it("lists a sheet for each of the three files, in the right folders", function () {
    expect(UI_SHEETS.elements).toBe("assets/ui/elements.png");
    expect(UI_SHEETS.hud).toBe("assets/ui/hud.png");
    expect(UI_SHEETS.particles).toBe("assets/effects/particles.png");
  });

  it("has sheets of the size the layout expects", async function () {
    for (const [name, size] of Object.entries(SIZES)) {
      expect(await loadSize(UI_SHEETS[name])).withContext(name).toEqual(size);
    }
  });

  it("has an icon for every element in the model", function () {
    for (const element of ["Fire", "Ice", "Electric", "Water"]) {
      expect(elementIconPiece(element, 16)).withContext(element).not.toBeNull();
    }
    // Wind and Earth have no icon on the sheet yet: the HUD draws them with shapes
    expect(elementIconPiece("Wind", 16)).toBeNull();
    expect(elementIconPiece("Earth", 16)).toBeNull();
  });

  it("picks the 16 px icon from 12 px up and the 8 px one below, a whole number of times", function () {
    expect(elementIconPiece("Fire", 14)).toEqual({ sx: 0, sy: 0, s: 16, size: 16 });
    expect(elementIconPiece("Ice", 22)).toEqual({ sx: 16, sy: 0, s: 16, size: 16 });
    expect(elementIconPiece("Electric", 11)).toEqual({ sx: 16, sy: 16, s: 8, size: 8 });
    expect(elementIconPiece("Water", 32)).toEqual({ sx: 48, sy: 0, s: 16, size: 32 });
    for (const element of UI_ELEMENT_ORDER) {
      for (const size of [8, 11, 14, 18, 22, 30]) {
        const piece = elementIconPiece(element, size);
        expect(piece.sx + piece.s).toBeLessThanOrEqual(64);
        expect(piece.sy + piece.s).toBeLessThanOrEqual(24);
        expect(piece.size % piece.s).toBe(0);
      }
    }
  });

  it("keeps every frame of hud.png inside the sheet and its corners smaller than its middle", function () {
    for (const [name, f] of Object.entries(HUD_FRAMES)) {
      expect(f.x + f.size).withContext(name).toBeLessThanOrEqual(80);
      expect(f.y + f.size).withContext(name).toBeLessThanOrEqual(24);
      expect(f.corner * 2).withContext(name).toBeLessThan(f.size);
    }
  });

  it("cuts a frame into nine pieces that cover the box exactly", function () {
    const dest = { x: 10, y: 20, w: 100, h: 60 };
    const pieces = nineSlicePieces(HUD_FRAMES.card, dest, HUD_FRAME_SCALE);
    expect(pieces.length).toBe(9);
    expect(pieces.reduce((sum, [, , , , , , dw, dh]) => sum + dw * dh, 0)).toBe(100 * 60);
    const [, , cw, ch, dx, dy, dw, dh] = pieces[0];
    expect([cw, ch]).toEqual([6, 6]); // the corner is 6 art pixels...
    expect([dx, dy, dw, dh]).toEqual([10, 20, 12, 12]); // ...drawn 2x
    const [, , , , lx, ly, lw, lh] = pieces[8];
    expect([lx + lw, ly + lh]).toEqual([110, 80]);
  });

  it("refuses to cut a frame for a box too small for its corners", function () {
    expect(nineSlicePieces(HUD_FRAMES.slot, { x: 0, y: 0, w: 15, h: 40 }, 2)).toBeNull();
    expect(nineSlicePieces(HUD_FRAMES.slot, { x: 0, y: 0, w: 16, h: 16 }, 2)).not.toBeNull();
  });

  it("finds every particle frame inside particles.png, and wraps a frame number round", function () {
    for (const [kind, f] of Object.entries(PARTICLE_FRAMES)) {
      for (let n = 0; n < f.count; n++) {
        const [col, row] = particleCell(kind, n);
        expect((col + 1) * PARTICLE_CELL).withContext(kind).toBeLessThanOrEqual(96);
        expect((row + 1) * PARTICLE_CELL).withContext(kind).toBeLessThanOrEqual(64);
      }
    }
    expect(particleCell("flame", 4)).toEqual(particleCell("flame", 0));
    expect(particleCell("flame", -1)).toEqual(particleCell("flame", 3));
    expect(particleCell("foam", 7)).toEqual([3, 3]);
  });

  it("crops a portrait to a square that scales by a whole number into the 48 and 64 px boxes", function () {
    for (const name of Object.keys(PLAYER_ART)) {
      const model = PLAYER_ART[name];
      const crop = portraitCrop(model);
      expect(crop.sw).toBe(crop.sh);
      expect(crop.sx + crop.sw).toBeLessThanOrEqual(model.spriteW);
      expect(crop.sy + crop.sh).toBeLessThanOrEqual(model.spriteH);
      expect(48 % crop.sw).toBe(0);
      expect(64 % crop.sw).toBe(0);
    }
  });

  it("draws nothing and says so when a sheet has not loaded", function () {
    for (const name of Object.keys(uiImages)) {
      delete uiImages[name];
    }
    expect(drawElementSprite("Fire", 10, 10, 16)).toBe(false);
    expect(drawFrameSprite("card", { x: 0, y: 0, w: 100, h: 50 })).toBe(false);
    expect(drawParticle("flame", 0, 5, 5, 0, 10, 10)).toBe(false);
  });
});
