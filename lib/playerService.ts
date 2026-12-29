import { cache } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import {
  Gender,
  PlayerProfileDetail,
  PlayerStatsSummary,
} from "@/lib/types";
import { dbCategoryToUi } from "@/lib/categoryUtils";
import {
  computePlayerMatchStats,
  mergePlayerStats,
} from "@/lib/playerMatchStatsService";
import { computePlayerSeasonTimeline } from "@/lib/playerSeasonTimelineService";
import { enrichOfficialHistoryEvents, computeStatsFromHistoryEvents } from "@/lib/playerHistoryService";
import { getPlayerRivals } from "@/lib/playerRivalsService";
import {
  normalizePlayerRatingFields,
  obtenerHistorialRatingPublic,
  obtenerRatingPublicoBundle,
  resolvePublicRatingSample,
} from "@/lib/playerRatingService";
import {
  getOfficialJugadorPublicProfile,
  mapOfficialHistorialToHistoryEvents,
} from "@/lib/officialPlayerProfileService";
import { getGlobalSitioOficialRankingPosicion } from "@/lib/globalRankingPosition";
import {
  fetchOrganizerNamesByIds,
  loadPlayerPassportIdentity,
  type OfficialPlayerIdentityEmbed,
} from "@/lib/playerPassportIdentityService";
import {
  computeAchievements,
  computeCareerSummary,
  computePartnerStats,
  enrichHistoryEventsForPassport,
} from "@/lib/playerPassportAnalyticsService";
import { resolveShareProfileUrl } from "@/lib/playerPassportUrls";
import { resolveJugadorIdFromProfileParam } from "@/lib/playerProfileRoutes";
import type { OfficialHistorialEntry } from "@/lib/officialPlayerProfileService";

const DEFAULT_PHOTO = "/img/logo-badge.png";

/**
 * Club de origen = club de registro del jugador.
 * Orden: nombre explícito → columna club → nombre del organizador dueño →
 * source_club_name de eventos de ese organizador → club más frecuente en historial.
 * (No usa el evento más antiguo: eso puede ser un club visitado, no el de registro.)
 */
function resolveRegistrationClubName(options: {
  explicit: string | null | undefined;
  rowClub: string | null | undefined;
  organizerName: string | null | undefined;
  homeOrganizerId: string;
  historial: OfficialHistorialEntry[];
}): string | null {
  const fromFields =
    options.explicit?.trim() ||
    options.rowClub?.trim() ||
    options.organizerName?.trim() ||
    null;
  if (fromFields) return fromFields;

  const homeId = options.homeOrganizerId.trim();
  const counts = new Map<string, number>();

  for (const entry of options.historial) {
    const club = entry.source_club_name?.trim();
    if (!club) continue;

    const entryOrg = entry.metadata?.organizador_id?.trim();
    if (homeId && entryOrg && entryOrg === homeId) {
      return club;
    }

    counts.set(club, (counts.get(club) ?? 0) + 1);
  }

  let best: string | null = null;
  let bestCount = 0;
  for (const [club, count] of counts) {
    if (count > bestCount) {
      best = club;
      bestCount = count;
    }
  }

  return best;
}

interface JugadorStatsRow {
  jugador_id?: string;
  total_partidos: number | null;
  victorias: number | null;
  derrotas: number | null;
  empates: number | null;
  participaciones_solo: number | null;
  pct_victorias: number | null;
  total_retas: number | null;
  total_torneos_express: number | null;
  total_ligas: number | null;
  total_americanos: number | null;
  sets_favor_total: number | null;
  sets_contra_total: number | null;
  racha_actual: string | null;
  ultima_actividad: string | null;
  puntos_totales: number | null;
}

interface RivieraJugadorRow {
  id: string;
  organizador_id: string;
  legacy_player_id: string | null;
  nombre: string | null;
  slug: string | null;
  categoria: string | null;
  foto_url: string | null;
  genero: string | null;
  instagram_url: string | null;
  facebook_url: string | null;
  tiktok_url: string | null;
  edad: number | null;
  club: string | null;
  nivel: string | null;
  mano_dominante: string | null;
  en_cancha: string | null;
  pais_codigo: string | null;
  rating?: number | null;
  rating_partidos?: number | null;
  rating_fiabilidad?: number | null;
  jugador_stats: JugadorStatsRow | JugadorStatsRow[] | null;
  riviera_official_player_identity?:
    | {
        riviera_id: string | null;
        debut_at: string | null;
      }
    | {
        riviera_id: string | null;
        debut_at: string | null;
      }[]
    | null;
}

