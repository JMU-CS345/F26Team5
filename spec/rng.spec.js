// The shared seeded random numbers.

describe("Shared RNG", function () {
  it("gives the same numbers for the same seed, as before the move", function () {
    const a = createRng(1);
    const b = createRng(1);
    const first = a();
    expect(first).toBe(b());
    expect(first).toBeCloseTo(0.6270739405881613, 12);
  });

  it("shuffles a copy and keeps every item", function () {
    const list = [1, 2, 3, 4, 5];
    const mixed = shuffled(list, createRng(3));
    expect(list).toEqual([1, 2, 3, 4, 5]);
    expect(mixed.slice().sort()).toEqual(list);
    expect(shuffled(list, createRng(3))).toEqual(mixed);
  });

  it("randInt covers both ends and stays inside", function () {
    const rng = createRng(4);
    const seen = new Set();
    for (let i = 0; i < 200; i++) {
      seen.add(randInt(2, 5, rng));
    }
    expect([...seen].sort()).toEqual([2, 3, 4, 5]);
  });

  it("pick returns items from the list", function () {
    expect(pick(["a", "b"], () => 0)).toBe("a");
    expect(pick(["a", "b"], () => 0.99)).toBe("b");
  });

  it("weightedPick follows the weights and never picks a zero weight", function () {
    expect(weightedPick(["a", "b", "c"], [0, 1, 3], () => 0)).toBe("b");
    expect(weightedPick(["a", "b", "c"], [0, 1, 3], () => 0.5)).toBe("c");
    expect(() => weightedPick(["a"], [0], () => 0)).toThrowError(RangeError);
  });
});
