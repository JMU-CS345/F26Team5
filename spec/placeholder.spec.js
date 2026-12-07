function lockedRun(stage = 0) {
  return {
    room: new NormalRoom(0, 0, 640, 400),
    stage,
    chestsSinceRare: 0,
    player: new Player(100, 100, "Fire")
  };
}