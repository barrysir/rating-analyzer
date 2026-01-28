import { Game } from "../../Game";
import { BaseChartDb } from "../../rating/chartdb-new/BaseChartDb";
import { ChartDbFile } from "../../rating/chartdb-new/ChartDbFile";
import { OngekiCalculator } from "../../rating/ongeki/OngekiCalculator";
import { OngekiChartDb } from "../../rating/ongeki/OngekiChartDb";
import { OngekiRefreshCalculator } from "../../rating/ongeki/OngekiRefreshCalculator";
import { BellLamp, ClearLamp, GradeLamp } from "../../rating/ongeki/types";
import { Calculator, RatingHistory } from "../../rating/RatingHistory";
import { UserScoreDatabase } from "../../rating/scoredb/ScoreDbFileSchema";
import { assert } from "../../rating/utils";
import { Event, EventType, InferTrick, VersionChangeHistory } from "../../rating/VersionChangeHistory-new";
import { ImprovementTracker } from "../ImprovementTracker";
import { VersionInformation } from "../stores/historyStore";
import { Mode } from "../types";

type UnknownCalculator = Calculator<unknown, unknown, unknown>;
type UnknownHistory<Calc extends UnknownCalculator = UnknownCalculator> = VersionChangeHistory<Calc, unknown, unknown, unknown>;

type StatGenerator<History extends UnknownHistory> = Generator<void, unknown, { history: History, event: Event | null }>;

interface EngineModule<M extends Mode, Calc extends Calculator<Score2, Result, Snapshot>, ChartDb extends BaseChartDb<G>,
    Score extends { timestamp: number },
    // Because calculators only use a subset of the information in Score, it would apply a constraint on Score, restricting the Score type to the calculator's subset
    // this expands the calculator to take the full score provided in makeScores()
    Score2 extends Score,
    Result,
    Snapshot,
    ChartData extends StatGenerator<History>,
    Improvements extends StatGenerator<History>,
    History extends VersionChangeHistory<Calc, Score2, Result, Snapshot> = VersionChangeHistory<Calc, Score2, Result, Snapshot>,
    G extends GameForMode<M> = GameForMode<M>,
> {
    makeDb(charts: ChartDbFile<G>, options): ChartDb;
    makeScores(scores: UserScoreDatabase<G>["scores"]): Score[];
    makeCalculator(db: ChartDb): Calc & Calculator<Score2, Result, Snapshot>;

    // makeStats(): Statistics;
    //  stats.add(...)
    // could even be a generator object
    // addToStats(stats: Statistics, history: History, where): void,

    makeImprovements(): Improvements | null;
    makeChartData(dbs: ChartDb[]): ChartData | null;
}


function defineModule<M extends Mode, Calc extends Calculator<Score, Result, Snapshot>, ChartDb extends BaseChartDb<GameForMode<M>>,
    Score extends { timestamp: number },
    Score2 extends Score,
    Result,
    Snapshot,
    ChartData extends StatGenerator<History>,
    Improvements extends StatGenerator<History>,
    History extends VersionChangeHistory<Calc, Score, Result, Snapshot> = VersionChangeHistory<Calc, Score, Result, Snapshot>,
>
    (mode: M, impl: EngineModule<M, Calc, ChartDb, Score, Score2, Result, Snapshot, ChartData, Improvements>) {
    return impl;
}

// type EngineParams<M extends Mode, Calc extends Calculator<Score, Result, Snapshot>, ChartDb extends BaseChartDb<G>,
//     Score,
//     Result,
//     Snapshot,
//     Statistics extends StatisticsModule<History, Final>,
//     Final,
//     History = VersionChangeHistory<Calc, Score, Result, Snapshot>,
//     G extends Game = GameForMode<M>,
// > = any;

// type EngineModuleWrapper<M extends Mode, E extends EngineParams<any, any, any, any, any, any, any, any>> = ;

type EngineModuleAny<M extends Mode, T extends { timestamp: number } = { timestamp: number }, U extends T = T, Calc extends Calculator<T, unknown, unknown> = Calculator<U, unknown, unknown>> = EngineModule<M, Calc, BaseChartDb<GameForMode<M>>, T, U, unknown, unknown, StatGenerator<UnknownHistory<Calc>>, StatGenerator<UnknownHistory<Calc>>>;

