describe("findOpenSpot", function () {
  // A small room with a wall of interior wall two tiles thick across it, at columns 4 and 5.
  function roomWithWall() {
    const room = new NormalRoom(32, 64, 160, 160);
    for (let row = 1; row <= 8; row++) {
      room.setTile(4, row, TILE.INTERIOR_WALL);
      room.setTile(5, row, TILE.INTERIOR_WALL);
    }
    return room;
  }

  it("finds the nearest spot clear of walls and pits, and leaves the entity where it was", function () {
    const room = roomWithWall();
    room.setTile(3, 3, TILE.PIT); // the open floor just left of the wall, in one row
    const player = new Player(98, 100, "Fire");
    const spot = findOpenSpot(room, player);
    expect([player.pos.x, player.pos.y]).toEqual([98, 100]);
    player.pos.set(spot.x, spot.y);
    expect(room.collidesWithWall(player.getBounds())).toBe(false);
    expect(room.pitTilesUnder(player.getBounds()).length).toBe(0);
    expect(Math.abs(spot.x - 98)).toBeLessThan(64);
  });

  it("is null when there is no open floor in reach", function () {
    const room = new NormalRoom(0, 0, 64, 64);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        room.setTile(col, row, TILE.WALL);
      }
    }
    expect(findOpenSpot(room, new Player(24, 24, "Fire"))).toBeNull();
  });
});
