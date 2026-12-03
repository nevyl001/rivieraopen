import { getSupabaseClient } from "@/lib/supabaseClient";
import type { RivalMatch } from "@/lib/types/playerHistory";
import type { H2HRecord } from "@/lib/playerRivalConsolidation";

export interface PlayerIdentityBundle {
  jugadorIds: string[];
  legacyPlayerIds: string[];
  ligaJugadorIds: string[];
}

export interface SourceMatchRow {
  matchKey: string;
  rivalJugadorId: string;
  outcome: "win" | "loss" | "draw";
  matchDate: string | null;
  eventName: string;
  eventType: string;
  score: string;
  isWalkover?: boolean;
  clubName?: string | null;
  round?: string;
}

function civilDay(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  return null;
}

function updateH2H(
  map: Map<string, H2HRecord>,
  rivalId: string,
  outcome: "win" | "loss" | "draw",
  matchDate: string | null
) {
  const current = map.get(rivalId) ?? {
    rivalJugadorId: rivalId,
    wins: 0,
    losses: 0,
    draws: 0,
    lastMatchDate: null,
  };
  if (outcome === "win") current.wins += 1;
  else if (outcome === "loss") current.losses += 1;
  else current.draws += 1;
  if (matchDate && (!current.lastMatchDate || matchDate > current.lastMatchDate)) {
    current.lastMatchDate = matchDate;
  }
  map.set(rivalId, current);
}

/**
 * Carga perfiles Riviera del jugador (y ligados) para IDs legacy / liga.
 */
export async function fetchPlayerIdentityBundle(
  jugadorId: string
): Promise<PlayerIdentityBundle> {
  const empty: PlayerIdentityBundle = {
    jugadorIds: [jugadorId],
    legacyPlayerIds: [],
    ligaJugadorIds: [],
  };
  const supabase = getSupabaseClient();
  if (!supabase) return empty;

  const { data, error } = await supabase.rpc(
    "list_linked_riviera_jugador_profiles",
    { p_jugador_id: jugadorId }
  );

  if (error) {
    console.error("list_linked_riviera_jugador_profiles:", error.message);
    const { data: self } = await supabase
      .from("riviera_jugadores")
      .select("id, legacy_player_id, legacy_liga_jugador_id")
      .eq("id", jugadorId)
      .maybeSingle();
    return {
      jugadorIds: [jugadorId],
      legacyPlayerIds: self?.legacy_player_id
        ? [String(self.legacy_player_id)]
        : [],
      ligaJugadorIds: self?.legacy_liga_jugador_id
        ? [String(self.legacy_liga_jugador_id)]
        : [],
    };
  }

  const linked = (data ?? []) as Array<{
    jugador_id: string;
    legacy_player_id: string | null;
    legacy_liga_jugador_id: string | null;
  }>;

  const jugadorIds = [
    ...new Set(
      linked.map((r) => String(r.jugador_id)).filter(Boolean).concat(jugadorId)
    ),
  ];

  return {
    jugadorIds,
    legacyPlayerIds: [
      ...new Set(
        linked
          .map((r) => r.legacy_player_id?.toString().trim())
          .filter((id): id is string => Boolean(id))
      ),
    ],
    ligaJugadorIds: [
      ...new Set(
        linked
          .map((r) => r.legacy_liga_jugador_id?.toString().trim())
          .filter((id): id is string => Boolean(id))
      ),
    ],
  };
}

/** Mapa de cualquier id conocido → riviera_jugadores.id canónico de ese perfil. */
export async function buildBroadIdToJugadorMap(
  candidateIds: string[]
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!candidateIds.length) return map;
  const supabase = getSupabaseClient();
  if (!supabase) return map;

  const unique = [...new Set(candidateIds.filter(Boolean))];
  // Solo mapear IDs que existan en riviera_jugadores (nunca dejar un liga_id crudo).
  const addRows = (rows: Array<Record<string, unknown>>) => {
    for (const row of rows) {
      const jid = String(row.id);
      map.set(jid, jid);
      if (row.legacy_player_id) map.set(String(row.legacy_player_id), jid);
      if (row.legacy_liga_jugador_id) {
        map.set(String(row.legacy_liga_jugador_id), jid);
      }
    }
  };

  const [byId, byLegacy, byLiga] = await Promise.all([
    supabase
      .from("riviera_jugadores")
      .select("id, legacy_player_id, legacy_liga_jugador_id")
      .in("id", unique),
    supabase
      .from("riviera_jugadores")
      .select("id, legacy_player_id, legacy_liga_jugador_id")
      .in("legacy_player_id", unique),
    supabase
      .from("riviera_jugadores")
      .select("id, legacy_player_id, legacy_liga_jugador_id")
      .in("legacy_liga_jugador_id", unique),
  ]);

  addRows(dataRows(byId.data));
  addRows(dataRows(byLegacy.data));
  addRows(dataRows(byLiga.data));

  return map;
}

