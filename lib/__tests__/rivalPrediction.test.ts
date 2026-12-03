import {
  decidePrediction,
  expectWinProbability,
} from "@/lib/rivalPrediction";

describe("expectWinProbability", () => {
  it("returns 0.5 when ratings are equal", () => {
    expect(expectWinProbability(3.0, 3.0)).toBeCloseTo(0.5, 5);
  });

  it("favors the higher-rated player", () => {
    expect(expectWinProbability(3.5, 3.0)).toBeGreaterThan(0.5);
    expect(expectWinProbability(3.0, 3.5)).toBeLessThan(0.5);
  });

  it("matches aplicar_rating_partido exponent scale 0.4", () => {
    const ea = expectWinProbability(3.2, 3.0);
    const manual = 1 / (1 + Math.pow(10, (3.0 - 3.2) / 0.4));
    expect(ea).toBeCloseTo(manual, 10);
  });
});

describe("decidePrediction", () => {
  it("stays in formation with fewer than 3 meetings", () => {
    const result = decidePrediction({
      wins: 1,
      losses: 0,
      draws: 0,
      timesFaced: 1,
      ratingA: 3.2,
      ratingB: 3.0,
    });
    expect(result.forming).toBe(true);
    expect(result.winProbabilityPercent).toBeUndefined();
  });

  it("does not invent 50% when ratings missing", () => {
    const result = decidePrediction({
      wins: 3,
      losses: 1,
      draws: 0,
      timesFaced: 4,
      ratingA: null,
      ratingB: 3.1,
    });
    expect(result.forming).toBe(true);
    expect(result.winProbabilityPercent).toBeUndefined();
  });

  it("stays forming with only 3–4 meetings even if ratings exist", () => {
    const result = decidePrediction({
      wins: 2,
      losses: 2,
      draws: 0,
      timesFaced: 4,
      ratingA: 3.4,
      ratingB: 3.0,
    });
    expect(result.forming).toBe(true);
    expect(result.winProbabilityPercent).toBeUndefined();
  });

  it("returns percent when H2H sample and ratings are sufficient", () => {
    const result = decidePrediction({
      wins: 3,
      losses: 2,
      draws: 0,
      timesFaced: 5,
      ratingA: 3.4,
      ratingB: 3.0,
    });
    expect(result.forming).toBe(false);
    expect(result.winProbabilityPercent).toBeGreaterThan(50);
    expect(result.winProbabilityPercent).toBeLessThanOrEqual(100);
  });
});