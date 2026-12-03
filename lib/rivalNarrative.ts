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

/**
 * Mensajes premium de rivalidad.
 * Dominancia clara → «Has dominado… Sigue así.»
 * El otro lado recibe un mensaje según déficit, ventaja corta o empate.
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
        nextForPlayer: `Has ganado el primer cruce contra ${rivalName}. Sigue así.`,
        nextForRival: `Perdiste el primer cruce ante ${playerName}. La revancha es tuya para escribir.`,
      };
    }
    return {
      listMessage: `${rivalName} ganó el primer cruce. La revancha está abierta.`,
      nextForPlayer: `Perdiste el primer cruce ante ${rivalName}. La revancha es tuya para escribir.`,
      nextForRival: `Has ganado el primer cruce contra ${playerName}. Sigue así.`,
    };
  }

  if (wins === 0 && losses === 0 && draws > 0) {
    const msg =
      "La serie está empatada a puro empate. Quien gane el próximo marca el ritmo.";
    return {
      listMessage: `${faced} cruces, todos empates. La serie sigue abierta.`,
      nextForPlayer: msg,
      nextForRival: msg,
    };
  }

  if (wins === losses) {
    const both =
      wins === 2
        ? "Dos victorias por lado. La rivalidad está en su punto más fino."
        : `Serie empatada ${wins}–${losses}. El próximo cruce define el pulso.`;
    return {
      listMessage: `Van ${wins}–${losses}. El próximo cruce puede romper el empate.`,
      nextForPlayer: both,
      nextForRival: both,
    };
  }

  const leadBy = Math.abs(wins - losses);
  const playerLeads = wins > losses;

  // Dominancia clara: ventaja de 2+ o rival sin victorias.
  const playerDominates = playerLeads && (leadBy >= 2 || losses === 0);
  const rivalDominates = !playerLeads && (leadBy >= 2 || wins === 0);

  let listMessage: string;
  if (playerLeads) {
    listMessage =
      leadBy === 1
        ? `${playerName} lidera ${wins}–${losses}. ${rivalName} puede igualar la serie.`
        : `${playerName} lidera ${wins}–${losses}. ${rivalName} busca acortar la distancia.`;
    if (playerWinStreak >= 2) {
      listMessage = `${listMessage} Racha de ${playerWinStreak} para ${playerName}.`;
    }
  } else {
    listMessage =
      leadBy === 1
        ? `${rivalName} lidera ${losses}–${wins}. ${playerName} puede igualar la serie.`
        : `${rivalName} lidera ${losses}–${wins}. ${playerName} busca acortar la distancia.`;
    if (rivalWinStreak >= 2) {
      listMessage = `${listMessage} Racha de ${rivalWinStreak} para ${rivalName}.`;
    }
  }

  if (wins === 0 && losses >= 1) {
    listMessage =
      losses >= 2
        ? `${rivalName} lleva ${losses} ${losses === 1 ? "victoria" : "victorias"}. ${playerName} va por la primera.`
        : `${rivalName} lidera ${losses}–0. ${playerName} va por la primera.`;
  } else if (losses === 0 && wins >= 1) {
    listMessage =
      wins >= 2
        ? `${playerName} lleva ${wins} ${wins === 1 ? "victoria" : "victorias"}. ${rivalName} va por la primera.`
        : `${playerName} lidera ${wins}–0. ${rivalName} va por la primera.`;
  }

  let nextForPlayer: string;
  let nextForRival: string;

  if (playerDominates) {
    nextForPlayer = `Has dominado los encuentros contra ${rivalName}. Sigue así.`;
    nextForRival =
      wins === 0
        ? `Aún no tienes victoria ante ${playerName}. Cada cruce es una oportunidad.`
        : leadBy >= 3
          ? `La serie te exige carácter. Acorta distancia y cambia el relato.`
          : `Todavía estás en desventaja. Un buen partido empieza la remontada.`;
  } else if (rivalDominates) {
    nextForPlayer =
      wins === 0
        ? `Aún no tienes victoria ante ${rivalName}. Cada cruce es una oportunidad.`
        : leadBy >= 3
          ? `La serie te exige carácter. Acorta distancia y cambia el relato.`
          : `Todavía estás en desventaja. Un buen partido empieza la remontada.`;
    nextForRival = `Has dominado los encuentros contra ${playerName}. Sigue así.`;
  } else if (playerLeads) {
    // Ventaja corta (1)
    nextForPlayer = `Lideras por un cruce ante ${rivalName}. Cuida la ventaja.`;
    nextForRival = `Estás a una victoria de igualar ante ${playerName}. El momento es ahora.`;
  } else {
    nextForPlayer = `Estás a una victoria de igualar ante ${rivalName}. El momento es ahora.`;
    nextForRival = `Lideras por un cruce ante ${playerName}. Cuida la ventaja.`;
  }

  return { listMessage, nextForPlayer, nextForRival };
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
