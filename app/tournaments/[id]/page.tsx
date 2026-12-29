import { notFound } from "next/navigation";
import { getPublications } from "@/lib/publications";
import { TournamentDetailClient } from "./TournamentDetailClient";
import type { Metadata } from "next";

export const revalidate = 3600;

export async function generateStaticParams() {
  return [];
}

interface TournamentPageProps {
  params: Promise<{
    id: string;
  }>;
}

export async function generateMetadata({
  params,
}: TournamentPageProps): Promise<Metadata> {
  const { id } = await params;
  const tournament = (await getPublications()).tournaments.find(item => item.id === id);

  if (!tournament) {
    return {
      title: "Tournament Not Found - Riviera Open",
    };
  }

  return {
    title: `${tournament.name} - Riviera Open`,
    description: tournament.description || `Details for ${tournament.name}`,
    keywords: [
      "padel tournament",
      tournament.name,
      tournament.location,
      "riviera open",
    ],
    openGraph: {
      title: `${tournament.name} - Riviera Open`,
      description: tournament.description || `Details for ${tournament.name}`,
    },
  };
}

export default async function TournamentPage({ params }: TournamentPageProps) {
  const { id } = await params;

  // Fetch tournament and players on the server
  const tournament = (await getPublications()).tournaments.find(item => item.id === id);

  if (!tournament) {
    notFound();
  }

  return <TournamentDetailClient tournament={tournament} participants={[]} />;
}
