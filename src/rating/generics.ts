import { Game } from "../Game";
import type { ParsedChartDbFileSchema } from "./chartdb-new/ChartDbFileSchema";
import type { OngekiChartInfo } from "./ongeki/OngekiChartDb";
import type { OngekiChart, OngekiDifficulty } from "./ongeki/types";

export type Difficulty<G extends Game> = {
  [Game.ONGEKI]: OngekiDifficulty;
}[G];
export type ChartInfo<G extends Game> = {
  [Game.ONGEKI]: OngekiChartInfo;
}[G];
export type Chart<G extends Game> = {
  [Game.ONGEKI]: OngekiChart;
}[G];
export type Song<G extends Game> = ParsedChartDbFileSchema<G>["songs"][number];
