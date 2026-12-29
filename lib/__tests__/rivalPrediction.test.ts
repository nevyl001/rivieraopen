import {
  decidePrediction,
  expectWinProbability,
  h2hWinProbability,
} from "@/lib/rivalPrediction";

describe("expectWinProbability", () => {
  it("returns 0.5 when ratings are equal", () => {
    expect(expectWinProbability(3.0, 3.0)).toBeCloseTo(0.5, 5);
  });

  it("favors the higher-rated player", () => {
    expect(expectWinProbability(3.5, 3.0)).toBeGreaterThan(0.5);
    expect(expectWinProbability(3.0, 3.5)).toBeLessThan(0.5);
  });

  it("matches aplicar_rating_partido exponent scale 0.4", () => {
    const ea = expectWinProbability(3.2, 3.0);
    const manual = 1 / (1 + Math.pow(10, (3.0 - 3.2) / 0.4));
    expect(ea).toBeCloseTo(manual, 10);
  });
});

describe("h2hWinProbability", () => {
  it("returns null without decisive results", () => {
    expect(h2hWinProbability(0, 0)).toBeNull();
  });

  it("applies light Laplace smoothing", () => {
    expect(h2hWinProbability(5, 1)).toBeCloseTo(6 / 8, 5);
    expect(h2hWinProbability(1, 0)).toBeCloseTo(2 / 3, 5);
  });
});

describe("decidePrediction", () => {
  it("waits for three real meetings before publishing even one decisive result", () => {
    const result = decidePrediction({
      wins: 1,
      losses: 0,
      draws: 0,
      timesFaced: 1,
      ratingA: null,
      ratingB: null,
    });
    expect(result.forming).toBe(true);
    expect(result.winProbabilityPercent).toBeUndefined();
  });

  it("calculates H2H after one win and two draws", () => {
    const result = decidePrediction({ wins:1,losses:0,draws:2,timesFaced:3,ratingA:null,ratingB:null });
    expect(result.forming).toBe(false);
    expect(result.winProbabilityPercent).toBe(67);
    expect(result.lossProbabilityPercent).toBe(33);
    expect(result.source).toBe("h2h");
  });

  it("does not invent 50% when only draws exist", () => {
    const result = decidePrediction({
      wins: 0,
      losses: 0,
      draws: 2,
      timesFaced: 2,
      ratingA: null,
      ratingB: null,
    });
    expect(result.forming).toBe(true);
    expect(result.winProbabilityPercent).toBeUndefined();
    expect(result.explanationKey).toBe("profile.rivals.predictionDrawsOnly");
  });

  it("uses H2H when ratings are missing but decisive results exist", () => {
    const result = decidePrediction({
      wins: 3,
      losses: 1,
      draws: 0,
      timesFaced: 4,
      ratingA: null,
      ratingB: 3.1,
    });
    expect(result.forming).toBe(false);
    expect(result.source).toBe("h2h");
    expect(result.winProbabilityPercent).toBeGreaterThan(50);
  });

  it("blends H2H and Elo when both are available", () => {
    const result = decidePrediction({
      wins: 3,
      losses: 2,
      draws: 0,
      timesFaced: 5,
      ratingA: 3.4,
      ratingB: 3.0,
    });
    expect(result.forming).toBe(false);
    expect(result.source).toBe("blended");
    expect(result.winProbabilityPercent).toBeGreaterThan(50);
    expect(
      (result.winProbabilityPercent ?? 0) + (result.lossProbabilityPercent ?? 0)
    ).toBe(100);
  });

  it("favors the dominant H2H side without empty forming copy", () => {
    const result = decidePrediction({
      wins: 5,
      losses: 1,
      draws: 2,
      timesFaced: 8,
      ratingA: null,
      ratingB: null,
    });
    expect(result.forming).toBe(false);
    expect(result.winProbabilityPercent).toBeGreaterThanOrEqual(70);
    expect(result.lossProbabilityPercent).toBeLessThanOrEqual(30);
  });
});

import { attachRivalPrediction } from "@/lib/playerRivalConsolidation";

it("keeps excluded matches out of the forecast without rewriting the record", () => {
  const sample = { id:"a",date:null,eventName:"Liga",eventType:"liga",score:"6-4",won:true };
  const rival = {id:"r",nombre:"R",foto:"",points:0,rank:0,wins:8,losses:0,draws:0,hasFaced:true,lastMatchDate:null,
    matches:[sample,sample,{...sample,id:"b"},{...sample,id:"c",isWalkover:true},
    {...sample,id:"d",round:"Cancelado"},{...sample,id:"e",score:"W/O"},
    {...sample,id:"f",round:"Administrativo"},{...sample,id:"g",score:"0-0"}]};
  expect(attachRivalPrediction(rival,3).forming).toBe(true);
  rival.matches.push({...sample,id:"h"});
  expect(attachRivalPrediction(rival,3).decisiveSample).toBe(3);
  expect(rival.wins).toBe(8);
});
