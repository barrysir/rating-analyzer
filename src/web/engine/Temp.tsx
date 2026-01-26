import type { UserScoreDatabase } from "../../UserScoreDatabase";
import { OngekiCalculator } from "../../rating/ongeki/OngekiCalculator";
import { HistoricalChartDb } from "../../rating/chartdb/HistoricalChartDb";
import type { SongData } from "../../rating/data/SongData";
import { type OngekiDifficulty } from "../../rating/ongeki/types";
import { BellLamp, ClearLamp } from "../../rating/ongeki/types";
import { VersionChangeHistory } from "../../rating/VersionChangeHistory";
import { OngekiPersonalBests } from "../../rating/ongeki/OngekiPersonalBests";
import { ImprovementTracker } from "../ImprovementTracker";
import { OngekiRefreshCalculator } from "../../rating/ongeki/OngekiRefreshCalculator";
import { ImprovementRefreshTracker } from "../ImprovementRefreshTracker";
import type {
  ChartDataType,
  ExtendedScore,
  HistoryStore,
  VersionImproveRenderData,
  VersionInformation,
} from "../stores/historyStore";
import { Mode } from "../types";
import type { ChartId } from "../../rating/chartdb/ChartDb";
import { addWarning } from "../stores/warningStore";
import type { KamaiScore } from "../../get-kamai/kamai-types";

function calculateMaxOngekiRating(db: HistoricalChartDb) {
  // Returns a calculator
  const ongeki = new OngekiCalculator(db);

  // For now, doing it "inefficiently" which is adding a score for each chart,
  // I can make it more efficient by iterating every chart, sorting by level,
  // and only adding the hardest best 30 + new 15
  const maximumLevelChart = {
    key: null as null | ChartId,
    level: 0,
  };
  for (const song of Object.values(db.songs)) {
    for (const [diff, chart] of Object.entries(song.charts)) {
      const chartid = db.findChartId({ tag: song.tag, difficulty: diff as OngekiDifficulty })!;
      ongeki.addScore({ points: 1010000 }, chartid);
      if (maximumLevelChart.level < chart.level) {
        maximumLevelChart.key = chartid;
        maximumLevelChart.level = chart.level;
      }
    }
  }

  if (maximumLevelChart.key === null) {
    throw new Error("Error calculating max rating -- maximum level chart is still null");
  }
  for (let i = 0; i < 10; i++) {
    ongeki.addScore({ points: 1010000 }, maximumLevelChart.key);
  }
  return ongeki;
}

function calculateMaxRefreshRating(db: HistoricalChartDb) {
  const ongeki = new OngekiRefreshCalculator(db);
  for (const song of Object.values(db.songs)) {
    for (const [diff, chart] of Object.entries(song.charts)) {
      const chartid = db.findChartId({ tag: song.tag, difficulty: diff as OngekiDifficulty })!;
      ongeki.addScore(
        {
          points: 1010000,
          platinum: chart.maxPlatinumScore,
          lamps: { bell: BellLamp.FB, clear: ClearLamp.ACB },
        },
        chartid,
      );
    }
  }
  return ongeki;
}

class StuffForOngeki {
  makeScores(scores: UserScoreDatabase["scores"]) {
    return scores.map((score, i) => {
      const temp = {
        points: score.kamai.scoreData.score,
        bells: score.kamai.scoreData.optional.bellCount,
        judgements: score.kamai.scoreData.judgements,
        extra: { id: i, timestamp: score.kamai.timeAchieved },
      };
      return [temp, score.chartId] as [typeof temp, ChartId];
    });
  }

  makeCalculator(db: HistoricalChartDb) {
    return OngekiCalculator.create<{ id: number; timestamp: number }>()(db);
  }

  calculateMaxRating(db: HistoricalChartDb) {
    return calculateMaxOngekiRating(db);
  }

  makeImprovementTracker<Calc extends OngekiCalculator<unknown>>(calc: Calc) {
    return new ImprovementTracker(calc);
  }

  makeExtendedScore(
    score: UserScoreDatabase["scores"][number],
    _calcOutput: any,
    attemptNumber: number,
  ): ExtendedScore<Mode.ONGEKI> {
    const calcOutput = _calcOutput as NonNullable<
      ReturnType<HistoryStore<Mode.ONGEKI>["history"]["getCalcOutput"]>
    >;
    const judges = score.kamai.scoreData.judgements;
    return {
      chartId: score.chartId,
      attemptNumber: attemptNumber,
      points: score.kamai.scoreData.score,
      timeAchieved: score.kamai.timeAchieved,
      kamai: score.kamai,
      rating: calcOutput.rating,
      algo: calcOutput.algo,
      judgements: {
        ...judges,
        damage: score.kamai.scoreData.optional.damage,
        bells: score.kamai.scoreData.optional.bellCount,
      },
      totalJudgements: judges.cbreak + judges.break + judges.hit + judges.miss,
    };
  }

