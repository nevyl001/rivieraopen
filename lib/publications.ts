import "server-only";
import { cache } from "react";
import type { Sponsor } from "./types/sponsor";
import type { Tournament } from "./types/tournament";
import { sanitizeSupabaseFetch } from "./supabaseApiKey";

type Catalog = { tournaments: Tournament[]; sponsors: Sponsor[] };

// React cache only deduplicates reads within one render (metadata + page).
export const getPublications = cache(async (): Promise<Catalog> => {
  const empty: Catalog = { tournaments: [], sponsors: [] };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return empty;
  try {
    const response = await sanitizeSupabaseFetch(key)(
      new URL("/rest/v1/rpc/riviera_web_catalog", url),
      {
        method: "POST", cache: "no-store", redirect: "error",
        headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
        body: "{}", signal: AbortSignal.timeout(5000),
      },
    );
    if (!response.ok) throw new Error("Catalog unavailable");
    const data = await response.json();
    if (!Array.isArray(data?.sponsors) || !Array.isArray(data?.tournaments)) throw new Error("Invalid catalog");
    return {tournaments:data.tournaments,sponsors:data.sponsors};
  } catch {
    console.error("No fue posible leer las publicaciones autorizadas.");
    return empty;
  }
});
