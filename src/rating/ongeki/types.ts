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
