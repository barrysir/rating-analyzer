import { Calculator, RatingHistory } from "./RatingHistory";
import { assertNotUndefined, indexRegion } from "./utils";

export enum EventType {
  SCORE = "s",
  VERSION = "v",
}

export type Event =
  | { type: EventType.SCORE; id: number; timestamp: number }
  | { type: EventType.VERSION; id: number; timestamp: number };

export class VersionChangeHistory<
  Calc extends Calculator<Score, Result, Snapshot>,
  Score,
  Result,
  Snapshot,
> {
  scores: Score[];
  histories: RatingHistory<Calc, Score, Result, Snapshot>[];
  events: Event[];
  currentEvent: number;
  versionEvents: number[];

  constructor(
    changes: {
      calculator: Calc & Calculator<Score, Result, Snapshot>;
      timestamp: number;
    }[],
    scores: Score[],
    getTimestamp: (s: Score) => number,
    options = {},
  ) {
    if (changes.length === 0) {
      console.error(changes);
      throw new Error("At least one version must be passed into VersionChangeHistory");
    }

    this.histories = changes.map((entry) => new RatingHistory(entry.calculator, scores, options));

    this.events = [];
    for (const [id, s] of scores.entries()) {
      this.events.push({ type: EventType.SCORE, id, timestamp: getTimestamp(s) });
    }
    for (const [id, c] of changes.entries()) {
      this.events.push({ type: EventType.VERSION, id, timestamp: c.timestamp });
    }
    this.events.sort((a, b) => a.timestamp - b.timestamp);

    if (this.events[0]!.type !== EventType.VERSION) {
      throw new Error(
        "Error initializing VersionChangeHistory: a version must be the first event that occurs",
      );
    }

    this.versionEvents = [];
    for (const [id, e] of this.events.entries()) {
      if (e.type === EventType.VERSION) {
        this.versionEvents.push(id);
      }
    }

    this.scores = scores;
    this.currentEvent = 0;
  }

  // ---- private functions ----
  _makeComponents(event: number): { score: number; ver: number } {
    const v = this.events[event];
    assertNotUndefined(v);
    if (v.type === EventType.SCORE) {
      const ver = indexRegion(this.versionEvents, event, (a) => a);
      assertNotUndefined(ver);
      return { score: v.id, ver: ver };
    } else {
      // start from event {id-1} (first guess) and linear search backward until you find the correct score
      let i = event - 1;
      while (true) {
        const iEvent = this.events[i];
        if (iEvent === undefined) {
          throw new Error(
            `Couldn't find corresponding score for version ${v} (current index: ${i})`,
          );
        }
        if (iEvent.type === EventType.SCORE) {
          break;
        }
        i -= 1;
      }
      return { score: this.events[i]!.id, ver: v.id };
    }
  }

  // ---- Seeking functions ----
  goto(event: number) {
    const { score, ver } = this._makeComponents(event);
    this.histories[ver]!.goto(score);
    this.currentEvent = event;
  }

  seek(delta: number) {
    this.goto(this.currentEvent + delta);
  }

  get length() {
    return this.events.length;
  }

  // ---- Event id <-> other id conversion functions ----
  getEvent(event: number) {
    const v = this.events[event];
    assertNotUndefined(v);
    return v;
  }

  whereScore(score: number): number {
    // start from event {id} (first guess) and linear search forward until you find the correct score
    let i = score;
    while (true) {
      const iEvent = this.events[i];
      if (iEvent === undefined) {
        throw new Error(`Couldn't find score index ${score}, reached end of array`);
      }
      if (iEvent.type === EventType.SCORE && iEvent.id === score) {
        return i;
      }
      i += 1;
    }
  }

  whereVersion(ver: number): number {
    const v = this.versionEvents[ver];
    assertNotUndefined(v);
    return v;
  }

  getCalc(event: number) {
    const { ver } = this._makeComponents(event);
    return this.histories[ver]!.calc;
  }

  get event() {
    return this.events[this.currentEvent]!;
  }

  get score() {
    let i = this.currentEvent - 1;
    while (true) {
      const iEvent = this.events[i];
      assertNotUndefined(iEvent);
      if (iEvent.type === EventType.SCORE) {
        break;
      }
      i -= 1;
    }
    return this.events[i]!;
  }

  get ver() {
    const { ver } = this._makeComponents(this.currentEvent);
    return this.events[this.versionEvents[ver]!]!;
  }

  get calc() {
    return this.getCalc(this.currentEvent);
  }
}
