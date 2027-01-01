import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { privateJson } from "@/lib/privateJson";

export const dynamic = "force-dynamic";

function secretMatches(provided: string | null, expected: string): boolean {
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Invalida la caché ISR de las páginas públicas tras registrar resultados.
 * Deshabilitado si REVALIDATE_SECRET no está configurado.
 */
export async function POST(request: NextRequest) {
  const expected = process.env.REVALIDATE_SECRET?.trim();
  if (!expected) {
    return privateJson({ error: "Not found" }, { status: 404 });
  }

  if (!secretMatches(request.headers.get("x-revalidate-secret"), expected)) {
    return privateJson({ error: "Unauthorized" }, { status: 401 });
  }

  revalidatePath("/", "layout");
  return privateJson({ revalidated: true, at: new Date().toISOString() });
}
