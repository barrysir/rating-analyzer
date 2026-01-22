import type { Game } from "../../Game";
import type { ChartInfo } from "../generics";
import type { UniqueType } from "../utils";

export type ChartId = UniqueType<string, "chart">;

export interface ChartDb<G extends Game> {
  getChart(chartId: ChartId): ChartInfo<G> | null;
}
