import { getSupabaseClient } from "@/lib/supabaseClient";
import { getCompetitionRankAtIndex } from "@/lib/rankingUtils";
import {
  fetchDuelosScoreMap,
  getOpponentIdsAndNamesFromDuelo,
  didPlayerWinDuelo,
  resolveDueloJugadorId,
} from "@/lib/duelo2v2ScoreService";
import {
  OFFICIAL_RANKING_VIEW,
  type SitioOficialJugadorRow,
} from "@/lib/officialRankingVisibility";
import {
  attachRivalPrediction,
  collectRivalMatches,
  consolidateHeadToHeadByOfficialKey,
  isSelfRivalBucket,
  sortConsolidatedRivals,
  type H2HRecord,
  type RivalIdentityRow,
} from "@/lib/playerRivalConsolidation";
import {
  collectSourceRivalMatches,
  fetchPlayerIdentityBundle,
} from "@/lib/rivalSourceMatchService";
import {
  PlayerHistoryEvent,
  PlayerRival,
  RivalMatch,
} from "@/lib/types/playerHistory";

export interface GetPlayerRivalsOptions {
  playerRating?: number | null;
}

const DEFAULT_PHOTO = "/img/logo-badge.png";

interface ParejaEmbed {
  player1_id: string | null;
  player2_id: string | null;
}

interface JugadorRow {
  id: string;
  nombre: string | null;
  foto_url: string | null;
  legacy_player_id?: string | null;
  categoria?: string | null;
  genero: string | null;
  puntos_totales?: number;
  jugador_stats?: { puntos_totales: number | null } | { puntos_totales: number | null }[] | null;
}

function unwrapPareja(
  pareja: ParejaEmbed | ParejaEmbed[] | null | undefined
): ParejaEmbed | null {
  if (!pareja) return null;
  return Array.isArray(pareja) ? (pareja[0] ?? null) : pareja;
}

function isFemenilGenero(value: string | null): boolean {
  if (!value) return false;
  const lower = value.toLowerCase().trim();
  return (
    lower === "f" ||
    lower === "female" ||
    lower === "femenino" ||
    lower === "femenil" ||
    lower === "mujer"
  );
}

function matchesGenderFilter(
  genero: string | null,
  filterGenero: string | null
): boolean {
  const isFemale = isFemenilGenero(genero);
  const wantsFemale = isFemenilGenero(filterGenero);
  return wantsFemale ? isFemale : !isFemale;
}

function extractPoints(row: JugadorRow | SitioOficialJugadorRow): number {
  if ("puntos_totales" in row && row.puntos_totales != null) {
    return Number(row.puntos_totales);
  }
  const stats = (row as JugadorRow).jugador_stats;
  if (!stats) return 0;
  if (Array.isArray(stats)) return Number(stats[0]?.puntos_totales ?? 0);
  return Number(stats.puntos_totales ?? 0);
}

function updateH2H(
  map: Map<string, H2HRecord>,
  rivalId: string,
  outcome: "win" | "loss" | "draw",
  matchDate: string | null,
  displayName?: string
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

  if (displayName?.trim()) {
    current.displayName = displayName.trim();
  }

  if (matchDate && (!current.lastMatchDate || matchDate > current.lastMatchDate)) {
    current.lastMatchDate = matchDate;
  }

  map.set(rivalId, current);
}

async function buildLegacyToJugadorMap(): Promise<Map<string, string>> {
  const supabase = getSupabaseClient();
  if (!supabase) return new Map();

  const { data: visible } = await supabase
    .from(OFFICIAL_RANKING_VIEW)
    .select("id");

  const ids = (visible ?? []).map((row) => row.id as string);
  if (!ids.length) return new Map();

  const { data } = await supabase
    .from("riviera_jugadores")
    .select("id, legacy_player_id")
    .in("id", ids)
    .not("legacy_player_id", "is", null);

  const map = new Map<string, string>();
  for (const row of data ?? []) {
    const legacyId = row.legacy_player_id as string | null;
    if (legacyId) map.set(legacyId, row.id as string);
  }
  return map;
}

