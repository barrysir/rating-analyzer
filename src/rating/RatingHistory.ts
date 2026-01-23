export interface Calculator<Score, Result, Snapshot> {
  addScore(score: Score): Result;
  undoScore(undo: Result): unknown;

  makeSnapshot(): Snapshot;
  loadSnapshot(snapshot: Snapshot): unknown;
}

type InferTrick<Calc, index extends "score" | "result" | "snapshot"> = Calc extends Calculator<
  infer Score,
  infer Result,
  infer Snapshot
>
  ? { score: Score; result: Result; snapshot: Snapshot }[index]
  : never;

export class RatingHistory<
  Calc extends Calculator<Score, Result, Snapshot>,
  Score = InferTrick<Calc, "score">,
  Result = InferTrick<Calc, "result">,
  Snapshot = InferTrick<Calc, "snapshot">,
> {
  calc: Calc;
  readonly scores: Score[]; // scores[i] contains the action to move from i -> i+1
  results: Result[]; // results[i] contains the action to undo from i -> i-1
  snapshots: [number, Snapshot][]; // [index, snapshot] pairs stored at arbitrary indexes
  currentIndex: number;
  snapshotInterval: number;

  constructor(calc: Calc, scores: Score[], options: { snapshotInterval?: number } = {}) {
    this.calc = calc;
    this.scores = scores;
    this.results = [];
    this.snapshots = [];

    this.snapshotInterval = options.snapshotInterval ?? 250;
    if (scores.length === 0) {
      throw new Error("Scores array is empty; must pass at least one score to RatingHistory");
    }

    // position 0 = after first score is applied
    // apply one score to get ready for position
    const score = this.scores[0]!;
    const result = this.calc.addScore(score);
    this.results.push(result);
    this.currentIndex = 0;
    this.snapshots.push([0, this.calc.makeSnapshot()]);
  }

  get lastExploredIndex() {
    return this.results.length - 1;
  }

  get length() {
    return this.scores.length;
  }

  closestSnapshot(index: number): { snapshot: Snapshot; index: number } | null {
    if (this.snapshots.length === 0) {
      return null;
    }

    let closestEntry: [number, Snapshot] | null = null;
    let minDistance = Number.POSITIVE_INFINITY;

    for (const entry of this.snapshots) {
      const [snapshotIndex] = entry;
      const distance = Math.abs(index - snapshotIndex);
      if (distance < minDistance) {
        minDistance = distance;
        closestEntry = entry;
      }
    }

    return {
      index: closestEntry![0],
      snapshot: closestEntry![1],
    };
  }

  goto(index: number) {
    // Do nothing if already at the given index
    if (index === this.currentIndex) {
      return;
    }

    if (index < 0) {
      throw new Error(`Trying to seek rating history before score 0 (${index})`);
    }
    if (index >= this.scores.length) {
      throw new Error(
        `Trying to seek rating history after the last score (${index} > ${this.scores.length})`,
      );
    }

    // If we're seeking to an index that hasn't been generated yet,
    // start from the last explored index and save scores one at a time
    if (index > this.lastExploredIndex) {
      this.goto(this.lastExploredIndex);
      while (this.currentIndex < index) {
        const score = this.scores[this.currentIndex + 1]!;
        const r = this.calc.addScore(score);
        this.results.push(r);
        this.currentIndex++;
        if (this.currentIndex % this.snapshotInterval === 0) {
          this.snapshots.push([this.currentIndex, this.calc.makeSnapshot()]);
        }
      }
      return;
    }

    // only bother using snapshots if we're moving a great distance
    const deltaScores = Math.abs(index - this.currentIndex);
    if (deltaScores > 10) {
      const closest = this.closestSnapshot(index);

      // if there's a snapshot that's closer than the current position, go to it
      if (closest !== null) {
        const deltaSnapshot = Math.abs(index - closest.index);
        if (deltaSnapshot < deltaScores) {
          this.calc.loadSnapshot(closest.snapshot);
          this.currentIndex = closest.index;
        }
      }
    }

    // seek by scores
    if (index < this.currentIndex) {
      for (let i = this.currentIndex; i > index; i--) {
        this.calc.undoScore(this.results[i]!);
      }
    } else if (index > this.currentIndex) {
      for (let i = this.currentIndex; i < index; i++) {
        const score = this.scores[i + 1]!;
        this.calc.addScore(score);
      }
    }
    this.currentIndex = index;
  }

  seek(delta: number) {
    this.goto(this.currentIndex + delta);
  }
}
