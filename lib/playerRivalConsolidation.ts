import {
  decidePrediction,
  excludedOutcome,
  type RivalPrediction,
} from "@/lib/rivalPrediction";
import type {
  PlayerHistoryEvent,
  PlayerRival,
  RivalMatch,
} from "@/lib/types/playerHistory";

export interface RivalIdentityRow {
  jugador_id: string;
  official_player_key: string;
  public_riviera_id: string | null;
  canonical_jugador_id: string;
  is_public_visible: boolean;
}

export interface H2HRecord {
  rivalJugadorId: string;
  wins: number;
  losses: number;
  draws: number;
  lastMatchDate: string | null;
  displayName?: string;
}

interface ConsolidatedBucket {
  officialPlayerKey: string;
  linkedJugadorIds: Set<string>;
  canonicalJugadorId: string;
  publicRivieraId: string | null;
  wins: number;
  losses: number;
  draws: number;
  lastMatchDate: string | null;
  displayName?: string;
}

function mergeDate(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return a > b ? a : b;
}

/** Agrupa rivales por official_player_key (nunca por nombre). */
export function consolidateHeadToHeadByOfficialKey(
  h2h: Map<string, H2HRecord>,
  identityByJugadorId: Map<string, RivalIdentityRow>
): Map<string, ConsolidatedBucket> {
  const byKey = new Map<string, ConsolidatedBucket>();

  for (const [jugadorId, record] of h2h) {
    const identity = identityByJugadorId.get(jugadorId);
    const key = identity?.official_player_key ?? jugadorId;

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        officialPlayerKey: key,
        linkedJugadorIds: new Set([jugadorId]),
        canonicalJugadorId:
          identity?.canonical_jugador_id ??
          identity?.jugador_id ??
          jugadorId,
        publicRivieraId: identity?.public_riviera_id ?? null,
        wins: record.wins,
        losses: record.losses,
        draws: record.draws,
        lastMatchDate: record.lastMatchDate,
        displayName: record.displayName,
      });
      continue;
    }

    existing.linkedJugadorIds.add(jugadorId);
    existing.wins += record.wins;
    existing.losses += record.losses;
    existing.draws += record.draws;
    existing.lastMatchDate = mergeDate(
      existing.lastMatchDate,
      record.lastMatchDate
    );
    if (record.displayName?.trim() && !existing.displayName?.trim()) {
      existing.displayName = record.displayName.trim();
    }

    const visible =
      identity?.is_public_visible &&
      identity.canonical_jugador_id === identity.jugador_id;
    if (visible) {
      existing.canonicalJugadorId = identity.canonical_jugador_id;
      if (identity.public_riviera_id) {
        existing.publicRivieraId = identity.public_riviera_id;
      }
    }
  }

  return byKey;
}

export interface SelfRivalIdentity {
  jugadorIds: Set<string>;
  officialPlayerKeys: Set<string>;
  publicRivieraIds: Set<string>;
}

/** True si el bucket es el mismo jugador de la ficha (por ID / key / Riviera ID). */
export function isSelfRivalBucket(
  bucket: {
    officialPlayerKey: string;
    canonicalJugadorId: string;
    publicRivieraId: string | null;
    linkedJugadorIds: Set<string>;
  },
  self: SelfRivalIdentity
): boolean {
  if (self.jugadorIds.has(bucket.canonicalJugadorId)) return true;
  if (self.officialPlayerKeys.has(bucket.officialPlayerKey)) return true;
  if (
    bucket.publicRivieraId &&
    self.publicRivieraIds.has(bucket.publicRivieraId)
  ) {
    return true;
  }
  for (const id of bucket.linkedJugadorIds) {
    if (self.jugadorIds.has(id)) return true;
  }
  return false;
}

function rivalTouchesPartido(
  partidoRivalIds: string[] | undefined,
  linkedIds: Set<string>,
  linkedLegacyIds: Set<string>
): boolean {
  if (!partidoRivalIds?.length) return false;
  return partidoRivalIds.some(
    (id) => linkedIds.has(id) || linkedLegacyIds.has(id)
  );
}

export function collectRivalMatches(params: {
  linkedJugadorIds: Set<string>;
  linkedLegacyIds: Set<string>;
  historyEvents: PlayerHistoryEvent[];
  dueloEventIds?: Set<string>;
}): RivalMatch[] {
  const { linkedJugadorIds, linkedLegacyIds, historyEvents, dueloEventIds } =
    params;

  const out: RivalMatch[] = [];
  const seen = new Set<string>();

  for (const event of historyEvents) {
    const eventDay = event.fecha?.slice(0, 10) ?? null;

    for (const partido of event.partidos) {
      const byIds = rivalTouchesPartido(
        partido.rivalLegacyIds,
        linkedJugadorIds,
        linkedLegacyIds
      );
      if (!byIds) continue;

      const sortDate = partido.sortDate?.slice(0, 10) ?? eventDay;
      const key = `${event.eventoId}:${partido.id}:${sortDate ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);

      out.push({
        id: partido.id,
        eventName: event.nombre,
        eventType: event.tipoEvento,
        date: sortDate,
        round: partido.round,
        score: partido.score,
        won: partido.won,
        isDraw: partido.isDraw,
        excludeFromPrediction: partido.excludeFromPrediction,
        isWalkover: partido.isWalkover === true,
        clubName: event.sourceClubName ?? null,
      });
    }

    if (event.tipoEvento === "duelo_2v2" && dueloEventIds?.has(event.eventoId)) {
      for (const partido of event.partidos) {
        const key = `duelo:${event.id}:${partido.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          id: partido.id,
          eventName: event.nombre,
          eventType: event.tipoEvento,
          date: partido.sortDate?.slice(0, 10) ?? eventDay,
          round: partido.round,
          score: partido.score,
          won: partido.won,
          isDraw: partido.isDraw,
          excludeFromPrediction: partido.excludeFromPrediction,
        isWalkover: partido.isWalkover === true,
          clubName: event.sourceClubName ?? null,
        });
      }
    }
  }

  out.sort((a, b) => {
    const dA = a.date ?? "";
    const dB = b.date ?? "";
    return dB.localeCompare(dA);
  });

  return out;
}

export function sortConsolidatedRivals(rivals: PlayerRival[]): PlayerRival[] {
  return [...rivals].sort((a, b) => {
    const tfA = a.timesFaced ?? 0;
    const tfB = b.timesFaced ?? 0;
    if (tfB !== tfA) return tfB - tfA;
    const dA = a.lastMatchDate ?? "";
    const dB = b.lastMatchDate ?? "";
    return dB.localeCompare(dA);
  });
}

export function attachRivalPrediction(
  rival: PlayerRival,
  playerRating: number | null | undefined
): RivalPrediction {
  const unique = new Map<string, RivalMatch>();
  const excluded = new Set<string>();
  for (const match of rival.matches ?? rival.sourceMatches ?? []) {
    if (!match.id || match.excludeFromPrediction || excludedOutcome(match) ||
        !/[1-9]/.test(match.score) || !/\d+\s*[-:–]\s*\d+/.test(match.score)) {
      excluded.add(match.id);
    } else unique.set(match.id, match);
  }
  const played = [...unique.values()].filter(match => !excluded.has(match.id));
  const draws = played.filter(match => match.isDraw).length;
  const wins = played.filter(match => !match.isDraw && match.won).length;
  return decidePrediction({
    wins, draws, losses: played.length - wins - draws,
    timesFaced: played.length,
    ratingA: playerRating,
    ratingB: rival.rating ?? null,
  });
}