function isWalkoverMatch(partido: {
  score?: string;
  opponentLabel?: string;
  isWalkover?: boolean;
}): boolean {
  if (partido.isWalkover === true) return true;
  const score = (partido.score ?? "").toLowerCase();
  const label = (partido.opponentLabel ?? "").toLowerCase();
  return (
    /\bwo\b/.test(score) ||
    /\bwalk\s*-?over\b/.test(score) ||
    /\bwo\b/.test(label) ||
    /\bwalk\s*-?over\b/.test(label)
  );
}

/**
 * Cruce real desde partidos_detalle (liga, reta, americano, etc.).
 * Deduplica por id de partido; no cuenta compañeros ni walkovers en el balance.
 */
function applyHistoryDetalleToHeadToHead(
  h2h: Map<string, H2HRecord>,
  historyEvents: PlayerHistoryEvent[],
  jugadorId: string,
  legacyToJugador: Map<string, string>,
  seenPartidoKeys: Set<string>
): void {
  for (const event of historyEvents) {
    if (event.tipoEvento === "duelo_2v2") continue;

    for (const partido of event.partidos ?? []) {
      const rivalIds = partido.rivalLegacyIds;
      if (!rivalIds?.length) continue;
      if (isWalkoverMatch(partido)) continue;

      const partidoKey = `${event.eventoId}:${partido.id}`;
      if (seenPartidoKeys.has(partidoKey)) continue;
      seenPartidoKeys.add(partidoKey);

      const outcome: "win" | "loss" | "draw" = partido.isDraw
        ? "draw"
        : partido.won
          ? "win"
          : "loss";
      const matchDate =
        partido.sortDate?.slice(0, 10) ?? event.fecha?.slice(0, 10) ?? null;

      for (const rawId of rivalIds) {
        if (!rawId || rawId === jugadorId) continue;
        const rivalJugadorId = legacyToJugador.get(rawId) ?? rawId;
        if (rivalJugadorId === jugadorId) continue;
        updateH2H(h2h, rivalJugadorId, outcome, matchDate);
      }
    }
  }
}

async function applyDueloEventsToHeadToHead(
  h2h: Map<string, H2HRecord>,
  historyEvents: PlayerHistoryEvent[],
  jugadorId: string,
  dueloEventsByRival?: Map<string, Set<string>>
): Promise<void> {
  const dueloEvents = historyEvents.filter(
    (event) => event.tipoEvento === "duelo_2v2"
  );
  if (!dueloEvents.length) return;

  const dueloMap = await fetchDuelosScoreMap([
    ...new Set(dueloEvents.map((event) => event.eventoId)),
  ]);

  for (const event of dueloEvents) {
    const duelo = dueloMap.get(event.eventoId);
    if (!duelo) continue;

    const resolvedId = resolveDueloJugadorId(duelo, jugadorId, null);
    const won = didPlayerWinDuelo(duelo, resolvedId);
    const outcome: "win" | "loss" = won ? "win" : "loss";
    const opponents = getOpponentIdsAndNamesFromDuelo(duelo, jugadorId, null);

    for (const opponent of opponents) {
      if (opponent.id === jugadorId) continue;
      updateH2H(h2h, opponent.id, outcome, event.fecha, opponent.nombre);
      if (dueloEventsByRival) {
        const bucket = dueloEventsByRival.get(opponent.id) ?? new Set<string>();
        bucket.add(event.eventoId);
        dueloEventsByRival.set(opponent.id, bucket);
      }
    }
  }
}

