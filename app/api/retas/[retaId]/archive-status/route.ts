import type { NextRequest } from "next/server";
import { privateJson } from "@/lib/privateJson";
import { getRetaArchiveStatus } from "@/lib/retaArchiveService";
import { isRetaArchiveAuthorized } from "@/lib/retaArchiveApiAuth";

export const dynamic = "force-dynamic";

/**
 * GET /api/retas/[retaId]/archive-status
 *
 * Consulta si es seguro borrar matches de la reta (todos los jugadores archivados).
 * Llamar inmediatamente antes de DELETE en matches/tournament.
 *
 * Header: Authorization: Bearer <RETA_ARCHIVE_SECRET>
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ retaId: string }> }
) {
  if (!isRetaArchiveAuthorized(request)) {
    return privateJson({ error: "No autorizado" }, { status: 401 });
  }

  const { retaId } = await context.params;
  if (!retaId?.trim()) {
    return privateJson({ error: "retaId requerido" }, { status: 400 });
  }

  const status = await getRetaArchiveStatus(retaId.trim());

  if (status.total === 0) {
    return privateJson(
      { error: "Sin participaciones para esta reta", ...status },
      { status: 404 }
    );
  }

  const httpStatus = status.canDeleteMatches ? 200 : 409;
  return privateJson(status, { status: httpStatus });
}