// type StatGenerator<ReturnType, History extends VersionChangeHistory<OngekiCalculator, unknown, unknown, unknown>> = Generator<void, ReturnType, { history: History, event: Event | null }>;

type ImproveData<Data> = {
    versionId: number;
    improves: {
        scoreId: number;
        data: Data;
    }[];
};

interface ImprovementTrackerType<Calc, Data> {
    refresh(calc: Calc): Data;
}

function* makeImproves<Calc extends UnknownCalculator, Data, History extends UnknownHistory<Calc>>(makeTracker: (calc: Calc) => ImprovementTrackerType<Calc, Data>) {
    const all = [];

    const { history, event }: { history: History, event: Event | null } = yield;
    assert(event !== null && event.type === EventType.VERSION);
    let curr: ImproveData<Data> = { versionId: history.ver.id, improves: [] };
    all.push(curr);
    let tracker = makeTracker(history.calc);

    while (true) {
        const { history, event }: { history: History, event: Event | null } = yield;
        if (event === null) {
            break;
        }

        if (event.type === EventType.VERSION) {
            curr = { versionId: history.ver.id, improves: [] };
            all.push(curr);
            tracker = makeTracker(history.calc);
        } else {
            const improve = tracker.refresh(history.calc);
            curr.improves.push({
                scoreId: history.score.id,
                data: improve,
            });
        }
    }

    return all;
}

function* makeOngekiChartStats<History extends UnknownHistory<OngekiCalculator | OngekiRefreshCalculator>>(maxRatings: number[]): StatGenerator<History> {
    let chartData = {
        timestamps: [] as number[],
        version: [] as number[],
        plots: {
            naiveRating: { name: "Naive Rating", data: [] as number[] },
            overallRating: { name: "Overall Rating", data: [] as number[] },
            maxRating: { name: "Max Rating", data: [] as number[] },
        },
    };

    while (true) {
        const { history, event }: { history: History, event: Event | null } = yield;
        if (event === null) {
            break;
        }
        chartData.timestamps.push(history.event.timestamp);
        chartData.plots.overallRating.data.push(history.calc.overallRating);
        chartData.plots.naiveRating.data.push(history.calc.overallNaiveRating);
        chartData.version.push(history.ver.id);
        chartData.plots.maxRating.data.push(maxRatings[history.ver.id]!);
    }

    return chartData;
}

// class OngekiStatistics {
//     constructor(objs) {
//         let { history, dbs } = objs;
//         let maxRating = dbs.map(db => calculateMaxRating(db).overallRating);

//         this.improves = makeImproves(history, (calc) => new ImprovementTracker(calc));
//         this.charts = makeOngekiChartStats(maxRating);
//     }

//     add(history, event) {
//         this.improves.next({ history, event });
//         this.charts.next({ history, event });
//     }

//     finalize() {
//         return {
//             chartData: this.charts.next(null).value,
//             improves: this.improves.next(null).value,
//         }
//     }
// }

const OngekiModule = defineModule(Mode.ONGEKI, {
    makeDb(charts, options) {
        return new OngekiChartDb(charts, options);
    },

    makeScores(scores) {
        return scores.map((score, i) => ({
            id: i,
            chart: score.chartId,
            points: score.kamai.scoreData.score,
            platinum: score.kamai.scoreData.platinumScore,
            bells: score.kamai.scoreData.optional.bellCount,
            judgements: score.kamai.scoreData.judgements,
            timestamp: score.kamai.timeAchieved,
        }));
    },

    makeCalculator(db) {
        return new OngekiCalculator(db);
    },

    makeChartData(dbs) {
        const maxRating = dbs.map(db => calculateMaxRating(db).overallRating);
        return makeOngekiChartStats(maxRating);
    },

    makeImprovements() {
        return makeImproves((calc) => new ImprovementTracker(calc));
    },
});

