"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { Search } from "lucide-react";
import {
  PlayerHistoryEvent,
  PlayerRival,
  RivalMatch,
} from "@/lib/types/playerHistory";
import { attachRivalPrediction, collectRivalMatches } from "@/lib/playerRivalConsolidation";
import { narrativeFromRival } from "@/lib/rivalNarrative";
import { useTranslation } from "@/lib/hooks/useTranslation";
import { PlayerRivalHeadToHeadModal } from "@/components/players/PlayerRivalHeadToHeadModal";

interface PlayerRivalsSectionProps {
  rivals: PlayerRival[];
  hideTitle?: boolean;
  playerName?: string;
  playerPhoto?: string;
  playerId?: string;
  playerRivieraId?: string | null;
  historyEvents?: PlayerHistoryEvent[];
}

function isSelfRivalCard(
  rival: PlayerRival,
  playerId?: string,
  playerRivieraId?: string | null
): boolean {
  if (playerId && rival.id === playerId) return true;
  if (
    playerId &&
    (rival.linkedProfileIds ?? []).includes(playerId)
  ) {
    return true;
  }
  const selfRiv = playerRivieraId?.trim();
  const rivalRiv = rival.rivieraId?.trim();
  if (selfRiv && rivalRiv && selfRiv === rivalRiv) return true;
  return false;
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

function mergeMatchLists(
  source: RivalMatch[] | undefined,
  history: RivalMatch[]
): RivalMatch[] {
  const out: RivalMatch[] = [];
  const seen = new Set<string>();
  for (const match of [...(source ?? []), ...history]) {
    const key = match.id;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      ...match,
      date: match.date?.slice(0, 10) ?? null,
    });
  }
  out.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  return out;
}

export function PlayerRivalsSection({
  rivals,
  hideTitle = false,
  playerName = "",
  playerPhoto = "/img/logo-badge.png",
  playerId,
  playerRivieraId,
  historyEvents = [],
}: PlayerRivalsSectionProps) {
  const { t } = useTranslation("rankings");
  const [expanded,setExpanded]=useState(false);
  const [search, setSearch] = useState("");
  const [activeRival, setActiveRival] = useState<PlayerRival | null>(null);

  function openRival(rival: PlayerRival) {
    if (isSelfRivalCard(rival, playerId, playerRivieraId)) return;
    const linkedIds = new Set(rival.linkedProfileIds ?? [rival.id]);
    const linkedLegacyIds = new Set(rival.linkedLegacyIds ?? []);
    const historyMatches = collectRivalMatches({
      linkedJugadorIds: linkedIds,
      linkedLegacyIds,
      historyEvents,
      dueloEventIds: rival.dueloEventIds
        ? new Set(rival.dueloEventIds)
        : undefined,
    });
    const matches = mergeMatchLists(rival.sourceMatches, historyMatches);
    const prediction = attachRivalPrediction(
      { ...rival, matches: [...(rival.sourceMatches ?? []), ...historyMatches] },
      rival.predictionRating
    );
    setActiveRival({ ...rival, matches, prediction });
  }

  const query = normalizeSearch(search);

  const facedOthers = useMemo(
    () =>
      rivals.filter(
        (rival) =>
          rival.hasFaced &&
          !isSelfRivalCard(rival, playerId, playerRivieraId)
      ),
    [rivals, playerId, playerRivieraId]
  );

  const filtered = useMemo(
    () => facedOthers.filter((rival) => rivalMatchesSearch(rival, query)),
    [facedOthers, query]
  );

  if (!facedOthers.length) return null;

  return (
    <div className="passport-rivals w-full max-w-full">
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

      <div className="relative mb-3 w-full max-w-full">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#555]"
          aria-hidden
        />
        <input
          type="search"
          value={search}
          onChange={(event) => {setSearch(event.target.value);setExpanded(false)}}
          placeholder={t("profile.rivals.searchPlaceholder")}
          className="w-full max-w-full rounded-lg border border-[#2a2a2a] bg-[#111] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-[#555] focus:border-[#444] focus:outline-none"
          aria-label={t("profile.rivals.searchPlaceholder")}
        />
      </div>

      {filtered.length === 0 ? (
        <p className="text-xs text-[#555]">{t("profile.rivals.searchEmpty")}</p>
      ) : (
        <div className="passport-rivals-grid">
          {(expanded?filtered:filtered.slice(0,12)).map((rival) => {
            const faced =
              rival.timesFaced ?? rival.wins + rival.losses + rival.draws;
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
            const narrative = narrativeFromRival(rival, playerName);
            const detailCount = rival.matchesWithDetail ?? rival.sourceMatches?.length;
            const detailNote =
              detailCount != null &&
              faced > 0 &&
              detailCount < faced
                ? t("profile.rivals.detailCoverage", {
                    total: String(faced),
                    withScore: String(detailCount),
                  })
                : null;

            return (
              <button
                key={`${rival.id}-${rival.rivieraId ?? ""}`}
                type="button"
                onClick={() => openRival(rival)}
                className="flex w-full max-w-full flex-col gap-2 rounded-lg border border-[#1f1f1f] bg-[#111] px-3 py-3 text-left transition-colors hover:border-[#333] hover:bg-[#151515]"
              >
                <div className="flex items-start gap-2.5">
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full ring-1 ring-[#2a2a2a]">
                    <Image
                      src={rival.foto}
                      alt={rival.nombre}
                      fill
                      unoptimized
                      className="object-cover"
                      sizes="40px"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="break-words text-base font-medium text-white">
                        {rival.nombre}
                      </p>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${h2hPillClass(rival)}`}
                      >
                        {h2hScore}
                      </span>
                    </div>
                    <p className="mt-0.5 break-words text-xs text-[#666]">
                      {rival.rivieraId ? (
                        <span className="text-[#888]">{rival.rivieraId}</span>
                      ) : null}
                      {rival.rivieraId && faced > 0 ? " · " : ""}
                      {faced > 0
                        ? faced === 1
                          ? t("profile.rivals.timesFacedOne")
                          : t("profile.rivals.timesFacedMany", {
                              count: String(faced),
                            })
                        : null}
                    </p>
                  </div>
                </div>

                <p className="text-[11px] leading-snug text-[#999]">{narrative}</p>
                {detailNote ? (
                  <p className="text-[10px] text-[#555]">{detailNote}</p>
                ) : null}
              </button>
            );
          })}
        </div>
      )}

      {filtered.length>12&&<button type="button" className="passport-more" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?"Mostrar menos":"Ver todas las rivalidades ("+filtered.length+")"}</button>}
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
