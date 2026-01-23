import type { HistoricalChartDb } from "../rating/chartdb/HistoricalChartDb";
import type { BestFrame } from "../rating/frames/BestFrame";
import type { OngekiRecentFrame } from "../rating/frames/OngekiRecentFrame";
import type { OngekiCalculator } from "../rating/ongeki/OngekiCalculator";
import {
  getPlatinumInformation,
  type OngekiRefreshCalculator,
} from "../rating/ongeki/OngekiRefreshCalculator";
import { DisplayFrame, type FrameEntry, type PlatinumEntry } from "./FrameRenderers";
import { HistoryProvider, type State } from "./stores/stateStore";
import type { Mode } from "./types";

function bestEntries<Score extends { points: number; rating: number }>(
  db: HistoricalChartDb,
  frame: BestFrame<Score>,
): FrameEntry[] {
  return frame.frame
    .map((item) => {
      const a = db.findChart(item.id);
      if (a === null) {
        return null;
      }
      const { song, chart } = a;

      return {
        rating: item.score.rating,
        title: song.title,
        level: chart.level,
        points: item.score.points,
        scoreId: item.score.extra.id,
      };
    })
    .filter((x) => x !== null);
}

function recentEntries<Score extends { points: number; rating: number }>(
  db: HistoricalChartDb,
  frame: OngekiRecentFrame<Score>,
) {
  return frame
    .getTop()
    .map((item) => {
      const a = db.findChart(item.id);
      if (a === null) {
        return null;
      }
      const { song, chart } = a;

      return {
        rating: item.score.rating,
        title: song.title,
        level: chart.level,
        points: item.score.points,
        scoreId: item.score.extra.id,
      };
    })
    .filter((x) => x !== null);
}

function platinumEntries<Score extends { platinum: number; rating: number }>(
  db: HistoricalChartDb,
  frame: BestFrame<Score>,
): PlatinumEntry[] {
  return frame.frame
    .map((item) => {
      const a = db.findChart(item.id);
      if (a === null) {
        return null;
      }
      const { song, chart } = a;

      return {
        rating: item.score.rating,
        title: song.title,
        level: chart.level,
        platinum: item.score.platinum,
        scoreId: item.score.extra.id,
        maxPlatinum: chart.maxPlatinumScore,
      };
    })
    .filter((x) => x !== null);
}

export function OngekiFrameTab<Score>(props: { pointId: number; calc: OngekiCalculator<Score> }) {
  const db = () => props.calc.db;
  const songTitle = (helpers, theme) => {
    const pointInfo = helpers.pointToScoreId(props.pointId);
    if (pointInfo.type === "version") {
      const version = helpers.getVersion(pointInfo.versionId);
      return `Version change to ${version.name}`;
    } else {
      const score = helpers.getScore(pointInfo.scoreId)!;
      const { chart, song } = helpers.getChart(props.pointId, score.chartId) ?? {};
      return (
        <>
          <span>
            {song?.title} ({chart?.difficulty} {chart?.internalLevel})
          </span>
          <span>
            {theme.formatRating(score.rating, pointInfo.scoreId)} /{" "}
            {theme.formatPoints(score.points, pointInfo.scoreId)}
          </span>
        </>
      );
    }
  };

  return (
    <HistoryProvider<Mode.ONGEKI>>
      {({ helpers, theme }) => (
        <div>
          <div style="display: flex; justify-content: space-between">
            <div>
              <h2>
                {props.pointId} -{" "}
                {theme.formatDateTime(new Date(helpers.getTimestamp(props.pointId)))}
              </h2>
              <span>
                {theme.formatFrameRating(props.calc.overallRating, "total")}
                &nbsp;/ {theme.formatFrameRating(props.calc.best.overallRating, "best")}
                &nbsp;/ {theme.formatFrameRating(props.calc.new.overallRating, "new")}
                &nbsp;/ {theme.formatFrameRating(props.calc.recent.overallRating, "recent")}
              </span>
            </div>
            <div style="display: flex; flex-direction: column; font-size: 0.8em; align-items: end">
              {songTitle(helpers, theme)}
            </div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr;">
            <div style="display: flex; flex-direction: column">
              <DisplayFrame
                data={bestEntries(db(), props.calc.best)}
                title="Best"
                color={theme.frameColors.best}
                rows={30}
              />
            </div>
            <div style="display: flex; flex-direction: column">
              <DisplayFrame
                data={bestEntries(db(), props.calc.new)}
                title="New"
                color={theme.frameColors.new}
                rows={15}
              />
              <DisplayFrame
                data={recentEntries(db(), props.calc.recent)}
                title="Recent"
                color={theme.frameColors.recent}
                rows={10}
              />
            </div>
          </div>
        </div>
      )}
    </HistoryProvider>
  );
}