const OngekiRefreshModule = defineModule(Mode.REFRESH, {
    makeDb(charts, options) {
        return new OngekiChartDb(charts, options);
    },

    makeScores(scores) {
        return scores.map((score, i) => ({
            id: i,
            chart: score.chartId,
            points: score.kamai.scoreData.score,
            platinum: score.kamai.scoreData.platinumScore,
            bells: score.kamai.scoreData.optional.bellCount,
            judgements: score.kamai.scoreData.judgements,
            timestamp: score.kamai.timeAchieved,
            // lamps: { bell: BellLamp.NONE, clear: ClearLamp.NONE, grade: GradeLamp.NONE },
        }));
    },

    makeCalculator(db) {
        return new OngekiRefreshCalculator(db);
    },

    makeChartData(dbs) {
        const maxRating = dbs.map(db => calculateMaxRating(db).overallRating);
        return makeOngekiChartStats(maxRating);
    },

    makeImprovements() {
        return makeImproves((calc: OngekiRefreshCalculator) => new ImprovementTracker(calc));
    },
});

type GameForMode<M extends Mode> = {
    [Mode.ONGEKI]: Game.ONGEKI,
    [Mode.REFRESH]: Game.ONGEKI,
}[M];

function searchForward<T>(array: T[], index: number | null, stopCondition: (val: T) => boolean): number | null {
    if (index === null) {
        return null;
    }
    while (true) {
        const el = array[index];
        if (el === undefined) {
            return null;
        }
        if (stopCondition(el)) {
            return index;
        }
        index++;
    }
}


function processScores<Engine extends EngineModuleAny<M>, M extends Mode, G extends GameForMode<M> = GameForMode<M>>(
    getRefresh: Engine,
    scores: UserScoreDatabase<G>['scores'],
    charts: ChartDbFile<G>,
    versions: { name: string, timestamp: number }[],
    options: { decimalPlaces: number, omnimix: boolean } = { decimalPlaces: 2, omnimix: true },
) {
    const dbs = versions.map(v => getRefresh.makeDb(charts, { date: new Date(v.timestamp), omnimix: options.omnimix }));

    // Check for scores that don't exist in their given calculator; ignore them
    //  e.g. a bright memory act 3 score shows up when the current version is act 2 (this can happen when playing on data)
    //  - completely ignore the score
    //  - move the score to the very beginning of act 3 (but this breaks chronological ordering)
    let dbIndex: number | null = 0;
    const scoresToSkip = new Map<number, number>();
    for (const [i, score] of scores.entries()) {
        // seek forward to the current version
        const timestamp = score.kamai.timeAchieved;
        if (dbIndex !== versions.length - 1) {
            while (true) {
                if (versions[dbIndex + 1]!.timestamp <= timestamp) {
                    dbIndex++;
                } else {
                    break;
                }
            }
        }

        // try to fetch the score's chart in the current version -- if no chart is found, then ignore this score
        const db = dbs[dbIndex]!;
        const chart = db.getChart(score.chartId);
        if (chart === null) {
            scoresToSkip.set(i, dbIndex);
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

    const scoresForHistory = getRefresh.makeScores(scores);

    const history = new VersionChangeHistory(
        dbs.map((db, i) => {
            const t = getRefresh.makeCalculator(db);
            return {
                calculator: t,
                timestamp: versions[i]!.timestamp,
            };
        }),
        scoresForHistory,
        (s) => s.timestamp,
    );

    const chartData = getRefresh.makeChartData(dbs);
    const improves = getRefresh.makeImprovements();

    for (let i = 0; i < history.length; i++) {
        const obj = { history, event: history.event };

        if (chartData !== null) {
            chartData.next(obj);
        }
        if (improves !== null) {
            improves.next(obj);
        }

        if (i !== history.length - 1) {
            history.seek(1);
        }
    }

    const nullobj = { history, event: null };

    return {
        history,
        scores,
        chartData: chartData?.next(nullobj).value,
        improves: improves?.next(nullobj).value,
    }
}

// history
// how would I deal with overpower from chunithm?
//  while iterating over the history, i have a statistics callback
//  it takes a ChunithmStatistics object and modifies it however it needs