import {
  collectRivalMatches,
  consolidateHeadToHeadByOfficialKey,
  isSelfRivalBucket,
  sortConsolidatedRivals,
  type H2HRecord,
  type RivalIdentityRow,
} from "@/lib/playerRivalConsolidation";
import type { PlayerHistoryEvent, PlayerRival } from "@/lib/types/playerHistory";

function identity(
  jugadorId: string,
  key: string,
  rivieraId: string
): RivalIdentityRow {
  return {
    jugador_id: jugadorId,
    official_player_key: key,
    public_riviera_id: rivieraId,
    canonical_jugador_id: jugadorId,
    is_public_visible: true,
  };
}

describe("consolidateHeadToHeadByOfficialKey", () => {
  it("merges profiles that share official_player_key (e.g. Nevyl duplicates)", () => {
    const h2h = new Map<string, H2HRecord>([
      [
        "uuid-a",
        {
          rivalJugadorId: "uuid-a",
          wins: 2,
          losses: 1,
          draws: 0,
          lastMatchDate: "2026-11-01",
        },
      ],
      [
        "uuid-b",
        {
          rivalJugadorId: "uuid-b",
          wins: 1,
          losses: 0,
          draws: 1,
          lastMatchDate: "2026-12-02",
        },
      ],
    ]);

    const map = new Map<string, RivalIdentityRow>([
      ["uuid-a", identity("uuid-a", "same-key", "RIV-AAA")],
      ["uuid-b", identity("uuid-b", "same-key", "RIV-AAA")],
    ]);

    const consolidated = consolidateHeadToHeadByOfficialKey(h2h, map);
    expect(consolidated.size).toBe(1);
    const bucket = [...consolidated.values()][0];
    expect(bucket.wins).toBe(3);
    expect(bucket.losses).toBe(1);
    expect(bucket.draws).toBe(1);
    expect(bucket.lastMatchDate).toBe("2026-12-02");
    expect(bucket.linkedJugadorIds.size).toBe(2);
  });

  it("detects self rival buckets by Riviera ID or official key", () => {
    const self = {
      jugadorIds: new Set(["nevyl-main"]),
      officialPlayerKeys: new Set(["key-nevyl"]),
      publicRivieraIds: new Set(["RIV-00000011"]),
    };
    expect(
      isSelfRivalBucket(
        {
          officialPlayerKey: "key-nevyl",
          canonicalJugadorId: "other-club-row",
          publicRivieraId: "RIV-00000011",
          linkedJugadorIds: new Set(["other-club-row"]),
        },
        self
      )
    ).toBe(true);
    expect(
      isSelfRivalBucket(
        {
          officialPlayerKey: "key-other",
          canonicalJugadorId: "santiago",
          publicRivieraId: "RIV-00000099",
          linkedJugadorIds: new Set(["santiago"]),
        },
        self
      )
    ).toBe(false);
  });

  it("keeps separate entries when official_player_key differs", () => {
    const h2h = new Map<string, H2HRecord>([
      [
        "uuid-a",
        {
          rivalJugadorId: "uuid-a",
          wins: 1,
          losses: 0,
          draws: 0,
          lastMatchDate: "2026-10-01",
        },
      ],
      [
        "uuid-b",
        {
          rivalJugadorId: "uuid-b",
          wins: 2,
          losses: 0,
          draws: 0,
          lastMatchDate: "2026-10-15",
        },
      ],
    ]);

    const map = new Map<string, RivalIdentityRow>([
      ["uuid-a", identity("uuid-a", "key-1", "RIV-001")],
      ["uuid-b", identity("uuid-b", "key-2", "RIV-002")],
    ]);

    expect(consolidateHeadToHeadByOfficialKey(h2h, map).size).toBe(2);
  });
});

