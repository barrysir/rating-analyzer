import type { Game } from "../../Game";
import type { Chart, Song } from "../chartdb-new/ChartDbFileSchema";
import type { ChartId, ChartInfo } from "../chartdb-new/ChartDbTypes";
import { BaseChartDb } from "../chartdb-new/RealChartDb";
import { type Difficulty, OngekiDifficulty } from "../data-types";

type G = Game.ONGEKI;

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
