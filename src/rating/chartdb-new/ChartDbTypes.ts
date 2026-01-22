import { Game } from "../../Game";
import type { OngekiDifficulty } from "../data-types";
import type { Song } from "../data/SongData";
import type { UniqueType } from "../utils";

export type ChartId = UniqueType<string, "chart">;

export type OngekiChartInfo = {
  internalLevel: number;
  maxPlatinum: number;
  noteCount: number;
  maxBells: number;
  isLunatic: boolean;
  isNew: boolean;
  chartId: ChartId;
  difficulty: OngekiDifficulty;
  // TODO: Not sure if this is a good place to put it, but I'm putting it here for now
  song: Song;
};

export type ChartInfo<G extends Game> = {
  [Game.ONGEKI]: OngekiChartInfo;
}[G];

export interface ChartDb<G extends Game> {
  getChart(chartId: ChartId): ChartInfo<G> | null;
}
