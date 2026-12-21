"use client";

import { historyCalendarDay } from "@/lib/playerHistoryGrouping";

import { PlayerSeasonRatingRow } from "./PlayerSeasonRatingRow";
import { RivieraCardEntry } from "./RivieraCardEntry";
import { useCallback, useState } from "react";
import { Check, Copy, QrCode } from "lucide-react";
import { countryCodeToFlag } from "@/components/ui/CountryFlag";
import { PlayerProfileDetail } from "@/lib/types";
import { useTranslation } from "@/lib/hooks/useTranslation";
import { getCategoryTranslationKey } from "@/lib/categoryUtils";
import {
  PlayerSocialIcons,
  playerHasSocials,
} from "@/components/rankings/PlayerSocialIcons";
import { ShareProfileButton } from "@/components/players/ShareProfileButton";
import { PassportQrModal } from "@/components/players/PassportQrModal";
import {
  officialPortraitSrc,
  RIVIERA_FALLBACK_LOGO,
} from "@/lib/rankingPresentation";

interface PlayerProfileProps {
  player: PlayerProfileDetail;
}

function formatLabel(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function PlayerPhotoFrame({
  src,
  alt,
  priority = false,
  title,
  badges,
}: {
  src: string;
  alt: string;
  priority?: boolean;
  title?: string;
  badges?: string[];
}) {
  const portraitSrc = officialPortraitSrc(src);
  const displaySrc = portraitSrc ?? RIVIERA_FALLBACK_LOGO;

  return (
    <div className="passport-photo relative w-full overflow-hidden rounded-2xl bg-neutral-900">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={displaySrc}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className={
          portraitSrc
            ? "absolute inset-0 h-full w-full object-cover object-[50%_20%]"
            : "absolute inset-0 h-full w-full object-contain p-12 opacity-90"
        }
      />
      {(title || (badges && badges.length > 0)) && (
        <>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-4 pb-5 text-left">
            {title && (
              <h1 className="break-words text-[28px] font-medium leading-[1.08] tracking-[-0.01em] text-white drop-shadow-sm lg:text-[32px]">
                {title}
              </h1>
            )}
            {badges && badges.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {badges.map((badge) => (
                  <span
                    key={badge}
                    className="rounded-full border border-white/20 bg-black/50 px-2.5 py-0.5 text-[11px] text-white backdrop-blur-sm"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function StatusBadge({
  status,
  label,
  compact = false,
}: {
  status: "LOCAL" | "OFICIAL_RIVIERA";
  label: string;
  compact?: boolean;
}) {
  const isOfficial = status === "OFICIAL_RIVIERA";
  return (
    <span
      className={`inline-flex rounded-full font-medium tracking-wide ${
        compact ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-xs"
      } ${
        isOfficial
          ? "border border-[#444] bg-[#1a1a1a] text-white"
          : "border border-[#444] bg-[#151515] text-[#aaa]"
      }`}
    >
      {label}
    </span>
  );
}

function RivieraIdCopyButton({
  rivieraId,
  compact = false,
  centered = false,
  onDark = false,
}: {
  rivieraId: string;
  compact?: boolean;
  centered?: boolean;
  onDark?: boolean;
}) {
  const { t } = useTranslation("rankings");
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(rivieraId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(t("profile.shareFallback"), rivieraId);
    }
  }, [rivieraId, t]);

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`group flex w-full min-w-0 items-center gap-2 ${
        centered
          ? "justify-center"
          : compact
            ? "justify-start"
            : "justify-center lg:justify-start"
      }`}
      aria-label={t("passport.copyId")}
    >
      <span
        className={`min-w-0 break-all font-mono font-medium tracking-[0.12em] text-white ${
          compact
            ? "text-sm leading-snug"
            : "text-base tracking-[0.16em] sm:text-lg lg:text-lg"
        }`}
      >
        {rivieraId}
      </span>
      <span
        className={`shrink-0 transition-colors ${
          onDark
            ? "text-white/55 group-hover:text-white"
            : "text-[#555] group-hover:text-white"
        }`}
      >
        {copied ? (
          <Check size={compact ? 14 : 16} className="text-white" />
        ) : (
          <Copy size={compact ? 14 : 16} />
        )}
      </span>
    </button>
  );
}

export function PlayerProfile({ player }: PlayerProfileProps) {
  const { t } = useTranslation("rankings");
  const { formatNumber, formatShortDate } = useTranslation();
  const [qrOpen, setQrOpen] = useState(false);

  const fuerzaLabel = t(getCategoryTranslationKey(player.category));
  const playerName = `${player.firstName} ${player.lastName}`.trim();
  const passport = player.passport;
  const cardId = passport?.rivieraId ?? player.rivieraId;
  const statusLabel =
    passport?.status === "OFICIAL_RIVIERA"
      ? t("passport.statusOfficial")
      : t("passport.statusLocal");

  const ratingLabel =
    player.rating != null && Number.isFinite(player.rating)
      ? player.rating.toFixed(2)
      : "—";

  const mobileMetrics = [
    {
      label: t("labels.currentRank"),
      value: `#${player.rank || "—"}`,
    },
    {
      label: t("labels.totalPoints"),
      value: formatNumber(player.points),
    },
    {
      label: t("passport.level"),
      value: ratingLabel,
    },
    {
      label: t("profile.wins"),
      value: String(player.stats.victorias),
    },
  ];

  const desktopStats = [
    mobileMetrics[0],
    mobileMetrics[1],
    mobileMetrics[2],
    mobileMetrics[3],
    { label: t("profile.losses"), value: String(player.stats.derrotas) },
    {
      label: t("profile.winRate"),
      value: `${player.stats.pctVictorias}%`,
    },
  ];

  const shareUrl =
    player.shareProfileUrl ??
    (typeof window !== "undefined"
      ? `${window.location.origin}/players/${player.id}`
      : `/players/${player.id}`);

  const club = passport?.registrationClubName;
  const debut = passport?.debutDate
    ? formatShortDate(historyCalendarDay(passport.debutDate) ?? passport.debutDate)
    : passport?.debutSeason;
  return (
    <>
      <aside className="passport-identity">
        <PlayerPhotoFrame
          src={player.photo}
          alt={playerName}
          priority
          title={playerName}
          badges={[
            fuerzaLabel,
            player.gender === "Female"
              ? t("genders.femenil")
              : t("genders.varonil"),
            ...(player.paisCodigo
              ? [countryCodeToFlag(player.paisCodigo) + " " + player.paisCodigo]
              : []),
          ]}
        />
        <div className="passport-bio">
          {club && (
            <p>
              {t("passport.registrationClub")} <strong>{club}</strong>
            </p>
          )}
          {player.rating != null && (
            <p>
              {t("passport.level")} <strong>{ratingLabel}</strong>
            </p>
          )}
          {debut && (
            <p>
              {t("passport.debutShort")} <strong>{debut}</strong>
            </p>
          )}
          {cardId && <RivieraIdCopyButton rivieraId={cardId} compact />}
          {playerHasSocials(player.socials) && (
            <PlayerSocialIcons
              socials={player.socials}
              size="sm"
              tone="poster"
              className="gap-2"
            />
          )}
        </div>
        <RivieraCardEntry id={cardId} />
      </aside>
      <div className="passport-summary">
        <div className="passport-heading">
          <div>
            {passport?.status && (
              <StatusBadge
                status={passport.status}
                label={statusLabel}
                compact
              />
            )}
            <h2>Riviera Player Passport</h2>
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <ShareProfileButton
              playerId={player.id}
              playerName={playerName}
              rank={player.rank}
              shareUrl={player.shareProfileUrl}
              canonicalUrl={passport?.canonicalProfileUrl}
            />
            <button
              type="button"
              aria-label="QR del perfil público"
              onClick={() => setQrOpen(true)}
              className="rounded-lg border border-white/20 p-3"
            >
              <QrCode size={18} />
            </button>
          </div>
        </div>
        <dl className="passport-metrics">
          {desktopStats.map((item, index) => (
            <div key={item.label}>
              <dt>{index === 0 ? "Ranking nacional" : item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
        <div className="passport-evolution">
          <PlayerSeasonRatingRow player={player} />
        </div>
        {!!player.clubRanks?.length && (
          <section className="passport-clubs">
            <h2>Rankings por club</h2>
            <ul>
              {player.clubRanks.map((r) => (
                <li key={r.club}>
                  <a
                    href={
                      "https://appriviera.rivieraopen.com/ranking/o/" +
                      r.club +
                      "/" +
                      (player.gender === "Female" ? "femenil" : "varonil")
                    }
                  >
                    {r.name}
                  </a>
                  <strong>#{r.position}</strong>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {qrOpen && (
        <PassportQrModal
          url={shareUrl}
          playerName={playerName}
          onClose={() => setQrOpen(false)}
        />
      )}
    </>
  );
}

export function PlayerPersonalInfo({
  player,
  hideTitle = false,
}: PlayerProfileProps & { hideTitle?: boolean }) {
  const { t } = useTranslation("rankings");

  const hasCountry = Boolean(player.paisCodigo?.trim());

  const personalItems = [
    player.age && {
      key: "age",
      label: t("profile.age"),
      content: (
        <p className="font-medium text-white">
          {player.age} {t("profile.years")}
        </p>
      ),
    },
    player.manoDominante && {
      key: "hand",
      label: t("profile.dominantHand"),
      content: (
        <p className="font-medium text-white">
          {formatLabel(player.manoDominante)}
        </p>
      ),
    },
    player.enCancha && {
      key: "position",
      label: t("profile.courtPosition"),
      content: (
        <p className="font-medium text-white">{formatLabel(player.enCancha)}</p>
      ),
    },
    hasCountry && {
      key: "country",
      label: t("profile.country"),
      content: (
        <span className="text-2xl leading-none lg:text-3xl" aria-hidden>
          {countryCodeToFlag(player.paisCodigo!)}
        </span>
      ),
    },
  ].filter(Boolean) as Array<{
    key: string;
    label: string;
    content: React.ReactNode;
  }>;

  if (personalItems.length === 0) return null;

  return (
    <div className="lg:border-t-0 lg:pt-0">
      {!hideTitle && (
        <h2 className="mb-2 text-xs uppercase tracking-[0.18em] text-[#555] lg:mb-4">
          {t("profile.personalInfo")}
        </h2>
      )}
      <div className="grid grid-cols-2 gap-x-3 gap-y-3 lg:grid-cols-2 lg:gap-x-4 lg:gap-y-5">
        {personalItems.map((item) => (
          <div key={item.key}>
            <p className="mb-1 text-xs uppercase tracking-wide text-[#555]">
              {item.label}
            </p>
            {item.content}
          </div>
        ))}
      </div>
    </div>
  );
}
