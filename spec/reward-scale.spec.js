describe("Skull Domain rewards", () => {
  const jelly = () => createEnemy("Jelly", 0, 0);

  it("pay less than the same kill elsewhere", () => {
    const middle = () => 0.5;
    expect(rollGoldDrop(jelly(), middle)).toBe(40);
    expect(rollGoldDrop(jelly(), middle, BALANCE.skullRewardScale)).toBe(20);
    expect(xpForEnemy(jelly())).toBe(16);
    expect(xpForEnemy(jelly(), BALANCE.skullRewardScale)).toBe(6);
  });

  it("are scaled in every room of the domain, and nowhere else", () => {
    for (const room of createSkullDomain().rooms) {
      expect(room.rewardScale).toBe(0.4);
    }
    expect(createSpireChamber(new SpireAttempt(1)).start.rewardScale).toBeUndefined();
  });
});