const JUGADOR_IDENTITY_EMBED = `
        riviera_official_player_identity (
          riviera_id,
          debut_at
        )`;

/** Public-safe columns only. anon cannot SELECT email/telefono/whatsapp/fecha_nacimiento. */
const JUGADOR_SELECT_BASE = `
        id,
        organizador_id,
        legacy_player_id,
        nombre,
        slug,
        categoria,
        foto_url,
        genero,
        instagram_url,
        facebook_url,
        tiktok_url,
        edad,
        club,
        nivel,
        mano_dominante,
        en_cancha,
        pais_codigo,
        jugador_stats (
          total_partidos,
          victorias,
          derrotas,
          empates,
          participaciones_solo,
          pct_victorias,
          total_retas,
          total_torneos_express,
          total_ligas,
          total_americanos,
          sets_favor_total,
          sets_contra_total,
          racha_actual,
          ultima_actividad,
          puntos_totales
        ),
        ${JUGADOR_IDENTITY_EMBED}
      `;

const JUGADOR_SELECT_WITH_RATING = `
        id,
        organizador_id,
        legacy_player_id,
        nombre,
        slug,
        categoria,
        foto_url,
        genero,
        instagram_url,
        facebook_url,
        tiktok_url,
        edad,
        club,
        nivel,
        mano_dominante,
        en_cancha,
        pais_codigo,
        rating,
        rating_partidos,
        rating_fiabilidad,
        jugador_stats (
          total_partidos,
          victorias,
          derrotas,
          empates,
          participaciones_solo,
          pct_victorias,
          total_retas,
          total_torneos_express,
          total_ligas,
          total_americanos,
          sets_favor_total,
          sets_contra_total,
          racha_actual,
          ultima_actividad,
          puntos_totales
        ),
        ${JUGADOR_IDENTITY_EMBED}
      `;

let jugadorRatingColsInDb: boolean | null = null;

function isMissingRatingColumnError(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  const message = (error.message ?? "").toLowerCase();
  return (
    error.code === "PGRST204" ||
    message.includes("rating") ||
    message.includes("rating_partidos") ||
    message.includes("rating_fiabilidad")
  );
}

