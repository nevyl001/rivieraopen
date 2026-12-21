import { getPublications } from "@/lib/publications";
import { UpcomingTournamentsClient } from "./UpcomingTournamentsClient";

export async function UpcomingTournamentsServer() {
  const { tournaments } = await getPublications();
  if (!tournaments.length) return null;
  return <UpcomingTournamentsClient tournaments={tournaments.slice(0,4)} />;
}