export function RefreshFrameTab<Score>(props: {
  pointId: number;
  calc: OngekiRefreshCalculator<Score>;
}) {
  const db = () => props.calc.db;
  const songTitle = (
    helpers: State<Mode.REFRESH>["helpers"],
    theme: State<Mode.REFRESH>["theme"],
  ) => {
    const pointInfo = helpers.pointToScoreId(props.pointId);
    if (pointInfo.type === "version") {
      const version = helpers.getVersion(pointInfo.versionId);
      return `Version change to ${version.name}`;
    } else {
      const score = helpers.getScore(pointInfo.scoreId)!;
      const { chart, song } = helpers.getChart(props.pointId, score.chartId) ?? {};
      const plat = score.platScore;
      const maxPlat = chart?.maxPlatinum;
      const { percentage, stars } = getPlatinumInformation(plat, maxPlat);
      return (
        <>
          <span>
            {song?.title} ({chart?.difficulty} {chart?.internalLevel})
          </span>
          <span>
            {theme.formatRating(score.rating, pointInfo.scoreId)} /{" "}
            {theme.formatPoints(score.points, pointInfo.scoreId)}
          </span>
          <span>
            {theme.formatPlatinumRating(score.platRating, pointInfo.scoreId)} /{" "}
            {theme.formatPlatinumStarsWithBorders(stars, plat, maxPlat)} /{" "}
            {theme.formatPlatinumPercentage(percentage)}
          </span>
        </>
      );
    }
  };

  return (
    <HistoryProvider<Mode.REFRESH>>
      {({ helpers, theme }) => (
        <div>
          <div style="display: flex; justify-content: space-between">
            <div>
              <h2>
                {props.pointId} -{" "}
                {theme.formatDateTime(new Date(helpers.getTimestamp(props.pointId)))}
              </h2>
              <span>
                {theme.formatFrameRating(props.calc.overallRating, "total")}
                &nbsp;/ {theme.formatFrameRating(props.calc.best.overallRating, "best")}
                &nbsp;/ {theme.formatFrameRating(props.calc.new.overallRating, "new")}
                &nbsp;/ {theme.formatFrameRating(props.calc.plat.overallRating, "plat")}
              </span>
            </div>
            <div style="display: flex; flex-direction: column; font-size: 0.8em; align-items: end">
              {songTitle(helpers, theme)}
            </div>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr;">
            <div style="display: flex; flex-direction: column">
              <DisplayFrame
                data={bestEntries(db(), props.calc.best)}
                title="Best"
                color={theme.frameColors.best}
                rows={50}
              />
            </div>
            <div style="display: flex; flex-direction: column">
              <DisplayFrame
                data={bestEntries(db(), props.calc.new)}
                title="New"
                color={theme.frameColors.new}
                rows={10}
              />
              <DisplayFrame
                platinum={true}
                data={platinumEntries(db(), props.calc.plat)}
                title="Platinum"
                color={theme.frameColors.plat}
                rows={50}
              />
            </div>
          </div>
        </div>
      )}
    </HistoryProvider>
  );
}
