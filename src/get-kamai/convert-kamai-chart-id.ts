import type { ChartId } from "../rating/chartdb/ChartDb";
import { OngekiDifficulty } from "../rating/ongeki/types";
import type { UserScoreDatabase } from "../UserScoreDatabase";
import type { KamaiChart, KamaiScore } from "./kamai-types";

export type ConvertKamaiIdSchema = [
  string, // tag
  OngekiDifficulty[], // chart difficulties
  number, // kamai id
][];

const kamaiToOngekiDifficulty: Record<string, OngekiDifficulty> = {
  BASIC: OngekiDifficulty.BASIC,
  ADVANCED: OngekiDifficulty.ADVANCED,
  EXPERT: OngekiDifficulty.EXPERT,
  MASTER: OngekiDifficulty.MASTER,
  LUNATIC: OngekiDifficulty.LUNATIC,
};

export function processIdTable(data: ConvertKamaiIdSchema) {
  const songToTag = new Map();
  for (const entry of data) {
    const [tag, diffs, kamaiId] = entry;

    if (!songToTag.has(kamaiId)) {
      songToTag.set(kamaiId, new Map());
    }
    const chartTags = songToTag.get(kamaiId)!;

    for (const d of diffs) {
      if (chartTags.has(d)) {
        console.warn(`Duplicate entry for difficulty ${d} at song ${tag}`);
      }
      chartTags.set(d, tag);
    }
  }
  return songToTag;
}

export function processChartTable(charts: KamaiChart[]) {
  const chartsById = new Map<string, KamaiChart>();
  for (const c of charts) {
    chartsById.set(c.chartID, c);
  }
  return chartsById;
}

export type IdTable = ReturnType<typeof processIdTable>;
export type ChartTable = ReturnType<typeof processChartTable>;

export function constructScoreFromKamai(
  s: KamaiScore,
  songToTag: IdTable,
  chartsById: ChartTable,
): UserScoreDatabase["scores"][number] {
  const chart = chartsById.get(s.chartID);
  if (chart === undefined) {
    throw new Error(`Score has chart id ${s.chartID} which was not found in the chart information`);
  }

  const difficulty = kamaiToOngekiDifficulty[chart.difficulty];
  if (difficulty === undefined) {
    throw new Error(`Unknown kamai difficulty ${chart.difficulty}`);
  }

  const tag = songToTag.get(chart.songID)?.get(difficulty);
  if (tag === undefined) {
    throw new Error();
  }

  const chartId = makeChartId(tag, difficulty);

  return {
    chartId,
    kamai: s,
  };
}

// TODO: Temporary place for these functions, find a good location later
export function makeChartId(tag: string, difficulty: OngekiDifficulty): ChartId {
  return `${tag} ${difficulty}` as ChartId;
}

export function parseChartId(chartId: ChartId) {
  const index = chartId.lastIndexOf(" ");
  if (index === -1) {
    throw new Error(`Could not parse chartId ${chartId}`);
  }
  const tag = chartId.substring(0, index);
  const difficulty = chartId.substring(index + 1) as OngekiDifficulty;
  return { tag, difficulty };
}
