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

export interface RivalCompetitiveCopy {
  /** Frase corta visible en la tarjeta de la lista. */
  listMessage: string;
  /** Mensaje de «El próximo cruce» para el jugador de la ficha. */
  nextForPlayer: string;
  /** Mensaje de «El próximo cruce» para el rival. */
  nextForRival: string;
}

function winWord(n: number): string {
  return n === 1 ? "victoria" : "victorias";
}

function nextOrdinalLabel(n: number): string {
  if (n === 3) return "tercera";
  if (n === 4) return "cuarta";
  if (n === 5) return "quinta";
  return "siguiente";
}

/**
 * Mensajes deportivos duales a partir del balance confirmado.
 * «Puede igualar» solo con diferencia de una victoria.
 * No inventa pronósticos ni usa «tú».
 */
export function buildRivalCompetitiveCopy(
  params: RivalNarrativeParams
): RivalCompetitiveCopy {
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
    const empty = `Aún no hay cruces registrados entre ${playerName} y ${rivalName}.`;
    return {
      listMessage: empty,
      nextForPlayer: empty,
      nextForRival: empty,
    };
  }

  if (faced === 1) {
    if (draws === 1) {
      const msg =
        "El primer duelo quedó igualado. La primera victoria sigue en juego.";
      return {
        listMessage:
          "Su primer partido terminó en empate. La serie sigue abierta.",
        nextForPlayer: msg,
        nextForRival: msg,
      };
    }
    if (wins === 1) {
      return {
        listMessage: `${playerName} ganó el primer cruce. La revancha está abierta.`,
        nextForPlayer: `${playerName} abrió la serie. Defiende la ventaja en el próximo cruce.`,
        nextForRival: `${rivalName} va por la primera victoria. La revancha está abierta.`,
      };
    }
    return {
      listMessage: `${rivalName} ganó el primer cruce. La revancha está abierta.`,
      nextForPlayer: `${playerName} va por la primera victoria. La revancha está abierta.`,
      nextForRival: `${rivalName} abrió la serie. Defiende la ventaja en el próximo cruce.`,
    };
  }

  if (wins === 0 && losses === 0 && draws > 0) {
    const msg = `${faced} cruces, todos empates. La primera victoria sigue en juego.`;
    return {
      listMessage: `${faced} cruces, todos empates. La serie sigue abierta.`,
      nextForPlayer: msg,
      nextForRival: msg,
    };
  }

  if (wins === losses) {
    const both =
      wins === 2
        ? "Dos victorias por lado. ¿Quién se queda con la tercera?"
        : `Van ${wins}–${losses}. El próximo cruce puede romper el empate.`;
    return {
      listMessage: `Van ${wins}–${losses}. El próximo cruce puede romper el empate.`,
      nextForPlayer: both,
      nextForRival: both,
    };
  }

  if (wins === 0) {
    return {
      listMessage:
        losses >= 2
          ? `${rivalName} lleva ${losses} ${winWord(losses)}. ${playerName} va por la primera.`
          : `${rivalName} lidera ${losses}–0. ${playerName} va por la primera.`,
      nextForPlayer: `${playerName} va por la primera victoria. La remontada empieza con un partido.`,
      nextForRival: `${rivalName} ya tiene ${losses} ${winWord(losses)}. Ve por la ${nextOrdinalLabel(losses + 1)}.`,
    };
  }

  if (losses === 0) {
    return {
      listMessage:
        wins >= 2
          ? `${playerName} lleva ${wins} ${winWord(wins)}. ${rivalName} va por la primera.`
          : `${playerName} lidera ${wins}–0. ${rivalName} va por la primera.`,
      nextForPlayer: `${playerName} ya tiene ${wins} ${winWord(wins)}. Ve por la ${nextOrdinalLabel(wins + 1)}.`,
      nextForRival: `${rivalName} va por la primera victoria. La remontada empieza con un partido.`,
    };
  }

  const leadBy = Math.abs(wins - losses);
  const playerLeads = wins > losses;

  if (playerLeads) {
    let listMessage =
      leadBy === 1
        ? `${playerName} lidera ${wins}–${losses}. ${rivalName} puede igualar la serie.`
        : `${playerName} lidera ${wins}–${losses}. ${rivalName} busca acortar la distancia.`;
    if (playerWinStreak >= 2) {
      listMessage = `${listMessage} Racha de ${playerWinStreak} para ${playerName}.`;
    }

    return {
      listMessage,
      nextForPlayer:
        leadBy === 1
          ? `Defiende la ventaja. Una victoria pone a ${playerName} ${wins + 1}–${losses}.`
          : `${playerName} ya tiene ${wins} ${winWord(wins)}. Ve por la ${nextOrdinalLabel(wins + 1)}.`,
      nextForRival:
        leadBy === 1
          ? `${rivalName} tiene el empate a una victoria. Ve por el ${wins}–${wins}.`
          : `La remontada empieza con un partido. Ve por el ${wins}–${losses + 1}.`,
    };
  }

  let listMessage =
    leadBy === 1
      ? `${rivalName} lidera ${losses}–${wins}. ${playerName} puede igualar la serie.`
      : `${rivalName} lidera ${losses}–${wins}. ${playerName} busca acortar la distancia.`;
  if (rivalWinStreak >= 2) {
    listMessage = `${listMessage} Racha de ${rivalWinStreak} para ${rivalName}.`;
  }

  return {
    listMessage,
    nextForPlayer:
      leadBy === 1
        ? `${playerName} tiene el empate a una victoria. Ve por el ${losses}–${losses}.`
        : `La remontada empieza con un partido. Ve por el ${losses}–${wins + 1}.`,
    nextForRival:
      leadBy === 1
        ? `Defiende la ventaja. Una victoria pone a ${rivalName} ${losses + 1}–${wins}.`
        : `${rivalName} ya tiene ${losses} ${winWord(losses)}. Ve por la ${nextOrdinalLabel(losses + 1)}.`,
  };
}

/**
 * Frase deportiva visible en la lista. Solo usa resultados confirmados.
 */
export function buildRivalNarrative(params: RivalNarrativeParams): string {
  return buildRivalCompetitiveCopy(params).listMessage;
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

export function competitiveCopyFromRival(
  rival: PlayerRival,
  playerName: string
): RivalCompetitiveCopy {
  return buildRivalCompetitiveCopy({
    playerName,
    rivalName: rival.nombre,
    wins: rival.wins,
    losses: rival.losses,
    draws: rival.draws,
    timesFaced: rival.timesFaced ?? rival.wins + rival.losses + rival.draws,
  });
}
