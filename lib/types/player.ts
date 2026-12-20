import type { PlayerHistoryEvent, PlayerRival } from "./playerHistory";
import type {
  PlayerAchievement,
  PlayerCareerSummary,
  PlayerPartnerStat,
  PlayerPassportIdentity,
  PassportHistoryEvent,
} from "./playerPassport";

export type Category = "Open" | "1" | "2" | "3" | "4" | "5" | "6";
export type Gender = "Male" | "Female";

export interface TournamentResult {
  tournamentId: string;
  placement: 1 | 2;
  date: string;
  club: string;
  photos: string[];
}

export interface PlayerContact {
  email: string;
  phone: string;
}

export interface PlayerSocials {
  instagram?: string;
  facebook?: string;
  twitter?: string;
  tiktok?: string;
}

export interface Player {
  id: string;
  rivieraId?: string | null;
  firstName: string;
  lastName: string;
  photo: string;
  category: Category;
  gender: Gender;
  points: number;
  rank: number;
  contact: PlayerContact;
  socials: PlayerSocials;
  tournamentResults: TournamentResult[];
}

export interface PlayerStatsSummary {
  totalPartidos: number;
  victorias: number;
  derrotas: number;
  empates: number;
  pctVictorias: number;
  setsFavor: number;
  setsContra: number;
  rachaActual: string | null;
  ultimaActividad: string | null;
  totalRetas: number;
  totalTorneosExpress: number;
  totalLigas: number;
  totalAmericanos: number;
  participacionesSolo: number;
}

export interface SeasonTimelinePoint {
  date: string;
  wins: number;
  losses: number;
  draws: number;
  balance: number;
}

export interface PlayerSeasonTimeline {
  season: number;
  points: SeasonTimelinePoint[];
}

export interface RatingHistorialEntry {
  id: string;
  fecha: string;
  rating_antes: number;
  rating_despues: number;
  delta: number;
  modo_juego: string;
  descripcion: string;
}

export interface PlayerProfileDetail extends Player {
  clubRanks?: { club: string; name: string; position: number }[];
  slug: string | null;
  age: number | null;
  birthDate: string | null;
  club: string | null;
  nivel: string | null;
  manoDominante: string | null;
  enCancha: string | null;
  paisCodigo: string | null;
  whatsapp: string | null;
  stats: PlayerStatsSummary;
  rating: number;
  ratingPartidos: number;
  ratingFiabilidad: number;
  ratingHistorial?: RatingHistorialEntry[];
  seasonTimeline?: PlayerSeasonTimeline;
  historyEvents?: PlayerHistoryEvent[];
  passportHistoryEvents?: PassportHistoryEvent[];
  rivals?: PlayerRival[];
  passport?: PlayerPassportIdentity;
  careerSummary?: PlayerCareerSummary;
  partners?: PlayerPartnerStat[];
  achievements?: PlayerAchievement[];
  shareProfileUrl?: string;
}

/**
 * @deprecated Use Category instead
 */
export type Level = Category;
