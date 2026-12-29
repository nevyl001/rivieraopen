import { MetadataRoute } from "next";
import { getPublications } from "@/lib/publications";
import {
  fetchPublicRivieraIdsByJugadorIds,
  loadPlayerPassportIdentity,
} from "@/lib/playerPassportIdentityService";
import { resolveShareProfileUrl } from "@/lib/playerPassportUrls";
import { listGlobalSitioOficialRankingRows } from "@/lib/globalRankingPosition";
import { uiCategoryToDb } from "@/lib/categoryUtils";
import { Category, Gender } from "@/lib/types";

export const revalidate = 86400;

const RANKING_CATEGORIES: Category[] = ["Open", "1", "2", "3", "4", "5", "6"];
const RANKING_GENDERS: Gender[] = ["Male", "Female"];

async function listPublicPlayersForSitemap(): Promise<string[]> {
  const playerIds = new Set<string>();

  for (const category of RANKING_CATEGORIES) {
    const dbCategory = uiCategoryToDb(category);
    if (!dbCategory) continue;
    for (const gender of RANKING_GENDERS) {
      const players = await listGlobalSitioOficialRankingRows(
        dbCategory, gender, "sitemap"
      );
      for (const player of players) {
        if (player.id) playerIds.add(player.id);
      }
    }
  }

  return [...playerIds];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://rivieraopen.com";

  // Static pages
  const staticPages = [
    "",
    "/tournaments",
    "/rankings",
    "/gallery",
    "/contact",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1 : 0.8,
  }));

  // Tournament pages
  const { tournaments } = await getPublications();
  const tournamentPages = tournaments.map((tournament) => ({
    url: `${baseUrl}/tournaments/${tournament.id}`,
    lastModified: new Date(tournament.date),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const publicPlayerIds = await listPublicPlayersForSitemap();
  const publicIds = await fetchPublicRivieraIdsByJugadorIds(publicPlayerIds);
  const playerPages: MetadataRoute.Sitemap = [];
  for (const playerId of publicPlayerIds) {
    const rivieraId =
      publicIds.get(playerId) ??
      (await loadPlayerPassportIdentity(playerId)).rivieraId;
    playerPages.push({
      url: resolveShareProfileUrl(playerId, rivieraId),
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.6,
    });
  }

  return [...staticPages, ...tournamentPages, ...playerPages];
}
