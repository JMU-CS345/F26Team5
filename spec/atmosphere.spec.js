// The washed-out look after the time-skip.

describe("storyAtmosphere", function () {
  it("looks normal in every act but the curtain, and in every region but the third", function () {
    for (const stage of STORY_STAGES) {
      for (const region of [0, 1, 2]) {
        if (stage === "curtain" && region === 2) continue;
        expect(storyAtmosphere(stage, region).saturation).withContext(stage + " " + region).toBe(1);
      }
    }
    expect(storyAtmosphere("curtain", 0).saturation).toBe(1);
  });

  it("washes out the third region in the curtain act", function () {
    const look = storyAtmosphere("curtain", 2);
    expect(look.saturation).toBeGreaterThan(0);
    expect(look.saturation).toBeLessThan(1);
  });

  it("copes with an unknown stage, including names that are object keys", function () {
    expect(storyAtmosphere("nowhere", 2).saturation).toBe(1);
    expect(storyAtmosphere("toString", 2).saturation).toBe(1);
    expect(storyAtmosphere(undefined, 2).saturation).toBe(1);
  });
});
