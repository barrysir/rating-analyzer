import type { ChartId } from "../chartdb/ChartDb";
import type { AgeFrameSnapshot } from "../frames/AgeFrame";
import { BestFrame, type UndoScore as BestUndo, type BestFrameSnapshot } from "../frames/BestFrame";
import { OngekiRecentFrame, type UndoScore as RecentUndo } from "../frames/OngekiRecentFrame";
import { lerp, ObjectAtLeast } from "../utils";
import type { OngekiChartDb } from "./OngekiChartDb";

const technicalBonusLerp: [number, number][] = [
  [1007500, 2],
  [1000000, 1.5],
  [990000, 1.0],
  [970000, 0],
  [900000, -4],
  [800000, -6],
];

function ratingTrunc(num: number) {
  return Math.floor(num * 100) / 100;
}

function technicalBonus(points: number) {
  return lerp(points, technicalBonusLerp);
}

function scoreRating(points: number, level: number): { rating: number; algo: RatingAlgo } {
  if (points >= 800000) {
    const techBonus = ratingTrunc(technicalBonus(points));
    const rating = Math.max(0, level + techBonus);
    return {
      rating: rating,
      algo: {
        level: level,
        techBonus: { points, change: techBonus, total: rating },
      },
    };
  }
  const multiplier = Math.max(0, (points - 500000) / 300000);
  const value1 = Math.max(0, level - 6);
  const value2 = value1 * multiplier;
  return {
    rating: ratingTrunc(value2),
    algo: {
      level: level,
      techBonus: { points, change: -6, total: value1 },
      multiplier: { multiplier, total: value2 },
    },
  };
}

// --------------------------------------

export type RatingAlgo = {
  level: number;
  techBonus: { points: number; change: number; total: number };
  multiplier?: { multiplier: number; total: number };
};

type OngekiScore = { points: number; rating: number; chart: ChartId; id: number };

type CalcResult = {
  rating: number;
  algo: RatingAlgo;
  undo: UndoScore;
};

type UndoScore = {
  best?: BestUndo<OngekiScore>;
  new?: BestUndo<OngekiScore>;
  naive: BestUndo<OngekiScore>;
  recent: RecentUndo<OngekiScore>;
};

export type OngekiCalculatorSnapshot<Score> = {
  best: BestFrameSnapshot<Score>;
  new: BestFrameSnapshot<Score>;
  naive: BestFrameSnapshot<Score>;
  recent: AgeFrameSnapshot<Score>;
};

export class OngekiCalculator {
  db: OngekiChartDb;
  best: BestFrame<OngekiScore>;
  new: BestFrame<OngekiScore>;
  naive: BestFrame<OngekiScore>;
  recent: OngekiRecentFrame<OngekiScore>;

  constructor(db: OngekiChartDb) {
    this.db = db;
    this.best = new BestFrame(30);
    this.new = new BestFrame(15);
    this.naive = new BestFrame(45);
    this.recent = new OngekiRecentFrame(10, 30);
  }

  makeSnapshot(): OngekiCalculatorSnapshot<OngekiScore> {
    return {
      best: this.best.makeSnapshot(),
      new: this.new.makeSnapshot(),
      naive: this.naive.makeSnapshot(),
      recent: this.recent.makeSnapshot(),
    };
  }

  loadSnapshot(snapshot: OngekiCalculatorSnapshot<OngekiScore>) {
    this.best.loadSnapshot(snapshot.best);
    this.new.loadSnapshot(snapshot.new);
    this.naive.loadSnapshot(snapshot.naive);
    this.recent.loadSnapshot(snapshot.recent);
  }

  addScore(
    score: ObjectAtLeast<{ points: number; id: number; chart: ChartId }>,
  ): CalcResult | null {
    const chartData = this.db.getChart(score.chart);
    if (chartData === null) {
      return null;
    }

    const { internalLevel: level, isNew, isLunatic } = chartData;

    const { rating, algo: info } = scoreRating(score.points, level);
    const entry: OngekiScore = { ...score, rating };

    const undo: UndoScore = {
      naive: this.naive.addScore(entry),
      recent: this.recent.addScore(entry, { isLunatic }),
    };

    if (isNew) {
      undo.new = this.new.addScore(entry);
    } else {
      undo.best = this.best.addScore(entry);
    }

    return { rating, algo: info, undo };
  }

  undoScore(result: CalcResult | null) {
    if (result === null) {
      return;
    }
    const undo = result.undo;
    if ("new" in undo) {
      this.new.undoScore(undo.new!);
    }
    if ("best" in undo) {
      this.best.undoScore(undo.best!);
    }
    this.naive.undoScore(undo.naive);
    this.recent.undoScore(undo.recent);
  }

  get overallRating() {
    return (
      (this.best.totalRating + this.new.totalRating + this.recent.totalRating) / (30 + 15 + 10)
    );
  }

  get overallNoRecentRating() {
    return (this.best.totalRating + this.new.totalRating) / (30 + 15);
  }

  get overallNaiveRating() {
    return this.naive.totalRating / 45;
  }
}
