import type { Game } from "../Game";
import { makeChartId } from "../rating/chartdb-new/helpers";
import { OngekiDifficulty } from "../rating/ongeki/types";
import type { Difficulty } from "../rating/generics";
import type { UserScoreDatabase } from "../rating/scoredb/ScoreDbFileSchema";
import type { KamaiChart, KamaiScore } from "./kamai-types";

export type ConvertKamaiIdSchema<G extends Game> = [
  string, // tag
  Difficulty<G>[], // chart difficulties
  number, // kamai id
][];

const kamaiToOngekiDifficulty: Record<string, OngekiDifficulty> = {
  BASIC: OngekiDifficulty.BASIC,
  ADVANCED: OngekiDifficulty.ADVANCED,
  EXPERT: OngekiDifficulty.EXPERT,
  MASTER: OngekiDifficulty.MASTER,
  LUNATIC: OngekiDifficulty.LUNATIC,
};

export function processIdTable<G extends Game>(data: ConvertKamaiIdSchema<G>) {
  const songToTag = new Map<number, Map<Difficulty<G>, string>>();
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

export function processChartTable<G extends Game>(charts: KamaiChart<G>[]) {
  const chartsById = new Map<string, KamaiChart<G>>();
  for (const c of charts) {
    chartsById.set(c.chartID, c);
  }
  return chartsById;
}

export type IdTable<G extends Game> = ReturnType<typeof processIdTable<G>>;
export type ChartTable<G extends Game> = ReturnType<typeof processChartTable<G>>;

export function constructScoreFromKamai<G extends Game>(
  s: KamaiScore<G>,
  songToTag: IdTable<G>,
  chartsById: ChartTable<G>,
): UserScoreDatabase<G>["scores"][number] {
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
