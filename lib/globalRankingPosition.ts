import { getSupabaseClient } from "@/lib/supabaseClient";
import { uiCategoryToDb } from "@/lib/categoryUtils";
import { findCompetitionRank } from "@/lib/rankingUtils";
import {
  OFFICIAL_RANKING_VIEW,
  type SitioOficialJugadorRow,
} from "@/lib/officialRankingVisibility";
import { Gender } from "@/lib/types";

function isFemenilGenero(value: string | null | undefined): boolean {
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

function resolveDbCategory(categoria: string | null | undefined): string | null {
  if (!categoria?.trim()) return null;
  if (categoria.includes("_")) return categoria.trim();
  return uiCategoryToDb(categoria);
}

function matchesGenderFilter(genero: string | null, filter: Gender): boolean {
  const isFemale = isFemenilGenero(genero);
  return filter === "Female" ? isFemale : !isFemale;
}

export async function listGlobalSitioOficialRankingRows(
  dbCategory: string,
  gender: Gender,
  projection: "player" | "position" | "sitemap" = "player",
  limit?: number
): Promise<SitioOficialJugadorRow[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const generoParam = gender === "Female" ? "F" : "M";
  const columns = projection === "sitemap" ? "id,genero"
    : projection === "position" ? "id,genero,puntos_totales"
    : "id,nombre,foto_url,categoria,genero,puntos_totales";
  const query = supabase.rpc(
    "riviera_ranking_sitio_oficial_global",
    {
      p_categoria: dbCategory,
      p_genero: generoParam,
    }
  ).select(columns);
  // The global RPC already orders by points DESC NULLS LAST, then name.
  const { data, error } = await (limit ? query.limit(limit) : query);

  if (!error && data?.length) {
    return (data as unknown as SitioOficialJugadorRow[]).filter((row) =>
      matchesGenderFilter(row.genero, gender)
    );
  }

  if (
    error &&
    !error.message?.includes("riviera_ranking_sitio_oficial_global")
  ) {
    console.error("listGlobalSitioOficialRankingRows:", error.message);
  }

  const { data: viewData, error: viewError } = await supabase
    .from(OFFICIAL_RANKING_VIEW)
    .select(columns)
    .eq("categoria", dbCategory);

  if (viewError) {
    console.error("listGlobalSitioOficialRankingRows view:", viewError.message);
    return [];
  }

  return ((viewData ?? []) as unknown as SitioOficialJugadorRow[]).filter((row) =>
    matchesGenderFilter(row.genero, gender)
  );
}

/**
 * Posición en el ranking global de rivieraopen.com (todos los clubes publicados).
 * Misma lógica que `/rankings` (vista + ranking de competición).
 * No usar ranking_posicion del RPC de perfil (es por club).
 */
export async function getGlobalSitioOficialRankingPosicion(
  jugadorId: string,
  categoria: string | null | undefined,
  genero: string | null | undefined,
  puntosOverride?: number
): Promise<number> {
  const dbCategory = resolveDbCategory(categoria);
  if (!dbCategory?.trim() || !jugadorId?.trim()) return 0;

  const gender: Gender = isFemenilGenero(genero) ? "Female" : "Male";
  const rows = await listGlobalSitioOficialRankingRows(dbCategory, gender, "position");
  if (!rows.length) return 0;

  const normalizedId = jugadorId.trim();
  const hasOverride =
    puntosOverride != null && Number.isFinite(Number(puntosOverride));

  const sorted = [...rows]
    .map((row) => ({
      id: String(row.id),
      points:
        hasOverride && String(row.id) === normalizedId
          ? Number(puntosOverride)
          : Number(row.puntos_totales ?? 0),
    }))
    .sort((a, b) => b.points - a.points);

  return findCompetitionRank(
    sorted,
    (row) => row.id === normalizedId,
    (row) => row.points
  );
}