async function fetchRivieraJugadorProfiles(
  jugadorIds: string[]
): Promise<Map<string, JugadorRow>> {
  const map = new Map<string, JugadorRow>();
  if (!jugadorIds.length) return map;

  const supabase = getSupabaseClient();
  if (!supabase) return map;

  const { data, error } = await supabase
    .from("riviera_jugadores")
    .select(
      "id, nombre, foto_url, genero, categoria, legacy_player_id, rating, jugador_stats ( puntos_totales )"
    )
    .in("id", jugadorIds);

  if (error) {
    console.error("fetchRivieraJugadorProfiles:", error.message);
    return map;
  }

  for (const row of data ?? []) {
    map.set(String(row.id), row as JugadorRow);
  }

  return map;
}

async function fetchPublicRivalIdentityMap(
  jugadorIds: string[]
): Promise<Map<string, RivalIdentityRow>> {
  const map = new Map<string, RivalIdentityRow>();
  if (!jugadorIds.length) return map;

  const supabase = getSupabaseClient();
  if (!supabase) return map;

  const { data, error } = await supabase.rpc("list_public_rival_identity_map", {
    p_jugador_ids: jugadorIds,
  });

  if (error) {
    console.error("list_public_rival_identity_map:", error.message);
    return map;
  }

  for (const row of data ?? []) {
    const raw = row as Record<string, unknown>;
    const jugadorId = String(raw.jugador_id);
    map.set(jugadorId, {
      jugador_id: jugadorId,
      official_player_key: String(raw.official_player_key),
      public_riviera_id: raw.public_riviera_id
        ? String(raw.public_riviera_id)
        : null,
      canonical_jugador_id: String(raw.canonical_jugador_id),
      is_public_visible: Boolean(raw.is_public_visible),
    });
  }

  return map;
}

function parseJugadorRating(row: JugadorRow): number | null {
  const raw = (row as JugadorRow & { rating?: unknown }).rating;
  if (raw == null || !Number.isFinite(Number(raw))) return null;
  return Number(raw);
}

