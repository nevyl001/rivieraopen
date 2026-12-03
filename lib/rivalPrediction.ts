export type RivalPredictionSource = "h2h" | "elo" | "blended";

export interface RivalPrediction {
  /** true solo cuando no hay resultados decididos para estimar. */
  forming: boolean;
  /** 0–100 probabilidad de ganar el próximo cruce (si forming === false). */
  winProbabilityPercent?: number;
  /** 0–100 probabilidad de perder el próximo cruce. */
  lossProbabilityPercent?: number;
  source?: RivalPredictionSource;
  decisiveSample?: number;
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

/**
 * Probabilidad empírica desde resultados decididos (empates fuera del %).
 * Suavizado Laplace leve para muestras cortas: (W+1)/(W+L+2).
 */
export function h2hWinProbability(wins: number, losses: number): number | null {
  const decided = wins + losses;
  if (decided <= 0) return null;
  return (wins + 1) / (decided + 2);
}

/**
 * Estimación discreta del próximo cruce.
 * Prioriza el cara a cara; si hay ratings, combina con Elo 0.4.
 * Nunca inventa 50 % sin resultados decididos.
 */
export function decidePrediction(params: {
  wins: number;
  losses: number;
  draws: number;
  timesFaced: number;
  ratingA: number | null | undefined;
  ratingB: number | null | undefined;
}): RivalPrediction {
  const { wins, losses, draws, timesFaced, ratingA, ratingB } = params;
  const decided = wins + losses;
  const h2h = h2hWinProbability(wins, losses);

  const hasRatings =
    ratingA != null &&
    ratingB != null &&
    Number.isFinite(ratingA) &&
    Number.isFinite(ratingB);
  const elo = hasRatings ? expectWinProbability(ratingA, ratingB) : NaN;
  const hasElo = Number.isFinite(elo);

  if (h2h == null && !hasElo) {
    return {
      forming: true,
      explanationKey:
        draws > 0
          ? "profile.rivals.predictionDrawsOnly"
          : "profile.rivals.predictionForming",
      headlineKey: "profile.rivals.predictionTitle",
    };
  }

  let probability: number;
  let source: RivalPredictionSource;

  if (h2h != null && hasElo && timesFaced >= 3) {
    // Más peso al cara a cara cuando ya hay historia.
    const h2hWeight = Math.min(0.75, 0.45 + decided * 0.05);
    probability = h2hWeight * h2h + (1 - h2hWeight) * elo;
    source = "blended";
  } else if (h2h != null) {
    probability = h2h;
    source = "h2h";
  } else {
    probability = elo;
    source = "elo";
  }

  const winProbabilityPercent = Math.max(
    1,
    Math.min(99, Math.round(probability * 100))
  );
  const lossProbabilityPercent = 100 - winProbabilityPercent;

  let headlineKey = "profile.rivals.predictionEven";
  if (winProbabilityPercent >= 58) {
    headlineKey = "profile.rivals.predictionFavored";
  } else if (winProbabilityPercent <= 42) {
    headlineKey = "profile.rivals.predictionUnderdog";
  }

  let explanationKey = "profile.rivals.predictionFromH2H";
  if (source === "blended") {
    explanationKey = "profile.rivals.predictionBlended";
  } else if (source === "elo") {
    explanationKey = "profile.rivals.predictionFromElo";
  } else if (decided === 1) {
    explanationKey = "profile.rivals.predictionFromH2HOne";
  }

  return {
    forming: false,
    winProbabilityPercent,
    lossProbabilityPercent,
    source,
    decisiveSample: decided,
    explanationKey,
    headlineKey,
  };
}
