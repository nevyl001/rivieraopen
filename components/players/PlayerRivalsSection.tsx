"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { Search } from "lucide-react";
import {
  PlayerHistoryEvent,
  PlayerRival,
} from "@/lib/types/playerHistory";
import { collectRivalMatches } from "@/lib/playerRivalConsolidation";
import { useTranslation } from "@/lib/hooks/useTranslation";
import { PlayerRivalHeadToHeadModal } from "@/components/players/PlayerRivalHeadToHeadModal";

interface PlayerRivalsSectionProps {
  rivals: PlayerRival[];
  hideTitle?: boolean;
  playerName?: string;
  playerPhoto?: string;
  historyEvents?: PlayerHistoryEvent[];
}

function h2hPillClass(rival: PlayerRival): string {
  if (rival.wins > rival.losses) {
    return "border border-[#a3e635]/40 bg-[#1a2e0a] text-[#a3e635]";
  }
  if (rival.losses > rival.wins) {
    return "border border-[#f87171]/40 bg-[#2e1010] text-[#f87171]";
  }
  return "border border-[#D4A72C]/35 bg-[#2a2410] text-[#D4A72C]";
}

function normalizeSearch(value: string): string {
  return value.trim().toLowerCase();
}

function rivalMatchesSearch(rival: PlayerRival, query: string): boolean {
  if (!query) return true;
  const name = rival.nombre.toLowerCase();
  const rivId = (rival.rivieraId ?? "").toLowerCase();
  return name.includes(query) || rivId.includes(query);
}

export function PlayerRivalsSection({
  rivals,
  hideTitle = false,
  playerName = "",
  playerPhoto = "/img/players/players-1.png",
  historyEvents = [],
}: PlayerRivalsSectionProps) {
  const { t } = useTranslation("rankings");
  const [search, setSearch] = useState("");
  const [activeRival, setActiveRival] = useState<PlayerRival | null>(null);

  function openRival(rival: PlayerRival) {
    const linkedIds = new Set(rival.linkedProfileIds ?? [rival.id]);
    const linkedLegacyIds = new Set(rival.linkedLegacyIds ?? []);
    const matches = collectRivalMatches({
      linkedJugadorIds: linkedIds,
      linkedLegacyIds,
      historyEvents,
      dueloEventIds: rival.dueloEventIds
        ? new Set(rival.dueloEventIds)
        : undefined,
    });
    setActiveRival({ ...rival, matches });
  }

  const query = normalizeSearch(search);

  const filtered = useMemo(
    () => rivals.filter((rival) => rival.hasFaced && rivalMatchesSearch(rival, query)),
    [rivals, query]
  );

  if (!rivals.length) return null;

  return (
    <div className="max-w-full overflow-x-hidden">
      {!hideTitle && (
        <>
          <h2 className="mb-1 text-[10px] uppercase tracking-[0.18em] text-[#555]">
            {t("profile.rivals.rivalidadesTitle")}
          </h2>
          <p className="mb-3 text-xs text-[#444] lg:mb-4">
            {t("profile.rivals.subtitle")}
          </p>
        </>
      )}

      <div className="relative mb-3 max-w-full">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#555]"
          aria-hidden
        />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("profile.rivals.searchPlaceholder")}
          className="w-full max-w-full rounded-lg border border-[#2a2a2a] bg-[#111] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-[#555] focus:border-[#444] focus:outline-none"
          aria-label={t("profile.rivals.searchPlaceholder")}
        />
      </div>

      {filtered.length === 0 ? (
        <p className="text-xs text-[#555]">{t("profile.rivals.searchEmpty")}</p>
      ) : (
        <div className="space-y-1.5 lg:mx-auto lg:max-w-xl lg:space-y-2">
          {filtered.map((rival) => {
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

            return (
              <button
                key={`${rival.id}-${rival.rivieraId ?? ""}`}
                type="button"
                onClick={() => openRival(rival)}
                className="flex w-full max-w-full items-center gap-2.5 rounded-lg border border-[#1f1f1f] bg-[#111] px-2.5 py-2.5 text-left transition-colors hover:border-[#333] hover:bg-[#151515] lg:gap-3 lg:rounded-[10px] lg:px-4 lg:py-3.5"
              >
                <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full ring-1 ring-[#2a2a2a] lg:h-11 lg:w-11">
                  <Image
                    src={rival.foto}
                    alt={rival.nombre}
                    fill
                    unoptimized
                    className="object-cover"
                    sizes="44px"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white lg:text-base">
                    {rival.nombre}
                  </p>
                  <p className="truncate text-[11px] text-[#666] lg:text-xs">
                    {rival.rivieraId ? (
                      <span className="text-[#888]">{rival.rivieraId}</span>
                    ) : null}
                    {rival.rivieraId && rival.timesFaced != null ? " · " : ""}
                    {rival.timesFaced != null && rival.timesFaced > 0
                      ? t("passport.timesFaced", {
                          count: String(rival.timesFaced),
                        })
                      : null}
                  </p>
                </div>

                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums lg:px-2.5 lg:py-1 lg:text-xs ${h2hPillClass(rival)}`}
                >
                  {h2hScore}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {activeRival && (
        <PlayerRivalHeadToHeadModal
          rival={activeRival}
          playerName={playerName}
          playerPhoto={playerPhoto}
          onClose={() => setActiveRival(null)}
        />
      )}
    </div>
  );
}