async function computeHeadToHead(
  jugadorId: string,
  legacyPlayerId: string | null | undefined,
  organizadorId: string,
  historyEvents: PlayerHistoryEvent[],
  dueloEventsByRival?: Map<string, Set<string>>
): Promise<Map<string, H2HRecord>> {
  const h2h = new Map<string, H2HRecord>();
  const supabase = getSupabaseClient();
  if (!supabase) return h2h;

  const legacyToJugador = await buildLegacyToJugadorMap();
  const seenPartidoKeys = new Set<string>();

  // Nunca resolver rivales por nombre: homónimos (p. ej. varios "Hector")
  // enlazan al perfil equivocado. Solo IDs (legacy_player_id / jugador UUID).
  if (legacyPlayerId?.trim()) {

    const rivalIdsFromPareja = (
      pareja: ParejaEmbed | null,
      outcome: "win" | "loss" | "draw",
      matchDate: string | null
    ) => {
      if (!pareja) return;
      for (const legacyId of [pareja.player1_id, pareja.player2_id]) {
        if (!legacyId || legacyId === legacyPlayerId) continue;
        const rivalJugadorId = legacyToJugador.get(legacyId);
        if (!rivalJugadorId || rivalJugadorId === jugadorId) continue;
        updateH2H(h2h, rivalJugadorId, outcome, matchDate);
      }
    };

    const { data: torneos } = await supabase
      .from("torneo_express")
      .select("id")
      .eq("organizador_id", organizadorId);

    if (torneos?.length) {
      const torneoIds = torneos.map((row) => row.id as string);
      const { data: grupos } = await supabase
        .from("torneo_express_grupos")
        .select("id")
        .in("torneo_id", torneoIds);

      if (grupos?.length) {
        const grupoIds = grupos.map((row) => row.id as string);
        const { data: partidos } = await supabase
          .from("torneo_express_partidos")
          .select(
            `
            ganador_id,
            pareja_local_id,
            pareja_visitante_id,
            created_at,
            pareja_local:pareja_local_id ( player1_id, player2_id ),
            pareja_visitante:pareja_visitante_id ( player1_id, player2_id )
          `
          )
          .in("grupo_id", grupoIds)
          .eq("estado", "jugado");

        for (const raw of partidos ?? []) {
          const local = unwrapPareja(raw.pareja_local);
          const visit = unwrapPareja(raw.pareja_visitante);
          const inLocal =
            local?.player1_id === legacyPlayerId ||
            local?.player2_id === legacyPlayerId;
          const inVisit =
            visit?.player1_id === legacyPlayerId ||
            visit?.player2_id === legacyPlayerId;
          if (!inLocal && !inVisit) continue;

          const myParejaId = inLocal
            ? raw.pareja_local_id
            : raw.pareja_visitante_id;
          const oppPareja = inLocal ? visit : local;
          const won = Boolean(raw.ganador_id && raw.ganador_id === myParejaId);
          const matchDate =
            (raw.created_at as string | null)?.slice(0, 10) ?? null;
          rivalIdsFromPareja(oppPareja, won ? "win" : "loss", matchDate);
        }
      }
    }

    const { data: pairs } = await supabase
      .from("pairs")
      .select("id")
      .or(`player1_id.eq.${legacyPlayerId},player2_id.eq.${legacyPlayerId}`);

    if (pairs?.length) {
      const pairIds = pairs.map((row) => row.id as string);
      const pairFilter = pairIds.join(",");

      const { data: orgTournaments } = await supabase
        .from("tournaments")
        .select("id")
        .eq("user_id", organizadorId);

      if (orgTournaments?.length) {
        const tournamentIds = orgTournaments.map((row) => row.id as string);
        const { data: matches } = await supabase
          .from("matches")
          .select(
            "id, pair1_id, pair2_id, pair1_score, pair2_score, created_at, games ( pair1_games, pair2_games )"
          )
          .in("tournament_id", tournamentIds)
          .eq("status", "finished")
          .or(`pair1_id.in.(${pairFilter}),pair2_id.in.(${pairFilter})`);

        const seenMatchIds = new Set<string>();
        const opponentPairIds = new Set<string>();

        for (const raw of matches ?? []) {
          if (seenMatchIds.has(raw.id as string)) continue;
          seenMatchIds.add(raw.id as string);

          const inPair1 = pairIds.includes(raw.pair1_id as string);
          const inPair2 = pairIds.includes(raw.pair2_id as string);
          if (!inPair1 && !inPair2) continue;

          const oppPairId = inPair1
            ? (raw.pair2_id as string)
            : (raw.pair1_id as string);
          opponentPairIds.add(oppPairId);
        }

        const pairIdToLegacy = new Map<string, string[]>();
        if (opponentPairIds.size) {
          const { data: oppPairs } = await supabase
            .from("pairs")
            .select("id, player1_id, player2_id")
            .in("id", [...opponentPairIds]);

          for (const pair of oppPairs ?? []) {
            const ids = [pair.player1_id, pair.player2_id].filter(
              (id): id is string => Boolean(id)
            );
            pairIdToLegacy.set(pair.id as string, ids);
          }
        }

        for (const raw of matches ?? []) {
          const inPair1 = pairIds.includes(raw.pair1_id as string);
          const inPair2 = pairIds.includes(raw.pair2_id as string);
          if (!inPair1 && !inPair2) continue;

          const isPair1 = inPair1;
          const gameRows = Array.isArray(raw.games)
            ? raw.games
            : raw.games
              ? [raw.games]
              : [];

          let outcome: "win" | "loss" | "draw";
          if (gameRows.length) {
            let myGames = 0;
            let oppGames = 0;
            for (const game of gameRows) {
              myGames += isPair1
                ? Number(game.pair1_games ?? 0)
                : Number(game.pair2_games ?? 0);
              oppGames += isPair1
                ? Number(game.pair2_games ?? 0)
                : Number(game.pair1_games ?? 0);
            }
            outcome =
              myGames > oppGames ? "win" : myGames < oppGames ? "loss" : "draw";
          } else {
            const myScore = isPair1
              ? Number(raw.pair1_score ?? 0)
              : Number(raw.pair2_score ?? 0);
            const oppScore = isPair1
              ? Number(raw.pair2_score ?? 0)
              : Number(raw.pair1_score ?? 0);
            if (myScore === 0 && oppScore === 0) continue;
            outcome =
              myScore > oppScore ? "win" : myScore < oppScore ? "loss" : "draw";
          }

          const oppPairId = isPair1
            ? (raw.pair2_id as string)
            : (raw.pair1_id as string);
          const oppLegacyIds = pairIdToLegacy.get(oppPairId) ?? [];
          const matchDate =
            (raw.created_at as string | null)?.slice(0, 10) ?? null;

          for (const legacyId of oppLegacyIds) {
            if (legacyId === legacyPlayerId) continue;
            const rivalJugadorId = legacyToJugador.get(legacyId);
            if (!rivalJugadorId || rivalJugadorId === jugadorId) continue;
            updateH2H(h2h, rivalJugadorId, outcome, matchDate);
          }
        }
      }
    }
  }

  if (historyEvents.length) {
    applyHistoryDetalleToHeadToHead(
      h2h,
      historyEvents,
      jugadorId,
      legacyToJugador,
      seenPartidoKeys
    );
    await applyDueloEventsToHeadToHead(
      h2h,
      historyEvents,
      jugadorId,
      dueloEventsByRival
    );
  }

  return h2h;
}

