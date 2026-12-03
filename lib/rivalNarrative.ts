import type { PlayerRival } from "@/lib/types/playerHistory";

export interface RivalNarrativeParams {
  playerName: string;
  rivalName: string;
  wins: number;
  losses: number;
  draws: number;
  timesFaced: number;
  /** Victorias consecutivas del jugador consultado (opcional). */
  playerWinStreak?: number;
  /** Victorias consecutivas del rival (opcional). */
  rivalWinStreak?: number;
}

/**
 * Frase deportiva visible en la lista. Solo usa resultados confirmados.
 * No inventa pronósticos ni usa «tú».
 */
export function buildRivalNarrative(params: RivalNarrativeParams): string {
  const {
    playerName,
    rivalName,
    wins,
    losses,
    draws,
    timesFaced,
    playerWinStreak = 0,
    rivalWinStreak = 0,
  } = params;

  const faced = timesFaced || wins + losses + draws;
  if (faced <= 0) {
    return `Aún no hay cruces registrados entre ${playerName} y ${rivalName}.`;
  }

  if (faced === 1) {
    if (draws === 1) {
      return "Su primer partido terminó en empate. La serie sigue abierta.";
    }
    if (wins === 1) {
      return `${playerName} ganó el primer cruce. La revancha está abierta.`;
    }
    return `${rivalName} ganó el primer cruce. La revancha está abierta.`;
  }

  if (wins === 0 && losses === 0 && draws > 0) {
    return `${faced} cruces, todos empates. La serie sigue abierta.`;
  }

  if (wins === losses) {
    return `Van ${wins}–${losses}. El próximo cruce puede romper el empate.`;
  }

  if (wins === 0 && losses >= 2) {
    return `${rivalName} lleva ${losses} victorias. ${playerName} va por la primera.`;
  }

  if (losses === 0 && wins >= 2) {
    return `${playerName} lleva ${wins} victorias. ${rivalName} va por la primera.`;
  }

  if (wins > losses) {
    const base = `${playerName} lidera ${wins}–${losses}. ${rivalName} puede igualar la serie.`;
    if (playerWinStreak >= 2) {
      return `${base} Racha de ${playerWinStreak} para ${playerName}.`;
    }
    return base;
  }

  const base = `${rivalName} lidera ${losses}–${wins}. ${playerName} puede igualar la serie.`;
  if (rivalWinStreak >= 2) {
    return `${base} Racha de ${rivalWinStreak} para ${rivalName}.`;
  }
  return base;
}

export function narrativeFromRival(
  rival: PlayerRival,
  playerName: string
): string {
  return buildRivalNarrative({
    playerName,
    rivalName: rival.nombre,
    wins: rival.wins,
    losses: rival.losses,
    draws: rival.draws,
    timesFaced: rival.timesFaced ?? rival.wins + rival.losses + rival.draws,
  });
}
