import type { ChartDb, ChartId } from "../chartdb/ChartDb";
import { BellLamp, ClearLamp, GradeLamp } from "../data-types";
import { BestFrame, type BestFrameSnapshot, type UndoScore as BestUndo } from "../frames/BestFrame";
import { lerp, pointsToGradeLamp } from "../utils";

const technicalBonusLerp: [number, number][] = [
  [1010000, 2],
  [1007500, 1.75],
  [1000000, 1.25],
  [990000, 0.75],
  [970000, 0],
  [900000, -4],
  [800000, -6],
];

const bellLampBonus: Record<BellLamp, number> = {
  [BellLamp.NONE]: 0,
  [BellLamp.FB]: 0.05,
};

const clearLampBonus: Record<ClearLamp, number> = {
  [ClearLamp.NONE]: 0,
  [ClearLamp.FC]: 0.1,
  [ClearLamp.AB]: 0.3,
  [ClearLamp.ACB]: 0.35,
};

const gradeLampBonus: Record<GradeLamp, number> = {
  [GradeLamp.NONE]: 0,
  [GradeLamp.S]: 0,
  [GradeLamp.SS]: 0.1,
  [GradeLamp.SSS]: 0.2,
  [GradeLamp.SSS_PLUS]: 0.3,
};

function ratingTrunc(num: number) {
  return Math.floor(num * 1000) / 1000;
}

function technicalBonus(points: number) {
  return lerp(points, technicalBonusLerp);
}

export type RefreshTechScoreAlgo = RefreshTechScoreAlgoA | RefreshTechScoreAlgoB;

type RefreshTechScoreAlgoA = {
  level: number;
  techBonus: { points: number; change: number; total: number };
  gradeLamp: { lamp: GradeLamp; change: number; total: number };
  clearLamp: { lamp: ClearLamp; change: number; total: number };
  bellLamp: { lamp: BellLamp; change: number; total: number };
};

type RefreshTechScoreAlgoB = {
  level: number;
  techBonus: { points: number; change: number; total: number };
  multiplier: { multiplier: number; total: number };
};

export type RefreshPlatScoreAlgo = {
  level: { level: number; total: number };
  stars: { percentage: number; stars: number; multiplier: number; total: number };
};

function scoreRating(
  points: number,
  lamps: LampDisplay,
  level: number,
): { rating: number; algo: RefreshTechScoreAlgo } {
  if (points < 800000) {
    const multiplier = Math.max(0, (points - 500000) / 300000);
    const value1 = Math.max(0, level - 6);
    const value2 = value1 * multiplier;
    return {
      rating: ratingTrunc(value2),
      algo: {
        level: level,
        techBonus: { points, change: -6, total: value1 },
        multiplier: { multiplier, total: value2 },
      } as RefreshTechScoreAlgoB,
    };
  }

  let total = level;
  const algo: Partial<RefreshTechScoreAlgoA> = {};
  algo.level = level;

  const techBonus = ratingTrunc(technicalBonus(points));
  total = Math.max(0, level + techBonus);
  algo.techBonus = { points, change: techBonus, total };

  const grade = gradeLampBonus[lamps.grade];
  total += grade;
  algo.gradeLamp = { lamp: lamps.grade, change: grade, total };

  const clear = clearLampBonus[lamps.clear];
  total += clear;
  algo.clearLamp = { lamp: lamps.clear, change: clear, total };

  const bell = bellLampBonus[lamps.bell];
  total += bell;
  algo.bellLamp = { lamp: lamps.bell, change: bell, total };

  return {
    rating: total,
    algo: algo as RefreshTechScoreAlgoA,
  };
}

export function getPlatinumInformation(platinum: number, maxPlatinum: number) {
  // if another place uses this function, maybe change it to return {stars: (0 to 5), isRainbow: boolean}
  // since stars: 6 acts more like an edge case in the two places its used
  const percentage = (platinum * 100) / maxPlatinum;
  const stars = Math.min(6, Math.max(0, Math.floor(percentage - 93)));
  return { percentage, stars };
}

export function getPlatinumStarBorder(maxPlatinum: number, stars: number) {
  return Math.ceil(maxPlatinum * 0.01 * (stars + 93));
}

function pRating(
  platinum: number,
  maxPlatinum: number,
  level: number,
): { rating: number; algo: RefreshPlatScoreAlgo } {
  const { percentage, stars } = getPlatinumInformation(platinum, maxPlatinum);
  const algo: Partial<RefreshPlatScoreAlgo> = {};

  let total = (level * level) / 1000;
  algo.level = { level, total };

  const multiplier = Math.min(5, stars);
  total *= multiplier;
  algo.stars = { percentage, stars, multiplier, total };

  return {
    rating: total,
    algo: algo as RefreshPlatScoreAlgo,
  };
}

