import type { ChartId } from "../chartdb/ChartDb";
import { insertionIndexDesc } from "../utils";

type InsertUndo = number;
type PopUndo<Score> = Score;
type UpdateUndo<Score> = { curr: number; next: number; oldScore: Score };

export type UndoScore<Score> =
  | null
  | { inserted: InsertUndo; removed?: PopUndo<Score> }
  | { updated: UpdateUndo<Score> };

export type BestFrameSnapshot<Score> = {
  frame: Score[];
  rating: number;
};

function moveIndex<T>(array: T[], a: number, b: number) {
  if (a === b) {
    return;
  }
  const item = array.splice(a, 1)[0]!;
  array.splice(b, 0, item);
  // since the array changes size between the splice operations there could be an off-by-one error, but it turns out it works out
  // ABCDE  1 3
  // ACDE
  // ACDBE

  // ABCDE 3 1
  // ABCE
  // ADBCE
}

/**
 * Frame that
 *  - keeps track of the best N rated scores
 *  - duplicates are not allowed / only one score is allowed per chart
 */
export class BestFrame<Score extends { rating: number; chart: ChartId }> {
  frame: Score[]; // scores sorted descending by rating

  // this is a private variable so people don't confusedly use it instead of totalRating
  #rating: number; // current total rating in frame

  max: number; // maximum size of this frame

  constructor(max: number) {
    this.frame = [];
    this.max = max;
    this.#rating = 0;
  }

  makeSnapshot(): BestFrameSnapshot<Score> {
    return {
      frame: structuredClone(this.frame),
      rating: this.#rating,
    };
  }

  loadSnapshot(snapshot: BestFrameSnapshot<Score>) {
    this.frame = structuredClone(snapshot.frame);
    this.#rating = snapshot.rating;
  }

  get totalRating(): number {
    return this.#rating;
  }

  get totalSize(): number {
    return this.max;
  }

  get overallRating(): number {
    return this.totalRating / this.totalSize;
  }

  addScore(t: Score): UndoScore<Score> {
    // let before = this.makeSnapshot();
    const result = this._addScore(t);

    // if (!this.validateFrame()) {
    //   console.log(before);
    //   console.log(this.makeSnapshot());
    //   throw new Error(`Something didn't process correctly on forward ${JSON.stringify({t, chartID})}`);
    // }
    return result;
  }

  _addScore(t: Score): UndoScore<Score> {
    // Check if a score for this chart already exists
    const existingScore = this._findScore(t.chart);
    if (existingScore !== null) {
      // If the new score has higher rating, update, otherwise ignore
      const [existingEntry, index] = existingScore;
      if (t.rating > existingEntry.rating) {
        const updated = this._update(index, t);
        return { updated };
      } else {
        return null;
      }
    }

    // If there is room, add score to frame
    if (this.frame.length < this.max) {
      const inserted = this._insert(t);
      return { inserted };
    }

    // if rating is too low for the frame, then skip
    if (t.rating <= this.frame.at(-1)!.rating) {
      return null;
    }

    // add score to frame and remove lowest score
    const inserted = this._insert(t);
    const removed = this._pop();
    return { inserted, removed };
  }

  _findScore(chartID: ChartId): [Score, number] | null {
    const index = this.frame.findIndex((score) => chartID === score.chart);
    if (index === -1) {
      return null;
    }
    return [this.frame[index]!, index];
  }

  _insert(score: Score): InsertUndo {
    const insertIndex = insertionIndexDesc(this.frame, score, (c) => c!.rating);
    this.frame.splice(insertIndex, 0, score);
    this.#rating += score.rating;
    return insertIndex;
  }

  _undoInsert(index: InsertUndo) {
    const removedScore = this.frame.splice(index, 1)[0]!;
    this.#rating -= removedScore.rating;
  }

  _pop(): PopUndo<Score> {
    const score = this.frame.pop()!;
    this.#rating -= score.rating;
    return score;
  }

  _undoPop(obj: PopUndo<Score>) {
    this.frame.push(obj);
    this.#rating += obj.rating;
  }

  _update(index: number, score: Score): UpdateUndo<Score> {
    // hack here to get insertionIndexDesc to work
    const newIndex = insertionIndexDesc(this.frame, score, (score) => score.rating);
    const oldScore = this.frame[index]!;
    this.frame[index] = score;
    moveIndex(this.frame, index, newIndex);
    this.#rating += score.rating - oldScore.rating;
    return { curr: index, next: newIndex, oldScore: oldScore };
  }

  _undoUpdate(obj: UpdateUndo<Score>) {
    const currScore = this.frame[obj.next]!;
    this.#rating += obj.oldScore.rating - currScore.rating;
    moveIndex(this.frame, obj.next, obj.curr);
    this.frame[obj.curr] = obj.oldScore;
  }

  undoScore(undo: UndoScore<Score>) {
    if (undo === null) {
      return;
    }

    const before = JSON.stringify(this.frame);

    if ("inserted" in undo) {
      this._undoInsert(undo.inserted);
      if ("removed" in undo) {
        this._undoPop(undo.removed!);
      }
    } else {
      this._undoUpdate(undo.updated);
    }

    if (!this.validateFrame()) {
      console.log(before);
      console.log(this.frame);
      throw new Error(`Something didn't process correctly on undo ${JSON.stringify(undo)}`);
    }
  }

  validateFrame() {
    for (let i = 1; i < this.frame.length; i++) {
      if (this.frame.at(i)?.rating < this.frame.at(i + 1)?.rating) {
        return false;
      }
    }
    return true;
  }
}