function dataRows(
  data: unknown
): Array<Record<string, unknown>> {
  return Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];
}

/**
 * Deriva cruces desde tablas de origen (liga, matches/reta, duelo 2v2).
 * Deduplica por matchKey estable del formato.
 */
export async function collectSourceRivalMatches(
  bundle: PlayerIdentityBundle
): Promise<{ h2h: Map<string, H2HRecord>; matchesByRival: Map<string, RivalMatch[]>; sourceRows: SourceMatchRow[] }> {
  const h2h = new Map<string, H2HRecord>();
  const matchesByRival = new Map<string, RivalMatch[]>();
  const sourceRows: SourceMatchRow[] = [];
  const seen = new Set<string>();
  const supabase = getSupabaseClient();
  if (!supabase) return { h2h, matchesByRival, sourceRows };

  const myJugador = new Set(bundle.jugadorIds);
  const myLegacy = new Set(bundle.legacyPlayerIds);
  const myLiga = new Set(bundle.ligaJugadorIds);

  const pushRow = (row: SourceMatchRow) => {
    if (seen.has(row.matchKey)) return;
    if (myJugador.has(row.rivalJugadorId)) return;
    seen.add(row.matchKey);
    sourceRows.push(row);
    if (!row.isWalkover) {
      updateH2H(h2h, row.rivalJugadorId, row.outcome, row.matchDate);
    }
    const list = matchesByRival.get(row.rivalJugadorId) ?? [];
    list.push({
      id: row.matchKey,
      eventName: row.eventName,
      eventType: row.eventType,
      date: row.matchDate,
      round: row.round,
      score: row.score,
      won: row.outcome === "win",
      isDraw: row.outcome === "draw",
      isWalkover: row.isWalkover,
      clubName: row.clubName ?? null,
    });
    matchesByRival.set(row.rivalJugadorId, list);
  };

  // --- Liga ---
  if (bundle.ligaJugadorIds.length) {
    const ligaFilter = bundle.ligaJugadorIds.join(",");
    const { data: parejas } = await supabase
      .from("liga_jornada_parejas")
      .select("id, jugador1_id, jugador2_id, jornada_id")
      .or(
        `jugador1_id.in.(${ligaFilter}),jugador2_id.in.(${ligaFilter})`
      );

    const parejaIds = dataRows(parejas).map((p) => String(p.id));
    const parejaById = new Map(dataRows(parejas).map((p) => [String(p.id), p]));

    if (parejaIds.length) {
      const { data: partidos } = await supabase
        .from("liga_partidos")
        .select(
          "id, pareja1_id, pareja2_id, score_pareja1, score_pareja2, estado, created_at, ronda, jornada_id"
        )
        .eq("estado", "completed")
        .or(
          `pareja1_id.in.(${parejaIds.join(",")}),pareja2_id.in.(${parejaIds.join(",")})`
        );

      const jornadaIds = [
        ...new Set(
          dataRows(partidos)
            .map((p) => String(p.jornada_id ?? ""))
            .filter(Boolean)
        ),
      ];
      const jornadaFecha = new Map<string, string>();
      if (jornadaIds.length) {
        const { data: jornadas } = await supabase
          .from("liga_jornadas")
          .select("id, fecha, numero")
          .in("id", jornadaIds);
        for (const j of dataRows(jornadas)) {
          if (j.fecha) jornadaFecha.set(String(j.id), String(j.fecha).slice(0, 10));
        }
      }

      const allLigaIds = new Set<string>();
      for (const p of dataRows(parejas)) {
        if (p.jugador1_id) allLigaIds.add(String(p.jugador1_id));
        if (p.jugador2_id) allLigaIds.add(String(p.jugador2_id));
      }
      const idMap = await buildBroadIdToJugadorMap([...allLigaIds]);

      for (const raw of dataRows(partidos)) {
        const p1 = parejaById.get(String(raw.pareja1_id));
        const p2 = parejaById.get(String(raw.pareja2_id));
        if (!p1 || !p2) continue;
        const side1 = [p1.jugador1_id, p1.jugador2_id].filter(Boolean).map(String);
        const side2 = [p2.jugador1_id, p2.jugador2_id].filter(Boolean).map(String);
        const in1 = side1.some((id) => myLiga.has(id));
        const in2 = side2.some((id) => myLiga.has(id));
        if (!in1 && !in2) continue;
        if (in1 && in2) continue;

        const s1 = Number(raw.score_pareja1 ?? 0);
        const s2 = Number(raw.score_pareja2 ?? 0);
        if (s1 === 0 && s2 === 0) continue;

        const myScore = in1 ? s1 : s2;
        const oppScore = in1 ? s2 : s1;
        const outcome: "win" | "loss" | "draw" =
          myScore > oppScore ? "win" : myScore < oppScore ? "loss" : "draw";
        const oppSide = in1 ? side2 : side1;
        const matchDate =
          jornadaFecha.get(String(raw.jornada_id ?? "")) ??
          civilDay(String(raw.created_at ?? ""));
        const jornadaNum = raw.ronda != null ? `Ronda ${raw.ronda}` : undefined;

        for (const oppLigaId of oppSide) {
          const rivalJugadorId = idMap.get(oppLigaId);
          if (!rivalJugadorId) continue;
          pushRow({
            matchKey: `liga:${raw.id}:${rivalJugadorId}`,
            rivalJugadorId,
            outcome,
            matchDate,
            eventName: "Liga",
            eventType: "liga",
            score: `${myScore}-${oppScore}`,
            round: jornadaNum,
          });
        }
      }
    }
  }

  // --- Matches / reta ---
  if (bundle.legacyPlayerIds.length) {
    const legacyFilter = bundle.legacyPlayerIds.join(",");
    const { data: pairs } = await supabase
      .from("pairs")
      .select("id, player1_id, player2_id")
      .or(`player1_id.in.(${legacyFilter}),player2_id.in.(${legacyFilter})`);

    const myPairIds = dataRows(pairs).map((p) => String(p.id));
    const pairById = new Map(dataRows(pairs).map((p) => [String(p.id), p]));

    if (myPairIds.length) {
      const { data: matchRows } = await supabase
        .from("matches")
        .select(
          "id, pair1_id, pair2_id, pair1_score, pair2_score, created_at, status, tournament_id, games ( pair1_games, pair2_games )"
        )
        .eq("status", "finished")
        .or(
          `pair1_id.in.(${myPairIds.join(",")}),pair2_id.in.(${myPairIds.join(",")})`
        );

      const oppPairIds = new Set<string>();
      for (const raw of dataRows(matchRows)) {
        const in1 = myPairIds.includes(String(raw.pair1_id));
        const in2 = myPairIds.includes(String(raw.pair2_id));
        if (!in1 && !in2) continue;
        oppPairIds.add(String(in1 ? raw.pair2_id : raw.pair1_id));
      }

      if (oppPairIds.size) {
        const { data: oppPairs } = await supabase
          .from("pairs")
          .select("id, player1_id, player2_id")
          .in("id", [...oppPairIds]);
        for (const p of dataRows(oppPairs)) {
          pairById.set(String(p.id), p);
        }
      }

      const allLegacy = new Set<string>();
      for (const p of pairById.values()) {
        if (p.player1_id) allLegacy.add(String(p.player1_id));
        if (p.player2_id) allLegacy.add(String(p.player2_id));
      }
      const idMap = await buildBroadIdToJugadorMap([...allLegacy]);

      for (const raw of dataRows(matchRows)) {
        const in1 = myPairIds.includes(String(raw.pair1_id));
        const in2 = myPairIds.includes(String(raw.pair2_id));
        if (!in1 && !in2) continue;

        const gameRows = Array.isArray(raw.games)
          ? raw.games
          : raw.games
            ? [raw.games]
            : [];
        let outcome: "win" | "loss" | "draw";
        let myScore = 0;
        let oppScore = 0;
        if (gameRows.length) {
          for (const game of gameRows as Array<Record<string, unknown>>) {
            myScore += in1
              ? Number(game.pair1_games ?? 0)
              : Number(game.pair2_games ?? 0);
            oppScore += in1
              ? Number(game.pair2_games ?? 0)
              : Number(game.pair1_games ?? 0);
          }
          outcome =
            myScore > oppScore ? "win" : myScore < oppScore ? "loss" : "draw";
        } else {
          myScore = in1
            ? Number(raw.pair1_score ?? 0)
            : Number(raw.pair2_score ?? 0);
          oppScore = in1
            ? Number(raw.pair2_score ?? 0)
            : Number(raw.pair1_score ?? 0);
          if (myScore === 0 && oppScore === 0) continue;
          outcome =
            myScore > oppScore ? "win" : myScore < oppScore ? "loss" : "draw";
        }

        const oppPair = pairById.get(
          String(in1 ? raw.pair2_id : raw.pair1_id)
        );
        const oppLegacy = [oppPair?.player1_id, oppPair?.player2_id]
          .filter(Boolean)
          .map(String);
        const matchDate = civilDay(String(raw.created_at ?? ""));

        for (const legacyId of oppLegacy) {
          if (myLegacy.has(legacyId)) continue;
          const rivalJugadorId = idMap.get(legacyId);
          if (!rivalJugadorId) continue;
          pushRow({
            matchKey: `match:${raw.id}:${rivalJugadorId}`,
            rivalJugadorId,
            outcome,
            matchDate,
            eventName: "Reta / Torneo",
            eventType: "reta",
            score: `${myScore}-${oppScore}`,
          });
        }
      }
    }
  }

  // --- Duelo 2v2 ---
  if (bundle.jugadorIds.length) {
    const jFilter = bundle.jugadorIds.join(",");
    const { data: duelos } = await supabase
      .from("duelos_2v2")
      .select(
        "id, estado, ganador, finalizado_at, created_at, nombre, lugar, sets_pareja_a, sets_pareja_b, detalle_sets, pareja_a_j1_id, pareja_a_j2_id, pareja_b_j1_id, pareja_b_j2_id, pareja_a_j1_nombre, pareja_a_j2_nombre, pareja_b_j1_nombre, pareja_b_j2_nombre"
      )
      .eq("estado", "finalizado")
      .or(
        [
          `pareja_a_j1_id.in.(${jFilter})`,
          `pareja_a_j2_id.in.(${jFilter})`,
          `pareja_b_j1_id.in.(${jFilter})`,
          `pareja_b_j2_id.in.(${jFilter})`,
        ].join(",")
      );

    for (const raw of dataRows(duelos)) {
      const sideA = [raw.pareja_a_j1_id, raw.pareja_a_j2_id]
        .filter(Boolean)
        .map(String);
      const sideB = [raw.pareja_b_j1_id, raw.pareja_b_j2_id]
        .filter(Boolean)
        .map(String);
      const inA = sideA.some((id) => myJugador.has(id));
      const inB = sideB.some((id) => myJugador.has(id));
      if (!inA && !inB) continue;
      if (inA && inB) continue;

      let outcome: "win" | "loss" | "draw";
      if (raw.ganador === "a" || raw.ganador === "b") {
        const won = inA ? raw.ganador === "a" : raw.ganador === "b";
        outcome = won ? "win" : "loss";
      } else {
        const a = Number(raw.sets_pareja_a ?? 0);
        const b = Number(raw.sets_pareja_b ?? 0);
        const my = inA ? a : b;
        const opp = inA ? b : a;
        outcome = my > opp ? "win" : my < opp ? "loss" : "draw";
      }

      const mySets = inA
        ? Number(raw.sets_pareja_a ?? 0)
        : Number(raw.sets_pareja_b ?? 0);
      const oppSets = inA
        ? Number(raw.sets_pareja_b ?? 0)
        : Number(raw.sets_pareja_a ?? 0);
      const oppSide = inA ? sideB : sideA;
      const matchDate =
        civilDay(String(raw.finalizado_at ?? "")) ??
        civilDay(String(raw.created_at ?? ""));

      for (const oppId of oppSide) {
        pushRow({
          matchKey: `duelo:${raw.id}:${oppId}`,
          rivalJugadorId: oppId,
          outcome,
          matchDate,
          eventName: String(raw.nombre ?? "Duelo 2v2"),
          eventType: "duelo_2v2",
          score: `${mySets}-${oppSets}`,
          clubName: raw.lugar ? String(raw.lugar) : null,
          round: "Duelo",
        });
      }
    }
  }

  for (const [, list] of matchesByRival) {
    list.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  }

  return { h2h, matchesByRival, sourceRows };
}