function splitNombre(nombre: string | null): { firstName: string; lastName: string } {
  const trimmed = nombre?.trim() || "Jugador";
  const lastSpace = trimmed.lastIndexOf(" ");
  if (lastSpace <= 0) {
    return { firstName: trimmed, lastName: "" };
  }
  return {
    firstName: trimmed.slice(0, lastSpace),
    lastName: trimmed.slice(lastSpace + 1),
  };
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

function normalizeGender(value: string | null): Gender {
  return isFemenilGenero(value) ? "Female" : "Male";
}

function extractStats(
  stats: JugadorStatsRow | JugadorStatsRow[] | null
): PlayerStatsSummary {
  const row = Array.isArray(stats) ? stats[0] : stats;

  return {
    totalPartidos: Number(row?.total_partidos ?? 0),
    victorias: Number(row?.victorias ?? 0),
    derrotas: Number(row?.derrotas ?? 0),
    empates: Number(row?.empates ?? 0),
    pctVictorias: Number(row?.pct_victorias ?? 0),
    setsFavor: Number(row?.sets_favor_total ?? 0),
    setsContra: Number(row?.sets_contra_total ?? 0),
    rachaActual: row?.racha_actual ?? null,
    ultimaActividad: row?.ultima_actividad ?? null,
    totalRetas: Number(row?.total_retas ?? 0),
    totalTorneosExpress: Number(row?.total_torneos_express ?? 0),
    totalLigas: Number(row?.total_ligas ?? 0),
    totalAmericanos: Number(row?.total_americanos ?? 0),
    participacionesSolo: Number(row?.participaciones_solo ?? 0),
  };
}


function mapRowToProfile(
  row: RivieraJugadorRow,
  rank: number,
  points: number
): PlayerProfileDetail {
  const { firstName, lastName } = splitNombre(row.nombre);
  const stats = extractStats(row.jugador_stats);
  const ratingFields = normalizePlayerRatingFields(row);

  return {
    id: String(row.id),
    firstName,
    lastName,
    photo: row.foto_url?.trim() || DEFAULT_PHOTO,
    category: dbCategoryToUi(row.categoria),
    gender: normalizeGender(row.genero),
    points,
    rank,
    contact: {
      email: "",
      phone: "",
    },
    socials: {
      ...(row.instagram_url ? { instagram: row.instagram_url } : {}),
      ...(row.facebook_url ? { facebook: row.facebook_url } : {}),
      ...(row.tiktok_url ? { tiktok: row.tiktok_url } : {}),
    },
    tournamentResults: [],
    slug: row.slug,
    age: row.edad,
    birthDate: null,
    club: row.club,
    nivel: row.nivel,
    manoDominante: row.mano_dominante,
    enCancha: row.en_cancha,
    paisCodigo: row.pais_codigo,
    whatsapp: null,
    stats,
    ...ratingFields,
  };
}

/**
 * Perfil público de un jugador desde Supabase (riviera_jugadores + RPC oficial).
 * Puntos, ranking e historial multiclub: get_riviera_oficial_jugador_public_profile.
 */
export const getJugadorPublico = cache(async function getJugadorPublico(
  profileParam: string
): Promise<PlayerProfileDetail | null> {
  try {
    const id = await resolveJugadorIdFromProfileParam(profileParam);
    if (!id) return null;

    const supabase = getSupabaseClient();
    if (!supabase) return null;

    const officialProfile = await getOfficialJugadorPublicProfile(id);
    if (!officialProfile) return null;

    const selectCols =
      jugadorRatingColsInDb === false
        ? JUGADOR_SELECT_BASE
        : JUGADOR_SELECT_WITH_RATING;

    let data: RivieraJugadorRow | null = null;
    let error: { code?: string; message?: string } | null = null;

    const primary = await supabase
      .from("riviera_jugadores")
      .select(selectCols)
      .eq("id", id)
      .maybeSingle();

    data = (primary.data as RivieraJugadorRow | null) ?? null;
    error = primary.error;

    if (error && isMissingRatingColumnError(error)) {
      jugadorRatingColsInDb = false;
      const fallback = await supabase
        .from("riviera_jugadores")
        .select(JUGADOR_SELECT_BASE)
        .eq("id", id)
        .maybeSingle();
      data = (fallback.data as RivieraJugadorRow | null) ?? null;
      error = fallback.error;
    } else if (!error) {
      jugadorRatingColsInDb = true;
    }

    if (error) {
      console.error("getJugadorPublico:", error.message);
      return null;
    }

    if (!data) return null;

    const row = data;
    const organizadorId = row.organizador_id;
    const points = officialProfile.puntos_totales;
    const rank = await getGlobalSitioOficialRankingPosicion(
      row.id,
      row.categoria,
      row.genero,
      points
    );
    const baseHistoryEvents = mapOfficialHistorialToHistoryEvents(
      officialProfile.historial
    );
    let historyEvents = baseHistoryEvents;
    try {
      historyEvents = await enrichOfficialHistoryEvents(
        baseHistoryEvents,
        officialProfile.historial,
        row.id,
        row.legacy_player_id,
        organizadorId,
        row.nombre
      );
    } catch (enrichErr) {
      console.error(
        "getJugadorPublico: history enrichment failed, using base history:",
        enrichErr instanceof Error ? enrichErr.message : enrichErr
      );
    }

    const baseProfile = mapRowToProfile(row, rank, points);

    const [computedStats, ratingBundle] = await Promise.all([
      computePlayerMatchStats(row.legacy_player_id, organizadorId),
      obtenerRatingPublicoBundle(row.id),
    ]);
    const ratingHistorial =
      ratingBundle?.historial ??
      (await obtenerHistorialRatingPublic(row.id, 200));

    const seasonTimeline = await computePlayerSeasonTimeline(
      row.id,
      row.legacy_player_id,
      undefined,
      organizadorId,
      historyEvents
    );

    const rivals = await getPlayerRivals(
      row.id,
      row.legacy_player_id,
      row.categoria,
      row.genero,
      points,
      organizadorId,
      historyEvents,
      {
        playerRating: ratingBundle?.canonicalRating ?? baseProfile.rating,
      }
    );

    const historyStats = computeStatsFromHistoryEvents(historyEvents);
    const mergedStats = mergePlayerStats(baseProfile.stats, computedStats);
    const stats =
      historyStats.totalPartidos > 0
        ? {
            ...mergedStats,
            ...historyStats,
            setsFavor:
              historyStats.setsFavor > 0
                ? historyStats.setsFavor
                : mergedStats.setsFavor,
            setsContra:
              historyStats.setsContra > 0
                ? historyStats.setsContra
                : mergedStats.setsContra,
          }
        : mergedStats;

    const playerName = `${baseProfile.firstName} ${baseProfile.lastName}`.trim();
    const fallbackDebutDate = historyEvents
      .map((event) => event.fecha)
      .filter(Boolean)
      .sort()[0] ?? null;

    const organizerIds = [
      organizadorId,
      ...officialProfile.historial
        .map((entry) => entry.metadata?.organizador_id)
        .filter((value): value is string => typeof value === "string"),
    ];

    const identityEmbed: OfficialPlayerIdentityEmbed | null = Array.isArray(
      row.riviera_official_player_identity
    )
      ? (row.riviera_official_player_identity[0] ?? null)
      : (row.riviera_official_player_identity ?? null);

    const [passportBase, organizerNames] = await Promise.all([
      loadPlayerPassportIdentity(row.id, {
        registrationOrganizerId: organizadorId,
        fallbackClubName: row.club,
        fallbackDebutDate,
        identityEmbed,
      }),
      fetchOrganizerNamesByIds(organizerIds),
    ]);

    // Prefer explicit registration club; then jugador.club / organizador name;
    // finally source_club_name from events at the player's home organizer.
    const registrationClubName = resolveRegistrationClubName({
      explicit: passportBase.registrationClubName,
      rowClub: row.club,
      organizerName: organizadorId
        ? organizerNames.get(organizadorId)
        : null,
      homeOrganizerId: organizadorId,
      historial: officialProfile.historial,
    });

    // Only publish positions returned by the existing public club ranking.
    const clubRanks = (await Promise.all(Array.from(new Set(organizerIds.filter(Boolean)), async (club) => {
      try {
        const { data: visible } = await supabase.rpc("is_organizador_ranking_publico", { p_org_id: club });
        if (visible !== true) return null;
        const { data } = await supabase.rpc("riviera_ranking_posicion_jugador_por_organizador", {
          p_organizador_id: club, p_jugador_id: row.id,
          p_categoria: row.categoria || "open", p_genero: row.genero === "F" ? "F" : "M",
        });
        const position = Number(data?.[0]?.posicion);
        if (!Number.isInteger(position) || position <= 0) return null;
        const name = organizerNames.get(club) ||
          (await supabase.rpc("get_organizador_display_name", { p_organizador_id: club })).data;
        return typeof name === "string" && name.trim() ? { club, name, position } : null;
      } catch {
        return null;
      }
    }))).filter(r => r !== null);

    const passport = {
      ...passportBase,
      registrationClubName,
    };

    const passportHistoryEvents = enrichHistoryEventsForPassport(
      historyEvents,
      officialProfile.historial,
      organizerNames,
      ratingHistorial,
      playerName
    );

    const careerSummary = computeCareerSummary(
      historyEvents,
      registrationClubName
    );
    const partners = computePartnerStats(
      historyEvents,
      officialProfile.historial,
      playerName
    );
    const achievements = computeAchievements(
      historyEvents,
      stats.totalPartidos,
      points,
      careerSummary.totalClubs
    );
    const shareProfileUrl = resolveShareProfileUrl(row.id, passport.rivieraId);

    const latestRated = ratingHistorial[0]?.rating_despues;
    const ratingSample = resolvePublicRatingSample({
      careerMatches: stats.totalPartidos,
      ratedMatches:
        ratingBundle?.ratedMatches ??
        (ratingBundle ? 0 : ratingHistorial.length),
    });

    return {
      ...baseProfile,
      stats,
      rating:
        latestRated != null && Number.isFinite(latestRated)
          ? latestRated
          : ratingBundle?.canonicalRating ?? baseProfile.rating,
      ratingPartidos: ratingSample.partidos,
      ratingFiabilidad: ratingSample.fiabilidad,
      ratingHistorial,
      seasonTimeline,
      historyEvents,
      passportHistoryEvents,
      rivals,
      passport,
      clubRanks,
      careerSummary,
      partners,
      achievements,
      shareProfileUrl,
    };
  } catch (err) {
    console.error(
      "getJugadorPublico:",
      err instanceof Error ? err.message : err
    );
    return null;
  }
});