async function getCategoryRankMap(
  categoria: string | null,
  genero: string | null
): Promise<Map<string, { rank: number; points: number }>> {
  const map = new Map<string, { rank: number; points: number }>();
  const supabase = getSupabaseClient();
  if (!supabase || !categoria) return map;

  const { data } = await supabase
    .from(OFFICIAL_RANKING_VIEW)
    .select("id, genero, puntos_totales")
    .eq("categoria", categoria);

  const ranked = ((data ?? []) as SitioOficialJugadorRow[])
    .filter((row) => matchesGenderFilter(row.genero, genero))
    .map((row) => ({
      id: row.id,
      points: extractPoints(row),
    }))
    .sort((a, b) => b.points - a.points);

  ranked.forEach((entry, index) => {
    map.set(entry.id, {
      points: entry.points,
      rank: getCompetitionRankAtIndex(ranked, index, (e) => e.points),
    });
  });

  return map;
}

async function buildRivalRankLookup(
  rivals: JugadorRow[]
): Promise<Map<string, { rank: number; points: number }>> {
  const lookup = new Map<string, { rank: number; points: number }>();
  const seen = new Set<string>();

  for (const rival of rivals) {
    const key = `${rival.categoria ?? ""}|${rival.genero ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const rankMap = await getCategoryRankMap(
      rival.categoria ?? null,
      rival.genero ?? null
    );
    for (const [id, info] of rankMap) {
      lookup.set(id, info);
    }
  }

  return lookup;
}

async function getSimilarRankRivals(
  jugadorId: string,
  categoria: string | null,
  genero: string | null,
  playerPoints: number,
  excludeIds: Set<string>,
  rankMap: Map<string, { rank: number; points: number }>
): Promise<PlayerRival[]> {
  const supabase = getSupabaseClient();
  if (!supabase || !categoria) return [];

  const { data } = await supabase
    .from(OFFICIAL_RANKING_VIEW)
    .select("id, nombre, foto_url, genero, categoria, puntos_totales")
    .eq("categoria", categoria);

  if (!data?.length) return [];

  const filtered = (data as SitioOficialJugadorRow[])
    .filter(
      (row) =>
        row.id !== jugadorId &&
        !excludeIds.has(row.id) &&
        matchesGenderFilter(row.genero, genero)
    )
    .map((row) => ({
      row,
      points: extractPoints(row),
    }))
    .filter((entry) => Math.abs(entry.points - playerPoints) <= 100)
    .sort((a, b) => Math.abs(a.points - playerPoints) - Math.abs(b.points - playerPoints));

  const sorted = filtered
    .map((entry) => entry.row)
    .sort((a, b) => extractPoints(b) - extractPoints(a));

  return sorted.slice(0, 3).map((row) => {
    const rankInfo = rankMap.get(row.id);
    return {
      id: row.id,
      nombre: row.nombre?.trim() || "Jugador",
      foto: row.foto_url?.trim() || DEFAULT_PHOTO,
      points: rankInfo?.points ?? extractPoints(row),
      rank: rankInfo?.rank ?? 0,
      wins: 0,
      losses: 0,
      draws: 0,
      hasFaced: false,
      lastMatchDate: null,
    };
  });
}

function mergeH2HMaps(
  primary: Map<string, H2HRecord>,
  secondary: Map<string, H2HRecord>
): Map<string, H2HRecord> {
  // primary = origen (liga/reta/duelo). secondary aporta rivales solo
  // presentes en historial con IDs (sin duplicar los del origen).
  const out = new Map(primary);
  for (const [id, record] of secondary) {
    if (!out.has(id)) out.set(id, { ...record });
  }
  return out;
}

export async function getPlayerRivals(
  jugadorId: string,
  legacyPlayerId: string | null | undefined,
  categoria: string | null,
  genero: string | null,
  playerPoints: number,
  organizadorId: string,
  historyEvents: PlayerHistoryEvent[] = [],
  options?: GetPlayerRivalsOptions
): Promise<PlayerRival[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const identityBundle = await fetchPlayerIdentityBundle(jugadorId);
  const source = await collectSourceRivalMatches(identityBundle);

  const dueloEventsByRival = new Map<string, Set<string>>();
  const historyH2H = await computeHeadToHead(
    jugadorId,
    legacyPlayerId,
    organizadorId,
    historyEvents,
    dueloEventsByRival
  );

  // Origen (liga/reta/duelo) manda; historial con IDs aporta lo que falte.
  const h2hMap = mergeH2HMaps(source.h2h, historyH2H);

  // Nunca trates al propio jugador (ni perfiles ligados) como rival.
  const selfJugadorIds = new Set(identityBundle.jugadorIds);
  for (const selfId of selfJugadorIds) {
    h2hMap.delete(selfId);
  }

  const facedIds = [...h2hMap.keys()];
  if (!facedIds.length) return [];

  const identityMap = await fetchPublicRivalIdentityMap([
    ...facedIds,
    ...selfJugadorIds,
  ]);
  const selfOfficialKeys = new Set<string>();
  const selfRivieraIds = new Set<string>();
  for (const id of selfJugadorIds) {
    const identity = identityMap.get(id);
    if (identity?.official_player_key) {
      selfOfficialKeys.add(identity.official_player_key);
    }
    if (identity?.public_riviera_id) {
      selfRivieraIds.add(identity.public_riviera_id);
    }
  }

  const consolidated = consolidateHeadToHeadByOfficialKey(h2hMap, identityMap);
  const canonicalIds = [
    ...new Set(
      [...consolidated.values()]
        .filter(
          (b) =>
            !isSelfRivalBucket(b, {
              jugadorIds: selfJugadorIds,
              officialPlayerKeys: selfOfficialKeys,
              publicRivieraIds: selfRivieraIds,
            })
        )
        .map((b) => b.canonicalJugadorId)
    ),
  ];

  const rankMap = await getCategoryRankMap(categoria, genero);

  const [{ data: officialRows }, directProfiles] = await Promise.all([
    supabase
      .from(OFFICIAL_RANKING_VIEW)
      .select("id, nombre, foto_url, genero, categoria, puntos_totales")
      .in("id", canonicalIds),
    fetchRivieraJugadorProfiles([
      ...new Set([...facedIds, ...canonicalIds])],
    ),
  ]);

  const profileById = new Map<string, JugadorRow | SitioOficialJugadorRow>();
  for (const row of (officialRows ?? []) as SitioOficialJugadorRow[]) {
    profileById.set(row.id, row);
  }
  for (const [id, row] of directProfiles) {
    if (!profileById.has(id)) profileById.set(id, row);
  }

  const rivalRows = canonicalIds
    .map((id) => profileById.get(id))
    .filter((row): row is JugadorRow | SitioOficialJugadorRow => Boolean(row));
  const rivalRankLookup = await buildRivalRankLookup(rivalRows as JugadorRow[]);

  const facedRivals: PlayerRival[] = [];

  for (const bucket of consolidated.values()) {
    if (
      isSelfRivalBucket(bucket, {
        jugadorIds: selfJugadorIds,
        officialPlayerKeys: selfOfficialKeys,
        publicRivieraIds: selfRivieraIds,
      })
    ) {
      continue;
    }

    const canonicalId = bucket.canonicalJugadorId;
    const row = profileById.get(canonicalId);
    const rankInfo = rivalRankLookup.get(canonicalId) ?? rankMap.get(canonicalId);

    const linkedIds = bucket.linkedJugadorIds;
    const linkedLegacyIds = new Set<string>();
    for (const pid of linkedIds) {
      const profile = directProfiles.get(pid) ?? profileById.get(pid);
      const legacy = (profile as JugadorRow | undefined)?.legacy_player_id;
      if (legacy?.trim()) linkedLegacyIds.add(legacy.trim());
    }

    const dueloEventIds = new Set<string>();
    for (const pid of linkedIds) {
      const fromDuelo = dueloEventsByRival.get(pid);
      if (fromDuelo) {
        for (const eid of fromDuelo) dueloEventIds.add(eid);
      }
    }

    const nombre =
      row?.nombre?.trim() ||
      bucket.displayName?.trim() ||
      "";

    // Sin perfil Riviera resoluble no publicamos la fila (evita «Jugador» huérfano).
    if (!nombre) continue;

    const timesFaced = bucket.wins + bucket.losses + bucket.draws;
    const rivalRating = row ? parseJugadorRating(row as JugadorRow) : null;

    const sourceMatches: RivalMatch[] = [];
    const seenMatchIds = new Set<string>();
    for (const pid of linkedIds) {
      const fromSource = source.matchesByRival.get(pid) ?? [];
      for (const match of fromSource) {
        if (seenMatchIds.has(match.id)) continue;
        seenMatchIds.add(match.id);
        sourceMatches.push(match);
      }
    }
    sourceMatches.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));

    // Totales en servidor; detalle = origen + historial bajo demanda.
    const rival: PlayerRival = {
      id: canonicalId,
      nombre,
      foto: row?.foto_url?.trim() || DEFAULT_PHOTO,
      points: rankInfo?.points ?? (row ? extractPoints(row) : playerPoints),
      rank: rankInfo?.rank ?? 0,
      wins: bucket.wins,
      losses: bucket.losses,
      draws: bucket.draws,
      hasFaced: true,
      lastMatchDate: bucket.lastMatchDate?.slice(0, 10) ?? null,
      timesFaced,
      rivieraId: bucket.publicRivieraId,
      rating: rivalRating,
      linkedProfileIds: [...linkedIds],
      linkedLegacyIds: [...linkedLegacyIds],
      dueloEventIds: dueloEventIds.size ? [...dueloEventIds] : undefined,
      sourceMatches,
      matchesWithDetail: sourceMatches.length,
    };

    rival.predictionRating = options?.playerRating;
    rival.prediction = attachRivalPrediction(rival, options?.playerRating);
    facedRivals.push(rival);
  }

  return sortConsolidatedRivals(facedRivals);
}
