describe("Shot trail", function () {
  it("keeps only the most recent positions, oldest first", function () {
    const shot = new Projectile(0, 0, new p5.Vector(1, 0));
    const room = { collidesWithWall: () => false };
    for (let i = 0; i < TRAIL_LENGTH + 5; i++) {
      shot.update(room);
    }
    expect(shot.trail.length).toBe(TRAIL_LENGTH);
    expect(shot.trail[0].x).toBeLessThan(shot.trail[TRAIL_LENGTH - 1].x);
  });
});
