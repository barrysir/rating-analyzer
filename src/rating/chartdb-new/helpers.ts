import type { Game } from "../../Game";
import type { Difficulty } from "../data-types";
import type { ChartId } from "./ChartDbTypes";

export function makeChartId<G extends Game>(tag: string, diff: Difficulty<G>): ChartId {
  return `${tag} ${diff}` as ChartId;
}

export function parseChartId<G extends Game>(
  chartId: ChartId,
): { tag: string; diff: Difficulty<G> } {
  const index = chartId.lastIndexOf(" ");
  if (index === -1) {
    throw new Error(`Could not parse chartId ${chartId}`);
  }
  const tag = chartId.substring(0, index);
  const diff = chartId.substring(index + 1) as Difficulty<G>;
  return { tag, diff };
}
