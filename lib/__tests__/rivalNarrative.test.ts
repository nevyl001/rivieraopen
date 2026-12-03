import {
  buildRivalCompetitiveCopy,
  buildRivalNarrative,
} from "@/lib/rivalNarrative";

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

  it("uses puede igualar only when the lead is one win", () => {
    expect(
      buildRivalNarrative({
        playerName: "Zaid",
        rivalName: "Edgardo",
        wins: 3,
        losses: 2,
        draws: 0,
        timesFaced: 5,
      })
    ).toBe("Zaid lidera 3–2. Edgardo puede igualar la serie.");

    expect(
      buildRivalNarrative({
        playerName: "Edgardo",
        rivalName: "Zaid",
        wins: 4,
        losses: 1,
        draws: 2,
        timesFaced: 7,
      })
    ).toBe("Edgardo lidera 4–1. Zaid busca acortar la distancia.");
  });
});

describe("buildRivalCompetitiveCopy", () => {
  it("returns dual next-meeting lines for a 4–3 series", () => {
    const copy = buildRivalCompetitiveCopy({
      playerName: "Edgardo",
      rivalName: "Zaid",
      wins: 4,
      losses: 3,
      draws: 0,
      timesFaced: 7,
    });
    expect(copy.listMessage).toContain("puede igualar");
    expect(copy.nextForPlayer).toContain("Defiende la ventaja");
    expect(copy.nextForRival).toContain("empate a una victoria");
  });

  it("returns dual lines for a 4–1 lead with draws", () => {
    const copy = buildRivalCompetitiveCopy({
      playerName: "Edgardo",
      rivalName: "Zaid",
      wins: 4,
      losses: 1,
      draws: 2,
      timesFaced: 7,
    });
    expect(copy.nextForPlayer).toContain("ya tiene 4 victorias");
    expect(copy.nextForRival).toContain("remontada");
    expect(copy.nextForRival).toContain("4–2");
  });

  it("shares the same next line on a 2–2 series", () => {
    const copy = buildRivalCompetitiveCopy({
      playerName: "Edgardo",
      rivalName: "Zaid",
      wins: 2,
      losses: 2,
      draws: 0,
      timesFaced: 4,
    });
    expect(copy.nextForPlayer).toBe(
      "Dos victorias por lado. ¿Quién se queda con la tercera?"
    );
    expect(copy.nextForRival).toBe(copy.nextForPlayer);
  });

  it("shares the same next line after a first draw", () => {
    const copy = buildRivalCompetitiveCopy({
      playerName: "Ana",
      rivalName: "Luis",
      wins: 0,
      losses: 0,
      draws: 1,
      timesFaced: 1,
    });
    expect(copy.nextForPlayer).toBe(
      "El primer duelo quedó igualado. La primera victoria sigue en juego."
    );
    expect(copy.nextForRival).toBe(copy.nextForPlayer);
  });

  it("flips perspective on the inverse profile", () => {
    const fromEdgardo = buildRivalCompetitiveCopy({
      playerName: "Edgardo",
      rivalName: "Zaid",
      wins: 4,
      losses: 1,
      draws: 2,
      timesFaced: 7,
    });
    const fromZaid = buildRivalCompetitiveCopy({
      playerName: "Zaid",
      rivalName: "Edgardo",
      wins: 1,
      losses: 4,
      draws: 2,
      timesFaced: 7,
    });
    expect(fromEdgardo.nextForPlayer).toContain("Edgardo");
    expect(fromZaid.nextForPlayer).toContain("remontada");
    expect(fromZaid.nextForRival).toContain("Edgardo");
  });
});
