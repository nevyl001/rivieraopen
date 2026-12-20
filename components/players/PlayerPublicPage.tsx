"use client";

import Link from "next/link";
import "./passport.css";
import {
  PlayerProfile,
  PlayerPersonalInfo,
} from "@/components/players/PlayerProfile";
import { PlayerStatsGrid } from "@/components/players/PlayerStatsGrid";
import { PlayerHistorySection } from "@/components/players/PlayerHistorySection";
import { PlayerRivalsSection } from "@/components/players/PlayerRivalsSection";
import { PlayerSeasonRatingRow } from "@/components/players/PlayerSeasonRatingRow";
import { PlayerCareerSummarySection } from "@/components/players/PlayerCareerSummarySection";
import { PlayerClubsSection } from "@/components/players/PlayerClubsSection";
import { PlayerPartnersSection } from "@/components/players/PlayerPartnersSection";
import { PlayerAchievementsSection } from "@/components/players/PlayerAchievementsSection";
import { PassportAccordion } from "@/components/players/PassportAccordion";
import { PassportMobileActionBar } from "@/components/players/PassportMobileActionBar";
import type { PlayerProfileDetail } from "@/lib/types";
import { useTranslation } from "@/lib/hooks/useTranslation";
import { ArrowLeft } from "lucide-react";

interface PlayerPublicPageProps {
  player: PlayerProfileDetail;
}

export function PlayerPublicPage({ player }: PlayerPublicPageProps) {
  const { t } = useTranslation("rankings");

  const hasPersonalInfo = Boolean(
    player.age ||
    player.manoDominante ||
    player.enCancha ||
    player.paisCodigo?.trim(),
  );

  const historyEvents =
    player.passportHistoryEvents ?? player.historyEvents ?? [];
  const achievements = player.achievements ?? [];
  const achievementsDefaultOpen = achievements.length <= 3;
  const facedRivals = (player.rivals ?? []).filter((rival) => rival.hasFaced);
  const playerDisplayName = `${player.firstName} ${player.lastName}`.trim();

  return (
    <div className="ro-passport min-h-screen bg-neutral-950 text-white pt-24 pb-28 lg:pt-28 lg:pb-16">
      <div className="passport-shell">
        <Link
          href="/rankings"
          className="mb-4 inline-flex items-center gap-2 py-1 text-sm text-neutral-300 hover:text-white"
        >
          <ArrowLeft size={18} className="shrink-0 text-white" />
          <span className="whitespace-nowrap">Volver a Rankings</span>
        </Link>

        <div className="passport-layout">
          <PlayerProfile player={player} />

          {/* Mobile: compact accordions */}
          <div className="passport-detail space-y-4 lg:hidden">
            {player.careerSummary && (
              <PassportAccordion title={t("passport.careerTitle")} defaultOpen>
                <PlayerCareerSummarySection
                  summary={player.careerSummary}
                  hideTitle
                />
              </PassportAccordion>
            )}

            <PlayerSeasonRatingRow player={player} />

            {hasPersonalInfo && (
              <PassportAccordion
                title={t("profile.personalInfo")}
                defaultOpen={false}
              >
                <PlayerPersonalInfo player={player} hideTitle />
              </PassportAccordion>
            )}

            <PassportAccordion
              title={t("profile.matchStats")}
              defaultOpen={false}
            >
              <PlayerStatsGrid player={player} hideTitle />
            </PassportAccordion>

            {player.careerSummary?.participatedClubs.some(
              (c) => c.eventCount > 0,
            ) && (
              <PassportAccordion
                title={t("passport.clubsPlayedTitle")}
                subtitle={t("passport.clubsPlayedSubtitle")}
                defaultOpen={false}
              >
                <PlayerClubsSection
                  clubs={player.careerSummary.participatedClubs}
                  hideTitle
                />
              </PassportAccordion>
            )}

            {achievements.length > 0 && (
              <PassportAccordion
                title={t("passport.achievementsTitle")}
                defaultOpen={achievementsDefaultOpen}
              >
                <PlayerAchievementsSection
                  achievements={achievements}
                  hideTitle
                />
              </PassportAccordion>
            )}

            {historyEvents.length > 0 && (
              <PassportAccordion
                title={t("profile.activityHistory")}
                defaultOpen={false}
              >
                <PlayerHistorySection
                  events={historyEvents}
                  achievementCount={achievements.length}
                  hideTitle
                />
              </PassportAccordion>
            )}

            {facedRivals.length > 0 && (
              <PassportAccordion
                title={t("profile.rivals.rivalidadesTitle")}
                subtitle={t("profile.rivals.subtitle")}
                defaultOpen={false}
              >
                <PlayerRivalsSection
                  rivals={facedRivals}
                  hideTitle
                  playerName={playerDisplayName}
                  playerPhoto={player.photo}
                  playerId={player.id}
                  playerRivieraId={player.rivieraId}
                  historyEvents={historyEvents}
                />
              </PassportAccordion>
            )}

            {player.partners && player.partners.length > 0 && (
              <PassportAccordion
                title={t("passport.partnersTitle")}
                subtitle={t("passport.partnersSubtitle")}
                defaultOpen={false}
              >
                <PlayerPartnersSection partners={player.partners} hideTitle />
              </PassportAccordion>
            )}
          </div>

          {/* Detalle deportivo */}
          <div className="passport-detail hidden space-y-6 lg:block">
            {player.careerSummary && (
              <PlayerCareerSummarySection summary={player.careerSummary} />
            )}

            <PlayerSeasonRatingRow player={player} />

            <div
              className={`grid grid-cols-1 gap-6 border-t border-[#222] pt-6 ${
                hasPersonalInfo ? "lg:grid-cols-2 lg:items-start" : ""
              }`}
            >
              {hasPersonalInfo && <PlayerPersonalInfo player={player} />}
              <div className={hasPersonalInfo ? "" : "lg:col-span-2"}>
                <PlayerStatsGrid player={player} />
              </div>
            </div>

            {player.careerSummary && (
              <PlayerClubsSection
                clubs={player.careerSummary.participatedClubs}
              />
            )}

            {achievements.length > 0 && (
              <PlayerAchievementsSection achievements={achievements} />
            )}

            <PlayerHistorySection
              events={historyEvents}
              achievementCount={achievements.length}
            />

            <PlayerRivalsSection
              rivals={(player.rivals ?? []).filter((r) => r.hasFaced)}
              playerName={playerDisplayName}
              playerPhoto={player.photo}
              playerId={player.id}
              playerRivieraId={player.rivieraId}
              historyEvents={historyEvents}
            />

            {player.partners && player.partners.length > 0 && (
              <PlayerPartnersSection partners={player.partners} />
            )}
          </div>
        </div>
      </div>

      <PassportMobileActionBar player={player} />
    </div>
  );
}
