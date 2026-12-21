import { excludedOutcome } from "@/lib/rivalPrediction";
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

/**
 * Deriva cruces desde RPC de origen (liga, matches/reta, duelo 2v2).
 * Deduplica por match_key estable del formato.
 */
export async function collectSourceRivalMatches(
  bundle: PlayerIdentityBundle
): Promise<{
  h2h: Map<string, H2HRecord>;
  matchesByRival: Map<string, RivalMatch[]>;
  sourceRows: SourceMatchRow[];
}> {
  const h2h = new Map<string, H2HRecord>();
  const matchesByRival = new Map<string, RivalMatch[]>();
  const sourceRows: SourceMatchRow[] = [];
  const seen = new Set<string>();
  const supabase = getSupabaseClient();
  if (!supabase) return { h2h, matchesByRival, sourceRows };

  const rootId = bundle.jugadorIds[0];
  if (!rootId) return { h2h, matchesByRival, sourceRows };

  const { data, error } = await supabase.rpc("list_public_rival_source_matches", {
    p_jugador_id: rootId,
  });

  if (error) {
    console.error("list_public_rival_source_matches:", error.message);
    return { h2h, matchesByRival, sourceRows };
  }

  for (const raw of data ?? []) {
    const row = raw as Record<string, unknown>;
    const matchKey = String(row.match_key ?? "");
    const rivalJugadorId = String(row.rival_jugador_id ?? "");
    const outcomeRaw = String(row.outcome ?? "");
    if (!matchKey || !rivalJugadorId) continue;
    if (seen.has(matchKey)) continue;
    if (bundle.jugadorIds.includes(rivalJugadorId)) continue;

    const outcome: "win" | "loss" | "draw" =
      outcomeRaw === "win" || outcomeRaw === "loss" || outcomeRaw === "draw"
        ? outcomeRaw
        : "draw";

    seen.add(matchKey);
    const matchDate =
      typeof row.match_date === "string" ? row.match_date.slice(0, 10) : null;
    const sourceRow: SourceMatchRow = {
      matchKey,
      rivalJugadorId,
      outcome,
      matchDate,
      eventName: String(row.event_name ?? "Partido"),
      eventType: String(row.event_type ?? "partido"),
      score: String(row.score ?? "—"),
      clubName: row.club_name ? String(row.club_name) : null,
      round: row.round_label ? String(row.round_label) : undefined,
    };
    sourceRows.push(sourceRow);
    updateH2H(h2h, rivalJugadorId, outcome, matchDate);

    const list = matchesByRival.get(rivalJugadorId) ?? [];
    list.push({
      id: matchKey,
      eventName: sourceRow.eventName,
      eventType: sourceRow.eventType,
      date: matchDate,
      round: sourceRow.round,
      score: sourceRow.score,
      excludeFromPrediction: excludedOutcome(row) || !["win","loss","draw"].includes(outcomeRaw),
      won: outcome === "win",
      isDraw: outcome === "draw",
      clubName: sourceRow.clubName,
    });
    matchesByRival.set(rivalJugadorId, list);
  }

  for (const [, list] of matchesByRival) {
    list.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  }

  return { h2h, matchesByRival, sourceRows };
}
