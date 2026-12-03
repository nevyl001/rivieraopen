export interface RivalPrediction {
  /** true cuando no hay muestra suficiente o ratings no disponibles */
  forming: boolean;
  /** 0–100, solo si forming === false */
  winProbabilityPercent?: number;
  /** clave i18n corta para la explicación */
  explanationKey: string;
  /** clave i18n del titular del bloque */
  headlineKey?: string;
}

/** Misma expectativa que aplicar_rating_partido (escala 0.4). */
export function expectWinProbability(ratingA: number, ratingB: number): number {
  if (!Number.isFinite(ratingA) || !Number.isFinite(ratingB)) return NaN;
  const exponent = (ratingB - ratingA) / 0.4;
  return 1 / (1 + Math.pow(10, exponent));
}

export function decidePrediction(params: {
  wins: number;
  losses: number;
  draws: number;
  timesFaced: number;
  ratingA: number | null | undefined;
  ratingB: number | null | undefined;
}): RivalPrediction {
  const { wins, losses, draws, timesFaced, ratingA, ratingB } = params;

  // Tres cruces no bastan para publicar %: hace falta muestra H2H más amplia
  // y ratings; si no, solo frase/balance (nunca 50 % inventado).
  if (
    timesFaced < 5 ||
    ratingA == null ||
    ratingB == null ||
    !Number.isFinite(ratingA) ||
    !Number.isFinite(ratingB)
  ) {
    return {
      forming: true,
      explanationKey: "profile.rivals.predictionForming",
      headlineKey: "profile.rivals.predictionFormingTitle",
    };
  }

  const expected = expectWinProbability(ratingA, ratingB);
  if (!Number.isFinite(expected)) {
    return {
      forming: true,
      explanationKey: "profile.rivals.predictionForming",
      headlineKey: "profile.rivals.predictionFormingTitle",
    };
  }

  const winProbabilityPercent = Math.round(expected * 100);
  const h2hGames = wins + losses + draws;
  const actualWinRate = h2hGames > 0 ? wins / h2hGames : 0.5;

  let headlineKey = "profile.rivals.predictionEven";
  if (winProbabilityPercent >= 58) headlineKey = "profile.rivals.predictionFavored";
  else if (winProbabilityPercent <= 42) headlineKey = "profile.rivals.predictionUnderdog";

  const outperforms = actualWinRate > expected + 0.12;
  const underperforms = actualWinRate < expected - 0.12;
  const explanationKey = outperforms
    ? "profile.rivals.predictionOutperform"
    : underperforms
      ? "profile.rivals.predictionUnderperform"
      : "profile.rivals.predictionAligned";

  return {
    forming: false,
    winProbabilityPercent,
    explanationKey,
    headlineKey,
  };
}