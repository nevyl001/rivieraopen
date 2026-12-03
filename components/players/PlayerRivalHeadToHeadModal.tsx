"use client";

import { useEffect, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import type { PlayerRival } from "@/lib/types/playerHistory";
import { useTranslation } from "@/lib/hooks/useTranslation";
import { buildPlayerProfilePath } from "@/lib/playerProfileRoutes";
import { competitiveCopyFromRival } from "@/lib/rivalNarrative";

interface PlayerRivalHeadToHeadModalProps {
  rival: PlayerRival;
  playerName: string;
  playerPhoto: string;
  onClose: () => void;
}

function h2hPillClass(rival: PlayerRival): string {
  const advantage = rival.wins > rival.losses;
  const disadvantage = rival.losses > rival.wins;
  if (advantage) {
    return "border border-[#a3e635]/40 bg-[#1a2e0a] text-[#a3e635]";
  }
  if (disadvantage) {
    return "border border-[#f87171]/40 bg-[#2e1010] text-[#f87171]";
  }
  return "border border-[#D4A72C]/35 bg-[#2a2410] text-[#D4A72C]";
}

function matchEventTitle(match: NonNullable<PlayerRival["matches"]>[number]): string {
  const name = match.eventName?.trim() || "";
  const round = match.round?.trim() || "";
  if (name && round && !name.includes(round)) {
    return `${name} · ${round}`;
  }
  return name || round || "Partido";
}

export function PlayerRivalHeadToHeadModal({
  rival,
  playerName,
  playerPhoto,
  onClose,
}: PlayerRivalHeadToHeadModalProps) {
  const { t, formatShortDate } = useTranslation("rankings");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const h2hScore =
    rival.draws > 0
      ? t("profile.rivals.h2hScoreWithDraws", {
          wins: String(rival.wins),
          losses: String(rival.losses),
          draws: String(rival.draws),
        })
      : t("profile.rivals.h2hScore", {
          wins: String(rival.wins),
          losses: String(rival.losses),
        });

  const prediction = rival.prediction;
  const matches = rival.matches ?? [];
  const copy = useMemo(
    () => competitiveCopyFromRival(rival, playerName),
    [rival, playerName]
  );

  const lastMatchLabel = rival.lastMatchDate
    ? formatShortDate(rival.lastMatchDate.slice(0, 10))
    : null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="flex max-h-[min(92vh,720px)] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[#333] bg-[#0f0f0f] shadow-2xl sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t("profile.rivals.h2hLabel")}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#222] px-4 py-3">
          <p className="text-[10px] uppercase tracking-[0.16em] text-[#555]">
            {t("profile.rivals.h2hLabel")}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#888] transition-colors hover:bg-[#1a1a1a] hover:text-white"
            aria-label={t("passport.qrClose")}
          >
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full ring-1 ring-[#333]">
                <Image
                  src={playerPhoto}
                  alt={playerName}
                  fill
                  unoptimized
                  className="object-cover"
                  sizes="44px"
                />
              </div>
              <p className="min-w-0 truncate text-sm font-medium text-white">
                {playerName}
              </p>
            </div>
            <span className="shrink-0 text-xs font-semibold text-[#555]">vs</span>
            <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
              <p className="min-w-0 truncate text-right text-sm font-medium text-white">
                {rival.nombre}
              </p>
              <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full ring-1 ring-[#333]">
                <Image
                  src={rival.foto}
                  alt={rival.nombre}
                  fill
                  unoptimized
                  className="object-cover"
                  sizes="44px"
                />
              </div>
            </div>
          </div>

          <p className="mb-1 text-center text-sm font-medium text-[#F5F7FA]">
            {seriesHeadline(rival, playerName, t)}
          </p>
          <p className="mb-3 text-center text-xs text-[#888]">
            {t("profile.rivals.h2hSeriesSummary", {
              count: String(rival.timesFaced ?? 0),
              wins: String(rival.wins),
              losses: String(rival.losses),
              draws: String(rival.draws),
            })}
          </p>

          <div className="mb-4 flex justify-center">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold tabular-nums ${h2hPillClass(rival)}`}
            >
              {h2hScore}
            </span>
          </div>

          {lastMatchLabel && (
            <p className="mb-4 text-center text-[11px] text-[#666]">
              {t("profile.rivals.lastMatch", { date: lastMatchLabel })}
            </p>
          )}

          <div className="mb-4 rounded-lg border border-[#252525] bg-[#141414] p-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#555]">
              {t("profile.rivals.nextMeetingTitle")}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#ccc]">
              {copy.nextForPlayer}
            </p>
          </div>

          {prediction && !prediction.forming && (
            <div className="mb-4 rounded-lg border border-[#252525] bg-[#141414] p-3">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#555]">
                {t("profile.rivals.predictionTitle")}
              </p>
              <div className="mt-3 flex items-end justify-between gap-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.12em] text-[#666]">
                    {t("profile.rivals.predictionWinLabel")}
                  </p>
                  <p className="mt-0.5 text-xl font-semibold tabular-nums text-[#a3e635]">
                    {prediction.winProbabilityPercent}%
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-[0.12em] text-[#666]">
                    {t("profile.rivals.predictionLossLabel")}
                  </p>
                  <p className="mt-0.5 text-xl font-semibold tabular-nums text-[#f87171]">
                    {prediction.lossProbabilityPercent}%
                  </p>
                </div>
              </div>
              <p className="mt-2.5 text-[11px] leading-relaxed text-[#777]">
                {t(prediction.explanationKey, {
                  count: String(
                    prediction.decisiveSample ??
                      rival.wins + rival.losses
                  ),
                  draws: String(rival.draws),
                  name: playerName,
                  rivalName: rival.nombre,
                  percent: String(prediction.winProbabilityPercent ?? ""),
                })}
              </p>
            </div>
          )}
          {prediction?.forming && rival.draws > 0 && rival.wins + rival.losses === 0 && (
            <div className="mb-4 rounded-lg border border-[#252525] bg-[#141414] p-3">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#555]">
                {t("profile.rivals.predictionTitle")}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#999]">
                {t("profile.rivals.predictionDrawsOnly", {
                  count: String(rival.draws),
                })}
              </p>
            </div>
          )}

          {matches.length > 0 && (
            <MatchList
              title={t("profile.rivals.matchListTitle")}
              matches={matches}
              t={t}
              formatShortDate={formatShortDate}
            />
          )}

          <Link
            href={buildPlayerProfilePath(rival.id)}
            className="mt-4 block text-center text-xs text-[#a3e635] hover:underline"
          >
            {t("profile.rivals.viewRivalProfile")}
          </Link>

          <p className="mt-4 text-center text-[10px] tracking-wide text-[#444]">
            {t("profile.rivals.modalTagline")}
          </p>
        </div>
      </div>
    </div>
  );
}

function seriesHeadline(
  rival: PlayerRival,
  playerName: string,
  t: (key: string, params?: Record<string, string>) => string
): string {
  const faced = rival.timesFaced ?? rival.wins + rival.losses + rival.draws;
  if (faced === 1 && rival.wins === 1) {
    return t("profile.rivals.seriesFirstWin");
  }
  if (faced === 1 && rival.losses === 1) {
    return t("profile.rivals.seriesFirstLoss");
  }
  if (rival.wins === 0 && rival.losses === 0 && rival.draws > 0) {
    return t("profile.rivals.seriesAllDraws", { count: String(rival.draws) });
  }
  if (rival.wins === rival.losses) {
    return t("profile.rivals.seriesTied", {
      wins: String(rival.wins),
      losses: String(rival.losses),
    });
  }
  if (rival.wins > rival.losses) {
    return t("profile.rivals.seriesLead", {
      name: playerName,
      wins: String(rival.wins),
      losses: String(rival.losses),
    });
  }
  return t("profile.rivals.seriesLead", {
    name: rival.nombre,
    wins: String(rival.losses),
    losses: String(rival.wins),
  });
}

function MatchList({
  title,
  matches,
  t,
  formatShortDate,
}: {
  title: string;
  matches: NonNullable<PlayerRival["matches"]>;
  t: (key: string, params?: Record<string, string>) => string;
  formatShortDate: (date: Date | string) => string;
}) {
  return (
    <div>
      <h3 className="mb-2 text-[10px] uppercase tracking-[0.14em] text-[#555]">
        {title}
      </h3>
      <ul className="space-y-1.5">
        {matches.map((match) => {
          const day = match.date?.slice(0, 10);
          const dateLabel = day
            ? formatShortDate(day)
            : t("profile.rivals.dateUnconfirmed");
          return (
            <li
              key={`${match.id}-${match.date ?? ""}`}
              className="rounded-lg border border-[#1f1f1f] bg-[#111] px-3 py-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-white">
                    {matchEventTitle(match)}
                  </p>
                  <p className="truncate text-[11px] text-[#666]">
                    {[dateLabel, match.clubName, match.eventType]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {match.isWalkover ? (
                    <p className="mt-0.5 text-[10px] uppercase tracking-wide text-[#888]">
                      {t("profile.rivals.walkoverLabel")}
                    </p>
                  ) : null}
                </div>
                <span
                  className={`shrink-0 text-xs font-semibold tabular-nums ${
                    match.isDraw
                      ? "text-[#D4A72C]"
                      : match.won
                        ? "text-[#a3e635]"
                        : "text-[#f87171]"
                  }`}
                >
                  {match.score}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
