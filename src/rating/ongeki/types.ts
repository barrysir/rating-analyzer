import type { BellLamp, ClearLamp, GradeLamp } from "../data-types";

export const OngekiDifficulty = {
  BASIC: "BASIC",
  ADVANCED: "ADVANCED",
  EXPERT: "EXPERT",
  MASTER: "MASTER",
  LUNATIC: "LUNATIC",
} as const;
export type OngekiDifficulty = (typeof OngekiDifficulty)[keyof typeof OngekiDifficulty];

export type OngekiChart = {
  level: number;
  maxPlatinumScore: number;
  bells: number;
};

export type OngekiJudgements = { cbreak: number; break: number; hit: number; miss: number };
export type OngekiLamps = { bell: BellLamp; clear: ClearLamp; grade: GradeLamp };