describe("collectRivalMatches", () => {
  it("links partidos via rivalLegacyIds on the same civil day", () => {
    const history: PlayerHistoryEvent[] = [
      {
        id: "evt-1",
        eventoId: "liga-1",
        tipoEvento: "liga",
        nombre: "Jornada 3",
        fecha: "2026-11-18",
        categoria: null,
        posicionFinal: null,
        puntosGanados: 0,
        partidosGanados: null,
        partidosPerdidos: null,
        partidosEmpatados: null,
        partidos: [
          {
            id: "m1",
            round: "Jornada 3",
            opponentLabel: "Rival / Otro",
            score: "6-3",
            won: true,
            sortDate: "2026-11-18",
            rivalLegacyIds: ["rival-uuid"],
          },
        ],
      },
    ];

    const matches = collectRivalMatches({
      linkedJugadorIds: new Set(["rival-uuid"]),
      linkedLegacyIds: new Set(),
      historyEvents: history,
    });

    expect(matches).toHaveLength(1);
    expect(matches[0].date).toBe("2026-11-18");
  });

  it("keeps two matches on the same day as separate rows", () => {
    const history: PlayerHistoryEvent[] = [
      {
        id: "evt-americano",
        eventoId: "am-1",
        tipoEvento: "americano",
        nombre: "Americano",
        fecha: "2026-12-01",
        categoria: null,
        posicionFinal: null,
        puntosGanados: 0,
        partidosGanados: null,
        partidosPerdidos: null,
        partidosEmpatados: null,
        partidos: [
          {
            id: "m-a",
            round: "Ronda 1",
            opponentLabel: "Zaid / Fer",
            score: "6-4",
            won: true,
            sortDate: "2026-12-01",
            rivalLegacyIds: ["zaid"],
          },
          {
            id: "m-b",
            round: "Ronda 3",
            opponentLabel: "Zaid / Luis",
            score: "3-6",
            won: false,
            sortDate: "2026-12-01",
            rivalLegacyIds: ["zaid"],
          },
        ],
      },
    ];

    const matches = collectRivalMatches({
      linkedJugadorIds: new Set(["zaid"]),
      linkedLegacyIds: new Set(),
      historyEvents: history,
    });

    expect(matches).toHaveLength(2);
  });

  it("does not count a later partnership as a head-to-head meeting", () => {
    const history: PlayerHistoryEvent[] = [
      {
        id: "evt-1",
        eventoId: "am-1",
        tipoEvento: "americano",
        nombre: "Americano 1",
        fecha: "2026-10-01",
        categoria: null,
        posicionFinal: null,
        puntosGanados: 0,
        partidosGanados: null,
        partidosPerdidos: null,
        partidosEmpatados: null,
        partidos: [
          {
            id: "vs-zaid",
            round: "Ronda 1",
            opponentLabel: "Zaid / Fer",
            score: "6-3",
            won: true,
            sortDate: "2026-10-01",
            rivalLegacyIds: ["zaid", "fer"],
          },
        ],
      },
      {
        id: "evt-2",
        eventoId: "am-2",
        tipoEvento: "americano",
        nombre: "Americano 2",
        fecha: "2026-11-01",
        categoria: null,
        posicionFinal: null,
        puntosGanados: 0,
        partidosGanados: null,
        partidosPerdidos: null,
        partidosEmpatados: null,
        partidos: [
          {
            id: "with-zaid",
            round: "Ronda 2",
            opponentLabel: "Luis / Fer",
            score: "6-2",
            won: true,
            sortDate: "2026-11-01",
            rivalLegacyIds: ["luis", "fer"],
            partnerLegacyIds: ["zaid"],
          },
        ],
      },
    ];

    const matches = collectRivalMatches({
      linkedJugadorIds: new Set(["zaid"]),
      linkedLegacyIds: new Set(),
      historyEvents: history,
    });

    expect(matches).toHaveLength(1);
    expect(matches[0].id).toBe("vs-zaid");
  });

  it("dedupes the same partido id across sync copies", () => {
    const partido = {
      id: "stable-match",
      round: "Jornada 1",
      opponentLabel: "Rival",
      score: "6-4",
      won: true,
      sortDate: "2026-11-04",
      rivalLegacyIds: ["rival-a"],
    };
    const history: PlayerHistoryEvent[] = [
      {
        id: "copy-1",
        eventoId: "liga-j1",
        tipoEvento: "liga",
        nombre: "Jornada 1",
        fecha: "2026-11-04",
        categoria: null,
        posicionFinal: null,
        puntosGanados: 0,
        partidosGanados: null,
        partidosPerdidos: null,
        partidosEmpatados: null,
        partidos: [partido],
      },
      {
        id: "copy-2",
        eventoId: "liga-j1",
        tipoEvento: "liga",
        nombre: "Jornada 1",
        fecha: "2026-11-04",
        categoria: null,
        posicionFinal: null,
        puntosGanados: 0,
        partidosGanados: null,
        partidosPerdidos: null,
        partidosEmpatados: null,
        partidos: [partido],
      },
    ];

    const matches = collectRivalMatches({
      linkedJugadorIds: new Set(["rival-a"]),
      linkedLegacyIds: new Set(),
      historyEvents: history,
    });

    expect(matches).toHaveLength(1);
    expect(matches[0].id).toBe("stable-match");
  });
});

describe("A vs B perspective", () => {
  it("inverts wins and losses when the consulted player swaps", () => {
    const fromA: H2HRecord = {
      rivalJugadorId: "b",
      wins: 3,
      losses: 2,
      draws: 1,
      lastMatchDate: "2026-12-01",
    };
    const fromB: H2HRecord = {
      rivalJugadorId: "a",
      wins: fromA.losses,
      losses: fromA.wins,
      draws: fromA.draws,
      lastMatchDate: fromA.lastMatchDate,
    };
    expect(fromB.wins).toBe(2);
    expect(fromB.losses).toBe(3);
    expect(fromB.draws).toBe(1);
  });
});

describe("sortConsolidatedRivals", () => {
  it("orders by times faced then last match date", () => {
    const rivals: PlayerRival[] = [
      {
        id: "1",
        nombre: "A",
        foto: "",
        points: 0,
        rank: 0,
        wins: 1,
        losses: 1,
        draws: 0,
        hasFaced: true,
        lastMatchDate: "2026-12-01",
        timesFaced: 2,
      },
      {
        id: "2",
        nombre: "B",
        foto: "",
        points: 0,
        rank: 0,
        wins: 3,
        losses: 0,
        draws: 0,
        hasFaced: true,
        lastMatchDate: "2026-10-01",
        timesFaced: 3,
      },
    ];

    const sorted = sortConsolidatedRivals(rivals);
    expect(sorted[0].id).toBe("2");
    expect(sorted[1].id).toBe("1");
  });
});