  makeChartData(): ChartDataType<Mode.ONGEKI> {
    return {
      timestamps: [] as number[],
      version: [] as number[],
      plots: {
        naiveRating: { name: "Naive Rating", data: [] as number[] },
        overallRating: { name: "Overall Rating", data: [] as number[] },
        maxRating: { name: "Max Rating", data: [] as number[] },
      },
    };
  }

  addToChartData(
    chartData: ChartDataType<Mode.ONGEKI>,
    history: HistoryStore<Mode.ONGEKI>["history"],
    maxRatings: number[],
  ) {
    chartData.timestamps.push(history.currentTimestamp);
    chartData.plots.overallRating.data.push(history.calc.overallRating);
    chartData.plots.naiveRating.data.push(history.calc.overallNaiveRating);
    chartData.version.push(history.whichCalc);
    chartData.plots.maxRating.data.push(maxRatings[history.whichCalc]!);
  }
}

class StuffForRefresh {
  makeScores(scores: UserScoreDatabase["scores"]) {
    return scores.map((score, i) => {
      const temp = {
        points: score.kamai.scoreData.score,
        platinum: score.kamai.scoreData.platinumScore,
        bells: score.kamai.scoreData.optional.bellCount,
        judgements: score.kamai.scoreData.judgements,
        extra: { id: i, timestamp: score.kamai.timeAchieved },
      };
      return [temp, score.chartId] as [typeof temp, ChartId];
    });
  }

  makeCalculator(db: HistoricalChartDb) {
    return OngekiRefreshCalculator.create<{ id: number; timestamp: number }>()(db);
  }

  calculateMaxRating(db: HistoricalChartDb) {
    return calculateMaxRefreshRating(db);
  }

  makeImprovementTracker<Calc extends OngekiRefreshCalculator<unknown>>(calc: Calc) {
    return new ImprovementRefreshTracker(calc);
  }

  makeExtendedScore(
    score: UserScoreDatabase["scores"][number],
    _calcOutput: any,
    attemptNumber: number,
  ): ExtendedScore<Mode.REFRESH> {
    const calcOutput = _calcOutput as NonNullable<
      ReturnType<HistoryStore<Mode.REFRESH>["history"]["getCalcOutput"]>
    >;
    const judges = score.kamai.scoreData.judgements;
    return {
      chartId: score.chartId,
      points: score.kamai.scoreData.score,
      attemptNumber: attemptNumber,
      timeAchieved: score.kamai.timeAchieved,
      kamai: score.kamai,
      rating: calcOutput.rating,
      techAlgo: calcOutput.algo,
      platAlgo: calcOutput.platAlgo,
      platRating: calcOutput.platRating,
      platScore: score.kamai.scoreData.platinumScore,
      judgements: {
        ...judges,
        damage: score.kamai.scoreData.optional.damage,
        bells: score.kamai.scoreData.optional.bellCount,
      },
      totalJudgements: judges.cbreak + judges.break + judges.hit + judges.miss,
    };
  }

  makeChartData(): ChartDataType<Mode.REFRESH> {
    return {
      timestamps: [] as number[],
      version: [] as number[],
      plots: {
        naiveRating: { name: "Naive Rating", data: [] as number[] },
        overallRating: { name: "Overall Rating", data: [] as number[] },
        maxRating: { name: "Max Rating", data: [] as number[] },
      },
    };
  }

  addToChartData(
    chartData: ChartDataType<Mode.REFRESH>,
    history: HistoryStore<Mode.REFRESH>["history"],
    maxRatings: number[],
  ) {
    chartData.timestamps.push(history.currentTimestamp);
    chartData.plots.overallRating.data.push(history.calc.overallRating);
    chartData.plots.naiveRating.data.push(history.calc.overallNaiveRating);
    chartData.version.push(history.whichCalc);
    chartData.plots.maxRating.data.push(maxRatings[history.whichCalc]!);
  }
}

type ScoresOf<T> = T extends { makeScores: (...args: unknown[]) => infer U } ? U : never;

type CalculatorOf<T> = T extends { makeCalculator: (...args: unknown[]) => infer V } ? V : never;

function makeHistoryTempFunction<
  T extends {
    makeScores: (scores: unknown[]) => unknown;
    makeCalculator: (db: HistoricalChartDb) => unknown;
  },
>(
  versionChanges: { db: HistoricalChartDb; timestamp: number }[],
  scores: { chartId: ChartId; kamai: KamaiScore }[],
  getRefresh: T,
) {
  const scoresArray: ScoresOf<T> = getRefresh.makeScores(scores);

  const history = new VersionChangeHistory(
    versionChanges.map((entry) => ({
      calculator: getRefresh.makeCalculator(entry.db) as CalculatorOf<T>,
      timestamp: entry.timestamp,
    })),
    scoresArray,
    (s) => s.extra.timestamp,
  );

  return { scoresArray, history };
}

type StuffForType<M extends Mode> = M extends Mode.ONGEKI
  ? StuffForOngeki
  : M extends Mode.REFRESH
  ? StuffForRefresh
  : never;

export type HistoryType<M extends Mode> = ReturnType<
  typeof makeHistoryTempFunction<StuffForType<M>>
>["history"];

