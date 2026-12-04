describe("Credits data", function () {
  // Keep in step with the credits in assets/CREDITS.md: its table rows plus the line under it.
  const CREDITS_MD_ROWS = 6;

  it("has an entry for every credit, with no empty field", function () {
    expect(ASSET_CREDITS.length).toBe(CREDITS_MD_ROWS);
    for (const row of ASSET_CREDITS) {
      for (const field of ["asset", "creator", "source", "license"]) {
        expect(row[field].length).toBeGreaterThan(0);
      }
    }
  });

  it("shows the team, the course and every asset creator", function () {
    const lines = getCreditsLines().join("\n");
    for (const name of ["Enzo", "Nicolas", "Vincent", "Minhhai", "Prabesh", "CS345", "Fall 2026"]) {
      expect(lines).toContain(name);
    }
    for (const row of ASSET_CREDITS) {
      expect(lines).toContain(row.creator);
    }
  });
});