// --------------------------------------

type OngekiScore = { points: number; rating: number; chart: ChartId; id: number };
type PlatinumScore = { platinum: number; rating: number; chart: ChartId; id: number };

type InnerUndoScore = {
  best?: BestUndo<OngekiScore>;
  new?: BestUndo<OngekiScore>;
  naive: BestUndo<OngekiScore>;
  plat: BestUndo<PlatinumScore>;
};

type CalcResult = {
  undo: InnerUndoScore;
  rating: number;
  algo: RefreshTechScoreAlgo;
  platRating: number;
  platAlgo: RefreshPlatScoreAlgo;
};

type LampDisplay = { bell: BellLamp; clear: ClearLamp; grade: GradeLamp };

type OngekiRefreshCalculatorSnapshot = {
  best: BestFrameSnapshot<OngekiScore>;
  new: BestFrameSnapshot<OngekiScore>;
  naive: BestFrameSnapshot<OngekiScore>;
  plat: BestFrameSnapshot<PlatinumScore>;
};

export class OngekiRefreshCalculator {
  db: ChartDb;
  best: BestFrame<OngekiScore>;
  new: BestFrame<OngekiScore>;
  naive: BestFrame<OngekiScore>;
  plat: BestFrame<PlatinumScore>;

  constructor(db: ChartDb) {
    this.db = db;
    this.best = new BestFrame(50);
    this.new = new BestFrame(10);
    this.naive = new BestFrame(60);
    this.plat = new BestFrame(50);
  }

  makeSnapshot(): OngekiRefreshCalculatorSnapshot {
    return {
      best: this.best.makeSnapshot(),
      new: this.new.makeSnapshot(),
      naive: this.naive.makeSnapshot(),
      plat: this.plat.makeSnapshot(),
    };
  }

  loadSnapshot(snapshot: OngekiRefreshCalculatorSnapshot) {
    this.best.loadSnapshot(snapshot.best);
    this.new.loadSnapshot(snapshot.new);
    this.naive.loadSnapshot(snapshot.naive);
    this.plat.loadSnapshot(snapshot.plat);
  }

  addScore(score: {
    points: number;
    platinum: number;
    lamps: { bell: BellLamp; clear: ClearLamp; grade: GradeLamp };
    chart: ChartId;
    id: number;
  }): CalcResult | null {
    const chartData = this.db.getChart(score.chart);
    if (chartData === null) {
      return null;
    }
    const { internalLevel: level, maxPlatinum, isNew } = chartData;

    const { rating: normalRating, algo: ratingAlgo } = scoreRating(
      score.points,
      score.lamps,
      level,
    );
    const { rating: platinumRating, algo: platinumAlgo } = pRating(
      score.platinum,
      maxPlatinum,
      level,
    );

    const normalScore: OngekiScore = {
      points: score.points,
      rating: normalRating,
      chart: score.chart,
      id: score.id,
    };
    const platinumScore: PlatinumScore = {
      platinum: score.platinum,
      rating: platinumRating,
      chart: score.chart,
      id: score.id,
    };

    const undo: InnerUndoScore = {
      naive: this.naive.addScore(normalScore),
      plat: this.plat.addScore(platinumScore),
    };
    if (isNew) {
      undo.new = this.new.addScore(normalScore);
    } else {
      undo.best = this.best.addScore(normalScore);
    }
    return {
      undo,
      rating: normalRating,
      algo: ratingAlgo,
      platRating: platinumRating,
      platAlgo: platinumAlgo,
    };
  }

  undoScore(undo_: CalcResult | null) {
    if (undo_ === null) {
      return;
    }
    const undo = undo_.undo;
    if ("new" in undo) {
      this.new.undoScore(undo.new!);
    }
    if ("best" in undo) {
      this.best.undoScore(undo.best!);
    }
    this.naive.undoScore(undo.naive);
    this.plat.undoScore(undo.plat);
  }

  get overallRating() {
    return this.best.totalRating / 50 + this.new.totalRating / 50 + this.plat.totalRating / 50;
  }

  get overallNaiveRating() {
    return (
      this.naive.totalRating / 50 + // totalRating / 60 * 1.2 + plat
      this.plat.totalRating / 50
    );
  }
}
