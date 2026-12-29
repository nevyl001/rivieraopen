export type PlayerEventType =
  | "torneo_express"
  | "liga"
  | "reta"
  | "americano"
  | "duelo"
  | "duelo_2v2"
  | string;

export interface PlayerHistoryMatch {
  id: string;
  round: string;
  opponentLabel: string;
  score: string;
  won: boolean;
  isDraw?: boolean;
  isWalkover?: boolean;
  excludeFromPrediction?: boolean;
  sortDate: string;
  rivalLegacyIds?: string[];
  partnerLegacyIds?: string[];
}

export interface RivalMatch {
  id: string;
  eventName: string;
  eventType: string;
  date: string | null;
  round?: string;
  score: string;
  won: boolean;
  isDraw?: boolean;
  isWalkover?: boolean;
  excludeFromPrediction?: boolean;
  clubName?: string | null;
  partnerLabel?: string | null;
}

import type { RivalPrediction as RivalPredictionModel } from "@/lib/rivalPrediction";

export type RivalPrediction = RivalPredictionModel;

export interface PlayerHistoryEvent {
  id: string;
  eventoId: string;
  tipoEvento: PlayerEventType;
  nombre: string;
  fecha: string | null;
  categoria: string | null;
  posicionFinal: number | null;
  puntosGanados: number;
  partidosGanados: number | null;
  partidosPerdidos: number | null;
  partidosEmpatados: number | null;
  partidos: PlayerHistoryMatch[];
  /** Club de origen en historial multiclub (RPC oficial). */
  sourceClubName?: string | null;
  /** Enriquecimiento Passport (derivado, no persistido). */
  organizerName?: string | null;
  partners?: string[];
  rivals?: string[];
  ratingChange?: number | null;
  ratingAfter?: number | null;
  resultLabel?: string | null;
}

export interface PlayerRival {
  id: string;
  nombre: string;
  foto: string;
  points: number;
  rank: number;
  wins: number;
  losses: number;
  draws: number;
  hasFaced: boolean;
  lastMatchDate: string | null;
  timesFaced?: number;
  rivieraId?: string | null;
  matches?: RivalMatch[];
  prediction?: RivalPrediction;
  predictionRating?: number | null;
  /** Rating público del rival (solo predicción). */
  rating?: number | null;
  /** Perfiles locales fusionados (misma official_player_key). */
  linkedProfileIds?: string[];
  /** Legacy IDs de esos perfiles (detalle bajo demanda). */
  linkedLegacyIds?: string[];
  /** Eventos duelo_2v2 donde hubo cruce (detalle bajo demanda). */
  dueloEventIds?: string[];
  /** Partidos recuperados desde tablas de origen (liga/reta/duelo). */
  sourceMatches?: RivalMatch[];
  /** Cruces con fila de detalle consultable. */
  matchesWithDetail?: number;
}
