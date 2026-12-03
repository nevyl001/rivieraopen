import { buildRivalNarrative } from "@/lib/rivalNarrative";

describe("buildRivalNarrative", () => {
  it("describes a 1–1 series", () => {
    expect(
      buildRivalNarrative({
        playerName: "Edgardo",
        rivalName: "Zaid",
        wins: 1,
        losses: 1,
        draws: 0,
        timesFaced: 2,
      })
    ).toBe("Van 1–1. El próximo cruce puede romper el empate.");
  });

  it("describes a 0–2 deficit", () => {
    expect(
      buildRivalNarrative({
        playerName: "Edgardo",
        rivalName: "Nevyl",
        wins: 0,
        losses: 2,
        draws: 0,
        timesFaced: 2,
      })
    ).toBe("Nevyl lleva 2 victorias. Edgardo va por la primera.");
  });

  it("describes a first win", () => {
    expect(
      buildRivalNarrative({
        playerName: "Axel",
        rivalName: "Edgardo",
        wins: 1,
        losses: 0,
        draws: 0,
        timesFaced: 1,
      })
    ).toBe("Axel ganó el primer cruce. La revancha está abierta.");
  });

  it("describes a first draw", () => {
    expect(
      buildRivalNarrative({
        playerName: "Ana",
        rivalName: "Luis",
        wins: 0,
        losses: 0,
        draws: 1,
        timesFaced: 1,
      })
    ).toBe("Su primer partido terminó en empate. La serie sigue abierta.");
  });
});
