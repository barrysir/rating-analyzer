import type { ChartId, ChartInfo } from "../chartdb/ChartDb";
import type { HistoricalChartDb } from "../chartdb/HistoricalChartDb";
import { BellLamp, ClearLamp, GradeLamp } from "./types";
import { indexRegion, getRegion, mapEmplace, objectIsEmpty, pointsToGradeLamp } from "../utils";
import type { OngekiJudgements, OngekiLamps } from "./types";
import { OngekiChartDb } from "./OngekiChartDb";

const bellLampComparison: Record<BellLamp, number> = {
  [BellLamp.NONE]: 0,
  [BellLamp.FB]: 1,
};

const clearLampComparison: Record<ClearLamp, number> = {
  [ClearLamp.NONE]: 0,
  [ClearLamp.FC]: 1,
  [ClearLamp.AB]: 2,
  [ClearLamp.ACB]: 3,
};

const gradeLampComparison: Record<GradeLamp, number> = {
  [GradeLamp.NONE]: 0,
  [GradeLamp.S]: 1,
  [GradeLamp.SS]: 2,
  [GradeLamp.SSS]: 3,
  [GradeLamp.SSS_PLUS]: 4,
};

function calculateOngekiLamps(
  score: {
    points: number;
    bells: number;
    judgements: OngekiJudgements;
  },
  chart: ChartInfo,
): OngekiLamps {
  // compute lamps from bell / judgement counts
  const judges = score.judgements;
  let clear: ClearLamp = ClearLamp.NONE;
  // make sure that the song was played to completion / all notes in the song received a judgement
  if (judges.cbreak + judges.break + judges.hit + judges.miss === chart.noteCount) {
    // normal FC / AB / AB+ detection
    if (judges.miss === 0) {
      clear = ClearLamp.FC;
      if (judges.hit === 0) {
        clear = ClearLamp.AB;
        if (judges.break === 0) {
          clear = ClearLamp.ACB;
        }
      }
    }
  }

  return {
    bell: score.bells === chart.maxBells ? BellLamp.FB : BellLamp.NONE,
    clear: clear,
    grade: pointsToGradeLamp(score.points),
  };
}

function updateOngekiLamps(
  existing: OngekiLamps | undefined,
  incoming: OngekiLamps,
): { lamps: OngekiLamps; changed: Partial<OngekiLamps> } {
  if (existing === undefined) {
    existing = {
      bell: BellLamp.NONE,
      clear: ClearLamp.NONE,
      grade: GradeLamp.NONE,
    };
  }

  // update lamps - don't overwrite lamps with a lower tier one
  const changes = {} as Partial<OngekiLamps>;
  if (bellLampComparison[incoming.bell] > bellLampComparison[existing.bell]) {
    changes.bell = incoming.bell;
  }
  if (clearLampComparison[incoming.clear] > clearLampComparison[existing.clear]) {
    changes.clear = incoming.clear;
  }
  if (gradeLampComparison[incoming.grade] > gradeLampComparison[existing.grade]) {
    changes.grade = incoming.grade;
  }
  return {
    lamps: objectIsEmpty(changes) ? existing : Object.assign(structuredClone(existing), changes),
    changed: changes,
  };
}

export class OngekiPersonalBests<
  Score extends {
    points: number;
    chart: ChartId;
    id: number;
    bells: number;
    judgements: OngekiJudgements;
  },
> {
  // sorted ascending by score index
  plays: Map<ChartId, number[]>;
  pbs: Map<ChartId, number[]>;
  lamps: Map<ChartId, { index: number; changed: Partial<OngekiLamps>; lamps: OngekiLamps }[]>;
  readonly scores: Score[];

  currentIndex: number;
  howManyTimesHasThisChartBeenPlayed: number[];

  db: OngekiChartDb;

  constructor(scores: Score[], db: OngekiChartDb) {
    this.db = db;

    this.plays = new Map();
    this.pbs = new Map();
    this.lamps = new Map();
    this.scores = scores;
    this.howManyTimesHasThisChartBeenPlayed = [];

    // first, group each score by chart id
    this.currentIndex = 0;

    const currentLamps: Map<ChartId, OngekiLamps> = new Map();
    for (const [index, score] of scores.entries()) {
      const chartid = score.chart;

      // add play counts
      const plays = mapEmplace(this.plays, chartid, []);
      plays.push(index);
      this.howManyTimesHasThisChartBeenPlayed.push(plays.length - 1);

      // add pb
      const currpbindex = this.pbs.get(chartid)?.at(-1);
      if (currpbindex === undefined) {
        this.pbs.set(chartid, [index]);
      } else {
        const pb = this.scores[currpbindex]!;
        if (pb.points < score.points) {
          this.pbs.get(chartid)?.push(index);
        }
      }

      // add lamps
      const chart = this.db.getChart(chartid);
      if (chart === null) {
        throw new Error(`chart id ${chartid} not found`);
      }
      const scoreLamps = calculateOngekiLamps(score, chart);
      const { lamps: newLamps, changed } = updateOngekiLamps(currentLamps.get(chartid), scoreLamps);

      if (currentLamps.get(chartid) === undefined || !objectIsEmpty(changed)) {
        mapEmplace(this.lamps, chartid, []).push({ index, changed, lamps: newLamps });
      }
      currentLamps.set(chartid, newLamps);
    }
  }

  /**
   * Get the personal best score and lamps for a given chart.
   * If the song hasn't been played yet, return null.
   */
  getBest(chartid: ChartId): { score: Score; lamps: OngekiLamps } | null {
    // if this chart has no plays, return null
    const scoreIndexes = this.pbs.get(chartid);
    if (scoreIndexes === undefined) {
      return null;
    }

    // if this chart doesn't have a score at this point in time, return null
    const scoreIndex = getRegion(scoreIndexes, this.currentIndex, (a) => a);
    if (scoreIndex == null) {
      return null;
    }

    // return the scores and lamps at this point in time
    const allLamps = this.lamps.get(chartid)!;
    if (allLamps === undefined) {
      console.log(chartid, scoreIndexes);
    }
    const currLamps = getRegion(allLamps, this.currentIndex, (v) => v.index)!.lamps;

    return {
      score: this.scores[scoreIndex]!,
      lamps: currLamps,
    };
  }

  getAllScores(chartid: ChartId) {
    const scoreIndexes = this.pbs.get(chartid);
    if (scoreIndexes === undefined) {
      return null;
    }

    const mostRecentScoreIndex = indexRegion(scoreIndexes, this.currentIndex, (a) => a);
    if (mostRecentScoreIndex == null) {
      return null;
    }

    const allLamps = this.lamps.get(chartid)!;
    const mostRecentLampIndex = indexRegion(allLamps, this.currentIndex, (v) => v.index)!;

    return {
      scores: scoreIndexes.slice(0, mostRecentScoreIndex + 1).map((i) => this.scores[i]!),
      lamps: allLamps.slice(0, mostRecentLampIndex + 1),
    };
  }

  // Get all scores for this chart, sorted descending by points
  // getBests(chartid: ChartId): Score[] {
  //     let scoreIndexes = this.bests.get(chartid);
  //     if (scoreIndexes === undefined) {
  //         return [];
  //     }
  //     return scoreIndexes.filter(i => i < this.currentIndex).map(i => this.scores[i]![0]);
  // }

  goto(index: number) {
    this.currentIndex = index;
  }
}
