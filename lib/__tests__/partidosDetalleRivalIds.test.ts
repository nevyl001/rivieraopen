import {
  extractPartidosDetalle,
  partidosDetalleToPlayerHistory,
} from "@/lib/partidosDetalleService";

describe("partidosDetalle rival legacy ids", () => {
  it("passes rival_legacy_ids onto player history matches", () => {
    const metadata = {
      partidos_detalle: [
        {
          ronda: 1,
          fase: "Jornada 1",
          rival: "A / B",
          games_favor: 6,
          games_contra: 4,
          resultado: "win" as const,
          fecha: "2026-11-11",
          rival_legacy_ids: ["uuid-1", "uuid-2"],
        },
      ],
    };

    const rows = extractPartidosDetalle(metadata);
    expect(rows[0].rival_legacy_ids).toEqual(["uuid-1", "uuid-2"]);

    const partidos = partidosDetalleToPlayerHistory(metadata, "2026-11-11");
    expect(partidos[0].rivalLegacyIds).toEqual(["uuid-1", "uuid-2"]);
    expect(partidos[0].sortDate).toBe("2026-11-11");
  });
});