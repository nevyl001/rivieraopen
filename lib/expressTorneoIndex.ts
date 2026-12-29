import { cache } from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";

export interface IdListResult {
  ids: string[];
  error: { message: string } | null;
}

/** IDs de torneos express del organizador (deduplicado por request). */
export const listExpressTorneoIdsForOrganizer = cache(
  async (organizadorId: string): Promise<IdListResult> => {
    const supabase = getSupabaseClient();
    if (!supabase) return { ids: [], error: { message: "no client" } };

    const { data, error } = await supabase
      .from("torneo_express")
      .select("id")
      .eq("organizador_id", organizadorId);

    return {
      ids: (data ?? []).map((row) => row.id as string),
      error: error ? { message: error.message } : null,
    };
  }
);

/** IDs de grupos de todos los torneos express del organizador (deduplicado por request). */
export const listExpressGrupoIdsForOrganizer = cache(
  async (organizadorId: string): Promise<IdListResult> => {
    const torneos = await listExpressTorneoIdsForOrganizer(organizadorId);
    if (torneos.error || !torneos.ids.length) return torneos;

    const supabase = getSupabaseClient();
    if (!supabase) return { ids: [], error: { message: "no client" } };

    const { data, error } = await supabase
      .from("torneo_express_grupos")
      .select("id")
      .in("torneo_id", torneos.ids);

    return {
      ids: (data ?? []).map((row) => row.id as string),
      error: error ? { message: error.message } : null,
    };
  }
);