export function createHistory<M extends Mode>(
  scoredb: UserScoreDatabase,
  songData: SongData,
  mode: M,
  versions: VersionInformation[],
  options: { decimalPlaces: number } = { decimalPlaces: 2 },
) {
  const getRefresh = (() => {
    switch (mode) {
      case Mode.ONGEKI:
        return new StuffForOngeki();
      case Mode.REFRESH:
        return new StuffForRefresh();
    }
  })();

  const versionChanges = versions.map((v) => ({
    db: new HistoricalChartDb(songData, { version: v.version }),
    timestamp: v.timestamp,
  }));

  let scores = scoredb.scores;
  // TODO: move sorting into scoredb code; make sure scores are always sorted ascending by timestamp
  scores.sort((a, b) => a.kamai.timeAchieved - b.kamai.timeAchieved);

  // Check for scores that don't exist in their given calculator; ignore them
  //  e.g. a bright memory act 3 score shows up when the current version is act 2 (this can happen when playing on data)
  //  - completely ignore the score
  //  - move the score to the very beginning of act 3 (but this breaks chronological ordering)
  let nextVersionIndex = 1;
  let nextVersion = versionChanges[nextVersionIndex];
  const scoresToSkip = new Map<number, number>();
  for (const [i, score] of scores.entries()) {
    const timestamp = score.kamai.timeAchieved;
    while (true) {
      if (nextVersion !== undefined && timestamp >= nextVersion!.timestamp) {
        nextVersionIndex++;
        nextVersion = versionChanges[nextVersionIndex];
      } else {
        break;
      }
    }

    const currVersion = versionChanges[nextVersionIndex - 1]!;
    const db = currVersion.db;
    const chart = db.getChart(score.chartId);
    if (chart === null) {
      scoresToSkip.set(i, nextVersionIndex - 1);
    }
  }

  if (scoresToSkip.size > 0) {
    const messageHeader = `Some scores were found for songs that did not exist at the time of playing. These scores were ignored.`;
    const messageBody = scoresToSkip
      .entries()
      .map(([i, versionIndex]) => {
        const score = scores[i]!;
        const versionName = versions[versionIndex]!.name;
        return `${i} (${versionName}): ${score.chartId} at ${new Date(score.kamai.timeAchieved)}`;
      })
      .toArray()
      .join("\n");
    const span = document.createElement("span");
    span.innerText = `${messageHeader}\n${messageBody}`;
    addWarning(span);
    scores = scores.filter((value, i) => !scoresToSkip.has(i));
  }

  const { scoresArray, history } = makeHistoryTempFunction(versionChanges, scores, getRefresh);

  const versionPointIds = history.versionPointIds;
  if (versionPointIds.length !== versions.length - 1) {
    console.warn(versionPointIds);
    console.warn(versions);
    throw new Error(
      "history.versionPointIds mismatched from versions (versionPointIds.length + 1 = versions.length)",
    );
  }
  versions[0]!.pointId = 0;
  versionPointIds.forEach((value, index) => {
    versions[index + 1]!.pointId = value;
  });

  // TODO: properly implement the db argument here...
  const bests = new OngekiPersonalBests(scoresArray, versionChanges.at(-1)?.db);

  const chartData: ChartDataType<M> = getRefresh.makeChartData();

  const maxRatings = versionChanges.map((x, i) => {
    return getRefresh.calculateMaxRating(x.db).overallRating;
  });

  const extendedScores = [];

  const allImproves: VersionImproveRenderData<M>[] = [];

  let tracker = getRefresh.makeImprovementTracker(history.calc);
  let currWhichCalc = history.whichCalc;
  let verImproves: VersionImproveRenderData<M> = {
    versionId: history.whichCalc,
    improves: [],
  };
  allImproves.push(verImproves);

  for (let i = 0; i < history.length; i++) {
    if (history.whichCalc !== currWhichCalc) {
      verImproves = { versionId: history.whichCalc, improves: [] };
      allImproves.push(verImproves);
      tracker = getRefresh.makeImprovementTracker(history.calc);
      currWhichCalc = history.whichCalc;
    } else {
      const improve = tracker.refresh(history.calc);
      verImproves.improves.push({
        pointId: i,
        scoreId: history.whichScore,
        data: improve,
      });
    }

    getRefresh.addToChartData(chartData, history, maxRatings);
    if (
      chartData.timestamps.length >= 2 &&
      chartData.timestamps.at(-1) < chartData.timestamps.at(-2)
    ) {
      console.log(history.versionChangeTimestamps);
      throw new Error(`timestamp went backwards at index ${i} ${history.currentTimestamp}`);
    }

    const info = history.getCalcOutput(i);
    if (info !== null) {
      const attemptNumber = bests.howManyTimesHasThisChartBeenPlayed[history.whichScore]!;
      extendedScores[history.whichScore] = getRefresh.makeExtendedScore(
        scores[history.whichScore]!,
        info,
        attemptNumber,
      );
    }

    if (i !== history.length - 1) {
      history.seek(1);
    }
  }

  return {
    history,
    scores: extendedScores,
    bests,
    versions,
    improves: allImproves,
    chartData,
  };
}
