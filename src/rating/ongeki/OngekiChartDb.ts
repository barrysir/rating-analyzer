import type { Game } from "../../Game";
import type { Song } from "../generics";
import type { Chart } from "../generics";
import type { ChartId } from "../chartdb-new/ChartDbTypes";
import type { ChartInfo } from "../generics";
import { BaseChartDb } from "../chartdb-new/BaseChartDb";
import { OngekiDifficulty } from "../data-types";
import type { Difficulty } from "../generics";

type G = Game.ONGEKI;

export type OngekiChartInfo = {
  internalLevel: number;
  maxPlatinum: number;
  noteCount: number;
  maxBells: number;
  isLunatic: boolean;
  isNew: boolean;
  chartId: ChartId;
  difficulty: OngekiDifficulty;
  song: Song<G>;
};

export class OngekiChartDb extends BaseChartDb<G> {
  getChartInfo({
    song,
    chart,
    diff,
    chartid,
  }: {
    song: Song<G>;
    chart: Chart<G>;
    diff: Difficulty<G>;
    chartid: ChartId;
  }): ChartInfo<G> {
    return {
      internalLevel: chart.level,
      maxPlatinum: chart.maxPlatinumScore,
      noteCount: Math.floor(chart.maxPlatinumScore / 2),
      maxBells: chart.bells,
      isLunatic: diff === OngekiDifficulty.LUNATIC,
      isNew: song.date_added >= this.currentVersion.start,
      chartId: chartid,
      difficulty: diff,
      song: song,
    };
  }
}
