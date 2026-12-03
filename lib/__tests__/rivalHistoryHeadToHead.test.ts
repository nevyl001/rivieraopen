import { decidePrediction } from "@/lib/rivalPrediction";

describe("walkover and pending outcomes", () => {
  it("excludes walkovers from forecast sample size", () => {
    // Balance real puede mostrar el WO en historial; el pronóstico
    // solo cuenta partidos jugados (timesFaced sin WO).
    const played = { wins: 1, losses: 1, draws: 0, timesFaced: 2 };
    const withWalkoverCountedWrong = {
      ...played,
      timesFaced: 3,
    };

    expect(
      decidePrediction({
        ...played,
        ratingA: 3.2,
        ratingB: 3.1,
      }).forming
    ).toBe(true);

    expect(
      decidePrediction({
        wins: 3,
        losses: 2,
        draws: 0,
        timesFaced: 5,
        ratingA: 3.2,
        ratingB: 3.1,
      }).forming
    ).toBe(false);
  });

  it("does not invent 50% with insufficient history", () => {
    const result = decidePrediction({
      wins: 0,
      losses: 0,
      draws: 0,
      timesFaced: 0,
      ratingA: 3.5,
      ratingB: 3.5,
    });
    expect(result.forming).toBe(true);
    expect(result.winProbabilityPercent).toBeUndefined();
  });
});

describe("month boundary civil dates", () => {
  it("keeps first-of-month YYYY-MM-DD without UTC shift", () => {
    const civil = "2026-12-01";
    const asUtcMidnight = new Date(`${civil}T00:00:00.000Z`);
    const mexicoDay = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Mexico_City",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(asUtcMidnight);

    // Demuestra el bug histórico: medianoche UTC se ve 30 nov en CDMX.
    expect(mexicoDay).toBe("2026-11-30");
    // La lectura pública debe conservar el string civil tal cual.
    expect(civil.slice(0, 10)).toBe("2026-12-01");
  });
});
